// 音節卡真實資料測試：用六腔認證＋教典全部資料逐詞逐字產題，檢查規格个硬規則。
// 規格：Obsidian 看板卡「復習遊戲 拼音題（音節卡＋詞音題）」。
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
global.window = global;
global.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
console.info = () => {};

// 簡單 CSV 解析（支援引號欄位）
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

// 取最新年度／日期个檔案，換年度資料毋使改測試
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
const DIALECTS = {
  四: { shu: ['11', '24', '31', '55'], ru: ['2', '5'] },
  南: { shu: ['11', '24', '31', '55'], ru: ['2', '5'] },
  海: { shu: ['11', '24', '33', '53', '55'], ru: ['2', '5'] },
  大: { shu: ['113', '31', '33', '35', '53'], ru: ['21', '54'] },
  平: { shu: ['11', '24', '31', '53', '55'], ru: ['2', '5'] },
  安: { shu: ['11', '24', '31', '53', '55'], ru: ['24', '43'] }
};
for (const d of Object.keys(DIALECTS)) {
  if (d !== '南') for (const lv of LEVELS) window[d + lv] = { name: d + lv, content: load(latest('data/cert', d + lv)) };
  window['教典' + d] = { name: '教典' + d, content: load(latest('data/gip', d)) };
}

const find = (varName, han) => {
  const row = window[varName].content.find(r => r['客家語'] === han || r['客家語'].startsWith(han));
  assert.ok(row, `${varName} 尋無 ${han}`);
  return { ...row, dataVarName: varName };
};
const syllables = (varName, han, d) => qg.extractWordSyllables(find(varName, han), d).map(x => x.syllable);

// 1. 異讀展開毋做得害後背个字錯位
assert.deepStrictEqual(syllables('平基', '食飯', '平'), ['shed5', 'pon24']);
assert.deepStrictEqual(syllables('安基', '轉來', '安'), ['zheen31', 'loi53']);
assert.deepStrictEqual(syllables('四基', '飛行機', '四'), ['bi24', 'hang11', 'gi24']);
assert.deepStrictEqual(syllables('大基', '食飯', '大'), ['shid54', 'pon53']);

// 2. 教典「文」標注：主讀音標「文」就註明文讀，「白」在頭前就毋係
const literary = qg.extractWordSyllables(find('教典南', '入口'), '南');
assert.deepStrictEqual(literary.map(x => x.syllable), ['ngib5', 'kieu31']);
assert.ok(literary.every(x => x.isLiterary));
assert.ok(qg.extractWordSyllables(find('教典海', '客話'), '海').every(x => !x.isLiterary));

// 3. 錯誤類別判斷
assert.deepStrictEqual(qg.diffSyllableCategories('teu11', 'deu24'), ['i', 't']);
assert.deepStrictEqual(qg.diffSyllableCategories('teu11', 'tam11'), ['n', 'c']);

// 4. 韻尾題干擾項（平哥 20261212 R3）：無字个音節也做得，塞音尾愛該腔有同調符个調
const kinds = (d, syl) => {
  const out = {};
  for (const c of qg.listCodaCandidates(syl, qg.buildDialectSyllableIndex(d), new Set())) (out[c.kind] ??= []).push(c.raw);
  return out;
};
const gung = kinds('四', 'gung24');
assert.deepStrictEqual(gung.nasal.sort(), ['gum24', 'gun24']);
assert.ok(gung.open.includes('gu24') && !gung.stop, '四縣入聲無上升調，gung24 毋做得配塞音尾');
const vu = kinds('四', 'vu24');
assert.deepStrictEqual(vu.nasal.sort(), ['vum24', 'vun24', 'vung24']);
assert.ok(vu.open.includes('vo24') && !vu.stop);
assert.deepStrictEqual(kinds('四', 'fu31').stop.sort(), ['fub2', 'fud2', 'fug2']);
assert.ok(kinds('安', 'ga24').stop.every(x => x.endsWith('24')), '詔安入聲有上升調');

// 5. 顯示轉做 PFS／GIP，選項也毋做得看起來共樣
const pfs = require('../js/pfs-converter.js');
const { toGIP } = require('../js/gip-converter.js');

