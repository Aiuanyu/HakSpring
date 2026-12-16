// 配對小關（題型 a，看板「Game 參考 Duolingo 題型」C1 階段 2）个真實資料測試。
// 規則：一關 4–5 對；同字、同音字、同詞个其他合法讀音、華語義共樣个詞毋好同時上桌。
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

const pr = require('../js/game/phonology-rules.js');
Object.assign(global, pr);
const gd = require('../js/game/game-data.js');
Object.assign(global, gd);
const qg = require('../js/game/question-gen.js');

const shuffle = arr => {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const readingsOverlap = (a, b) => {
  const ra = qg.getAllLegalPhoneticReadings(a);
  return [...qg.getAllLegalPhoneticReadings(b)].some(r => ra.has(r));
};
function assertStageOk(stage, label) {
  assert.strictEqual(stage.type, 'a', label);
  assert.ok(['m', 'p', 'l', 'lp'].includes(stage.pairFace), `${label} 卡面`);
  const ws = stage.pairWords;
  assert.ok(ws.length >= qg.PAIR_STAGE_MIN && ws.length <= qg.PAIR_STAGE_MAX, `${label} 對數 ${ws.length}`);
  assert.deepStrictEqual([...stage.leftOrder].sort(), ws.map((_, i) => i), `${label} 左排順序`);
  assert.deepStrictEqual([...stage.rightOrder].sort(), ws.map((_, i) => i), `${label} 右排順序`);
  for (let i = 0; i < ws.length; i++) {
    assert.ok(qg.isPairFaceEligible(ws[i], stage.pairFace), `${label} ${ws[i].客家語} 毋合卡面 ${stage.pairFace}`);
    for (let j = i + 1; j < ws.length; j++) {
      const [a, b] = [ws[i], ws[j]];
      const tag = `${label} ${a.客家語}(${a.客語標音_顯示}) / ${b.客家語}(${b.客語標音_顯示})`;
      assert.notStrictEqual(a.progressKey, b.progressKey, `${tag} 重複`);
      assert.notStrictEqual(qg.cleanClozeWord(a.客家語), qg.cleanClozeWord(b.客家語), `${tag} 同字`);
      assert.ok(!readingsOverlap(a, b), `${tag} 讀音重疊`);
    }
  }
}

// ── 1. 六腔認證＋教典：隨機 30 隻候選詞組一關 ──
const LEVELS = ['基', '初', '中', '中高', '高'];
const DIALECTS = ['四', '南', '海', '大', '平', '安'];
const faceCount = { m: 0, p: 0, l: 0, lp: 0 };
for (const d of DIALECTS) {
  const sets = [];
  if (d !== '南') for (const lv of LEVELS) sets.push([d + lv, load(latest('data/cert', d + lv), d + lv)]);
  sets.push(['教典' + d, load(latest('data/gip', d), '教典' + d)]);
  let built = 0, tried = 0;
  for (const [varName, words] of sets) {
    for (let round = 0; round < 40; round++) {
      tried++;
      const stage = qg.buildPairStage(shuffle(words).slice(0, 30));
      if (!stage) continue;
      built++;
      faceCount[stage.pairFace]++;
      assertStageOk(stage, varName);
    }
  }
  assert.ok(built / tried > 0.97, `${d} 組得成个比例 ${built}/${tried}`);
  console.log(`${d}：組得成 ${built}/${tried}`);
}
assert.ok(Object.values(faceCount).every(c => c > 0), `四種卡面都會出：${JSON.stringify(faceCount)}`);

// ── 2. 同音字、同字毋同時上桌 ──
const siJi = load(latest('data/cert', '四基'), '四基');
const byReading = {};
for (const w of siJi) {
  const r = (w.客語標音_顯示 || '').trim();
  if (r) (byReading[r] = byReading[r] || []).push(w);
}
const homophones = Object.values(byReading).find(ws => ws.length >= 2 && qg.cleanClozeWord(ws[0].客家語) !== qg.cleanClozeWord(ws[1].客家語));
assert.ok(homophones, '四基愛有同音詞好測');
assert.ok(qg.pairWordsConflict(homophones[0], homophones[1]), `${homophones[0].客家語}／${homophones[1].客家語} 同音愛算衝突`);
const fillers = siJi.filter(w => !homophones.includes(w)).slice(0, 40);
for (let round = 0; round < 30; round++) {
  const stage = qg.buildPairStage([homophones[0], homophones[1], ...shuffle(fillers)]);
  assert.ok(stage, '有夠多詞愛組得成');
  const keys = stage.pairWords.map(w => w.progressKey);
  assert.ok(!(keys.includes(homophones[0].progressKey) && keys.includes(homophones[1].progressKey)), '同音詞同時上桌');
}
assert.ok(qg.pairWordsConflict(siJi[0], { ...siJi[0], progressKey: 'dup|m' }), '同字愛算衝突');

// 同詞个其他合法讀音：【】變體摎另外一隻詞个主讀相同
const allSi = siJi.concat(load(latest('data/gip', '四'), '教典四'));
const mainReading = new Map();
for (const w of allSi) {
  const r = (w.客語標音_顯示 || '').replace(/【[^】]*】/g, '').trim();
  if (r && !mainReading.has(r)) mainReading.set(r, w);
}
let variantCase = null;
for (const w of allSi) {
  const m = (w.客語標音_顯示 || '').match(/【([^】]+)】/);
  if (!m) continue;
  const other = mainReading.get(m[1].trim());
  if (other && qg.cleanClozeWord(other.客家語) !== qg.cleanClozeWord(w.客家語)) { variantCase = [w, other]; break; }
}
assert.ok(variantCase, "教典四愛尋得著【變體】摎別隻詞主讀共樣个例");
if (variantCase) {
  assert.ok(qg.pairWordsConflict(variantCase[0], variantCase[1]),
    `${variantCase[0].客家語}【變體】摎 ${variantCase[1].客家語} 同音愛算衝突`);
}

// 華語義共樣抑係包來包去
assert.ok(qg.pairWordsConflict({ 客家語: '阿爸', 客語標音_顯示: 'á ba', 華語詞義: '爸爸' }, { 客家語: '阿爺', 客語標音_顯示: 'á iâ', 華語詞義: '爸爸' }));
assert.ok(qg.pairWordsConflict({ 客家語: '食飯', 客語標音_顯示: 'siid fan', 華語詞義: '吃飯' }, { 客家語: '食', 客語標音_顯示: 'siid', 華語詞義: '吃' }));

// ── 3. 湊毋夠 4 對就無這關；華語義忒長毋上 m 卡面 ──
assert.strictEqual(qg.buildPairStage(siJi.slice(0, 3)), null, '三隻詞組毋成一關');
assert.ok(!qg.isPairFaceEligible({ 客家語: '飯盆頭', 客語標音_顯示: 'fan pǔn těu', 華語詞義: '用來炊煮米飯、盛裝飯菜的大型容器，也就是一般人家裡常用的飯鍋。' }, 'm'));
assert.ok(!qg.isPairFaceEligible({ 客家語: '一二三四', 客語標音_顯示: 'id ngi sam si', 華語詞義: '數' }, 'p'), '四音節毋上拼音卡面');
assert.ok(!qg.isPairFaceEligible({ 客家語: '一二三四', 客語標音_顯示: 'id ngi sam si', 華語詞義: '數' }, 'lp'), '四音節毋上聲音↔拼音卡面');

// ── 4. 出題：一局一關，用這局無出著个已學詞 ──
(async () => {
  const today = Math.floor(Date.now() / 86400000);
  const pool = siJi.slice(0, 60);
  const progress = Object.fromEntries(pool.map(w => [w.progressKey,
    { ef: 250, interval: 3, reps: 5, due: today, typeReps: { m: 5, d: 4 }, typeLastGrade: { m: 'good', d: 'good' } }]));
  global.getProgress = async key => progress[key] || null;
  global.getWordsForDialectAndLevel = () => pool;

  for (const reviewOnly of [true, false]) {
    const session = await qg.generateGameSession('四', '四基', { types: ['m', 'd', 'a'], reviewOnly });
    const stages = session.filter(q => q.type === 'a');
    assert.strictEqual(stages.length, 1, `一局一關（reviewOnly=${reviewOnly}）`);
    assertStageOk(stages[0], '出題');
    const otherKeys = new Set(session.filter(q => q.type !== 'a').map(q => q.targetWord.progressKey));
    assert.ok(stages[0].pairWords.every(w => !otherKeys.has(w.progressKey)), '配對關个詞毋好同這局其他題重複');
    assert.ok(session.filter(q => q.type !== 'a').every(q => ['m', 'd'].includes(q.type)), '其他題毋會派著 a');
  }
  const noPair = await qg.generateGameSession('四', '四基', { types: ['m', 'd'], reviewOnly: true });
  assert.ok(noPair.every(q => q.type !== 'a'), '無勾配對就無這關');
  const onlyPair = await qg.generateGameSession('四', '四基', { types: ['a'], reviewOnly: true });
  assert.strictEqual(onlyPair.filter(q => q.type === 'a').length, 1, '淨勾配對也有一關');
  assert.ok(onlyPair.filter(q => q.type !== 'a').every(q => q.type === 'm'), '淨勾配對時，其他題退回詞義題');

  // 學過个詞全部都在這局出過：用這局出過个詞再組（毋使另外湊）
  const small = pool.slice(0, 8);
  global.getWordsForDialectAndLevel = () => small;
  const tiny = await qg.generateGameSession('四', '四基', { types: ['m', 'a'], reviewOnly: true });
  assert.strictEqual(tiny.filter(q => q.type === 'a').length, 1, '學過个詞全部出過也有配對關');

  // 學過个詞淨三隻：組毋成
  const three = pool.slice(0, 3);
  global.getWordsForDialectAndLevel = () => three.concat(siJi.slice(100, 140)); // 後背个詞無進度＝無學過
  const none = await qg.generateGameSession('四', '四基', { types: ['m', 'a'], reviewOnly: true });
  assert.ok(none.every(q => q.type !== 'a'), '學過个詞無夠 4 隻就無配對關');

  // 20261215 平哥回報：今晡玩過幾局（詞都今晡復習過）、到期詞又分這局出淨，配對關就無出。
  // 一般局（非純復習）：40 隻學過，10 隻到期，其他 30 隻今晡復習過抑係長天期
  const mixed = siJi.slice(200, 240);
  const mixedProgress = Object.fromEntries(mixed.map((w, i) => {
    if (i < 10) return [w.progressKey, { ef: 250, interval: 3, reps: 5, due: today - 1, typeReps: { m: 5 }, typeLastGrade: { m: 'good' } }];
    if (i < 30) return [w.progressKey, { ef: 250, interval: 4, reps: 5, due: today + 4, typeReps: { m: 5 }, typeLastGrade: { m: 'good' } }]; // 今晡復習過
    return [w.progressKey, { ef: 250, interval: 60, reps: 9, due: today + 40, typeReps: { m: 9 }, typeLastGrade: { m: 'good' } }];
  }));
  global.getProgress = async key => mixedProgress[key] || null;
  global.getWordsForDialectAndLevel = () => mixed.concat(siJi.slice(300, 340));
  for (let round = 0; round < 20; round++) {
    const session = await qg.generateGameSession('四', '四基', { types: ['m', 'd', 'a'] });
    const stages = session.filter(q => q.type === 'a');
    assert.strictEqual(stages.length, 1, '今晡玩過幾局也愛有配對關');
    const st = stages[0];
    assertStageOk(st, '今晡玩過');
    assert.strictEqual(st.pairDue.length, st.pairWords.length, 'pairDue 逐對都有');
    st.pairWords.forEach((w, i) => {
      assert.ok(mixedProgress[w.progressKey], `${w.客家語} 愛係學過个詞`);
      assert.strictEqual(st.pairDue[i], mixedProgress[w.progressKey].due <= today, `${w.客家語} 到期標記`);
    });
    const otherKeys = new Set(session.filter(q => q.type !== 'a').map(q => q.targetWord.progressKey));
    const unusedLearned = mixed.filter(w => !otherKeys.has(w.progressKey));
    if (unusedLearned.length >= 30) {
      assert.ok(st.pairWords.every(w => !otherKeys.has(w.progressKey)), '這局以外个學過詞夠多時毋重複');
    }
  }

  console.log(`配對關測試全部通過（卡面次數 ${JSON.stringify(faceCount)}）`);
})().catch(e => { console.error(e); process.exit(1); });
