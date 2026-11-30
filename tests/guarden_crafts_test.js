// tests/guarden_crafts_test.js
// Guarden 共用合成紀錄（js/guarden/crafts.js）：合成、缺料、限定月份、加工等待、兩台離線同材料雙合成→負數照留、
// 合併三律、版本保護、備份、登記成隱藏玩法（外殼跳過）、同步匯出／合併。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const G = require('../js/garden/garden-data.js');
const CAT = require('../js/garden/garden-catalog.js');
const CR = require('../js/guarden/crafts.js');

const clone = (x) => JSON.parse(JSON.stringify(x));
const NOW = Date.UTC(2026, 10, 15, 4); // 11 月
const DEC = Date.UTC(2026, 11, 15, 4); // 12 月
const mo = (t) => new Date(t).getMonth() + 1;
function mk() { const s = G.emptyState('2026-11-01', 4242); s.rid = 'rr'; G.setEarned(s, '2026-11-01', 100000); return s; }
function plot(s, id, k, o, harvests) {
  s.plots[id] = { k, o, x: 1000 + o * 700, y: 1000 + o * 700, t: 1 };
  const sp = CAT.species(k);
  s.spent[id] = { A: sp.stages[5] + (harvests - 1) * CAT.cycleOf(sp) };
  s.harv[id] = {}; for (let r = 1; r <= harvests; r++) s.harv[id][r] = r;
}

console.log('🧪 guarden crafts tests...');

// 1. 合成：材料夠才記；扣材料、出產物；合成 id＝裝置 id＋流水號
{
  const gs = mk(), cs = CR.emptyCrafts();
  plot(gs, 'q1', 'tung', 1, 3); // 桐花 3、桐子 3、柴 3
  let r = CR.craftPure(gs, cs, 'tung_oil', NOW, 'A');
  assert.deepStrictEqual(r, { ok: true, id: 'A_1' });
  assert.deepStrictEqual(cs.crafts.A_1, { r: 'tung_oil', t: NOW });
  let d = G.derive(gs, cs, NOW);
  assert.deepStrictEqual([d.warehouse.tung_seed, d.warehouse.tung_oil, d.warehouse.wood], [undefined, 1, 3]);
  r = CR.craftPure(gs, cs, 'oil_lamp', NOW, 'A'); // 桐油 1 ＋ 柴 2
  assert.deepStrictEqual(r, { ok: true, id: 'A_2' }, '流水號續增');
  d = G.derive(gs, cs, NOW);
  assert.deepStrictEqual([d.warehouse.oil_lamp, d.warehouse.tung_oil, d.warehouse.wood], [1, undefined, 1]);
  assert.deepStrictEqual(d.short, {});
  console.log('  ✅ 1. 合成扣料出產物 PASS');
}

// 2. 缺料、未知配方、壞裝置 id：毋記
{
  const gs = mk(), cs = CR.emptyCrafts();
  plot(gs, 'q1', 'tung', 1, 1);
  let r = CR.craftPure(gs, cs, 'tung_oil', NOW, 'A');
  assert.deepStrictEqual([r.ok, r.reason, r.missing], [false, 'missing', { tung_seed: 2 }]);
  assert.deepStrictEqual(CR.craftPure(gs, cs, 'nope', NOW, 'A'), { ok: false, reason: 'unknown' });
  assert.strictEqual(CR.craftPure(gs, cs, 'oil_lamp', NOW, '壞 dev').reason, 'dev');
  assert.deepStrictEqual(cs.crafts, {}, '失敗毋記');
  console.log('  ✅ 2. 缺料、未知配方 PASS');
}

