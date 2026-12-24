// tests/audio_proxy_test.js
// functions/audio-proxy.js：目標網址白名單（淨准哈客學院網站摎本機開發）、錯誤訊息毋外洩。
// 伺服器檔係 ESM，讀成文字轉成 CJS 再執行；fetch 用假个，毋會真正連線。
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const source = fs.readFileSync(path.join(__dirname, '..', 'functions/audio-proxy.js'), 'utf8');
const code = source.replace(/^export (async )?function/gm, '$1function') + '\nmodule.exports = { onRequest };';
const mod = { exports: {} };
let fetched = [];
let fetchImpl = async () => new Response('ID3', { status: 200, headers: { 'Content-Type': 'application/octet-stream' } });
new Function('module', 'exports', 'fetch', code)(mod, mod.exports, async (url, init) => {
  fetched.push(String(url));
  return fetchImpl(url, init);
});
const { onRequest } = mod.exports;

async function call(target) {
  fetched = [];
  const req = new Request('https://hakspring.pages.dev/audio-proxy?url=' + encodeURIComponent(target));
  return onRequest({ request: req });
}

(async () => {
  // 准許：哈客學院 https、本機開發
  const ok = await call('https://elearning.hakka.gov.tw/hakka/files/cert/vocabulary/1/1-1.mp3');
  assert.strictEqual(ok.status, 200);
  assert.strictEqual(ok.headers.get('Content-Type'), 'audio/mpeg', 'mp3 校正做 audio/mpeg');
  assert.strictEqual(fetched.length, 1);
  assert.strictEqual((await call('http://localhost:8080/a.mp3')).status, 200);
  assert.strictEqual((await call('http://localhost/a.mp3')).status, 200);

  // 拒絕：userinfo 繞過（字串看起來係 localhost／官網，實際 host 係別儕）
  for (const bad of [
    'http://localhost:x@evil.example/a.mp3',
    'http://localhost@evil.example/a.mp3',
    'https://elearning.hakka.gov.tw@evil.example/a.mp3',
    'https://elearning.hakka.gov.tw.evil.example/a.mp3',
    'http://elearning.hakka.gov.tw/a.mp3',
    'https://elearning.hakka.gov.tw:8443/a.mp3',
    'https://localhost.evil.example/a.mp3',
    'file:///etc/passwd',
    'not a url',
  ]) {
    const res = await call(bad);
    assert.strictEqual(res.status, 403, `愛拒絕：${bad}`);
    assert.strictEqual(fetched.length, 0, `毋好連出去：${bad}`);
  }

  // 無 url 參數
  const missing = await onRequest({ request: new Request('https://hakspring.pages.dev/audio-proxy') });
  assert.strictEqual(missing.status, 400);

  // 上游出錯：毋好回內部錯誤訊息
  fetchImpl = async () => { throw new Error('SECRET-INTERNAL-DETAIL'); };
  const err = await call('https://elearning.hakka.gov.tw/a.mp3');
  assert.strictEqual(err.status, 500);
  assert.ok(!(await err.text()).includes('SECRET'), '錯誤訊息毋外洩');

  console.log('✅ audio_proxy_test：白名單摎錯誤處理全部 PASS');
})().catch((e) => { console.error(e); process.exit(1); });
