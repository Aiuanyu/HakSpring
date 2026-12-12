// Guarden 政略線（nation）：資料結構（純函式，無 DOM、無 localStorage，Node 摎瀏覽器都做得用）
//
// 名稱：Guarden＝產品名；nation 係其中一個玩法（政略線），同步欄位名 `nation`。
// 本檔淨管帳本个資料結構；所有「數字」（價錢、比率、上限、戰力公式係數）都在 js/nation/nation-catalog.js。
// 目前淨有資料層：毋接畫面、毋登記玩法、毋入帳（接線係後續步驟）。
//
// 設計目標：沿用庭院个版本化、只增不減帳本設計（js/garden/garden-data.js）：
//   1. 帶版本號（sv，1 起）；舊資料用 MIGRATIONS 逐版升級，升級前原始資料備份由呼叫端做。
//   2. 只增不減（G-Counter／grow-only set）：合併＝取聯集、同格取大值，跨裝置合併毋會互相蓋掉。
//   3. 貝殼餘額、人口、堅固度、房屋、戰利品頭盔都由帳本「推算」出來。
//   4. 「紀元（ep）」：歸零抑係重設用新紀元，高紀元整包取代低紀元。
//   5. 比本機認得个版本更新（sv > SCHEMA）个資料，毋讀、毋改、毋推。
//
// 入帳：貝殼由學習行為推算（js/guarden/learn-events.js 个 counts(day)、音檔擺數），透過 setEarned 只增毋減地寫入 earned。
//   原型有「學習事件 ID 去重」（events／creditEvent），淨係防重複入帳，已拿掉：earned 係「同日取大」，
//   由 counts(day) 重算幾擺都係同一個結果，毋會重複入帳。
(function (root, factory) {
  var cat = (typeof module === 'object' && module.exports) ? require('./nation-catalog.js') : root.guardenNationCatalog;
  var api = factory(cat);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.guardenNationData = api;
})(typeof window !== 'undefined' ? window : this, function (CAT) {
  'use strict';
  if (!CAT) throw new Error('[nation] 缺 nation-catalog.js');

  var SCHEMA = 1;
  var STARTER = 'b0';
  var MAX_HOUSES = CAT.LIMITS.MAX_HOUSES;
  var MAX_TROPHIES = CAT.LIMITS.MAX_TROPHIES;
  var MAX_PALISADES = CAT.LIMITS.MAX_PALISADES || 24;
  var MAX_KEYS = 600;
  var ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
  var DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
  var NUM_MAX = 10000000000000;

  var CONFIG = CAT.CONFIG;
  var BASE = CAT.BASE, POWER = CAT.POWER, ERA = CAT.ERA, RAID = CAT.RAID;

  function num(x) {
    x = Number(x);
    if (!isFinite(x) || x < 0) return 0;
    return Math.min(Math.floor(x), NUM_MAX);
  }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function keysOf(o) { return isObj(o) ? Object.keys(o).slice(0, MAX_KEYS) : []; }

  var START_POS = CAT.START_POS;
  function frac(x) { return x - Math.floor(x); }
  function hash01(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ((h >>> 0) % 10000) / 10000;
  }
  function placeAt(k, id) {
    var x = frac(0.5 + k * 0.7548776662466927) + (hash01('x' + id) - 0.5) * 0.06;
    var y = frac(0.5 + k * 0.5698402909980532) + (hash01('y' + id) - 0.5) * 0.06;
    x = Math.min(0.90, Math.max(0.10, x));
    y = Math.min(0.88, Math.max(0.28, y));
    return { x: Math.round(x * 10000), y: Math.round(y * 10000) };
  }

  function emptyState(day, seed) {
    var houses = {};
    houses[STARTER] = { k: 'hut', o: 0, s: 1, x: START_POS.x, y: START_POS.y };
    return {
      sv: SCHEMA,
      ep: 0,
      seed: num(seed),
      since: DAY_RE.test(day || '') ? day : '',
      earned: {},
      audio: {},
      invests: {},
      houses: houses,
      palisades: {},
      raids: {},
      trophies: {},
      adj: {},
      base: {},
    };
  }

  function clean(raw) {
    var s = emptyState('');
    s.ep = num(raw.ep);
    s.seed = num(raw.seed);
    s.since = DAY_RE.test(raw.since || '') ? raw.since : '';
    keysOf(raw.earned).forEach(function (d) { if (DAY_RE.test(d)) s.earned[d] = num(raw.earned[d]); });
    keysOf(raw.audio).forEach(function (d) {
      if (!DAY_RE.test(d) || !isObj(raw.audio[d])) return;
      s.audio[d] = {};
      keysOf(raw.audio[d]).forEach(function (dev) { if (ID_RE.test(dev)) s.audio[d][dev] = num(raw.audio[d][dev]); });
    });
    keysOf(raw.invests).forEach(function (route) {
      if (!ID_RE.test(route) || !isObj(raw.invests[route])) return;
      s.invests[route] = {};
      keysOf(raw.invests[route]).forEach(function (dev) {
        var a = raw.invests[route][dev];
        if (ID_RE.test(dev) && Array.isArray(a)) s.invests[route][dev] = [num(a[0]), num(a[1])];
      });
    });
    var houseIds = keysOf(raw.houses).filter(function (id) { return ID_RE.test(id) && isObj(raw.houses[id]); });
    s.houses = {};
    houseIds.slice(0, MAX_HOUSES * 4).forEach(function (id) {
      var q = raw.houses[id];
      s.houses[id] = { k: ID_RE.test(q.k || '') ? q.k : 'hut', o: num(q.o) };
      if (q.s) s.houses[id].s = 1;
      if (isFinite(Number(q.x)) && isFinite(Number(q.y)) && q.x !== null && q.y !== null) {
        s.houses[id].x = Math.min(10000, num(q.x));
        s.houses[id].y = Math.min(10000, num(q.y));
      }
    });
    if (!s.houses[STARTER]) s.houses[STARTER] = { k: 'hut', o: 0, s: 1, x: START_POS.x, y: START_POS.y };
    keysOf(raw.raids).forEach(function (rid) {
      var r = raw.raids[rid];
      if (!ID_RE.test(rid) || !isObj(r)) return;
      s.raids[rid] = {
        t: num(r.t),
        type: r.type === 'expedition' ? 'expedition' : 'defend',
        enemy: typeof r.enemy === 'string' ? r.enemy.slice(0, 24) : '山嶺鄰邦',
        enemyPow: num(r.enemyPow),
        ourPow: num(r.ourPow),
        repelled: num(r.repelled),
        casualties: num(r.casualties),
        victory: r.victory ? 1 : 0,
        audioCnt: num(r.audioCnt),
        reviewCnt: num(r.reviewCnt),
        newCnt: num(r.newCnt),
      };
    });
    keysOf(raw.palisades).slice(0, MAX_PALISADES * 4).forEach(function (pid) {
      var p = raw.palisades[pid];
      if (!ID_RE.test(pid) || !isObj(p)) return;
      s.palisades[pid] = {
        o: num(p.o),
        x: Math.min(10000, num(p.x)),
        y: Math.min(10000, num(p.y)),
      };
    });
    keysOf(raw.trophies).forEach(function (tid) {
      var tp = raw.trophies[tid];
      if (!ID_RE.test(tid) || !isObj(tp)) return;
      s.trophies[tid] = {
        k: ID_RE.test(tp.k || '') ? tp.k : 'bronze_helmet',
        o: num(tp.o),
        x: Math.min(10000, num(tp.x)),
        y: Math.min(10000, num(tp.y)),
      };
    });
    keysOf(raw.adj).forEach(function (dev) {
      var a = raw.adj[dev];
      if (ID_RE.test(dev) && Array.isArray(a)) s.adj[dev] = [num(a[0]), num(a[1])];
    });
    keysOf(raw.base).forEach(function (d) {
      var a = raw.base[d];
      if (DAY_RE.test(d) && Array.isArray(a)) s.base[d] = [num(a[0]), num(a[1])];
    });
    return s;
  }

  var MIGRATIONS = [];

  function normalize(raw, ctx, opts) {
    ctx = ctx || {}; opts = opts || {};
    if (!isObj(raw)) return { state: emptyState(ctx.day, ctx.seed), from: SCHEMA, to: SCHEMA, steps: [], pendingConsent: null, newer: false };
    var target = opts.target || SCHEMA;
    var v = raw.sv === undefined ? 1 : num(raw.sv);
    if (v > target) return { state: null, from: v, to: v, steps: [], pendingConsent: null, newer: true };
    var from = v, steps = [], cur = raw;
    while (v < target) {
      var step = null;
      for (var i = 0; i < MIGRATIONS.length; i++) if (MIGRATIONS[i].from === v) step = MIGRATIONS[i];
      if (!step) break;
      if (step.consent && !opts.consented) return { state: null, from: from, to: v, steps: steps, pendingConsent: step, newer: false };
      cur = step.run(cur, ctx);
      steps.push({ from: step.from, to: step.to, describe: step.describe });
      v = step.to;
    }
    return { state: clean(cur), from: from, to: v, steps: steps, pendingConsent: null, newer: false };
  }

  function sumVals(o) { var t = 0; keysOf(o).forEach(function (k) { t += num(o[k]); }); return t; }

  function routeTotals(s, route) {
    var count = 0, cost = 0;
    keysOf(s.invests[route]).forEach(function (dev) {
      count += s.invests[route][dev][0];
      cost += s.invests[route][dev][1];
    });
    return { count: count, cost: cost };
  }

  function derive(s) {
    var earned = 0, adjPlus = 0, adjMinus = 0, spentTotal = 0;
    keysOf(s.earned).forEach(function (d) { earned += num(s.earned[d]); });
    keysOf(s.adj).forEach(function (dev) { adjPlus += s.adj[dev][0]; adjMinus += s.adj[dev][1]; });
    keysOf(s.invests).forEach(function (route) {
      keysOf(s.invests[route]).forEach(function (dev) { spentTotal += s.invests[route][dev][1]; });
    });

    var ren = routeTotals(s, 'renovate');
    var hou = routeTotals(s, 'house');
    var popInv = routeTotals(s, 'pop');
    var fortInv = routeTotals(s, 'fort');
    var recInv = routeTotals(s, 'recruit');
    var palInv = routeTotals(s, 'palisade');
    var expInv = routeTotals(s, 'expedition');

    var renovated = ren.count > 0;
    var housesList = keysOf(s.houses).map(function (id) {
      var q = s.houses[id];
      return { id: id, k: q.k, o: q.o, s: !!q.s, x: q.x, y: q.y };
    }).sort(function (a, b) { return a.o - b.o || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    var extraPlaced = housesList.filter(function (h) { return !h.s; }).length;
    var unplacedHouses = Math.max(0, hou.count - extraPlaced);

    var palisadesList = keysOf(s.palisades).map(function (id) {
      var p = s.palisades[id];
      return { id: id, o: p.o, x: p.x, y: p.y };
    }).sort(function (a, b) { return a.o - b.o || (a.id < b.id ? -1 : 1); });
    var unplacedPalisades = Math.max(0, palInv.count - palisadesList.length);

    var population = BASE.POPULATION + hou.count * CONFIG.HOUSE_POP + popInv.count * CONFIG.INVEST_POP_GAIN + recInv.count * (CONFIG.RECRUIT_POP_GAIN || 1);
    var sturdiness = BASE.STURDINESS + (renovated ? BASE.RENOVATE_STURDINESS : 0) + hou.count * BASE.HOUSE_STURDINESS + fortInv.count * CONFIG.INVEST_FORT_GAIN + palInv.count * (CONFIG.PALISADE_FORT_GAIN || 1);
    var readiness = population + sturdiness * POWER.READINESS_STURDINESS;
    var defPower = sturdiness * POWER.DEF_PER_STURDINESS + Math.floor(population * POWER.DEF_PER_POPULATION);
    var atkPower = population * POWER.ATK_PER_POPULATION + Math.floor(sturdiness * POWER.ATK_PER_STURDINESS);

    var raidsList = keysOf(s.raids).map(function (id) {
      var r = s.raids[id];
      return {
        id: id, t: r.t, type: r.type, enemy: r.enemy,
        enemyPow: r.enemyPow, ourPow: r.ourPow, repelled: r.repelled,
        casualties: r.casualties, victory: !!r.victory,
        audioCnt: r.audioCnt, reviewCnt: r.reviewCnt, newCnt: r.newCnt,
      };
    }).sort(function (a, b) { return b.t - a.t || (a.id < b.id ? -1 : 1); });

    var victories = raidsList.filter(function (r) { return r.victory; }).length;
    var helmetsEarned = Math.floor(victories / CONFIG.RAIDS_PER_HELMET);
    var trophiesList = keysOf(s.trophies).map(function (id) {
      var tp = s.trophies[id];
      return { id: id, k: tp.k, o: tp.o, x: tp.x, y: tp.y };
    }).sort(function (a, b) { return a.o - b.o || (a.id < b.id ? -1 : 1); });
    var unplacedHelmets = Math.max(0, helmetsEarned - trophiesList.length);

    var eraStage = 0; // 0: 破草屋, 1: 整修茅屋, 2: 夯土屋聚落, 3: 圍牆壕溝聚落
    if (sturdiness >= ERA.STAGE3_STURDINESS || housesList.length >= ERA.STAGE3_HOUSES) eraStage = 3;
    else if (housesList.length >= ERA.STAGE2_HOUSES || sturdiness >= ERA.STAGE2_STURDINESS) eraStage = 2;
    else if (renovated) eraStage = 1;

    var rawBank = earned + adjPlus - adjMinus - spentTotal;
    return {
      bank: Math.max(0, rawBank),
      rawBank: rawBank,
      earnedTotal: earned + adjPlus - adjMinus,
      renovated: renovated,
      renovateCount: ren.count,
      housesBought: hou.count,
      houses: housesList,
      unplacedHouses: unplacedHouses,
      palisadesBought: palInv.count,
      palisades: palisadesList,
      unplacedPalisades: unplacedPalisades,
      recruitCount: recInv.count,
      popInvestCount: popInv.count,
      fortInvestCount: fortInv.count,
      expeditionCount: expInv.count,
      population: population,
      sturdiness: sturdiness,
      readiness: readiness,
      defPower: defPower,
      atkPower: atkPower,
      raids: raidsList,
      victories: victories,
      helmetsEarned: helmetsEarned,
      trophies: trophiesList,
      unplacedHelmets: unplacedHelmets,
      eraStage: eraStage,
    };
  }

  function maxMap2(a, b) {
    var out = {};
    [a, b].forEach(function (m) {
      keysOf(m).forEach(function (x) {
        out[x] = out[x] || {};
        keysOf(m[x]).forEach(function (y) { out[x][y] = Math.max(out[x][y] || 0, m[x][y]); });
      });
    });
    return out;
  }
  function maxPairs(a, b) {
    var out = {};
    [a, b].forEach(function (m) {
      keysOf(m).forEach(function (x) {
        var cur = out[x] || [0, 0];
        out[x] = [Math.max(cur[0], m[x][0]), Math.max(cur[1], m[x][1])];
      });
    });
    return out;
  }

  function merge(a, b) {
    if (a.ep !== b.ep) return JSON.parse(JSON.stringify(a.ep > b.ep ? a : b));
    var s = emptyState('');
    s.ep = a.ep;
    s.since = a.since > b.since ? a.since : b.since;
    s.seed = a.seed && b.seed ? Math.min(a.seed, b.seed) : (a.seed || b.seed);
    s.earned = {};
    [a.earned, b.earned].forEach(function (m) { keysOf(m).forEach(function (d) { s.earned[d] = Math.max(s.earned[d] || 0, m[d]); }); });
    s.audio = maxMap2(a.audio, b.audio);
    s.invests = {};
    var routes = {};
    keysOf(a.invests).concat(keysOf(b.invests)).forEach(function (r) { routes[r] = 1; });
    Object.keys(routes).forEach(function (r) { s.invests[r] = maxPairs(a.invests[r], b.invests[r]); });
    s.houses = {};
    [a.houses, b.houses].forEach(function (m) {
      keysOf(m).forEach(function (id) {
        var q = m[id], cur = s.houses[id];
        if (!cur) cur = s.houses[id] = { k: q.k, o: q.o };
        if (q.s) cur.s = 1;
        if (q.x !== undefined && q.y !== undefined) {
          if (cur.x === undefined || q.x < cur.x || (q.x === cur.x && q.y < cur.y)) { cur.x = q.x; cur.y = q.y; }
        }
      });
    });
    s.raids = {};
    [a.raids, b.raids].forEach(function (m) {
      keysOf(m).forEach(function (rid) {
        if (!s.raids[rid]) s.raids[rid] = JSON.parse(JSON.stringify(m[rid]));
      });
    });
    s.palisades = {};
    [a.palisades, b.palisades].forEach(function (m) {
      keysOf(m).forEach(function (pid) {
        var p = m[pid], cur = s.palisades[pid];
        if (!cur) { s.palisades[pid] = JSON.parse(JSON.stringify(p)); }
        else if (p.x < cur.x || (p.x === cur.x && p.y < cur.y)) { cur.x = p.x; cur.y = p.y; }
      });
    });
    s.trophies = {};
    [a.trophies, b.trophies].forEach(function (m) {
      keysOf(m).forEach(function (tid) {
        var tp = m[tid], cur = s.trophies[tid];
        if (!cur) { s.trophies[tid] = JSON.parse(JSON.stringify(tp)); }
        else if (tp.x < cur.x || (tp.x === cur.x && tp.y < cur.y)) { cur.x = tp.x; cur.y = tp.y; }
      });
    });
    s.adj = maxPairs(a.adj, b.adj);
    s.base = maxPairs(a.base, b.base);
    return s;
  }

  // ---- 操作 ----
  function addAudio(s, day, dev) {
    s.audio[day] = s.audio[day] || {};
    s.audio[day][dev] = num(s.audio[day][dev]) + 1;
  }
  function audioTotal(s, day) { return sumVals(s.audio[day]); }
  function totalAudioAllDays(s) {
    var total = 0;
    keysOf(s.audio).forEach(function (d) { total += sumVals(s.audio[d]); });
    return total;
  }
  function setEarned(s, day, n) {
    n = num(n);
    if (n > num(s.earned[day])) { s.earned[day] = n; return true; }
    return false;
  }
  function invest(s, route, price, dev) {
    if (!ID_RE.test(route) || derive(s).rawBank < price) return false;
    s.invests[route] = s.invests[route] || {};
    var cur = s.invests[route][dev] || [0, 0];
    s.invests[route][dev] = [cur[0] + 1, cur[1] + price];
    return true;
  }
  function renovate(s, dev) {
    if (derive(s).renovated) return false;
    return invest(s, 'renovate', CONFIG.RENOVATE_PRICE, dev);
  }
  function buyHouse(s, dev) {
    var d = derive(s);
    if (d.houses.length + d.unplacedHouses >= MAX_HOUSES) return false;
    return invest(s, 'house', CONFIG.HOUSE_PRICE, dev);
  }
  var TOO_CLOSE = CAT.TOO_CLOSE;
  function canPlaceHouseAt(s, x, y) {
    x = Number(x); y = Number(y);
    if (!isFinite(x) || !isFinite(y) || x < CAT.PLACE_BOUNDS.minX || y < CAT.PLACE_BOUNDS.minY || x > CAT.PLACE_BOUNDS.maxX || y > CAT.PLACE_BOUNDS.maxY) return false;
    var ids = keysOf(s.houses);
    for (var i = 0; i < ids.length; i++) {
      var q = s.houses[ids[i]];
      if (q.x === undefined) continue;
      var ex = (q.x - x) / TOO_CLOSE.dx, ey = (q.y - y) / TOO_CLOSE.dy;
      if (ex * ex + ey * ey < 1) return false;
    }
    return true;
  }
  function placeHouse(s, kind, id, o, pos) {
    var d = derive(s);
    if (!ID_RE.test(id) || s.houses[id] || d.unplacedHouses < 1 || d.houses.length >= MAX_HOUSES) return false;
    var p;
    if (pos) {
      if (!canPlaceHouseAt(s, pos.x, pos.y)) return false;
      p = { x: Math.round(pos.x), y: Math.round(pos.y) };
    } else {
      p = placeAt(d.houses.length, id);
      var tries = 0;
      while (!canPlaceHouseAt(s, p.x, p.y) && tries < 20) {
        tries++;
        p = placeAt(d.houses.length + tries, id + '_' + tries);
      }
    }
    s.houses[id] = { k: ID_RE.test(kind || '') ? kind : 'hut', o: num(o), x: p.x, y: p.y };
    return true;
  }
  function investPop(s, dev) { return invest(s, 'pop', CONFIG.INVEST_POP_PRICE, dev); }
  function investFort(s, dev) { return invest(s, 'fort', CONFIG.INVEST_FORT_PRICE, dev); }
  function recruit(s, dev) { return invest(s, 'recruit', CONFIG.RECRUIT_PRICE || 1, dev); }
  function buyPalisade(s, dev) {
    var d = derive(s);
    if (d.palisades.length + d.unplacedPalisades >= MAX_PALISADES) return false;
    return invest(s, 'palisade', CONFIG.PALISADE_PRICE || 1, dev);
  }
  function canPlacePalisadeAt(s, x, y) {
    x = Number(x); y = Number(y);
    if (!isFinite(x) || !isFinite(y) || x < 200 || y < 1400 || x > 9800 || y > 9600) return false;
    var ids = keysOf(s.palisades);
    for (var i = 0; i < ids.length; i++) {
      var p = s.palisades[ids[i]];
      var dx = p.x - x, dy = p.y - y;
      if (dx * dx + dy * dy < 320 * 320) return false;
    }
    return true;
  }
  function placePalisade(s, id, o, pos) {
    var d = derive(s);
    if (!ID_RE.test(id) || s.palisades[id] || d.unplacedPalisades < 1 || d.palisades.length >= MAX_PALISADES) return false;
    var p;
    if (pos) {
      if (!canPlacePalisadeAt(s, pos.x, pos.y)) return false;
      p = { x: Math.round(pos.x), y: Math.round(pos.y) };
    } else {
      var idx = d.palisades.length;
      var ang = (idx / Math.max(8, MAX_PALISADES)) * Math.PI * 2 + 0.35;
      p = {
        x: Math.round(5000 + Math.cos(ang) * 3400),
        y: Math.round(5200 + Math.sin(ang) * 3000)
      };
      var tries = 0;
      while (!canPlacePalisadeAt(s, p.x, p.y) && tries < 16) {
        tries++;
        ang += 0.32;
        p = { x: Math.round(5000 + Math.cos(ang) * (3200 + (tries % 3) * 450)), y: Math.round(5200 + Math.sin(ang) * (2800 + (tries % 3) * 400)) };
      }
    }
    s.palisades[id] = { o: num(o), x: p.x, y: p.y };
    return true;
  }

  function placeTrophy(s, id, o, pos) {
    var d = derive(s);
    if (!ID_RE.test(id) || s.trophies[id] || d.unplacedHelmets < 1 || d.trophies.length >= MAX_TROPHIES) return false;
    var p = pos && isFinite(pos.x) && isFinite(pos.y)
      ? { x: Math.min(CAT.TROPHY.MAX, Math.max(CAT.TROPHY.MIN, Math.round(pos.x))), y: Math.min(CAT.TROPHY.MAX, Math.max(CAT.TROPHY.MIN, Math.round(pos.y))) }
      : { x: CAT.TROPHY.ORIGIN.x + ((d.trophies.length % CAT.TROPHY.PER_ROW) * CAT.TROPHY.STEP.x), y: CAT.TROPHY.ORIGIN.y + (Math.floor(d.trophies.length / CAT.TROPHY.PER_ROW) * CAT.TROPHY.STEP.y) };
    s.trophies[id] = { k: 'bronze_helmet', o: num(o), x: p.x, y: p.y };
    return true;
  }

  // 戰鬥結算（守城看堅固度、外攻看人口；傷亡係戰報數字，不扣減真實人口）
  function resolveRaid(s, opts) {
    opts = opts || {};
    var d = derive(s);
    var type = opts.type === 'expedition' ? 'expedition' : 'defend';
    var ourPow = type === 'expedition' ? d.atkPower : d.defPower;
    var enemyPow = num(opts.enemyPow || Math.max(RAID.MIN_ENEMY_POWER, Math.round(ourPow * (RAID.ENEMY_BASE + (hash01(String(opts.id || Date.now())) * RAID.ENEMY_SPREAD)))));
    var victory = ourPow >= enemyPow ? 1 : 0;
    var repelled = Math.min(enemyPow, Math.max(1, Math.round(ourPow * RAID.REPEL_RATIO)));
    // 人口高但堅固度低時傷亡明顯較高
    var gap = Math.max(0, enemyPow - d.sturdiness * RAID.GAP_STURDINESS);
    var vuln = d.population / (d.sturdiness + RAID.VULN_OFFSET);
    var casualties = Math.min(d.population, Math.max(0, Math.round((gap * RAID.GAP_WEIGHT + (victory ? 0 : RAID.DEFEAT_EXTRA)) * vuln)));
    var id = ID_RE.test(opts.id || '') ? opts.id : 'r_' + Date.now();
    if (s.raids[id]) return null;
    var rec = {
      t: num(opts.t || Date.now()),
      type: type,
      enemy: typeof opts.enemy === 'string' ? opts.enemy.slice(0, 24) : '山嶺鄰邦',
      enemyPow: enemyPow,
      ourPow: ourPow,
      repelled: repelled,
      casualties: casualties,
      victory: victory,
      audioCnt: num(opts.audioCnt),
      reviewCnt: num(opts.reviewCnt),
      newCnt: num(opts.newCnt),
    };
    s.raids[id] = rec;
    return rec;
  }

  function adjust(s, dev, plus, minus) {
    var cur = s.adj[dev] || [0, 0];
    s.adj[dev] = [cur[0] + num(plus), cur[1] + num(minus)];
  }
  function newEpoch(s, ep, fn) {
    var c = JSON.parse(JSON.stringify(s));
    if (fn) fn(c);
    c.ep = Math.max(num(ep), s.ep + 1);
    return c;
  }
  function stableStringify(x) {
    if (Array.isArray(x)) return '[' + x.map(stableStringify).join(',') + ']';
    if (x && typeof x === 'object') return '{' + Object.keys(x).sort().map(function (k) { return JSON.stringify(k) + ':' + stableStringify(x[k]); }).join(',') + '}';
    return JSON.stringify(x);
  }
  function equal(a, b) { return stableStringify(a) === stableStringify(b); }

  return {
    SCHEMA: SCHEMA, STARTER: STARTER, MAX_HOUSES: MAX_HOUSES, MAX_TROPHIES: MAX_TROPHIES, MAX_PALISADES: MAX_PALISADES,
    CONFIG: CONFIG, CATALOG: CAT, MIGRATIONS: MIGRATIONS, START_POS: START_POS, TOO_CLOSE: TOO_CLOSE,
    placeAt: placeAt, canPlaceHouseAt: canPlaceHouseAt, canPlacePalisadeAt: canPlacePalisadeAt,
    emptyState: emptyState, normalize: normalize, clean: clean, derive: derive, merge: merge, equal: equal,
    addAudio: addAudio, audioTotal: audioTotal, totalAudioAllDays: totalAudioAllDays,
    setEarned: setEarned,
    renovate: renovate, buyHouse: buyHouse, placeHouse: placeHouse, investPop: investPop, investFort: investFort,
    recruit: recruit, buyPalisade: buyPalisade, placePalisade: placePalisade,
    invest: invest, placeTrophy: placeTrophy, resolveRaid: resolveRaid,
    adjust: adjust, newEpoch: newEpoch,
  };
});
