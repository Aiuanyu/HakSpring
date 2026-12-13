// Nation 回合戰棋原型（feat/nation-chess-poc）：畫面。
// 規則全部在 chess-rules.js；這裡淨管畫圖、點擊、存檔（localStorage，原型毋接雲端同步）。
// v0.5：mount(el, { wallet }) 可以接外頭个貝殼倉（客源翠主頁个 Nation 貝殼倉，見 chess-guarden.js）；
// 無 wallet（試玩頁）就用自家存檔个貝殼摎「假裝聽完」按鈕。
// v0.6：戰績、佔地、戰利品照裝置分開記（devs[裝置]），裝備記 upgrades；exportSync／mergeSync 畀雲端同步用，
// 合併只增不減（同一部裝置取大、裝備聯集），兩部裝置同時打也毋會互相蓋掉。
// 主頁用 useStore('nationChess.v1') 換存檔位，摎試玩頁（假貝殼）分開。
// v0.2：偽 3D——六角格畫成有厚度的地塊（斜視、壓扁），兵畫成站在底座上的立牌，
// 走路一格一格跳、攻擊有出手和中招動畫；音效在 chess-sfx.js（Web Audio 現場合成）。
(function (root) {
  'use strict';
  var R = root.nationChessRules;
  var SFX = root.nationChessSfx || { play: function () {}, setMuted: function () {} };
  var SVGNS = 'http://www.w3.org/2000/svg';
  var STORE_KEY = 'nationChessPoc.v1';

  // ---- 幾何：尖頂六角格，往後倒（y 壓扁）看起來像斜看桌面 ----
  var HEX = 34;                         // 六角格半徑
  var W = Math.sqrt(3) * HEX;           // 格寬
  var TILT = 0.62;                      // y 壓扁比例
  var ROWH = 1.5 * HEX * TILT;          // 列距
  var PADX = 8, PADTOP = 68, PADBOT = 16;
  var SPRITE_VER = '0.3.1';
  var UNIT_BOX = {
    'player-shield':  { w: 46.5, h: 54 },
    'player-archer':  { w: 43.6, h: 54 },
    'player-chariot': { w: 54.4, h: 56 },
    'enemy-shield':   { w: 46.5, h: 54 },
    'enemy-archer':   { w: 34.9, h: 54 },
    'enemy-chariot':  { w: 51.6, h: 56 }
  };
  // 每種地形的高度（px）：溪最低，寨最高
  var ELEV = { 'w': 4, '.': 12, 'f': 14, 'P': 17, 'E': 17 };

  var REDUCED = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var SPEED = REDUCED ? 0.35 : 1;       // 減少動態：動畫縮短
  var STEP_MS = 190 * SPEED;            // 走一格
  var ENEMY_GAP_MS = 260;               // 敵兵和敵兵之間停一下

  // 地塊顏色：top 頂面漸層（亮、暗），wallR 右前牆、wallL 左前牆
  var LAND = {
    '.': { top: ['#cfdc92', '#a8bd66'], wallR: '#8f6d45', wallL: '#735535' },
    'f': { top: ['#86b066', '#5c8745'], wallR: '#7c5d3b', wallL: '#60482e' },
    'w': { top: ['#86c9ee', '#3f8cc4'], wallR: '#2f6f9c', wallL: '#255b82' },
    'P': { top: ['#ddd2b8', '#b9a786'], wallR: '#9b8b6d', wallL: '#7e7058' },
    'E': { top: ['#ddd2b8', '#b9a786'], wallR: '#9b8b6d', wallL: '#7e7058' },
  };
  var TEAM = {
    player: { light: '#5d9ff0', main: '#2f6fbf', dark: '#1b467f' },
    enemy:  { light: '#ec7a60', main: '#b8432f', dark: '#77281b' },
  };

  var LOOT_POOL = [
    { id: 'helmet',  icon: '🪖', name: '青銅頭盔' },
    { id: 'dagger',  icon: '🗡️', name: '敵酋銅戈' },
    { id: 'shield',  icon: '🛡️', name: '獸面木盾' },
    { id: 'vessel',  icon: '🏺', name: '彩陶酒樽' },
    { id: 'horn',    icon: '🎺', name: '青銅號角' },
    { id: 'halberd', icon: '🔱', name: '青銅長戟' },
    { id: 'crown',   icon: '👑', name: '羽冠頭飾' },
    { id: 'jade',    icon: '📿', name: '玉石項飾' }
  ];

  // ---- 存檔：貝殼、裝備、靜音；戰績摎戰利品照裝置分開記，battles／wins／lands／loot 係加總出來个 ----
  var ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
  var SYNC_VER = 1;
  var newerSeen = false; // 雲端資料版本較新：毋合併、也毋推，免得蓋忒
  var onSaved = null;    // 主頁：存檔後通知雲端同步
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function n0(x) { x = Math.floor(Number(x)); return isFinite(x) && x > 0 ? x : 0; }
  function newDev() { return 'c' + Math.random().toString(36).slice(2, 10); }
  function cleanRec(r) {
    var o = { b: n0(r && r.b), w: n0(r && r.w), l: n0(r && r.l), loot: {} };
    if (r && isObj(r.loot)) Object.keys(r.loot).forEach(function (k) { if (ID_RE.test(k) && n0(r.loot[k])) o.loot[k] = n0(r.loot[k]); });
    return o;
  }
  function derive(sv) {
    var b = 0, w = 0, l = 0, loot = {};
    Object.keys(sv.devs).forEach(function (d) {
      var r = sv.devs[d];
      b += r.b; w += r.w; l += r.l;
      Object.keys(r.loot).forEach(function (k) { loot[k] = (loot[k] || 0) + r.loot[k]; });
    });
    sv.battles = b; sv.wins = w; sv.lands = l; sv.loot = loot;
    return sv;
  }
  function normalizeSave(raw) {
    var s0 = isObj(raw) ? raw : {};
    var out = { shells: typeof s0.shells === 'number' ? s0.shells : 3, muted: !!s0.muted, upgrades: {},
      dev: (typeof s0.dev === 'string' && ID_RE.test(s0.dev)) ? s0.dev : newDev(), devs: {} };
    if (isObj(s0.upgrades)) Object.keys(s0.upgrades).forEach(function (k) { if (R.UPGRADES[k] && s0.upgrades[k]) out.upgrades[k] = true; });
    if (isObj(s0.devs)) {
      Object.keys(s0.devs).forEach(function (d) { if (ID_RE.test(d)) out.devs[d] = cleanRec(s0.devs[d]); });
    } else {
      // v0.5 以前个存檔：戰績放在頂層，搬入這部裝置
      out.devs[out.dev] = cleanRec({ b: s0.battles, w: s0.wins, l: s0.lands, loot: s0.loot });
    }
    if (!out.devs[out.dev]) out.devs[out.dev] = cleanRec(null);
    return derive(out);
  }
  function loadSave() {
    try { return normalizeSave(JSON.parse(localStorage.getItem(STORE_KEY))); } catch (e) { /* 壞檔就重開 */ }
    return normalizeSave(null);
  }
  function writeSave() { try { localStorage.setItem(STORE_KEY, JSON.stringify(ui.save)); } catch (e) { /* 私密模式存毋得 */ } }
  function save() {
    writeSave();
    if (onSaved) { try { onSaved(); } catch (e) { /* 同步失敗毋影響遊戲 */ } }
  }

  var ui = { save: loadSave(), state: null, selected: null, inspected: null, busy: false, el: {}, unitEls: {}, ghosts: {}, animUntil: 0, lastLoot: null, lastLootNew: false };

  // ---- 貝殼：有 wallet 就用外頭个貝殼倉，無就用自家存檔 ----
  var wallet = null;
  function shells() { return wallet ? (wallet.get() | 0) : ui.save.shells; }
  function payShells(n, route) {
    if (wallet) return !!wallet.spend(route, n);
    if (ui.save.shells < n) return false;
    ui.save.shells -= n;
    return true;
  }

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === 'class') e.className = attrs[k]; else if (k === 'onclick') e.onclick = attrs[k]; else e.setAttribute(k, attrs[k]);
    });
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function svg(tag, attrs, text) {
    var e = document.createElementNS(SVGNS, tag);
    Object.keys(attrs || {}).forEach(function (k) { e.setAttribute(k, attrs[k]); });
    if (text !== undefined) e.textContent = text;
    return e;
  }
  function clear(node) { while (node.firstChild) node.removeChild(node.firstChild); }

  // 地面中心（高度 0）與頂面中心（站兵的地方）
  function ground(c, r) {
    return { x: PADX + W * (c + 0.5 * (r & 1)) + W / 2, y: PADTOP + HEX * TILT + r * ROWH };
  }
  function topOf(c, r) {
    var g = ground(c, r);
    return { x: g.x, y: g.y - ELEV[R.terrainCode(c, r, ui.state)] };
  }
  function hexPts(x, y) {
    var pts = [];
    for (var i = 0; i < 6; i++) {
      var a = Math.PI / 180 * (60 * i - 30);
      pts.push([x + HEX * Math.cos(a), y + HEX * Math.sin(a) * TILT]);
    }
    return pts;
  }
  function ptsStr(pts) { return pts.map(function (p) { return p[0].toFixed(1) + ',' + p[1].toFixed(1); }).join(' '); }
  // 固定的假亂數：同一格每次畫出來一樣
  function hash(c, r, i) {
    var h = Math.sin(c * 127.1 + r * 311.7 + i * 74.7) * 43758.5453;
    return h - Math.floor(h);
  }

  // ---- 開局 ----
  function newGame() {
    ui.state = R.newBattle(ui.save.upgrades);
    ui.selected = null; ui.inspected = null; ui.busy = false; ui.animUntil = 0;
    ui.lastLoot = null; ui.lastLootNew = false;
    ui.state.log.push('第 1 回合：輪到你。點自己的兵（藍色底座）來走或打，點任何兵可看能力。');
    clear(ui.el.layers.fx); ui.ghosts = {};
    render();
  }

  // ---- 點擊 ----
  function onHex(c, r) {
    var st = ui.state;
    if (ui.busy) return;
    var u = R.unitAt(st, c, r);
    var sel = ui.selected;
    if (st.winner || st.phase !== 'player') {
      if (u) {
        ui.inspected = (ui.inspected === u) ? null : u;
        SFX.play(ui.inspected ? 'select' : 'deselect');
        render();
      } else if (ui.inspected) {
        ui.inspected = null;
        render();
      }
      return;
    }
    if (sel && u && u.side === 'enemy') {
      if (R.targets(st, sel).indexOf(u) >= 0) { R.attack(st, sel, u); afterPlayerAction(); return; }
      ui.selected = null;
      ui.inspected = (ui.inspected === u) ? null : u;
      SFX.play(ui.inspected ? 'select' : 'deselect');
      render(); return;
    }
    if (u && u.side === 'player') {
      ui.selected = (sel === u) ? null : u;
      ui.inspected = ui.selected;
      SFX.play(ui.selected ? 'select' : 'deselect');
      render(); return;
    }
    if (u && u.side === 'enemy') {
      ui.inspected = (ui.inspected === u) ? null : u;
      SFX.play(ui.inspected ? 'select' : 'deselect');
      render(); return;
    }
    if (sel && !u) {
      if (R.moveUnit(st, sel, c, r)) { afterPlayerAction(); return; }
      ui.selected = null; ui.inspected = null; SFX.play('deselect'); render();
      return;
    }
    if (!sel && !u && ui.inspected) {
      ui.inspected = null; SFX.play('deselect'); render();
    }
  }
  function afterPlayerAction() {
    var sel = ui.selected;
    // 這隻兵倒下，或打完又無法再動一次，就放開選取
    if (sel && (sel.hp <= 0 || (sel.attacked && !R.canExtra(ui.state, sel, shells())))) {
      ui.selected = null;
      ui.inspected = null;
    }
    render();
    var d = playEvents();
    finishIfOver();
    lockFor(d);
  }
  // 動畫播完以前不給點，免得畫面跟規則對不上
  function lockFor(ms) {
    if (ms <= 0) return;
    ui.busy = true; ui.el.endTurn.disabled = true;
    setTimeout(function () { ui.busy = false; render(); }, ms);
  }
  function onExtra() {
    var sel = ui.selected;
    if (ui.busy || !sel || !R.canExtra(ui.state, sel, shells())) return;
    if (!payShells(R.CONFIG.EXTRA_ACTION_PRICE, 'chessExtra')) return;
    R.useExtra(ui.state, sel);
    save(); render();
    playEvents();
  }
  function onEndTurn() {
    var st = ui.state;
    if (ui.busy || st.winner || st.phase !== 'player') return;
    ui.selected = null; ui.inspected = null; ui.busy = true;
    SFX.play('drum');
    R.endPlayerTurn(st);
    if (finishIfOver()) { ui.busy = false; render(); playEvents(); return; }
    st.log.push('— 敵方行動 —');
    render();
    var healDelay = playEvents();
    var step = function () {
      var en = !st.winner && R.nextEnemy(st);
      if (en) {
        R.stepEnemy(st, en);
        render();
        var d = playEvents();
        setTimeout(step, d + ENEMY_GAP_MS);
        return;
      }
      if (!st.winner) {
        R.endEnemyTurn(st);
        if (!st.winner) st.log.push('第 ' + st.turn + ' 回合：輪到你。');
      }
      ui.busy = false;
      finishIfOver();
      render();
      playEvents();
    };
    setTimeout(step, Math.max(500, healDelay + 180));
  }
  function pickLoot() {
    var loot = ui.save.loot || {};
    var unowned = LOOT_POOL.filter(function (item) { return !(loot[item.id] > 0); });
    var pool = unowned.length ? unowned : LOOT_POOL;
    return pool[Math.floor(Math.random() * pool.length)];
  }
  var recorded = null;
  function finishIfOver() {
    var st = ui.state;
    if (!st.winner || recorded === st) return !!st.winner;
    recorded = st;
    var mine = ui.save.devs[ui.save.dev];
    mine.b += 1;
    if (st.winner === 'player') {
      mine.w += 1;
      mine.l += 1;
      var picked = pickLoot();
      mine.loot[picked.id] = (mine.loot[picked.id] || 0) + 1;
      derive(ui.save);
      ui.lastLoot = picked;
      ui.lastLootNew = ui.save.loot[picked.id] === 1;
      st.log.push('🏆 從敵方寨起出戰利品：' + picked.icon + ' ' + picked.name);
      renderLoot();
    }
    derive(ui.save);
    save();
    var wait = Math.max(0, ui.animUntil - Date.now()) + 150;
    SFX.play(st.winner === 'player' ? 'win' : 'lose', wait);
    setTimeout(renderResult, wait);
    return true;
  }
  function onFakeListen() {
    ui.save.shells += 1;
    save(); SFX.play('shell'); render();
    popShells();
  }
  function onBuy(type) {
    if (ui.save.upgrades[type] || !payShells(R.CONFIG.UPGRADE_PRICE, 'chessGear')) return;
    ui.save.upgrades[type] = true;
    save(); SFX.play('buy'); render();
  }
  function onReset() {
    if (!confirm(wallet ? '清掉戰棋紀錄（裝備、佔到的地、戰利品）重新來過？貝殼倉不受影響。' :
      '清掉試玩紀錄（貝殼、裝備、佔到的地、戰利品）重新來過？')) return;
    var muted = !!ui.save.muted;
    ui.save = normalizeSave({ shells: wallet ? ui.save.shells : 3, muted: muted });
    save(); newGame();
  }
  function onMute() {
    ui.save.muted = !ui.save.muted;
    SFX.setMuted(ui.save.muted);
    save(); renderTop();
    if (!ui.save.muted) SFX.play('select');
  }
  function popShells() {
    var s = ui.el.shells;
    if (!s.animate || REDUCED) return;
    s.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
  }

  // ---- 畫面 ----
  function render() {
    var st = ui.state, e = ui.el;
    renderTop();
    e.status.textContent = st.winner ? (st.winner === 'player' ? '贏了！' : '輸了……') :
      (st.phase === 'player' ? '第 ' + st.turn + ' 回合・輪到你' : '第 ' + st.turn + ' 回合・敵方行動中…');
    e.endTurn.disabled = !!(ui.busy || st.winner || st.phase !== 'player');
    renderBoard();
    renderInfo();
    renderShop();
    renderLoot();
    renderLog();
    renderResult();
  }
  function renderTop() {
    ui.el.shells.textContent = '🐚 ' + shells();
    ui.el.lands.textContent = '🏞️ 佔到 ' + ui.save.lands + ' 塊地';
    ui.el.mute.textContent = ui.save.muted ? '🔇' : '🔊';
    ui.el.mute.setAttribute('aria-label', ui.save.muted ? '打開音效' : '關掉音效');
  }

  // 一格地塊：前面兩片牆＋頂面＋紋路
  function drawTile(c, r, code, overlay) {
    var g0 = ground(c, r), e = ELEV[code], land = LAND[code];
    var top = hexPts(g0.x, g0.y - e), bot = hexPts(g0.x, g0.y);
    var g = svg('g', { 'class': 'hex', 'data-c': c, 'data-r': r });
    // 右前牆（頂點 1→2）、左前牆（2→3）
    g.appendChild(svg('polygon', { points: ptsStr([top[1], top[2], bot[2], bot[1]]), fill: land.wallR }));
    g.appendChild(svg('polygon', { points: ptsStr([top[2], top[3], bot[3], bot[2]]), fill: land.wallL }));
    // 牆上一條土層紋
    if (code !== 'w' && e > 8) {
      var mid = function (p, q) { return [p[0], p[1] + (q[1] - p[1]) * 0.55]; };
      g.appendChild(svg('polyline', { points: ptsStr([mid(top[1], bot[1]), mid(top[2], bot[2]), mid(top[3], bot[3])]),
        fill: 'none', stroke: 'rgba(0,0,0,.18)', 'stroke-width': 1 }));
    }
    g.appendChild(svg('polygon', { 'class': 'top', points: ptsStr(top), fill: 'url(#nc-top-' + (code === 'E' ? 'P' : code) + ')',
      stroke: 'rgba(40,30,10,.28)', 'stroke-width': 1 }));
    // 頂面亮邊（左上兩條邊）
    g.appendChild(svg('polyline', { points: ptsStr([top[3], top[4], top[5], top[0]]), fill: 'none',
      stroke: 'rgba(255,255,255,.35)', 'stroke-width': 1.2 }));

    var cx = g0.x, cy = g0.y - e, i, a, d;
    if (code === '.') {
      // 草叢，偶爾一朵小花
      for (i = 0; i < 6; i++) {
        a = hash(c, r, i) * Math.PI * 2; d = 4 + hash(c, r, i + 9) * HEX * 0.62;
        var tx = cx + Math.cos(a) * d, ty = cy + Math.sin(a) * d * TILT;
        g.appendChild(svg('path', { d: 'M' + (tx - 2).toFixed(1) + ' ' + ty.toFixed(1) + 'l1 -3.5M' + tx.toFixed(1) + ' ' + ty.toFixed(1) +
          'l0 -4.5M' + (tx + 2).toFixed(1) + ' ' + ty.toFixed(1) + 'l-1 -3.5', stroke: '#7d9844', 'stroke-width': 1.1, 'stroke-linecap': 'round', fill: 'none' }));
      }
      if (hash(c, r, 42) > 0.55) {
        a = hash(c, r, 43) * Math.PI * 2; d = 8 + hash(c, r, 44) * HEX * 0.5;
        g.appendChild(svg('circle', { cx: (cx + Math.cos(a) * d).toFixed(1), cy: (cy + Math.sin(a) * d * TILT).toFixed(1), r: 1.6,
          fill: hash(c, r, 45) > 0.5 ? '#f6d860' : '#f4f1ea' }));
      }
    } else if (code === 'f') {
      // 林下落葉的深色斑
      for (i = 0; i < 3; i++) {
        a = hash(c, r, i) * Math.PI * 2; d = hash(c, r, i + 5) * HEX * 0.5;
        g.appendChild(svg('ellipse', { cx: (cx + Math.cos(a) * d).toFixed(1), cy: (cy + Math.sin(a) * d * TILT).toFixed(1),
          rx: 6, ry: 2.5, fill: 'rgba(40,70,30,.25)' }));
      }
    } else if (code === 'w') {
      // 水波：三條會左右晃的白線
      for (i = 0; i < 3; i++) {
        var wy = cy - 6 + i * 6, wx = cx - 13 + (i % 2) * 6;
        g.appendChild(svg('path', { 'class': 'wave', style: 'animation-delay:' + (-i * 0.9).toFixed(1) + 's',
          d: 'M' + wx.toFixed(1) + ' ' + wy.toFixed(1) + 'q3 -2.5 6 0t6 0t6 0', fill: 'none', stroke: 'rgba(255,255,255,.65)',
          'stroke-width': 1.3, 'stroke-linecap': 'round' }));
      }
    } else {
      // 寨：石板地
      for (i = -1; i <= 1; i++) {
        g.appendChild(svg('line', { x1: cx - 22, y1: (cy + i * 7).toFixed(1), x2: cx + 22, y2: (cy + i * 7).toFixed(1),
          stroke: 'rgba(90,70,40,.22)', 'stroke-width': 0.8 }));
      }
    }
    if (overlay) g.appendChild(svg('polygon', { 'class': overlay.cls, points: ptsStr(top), fill: overlay.fill, stroke: overlay.stroke, 'stroke-width': 1.6 }));
    (function (cc, rr) { g.addEventListener('click', function () { onHex(cc, rr); }); })(c, r);
    return g;
  }

  // 松樹：左暗右亮兩半，看起來有立體感
  function drawPine(x, y, s) {
    var g = svg('g', { 'class': 'prop' });
    g.appendChild(svg('ellipse', { cx: x + 3 * s, cy: y + 0.5, rx: 8 * s, ry: 2.6 * s, fill: 'rgba(0,0,0,.25)' }));
    g.appendChild(svg('rect', { x: x - 1.3 * s, y: y - 4 * s, width: 2.6 * s, height: 4.5 * s, fill: '#6b4a2b' }));
    [[0, 8, 9], [6, 6.5, 8], [11.5, 4.5, 7]].forEach(function (L) {
      var by = y - 3 * s - L[0] * s, hw = L[1] * s, h = L[2] * s;
      g.appendChild(svg('polygon', { points: ptsStr([[x - hw, by], [x, by - h], [x, by]]), fill: '#2f6638' }));
      g.appendChild(svg('polygon', { points: ptsStr([[x, by - h], [x + hw, by], [x, by]]), fill: '#4f9150' }));
    });
    return g;
  }

  // 寨：擬真微縮木寨立體圖＋標字
  function drawFort(c, r, side) {
    var t = topOf(c, r), x = t.x, y = t.y, g = svg('g', { 'class': 'prop' });
    var fw = 64, fh = 59.2;
    g.appendChild(svg('ellipse', { cx: x + 1, cy: y - 3, rx: 26, ry: 9, fill: 'rgba(0,0,0,.22)' }));
    g.appendChild(svg('image', {
      href: 'assets/nation-chess/fort-' + side + '.webp?v=' + SPRITE_VER,
      x: (x - fw / 2).toFixed(1), y: (y - fh + 11).toFixed(1),
      width: fw, height: fh.toFixed(1), preserveAspectRatio: 'xMidYMax meet'
    }));
    g.appendChild(svg('text', { x: x, y: y + HEX * TILT * 0.78, 'font-size': 8.5, 'text-anchor': 'middle', 'font-weight': 'bold',
      fill: '#fff', stroke: TEAM[side].dark, 'stroke-width': 2.2, 'paint-order': 'stroke' }, side === 'player' ? '我方寨' : '敵方寨'));
    return g;
  }

  // 兵：影子＋陣營底環＋選取／目標光環＋擬真立體兵棋微縮模型＋血條（含陣營徽記）。座標以底座中心為 (0,0)
  function drawUnitShape(u, opt) {
    opt = opt || {};
    var key = u.side + '-' + u.type;
    var box = UNIT_BOX[key] || { w: 46, h: 54 };
    var isPlayer = u.side === 'player';
    var teamRing = isPlayer ? '#3b82f6' : '#ef4444';
    var teamGlow = isPlayer ? 'rgba(59,130,246,.24)' : 'rgba(239,68,68,.26)';
    var g = svg('g', { 'class': 'unit' + (opt.cls ? ' ' + opt.cls : '') });
    var anim = svg('g', { 'class': 'anim' });
    g.appendChild(anim);
    anim.appendChild(svg('ellipse', { cx: 2, cy: 1.5, rx: 16.5, ry: 5.8, fill: 'rgba(0,0,0,.32)' }));
    anim.appendChild(svg('ellipse', { 'class': 'team-ring', cx: 0, cy: 0, rx: 16.5, ry: 6, fill: teamGlow, stroke: teamRing, 'stroke-width': 2.2 }));
    if (opt.ring) anim.appendChild(svg('ellipse', { 'class': opt.ring.cls, cx: 0, cy: -0.5, rx: 21.5, ry: 8, fill: 'none',
      stroke: opt.ring.color, 'stroke-width': 3, 'stroke-dasharray': opt.ring.dash || null }));
    var lift = svg('g', { 'class': 'lift' });
    var bob = svg('g', { 'class': 'bob' });
    lift.appendChild(bob); anim.appendChild(lift);
    bob.appendChild(svg('image', {
      href: 'assets/nation-chess/unit-' + key + '.webp?v=' + SPRITE_VER,
      x: (-box.w / 2).toFixed(1), y: (-box.h + 4).toFixed(1),
      width: box.w.toFixed(1), height: box.h.toFixed(1), preserveAspectRatio: 'xMidYMax meet'
    }));
    // 血條＋左側陣營圓點
    var hp = opt.hp === undefined ? u.hp : opt.hp;
    var bw = 28, frac = Math.max(0, hp / u.maxHp), hpY = -box.h - 3;
    bob.appendChild(svg('rect', { x: -bw / 2 - 1, y: hpY, width: bw + 2, height: 6, rx: 3, fill: 'rgba(0,0,0,.62)', stroke: 'rgba(255,255,255,.78)', 'stroke-width': .7 }));
    var fill = svg('rect', { x: -bw / 2, y: hpY + 1, width: (bw * frac).toFixed(1), height: 4, rx: 2, fill: hpColor(frac) });
    bob.appendChild(fill);
    bob.appendChild(svg('circle', { 'class': 'team-badge', cx: -bw / 2 - 3.5, cy: hpY + 3, r: 3.3, fill: teamRing, stroke: '#fff', 'stroke-width': 0.9 }));
    return { g: g, anim: anim, bob: bob, hpFill: fill, hpW: bw, unit: u };
  }
  function hpColor(frac) { return frac > 0.5 ? '#5ccb5f' : frac > 0.25 ? '#f0a020' : '#e0352b'; }
  function setHp(ref, hp) {
    var frac = Math.max(0, hp / ref.unit.maxHp);
    ref.hpFill.setAttribute('width', (ref.hpW * frac).toFixed(1));
    ref.hpFill.setAttribute('fill', hpColor(frac));
  }
  function place(g, p) { g.setAttribute('transform', 'translate(' + p.x.toFixed(1) + ',' + p.y.toFixed(1) + ')'); }

  function renderBoard() {
    var st = ui.state, sel = ui.selected, insp = ui.inspected, L = ui.el.layers;
    clear(L.tiles); clear(L.props);
    ui.unitEls = {};
    var moves = sel ? R.reachable(st, sel) : [];
    var tg = sel ? R.targets(st, sel) : [];
    var isMove = function (c, r) { return moves.some(function (p) { return p.c === c && p.r === r; }); };

    var props = [];   // 樹、寨、兵：照 y 排，後面的先畫
    for (var r = 0; r < R.rows(st); r++) for (var c = 0; c < R.cols(st); c++) {
      var code = R.terrainCode(c, r, st), overlay = null;
      if (isMove(c, r)) overlay = { cls: 'reach', fill: 'rgba(80,160,255,.42)', stroke: '#2f6fbf' };
      else if (sel && sel.c === c && sel.r === r) overlay = { cls: 'here', fill: 'rgba(255,214,70,.35)', stroke: '#e0b020' };
      L.tiles.appendChild(drawTile(c, r, code, overlay));
      var t = topOf(c, r);
      if (code === 'f') {
        [[-17, -1, 1], [16, -3, 0.9], [-5, -11, 1.1], [9, -12, 0.85]].forEach(function (o, i) {
          var jx = (hash(c, r, 20 + i) - 0.5) * 4;
          props.push({ y: t.y + o[1], node: drawPine(t.x + o[0] + jx, t.y + o[1], o[2]) });
        });
      }
      if (code === 'P' || code === 'E') props.push({ y: t.y - 9, node: drawFort(c, r, code === 'P' ? 'player' : 'enemy') });
    }

    st.units.forEach(function (u) {
      if (u.hp <= 0) return;
      var p = topOf(u.c, u.r);
      var mine = u.side === 'player' && st.phase === 'player' && !st.winner;
      var cls = [];
      if (mine && !u.attacked) cls.push('ready');
      if (mine && u.attacked) cls.push('done');
      if (u === sel) cls.push('sel');
      var ring = null;
      if (u === sel) ring = { cls: 'selring', color: '#ffd23f' };
      else if (tg.indexOf(u) >= 0) ring = { cls: 'tgring', color: '#e0352b', dash: '5 3' };
      else if (u === insp) ring = { cls: 'selring', color: '#38bdf8' };
      var ref = drawUnitShape(u, { cls: cls.join(' '), ring: ring });
      ref.g.setAttribute('data-c', u.c); ref.g.setAttribute('data-r', u.r);
      if (tg.indexOf(u) >= 0) {
        var pv = R.preview(st, sel, u);
        ref.bob.appendChild(svg('text', { x: 0, y: -62, 'font-size': 12.5, 'font-weight': 'bold', 'text-anchor': 'middle', fill: '#c0201b',
          stroke: '#fff', 'stroke-width': 3, 'paint-order': 'stroke' }, '−' + pv.dealt + (pv.kills ? ' 打倒' : '')));
      }
      place(ref.g, p);
      (function (uu) { ref.g.addEventListener('click', function () { onHex(uu.c, uu.r); }); })(u);
      ui.unitEls[u.id] = ref;
      props.push({ y: p.y + 0.1, node: ref.g });
    });
    props.sort(function (a, b) { return a.y - b.y; });
    props.forEach(function (p) { L.props.appendChild(p.node); });
  }

  // ---- 動畫與音效：讀規則丟出來的 events，排成一條時間線 ----
  function unitById(id) { return ui.state.units.filter(function (u) { return u.id === id; })[0]; }
  // 活著的兵用畫好的那隻；已經倒下的，在特效層補一隻「鬼影」來演完
  function refOf(id, hp) {
    if (ui.unitEls[id]) return ui.unitEls[id];
    if (ui.ghosts[id]) return ui.ghosts[id];
    var u = unitById(id);
    var ref = drawUnitShape(u, { hp: hp });
    place(ref.g, topOf(u.c, u.r));
    ref.g.style.pointerEvents = 'none';
    ui.el.layers.fx.appendChild(ref.g);
    ui.ghosts[id] = ref;
    return ref;
  }
  // fill 預設 none：出手、抖動這些頭尾都在原位，不用先佔住；走路要 backwards（等待時先站在起點）
  function anim(node, frames, ms, delay, easing, fill) {
    if (!node.animate) return;
    node.animate(frames, { duration: Math.max(1, ms), delay: delay || 0, easing: easing || 'ease-out', fill: fill || 'none' });
  }
  function later(ms, fn) { setTimeout(fn, ms); }
  function tr(x, y) { return 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; }

  function floatText(p, text, color, delay) {
    later(delay, function () {
      var t = svg('text', { x: p.x, y: p.y - 58, 'font-size': 15, 'font-weight': 'bold', 'text-anchor': 'middle', fill: color,
        stroke: '#fff', 'stroke-width': 3.2, 'paint-order': 'stroke' }, text);
      ui.el.layers.fx.appendChild(t);
      anim(t, [{ transform: tr(0, 0), opacity: 1 }, { transform: tr(0, -10), opacity: 1, offset: 0.4 }, { transform: tr(0, -26), opacity: 0 }], 900 * SPEED + 300, 0, 'ease-out');
      later(900 * SPEED + 320, function () { if (t.parentNode) t.parentNode.removeChild(t); });
    });
  }
  function puff(p, delay, color) {
    later(delay, function () {
      for (var i = 0; i < 5; i++) {
        var a = Math.PI * 2 * i / 5 + Math.random();
        var cEl = svg('circle', { cx: p.x, cy: p.y - 8, r: 4 + Math.random() * 3, fill: color || 'rgba(230,220,200,.85)' });
        ui.el.layers.fx.appendChild(cEl);
        anim(cEl, [{ transform: tr(0, 0), opacity: .9 }, { transform: tr(Math.cos(a) * 16, Math.sin(a) * 7 - 10), opacity: 0 }], 600 * SPEED + 100);
        (function (n) { later(600 * SPEED + 120, function () { if (n.parentNode) n.parentNode.removeChild(n); }); })(cEl);
      }
    });
  }
  function arrowShot(from, to, delay, ms) {
    later(delay, function () {
      var outer = svg('g'), ang = Math.atan2(to.y - from.y, to.x - from.x) * 180 / Math.PI;
      var inner = svg('g', { transform: 'rotate(' + ang.toFixed(1) + ')' });
      inner.appendChild(svg('line', { x1: -9, y1: 0, x2: 7, y2: 0, stroke: '#5a3b1e', 'stroke-width': 1.6 }));
      inner.appendChild(svg('polygon', { points: '7,-2.6 12,0 7,2.6', fill: '#7a7a7a' }));
      inner.appendChild(svg('path', { d: 'M-9 0l-3 -2.5M-9 0l-3 2.5', stroke: '#e8e1d0', 'stroke-width': 1.3 }));
      outer.appendChild(inner);
      ui.el.layers.fx.appendChild(outer);
      var sx = from.x, sy = from.y - 26, ex = to.x, ey = to.y - 24;
      var arc = -Math.min(30, Math.hypot(ex - sx, ey - sy) * 0.25);
      if (!outer.animate) { outer.parentNode.removeChild(outer); return; }
      outer.animate([{ transform: tr(sx, sy) }, { transform: tr((sx + ex) / 2, (sy + ey) / 2 + arc) }, { transform: tr(ex, ey) }],
        { duration: ms, easing: 'linear', fill: 'forwards' });
      later(ms + 10, function () { if (outer.parentNode) outer.parentNode.removeChild(outer); });
    });
  }

  // 一次出手（主攻或反擊）：回傳打中的時間點
  function strike(attId, defId, t0, dmg, defHpAfter) {
    var a = unitById(attId), d = unitById(defId);
    var A = refOf(attId), D = refOf(defId);
    var pa = topOf(a.c, a.r), pd = topOf(d.c, d.r), dx = pd.x - pa.x, dy = pd.y - pa.y;
    var hitAt;
    if (a.type === 'archer') {
      var fly = 330 * SPEED + 60;
      SFX.play('bow', t0);
      anim(A.anim, [{ transform: tr(0, 0) }, { transform: tr(-dx * 0.05, -dy * 0.05 - 2) }, { transform: tr(0, 0) }], 220 * SPEED + 40, t0);
      arrowShot(pa, pd, t0 + 60, fly);
      hitAt = t0 + 60 + fly;
      SFX.play('thunk', hitAt);
    } else {
      SFX.play(a.type === 'chariot' ? 'hoof' : 'swing', t0);
      var lunge = 380 * SPEED + 60;
      anim(A.anim, [{ transform: tr(0, 0) }, { transform: tr(dx * 0.55, dy * 0.55 - 4), offset: 0.45 }, { transform: tr(0, 0) }], lunge, t0, 'ease-in-out');
      hitAt = t0 + lunge * 0.45;
      SFX.play('clang', hitAt);
    }
    // 中招：抖一下、閃一下、跳傷害數字、血條掉下去
    anim(D.anim, [{ transform: tr(0, 0) }, { transform: tr(4, 0) }, { transform: tr(-4, 0) }, { transform: tr(3, 0) }, { transform: tr(0, 0) }], 260 * SPEED + 40, hitAt, 'linear');
    anim(D.bob, [{ opacity: 1 }, { opacity: .25 }, { opacity: 1 }], 220 * SPEED + 40, hitAt, 'linear');
    floatText(pd, '−' + dmg, '#d0241c', hitAt);
    later(hitAt, function () { setHp(D, defHpAfter); });
    if (defHpAfter <= 0) die(defId, hitAt + 60);
    return hitAt;
  }
  function die(id, t) {
    var ref = refOf(id, 0), u = unitById(id);
    SFX.play('fall', t);
    puff(topOf(u.c, u.r), t + 120);
    if (ref.g.animate) ref.g.animate([{ opacity: 1 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], { duration: 700 * SPEED + 150, delay: t, fill: 'forwards' });
    anim(ref.bob, [{ transform: 'translateY(0) skewX(0deg)' }, { transform: 'translateY(6px) skewX(-18deg)' }], 600 * SPEED + 100, t, 'ease-in', 'forwards');
    later(t + 700 * SPEED + 200, function () {
      if (ui.ghosts[id] === ref) { if (ref.g.parentNode) ref.g.parentNode.removeChild(ref.g); delete ui.ghosts[id]; }
    });
  }

  // 回傳這批動畫要多久（毫秒）
  function playEvents() {
    var st = ui.state, evs = st.events.splice(0), t = 0;
    var firstHp = {};
    // 血條先回到出手前，打中才掉
    evs.forEach(function (ev) {
      if (ev.type !== 'attack') return;
      if (firstHp[ev.a] === undefined) firstHp[ev.a] = ev.aHp;
      if (firstHp[ev.d] === undefined) firstHp[ev.d] = ev.dHp;
    });
    Object.keys(firstHp).forEach(function (id) { setHp(refOf(+id, firstHp[id]), firstHp[id]); });

    evs.forEach(function (ev) {
      if (ev.type === 'move') {
        var u = unitById(ev.id), ref = refOf(ev.id), end = topOf(u.c, u.r);
        var pts = [ev.from].concat(ev.path).map(function (h) { return topOf(h.c, h.r); });
        var n = pts.length - 1, frames = [];
        pts.forEach(function (p, i) {
          if (i > 0) {
            var q = pts[i - 1];
            frames.push({ transform: tr((p.x + q.x) / 2 - end.x, (p.y + q.y) / 2 - end.y - 9), offset: (i - 0.5) / n });
          }
          frames.push({ transform: tr(p.x - end.x, p.y - end.y), offset: i / n });
          if (i > 0) SFX.play(u.type === 'chariot' ? 'hoof' : 'step', t + STEP_MS * i);
        });
        anim(ref.anim, frames, STEP_MS * n, t, 'linear', 'backwards');
        t += STEP_MS * n + 60;
      } else if (ev.type === 'attack') {
        var hit = strike(ev.a, ev.d, t, ev.dealt, ev.dLeft);
        t = hit + 120;
        if (ev.back) {
          var hit2 = strike(ev.d, ev.a, t + 180 * SPEED, ev.back, ev.aLeft);
          t = hit2 + 120;
        }
        t += 350 * SPEED;
      } else if (ev.type === 'extra') {
        var ux = unitById(ev.id), px = topOf(ux.c, ux.r), rx = refOf(ev.id);
        SFX.play('extra', t);
        floatText(px, '✨ 再動一次', '#2f6fbf', t);
        var ring = svg('ellipse', { cx: px.x, cy: px.y - 2, rx: 18, ry: 7, fill: 'none', stroke: '#ffd23f', 'stroke-width': 3 });
        ui.el.layers.fx.appendChild(ring);
        if (ring.animate) ring.animate([{ opacity: 1, strokeWidth: 3 }, { opacity: 0, strokeWidth: 0.5 }], { duration: 700, delay: t, fill: 'forwards' });
        later(t + 720, function () { if (ring.parentNode) ring.parentNode.removeChild(ring); });
        anim(rx.bob, [{ transform: 'translateY(0)' }, { transform: 'translateY(-10px)' }, { transform: 'translateY(0)' }], 420 * SPEED + 80, t, 'ease-out');
        t += 300;
      } else if (ev.type === 'heal') {
        var uh = unitById(ev.id), ph = topOf(uh.c, uh.r), rh = refOf(ev.id);
        floatText(ph, '+' + ev.amount + ' ❤️', '#2e9e44', t);
        later(t, function () { setHp(rh, ev.hp); });
        t += 240 * SPEED;
      } else if (ev.type === 'siege') {
        SFX.play('alarm', t);
        t += 200;
      }
    });
    if (t > 0) ui.animUntil = Math.max(ui.animUntil, Date.now() + t);
    return t;
  }

  function renderInfo() {
    var st = ui.state, sel = ui.selected, u = sel || ui.inspected, box = ui.el.info;
    box.textContent = '';
    if (!u) {
      if (st.phase === 'player' && !st.winner) box.appendChild(el('div', { 'class': 'hint' },
        '點任何兵（藍／紅）可看能力；點藍色的兵 → 藍色格子是走得到的地方，紅色虛線圈是打得到的敵人（上面的數字是會造成的傷害）。'));
      return;
    }
    var t = R.TYPES[u.type], up = R.UPGRADES[u.type], beats = R.TYPES[t.beats].name;
    var sideTag = u.side === 'player' ? '🔵 我方' : '🔴 敵方';
    var hpNote = (u.upgraded && up.stat === 'hp') ? '（' + t.hp + '+' + up.gain + ' ' + up.name + '）' : '';
    box.appendChild(el('div', { 'class': 'unit-title' }, sideTag + ' ' + t.icon + ' ' + t.name + '　❤️ ' + u.hp + '/' + u.maxHp + hpNote));

    var atkStr = '攻擊 ' + u.atk + ((u.upgraded && up.stat === 'atk') ? '（' + t.atk + '+' + up.gain + ' ' + up.name + '）' : '');
    var moveStr = '移動 ' + u.move + ((u.upgraded && up.stat === 'move') ? '（' + t.move + '+' + up.gain + ' ' + up.name + '）' : '');
    box.appendChild(el('div', { 'class': 'unit-stats' },
      atkStr + '・' + moveStr + '・射程 ' + u.range + '・剋' + beats));

    var tile = R.terrainAt(u.c, u.r, st), code = R.terrainCode(u.c, u.r, st);
    var defVal = R.tileDefense(u.side, u.c, u.r, st);
    var isHome = (code === 'P' && u.side === 'player') || (code === 'E' && u.side === 'enemy');
    var tNotes = [];
    if (defVal > 0) tNotes.push('受傷 −' + defVal);
    if (isHome) tNotes.push('回合開始回血 +' + R.CONFIG.FORT_HEAL);
    box.appendChild(el('div', { 'class': 'unit-terrain' },
      '📍 所在：' + tile.name + '（' + (tNotes.length ? tNotes.join('・') : '無地形加減') + '）'));

    if (u.side === 'player' && !st.winner && st.phase === 'player' && u === sel) {
      var state = u.attacked ? '這回合已經打過了' : u.moved ? '走過了，還可以打' : '還可以走、也可以打';
      box.appendChild(el('div', { 'class': 'unit-state' }, state));
      var left = R.CONFIG.EXTRA_ACTIONS_PER_TURN - st.extraUsed;
      var btn = el('button', { 'class': 'extra', onclick: onExtra },
        '🐚 再動一次（' + R.CONFIG.EXTRA_ACTION_PRICE + ' 🐚，這回合還剩 ' + Math.max(0, left) + ' 次）');
      btn.disabled = !R.canExtra(st, u, shells());
      box.appendChild(btn);
    } else if (u.side === 'enemy' && !st.winner && st.phase === 'player') {
      box.appendChild(el('div', { 'class': 'unit-state' }, '敵方單位（在射程內時可直接點擊攻擊）'));
    }
  }

  function renderShop() {
    var box = ui.el.shop;
    box.textContent = '';
    Object.keys(R.UPGRADES).forEach(function (type) {
      var up = R.UPGRADES[type], owned = !!ui.save.upgrades[type];
      var b = el('button', { onclick: function () { onBuy(type); } },
        (owned ? '✅ ' : '') + R.TYPES[type].icon + ' ' + up.name + '：' + up.desc + (owned ? '' : '（' + R.CONFIG.UPGRADE_PRICE + ' 🐚）'));
      b.disabled = owned || shells() < R.CONFIG.UPGRADE_PRICE;
      box.appendChild(b);
    });
  }

  function renderLoot() {
    var box = ui.el.loot;
    if (!box) return;
    box.textContent = '';
    var loot = ui.save.loot || {};
    var collected = LOOT_POOL.filter(function (item) { return (loot[item.id] || 0) > 0; });
    ui.el.lootCount.textContent = collected.length + '/' + LOOT_POOL.length + ' 種';
    if (!collected.length) {
      box.appendChild(el('div', { 'class': 'hint' }, '還沒起出戰利品，打贏一場就可以從敵方寨搜刮寶物！'));
      return;
    }
    var list = el('div', { 'class': 'loot-list' });
    collected.forEach(function (item) {
      var n = loot[item.id];
      list.appendChild(el('span', { 'class': 'loot-item' }, item.icon + ' ' + item.name + (n > 1 ? ' ×' + n : '')));
    });
    box.appendChild(list);
  }

  function renderLog() {
    var box = ui.el.log;
    box.textContent = '';
    ui.state.log.slice(-7).forEach(function (line) { box.appendChild(el('div', null, line)); });
  }

  function renderResult() {
    var st = ui.state, box = ui.el.result;
    box.textContent = '';
    // 動畫還在演就先不跳結果
    box.hidden = !st.winner || Date.now() < ui.animUntil;
    if (box.hidden) return;
    var win = st.winner === 'player';
    box.appendChild(el('div', { 'class': 'big' }, win ? '🎉 贏了！佔到一塊新土地' : '😣 輸了，再來一場'));
    if (win && ui.lastLoot) {
      var count = (ui.save.loot && ui.save.loot[ui.lastLoot.id]) || 1;
      box.appendChild(el('div', { 'class': 'loot-win' },
        '🏆 從敵方寨起出戰利品：' + ui.lastLoot.icon + ' ' + ui.lastLoot.name +
        (ui.lastLootNew ? '（新發現！）' : '（共 ' + count + ' 件）')));
    }
    box.appendChild(el('div', null, '打了 ' + st.turn + ' 回合，這場用了 ' + st.shellsSpent + ' 🐚。目前佔到 ' + ui.save.lands + ' 塊地，戰績 ' + ui.save.wins + ' 勝 / ' + ui.save.battles + ' 場。'));
    box.appendChild(el('button', { 'class': 'primary', onclick: newGame }, '再打一場'));
  }

  // 漸層、陰影這些共用的定義
  function buildDefs() {
    var defs = svg('defs');
    var lin = function (id, a, b, vertical) {
      var g = svg('linearGradient', vertical ? { id: id, x1: 0, y1: 0, x2: 0, y2: 1 } : { id: id, x1: 0, y1: 0, x2: 1, y2: 1 });
      g.appendChild(svg('stop', { offset: '0', 'stop-color': a }));
      g.appendChild(svg('stop', { offset: '1', 'stop-color': b }));
      defs.appendChild(g);
    };
    ['.', 'f', 'w', 'P'].forEach(function (k) { lin('nc-top-' + k, LAND[k].top[0], LAND[k].top[1]); });
    ['player', 'enemy'].forEach(function (s) {
      lin('nc-fig-' + s, TEAM[s].light, TEAM[s].main, true);
      lin('nc-base-' + s, TEAM[s].light, TEAM[s].main, false);
    });
    var f = svg('filter', { id: 'nc-shadow', x: '-10%', y: '-10%', width: '120%', height: '130%' });
    f.appendChild(svg('feDropShadow', { dx: 0, dy: 5, stdDeviation: 5, 'flood-color': '#3a2a10', 'flood-opacity': .28 }));
    defs.appendChild(f);
    return defs;
  }

  // ---- 掛上去 ----
  function mount(container, opts) {
    opts = opts || {};
    wallet = (opts.wallet && typeof opts.wallet.get === 'function' && typeof opts.wallet.spend === 'function') ? opts.wallet : null;
    var e = ui.el;
    container.textContent = '';
    SFX.setMuted(!!ui.save.muted);
    var top = el('div', { 'class': 'topbar' });
    e.shells = el('span', { 'class': 'shells' });
    e.lands = el('span', { 'class': 'lands' });
    e.mute = el('button', { 'class': 'mute', onclick: onMute });
    top.appendChild(e.shells); top.appendChild(e.lands);
    if (!wallet) top.appendChild(el('button', { 'class': 'fake', onclick: onFakeListen }, '+1 🐚（假裝聽完 10 個音檔）'));
    top.appendChild(e.mute);
    container.appendChild(top);

    e.status = el('div', { 'class': 'status' });
    container.appendChild(e.status);

    var w = 2 * PADX + W * (R.cols() + 0.5);
    var h = PADTOP + 2 * HEX * TILT + (R.rows() - 1) * ROWH + PADBOT;
    e.board = svg('svg', { viewBox: '0 0 ' + w.toFixed(1) + ' ' + h.toFixed(1), 'class': 'board', role: 'img', 'aria-label': '戰場地圖' });
    e.board.appendChild(buildDefs());
    e.layers = { tiles: svg('g', { filter: 'url(#nc-shadow)' }), props: svg('g'), fx: svg('g', { 'class': 'fx' }) };
    e.board.appendChild(e.layers.tiles); e.board.appendChild(e.layers.props); e.board.appendChild(e.layers.fx);
    container.appendChild(e.board);

    e.result = el('div', { 'class': 'result' });
    container.appendChild(e.result);

    e.info = el('div', { 'class': 'info' });
    container.appendChild(e.info);

    e.endTurn = el('button', { 'class': 'primary end-turn', onclick: onEndTurn }, '結束回合');
    container.appendChild(e.endTurn);

    e.log = el('div', { 'class': 'log' });
    container.appendChild(e.log);

    var shopWrap = el('div', { 'class': 'panel' });
    shopWrap.appendChild(el('h3', null, '裝備（買了以後，下一場開始生效）'));
    e.shop = el('div', { 'class': 'shop' });
    shopWrap.appendChild(e.shop);
    container.appendChild(shopWrap);

    var lootWrap = el('div', { 'class': 'panel' });
    var lootHead = el('h3', null, '🏆 戰利品架（');
    e.lootCount = el('span', null, '0/' + LOOT_POOL.length + ' 種');
    lootHead.appendChild(e.lootCount);
    lootHead.appendChild(document.createTextNode('）'));
    lootWrap.appendChild(lootHead);
    e.loot = el('div', null);
    lootWrap.appendChild(e.loot);
    container.appendChild(lootWrap);

    var help = el('details', { 'class': 'panel' });
    help.appendChild(el('summary', null, '怎麼玩'));
    [
      '每場開局會隨機產生戰場（曲折溪流＋2～3 個渡口＋樹林），保證雙方的兵都能通行。',
      '目標：打倒全部敵兵，或派兵衝進敵方寨（紅旗）、撐過敵方一回合就佔領。敵兵衝進我方寨（藍旗），你要在下一回合把它打倒。',
      '每回合每隻兵可以走一次、打一次（先走再打可以，打完就不能走）。點任何一隻兵都可以查看能力值（基本值＋裝備加值）與所在地形加成。',
      '相剋：🏹 弓手剋 🛡️ 戈盾兵，🛡️ 戈盾兵剋 🐎 戰車，🐎 戰車剋 🏹 弓手。剋對方傷害 +2，被剋 −1。',
      '被打的兵如果還活著、而且射程搆得到，會反擊一半傷害。弓手射程 2，從遠處射近戰兵不會被反擊。',
      '🌲 樹林：走進去算 2 步，戰車進不去，站在裡面受傷 −1。站在自家本寨防禦最高（受傷 −2），且回合開始回血 +1；衝進敵方寨防禦與樹林相同（受傷 −1）。溪只能從渡口過。',
      '🐚 再動一次：讓一隻走過或打過的兵重新可以走、可以打。每回合最多 1 次。',
      '右上角 🔊 可以關音效。iPhone 開靜音模式時不會有聲音。',
      (wallet && wallet.hint) || '試玩版的貝殼用按鈕假裝。正式版的貝殼只從客源翠主站的學習來（聽音檔、復習、學新詞）。',
    ].forEach(function (t) { help.appendChild(el('p', null, t)); });
    // 主頁个紀錄有雲端同步（只增不減），清毋掉，所以淨試玩頁有這個按鈕
    if (!wallet) help.appendChild(el('button', { 'class': 'link', onclick: onReset }, '清掉試玩紀錄'));
    container.appendChild(help);

    // 再掛一擺（主頁面板關忒又打開、切分頁）：仗還無打完就接等打，毋重開局
    if (ui.state && !ui.state.winner) {
      ui.unitEls = {}; ui.ghosts = {};
      render();
    } else {
      newGame();
    }
  }

  // 外頭貝殼數目變了（聽完音檔、Nation 聚落花了貝殼）：重畫貝殼摎買得起个按鈕
  function refresh() {
    if (!ui.state || !ui.el.shells || !ui.el.shells.isConnected) return;
    var before = ui.el.shells.textContent;
    renderTop(); renderInfo(); renderShop();
    if (ui.el.endTurn) ui.el.endTurn.disabled = !!(ui.busy || ui.state.winner || ui.state.phase !== 'player');
    if (ui.el.shells.textContent !== before) popShells();
  }

  // ---- 雲端同步（主頁 chess-guarden.js 呼叫）----
  // 換存檔位：主頁用 nationChess.v1，摎試玩頁（假貝殼）分開
  function useStore(key) {
    if (typeof key !== 'string' || !key || key === STORE_KEY) return;
    STORE_KEY = key;
    ui.save = loadSave();
  }
  function setOnSaved(fn) { onSaved = typeof fn === 'function' ? fn : null; }
  // 匯出：裝備摎各裝置个戰績；貝殼、靜音毋上雲端（貝殼在 Nation 帳本）。無紀錄抑係雲端版本較新就回 null
  function exportSync() {
    if (newerSeen) return null;
    var sv = ui.save, has = Object.keys(sv.upgrades).length > 0;
    var devs = {};
    Object.keys(sv.devs).forEach(function (d) {
      var r = sv.devs[d];
      if (r.b || r.w || r.l || Object.keys(r.loot).length) { devs[d] = JSON.parse(JSON.stringify(r)); has = true; }
    });
    if (!has) return null;
    return { v: SYNC_VER, gear: JSON.parse(JSON.stringify(sv.upgrades)), devs: devs };
  }
  // 合併雲端資料：裝備聯集；同一部裝置个數目取大。回傳 { pushNeeded }＝本機有雲端無个
  function mergeSync(d) {
    if (!isObj(d)) return { pushNeeded: false };
    if (Number(d.v) > SYNC_VER) { newerSeen = true; return { pushNeeded: false }; }
    var sv = ui.save, push = false;
    var gear = isObj(d.gear) ? d.gear : {};
    Object.keys(gear).forEach(function (k) { if (R.UPGRADES[k] && gear[k]) sv.upgrades[k] = true; });
    Object.keys(sv.upgrades).forEach(function (k) { if (!gear[k]) push = true; });
    var rd = isObj(d.devs) ? d.devs : {}, remote = {};
    Object.keys(rd).forEach(function (dev) { if (ID_RE.test(dev)) remote[dev] = cleanRec(rd[dev]); });
    Object.keys(remote).forEach(function (dev) {
      var r = remote[dev], m = sv.devs[dev];
      if (!m) { sv.devs[dev] = cleanRec(r); return; }
      m.b = Math.max(m.b, r.b); m.w = Math.max(m.w, r.w); m.l = Math.max(m.l, r.l);
      Object.keys(r.loot).forEach(function (k) { m.loot[k] = Math.max(m.loot[k] || 0, r.loot[k]); });
    });
    Object.keys(sv.devs).forEach(function (dev) {
      var m = sv.devs[dev], r = remote[dev] || cleanRec(null);
      if (m.b > r.b || m.w > r.w || m.l > r.l) push = true;
      Object.keys(m.loot).forEach(function (k) { if (m.loot[k] > (r.loot[k] || 0)) push = true; });
    });
    derive(sv);
    writeSave();
    if (ui.state && ui.el.shells && ui.el.shells.isConnected) { renderTop(); renderShop(); renderLoot(); }
    return { pushNeeded: push };
  }

  root.nationChess = { mount: mount, refresh: refresh, useStore: useStore, setOnSaved: setOnSaved, exportSync: exportSync, mergeSync: mergeSync };
})(typeof window !== 'undefined' ? window : this);
