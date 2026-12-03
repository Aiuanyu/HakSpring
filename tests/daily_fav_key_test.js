// 收藏 id：教典統一做 g＋腔字＋流水號:詞目（例 g四10927:淚淒淒），舊格式合併時自動轉換
const assert = require('assert');
global.window = global.window || {};
global.localStorage = global.localStorage || { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { normalizeDailyFavKey, mergeDailyFavs } = require('../js/cloud-sync.js');

assert.strictEqual(normalizeDailyFavKey('g教典四gip-10927:淚淒淒'), 'g四10927:淚淒淒');
assert.strictEqual(normalizeDailyFavKey('g四gip-10927:淚淒淒'), 'g四10927:淚淒淒');
assert.strictEqual(normalizeDailyFavKey('g四10927:淚淒淒'), 'g四10927:淚淒淒');
assert.strictEqual(normalizeDailyFavKey('c四基1-1:頭'), 'c四基1-1:頭');
assert.strictEqual(normalizeDailyFavKey('c海中高12-3:打早'), 'c海中高12-3:打早');

// 本機舊格式、雲端新格式：合併成一筆新格式，時間取較新
let m = mergeDailyFavs({ items: { 'g教典四gip-10927:淚淒淒': 100, 'c四基1-1:頭': 50 }, tomb: {} },
                       { items: { 'g四10927:淚淒淒': 200 }, tomb: {} });
assert.deepStrictEqual(Object.keys(m.items).sort(), ['c四基1-1:頭', 'g四10927:淚淒淒']);
assert.strictEqual(m.items['g四10927:淚淒淒'], 200);

// 舊格式个刪除紀錄（較新）也壓得著新格式个收藏
m = mergeDailyFavs({ items: { 'g四10927:淚淒淒': 100 }, tomb: {} },
                   { items: {}, tomb: { 'g四gip-10927:淚淒淒': 300 } });
assert.deepStrictEqual(m.items, {});
assert.strictEqual(m.tomb['g四10927:淚淒淒'], 300);

// 舊裝置（舊程式）又推舊格式上來：照樣併做一筆
m = mergeDailyFavs({ items: { 'g四10927:淚淒淒': 100 }, tomb: {} },
                   { items: { 'g教典四gip-10927:淚淒淒': 100 }, tomb: {} });
assert.deepStrictEqual(Object.keys(m.items), ['g四10927:淚淒淒']);
console.log('daily_fav_key_test：全部通過');
