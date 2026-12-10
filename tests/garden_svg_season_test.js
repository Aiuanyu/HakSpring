// tests/garden_svg_season_test.js
// 物品純向量 SVG、5 種樹季節變化（含臺灣欒樹 4 色變化）測試
const assert = require('assert');

// 最小全域環境 stub（在 Node 載入 js/garden/garden.js）
const store = {};
global.window = global;
global.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; },
  get length() { return Object.keys(store).length; },
  key: (i) => Object.keys(store)[i] || null
};
global.document = {
  getElementById: () => null,
  createElement: () => ({ id: '', textContent: '' }),
  head: { appendChild: () => {} },
  addEventListener: () => {}
};
global.CustomEvent = function (name, opts) { this.type = name; this.detail = opts && opts.detail; };
global.dispatchEvent = () => {};

global.hakfaGardenCatalog = require('../js/garden/garden-catalog.js');
global.hakfaGardenData = require('../js/garden/garden-data.js');
global.guardenLearnEvents = {
  subscribe: () => {},
  notifyStatsChanged: () => {},
  counts: () => ({ review: 0, fresh: 0 })
};

require('../js/garden/garden.js');
const HG = global.hakfaGarden;
assert.ok(HG, 'hakfaGarden loaded');

console.log('🧪 garden_svg_season_test...');

// 1. 14 項物品 SVG：純向量、含 class="hg-ico"、無 filter 或 SMIL 動畫
const SVG_ITEMS = [
  'pod', 'tung_flower', 'tung_seed', 'camphor_crystal', 'luan_capsule',
  'persimmon', 'wood', 'tung_oil', 'hoshigaki', 'charcoal',
  'oil_lamp', 'luan_lights', 'xmas_lights', 'camphor_stool'
];
SVG_ITEMS.forEach((k) => {
  const html = HG.__itemSvg(k);
  assert.ok(html.indexOf('<svg class="hg-ico"') === 0, k + ' 應回傳純向量 SVG');
  assert.ok(html.indexOf('</svg>') > 0, k + ' SVG 標籤完整');
  assert.ok(!/<filter|<animate/i.test(html), k + ' 不可含 filter 或常駐動畫');
});
assert.strictEqual(HG.__itemSvg('local_si'), '🎁', '名產保留 fallback');
assert.strictEqual(HG.__itemSvg('unknown_item'), '📦', '未知物品 fallback');
console.log('  ✅ 1. 14 項物品 SVG PASS');

// 2. 臺灣欒樹 4 色季節變化（stage 3 大樹觀察最準）
const luan3 = HG.__treeSvg(3, false, 'luan', false, 3);
const luan9 = HG.__treeSvg(3, false, 'luan', false, 9);
const luan10 = HG.__treeSvg(3, false, 'luan', false, 10);
const luan11 = HG.__treeSvg(3, false, 'luan', false, 11);
const luan12 = HG.__treeSvg(3, false, 'luan', false, 12);

assert.strictEqual(new Set([luan3, luan9, luan10, luan11, luan12]).size, 5, '欒樹 5 個代表月份應各不相同');
assert.ok(luan3.includes('--hg-leaf-luan') && !luan3.includes('--hg-flower') && !luan3.includes('--hg-lantern'), '3 月翠綠無花無果');
assert.ok(luan9.includes('--hg-flower') && !luan9.includes('--hg-lantern'), '9 月金黃花穗');
assert.ok(luan10.includes('--hg-flower') && luan10.includes('--hg-lantern'), '10 月金黃花序兼粉紅蒴果');
assert.ok(luan11.includes('--hg-lantern') && !luan11.includes('--hg-flower') && !luan11.includes('--hg-lantern-dry'), '11 月粉紅氣囊蒴果');
assert.ok(luan12.includes('--hg-leaf-luan-winter') && luan12.includes('--hg-lantern-dry'), '12 月冬葉黃褐＋乾燥褐果');
const luan12Lod = HG.__treeSvg(3, true, 'luan', false, 12);
assert.ok(luan12Lod.includes('M82.0 100.0') && luan12Lod.includes('M118.0 98.0'), 'lod 模式應保留左右對稱主羽葉');
console.log('  ✅ 2. 臺灣欒樹 4 色季節變化 PASS');

// 3. 柿樹季節變化＋大粒果實斷言
const per6 = HG.__treeSvg(3, false, 'persimmon', false, 6);
const per10 = HG.__treeSvg(3, false, 'persimmon', false, 10);
const per12s3 = HG.__treeSvg(3, false, 'persimmon', false, 12);
const per12s5 = HG.__treeSvg(5, false, 'persimmon', false, 12);
assert.ok(per6.includes('--hg-leaf-persimmon') && !per6.includes('--hg-leaf-autumn'), '柿樹 6 月綠葉');
assert.ok(per10.includes('--hg-leaf-autumn') && per10.includes('--hg-orange'), '柿樹 10 月紅葉掛柿');
assert.ok(!per12s3.includes('--hg-leaf-persimmon') && !per12s3.includes('--hg-orange'), '柿樹 12 月第 3 階落葉寒枝');
assert.ok(!per12s5.includes('--hg-leaf-persimmon') && per12s5.includes('--hg-orange'), '柿樹 12 月第 5 階寒枝留冬柿');
assert.ok(
  HG.__treeSvg(5, false, 'persimmon', true).length > HG.__treeSvg(5, false, 'persimmon', false).length + 200,
  'persimmon 大粒果實應明顯增加 SVG 長度'
);
console.log('  ✅ 3. 柿樹季節與大粒果實 PASS');

// 4. 油桐、樟樹、相思樹季節變化
const tung4 = HG.__treeSvg(3, false, 'tung', false, 4);
const tung7 = HG.__treeSvg(3, false, 'tung', false, 7);
const tung1 = HG.__treeSvg(3, false, 'tung', false, 1);
assert.ok(tung4.includes('--hg-bloom-white') && tung4.includes('--hg-bloom-red'), '油桐 4 月五月雪盛開');
assert.ok(!tung7.includes('--hg-bloom-white'), '油桐 7 月綠葉無花');
assert.ok(tung1.length < tung7.length, '油桐 1 月冬葉較稀疏');

const countSub = (str, sub) => str.split(sub).length - 1;
const cam3 = HG.__treeSvg(3, false, 'camphor', false, 3);
const cam7 = HG.__treeSvg(3, false, 'camphor', false, 7);
assert.ok(countSub(cam3, '--hg-leaf-new') > countSub(cam7, '--hg-leaf-new'), '樟樹 3 月春換芽紅葉較 7 月多');

const com5 = HG.__treeSvg(3, false, 'common', false, 5);
const com8 = HG.__treeSvg(3, false, 'common', false, 8);
assert.ok(com5.includes('--hg-flower') && !com8.includes('--hg-flower'), '相思樹 5 月初夏金黃花季');
console.log('  ✅ 4. 油桐、樟樹、相思樹季節變化 PASS');

console.log('✅ garden_svg_season_test 全部通過');
