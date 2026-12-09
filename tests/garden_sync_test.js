// tests/garden_sync_test.js
// 庭院雲端同步：兩台裝置帳本合併（互不蓋掉、答題統計不重複入帳）、紀元重設、新版本保護、伺服器保留欄位
// 用跟 cloudflare_d1_sync_test.js 同樣个假 D1 摎 vm 裝置，真个跑 garden-data.js、garden.js、cloud-sync.js。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');

// ---------- 載入伺服器 ----------
function loadServer() {
  const source = fs.readFileSync(path.join(root, 'functions/api/sync.js'), 'utf8');
  assert.ok(/Access-Control-Allow-Origin/.test(source), '支援安全 CORS（允許 localhost / 官方網域）');
  const code = source.replace(/^export (async )?function/gm, '$1function') +
    '\nmodule.exports = { onRequestGet, onRequestPost, onRequestDelete, onRequestOptions, hasOptions: typeof onRequestOptions !== "undefined" };';
  const mod = { exports: {} };
  new Function('module', 'exports', code)(mod, mod.exports);
  return mod.exports;
}
const server = loadServer();
assert.strictEqual(server.hasOptions, true, '支援 OPTIONS 預檢請求');

// ---------- 假 D1：支援 sync.js 用著个四種敘述 ----------
class MockD1 {
  constructor() { this.rows = new Map(); this.failNext = false; }
  prepare(sql) {
    const db = this;
    return {
      bind(...p) {
        const boom = () => { if (db.failNext) { db.failNext = false; throw new Error('SECRET-INTERNAL-DETAIL'); } };
        return {
          async first() {
            boom();
            if (/^SELECT data, updated_at/.test(sql)) { const r = db.rows.get(p[0]); return r ? { data: r.data, updated_at: r.updated_at } : null; }
            return null;
          },
          async run() {
            boom();
            if (/^INSERT INTO user_sync/.test(sql)) {
              const [id, data, now] = p;
              if (db.rows.has(id)) return { meta: { changes: 0 } };
              db.rows.set(id, { data, updated_at: now });
              return { meta: { changes: 1 } };
            }
            if (/^UPDATE user_sync/.test(sql)) {
              const [data, now, id, base] = p;
              const r = db.rows.get(id);
              if (!r || r.updated_at !== base) return { meta: { changes: 0 } };
              db.rows.set(id, { data, updated_at: now });
              return { meta: { changes: 1 } };
            }
            if (/^DELETE FROM user_sync/.test(sql)) { return { meta: { changes: db.rows.delete(p[0]) ? 1 : 0 } }; }
            return { meta: { changes: 0 } };
          },
        };
      },
    };
  }
}

const KEY_A = 'ABCDEFGH23456723ABCDEFGH234567AB';
const KEY_B = 'ZZZZYYYYXXXXWWWWVVVVUUUUTTTT2222';

function call(handler, { db, key, headers = {}, body, url = 'https://x.test/api/sync' }) {
  const h = { ...headers };
  if (key !== undefined) h['X-Sync-Key'] = key;
  const init = { method: handler === server.onRequestGet ? 'GET' : handler === server.onRequestPost ? 'POST' : 'DELETE', headers: h };
  if (body !== undefined && init.method === 'POST') init.body = typeof body === 'string' ? body : JSON.stringify(body);
  return handler({ request: new Request(url, init), env: db === null ? {} : { DB: db } });
}
const readJson = async (resp) => JSON.parse(await resp.text());


const KEY = 'ABCDEFGH23456723ABCDEFGH234567AB';
const db = new MockD1();

