// tests/sync_preserve_garden_test.js
// 伺服器 functions/api/sync.js：`garden` 欄位在白名單內，且用戶端無送時保留雲端原本个（PRESERVE_IF_ABSENT）。
// 用假 D1；伺服器檔係 ESM，讀成文字轉成 CJS 再執行。
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'functions/api/sync.js'), 'utf8');
const code = source.replace(/^export (async )?function/gm, '$1function') +
  '\nmodule.exports = { onRequestGet, onRequestPost };';
const mod = { exports: {} };
new Function('module', 'exports', code)(mod, mod.exports);
const server = mod.exports;

class MockD1 {
  constructor() { this.rows = new Map(); }
  prepare(sql) {
    const db = this;
    return {
      bind(...p) {
        return {
          async first() {
            if (/^SELECT data, updated_at/.test(sql)) { const r = db.rows.get(p[0]); return r ? { data: r.data, updated_at: r.updated_at } : null; }
            return null;
          },
          async run() {
            if (/^INSERT INTO user_sync/.test(sql)) {
              const [id, data, now] = p;
              if (db.rows.has(id)) return { meta: { changes: 0 } };
              db.rows.set(id, { data, updated_at: now });
              return { meta: { changes: 1 } };
            }
            if (/^UPDATE user_sync/.test(sql)) {
              const [data, now, id, base] = p;
              const r = db.rows.get(id);
              if (!r || r.updated_at !== base) return { meta: { changes: 0 } };
              db.rows.set(id, { data, updated_at: now });
              return { meta: { changes: 1 } };
            }
            return { meta: { changes: 0 } };
          },
        };
      },
    };
  }
}

const KEY = 'ABCDEFGH23456723ABCDEFGH234567AB';
const db = new MockD1();
const post = (body) => server.onRequestPost({
  request: new Request('https://x.test/api/sync', { method: 'POST', headers: { 'X-Sync-Key': KEY }, body: JSON.stringify(body) }),
  env: { DB: db },
});
const get = async () => JSON.parse(await (await server.onRequestGet({
  request: new Request('https://x.test/api/sync', { method: 'GET', headers: { 'X-Sync-Key': KEY } }),
  env: { DB: db },
})).text());
const row = () => JSON.parse([...db.rows.values()][0].data);

(async () => {
  const garden = { v: 3, earned: { '2026-11-29': 5 } };

  // 1. garden 在白名單：推上去、讀得回來
  let r = await post({ data: { garden }, base_updated_at: 0 });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(row().garden, garden, 'garden 欄位愛存著');
  assert.deepStrictEqual((await get()).data.garden, garden, '讀得回來');
  console.log('  ✅ 1. garden 在欄位白名單 PASS');

  // 2. 舊版網頁無送 garden：保留雲端原本个，其他欄位照舊覆寫
  let cur = await get();
  r = await post({ data: { familiarity: { x: [1, 1] } }, base_updated_at: cur.updated_at });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(row().garden, garden, '無送 garden 毋會洗掉雲端个');
  assert.deepStrictEqual(row().familiarity, { x: [1, 1] }, '其他欄位照舊覆寫');
  console.log('  ✅ 2. 無送 garden 就保留雲端原本个 PASS');

  // 3. 有送 garden：用送上來个覆寫
  cur = await get();
  const garden2 = { v: 3, earned: { '2026-11-29': 9 } };
  r = await post({ data: { garden: garden2 }, base_updated_at: cur.updated_at });
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(row().garden, garden2, '有送就照送');
  console.log('  ✅ 3. 有送 garden 照送个存 PASS');

  // 4. 雲端本來無 garden、用戶端也無送：毋會憑空生出來
  const KEY2 = 'ZZZZYYYYXXXXWWWWVVVVUUUUTTTT2222';
  r = await server.onRequestPost({
    request: new Request('https://x.test/api/sync', { method: 'POST', headers: { 'X-Sync-Key': KEY2 }, body: JSON.stringify({ data: { familiarity: {} }, base_updated_at: 0 }) }),
    env: { DB: db },
  });
  assert.strictEqual(r.status, 200);
  const other = JSON.parse(db.rows.get([...db.rows.keys()].find((k) => k !== [...db.rows.keys()][0])).data);
  assert.strictEqual(other.garden, undefined, '無就是無');
  console.log('  ✅ 4. 本來無 garden 就毋會憑空生出來 PASS');

  console.log('✨ All sync preserve-garden tests passed!');
})().catch((err) => { console.error(err); process.exit(1); });
