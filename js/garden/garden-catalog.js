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
  // name：中文暫名。客話名愛另外查證（辭典），毋好手打；查證後加 nameHak 欄位。
  // months：限定樹才有（1~12），無這欄＝全年。
  var SPECIES = {
    common:    { id: 'common',    tier: 'common', price: TIERS.common.price, stages: STAGES.common, item: 'pod',            name: '相思樹' },
    tung:      { id: 'tung',      tier: 'common', price: TIERS.common.price, stages: STAGES.common, item: 'tung_flower',    name: '油桐' },
    camphor:   { id: 'camphor',   tier: 'common', price: TIERS.common.price, stages: STAGES.common, item: 'camphor_crystal', name: '樟樹' },
    luan:      { id: 'luan',      tier: 'rare',   price: TIERS.rare.price,   stages: STAGES.rare,   item: 'luan_capsule',   name: '臺灣欒樹' },
    persimmon: { id: 'persimmon', tier: 'rare',   price: TIERS.rare.price,   stages: STAGES.rare,   item: 'persimmon',      name: '柿樹' }
  };

  // 物品（收成得著个東西；往後配方个材料）。name 同上，客話名待查證
  var ITEMS = {
    pod:             { id: 'pod',             name: '相思豆莢' },
    tung_flower:     { id: 'tung_flower',     name: '桐花' },
    camphor_crystal: { id: 'camphor_crystal', name: '樟腦' },
    luan_capsule:    { id: 'luan_capsule',    name: '欒樹蒴果' },
    persimmon:       { id: 'persimmon',       name: '柿仔' }
  };

  // 解鎖觸發（任一達成就抽一次新樹種，每個觸發淨抽一次）。
  //   plant：庭院裡肚个地塊數（含起始地）達 n；ripe：任一欉樹打子過；harv：累積有效收成達 n
  var TRIGGERS = [];
  for (var n = 4; n <= 28; n += 4) TRIGGERS.push({ id: 'plant' + n, kind: 'plant', n: n });
  TRIGGERS.push({ id: 'ripe1', kind: 'ripe', n: 1 });
  [10, 50, 100].forEach(function (m) { TRIGGERS.push({ id: 'harv' + m, kind: 'harv', n: m }); });

  var SIM = { plotsTarget: 12 }; // 經濟一覽：「種滿幾棵」个目標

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
      if (!ITEMS[sp.item]) errs.push(id + ': 毋識个物品 ' + sp.item);
      if (sp.months && !sp.months.every(function (m) { return m >= 1 && m <= 12; })) errs.push(id + ': months 愛 1~12');
    });
    return errs;
  }

  return {
    DROPS: DROPS, TIERS: TIERS, STAGES: STAGES, SPECIES: SPECIES, ITEMS: ITEMS, TRIGGERS: TRIGGERS, SIM: SIM,
    species: species, inSeason: inSeason, cycleOf: cycleOf, validate: validate
  };
});
