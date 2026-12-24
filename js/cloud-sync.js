/**
 * 雲端同步模組
 * HakSpring - Cloudflare Pages Functions + D1（/api/sync），免登入，用「同步金鑰」認身分。
 * 金鑰由本機隨機產生（32 碼 Base32），伺服器淨存金鑰个 SHA-256。Supabase 流量超額期間毋倚靠任何 Supabase 服務。
 * 並發：推送帶 base_updated_at，版本對毋著伺服器回 409，用戶端重新合併再推（合併函式在本檔下半部）。
 */

const SYNC_API_OVERRIDE_STORAGE = 'hakkaSyncApiBase'; // 開發用：本機測試時改打哪個站个 API（淨存本機，毋同步）
// 金鑰會放在請求標頭送出去，所以覆寫个目標淨准許官方網域（正式站摎各分支預覽站），毋准許任意網址
const SYNC_API_OVERRIDE_RE = /^https:\/\/([a-z0-9-]+\.)?hakspring\.pages\.dev$/;

function isLocalDevHost(host) {
  return host === '127.0.0.1' || /^([a-z0-9-]+\.)*localhost$/.test(host || '');
}

/**
 * 開發用覆寫：本機（localhost／*.localhost／127.0.0.1）測試新功能个雲端同步時，正式站伺服器還毋認得新欄位，
 * 會把新欄位洗掉。網址加 ?sync-api=<分支預覽站> 就改打該站个 API，並記在 localStorage：
 *   ?sync-api=feat-garden-poc                          （簡寫：分支預覽站个子網域）
 *   ?sync-api=https://feat-garden-poc.hakspring.pages.dev （完整來源）
 *   ?sync-api=off                                       （取消，回復打正式站）
 * 回傳來源（origin）抑係 ''（無覆寫）。淨在本機環境生效。
 */
function getSyncApiOverride() {
  try {
    if (typeof window === 'undefined' || !window.location) return '';
    const host = window.location.hostname;
    if (!isLocalDevHost(host)) return '';
    const m = /[?&]sync-api=([^&#]*)/.exec(window.location.search || '');
    if (m) {
      const raw = decodeURIComponent(m[1]).trim().replace(/\/+$/, '');
      if (raw === 'off' || raw === '') {
        localStorage.removeItem(SYNC_API_OVERRIDE_STORAGE);
      } else {
        const origin = /^https:\/\//.test(raw) ? raw : 'https://' + raw + '.hakspring.pages.dev';
        if (SYNC_API_OVERRIDE_RE.test(origin)) localStorage.setItem(SYNC_API_OVERRIDE_STORAGE, origin);
        else console.warn('[CloudSync] sync-api 淨准許 hakspring.pages.dev 个網域，已忽略：', raw);
      }
    }
    const saved = localStorage.getItem(SYNC_API_OVERRIDE_STORAGE) || '';
    return SYNC_API_OVERRIDE_RE.test(saved) ? saved : '';
  } catch (_) {
    return '';
  }
}

function getSyncApiEndpoint() {
  // 若在本機 (localhost/*.localhost/127.0.0.1) 且非 wrangler 預設 port (8788)，
  // 則強制導向正式環境的 API，解決 local Apache/Caddy 找不到 Endpoint 的問題（同 main.js 音檔代理機制）。
  // 有開發用覆寫（?sync-api=）就改打覆寫个站。
  if (
    typeof window !== 'undefined' &&
    window.location &&
    isLocalDevHost(window.location.hostname) &&
    window.location.port !== '8788'
  ) {
    const override = getSyncApiOverride();
    return (override || 'https://hakspring.pages.dev') + '/api/sync';
  }
  return '/api/sync';
}
const SYNC_KEY_STORAGE = 'hakkaSyncKey';
const SYNC_REV_STORAGE = 'hakkaSyncCloudRev'; // 上次看著个雲端版本（updated_at），推送時當 base_updated_at
const BOOKMARK_LIMIT = 15;
const SYNC_DEBOUNCE_MS = 20000; // 20 秒
const SYNC_REQUEST_TIMEOUT_MS = 10000; // 10 秒
const SYNC_MAX_CONFLICT_RETRIES = 2;
const SYNC_KEY_LENGTH = 32;
const SYNC_KEY_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

/** 同步金鑰正規化：去掉連字號摎空白、轉大寫。 */
function normalizeSyncKey(raw) {
  return String(raw || '').replace(/[\s-]/g, '').toUpperCase();
}

function isValidSyncKey(raw) {
  return new RegExp('^[A-Z2-7]{' + SYNC_KEY_LENGTH + '}$').test(normalizeSyncKey(raw));
}

/** 顯示用：每 4 碼一組，用連字號隔開。 */
function formatSyncKey(raw) {
  return (normalizeSyncKey(raw).match(/.{1,4}/g) || []).join('-');
}

/** 產生新金鑰（160 位元亂數，Base32）。cryptoObj 預設用瀏覽器 crypto，測試可傳入。 */
function generateSyncKey(cryptoObj) {
  const c = cryptoObj || (typeof crypto !== 'undefined' ? crypto : null);
  if (!c || !c.getRandomValues) throw new Error('crypto_unavailable');
  const bytes = new Uint8Array(SYNC_KEY_LENGTH);
  // 每碼取 5 位元；用 rejection 毋需要（256 毋整除 32 係整除，無偏差）
  c.getRandomValues(bytes);
  let key = '';
  for (let i = 0; i < SYNC_KEY_LENGTH; i += 1) key += SYNC_KEY_ALPHABET[bytes[i] & 31];
  return key;
}

function getSyncKey() {
  try {
    const key = normalizeSyncKey(localStorage.getItem(SYNC_KEY_STORAGE));
    return isValidSyncKey(key) ? key : null;
  } catch (_) {
    return null;
  }
}

function hasSyncKey() {
  return !!getSyncKey();
}

function setSyncKey(raw) {
  if (!isValidSyncKey(raw)) return false;
  localStorage.setItem(SYNC_KEY_STORAGE, normalizeSyncKey(raw));
  localStorage.removeItem(SYNC_REV_STORAGE); // 換金鑰，版本重來
  refreshSyncIndicator();
  return true;
}

/** 停用這台裝置个雲端同步（淨清本機金鑰，毋動雲端資料）。 */
function clearSyncKey() {
  localStorage.removeItem(SYNC_KEY_STORAGE);
  localStorage.removeItem(SYNC_REV_STORAGE);
  refreshSyncIndicator();
}

function getCloudRev() {
  const rev = Number(localStorage.getItem(SYNC_REV_STORAGE));
  return Number.isSafeInteger(rev) && rev > 0 ? rev : 0;
}

/**
 * 打 /api/sync。回傳 { status, json }；網路錯誤、逾時會丟出帶 status 个 Error。
 */
async function syncRequest(method, body) {
  const key = getSyncKey();
  if (!key) {
    const err = new Error('no_sync_key');
    err.status = 0;
    throw err;
  }
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), SYNC_REQUEST_TIMEOUT_MS) : null;
  try {
    const resp = await fetch(getSyncApiEndpoint(), {
      method,
      headers: {
        'X-Sync-Key': key,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      signal: controller ? controller.signal : undefined,
    });
    let json = null;
    try {
      json = await resp.json();
    } catch (_) {
      /* 無 JSON 就算 */
    }
    return { status: resp.status, json };
  } catch (err) {
    const wrapped = new Error(err && err.name === 'AbortError' ? 'timeout' : 'network');
    wrapped.status = 0;
    throw wrapped;
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

// 顯示模式偏好值：舊版存 'hagpin'，現在統一叫 'hpp'；讀到舊值一律當 'hpp'。
// 正規化个實作只放在 js/pfs-converter.js，這裡淨轉呼叫（index.html 先載入佢）。
function normalizeDisplayScript(value) {
  return window.pfsConverter
    ? window.pfsConverter.normalizeDisplayScript(value)
    : 'hpp';
}

// 同步狀態
let cloudSyncState = {
  isLoggedIn: false,
  user: null,
  session: null,
  isSyncing: false,
  lastSyncTime: null,
  isRestricted: false,
};

/**
 * 初始化雲端同步模組
 */
async function initCloudSync() {
  // 檢查是否從網址帶入手動同步資料 (#sync=...)
  checkUrlSyncPayload();

  // 設置頁面離開時的同步機制
  setupPageUnloadSync();
  refreshSyncIndicator();

  // 有同步金鑰：開啟網頁時拉一擺（事件驅動；毋做定時輪詢）
  try {
    if (hasSyncKey()) {
      await syncFromCloud();
    }
  } finally {
    // Guarden 玩法（庭院等）：先同步、再判斷解鎖觸發（成功、失敗、離線都放行，庭院自己另有 8 秒保險）
    // 逐個玩法各自 try／catch（js/guarden/registry.js），一個失敗毋影響其他玩法摎同步
    try { if (window.guardenGames) window.guardenGames.syncSettled(); } catch (_) { /* 玩法失敗毋影響同步 */ }
  }

  // Supabase 登入（Google）暫時毋倚靠：Supabase 流量超額期間淨更新畫面，毋觸發同步
  const client = typeof getSupabaseClient === 'function' ? getSupabaseClient() : null;
  if (client && client.auth) {
    client.auth.onAuthStateChange(async (event, session) => {
      if (session?.user) {
        cloudSyncState.isLoggedIn = true;
        cloudSyncState.user = session.user;
        cloudSyncState.session = session;
        updateSyncUI(true, session.user);
      } else {
        cloudSyncState.isLoggedIn = false;
        cloudSyncState.user = null;
        cloudSyncState.session = null;
        updateSyncUI(false, null);
      }
    });
  }
}

/**
 * Google 登入
 */
async function signInWithGoogle() {
  const client = getSupabaseClient();
  if (!client) return;

  // 先在「使用者點擊」的同步脈絡下開一個空白分頁卡位。
  // 這樣才不會被彈出視窗封鎖器擋掉——若等到 await 之後才 window.open，就脫離手勢脈絡、多半會被擋。
  // 用新分頁登入是刻意的：避免主頁被 redirect 跳走，登入回來後 onboarding 才不會中斷。
  const authWindow = window.open('', '_blank');

  try {
    // 保留 query parameters，讓用戶登入後能回到原本的狀態（腔調、級別、類別等）
    const redirectUrl =
      window.location.origin +
      window.location.pathname +
      window.location.search;
    const { data, error } = await client.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: redirectUrl,
        skipBrowserRedirect: true,
      },
    });

    if (error) {
      console.error('[CloudSync] 登入失敗:', error);
      if (authWindow) authWindow.close();
      alert('登入失敗：' + error.message);
      return;
    }

    if (data && data.url) {
      if (authWindow) {
        // 卡位分頁還在 → 把授權網址填進去（正常路徑，保住新分頁 + onboarding）
        authWindow.location.href = data.url;
      } else {
        // 連空白分頁都被擋（極端封鎖）→ 退回同分頁導向，至少能完成登入
        // （此情況該次 redirect 回來會跳過 onboarding，屬可接受的退路）
        window.location.href = data.url;
      }
    } else if (authWindow) {
      // 沒拿到 url 也別留空白分頁在那
      authWindow.close();
    }
  } catch (err) {
    console.error('[CloudSync] 登入錯誤:', err);
    if (authWindow) authWindow.close();
    alert('登入時發生錯誤');
  }
}

/**
 * 登出
 */
async function signOut() {
  const client = getSupabaseClient();
  if (!client) return;

  // 清除所有待處理的同步計時器，避免登出後仍執行同步
  if (syncDebounceTimer) {
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = null;
  }
  hasPendingSync = false;

  try {
    const { error } = await client.auth.signOut();
    if (error) {
      console.error('[CloudSync] 登出失敗:', error);
    } else {
      console.log('[CloudSync] 已登出');
    }
  } catch (err) {
    console.error('[CloudSync] 登出錯誤:', err);
  }
}

