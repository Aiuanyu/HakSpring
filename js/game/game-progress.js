// js/game/game-progress.js
// Handles reading and writing learning progress (SRS) to localStorage

const PROGRESS_KEY = 'hakkaLearningProgress';

/**
 * Get learning progress for a specific key
 * @param {string} progressKey - e.g., "c四基1-1|m"
 * @returns {Promise<object|null>} Object {ef, interval, reps, due, firstSeenDay} or null if unseen
 */
// 出題批次暫存（20261203）：出一局時對每個候選詞查進度，原本每查一次就整包讀 localStorage 再 JSON.parse，
// 教典一腔 1.8 萬詞 × 進度 113 KB，出題愛 7 秒。出題前 beginProgressBatch() 讀一擺，出煞 endProgressBatch() 丟忒。
// 淨供讀；putProgress 寫入時會清掉暫存，免得讀著舊資料。（做法同 familiarity.js 个 beginFamiliarityBatch）
let _progressBatchCache = null;
function beginProgressBatch() {
  try {
    _progressBatchCache = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}') || {};
  } catch (e) {
    _progressBatchCache = null; // 解析失敗就照舊逐筆讀
  }
}
function endProgressBatch() {
  _progressBatchCache = null;
}

async function getProgress(progressKey) {
  try {
    let progressData = _progressBatchCache;
    if (!progressData) {
      const dataStr = localStorage.getItem(PROGRESS_KEY);
      if (!dataStr) return null;
      progressData = JSON.parse(dataStr);
    }
    const arr = progressData[progressKey];
    if (!arr || !Array.isArray(arr)) return null;

    // Map from array to object.
    // firstSeenDay (arr[4]) 為後加欄位：舊紀錄無第 5 格時回傳 null（「只加不改舊」原則，不需 migration）。
    // typeReps (arr[5]) 為「一詞一卡」制的各題型練習次數，如 {m:5, p:1}；舊紀錄無此格時回傳 null。
    return {
      ef: arr[0],
      interval: arr[1],
      reps: arr[2],
      due: arr[3],
      firstSeenDay: arr[4] ?? null,
      typeReps: arr[5] ?? null,
      typeLastGrade: arr[6] ?? null,
      seenChars: typeof arr[7] === 'string' ? arr[7] : ''
    };
  } catch (error) {
    console.error('Error getting progress from localStorage:', error);
    return null;
  }
}

let gameSyncDebounceTimer = null;

/**
 * Save learning progress for a specific key
 * @param {string} progressKey - e.g., "c四基1-1|m"
 * @param {object} progressObj - {ef, interval, reps, due, firstSeenDay}
 */
async function putProgress(progressKey, progressObj) {
  _progressBatchCache = null; // 寫入了，批次暫存作廢
  try {
    const dataStr = localStorage.getItem(PROGRESS_KEY);
    const progressData = dataStr ? JSON.parse(dataStr) : {};

    const today = Math.floor(Date.now() / 86400000);
    // 初見日：優先用傳入值，其次沿用既有紀錄的舊值，最後才給今天（確保初見日只寫一次、之後不被覆蓋）。
    const existing = progressData[progressKey];
    const prevFirstSeen = Array.isArray(existing) ? existing[4] : undefined;
    const firstSeenDay = progressObj.firstSeenDay ?? prevFirstSeen ?? today;

    // typeReps：優先用傳入值，其次沿用既有紀錄（避免部分更新時把各題型計數洗掉）。
    const prevTypeReps = Array.isArray(existing) ? existing[5] : undefined;
    const typeReps = progressObj.typeReps ?? prevTypeReps ?? null;

    // typeLastGrade：優先用傳入值，其次沿用既有紀錄
    const prevTypeLastGrade = Array.isArray(existing) ? existing[6] : undefined;
    const typeLastGrade = progressObj.typeLastGrade ?? prevTypeLastGrade ?? null;

    // seenChars (arr[7])：音節卡出過的載體字（字串），append-only
    const prevSeenChars = Array.isArray(existing) ? existing[7] : undefined;
    const seenChars = progressObj.seenChars ?? prevSeenChars ?? null;

    // Store as fixed length array: [ef, interval, reps, due, firstSeenDay, typeReps, typeLastGrade, seenChars?]
    const nextArr = [
      progressObj.ef ?? 250,
      progressObj.interval ?? 0,
      progressObj.reps ?? 0,
      progressObj.due ?? today,
      firstSeenDay,
      typeReps,
      typeLastGrade
    ];
    if (typeof seenChars === 'string' && seenChars.length > 0) {
      nextArr[7] = seenChars;
    }
    progressData[progressKey] = nextArr;

    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progressData));

    // Debounce 觸發雲端同步 (避免連續答題時頻繁觸發)
    if (typeof window.triggerCloudSync === 'function') {
      if (gameSyncDebounceTimer) {
        clearTimeout(gameSyncDebounceTimer);
      }
      gameSyncDebounceTimer = setTimeout(() => {
        window.triggerCloudSync();
      }, 2000); // 2秒後無新操作則觸發同步
    }

  } catch (error) {
    console.error('Error putting progress to localStorage:', error);
  }
}

