// tests/garden_v4_test.js
// 庭院帳本 v4：樹種目錄、收成（有效次數、階段、倉庫）、解鎖（觸發、抽籤、回溯、重複、限定月份）、新欄位合併、v3→v4 升級
const assert = require('assert');
const CAT = require('../js/garden/garden-catalog.js');
const G = require('../js/garden/garden-data.js');

const clone = (x) => JSON.parse(JSON.stringify(x));
const D = (s) => G.derive(s);
const plotOf = (s, id) => D(s).plots.filter((p) => p.id === id)[0];

// 造一個有 n 塊地（含起始地）、水缸充足、地圖種子固定个狀態
function mk(nPlots, seed, kinds) {
  const s = G.emptyState('2026-11-01', seed === undefined ? 4242 : seed);
  G.setEarned(s, '2026-11-01', 100000);
  for (let i = 1; i < nPlots; i++) {
    const k = (kinds && kinds[i - 1]) || 'common';
    s.plots['q' + i] = { k, o: i, x: 1000 + i * 100, y: 1000 + i * 100, t: 0 };
  }
  return s;
}
const water = (s, id, dev, n) => { for (let i = 0; i < n; i++) assert.ok(G.pour(s, id, dev), '淋第 ' + (i + 1) + ' 滴'); };

// 1. 目錄：自我檢查、相思樹門檻維持 [0,1,4,9,15,22]、價錢摎級別
assert.deepStrictEqual(CAT.validate(), []);
assert.deepStrictEqual(CAT.SPECIES.common.stages, [0, 1, 4, 9, 15, 22]);
assert.deepStrictEqual(Object.keys(CAT.SPECIES).sort(), ['camphor', 'common', 'luan', 'persimmon', 'tung']);
assert.strictEqual(CAT.SPECIES.luan.price, 20);
assert.strictEqual(CAT.cycleOf(CAT.SPECIES.common), 13);
assert.strictEqual(CAT.species('毋識个').id, 'common', '毋認得个樹種當相思樹');
console.log('  ✅ 1. 目錄 PASS');

// 2. 空狀態／plant／clean：新欄位
let s = G.emptyState('2026-11-28', 5);
assert.strictEqual(s.v, G.SCHEMA);
assert.deepStrictEqual([s.harv, s.unl, s.unlD], [{}, {}, {}]);
assert.strictEqual(s.plots.p0.t, 0);
G.setEarned(s, '2026-11-28', 100); G.buy(s, 'common', 10, 'A');
assert.ok(G.plant(s, 'common', 'A_1', 1, 30, { x: 2000, y: 2000 }, 1764000000000));
assert.strictEqual(s.plots.A_1.t, 1764000000000, '種下去記時間（毫秒）');
assert.strictEqual(D(s).plots.filter((p) => p.id === 'A_1')[0].t, 1764000000000);
let c = G.clean({ v: 4, plots: { x1: { k: 'common', o: 1, t: -5 }, x2: { k: 'common', o: 2, t: 'abc' } }, harv: { x1: { 1: 3, 2: 'z', 0: 9, '-1': 4, x: 5, '03': 7, 4: -5 } , '../e': { 1: 1 } }, unl: { plant4: 'tung', 'bad id': 'tung', ripe1: '../x' }, unlD: { plant4: '2026-11-28', ripe1: 'not-a-date' } });
assert.strictEqual(c.plots.x1.t, 0); assert.strictEqual(c.plots.x2.t, 0);
assert.deepStrictEqual(c.harv, { x1: { 1: 3, 2: 0, 4: 0 } });
assert.deepStrictEqual(c.unl, { plant4: 'tung' });
assert.deepStrictEqual(c.unlD, { plant4: '2026-11-28' });
const big = G.clean({ plots: { x: { k: 'common', o: 1 } }, harv: (() => { const o = {}; for (let i = 1; i <= 1500; i++) o[i] = 7; return { x: o }; })() });
assert.strictEqual(Object.keys(big.harv.x).length, 1000, '每塊地上限 1000 輪');
console.log('  ✅ 2. 新欄位清洗、上限、種下時間 PASS');