/** 同步失敗个通知：伺服器忙／逾時／網路／金鑰錯誤分開講。 */
function reportSyncFailure(err, action) {
  console.error(`[CloudSync] ${action}失敗:`, err);
  updateSyncStatusUI('error');
  const status = err && err.status;
  if (status === 401) showSyncError('同步金鑰毋對，請重新設定');
  else if (status === 413) showSyncError('資料忒大，無法同步');
  else if (status === 503 || status === 429) showSyncError('雲端同步暫時忙碌，稍後再試');
  else showSyncError(`${action}失敗，請稍後再試`);
}

// 推上去成功後記偏好設定个基準。戰績个基準由 syncToCloud 記（記佢實在推上去个該份），
// 毋係記這下个本機：推送期間又答个題目還未上雲端，記落去就會漏算。
function snapshotAfterPush() {
  localStorage.setItem(
    'hakkaPrefsSynced',
    JSON.stringify({
      romanizerJoiningMode: localStorage.getItem('romanizerJoiningMode') || 'none',
      hakfaDisplayScript: normalizeDisplayScript(localStorage.getItem('hakfaDisplayScript')),
      showMeinungFill: localStorage.getItem('showMeinungFill') === 'true',
      showLoanwordsData: localStorage.getItem('showLoanwordsData') === 'true',
      gameLastDataVarName: localStorage.getItem('hakkaGameLastDataVarName') || '',
      userName: localStorage.getItem('hakkaUserName') || '',
      userLocation: localStorage.getItem('hakkaUserLocation') || '',
    }),
  );
}

/**
 * 從雲端拉取資料並合併（Pull-Merge-Push）。
 */
async function syncFromCloud() {
  if (!hasSyncKey()) return;

  // 競合保護：避免同時執行多個同步
  if (cloudSyncState.isSyncing) return;

  // 清除待處理的 debounce timer，避免同步完成後又重複同步
  if (syncDebounceTimer) {
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = null;
  }
  hasPendingSync = false;

  cloudSyncState.isSyncing = true;
  updateSyncStatusUI('syncing');

  let syncSucceeded = false;
  try {
    const { status, json } = await syncRequest('GET');
    if (status !== 200) {
      const err = new Error(`sync_get_${status}`);
      err.status = status;
      throw err;
    }
    if (json && json.exists && json.data) {
      localStorage.setItem(SYNC_REV_STORAGE, String(json.updated_at));
      await applyIncomingSyncData(json.data, false);
    } else {
      // 雲端無資料：上傳本地資料（base_updated_at = 0）
      localStorage.removeItem(SYNC_REV_STORAGE);
      if (await syncToCloud()) snapshotAfterPush();
    }
    cloudSyncState.lastSyncTime = new Date();
    updateSyncStatusUI('success');
    syncSucceeded = true;
  } catch (err) {
    reportSyncFailure(err, '同步');
  } finally {
    cloudSyncState.isSyncing = false;
    // 若同步期間有新變動（例如使用者在初始化拉取期間剛改了腔級設定），立即補同步一擺
    if (syncSucceeded && hasPendingSync && hasSyncKey()) {
      syncFromCloud();
    }
  }
}

/**
 * 上傳本地資料到雲端。版本衝突（409）就合併伺服器上个資料再推，最多重試 SYNC_MAX_CONFLICT_RETRIES 擺。
 * @returns {Promise<boolean>} 有無成功
 */
async function syncToCloud(retriesLeft = SYNC_MAX_CONFLICT_RETRIES) {
  if (!hasSyncKey()) return false;
  try {
    const payloadData = exportCurrentSyncData();
    const { status, json } = await syncRequest('POST', {
      data: payloadData,
      base_updated_at: getCloudRev(),
    });
    if (status === 200 && json && json.success) {
      localStorage.setItem(SYNC_REV_STORAGE, String(json.updated_at));
      // 雲端這下就係這份：戰績基準記這份，下擺淨算這以後个新增量
      localStorage.setItem('hakkaDailyStatsSynced', JSON.stringify(payloadData.daily_stats || {}));
      localStorage.setItem('hakkaDailyStatsByLevelSynced', JSON.stringify(payloadData.daily_stats_by_level || {}));
      return true;
    }
    if (status === 409 && retriesLeft > 0) {
      // 別台裝置較早推上去：記下新版本，合併它个資料（毋重複觸發推送），再推一擺
      localStorage.setItem(SYNC_REV_STORAGE, String(json && json.updated_at ? json.updated_at : 0));
      if (json && json.data) await applyIncomingSyncData(json.data, false, { skipPush: true });
      return syncToCloud(retriesLeft - 1);
    }
    const err = new Error(`sync_post_${status}`);
    err.status = status;
    throw err;
  } catch (err) {
    reportSyncFailure(err, '上傳');
    return false;
  }
}

/**
 * 刪掉雲端資料（這把金鑰个）。本機資料毋動；成功後做得再 clearSyncKey()。
 */
async function deleteCloudData() {
  const { status } = await syncRequest('DELETE');
  if (status !== 200) {
    const err = new Error(`sync_delete_${status}`);
    err.status = status;
    throw err;
  }
  localStorage.removeItem(SYNC_REV_STORAGE);
  return true;
}

/**
 * 內容比對用：物件个鍵排好正轉字串，鍵次序無共樣也當作共樣。陣列照原本次序。
 * 淨用來決定「愛上傳無」，毋會改著要存抑係要上傳个資料。
 */
function stableStringify(value) {
  return JSON.stringify(value, (key, v) => (
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, v[k]]))
      : v
  ));
}

/** 學習進度比對用：arr[7]（音節卡載體字）係集合，字个次序無意義，也排好正比。 */
function progressFingerprint(progress) {
  const normalized = {};
  for (const [key, item] of Object.entries(progress || {})) {
    normalized[key] = Array.isArray(item) && typeof item[7] === 'string'
      ? [...item.slice(0, 7), [...item[7]].sort().join(''), ...item.slice(8)]
      : item;
  }
  return stableStringify(normalized);
}

/**
 * 核心合併邏輯：雲端拉取 (syncFromCloud) 與手動匯入 (Import) 100% 共用
 * @param {object} data - 外部傳入之同步資料包
 * @param {boolean} isFromManual - 是否為手動匯入
 */
