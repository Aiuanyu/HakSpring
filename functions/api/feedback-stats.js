/**
 * Cloudflare Pages Functions - Romaine 全自動工作台使用者回饋每日統計 (/api/feedback-stats)
 *
 * 公開、唯讀、免金鑰：只回每日新增筆數（分第 0／1／2 層）同待審（pending）總數，
 * 絕對毋回任何回饋內容、聯絡資料、ip_hash、submitter_id。
 * 用途：畀 Duet、其他 AI 或排程每日讀取，推播「今晡日有幾多新回饋」。
 *
 * GET /api/feedback-stats?days=7
 *   - days：包含今晡日在內个日數，1～31，預設 7（超過範圍自動夾到界線內）
 *   - 日期以台北時間（Asia/Taipei, UTC+8）切日
 *   - 回應快取 5 分鐘（Cache API ＋ Cache-Control），避免畀人大量查詢
 */

const TZ_OFFSET_MS = 8 * 3_600_000; // Asia/Taipei 無日光節約時間
const DAY_MS = 86_400_000;
const DEFAULT_DAYS = 7;
const MAX_DAYS = 31;
const CACHE_SECONDS = 300;
const TIERS = [0, 1, 2];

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
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Access-Control-Max-Age': '86400',
  };
}

function jsonResponse(data, status = 200, request = null, cacheable = false) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': cacheable ? `public, max-age=${CACHE_SECONDS}` : 'no-store',
      Vary: 'Origin',
      ...corsHeaders(request),
    },
  });
}

function parseDays(raw) {
  const n = Number.parseInt(raw, 10);
  if (!Number.isFinite(n)) return DEFAULT_DAYS;
  return Math.max(1, Math.min(MAX_DAYS, n));
}

function taipeiDateString(utcMs) {
  return new Date(utcMs + TZ_OFFSET_MS).toISOString().slice(0, 10);
}

/** 台北時間某日 00:00 對應个 UTC 毫秒 */
function taipeiMidnightUtc(utcMs) {
  return Math.floor((utcMs + TZ_OFFSET_MS) / DAY_MS) * DAY_MS - TZ_OFFSET_MS;
}

function emptyCounts() {
  return { total: 0, tier0: 0, tier1: 0, tier2: 0 };
}

async function buildStats(db, days, nowMs = Date.now()) {
  const todayStart = taipeiMidnightUtc(nowMs);
  const rangeStart = todayStart - (days - 1) * DAY_MS;

  const byDay = new Map();
  for (let i = 0; i < days; i++) {
    byDay.set(taipeiDateString(rangeStart + i * DAY_MS), emptyCounts());
  }

  const [grouped, pendingRow] = await Promise.all([
    db
      .prepare(
        `SELECT strftime('%Y-%m-%d', created_at / 1000, 'unixepoch', '+8 hours') AS day,
                tier, COUNT(*) AS cnt
         FROM romaine_feedback
         WHERE created_at >= ? AND created_at < ?
         GROUP BY day, tier`,
      )
      .bind(rangeStart, todayStart + DAY_MS)
      .all(),
    db.prepare(`SELECT COUNT(*) AS cnt FROM romaine_feedback WHERE status = 'pending'`).first(),
  ]);

  const totals = emptyCounts();
  for (const row of (grouped && grouped.results) || []) {
    const bucket = byDay.get(row.day);
    const tier = Number(row.tier);
    const cnt = Number(row.cnt) || 0;
    if (!bucket || !TIERS.includes(tier)) continue;
    bucket[`tier${tier}`] += cnt;
    bucket.total += cnt;
    totals[`tier${tier}`] += cnt;
    totals.total += cnt;
  }

  const daysList = Array.from(byDay, ([date, counts]) => ({ date, ...counts }));
  const today = daysList[daysList.length - 1];
  const yesterdayDate = taipeiDateString(todayStart - DAY_MS);
  const yesterday = daysList.find((d) => d.date === yesterdayDate) || null;

  return {
    ok: true,
    timezone: 'Asia/Taipei',
    generatedAt: new Date(nowMs).toISOString(),
    range: { from: daysList[0].date, to: today.date, days },
    today,
    yesterday,
    totals,
    pending: Number(pendingRow && pendingRow.cnt) || 0,
    days: daysList,
  };
}

export async function onRequestOptions({ request }) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const days = parseDays(url.searchParams.get('days'));

  if (!env || !env.DB) {
    return jsonResponse({ ok: false, error: '還吂綁定 D1 資料庫' }, 500, request);
  }

  // 快取鍵只看 days，其他查詢參數一概無視，免得畀人用亂數參數穿過快取
  const cache = typeof caches !== 'undefined' && caches.default ? caches.default : null;
  const cacheKey = new Request(`${url.origin}${url.pathname}?days=${days}`, { method: 'GET' });
  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) {
        const body = await hit.text();
        return new Response(body, {
          status: 200,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': `public, max-age=${CACHE_SECONDS}`,
            Vary: 'Origin',
            'X-Cache': 'HIT',
            ...corsHeaders(request),
          },
        });
      }
    } catch {}
  }

  let stats;
  try {
    stats = await buildStats(env.DB, days);
  } catch (err) {
    return jsonResponse({ ok: false, error: '統計查詢失敗' }, 500, request);
  }

  const body = JSON.stringify(stats);
  if (cache) {
    const toStore = new Response(body, {
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': `public, max-age=${CACHE_SECONDS}`,
      },
    });
    const put = cache.put(cacheKey, toStore).catch(() => {});
    if (typeof context.waitUntil === 'function') context.waitUntil(put);
  }
  return jsonResponse(stats, 200, request, true);
}

export const _test = { buildStats, parseDays, taipeiDateString, taipeiMidnightUtc };
