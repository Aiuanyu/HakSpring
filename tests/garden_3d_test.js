// tests/garden_3d_test.js
// 庭院類 3D 地形（js/garden/garden-3d.js 个純函式）：高度場確定性、座標轉換、鏡頭投影、射線找地面、深度順序
const assert = require('assert');
const G3 = require('../js/garden/garden-3d.js');

// 1. 高度場：同一個種子同樣个結果；山谷中央和緩、外圍成山；不同種子无共樣
const S = 20261128;
assert.strictEqual(G3.heightAt(S, 123.4, -88.8), G3.heightAt(S, 123.4, -88.8));
assert.notStrictEqual(G3.heightAt(S, 300, 200), G3.heightAt(S + 1, 300, 200));
let maxC = 0; for (let x = -300; x <= 300; x += 30) for (let y = -300; y <= 300; y += 30) maxC = Math.max(maxC, Math.abs(G3.heightAt(S, x, y)));
assert.ok(maxC < 40, '山谷中央和緩（' + maxC.toFixed(1) + '）');
let maxO = 0; for (let a = 0; a < 6.28; a += 0.2) maxO = Math.max(maxO, G3.heightAt(S, Math.cos(a) * 1400, Math.sin(a) * 1400));
assert.ok(maxO > 100, '外圍有山（' + maxO.toFixed(1) + '）');
// 無邊界：遠方也算得出（有限數字）
for (const r of [3000, 20000, 1e6]) assert.ok(Number.isFinite(G3.heightAt(S, r, -r * 0.7)));
console.log('  ✅ 高度場（確定性、山谷、外圍、無邊界）PASS');

// 2. 小溪：山谷內有水、外圍毋會有
let water = 0; for (let y = -450; y <= 450; y += 10) for (let x = -450; x <= 450; x += 10) if (G3.isWater(S, x, y)) water++;
assert.ok(water > 30, '山谷內有小溪（' + water + ' 格）');
assert.ok(!G3.isWater(S, 1500, 1500));
console.log('  ✅ 小溪 PASS');

// 3. 地塊座標 ↔ 世界座標：互為反函數；py 愈大愈靠近鏡頭（世界 y 愈小）
for (const [px, py] of [[5000, 5000], [300, 9700], [9999, 1], [1234, 8765]]) {
  const w = G3.plotToWorld(px, py), b = G3.worldToPlot(w.x, w.y);
  assert.ok(Math.abs(b.x - px) < 1e-6 && Math.abs(b.y - py) < 1e-6);
}
assert.ok(G3.plotToWorld(5000, 9000).y < G3.plotToWorld(5000, 1000).y);
console.log('  ✅ 座標轉換 PASS');

// 4. 鏡頭投影：目標點在畫面中央；後背个點毋投影；愈遠景深愈大
const base = { yaw: 0.35, pitch: 0.62, dist: 620, tx: 0, ty: 0, w: 640, h: 400, seed: S };
const cam = G3.camera(base);
const pc = G3.project(cam, 0, 0, G3.heightAt(S, 0, 0));
assert.ok(Math.abs(pc.x - 320) < 0.5 && Math.abs(pc.y - 200) < 0.5, '目標在畫面中央');
assert.strictEqual(G3.project(cam, cam.pos.x - cam.f.x * 50, cam.pos.y - cam.f.y * 50, cam.pos.z - cam.f.z * 50), null, '鏡頭後背');
const near = G3.project(G3.camera(Object.assign({}, base, { yaw: 0 })), 0, -300, 0), far = G3.project(G3.camera(Object.assign({}, base, { yaw: 0 })), 0, 300, 0);
assert.ok(near.zc < far.zc && near.k > far.k, 'yaw=0：世界 y 愈小愈近、愈大');
assert.ok(near.y > far.y, '近个在畫面下背');
console.log('  ✅ 鏡頭投影 PASS');

// 5. 射線找地面：投影出來个點，用該螢幕座標往回找，會回到原本个位置
for (const yaw of [0, 0.9, 2.2, -1.4, 3.5]) for (const pitch of [0.35, 0.62, 1.0, 1.3]) {
  const c = G3.camera(Object.assign({}, base, { yaw, pitch }));
  for (const [wx, wy] of [[0, 0], [150, -90], [-220, 130], [90, 260]]) {
    const z = G3.heightAt(S, wx, wy), p = G3.project(c, wx, wy, z);
    if (!p || p.x < 0 || p.x > 640 || p.y < 0 || p.y > 400) continue;
    const hit = G3.groundHit(c, S, p.x, p.y, 4000);
    assert.ok(hit, '找得著地面');
    assert.ok(Math.hypot(hit.x - wx, hit.y - wy) < 6, `yaw=${yaw} pitch=${pitch} (${wx},${wy}) → (${hit.x.toFixed(1)},${hit.y.toFixed(1)})`);
  }
}
// 往天空看：找無地面
assert.strictEqual(G3.groundHit(G3.camera(Object.assign({}, base, { pitch: 0.25 })), S, 320, 2, 4000), null);
console.log('  ✅ 射線找地面（各角度來回一致、天空回 null）PASS');

