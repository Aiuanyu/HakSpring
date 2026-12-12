// 客源翠庭院：樹、水缸、樹仁（種子）。
// 資料結構見 js/garden/garden-data.js（版本化、只增不減个帳本，跨裝置合併毋會互相蓋掉，改版有升級路徑摎備份）。
// 本檔：把帳本接到畫面、答題摎音檔入帳（學習行為由 js/guarden/learn-events.js 通知，這裡訂閱）、雲端同步介面（mergeIncoming／exportForSync）、開發者面板。
// 名稱：Guarden＝產品名；garden（庭院）係其中一個玩法，就係本檔；`hakfaGarden*` 係歷史鍵名，毋改名（會斷存檔摎同步）。
// 水滴「推算」自既有个 hakkaDailyStats（唯讀）摎完整播完个音檔擺數；入帳無上限、淋水無日限；無肥料；幾日無來樹毋會枯。
(function () {
  'use strict';

  var GD = window.hakfaGardenData;
  if (!GD) { console.warn('[garden] 缺 garden-data.js，庭院毋啟動'); return; }
  var CAT = window.hakfaGardenCatalog;
  if (!CAT) { console.warn('[garden] 缺 garden-catalog.js，庭院毋啟動'); return; }
  var LE = window.guardenLearnEvents;
  if (!LE) { console.warn('[garden] 缺 js/guarden/learn-events.js，庭院毋啟動'); return; }

  var KEY = 'hakfaGarden';            // 帳本（v2，會同步）
  var LOCAL_KEY = 'hakfaGardenLocal'; // 這台裝置个私人狀態：{ dev, sel, seq }（毋同步）
  var BACKUP_PREFIX = 'hakfaGardenBackup-'; // 升級前个原始資料備份，留最近 3 份
  // 入帳比率、價錢、階段門檻全部在 garden-catalog.js（唯一真相）
  var REVIEW_PER_DROP = CAT.DROPS.reviewPer; // 到期復習：全站最有學習效果，獎勵最高
  var NEW_PER_DROP = CAT.DROPS.newPer;
  var AUDIO_PER_DROP = CAT.DROPS.audioPer; // 任何音檔（主表、日日一詞）完整播完，每 10 擺 1 滴
  var RECALC_DAYS = 14;    // 每次入帳重算最近幾日（雲端同步晚到个答題統計也會補入帳，淨增毋減）
  // 種子種類：price＝幾滴水換 1 粒。往後新種類（性質／等級）加在這，價錢無共樣
  var SEEDS = {}; // 每個樹種一種樹仁，名稱價錢讀目錄（樹種名係中文暫名，客話名待查證）
  Object.keys(CAT.SPECIES).forEach(function (k) { SEEDS[k] = { name: '🌰 ' + CAT.SPECIES[k].name, price: CAT.SPECIES[k].price }; });
  var TIER_NAME = { common: '普通', rare: '少見', epic: '珍稀', season: '節慶限定' };
  // 物品圖示（emoji 暫代，G1b-2 再換正式圖）；無對著就用 📦
  var ITEM_ICON = { pod: '🫘', tung_flower: '🌼', camphor_crystal: '🌿', luan_capsule: '🏮', persimmon: '🍊',
    wood: '🪵', tung_seed: '🌰', tung_oil: '🛢️', hoshigaki: '🍡', charcoal: '⚫', oil_lamp: '🪔', luan_lights: '🏮', xmas_lights: '🎄', camphor_stool: '🪑',
    local_si: '🎁', local_na: '🎁', local_ha: '🎁', local_da: '🎁', local_rh: '🎁', local_zh: '🎁' };
  var ITEM_SVG = {
    pod: '<svg class="hg-ico" viewBox="0 0 64 64" aria-hidden="true"><path d="M14 48C17 40 21 36 25 32C28 29 31 24 35 20C39 16 44 13 50 11C51 17 48 23 43 28C39 32 35 35 31 40C27 45 21 50 14 48Z" fill="var(--hg-pod)" stroke="var(--hg-line)" stroke-width="2.2" stroke-linejoin="round"/><path d="M19 44C23 39 27 36 31 31C35 26 40 22 46 16" fill="none" stroke="var(--hg-pod-hi)" stroke-width="1.6" stroke-linecap="round"/><ellipse cx="32" cy="30" rx="4.2" ry="3.2" transform="rotate(-35 32 30)" fill="var(--hg-seed)" stroke="var(--hg-line)" stroke-width="1.4"/><ellipse cx="41" cy="21" rx="3.8" ry="2.8" transform="rotate(-35 41 21)" fill="var(--hg-seed)" stroke="var(--hg-line)" stroke-width="1.4"/><circle cx="31" cy="29" r="1" fill="var(--hg-seed-hi)"/></svg>',
    tung_flower: '<svg class="hg-ico" viewBox="0 0 64 64" aria-hidden="true"><g transform="translate(32 33)"><circle cx="0" cy="-14" r="9.5" fill="var(--hg-bloom-white)" stroke="var(--hg-line)" stroke-width="2"/><circle cx="13.3" cy="-4.3" r="9.5" fill="var(--hg-bloom-white)" stroke="var(--hg-line)" stroke-width="2"/><circle cx="8.2" cy="11.3" r="9.5" fill="var(--hg-bloom-white)" stroke="var(--hg-line)" stroke-width="2"/><circle cx="-8.2" cy="11.3" r="9.5" fill="var(--hg-bloom-white)" stroke="var(--hg-line)" stroke-width="2"/><circle cx="-13.3" cy="-4.3" r="9.5" fill="var(--hg-bloom-white)" stroke="var(--hg-line)" stroke-width="2"/><circle cx="0" cy="0" r="6" fill="var(--hg-bloom-red)"/><circle cx="-2" cy="-2" r="1.4" fill="var(--hg-flower)"/><circle cx="2.5" cy="-1.5" r="1.2" fill="var(--hg-flower)"/><circle cx="0" cy="2.6" r="1.3" fill="var(--hg-flower)"/></g></svg>',
    tung_seed: '<svg class="hg-ico" viewBox="0 0 64 64" aria-hidden="true"><path d="M29 11L30 16" stroke="var(--hg-line)" stroke-width="2.2" stroke-linecap="round"/><path d="M30 15C19 16 12 24 13 35C14 44 21 50 30 50C39 50 46 44 47 35C48 24 41 16 30 15Z" fill="var(--hg-soil-dark)" stroke="var(--hg-line)" stroke-width="2.2" stroke-linejoin="round"/><path d="M30 15C25 24 25 41 30 50M30 15C35 24 35 41 30 50M16 27C24 31 36 31 44 27" fill="none" stroke="var(--hg-line)" stroke-width="1.5" opacity=".7"/><ellipse cx="44" cy="44" rx="9" ry="7" transform="rotate(-20 44 44)" fill="var(--hg-pod)" stroke="var(--hg-line)" stroke-width="2"/><ellipse cx="42" cy="42" rx="4" ry="2.5" transform="rotate(-20 42 42)" fill="var(--hg-pod-hi)" opacity=".8"/></svg>',
    camphor_crystal: '<svg class="hg-ico" viewBox="0 0 64 64" aria-hidden="true"><path d="M40 34C48 25 53 20 53 14C46 15 40 21 36 31Z" fill="var(--hg-leaf-camphor)" stroke="var(--hg-line)" stroke-width="1.8" stroke-linejoin="round"/><polygon points="26,18 39,23 42,38 30,48 16,42 15,27" fill="var(--hg-crystal)" stroke="var(--hg-line)" stroke-width="2.2" stroke-linejoin="round"/><polygon points="26,18 39,23 30,32 15,27" fill="var(--hg-crystal-hi)" opacity=".9"/><polygon points="44,34 52,38 51,48 41,51 35,44" fill="var(--hg-crystal)" stroke="var(--hg-line)" stroke-width="1.8" stroke-linejoin="round"/><path d="M26 18L30 32L30 48M30 32L42 38" fill="none" stroke="var(--hg-line)" stroke-width="1.2" opacity=".45"/></svg>',
    luan_capsule: '<svg class="hg-ico" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 9L32 16" stroke="var(--hg-line)" stroke-width="2" stroke-linecap="round"/><path d="M32 16C18 18 12 31 15 43C18 50 26 53 32 52C38 53 46 50 49 43C52 31 46 18 32 16Z" fill="var(--hg-lantern)" stroke="var(--hg-line)" stroke-width="2.2" stroke-linejoin="round"/><path d="M32 16C24 27 24 41 32 52C40 41 40 27 32 16Z" fill="var(--hg-lantern-hi)" stroke="var(--hg-line)" stroke-width="1.6"/><path d="M32 16L32 52" stroke="var(--hg-line)" stroke-width="1.4"/><circle cx="27" cy="34" r="3.4" fill="var(--hg-seed)" stroke="var(--hg-line)" stroke-width="1.2"/><circle cx="37" cy="34" r="3.4" fill="var(--hg-seed)" stroke="var(--hg-line)" stroke-width="1.2"/></svg>',
    persimmon: '<svg class="hg-ico" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 11L32 18" stroke="var(--hg-line)" stroke-width="2.4" stroke-linecap="round"/><ellipse cx="32" cy="36" rx="20" ry="17" fill="var(--hg-orange)" stroke="var(--hg-line)" stroke-width="2.2"/><ellipse cx="25" cy="30" rx="6.5" ry="4" transform="rotate(-18 25 30)" fill="var(--hg-orange-hi)" opacity=".85"/><path d="M18 19L32 23L46 19L39 27L32 25L25 27Z" fill="var(--hg-calyx)" stroke="var(--hg-line)" stroke-width="1.8" stroke-linejoin="round"/></svg>',
    wood: '<svg class="hg-ico" viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(-18 32 32)"><rect x="12" y="20" width="38" height="14" rx="5" fill="var(--hg-wood)" stroke="var(--hg-line)" stroke-width="2.2"/><ellipse cx="15" cy="27" rx="4" ry="7" fill="var(--hg-wood-hi)" stroke="var(--hg-line)" stroke-width="1.8"/><path d="M22 24L43 24M24 29L40 29" stroke="var(--hg-wood-dark)" stroke-width="1.5" stroke-linecap="round"/></g><g transform="rotate(14 34 38)"><rect x="15" y="33" width="36" height="13" rx="5" fill="var(--hg-wood-dark)" stroke="var(--hg-line)" stroke-width="2.2"/><ellipse cx="48" cy="39.5" rx="4" ry="6.5" fill="var(--hg-wood-hi)" stroke="var(--hg-line)" stroke-width="1.8"/></g></svg>',
    tung_oil: '<svg class="hg-ico" viewBox="0 0 64 64" aria-hidden="true"><path d="M26 14H38L36 21C44 25 48 33 46 44C44 50 38 53 32 53C26 53 20 50 18 44C16 33 20 25 28 21Z" fill="var(--hg-clay)" stroke="var(--hg-line)" stroke-width="2.2" stroke-linejoin="round"/><rect x="24" y="10" width="16" height="5" rx="2" fill="var(--hg-clay-dark)" stroke="var(--hg-line)" stroke-width="1.8"/><path d="M44 25C49 23 53 26 51 32C49 36 46 37 44 37" fill="none" stroke="var(--hg-line)" stroke-width="2.4" stroke-linecap="round"/><path d="M32 29C27 36 26 42 32 45C38 42 37 36 32 29Z" fill="var(--hg-flower)" stroke="var(--hg-line)" stroke-width="1.6"/><circle cx="30" cy="39" r="1.6" fill="var(--hg-flower-hi)"/></svg>',
    hoshigaki: '<svg class="hg-ico" viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="35" rx="22" ry="14" fill="var(--hg-leaf-autumn)" stroke="var(--hg-line)" stroke-width="2.2"/><ellipse cx="32" cy="33" rx="18" ry="10" fill="var(--hg-leaf-autumn-hi)" opacity=".45"/><path d="M18 32C22 36 26 36 28 33M36 33C38 36 42 36 46 32M25 40C30 43 34 43 39 40" fill="none" stroke="var(--hg-leaf-autumn-dark)" stroke-width="1.6" stroke-linecap="round"/><path d="M24 27L32 30L40 27L35 32L32 31L29 32Z" fill="var(--hg-trunk-dark)" stroke="var(--hg-line)" stroke-width="1.4" stroke-linejoin="round"/><circle cx="22" cy="30" r="1.4" fill="#fff" opacity=".6"/><circle cx="42" cy="35" r="1.2" fill="#fff" opacity=".6"/></svg>',
    charcoal: '<svg class="hg-ico" viewBox="0 0 64 64" aria-hidden="true"><g transform="rotate(-20 32 32)"><rect x="13" y="21" width="38" height="15" rx="3" fill="var(--hg-charcoal)" stroke="var(--hg-line)" stroke-width="2.2"/><ellipse cx="15" cy="28.5" rx="3.5" ry="7.5" fill="var(--hg-charcoal-hi)" stroke="var(--hg-line)" stroke-width="1.8"/><path d="M23 25H44M25 31H41" stroke="var(--hg-charcoal-hi)" stroke-width="1.5" stroke-linecap="round"/></g><g transform="rotate(15 35 41)"><rect x="20" y="36" width="30" height="12" rx="3" fill="var(--hg-charcoal)" stroke="var(--hg-line)" stroke-width="2.2"/><ellipse cx="48" cy="42" rx="3" ry="6" fill="var(--hg-charcoal-hi)" stroke="var(--hg-line)" stroke-width="1.6"/></g></svg>',
    oil_lamp: '<svg class="hg-ico" viewBox="0 0 64 64" aria-hidden="true"><path d="M23 50L25 44L39 44L41 50Z" fill="var(--hg-clay-dark)" stroke="var(--hg-line)" stroke-width="2" stroke-linejoin="round"/><path d="M12 31C12 41 20 45 32 45C44 45 52 41 52 31L46 31C42 33 22 33 18 31Z" fill="var(--hg-clay)" stroke="var(--hg-line)" stroke-width="2.2" stroke-linejoin="round"/><ellipse cx="32" cy="31" rx="18" ry="5" fill="var(--hg-clay-dark)" stroke="var(--hg-line)" stroke-width="1.8"/><path d="M47 29L55 28L51 34" fill="var(--hg-clay)" stroke="var(--hg-line)" stroke-width="1.8" stroke-linejoin="round"/><rect x="29" y="24" width="6" height="8" rx="1.5" fill="var(--hg-wood)" stroke="var(--hg-line)" stroke-width="1.4"/><path d="M32 25C27 19 29 13 32 8C35 13 37 19 32 25Z" fill="var(--hg-flame)" stroke="var(--hg-line)" stroke-width="1.4"/><path d="M32 24C30 20 31 16 32 13C33 16 34 20 32 24Z" fill="var(--hg-flame-hi)"/></svg>',
    luan_lights: '<svg class="hg-ico" viewBox="0 0 64 64" aria-hidden="true"><path d="M12 53V15M52 53V15" stroke="var(--hg-bamboo)" stroke-width="3.6" stroke-linecap="round"/><path d="M12 53V15M52 53V15" stroke="var(--hg-line)" stroke-width="1.2" stroke-linecap="round" opacity=".5"/><path d="M12 18Q32 34 52 18" fill="none" stroke="var(--hg-line)" stroke-width="1.8"/><g transform="translate(21 24)"><path d="M0 0C-5 3 -5 10 0 13C5 10 5 3 0 0Z" fill="var(--hg-lantern)" stroke="var(--hg-line)" stroke-width="1.6"/></g><g transform="translate(32 26)"><path d="M0 0C-5 3 -5 10 0 13C5 10 5 3 0 0Z" fill="var(--hg-lantern)" stroke="var(--hg-line)" stroke-width="1.6"/></g><g transform="translate(43 24)"><path d="M0 0C-5 3 -5 10 0 13C5 10 5 3 0 0Z" fill="var(--hg-lantern)" stroke="var(--hg-line)" stroke-width="1.6"/></g></svg>',
    xmas_lights: '<svg class="hg-ico" viewBox="0 0 64 64" aria-hidden="true"><path d="M32 10L16 54M32 10L48 54M32 10V54" stroke="var(--hg-bamboo)" stroke-width="3" stroke-linecap="round"/><ellipse cx="32" cy="34" rx="10" ry="2.5" fill="none" stroke="var(--hg-bamboo-dark)" stroke-width="1.6"/><ellipse cx="32" cy="46" rx="14" ry="3" fill="none" stroke="var(--hg-bamboo-dark)" stroke-width="1.6"/><circle cx="32" cy="10" r="3.5" fill="var(--hg-xy)" stroke="var(--hg-line)" stroke-width="1.4"/><circle cx="27" cy="24" r="3.2" fill="var(--hg-xr)" stroke="var(--hg-line)" stroke-width="1.2"/><circle cx="38" cy="29" r="3.2" fill="var(--hg-xb)" stroke="var(--hg-line)" stroke-width="1.2"/><circle cx="23" cy="38" r="3.2" fill="var(--hg-xg)" stroke="var(--hg-line)" stroke-width="1.2"/><circle cx="36" cy="43" r="3.2" fill="var(--hg-xy)" stroke="var(--hg-line)" stroke-width="1.2"/><circle cx="42" cy="49" r="3.2" fill="var(--hg-xr)" stroke="var(--hg-line)" stroke-width="1.2"/></svg>',
    camphor_stool: '<svg class="hg-ico" viewBox="0 0 64 64" aria-hidden="true"><path d="M22 33L19 50M42 33L45 50" stroke="var(--hg-wood-dark)" stroke-width="4" stroke-linecap="round"/><path d="M16 33L13 53M48 33L51 53" stroke="var(--hg-wood)" stroke-width="4.8" stroke-linecap="round"/><path d="M16 33L13 53M48 33L51 53" stroke="var(--hg-line)" stroke-width="1.3" stroke-linecap="round" opacity=".5"/><rect x="10" y="23" width="44" height="11" rx="3.5" fill="var(--hg-wood)" stroke="var(--hg-line)" stroke-width="2.2"/><ellipse cx="32" cy="24" rx="21" ry="4" fill="var(--hg-wood-hi)" stroke="var(--hg-line)" stroke-width="1.6"/></svg>'
  };
  function itemIconHtml(k) { return ITEM_SVG[k] || esc(ITEM_ICON[k] || '📦'); }
  var MAX_PLOTS = GD.MAX_PLOTS; // 庭院最多幾塊地（暫定；地愛濟，排版自動變格狀）
  // 階段：落泥、生筍、樹秧、大樹、開花、打子（結出種莢，預埋往後會有產物个伏筆）。at＝累積淋幾滴到這階段（暫定）
  var STAGES = ['🌰 落泥', '🌱 生筍', '🌿 樹秧', '🌳 大樹', '🌸 開花', '🫘 打子'].map(function (name, i) {
    return { at: CAT.SPECIES.common.stages[i], name: name };
  });

  function dayStr(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function todayStr() { return dayStr(new Date()); }

  // ---- 這台裝置个私人狀態 ----
  function loadLocal() {
    var l = null;
    try { l = JSON.parse(localStorage.getItem(LOCAL_KEY) || 'null'); } catch (e) { /* 壞掉就重生 */ }
    l = l || {};
    if (!/^[A-Za-z0-9_-]{1,40}$/.test(l.dev || '')) l.dev = 'd' + Math.random().toString(36).slice(2, 8);
    l.seq = l.seq | 0;
    l.sel = typeof l.sel === 'string' ? l.sel : GD.STARTER;
    // 看過哪些解鎖（淨在本機、毋同步）：有沒看過个才跳提示
    l.seenUnl = Array.isArray(l.seenUnl) ? l.seenUnl.filter(function (t) { return typeof t === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(t); }).slice(0, 200) : [];
    return l;
  }
  function saveLocal() { try { localStorage.setItem(LOCAL_KEY, JSON.stringify(local)); } catch (e) { /* 無法存就算 */ } }
  var local = loadLocal();
  saveLocal();
  var view = { z: 1, x: 0, y: 0 }; // 地形畫面个縮放摎平移（淨在本機、毋同步、毋存）

  // ---- 載入帳本（含升級、備份、新版本保護） ----
  var G = null;           // 帳本
  var newerFlag = false;  // 資料來自較新个版本：毋讀、毋改、毋推
  var pending = null;     // 有愛使用者同意个升級步驟
  var rawStored = null;

  function backupRaw(raw, from) {
    try {
      localStorage.setItem(BACKUP_PREFIX + 'v' + from + '-' + Date.now(), JSON.stringify(raw));
      var keys = [];
      for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k && k.indexOf(BACKUP_PREFIX) === 0) keys.push(k); }
      keys.sort(); // 時間戳記由小到大
      while (keys.length > 3) localStorage.removeItem(keys.shift());
    } catch (e) { /* 備份失敗毋阻擋 */ }
  }
  // 先同步、再解鎖：有開雲端同步，網頁一打開先等第一次同步結束（成功、失敗、離線都算）才判斷解鎖觸發，免得兩台各抽各个。
  // 最多等 8 秒（同步卡住也毋會一直擋著）。cloud-sync.js 同步結束會呼叫 hakfaGarden.syncSettled()。
  var unlockHold = false;
  var UNLOCK_HOLD_MS = 8000, holdTimer = null;
  try { unlockHold = !!localStorage.getItem('hakkaSyncKey'); } catch (e) { unlockHold = false; }
  function releaseUnlockHold() {
    if (!unlockHold) return;
    unlockHold = false;
    if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
    if (typeof G === 'object' && G && !newerFlag && !pending && GD.pendingTriggers(G).length) persist(false);
    if (dock && dock.refresh) dock.refresh();
  }
  if (unlockHold) holdTimer = setTimeout(releaseUnlockHold, UNLOCK_HOLD_MS);
  function randomSeed() { return Math.floor(Math.random() * 2147483646) + 1; }
  function loadLedger(consented) {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
    rawStored = raw;
    var res = GD.normalize(raw, { dev: local.dev, day: todayStr(), seed: randomSeed() }, { consented: !!consented });
    if (res.newer) { newerFlag = true; G = GD.emptyState(todayStr()); return; }
    if (res.pendingConsent) { pending = res.pendingConsent; G = GD.emptyState(todayStr()); return; }
    pending = null;
    G = res.state;
    var seeded = false;
    if (!G.rid) { G.rid = 'r' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); seeded = true; } // 帳本代號：建立時隨機一次，之後永遠毋變（解鎖抽籤用）；兩台同步後收斂到字典序較小个
    if (!G.seed) { G.seed = randomSeed(); seeded = true; } // 地圖種子：新存檔隨機一個，之後同步會收斂到同一座山
    if (res.steps.length) { backupRaw(raw, res.from); persist(false); } // 升級前先備份，再寫新格式
    else if (seeded) { persist(false); }
    else if (!unlockHold && GD.pendingTriggers(G).length) { persist(false); } // 回溯檢查解鎖觸發（升級前已種滿棵數个人）
  }

  // 讀取模型：畫面用个唯讀推算結果（每次帳本有變就重算）
  var state = { bank: 0, plots: [], sel: 0, seeds: {}, credited: 0, audio: 0 };
  // 共用合成紀錄（js/guarden/crafts.js，同步欄位 guarden）；模組無載入就當空个
  function craftsData() { return window.guardenCrafts ? window.guardenCrafts.get() : null; }
  function rebuild() {
    var d = GD.derive(G, craftsData()), t = todayStr();
    // n＝有效淋水量（已扣掉收成退回个滴數；沒收成過就等於累積淋水量），畫面个階段摎「已淋幾滴」都用它
    var plots = d.plots.map(function (q) { return { id: q.id, k: q.k, n: q.p, x: q.x, y: q.y, t: q.t || 0, h: q.h, big: q.stage >= 5 && GD.isBig(G, q.id, q.h + 1) }; });
    // 未切開个大粒（收成過、是大粒、還無切）；放置中个裝飾清單
    var bigs = [];
    d.plots.forEach(function (q, i) { q.bigs.forEach(function (b) { if (!b.cut) bigs.push({ plot: q.id, round: b.round, k: q.k, no: i + 1 }); }); });
    var decos = Object.keys(G.deco || {}).sort().filter(function (id) { var q = G.deco[id]; return q.off === 0 && CAT.ITEMS[q.k]; }).map(function (id) { var q = G.deco[id]; return { id: id, k: q.k, x: q.x, y: q.y }; });
    var sel = 0;
    for (var i = 0; i < plots.length; i++) if (plots[i].id === local.sel) sel = i;
    state = { bank: d.bank, owe: Math.max(0, -d.rawBank), plots: plots, sel: sel, seeds: d.seeds, credited: G.earned[t] | 0, audio: GD.audioTotal(G, t), unlocked: d.unlocked, gifts: d.gifts, warehouse: d.warehouse, short: d.short, frags: d.frags, placed: d.placed, harvTotal: d.harvTotal, pending: d.pendingCrafts, bigs: bigs, decos: decos };
    Object.keys(SEEDS).forEach(function (k) { if (!(k in state.seeds)) state.seeds[k] = 0; });
    return d;
  }
  function persist(notify) {
    if (newerFlag || pending) return; // 讀毋懂个版本，毋寫
    if (!unlockHold) GD.applyUnlocks(G, new Date().getMonth() + 1, todayStr()); // 回溯／新達成个解鎖觸發：記進帳本（畫面提示下一步做）
    try { localStorage.setItem(KEY, JSON.stringify(G)); } catch (e) { /* 無法存就算 */ }
    rebuild();
    if (notify !== false) {
      try { window.dispatchEvent(new CustomEvent('hakfa-garden-change')); } catch (e) { /* 舊瀏覽器就算 */ }
      if (typeof window.triggerCloudSync === 'function') { try { window.triggerCloudSync(); } catch (e) { /* 同步失敗毋影響遊戲 */ } }
    }
  }
  loadLedger(false);
  rebuild();

  // ---- 入帳：由學習統計、完整播完个音檔推算，淨增毋減 ----
  function statsCounts(day) {
    var c = LE.counts(day);
    return [c.review, c.fresh];
  }
  function earnedForDay(day) {
    var c = statsCounts(day), b = G.base[day] || [0, 0];
    return Math.floor(Math.max(0, c[0] - b[0]) / REVIEW_PER_DROP) +
           Math.floor(Math.max(0, c[1] - b[1]) / NEW_PER_DROP) +
           Math.floor(GD.audioTotal(G, day) / AUDIO_PER_DROP);
  }
  // 重算入帳，回傳這次新增个滴數（冪等：重複呼叫毋會重複給）
  function sync() {
    if (newerFlag || pending) return 0;
    var t = todayStr(), before = GD.derive(G).earnedTotal, changed = false;
    if (!G.since) { G.since = t; changed = true; }
    var d = new Date();
    for (var i = RECALC_DAYS - 1; i >= 0; i--) {
      var dd = new Date(d.getFullYear(), d.getMonth(), d.getDate() - i), ds = dayStr(dd);
      if (ds < G.since) continue; // 開始日前背个毋算（舊資料升級前已經算過）
      if (GD.setEarned(G, ds, earnedForDay(ds))) changed = true;
    }
    if (changed) persist(true); else rebuild();
    return Math.max(0, GD.derive(G).earnedTotal - before);
  }

  function stageIndex(poured, kind) { // poured：已扣掉收成个有效滴數；kind 無傳就當相思樹
    return GD.stageOfP(CAT.species(kind || 'common'), poured);
  }

  // 選著个地塊个說明：「選著第 3 塊地・柿樹・11/29 種・第 1 日」；t＝0（早期種下）就無日數。日期用本地時間，種下該日算第 1 日
  function plantInfo(q) {
    if (!q || !q.t) return '早期種下';
    var d = new Date(q.t), n = new Date();
    var days = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 86400000) + 1;
    return (d.getMonth() + 1) + '/' + d.getDate() + ' 種・第 ' + Math.max(1, days) + ' 日';
  }
  function selInfo() {
    var q = selPlot();
    return '選著第 ' + (state.sel + 1) + ' 塊地・' + (q ? CAT.species(q.k).name : '') + '・' + plantInfo(q);
  }
  function selPlot() { return state.plots[state.sel] || state.plots[0]; }
  function totalPoured() { return state.plots.reduce(function (a, q) { return a + q.n; }, 0); }

  function pour() {
    if (newerFlag || pending) return null;
    sync(); // 先處理換日
    var q = selPlot();
    if (!q) return null;
    if (stageIndex(q.n, q.k) >= STAGES.length - 1) return null; // 打子矣，愛先收成（收成介面下一步做）
    var before = stageIndex(q.n, q.k);
    if (!GD.pour(G, q.id, local.dev)) return null; // 淋水無日限：一日就看著一欉樹開花也做得
    persist(true);
    return { grew: stageIndex(selPlot().n, selPlot().k) > before, stage: stageIndex(selPlot().n, selPlot().k) };
  }

  // 收成：選著个樹愛已打子；記一筆（輪次→時間），樹退回大樹，物品進倉庫。回傳 { item, count } 抑係 null
  function harvest() {
    if (newerFlag || pending) return null;
    sync();
    var q = selPlot();
    if (!q || stageIndex(q.n, q.k) < STAGES.length - 1) return null;
    var round = (q.h | 0) + 1, big = GD.isBig(G, q.id, round);
    if (!GD.harvest(G, q.id, Date.now())) return null;
    persist(true);
    // 這次拿到个全部物品（樹種个物品＋每次收成附贈个，例：桐花、桐子、柴）
    var items = CAT.itemsOf(CAT.species(q.k)).map(function (it) { return { item: it, n: 1 }; });
    Object.keys(CAT.HARVEST_EXTRA).forEach(function (it) { items.push({ item: it, n: CAT.HARVEST_EXTRA[it] }); });
    var item = items[0].item; // 相容舊欄位：第一個物品
    return { item: item, count: (state.warehouse || {})[item] || 0, items: items, big: big ? round : 0, plot: q.id };
  }

  // ---- G1b-2：切開大粒、加工合成、放置 ----
  function nowMs() { return Date.now(); }
  function itemName(k) { return CAT.ITEMS[k] ? CAT.ITEMS[k].name : k; }
  function prizeText(pz) {
    if (pz.kind === 'seed') return '樹仁 1 粒（' + CAT.species(pz.species).name + '）';
    if (pz.kind === 'drops') return '水 ' + pz.n + ' 滴';
    if (pz.kind === 'wood') return '柴 ' + pz.n + ' 個';
    return itemName(pz.item) + ' ' + pz.n + ' 個';
  }
  function prizeIcon(pz) {
    if (pz.kind === 'seed') return '🌰';
    if (pz.kind === 'drops') return '💧';
    if (pz.kind === 'wood') return itemIconHtml('wood');
    return itemIconHtml(pz.item);
  }
  // 切開一粒大粒；成功回傳 { prize, text, icon }，失敗（毋是大粒、切過矣）回傳 null
  function cutBigAt(plotId, round) {
    if (newerFlag || pending) return null;
    if (!GD.cutBig(G, plotId, round, nowMs())) return null;
    persist(true);
    var d = GD.derive(G, craftsData(), nowMs()), pr = d.prizes.filter(function (z) { return z.plot === plotId && z.round === Number(round); })[0];
    if (!pr) return null;
    return { prize: pr.prize, text: prizeText(pr.prize), icon: prizeIcon(pr.prize) };
  }
  var PROC_VERB = { hoshigaki: '曬', charcoal: '燒' }; // 等待个加工，動詞（無列就「做」）
  function waitText(ms) { // 「5 小時」「明仔日」
    if (ms >= CAT.DAY_MS * 2) return Math.ceil(ms / CAT.DAY_MS) + ' 日';
    if (ms >= CAT.DAY_MS) return ms === CAT.DAY_MS ? '1 日' : '2 日';
    if (ms >= 3600000) return Math.ceil(ms / 3600000) + ' 小時';
    return Math.max(1, Math.ceil(ms / 60000)) + ' 分鐘';
  }
  // 做一次加工／合成；回傳 { ok, text } 抑 { ok:false, text }
  function craftIt(recipeId) {
    var rc = CAT.RECIPES[recipeId], gc = window.guardenCrafts;
    if (!rc || !gc) return { ok: false, text: '做毋成' };
    var r = gc.craft(recipeId, nowMs());
    if (!r.ok) return { ok: false, text: r.reason === 'month' ? '這個月做毋得（限 ' + rc.months.join('、') + ' 月）' : r.reason === 'missing' ? '材料毋夠' : '做毋成' };
    rebuild();
    return { ok: true, text: craftText(recipeId) };
  }
  function craftText(recipeId) { // 做好之後个提示：「做好油燈 1 個」「柿餅開始曬，明仔日好」
    var rc = CAT.RECIPES[recipeId];
    if (rc.wait > 0) return itemName(Object.keys(rc.out)[0]) + '開始' + (PROC_VERB[recipeId] || '做') + '，' + (rc.wait === CAT.DAY_MS ? '明仔日' : waitText(rc.wait) + '後') + '好';
    return '做好' + Object.keys(rc.out).map(function (it) { return itemName(it) + ' ' + rc.out[it] + ' 個'; }).join('、');
  }
  function placeItem(item, x, y) {
    if (newerFlag || pending) return null;
    var id = GD.place(G, item, x, y, nowMs(), local.dev, craftsData());
    if (id) persist(true);
    return id;
  }
  function unplaceItem(id) {
    if (newerFlag || pending || !GD.unplace(G, id, nowMs())) return false;
    persist(true);
    return true;
  }
  // 裝飾放置檢查：離樹幹毋好忒近（用 TOO_CLOSE 个一半）、地面範圍內。回傳 '' 抑原因
  function decoSpotWhy(x, y) {
    if (!(x >= 0 && x <= 10000 && y >= 0 && y <= 10000)) return '忒遠矣，放佇家鄉山谷裡肚';
    var tc = GD.TOO_CLOSE;
    for (var i = 0; i < state.plots.length; i++) {
      var q = state.plots[i];
      if (q.x === undefined) continue;
      var ex = (q.x - x) / (tc.dx / 2), ey = (q.y - y) / (tc.dy / 2);
      if (ex * ex + ey * ey < 1) return '忒近別欉樹矣，挑較遠个位';
    }
    return '';
  }

  // 解鎖提示：帳本裡有、這台裝置還無看過个解鎖，挑出來（只跳一次；看過記在 hakfaGardenLocal，毋同步）
  var toastList = null; // 等著顯示个新樹種名稱
  function takeUnseenUnlocks() {
    if (newerFlag || pending || !G) return;
    var out = [];
    CAT.TRIGGERS.forEach(function (t) {
      var k = G.unl[t.id];
      if (k && local.seenUnl.indexOf(t.id) < 0) { local.seenUnl.push(t.id); out.push(CAT.species(k).name); }
    });
    if (out.length) { saveLocal(); toastList = (toastList || []).concat(out); }
  }

  // 水缸換種子：回傳 true／false（水毋夠、毋識這種種子）
  function buySeed(kind) {
    var d = SEEDS[kind];
    if (newerFlag || pending || !d || !GD.canBuy(G, kind, new Date().getMonth() + 1) || !GD.buy(G, kind, d.price, local.dev)) return false;
    persist(true);
    return true;
  }
  // 種下一粒種子：多一塊地（地滿就毋得）
  function plant(kind, pos) {
    if (newerFlag || pending || !SEEDS[kind]) return false;
    local.seq++;
    var id = local.dev + '_' + local.seq;
    if (!GD.plant(G, kind, id, Math.floor(Date.now() / 1000), MAX_PLOTS, pos, Date.now())) { local.seq--; return false; }
    local.sel = id; saveLocal();
    persist(true);
    return true;
  }
  function canPlaceAt(x, y) { return !newerFlag && !pending && GD.canPlaceAt(G, x, y); }
  function selectPlot(i) {
    if (i < 0 || i >= state.plots.length) return;
    local.sel = state.plots[i].id; saveLocal();
    rebuild();
  }

  // ---- 雲端同步介面（由 js/cloud-sync.js 呼叫） ----
  // 匯出：新版本抑係待同意時毋推（回傳 null），免得蓋掉別台較新个資料
  function exportForSync() {
    if (newerFlag || pending) return null;
    return JSON.parse(JSON.stringify(G));
  }
  // 合併雲端／備份資料進來；回傳 { skipped, pushNeeded }。冪等，合併順序毋影響結果。
  function mergeIncoming(raw) {
    if (!raw || typeof raw !== 'object') return { skipped: true, pushNeeded: false };
    if (newerFlag || pending) return { skipped: true, pushNeeded: false };
    var res = GD.normalize(raw, { dev: local.dev, day: todayStr() });
    if (res.newer) { newerFlag = true; return { skipped: true, pushNeeded: false }; } // 雲端係較新版本，這台毋碰
    if (res.pendingConsent) return { skipped: true, pushNeeded: false };
    var merged = GD.merge(G, res.state);
    var seedMoved = merged.seed !== G.seed;
    if (seedMoved) nudgeOutOfWater(merged, merged.seed); // 別台重生了地圖：落到新小溪裡个樹挪到附近旱地
    var localChanged = !GD.equal(merged, G);
    G = merged;
    if (!G.since) G.since = todayStr();
    sync(); // 同步下來个答題統計，馬上補入帳
    if (localChanged) persist(false);
    rebuild();
    if (dock.refresh) dock.refresh();
    return { skipped: false, pushNeeded: !GD.equal(G, res.state) };
  }

  // ---- 開發者面板：淨開發測試用，預設毋顯示 ----
  // 開啟：網址加 ?garden-dev=1（會記在 localStorage.hakfaGardenDev）；關閉：?garden-dev=0
  function devEnabled(opts) {
    if (opts && opts.dev) return true;
    try {
      var m = /[?&]garden-dev=([01])/.exec(location.search);
      if (m) { localStorage.setItem('hakfaGardenDev', m[1]); }
      return localStorage.getItem('hakfaGardenDev') === '1';
    } catch (e) { return false; }
  }
  // 歸零、降階這類「減少」个操作，帳本做無到（只增不減），愛用「新紀元」：高紀元會取代所有裝置个舊紀元資料
  function rewrite(fn) {
    G = GD.newEpoch(G, Date.now(), fn);
    persist(true);
  }
  // 新地圖个小溪若壓著某欉樹，就把樹沿螺旋往外挪到最近个旱地（地塊座標 0~10000，保持在 200~9800 內）
  function nudgeOutOfWater(g, seed) {
    var T = window.hakfaGarden3D;
    if (!T) return;
    function wet(px, py) { var w = T.plotToWorld(px, py); return T.isWater(seed, w.x, w.y) || (T.waterDist ? T.waterDist(seed, w.x, w.y) < 11 : T.streamD(seed, w.x, w.y) < 26); }
    Object.keys(g.plots).forEach(function (id) {
      var q = g.plots[id];
      if (q.x === undefined || q.y === undefined || !wet(q.x, q.y)) return;
      var w = T.plotToWorld(q.x, q.y);
      for (var r = 24; r <= 480; r += 24) {
        for (var a = 0; a < 12; a++) {
          var ang = a / 12 * 6.2832, pp = T.worldToPlot(w.x + Math.cos(ang) * r, w.y + Math.sin(ang) * r), nx = Math.round(pp.x), ny = Math.round(pp.y);
          if (nx < 200 || nx > 9800 || ny < 200 || ny > 9800 || wet(nx, ny)) continue;
          q.x = nx; q.y = ny; return;
        }
      }
    });
  }
  var dev = {
    addBank: function (n) { GD.adjust(G, local.dev, n, 0); persist(true); },
    clearBank: function () { GD.adjust(G, local.dev, 0, GD.derive(G).bank); persist(true); },
    // 今日入帳歸零，並以「現在」為新基準：今日已答个題數、已播个音檔毋再算，淨計往後新增个
    resetToday: function () {
      var t = todayStr(), c = statsCounts(t);
      rewrite(function (g) { delete g.earned[t]; delete g.audio[t]; g.base[t] = [c[0], c[1]]; });
    },
    setStage: function (i) {
      var q = selPlot(), target = CAT.species(q.k).stages[i];
      // 開發用个「長到某階段」毋扣水缸：淋下去个滴數同時記一筆 adj 加回來，免得水缸變負數（20261203：這款情形害水滴入帳一直填洞、badge 毋見）
      if (target > q.n) { G.spent[q.id] = G.spent[q.id] || {}; G.spent[q.id][local.dev] = (G.spent[q.id][local.dev] | 0) + (target - q.n); GD.adjust(G, local.dev, target - q.n, 0); persist(true); }
      else rewrite(function (g) { g.spent[q.id] = {}; g.spent[q.id][local.dev] = target; });
    },
    addSeed: function (kind) { if (SEEDS[kind]) { GD.addSeed(G, kind, local.dev); persist(true); } },
    // 重生地圖：換一個新个地圖種子（整座山、小溪重新長）。樹、水缸、種子都保留；落到新小溪裡个樹會自動挪到附近旱地。
    // 種子帶版本號 sv（合併取 sv 較大者），毋使開新紀元，別台還無同步个進度毋會被蓋掉；帳本代號 rid 毋變，解鎖抽籤毋受影響
    rerollMap: function () {
      var seed = randomSeed();
      G.seed = seed; G.sv = (G.sv | 0) + 1;
      nudgeOutOfWater(G, seed);
      persist(true);
      return seed;
    },
    resetAll: function () {
      var t = todayStr(), c = statsCounts(t), ep = Math.max(Date.now(), G.ep + 1);
      var keepRid = G.rid, keepSv = G.sv; G = GD.emptyState(t, G.seed); G.rid = keepRid; G.sv = keepSv; G.ep = ep; G.base[t] = [c[0], c[1]]; // 保留同一座山
      local.sel = GD.STARTER; saveLocal();
      persist(true);
    }
  };

  // 庭院標題：「<名>个客源翠丹墀坪／庭院」；無設定名仔就淨「客源翠丹墀坪／庭院」
  function userName() {
    try { return (localStorage.getItem('hakkaUserName') || '').trim(); } catch (e) { return ''; }
  }
  function gardenTitle() {
    var n = userName();
    return (n ? n + '个' : '') + '客源翠丹墀坪／庭院';
  }
  function esc(t) {
    return String(t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // ---- 相思樹（臺灣北部丘陵最常見个樹）手繪風 SVG：200×240 畫布，地面約 y=208 ----
  // 顏色全部用 CSS 變數（見 injectStyle），淺色／暗色自動切換；毋用濾鏡、毋做常駐動畫（省 GPU）。
  var V = function (n) { return 'var(--hg-' + n + ')'; };
  function rng(seed) { var x = seed >>> 0; return function () { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; }; }
  function blob(cx, cy, rx, ry, seed, n, j) { // 不規則形狀，手繪感由形狀本身來
    n = n || 9; j = j == null ? 0.13 : j;
    var r = rng(seed), pt = [], i;
    for (i = 0; i < n; i++) { var a = (i / n) * Math.PI * 2, k = 1 + (r() - 0.5) * 2 * j; pt.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); }
    var d = 'M' + pt[0][0].toFixed(1) + ' ' + pt[0][1].toFixed(1);
    for (i = 0; i < n; i++) {
      var p0 = pt[(i - 1 + n) % n], p1 = pt[i], p2 = pt[(i + 1) % n], p3 = pt[(i + 2) % n];
      d += 'C' + (p1[0] + (p2[0] - p0[0]) / 6).toFixed(1) + ' ' + (p1[1] + (p2[1] - p0[1]) / 6).toFixed(1) + ' ' + (p2[0] - (p3[0] - p1[0]) / 6).toFixed(1) + ' ' + (p2[1] - (p3[1] - p1[1]) / 6).toFixed(1) + ' ' + p2[0].toFixed(1) + ' ' + p2[1].toFixed(1);
    }
    return d + 'Z';
  }
  function sp(d, fill, line, w, extra) {
    return '<path d="' + d + '" fill="' + fill + '"' + (line ? ' stroke="' + line + '" stroke-width="' + (w || 1.5) + '" stroke-linejoin="round" stroke-linecap="round"' : '') + (extra || '') + '/>';
  }
  function limb(d, w) { // 有輪廓个枝幹
    return '<path d="' + d + '" fill="none" stroke="' + V('line') + '" stroke-width="' + (w + 3) + '" stroke-linecap="round"/>' +
      '<path d="' + d + '" fill="none" stroke="' + V('trunk') + '" stroke-width="' + w + '" stroke-linecap="round"/>' +
      '<path d="' + d + '" fill="none" stroke="' + V('trunk-dark') + '" stroke-width="' + Math.max(1, w * 0.22) + '" stroke-linecap="round" opacity=".5" transform="translate(' + (w * 0.18) + ' 0)"/>';
  }
  function sickle(x, y, rot, sc, fill) { // 相思樹个葉：彎月形
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + sc + ')"><path d="M0 0C5 -9 14 -11 24 -6C15 -7 6 -4 0 0Z" fill="' + fill + '" stroke="' + V('line') + '" stroke-width="1.1" stroke-linejoin="round"/></g>';
  }
  function pom(x, y, sc) { // 金黃絨球花
    var g = '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')"><circle r="4.4" fill="' + V('flower') + '" stroke="' + V('line') + '" stroke-width=".8"/><circle r="2.6" cx="-.8" cy="-.8" fill="' + V('flower-hi') + '"/>';
    for (var i = 0; i < 6; i++) g += '<circle cx="' + (Math.cos(i * 1.05) * 3.6).toFixed(1) + '" cy="' + (Math.sin(i * 1.05) * 3.6).toFixed(1) + '" r=".7" fill="' + V('flower-hi') + '"/>';
    return g + '</g>';
  }
  function pod(x, y, rot, sc) { // 種莢：扁平微扭、節間收縮个褐色豆莢，隱約見得相思豆
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + sc + ')">' +
      '<path d="M0 0C3 4 3.4 7 1.2 10C3.2 13 3 17 -1 21C-3.4 18 -3.2 14 -1.4 11C-3.2 8 -2.8 4 0 0Z" fill="' + V('pod') + '" stroke="' + V('line') + '" stroke-width="1.1" stroke-linejoin="round"/>' +
      '<path d="M0 3C1 6 1 9 0 11C1 14 .6 17 -.4 19" fill="none" stroke="' + V('pod-hi') + '" stroke-width=".8" stroke-linecap="round"/>' +
      '<circle cx=".4" cy="6.2" r="1.4" fill="' + V('seed') + '"/><circle cx="0" cy="14.5" r="1.4" fill="' + V('seed') + '"/></g>';
  }
  function cluster(cx, cy, rx, ry, seed, leaves) { // 一叢疏疏个樹葉
    var o = '', r = rng(seed + 7), i;
    o += sp(blob(cx, cy, rx, ry, seed, 9, 0.16), V('leaf-dark'), V('line'), 1.4, ' opacity=".92"');
    o += sp(blob(cx - rx * 0.06, cy - ry * 0.1, rx * 0.84, ry * 0.76, seed + 3, 9, 0.16), V('leaf'), null, 0, ' opacity=".95"');
    o += sp(blob(cx - rx * 0.28, cy - ry * 0.34, rx * 0.4, ry * 0.3, seed + 5, 7, 0.18), V('leaf-light'), null, 0, ' opacity=".85"');
    for (i = 0; i < leaves; i++) {
      var a = r() * Math.PI * 2, d = r() * 0.8;
      o += sickle((cx + Math.cos(a) * rx * d - 9).toFixed(1), (cy + Math.sin(a) * ry * d).toFixed(1), (r() * 360).toFixed(0), (0.5 + r() * 0.3).toFixed(2), r() > 0.5 ? V('leaf-mid') : V('leaf-light'));
    }
    return o;
  }
  function sparkle(x, y, sc) { return '<path transform="translate(' + x + ' ' + y + ') scale(' + sc + ')" d="M0 -6L1.6 -1.6L6 0L1.6 1.6L0 6L-1.6 1.6L-6 0L-1.6 -1.6Z" fill="' + V('spark') + '"/>'; }

  // 季節判斷（依當地月份 1~12，可由 __hakfaGardenNow 或參數 month 指定）
  function nowMonth(month) {
    var m = month | 0;
    if (m >= 1 && m <= 12) return m;
    var d = window.__hakfaGardenNow ? new Date(window.__hakfaGardenNow) : new Date();
    return d.getMonth() + 1;
  }
  // 臺灣欒樹 4 色季節條件：3–8 月翠綠、9–10 月金黃花穗（10 月兼見初生粉紅蒴果）、11 月粉紅氣囊蒴果、12–2 月冬葉轉黃褐稀疏＋乾燥褐化蒴果
  function luanSeason(mo) {
    if (mo >= 3 && mo <= 8) return 'green';
    if (mo === 9 || mo === 10) return 'bloom';
    if (mo === 11) return 'fruit';
    return 'winter';
  }
  function seasonKey(kind, mo) {
    if (kind === 'luan') return mo === 10 ? 'bloom2' : luanSeason(mo);
    if (kind === 'persimmon') return (mo === 12 || mo <= 2) ? 'winter' : (mo >= 9 && mo <= 11 ? 'autumn' : 'green');
    if (kind === 'tung') return (mo === 4 || mo === 5) ? 'bloom' : ((mo === 12 || mo <= 2) ? 'winter' : 'green');
    if (kind === 'camphor') return (mo >= 2 && mo <= 4) ? 'flush' : 'green';
    return (mo === 5 || mo === 6) ? 'bloom' : 'green';
  }

  // stage 0~5；lod＝true（地塊多、每欉畫得小）時簡化葉片與花
  function groundBase(idx) {
    return '<ellipse cx="100" cy="212" rx="60" ry="10" fill="' + V('shadow') + '"/>' +
      sp(blob(100, 206, 44, 11, 7 + idx, 10, 0.07), V('soil'), V('line'), 1.4) +
      sp(blob(92, 203, 22, 4.5, 11, 8, 0.1), V('soil-dark'), null, 0, ' opacity=".35"');
  }
  function treeSvg0(idx, lod, kind, mo) {
    mo = nowMonth(mo);
    if (kind && kind !== 'common' && SPFN[kind]) return speciesTree(kind, idx, lod, mo);
    var g = groundBase(idx);
    if (idx === 0) { // 落泥：種子細細粒、扁扁、深褐色
      return g + sp(blob(100, 199, 7, 5, 3, 7, 0.1), V('seed'), V('line'), 1.2) + sp(blob(98, 197, 2.6, 1.6, 5, 6, 0.1), V('seed-hi'), null, 0, ' opacity=".8"') + sparkle(120, 178, 1) + sparkle(80, 164, 0.7);
    }
    if (idx === 1) { // 生筍：幼苗是羽狀複葉（像蕨）
      g += limb('M100 204C100 192 99 180 101 168', 3);
      [-1, 1].forEach(function (sd) {
        for (var i = 0; i < 6; i++) {
          var ex = 101 + sd * (6 + i * 4.5), ey = 168 - i * 1.2;
          g += '<ellipse cx="' + ex + '" cy="' + ey + '" rx="3.2" ry="1.7" transform="rotate(' + (sd * -18) + ' ' + ex + ' ' + ey + ')" fill="' + V('leaf-mid') + '" stroke="' + V('line') + '" stroke-width=".7"/>';
        }
      });
      return g + '<ellipse cx="102" cy="162" rx="3" ry="3.2" fill="' + V('leaf-light') + '" stroke="' + V('line') + '" stroke-width=".8"/>' + sparkle(130, 150, 0.8);
    }
    if (idx === 2) { // 樹秧：細長微彎，開始有彎月形葉
      g += limb('M100 206C97 186 104 170 99 148', 6) + limb('M99 168C86 160 76 154 70 144', 3) + limb('M101 158C114 150 124 146 130 136', 2.6);
      return g + cluster(72, 136, 22, 11, 41, lod ? 2 : 5) + cluster(130, 128, 22, 11, 42, lod ? 2 : 5) + cluster(100, 124, 28, 13, 43, lod ? 2 : 6);
    }
    // 大樹／開花／打子：彎曲个主幹、三根枝、七叢疏葉
    g += limb('M100 206C94 180 108 160 96 134C92 120 98 112 100 100', 11) + limb('M99 156C84 146 70 138 56 124', 5) + limb('M101 140C118 132 132 122 146 108', 5) + limb('M97 120C90 108 86 100 82 88', 4);
    var cs = [[52, 116, 28, 14], [76, 96, 30, 15], [104, 82, 32, 15], [132, 98, 30, 15], [150, 112, 26, 13], [100, 108, 34, 15], [70, 128, 22, 11]];
    cs.forEach(function (c, i) { g += cluster(c[0], c[1], c[2], c[3], 51 + i * 5, lod ? 2 : 6); });
    var fr = rng(9), f, c, a, d;
    if (idx === 3 && (mo === 5 || mo === 6)) { // 初夏相思樹花季
      for (f = 0; f < (lod ? 8 : 20); f++) {
        c = cs[Math.floor(fr() * cs.length)]; a = fr() * Math.PI * 2; d = 0.4 + fr() * 0.6;
        g += pom((c[0] + Math.cos(a) * c[2] * d).toFixed(1), (c[1] + Math.sin(a) * c[3] * d - 2).toFixed(1), (0.65 + fr() * 0.45).toFixed(2));
      }
    }
    if (idx === 4) { // 開花：金黃絨球花滿樹
      for (f = 0; f < (lod ? 10 : 26); f++) {
        c = cs[Math.floor(fr() * cs.length)]; a = fr() * Math.PI * 2; d = 0.4 + fr() * 0.6;
        g += pom((c[0] + Math.cos(a) * c[2] * d).toFixed(1), (c[1] + Math.sin(a) * c[3] * d - 2).toFixed(1), (0.7 + fr() * 0.5).toFixed(2));
      }
      g += sparkle(160, 64, 0.9) + sparkle(44, 56, 0.7);
    }
    if (idx === 5) { // 打子：殘留幾朵花，葉叢下垂著褐色種莢
      for (f = 0; f < (lod ? 3 : 7); f++) {
        c = cs[Math.floor(fr() * cs.length)]; a = fr() * Math.PI * 2; d = 0.4 + fr() * 0.6;
        g += pom((c[0] + Math.cos(a) * c[2] * d).toFixed(1), (c[1] + Math.sin(a) * c[3] * d - 2).toFixed(1), (0.65 + fr() * 0.35).toFixed(2));
      }
      for (f = 0; f < (lod ? 8 : 16); f++) {
        c = cs[Math.floor(fr() * cs.length)]; d = (fr() - 0.5) * 1.5;
        g += pod((c[0] + d * c[2] * 0.8).toFixed(1), (c[1] + c[3] * 0.55).toFixed(1), ((fr() - 0.5) * 24).toFixed(0), (0.8 + fr() * 0.35).toFixed(2));
      }
      g += sparkle(160, 64, 0.8);
    }
    return g;
  }

  // ---- 新樹種（樟樹、油桐、臺灣欒樹、柿樹）：各有自家樹冠輪廓、分枝、葉形摎葉色（相思樹係參照，其他愛明顯無共樣） ----
  // 顏色全用 CSS 變數（淺色／暗色各一套），毋用濾鏡、毋做動畫；路徑數量摎相思樹同一個量級，lod（地塊濟、畫得細）時再減半。
  function limbC(d, w, main, dark) { // 指定顏色个枝幹
    return '<path d="' + d + '" fill="none" stroke="' + V('line') + '" stroke-width="' + (w + 3) + '" stroke-linecap="round"/>' +
      '<path d="' + d + '" fill="none" stroke="' + V(main) + '" stroke-width="' + w + '" stroke-linecap="round"/>' +
      '<path d="' + d + '" fill="none" stroke="' + V(dark) + '" stroke-width="' + Math.max(1, w * 0.2) + '" stroke-linecap="round" opacity=".55" transform="translate(' + (w * 0.2) + ' 0)"/>';
  }
  function tinyLeaf(x, y, rot, sc, fill) { // 樟樹个細葉：細細一片、無描邊
    return '<ellipse cx="' + x + '" cy="' + y + '" rx="' + (3.6 * sc).toFixed(1) + '" ry="' + (1.9 * sc).toFixed(1) + '" transform="rotate(' + rot + ' ' + x + ' ' + y + ')" fill="' + fill + '"/>';
  }
  function heartLeaf(x, y, rot, sc, fill) { // 油桐个大葉：心形，微微三裂
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + sc + ')"><path d="M0 0C-13 -1 -16 -13 -8 -18C-5 -20 -2 -18 0 -14C2 -18 5 -20 8 -18C16 -13 13 -1 0 0Z" fill="' + fill + '" stroke="' + V('line') + '" stroke-width="1.1" stroke-linejoin="round"/><path d="M0 -1L0 -13M0 -6L-6 -10M0 -6L6 -10" stroke="' + V('line') + '" stroke-width=".6" fill="none" opacity=".4"/></g>';
  }
  function glossLeaf(x, y, rot, sc, fill, hi) { // 柿樹个寬橢圓葉，有亮面
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + sc + ')"><path d="M0 0C-9 -3 -10 -15 0 -19C10 -15 9 -3 0 0Z" fill="' + fill + '" stroke="' + V('line') + '" stroke-width="1.1" stroke-linejoin="round"/><path d="M-2 -4C-5 -8 -4 -13 -1 -15C-2 -11 -1 -7 -2 -4Z" fill="' + hi + '" opacity=".75"/></g>';
  }
  function frond(x, y, ang, len, sc, c1, c2) { // 欒樹个二回羽狀複葉：一根葉軸，兩邊細細葉片（兩條路徑做出羽毛感）
    var a = ang * Math.PI / 180, sa = Math.sin(a), ca = Math.cos(a), d = '', pts = [], t, i;
    for (i = 0; i <= 8; i++) { t = i / 8; pts.push([x + sa * len * t + sa * 3 * t * t, y - ca * len * t + 6 * t * t * len / 30]); }
    var rach = 'M' + pts.map(function (p) { return p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('L');
    for (i = 2; i <= 8; i++) {
      var p = pts[i], ll = (6.5 - i * 0.35) * sc;
      d += 'M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + 'l' + (-ca * ll * 1.2 - sa * ll * 0.6).toFixed(1) + ' ' + (-sa * ll * 1.2 - ca * ll * 0.6).toFixed(1) +
        'M' + p[0].toFixed(1) + ' ' + p[1].toFixed(1) + 'l' + (ca * ll * 1.2 - sa * ll * 0.6).toFixed(1) + ' ' + (sa * ll * 1.2 - ca * ll * 0.6).toFixed(1);
    }
    return '<path d="' + rach + d + '" fill="none" stroke="' + V(c2) + '" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="' + rach + d + '" fill="none" stroke="' + V(c1) + '" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>';
  }
  function bloom(x, y, sc) { // 桐花：五瓣白花，中心一點紅
    var o = '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')">';
    for (var i = 0; i < 5; i++) o += '<circle cx="' + (Math.cos(i * 1.2566 - 1.57) * 3.6).toFixed(1) + '" cy="' + (Math.sin(i * 1.2566 - 1.57) * 3.6).toFixed(1) + '" r="3" fill="' + V('bloom-white') + '" stroke="' + V('line') + '" stroke-width=".7"/>';
    return o + '<circle r="1.7" fill="' + V('bloom-red') + '"/></g>';
  }
  function berries(x, y, sc) { // 樟果：一串深紫小圓果
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')"><path d="M0 0L0 5M0 5L-5 9M0 5L5 9" stroke="' + V('line') + '" stroke-width="1.1" fill="none" stroke-linecap="round"/>' +
      [[0, 7], [-5.5, 11.5], [5.5, 11.5], [0, 13]].map(function (b) { return '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="3.1" fill="' + V('berry') + '" stroke="' + V('line') + '" stroke-width=".8"/><circle cx="' + (b[0] - 1) + '" cy="' + (b[1] - 1) + '" r=".9" fill="' + V('berry-hi') + '"/>'; }).join('') + '</g>';
  }
  function lantern(x, y, rot, sc, dry) { // 欒樹蒴果：粉紅色或冬日乾燥褐色小燈籠
    var c1 = dry ? V('lantern-dry') : V('lantern'), c2 = dry ? V('lantern-dry-hi') : V('lantern-hi');
    return '<g transform="translate(' + x + ' ' + y + ') rotate(' + rot + ') scale(' + sc + ')"><path d="M0 0L0 3" stroke="' + V('line') + '" stroke-width="1.1"/>' +
      '<path d="M-6 4C-9 10 -5 17 0 19C5 17 9 10 6 4C3 2 -3 2 -6 4Z" fill="' + c1 + '" stroke="' + V('line') + '" stroke-width="1" stroke-linejoin="round"/>' +
      '<path d="M0 3L0 18M-3 4C-4 10 -2 15 0 18M3 4C4 10 2 15 0 18" stroke="' + c2 + '" stroke-width=".8" fill="none" stroke-linecap="round"/></g>';
  }
  function lanternCluster(x, y, sc, dry) { // 成串垂掛个欒樹蒴果
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')">' +
      '<path d="M0 0L-5 7M0 0L5 8" stroke="' + V('line') + '" stroke-width="1" stroke-linecap="round"/>' +
      lantern(-5, 6, 8, 0.82, dry) + lantern(5, 7, -8, 0.78, dry) + '</g>';
  }
  function luanPanicle(x, y, sc) { // 欒樹頂梢金黃圓錐花穗
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')"><path d="M0 10L0 -2" stroke="' + V('line') + '" stroke-width="1"/>' +
      [[0, -5, 2.5], [-3.2, -1, 2.3], [3.2, -1, 2.3], [-4, 3.4, 2.1], [4, 3.4, 2.1], [0, 2.6, 2.3], [0, 7, 1.9]].map(function (b) {
        return '<circle cx="' + b[0] + '" cy="' + b[1] + '" r="' + b[2] + '" fill="' + V('flower') + '" stroke="' + V('line') + '" stroke-width=".5"/>';
      }).join('') + '<circle cx="0" cy="-5" r="1.1" fill="' + V('flower-hi') + '"/></g>';
  }
  function pfruit(x, y, sc) { // 柿仔：橘色圓果，頂著綠蒂
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')"><path d="M0 -6L0 -3" stroke="' + V('line') + '" stroke-width="1.1"/>' +
      '<ellipse cx="0" cy="3" rx="7" ry="6.2" fill="' + V('orange') + '" stroke="' + V('line') + '" stroke-width="1"/><ellipse cx="-2.2" cy="1" rx="2.4" ry="1.7" fill="' + V('orange-hi') + '" opacity=".85"/>' +
      '<path d="M-5 -2L0 -0.5L5 -2L2.6 1.2L0 0.6L-2.6 1.2Z" fill="' + V('calyx') + '" stroke="' + V('line') + '" stroke-width=".7" stroke-linejoin="round"/></g>';
  }
  function inEllipse(r, cx, cy, rx, ry, shrink) { var a = r() * Math.PI * 2, d = Math.sqrt(r()) * (shrink || 1); return [cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d]; }

  // 樟樹：矮闊个圓頂樹冠（比樹還闊），粗灰褐有裂紋个樹幹；葉細細、密密、淺亮黃綠，春天（2–4 月）換新芽紅色新葉明顯較多
  function camphorTree(idx, lod, mo) {
    mo = nowMonth(mo);
    var g = groundBase(idx), r = rng(17), i, p, cols = ['leaf-camphor-dark', 'leaf-camphor', 'leaf-camphor-light'], flush = mo >= 2 && mo <= 4;
    if (idx === 1) { // 生筍：細莖，兩片細細个淺黃綠葉
      g += limbC('M100 204C100 192 99 182 101 172', 3, 'trunk-grey', 'trunk-grey-dark');
      [[101, 172, -50], [101, 172, 40], [100, 180, -80], [102, 178, 80]].forEach(function (l) { g += tinyLeaf((l[0] + Math.sin(l[2] * 0.0175) * 6).toFixed(1), (l[1] - 3).toFixed(1), l[2], 1.5, V('leaf-camphor-light')); });
      return g + tinyLeaf(101, 166, 0, 1.3, V('leaf-new')) + sparkle(130, 150, 0.8);
    }
    if (idx === 2) { // 樹秧：細幹頂著一小團細葉
      g += limbC('M100 206C98 190 102 172 100 150', 6, 'trunk-grey', 'trunk-grey-dark');
      g += sp(blob(100, 132, 32, 22, 23, 11, 0.12), V(cols[0]), V('line'), 1.3) + sp(blob(98, 129, 26, 17, 24, 11, 0.12), V(cols[1]), null, 0);
      for (i = 0; i < (lod ? 14 : 30); i++) { p = inEllipse(r, 100, 130, 30, 20); g += tinyLeaf(p[0].toFixed(1), p[1].toFixed(1), (r() * 180).toFixed(0), (0.9 + r() * 0.5).toFixed(2), V(cols[Math.floor(r() * 3)])); }
      return g + tinyLeaf(78, 124, -30, 1.2, V('leaf-new')) + sparkle(130, 108, 0.8);
    }
    g += limbC('M100 206C91 192 97 170 101 142', 17, 'trunk-grey', 'trunk-grey-dark') + limbC('M99 160C86 152 74 144 64 132', 6, 'trunk-grey', 'trunk-grey-dark') + limbC('M101 154C116 146 128 138 138 126', 6, 'trunk-grey', 'trunk-grey-dark');
    g += '<path d="M94 200C92 188 95 176 97 164M101 202C100 190 102 178 104 166M108 200C108 190 109 180 108 170" stroke="' + V('trunk-grey-dark') + '" stroke-width="1.4" fill="none" stroke-linecap="round" opacity=".7"/>'; // 縱裂樹皮
    g += sp(blob(100, 100, 84, 50, 31, 14, 0.07), V(cols[0]), V('line'), 1.5) + sp(blob(97, 95, 74, 43, 32, 14, 0.07), V(cols[1]), null, 0) + sp(blob(80, 80, 46, 24, 33, 10, 0.1), V(cols[2]), null, 0, ' opacity=".9"');
    for (i = 0; i < (lod ? 34 : 86); i++) { p = inEllipse(r, 100, 98, 78, 46, 0.96); g += tinyLeaf(p[0].toFixed(1), p[1].toFixed(1), (r() * 180).toFixed(0), (0.8 + r() * 0.6).toFixed(2), V(cols[Math.floor(r() * 3) % 3])); }
    var newCount = flush ? (lod ? 9 : 18) : (lod ? 3 : 6);
    for (i = 0; i < newCount; i++) { var a = Math.PI * (1.02 + r() * 0.96); g += tinyLeaf((100 + Math.cos(a) * (74 + r() * 8)).toFixed(1), (98 + Math.sin(a) * (44 + r() * 6)).toFixed(1), (r() * 180).toFixed(0), (1.1 + r() * 0.45).toFixed(2), V('leaf-new')); } // 邊緣紅新葉（春換葉期明顯加多）
    if (idx === 4) for (i = 0; i < (lod ? 16 : 36); i++) { p = inEllipse(r, 100, 96, 76, 44, 0.95); g += '<circle cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="1.5" fill="' + V('flower-hi') + '" stroke="' + V('line') + '" stroke-width=".3"/>'; }
    if (idx === 5) for (i = 0; i < (lod ? 6 : 13); i++) { p = inEllipse(r, 100, 90, 70, 36, 0.95); g += berries(p[0].toFixed(1), p[1].toFixed(1), (0.8 + r() * 0.35).toFixed(2)); }
    return g + (idx >= 4 ? sparkle(166, 56, 0.8) : '');
  }

  // 油桐：自然不對稱 Y 字傘狀分枝，光滑灰色樹幹；心形大葉；4–5 月五月雪盛開，12–2 月冬葉較稀疏
  function tungTree(idx, lod, mo) {
    mo = nowMonth(mo);
    var g = groundBase(idx), r = rng(5), i, cols = ['leaf-tung-dark', 'leaf-tung', 'leaf-tung-light'];
    if (idx === 1) { // 生筍：細莖頂著兩片相對个大心形葉
      g += limbC('M100 204C100 192 100 180 100 170', 3, 'trunk-smooth', 'trunk-smooth-dark');
      return g + heartLeaf(100, 172, -62, 0.8, V(cols[2])) + heartLeaf(100, 172, 62, 0.8, V(cols[1])) + heartLeaf(100, 166, 0, 0.55, V(cols[2])) + sparkle(130, 150, 0.8);
    }
    if (idx === 2) { // 樹秧：微斜 Y 字小枝
      g += limbC('M100 206C99 186 102 164 98 140', 5, 'trunk-smooth', 'trunk-smooth-dark') +
        limbC('M99 162C88 154 78 148 70 138', 3, 'trunk-smooth', 'trunk-smooth-dark') +
        limbC('M100 156C112 148 122 142 130 132', 3, 'trunk-smooth', 'trunk-smooth-dark');
      [[72, 134, 20, 11, 61], [128, 128, 20, 11, 62], [100, 128, 24, 13, 63]].forEach(function (c, k) {
        g += sp(blob(c[0], c[1], c[2], c[3], c[4], 9, 0.14), V(cols[k === 2 ? 1 : 0]), V('line'), 1.2);
      });
      return g + heartLeaf(74, 136, -34, 0.78, V(cols[2])) + heartLeaf(126, 130, 34, 0.78, V(cols[1])) + heartLeaf(100, 126, 0, 0.85, V(cols[2])) + sparkle(130, 106, 0.8);
    }
    // 成年油桐：自然錯落傘狀分枝與圓潤不對稱樹冠
    g += limbC('M100 206C99 175 103 145 98 118', 9, 'trunk-smooth', 'trunk-smooth-dark') +
      limbC('M100 144C82 132 62 124 48 112', 4.5, 'trunk-smooth', 'trunk-smooth-dark') +
      limbC('M100 132C120 120 140 112 154 98', 4.5, 'trunk-smooth', 'trunk-smooth-dark') +
      limbC('M98 120C90 100 84 86 76 74', 4, 'trunk-smooth', 'trunk-smooth-dark') +
      limbC('M98 118C108 98 118 84 128 72', 4, 'trunk-smooth', 'trunk-smooth-dark');
    var winter = mo === 12 || mo <= 2, seasonBloom = mo === 4 || mo === 5;
    var crown = winter
      ? [[52, 108, 20, 12, 0], [148, 96, 22, 13, 0], [102, 84, 28, 15, 1]]
      : [[52, 108, 28, 16, 0], [148, 96, 30, 17, 0], [78, 72, 32, 18, 1], [126, 70, 30, 17, 1], [102, 86, 38, 20, 2]];
    crown.forEach(function (c, k) {
      g += sp(blob(c[0], c[1], c[2], c[3], 61 + k * 7, 10, 0.14), V(cols[c[4]]), V('line'), 1.3);
      if (!lod && !winter) g += heartLeaf((c[0] + (k % 2 ? 6 : -6)).toFixed(1), (c[1] + c[3] * 0.35).toFixed(1), ((k - 2) * 18).toFixed(0), 0.78, V(cols[c[4] === 2 ? 1 : 2]));
    });
    var flowerSpots = [[50, 96, 1.05], [82, 60, 1.15], [124, 58, 1.1], [150, 84, 1.0], [104, 78, 1.1], [66, 86, 0.95], [136, 76, 0.95]];
    if (seasonBloom || idx === 4 || idx === 5) {
      var bn = lod ? 4 : (idx === 5 ? 7 : 5);
      for (i = 0; i < bn; i++) { var fp = flowerSpots[i % flowerSpots.length]; g += bloom(fp[0], fp[1], fp[2] * (idx === 5 ? 1.12 : 1)); }
      if (seasonBloom || idx === 5) for (i = 0; i < (lod ? 3 : 5); i++) g += bloom((68 + i * 16 + r() * 5).toFixed(1), (207 + r() * 3).toFixed(1), 0.7); // 五月雪落花
    }
    if (idx === 5) {
      for (i = 0; i < (lod ? 2 : 4); i++) { var nx = 72 + i * 18 + (r() - 0.5) * 8, ny = 104 + r() * 20; g += '<circle cx="' + nx.toFixed(1) + '" cy="' + ny.toFixed(1) + '" r="4.2" fill="' + V('pod') + '" stroke="' + V('line') + '" stroke-width="1"/><circle cx="' + (nx - 1.3).toFixed(1) + '" cy="' + (ny - 1.5).toFixed(1) + '" r="1.2" fill="' + V('pod-hi') + '"/>'; }
    }
    return g + (idx >= 4 ? sparkle(160, 70, 0.8) : '');
  }

  // 臺灣欒樹：瘦高花瓶形樹冠、二回羽狀複葉；專屬四色季節變化（3–8 月翠綠、9–10 月金黃花穗、11 月粉紅氣囊蒴果、12–2 月黃褐冬葉＋乾燥褐果）
  function luanTree(idx, lod, mo) {
    mo = nowMonth(mo);
    var g = groundBase(idx), r = rng(23), i, p, FR, st = luanSeason(mo), winter = st === 'winter';
    var lc1 = winter ? 'leaf-luan-winter' : 'leaf-luan', lc2 = winter ? 'leaf-luan-winter-light' : 'leaf-luan-light', ld = winter ? 'leaf-luan-winter-dark' : 'leaf-luan-dark';
    if (idx === 1) return g + limbC('M100 204C100 196 100 188 100 180', 2.6, 'trunk-luan', 'trunk-luan-dark') + frond(100, 182, 0, 22, 0.85, lc2, ld) + frond(100, 190, -70, 14, 0.7, lc1, ld) + sparkle(130, 150, 0.8);
    if (idx === 2) {
      g += limbC('M100 206C99 190 102 170 100 146', 5, 'trunk-luan', 'trunk-luan-dark');
      return g + frond(100, 150, 0, 34, 0.95, lc2, ld) + frond(100, 158, -62, 28, 0.9, lc1, ld) + frond(100, 158, 62, 28, 0.9, lc1, ld) + frond(100, 168, -90, 20, 0.8, lc2, ld) + sparkle(130, 120, 0.8);
    }
    g += limbC('M100 206C98 184 103 156 100 118', 9, 'trunk-luan', 'trunk-luan-dark') + limbC('M100 126C90 116 84 106 82 94', 4, 'trunk-luan', 'trunk-luan-dark') + limbC('M100 122C110 112 117 102 118 90', 4, 'trunk-luan', 'trunk-luan-dark') + limbC('M100 108C100 96 100 84 100 70', 4, 'trunk-luan', 'trunk-luan-dark');
    g += sp(blob(100, 86, 38, 56, 71, 12, 0.1), V(ld), null, 0, ' opacity="' + (winter ? '.2' : '.3') + '"'); // 花瓶形底影
    FR = [[82, 100, -75, 38], [118, 98, 75, 38], [84, 84, -40, 36], [116, 82, 40, 36], [100, 76, 0, 34], [90, 62, -22, 32], [110, 60, 22, 32], [100, 46, 0, 26], [82, 112, -95, 28], [118, 110, 95, 28]];
    FR.forEach(function (f, k) {
      if (lod && (k === 4 || k === 5 || k === 6 || k >= 8)) return; // lod 保留左右對稱主羽葉
      if (winter && k >= 8) return; // 冬季外層葉疏落
      g += frond(f[0], f[1], f[2], f[3] * 1.12, winter ? 0.98 : 1.15, k % 2 ? lc1 : lc2, ld);
    });
    if (st === 'bloom' || (st === 'green' && idx === 4)) { // 金黃花穗（9–10 月全樹開花，或非花期第 4 階示意）
      var pn = lod ? 4 : 7;
      for (i = 0; i < pn; i++) { p = [100 + (r() - 0.5) * 48, 40 + r() * 32]; g += luanPanicle(p[0].toFixed(1), p[1].toFixed(1), 0.95); }
      if (mo === 10) { // 10 月金黃花序摎粉紅氣囊同樹（黃紅交織）
        [[74, 86], [126, 84], [102, 64]].forEach(function (pt, k) { if (!lod || k < 2) g += lanternCluster(pt[0], pt[1], 0.85, false); });
      }
    } else if (st === 'fruit' || (st === 'green' && idx === 5)) { // 粉紅氣囊蒴果（11 月或第 5 階）
      var fn = lod ? 5 : 9;
      for (i = 0; i < fn; i++) { p = inEllipse(r, 100, 82, 34, 42, 0.92); g += lanternCluster(p[0].toFixed(1), p[1].toFixed(1), (0.8 + r() * 0.3).toFixed(2), false); }
    } else if (winter) { // 冬季乾燥褐化蒴果
      var wn = lod ? 4 : 7;
      for (i = 0; i < wn; i++) { p = inEllipse(r, 100, 84, 32, 40, 0.9); g += lanternCluster(p[0].toFixed(1), p[1].toFixed(1), (0.78 + r() * 0.28).toFixed(2), true); }
    }
    return g + (idx >= 4 ? sparkle(150, 50, 0.8) : '');
  }

  // 柿樹：圓潤疏朗樹冠，深色粗糙彎幹；9–11 月紅葉掛橘柿，12–2 月落葉寒枝
  function persimmonTree(idx, lod, mo) {
    mo = nowMonth(mo);
    var g = groundBase(idx), r = rng(29), i, cols = ['leaf-persimmon-dark', 'leaf-persimmon', 'leaf-persimmon-light'], T = ['trunk-rough', 'trunk-rough-dark'];
    if (idx === 1) {
      g += limbC('M100 204C99 192 101 182 100 170', 3, T[0], T[1]);
      return g + glossLeaf(100, 172, -48, 0.85, V(cols[1]), V(cols[2])) + glossLeaf(100, 172, 48, 0.85, V(cols[1]), V(cols[2])) + glossLeaf(100, 166, 0, 0.6, V(cols[2]), V(cols[2])) + sparkle(130, 150, 0.8);
    }
    if (idx === 2) {
      g += limbC('M100 206C95 190 105 174 99 152', 6, T[0], T[1]) + limbC('M99 168C88 162 80 156 74 146', 3, T[0], T[1]) + limbC('M101 160C112 154 120 148 126 138', 3, T[0], T[1]);
      return g + sp(blob(74, 138, 14, 9, 41, 8, 0.2), V(cols[0]), V('line'), 1.1) + sp(blob(126, 130, 14, 9, 42, 8, 0.2), V(cols[0]), V('line'), 1.1) + sp(blob(100, 130, 18, 11, 43, 8, 0.2), V(cols[0]), V('line'), 1.1) +
        glossLeaf(74, 142, -30, 0.8, V(cols[1]), V(cols[2])) + glossLeaf(126, 134, 30, 0.8, V(cols[1]), V(cols[2])) + glossLeaf(100, 134, 0, 0.85, V(cols[2]), V(cols[2])) + glossLeaf(88, 138, -60, 0.7, V(cols[1]), V(cols[2])) + glossLeaf(112, 136, 60, 0.7, V(cols[1]), V(cols[2])) + sparkle(140, 116, 0.8);
    }
    g += limbC('M100 206C94 188 107 170 98 150C94 138 101 128 100 114', 13, T[0], T[1]) + limbC('M99 152C84 144 70 140 54 128', 5, T[0], T[1]) + limbC('M101 140C116 132 130 130 148 120', 5, T[0], T[1]) + limbC('M99 128C94 116 88 108 80 98', 4, T[0], T[1]) + limbC('M101 122C108 112 116 104 124 98', 4, T[0], T[1]);
    g += '<path d="M93 196L97 190M102 188L106 182M95 176L99 172M101 164L104 158" stroke="' + V(T[1]) + '" stroke-width="1.6" stroke-linecap="round" opacity=".9"/>'; // 粗糙樹皮
    var winter = mo === 12 || mo <= 2, cs = [[50, 118, 22, 14], [82, 96, 25, 14], [122, 94, 25, 14], [150, 114, 22, 14], [100, 122, 20, 10], [98, 74, 18, 10]];
    if (winter) {
      g += limbC('M54 128L44 114M148 120L158 108M80 98L72 82M124 98L134 82', 2.4, T[0], T[1]); // 冬日落葉寒枝
      if (idx === 5) g += pfruit(58, 126, 1.05) + pfruit(140, 118, 1.0); // 枝頭殘留冬柿
      return g;
    }
    var seasonAutumn = mo >= 9 && mo <= 11, autumn = seasonAutumn || idx === 5;
    cs.forEach(function (c, k) {
      var au = autumn && (k === 1 || k === 3 || k === 5);
      g += sp(blob(c[0], c[1], c[2], c[3], 51 + k * 5, 8, 0.24), V(au ? 'leaf-autumn-dark' : cols[0]), V('line'), 1.3) + sp(blob(c[0] - 2, c[1] - 2, c[2] * 0.78, c[3] * 0.72, 53 + k * 5, 8, 0.24), V(au ? 'leaf-autumn' : cols[1]), null, 0);
      for (var j = 0; j < (lod ? 2 : 6); j++) {
        var q = inEllipse(r, c[0], c[1] + 4, c[2] * 0.9, c[3] * 0.8), al = autumn && (au || r() < 0.3);
        g += glossLeaf(q[0].toFixed(1), q[1].toFixed(1), ((r() - 0.5) * 140).toFixed(0), (0.75 + r() * 0.3).toFixed(2), V(al ? 'leaf-autumn' : (j % 2 ? cols[2] : cols[1])), V(al ? 'leaf-autumn-hi' : cols[2]));
      }
    });
    if (idx === 4) for (i = 0; i < (lod ? 6 : 14); i++) { var cc = cs[Math.floor(r() * cs.length)], q2 = inEllipse(r, cc[0], cc[1], cc[2], cc[3]); g += '<g transform="translate(' + q2[0].toFixed(1) + ' ' + q2[1].toFixed(1) + ')"><ellipse cx="0" cy="0" rx="3.3" ry="2.4" fill="' + V('flower-hi') + '" stroke="' + V('line') + '" stroke-width=".7"/><circle cx="0" cy="-.6" r="1" fill="' + V('calyx') + '"/></g>'; }
    if (seasonAutumn || idx === 5) for (i = 0; i < (lod ? 6 : 13); i++) { var c3 = cs[Math.floor(r() * cs.length)], q3 = inEllipse(r, c3[0], c3[1] + c3[3] * 0.4, c3[2] * 0.8, c3[3] * 0.5); g += pfruit(q3[0].toFixed(1), (q3[1] + 3).toFixed(1), (0.95 + r() * 0.4).toFixed(2)); }
    return g + (idx >= 4 ? sparkle(160, 64, 0.8) : '');
  }
  var SPFN = { tung: tungTree, camphor: camphorTree, luan: luanTree, persimmon: persimmonTree };
  function speciesTree(kind, idx, lod, mo) { return idx === 0 ? treeSvg(0, lod, 'common', false, mo) : SPFN[kind](idx, lod, mo); } // 種子：幾種樹仁看起來差無偌多
  // 圖鑑：還無解鎖个樹種，淨顯示剪影摎「？」
  // ---- 大粒果實（G1b-2）：收成那一輪若是大粒，樹上多一顆明顯較大个果實（現有果實圖放大 1.6 倍）＋一圈光暈 ----
  function tungFruit(x, y, sc) { // 桐子：圓圓个青褐色果
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + sc + ')"><path d="M0 -8L0 -4" stroke="' + V('line') + '" stroke-width="1.1"/>' +
      '<circle cx="0" cy="2" r="8" fill="' + V('calyx') + '" stroke="' + V('line') + '" stroke-width="1"/><ellipse cx="-2.6" cy="-1" rx="2.6" ry="1.8" fill="' + V('leaf-light') + '" opacity=".85"/></g>';
  }
  function bigFruit(kind) {
    var x = 100, y = 122, sc = 1.6, o = '<circle cx="' + x + '" cy="' + (y + 4) + '" r="25" fill="' + V('spark') + '" opacity=".6"/><circle cx="' + x + '" cy="' + (y + 4) + '" r="25" fill="none" stroke="' + V('flower') + '" stroke-width="2.2" opacity=".9"/>';
    if (kind === 'tung') o += tungFruit(x, y, sc);
    else if (kind === 'camphor') o += berries(x, y - 6, sc);
    else if (kind === 'luan') o += lantern(x, y - 10, 0, sc);
    else if (kind === 'persimmon') o += pfruit(x, y, sc);
    else o += pod(x - 2, y - 12, 0, sc);
    return o + sparkle(x + 22, y - 18, 0.9) + sparkle(x - 24, y + 10, 0.6);
  }
  function treeSvg(idx, lod, kind, big, mo) {
    var s = treeSvg0(idx, lod, kind, mo);
    return big && idx === 5 ? s + bigFruit(kind) : s;
  }

  // ---- 裝飾（G1b-2）：放進庭院个物品，SVG 簡單形狀；同樹个貼圖座標（200×240，地面 y≈207），大小相對成樹：花 1/4、油燈 1/3、燈串寬 1/2、彩燈 1/2、小凳 1/4 ----
  var LANTERN_T = [0.12, 0.31, 0.5, 0.69, 0.88];
  function luanLanternPts() { // 欒樹燈串：兩竿 (50,120)、(150,120) 間个弧線，5 顆燈籠掛佇弧線上
    return LANTERN_T.map(function (t) { return { x: (1 - t) * (1 - t) * 50 + 2 * (1 - t) * t * 100 + t * t * 150, y: (1 - t) * (1 - t) * 120 + 2 * (1 - t) * t * 168 + t * t * 120 }; });
  }
  var XMAS_COL = [['xr', [255, 86, 80]], ['xy', [255, 214, 70]], ['xg', [100, 220, 100]], ['xb', [90, 170, 255]]];
  function xmasDots() { // 聖誕彩燈：纏繞佇小錐形竹架上个燈點
    var out = [], n = 14;
    for (var i = 0; i < n; i++) { var t = i / (n - 1), c = XMAS_COL[i % 4]; out.push({ x: 100 + Math.sin(i * 1.7) * 30 * (1 - t * 0.9), y: 200 - t * 92, c: c[0], rgb: c[1] }); }
    return out;
  }
  // 各裝飾个點選範圍（w、h 為貼圖座標）摎發光點（x、y、r；c＝彩色光）
  var DECO = {
    tung_flower:   { w: 86, h: 34 },
    oil_lamp:      { w: 56, h: 90, glow: [{ x: 100, y: 132, r: 74 }] },
    luan_lights:   { w: 112, h: 96, glow: luanLanternPts().map(function (p) { return { x: p.x, y: p.y + 12, r: 40 }; }) },
    xmas_lights:   { w: 76, h: 112, glow: xmasDots().map(function (d) { return { x: d.x, y: d.y, r: 24, c: d.rgb }; }) },
    camphor_stool: { w: 70, h: 44 }
  };
  function decoMeta(k) { return DECO[k] || { w: 60, h: 60 }; }
  function decoSvg(k, lod) {
    var o = '', i;
    if (k === 'tung_flower') {
      var fl = [[78, 200, 1.5], [96, 193, 1.7], [117, 201, 1.5], [133, 194, 1.3], [104, 206, 1.4], [86, 187, 1.2], [123, 186, 1.1]];
      if (lod) fl = fl.slice(0, 5);
      fl.forEach(function (f) { if (!lod) o += '<ellipse cx="' + (f[0] - 5) + '" cy="' + (f[1] + 4) + '" rx="5" ry="2" fill="' + V('leaf') + '" opacity=".85"/>'; });
      fl.forEach(function (f) { o += bloom(f[0], f[1], f[2]); });
    } else if (k === 'oil_lamp') {
      o += '<path d="M96 207L96 154L104 154L104 207Z" fill="' + V('wood') + '" stroke="' + V('line') + '" stroke-width="1.6" stroke-linejoin="round"/>';
      o += '<rect x="84" y="150" width="32" height="6" rx="2" fill="' + V('wood-dark') + '" stroke="' + V('line') + '" stroke-width="1.4"/>';
      o += '<path d="M82 144C82 152 90 152 100 152C110 152 118 152 118 144Z" fill="' + V('clay') + '" stroke="' + V('line') + '" stroke-width="1.6" stroke-linejoin="round"/>';
      if (!lod) o += '<path d="M88 146L112 146" stroke="' + V('clay-dark') + '" stroke-width="1.6" stroke-linecap="round"/>';
      o += '<g class="hg-flame"><path d="M100 144C93 136 96 128 100 120C104 128 107 136 100 144Z" fill="' + V('flame') + '" stroke="' + V('line') + '" stroke-width="1"/>' +
        '<path d="M100 143C97 138 98 133 100 129C102 133 103 138 100 143Z" fill="' + V('flame-hi') + '"/></g>';
    } else if (k === 'luan_lights') {
      [50, 150].forEach(function (x) {
        o += '<path d="M' + x + ' 207L' + x + ' 116" stroke="' + V('line') + '" stroke-width="6" stroke-linecap="round"/><path d="M' + x + ' 207L' + x + ' 116" stroke="' + V('bamboo') + '" stroke-width="3.4" stroke-linecap="round"/>';
        if (!lod) for (i = 0; i < 3; i++) o += '<path d="M' + (x - 3) + ' ' + (140 + i * 30) + 'L' + (x + 3) + ' ' + (140 + i * 30) + '" stroke="' + V('bamboo-dark') + '" stroke-width="1.4"/>';
      });
      o += '<path d="M50 120Q100 168 150 120" fill="none" stroke="' + V('line') + '" stroke-width="1.6"/>';
      luanLanternPts().forEach(function (p, j) { o += lantern(p.x.toFixed(1), (p.y - 1).toFixed(1), (j - 2) * -4, 0.85); });
    } else if (k === 'xmas_lights') {
      o += '<path d="M100 98L70 207M100 98L130 207M100 98L100 207" stroke="' + V('line') + '" stroke-width="5" stroke-linecap="round"/><path d="M100 98L70 207M100 98L130 207M100 98L100 207" stroke="' + V('bamboo') + '" stroke-width="2.6" stroke-linecap="round"/>';
      if (!lod) [[70, 160, 24], [60, 190, 36]].forEach(function (r) { o += '<ellipse cx="100" cy="' + r[1] + '" rx="' + r[2] + '" ry="5" fill="none" stroke="' + V('bamboo-dark') + '" stroke-width="1.4"/>'; });
      xmasDots().forEach(function (d) { if (lod && d.x < 0) return; o += '<circle cx="' + d.x.toFixed(1) + '" cy="' + d.y.toFixed(1) + '" r="' + (lod ? 3.4 : 3.8) + '" fill="' + V(d.c) + '" stroke="' + V('line') + '" stroke-width=".9"/>'; });
      o += sparkle(100, 92, 0.9);
    } else if (k === 'camphor_stool') {
      o += '<path d="M84 180L82 200M116 180L118 200" stroke="' + V('line') + '" stroke-width="7" stroke-linecap="round"/><path d="M84 180L82 200M116 180L118 200" stroke="' + V('wood-dark') + '" stroke-width="4" stroke-linecap="round"/>';
      o += '<path d="M72 178L70 207M128 178L130 207" stroke="' + V('line') + '" stroke-width="8" stroke-linecap="round"/><path d="M72 178L70 207M128 178L130 207" stroke="' + V('wood') + '" stroke-width="5" stroke-linecap="round"/>';
      o += '<rect x="64" y="166" width="72" height="14" rx="4" fill="' + V('wood') + '" stroke="' + V('line') + '" stroke-width="1.6"/>';
      o += '<ellipse cx="100" cy="167" rx="35" ry="5" fill="' + V('wood-hi') + '" stroke="' + V('line') + '" stroke-width="1.2"/>';
      if (!lod) o += '<path d="M80 168Q100 171 120 168" fill="none" stroke="' + V('wood') + '" stroke-width="1" opacity=".7"/>';
    }
    return o;
  }

  function silhouetteSvg() {
    return '<ellipse cx="100" cy="212" rx="60" ry="10" fill="' + V('shadow') + '"/>' +
      sp(blob(100, 206, 40, 10, 7, 10, 0.07), V('sil'), null, 0) + '<path d="M95 208C95 180 98 150 100 120L106 120C106 150 108 180 108 208Z" fill="' + V('sil') + '"/>' +
      sp(blob(100, 100, 62, 50, 77, 11, 0.12), V('sil'), null, 0) + '<text x="100" y="118" text-anchor="middle" font-size="64" font-weight="700" fill="' + V('sil-text') + '" font-family="sans-serif">？</text>';
  }

  function injectStyle() {
    if (document.getElementById('hakfa-garden-style')) return;
    var st = document.createElement('style');
    st.id = 'hakfa-garden-style';
    st.textContent =
      // 色票自給：站上沒定義 --card-bg-color 等變數，毋倚靠。對比度（WCAG）實算：
      // 淺色 按鈕白字/#1f6fb5 5.25、水滴數 #1f6fb5/卡面 4.82、說明字 #3d5a47/卡面 7.00、面板字 #1e293b/#fff 14.63
      // 暗色 按鈕 #0b1b2b/#7cc4ff 9.29、水滴數 #7cc4ff/卡面 6.74、說明字 #b9d1c0/卡面 7.79、面板字 #e0e0e0/#2c2c2c 10.58
      '.hg-card,.hg-dock-pane,.hg-dock-btn{--hg-leaf-dark:#5a9a58;--hg-leaf:#7db96a;--hg-leaf-mid:#98c97a;--hg-leaf-light:#c4e39a;' +
        '--hg-trunk:#9a6e4b;--hg-trunk-dark:#6f4d33;--hg-line:#5e432c;--hg-flower:#ffd23f;--hg-flower-hi:#fff2a8;--hg-pod:#b58a52;--hg-pod-hi:#e0c08a;' +
        '--hg-seed:#4a3426;--hg-seed-hi:#8a6a50;--hg-soil:#c9a27a;--hg-soil-dark:#a98259;--hg-shadow:rgba(90,70,40,.16);--hg-spark:#fff3b0;' +
        '--hg-sky-top:#cfe6f2;--hg-sky-bot:#fbf1d9;--hg-sun:#fff3bf;--hg-cloud:#ffffff;--hg-ridge-1:#d7e6d5;--hg-ridge-2:#bfd9bf;--hg-ridge-3:#a8cfa8;--hg-ridge-4:#92c28f;\n' +
        '--hg-mist:rgba(251,241,217,.35);--hg-stream:#9fd3ea;--hg-terrace:rgba(80,120,60,.35);--hg-grass:#a9d392;--hg-ground:#8a6a4a;--hg-water:#1f6fb5;' +
        '--hg-on-water:#ffffff;--hg-soft:#3d5a47;--hg-pane-bg:#ffffff;--hg-pane-text:#1e293b;--hg-pane-border:#cbd5e1;' +
        '--hg-leaf-camphor-dark:#7fb43c;--hg-leaf-camphor:#a6d048;--hg-leaf-camphor-light:#d2ea74;--hg-leaf-new:#e0705a;--hg-trunk-grey:#9a8a7a;--hg-trunk-grey-dark:#6d5f52;' +
        '--hg-leaf-tung-dark:#3c9a5a;--hg-leaf-tung:#5fbb78;--hg-leaf-tung-light:#8fdca0;--hg-trunk-smooth:#b4b4ac;--hg-trunk-smooth-dark:#868a8a;' +
        '--hg-leaf-luan-dark:#2f7d44;--hg-leaf-luan:#4da85b;--hg-leaf-luan-light:#87cf7e;--hg-leaf-luan-winter-dark:#8d7b3a;--hg-leaf-luan-winter:#bfa24c;--hg-leaf-luan-winter-light:#dfc472;--hg-lantern-dry:#b38456;--hg-lantern-dry-hi:#d9b388;--hg-crystal:#eef6fa;--hg-crystal-hi:#ffffff;--hg-charcoal:#2b2b2e;--hg-charcoal-hi:#55555c;--hg-trunk-luan:#a88c74;--hg-trunk-luan-dark:#76604c;' +
        '--hg-leaf-persimmon-dark:#25643a;--hg-leaf-persimmon:#2f8346;--hg-leaf-persimmon-light:#92c97c;--hg-leaf-autumn-dark:#c4501e;--hg-leaf-autumn:#e8782e;--hg-leaf-autumn-hi:#ffb36a;--hg-trunk-rough:#5a4636;--hg-trunk-rough-dark:#33271f;' +
        '--hg-bloom-white:#ffffff;--hg-bloom-red:#d6322e;--hg-berry:#5a3f77;--hg-berry-hi:#8b6cab;--hg-lantern:#ee6b8c;--hg-lantern-hi:#ffc0d0;' +
        '--hg-orange:#f28c28;--hg-orange-hi:#ffc277;--hg-calyx:#6a8f3a;--hg-sil:#b8c4bb;--hg-sil-text:#ffffff;\n' +
        '--hg-wood:#b8875a;--hg-wood-hi:#d9a877;--hg-wood-dark:#7e5636;--hg-clay:#c8693a;--hg-clay-dark:#8f4624;--hg-flame:#ffa21f;--hg-flame-hi:#ffe27a;--hg-bamboo:#c9b46a;--hg-bamboo-dark:#8f7d3c;' +
        '--hg-xr:#e04545;--hg-xy:#ffd23f;--hg-xg:#4caf50;--hg-xb:#4aa3f0;--hg-ok:#1b7a3a;--hg-no:#6b7280;--hg-short:#b3261e}' +
      '@media (prefers-color-scheme: dark){.hg-card,.hg-dock-pane,.hg-dock-btn{--hg-leaf-dark:#2f6f55;--hg-leaf:#46916a;--hg-leaf-mid:#5aa77b;--hg-leaf-light:#86c79a;' +
        '--hg-trunk:#7a5a3e;--hg-trunk-dark:#523a28;--hg-line:#1d2d26;--hg-flower:#f2c94c;--hg-flower-hi:#ffe9a6;--hg-pod:#a07c4c;--hg-pod-hi:#cfae7c;' +
        '--hg-seed:#9a7a5a;--hg-seed-hi:#d0b08a;--hg-soil:#6a5037;--hg-soil-dark:#4c3825;--hg-shadow:rgba(0,0,0,.28);--hg-spark:#ffe9a6;' +
        '--hg-sky-top:#14223a;--hg-sky-bot:#27425a;--hg-sun:#e9eefb;--hg-cloud:#3a526c;--hg-ridge-1:#2a4258;--hg-ridge-2:#25483f;--hg-ridge-3:#22503f;--hg-ridge-4:#1f5242;' +
        '--hg-mist:rgba(39,66,90,.12);--hg-stream:#3d6f8a;--hg-terrace:rgba(150,200,150,.18);--hg-grass:#2c5a47;--hg-ground:#5a4430;' +
        '--hg-water:#7cc4ff;--hg-on-water:#0b1b2b;--hg-soft:#b9d1c0;--hg-pane-bg:#2c2c2c;--hg-pane-text:#e0e0e0;--hg-pane-border:rgba(255,255,255,.2);' +
        '--hg-leaf-camphor-dark:#5f9a2e;--hg-leaf-camphor:#86b83c;--hg-leaf-camphor-light:#b4d95e;--hg-leaf-new:#ee8a74;--hg-trunk-grey:#7e7064;--hg-trunk-grey-dark:#4e443b;' +
        '--hg-leaf-tung-dark:#2a7a48;--hg-leaf-tung:#46a064;--hg-leaf-tung-light:#76cc90;--hg-trunk-smooth:#8e9296;--hg-trunk-smooth-dark:#5e6266;' +
        '--hg-leaf-luan-dark:#24633a;--hg-leaf-luan:#3d8c52;--hg-leaf-luan-light:#6dc077;--hg-leaf-luan-winter-dark:#6e602e;--hg-leaf-luan-winter:#9c843c;--hg-leaf-luan-winter-light:#c4ab5c;--hg-lantern-dry:#966d46;--hg-lantern-dry-hi:#bfa07a;--hg-crystal:#c8dce8;--hg-crystal-hi:#f0f8ff;--hg-charcoal:#36363c;--hg-charcoal-hi:#6c6c76;--hg-trunk-luan:#8a7258;--hg-trunk-luan-dark:#5a4838;' +
        '--hg-leaf-persimmon-dark:#1c4f33;--hg-leaf-persimmon:#2a6e43;--hg-leaf-persimmon-light:#6cae78;--hg-leaf-autumn-dark:#b24a22;--hg-leaf-autumn:#ec8a40;--hg-leaf-autumn-hi:#ffc080;--hg-trunk-rough:#7a604c;--hg-trunk-rough-dark:#3a2d24;' +
        '--hg-bloom-white:#f3ecff;--hg-bloom-red:#ee5a52;--hg-berry:#8e6db0;--hg-berry-hi:#c3a6e0;--hg-lantern:#f27d9c;--hg-lantern-hi:#ffd0dc;' +
        '--hg-orange:#f5a040;--hg-orange-hi:#ffd9a0;--hg-calyx:#8ab35a;--hg-sil:#4a5a52;--hg-sil-text:#2c2c2c;\n' +
        '--hg-wood:#a47750;--hg-wood-hi:#c79868;--hg-wood-dark:#6a4a2f;--hg-clay:#c4764a;--hg-clay-dark:#8a4f30;--hg-flame:#ffb43a;--hg-flame-hi:#fff0a0;--hg-bamboo:#bfa95e;--hg-bamboo-dark:#8a7a3e;' +
        '--hg-xr:#ee5a52;--hg-xy:#ffd94f;--hg-xg:#5cc060;--hg-xb:#5ab4ff;--hg-ok:#7fd99a;--hg-no:#9aa5b1;--hg-short:#ff9a90}}' +
      '.hg-card{margin:0 0 20px;padding:10px;border-radius:14px;background:rgba(128,128,128,.08)}' +
      '.hg-card h6{margin:0 0 6px;padding-right:38px}' +
      '.hg-yard{border-radius:12px;overflow:hidden;background:linear-gradient(var(--hg-sky-top),var(--hg-sky-bot))}' +
      '.hg-yard svg{display:block;width:100%;height:auto;aspect-ratio:16/10;max-height:50vh}' +
      '.hg-yard{position:relative}.hg-yard svg{touch-action:none;cursor:grab}.hg-yard.hg-placing svg{cursor:crosshair}' +
      '@media (max-width:768px){.hg-yard svg{touch-action:pan-y}.hg-yard.hg-zoomed svg,.hg-yard.hg-placing svg{touch-action:none}}' +
      '.hg-yard.hg-3d{width:100%;aspect-ratio:16/10;max-height:52vh;background:var(--hg-sky-bot)}' +
      '.hg-3d canvas{position:absolute;left:0;top:0;width:100%;height:100%;display:block;touch-action:none;cursor:grab}' +
      '.hg-3d canvas:focus-visible{outline:3px solid var(--hg-water);outline-offset:-3px}.hg-3d canvas.hg-base{pointer-events:none}.hg-3d.hg-placing canvas.hg-ov{cursor:crosshair}' +
      '@media (max-width:768px){.hg-3d:not(.hg-placing) canvas.hg-ov{touch-action:pan-y}}' +
      '.hg-zoom{position:absolute;right:8px;bottom:8px;display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end;max-width:calc(100% - 16px)}' +
      '.hg-zoom button[data-hg=mode-toggle]{width:auto;padding:0 10px;border-radius:15px;font-size:.78rem;white-space:nowrap}' +
      '.hg-zoom button{width:30px;height:30px;border-radius:50%;border:1px solid var(--hg-pane-border);background:var(--hg-pane-bg);color:var(--hg-pane-text);font-size:1rem;line-height:1;cursor:pointer;opacity:.9}' +
      '.hg-btn.on{outline:3px solid var(--hg-soft);outline-offset:2px}' +
      '.hg-step{border:1px solid var(--hg-soft);background:transparent;color:inherit;border-radius:50%;width:24px;height:24px;line-height:1;cursor:pointer;font-size:1rem;padding:0}' +
      '.hg-night{display:none}@media (prefers-color-scheme: dark){.hg-day{display:none}.hg-night{display:block}}' +
      '.hg-row{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:8px;flex-wrap:wrap}' +
      '.hg-row b{color:var(--hg-water);font-size:1.15rem}' +
      '.hg-btn{border:0;border-radius:10px;padding:8px 14px;background:var(--hg-water);color:var(--hg-on-water);cursor:pointer;font:inherit}' +
      '.hg-btn:disabled{opacity:.4;cursor:default}' +
      '.hg-btn.ghost{background:transparent;color:var(--hg-soft);border:1px dashed var(--hg-soft)}' +
      '.hg-dev{margin-top:10px;padding:8px;border:1px dashed var(--hg-soft);border-radius:10px;font-size:.85rem}' +
      '.hg-dev summary{cursor:pointer}.hg-dev-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-top:6px}' +
      '.hg-dev .hg-btn{padding:5px 10px;font-size:.8rem}' +
      '.hg-dock-btn{position:fixed;right:20px;top:calc(50% + 140px);transform:translateY(calc(-50% - 120px));' +
        'width:50px;height:50px;border-radius:50%;border:1px solid var(--hg-pane-border);' +
        'background:var(--hg-water);color:var(--hg-on-water);font-size:1.4rem;cursor:pointer;' +
        'box-shadow:0 4px 10px rgba(0,0,0,.3);z-index:1000;display:flex;align-items:center;justify-content:center;' +
        'transition:transform .2s,box-shadow .2s}' +
      '.hg-dock-btn:hover{transform:translateY(calc(-50% - 120px)) scale(1.1)}' +
      '.hg-badge{position:absolute;top:-4px;right:-4px;min-width:20px;height:20px;padding:0 5px;border-radius:10px;' +
        'background:#c62828;color:#fff;font-size:.75rem;line-height:20px;text-align:center;font-weight:700}' +
      '.hg-dock-pane{position:fixed;right:80px;top:80px;width:340px;max-width:calc(100vw - 100px);max-height:calc(100vh - 100px);transition:width .8s ease;' +
        'overflow-y:auto;overscroll-behavior:contain;z-index:1100;border-radius:14px;padding:6px;' +
        'background:var(--hg-pane-bg);color:var(--hg-pane-text);border:1px solid var(--hg-pane-border);' +
        'box-shadow:0 8px 24px rgba(0,0,0,.25)}' +
      '.hg-dock-pane[hidden]{display:none}.hg-dock-pane:not([hidden]){display:flex;flex-direction:column;overflow:hidden}' +
      '.hg-dock-body{flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}' +
      '.hg-dock-pane .hg-card{margin:0}' +
      // 關閉鈕釘在外框右上角（外框毋捲動，內容區捲動），永遠看得著、毋會被捲走；給够大个點擊範圍
      '.hg-dock-close{position:absolute;top:6px;right:8px;width:34px;height:34px;border:0;border-radius:50%;background:var(--hg-pane-bg);color:inherit;font-size:1.05rem;line-height:1;cursor:pointer;z-index:3;box-shadow:0 1px 4px rgba(0,0,0,.25)}' +
      '@media (max-width:768px){.hg-dock-pane{left:0;right:0;top:auto;bottom:0;width:auto;max-width:none;max-height:60vh;border-radius:14px 14px 0 0}}' +
      '@media (prefers-reduced-motion: reduce){.hg-dock-pane{transition:none}}' +
      '.hg-note{font-size:.78rem;color:var(--hg-soft);margin-top:6px}' +
      '.hg-msg{min-height:1.3em;font-size:.9rem;margin-top:4px}' +
      '.hg-toast{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:0 0 8px;padding:8px 10px;border-radius:10px;background:var(--hg-flower);color:#3a2a00;font-size:.92rem}' +
      '.hg-toast .hg-btn{padding:4px 12px;background:#3a2a00;color:#fff}' +
      '.hg-tabs{display:flex;gap:6px;margin-top:8px}.hg-tab{flex:1;border:1px solid var(--hg-soft);background:transparent;color:inherit;border-radius:10px 10px 0 0;padding:6px 8px;cursor:pointer;font:inherit;font-size:.88rem}' +
      '.hg-tab.on{background:var(--hg-water);color:var(--hg-on-water);border-color:var(--hg-water)}' +
      '.hg-dex-h{margin-top:10px;font-weight:600}.hg-wh{list-style:none;margin:6px 0 0;padding:0;display:flex;flex-wrap:wrap;gap:6px 14px}.hg-wh li b{color:var(--hg-water)}' +
      '.hg-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(96px,1fr));gap:8px;margin-top:6px}' +
      '.hg-dexcard{border:1px solid var(--hg-pane-border);border-radius:10px;padding:4px;text-align:center;font-size:.85rem}.hg-dexcard svg{display:block;width:100%;height:auto;max-height:110px}' +
      '.hg-dexcard.locked{opacity:.85}.hg-dexname{font-weight:600}' +
      '.hg-fly{position:absolute;left:50%;top:45%;font-size:1.9rem;pointer-events:none;animation:hg-fly .8s ease-in forwards}' +
      '@keyframes hg-fly{from{transform:translate(-50%,-50%) scale(1);opacity:1}to{transform:translate(-50%,170%) scale(.35);opacity:0}}' +
      '@media (prefers-reduced-motion: reduce){.hg-fly{display:none}}' +
      '.hg-tree{transform-origin:100px 208px;transition:transform .5s ease}.hg-tree.pop{transform:scale(1.06)}' +
      '.hg-drop{fill:var(--hg-water);animation:hg-fall .9s ease-in forwards}' +
      '@keyframes hg-fall{from{transform:translateY(-60px);opacity:1}to{transform:translateY(60px);opacity:0}}' +
      '@media (prefers-reduced-motion: reduce){.hg-tree{transition:none}.hg-drop{animation:none}}' +
      // G1b-2：切開提示列、加工合成列、切開動畫、火苗閃爍
      '.hg-bigbar,.hg-decobar{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-top:6px;padding:6px 10px;border-radius:10px;font-size:.9rem}' +
      '.hg-bigbar{background:var(--hg-flower);color:#3a2a00}.hg-bigbar .hg-btn{padding:4px 12px;background:#3a2a00;color:#fff}' +
      '.hg-decobar{border:1px solid var(--hg-water)}.hg-decobar .hg-btn{padding:4px 12px}' +
      '.hg-dex-h small{font-weight:400;color:var(--hg-soft)}' +
      '.hg-short{color:var(--hg-short);font-weight:600;font-size:.85rem}' +
      '.hg-rec{display:flex;align-items:center;justify-content:space-between;gap:6px 10px;flex-wrap:wrap;padding:6px 0;border-top:1px solid var(--hg-pane-border);font-size:.9rem}' +
      '.hg-rec .hg-rec-info{flex:1 1 200px;min-width:0}.hg-rec b{font-weight:600}' +
      '.hg-mat{white-space:nowrap}.hg-mat.ok{color:var(--hg-ok)}.hg-mat.no{color:var(--hg-no)}' +
      '.hg-why{display:block;font-size:.78rem;color:var(--hg-no)}' +
      '.hg-cut{position:absolute;left:0;top:0;right:0;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;background:rgba(0,0,0,.3);z-index:5;cursor:pointer}' +
      '.hg-cut-stage{position:relative;width:120px;height:120px}' +
      '.hg-half{position:absolute;left:0;top:0;width:120px;height:120px;transform-origin:50% 100%}.hg-half svg{display:block;width:100%;height:100%}' +
      '.hg-half.l{clip-path:inset(0 50% 0 0);animation:hg-split-l .6s ease-in forwards}.hg-half.r{clip-path:inset(0 0 0 50%);animation:hg-split-r .6s ease-in forwards}' +
      '@keyframes hg-split-l{0%,25%{transform:none}100%{transform:translate(-30px,16px) rotate(-32deg)}}' +
      '@keyframes hg-split-r{0%,25%{transform:none}100%{transform:translate(30px,16px) rotate(32deg)}}' +
      '.hg-prize{position:absolute;left:50%;top:50%;font-size:2.6rem;line-height:1;animation:hg-rise .6s .2s ease-out both}' +
      '@keyframes hg-rise{from{transform:translate(-50%,-10%) scale(.4);opacity:0}to{transform:translate(-50%,-100%) scale(1);opacity:1}}' +
      '.hg-cut-text{margin-top:12px;padding:6px 14px;border-radius:12px;background:var(--hg-pane-bg);color:var(--hg-pane-text);font-weight:600;max-width:90%;text-align:center;animation:hg-fadein .3s .55s both}' +
      '@keyframes hg-fadein{from{opacity:0}to{opacity:1}}' +
      '.hg-flame{transform-box:fill-box;transform-origin:50% 100%;animation:hg-flick 1.6s ease-in-out infinite}' +
      '@keyframes hg-flick{0%,100%{transform:scale(1,1)}50%{transform:scale(.9,1.1)}}' +
      '@media (prefers-reduced-motion: reduce){.hg-flame{animation:none}.hg-half{display:none}.hg-cut-stage{height:auto;width:auto}.hg-prize{position:static;animation:none}.hg-cut-text{animation:none}}' +
      '.hg-ico{display:inline-block;width:1.25em;height:1.25em;vertical-align:-.22em}.hg-fly .hg-ico{width:1.9rem;height:1.9rem;vertical-align:middle}.hg-prize .hg-ico{width:2.6rem;height:2.6rem;vertical-align:middle}';
    document.head.appendChild(st);
  }

  // 把庭院卡畫進 el。opts.demo = true 時顯示「＋1 測試水滴」鈕（PoC 頁用）
  // ---- 音效（js/garden/garden-sound.js，Web Audio 合成）：挖土、水滴、長大小鈴；毋會被「播完音檔換水滴」誤算 ----
  function snd(name, delay) { try { if (window.hakfaGardenSound) window.hakfaGardenSound.play(name, delay); } catch (e) { /* 音效失敗毋影響遊戲 */ } }
  function soundOn() { return !!(window.hakfaGardenSound && window.hakfaGardenSound.supported() && !window.hakfaGardenSound.isMuted()); }

  // ---- 類 3D 地形（js/garden/garden-3d.js）：模式、貼圖、色票 ----
  var GD3 = window.hakfaGarden3D;
  var ro3Live = null;       // 目前面板个 ResizeObserver（unmount 時放掉）
  var allViews = [];        // 所有還活著个 3D 渲染器（面板；每次重畫會重建，鏡頭狀態共用 saved3）
  var saved3 = null;        // 鏡頭 { yaw, pitch, dist, tx, ty }：淨在本機、毋同步、毋存
  var spriteCache = {}, spriteLoading = {}, spriteWaiters = [];
  function mode3d() {
    if (!GD3) return false;
    try { return localStorage.getItem('hakfaGardenMode') !== 'simple'; } catch (e) { return true; }
  }
  function isDark() { return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches); }
  var THEME3 = {
    light: { dark: false, skyTop: [207, 230, 242], skyBot: [251, 241, 217], grass: [138, 196, 106], grassHi: [176, 222, 128], hill: [102, 162, 96], rock: [150, 160, 150], water: [120, 190, 225], sun: [255, 243, 191], fog: [251, 241, 217], ring: [31, 111, 181], tea: [92, 150, 72], soil: [196, 166, 112] },
    dark: { dark: true, skyTop: [20, 34, 58], skyBot: [39, 66, 90], grass: [66, 146, 104], grassHi: [92, 176, 122], hill: [48, 108, 84], rock: [104, 118, 136], water: [64, 124, 168], sun: [233, 238, 251], fog: [39, 66, 90], ring: [124, 196, 255], tea: [48, 108, 78], soil: [104, 88, 66] }
  };
  // 樹个貼圖：把 treeSvg 个 CSS 變數換成實際顏色，做成獨立 SVG 圖片，快取起來（毋使每擺重畫）
  function spriteFor(stage, lod, cardEl, onReady, kind, big) {
    var mo = nowMonth(), sk = seasonKey(kind || 'common', mo);
    return loadSprite((isDark() ? 'd' : 'l') + (kind || 'common') + '-' + sk + '-' + stage + (lod ? 'l' : 'f') + (big ? 'b' : ''), function () { return treeSvg(stage, lod, kind, big, mo); }, cardEl);
  }
  // 裝飾个貼圖（同樹，快取）
  function decoSpriteFor(k, lod, cardEl) {
    return loadSprite((isDark() ? 'd' : 'l') + 'deco-' + k + (lod ? 'l' : 'f'), function () { return decoSvg(k, lod); }, cardEl);
  }
  function loadSprite(key, inner, cardEl) {
    if (spriteCache[key]) return spriteCache[key];
    if (!spriteLoading[key]) {
      spriteLoading[key] = true;
      var cs = window.getComputedStyle(cardEl || document.documentElement);
      var svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 240" width="200" height="240">' +
        inner().replace(/var\(--hg-([a-z-]+)\)/g, function (m, n) { return cs.getPropertyValue('--hg-' + n).trim() || '#888'; }) + '</svg>';
      var img = new Image();
      img.onload = function () { spriteCache[key] = img; var w = spriteWaiters; spriteWaiters = []; w.forEach(function (f) { try { f(); } catch (e) { /* 重繪失敗毋影響 */ } }); };
      img.onerror = function () { spriteLoading[key] = false; };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    return null;
  }
  if (window.matchMedia) { // 系統主題切換：貼圖重做、重繪
    try {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () { spriteCache = {}; spriteLoading = {}; allViews = allViews.filter(function (v) { return v.alive(); }); allViews.forEach(function (v) { v.render(false); }); });
    } catch (e) { /* 舊瀏覽器就算 */ }
  }

  var uiTab = 'ops';        // 操作區分頁（跨重新 mount 記住：合成之後外殼會重畫面板，毋好跳回第一頁）
  var carryMsg = '';        // 外殼重畫面板時，帶給新 mount 个提示文字
  var mountSeq = 0, craftTimer = 0;
  function mount(el, opts) {
    if (!el) return;
    opts = opts || {};
    var mySeq = ++mountSeq;
    var devOn = devEnabled(opts);
    injectStyle();
    sync();
    takeUnseenUnlocks();
    var msg = carryMsg || (totalPoured() === 0 ? '種子在等第一滴水。' : '轉來啦，樹一直都在。');
    carryMsg = '';
    var tab = uiTab;          // 操作區分頁：ops＝淋水／換樹仁；dex＝倉庫摎圖鑑
    var placing = null;       // 種植／放置模式：種子種類（例 'tung'）抑 'item:<物品>'（放裝飾）；null＝無
    var selDeco = null;       // 選著个裝飾 id（可收回）
    function placingItem() { return placing && placing.indexOf('item:') === 0 ? placing.slice(5) : null; }
    function placeSpotMsg(item) { return '點地面放下' + itemName(item) + '（再按一次取消）'; }
    var use3d = mode3d();     // 目前係類 3D 模式抑係簡易平面
    var v3 = null, ro3 = null; // 這個面板个 3D 渲染器摎 ResizeObserver
    var justDragged = false;  // 剛剛有拖曳（放手後个 click 毋當作選樹）

    function devPanelHtml() {
      var stageBtns = STAGES.map(function (st, i) {
        return '<button class="hg-btn ghost" data-hg="dev-stage" data-i="' + i + '">' + st.name + '</button>';
      }).join('');
      return '<details class="hg-dev" open><summary>🛠 開發者面板</summary>' +
        '<div class="hg-dev-row"><button class="hg-btn ghost" data-hg="dev-add" data-n="1">＋1 💧</button>' +
        '<button class="hg-btn ghost" data-hg="dev-add" data-n="5">＋5 💧</button>' +
        '<button class="hg-btn ghost" data-hg="dev-clear">水滴歸零</button>' +
        '<button class="hg-btn ghost" data-hg="dev-seed">＋1 種子</button>' +
        '<button class="hg-btn ghost" data-hg="dev-today">重設今日入帳（從現在起算）</button></div>' +
        '<div class="hg-dev-row">跳到：' + stageBtns + '</div>' +
        '<div class="hg-dev-row"><button class="hg-btn ghost" data-hg="dev-all">全部重置（樹＋水滴＋今日入帳）</button>' +
        '<button class="hg-btn ghost" data-hg="dev-map">重生地圖</button>' +
        '<button class="hg-btn ghost" data-hg="dev-off">關閉面板</button></div>' +
        '<div class="hg-note">只改 hakfaGarden，毋會動學習進度摎統計。</div></details>';
    }

    var W = 640, H = 400;
    // 一塊地个畫面位置：x（0~1）橫跨全景；y（0~1）由遠到近，沿著前景坡地个高低走
    function plotScreen(q, ridgeNear) {
      var n = state.plots.length, t = (q.y === undefined ? 5000 : q.y) / 10000, xr = (q.x === undefined ? 5000 : q.x) / 10000;
      var base = Math.max(0.34, Math.min(0.62, 0.66 - 0.03 * n));
      var sx = 30 + xr * (W - 60), gy = Math.min(H - 8, ridgeNear.f(sx) + 10 + t * 112);
      var sc = base * (0.78 + 0.5 * t);
      return { sx: sx, gy: gy, sc: sc, tf: 'translate(' + (sx - 100 * sc).toFixed(1) + ' ' + (gy - 207 * sc).toFixed(1) + ') scale(' + sc.toFixed(3) + ')' };
    }
    function ridge(base, amp, seed, freq) {
      var r = rng(seed), ph = [r() * 6, r() * 6, r() * 6];
      function f(px) { return base + Math.sin(px * freq + ph[0]) * amp + Math.sin(px * freq * 2.3 + ph[1]) * amp * 0.45 + Math.sin(px * freq * 4.1 + ph[2]) * amp * 0.18; }
      var d = 'M-10 ' + (H + 20), x;
      for (x = -10; x <= W + 10; x += 16) d += 'L' + x + ' ' + f(x).toFixed(1);
      return { d: d + 'L' + (W + 10) + ' ' + (H + 20) + 'Z', f: f };
    }
    // 臺灣北部丘陵：種子算出幾層遠山；一座山个高低起伏毋佔儲存
    function terrain() {
      var sd = G.seed || 1;
      return [ridge(128, 24, sd * 7 + 1, 0.011), ridge(166, 26, sd * 7 + 2, 0.014), ridge(206, 28, sd * 7 + 3, 0.017), ridge(238, 30, sd * 7 + 4, 0.02)];
    }
    // 2D 發光：沒有時間光影，暗色主題就亮；亮色主題淨當地時間 17:30～6:00 亮
    function glow2dOn() {
      if (isDark()) return true;
      var d = window.__hakfaGardenNow ? new Date(window.__hakfaGardenNow) : new Date(), h = d.getHours() + d.getMinutes() / 60;
      return h >= 17.5 || h < 6;
    }
    function glowDefs() {
      var cols = [['w', [255, 196, 96]]].concat(XMAS_COL.map(function (c) { return [c[1].join('-'), c[1]]; }));
      return '<defs>' + cols.map(function (c) {
        var r = c[1];
        return '<radialGradient id="hg-gl-' + c[0] + '"><stop offset="0" stop-color="rgb(' + r.join(',') + ')" stop-opacity=".78"/><stop offset=".45" stop-color="rgb(' + r.join(',') + ')" stop-opacity=".28"/><stop offset="1" stop-color="rgb(' + r.join(',') + ')" stop-opacity="0"/></radialGradient>';
      }).join('') + '</defs>';
    }
    function plotsSvg(popped) {
      var R = terrain(), sd = G.seed || 1, out = '';
      out += '<g class="hg-day"><circle cx="100" cy="62" r="44" fill="var(--hg-sun)" opacity=".5"/><circle cx="100" cy="62" r="20" fill="var(--hg-sun)" opacity=".85"/>' +
        '<ellipse cx="' + (300 + (sd % 120)) + '" cy="78" rx="44" ry="10" fill="var(--hg-cloud)" opacity=".8"/></g>';
      out += '<g class="hg-night"><circle cx="540" cy="62" r="26" fill="var(--hg-sun)" opacity=".3"/><circle cx="540" cy="62" r="12" fill="var(--hg-sun)"/>' +
        sparkle(120, 40, 1) + sparkle(300, 72, 0.7) + sparkle(430, 36, 0.9) + sparkle(60, 100, 0.6) + sparkle(220, 30, 0.8) + '</g>';
      R.forEach(function (r, i) { out += '<path d="' + r.d + '" fill="var(--hg-ridge-' + (i + 1) + ')"/>'; });
      out += '<rect x="0" y="130" width="' + W + '" height="70" fill="var(--hg-mist)"/>'; // 遠山薄霧
      var sx0 = 250 + (sd % 140); // 山谷小溪（位置隨種子）
      out += '<path d="M' + sx0 + ' 236C' + (sx0 - 12) + ' 268 ' + (sx0 + 22) + ' 280 ' + (sx0 + 6) + ' 312C' + (sx0 - 6) + ' 338 ' + (sx0 + 20) + ' 360 ' + (sx0 + 14) + ' 420" fill="none" stroke="var(--hg-stream)" stroke-width="7" stroke-linecap="round" opacity=".9"/>';
      for (var t = 0; t < 4; t++) out += '<path d="M' + (40 + (sd % 60)) + ' ' + (292 + t * 14) + 'C120 ' + (282 + t * 14) + ' 200 ' + (304 + t * 14) + ' 270 ' + (294 + t * 14) + '" fill="none" stroke="var(--hg-terrace)" stroke-width="2" stroke-linecap="round"/>'; // 茶園梯田
      var items = state.plots.map(function (q, i) { var ps = plotScreen(q, R[3]); ps.i = i; ps.q = q; return ps; });
      (state.decos || []).forEach(function (d) { var ps = plotScreen(d, R[3]); ps.d = d; items.push(ps); });
      items.sort(function (a, b) { return a.gy - b.gy; }); // 由遠到近疊放（樹摎裝飾一齊排）
      var lod = state.plots.length >= 7, glowOn = glow2dOn(), anyGlow = false;
      items.forEach(function (it) {
        if (it.d) {
          var dm = decoMeta(it.d.k), far = state.decos.length > 30 && it.sc < 0.4;
          out += '<g transform="' + it.tf + '"><ellipse cx="100" cy="208" rx="24" ry="5" fill="var(--hg-shadow)"/>';
          if (glowOn && dm.glow && !far) { anyGlow = true; dm.glow.forEach(function (g) { out += '<circle cx="' + g.x.toFixed(1) + '" cy="' + g.y.toFixed(1) + '" r="' + g.r + '" fill="url(#hg-gl-' + (g.c ? g.c.join('-') : 'w') + ')"/>'; }); }
          if (it.d.id === selDeco) out += '<ellipse cx="100" cy="208" rx="' + (dm.w / 2 + 6) + '" ry="10" fill="none" stroke="var(--hg-water)" stroke-width="4"/>';
          out += '<g class="hg-deco" data-deco="' + it.d.id + '">' + decoSvg(it.d.k, far) + '</g></g>';
          return;
        }
        var on = it.i === state.sel;
        out += '<g transform="' + it.tf + '">' +
          (on && state.plots.length > 1 ? '<ellipse cx="100" cy="210" rx="56" ry="10" fill="none" stroke="var(--hg-water)" stroke-width="4"/>' : '') +
          '<g class="hg-tree' + (on && popped ? ' pop' : '') + '">' + treeSvg(stageIndex(it.q.n, it.q.k), lod, it.q.k, it.q.big, nowMonth()) + '</g></g>' +
          (on ? '<text class="hg-label" x="' + it.sx.toFixed(1) + '" y="' + Math.max(14, it.gy - 215 * it.sc - 4).toFixed(1) + '" text-anchor="middle" font-size="13" font-weight="600" fill="var(--hg-pane-text)" stroke="var(--hg-pane-bg)" stroke-width="3.5" paint-order="stroke" stroke-linejoin="round">' + esc(CAT.species(it.q.k).name) + '</text>' : '');
      });
      if (anyGlow) out = glowDefs() + out;
      return out;
    }
    // 選著个地个座標變換（水滴動畫愛對得著該欉）
    function selTransform() {
      return plotScreen(selPlot(), terrain()[3]).tf;
    }

    // ---- 縮放、平移、點選位置種樹 ----
    function viewBoxAttr() {
      var vw = W / view.z, vh = H / view.z;
      return view.x.toFixed(1) + ' ' + view.y.toFixed(1) + ' ' + vw.toFixed(1) + ' ' + vh.toFixed(1);
    }
    function svgEl() { return el.querySelector('svg.hg-svg'); }
    function applyView(svg) {
      var vw = W / view.z, vh = H / view.z;
      view.x = Math.max(0, Math.min(W - vw, view.x));
      view.y = Math.max(0, Math.min(H - vh, view.y));
      svg.setAttribute('viewBox', viewBoxAttr());
      if (svg.parentNode && svg.parentNode.classList) svg.parentNode.classList.toggle('hg-zoomed', view.z > 1); // 放大中才完全接管手勢，否則窄螢幕做得上下滑
    }
    function toVB(svg, cx, cy) { // 螢幕座標 → 地形座標（含 slice 裁切、縮放）
      var m = svg.getScreenCTM();
      if (!m) return null;
      var pt = svg.createSVGPoint(); pt.x = cx; pt.y = cy;
      var q = pt.matrixTransform(m.inverse());
      return { x: q.x, y: q.y };
    }
    function zoomAt(svg, cx, cy, nz) { // 以 (cx, cy) 為中心縮放，該點愛留在手指／滑鼠下背
      nz = Math.max(1, Math.min(4, nz));
      var p = toVB(svg, cx, cy);
      view.z = nz;
      if (nz === 1) { view.x = 0; view.y = 0; }
      applyView(svg);
      var p2 = toVB(svg, cx, cy);
      if (p && p2 && nz > 1) { view.x += p.x - p2.x; view.y += p.y - p2.y; applyView(svg); }
    }
    function streamX(gy) { // 小溪个中心線（近似），種樹愛閃開
      var sx0 = 250 + ((G.seed || 1) % 140);
      var pts = [[236, sx0], [312, sx0 + 6], [420, sx0 + 14]];
      for (var i = 0; i < pts.length - 1; i++) if (gy <= pts[i + 1][0]) return pts[i][1] + (pts[i + 1][1] - pts[i][1]) * Math.max(0, (gy - pts[i][0]) / (pts[i + 1][0] - pts[i][0]));
      return pts[pts.length - 1][1];
    }
    // 地形座標 (sx, gy) → 地塊座標 { x, y }（0~10000）；毋在前景坡地、抑係在小溪裡就回 null
    function groundFromVB(vb) {
      var R3 = terrain()[3], xr = (vb.x - 30) / (W - 60), t = (vb.y - R3.f(vb.x) - 10) / 112;
      if (xr < 0.02 || xr > 0.98 || t < 0.02 || t > 0.98) return null;
      if (vb.y > 236 && Math.abs(vb.x - streamX(vb.y)) < 18) return null;
      return { x: Math.round(xr * 10000), y: Math.round(t * 10000) };
    }
    // 點選樹：毋倚靠互相蓋住个矩形，改用座標挑「最貼近樹冠中心」个一欉；疊著个時節，同一位再點一下輪流切換
    var lastPick = null;
    function pickPlots(vb) {
      var R3 = terrain()[3], c = [];
      state.plots.forEach(function (q, i) {
        var ps = plotScreen(q, R3), cx = ps.sx, cy = ps.gy - 95 * ps.sc, rx = 62 * ps.sc, ry = 100 * ps.sc;
        var d = Math.pow((vb.x - cx) / rx, 2) + Math.pow((vb.y - cy) / ry, 2);
        if (d <= 1) c.push({ i: i, d: d, gy: ps.gy });
      });
      c.sort(function (a, b) { return a.d - b.d || b.gy - a.gy; });
      return c;
    }
    // 2D 點選裝飾：貼圖座標个方框換到地形座標；疊著个取最近（gy 最大）
    function pickDeco2(vb) {
      var R3 = terrain()[3], best = null;
      (state.decos || []).forEach(function (d) {
        var ps = plotScreen(d, R3), m = decoMeta(d.k), cx = ps.sx, cy = ps.gy - m.h / 2 * ps.sc, hw = m.w / 2 * ps.sc + 5, hh = m.h / 2 * ps.sc + 5;
        if (Math.abs(vb.x - cx) <= hw && Math.abs(vb.y - cy) <= hh && (!best || ps.gy > best.gy)) best = { id: d.id, gy: ps.gy };
      });
      return best;
    }
    function selectDeco(id) {
      var d = (state.decos || []).filter(function (z) { return z.id === id; })[0];
      if (!d) return;
      selDeco = id;
      msg = '選著庭院裡个' + itemName(d.k) + '，可以收回倉庫';
    }
    function tapSelect(vb, cx, cy) {
      var c = pickPlots(vb);
      if (!c.length) { lastPick = null; return false; }
      var idx = 0;
      if (c.length > 1 && lastPick && Math.hypot(cx - lastPick.cx, cy - lastPick.cy) < 10 && lastPick.n === c.length) idx = (lastPick.idx + 1) % c.length; // 同一位再點：換下一欉
      lastPick = { cx: cx, cy: cy, idx: idx, n: c.length };
      selDeco = null;
      selectPlot(c[idx].i);
      msg = selInfo() + (c.length > 1 ? '（這位疊著 ' + c.length + ' 欉，再點一下換下一欉）' : '');
      return true;
    }
    function updateGhost(svg, cx, cy) {
      var g = svg.querySelector('.hg-ghost');
      if (!g) return;
      var vb = toVB(svg, cx, cy), gr = vb && groundFromVB(vb);
      if (!placing || !vb) { g.style.display = 'none'; return; }
      var ok = !!gr && canPlaceAt(gr.x, gr.y);
      var item = placingItem();
      if (item) ok = !!gr && !decoSpotWhy(gr.x, gr.y);
      var n = state.plots.length + (item ? 0 : 1), base = Math.max(0.34, Math.min(0.62, 0.66 - 0.03 * n)), t = gr ? gr.y / 10000 : 0.5, sc = base * (0.78 + 0.5 * t);
      g.setAttribute('transform', 'translate(' + (vb.x - 100 * sc).toFixed(1) + ' ' + (vb.y - 207 * sc).toFixed(1) + ') scale(' + sc.toFixed(3) + ')');
      if (item) { g.innerHTML = '<g opacity="' + (ok ? 0.85 : 0.45) + '">' + decoSvg(item, true) + '</g><ellipse cx="100" cy="209" rx="30" ry="6" fill="none" stroke="' + (ok ? 'var(--hg-water)' : '#c62828') + '" stroke-width="3" stroke-dasharray="' + (ok ? '0' : '8 6') + '"/>'; g.style.display = ''; return; }
      g.innerHTML = '<g opacity="' + (ok ? 0.8 : 0.45) + '">' + treeSvg(1, true) + '</g><ellipse cx="100" cy="210" rx="58" ry="10" fill="none" stroke="' + (ok ? 'var(--hg-water)' : '#c62828') + '" stroke-width="4" stroke-dasharray="' + (ok ? '0' : '8 6') + '"/>';
      g.style.display = '';
    }

    // 地形區：類 3D（兩層 canvas＋旋轉俯仰縮放鈕）或簡易平面（SVG）；可切換，預設類 3D
    function yardHtml(popped) {
      var tog = '<button type="button" data-hg="mode-toggle" title="切換簡易平面／類 3D" aria-label="切換簡易平面／類 3D">' + (use3d ? '簡易' : '立體') + '</button>' +
        (window.hakfaGardenSound && window.hakfaGardenSound.supported() ? '<button type="button" data-hg="sound-toggle" title="音效開／關" aria-label="音效' + (soundOn() ? '開，按一下關閉' : '關，按一下開啟') + '">' + (soundOn() ? '🔊' : '🔇') + '</button>' : '');
      if (use3d) {
        return '<div class="hg-yard hg-3d' + (placing ? ' hg-placing' : '') + '"><canvas class="hg-base" aria-hidden="true"></canvas><canvas class="hg-ov" tabindex="0" role="img" aria-label="' + esc(gardenTitle()) + '，立體个臺灣北部丘陵。拖曳旋轉、Shift 加拖曳或右鍵拖曳平移、滾輪縮放、雙擊移到該點；鍵盤方向鍵旋轉與俯仰、加減號縮放"></canvas>' +
          '<div class="hg-zoom"><button type="button" data-hg="rot-l" aria-label="向左轉">↺</button><button type="button" data-hg="rot-r" aria-label="向右轉">↻</button>' +
          '<button type="button" data-hg="tilt-up" aria-label="抬高視角">▲</button><button type="button" data-hg="tilt-down" aria-label="壓低視角">▼</button>' +
          '<button type="button" data-hg="zoom-in" aria-label="拉近">＋</button><button type="button" data-hg="zoom-out" aria-label="拉遠">－</button><button type="button" data-hg="view-reset" aria-label="還原視角">⌂</button>' + tog + '</div></div>';
      }
      return '<div class="hg-yard' + (placing ? ' hg-placing' : '') + (view.z > 1 ? ' hg-zoomed' : '') + '"><svg class="hg-svg" viewBox="' + viewBoxAttr() + '" preserveAspectRatio="xMidYMax slice" role="img" aria-label="' + esc(gardenTitle()) + '，臺灣北部丘陵上的相思樹">' +
        plotsSvg(popped) + '<g class="hg-drops"></g><g class="hg-ghost" style="display:none"></g></svg>' +
        '<div class="hg-zoom"><button type="button" data-hg="zoom-in" aria-label="放大">＋</button><button type="button" data-hg="zoom-out" aria-label="縮小">－</button><button type="button" data-hg="zoom-reset" aria-label="還原">⌂</button>' + tog + '</div></div>';
    }
    // 建立 3D 渲染器並馬上畫一擺
    function init3d() {
      var base = el.querySelector('canvas.hg-base'), ov = el.querySelector('canvas.hg-ov'), card = el.querySelector('.hg-card');
      if (!base || !ov) return;
      try { base.getContext('2d'); } catch (e) { return; }
      var v = GD3.create({
        base: base, overlay: ov,
        seed: function () { return G.seed || 1; },
        plots: function () { return state.plots.map(function (q) { return { id: q.id, x: q.x === undefined ? 5000 : q.x, y: q.y === undefined ? 5000 : q.y, stage: stageIndex(q.n, q.k), kind: q.k, big: !!q.big }; }); },
        decos: function () { return state.decos || []; },
        decoSprite: function (k, lod) { return decoSpriteFor(k, lod, card); },
        decoMeta: decoMeta,
        selDeco: function () { return selDeco; },
        sel: function () { return (selPlot() || {}).id; },
        label: function (id) { var q = state.plots.filter(function (z) { return z.id === id; })[0]; return q ? CAT.species(q.k).name : ''; },
        theme: function () { return isDark() ? THEME3.dark : THEME3.light; },
        now: function () { return window.__hakfaGardenNow ? new Date(window.__hakfaGardenNow) : new Date(); }, // 測試可指定時間；平常用當地時間
        sprite: function (st, lod, kind, big) { return spriteFor(st, lod, card, null, kind, big); },
        onSprite: function (cb) { spriteWaiters.push(cb); }
      });
      if (saved3) { v.cam.yaw = saved3.yaw; v.cam.pitch = saved3.pitch; v.cam.dist = saved3.dist; v.cam.tx = saved3.tx; v.cam.ty = saved3.ty; }
      saved3 = v.cam; v3 = v; allViews = allViews.filter(function (x) { return x.alive(); }); allViews.push(v);
      if (ro3) { try { ro3.disconnect(); } catch (e) { /* 無 */ } ro3 = null; }
      if (window.ResizeObserver) { ro3 = new ResizeObserver(function () { if (v3 === v) v.resize(); }); ro3.observe(base); ro3Live = ro3; }
      v.now();
    }


    // 收成提示旁：有未切開的大粒就出現「切開看覓」；選著裝飾就出現「收回」
    function barsHtml() {
      var h = '';
      if (state.bigs.length) h += '<div class="hg-bigbar" role="status"><span>🎁 有 ' + state.bigs.length + ' 粒大粒還無切開</span><button type="button" class="hg-btn" data-hg="cutbig" data-p="' + esc(state.bigs[0].plot) + '" data-r="' + state.bigs[0].round + '">切開看覓</button></div>';
      var sd = selDeco && (state.decos || []).filter(function (z) { return z.id === selDeco; })[0];
      if (sd) h += '<div class="hg-decobar"><span>📍 選著：' + itemIconHtml(sd.k) + ' ' + esc(itemName(sd.k)) + '</span><button type="button" class="hg-btn" data-hg="unplace">收回</button></div>';
      else selDeco = null;
      return h;
    }
    // 切開動畫：中央浮出大果實，0.6 秒內裂成兩半向兩側倒下，獎品圖示從中間升起，再顯示結果文字；減少動態直接顯示結果
    function showCut(res) {
      var yd = el.querySelector('.hg-yard');
      if (!yd) return;
      var old = yd.querySelector('.hg-cut'); if (old) old.parentNode.removeChild(old);
      var fruit = '<svg viewBox="0 0 120 120" aria-hidden="true"><path d="M60 14L60 26" stroke="var(--hg-line)" stroke-width="3" stroke-linecap="round"/><ellipse cx="60" cy="68" rx="46" ry="42" fill="var(--hg-orange)" stroke="var(--hg-line)" stroke-width="3"/><ellipse cx="44" cy="50" rx="14" ry="9" fill="var(--hg-orange-hi)" opacity=".85"/><path d="M42 24Q60 14 78 24Q60 34 42 24Z" fill="var(--hg-calyx)" stroke="var(--hg-line)" stroke-width="2" stroke-linejoin="round"/></svg>';
      var box = document.createElement('div');
      box.className = 'hg-cut'; box.setAttribute('data-hg', 'cut-close'); box.setAttribute('role', 'status');
      box.innerHTML = '<div class="hg-cut-stage"><span class="hg-half l">' + fruit + '</span><span class="hg-half r">' + fruit + '</span><span class="hg-prize" aria-hidden="true">' + res.icon + '</span></div><div class="hg-cut-text">開著：' + esc(res.text) + '</div>';
      yd.appendChild(box);
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      setTimeout(function () { if (box.parentNode) box.parentNode.removeChild(box); }, reduce ? 2600 : 3400);
    }
    // ---- 倉庫・圖鑑分頁：物品、未切開的大粒、加工中、加工／合成、可以放的東西、圖鑑（空的那塊不顯示） ----
    function leftText(ready) { return waitText(Math.max(0, ready - nowMs())); }
    function matsHtml(rc) {
      return Object.keys(rc.in).map(function (it) {
        var have = state.warehouse[it] || 0, ok = have >= rc.in[it];
        return '<span class="hg-mat ' + (ok ? 'ok' : 'no') + '"><span aria-hidden="true">' + itemIconHtml(it) + '</span>' + esc(itemName(it)) + ' ' + have + '/' + rc.in[it] + '</span>';
      }).join(' ');
    }
    function recipeWhy(rc) {
      var mo = new Date(nowMs()).getMonth() + 1;
      if (rc.months && rc.months.indexOf(mo) < 0) return '限 ' + rc.months.join('、') + ' 月才做得（這個月是 ' + mo + ' 月）';
      var lack = Object.keys(rc.in).filter(function (it) { return (state.warehouse[it] || 0) < rc.in[it]; });
      return lack.length ? '材料毋夠：' + lack.map(function (it) { return itemName(it) + ' 還欠 ' + (rc.in[it] - (state.warehouse[it] || 0)); }).join('、') : '';
    }
    function dexInner() {
      var wh = state.warehouse || {}, sh = state.short || {}, h = '';
      var items = Object.keys(CAT.ITEMS).filter(function (k) { return (wh[k] || 0) > 0 || (sh[k] || 0) > 0; });
      h += '<div class="hg-dex-h">🧺 倉庫（累積收成 ' + state.harvTotal + ' 次）</div>' +
        (items.length ? '<ul class="hg-wh">' + items.map(function (k) { return '<li><span aria-hidden="true">' + itemIconHtml(k) + '</span> ' + esc(itemName(k)) + ' ×<b>' + (wh[k] || 0) + '</b>' + (sh[k] ? ' <span class="hg-short">⚠ 欠 ' + sh[k] + '</span>' : '') + '</li>'; }).join('') + '</ul>'
          : '<div class="hg-note">倉庫還空空。樹打子以後，選著那欉按「收成」。</div>');
      if (Object.keys(sh).length) h += '<div class="hg-note">⚠ 欠：另一台裝置用掉了，收成補回來前毋能再用。</div>';
      if (state.bigs.length) {
        h += '<div class="hg-dex-h">🎁 未切開的大粒（' + state.bigs.length + '）</div>' + state.bigs.map(function (b) {
          return '<div class="hg-row hg-bigrow"><span>🎁 ' + esc(CAT.species(b.k).name) + '（第 ' + b.no + ' 塊地）第 ' + b.round + ' 輪</span><button type="button" class="hg-btn" data-hg="cutbig" data-p="' + esc(b.plot) + '" data-r="' + b.round + '">切開看覓</button></div>';
        }).join('');
      }
      if (state.pending.length) {
        h += '<div class="hg-dex-h">⏳ 加工中</div><ul class="hg-wh">' + state.pending.map(function (p) {
          var rc = CAT.RECIPES[p.r], o = Object.keys(rc.out)[0];
          return '<li><span aria-hidden="true">' + itemIconHtml(o) + '</span> ' + esc(itemName(o)) + ' 還要 ' + leftText(p.ready) + '</li>';
        }).join('') + '</ul>';
      }
      h += '<div class="hg-dex-h">🔨 加工／合成</div>' + Object.keys(CAT.RECIPES).map(function (id) {
        var rc = CAT.RECIPES[id], why = recipeWhy(rc), o = Object.keys(rc.out)[0];
        return '<div class="hg-rec" data-r="' + id + '"><div class="hg-rec-info"><b><span aria-hidden="true">' + itemIconHtml(o) + '</span> ' + esc(itemName(o)) + (rc.out[o] > 1 ? ' ×' + rc.out[o] : '') + '</b> <small>' + (rc.kind === 'process' ? '加工' : '合成') + (rc.wait > 0 ? '・要等 ' + waitText(rc.wait) : '') + (rc.months ? '・限 ' + rc.months.join('、') + ' 月' : '') + '</small><br>' + matsHtml(rc) +
          (why ? '<span class="hg-why">' + esc(why) + '</span>' : '') + '</div><button type="button" class="hg-btn" data-hg="craft" data-r="' + id + '"' + (why ? ' disabled title="' + esc(why) + '"' : '') + '>做</button></div>';
      }).join('');
      var putable = Object.keys(CAT.ITEMS).filter(function (k) { return CAT.ITEMS[k].place && (wh[k] || 0) > 0; });
      if (putable.length) {
        h += '<div class="hg-dex-h">🪧 可以放个東西 <small>（放好以後，點庭院裡个東西就做得收回）</small></div>' + putable.map(function (k) {
          var on = placing === 'item:' + k;
          return '<div class="hg-row"><span><span aria-hidden="true">' + itemIconHtml(k) + '</span> ' + esc(itemName(k)) + ' ×<b>' + wh[k] + '</b>' + (state.placed[k] ? ' <small>（庭院放著 ' + state.placed[k] + '）</small>' : '') + '</span><button type="button" class="hg-btn' + (on ? ' on' : '') + '" data-hg="putitem" data-k="' + k + '">' + (on ? '取消' : '放') + '</button></div>';
        }).join('');
      }
      var known = state.unlocked.filter(function (k) { return CAT.SPECIES[k]; }), all = Object.keys(CAT.SPECIES);
      h += '<div class="hg-dex-h">📖 圖鑑（' + known.length + '／' + all.length + '）</div><div class="hg-grid">' +
        all.map(function (k) {
          var sp0 = CAT.SPECIES[k], on = known.indexOf(k) >= 0;
          return '<div class="hg-dexcard' + (on ? '' : ' locked') + '" data-sp="' + k + '"><svg viewBox="0 30 200 200" aria-hidden="true">' + (on ? treeSvg(5, true, k) : silhouetteSvg()) + '</svg>' +
            '<div class="hg-dexname">' + (on ? esc(sp0.name) : '？？？') + '</div><small>' + (on ? TIER_NAME[sp0.tier] + '・' + esc(CAT.itemsOf(sp0).map(function (it) { return CAT.ITEMS[it].name; }).join('、')) : '還無解鎖') + '</small></div>';
        }).join('') + '</div>';
      return h;
    }
    // 加工期滿自動進物品：每分鐘檢查一次（淨在倉庫分頁開著、有加工中才重畫倉庫那一塊，毋動地形）
    function startCraftTimer() {
      if (craftTimer) { clearInterval(craftTimer); craftTimer = 0; }
      craftTimer = setInterval(function () {
        if (mySeq !== mountSeq || !el.isConnected) { clearInterval(craftTimer); craftTimer = 0; return; }
        if (tab !== 'dex' || !state.pending.length) return;
        rebuild();
        var dx = el.querySelector('.hg-dex');
        if (dx) dx.innerHTML = dexInner();
      }, 60000);
    }

    function draw(popped) {
      use3d = mode3d();
      if (!use3d) v3 = null;
      if (newerFlag) {
        el.innerHTML = '<div class="hg-card"><h6>🌱 ' + esc(gardenTitle()) + '</h6><div class="hg-note">庭院資料來自比這個網頁更新个版本，為著毋弄壞你个進度，這個版本先毋讀、毋改、毋同步。按下面个鈕更新網頁，進度會原樣留等。</div>' +
          '<div class="hg-row"><button class="hg-btn" data-hg="reload-new">更新網頁</button><small>更新後還係開毋著，就等一站仔再試。</small></div></div>';
        return;
      }
      if (pending) {
        el.innerHTML = '<div class="hg-card"><h6>🌱 ' + esc(gardenTitle()) + '</h6><div class="hg-note">庭院資料愛升級：' + esc(pending.describe) + '。升級前會先備份原本个資料。</div>' +
          '<div class="hg-row"><button class="hg-btn" data-hg="consent-yes">同意升級</button><small>毋同意就維持原樣，庭院先暫停。</small></div></div>';
        return;
      }
      takeUnseenUnlocks();
      var q = selPlot();
      var idx = stageIndex(q.n, q.k);
      var done = idx >= STAGES.length - 1; // 打子：愛先收成，淋水鈕換成收成鈕
      var shown = done ? (msg ? msg + '　' : '') + '打子矣，收成看覓！' : msg;
      var month = new Date().getMonth() + 1;
      var seedRows = state.unlocked.filter(function (k) { return SEEDS[k]; }).map(function (k) {
        var d = SEEDS[k], sp0 = CAT.species(k), full = state.plots.length >= MAX_PLOTS, inSeason = CAT.inSeason(sp0, month);
        var gift = (state.gifts[k] || 0) > 0 && state.seeds[k] > 0;
        return '<div class="hg-row hg-species" data-sp="' + k + '"><div>' + d.name + ' <small>' + TIER_NAME[sp0.tier] + '</small> ×<b>' + state.seeds[k] + '</b>' + (gift ? ' <small>（含解鎖送个）</small>' : '') + '</div><div>' +
          '<button class="hg-btn ghost" data-hg="buy" data-k="' + k + '"' + (state.bank < d.price || !inSeason ? ' disabled' : '') + '>' + (inSeason ? d.price + ' 💧 換 1 粒' : '限 ' + sp0.months.join('、') + ' 月') + '</button> ' +
          '<button class="hg-btn' + (placing === k ? ' on' : '') + '" data-hg="plant" data-k="' + k + '"' + ((state.seeds[k] < 1 || full) && placing !== k ? ' disabled' : '') + '>' + (placing === k ? '取消種植' : full ? '地滿矣' : '種下去') + '</button></div></div>';
      }).join('');
      var toastHtml = toastList && toastList.length
        ? '<div class="hg-toast" role="status"><span>🎁 新樹種：' + esc(toastList.join('、')) + '！' + (toastList.length > 1 ? '各' : '') + '送你 1 粒樹仁</span><button type="button" class="hg-btn" data-hg="toast-ok">知矣</button></div>' : '';
      var tabsHtml = '<div class="hg-tabs" role="tablist"><button type="button" role="tab" class="hg-tab' + (tab === 'ops' ? ' on' : '') + '" aria-selected="' + (tab === 'ops') + '" data-hg="tab" data-t="ops">🌱 淋水・樹仁</button>' +
        '<button type="button" role="tab" class="hg-tab' + (tab === 'dex' ? ' on' : '') + '" aria-selected="' + (tab === 'dex') + '" data-hg="tab" data-t="dex">🧺 倉庫・圖鑑</button></div>';
      var body;
      if (tab === 'dex') {
        body = '<div class="hg-dex">' + dexInner() + '</div>';
      } else {
        body = '<div class="hg-row"><div>💧 水缸 <b>' + state.bank + '</b>' + (state.owe > 0 ? ' <small class="hg-owe">（欠 ' + state.owe + ' 滴：新入帳先填這個洞）</small>' : '') + '　<small>' + (state.plots.length > 1 ? '<button type="button" class="hg-step" data-hg="prev" aria-label="上一欉">‹</button> 第 ' + (state.sel + 1) + '／' + state.plots.length + ' 塊 <button type="button" class="hg-step" data-hg="next" aria-label="下一欉">›</button>：' : '') + CAT.species(q.k).name + '・' + STAGES[idx].name + '（已淋 ' + q.n + ' 滴）</small></div>' +
            (done ? '<button class="hg-btn hg-harvest" data-hg="harvest">🧺 收成</button>' : '<button class="hg-btn" data-hg="pour"' + (state.bank < 1 ? ' disabled' : '') + '>淋水</button>') + '</div>' +
          '<div class="hg-note">🌰 樹仁：挑樹種（淨列已解鎖个）</div>' + seedRows;
      }
      el.innerHTML =
        '<div class="hg-card">' +
          '<h6>🌱 ' + esc(gardenTitle()) + '</h6>' +
          toastHtml +
          yardHtml(popped) +
          '<div class="hg-msg" aria-live="polite">' + shown + '</div>' + barsHtml() +
          tabsHtml + body +
          '<div class="hg-row"><small>今晡日入帳 ' + state.credited + ' 滴（播完音檔 <span class="hg-audio">' + state.audio + '</span> 擺）</small>' +
            (opts.demo ? '<button class="hg-btn ghost" data-hg="demo">＋1 測試水滴</button>' : '') + '</div>' +
          '<div class="hg-note">每 ' + REVIEW_PER_DROP + ' 題到期復習 1 滴、每 ' + NEW_PER_DROP + ' 題新詞 1 滴、每完整播完 ' + AUDIO_PER_DROP + ' 擺音檔（遊戲裡肚毋算）1 滴。水滴存入水缸，淋水無日限。' + SEEDS.common.price + ' 💧 換 1 粒樹仁（解鎖个新樹種價錢較高），種下去多一塊地。打子个樹按「收成」，物品進倉庫，樹退回大樹再長。無肥料；幾日無來樹也毋會枯。</div>' +
          (devOn ? devPanelHtml() : '') +
        '</div>';
      if (use3d) init3d();
    }

    el.onclick = function (ev) {
      var b = ev.target.closest && ev.target.closest('[data-hg]');
      if (!b || b.disabled) return;
      if (b.getAttribute('data-hg') === 'consent-yes') {
        loadLedger(true); rebuild(); msg = '升級好矣'; draw(false);
        return;
      }
      if (b.getAttribute('data-hg') === 'reload-new') {
        // 舊網頁讀毋懂新帳本：先請 service worker 更新，再用帶時間參數个網址重載，避開舊 HTML 快取（帳本毋碰）
        var go = function () {
          try { var u = new URL(location.href); u.searchParams.set('_r', String(Date.now())); location.replace(u.toString()); }
          catch (e) { location.reload(); }
        };
        b.disabled = true; b.textContent = '更新中…';
        try {
          if (navigator.serviceWorker && navigator.serviceWorker.getRegistration) {
            navigator.serviceWorker.getRegistration().then(function (r) { return r && r.update(); }).then(go, go);
            setTimeout(go, 2500);
          } else go();
        } catch (e) { go(); }
        return;
      }
      if (b.getAttribute('data-hg') === 'toast-ok') { toastList = null; draw(false); return; }
      if (b.getAttribute('data-hg') === 'tab') {
        tab = uiTab = b.getAttribute('data-t') === 'dex' ? 'dex' : 'ops';
        if (tab === 'dex') rebuild(); // 打開倉庫：先重算（加工可能剛好期滿）
        draw(false); return;
      }
      if (b.getAttribute('data-hg') === 'cut-close') { var cb = b.closest('.hg-cut'); if (cb && cb.parentNode) cb.parentNode.removeChild(cb); return; }
      if (b.getAttribute('data-hg') === 'harvest') {
        var hr = harvest();
        if (!hr) return;
        msg = '收著 ' + hr.items.map(function (z) { return itemName(z.item) + ' ' + z.n; }).join('、') + (hr.big ? '　🎁 結著大粒！' : '') + '，樹退回大樹矣';
        draw(true);
        snd('harvest');
        var yd = el.querySelector('.hg-yard');
        hr.items.forEach(function (z, i) { // 飛出个圖示照順序一個接一個
          setTimeout(function () {
            var yd2 = el.querySelector('.hg-yard');
            if (!yd2) return;
            var fl = document.createElement('span'); fl.className = 'hg-fly'; fl.setAttribute('aria-hidden', 'true');
            if (ITEM_SVG[z.item]) fl.innerHTML = ITEM_SVG[z.item]; else fl.textContent = ITEM_ICON[z.item] || '📦';
            yd2.appendChild(fl);
            setTimeout(function () { if (fl.parentNode) fl.parentNode.removeChild(fl); }, 900);
          }, i * 260);
        });
        return;
      }
      if (b.getAttribute('data-hg') === 'cutbig') {
        var cr = cutBigAt(b.getAttribute('data-p'), parseInt(b.getAttribute('data-r'), 10));
        if (!cr) { msg = '這粒切毋得'; draw(false); return; }
        msg = '開著：' + cr.text;
        draw(false);
        snd('harvest'); snd('pop', 0.3);
        showCut(cr);
        return;
      }
      if (b.getAttribute('data-hg') === 'craft') {
        var rid = b.getAttribute('data-r'), seq0 = mountSeq;
        carryMsg = CAT.RECIPES[rid] ? craftText(rid) : ''; // 先備好：成功後外殼會重畫面板，新个 mount 接手顯示
        var cres = craftIt(rid);
        if (!cres.ok) carryMsg = '';
        if (mountSeq !== seq0) return; // 合成之後外殼已經重畫面板（recompute → refresh），新个 mount 接手
        msg = cres.text;
        if (cres.ok) snd('harvest');
        draw(false);
        return;
      }
      if (b.getAttribute('data-hg') === 'putitem') {
        var pi = b.getAttribute('data-k');
        if (placing === 'item:' + pi) { placing = null; msg = '取消矣'; }
        else { placing = 'item:' + pi; selDeco = null; msg = placeSpotMsg(pi); }
        draw(false);
        return;
      }
      if (b.getAttribute('data-hg') === 'unplace') {
        var ud = (state.decos || []).filter(function (z) { return z.id === selDeco; })[0];
        if (ud && unplaceItem(ud.id)) { selDeco = null; msg = '收回' + itemName(ud.k) + '矣，倉庫 ×' + (state.warehouse[ud.k] || 0); }
        else msg = '收回毋成';
        draw(false);
        return;
      }
      if (b.getAttribute('data-hg') === 'pour') {
        var r = pour();
        if (!r) return;
        msg = r.grew ? '長大了！' + STAGES[r.stage].name : '咕嚕咕嚕～';
        draw(r.grew);
        snd('drop', 0.5); if (r.grew) snd('chime', 0.8); // 水滴聲對著動畫个落下，長大再加小鈴
        if (v3) v3.playDrop((selPlot() || {}).id, r.grew); // 類 3D：一大滴水落下、濺開
        var g = el.querySelector('.hg-drops');
        if (g) {
          // 外包一層 <g> 放位置：CSS 動畫个 transform 會蓋掉元素自家个 transform 屬性
          var wrap = document.createElementNS('http://www.w3.org/2000/svg', 'g');
          wrap.setAttribute('transform', selTransform());
          var p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
          p.setAttribute('d', 'M100 18 q-20 34 0 42 q20 -8 0 -42z');
          p.setAttribute('class', 'hg-drop');
          wrap.appendChild(p);
          g.appendChild(wrap);
        }
      } else if (b.getAttribute('data-hg') === 'sound-toggle') {
        window.hakfaGardenSound.setMuted(soundOn());
        msg = soundOn() ? '音效開矣' : '音效關矣';
        if (soundOn()) snd('drop');
        draw(false);
      } else if (b.getAttribute('data-hg') === 'mode-toggle') {
        try { localStorage.setItem('hakfaGardenMode', use3d ? 'simple' : '3d'); } catch (e) { /* 無法存就算 */ }
        msg = use3d ? '換成簡易平面（較省電）' : '換成立體';
        draw(false);
      } else if (use3d && /^(rot-l|rot-r|tilt-up|tilt-down|zoom-in|zoom-out|view-reset)$/.test(b.getAttribute('data-hg'))) {
        var act3 = b.getAttribute('data-hg');
        if (v3) {
          if (act3 === 'rot-l') v3.rotate(0.3, 0); else if (act3 === 'rot-r') v3.rotate(-0.3, 0);
          else if (act3 === 'tilt-up') v3.rotate(0, 0.14); else if (act3 === 'tilt-down') v3.rotate(0, -0.14);
          else if (act3 === 'zoom-in') v3.zoom(1 / 1.25); else if (act3 === 'zoom-out') v3.zoom(1.25);
          else v3.reset();
        }
      } else if (b.getAttribute('data-hg') === 'zoom-in' || b.getAttribute('data-hg') === 'zoom-out' || b.getAttribute('data-hg') === 'zoom-reset') {
        var zs = svgEl();
        if (zs) {
          var zr = zs.getBoundingClientRect(), za = b.getAttribute('data-hg');
          if (za === 'zoom-reset') { view.z = 1; view.x = 0; view.y = 0; applyView(zs); }
          else zoomAt(zs, zr.left + zr.width / 2, zr.top + zr.height / 2, view.z * (za === 'zoom-in' ? 1.4 : 1 / 1.4));
        }
      } else if (b.getAttribute('data-hg') === 'prev' || b.getAttribute('data-hg') === 'next') {
        var step = b.getAttribute('data-hg') === 'next' ? 1 : -1, np = state.plots.length;
        selDeco = null;
        selectPlot(((state.sel + step) % np + np) % np);
        msg = selInfo();
        draw(false);
        if (use3d) focusSel();
      } else if (b.getAttribute('data-hg') === 'sel') {
        if (justDragged || placing) return; // 拖曳放手、或種植模式中，毋當作選樹
        selectPlot(parseInt(b.getAttribute('data-i'), 10) || 0);
        msg = selInfo();
        draw(false);
      } else if (b.getAttribute('data-hg') === 'buy') {
        var bk = b.getAttribute('data-k');
        msg = buySeed(bk) ? '換著 1 粒' + SEEDS[bk].name : '水滴毋夠';
        draw(false);
      } else if (b.getAttribute('data-hg') === 'plant') {
        var pk = b.getAttribute('data-k');
        if (placing === pk) { placing = null; msg = '取消矣'; }
        else { placing = pk; selDeco = null; msg = '點地形上背，挑一位種' + SEEDS[pk].name + '（拖曳移動・滾輪或兩指縮放）'; }
        draw(false);
      } else if (b.getAttribute('data-hg') === 'demo') {
        dev.addBank(1);
        msg = '（測試）加一滴水';
        draw(false);
      } else if (b.getAttribute('data-hg').indexOf('dev-') === 0 && devOn) {
        var act = b.getAttribute('data-hg');
        if (act === 'dev-add') { dev.addBank(parseInt(b.getAttribute('data-n'), 10) || 1); msg = '（開發）加水滴'; }
        else if (act === 'dev-seed') { dev.addSeed('common'); msg = '（開發）加種子'; }
        else if (act === 'dev-clear') { dev.clearBank(); msg = '（開發）水滴歸零'; }
        else if (act === 'dev-today') { dev.resetToday(); msg = '（開發）今日入帳已重設，從現在起算'; }
        else if (act === 'dev-stage') { dev.setStage(parseInt(b.getAttribute('data-i'), 10) || 0); msg = '（開發）跳階'; }
        else if (act === 'dev-all') { dev.resetAll(); msg = '（開發）全部重置'; }
        else if (act === 'dev-map') { var ns = dev.rerollMap(); msg = '（開發）地圖重生矣（新種子 ' + ns + '）；樹、水缸、種子照舊'; }
        else if (act === 'dev-off') {
          try { localStorage.setItem('hakfaGardenDev', '0'); } catch (e) { /* 無法存就算 */ }
          devOn = false; opts.dev = false; msg = '開發者面板已關閉（網址加 ?garden-dev=1 再開）';
        }
        draw(act === 'dev-stage');
      }
    };
    // 指標事件：簡易平面（SVG）係拖曳平移、兩指縮放；類 3D 係拖曳旋轉、兩指拉遠拉近。兩種都做得點選樹、點地形種樹。
    // 用屬性指派（el.onxxx），重複 mount 毋會疊加
    var ptrs = {}, drag = null, pinch = null, lastPick3 = null, lastTap3 = null;
    function hostOf(ev) { return ev.target.closest && ev.target.closest('canvas.hg-ov, svg.hg-svg'); }
    function is3(host) { return host && host.tagName && host.tagName.toLowerCase() === 'canvas'; }
    // 3D：點到个位置係毋係做得種（水裡、出界、離別欉太近）
    function plantSpot3(ev) {
      var g = v3 && v3.groundAt(ev.clientX, ev.clientY);
      if (!g) return { ok: false, why: '這位看無地面' };
      if (g.water) return { ok: false, why: '這位係小溪，毋好種' };
      if (g.px < 200 || g.px > 9800 || g.py < 200 || g.py > 9800) return { ok: false, why: '忒遠矣，先種佇家鄉山谷裡肚' };
      if (!canPlaceAt(g.px, g.py)) return { ok: false, why: '忒近別欉樹矣，挑較遠个位' };
      return { ok: true, x: g.px, y: g.py, g: g };
    }
    // 3D：放裝飾个位置檢查（水裡、離樹太近）
    function decoSpot3(ev) {
      var g = v3 && v3.groundAt(ev.clientX, ev.clientY);
      if (!g) return { ok: false, why: '這位看無地面' };
      if (g.water) return { ok: false, why: '這位係小溪，放毋得', g: g };
      var why = decoSpotWhy(g.px, g.py);
      return why ? { ok: false, why: why, g: g } : { ok: true, x: g.px, y: g.py, g: g };
    }
    function focusSel() { if (v3 && selPlot()) v3.focusPlot(selPlot()); } // 選著一欉，鏡頭柔和移過去
    function tapSelect3(ev) {
      var c = v3 ? v3.pick(ev.clientX, ev.clientY) : [];
      if (!c.length) { lastPick3 = null; return false; }
      var idx = 0;
      if (c.length > 1 && lastPick3 && Math.hypot(ev.clientX - lastPick3.x, ev.clientY - lastPick3.y) < 10 && lastPick3.n === c.length) idx = (lastPick3.idx + 1) % c.length;
      lastPick3 = { x: ev.clientX, y: ev.clientY, idx: idx, n: c.length };
      selDeco = null;
      selectPlot(c[idx].index);
      msg = selInfo() + (c.length > 1 ? '（這位疊著 ' + c.length + ' 欉，再點一下換下一欉）' : '');
      return true;
    }
    el.onpointerdown = function (ev) {
      var host = hostOf(ev);
      if (!host) return;
      ptrs[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      justDragged = false;
      // 毋在按下去个當下捕捉指標：捕捉會把後續个 click 改送給 svg，樹上个選取就失效（Zen／Firefox 會中）
      var ids = Object.keys(ptrs);
      if (ids.length === 1) drag = { sx: ev.clientX, sy: ev.clientY, lx: ev.clientX, ly: ev.clientY, vx: view.x, vy: view.y, moved: false, pan: ev.pointerType !== 'touch' && (ev.button === 2 || ev.button === 1 || ev.shiftKey), btn: ev.button };
      else if (ids.length === 2) {
        var a = ptrs[ids[0]], b = ptrs[ids[1]];
        pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: view.z, last: Math.hypot(a.x - b.x, a.y - b.y) || 1, ang: Math.atan2(b.y - a.y, b.x - a.x), cy: (a.y + b.y) / 2 };
        if (drag) drag.moved = true;
      }
    };
    el.onpointermove = function (ev) {
      var host = el.querySelector('canvas.hg-ov, svg.hg-svg');
      if (!host) return;
      var three = is3(host), svg = three ? null : host;
      if (placing && !ptrs[ev.pointerId] && !(drag && drag.moved)) { // 種植預覽
        if (three) { var gi = placingItem(), sp = gi ? decoSpot3(ev) : plantSpot3(ev); if (v3) v3.setGhost(sp.g ? { wx: sp.g.wx, wy: sp.g.wy, ok: sp.ok, item: gi } : null); }
        else updateGhost(svg, ev.clientX, ev.clientY);
      }
      if (!ptrs[ev.pointerId]) return;
      ptrs[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
      var ids = Object.keys(ptrs);
      if (ids.length === 2 && pinch) {
        var a = ptrs[ids[0]], b = ptrs[ids[1]], dd = Math.hypot(a.x - b.x, a.y - b.y);
        if (three) { // 兩指：拉開／捏合＝拉遠拉近；轉動兩指＝水平旋轉；兩指一齊上下＝俯仰
          if (v3) {
            var ang = Math.atan2(b.y - a.y, b.x - a.x), dAng = ang - pinch.ang; if (dAng > Math.PI) dAng -= 2 * Math.PI; if (dAng < -Math.PI) dAng += 2 * Math.PI;
            var cyc = (a.y + b.y) / 2;
            v3.zoom(pinch.last / (dd || 1));
            v3.rotate(-dAng, (cyc - pinch.cy) * 0.005);
            pinch.ang = ang; pinch.cy = cyc;
          }
          pinch.last = dd || 1;
        }
        else zoomAt(svg, (a.x + b.x) / 2, (a.y + b.y) / 2, pinch.z0 * (dd / pinch.d0));
        justDragged = true;
      } else if (ids.length === 1 && drag) {
        if (!drag.moved && Math.hypot(ev.clientX - drag.sx, ev.clientY - drag.sy) > 6) drag.moved = true;
        if (drag.moved && three && v3) { // 旋轉：左右拖＝水平轉；上下拖＝俯仰（觸控淨轉水平，上下留給捲動）
          if (!drag.captured) { drag.captured = true; try { host.setPointerCapture(ev.pointerId); } catch (e) { /* 無法捕捉就算 */ } } // 拖出畫面、在外背放手也收得著，毋會卡住
          var dx = ev.clientX - drag.lx, dy = ev.clientY - drag.ly;
          if (drag.pan) v3.pan(dx, dy); // 右鍵／中鍵／Shift＋拖曳：平移
          else v3.rotate(GD3.dragYaw(dx), ev.pointerType === 'touch' ? 0 : dy * 0.006); // 抓著世界拖：向右拖，近景地面向右走
          if (v3 && placing) v3.setGhost(null);
        } else if (drag.moved && !three && view.z > 1) { // 放大後才做得平移；開始拖曳正捕捉指標，拖出畫面也繼續跟
          if (!drag.captured) { drag.captured = true; try { svg.setPointerCapture(ev.pointerId); } catch (e) { /* 無法捕捉就算 */ } }
          var m = svg.getScreenCTM();
          if (m) { view.x = drag.vx - (ev.clientX - drag.sx) / m.a; view.y = drag.vy - (ev.clientY - drag.sy) / m.d; applyView(svg); }
        }
        drag.lx = ev.clientX; drag.ly = ev.clientY;
        if (drag.moved) justDragged = true;
      }
    };
    function endPointer(ev) {
      var host = el.querySelector('canvas.hg-ov, svg.hg-svg'), three = is3(host), svg = three ? null : host;
      var wasTap = drag && !drag.moved && !pinch && ptrs[ev.pointerId];
      delete ptrs[ev.pointerId];
      if (Object.keys(ptrs).length < 2) pinch = null;
      if (Object.keys(ptrs).length === 0) {
        var d = drag; drag = null;
        if (!(wasTap && d && host && ev.type === 'pointerup')) return;
        if (three) {
          if (d.pan || d.btn === 2 || d.btn === 1) return; // 右鍵、中鍵單擊毋當作點選
          var nowT = Date.now(), dbl = lastTap3 && nowT - lastTap3.t < 350 && Math.hypot(ev.clientX - lastTap3.x, ev.clientY - lastTap3.y) < 24;
          lastTap3 = { t: nowT, x: ev.clientX, y: ev.clientY };
          if (!placing && dbl && v3) { var gg = v3.groundAt(ev.clientX, ev.clientY); if (gg) { v3.focusPoint(gg.wx, gg.wy); return; } }
          if (!placing) {
            var pd = v3 && v3.pickDeco ? v3.pickDeco(ev.clientX, ev.clientY) : null;
            if (pd) { selectDeco(pd.id); draw(false); }
            else if (tapSelect3(ev)) { draw(false); focusSel(); }
          } else if (placingItem()) {
            var ip = placingItem(), ds = decoSpot3(ev);
            if (!ds.ok) { msg = ds.why; draw(false); }
            else if (placeItem(ip, ds.x, ds.y)) { snd('dig'); placing = null; msg = '放下' + itemName(ip) + '矣！點一下可以選著它、收回'; draw(true); }
            else { msg = '毋做得放'; placing = null; draw(false); }
          } else {
            var sp = plantSpot3(ev);
            if (!sp.ok) { msg = sp.why; draw(false); }
            else if (plant(placing, { x: sp.x, y: sp.y })) { snd('dig'); var k3 = placing; placing = null; msg = '種下去矣！第 ' + state.plots.length + ' 塊地（' + SEEDS[k3].name + '）'; draw(true); focusSel(); }
            else { msg = '毋做得種'; placing = null; draw(false); }
          }
        } else if (!placing && svg) { // 點一下：選裝飾、抑選樹
          var vb0 = toVB(svg, ev.clientX, ev.clientY);
          var pd2 = vb0 && pickDeco2(vb0);
          if (pd2) { selectDeco(pd2.id); draw(false); }
          else if (vb0 && tapSelect(vb0, ev.clientX, ev.clientY)) draw(false);
        } else if (placingItem() && svg) { // 點一下：放裝飾
          var ip2 = placingItem(), vbi = toVB(svg, ev.clientX, ev.clientY), gri = vbi && groundFromVB(vbi), whyi = !gri ? '這位放毋得（愛放佇前景个坡地，毋好放佇小溪）' : decoSpotWhy(gri.x, gri.y);
          if (whyi) { msg = whyi; draw(false); }
          else if (placeItem(ip2, gri.x, gri.y)) { snd('dig'); placing = null; msg = '放下' + itemName(ip2) + '矣！點一下可以選著它、收回'; draw(true); }
          else { msg = '毋做得放'; placing = null; draw(false); }
        } else if (placing && svg) { // 點一下：種在該位
          var vb = toVB(svg, ev.clientX, ev.clientY), gr = vb && groundFromVB(vb);
          if (!gr) { msg = '這位毋做得種（愛種佇前景个坡地，毋好種佇小溪）'; draw(false); }
          else if (!canPlaceAt(gr.x, gr.y)) { msg = '忒近別欉樹矣，挑較遠个位'; draw(false); }
          else if (plant(placing, gr)) { snd('dig'); var kk = placing; placing = null; msg = '種下去矣！第 ' + state.plots.length + ' 塊地（' + SEEDS[kk].name + '）'; draw(true); }
          else { msg = '毋做得種'; placing = null; draw(false); }
        }
      }
    }
    el.onpointerup = endPointer;
    el.onpointercancel = endPointer;
    el.onpointerleave = function () {
      var svg = svgEl(); if (svg) { var g = svg.querySelector('.hg-ghost'); if (g) g.style.display = 'none'; }
      if (v3) v3.setGhost(null);
    };
    if (!el.__hgWheel) { // 滾輪：簡易平面縮放、類 3D 拉遠拉近（要 passive:false 才擋得住頁面捲動）
      el.__hgWheel = true;
      el.addEventListener('wheel', function (ev) {
        var host = ev.target.closest && ev.target.closest('canvas.hg-ov, svg.hg-svg');
        if (!host) return;
        ev.preventDefault();
        if (is3(host)) {
          if (!v3) return;
          // 觸控板兩指橫掃：內容跟著手指（deltaX 正＝內容往左＝等於向左拖）；ctrl＋滾輪（含觸控板捏合）、直向滾輪照舊縮放
          if (!ev.ctrlKey && Math.abs(ev.deltaX) > Math.abs(ev.deltaY)) v3.rotate(GD3.dragYaw(-ev.deltaX * 0.5), 0);
          else v3.zoom(Math.exp(ev.deltaY * 0.0012));
        }
        else zoomAt(host, ev.clientX, ev.clientY, view.z * Math.pow(1.0018, -ev.deltaY));
      }, { passive: false });
    }
    el.oncontextmenu = function (ev) { if (ev.target.closest && ev.target.closest('canvas.hg-ov')) ev.preventDefault(); }; // 右鍵拖曳平移，毋出選單
    if (!el.__hgKeys) { // 鍵盤：點一下地形取得焦點後，←→ 旋轉、↑↓ 俯仰、＋－ 縮放、Shift＋方向鍵平移、Home 還原
      el.__hgKeys = true;
      el.addEventListener('keydown', function (ev) {
        var cv = ev.target.closest && ev.target.closest('canvas.hg-ov');
        if (!cv || !v3 || ev.altKey || ev.ctrlKey || ev.metaKey) return;
        var k = ev.key, handled = true;
        if (ev.shiftKey && /^Arrow/.test(k)) v3.pan(k === 'ArrowLeft' ? 60 : k === 'ArrowRight' ? -60 : 0, k === 'ArrowUp' ? 60 : k === 'ArrowDown' ? -60 : 0);
        else if (k === 'ArrowLeft') v3.rotate(0.12, 0); else if (k === 'ArrowRight') v3.rotate(-0.12, 0);
        else if (k === 'ArrowUp') v3.rotate(0, 0.07); else if (k === 'ArrowDown') v3.rotate(0, -0.07);
        else if (k === '+' || k === '=') v3.zoom(1 / 1.15); else if (k === '-' || k === '_') v3.zoom(1.15);
        else if (k === 'Home') v3.reset(); else handled = false;
        if (handled) ev.preventDefault();
      });
    }
    if (!el.__hgWin) { // 保險：指標在面板外背放開、抑係被取消，也愛清掉拖曳狀態，毋會卡住後續个點選
      el.__hgWin = true;
      var winEnd = function (ev) { if (ptrs[ev.pointerId]) { delete ptrs[ev.pointerId]; if (Object.keys(ptrs).length < 2) pinch = null; if (!Object.keys(ptrs).length) drag = null; } };
      window.addEventListener('pointerup', winEnd);
      window.addEventListener('pointercancel', winEnd);
    }
    if (!el.__hgKey) { // Esc 取消種植
      el.__hgKey = true;
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && placing) { placing = null; msg = '取消矣'; draw(false); }
      });
    }
    draw(false);
    startCraftTimer();
  }

  // ---- 音檔播放計滴：任何 audio（主表、日日一詞；遊戲裡肚毋算）完整播完，每 AUDIO_PER_DROP 擺 1 滴 ----
  // 偵測（攔截 play、ended、提示音效摎遊戲視窗內毋算）已經搬去 js/guarden/learn-events.js，這裡訂閱 { type:'audio' }。
  function onAudioPlayed() {
    if (newerFlag || pending) return;
    sync(); // 先處理換日
    var before = GD.derive(G).earnedTotal;
    GD.addAudio(G, todayStr(), local.dev);
    var gained = Math.max(0, (sync(), GD.derive(G).earnedTotal - before));
    persist(true); // 計數有變，愛落地
    var cnt = document.querySelector('.hg-audio');
    if (cnt) cnt.textContent = state.audio;
    if (gained > 0) {
      if (dock.refresh) dock.refresh();
      if (window.guardenShell && typeof window.guardenShell.queueReward === 'function') window.guardenShell.queueReward('💧 水滴', gained);
      else if (typeof window.showGardenDropHint === 'function') window.showGardenDropHint(gained);
    }
  }
  // 按腔記學習次數（名產碎片用）：音檔播完、答題事件帶腔碼，各腔記 1 擺；毋影響水滴入帳
  function noteLearnDialects(ev) {
    if (newerFlag || pending || !ev || !Array.isArray(ev.dialects) || !ev.dialects.length) return;
    var day = todayStr(), any = false;
    ev.dialects.forEach(function (c) { if (GD.noteLearn(G, day, c, local.dev)) any = true; });
    if (any) persist(true);
  }
  var lastGained = 0; // 最近一次 stats 事件新增个滴數（供相容入口 onStatsChanged 回傳）
  LE.subscribe(function (ev) {
    if (ev.type === 'audio') { noteLearnDialects(ev); onAudioPlayed(); }
    else if (ev.type === 'answer') noteLearnDialects(ev);
    else if (ev.type === 'stats') {
      var gained = sync();
      if (gained > 0) {
        if (dock.refresh) dock.refresh();
        if (window.guardenShell && typeof window.guardenShell.queueReward === 'function') window.guardenShell.queueReward('💧 水滴', gained);
      }
      lastGained = gained;
    }
  });

  window.hakfaGarden = {
    mount: mount,
    sync: sync,
    // 使用者名仔改了、抑係共步下來新名仔，重畫標題
    refresh: function () { if (dock.refresh) dock.refresh(); },
    dev: dev, // 開發者面板用，亦可在 Console 直接呼叫（例：hakfaGarden.dev.addBank(3)）
    pour: pour,
    syncSettled: releaseUnlockHold, // cloud-sync.js：第一次同步結束（成功、失敗、離線都算）後呼叫，才判斷解鎖
    harvest: harvest,
    cutBig: cutBigAt,
    craft: craftIt,
    placeItem: placeItem,
    unplaceItem: unplaceItem,
    buySeed: buySeed,
    plant: plant,
    canPlaceAt: canPlaceAt,
    getState: function () { return JSON.parse(JSON.stringify(state)); },
    recompute: function () { rebuild(); if (dock.refresh) dock.refresh(); }, // 合成紀錄（guarden 欄位）有變，重算倉庫
    getLedger: function () { return JSON.parse(JSON.stringify(G)); }, // 原始帳本（除錯、測試用）
    getDevice: function () { return local.dev; },
    __treeSvg: function (stage, lod, kind, big, month) { return treeSvg(stage, lod, kind, big, month); }, // 測試、截圖用：樹个 SVG 內容
    __itemSvg: function (k) { return itemIconHtml(k); }, // 測試、截圖用：物品圖示 SVG／emoji
    __decoSvg: function (k, lod) { return decoSvg(k, lod); }, // 測試、截圖用：裝飾个 SVG 內容
    __cam: function () { return saved3 ? JSON.parse(JSON.stringify(saved3)) : null; }, // 測試、除錯用
    __view: function () { return allViews.length ? allViews[allViews.length - 1] : null; },
    exportForSync: exportForSync, // cloud-sync.js 匯出用
    mergeIncoming: mergeIncoming, // cloud-sync.js 合併用
    // 有愛同意个版本升級：使用者按同意後呼叫（升級前自動備份原始資料）
    approveMigration: function () { loadLedger(true); rebuild(); if (dock.refresh) dock.refresh(); },
    // 相容入口（game-ui.js 答題後呼叫）：先通知學習事件層，再由它通知訂閱者；有新增就回傳滴數，供畫面提示
    onStatsChanged: function () {
      lastGained = 0;
      LE.notifyStatsChanged();
      return lastGained;
    }
  };

  // ---- 浮動鈕摎面板：由 Guarden 外殼（js/guarden/shell.js）管；庭院登記做一個玩法，外殼負責鈕、面板摎分頁 ----
  // 按鈕疊在「日日一詞」鈕上背；寬螢幕係右側面板，窄螢幕係底部抽屜。主站任何頁面都做得開，答題時繼續開著，看水滴累積。
  var EXPAND_PLOTS = 12; // 種到這麼濟塊地，面板就占到視窗寬度个 80%（暫定）
  var dock = {
    // 庭院資料有變：通知外殼更新鈕摎面板（無外殼个獨立頁就免）
    refresh: function () { if (window.guardenShell) window.guardenShell.refresh('garden'); }
  };

  // 離開庭院分頁（外殼切分頁、關面板）：停掉 3D 渲染器排隊中个動畫摎尺寸監聽
  function unmount() {
    if (craftTimer) { clearInterval(craftTimer); craftTimer = 0; }
    allViews.forEach(function (v) { try { if (v.destroy) v.destroy(); } catch (e) { /* 無 */ } });
    allViews = [];
    if (ro3Live) { try { ro3Live.disconnect(); } catch (e) { /* 無 */ } ro3Live = null; }
  }

  // 庭院登記成 Guarden 个一個玩法（id＝同步欄位名 garden）；hakfaGarden 保留當相容入口
  if (window.guardenGames) {
    window.guardenGames.register({
      id: 'garden',
      label: '庭院',
      icon: '💧',
      mount: mount,
      unmount: unmount,
      exportForSync: exportForSync,
      mergeIncoming: mergeIncoming,
      syncSettled: releaseUnlockHold,
      prepare: function () { injectStyle(); sync(); },
      badge: function () {
        return { n: state.bank, title: '庭院：水缸有 ' + state.bank + ' 滴水' + (state.owe > 0 ? '（欠 ' + state.owe + ' 滴，新入帳先填）' : ''), label: gardenTitle() };
      },
      // 庭院愈種愈大：面板寬度由 340px 慢慢長到視窗 80%（驚喜感）
      panelWidth: function (vw) {
        var t = Math.max(0, Math.min(1, (state.plots.length - 1) / (EXPAND_PLOTS - 1)));
        var max = Math.max(340, Math.floor(vw * 0.8));
        return 340 + t * (max - 340);
      }
    });
  }
})();
