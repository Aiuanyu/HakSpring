// Guarden 政略線（nation）：青銅器時代斜角 2D 村落、貝殼倉、人口與堅固度投資、外敵戰報、頭盔戰利品牆。
// 資料層見 js/nation/nation-data.js 與 js/nation/nation-catalog.js（版本化、只增不減帳本）。
// 本檔為獨立預覽與外殼掛載用 UI（不攔截全域音檔、不掛獨立浮動鈕），日後串接主頁時由 guardenLearnEvents 與 shell.js 接線。
(function () {
  'use strict';

  var ND = window.guardenNationData;
  var CAT = window.guardenNationCatalog;
  if (!ND || !CAT) { console.warn('[nation] 缺 nation-data.js 或 nation-catalog.js，政略線毋啟動'); return; }
  var LE = window.guardenLearnEvents || null;

  var CFG = ND.CONFIG;
  var KEY = 'guardenNation';
  var LOCAL_KEY = 'guardenNationLocal';
  var BACKUP_PREFIX = 'guardenNationBackup-';
  var DEV_KEY = 'guardenNationDev';

  var ERA_NAMES = ['🏚️ 破草屋', '🛖 整修茅屋', '🏘️ 夯土聚落', '🏰 圍牆壕溝聚落'];
  var ENEMY_TRIBES = ['山嶺鄰邦', '北溪氏族', '霧林部族'];

  function dayStr(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function todayStr() { return dayStr(new Date()); }

  function loadLocal() {
    var l = null;
    try { l = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null'); } catch (e) { /* ignore */ }
    l = l || {};
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(l.dev || '')) l.dev = 'd' + Math.random().toString(36).slice(2, 8);
    l.seq = l.seq | 0;
    l.lastRaidCheck = l.lastRaidCheck | 0;
    l.starterGranted = !!l.starterGranted;
    return l;
  }
  function saveLocal() { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(local)); } catch (e) { /* ignore */ } }
  var local = loadLocal();
  saveLocal();

  var S = null;
  var newerFlag = false;
  var pending = null;

  function backupRaw(raw, from) {
    try {
      localStorage.setItem(BACKUP_PREFIX + 'v' + from + '-' + Date.now(), JSON.stringify(raw));
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(BACKUP_PREFIX) === 0) keys.push(k); }
      keys.sort();
      while (keys.length > 3) localStorage.removeItem(keys.shift());
    } catch (e) { /* ignore */ }
  }
  function randomSeed() { return Math.floor(Math.random() * 2147483646) + 1; }

  function loadLedger(consented) {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
    var res = ND.normalize(raw, { dev: local.dev, day: todayStr(), seed: randomSeed() }, { consented: !!consented });
    if (res.newer) { newerFlag = true; S = ND.emptyState(todayStr()); return; }
    if (res.pendingConsent) { pending = res.pendingConsent; S = ND.emptyState(todayStr()); return; }
    pending = null;
    S = res.state;
    var seeded = false;
    if (!S.seed) { S.seed = randomSeed(); seeded = true; }
    if (res.steps.length) { backupRaw(raw, res.from); persist(false); }
    else if (seeded) { persist(false); }
  }

  var state = {};
  function rebuild() {
    var d = ND.derive(S), t = todayStr();
    state = d;
    state.credited = S.earned[t] | 0;
    state.audioToday = ND.audioTotal(S, t);
    state.audioAll = ND.totalAudioAllDays(S);
    return d;
  }
  function persist(notify) {
    if (newerFlag || pending) return;
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignore */ }
    rebuild();
    if (notify !== false) {
      try { window.dispatchEvent(new CustomEvent('guarden-nation-change')); } catch (e) { /* ignore */ }
      try { window.dispatchEvent(new CustomEvent('guarden-change')); } catch (e) { /* ignore */ }
      if (typeof window.triggerCloudSync === 'function') { try { window.triggerCloudSync(); } catch (e) { /* ignore */ } }
    }
  }
  loadLedger(false);
  rebuild();

  function statsCounts(day) {
    if (LE && typeof LE.counts === 'function') {
      var c = LE.counts(day);
      return [c.review | 0, c.fresh | 0];
    }
    try {
      var all = JSON.parse(localStorage.getItem('hakkaDailyStats') || '{}');
      var a = all[day] || [];
      return [a[2] | 0, a[3] | 0];
    } catch (e) { return [0, 0]; }
  }
  function totalLearningStats() {
    var rev = 0, nw = 0;
    try {
      var all = JSON.parse(localStorage.getItem('hakkaDailyStats') || '{}');
      Object.keys(all).forEach(function (d) {
        if (!S.since || d >= S.since) {
          var a = all[d] || [];
          rev += (a[2] | 0);
          nw += (a[3] | 0);
        }
      });
    } catch (e) { /* ignore */ }
    return { reviewCnt: rev, newCnt: nw, audioCnt: state.audioAll || 0 };
  }
  function earnedForDay(day) {
    var c = statsCounts(day), b = S.base[day] || [0, 0];
    return Math.floor(Math.max(0, c[0] - b[0]) / CFG.REVIEW_PER_SHELL) +
           Math.floor(Math.max(0, c[1] - b[1]) / CFG.NEW_PER_SHELL) +
           Math.floor(ND.audioTotal(S, day) / CFG.AUDIO_PER_SHELL);
  }
  function sync() {
    if (newerFlag || pending) return 0;
    var t = todayStr(), before = ND.derive(S).earnedTotal, changed = false;
    if (!S.since) { S.since = t; changed = true; }
    var d = new Date();
    for (var i = CFG.RECALC_DAYS - 1; i >= 0; i--) {
      var dd = new Date(d.getFullYear(), d.getMonth(), d.getDate() - i), ds = dayStr(dd);
      if (ds < S.since) continue;
      if (ND.setEarned(S, ds, earnedForDay(ds))) changed = true;
    }
    if (changed) persist(true); else rebuild();
    return Math.max(0, ND.derive(S).earnedTotal - before);
  }

  // ---- 一次性體驗配額（副網頁試玩用，帳本結構與正式版 100% 相容） ----
  function ensureStarterQuota(amount) {
    if (newerFlag || pending || !amount || amount <= 0) return false;
    if (local.starterGranted) return false;
    if (Object.keys(S.adj || {}).length > 0 || Object.keys(S.earned || {}).length > 0) {
      local.starterGranted = true;
      saveLocal();
      return false;
    }
    ND.adjust(S, local.dev, amount, 0);
    local.starterGranted = true;
    saveLocal();
    persist(false);
    return true;
  }

  // ---- 遊戲操作 ----
  function renovate() {
    if (newerFlag || pending || !ND.renovate(S, local.dev)) return false;
    persist(true);
    return true;
  }
  function buyHouse() {
    if (newerFlag || pending || !ND.buyHouse(S, local.dev)) return false;
    persist(true);
    return true;
  }
  function placeHouse(pos) {
    if (newerFlag || pending) return false;
    local.seq++;
    var id = 'h_' + local.dev + '_' + local.seq;
    var kind = state.eraStage >= 2 ? 'rammed' : 'hut';
    if (!ND.placeHouse(S, kind, id, Math.floor(Date.now() / 1000), pos)) { local.seq--; return false; }
    saveLocal();
    persist(true);
    return true;
  }
  function investPop() {
    if (newerFlag || pending || !ND.investPop(S, local.dev)) return false;
    persist(true);
    return true;
  }
  function investFort() {
    if (newerFlag || pending || !ND.investFort(S, local.dev)) return false;
    persist(true);
    return true;
  }
  function recruit() {
    if (newerFlag || pending || !ND.recruit(S, local.dev)) return false;
    persist(true);
    return true;
  }
  function buyPalisade() {
    if (newerFlag || pending || !ND.buyPalisade(S, local.dev)) return false;
    persist(true);
    return true;
  }
  function placePalisade(pos) {
    if (newerFlag || pending) return false;
    local.seq++;
    var id = 'p_' + local.dev + '_' + local.seq;
    if (!ND.placePalisade(S, id, Math.floor(Date.now() / 1000), pos)) { local.seq--; return false; }
    saveLocal();
    persist(true);
    return true;
  }
  function placeTrophy(pos) {
    if (newerFlag || pending) return false;
    local.seq++;
    var id = 'tp_' + local.dev + '_' + local.seq;
    if (!ND.placeTrophy(S, id, Math.floor(Date.now() / 1000), pos)) { local.seq--; return false; }
    saveLocal();
    persist(true);
    return true;
  }
  function triggerRaid(type, enemyPowOverride) {
    if (newerFlag || pending) return null;
    if (type === 'expedition') {
      if (!ND.invest(S, 'expedition', CFG.EXPEDITION_PRICE, local.dev)) return null;
    }
    local.seq++;
    var rid = 'r_' + local.dev + '_' + Date.now() + '_' + local.seq;
    var learn = totalLearningStats();
    var tribe = ENEMY_TRIBES[(state.raids.length + local.seq) % ENEMY_TRIBES.length];
    var rec = ND.resolveRaid(S, {
      id: rid,
      t: Date.now(),
      type: type === 'expedition' ? 'expedition' : 'defend',
      enemy: tribe,
      enemyPow: enemyPowOverride,
      audioCnt: learn.audioCnt,
      reviewCnt: learn.reviewCnt,
      newCnt: learn.newCnt,
    });
    if (!rec) { local.seq--; return null; }
    saveLocal();
    persist(true);
    return Object.assign({ id: rid }, rec);
  }
  // 不定期敵襲檢查：久未上線不毀建築、不扣資源
  function maybeRandomRaid() {
    if (newerFlag || pending || !state.renovated) return null;
    var now = Date.now();
    if (now - local.lastRaidCheck < 1000 * 60 * 15) return null;
    local.lastRaidCheck = now;
    saveLocal();
    if ((state.earnedTotal % 7 === 0 && state.raids.length === 0) || Math.random() < 0.25) {
      return triggerRaid('defend');
    }
    return null;
  }

  // ---- 雲端同步介面（供日後登記 guardenGames 用） ----
  function exportForSync() {
    if (newerFlag || pending) return null;
    return JSON.parse(JSON.stringify(S));
  }
  function mergeIncoming(raw) {
    if (!raw || typeof raw !== 'object') return { skipped: true, pushNeeded: false };
    if (newerFlag || pending) return { skipped: true, pushNeeded: false };
    var res = ND.normalize(raw, { dev: local.dev, day: todayStr() });
    if (res.newer) { newerFlag = true; return { skipped: true, pushNeeded: false }; }
    if (res.pendingConsent) return { skipped: true, pushNeeded: false };
    var merged = ND.merge(S, res.state);
    var localChanged = !ND.equal(merged, S);
    S = merged;
    if (!S.since) S.since = todayStr();
    sync();
    if (localChanged) persist(false);
    rebuild();
    if (window.guardenShell) window.guardenShell.refresh('nation');
    return { skipped: false, pushNeeded: !ND.equal(S, res.state) };
  }
  function syncSettled() {
    sync();
    if (window.guardenShell) window.guardenShell.refresh('nation');
  }

  // ---- 開發者面板 ----
  function devEnabled(opts) {
    if (opts && opts.dev) return true;
    try {
      var m = /[?&]nation-dev=([01])/.exec(location.search);
      if (m) localStorage.setItem(DEV_KEY, m[1]);
      return localStorage.getItem(DEV_KEY) === '1';
    } catch (e) { return false; }
  }
  function rewrite(fn) {
    S = ND.newEpoch(S, Date.now(), fn);
    persist(true);
  }
  var dev = {
    addShells: function (n) { ND.adjust(S, local.dev, n, 0); persist(true); },
    clearShells: function () { ND.adjust(S, local.dev, 0, ND.derive(S).bank); persist(true); },
    resetToday: function () {
      var t = todayStr(), c = statsCounts(t);
      rewrite(function (g) { delete g.earned[t]; delete g.audio[t]; g.base[t] = [c[0], c[1]]; });
    },
    triggerRaid: function (type) { return triggerRaid(type || 'defend'); },
    resetDemo: function (amount) {
      var t = todayStr(), c = statsCounts(t), ep = Math.max(Date.now(), S.ep + 1);
      S = ND.emptyState(t, S.seed); S.ep = ep; S.base[t] = [c[0], c[1]];
      local.starterGranted = false;
      saveLocal();
      if (amount) ensureStarterQuota(amount);
      persist(true);
    },
    resetAll: function () {
      var t = todayStr(), c = statsCounts(t), ep = Math.max(Date.now(), S.ep + 1);
      S = ND.emptyState(t, S.seed); S.ep = ep; S.base[t] = [c[0], c[1]];
      local.starterGranted = false;
      saveLocal();
      persist(true);
    }
  };

  function userName() {
    try { return (localStorage.getItem('hakkaUserName') || '').trim(); } catch (e) { return ''; }
  }
  function nationTitle() {
    var n = userName();
    return (n ? n + '个' : '') + '青銅聚落 Nation';
  }
  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---- 斜角 2D 青銅器時代村落 SVG（640×400，無濾鏡、無常駐動畫） ----
  var V = function (n) { return 'var(--hs-' + n + ')'; };
  function isoDiamond(cx, cy, rx, ry, fill, stroke, sw) {
    return '<polygon points="' + cx + ',' + (cy - ry) + ' ' + (cx + rx) + ',' + cy + ' ' + cx + ',' + (cy + ry) + ' ' + (cx - rx) + ',' + cy + '" fill="' + fill + '"' +
      (stroke ? ' stroke="' + stroke + '" stroke-width="' + (sw || 1.2) + '" stroke-linejoin="round"' : '') + '/>';
  }
  function houseSvg(sx, sy, sc, variant) {
    var g = '<g transform="translate(' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ') scale(' + sc.toFixed(3) + ')">';
    g += '<ellipse cx="0" cy="4" rx="34" ry="12" fill="' + V('shadow') + '"/>';
    if (variant === 'broken') {
      g += '<polygon points="-24,-2 0,10 0,-18 -24,-28" fill="' + V('wall-dark') + '" stroke="' + V('line') + '" stroke-width="1.4" stroke-linejoin="round"/>';
      g += '<polygon points="0,10 24,-2 24,-28 0,-18" fill="' + V('wall') + '" stroke="' + V('line') + '" stroke-width="1.4" stroke-linejoin="round"/>';
      g += '<polygon points="6,6 15,1 15,-12 6,-7" fill="' + V('door') + '" stroke="' + V('line') + '" stroke-width="1"/>';
      g += '<polygon points="-28,-25 0,-42 28,-25 0,-13" fill="' + V('thatch-old') + '" stroke="' + V('line') + '" stroke-width="1.5" stroke-linejoin="round"/>';
      g += '<path d="M-12,-30 L-4,-24 M6,-33 L14,-27" stroke="' + V('line') + '" stroke-width="1.4" stroke-linecap="round"/>';
    } else if (variant === 'tidy') {
      g += '<polygon points="-26,-2 0,11 0,-19 -26,-30" fill="' + V('wall-dark') + '" stroke="' + V('line') + '" stroke-width="1.4" stroke-linejoin="round"/>';
      g += '<polygon points="0,11 26,-2 26,-30 0,-19" fill="' + V('wall') + '" stroke="' + V('line') + '" stroke-width="1.4" stroke-linejoin="round"/>';
      g += '<polygon points="7,7 17,2 17,-13 7,-8" fill="' + V('door') + '" stroke="' + V('line') + '" stroke-width="1.2"/>';
      g += '<polygon points="-31,-26 0,-47 31,-26 0,-14" fill="' + V('thatch') + '" stroke="' + V('line') + '" stroke-width="1.5" stroke-linejoin="round"/>';
      g += '<polygon points="-18,-31 0,-43 18,-31 0,-21" fill="' + V('thatch-hi') + '" opacity=".55"/>';
    } else {
      g += '<polygon points="-28,-2 0,12 0,-24 -28,-36" fill="' + V('rammed-dark') + '" stroke="' + V('line') + '" stroke-width="1.4" stroke-linejoin="round"/>';
      g += '<polygon points="0,12 28,-2 28,-36 0,-24" fill="' + V('rammed') + '" stroke="' + V('line') + '" stroke-width="1.4" stroke-linejoin="round"/>';
      g += '<polygon points="8,7 18,2 18,-15 8,-10" fill="' + V('door') + '" stroke="' + V('line') + '" stroke-width="1.2"/>';
      g += '<polygon points="-18,-16 -10,-12 -10,-20 -18,-24" fill="' + V('window') + '" stroke="' + V('line') + '" stroke-width="1"/>';
      g += '<polygon points="-32,-32 0,-52 32,-32 0,-18" fill="' + V('roof') + '" stroke="' + V('line') + '" stroke-width="1.5" stroke-linejoin="round"/>';
      g += '<line x1="-18" y1="-40" x2="18" y2="-40" stroke="' + V('bronze') + '" stroke-width="2" stroke-linecap="round"/>';
    }
    return g + '</g>';
  }
  function helmetSvg(sx, sy, sc) {
    return '<g transform="translate(' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ') scale(' + sc.toFixed(3) + ')">' +
      '<ellipse cx="0" cy="4" rx="10" ry="3.5" fill="' + V('shadow') + '"/>' +
      '<rect x="-2" y="-12" width="4" height="15" fill="' + V('door') + '" stroke="' + V('line') + '" stroke-width="1"/>' +
      '<path d="M-9,-12 C-9,-24 9,-24 9,-12 L11,-7 L4,-7 L3,-11 L-3,-11 L-4,-7 L-11,-7 Z" fill="' + V('bronze') + '" stroke="' + V('line') + '" stroke-width="1.2" stroke-linejoin="round"/>' +
      '<path d="M0,-22 L0,-28" stroke="' + V('danger') + '" stroke-width="2.5" stroke-linecap="round"/></g>';
  }

  function flagSvg(sx, sy) {
    return '<g transform="translate(' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ')">' +
      '<line x1="0" y1="0" x2="0" y2="-16" stroke="' + V('line') + '" stroke-width="1.6" stroke-linecap="round"/>' +
      '<polygon points="0,-16 12,-12 0,-8" fill="' + V('bronze') + '" stroke="' + V('line') + '" stroke-width="1" stroke-linejoin="round"/></g>';
  }

  function palisadeSvg(sx, sy, sc) {
    return '<g transform="translate(' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ') scale(' + sc.toFixed(3) + ')">' +
      '<ellipse cx="0" cy="3" rx="14" ry="4.5" fill="' + V('shadow') + '"/>' +
      '<polygon points="-10,2 -10,-16 -7,-22 -4,-16 -4,2" fill="' + V('roof') + '" stroke="' + V('line') + '" stroke-width="1.1" stroke-linejoin="round"/>' +
      '<polygon points="-3,3 -3,-18 0,-24 3,-18 3,3" fill="' + V('rammed-dark') + '" stroke="' + V('line') + '" stroke-width="1.1" stroke-linejoin="round"/>' +
      '<polygon points="4,2 4,-15 7,-21 10,-15 10,2" fill="' + V('roof') + '" stroke="' + V('line') + '" stroke-width="1.1" stroke-linejoin="round"/>' +
      '<rect x="-11" y="-10" width="22" height="3" rx="1" fill="' + V('door') + '" stroke="' + V('line') + '" stroke-width="0.9"/>' +
      '</g>';
  }

  function personSvg(sx, sy, sc, role, variant) {
    var tunic = role === 'guard' ? V('bronze') : (variant % 2 === 0 ? V('thatch') : V('rammed'));
    var g = '<g transform="translate(' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ') scale(' + sc.toFixed(3) + ')">';
    g += '<ellipse cx="0" cy="2" rx="6" ry="2.2" fill="' + V('shadow') + '"/>';
    g += '<line x1="-2" y1="-2" x2="-2.5" y2="2" stroke="' + V('line') + '" stroke-width="1.5" stroke-linecap="round"/>';
    g += '<line x1="2" y1="-2" x2="2.5" y2="2" stroke="' + V('line') + '" stroke-width="1.5" stroke-linecap="round"/>';
    g += '<path d="M-4.5,-2 L-3.5,-11 L3.5,-11 L4.5,-2 Z" fill="' + tunic + '" stroke="' + V('line') + '" stroke-width="1.1" stroke-linejoin="round"/>';
    g += '<circle cx="0" cy="-14.5" r="3.4" fill="' + V('wall') + '" stroke="' + V('line') + '" stroke-width="1.1"/>';
    if (role === 'guard') {
      g += '<path d="M-3.5,-15 C-3.5,-19 3.5,-19 3.5,-15 Z" fill="' + V('bronze') + '" stroke="' + V('line') + '" stroke-width="1"/>';
      g += '<line x1="5.5" y1="1" x2="6.5" y2="-21" stroke="' + V('line') + '" stroke-width="1.3" stroke-linecap="round"/>';
      g += '<polygon points="6.5,-24 4.8,-19.5 8.2,-19.5" fill="' + V('bronze') + '" stroke="' + V('line') + '" stroke-width="0.8"/>';
      g += '<ellipse cx="-4.5" cy="-6" rx="2.8" ry="4" fill="' + V('bronze') + '" stroke="' + V('line') + '" stroke-width="1"/>';
    } else if (variant % 3 === 0) {
      g += '<rect x="3.5" y="-9" width="4" height="4.5" rx="0.8" fill="' + V('thatch-old') + '" stroke="' + V('line') + '" stroke-width="0.9"/>';
    }
    return g + '</g>';
  }

  function battleSceneHtml(raid, animate) {
    var win = !!raid.victory;
    var cls = 'hs-battle' + (animate ? ' hs-battle-anim' : '');
    return '<div class="' + cls + '" aria-hidden="true">' +
      '<svg viewBox="0 0 220 62" role="presentation">' +
        '<rect x="0" y="48" width="220" height="14" fill="' + V('ground') + '" opacity=".65"/>' +
        '<g class="hs-b-left">' +
          '<polygon points="18,48 18,22 22,16 26,22 26,48" fill="' + V('roof') + '" stroke="' + V('line') + '" stroke-width="1.2"/>' +
          '<polygon points="28,48 28,24 32,18 36,24 36,48" fill="' + V('rammed-dark') + '" stroke="' + V('line') + '" stroke-width="1.2"/>' +
          '<g transform="translate(58 46) scale(1.25)">' +
            '<path d="M-4.5,-2 L-3.5,-11 L3.5,-11 L4.5,-2 Z" fill="' + V('bronze') + '" stroke="' + V('line') + '" stroke-width="1.1"/>' +
            '<circle cx="0" cy="-14.5" r="3.4" fill="' + V('wall') + '" stroke="' + V('line') + '" stroke-width="1.1"/>' +
            '<path d="M-3.5,-15 C-3.5,-19 3.5,-19 3.5,-15 Z" fill="' + V('bronze') + '" stroke="' + V('line') + '" stroke-width="1"/>' +
            '<line x1="5" y1="-4" x2="18" y2="-16" stroke="' + V('line') + '" stroke-width="1.4" stroke-linecap="round"/>' +
          '</g>' +
        '</g>' +
        '<g class="hs-b-spark">' +
          '<path d="M104,22 L110,27 L116,21 M103,31 L110,27 L117,32" stroke="' + (win ? V('bronze') : V('danger')) + '" stroke-width="2" fill="none" stroke-linecap="round"/>' +
          '<circle cx="110" cy="27" r="3.5" fill="' + (win ? V('ok') : V('danger')) + '" opacity=".8"/>' +
        '</g>' +
        '<g class="hs-b-right">' +
          '<g transform="translate(162 46) scale(1.25)">' +
            '<path d="M-4.5,-2 L-3.5,-11 L3.5,-11 L4.5,-2 Z" fill="' + V('danger') + '" stroke="' + V('line') + '" stroke-width="1.1"/>' +
            '<circle cx="0" cy="-14.5" r="3.4" fill="' + V('wall') + '" stroke="' + V('line') + '" stroke-width="1.1"/>' +
            '<line x1="-5" y1="-4" x2="-18" y2="-16" stroke="' + V('line') + '" stroke-width="1.4" stroke-linecap="round"/>' +
          '</g>' +
          '<g transform="translate(184 47) scale(1.1)">' +
            '<path d="M-4.5,-2 L-3.5,-11 L3.5,-11 L4.5,-2 Z" fill="' + V('thatch-old') + '" stroke="' + V('line') + '" stroke-width="1.1"/>' +
            '<circle cx="0" cy="-14.5" r="3.4" fill="' + V('wall') + '" stroke="' + V('line') + '" stroke-width="1.1"/>' +
          '</g>' +
        '</g>' +
      '</svg>' +
    '</div>';
  }

  function injectStyle() {
    if (document.getElementById('guarden-nation-style')) return;
    var st = document.createElement('style');
    st.id = 'guarden-nation-style';
    // WCAG AA 對比實算：
    // 淺色：按鈕白字/#8a4b08 = 6.72；貝殼數 #8a4b08/#fff = 6.72；說明字 #4a3b2c/#fff = 10.67
    // 暗色：按鈕 #1b1409/#f5b041 = 9.48；貝殼數 #f5b041/#2c2c2c = 7.45；說明字 #d6c3a5/#2c2c2c = 7.82
    st.textContent =
      '.hs-card{--hs-sky-top:#e8dcc4;--hs-sky-bot:#f7efe0;--hs-hill:#bfa980;--hs-ground:#d6c299;--hs-ground-grid:rgba(110,80,40,.14);' +
        '--hs-territory:#e4d3af;--hs-territory-line:#9c7a44;' +
        '--hs-moat:#7ab3c4;--hs-wall:#d9c29c;--hs-wall-dark:#b89c72;--hs-rammed:#c99e67;--hs-rammed-dark:#a07746;--hs-door:#6e4726;--hs-window:#f9e79f;' +
        '--hs-thatch-old:#a68b5b;--hs-thatch:#cfa355;--hs-thatch-hi:#e8c476;--hs-roof:#8d5b34;--hs-bronze:#c88a2b;--hs-line:#422c18;--hs-shadow:rgba(60,40,15,.18);' +
        '--hs-shell:#8a4b08;--hs-on-shell:#ffffff;--hs-soft:#4a3b2c;--hs-pane-bg:#ffffff;--hs-pane-text:#1e293b;--hs-pane-border:#cbd5e1;--hs-danger:#b91c1c;--hs-ok:#166534;' +
        'margin:0 0 16px;padding:14px;border-radius:14px;background:var(--hs-pane-bg);color:var(--hs-pane-text);border:1px solid var(--hs-pane-border);box-shadow:0 4px 16px rgba(0,0,0,.08)}' +
      '.hg-dock-pane .hs-card{margin:0;border:0;box-shadow:none;padding:10px}' +
      '@media (prefers-color-scheme: dark){.hs-card{--hs-sky-top:#1c1926;--hs-sky-bot:#2d2638;--hs-hill:#3e394a;--hs-ground:#4c4235;--hs-ground-grid:rgba(245,176,65,.12);' +
        '--hs-territory:#574a3a;--hs-territory-line:#b58938;' +
        '--hs-moat:#3b6b7d;--hs-wall:#8c785c;--hs-wall-dark:#685741;--hs-rammed:#8f6a40;--hs-rammed-dark:#6b4d2b;--hs-door:#3b2412;--hs-window:#f5d76e;' +
        '--hs-thatch-old:#75603f;--hs-thatch:#9e7b3b;--hs-thatch-hi:#c49d52;--hs-roof:#664023;--hs-bronze:#e6a83a;--hs-line:#1a1109;--hs-shadow:rgba(0,0,0,.35);' +
        '--hs-shell:#f5b041;--hs-on-shell:#1b1409;--hs-soft:#d6c3a5;--hs-pane-bg:#2c2c2c;--hs-pane-text:#e0e0e0;--hs-pane-border:rgba(255,255,255,.2);--hs-danger:#fca5a5;--hs-ok:#86efac}}' +
      '.hs-card h6{margin:0 0 8px;padding-right:38px;font-size:1.05rem}' +
      '.hs-map{position:relative;border-radius:12px;overflow:hidden;background:linear-gradient(var(--hs-sky-top),var(--hs-sky-bot))}' +
      '.hs-map svg{display:block;width:100%;height:auto;aspect-ratio:16/10;max-height:56vh}' +
      '.hs-map.hs-placing svg{cursor:crosshair}' +
      '.hs-progress{margin-top:6px;padding:5px 8px;border-radius:8px;background:rgba(128,128,128,.08);font-size:.78rem;color:var(--hs-soft);text-align:center}' +
      '.hs-progress b{color:var(--hs-shell)}' +
      '.hs-battle{margin-bottom:6px;border-radius:8px;overflow:hidden;background:linear-gradient(var(--hs-sky-top),var(--hs-sky-bot))}' +
      '.hs-battle svg{display:block;width:100%;max-width:240px;height:auto;margin:0 auto}' +
      '@keyframes hs-clash-l{0%{transform:translateX(-14px)}55%{transform:translateX(8px)}100%{transform:translateX(0)}}' +
      '@keyframes hs-clash-r{0%{transform:translateX(14px)}55%{transform:translateX(-8px)}100%{transform:translateX(0)}}' +
      '@keyframes hs-clash-spark{0%,35%{opacity:0;transform:scale(.4)}60%{opacity:1;transform:scale(1.25)}100%{opacity:.85;transform:scale(1)}}' +
      '.hs-battle-anim .hs-b-left{animation:hs-clash-l 1.3s ease-out 1}' +
      '.hs-battle-anim .hs-b-right{animation:hs-clash-r 1.3s ease-out 1}' +
      '.hs-battle-anim .hs-b-spark{transform-origin:110px 27px;animation:hs-clash-spark 1.3s ease-out 1}' +
      '@media (prefers-reduced-motion: reduce){.hs-battle-anim .hs-b-left,.hs-battle-anim .hs-b-right,.hs-battle-anim .hs-b-spark{animation:none!important}}' +
      '.hs-stats{display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:8px;text-align:center;font-size:.82rem}' +
      '@media (max-width:420px){.hs-stats{grid-template-columns:repeat(2,1fr)}}' +
      '.hs-stat{padding:6px 4px;border-radius:8px;background:rgba(128,128,128,.1)}' +
      '.hs-stat b{display:block;font-size:1.05rem;color:var(--hs-shell)}' +
      '.hs-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;flex-wrap:wrap}' +
      '.hs-row b{color:var(--hs-shell);font-size:1.1rem}' +
      '.hs-btn{border:0;border-radius:10px;padding:7px 12px;background:var(--hs-shell);color:var(--hs-on-shell);cursor:pointer;font:inherit;font-size:.9rem}' +
      '.hs-btn:disabled{opacity:.4;cursor:default}' +
      '.hs-btn.ghost{background:transparent;color:var(--hs-soft);border:1px dashed var(--hs-soft)}' +
      '.hs-btn.on{outline:3px solid var(--hs-soft);outline-offset:2px}' +
      '.hs-report{margin-top:8px;padding:8px 10px;border-radius:10px;border:1px solid var(--hs-pane-border);font-size:.84rem;line-height:1.5}' +
      '.hs-report-win{color:var(--hs-ok);font-weight:700}.hs-report-loss{color:var(--hs-danger);font-weight:700}' +
      '.hs-cta{margin-top:10px;padding:9px 11px;border-radius:10px;border:1px solid var(--hs-shell);background:rgba(138,75,8,.08);font-size:.85rem;line-height:1.5}' +
      '@media (prefers-color-scheme: dark){.hs-cta{background:rgba(245,176,65,.1)}}' +
      '.hs-msg{min-height:1.3em;font-size:.88rem;margin-top:8px}' +
      '.hs-note{font-size:.78rem;color:var(--hs-soft);margin-top:8px;line-height:1.45}' +
      '.hs-dev{margin-top:10px;padding:8px;border:1px dashed var(--hs-soft);border-radius:10px;font-size:.85rem}' +
      '.hs-dev summary{cursor:pointer}.hs-dev-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px}' +
      '.hs-dev .hs-btn{padding:5px 10px;font-size:.8rem}';
    document.head.appendChild(st);
  }

  function mapSvgHtml() {
    var W = 640, H = 400;
    var wins = state.victories | 0;
    var tier = Math.min(6, wins);
    var rxExp = Math.min(303, 225 + tier * 13);
    var ryExp = Math.min(121, 90 + tier * 5.2);
    var out = '';
    out += '<path d="M0 138 Q160 88 320 124 T640 112 L640 400 L0 400 Z" fill="' + V('hill') + '" opacity=".55"/>';
    out += '<path d="M0 162 Q200 128 420 154 T640 146 L640 400 L0 400 Z" fill="' + V('hill') + '" opacity=".75"/>';
    if (wins > 0) {
      out += '<polygon points="320,' + (265 - ryExp).toFixed(1) + ' ' + (320 + rxExp).toFixed(1) + ',265 320,' + (265 + ryExp).toFixed(1) + ' ' + (320 - rxExp).toFixed(1) + ',265" fill="' + V('territory') + '" stroke="' + V('territory-line') + '" stroke-width="1.4" stroke-dasharray="5 3"/>';
    }
    out += isoDiamond(320, 265, 225, 90, V('ground'), V('line'), 1.4);
    for (var gi = -3; gi <= 3; gi++) {
      out += '<line x1="' + (320 + gi * 34 - 98) + '" y1="' + (265 + gi * 13 + 39) + '" x2="' + (320 + gi * 34 + 98) + '" y2="' + (265 + gi * 13 - 39) + '" stroke="' + V('ground-grid') + '" stroke-width="1"/>';
    }
    if (state.eraStage >= 3) {
      out += isoDiamond(320, 265, rxExp - 14, ryExp - 5, 'none', V('moat'), 5.5);
      out += isoDiamond(320, 265, rxExp - 24, ryExp - 9, 'none', V('rammed-dark'), 3.5);
    }
    var flagSpots = [
      [320 + rxExp * 0.72, 265 - ryExp * 0.25],
      [320 - rxExp * 0.72, 265 + ryExp * 0.25],
      [320 + rxExp * 0.35, 265 + ryExp * 0.62],
      [320 - rxExp * 0.35, 265 - ryExp * 0.62],
      [320 + rxExp * 0.85, 265 + ryExp * 0.08],
      [320 - rxExp * 0.85, 265 - ryExp * 0.08],
      [320 + rxExp * 0.14, 265 - ryExp * 0.82],
      [320 - rxExp * 0.14, 265 + ryExp * 0.82]
    ];
    for (var fi = 0; fi < Math.min(flagSpots.length, wins); fi++) {
      out += flagSvg(flagSpots[fi][0], flagSpots[fi][1]);
    }
    out += '<g aria-label="戰利品牆">';
    out += '<polygon points="62,196 142,164 148,180 68,212" fill="' + V('wall-dark') + '" stroke="' + V('line') + '" stroke-width="1.3"/>';
    state.trophies.forEach(function (tp) {
      var hx = 74 + (tp.x / 10000) * 65;
      var hy = 196 - (tp.x / 10000) * 26 + ((tp.y / 10000) - 0.5) * 6;
      out += helmetSvg(hx, hy, 0.72);
    });
    out += '</g>';

    var drawList = [];
    state.houses.forEach(function (h) {
      var nx = (h.x - 5000) / 5000, ny = (h.y - 5000) / 5000;
      var sx = 320 + nx * 190, sy = 258 + ny * 84;
      var variant = h.s ? (state.renovated ? (state.eraStage >= 2 ? 'rammed' : 'tidy') : 'broken') : (h.k === 'rammed' ? 'rammed' : 'tidy');
      drawList.push({ sy: sy, svg: houseSvg(sx, sy, 0.78 + ((h.y / 10000) * 0.25), variant) });
    });
    state.palisades.forEach(function (p) {
      var nx = (p.x - 5000) / 5000, ny = (p.y - 5000) / 5000;
      var sx = 320 + nx * 190, sy = 258 + ny * 84;
      drawList.push({ sy: sy, svg: palisadeSvg(sx, sy, 0.8 + ((p.y / 10000) * 0.24)) });
    });

    // 青銅器時代村民摎守衛（上限 18 人，依人口摎堅固度配比，無常駐動畫）
    var totalPeople = Math.min(18, Math.max(1, state.population | 0));
    var guardCount = Math.min(totalPeople, Math.min(8, Math.floor((state.sturdiness | 0) / 2) + (wins > 0 ? 1 : 0)));
    var villagerCount = totalPeople - guardCount;
    for (var vi = 0; vi < villagerCount; vi++) {
      var hRef = state.houses[vi % state.houses.length];
      var ang = ((vi * 2.39996) + (S.seed % 100) * 0.03) % (Math.PI * 2);
      var vx = Math.max(85, Math.min(555, 320 + ((hRef.x - 5000) / 5000) * 190 + Math.cos(ang) * (28 + (vi % 3) * 14)));
      var vy = Math.max(190, Math.min(345, 258 + ((hRef.y - 5000) / 5000) * 84 + Math.sin(ang) * (12 + (vi % 2) * 8)));
      drawList.push({ sy: vy, svg: personSvg(vx, vy, 0.78 + ((vy - 180) / 180) * 0.22, 'villager', vi) });
    }
    for (var gi2 = 0; gi2 < guardCount; gi2++) {
      var gSpot;
      if (state.palisades.length > 0 && gi2 < state.palisades.length) {
        var pRef = state.palisades[gi2];
        gSpot = [320 + ((pRef.x - 5000) / 5000) * 190 + (gi2 % 2 ? 12 : -12), 258 + ((pRef.y - 5000) / 5000) * 84 + 6];
      } else {
        var gAng = (gi2 / Math.max(1, guardCount)) * Math.PI * 2 + 0.5;
        gSpot = [320 + Math.cos(gAng) * (rxExp * 0.62), 265 + Math.sin(gAng) * (ryExp * 0.62)];
      }
      drawList.push({ sy: gSpot[1], svg: personSvg(gSpot[0], gSpot[1], 0.85 + ((gSpot[1] - 180) / 200) * 0.2, 'guard', gi2) });
    }

    drawList.sort(function (a, b) { return a.sy - b.sy; });
    drawList.forEach(function (it) { out += it.svg; });

    return '<svg class="hs-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + esc(nationTitle()) + '，青銅器時代斜角 2D 聚落">' + out + '</svg>';
  }

  function mount(el, opts) {
    if (!el) return;
    opts = opts || {};
    var devOn = devEnabled(opts);
    var starterAmount = opts.starter ? Number(opts.starter) : 0;
    injectStyle();
    if (starterAmount > 0) ensureStarterQuota(starterAmount);
    sync();
    maybeRandomRaid();
    var placing = null; // 'house' | 'palisade' | 'trophy' | null
    var animRaidId = null;
    var msg = !state.renovated
      ? '破草屋裡肚住著 3 個手足，先用 5 🐚 翻修屋仔！'
      : '聚落平穩發展中，隨時強化人口抑係堅固度。';

    function nextShellProgressHtml() {
      var t = todayStr(), c = statsCounts(t), b = S.base[t] || [0, 0];
      var rev = Math.max(0, c[0] - b[0]) % CFG.REVIEW_PER_SHELL;
      var nw = Math.max(0, c[1] - b[1]) % CFG.NEW_PER_SHELL;
      var aud = ND.audioTotal(S, t) % CFG.AUDIO_PER_SHELL;
      return '<div class="hs-progress">距下顆 🐚：復習 <b>' + rev + '/' + CFG.REVIEW_PER_SHELL + '</b>・新詞 <b>' + nw + '/' + CFG.NEW_PER_SHELL + '</b>・音檔 <b>' + aud + '/' + CFG.AUDIO_PER_SHELL + '</b></div>';
    }

    function devPanelHtml() {
      return '<details class="hs-dev" open><summary>🛠 開發者面板</summary>' +
        '<div class="hs-dev-row"><button class="hs-btn ghost" data-hs="dev-add" data-n="5">＋5 🐚</button>' +
        '<button class="hs-btn ghost" data-hs="dev-add" data-n="15">＋15 🐚</button>' +
        '<button class="hs-btn ghost" data-hs="dev-add" data-n="25">＋25 🐚</button>' +
        '<button class="hs-btn ghost" data-hs="dev-clear">貝殼歸零</button>' +
        '<button class="hs-btn ghost" data-hs="dev-raid">模擬敵襲</button>' +
        '<button class="hs-btn ghost" data-hs="dev-reset-demo">重設體驗 (' + (starterAmount || 80) + ' 🐚)</button></div>' +
        '<div class="hs-dev-row"><button class="hs-btn ghost" data-hs="dev-all">全部歸零</button>' +
        '<button class="hs-btn ghost" data-hs="dev-off">關閉面板</button></div>' +
        '<div class="hs-note">只改 guardenNation，毋會動學習進度摎庭院。</div></details>';
    }

    function draw() {
      if (newerFlag) {
        el.innerHTML = '<div class="hs-card"><h6>🐚 ' + esc(nationTitle()) + '</h6><div class="hs-note">政略線資料來自較新版本，請重新整理網頁再試。</div></div>';
        return;
      }
      var latestRaid = state.raids[0];
      var animateNow = !!(latestRaid && animRaidId && latestRaid.id === animRaidId);
      animRaidId = null;
      var raidHtml = latestRaid
        ? '<div class="hs-report">' + battleSceneHtml(latestRaid, animateNow) +
          '<span class="' + (latestRaid.victory ? 'hs-report-win' : 'hs-report-loss') + '">' +
          (latestRaid.type === 'expedition' ? '⚔️ 主動出征' : '🛡️ 守城戰報') + '（' + esc(latestRaid.enemy) + '）</span>：' +
          '來犯 <b>' + latestRaid.enemyPow + '</b>，擊退 <b>' + latestRaid.repelled + '</b>，傷亡 <b>' + latestRaid.casualties + '</b>（自然恢復，不扣人口）。' +
          '<br><small>靠你聽了 ' + latestRaid.audioCnt + ' 擺音檔、復習 ' + latestRaid.reviewCnt + ' 題、新詞 ' + latestRaid.newCnt + ' 題</small></div>'
        : '<div class="hs-note">尚未有外敵戰報；翻修屋仔、壯大聚落後，鄰邦部落會偶爾來試探，亦可花 2 🐚 主動出征。</div>';

      var buildBtn = !state.renovated
        ? '<button class="hs-btn" data-hs="renovate"' + (state.bank < CFG.RENOVATE_PRICE ? ' disabled' : '') + '>翻修破草屋 (' + CFG.RENOVATE_PRICE + ' 🐚)</button>'
        : '<button class="hs-btn" data-hs="buy-house"' + (state.bank < CFG.HOUSE_PRICE || state.houses.length + state.unplacedHouses >= ND.MAX_HOUSES ? ' disabled' : '') + '>蓋新房 +3 人口 (' + CFG.HOUSE_PRICE + ' 🐚)</button>';

      var placeBtns = '';
      if (state.unplacedHouses > 0) {
        placeBtns += '<button class="hs-btn' + (placing === 'house' ? ' on' : '') + '" data-hs="place-house">' +
          (placing === 'house' ? '點地圖選址…（再點自動選址）' : '待建新房 ×' + state.unplacedHouses + '：選址建造') + '</button>';
      }
      if (state.unplacedPalisades > 0) {
        placeBtns += ' <button class="hs-btn' + (placing === 'palisade' ? ' on' : '') + '" data-hs="place-palisade">' +
          (placing === 'palisade' ? '點地圖擺木柵…（再點自動選址）' : '🪵 待擺木柵 ×' + state.unplacedPalisades + '：選址') + '</button>';
      }
      if (state.unplacedHelmets > 0) {
        placeBtns += ' <button class="hs-btn' + (placing === 'trophy' ? ' on' : '') + '" data-hs="place-trophy">' +
          (placing === 'trophy' ? '點戰利品牆擺放…' : '🪖 擺放青銅頭盔 ×' + state.unplacedHelmets) + '</button>';
      }

      var lowShellsCta = state.bank < 1
        ? (starterAmount > 0
          ? '<div class="hs-cta">🐚 <b>體驗貝殼用完矣！</b><br>正式串接客源翠主頁後，每復習 ' + CFG.REVIEW_PER_SHELL + ' 題、學 ' + CFG.NEW_PER_SHELL + ' 個新詞、抑係完整播完 ' + CFG.AUDIO_PER_SHELL + ' 擺音檔就會繼續入帳 🐚，這下建好个聚落都會保留。</div>'
          : '<div class="hs-cta">🐚 <b>貝殼毋夠啦！</b><br>在客源翠每復習 ' + CFG.REVIEW_PER_SHELL + ' 題、學 ' + CFG.NEW_PER_SHELL + ' 個新詞、抑係完整播完 ' + CFG.AUDIO_PER_SHELL + ' 擺音檔，就會自動入帳 🐚！</div>')
        : '';

      el.innerHTML =
        '<div class="hs-card">' +
          '<h6>🐚 ' + esc(nationTitle()) + ' <small>' + ERA_NAMES[state.eraStage] + '</small></h6>' +
          '<div class="hs-map' + (placing ? ' hs-placing' : '') + '">' + mapSvgHtml() + '</div>' +
          nextShellProgressHtml() +
          '<div class="hs-msg" aria-live="polite">' + esc(msg) + '</div>' +
          '<div class="hs-stats">' +
            '<div class="hs-stat"><small>🐚 貝殼倉</small><b>' + state.bank + '</b></div>' +
            '<div class="hs-stat"><small>👥 人口（攻 ' + state.atkPower + '）</small><b>' + state.population + '</b></div>' +
            '<div class="hs-stat"><small>🛡️ 堅固（守 ' + state.defPower + '）</small><b>' + state.sturdiness + '</b></div>' +
            '<div class="hs-stat"><small>🗺️ 領土</small><b>' + (1 + state.victories) + ' 塊</b></div>' +
          '</div>' +
          '<div class="hs-row">' + buildBtn +
            '<button class="hs-btn ghost" data-hs="expedition"' + (state.bank < CFG.EXPEDITION_PRICE ? ' disabled' : '') + '>⚔️ 主動出征 (' + CFG.EXPEDITION_PRICE + ' 🐚)</button></div>' +
          (placeBtns ? '<div class="hs-row">' + placeBtns + '</div>' : '') +
          '<div class="hs-row">' +
            '<button class="hs-btn ghost" data-hs="recruit"' + (state.bank < (CFG.RECRUIT_PRICE || 1) ? ' disabled' : '') + '>👥 募 1 人 (' + (CFG.RECRUIT_PRICE || 1) + ' 🐚)</button>' +
            '<button class="hs-btn ghost" data-hs="buy-palisade"' + (state.bank < (CFG.PALISADE_PRICE || 1) || state.palisades.length + state.unplacedPalisades >= ND.MAX_PALISADES ? ' disabled' : '') + '>🪵 築木柵 +1 堅固 (' + (CFG.PALISADE_PRICE || 1) + ' 🐚)</button>' +
          '</div>' +
          '<div class="hs-row">' +
            '<button class="hs-btn ghost" data-hs="invest-pop"' + (state.bank < CFG.INVEST_POP_PRICE ? ' disabled' : '') + '>👥 ＋' + CFG.INVEST_POP_GAIN + ' 人口 (' + CFG.INVEST_POP_PRICE + ' 🐚)</button>' +
            '<button class="hs-btn ghost" data-hs="invest-fort"' + (state.bank < CFG.INVEST_FORT_PRICE ? ' disabled' : '') + '>🛡️ ＋' + CFG.INVEST_FORT_GAIN + ' 堅固度 (' + CFG.INVEST_FORT_PRICE + ' 🐚)</button>' +
          '</div>' +
          lowShellsCta +
          raidHtml +
          '<div class="hs-row"><small>勝場 ' + state.victories + '｜青銅頭盔 ' + state.helmetsEarned + '（每 3 勝得 1 頂）</small></div>' +
          '<div class="hs-note">戰略取捨：人口多利於主動出征但戰報傷亡較高；堅固度高則守城更穩。久未上線敵人只集結、不毀建築。</div>' +
          (devOn ? devPanelHtml() : '') +
        '</div>';
    }

    el.onclick = function (ev) {
      var b = ev.target.closest && ev.target.closest('[data-hs]');
      if (b && !b.disabled) {
        var act = b.getAttribute('data-hs');
        if (act === 'renovate') { msg = renovate() ? '破草屋翻修好矣！堅固度提升' : '貝殼毋夠'; draw(); }
        else if (act === 'buy-house') {
          if (buyHouse()) { placing = 'house'; msg = '已備好新房建材，點村落空地建造（或再點一次按鈕自動選址）'; }
          else msg = '貝殼毋夠抑係聚落滿矣';
          draw();
        } else if (act === 'place-house') {
          if (placing === 'house') { if (placeHouse(null)) { placing = null; msg = '新房落成！人口 +3'; } }
          else { placing = 'house'; msg = '點村落斜角平台建造新房'; }
          draw();
        } else if (act === 'buy-palisade') {
          if (buyPalisade()) { placing = 'palisade'; msg = '已備好木柵，點地圖選址擺放（或再點按鈕自動選址）'; }
          else msg = '貝殼毋夠抑係木柵滿矣';
          draw();
        } else if (act === 'place-palisade') {
          if (placing === 'palisade') { if (placePalisade(null)) { placing = null; msg = '木柵築好矣！堅固度 +1'; } }
          else { placing = 'palisade'; msg = '點村落周邊擺放木柵（或再點按鈕自動選址）'; }
          draw();
        } else if (act === 'recruit') {
          msg = recruit() ? '募得 1 位手足！聚落人丁更旺' : '貝殼毋夠';
          draw();
        } else if (act === 'place-trophy') {
          if (placing === 'trophy') { if (placeTrophy(null)) { placing = null; msg = '已擺上青銅頭盔！'; } }
          else { placing = 'trophy'; msg = '點左上方戰利品牆擺放頭盔（或再點一次按鈕自動擺放）'; }
          draw();
        } else if (act === 'invest-pop') { msg = investPop() ? '人口增加！外攻實力提升' : '貝殼毋夠'; draw(); }
        else if (act === 'invest-fort') { msg = investFort() ? '防禦工事強化！守城更穩' : '貝殼毋夠'; draw(); }
        else if (act === 'expedition') {
          var rec = triggerRaid('expedition');
          if (rec) animRaidId = rec.id;
          msg = rec ? (rec.victory ? '出征大捷！擊退 ' + rec.repelled + '，領土擴張至 ' + (1 + state.victories) + ' 塊！' : '苦戰歸來，擊退 ' + rec.repelled) : '貝殼毋夠';
          draw();
        } else if (act === 'dev-add' && devOn) { dev.addShells(parseInt(b.getAttribute('data-n'), 10) || 1); msg = '（開發）加貝殼'; draw(); }
        else if (act === 'dev-clear' && devOn) { dev.clearShells(); msg = '（開發）貝殼歸零'; draw(); }
        else if (act === 'dev-raid' && devOn) {
          var dr = dev.triggerRaid('defend');
          if (dr) animRaidId = dr.id;
          msg = dr && dr.victory ? '（開發）守城獲勝！領土擴張至 ' + (1 + state.victories) + ' 塊！' : '（開發）觸發一次敵襲戰報';
          draw();
        }
        else if (act === 'dev-reset-demo' && devOn) { var rs = starterAmount || 80; dev.resetDemo(rs); msg = '（開發）已重設為 ' + rs + ' 🐚 體驗起點'; draw(); }
        else if (act === 'dev-all' && devOn) { dev.resetAll(); msg = '（開發）全部歸零'; draw(); }
        else if (act === 'dev-off' && devOn) {
          try { localStorage.setItem(DEV_KEY, '0'); } catch (e) { /* ignore */ }
          devOn = false; opts.dev = false; msg = '開發者面板已關閉'; draw();
        }
        return;
      }

      if (placing) {
        var svg = ev.target.closest && ev.target.closest('svg.hs-svg');
        if (!svg) return;
        var rect = svg.getBoundingClientRect();
        var sx = ((ev.clientX - rect.left) / rect.width) * 640;
        var sy = ((ev.clientY - rect.top) / rect.height) * 400;
        if (placing === 'house') {
          var gx = Math.round(5000 + ((sx - 320) / 190) * 5000);
          var gy = Math.round(5000 + ((sy - 258) / 84) * 5000);
          if (placeHouse({ x: gx, y: gy })) { placing = null; msg = '新房落成！人口 +3'; }
          else msg = '這塊地忒近別間屋仔抑係出界矣，換一塊試看覓';
          draw();
        } else if (placing === 'palisade') {
          var px = Math.round(5000 + ((sx - 320) / 190) * 5000);
          var py = Math.round(5000 + ((sy - 258) / 84) * 5000);
          if (placePalisade({ x: px, y: py })) { placing = null; msg = '木柵築好矣！堅固度 +1'; }
          else msg = '這塊地忒近別支木柵抑係出界矣，換一塊試看覓';
          draw();
        } else if (placing === 'trophy') {
          var tx = Math.round(((sx - 74) / 65) * 10000);
          var ty = 5000;
          if (placeTrophy({ x: tx, y: ty })) { placing = null; msg = '青銅頭盔擺上戰利品牆矣！'; }
          draw();
        }
      }
    };

    draw();
  }

  function onAudioPlayed() {
    if (newerFlag || pending) return;
    sync();
    var before = ND.derive(S).earnedTotal;
    ND.addAudio(S, todayStr(), local.dev);
    var gained = Math.max(0, (sync(), ND.derive(S).earnedTotal - before));
    persist(true);
    if (gained > 0 && window.guardenShell) {
      if (typeof window.guardenShell.queueReward === 'function') window.guardenShell.queueReward('🐚 貝殼', gained);
      window.guardenShell.refresh('nation');
    }
  }
  if (LE && typeof LE.subscribe === 'function') {
    LE.subscribe(function (ev) {
      if (ev.type === 'audio') onAudioPlayed();
      else if (ev.type === 'stats') {
        var gained = sync();
        if (gained > 0 && window.guardenShell) {
          if (typeof window.guardenShell.queueReward === 'function') window.guardenShell.queueReward('🐚 貝殼', gained);
          window.guardenShell.refresh('nation');
        }
      }
    });
  }

  // ---- 別个玩法（例：戰棋 js/nation-chess/）用貝殼倉个貝殼 ----
  // 記入帳本 invests[route]（每部裝置各自累計），摎起屋、招兵共樣跈帳本同步，毋會重複算
  function spend(route, price) {
    price = Math.floor(Number(price));
    if (newerFlag || pending || !(price > 0) || !ND.invest(S, route, price, local.dev)) return false;
    persist(true);
    return true;
  }

  window.guardenNation = {
    mount: mount,
    spend: spend,
    bank: function () { return state.bank | 0; },
    sync: sync,
    syncSettled: syncSettled,
    dev: dev,
    renovate: renovate,
    buyHouse: buyHouse,
    placeHouse: placeHouse,
    investPop: investPop,
    investFort: investFort,
    recruit: recruit,
    buyPalisade: buyPalisade,
    placePalisade: placePalisade,
    triggerRaid: triggerRaid,
    placeTrophy: placeTrophy,
    getState: function () { return JSON.parse(JSON.stringify(state)); },
    getLedger: function () { return JSON.parse(JSON.stringify(S)); },
    getDevice: function () { return local.dev; },
    exportForSync: exportForSync,
    mergeIncoming: mergeIncoming,
  };

  if (window.guardenGames && typeof window.guardenGames.register === 'function') {
    window.guardenGames.register({
      id: 'nation',
      label: 'Nation',
      icon: '🐚',
      mount: mount,
      unmount: function () {},
      exportForSync: exportForSync,
      mergeIncoming: mergeIncoming,
      syncSettled: syncSettled,
      prepare: function () { injectStyle(); sync(); },
      badge: function () {
        return {
          n: state.bank,
          title: 'Nation：貝殼倉有 ' + state.bank + ' 個貝殼',
          label: nationTitle()
        };
      },
      panelWidth: function (vw) {
        var prog = Math.min(1, (state.victories * 2 + (state.houses.length - 1) + state.palisades.length * 0.25) / 10);
        var max = Math.max(380, Math.floor(vw * 0.78));
        return Math.round(380 + prog * (max - 380));
      }
    });
  }
})();
