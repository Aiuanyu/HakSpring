// tests/curated_test.js
// 驗證愛灣語加詞（data/curated/）：JSON 產出摎補字典 JSON 个「人工優先過擬音」
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const DIALECTS = ['四', '海', '大', '平', '安', '南'];
const root = path.join(__dirname, '..');

function readRows(rel) {
  const { name, content } = JSON.parse(fs.readFileSync(path.join(root, rel), 'utf8'));
  const lines = content.replace(/\n$/, '').split('\n');
  const headers = lines[0].split(',');
  // 這幾个檔个欄位值毋會含逗號以外个特殊引號，備註含逗號時用雙引號包，這裡淨驗有引號時整列照 CSV 規則切
  const rows = lines.slice(1).map((line) => {
    const cells = [];
    let cur = '';
    let quoted = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (quoted) {
        if (c === '"' && line[i + 1] === '"') { cur += '"'; i++; } else if (c === '"') quoted = false; else cur += c;
      } else if (c === '"') quoted = true;
      else if (c === ',') { cells.push(cur); cur = ''; } else cur += c;
    }
    cells.push(cur);
    return Object.fromEntries(headers.map((h, i) => [h, cells[i]]));
  });
  return { name, rows };
}

console.log('🧪 Starting curated (愛灣語加詞) tests...');

// 1. 六腔都有檔案，名稱、來源類型、分類摎固定釋義正確
const curated = {};
DIALECTS.forEach((d) => {
  const { name, rows } = readRows(`data/curated/加詞-${d}.json`);
  assert.strictEqual(name, `愛灣語加詞${d}`);
  rows.forEach((r) => {
    assert.strictEqual(r.sourceType, 'curated');
    assert.strictEqual(r.sourceName, `愛灣語加詞${d}`);
    assert.ok(['個人加詞', '推音待審'].includes(r['分類']), `無這種分類：${r['分類']}`);
    assert.ok(!r['華語詞義'].includes('程式自動'), '加詞釋義毋好寫「程式自動」');
  });
  curated[d] = rows;
});
console.log('  ✅ 1. 六腔檔案、來源欄位 PASS');

// 2. 「喺」：四、南、平 --he／he0，海 he33，大「哶」me33
const find = (d, ch) => curated[d].find((r) => r['客家語'] === ch);
assert.strictEqual(find('四', '喺')['客語標音_顯示'], '--he');
assert.strictEqual(find('四', '喺')['客語標音_查詢'], 'he0');
assert.strictEqual(find('南', '喺')['客語標音_顯示'], '--he');
assert.strictEqual(find('南', '喺')['客語標音_查詢'], 'he0');
assert.strictEqual(find('平', '喺')['客語標音_顯示'], '--he');
assert.strictEqual(find('平', '喺')['客語標音_查詢'], 'he0');
assert.strictEqual(find('海', '喺')['客語標音_查詢'], 'he33');
assert.strictEqual(find('大', '哶')['客語標音_查詢'], 'me33');
console.log('  ✅ 2. 喺／哶 讀音 PASS');

// 3. 人工優先過擬音：同腔同字有人工加詞，補字典就毋該有該字个擬音列
DIALECTS.forEach((d) => {
  const supp = readRows(`data/supp/補字典-${d}.json`).rows;
  curated[d].forEach((c) => {
    const clash = supp.filter((r) => r['客家語'] === c['客家語'] && r['分類'] === '擬音');
    assert.strictEqual(clash.length, 0, `${d}「${c['客家語']}」个擬音應該已經被人工加詞蓋掉`);
  });
});
console.log('  ✅ 3. 人工加詞優先過擬音 PASS');

// 4. 推音待審：分類、釋義愛摎人工加詞分得出，照實寫無人聽過，排在人工加詞後背
let pendingTotal = 0;
DIALECTS.forEach((d) => {
  const firstPending = curated[d].findIndex((r) => r['分類'] === '推音待審');
  const reviewed = firstPending < 0 ? curated[d] : curated[d].slice(0, firstPending);
  const pending = firstPending < 0 ? [] : curated[d].slice(firstPending);
  assert.ok(reviewed.length > 0, `${d} 个人工加詞毋見吔`);
  pending.forEach((r) => {
    assert.strictEqual(r['分類'], '推音待審', `${d}「${r['客家語']}」人工加詞愛排在待審前背`);
    assert.ok(r['華語詞義'].includes('待審') && r['華語詞義'].includes('無人聽過'));
    assert.ok(!r['華語詞義'].includes('語感'), '待審無經過人工判斷，釋義毋好寫語感');
    assert.ok(r['備註'], `${d}「${r['客家語']}」待審愛寫依據`);
    // 待審个詞毋收單字，所以毋會影響補字典个擬音
    assert.ok([...r['客家語']].length > 1, `${d}「${r['客家語']}」單字毋做得放待審`);
    assert.strictEqual([...r['客家語']].length, r['客語標音_顯示'].split(' ').length);
    assert.strictEqual(r['客語標音_顯示'].split(' ').length, r['客語標音_查詢'].split(' ').length);
  });
  reviewed.forEach((r) => assert.ok(r['華語詞義'].includes('個人語感')));
  pendingTotal += pending.length;
});
console.log(`  ✅ 4. 推音待審 ${pendingTotal} 筆，摎人工加詞分開 PASS`);

// 5. Romaine：待審个詞讀得出，信賴度淨同補字典共樣；人工加詞照舊係 official
async function testRomaine() {
  global.window = global;
  global.fetch = (url) => {
    const file = path.join(root, String(url).replace(/^\.\//, '').replace(/\?.*$/, ''));
    if (!fs.existsSync(file)) return Promise.resolve({ ok: false, status: 404, json: () => Promise.reject(new Error(url)) });
    return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(JSON.parse(fs.readFileSync(file, 'utf8'))) });
  };
  require('../js/romaine-auto.js');
  const Engine = global.RomaineAutoEngine;
  const engine = new Engine();
  await engine.init('.', 'xiien');
  const reviewed = curated['四'].find((r) => r['客家語'] === '介面');
  const cand = (r) => (engine.lexicon.get(r['客家語']) || []).find((c) => c.hpp === r['客語標音_顯示']);
  assert.strictEqual(cand(reviewed).trust, 'official');
  curated['四'].filter((r) => r['分類'] === '推音待審').forEach((r) => {
    assert.strictEqual(cand(r).trust, 'supp-derived', `「${r['客家語']}」還無審，毋做得當 official`);
    assert.strictEqual(cand(r).label, '愛灣語加詞·待審');
  });
  console.log('  ✅ 5. Romaine 分得出待審 PASS');
}

testRomaine().then(() => console.log('🎉 All curated tests passed!')).catch((e) => {
  console.error(e);
  process.exit(1);
});
