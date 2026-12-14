// js/game/game-data.js
// Data fetching and normalization for the SRS game

// 題型代碼（progressKey 尾段）。PoC 只有一種題型「看漢字+拼音→選華語」= 'm'。
// 未來新題型（如聽音檔選詞）用新代碼（'a'、'b'…），各題型各自一筆進度、互不干擾。
// ⚠️ key 格式不可逆：一旦使用者累積進度就不能改，只能新增題型代碼。
const QUESTION_MODE_DEFAULT = 'm';

/**
 * Generates the progress key for a given item
 * @param {string} source - 'cert' or 'gip'
 * @param {string} dataVarName - e.g., '四基', '海中高'
 * @param {string|number} id - "1-1" for cert, or sequence number for GIP
 * @param {string} mode - 題型代碼，預設 'm'（PoC 唯一題型）
 * @returns {string} e.g., "c四基1-1|m"
 */
function generateProgressKey(source, dataVarName, id, mode = QUESTION_MODE_DEFAULT) {
  const s = source === 'gip' ? 'g' : 'c';
  if (s === 'g') {
    // 教典：腔段淨用腔字（四南海大平安），編號省掉 `gip-`，例：`教典海` + `gip-12345` → `g海12345|m`
    // （照 AGENTS.md〈學習進度（SRS）資料規範〉；20261203 改正，之前遊戲誤產 `c教典四gip-45|m`）
    const v = String(dataVarName || '').replace(/^教典/, '');
    const n = String(id || '').replace(/^gip-/, '');
    return `g${v}${n}|${mode}`;
  }
  return `${s}${dataVarName}${id}|${mode}`;
}

/**
 * 進度鍵名 → 遊戲腔級代號（dataVarName）。
 * c＝認證：`c四基1-1|m` → `四基`；g＝教典：`g海12345|m` → `教典海`。
 * 舊誤產个 `c教典四gip-45|m` 也認得（→ `教典四`）。
 */
function varNameFromProgressKey(key) {
  const m = /^([cg])([^0-9|]+)/.exec(String(key || ''));
  if (!m) return '';
  let v = m[2];
  if (m[1] === 'c' && /^教典.gip-$/.test(v)) v = v.slice(0, 3); // 舊誤產格式
  return (m[1] === 'g' && !v.startsWith('教典')) ? '教典' + v : v;
}

/**
 * 舊誤產个教典進度鍵名轉新格式（20261214）：`c教典南gip-3085|m` → `g南3085|m`。
 * 毋係舊格式就原樣回。遊戲 20261203 改正鍵名後無轉舊紀錄，
 * 結果到期統計（認得舊格式）一直算佢、遊戲（淨讀新格式）又出毋著，到期數仔永遠消毋掉（平哥 20261214 回報）。
 */
function normalizeLegacyGipProgressKey(key) {
  const m = /^c教典(.)gip-([^|]+)\|(.+)$/.exec(String(key || ''));
  return m ? `g${m[1]}${m[2]}|${m[3]}` : key;
}

/**
 * 一個腔級「做得出題」个詞卡鍵名（無題型尾）集合，到期統計用來略過孤兒紀錄：
 * 資料改版後編號無在、抑係變做「此腔無此詞條」个詞，遊戲出毋著，算到期只會永遠消毋掉。
 * 腔級資料無載入就回 null（呼叫方照舊算）。照 content 陣列快取，資料換了會重算。
 */
const _playableKeyCache = new Map();
function getPlayableProgressKeySet(dataVarName) {
  const varData = (typeof window !== 'undefined') ? window[dataVarName] : null;
  const content = varData && Array.isArray(varData.content) ? varData.content : null;
  if (!content || content.length === 0) return null;
  const hit = _playableKeyCache.get(dataVarName);
  if (hit && hit.content === content) return hit.set;
  const source = String(dataVarName).startsWith('教典') ? 'gip' : 'cert';
  const set = new Set();
  for (const item of content) {
    if (!isValidGameWord(item)) continue;
    set.add(generateProgressKey(source, dataVarName, item['編號'] || item['序號'], '').slice(0, -1));
  }
  _playableKeyCache.set(dataVarName, { content, set });
  return set;
}

/** 詞卡鍵名（`c四基1-1|m`）對應个詞在這下个資料肚做得出題無？資料無載入當做得（照舊算）。 */
function isPlayableWordCardKey(key) {
  const varName = varNameFromProgressKey(key);
  if (!varName) return true;
  const set = getPlayableProgressKeySet(varName);
  if (!set) return true;
  return set.has(String(key).replace(/\|[^|]*$/, ''));
}

/**
 * Check whether a dictionary row is a valid, playable game word
 * (excludes placeholder rows like "此腔無此詞條", "本腔無此詞條", "此級無此單元", or empty entries).
 * @param {object} item
 * @returns {boolean}
 */
