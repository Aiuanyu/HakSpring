/**
 * Cloudflare Pages Functions - Romaine 全自動工作台三層審校回饋與防濫用 API (/api/feedback)
 * 後端資料庫：Cloudflare D1（綁定名稱：DB；資料表見 migrations/0004_romaine_feedback.sql）
 *
 * 三層分級與防濫用機制：
 *   - 第 0 層（一鍵「🚩這句怪怪」）：免 Turnstile、免停留時間、同來源同句去重、每日上限 50 筆
 *   - 第 1 層（點字選音／改音）：免 Turnstile（無自由文字時）、檢核音節位置與拼音格式、每日上限 50 筆
 *   - 第 2 層（工作台完整審校）：Turnstile 人機驗證、停留 >= 5 秒、有實質差異或說明 >= 8 字、每小時上限 30 筆
 *   - 共通防禦：蜜罐欄位、說明上限 300 字且含網址靜默丟棄、總開關 FEEDBACK_MODE=off|flag-only|full
 *   - 提交者管理：支援 IP 雜湊＋瀏覽器 submitter_id＋翠友碼（trusted 免限流、blocked 回 403 並附站長信箱）
 *   - 維護者後台：預設回傳評分排序前 20 名彙總，支援狀態更新、自動封存與 flag／trusted 管理
 */

const MAX_BODY_BYTES = 50_000;
const MIN_ELAPSED_MS = 5_000;
const MIN_NOTE_LEN_WHEN_UNCHANGED = 8;
const MAX_NOTE_LEN = 300;
const TIER01_DAILY_LIMIT = 50;
const TIER2_HOURLY_LIMIT = 30;
const ADMIN_DEFAULT_LIMIT = 20;
const ARCHIVE_AGE_MS = 30 * 86_400_000;

const ADMIN_CONTACT_EMAIL = 'aiuanyu777@gmail.com';
const BLOCKED_MESSAGE = `為著避免濫用機制，請寄信仔聯絡站長 ${ADMIN_CONTACT_EMAIL} 打開提案權。`;
const BLOCKED_MAILTO = `mailto:${ADMIN_CONTACT_EMAIL}?subject=${encodeURIComponent('申請開啟 HakSpring 客源翠提案權')}`;

const ALLOWED_DIALECTS = new Set([
  'xiien',
  'namxiian',
  'hoiliug',
  'taibu',
  'ngiaupin',
  'zhioon',
]);

const ALLOWED_TIERS = new Set([0, 1, 2]);
const ALLOWED_STATUSES = new Set(['pending', 'accepted', 'rejected', 'resolved', 'archived']);
const ALLOWED_SUBMITTER_STATUSES = new Set(['normal', 'trusted', 'blocked']);
const ALLOWED_KEY_TYPES = new Set(['ip', 'submitter', 'code']);

const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2ebef}]/u;
const HPP_SYL_RE = /^[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF0-9'ˉˊˇˋˆ⁺\- ]{1,60}$/;
const URL_PATTERN = /(https?:\/\/|www\.|\b[a-z0-9-]{2,}\.(com|net|org|io|tw|cc|xyz|me|info|biz|top|club|site|online)\b)/i;

function getFeedbackMode(env) {
  const raw = env && env.FEEDBACK_MODE ? String(env.FEEDBACK_MODE).trim().toLowerCase() : 'full';
  if (raw === 'off' || raw === 'flag-only' || raw === 'full') return raw;
  return 'full';
}

function corsHeaders(request) {
  if (!request || !request.headers) return {};
  const origin = request.headers.get('Origin') || '';
  if (!origin) return {};
  const isAllowed =
    /^https?:\/\/([a-z0-9-]+\.)*localhost(:[0-9]+)?$/.test(origin) ||
    /^https?:\/\/127\.0\.0\.1(:[0-9]+)?$/.test(origin) ||
    origin === 'https://aiuanyu.github.io' ||
    /^https:\/\/([a-z0-9-]+\.)?hakspring\.pages\.dev$/.test(origin);

  if (!isAllowed) return {};
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, OPTIONS',
    'Access-Control-Allow-Headers': 'X-Admin-Key, Content-Type',
    'Access-Control-Max-Age': '86400',
  };
}

function jsonResponse(data, status = 200, request = null) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      Vary: 'Origin',
      ...corsHeaders(request),
    },
  });
}