// 6. 旋轉：轉半圈（yaw+π）原本在後面个樹變前面，景深順序顛倒
const front = G3.plotToWorld(5000, 8500), back = G3.plotToWorld(5000, 1500); // py 大＝近
const zOf = (yaw, w) => G3.project(G3.camera(Object.assign({}, base, { yaw })), w.x, w.y, G3.heightAt(S, w.x, w.y)).zc;
assert.ok(zOf(0, front) < zOf(0, back), 'yaw=0：front 較近');
assert.ok(zOf(Math.PI, front) > zOf(Math.PI, back), 'yaw=π：front 變較遠，後面个樹轉出來');
console.log('  ✅ 旋轉換邊（被擋著个樹轉得出來）PASS');

// 7. 地塊平台：樹腳下攤平，毋會被起伏埋著；平台外毋受影響；過渡連續
{
  const R = 46, c = { x: 380, y: 250 }; // 山谷外緣、起伏較大
  const pad = { x: c.x, y: c.y, z: G3.heightAt(S, c.x, c.y) };
  assert.strictEqual(G3.heightWithPads(S, [pad], c.x, c.y, R), pad.z, '中心不變');
  assert.strictEqual(G3.heightWithPads(S, [pad], c.x + R + 1, c.y, R), G3.heightAt(S, c.x + R + 1, c.y), '平台外不變');
  // 平台內最大高低差 ≤ 原地形
  let rawSpan = 0, padSpan = 0, rawMin = 1e9, rawMax = -1e9, pMin = 1e9, pMax = -1e9;
  for (let a = 0; a < 6.28; a += 0.2) for (let r = 0; r <= R * 0.7; r += 6) {
    const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r, h0 = G3.heightAt(S, x, y), h1 = G3.heightWithPads(S, [pad], x, y, R);
    rawMin = Math.min(rawMin, h0); rawMax = Math.max(rawMax, h0); pMin = Math.min(pMin, h1); pMax = Math.max(pMax, h1);
  }
  assert.ok(pMax - pMin <= rawMax - rawMin + 1e-9, '攤平後起伏較小');
  // 連續：相鄰點高度差有限
  let prev = G3.heightWithPads(S, [pad], c.x - R - 10, c.y, R), maxStep = 0;
  for (let x = c.x - R - 10; x <= c.x + R + 10; x += 1) { const h = G3.heightWithPads(S, [pad], x, c.y, R); maxStep = Math.max(maxStep, Math.abs(h - prev)); prev = h; }
  assert.ok(maxStep < 4, '過渡平滑（最大單步 ' + maxStep.toFixed(2) + '）');
  // 射線找地面：用平台高度函式也一致
  const hfn = (x, y) => G3.heightWithPads(S, [pad], x, y, R), cm = G3.camera(Object.assign({}, base, { yaw: 1.1, pitch: 0.4, tx: c.x, ty: c.y }));
  const p = G3.project(cm, c.x + 20, c.y - 15, hfn(c.x + 20, c.y - 15)), hit = G3.groundHit(cm, hfn, p.x, p.y, 4000);
  assert.ok(Math.hypot(hit.x - (c.x + 20), hit.y - (c.y - 15)) < 4);
  console.log('  ✅ 地塊平台（中心不變、平台外不變、攤平、平滑、射線一致）PASS');
}