// 3. 收成：有效次數、階段、倉庫、淋水停用
s = mk(2);
water(s, 'q1', 'A', 21);
assert.strictEqual(plotOf(s, 'q1').stage, 4, '21 滴：開花');
assert.strictEqual(G.harvest(s, 'q1', 1000), false, '未打子毋可收');
water(s, 'q1', 'A', 1);
assert.strictEqual(plotOf(s, 'q1').stage, 5, '22 滴：打子');
assert.strictEqual(G.pour(s, 'q1', 'A'), false, '打子時淋水鈕停用，愛先收成');
assert.ok(G.harvest(s, 'q1', 1700000000000));
let p = plotOf(s, 'q1');
assert.deepStrictEqual([p.h, p.p, p.stage, p.n], [1, 9, 3, 22], '收成後退回大樹（22−13＝9），累積淋水量毋變');
assert.deepStrictEqual(D(s).warehouse, { pod: 1, wood: 1 });
assert.strictEqual(D(s).harvTotal, 1);
water(s, 'q1', 'A', 13);
assert.strictEqual(plotOf(s, 'q1').stage, 5, '再一輪 13 滴又打子');
assert.ok(G.harvest(s, 'q1', 1700000001000));
assert.deepStrictEqual(D(s).warehouse, { pod: 2, wood: 2 });
// 少見樹種：用自己个門檻、物品
s = mk(2, 4242, ['persimmon']);
water(s, 'q1', 'A', 32);
assert.strictEqual(plotOf(s, 'q1').stage, 4);
water(s, 'q1', 'A', 1);
assert.strictEqual(plotOf(s, 'q1').stage, 5);
assert.ok(G.harvest(s, 'q1', 5));
assert.deepStrictEqual(D(s).warehouse, { persimmon: 1, wood: 1 });
assert.strictEqual(plotOf(s, 'q1').p, 33 - 19);
// 毋認得个樹種也毋會爛
s = mk(2, 4242, ['future_tree']);
assert.strictEqual(plotOf(s, 'q1').stage, 0);
console.log('  ✅ 3. 收成（有效次數、階段退回、倉庫、淋水停用） PASS');

// 4. 兩台裝置同時收成同一輪：同一個鍵，只算一次；之後毋會自動收下一輪
s = mk(2);
water(s, 'q1', 'A', 22);
const A = clone(s), B = clone(s);
assert.ok(G.harvest(A, 'q1', 100));
assert.ok(G.harvest(B, 'q1', 200));
assert.deepStrictEqual(A.harv.q1, { 1: 100 }); assert.deepStrictEqual(B.harv.q1, { 1: 200 });
const AB = G.merge(A, B);
assert.deepStrictEqual(AB.harv.q1, { 1: 100 }, '同一輪取較早个時間');
assert.strictEqual(plotOf(AB, 'q1').h, 1);
assert.deepStrictEqual(D(AB).warehouse, { pod: 1, wood: 1 });
assert.ok(G.equal(G.merge(A, B), G.merge(B, A)));
// 合併後再淋一輪：樹照常打子，愛按收成才收，毋會自動收；收个係第 2 輪
const AB2 = clone(AB);
water(AB2, 'q1', 'A', 12);
assert.strictEqual(plotOf(AB2, 'q1').stage, 4, '12 滴：開花，未打子');
assert.strictEqual(plotOf(AB2, 'q1').h, 1);
water(AB2, 'q1', 'A', 1);
assert.strictEqual(plotOf(AB2, 'q1').stage, 5, '打子等人收，毋會自動收');
assert.strictEqual(plotOf(AB2, 'q1').h, 1);
assert.deepStrictEqual(D(AB2).warehouse, { pod: 1, wood: 1 });
assert.ok(G.harvest(AB2, 'q1', 300));
assert.deepStrictEqual(AB2.harv.q1, { 1: 100, 2: 300 });
// 落後个裝置（淨知道第 1 輪）收第 1 輪，合併進較前个裝置，毋影響第 2 輪
const stale = clone(s); assert.ok(G.harvest(stale, 'q1', 150));
const mm = G.merge(AB2, stale);
assert.deepStrictEqual(mm.harv.q1, { 1: 100, 2: 300 });
assert.strictEqual(plotOf(mm, 'q1').h, 2);
// 同一輪毋可重複收；未打子毋可收
assert.strictEqual(G.harvest(AB2, 'q1', 400), false);
console.log('  ✅ 4. 兩台同時收成（同一輪算一次、毋會自動收下一輪） PASS');

