// js/game/question-gen.js
// Handles question generation, distractor selection, and session setup

// 載入版本 banner：在 Console 看到這行＝新版 JS 有載到（cache 驗證用）
const QUESTION_GEN_VERSION = '4.13.2';
console.info(`[HakSpring Game] question-gen.js v${QUESTION_GEN_VERSION} loaded`);

// Node.js 測試環境相容引入
if (typeof getLineVariants === 'undefined' && typeof require !== 'undefined') {
  try {
    const vp = require('../variant-parser.js');
    if (vp && vp.getLineVariants) {
      global.getLineVariants = vp.getLineVariants;
    }
  } catch (e) {}
}
if (typeof parseSyllable === 'undefined' && typeof require !== 'undefined') {
  try {
    const pr = require('./phonology-rules.js');
    if (pr) {
      global.CONFUSABLE = pr.CONFUSABLE;
      global.ZERO_ONSET_CONFUSABLE = pr.ZERO_ONSET_CONFUSABLE;
      global.NUCLEUS_CONFUSABLE = pr.NUCLEUS_CONFUSABLE;
      global.FORBIDDEN = pr.FORBIDDEN;
      global.parseSyllable = pr.parseSyllable;
      global.isLegalSyllable = pr.isLegalSyllable;
      global.numericSyllableToHpp = pr.numericSyllableToHpp;
    }
  } catch (e) {}
}

/**
 * Clean Cloze Word by removing bracketed variants and parenthesized content
 */
function cleanClozeWord(wordStr) {
  if (!wordStr) return '';
  return wordStr
    .replace(/【.*?】/g, '')
    .replace(/（.*?）/g, '')
    .replace(/\(.*?\)/g, '')
    .trim();
}

/**
 * Count Chinese characters (including supplementary plane characters like 𠊎)
 */
function countHanChars(cleanStr) {
  if (!cleanStr) return 0;
  return (cleanStr.match(/\p{Script=Han}/gu) || []).length;
}

/**
 * Calculate the Chinese character count (字數) of a word, excluding bracketed/parenthesized content
 */
function getChineseCharCount(wordStr) {
  return countHanChars(cleanClozeWord(wordStr));
}

// 詞音題（|p）最多幾個音節：斜線、括號、【】裡肚个異讀也算，忒長个選項看毋出差別
const MAX_PINYIN_QUESTION_SYLLABLES = 2;
const DISPLAY_SYLLABLE_REGEX = /[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF\u0300-\u036F]+/g;

function countDisplaySyllables(word) {
  return (String(word.客語標音_顯示 || word.標音 || '').match(DISPLAY_SYLLABLE_REGEX) || []).length;
}

/**
 * Selects exactly n random, unique items from an array.
 */
function getRandomItems(arr, n) {
  let len = arr.length;
  if (n <= 0 || len === 0) return [];
  if (n > len) n = len;
  const result = new Array(n);
  const taken = new Array(len);
  while (n--) {
    const x = Math.floor(Math.random() * len);
    result[n] = arr[x in taken ? taken[x] : x];
    taken[x] = --len in taken ? taken[len] : len;
  }
  return result;
}

/**
 * Check if two strings are too similar to be used as distractors.
 */
function isTooSimilar(str1, str2) {
  if (!str1 || !str2) return false;
  return str1 === str2 || str1.includes(str2) || str2.includes(str1);
}

/**
 * Generate 3 distractors for a given target word from the pool of all words.
 * Priority: Same 分類 -> Same 詞性1 -> Random.
 */
function generateDistractors(targetWord, allWords, returnField = '華語詞義') {
  const targetVariants = (typeof getLineVariants === 'function') ? getLineVariants(targetWord) : null;
  const targetCleanWord = targetVariants ? targetVariants.cleanWord : targetWord.客家語;

  // Filter out the target word itself, and words with similar/identical meanings
  const validPool = allWords.filter(w => {
    if (w.progressKey === targetWord.progressKey) return false;
    if (isTooSimilar(w.華語詞義, targetWord.華語詞義)) return false;
    if (returnField === '華語詞義') return true;
    if (returnField === '客家語') {
      const wv = (typeof getLineVariants === 'function') ? getLineVariants(w) : null;
      const wClean = wv ? wv.cleanWord : w.客家語;
      return !isTooSimilar(wClean, targetCleanWord);
    }
    return !isTooSimilar(w[returnField], targetWord[returnField]);
  });
  
  let candidates = validPool.filter(w => targetWord.分類 && w.分類 === targetWord.分類);
  
  if (candidates.length < 3) {
    // Fallback to same POS
    const posCandidates = validPool.filter(w => !candidates.includes(w) && targetWord.詞性1 && w.詞性1 === targetWord.詞性1);
    candidates = candidates.concat(posCandidates);
  }
  
  if (candidates.length < 3) {
    // Fallback to random
    const randomCandidates = validPool.filter(w => !candidates.includes(w));
    candidates = candidates.concat(randomCandidates);
  }
  
  // Pick exactly 3 unique distractors
  return getRandomItems(candidates, 3).map(w => w[returnField]);
}

/**
 * 計算兩個字串的 Levenshtein Distance (編輯距離)
 */
function levenshteinDistance(a, b) {
  if (!a || !b) return (a || b || '').length;
  const matrix = Array.from({ length: a.length + 1 }, () => new Array(b.length + 1).fill(0));
  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
    }
  }
  return matrix[a.length][b.length];
}

/**
 * Helper to sort words by their ID (e.g. "1-2" before "1-10")
 */
function sortWordsById(words) {
  return [...words].sort((a, b) => {
    const aParts = (a['編號'] || a['序號'] || '').toString().split('-');
    const bParts = (b['編號'] || b['序號'] || '').toString().split('-');
    if (aParts.length > 1 && bParts.length > 1) {
      const a0 = parseInt(aParts[0], 10) || 0;
      const b0 = parseInt(bParts[0], 10) || 0;
      if (a0 !== b0) return a0 - b0;
      const a1 = parseInt(aParts[1], 10) || 0;
      const b1 = parseInt(bParts[1], 10) || 0;
      return a1 - b1;
    }
    const aVal = parseInt(aParts[0], 10) || 0;
    const bVal = parseInt(bParts[0], 10) || 0;
    return aVal - bVal;
  });
}

/**
 * Generate a game session (10 questions)
 */
/**
 * 收集同一詞條展開後的所有合法讀音（又讀、文讀、【】變體、斜線異讀），供排除干擾項用
 */
