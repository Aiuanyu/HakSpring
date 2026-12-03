// Guarden 玩法登記：各玩法（庭院 garden、將來个政略線 nation…）自家登記，外殼摎雲端同步就免寫死玩法名。
//
// 名稱關係：Guarden＝產品名；garden（庭院）係其中一個玩法；`hakfaGarden*` 係歷史鍵名，毋改名。
//
// 玩法接口 game：
//   id               同步欄位名（也係分頁鍵），例：'garden'、'nation'
//   label            分頁標題
//   hidden           （選配）true＝隱藏玩法：淨參與同步（匯出、合併），外殼毋出分頁、毋掛按鈕（例：共用合成紀錄 guarden）
//   mount(el)        畫到 el（可重複呼叫＝重畫）
//   unmount()        離開這個分頁：停動畫、放掉監聽
//   exportForSync()  回傳要放入同步資料包个物件；回 null＝這擺毋推（模組較舊、資料來自較新版本…）
//   mergeIncoming(d) 合併雲端資料，回傳 { pushNeeded }（可另帶 skipped）；愛冪等
//   syncSettled()    （選配）第一次同步結束後（成功、失敗、離線都算）
//   badge()          （選配）回傳 { n, title, label }：浮動鈕上个數字、提示摎無障礙名稱
//   prepare()        （選配）外殼初始化時呼叫（例：先插入樣式）
//   panelWidth(vw)   （選配）面板寬度（px）；無就用外殼預設
// 每個玩法个呼叫都各自 try／catch：一個玩法出錯，毋影響其他玩法，也毋影響主站同步。
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.guardenGames) return;

  var games = [];

  function warn(msg, e) { try { console.warn('[guarden] ' + msg, e); } catch (e2) { /* 無 */ } }
  function notify() {
    try { window.dispatchEvent(new CustomEvent('guarden-games-change')); } catch (e) { /* 舊瀏覽器就算 */ }
  }

  function register(game) {
    if (!game || typeof game.id !== 'string' || !game.id) throw new Error('guardenGames.register：愛有 id');
    var i = games.findIndex(function (g) { return g.id === game.id; });
    if (i >= 0) games[i] = game; else games.push(game); // 同 id 重複登記就取代，位置毋變
    notify();
    return game;
  }

  function list() { return games.slice(); }
  function get(id) { return games.filter(function (g) { return g.id === id; })[0] || null; }

  // ---- 雲端同步（cloud-sync.js 呼叫）：逐個玩法處理，各自 try／catch ----
  function fields() { return games.map(function (g) { return g.id; }); }

  // 第一次同步結束
  function syncSettled() {
    list().forEach(function (g) {
      try { if (typeof g.syncSettled === 'function') g.syncSettled(); } catch (e) { warn(g.id + ' syncSettled 失敗，已略過', e); }
    });
  }

  // 匯出：回傳 { <id>: 資料 }；玩法回 null（毋推）或出錯就無該欄位，伺服器會保留雲端原本个
  function exportAll() {
    var out = {};
    list().forEach(function (g) {
      try {
        if (typeof g.exportForSync !== 'function') return;
        var d = g.exportForSync();
        if (d) out[g.id] = d;
      } catch (e) { warn(g.id + ' 匯出失敗，已略過', e); }
    });
    return out;
  }

  // 合併雲端資料包 data：有該欄位就合併；雲端還無就看本機有無資料愛推上去。回傳 { pushNeeded }
  function mergeAll(data) {
    var pushNeeded = false;
    data = data || {};
    list().forEach(function (g) {
      try {
        if (data[g.id]) {
          if (typeof g.mergeIncoming === 'function') {
            var r = g.mergeIncoming(data[g.id]);
            if (r && r.pushNeeded === true) pushNeeded = true;
          }
        } else if (typeof g.exportForSync === 'function') {
          if (g.exportForSync() !== null) pushNeeded = true;
        }
      } catch (e) { warn(g.id + ' 合併失敗，已略過', e); }
    });
    return { pushNeeded: pushNeeded };
  }

  window.guardenGames = { register: register, list: list, get: get, fields: fields, syncSettled: syncSettled, exportAll: exportAll, mergeAll: mergeAll };
})();
