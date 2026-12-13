// Nation 回合戰棋原型（feat/nation-chess-poc）：規則引擎。
// 純資料與純函式，無 DOM，Node 摎瀏覽器都做得用（tests 用 Node 跑）。
// 數值全部係原型暫定，等試玩後再調；畫面在 chess-ui.js。
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.nationChessRules = api;
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  // ---- 目錄：所有數字放這裡 ----
  var CONFIG = {
    EXTRA_ACTION_PRICE: 1,      // 再動一次：每次幾 🐚
    EXTRA_ACTIONS_PER_TURN: 1,  // 每回合最多加幾次（上限，免得聽越多就一路輾過去）
    UPGRADE_PRICE: 2,           // 裝備：每項幾 🐚
    COUNTER_BONUS: 2,           // 剋制對方：傷害 +2
    COUNTERED_PENALTY: 1,       // 被對方剋：傷害 −1
    FOREST_DEF: 1,              // 站在樹林：受傷 −1
    HOME_FORT_DEF: 2,           // 站在自家本寨：受傷 −2（防禦最高）
    SIEGE_FORT_DEF: 1,          // 站在敵方寨：受傷 −1（與樹林相同）
    FORT_HEAL: 1,               // 站在自家本寨：回合開始回血 +1
  };

  // 兵種：弓 > 戈盾 > 戰車 > 弓
  var TYPES = {
    archer:  { name: '弓手',   icon: '🏹', hp: 6, atk: 3, move: 2, range: 2, beats: 'shield' },
    shield:  { name: '戈盾兵', icon: '🛡️', hp: 9, atk: 3, move: 2, range: 1, beats: 'chariot' },
    chariot: { name: '戰車',   icon: '🐎', hp: 8, atk: 4, move: 4, range: 1, beats: 'archer' },
  };

  // 裝備：買了以後下一場開始生效
  var UPGRADES = {
    archer:  { name: '銅箭頭', desc: '弓手攻擊 +1', stat: 'atk', gain: 1 },
    shield:  { name: '厚盾',   desc: '戈盾兵血量 +3', stat: 'hp', gain: 3 },
    chariot: { name: '好馬',   desc: '戰車移動 +1', stat: 'move', gain: 1 },
  };

  // 地形：. 平地、f 樹林（走一格算 2 步，戰車進不去，受傷 −1）、w 溪（過不去）、P 我方寨、E 敵方寨
  var TERRAIN = {
    '.': { name: '平地', cost: 1 },
    'f': { name: '樹林', cost: 2, def: CONFIG.FOREST_DEF, noChariot: true },
    'w': { name: '溪', cost: Infinity },
    'P': { name: '我方寨', cost: 1, def: CONFIG.HOME_FORT_DEF },
    'E': { name: '敵方寨', cost: 1, def: CONFIG.HOME_FORT_DEF },
  };

  // 預設 7×7 地圖（備援與固定地圖測試用），第 0 列在上面（敵方）
  var MAP = [
    '...E...',
    '.f...f.',
    '.f.f...',
    'ww.ww.w',
    '...f.f.',
    '.f...f.',
    '...P...',
  ];

  var START_UNITS = [
    { side: 'player', type: 'shield',  c: 2, r: 5 },
    { side: 'player', type: 'shield',  c: 4, r: 5 },
    { side: 'player', type: 'archer',  c: 2, r: 6 },
    { side: 'player', type: 'chariot', c: 4, r: 6 },
    { side: 'enemy',  type: 'shield',  c: 2, r: 1 },
    { side: 'enemy',  type: 'shield',  c: 4, r: 1 },
    { side: 'enemy',  type: 'archer',  c: 2, r: 0 },
    { side: 'enemy',  type: 'chariot', c: 4, r: 0 },
  ];

  function mapOf(state) { return (state && state.map) || MAP; }

  // ---- 六角格（尖頭朝上，奇數列往右錯半格：odd-r）----
  function rows(state) { return mapOf(state).length; }
  function cols(state) { return mapOf(state)[0].length; }
  function inBounds(c, r, state) { return r >= 0 && r < rows(state) && c >= 0 && c < cols(state); }
  function terrainCode(c, r, state) { return mapOf(state)[r][c]; }
  function terrainAt(c, r, state) { return TERRAIN[terrainCode(c, r, state)]; }

  // 地形防禦力：本寨最多（2），敵寨＝樹林（1），平地／溪（0）
  function tileDefense(unitSide, c, r, state) {
    var code = terrainCode(c, r, state);
    if (code === 'P') return unitSide === 'player' ? CONFIG.HOME_FORT_DEF : CONFIG.SIEGE_FORT_DEF;
    if (code === 'E') return unitSide === 'enemy' ? CONFIG.HOME_FORT_DEF : CONFIG.SIEGE_FORT_DEF;
    return TERRAIN[code].def || 0;
  }

  var NB_EVEN = [[1, 0], [-1, 0], [0, -1], [-1, -1], [0, 1], [-1, 1]];
  var NB_ODD = [[1, 0], [-1, 0], [1, -1], [0, -1], [1, 1], [0, 1]];
  function neighbors(c, r, state) {
    var d = (r & 1) ? NB_ODD : NB_EVEN, out = [];
    for (var i = 0; i < d.length; i++) {
      var nc = c + d[i][0], nr = r + d[i][1];
      if (inBounds(nc, nr, state)) out.push({ c: nc, r: nr });
    }
    return out;
  }
  function toCube(c, r) { var x = c - (r - (r & 1)) / 2; return { x: x, z: r, y: -x - r }; }
  function distance(a, b) {
    var p = toCube(a.c, a.r), q = toCube(b.c, b.r);
    return Math.max(Math.abs(p.x - q.x), Math.abs(p.y - q.y), Math.abs(p.z - q.z));
  }

  // ---- 隨機產生地圖：7×7，一條帶 2～3 個渡口的曲折溪流 + 5～8 格樹林，並以 BFS 確保戰車可通達敵我雙寨 ----
  function isStartOccupied(c, r) {
    for (var i = 0; i < START_UNITS.length; i++) {
      if (START_UNITS[i].c === c && START_UNITS[i].r === r) return true;
    }
    return false;
  }
  function isMapPassable(map) {
    var H = map.length, W = map[0].length;
    var key = function (c, r) { return c + ',' + r; };
    var seen = {}, queue = [{ c: 3, r: 6 }];
    seen[key(3, 6)] = true;
    while (queue.length) {
      var cur = queue.shift();
      var d = (cur.r & 1) ? NB_ODD : NB_EVEN;
      for (var i = 0; i < d.length; i++) {
        var nc = cur.c + d[i][0], nr = cur.r + d[i][1];
        if (nr < 0 || nr >= H || nc < 0 || nc >= W) continue;
        var ch = map[nr][nc];
        if (ch === 'w' || ch === 'f') continue;
        var k = key(nc, nr);
        if (seen[k]) continue;
        seen[k] = true;
        queue.push({ c: nc, r: nr });
      }
    }
    if (!seen[key(3, 0)]) return false;
    for (var j = 0; j < START_UNITS.length; j++) {
      if (!seen[key(START_UNITS[j].c, START_UNITS[j].r)]) return false;
    }
    return true;
  }
  function generateMap() {
    var H = MAP.length, W = MAP[0].length;
    for (var attempt = 0; attempt < 60; attempt++) {
      var grid = [];
      for (var r = 0; r < H; r++) {
        var row = [];
        for (var c = 0; c < W; c++) row.push('.');
        grid.push(row);
      }
      grid[0][3] = 'E';
      grid[6][3] = 'P';

      // 中段（第 2～4 列）畫一條自然曲折的溪流，留 2～3 個渡口
      var riverRow = 2 + Math.floor(Math.random() * 3);
      var riverCols = [];
      for (var rc = 0; rc < W; rc++) {
        grid[riverRow][rc] = 'w';
        riverCols.push(rc);
        var step = Math.floor(Math.random() * 3) - 1;
        riverRow = Math.max(2, Math.min(4, riverRow + step));
      }
      // 挑選 2～3 個渡口（先打亂欄序）
      var fordCount = 2 + Math.floor(Math.random() * 2); // 2 or 3
      for (var fi = riverCols.length - 1; fi > 0; fi--) {
        var fj = Math.floor(Math.random() * (fi + 1));
        var tmp = riverCols[fi]; riverCols[fi] = riverCols[fj]; riverCols[fj] = tmp;
      }
      for (var fk = 0; fk < fordCount; fk++) {
        var fc = riverCols[fk];
        for (var rr = 2; rr <= 4; rr++) {
          if (grid[rr][fc] === 'w') grid[rr][fc] = '.';
        }
      }

      // 在非起點、非寨、非溪的格子撒 5～8 格樹林
      var candidates = [];
      for (var r2 = 0; r2 < H; r2++) {
        for (var c2 = 0; c2 < W; c2++) {
          if (grid[r2][c2] === '.' && !isStartOccupied(c2, r2)) candidates.push({ c: c2, r: r2 });
        }
      }
      for (var ci = candidates.length - 1; ci > 0; ci--) {
        var cj = Math.floor(Math.random() * (ci + 1));
        var t2 = candidates[ci]; candidates[ci] = candidates[cj]; candidates[cj] = t2;
      }
      var forestCount = Math.min(candidates.length, 5 + Math.floor(Math.random() * 4)); // 5..8
      for (var k2 = 0; k2 < forestCount; k2++) {
        grid[candidates[k2].r][candidates[k2].c] = 'f';
      }

      var map = grid.map(function (line) { return line.join(''); });
      if (isMapPassable(map)) return map;
    }
    return MAP.slice();
  }

  // ---- 開局 ----
  // upgrades：{ archer: true, ... }，淨影響我方；opts.fixedMap 可用於指定固定測試地圖
  function statsFor(type, side, upgrades) {
    var t = TYPES[type], s = { hp: t.hp, atk: t.atk, move: t.move, range: t.range, upgraded: false };
    if (side === 'player' && upgrades && upgrades[type]) {
      s[UPGRADES[type].stat] += UPGRADES[type].gain;
      s.upgraded = true;
    }
    return s;
  }
  function newBattle(upgrades, opts) {
    var map = (opts && Array.isArray(opts.map)) ? opts.map.slice() :
      (opts && opts.fixedMap) ? MAP.slice() : generateMap();
    var units = START_UNITS.map(function (u, i) {
      var s = statsFor(u.type, u.side, upgrades);
      return { id: i, side: u.side, type: u.type, c: u.c, r: u.r, hp: s.hp, maxHp: s.hp,
        atk: s.atk, move: s.move, range: s.range, upgraded: s.upgraded, moved: false, attacked: false };
    });
    // events：給畫面播動畫、音效用（畫面讀完會清掉）；規則本身不看它
    return { map: map, units: units, turn: 1, phase: 'player', extraUsed: 0, shellsSpent: 0, winner: null, log: [], events: [] };
  }

  function unitAt(state, c, r) {
    for (var i = 0; i < state.units.length; i++) {
      var u = state.units[i];
      if (u.hp > 0 && u.c === c && u.r === r) return u;
    }
    return null;
  }
  function alive(state, side) { return state.units.filter(function (u) { return u.hp > 0 && u.side === side; }); }

  // ---- 移動：回傳可以停的格子（含花費），友軍可穿過、敵軍擋路、有人的格子毋停 ----
  function canEnter(u, c, r, state) {
    var t = terrainAt(c, r, state);
    if (t.cost === Infinity) return false;
    if (t.noChariot && u.type === 'chariot') return false;
    return true;
  }
  function emit(state, ev) { if (state.events) state.events.push(ev); }
  // 最短路（Dijkstra）：best＝到每格的花費，prev＝從哪一格來（畫面用來一格一格跳）
  function search(state, u) {
    var best = {}, prev = {}, key = function (c, r) { return c + ',' + r; };
    var queue = [{ c: u.c, r: u.r, cost: 0 }];
    best[key(u.c, u.r)] = 0;
    while (queue.length) {
      queue.sort(function (a, b) { return a.cost - b.cost; });
      var cur = queue.shift();
      var nbs = neighbors(cur.c, cur.r, state);
      for (var i = 0; i < nbs.length; i++) {
        var n = nbs[i];
        if (!canEnter(u, n.c, n.r, state)) continue;
        var other = unitAt(state, n.c, n.r);
        if (other && other.side !== u.side) continue;
        var cost = cur.cost + terrainAt(n.c, n.r, state).cost;
        if (cost > u.move) continue;
        var k = key(n.c, n.r);
        if (best[k] !== undefined && best[k] <= cost) continue;
        best[k] = cost;
        prev[k] = key(cur.c, cur.r);
        queue.push({ c: n.c, r: n.r, cost: cost });
      }
    }
    return { best: best, prev: prev };
  }
  // 走到 (c, r) 要經過的格子（不含起點、含終點）
  function pathTo(state, u, c, r) {
    var sr = search(state, u), k = c + ',' + r, out = [];
    if (sr.best[k] === undefined) return [];
    while (k && k !== u.c + ',' + u.r) {
      var p = k.split(',').map(Number);
      out.unshift({ c: p[0], r: p[1] });
      k = sr.prev[k];
    }
    return out;
  }
  function reachable(state, u) {
    if (u.moved || u.attacked) return [];
    var best = search(state, u).best;
    var out = [];
    Object.keys(best).forEach(function (k) {
      var p = k.split(',').map(Number);
      if (p[0] === u.c && p[1] === u.r) return;
      if (unitAt(state, p[0], p[1])) return;
      out.push({ c: p[0], r: p[1], cost: best[k] });
    });
    return out;
  }

  // ---- 攻擊 ----
  function damage(att, def, defTile, state) {
    var d = att.atk;
    if (TYPES[att.type].beats === def.type) d += CONFIG.COUNTER_BONUS;
    if (TYPES[def.type].beats === att.type) d -= CONFIG.COUNTERED_PENALTY;
    d -= tileDefense(def.side, defTile.c, defTile.r, state);
    return Math.max(1, d);
  }
  // 預估：打出幾多、對方會反擊幾多（反擊＝對方還活著、射程搆得到，打一半）
  function preview(state, att, def, from) {
    from = from || { c: att.c, r: att.r };
    var dealt = damage(att, def, def, state);
    var kills = dealt >= def.hp;
    var back = 0;
    if (!kills && distance(from, def) <= def.range) {
      back = Math.max(1, Math.floor(damage(def, att, from, state) / 2));
    }
    return { dealt: dealt, kills: kills, back: back };
  }
  function targets(state, u) {
    if (u.attacked) return [];
    return state.units.filter(function (o) {
      return o.hp > 0 && o.side !== u.side && distance(u, o) <= u.range;
    });
  }

  function log(state, text) { state.log.push(text); }

  function moveUnit(state, u, c, r) {
    var ok = reachable(state, u).some(function (p) { return p.c === c && p.r === r; });
    if (!ok) return false;
    emit(state, { type: 'move', id: u.id, from: { c: u.c, r: u.r }, path: pathTo(state, u, c, r) });
    u.c = c; u.r = r; u.moved = true;
    noteSiege(state, u);
    checkWinner(state);
    return true;
  }
  function attack(state, att, def) {
    if (att.attacked || def.hp <= 0 || def.side === att.side || distance(att, def) > att.range) return null;
    var p = preview(state, att, def);
    var ev = { type: 'attack', a: att.id, d: def.id, dealt: p.dealt, back: 0, aHp: att.hp, dHp: def.hp };
    def.hp = Math.max(0, def.hp - p.dealt);
    att.attacked = true;
    var who = att.side === 'player' ? '我方' : '敵方';
    var text = who + TYPES[att.type].name + '打' + TYPES[def.type].name + ' ' + p.dealt + ' 點';
    if (def.hp === 0) text += '，打倒了！';
    else if (p.back) {
      att.hp = Math.max(0, att.hp - p.back);
      ev.back = p.back;
      text += '，被反擊 ' + p.back + ' 點' + (att.hp === 0 ? '，倒下了' : '');
    }
    ev.aLeft = att.hp; ev.dLeft = def.hp;
    emit(state, ev);
    log(state, text);
    checkWinner(state);
    return p;
  }

  // 🐚 再動一次：讓這隻兵這回合重新可以走或打（每回合有上限）
  function canExtra(state, u, shells) {
    return state.phase === 'player' && !state.winner && u.side === 'player' && u.hp > 0 &&
      (u.moved || u.attacked) && state.extraUsed < CONFIG.EXTRA_ACTIONS_PER_TURN &&
      shells >= CONFIG.EXTRA_ACTION_PRICE;
  }
  function useExtra(state, u) {
    u.moved = false; u.attacked = false;
    state.extraUsed += 1;
    state.shellsSpent += CONFIG.EXTRA_ACTION_PRICE;
    emit(state, { type: 'extra', id: u.id });
    log(state, '🐚 ' + TYPES[u.type].name + '再動一次');
  }

  // 勝負：全滅就輸；佔寨愛「站穩一輪」——衝進對方寨个兵，撐到自家下一回合開始還在，正算佔領。
  // 這樣對方還有一回合可以回防，毋會一下就突然輸。
  function checkWinner(state) {
    if (state.winner) return state.winner;
    if (alive(state, 'enemy').length === 0) state.winner = 'player';
    else if (alive(state, 'player').length === 0) state.winner = 'enemy';
    return state.winner;
  }
  function sieger(state, side) {
    var code = side === 'player' ? 'E' : 'P';
    return alive(state, side).filter(function (u) { return terrainCode(u.c, u.r, state) === code; })[0] || null;
  }
  function noteSiege(state, u) {
    var code = u.side === 'player' ? 'E' : 'P';
    if (terrainCode(u.c, u.r, state) !== code) return;
    emit(state, { type: 'siege', side: u.side, id: u.id });
    if (u.side === 'enemy') log(state, '⚠️ 敵方' + TYPES[u.type].name + '衝進我方寨！你這回合要把它打倒，不然寨就丟了');
    else log(state, '🚩 我方' + TYPES[u.type].name + '衝進敵方寨！撐過敵方這一回合就佔領');
  }
  function checkSiege(state, side) {
    if (state.winner) return state.winner;
    var u = sieger(state, side);
    if (u) {
      state.winner = side;
      log(state, side === 'player' ? '🚩 守住了，敵方寨被我們佔領！' : '寨被敵方佔走了……');
    }
    return state.winner;
  }

  function startSide(state, side) {
    var homeCode = side === 'player' ? 'P' : 'E';
    state.units.forEach(function (u) {
      if (u.side !== side || u.hp <= 0) return;
      u.moved = false;
      u.attacked = false;
      if (terrainCode(u.c, u.r, state) === homeCode && u.hp < u.maxHp) {
        var gain = Math.min(CONFIG.FORT_HEAL, u.maxHp - u.hp);
        u.hp += gain;
        emit(state, { type: 'heal', id: u.id, amount: gain, hp: u.hp });
        log(state, (side === 'player' ? '我方' : '敵方') + TYPES[u.type].name + '在本寨休整，回復 ' + gain + ' 血（' + u.hp + '/' + u.maxHp + '）');
      }
    });
  }
  function endPlayerTurn(state) {
    state.phase = 'enemy';
    startSide(state, 'enemy');
    checkSiege(state, 'enemy');
  }
  function endEnemyTurn(state) {
    state.phase = 'player';
    state.turn += 1;
    state.extraUsed = 0;
    startSide(state, 'player');
    checkSiege(state, 'player');
  }

  // ---- 敵方 AI：簡單貪心。打得到就挑最划算个打；打不到就往最近个我方兵或我方寨靠 ----
  function attackScore(state, u, t, from) {
    var p = preview(state, u, t, from);
    return p.dealt + (p.kills ? 8 : 0) - p.back * 0.7;
  }
  function planEnemyUnit(state, u) {
    // 走得到我方寨就直接走進去（贏）
    var spots = reachable(state, u);
    var fortSpot = spots.filter(function (p) { return terrainCode(p.c, p.r, state) === 'P'; })[0];
    if (fortSpot) return { move: fortSpot, target: null };

    var players = alive(state, 'player');
    var candidates = [{ c: u.c, r: u.r }].concat(spots);
    var best = null;
    candidates.forEach(function (pos) {
      var defVal = tileDefense(u.side, pos.c, pos.r, state), score = defVal ? defVal * 0.5 : 0, target = null;
      var inRange = players.filter(function (p) { return distance(pos, p) <= u.range; });
      if (inRange.length) {
        var top = null, topScore = -Infinity;
        inRange.forEach(function (p) {
          var s = attackScore(state, u, p, pos);
          if (s > topScore) { topScore = s; top = p; }
        });
        score += 20 + topScore; target = top;
      } else {
        var nearest = Infinity;
        players.forEach(function (p) { nearest = Math.min(nearest, distance(pos, p)); });
        var fortDist = distance(pos, fortOf('P', state));
        score -= Math.min(nearest, fortDist + 1);
      }
      if (!best || score > best.score) best = { score: score, pos: pos, target: target };
    });
    var move = (best.pos.c === u.c && best.pos.r === u.r) ? null : best.pos;
    return { move: move, target: best.target };
  }
  function fortOf(code, state) {
    var m = mapOf(state);
    for (var r = 0; r < m.length; r++) for (var c = 0; c < m[0].length; c++) if (m[r][c] === code) return { c: c, r: r };
    return null;
  }
  // 一隻一隻來，畫面才看得清楚：回傳下一隻要動个敵兵，無就係 null
  function nextEnemy(state) {
    var list = alive(state, 'enemy').filter(function (u) { return !u.moved && !u.attacked; });
    return list[0] || null;
  }
  function stepEnemy(state, u) {
    var plan = planEnemyUnit(state, u);
    if (plan.move) moveUnit(state, u, plan.move.c, plan.move.r);
    u.moved = true;
    if (!state.winner && plan.target && plan.target.hp > 0 && distance(u, plan.target) <= u.range) attack(state, u, plan.target);
    u.attacked = true;
    return plan;
  }

  return {
    CONFIG: CONFIG, TYPES: TYPES, UPGRADES: UPGRADES, TERRAIN: TERRAIN, MAP: MAP,
    rows: rows, cols: cols, terrainAt: terrainAt, terrainCode: terrainCode, tileDefense: tileDefense,
    generateMap: generateMap, isMapPassable: isMapPassable, neighbors: neighbors, distance: distance,
    newBattle: newBattle, unitAt: unitAt, alive: alive, reachable: reachable, pathTo: pathTo, targets: targets,
    damage: damage, preview: preview, moveUnit: moveUnit, attack: attack,
    canExtra: canExtra, useExtra: useExtra, checkWinner: checkWinner, sieger: sieger,
    endPlayerTurn: endPlayerTurn, endEnemyTurn: endEnemyTurn, nextEnemy: nextEnemy, stepEnemy: stepEnemy,
  };
});
