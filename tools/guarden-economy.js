#!/usr/bin/env node
// 經濟一覽產生器：讀 js/garden/garden-catalog.js（唯一真相）＋ js/garden/garden-data.js 个真實規則，
// 產生 docs/guarden-economy.md（樹種表、來源→出口流向、模擬天數）。毋要手改產出个 md；改數值就改 catalog，重跑：
//   node tools/guarden-economy.js            # 寫入 docs/guarden-economy.md
//   node tools/guarden-economy.js --check    # 淨檢查 md 有無過時（有差就 exit 1）
//   node tools/guarden-economy.js --questions=16,32,48 --seeds=101
// 模擬直接用真實个帳本操作（emptyState／buy／plant／harvest／applyUnlocks），規則改了模擬自動跟著變。
'use strict';
const fs = require('fs');
const path = require('path');
const CAT = require('../js/garden/garden-catalog.js');
const G = require('../js/garden/garden-data.js');

const arg = (name, dflt) => { const m = process.argv.find((a) => a.indexOf('--' + name + '=') === 0); return m ? m.split('=')[1] : dflt; };
const QUESTIONS = String(arg('questions', '16,32,48')).split(',').map(Number).filter((n) => n > 0);
const SEED_COUNT = Number(arg('seeds', 101));
const MAX_DAYS = 365;
const START = new Date(Date.UTC(2026, 11, 1)); // 模擬開始日（固定，產出才會穩定）：2026-12-01
const OUT = path.join(__dirname, '..', 'docs', 'guarden-economy.md');

function dayStr(i) { const d = new Date(START.getTime() + i * 86400000); return d.toISOString().slice(0, 10); }
function monthOf(i) { return new Date(START.getTime() + i * 86400000).getUTCMonth() + 1; }

