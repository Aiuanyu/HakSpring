// tests/search_syllabic_nasal_test.js
// 查成音節鼻音（m̌、n̂g、hm̌…）：六腔用真實資料，打調符、五度數字、不打調號三種查法攏愛查得著。
// m̌、m̀、n̂ 無單隻字元（字母加組合調符），ḿ 雖然有，舊个字元表也無收；
// n̂g 个調符又在 n 摎 g 中央，會分人認做入聲。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const readJson = (p) => JSON.parse(fs.readFileSync(path.join(root, p), 'utf8'));
global.window = {
  reverseToneMappingData: readJson('reverse_tone_mapping.json'),
  sandhiRulesData: readJson('sandhi_rules.json'),
  SUB_DIALECT_FILL: { 南: null, 美: null },
};
global.document = { createElement: () => ({ appendChild: () => {}, querySelector: () => null }) };
global.localStorage = { getItem: () => null, setItem: () => {} };

const { classifyTone, convertPinyinQueryToNumeric, normalizePhonetics, parseUnifiedCsv } = require('../main.js');

// 檔名有个係 NFD（macOS），用 NFC 比
function loadRows(dir, matches) {
  const abs = path.join(root, 'data', dir);
  return fs.readdirSync(abs)
    .filter((f) => matches(f.normalize('NFC')))
    .flatMap((f) => {
      const { content } = JSON.parse(fs.readFileSync(path.join(abs, f), 'utf8'));
      return typeof content === 'string' ? parseUnifiedCsv(content) : content;
    });
}

// 摎網站查詞共樣个範圍：認證（南四縣用四縣）＋教典＋補字典＋愛灣語加詞
function loadDialect(ch) {
  const cert = ch === '南' ? '四' : ch;
  return [
    ...loadRows('cert', (f) => new RegExp(`^115${cert}(基|初|中|中高|高)\\.json$`).test(f)),
    ...loadRows('gip', (f) => new RegExp(`-${ch}\\.json$`).test(f)),
    ...loadRows('supp', (f) => f === `補字典-${ch}.json`),
    ...loadRows('curated', (f) => f === `加詞-${ch}.json`),
  ];
}

// 照 main.js performSearch「客話」查法：有調先精確比，查無正退轉無調模糊查
function search(rows, keyword, dialectName) {
  const kw = keyword.toLowerCase();
  const parsed = convertPinyinQueryToNumeric(kw, dialectName);
  const target = parsed.hasTone ? parsed.numericQuery.replace(/-/g, ' ').replace(/\s+/g, ' ').trim() : kw;
  const field = (row, name) => String(row[name] || '').toLowerCase();
  if (/^([a-z]+[0-9]+(\s+|$))+$/i.test(target)) {
    const exact = rows.filter((r) => field(r, '客語標音_查詢').includes(target));
    if (exact.length > 0 || !parsed.hasTone) return exact;
  }
  const base = parsed.hasTone ? parsed.baseQuery.replace(/-/g, ' ').replace(/\s+/g, ' ').trim() : normalizePhonetics(kw);
  return rows.filter((r) => field(r, '客家語').includes(kw)
    || normalizePhonetics(field(r, '客語標音_查詢')).includes(base)
    || field(r, '例句').includes(kw));
}

// min：修查詢欄以前（main 7edef33）三種查法个筆數，毋好比佢較少。資料日後若有刪詞，正照實調整。
const CASES = [
  { ch: '四', name: '四縣', word: '倚恃毋得', marked: 'm̌ dèd', numeric: 'm11 ded2', plain: 'm ded', min: [19, 23, 28] },
  { ch: '南', name: '南四縣', word: '倚恃毋得', marked: 'm̌ dèd', numeric: 'm11 ded2', plain: 'm ded', min: [19, 22, 27] },
  { ch: '海', name: '海陸', word: '孫女', marked: 'sùn ńg', numeric: 'sun53 ng24', plain: 'sun ng', min: [4, 4, 4] },
  { ch: '大', name: '大埔', word: '孫女', marked: 'sūn n̂g', numeric: 'sun33 ng31', plain: 'sun ng', min: [1, 4, 4] },
  { ch: '大', name: '大埔', word: '倚恃毋得', marked: 'm̌ dêd', numeric: 'm113 ded21', plain: 'm ded', min: [20, 24, 28] },
  { ch: '平', name: '饒平', word: '倚恃毋得', marked: 'm̀ dèd', numeric: 'm53 ded2', plain: 'm ded', min: [13, 1, 47] },
  { ch: '安', name: '詔安', word: '毛管', marked: 'hm̌ guên', numeric: 'hm11 guen31', plain: 'hm guen', min: [2, 2, 2] },
];