// 5. 合併：新欄位个交換律、結合律、冪等（含隨機）
let seedR = 12345;
const rnd = (n) => { seedR = (seedR * 1103515245 + 12345) & 0x7fffffff; return seedR % n; };
function randState() {
  const x = G.emptyState('2026-11-01', 100 + rnd(3));
  const ids = ['q1', 'q2', 'q3'];
  ids.forEach((id) => { if (rnd(3)) x.plots[id] = { k: { q1: 'common', q2: 'tung', q3: 'luan' }[id], o: Number(id[1]), x: 1000 + rnd(3) * 1000, y: 1000, t: rnd(2) ? 0 : 1000 + rnd(5) }; });
  ids.forEach((id) => { if (x.plots[id] && rnd(2)) { x.harv[id] = {}; for (let r = 1; r <= 3; r++) if (rnd(2)) x.harv[id][r] = 100 * (rnd(3) + 1); } });
  ['plant4', 'plant8', 'ripe1', 'harv10'].forEach((t) => { if (rnd(2)) { x.unl[t] = ['tung', 'camphor', 'luan', 'persimmon'][rnd(4)]; x.unlD[t] = '2026-11-' + (10 + rnd(15)); } });
  return x;
}
for (let i = 0; i < 300; i++) {
  const a = randState(), b = randState(), cc = randState();
  assert.ok(G.equal(G.merge(a, b), G.merge(b, a)), '交換律 #' + i);
  assert.ok(G.equal(G.merge(G.merge(a, b), cc), G.merge(a, G.merge(b, cc))), '結合律 #' + i);
  assert.ok(G.equal(G.merge(a, a), a), '冪等 #' + i);
  assert.ok(G.equal(G.merge(G.merge(a, b), b), G.merge(a, b)), '重複合併 #' + i);
}
console.log('  ✅ 5. 新欄位合併：交換律、結合律、冪等（300 組隨機） PASS');

// 6. 合併細節：t 取非 0 較小者；unl 同觸發取字母序較小；unlD 取較早；同格取聯集
let a = mk(2), b = mk(2);
a.plots.q1.t = 0; b.plots.q1.t = 900;
assert.strictEqual(G.merge(a, b).plots.q1.t, 900, '非 0 勝過 0');
a.plots.q1.t = 700;
assert.strictEqual(G.merge(a, b).plots.q1.t, 700, '取非 0 較小者');
a.unl.plant4 = 'tung'; b.unl.plant4 = 'camphor'; a.unlD.plant4 = '2026-11-20'; b.unlD.plant4 = '2026-11-12';
assert.strictEqual(G.merge(a, b).unl.plant4, 'camphor');
assert.strictEqual(G.merge(b, a).unl.plant4, 'camphor');
assert.strictEqual(G.merge(a, b).unlD.plant4, '2026-11-12');
a.harv.q1 = { 1: 50, 2: 70 }; b.harv.q1 = { 1: 40, 3: 90 };
assert.deepStrictEqual(G.merge(a, b).harv.q1, { 1: 40, 2: 70, 3: 90 }, '聯集；同一輪取較早');
console.log('  ✅ 6. 合併細節 PASS');

// 7. 解鎖觸發：由帳本推算
s = mk(3);
assert.deepStrictEqual(G.pendingTriggers(s), []);
s = mk(4);
assert.deepStrictEqual(G.pendingTriggers(s), ['plant4']);
s = mk(8);
assert.deepStrictEqual(G.pendingTriggers(s), ['plant4', 'plant8']);
s = mk(2);
water(s, 'q1', 'A', 22);
assert.deepStrictEqual(G.pendingTriggers(s), ['ripe1'], '第一棵打子');
G.harvest(s, 'q1', 1);
assert.deepStrictEqual(G.pendingTriggers(s), ['ripe1'], '收成後（退回大樹）仍然算打子過');
console.log('  ✅ 7. 觸發條件（種棵數、打子、收成數） PASS');

// 8. 回溯解鎖：v3 舊存檔已種 4 棵，升級後一次解鎖；冪等
const v3 = { v: 3, ep: 0, seed: 777, since: '2026-11-01', earned: { '2026-11-01': 60 }, audio: {}, spent: { p0: { A: 5 } }, buys: { common: { A: [3, 30] } },
  plots: { p0: { k: 'common', o: 0, s: 1, x: 5000, y: 5000 }, a: { k: 'common', o: 1, x: 2000, y: 2000 }, b: { k: 'common', o: 2, x: 8000, y: 2000 }, c: { k: 'common', o: 3, x: 2000, y: 8000 } }, adj: {}, base: {} };
