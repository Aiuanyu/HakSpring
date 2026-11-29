#!/usr/bin/env node
// 庭院「真瀏覽器」驗證（Chrome DevTools Protocol，真个滑鼠／鍵盤／觸控事件）。毋放進 CI（愛本機有 Chrome），
// 係 headless 模擬事件測毋出來个互動問題（指標捕捉、拖曳卡住、觸控捲動…）个保險。用法見 README.md。
//
//   node tests/manual/garden/run.js <情境> [--scheme light|dark] [--hour 0-23] [--out 目錄]
//   情境：select | focus | gestures | pour | mobile | audio | shots | all
//
// 需要 Node 22（內建 WebSocket、fetch）。Chrome 路徑可用環境變數 CHROME 指定。
const { spawn } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const args = process.argv.slice(2);
const scenario = args.find((a) => !a.startsWith('--')) || 'all';
const opt = (name, dflt) => { const i = args.indexOf('--' + name); return i >= 0 && args[i + 1] ? args[i + 1] : dflt; };
const scheme = opt('scheme', 'light'), hour = opt('hour', ''), outDir = opt('out', fs.mkdtempSync(path.join(os.tmpdir(), 'garden-cdp-')));
fs.mkdirSync(outDir, { recursive: true });
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const FIXTURE = 'file://' + path.join(__dirname, 'fixture.html');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const r2 = (n) => Math.round(n * 100) / 100;
let PORT = 9400 + Math.floor(Math.random() * 400);

async function launch(extraArgs) {
  const proc = spawn(CHROME, ['--headless=new', '--disable-gpu', '--allow-file-access-from-files', `--remote-debugging-port=${PORT}`, ...(extraArgs || []), 'about:blank'], { stdio: 'ignore' });
  let targets;
  for (let i = 0; i < 40; i++) { try { targets = await (await fetch(`http://127.0.0.1:${PORT}/json`)).json(); if (targets.length) break; } catch (e) { /* 等 Chrome 起來 */ } await sleep(200); }
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let id = 0; const pending = new Map(), errors = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { pending.get(d.id)(d); pending.delete(d.id); }
    else if (d.method === 'Runtime.exceptionThrown') errors.push(JSON.stringify(d.params.exceptionDetails.exception && d.params.exceptionDetails.exception.description || d.params.exceptionDetails.text));
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true })).result.result.value;
  const c = {
    proc, send, ev, errors,
    close() { try { ws.close(); } catch (e) { /* 無 */ } proc.kill(); },
    async open(query, opts = {}) {
      await send('Runtime.enable'); await send('Page.enable');
      if (opts.scheme !== false) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }] });
      if (opts.mobile) { await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 740, deviceScaleFactor: 2, mobile: true }); }
      await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
      await send('Page.navigate', { url: FIXTURE + query });
      for (let i = 0; i < 40; i++) { if (await ev('!!window.__ready')) break; await sleep(150); }
      await sleep(900);
      if (hour) await ev(`window.__hakfaGardenNow=new Date(2026,10,28,${Number(hour)},0).getTime()`);
    },
    async shot(name) { const r = await send('Page.captureScreenshot', { format: 'png' }); const f = path.join(outDir, name + '.png'); fs.writeFileSync(f, Buffer.from(r.result.data, 'base64')); return f; },
    async mouse(type, x, y, extra) { await send('Input.dispatchMouseEvent', Object.assign({ type, x, y, button: 'left', clickCount: 1 }, extra || {})); },
    async click(x, y, wait) { await c.mouse('mouseMoved', x, y, { button: 'none', clickCount: 0 }); await c.mouse('mousePressed', x, y); await c.mouse('mouseReleased', x, y); await sleep(wait || 250); },
    async drag(x, y, dx, dy, o = {}) {
      const b = o.button === 'right' ? 2 : 1, button = o.button || 'left';
      await c.mouse('mouseMoved', x, y, { button: 'none', clickCount: 0 });
      await c.mouse('mousePressed', x, y, { button, buttons: b, modifiers: o.modifiers || 0 });
      for (let i = 1; i <= 10; i++) await c.mouse('mouseMoved', x + dx * i / 10, y + dy * i / 10, { button, buttons: b, modifiers: o.modifiers || 0 });
      await c.mouse('mouseReleased', x + dx, y + dy, { button, buttons: 0, modifiers: o.modifiers || 0 });
      await sleep(o.wait || 450);
    },
    async center(sel) { const v = await ev(`(function(){var e=document.querySelector('${sel}');if(!e)return null;var b=e.getBoundingClientRect();return JSON.stringify({x:b.left+b.width/2,y:b.top+b.height/2,w:b.width,h:b.height,l:b.left,t:b.top})})()`); return v && JSON.parse(v); },
    async cam() { return JSON.parse(await ev('JSON.stringify(hakfaGarden.__cam())')); },
    async state() { return JSON.parse(await ev('JSON.stringify(hakfaGarden.getState())')); },
    async centers() { return JSON.parse(await ev(`(function(){var v=hakfaGarden.__view(),s=hakfaGarden.getState();return JSON.stringify(s.plots.map(function(q,i){var c=v.screenOf(q);return c&&{i:i,id:q.id,x:c.x,y:c.y}}))})()`)); },
    async touch(type, pts) { await send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i + 1 })) }); },
  };
  return c;
}

