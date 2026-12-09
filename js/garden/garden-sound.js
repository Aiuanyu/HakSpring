// 客源翠庭院：音效（Web Audio 即時合成，毋用任何音檔）
//
// 為啥毋用現成音檔：免授權問題（公開專案、免署名）、免下載（零檔案大小）、離線也有聲，
// 而且合成个音效淨有幾 KB 程式。往後若愛換成真實錄音，可揣 CC0 音效庫（例如 Kenney 个 CC0 音效包、
// Freesound 篩選 CC0 授權、OpenGameArt 擇 CC0），逐個檢查授權正放進專案。
//
// 音效：
//   dig    挖土：兩下鏟土（沙沙聲加悶響），最後輕輕拍實
//   drop   水滴：「咚」一聲加濺開个水聲（動畫个落下約 0.5 秒，用 delay 對時間）
//   chime  長大：三四個音往上个小鈴聲
//   harvest 收成：摘下去个沙沙聲，加兩個輕快往上个音
//   pop    大粒切開：短短一聲「啵」（音高由高滑到低，加一點氣聲）
// 只在使用者按鈕、點擊之後正發聲（瀏覽器規定），毋會自家亂響。聲音走 Web Audio，毋會被「播完音檔換水滴」誤算。
(function (root, factory) {
  var api = factory(root);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.hakfaGardenSound = api;
})(typeof window !== 'undefined' ? window : this, function (root) {
  'use strict';

  var KEY = 'hakfaGardenSound'; // 'off'＝靜音
  var ctx = null, master = null, noiseBuf = null, muted = null;

  function readMuted() {
    try { return root.localStorage && root.localStorage.getItem(KEY) === 'off'; } catch (e) { return false; }
  }
  function isMuted() { if (muted === null) muted = readMuted(); return muted; }
  function setMuted(m) {
    muted = !!m;
    try { if (root.localStorage) root.localStorage.setItem(KEY, muted ? 'off' : 'on'); } catch (e) { /* 無法存就算 */ }
    if (muted && ctx && ctx.state === 'running' && ctx.suspend) { try { ctx.suspend(); } catch (e) { /* 無 */ } }
  }
  function supported() { return !!(root.AudioContext || root.webkitAudioContext); }

  function ensure() {
    if (isMuted()) return null;
    if (!ctx) {
      var AC = root.AudioContext || root.webkitAudioContext;
      if (!AC) return null;
      try { ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.55; master.connect(ctx.destination); } catch (e) { ctx = null; return null; }
    }
    if (ctx.state === 'suspended' && ctx.resume) { try { ctx.resume(); } catch (e) { /* 無 */ } }
    return ctx;
  }
  function noise(c) { // 白噪音（快取）
    if (noiseBuf) return noiseBuf;
    var len = Math.floor(c.sampleRate * 0.5), b = c.createBuffer(1, len, c.sampleRate), d = b.getChannelData(0), seed = 12345;
    for (var i = 0; i < len; i++) { seed = (seed * 1664525 + 1013904223) >>> 0; d[i] = seed / 2147483648 - 1; }
    noiseBuf = b;
    return b;
  }
  // 小工具：一個會衰減个包絡，連到 master
  function env(c, t, attack, hold, decay, peak) {
    var g = c.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + attack);
    g.gain.setValueAtTime(Math.max(0.0002, peak), t + attack + hold);
    g.gain.exponentialRampToValueAtTime(0.0001, t + attack + hold + decay);
    g.connect(master);
    return g;
  }
  function noiseBurst(c, t, dur, type, f0, f1, q, peak) { // 濾過个噪音一下（沙沙、濺水）
    var src = c.createBufferSource(); src.buffer = noise(c);
    var f = c.createBiquadFilter(); f.type = type; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    var g = env(c, t, 0.012, dur * 0.25, dur * 0.75, peak);
    src.connect(f); f.connect(g);
    src.start(t, 0, dur + 0.05); src.stop(t + dur + 0.08);
  }
  function tone(c, t, f0, f1, dur, peak, type) { // 一個音，音高由 f0 滑到 f1
    var o = c.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    var g = env(c, t, 0.008, dur * 0.2, dur * 0.8, peak);
    o.connect(g); o.start(t); o.stop(t + dur + 0.05);
  }

  var SOUNDS = {
    dig: function (c, t) {
      noiseBurst(c, t, 0.16, 'bandpass', 1100, 420, 1.1, 0.5);       // 鏟下去：沙沙
      tone(c, t + 0.02, 120, 55, 0.12, 0.45, 'sine');               // 悶響
      noiseBurst(c, t + 0.19, 0.15, 'bandpass', 900, 380, 1.1, 0.42); // 第二鏟
      tone(c, t + 0.21, 105, 50, 0.12, 0.4, 'sine');
      noiseBurst(c, t + 0.4, 0.09, 'lowpass', 420, 160, 0.7, 0.34);   // 輕輕拍實
      tone(c, t + 0.41, 80, 45, 0.1, 0.3, 'sine');
    },
    drop: function (c, t) {
      tone(c, t, 620, 1350, 0.1, 0.5, 'sine');                      // 咚（音高往上彈）
      tone(c, t + 0.115, 480, 1050, 0.09, 0.22, 'sine');            // 回音
      noiseBurst(c, t + 0.005, 0.14, 'highpass', 3200, 1800, 0.8, 0.14); // 濺開
    },
    harvest: function (c, t) {
      noiseBurst(c, t, 0.13, 'bandpass', 2400, 900, 1.2, 0.26);   // 摘下來：沙沙
      tone(c, t + 0.05, 392, 587, 0.13, 0.36, 'triangle');        // 兩個輕快往上个音
      tone(c, t + 0.15, 659, 880, 0.18, 0.32, 'triangle');
    },
    pop: function (c, t) {
      tone(c, t, 900, 240, 0.09, 0.5, 'sine');                      // 啵
      noiseBurst(c, t, 0.05, 'bandpass', 1800, 900, 1.0, 0.16);    // 一點氣聲
    },
    chime: function (c, t) {
      [523.25, 659.25, 783.99, 1046.5].forEach(function (f, i) {
        var o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
        var g = env(c, t + i * 0.09, 0.01, 0.05, 0.4, 0.3);
        o.connect(g); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 0.55);
      });
    }
  };

  // 播放音效。delay＝幾秒後（對動畫个時間）。回傳有無真正排入（靜音、不支援、未知音效回 false）
  function play(name, delay) {
    var fn = SOUNDS[name];
    if (!fn) return false;
    var c = ensure();
    if (!c) return false;
    try { fn(c, c.currentTime + (delay || 0) + 0.01); return true; } catch (e) { return false; }
  }

  return { play: play, isMuted: isMuted, setMuted: setMuted, supported: supported, names: Object.keys(SOUNDS), _reset: function () { ctx = null; master = null; noiseBuf = null; muted = null; } };
});