const v3before = JSON.stringify(v3);
let r = G.normalize(v3, { dev: 'A', day: '2026-11-29' });
assert.strictEqual(r.from, 3); assert.strictEqual(r.to, G.SCHEMA); assert.strictEqual(r.pendingConsent, null, '升級毋使同意');
assert.strictEqual(JSON.stringify(v3), v3before, '原資料毋動（備份由呼叫端做）');
assert.ok(r.steps.some((x) => x.from === 3 && x.to === 4));
s = r.state;
assert.strictEqual(s.v, G.SCHEMA);
assert.strictEqual(s.plots.a.t, 0, '舊地 t＝0');
assert.deepStrictEqual([s.harv, s.unl, s.unlD], [{}, {}, {}]);
const d0 = D(s);
assert.strictEqual(d0.bank, 60 - 5 - 30, '水缸毋變');
assert.deepStrictEqual(d0.plots.map((q) => q.n), [5, 0, 0, 0]);
assert.strictEqual(d0.seeds.common, 0);
const got = G.applyUnlocks(s, 11, '2026-11-29');
assert.strictEqual(got.length, 1);
assert.strictEqual(got[0].trigger, 'plant4');
const sp = got[0].species;
assert.ok(['tung', 'camphor', 'luan', 'persimmon'].includes(sp));
assert.strictEqual(s.unl.plant4, sp); assert.strictEqual(s.unlD.plant4, '2026-11-29');
assert.strictEqual(D(s).seeds[sp], 1, '解鎖送 1 粒樹仁');
assert.strictEqual(D(s).bank, d0.bank, '水缸毋變');
assert.deepStrictEqual(G.applyUnlocks(s, 11, '2026-11-30'), [], '冪等');
assert.strictEqual(s.unlD.plant4, '2026-11-29');
// 解鎖後可以種
assert.ok(G.plant(s, sp, 'X_1', 9, 30, { x: 5000, y: 8800 }, 5));
assert.strictEqual(D(s).seeds[sp], 0);
console.log('  ✅ 8. v3→v4 升級、回溯解鎖（水缸毋變、冪等、送樹仁） PASS');

// 9. 抽籤確定性：同樣个種子／觸發／已解鎖 → 同一種；兩台裝置算出來一樣；毋會抽著已解鎖个
const x1 = mk(8, 999), x2 = mk(8, 999);
const g1 = G.applyUnlocks(x1, 11, '2026-11-29'), g2 = G.applyUnlocks(x2, 11, '2026-11-30');
assert.deepStrictEqual(g1.map((z) => z.species), g2.map((z) => z.species), '兩台抽著同一種');
assert.strictEqual(new Set(g1.map((z) => z.species)).size, g1.length, '同一輪毋會抽著重複');
assert.ok(G.equal(G.merge(x1, x2).unl, x1.unl) , '合併後解鎖一樣');
const seen = new Set();
for (let sd = 1; sd <= 400; sd++) { const t = mk(4, sd); seen.add(G.applyUnlocks(t, 11, '2026-11-29')[0].species); }
assert.deepStrictEqual([...seen].sort(), ['camphor', 'luan', 'persimmon', 'tung'], '各樹種都有機會');
// 權重：普通樹（tung、camphor）比少見（luan、persimmon）常出現
const cnt = {};
for (let sd = 1; sd <= 2000; sd++) { const k = G.drawSpecies(sd, 'plant4', ['common'], 11); cnt[k] = (cnt[k] || 0) + 1; }
assert.ok(cnt.tung > cnt.luan * 1.3 && cnt.camphor > cnt.persimmon * 1.3, '普通較常見：' + JSON.stringify(cnt));
// 全部解鎖完：毋抽、觸發留等
const full = mk(4);
['tung', 'camphor', 'luan', 'persimmon'].forEach((k, i) => { full.unl['harv' + (i + 1)] = k; });
assert.deepStrictEqual(G.applyUnlocks(full, 11, '2026-11-29'), []);
assert.deepStrictEqual(G.pendingTriggers(full), ['plant4'], '無樹種可抽，觸發留等');
console.log('  ✅ 9. 確定性抽籤、權重、毋抽已解鎖 PASS');

// 10. 同步後抽著重複：多送一粒，毋報錯
a = mk(8, 31); b = mk(8, 31);
a.unl.plant4 = 'tung'; a.unlD.plant4 = '2026-11-20';
b.unl.plant8 = 'tung'; b.unlD.plant8 = '2026-11-21';
const dup = G.merge(a, b);
assert.deepStrictEqual([dup.unl.plant4, dup.unl.plant8], ['tung', 'tung']);
assert.strictEqual(D(dup).seeds.tung, 1, 'v5：每個樹種送 1 粒（重複觸發毋再多送）');
assert.deepStrictEqual(D(dup).unlocked, ['common', 'tung']);
assert.deepStrictEqual(G.applyUnlocks(dup, 11, '2026-11-29'), [], '之後毋再重複抽這兩個觸發');
// 同一觸發兩台抽著無共樣：觸發紀錄取字母序較小，但兩種樹種都算解鎖（v5：只增不收）
a = mk(4, 31); b = mk(4, 31);
a.unl.plant4 = 'tung'; b.unl.plant4 = 'luan'; a.uns.tung = '2026-11-20'; b.uns.luan = '2026-11-21'; // 真實流程 applyUnlocks 會同時寫 uns
b.plots.Z = { k: 'luan', o: 99, x: 7000, y: 7000, t: 1 };
const conf = G.merge(a, b);
assert.strictEqual(conf.unl.plant4, 'luan');
assert.deepStrictEqual(D(conf).unlocked, ['common', 'luan', 'tung'], '兩種都留');
assert.strictEqual(D(conf).seeds.luan, 0, '送 1 粒、已種 1 棵');
assert.strictEqual(D(conf).seeds.tung, 1);
assert.ok(conf.plots.Z, '種著个樹還在');
console.log('  ✅ 10. 同步後重複／分歧 PASS');