function checker() {
  const res = { pass: true, checks: [], data: {} };
  res.expect = (cond, msg) => { res.checks.push((cond ? '✅ ' : '❌ ') + msg); if (!cond) res.pass = false; };
  return res;
}
const visible = (cv, p) => p && p.x > cv.l + 24 && p.x < cv.l + cv.w - 24 && p.y > cv.t + 24 && p.y < cv.t + cv.h - 24 && !(p.y > cv.t + cv.h - 56 && p.x > cv.l + cv.w - 330);

// ---------- 情境 ----------
const SCENARIOS = {
  // 點選每一棵可見个樹（含旋轉之後）、種植、按鈕、模式切換
  async select(c, R) {
    await c.open('?preset=default');
    const cv = await c.center('canvas.hg-ov'); R.expect(!!cv, '有類 3D 畫布');
    async function selectAll(tag) {
      const first = await c.centers(); let tried = 0, ok = 0;
      for (const f of first) {
        if (!visible(cv, f)) continue;
        await c.mouse('mouseMoved', 2, 2, { button: 'none', clickCount: 0 });
        const fresh = (await c.centers()).find((z) => z && z.id === f.id); // 聚焦會移動鏡頭，每次重算
        if (!visible(cv, fresh)) continue;
        tried++; await c.click(fresh.x, fresh.y, 750);
        const s = await c.state(); if (s.plots[s.sel].id === f.id) ok++;
      }
      R.data[tag] = { tried, ok }; R.expect(tried >= 3 && ok === tried, `${tag}：可見个樹全部點得著（${ok}/${tried}）`);
    }
    await selectAll('selectDefault');
    await c.click((await c.center('[data-hg=view-reset]')).x, (await c.center('[data-hg=view-reset]')).y);
    await c.drag(cv.l + cv.w * 0.5, cv.t + cv.h * 0.5, 220, 0);
    await selectAll('selectAfterRotate');
    // 種植
    await c.click((await c.center('[data-hg=view-reset]')).x, (await c.center('[data-hg=view-reset]')).y);
    const n0 = (await c.state()).plots.length;
    const pb = await c.center('[data-hg=plant]'); await c.click(pb.x, pb.y);
    R.expect(await c.ev('!!document.querySelector(".hg-yard.hg-placing")'), '進入種植模式');
    let planted = false;
    for (const [fx, fy] of [[0.3, 0.78], [0.55, 0.85], [0.7, 0.7], [0.2, 0.6], [0.45, 0.62], [0.35, 0.9]]) {
      if (!(await c.ev('!!document.querySelector(".hg-yard.hg-placing")'))) { const p2 = await c.center('[data-hg=plant]'); await c.click(p2.x, p2.y); }
      await c.click(cv.l + cv.w * fx, cv.t + cv.h * fy, 350);
      if ((await c.state()).plots.length > n0) { planted = true; break; }
    }
    R.expect(planted, '點空地種樹成功');
    // 按鈕與模式切換
    const c0 = await c.cam(); const rb = await c.center('[data-hg=rot-l]'); await c.click(rb.x, rb.y); R.expect(r2((await c.cam()).yaw) !== r2(c0.yaw), '旋轉鈕有效');
    const tg = await c.center('[data-hg=mode-toggle]'); await c.click(tg.x, tg.y);
    R.expect(await c.ev('!!document.querySelector("svg.hg-svg") && !document.querySelector("canvas.hg-ov")'), '切到簡易平面');
    const tg2 = await c.center('[data-hg=mode-toggle]'); await c.click(tg2.x, tg2.y, 500);
    R.expect(await c.ev('!!document.querySelector("canvas.hg-ov")'), '切回類 3D');
    R.expect(c.errors.length === 0, '無 JS 例外 ' + JSON.stringify(c.errors));
  },

  // 點選聚焦、保持較近距離、上一欉／下一欉
  async focus(c, R) {
    await c.open('?preset=default');
    const cv = await c.center('canvas.hg-ov'), mid = { x: cv.l + cv.w / 2, y: cv.t + cv.h / 2 };
    const vis = (await c.centers()).filter((p) => visible(cv, p)).sort((a, b) => Math.hypot(b.x - mid.x, b.y - mid.y) - Math.hypot(a.x - mid.x, a.y - mid.y));
    const far = vis[0], c0 = await c.cam();
    await c.click(far.x, far.y, 120); const cMid = await c.cam(); await sleep(900); const c1 = await c.cam();
    const after = (await c.centers()).find((p) => p.id === far.id);
    R.data.camera = { before: [c0.tx, c0.ty, c0.dist].map(Math.round), during: [cMid.tx, cMid.ty, cMid.dist].map(Math.round), after: [c1.tx, c1.ty, c1.dist].map(Math.round) };
    R.expect(Math.abs(cMid.dist - c0.dist) > 1 && Math.abs(cMid.dist - c1.dist) > 1, '聚焦有過程（柔和，毋係瞬間跳）');
    R.expect(c1.dist <= 471, '拉近到約 470');
    R.expect(Math.hypot(after.x - mid.x, after.y - mid.y) < Math.hypot(far.x - mid.x, far.y - mid.y) * 0.5, '樹移到畫面中心附近');
    const zi = await c.center('[data-hg=zoom-in]'); for (let i = 0; i < 4; i++) { await c.click(zi.x, zi.y, 80); }
    const cz = await c.cam(); const nb = await c.center('[data-hg=next]'); await c.click(nb.x, nb.y, 900);
    R.expect(Math.abs((await c.cam()).dist - cz.dist) < 1, '已經拉得更近就維持，毋會推遠');
    R.expect(c.errors.length === 0, '無 JS 例外');
  },

  // 右鍵／Shift 平移、雙擊、鍵盤、兩指觸控
  async gestures(c, R) {
    await c.open('?preset=default');
    const cv = await c.center('canvas.hg-ov'), ctr = { x: cv.l + cv.w * 0.5, y: cv.t + cv.h * 0.45 };
    let a = await c.cam(); await c.drag(ctr.x, ctr.y, 120, 0, { button: 'right' }); let b = await c.cam();
    R.expect(Math.hypot(b.tx - a.tx, b.ty - a.ty) > 20 && r2(b.yaw) === r2(a.yaw), '右鍵拖曳平移（角度毋變）');
    await c.drag(ctr.x, ctr.y, 0, 100, { modifiers: 8 }); const b2 = await c.cam();
    R.expect(Math.hypot(b2.tx - b.tx, b2.ty - b.ty) > 20 && r2(b2.yaw) === r2(b.yaw), 'Shift＋拖曳平移');
    const before = await c.cam();
    for (let i = 0; i < 2; i++) { await c.mouse('mouseMoved', ctr.x - 150, ctr.y + 60); await c.mouse('mousePressed', ctr.x - 150, ctr.y + 60, { clickCount: 1 + i }); await c.mouse('mouseReleased', ctr.x - 150, ctr.y + 60, { clickCount: 1 + i }); await sleep(90); }
    await sleep(700); const after = await c.cam(); R.expect(Math.hypot(after.tx - before.tx, after.ty - before.ty) > 20, '雙擊地面移動鏡頭');
    await c.ev('document.querySelector("canvas.hg-ov").focus()');
    const k0 = await c.cam();
    const key = async (k, mod) => { const vk = { ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, Home: 36 }[k] || k.charCodeAt(0); await c.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, modifiers: mod || 0, windowsVirtualKeyCode: vk }); await c.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k }); await sleep(120); };
    await key('ArrowLeft'); const k1 = await c.cam(); await key('ArrowUp'); const k2 = await c.cam(); await key('+'); const k3 = await c.cam(); await key('Home'); const k5 = await c.cam();
    R.expect(r2(k1.yaw - k0.yaw) === 0.12 && r2(k2.pitch - k1.pitch) === 0.07 && k3.dist < k2.dist && r2(k5.yaw) === 0.35 && Math.round(k5.dist) === 780, '鍵盤：←旋轉、↑俯仰、＋縮放、Home 還原');
    const t0 = await c.cam(), A = { x: ctr.x - 60, y: ctr.y }, B = { x: ctr.x + 60, y: ctr.y };
    await c.touch('touchStart', [A, B]);
    for (let i = 1; i <= 8; i++) { const ang = i * 0.08, rad = 60 + i * 6; await c.touch('touchMove', [{ x: ctr.x - Math.cos(ang) * rad, y: ctr.y - Math.sin(ang) * rad }, { x: ctr.x + Math.cos(ang) * rad, y: ctr.y + Math.sin(ang) * rad }]); await sleep(20); }
    await c.touch('touchEnd', []); await sleep(500); const t1 = await c.cam();
    R.expect(t1.dist < t0.dist && Math.abs(t1.yaw - t0.yaw) > 0.2, '兩指拉開加轉動：縮放＋旋轉');
    await c.touch('touchStart', [A, B]); for (let i = 1; i <= 8; i++) { await c.touch('touchMove', [{ x: A.x, y: A.y + i * 8 }, { x: B.x, y: B.y + i * 8 }]); await sleep(20); }
    await c.touch('touchEnd', []); await sleep(500); R.expect(Math.abs((await c.cam()).pitch - t1.pitch) > 0.1, '兩指一齊上下：俯仰');
    R.expect(c.errors.length === 0, '無 JS 例外');
  },

  // 淋水動畫與長大（preset=pour：選著 x4，差一滴開花）
  async pour(c, R) {
    await c.open('?preset=pour');
    const btn = await c.center('[data-hg=pour]'); R.expect(await c.ev('!document.querySelector("[data-hg=pour]").disabled'), '淋水鈕可按');
    await c.mouse('mouseMoved', btn.x, btn.y); await c.mouse('mousePressed', btn.x, btn.y); await c.mouse('mouseReleased', btn.x, btn.y);
    const frames = [];
    for (const [ms, name] of [[120, 'pour1'], [260, 'pour2'], [330, 'pour3'], [260, 'pour4']]) {
      await sleep(ms);
      frames.push(await c.ev('(function(){var o=document.querySelector("canvas.hg-ov"),x=o.getContext("2d"),d=x.getImageData(0,0,o.width,o.height).data,n=0;for(var i=3;i<d.length;i+=4)if(d[i]>20)n++;return n})()'));
      await c.shot(name);
    }
    R.data.overlayPixels = frames;
    R.expect(frames[0] > 100 && frames[1] > 100, '落下／濺開時疊層有畫（水滴、水波）');
    R.expect(await c.ev('document.querySelector(".hg-row small").textContent.indexOf("開花") >= 0'), '長大到「開花」');
    R.expect(await c.ev('document.querySelector("[data-hg=pour]").textContent') === '淋水', '按鈕寫「淋水」');
    R.expect(c.errors.length === 0, '無 JS 例外');
  },

  // 手機（390×740、觸控）：面板上下滑、關閉鈕釘住、橫向拖曳旋轉
  async mobile(c, R) {
    await c.open('?preset=default&dock=1', { mobile: true });
    const info = () => c.ev(`(function(){var p=document.getElementById('gardenDockPane'),b=p.querySelector('.hg-dock-body')||p,cl=p.querySelector('.hg-dock-close'),pr=p.getBoundingClientRect(),cr=cl.getBoundingClientRect(),cv=p.querySelector('canvas.hg-ov');return JSON.stringify({body:b.scrollTop,closeVisible:cr.top>=pr.top-1&&cr.bottom<=pr.bottom+1,ta:cv&&getComputedStyle(cv).touchAction})})()`);
    const cv = await c.center('canvas.hg-ov'); R.expect(!!cv, '窄螢幕有 3D 畫布');
    const cam0 = JSON.stringify(await c.cam());
    await c.send('Input.synthesizeScrollGesture', { x: cv.x, y: cv.y, xDistance: -140, gestureSourceType: 'touch', speed: 500 }); await sleep(500);
    R.expect(JSON.stringify(await c.cam()) !== cam0, '單指橫向拖曳：旋轉');
    await c.send('Input.synthesizeScrollGesture', { x: cv.x, y: cv.y, yDistance: -250, gestureSourceType: 'touch', speed: 600 }); await sleep(500);
    const i1 = JSON.parse(await info()); R.expect(i1.body > 100, '在地圖上上下滑：面板內容捲動（' + i1.body + '）'); R.expect(i1.closeVisible, '關閉鈕一直看得著'); R.expect(i1.ta === 'pan-y', 'touch-action: pan-y');
    R.expect(c.errors.length === 0, '無 JS 例外');
  },

  // 音檔換水滴（學習事件層 js/guarden/learn-events.js）：完整播完 10 擺主表音檔得 1 滴；遊戲視窗內播放不得
  async audio(c, R) {
    await c.open('?preset=audio');
    // 真个 <audio> 元素：play()（沒有來源會被拒絕，吞掉）後送 ended，模擬完整播完
    const playEnd = (n, src) => c.ev(`(function(){for(var i=0;i<${n};i++){var a=new Audio();a.src=${JSON.stringify(src)};a.play().catch(function(){});a.dispatchEvent(new Event('ended'))}return true})()`);
    // 預設存檔已花掉水滴，水缸會被壓到 0，所以看「今日入帳」（帳本 earned）而毋係水缸
    const st = async () => JSON.parse(await c.ev('JSON.stringify((function(){var s=hakfaGarden.getState();return {bank:s.credited,audio:s.audio}})())'));
    const s0 = await st();
    await playEnd(9, 'audio/main.mp3');
    const s9 = await st();
    R.expect(s9.audio === s0.audio + 9 && s9.bank === s0.bank, '播完 9 擺：擺數 +9、尚未滿 10 擺，入帳毋變（' + JSON.stringify(s9) + '）');
    await playEnd(1, 'audio/main.mp3');
    const s10 = await st();
    R.expect(s10.audio === s0.audio + 10 && s10.bank === s0.bank + 1, '第 10 擺：入帳 +1 滴（' + JSON.stringify(s10) + '）');
    await c.ev('document.getElementById("gameModal").style.display="block"');
    await playEnd(10, 'audio/main.mp3');
    const sg = await st();
    R.expect(sg.audio === s10.audio && sg.bank === s10.bank, '遊戲視窗內播完 10 擺：毋算（' + JSON.stringify(sg) + '）');
    await c.ev('document.getElementById("gameModal").style.display="none"');
    await playEnd(10, 'audio/endOfPlay.mp3');
    const sp = await st();
    R.expect(sp.audio === s10.audio && sp.bank === s10.bank, '提示音效 endOfPlay.mp3 毋算');
    R.expect(c.errors.length === 0, '無 JS 例外');
  },

  // 各時段、日夜截圖（供人眼看）
  async shots(c, R) {
    for (const h of (hour ? [hour] : ['8', '12', '17', '22'])) {
      await c.open('?preset=default'); await c.ev(`window.__hakfaGardenNow=new Date(2026,10,28,${Number(h)},0).getTime()`);
      await c.ev('(function(){var v=hakfaGarden.__view();Object.assign(v.cam,{yaw:0.35,pitch:0.45,dist:640});v.renderSync(false)})()'); await sleep(400);
      R.data['shot' + h] = await c.shot(`${scheme}-${h}h`);
    }
    R.expect(true, '截圖已存到 ' + outDir);
  },
};

(async () => {
  const names = scenario === 'all' ? ['select', 'focus', 'gestures', 'pour', 'mobile', 'audio'] : [scenario];
  let allPass = true;
  console.log('輸出目錄：' + outDir);
  for (const n of names) {
    if (!SCENARIOS[n]) { console.error('未知情境：' + n + '（可用：' + Object.keys(SCENARIOS).join('、') + '、all）'); process.exit(2); }
    PORT++;
    const c = await launch(); const R = checker();
    try { await SCENARIOS[n](c, R); } catch (e) { R.expect(false, '例外：' + (e && e.message)); }
    c.close();
    console.log(`\n== ${n}：${R.pass ? '通過' : '失敗'} ==`); R.checks.forEach((l) => console.log('  ' + l));
    if (Object.keys(R.data).length) console.log('  資料：' + JSON.stringify(R.data));
    if (!R.pass) allPass = false;
  }
  process.exit(allPass ? 0 : 1);
})();
