const assert = require('assert');
const path = require('path');

function createMockDb() {
  const feedbackRows = [];
  const submitters = new Map();
  let nextId = 1;

  return {
    feedbackRows,
    submitters,
    prepare(sql) {
      return {
        bind(...args) {
          return {
            async first() {
              if (sql.includes('COUNT(*) AS cnt FROM romaine_feedback WHERE tier = 2')) {
                const [ipHash, cutoff] = args;
                const cnt = feedbackRows.filter((r) => r.tier === 2 && r.ip_hash === ipHash && r.created_at >= cutoff).length;
                return { cnt };
              }
              if (sql.includes('COUNT(*) AS cnt FROM romaine_feedback WHERE tier IN (0, 1)')) {
                const [ipHash, cutoff] = args;
                const cnt = feedbackRows.filter((r) => (r.tier === 0 || r.tier === 1) && r.ip_hash === ipHash && r.created_at >= cutoff).length;
                return { cnt };
              }
              if (sql.includes('SELECT id FROM romaine_feedback') && sql.includes('WHERE tier = 0')) {
                const [dialect, han, sourceRef, ipHash, sidHash] = args;
                const found = feedbackRows.find(
                  (r) =>
                    r.tier === 0 &&
                    r.dialect === dialect &&
                    r.han === han &&
                    r.source_ref === sourceRef &&
                    r.status === 'pending' &&
                    (r.ip_hash === ipHash || (sidHash && r.submitter_id === sidHash)),
                );
                return found ? { id: found.id } : null;
              }
              return null;
            },
            async all() {
              if (sql.includes('FROM romaine_submitters WHERE key_hash IN')) {
                const results = [];
                for (const k of args) {
                  if (submitters.has(k)) results.push(submitters.get(k));
                }
                return { results };
              }
              if (sql.includes('FROM romaine_feedback WHERE status = ?')) {
                const [status] = args;
                return { results: feedbackRows.filter((r) => r.status === status).slice().reverse() };
              }
              if (sql.includes('FROM romaine_feedback ORDER BY')) {
                return { results: feedbackRows.slice().reverse() };
              }
              return { results: [] };
            },
            async run() {
              if (sql.startsWith('INSERT INTO romaine_feedback')) {
                const [
                  tier, dialect, source_ref, han, syllable_idx, syllable_han, orig_syllable_hpp,
                  orig_hpp, proposed_hpp, tokens_json, note, contact_name, contact_info,
                  engine_ver, data_ver, submitter_id, ip_hash, code_hash, created_at,
                ] = args;
                const id = nextId++;
                feedbackRows.push({
                  id, tier, dialect, source_ref, han, syllable_idx, syllable_han, orig_syllable_hpp,
                  orig_hpp, proposed_hpp, tokens_json, note, contact_name, contact_info,
                  engine_ver, data_ver, submitter_id, ip_hash, code_hash, status: 'pending', created_at,
                });
                return { meta: { last_row_id: id } };
              }
              if (sql.startsWith('INSERT INTO romaine_submitters')) {
                if (args.length === 6) {
                  const [key_hash, key_type, status, label, updated_at, created_at] = args;
                  submitters.set(key_hash, { key_hash, key_type, status, label, code_display: '', updated_at, created_at });
                } else {
                  const [key_hash, label, code_display, updated_at, created_at] = args;
                  submitters.set(key_hash, { key_hash, key_type: 'code', status: 'trusted', label, code_display, updated_at, created_at });
                }
                return { meta: { changes: 1 } };
              }
              if (sql.startsWith('UPDATE romaine_feedback SET status = ? WHERE id IN')) {
                const [status, ...ids] = args;
                let changes = 0;
                for (const r of feedbackRows) {
                  if (ids.includes(r.id)) {
                    r.status = status;
                    changes++;
                  }
                }
                return { meta: { changes } };
              }
              if (sql.includes("SET status = 'archived'")) {
                const [cutoff] = args;
                let changes = 0;
                for (const r of feedbackRows) {
                  if (r.status === 'pending' && r.created_at < cutoff && (r.tier === 0 || r.tier === 1)) {
                    r.status = 'archived';
                    changes++;
                  }
                }
                return { meta: { changes } };
              }
              return { meta: { changes: 0 } };
            },
          };
        },
        async all() {
          if (sql.includes('SELECT key_hash, status, label, code_display FROM romaine_submitters')) {
            return { results: Array.from(submitters.values()) };
          }
          if (sql.includes('FROM romaine_feedback ORDER BY')) {
            return { results: feedbackRows.slice().reverse() };
          }
          return { results: [] };
        },
      };
    },
  };
}