async function sha256Hex(text) {
  const bytes = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('');
}

function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

function isAdminAuthorized(request, env) {
  const expected = env && env.FEEDBACK_ADMIN_KEY ? String(env.FEEDBACK_ADMIN_KEY) : '';
  const actual = request && request.headers ? String(request.headers.get('X-Admin-Key') || '') : '';
  if (!expected || !actual) return false;
  return constantTimeEqual(actual, expected);
}

async function verifyTurnstile(token, ip, secretKey, fetchImpl = fetch) {
  if (!token || typeof token !== 'string') return false;
  const formData = new URLSearchParams();
  formData.append('secret', secretKey);
  formData.append('response', token);
  if (ip && ip !== 'unknown') {
    formData.append('remoteip', ip);
  }
  const resp = await fetchImpl('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: formData.toString(),
  });
  if (!resp.ok) return false;
  const data = await resp.json();
  return Boolean(data && data.success);
}

function validateFeedbackPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { error: '請求格式無效' };
  }

  // 蜜罐觸發：靜默丟棄
  if (body.website && String(body.website).trim() !== '') {
    return { honeypot: true };
  }

  const tier = body.tier === undefined ? 2 : Number(body.tier);
  if (!Number.isInteger(tier) || !ALLOWED_TIERS.has(tier)) {
    return { error: '無效个回饋層級' };
  }

  const dialect = String(body.dialect || '').trim();
  if (!ALLOWED_DIALECTS.has(dialect)) {
    return { error: '無效个腔調代碼' };
  }

  const han = String(body.han || '').trim();
  if (!han || han.length > 500 || !CJK_RE.test(han)) {
    return { error: '漢字例句做毋得係空个，還過愛包含漢字（500 字內）' };
  }

  const note = String(body.note || '').trim().slice(0, MAX_NOTE_LEN);
  if (note && URL_PATTERN.test(note)) {
    return { urlSpam: true };
  }

  const origHpp = String(body.orig_hpp || '').trim().slice(0, 1500);
  const contactName = String(body.contact_name || '').trim().slice(0, 60);
  const contactInfo = String(body.contact_info || '').trim().slice(0, 120);
  const sourceRefStr = body.source_ref
    ? (typeof body.source_ref === 'string' ? body.source_ref : JSON.stringify(body.source_ref)).slice(0, 500)
    : '';
  const engineVer = String(body.engine_ver || '').trim().slice(0, 40);
  const dataVer = String(body.data_ver || '').trim().slice(0, 40);
  const submitterId = String(body.submitter_id || '').trim().slice(0, 80);
  const proposalCode = String(body.proposal_code || '').trim().slice(0, 80);

  if (tier === 0) {
    return {
      data: {
        tier: 0,
        dialect,
        sourceRefStr,
        han,
        syllableIdx: null,
        syllableHan: '',
        origSyllableHpp: '',
        origHpp,
        proposedHpp: '',
        tokensJson: '[]',
        note: '',
        contactName: '',
        contactInfo: '',
        engineVer,
        dataVer,
        submitterId,
        proposalCode,
      },
    };
  }

  if (tier === 1) {
    const syllableIdx = Number(body.syllable_idx);
    if (!Number.isInteger(syllableIdx) || syllableIdx < 0 || syllableIdx >= 200) {
      return { error: '音節索引無效' };
    }
    const syllableHan = String(body.syllable_han || '').trim().slice(0, 20);
    const origSyllableHpp = String(body.orig_syllable_hpp || '').trim().slice(0, 60);
    const proposedHpp = String(body.proposed_hpp || '').trim();
    if (!proposedHpp || !HPP_SYL_RE.test(proposedHpp) || URL_PATTERN.test(proposedHpp)) {
      return { error: '建議音節拼音格式無效' };
    }
    if (origSyllableHpp && proposedHpp === origSyllableHpp && !note) {
      return { error: '請擇還係打入無共樣个讀音，還係寫說明' };
    }
    return {
      data: {
        tier: 1,
        dialect,
        sourceRefStr,
        han,
        syllableIdx,
        syllableHan,
        origSyllableHpp,
        origHpp,
        proposedHpp,
        tokensJson: '[]',
        note,
        contactName,
        contactInfo,
        engineVer,
        dataVer,
        submitterId,
        proposalCode,
      },
    };
  }

  // 第 2 層：工作台完整審校
  const elapsedMs = Number(body.elapsed_ms);
  if (!Number.isFinite(elapsedMs) || elapsedMs < MIN_ELAPSED_MS) {
    return { error: '操作時間昶短，請詳細核對過後正送出' };
  }

  const proposedHpp = String(body.proposed_hpp || '').trim();
  if (!proposedHpp || proposedHpp.length > 1500) {
    return { error: '修改過後个羅馬字做毋得係空个（1500 字內）' };
  }

  if (!Array.isArray(body.tokens) || body.tokens.length === 0 || body.tokens.length > 200) {
    return { error: '詞彙切分 tokens 結構無效' };
  }

  const hasMeaningfulDiff = origHpp !== '' && proposedHpp !== origHpp;
  if (!hasMeaningfulDiff && note.length < MIN_NOTE_LEN_WHEN_UNCHANGED) {
    return { error: `請先微調讀音／斷詞，還係寫至少 ${MIN_NOTE_LEN_WHEN_UNCHANGED} 字商榷說明` };
  }

  const tokensJson = JSON.stringify(body.tokens);
  if (tokensJson.length > 35_000) {
    return { error: 'tokens 資料昶長' };
  }

  return {
    data: {
      tier: 2,
      dialect,
      sourceRefStr,
      han,
      syllableIdx: null,
      syllableHan: '',
      origSyllableHpp: '',
      origHpp,
      proposedHpp,
      tokensJson,
      note,
      contactName,
      contactInfo,
      engineVer,
      dataVer,
      submitterId,
      proposalCode,
    },
  };
}