// 8. 時間光影：日出日落方向、夜裡月亮、暗色主題永遠夜
{
  const noon = G3.sunState(12, false), morning = G3.sunState(7, false), evening = G3.sunState(17.5, false), night = G3.sunState(23, false), dk = G3.sunState(12, true);
  assert.ok(noon.elev > 0.95 && noon.sky === 'day' && !noon.night, '正午太陽高');
  assert.ok(morning.dir[0] > 0.5 && evening.dir[0] < -0.5, '東升西落');
  assert.ok(morning.warm > 0.3 && evening.warm > 0.3 && noon.warm < 0.1, '晨昏偏暖');
  assert.ok(night.night && night.sky === 'night' && night.light < noon.light, '夜裡光較弱');
  assert.ok(dk.night && dk.dir[2] > 0, '暗色主題：夜晚个月亮在天上');
  for (let h = 0; h < 24; h += 0.5) { const s = G3.sunState(h, false); assert.ok(Math.abs(Math.hypot(...s.dir) - 1) < 1e-9 && s.light > 0.5 && s.light <= 1.2); }
  assert.ok(G3.sunState(24, false).dir.every((v, i) => Math.abs(v - G3.sunState(0, false).dir[i]) < 1e-9), '24 點等於 0 點');
  console.log('  ✅ 時間光影（東升西落、晨昏暖色、夜月亮、暗色主題）PASS');
}
// 9. 茶園梯田、地面裝飾
{
  let tea = 0, total = 0;
  for (let x = -900; x <= 900; x += 30) for (let y = -900; y <= 900; y += 30) { total++; if (G3.teaPatch(S, x, y, G3.valleyMask(x, y)) > 0.5) tea++; }
  assert.ok(tea > 20 && tea < total * 0.5, '丘陵有成塊茶園（' + tea + '／' + total + '）');
  assert.strictEqual(G3.teaPatch(S, 0, 0, 0), 0, '山谷中央毋係茶園');
  let ones = 0; for (let h = 0; h < 5.5; h += 0.1) if (G3.terraceBand(h) > 0.99) ones++;
  assert.ok(ones > 10 && G3.terraceBand(5.4) < 0.5 || G3.terraceBand(2.9) < 0.5, '梯田有茶欉列摎田埂');
  const types = {}; let overWater = 0, n = 0;
  for (let i = -20; i <= 20; i++) for (let j = -20; j <= 20; j++) {
    const d = G3.decorAt(S, i, j, 60); n++;
    if (!d) continue;
    types[d.type] = (types[d.type] || 0) + 1;
    if (G3.isWater(S, d.x, d.y)) overWater++;
    assert.deepStrictEqual(d, G3.decorAt(S, i, j, 60), '確定性');
    if (d.type === 'reed') { const wd = G3.waterDist(S, d.x, d.y); assert.ok(wd > 0 && wd < 27, '水草在水邊'); }
  }
  assert.strictEqual(overWater, 0, '水裡毋會有裝飾');
  ['rock', 'tuft', 'flower', 'reed'].forEach((k) => assert.ok(types[k] > 3, k + ' 有出現（' + types[k] + '）'));
  console.log('  ✅ 茶園梯田摎地面裝飾（確定性、毋在水裡、水草在溪邊、各種類都有）PASS');
}

// 11. 重生地圖多樣性：80 個種子涵蓋所有 8 種外圍輪廓（含無山平原／海灣／單側山／走廊／馬蹄谷）、4 種水系、5 種起伏，且全部符合約束
{
  const seenV = new Set(), seenW = new Set(), seenB = new Set();
  const waterCentroids = [], masks = [];
  for (let i = 1; i <= 80; i++) {
    const sd = i * 977 + 13;
    const meta = G3.terrainMeta(sd);
    seenV.add(meta.vType); seenW.add(meta.wType); seenB.add(meta.bType);
    let maxIn = 0, waterN = 0, wxSum = 0, wySum = 0;
    for (let x = -300; x <= 300; x += 30) for (let y = -300; y <= 300; y += 30) maxIn = Math.max(maxIn, Math.abs(G3.heightAt(sd, x, y)));
    assert.ok(maxIn < 40, `seed ${sd} (${meta.vType}/${meta.wType}/${meta.bType}) 山谷中央和緩（${maxIn.toFixed(1)}）`);
    let maxOut = 0; for (let a = 0; a < 6.28; a += 0.25) maxOut = Math.max(maxOut, G3.heightAt(sd, Math.cos(a) * 1400, Math.sin(a) * 1400));
    assert.ok(maxOut > 100, `seed ${sd} (${meta.vType}) 外圍有山或遠丘（${maxOut.toFixed(1)}）`);
    for (let y = -450; y <= 450; y += 15) for (let x = -450; x <= 450; x += 15) if (G3.isWater(sd, x, y)) { waterN++; wxSum += x; wySum += y; }
    assert.ok(waterN > 20, `seed ${sd} (${meta.wType}) 山谷內有水域（${waterN}）`);
    waterCentroids.push([wxSum / waterN, wySum / waterN]);
    masks.push(G3.valleyMask(700, 0, sd) - G3.valleyMask(0, 700, sd));
    if (meta.vType === 'plains') assert.strictEqual(G3.ridgeFactor(sd, 0), 0, '平原無遠山剪影');
    if (['oneside', 'seaside', 'cove', 'corridor'].includes(meta.vType)) {
      let minRf = 1; for (let b = 0; b < 6.28; b += 0.2) minRf = Math.min(minRf, G3.ridgeFactor(sd, b));
      assert.ok(minRf < 0.2, `${meta.vType} 至少有一個開闊方向無遠山（minRf=${minRf.toFixed(2)}）`);
    }
  }
  assert.strictEqual(seenV.size, 8, '涵蓋全部 8 種盆地輪廓原型：' + [...seenV].join(','));
  assert.strictEqual(seenW.size, 4, '涵蓋全部 4 種水系原型：' + [...seenW].join(','));
  assert.strictEqual(seenB.size, 5, '涵蓋全部 5 種盆內起伏模式：' + [...seenB].join(','));
  assert.ok(waterCentroids.some((c) => Math.abs(c[1]) > 30), '小溪重心非永遠貼在南北對稱軸上');
  assert.ok(Math.max(...masks) - Math.min(...masks) > 0.15, '盆地輪廓隨種子改變方向');
  console.log('  ✅ 重生地圖多樣性（8 種輪廓 × 4 種水系 × 5 種起伏，80 種子全過）PASS');
}

