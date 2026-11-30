// tests/guarden_learn_events_test.js
// Guarden 學習事件層（js/guarden/learn-events.js）：counts、訂閱／取消、錯誤隔離、
// 完整播完音檔偵測（遊戲視窗內毋算、提示音效毋算、同一支音檔重複 play 毋重複計）、舊旗標避免重複包。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const code = fs.readFileSync(path.join(__dirname, '../js/guarden/learn-events.js'), 'utf8');

function today() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// 假 HTMLMediaElement：play() 記錄次數；addEventListener 存著，fire('ended') 觸發
function makeEnv({ noMedia = false, legacyFlag = false } = {}) {
  const store = new Map();
  const ctx = vm.createContext({ console: { log() {}, warn() {}, error() {} }, Date, JSON, Math });
  ctx.window = ctx;
  ctx.localStorage = { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) };
  let gameDisplay = null; // null＝無遊戲視窗；'none'／'block'
  ctx.document = { getElementById: (id) => (id === 'gameModal' && gameDisplay !== null ? { display: gameDisplay } : null) };
  ctx.window.getComputedStyle = (el) => ({ display: el.display });
  ctx.setGame = (d) => { gameDisplay = d; };
  ctx.store = store;
  if (!noMedia) {
    ctx.origPlays = 0;
    ctx.HTMLMediaElement = function () {};
    ctx.HTMLMediaElement.prototype.play = function () { ctx.origPlays++; return 'orig'; };
    if (legacyFlag) ctx.HTMLMediaElement.prototype.__hakfaGardenPatched = true;
    ctx.newAudio = (src) => {
      const el = Object.create(ctx.HTMLMediaElement.prototype);
      el.src = src; el.handlers = [];
      el.addEventListener = (t, fn) => { if (t === 'ended') el.handlers.push(fn); };
      el.end = () => { const h = el.handlers; el.handlers = []; h.forEach((f) => f()); };
      return el;
    };
  }
  vm.runInContext(code, ctx);
  return ctx;
}

console.log('🧪 Starting guarden learn-events tests...');

// 1. counts：讀 hakkaDailyStats 第 2、3 格
{
  const c = makeEnv();
  const L = c.guardenLearnEvents;
  assert.deepStrictEqual(JSON.parse(JSON.stringify(L.counts(today()))), { review: 0, fresh: 0 }, '無資料＝0');
  c.store.set('hakkaDailyStats', JSON.stringify({ [today()]: [9, 9, 7, 4, 0] }));
  assert.deepStrictEqual(JSON.parse(JSON.stringify(L.counts(today()))), { review: 7, fresh: 4 });
  assert.deepStrictEqual(JSON.parse(JSON.stringify(L.counts('2000-01-01'))), { review: 0, fresh: 0 }, '別日無就 0');
  c.store.set('hakkaDailyStats', '{壞掉');
  assert.deepStrictEqual(JSON.parse(JSON.stringify(L.counts(today()))), { review: 0, fresh: 0 }, '壞掉个 JSON 毋當機');
  console.log('  ✅ 1. counts PASS');
}

// 2. 訂閱、取消、統計事件
{
  const c = makeEnv();
  const L = c.guardenLearnEvents;
  const got = [];
  const off = L.subscribe((e) => got.push(e));
  L.notifyStatsChanged();
  assert.strictEqual(got.length, 1);
  assert.strictEqual(got[0].type, 'stats');
  assert.strictEqual(got[0].day, today());
  off();
  L.notifyStatsChanged();
  assert.strictEqual(got.length, 1, '取消訂閱後毋再收著');
  off(); // 重複取消毋出錯
  assert.strictEqual(typeof L.subscribe(null), 'function', '傳入毋係函式也回傳取消函式');
  console.log('  ✅ 2. 訂閱／取消／stats 事件 PASS');
}

