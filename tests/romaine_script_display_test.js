const assert = require('assert');
const fs = require('fs');
const path = require('path');

global.localStorage = {
  _data: {},
  getItem(k) {
    return Object.prototype.hasOwnProperty.call(this._data, k) ? this._data[k] : null;
  },
  setItem(k, v) {
    this._data[k] = String(v);
  },
};

global.romaineJoin = require('../js/romaine-join.js');
global.gipConverter = require('../js/gip-converter.js');
global.pfsConverter = require('../js/pfs-converter.js');

require('../js/romaine-auto.js');
const RomaineAutoEngine = global.RomaineAutoEngine;

const reverseToneData = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../reverse_tone_mapping.json'), 'utf8'),
);
const reverseToneMap = reverseToneData.dialect_reverse_map || reverseToneData;
const sandhiRules = JSON.parse(
  fs.readFileSync(path.join(__dirname, '../sandhi_rules.json'), 'utf8'),
);

function makeEngine(dialect = 'xiien', dialectLabel = '四縣', sandhiCode = 'si') {
  const eng = new RomaineAutoEngine();
  eng.dialect = dialect;
  eng.dialectLabel = dialectLabel;
  eng.kiong = sandhiCode;
  eng.sandhiCode = sandhiCode;
  eng.reverseToneMap = reverseToneMap;
  eng.sandhiRules = sandhiRules;
  eng.ready = true;
  return eng;
}

console.log('🧪 Starting Romaine script display tests...');

// 1. 四縣詞彙 HPP / PFS / GIP（分開 vs 連寫）
{
  const eng = makeEngine('xiien', '四縣', 'si');
  const tokens = [
    { han: '客話', hpp: 'hag fa' },
    { han: '食飯', hpp: 'siid fan' },
    { han: '。', hpp: '。', punct: true },
  ];

  // 預設向後相容：不傳 script 一律維持 HPP（none=連寫無空格、space=分音節空格）
  assert.strictEqual(eng.formatTokensToHpp(tokens, 'space'), 'hag fa siid fan。');
  assert.strictEqual(eng.formatTokensToHpp(tokens, 'none'), 'hagfa siidfan。');

  // PFS（四縣）
  assert.strictEqual(eng.formatTokensToHpp(tokens, 'space', 'pfs'), 'ha̍k fa sṳ̍t fan。');
  assert.strictEqual(eng.formatTokensToHpp(tokens, 'none', 'pfs'), 'ha̍k-fa sṳ̍t-fan。');
  assert.strictEqual(eng.formatTokensToHpp(tokens, 'hyphen', 'pfs'), 'ha̍k-fa sṳ̍t-fan。');

  // GIP（有調符相連、無調符加空格）
  // hag（陽入無調符）、siid（陽入無調符）→ 連寫時需加空格；bòd（陰入有調符 ˋ）→ 相連
  assert.strictEqual(eng.formatTokensToHpp(tokens, 'space', 'gip'), 'hag fa siid fan。');
  assert.strictEqual(eng.formatTokensToHpp(tokens, 'none', 'gip'), 'hag fa siid fan。');
  const bodTokens = [{ han: '發病', hpp: 'bòd piang' }];
  assert.strictEqual(eng.formatTokensToHpp(bodTokens, 'none', 'gip'), 'bodˋpiang');
  assert.strictEqual(eng.formatTokensToHpp(bodTokens, 'space', 'gip'), 'bodˋ piang');
  console.log('  ✅ 1. 四縣詞彙 HPP / PFS / GIP（分開與連寫規則） PASS');
}

// 2. 非四縣腔調選 PFS 時自動退回 HPP；選 GIP 照常轉 GIP
{
  const hl = makeEngine('hoiliug', '海陸', 'hoi');
  const tokens = [{ han: '客話', hpp: 'hag fa' }];
  assert.strictEqual(hl.formatTokensToHpp(tokens, 'space', 'pfs'), 'hag fa');
  assert.strictEqual(hl.formatTokensToHpp(tokens, 'space', 'gip'), 'hag fa');

  const hlTone = [{ han: '發病', hpp: 'bòd páng' }];
  assert.strictEqual(hl.formatTokensToHpp(hlTone, 'none', 'pfs'), 'bòdpáng');
  assert.strictEqual(hl.formatTokensToHpp(hlTone, 'none', 'gip'), 'bodˋpangˊ');
  console.log('  ✅ 2. 非四縣腔調 PFS 保護退回 HPP、GIP 五腔通用 PASS');
}

