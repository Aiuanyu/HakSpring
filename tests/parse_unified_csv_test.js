// tests/parse_unified_csv_test.js
// main.js 个 parseUnifiedCsv：引號肚个逗號、真个換行（115安基 6-5 阿姊）、<br> 還原；
// 摎 safeDecodeURIComponent 遇著無效 % 序列毋好拋錯。
const assert = require('assert');
const fs = require('fs');
const path = require('path');

global.window = { SUB_DIALECT_FILL: { 南: null, 美: null } };
global.document = { createElement: () => ({ appendChild: () => {}, querySelector: () => null }) };
global.localStorage = { getItem: () => null, setItem: () => {} };
global.fetch = () => new Promise(() => {}); // main.js 載入時會抓次方言補音，測試毋使
const { parseUnifiedCsv, safeDecodeURIComponent } = require('../main.js');

// 基本：引號肚个逗號、<br> 轉換行
let rows = parseUnifiedCsv('編號,客家語,備註\n1-1,"甲,乙",一<br>二\n\n1-2,丙,\n');
assert.strictEqual(rows.length, 2);
assert.deepStrictEqual(rows[0], { 編號: '1-1', 客家語: '甲,乙', 備註: '一\n二' });
assert.strictEqual(rows[1].客家語, '丙');

// 引號肚有真个換行：愛算一筆
rows = parseUnifiedCsv('編號,客家語,備註,分類\n6-5,阿姊,"本讀ǎ zî\n口語ǎ zè",6社會關係與行為\n6-6,阿哥,,6社會關係與行為');
assert.strictEqual(rows.length, 2);
assert.strictEqual(rows[0].編號, '6-5');
assert.strictEqual(rows[0].備註, '本讀ǎ zî\n口語ǎ zè');
assert.strictEqual(rows[0].分類, '6社會關係與行為');
assert.strictEqual(rows[1].編號, '6-6');

// 真資料：data/cert/115安基.json 个 6-5 阿姊
const cert = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data/cert/115安基.json'), 'utf8'));
rows = parseUnifiedCsv(cert.content);
const ajia = rows.find((r) => r.編號 === '6-5');
assert.ok(ajia, '115安基 6-5 愛在');
assert.strictEqual(ajia.客家語, '阿姊');
// 拆壞个半筆，編號會係「口語ǎ zè"」這款；「此級無此單元」係佔位列，毋算
assert.ok(rows.every((r) => /^\d+-\d+$/.test(r.編號) || r.編號 === '此級無此單元'), '毋好有拆壞个半筆');

// safeDecodeURIComponent
assert.strictEqual(safeDecodeURIComponent('%E5%AE%A2'), '客');
assert.strictEqual(safeDecodeURIComponent('%'), '%');
assert.strictEqual(safeDecodeURIComponent('100%'), '100%');

console.log('✅ parse_unified_csv_test：全部 PASS');