async function applyIncomingSyncData(data, isFromManual = false, options = {}) {
  if (!data) return false;

  // 1. 準備資料
  const localBookmarks = JSON.parse(
    localStorage.getItem('hakkaBookmarks') || '[]',
  );
  const incomingBookmarks = Array.isArray(data.bookmarks) ? data.bookmarks : [];

  const localPrefs = {
    romanizerJoiningMode:
      localStorage.getItem('romanizerJoiningMode') || 'none',
    hakfaDisplayScript: normalizeDisplayScript(
      localStorage.getItem('hakfaDisplayScript'),
    ),
    showMeinungFill: localStorage.getItem('showMeinungFill') === 'true',
    showLoanwordsData: localStorage.getItem('showLoanwordsData') === 'true',
    gameLastDataVarName:
      localStorage.getItem('hakkaGameLastDataVarName') || '',
    userName: localStorage.getItem('hakkaUserName') || '',
    userLocation: localStorage.getItem('hakkaUserLocation') || '',
  };
  const incomingPrefs = data.preferences || {};

  const localProgress = JSON.parse(
    localStorage.getItem('hakkaLearningProgress') || '{}'
  );
  const incomingProgress = data.learning_progress || {};

  const localStats = JSON.parse(
    localStorage.getItem('hakkaDailyStats') || '{}'
  );
  const incomingStats = data.daily_stats || {};
  const localStatsByLevel = JSON.parse(
    localStorage.getItem('hakkaDailyStatsByLevel') || '{}'
  );
  const incomingStatsByLevel = data.daily_stats_by_level || {};
  const syncedStats = JSON.parse(
    localStorage.getItem('hakkaDailyStatsSynced') || '{}'
  );
  const syncedStatsByLevel = JSON.parse(
    localStorage.getItem('hakkaDailyStatsByLevelSynced') || '{}'
  );
  const syncedPrefs = JSON.parse(
    localStorage.getItem('hakkaPrefsSynced') || '{}'
  );

  const localFavs = JSON.parse(
    localStorage.getItem('hakkaDailyFavs') || '{"items":[],"tomb":{}}'
  );
  const incomingFavs = data.daily_favs || { items: [], tomb: {} };

  const localFamiliarity = JSON.parse(
    localStorage.getItem('hakkaFamiliarity') || '{}'
  );
  const incomingFamiliarity = data.familiarity || {};

  const localAudioProfiles = JSON.parse(
    localStorage.getItem('hakkaAudioProfiles') || '{}'
  );
  const incomingAudioProfiles = data.audio_profiles || {};

  // 2. 合併資料
  const mergedBookmarks = mergeBookmarks(localBookmarks, incomingBookmarks);
  const mergedProgress = mergeProgress(localProgress, incomingProgress);
  // 雲端（或匯入）个戰績若帶有舊同步漏洞造成个加倍，先除轉來正合併（見 repairDoubledStats）
  const fixedIncoming = repairIncomingDoubledStats(incomingStats, incomingStatsByLevel);
  const mergedStats = mergeDailyStats(localStats, fixedIncoming.stats, syncedStats);
  const mergedStatsByLevel = mergeDailyStatsByLevel(localStatsByLevel, fixedIncoming.byLevel, syncedStatsByLevel);
  const mergedFavs = mergeDailyFavs(localFavs, incomingFavs);
  const mergedFamiliarity = mergeFamiliarity(localFamiliarity, incomingFamiliarity);
  const mergedAudioProfiles = mergeAudioProfiles(localAudioProfiles, incomingAudioProfiles);

  if (typeof window.migrateLegacyGipKeys === 'function') {
    window.migrateLegacyGipKeys(mergedProgress);
  }
  if (typeof window.foldTypeKeysIntoWordCards === 'function') {
    window.foldTypeKeysIntoWordCards(mergedProgress);
  }

  // 3. 寫入本地 storage
  localStorage.setItem('hakkaBookmarks', JSON.stringify(mergedBookmarks));
  localStorage.setItem('hakkaLearningProgress', JSON.stringify(mergedProgress));
  localStorage.setItem('hakkaDailyStats', JSON.stringify(mergedStats));
  localStorage.setItem('hakkaDailyStatsByLevel', JSON.stringify(mergedStatsByLevel));
  if (!isFromManual) {
    // 基準先記做雲端个數字：本機這下 = 雲端 + 未推个增量。
    // 推上去之前若重整或關頁，下擺合併最多重算這兜增量，毋會把整份歷史當新增量再加一擺。
    localStorage.setItem('hakkaDailyStatsSynced', JSON.stringify(fixedIncoming.stats));
    localStorage.setItem('hakkaDailyStatsByLevelSynced', JSON.stringify(fixedIncoming.byLevel));
  }
  localStorage.setItem('hakkaDailyFavs', JSON.stringify(mergedFavs));
  localStorage.setItem('hakkaFamiliarity', JSON.stringify(mergedFamiliarity));
  localStorage.setItem('hakkaAudioProfiles', JSON.stringify(mergedAudioProfiles));

  // Guarden 玩法帳本（庭院 garden 等，走登記清單 js/guarden/registry.js）：只增不減个帳本，
  // 合併＝聯集／同格取大，毋會互相蓋掉；較新版本个資料會被略過、毋覆蓋；某個玩法合併失敗，毋影響其他玩法
  // 雲端還無該玩法資料：本機有就推上去
  let gardenPushNeeded = false;
  if (window.guardenGames) {
    try {
      gardenPushNeeded = window.guardenGames.mergeAll(data).pushNeeded === true;
    } catch (e) {
      console.warn('[CloudSync] Guarden 玩法資料合併失敗，已略過：', e);
    }
  }

  // 合併偏好設定
  let finalRomanizerJoiningMode = localPrefs.romanizerJoiningMode;
  if (localPrefs.romanizerJoiningMode === (syncedPrefs.romanizerJoiningMode || 'none')) {
    if (incomingPrefs.romanizerJoiningMode !== undefined && incomingPrefs.romanizerJoiningMode !== null) {
      finalRomanizerJoiningMode = incomingPrefs.romanizerJoiningMode;
    }
  }
  localStorage.setItem('romanizerJoiningMode', finalRomanizerJoiningMode);

  let finalHakfaDisplayScript = localPrefs.hakfaDisplayScript;
  if (localPrefs.hakfaDisplayScript === normalizeDisplayScript(syncedPrefs.hakfaDisplayScript)) {
    if (incomingPrefs.hakfaDisplayScript !== undefined && incomingPrefs.hakfaDisplayScript !== null) {
      finalHakfaDisplayScript = normalizeDisplayScript(incomingPrefs.hakfaDisplayScript);
    }
  }
  localStorage.setItem('hakfaDisplayScript', finalHakfaDisplayScript);
  if (
    finalHakfaDisplayScript !== localPrefs.hakfaDisplayScript &&
    typeof window.applyHakfaDisplayScript === 'function'
  ) {
    window.applyHakfaDisplayScript(finalHakfaDisplayScript);
  }

  const finalShowMeinungFill = mergeBoolPref(
    localPrefs.showMeinungFill,
    syncedPrefs.showMeinungFill,
    incomingPrefs.showMeinungFill,
  );
  localStorage.setItem('showMeinungFill', String(finalShowMeinungFill));
  if (
    finalShowMeinungFill !== localPrefs.showMeinungFill &&
    typeof window.applyMeinungFillSetting === 'function'
  ) {
    window.applyMeinungFillSetting(finalShowMeinungFill);
  }

  const finalShowLoanwordsData = mergeBoolPref(
    localPrefs.showLoanwordsData,
    syncedPrefs.showLoanwordsData,
    incomingPrefs.showLoanwordsData,
  );
  localStorage.setItem('showLoanwordsData', String(finalShowLoanwordsData));
  if (
    finalShowLoanwordsData !== localPrefs.showLoanwordsData &&
    typeof window.applyLoanwordsVisibility === 'function'
  ) {
    window.applyLoanwordsVisibility(finalShowLoanwordsData);
  }

  let finalGameLastDataVarName = localPrefs.gameLastDataVarName;
  if (localPrefs.gameLastDataVarName === (syncedPrefs.gameLastDataVarName || '')) {
    if (incomingPrefs.gameLastDataVarName) {
      finalGameLastDataVarName = incomingPrefs.gameLastDataVarName;
    }
  }
  localStorage.setItem('hakkaGameLastDataVarName', finalGameLastDataVarName);

  let finalUserName = localPrefs.userName;
  if (localPrefs.userName === (syncedPrefs.userName || '')) {
    if (incomingPrefs.userName !== undefined && incomingPrefs.userName !== null) {
      finalUserName = incomingPrefs.userName;
    }
  }
  localStorage.setItem('hakkaUserName', finalUserName);

  let finalUserLocation = localPrefs.userLocation;
  if (localPrefs.userLocation === (syncedPrefs.userLocation || '')) {
    if (incomingPrefs.userLocation !== undefined && incomingPrefs.userLocation !== null) {
      finalUserLocation = incomingPrefs.userLocation;
    }
  }
  localStorage.setItem('hakkaUserLocation', finalUserLocation);
  // 共步下來个名仔、地點馬上反映到標題（含庭院）
  if (typeof window.updateAppTitles === 'function') window.updateAppTitles();

  // 4. 推進快照（手動匯入直接推進；雲端同步則在 Smart Push 後推進）
  if (isFromManual) {
    localStorage.setItem('hakkaDailyStatsSynced', JSON.stringify(mergedStats));
    localStorage.setItem('hakkaDailyStatsByLevelSynced', JSON.stringify(mergedStatsByLevel));
    localStorage.setItem(
      'hakkaPrefsSynced',
      JSON.stringify({
        romanizerJoiningMode: finalRomanizerJoiningMode,
        hakfaDisplayScript: finalHakfaDisplayScript,
        showMeinungFill: finalShowMeinungFill,
        showLoanwordsData: finalShowLoanwordsData,
        gameLastDataVarName: finalGameLastDataVarName,
        userName: finalUserName,
        userLocation: finalUserLocation,
      })
    );
  } else {
    // 雲端 Smart Push 比對
    const bookmarksChanged =
      JSON.stringify(mergedBookmarks) !== JSON.stringify(incomingBookmarks);
    const prefsChanged =
      finalRomanizerJoiningMode !== (incomingPrefs.romanizerJoiningMode || 'none') ||
      finalHakfaDisplayScript !== normalizeDisplayScript(incomingPrefs.hakfaDisplayScript) ||
      finalShowMeinungFill !== (incomingPrefs.showMeinungFill === true) ||
      finalShowLoanwordsData !== (incomingPrefs.showLoanwordsData === true) ||
      finalGameLastDataVarName !== (incomingPrefs.gameLastDataVarName || '') ||
      finalUserName !== (incomingPrefs.userName || '') ||
      finalUserLocation !== (incomingPrefs.userLocation || '');
    const progressChanged =
      progressFingerprint(mergedProgress) !== progressFingerprint(incomingProgress);
    const statsChanged =
      JSON.stringify(mergedStats) !== JSON.stringify(incomingStats) ||
      JSON.stringify(mergedStatsByLevel) !== JSON.stringify(incomingStatsByLevel);
    const favsChanged =
      stableStringify(mergedFavs) !== stableStringify(incomingFavs);
    const familiarityChanged =
      JSON.stringify(mergedFamiliarity) !== JSON.stringify(incomingFamiliarity);
    const audioProfilesChanged =
      JSON.stringify(mergedAudioProfiles) !== JSON.stringify(incomingAudioProfiles);

    // 戰績基準：推成功由 syncToCloud 記；毋使推 = 合併結果同雲端共樣，上背記个暫時基準就著。
    let alignedWithCloud = false;
    if (options.skipPush) {
      // 衝突重試：由呼叫端（syncToCloud）自家再推，這裡毋重複推；推成功正推進基準
    } else if (bookmarksChanged || prefsChanged || progressChanged || statsChanged || favsChanged || familiarityChanged || audioProfilesChanged || gardenPushNeeded) {
      console.log('[CloudSync] 資料有變更，執行上傳 (Smart Push)');
      alignedWithCloud = await syncToCloud();
    } else {
      console.log('[CloudSync] 資料一致，跳過上傳');
      alignedWithCloud = true;
    }
    if (alignedWithCloud) snapshotAfterPush();
  }

  // 5. 觸發 UI 更新
  if (typeof window.updateProgressDropdown === 'function') {
    window.updateProgressDropdown();
  }
  if (window.DailyWord && typeof window.DailyWord.refreshUI === 'function') {
    window.DailyWord.refreshUI();
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('hakkaFavChanged'));
    window.dispatchEvent(new CustomEvent('hakkaFamiliarityChanged'));
    window.dispatchEvent(new CustomEvent('hakkaAudioProfilesChanged'));
  }

  return true;
}

// ---- 備份匯入（手動共步「讀取備份」摎「貼上內容」共用）----
// 認得三種來源：1. 新版備份／同步資料包（exportCurrentSyncData 个格式）
// 2. 舊版「資料管理」備份檔（淨有 6 个 key）3. 舊版遷移網址（?migrateData=…）
const LEGACY_BOOKMARK_KEY = 'hakkaBookmarks';
const LEGACY_SETTING_KEYS = [
  'dontShowInfoModalAgain',
  'lastSearchMode',
  'lastSearchDialect',
  'autoBookmarkMode',
  'certAdvancedRepeatCount',
];
const SAFE_SEARCH_SETTING_PATTERN = /^[\p{L}\p{N}_-]{1,32}$/u;
const BACKUP_IMPORT_MAX_BYTES = 5 * 1024 * 1024; // 備份檔／貼上內容上限 5 MB
const SYNC_PACKAGE_OBJECT_FIELDS_BASE = [
  'preferences',
  'learning_progress',
  'daily_stats',
  'daily_stats_by_level',
  'daily_favs',
  'familiarity',
  'audio_profiles',
  'garden',
];
// 欄位白名單 ＝ 基本欄位 ＋ 已登記玩法个欄位（js/guarden/registry.js），例：nation
function syncPackageObjectFields() {
  const extra = window.guardenGames ? window.guardenGames.fields() : [];
  return [...SYNC_PACKAGE_OBJECT_FIELDS_BASE, ...extra.filter((f) => !SYNC_PACKAGE_OBJECT_FIELDS_BASE.includes(f))];
}

function decodeBase64Utf8(base64) {
  try {
    const binary = atob(base64);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  } catch (_) {
    throw new Error('format');
  }
}

/**
 * 解析備份文字。回傳 { kind: 'sync' | 'legacy', data }；格式毋對丟出 Error('format')。
 * @param {string} text - JSON 文字，抑係舊版遷移網址（有 migrateData= 參數）
 */