function today() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function makeDevice(label) {
  const store = new Map();
  const ctx = vm.createContext({ console: { log() {}, warn() {}, error() {} }, setInterval() {}, clearInterval() {}, setTimeout() {}, clearTimeout() {}, URL, URLSearchParams, TextEncoder, crypto, Date, JSON, AbortController, Math });
  ctx.window = ctx;
  ctx.document = { addEventListener() {}, getElementById() { return null; }, visibilityState: 'visible', readyState: 'complete' };
  ctx.navigator = {};
  ctx.location = { search: '' };
  ctx.CustomEvent = function () {};
  ctx.window.dispatchEvent = () => {};
  ctx.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    key: (i) => [...store.keys()][i] || null,
    get length() { return store.size; },
  };
  ctx.fetch = async (url, init) => {
    const key = init.headers['X-Sync-Key'];
    const handler = { GET: server.onRequestGet, POST: server.onRequestPost, DELETE: server.onRequestDelete }[init.method];
    const resp = await handler({ request: new Request('https://x.test' + url, { method: init.method, headers: init.headers, body: init.body }), env: { DB: db } });
    return { status: resp.status, ok: resp.ok, json: () => resp.json() };
  };
  for (const f of ['js/guarden/learn-events.js', 'js/guarden/registry.js', 'js/garden/garden-catalog.js', 'js/garden/garden-data.js', 'js/garden/garden.js', 'js/cloud-sync.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
  }
  ctx.window.triggerCloudSync = () => {}; // 測試自己控制何時同步
  ctx.store = store; ctx.label = label;
  ctx.setStats = (review, neu) => {
    const o = JSON.parse(store.get('hakkaDailyStats') || '{}');
    o[today()] = [review + neu, review + neu, review, neu, 0, 0, 0, 0, 0];
    store.set('hakkaDailyStats', JSON.stringify(o));
  };
  ctx.G = () => ctx.hakfaGarden;
  return ctx;
}

