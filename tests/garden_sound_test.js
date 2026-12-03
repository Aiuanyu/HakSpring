// tests/garden_sound_test.js
// 庭院音效（js/garden/garden-sound.js，Web Audio 合成）：用假个 AudioContext 驗證排程、靜音、不支援、未知音效
const assert = require('assert');

function makeEnv(withAudio) {
  const store = new Map();
  const log = { contexts: 0, oscillators: 0, sources: 0, gains: 0, filters: 0, resumed: 0, suspended: 0, started: [], maxStop: 0 };
  class Param { constructor() { this.v = 0; } setValueAtTime(v) { this.v = v; return this; } exponentialRampToValueAtTime(v) { assert.ok(v > 0, '指數斜坡終點愛大於 0'); this.v = v; return this; } set value(v) { this.v = v; } get value() { return this.v; } }
  class Node { connect(n) { return n; } }
  class FakeAC {
    constructor() { log.contexts++; this.currentTime = 1; this.sampleRate = 8000; this.state = 'suspended'; this.destination = new Node(); }
    resume() { this.state = 'running'; log.resumed++; }
    suspend() { this.state = 'suspended'; log.suspended++; }
    createGain() { log.gains++; const n = new Node(); n.gain = new Param(); return n; }
    createBuffer(ch, len) { return { getChannelData: () => new Float32Array(len) }; }
    createBufferSource() { log.sources++; const n = new Node(); n.start = (t) => log.started.push(t); n.stop = (t) => { log.maxStop = Math.max(log.maxStop, t); }; return n; }
    createBiquadFilter() { log.filters++; const n = new Node(); n.frequency = new Param(); n.Q = new Param(); return n; }
    createOscillator() { log.oscillators++; const n = new Node(); n.frequency = new Param(); n.start = (t) => log.started.push(t); n.stop = (t) => { log.maxStop = Math.max(log.maxStop, t); }; return n; }
  }
  const win = { localStorage: { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)) } };
  if (withAudio) win.AudioContext = FakeAC;
  global.window = win;
  delete require.cache[require.resolve('../js/garden/garden-sound.js')];
  return { snd: require('../js/garden/garden-sound.js'), log, store };
}

// 1. 各種音效都做得播，節點有排程、延遲有生效、所有數值合法
{
  const { snd, log } = makeEnv(true);
  assert.deepStrictEqual(snd.names.sort(), ['chime', 'dig', 'drop', 'harvest', 'pop']);
  assert.strictEqual(snd.supported(), true);
  assert.strictEqual(snd.isMuted(), false);
  for (const n of snd.names) assert.strictEqual(snd.play(n), true, n);
  assert.strictEqual(log.contexts, 1, '共用一個 AudioContext');
  assert.ok(log.oscillators >= 8 && log.sources >= 3, '有音調摎噪音');
  assert.strictEqual(log.resumed >= 1, true, '瀏覽器擋住時嘗試 resume');
  log.maxStop = 0; snd.play('drop'); const noDelay = log.maxStop;
  log.maxStop = 0; snd.play('drop', 0.5);
  assert.ok(Math.abs(log.maxStop - noDelay - 0.5) < 1e-9, '延遲 0.5 秒有生效（對動畫落下个時間）');
  console.log('  ✅ 挖土、水滴、長大小鈴都做得播，延遲生效 PASS');
}
// 2. 靜音：毋建立 context、毋發聲；設定記得住；取消靜音又做得播
{
  const { snd, log, store } = makeEnv(true);
  snd.setMuted(true);
  assert.strictEqual(store.get('hakfaGardenSound'), 'off');
  assert.strictEqual(snd.play('dig'), false);
  assert.strictEqual(log.contexts, 0, '靜音就毋會建立 AudioContext');
  const again = makeEnv(true); again.store.set('hakfaGardenSound', 'off');
  assert.strictEqual(again.snd.isMuted(), true, '重新載入還記得靜音');
  snd.setMuted(false);
  assert.strictEqual(snd.play('dig'), true);
  console.log('  ✅ 靜音（毋建立 context、記得住、可取消）PASS');
}
// 3. 不支援 Web Audio：安靜略過，毋丟錯
{
  const { snd } = makeEnv(false);
  assert.strictEqual(snd.supported(), false);
  assert.strictEqual(snd.play('dig'), false);
  assert.strictEqual(snd.play('毋存在'), false, '未知音效');
  console.log('  ✅ 毋支援／未知音效安靜略過 PASS');
}
// 4. 接線：garden.js 按鈕摎事件有接音效；毋使用 HTMLMediaElement（毋會被播完音檔換水滴誤算）
{
  const fs = require('fs'), path = require('path');
  const g = fs.readFileSync(path.join(__dirname, '../js/garden/garden.js'), 'utf8'), snd = fs.readFileSync(path.join(__dirname, '../js/garden/garden-sound.js'), 'utf8');
  assert.ok(/snd\('drop', 0\.5\)/.test(g) && /snd\('chime'/.test(g), '淋水接水滴聲、長大接小鈴');
  assert.strictEqual((g.match(/snd\('dig'\)/g) || []).length, 4, '3D 摎簡易平面種下去、放裝飾都有挖土聲（各兩處）');
  assert.ok(/snd\('pop', 0\.3\)/.test(g) && /snd\('harvest'\); snd\('pop'/.test(g), '切開大粒：收成音加一聲啵');
  assert.ok(/data-hg="sound-toggle"/.test(g), '有音效開關鈕');
  assert.ok(!/new Audio\(|createElement\('audio'\)|HTMLMediaElement/.test(snd), '音效毋用 <audio>，毋會被誤算');
  console.log('  ✅ 接線（挖土、水滴、小鈴、開關鈕；毋用 audio 元素）PASS');
}
console.log('✅ garden_sound_test 全部通過');