// 模擬一個人：每日 q 題到期復習 → floor(q / reviewPer) 滴；策略（固定，方便比較）：
//   1) 已種柿樹就先淋柿樹，淋到第一次收成為止；2) 有樹仁（解鎖贈送）就種，水夠就換相思樹仁種到 SIM.plotsTarget 塊；3) 種滿以後，剩个水淋其他樹，打子就收（種滿以前水留等換樹仁）。
function simulate(q, seed) {
  const s = G.emptyState(dayStr(0), seed), dev = 'sim';
  const perDay = Math.floor(q / CAT.DROPS.reviewPer);
  const res = { treesDay: null, persimmonUnlockDay: null, persimmonHarvestDay: null, firstHarvestDay: null, harvests: 0 };
  let seq = 0;
  const bank = () => G.derive(s).rawBank;
  function pourInto(id, want) { // 同 G.pour 个效果，一次淋多滴（避免每滴都重算）
    s.spent[id] = s.spent[id] || {};
    s.spent[id][dev] = (s.spent[id][dev] || 0) + want;
  }
  function growAndHarvest(day, kindFirst) {
    let guard = 0;
    while (guard++ < 200) {
      const d = G.derive(s);
      if (d.rawBank < 1) return;
      const cand = d.plots.filter((p) => !kindFirst || p.k === kindFirst);
      if (!cand.length) return;
      // 打子矣先收
      const ripe = cand.filter((p) => p.stage >= 5)[0];
      if (ripe) {
        G.harvest(s, ripe.id, Date.parse(dayStr(day)));
        res.harvests++;
        if (res.firstHarvestDay === null) res.firstHarvestDay = day + 1;
        if (ripe.k === 'persimmon' && res.persimmonHarvestDay === null) res.persimmonHarvestDay = day + 1;
        continue;
      }
      const t = cand.sort((a, b) => b.p - a.p)[0]; // 最接近打子个先淋
      const need = CAT.species(t.k).stages[5] - t.p;
      pourInto(t.id, Math.min(need, d.rawBank));
    }
  }
  for (let day = 0; day < MAX_DAYS; day++) {
    G.setEarned(s, dayStr(day), perDay);
    G.applyUnlocks(s, monthOf(day), dayStr(day));
    let d = G.derive(s);
    if (res.persimmonUnlockDay === null && d.unlocked.indexOf('persimmon') >= 0) res.persimmonUnlockDay = day + 1;
    // 收成已打子个（有水無水都收：收成毋花水）
    d.plots.filter((p) => p.stage >= 5).forEach((p) => {
      G.harvest(s, p.id, Date.parse(dayStr(day))); res.harvests++;
      if (res.firstHarvestDay === null) res.firstHarvestDay = day + 1;
      if (p.k === 'persimmon' && res.persimmonHarvestDay === null) res.persimmonHarvestDay = day + 1;
    });
    // 1) 柿樹先淋（淨到第一次收著柿仔為止，之後照一般流程；毋這樣水會全部流去柿樹，永遠種毋滿）
    if (res.persimmonHarvestDay === null) growAndHarvest(day, 'persimmon');
    // 2) 種樹仁（贈送个、換个），到目標塊數
    for (let guard = 0; guard < 60; guard++) {
      d = G.derive(s);
      const persimmonSeed = (d.seeds.persimmon || 0) > 0 && d.plots.length < G.MAX_PLOTS; // 柿樹樹仁（贈送个）毋受種滿 12 塊限制，照種
      if (d.plots.length >= CAT.SIM.plotsTarget && !persimmonSeed) break;
      const have = Object.keys(d.seeds).filter((k) => d.seeds[k] > 0).sort((a, b) => (a === 'persimmon' ? -1 : b === 'persimmon' ? 1 : a < b ? -1 : 1))[0];
      if (!have) { if (!G.buy(s, 'common', CAT.SPECIES.common.price, dev)) break; continue; }
      seq++;
      if (!G.plant(s, have, 'S' + seq, d.plots.length, 30, null, Date.parse(dayStr(day)))) break;
      G.applyUnlocks(s, monthOf(day), dayStr(day));
    }
    d = G.derive(s);
    if (res.treesDay === null && d.plots.length >= CAT.SIM.plotsTarget) res.treesDay = day + 1;
    if (res.persimmonUnlockDay === null && d.unlocked.indexOf('persimmon') >= 0) res.persimmonUnlockDay = day + 1;
    // 3) 地種滿矣，剩个水淋其他樹（未種滿以前，水留等換樹仁）
    if (G.derive(s).plots.length >= CAT.SIM.plotsTarget) growAndHarvest(day, null);
    if (res.treesDay !== null && res.persimmonHarvestDay !== null) break;
  }
  return res;
}

function stats(arr) { // arr 內可有 null（MAX_DAYS 內毋到）
  const ok = arr.filter((x) => x !== null).sort((a, b) => a - b);
  const pick = (p) => (ok.length ? ok[Math.min(ok.length - 1, Math.floor(p * ok.length))] : null);
  return { n: arr.length, reached: ok.length, min: ok[0] === undefined ? null : ok[0], p50: pick(0.5), p90: pick(0.9), max: ok.length ? ok[ok.length - 1] : null };
}
const fmt = (x) => (x === null ? '—' : String(x));

