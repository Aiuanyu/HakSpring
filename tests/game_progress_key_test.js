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

// 舊誤產个教典鍵名轉新格式；到期統計略過孤兒紀錄（平哥 20261214：南四縣教典 4 題、海陸中高級 1 題到期一直消毋掉）
const vm = require('vm');
const fs = require('fs');
const path = require('path');
const gd = require('../js/game/game-data.js');
assert.strictEqual(gd.normalizeLegacyGipProgressKey('c教典南gip-3085|m'), 'g南3085|m');
assert.strictEqual(gd.normalizeLegacyGipProgressKey('c教典四gip-45|k'), 'g四45|k');
assert.strictEqual(gd.normalizeLegacyGipProgressKey('c四基1-1|m'), 'c四基1-1|m');
assert.strictEqual(gd.normalizeLegacyGipProgressKey('g南3085|m'), 'g南3085|m');

// 瀏覽器環境：game-progress.js 先載（遷移 IIFE 跑），game-data.js 後載
const today = Math.floor(Date.now() / 86400000);
const store = {
  hakkaLearningProgress: JSON.stringify({
    'c教典南gip-3085|m': [250, 4, 1, today - 7, today - 11],   // 舊格式、無新格式 → 搬過去
    'c教典南gip-11667|m': [250, 4, 1, today - 7, today - 11],  // 舊格式、新格式較新 → 留新
    'g南11667|m': [260, 6, 2, today + 3, today - 11],
    'c海中高18-36|m': [295, 102, 5, today - 5, today - 160],  // 資料無這隻編號 → 孤兒
    'c海中高1-1|m': [250, 1, 1, today - 1, today - 2],
  }),
};
const ctx = {
  console: { log() {}, error: console.error, warn() {}, info() {} },
  localStorage: {
    getItem: k => (k in store ? store[k] : null),
    setItem: (k, v) => { store[k] = String(v); },
  },
};
ctx.window = ctx;
vm.createContext(ctx);
for (const f of ['js/game/game-progress.js', 'js/game/game-data.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'), ctx, { filename: f });
}
const migrated = JSON.parse(store.hakkaLearningProgress);
assert.ok(!('c教典南gip-3085|m' in migrated) && !('c教典南gip-11667|m' in migrated), '舊格式 key 愛刪忒');
assert.deepStrictEqual(migrated['g南3085|m'], [250, 4, 1, today - 7, today - 11]);
assert.strictEqual(migrated['g南11667|m'][3], today + 3, '新格式較新就留新个');

// 資料載入後：18-36 毋在資料肚，到期毋算；1-1 照算
ctx.海中高 = { content: [{ 編號: '1-1', 客家語: '啞仔', 華語詞義: '啞巴' }, { 編號: '2-12', 客家語: '此腔無此詞條', 華語詞義: '' }] };
ctx.教典南 = { content: [{ 序號: 'gip-3085', 客家語: '做滿月', 華語詞義: '慶祝小孩出生滿一個月。' }] };
assert.strictEqual(ctx.isPlayableWordCardKey('c海中高18-36|m'), false);
assert.strictEqual(ctx.isPlayableWordCardKey('c海中高2-12|m'), false, '此腔無此詞條毋算');
assert.strictEqual(ctx.isPlayableWordCardKey('c海中高1-1|m'), true);
assert.strictEqual(ctx.isPlayableWordCardKey('g南3085|m'), true);
assert.strictEqual(ctx.isPlayableWordCardKey('c四基1-1|m'), true, '資料無載入照舊算');
const snap = ctx.computeSrsSnapshot(today);
assert.strictEqual(snap.byLevel['海中高'].due, 1, '海中高淨算 1-1');
assert.strictEqual(snap.byLevel['教典南'].due, 1, '教典南 3085 搬過來後到期');
console.log('game_progress_key_test：全部通過');
