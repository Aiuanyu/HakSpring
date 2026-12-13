// Nation 回合戰棋掛到客源翠主頁个 Guarden 外殼（js/guarden/shell.js）：多一個分頁「戰棋」。
// 貝殼摎 Nation 聚落共用同一個貝殼倉（window.guardenNation）：聽音檔、復習、學新詞賺來个 🐚，
// 戰棋花出去就記在帳本 invests.chessExtra（再動一次）／invests.chessGear（裝備），跈 Nation 帳本同步。
// 戰棋自家个進度（裝備、戰績、佔地、戰利品）存 localStorage nationChess.v1（摎試玩頁个假貝殼分開），
// 跈雲端同步欄位 nationChess（v0.2；合併只增不減，見 chess-ui.js exportSync／mergeSync）。
// 徽章毋算貝殼（貝殼已經算在 Nation 分頁，毋好算兩擺）。
(function () {
  'use strict';
  if (!window.guardenGames || typeof window.guardenGames.register !== 'function' || !window.nationChess) return;

  var host = null;
  function nation() { return window.guardenNation || null; }

  // 主頁个存檔位，愛在雲端同步合併以前換好（defer 腳本都在 DOMContentLoaded 以前跑完）
  window.nationChess.useStore('nationChess.v1');
  window.nationChess.setOnSaved(function () {
    if (typeof window.triggerCloudSync === 'function') { try { window.triggerCloudSync(); } catch (e) { /* 同步失敗毋影響遊戲 */ } }
  });

  function hint() {
    var ND = window.guardenNationData, C = ND && ND.CONFIG;
    if (!C) return '貝殼跟 Nation 聚落共用同一個貝殼倉，從客源翠的學習來（聽音檔、復習、學新詞）。';
    return '貝殼跟 Nation 聚落共用同一個貝殼倉：在客源翠每聽完 ' + C.AUDIO_PER_SHELL + ' 個音檔、復習 ' +
      C.REVIEW_PER_SHELL + ' 題、或學 ' + C.NEW_PER_SHELL + ' 個新詞，各得 1 🐚。';
  }

  var wallet = {
    get: function () { var n = nation(); return n && typeof n.bank === 'function' ? n.bank() : 0; },
    spend: function (route, price) { var n = nation(); return !!(n && typeof n.spend === 'function' && n.spend(route, price)); },
    hint: hint()
  };

  // 試玩頁 nation-chess-poc.html 个樣式，全部包在 .nchess 底下，毋會影響主頁
  var styled = false;
  function injectStyle() {
    if (styled) return;
    styled = true;
    var P = '.nchess ';
    var css =
      '.nchess{--nc-bg-top:#f3e8d2;--nc-bg-bot:#faf5ea;--nc-ink:#3a2a1a;--nc-panel:rgba(255,255,255,.55);--nc-line:#cdbd98;' +
        'color:var(--nc-ink);background:linear-gradient(var(--nc-bg-top),var(--nc-bg-bot));border-radius:12px;padding:10px;font-family:"Noto Sans TC",-apple-system,sans-serif}' +
      '@media (prefers-color-scheme: dark){.nchess{--nc-bg-top:#1c1926;--nc-bg-bot:#272230;--nc-ink:#efe6d5;--nc-panel:rgba(255,255,255,.07);--nc-line:#4a4258}}' +
      P + 'button{font:inherit;border-radius:8px;border:1px solid var(--nc-line);background:var(--nc-panel);color:inherit;padding:6px 10px;cursor:pointer}' +
      P + 'button:disabled{opacity:.45;cursor:default}' +
      P + 'button.primary{background:#2f6fbf;color:#fff;border-color:#2f6fbf;font-weight:bold}' +
      P + 'button.link{border:none;background:none;text-decoration:underline;padding:0;font-size:.85rem}' +
      P + '.topbar{display:flex;gap:10px;align-items:center;flex-wrap:wrap}' +
      P + '.shells,' + P + '.lands{font-weight:bold;display:inline-block}' +
      P + '.mute{padding:4px 8px;margin-left:auto}' +
      P + '.status{margin:8px 0 4px;font-weight:bold}' +
      P + '.board{width:100%;height:auto;display:block;user-select:none;-webkit-tap-highlight-color:transparent;border-radius:14px;' +
        'background:radial-gradient(ellipse at 50% 35%,rgba(255,255,255,.55),rgba(255,255,255,0) 70%)}' +
      P + '.board text{font-family:"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Noto Sans TC",sans-serif}' +
      P + '.board .hex,' + P + '.board .unit{cursor:pointer}' +
      P + '.board .prop,' + P + '.board .fx{pointer-events:none}' +
      P + '.board .hex:hover .top{opacity:.9}' +
      P + '.board .unit.done{opacity:.62}' +
      P + '.board .unit.sel .lift{transform:translateY(-5px)}' +
      P + '.board .unit.ready .bob{animation:nc-bob 1.8s ease-in-out infinite}' +
      P + '.board .reach,' + P + '.board .selring{animation:nc-pulse 1.3s ease-in-out infinite}' +
      P + '.board .wave{animation:nc-wave 2.6s ease-in-out infinite alternate}' +
      P + '.board .flag{animation:nc-flag 1.1s ease-in-out infinite alternate;transform-box:fill-box;transform-origin:left center}' +
      '@keyframes nc-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-2.5px)}}' +
      '@keyframes nc-pulse{0%,100%{opacity:.55}50%{opacity:1}}' +
      '@keyframes nc-wave{from{transform:translateX(-2px)}to{transform:translateX(3px)}}' +
      '@keyframes nc-flag{from{transform:skewY(-5deg) scaleX(1)}to{transform:skewY(5deg) scaleX(.88)}}' +
      '@media (prefers-reduced-motion: reduce){' + P + '.board *{animation:none !important}}' +
      P + '.info{min-height:3.4em;margin:6px 0;padding:8px 10px;border-radius:10px;background:var(--nc-panel)}' +
      P + '.info:empty{display:none}' +
      P + '.info .hint{font-size:.9rem;opacity:.85}' +
      P + '.unit-title{font-weight:bold}' +
      P + '.unit-stats,' + P + '.unit-terrain,' + P + '.unit-state{font-size:.9rem;margin:2px 0 6px}' +
      P + '.end-turn{width:100%;padding:10px;font-size:1.05rem}' +
      P + '.log{margin:8px 0;font-size:.85rem;line-height:1.5;padding:6px 10px;border-left:3px solid var(--nc-line)}' +
      P + '.panel{margin:10px 0;padding:8px 10px;border-radius:10px;background:var(--nc-panel)}' +
      P + '.panel h3{font-size:.95rem;margin:2px 0 6px}' +
      P + '.panel p{font-size:.9rem;margin:6px 0}' +
      P + '.shop{display:flex;flex-direction:column;gap:6px}' +
      P + '.shop button{text-align:left}' +
      P + '.result{margin:8px 0;padding:12px;border-radius:12px;background:var(--nc-panel);border:2px solid #efc27a;text-align:center}' +
      P + '.result .big{font-size:1.2rem;font-weight:bold;margin-bottom:4px}' +
      P + '.result .loot-win{margin:4px 0 6px;font-weight:bold;color:#9a5b00}' +
      '@media (prefers-color-scheme: dark){' + P + '.result .loot-win{color:#ffd27d}}' +
      P + '.result button{margin-top:8px}' +
      P + '.loot-list{display:flex;flex-wrap:wrap;gap:6px}' +
      P + '.loot-item{padding:4px 8px;border-radius:999px;border:1px solid var(--nc-line);background:rgba(255,255,255,.35);font-size:.88rem}' +
      P + '.result:empty{display:none}';
    var st = document.createElement('style');
    st.id = 'nation-chess-style';
    st.textContent = css;
    document.head.appendChild(st);
  }

  // 貝殼倉一變（聽完音檔、Nation 聚落起屋招兵、別部裝置同步過來）就重畫貝殼
  window.addEventListener('guarden-nation-change', function () {
    if (host && host.isConnected && typeof window.nationChess.refresh === 'function') window.nationChess.refresh();
  });

  window.guardenGames.register({
    id: 'nationChess',
    label: '戰棋',
    icon: '⚔️',
    prepare: injectStyle,
    mount: function (el) {
      injectStyle();
      el.textContent = '';
      host = document.createElement('div');
      host.className = 'nchess';
      el.appendChild(host);
      var n = nation();
      if (n && typeof n.sync === 'function') { try { n.sync(); } catch (e) { /* 算毋著就用舊个 */ } }
      window.nationChess.mount(host, { wallet: wallet });
    },
    unmount: function () { host = null; },
    exportForSync: function () { return window.nationChess.exportSync(); },
    mergeIncoming: function (d) { return window.nationChess.mergeSync(d); },
    badge: function () { return null; },
    panelWidth: function (vw) { return Math.min(600, Math.max(380, Math.floor(vw * 0.9))); }
  });
})();