async function resolveSubmitterRoles(db, { ipHash, sidHash, codeHash }) {
  const keys = [ipHash, sidHash, codeHash].filter(Boolean);
  if (!keys.length) return { isBlocked: false, isTrusted: false, matchedCodeHash: '' };
  const placeholders = keys.map(() => '?').join(', ');
  const res = await db
    .prepare(`SELECT key_hash, key_type, status FROM romaine_submitters WHERE key_hash IN (${placeholders})`)
    .bind(...keys)
    .all();
  const rows = (res && res.results) || [];
  const isBlocked = rows.some((r) => r.status === 'blocked');
  const isTrusted = !isBlocked && rows.some((r) => r.status === 'trusted');
  const codeRow = codeHash ? rows.find((r) => r.key_hash === codeHash && r.key_type === 'code') : null;
  return { isBlocked, isTrusted, matchedCodeHash: codeRow ? codeRow.key_hash : '' };
}

function buildSummaryGroups(rows, submitterInfoMap) {
  const groups = new Map();

  for (const r of rows) {
    const tier = r.tier === undefined || r.tier === null ? 2 : Number(r.tier);
    const key =
      tier === 2
        ? `2|${r.dialect}|${r.han}|${r.proposed_hpp}|${r.id}`
        : `${tier}|${r.dialect}|${r.source_ref || ''}|${r.han}|${r.syllable_idx ?? ''}|${r.proposed_hpp || ''}`;

    const actorKey = r.submitter_id || r.ip_hash || String(r.id);
    const ipInfo = submitterInfoMap.get(r.ip_hash) || null;
    const sidInfo = r.submitter_id ? (submitterInfoMap.get(r.submitter_id) || null) : null;
    const codeInfo = r.code_hash ? (submitterInfoMap.get(r.code_hash) || null) : null;
    const ipStatus = (ipInfo && ipInfo.status) || 'normal';
    const sidStatus = (sidInfo && sidInfo.status) || 'normal';
    const codeStatus = (codeInfo && codeInfo.status) || 'normal';
    const rowTrusted = ipStatus === 'trusted' || sidStatus === 'trusted' || codeStatus === 'trusted';

    let g = groups.get(key);
    if (!g) {
      g = {
        group_key: key,
        ids: [],
        tier,
        dialect: r.dialect,
        source_ref: r.source_ref || '',
        han: r.han,
        syllable_idx: r.syllable_idx,
        syllable_han: r.syllable_han || '',
        orig_syllable_hpp: r.orig_syllable_hpp || '',
        orig_hpp: r.orig_hpp || '',
        proposed_hpp: r.proposed_hpp || '',
        tokens_json: r.tokens_json || '[]',
        note: r.note || '',
        contact_name: r.contact_name || '',
        contact_info: r.contact_info || '',
        engine_ver: r.engine_ver || '',
        data_ver: r.data_ver || '',
        ip_hash: r.ip_hash || '',
        submitter_id: r.submitter_id || '',
        code_hash: r.code_hash || '',
        code_display: (codeInfo && codeInfo.code_display) || '',
        code_label: (codeInfo && codeInfo.label) || '',
        submitter_status: ipStatus === 'blocked' || sidStatus === 'blocked' ? 'blocked' : (rowTrusted ? 'trusted' : 'normal'),
        status: r.status || 'pending',
        created_at: r.created_at,
        latest_at: r.created_at,
        actors: new Set(),
        has_trusted: false,
        count: 0,
      };
      groups.set(key, g);
    }
    g.ids.push(r.id);
    g.actors.add(actorKey);
    g.count += 1;
    if (rowTrusted) g.has_trusted = true;
    if (!g.code_display && codeInfo && codeInfo.code_display) g.code_display = codeInfo.code_display;
    if (!g.code_label && codeInfo && codeInfo.label) g.code_label = codeInfo.label;
    if (r.created_at > g.latest_at) g.latest_at = r.created_at;
    if (r.created_at < g.created_at) g.created_at = r.created_at;
    if (!g.note && r.note) g.note = r.note;
  }

  const list = [];
  for (const g of groups.values()) {
    const distinctSubmitters = g.actors.size;
    let score = distinctSubmitters * 10;
    if (distinctSubmitters >= 2) score += 15;
    if (g.has_trusted) score += 50;
    if (g.tier === 2) score += 15;
    else if (g.tier === 1) score += 8;

    list.push({
      id: g.ids[0],
      ids: g.ids,
      tier: g.tier,
      dialect: g.dialect,
      source_ref: g.source_ref,
      han: g.han,
      syllable_idx: g.syllable_idx,
      syllable_han: g.syllable_han,
      orig_syllable_hpp: g.orig_syllable_hpp,
      orig_hpp: g.orig_hpp,
      proposed_hpp: g.proposed_hpp,
      tokens_json: g.tokens_json,
      note: g.note,
      contact_name: g.contact_name,
      contact_info: g.contact_info,
      engine_ver: g.engine_ver,
      data_ver: g.data_ver,
      ip_hash: g.ip_hash,
      submitter_id: g.submitter_id,
      code_hash: g.code_hash,
      code_display: g.code_display,
      code_label: g.code_label,
      submitter_status: g.submitter_status,
      status: g.status,
      distinct_submitters: distinctSubmitters,
      total_reports: g.count,
      has_trusted: g.has_trusted,
      score,
      created_at: g.created_at,
      latest_at: g.latest_at,
    });
  }

  list.sort((a, b) => (b.score - a.score) || (b.latest_at - a.latest_at));
  return list;
}