// 3. Sandhi 變調 HTML 保留 HPP 變調判定並正確轉寫輸出
{
  const eng = makeEngine('xiien', '四縣', 'si');
  // 四縣「新食」xín siid：xín（24 陰平）後面有 siid（5 陽入）→ 變調為 11
  const tokens = [{ han: '新食', hpp: 'xín siid' }];

  const hppHtml = eng.formatTokensToSandhiHtml(tokens, 'space', null, 'hpp');
  assert.strictEqual(hppHtml, '<ruby class="sandhi-t11">xín<rt>11</rt></ruby> siid');

  const pfsHtml = eng.formatTokensToSandhiHtml(tokens, 'none', null, 'pfs');
  assert.strictEqual(pfsHtml, '<ruby class="sandhi-t11">sîn<rt>11</rt></ruby>-sṳ̍t');

  const gipHtml = eng.formatTokensToSandhiHtml(tokens, 'none', null, 'gip');
  assert.strictEqual(gipHtml, '<ruby class="sandhi-t11">xinˊ<rt>11</rt></ruby>siid');
  console.log('  ✅ 3. Sandhi 變調 <ruby> 於 HPP / PFS / GIP 輸出皆一致 PASS');
}

// 4. 南四縣括號方音 nanHpp 與饒平卓／桃變體
{
  const si = makeEngine('xiien', '四縣', 'si');
  const nanTokens = [{ han: '黃瓜', hpp: 'vǒng gá', nanHpp: 'vǒng guá' }];
  assert.strictEqual(si.formatTokensToHpp(nanTokens, 'space', 'pfs'), 'vòng kâ (vòng koâ)');
  assert.strictEqual(si.formatTokensToHpp(nanTokens, 'space', 'gip'), 'vongˇ gaˊ (vongˇ guaˊ)');

  const rp = makeEngine('ngiaupin', '饒平', 'ng');
  const rpTokens = [
    { han: '這下', hpp: 'lì ha', zhuolanHpp: 'lî ha', taoyuanHpp: 'lì ha', zhuolanTrust: 'official' },
  ];
  assert.strictEqual(
    rp.formatTokensToVariantHtml(rpTokens, 'space', 'zhuolan', false, 'gip'),
    'liˆ ha',
  );
  console.log('  ✅ 4. 南四縣 nanHpp 與饒平卓／桃變體轉寫 PASS');
}

// 5. 'auto' 模式跟隨 localStorage hakfaDisplayScript
{
  const eng = makeEngine('xiien', '四縣', 'si');
  const tokens = [{ han: '客話', hpp: 'hag fa' }];
  global.localStorage.setItem('hakfaDisplayScript', 'pfs');
  assert.strictEqual(eng.formatTokensToHpp(tokens, 'hyphen', 'auto'), 'ha̍k-fa');
  global.localStorage.setItem('hakfaDisplayScript', 'gip');
  assert.strictEqual(eng.formatTokensToHpp([{ han: '發病', hpp: 'bòd piang' }], 'space', 'auto'), 'bodˋ piang');
  global.localStorage.setItem('hakfaDisplayScript', 'hpp');
  assert.strictEqual(eng.formatTokensToHpp(tokens, 'space', 'auto'), 'hag fa');
  console.log('  ✅ 5. auto 模式跟隨 hakfaDisplayScript PASS');
}

// 6. 括弧地區音 nanHpp 亦套用 sandhi ruby 且不佔用主線 data-syl-idx
{
  const si = makeEngine('xiien', '四縣', 'si');
  const html = si.formatTokensToSandhiHtml(
    [{ han: '煙家', hpp: 'ién gá', nanHpp: 'ián gá' }],
    'none',
    null,
    'hpp',
    true,
  );
  assert.ok(html.includes('(<ruby class="sandhi-t11">ián<rt>11</rt></ruby>\'gá)'), 'nanHpp should include sandhi ruby: ' + html);
  assert.ok(html.includes('data-syl-idx="0"') && html.includes('data-syl-idx="1"') && !html.includes('data-syl-idx="2"'), 'nanHpp should not shift main syllable indices');
  console.log('  ✅ 6. 括弧地區音 nanHpp 連讀變調 ruby 標示 PASS');
}

// 7. 句首單一字母音節（Ň）同步大小寫，括號南四縣方音淨係首字大寫，毋會整隻 ŇG
{
  const si = makeEngine('xiien', '四縣', 'si');
  assert.strictEqual(si._syncCaseWithHpp('ňg ià déu', 'Ň ià déu'), 'Ňg ià déu');
  assert.strictEqual(si._syncCaseWithHpp('ňg', 'Ň'), 'Ňg');
  assert.strictEqual(si._syncCaseWithHpp('ňg', 'ň'), 'ňg');
  // 本來就全大寫个主音節，括號方音繼續跈等全大寫
  assert.strictEqual(si._syncCaseWithHpp('ngái', 'NGÁI'), 'NGÁI');
  assert.strictEqual(si._syncCaseWithHpp('vǒng guá', 'Vǒng gá'), 'Vǒng guá');
  console.log('  ✅ 7. 句首單一字母音節括號方音大小寫 PASS');
}

console.log('🎉 All Romaine script display tests passed!');
