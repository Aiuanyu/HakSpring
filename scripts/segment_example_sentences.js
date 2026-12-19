#!/usr/bin/env node
/**
 * scripts/segment_example_sentences.js
 * 例句斷詞（看板 C1 階段 4「例句斷詞＋字卡排序」）：
 *   用蘿蔓生菜（js/romaine-auto.js）个 Trie＋Viterbi，離線將認證摎教典各腔例句整批斷好，
 *   產出 data/segmented/<腔級>.json（四基、教典四…），分遊戲个字卡排序題（題型 o）用。
 *
 * 用法：node scripts/segment_example_sentences.js [--out data/segmented] [--only 115四基,教典四] [--report path.md]
 * 改過斷詞結果，記得升 js/game/question-gen.js 个 SENTENCE_CARDS_VERSION。
 *
 * 句仔處理流程（摎例句標詞題 getReadMarkCandidates 共樣个切法，翻譯行數正對得著）：
 *   1. 例句欄照 <br>／換行切行，記行號 l（對翻譯第幾行）
 *   2. cleanExampleSentence（去「例如：」、引號並列片語拆句），再照 <br> 切做幾句，記 p
 *   3. 主寫法：括號（）裡肚个並列寫法、饒平卓蘭桃園變體、教典華語注解全部拿忒
 *   4. 毋像句仔个毋收（記在 skipped）：有英數字、序號開頭、括號毋成對、淨係「A、B、C」詞表
 *   5. 這條詞自家个詞目當做「本詞」（openBookMap）傳分引擎，確保佢斷做一隻字卡
 */
'use strict';

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');

function parseArgs(argv) {
  const args = { out: 'data/segmented', only: null, report: null };
  for (let i = 2; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--out') args.out = argv[++i];
    else if (a === '--only') args.only = new Set(argv[++i].split(',').map((s) => s.trim()).filter(Boolean));
    else if (a === '--report') args.report = argv[++i];
  }
  return args;
}

