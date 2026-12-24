// tests/romaine_auto_test.js
// js/romaine-auto.js 个引擎：
// 1. `#` `~` `+` `=` 標記後个 srcStart／srcEnd 毋好漂移（工作台用來改原文）
// 2. 連讀變調 HTML 毋好食忒英文字前个空格
// 3. formatTokensToVariantHtml 回个係 HTML，純文字路線也愛跳脫
const assert = require('assert');
const path = require('path');
const J = (f) => path.join(__dirname, '..', 'js', f);

global.window = global;
global.gipConverter = require(J('gip-converter.js'));
global.romaineJoin = require(J('romaine-join.js'));
global.pfsConverter = require(J('pfs-converter.js'));
require(J('romaine-auto.js'));

const e = new global.RomaineAutoEngine();
const add = (h, p) => e.lexicon.set(h, [{ hpp: p, trust: 'official', label: 'x' }]);
add('我', 'ngài'); add('去', 'hi'); add('好', 'hó'); add('𠊎', 'ngài');

const spans = (text) =>
  e.segmentAndConvert(text).filter((t) => t.srcStart != null).map((t) => [t.han, t.srcStart, t.srcEnd]);

// 標記後个位置
assert.deepStrictEqual(spans('我#去'), [['我', 0, 1], ['去', 2, 3]]);
assert.deepStrictEqual(spans('我~去 好'), [['我', 0, 1], ['去', 2, 3], ['好', 4, 5]]);
// 每隻 token 个範圍切出來愛摎 han 共樣
for (const text of ['我#去好', '我+去', '我=去', '我𠊎好', '好#好#好']) {
  for (const [han, s, en] of spans(text)) {
    assert.strictEqual(text.slice(s, en).replace(/[#~+=]/g, ''), han, `${text}：${han} [${s},${en}]`);
  }
}

// 英文字前个空格
const t2 = e.segmentAndConvert('好 hello world');
assert.strictEqual(e.formatTokensToHpp(t2), 'Hó hello world');
assert.strictEqual(e.formatTokensToSandhiHtml(t2), 'Hó hello world');

// 跳脫
const t3 = e.segmentAndConvert('好<img src=x>');
assert.ok(!e.formatTokensToVariantHtml(t3, 'none', 'zhuk').includes('<img'), 'zhuk 路線愛跳脫');
assert.ok(!e.formatTokensToSandhiHtml(t3).includes('<img'));

console.log('✅ romaine_auto_test：全部 PASS');