// 3. 錯誤隔離
{
  const c = makeEnv();
  const L = c.guardenLearnEvents;
  const got = [];
  L.subscribe(() => { throw new Error('壞訂閱者'); });
  L.subscribe((e) => got.push(e.type));
  L.notifyStatsChanged();
  assert.deepStrictEqual(got, ['stats'], '一個訂閱者出錯，別个照收');
  // 回呼裡取消自己，毋影響同輪其他訂閱者
  const got2 = [];
  const off = L.subscribe(() => off());
  L.subscribe((e) => got2.push(e.type));
  L.notifyStatsChanged();
  assert.deepStrictEqual(got2, ['stats']);
  console.log('  ✅ 3. 錯誤隔離 PASS');
}

// 4. 音檔：完整播完才算；同一支重複 play 淨算一擺；訂閱者出錯毋影響播放
{
  const c = makeEnv();
  const L = c.guardenLearnEvents;
  const got = [];
  L.subscribe(() => { throw new Error('壞訂閱者'); });
  L.subscribe((e) => got.push(e));
  const a = c.newAudio('audio/x.mp3');
  assert.strictEqual(a.play(), 'orig', '照原本个 play 回傳');
  assert.strictEqual(got.length, 0, '播一半（無 ended）毋算');
  a.play(); a.play(); // 重複 play：ended 監聽淨掛一個
  assert.strictEqual(a.handlers.length, 1, '淨掛一個 ended 監聽');
  assert.doesNotThrow(() => a.end());
  assert.strictEqual(got.length, 1, '同一支重複 play 淨算一擺');
  assert.deepStrictEqual([got[0].type, got[0].day], ['audio', today()]);
  a.play(); a.end();
  assert.strictEqual(got.length, 2, '再播完一擺，再算一擺');
  assert.strictEqual(c.origPlays, 4, '原本 play 每擺都有呼叫');
  console.log('  ✅ 4. 完整播完才算、重複 play 毋重複計、出錯毋影響播放 PASS');
}

// 5. 遊戲視窗內毋算、提示音效毋算
{
  const c = makeEnv();
  const got = [];
  c.guardenLearnEvents.subscribe((e) => got.push(e.type));
  c.setGame('block');
  const g = c.newAudio('audio/x.mp3'); g.play(); g.end();
  assert.strictEqual(got.length, 0, '遊戲視窗開等：毋算');
  c.setGame('none');
  const b = c.newAudio('audio/x.mp3'); b.play(); b.end();
  assert.strictEqual(got.length, 1, '遊戲視窗關起來：算');
  // 同一支 element：先在遊戲內 play，再關視窗重 play，以最後一擺 play 時个狀態為準
  c.setGame('block'); const m = c.newAudio('audio/y.mp3'); m.play();
  c.setGame('none'); m.play(); m.end();
  assert.strictEqual(got.length, 2, '每擺 play 都重判');
  for (const f of ['audio/endOfPlay.mp3', 'x/empty_category.mp3?v=1', 'endOfPlay.mp3']) {
    const s = c.newAudio(f); s.play(); s.end();
  }
  assert.strictEqual(got.length, 2, '提示音效毋算');
  console.log('  ✅ 5. 遊戲視窗內、提示音效毋算 PASS');
}

// 6. 舊旗標：已經被包過就毋再包；載入兩擺毋會雙重計
{
  const c = makeEnv({ legacyFlag: true });
  const a = c.newAudio('audio/x.mp3'); a.play();
  assert.strictEqual(a.handlers.length, 0, '有舊旗標：毋再包');
  const d = makeEnv();
  vm.runInContext(code, d); // 同一環境再載入一擺
  const got = [];
  // 第二擺載入因 window.guardenLearnEvents 已存在而直接略過，原型也毋會被包兩層
  d.guardenLearnEvents.subscribe((e) => got.push(e));
  const a2 = d.newAudio('audio/x.mp3'); a2.play(); a2.end();
  assert.strictEqual(got.length, 1, '重複載入毋會算兩擺');
  assert.strictEqual(d.HTMLMediaElement.prototype.__guardenPatched, true);
  console.log('  ✅ 6. 舊旗標摎重複載入 PASS');
}

// 7. 無 HTMLMediaElement（舊環境）毋當機
{
  const c = makeEnv({ noMedia: true });
  assert.strictEqual(typeof c.guardenLearnEvents.subscribe, 'function');
  console.log('  ✅ 7. 無 HTMLMediaElement 毋當機 PASS');
}

console.log('✨ All guarden learn-events tests passed!');