// ---- 載入瀏覽器端程式（romaine-auto.js、variant-parser.js）到沙盒 ----
function makeSandbox() {
  const store = Object.create(null);
  const sandbox = {
    console,
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
    fetch: (url) => {
      const rel = String(url).replace(/^\.\//, '').replace(/\?.*$/, '');
      const abs = path.join(ROOT, rel);
      if (!fs.existsSync(abs)) {
        return Promise.resolve({ ok: false, status: 404, json: () => Promise.reject(new Error('Not found: ' + rel)) });
      }
      const text = fs.readFileSync(abs, 'utf8');
      return Promise.resolve({ ok: true, status: 200, json: () => Promise.resolve(JSON.parse(text)), text: () => Promise.resolve(text) });
    },
  };
  sandbox.window = sandbox;
  sandbox.globalThis = sandbox;
  vm.createContext(sandbox);
  for (const f of ['js/variant-parser.js', 'js/romaine-auto.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), sandbox, { filename: f });
  }
  return sandbox;
}

// ---- 來源清單 ----
const CERT_DIALECTS = { 四: 'xiien', 海: 'hoiliug', 大: 'taibu', 平: 'ngiaupin', 安: 'zhioon' };
const GIP_DIALECTS = { 四: 'xiien', 南: 'namxiian', 海: 'hoiliug', 大: 'taibu', 平: 'ngiaupin', 安: 'zhioon' };
const LEVELS = ['基', '初', '中', '中高', '高'];

function listSources() {
  const out = [];
  for (const [d, engine] of Object.entries(CERT_DIALECTS)) {
    for (const lv of LEVELS) {
      out.push({ id: `115${d}${lv}`, varName: `${d}${lv}`, file: `data/cert/115${d}${lv}.json`, engine, kind: 'cert' });
    }
  }
  for (const [d, engine] of Object.entries(GIP_DIALECTS)) {
    out.push({ id: `教典${d}`, varName: `教典${d}`, file: `data/gip/20261020-${d}.json`, engine, kind: 'gip' });
  }
  return out;
}

function parseCsvRows(text) {
  // 摎 romaine-auto.js 个 parseCsv 共樣規則（雙引號跳脫）
  const rows = [];
  let row = [];
  let field = '';
  let inQ = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQ) {
      if (ch === '"') {
        if (text[i + 1] === '"') { field += '"'; i++; } else inQ = false;
      } else field += ch;
    } else if (ch === '"') inQ = true;
    else if (ch === ',') { row.push(field); field = ''; }
    else if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (ch !== '\r') field += ch;
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  const header = rows.shift() || [];
  return rows.filter((r) => r.length > 1).map((r) => {
    const o = {};
    header.forEach((h, i) => { o[h] = r[i] || ''; });
    return o;
  });
}

const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2ebef}\u{f0000}-\u{10ffff}\ue000-\uf8ff]/u;
const PUNCT_ONLY_RE = /^[，。！？；：、「」『』〈〉《》（）()…—\s"'.,!?;:]+$/;

// 主寫法：括號裡肚个並列寫法／注解拿忒（巢狀括號由內向外拿）
function mainForm(s) {
  let out = s;
  for (let k = 0; k < 4; k++) {
    const next = out.replace(/（[^（）]*）|\([^()]*\)/g, '');
    if (next === out) break;
    out = next;
  }
  return out.replace(/\s+/g, '').trim();
}

function skipReason(raw, main) {
  if (!main || !CJK_RE.test(main)) return 'empty';
  if (/[A-Za-z0-9０-９Ａ-Ｚａ-ｚ]/.test(main)) return 'latin';
  if (/^\s*\d+[.．、]/.test(raw)) return 'numbered';
  if (/[（）()]/.test(main)) return 'paren';
  if (/[【】]/.test(main)) return 'bracket';
  if (main.includes('、') && !/[。！？!?]$/.test(main) && !/[，；]/.test(main)) return 'list';
  if (/[…⋯]|\.\.\./.test(main)) return 'ellipsis';
  return '';
}

function headwordBook(word) {
  const raw = String(word || '').replace(/【.*?】/g, '').replace(/（.*?）|\(.*?\)/g, '');
  const m = new Map();
  for (const h of raw.split(/[、／/]/).map((x) => x.trim()).filter((x) => x && CJK_RE.test(x) && !x.includes('…'))) {
    if ([...h].length >= 2) m.set(h, []);
  }
  return m;
}

// 人工校對過个例句（蘿蔓生菜黃金語料，data/romaine/verified_sentences.json）：逐字攤開讀音，
// 例句个主寫法在裡肚尋得著就用人工讀音（平哥 20261219：審過个毋斜體、有大寫个音節毋抹平）
function loadVerifiedSyllables() {
  const file = path.join(ROOT, 'data/romaine/verified_sentences.json');
  if (!fs.existsSync(file)) return [];
  const out = [];
  for (const it of JSON.parse(fs.readFileSync(file, 'utf8')).items || []) {
    const dialect = (it.cert_ref && it.cert_ref.dialect) || it.dialect || 'xiien';
    const chars = [];
    const syls = [];
    let ok = true;
    for (const tk of it.tokens || []) {
      if (tk.punct || tk.nonCjk || tk.comment) continue;
      const cs = Array.from(tk.han || '').filter((c) => CJK_RE.test(c));
      let ss = String(tk.hpp || '').trim().split(/\s+/).filter(Boolean);
      if (ss.length !== cs.length) ss = String(tk.hpp || '').trim().split(/[\s-]+/).filter(Boolean);
      if (ss.length !== cs.length) { ok = false; break; }
      chars.push(...cs);
      syls.push(...ss.map((x) => x.replace(/[.,!?;:"'()]+$/g, '')));
    }
    if (ok && chars.length) out.push({ dialect, cjk: chars.join(''), syls, status: it.status || 'verified' });
  }
  return out;
}

function findVerified(list, dialect, sentence) {
  const cjk = Array.from(sentence).filter((c) => CJK_RE.test(c)).join('');
  if (!cjk) return null;
  for (const v of list) {
    if (v.dialect !== dialect) continue;
    const at = v.cjk.indexOf(cjk);
    if (at >= 0) return { syls: v.syls.slice(at, at + cjk.length), status: v.status };
  }
  return null;
}

// 逐字讀音（摎句仔个諸夏字一對一）：引擎每隻詞个讀音拆做音節；
// 句首（頭一隻字、。！？後背頭一隻字）个大寫抹平，毋過詞庫本身就大寫个（專有名詞）留等（平哥 20261219）
function charSyllables(engine, toks, verified) {
  // 人工審過个句仔：音節照原樣（大寫毋抹平）。
  // 程式產生个：句首、引號後背自動加个大寫抹平；詞庫本身有大寫（專有名詞）正留。
  const syls = [];
  for (const tk of toks) {
    if (tk.isSpace || tk.isComment || tk.han === '\n') continue;
    if (tk.punct || PUNCT_ONLY_RE.test(tk.han)) continue;
    const cs = Array.from(tk.han || '').filter((c) => CJK_RE.test(c));
    if (!cs.length) continue;
    const ss = String(tk.hpp || '').trim().split(/\s+/).filter(Boolean);
    const fit = ss.length === cs.length && !tk.oov;
    const cands = (engine.lexicon && engine.lexicon.get(tk.han)) || [];
    const lexCap = cands.some((c) => /[A-ZÀ-ÖØ-Þ]/.test(String(c.hpp || '').normalize('NFC')));
    for (let k = 0; k < cs.length; k++) {
      let x = fit ? ss[k] : null;
      if (x && !lexCap) x = x.toLowerCase();
      syls.push(x);
    }
  }
  if (verified && verified.syls.length === syls.length) return verified.syls.slice();
  return syls;
}

async function main() {
  const args = parseArgs(process.argv);
  const sb = makeSandbox();
  const cleanExampleSentence = sb.cleanExampleSentence;
  const verifiedList = loadVerifiedSyllables();
  const engines = new Map();
  const getEngine = async (dialect) => {
    if (!engines.has(dialect)) {
      const e = new sb.RomaineAutoEngine();
      await e.init('.', dialect);
      engines.set(dialect, e);
    }
    return engines.get(dialect);
  };

  const outDir = path.resolve(ROOT, args.out);
  fs.mkdirSync(outDir, { recursive: true });
  const summary = [];
  const samples = [];

  for (const src of listSources()) {
    if (args.only && !args.only.has(src.id)) continue;
    const abs = path.join(ROOT, src.file);
    if (!fs.existsSync(abs)) continue;
    const engine = await getEngine(src.engine);
    const rows = parseCsvRows(JSON.parse(fs.readFileSync(abs, 'utf8')).content || '');
    const items = {};
    const stat = { src: src.id, rows: rows.length, lines: 0, kept: 0, skipped: {}, tokens: 0, oov: 0, singleOov: 0 };
    for (const r of rows) {
      const ex = r['例句'];
      if (!ex || !r['編號']) continue;
      const book = headwordBook(r['客家語']);
      const lines = ex.split(/<br\s*\/?>|\n/i).map((x) => x.trim());
      // 翻譯：行數對得齊就逐行，對毋齊用歸段（淨用來認專有名詞摎華客共用詞，毋顯示）
      const trLines = String(r['翻譯'] || '').split(/<br\s*\/?>|\n/i).map((x) => x.replace(/"/g, '').trim()).filter(Boolean);
      const trAligned = trLines.length === lines.length;
      const list = [];
      lines.forEach((line, l) => {
        if (!line) return;
        const cleaned = String(cleanExampleSentence(line.replace(/"/g, '').trim()) || '');
        cleaned.split(/<br\s*\/?>/i).forEach((part, p) => {
          const raw = part.trim();
          if (!raw) return;
          stat.lines++;
          const mainS = mainForm(raw);
          const why = skipReason(raw, mainS);
          if (why) { stat.skipped[why] = (stat.skipped[why] || 0) + 1; return; }
          const verified = findVerified(verifiedList, src.engine, mainS);
          const { cards: toks, syls } = segment(engine, mainS, book, mainForm(trAligned ? (trLines[l] || '') : trLines.join('')), verified);
          // 字卡用空白隔開存做一條字串（句仔主寫法本身無空白），省檔案大小
          const t = toks.map((x) => x.han).join(' ');
          const item = { t };
          // 羅馬字：逐張卡个音節（空白隔開），卡摎卡用 / 隔開，標點係空个；有字讀音對毋著就該張空
          let si = 0;
          const h = toks.map((x) => {
            const n = Array.from(x.han).filter((c) => CJK_RE.test(c)).length;
            if (x.punct || !n) return '';
            const part = syls.slice(si, si + n);
            si += n;
            return part.length === n && part.every(Boolean) ? part.join(' ') : '';
          });
          if (h.some(Boolean)) item.h = h.join('/');
          if (verified) item.v = verified.status === 'confirmed' ? 2 : 1;
          if (l) item.l = l;
          if (p) item.p = p;
          list.push(item);
          stat.kept++;
          for (const x of toks) {
            if (x.punct) continue;
            stat.tokens++;
            if (x.oov) { stat.oov++; if ([...x.han].length === 1) stat.singleOov++; }
          }
          samples.push({ src: src.id, id: r['編號'], word: r['客家語'], raw, toks });
        });
      });
      if (list.length) items[r['編號']] = list;
    }
    // 檔名用遊戲个腔級代號（dataVarName），遊戲照這載：data/segmented/四基.json、教典四.json
    const outFile = path.join(outDir, `${src.varName}.json`);
    fs.writeFileSync(outFile, JSON.stringify({ source: src.id, dialect: src.engine, items }) + '\n');
    summary.push(stat);
    console.error(`${src.id}: ${stat.kept}/${stat.lines} 句，${stat.tokens} 詞，OOV ${stat.oov}`);
  }
  if (args.report) writeReport(args.report, summary, samples);
}

// 斷一句：標點獨立做一隻；同一隻詞目（本詞）保證整隻
function segment(engine, s, book, tr = '', verified = null) {
  const toks = engine.segmentAndConvert(s, book.size ? book : null);
  const syls = charSyllables(engine, toks, verified);
  const out = [];
  for (const tk of toks) {
    if (tk.isSpace || tk.isComment || tk.han === '\n') continue;
    if (tk.punct || PUNCT_ONLY_RE.test(tk.han)) out.push({ han: tk.han, punct: true });
    else out.push({ han: tk.han, oov: Boolean(tk.oov), trust: tk.trust || '' });
  }
  // 字卡用个後處理（引擎斷得忒碎个所在）：
  //   1. 單獨一隻「仔」黏到前一隻詞（兜／仔 → 兜仔、硬硬樣／仔 → 硬硬樣仔）
  //   2. 相連兩隻共樣个單字合做疊字（聾／聾 → 聾聾、烏／烏 → 烏烏）
  //   3. 相連个數目字合做一隻（一／千 → 一千、兩／百 → 兩百）
  const NUM_RE = /^[一二三四五六七八九十百千萬億兩幾零〇]+$/u;
  const merged = [];
  for (const tk of out) {
    const prev = merged[merged.length - 1];
    if (prev && !prev.punct && !tk.punct) {
      if (tk.han === '仔' || (tk.han === prev.han && [...tk.han].length === 1) || (NUM_RE.test(prev.han) && NUM_RE.test(tk.han))) {
        prev.han += tk.han;
        prev.oov = prev.oov && tk.oov;
        prev.glued = true;
        continue;
      }
    }
    merged.push({ ...tk });
  }
  return { cards: mergeNames(mergeNumClassifier(merged), tr), syls };
}

// 平哥 20261219 決定：數詞＋量詞、「阿＋名」、專有名詞各合成一張卡
const NUM_ONLY_RE = /^[一二三四五六七八九十百千萬億兩幾零〇半]+$/u;
const CLASSIFIERS = new Set(Array.from('隻個儕條粒蕊頭領張本枝支擔袋碗杯口句擺下片間臺架部尾樣種堆斤箍塊對雙節層次點日年月輪步寸尺丈里包罐瓶盒套件首幅座棟坵甲分角銀到搭擎把坪餐垤封行串籠桶盤盆畦遍場陣駁站轉面頂葉'));
function mergeNumClassifier(list) {
  const out = [];
  for (const tk of list) {
    const prev = out[out.length - 1];
    if (prev && !prev.punct && !tk.punct && NUM_ONLY_RE.test(prev.han) && CLASSIFIERS.has(tk.han)) {
      prev.han += tk.han;
      prev.glued = true;
      continue;
    }
    out.push(tk);
  }
  return out;
}

const KIN = new Set(Array.from('伯叔姆公婆哥姊姐妹嫂舅妗姑姨爸媽爺嬤妹弟牯'));
// 這兜字毋會係專有名詞个一部分，華語翻譯對著也毋合：
//   虛詞、代名詞，加上第一輪斷詞單獨成卡超過 1000 擺个字（20261219 統計，人、多、看、講…），
//   無這條會合出「人用」「多人」「嘴講」這兜錯卡
const NAME_STOP = new Set(Array.from('个的仔吔哩啊咧喔哦呢無毋有在佢你𠊎我他她係是就也都去來到著等一了又還會愛要這該分同摎和與對從恁當盡較過正好不得兜吂乜斯嗄緊同大細上下'
  + '䀴一三上下个乜也了事人伯你佢來係個做像儕先兜全兩出分到加即厥去又同吔吾咧哦哩哪啊喊嗄在坐壞多大好學寫尋對尞就屋已年幾張得忒恁想愛打拿摎攏放敢斯新日時會月有條正歸毋水無煮生用異當盡看真知種等細緊聽肚若莫菜落著行討話該請講買賣走路車較轉逐這過還都錢開間阿隻項食驚𠊎'));
function mergeNames(list, tr) {
  // 「阿」＋名（＋伯叔姆…）：阿／豪 → 阿豪、阿／和／伯 → 阿和伯
  const out = [];
  for (let i = 0; i < list.length; i++) {
    const tk = list[i];
    const nx = list[i + 1];
    if (tk.han === '阿' && nx && !nx.punct && [...nx.han].length === 1) {
      const m = { ...tk, han: tk.han + nx.han, glued: true };
      i++;
      const nn = list[i + 1];
      if (nn && !nn.punct && KIN.has(nn.han) && [...m.han].length === 2) { m.han += nn.han; i++; }
      out.push(m);
      continue;
    }
    out.push(tk);
  }
  if (!tr) return out;
  // 專有名詞（士林、美國）摎詞庫無收个華客共用詞（附近、年貨）：
  // 相連个單字卡，合起來（2–4 字）華語翻譯裡肚有共樣个字串，就合做一張
  const res = [];
  for (let i = 0; i < out.length; i++) {
    const tk = out[i];
    const single = (k) => k && !k.punct && [...k.han].length === 1 && !NAME_STOP.has(k.han);
    // 量詞起頭个毋合（齣戲、本書、座山：量詞摎名詞分開較好排）
    if (single(tk) && !CLASSIFIERS.has(tk.han)) {
      let best = 0;
      let acc = tk.han;
      for (let j = i + 1; j < Math.min(out.length, i + 4); j++) {
        if (!single(out[j])) break;
        acc += out[j].han;
        if (tr.includes(acc)) best = j;
      }
      if (best > i) {
        res.push({ ...tk, han: out.slice(i, best + 1).map((k) => k.han).join(''), glued: true, byTr: true });
        i = best;
        continue;
      }
    }
    res.push(tk);
  }
  return res;
}

function writeReport(file, summary, samples) {
  const lines = [];
  lines.push('# 例句斷詞統計', '');
  lines.push('| 來源 | 句（收／總） | 詞 | 查無詞（單字） | 毋收原因 |', '|---|---|---|---|---|');
  for (const s of summary) {
    const sk = Object.entries(s.skipped).map(([k, v]) => `${k} ${v}`).join('、');
    lines.push(`| ${s.src} | ${s.kept}／${s.lines} | ${s.tokens} | ${s.oov}（${s.singleOov}） | ${sk} |`);
  }
  fs.writeFileSync(file, lines.join('\n') + '\n');
  fs.writeFileSync(file.replace(/\.md$/, '') + '.samples.json', JSON.stringify(samples.map((x) => ({
    src: x.src, id: x.id, word: x.word, raw: x.raw,
    t: x.toks.map((k) => (k.oov ? `?${k.han}` : k.han)),
  }))));
}

main().catch((e) => { console.error(e); process.exit(1); });
