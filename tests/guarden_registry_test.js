// tests/guarden_registry_test.js
// Guarden 玩法登記（js/guarden/registry.js）：register／list、同步匯出合併欄位、
// 合併、第一次同步結束通知；一個玩法丟錯毋影響另一個。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const code = fs.readFileSync(path.join(__dirname, '../js/guarden/registry.js'), 'utf8');

function makeEnv() {
  const events = [];
  const ctx = vm.createContext({ console: { log() {}, warn() {}, error() {} } });
  ctx.window = ctx;
  ctx.CustomEvent = function (type) { this.type = type; };
  ctx.dispatchEvent = (ev) => events.push(ev.type);
  ctx.events = events;
  vm.runInContext(code, ctx);
  return ctx;
}
const plain = (o) => JSON.parse(JSON.stringify(o));

// 假玩法
function fake(id, o = {}) {
  const log = { merged: [], settled: 0 };
  return Object.assign({
    id, label: id, log,
    mount() {}, unmount() {},
    exportForSync: () => ({ sv: 1, who: id }),
    mergeIncoming(d) { log.merged.push(d); return { pushNeeded: false }; },
    syncSettled() { log.settled++; },
  }, o);
}

console.log('🧪 Starting guarden registry tests...');

// 1. register／list／get、同 id 取代、通知事件
{
  const c = makeEnv(), R = c.guardenGames;
  assert.deepStrictEqual(plain(R.list()), [], '一開始無玩法');
  R.register(fake('garden')); R.register(fake('nation'));
  assert.deepStrictEqual(plain(R.list().map((g) => g.id)), ['garden', 'nation']);
  assert.deepStrictEqual(plain(R.fields()), ['garden', 'nation']);
  assert.ok(R.get('nation') && !R.get('xx'));
  const g2 = fake('garden', { label: '新庭院' });
  R.register(g2);
  assert.strictEqual(R.list().length, 2, '同 id 毋會變兩個');
  assert.strictEqual(R.list()[0].label, '新庭院', '同 id 取代，位置毋變');
  assert.strictEqual(c.events.filter((t) => t === 'guarden-games-change').length, 3, '每擺登記都發事件');
  assert.throws(() => R.register({}), /id/, '無 id 拒絕');
  R.list().push(fake('zz'));
  assert.strictEqual(R.list().length, 2, 'list() 回傳複本');
  console.log('  ✅ 1. register／list PASS');
}

// 2. 匯出：合併欄位正確；null 與丟錯个玩法無該欄位
{
  const R = makeEnv().guardenGames;
  R.register(fake('garden'));
  R.register(fake('nation', { exportForSync: () => null }));
  R.register(fake('bad', { exportForSync() { throw new Error('boom'); } }));
  R.register(fake('kingdom'));
  assert.deepStrictEqual(plain(R.exportAll()), { garden: { sv: 1, who: 'garden' }, kingdom: { sv: 1, who: 'kingdom' } });
  console.log('  ✅ 2. exportAll PASS');
}

// 3. 合併：有欄位就各自合併；一個丟錯毋影響另一個；pushNeeded 彙總
{
  const R = makeEnv().guardenGames;
  const a = fake('garden', { mergeIncoming(d) { a.log.merged.push(d); return { pushNeeded: true }; } });
  const bad = fake('bad', { mergeIncoming() { throw new Error('boom'); } });
  const b = fake('nation');
  [a, bad, b].forEach((g) => R.register(g));
  let r = R.mergeAll({ garden: { x: 1 }, bad: { y: 1 }, nation: { z: 1 } });
  assert.strictEqual(r.pushNeeded, true);
  assert.deepStrictEqual(plain(a.log.merged), [{ x: 1 }]);
  assert.deepStrictEqual(plain(b.log.merged), [{ z: 1 }], '前一個丟錯，後一個照樣合併');
  // 都無 pushNeeded
  const R2 = makeEnv().guardenGames;
  R2.register(fake('garden')); R2.register(fake('nation'));
  assert.strictEqual(R2.mergeAll({ garden: { x: 1 }, nation: { z: 1 } }).pushNeeded, false);
  assert.strictEqual(R2.mergeAll(undefined).pushNeeded, true, '雲端無欄位、本機有資料＝愛推');
  const R3 = makeEnv().guardenGames;
  R3.register(fake('nation', { exportForSync: () => null }));
  assert.strictEqual(R3.mergeAll({}).pushNeeded, false, '本機也無（null）就毋推');
  console.log('  ✅ 3. mergeAll PASS');
}

// 4. syncSettled：逐個通知，丟錯毋影響後面
{
  const R = makeEnv().guardenGames;
  const bad = fake('bad', { syncSettled() { throw new Error('boom'); } });
  const a = fake('garden'), none = fake('nation', { syncSettled: undefined });
  [bad, a, none].forEach((g) => R.register(g));
  R.syncSettled();
  assert.strictEqual(a.log.settled, 1);
  console.log('  ✅ 4. syncSettled PASS');
}

console.log('✨ All guarden registry tests passed!');
