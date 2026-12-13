// tests/nation-chess-sync.test.js
// 戰棋存檔个雲端同步（js/nation-chess/chess-ui.js exportSync／mergeSync／useStore）：
// 舊存檔搬家、無紀錄毋推、兩部裝置合併只增不減、裝備聯集、雲端版本較新毋合併也毋推。
// 毋使 DOM：用假 window 摎 localStorage 載入 chess-rules.js、chess-ui.js。
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
function makeDevice(initial) {
  const store = new Map(Object.entries(initial || {}));
  const win = {
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  };
  const run = (file) => new Function('window', 'localStorage', fs.readFileSync(path.join(root, file), 'utf8'))(win, win.localStorage);
  run('js/nation-chess/chess-rules.js');
  run('js/nation-chess/chess-ui.js');
  return { chess: win.nationChess, store };
}
const KEY = 'nationChess.v1';
const devsOf = (d) => JSON.parse(d.store.get(KEY));

// 1. 舊版（v0.5 以前）存檔：戰績在頂層，搬入這部裝置个紀錄
{
  const old = { shells: 3, upgrades: { archer: true }, lands: 2, battles: 3, wins: 2, loot: { helmet: 1, jade: 1 } };
  const d = makeDevice({ [KEY]: JSON.stringify(old) });
  d.chess.useStore(KEY);
  const ex = d.chess.exportSync();
  assert.ok(ex, '有紀錄就愛匯出');
  assert.deepStrictEqual(ex.gear, { archer: true });
  const recs = Object.values(ex.devs);
  assert.strictEqual(recs.length, 1);
  assert.deepStrictEqual(recs[0], { b: 3, w: 2, l: 2, loot: { helmet: 1, jade: 1 } });
  console.log('  ✅ 1. 舊存檔搬入這部裝置 PASS');
}

// 2. 無紀錄、無裝備：毋推
{
  const d = makeDevice();
  d.chess.useStore(KEY);
  assert.strictEqual(d.chess.exportSync(), null);
  console.log('  ✅ 2. 無紀錄就毋推 PASS');
}

// 3. 兩部裝置：合併只增不減、裝備聯集、加總正確，同一份資料合兩擺毋會加倍
{
  const a = makeDevice({ [KEY]: JSON.stringify({ upgrades: { archer: true }, battles: 4, wins: 3, lands: 3, loot: { helmet: 2 } }) });
  const b = makeDevice({ [KEY]: JSON.stringify({ upgrades: { shield: true }, battles: 2, wins: 1, lands: 1, loot: { jade: 1 } }) });
  a.chess.useStore(KEY); b.chess.useStore(KEY);
  const fromA = a.chess.exportSync();
  let r = b.chess.mergeSync(fromA);
  assert.strictEqual(r.pushNeeded, true, 'B 有 A 無个，愛推');
  const sb = devsOf(b);
  assert.deepStrictEqual(sb.upgrades, { archer: true, shield: true }, '裝備聯集');
  assert.strictEqual(sb.battles, 6); assert.strictEqual(sb.wins, 4); assert.strictEqual(sb.lands, 4);
  assert.deepStrictEqual(sb.loot, { helmet: 2, jade: 1 });
  r = b.chess.mergeSync(fromA);
  assert.strictEqual(devsOf(b).battles, 6, '合兩擺毋會加倍');
  // A 收著 B 合併後个，兩邊一樣
  r = a.chess.mergeSync(b.chess.exportSync());
  assert.strictEqual(r.pushNeeded, false, 'A 無比雲端多个');
  assert.deepStrictEqual(a.chess.exportSync(), b.chess.exportSync(), '兩部裝置一致');
  console.log('  ✅ 3. 兩部裝置合併只增不減、裝備聯集 PASS');
}

// 4. 雲端紀錄較舊（數目較細）：毋會倒退
{
  const d = makeDevice({ [KEY]: JSON.stringify({ battles: 5, wins: 5, lands: 5 }) });
  d.chess.useStore(KEY);
  const mine = d.chess.exportSync();
  const dev = Object.keys(mine.devs)[0];
  const stale = { v: 1, gear: {}, devs: { [dev]: { b: 1, w: 1, l: 1, loot: {} } } };
  const r = d.chess.mergeSync(stale);
  assert.strictEqual(r.pushNeeded, true);
  assert.strictEqual(devsOf(d).battles, 5, '毋會倒退');
  console.log('  ✅ 4. 舊雲端資料毋會蓋忒較新个本機紀錄 PASS');
}

// 5. 雲端版本較新：毋合併、也毋推
{
  const d = makeDevice({ [KEY]: JSON.stringify({ battles: 1 }) });
  d.chess.useStore(KEY);
  const r = d.chess.mergeSync({ v: 2, gear: { chariot: true }, devs: {} });
  assert.strictEqual(r.pushNeeded, false);
  assert.strictEqual(d.chess.exportSync(), null, '較新版本个資料毋好蓋');
  assert.deepStrictEqual(devsOf(d).upgrades || {}, {}, '毋合併');
  console.log('  ✅ 5. 雲端版本較新就毋碰 PASS');
}

// 6. 壞資料：毋會出錯、毋會收入怪欄位
{
  const d = makeDevice();
  d.chess.useStore(KEY);
  const r = d.chess.mergeSync({ v: 1, gear: { notAGear: true, archer: 1 }, devs: { 'bad id!': { b: 9 }, ok1: { b: -3, w: 'x', l: 2, loot: { 'x y': 4, crown: 1 } } } });
  const sv = devsOf(d);
  assert.deepStrictEqual(sv.upgrades, { archer: true });
  assert.strictEqual(sv.devs['bad id!'], undefined);
  assert.deepStrictEqual(sv.devs.ok1, { b: 0, w: 0, l: 2, loot: { crown: 1 } });
  assert.strictEqual(r.pushNeeded, false);
  console.log('  ✅ 6. 壞資料過濾掉 PASS');
}

console.log('✨ nation-chess-sync 全部通過');