// 3. 限定月份：聖誕彩燈淨在 12 月
{
  const gs = mk(), cs = CR.emptyCrafts();
  plot(gs, 'q1', 'luan', 1, 3); plot(gs, 'q2', 'common', 2, 3); plot(gs, 'q3', 'tung', 3, 3); // 欒樹蒴果 3、豆莢 3、桐子 3（先做桐油）
  assert.ok(CR.craftPure(gs, cs, 'tung_oil', NOW, 'A').ok);
  assert.strictEqual(mo(NOW), 11);
  let r = CR.craftPure(gs, cs, 'xmas_lights', NOW, 'A');
  assert.deepStrictEqual([r.ok, r.reason, r.months], [false, 'month', [12]], '11 月做毋得');
  assert.deepStrictEqual(Object.keys(cs.crafts), ['A_1']);
  r = CR.craftPure(gs, cs, 'xmas_lights', DEC, 'A');
  assert.ok(r.ok, '12 月做得');
  assert.strictEqual(G.derive(gs, cs, DEC).warehouse.xmas_lights, 1);
  assert.ok(CR.craftPure(mk(), CR.emptyCrafts(), 'xmas_lights', DEC, 'A', 11).reason === 'month', '可明講 month');
  console.log('  ✅ 3. 限定月份 PASS');
}

// 4. 加工等待：柿餅 1 天；做著个毋會馬上有
{
  const gs = mk(), cs = CR.emptyCrafts();
  plot(gs, 'q1', 'persimmon', 1, 3);
  assert.ok(CR.craftPure(gs, cs, 'hoshigaki', NOW, 'A').ok);
  assert.strictEqual(G.derive(gs, cs, NOW + 1000).warehouse.hoshigaki, undefined);
  assert.strictEqual(G.derive(gs, cs, NOW + CAT.DAY_MS).warehouse.hoshigaki, 1);
  assert.strictEqual(CR.craftPure(gs, cs, 'hoshigaki', NOW, 'A').reason, 'missing', '材料已扣，無法再做');
  console.log('  ✅ 4. 加工等待 PASS');
}

// 5. 兩台離線拿同一批材料各做一次：合併後庫存變負（顯示 0、short 記欠數），做出个東西照留
{
  const gs = mk();
  plot(gs, 'q1', 'tung', 1, 3);
  const A = CR.emptyCrafts(), B = CR.emptyCrafts();
  assert.ok(CR.craftPure(gs, A, 'tung_oil', NOW, 'devA').ok);
  assert.ok(CR.craftPure(gs, B, 'tung_oil', NOW + 5, 'devB').ok);
  const m = CR.merge(A, B);
  assert.deepStrictEqual(Object.keys(m.crafts).sort(), ['devA_1', 'devB_1']);
  const d = G.derive(gs, m, NOW + 10);
  assert.strictEqual(d.warehouse.tung_oil, 2, '兩罐桐油都留');
  assert.strictEqual(d.warehouse.tung_seed, undefined);
  assert.strictEqual(d.short.tung_seed, 3, '桐子欠 3，顯示 0');
  assert.strictEqual(CR.craftPure(gs, m, 'tung_oil', NOW + 10, 'devA').reason, 'missing', '補回來以前毋能再用這材料');
  assert.ok(CR.equal(m, CR.merge(B, A)));
  // 補收成之後欠數回復
  plot(gs, 'q1', 'tung', 1, 6);
  const d2 = G.derive(gs, m, NOW + 10);
  assert.deepStrictEqual([d2.short.tung_seed, d2.warehouse.tung_seed], [undefined, undefined], '6 個桐子−6 個用掉＝0');
  console.log('  ✅ 5. 離線雙合成：負數照留 PASS');
}