const isStop = s => ['b', 'd', 'g'].includes(pr.parseSyllable(s).coda);
const norm = s => s.trim().toLowerCase().normalize('NFC');

for (const [d, tones] of Object.entries(DIALECTS)) {
  const idx = qg.buildDialectSyllableIndex(d);
  assert.deepStrictEqual([...idx.shushengTones].sort(), tones.shu, `${d} 舒聲調類`);
  assert.deepStrictEqual([...idx.rushengTones].sort(), tones.ru, `${d} 入聲調類`);
  if (d === '四') assert.ok(idx.charReadings.get('還').has('van11') && idx.charReadings.get('還').has('han11'));

  const seen = new Set(); // 同字同音同黑名單淨驗一擺，測試正毋會忒久
  let words = 0, aligned = 0, questions = 0, mixed = 0, covered = 0, codaAll = 0, codaFull = 0, toneAll = 0, toneFull = 0;
  for (const vn of (d === '南' ? ['教典南'] : LEVELS.map(lv => d + lv))) {
    for (const row of window[vn].content) {
      if (!gd.isValidGameWord(row)) continue;
      words++;
      const items = qg.extractWordSyllables({ ...row, dataVarName: vn }, d);
      if (items.length) aligned++;
      const shown = row['客語標音_顯示'].match(/[a-zA-ZÀ-ɏḀ-ỿ̀-ͯ]+/g) || [];
      if (items.length) assert.strictEqual(norm(pr.numericSyllableToHpp(items[0].syllable, d)), norm(shown[0]));
      for (const item of items) {
        const where = `${vn} ${row['客家語']}「${item.char}」${item.syllable}`;
        assert.ok(shown.map(norm).includes(norm(pr.numericSyllableToHpp(item.syllable, d))), `${where} 正解毋在顯示欄`);
        if (!idx.syllableSet.has(item.syllable)) continue;
        const excluded = qg.getExcludedSyllables(item, idx);
        const key = `${item.syllable}|${[...excluded].sort().join()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        const cats = qg.getApplicableSyllableCategories(item.syllable, idx, excluded);
        if (!cats.length) continue;
        for (const cat of [...cats, 'x']) {
          const ds = qg.buildSyllableDistractors(item.syllable, cat, cats, idx, excluded);
          questions++;
          const shownOpts = [item.syllable, ...ds].map(s => pr.numericSyllableToHpp(s, d));
          assert.ok(ds.length >= 1 && ds.length <= 3, `${where} ${cat} 干擾項數 ${ds.length}`);
          if (cat === 'c') { codaAll++; if (ds.length === 3) codaFull++; }
          for (const conv of [toGIP, ...('四南'.includes(d) ? [pfs.toPFS] : [])]) {
            const conved = shownOpts.map(s => conv(s));
            assert.strictEqual(new Set(conved).size, conved.length, `${where} ${cat} 轉換後重複 ${shownOpts} → ${conved}`);
          }
          assert.strictEqual(new Set(shownOpts).size, shownOpts.length, `${where} ${cat} 選項顯示重複 ${shownOpts}`);
          for (const x of ds) {
            const diff = qg.diffSyllableCategories(item.syllable, x);
            assert.ok(idx.syllableSet.has(x) || qg.isPronounceable(pr.parseSyllable(x), idx), `${where} ${x} 該腔拼毋出來`);
            assert.ok(!idx.charReadings.get(item.char)?.has(x), `${where} ${x} 係同字合法讀音`);
            assert.ok(!item.excludedSyllables.has(x), `${where} ${x} 係同詞異讀`);
            if (cat === 'c') {
              assert.ok(qg.listCodaCandidates(item.syllable, idx, excluded).some(c => c.raw === x));
              continue;
            }
            assert.strictEqual(isStop(x), isStop(item.syllable), `${where} ${x} 塞音尾／舒聲混用`);
            if (cat === 'x') assert.ok(diff.length >= 1 && diff.length <= 2, `${where} 混合 ${x} 改 ${diff}`);
            else if (cat === 't' && isStop(x)) { // 入聲：另一個調，抑係補个聲母／韻腹
              assert.ok(!diff.includes('c') && !(diff.includes('i') && diff.includes('n')), `${where} ${cat} ${x} 改 ${diff}`);
            } else assert.ok(diff.includes(cat) && (diff.length === 1 || (diff.length === 2 && (cat === 't' || !diff.includes('t')))), `${where} ${cat} ${x} 改 ${diff}`);
          }
          if (cat === 't') {
            toneAll++;
            if (ds.length === 3) toneFull++;
            // 入聲四個選項，兩個調愛各兩個
            if (isStop(item.syllable) && ds.length === 3) {
              const own = ds.filter(x => pr.parseSyllable(x).tone === pr.parseSyllable(item.syllable).tone);
              assert.strictEqual(own.length, 1, `${where} 入聲調分佈 ${ds}`);
            }
          }
          if (cat === 'x') {
            mixed++;
            const all = new Set(ds.flatMap(x => qg.diffSyllableCategories(item.syllable, x)));
            if (cats.every(c => all.has(c))) covered++;
          }
        }
      }
    }
  }
  assert.ok(aligned / words > 0.85, `${d} 對齊率太低 ${aligned}/${words}`);
  assert.ok(covered / mixed > 0.99, `${d} 混合題涵蓋率 ${covered}/${mixed}`);
  assert.ok(codaFull / codaAll > 0.95, `${d} 韻尾題四選項比例 ${codaFull}/${codaAll}`);
  assert.ok(toneFull / toneAll > 0.98, `${d} 聲調題四選項比例 ${toneFull}/${toneAll}`);
  console.log(`${d}：詞 ${words}、對齊 ${(100 * aligned / words).toFixed(1)}%、題 ${questions}、混合涵蓋 ${(100 * covered / mixed).toFixed(2)}%、韻尾題四選項 ${(100 * codaFull / codaAll).toFixed(1)}%、聲調題四選項 ${(100 * toneFull / toneAll).toFixed(1)}%`);
}

// 6. 一個音節淨一張 SRS 卡：每擺到期出一題、題類輪流換，混合題擺最尾（平哥 20261212 R4）
async function testOneCardPerSyllable() {
  // srs.js 無 module.exports
  const computeSM2 = new Function(`${fs.readFileSync(path.join(ROOT, 'js/game/srs.js'), 'utf8')}; return computeSM2;`)();
  const progress = {};
  global.getProgress = async key => progress[key] || null;
  const learned = [{ word: find('四基', '烏') }];
  const cats = [];
  const days = [];
  let day = 20000;
  for (let i = 0; i < 7; i++) {
    const [q, ...rest] = await qg.selectSyllableQuestionsForSession(learned, [], day, 3);
    assert.ok(q && rest.length === 0, '一個音節一擺淨出一題');
    const prev = progress[q.progressKey] || {};
    cats.push(q.syllableType);
    days.push(day - 20000);
    progress[q.progressKey] = {
      ...computeSM2(prev, 'good', day),
      typeReps: { ...prev.typeReps, [q.syllableType]: ((prev.typeReps || {})[q.syllableType] || 0) + 1 },
      typeLastGrade: { ...prev.typeLastGrade, [q.syllableType]: 'good' },
      seenChars: '烏'
    };
    assert.strictEqual((await qg.selectSyllableQuestionsForSession(learned, [], day, 3)).length, 0, '還吂到期就毋再出');
    day = progress[q.progressKey].due;
  }
  assert.deepStrictEqual(Object.keys(progress), ['s四:vu24|s'], '題類毋做得另開卡');
  assert.deepStrictEqual(cats.slice(0, 4).sort(), ['c', 'i', 'n', 't']);
  assert.deepStrictEqual(cats.slice(4), ['x', 'x', 'x']);
  console.log(`單卡輪題：${cats.join('→')}｜第 ${days.join('、')} 天`);
}

testOneCardPerSyllable().then(() => {
  console.log('syllable_card_real_data_test.js: all assertions passed');
}).catch(err => {
  console.error(err);
  process.exit(1);
});
