// 客源翠庭院：資料結構（純函式，無 DOM、無 localStorage，Node 摎瀏覽器都做得用）
//
// 設計目標：試玩 个人，進度毋會因為「跨裝置同步」抑係「改版」前功盡棄。
//   1. 帶版本號（v）。舊版資料用 migrations 逐版升級，升級前原始資料會備份（備份由呼叫端做）。
//   2. 資料係「只增不減」个帳本（G-Counter／grow-only set）：合併＝取聯集、同一格取大值，
//      兩台裝置各自淋水、各自答題，合併後兩邊个努力都留等，毋會互相蓋掉，合併順序也毋會影響結果。
//   3. 水缸、樹个成長、種子數量都「推算」自帳本，毋直接存；改版時改推算規則就好，毋使轉換存檔。
//   4. 「紀元（ep）」：確實愛歸零抑係大改版愛重頭來，淨准許用新紀元，高紀元整包取代低紀元，
//      而且愛經使用者同意（見 MIGRATIONS 个 consent）。
//   5. 比本機認得个版本更新（v 較大）个資料，毋讀、毋改、毋推，等使用者更新網站。
//
// 帳本欄位（v6；v2 起有，v3 加 seed／位置，v4 加 t／harv／unl／unlD，v5 加 rid／sv／uns，v6 加 cut／deco／dlx）：
//   v      版本號（目前 6）
//   seed   地圖種子（整數）：地形（遠山、坡地）由它算出，毋佔儲存；合併：sv 較大者勝出，sv 一樣取較小者，所有裝置會收斂到同一座山
//   sv     v5。地圖種子版本號（重生地圖加一）；合併取較大。重生地圖毋使開新紀元，別台未同步个進度毋會被蓋掉
//   rid    v5。帳本代號（建立時隨機一次，之後永遠毋變，重生地圖毋會換）；解鎖抽籤用它，毋用地圖種子；合併取字典序較小者。v4 升上來个，等於當時个 seed 字串（現有玩家个抽籤結果毋變）
//   ep     紀元（0 起；重設／大改版才增加）
//   since  開始計算學習水滴个日期（YYYY-MM-DD；合併取較晚者，避免舊資料重複計算）
//   earned { 日期: 該日入帳滴數 }                  合併：同日取大（只增）
//   audio  { 日期: { 裝置: 完整播完个音檔擺數 } }  合併：同格取大
//   spent  { 地塊: { 裝置: 淋在該地塊个滴數 } }    合併：同格取大
//   buys   { 種類: { 裝置: [買幾粒, 花幾滴] } }    合併：同格逐項取大
//   plots  { 地塊id: { k: 樹種（見 garden-catalog.js，common＝相思樹）, o: 排序, s: 1 起始地, x, y: 位置（0~10000，種下去時決定，之後毋變）, t: 種下時間（毫秒；0＝早期種下，v4 前種个） } }
//          合併：聯集；同一塊地位置無共樣時取較小者；t 取非 0 个較小者
//   harv   { 地塊id: { 輪次: 收成時間（毫秒） } }       v4。收成綁「第幾輪」（1 起算）；合併：聯集，同一輪取較早个時間（兩台收同一輪＝同一個鍵，淨算一次）；每塊地上限 1000 輪
//   unl    { 觸發id: 樹種id }                           v4。解鎖紀錄（plant4／plant8…／ripe1／harv10／harv50／harv100）；合併：聯集，同一觸發兩邊無共樣取字母序較小者
//   unlD   { 觸發id: YYYY-MM-DD }                       v4。解鎖日期；合併：取較早个
//   uns    { 樹種id: YYYY-MM-DD }                       v5。已解鎖个樹種摎首次日期，只增不減；合併：聯集，同一樹種取較早日期。兩台對同一觸發抽著無共樣，兩種都留（unl 个觸發紀錄淨用來記「這個觸發抽過矣」）
//   cut    { 地塊id: { 輪次: [切開時間（毫秒）, 樹種k] } }   v6。「大粒」切開開獎（舊格式係單一數字，仍讀得）。只有大粒（hash(rid, 地塊, 輪次) < BIG.p）个輪次切得；k＝切開當下抽中个樹仁樹種（非 seed 獎品為 ''），之後毋變。合併：聯集，同格 t 較早个整筆勝出（同 t 取 k 較小者）
//   deco   { 放置id: { k: 物品, x, y, t: 放下時間, off: 收回時間（0＝還在） } }   v6。庭院放置个物品；id＝裝置id＋流水號。合併：聯集；同一個 id 个 off 取較大（收回矣就係收回），k、x、y、t 以 t 較早个一方為準（同 t 取字典序較小）
//   dlx    { 日期: { 腔碼: { 裝置: 次數 } } }          v6。按腔个學習次數（音檔完整播完＋答題）；合併：同格取大。腔碼 si na ha da rh zh（見 CAT.LOCAL）
//   adj    { 裝置: [加, 減] }                      開發／補償用調整，合併：逐項取大
//   base   { 日期: [復習基準, 新詞基準] }          重設當日入帳時記下，合併：逐項取大
//
// v6 推算：大粒＝hash(rid, 地塊, 輪次) < BIG.p，獎品也由同一組 hash 抽；倉庫＝收成物品（含柴）＋開獎＋加工／合成產出（等待期滿正算）＋名產（每腔 floor(次數/per)/frag 个，整數部分入倉庫、餘數係碎片）
//   −合成用掉个−放置中个（deco.off 為 0）。算出負數就顯示 0、short 記欠幾多，已做出个東西照留。合成紀錄不在這本帳本，係共用欄位 guarden（js/guarden/crafts.js），derive(s, crafts, now) 另外傳入。
//
// v4 推算（全部由帳本算出，毋存）：一塊地个「有效收成次數」H＝harv 裡輪次 ≤ 允許次數个筆數；
//   允許次數＝淋水量 P 未到打子門檻為 0，否則 floor((P − 打子門檻) / 一輪滴數) + 1；一輪滴數＝打子門檻 − 大樹門檻。
//   淨有「目前這一輪（第 H+1 輪）」打子正准收，收个就係那一輪。
//   成長階段用 P − H × 一輪滴數 算；打子時淋水停用，愛先收成。倉庫＝各地塊 H × 該樹種个物品。
//   已解鎖樹種＝uns ∪ unl 个值 ∪ 已經種下去个樹種（種著个一定算解鎖）；樹仁＝各種類購買數 ＋ 解鎖贈送（每個已解鎖樹種 1 粒）− 已種數。解鎖觸發由帳本推算，抽籤用 hash(地圖種子, 觸發id)，兩台裝置會抽著同一種。
//   樹種、價錢、門檻、觸發等數字全部在 garden-catalog.js。
(function (root, factory) {
  var cat = (typeof module === 'object' && module.exports) ? require('./garden-catalog.js') : root.hakfaGardenCatalog;
  var api = factory(cat);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.hakfaGardenData = api;
})(typeof window !== 'undefined' ? window : this, function (CAT) {
  'use strict';
  if (!CAT) throw new Error('缺 garden-catalog.js（愛在 garden-data.js 前背載入）');

  var SCHEMA = 6;
  var MAX_HARV = 1000; // 每塊地收成輪次上限
  var STARTER = 'p0';
  var MAX_PLOTS = 50;
  var MAX_KEYS = 600; // 防壞資料：任何一層 key 个上限
  var ID_RE = /^[A-Za-z0-9_-]{1,40}$/;
  var DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
  var NUM_MAX = 10000000000000; // 1e13，夠放毫秒時間戳記

  function num(x) {
    x = Number(x);
    if (!isFinite(x) || x < 0) return 0;
    return Math.min(Math.floor(x), NUM_MAX);
  }
  function isObj(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function keysOf(o) { return isObj(o) ? Object.keys(o).slice(0, MAX_KEYS) : []; }

  var START_POS = { x: 5000, y: 5000 };
  function frac(x) { return x - Math.floor(x); }
  function hash01(str) { // 確定性雜湊 → 0~1
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    return ((h >>> 0) % 10000) / 10000;
  }
  // 第 k 塊地个位置：R2 低差異序列（分佈均勻、毋會擠做伙）加一點由 id 決定个抖動，看起來係隨意種个
  function placeAt(k, id) {
    var x = frac(0.5 + k * 0.7548776662466927) + (hash01('x' + id) - 0.5) * 0.06;
    var y = frac(0.5 + k * 0.5698402909980532) + (hash01('y' + id) - 0.5) * 0.06;
    x = Math.min(0.94, Math.max(0.06, x)); y = Math.min(0.94, Math.max(0.06, y));
    return { x: Math.round(x * 10000), y: Math.round(y * 10000) };
  }

  function emptyState(day, seed) {
    var plots = {};
    plots[STARTER] = { k: 'common', o: 0, s: 1, x: START_POS.x, y: START_POS.y, t: 0 };
    return { v: SCHEMA, ep: 0, seed: num(seed), since: DAY_RE.test(day || '') ? day : '', earned: {}, audio: {}, spent: {}, buys: {}, plots: plots, adj: {}, base: {}, harv: {}, unl: {}, unlD: {}, uns: {}, rid: '', sv: 0, cut: {}, deco: {}, dlx: {} };
  }

  // ---- 清洗：把任何來源个 v2 資料變成合法个 v2（型態、範圍、key 格式） ----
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
    keysOf(raw.spent).forEach(function (p) {
      if (!ID_RE.test(p) || !isObj(raw.spent[p])) return;
      s.spent[p] = {};
      keysOf(raw.spent[p]).forEach(function (dev) { if (ID_RE.test(dev)) s.spent[p][dev] = num(raw.spent[p][dev]); });
    });
    keysOf(raw.buys).forEach(function (k) {
      if (!ID_RE.test(k) || !isObj(raw.buys[k])) return;
      s.buys[k] = {};
      keysOf(raw.buys[k]).forEach(function (dev) {
        var a = raw.buys[k][dev];
        if (ID_RE.test(dev) && Array.isArray(a)) s.buys[k][dev] = [num(a[0]), num(a[1])];
      });
    });
    var plotIds = keysOf(raw.plots).filter(function (id) { return ID_RE.test(id) && isObj(raw.plots[id]); });
    s.plots = {};
    plotIds.slice(0, MAX_PLOTS * 4).forEach(function (id) {
      var q = raw.plots[id];
      s.plots[id] = { k: ID_RE.test(q.k || '') ? q.k : 'common', o: num(q.o), t: num(q.t) };
      if (q.s) s.plots[id].s = 1;
      if (isFinite(Number(q.x)) && isFinite(Number(q.y)) && q.x !== null && q.y !== null) {
        s.plots[id].x = Math.min(10000, num(q.x)); s.plots[id].y = Math.min(10000, num(q.y));
      }
    });
    if (!s.plots[STARTER]) s.plots[STARTER] = { k: 'common', o: 0, s: 1, x: START_POS.x, y: START_POS.y, t: 0 };
    keysOf(raw.harv).forEach(function (p) {
      if (!ID_RE.test(p) || !isObj(raw.harv[p])) return;
      s.harv[p] = {};
      Object.keys(raw.harv[p]).forEach(function (r) {
        if (/^[1-9]\d{0,5}$/.test(r) && Number(r) <= MAX_HARV && Object.keys(s.harv[p]).length < MAX_HARV) s.harv[p][r] = num(raw.harv[p][r]);
      });
    });
    keysOf(raw.unl).forEach(function (t) { if (ID_RE.test(t) && ID_RE.test(raw.unl[t] || '')) s.unl[t] = raw.unl[t]; });
    keysOf(raw.unlD).forEach(function (t) { if (ID_RE.test(t) && DAY_RE.test(raw.unlD[t] || '')) s.unlD[t] = raw.unlD[t]; });
    keysOf(raw.uns).forEach(function (k) { if (ID_RE.test(k) && DAY_RE.test(raw.uns[k] || '')) s.uns[k] = raw.uns[k]; });
    s.rid = ID_RE.test(raw.rid || '') ? raw.rid : '';
    s.sv = num(raw.sv);
    keysOf(raw.cut).forEach(function (p) {
      if (!ID_RE.test(p) || !isObj(raw.cut[p])) return;
      s.cut[p] = {};
      Object.keys(raw.cut[p]).forEach(function (r) {
        if (/^[1-9]\d{0,5}$/.test(r) && Number(r) <= MAX_HARV && Object.keys(s.cut[p]).length < MAX_HARV) s.cut[p][r] = cutEntry(raw.cut[p][r]);
      });
    });
    keysOf(raw.deco).forEach(function (id) {
      var q = raw.deco[id];
      if (!ID_RE.test(id) || !isObj(q) || !ID_RE.test(q.k || '')) return;
      s.deco[id] = { k: q.k, x: Math.min(10000, num(q.x)), y: Math.min(10000, num(q.y)), t: num(q.t), off: num(q.off) };
    });
    keysOf(raw.dlx).forEach(function (d) {
      if (!DAY_RE.test(d) || !isObj(raw.dlx[d])) return;
      s.dlx[d] = {};
      keysOf(raw.dlx[d]).forEach(function (c) {
        if (!ID_RE.test(c) || !isObj(raw.dlx[d][c])) return;
        s.dlx[d][c] = {};
        keysOf(raw.dlx[d][c]).forEach(function (dev) { if (ID_RE.test(dev)) s.dlx[d][c][dev] = num(raw.dlx[d][c][dev]); });
      });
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

  // ---- 版本升級 ----
  // 每一步：{ from, to, consent, describe, run(raw, ctx) }。
  //   consent:true ＝會改變使用者看得著个內容（大轉換），愛使用者同意正做；呼叫端愛先備份、再問。
  //   consent:false ＝淨補欄位／等值轉換，免問（但仍會備份）。
  // 往後改版：在這加一步，並把 SCHEMA 加一。舊資料永遠留等備份，毋會當場覆蓋。
  var MIGRATIONS = [
    {
      from: 1, to: 2, consent: false,
      describe: '改成「帳本」結構，跨裝置同步毋會互相蓋掉；水缸、樹、種子數量維持原樣',
      run: function (raw, ctx) {
        var dev = ctx.dev, day = ctx.day;
        var s = emptyState(day);
        var plots = Array.isArray(raw.plots) && raw.plots.length ? raw.plots : [{ k: 'common', n: num(raw.poured) }];
        var extra = plots.length - 1;
        var seedsOwned = num(raw.seeds && raw.seeds.common);
        var poured = 0;
        plots.forEach(function (q, i) {
          var id = i === 0 ? STARTER : 'L' + dev + '_' + i;
          var n = num(q && q.n);
          poured += n;
          if (i > 0) s.plots[id] = { k: 'common', o: i };
          s.spent[id] = {}; s.spent[id][dev] = n;
        });
        var count = seedsOwned + extra;
        if (count > 0) s.buys.common = (function () { var o = {}; o[dev] = [count, count * 10]; return o; })();
        // 等值轉換：讓推算出來个水缸 = 舊个 bank
        s.adj[dev] = [num(raw.bank) + poured + count * 10, 0];
        return s;
      }
    },
    {
      from: 2, to: 3, consent: false,
      describe: '庭院改成臺灣北部丘陵地形：加地圖種子，每塊地有位置（原本个樹、水缸、種子毋變）',
      run: function (raw, ctx) {
        var s = JSON.parse(JSON.stringify(raw));
        s.seed = num(s.seed) || num(ctx.seed) || 1;
        var ids = keysOf(s.plots).sort(function (a, b) {
          var oa = num(s.plots[a].o), ob = num(s.plots[b].o);
          return oa - ob || (a < b ? -1 : a > b ? 1 : 0);
        });
        var k = 0;
        ids.forEach(function (id) {
          var q = s.plots[id];
          if (id === STARTER) { q.x = START_POS.x; q.y = START_POS.y; return; }
          k++;
          if (q.x === undefined || q.y === undefined) { var p = placeAt(k, id); q.x = p.x; q.y = p.y; }
        });
        return s;
      }
    },
    {
      from: 3, to: 4, consent: false,
      describe: '加樹種、收成紀錄、解鎖紀錄、種下時間（原本个樹、水缸、種子毋變；舊樹一律係相思樹）',
      run: function (raw) {
        var s = JSON.parse(JSON.stringify(raw));
        keysOf(s.plots).forEach(function (id) { if (isObj(s.plots[id]) && s.plots[id].t === undefined) s.plots[id].t = 0; });
        s.harv = isObj(s.harv) ? s.harv : {};
        s.unl = isObj(s.unl) ? s.unl : {};
        s.unlD = isObj(s.unlD) ? s.unlD : {};
        return s;
      }
    },
    {
      from: 4, to: 5, consent: false,
      describe: '解鎖改成只增不收（兩台裝置抽著無共樣，兩種都留）；加帳本代號、地圖種子版本號（已經解鎖个樹種、樹仁、種个樹毋會少）',
      run: function (raw, ctx) {
        var s = JSON.parse(JSON.stringify(raw)), day0 = DAY_RE.test((ctx && ctx.day) || '') ? ctx.day : (DAY_RE.test(s.since || '') ? s.since : '1970-01-01');
        s.uns = isObj(s.uns) ? s.uns : {};
        s.buys = isObj(s.buys) ? s.buys : {};
        var count = {};
        keysOf(s.unl).forEach(function (t) {
          var k = s.unl[t];
          if (!ID_RE.test(k || '')) return;
          var d = DAY_RE.test((s.unlD && s.unlD[t]) || '') ? s.unlD[t] : day0;
          if (!s.uns[k] || d < s.uns[k]) s.uns[k] = d;
          count[k] = (count[k] || 0) + 1;
        });
        // v4 每個解鎖紀錄送 1 粒，v5 每個樹種送 1 粒：重複个補回來（免費樹仁，固定裝置名，兩台升級結果一樣，合併取大毋會加倍）
        Object.keys(count).forEach(function (k) {
          if (count[k] < 2) return;
          s.buys[k] = isObj(s.buys[k]) ? s.buys[k] : {};
          var cur = Array.isArray(s.buys[k].mig5) ? s.buys[k].mig5 : [0, 0];
          s.buys[k].mig5 = [Math.max(num(cur[0]), count[k] - 1), num(cur[1])];
        });
        s.rid = ID_RE.test(s.rid || '') ? s.rid : String(num(s.seed) || num(ctx && ctx.seed) || 1); // 現有玩家抽籤結果毋變
        s.sv = num(s.sv);
        return s;
      }
    },
    {
      from: 5, to: 6, consent: false,
      describe: '加大粒切開（cut）、庭院放置物品（deco）、按腔个學習次數（dlx）；原本个樹、水缸、種子、解鎖毋變，淨增欄位',
      run: function (raw) {
        var s = JSON.parse(JSON.stringify(raw));
        s.cut = isObj(s.cut) ? s.cut : {};
        s.deco = isObj(s.deco) ? s.deco : {};
        s.dlx = isObj(s.dlx) ? s.dlx : {};
        return s;
      }
    }
  ];

  // 回傳 { state, from, to, steps, pendingConsent, newer }
  //   newer：資料比這支程式認得个新（v > SCHEMA）→ 毋碰。
  //   pendingConsent：有愛同意个升級步驟，淨有 opts.consented 為真正會執行。
  function normalize(raw, ctx, opts) {
    ctx = ctx || {}; opts = opts || {};
    if (!isObj(raw)) return { state: emptyState(ctx.day, ctx.seed), from: SCHEMA, to: SCHEMA, steps: [], pendingConsent: null, newer: false };
    var target = opts.target || SCHEMA; // 測試用：可指定目標版本
    var v = raw.v === undefined ? 1 : num(raw.v);
    if (v > target) return { state: null, from: v, to: v, steps: [], pendingConsent: null, newer: true };
    var from = v, steps = [], cur = raw;
    while (v < target) {
      var step = null;
      for (var i = 0; i < MIGRATIONS.length; i++) if (MIGRATIONS[i].from === v) step = MIGRATIONS[i];
      if (!step) break;
      if (step.consent && !opts.consented) {
        return { state: null, from: from, to: v, steps: steps, pendingConsent: step, newer: false };
      }
      cur = step.run(cur, ctx);
      steps.push({ from: step.from, to: step.to, describe: step.describe });
      v = step.to;
    }
    return { state: clean(cur), from: from, to: v, steps: steps, pendingConsent: null, newer: false };
  }

  // ---- 推算：水缸、各地塊滴數、收成、倉庫、種子數量 ----
  function sumVals(o) { var t = 0; keysOf(o).forEach(function (k) { t += num(o[k]); }); return t; }
  function stageOfP(sp, p) { // 累積滴數 → 階段 0~5
    var idx = 0;
    for (var i = 0; i < sp.stages.length; i++) if (p >= sp.stages[i]) idx = i;
    return idx;
  }
  // 一塊地个有效收成輪次：harv 裡輪次 ≤ 淋水量允許輪數个（兩台收同一輪＝同一個鍵，淨算一次）。H＝筆數
  function effRounds(sp, n, rounds) {
    var ripe = sp.stages[5], cyc = CAT.cycleOf(sp);
    var allowed = n < ripe ? 0 : Math.floor((n - ripe) / cyc) + 1;
    return Object.keys(rounds || {}).map(Number).filter(function (r) { return r <= allowed; }).sort(function (a, b) { return a - b; });
  }
  function effHarvests(sp, n, rounds) { return effRounds(sp, n, rounds).length; }

  // ---- 大粒開獎（確定性：兩台裝置算出來共樣） ----
  function hash32(str) { // FNV-1a ＋ murmur 收尾，低位元也均勻
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
    return h >>> 0;
  }
  function ridOf(s) { return s.rid || String(num(s.seed)); }
  function isBig(s, plotId, round) { return hash32(ridOf(s) + ':big:' + plotId + ':' + round) / 4294967296 < CAT.BIG.p; }
  // 這一輪个獎品（描述）：{ kind:'seed', species } | { kind:'drops', n } | { kind:'same', item, n } | { kind:'wood', n }
  //   seed 个樹種由 unlockedIds（已解鎖樹種，排序後）按 hash 挑；same 个物品由該地塊樹種个物品清單按 hash 挑
  function prizeOf(s, plotId, round, kind, unlockedIds) {
    var prizes = CAT.BIG.prizes, total = 0;
    prizes.forEach(function (p) { total += p.w; });
    var r = hash32(ridOf(s) + ':prize:' + plotId + ':' + round) / 4294967296 * total, pz = prizes[prizes.length - 1];
    for (var i = 0; i < prizes.length; i++) { r -= prizes[i].w; if (r < 0) { pz = prizes[i]; break; } }
    var h2 = hash32(ridOf(s) + ':pick:' + plotId + ':' + round);
    if (pz.kind === 'seed') {
      var cands = (unlockedIds || []).filter(function (k) { return CAT.SPECIES[k]; }).sort();
      return { kind: 'seed', species: cands.length ? cands[h2 % cands.length] : 'common' };
    }
    if (pz.kind === 'same') {
      var its = CAT.itemsOf(CAT.species(kind));
      return { kind: 'same', item: its[h2 % its.length], n: pz.n };
    }
    return pz.kind === 'drops' ? { kind: 'drops', n: pz.n } : { kind: 'wood', n: pz.n };
  }

  // cut 个值：舊格式係數字 t，新格式係 [t, k]（k＝切開當下抽中个樹仁樹種，非 seed 獎品為 ''）。統一讀成 [t, k]
  function cutEntry(v) {
    if (Array.isArray(v)) return [num(v[0]), ID_RE.test(v[1] || '') ? v[1] : ''];
    return [num(v), ''];
  }
  // 合成紀錄可傳 { v, crafts: {id:{r,t}} } 抑直接傳 { id:{r,t} }
  function craftMap(c) {
    if (!isObj(c)) return {};
    var m = isObj(c.crafts) ? c.crafts : c, out = {};
    keysOf(m).forEach(function (id) {
      var q = m[id];
      if (isObj(q) && typeof q.r === 'string' && ID_RE.test(id)) out[id] = { r: q.r, t: num(q.t) };
    });
    return out;
  }

  // 推算全部（唯讀）。crafts：共用合成紀錄（js/guarden/crafts.js），無傳就當空个；now：毫秒（加工等待期滿正算產出），無傳用現在時間
  function derive(s, crafts, now) {
    now = now === undefined ? Date.now() : num(now);
    var earned = 0, adjPlus = 0, adjMinus = 0, pourTotal = 0, buyDrops = 0;
    keysOf(s.earned).forEach(function (d) { earned += num(s.earned[d]); });
    keysOf(s.adj).forEach(function (dev) { adjPlus += s.adj[dev][0]; adjMinus += s.adj[dev][1]; });
    var spentByPlot = {};
    keysOf(s.spent).forEach(function (p) { spentByPlot[p] = sumVals(s.spent[p]); pourTotal += spentByPlot[p]; });
    var bought = {};
    keysOf(s.buys).forEach(function (k) {
      bought[k] = 0;
      keysOf(s.buys[k]).forEach(function (dev) { bought[k] += s.buys[k][dev][0]; buyDrops += s.buys[k][dev][1]; });
    });
    var harvTotal = 0, ripeEver = false, gross = {}, used = {};
    function addTo(m, k, n) { m[k] = (m[k] || 0) + n; }
    var cutRounds = []; // 切開了个大粒：{ plot, round, kind }
    var plots = keysOf(s.plots).map(function (id) {
      var q = s.plots[id], n = spentByPlot[id] || 0, sp = CAT.species(q.k);
      var rounds = effRounds(sp, n, s.harv && s.harv[id]), h = rounds.length, p = n - h * CAT.cycleOf(sp);
      harvTotal += h;
      if (n >= sp.stages[5]) ripeEver = true;
      if (h > 0) {
        CAT.itemsOf(sp).forEach(function (it) { addTo(gross, it, h); });
        Object.keys(CAT.HARVEST_EXTRA).forEach(function (it) { addTo(gross, it, h * CAT.HARVEST_EXTRA[it]); });
      }
      var bigs = [];
      rounds.forEach(function (r) {
        var big = isBig(s, id, r), cutT = s.cut && s.cut[id] ? s.cut[id][r] : undefined;
        // 切開过个就算（切个當下係大粒；之後帳本代號合併收斂也毋會反悔）
        if (cutT !== undefined) { cutRounds.push({ plot: id, round: r, kind: q.k, k: cutEntry(cutT)[1] }); bigs.push({ round: r, cut: true }); }
        else if (big) bigs.push({ round: r, cut: false });
      });
      return { id: id, k: q.k, o: q.o, s: !!q.s, n: n, x: q.x, y: q.y, t: q.t || 0, h: h, p: p, stage: stageOfP(sp, p), bigs: bigs };
    }).sort(function (a, b) { return a.o - b.o || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0); });
    var planted = {};
    plots.forEach(function (q) { if (!q.s) planted[q.k] = (planted[q.k] || 0) + 1; });
    // 解鎖贈送：每個解鎖紀錄送 1 粒該樹種个樹仁（同步後兩個觸發抽著同一種，就係多送一粒）
    // 已解鎖＝uns ∪ unl 个值 ∪ 已種下去个樹種；贈送＝每個「明確解鎖」个樹種 1 粒（淨靠種著个毋送）
    var gifts = {}, unlocked = { common: 1 };
    keysOf(s.uns).forEach(function (k) { gifts[k] = 1; unlocked[k] = 1; });
    keysOf(s.unl).forEach(function (t) { gifts[s.unl[t]] = 1; unlocked[s.unl[t]] = 1; });
    plots.forEach(function (q) { unlocked[q.k] = 1; });
    delete gifts.common;
    var unlockedList = Object.keys(unlocked).sort();
    // 大粒獎品
    var prizeSeeds = {}, prizeDrops = 0, prizes = [];
    cutRounds.forEach(function (c) {
      var pz = prizeOf(s, c.plot, c.round, c.kind, unlockedList);
      if (pz.kind === 'seed' && c.k) pz.species = c.k; // 切開當下記下个樹種：之後解鎖新樹種毋會變；舊格式（無 k）照現況抽
      prizes.push({ plot: c.plot, round: c.round, prize: pz });
      if (pz.kind === 'seed') addTo(prizeSeeds, pz.species, 1);
      else if (pz.kind === 'drops') prizeDrops += pz.n;
      else if (pz.kind === 'same') addTo(gross, pz.item, pz.n);
      else if (pz.kind === 'wood') addTo(gross, 'wood', pz.n);
    });
    plots.forEach(function (q) {
      q.bigs.forEach(function (b) { if (b.cut) b.prize = prizes.filter(function (z) { return z.plot === q.id && z.round === b.round; })[0].prize; });
    });
    // 加工／合成：材料即時扣，產出等 wait 期滿正算
    var cm = craftMap(crafts), pendingCrafts = [];
    Object.keys(cm).forEach(function (id) {
      var c = cm[id], rc = CAT.RECIPES[c.r];
      if (!rc) return; // 毋識个配方（較新版本个）：略過
      Object.keys(rc.in).forEach(function (it) { addTo(used, it, rc.in[it]); });
      if (c.t + rc.wait <= now) Object.keys(rc.out).forEach(function (it) { addTo(gross, it, rc.out[it]); });
      else pendingCrafts.push({ id: id, r: c.r, ready: c.t + rc.wait });
    });
    pendingCrafts.sort(function (a, b) { return a.ready - b.ready || (a.id < b.id ? -1 : 1); });
    // 腔別名產：每腔累積 floor(次數 / per) 片，frag 片＝ 1 个
    var learn = {}, frags = {};
    keysOf(s.dlx).forEach(function (d) {
      keysOf(s.dlx[d]).forEach(function (c) { addTo(learn, c, sumVals(s.dlx[d][c])); });
    });
    CAT.LOCAL.codes.forEach(function (c) {
      var quarters = Math.floor((learn[c] || 0) / CAT.LOCAL.per), it = 'local_' + c;
      if (quarters >= CAT.LOCAL.frag) addTo(gross, it, Math.floor(quarters / CAT.LOCAL.frag));
      frags[it] = quarters % CAT.LOCAL.frag;
    });
    // 放置中个（off 為 0）佔著倉庫
    var placed = {};
    keysOf(s.deco).forEach(function (id) {
      var q = s.deco[id];
      if (q.off === 0 && CAT.ITEMS[q.k]) { addTo(used, q.k, 1); addTo(placed, q.k, 1); }
    });
    // 倉庫＝產出 − 用掉；算出負數（兩台離線時拿同一批材料各做一次）顯示 0，欠數記 short；已做出个東西照留
    var warehouse = {}, short = {};
    var itemKeys = {};
    Object.keys(gross).concat(Object.keys(used)).forEach(function (k) { itemKeys[k] = 1; });
    Object.keys(itemKeys).forEach(function (k) {
      var v = (gross[k] || 0) - (used[k] || 0);
      if (v > 0) warehouse[k] = v; else if (v < 0) short[k] = -v;
    });
    var seeds = {}, kinds = {};
    [bought, gifts, prizeSeeds, planted].forEach(function (m) { Object.keys(m).forEach(function (k) { kinds[k] = 1; }); });
    Object.keys(kinds).forEach(function (k) { seeds[k] = Math.max(0, (bought[k] || 0) + (gifts[k] || 0) + (prizeSeeds[k] || 0) - (planted[k] || 0)); });
    // 兩台同時花水可能花超過：內部可為負，之後入帳會補回；對外顯示毋會低過 0
    var rawBank = earned + adjPlus - adjMinus - pourTotal - buyDrops + prizeDrops;
    return {
      bank: Math.max(0, rawBank), rawBank: rawBank, earnedTotal: earned + adjPlus - adjMinus, plots: plots, seeds: seeds,
      harvTotal: harvTotal, warehouse: warehouse, short: short, frags: frags, learn: learn, placed: placed, prizes: prizes, prizeDrops: prizeDrops,
      pendingCrafts: pendingCrafts, gifts: gifts, ripeEver: ripeEver, unlocked: unlockedList
    };
  }

  // ---- 解鎖：觸發條件由帳本推算，抽籤確定性（hash(地圖種子, 觸發id)），month／day 由呼叫端傳入（純函式，毋讀時鐘） ----
  function triggerMet(t, d) {
    if (t.kind === 'plant') return d.plots.length >= t.n;
    if (t.kind === 'ripe') return d.ripeEver || d.harvTotal >= 1;
    if (t.kind === 'harv') return d.harvTotal >= t.n;
    return false;
  }
  // 條件達成、但帳本還無記錄个觸發 id（照目錄順序）
  function pendingTriggers(s) {
    var d = derive(s);
    return CAT.TRIGGERS.filter(function (t) { return !s.unl[t.id] && triggerMet(t, d); }).map(function (t) { return t.id; });
  }
  // 從「還無解鎖、且本月抽得著」个樹種裡，依級別權重抽一種；無可抽回傳 ''
  function drawSpecies(key, trigId, unlockedIds, month) { // key：帳本代號 rid（舊測試可傳數字種子）
    var cands = Object.keys(CAT.SPECIES).sort().filter(function (id) {
      return unlockedIds.indexOf(id) < 0 && CAT.inSeason(CAT.SPECIES[id], month);
    });
    if (!cands.length) return '';
    var total = 0;
    cands.forEach(function (id) { total += CAT.TIERS[CAT.SPECIES[id].tier].weight; });
    var r = hash32(String(key) + ':' + trigId) / 4294967296 * total;
    for (var i = 0; i < cands.length; i++) {
      r -= CAT.TIERS[CAT.SPECIES[cands[i]].tier].weight;
      if (r < 0) return cands[i];
    }
    return cands[cands.length - 1];
  }
  // 把達成但未記錄个觸發抽籤、寫進 unl／unlD（直接改 s）；回傳這次新解鎖 [{ trigger, species }]。冪等。
  function applyUnlocks(s, month, day) {
    var pend = pendingTriggers(s), out = [];
    if (!pend.length) return out;
    var unlocked = derive(s).unlocked.slice();
    pend.forEach(function (tid) {
      if (keysOf(s.unl).length >= MAX_KEYS) return;
      var sp = drawSpecies(s.rid || String(num(s.seed)), tid, unlocked, month);
      if (!sp) return; // 本月無可抽（例如淨剩限定樹）：留等，之後再抽
      s.unl[tid] = sp;
      var dd = DAY_RE.test(day || '') ? day : '1970-01-01';
      if (DAY_RE.test(day || '')) s.unlD[tid] = day;
      if (!s.uns[sp] || dd < s.uns[sp]) s.uns[sp] = dd;
      unlocked.push(sp);
      out.push({ trigger: tid, species: sp });
    });
    return out;
  }
  // 這種樹仁現在換得著無：愛已解鎖（common 永遠解鎖），而且限定樹愛在該月
  function canBuy(s, kind, month) {
    var sp = CAT.SPECIES[kind];
    return !!sp && derive(s).unlocked.indexOf(kind) >= 0 && CAT.inSeason(sp, month);
  }

  // ---- 合併：交換律、結合律、冪等 ----
  function maxMap2(a, b) { // { x: { y: n } }
    var out = {};
    [a, b].forEach(function (m) {
      keysOf(m).forEach(function (x) {
        out[x] = out[x] || {};
        keysOf(m[x]).forEach(function (y) { out[x][y] = Math.max(out[x][y] || 0, m[x][y]); });
      });
    });
    return out;
  }
  function maxPairs(a, b) { // { x: [p, q] }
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
    if (a.ep !== b.ep) return JSON.parse(JSON.stringify(a.ep > b.ep ? a : b)); // 高紀元整包取代
    var s = emptyState('');
    s.ep = a.ep;
    s.since = a.since > b.since ? a.since : b.since;
    // 地圖種子：sv（版本號）較大者勝出；一樣就取較小个，收斂到同一座山
    s.sv = Math.max(a.sv || 0, b.sv || 0);
    var sa = (a.sv || 0) === s.sv ? a.seed : 0, sb = (b.sv || 0) === s.sv ? b.seed : 0;
    s.seed = sa && sb ? Math.min(sa, sb) : (sa || sb || a.seed || b.seed);
    s.rid = a.rid && b.rid ? (a.rid < b.rid ? a.rid : b.rid) : (a.rid || b.rid || ''); // 帳本代號：取字典序較小者
    s.earned = {};
    [a.earned, b.earned].forEach(function (m) { keysOf(m).forEach(function (d) { s.earned[d] = Math.max(s.earned[d] || 0, m[d]); }); });
    s.audio = maxMap2(a.audio, b.audio);
    s.spent = maxMap2(a.spent, b.spent);
    s.buys = {};
    var kinds = {};
    keysOf(a.buys).concat(keysOf(b.buys)).forEach(function (k) { kinds[k] = 1; });
    Object.keys(kinds).forEach(function (k) { s.buys[k] = maxPairs(a.buys[k], b.buys[k]); });
    s.plots = {};
    [a.plots, b.plots].forEach(function (m) {
      keysOf(m).forEach(function (id) {
        var q = m[id], cur = s.plots[id];
        if (!cur) { cur = s.plots[id] = { k: q.k, o: q.o, t: 0 }; }
        if (q.s) cur.s = 1;
        if (q.t && (!cur.t || q.t < cur.t)) cur.t = q.t; // 種下時間：取非 0 个較小者
        if (q.x !== undefined && q.y !== undefined) { // 位置無共樣時取較小者（確定性）
          if (cur.x === undefined || q.x < cur.x || (q.x === cur.x && q.y < cur.y)) { cur.x = q.x; cur.y = q.y; }
        }
      });
    });
    s.adj = maxPairs(a.adj, b.adj);
    s.base = maxPairs(a.base, b.base);
    s.harv = {};
    [a.harv, b.harv].forEach(function (m) {
      keysOf(m).forEach(function (id) {
        s.harv[id] = s.harv[id] || {};
        Object.keys(m[id]).forEach(function (r) { var cur = s.harv[id][r]; s.harv[id][r] = cur === undefined ? m[id][r] : Math.min(cur, m[id][r]); });
      });
    });
    s.cut = {};
    [a.cut, b.cut].forEach(function (m) { // 聯集；同一格取較早个時間
      keysOf(m).forEach(function (id) {
        s.cut[id] = s.cut[id] || {};
        Object.keys(m[id]).forEach(function (r) { // 同一格：t 較早个整筆勝出，t 一樣取 k 較小者（全序）
          var q = cutEntry(m[id][r]), cur = s.cut[id][r];
          if (cur === undefined || q[0] < cur[0] || (q[0] === cur[0] && q[1] < cur[1])) s.cut[id][r] = q;
        });
      });
    });
    s.deco = {};
    [a.deco, b.deco].forEach(function (m) {
      keysOf(m).forEach(function (id) {
        var q = m[id], cur = s.deco[id];
        if (!cur) { s.deco[id] = { k: q.k, x: q.x, y: q.y, t: q.t, off: q.off }; return; }
        // off 取較大（收回了就是收回）；k、x、y、t 以 t 較早者為準，同 t 取 (k, x, y) 較小者（全序，合併順序毋影響）
        var qFirst = q.t < cur.t || (q.t === cur.t && (q.k < cur.k || (q.k === cur.k && (q.x < cur.x || (q.x === cur.x && q.y < cur.y)))));
        var off = Math.max(cur.off, q.off);
        if (qFirst) s.deco[id] = { k: q.k, x: q.x, y: q.y, t: q.t, off: off }; else cur.off = off;
      });
    });
    s.dlx = {};
    [a.dlx, b.dlx].forEach(function (m) {
      keysOf(m).forEach(function (d) {
        s.dlx[d] = s.dlx[d] || {};
        keysOf(m[d]).forEach(function (c) {
          s.dlx[d][c] = s.dlx[d][c] || {};
          keysOf(m[d][c]).forEach(function (dev) { s.dlx[d][c][dev] = Math.max(s.dlx[d][c][dev] || 0, m[d][c][dev]); });
        });
      });
    });
    s.unl = {}; s.unlD = {};
    [a.unl, b.unl].forEach(function (m) {
      keysOf(m).forEach(function (t) { if (!s.unl[t] || m[t] < s.unl[t]) s.unl[t] = m[t]; }); // 同一觸發兩邊無共樣，取字母序較小者
    });
    s.uns = {};
    [a.uns, b.uns].forEach(function (m) {
      keysOf(m).forEach(function (k) { if (!s.uns[k] || m[k] < s.uns[k]) s.uns[k] = m[k]; }); // 聯集；同一樹種取較早日期
    });
    [a.unlD, b.unlD].forEach(function (m) {
      keysOf(m).forEach(function (t) { if (!s.unlD[t] || m[t] < s.unlD[t]) s.unlD[t] = m[t]; }); // 取較早个日期
    });
    return s;
  }

  // ---- 操作（直接改傳入个 state，回傳是否成功） ----
  function addAudio(s, day, dev) {
    s.audio[day] = s.audio[day] || {};
    s.audio[day][dev] = num(s.audio[day][dev]) + 1;
  }
  function audioTotal(s, day) { return sumVals(s.audio[day]); }
  function setEarned(s, day, n) { // 只增
    n = num(n);
    if (n > num(s.earned[day])) { s.earned[day] = n; return true; }
    return false;
  }
  function pour(s, plotId, dev) {
    var d = derive(s);
    if (d.rawBank < 1 || !s.plots[plotId]) return false;
    var pl = d.plots.filter(function (q) { return q.id === plotId; })[0];
    if (pl && pl.stage >= 5) return false; // 打子矣：愛先收成，毋使再淋
    s.spent[plotId] = s.spent[plotId] || {};
    s.spent[plotId][dev] = num(s.spent[plotId][dev]) + 1;
    return true;
  }
  function buy(s, kind, price, dev) {
    if (!ID_RE.test(kind) || derive(s).rawBank < price) return false;
    s.buys[kind] = s.buys[kind] || {};
    var cur = s.buys[kind][dev] || [0, 0];
    s.buys[kind][dev] = [cur[0] + 1, cur[1] + price];
    return true;
  }
  // 兩塊地至少愛隔這麼遠：橢圓形範圍（VALLEY=1600 下橫向約 56 步、縱向約 109 步）。毋准疊在一起，免得樹擋著、毋好點選
  var TOO_CLOSE = { dx: 350, dy: 680 };
  function canPlaceAt(s, x, y) {
    x = Number(x); y = Number(y);
    if (!isFinite(x) || !isFinite(y) || x < 0 || y < 0 || x > 10000 || y > 10000) return false;
    var ids = keysOf(s.plots);
    for (var i = 0; i < ids.length; i++) {
      var q = s.plots[ids[i]];
      if (q.x === undefined) continue;
      var ex = (q.x - x) / TOO_CLOSE.dx, ey = (q.y - y) / TOO_CLOSE.dy;
      if (ex * ex + ey * ey < 1) return false;
    }
    return true;
  }
  // pos 無指定就自動分配（均勻、隨意个位置）；有指定（使用者點選）就檢查範圍摎距離
  function plant(s, kind, id, o, maxPlots, pos, now) {
    var d = derive(s);
    if (!ID_RE.test(id) || s.plots[id] || (d.seeds[kind] || 0) < 1 || d.plots.length >= (maxPlots || MAX_PLOTS)) return false;
    var p;
    if (pos) {
      if (!canPlaceAt(s, pos.x, pos.y)) return false;
      p = { x: Math.round(pos.x), y: Math.round(pos.y) };
    } else {
      p = placeAt(d.plots.length, id);
    }
    s.plots[id] = { k: kind, o: num(o), x: p.x, y: p.y, t: num(now) };
    return true;
  }
  // 收成：淨准「目前這一輪」打子才收，記一筆「輪次 → 時間（毫秒）」；收个就係那一輪（第 H+1 輪）
  function harvest(s, plotId, now) {
    if (!s.plots[plotId]) return false;
    var pl = derive(s).plots.filter(function (q) { return q.id === plotId; })[0];
    if (!pl || pl.stage < 5) return false;
    var round = pl.h + 1;
    if (round > MAX_HARV) return false;
    s.harv[plotId] = s.harv[plotId] || {};
    if (s.harv[plotId][round] !== undefined) return false;
    s.harv[plotId][round] = num(now);
    return true;
  }
  // 切開大粒：淨准「已收成个有效輪次、而且係大粒、還無切過」个，記一筆「輪次 → 時間」。回傳是否成功
  function cutBig(s, plotId, round, now) {
    round = Number(round);
    if (!s.plots[plotId] || !isFinite(round) || Math.floor(round) !== round || round < 1 || round > MAX_HARV) return false;
    var pl = derive(s).plots.filter(function (q) { return q.id === plotId; })[0];
    if (!pl || !pl.bigs.some(function (b) { return b.round === round && !b.cut; })) return false; // 要已收成、是大粒、無切過
    s.cut[plotId] = s.cut[plotId] || {};
    if (s.cut[plotId][round] !== undefined) return false;
    var pz = prizeOf(s, plotId, round, s.plots[plotId].k, derive(s).unlocked); // 切开當下就定樹仁樹種，記進帳本
    s.cut[plotId][round] = [num(now), pz.kind === 'seed' ? pz.species : ''];
    return true;
  }
  function nextDecoId(s, dev) { // 裝置 id ＋流水號：這台裝置已有个最大號加一
    var max = 0, pre = dev + '_';
    keysOf(s.deco).forEach(function (id) {
      if (id.indexOf(pre) === 0 && /^\d+$/.test(id.slice(pre.length))) max = Math.max(max, Number(id.slice(pre.length)));
    });
    return pre + (max + 1);
  }
  // 放置：物品愛 place:true、倉庫有（crafts＝共用合成紀錄，扣掉合成用掉个）。回傳新放置 id，失敗回 null
  function place(s, item, x, y, now, dev, crafts) {
    x = Number(x); y = Number(y);
    if (!CAT.ITEMS[item] || !CAT.ITEMS[item].place || !ID_RE.test(dev || '') || !isFinite(x) || !isFinite(y) || x < 0 || y < 0 || x > 10000 || y > 10000) return null;
    if (keysOf(s.deco).length >= MAX_KEYS) return null;
    if ((derive(s, crafts, now).warehouse[item] || 0) < 1) return null;
    var id = nextDecoId(s, dev);
    if (!ID_RE.test(id)) return null;
    s.deco[id] = { k: item, x: Math.round(x), y: Math.round(y), t: num(now), off: 0 };
    return id;
  }
  // 收回倉庫：off 設成收回時間（毋刪）。已經收回抑無這個 id 回傳 false
  function unplace(s, id, now) {
    var q = s.deco[id];
    if (!q || q.off !== 0) return false;
    q.off = Math.max(1, num(now));
    return true;
  }
  // 記 1 擺按腔个學習（音檔完整播完、答題）：腔碼 code，這台裝置 dev
  function noteLearn(s, day, code, dev) {
    if (!DAY_RE.test(day || '') || !ID_RE.test(code || '') || !ID_RE.test(dev || '')) return false;
    s.dlx[day] = s.dlx[day] || {};
    s.dlx[day][code] = s.dlx[day][code] || {};
    s.dlx[day][code][dev] = num(s.dlx[day][code][dev]) + 1;
    return true;
  }
  function adjust(s, dev, plus, minus) {
    var cur = s.adj[dev] || [0, 0];
    s.adj[dev] = [cur[0] + num(plus), cur[1] + num(minus)];
  }
  function addSeed(s, kind, dev) { // 開發用：白送一粒（花 0 滴）
    s.buys[kind] = s.buys[kind] || {};
    var cur = s.buys[kind][dev] || [0, 0];
    s.buys[kind][dev] = [cur[0] + 1, cur[1]];
  }
  // 新紀元：重設抑係大改版用。fn(copy) 改完後，ep 設成 max(舊 ep + 1, ep)；高紀元會取代所有裝置个舊紀元資料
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
    SCHEMA: SCHEMA, STARTER: STARTER, MAX_PLOTS: MAX_PLOTS, MIGRATIONS: MIGRATIONS,
    placeAt: placeAt, canPlaceAt: canPlaceAt, TOO_CLOSE: TOO_CLOSE, START_POS: START_POS,
    emptyState: emptyState, normalize: normalize, clean: clean, derive: derive, merge: merge, equal: equal,
    addAudio: addAudio, audioTotal: audioTotal, setEarned: setEarned, pour: pour, buy: buy, plant: plant,
    adjust: adjust, addSeed: addSeed, newEpoch: newEpoch,
    harvest: harvest, cutBig: cutBig, place: place, unplace: unplace, noteLearn: noteLearn, isBig: isBig, prizeOf: prizeOf, pendingTriggers: pendingTriggers, applyUnlocks: applyUnlocks, drawSpecies: drawSpecies, canBuy: canBuy, stageOfP: stageOfP, MAX_HARV: MAX_HARV, CATALOG: CAT
  };
});
