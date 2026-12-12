// Nation 回合戰棋原型（feat/nation-chess-poc）：畫面。
// 規則全部在 chess-rules.js；這裡淨管畫圖、點擊、存檔（localStorage，原型毋接雲端同步）。
(function (root) {
  'use strict';
  var R = root.nationChessRules;
  var SVGNS = 'http://www.w3.org/2000/svg';
  var STORE_KEY = 'nationChessPoc.v1';
  var HEX = 30;                    // 六角格半徑（px，viewBox 單位）
  var W = Math.sqrt(3) * HEX;      // 格寬
  var ENEMY_STEP_MS = 650;         // 敵兵一隻一隻動，中間停一下

  var COLORS = {
    '.': '#e3d5a8', 'f': '#86ad6f', 'w': '#79b2dc', 'P': '#efc27a', 'E': '#e29a86',
    player: '#2f6fbf', enemy: '#b8432f',
  };

  // ---- 存檔：貝殼、裝備、佔到幾塊地、打幾場 ----
  function loadSave() {
    try {
      var s = JSON.parse(localStorage.getItem(STORE_KEY));
      if (s && typeof s.shells === 'number') return s;
    } catch (e) { /* 壞檔就重開 */ }
    return { shells: 3, upgrades: {}, lands: 0, battles: 0, wins: 0 };
  }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(ui.save)); } catch (e) { /* 私密模式存毋得 */ } }

  var ui = { save: loadSave(), state: null, selected: null, busy: false, el: {} };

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

  function center(c, r) {
    return { x: W * (c + 0.5 * (r & 1)) + W / 2, y: HEX + r * 1.5 * HEX };
  }
  function hexPoints(x, y) {
    var pts = [];
    for (var i = 0; i < 6; i++) {
      var a = Math.PI / 180 * (60 * i - 30);
      pts.push((x + HEX * Math.cos(a)).toFixed(1) + ',' + (y + HEX * Math.sin(a)).toFixed(1));
    }
    return pts.join(' ');
  }

  // ---- 開局 ----
  function newGame() {
    ui.state = R.newBattle(ui.save.upgrades);
    ui.selected = null; ui.busy = false;
    ui.state.log.push('第 1 回合：輪到你。點自己的兵（藍色）來走或打。');
    render();
  }

  // ---- 點擊 ----
  function onHex(c, r) {
    var st = ui.state;
    if (ui.busy || st.winner || st.phase !== 'player') return;
    var u = R.unitAt(st, c, r);
    var sel = ui.selected;
    if (sel && u && u.side === 'enemy') {
      if (R.targets(st, sel).indexOf(u) >= 0) { R.attack(st, sel, u); afterPlayerAction(); }
      return;
    }
    if (u && u.side === 'player') { ui.selected = (sel === u) ? null : u; render(); return; }
    if (sel && !u) {
      if (R.moveUnit(st, sel, c, r)) { afterPlayerAction(); return; }
      ui.selected = null; render();
    }
  }
  function afterPlayerAction() {
    var sel = ui.selected;
    // 這隻兵倒下，或打完又無法再動一次，就放開選取
    if (sel && (sel.hp <= 0 || (sel.attacked && !R.canExtra(ui.state, sel, ui.save.shells)))) ui.selected = null;
    finishIfOver();
    render();
  }
  function onExtra() {
    var sel = ui.selected;
    if (!sel || !R.canExtra(ui.state, sel, ui.save.shells)) return;
    ui.save.shells -= R.CONFIG.EXTRA_ACTION_PRICE;
    R.useExtra(ui.state, sel);
    save(); render();
  }
  function onEndTurn() {
    var st = ui.state;
    if (ui.busy || st.winner || st.phase !== 'player') return;
    ui.selected = null; ui.busy = true;
    R.endPlayerTurn(st);
    if (finishIfOver()) { render(); return; }
    st.log.push('— 敵方行動 —');
    render();
    var step = function () {
      var en = !st.winner && R.nextEnemy(st);
      if (en) { R.stepEnemy(st, en); render(); setTimeout(step, ENEMY_STEP_MS); return; }
      if (!st.winner) {
        R.endEnemyTurn(st);
        if (!st.winner) st.log.push('第 ' + st.turn + ' 回合：輪到你。');
      }
      ui.busy = false;
      finishIfOver();
      render();
    };
    setTimeout(step, ENEMY_STEP_MS);
  }
  var recorded = null;
  function finishIfOver() {
    var st = ui.state;
    if (!st.winner || recorded === st) return !!st.winner;
    recorded = st;
    ui.save.battles += 1;
    if (st.winner === 'player') { ui.save.wins += 1; ui.save.lands += 1; }
    save();
    return true;
  }
  function onFakeListen() {
    ui.save.shells += 1;
    save(); render();
  }
  function onBuy(type) {
    if (ui.save.upgrades[type] || ui.save.shells < R.CONFIG.UPGRADE_PRICE) return;
    ui.save.shells -= R.CONFIG.UPGRADE_PRICE;
    ui.save.upgrades[type] = true;
    save(); render();
  }
  function onReset() {
    if (!confirm('清掉試玩紀錄（貝殼、裝備、佔到的地）重新來過？')) return;
    ui.save = { shells: 3, upgrades: {}, lands: 0, battles: 0, wins: 0 };
    save(); newGame();
  }

  // ---- 畫面 ----
  function render() {
    var st = ui.state, e = ui.el;
    e.shells.textContent = '🐚 ' + ui.save.shells;
    e.lands.textContent = '🏞️ 佔到 ' + ui.save.lands + ' 塊地';
    e.status.textContent = st.winner ? (st.winner === 'player' ? '贏了！' : '輸了……') :
      (st.phase === 'player' ? '第 ' + st.turn + ' 回合・輪到你' : '第 ' + st.turn + ' 回合・敵方行動中…');
    e.endTurn.disabled = !!(ui.busy || st.winner || st.phase !== 'player');
    renderBoard();
    renderInfo();
    renderShop();
    renderLog();
    renderResult();
  }

  function renderBoard() {
    var st = ui.state, sel = ui.selected, board = ui.el.board;
    while (board.firstChild) board.removeChild(board.firstChild);
    var moves = sel ? R.reachable(st, sel) : [];
    var tg = sel ? R.targets(st, sel) : [];
    var isMove = function (c, r) { return moves.some(function (p) { return p.c === c && p.r === r; }); };

    for (var r = 0; r < R.rows(); r++) for (var c = 0; c < R.cols(); c++) {
      var p = center(c, r), code = R.terrainCode(c, r);
      var g = svg('g', { 'class': 'hex', 'data-c': c, 'data-r': r });
      g.appendChild(svg('polygon', { points: hexPoints(p.x, p.y), fill: COLORS[code], stroke: '#8a7a5a', 'stroke-width': 1 }));
      if (code === 'f') g.appendChild(svg('text', { x: p.x, y: p.y + 18, 'font-size': 11, 'text-anchor': 'middle', opacity: .6 }, '🌲'));
      if (code === 'w') g.appendChild(svg('text', { x: p.x, y: p.y + 5, 'font-size': 14, 'text-anchor': 'middle', opacity: .5 }, '〰'));
      if (code === 'P' || code === 'E') g.appendChild(svg('text', { x: p.x, y: p.y + 20, 'font-size': 10, 'text-anchor': 'middle', fill: '#5a3a1a' }, code === 'P' ? '我方寨' : '敵方寨'));
      if (isMove(c, r)) g.appendChild(svg('polygon', { points: hexPoints(p.x, p.y), fill: 'rgba(60,140,255,.38)', stroke: '#2f6fbf', 'stroke-width': 1.5 }));
      (function (cc, rr) { g.addEventListener('click', function () { onHex(cc, rr); }); })(c, r);
      board.appendChild(g);
    }

    st.units.forEach(function (u) {
      if (u.hp <= 0) return;
      var p = center(u.c, u.r);
      var done = u.side === 'player' && st.phase === 'player' && u.attacked;
      var g = svg('g', { 'class': 'unit', opacity: done ? .55 : 1 });
      if (u === sel) g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: 23, fill: 'none', stroke: '#ffd23f', 'stroke-width': 4 }));
      if (tg.indexOf(u) >= 0) g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: 23, fill: 'none', stroke: '#e0352b', 'stroke-width': 3, 'stroke-dasharray': '4 3' }));
      g.appendChild(svg('circle', { cx: p.x, cy: p.y, r: 18, fill: COLORS[u.side], stroke: '#fff', 'stroke-width': 2 }));
      g.appendChild(svg('text', { x: p.x, y: p.y + 6, 'font-size': 17, 'text-anchor': 'middle' }, R.TYPES[u.type].icon));
      // 血條
      var bw = 30, frac = u.hp / u.maxHp;
      g.appendChild(svg('rect', { x: p.x - bw / 2, y: p.y + 20, width: bw, height: 4, fill: '#333', rx: 1 }));
      g.appendChild(svg('rect', { x: p.x - bw / 2, y: p.y + 20, width: bw * frac, height: 4, fill: frac > .5 ? '#4caf50' : frac > .25 ? '#f0a020' : '#e0352b', rx: 1 }));
      if (tg.indexOf(u) >= 0) {
        var pv = R.preview(st, sel, u);
        g.appendChild(svg('text', { x: p.x, y: p.y - 24, 'font-size': 12, 'font-weight': 'bold', 'text-anchor': 'middle', fill: '#c0201b', stroke: '#fff', 'stroke-width': 3, 'paint-order': 'stroke' },
          '−' + pv.dealt + (pv.kills ? ' 打倒' : '')));
      }
      (function (uu) { g.addEventListener('click', function () { onHex(uu.c, uu.r); }); })(u);
      board.appendChild(g);
    });
  }

  function renderInfo() {
    var st = ui.state, sel = ui.selected, box = ui.el.info;
    box.textContent = '';
    if (!sel || st.winner || st.phase !== 'player') {
      if (st.phase === 'player' && !st.winner) box.appendChild(el('div', { 'class': 'hint' },
        '點藍色的兵 → 藍色格子是走得到的地方，紅色虛線圈是打得到的敵人（上面的數字是會造成的傷害）。'));
      return;
    }
    var t = R.TYPES[sel.type];
    var beats = R.TYPES[t.beats].name;
    box.appendChild(el('div', { 'class': 'unit-title' }, t.icon + ' ' + t.name + '　❤️ ' + sel.hp + '/' + sel.maxHp));
    box.appendChild(el('div', { 'class': 'unit-stats' },
      '攻擊 ' + sel.atk + '・移動 ' + sel.move + '・射程 ' + sel.range + '・剋' + beats));
    var state = sel.attacked ? '這回合已經打過了' : sel.moved ? '走過了，還可以打' : '還可以走、也可以打';
    box.appendChild(el('div', { 'class': 'unit-state' }, state));
    var left = R.CONFIG.EXTRA_ACTIONS_PER_TURN - st.extraUsed;
    var btn = el('button', { 'class': 'extra', onclick: onExtra },
      '🐚 再動一次（' + R.CONFIG.EXTRA_ACTION_PRICE + ' 🐚，這回合還剩 ' + Math.max(0, left) + ' 次）');
    btn.disabled = !R.canExtra(st, sel, ui.save.shells);
    box.appendChild(btn);
  }

  function renderShop() {
    var box = ui.el.shop;
    box.textContent = '';
    Object.keys(R.UPGRADES).forEach(function (type) {
      var up = R.UPGRADES[type], owned = !!ui.save.upgrades[type];
      var b = el('button', { onclick: function () { onBuy(type); } },
        (owned ? '✅ ' : '') + R.TYPES[type].icon + ' ' + up.name + '：' + up.desc + (owned ? '' : '（' + R.CONFIG.UPGRADE_PRICE + ' 🐚）'));
      b.disabled = owned || ui.save.shells < R.CONFIG.UPGRADE_PRICE;
      box.appendChild(b);
    });
  }

  function renderLog() {
    var box = ui.el.log;
    box.textContent = '';
    ui.state.log.slice(-7).forEach(function (line) { box.appendChild(el('div', null, line)); });
  }

  function renderResult() {
    var st = ui.state, box = ui.el.result;
    box.textContent = '';
    box.hidden = !st.winner;
    if (!st.winner) return;
    var win = st.winner === 'player';
    box.appendChild(el('div', { 'class': 'big' }, win ? '🎉 贏了！佔到一塊新土地' : '😣 輸了，再來一場'));
    box.appendChild(el('div', null, '打了 ' + st.turn + ' 回合，這場用了 ' + st.shellsSpent + ' 🐚。目前佔到 ' + ui.save.lands + ' 塊地，戰績 ' + ui.save.wins + ' 勝 / ' + ui.save.battles + ' 場。'));
    box.appendChild(el('button', { 'class': 'primary', onclick: newGame }, '再打一場'));
  }

  // ---- 掛上去 ----
  function mount(container) {
    var e = ui.el;
    container.textContent = '';
    var top = el('div', { 'class': 'topbar' });
    e.shells = el('span', { 'class': 'shells' });
    e.lands = el('span', { 'class': 'lands' });
    top.appendChild(e.shells); top.appendChild(e.lands);
    top.appendChild(el('button', { 'class': 'fake', onclick: onFakeListen }, '+1 🐚（假裝聽完 10 個音檔）'));
    container.appendChild(top);

    e.status = el('div', { 'class': 'status' });
    container.appendChild(e.status);

    var w = W * (R.cols() + 0.5), h = HEX * (1.5 * R.rows() + 0.5);
    e.board = svg('svg', { viewBox: '0 0 ' + w.toFixed(1) + ' ' + h.toFixed(1), 'class': 'board', role: 'img', 'aria-label': '戰場地圖' });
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

    var help = el('details', { 'class': 'panel' });
    help.appendChild(el('summary', null, '怎麼玩'));
    [
      '目標：打倒全部敵兵，或派兵衝進敵方寨、撐過敵方一回合就佔領。敵兵衝進我方寨，你要在下一回合把它打倒。',
      '每回合每隻兵可以走一次、打一次（先走再打可以，打完就不能走）。',
      '相剋：🏹 弓手剋 🛡️ 戈盾兵，🛡️ 戈盾兵剋 🐎 戰車，🐎 戰車剋 🏹 弓手。剋對方傷害 +2，被剋 −1。',
      '被打的兵如果還活著、而且射程搆得到，會反擊一半傷害。弓手射程 2，從遠處射近戰兵不會被反擊。',
      '🌲 樹林：走進去算 2 步，戰車進不去，站在裡面受傷 −1。寨裡也是受傷 −1。溪只能從渡口過。',
      '🐚 再動一次：讓一隻走過或打過的兵重新可以走、可以打。每回合最多 1 次。',
      '試玩版的貝殼用按鈕假裝。正式版的貝殼只從客源翠主站的學習來（聽音檔、復習、學新詞）。',
    ].forEach(function (t) { help.appendChild(el('p', null, t)); });
    var reset = el('button', { 'class': 'link', onclick: onReset }, '清掉試玩紀錄');
    help.appendChild(reset);
    container.appendChild(help);

    newGame();
  }

  root.nationChess = { mount: mount };
})(typeof window !== 'undefined' ? window : this);