// One-time migration for old progress keys without |m
(function migrateOldProgressKeys() {
  try {
    const dataStr = localStorage.getItem(PROGRESS_KEY);
    if (!dataStr) return;
    const progressData = JSON.parse(dataStr);
    let migrated = false;
    for (const key in progressData) {
      if (!key.includes('|')) {
        const newKey = key + '|m';
        if (!progressData[newKey]) {
          progressData[newKey] = progressData[key];
        } else {
          // If both exist, keep the one with a higher due date
          const oldDue = progressData[key][3] || 0;
          const newDue = progressData[newKey][3] || 0;
          if (oldDue > newDue) {
            progressData[newKey] = progressData[key];
          }
        }
        delete progressData[key];
        migrated = true;
      }
    }
    if (migrated) {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progressData));
      console.log('Migrated old progress keys to include |m');
    }
  } catch (e) {
    console.error('Migration failed:', e);
  }
})();

// 舊誤產个教典進度鍵名（`c教典南gip-3085|m`）轉新格式（`g南3085|m`），20261214。
// 新舊兩筆都有就留到期日較慢个（較新个紀錄）。冪等：雲端合併（聯集）會復活舊 key，合併後再做一擺。
function migrateLegacyGipKeys(progressData) {
  let changed = false;
  for (const key of Object.keys(progressData)) {
    if (!key.startsWith('c教典')) continue;
    const newKey = (typeof normalizeLegacyGipProgressKey === 'function')
      ? normalizeLegacyGipProgressKey(key)
      : key.replace(/^c教典(.)gip-/, 'g$1');
    if (newKey === key) continue;
    const oldArr = progressData[key];
    const curArr = progressData[newKey];
    if (Array.isArray(oldArr) && (!Array.isArray(curArr) || (oldArr[3] || 0) > (curArr[3] || 0))) {
      progressData[newKey] = oldArr;
    }
    delete progressData[key];
    changed = true;
  }
  return changed;
}
window.migrateLegacyGipKeys = migrateLegacyGipKeys;

(function migrateLegacyGipKeysOnLoad() {
  try {
    const dataStr = localStorage.getItem(PROGRESS_KEY);
    if (!dataStr) return;
    const progressData = JSON.parse(dataStr);
    if (migrateLegacyGipKeys(progressData)) {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progressData));
      console.log('Migrated legacy 教典 progress keys (c教典Xgip-N → gXN)');
    }
  } catch (e) {
    console.error('Legacy 教典 key migration failed:', e);
  }
})();

// 「一詞一卡」制遷移：把獨立排程的題型 key（|p/|l/|c）併回 |m 詞卡。
// - 詞卡＝既有 |m 紀錄（錨點）；若某詞只有 |p 紀錄，就用它升格當詞卡。
// - 各題型的 reps 折成詞卡 slot 5 的 typeReps；due 取兩者較早者（寧可多複習、不可漏）。
// ⚠️ 必須 idempotent：雲端合併（mergeProgress 是聯集）會把已刪的舊題型 key 復活，
//    這個 fold 會被重複執行——「已折過」（typeReps 已記有該題型且次數不小於舊 key）時
//    只刪 key、不再動 due 與計數，否則 due 會一再被舊 key 拉回過去、reps 雙重累計。
function foldTypeKeysIntoWordCards(progressData) {
  let changed = false;
  for (const key in progressData) {
    const match = key.match(/^(.*)\|([plc])$/);
    if (!match) continue;
    const wordKey = match[1] + '|m';
    const typeCode = match[2];
    const typeArr = progressData[key];
    if (!Array.isArray(typeArr)) { delete progressData[key]; changed = true; continue; }

    let wordArr = progressData[wordKey];
    if (!Array.isArray(wordArr)) {
      // 沒有 |m 紀錄的孤兒題型卡：升格當詞卡（保留其 SM-2 狀態）
      // typeReps.m 先標 0：這個詞的 |m 從沒練過，別把 |p 的 reps 誤記到 m 頭上
      wordArr = [...typeArr];
      wordArr[5] = { m: 0 };
      progressData[wordKey] = wordArr;
    }
    const typeReps = wordArr[5] && typeof wordArr[5] === 'object' ? wordArr[5] : {};
    if (typeReps.m == null) typeReps.m = wordArr[2] || 0; // |m 自己的歷史 reps

    const alreadyFolded = (typeReps[typeCode] || 0) >= (typeArr[2] || 0);
    if (!alreadyFolded) {
      typeReps[typeCode] = Math.max(typeReps[typeCode] || 0, typeArr[2] || 0);
      // due 取較早者（只在首次折入時做，避免復活 key 反覆重設 due）
      const wDue = wordArr[3] || 0;
      const tDue = typeArr[3] || 0;
      if (tDue && (!wDue || tDue < wDue)) wordArr[3] = tDue;
    }
    if (typeReps[typeCode] == null) typeReps[typeCode] = 0;
    wordArr[5] = typeReps;

    delete progressData[key];
    changed = true;
  }
  return changed;
}
// 給 cloud-sync.js 在合併雲端資料後呼叫，把復活的舊 key 再折掉並隨 Smart Push 清理雲端
window.foldTypeKeysIntoWordCards = foldTypeKeysIntoWordCards;