function parseBackupText(text) {
  const raw = String(text || '').trim();
  if (!raw) throw new Error('empty');
  if (raw.length > BACKUP_IMPORT_MAX_BYTES) throw new Error('too_large');
  let jsonText = raw;
  const match = /(?:^|[?&#])migrateData=([^&#\s]+)/.exec(raw);
  if (match) {
    let encoded = match[1];
    try {
      encoded = decodeURIComponent(encoded);
    } catch (_) {
      /* 無百分比編碼就算 */
    }
    jsonText = decodeBase64Utf8(encoded);
  }
  const parsed = JSON.parse(jsonText);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw new Error('format');
  const isPlain = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
  const isSyncPackage =
    Array.isArray(parsed.bookmarks) || syncPackageObjectFields().some((key) => isPlain(parsed[key]));
  if (isSyncPackage) return { kind: 'sync', data: sanitizeSyncPackage(parsed) };
  const isLegacy = [LEGACY_BOOKMARK_KEY, ...LEGACY_SETTING_KEYS].some((key) => key in parsed);
  if (isLegacy) return { kind: 'legacy', data: parsed };
  throw new Error('format');
}

/**
 * 新版備份：摎伺服器（functions/api/sync.js）同一份欄位白名單，型別毋對就丟 Error('format')。
 * 淨留已知欄位；避免壞資料寫入本機後，變成推毋上雲端（伺服器 400）。
 */
function sanitizeSyncPackage(data) {
  const isPlain = (value) => !!value && typeof value === 'object' && !Array.isArray(value);
  const clean = {};
  if (data.bookmarks !== undefined) {
    if (!Array.isArray(data.bookmarks)) throw new Error('format');
    clean.bookmarks = data.bookmarks;
  }
  for (const key of syncPackageObjectFields()) {
    if (data[key] === undefined) continue;
    if (!isPlain(data[key])) throw new Error('format');
    clean[key] = data[key];
  }
  if (Number.isFinite(data.version)) clean.version = data.version;
  return clean;
}

/** 舊版備份 → 同步資料包（淨有書籤）。書籤做得係陣列，抑係 JSON 字串。 */
function legacyToPackage(legacy) {
  let bookmarks = legacy[LEGACY_BOOKMARK_KEY];
  if (typeof bookmarks === 'string') {
    try {
      bookmarks = JSON.parse(bookmarks);
    } catch (_) {
      bookmarks = [];
    }
  }
  return { bookmarks: Array.isArray(bookmarks) ? bookmarks : [] };
}

/** 舊版備份里肚个 5 項設定：覆蓋回本機（摎舊「資料管理」還原个行為共樣）。回傳還原个項數。 */
function applyLegacySettings(legacy) {
  if (!legacy || typeof legacy !== 'object') return 0;
  let count = 0;
  for (const key of LEGACY_SETTING_KEYS) {
    if (!Object.prototype.hasOwnProperty.call(legacy, key)) continue;
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    const value = legacy[key];
    if (value === null || value === undefined) continue;

    let cleanValue = null;
    if (key === 'dontShowInfoModalAgain' || key === 'autoBookmarkMode') {
      cleanValue = value === true || value === 'true' ? 'true' : 'false';
    } else if (key === 'certAdvancedRepeatCount') {
      const num = parseInt(value, 10);
      if (!isNaN(num) && num >= 0 && num <= 100) cleanValue = String(num);
    } else if (key === 'lastSearchMode' || key === 'lastSearchDialect') {
      // 這兩个值會被拼進 querySelector（value="…"），含引號、括號會丟例外、害頁面初始化壞去，
      // 所以淨收字母、數字、底線、連字號（中文字算字母），長度 1～32
      if (typeof value === 'string' && SAFE_SEARCH_SETTING_PATTERN.test(value.trim())) {
        cleanValue = value.trim();
      }
    } else if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      cleanValue = String(value);
    }

    if (cleanValue !== null) {
      localStorage.setItem(key, cleanValue);
      count += 1;
    }
  }
  return count;
}

/**
 * 匯入備份：新版走智慧合併；舊版書籤合併、5 項設定覆蓋。成功後若有金鑰，排程推送到雲端。
 * @returns {Promise<{kind: string, settings: number}>}
 */
async function importBackupText(text) {
  const parsed = parseBackupText(text);
  let settings = 0;
  if (parsed.kind === 'sync') {
    await applyIncomingSyncData(parsed.data, true);
  } else {
    await applyIncomingSyncData(legacyToPackage(parsed.data), true);
    settings = applyLegacySettings(parsed.data);
  }
  if (typeof triggerCloudSync === 'function') triggerCloudSync();
  return { kind: parsed.kind, settings };
}

/**
 * 匯出本機所有同步資料包（格式與 syncToCloud payload 100% 完全共樣）
 */
function exportCurrentSyncData() {
  const bookmarks = JSON.parse(
    localStorage.getItem('hakkaBookmarks') || '[]',
  );
  const preferences = {
    romanizerJoiningMode:
      localStorage.getItem('romanizerJoiningMode') || 'none',
    hakfaDisplayScript: normalizeDisplayScript(
      localStorage.getItem('hakfaDisplayScript'),
    ),
    showMeinungFill: localStorage.getItem('showMeinungFill') === 'true',
    showLoanwordsData: localStorage.getItem('showLoanwordsData') === 'true',
    gameLastDataVarName:
      localStorage.getItem('hakkaGameLastDataVarName') || '',
    userName: localStorage.getItem('hakkaUserName') || '',
    userLocation: localStorage.getItem('hakkaUserLocation') || '',
  };
  const learningProgress = JSON.parse(
    localStorage.getItem('hakkaLearningProgress') || '{}'
  );
  const dailyStats = JSON.parse(
    localStorage.getItem('hakkaDailyStats') || '{}'
  );
  const dailyStatsByLevel = JSON.parse(
    localStorage.getItem('hakkaDailyStatsByLevel') || '{}'
  );
  const dailyFavs = JSON.parse(
    localStorage.getItem('hakkaDailyFavs') || '{"items":[],"tomb":{}}'
  );
  const familiarity = JSON.parse(
    localStorage.getItem('hakkaFamiliarity') || '{}'
  );
  const audioProfiles = JSON.parse(
    localStorage.getItem('hakkaAudioProfiles') || '{}'
  );
  // Guarden 玩法帳本（庭院 garden 等，走登記清單）；模組無載入、抑係資料來自較新版本（毋碰）就毋放，伺服器會保留雲端原本个
  const gameExports = window.guardenGames ? window.guardenGames.exportAll() : {};

  return {
    version: 1,
    exportedAt: new Date().toISOString(),
    bookmarks,
    preferences,
    learning_progress: learningProgress,
    daily_stats: dailyStats,
    daily_stats_by_level: dailyStatsByLevel,
    daily_favs: dailyFavs,
    familiarity,
    audio_profiles: audioProfiles,
    ...gameExports,
  };
}

/**
 * 合併本地與雲端書籤
 * 比照 saveBookmark 的邏輯：
 * 1. 同表格同類別：保留 timestamp 較新的
 * 2. 同表格不同類別：只保留 timestamp 最新的那個類別
 * 3. 依 timestamp 排序，保留最新的 BOOKMARK_LIMIT 筆
 */
/**
 * 布林偏好（LWW，如美濃腔 showMeinungFill）个合併：
 * 本地相對「已同步基準快照」無變 → 套用雲端值（雲端有值正套）；本地有變 → 保留本地，留給 Smart Push 推上去。
 * 值可能係 boolean 抑係 'true'／'false' 字串；未設定視為 false。
 */
function mergeBoolPref(local, synced, cloud) {
  const toBool = (v) => v === true || v === 'true';
  if (toBool(local) === toBool(synced) && cloud !== undefined && cloud !== null) {
    return toBool(cloud);
  }
  return toBool(local);
}

function mergeBookmarks(localBookmarks, cloudBookmarks) {
  // 輸入驗證：確保參數是陣列
  const local = Array.isArray(localBookmarks) ? localBookmarks : [];
  const cloud = Array.isArray(cloudBookmarks) ? cloudBookmarks : [];

  // 合併所有書籤
  const allBookmarks = [...cloud, ...local];

  // 用 tableName + filter 為 key，確保同一腔級同一模式只保留最新一筆進度
  const bookmarkMap = new Map();

  allBookmarks.forEach((bm) => {
    const key = `${bm.tableName}||${bm.filter || 'all'}`;
    const existing = bookmarkMap.get(key);

    if (!existing) {
      bookmarkMap.set(key, bm);
    } else {
      // 比較 timestamp，保留較新的
      const currentTime = bm.timestamp || 0;
      const existingTime = existing.timestamp || 0;
      if (currentTime > existingTime) {
        bookmarkMap.set(key, bm);
      }
    }
  });

  // 轉回陣列並依 timestamp 排序
  let merged = Array.from(bookmarkMap.values());
  merged.sort((a, b) => (b.timestamp || 0) - (a.timestamp || 0));

  // 限制數量
  if (merged.length > BOOKMARK_LIMIT) {
    merged = merged.slice(0, BOOKMARK_LIMIT);
  }

  return merged;
}

/**
 * 合併學習進度 (Phase 3: 逐詞單調合併)
 * 留「學得更深」的那筆，確保任何一邊的進步都不回退
 */
function mergeProgress(localObj, cloudObj) {
  const local = (localObj && typeof localObj === 'object') ? localObj : {};
  const cloud = (cloudObj && typeof cloudObj === 'object') ? cloudObj : {};
  
  const merged = { ...local };
  
  for (const key in cloud) {
    if (!cloud.hasOwnProperty(key)) continue;
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;

    const cloudItem = cloud[key];
    const localItem = local[key];

    // 防呆：只處理合法的陣列格式。雲端/本地可能殘留舊格式（物件）或空值，
    // 直接展開會丟 "is not iterable"。非陣列時：本地非法就用雲端、雲端也非法就跳過。
    const cloudOk = Array.isArray(cloudItem);
    const localOk = Array.isArray(localItem);

    if (!localOk) {
      if (cloudOk) merged[key] = [...cloudItem];
      // 兩邊都非陣列 → 無法合併，保持 merged 現況（可能是本地的非法值，交由後續清理）
      continue;
    }
    if (!cloudOk) {
      // 雲端非法、本地合法 → 保留本地
      merged[key] = [...localItem];
      continue;
    }

    // [ef, interval, reps, due, firstSeenDay]
    const cReps = cloudItem[2] || 0;
    const lReps = localItem[2] || 0;
    const cDue = cloudItem[3] || 0;
    const lDue = localItem[3] || 0;

    let preferCloud = false;
    if (cReps > lReps) {
      preferCloud = true;
    } else if (cReps === lReps && cDue > lDue) {
      preferCloud = true;
    }

    // 一律複製勝出那筆，避免下面改 firstSeenDay 時就地 mutate 到 local/cloud 原陣列
    merged[key] = preferCloud ? [...cloudItem] : [...localItem];

    // firstSeenDay 取早 (小)
    const cSeen = cloudItem[4];
    const lSeen = localItem[4];
    const mSeen = merged[key][4];

    let earliestSeen = mSeen;
    if (cSeen !== undefined && lSeen !== undefined) {
      earliestSeen = Math.min(cSeen, lSeen);
    } else if (cSeen !== undefined) {
      earliestSeen = cSeen;
    } else if (lSeen !== undefined) {
      earliestSeen = lSeen;
    }

    if (earliestSeen !== undefined) {
      merged[key][4] = earliestSeen;
    }

    // arr[7]（音節卡載體字集合）取字元聯集
    const cChars = typeof cloudItem[7] === 'string' ? cloudItem[7] : '';
    const lChars = typeof localItem[7] === 'string' ? localItem[7] : '';
    if (cChars || lChars) {
      merged[key][7] = Array.from(new Set([...lChars, ...cChars])).join('');
    }
  }

  return merged;
}

/**
 * 合併每日答題統計（逐項「相加」，累計量型）。
 *
 * ⚠️ 相加非冪等：直接 local+cloud，push 後 local=cloud=和，下次同步又相加 → 重複膨脹。
 * 解法用「已同步基準快照」syncedSnapshot：只把「本地相對上次同步的新增量(delta)」加到雲端。
 *   delta = local - synced（逐日逐格，僅取正值）
 *   merged = cloud + delta
 * 合併後呼叫端須把 syncedSnapshot 更新成 merged（代表這份已與雲端對齊）。
 *
 * @param {Object} localObj  本地 hakkaDailyStats  { 'YYYY-MM-DD': number[] }
 * @param {Object} cloudObj  雲端 daily_stats
 * @param {Object} syncedObj 上次同步後的基準快照 hakkaDailyStatsSynced
 * @returns {Object} 合併後的統計
 */
function mergeDailyStats(localObj, cloudObj, syncedObj) {
  const local = (localObj && typeof localObj === 'object') ? localObj : {};
  const cloud = (cloudObj && typeof cloudObj === 'object') ? cloudObj : {};
  const synced = (syncedObj && typeof syncedObj === 'object') ? syncedObj : {};

  // 先以雲端為底複製（含只有雲端有的日期）
  const merged = {};
  for (const day in cloud) {
    if (Array.isArray(cloud[day])) merged[day] = [...cloud[day]];
  }

  // 逐日把本地的「新增量」加上去
  for (const day in local) {
    const lArr = Array.isArray(local[day]) ? local[day] : [];
    const sArr = Array.isArray(synced[day]) ? synced[day] : [];
    const mArr = Array.isArray(merged[day]) ? merged[day] : [];
    const len = Math.max(lArr.length, sArr.length, mArr.length);
    const out = [];
    for (let i = 0; i < len; i++) {
      const delta = Math.max(0, (lArr[i] || 0) - (sArr[i] || 0)); // 只加正向新增，防基準比本地大時倒扣
      out[i] = (mArr[i] || 0) + delta;
    }
    merged[day] = out;
  }

  return merged;
}

// ---- 戰績加倍一次性修正（2026-12）----
// 舊同步有漏洞：本機戰績先寫成合併結果，基準快照（hakkaDailyStatsSynced）等推上去正記。
// 新網址頭擺同步時若在這中間重整或關頁，本機已經同雲端共樣、基準卻還係空个，
// 下擺合併就把整份歷史當新增量再加一擺 → 該時以前个日仔，所有數字一齊 ×2。
// 實際資料：每擺都係「該時以前个日仔」一齊翻倍，最後一擺在 2026-10-17 以前，所以淨修這以前个日仔。
const STATS_DOUBLING_CUTOFF = '2026-10-17';
const STATS_DOUBLING_MAX_POWER = 6; // 最多除 2^6，防意外
const STATS_DOUBLING_MIN_DAYS = 5;
const STATS_REPAIR_BACKUP_SUFFIX = 'Backup20261214';

/** 陣列裡所有非零整數共同个 2 次方因數（指數）。全零回 -1（看毋出），有非整數回 0。 */
function powerOfTwoExponent(arr) {
  if (!Array.isArray(arr)) return 0;
  let exp = STATS_DOUBLING_MAX_POWER;
  let sawNonZero = false;
  for (const v of arr) {
    if (v === 0 || v === null || v === undefined) continue;
    if (typeof v !== 'number' || !Number.isInteger(v) || v < 0) return 0;
    sawNonZero = true;
    let e = 0;
    let n = v;
    while (e < exp && n % 2 === 0) { n /= 2; e++; }
    exp = Math.min(exp, e);
    if (exp === 0) return 0;
  }
  return sawNonZero ? exp : -1;
}

/**
 * 看每日戰績有無「加倍」个特徵，有就回 { 日期: 除幾擺 2 }，無就回 null。
 * 特徵：截止日以前至少 5 日有紀錄，而且一半以上个日仔所有數字攏係 4 个倍數
 * （或八成以上係 2 个倍數）。正常資料一日有十過个數字，碰啱攏係雙數个機會低到可以毋計。
 */
function detectStatsDoubling(stats, cutoff = STATS_DOUBLING_CUTOFF) {
  if (!stats || typeof stats !== 'object') return null;
  const exps = {};
  let days = 0, atLeast1 = 0, atLeast2 = 0;
  for (const day of Object.keys(stats)) {
    if (!(day < cutoff) || !Array.isArray(stats[day])) continue;
    const e = powerOfTwoExponent(stats[day]);
    if (e < 0) continue;
    days++;
    if (e >= 1) atLeast1++;
    if (e >= 2) atLeast2++;
    if (e > 0) exps[day] = e;
  }
  if (days < STATS_DOUBLING_MIN_DAYS) return null;
  if (!(atLeast2 / days >= 0.5 || atLeast1 / days >= 0.8)) return null;
  return Object.keys(exps).length ? exps : null;
}

function divideByPowerOfTwo(arr, exp) {
  if (!Array.isArray(arr)) return arr;
  const own = powerOfTwoExponent(arr);
  const use = own < 0 ? exp : Math.min(exp, own); // 除毋盡个就少除，數字永遠係整數
  if (use <= 0) return [...arr];
  const d = 2 ** use;
  return arr.map((v) => (typeof v === 'number' ? v / d : v));
}

/**
 * 依 detectStatsDoubling 算出來个倍數，把每日戰績摎各腔級戰績除轉來。純函式，毋改原物件。
 * @returns {{stats: Object, byLevel: Object}}
 */
function repairDoubledStats(stats, byLevel, exps) {
  const outStats = {};
  for (const day of Object.keys(stats || {})) {
    outStats[day] = exps && exps[day] ? divideByPowerOfTwo(stats[day], exps[day]) : stats[day];
  }
  const outByLevel = {};
  for (const day of Object.keys(byLevel || {})) {
    const dayObj = byLevel[day];
    if (!exps || !exps[day] || !dayObj || typeof dayObj !== 'object') { outByLevel[day] = dayObj; continue; }
    outByLevel[day] = {};
    for (const level of Object.keys(dayObj)) {
      outByLevel[day][level] = divideByPowerOfTwo(dayObj[level], exps[day]);
    }
  }
  return { stats: outStats, byLevel: outByLevel };
}

/** 雲端／匯入个戰績：有加倍就除轉來（原本个先存一份備份），無就原樣回。 */
function repairIncomingDoubledStats(stats, byLevel) {
  const exps = detectStatsDoubling(stats);
  if (!exps) return { stats: stats || {}, byLevel: byLevel || {} };
  try {
    const key = 'hakkaDailyStatsCloud' + STATS_REPAIR_BACKUP_SUFFIX;
    if (typeof localStorage !== 'undefined' && localStorage.getItem(key) === null) {
      localStorage.setItem(key, JSON.stringify({ daily_stats: stats, daily_stats_by_level: byLevel || {} }));
    }
  } catch (e) { /* 備份失敗（容量）毋擋修正 */ }
  console.log('[CloudSync] 雲端戰績有加倍，除轉來再合併');
  return repairDoubledStats(stats, byLevel || {}, exps);
}

/**
 * 本機戰績（連同已同步基準）有加倍就除轉來；改以前先存備份。網頁載入時跑一擺，
 * 有修就回 true。修過以後特徵無了，再跑也毋會再除。
 */
function repairStoredDoubledStats() {
  if (typeof localStorage === 'undefined') return false;
  try {
    const read = (k) => JSON.parse(localStorage.getItem(k) || '{}');
    const stats = read('hakkaDailyStats');
    const exps = detectStatsDoubling(stats);
    if (!exps) return false;
    const byLevel = read('hakkaDailyStatsByLevel');
    if (localStorage.getItem('hakkaDailyStats' + STATS_REPAIR_BACKUP_SUFFIX) === null) {
      localStorage.setItem('hakkaDailyStats' + STATS_REPAIR_BACKUP_SUFFIX, JSON.stringify(stats));
      localStorage.setItem('hakkaDailyStatsByLevel' + STATS_REPAIR_BACKUP_SUFFIX, JSON.stringify(byLevel));
    }
    const fixed = repairDoubledStats(stats, byLevel, exps);
    const fixedSynced = repairDoubledStats(read('hakkaDailyStatsSynced'), read('hakkaDailyStatsByLevelSynced'), exps);
    localStorage.setItem('hakkaDailyStats', JSON.stringify(fixed.stats));
    localStorage.setItem('hakkaDailyStatsByLevel', JSON.stringify(fixed.byLevel));
    localStorage.setItem('hakkaDailyStatsSynced', JSON.stringify(fixedSynced.stats));
    localStorage.setItem('hakkaDailyStatsByLevelSynced', JSON.stringify(fixedSynced.byLevel));
    console.log('[CloudSync] 本機戰績有加倍，已除轉來（原本个存在 hakkaDailyStats' + STATS_REPAIR_BACKUP_SUFFIX + '）');
    return true;
  } catch (e) {
    console.warn('[CloudSync] 戰績加倍修正失敗:', e);
    return false;
  }
}

/**
 * 合併每日各腔級統計（巢狀逐項「相加」，累計量型）。
 *
 * @param {Object} localObj  本地 hakkaDailyStatsByLevel
 * @param {Object} cloudObj  雲端 daily_stats_by_level
 * @param {Object} syncedObj 上次同步後的基準快照 hakkaDailyStatsByLevelSynced
 * @returns {Object} 合併後的統計
 */
function mergeDailyStatsByLevel(localObj, cloudObj, syncedObj) {
  const local = (localObj && typeof localObj === 'object') ? localObj : {};
  const cloud = (cloudObj && typeof cloudObj === 'object') ? cloudObj : {};
  const synced = (syncedObj && typeof syncedObj === 'object') ? syncedObj : {};

  const merged = {};
  for (const day in cloud) {
    if (cloud[day] && typeof cloud[day] === 'object') {
      merged[day] = {};
      for (const level in cloud[day]) {
        if (Array.isArray(cloud[day][level])) {
          merged[day][level] = [...cloud[day][level]];
        }
      }
    }
  }

  for (const day in local) {
    if (!local[day] || typeof local[day] !== 'object') continue;
    
    merged[day] = merged[day] || {};
    const syncedDay = (synced[day] && typeof synced[day] === 'object') ? synced[day] : {};
    
    for (const level in local[day]) {
      const lArr = Array.isArray(local[day][level]) ? local[day][level] : [];
      const sArr = Array.isArray(syncedDay[level]) ? syncedDay[level] : [];
      const mArr = Array.isArray(merged[day][level]) ? merged[day][level] : [];
      
      const len = Math.max(lArr.length, sArr.length, mArr.length);
      const out = [];
      for (let i = 0; i < len; i++) {
        const delta = Math.max(0, (lArr[i] || 0) - (sArr[i] || 0));
        out[i] = (mArr[i] || 0) + delta;
      }
      merged[day][level] = out;
    }
  }

  return merged;
}

/**
 * 收藏 id 正規化（20261203）：教典收藏統一做「g＋腔字＋流水號:詞目」，例 `g四10927:淚淒淒`，
 * 摎學習進度鍵名（`g四10927|m`）共樣規格。舊格式 `g教典四gip-10927:…`（遊戲產个）、
 * `g四gip-10927:…`（日日一詞產个）一律轉過來；認證（c 頭）毋變。冪等，重複做無影響。
 */
function normalizeDailyFavKey(k) {
  if (typeof k !== 'string' || k.charAt(0) !== 'g') return k;
  const i = k.indexOf(':');
  const id = i === -1 ? k : k.slice(0, i);
  const rest = i === -1 ? '' : k.slice(i);
  return 'g' + id.slice(1).replace(/^教典/, '').replace(/gip-/, '') + rest;
}
// { key: 時間 } 个鍵全部正規化；撞著共樣个鍵，時間取較新
function normalizeDailyFavMap(m) {
  const out = {};
  for (const [k, ts] of Object.entries(m || {})) {
    const nk = normalizeDailyFavKey(k);
    if (!out[nk] || ts > out[nk]) out[nk] = ts;
  }
  return out;
}

/**
 * 每日一詞收藏合併：逐項單調（聯集）＋ tombstone
 * items 與 tomb 皆存儲 { key: timestamp }，以最新時間為準。
 */
function mergeDailyFavs(localObj, cloudObj) {
  const local = (localObj && typeof localObj === 'object') ? localObj : { items: {}, tomb: {} };
  const cloud = (cloudObj && typeof cloudObj === 'object') ? cloudObj : { items: {}, tomb: {} };

  // 1. 舊版陣列結構升級 (Migration)
  const normalizeItems = (items) => {
    if (Array.isArray(items)) {
      const obj = {};
      const now = Date.now();
      items.forEach(key => { obj[key] = now; });
      return obj;
    }
    return items || {};
  };

  // 教典收藏 id 舊格式先轉成新格式（normalizeDailyFavKey），兩邊格式無共樣也合併得著
  const localItems = normalizeDailyFavMap(normalizeItems(local.items));
  const cloudItems = normalizeDailyFavMap(normalizeItems(cloud.items));

  // 2. 合併 tomb (取兩邊最新時間戳)
  const mergedTomb = normalizeDailyFavMap(local.tomb);
  for (const [key, ts] of Object.entries(normalizeDailyFavMap(cloud.tomb))) {
    if (!mergedTomb[key] || ts > mergedTomb[key]) {
      mergedTomb[key] = ts;
    }
  }

  // 3. 合併 items (取兩邊最新時間戳)
  const mergedItems = { ...localItems };
  for (const [key, ts] of Object.entries(cloudItems)) {
    if (!mergedItems[key] || ts > mergedItems[key]) {
      mergedItems[key] = ts;
    }
  }

  // 4. Tombstone 與 Items 競合判定
  // 若項目存在於 tomb 中，且 tomb 時間較新，則將該 item 刪除；
  // 若 item 的加入時間較新 (代表取消收藏後又重加)，則保留 item，並從 tomb 中移除。
  for (const key of Object.keys(mergedTomb)) {
    if (mergedItems[key] && mergedTomb[key] > mergedItems[key]) {
      delete mergedItems[key];
    } else if (mergedItems[key]) {
      delete mergedTomb[key];
    }
  }

  // 5. 跨腔重複收藏清理 (Deduplication by word/entry)
  const dedupedItems = {};
  const seenKeys = new Set();
  const sortedItemKeys = Object.keys(mergedItems).sort((a, b) => (mergedItems[b] || 0) - (mergedItems[a] || 0));
  for (const k of sortedItemKeys) {
    const isGip = k.charAt(0) === 'g';
    const colonIdx = k.indexOf(':');
    const word = colonIdx !== -1 ? k.substring(colonIdx + 1) : k;
    let dedupKey;
    if (isGip) {
      dedupKey = `g:${word}`;
    } else {
      const idPart = k.substring(0, colonIdx);
      const m = idPart.match(/^c.(.*?)([0-9].*)$/);
      dedupKey = m ? `c:${m[1]}|${m[2]}` : `c:${word}`;
    }
    if (seenKeys.has(dedupKey)) {
      mergedTomb[k] = Date.now();
    } else {
      seenKeys.add(dedupKey);
      dedupedItems[k] = mergedItems[k];
    }
  }

  return {
    items: dedupedItems,
    tomb: mergedTomb
  };
}

/**
 * 熟悉度標記合併：LWW per-key（後蓋前，取 timestamp 較新者）
 * 結構：{ [itemKey]: [grade, updated_at] }
 */
function mergeFamiliarity(localObj, cloudObj) {
  const local = (localObj && typeof localObj === 'object') ? localObj : {};
  const cloud = (cloudObj && typeof cloudObj === 'object') ? cloudObj : {};

  const merged = { ...cloud };
  for (const key in local) {
    if (!Object.prototype.hasOwnProperty.call(local, key)) continue;
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    const localEntry = local[key];
    const cloudEntry = cloud[key];
    const localTs = Array.isArray(localEntry) ? localEntry[1] : 0;
    const cloudTs = Array.isArray(cloudEntry) ? cloudEntry[1] : 0;
    if (!cloudEntry || localTs >= cloudTs) {
      merged[key] = localEntry;
    }
  }
  return merged;
}

/**
 * 腔級播放設定（hakkaAudioProfiles）个合併：逐 key LWW。
 * 格式 { '四基': [速度, 擺數, 時間戳ms, 刪除旗標(1=已刪)] }；已刪除用 tombstone 保留，才毋會被別台復活。
 * 時間戳較新者勝；一樣就保留本地。
 */
function mergeAudioProfiles(localObj, cloudObj) {
  const local = (localObj && typeof localObj === 'object') ? localObj : {};
  const cloud = (cloudObj && typeof cloudObj === 'object') ? cloudObj : {};

  const merged = {};
  for (const key in cloud) {
    if (!Object.prototype.hasOwnProperty.call(cloud, key)) continue;
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    if (Array.isArray(cloud[key])) merged[key] = cloud[key];
  }
  for (const key in local) {
    if (!Object.prototype.hasOwnProperty.call(local, key)) continue;
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue;
    const localEntry = local[key];
    if (!Array.isArray(localEntry)) continue;
    const cloudEntry = merged[key];
    if (!cloudEntry || (Number(localEntry[2]) || 0) >= (Number(cloudEntry[2]) || 0)) {
      merged[key] = localEntry;
    }
  }
  return merged;
}

/**
 * 更新同步 UI（登入/登出按鈕狀態）
 */
function updateSyncUI(isLoggedIn, user) {
  const cloudSyncBtn = document.getElementById('cloudSyncBtn');
  const cloudSyncUserBtn = document.getElementById('cloudSyncUserBtn');
  const cloudSyncLogoutBtn = document.getElementById('cloudSyncLogoutBtn');

  if (!cloudSyncBtn) return;

  if (isLoggedIn && user) {
    cloudSyncBtn.innerHTML = '<i class="fas fa-cloud-check"></i>';
    cloudSyncBtn.title = '已登入雲端同步';
    cloudSyncBtn.classList.add('logged-in');

    if (cloudSyncBtn.style.display !== 'none') {
      if (cloudSyncUserBtn) {
        const displayName =
          user.user_metadata?.full_name || user.email || '使用者';
        cloudSyncUserBtn.dataset.tooltip = displayName;
        cloudSyncUserBtn.style.display = 'inline-block';
      }
      if (cloudSyncLogoutBtn) {
        cloudSyncLogoutBtn.style.display = 'inline-block';
      }
    }
  } else {
    cloudSyncBtn.innerHTML = '<i class="fas fa-cloud"></i>';
    cloudSyncBtn.title = '雲端同步（Google 登入）';
    cloudSyncBtn.classList.remove('logged-in');

    if (cloudSyncUserBtn) {
      cloudSyncUserBtn.style.display = 'none';
    }
    if (cloudSyncLogoutBtn) {
      cloudSyncLogoutBtn.style.display = 'none';
    }
  }
}

/**
 * 顯示同步錯誤通知（短暫顯示後自動消失）
 * 使用 dataset 存儲原始 title，避免快速觸發時的 race condition
 */
function showSyncError(message) {
  const button = document.getElementById('manualSyncBtn');
  if (!button) return;

  if (button.dataset.errorTimeoutId) clearTimeout(Number(button.dataset.errorTimeoutId));
  button.title = message;

  // 3 秒後恢復提示文字：改成重新算（金鑰狀態可能已經變），毋係還原舊个
  button.dataset.errorTimeoutId = setTimeout(() => {
    delete button.dataset.errorTimeoutId;
    refreshSyncIndicator();
  }, 3000);
}

/** 手動共步鈕个提示文字：有同步金鑰就講「雲端同步已開啟」。 */
function refreshSyncIndicator() {
  const button = document.getElementById('manualSyncBtn');
  if (!button || button.dataset.errorTimeoutId) return;
  button.title = hasSyncKey() ? '共步與備份（雲端同步已開啟）' : '共步與備份（跨裝置無痛轉移）';
}

/** 狀態動畫要標記个按鈕：手動共步鈕（看得著）摎舊个雲端鈕（隱藏）。 */
function syncStatusButtons() {
  return ['manualSyncBtn', 'cloudSyncBtn'].map((id) => document.getElementById(id)).filter(Boolean);
}

/**
 * 更新同步狀態提示
 */
function updateSyncStatusUI(status) {
  // 狀態動畫畫在手動共步鈕（#manualSyncBtn，看得著）；舊个雲端鈕（#cloudSyncBtn，Supabase 登入用，目前隱藏）一齊標記
  const buttons = syncStatusButtons();
  if (!buttons.length) return;
  const mark = (add, ...names) => buttons.forEach((b) => (add ? b.classList.add(...names) : b.classList.remove(...names)));

  mark(false, 'syncing', 'sync-success', 'sync-error', 'sync-restricted');

  switch (status) {
    case 'syncing':
      mark(true, 'syncing');
      break;
    case 'success':
      mark(true, 'sync-success');
      setTimeout(() => mark(false, 'sync-success'), 2000);
      break;
    case 'error':
      mark(true, 'sync-error');
      setTimeout(() => mark(false, 'sync-error'), 3000);
      break;
    case 'restricted':
      cloudSyncState.isRestricted = true;
      mark(true, 'sync-restricted');
      buttons.forEach((b) => (b.title = '雲端自動共步受限，點擊開啟手動共步'));
      break;
  }
}

/**
 * 觸發書籤變更後的雲端同步（防抖）
 * 使用較長的 debounce 時間以減少 API 呼叫次數
 * 改為呼叫 syncFromCloud (Pull-Merge-Push) 以確保資料安全
 */
let syncDebounceTimer = null;
let hasPendingSync = false;

function triggerCloudSync(options) {
  if (!hasSyncKey()) return;

  const immediate = !!(options && options.immediate);
  hasPendingSync = true;

  if (syncDebounceTimer) {
    clearTimeout(syncDebounceTimer);
    syncDebounceTimer = null;
  }

  if (immediate) {
    if (!cloudSyncState.isSyncing) {
      syncFromCloud();
    }
    return;
  }

  syncDebounceTimer = setTimeout(() => {
    // 改為呼叫 syncFromCloud，確保先拉取最新資料再合併上傳
    // 避免直接覆蓋雲端可能存在的更新
    syncFromCloud();
  }, SYNC_DEBOUNCE_MS); // 使用常數
}

// 明確掛上 window，供跨檔呼叫（game-progress.js 寫進度後會呼叫 window.triggerCloudSync）。
// 不倚賴「頂層 function 宣告自動成為 window 屬性」的隱式行為，避免載入環境改變時靜默失效。
window.triggerCloudSync = triggerCloudSync;

/**
 * 頁面離開與恢復時的同步機制（事件驅動）
 * 1. 頁面隱藏/離開時：若有尚未防抖推送的資料，立即拉取合併並保存
 * 2. 頁面恢復顯示時：若距離上次同步大於 5 分鐘，自動執行雲端拉取
 */
function setupPageUnloadSync() {
  const flushOnLeave = async () => {
    if (hasPendingSync) {
      if (syncDebounceTimer) {
        clearTimeout(syncDebounceTimer);
        syncDebounceTimer = null;
      }
      await syncFromCloud();
    }
  };

  document.addEventListener('visibilitychange', async () => {
    if (document.visibilityState === 'hidden') {
      await flushOnLeave();
    } else if (document.visibilityState === 'visible') {
      if (hasSyncKey()) {
        const now = Date.now();
        const lastTime = cloudSyncState.lastSyncTime ? cloudSyncState.lastSyncTime.getTime() : 0;
        if (now - lastTime > 5 * 60 * 1000) {
          console.log('[CloudSync] 頁面切回且距上次同步大於 5 分鐘，自動執行拉取');
          await syncFromCloud();
        }
      }
    }
  });

  if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
    window.addEventListener('pagehide', flushOnLeave);
  }
}