// 6. 合併三律；同 id 取 t 較早；清洗壞資料
{
  function rnd(seed) { let x = seed; return () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; }; }
  function gen(seed) {
    const r = rnd(seed), c = CR.emptyCrafts();
    for (let i = 0; i < 5; i++) if (r() < 0.8) c.crafts[['A_1', 'A_2', 'B_1', 'B_2'][Math.floor(r() * 4)]] = { r: ['oil_lamp', 'tung_oil'][Math.floor(r() * 2)], t: Math.floor(r() * 5) };
    return c;
  }
  for (let i = 0; i < 300; i++) {
    const a = gen(i * 3 + 1), b = gen(i * 3 + 2), c = gen(i * 3 + 3);
    assert.ok(CR.equal(CR.merge(a, b), CR.merge(b, a)), '交換');
    assert.ok(CR.equal(CR.merge(CR.merge(a, b), c), CR.merge(a, CR.merge(b, c))), '結合');
    assert.ok(CR.equal(CR.merge(a, a), a), '冪等');
  }
  const a = { v: 1, crafts: { A_1: { r: 'oil_lamp', t: 9 } } }, b = { v: 1, crafts: { A_1: { r: 'oil_lamp', t: 3 } } };
  assert.strictEqual(CR.merge(a, b).crafts.A_1.t, 3, '同 id 取較早');
  const dirty = { v: 1, crafts: { ok: { r: 'oil_lamp', t: 5 }, '壞 id': { r: 'oil_lamp', t: 1 }, x: { r: '壞 r', t: 1 }, y: 'str', z: { r: 'tung_oil', t: -4 } } };
  assert.deepStrictEqual(CR.clean(dirty).crafts, { ok: { r: 'oil_lamp', t: 5 }, z: { r: 'tung_oil', t: 0 } });
  console.log('  ✅ 6. 合併三律、清洗 PASS');
}

// 7. 版本保護：v > 1 毋碰
{
  assert.strictEqual(CR.normalize({ v: 2, crafts: { a: { r: 'x', t: 1 } } }).newer, true);
  assert.strictEqual(CR.normalize({ v: 2 }).state, null);
  const n = CR.normalize({ v: 1, crafts: { A_1: { r: 'oil_lamp', t: 1 } } });
  assert.deepStrictEqual([n.newer, n.steps.length, n.state.v], [false, 0, 1]);
  assert.strictEqual(CR.normalize(null).state.v, 1);
  console.log('  ✅ 7. 新版本保護 PASS');
}

