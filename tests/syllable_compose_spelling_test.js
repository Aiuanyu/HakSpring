// 組音節題摎打拼音題个真實資料測試（看板卡「Game 參考 Duolingo 題型」C1 階段 1）。
// 六腔認證＋教典全部資料逐字產組音節卡組、逐詞驗打拼音个標準答案。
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
const load = file => parseCsv(JSON.parse(fs.readFileSync(file, 'utf8')).content);

const pr = require('../js/game/phonology-rules.js');
Object.assign(global, pr);
const gd = require('../js/game/game-data.js');
Object.assign(global, gd);
const qg = require('../js/game/question-gen.js');

const LEVELS = ['基', '初', '中', '中高', '高'];
const DIALECTS = ['四', '南', '海', '大', '平', '安'];
for (const d of DIALECTS) {
  if (d !== '南') for (const lv of LEVELS) window[d + lv] = { name: d + lv, content: load(latest('data/cert', d + lv)) };
  window['教典' + d] = { name: '教典' + d, content: load(latest('data/gip', d)) };
}
const find = (varName, han) => {
  const row = window[varName].content.find(r => r['客家語'] === han || r['客家語'].startsWith(han));
  assert.ok(row, `${varName} 尋無 ${han}`);
  return { ...row, dataVarName: varName };
};
const isStop = c => ['b', 'd', 'g'].includes(c);

// ── 1. 打拼音：使用者輸入个寬容度 ──
assert.deepStrictEqual(qg.parseTypedSpelling('Fad2  Seu24'), ['fad2', 'seu24']);
assert.deepStrictEqual(qg.parseTypedSpelling('fad2seu24'), ['fad2', 'seu24']);
assert.deepStrictEqual(qg.parseTypedSpelling('ｆａｄ２-ｓｅｕ２４'), ['fad2', 'seu24']); // 全形
assert.deepStrictEqual(qg.parseTypedSpelling('fad seu24'), ['fad', 'seu24']); // 無標＝無調符个調
assert.deepStrictEqual(qg.parseTypedSpelling('fàd séu'), ['fàd', 'séu']);
assert.deepStrictEqual(qg.parseTypedSpelling('ga+ ngaˉ'), qg.parseTypedSpelling('gā ngā')); // GIP 个 + 當長音（R7）
assert.deepStrictEqual(qg.parseTypedSpelling('fadˋ seuˊ'), ['fad\u0300'.normalize('NFC'), 'seu\u0301'.normalize('NFC')]);
assert.strictEqual(qg.parseTypedSpelling('fad? seu24'), null);
assert.strictEqual(qg.parseTypedSpelling(''), null);

const fadseu = find('四基', '發燒');
assert.deepStrictEqual(qg.getAcceptedSpellings(fadseu), ['fad2 seu24']);
assert.ok(qg.checkSpellingAnswer(fadseu, 'fad2 seu24').ok);
const wrongTone = qg.checkSpellingAnswer(fadseu, 'fad5 seu24');
assert.ok(!wrongTone.ok && !wrongTone.malformed);
assert.deepStrictEqual(wrongTone.wrongIdx, [0]);
// 調符拼法（打字標調、調符按鈕）也算著；四縣 55 調無調符
assert.ok(qg.checkSpellingAnswer(fadseu, 'fàd séu').ok);
assert.ok(qg.checkSpellingAnswer(fadseu, 'FADˋ SEUˊ').ok);
assert.ok(qg.checkSpellingAnswer(fadseu, 'fàd seu24').ok, '數字調摎調符做得混');
const noMark = qg.checkSpellingAnswer(fadseu, 'fad séu');
assert.ok(!noMark.ok && !noMark.malformed);
assert.deepStrictEqual(noMark.wrongIdx, [0]);
assert.ok(qg.checkSpellingAnswer(fadseu, 'fad? seu').malformed);
assert.ok(qg.checkSpellingAnswer(find('四基', '醫院'), 'í ien').ok, '55 調無標');
assert.deepStrictEqual(qg.getDialectToneGlyphs('四'), ['ˊ', 'ˇ', 'ˋ', '○']);

// 【】變體摎斜線異讀都算著
const ien = find('四基', '醫院');
const ienAll = qg.getAcceptedSpellings(ien);
assert.deepStrictEqual(ienAll, ['i24 ien55', 'i24 ian55']);
const alt = qg.checkSpellingAnswer(ien, 'i24 ian55');
assert.ok(alt.ok && alt.isAlternate);
assert.strictEqual(alt.main, 'i24 ien55');

