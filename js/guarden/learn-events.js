// Guarden 學習事件層：只回答「發生了哪些學習行為」，毋捱水滴、毋捱貝殼，換算愛各玩法自家做。
//
// 名稱關係（免誤會）：
//   - Guarden＝產品名（Guard＋Garden），一個共用學習核心加兩條（以上）玩法。
//   - garden＝庭院，係 Guarden 个其中一個玩法，程式在 js/garden/。
//   - `hakfaGarden*`（localStorage 鍵、window.hakfaGarden、同步欄位 `garden`）係歷史鍵名，**毋改名**，改了會斷存檔摎同步。
//   - 新个共用層一律用 guarden 命名（本檔：`window.guardenLearnEvents`）。
//
// 事件：
//   { type: 'stats', day }  答題統計有變（由 game-ui.js 經 hakfaGarden.onStatsChanged() 通知）
//   { type: 'audio', day }  完整播完 1 支音檔（主表、日日一詞算；遊戲視窗內、提示音效毋算）
// 讀取：counts(day) → { review, fresh }，讀 hakkaDailyStats[day] 个第 2、3 格（到期復習、新詞）。
// 訂閱：subscribe(fn) → 取消訂閱函式；訂閱者丟錯誤毋影響其他訂閱者摎音檔播放。
//
// 原則：行為不變、資料格式不變——庭院帳本（v3）毋使升級。音檔擺數仍記在各玩法自家个帳本。
(function () {
  'use strict';
  if (typeof window === 'undefined' || window.guardenLearnEvents) return;

  var subscribers = [];

  function dayStr(d) {
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function today() { return dayStr(new Date()); }

  function emit(ev) {
    // 複製一份再跑：訂閱者在回呼裡取消訂閱毋會影響這輪
    var list = subscribers.slice();
    for (var i = 0; i < list.length; i++) {
      try { list[i](ev); } catch (e) { try { console.warn('[guarden] 訂閱者出錯', e); } catch (e2) { /* 無 */ } }
    }
  }

  function subscribe(fn) {
    if (typeof fn !== 'function') return function () {};
    subscribers.push(fn);
    return function () {
      var i = subscribers.indexOf(fn);
      if (i >= 0) subscribers.splice(i, 1);
    };
  }

  // 某日个到期復習、新詞題數（唯讀 hakkaDailyStats）
  function counts(day) {
    try {
      var all = JSON.parse(localStorage.getItem('hakkaDailyStats') || '{}');
      var a = all[day] || [];
      return { review: a[2] | 0, fresh: a[3] | 0 };
    } catch (e) { return { review: 0, fresh: 0 }; }
  }

  // 答題統計有變：通知訂閱者（原本 game-ui.js 呼叫 hakfaGarden.onStatsChanged()，現在由那頭轉來）
  function notifyStatsChanged() { emit({ type: 'stats', day: today() }); }

  // ---- 完整播完音檔偵測 ----
  var AUDIO_IGNORE_RE = /(^|\/)(endOfPlay|empty_category)\.mp3(\?|$)|(^|\/)audio\/transition\/[^/?]+\.mp3(\?|$)/; // 提示音效與過渡音訊毋算
  // 遊戲視窗開等時，播个音檔毋算（愛答題正有意義，毋係淨按音檔刷擺數）
  function inGame() {
    var gm = document.getElementById('gameModal');
    return !!gm && window.getComputedStyle(gm).display !== 'none';
  }

  // 包一層 HTMLMediaElement.prototype.play：淨有「完整播完」（ended 事件）正算 1 擺。
  // 播一半就停、切走毋算；同一支音檔重複 play() 淨掛一個 ended 監聽，毋會一擺算兩擺。不設刷次數上限。
  function patchAudioPlay() {
    if (typeof HTMLMediaElement === 'undefined') return;
    var proto = HTMLMediaElement.prototype;
    // 舊旗標 __hakfaGardenPatched 係庭院自家攔截个時節留下來个，有就毋再包，避免重複計
    if (proto.__guardenPatched || proto.__hakfaGardenPatched) return;
    var orig = proto.play;
    proto.play = function () {
      var src = this.currentSrc || this.src || '';
      // 每擺 play 都重判：提示音效、過渡音訊、遊戲視窗裡肚个音檔毋算
      this.__guCountable =
        !AUDIO_IGNORE_RE.test(src) &&
        !(this.dataset && this.dataset.guardenIgnore === 'true') &&
        !inGame();
      if (!this.__guPending) {
        this.__guPending = true;
        var el = this;
        el.addEventListener('ended', function () {
          el.__guPending = false;
          if (!el.__guCountable) return;
          try { emit({ type: 'audio', day: today() }); } catch (e) { /* 計數失敗毋影響播放 */ }
        }, { once: true });
      }
      return orig.apply(this, arguments);
    };
    proto.__guardenPatched = true;
  }
  patchAudioPlay();

  window.guardenLearnEvents = {
    counts: counts,
    subscribe: subscribe,
    notifyStatsChanged: notifyStatsChanged,
    __emit: emit // 測試用
  };
})();