function build() {
  const L = [];
  const sp = CAT.SPECIES, tiers = CAT.TIERS;
  L.push('# Guarden 庭院經濟一覽');
  L.push('');
  L.push('> 這份由 `node tools/guarden-economy.js` 從 `js/garden/garden-catalog.js` 產生，**毋好手改**；改數值就改 catalog 再重跑。樹種、物品个名稱係中文暫名，客話名愛另外查證，毋好手打。');
  L.push('');
  L.push('## 一、入帳（學習 → 水滴）');
  L.push('');
  L.push('| 來源 | 幾多換 1 滴 |');
  L.push('|---|---|');
  L.push('| 到期復習（答題） | ' + CAT.DROPS.reviewPer + ' 題 |');
  L.push('| 新詞（答題） | ' + CAT.DROPS.newPer + ' 題 |');
  L.push('| 音檔完整播完 | ' + CAT.DROPS.audioPer + ' 擺 |');
  L.push('');
  L.push('## 二、級別');
  L.push('');
  L.push('| 級別 | 樹仁價錢（滴） | 解鎖抽籤權重 |');
  L.push('|---|---|---|');
  Object.keys(tiers).forEach((t) => L.push('| ' + t + ' | ' + tiers[t].price + ' | ' + tiers[t].weight + ' |'));
  L.push('');
  L.push('## 三、樹種');
  L.push('');
  L.push('| id | 暫名 | 級別 | 價錢 | 階段門檻（落泥、生筍、樹秧、大樹、開花、打子） | 一輪滴數 | 收成物品 | 限定月份 |');
  L.push('|---|---|---|---|---|---|---|---|');
  Object.keys(sp).forEach((id) => {
    const x = sp[id];
    L.push('| `' + id + '` | ' + x.name + ' | ' + x.tier + ' | ' + x.price + ' | ' + x.stages.join('、') + ' | ' + CAT.cycleOf(x) + ' | ' + CAT.itemsOf(x).map((it) => CAT.ITEMS[it].name + '（`' + it + '`）').join('、') + ' | ' + (x.months ? x.months.join('、') + ' 月' : '全年') + ' |');
  });
  L.push('');
  L.push('一輪滴數＝打子門檻 − 大樹門檻：收成後樹退回大樹，再淋這多滴又打子。每次有效收成，樹種个收成物品各得 1 个，另外共通材料「' + Object.keys(CAT.HARVEST_EXTRA).map((k) => CAT.ITEMS[k].name + ' ×' + CAT.HARVEST_EXTRA[k]).join('、') + '」。');
  L.push('');
  L.push('## 四、物品與流向');
  L.push('');
  L.push('「流向」＝這個物品從哪來、拿去做啥。place＝做得直接放進庭院；glow＝傍晚起發光（畫面係 G1b-2）。');
  L.push('');
  L.push('| id | 暫名 | 屬性 | 來源 | 用途 |');
  L.push('|---|---|---|---|---|');
  const flags = (it) => [it.place ? 'place' : '', it.glow ? 'glow' : ''].filter(Boolean).join('、') || '—';
  Object.keys(CAT.ITEMS).forEach((id) => {
    const src = [];
    const fromSp = Object.keys(sp).filter((k) => CAT.itemsOf(sp[k]).indexOf(id) >= 0).map((k) => sp[k].name);
    if (fromSp.length) src.push('收成：' + fromSp.join('、'));
    if (CAT.HARVEST_EXTRA[id]) src.push('每次收成 ×' + CAT.HARVEST_EXTRA[id]);
    Object.keys(CAT.RECIPES).filter((r) => CAT.RECIPES[r].out[id]).forEach((r) => src.push((CAT.RECIPES[r].kind === 'process' ? '加工' : '合成') + '「' + r + '」'));
    if (CAT.BIG.prizes.some((z) => z.kind === 'wood') && id === 'wood') src.push('大粒獎品');
    if (CAT.BIG.prizes.some((z) => z.kind === 'same') && fromSp.length) src.push('大粒獎品（同種物品）');
    if (id.indexOf('local_') === 0) src.push('腔別學習（腔碼 ' + id.slice(6) + '）');
    const use = Object.keys(CAT.RECIPES).filter((r) => CAT.RECIPES[r].in[id]).map((r) => '「' + r + '」×' + CAT.RECIPES[r].in[id]);
    if (CAT.ITEMS[id].place) use.push('放置');
    L.push('| `' + id + '` | ' + CAT.ITEMS[id].name + ' | ' + flags(CAT.ITEMS[id]) + ' | ' + (src.join('；') || '—') + ' | ' + (use.join('；') || '—') + ' |');
  });
  L.push('');
  L.push('### 配方（加工、合成）');
  L.push('');
  L.push('記在共用合成紀錄 `guarden.crafts`（`js/guarden/crafts.js`）：材料做个當下就扣，產出等 wait 期滿正算進倉庫。');
  L.push('');
  L.push('| 配方 id | 種類 | 材料 | 產出 | 等待 | 限定月份 |');
  L.push('|---|---|---|---|---|---|');
  const fmtItems = (m) => Object.keys(m).map((k) => CAT.ITEMS[k].name + ' ×' + m[k]).join('＋');
  const fmtWait = (ms) => (ms === 0 ? '無' : ms % CAT.DAY_MS === 0 ? ms / CAT.DAY_MS + ' 天' : ms / 3600000 + ' 小時');
  Object.keys(CAT.RECIPES).forEach((id) => {
    const r = CAT.RECIPES[id];
    L.push('| `' + id + '` | ' + (r.kind === 'process' ? '加工' : '合成') + ' | ' + fmtItems(r.in) + ' | ' + fmtItems(r.out) + ' | ' + fmtWait(r.wait) + ' | ' + (r.months ? r.months.join('、') + ' 月' : '全年') + ' |');
  });
  L.push('');
  L.push('### 大粒開獎');
  L.push('');
  const totalW = CAT.BIG.prizes.reduce((a, z) => a + z.w, 0);
  L.push('每次有效收成有 1/' + Math.round(1 / CAT.BIG.p) + ' 个機會係「大粒」（`hash(rid, 地塊, 輪次)` 確定性，兩台裝置共樣）；切開正開獎，獎品由同一組 hash 抽。');
  L.push('');
  L.push('| 獎品 | 內容 | 權重 | 機率 |');
  L.push('|---|---|---|---|');
  const prizeName = { seed: () => '已解鎖樹種个樹仁 1 粒', drops: (z) => '水 ' + z.n + ' 滴', same: (z) => '該樹種个物品 ×' + z.n, wood: (z) => '柴 ×' + z.n };
  CAT.BIG.prizes.forEach((z) => L.push('| ' + z.kind + ' | ' + prizeName[z.kind](z) + ' | ' + z.w + ' | ' + (z.w / totalW * 100).toFixed(1) + '% |'));
  L.push('');
  L.push('### 腔別名產');
  L.push('');
  L.push('某腔每 ' + CAT.LOCAL.per + ' 擺學習（音檔完整播完、答題，由學習事件層帶腔碼，記在帳本 `dlx`）得 1/' + CAT.LOCAL.frag + ' 个該腔名產（一片），' + CAT.LOCAL.frag + ' 片＝ 1 个；整數進倉庫，餘數顯示為碎片。腔碼：' + CAT.LOCAL.codes.map((c) => '`' + c + '`（' + CAT.ITEMS['local_' + c].name + '）').join('、') + '。名產名稱暫名，內容待查證。');
  L.push('');
  L.push('## 五、解鎖觸發');
  L.push('');
  L.push('每個觸發達成就抽一次新樹種（從還無解鎖、本月抽得著个樹種，依級別權重，`hash(地圖種子, 觸發id)` 確定性），送 1 粒該樹種樹仁；每個觸發淨抽一次。');
  L.push('');
  L.push('| 觸發 id | 條件 |');
  L.push('|---|---|');
  const what = { plant: (n) => '庭院裡肚有 ' + n + ' 塊地（含起始地）', ripe: () => '任一欉樹第一次打子', harv: (n) => '累積收成 ' + n + ' 次' };
  CAT.TRIGGERS.forEach((t) => L.push('| `' + t.id + '` | ' + what[t.kind](t.n) + ' |'));
  L.push('');
  L.push('## 六、來源 → 出口');
  L.push('');
  L.push('```mermaid');
  L.push('flowchart LR');
  L.push('  A[學習：復習／新詞／音檔] -->|每 ' + CAT.DROPS.reviewPer + '／' + CAT.DROPS.newPer + '／' + CAT.DROPS.audioPer + ' 換 1 滴| B[水缸]');
  L.push('  B -->|淋水| C[樹：落泥→打子]');
  L.push('  B -->|' + tiers.common.price + '～' + tiers.epic.price + ' 滴換 1 粒| D[樹仁]');
  L.push('  D -->|種下去| C');
  L.push('  C -->|打子後收成，退回大樹再長| E[倉庫：物品]');
  L.push('  C -->|種棵數／打子／收成數| F[解鎖觸發]');
  L.push('  F -->|抽新樹種，送 1 粒樹仁| D');
  L.push('  C -->|每次收成 1/' + Math.round(1 / CAT.BIG.p) + ' 大粒，切開有獎| H[開獎：樹仁／水／物品／柴]');
  L.push('  H --> E');
  L.push('  E -->|加工（可能要等）／合成| I[加工品、裝飾]');
  L.push('  I --> E');
  L.push('  E -->|放置| J[庭院裡个裝飾]');
  L.push('  K[腔別學習：音檔播完、答題] -->|每 ' + CAT.LOCAL.per + ' 擺 1/' + CAT.LOCAL.frag + ' 片| L[腔別名產]');
  L.push('  L --> E');
  L.push('```');
  L.push('');
  L.push('出口有四個：淋水（長樹、收成）、換樹仁（多一塊地）、加工與合成（用掉材料）、放置裝飾。水缸入帳無上限，所以出口要夠，珍稀樹就係長期吃水个地方。');
  L.push('');
  L.push('## 七、模擬');
  L.push('');
  L.push('**假設**：每日答 q 題到期復習（無新詞、無音檔），每日入帳 floor(q / ' + CAT.DROPS.reviewPer + ') 滴；每日都有來。策略固定：柿樹（若已解鎖）先淋到第一次收成；有樹仁就種；水夠就換相思樹仁種到 ' + CAT.SIM.plotsTarget + ' 塊地（含起始地）；種滿以後剩个水淋其他樹、打子就收（未種滿以前，水留等換樹仁）。從 ' + dayStr(0) + ' 開始，上限 ' + MAX_DAYS + ' 日。');
  L.push('解鎖係隨機个（取決於地圖種子），所以用 ' + SEED_COUNT + ' 個地圖種子（1～' + SEED_COUNT + '）各模擬一次，列「最快／中位數／第 90 百分位／最慢」，毋到上限个算「未達成」。');
  L.push('');
  L.push('| 每日復習題數 | 每日水滴 | 指標 | 最快 | 中位數 | P90 | 最慢 | 上限內達成 |');
  L.push('|---|---|---|---|---|---|---|---|');
  QUESTIONS.forEach((q) => {
    const runs = [];
    for (let sd = 1; sd <= SEED_COUNT; sd++) runs.push(simulate(q, sd));
    const rows = [
      ['種滿 ' + CAT.SIM.plotsTarget + ' 塊地', runs.map((r) => r.treesDay)],
      ['解鎖柿樹', runs.map((r) => r.persimmonUnlockDay)],
      ['第一次收到柿仔', runs.map((r) => r.persimmonHarvestDay)],
      ['第一次收成（任何樹）', runs.map((r) => r.firstHarvestDay)]
    ];
    rows.forEach((row, i) => {
      const st = stats(row[1]);
      L.push('| ' + (i === 0 ? q : '') + ' | ' + (i === 0 ? Math.floor(q / CAT.DROPS.reviewPer) : '') + ' | ' + row[0] + ' | ' + fmt(st.min) + ' | ' + fmt(st.p50) + ' | ' + fmt(st.p90) + ' | ' + fmt(st.max) + ' | ' + st.reached + '／' + st.n + ' |');
    });
  });
  L.push('');
  L.push('「—」＝上限內毋曾達成。數字單位係日。');
  L.push('');
  return L.join('\n');
}

const md = build();
if (process.argv.indexOf('--check') >= 0) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (cur !== md) { console.error('docs/guarden-economy.md 過時，請重跑 node tools/guarden-economy.js'); process.exit(1); }
  console.log('docs/guarden-economy.md 係最新');
} else {
  fs.writeFileSync(OUT, md);
  console.log('已寫入 ' + path.relative(process.cwd(), OUT));
}
