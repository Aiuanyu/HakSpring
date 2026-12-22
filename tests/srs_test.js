// tests/srs_test.js
// js/game/srs.js 个 computeSM2 邊界：間隔上限、ef 下限，摎 interval=1、ef<150 時 good 毋好永久卡在 1 日。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ctx = {};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js/game/srs.js'), 'utf8'), ctx);
const { computeSM2 } = ctx;
const MAX = vm.runInContext('MAX_INTERVAL_DAYS', ctx);

// 基本：新詞 good → 1、6、15
let s = computeSM2({}, 'good', 100);
assert.deepStrictEqual([s.interval, s.reps, s.ef, s.due], [1, 1, 250, 101]);
s = computeSM2(s, 'good', 101);
assert.strictEqual(s.interval, 6);
s = computeSM2(s, 'good', 107);
assert.strictEqual(s.interval, 15);

// again：歸零、ef 減 20，毋會低過 130
s = computeSM2({ ef: 140, interval: 30, reps: 5 }, 'again', 0);
assert.deepStrictEqual([s.interval, s.reps, s.ef], [1, 0, 130]);

// 連續 hard 七擺：ef 落到 145、interval 停在 1
s = {};
for (let i = 0; i < 7; i++) s = computeSM2(s, 'hard', i);
assert.strictEqual(s.interval, 1);
assert.ok(s.ef < 150, `ef=${s.ef}`);
// 這下 good 愛有進展，毋好日日出
const g1 = computeSM2(s, 'good', 10);
assert.ok(g1.interval >= 2, `good 後 interval 愛 ≥2，得著 ${g1.interval}`);
const g2 = computeSM2(g1, 'good', 10 + g1.interval);
assert.ok(g2.interval > g1.interval, 'good 連續愛一直加');

// 上限
s = computeSM2({ ef: 300, interval: 700, reps: 10 }, 'easy', 0);
assert.strictEqual(s.interval, MAX);

console.log('✅ srs_test：computeSM2 邊界全部 PASS');
