// js/game/phonology-rules.js
// Defines phonological rules and confusable sets for Hakka Pinyin distractor generation

const CONFUSABLE = {
  // Onsets
  // 同部位（送氣／清濁／鼻音）、同方法易混淆个都收；該腔無个聲母、拼毋得个組合，由出題時个音節表濾掉
  f: ['h', 'v', 'p'],
  h: ['f', 'k', 'g'],
  v: ['f', 'm', 'bb'],
  b: ['p', 'm', 'd', 'bb'],
  bb: ['b', 'm', 'p', 'v'], // 詔安濁音
  p: ['b', 'f', 't'],
  m: ['n', 'ng', 'b', 'bb'],
  n: ['l', 'm', 'ng', 'd'],
  l: ['n', 'd', 't'],
  z: ['zh', 'c', 's', 'j'],
  c: ['ch', 'z', 's', 'q'],
  s: ['sh', 'z', 'c', 'x'],
  zh: ['z', 'ch', 'sh', 'rh', 'j'],
  ch: ['c', 'zh', 'sh', 'q'],
  sh: ['s', 'zh', 'ch', 'rh', 'x'],
  rh: ['zh', 'sh', 'ng', 'l'],
  j: ['q', 'x', 'z', 'zh', 'g'],
  q: ['j', 'x', 'c', 'ch', 'k'],
  x: ['j', 'q', 's', 'sh', 'h'],
  g: ['k', 'ng', 'd'],
  k: ['g', 'h', 't'],
  d: ['t', 'l', 'n', 'g'],
  t: ['d', 'p', 'k', 'l'],
  ng: ['n', 'm', 'g'],
  
  // Nuclei & Diphthongs
  i: ['ii', 'e', 'iu', 'ui', 'ie'],
  ii: ['i', 'u', 'e'],
  o: ['u', 'e', 'a', 'io', 'oi'],
  u: ['o', 'a', 'iu', 'ii', 'ui'],
  e: ['a', 'i', 'ie', 'eu'],
  a: ['o', 'e', 'ia', 'ua'],
  eu: ['io', 'au', 'ieu', 'iu', 'e'],
  io: ['eu', 'iu', 'o', 'ia'],
  au: ['eu', 'iau', 'a', 'o', 'ai'],

  // Codas
  m_coda: ['n_coda', 'ng_coda'],
  n_coda: ['m_coda', 'ng_coda'],
  ng_coda: ['n_coda', 'm_coda'],
  b_coda: ['d_coda', 'g_coda'],
  d_coda: ['b_coda', 'g_coda'],
  g_coda: ['b_coda', 'd_coda'],

  // Rhymes (whole rhyme replacement)
  ung: ['ong'],
  ong: ['ung'],
  ab: ['ad', 'ag'],
  ad: ['ab', 'ag'],
  ag: ['ab', 'ad']
};

const FORBIDDEN = [
  { onset: ['zh', 'ch', 'sh', 'rh'], nucleus: 'ii' }
];

/**
 * Parses a Hakka pinyin syllable into onset, nucleus/rhyme, coda, and tone.
 * Simplified parser for distractor generation.
 */
function parseSyllable(syllable) {
  // Example regex (simplified): 
  // onset: (zh|ch|sh|rh|ng|z|c|s|j|q|x|b|p|m|f|v|d|t|n|l|g|k|h)?
  // medial/nucleus/coda is the rest
  // This is a naive parser for the purpose of rule checking
  let onset = '';
  let rest = syllable;
  
  const onsets = ['bb', 'zh', 'ch', 'sh', 'rh', 'ng', 'z', 'c', 's', 'j', 'q', 'x', 'b', 'p', 'm', 'f', 'v', 'd', 't', 'n', 'l', 'g', 'k', 'h'];
  for (const o of onsets) {
    if (rest.startsWith(o)) {
      onset = o;
      rest = rest.slice(o.length);
      break;
    }
  }

  // Extract tone number or tone mark if any (assuming tone number for now, or just ignore for legality)
  let tone = '';
  const toneMatch = rest.match(/\d+$/);
  if (toneMatch) {
    tone = toneMatch[0];
    rest = rest.slice(0, -tone.length);
  }

  // Now 'rest' is rhyme (nucleus + coda)
  // 詔安鼻化母音 -nn 屬於韻腹，不可當作韻尾 n 切掉
  let coda = '';
  if (!rest.endsWith('nn')) {
    const codas = ['ng', 'm', 'n', 'b', 'd', 'g', 'p', 't', 'k'];
    for (const c of codas) {
      if (rest.endsWith(c)) {
        coda = c;
        rest = rest.slice(0, -c.length);
        break;
      }
    }
  }

  let nucleus = rest;

  return { onset, nucleus, coda, tone, original: syllable };
}

const ZERO_ONSET_CONFUSABLE = ['v', 'ng', 'rh', 'h'];