function normalizeReadingForCompare(s) {
  return String(s || '')
    .replace(/【[^】]*】/g, ' ')
    .replace(/\b(?:又讀|文讀|白讀|俗音|語音|特|文|白|俗|語)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function getAllLegalPhoneticReadings(targetWord) {
  const readings = new Set();
  const addReading = (raw) => {
    if (!raw) return;
    const norm = normalizeReadingForCompare(raw);
    if (norm) readings.add(norm);
    // 拆斜線異讀（如 sǔ/sǐi）與括號內異讀
    for (const part of String(raw).split(/[\/／,，;；]/)) {
      const pNorm = normalizeReadingForCompare(part.replace(/[（）()]/g, ' '));
      if (pNorm) readings.add(pNorm);
    }
  };
  addReading(targetWord.客語標音_顯示);
  addReading(targetWord.標音);
  if (typeof getLineVariants === 'function') {
    const lv = getLineVariants(targetWord);
    if (lv) {
      if (lv.main && lv.main.phonetic) addReading(lv.main.phonetic);
      if (Array.isArray(lv.variants)) {
        lv.variants.forEach(v => v && addReading(v.phonetic));
      }
    }
  }
  return readings;
}

/**
 * Generate Pinyin Distractors
 */
function generatePinyinDistractors(targetWord, allWords) {
  const pinyin = targetWord.客語標音_顯示 || targetWord.標音;
  if (!pinyin) return []; // Fallback to empty if no pinyin
  const legalReadings = getAllLegalPhoneticReadings(targetWord);
  const isLegalReading = (cand) => legalReadings.has(normalizeReadingForCompare(cand));

  // Split multi-syllable pinyin by space or hyphen, keeping delimiters
  const tokens = pinyin.match(/([a-zA-Z\u00C0-\u017F\u0300-\u036F\d]+|[^a-zA-Z\u00C0-\u017F\u0300-\u036F\d]+)/g) || [pinyin];
  
  // 先用該腔音節表換一個音節（共音節題个規則）；資料對毋齊、抑係揀毋滿三個，正用下背个舊做法補
  let candidates = buildWordSyllableSwaps(targetWord, allWords, tokens).filter(c => c !== pinyin && !isLegalReading(c));
  if (candidates.length >= 3) return candidates.slice(0, 3);
  const dialectIndex = buildDialectSyllableIndex(getDialectCharForWord(targetWord), allWords);
  const canSay = (p) => isLegalSyllable(p) && isPronounceable(p, dialectIndex);

  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    // If it's just punctuation/space, skip
    if (!/^[a-zA-Z\u00C0-\u017F\u0300-\u036F\d]+$/.test(token)) continue;

    // Strip diacritics to parse syllable structure
    const strippedToken = token.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
    const parsed = parseSyllable(strippedToken);
    
    // Try generating by replacing parts based on CONFUSABLE
    if (parsed.onset && CONFUSABLE[parsed.onset]) {
      for (const alt of CONFUSABLE[parsed.onset]) {
        const altParsed = { ...parsed, onset: alt };
        if (canSay(altParsed)) {
          // Replace onset in the original token
          const altToken = alt + token.substring(parsed.onset.length);
          const newTokens = [...tokens];
          newTokens[i] = altToken;
          candidates.push(newTokens.join(''));
        }
      }
    }

    // Try replacing nucleus (only if plain ASCII to avoid losing diacritics)
    if (parsed.nucleus && CONFUSABLE[parsed.nucleus] && token === strippedToken) {
      for (const alt of CONFUSABLE[parsed.nucleus]) {
        const altParsed = { ...parsed, nucleus: alt };
        if (canSay(altParsed)) {
          const altToken = parsed.onset + alt + parsed.coda + parsed.tone;
          const newTokens = [...tokens];
          newTokens[i] = altToken;
          candidates.push(newTokens.join(''));
        }
      }
    }

    // Try replacing coda
    if (parsed.coda) {
      const codaKey = parsed.coda + '_coda';
      if (CONFUSABLE[codaKey]) {
        for (const altKey of CONFUSABLE[codaKey]) {
          const altCoda = altKey.replace('_coda', '');
          const altParsed = { ...parsed, coda: altCoda };
          if (canSay(altParsed)) {
            // Replace coda in the original token
            const altToken = token.substring(0, token.length - parsed.coda.length - parsed.tone.length) + altCoda + parsed.tone;
            const newTokens = [...tokens];
            newTokens[i] = altToken;
            candidates.push(newTokens.join(''));
          }
        }
      }
    }
  }

  // Clean up and distinct (also exclude all legal readings of targetWord)
  candidates = [...new Set(candidates)].filter(c => c !== pinyin && !isLegalReading(c));

  // If we don't have enough, pad with pinyin of random real words with same syllable count
  if (candidates.length < 3) {
    const targetSyllables = tokens.filter(t => /^[a-zA-Z\u00C0-\u017F\u0300-\u036F\d]+$/.test(t)).length;
    const paddingPool = allWords.filter(w => {
      const wPinyin = w.客語標音_顯示 || w.標音;
      if (!wPinyin || wPinyin === pinyin || isLegalReading(wPinyin)) return false;
      const wTokens = wPinyin.match(/([a-zA-Z\u00C0-\u017F\u0300-\u036F\d]+|[^a-zA-Z\u00C0-\u017F\u0300-\u036F\d]+)/g) || [wPinyin];
      const wSyllables = wTokens.filter(t => /^[a-zA-Z\u00C0-\u017F\u0300-\u036F\d]+$/.test(t)).length;
      return wSyllables === targetSyllables;
    });

    // Pick random padding
    const paddings = getRandomItems(paddingPool, 10).map(w => w.客語標音_顯示 || w.標音);
    for (const pad of paddings) {
      if (!candidates.includes(pad) && !isLegalReading(pad)) {
        candidates.push(pad);
        if (candidates.length >= 3) break;
      }
    }
  }

  // Still not enough? pad with random
  if (candidates.length < 3) {
    const paddingPool = allWords.filter(w => {
      const wPinyin = w.客語標音_顯示 || w.標音;
      return wPinyin && wPinyin !== pinyin && !isLegalReading(wPinyin);
    });
    const paddings = getRandomItems(paddingPool, 10).map(w => w.客語標音_顯示 || w.標音);
    for (const pad of paddings) {
      if (!candidates.includes(pad) && !isLegalReading(pad)) {
        candidates.push(pad);
        if (candidates.length >= 3) break;
      }
    }
  }

  return getRandomItems(candidates, 3);
}

/**
 * Generate a game session (10 questions)
 */
// 依編號（單元-序）數字比較兩個詞，讓 1-2 排在 1-10 前面。
function compareByWordId(a, b) {
  const aParts = (a['編號'] || a['序號'] || '').toString().split('-');
  const bParts = (b['編號'] || b['序號'] || '').toString().split('-');
  const a0 = parseInt(aParts[0], 10) || 0;
  const b0 = parseInt(bParts[0], 10) || 0;
  if (a0 !== b0) return a0 - b0;
  const a1 = parseInt(aParts[1], 10) || 0;
  const b1 = parseInt(bParts[1], 10) || 0;
  return a1 - b1;
}

/**
 * Generate a game session (10 questions)
 *
 * 兩步式出題（B 案）：先選「詞」，再為每個詞「配題型」。
 * 這樣「順序/新舊配比」兩軸只看詞的 |m 進度，不會被題型解鎖狀態污染
 * （舊作法把 word×type 全丟同一組池，導致題型變成新舊狀態的副產品）。
 */
async function generateGameSession(dialect, dataVarName, { orderMode = 'random', mixMode = 'reviewFirst', types = ['m'], reviewOnly = false } = {}) {
  const allWords = getWordsForDialectAndLevel(dialect, dataVarName);

  if (allWords.length === 0) {
    throw new Error(`無法取得詞彙資料（${dataVarName}），請確定資料庫已載入。`);
  }

  if (typeof beginFamiliarityBatch === 'function') {
    beginFamiliarityBatch();
  }
  // 學習進度一局淨讀一擺（見 game-progress.js 个 beginProgressBatch）
  if (typeof beginProgressBatch === 'function') {
    beginProgressBatch();
  }

  try {
    const todayEpochDay = Math.floor(Date.now() / 86400000);

  // ── 第一步：只選「詞」──────────────────────────────
  // 每個詞的新舊狀態一律以 |m（錨點題型）的進度為準。
  const wordsWithMAll = await Promise.all(allWords.map(async w => {
    const mProgress = await getProgress(w.progressKey); // w.progressKey 尾碼即 |m
    return { word: w, mProgress };
  }));

  // 錨點規則的必然結果：未學過 |m 的詞「只能出 |m」。
  // 所以若使用者沒勾 |m（例如只勾拼音），那些未解鎖的新詞這一局根本無題可出，
  // 必須先從候選池剔除——否則第一步（尤其 newFirst）會挑一堆新詞，結果被迫全出 |m，
  // 造成「只勾拼音卻一直出詞義」。
  // 【一律保留所有詞，含未見過的新詞】——「認識新詞（|m 初見）」是不可關的地基。
  // 過去為了「不勾 m 就別出 m」而把新詞整批剔除，導致：只勾克漏字/拼音時，
  // 已解鎖的詞就那幾個、永遠出不了新詞 → 同一批詞一直重複（徐煥昇先生回報的極端案例）。
  // 修正：新詞照常進場，配題型時錨點規則自然讓它出 |m 初見（不受勾選影響）；
  // 題型勾選只作用在「已解鎖詞的複習形式」上。
  const wordsWithM = wordsWithMAll;

  if (wordsWithM.length === 0) {
    throw new Error('這個腔級目前沒有可出題的詞彙。');
  }

  // 一局題數：以「可用的詞」為上限。
  const MAX_QUESTIONS = Math.min(10, wordsWithM.length);
  const REVIEW_CAP = 15; // 純復習模式个一局題數

  // 套用熟悉度修正計算有效到期日
  const getEffectiveDue = (x) => {
    if (!x.mProgress) return Infinity;
    const itemKey = x.word.progressKey ? x.word.progressKey.replace(/\|.*$/, '') : '';
    return typeof getAdjustedDue === 'function'
      ? getAdjustedDue(x.mProgress.due, x.mProgress.interval, itemKey, todayEpochDay)
      : x.mProgress.due;
  };

  const dueWords = wordsWithM.filter(x => x.mProgress && getEffectiveDue(x) <= todayEpochDay);
  const unseenWords = wordsWithM.filter(x => !x.mProgress);
  const notDueAll = wordsWithM.filter(x => x.mProgress && getEffectiveDue(x) > todayEpochDay);
  
  // 「今天已復習過」的詞（SM-2 反推：最後復習日 = due - interval）排到最後一池，
  // 否則「循序＋無到期詞」時 notDue 湊數池永遠從編號最小取，每一局都從 1-1 重考同一批。
  const reviewedToday = x => (x.mProgress.due - x.mProgress.interval) === todayEpochDay;
  
  // 湊數池過濾：排除 interval > 30 天的長天期熟詞，避免精熟詞被反覆抓來墊底
  const paddingCandidates = notDueAll.filter(x => x.mProgress.interval <= 30);
  const notDueWords = paddingCandidates.filter(x => !reviewedToday(x));
  const reviewedTodayWords = paddingCandidates.filter(reviewedToday);

  // orderMode 決定「每一池怎麼取」：循序=依編號取前面；隨機=亂數取。
  const takeFromPool = (pool, needed, isPadding = false) => {
    if (needed <= 0 || pool.length === 0) return [];
    if (orderMode === 'sequential') {
      if (isPadding) {
        // 湊數池即使在循序模式，也改為優先取「離有效到期日較近」的詞 (due 由小到大)，
        // 避免永遠抓編號最小的詞 (如 1-1) 造成惡性循環。
        return [...pool].sort((a, b) => getEffectiveDue(a) - getEffectiveDue(b)).slice(0, needed);
      }
      return [...pool].sort((a, b) => compareByWordId(a.word, b.word)).slice(0, needed);
    }
    return getRandomItems(pool, Math.min(pool.length, needed));
  };

  // 配對（a）係另外一關，用 picked 以外个詞，毋參加逐詞配題型（見下背「配對小關」）
  const wordTypes = (types || ['m']).filter(t => t !== 'a');
  const wantPairStage = (types || []).includes('a');

  // 有沒有勾「副題型」（m 以外）？有的話，復習優先時要讓「已解鎖詞用副題型再練」贏過「灌新詞」。
  const hasSubType = wordTypes.some(t => t !== 'm');

  let picked = [];

  // 【升級】純復習/提早復習模式：
  // 1. 優先出今日到期/逾期詞卡（due <= today，欠越久越先還）。
  // 2. 若今日到期詞不夠 15 題（或為 0），自動從未到期詞（notDueWords，按 due 由小到大排：明天→後天...）補足至 15 題，實現提早復習！
  // 3. 只有在兩者皆無時才拋出提示。
  if (reviewOnly) {
    const sortedDue = [...dueWords].sort((a, b) => getEffectiveDue(a) - getEffectiveDue(b));
    picked = sortedDue.slice(0, Math.min(REVIEW_CAP, sortedDue.length));

    if (picked.length < REVIEW_CAP) {
      // notDueWords 已排除 interval > 30 與今日已復習詞，依有效 due 由小到大排序（先抓明天→後天...）
      const sortedNotDue = [...notDueWords].sort((a, b) => getEffectiveDue(a) - getEffectiveDue(b));
      const needed = REVIEW_CAP - picked.length;
      picked = picked.concat(sortedNotDue.slice(0, needed));
    }

    if (picked.length === 0) {
      if (reviewedTodayWords.length > 0) {
        throw new Error('今晡日這隻腔級个待復習詞都復習忒吔！做得去學新詞或換其他腔級搞喔。');
      }
      throw new Error('目前沒有到期或即將到期要復習的詞，去學新詞或換一級吧！');
    }
    // ↓ 跳過原本的 order/池組合與 padding，直接進「第二步：配題型」。
  } else {
    // mixMode 決定「抽取優先序」；今天復習過的一律墊底。
    // reviewFirst + 有勾副題型：到期詞 → 【已解鎖未到期詞（可出副題型鞏固）】→ 新詞 → 今日已復習。
    //   把 notDueWords 排在 unseenWords 前，避免「解鎖詞少、到期詞不夠」時整局被新詞 |m 灌滿、
    //   副題型（拼音/克漏字…）搶不到主格（20260714 回報：復習卻像衝新進度、拼音幾乎不出）。
    // reviewFirst + 只勾 |m：維持舊序（新詞優先於未到期），照常細水推新詞。
    let order;
    if (mixMode === 'reviewFirst') {
      order = hasSubType
        ? [dueWords, notDueWords, unseenWords, reviewedTodayWords]
        : [dueWords, unseenWords, notDueWords, reviewedTodayWords];
    } else {
      order = [unseenWords, dueWords, notDueWords, reviewedTodayWords];
    }

    for (const pool of order) {
      if (picked.length >= MAX_QUESTIONS) break;
      const isPadding = (pool === notDueWords || pool === reviewedTodayWords);
      picked = picked.concat(takeFromPool(pool, MAX_QUESTIONS - picked.length, isPadding));
    }
  }

  // Debug：每局出題的池狀態與選詞結果（含 due 反推的最後複習日），供排查排程問題
  console.info(
    `[HakSpring Game] v${QUESTION_GEN_VERSION} 池狀態｜到期:${dueWords.length} 未見:${unseenWords.length} ` +
    `未到期:${notDueWords.length} 今日已複習:${reviewedTodayWords.length}｜${orderMode}/${mixMode}/[${(types || []).join(',')}]`
  );
  console.info('[HakSpring Game] 選詞:', picked.map(x => {
    const p = x.mProgress;
    return `${x.word.編號}(${p ? `due:${p.due - todayEpochDay > 0 ? '+' : ''}${p.due - todayEpochDay}天` : '新'})`;
  }).join(' '));

  // ── 音節卡池（types 含 'p' 時正出，佔在總題數內）──
  // 原本純復習 7 題（大約佔一半，平哥 20261212 定）；加了組音節、打拼音後拼音類忒多，
  // 平哥 20261213 定純復習也降到 5 題。
  const MAX_SYLLABLE_QUESTIONS = 5;
  let syllableQuestions = [];
  if ((types || ['m']).includes('p')) {
    const learnedEntries = wordsWithM.filter(x => x.mProgress);
    if (learnedEntries.length > 0) {
      const cap = Math.min(MAX_SYLLABLE_QUESTIONS, picked.length);
      if (cap > 0) {
        syllableQuestions = await selectSyllableQuestionsForSession(
          learnedEntries,
          allWords,
          todayEpochDay,
          cap
        );
        if (syllableQuestions.length > 0) {
          // 音節題佔在原本个題數內：一般局 10 題、純復習 15 題
          const keepWords = Math.max(0, (reviewOnly ? REVIEW_CAP : MAX_QUESTIONS) - syllableQuestions.length);
          if (picked.length > keepWords) {
            picked = picked.slice(0, keepWords);
          }
        }
      }
    }
  }

  // 最終排序：循序=依編號；隨機=洗牌讓新舊交錯。
  if (orderMode === 'sequential') {
    picked.sort((a, b) => compareByWordId(a.word, b.word));
  } else {
    for (let i = picked.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [picked[i], picked[j]] = [picked[j], picked[i]];
    }
  }

  // ── 第二步：為每個詞「配呈現形式（題型）」──────────────
  // 一詞一卡制：SM-2 排程只有詞卡（|m key）一條，題型是「這次複習用哪種形式提取」。
  // 形式選擇＝「勾選題型中 typeReps 最少者」（同分隨機）——長期自動均衡，不需權重骰子。
  // 錨點規則不變：無詞卡紀錄的新詞，第一次一定出 |m（先認識它）。
  // 每局每種題型設上限（平哥 20261213 定）：新題型（如打拼音）所有舊詞个次數都係 0，
  // 淨看「練最少」會歸局都派去佢；上限到了就改出下一個練最少个題型，全部到頂正毋管上限。
  const session = [];
  const selected = wordTypes.length ? wordTypes : ['m'];
  // 字卡排序要先載斷好詞个例句（判資格係同步个）
  if (selected.includes('o')) await ensureSentenceCardsFor(picked.map(x => x.word));
  const wordTypeCount = Math.max(1, selected.filter(t => t !== 's').length);
  const perTypeCap = Math.max(2, Math.ceil(picked.length / wordTypeCount));
  const roundTypeCounts = {};
  const underCap = list => {
    const open = list.filter(t => (roundTypeCounts[t] || 0) < perTypeCap);
    return open.length > 0 ? open : list;
  };
  // 配題型照亂數順序行，免得上限先填滿个題型歸堆排在局頭（題目順序照舊係 picked 个順序）
  const assignOrder = picked.map((_, i) => i);
  for (let i = assignOrder.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [assignOrder[i], assignOrder[j]] = [assignOrder[j], assignOrder[i]];
  }
  const assigned = new Array(picked.length);
  for (const idx of assignOrder) {
    const { word: target, mProgress } = picked[idx];
    let chosenType;
    let typeRepFloor = 0;
    if (!mProgress) {
      chosenType = 'm'; // 新詞：先認識
    } else {
      const eligibleTypes = selected.filter(t => isEligibleForType(target, t));
      chosenType = eligibleTypes.length > 0 ? pickLeastPracticedType(underCap(eligibleTypes), mProgress) : 'm';
      typeRepFloor = getTypeRepFloor(eligibleTypes, chosenType, mProgress);
    }
    roundTypeCounts[chosenType] = (roundTypeCounts[chosenType] || 0) + 1;

    let clozeSentence = null;
    let clozeTarget = null;
    if (chosenType === 'c') {
      clozeTarget = cleanClozeWord(target.客家語);
      const sentences = target.例句.split('<br>').map(s => s.trim()).filter(Boolean);
      const validSentences = sentences.filter(s => s.includes(clozeTarget));
      const chosenSent = validSentences[Math.floor(Math.random() * validSentences.length)];
      clozeSentence = chosenSent.replaceAll(clozeTarget, '____');
    }

    assigned[idx] = {
      targetWord: target,
      options: buildOptionsForType(target, chosenType, allWords),
      isNew: !mProgress,
      type: chosenType,
      typeRepFloor,
      clozeSentence,
      clozeTarget,
      ...(chosenType === 'r' ? pickReadMark(target) : {}),
      ...(chosenType === 'o' ? pickSentenceOrder(target) : {})
    };
  }
  session.push(...assigned);

  // ── 加強版種植期：新詞同局連發 ─────────────────────
  // 模擬 Memrise planting：新詞在同一局內出現兩次——前段 |m 認識它，
  // 隔幾題後再用另一種勾選形式（如 |p）馬上提取一次，趁短期記憶還熱強化同一條 trace。
  // 連發題標 isPlanting：答對時不推進 SM-2（只記 typeReps），避免同日雙重加速排程；答錯照樣 again。
  const MAX_PLANTING = 5; // 一局最多加開 5 題，避免全新詞時局長爆到 20
  const PLANTING_GAP = 3; // 與 |m 題至少隔幾題
  // 打拼音（k）愛記得歸隻詞个音，頭擺看著个詞毋好同局就考，留後擺復習正出
  // 例句標詞（r）考个係華語義，頭前 m 題正看過，同局再考無意思，也留後擺正出
  // 字卡排序（o）愛熟這隻詞正排得出句仔，新詞同局也毋考（打字題構思：當進階題）
  const otherTypes = wordTypes.filter(t => t !== 'm' && t !== 'k' && t !== 'r' && t !== 'o');
  if (otherTypes.length > 0) {
    let planted = 0;
    for (let i = 0; i < session.length && planted < MAX_PLANTING; i++) {
      const q = session[i];
      if (!q.isNew || q.type !== 'm' || q.isPlanting) continue;
      const eligibleOtherTypes = otherTypes.filter(t => isEligibleForType(q.targetWord, t));
      if (eligibleOtherTypes.length === 0) continue;
      const followType = pickLeastPracticedType(underCap(eligibleOtherTypes), null);
      roundTypeCounts[followType] = (roundTypeCounts[followType] || 0) + 1;
      
      let clozeSentence = null;
      let clozeTarget = null;
      if (followType === 'c') {
        clozeTarget = cleanClozeWord(q.targetWord.客家語);
        const sentences = q.targetWord.例句.split('<br>').map(s => s.trim()).filter(Boolean);
        const validSentences = sentences.filter(s => s.includes(clozeTarget));
        const chosenSent = validSentences[Math.floor(Math.random() * validSentences.length)];
        clozeSentence = chosenSent.replaceAll(clozeTarget, '____');
      }

      const followUp = {
        targetWord: q.targetWord,
        options: buildOptionsForType(q.targetWord, followType, allWords),
        isNew: false,
        type: followType,
        isPlanting: true,
        clozeSentence,
        clozeTarget
      };
      session.splice(Math.min(i + 1 + PLANTING_GAP, session.length), 0, followUp);
      planted++;
    }
  }

  // 將音節卡混入本局（音節卡不做 planting）
  if (syllableQuestions.length > 0) {
    if (orderMode === 'sequential') {
      // 均勻穿插於本局後段
      const step = Math.max(1, Math.floor(session.length / (syllableQuestions.length + 1)));
      syllableQuestions.forEach((sq, idx) => {
        const pos = Math.min((idx + 1) * step + idx, session.length);
        session.splice(pos, 0, sq);
      });
    } else {
      for (const sq of syllableQuestions) {
        const pos = Math.floor(Math.random() * (session.length + 1));
        session.splice(pos, 0, sq);
      }
    }
  }

  // ── 配對小關（看板 C1 階段 2）：一局一關，用這局無出著个已學詞 ──
  // 先揀到期个（欠越久越先），無夠正用未到期个（同上背湊數池共樣：排除 interval > 30、今晡日復習過个）。
  if (wantPairStage) {
    // 候選：學過个詞全部做得上桌。這局無出著个先（到期 → 未到期 → 今晡復習過 → 長天期熟詞），
    // 湊毋夠正用這局出過个詞。未到期个詞一擺就配著淨記題型次數、毋推 SM-2（見 game-ui.js savePairStageProgress）。
    // 20261215 平哥回報玩兩三局都無出：舊版淨用這局以外个到期／30 日內未到期詞，今晡玩過幾局後就湊毋夠 4 隻。
    const usedKeys = new Set(picked.map(x => x.word.progressKey));
    const byDue = (a, b) => getEffectiveDue(a) - getEffectiveDue(b);
    const learned = wordsWithM.filter(x => x.mProgress);
    const unused = learned.filter(x => !usedKeys.has(x.word.progressKey));
    const isDue = x => getEffectiveDue(x) <= todayEpochDay;
    const rank = x => isDue(x) ? 0 : (x.mProgress.interval > 30 ? 3 : (reviewedToday(x) ? 2 : 1));
    const ordered = list => [...list].sort((a, b) => (rank(a) - rank(b)) || byDue(a, b));
    const pairPool = ordered(unused).concat(ordered(learned.filter(x => usedKeys.has(x.word.progressKey))));
    const dueByKey = new Map(pairPool.map(x => [x.word.progressKey, isDue(x)]));
    const pairStage = buildPairStage(pairPool.map(x => x.word));
    if (pairStage) {
      pairStage.pairDue = pairStage.pairWords.map(w => !!dueByKey.get(w.progressKey));
      const pos = orderMode === 'sequential'
        ? Math.floor(session.length / 2)
        : Math.floor(Math.random() * (session.length + 1));
      session.splice(pos, 0, pairStage);
    }
  }

  return session;
  } finally {
    if (typeof endFamiliarityBatch === 'function') {
      endFamiliarityBatch();
    }
    if (typeof endProgressBatch === 'function') {
      endProgressBatch();
    }
  }
}

// =====================================================================
// 配對小關（看板 C1 階段 2，Tap the pairs）
// =====================================================================
// 一關 4–5 對，同一套引擎換卡面：客話詞 ↔ 華語義（m）、客話詞 ↔ 拼音（p）、聲音 ↔ 客話詞（l）。
// 平哥 R2：配對係一局裡肚个獨立小關，每一對各記一擺 SM-2（記在該詞个詞卡 |m 上，題型碼 a）。
// 規則：同音字、同詞个其他合法讀音毋好同時上桌（免得兩片都配得著）。
const PAIR_STAGE_MAX = 5;
const PAIR_STAGE_MIN = 4;
const PAIR_FACES = ['m', 'p', 'l', 'lp']; // lp：聲音 ↔ 拼音（平哥 20261215）
const PAIR_MEANING_MAX_CHARS = 20; // 教典个華語義常常係一整句解說，忒長个毋上桌
const PAIR_PINYIN_MAX_SYLLABLES = 3;

function pairWordText(word) {
  return cleanClozeWord(word && word.客家語);
}

function pairMeaningText(word) {
  return String((word && word.華語詞義) || '').trim().replace(/[。．.]+$/, '');
}

function pairPinyinSyllableCount(word) {
  const clean = normalizeReadingForCompare(word.客語標音_顯示 || word.標音 || '');
  return (clean.match(DISPLAY_SYLLABLE_REGEX) || []).length;
}

function isPairFaceEligible(word, face) {
  if (!word || !pairWordText(word)) return false;
  if (face === 'm') {
    const meaning = pairMeaningText(word);
    return meaning.length > 0 && meaning.length <= PAIR_MEANING_MAX_CHARS;
  }
  if (face === 'p') {
    const n = pairPinyinSyllableCount(word);
    return n > 0 && n <= PAIR_PINYIN_MAX_SYLLABLES;
  }
  if (face === 'l') return isEligibleForType(word, 'l');
  if (face === 'lp') return isPairFaceEligible(word, 'p') && isEligibleForType(word, 'l');
  return false;
}

/**
 * 兩隻詞同時上桌會毋會分毋清：同字、讀音（含又讀、【】變體、斜線異讀）有重疊、華語義共樣抑係包來包去。
 */
function pairWordsConflict(a, b) {
  if (pairWordText(a) === pairWordText(b)) return true;
  const ra = getAllLegalPhoneticReadings(a);
  for (const r of getAllLegalPhoneticReadings(b)) {
    if (ra.has(r)) return true;
  }
  return isTooSimilar(pairMeaningText(a), pairMeaningText(b));
}

function shuffledIndices(n) {
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/**
 * 從候選詞（照優先序排好）組一關配對。卡面隨機揀，揀个卡面湊毋夠 PAIR_STAGE_MIN 對就換下一種；
 * 全部湊毋夠就回傳 null（這局無配對關）。
 */
function buildPairStage(candidates, { faces = PAIR_FACES, size = PAIR_STAGE_MAX } = {}) {
  const faceOrder = shuffledIndices(faces.length).map(i => faces[i]);
  for (const face of faceOrder) {
    const chosen = [];
    for (const word of candidates) {
      if (chosen.length >= size) break;
      if (!isPairFaceEligible(word, face)) continue;
      if (chosen.some(other => other.progressKey === word.progressKey || pairWordsConflict(other, word))) continue;
      chosen.push(word);
    }
    if (chosen.length >= PAIR_STAGE_MIN) {
      return {
        type: 'a',
        pairFace: face,
        pairWords: chosen,
        leftOrder: shuffledIndices(chosen.length),
        rightOrder: shuffledIndices(chosen.length),
        targetWord: chosen[0], // 淨分共用欄位（腔級名等）用，毋係考這隻
        options: [],
        isNew: false
      };
    }
  }
  return null;
}

// =====================================================================
// 例句標詞（題型 r，看板 C1 階段 3，Duolingo Read and respond）
// =====================================================================
// 例句裡肚標出這隻詞，揀佢个華語義。位所用字串比對尋，毋使斷詞。
// 淨用這隻詞自家个例句（句音檔、翻譯對得著）；南四縣等括號裡肚个變體字毋算。
const READ_SENTENCE_MAX_CHARS = 40; // 忒長个句仔手機看毋落，毋出
const READ_MARK_OPEN = '\u0001';
const READ_MARK_CLOSE = '\u0002';

function readCleanSentenceLine(line) {
  const raw = String(line || '').replace(/"/g, '').trim();
  if (!raw) return '';
  return (typeof cleanExampleSentence === 'function' ? cleanExampleSentence(raw) : raw).trim();
}

// 句仔裡肚頭一擺出現、又毋在（）括號裡肚个位所；尋無回傳 -1
function findReadMarkIndex(sentence, word) {
  if (!sentence || !word) return -1;
  let from = 0;
  while (from <= sentence.length) {
    const at = sentence.indexOf(word, from);
    if (at < 0) return -1;
    let depth = 0;
    for (let i = 0; i < at; i++) {
      const ch = sentence[i];
      if (ch === '（' || ch === '(') depth++;
      else if ((ch === '）' || ch === ')') && depth > 0) depth--;
    }
    if (depth === 0) return at;
    from = at + 1;
  }
  return -1;
}

/**
 * 這隻詞做得標个例句：[{ sentence, start, end, translation }]，sentence 係清過句首贅詞个單句，translation 係該行个華語翻譯（對毋齊就空）。
 */
function getReadMarkCandidates(word) {
  const target = cleanClozeWord(word && word.客家語);
  if (!target || target.includes('…') || !word.例句) return [];
  const out = [];
  const splitLines = text => String(text || '').split(/<br\s*\/?>|\n/i).map(x => x.trim()).filter(Boolean);
  const exLines = splitLines(word.例句);
  // 翻譯行數摎例句共樣正逐行對；認證資料有兜翻譯無分行，就顯示歸段翻譯；
  // 教典對毋齊个有兜係別條个句仔，該兜就毋顯示翻譯
  const trLines = splitLines(word.翻譯).map(x => x.replace(/"/g, '').trim()).filter(Boolean);
  const aligned = trLines.length === exLines.length;
  const isGip = String(gameWordVarName(word)).startsWith('教典');
  const wholeTr = (!aligned && !isGip) ? trLines.join(' ') : '';
  exLines.forEach((line, i) => {
    const translation = aligned ? trLines[i] : wholeTr;
    // 清過以後一行還可能拆做幾句（「A」、「B」並列个例句），所以清了再切一擺
    for (const part of readCleanSentenceLine(line).split(/<br\s*\/?>/i)) {
      const sentence = part.trim();
      if (!sentence || [...sentence].length > READ_SENTENCE_MAX_CHARS) continue;
      const start = findReadMarkIndex(sentence, target);
      if (start < 0) continue;
      out.push({ sentence, start, end: start + target.length, translation });
    }
  });
  return out;
}

// 華語義就係這隻詞本身（例：發燒＝發燒）：看句仔對字就揀得著，毋出
function readMeaningGivesAway(word) {
  const target = cleanClozeWord(word && word.客家語);
  const meaning = String((word && word.華語詞義) || '').trim().replace(/[。．.]+$/, '');
  return !meaning || (!!target && meaning.includes(target));
}

function isReadMarkEligible(word) {
  if (!word || readMeaningGivesAway(word)) return false;
  return getReadMarkCandidates(word).length > 0;
}

// 出題：隨機揀一句，記句仔摎標記位所（字元 index，含擴充區字个 surrogate）
function pickReadMark(word) {
  const cands = getReadMarkCandidates(word);
  if (cands.length === 0) return {};
  const c = cands[Math.floor(Math.random() * cands.length)];
  return { readSentence: c.sentence, readStart: c.start, readEnd: c.end, readTranslation: c.translation || '' };
}

/**
 * 句仔插標記符（READ_MARK_OPEN／CLOSE），畫面端經過 formatSentenceVariants 以後再換做 <mark>。
 */
function readSentenceWithMarkers(question) {
  const s = question.readSentence || '';
  const a = question.readStart, b = question.readEnd;
  if (!(a >= 0 && b > a && b <= s.length)) return s;
  return s.slice(0, a) + READ_MARK_OPEN + s.slice(a, b) + READ_MARK_CLOSE + s.slice(b);
}

// =====================================================================
// 字卡排序（題型 o，看板 C1 階段 4，Duolingo 例句重組）
// =====================================================================
// 例句先用蘿蔓生菜離線斷好（scripts/segment_example_sentences.js → data/segmented/<腔級>.json），
// 出題時拿這隻詞自家个一句例句，字卡打散，排轉通順个客話句。同一套介面三種題幹（orderMode）：
//   t 譯句：看華語翻譯排客話句；l 聽句：播例句音檔，照順序點字卡；n 排序：無提示，排轉通順。
// 平哥 20261219 決定：一題 3–8 張卡；長句挖一段 3–8 張出（前後毋出）；華語毋斷詞、淨做題幹。
const ORDER_MIN_CARDS = 3;
const ORDER_MAX_CARDS = 8;
const ORDER_PUNCT_RE = /^[，。！？；：、「」『』〈〉《》（）()…—\s"'.,!?;:]+$/;
// 換過 data/segmented 就升這隻版號（瀏覽器快取）
const SENTENCE_CARDS_VERSION = '2026121902';
const sentenceCardsCache = new Map(); // 腔級（dataVarName）→ { items } 抑係 null（尋無）
const sentenceCardsPending = new Map();

function setSentenceCards(varName, data) {
  sentenceCardsCache.set(varName, data && data.items ? data : null);
}

async function loadSentenceCards(varName) {
  if (!varName || sentenceCardsCache.has(varName)) return sentenceCardsCache.get(varName) || null;
  if (sentenceCardsPending.has(varName)) return sentenceCardsPending.get(varName);
  const p = (async () => {
    try {
      if (typeof fetch !== 'function') return null;
      const res = await fetch(`data/segmented/${encodeURIComponent(varName)}.json?v=${SENTENCE_CARDS_VERSION}`);
      setSentenceCards(varName, res.ok ? await res.json() : null);
    } catch (e) {
      console.warn('[HakSpring Game] 例句斷詞載毋著', varName, e);
      setSentenceCards(varName, null);
    } finally {
      sentenceCardsPending.delete(varName);
    }
    return sentenceCardsCache.get(varName) || null;
  })();
  sentenceCardsPending.set(varName, p);
  return p;
}

// 這兜詞用著个腔級全部先載好（出題、判資格係同步个）
async function ensureSentenceCardsFor(words) {
  const names = new Set((words || []).map(w => w && gameWordVarName(w)).filter(Boolean));
  await Promise.all([...names].map(loadSentenceCards));
}

// 主寫法：括號裡肚个並列寫法／注解拿忒（摎斷詞腳本共樣）
function orderMainForm(s) {
  let out = String(s || '');
  for (let k = 0; k < 4; k++) {
    const next = out.replace(/（[^（）]*）|\([^()]*\)/g, '');
    if (next === out) break;
    out = next;
  }
  return out.replace(/\s+/g, '').trim();
}

const isOrderPunct = tok => ORDER_PUNCT_RE.test(tok);

/**
 * 這隻詞做得出个字卡題：[{ tokens, cards, whole, translation, listenable }]
 *   tokens：顯示用（含標點）；cards：字卡（無標點）；whole：係毋係歸句（長句挖段就 false）。
 * 斷詞資料摎現在个例句對毋著（資料改版）就毋出。
 */
function getSentenceOrderCandidates(word) {
  const data = word && sentenceCardsCache.get(gameWordVarName(word));
  const list = data && data.items && data.items[word.編號];
  if (!list || !word.例句) return [];
  const exLines = String(word.例句).split(/<br\s*\/?>|\n/i).map(x => x.trim());
  const nonEmpty = exLines.filter(Boolean);
  const trLines = String(word.翻譯 || '').split(/<br\s*\/?>|\n/i).map(x => x.replace(/"/g, '').trim()).filter(Boolean);
  const aligned = trLines.length === nonEmpty.length;
  const isGip = String(gameWordVarName(word)).startsWith('教典');
  const target = cleanClozeWord(word.客家語);
  const out = [];
  for (const item of list) {
    const l = item.l || 0;
    const p = item.p || 0;
    const parts = readCleanSentenceLine(exLines[l] || '').split(/<br\s*\/?>/i).map(x => x.trim()).filter(Boolean);
    const tokens = String(item.t || '').split(' ').filter(Boolean);
    if (!parts[p] || orderMainForm(parts[p]) !== tokens.join('')) continue; // 資料改過，對毋著
    // Romaine 羅馬字：h 用「/」分卡，摎 tokens 一對一（標點係空）；對毋著就無 ruby
    const hs = typeof item.h === 'string' ? item.h.split('/') : null;
    const romanOf = (hs && hs.length === tokens.length) ? (i => hs[i] || '') : (() => '');
    const trust = item.v === 2 ? 'confirmed' : (item.v === 1 ? 'verified' : 'auto');
    const pairs = tokens.map((t, i) => ({ t, r: romanOf(i) }));
    const cardPairs = pairs.filter(x => !isOrderPunct(x.t));
    const cards = cardPairs.map(x => x.t);
    if (cards.length < ORDER_MIN_CARDS) continue;
    const idx = nonEmpty.indexOf(exLines[l]);
    let translation = '';
    if (parts.length === 1 && idx >= 0) {
      if (aligned) translation = trLines[idx];
      else if (!isGip && nonEmpty.length === 1) translation = trLines.join('');
    }
    const mk = (tokPairs, cPairs, whole, tr, listenable) => ({
      tokens: tokPairs.map(x => x.t),
      cards: cPairs.map(x => x.t),
      romans: cPairs.map(x => x.r),
      trust,
      whole,
      translation: tr,
      listenable
    });
    if (cards.length <= ORDER_MAX_CARDS) {
      out.push(mk(pairs, cardPairs, true, translation, nonEmpty.length === 1 && parts.length === 1));
      continue;
    }
    // 長句：照標點切做小句，3–8 張个小句做得出；全部忒長就挖一段 8 張（有本詞就包本詞）
    const clauses = [];
    let cur = [];
    for (const x of pairs) {
      if (isOrderPunct(x.t)) { if (cur.length) clauses.push(cur); cur = []; } else cur.push(x);
    }
    if (cur.length) clauses.push(cur);
    const fit = clauses.filter(c => c.length >= ORDER_MIN_CARDS && c.length <= ORDER_MAX_CARDS);
    if (fit.length) {
      for (const c of fit) out.push(mk(c, c, false, '', false));
    } else {
      const at = Math.max(0, cards.indexOf(target));
      const start = Math.min(Math.max(0, at - 3), cards.length - ORDER_MAX_CARDS);
      const win = cardPairs.slice(start, start + ORDER_MAX_CARDS);
      out.push(mk(win, win, false, '', false));
    }
  }
  return out;
}

function isSentenceOrderEligible(word) {
  return getSentenceOrderCandidates(word).length > 0;
}

// 這句做得用哪兜題幹
function sentenceOrderModes(word, cand) {
  const modes = ['n'];
  if (cand.whole && cand.translation) modes.push('t');
  if (cand.whole && cand.listenable && gameSentenceAudioUrl(word)) modes.push('l');
  return modes;
}

// 打散字卡：盡量毋好摎原本順序共樣（全部共樣个字卡就無法度）
function shuffleOrderCards(cards) {
  const idx = cards.map((_, i) => i);
  for (let tries = 0; tries < 8; tries++) {
    for (let i = idx.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [idx[i], idx[j]] = [idx[j], idx[i]];
    }
    if (idx.map(i => cards[i]).join('\u0000') !== cards.join('\u0000')) break;
  }
  return idx;
}

/**
 * 出題：隨機揀一句、一種題幹，記字卡打散个順序。
 */
function pickSentenceOrder(word, { mode = null } = {}) {
  const cands = getSentenceOrderCandidates(word);
  if (cands.length === 0) return {};
  // 歸句優先（有翻譯、音檔對得著）；無歸句正用挖段，挖段又以包本詞个優先
  const target = cleanClozeWord(word.客家語);
  const wholes = cands.filter(c => c.whole);
  const withWord = cands.filter(c => c.cards.includes(target));
  let pool = wholes.length ? wholes : (withWord.length ? withWord : cands);
  // 指定題幹（測試頁）：先揀做得出該題幹个句
  if (mode) {
    const ok = cands.filter(c => sentenceOrderModes(word, c).includes(mode));
    if (ok.length) pool = ok;
  }
  const c = pool[Math.floor(Math.random() * pool.length)];
  const modes = sentenceOrderModes(word, c);
  const orderMode = mode && modes.includes(mode) ? mode : modes[Math.floor(Math.random() * modes.length)];
  return {
    orderModes: modes,
    orderTokens: c.tokens,
    orderCards: c.cards,
    orderRomans: c.romans,
    orderTrust: c.trust,
    orderBank: shuffleOrderCards(c.cards),
    orderWhole: c.whole,
    orderTranslation: c.translation,
    orderMode
  };
}

// 對答案：字串共樣就算著（共樣个字卡換位所也算）
function checkSentenceOrder(question, chosenCards) {
  const want = (question.orderCards || []).join('');
  return (chosenCards || []).join('') === want;
}

// ---- 遊戲音檔網址（20261203）----
// 遊戲各題型、各畫面要擺喇叭以前，一律經過這兩個函式，照「這個詞／這句」實際有無音檔決定。
// 教典題目（dataVarName 以「教典」起頭）來源名用 gip，詞音檔另外對照 js/game/gip-audio-missing.js
// （scripts/check_gip_audio_curl.py 實測 404 个編號）；教典資料無例句音檔欄位，constructSentenceAudioUrl 自然回傳 null。
function gameWordVarName(word) {
  if (!word) return '';
  if (word.dataVarName) return word.dataVarName;
  return (word.progressKey && typeof varNameFromProgressKey === 'function') ? varNameFromProgressKey(word.progressKey) : '';
}
function gameAudioSourceName(word) {
  const v = gameWordVarName(word);
  return v.startsWith('教典') ? 'gip' + v : 'cert' + v;
}
let gipAudioMissingSets = null;
function isGipAudioMissing(word) {
  const map = (typeof window !== 'undefined' && window.GIP_AUDIO_MISSING) || null;
  if (!map) return false;
  if (!gipAudioMissingSets) {
    gipAudioMissingSets = {};
    Object.keys(map).forEach(k => { gipAudioMissingSets[k] = new Set(map[k]); });
  }
  const set = gipAudioMissingSets[gameWordVarName(word)];
  return !!(set && set.has(word.編號));
}
function gameWordAudioUrl(word) {
  if (!word || typeof constructWordAudioUrl !== 'function') return null;
  const src = gameAudioSourceName(word);
  if (src.startsWith('gip') && isGipAudioMissing(word)) return null;
  return constructWordAudioUrl(word, src);
}
function gameSentenceAudioUrl(word) {
  if (!word || typeof constructSentenceAudioUrl !== 'function') return null;
  return constructSentenceAudioUrl(word, gameAudioSourceName(word));
}

/**
 * 檢查該詞是否符合指定題型的出題資格
 */
function isEligibleForType(targetWord, type) {
  if (type === 'p') {
    if (!(targetWord.客語標音_顯示 || targetWord.標音)) return false;
    return countDisplaySyllables(targetWord) <= MAX_PINYIN_QUESTION_SYLLABLES;
  }
  if (type === 'c') {
    const cleanWord = cleanClozeWord(targetWord.客家語);
    if (!cleanWord || cleanWord.includes('…')) return false;
    if (!targetWord.例句) return false;
    const sentences = targetWord.例句.split('<br>').map(s => s.trim()).filter(Boolean);
    return sentences.some(s => s.includes(cleanWord));
  }
  if (type === 'l') {
    // 無詞音檔就毋出聽力題（教典對照實測缺漏名單，認證照 NAmedias 等規則）
    if (typeof constructWordAudioUrl === 'function' && !gameWordAudioUrl(targetWord)) return false;
    const tableName = typeof getFullLevelName === 'function' ? getFullLevelName(targetWord.dataVarName) : `cert${targetWord.dataVarName}`;
    const missing = typeof getMissingAudioInfo === 'function' ? getMissingAudioInfo(tableName, targetWord.分類, targetWord.編號) : null;
    if (missing && missing.word === false) return false;
    return true;
  }
  if (type === 'r') return isReadMarkEligible(targetWord);
  if (type === 'o') return isSentenceOrderEligible(targetWord);
  if (type === 'k') {
    // 打拼音題：讀音愛對得齊（才知哪兜拼法算著），主讀最多 3 個音節
    const accepted = getAcceptedSpellings(targetWord);
    return accepted.length > 0 && accepted[0].split(' ').length <= MAX_SPELLING_SYLLABLES;
  }
  return true; // 其他題型預設符合
}

/**
 * 新題型補到最低次數（平哥 20261213 定）：這個詞其他候選題型裡最低个練習次數。
 * 答完時這隻題型个次數若比這低，先補到這，再 +1（見 game-ui.js saveProgressAndNext），
 * 新加个題型（如打拼音）就毋使從 0 追起，出一擺就回歸正常輪流。
 */
function getTypeRepFloor(candidateTypes, chosenType, wordProgress) {
  if (!wordProgress) return 0;
  const typeReps = wordProgress.typeReps || {};
  const repsOf = t => typeReps[t] ?? (t === 'm' ? (wordProgress.reps ?? 0) : 0);
  const others = candidateTypes.filter(t => t !== chosenType).map(repsOf);
  return others.length > 0 ? Math.min(...others) : 0;
}

/**
 * 答完一題後，這隻題型个新練習次數：先補到 floor，再 +1。
 */
function nextTypeRepCount(currentReps, floor) {
  return Math.max(currentReps || 0, floor || 0) + 1;
}

/**
 * 從候選題型中挑「練最少次」的形式（typeReps 最少者，同分隨機）。
 * wordProgress 為 null（新詞或種植連發）時視所有題型皆 0 次。
 */
function pickLeastPracticedType(candidateTypes, wordProgress) {
  if (candidateTypes.length === 1) return candidateTypes[0];
  const typeReps = (wordProgress && wordProgress.typeReps) || {};
  const typeLastGrade = (wordProgress && wordProgress.typeLastGrade) || {};

  // 舊詞卡尚無 typeReps 時，|m 的歷史 reps 就是它的練習次數（遷移前的保險）
  const repsOf = t => typeReps[t] ?? (t === 'm' && wordProgress ? (wordProgress.reps ?? 0) : 0);
  const minReps = Math.min(...candidateTypes.map(repsOf));
  const leastPracticed = candidateTypes.filter(t => repsOf(t) === minReps);

  if (leastPracticed.length === 1) return leastPracticed[0];

  // 練習次數平手時，比較上次評分 (typeLastGrade)，優先挑表現最差的
  // 分數越小代表表現越差，越需要優先出題。未曾有評分視為 0（等同 again，最需練習）。
  const gradeScore = { 'again': 0, 'hard': 1, 'good': 2, 'easy': 3 };
  const scoreOf = t => {
    const grade = typeLastGrade[t];
    return grade ? gradeScore[grade] : 0;
  };

  const minGradeScore = Math.min(...leastPracticed.map(scoreOf));
  const worstGraded = leastPracticed.filter(t => scoreOf(t) === minGradeScore);

  return worstGraded[Math.floor(Math.random() * worstGraded.length)];
}

// 聽力題揀干擾項時，最多抽幾多個候選來算拼音相似度
const LISTENING_CANDIDATE_SAMPLE = 300;

/**
 * 依題型組四個選項（含正解），並洗牌。
 */
function buildOptionsForType(target, type, allWords) {
  let options = [];
  if (type === 'm' || type === 'r') {
    // 例句標詞（r）摎 m 共樣揀華語義，淨題幹換做例句
    options = [target.華語詞義, ...generateDistractors(target, allWords)];
  } else if (type === 'p') {
    const targetPinyin = target.客語標音_顯示 || target.標音;
    options = [targetPinyin, ...generatePinyinDistractors(target, allWords)];
  } else if (type === 'd') {
    options = [target.客家語, ...generateDistractors(target, allWords, '客家語')];
  } else if (type === 'c') {
    const cleanTarget = cleanClozeWord(target.客家語);
    const targetLength = getChineseCharCount(target.客家語);
    const validPool = allWords.filter(w => {
      if (w.progressKey === target.progressKey) return false;
      const cleanW = cleanClozeWord(w.客家語);
      if (!cleanW || cleanW === cleanTarget) return false;
      return countHanChars(cleanW) === targetLength;
    });
    let candidates = validPool.filter(w => target.分類 && w.分類 === target.分類);
    if (candidates.length < 3) {
      candidates = candidates.concat(validPool.filter(w => !candidates.includes(w) && target.詞性1 && w.詞性1 === target.詞性1));
    }
    if (candidates.length < 3) {
      candidates = candidates.concat(validPool.filter(w => !candidates.includes(w)));
    }
    const distractors = [];
    while (distractors.length < 3 && candidates.length > 0) {
      const idx = Math.floor(Math.random() * candidates.length);
      const chosen = candidates.splice(idx, 1)[0];
      const cleanChosen = cleanClozeWord(chosen.客家語);
      if (cleanChosen && !distractors.includes(cleanChosen)) {
        distractors.push(cleanChosen);
      }
    }
    options = [cleanTarget, ...distractors];
  } else if (type === 'k' || type === 'o') {
    // 打拼音題無選項，使用者自家用鍵盤打；字卡排序（o）用字卡，也無選項
    options = [];
  } else if (type === 'l') {
    // 聽力題：傳回整個 word 物件，且干擾項要是音節相同、拼音最相似的字
    // 20260724：改用「客家語」（漢字）計算音節數，避開拼音欄位中
    // 「又讀」「俗音」「小稱變調讀」等資料陷阱。客語一字一音節。
    const countSyllables = (word) => {
      return getChineseCharCount(word.客家語);
    };
    const targetSyllables = countSyllables(target);
    const targetPinyin = target.客語標音_查詢 || '';
    const cleanTarget = cleanClozeWord(target.客家語);

    const pTarget = (targetPinyin).replace(/[\s-]+/g, '');
    const isValidCandidate = (w) => {
      if (w.progressKey === target.progressKey) return false;
      const cleanW = cleanClozeWord(w.客家語);
      if (cleanW === cleanTarget) return false;
      
      const pW = (w.客語標音_查詢 || '').replace(/[\s-]+/g, '');
      if (pW === pTarget) return false;
      
      return true;
    };
    // 音節數共樣个優先；教典一腔有一萬過詞，對歸个詞庫算相似度會卡，所以先隨機抽
    // LISTENING_CANDIDATE_SAMPLE 個再排序。同音節數个毋夠 7 個，正用其他音節數个補。
    const sameSyllable = [];
    const otherSyllable = [];
    allWords.forEach(w => (countSyllables(w) === targetSyllables ? sameSyllable : otherSyllable).push(w));
    const rankBySimilarity = (words) => getRandomItems(words, LISTENING_CANDIDATE_SAMPLE)
      .filter(isValidCandidate)
      .map(word => ({ word, distance: levenshteinDistance(targetPinyin, word.客語標音_查詢 || '') }))
      .sort((a, b) => a.distance - b.distance)
      .map(item => item.word);
    let validPool = rankBySimilarity(sameSyllable);
    if (validPool.length < 7) validPool = validPool.concat(rankBySimilarity(otherSyllable));

    // 取前 7 名隨機抽 3 個
    const topCandidates = validPool.slice(0, 7);
    const distractors = getRandomItems(topCandidates, 3);
    options = [target, ...distractors];
  }
  // Fisher-Yates shuffle
  for (let i = options.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [options[i], options[j]] = [options[j], options[i]];
  }
  return options;
}

// =====================================================================
// 音節卡（|s）引擎：音節表、調類統計、字音對齊、干擾項生成、出題篩選
// =====================================================================

const _syllableIndexCache = {};

function clearSyllableIndexCache() {
  for (const k of Object.keys(_syllableIndexCache)) {
    delete _syllableIndexCache[k];
  }
}

function getDialectCharForWord(word, fallbackDataVarName = '') {
  const vn = String((word && word.dataVarName) || fallbackDataVarName || '');
  if (vn.startsWith('教典')) return vn.charAt(2) || '四';
  if (vn) return vn.charAt(0);
  return '四';
}

function isStopCoda(coda) {
  return coda === 'b' || coda === 'd' || coda === 'g';
}

// 顯示欄比對用：去空白、統一 Unicode 組字形式
function normalizeHppForCompare(s) {
  return String(s || '').trim().toLowerCase().normalize('NFC');
}

const SYLLABLE_QUERY_TOKEN_REGEX = /[a-zA-Z]+\d+/g;

/**
 * 把「客語標音_顯示」照原文順序攤平，逐格跟「客語標音_查詢」核對，得出每一段讀音、每一個字位的音節。
 *
 * 查詢欄會把斜線、括號、【】、又讀／文／白等異讀全部依序展開，格數常比字數多，
 * 所以【絕對毋做得直接取查詢欄前 N 格】（例：饒平「食飯」`shed(shid) pón` → `shed5 shid5 pon24`）。
 *
 * @returns {Array<{note: string, bracket: boolean, matched: boolean, slots: string[][]}>}
 *   slots[i] = 第 i 個字位的音節（第 0 個是主讀，其餘是同字位的斜線／括號異讀）。
 *   matched=false 表示這一段跟查詢欄對不上，不可採用。
 */
function alignReadingSegments(display, query, dialectChar) {
  const qTokens = String(query || '').match(SYLLABLE_QUERY_TOKEN_REGEX) || [];
  const units = String(display || '').match(
    /[\p{Script=Han}「」]+|\s+[\/／]\s+|[\/／]|[【】()（），、；,;]|[a-zA-ZÀ-ɏḀ-ỿ̀-ͯ]+|\s+/gu
  ) || [];

  const segments = [];
  let seg = null;
  let bracket = false;
  let parenDepth = 0;
  let slash = false;
  let qi = 0;
  const open = (note) => {
    seg = { note, bracket, matched: true, slots: [] };
    segments.push(seg);
    slash = false;
  };
  open('');

  for (const u of units) {
    if (/^\p{Script=Han}|^[「」]/u.test(u)) {
      if (parenDepth === 0) open(u);
    } else if (u === '【') { bracket = true; open('');
    } else if (u === '】') { bracket = false; open('');
    } else if (u === '(' || u === '（') { parenDepth++; slash = false;
    } else if (u === ')' || u === '）') { parenDepth = Math.max(0, parenDepth - 1); slash = false;
    } else if (/^\s+[\/／]\s+$/.test(u)) {
      // 前後有空白个斜線＝整詞異讀（例：`ped gò / pag gò`），另開一段
      if (parenDepth === 0) open('');
    } else if (u === '/' || u === '／') { slash = true;
    } else if (/^[，、；,;]$/.test(u)) {
      if (parenDepth === 0) open('');
    } else if (/^\s+$/.test(u)) { slash = false;
    } else {
      const q = qTokens[qi++];
      if (!q || normalizeHppForCompare(numericSyllableToHpp(q, dialectChar)) !== normalizeHppForCompare(u)) {
        seg.matched = false;
        continue;
      }
      const last = seg.slots[seg.slots.length - 1];
      if (parenDepth > 0 || slash) {
        if (last) last.push(q);
      } else {
        seg.slots.push([q]);
      }
      slash = false;
    }
  }
  return segments.filter(x => x.slots.length > 0 || !x.matched);
}

// 調類門檻：資料裡有零星怪調值（例：大埔入聲混著 53），佔比低過門檻个毋算該腔調類。
// 大埔舒聲 35（小稱變調讀）約 0.9%，愛留；入聲个雜質最高約 1.1%，所以入聲門檻較高。
const SHUSHENG_TONE_MIN_SHARE = 0.005;
const RUSHENG_TONE_MIN_SHARE = 0.05;

/**
 * 從該腔已載入的全部資料（認證＋教典）建立合法音節表、調類表（不手寫）與「字→所有合法讀音」表。
 */
function buildDialectSyllableIndex(dialectChar, fallbackWords = []) {
  const levelPrefixes = ['基', '初', '中', '中高', '高'];
  const varNames = [...levelPrefixes.map(lv => `${dialectChar}${lv}`), `教典${dialectChar}`];
  const hasGlobalTables = typeof window !== 'undefined' && varNames.some(vn => window[vn] && Array.isArray(window[vn].content));

  if (hasGlobalTables && _syllableIndexCache[dialectChar]) {
    return _syllableIndexCache[dialectChar];
  }

  const rows = [];
  if (hasGlobalTables) {
    for (const vn of varNames) {
      const tbl = window[vn];
      if (tbl && Array.isArray(tbl.content)) {
        for (const r of tbl.content) rows.push(r);
      }
    }
  }
  if (rows.length === 0 && Array.isArray(fallbackWords)) {
    for (const w of fallbackWords) {
      if (getDialectCharForWord(w, dialectChar) === dialectChar) rows.push(w);
    }
  }

  const parsedAll = new Map();
  const shushengCounts = new Map();
  const rushengCounts = new Map();
  const charReadings = new Map();

  for (const r of rows) {
    const q = (r && r['客語標音_查詢']) ? String(r['客語標音_查詢']) : '';
    for (const tok of (q.match(SYLLABLE_QUERY_TOKEN_REGEX) || [])) {
      let parsed = parsedAll.get(tok);
      if (!parsed) {
        parsed = parseSyllable(tok);
        parsedAll.set(tok, parsed);
      }
      if (parsed.tone) {
        const targetMap = isStopCoda(parsed.coda) ? rushengCounts : shushengCounts;
        targetMap.set(parsed.tone, (targetMap.get(parsed.tone) || 0) + 1);
      }
    }
    // 字→讀音：同一個字在任何詞裡肚个合法讀音（含又讀、文白讀、【】變體）都收
    const hanChars = getCleanHanChars(r && r['客家語']);
    if (hanChars.length === 0) continue;
    for (const seg of alignReadingSegments(r['客語標音_顯示'] || r['標音'], q, dialectChar)) {
      if (!seg.matched || seg.slots.length !== hanChars.length) continue;
      hanChars.forEach((ch, i) => {
        if (!charReadings.has(ch)) charReadings.set(ch, new Set());
        seg.slots[i].forEach(x => charReadings.get(ch).add(x));
      });
    }
  }

  const pickTones = (map, minShare) => {
    const total = [...map.values()].reduce((sum, n) => sum + n, 0);
    return [...map.entries()].filter(e => e[1] / total >= minShare).sort((a, b) => b[1] - a[1]).map(e => e[0]);
  };
  const shushengTones = pickTones(shushengCounts, SHUSHENG_TONE_MIN_SHARE);
  const rushengTones = pickTones(rushengCounts, RUSHENG_TONE_MIN_SHARE);

  // 音節表淨收正規調類个音節，免得怪調值做干擾項（顯示出來會摎正解共樣）
  const syllableSet = new Set();
  const parsedByRaw = new Map();
  for (const [tok, parsed] of parsedAll) {
    if (!(isStopCoda(parsed.coda) ? rushengTones : shushengTones).includes(parsed.tone)) continue;
    syllableSet.add(tok);
    parsedByRaw.set(tok, parsed);
  }

  const index = { dialectChar, syllableSet, parsedByRaw, shushengTones, rushengTones, charReadings };
  addPronounceableSyllables(index);

  if (hasGlobalTables && syllableSet.size > 0) {
    _syllableIndexCache[dialectChar] = index;
  }
  return index;
}

// 聲母後背接个音分類：決定「拼毋拼得」（例：四縣 j q x 淨接 i、z c s 接 ii 毋接 i、ua 類淨接 g k ng）
function glideClassOf(rhyme) {
  if (!rhyme) return '';
  if (rhyme.startsWith('ii')) return 'ii';
  if (/^u[aeo]/.test(rhyme)) return 'u+';
  if (/^i[aeou]/.test(rhyme)) return 'i+';
  return rhyme[0];
}

/**
 * 在索引上補「拼得出來个音節」：資料裡無字也做得當干擾項（例：四縣 gun24），
 * 但係聲母摎後背音个配搭、整隻韻母，都愛該腔至少有兩個音節用著，正毋會生出怪拼法。
 */
function addPronounceableSyllables(index) {
  const bump = (map, key) => map.set(key, (map.get(key) || 0) + 1);
  const onsetGlides = new Map(); // `${onset}|${glide}` -> 音節數
  const rhymes = new Map();      // 韻母 -> 音節數
  const nucleusCodas = new Map(); // 韻腹 -> Set(韻尾)
  const rhymeParts = new Map();
  for (const p of index.parsedByRaw.values()) {
    if (!p.nucleus) continue;
    bump(onsetGlides, `${p.onset}|${glideClassOf(p.nucleus)}`);
    bump(rhymes, p.nucleus + p.coda);
    rhymeParts.set(p.nucleus + p.coda, p);
  }
  for (const [rhyme, n] of rhymes) {
    if (n < 2) continue;
    const { nucleus, coda } = rhymeParts.get(rhyme);
    if (!nucleusCodas.has(nucleus)) nucleusCodas.set(nucleus, new Set());
    nucleusCodas.get(nucleus).add(coda);
  }
  index.onsetGlides = new Set([...onsetGlides].filter(e => e[1] >= 2).map(e => e[0]));
  index.nucleusCodas = nucleusCodas;

  const all = new Map(index.parsedByRaw);
  for (const og of index.onsetGlides) {
    const [onset, glide] = og.split('|');
    for (const [nucleus, codas] of nucleusCodas) {
      if (glideClassOf(nucleus) !== glide) continue;
      for (const coda of codas) {
        for (const tone of (isStopCoda(coda) ? index.rushengTones : index.shushengTones)) {
          const raw = onset + nucleus + coda + tone;
          const parsed = { onset, nucleus, coda, tone, original: raw };
          if (!all.has(raw) && isLegalSyllable(parsed)) all.set(raw, parsed);
        }
      }
    }
  }
  index.candidateByRaw = all;
}

function isPronounceable(parsed, index) {
  return !parsed.nucleus || index.onsetGlides.has(`${parsed.onset}|${glideClassOf(parsed.nucleus)}`);
}

function getCleanHanChars(word) {
  return word ? (cleanClozeWord(word).match(/\p{Script=Han}/gu) || []) : [];
}

/**
 * 將詞的客語漢字與主讀音逐字對齊；字數與音節數對不齊、或顯示欄跟查詢欄核對不上的詞回傳 []。
 */
function extractWordSyllables(word, dialectChar) {
  if (!word || !word['客家語'] || !word['客語標音_查詢']) return [];
  const hanChars = getCleanHanChars(word['客家語']);
  if (hanChars.length === 0) return [];

  const segments = alignReadingSegments(word['客語標音_顯示'] || word['標音'], word['客語標音_查詢'], dialectChar);
  const main = segments[0];
  if (!main || !main.matched || main.bracket || main.slots.length !== hanChars.length) return [];

  // 同詞條其他讀音（又讀、文白讀、【】變體、斜線異讀）一律毋做干擾項；
  // 淨主讀本身个音節（別字位）毋使避
  const mainSyllables = new Set(main.slots.map(s => s[0]));
  const others = (String(word['客語標音_查詢']).match(SYLLABLE_QUERY_TOKEN_REGEX) || []).filter(t => !mainSyllables.has(t));

  return hanChars.map((ch, idx) => ({
    char: ch,
    charIndex: idx,
    syllable: main.slots[idx][0],
    wordSyllables: main.slots.map(s => s[0]),
    dialectChar,
    word,
    isLiterary: main.note === '文',
    excludedSyllables: new Set([...main.slots[idx], ...others])
  }));
}

/**
 * 這個載體字个干擾項黑名單：同詞條異讀＋同一個字在全腔資料裡肚个所有合法讀音。
 */
function getExcludedSyllables(carrier, syllableIndex) {
  const readings = syllableIndex.charReadings.get(carrier.char);
  return readings ? new Set([...carrier.excludedSyllables, ...readings]) : carrier.excludedSyllables;
}

/**
 * 兩個音節差在哪幾類：i 聲母、n 韻腹、c 韻尾、t 聲調。
 */
function diffSyllableCategories(a, b) {
  const x = parseSyllable(a);
  const y = parseSyllable(b);
  const cats = [];
  if (x.onset !== y.onset) cats.push('i');
  if (x.nucleus !== y.nucleus) cats.push('n');
  if (x.coda !== y.coda) cats.push('c');
  if (x.tone !== y.tone) cats.push('t');
  return cats;
}

function getPrimaryOnsets(parsed) {
  const list = [...(parsed.onset === '' ? (ZERO_ONSET_CONFUSABLE || []) : (CONFUSABLE[parsed.onset] || []))];
  if (parsed.onset !== '' && (ZERO_ONSET_CONFUSABLE || []).includes(parsed.onset)) list.push('');
  return list.filter(o => o !== parsed.onset);
}

function getPrimaryNuclei(parsed) {
  const list = (NUCLEUS_CONFUSABLE && NUCLEUS_CONFUSABLE[parsed.nucleus]) || CONFUSABLE[parsed.nucleus] || [];
  return list.filter(n => n !== parsed.nucleus);
}

/**
 * 列出該腔拼得出來个音節裡肚（有字無字都做得），跟正解差 1～maxDiff 類个所有合格干擾項。
 * 塞音尾淨跟塞音尾換、舒聲淨跟舒聲換；毋收黑名單；顯示出來愛跟正解無共樣。
 * score＝換著易混淆个聲母／韻腹（一處 2 分），加上資料裡有這個音節（1 分），越大越先用。
 */
function listSyllableCandidates(syllable, syllableIndex, excludedSyllables, maxDiff) {
  const target = parseSyllable(syllable);
  const isStop = isStopCoda(target.coda);
  const onsets = getPrimaryOnsets(target);
  const nuclei = getPrimaryNuclei(target);
  const correctHpp = numericSyllableToHpp(syllable, syllableIndex.dialectChar);
  const out = [];
  for (const [raw, p] of syllableIndex.candidateByRaw) {
    if (raw === syllable || excludedSyllables.has(raw)) continue;
    if (isStopCoda(p.coda) !== isStop || !p.nucleus !== !target.nucleus) continue;
    const cats = [];
    if (p.onset !== target.onset) cats.push('i');
    if (p.nucleus !== target.nucleus) cats.push('n');
    if (p.coda !== target.coda) cats.push('c');
    if (p.tone !== target.tone) cats.push('t');
    if (cats.length === 0 || cats.length > maxDiff) continue;
    const hpp = numericSyllableToHpp(raw, syllableIndex.dialectChar);
    if (hpp === correctHpp) continue;
    let score = syllableIndex.syllableSet.has(raw) ? 1 : 0;
    if (cats.includes('i') && onsets.includes(p.onset)) score += 2;
    if (cats.includes('n') && nuclei.includes(p.nucleus)) score += 2;
    out.push({ raw, cats, score });
  }
  return out;
}

// 洗牌後照 score 由大到細排（同分維持隨機）：易混淆个先用，無夠正用其他音補
function shuffleByScore(cands) {
  return getRandomItems(cands, cands.length).sort((a, b) => b.score - a.score);
}

// 複元音拆做「主要元音＋元音韻尾」，鼻化韻拆做「主要元音＋nn」，韻尾題正知愛換哪一截
function splitVowelTail(nucleus) {
  const m = /^(i?a|i?e|ee|i?o|ua|iu|u)(i|u)$/.exec(nucleus) || /^(.+?)(nn)$/.exec(nucleus);
  return m && nucleus !== 'iu' ? { core: m[1], tail: m[2] } : { core: nucleus, tail: '' };
}

// 舒聲、入聲調值無共樣，但調符相同（例：四縣 55／5 都無調符、31／2 都係 `）就算同調
function toneMarkOf(tone, dialectChar) {
  return numericSyllableToHpp('a' + tone, dialectChar);
}

/**
 * 韻尾題个干擾項（平哥 20261212 R3 定），分三種：
 *   nasal 換別個鼻音尾；stop 換塞音尾（該腔有同調符个調正做得）；
 *   open  收掉韻尾、換元音韻尾，開尾韻另外做得換別個母音。
 * @returns {Array<{raw: string, kind: string, score: number}>}
 */
function listCodaCandidates(syllable, syllableIndex, excludedSyllables) {
  const target = parseSyllable(syllable);
  if (!target.nucleus) return []; // 成音節鼻音（毋、五）無韻尾好換
  const { dialectChar, nucleusCodas, syllableSet } = syllableIndex;
  const { core, tail } = target.coda ? { core: target.nucleus, tail: '' } : splitVowelTail(target.nucleus);
  const mark = toneMarkOf(target.tone, dialectChar);
  const tonesFor = (coda) => isStopCoda(coda) === isStopCoda(target.coda)
    ? [target.tone]
    : (isStopCoda(coda) ? syllableIndex.rushengTones : syllableIndex.shushengTones).filter(t => toneMarkOf(t, dialectChar) === mark);
  const out = new Map();
  const add = (kind, nucleus, coda, score) => {
    for (const tone of tonesFor(coda)) {
      const raw = target.onset + nucleus + coda + tone;
      const parsed = { onset: target.onset, nucleus, coda, tone };
      if (raw === syllable || out.has(raw) || excludedSyllables.has(raw)) continue;
      if (!isLegalSyllable(parsed) || !isPronounceable(parsed, syllableIndex)) continue;
      out.set(raw, { raw, kind, score: score + (syllableSet.has(raw) ? 1 : 0) });
    }
  };
  const isOpen = (nucleus) => nucleusCodas.has(nucleus) && nucleusCodas.get(nucleus).has('');

  // 這個主要元音在該腔有帶鼻音尾／塞音尾个韻，就三個尾都做得用（無字个 gum 也算）
  const codas = nucleusCodas.get(core) || new Set();
  for (const [kind, list] of [['nasal', ['m', 'n', 'ng']], ['stop', ['b', 'd', 'g']]]) {
    if (!list.some(c => codas.has(c))) continue;
    for (const c of list) add(kind, core, c, codas.has(c) ? 2 : 0);
  }
  for (const t of ['', 'i', 'u']) {
    if (isOpen(core + t)) add('open', core + t, '', 2);
  }
  // 開尾韻：換別個母音
  if (!target.coda) {
    const near = getPrimaryNuclei(target);
    for (const nucleus of nucleusCodas.keys()) {
      if (isOpen(nucleus)) add('open', nucleus, '', near.includes(nucleus) ? 2 : 0);
    }
  }
  return [...out.values()];
}

function buildCodaDistractors(syllable, syllableIndex, excludedSyllables) {
  const pool = shuffleByScore(listCodaCandidates(syllable, syllableIndex, excludedSyllables));
  const { coda } = parseSyllable(syllable);
  // 同種韻尾先出兩個，再來正出別種；開尾韻就各種都出
  const order = isStopCoda(coda) ? ['stop', 'stop', 'nasal', 'open']
    : coda ? ['nasal', 'nasal', 'open', 'stop']
      : ['nasal', 'open', 'stop', 'nasal'];
  const chosen = [];
  for (const kind of [...order, null, null, null]) {
    if (chosen.length >= 3) break;
    const i = pool.findIndex(c => !kind || c.kind === kind);
    if (i >= 0) chosen.push(pool.splice(i, 1)[0].raw);
  }
  return chosen;
}

function buildSingleCategoryDistractors(syllable, category, syllableIndex, excludedSyllables = new Set()) {
  if (category === 'c') return buildCodaDistractors(syllable, syllableIndex, excludedSyllables);
  const cands = listSyllableCandidates(syllable, syllableIndex, excludedSyllables, 1).filter(c => c.cats[0] === category);
  const chosen = shuffleByScore(cands).slice(0, 3).map(c => c.raw);
  if (chosen.length === 0 || chosen.length >= 3) return chosen;
  const wider = shuffleByScore(listSyllableCandidates(syllable, syllableIndex, excludedSyllables, 2));
  const { coda, tone } = parseSyllable(syllable);
  if (category === 't' && isStopCoda(coda)) {
    // 入聲淨有兩個調：隨機揀「換兩個聲母」抑係「換兩個韻腹」來補（平哥 20261212 定）。
    // 補个兩個選項一個同正解共調、一個無共調，免得看哪個調較多就猜著
    for (const cat of getRandomItems(['i', 'n'], 2)) {
      const pool = wider.filter(c => c.cats.includes(cat) && c.cats.every(x => x === cat || x === 't'));
      const same = pool.find(c => parseSyllable(c.raw).tone === tone);
      const other = pool.find(c => c.cats.includes('t') && (!same || diffSyllableCategories(same.raw, c.raw).includes(cat)));
      if (same && other) return [...chosen, same.raw, other.raw];
    }
    return chosen;
  }
  // 淨換一處湊毋滿三個（例：四縣 jim 淨有 jiam、jiem；海陸「堵」有三個合法調），
  // 就用「這類再加換一處」个補；聲母、韻腹題加換个毋動著聲調
  const extra = wider.filter(c => c.cats.length === 2 && c.cats.includes(category) && (category === 't' || !c.cats.includes('t')));
  chosen.push(...extra.slice(0, 3 - chosen.length).map(c => c.raw));
  return chosen;
}

function getApplicableSyllableCategories(syllable, syllableIndex, excludedSyllables = new Set()) {
  const cands = listSyllableCandidates(syllable, syllableIndex, excludedSyllables, 1);
  return ['i', 'n', 'c', 't'].filter(cat => cat === 'c'
    ? listCodaCandidates(syllable, syllableIndex, excludedSyllables).length > 0
    : cands.some(c => c.cats[0] === cat));
}

/**
 * 詞音題：整詞淨換一個音節个聲母、韻腹抑係韻尾，換哪個字、哪一類輪流來。
 * 讀音有異讀、抑係字音對毋齊个詞回傳 []。
 */
function buildWordSyllableSwaps(word, allWords, tokens) {
  const dialectChar = getDialectCharForWord(word);
  const items = extractWordSyllables(word, dialectChar);
  const slots = tokens.map((t, i) => i).filter(i => /^[a-zA-Z\u00C0-\u024F\u1E00-\u1EFF\u0300-\u036F]+$/.test(tokens[i]));
  if (items.length === 0 || items.length !== slots.length) return [];
  const index = buildDialectSyllableIndex(dialectChar, allWords);
  const groups = [];
  items.forEach((item, i) => {
    const excluded = getExcludedSyllables(item, index);
    for (const cat of ['i', 'n', 'c']) {
      const swaps = buildSingleCategoryDistractors(item.syllable, cat, index, excluded).map(raw => {
        const next = [...tokens];
        next[slots[i]] = numericSyllableToHpp(raw, dialectChar);
        return next.join('');
      });
      if (swaps.length > 0) groups.push(swaps);
    }
  });
  const order = getRandomItems(groups, groups.length);
  const out = [];
  for (let round = 0; round < 3; round++) {
    for (const g of order) if (g[round] && !out.includes(g[round])) out.push(g[round]);
  }
  return out;
}

/**
 * 混合題：三個干擾項各改 1～2 類，合起來涵蓋所有適用類別。
 * 每擺揀「會補著最多還無涵蓋个類別」个候選；同分就揀較易混淆个。
 */
function buildMixedSyllableDistractors(syllable, applicableCats, syllableIndex, excludedSyllables = new Set()) {
  const pool = shuffleByScore(
    listSyllableCandidates(syllable, syllableIndex, excludedSyllables, 2)
      .filter(c => c.cats.every(cat => applicableCats.includes(cat)))
  );
  const missing = new Set(applicableCats);
  const chosen = [];
  while (chosen.length < 3 && pool.length > 0) {
    const gain = c => c.cats.filter(cat => missing.has(cat)).length;
    let best = 0;
    for (let i = 1; i < pool.length; i++) {
      if (gain(pool[i]) > gain(pool[best])) best = i;
    }
    const [picked] = pool.splice(best, 1);
    picked.cats.forEach(cat => missing.delete(cat));
    chosen.push(picked.raw);
  }
  return chosen;
}

function buildSyllableDistractors(syllable, category, applicableCats, syllableIndex, excludedSyllables = new Set()) {
  if (category === 'x') {
    return buildMixedSyllableDistractors(syllable, applicableCats, syllableIndex, excludedSyllables);
  }
  return buildSingleCategoryDistractors(syllable, category, syllableIndex, excludedSyllables);
}

// =====================================================================
// 組音節題（看板 C1 階段 1）：混合題个新形式
// =====================================================================

const COMPOSE_CATS = ['i', 'n', 'c', 't'];
const COMPOSE_MAX_PARTS = 6; // 頭、腹、尾逐組最多 6 張卡（2×3，平哥 20261212 R2）

function syllablePartOf(parsed, cat) {
  return { i: parsed.onset, n: parsed.nucleus, c: parsed.coda, t: parsed.tone }[cat];
}

// 調符（HPP）對應个獨立字元：卡面用；無調符个調（55、5…）用空心圓
const TONE_GLYPH_BY_COMBINING = { '́': 'ˊ', '̌': 'ˇ', '̀': 'ˋ', '̂': 'ˆ', '̄': 'ˉ' };
const TONE_COMBINING_BY_GLYPH = { 'ˊ': '́', 'ˇ': '̌', 'ˋ': '̀', 'ˆ': '̂', 'ˉ': '̄' };
const TONE_GLYPH_NONE = '○';

function toneGlyphOf(tone, dialectChar) {
  const hpp = numericSyllableToHpp(`a${tone}`, dialectChar).normalize('NFD');
  const mark = [...hpp].find(ch => TONE_GLYPH_BY_COMBINING[ch]);
  return mark ? TONE_GLYPH_BY_COMBINING[mark] : TONE_GLYPH_NONE;
}

/**
 * 組音節題个卡組。框照答案个音節結構出：無聲母就無頭框、無韻尾就無尾框，聲調框一定有。
 * 頭、腹、尾逐組最多 6 張（正解＋干擾），聲調卡係這隻調類（舒聲／入聲）全部个調符。
 * 任何錯个組法都毋會組出這隻字別个合法讀音，也毋會顯示摎正解共樣。
 * @returns {{cats: string[], correct: Object, parts: Object, toneGlyphs: Object}|null}
 *   cats：有框个類（i 頭、n 腹、c 尾、t 調）；toneGlyphs：調值→卡面調符
 */
function buildSyllableComposeBank(syllable, syllableIndex, excludedSyllables = new Set(), perCat = COMPOSE_MAX_PARTS - 1) {
  const target = parseSyllable(syllable);
  if (!target.tone) return null;
  const dChar = syllableIndex.dialectChar;
  const cats = COMPOSE_CATS.filter(cat => cat === 't' || syllablePartOf(target, cat) !== '');
  const correct = {};
  for (const cat of cats) correct[cat] = syllablePartOf(target, cat);
  const stop = isStopCoda(target.coda);
  const syllabicNasal = target.nucleus === '';

  // 聲調卡：這隻調類全部个調，同調符个淨留一隻（正解優先）
  const tonePool = ((stop ? syllableIndex.rushengTones : syllableIndex.shushengTones) || []).slice();
  if (!tonePool.includes(target.tone)) tonePool.unshift(target.tone);
  const toneGlyphs = {};
  const usedGlyph = new Set([toneGlyphOf(target.tone, dChar)]);
  toneGlyphs[target.tone] = toneGlyphOf(target.tone, dChar);
  for (const t of tonePool) {
    const g = toneGlyphOf(t, dChar);
    if (t === target.tone || usedGlyph.has(g)) continue;
    usedGlyph.add(g);
    toneGlyphs[t] = g;
  }

  const extra = { i: [], n: [], c: [], t: Object.keys(toneGlyphs).filter(t => t !== target.tone) };
  const add = (cat, val) => {
    if (!cats.includes(cat) || cat === 't') return;
    if (val == null || val === '' || val === correct[cat] || extra[cat].includes(val) || extra[cat].length >= perCat) return;
    if (cat === 'c' && isStopCoda(val) !== stop) return; // 塞音尾淨跟塞音尾
    if (cat === 'i' && syllabicNasal && !['m', 'n', 'ng'].includes(val)) return; // 成音節鼻音淨換鼻音
    extra[cat].push(val);
  };

  // 1. 淨換一類、該腔拼得出來个音節
  for (const c of shuffleByScore(listSyllableCandidates(syllable, syllableIndex, excludedSyllables, 1))) {
    add(c.cats[0], syllablePartOf(parseSyllable(c.raw), c.cats[0]));
  }
  for (const raw of buildCodaDistractors(syllable, syllableIndex, excludedSyllables)) {
    const p = parseSyllable(raw);
    if (p.nucleus === target.nucleus) add('c', p.coda);
  }
  // 2. 易混淆表
  for (const o of getPrimaryOnsets(target)) {
    if (isLegalSyllable({ ...target, onset: o })) add('i', o);
  }
  if (target.nucleus) for (const n of getPrimaryNuclei(target)) add('n', n);
  // 3. 換這類後（毋管調）該腔拼得出來个，再來係該腔有个
  const toneless = new Map(); // 無調音節 -> parsed
  for (const raw of syllableIndex.syllableSet) {
    const p = (syllableIndex.parsedByRaw && syllableIndex.parsedByRaw.get(raw)) || parseSyllable(raw);
    toneless.set(p.onset + p.nucleus + p.coda, p);
  }
  const seenParts = { i: new Set(), n: new Set(), c: new Set() };
  const fits = { i: [], n: [], c: [] };
  for (const p of toneless.values()) {
    for (const cat of ['i', 'n', 'c']) {
      const v = syllablePartOf(p, cat);
      if (!v || seenParts[cat].has(v)) continue;
      const others = ['i', 'n', 'c'].filter(x => x !== cat);
      if (others.every(x => syllablePartOf(p, x) === syllablePartOf(target, x))) {
        seenParts[cat].add(v);
        fits[cat].push(v);
      }
    }
  }
  const anyPart = { i: new Set(), n: new Set(), c: new Set() };
  for (const p of toneless.values()) for (const cat of ['i', 'n', 'c']) if (syllablePartOf(p, cat)) anyPart[cat].add(syllablePartOf(p, cat));
  for (const cat of ['i', 'n', 'c']) {
    for (const v of getRandomItems(fits[cat], fits[cat].length)) add(cat, v);
    const rest = [...anyPart[cat]];
    for (const v of getRandomItems(rest, rest.length)) add(cat, v);
  }

  // 4. 拿掉會組出其他合法讀音、抑係顯示共樣个干擾卡
  const correctHpp = numericSyllableToHpp(syllable, dChar);
  const findBadCombo = () => {
    const lists = COMPOSE_CATS.map(cat => (cats.includes(cat) ? [correct[cat], ...extra[cat]] : ['']));
    for (const i of lists[0]) for (const n of lists[1]) for (const c of lists[2]) for (const t of lists[3]) {
      const raw = i + n + c + t;
      if (raw === syllable) continue;
      if (excludedSyllables.has(raw) || numericSyllableToHpp(raw, dChar) === correctHpp) {
        return { i, n, c, t };
      }
    }
    return null;
  };
  for (let guard = 0; guard < 60; guard++) {
    const bad = findBadCombo();
    if (!bad) break;
    const wrongCats = cats.filter(cat => bad[cat] !== correct[cat]).sort((a, b) => extra[b].length - extra[a].length);
    if (wrongCats.length === 0) return null;
    extra[wrongCats[0]] = extra[wrongCats[0]].filter(v => v !== bad[wrongCats[0]]);
  }
  if (findBadCombo()) return null;

  const total = cats.reduce((sum, cat) => sum + extra[cat].length, 0);
  if (total < 2) return null;
  const parts = {};
  for (const cat of cats) {
    if (cat === 't') {
      // 聲調卡照固定次序排（像鍵盤），毋洗牌
      const order = ['ˊ', 'ˇ', 'ˋ', 'ˆ', 'ˉ', TONE_GLYPH_NONE];
      parts.t = [correct.t, ...extra.t].sort((a, b) => order.indexOf(toneGlyphs[a]) - order.indexOf(toneGlyphs[b]));
    } else {
      const list = [correct[cat], ...extra[cat]];
      parts[cat] = getRandomItems(list, list.length);
    }
  }
  for (const t of Object.keys(toneGlyphs)) if (!parts.t.includes(t)) delete toneGlyphs[t];
  return { cats, correct, parts, toneGlyphs };
}

// =====================================================================
// 打拼音題（|k，看板 C1 階段 1）：看詞用鍵盤打數字調拼音
// =====================================================================

const MAX_SPELLING_SYLLABLES = 3;
const MAX_ACCEPTED_SPELLINGS = 64;

/**
 * 這個詞所有算著个數字調拼法（主讀第一個），音節中間一個空格。
 * 斜線、括號、又讀、文白讀、【】變體都展開；顯示欄摎查詢欄對毋齊个詞回傳 []（毋出打拼音題）。
 */
function getAcceptedSpellings(word) {
  if (!word || !word['客語標音_查詢']) return [];
  const dialectChar = getDialectCharForWord(word);
  const segments = alignReadingSegments(word['客語標音_顯示'] || word['標音'], word['客語標音_查詢'], dialectChar);
  if (segments.length === 0 || segments.some(seg => !seg.matched)) return [];
  const out = [];
  for (const seg of segments) {
    if (seg.slots.length === 0) continue;
    let acc = [[]];
    for (const slot of seg.slots) {
      const next = [];
      for (const prefix of acc) {
        for (const alt of slot) {
          if (next.length < MAX_ACCEPTED_SPELLINGS) next.push([...prefix, alt.toLowerCase()]);
        }
      }
      acc = next;
    }
    for (const tokens of acc) {
      const s = tokens.join(' ');
      if (!out.includes(s)) out.push(s);
    }
  }
  return out;
}

const SPELLING_SEPARATORS = /[\s\-‐‑‒–—―_,，、.。]+/;
const SPELLING_TONE_GLYPH_ALIASES = { '´': 'ˊ', '`': 'ˋ', '^': 'ˆ', 'ˉ': 'ˉ', '¯': 'ˉ', 'ˊ': 'ˊ', 'ˇ': 'ˇ', 'ˋ': 'ˋ', 'ˆ': 'ˆ', '+': 'ˉ' }; // + 係 GIP 个長音（平哥 R7）

/**
 * 把使用者打个拼音拆做音節：全形轉半形、大寫轉細寫，空格、連字號、逗號都當分隔。
 * 一隻音節做得用數字調（fad2）、調符（fàd、fadˋ）抑係無標（55 調、5 調這兜無調符个調）。
 * 有其他字元就回傳 null（毋算分數，請使用者改）。
 * @returns {string[]|null} 逐隻音節（NFC），像 ['fad2', 'séu']
 */
function parseTypedSpelling(input) {
  const halfWidth = String(input || '').replace(/[！-～]/g, ch => String.fromCharCode(ch.charCodeAt(0) - 0xFEE0)).replace(/　/g, ' ');
  const s = halfWidth.toLowerCase().normalize('NFD').trim();
  if (!s) return null;
  const tokens = [];
  for (const chunk of s.split(SPELLING_SEPARATORS)) {
    if (!chunk) continue;
    const re = /([a-z][a-z̀-ͯ]*)(\d+|[´`^¯ˊˇˋˆˉ+])?/g;
    let covered = '';
    let m;
    while ((m = re.exec(chunk)) !== null) {
      covered += m[0];
      const glyph = m[2] && !/\d/.test(m[2]) ? SPELLING_TONE_GLYPH_ALIASES[m[2]] : '';
      tokens.push((m[1] + (glyph ? '' : (m[2] || ''))).normalize('NFD') + (glyph ? `\u0000${glyph}` : ''));
    }
    if (covered !== chunk) return null;
  }
  if (tokens.length === 0) return null;
  // 調符字元（ˋ）摎組合調符（̀）統一做組合調符，放後背比對時毋管位所
  return tokens.map(t => {
    const [body, glyph] = t.split('\u0000');
    return (glyph ? body + TONE_COMBINING_BY_GLYPH[glyph] : body).normalize('NFC');
  });
}

function splitSpellingToken(token) {
  const nfd = token.normalize('NFD');
  const digits = (nfd.match(/\d+$/) || [''])[0];
  const marks = [...nfd].filter(ch => /[̀-ͯ]/.test(ch));
  const base = nfd.replace(/\d+$/, '').replace(/[̀-ͯ]/g, '');
  return { base, digits, marks };
}

/** 打个一隻音節（數字調抑係調符）摎標準答案个數字調音節對毋對得著 */
function spellingTokenMatches(token, numericSyllable, dialectChar) {
  const t = splitSpellingToken(token);
  if (t.digits) return t.marks.length === 0 && t.base + t.digits === numericSyllable;
  if (t.marks.length > 1) return false;
  const want = splitSpellingToken(numericSyllableToHpp(numericSyllable, dialectChar).toLowerCase());
  return t.base === want.base && (t.marks[0] || '') === (want.marks[0] || '');
}

/** 調符卡／調符按鈕愛顯示个調：這腔舒聲摎入聲全部調个調符，同符个淨留一隻，照鍵盤次序 */
function getDialectToneGlyphs(dialectChar, syllableIndex) {
  const idx = syllableIndex || buildDialectSyllableIndex(dialectChar);
  const glyphs = new Set();
  let tones = [...(idx.shushengTones || []), ...(idx.rushengTones || [])];
  if (tones.length === 0) tones = ['24', '11', '31', '53', '55', '33', '35', '113', '21', '2', '5', '54', '43']; // 資料還吂載入
  for (const t of tones) glyphs.add(toneGlyphOf(t, dialectChar));
  return ['ˊ', 'ˇ', 'ˋ', 'ˆ', 'ˉ', TONE_GLYPH_NONE].filter(g => glyphs.has(g));
}

/**
 * 改打拼音題。
 * @returns {{ok: boolean, malformed: boolean, typed: string, matched: string|null, main: string,
 *   accepted: string[], isAlternate: boolean, closest: string, wrongIdx: number[]}}
 *   matched／main／closest 全部係數字調（a b c），顯示時再轉調符
 */
function checkSpellingAnswer(word, input) {
  const accepted = getAcceptedSpellings(word);
  const main = accepted[0] || '';
  const dialectChar = getDialectCharForWord(word);
  const tokens = parseTypedSpelling(input);
  if (!tokens) {
    return { ok: false, malformed: true, typed: String(input || '').trim(), matched: null, main, accepted, isAlternate: false, closest: main, wrongIdx: [] };
  }
  const typed = tokens.join(' ');
  const hitsOf = a => {
    const at = a.split(' ');
    if (at.length !== tokens.length) return null;
    return at.map((syl, i) => spellingTokenMatches(tokens[i], syl, dialectChar));
  };
  const matched = accepted.find(a => { const h = hitsOf(a); return h && h.every(Boolean); }) || null;
  // 答毋著：揀音節數共樣、對著最多音節个讀法來比對
  let closest = main;
  let closestHits = null;
  for (const a of accepted) {
    const h = hitsOf(a);
    if (!h) continue;
    if (!closestHits || h.filter(Boolean).length > closestHits.filter(Boolean).length) { closest = a; closestHits = h; }
  }
  const wrongIdx = closestHits ? closestHits.map((ok, i) => (ok ? -1 : i)).filter(i => i >= 0) : tokens.map((t, i) => i);
  return { ok: !!matched, malformed: false, typed, matched, main, accepted, isAlternate: !!matched && matched !== main, closest: matched || closest, wrongIdx: matched ? [] : wrongIdx };
}

async function selectSyllableQuestionsForSession(learnedEntries, allWords, todayEpochDay, maxCount = 3, { forceCompose = false } = {}) {
  if (!learnedEntries.length || maxCount <= 0) return [];

  const indexByDialect = {};
  const getIndex = (dChar) => {
    if (!indexByDialect[dChar]) {
      indexByDialect[dChar] = buildDialectSyllableIndex(dChar, allWords);
    }
    return indexByDialect[dChar];
  };

  // 從已學詞拆出所有音節，依音節卡鍵分組
  const syllablePool = new Map(); // sKey -> { dialectChar, syllable, carriers: [] }
  for (const { word } of learnedEntries) {
    const dChar = getDialectCharForWord(word);
    const aligned = extractWordSyllables(word, dChar);
    for (const item of aligned) {
      const sKey = `s${dChar}:${item.syllable}|s`;
      if (!syllablePool.has(sKey)) {
        syllablePool.set(sKey, { sKey, dialectChar: dChar, syllable: item.syllable, carriers: [] });
      }
      syllablePool.get(sKey).carriers.push(item);
    }
  }

  if (syllablePool.size === 0) return [];

  const dueCards = [];
  const unseenCards = [];

  for (const entry of syllablePool.values()) {
    const sProgress = await getProgress(entry.sKey);
    if (sProgress) {
      const effectiveDue = typeof getAdjustedDue === 'function'
        ? getAdjustedDue(sProgress.due, sProgress.interval, entry.sKey.replace(/\|.*$/, ''), todayEpochDay)
        : sProgress.due;
      if (effectiveDue <= todayEpochDay) {
        dueCards.push({ ...entry, sProgress, effectiveDue });
      }
    } else {
      unseenCards.push({ ...entry, sProgress: null });
    }
  }

  dueCards.sort((a, b) => a.effectiveDue - b.effectiveDue);
  // 到期个先出，再出新音節；產毋出干擾項个卡就由下一張遞補，出到 maxCount 題為止
  const queue = [...dueCards, ...getRandomItems(unseenCards, unseenCards.length)];
  console.info(
    `[HakSpring Game] 音節池｜已解鎖:${syllablePool.size} 到期:${dueCards.length} 新:${unseenCards.length} 擬選:${Math.min(maxCount, queue.length)}`
  );

  const questions = [];
  for (const card of queue) {
    if (questions.length >= maxCount) break;
    const idx = getIndex(card.dialectChar);
    const sProgress = card.sProgress;
    const seenChars = (sProgress && sProgress.seenChars) || '';

    // 音節表無收个音節（怪調值）毋出
    if (!idx.syllableSet.has(card.syllable)) continue;

    // 每個載體个黑名單無共樣（同字異讀），所以適用類別逐個載體算，再取聯集做這張卡个類別
    const carriers = card.carriers.map(c => {
      const excluded = getExcludedSyllables(c, idx);
      return { ...c, excluded, cats: getApplicableSyllableCategories(card.syllable, idx, excluded) };
    }).filter(c => c.cats.length > 0);
    if (carriers.length === 0) continue;
    const applicableCats = ['i', 'n', 'c', 't'].filter(cat => carriers.some(c => c.cats.includes(cat)));

    const typeReps = (sProgress && sProgress.typeReps) || {};
    const allLearned = applicableCats.every(cat => (typeReps[cat] || 0) > 0);
    // 四類都答著過个音節，改出組音節題（記在混合題 x 个位，舊進度照用；平哥 20261212 R2 定）
    const chosenCat = (allLearned || forceCompose) ? 'x' : pickLeastPracticedType(applicableCats, sProgress);

    // 混合題優先挑這張卡無出過个同音字；分類題挑有這類干擾項个載體
    const unseenCarriers = carriers.filter(c => !seenChars.includes(c.char));
    const baseCandidates = chosenCat === 'x'
      ? (unseenCarriers.length > 0 ? unseenCarriers : carriers)
      : carriers.filter(c => c.cats.includes(chosenCat));
    const audioCandidates = (typeof gameWordAudioUrl === 'function')
      ? baseCandidates.filter(c => !!gameWordAudioUrl(c.word))
      : [];
    const carrierCandidates = audioCandidates.length > 0 ? audioCandidates : baseCandidates;
    const carrier = carrierCandidates[Math.floor(Math.random() * carrierCandidates.length)];

    // 組音節題：拿聲母、韻腹、韻尾、聲調卡仔組出這隻字个音；組毋出卡組（干擾卡無夠）就退回選擇式混合題
    const compose = chosenCat === 'x' ? buildSyllableComposeBank(card.syllable, idx, carrier.excluded) : null;
    const distractors = compose ? [] : buildSyllableDistractors(card.syllable, chosenCat, carrier.cats, idx, carrier.excluded);
    if (!compose && distractors.length === 0) continue;

    const correctHpp = numericSyllableToHpp(card.syllable, card.dialectChar);
    // 選項（顯示用 HPP）→ 音節，答錯時用來判斷錯在哪一類
    const optionSyllables = { [correctHpp]: card.syllable };
    for (const d of distractors) optionSyllables[numericSyllableToHpp(d, card.dialectChar)] = d;
    // 去重後洗牌（組音節題無選項）
    const uniqueOpts = compose ? [] : Object.keys(optionSyllables);
    for (let i = uniqueOpts.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [uniqueOpts[i], uniqueOpts[j]] = [uniqueOpts[j], uniqueOpts[i]];
    }

    // 1～2 個也出現這個音節的學過的詞
    const relatedSet = [];
    for (const c of card.carriers) {
      const cleanW = cleanClozeWord(c.word['客家語']);
      if (cleanW && cleanW !== cleanClozeWord(carrier.word['客家語']) && !relatedSet.includes(cleanW)) {
        relatedSet.push(cleanW);
        if (relatedSet.length >= 2) break;
      }
    }

    questions.push({
      type: 's',
      syllableType: chosenCat,
      progressKey: card.sKey,
      dialectChar: card.dialectChar,
      targetSyllable: card.syllable,
      correctHpp,
      targetChar: carrier.char,
      targetCharIndex: carrier.charIndex,
      wordSyllables: carrier.wordSyllables, // 整詞主讀音，選項標變調時愛看前後字
      applicableCats, // 這個音節愛過个題類（另加混合題）
      typeReps,
      targetWord: carrier.word,
      isLiterary: carrier.isLiterary,
      isNew: !sProgress,
      isNewCarrierChar: !seenChars.includes(carrier.char),
      relatedWords: relatedSet,
      options: uniqueOpts,
      optionSyllables,
      compose // null＝選擇題；有就係組音節題 { correct, parts }
    });
  }

  return questions;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    cleanClozeWord,
    countHanChars,
    getChineseCharCount,
    isEligibleForType,
    pickLeastPracticedType,
    getTypeRepFloor,
    nextTypeRepCount,
    buildOptionsForType,
    generateDistractors,
    generatePinyinDistractors,
    getAllLegalPhoneticReadings,
    buildDialectSyllableIndex,
    clearSyllableIndexCache,
    alignReadingSegments,
    extractWordSyllables,
    getExcludedSyllables,
    listCodaCandidates,
    isPronounceable,
    countDisplaySyllables,
    diffSyllableCategories,
    getApplicableSyllableCategories,
    buildSyllableDistractors,
    selectSyllableQuestionsForSession,
    buildSyllableComposeBank,
    getAcceptedSpellings,
    parseTypedSpelling,
    checkSpellingAnswer,
    spellingTokenMatches,
    getDialectToneGlyphs,
    toneGlyphOf,
    isPairFaceEligible,
    pairWordsConflict,
    getReadMarkCandidates,
    findReadMarkIndex,
    readMeaningGivesAway,
    isReadMarkEligible,
    pickReadMark,
    readSentenceWithMarkers,
    READ_MARK_OPEN,
    READ_MARK_CLOSE,
    READ_SENTENCE_MAX_CHARS,
    setSentenceCards,
    loadSentenceCards,
    ensureSentenceCardsFor,
    orderMainForm,
    getSentenceOrderCandidates,
    isSentenceOrderEligible,
    sentenceOrderModes,
    pickSentenceOrder,
    shuffleOrderCards,
    checkSentenceOrder,
    ORDER_MIN_CARDS,
    ORDER_MAX_CARDS,
    buildPairStage,
    PAIR_STAGE_MIN,
    PAIR_STAGE_MAX,
    generateGameSession
  };
}