function isValidGameWord(item) {
  if (!item || typeof item !== 'object') return false;
  const han = (item['客家語'] || '').trim();
  const defn = (item['華語詞義'] || '').trim();
  const id = (item['編號'] || item['序號'] || '').toString().trim();
  if (!han || han.includes('無此詞條')) return false;
  if (!defn || defn.includes('無此詞條')) return false;
  if (id.includes('無此單元')) return false;
  return true;
}

/**
 * Normalizes item data to a standard format for the game
 */
function normalizeGameData(item, dialect, level, source) {
  // item.dataVarName must be provided by the caller or attached earlier
  const progressKey = generateProgressKey(source, item.dataVarName, item['編號'] || item['序號']);
  
  return {
    ...item, // Preserve original fields for constructWordAudioUrl
    progressKey,
    客家語: item['客家語'],
    標音: item['客語標音_顯示'] || item['標音'],
    華語詞義: item['華語詞義'],
    例句: item['例句'],
    翻譯: item['翻譯'],
    分類: item['分類'] || '',
    詞性1: item['詞性1'] || item['詞性'] || '',
    編號: item['編號'] || item['序號'],
    dataVarName: item.dataVarName // Keep track of original array
  };
}

/**
 * 遊戲腔級代號 → 腔名（20261203）。
 * 認證：`四基` → getDialectInfo 个腔名；教典：`教典海` → 海陸（教典有南四縣）。
 * getDialectInfo 毋識教典（會回空腔名），所以遊戲裡肚愛問腔名一律經過這隻。
 */
const GIP_GAME_DIALECT_NAMES = { 四: '四縣', 南: '南四縣', 海: '海陸', 大: '大埔', 平: '饒平', 安: '詔安' };
function gameDialectNameOf(dataVarName) {
  const v = String(dataVarName || '');
  if (v.startsWith('教典')) return GIP_GAME_DIALECT_NAMES[v.charAt(2)] || '四縣';
  const info = (typeof getDialectInfo === 'function') ? getDialectInfo(v.substring(0, 1), v.substring(1)) : null;
  return (info && info.腔名) || '四縣';
}

/**
 * Fetch all words for a given dialect and level from cache
 * @param {string} dialect - e.g., "四縣"
 * @param {string} dataVarName - e.g., "四基"
 */
function getWordsForDialectAndLevel(dialect, dataVarName) {
  if (dataVarName === 'ALL_OVERDUE') {
    const data = JSON.parse(localStorage.getItem('hakkaLearningProgress') || '{}');
    const todayEpochDay = Math.floor(Date.now() / 86400000);
    const varNames = new Set();

    if (typeof beginFamiliarityBatch === 'function') {
      beginFamiliarityBatch();
    }
    try {
      for (const key in data) {
        if (!key.endsWith('|m')) continue;
        const arr = data[key];
        if (!Array.isArray(arr)) continue;
        const due = arr[3];
        const interval = arr[1] || 0;
        const itemKey = key.slice(0, -2);
        const effectiveDue = (typeof getAdjustedDue === 'function')
          ? getAdjustedDue(due, interval, itemKey, todayEpochDay)
          : due;
        // 收集：今日到期/逾期詞，以及未來待復習（interval <= 30 保護熟詞）的詞所屬腔級
        if (effectiveDue != null && (effectiveDue <= todayEpochDay || (effectiveDue > todayEpochDay && interval <= 30))) {
          if (!isPlayableWordCardKey(key)) continue; // 孤兒紀錄（資料改版後出毋著个詞）
          const vn = varNameFromProgressKey(key);
          if (vn) varNames.add(vn);
        }
      }
    } finally {
      if (typeof endFamiliarityBatch === 'function') {
        endFamiliarityBatch();
      }
    }
    
    let allWords = [];
    for (const varName of varNames) {
      const dName = gameDialectNameOf(varName);
      allWords = allWords.concat(getWordsForDialectAndLevel(dName, varName));
    }
    if (allWords.length === 0) {
      throw new Error('目前沒有到期或即將到期要復習的詞，去學新詞或換一級吧！');
    }
    return allWords;
  }

  const fullLevelName = getFullLevelName(dataVarName);

  // Use window[dataVarName] directly to avoid reading from g_currentLevelData,
  // which is shared with the main UI and can be mutated independently, causing
  // a mismatch where question text comes from one level but audio from another.
  const varData = window[dataVarName];
  const levelData = (varData && Array.isArray(varData.content)) ? varData.content : [];

  if (levelData.length === 0) {
    console.warn(`No data found for level: ${dataVarName}`);
    return [];
  }

  return levelData
    .filter(isValidGameWord)
    .map(item => {
      const newItem = { ...item, dataVarName: dataVarName };
      return normalizeGameData(newItem, dialect, fullLevelName, dataVarName.startsWith('教典') ? 'gip' : 'cert');
    });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    QUESTION_MODE_DEFAULT,
    generateProgressKey,
    varNameFromProgressKey,
    normalizeLegacyGipProgressKey,
    getPlayableProgressKeySet,
    isPlayableWordCardKey,
    isValidGameWord,
    normalizeGameData,
    getWordsForDialectAndLevel
  };
}
