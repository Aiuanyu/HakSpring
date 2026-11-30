// tests/garden_v6_test.js
// 庭院帳本 v6：v5→v6 升級、大粒判定（兩台一致）、切開只能一次、倉庫推算（柴、桐子、開獎、加工等待、名產碎片）、放置摎收回、合併三律
const assert = require('assert');
const G = require('../js/garden/garden-data.js');
const CAT = require('../js/garden/garden-catalog.js');

const clone = (x) => JSON.parse(JSON.stringify(x));
const NOW = Date.UTC(2026, 11, 5);
const D = (s, c, now) => G.derive(s, c, now === undefined ? NOW : now);
function mk(rid) {
  const s = G.emptyState('2026-11-01', 4242);
  s.rid = rid || 'ridX';
  G.setEarned(s, '2026-11-01', 100000);
  return s;
}
// 收成 n 輪（p0 相思樹 stages [..,9,..,22]，一輪 13 滴）
function harvestN(s, id, n) {
  for (let i = 0; i < n; i++) {
    const pl = D(s).plots.filter((q) => q.id === id)[0];
    const sp = CAT.species(pl.k);
    s.spent[id] = s.spent[id] || {};
    s.spent[id].A = (s.spent[id].A || 0) + Math.max(0, sp.stages[5] - pl.p);
    assert.ok(G.harvest(s, id, 1000 + i), 'harvest ' + i);
  }
}
function addPlot(s, id, k, o) { s.plots[id] = { k, o, x: 1000 + o * 700, y: 1000 + o * 700, t: 1 }; }

console.log('🧪 garden v6 tests...');
assert.strictEqual(G.SCHEMA, 6);
assert.deepStrictEqual(CAT.validate(), []);

// 1. v5→v6 升級：只增欄位、原本資料毋變、免同意、原物件毋動
{
  const v5 = { v: 5, ep: 1, seed: 99, sv: 0, rid: 'r5', since: '2026-11-01', earned: { '2026-11-29': 80 }, audio: {}, spent: { p0: { A: 22 } }, buys: { common: { A: [2, 20] } },
    plots: { p0: { k: 'common', o: 0, s: 1, x: 5000, y: 5000, t: 0 }, q1: { k: 'tung', o: 1, x: 2000, y: 2000, t: 5 } },
    adj: {}, base: {}, harv: { p0: { 1: 111 } }, unl: { plant4: 'tung' }, unlD: { plant4: '2026-11-25' }, uns: { tung: '2026-11-25' } };
  const before = JSON.stringify(v5);
  const r = G.normalize(v5, { dev: 'A', day: '2026-12-01' });
  assert.strictEqual(r.from, 5); assert.strictEqual(r.to, 6); assert.strictEqual(r.pendingConsent, null); assert.strictEqual(r.newer, false);
  assert.strictEqual(JSON.stringify(v5), before, '原資料毋動（備份由呼叫端做）');
  const s = r.state;
  assert.strictEqual(s.v, 6);
  assert.deepStrictEqual([s.cut, s.deco, s.dlx], [{}, {}, {}]);
  ['ep', 'seed', 'rid', 'since', 'earned', 'spent', 'buys', 'plots', 'harv', 'unl', 'unlD', 'uns'].forEach((k) => assert.deepStrictEqual(s[k], clean5(v5)[k], k + ' 毋變'));
  function clean5(x) { return G.clean(x); }
  assert.strictEqual(G.normalize(clone(s), { dev: 'A' }).steps.length, 0, '已係 v6：毋再升級');
  assert.strictEqual(G.normalize({ v: 7 }, {}, {}).newer, true, '比 v6 新个版本毋碰');
  assert.ok(G.MIGRATIONS.some((m) => m.from === 5 && m.to === 6 && m.consent === false));
  // 兩台各自升級同一份 v5 再合併：冪等
  const u1 = G.normalize(v5, { dev: 'A', day: '2026-12-01' }).state, u2 = G.normalize(v5, { dev: 'B', day: '2026-12-02' }).state;
  assert.ok(G.equal(G.merge(u1, u2), u1));
  console.log('  ✅ 1. v5→v6 升級 PASS');
}

