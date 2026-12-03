// tests/garden_v5_test.js
// 庭院帳本 v5：解鎖只增不收（uns）、種著个樹種一定算解鎖、帳本代號 rid（抽籤用）、地圖種子版本號 sv（重生地圖毋開新紀元）、v4→v5 升級無損
const assert = require('assert');
const G = require('../js/garden/garden-data.js');

const clone = (x) => JSON.parse(JSON.stringify(x));
const D = (s) => G.derive(s);
function mk(nPlots, seed) {
  const s = G.emptyState('2026-11-01', seed === undefined ? 4242 : seed);
  G.setEarned(s, '2026-11-01', 100000);
  for (let i = 1; i < nPlots; i++) s.plots['q' + i] = { k: 'common', o: i, x: 1000 + i * 100, y: 1000 + i * 100, t: 0 };
  return s;
}

// 1. 兩台對同一觸發抽著無共樣：兩種都留，各送 1 粒；毋會「送了又收回」
let a = mk(4), b = mk(4);
a.rid = 'rA'; b.rid = 'rB'; // 兩台各自个帳本代號：同步以前抽籤結果可能無共樣
a.unl.plant4 = 'tung'; a.uns.tung = '2026-11-20';
b.unl.plant4 = 'camphor'; b.uns.camphor = '2026-11-21';
let m = G.merge(a, b);
assert.deepStrictEqual(D(m).unlocked, ['camphor', 'common', 'tung']);
assert.deepStrictEqual([D(m).seeds.tung, D(m).seeds.camphor], [1, 1]);
assert.ok(G.equal(m, G.merge(b, a)));
assert.strictEqual(m.rid, 'rA', '帳本代號取字典序較小者');
// 真實流程：兩台各用自己个 rid 抽，合併後兩種都在
let x = mk(4), y = mk(4);
x.rid = 'ridA1'; y.rid = 'ridB2';
const gx = G.applyUnlocks(x, 11, '2026-11-29'), gy = G.applyUnlocks(y, 11, '2026-11-29');
const mm = G.merge(x, y);
[gx[0].species, gy[0].species].forEach((k) => assert.ok(D(mm).unlocked.indexOf(k) >= 0, k + ' 還在'));
// 找一組真正抽著無共樣个 rid，確認兩種都留
let found = false;
for (let i = 0; i < 60 && !found; i++) {
  const p = mk(4), q = mk(4); p.rid = 'a' + i; q.rid = 'b' + i;
  const sp = G.applyUnlocks(p, 11, '2026-11-29')[0].species, sq = G.applyUnlocks(q, 11, '2026-11-29')[0].species;
  if (sp !== sq) { found = true; const u = D(G.merge(p, q)).unlocked; assert.ok(u.indexOf(sp) >= 0 && u.indexOf(sq) >= 0, '抽著無共樣，兩種都留'); }
}
assert.ok(found, '找得著抽著無共樣个 rid');
console.log('  ✅ 1. 同一觸發兩台抽著無共樣：兩種都留 PASS');

// 2. uns 合併：聯集、同一樹種取較早日期、交換／結合／冪等
a = mk(2); b = mk(2);
a.uns = { tung: '2026-11-25', luan: '2026-11-20' }; b.uns = { tung: '2026-11-22', persimmon: '2026-11-30' };
m = G.merge(a, b);
assert.deepStrictEqual(m.uns, { luan: '2026-11-20', persimmon: '2026-11-30', tung: '2026-11-22' });
const c3 = mk(2); c3.uns = { camphor: '2026-12-01' };
assert.ok(G.equal(G.merge(a, b), G.merge(b, a)));
assert.ok(G.equal(G.merge(G.merge(a, b), c3), G.merge(a, G.merge(b, c3))));
assert.ok(G.equal(G.merge(a, a), a));
assert.deepStrictEqual(G.clean({ uns: { tung: '2026-11-25', 'bad id': '2026-11-25', luan: 'nope' } }).uns, { tung: '2026-11-25' });
console.log('  ✅ 2. uns 只增不減合併 PASS');

// 3. 種著个樹種一定算解鎖（毋送樹仁）
s = mk(3);
s.plots.q1.k = 'luan';
assert.ok(D(s).unlocked.indexOf('luan') >= 0, '庭院有欒樹，圖鑑就算解鎖');
assert.strictEqual(D(s).seeds.luan, 0, '靠種著个毋額外送樹仁');
assert.ok(G.canBuy(s, 'luan', 7));
console.log('  ✅ 3. 種著个樹種算解鎖 PASS');