(function migrateTypeKeysToWordCard() {
  try {
    const dataStr = localStorage.getItem(PROGRESS_KEY);
    if (!dataStr) return;
    const progressData = JSON.parse(dataStr);
    if (foldTypeKeysIntoWordCards(progressData)) {
      localStorage.setItem(PROGRESS_KEY, JSON.stringify(progressData));
      console.log('Migrated per-type progress keys into |m word cards (typeReps)');
    }
  } catch (e) {
    console.error('Word-card migration failed:', e);
  }
})();

// 掃 hakkaLearningProgress，一次算出 B、C 要的數字。
// 回傳 { byLevel: { 四基:{due,overdue,total}, ... }, forecast: [第0天,第1天,...第13天] }
//   - due     = 今天(含)之前到期、還沒復習的詞卡數（effectiveDue <= today）
//   - overdue = 逾期（effectiveDue < today）
//   - forecast[i] = 第 i 天「新到期」的詞卡數（i=0 是今天，含逾期堆在 i=0）
function computeSrsSnapshot(todayEpochDay) {
  const data = JSON.parse(localStorage.getItem('hakkaLearningProgress') || '{}');
  const byLevel = {};
  const maturity = { sprout: 0, growing: 0, mature: 0 }; // 【新增】萌芽/生長/成熟
  const HORIZON = 14;                 // 算 14 天，C 只畫前 7，其餘備用
  const forecast = new Array(HORIZON).fill(0);

  if (typeof beginFamiliarityBatch === 'function') {
    beginFamiliarityBatch();
  }

  try {
    for (const key in data) {
      if (!key.endsWith('|m')) continue;      // 一詞一卡：只算詞卡（|m），別重複算題型
      // 資料改版後出毋著个孤兒紀錄毋算，無遊戲消毋掉个到期數（平哥 20261214）
      if (typeof isPlayableWordCardKey === 'function' && !isPlayableWordCardKey(key)) continue;
      const arr = data[key];
      if (!Array.isArray(arr)) continue;
      const due = arr[3];
      if (due == null) continue;

      // 【新增】成熟度：學過的 |m 詞卡都算「已種下」，依 interval 分三段。
      // 門檻沿用 Anki young/mature 慣例（21 天）再細切出萌芽（<7）。
      const interval = arr[1] || 0;
      if (interval >= 21) maturity.mature++;
      else if (interval >= 7) maturity.growing++;
      else maturity.sprout++;

      // 解析 dataVarName：key = c/g + dataVarName + 編號 + |m。
      // dataVarName 不含數字、編號以數字開頭 → 切在第一個數字前。
      const body = key.slice(1, -2);          // 去頭碼 c/g、去尾 |m
      const mm = body.match(/^([^0-9]+)/);
      // 教典（g 頭）个腔段淨有腔字，轉回 `教典海` 這款腔級代號（varNameFromProgressKey 在 game-data.js）
      const varName = (typeof varNameFromProgressKey === 'function') ? (varNameFromProgressKey(key) || body) : (mm ? mm[1] : body);

      const lvl = byLevel[varName] || (byLevel[varName] = { due: 0, overdue: 0, total: 0 });
      lvl.total++;

      // 支援熟悉度修正計算有效到期日（與出題引擎保持口徑一致）
      const itemKey = key.slice(0, -2);
      const effectiveDue = (typeof getAdjustedDue === 'function')
        ? getAdjustedDue(due, interval, itemKey, todayEpochDay)
        : due;

      const delta = effectiveDue - todayEpochDay;
      if (delta <= 0) { lvl.due++; forecast[0]++; if (delta < 0) lvl.overdue++; }
      else if (delta < HORIZON) { forecast[delta]++; }
    }
  } finally {
    if (typeof endFamiliarityBatch === 'function') {
      endFamiliarityBatch();
    }
  }

  return { byLevel, forecast, maturity };
}
window.computeSrsSnapshot = computeSrsSnapshot;