// 2. 大粒判定：同 rid、地塊、輪次兩台一致；機率約 BIG.p；獎品也確定性
{
  const a = mk('same'), b = mk('same');
  let big = 0;
  for (let r = 1; r <= 4000; r++) {
    assert.strictEqual(G.isBig(a, 'p0', r), G.isBig(b, 'p0', r));
    if (G.isBig(a, 'p0', r)) big++;
  }
  assert.ok(Math.abs(big / 4000 - CAT.BIG.p) < 0.03, '大粒比例接近 BIG.p：' + big / 4000);
  assert.notStrictEqual(Array.from({ length: 200 }, (_, i) => G.isBig(mk('r1'), 'p0', i + 1)).join(), Array.from({ length: 200 }, (_, i) => G.isBig(mk('r2'), 'p0', i + 1)).join(), '換 rid 結果會變');
  const kinds = {};
  for (let r = 1; r <= 400; r++) { const p = G.prizeOf(a, 'p0', r, 'tung', ['common', 'tung']); kinds[p.kind] = 1; assert.deepStrictEqual(p, G.prizeOf(b, 'p0', r, 'tung', ['common', 'tung'])); }
  assert.deepStrictEqual(Object.keys(kinds).sort(), ['drops', 'same', 'seed', 'wood'], '四種獎品都抽得著');
  console.log('  ✅ 2. 大粒判定兩台一致 PASS');
}

// 3. 切開：只能切「已收成、是大粒、無切過」个輪次；兩台各切同一輪取較早時間
{
  const s = mk();
  harvestN(s, 'p0', 60);
  const d = D(s), bigs = d.plots[0].bigs;
  assert.ok(bigs.length > 0 && bigs.every((x) => x.cut === false));
  const rounds = []; for (let r = 1; r <= 60; r++) rounds.push(r);
  const nonBig = rounds.filter((r) => !G.isBig(s, 'p0', r))[0], isBig = bigs[0].round;
  assert.strictEqual(G.cutBig(s, 'p0', nonBig, 5), false, '非大粒毋准切');
  assert.strictEqual(G.cutBig(s, 'p0', 61, 5), false, '還無收成个輪次毋准切');
  assert.strictEqual(G.cutBig(s, 'nope', isBig, 5), false);
  assert.strictEqual(G.cutBig(s, 'p0', 'x', 5), false);
  const A = clone(s), B = clone(s);
  assert.ok(G.cutBig(A, 'p0', isBig, 300));
  assert.strictEqual(G.cutBig(A, 'p0', isBig, 400), false, '切過毋可再切');
  assert.ok(G.cutBig(B, 'p0', isBig, 200));
  const AB = G.merge(A, B);
  assert.strictEqual(AB.cut.p0[isBig][0], 200, '同格取較早');
  assert.ok(G.equal(AB, G.merge(B, A)));
  assert.ok(D(AB).plots[0].bigs.filter((x) => x.round === isBig)[0].cut);
  assert.ok(D(AB).plots[0].bigs.filter((x) => x.round === isBig)[0].prize, '切開後有獎品描述');
  assert.strictEqual(D(AB).prizes.length, 1);
  console.log('  ✅ 3. 切開只能一次、合併取較早 PASS');
}

// 3b. 樹仁獎品樹種切開當下就定：之後解鎖新樹種毋會變；兩台解鎖集不同各切同一輪，合併收斂
{
  const s = mk(); harvestN(s, 'p0', 120);
  const seedRound = D(s).plots[0].bigs.map((b) => b.round).filter((r) => G.prizeOf(s, 'p0', r, 'common', ['common']).kind === 'seed')[0];
  assert.ok(seedRound, '找得著 seed 獎品个大粒');
  const A = clone(s), B = clone(s);
  ['tung', 'luan', 'camphor', 'persimmon'].forEach((k) => { B.uns[k] = '2026-11-02'; });
  assert.ok(G.cutBig(A, 'p0', seedRound, 100) && G.cutBig(B, 'p0', seedRound, 200));
  assert.strictEqual(A.cut.p0[seedRound][1], 'common', 'A 淨解鎖 common');
  const kB = B.cut.p0[seedRound][1];
  assert.ok(kB && CAT.SPECIES[kB]);
  const before = D(A).prizes.filter((z) => z.round === seedRound)[0].prize.species;
  A.uns.tung = '2026-11-03'; A.uns.luan = '2026-11-03'; A.uns.camphor = '2026-11-03'; A.uns.persimmon = '2026-11-03'; // 之後解鎖新樹種
  assert.strictEqual(D(A).prizes.filter((z) => z.round === seedRound)[0].prize.species, before, '切開後解鎖新樹種，獎品樹種毋變');
  const m = G.merge(A, B);
  assert.ok(G.equal(m, G.merge(B, A)));
  assert.deepStrictEqual(m.cut.p0[seedRound], [100, 'common'], 't 較早个整筆勝出');
  assert.strictEqual(D(m).prizes.filter((z) => z.round === seedRound)[0].prize.species, 'common');
  // 同 t 取 k 較小者
  const C = clone(s), E = clone(s); C.cut.p0 = { [seedRound]: [5, 'tung'] }; E.cut.p0 = { [seedRound]: [5, 'luan'] };
  assert.deepStrictEqual(G.merge(C, E).cut.p0[seedRound], [5, 'luan']);
  assert.ok(G.equal(G.merge(C, E), G.merge(E, C)));
  // 舊格式（數字）照現況抽
  const L = clone(s); L.cut.p0 = { [seedRound]: 7 };
  assert.strictEqual(D(L).prizes[0].prize.kind, 'seed');
  console.log('  ✅ 3b. 樹仁獎品樹種切開當下記錄 PASS');
}