// 4. 抽籤用 rid，毋用地圖種子：重生地圖（換 seed、sv+1）毋影響抽籤
const base = mk(4, 111); base.rid = 'ridZ';
const other = clone(base); other.seed = 999999; other.sv = 3;
assert.strictEqual(G.applyUnlocks(base, 11, '2026-11-29')[0].species, G.applyUnlocks(other, 11, '2026-11-29')[0].species, '換地圖種子，抽籤結果一樣');
const r1 = mk(4, 111); r1.rid = 'ridQ'; const r2 = mk(4, 111); r2.rid = 'ridQ';
assert.strictEqual(G.applyUnlocks(r1, 11, '2026-11-29')[0].species, G.applyUnlocks(r2, 11, '2026-11-29')[0].species, '同 rid 同結果');
// rid 合併取字典序較小；一邊空就用另一邊
a = mk(2); b = mk(2); a.rid = 'rb'; b.rid = '';
assert.strictEqual(G.merge(a, b).rid, 'rb'); assert.strictEqual(G.merge(b, a).rid, 'rb');
b.rid = 'ra'; assert.strictEqual(G.merge(a, b).rid, 'ra');
console.log('  ✅ 4. 抽籤用 rid（重生地圖毋影響） PASS');

// 5. 重生地圖：seed＋sv，毋開新紀元；B 有未同步進度，合併後毋會被蓋掉
a = mk(3, 100); b = clone(a);
G.setEarned(a, '2026-11-02', 50);
a.seed = 777; a.sv = 1; // A 重生地圖
G.pour(b, 'q1', 'B'); G.pour(b, 'q1', 'B'); G.pour(b, 'p0', 'B'); // B 未同步个進度
m = G.merge(a, b);
assert.strictEqual(m.ep, 0);
assert.deepStrictEqual([m.seed, m.sv], [777, 1], 'sv 較大个種子勝出（毋被較小个舊種子贏回去）');
assert.strictEqual(m.spent.q1.B, 2, 'B 个淋水還在');
assert.strictEqual(m.spent.p0.B, 1);
assert.strictEqual(m.earned['2026-11-02'], 50, 'A 个入帳也在');
assert.ok(G.equal(m, G.merge(b, a)));
// sv 一樣：取較小種子；sv 較大勝，就算種子較大
const s1 = mk(2, 50), s2 = mk(2, 40); s1.sv = 2; s2.sv = 2;
assert.strictEqual(G.merge(s1, s2).seed, 40);
s1.sv = 3; assert.strictEqual(G.merge(s1, s2).seed, 50, 'sv 大个贏，毋管種子大細');
for (let i = 0; i < 100; i++) {
  const p = mk(2, 1 + (i * 7) % 5), q = mk(2, 1 + (i * 3) % 5), r = mk(2, 1 + i % 5); p.sv = i % 3; q.sv = (i >> 1) % 3; r.sv = (i >> 2) % 3;
  assert.ok(G.equal(G.merge(p, q), G.merge(q, p)));
  assert.ok(G.equal(G.merge(G.merge(p, q), r), G.merge(p, G.merge(q, r))));
}
console.log('  ✅ 5. 重生地圖 sv：另一台未同步進度毋被蓋掉、合併律 PASS');

// 6. v4→v5 升級無損
const v4 = { v: 4, ep: 2, seed: 20261128, since: '2026-11-01', earned: { '2026-11-29': 80 }, audio: {}, spent: { p0: { A: 22 }, q1: { A: 9 } }, buys: { common: { A: [2, 20] }, luan: { A: [1, 20] } },
  plots: { p0: { k: 'common', o: 0, s: 1, x: 5000, y: 5000, t: 0 }, q1: { k: 'luan', o: 1, x: 2000, y: 2000, t: 5 }, q2: { k: 'tung', o: 2, x: 8000, y: 2000, t: 6 }, q3: { k: 'common', o: 3, x: 2000, y: 8000, t: 7 } },
  adj: {}, base: {}, harv: { p0: { 1: 111 } }, unl: { plant4: 'tung', ripe1: 'tung', plant8: 'persimmon' }, unlD: { plant4: '2026-11-25', ripe1: '2026-11-27', plant8: '2026-11-29' } };
