// 例句標詞題（題型 r，看板「Game 參考 Duolingo 題型」C1 階段 3）个真實資料測試。
// 規則：用詞目自家个例句（答了顯示該行華語翻譯，行數對毋齊就毋顯示）、字串比對尋位所（毋斷詞）、跳過（）括號裡肚个、句仔 40 字以內；
// 華語義就係這隻詞本身个毋出；新詞同一局毋種 r；標記過 formatSentenceVariants 以後毋好打亂畫面。
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
global.window = global;
global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
console.info = () => {};

function parseCsv(text) {
  const rows = [];
  let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n') { row.push(cell.replace(/\r$/, '')); rows.push(row); row = []; cell = ''; }
    else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = rows.shift();
  return rows.filter(r => r.length > 1).map(r => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ''])));
}
function latest(dir, suffix) {
  const files = fs.readdirSync(path.join(ROOT, dir)).map(f => f.normalize('NFC'))
    .filter(f => new RegExp(`^\\d+-?${suffix}\\.json$`).test(f)).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
  assert.ok(files.length, `尋無 ${dir} 个 ${suffix}`);
  return path.join(ROOT, dir, files[files.length - 1]);
}
const load = (file, varName) => parseCsv(JSON.parse(fs.readFileSync(file, 'utf8')).content)
  .map((r, i) => ({ ...r, dataVarName: varName, progressKey: `${varName}-${r['編號'] || i}|m` }));

Object.assign(global, require('../js/variant-parser.js'));
Object.assign(global, require('../js/game/phonology-rules.js'));
Object.assign(global, require('../js/game/game-data.js'));
const qg = require('../js/game/question-gen.js');

const escapeHtml = s => s.replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
const stripMarks = s => s.split(qg.READ_MARK_OPEN).join('').split(qg.READ_MARK_CLOSE).join('');

// ── 1. 六腔認證＋教典：逐隻詞查資格、逐句查標記 ──
const LEVELS = ['基', '初', '中', '中高', '高'];
const DIALECTS = ['四', '南', '海', '大', '平', '安'];
const report = [];
let checkedSentences = 0;
let withTranslation = 0;
for (const d of DIALECTS) {
  const sets = [];
  if (d !== '南') for (const lv of LEVELS) sets.push([d + lv, load(latest('data/cert', d + lv), d + lv)]);
  sets.push(['教典' + d, load(latest('data/gip', d), '教典' + d)]);
  for (const [name, words] of sets) {
    let eligible = 0;
    for (const w of words) {
      const target = qg.cleanClozeWord(w.客家語);
      const cands = qg.getReadMarkCandidates(w);
      const ok = qg.isReadMarkEligible(w);
      assert.strictEqual(ok, cands.length > 0 && !qg.readMeaningGivesAway(w), `${name} ${w.客家語} 資格`);
      if (!ok) continue;
      eligible++;
      assert.ok(!String(w.華語詞義).includes(target), `${name} ${w.客家語} 華語義含詞本身`);
      for (const c of cands) {
        const tag = `${name} ${w.客家語}「${c.sentence}」`;
        assert.strictEqual(c.sentence.slice(c.start, c.end), target, `${tag} 標記位所`);
        assert.ok([...c.sentence].length <= qg.READ_SENTENCE_MAX_CHARS, `${tag} 忒長`);
        assert.ok(!/<br/i.test(c.sentence), `${tag} 一句以內`);
        assert.strictEqual(typeof c.translation, 'string', `${tag} 翻譯`);
        assert.ok(!/<br/i.test(c.translation), `${tag} 翻譯一行以內`);
        if (!name.startsWith('教典') && String(w.翻譯).trim()) assert.ok(c.translation, `${tag} 認證資料有翻譯就愛帶著`);
        if (c.translation) withTranslation++;
        const before = c.sentence.slice(0, c.start);
        const depth = (before.match(/[（(]/g) || []).length - (before.match(/[）)]/g) || []).length;
        assert.ok(depth <= 0, `${tag} 在括號裡肚`);
        // 標記過 formatSentenceVariants：拿掉標記愛同無標記共樣，標記中間毋好夾 HTML 標籤
        const q = { readSentence: c.sentence, readStart: c.start, readEnd: c.end };
        const marked = formatSentenceVariants(escapeHtml(qg.readSentenceWithMarkers(q)), name);
        const plain = formatSentenceVariants(escapeHtml(c.sentence), name);
        assert.strictEqual(stripMarks(marked), plain, `${tag} 標記改著句仔`);
        const open = marked.indexOf(qg.READ_MARK_OPEN), close = marked.indexOf(qg.READ_MARK_CLOSE);
        assert.ok(open >= 0 && close > open, `${tag} 標記無在`);
        assert.strictEqual(marked.slice(open + 1, close), escapeHtml(target), `${tag} 標記中間愛淨淨係詞`);
        checkedSentences++;
      }
      const pick = qg.pickReadMark(w);
      assert.strictEqual(pick.readSentence.slice(pick.readStart, pick.readEnd), target, `${name} ${w.客家語} 出題`);
    }
    report.push(`${name} ${eligible}/${words.length}`);
  }
}

