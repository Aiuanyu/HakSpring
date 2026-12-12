// Guarden 政略線（nation）：目錄——所有「數字」个唯一真相（價錢、入帳比率、上限、戰力公式係數、地圖範圍）。
// 程式（nation-data.js）淨讀這份，毋在別位寫死；筆記淨記「為什麼這樣定」。數值全部係暫定，來自 Gemini 原型。
// 純資料，無 DOM，Node 摎瀏覽器都做得用。
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.guardenNationCatalog = api;
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  return {
    // 學習入帳、價錢、增益（貝殼：幾多學習動作換 1 貝殼；各投資項目个價錢摎增益）
    CONFIG: {
      REVIEW_PER_SHELL: 3,
      NEW_PER_SHELL: 5,
      AUDIO_PER_SHELL: 10,
      RENOVATE_PRICE: 5,
      HOUSE_PRICE: 10,
      HOUSE_POP: 3,
      INVEST_POP_PRICE: 4,
      INVEST_POP_GAIN: 2,
      INVEST_FORT_PRICE: 4,
      INVEST_FORT_GAIN: 2,
      RECRUIT_PRICE: 1,
      RECRUIT_POP_GAIN: 1,
      PALISADE_PRICE: 1,
      PALISADE_FORT_GAIN: 1,
      EXPEDITION_PRICE: 2,
      RAIDS_PER_HELMET: 3,
      RECALC_DAYS: 14,
    },
    LIMITS: { MAX_HOUSES: 20, MAX_TROPHIES: 24, MAX_PALISADES: 24 },
    // 起始值：人口、堅固度
    BASE: { POPULATION: 3, STURDINESS: 1, RENOVATE_STURDINESS: 2, HOUSE_STURDINESS: 1 },
    // 戰力公式係數：守城看堅固度、外攻看人口
    POWER: { READINESS_STURDINESS: 2, DEF_PER_STURDINESS: 3, DEF_PER_POPULATION: 0.5, ATK_PER_POPULATION: 2, ATK_PER_STURDINESS: 0.5 },
    // 聚落外觀階段門檻（0 破草屋、1 整修茅屋、2 夯土屋聚落、3 圍牆壕溝聚落）
    ERA: { STAGE2_HOUSES: 2, STAGE2_STURDINESS: 5, STAGE3_HOUSES: 4, STAGE3_STURDINESS: 9 },
    // 戰鬥結算：敵方戰力、擊退數、傷亡（戰報數字，毋扣減真實人口）
    RAID: { MIN_ENEMY_POWER: 3, ENEMY_BASE: 0.65, ENEMY_SPREAD: 0.5, REPEL_RATIO: 0.92, GAP_STURDINESS: 2, GAP_WEIGHT: 0.5, VULN_OFFSET: 3, DEFEAT_EXTRA: 1 },
    // 地圖（座標 0~10000）：起始屋位置、房屋最小間距（橢圓半徑）、可蓋房範圍
    START_POS: { x: 5000, y: 5200 },
    TOO_CLOSE: { dx: 700, dy: 900 },
    PLACE_BOUNDS: { minX: 400, minY: 2400, maxX: 9600, maxY: 9200 },
    // 戰利品牆：自動擺放起點、每列幾頂、間距；手動擺放个範圍
    TROPHY: { ORIGIN: { x: 1500, y: 2500 }, STEP: { x: 1400, y: 2400 }, PER_ROW: 6, MIN: 800, MAX: 9200 },
  };
});