(async () => {
  console.log('🧪 Starting garden sync tests...');

  // ===== 1. 接線 =====
  {
    const fn = fs.readFileSync(path.join(root, 'functions/api/sync.js'), 'utf8');
    const cs = fs.readFileSync(path.join(root, 'js/cloud-sync.js'), 'utf8');
    assert.ok(/'garden',\s*\/\/ 庭院帳本/.test(fn), '伺服器白名單愛有 garden');
    assert.ok(/\.\.\.gameExports,/.test(cs) && /guardenGames\.exportAll\(\)/.test(cs), '用戶端愛經登記清單匯出玩法（含 garden）');
    assert.ok(/guardenGames\.mergeAll\(data\)/.test(cs), '用戶端愛經登記清單合併雲端玩法資料');
    assert.ok(/'garden',\n\];/.test(cs), '手動匯入欄位白名單基本欄位愛有 garden');
    assert.ok(/guardenGames\.register\(\{\s*id: 'garden'/.test(fs.readFileSync(path.join(root, 'js/garden/garden.js'), 'utf8')), '庭院愛登記做 garden 玩法');
    // 回歸：按下指標个當下毋可捕捉指標（會把後續 click 改送給 svg，樹个選取就失效；Zen／Firefox 重現）
    const gj = fs.readFileSync(path.join(root, 'js/garden/garden.js'), 'utf8');
    const down = gj.slice(gj.indexOf('el.onpointerdown = function'), gj.indexOf('el.onpointermove = function'));
    assert.ok(down.length > 100 && !/setPointerCapture\(/.test(down), 'pointerdown 毋准呼叫 setPointerCapture');
    console.log('  ✅ 1. 接線（匯出、合併、伺服器白名單、手動匯入欄位）PASS');
  }

  // ===== 2. 兩台裝置：同步、並行、答題統計毋會重複入帳 =====
  const A = makeDevice('A'), B = makeDevice('B');
  assert.ok(A.setSyncKey(KEY) && B.setSyncKey(KEY));
  {
    A.setStats(60, 50);                    // 60 題復習／3 ＝ 20，50 題新詞／5 ＝ 10，共 30 滴
    A.G().sync();
    assert.strictEqual(A.G().getState().bank, 30);
    assert.ok(A.G().buySeed('common'));
    assert.ok(A.G().plant('common'));
    for (let i = 0; i < 3; i++) assert.ok(A.G().pour());
    assert.strictEqual(A.G().getState().bank, 17);
    await A.syncFromCloud();

    await B.syncFromCloud();
    const sb = B.G().getState();
    assert.strictEqual(sb.bank, 17, 'B 拉著 A 个水缸，答題統計同步過來也毋會重複入帳');
    assert.strictEqual(sb.plots.length, 2);
    assert.deepStrictEqual(sb.plots.map((p) => p.n).sort(), [0, 3]);
    console.log('  ✅ 2. 兩台裝置同步（水缸、地塊、種子；統計毋重複入帳）PASS');
  }
  {
    // 並行：各自離線淋水，再同步，兩邊个努力都留等
    // 兩台都改成淋起始地（選取地塊係各裝置自家个私人狀態），重載模組讀入
    for (const g of [A, B]) {
      const l = JSON.parse(g.store.get('hakfaGardenLocal')); l.sel = 'p0'; g.store.set('hakfaGardenLocal', JSON.stringify(l));
      vm.runInContext(fs.readFileSync(path.join(root, 'js/garden/garden.js'), 'utf8'), g);
      g.window.triggerCloudSync = () => {};
    }
    for (let i = 0; i < 2; i++) assert.ok(A.G().pour());
    for (let i = 0; i < 4; i++) assert.ok(B.G().pour());
    await A.syncToCloud(); await B.syncFromCloud(); await A.syncFromCloud();
    const a = A.G().getState(), b = B.G().getState();
    assert.deepStrictEqual(a.plots.map((p) => [p.id, p.n]), b.plots.map((p) => [p.id, p.n]), '兩台最後一模共樣');
    assert.strictEqual(a.plots.find((p) => p.id === 'p0').n, 6, 'A 淋 2 ＋ B 淋 4，毋會互相蓋掉');
    assert.strictEqual(a.bank, 17 - 6);
    assert.strictEqual(b.bank, 17 - 6);
    console.log('  ✅ 3. 並行淋水（各自離線、再同步，努力都留等）PASS');
  }

  // ===== 4. 紀元重設：新紀元取代舊裝置个舊資料 =====
  {
    A.G().dev.resetAll();
    await A.syncToCloud();
    await B.syncFromCloud();
    const b = B.G().getState();
    assert.strictEqual(b.bank, 0);
    assert.strictEqual(b.plots.length, 1);
    assert.strictEqual(b.plots[0].n, 0);
    console.log('  ✅ 4. 紀元重設（B 跟著新紀元，已答題統計毋會重新入帳）PASS');
  }

  // ===== 5. 舊版網頁推上來（無 garden 欄位）：伺服器保留雲端原本个 =====
  {
    const row = () => JSON.parse([...db.rows.values()][0].data);
    const before = row().garden;
    assert.ok(before && before.v === 6);
    const cur = await readJson(await call(server.onRequestGet, { db, key: KEY }));
    const r = await call(server.onRequestPost, { db, key: KEY, body: { data: { familiarity: { x: [1, 1] } }, base_updated_at: cur.updated_at } });
    assert.strictEqual(r.status, 200);
    assert.deepStrictEqual(row().garden, before, '無送 garden 毋會洗掉雲端个');
    assert.deepStrictEqual(row().familiarity, { x: [1, 1] }, '其他欄位照舊覆寫');
    console.log('  ✅ 5. 舊版網頁推送毋會洗掉 garden PASS');
  }

  // ===== 6. 較新版本个資料：這台毋讀、毋改、毋推；雲端原樣保留 =====
  {
    const KEY2 = 'ZZZZYYYYXXXXWWWWVVVVUUUUTTTT2222';
    const seed = await call(server.onRequestPost, { db, key: KEY2, body: { data: { garden: { v: 99, future: { a: 1 } } }, base_updated_at: 0 } });
    assert.strictEqual(seed.status, 200);
    const C = makeDevice('C');
    assert.ok(C.setSyncKey(KEY2));
    C.setStats(30, 0);
    C.G().sync();
    const before = JSON.stringify(C.G().getLedger());
    await C.syncFromCloud();
    const after = JSON.parse([...db.rows.values()].map((r) => r.data).find((d) => d.includes('"future"'))).garden;
    assert.deepStrictEqual(after, { v: 99, future: { a: 1 } }, '雲端較新版本个 garden 毋會被舊版蓋掉');
    assert.strictEqual(C.G().exportForSync(), null, '這台毋推庭院資料');
    assert.strictEqual(C.G().pour(), null, '毋寫');
    console.log('  ✅ 6. 較新版本保護（毋讀、毋改、毋推，雲端原樣）PASS');
  }

  // ===== 7. 升級：舊版（v1）存檔升級成 v2，等值、有備份 =====
  {
    const D = makeDevice('D0');
    // 重做一台：先塞 v1 存檔，再載入模組
    const store = D.store;
    store.clear();
    store.set('hakfaGarden', JSON.stringify({ bank: 12, plots: [{ k: 'common', n: 5 }, { k: 'common', n: 2 }], sel: 1, seeds: { common: 1 } }));
    for (const f of ['js/guarden/learn-events.js', 'js/guarden/registry.js', 'js/garden/garden-catalog.js', 'js/garden/garden-data.js', 'js/garden/garden.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), D);
    const st = D.G().getState();
    assert.strictEqual(st.bank, 12);
    assert.deepStrictEqual(st.plots.map((p) => p.n), [5, 2]);
    assert.strictEqual(st.seeds.common, 1);
    const backups = [...store.keys()].filter((k) => k.indexOf('hakfaGardenBackup-v1-') === 0);
    assert.strictEqual(backups.length, 1, '升級前原始資料有備份');
    assert.strictEqual(JSON.parse(store.get(backups[0])).bank, 12);
    assert.strictEqual(JSON.parse(store.get('hakfaGarden')).v, 6);
    console.log('  ✅ 7. v1→v2 升級（等值、備份原始資料）PASS');
  }

  // ===== 7b. v3→v4 升級：備份原始 v3、舊樹補 t:0、已種 4 棵以上就回溯解鎖一種新樹（送 1 粒樹仁，水缸毋變） =====
  {
    const D = makeDevice('D3');
    const store = D.store;
    store.clear();
    const v3 = { v: 3, ep: 0, seed: 777, since: '2026-11-01', earned: { '2026-11-01': 50 }, audio: {}, spent: { p0: { d1: 4 } }, buys: { common: { d1: [3, 30] } },
      plots: { p0: { k: 'common', o: 0, s: 1, x: 5000, y: 5000 }, a: { k: 'common', o: 1, x: 2000, y: 2000 }, b: { k: 'common', o: 2, x: 8000, y: 2000 }, c: { k: 'common', o: 3, x: 2000, y: 8000 } }, adj: {}, base: {} };
    store.set('hakfaGarden', JSON.stringify(v3));
    for (const f of ['js/guarden/learn-events.js', 'js/guarden/registry.js', 'js/garden/garden-catalog.js', 'js/garden/garden-data.js', 'js/garden/garden.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), D);
    const backups = [...store.keys()].filter((k) => k.indexOf('hakfaGardenBackup-v3-') === 0);
    assert.strictEqual(backups.length, 1, '升級前 v3 原始資料有備份');
    assert.deepStrictEqual(JSON.parse(store.get(backups[0])), v3, '備份就係原始 v3');
    const led = JSON.parse(store.get('hakfaGarden'));
    assert.strictEqual(led.v, 6);
    assert.strictEqual(led.plots.a.t, 0);
    assert.ok(led.unl.plant4, '已種 4 塊地：回溯解鎖');
    const st = D.G().getState();
    assert.strictEqual(st.bank, 50 - 4 - 30, '水缸毋變');
    assert.deepStrictEqual(st.plots.map((p) => p.n), [4, 0, 0, 0]);
    assert.strictEqual(st.seeds[led.unl.plant4], 1, '解鎖送 1 粒樹仁');
    console.log('  ✅ 7b. v3→v4 升級（備份、t:0、回溯解鎖）PASS');
  }

  // ===== 7c. 先同步、再解鎖：有同步金鑰時，第一次同步結束（或 8 秒逾時）才判斷解鎖；無金鑰就馬上判斷 =====
  {
    const mkv4 = () => ({ v: 4, ep: 0, seed: 555, since: '2026-11-01', earned: { '2026-11-01': 50 }, audio: {}, spent: {}, buys: { common: { d1: [3, 0] } },
      plots: { p0: { k: 'common', o: 0, s: 1, x: 5000, y: 5000, t: 0 }, a: { k: 'common', o: 1, x: 2000, y: 2000, t: 0 }, b: { k: 'common', o: 2, x: 8000, y: 2000, t: 0 }, c: { k: 'common', o: 3, x: 2000, y: 8000, t: 0 } }, adj: {}, base: {}, harv: {}, unl: {}, unlD: {} });
    const boot = (label, withKey) => {
      const D = makeDevice(label), timers = [];
      D.setTimeout = (fn, ms) => { timers.push({ fn, ms }); return timers.length; };
      D.store.clear();
      D.store.set('hakfaGarden', JSON.stringify(mkv4()));
      if (withKey) D.store.set('hakkaSyncKey', 'ABCDEFGH23456723ABCDEFGH234567AB');
      for (const f of ['js/guarden/learn-events.js', 'js/guarden/registry.js', 'js/garden/garden-catalog.js', 'js/garden/garden-data.js', 'js/garden/garden.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), D);
      return { D, timers, led: () => JSON.parse(D.store.get('hakfaGarden')) };
    };
    // 有金鑰：載入時先留等；同步結束（syncSettled）才抽
    let t = boot('H1', true);
    assert.strictEqual(Object.keys(t.led().unl).length, 0, '同步前毋判斷解鎖');
    assert.ok(t.timers.some((x) => x.ms === 8000), '有 8 秒保險');
    t.D.G().pour(); // 期間做別項操作（存檔）也毋會抽
    assert.strictEqual(Object.keys(t.led().unl).length, 0, '期間存檔也毋抽');
    t.D.G().syncSettled();
    assert.ok(t.led().unl.plant4, '同步結束後補抽');
    assert.ok(t.led().uns[t.led().unl.plant4], 'uns 也記著');
    // 逾時：同步一直無結束，8 秒保險放行
    t = boot('H2', true);
    assert.strictEqual(Object.keys(t.led().unl).length, 0);
    t.timers.find((x) => x.ms === 8000).fn();
    assert.ok(t.led().unl.plant4, '逾時放行後補抽');
    // 同步失敗（離線）一樣放行：cloud-sync 無論成敗都呼叫 syncSettled（見 cloud-sync.js 个 finally）
    const cs = fs.readFileSync(path.join(root, 'js/cloud-sync.js'), 'utf8');
    assert.ok(/finally\s*\{[^}]*syncSettled/.test(cs.slice(cs.indexOf('async function initCloudSync'))), 'initCloudSync 个 finally 呼叫 syncSettled');
    // 無金鑰：馬上判斷
    t = boot('H3', false);
    assert.ok(t.led().unl.plant4, '無金鑰毋等');
    console.log('  ✅ 7c. 先同步再解鎖（等、逾時放行、無金鑰免等）PASS');
  }

  // ===== 8. 本機測試覆寫：?sync-api= 只准官方網域，淨在 localhost／127.0.0.1 生效 =====
  {
    const make = (hostname, port, search) => {
      const store = new Map();
      const c = vm.createContext({ console: { log() {}, warn() {}, error() {} }, setInterval() {}, clearInterval() {}, setTimeout() {}, clearTimeout() {}, URL, URLSearchParams, TextEncoder, crypto, Date, JSON, AbortController, Math });
      c.window = c;
      c.window.location = { hostname, port, search };
      c.document = { addEventListener() {}, getElementById() { return null; }, visibilityState: 'visible' };
      c.navigator = {}; c.CustomEvent = function () {}; c.window.dispatchEvent = () => {};
      c.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) };
      vm.runInContext(fs.readFileSync(path.join(root, 'js/cloud-sync.js'), 'utf8'), c);
      c.store = store;
      return c;
    };
    assert.strictEqual(make('localhost', '8731', '').getSyncApiEndpoint(), 'https://hakspring.pages.dev/api/sync', '本機預設打正式站');
    assert.strictEqual(make('hakspring.localhost', '', '').getSyncApiEndpoint(), 'https://hakspring.pages.dev/api/sync', 'Caddy *.localhost 預設打正式站');
    assert.strictEqual(make('hakspring.localhost', '', '?sync-api=feat-garden-poc').getSyncApiEndpoint(), 'https://feat-garden-poc.hakspring.pages.dev/api/sync', 'Caddy *.localhost 支援 ?sync-api=');
    assert.strictEqual(make('127.0.0.1', '8731', '?sync-api=feat-garden-poc').getSyncApiEndpoint(), 'https://feat-garden-poc.hakspring.pages.dev/api/sync', '簡寫');
    assert.strictEqual(make('localhost', '8731', '?sync-api=https%3A%2F%2Ffeat-garden-poc.hakspring.pages.dev%2F').getSyncApiEndpoint(), 'https://feat-garden-poc.hakspring.pages.dev/api/sync', '完整來源');
    // 記在 localStorage，之後免再加參數；off 取消
    const c = make('localhost', '8731', '?sync-api=feat-garden-poc');
    c.getSyncApiEndpoint();
    c.window.location.search = '';
    assert.strictEqual(c.getSyncApiEndpoint(), 'https://feat-garden-poc.hakspring.pages.dev/api/sync', '記住覆寫');
    c.window.location.search = '?sync-api=off';
    assert.strictEqual(c.getSyncApiEndpoint(), 'https://hakspring.pages.dev/api/sync', 'off 取消');
    // 安全：金鑰會送出去，毋准許非官方網域（含長得像个網域）
    for (const bad of ['https://evil.example.com', 'evil.example.com', 'https://hakspring.pages.dev.evil.com', 'http://hakspring.pages.dev', 'https://evilhakspring.pages.dev.attacker.io']) {
      const b = make('localhost', '8731', '?sync-api=' + encodeURIComponent(bad));
      assert.strictEqual(b.getSyncApiEndpoint(), 'https://hakspring.pages.dev/api/sync', '拒絕：' + bad);
      assert.strictEqual(b.store.get('hakkaSyncApiBase'), undefined, '毋存：' + bad);
    }
    // 正式站／預覽站本身：淨用同源，覆寫參數無效
    assert.strictEqual(make('hakspring.pages.dev', '', '?sync-api=feat-garden-poc').getSyncApiEndpoint(), '/api/sync');
    assert.strictEqual(make('feat-x.hakspring.pages.dev', '', '?sync-api=other').getSyncApiEndpoint(), '/api/sync');
    // wrangler 預設 port 8788：照舊用同源
    assert.strictEqual(make('localhost', '8788', '?sync-api=feat-garden-poc').getSyncApiEndpoint(), '/api/sync');
    console.log('  ✅ 8. 本機測試覆寫（?sync-api=，淨官方網域、淨本機生效）PASS');
  }

  // ===== 9. 打子（最後一階段）：毋使再過淋水 =====
  {
    const E = makeDevice('E');
    E.G().dev.addBank(40);
    for (let i = 0; i < 22; i++) assert.ok(E.G().pour(), '第 ' + (i + 1) + ' 滴');
    assert.strictEqual(E.G().getState().plots[0].n, 22);
    assert.strictEqual(E.G().pour(), null, '打子矣，毋使再淋');
    assert.strictEqual(E.G().getState().bank, 18, '水毋會白白浪費');
    console.log('  ✅ 9. 打子後毋使再淋水（水留在水缸）PASS');
  }

  // ===== 10. 重生地圖（開發者）：換新種子、樹摎水缸照舊、另一台同步後跟上 =====
  {
    const F = makeDevice('F'), H = makeDevice('H'), KEYR = 'RRRRRRRR23456723RRRRRRRR234567RR';
    assert.ok(F.setSyncKey(KEYR) && H.setSyncKey(KEYR));
    F.setStats(60, 50); F.G().sync();
    assert.ok(F.G().buySeed('common') && F.G().plant('common'));
    await F.syncFromCloud(); await H.syncFromCloud();
    const lb = F.G().getLedger(), seedBefore = lb.seed, stBefore = F.G().getState();
    const ns = F.G().dev.rerollMap();
    const la = F.G().getLedger(), stAfter = F.G().getState();
    assert.ok(ns !== seedBefore && la.seed === ns, '換新種子');
    assert.strictEqual(la.ep, lb.ep, 'v5：重生地圖毋開新紀元');
    assert.strictEqual(la.sv, (lb.sv | 0) + 1, '地圖種子版本號加一');
    assert.strictEqual(la.rid, lb.rid, '帳本代號毋變');
    assert.strictEqual(stAfter.bank, stBefore.bank, '水缸照舊');
    assert.deepStrictEqual(stAfter.plots.map((p) => [p.id, p.n]), stBefore.plots.map((p) => [p.id, p.n]), '樹照舊');
    assert.strictEqual(stAfter.seeds.common, stBefore.seeds.common, '種子照舊');
    const hPour = H.G().pour() && H.G().pour(); // H 還無同步，自己先淋兩滴
    assert.ok(hPour, 'H 有淋著水');
    const hSpent = H.G().getState().plots.reduce((t, p) => t + p.n, 0);
    await F.syncToCloud(); await H.syncFromCloud();
    assert.strictEqual(H.G().getLedger().seed, ns, '另一台同步後跟著新種子（毋會被較小个舊種子贏回去）');
    assert.strictEqual(H.G().getState().plots.reduce((t, p) => t + p.n, 0), hSpent, 'H 未同步个淋水進度毋會被重生地圖蓋掉');
    await F.syncFromCloud();
    assert.strictEqual(F.G().getState().plots.reduce((t, p) => t + p.n, 0), hSpent, 'F 也收著 H 个淋水');
    assert.strictEqual(H.G().getState().plots.length, stAfter.plots.length);
    console.log('  ✅ 10. 重生地圖（新種子、紀元、樹水缸種子照舊、另一台跟上）PASS');
  }

  console.log('✅ garden_sync_test 全部通過');
})().catch((e) => { console.error(e); process.exit(1); });