// ── 2. 選項：四隻、有正解、無重複 ──
const siJi = load(latest('data/cert', '四基'), '四基');
for (const w of siJi.filter(qg.isReadMarkEligible).slice(0, 80)) {
  const opts = qg.buildOptionsForType(w, 'r', siJi);
  assert.ok(opts.includes(w.華語詞義), `${w.客家語} 選項無正解`);
  assert.strictEqual(new Set(opts).size, opts.length, `${w.客家語} 選項重複`);
  assert.ok(opts.length >= 2, `${w.客家語} 選項忒少`);
}

// ── 3. 出題流程：r 題帶例句；新詞同一局毋種 r ──
(async () => {
  const today = Math.floor(Date.now() / 86400000);
  const pool = siJi.slice(0, 80);
  const learned = pool.slice(0, 50);
  const progress = Object.fromEntries(learned.map(w => [w.progressKey,
    { ef: 250, interval: 3, reps: 5, due: today, typeReps: { m: 5 }, typeLastGrade: { m: 'good' } }]));
  global.getProgress = async key => progress[key] || null;
  global.getWordsForDialectAndLevel = () => pool;
  let rCount = 0;
  for (let round = 0; round < 20; round++) {
    const session = await qg.generateGameSession('四', '四基', { types: ['m', 'd', 'r'] });
    const newKeys = new Set(session.filter(q => q.isNew).map(q => q.targetWord.progressKey));
    for (const q of session.filter(q => q.type === 'r')) {
      rCount++;
      assert.ok(!q.isNew && !newKeys.has(q.targetWord.progressKey), `${q.targetWord.客家語} 新詞毋好同一局出 r`);
      assert.ok(qg.isReadMarkEligible(q.targetWord), `${q.targetWord.客家語} 毋合 r`);
      assert.strictEqual(q.readSentence.slice(q.readStart, q.readEnd), qg.cleanClozeWord(q.targetWord.客家語), 'r 題標記');
      assert.ok(q.options.includes(q.targetWord.華語詞義), 'r 題選項有正解');
      assert.ok(q.readTranslation, `${q.targetWord.客家語} r 題愛帶翻譯`);
    }
  }
  assert.ok(rCount > 0, '有勾 r 就愛出著 r 題');
  const noR = await qg.generateGameSession('四', '四基', { types: ['m', 'd'] });
  assert.ok(noR.every(q => q.type !== 'r'), '無勾 r 就無 r 題');

  console.log(`例句標詞測試全部通過（查過 ${checkedSentences} 句，${withTranslation} 句有翻譯；出著 ${rCount} 題 r）`);
  console.log(report.join('、'));
})().catch(e => { console.error(e); process.exit(1); });
