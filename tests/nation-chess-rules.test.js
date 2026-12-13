// Nation 回合戰棋原型：規則引擎个簡單測試。用法：node tests/nation-chess-rules.test.js
'use strict';
var assert = require('assert');
var R = require('../js/nation-chess/chess-rules.js');

// 地圖每列一樣長、兩邊寨都在
R.MAP.forEach(function (row) { assert.strictEqual(row.length, R.cols()); });
assert.ok(R.MAP.join('').indexOf('P') >= 0 && R.MAP.join('').indexOf('E') >= 0);

// 六角距離：鄰格係 1
R.neighbors(3, 3).forEach(function (n) { assert.strictEqual(R.distance({ c: 3, r: 3 }, n), 1); });
assert.strictEqual(R.distance({ c: 0, r: 0 }, { c: 0, r: 2 }), 2);

// 相剋：弓打戈盾（剋）比戈盾打弓（被剋）痛
var s = R.newBattle({}, { fixedMap: true });
var archer = s.units.filter(function (u) { return u.side === 'player' && u.type === 'archer'; })[0];
var shield = s.units.filter(function (u) { return u.side === 'enemy' && u.type === 'shield'; })[0];
var flat = { c: 0, r: 0 };
assert.strictEqual(R.damage(archer, shield, flat, s), 3 + 2);
assert.strictEqual(R.damage(shield, archer, flat, s), 3 - 1);
// 戰車打弓手 +2，弓手打戰車 −1
var chariot = s.units.filter(function (u) { return u.side === 'enemy' && u.type === 'chariot'; })[0];
assert.strictEqual(R.damage(chariot, archer, flat, s), 4 + 2);
assert.strictEqual(R.damage(archer, chariot, flat, s), 3 - 1);

// 裝備：買了厚盾，我方戈盾兵血量 +3，敵方不變
var up = R.newBattle({ shield: true });
up.units.forEach(function (u) {
  if (u.type === 'shield') assert.strictEqual(u.maxHp, u.side === 'player' ? 12 : 9);
});

// 戰車進毋得樹林、走毋過溪
var b = R.newBattle({});
var ch = b.units.filter(function (u) { return u.side === 'player' && u.type === 'chariot'; })[0];
R.reachable(b, ch).forEach(function (p) {
  assert.notStrictEqual(R.terrainCode(p.c, p.r, b), 'f');
  assert.notStrictEqual(R.terrainCode(p.c, p.r, b), 'w');
});

// 再動一次：每回合淨一次，要有貝殼
var e = R.newBattle({});
var u = e.units[0];
var spot = R.reachable(e, u)[0];
assert.ok(R.moveUnit(e, u, spot.c, spot.r));
assert.ok(!R.canExtra(e, u, 0), '無貝殼毋做得');
assert.ok(R.canExtra(e, u, 1));
R.useExtra(e, u);
assert.ok(!u.moved);
var spot2 = R.reachable(e, u)[0];
R.moveUnit(e, u, spot2.c, spot2.r);
assert.ok(!R.canExtra(e, u, 5), '每回合上限 1 次');

// 我方一直毋動：敵方 AI 愛在有限回合內贏，而且毋會當掉
function runIdle() {
  var st = R.newBattle({});
  for (var t = 0; t < 40 && !st.winner; t++) {
    R.endPlayerTurn(st);
    var guard = 0, en;
    while (!st.winner && (en = R.nextEnemy(st)) && guard++ < 10) R.stepEnemy(st, en);
    if (!st.winner) R.endEnemyTurn(st);
  }
  return st;
}
var idle = runIdle();
assert.strictEqual(idle.winner, 'enemy', '我方毋動，敵方應該會贏');
console.log('敵方 AI 在第 ' + idle.turn + ' 回合贏；戰報 ' + idle.log.length + ' 行');

// 我方也用同一套貪心（鏡像）打：一定會分出勝負
function mirrorPlay() {
  var st = R.newBattle({});
  for (var t = 0; t < 60 && !st.winner; t++) {
    // 我方：打得到就打，打毋到就往敵寨走最近个格
    R.alive(st, 'player').forEach(function (p) {
      if (st.winner) return;
      var tg = R.targets(st, p);
      if (!tg.length) {
        var fort = { c: 3, r: 0 }, spots = R.reachable(st, p), best = null;
        spots.forEach(function (q) { if (!best || R.distance(q, fort) < R.distance(best, fort)) best = q; });
        if (best) R.moveUnit(st, p, best.c, best.r);
        tg = R.targets(st, p);
      }
      if (!st.winner && tg.length) R.attack(st, p, tg[0]);
    });
    if (st.winner) break;
    R.endPlayerTurn(st);
    var guard = 0, en;
    while (!st.winner && (en = R.nextEnemy(st)) && guard++ < 10) R.stepEnemy(st, en);
    if (!st.winner) R.endEnemyTurn(st);
  }
  return st;
}
var m = mirrorPlay();
assert.ok(m.winner, '應該分出勝負');
console.log('鏡像對打：' + m.winner + ' 在第 ' + m.turn + ' 回合贏');

