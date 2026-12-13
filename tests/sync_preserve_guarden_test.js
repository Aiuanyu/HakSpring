// tests/sync_preserve_guarden_test.js
// 伺服器 functions/api/sync.js：`nation`、`guarden`、`nationChess` 欄位在白名單內，且用戶端無送時保留雲端原本个（PRESERVE_IF_ABSENT）。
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

const FIELDS = ['nation', 'guarden', 'nationChess'];
// 每個欄位用自家个同步金鑰（32 碼 Base32）
const KEYS = { nation: 'N'.repeat(29) + '222', guarden: 'G'.repeat(29) + '222', nationChess: 'C'.repeat(29) + '222' };
const KEYS2 = { nation: 'Z'.repeat(28) + '2222', guarden: 'Y'.repeat(28) + '2222', nationChess: 'X'.repeat(28) + '2222' };

(async () => {
  for (const f of FIELDS) {
    const KEY_F = KEYS[f];
    const post2 = (body, key = KEY_F) => server.onRequestPost({
      request: new Request('https://x.test/api/sync', { method: 'POST', headers: { 'X-Sync-Key': key }, body: JSON.stringify(body) }),
      env: { DB: db },
    });
    const get2 = async (key = KEY_F) => JSON.parse(await (await server.onRequestGet({
      request: new Request('https://x.test/api/sync', { method: 'GET', headers: { 'X-Sync-Key': key } }),
      env: { DB: db },
    })).text());
    const val = { sv: 1, marker: f, n: { '2026-11-30': 5 } };

    // 1. 在白名單：推上去、讀得回來
    let r = await post2({ data: { [f]: val }, base_updated_at: 0 });
    assert.strictEqual(r.status, 200);
    assert.deepStrictEqual((await get2()).data[f], val, f + ' 愛存著、讀得回來');
    console.log('  ✅ 1. ' + f + ' 在欄位白名單 PASS');

    // 2. 舊版網頁無送：保留雲端原本个，其他欄位照舊覆寫
    let cur = await get2();
    r = await post2({ data: { familiarity: { x: [1, 1] } }, base_updated_at: cur.updated_at });
    assert.strictEqual(r.status, 200);
    cur = await get2();
    assert.deepStrictEqual(cur.data[f], val, '無送 ' + f + ' 毋會洗掉雲端个');
    assert.deepStrictEqual(cur.data.familiarity, { x: [1, 1] }, '其他欄位照舊覆寫');
    console.log('  ✅ 2. 無送 ' + f + ' 就保留雲端原本个 PASS');

    // 3. 有送：用送上來个覆寫
    const val2 = { sv: 1, marker: f, n: { '2026-11-30': 9 } };
    r = await post2({ data: { [f]: val2 }, base_updated_at: cur.updated_at });
    assert.strictEqual(r.status, 200);
    assert.deepStrictEqual((await get2()).data[f], val2, '有送就照送');
    console.log('  ✅ 3. 有送 ' + f + ' 照送个存 PASS');

    // 4. 本來無、用戶端也無送：毋會憑空生出來
    const KEY2 = KEYS2[f];
    r = await post2({ data: { familiarity: {} }, base_updated_at: 0 }, KEY2);
    assert.strictEqual(r.status, 200);
    assert.strictEqual((await get2(KEY2)).data[f], undefined, '無就是無');
    console.log('  ✅ 4. 本來無 ' + f + ' 就毋會憑空生出來 PASS');
  }
  console.log('✨ All sync preserve-guarden tests passed!');
})().catch((err) => { console.error(err); process.exit(1); });
