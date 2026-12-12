// Nation 回合戰棋原型（feat/nation-chess-poc）：音效。
// 全部用 Web Audio 現場合成，不另外載音檔（手機省流量、也免授權問題）。
// 手機瀏覽器規定要先有一次點擊才可以出聲，所以第一次點畫面時才開 AudioContext。
// iPhone 開靜音模式時 Web Audio 也會沒聲音，這是系統行為。
(function (root) {
  'use strict';
  var ctx = null, master = null, muted = false, noiseBuf = null;

  function ensure() {
    if (muted) return null;
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return null;
    if (!ctx) {
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
      // 白噪音：打擊、腳步、風聲都靠它
      noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // 一個音：freq 可以滑到 slideTo；包絡線＝快速起音、指數收尾
  function tone(t0, freq, dur, opt) {
    opt = opt || {};
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = opt.type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (opt.slideTo) o.frequency.exponentialRampToValueAtTime(opt.slideTo, t0 + dur);
    var vol = opt.gain === undefined ? 0.3 : opt.gain;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (opt.attack || 0.005));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  }
  // 一陣噪音，經過濾波器（lowpass／bandpass／highpass）
  function noise(t0, dur, opt) {
    opt = opt || {};
    var s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = noiseBuf;
    f.type = opt.filter || 'bandpass';
    f.frequency.setValueAtTime(opt.freq || 1000, t0);
    if (opt.sweepTo) f.frequency.exponentialRampToValueAtTime(opt.sweepTo, t0 + dur);
    f.Q.value = opt.q || 1;
    var vol = opt.gain === undefined ? 0.3 : opt.gain;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + (opt.attack || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t0, Math.random() * 0.5); s.stop(t0 + dur + 0.02);
  }

  var SOUNDS = {
    select: function (t) { tone(t, 660, 0.08, { type: 'triangle', gain: 0.18 }); tone(t + 0.04, 990, 0.08, { type: 'triangle', gain: 0.12 }); },
    deselect: function (t) { tone(t, 520, 0.07, { type: 'triangle', gain: 0.12, slideTo: 380 }); },
    // 腳步：木頭棋子敲桌面
    step: function (t) { noise(t, 0.05, { freq: 900, q: 3, gain: 0.25 }); tone(t, 190, 0.06, { gain: 0.18, slideTo: 120 }); },
    // 馬蹄：兩下
    hoof: function (t) {
      noise(t, 0.04, { freq: 1300, q: 4, gain: 0.25 }); tone(t, 240, 0.05, { gain: 0.15, slideTo: 150 });
      noise(t + 0.07, 0.04, { freq: 1100, q: 4, gain: 0.2 }); tone(t + 0.07, 220, 0.05, { gain: 0.12, slideTo: 140 });
    },
    // 弓弦＋箭破風
    bow: function (t) {
      tone(t, 320, 0.12, { type: 'square', gain: 0.08, slideTo: 140 });
      noise(t + 0.02, 0.28, { filter: 'highpass', freq: 2500, sweepTo: 6000, gain: 0.12, attack: 0.05 });
    },
    // 揮砍破風（近戰出手）
    swing: function (t) { noise(t, 0.16, { freq: 600, sweepTo: 2600, q: 1.5, gain: 0.22, attack: 0.04 }); },
    // 兵器碰撞：幾個不協和的金屬泛音
    clang: function (t) {
      [523, 1247, 1873, 2711].forEach(function (f, i) { tone(t, f, 0.35 - i * 0.05, { gain: 0.09, type: i ? 'sine' : 'triangle' }); });
      noise(t, 0.08, { freq: 3000, q: 1, gain: 0.2 });
    },
    // 箭射中：短促悶響
    thunk: function (t) { tone(t, 150, 0.12, { gain: 0.3, slideTo: 70 }); noise(t, 0.06, { freq: 1500, q: 2, gain: 0.2 }); },
    // 倒下
    fall: function (t) { tone(t, 380, 0.45, { type: 'triangle', gain: 0.18, slideTo: 70 }); noise(t + 0.15, 0.3, { filter: 'lowpass', freq: 500, gain: 0.25 }); },
    // 貝殼：清脆兩聲
    shell: function (t) { tone(t, 1319, 0.18, { gain: 0.16 }); tone(t + 0.08, 1760, 0.3, { gain: 0.16 }); },
    // 再動一次：往上的閃亮琶音
    extra: function (t) { [880, 1109, 1319, 1760].forEach(function (f, i) { tone(t + i * 0.06, f, 0.22, { type: 'triangle', gain: 0.12 }); }); },
    buy: function (t) { SOUNDS.shell(t); tone(t + 0.2, 1047, 0.35, { type: 'triangle', gain: 0.12 }); },
    // 結束回合：戰鼓兩下
    drum: function (t) {
      [0, 0.22].forEach(function (d) { tone(t + d, 95, 0.35, { gain: 0.45, slideTo: 50 }); noise(t + d, 0.1, { filter: 'lowpass', freq: 300, gain: 0.3 }); });
    },
    // 有兵衝進寨：警鐘
    alarm: function (t) { [0, 0.18, 0.36].forEach(function (d, i) { tone(t + d, i % 2 ? 587 : 784, 0.16, { type: 'square', gain: 0.07 }); }); },
    win: function (t) {
      [523, 659, 784, 1047].forEach(function (f, i) { tone(t + i * 0.13, f, 0.3, { type: 'triangle', gain: 0.16 }); tone(t + i * 0.13, f / 2, 0.3, { type: 'square', gain: 0.03 }); });
      tone(t + 0.52, 1047, 0.8, { type: 'triangle', gain: 0.16 }); tone(t + 0.52, 1319, 0.8, { type: 'sine', gain: 0.1 });
    },
    lose: function (t) { [392, 349, 311, 262].forEach(function (f, i) { tone(t + i * 0.2, f, 0.35, { type: 'triangle', gain: 0.14 }); }); },
  };

  function play(name, delayMs) {
    if (!SOUNDS[name] || !ensure()) return;
    try { SOUNDS[name](ctx.currentTime + 0.01 + (delayMs || 0) / 1000); } catch (e) { /* 舊瀏覽器少某個功能就算了 */ }
  }

  // 第一次點擊／觸控時先把 AudioContext 叫起來（iOS Safari 需要）
  if (root.addEventListener) {
    var unlock = function () { ensure(); root.removeEventListener('pointerdown', unlock); root.removeEventListener('touchstart', unlock); };
    root.addEventListener('pointerdown', unlock);
    root.addEventListener('touchstart', unlock);
  }

  root.nationChessSfx = {
    play: play,
    setMuted: function (m) { muted = !!m; if (master) master.gain.value = muted ? 0 : 0.5; },
    isMuted: function () { return muted; },
  };
})(typeof window !== 'undefined' ? window : this);
