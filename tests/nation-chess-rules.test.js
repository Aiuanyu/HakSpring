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
var s = R.newBattle({});
var archer = s.units.filter(function (u) { return u.side === 'player' && u.type === 'archer'; })[0];
var shield = s.units.filter(function (u) { return u.side === 'enemy' && u.type === 'shield'; })[0];
var flat = { c: 0, r: 0 };
assert.strictEqual(R.damage(archer, shield, flat), 3 + 2);
assert.strictEqual(R.damage(shield, archer, flat), 3 - 1);
// 戰車打弓手 +2，弓手打戰車 −1
var chariot = s.units.filter(function (u) { return u.side === 'enemy' && u.type === 'chariot'; })[0];
assert.strictEqual(R.damage(chariot, archer, flat), 4 + 2);
assert.strictEqual(R.damage(archer, chariot, flat), 3 - 1);

// 裝備：買了厚盾，我方戈盾兵血量 +3，敵方不變
var up = R.newBattle({ shield: true });
up.units.forEach(function (u) {
  if (u.type === 'shield') assert.strictEqual(u.maxHp, u.side === 'player' ? 12 : 9);
});

// 戰車進毋得樹林、走毋過溪
var b = R.newBattle({});
var ch = b.units.filter(function (u) { return u.side === 'player' && u.type === 'chariot'; })[0];
R.reachable(b, ch).forEach(function (p) {
  assert.notStrictEqual(R.terrainCode(p.c, p.r), 'f');
  assert.notStrictEqual(R.terrainCode(p.c, p.r), 'w');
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
console.log('全部通過');
