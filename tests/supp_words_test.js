// tests/supp_words_test.js
// 驗證客源翠補詞（data/supp/補詞-{腔}）：格式、釋義、出處、無摎別个詞庫重複、斷詞毋會讀著自家（無循環）
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const DIALECTS = ['四', '南', '海', '大', '平', '安'];
const root = path.join(__dirname, '..');
const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; } else if (c === '"') quoted = false; else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const headers = rows.shift().map((h) => h.replace(/^\ufeff/, ''));
  return rows.map((r) => Object.fromEntries(headers.map((h, i) => [h, r[i] || ''])));
}
const readJson = (rel) => {
  const { name, content } = JSON.parse(read(rel));
  return { name, rows: parseCsv(content) };
};

console.log('🧪 Starting supp words (客源翠補詞) tests...');

const words = {};
DIALECTS.forEach((d) => {
  const { name, rows } = readJson(`data/supp/補詞-${d}.json`);
  assert.strictEqual(name, `補詞${d}`);
  assert.ok(rows.length > 0, `補詞${d} 係空个`);
  const seen = new Set();
  rows.forEach((r, i) => {
    const w = r['客家語'];
    assert.strictEqual(r['編號'], `suppw-${i + 1}`);
    assert.strictEqual(r['分類'], '例句補詞');
    assert.strictEqual(r.sourceType, 'supp');
    assert.strictEqual(r.sourceName, `補詞${d}`);
    assert.ok(Array.from(w).length >= 2, `${d}「${w}」係單字，愛歸補字典`);
    ['客語標音_顯示', '客語標音_查詢'].forEach((h) => {
      assert.strictEqual(r[h].split(' ').length, Array.from(w).length, `${d}「${w}」${h} 音節數毋著：${r[h]}`);
    });
    assert.ok(r['客語標音_查詢'].split(' ').every((s) => /^[a-z]+\d+$/.test(s)), `${d}「${w}」查詢音毋著：${r['客語標音_查詢']}`);
    assert.ok(!seen.has(w), `${d}「${w}」重複`);
    seen.add(w);
  });
  words[d] = rows;
});
console.log(`  ✅ 1. 六腔格式 PASS（${DIALECTS.map((d) => d + words[d].length).join(' ')}）`);

DIALECTS.forEach((d) => words[d].forEach((r) => {
  assert.ok(r['華語詞義'].includes('程式對例句收集') && r['華語詞義'].includes('歡迎審查'), '釋義愛照實寫係程式收个');
  assert.ok(!r['華語詞義'].includes('語感'), '補詞無人工判斷，毋好寫「語感」');
  assert.match(r['備註'], /^音(對齊|逐字推).*；例句 \d+ 條：.*「[^」]+」/, `${d}「${r['客家語']}」愛有推音依據摎例句出處`);
}));
console.log('  ✅ 2. 釋義、推音依據、例句出處 PASS');

// 同腔任一詞庫已經有收个詞，補詞愛自動退場
const strip = (s) => s.replace(/【.*?】/g, '').replace(/[（(].*?[）)]/g, '').trim();
DIALECTS.forEach((d) => {
  const files = [`data/gip/20261020-${d}.json`, `data/curated/加詞-${d}.json`, `data/supp/補字典-${d}.json`];
  if (d !== '南') files.push(`data/loanwords/外來語-${d}.json`, ...['基', '初', '中', '中高', '高'].map((lv) => `data/cert/115${d}${lv}.json`));
  const known = new Set(files.flatMap((f) => readJson(f).rows.flatMap((r) => strip(r['客家語']).split(/[、／/]/))));
  const clash = words[d].filter((r) => known.has(r['客家語'])).map((r) => r['客家語']);
  assert.deepStrictEqual(clash, [], `${d}：這兜詞別个詞庫已經有收`);
});
console.log('  ✅ 3. 無摎別个詞庫重複 PASS');

// 淨收判斷表寫「收」个；人工排除个毋做得出現
const judged = new Map(parseCsv(read('data/supp/補詞-判斷.csv')).map((r) => [r['詞'], r['判斷']]));
const excluded = parseCsv(read('data/supp/補詞-排除.csv'));
DIALECTS.forEach((d) => {
  const have = new Set(words[d].map((r) => r['客家語']));
  have.forEach((w) => assert.strictEqual(judged.get(w), '收', `${d}「${w}」判斷表無寫「收」`));
  excluded.filter((r) => !r['腔'] || r['腔'] === d).forEach((r) => assert.ok(!have.has(r['詞']), `${d}「${r['詞']}」已經人工排除`));
});
console.log('  ✅ 4. 判斷表、排除清單 PASS');

// 斷詞用蘿蔓生菜引擎：引擎若讀補詞，自家收个詞就會影響下一擺收麼个
['scripts/segment_example_sentences.js', 'js/romaine-auto.js', 'scripts/build_romaine_stats.py'].forEach((f) => {
  assert.ok(!read(f).includes('補詞-'), `${f} 毋做得讀補詞（會循環）`);
});
console.log('  ✅ 5. 斷詞無讀補詞（無循環） PASS');

const mainJs = read('main.js');
DIALECTS.forEach((d) => {
  assert.ok(mainJs.includes(`'data/supp/補詞-${d}.json'`), `main.js 無載補詞-${d}.json`);
  assert.ok(mainJs.includes(`window['補詞${d}']`), `查詞無用著補詞${d}`);
});
console.log('  ✅ 6. 查詢網站六腔都有載 PASS');
console.log('🎉 All supp words tests passed!');
