const assert = require('assert');
const {
  getEnvTitlePrefix,
  formatEnvTitle,
  applyEnvTitle,
} = require('../js/env-title.js');

const BASE = '客源翠 HakSpring';

// 1. 正式站：毋使前綴
assert.strictEqual(
  getEnvTitlePrefix({ hostname: 'hakspring.pages.dev', port: '' }),
  '',
);
assert.strictEqual(
  formatEnvTitle(BASE, { hostname: 'hakspring.pages.dev', port: '' }),
  BASE,
);

// 2. Cloudflare 前綴測試網域：[前綴] …
assert.strictEqual(
  getEnvTitlePrefix({ hostname: 'feat-garden-poc.hakspring.pages.dev', port: '' }),
  '[feat-garden-poc] ',
);
assert.strictEqual(
  formatEnvTitle('四縣基礎級 - 客源翠 HakSpring', {
    hostname: 'feat-garden-poc.hakspring.pages.dev',
    port: '',
  }),
  '[feat-garden-poc] 四縣基礎級 - 客源翠 HakSpring',
);

// 3. Caddy .localhost 網域：hakspring.localhost -> [localhost]，其他 -> [網域]
assert.strictEqual(
  getEnvTitlePrefix({ hostname: 'hakspring.localhost', port: '' }),
  '[localhost] ',
);
assert.strictEqual(
  formatEnvTitle(BASE, { hostname: 'hakspring.localhost', port: '' }),
  `[localhost] ${BASE}`,
);
assert.strictEqual(
  getEnvTitlePrefix({ hostname: 'guarden.localhost', port: '' }),
  '[guarden] ',
);
assert.strictEqual(
  formatEnvTitle(BASE, { hostname: 'guarden.localhost', port: '' }),
  `[guarden] ${BASE}`,
);

// 4. localhost / 127.0.0.1 帶 port：[port] …；無 port 則為 [localhost] …
assert.strictEqual(
  getEnvTitlePrefix({ hostname: 'localhost', port: '8096' }),
  '[8096] ',
);
assert.strictEqual(
  formatEnvTitle(BASE, { hostname: '127.0.0.1', port: '8788' }),
  `[8788] ${BASE}`,
);
assert.strictEqual(
  getEnvTitlePrefix({ hostname: 'localhost', port: '' }),
  '[localhost] ',
);

// 5. 冪等性：已經有前綴時毋重複加上
assert.strictEqual(
  formatEnvTitle(`[localhost] ${BASE}`, { hostname: 'hakspring.localhost', port: '' }),
  `[localhost] ${BASE}`,
);
assert.strictEqual(
  formatEnvTitle(`[8096] ${BASE}`, { hostname: 'localhost', port: '8096' }),
  `[8096] ${BASE}`,
);

// 6. 其他未知網域（如舊 GitHub Pages）毋加前綴
assert.strictEqual(
  getEnvTitlePrefix({ hostname: 'aiuanyu.github.io', port: '' }),
  '',
);

// 7. applyEnvTitle 在無 document 環境下仍安全回傳格式化標題
assert.strictEqual(typeof applyEnvTitle('測試標題'), 'string');

console.log('  ✅ env-title PASS');
