// tests/site_flow_test.js
// 網站動線：導覽開關視窗、變調範例離開、第一筆詞捲動、Esc 關最頂高視窗、工作台開等時收浮動鈕
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const mainJs = read('main.js');
const html = read('index.html');

/** 假个畫面：兩隻視窗用鈕開關，driver.js 1.0.1 淨認頂層抑係 popover 裡肚个 onNextClick */
function setupTour({ infoOpen = false, hasLevel = false } = {}) {
  const open = { infoModal: infoOpen, gameModal: false };
  const events = [];
  const timers = [];
  const buttons = {
    infoButton: () => (open.infoModal = true),
    infoModalCloseBtn: () => (open.infoModal = false),
    floatingStartGameBtn: () => (open.gameModal = true),
    gameCloseBtn: () => (open.gameModal = false),
  };
  const document = {
    getElementById: (id) => (id in open ? { id } : buttons[id] ? { id, click: buttons[id] } : null),
    querySelector: (sel) => ({ getClientRects: () => (sel === '#gameStartSessionBtn' && !hasLevel ? [] : [1]) }),
  };
  let config;
  let index;
  let active = false;
  const api = {
    drive: () => { active = true; index = 0; },
    isActive: () => active,
    moveTo: (i) => { index = i; },
    destroy: () => { active = false; index = undefined; config.onDestroyed(); },
  };
  const window = { driver: { js: { driver: (c) => { config = c; return api; } } } };
  const ctx = {
    window, document, console,
    localStorage: { removeItem() {} },
    getComputedStyle: (el) => ({ display: open[el.id] ? 'flex' : 'none' }),
    setTimeout: (fn) => timers.push(fn),
    trackEvent: (action, _cat, label) => events.push([action, label]),
  };
  vm.runInNewContext(read('js/onboarding.js'), ctx);
  window.startHakSpringOnboarding();
  const flush = () => { while (timers.length) timers.shift()(); };
  const press = (dir) => {
    const popover = config.steps[index].popover;
    const key = dir > 0 ? 'onNextClick' : 'onPrevClick';
    (popover[key] || config[key])();
  };
  return { open, events, api, flush, press, state: () => ({ index, ...open }), steps: () => config.steps };
}

test('導覽：下一步、上一步都會開關對應視窗', () => {
  const t = setupTour({ infoOpen: true });
  const want = [
    { index: 0, infoModal: false, gameModal: false },
    { index: 1, infoModal: true, gameModal: false },
    { index: 2, infoModal: true, gameModal: false },
    { index: 3, infoModal: false, gameModal: false },
    { index: 4, infoModal: false, gameModal: true },
    { index: 5, infoModal: false, gameModal: true },
  ];
  assert.deepEqual(t.state(), want[0]);
  for (let i = 1; i < want.length; i++) { t.press(1); t.flush(); assert.deepEqual(t.state(), want[i]); }
  for (let i = want.length - 2; i >= 0; i--) { t.press(-1); t.flush(); assert.deepEqual(t.state(), want[i]); }
});

test('導覽：連撳兩下毋會跳過一步；等視窗時關忒導覽就毋再徙', () => {
  const t = setupTour();
  t.press(1); t.press(1); t.flush();
  assert.equal(t.state().index, 1);
  t.press(1); t.flush();
  t.press(1); t.api.destroy(); t.flush();
  assert.equal(t.state().index, undefined);
  assert.deepEqual(t.events.at(-1), ['skip', 'step_2']);
});

test('導覽：還吂擇級別就指「確定」，有擇過就指「開始挑戰」；行完記 complete', () => {
  for (const [hasLevel, target] of [[false, '#gameConfirmLevelBtn'], [true, '#gameStartSessionBtn']]) {
    const t = setupTour({ hasLevel });
    for (let i = 0; i < 5; i++) { t.press(1); t.flush(); }
    assert.equal(t.steps()[5].element, target);
    t.press(1);
    assert.equal(t.events.at(-1)[0], 'complete');
  }
});

test('Esc：揀 z-index 最大、共樣就揀後背个視窗，收起來个毋算', () => {
  const src = mainJs.match(/ {2}function getTopOpenOverlay\(\) \{[\s\S]*?\n {2}\}\n/)[0];
  const top = (els) => vm.runInNewContext(`${src}; getTopOpenOverlay()`, {
    document: { querySelectorAll: () => els },
    getComputedStyle: (e) => e,
  });
  const el = (id, zIndex, display = 'flex') => ({ id, zIndex, display });
  assert.equal(top([el('info', '1050'), el('news', '1050')]).id, 'news');
  assert.equal(top([el('sync', '10002'), el('news', '1050')]).id, 'sync');
  assert.equal(top([el('info', '1050'), el('news', '1050', 'none')]).id, 'info');
  assert.equal(top([]), null);
});

test('Esc 用著个關閉鈕，畫面抑係程式裡肚都尋得著', () => {
  const block = mainJs.match(/const ESC_CLOSE_BUTTONS = \{[\s\S]*?\n {2}\};/)[0];
  const all = html + read('js/cloud-sync.js');
  const ids = [...block.matchAll(/(?:close|opener): '([^']+)'/g)].map((m) => m[1]);
  assert.ok(ids.length >= 7);
  ids.forEach((id) => assert.ok(all.includes(`id="${id}"`), `尋無 #${id}`));
});

test('變調範例：有返回鈕，載入詞表摎查詞都會自動離開', () => {
  assert.match(html, /<button id="showcaseBackBtn"[^>]*hidden>/);
  assert.match(mainJs, /function generate\([^)]*\) \{\s*console\.log\([^\n]*\n\s*closeSandhiShowcase\(\)/);
  assert.match(mainJs, /function performSearch\([^)]*\) \{\s*closeSandhiShowcase\(\)/);
});

test('第一筆詞：使用者捲過就毋搶、鍵盤揀類別毋徙、上一頁毋徙', () => {
  assert.match(mainJs, /if \(lastUserScrollAt > since \|\| isPlaying/);
  assert.match(mainJs, /if \(!this\.matches\(':focus-visible'\)\) \{\s*scrollToFirstWord/);
  assert.match(mainJs, /if \(!event && !focusParam\) scrollToFirstWord\(0\)/);
});

test('窄螢幕工作台開等時收起三顆浮動鈕', () => {
  const css = read('style.css');
  ['floating-game-btn', 'floating-daily-btn', 'hg-dock-btn'].forEach((c) =>
    assert.ok(css.includes(`body.romaine-workbench-open:not(.driver-active) .${c}`)));
});

test('小錯：轉換器有回首頁、南四縣排在四縣後背、正字「復習」、過期公告拿忒', () => {
  assert.match(read('annotation-converter.html'), /<a href="\.\/">/);
  const select = html.match(/<select id="gameSelectDialect"[\s\S]*?<\/select>/)[0];
  assert.deepEqual([...select.matchAll(/value="([^"]+)"/g)].map((m) => m[1]), ['四', '南', '海', '大', '平', '安']);
  assert.ok(!html.includes('複習') && !read('js/onboarding.js').includes('複習'));
  assert.ok(!read('js/cloud-sync.js').includes('預計 11/24 後恢復'));
});