// 8. 瀏覽器端：登記成隱藏玩法、localStorage `guardenCrafts`、同步匯出／合併、新版本毋讀毋寫毋推、升級備份
{
  const root = path.join(__dirname, '..');
  function env(initial) {
    const store = new Map(Object.entries(initial || {}));
    const ctx = vm.createContext({ console: { log() {}, warn() {}, error() {} }, Date, JSON, Math });
    ctx.window = ctx;
    ctx.CustomEvent = function (t) { this.type = t; };
    ctx.dispatchEvent = () => {};
    ctx.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), get length() { return store.size; }, key: (i) => [...store.keys()][i] };
    ctx.store = store;
    ctx.recomputed = 0; ctx.synced = 0;
    ctx.triggerCloudSync = () => { ctx.synced++; };
    for (const f of ['js/guarden/registry.js', 'js/garden/garden-catalog.js', 'js/garden/garden-data.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
    return ctx;
  }
  const load = (ctx) => vm.runInContext(fs.readFileSync(path.join(root, 'js/guarden/crafts.js'), 'utf8'), ctx);
  const gs = mk(); plot(gs, 'q1', 'tung', 1, 3);

  const c = env();
  load(c);
  const g = c.guardenGames.get('guarden');
  assert.ok(g && g.hidden === true && typeof g.exportForSync === 'function' && typeof g.mergeIncoming === 'function', '登記成隱藏玩法 guarden');
  assert.ok(c.guardenGames.fields().indexOf('guarden') >= 0, '同步欄位白名單看得著');
  assert.strictEqual(c.guardenGames.list().filter((x) => !x.hidden).length, 0, '外殼跳過隱藏玩法');
  c.hakfaGarden = { getLedger: () => clone(gs), getDevice: () => 'devA', recompute: () => { c.recomputed++; } };
  const r = c.guardenCrafts.craft('tung_oil', NOW);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r)), { ok: true, id: 'devA_1' });
  assert.deepStrictEqual(JSON.parse(c.store.get('guardenCrafts')), { v: 1, crafts: { devA_1: { r: 'tung_oil', t: NOW } } });
  assert.deepStrictEqual([c.recomputed, c.synced], [1, 1], '合成後通知庭院重算、觸發同步');
  assert.strictEqual(c.guardenCrafts.craft('tung_oil', NOW + 1).ok, false, '材料不足（桐子 3 個只夠 1 次，第一次个桐子已扣）');
  // 匯出、合併
  const out = c.guardenGames.exportAll();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(out.guarden)), { v: 1, crafts: { devA_1: { r: 'tung_oil', t: NOW } } });
  let mr = c.guardenGames.mergeAll({ guarden: { v: 1, crafts: { devB_1: { r: 'oil_lamp', t: 7 } } } });
  assert.strictEqual(mr.pushNeeded, true, '雲端少一筆本機有 → 愛推');
  assert.deepStrictEqual(Object.keys(JSON.parse(c.store.get('guardenCrafts')).crafts).sort(), ['devA_1', 'devB_1']);
  assert.ok(c.recomputed >= 2, '合併有變：通知庭院重算');
  mr = c.guardenGames.mergeAll({ guarden: JSON.parse(c.store.get('guardenCrafts')) });
  assert.strictEqual(mr.pushNeeded, false, '一模一樣毋使推（冪等）');
  // 雲端無 guarden 欄位：本機有資料就愛推
  assert.strictEqual(c.guardenGames.mergeAll({}).pushNeeded, true);

  // 本機重載：讀回
  const c2 = env({ guardenCrafts: c.store.get('guardenCrafts') });
  load(c2);
  assert.strictEqual(Object.keys(c2.guardenCrafts.get().crafts).length, 2);

  // 新版本：毋讀、毋改、毋推
  const newer = JSON.stringify({ v: 2, crafts: { z_1: { r: 'x', t: 1 } } });
  const c3 = env({ guardenCrafts: newer });
  load(c3);
  c3.hakfaGarden = { getLedger: () => clone(gs), getDevice: () => 'devA', recompute() {} };
  assert.strictEqual(c3.guardenCrafts.isNewer(), true);
  assert.strictEqual(c3.guardenGames.get('guarden').exportForSync(), null, '毋推');
  assert.strictEqual(c3.guardenGames.mergeAll({ guarden: { v: 1, crafts: { a_1: { r: 'oil_lamp', t: 1 } } } }).pushNeeded, false);
  assert.strictEqual(c3.guardenCrafts.craft('tung_oil', NOW).reason, 'newer');
  assert.strictEqual(c3.store.get('guardenCrafts'), newer, '原資料毋動');
  // 雲端係較新版本：這台之後也毋碰
  const c4 = env(); load(c4);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(c4.guardenGames.get('guarden').mergeIncoming({ v: 3, crafts: {} }))), { skipped: true, pushNeeded: false });
  assert.strictEqual(c4.guardenGames.get('guarden').exportForSync(), null);

  console.log('  ✅ 8. 瀏覽器端、隱藏玩法、同步、版本保護 PASS');
}