// 路徑與事件：戰車從 (4,6) 走 4 步，路徑每一步都相鄰、不經過溪或樹林、終點正確
(function () {
  var st = R.newBattle({});
  var ch = st.units.filter(function (u) { return u.side === 'player' && u.type === 'chariot'; })[0];
  R.reachable(st, ch).forEach(function (q) {
    var path = R.pathTo(st, ch, q.c, q.r), prev = { c: ch.c, r: ch.r };
    assert.ok(path.length >= 1);
    path.forEach(function (h) {
      assert.strictEqual(R.distance(prev, h), 1);
      assert.ok(['w', 'f'].indexOf(R.terrainCode(h.c, h.r, st)) < 0);
      prev = h;
    });
    assert.deepStrictEqual(prev, { c: q.c, r: q.r });
  });
  var dest = R.reachable(st, ch)[0];
  R.moveUnit(st, ch, dest.c, dest.r);
  var ev = st.events[st.events.length - 1];
  assert.strictEqual(ev.type, 'move');
  assert.strictEqual(ev.id, ch.id);
  assert.deepStrictEqual(ev.path[ev.path.length - 1], { c: dest.c, r: dest.r });
  // 攻擊事件記下打前打後的血量
  var a = st.units.filter(function (u) { return u.side === 'player' && u.type === 'archer'; })[0];
  var d = st.units.filter(function (u) { return u.side === 'enemy' && u.type === 'shield'; })[0];
  a.c = 2; a.r = 3; d.c = 2; d.r = 1; // 硬放到射程 2 內測事件
  R.attack(st, a, d);
  var at = st.events[st.events.length - 1];
  assert.strictEqual(at.type, 'attack');
  assert.strictEqual(at.dHp - at.dLeft, at.dealt);
})();

// 隨機產生地圖（R5-3）：連續產生 20 張，皆 7×7 且戰車可從 P 通達 E
(function () {
  for (var i = 0; i < 20; i++) {
    var m = R.generateMap();
    assert.strictEqual(m.length, 7);
    m.forEach(function (row) { assert.strictEqual(row.length, 7); });
    assert.strictEqual(m[0][3], 'E');
    assert.strictEqual(m[6][3], 'P');
    assert.ok(m.join('').indexOf('w') >= 0, '應有溪流');
    assert.ok(R.isMapPassable(m), '戰車必須能從我方寨通往敵方寨');
  }
})();

// 地形防禦力（R5-3）：本寨最多（2），敵寨＝樹林（1）
(function () {
  assert.strictEqual(R.CONFIG.HOME_FORT_DEF, 2);
  assert.strictEqual(R.CONFIG.SIEGE_FORT_DEF, R.CONFIG.FOREST_DEF);
  var st = R.newBattle({}, { fixedMap: true });
  var pShield = st.units.filter(function (u) { return u.side === 'player' && u.type === 'shield'; })[0];
  var eShield = st.units.filter(function (u) { return u.side === 'enemy' && u.type === 'shield'; })[0];
  assert.strictEqual(R.damage(eShield, pShield, { c: 3, r: 6 }, st), 1); // 我方站我方寨 (P)：3 - 2 = 1
  assert.strictEqual(R.damage(eShield, pShield, { c: 3, r: 0 }, st), 2); // 我方站敵方寨 (E)：3 - 1 = 2
  assert.strictEqual(R.damage(eShield, pShield, { c: 1, r: 1 }, st), 2); // 我方站樹林 (f)：3 - 1 = 2
  assert.strictEqual(R.damage(pShield, eShield, { c: 3, r: 0 }, st), 1); // 敵方站敵方寨 (E)：3 - 2 = 1
})();

// 本寨回血（R5-3）：回合開始時，站在自家本寨的傷兵回復 1 血（不超過上限），站平地不回血
(function () {
  var st = R.newBattle({}, { fixedMap: true });
  var pShield = st.units.filter(function (u) { return u.side === 'player' && u.type === 'shield'; })[0];
  var pArcher = st.units.filter(function (u) { return u.side === 'player' && u.type === 'archer'; })[0];
  pShield.c = 3; pShield.r = 6; pShield.hp = 5; // 站本寨 (P) 且受傷
  pArcher.c = 0; pArcher.r = 6; pArcher.hp = 4; // 站平地
  R.endPlayerTurn(st);
  st.events.length = 0;
  R.endEnemyTurn(st);
  assert.strictEqual(pShield.hp, 6, '站在我方寨應該回 1 血');
  assert.strictEqual(pArcher.hp, 4, '站在平地不回血');
  var heals = st.events.filter(function (ev) { return ev.type === 'heal'; });
  assert.strictEqual(heals.length, 1);
  assert.strictEqual(heals[0].id, pShield.id);
  assert.strictEqual(heals[0].amount, 1);
})();

console.log('全部通過');