/**
 * 壓縮同步資料至 URL-safe Base64 字串
 * 優先使用瀏覽器原生 CompressionStream('deflate-raw')
 */
async function compressSyncDataToUrl(dataObj) {
  const jsonStr = JSON.stringify(dataObj);
  if (typeof CompressionStream !== 'undefined' && typeof Blob !== 'undefined' && typeof Response !== 'undefined') {
    try {
      const stream = new Blob([jsonStr]).stream();
      const compressedStream = stream.pipeThrough(new CompressionStream('deflate-raw'));
      const buffer = await new Response(compressedStream).arrayBuffer();
      let binary = '';
      const bytes = new Uint8Array(buffer);
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i]);
      }
      return btoa(binary)
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
    } catch (e) {
      console.warn('[CloudSync] CompressionStream 失敗，降級為 encodeURIComponent', e);
    }
  }
  return encodeURIComponent(jsonStr);
}

/**
 * 從 URL-safe Base64 字串解壓還原同步資料
 */
async function decompressSyncDataFromUrl(base64UrlStr) {
  if (!base64UrlStr) return null;
  if (base64UrlStr.startsWith('%7B') || base64UrlStr.startsWith('{')) {
    return JSON.parse(decodeURIComponent(base64UrlStr));
  }

  if (typeof DecompressionStream !== 'undefined' && typeof Blob !== 'undefined' && typeof Response !== 'undefined') {
    try {
      let base64 = base64UrlStr.replace(/-/g, '+').replace(/_/g, '/');
      while (base64.length % 4) base64 += '=';
      const binary = atob(base64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const stream = new Blob([bytes]).stream();
      const decompressedStream = stream.pipeThrough(new DecompressionStream('deflate-raw'));
      const jsonStr = await new Response(decompressedStream).text();
      return JSON.parse(jsonStr);
    } catch (e) {
      console.error('[CloudSync] 解壓縮失敗:', e);
      throw e;
    }
  }
  return JSON.parse(decodeURIComponent(base64UrlStr));
}

/**
 * 檢查網址 hash 是否帶有手動同步資料 (#sync=...)
 */
async function checkUrlSyncPayload() {
  if (typeof window === 'undefined' || !window.location || !window.location.hash) return;
  const hash = window.location.hash;
  const match = hash.match(/[#&]sync=([^&]+)/);
  if (!match) return;

  const rawPayload = match[1];
  try {
    const data = await decompressSyncDataFromUrl(rawPayload);
    if (!data) return;

    const confirmMsg =
      '📥 偵測著手動共步資料（包含書籤、偏好摎學習進度），敢愛匯入這隻裝置並進行智慧合併？';
    if (confirm(confirmMsg)) {
      await applyIncomingSyncData(data, true);
      alert('✅ 手動共步成功！資料已完整合併至本機。');
    }
    // 清除 hash 中的 sync 參數
    const cleanUrl = window.location.href.replace(/[#&]sync=[^&]+/, '');
    history.replaceState(null, '', cleanUrl.endsWith('#') ? cleanUrl.slice(0, -1) : cleanUrl);
  } catch (err) {
    console.error('[CloudSync] 處理網址手動同步失敗:', err);
    alert('手動共步失敗：網址資料可能不完整或損壞。');
  }
}

/**
 * 顯示雲端自動同步受限提示文案
 */
function showSyncRestrictedNotice() {
  const noticeId = 'cloudSyncRestrictedBanner';
  let banner = document.getElementById(noticeId);
  if (!banner) {
    banner = document.createElement('div');
    banner.id = noticeId;
    banner.style.cssText =
      'background: #fff3cd; color: #856404; border-bottom: 1px solid #ffeeba; padding: 10px 16px; font-size: 14px; line-height: 1.5; text-align: center; position: sticky; top: 0; z-index: 10001; box-shadow: 0 2px 6px rgba(0,0,0,0.08);';
    document.body.prepend(banner);
  }
  banner.innerHTML =
    '⚠️ 失禮！因為後台搣毋著，雲端自動共步功能超過免費額，可能愛到 11/24 正恢復。這段時間還係做得用手動共步（<a href="#manual-sync" id="bannerManualSyncLink" style="color: #533f03; font-weight: bold; text-decoration: underline; cursor: pointer;"><i class="fas fa-arrows-rotate"></i> 請點這位</a>）';

  const link = document.getElementById('bannerManualSyncLink');
  if (link) {
    link.onclick = (e) => {
      e.preventDefault();
      showManualSyncModal();
    };
  }
}

/**
 * 顯示手動同步對話框（Modal）
 */
function cloudKeyEls() {
  const ids = ['Off', 'On', 'Input', 'Display', 'Status', 'EnableBtn', 'JoinBtn', 'ToggleBtn', 'CopyBtn', 'SyncNowBtn', 'DisableBtn', 'DeleteBtn'];
  const els = {};
  ids.forEach((id) => {
    els[id] = document.getElementById('cloudKey' + id);
  });
  return els;
}

function setCloudKeyStatus(text, isError) {
  const { Status } = cloudKeyEls();
  if (!Status) return;
  Status.textContent = text || '';
  Status.style.color = isError ? '#b71c1c' : 'inherit';
}

/** 依目前有無金鑰，切換「開啟」摎「已開啟」兩個畫面。 */
function renderCloudKeyUI() {
  const els = cloudKeyEls();
  if (!els.Off || !els.On) return;
  const key = getSyncKey();
  els.Off.hidden = !!key;
  els.On.hidden = !key;
  if (els.Display) {
    els.Display.value = key ? formatSyncKey(key) : '';
    els.Display.type = 'password';
  }
  if (els.ToggleBtn) els.ToggleBtn.textContent = '顯示金鑰';
  // 有使用者名仔就顯示「你（<名>）个金鑰」
  const owner = document.getElementById('cloudKeyOwner');
  if (owner) {
    const name = (localStorage.getItem('hakkaUserName') || '').trim();
    owner.textContent = name ? `（${name}）` : '';
  }
  setCloudKeyStatus('');
}

function bindCloudKeyUI() {
  const els = cloudKeyEls();
  if (!els.EnableBtn) return;

  // welcomeByName＝true：共步成功、而且（雲端拉下來／本機）有使用者名仔，就改用名仔歡迎
  const runSync = async (doneText, welcomeByName) => {
    setCloudKeyStatus('共步中…');
    await syncFromCloud();
    const failed = document.getElementById('manualSyncBtn')?.classList.contains('sync-error');
    const name = (localStorage.getItem('hakkaUserName') || '').trim();
    const text = !failed && welcomeByName && name
      ? `既經共步「${name}」个設定同進度。歡迎轉來！`
      : doneText;
    setCloudKeyStatus(failed ? '共步失敗，請稍後再試。' : text, failed);
  };

  els.EnableBtn.onclick = async () => {
    const key = generateSyncKey();
    setSyncKey(key);
    renderCloudKeyUI();
    // 顯示新金鑰，提醒備份
    const { Display, ToggleBtn } = cloudKeyEls();
    if (Display) Display.type = 'text';
    if (ToggleBtn) ToggleBtn.textContent = '隱藏金鑰';
    await runSync('已開啟。請先複製金鑰存好，另一台裝置輸入同一把就會共步。');
  };

  els.JoinBtn.onclick = async () => {
    const raw = els.Input.value;
    if (!isValidSyncKey(raw)) {
      setCloudKeyStatus('金鑰格式毋對（愛 32 碼英文字母摎數字 2～7，連字號做得有做得無）。', true);
      return;
    }
    setSyncKey(raw);
    els.Input.value = '';
    renderCloudKeyUI();
    await runSync('已連結，資料已合併。', true);
  };

  els.ToggleBtn.onclick = () => {
    const { Display, ToggleBtn } = cloudKeyEls();
    const show = Display.type === 'password';
    Display.type = show ? 'text' : 'password';
    ToggleBtn.textContent = show ? '隱藏金鑰' : '顯示金鑰';
  };

  els.CopyBtn.onclick = async () => {
    const key = getSyncKey();
    if (!key) return;
    try {
      await navigator.clipboard.writeText(formatSyncKey(key));
      setCloudKeyStatus('已複製金鑰。');
    } catch (_) {
      const { Display } = cloudKeyEls();
      Display.type = 'text';
      Display.select();
      setCloudKeyStatus('毋會自動複製，請手動選取複製。', true);
    }
  };

  els.SyncNowBtn.onclick = () => runSync('已共步。', true);

  els.DisableBtn.onclick = () => {
    if (!confirm('停用這台裝置个雲端同步？（淨清掉這台裝置个金鑰；雲端資料摎本機資料都毋會刪）\n請先確定金鑰有存好，毋然會拿毋轉。')) return;
    clearSyncKey();
    renderCloudKeyUI();
    setCloudKeyStatus('已停用這台裝置。');
  };

  els.DeleteBtn.onclick = async () => {
    if (!confirm('刪除這把金鑰个雲端資料？刪掉就拿毋轉，其他裝置也無法再共步。（本機資料毋會刪）')) return;
    try {
      await deleteCloudData();
      clearSyncKey();
      renderCloudKeyUI();
      setCloudKeyStatus('雲端資料已刪除，這台裝置已停用雲端同步。');
    } catch (err) {
      console.error('[CloudSync] 刪除雲端資料失敗:', err);
      setCloudKeyStatus('刪除失敗，請稍後再試。', true);
    }
  };
}

function showManualSyncModal() {
  const modalId = 'manualSyncModal';
  let modal = document.getElementById(modalId);
  if (!modal) {
    modal = document.createElement('div');
    modal.id = modalId;
    modal.className = 'modal-overlay';
    modal.style.cssText =
      'display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.5); z-index: 10002; align-items: center; justify-content: center;';
    modal.innerHTML = `
      <div class="modal-dialog" style="padding: 20px; border-radius: 12px; max-width: 520px; width: 92%; max-height: calc(100vh - 32px); overflow-y: auto; box-sizing: border-box; box-shadow: 0 8px 24px rgba(0,0,0,0.2);">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px;">
          <h3 style="margin: 0; font-size: 18px;"><i class="fas fa-arrows-rotate"></i> 共步摎備份</h3>
          <button id="closeManualSyncModalBtn" aria-label="關忒" style="border: none; background: transparent; font-size: 22px; cursor: pointer;">&times;</button>
        </div>
        <div class="sync-warning-banner" style="font-size: 13px; line-height: 1.6; margin-bottom: 12px; padding: 8px 12px; border-radius: 4px;">
          Google 登入該套雲端共步因為後台超過免費額暫停，預計 11/24 後恢復。這段時間請用下背个「雲端同步金鑰」，抑係「手動共步與備份」。
        </div>

        <details id="cloudKeySection" open style="margin-bottom: 10px; padding: 8px 12px;">
          <summary style="cursor: pointer; font-weight: bold; font-size: 15px;">雲端同步金鑰<span style="font-weight: normal; font-size: 12.5px;">（建議，免登入，自動共步）</span></summary>
          <p class="sync-modal-muted" style="margin: 8px 0; font-size: 13px;">
            產生一把金鑰，每台裝置輸入同一把，書籤、學習進度就會自動共步。<strong>金鑰就是你个帳號，毋好分別人；弄毋見就拿毋轉雲端資料。</strong>
            <a href="page.html?p=cloud-sync" target="_blank" rel="noopener noreferrer" class="sync-modal-link">完整說明 ↗</a>
          </p>
          <div id="cloudKeyOff">
            <button id="cloudKeyEnableBtn" type="button" style="background: #2e7d32; color: #fff; border: none; padding: 10px 16px; border-radius: 6px; font-weight: bold; cursor: pointer; width: 100%;">開啟雲端同步（產生新金鑰）</button>
            <div style="margin-top: 10px; display: flex; gap: 8px;">
              <input id="cloudKeyInput" type="text" autocomplete="off" spellcheck="false" placeholder="已經有金鑰？貼在這" aria-label="同步金鑰" style="flex: 1; min-width: 0; padding: 8px; font-size: 13px; border-radius: 6px;" />
              <button id="cloudKeyJoinBtn" type="button" style="background: #1565c0; color: #fff; border: none; padding: 8px 12px; border-radius: 6px; cursor: pointer; font-size: 13px;">連結這台裝置</button>
            </div>
          </div>
          <div id="cloudKeyOn" hidden>
            <div class="sync-modal-muted" style="font-size: 13px; margin-bottom: 6px;">這台裝置已開啟雲端同步。你<span id="cloudKeyOwner"></span>个金鑰：</div>
            <input id="cloudKeyDisplay" type="password" readonly aria-label="你个同步金鑰" style="width: 100%; box-sizing: border-box; padding: 8px; font-size: 13px; font-family: monospace; border-radius: 6px;" />
            <div style="margin-top: 8px; display: flex; flex-wrap: wrap; gap: 8px;">
              <button id="cloudKeyToggleBtn" type="button" style="background: #546e7a; color: #fff; border: none; padding: 7px 10px; border-radius: 6px; cursor: pointer; font-size: 13px;">顯示金鑰</button>
              <button id="cloudKeyCopyBtn" type="button" style="background: #546e7a; color: #fff; border: none; padding: 7px 10px; border-radius: 6px; cursor: pointer; font-size: 13px;">複製</button>
              <button id="cloudKeySyncNowBtn" type="button" style="background: #2e7d32; color: #fff; border: none; padding: 7px 10px; border-radius: 6px; cursor: pointer; font-size: 13px;">立即共步</button>
              <button id="cloudKeyDisableBtn" type="button" style="background: #a15c00; color: #fff; border: none; padding: 7px 10px; border-radius: 6px; cursor: pointer; font-size: 13px;">停用這台</button>
              <button id="cloudKeyDeleteBtn" type="button" style="background: #b71c1c; color: #fff; border: none; padding: 7px 10px; border-radius: 6px; cursor: pointer; font-size: 13px;">刪除雲端資料</button>
            </div>
          </div>
          <div id="cloudKeyStatus" role="status" style="margin-top: 8px; min-height: 1.4em; font-size: 13px;"></div>
        </details>

        <details id="manualBackupSection" style="margin-bottom: 10px; padding: 8px 12px;">
          <summary style="cursor: pointer; font-weight: bold; font-size: 15px;">手動共步摎備份<span style="font-weight: normal; font-size: 12.5px;">（備援，免金鑰、免雲端）</span></summary>
          <p class="sync-modal-muted" style="margin: 8px 0; font-size: 13px; line-height: 1.6;">
            <strong>幾時用：</strong>無愛開金鑰、雲端暫時連毋著、一擺性搬去新裝置，抑係留一份備份。<br>
            <strong>愛知：</strong>手動共步係「搬一擺」，毋會自動更新；兩台裝置各自有變動，愛各傳一擺。傳過去个資料會摎對方原本个資料<strong>智慧合併</strong>，毋會蓋掉。
          </p>
          <div style="margin: 10px 0;">
            <div style="font-size: 14px; font-weight: bold; margin-bottom: 4px;">方法一：網址（最簡單）</div>
            <div class="sync-modal-muted" style="font-size: 13px; margin-bottom: 6px;">複製進度短網址，用 AirDrop、LINE、Email 傳去另一台裝置打開，就會自動偵測並合併。</div>
            <button id="copySyncUrlBtn" style="background: #2e7d32; color: #fff; border: none; padding: 9px 14px; border-radius: 6px; font-weight: bold; cursor: pointer; width: 100%;">
              📋 複製手動共步網址
            </button>
          </div>
          <div style="margin: 12px 0 4px;">
            <div style="font-size: 14px; font-weight: bold; margin-bottom: 4px;">方法二：備份檔</div>
            <div class="sync-modal-muted" style="font-size: 13px; margin-bottom: 6px;">下載完整備份（書籤、偏好、學習進度、日日一詞、熟悉度、統計），隨時讀取還原。也讀得舊版「資料管理」个備份檔。</div>
            <div style="display: flex; gap: 10px;">
              <button id="downloadSyncJsonBtn" style="flex: 1; background: #1565c0; color: #fff; border: none; padding: 8px 12px; border-radius: 6px; cursor: pointer; font-size: 13px;">
                💾 下載備份 JSON
              </button>
              <label style="flex: 1; background: #546e7a; color: #fff; border: none; padding: 8px 12px; border-radius: 6px; cursor: pointer; font-size: 13px; text-align: center;">
                📂 讀取備份檔
                <input type="file" id="importSyncJsonInput" accept=".json,.txt" style="display: none;" />
              </label>
            </div>
          </div>
          <details style="margin-top: 8px;">
            <summary style="cursor: pointer; font-size: 13px;">貼上備份內容，抑係舊版遷移網址</summary>
            <textarea id="importPasteArea" rows="3" aria-label="貼上備份內容" placeholder="貼上備份 JSON，抑係有 ?migrateData= 个舊版網址" style="width: 100%; box-sizing: border-box; margin-top: 6px; padding: 8px; font-size: 12px; border-radius: 6px;"></textarea>
            <button id="importPasteBtn" type="button" style="margin-top: 6px; background: #546e7a; color: #fff; border: none; padding: 7px 12px; border-radius: 6px; cursor: pointer; font-size: 13px;">匯入貼上个內容</button>
          </details>
        </details>

        <div style="font-size: 12.5px; text-align: right;">
          <a href="#" data-open-sync-survey><i class="fas fa-clipboard-question"></i> 幫忙填 1 分鐘問卷，講你个使用狀況</a>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
    bindCloudKeyUI();

    // 綁定關閉
    const closeBtn = document.getElementById('closeManualSyncModalBtn');
    if (closeBtn) closeBtn.onclick = () => { modal.style.display = 'none'; };
    modal.onclick = (e) => { if (e.target === modal) modal.style.display = 'none'; };

    // 綁定複製網址
    const copyBtn = document.getElementById('copySyncUrlBtn');
    if (copyBtn) {
      copyBtn.onclick = async () => {
        try {
          copyBtn.disabled = true;
          copyBtn.textContent = '產生網址中...';
          const exportData = exportCurrentSyncData();
          const base64Url = await compressSyncDataToUrl(exportData);
          const syncUrl = `${window.location.origin}${window.location.pathname}#sync=${base64Url}`;

          let copied = false;
          if (navigator.clipboard && navigator.clipboard.writeText) {
            try {
              await navigator.clipboard.writeText(syncUrl);
              copied = true;
            } catch (clipErr) {
              console.warn('[CloudSync] 剪貼簿寫入受阻:', clipErr);
            }
          }

          // 顯示短網址框供複製或查看
          let urlDisplay = document.getElementById('manualSyncUrlDisplay');
          if (!urlDisplay) {
            urlDisplay = document.createElement('div');
            urlDisplay.id = 'manualSyncUrlDisplay';
            urlDisplay.style.cssText = 'margin-top: 10px;';
            urlDisplay.innerHTML = `
              <div style="font-size: 12px; color: var(--text-muted, #666); margin-bottom: 4px;">手動共步短網址：</div>
              <input type="text" readonly id="manualSyncUrlInput" style="width: 100%; padding: 8px; font-size: 12px; border: 1px solid var(--border-color, #ccc); border-radius: 4px; box-sizing: border-box; background: var(--bg-input, #f9f9f9); color: var(--text-main, #333);" />
            `;
            copyBtn.parentNode.appendChild(urlDisplay);
          }
          const inputEl = document.getElementById('manualSyncUrlInput');
          if (inputEl) {
            inputEl.value = syncUrl;
            urlDisplay.style.display = 'block';
            inputEl.focus();
            inputEl.select();
          }

          if (copied) {
            copyBtn.textContent = '✅ 已複製手動共步網址！';
            copyBtn.style.background = '#1b5e20';
          } else {
            prompt('請複製以下手動共步網址：', syncUrl);
            copyBtn.textContent = '✅ 已產生短網址！';
          }

          // 產生網址過後，按鈕恢復原始狀態（2.5 秒後恢復為可再次點擊狀態）
          setTimeout(() => {
            copyBtn.disabled = false;
            copyBtn.textContent = '📋 複製手動共步網址';
            copyBtn.style.background = '#2e7d32';
          }, 2500);
        } catch (e) {
          console.error('[CloudSync] 產生同步網址失敗:', e);
          alert('產生同步網址失敗：' + e.message);
          copyBtn.disabled = false;
          copyBtn.textContent = '📋 複製手動共步網址';
          copyBtn.style.background = '#2e7d32';
        }
      };
    }

    // 綁定下載備份
    const dlBtn = document.getElementById('downloadSyncJsonBtn');
    if (dlBtn) {
      dlBtn.onclick = () => {
        const exportData = exportCurrentSyncData();
        const jsonStr = JSON.stringify(exportData, null, 2);
        const blob = new Blob([jsonStr], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        const d = new Date();
        const dateStr = `${d.getFullYear()}${(d.getMonth() + 1).toString().padStart(2, '0')}${d.getDate().toString().padStart(2, '0')}`;
        a.href = url;
        a.download = `hakspring-sync-${dateStr}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
      };
    }

    // 綁定讀取備份（檔案）摎貼上內容：共用 importBackupText（認得新版、舊版備份檔、舊版遷移網址）
    const runImport = async (text) => {
      let parsed;
      try {
        parsed = parseBackupText(text);
      } catch (err) {
        console.error('[CloudSync] 解析備份失敗:', err);
        alert(
          err && err.message === 'too_large'
            ? '匯入失敗：內容忒大（上限 5 MB）。'
            : '匯入失敗：格式毋對，抑係檔案損壞。\n（接受：新版備份檔、舊版資料管理備份檔、舊版遷移網址）',
        );
        return false;
      }
      const message =
        parsed.kind === 'legacy'
          ? '📥 這係舊版備份：書籤會智慧合併，另外 5 項設定（搜尋模式等）會覆蓋回去。確定愛匯入？'
          : '📥 確定愛匯入這份備份，並進行智慧合併？';
      if (!confirm(message)) return false;
      try {
        const result = await importBackupText(text);
        if (result.kind === 'legacy' && result.settings > 0) {
          if (hasPendingSync) {
            if (syncDebounceTimer) {
              clearTimeout(syncDebounceTimer);
              syncDebounceTimer = null;
            }
            try {
              await syncFromCloud();
            } catch (_) {}
            hasPendingSync = false;
          }
          alert(`✅ 舊版備份匯入成功（書籤已合併，${result.settings} 項設定已還原）。網站會重新載入。`);
          location.reload();
        } else {
          alert('✅ 備份匯入成功！資料已完整合併至本機。');
          modal.style.display = 'none';
        }
        return true;
      } catch (err) {
        console.error('[CloudSync] 匯入備份失敗:', err);
        alert('匯入失敗：' + (err && err.message ? err.message : '未知錯誤'));
        return false;
      }
    };

    const importInput = document.getElementById('importSyncJsonInput');
    if (importInput) {
      importInput.onchange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
          if (file.size > BACKUP_IMPORT_MAX_BYTES) {
            alert('匯入失敗：檔案忒大（上限 5 MB）。');
            return;
          }
          await runImport(await file.text());
        } finally {
          importInput.value = '';
        }
      };
    }
    const pasteBtn = document.getElementById('importPasteBtn');
    if (pasteBtn) {
      pasteBtn.onclick = async () => {
        const area = document.getElementById('importPasteArea');
        if (!area || !area.value.trim()) {
          alert('請先貼上備份內容。');
          return;
        }
        if (await runImport(area.value)) area.value = '';
      };
    }
  }

  // 每次打開時重置按鈕狀態
  const copyBtn = document.getElementById('copySyncUrlBtn');
  if (copyBtn) {
    copyBtn.disabled = false;
    copyBtn.textContent = '📋 複製手動共步網址';
    copyBtn.style.background = '#2e7d32';
  }

  renderCloudKeyUI();
  modal.style.display = 'flex';
}

// 支援全域掛載與測試環境匯出
if (typeof window !== 'undefined') {
  window.showManualSyncModal = showManualSyncModal;
  window.exportCurrentSyncData = exportCurrentSyncData;
  window.applyIncomingSyncData = applyIncomingSyncData;
  window.compressSyncDataToUrl = compressSyncDataToUrl;
  window.decompressSyncDataFromUrl = decompressSyncDataFromUrl;
}

// 全域監聽 manual-sync 連結與按鈕
if (typeof document !== 'undefined') {
  document.addEventListener('click', (e) => {
    const target = e.target.closest('a, button');
    if (
      target &&
      (target.getAttribute('href') === '#manual-sync' ||
        target.id === 'manualSyncLink' ||
        target.id === 'bannerManualSyncLink' ||
        target.id === 'manualSyncBtn')
    ) {
      e.preventDefault();
      showManualSyncModal();
    }
  });
}

// 載入就修本機戰績个加倍（同步以前做，合併時正用得著修好个基準）
repairStoredDoubledStats();

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    detectStatsDoubling,
    repairDoubledStats,
    repairStoredDoubledStats,
    exportCurrentSyncData,
    applyIncomingSyncData,
    compressSyncDataToUrl,
    decompressSyncDataFromUrl,
    mergeBookmarks,
    mergeProgress,
    mergeDailyStats,
    mergeDailyFavs,
    normalizeDailyFavKey,
    mergeFamiliarity,
    mergeAudioProfiles,
    mergeBoolPref,
    normalizeSyncKey,
    isValidSyncKey,
    formatSyncKey,
    generateSyncKey,
    syncToCloud,
    syncFromCloud,
    parseBackupText,
    legacyToPackage,
    importBackupText,
    showSyncError,
    refreshSyncIndicator
  };
}
