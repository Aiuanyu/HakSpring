// 字卡排序題（題型 o，看板「Game 參考 Duolingo 題型」C1 階段 4）个真實資料測試。
// 規則：用 data/segmented 斷好个例句；一題 3–8 張卡，長句挖小句（抑係 8 張一段）出、前後毋出；
// 斷詞資料對毋著現在个例句就毋出；譯句愛有對得著个翻譯、聽句愛歸句又有句音檔；新詞同一局毋種 o。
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

// ── 1. 六腔認證＋教典：逐隻詞查候選句 ──
const LEVELS = ['基', '初', '中', '中高', '高'];
const DIALECTS = ['四', '南', '海', '大', '平', '安'];
const report = [];
let checked = 0, windows = 0, withTr = 0, withRoman = 0;
for (const d of DIALECTS) {
  const sets = [];
  if (d !== '南') for (const lv of LEVELS) sets.push([d + lv, load(latest('data/cert', d + lv), d + lv)]);
  sets.push(['教典' + d, load(latest('data/gip', d), '教典' + d)]);
  for (const [name, words] of sets) {
    const segFile = path.join(ROOT, 'data/segmented', `${name}.json`);
    assert.ok(fs.existsSync(segFile), `欠 data/segmented/${name}.json`);
    qg.setSentenceCards(name, JSON.parse(fs.readFileSync(segFile, 'utf8')));
    let eligible = 0, withEx = 0;
    for (const w of words) {
      if (w.例句) withEx++;
      const cands = qg.getSentenceOrderCandidates(w);
      if (cands.length) eligible++;
      for (const c of cands) {
        checked++;
        assert.ok(c.cards.length >= qg.ORDER_MIN_CARDS && c.cards.length <= qg.ORDER_MAX_CARDS, `${name} ${w.編號} 卡數 ${c.cards.length}`);
        assert.ok(c.cards.every(x => x && !/[，。！？；：、]/.test(x)), `${name} ${w.編號} 字卡有標點：${c.cards.join('/')}`);
        if (c.whole) {
          if (c.translation) withTr++;
        } else {
          windows++;
          assert.ok(!c.translation, `${name} ${w.編號} 挖段毋好有翻譯`);
        }
        assert.strictEqual(c.romans.length, c.cards.length, `${name} ${w.編號} 羅馬字摎卡數對毋著`);
        assert.ok(['auto', 'verified', 'confirmed'].includes(c.trust));
        if (c.romans.every(Boolean)) withRoman++;
      }
      if (cands.length) {
        const q = qg.pickSentenceOrder(w);
        assert.strictEqual(q.orderBank.length, q.orderCards.length);
        assert.deepStrictEqual([...q.orderBank].sort((a, b) => a - b), q.orderCards.map((_, i) => i), '打散順序愛係全部卡个排列');
        assert.ok(qg.checkSentenceOrder(q, q.orderCards), '原本順序愛算著');
        assert.ok(['n', 't', 'l'].includes(q.orderMode));
        if (q.orderMode === 't') assert.ok(q.orderTranslation, '譯句愛有翻譯');
      }
    }
    report.push(`${name}：${eligible}/${withEx}`);
  }
}
console.log(`有例句个詞做得出字卡排序（詞數／有例句詞數）：${report.join('、')}`);
console.log(`候選 ${checked} 句（挖段 ${windows}、有對得著翻譯 ${withTr}、卡卡有羅馬字 ${withRoman}）`);

// ── 2. 斷詞資料摎例句對毋著（資料改版）就毋出 ──
{
  qg.setSentenceCards('測', { items: { '1-1': [{ t: '佢 食 飯 吂 ？' }] } });
  const w = { 編號: '1-1', 客家語: '食飯', 例句: '佢食飯吂？', 翻譯: '他吃飯了嗎？', dataVarName: '測', progressKey: '測1-1|m' };
  assert.strictEqual(qg.getSentenceOrderCandidates(w).length, 1);
  const changed = { ...w, 例句: '佢食晝吂？' };
  assert.strictEqual(qg.getSentenceOrderCandidates(changed).length, 0, '例句改過就毋好出');
  // 括號並列寫法：主寫法對得著就照出
  const paren = { ...w, 例句: '佢食（吃）飯吂？' };
  assert.strictEqual(qg.getSentenceOrderCandidates(paren).length, 1);
  // 無載著資料：毋出
  assert.strictEqual(qg.isSentenceOrderEligible({ ...w, dataVarName: '無' }), false);
  // 打散後至少一種毋共樣，共樣字卡換位所也算著
  const q = qg.pickSentenceOrder(w, { mode: 't' });
  assert.strictEqual(q.orderMode, 't');
  assert.strictEqual(q.orderTranslation, '他吃飯了嗎？');
  assert.ok(!qg.checkSentenceOrder(q, ['食', '佢', '飯', '吂']));
  const dup = { orderCards: ['好', '好', '食'] };
  assert.ok(qg.checkSentenceOrder(dup, ['好', '好', '食']));
}