// 11. 限定月份：限定樹只在該月抽得到、換得到；其他月份留等
CAT.SPECIES.xmas = { id: 'xmas', tier: 'season', price: CAT.TIERS.season.price, stages: CAT.STAGES.rare, item: 'persimmon', months: [12], name: '（測試）聖誕樹' };
try {
  assert.deepStrictEqual(CAT.validate(), []);
  const inDec = new Set(), inNov = new Set();
  for (let sd = 1; sd <= 600; sd++) {
    inDec.add(G.drawSpecies(sd, 'plant4', ['common'], 12));
    inNov.add(G.drawSpecies(sd, 'plant4', ['common'], 11));
  }
  assert.ok(inDec.has('xmas'), '12 月抽得到');
  assert.ok(!inNov.has('xmas'), '11 月抽毋到');
  // 剩限定樹：非該月無可抽，觸發留等；到該月正抽
  const only = mk(4, 5);
  ['tung', 'camphor', 'luan', 'persimmon'].forEach((k, i) => { only.unl['harv' + (i + 1)] = k; });
  assert.deepStrictEqual(G.applyUnlocks(only, 11, '2026-11-29'), []);
  assert.deepStrictEqual(G.pendingTriggers(only), ['plant4']);
  const dec = G.applyUnlocks(only, 12, '2026-12-05');
  assert.deepStrictEqual(dec, [{ trigger: 'plant4', species: 'xmas' }]);
  // 解鎖後換樹仁：限定樹只在該月
  assert.strictEqual(G.canBuy(only, 'xmas', 12), true);
  assert.strictEqual(G.canBuy(only, 'xmas', 1), false, '錯過就等明年');
  assert.strictEqual(G.canBuy(only, 'tung', 7), true, '一般樹解鎖後全年自由選');
  assert.strictEqual(G.canBuy(mk(4), 'tung', 7), false, '未解鎖毋可換');
  assert.strictEqual(G.canBuy(mk(4), 'common', 7), true);
} finally { delete CAT.SPECIES.xmas; }
console.log('  ✅ 11. 限定月份 PASS');

// 12. 倉庫、樹仁數量
s = mk(3, 4242, ['tung']);
s.buys.common = { A: [4, 40] };
s.unl.plant4 = 'tung';
let dd = D(s);
assert.strictEqual(dd.seeds.common, 4 - 1, '購買數−已種數（q2 係 common，q1 係 tung）');
assert.strictEqual(dd.seeds.tung, 1 - 1, '解鎖贈送−已種數');
water(s, 'q1', 'A', 22); G.harvest(s, 'q1', 1);
assert.deepStrictEqual(D(s).warehouse, { tung_flower: 1, tung_seed: 1, wood: 1 });
console.log('  ✅ 12. 倉庫、樹仁數量 PASS');

// 13. 新版本（v5）毋讀；v4 資料正常讀
assert.strictEqual(G.normalize({ v: G.SCHEMA + 1, whatever: 1 }, {}, {}).newer, true);
assert.strictEqual(G.normalize({ v: G.SCHEMA + 1 }, {}, {}).state, null);
r = G.normalize(clone(mk(2)), { dev: 'A', day: '2026-11-29' });
assert.strictEqual(r.newer, false); assert.strictEqual(r.steps.length, 0);
console.log('  ✅ 13. 比本機新个版本毋讀 PASS');

// 14. 高紀元整包取代（含新欄位）：重設後收成、解鎖紀錄跟著歸零
a = mk(4); G.applyUnlocks(a, 11, '2026-11-29');
b = G.newEpoch(a, 5, (c2) => { c2.harv = {}; c2.unl = {}; c2.unlD = {}; });
assert.ok(G.equal(G.merge(a, b), b) && G.equal(G.merge(b, a), b));
console.log('  ✅ 14. 紀元取代 PASS');

console.log('✅ garden_v4_test 全部通過');
