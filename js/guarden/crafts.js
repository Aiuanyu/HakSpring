// Guarden 共用合成紀錄（同步欄位 `guarden`）：加工、合成都記在這，跨玩法共用（庭院現在用，Nation 之後接）。
//
// 資料：{ v: 1, crafts: { 合成id: { r: 配方id, t: 時間（毫秒） } } }
//   合成 id＝裝置 id ＋ 流水號（例 d3k9x2_1）。合併：聯集；同一個 id 取 t 較早（交換、結合、冪等）。
//   庫存毋存，由庭院帳本个 derive(s, crafts) 推算：產出（收成、開獎、名產…）− 這裡用掉个材料；加工个等待由 t ＋ 配方 wait 推算。
//   兩台離線時拿同一批材料各合成一次：同步後庫存會變負，做出來个東西照留（只加不收），倉庫顯示 0、補回來以前毋能再用該材料。
//
// 版本保護（比照庭院）：本機認得个版本 v=1；碰著較新版本（v > 1）个資料毋讀、毋改、毋推，等使用者更新網站。
//   升級前原始資料備份到 localStorage `guardenCraftsBackup-v<舊版>-<時間>`，留最近 3 份（目前 v1 無升級步驟，機制先備好）。
// 純函式（clean／normalize／merge／check／craftPure）無 DOM，Node 摎瀏覽器都做得用；瀏覽器端另外登記成隱藏玩法 `guarden`。
(function (root, factory) {
  var isNode = typeof module === 'object' && module.exports;
  var api = factory(root, isNode ? require('../garden/garden-data.js') : null, isNode ? require('../garden/garden-catalog.js') : null);
  if (isNode) module.exports = api;
  else root.guardenCrafts = api;
})(typeof window !== 'undefined' ? window : this, function (root, nodeGD, nodeCAT) {
  'use strict';

  var SCHEMA = 1;
  var KEY = 'guardenCrafts';
  var BACKUP_PREFIX = 'guardenCraftsBackup-';
  var MAX_CRAFTS = 5000;
  var ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
  var NUM_MAX = 10000000000000;

  function GD() { return nodeGD || root.hakfaGardenData; }
  function CAT() { return nodeCAT || root.hakfaGardenCatalog; }
  function num(x) { x = Number(x); if (!isFinite(x) || x < 0) return 0; return Math.min(Math.floor(x), NUM_MAX); }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }

  // 升級步驟（目前無；往後 v1→v2 加在這，格式同 garden-data.js 个 MIGRATIONS）
  var MIGRATIONS = [];

  function emptyCrafts() { return { v: SCHEMA, crafts: {} }; }

  function clean(raw) {
    var s = emptyCrafts();
    var m = isObj(raw) && isObj(raw.crafts) ? raw.crafts : {};
    Object.keys(m).slice(0, MAX_CRAFTS).forEach(function (id) {
      var q = m[id];
      if (ID_RE.test(id) && isObj(q) && ID_RE.test(q.r || '')) s.crafts[id] = { r: q.r, t: num(q.t) };
    });
    return s;
  }

  // 回傳 { state, from, to, steps, newer }；newer：資料比這支程式認得个新→ state 為 null，毋碰
  function normalize(raw) {
    if (!isObj(raw)) return { state: emptyCrafts(), from: SCHEMA, to: SCHEMA, steps: [], newer: false };
    var v = raw.v === undefined ? 1 : num(raw.v), from = v, cur = raw, steps = [];
    if (v > SCHEMA) return { state: null, from: v, to: v, steps: [], newer: true };
    while (v < SCHEMA) {
      var step = MIGRATIONS.filter(function (m) { return m.from === v; })[0];
      if (!step) break;
      cur = step.run(cur);
      steps.push({ from: step.from, to: step.to, describe: step.describe });
      v = step.to;
    }
    return { state: clean(cur), from: from, to: v, steps: steps, newer: false };
  }

  // 合併：聯集；同一個 id 取 (t, r) 較小者（全序：交換、結合、冪等）
  function merge(a, b) {
    var out = emptyCrafts();
    [a, b].forEach(function (x) {
      Object.keys((x && x.crafts) || {}).forEach(function (id) {
        var q = x.crafts[id], cur = out.crafts[id];
        if (!cur || q.t < cur.t || (q.t === cur.t && q.r < cur.r)) out.crafts[id] = { r: q.r, t: q.t };
      });
    });
    return out;
  }
  function stable(x) {
    if (Array.isArray(x)) return '[' + x.map(stable).join(',') + ']';
    if (x && typeof x === 'object') return '{' + Object.keys(x).sort().map(function (k) { return JSON.stringify(k) + ':' + stable(x[k]); }).join(',') + '}';
    return JSON.stringify(x);
  }
  function equal(a, b) { return stable(a) === stable(b); }

  // 這個配方現在做得無？gs＝庭院帳本；cs＝合成紀錄；month 無傳就由 now 算（本地時間）
  // 回傳 { ok:true } 抑 { ok:false, reason:'unknown'|'month'|'missing', missing?:{物品:欠數} }
  function check(gs, cs, recipeId, now, month) {
    var rc = CAT().RECIPES[recipeId];
    if (!rc) return { ok: false, reason: 'unknown' };
    now = now === undefined ? Date.now() : num(now);
    var mo = month === undefined ? new Date(now).getMonth() + 1 : month;
    if (rc.months && rc.months.indexOf(mo) < 0) return { ok: false, reason: 'month', months: rc.months.slice() };
    var wh = GD().derive(gs, cs, now).warehouse, missing = {}, bad = false;
    Object.keys(rc.in).forEach(function (it) {
      var lack = rc.in[it] - (wh[it] || 0);
      if (lack > 0) { missing[it] = lack; bad = true; }
    });
    return bad ? { ok: false, reason: 'missing', missing: missing } : { ok: true };
  }

  function nextId(cs, dev) { // 這台裝置已有个最大流水號加一
    var pre = dev + '_', max = 0;
    Object.keys(cs.crafts).forEach(function (id) {
      if (id.indexOf(pre) === 0 && /^\d+$/.test(id.slice(pre.length))) max = Math.max(max, Number(id.slice(pre.length)));
    });
    return pre + (max + 1);
  }

  // 做一次（直接改 cs）：檢查材料、限定月份，通過才記。回傳 { ok:true, id } 抑 { ok:false, reason, missing? }
  function craftPure(gs, cs, recipeId, now, dev, month) {
    if (!ID_RE.test(dev || '')) return { ok: false, reason: 'dev' };
    now = now === undefined ? Date.now() : num(now);
    var c = check(gs, cs, recipeId, now, month);
    if (!c.ok) return c;
    if (Object.keys(cs.crafts).length >= MAX_CRAFTS) return { ok: false, reason: 'full' };
    var id = nextId(cs, dev);
    if (!ID_RE.test(id)) return { ok: false, reason: 'dev' };
    cs.crafts[id] = { r: recipeId, t: now };
    return { ok: true, id: id };
  }

  // ---- 瀏覽器端：本機儲存、同步介面、登記成隱藏玩法 ----
  var state = emptyCrafts(), newerFlag = false, loaded = false;

  function backupRaw(raw, from) {
    try {
      localStorage.setItem(BACKUP_PREFIX + 'v' + from + '-' + Date.now(), JSON.stringify(raw));
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(BACKUP_PREFIX) === 0) keys.push(k); }
      keys.sort();
      while (keys.length > 3) localStorage.removeItem(keys.shift());
    } catch (e) { /* 備份失敗毋阻擋 */ }
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 無法存就算 */ } }
  function load() {
    loaded = true;
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
    var res = normalize(raw);
    if (res.newer) { newerFlag = true; state = emptyCrafts(); return; }
    state = res.state;
    if (res.steps.length) { backupRaw(raw, res.from); save(); } // 升級前先備份，再寫新格式
  }
  function ensure() { if (!loaded) load(); }

  // 通知庭院重算倉庫（庭院先載入就用它个介面；無庭院就算了）
  function notifyGarden() {
    try { if (root.hakfaGarden && root.hakfaGarden.recompute) root.hakfaGarden.recompute(); } catch (e) { /* 無 */ }
    try { if (typeof root.triggerCloudSync === 'function') root.triggerCloudSync(); } catch (e) { /* 同步失敗毋影響遊戲 */ }
  }

  function exportForSync() {
    ensure();
    if (newerFlag) return null;
    return JSON.parse(JSON.stringify(state));
  }
  function mergeIncoming(raw) {
    ensure();
    if (!isObj(raw)) return { skipped: true, pushNeeded: false };
    if (newerFlag) return { skipped: true, pushNeeded: false };
    var res = normalize(raw);
    if (res.newer) { newerFlag = true; return { skipped: true, pushNeeded: false }; } // 雲端係較新版本，這台毋碰
    var merged = merge(state, res.state), changed = !equal(merged, state);
    state = merged;
    if (changed) {
      save();
      try { if (root.hakfaGarden && root.hakfaGarden.recompute) root.hakfaGarden.recompute(); } catch (e) { /* 無 */ }
    }
    return { skipped: false, pushNeeded: !equal(merged, res.state) };
  }

  // 做一次加工／合成。回傳 { ok, id } 抑 { ok:false, reason, missing? }
  function craft(recipeId, now) {
    ensure();
    if (newerFlag) return { ok: false, reason: 'newer' };
    var g = root.hakfaGarden;
    if (!g || !g.getLedger || !g.getDevice) return { ok: false, reason: 'nogarden' };
    var res = craftPure(g.getLedger(), state, recipeId, now, g.getDevice());
    if (res.ok) { save(); notifyGarden(); }
    return res;
  }

  if (root.guardenGames && typeof root.guardenGames.register === 'function') {
    root.guardenGames.register({ id: 'guarden', hidden: true, exportForSync: exportForSync, mergeIncoming: mergeIncoming });
  }

  return {
    SCHEMA: SCHEMA, KEY: KEY, MIGRATIONS: MIGRATIONS,
    emptyCrafts: emptyCrafts, clean: clean, normalize: normalize, merge: merge, equal: equal, check: check, craftPure: craftPure,
    // 瀏覽器端
    get: function () { ensure(); return state; }, // 唯讀（給庭院 derive 用），毋好改
    craft: craft, exportForSync: exportForSync, mergeIncoming: mergeIncoming,
    isNewer: function () { ensure(); return newerFlag; }
  };
});