// 9. 升級備份：升級步驟會先備份原始資料，留最近 3 份
{
  const root = path.join(__dirname, '..');
  const store = new Map();
  const ctx = vm.createContext({ console: { log() {}, warn() {}, error() {} }, Date, JSON, Math });
  ctx.window = ctx;
  ctx.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), get length() { return store.size; }, key: (i) => [...store.keys()][i] };
  for (const f of ['js/garden/garden-catalog.js', 'js/garden/garden-data.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
  // 把 SCHEMA 改成 2、掛 v1→v2 升級步驟，驗證備份機制
  const src = fs.readFileSync(path.join(root, 'js/guarden/crafts.js'), 'utf8')
    .replace('var SCHEMA = 1;', 'var SCHEMA = 2;')
    .replace('var MIGRATIONS = [];', "var MIGRATIONS = [{ from: 1, to: 2, describe: '測試', run: function (raw) { return raw; } }];");
  const raw = { v: 1, crafts: { A_1: { r: 'oil_lamp', t: 1 } } };
  for (let i = 0; i < 5; i++) { store.set('guardenCrafts', JSON.stringify(raw)); const c = vm.createContext(Object.assign({}, ctx)); c.window = c; vm.runInContext(src, c); c.guardenCrafts.get(); }
  const b = [...store.keys()].filter((k) => k.indexOf('guardenCraftsBackup-v1-') === 0);
  assert.ok(b.length >= 1 && b.length <= 3, '備份有留、最多 3 份：' + b.length);
  assert.deepStrictEqual(JSON.parse(store.get(b[0])), raw, '備份就係原始資料');
  assert.strictEqual(JSON.parse(store.get('guardenCrafts')).v, 2);
  console.log('  ✅ 9. 升級前備份 PASS');
}

// 10. 整合：庭院（garden.js）訂閱 audio／answer 事件按腔記 dlx；合成紀錄有變，倉庫跟著重算
{
  const root = path.join(__dirname, '..');
  const store = new Map();
  const ctx = vm.createContext({ console: { log() {}, warn() {}, error() {} }, setInterval() {}, clearInterval() {}, setTimeout() {}, clearTimeout() {}, URL, Date, JSON, Math });
  ctx.window = ctx;
  ctx.document = { addEventListener() {}, getElementById() { return null; }, querySelector() { return null; }, visibilityState: 'visible', readyState: 'complete' };
  ctx.navigator = {}; ctx.location = { search: '' }; ctx.CustomEvent = function () {}; ctx.dispatchEvent = () => {};
  ctx.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k), key: (i) => [...store.keys()][i] || null, get length() { return store.size; } };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  for (const f of ['js/guarden/learn-events.js', 'js/guarden/registry.js', 'js/garden/garden-catalog.js', 'js/garden/garden-data.js', 'js/guarden/crafts.js', 'js/garden/garden.js']) vm.runInContext(fs.readFileSync(path.join(root, f), 'utf8'), ctx);
  ctx.triggerCloudSync = () => {};
  const LE = ctx.guardenLearnEvents, H = ctx.hakfaGarden;
  LE.__emit({ type: 'audio', day: today(), dialects: ['si', 'na'] });
  LE.__emit({ type: 'audio', day: today(), dialects: [] }); // 判斷毋出腔：水滴照舊、毋給名產
  LE.__emit({ type: 'answer', day: today(), dialects: ['ha'] });
  LE.noteAnswer(['ha']);
  const led = H.getLedger();
  assert.deepStrictEqual(JSON.parse(JSON.stringify(led.dlx[today()])), { si: { [H.getDevice()]: 1 }, na: { [H.getDevice()]: 1 }, ha: { [H.getDevice()]: 2 } });
  assert.strictEqual(led.audio[today()][H.getDevice()], 2, '音檔擺數照舊（含判斷毋出腔个）');
  assert.strictEqual(led.v, 6);
  // 合成紀錄：做油燈需要材料，庭院倉庫要看得到共用合成紀錄
  const dev = H.getDevice();
  assert.strictEqual(ctx.guardenCrafts.craft('oil_lamp').ok, false, '倉庫空空，做毋得');
  const L = JSON.parse(store.get('hakfaGarden'));
  L.plots.q1 = { k: 'tung', o: 1, x: 1000, y: 1000, t: 1 }; L.spent.q1 = { [dev]: 22 + 13 * 5 }; L.harv.q1 = { 1: 1, 2: 2, 3: 3, 4: 4, 5: 5, 6: 6 };
  H.mergeIncoming(L);
  assert.strictEqual(H.getState().warehouse.tung_seed, 6);
  assert.ok(ctx.guardenCrafts.craft('tung_oil').ok);
  assert.strictEqual(H.getState().warehouse.tung_seed, 3, '合成後庭院倉庫重算');
  assert.strictEqual(ctx.guardenCrafts.craft('tung_oil').ok, true);
  assert.strictEqual(H.getState().warehouse.tung_oil, 2, '兩罐桐油');
  assert.strictEqual(H.getState().warehouse.tung_seed, undefined);
  console.log('  ✅ 10. 庭院訂閱腔別事件、合成後倉庫重算 PASS');
}

console.log('✅ guarden_crafts_test 全部通過');
