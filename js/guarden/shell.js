// Guarden 外殼：一顆浮動鈕、一個面板、面板上方个玩法分頁。玩法由 js/guarden/registry.js 登記。
//
// 名稱關係：Guarden＝產品名；garden（庭院）係其中一個玩法；`hakfaGarden*` 係歷史鍵名，毋改名。
//
// - 淨有主站（有浮動遊戲鈕 #floatingStartGameBtn）正掛；garden-poc.html 等獨立頁毋掛。
// - 只登記一個玩法時毋顯示分頁列；兩個以上才顯示。
// - 記住上次分頁：localStorage `guardenLastTab`（這台裝置个狀態，毋同步）。
// - 切分頁、關面板：先呼叫前一個玩法个 unmount()（停動畫、放監聽），再 mount 新个。
// - 按鈕、面板个 id／class 沿用庭院原本个（gardenDockBtn、gardenDockPane、hg-dock-*），樣式由玩法 prepare() 插入。
// - 浮動鈕／面板開關狀態沿用 `hakfaGardenDockOpen`（歷史鍵名，毋改）。
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.guardenShell) return;

  var LAST_TAB_KEY = 'guardenLastTab';
  var DOCK_OPEN_KEY = 'hakfaGardenDockOpen';
  var DEFAULT_WIDTH = 340;

  var btn, pane, closeBtn, tabsEl, body, badgeEl;
  var inited = false, current = null, isOpen = false;

  function warn(msg, e) { try { console.warn('[guarden] ' + msg, e); } catch (e2) { /* 無 */ } }
  function games() { return window.guardenGames ? window.guardenGames.list().filter(function (g) { return !g.hidden; }) : []; } // 隱藏玩法（hidden）淨同步，毋出分頁
  function gameById(id) { return games().filter(function (g) { return g.id === id; })[0] || null; }
  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* 無法存就算 */ } }

  function injectTabStyle() {
    if (document.getElementById('guardenShellStyle')) return;
    var st = document.createElement('style');
    st.id = 'guardenShellStyle';
    st.textContent =
      '.gd-tabs{display:flex;gap:4px;padding:2px 44px 6px 4px;flex:0 0 auto}.gd-tabs[hidden]{display:none}' +
      '.gd-tab{border:1px solid var(--hg-pane-border,#bbb);background:transparent;color:inherit;border-radius:8px 8px 0 0;padding:5px 12px;font:inherit;font-size:.9rem;cursor:pointer}' +
      '.gd-tab[aria-selected="true"]{background:var(--hg-water,#1f6fb5);color:var(--hg-on-water,#fff);font-weight:700}' +
      '.gd-tab:focus-visible{outline:2px solid var(--hg-water,#1f6fb5);outline-offset:2px}';
    document.head.appendChild(st);
  }

  function activeGame() { return current ? gameById(current) : null; }

  function unmountCurrent() {
    var g = activeGame();
    if (g && typeof g.unmount === 'function') { try { g.unmount(); } catch (e) { warn(g.id + ' unmount 失敗，已略過', e); } }
  }
  function mountCurrent() {
    var g = activeGame();
    if (!g || typeof g.mount !== 'function') return;
    try { g.mount(body); } catch (e) { warn(g.id + ' mount 失敗，已略過', e); }
  }

  function badgeOf(g) {
    try { return (g && typeof g.badge === 'function' && g.badge()) || null; } catch (e) { warn(g.id + ' badge 失敗，已略過', e); return null; }
  }
  function updateBadge() {
    if (!btn) return;
    var total = 0;
    games().forEach(function (g) { var b = badgeOf(g); if (b && b.n > 0) total += b.n; });
    badgeEl.textContent = String(total);
    badgeEl.hidden = total < 1;
    var ab = badgeOf(activeGame());
    btn.title = (ab && ab.title) || '';
    var label = (ab && ab.label) || (activeGame() && activeGame().label) || 'Guarden';
    btn.setAttribute('aria-label', label);
    pane.setAttribute('aria-label', label);
  }

  // 面板寬度：玩法可用 panelWidth(vw) 自訂（庭院愈種愈寬）；窄螢幕係底部抽屜，毋設
  function applySize() {
    var vw = window.innerWidth;
    var g = activeGame();
    if (vw <= 768) { pane.style.width = ''; return; }
    var w = DEFAULT_WIDTH;
    if (g && typeof g.panelWidth === 'function') { try { w = g.panelWidth(vw) || DEFAULT_WIDTH; } catch (e) { warn(g.id + ' panelWidth 失敗，已略過', e); } }
    pane.style.width = Math.round(w) + 'px';
  }

  function renderTabs() {
    var list = games();
    tabsEl.innerHTML = '';
    tabsEl.hidden = list.length < 2;
    if (list.length < 2) return;
    list.forEach(function (g) {
      var t = document.createElement('button');
      t.type = 'button';
      t.className = 'gd-tab';
      t.setAttribute('role', 'tab');
      t.setAttribute('aria-selected', g.id === current ? 'true' : 'false');
      t.setAttribute('data-gd-tab', g.id);
      t.textContent = g.label || g.id;
      t.addEventListener('click', function () { select(g.id); });
      tabsEl.appendChild(t);
    });
  }

  function select(id) {
    if (!gameById(id) || id === current) return;
    if (isOpen) unmountCurrent();
    current = id;
    lsSet(LAST_TAB_KEY, id);
    renderTabs();
    updateBadge();
    applySize();
    if (isOpen) { body.textContent = ''; mountCurrent(); body.scrollTop = 0; }
  }

  function setOpen(open) {
    if (!open && isOpen) unmountCurrent();
    isOpen = !!open;
    pane.hidden = !open;
    applySize();
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) { mountCurrent(); body.scrollTop = 0; } // 打開當下一律由頂端開始，標題摎關閉鈕看得著
    lsSet(DOCK_OPEN_KEY, open ? '1' : '0');
  }

  // 玩法資料有變：更新鈕、寬度；面板開著就重畫（id 無傳＝全部玩法）
  function refresh(id) {
    if (!inited) return;
    updateBadge();
    applySize();
    if (isOpen && (!id || id === current)) mountCurrent();
  }

  function init() {
    if (inited) return;
    // 淨有主站（有浮動遊戲鈕）正掛；獨立頁毋掛
    if (!document.getElementById('floatingStartGameBtn') || document.getElementById('gardenDockBtn')) return;
    var list = games();
    if (!list.length) return; // 等玩法登記（guarden-games-change）
    inited = true;
    list.forEach(function (g) { if (typeof g.prepare === 'function') { try { g.prepare(); } catch (e) { warn(g.id + ' prepare 失敗，已略過', e); } } });
    injectTabStyle();

    var last = lsGet(LAST_TAB_KEY);
    current = (last && gameById(last)) ? last : list[0].id;

    btn = document.createElement('button');
    btn.id = 'gardenDockBtn';
    btn.type = 'button';
    btn.className = 'hg-dock-btn';
    btn.setAttribute('aria-expanded', 'false');
    var icon = document.createElement('span');
    icon.setAttribute('aria-hidden', 'true');
    icon.textContent = list[0].icon || '🌱';
    badgeEl = document.createElement('span');
    badgeEl.className = 'hg-badge';
    badgeEl.id = 'gardenDockBadge';
    badgeEl.hidden = true;
    badgeEl.textContent = '0';
    btn.appendChild(icon);
    btn.appendChild(badgeEl);

    pane = document.createElement('aside');
    pane.id = 'gardenDockPane';
    pane.className = 'hg-dock-pane';
    pane.hidden = true;
    closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'hg-dock-close';
    closeBtn.setAttribute('aria-label', '關閉');
    closeBtn.textContent = '✕';
    tabsEl = document.createElement('div');
    tabsEl.className = 'gd-tabs';
    tabsEl.setAttribute('role', 'tablist');
    tabsEl.hidden = true;
    body = document.createElement('div');
    body.className = 'hg-dock-body';
    pane.appendChild(closeBtn);
    pane.appendChild(tabsEl);
    pane.appendChild(body);
    document.body.appendChild(btn);
    document.body.appendChild(pane);

    btn.addEventListener('click', function () { setOpen(pane.hidden); });
    closeBtn.addEventListener('click', function () { setOpen(false); });
    window.addEventListener('hakfa-garden-change', updateBadge); // 庭院帳本有變（歷史事件名）
    window.addEventListener('guarden-change', updateBadge);
    window.addEventListener('resize', applySize);

    renderTabs();
    updateBadge();
    if (lsGet(DOCK_OPEN_KEY) === '1') setOpen(true);
  }

  function onGamesChange() {
    if (!inited) { init(); return; }
    var list = games();
    if (current && !gameById(current) && list.length) current = list[0].id;
    renderTabs();
    updateBadge();
  }
  window.addEventListener('guarden-games-change', onGamesChange);

  var rewardQueue = {}, rewardTimer = 0, rewardHideTimer = 0;
  function flushRewardHint() {
    rewardTimer = 0;
    var items = Object.keys(rewardQueue).filter(function (k) { return rewardQueue[k] > 0; }).map(function (k) {
      return k + ' ' + rewardQueue[k];
    });
    rewardQueue = {};
    if (!items.length || typeof document === 'undefined' || !document.body) return;
    var old = document.getElementById('garden-drop-hint');
    if (old) old.remove();
    if (rewardHideTimer) { clearTimeout(rewardHideTimer); rewardHideTimer = 0; }
    var el = document.createElement('div');
    el.id = 'garden-drop-hint';
    el.setAttribute('role', 'status');
    el.textContent = '得到 ' + items.join('、');
    el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:10000;' +
      'padding:8px 14px;border-radius:999px;background:#1f5f99;color:#fff;font-size:.9rem;box-shadow:0 2px 8px rgba(0,0,0,.3);white-space:nowrap;max-width:92vw;overflow:hidden;text-overflow:ellipsis;';
    document.body.appendChild(el);
    rewardHideTimer = setTimeout(function () { if (el.parentNode) el.remove(); }, 2800);
  }
  function queueReward(label, n) {
    n = n | 0;
    if (!label || n <= 0) return;
    rewardQueue[label] = (rewardQueue[label] || 0) + n;
    if (!rewardTimer) rewardTimer = setTimeout(flushRewardHint, 0);
  }

  window.guardenShell = {
    refresh: refresh,
    refreshBadge: function () { if (inited) updateBadge(); },
    queueReward: queueReward,
    select: select,
    open: function () { if (inited) setOpen(true); },
    close: function () { if (inited) setOpen(false); },
    current: function () { return current; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
