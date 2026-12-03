// 學習進度鍵名：認證 c＋腔級＋編號，教典 g＋腔字＋流水號（省 gip-）。見 AGENTS.md〈學習進度（SRS）資料規範〉
const assert = require('assert');
const { generateProgressKey, varNameFromProgressKey } = require('../js/game/game-data.js');

assert.strictEqual(generateProgressKey('cert', '四基', '1-1'), 'c四基1-1|m');
assert.strictEqual(generateProgressKey('gip', '教典海', 'gip-12345'), 'g海12345|m');
assert.strictEqual(generateProgressKey('gip', '教典南', 'gip-7669', 'l'), 'g南7669|l');

const cases = {
  'c四基1-1|m': '四基', 'c海中高3-2|p': '海中高', 'g海12345|m': '教典海', 'g南7669|l': '教典南',
  'g安1|m': '教典安', 'c教典四gip-45|m': '教典四', '': '', 'x四基1|m': '',
};
for (const [k, v] of Object.entries(cases)) assert.strictEqual(varNameFromProgressKey(k), v, k);
console.log('game_progress_key_test：全部通過');
