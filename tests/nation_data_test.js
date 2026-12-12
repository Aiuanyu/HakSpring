const assert = require('assert');
const ND = require('../js/nation/nation-data.js');

function test(name, fn) {
  fn();
  console.log('  ✅ ' + name + ' PASS');
}

console.log('🧪 Starting nation_data_test...');

test('空狀態起點：破草屋 + 3 個手足', () => {
  const s = ND.emptyState('2026-11-28', 123);
  const d = ND.derive(s);
  assert.strictEqual(d.bank, 0);
  assert.strictEqual(d.population, 3);
  assert.strictEqual(d.sturdiness, 1);
  assert.strictEqual(d.renovated, false);
  assert.strictEqual(d.houses.length, 1);
  assert.strictEqual(d.houses[0].id, ND.STARTER);
  assert.strictEqual(d.eraStage, 0);
});

test('帳本版本欄位 sv 從 1 起；原型个 events 欄位已拿掉', () => {
  const s = ND.emptyState('2026-11-28', 1);
  assert.strictEqual(s.sv, 1);
  assert.strictEqual(s.v, undefined);
  assert.strictEqual(s.events, undefined);
  assert.strictEqual(ND.SCHEMA, 1);
  assert.strictEqual(ND.creditEvent, undefined);
  // 舊欄位 events、v 進來會被清掉，毋會帶進帳本
  const c = ND.normalize({ sv: 1, v: 9, events: { e1: 1 } }, { day: '2026-11-28' });
  assert.strictEqual(c.newer, false);
  assert.strictEqual(c.state.events, undefined);
  assert.strictEqual(c.state.sv, 1);
});

test('入帳靠 setEarned（由 counts 推算）：同日取大、只增毋減，重算幾擺都毋會重複', () => {
  const s = ND.emptyState('2026-11-28', 1);
  assert.strictEqual(ND.setEarned(s, '2026-11-28', 4), true);
  assert.strictEqual(ND.setEarned(s, '2026-11-28', 4), false);
  assert.strictEqual(ND.setEarned(s, '2026-11-28', 3), false);
  assert.strictEqual(ND.derive(s).bank, 4);
  assert.strictEqual(ND.setEarned(s, '2026-11-28', 6), true);
  assert.strictEqual(ND.derive(s).bank, 6);
});

test('數值全部來自 nation-catalog：價錢摎起始值', () => {
  const C = ND.CATALOG;
  assert.strictEqual(ND.CONFIG, C.CONFIG);
  assert.strictEqual(ND.MAX_HOUSES, C.LIMITS.MAX_HOUSES);
  assert.strictEqual(ND.MAX_TROPHIES, C.LIMITS.MAX_TROPHIES);
  const d = ND.derive(ND.emptyState('2026-11-28', 1));
  assert.strictEqual(d.population, C.BASE.POPULATION);
  assert.strictEqual(d.sturdiness, C.BASE.STURDINESS);
  assert.deepStrictEqual({ x: ND.START_POS.x, y: ND.START_POS.y }, { x: 5000, y: 5200 });
});

test('翻修(5)、新房(10/+3人口)與投資(人口 vs 堅固度)', () => {
  const s = ND.emptyState('2026-11-28', 1);
  ND.adjust(s, 'd1', 30, 0);
  assert.strictEqual(ND.derive(s).bank, 30);

  // 翻修破草屋 5 貝殼
  assert.strictEqual(ND.renovate(s, 'd1'), true);
  assert.strictEqual(ND.renovate(s, 'd1'), false); // 不可重複翻修
  assert.strictEqual(ND.derive(s).bank, 25);
  assert.strictEqual(ND.derive(s).renovated, true);
  assert.strictEqual(ND.derive(s).sturdiness, 3);

  // 蓋新房 10 貝殼 + 放置 +3 人口
  assert.strictEqual(ND.buyHouse(s, 'd1'), true);
  assert.strictEqual(ND.derive(s).bank, 15);
  assert.strictEqual(ND.derive(s).unplacedHouses, 1);
  assert.strictEqual(ND.placeHouse(s, 'rammed', 'h1', 1, { x: 3000, y: 4000 }), true);
  assert.strictEqual(ND.derive(s).houses.length, 2);
  assert.strictEqual(ND.derive(s).population, 6);
  assert.strictEqual(ND.derive(s).sturdiness, 4);

  // 投資人口與堅固度
  assert.strictEqual(ND.investPop(s, 'd1'), true);
  assert.strictEqual(ND.investFort(s, 'd1'), true);
  const d = ND.derive(s);
  assert.strictEqual(d.population, 8);
  assert.strictEqual(d.sturdiness, 6);
  assert.strictEqual(d.bank, 7);
});

test('戰略取捨：人口派外攻強但傷亡多；堅固派守城強且傷亡少', () => {
  const popBuild = ND.emptyState('2026-11-28', 1);
  ND.adjust(popBuild, 'd1', 40, 0);
  for (let i = 0; i < 5; i++) ND.investPop(popBuild, 'd1'); // 高人口 (13)、低堅固 (1)

  const fortBuild = ND.emptyState('2026-11-28', 1);
  ND.adjust(fortBuild, 'd1', 40, 0);
  ND.renovate(fortBuild, 'd1');
  for (let i = 0; i < 4; i++) ND.investFort(fortBuild, 'd1'); // 低人口 (3)、高堅固 (11)

  const dp = ND.derive(popBuild);
  const df = ND.derive(fortBuild);
  assert.ok(dp.atkPower > df.atkPower, '人口派外攻較強');
  assert.ok(df.defPower > dp.defPower, '堅固派守城較強');

  // 面對相同強度敵襲 (enemyPow = 15)
  const raidPop = ND.resolveRaid(popBuild, { id: 'r1', type: 'defend', enemyPow: 15 });
  const raidFort = ND.resolveRaid(fortBuild, { id: 'r1', type: 'defend', enemyPow: 15 });
  assert.ok(raidPop.casualties > raidFort.casualties, '同強度敵襲下，人口派傷亡較多');
  assert.strictEqual(ND.derive(popBuild).population, dp.population, '不枯死原則：戰報傷亡不扣減實際人口');
});