const cache = {};
const rowsOf = (ch) => (cache[ch] ??= loadDialect(ch));
const words = (rows) => rows.map((r) => String(r['客家語'] || ''));

for (const c of CASES) {
  test(`${c.name} ${c.marked}／${c.numeric}／${c.plain}：三種查法攏查得著，筆數毋好退步`, () => {
    const rows = rowsOf(c.ch);
    const [marked, numeric, plain] = [c.marked, c.numeric, c.plain].map((q) => search(rows, q, c.name));
    assert.equal(convertPinyinQueryToNumeric(c.marked, c.name).numericQuery, c.numeric);
    [marked, numeric, plain].forEach((hits, i) => {
      assert.ok(hits.length >= c.min[i] && hits.length > 0, `第 ${i + 1} 種查法淨 ${hits.length} 筆，至少愛 ${c.min[i]}`);
      assert.ok(words(hits).some((w) => w.includes(c.word)), `第 ${i + 1} 種查法愛有「${c.word}」`);
    });
    assert.deepEqual(words(marked), words(numeric), '打調符摎打數字，結果愛共樣');
    // 使用者打个字可能係 NFD，也可能係 NFC
    assert.equal(search(rows, c.marked.normalize('NFD'), c.name).length, marked.length);
  });
}

// 舊版判毋出 n̂g、ǹg 這款調，會退轉無調模糊查，抑係認做入聲去查 ng2，筆數多毋過毋係愛查个詞。
// 這兜查法修好後筆數會變少，故所毋比筆數，改驗：認得調、查著个詞攏真有該兩隻音、該有个詞有在。
test('ng 帶調：精確查著，毋會混入別調个詞', () => {
  for (const [ch, name, word, marked, numeric] of [
    ['四', '四縣', '魚肉', 'ňg ngiùg', 'ng11 ngiug2'],
    ['海', '海陸', '五月節', 'ńg ngièd', 'ng24 ngied2'],
    ['平', '饒平', '魚肉', 'ǹg ngiùg', 'ng53 ngiug2'],
  ]) {
    const hits = search(rowsOf(ch), marked, name);
    assert.equal(convertPinyinQueryToNumeric(marked, name).numericQuery, numeric);
    assert.ok(words(hits).includes(word), `${name} ${marked} 愛有「${word}」`);
    assert.ok(hits.every((r) => r['客語標音_查詢'].toLowerCase().includes(numeric)));
  }
});

test('classifyTone：成音節鼻音个調判斷，摎一般音節共樣', () => {
  for (const [syllable, code, tone] of [
    ['ňg', 'si', '11'], ['ǹg', 'si', '31'], ['m̌', 'si', '11'],
    ['ńg', 'ha', '24'], ['n̂g', 'da', '31'], ['ňg', 'da', '113'],
    ['ǹg', 'rh', '53'], ['m̀', 'rh', '53'], ['hm̌', 'zh', '11'],
    ['kàng', 'si', '31'], ['sàg', 'si', '2'], ['sag', 'si', '5'], // 一般 -ng 摎入聲 -g 毋好分著影響
  ]) {
    assert.equal(classifyTone(syllable, code), tone, `${code} ${syllable}`);
  }
});

test('normalizePhonetics：組合調符愛拿淨俐', () => {
  assert.equal(normalizePhonetics('m̌ ḿ m̀ m̂ m̄ n̂g n̄ hm̌'), 'm m m m m ng n hm');
});