const NUCLEUS_CONFUSABLE = {
  ...CONFUSABLE,
  ia: ['ie', 'io', 'a', 'iau'],
  ie: ['ia', 'e', 'i', 'ieu'],
  iu: ['ui', 'io', 'eu', 'u', 'i'],
  ua: ['ue', 'a', 'o', 'uai'],
  ue: ['ua', 'e', 'ui'],
  ui: ['iu', 'oi', 'ai', 'u', 'i'],
  uo: ['ua', 'o'],
  ai: ['oi', 'au', 'a', 'uai', 'e'],
  oi: ['ai', 'ui', 'o', 'ioi'],
  iau: ['ieu', 'au', 'ia', 'iu'],
  ieu: ['iau', 'eu', 'iu', 'ie'],
  iai: ['ai', 'ie', 'iau', 'ia'],
  ioi: ['oi', 'io', 'iui'],
  iui: ['ui', 'iu', 'ioi'],
  uai: ['ai', 'ua', 'oi', 'ue'],
  // 詔安：ee／oo 係展唇較開个 e／o，另有鼻化韻
  ee: ['e', 'a', 'ie', 'eeu'],
  eeu: ['eu', 'au', 'ee', 'ioo'],
  oo: ['o', 'u', 'ioo', 'a'],
  ioo: ['io', 'oo', 'iu', 'iau'],
  ann: ['enn', 'onn', 'a', 'iann', 'ainn'],
  enn: ['ann', 'inn', 'e', 'eenn'],
  eenn: ['enn', 'ann', 'ee'],
  inn: ['enn', 'unn', 'i', 'iunn', 'iann'],
  onn: ['ann', 'oo', 'o', 'ionn'],
  unn: ['inn', 'onn', 'u', 'iunn'],
  iann: ['ann', 'ia', 'inn', 'iunn'],
  iunn: ['iu', 'inn', 'iann', 'ionn'],
  ionn: ['io', 'onn', 'iunn', 'ioo'],
  iaunn: ['iau', 'iann', 'iunn'],
  ainn: ['ai', 'ann', 'uainn', 'inn'],
  uainn: ['uai', 'ainn', 'uann'],
  uann: ['ua', 'ann', 'uainn']
};

const HPP_VOWEL_PRIORITY = ['a', 'o', 'e', 'u', 'i', 'n', 'm'];
const HPP_TONE_MARKS = {
  '24': { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', n: 'ń', m: 'ḿ' },
  '33': { a: 'ā', e: 'ē', i: 'ī', o: 'ō', u: 'ū', n: 'n̄', m: 'm̄' },
  '11': { a: 'ǎ', e: 'ě', i: 'ǐ', o: 'ǒ', u: 'ǔ', n: 'ň', m: 'm̌' },
  '55': { a: 'a', e: 'e', i: 'i', o: 'o', u: 'u', n: 'n', m: 'm' },
  '2': { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù', n: 'ǹ', m: 'm̀' },
  '5': { a: 'a', e: 'e', i: 'i', o: 'o', u: 'u', n: 'n', m: 'm' },
  '53': { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù', n: 'ǹ', m: 'm̀' },
  '35': { a: 'á', e: 'é', i: 'í', o: 'ó', u: 'ú', n: 'ń', m: 'ḿ' },
  '113': { a: 'ǎ', e: 'ě', i: 'ǐ', o: 'ǒ', u: 'ǔ', n: 'ň', m: 'm̌' },
  '21': { a: 'â', e: 'ê', i: 'î', o: 'ô', u: 'û', n: 'n̂', m: 'm̂' },
  '54': { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù', n: 'ǹ', m: 'm̀' },
  '43': { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù', n: 'ǹ', m: 'm̀' }
};
const HPP_TONE_31_GRAVE = { a: 'à', e: 'è', i: 'ì', o: 'ò', u: 'ù', n: 'ǹ', m: 'm̀' };
const HPP_TONE_31_CIRCUMFLEX = { a: 'â', e: 'ê', i: 'î', o: 'ô', u: 'û', n: 'n̂', m: 'm̂' };

/**
 * 將數字調音節（如 teu11、shid2）轉為顯示用 HagPinPlus（HPP）調符格式。
 * @param {string} syllable - 數字調音節
 * @param {string} [dialectChar] - 腔字（四、南、海、大、平、安）
 * @returns {string}
 */
function numericSyllableToHpp(syllable, dialectChar = '') {
  const m = /^([a-zA-Z]+)(\d+)$/.exec(String(syllable || '').trim());
  if (!m) return syllable || '';
  const letters = m[1];
  const toneVal = m[2];
  let toneMap = HPP_TONE_MARKS[toneVal];
  if (toneVal === '31') {
    toneMap = (dialectChar === '大' || dialectChar === '平' || dialectChar === '安')
      ? HPP_TONE_31_CIRCUMFLEX
      : HPP_TONE_31_GRAVE;
  }
  if (!toneMap) return syllable;
  for (const vowel of HPP_VOWEL_PRIORITY) {
    if (letters.includes(vowel)) {
      const replacement = toneMap[vowel];
      if (replacement) return letters.replace(vowel, replacement);
    }
  }
  return letters;
}

/**
 * Checks if a parsed syllable violates any FORBIDDEN rules.
 */
function isLegalSyllable(parsed) {
  for (const rule of FORBIDDEN) {
    if (rule.onset && rule.onset.includes(parsed.onset)) {
      if (rule.nucleus && rule.nucleus === parsed.nucleus) {
        return false; // Illegal
      }
    }
  }
  // Add more specific hakka phonotactic constraints if needed
  // E.g., 'm', 'n', 'ng' as syllabic consonants are legal, but here we just check forbidden list
  return true;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    CONFUSABLE,
    ZERO_ONSET_CONFUSABLE,
    NUCLEUS_CONFUSABLE,
    FORBIDDEN,
    parseSyllable,
    isLegalSyllable,
    numericSyllableToHpp
  };
}