export async function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const mode = getFeedbackMode(env);

  if (url.searchParams.get('action') === 'config') {
    const siteKey = env && env.TURNSTILE_SITE_KEY ? String(env.TURNSTILE_SITE_KEY) : '';
    const hasSecret = Boolean(env && env.TURNSTILE_SECRET_KEY);
    const turnstileEnabled = Boolean(siteKey && hasSecret);
    return jsonResponse(
      {
        mode,
        enabled: turnstileEnabled && mode !== 'off',
        turnstileEnabled,
        tier01Enabled: mode !== 'off',
        siteKey,
      },
      200,
      request,
    );
  }

  if (!isAdminAuthorized(request, env)) {
    return jsonResponse({ error: '還吂授權存取' }, 401, request);
  }
  if (!env.DB) {
    return jsonResponse({ error: '還吂綁定 D1 資料庫' }, 500, request);
  }

  const action = url.searchParams.get('action') || 'list';
  const status = url.searchParams.get('status') || 'pending';
  const limitRaw = Number(url.searchParams.get('limit') || ADMIN_DEFAULT_LIMIT);
  const limit = Math.max(1, Math.min(200, Number.isFinite(limitRaw) ? limitRaw : ADMIN_DEFAULT_LIMIT));

  if (status !== 'all' && !ALLOWED_STATUSES.has(status)) {
    return jsonResponse({ error: '無效个狀態篩選' }, 400, request);
  }

  if (action === 'summary') {
    const sql =
      status === 'all'
        ? `SELECT id, tier, dialect, source_ref, han, syllable_idx, syllable_han, orig_syllable_hpp,
                  orig_hpp, proposed_hpp, tokens_json, note, contact_name, contact_info,
                  engine_ver, data_ver, submitter_id, ip_hash, code_hash, status, created_at
           FROM romaine_feedback ORDER BY created_at DESC LIMIT 500`
        : `SELECT id, tier, dialect, source_ref, han, syllable_idx, syllable_han, orig_syllable_hpp,
                  orig_hpp, proposed_hpp, tokens_json, note, contact_name, contact_info,
                  engine_ver, data_ver, submitter_id, ip_hash, code_hash, status, created_at
           FROM romaine_feedback WHERE status = ? ORDER BY created_at DESC LIMIT 500`;
    const stmt = status === 'all' ? env.DB.prepare(sql) : env.DB.prepare(sql).bind(status);
    const res = await stmt.all();
    const rows = (res && res.results) || [];

    let subRows = [];
    try {
      const subRes = await env.DB.prepare('SELECT key_hash, status, label, code_display FROM romaine_submitters').all();
      subRows = (subRes && subRes.results) || [];
    } catch {}
    const subMap = new Map(subRows.map((s) => [s.key_hash, s]));

    const grouped = buildSummaryGroups(rows, subMap);
    return jsonResponse(
      {
        items: grouped.slice(0, limit),
        totalCount: grouped.length,
        mode,
      },
      200,
      request,
    );
  }

  let rows;
  if (status === 'all') {
    const res = await env.DB.prepare(
      `SELECT id, tier, dialect, source_ref, han, syllable_idx, syllable_han, orig_syllable_hpp,
              orig_hpp, proposed_hpp, tokens_json, note, contact_name, contact_info,
              engine_ver, data_ver, submitter_id, ip_hash, status, created_at
       FROM romaine_feedback ORDER BY created_at DESC LIMIT ?`,
    )
      .bind(limit)
      .all();
    rows = (res && res.results) || [];
  } else {
    const res = await env.DB.prepare(
      `SELECT id, tier, dialect, source_ref, han, syllable_idx, syllable_han, orig_syllable_hpp,
              orig_hpp, proposed_hpp, tokens_json, note, contact_name, contact_info,
              engine_ver, data_ver, submitter_id, ip_hash, status, created_at
       FROM romaine_feedback WHERE status = ? ORDER BY created_at DESC LIMIT ?`,
    )
      .bind(status, limit)
      .all();
    rows = (res && res.results) || [];
  }

  return jsonResponse({ items: rows, mode }, 200, request);
}