// 4. 倉庫推算：柴、油桐桐花＋桐子、獎品進倉庫（seed／drops／same／wood）
{
  const s = mk(); addPlot(s, 'q1', 'tung', 1);
  harvestN(s, 'p0', 1); harvestN(s, 'q1', 2);
  assert.deepStrictEqual(D(s).warehouse, { pod: 1, tung_flower: 2, tung_seed: 2, wood: 3 }, '每次收成：物品清單各 1 ＋柴 1');
  assert.deepStrictEqual(D(s).short, {});
  // 切開所有大粒，獎品逐項對得上
  const t = mk('prize'); addPlot(t, 'q1', 'tung', 1); t.uns.tung = '2026-11-02';
  harvestN(t, 'q1', 80);
  const before = D(t), bankBefore = before.rawBank, seedsBefore = clone(before.seeds);
  const base = clone(before.warehouse);
  before.plots.filter((q) => q.id === 'q1')[0].bigs.forEach((b) => assert.ok(G.cutBig(t, 'q1', b.round, 9)));
  const after = D(t), exp = clone(base); let drops = 0; const seedAdd = {};
  after.prizes.forEach((z) => {
    const p = z.prize;
    if (p.kind === 'same') exp[p.item] = (exp[p.item] || 0) + p.n;
    else if (p.kind === 'wood') exp.wood = (exp.wood || 0) + p.n;
    else if (p.kind === 'drops') drops += p.n;
    else seedAdd[p.species] = (seedAdd[p.species] || 0) + 1;
  });
  assert.ok(after.prizes.length > 0);
  assert.deepStrictEqual(after.warehouse, exp);
  assert.strictEqual(after.rawBank, bankBefore + drops);
  Object.keys(seedAdd).forEach((k) => { assert.ok(after.unlocked.indexOf(k) >= 0, '樹仁獎品係已解鎖樹種'); assert.strictEqual(after.seeds[k], (seedsBefore[k] || 0) + seedAdd[k]); });
  console.log('  ✅ 4. 倉庫推算（柴、桐子、開獎）PASS');
}

// 5. 加工等待：材料即時扣、產出等期滿正算；毋識个配方略過；負數顯示 0 並回報 short、已做个照留
{
  const s = mk(); addPlot(s, 'q1', 'persimmon', 1);
  s.spent.q1 = { A: 33 + 19 * 2 }; for (let r = 1; r <= 3; r++) s.harv.q1 = Object.assign(s.harv.q1 || {}, { [r]: 1 });
  assert.strictEqual(D(s).warehouse.persimmon, 3);
  const t0 = NOW;
  const cr = { v: 1, crafts: { A_1: { r: 'hoshigaki', t: t0 } } };
  let d = D(s, cr, t0 + 1000);
  assert.strictEqual(d.warehouse.persimmon, undefined, '材料已扣');
  assert.strictEqual(d.warehouse.hoshigaki, undefined, '1 天未滿，還無產出');
  assert.deepStrictEqual(d.pendingCrafts.map((x) => [x.id, x.ready]), [['A_1', t0 + CAT.DAY_MS]]);
  d = D(s, cr, t0 + CAT.DAY_MS);
  assert.strictEqual(d.warehouse.hoshigaki, 1, '期滿正算');
  assert.strictEqual(d.pendingCrafts.length, 0);
  assert.strictEqual(D(s, { A_1: { r: 'hoshigaki', t: t0 } }, t0 + CAT.DAY_MS).warehouse.hoshigaki, 1, '也接受直接傳 { id: {r,t} }');
  assert.deepStrictEqual(D(s, { v: 1, crafts: { X: { r: 'future_recipe', t: 1 } } }).warehouse, D(s).warehouse, '毋識个配方略過');
  // 離線雙合成：同一批材料做兩次 → 負數顯示 0，做出个東西照留
  const two = { crafts: { A_1: { r: 'hoshigaki', t: t0 }, B_1: { r: 'hoshigaki', t: t0 + 5 } } };
  d = D(s, two, t0 + 2 * CAT.DAY_MS);
  assert.strictEqual(d.warehouse.persimmon, undefined);
  assert.strictEqual(d.short.persimmon, 3, '欠 3 个柿仔');
  assert.strictEqual(d.warehouse.hoshigaki, 2, '已做出个柿餅照留');
  console.log('  ✅ 5. 加工等待、負數處理 PASS');
}

