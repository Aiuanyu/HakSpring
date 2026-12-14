const assert = require('assert');
const vm = require('vm');
const fs = require('fs');
const path = require('path');

// Mock localStorage & window for game-progress.js / cloud-sync.js
const store = {};
global.localStorage = {
  getItem: (k) => (k in store ? store[k] : null),
  setItem: (k, v) => { store[k] = String(v); },
  removeItem: (k) => { delete store[k]; }
};
global.window = global;
global.getFullLevelName = (vn) => `cert${vn}`;

const pr = require('../js/game/phonology-rules.js');
Object.assign(global, pr);

const gd = require('../js/game/game-data.js');
Object.assign(global, gd);

// Load game-progress.js in global context
vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../js/game/game-progress.js'), 'utf8'));

// Load cloud-sync.js for mergeProgress
const cs = require('../js/cloud-sync.js');

const qg = require('../js/game/question-gen.js');

async function runTests() {
  // 1. CONFUSABLE d/t
  assert.ok(pr.CONFUSABLE.d.includes('t'), 'CONFUSABLE.d should include t');
  assert.ok(pr.CONFUSABLE.t.includes('d'), 'CONFUSABLE.t should include d');

  // 2. parseSyllable handles 詔安 -nn without stripping n as coda
  const pInn = pr.parseSyllable('inn11');
  assert.strictEqual(pInn.onset, '');
  assert.strictEqual(pInn.nucleus, 'inn');
  assert.strictEqual(pInn.coda, '');
  assert.strictEqual(pInn.tone, '11');

  const pPiang = pr.parseSyllable('piang55');
  assert.strictEqual(pPiang.onset, 'p');
  assert.strictEqual(pPiang.nucleus, 'ia');
  assert.strictEqual(pPiang.coda, 'ng');
  assert.strictEqual(pPiang.tone, '55');

  // 3. numericSyllableToHpp
  assert.strictEqual(pr.numericSyllableToHpp('teu11', '四'), 'těu');
  assert.strictEqual(pr.numericSyllableToHpp('fad2', '四'), 'fàd');
  assert.strictEqual(pr.numericSyllableToHpp('rheu35', '大'), 'rhéu');
  assert.strictEqual(pr.numericSyllableToHpp('du31', '四'), 'dù');
  assert.strictEqual(pr.numericSyllableToHpp('du31', '大'), 'dû');

  // 4. |p 淨出 2 音節以內个詞；斜線、括號、【】裡肚个異讀也算入音節數
  assert.strictEqual(qg.isEligibleForType({ 客家語: '發燒', 客語標音_顯示: 'fàd séu' }, 'p'), true);
  assert.strictEqual(qg.isEligibleForType({ 客家語: '護理師', 客語標音_顯示: 'fu lí síi' }, 'p'), false);
  assert.strictEqual(qg.isEligibleForType({ 客家語: '烏天暗地', 客語標音_顯示: 'vú tién àm ti' }, 'p'), false);
  assert.strictEqual(qg.isEligibleForType({ 客家語: '肚屎【肚笥】', 客語標音_顯示: 'dù sìi' }, 'p'), true);
  assert.strictEqual(qg.isEligibleForType({ 客家語: '醫院', 客語標音_顯示: 'í ien【í ian】' }, 'p'), false);
  assert.strictEqual(qg.isEligibleForType({ 客家語: '食飯', 客語標音_顯示: 'shed(shid) pón' }, 'p'), false);
  assert.strictEqual(qg.isEligibleForType({ 客家語: '轉', 客語標音_顯示: 'zòn/zhòn' }, 'p'), true);
  assert.strictEqual(pr.parseSyllable('bbu11').onset, 'bb', '詔安 bb 係一個聲母');

  // 5. |p excludes all legal variants of the same word
  const variantWord = {
    progressKey: 'c四基1-3|m',
    客家語: '醫院',
    客語標音_顯示: 'í ien【í ian】',
    dataVarName: '四基'
  };
  const legalReadings = qg.getAllLegalPhoneticReadings(variantWord);
  assert.ok(legalReadings.has('í ien'));
  assert.ok(legalReadings.has('í ian'));
  const distractorsP = qg.generatePinyinDistractors(variantWord, [
    variantWord,
    { progressKey: 'c四基1-4|m', 客家語: '學校', 客語標音_顯示: 'hòg gáu' },
    { progressKey: 'c四基1-5|m', 客家語: '老師', 客語標音_顯示: 'ló síi' },
    { progressKey: 'c四基1-6|m', 客家語: '學生', 客語標音_顯示: 'hòg sén' }
  ]);
  assert.strictEqual(distractorsP.length, 3);
  for (const d of distractorsP) {
    assert.ok(!legalReadings.has(d), `Distractor ${d} should not be a legal reading`);
  }

  // 6. Key format s四:teu11|s not eaten by fold/migrate, arr[7] seenChars preserved, computeSrsSnapshot ignores |s
  store.hakkaLearningProgress = JSON.stringify({
    'c四基1-1|m': [250, 1, 1, 20000, 19999],
    's四:teu11|s': [250, 1, 1, 20000, 19999, { i: 1 }, { i: 'good' }, '頭']
  });
  const folded = foldTypeKeysIntoWordCards(JSON.parse(store.hakkaLearningProgress));
  assert.strictEqual(folded, false, 'foldTypeKeysIntoWordCards must not touch |s keys');
  const prog = await getProgress('s四:teu11|s');
  assert.strictEqual(prog.seenChars, '頭');
  await putProgress('s四:teu11|s', { ...prog, seenChars: '頭投' });
  const prog2 = await getProgress('s四:teu11|s');
  assert.strictEqual(prog2.seenChars, '頭投');
  const snap = computeSrsSnapshot(20000);
  assert.strictEqual(snap.byLevel['四基'].total, 1, 'computeSrsSnapshot must ignore |s keys');

  // 7. mergeProgress merges arr[7] carrier chars union
  const merged = cs.mergeProgress(
    { 's四:teu11|s': [250, 1, 1, 20000, 19999, { i: 1 }, { i: 'good' }, '頭'] },
    { 's四:teu11|s': [250, 1, 1, 20000, 19999, { i: 1 }, { i: 'good' }, '投'] }
  );
  assert.strictEqual(merged['s四:teu11|s'][7].length, 2);
  assert.ok(merged['s四:teu11|s'][7].includes('頭') && merged['s四:teu11|s'][7].includes('投'));

  // 8. Syllable index, legality filter, 入聲 only swaps with 入聲, open/nasal coda rules
  qg.clearSyllableIndexCache();
  const sampleWords = [
    { 編號: '1-1', dataVarName: '四基', 客家語: '骨頭', 客語標音_顯示: 'gùd těu', 客語標音_查詢: 'gud2 teu11', 華語詞義: '骨頭' },
    { 編號: '1-2', dataVarName: '四基', 客家語: '同學', 客語標音_顯示: 'tǔng hòg', 客語標音_查詢: 'tung11 hog5', 華語詞義: '同學' },
    { 編號: '1-3', dataVarName: '四基', 客家語: '學堂', 客語標音_顯示: 'hòg tǒng', 客語標音_查詢: 'hog5 tong11', 華語詞義: '學校' },
    { 編號: '1-4', dataVarName: '四基', 客家語: '頭家', 客語標音_顯示: 'těu gá', 客語標音_查詢: 'teu11 ga24', 華語詞義: '老闆' },
    { 編號: '1-5', dataVarName: '四基', 客家語: '豆腐', 客語標音_顯示: 'tèu fù', 客語標音_查詢: 'teu31 fu31', 華語詞義: '豆腐' },
    { 編號: '1-6', dataVarName: '四基', 客家語: '透早', 客語標音_顯示: 'téu zó', 客語標音_查詢: 'teu55 zo31', 華語詞義: '清晨' },
    { 編號: '1-7', dataVarName: '四基', 客家語: '食飯', 客語標音_顯示: 'sìid fàn', 客語標音_查詢: 'siid5 fan55', 華語詞義: '吃飯' },
    { 編號: '1-8', dataVarName: '四基', 客家語: '七個', 客語標音_顯示: 'cìd ge', 客語標音_查詢: 'cid2 ge55', 華語詞義: '七個' },
    { 編號: '1-9', dataVarName: '四基', 客家語: '失覺', 客語標音_顯示: 'sìd gòg', 客語標音_查詢: 'sid2 gog2', 華語詞義: '失禮' },
    { 編號: '1-10', dataVarName: '四基', 客家語: '出門', 客語標音_顯示: 'cùd mǔn', 客語標音_查詢: 'cud2 mun11', 華語詞義: '出門' },
    { 編號: '1-11', dataVarName: '四基', 客家語: '國王', 客語標音_顯示: 'gùd vǒng', 客語標音_查詢: 'gud5 vong11', 華語詞義: '國王' },
    { 編號: '1-12', dataVarName: '四基', 客家語: '石頭', 客語標音_顯示: 'sàg těu', 客語標音_查詢: 'sag5 teu11', 華語詞義: '石頭' },
    { 編號: '1-13', dataVarName: '四基', 客家語: '色水', 客語標音_顯示: 'sèb sùi', 客語標音_查詢: 'seb2 sui31', 華語詞義: '顏色' },
    { 編號: '1-14', dataVarName: '四基', 客家語: '德行', 客語標音_顯示: 'dèd hàng', 客語標音_查詢: 'ded2 hang55', 華語詞義: '德行' },
    { 編號: '1-15', dataVarName: '四基', 客家語: '豆干', 客語標音_顯示: 'dèu gón', 客語標音_查詢: 'deu55 gon24', 華語詞義: '豆干' }
  ];
  global.window['四基'] = { name: '四基', content: sampleWords };
  const idx = qg.buildDialectSyllableIndex('四', sampleWords);
  assert.ok(idx.syllableSet.has('teu11'));
  assert.ok(idx.rushengTones.includes('2') && idx.rushengTones.includes('5'));
  assert.ok(!idx.rushengTones.includes('11'));

  // 入聲聲調題：一定有另一個入聲調，補个選項也淨做得係入聲
  const gudToneDist = qg.buildSyllableDistractors('gud2', 't', ['i', 'c', 't'], idx);
  assert.strictEqual(gudToneDist[0], 'gud5');
  assert.ok(gudToneDist.every(x => ['2', '5'].includes(pr.parseSyllable(x).tone)));

  // 9. generateGameSession mixes <= 5 syllable cards within 10 questions
  const progressObj = {};
  for (const w of sampleWords.slice(0, 6)) {
    progressObj[gd.generateProgressKey('cert', '四基', w.編號)] = [250, 1, 1, 10000, 9999];
  }
  store.hakkaLearningProgress = JSON.stringify(progressObj);
  const session = await qg.generateGameSession('四縣', '四基', { orderMode: 'random', mixMode: 'reviewFirst', types: ['m', 'p'] });
  const sylQs = session.filter(q => q.type === 's');
  assert.ok(sylQs.length >= 1 && sylQs.length <= 5, `Expected 1..5 syllable questions, got ${sylQs.length}`);
  assert.ok(session.length <= 10 + 5, 'Total session size within expected bounds');
  for (const sq of sylQs) {
    assert.ok(sq.options.includes(sq.correctHpp), 'Syllable question options must include correct answer');
    assert.ok(!sq.isPlanting, 'Syllable cards must never be marked isPlanting');
  }

  // 10. 純復習模式：音節題佔在 15 題內，毋做得加到 18 題；每題至少兩個選項
  const many = [];
  for (let i = 0; i < 20; i++) many.push({ ...sampleWords[i % sampleWords.length], 編號: `2-${i + 1}` });
  global.window['四基'] = { name: '四基', content: many };
  qg.clearSyllableIndexCache();
  const today = Math.floor(Date.now() / 86400000);
  store.hakkaLearningProgress = JSON.stringify(Object.fromEntries(
    many.map(w => [gd.generateProgressKey('cert', '四基', w.編號), [250, 1, 1, today - 1, today - 2]])
  ));
  const review = await qg.generateGameSession('四縣', '四基', { orderMode: 'random', reviewOnly: true, types: ['m', 'p'] });
  assert.strictEqual(review.length, 15, `純復習一局愛 15 題，實際 ${review.length}`);
  const reviewSyl = review.filter(q => q.type === 's');
  assert.strictEqual(reviewSyl.length, 5, '純復習一局音節題最多 5 題（平哥 20261213 由 7 降到 5）');
  const normal = await qg.generateGameSession('四縣', '四基', { orderMode: 'random', mixMode: 'reviewFirst', types: ['m', 'p'] });
  assert.strictEqual(normal.filter(q => q.type === 's').length, 5, '一般局音節題最多 5 題');
  assert.strictEqual(normal.filter(q => !q.isPlanting).length, 10, '音節題佔在 10 題內');
  for (const q of reviewSyl) {
    assert.ok(q.options.length >= 2, '音節題至少愛兩個選項');
    assert.strictEqual(q.optionSyllables[q.correctHpp], q.targetSyllable);
  }

  // 混合題新同音字答毋著：reps／interval／ef 毋動，淨排天光日（毋好照 SM-2 hard 加 reps）
  const srsCode = fs.readFileSync(path.join(__dirname, '../js/game/srs.js'), 'utf8');
  const { computeSM2: sm2, computeSyllableSoftMiss } = new Function(`${srsCode}; return { computeSM2, computeSyllableSoftMiss };`)();
  const learned = { ef: 250, interval: 15, reps: 3, due: 200 };
  const soft = computeSyllableSoftMiss(learned, 200);
  assert.deepStrictEqual(soft, { ef: 250, interval: 15, reps: 3, due: 201 }, '輕失誤毋改 reps／interval／ef，due＝今晡＋1');
  const hard = sm2(learned, 'hard', 200);
  assert.ok(hard.reps > soft.reps && hard.due > soft.due, 'SM-2 hard 會加 reps 拉後，輕失誤毋好照佢');

  console.log('syllable_card_test.js: all assertions passed');
}

runTests().catch(err => {
  console.error(err);
  process.exit(1);
});