export async function onRequestPatch({ request, env }) {
  if (!isAdminAuthorized(request, env)) {
    return jsonResponse({ error: '還吂授權存取' }, 401, request);
  }
  if (!env.DB) {
    return jsonResponse({ error: '還吂綁定 D1 資料庫' }, 500, request);
  }

  let body;
  try {
    body = await request.json();
  } catch {
    return jsonResponse({ error: 'JSON 格式毋著' }, 400, request);
  }

  const action = (body && body.action) || 'update_status';
  const now = Date.now();
  const salt = env.FEEDBACK_IP_SALT || 'hakspring-feedback-v1:';

  if (action === 'set_submitter_status') {
    const keyHash = String((body && body.key_hash) || '').trim();
    const keyType = String((body && body.key_type) || 'ip').trim();
    const status = String((body && body.status) || '').trim();
    const label = String((body && body.label) || '').trim().slice(0, 80);
    if (!keyHash || !ALLOWED_KEY_TYPES.has(keyType) || !ALLOWED_SUBMITTER_STATUSES.has(status)) {
      return jsonResponse({ error: '無效个提交者參數' }, 400, request);
    }
    await env.DB.prepare(
      `INSERT INTO romaine_submitters (key_hash, key_type, status, label, updated_at, created_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(key_hash) DO UPDATE SET status = excluded.status, label = CASE WHEN excluded.label != '' THEN excluded.label ELSE romaine_submitters.label END, updated_at = excluded.updated_at`,
    )
      .bind(keyHash, keyType, status, label, now, now)
      .run();
    return jsonResponse({ ok: true, key_hash: keyHash, status }, 200, request);
  }

  if (action === 'create_proposal_code') {
    const code = String((body && body.code) || '').trim();
    const label = String((body && body.label) || '').trim().slice(0, 80);
    if (!code || code.length < 6 || code.length > 80) {
      return jsonResponse({ error: '翠友碼長度愛在 6 到 80 字元之間' }, 400, request);
    }
    const codeHash = await sha256Hex(`${salt}code:${code}`);
    await env.DB.prepare(
      `INSERT INTO romaine_submitters (key_hash, key_type, status, label, code_display, updated_at, created_at)
       VALUES (?, 'code', 'trusted', ?, ?, ?, ?)
       ON CONFLICT(key_hash) DO UPDATE SET status = 'trusted', label = CASE WHEN excluded.label != '' THEN excluded.label ELSE romaine_submitters.label END, code_display = excluded.code_display, updated_at = excluded.updated_at`,
    )
      .bind(codeHash, label, code, now, now)
      .run();
    return jsonResponse({ ok: true, code_hash: codeHash, status: 'trusted' }, 200, request);
  }

  if (action === 'archive_stale') {
    const cutoff = now - ARCHIVE_AGE_MS;
    const res = await env.DB.prepare(
      `UPDATE romaine_feedback
       SET status = 'archived'
       WHERE status = 'pending' AND created_at < ?
         AND tier IN (0, 1)`,
    )
      .bind(cutoff)
      .run();
    const changes = res && res.meta ? res.meta.changes || 0 : 0;
    return jsonResponse({ ok: true, archived: changes }, 200, request);
  }

  const status = String((body && body.status) || '').trim();
  const ids = Array.isArray(body && body.ids)
    ? body.ids.map(Number).filter((n) => Number.isInteger(n) && n > 0)
    : (Number.isInteger(Number(body && body.id)) && Number(body.id) > 0 ? [Number(body.id)] : []);

  if (!ids.length || !ALLOWED_STATUSES.has(status)) {
    return jsonResponse({ error: '無效个 id 還係 status' }, 400, request);
  }

  const placeholders = ids.map(() => '?').join(', ');
  await env.DB.prepare(`UPDATE romaine_feedback SET status = ? WHERE id IN (${placeholders})`)
    .bind(status, ...ids)
    .run();

  return jsonResponse({ ok: true, ids, status }, 200, request);
}