// 6. 放置摎收回：place 要倉庫有料、place:true；收回毋刪；放置中佔倉庫
{
  const s = mk(); addPlot(s, 'q1', 'tung', 1);
  assert.strictEqual(G.place(s, 'tung_flower', 100, 100, NOW, 'A'), null, '倉庫無就毋能放');
  harvestN(s, 'q1', 2);
  assert.strictEqual(G.place(s, 'tung_seed', 100, 100, NOW, 'A'), null, '桐子毋係 place 物品');
  assert.strictEqual(G.place(s, 'tung_flower', -1, 100, NOW, 'A'), null);
  assert.strictEqual(G.place(s, 'tung_flower', 100, 100, NOW, 'bad dev'), null);
  const id1 = G.place(s, 'tung_flower', 1234.4, 5678, NOW, 'A'), id2 = G.place(s, 'tung_flower', 2000, 2000, NOW, 'A');
  assert.deepStrictEqual([id1, id2], ['A_1', 'A_2']);
  assert.deepStrictEqual(s.deco.A_1, { k: 'tung_flower', x: 1234, y: 5678, t: NOW, off: 0 });
  assert.strictEqual(D(s).warehouse.tung_flower, undefined, '放置中个佔倉庫');
  assert.strictEqual(D(s).placed.tung_flower, 2);
  assert.strictEqual(G.place(s, 'tung_flower', 1, 1, NOW, 'A'), null, '放完矣');
  assert.ok(G.unplace(s, 'A_1', NOW + 10));
  assert.strictEqual(G.unplace(s, 'A_1', NOW + 20), false, '收回過毋再收');
  assert.strictEqual(G.unplace(s, 'nope', 1), false);
  assert.strictEqual(s.deco.A_1.off, NOW + 10, '收回只記時間，毋刪');
  assert.strictEqual(D(s).warehouse.tung_flower, 1);
  assert.strictEqual(G.place(s, 'tung_flower', 3, 3, NOW + 30, 'A'), 'A_3', '流水號續增、毋重用');
  // 用合成紀錄放：木頭做个凳仔要先合成
  const crafts = { crafts: { A_1: { r: 'camphor_stool', t: 1 } } };
  const w = mk(); addPlot(w, 'q1', 'camphor', 1); harvestN(w, 'q1', 4); // 樟腦 4、柴 4
  assert.strictEqual(G.place(w, 'camphor_stool', 1, 1, NOW, 'A', crafts), 'A_1');
  assert.strictEqual(G.place(w, 'camphor_stool', 1, 1, NOW, 'A', crafts), null, '只做一張凳仔');
  assert.strictEqual(G.place(w, 'camphor_stool', 1, 1, NOW, 'A'), null, '無合成紀錄就無凳仔');
  console.log('  ✅ 6. 放置與收回 PASS');
}

// 7. 名產碎片：每腔 per 次 ¼ 片，4 片 1 个；整數進倉庫、餘數碎片
{
  const s = mk();
  const per = CAT.LOCAL.per;
  for (let i = 0; i < per * 4 * 2 + per * 3 + 2; i++) assert.ok(G.noteLearn(s, '2026-12-01', 'ha', i % 2 ? 'A' : 'B'));
  for (let i = 0; i < per - 1; i++) G.noteLearn(s, '2026-12-02', 'na', 'A');
  const d = D(s);
  assert.strictEqual(d.warehouse.local_ha, 2);
  assert.strictEqual(d.frags.local_ha, 3, '餘 3 片');
  assert.strictEqual(d.frags.local_na, 0);
  assert.strictEqual(d.warehouse.local_na, undefined);
  G.noteLearn(s, '2026-12-02', 'na', 'A');
  assert.strictEqual(D(s).frags.local_na, 1);
  assert.strictEqual(G.noteLearn(s, 'bad', 'ha', 'A'), false);
  assert.strictEqual(G.noteLearn(s, '2026-12-01', '壞', 'A'), false);
  assert.deepStrictEqual(Object.keys(D(s).learn).sort(), ['ha', 'na']);
  console.log('  ✅ 7. 名產碎片 PASS');
}