// ── 2b. Romaine 羅馬字：h 用「/」分卡，標點係空；挖段、小句摎卡對齊；v 係人工審過 ──
{
  qg.setSentenceCards('羅', { items: {
    '1-1': [{ t: '佢 食 飯 吂 ？', h: 'gǐ/siid/fan/mǎng/', v: 1 }],
    '1-2': [{ t: '佢 今晡日 歸日 都 在 屋下 ， 摎 老弟 共下 看 電視 。', h: 'gǐ/gín bú ngìd/gúi ngìd/du/cai/vùg ká//lau/lǒ tái/kiung ha/kon/tien sii/' }],
    '1-3': [{ t: '佢 食 飯 吂 ？', h: 'gǐ/siid/fan' }]
  } });
  const base = { 客家語: '食飯', 翻譯: '', dataVarName: '羅' };
  const c1 = qg.getSentenceOrderCandidates({ ...base, 編號: '1-1', 例句: '佢食飯吂？' })[0];
  assert.deepStrictEqual(c1.romans, ['gǐ', 'siid', 'fan', 'mǎng']);
  assert.strictEqual(c1.trust, 'verified');
  const c2 = qg.getSentenceOrderCandidates({ ...base, 客家語: '電視', 編號: '1-2', 例句: '佢今晡日歸日都在屋下，摎老弟共下看電視。' });
  assert.deepStrictEqual(c2.map(c => c.romans.join('/')), ['gǐ/gín bú ngìd/gúi ngìd/du/cai/vùg ká', 'lau/lǒ tái/kiung ha/kon/tien sii']);
  assert.ok(c2.every(c => c.trust === 'auto'));
  const c3 = qg.getSentenceOrderCandidates({ ...base, 編號: '1-3', 例句: '佢食飯吂？' })[0];
  assert.deepStrictEqual(c3.romans, ['', '', '', ''], '對毋著就無羅馬字');
  const q = qg.pickSentenceOrder({ ...base, 編號: '1-1', 例句: '佢食飯吂？' });
  assert.deepStrictEqual(q.orderRomans, ['gǐ', 'siid', 'fan', 'mǎng']);
  assert.strictEqual(q.orderTrust, 'verified');
}

// ── 3. 長句挖段：9 張以上切小句；小句全部忒長就挖包本詞个 8 張 ──
{
  qg.setSentenceCards('長', { items: {
    '1-1': [{ t: '佢 今晡日 歸日 都 在 屋下 ， 摎 老弟 共下 看 電視 、 食 點心 。' }],
    '1-2': [{ t: '一 二 三 四 五 六 七 八 九 十 。' }]
  } });
  const w1 = { 編號: '1-1', 客家語: '電視', 例句: '佢今晡日歸日都在屋下，摎老弟共下看電視、食點心。', 翻譯: '他今天整天都在家，和弟弟一起看電視、吃點心。', dataVarName: '長' };
  const c1 = qg.getSentenceOrderCandidates(w1);
  assert.deepStrictEqual(c1.map(c => c.cards.join('/')), ['佢/今晡日/歸日/都/在/屋下', '摎/老弟/共下/看/電視']);
  assert.ok(c1.every(c => !c.whole && !c.translation));
  assert.deepStrictEqual(qg.sentenceOrderModes(w1, c1[0]), ['n'], '挖段淨出無提示个排序');
  for (let i = 0; i < 20; i++) assert.ok(qg.pickSentenceOrder(w1).orderCards.includes('電視'), '挖段以包本詞个優先');
  const w2 = { 編號: '1-2', 客家語: '九', 例句: '一二三四五六七八九十。', 翻譯: '', dataVarName: '長' };
  const c2 = qg.getSentenceOrderCandidates(w2);
  assert.strictEqual(c2.length, 1);
  assert.strictEqual(c2[0].cards.length, 8);
  assert.ok(c2[0].cards.includes('九'), '挖段愛包本詞');
}

// ── 4. 新詞同一局毋種 o（摎 k、r 共樣）──
{
  const src = fs.readFileSync(path.join(ROOT, 'js/game/question-gen.js'), 'utf8');
  assert.ok(/otherTypes = wordTypes\.filter\([^)]*t !== 'o'/.test(src), '種植連發愛排除 o');
  assert.ok(src.includes("if (type === 'o') return isSentenceOrderEligible(targetWord);"));
}

console.log('sentence_order_test: all passed');