// 10. 樹个影子：倒向光線反方向、日頭低拉長、夜裡較淡、種子無投影、階段愈大腳下影愈大
{
  const noon = G3.sunState(12, false), gold = G3.sunState(17.5, false), morning = G3.sunState(7, false), night = G3.sunState(23, false);
  const sNoon = G3.shadowParams(noon, 4), sGold = G3.shadowParams(gold, 4), sMorn = G3.shadowParams(morning, 4), sNight = G3.shadowParams(night, 4);
  assert.ok(sGold.len > sNoon.len * 2, '黃昏影子拉長（' + sGold.len.toFixed(0) + ' vs 正午 ' + sNoon.len.toFixed(0) + '）');
  assert.ok(sGold.dx > 0.5 && sMorn.dx < -0.5, '傍晚太陽在西、影子倒向東；早上相反');
  assert.ok(Math.abs(Math.hypot(sGold.dx, sGold.dy) - 1) < 1e-9, '方向係單位向量');
  assert.ok(sNight.aCast < sNoon.aCast && sNight.aContact < sNoon.aContact, '夜裡較淡');
  assert.strictEqual(G3.shadowParams(noon, 0).len, 0, '種子無投影');
  assert.strictEqual(G3.shadowParams(noon, 1).aCast, 0);
  assert.ok(G3.shadowParams(noon, 5).rContact > G3.shadowParams(noon, 0).rContact, '大樹腳下影較大');
  for (let h = 0; h < 24; h += 0.5) for (let st = 0; st < 6; st++) { const sp = G3.shadowParams(G3.sunState(h, false), st); assert.ok(Number.isFinite(sp.len) && sp.len >= 0 && sp.len <= 150 && sp.aContact > 0 && sp.aCast >= 0 && sp.aCast < 0.5); }
  console.log('  ✅ 樹个影子（方向、長短、夜裡、階段）PASS');
}

console.log('✅ garden_3d_test 全部通過');

// 拖曳轉向：抓著世界拖。實測投影——向右拖（dx>0）後，指標底下个近景地面（畫面下半部）要往右走；往左拖要往左走
{
  const W = 800, H = 500, seed = 1, base = { yaw: 0.35, pitch: 0.5, dist: 780, tx: 0, ty: 0, w: W, h: H, seed };
  const camAt = (yaw) => G3.camera(Object.assign({}, base, { yaw }));
  const c0 = camAt(base.yaw);
  for (const [px, py] of [[W / 2, H * 0.8], [W * 0.3, H * 0.75], [W * 0.7, H * 0.9]]) { // 畫面下半部、指標會碰著个位置
    const hit = G3.groundHit(c0, seed, px, py, 5000);
    assert.ok(hit, '下半部看得著地面');
    const p0 = G3.project(c0, hit.x, hit.y, G3.heightAt(seed, hit.x, hit.y));
    for (const dx of [60, -60]) {
      const c1 = camAt(base.yaw + G3.dragYaw(dx)), p1 = G3.project(c1, hit.x, hit.y, G3.heightAt(seed, hit.x, hit.y));
      assert.ok((p1.x - p0.x) * dx > 0, `拖 ${dx}px：指標底下地面 x ${p0.x.toFixed(1)}→${p1.x.toFixed(1)} 愛同方向`);
    }
  }
  // 兩指轉動个慣例：手指（螢幕上）順時針轉＝世界順時針轉。俯視（pitch 接近垂直）右邊个點往下走＝順時針；v3.rotate(-dAng) 个 dyaw 為負
  const top = (yaw) => G3.camera({ yaw, pitch: 1.38, dist: 780, tx: 0, ty: 0, w: W, h: H, seed }), t0 = top(0.35), tr = { x: t0.r.x * 150, y: t0.r.y * 150 };
  const z = G3.heightAt(seed, tr.x, tr.y), q0 = G3.project(t0, tr.x, tr.y, z), q1 = G3.project(top(0.35 - 0.1), tr.x, tr.y, z);
  assert.ok(q1.y > q0.y, '順時針手勢（dyaw<0）：畫面右邊个點往下走');
  console.log('  ✅ 拖曳轉向（抓著世界、實測投影）PASS');
}
