// 教典遊戲：答題後个腔碼（名產碎片用）、聽力題抽樣揀干擾項。
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
// 對原始碼取一段（頂層宣告，到行頭个收尾括號為止）
function slice(src, start, end) {
  const i = src.indexOf(start);
  assert.ok(i >= 0, `尋無 ${start}`);
  return src.slice(i, src.indexOf(end, i) + end.length);
}

// ── 1. getQuestionDialects：用 main.js 真个 ACCENT_INFO ──
{
  const ui = read('js/game/game-ui.js');
  const ctx = vm.createContext({ varNameFromProgressKey: require('../js/game/game-data.js').varNameFromProgressKey });
  vm.runInContext(slice(read('main.js'), 'const ACCENT_INFO = {', '\n};'), ctx);
  vm.runInContext(slice(ui, 'function getQuestionDataVarName(', '\n}'), ctx);
  vm.runInContext(slice(ui, 'function getQuestionDialects(', '\n}'), ctx);
  const dialects = (targetWord) => [...ctx.getQuestionDialects({ targetWord })];

  const codes = { 四: 'si', 南: 'na', 海: 'ha', 大: 'da', 平: 'rh', 安: 'zh' };
  for (const [ch, code] of Object.entries(codes)) {
    assert.deepStrictEqual(dialects({ dataVarName: `教典${ch}`, 客家語: '食飯' }), [code], `教典${ch}`);
    assert.deepStrictEqual(dialects({ progressKey: `g${ch}123|m`, 客家語: '食飯' }), [code], `進度鍵 g${ch}`);
  }
  assert.deepStrictEqual(dialects({ dataVarName: '教典四', 客家語: '食【飯】' }), ['si'], '教典四縣毋加南四縣');
  // 認證照舊
  assert.deepStrictEqual(dialects({ dataVarName: '四基', 客家語: '食飯' }), ['si']);
  assert.deepStrictEqual(dialects({ dataVarName: '四基', 客家語: '食【飯】' }), ['si', 'na']);
  assert.deepStrictEqual(dialects({ dataVarName: '海中高', 客家語: '食【飯】' }), ['ha']);
  assert.deepStrictEqual(dialects({ dataVarName: '', 客家語: '食飯' }), [], '對毋著腔就空陣列');
}

// ── 2. 聽力題：大詞庫淨抽樣算相似度，選項照規則 ──
{
  Object.assign(global, require('../js/game/phonology-rules.js'), require('../js/game/game-data.js'));
  const { buildOptionsForType, getChineseCharCount } = require('../js/game/question-gen.js');
  const HAN = '食飯天公水火山林田屋人心手口日月風雨花草';
  // 每讀一擺標音就記數：抽樣以外个詞毋好去讀（算相似度正會讀著）
  let reads = 0;
  const makeWord = (i, len) => {
    let han = '';
    for (let k = 0, n = i; k < len; k++) { han += HAN[n % HAN.length]; n = Math.floor(n / HAN.length); }
    const pinyin = Array.from({ length: len }, (_, k) => `ab${(i + k) % 97}`).join(' ') + ` x${i}`;
    return { 客家語: han, progressKey: `g四${len}-${i}|m`, get 客語標音_查詢() { reads++; return pinyin; } };
  };
  const pool = [];
  for (let i = 0; i < 400; i++) pool.push(makeWord(i, 1));
  for (let i = 0; i < 6000; i++) pool.push(makeWord(i, 2));
  const target = { 客家語: '東西', 客語標音_查詢: 'dung24 xi24', progressKey: 'g四target|m' };
  pool.push(target);

  for (let round = 0; round < 20; round++) {
    reads = 0;
    const options = buildOptionsForType(target, 'l', pool);
    assert.strictEqual(options.length, 4);
    assert.strictEqual(new Set(options).size, 4, '選項毋好重複');
    assert.ok(options.includes(target), '愛有正解');
    assert.ok(options.every((o) => getChineseCharCount(o.客家語) === 2), '同音節數个有夠，就毋好用別種');
    assert.ok(reads <= 300 * 3, `淨抽樣个詞做得算相似度（讀 ${reads} 擺）`);
  }

  // 詞庫細（毋使抽樣）：干擾項還係同音節數裡肚最相像个 7 個
  const near = ['dung24 xi11', 'dung24 xi31', 'dung11 xi24', 'dung31 xi24', 'dung55 xi24', 'dung24 xi55', 'dung24 xib2']
    .map((p, i) => ({ 客家語: `東${HAN[i]}`, 客語標音_查詢: p, progressKey: `near${i}` }));
  const far = Array.from({ length: 100 }, (_, i) => ({ 客家語: `${HAN[i % 20]}${HAN[(i + 7) % 20]}`, 客語標音_查詢: `ngiong55 kieu${i}`, progressKey: `far${i}` }));
  for (let round = 0; round < 20; round++) {
    const options = buildOptionsForType(target, 'l', [...far, ...near, target]);
    assert.ok(options.every((o) => o === target || near.includes(o)), '細詞庫愛揀最相像个');
  }

  // 同音節數个毋夠：用其他音節數个補；同字、同音个毋好做干擾項
  const few = [
    target,
    { 客家語: '東西', 客語標音_查詢: 'dung55 xi55', progressKey: 'same-han' },
    { 客家語: '冬西', 客語標音_查詢: 'dung24xi24', progressKey: 'same-sound' },
    { 客家語: '東山', 客語標音_查詢: 'dung24 san24', progressKey: 'ok2' },
    { 客家語: '東', 客語標音_查詢: 'dung24', progressKey: 'ok1' },
    { 客家語: '東西南', 客語標音_查詢: 'dung24 xi24 nam11', progressKey: 'ok3' },
  ];
  const keys = buildOptionsForType(target, 'l', few).map((o) => o.progressKey).sort();
  assert.deepStrictEqual(keys, ['g四target|m', 'ok1', 'ok2', 'ok3'].sort());
}

console.log('gip_game_test：全部通過');