// 饒平「食飯」 shed(shid) pón：括號異讀也算
const shed = qg.getAcceptedSpellings(find('平基', '食飯'));
assert.ok(shed.includes('shed5 pon24') && shed.includes('shid5 pon24'), shed.join('|'));

// 出題資格：主讀 3 個音節以內
assert.strictEqual(qg.isEligibleForType(find('四基', '護理師'), 'k'), true);
assert.strictEqual(qg.isEligibleForType(find('四基', '發燒'), 'k'), true);

// ── 2. 全部資料：打拼音標準答案摎組音節卡組 ──
for (const d of DIALECTS) {
  const idx = qg.buildDialectSyllableIndex(d);
  const seen = new Set();
  let words = 0, spellable = 0, banks = 0, fallback = 0;
  for (const vn of (d === '南' ? ['教典南'] : LEVELS.map(lv => d + lv))) {
    for (const row of window[vn].content) {
      if (!gd.isValidGameWord(row)) continue;
      words++;
      const word = { ...row, dataVarName: vn };
      const accepted = qg.getAcceptedSpellings(word);
      const items = qg.extractWordSyllables(word, d);
      if (accepted.length) {
        spellable++;
        // 主讀摎音節卡拆出來个音節共樣；逐個答案自家改都著
        if (items.length) assert.strictEqual(accepted[0], items.map(x => x.syllable.toLowerCase()).join(' '), `${vn} ${row['客家語']}`);
        for (const a of accepted) {
          assert.ok(/^[a-z]+\d+( [a-z]+\d+)*$/.test(a), `${vn} ${row['客家語']} 答案格式 ${a}`);
          assert.ok(qg.checkSpellingAnswer(word, a.toUpperCase()).ok, `${vn} ${row['客家語']} ${a}`);
        }
      }
      for (const item of items) {
        if (!idx.syllableSet.has(item.syllable)) continue;
        const excluded = qg.getExcludedSyllables(item, idx);
        const key = `${item.syllable}|${[...excluded].sort().join()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const where = `${vn} ${row['客家語']}「${item.char}」${item.syllable}`;
        const bank = qg.buildSyllableComposeBank(item.syllable, idx, excluded);
        if (!bank) { fallback++; continue; }
        banks++;
        const target = pr.parseSyllable(item.syllable);
        // 框照音節結構：有聲母／韻腹／韻尾正有該框，聲調框一定有
        const wantCats = ['i', 'n', 'c'].filter(c => ({ i: target.onset, n: target.nucleus, c: target.coda })[c]).concat('t');
        assert.deepStrictEqual(bank.cats, wantCats, where);
        assert.strictEqual(bank.cats.map(c => bank.correct[c]).join(''), item.syllable, where);
        const correctHpp = pr.numericSyllableToHpp(item.syllable, d);
        for (const cat of bank.cats) {
          assert.ok(bank.parts[cat].includes(bank.correct[cat]), `${where} ${cat} 無正解卡`);
          assert.strictEqual(new Set(bank.parts[cat]).size, bank.parts[cat].length, `${where} ${cat} 卡重複`);
          assert.ok(bank.parts[cat].length <= 6, `${where} ${cat} 卡忒多`);
          assert.ok(bank.parts[cat].every(v => v !== ''), `${where} ${cat} 有空卡`);
        }
        // 調卡个調符毋重複
        const glyphs = bank.parts.t.map(t => bank.toneGlyphs[t]);
        assert.ok(glyphs.every(Boolean) && new Set(glyphs).size === glyphs.length, `${where} 調符 ${glyphs}`);
        // 塞音尾淨跟塞音尾、入聲調淨跟入聲調
        if (bank.parts.c) assert.ok(bank.parts.c.every(c => isStop(c) === isStop(target.coda)), `${where} 韻尾混著 ${bank.parts.c}`);
        const tonePool = isStop(target.coda) ? idx.rushengTones : idx.shushengTones;
        assert.ok(bank.parts.t.every(t => tonePool.includes(t) || t === target.tone), `${where} 調類混著 ${bank.parts.t}`);
        // 任何錯个組法都毋做得拼出合法異讀、抑係顯示摎正解共樣
        const P = c => bank.parts[c] || [''];
        for (const i of P('i')) for (const n of P('n')) for (const c of P('c')) for (const t of P('t')) {
          const raw = i + n + c + t;
          if (raw === item.syllable) continue;
          assert.ok(!excluded.has(raw), `${where} 組得出異讀 ${raw}`);
          assert.notStrictEqual(pr.numericSyllableToHpp(raw, d), correctHpp, `${where} ${raw} 顯示摎正解共樣`);
        }
      }
    }
  }
  assert.ok(spellable / words > 0.85, `${d} 打拼音可出比例 ${spellable}/${words}`);
  assert.ok(banks / (banks + fallback) > 0.98, `${d} 組音節卡組成功率 ${banks}/${banks + fallback}`);
  console.log(`${d}：詞 ${words}、可打拼音 ${(100 * spellable / words).toFixed(1)}%、組音節卡組 ${banks}（退回選擇題 ${fallback}）`);
}

// ── 3. 四類都答著過个音節出組音節題；forceCompose 直接出 ──
(async () => {
  const progress = {};
  global.getProgress = async key => progress[key] || null;
  const learned = [{ word: find('四基', '發燒') }];
  const [q0] = await qg.selectSyllableQuestionsForSession(learned, [], 20000, 1);
  assert.ok(q0 && q0.syllableType !== 'x' && !q0.compose, '新音節先出分類題');
  const [q1] = await qg.selectSyllableQuestionsForSession(learned, [], 20000, 1, { forceCompose: true });
  assert.ok(q1 && q1.syllableType === 'x' && q1.compose && q1.options.length === 0, '強制出組音節題');
  progress[q1.progressKey] = { ef: 250, interval: 1, reps: 1, due: 20000, typeReps: { i: 1, n: 1, c: 1, t: 1 }, typeLastGrade: {}, seenChars: '' };
  const qs = await qg.selectSyllableQuestionsForSession(learned, [], 20000, 2);
  const learnedQ = qs.find(q => q.progressKey === q1.progressKey);
  assert.ok(learnedQ && learnedQ.compose, '學會个音節出組音節題');

  // ── 4. 題型平衡（平哥 20261213）：新題型補到最低次數＋每局每種題型上限 ──
  assert.strictEqual(qg.getTypeRepFloor(['m', 'd', 'k'], 'k', { reps: 5, typeReps: { m: 5, d: 4 } }), 4);
  assert.strictEqual(qg.getTypeRepFloor(['m', 'k'], 'k', { reps: 7, typeReps: {} }), 7, '舊詞卡無 typeReps.m 用 reps');
  assert.strictEqual(qg.getTypeRepFloor(['m', 'k'], 'k', null), 0);
  assert.strictEqual(qg.nextTypeRepCount(undefined, 4), 5, '打拼音第一擺補到 4 再 +1');
  assert.strictEqual(qg.nextTypeRepCount(1, 4), 5, '已經玩過幾擺个也補上');
  assert.strictEqual(qg.nextTypeRepCount(6, 4), 7, '本來就較多个照常 +1');
  // 補過後，下一擺就輪著別个題型
  const afterK = { reps: 5, typeReps: { m: 5, d: 4, k: qg.nextTypeRepCount(undefined, 4) } };
  assert.strictEqual(qg.pickLeastPracticedType(['m', 'd', 'k'], afterK), 'd');

  const today = Math.floor(Date.now() / 86400000);
  const pool = window['四基'].content.slice(0, 120).map((r, i) => ({ ...r, dataVarName: '四基', progressKey: `bal${i}|m` }))
    .filter(w => qg.isEligibleForType(w, 'k')).slice(0, 30);
  const balProgress = Object.fromEntries(pool.map(w => [w.progressKey,
    { ef: 250, interval: 3, reps: 5, due: today, typeReps: { m: 5, d: 4 }, typeLastGrade: { m: 'good', d: 'good' } }]));
  global.getProgress = async key => balProgress[key] || null;
  global.getWordsForDialectAndLevel = () => pool;
  const session = await qg.generateGameSession('四', '四基', { types: ['m', 'd', 'k'], reviewOnly: true });
  const kCount = session.filter(q => q.type === 'k').length;
  assert.ok(session.length >= 10, `純復習局題數 ${session.length}`);
  assert.ok(kCount <= Math.ceil(session.length / 3), `打拼音 ${kCount} 題，超過每局上限`);
  assert.ok(session.filter(q => q.type === 'k').every(q => q.typeRepFloor === 4), '打拼音題帶 floor');
  console.log('組音節題摎打拼音題測試全部通過');
})().catch(e => { console.error(e); process.exit(1); });