// 8. 合併三律（交換、結合、冪等）：cut、deco、dlx 全部欄位
{
  function rnd(seed) { let x = seed; return () => { x = (x * 1103515245 + 12345) & 0x7fffffff; return x / 0x7fffffff; }; }
  function gen(seed) {
    const r = rnd(seed), s = mk('rid' + (seed % 3));
    ['p0', 'q1'].forEach((id) => { s.cut[id] = {}; for (let i = 0; i < 4; i++) if (r() < 0.6) s.cut[id][1 + Math.floor(r() * 5)] = r() < 0.3 ? Math.floor(r() * 1000) : [Math.floor(r() * 4), ['', 'tung', 'luan'][Math.floor(r() * 3)]]; });
    for (let i = 0; i < 5; i++) if (r() < 0.8) {
      const id = ['A_1', 'A_2', 'B_1'][Math.floor(r() * 3)];
      s.deco[id] = { k: ['oil_lamp', 'tung_flower', 'camphor_stool'][Math.floor(r() * 3)], x: Math.floor(r() * 3) * 100, y: Math.floor(r() * 3) * 100, t: Math.floor(r() * 4), off: r() < 0.5 ? 0 : Math.floor(r() * 50) };
    }
    for (let i = 0; i < 6; i++) { const d = '2026-12-0' + (1 + Math.floor(r() * 3)); const c = ['si', 'na', 'ha'][Math.floor(r() * 3)]; s.dlx[d] = s.dlx[d] || {}; s.dlx[d][c] = s.dlx[d][c] || {}; s.dlx[d][c][['A', 'B'][Math.floor(r() * 2)]] = Math.floor(r() * 20); }
    return s;
  }
  for (let i = 0; i < 200; i++) {
    const a = gen(i * 3 + 1), b = gen(i * 3 + 2), c = gen(i * 3 + 3);
    assert.ok(G.equal(G.merge(a, b), G.merge(b, a)), '交換 ' + i);
    assert.ok(G.equal(G.merge(G.merge(a, b), c), G.merge(a, G.merge(b, c))), '結合 ' + i);
    assert.ok(G.equal(G.merge(a, a), G.normalize(a, {}).state), '冪等 ' + i);
    const m = G.merge(a, b);
    assert.ok(G.equal(G.merge(m, a), m) && G.equal(G.merge(m, b), m), '再合併毋變 ' + i);
  }
  // deco 規則：同 id 收回取較大 off；位置取 t 較早者
  const a = mk(), b = mk();
  a.deco.A_1 = { k: 'oil_lamp', x: 1, y: 1, t: 10, off: 0 };
  b.deco.A_1 = { k: 'oil_lamp', x: 9, y: 9, t: 5, off: 77 };
  const m = G.merge(a, b);
  assert.deepStrictEqual(m.deco.A_1, { k: 'oil_lamp', x: 9, y: 9, t: 5, off: 77 });
  // 帳本壞資料清洗
  const dirty = mk(); dirty.cut = { p0: { 0: 1, 1: 5, abc: 3, 99999999: 1 }, '壞 id': { 1: 1 } }; dirty.deco = { A_1: { k: '壞 k', x: 1 }, 'ok': { k: 'oil_lamp', x: 99999, y: -5, t: 3 } }; dirty.dlx = { bad: { si: { A: 1 } }, '2026-12-01': { si: { A: 3, '壞': 9 }, 'bad code': { A: 1 } } };
  const cl = G.clean(dirty);
  assert.deepStrictEqual(cl.cut, { p0: { 1: [5, ''] } }, '舊格式數字讀成 [t, ""]');
  assert.deepStrictEqual(cl.deco, { ok: { k: 'oil_lamp', x: 10000, y: 0, t: 3, off: 0 } });
  assert.deepStrictEqual(cl.dlx, { '2026-12-01': { si: { A: 3 } } });
  console.log('  ✅ 8. 合併三律（cut、deco、dlx）PASS');
}

// 9. 目錄檔檢查：壞配方會被 validate 抓到
{
  const keep = CAT.RECIPES.oil_lamp.in;
  CAT.RECIPES.oil_lamp.in = { nope: 1, wood: 0 };
  const errs = CAT.validate();
  CAT.RECIPES.oil_lamp.in = keep;
  assert.ok(errs.some((e) => /nope/.test(e)) && errs.some((e) => /wood/.test(e)));
  CAT.RECIPES.xmas_lights.months = [13];
  assert.ok(CAT.validate().some((e) => /months/.test(e)));
  CAT.RECIPES.xmas_lights.months = [12];
  assert.deepStrictEqual(CAT.validate(), []);
  console.log('  ✅ 9. validate 抓壞配方 PASS');
}
console.log('✅ garden_v6_test 全部通過');
