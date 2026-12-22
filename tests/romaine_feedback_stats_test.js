// /api/feedback-stats 每日統計測試：用 node:sqlite 跑真正个 SQL（需 Node 22.5 以上）
const assert = require('assert');
const fs = require('fs');
const path = require('path');

let DatabaseSync;
try {
  ({ DatabaseSync } = require('node:sqlite'));
} catch {
  console.log('⏭️  這隻 Node 無 node:sqlite（需 22.5+），跳過 feedback-stats 測試');
  process.exit(0);
}

/** 用 node:sqlite 包一層最小个 D1 介面 */
function createD1() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec(fs.readFileSync(path.join(__dirname, '../migrations/0004_romaine_feedback.sql'), 'utf8'));
  const wrap = (stmt, args) => ({
    async all() {
      return { results: stmt.all(...args) };
    },
    async first() {
      return stmt.get(...args) ?? null;
    },
    async run() {
      return stmt.run(...args);
    },
  });
  return {
    sqlite,
    prepare(sql) {
      const stmt = sqlite.prepare(sql);
      return { ...wrap(stmt, []), bind: (...args) => wrap(stmt, args) };
    },
  };
}

function insert(db, { tier, at, status = 'pending' }) {
  db.sqlite
    .prepare(
      `INSERT INTO romaine_feedback (tier, dialect, han, note, contact_info, submitter_id, ip_hash, status, created_at)
       VALUES (?, 'xiien', '秘密漢字句', '秘密說明', 'secret@example.com', 'sid-secret', 'iphash-secret', ?, ?)`,
    )
    .run(tier, status, Date.parse(at));
}

async function main() {
  console.log('🧪 Starting /api/feedback-stats tests...');
  const mod = await import(path.join(__dirname, '../functions/api/feedback-stats.js'));
  const { buildStats, parseDays } = mod._test;

  // 1. days 參數夾範圍
  assert.strictEqual(parseDays(null), 7);
  assert.strictEqual(parseDays('abc'), 7);
  assert.strictEqual(parseDays('0'), 1);
  assert.strictEqual(parseDays('-5'), 1);
  assert.strictEqual(parseDays('3'), 3);
  assert.strictEqual(parseDays('999'), 31);
  console.log('  ✅ 1. days 參數預設 7、夾到 1～31 PASS');

  // 2. 台北時間切日、分層、待審數
  const db = createD1();
  const now = Date.parse('2026-12-20T10:00:00Z'); // 台北 12/20 18:00
  insert(db, { tier: 0, at: '2026-12-19T16:30:00Z' }); // 台北 12/20 00:30 → 今晡日
  insert(db, { tier: 2, at: '2026-12-20T09:00:00Z', status: 'accepted' }); // 今晡日
  insert(db, { tier: 1, at: '2026-12-19T15:59:59Z' }); // 台北 12/19 23:59:59 → 昨晡日
  insert(db, { tier: 2, at: '2026-12-19T02:00:00Z', status: 'rejected' }); // 昨晡日
  insert(db, { tier: 0, at: '2026-12-14T16:00:00Z' }); // 台北 12/15 00:00 → 範圍內
  insert(db, { tier: 1, at: '2026-12-13T15:59:59Z' }); // 台北 12/13 23:59 → 7 日範圍外
  insert(db, { tier: 0, at: '2026-12-20T16:00:00Z' }); // 台北 12/21 → 未來，毋算

  const s = await buildStats(db, 7, now);
  assert.strictEqual(s.timezone, 'Asia/Taipei');
  assert.deepStrictEqual(s.range, { from: '2026-12-14', to: '2026-12-20', days: 7 });
  assert.strictEqual(s.days.length, 7);
  assert.deepStrictEqual(s.today, { date: '2026-12-20', total: 2, tier0: 1, tier1: 0, tier2: 1 });
  assert.deepStrictEqual(s.yesterday, { date: '2026-12-19', total: 2, tier0: 0, tier1: 1, tier2: 1 });
  assert.deepStrictEqual(s.days.find((d) => d.date === '2026-12-15'), { date: '2026-12-15', total: 1, tier0: 1, tier1: 0, tier2: 0 });
  assert.deepStrictEqual(s.days.find((d) => d.date === '2026-12-14'), { date: '2026-12-14', total: 0, tier0: 0, tier1: 0, tier2: 0 });
  assert.deepStrictEqual(s.totals, { total: 5, tier0: 2, tier1: 1, tier2: 2 });
  assert.strictEqual(s.pending, 5); // pending 算全部時間（含範圍外同未來个）
  console.log('  ✅ 2. 台北時間切日、分層計數、無資料日補 0、待審總數 PASS');

  // 3. days=1 時 yesterday 為 null
  const one = await buildStats(db, 1, now);
  assert.strictEqual(one.days.length, 1);
  assert.strictEqual(one.yesterday, null);
  assert.strictEqual(one.today.total, 2);
  console.log('  ✅ 3. days=1 只回今晡日 PASS');

  // 4. HTTP：免金鑰、毋漏內容、CORS 只開自家網域
  const res = await mod.onRequestGet({
    request: new Request('https://hakspring.pages.dev/api/feedback-stats?days=999&x=1', {
      headers: { Origin: 'https://evil.example.com' },
    }),
    env: { DB: db },
  });
  assert.strictEqual(res.status, 200);
  assert.strictEqual(res.headers.get('Access-Control-Allow-Origin'), null);
  assert.match(res.headers.get('Cache-Control'), /max-age=300/);
  const body = await res.text();
  const json = JSON.parse(body);
  assert.strictEqual(json.range.days, 31);
  for (const secret of ['secret', '秘密', 'iphash', 'sid-', 'contact', 'ip_hash', 'submitter', 'note', 'han']) {
    assert.ok(!body.includes(secret), `回應毋應該含「${secret}」`);
  }

  const res2 = await mod.onRequestGet({
    request: new Request('https://hakspring.pages.dev/api/feedback-stats', {
      headers: { Origin: 'https://aiuanyu.github.io' },
    }),
    env: { DB: db },
  });
  assert.strictEqual(res2.headers.get('Access-Control-Allow-Origin'), 'https://aiuanyu.github.io');
  assert.strictEqual((await res2.json()).range.days, 7);

  const res3 = await mod.onRequestGet({
    request: new Request('https://hakspring.pages.dev/api/feedback-stats'),
    env: {},
  });
  assert.strictEqual(res3.status, 500);
  console.log('  ✅ 4. HTTP 免金鑰、毋漏內容、CORS 限自家網域、無 DB 回 500 PASS');

  console.log('🎉 All /api/feedback-stats tests passed!');
}

main().catch((err) => {
  console.error('❌ feedback-stats test failed:', err);
  process.exit(1);
});
