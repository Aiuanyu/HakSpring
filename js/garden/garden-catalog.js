// 客源翠庭院：目錄（樹種、物品、級別、解鎖觸發、入帳比率）
// 這係庭院所有「數字」个唯一真相：程式（garden-data.js／garden.js）摎經濟一覽腳本（tools/guarden-economy.js）都淨讀這份，
// 毋在別位寫死數字；筆記淨記「為什麼這樣定」。改數值：改這檔，重跑 `node tools/guarden-economy.js` 更新 docs/guarden-economy.md。
// 純資料，無 DOM，Node 摎瀏覽器都做得用。
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.hakfaGardenCatalog = api;
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  // 學習入帳：幾多學習動作換 1 滴
  var DROPS = { reviewPer: 3, newPer: 5, audioPer: 10 };

  // 級別：price＝幾滴換 1 粒樹仁；weight＝解鎖抽籤權重（普通較常見）
  var TIERS = {
    common: { price: 10, weight: 10 },
    rare:   { price: 20, weight: 5 },
    epic:   { price: 40, weight: 2 },
    season: { price: 20, weight: 4 } // 節慶限定：淨在 months 个月份抽得到、換得到
  };

  // 階段門檻（累積淋幾滴到這階段）：[落泥, 生筍, 樹秧, 大樹, 開花, 打子]
  // 一輪收成 = 打子門檻 − 大樹門檻（收成後退回大樹，再淋水長到打子）
  var STAGES = {
    common: [0, 1, 4, 9, 15, 22],
    rare:   [0, 2, 6, 14, 23, 33],   // 約 1.5 倍
    epic:   [0, 2, 8, 18, 30, 44]    // 約 2 倍以上（目前無珍稀樹種，預留）
  };

  // 樹種。id 沿用地塊个 k；common ＝相思樹，舊 id 毋改。
  // items：每次收成各得 1 个（G1b 起係清單，油桐有桐花摎桐子；舊 item 單一欄位仍讀得，見 itemsOf）。
  // name：中文暫名。客話名愛另外查證（辭典），毋好手打；查證後加 nameHak 欄位。
  // months：限定樹才有（1~12），無這欄＝全年。
  var SPECIES = {
    common:    { id: 'common',    tier: 'common', price: TIERS.common.price, stages: STAGES.common, items: ['pod'],            name: '相思樹' },
    tung:      { id: 'tung',      tier: 'common', price: TIERS.common.price, stages: STAGES.common, items: ['tung_flower', 'tung_seed'], name: '油桐' },
    camphor:   { id: 'camphor',   tier: 'common', price: TIERS.common.price, stages: STAGES.common, items: ['camphor_crystal'], name: '樟樹' },
    luan:      { id: 'luan',      tier: 'rare',   price: TIERS.rare.price,   stages: STAGES.rare,   items: ['luan_capsule'],   name: '臺灣欒樹' },
    persimmon: { id: 'persimmon', tier: 'rare',   price: TIERS.rare.price,   stages: STAGES.rare,   items: ['persimmon'],      name: '柿樹' }
  };

  // 物品（收成、開獎、加工、合成、名產得著个東西；往後配方个材料）。name 同上，客話名待查證。
  //   place:true ＝ 做得直接放進庭院（deco）；glow:true ＝ 傍晚起發光（畫面係 G1b-2 做）
  var ITEMS = {
    pod:             { id: 'pod',             name: '相思豆莢' },
    tung_flower:     { id: 'tung_flower',     name: '桐花', place: true },
    camphor_crystal: { id: 'camphor_crystal', name: '樟腦' },
    luan_capsule:    { id: 'luan_capsule',    name: '欒樹蒴果' },
    persimmon:       { id: 'persimmon',       name: '柿仔' },
    wood:            { id: 'wood',            name: '柴' },
    tung_seed:       { id: 'tung_seed',       name: '桐子' },
    tung_oil:        { id: 'tung_oil',        name: '桐油' },
    hoshigaki:       { id: 'hoshigaki',       name: '柿餅' },
    charcoal:        { id: 'charcoal',        name: '相思炭' },
    oil_lamp:        { id: 'oil_lamp',        name: '油燈',     place: true, glow: true },
    luan_lights:     { id: 'luan_lights',     name: '欒樹燈串', place: true, glow: true },
    xmas_lights:     { id: 'xmas_lights',     name: '聖誕彩燈', place: true, glow: true },
    camphor_stool:   { id: 'camphor_stool',   name: '樟木小凳', place: true },
    local_si:        { id: 'local_si',        name: '四縣名產' },
    local_na:        { id: 'local_na',        name: '南四縣名產' },
    local_ha:        { id: 'local_ha',        name: '海陸名產' },
    local_da:        { id: 'local_da',        name: '大埔名產' },
    local_rh:        { id: 'local_rh',        name: '饒平名產' },
    local_zh:        { id: 'local_zh',        name: '詔安名產' }
  };

  // 每次有效收成，除了樹種个 items，另外得著：{ 物品: 數量 }
  var HARVEST_EXTRA = { wood: 1 };

  var DAY_MS = 86400000;
  // 加工（process）＝一種材料換另一種，做得愛等；合成（craft）＝幾樣材料做一件（多數做裝飾）。months：限定月份（無就全年）。
  // 記在共用合成紀錄 guarden.crafts（js/guarden/crafts.js）：{ r: 配方id, t: 時間 }；加工个等待由 t ＋ wait 推算。
  var RECIPES = {
    tung_oil:      { id: 'tung_oil',      kind: 'process', in: { tung_seed: 3 },  out: { tung_oil: 1 },  wait: 0 },
    hoshigaki:     { id: 'hoshigaki',     kind: 'process', in: { persimmon: 3 },  out: { hoshigaki: 1 }, wait: DAY_MS },
    charcoal:      { id: 'charcoal',      kind: 'process', in: { wood: 3 },       out: { charcoal: 1 },  wait: DAY_MS },
    oil_lamp:      { id: 'oil_lamp',      kind: 'craft',   in: { tung_oil: 1, wood: 2 }, out: { oil_lamp: 1 }, wait: 0 },
    luan_lights:   { id: 'luan_lights',   kind: 'craft',   in: { luan_capsule: 5, wood: 1 }, out: { luan_lights: 1 }, wait: 0 },
    xmas_lights:   { id: 'xmas_lights',   kind: 'craft',   in: { luan_capsule: 3, tung_oil: 1, pod: 3 }, out: { xmas_lights: 1 }, wait: 0, months: [12] },
    camphor_stool: { id: 'camphor_stool', kind: 'craft',   in: { wood: 4, camphor_crystal: 1 }, out: { camphor_stool: 1 }, wait: 0 }
  };

  // 大粒開獎：每次收成有 p 个機會係「大粒」（hash(rid, 地塊, 輪次) 確定性，兩台共樣）；切開正開獎，獎品也由同一組 hash 抽（依 w 權重）。
  //   seed＝已解鎖樹種个樹仁 1 粒；drops＝水 n 滴；same＝該樹種个物品各 n 个；wood＝柴 n 个
  var BIG = {
    p: 1 / 8,
    prizes: [
      { kind: 'seed', w: 2 },
      { kind: 'drops', n: 5, w: 3 },
      { kind: 'same', n: 3, w: 3 },
      { kind: 'wood', n: 3, w: 2 }
    ]
  };

  // 腔別名產：某腔每 per 擺學習（音檔完整播完、答題）得 1/frag 个該腔名產，frag 片＝ 1 个（item＝'local_' ＋ 腔碼）。
  // 腔碼照 main.js 个 ACCENT_INFO：四 si、南四縣 na、海 ha、大 da、平 rh、安 zh
  var LOCAL = { per: 5, frag: 4, codes: ['si', 'na', 'ha', 'da', 'rh', 'zh'] };

  // 解鎖觸發（任一達成就抽一次新樹種，每個觸發淨抽一次）。
  //   plant：庭院裡肚个地塊數（含起始地）達 n；ripe：任一欉樹打子過；harv：累積有效收成達 n
  var TRIGGERS = [];
  for (var n = 4; n <= 28; n += 4) TRIGGERS.push({ id: 'plant' + n, kind: 'plant', n: n });
  TRIGGERS.push({ id: 'ripe1', kind: 'ripe', n: 1 });
  [10, 50, 100].forEach(function (m) { TRIGGERS.push({ id: 'harv' + m, kind: 'harv', n: m }); });

  var SIM = { plotsTarget: 12 }; // 經濟一覽：「種滿幾棵」个目標

  // 樹種个物品清單：新格式 items，舊格式 item（單一）也讀得
  function itemsOf(sp) { return sp.items || (sp.item ? [sp.item] : []); }
  function species(k) { return SPECIES[k] || SPECIES.common; } // 毋認得个樹種當相思樹算（向前相容）
  function inSeason(sp, month) { return !sp.months || sp.months.indexOf(month) >= 0; }
  function cycleOf(sp) { return sp.stages[5] - sp.stages[3]; }

  // 自我檢查：回傳問題清單（空陣列＝無問題），測試摎經濟腳本用
  function validate() {
    var errs = [];
    Object.keys(SPECIES).forEach(function (id) {
      var sp = SPECIES[id];
      if (sp.id !== id) errs.push(id + ': id 毋對');
      if (!TIERS[sp.tier]) errs.push(id + ': 毋識个級別 ' + sp.tier);
      else if (sp.price !== TIERS[sp.tier].price) errs.push(id + ': 價錢摎級別毋共樣');
      if (!Array.isArray(sp.stages) || sp.stages.length !== 6 || sp.stages[0] !== 0) errs.push(id + ': stages 愛 6 個、頭一個 0');
      else for (var i = 1; i < 6; i++) if (sp.stages[i] <= sp.stages[i - 1]) errs.push(id + ': stages 愛遞增');
      var its = itemsOf(sp);
      if (!its.length) errs.push(id + ': 愛有物品');
      its.forEach(function (it) { if (!ITEMS[it]) errs.push(id + ': 毋識个物品 ' + it); });
      if (sp.months && !sp.months.every(function (m) { return m >= 1 && m <= 12; })) errs.push(id + ': months 愛 1~12');
    });
    var posInt = function (n) { return typeof n === 'number' && isFinite(n) && n > 0 && Math.floor(n) === n; };
    Object.keys(HARVEST_EXTRA).forEach(function (it) {
      if (!ITEMS[it]) errs.push('HARVEST_EXTRA: 毋識个物品 ' + it);
      else if (!posInt(HARVEST_EXTRA[it])) errs.push('HARVEST_EXTRA ' + it + ': 數量愛正整數');
    });
    Object.keys(RECIPES).forEach(function (id) {
      var r = RECIPES[id];
      if (r.id !== id) errs.push('配方 ' + id + ': id 毋對');
      if (r.kind !== 'process' && r.kind !== 'craft') errs.push('配方 ' + id + ': kind 愛 process 抑 craft');
      if (typeof r.wait !== 'number' || !isFinite(r.wait) || r.wait < 0) errs.push('配方 ' + id + ': wait 愛 >= 0');
      ['in', 'out'].forEach(function (side) {
        var m = r[side];
        if (!m || typeof m !== 'object' || !Object.keys(m).length) { errs.push('配方 ' + id + ': ' + side + ' 愛有物品'); return; }
        Object.keys(m).forEach(function (it) {
          if (!ITEMS[it]) errs.push('配方 ' + id + ': 毋識个物品 ' + it);
          if (!posInt(m[it])) errs.push('配方 ' + id + ': ' + it + ' 數量愛正整數');
        });
      });
      if (r.months && (!Array.isArray(r.months) || !r.months.length || !r.months.every(function (m) { return m >= 1 && m <= 12 && Math.floor(m) === m; }))) errs.push('配方 ' + id + ': months 愛 1~12');
    });
    if (!(BIG.p > 0 && BIG.p < 1)) errs.push('BIG.p 愛在 0~1 之間');
    var kinds = { seed: 1, drops: 1, same: 1, wood: 1 };
    BIG.prizes.forEach(function (pz, i) {
      if (!kinds[pz.kind]) errs.push('BIG.prizes[' + i + ']: 毋識个獎品 ' + pz.kind);
      if (!(pz.w > 0)) errs.push('BIG.prizes[' + i + ']: w 愛 > 0');
      if (pz.kind !== 'seed' && !posInt(pz.n)) errs.push('BIG.prizes[' + i + ']: n 愛正整數');
    });
    if (!posInt(LOCAL.per) || !posInt(LOCAL.frag)) errs.push('LOCAL.per、frag 愛正整數');
    LOCAL.codes.forEach(function (c) { if (!ITEMS['local_' + c]) errs.push('LOCAL: 缺名產物品 local_' + c); });
    Object.keys(ITEMS).forEach(function (id) { if (ITEMS[id].id !== id) errs.push('物品 ' + id + ': id 毋對'); });
    return errs;
  }

  return {
    DROPS: DROPS, TIERS: TIERS, STAGES: STAGES, SPECIES: SPECIES, ITEMS: ITEMS, TRIGGERS: TRIGGERS, SIM: SIM,
    HARVEST_EXTRA: HARVEST_EXTRA, RECIPES: RECIPES, BIG: BIG, LOCAL: LOCAL, DAY_MS: DAY_MS,
    itemsOf: itemsOf, species: species, inSeason: inSeason, cycleOf: cycleOf, validate: validate
  };
});