const before = JSON.stringify(v4), d4 = G.derive(G.clean(v4)); // 水缸、樹、階段、倉庫个規則 v4／v5 一樣
const v4Seeds = { common: 1, tung: 1, luan: 0, persimmon: 1 }; // v4 規則手算：購買 ＋ 每個解鎖紀錄 1 粒（tung 兩筆）− 已種
const r = G.normalize(v4, { dev: 'A', day: '2026-11-30' }, { target: 5 }); // 只測 v4→v5 這一步（現行 SCHEMA 更高）
assert.strictEqual(r.from, 4); assert.strictEqual(r.to, 5); assert.strictEqual(r.pendingConsent, null, '免同意');
assert.strictEqual(JSON.stringify(v4), before, '原資料毋動（備份由呼叫端做）');
const n5 = r.state, dn = D(n5);
assert.strictEqual(n5.v, G.SCHEMA); // clean 一律蓋上現行版本號
assert.deepStrictEqual(n5.uns, { tung: '2026-11-25', persimmon: '2026-11-29' }, 'uns 由 unl＋unlD 補出，同一樹種取較早日期');
assert.deepStrictEqual(n5.unl, v4.unl, 'unl 照留');
assert.strictEqual(n5.rid, '20261128', 'rid＝當時 seed 字串（現有玩家抽籤結果毋變）');
assert.strictEqual(n5.sv, 0);
assert.strictEqual(dn.bank, d4.bank, '水缸毋變');
assert.deepStrictEqual(dn.plots.map((p) => [p.id, p.k, p.n, p.h, p.stage]), d4.plots.map((p) => [p.id, p.k, p.n, p.h, p.stage]), '樹、階段、收成毋變');
assert.deepStrictEqual(dn.warehouse, d4.warehouse);
assert.ok(['tung', 'persimmon'].every((k) => dn.unlocked.indexOf(k) >= 0) && dn.unlocked.indexOf('luan') >= 0);
// 樹仁：v4 每個解鎖紀錄送 1（tung 兩筆＝2），v5 每樹種 1；補償讓數量毋少
['common', 'tung', 'luan', 'persimmon'].forEach((k) => assert.strictEqual(dn.seeds[k], v4Seeds[k], k + ' 樹仁數量一樣'));
assert.strictEqual(dn.seeds.tung, 1, '重複个解鎖贈送補回來，數量一樣');
// 兩台各自升級同一份 v4，再合併：毋會加倍、冪等
const u1 = G.normalize(v4, { dev: 'A', day: '2026-11-30' }, { target: 5 }).state, u2 = G.normalize(v4, { dev: 'B', day: '2026-12-01' }, { target: 5 }).state;
assert.strictEqual(D(G.merge(u1, u2)).seeds.tung, 1, '兩台各升級再合併，毋會多送');
assert.ok(G.equal(G.merge(u1, u1), u1));
// 升級後再升一次（已是 v5）：毋動
assert.strictEqual(G.normalize(clone(n5), { dev: 'A', day: '2026-11-30' }, { target: 5 }).steps.length, 0);
// v3 一路升到 v5
const v3 = { v: 3, ep: 0, seed: 777, since: '2026-11-01', earned: { '2026-11-01': 60 }, audio: {}, spent: { p0: { A: 5 } }, buys: { common: { A: [3, 30] } },
  plots: { p0: { k: 'common', o: 0, s: 1, x: 5000, y: 5000 }, a: { k: 'common', o: 1, x: 2000, y: 2000 }, b: { k: 'common', o: 2, x: 8000, y: 2000 }, c: { k: 'common', o: 3, x: 2000, y: 8000 } }, adj: {}, base: {} };
const r3 = G.normalize(v3, { dev: 'A', day: '2026-11-29' }, { target: 5 });
assert.strictEqual(r3.to, 5); assert.strictEqual(r3.state.rid, '777');
// 比 v5 新个版本毋讀
assert.strictEqual(G.normalize({ v: 6 }, {}, { target: 5 }).newer, true);
console.log('  ✅ 6. v4→v5 升級無損（uns、rid、樹仁、兩台各升級再合併） PASS');

// 7. 重複解鎖：同一樹種多個觸發＝1 粒（新規則），但已有个樹仁數量毋減
s = mk(8, 5); s.uns.tung = '2026-11-20'; s.unl.plant4 = 'tung'; s.unl.plant8 = 'tung';
assert.strictEqual(D(s).seeds.tung, 1);
console.log('  ✅ 7. 贈送每樹種 1 粒 PASS');

console.log('✅ garden_v5_test 全部通過');