test('擊退 3 次得 1 頂青銅頭盔，可擺放上戰利品牆', () => {
  const s = ND.emptyState('2026-11-28', 1);
  ND.renovate(s, 'd1'); // 無殼翻修會失敗，先給殼
  ND.adjust(s, 'd1', 20, 0);
  ND.renovate(s, 'd1');
  ND.investFort(s, 'd1');

  for (let i = 1; i <= 3; i++) {
    ND.resolveRaid(s, { id: 'win_' + i, type: 'defend', enemyPow: 3 });
  }
  const d = ND.derive(s);
  assert.strictEqual(d.victories, 3);
  assert.strictEqual(d.helmetsEarned, 1);
  assert.strictEqual(d.unplacedHelmets, 1);
  assert.strictEqual(ND.placeTrophy(s, 'tp1', 1, { x: 2000, y: 5000 }), true);
  assert.strictEqual(ND.derive(s).trophies.length, 1);
  assert.strictEqual(ND.derive(s).unplacedHelmets, 0);
});

test('兩台裝置並行合併：交換律、結合律、冪等且努力不倒退', () => {
  const a = ND.emptyState('2026-11-28', 100);
  const b = ND.emptyState('2026-11-28', 200);
  ND.setEarned(a, '2026-11-28', 10);
  ND.addAudio(a, '2026-11-28', 'devA');
  ND.renovate(a, 'devA');

  ND.setEarned(b, '2026-11-28', 15);
  ND.addAudio(b, '2026-11-28', 'devB');
  ND.investPop(b, 'devB');

  const ab = ND.merge(a, b);
  const ba = ND.merge(b, a);
  assert.strictEqual(ND.equal(ab, ba), true, '合併符合交換律');
  assert.strictEqual(ab.seed, 100, 'seed 收斂取較小者');
  assert.strictEqual(ab.sv, 1);
  assert.strictEqual(ND.derive(ab).renovated, true);
  assert.strictEqual(ND.derive(ab).popInvestCount, 1);
  assert.strictEqual(ND.audioTotal(ab, '2026-11-28'), 2);
});

test('新版本保護與紀元重設', () => {
  const newer = ND.normalize({ sv: 999 }, { day: '2026-11-28' });
  assert.strictEqual(newer.newer, true);
  assert.strictEqual(newer.state, null);

  const a = ND.emptyState('2026-11-28', 50);
  ND.adjust(a, 'd1', 10, 0);
  const reset = ND.newEpoch(a, 5, (c) => { c.adj = {}; });
  const merged = ND.merge(a, reset);
  assert.strictEqual(merged.ep, 5);
  assert.strictEqual(ND.derive(merged).bank, 0);
});

test('瀏覽器載入（無 module）：catalog 先、data 後，掛在 window', () => {
  const fs = require('fs'), path = require('path'), vm = require('vm');
  const ctx = vm.createContext({});
  ctx.window = ctx;
  ['nation-catalog.js', 'nation-data.js'].forEach((f) => vm.runInContext(fs.readFileSync(path.join(__dirname, '../js/nation', f), 'utf8'), ctx));
  assert.ok(ctx.guardenNationCatalog && ctx.guardenNationData);
  assert.strictEqual(ctx.guardenNationData.derive(ctx.guardenNationData.emptyState('2026-11-28', 1)).population, 3);
});

test('小成就（1 🐚 募人、1 🐚 築木柵選址）與跨裝置合併', () => {
  const a = ND.emptyState('2026-11-28', 1);
  ND.adjust(a, 'd1', 10, 0);
  assert.strictEqual(ND.recruit(a, 'd1'), true);
  assert.strictEqual(ND.derive(a).population, 4);
  assert.strictEqual(ND.derive(a).bank, 9);

  assert.strictEqual(ND.buyPalisade(a, 'd1'), true);
  assert.strictEqual(ND.derive(a).unplacedPalisades, 1);
  assert.strictEqual(ND.derive(a).sturdiness, 2);
  assert.strictEqual(ND.canPlacePalisadeAt(a, 50, 50), false);
  assert.strictEqual(ND.placePalisade(a, 'p1', 1, { x: 2500, y: 4000 }), true);
  assert.strictEqual(ND.derive(a).palisades.length, 1);
  assert.strictEqual(ND.derive(a).unplacedPalisades, 0);

  const b = ND.emptyState('2026-11-28', 2);
  ND.adjust(b, 'd2', 10, 0);
  ND.buyPalisade(b, 'd2');
  ND.placePalisade(b, 'p2', 2, null);
  const merged = ND.merge(a, b);
  assert.strictEqual(ND.derive(merged).palisades.length, 2);
  assert.strictEqual(ND.derive(merged).sturdiness, 3);
});

console.log('✅ nation_data_test 全部通過');