async function runTests() {
  console.log('🧪 Starting Romaine 3-tier feedback & anti-abuse tests...');

  const mod = await import(path.join(__dirname, '../functions/api/feedback.js'));
  const { validateFeedbackPayload, isAdminAuthorized, sha256Hex, BLOCKED_MESSAGE, TIER2_HOURLY_LIMIT, ADMIN_DEFAULT_LIMIT } = mod._test;

  assert.ok(BLOCKED_MESSAGE.includes('aiuanyu777@gmail.com'), 'Blocked message must contain admin email');
  assert.strictEqual(TIER2_HOURLY_LIMIT, 30, 'Tier 2 hourly limit must remain 30');
  assert.strictEqual(ADMIN_DEFAULT_LIMIT, 20, 'Admin default limit must remain 20');

  // 1. 蜜罐與網址 spam 攔截
  {
    const hp = validateFeedbackPayload({
      website: 'https://spam.example.com',
      tier: 0,
      dialect: 'xiien',
      han: '食飯',
    });
    assert.strictEqual(hp.honeypot, true);

    const urlSpam = validateFeedbackPayload({
      tier: 1,
      dialect: 'xiien',
      han: '食飯',
      syllable_idx: 0,
      proposed_hpp: 'siid',
      note: '請看 https://evil.example.com 這裡',
    });
    assert.strictEqual(urlSpam.urlSpam, true);
    console.log('  ✅ 1. 蜜罐與網址 spam 靜默攔截 PASS');
  }

  // 2. 門檻分層：停留時間與 8 字門檻僅套用第 2 層，第 0、1 層免套用
  {
    const t0 = validateFeedbackPayload({
      tier: 0,
      dialect: 'xiien',
      han: '食飯',
      orig_hpp: 'siid fan',
    });
    assert.ok(t0.data);
    assert.strictEqual(t0.data.tier, 0);

    const t1 = validateFeedbackPayload({
      tier: 1,
      dialect: 'xiien',
      han: '食飯',
      syllable_idx: 1,
      syllable_han: '飯',
      orig_syllable_hpp: 'fan',
      proposed_hpp: 'fán',
    });
    assert.ok(t1.data);
    assert.strictEqual(t1.data.tier, 1);

    const t2Short = validateFeedbackPayload({
      tier: 2,
      elapsed_ms: 1200,
      dialect: 'xiien',
      han: '食飯',
      orig_hpp: 'siid fan',
      proposed_hpp: 'siid fán',
      tokens: [{ han: '食飯', hpp: 'siid fán' }],
    });
    assert.ok(t2Short.error);
    console.log('  ✅ 2. 門檻分層（第 0/1 層免停留時間與 8 字限制） PASS');
  }

  // 3. FEEDBACK_MODE 總開關（off / flag-only / full）
  {
    const db = createMockDb();
    const makeReq = (body) =>
      new Request('https://hakspring.pages.dev/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': '203.0.113.1' },
        body: JSON.stringify(body),
      });

    const offResp = await mod.onRequestPost({
      request: makeReq({ tier: 0, dialect: 'xiien', han: '食飯' }),
      env: { DB: db, FEEDBACK_MODE: 'off' },
    });
    assert.strictEqual(offResp.status, 503);

    const flagOnlyT0 = await mod.onRequestPost({
      request: makeReq({ tier: 0, dialect: 'xiien', han: '食飯', orig_hpp: 'siid fan' }),
      env: { DB: db, FEEDBACK_MODE: 'flag-only' },
    });
    assert.strictEqual(flagOnlyT0.status, 201);

    const flagOnlyT2 = await mod.onRequestPost({
      request: makeReq({
        tier: 2,
        elapsed_ms: 6000,
        dialect: 'xiien',
        han: '食飯',
        orig_hpp: 'siid fan',
        proposed_hpp: 'siid fán',
        tokens: [{ han: '食飯', hpp: 'siid fán' }],
        turnstile_token: 'ok',
      }),
      env: { DB: db, FEEDBACK_MODE: 'flag-only', TURNSTILE_SITE_KEY: 's', TURNSTILE_SECRET_KEY: 'k' },
    });
    assert.strictEqual(flagOnlyT2.status, 503);
    console.log('  ✅ 3. FEEDBACK_MODE 總開關 (off / flag-only) PASS');
  }

  // 4. Turnstile 分層、第 0 層去重、第 2 層每小時 30 筆上限、blocked 403 警語、提案碼免限流
  {
    const db = createMockDb();
    const env = {
      DB: db,
      FEEDBACK_MODE: 'full',
      TURNSTILE_SITE_KEY: 'site-key',
      TURNSTILE_SECRET_KEY: 'secret-key',
      FEEDBACK_ADMIN_KEY: 'super-admin-secret',
      FEEDBACK_IP_SALT: 'test-salt:',
    };

    const makeReq = (body, ip = '203.0.113.10') =>
      new Request('https://hakspring.pages.dev/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'CF-Connecting-IP': ip },
        body: JSON.stringify(body),
      });

    // Tier 0 同來源同句去重
    const t0First = await mod.onRequestPost({
      request: makeReq({ tier: 0, dialect: 'xiien', han: '客話', source_ref: { id: '1-01' }, submitter_id: 'sub-a' }),
      env,
    });
    assert.strictEqual(t0First.status, 201);
    const t0Dup = await mod.onRequestPost({
      request: makeReq({ tier: 0, dialect: 'xiien', han: '客話', source_ref: { id: '1-01' }, submitter_id: 'sub-a' }),
      env,
    });
    assert.strictEqual(t0Dup.status, 200);
    const dupJson = await t0Dup.json();
    assert.strictEqual(dupJson.duplicate, true);

    // Tier 1 無自由文字免 Turnstile
    const t1NoTs = await mod.onRequestPost({
      request: makeReq({
        tier: 1,
        dialect: 'xiien',
        han: '客話',
        syllable_idx: 1,
        syllable_han: '話',
        orig_syllable_hpp: 'fa',
        proposed_hpp: 'fà',
      }),
      env,
    });
    assert.strictEqual(t1NoTs.status, 201);

    // Tier 2 Turnstile 失敗 -> 403
    const t2Body = {
      tier: 2,
      elapsed_ms: 8000,
      dialect: 'xiien',
      han: '客話',
      orig_hpp: 'hag fa',
      proposed_hpp: 'hag fà',
      tokens: [{ han: '客話', hpp: 'hag fà' }],
      turnstile_token: 'tok-ok',
    };
    const r403 = await mod.onRequestPost(
      { request: makeReq(t2Body), env },
      { verifyTurnstileFn: async () => false },
    );
    assert.strictEqual(r403.status, 403);

    // Tier 2 連續 30 次成功，第 31 次 -> 429
    for (let i = 0; i < 30; i++) {
      const r201 = await mod.onRequestPost(
        { request: makeReq(t2Body), env },
        { verifyTurnstileFn: async () => true },
      );
      assert.strictEqual(r201.status, 201);
    }
    const r429 = await mod.onRequestPost(
      { request: makeReq(t2Body), env },
      { verifyTurnstileFn: async () => true },
    );
    assert.strictEqual(r429.status, 429);

    // Admin 核發翠友碼 -> Trusted 免限流且匿名回報仍顯示翠友碼與稱呼
    const codeReq = new Request('https://hakspring.pages.dev/api/feedback', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'super-admin-secret' },
      body: JSON.stringify({ action: 'create_proposal_code', code: 'HAK-VIP-9999', label: 'VIP 測試員' }),
    });
    const codeResp = await mod.onRequestPatch({ request: codeReq, env });
    assert.strictEqual(codeResp.status, 200);

    const vipResp = await mod.onRequestPost(
      { request: makeReq({ ...t2Body, han: '匿名翠友測試', proposal_code: 'HAK-VIP-9999' }), env },
      { verifyTurnstileFn: async () => true },
    );
    assert.strictEqual(vipResp.status, 201);

    // Blocked 提交者 -> 403 + 站長信箱警語
    const blockedIpHash = await sha256Hex('test-salt:203.0.113.99');
    await mod.onRequestPatch({
      request: new Request('https://hakspring.pages.dev/api/feedback', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', 'X-Admin-Key': 'super-admin-secret' },
        body: JSON.stringify({ action: 'set_submitter_status', key_hash: blockedIpHash, key_type: 'ip', status: 'blocked' }),
      }),
      env,
    });
    const blockedResp = await mod.onRequestPost({
      request: makeReq({ tier: 0, dialect: 'xiien', han: '測試' }, '203.0.113.99'),
      env,
    });
    assert.strictEqual(blockedResp.status, 403);
    const blockedJson = await blockedResp.json();
    assert.strictEqual(blockedJson.blocked, true);
    assert.ok(blockedJson.error.includes('aiuanyu777@gmail.com'));

    // Admin ?action=summary 彙總排行榜（預設前 20 名）
    const sumResp = await mod.onRequestGet({
      request: new Request('https://hakspring.pages.dev/api/feedback?action=summary&status=pending', {
        headers: { 'X-Admin-Key': 'super-admin-secret' },
      }),
      env,
    });
    assert.strictEqual(sumResp.status, 200);
    const sumJson = await sumResp.json();
    assert.ok(Array.isArray(sumJson.items));
    assert.ok(sumJson.items.length <= 20, 'Summary must default to at most 20 items');
    assert.ok(sumJson.totalCount > 20, 'Total count should exceed 20 in this test');
    const vipItem = sumJson.items.find((x) => x.han === '匿名翠友測試');
    assert.ok(vipItem, 'VIP submission should appear near top of summary');
    assert.strictEqual(vipItem.code_display, 'HAK-VIP-9999');
    assert.strictEqual(vipItem.code_label, 'VIP 測試員');

    assert.strictEqual(
      isAdminAuthorized(new Request('https://hakspring.pages.dev/api/feedback', { headers: { 'X-Admin-Key': 'wrong' } }), env),
      false,
    );
    console.log('  ✅ 4. Turnstile 分層 / 去重 / 30筆限流 / 提案碼 / Blocked 403 / 排行榜前20名 PASS');
  }

  // 5. GET ?action=config
  {
    const respOff = await mod.onRequestGet({
      request: new Request('https://hakspring.pages.dev/api/feedback?action=config'),
      env: {},
    });
    const cfgOff = await respOff.json();
    assert.strictEqual(cfgOff.enabled, false);
    assert.strictEqual(cfgOff.tier01Enabled, true);

    const respOn = await mod.onRequestGet({
      request: new Request('https://hakspring.pages.dev/api/feedback?action=config'),
      env: { TURNSTILE_SITE_KEY: '0x4AAA', TURNSTILE_SECRET_KEY: '0x4BBB', FEEDBACK_MODE: 'full' },
    });
    const cfgOn = await respOn.json();
    assert.strictEqual(cfgOn.enabled, true);
    assert.strictEqual(cfgOn.turnstileEnabled, true);
    assert.strictEqual(cfgOn.siteKey, '0x4AAA');
    console.log('  ✅ 5. GET ?action=config PASS');
  }

  console.log('🎉 All Romaine 3-tier feedback & anti-abuse tests passed!');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