export async function onRequestPost({ request, env }, { verifyTurnstileFn = verifyTurnstile } = {}) {
  const mode = getFeedbackMode(env);
  if (mode === 'off') {
    return jsonResponse(
      { error: '站內回饋功能這下既經暫停，請改用 GitHub 公開商榷' },
      503,
      request,
    );
  }

  if (!env.DB) {
    return jsonResponse({ error: '還吂綁定 D1 資料庫' }, 500, request);
  }

  const rawText = await request.text();
  if (rawText.length > MAX_BODY_BYTES) {
    return jsonResponse({ error: '資料昶大' }, 413, request);
  }

  let body;
  try {
    body = JSON.parse(rawText);
  } catch {
    return jsonResponse({ error: 'JSON 格式毋著' }, 400, request);
  }

  const validated = validateFeedbackPayload(body);
  if (validated.honeypot || validated.urlSpam) {
    return jsonResponse({ ok: true, id: 0 }, 200, request);
  }
  if (validated.error) {
    return jsonResponse({ error: validated.error }, 400, request);
  }

  const d = validated.data;
  if (mode === 'flag-only' && (d.tier === 2 || d.note.length > 0)) {
    return jsonResponse(
      { error: '自由文字回饋通道這下暫時關起來，單淨開放一撳回報／點字擇音，還係改用 GitHub 商榷' },
      503,
      request,
    );
  }

  const clientIp = (request.headers && request.headers.get('CF-Connecting-IP')) || 'unknown';
  const needsTurnstile = d.tier === 2 || d.note.length > 0;
  if (needsTurnstile) {
    const secretKey = env && env.TURNSTILE_SECRET_KEY ? String(env.TURNSTILE_SECRET_KEY) : '';
    const siteKey = env && env.TURNSTILE_SITE_KEY ? String(env.TURNSTILE_SITE_KEY) : '';
    if (!secretKey || !siteKey) {
      return jsonResponse(
        { error: '站內回饋通道還吂配置 Turnstile 金鑰，請先改用 GitHub 公開商榷' },
        503,
        request,
      );
    }
    const turnstileOk = await verifyTurnstileFn(body.turnstile_token, clientIp, secretKey);
    if (!turnstileOk) {
      return jsonResponse({ error: '真人驗證失敗，請重新勾擇驗證過後正送出' }, 403, request);
    }
  }

  const salt = env.FEEDBACK_IP_SALT || 'hakspring-feedback-v1:';
  const ipHash = await sha256Hex(`${salt}${clientIp}`);
  const sidHash = d.submitterId ? await sha256Hex(`${salt}sid:${d.submitterId}`) : '';
  const codeHash = d.proposalCode ? await sha256Hex(`${salt}code:${d.proposalCode}`) : '';

  const { isBlocked, isTrusted, matchedCodeHash } = await resolveSubmitterRoles(env.DB, { ipHash, sidHash, codeHash });
  if (isBlocked) {
    return jsonResponse(
      {
        error: BLOCKED_MESSAGE,
        blocked: true,
        mailto: BLOCKED_MAILTO,
      },
      403,
      request,
    );
  }

  const now = Date.now();
  if (!isTrusted) {
    if (d.tier === 2) {
      const oneHourAgo = now - 3_600_000;
      const hourRow = await env.DB.prepare(
        'SELECT COUNT(*) AS cnt FROM romaine_feedback WHERE tier = 2 AND ip_hash = ? AND created_at >= ?',
      )
        .bind(ipHash, oneHourAgo)
        .first();
      if (hourRow && Number(hourRow.cnt) >= TIER2_HOURLY_LIMIT) {
        return jsonResponse(
          { error: `送出昶頻繁（逐點鐘上限 ${TIER2_HOURLY_LIMIT} 筆），請等一下再試還係改用 GitHub 商榷` },
          429,
          request,
        );
      }
    } else {
      const oneDayAgo = now - 86_400_000;
      const dayRow = await env.DB.prepare(
        'SELECT COUNT(*) AS cnt FROM romaine_feedback WHERE tier IN (0, 1) AND ip_hash = ? AND created_at >= ?',
      )
        .bind(ipHash, oneDayAgo)
        .first();
      if (dayRow && Number(dayRow.cnt) >= TIER01_DAILY_LIMIT) {
        return jsonResponse(
          { error: `今晡日快速回報既經到上限（${TIER01_DAILY_LIMIT} 筆），歡迎天光日再試` },
          429,
          request,
        );
      }
    }
  }

  if (d.tier === 0) {
    const dupRow = await env.DB.prepare(
      `SELECT id FROM romaine_feedback
       WHERE tier = 0 AND dialect = ? AND han = ? AND source_ref = ? AND status = 'pending'
         AND (ip_hash = ? OR (submitter_id != '' AND submitter_id = ?))
       LIMIT 1`,
    )
      .bind(d.dialect, d.han, d.sourceRefStr, ipHash, sidHash)
      .first();
    if (dupRow) {
      return jsonResponse({ ok: true, duplicate: true, id: dupRow.id }, 200, request);
    }
  }

  const insertRes = await env.DB.prepare(
    `INSERT INTO romaine_feedback
      (tier, dialect, source_ref, han, syllable_idx, syllable_han, orig_syllable_hpp,
       orig_hpp, proposed_hpp, tokens_json, note, contact_name, contact_info,
       engine_ver, data_ver, submitter_id, ip_hash, code_hash, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
  )
    .bind(
      d.tier,
      d.dialect,
      d.sourceRefStr,
      d.han,
      d.syllableIdx,
      d.syllableHan,
      d.origSyllableHpp,
      d.origHpp,
      d.proposedHpp,
      d.tokensJson,
      d.note,
      d.contactName,
      d.contactInfo,
      d.engineVer,
      d.dataVer,
      sidHash,
      ipHash,
      matchedCodeHash || '',
      now,
    )
    .run();

  const newId = insertRes && insertRes.meta ? insertRes.meta.last_row_id : null;
  return jsonResponse({ ok: true, id: newId, trusted: isTrusted }, 201, request);
}

export const _test = {
  validateFeedbackPayload,
  isAdminAuthorized,
  sha256Hex,
  getFeedbackMode,
  buildSummaryGroups,
  BLOCKED_MESSAGE,
  TIER2_HOURLY_LIMIT,
  TIER01_DAILY_LIMIT,
  ADMIN_DEFAULT_LIMIT,
};
