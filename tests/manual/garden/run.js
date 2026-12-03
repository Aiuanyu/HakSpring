#!/usr/bin/env node
// 庭院「真瀏覽器」驗證（Chrome DevTools Protocol，真个滑鼠／鍵盤／觸控事件）。毋放進 CI（愛本機有 Chrome），
// 係 headless 模擬事件測毋出來个互動問題（指標捕捉、拖曳卡住、觸控捲動…）个保險。用法見 README.md。
//
//   node tests/manual/garden/run.js <情境> [--scheme light|dark] [--hour 0-23] [--out 目錄]
//   情境：select | focus | gestures | pour | mobile | shell | audio | species | harvest | toast | rotate | label（截圖） | big | craft | place | glow | shots | g1a／g1b2（截圖，供人眼看） | all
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
      if (opts.scheme !== false) await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: opts.scheme || scheme }] });
      if (opts.mobile) { await send('Emulation.setDeviceMetricsOverride', { width: 390, height: 740, deviceScaleFactor: opts.dsf || 2, mobile: true }); }
      if (opts.size) { await send('Emulation.setDeviceMetricsOverride', { width: opts.size[0], height: opts.size[1], deviceScaleFactor: 1, mobile: false }); }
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

  // Guarden 外殼（js/guarden/shell.js）：單一玩法無分頁列；加登記第二個假玩法才出現分頁；切分頁呼叫 unmount、記住上次分頁
  async shell(c, R) {
    await c.open('?preset=default&dock=1', { mobile: true });
    const q = (e) => c.ev(e);
    R.expect(await q('!document.querySelector(".gd-tabs") || document.querySelector(".gd-tabs").hidden'), '只有庭院一個玩法：毋顯示分頁列');
    R.expect(await q('!!document.querySelector("#gardenDockPane canvas.hg-ov")'), '庭院有 mount（3D 畫布在）');
    await q('window.__log=[];guardenGames.register({id:"fake",label:"假玩法",mount:function(el){el.textContent="FAKE";__log.push("mount")},unmount:function(){__log.push("unmount")},exportForSync:function(){return null},mergeIncoming:function(){return {pushNeeded:false}}})');
    await sleep(200);
    R.expect(await q('document.querySelectorAll(".gd-tab").length') === 2, '登記第二個玩法：出現兩個分頁');
    await q('document.querySelector("[data-gd-tab=fake]").click()'); await sleep(300);
    R.expect(await q('document.querySelector(".hg-dock-body").textContent') === 'FAKE', '切到假玩法：面板顯示假玩法內容');
    R.expect(await q('localStorage.getItem("guardenLastTab")') === 'fake', '記住上次分頁');
    R.expect(await q('!document.querySelector("canvas.hg-ov")'), '庭院畫布已移除');
    await q('document.querySelector("[data-gd-tab=garden]").click()'); await sleep(500);
    R.expect(await q('JSON.stringify(__log)') === '["mount","unmount"]', '假玩法 mount 一擺、切走時 unmount 一擺');
    R.expect(await q('!!document.querySelector("canvas.hg-ov")'), '切回庭院：重新 mount');
    await q('document.querySelector(".hg-dock-close").click()'); await sleep(200);
    R.expect(await q('document.getElementById("gardenDockPane").hidden'), '關閉面板');
    R.expect(c.errors.length === 0, '無 JS 例外 ' + JSON.stringify(c.errors));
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
  // G1a 第二步：換樹仁選樹種（已解鎖才列、價錢、贈送个先用）、種新樹種
  async species(c, R) {
    await c.open('?preset=g1a');
    const rows = JSON.parse(await c.ev(`JSON.stringify([...document.querySelectorAll('.hg-species')].map(r=>({k:r.dataset.sp,t:r.textContent})))`));
    R.expect(rows.map((r) => r.k).sort().join() === 'camphor,common,persimmon,tung', '淨列已解鎖个樹種（臺灣欒樹未解鎖毋列）：' + rows.map((r) => r.k));
    R.expect(/20 💧/.test(rows.find((r) => r.k === 'persimmon').t) && /10 💧/.test(rows.find((r) => r.k === 'tung').t), '各顯示級別價錢（柿樹 20、油桐 10）');
    R.expect(rows.find((r) => r.k === 'persimmon').t.indexOf('含解鎖送个') >= 0, '有解鎖贈送个樹仁，標示出來');
    const s0 = await c.state();
    R.expect(s0.seeds.persimmon === 1 && s0.bank === 500 - 101, '起始：柿樹樹仁 1 粒（贈送）；水缸 ' + s0.bank);
    await c.ev(`document.querySelector('.hg-species[data-sp=persimmon] [data-hg=buy]').scrollIntoView({block:'center'})`); await sleep(150);
    const bb = await c.center('.hg-species[data-sp=persimmon] [data-hg=buy]'); await c.click(bb.x, bb.y);
    const s1 = await c.state();
    R.expect(s1.seeds.persimmon === 2 && s0.bank - s1.bank === 20, '換 1 粒柿樹樹仁：水缸 −20、樹仁 +1');
    await c.ev('window.scrollTo(0,0)'); await sleep(150);
    const cv = await c.center('canvas.hg-ov'), n0 = s1.plots.length;
    let planted = false;
    for (const [fx, fy] of [[0.3, 0.78], [0.55, 0.85], [0.7, 0.7], [0.2, 0.6], [0.45, 0.62], [0.35, 0.9]]) {
      await c.ev('window.scrollTo(0,0)'); await sleep(100);
      if (!(await c.ev('!!document.querySelector(".hg-yard.hg-placing")'))) {
        await c.ev(`document.querySelector('.hg-species[data-sp=persimmon] [data-hg=plant]').scrollIntoView({block:'center'})`); await sleep(150);
        const pbtn = await c.center('.hg-species[data-sp=persimmon] [data-hg=plant]'); await c.click(pbtn.x, pbtn.y);
        await c.ev('window.scrollTo(0,0)'); await sleep(150);
      }
      await c.click(cv.l + cv.w * fx, cv.t + cv.h * fy, 350);
      if ((await c.state()).plots.length > n0) { planted = true; break; }
    }
    R.expect(planted, '點空地種柿樹成功');
    const led = await c.ev('JSON.stringify(hakfaGarden.getLedger())'), L = JSON.parse(led);
    const np = Object.keys(L.plots).filter((id) => L.plots[id].k === 'persimmon' && id !== 'ps');
    R.expect(np.length === 1 && L.plots[np[0]].t > 0, '新地 k＝persimmon，記著種下時間');
    R.expect((await c.state()).seeds.persimmon === 1, '種下去樹仁 −1');
    R.expect(c.errors.length === 0, '無 JS 例外 ' + JSON.stringify(c.errors));
  },

  // 收成循環：打子 → 收成鈕取代淋水 → 物品進倉庫、樹退回大樹 → 再淋水回到打子，毋會自動收下一輪
  async harvest(c, R) {
    await c.open('?preset=g1a');
    R.expect(await c.ev('!!document.querySelector("[data-hg=harvest]") && !document.querySelector("[data-hg=pour]")'), '打子个樹：淋水鈕換成收成鈕');
    const hb = await c.center('[data-hg=harvest]'); await c.click(hb.x, hb.y, 400);
    let s = await c.state();
    R.expect(s.warehouse.persimmon === 1 && s.harvTotal === 1, '收成：柿仔進倉庫 ×1');
    R.expect(s.plots.find((p) => p.id === 'ps').n === 33 - 19, '樹退回大樹（有效淋水 14）');
    R.expect(await c.ev('!!document.querySelector("[data-hg=pour]") && !document.querySelector("[data-hg=harvest]")'), '收成後換回淋水鈕');
    let L = JSON.parse(await c.ev('JSON.stringify(hakfaGarden.getLedger())'));
    R.expect(L.harv.ps && Object.keys(L.harv.ps).join() === '1', '帳本記「第 1 輪」');
    const tb = await c.center('[data-hg=tab][data-t=dex]'); await c.click(tb.x, tb.y, 300);
    R.expect(await c.ev('document.querySelector(".hg-wh").textContent.indexOf("柿仔") >= 0'), '倉庫分頁列出柿仔');
    R.expect(await c.ev('document.querySelectorAll(".hg-dexcard").length === 5 && document.querySelectorAll(".hg-dexcard.locked").length === 1 && document.querySelector(".hg-dexcard.locked").textContent.indexOf("？") >= 0'), '圖鑑 5 種，未解鎖个（臺灣欒樹）淨剩影摎「？」');
    const ob = await c.center('[data-hg=tab][data-t=ops]'); await c.click(ob.x, ob.y, 300);
    R.expect(await c.ev('(function(){for(var i=0;i<19;i++)hakfaGarden.pour();return true})()'), '再淋 19 滴');
    s = await c.state();
    L = JSON.parse(await c.ev('JSON.stringify(hakfaGarden.getLedger())'));
    R.expect(s.plots.find((p) => p.id === 'ps').n === 33 && Object.keys(L.harv.ps).length === 1 && s.warehouse.persimmon === 1, '長回打子，毋會自動收（倉庫仍 ×1）');
    R.expect(c.errors.length === 0, '無 JS 例外 ' + JSON.stringify(c.errors));
  },

  // 解鎖提示：升級後第一次打開跳一次，再開毋跳
  async toast(c, R) {
    await c.open('?preset=default&toast=1');
    const t = await c.ev('(document.querySelector(".hg-toast")||{}).textContent||""');
    R.expect(/新樹種：.+送你 1 粒樹仁/.test(t), '第一次打開有解鎖提示：' + t);
    const seen = JSON.parse(await c.ev('localStorage.getItem("hakfaGardenLocal")')).seenUnl;
    R.expect(seen.indexOf('plant4') >= 0 && seen.indexOf('plant8') >= 0, '看過个解鎖記在 hakfaGardenLocal（本機）');
    const led = JSON.parse(await c.ev('localStorage.getItem("hakfaGarden")'));
    R.expect(!('seenUnl' in led), '看過个紀錄毋進同步个帳本');
    await c.open('?keep=1');
    R.expect(await c.ev('!document.querySelector(".hg-toast")'), '再開一擺毋再跳');
    await c.open('?preset=default&toast=1');
    const ok = await c.center('[data-hg=toast-ok]'); await c.click(ok.x, ok.y, 300);
    R.expect(await c.ev('!document.querySelector(".hg-toast")'), '按「知矣」收起來');
    R.expect(c.errors.length === 0, '無 JS 例外 ' + JSON.stringify(c.errors));
  },

  // 拖曳轉向：抓著世界拖，向右拖，畫面下半部（近景）个樹跟著向右走；觸控板橫掃（deltaX）轉動；直向滾輪仍然縮放
  async rotate(c, R) {
    await c.open('?preset=default');
    const cv = await c.center('canvas.hg-ov'), rb = await c.center('[data-hg=view-reset]'); await c.click(rb.x, rb.y);
    const cs = (await c.centers()).filter((p) => p && visible(cv, p)).sort((a, b) => b.y - a.y), near = cs[0];
    R.expect(near && near.y > cv.t + cv.h * 0.5, '有一棵在畫面下半部（近景）');
    await c.drag(cv.l + cv.w * 0.5, cv.t + cv.h * 0.3, 140, 0);
    const after = (await c.centers()).find((p) => p && p.id === near.id);
    R.expect(after && after.x > near.x + 3, `向右拖：近景樹往右走（${near.x | 0}→${after && after.x | 0}）`);
    const before2 = after;
    await c.drag(cv.l + cv.w * 0.5, cv.t + cv.h * 0.3, -140, 0);
    const back = (await c.centers()).find((p) => p && p.id === near.id);
    R.expect(back && back.x < before2.x - 3, '向左拖：近景樹往左走');
    const y0 = (await c.cam()).yaw, d0 = (await c.cam()).dist;
    await c.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: cv.l + cv.w / 2, y: cv.t + cv.h / 2, deltaX: 120, deltaY: 4 }); await sleep(250);
    const y1 = (await c.cam()).yaw;
    R.expect(y1 < y0 - 0.05 && Math.abs((await c.cam()).dist - d0) < 1, `觸控板橫掃 deltaX＞0 ＝內容往左（等於向左拖），轉動、毋縮放（yaw ${r2(y0)}→${r2(y1)}）`);
    await c.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: cv.l + cv.w / 2, y: cv.t + cv.h / 2, deltaX: 0, deltaY: 200 }); await sleep(250);
    R.expect((await c.cam()).dist > d0 + 5, '直向滾輪照舊縮放');
    R.expect(c.errors.length === 0, '無 JS 例外 ' + JSON.stringify(c.errors));
  },

  // 選著个樹：樹種名標籤（淺色、暗色截圖）摎說明列（地塊、樹種、種植日、第幾日）
  async label(c, R) {
    for (const sch of ['light', 'dark']) {
      await c.open('?preset=g1a', { scheme: sch });
      const info = await c.ev('document.querySelector(".hg-msg").textContent');
      const nb = await c.center('[data-hg=prev]'); await c.click(nb.x, nb.y, 900);
      const info2 = await c.ev('document.querySelector(".hg-msg").textContent');
      R.expect(/選著第 \d+ 塊地・.+・(早期種下|\d+\/\d+ 種・第 \d+ 日)/.test(info2), `說明列（${sch}）：${info2}`);
      R.data[sch] = await c.shot(`${sch}-selected-label`);
    }
    R.expect(c.errors.length === 0, '無 JS 例外 ' + JSON.stringify(c.errors));
  },

  // G1a 截圖：淺色、暗色、窄螢幕（deviceScaleFactor 1），另加 4 種新樹 6 階段總覽
  async g1a(c, R) {
    for (const sch of ['light', 'dark']) {
      await c.open('?preset=g1a&toast=1', { scheme: sch });
      R.data[sch + '-yard'] = await c.shot(`${sch}-1-yard-toast`);
      const ok = await c.center('[data-hg=toast-ok]'); await c.click(ok.x, ok.y, 300);
      R.data[sch + '-ops'] = await c.shot(`${sch}-2-ops-harvest-picker`);
      await c.ev(`document.querySelector('.hg-species[data-sp=persimmon]').scrollIntoView({block:'center'})`); await sleep(200);
      R.data[sch + '-picker'] = await c.shot(`${sch}-2b-species-picker`);
      await c.ev('window.scrollTo(0,0)'); await sleep(100);
      const tb = await c.center('[data-hg=tab][data-t=dex]'); await c.click(tb.x, tb.y, 400);
      await c.ev('window.scrollTo(0, document.body.scrollHeight)'); await sleep(200);
      R.data[sch + '-dex'] = await c.shot(`${sch}-3-dex`);
      await c.open('?preset=g1a&all=1', { scheme: sch });
      R.data[sch + '-yard-all'] = await c.shot(`${sch}-5-yard-all-species`);
      await c.open('?preset=g1a', { scheme: sch, size: [1180, 520] });
      await c.ev(`(function(){document.getElementById('g').style.display='none';var d=document.createElement('div');d.className='hg-card';d.style.cssText='background:var(--hg-pane-bg);color:var(--hg-pane-text);padding:6px;border-radius:0';
        var h='<div style="display:grid;grid-template-columns:repeat(6,1fr);gap:2px">';
        ['tung','camphor','luan','persimmon'].forEach(function(k){for(var i=0;i<6;i++)h+='<svg viewBox="0 20 200 200" style="width:100%;background:linear-gradient(var(--hg-sky-top),var(--hg-sky-bot))">'+hakfaGarden.__treeSvg(i,false,k)+'</svg>'});
        d.innerHTML=h+'</div>';document.body.appendChild(d);document.body.style.background='var(--hg-pane-bg)'})()`);
      await sleep(300);
      R.data[sch + '-sheet'] = await c.shot(`${sch}-4-species-sheet`);
    }
    await c.open('?preset=g1a&dock=1&toast=1', { mobile: true, dsf: 1, scheme: 'light' });
    R.data.narrowToast = await c.shot('narrow-1-toast');
    const ok = await c.center('[data-hg=toast-ok]'); if (ok) await c.click(ok.x, ok.y, 300);
    R.data.narrowOps = await c.shot('narrow-2-ops');
    const tb = await c.center('[data-hg=tab][data-t=dex]'); if (tb) await c.click(tb.x, tb.y, 400);
    R.data.narrowDex = await c.shot('narrow-3-dex');
    R.expect(c.errors.length === 0, '無 JS 例外 ' + JSON.stringify(c.errors));
    R.expect(true, '截圖已存到 ' + outDir);
  },

  // G1b-2：大粒（樹上多一顆大果實、收成提示列全部物品、切開動畫、獎品入帳、減少動態直接顯示結果）
  async big(c, R) {
    await c.open('?preset=g1b');
    let s = await c.state();
    const ps = s.plots.find((p) => p.id === 'ps');
    R.expect(ps.big === true && s.bigs.length >= 1, `柿樹這一輪是大粒（big），油桐有未切開个大粒（${s.bigs.length} 粒）`);
    R.expect(await c.ev(`hakfaGarden.__treeSvg(5,false,'persimmon',true).length > hakfaGarden.__treeSvg(5,false,'persimmon',false).length + 200`), '樹貼圖：big 多畫一顆大果實摎光暈');
    R.expect(await c.ev('!!document.querySelector(".hg-bigbar [data-hg=cutbig]")'), '提示列有「切開看覓」');
    const n0 = s.bigs.length;
    await c.center('[data-hg=harvest]').then((hb) => c.click(hb.x, hb.y, 380));
    const msg = await c.ev('document.querySelector(".hg-msg").textContent');
    R.expect(/收著 柿仔 1、柴 1/.test(msg) && msg.indexOf('結著大粒') >= 0, '收成提示列出全部物品，加「🎁 結著大粒！」：' + msg);
    R.expect(await c.ev('document.querySelectorAll(".hg-fly").length') === 2, '飛出个圖示一個接一個（兩樣）');
    s = await c.state();
    R.expect(s.bigs.length === n0 + 1, '這一輪个大粒進「未切開」清單（' + s.bigs.length + '）');
    const before = JSON.parse(await c.ev('JSON.stringify(hakfaGardenData.derive(hakfaGarden.getLedger(), guardenCrafts.get()).prizes.length)'));
    const cb = await c.center('.hg-bigbar [data-hg=cutbig]'); await c.click(cb.x, cb.y, 260);
    R.expect(await c.ev('document.querySelectorAll(".hg-cut .hg-half").length') === 2 && await c.ev('!!document.querySelector(".hg-cut .hg-prize")'), '切開動畫：中央浮出大果實、兩半、獎品圖示');
    R.data.cutMid = await c.shot('big-cut-mid');
    await sleep(900);
    const txt = await c.ev('(document.querySelector(".hg-cut-text")||{}).textContent||""');
    R.expect(/^開著：/.test(txt), '顯示結果：' + txt);
    const after = JSON.parse(await c.ev('JSON.stringify(hakfaGardenData.derive(hakfaGarden.getLedger(), guardenCrafts.get()).prizes.length)'));
    R.expect(after === before + 1 && (await c.state()).bigs.length === n0, '獎品入帳（prizes ' + before + '→' + after + '），未切開清單少一粒');
    const L = JSON.parse(await c.ev('JSON.stringify(hakfaGarden.getLedger())'));
    R.expect(Object.keys(L.cut).length >= 1, '帳本記下 cut');
    // 倉庫頁也列出未切開个大粒，按鈕可切
    const tb = await c.center('[data-hg=tab][data-t=dex]'); await c.click(tb.x, tb.y, 300);
    const rows = await c.ev('document.querySelectorAll(".hg-bigrow").length');
    R.expect(rows === (await c.state()).bigs.length && rows >= 1, '倉庫頁列出未切開个大粒（' + rows + '）');
    await c.ev('document.querySelector(".hg-bigrow [data-hg=cutbig]").click()'); await sleep(300);
    R.expect(await c.ev('document.querySelectorAll(".hg-bigrow").length') === rows - 1, '倉庫頁按鈕切開一粒');
    // 減少動態：直接顯示結果
    await c.open('?preset=g1b');
    await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: scheme }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
    await c.ev('document.querySelector(".hg-bigbar [data-hg=cutbig]").click()'); await sleep(200);
    const rm = JSON.parse(await c.ev('JSON.stringify((function(){var h=document.querySelector(".hg-half"),p=document.querySelector(".hg-prize"),t=document.querySelector(".hg-cut-text");return {half:getComputedStyle(h).display,pos:getComputedStyle(p).position,anim:getComputedStyle(p).animationName,text:t&&t.textContent}})())'));
    R.expect(rm.half === 'none' && rm.pos === 'static' && rm.anim === 'none' && /^開著：/.test(rm.text), '減少動態：不播裂開，直接顯示結果 ' + JSON.stringify(rm));
    R.expect(c.errors.length === 0, '無 JS 例外 ' + JSON.stringify(c.errors));
  },

  // G1b-2：加工合成（材料不足停用、合成成功、加工等待用假時鐘跳過、月份限定）
  async craft(c, R) {
    await c.open('?preset=g1b');
    const tb = await c.center('[data-hg=tab][data-t=dex]'); await c.click(tb.x, tb.y, 300);
    const q = (e) => c.ev(e);
    const btn = (r) => `document.querySelector('[data-hg=craft][data-r=${r}]')`;
    R.expect(await q(`${btn('oil_lamp')}.disabled && document.querySelector('.hg-rec[data-r=oil_lamp] .hg-why').textContent.indexOf('材料毋夠') >= 0`), '油燈：缺桐油，按鈕停用並說明原因');
    R.expect(await q(`${btn('luan_lights')}.disabled`) && await q(`${btn('xmas_lights')}.disabled`), '欒樹燈串、聖誕彩燈：材料不足也停用');
    R.expect(await q(`!${btn('tung_oil')}.disabled && !${btn('hoshigaki')}.disabled && !${btn('charcoal')}.disabled`), '桐油、柿餅、相思炭：材料夠，按鈕可按');
    R.expect(await q(`document.querySelector('.hg-rec[data-r=tung_oil] .hg-mat.ok') !== null && document.querySelector('.hg-rec[data-r=oil_lamp] .hg-mat.no') !== null`), '材料「有／要」：夠个標綠、毋夠个標灰');
    await q(`${btn('tung_oil')}.scrollIntoView({block:'center'})`); await sleep(150);
    const b1 = await c.center('[data-hg=craft][data-r=tung_oil]'); await c.click(b1.x, b1.y, 300);
    let s = await c.state();
    R.expect(s.warehouse.tung_oil === 1 && s.warehouse.tung_seed === 1, '合成桐油：倉庫桐油 ×1、桐子 4→1');
    R.expect((await q('document.querySelector(".hg-msg").textContent')).indexOf('做好桐油 1 個') === 0, '提示：做好桐油 1 個');
    R.expect(await q(`!${btn('oil_lamp')}.disabled`), '有桐油後，油燈按鈕可按');
    await q(`${btn('oil_lamp')}.click()`); await sleep(200);
    s = await c.state();
    R.expect(s.warehouse.oil_lamp === 1 && (await q('document.querySelector(".hg-msg").textContent')).indexOf('做好油燈 1 個') === 0, '合成油燈：倉庫油燈 ×1，提示「做好油燈 1 個」');
    R.expect(JSON.parse(await q('JSON.stringify(Object.values(guardenCrafts.get().crafts).map(function(c){return c.r}))')).join() === 'tung_oil,oil_lamp', '合成紀錄進共用 guardenCrafts');
    // 加工：柿餅要等 1 日
    await q(`${btn('hoshigaki')}.click()`); await sleep(200);
    R.expect((await q('document.querySelector(".hg-msg").textContent')).indexOf('柿餅開始曬，明仔日好') === 0, '提示：柿餅開始曬，明仔日好');
    s = await c.state();
    R.expect(!s.warehouse.hoshigaki && s.pending.length === 1, '柿餅還無進物品，列在「加工中」');
    R.expect(/柿餅 還要 \d+ 小時/.test(await q('document.querySelector(".hg-dex").textContent')), '加工中顯示「柿餅 還要 N 小時」');
    // 假時鐘：過 6 小時、再過 1 日
    await q('(function(){var o=Date.now;window.__real=o;window.__off=6*3600e3;Date.now=function(){return o()+window.__off}})()');
    await q('document.querySelector("[data-hg=tab][data-t=ops]").click()'); await q('document.querySelector("[data-hg=tab][data-t=dex]").click()'); await sleep(200);
    const left1 = await q('(document.querySelector(".hg-dex").textContent.match(/柿餅 還要 (\\d+) 小時/)||[])[1]');
    R.expect(Number(left1) >= 17 && Number(left1) <= 18, '過 6 小時：還要 ' + left1 + ' 小時');
    await q('window.__off=26*3600e3');
    await q('document.querySelector("[data-hg=tab][data-t=ops]").click()'); await q('document.querySelector("[data-hg=tab][data-t=dex]").click()'); await sleep(200);
    s = await c.state();
    R.expect(s.warehouse.hoshigaki === 1 && s.pending.length === 0 && !/還要/.test(await q('document.querySelector(".hg-dex").textContent')), '期滿後柿餅自動進物品，加工中消失');
    // 月份限定：聖誕彩燈只限 12 月，即使材料夠也看月份（固定假月份：把 Date.now 推到 7 月）
    await q('window.__off=new Date(2027,6,10).getTime()-window.__real()');
    await q('document.querySelector("[data-hg=tab][data-t=ops]").click()'); await q('document.querySelector("[data-hg=tab][data-t=dex]").click()'); await sleep(200);
    R.expect(await q(`/限 12 月才做得/.test(document.querySelector('.hg-rec[data-r=xmas_lights] .hg-why').textContent)`), '聖誕彩燈：非 12 月說明「限 12 月才做得」');
    // 外殼（浮動面板）：合成後外殼會重畫面板，仍停在倉庫分頁、提示照顯示
    await c.open('?preset=g1b&dock=1', { mobile: true });
    await q('document.querySelector("[data-hg=tab][data-t=dex]").click()'); await sleep(150);
    await q('document.querySelector("[data-hg=craft][data-r=tung_oil]").click()'); await sleep(300);
    R.expect(await q('!!document.querySelector(".hg-dex") && document.querySelector(".hg-msg").textContent.indexOf("做好桐油 1 個") >= 0'), '外殼重畫面板後，仍在倉庫分頁、提示「做好桐油 1 個」');
    R.expect(c.errors.length === 0, '無 JS 例外 ' + JSON.stringify(c.errors));
  },

  // G1b-2：放置（3D、2D 各放一次、點選收回、離樹太近）
  async place(c, R) {
    await c.open('?preset=g1b');
    const q = (e) => c.ev(e);
    await q(`hakfaGarden.craft('tung_oil'); hakfaGarden.craft('oil_lamp'); hakfaGarden.craft('camphor_stool')`);
    R.expect((await c.state()).warehouse.oil_lamp === 1, '備好 1 個油燈');
    const toDex = async () => { await q('document.querySelector("[data-hg=tab][data-t=dex]").click()'); await sleep(150); };
    await toDex();
    const decoN = async () => (await c.state()).decos.length;
    // ---- 3D ----
    let cv = await c.center('canvas.hg-ov'); R.expect(!!cv, '類 3D 畫布');
    await q('document.querySelector("[data-hg=putitem][data-k=oil_lamp]").click()'); await sleep(150);
    R.expect(await q('!!document.querySelector(".hg-yard.hg-placing")') && /點地面放下油燈（再按一次取消）/.test(await q('document.querySelector(".hg-msg").textContent')), '3D：進入放置模式，提示「點地面放下油燈（再按一次取消）」');
    await q('document.querySelector("[data-hg=putitem][data-k=oil_lamp]").click()'); await sleep(100);
    R.expect(await q('!document.querySelector(".hg-yard.hg-placing")'), '再按一次取消');
    // 找一個離樹太近的地面點（groundAt 在樹中心 1/4 範圍內）：應該被擋
    await q('document.querySelector("[data-hg=putitem][data-k=oil_lamp]").click()'); await sleep(100);
    const nearSpot = JSON.parse(await q(`(function(){var v=hakfaGarden.__view(),s=hakfaGarden.getState(),r=document.querySelector('canvas.hg-ov').getBoundingClientRect(),tc=hakfaGardenData.TOO_CLOSE;
      for(var y=r.top+20;y<r.bottom-20;y+=5)for(var x=r.left+20;x<r.right-20;x+=5){var g=v.groundAt(x,y);if(!g||g.water)continue;
        for(var i=0;i<s.plots.length;i++){var p=s.plots[i],ex=(p.x-g.px)/(tc.dx/2),ey=(p.y-g.py)/(tc.dy/2);if(ex*ex+ey*ey<0.5)return JSON.stringify({x:x,y:y})}}return 'null'})()`));
    R.expect(!!nearSpot, '找到離樹太近个地面點');
    if (nearSpot) { await c.click(nearSpot.x, nearSpot.y, 250); R.expect(/忒近/.test(await q('document.querySelector(".hg-msg").textContent')) && await decoN() === 0, '離樹太近：提示「忒近」，毋放'); }
    const okSpot = JSON.parse(await q(`(function(){var v=hakfaGarden.__view(),s=hakfaGarden.getState(),r=document.querySelector('canvas.hg-ov').getBoundingClientRect(),tc=hakfaGardenData.TOO_CLOSE;
      for(var y=r.bottom-60;y>r.top+60;y-=6)for(var x=r.left+60;x<r.right-340;x+=6){var g=v.groundAt(x,y);if(!g||g.water||g.px<400||g.px>9600||g.py<400||g.py>9600)continue;var ok=true;
        for(var i=0;i<s.plots.length;i++){var p=s.plots[i],ex=(p.x-g.px)/(tc.dx/2),ey=(p.y-g.py)/(tc.dy/2);if(ex*ex+ey*ey<2.2){ok=false;break}}
        if(ok)return JSON.stringify({x:x,y:y})}return 'null'})()`));
    R.expect(!!okSpot, '找到可以放个地面點');
    if (!(await q('!!document.querySelector(".hg-yard.hg-placing")'))) { await toDex(); await q('document.querySelector("[data-hg=putitem][data-k=oil_lamp]").click()'); await sleep(100); }
    await c.click(okSpot.x, okSpot.y, 400);
    R.expect(await decoN() === 1 && (await c.state()).warehouse.oil_lamp === undefined, '3D 放下油燈：decos=1、倉庫油燈用掉');
    let L = JSON.parse(await q('JSON.stringify(hakfaGarden.getLedger())'));
    R.expect(Object.keys(L.deco).length === 1 && Object.values(L.deco)[0].k === 'oil_lamp' && Object.values(L.deco)[0].off === 0, '帳本 deco 記一筆（off=0）');
    const dscr = JSON.parse(await q(`JSON.stringify(hakfaGarden.__view().screenOfDeco(hakfaGarden.getState().decos[0]))`));
    await c.click(dscr.x, dscr.y, 300);
    R.expect(await q('!!document.querySelector(".hg-decobar [data-hg=unplace]")'), '點已放个油燈：選取，出現「收回」');
    await q('document.querySelector("[data-hg=unplace]").click()'); await sleep(200);
    L = JSON.parse(await q('JSON.stringify(hakfaGarden.getLedger())'));
    R.expect(await decoN() === 0 && Object.values(L.deco)[0].off > 0 && (await c.state()).warehouse.oil_lamp === 1, '收回：decos=0、off 記時間、油燈回倉庫');
    // ---- 2D ----
    const tg = await c.center('[data-hg=mode-toggle]'); await c.click(tg.x, tg.y, 500);
    R.expect(await q('!!document.querySelector("svg.hg-svg")'), '切到簡易平面');
    await toDex();
    await q('document.querySelector("[data-hg=putitem][data-k=oil_lamp]").click()'); await sleep(150);
    await q('window.scrollTo(0,0)'); await sleep(100);
    const sv = await c.center('svg.hg-svg'); let placed2 = false;
    for (const [fx, fy] of [[0.5, 0.9], [0.35, 0.85], [0.7, 0.88], [0.2, 0.9], [0.6, 0.8], [0.85, 0.9]]) {
      if (!(await q('!!document.querySelector(".hg-yard.hg-placing")'))) { await toDex(); await q('document.querySelector("[data-hg=putitem][data-k=oil_lamp]").click()'); await sleep(100); await q('window.scrollTo(0,0)'); }
      await c.click(sv.l + sv.w * fx, sv.t + sv.h * fy, 300);
      if (await decoN() === 1) { placed2 = true; break; }
    }
    R.expect(placed2, '2D 放下油燈');
    const dc = JSON.parse(await q(`(function(){var e=document.querySelector('[data-deco]'),b=e.getBoundingClientRect();return JSON.stringify({x:b.left+b.width/2,y:b.top+b.height/2})})()`));
    await c.click(dc.x, dc.y, 300);
    R.expect(await q('!!document.querySelector(".hg-decobar [data-hg=unplace]")'), '2D 點已放个油燈：出現「收回」');
    await q('document.querySelector("[data-hg=unplace]").click()'); await sleep(200);
    L = JSON.parse(await q('JSON.stringify(hakfaGarden.getLedger())'));
    R.expect(await decoN() === 0 && Object.values(L.deco).every((d) => d.off > 0), '2D 收回成功，兩筆都已收回（只增不刪）');
    R.expect(c.errors.length === 0, '無 JS 例外 ' + JSON.stringify(c.errors));
  },

  // G1b-2：夜間發光（假時鐘 21:00；3D 比對有無油燈个像素，2D 看發光圓）
  async glow(c, R) {
    const q = (e) => c.ev(e);
    const lum = (hr) => q(`(function(){window.__hakfaGardenNow=new Date(2026,10,28,${hr},0).getTime();var v=hakfaGarden.__view();v.renderSync(false);var d=hakfaGarden.getState().decos[1];
      var s=v.screenOfDeco(d),cv=document.querySelector('canvas.hg-base'),r=cv.getBoundingClientRect(),k=cv.width/r.width,x0=Math.round((s.x-r.left)*k)-20,y0=Math.round((s.y-r.top)*k)-60,ctx=cv.getContext('2d'),im=ctx.getImageData(x0,y0,40,60).data,t=0,n=0;
      for(var i=0;i<im.length;i+=4){t+=im[i]+im[i+1]+im[i+2];n++}return Math.round(t/n)})()`);
    await c.open('?preset=g1b&decos=1', { scheme: 'light' });
    await q(`(function(){var v=hakfaGarden.__view();Object.assign(v.cam,{yaw:0.2,pitch:0.42,dist:520,tx:-30,ty:-230});v.renderSync(false)})()`); await sleep(500);
    const day = await lum(12), gold = await lum(17), night = await lum(21);
    R.data.lum = { day, gold, night };
    // 拿掉油燈（d1_2）比較：同一位置、同一時間，有燈比無燈亮
    const withLamp = await lum(21);
    await q(`hakfaGarden.unplaceItem('d1_2')`); await sleep(100);
    await q(`window.__hakfaGardenNow=new Date(2026,10,28,21,0).getTime();hakfaGarden.__view().renderSync(false)`); await sleep(200);
    const dec = JSON.parse(await q(`JSON.stringify(hakfaGarden.getState().decos.map(function(d){return d.id}))`));
    R.expect(dec.indexOf('d1_2') < 0, '油燈 d1_2 已收回（比對用）');
    // 收回後 decos[1] 變成別個；改用原位置的亮度：直接重畫原本座標
    const without = await q(`(function(){var v=hakfaGarden.__view();v.renderSync(false);var d={k:'oil_lamp',x:4300,y:7800},s=v.screenOfDeco(d),cv=document.querySelector('canvas.hg-base'),r=cv.getBoundingClientRect(),k=cv.width/r.width,x0=Math.round((s.x-r.left)*k)-20,y0=Math.round((s.y-r.top)*k)-60,im=cv.getContext('2d').getImageData(x0,y0,40,60).data,t=0,n=0;for(var i=0;i<im.length;i+=4){t+=im[i]+im[i+1]+im[i+2];n++}return Math.round(t/n)})()`);
    R.data.nightWithWithout = [withLamp, without];
    R.expect(withLamp > without + 25, `3D 21:00：油燈位置有光暈（有燈 ${withLamp} > 無燈 ${without}）`);
    R.expect(night > 0 && gold >= 0, '日、黃昏、夜亮度已量（' + JSON.stringify(R.data.lum) + '）');
    R.data.glow3d = await c.shot('glow-3d-night-light-theme');
    // 2D：亮色主題，21:00 有發光圓；12:00 無
    await c.open('?preset=g1b&decos=1', { scheme: 'light' });
    await q(`localStorage.setItem('hakfaGardenMode','simple')`); await c.open('?preset=g1b&decos=1&keep=1', { scheme: 'light' });
    await q(`window.__hakfaGardenNow=new Date(2026,10,28,12,0).getTime();document.querySelector('[data-hg=tab][data-t=dex]').click();document.querySelector('[data-hg=tab][data-t=ops]').click()`); await sleep(150);
    const day2d = await q(`document.querySelectorAll('circle[fill^="url(#hg-gl"]').length`);
    await q(`window.__hakfaGardenNow=new Date(2026,10,28,21,0).getTime();document.querySelector('[data-hg=tab][data-t=dex]').click();document.querySelector('[data-hg=tab][data-t=ops]').click()`); await sleep(150);
    const night2d = await q(`document.querySelectorAll('circle[fill^="url(#hg-gl"]').length`);
    R.expect(day2d === 0 && night2d > 10, `2D 亮色主題：12:00 無光暈（${day2d}）、21:00 有光暈（${night2d} 個光點）`);
    R.data.glow2d = await c.shot('glow-2d-night-light-theme');
    await c.open('?preset=g1b&decos=1&keep=1', { scheme: 'dark' });
    await q(`window.__hakfaGardenNow=new Date(2026,10,28,12,0).getTime();document.querySelector('[data-hg=tab][data-t=dex]').click();document.querySelector('[data-hg=tab][data-t=ops]').click()`); await sleep(150);
    R.expect(await q(`document.querySelectorAll('circle[fill^="url(#hg-gl"]').length`) > 10, '2D 暗色主題：任何時間都有光暈');
    R.expect(await q(`getComputedStyle(document.querySelector('.hg-flame')).animationName`) === 'hg-flick', '火苗有 CSS 閃爍');
    await c.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }, { name: 'prefers-reduced-motion', value: 'reduce' }] });
    R.expect(await q(`getComputedStyle(document.querySelector('.hg-flame')).animationName`) === 'none', '減少動態：火苗不閃');
    R.expect(c.errors.length === 0, '無 JS 例外 ' + JSON.stringify(c.errors));
  },

  // G1b-2 截圖（deviceScaleFactor 1）：倉庫頁、切開動畫中途、放了裝飾的白天摎夜晚（3D、2D）、手機寬度
  async g1b2(c, R) {
    const q = (e) => c.ev(e);
    const closeUp = () => q(`(function(){var v=hakfaGarden.__view();Object.assign(v.cam,{yaw:0.2,pitch:0.42,dist:430,tx:40,ty:-240});v.renderSync(false)})()`);
    // 1 倉庫頁（先做出一點加工品、加工中）
    await c.open('?preset=g1b', { size: [720, 1700] });
    await q(`hakfaGarden.craft('tung_oil'); hakfaGarden.craft('oil_lamp'); hakfaGarden.craft('hoshigaki'); hakfaGarden.craft('camphor_stool')`);
    await q('document.querySelector("[data-hg=tab][data-t=dex]").click()'); await sleep(400);
    R.data.warehouse = await c.shot('g1b2-1-warehouse');
    // 2 切開動畫中途
    await c.open('?preset=g1b', { size: [720, 560] });
    await q('document.querySelector(".hg-bigbar [data-hg=cutbig]").click()'); await sleep(330);
    R.data.cut = await c.shot('g1b2-2-cut-mid');
    await sleep(900); R.data.cutDone = await c.shot('g1b2-2b-cut-done');
    // 3、4 放了裝飾：3D 白天／夜晚
    await c.open('?preset=g1b&decos=1', { size: [760, 520], scheme: 'light' });
    await closeUp(); await q(`window.__hakfaGardenNow=new Date(2026,10,28,12,0).getTime();hakfaGarden.__view().renderSync(false)`); await sleep(500);
    R.data.day3d = await c.shot('g1b2-3-decos-day-3d');
    await q(`window.__hakfaGardenNow=new Date(2026,10,28,21,0).getTime();hakfaGarden.__view().renderSync(false)`); await sleep(300);
    R.data.night3d = await c.shot('g1b2-4-decos-night-3d');
    await q(`window.__hakfaGardenNow=new Date(2026,10,28,17,40).getTime();hakfaGarden.__view().renderSync(false)`); await sleep(300);
    R.data.dusk3d = await c.shot('g1b2-4b-decos-dusk-3d');
    // 2D 白天（亮色）／夜晚（暗色）
    await c.open('?preset=g1b&decos=1', { size: [760, 520], scheme: 'light' });
    await q(`localStorage.setItem('hakfaGardenMode','simple')`); await c.open('?preset=g1b&decos=1&keep=1', { size: [760, 520], scheme: 'light' });
    await q(`window.__hakfaGardenNow=new Date(2026,10,28,12,0).getTime();document.querySelector('[data-hg=tab][data-t=dex]').click();document.querySelector('[data-hg=tab][data-t=ops]').click()`); await sleep(300);
    R.data.day2d = await c.shot('g1b2-5-decos-day-2d');
    await c.open('?preset=g1b&decos=1&keep=1', { size: [760, 520], scheme: 'dark' });
    await sleep(300);
    R.data.night2d = await c.shot('g1b2-6-decos-night-2d');
    // 7 手機寬度（夜晚、暗色、3D）
    await q(`localStorage.setItem('hakfaGardenMode','3d')`);
    await c.open('?preset=g1b&decos=1&dock=1&keep=1', { mobile: true, dsf: 1, scheme: 'dark' });
    await sleep(500); await closeUp(); await sleep(600);
    R.data.mobile = await c.shot('g1b2-7-mobile-night');
    await q('document.querySelector("[data-hg=tab][data-t=dex]").click()'); await sleep(400);
    R.data.mobileDex = await c.shot('g1b2-8-mobile-warehouse');
    R.expect(c.errors.length === 0, '無 JS 例外 ' + JSON.stringify(c.errors));
    R.expect(true, '截圖已存到 ' + outDir);
  },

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
  const names = scenario === 'all' ? ['select', 'focus', 'gestures', 'pour', 'mobile', 'shell', 'audio', 'species', 'harvest', 'toast', 'rotate', 'big', 'craft', 'place', 'glow'] : [scenario];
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
