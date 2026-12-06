/**
 * js/romaine-table-overlay.js
 * 主站主表「例句自動羅馬字＋Sandhi」實驗開關（feat/romaine-auto-table）：
 *   - 優先顯示 data/romaine/verified_sentences.json（人工校對黃金語料：含 # + - = 與註解）
 *   - 其餘例句由 RomaineAutoEngine 即時產生 HPP + Sandhi（四縣／詔安）
 */
(function () {
  'use strict';

  const t = (key, params) => (window.romaineI18n ? window.romaineI18n.t(key, params) : key);

  const STORAGE_KEY = 'romaineAutoSentenceEnabled';
  const FIRST_VISIT_BANNER_DISMISSED_KEY = 'romaineFirstVisitBannerDismissed';
  const CJK_RE = /[\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2ebef}]/u;

  let enabled = localStorage.getItem(STORAGE_KEY) !== 'false';
  let verifiedPromise = null;
  let repoVerifiedByKey = new Map();
  let repoVerifiedByCjk = new Map();
  let verifiedByKey = new Map();
  let verifiedByCjk = new Map();
  const engines = new Map();
  let observer = null;
  let applyTimer = null;

  function pureCjk(str) {
    return Array.from((str || '').replace(/%%[\s\S]*?%%/g, ''))
      .filter((c) => CJK_RE.test(c))
      .join('');
  }

  function extractInlineBoundaryOps(rawHan) {
    const ops = new Map();
    const cleaned = (rawHan || '').replace(/%%[\s\S]*?%%/g, '');
    const chars = Array.from(cleaned);
    let cjkIdx = -1;
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (CJK_RE.test(ch)) {
        cjkIdx++;
      } else if ((ch === '+' || ch === '=') && cjkIdx >= 0) {
        ops.set(cjkIdx, ch === '+' ? 'space' : 'hyphen');
      }
    }
    return ops;
  }

  function extractInlineNoSandhiSet(rawHan) {
    const set = new Set();
    const cleaned = (rawHan || '').replace(/%%[\s\S]*?%%/g, '');
    const chars = Array.from(cleaned);
    let cjkIdx = -1;
    for (let i = 0; i < chars.length; i++) {
      const ch = chars[i];
      if (CJK_RE.test(ch)) {
        cjkIdx++;
      } else if ((ch === '#' || ch === '~') && cjkIdx >= 0) {
        set.add(cjkIdx);
      }
    }
    return set;
  }

  function normDialect(d) {
    if (window.RomaineAutoEngine && typeof window.RomaineAutoEngine.normalizeDialect === 'function') {
      return window.RomaineAutoEngine.normalizeDialect(d);
    }
    const ALIAS = {
      sixian: 'xiien',
      nansixian: 'namxiian',
      hailu: 'hoiliug',
      dapu: 'taibu',
      raoping: 'ngiaupin',
      zhaoan: 'zhioon',
    };
    return ALIAS[d] || d || 'xiien';
  }

  function registerVerifiedItem(it, isRepo) {
    if (!it || !it.han) return;
    const d = normDialect((it.cert_ref && it.cert_ref.dialect) || it.dialect || 'xiien');
    const lvl = (it.cert_ref && it.cert_ref.level) || '';
    const id = (it.cert_ref && it.cert_ref.id) || '';
    const cjk = pureCjk(it.han);
    if (id) {
      verifiedByKey.set(`${d}|${lvl}|${id}`, it);
      if (isRepo) repoVerifiedByKey.set(`${d}|${lvl}|${id}`, it);
    }
    if (cjk) {
      verifiedByCjk.set(`${d}|${cjk}`, it);
      if (isRepo) repoVerifiedByCjk.set(`${d}|${cjk}`, it);
    }
  }

  function mergeLocalVerifiedCorpus() {
    let keptCount = 0;
    try {
      const localList = JSON.parse(localStorage.getItem('romaineAutoVerifiedCorpus') || '[]');
      if (Array.isArray(localList)) {
        const kept = [];
        let migrated = false;
        for (const it of localList) {
          if (!it || !it.han) continue;
          const ref = it.cert_ref;
          const isCert = Boolean(ref && (ref.sourceType === 'cert' || (!ref.sourceType && ref.level)));
          if (isCert && normDialect(ref.dialect || it.dialect) === 'namxiian') {
            it.dialect = 'xiien';
            ref.dialect = 'xiien';
            migrated = true;
          }
          const d = normDialect((it.cert_ref && it.cert_ref.dialect) || it.dialect || 'xiien');
          const lvl = (it.cert_ref && it.cert_ref.level) || '';
          const id = (it.cert_ref && it.cert_ref.id) || '';
          const cjk = pureCjk(it.han);
          const repoItem = (id && repoVerifiedByKey.get(`${d}|${lvl}|${id}`)) || (cjk && repoVerifiedByCjk.get(`${d}|${cjk}`));
          const repoTs = repoItem ? (Date.parse(repoItem.updated_at || 0) || 0) : -1;
          const localTs = Date.parse(it.updated_at || 0) || 0;
          if (repoItem && repoTs >= localTs) {
            // Auto-GC：repo 已整合較新或同時間版本，清除本機舊暫存
            continue;
          }
          kept.push(it);
          registerVerifiedItem(it, false);
        }
        keptCount = kept.length;
        if (migrated || kept.length !== localList.length) {
          localStorage.setItem('romaineAutoVerifiedCorpus', JSON.stringify(kept));
        }
      }
    } catch {}
    if (window.romaineWorkbench && typeof window.romaineWorkbench.updateLocalCount === 'function') {
      window.romaineWorkbench.updateLocalCount(keptCount);
    }
  }

  async function ensureVerifiedLoaded() {
    if (!verifiedPromise) {
      verifiedPromise = fetch('data/romaine/verified_sentences.json?v=20261204')
        .then((r) => (r.ok ? r.json() : { items: [] }))
        .then((data) => {
          for (const it of data.items || []) registerVerifiedItem(it, true);
        })
        .catch(() => {});
    }
    await verifiedPromise;
    mergeLocalVerifiedCorpus();
  }

  async function getEngine(dialectKey) {
    if (typeof window.RomaineAutoEngine !== 'function') return null;
    if (!engines.has(dialectKey)) {
      const eng = new window.RomaineAutoEngine();
      const p = eng.init('.', dialectKey).then(() => eng);
      engines.set(dialectKey, p);
    }
    return engines.get(dialectKey);
  }

  function detectDialectFromText(text) {
    if (!text) return null;
    if (text.includes('南四縣')) return 'namxiian';
    if (text.includes('四縣')) return 'xiien';
    if (text.includes('海陸')) return 'hoiliug';
    if (text.includes('大埔')) return 'taibu';
    if (text.includes('饒平')) return 'ngiaupin';
    if (text.includes('詔安')) return 'zhioon';
    return null;
  }

  function detectContextInfo(row) {
    const isComparisonRow = row.classList.contains('accordion-row');
    const dialectCell = row.querySelector('td[data-label="腔調"]');
    const srcTag = row.querySelector('.source-tag');
    const srcText = srcTag ? srcTag.textContent : '';

    let dialect = null;
    if (isComparisonRow || dialectCell) {
      // 跨腔對照展開列（或有明確腔調欄）：只依該列自身腔調判定，絕不回退抓主表腔別
      dialect = detectDialectFromText(dialectCell ? dialectCell.textContent : '') || detectDialectFromText(srcText);
    } else {
      const summaryEl = document.getElementById('summary-text-content');
      const hintText = srcText + ' ' + (summaryEl ? summaryEl.textContent : '');
      dialect = detectDialectFromText(hintText);
      if (!dialect) {
        const params = new URLSearchParams(window.location.search);
        const d = params.get('dialect') || params.get('kiong');
        const CODE_MAP = {
          si: 'xiien',
          na: 'namxiian',
          ha: 'hoiliug',
          da: 'taibu',
          rh: 'ngiaupin',
          zh: 'zhioon',
        };
        if (d && CODE_MAP[d]) dialect = CODE_MAP[d];
      }
    }

    let level = '';
    const levelHint = isComparisonRow
      ? `${row.dataset.level || ''} ${srcText}`
      : `${row.dataset.level || ''} ${srcText} ${document.getElementById('summary-text-content')?.textContent || ''}`;
    for (const lvl of ['基礎級', '初級', '中級', '中高級', '高級', '外來']) {
      if (levelHint.includes(lvl)) {
        level = lvl;
        break;
      }
    }

    let rowId = '';
    if (row.dataset.lineNo) {
      rowId = row.dataset.lineNo.trim();
    } else if (row.dataset.gipId) {
      rowId = row.dataset.gipId.trim();
    } else if (!isComparisonRow) {
      const bmBtn = row.querySelector('td[data-label="編號"] .bookmarkBtn');
      if (bmBtn) {
        rowId = (bmBtn.textContent || '').trim();
      }
    }
    if (!rowId) {
      const favBtn = row.querySelector('.fav-btn[data-fav-id]');
      if (favBtn) {
        const m = (favBtn.dataset.favId || '').match(/(\d+-\d+):/);
        if (m) rowId = m[1];
      }
    }
    if (!rowId && !isComparisonRow) {
      const anchor = row.querySelector('td[data-label="編號"] a[name]');
      if (anchor) {
        rowId = anchor.getAttribute('name') || '';
      }
    }
    if (!rowId && row.dataset.gipId) {
      rowId = row.dataset.gipId.trim();
    }

    const sourceType =
      row.dataset.sourceType ||
      (row.dataset.gipId || srcText.includes('教典')
        ? 'gip'
        : (level === '外來' || srcText.includes('外來語')
            ? 'loanwords'
            : (level || row.dataset.lineNo || srcText.includes('認證') ? 'cert' : '')));

    return { dialect, level, rowId, sourceType };
  }

  function extractCleanCellWord(row) {
    const td2 = row.querySelector('td[data-label="詞彙"]');
    if (!td2) return '';
    const firstVariantRuby = td2.querySelector('.vocab-variants .variant ruby');
    if (firstVariantRuby) {
      return extractCleanRubyBase(firstVariantRuby);
    }
    const clone = td2.cloneNode(true);
    // 僅取 <br> 之前的詞目本體，排除 Chinese 釋義、audio 與各類按鈕標籤
    const br = clone.querySelector('br');
    if (br) {
      let cur = br;
      while (cur) {
        const next = cur.nextSibling;
        cur.remove();
        cur = next;
      }
    }
    clone.querySelectorAll('rt, rp, rtc, audio, button, .variant-label, .source-tag, .cert-context-btn, .borrowed-note').forEach((el) => el.remove());
    return (clone.textContent || '').replace(/\s+/g, ' ').trim();
  }

  function renderVerifiedTokens(item) {
    const inlineOps = extractInlineBoundaryOps(item.han);
    const inlineNoSandhi = extractInlineNoSandhiSet(item.han);
    let pureIdx = 0;
    return item.tokens.map((t) => {
      if (t.punct || t.nonCjk || t.comment) return t;
      const cLen = Array.from(t.han || '').filter((c) => CJK_RE.test(c)).length;
      let sb = t.sylBoundaries || t.syl_boundaries;
      if (!sb && cLen > 1 && inlineOps.size > 0) {
        const derived = new Array(cLen - 1).fill('normal');
        let hasOp = false;
        for (let k = 0; k < cLen - 1; k++) {
          const op = inlineOps.get(pureIdx + k);
          if (op) {
            derived[k] = op;
            hasOp = true;
          }
        }
        if (hasOp) sb = derived;
      }
      let ns = t.noSandhi || t.no_sandhi;
      if (!ns && inlineNoSandhi.size > 0) {
        const flags = [];
        for (let k = 0; k < cLen; k++) {
          flags.push(inlineNoSandhi.has(pureIdx + k));
        }
        if (flags.some(Boolean)) ns = flags;
      }
      pureIdx += cLen;
      return {
        ...t,
        noSandhi: ns,
        sylBoundaries: sb,
      };
    });
  }

  function formatPlainFallbackByScript(text, eng) {
    if (!text || !eng || typeof eng._resolveDisplayScript !== 'function') return text || '';
    const resolved = eng._resolveDisplayScript('auto');
    if (resolved === 'pfs' && window.pfsConverter) {
      return window.pfsConverter.toPFS(text, { useHyphen: false });
    }
    if (resolved === 'gip' && window.gipConverter) {
      return window.gipConverter.toGIP(text);
    }
    return text;
  }

  function renderVerifiedHtml(item, eng) {
    if (!item || !item.tokens || !eng) return item ? formatPlainFallbackByScript(item.joined_hpp || '', eng) : '';
    const toks = renderVerifiedTokens(item);
    return eng.formatTokensToSandhiHtml(toks, 'none', null, 'auto');
  }

  function applyHppVariantColors(html, dialectKey) {
    const dKey = normDialect(dialectKey);
    if (!html || (dKey !== 'xiien' && dKey !== 'ngiaupin')) return html;
    const GENRE_RE = /^\((?:諺|山|歇|俗|童|謠)\)$/;
    return html.replace(/\(([^()]+)\)/g, (match, content) => {
      if (GENRE_RE.test(match)) return match;
      if (dKey === 'xiien') {
        return `<span class="sentence-variant sentence-variant-南">(${content})</span>`;
      }
      if (dKey === 'ngiaupin') {
        const splitVariantParts = (str) => {
          if (str.includes('／')) {
            const idx = str.indexOf('／');
            return [str.slice(0, idx), str.slice(idx + 1), '／'];
          }
          // 僅切非 HTML 結束標籤（如 </rt>、</ruby>）的半形 '/'
          const m = str.match(/(?<!<)\/(?!(?:rt|ruby|span|i|b)>)/i);
          if (m && typeof m.index === 'number') {
            return [str.slice(0, m.index), str.slice(m.index + 1), '/'];
          }
          return null;
        };
        const sp = splitVariantParts(content);
        if (sp) {
          const zhuolan = sp[0].trim();
          const taoyuan = sp[1].trim();
          const sep = sp[2];
          return `<span class="sentence-variant sentence-variant-卓">(${zhuolan}</span><span class="sentence-variant sentence-variant-卓桃">${sep}</span><span class="sentence-variant sentence-variant-桃">${taoyuan})</span>`;
        }
        return `<span class="sentence-variant sentence-variant-卓桃">(${content})</span>`;
      }
      return match;
    });
  }

  function extractCleanRubyBase(rubyEl) {
    if (!rubyEl) return '';
    const clone = rubyEl.cloneNode(true);
    clone.querySelectorAll('rt, rp').forEach((el) => el.remove());
    return (clone.textContent || '').trim();
  }

  function extractBaseToneHppList(el) {
    if (!el) return [];
    const clone = el.cloneNode(true);
    // 移除變調 <ruby class="sandhi-..."> 內的 <rt>、上標變調 .sandhi-sup > sup、教典讀音註記 .phonetic-note-label
    clone.querySelectorAll('ruby > rt, rp, .phonetic-note-label, .sandhi-sup > sup').forEach((r) => r.remove());
    let txt = (clone.textContent || '').replace(/\s+/g, ' ').trim();
    if (!txt) return [];
    // 移除括號補充說明、殘餘【...】標記與任何漢字註記（如未包 span 的 又讀／特／文／白）
    txt = txt
      .replace(/[（(][^（）()]*[）)]/g, ' ')
      .replace(/【[^】]*】/g, ' ')
      .replace(/[\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2ebef}]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!txt) return [];

    // 展開單音節內斜線（如 "ǎng/áng láng" -> ["ǎng láng", "áng láng"]）
    const expandSlashWords = (phrase) => {
      const words = phrase.trim().split(/\s+/).filter(Boolean);
      if (!words.length) return [];
      let combos = [[]];
      for (const w of words) {
        const alts = w.split('/').map((s) => s.trim()).filter(Boolean);
        if (!alts.length) continue;
        const next = [];
        for (const base of combos) {
          for (const a of alts) {
            next.push([...base, a]);
          }
        }
        combos = next;
        if (combos.length > 16) break;
      }
      return combos.map((c) => c.join(' '));
    };

    const out = [];
    for (const part of txt.split(/\s+\/\s+/)) {
      for (const item of expandSlashWords(part)) {
        if (item && !out.includes(item)) out.push(item);
      }
    }
    return out;
  }

  function extractRubyBaseToneHpps(rubyEl) {
    if (!rubyEl) return [];
    const rtEls = rubyEl.querySelectorAll(':scope > rt, :scope > rtc > rt');
    const out = [];
    for (const rt of rtEls) {
      for (const h of extractBaseToneHppList(rt)) {
        if (!out.includes(h)) out.push(h);
      }
    }
    return out;
  }

  function extractRowOpenBook(row, dialect) {
    const mainMap = new Map();
    const nanMap = new Map();
    const meiMap = new Map();
    const zhuolanMap = new Map();
    const taoyuanMap = new Map();
    const td2 = row.querySelector('td[data-label="詞彙"]');
    if (!td2) return { mainMap, nanMap, meiMap, zhuolanMap, taoyuanMap };

    const addIfAligned = (map, han, hpps) => {
      const cleanHan = (han || '').replace(/[（()）【】\s]/g, '').trim();
      const hanLen = Array.from(cleanHan).length;
      if (!cleanHan || !hanLen) return;
      const list = Array.isArray(hpps) ? hpps : [hpps];
      for (const rawHpp of list) {
        const cleanHpp = (rawHpp || '').trim();
        if (!cleanHpp) continue;
        if (cleanHpp.split(/\s+/).length === hanLen) {
          if (!map.has(cleanHan)) map.set(cleanHan, []);
          const arr = map.get(cleanHan);
          if (!arr.some((x) => x.toLowerCase() === cleanHpp.toLowerCase())) {
            arr.push(cleanHpp);
          }
        }
      }
    };

    const variantsWrap = td2.querySelector('.vocab-variants');
    if (variantsWrap) {
      let baseWord = '';
      for (const v of variantsWrap.querySelectorAll('.variant')) {
        const lblEl = v.querySelector('.variant-label');
        const lbl = lblEl ? lblEl.textContent.trim() : '';
        const ruby = v.querySelector('ruby');
        const phonOnly = v.querySelector('.variant-phonetic');
        let word = baseWord;
        let hpps = [];
        if (ruby) {
          word = extractCleanRubyBase(ruby);
          if (!baseWord) baseWord = word;
          hpps = extractRubyBaseToneHpps(ruby);
        } else if (phonOnly) {
          hpps = extractBaseToneHppList(phonOnly);
        }
        if (!word || !hpps.length) continue;
        if (lbl === '南' || lbl === '擬南') {
          addIfAligned(nanMap, word, hpps);
        } else if (lbl === '美' || lbl === '擬美') {
          addIfAligned(meiMap, word, hpps);
        } else if (lbl === '卓') {
          addIfAligned(zhuolanMap, word, hpps);
        } else if (lbl === '桃') {
          addIfAligned(taoyuanMap, word, hpps);
        } else if (lbl === '卓桃') {
          addIfAligned(zhuolanMap, word, hpps);
          addIfAligned(taoyuanMap, word, hpps);
        } else {
          // '北'、'竹' 或無標籤主音
          addIfAligned(mainMap, word, hpps);
        }
      }
    } else {
      const rubies = Array.from(td2.querySelectorAll('ruby')).filter((r) => !r.closest('rt'));
      if (rubies.length > 0) {
        const words = [];
        const hpps = [];
        for (const r of rubies) {
          const w = extractCleanRubyBase(r);
          const list = extractRubyBaseToneHpps(r);
          if (w && list.length > 0) {
            words.push(w);
            hpps.push(list[0]);
          }
        }
        addIfAligned(mainMap, words.join(''), hpps.join(' '));
      }
    }

    return { mainMap, nanMap, meiMap, zhuolanMap, taoyuanMap };
  }

  function splitSentenceHtmlLines(html) {
    return (html || '')
      .split(/<br\s*\/?>/i)
      .map((s) => s.trim())
      .filter(Boolean);
  }

  let activeTipEl = null;
  let activeTipTarget = null;
  let activeTipTimer = null;

  function closeStatusTip() {
    if (activeTipTimer) {
      clearTimeout(activeTipTimer);
      activeTipTimer = null;
    }
    if (activeTipEl) {
      activeTipEl.remove();
      activeTipEl = null;
    }
    activeTipTarget = null;
  }

  function getFeedbackApiUrl() {
    try {
      const host = window.location && window.location.hostname;
      const port = window.location && window.location.port;
      const isPrivateLan =
        /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.)/.test(host || '');
      if (
        host === 'localhost' ||
        host === '127.0.0.1' ||
        /\.hakspring\.pages\.dev$/.test(host) ||
        host === 'hakspring.pages.dev' ||
        (isPrivateLan && port === '8788')
      ) {
        return '/api/feedback';
      }
    } catch {}
    return 'https://hakspring.pages.dev/api/feedback';
  }

  async function parseJsonResponseSafe(resp) {
    const text = await resp.text();
    try {
      return text ? JSON.parse(text) : null;
    } catch {
      const isLocalStatic = /^(localhost|127\.0\.0\.1)$/.test((window.location && window.location.hostname) || '');
      return {
        _nonJson: true,
        error: isLocalStatic
          ? t('overlay.staticServerErr', { status: resp.status })
          : t('overlay.nonJsonErr', { status: resp.status }),
      };
    }
  }

  function getSubmitterId() {
    const key = 'romaineFeedbackSubmitterId';
    try {
      let sid = localStorage.getItem(key);
      if (!sid) {
        sid = (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function')
          ? crypto.randomUUID()
          : `sub-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
        localStorage.setItem(key, sid);
      }
      return sid;
    } catch {
      return '';
    }
  }

  function getProposalCode() {
    try {
      return localStorage.getItem('romaineProposalCode') || '';
    } catch {
      return '';
    }
  }

  let cachedDataVer = '';
  let dataVerPromise = null;
  function getEngineVersion() {
    try {
      const el = document.querySelector('script[src*="js/romaine-auto.js"]');
      if (el) {
        const m = String(el.getAttribute('src') || '').match(/[?&]v=([^&]+)/);
        if (m) return `romaine-auto.js?v=${m[1]}`;
      }
    } catch {}
    return 'romaine-auto.js';
  }

  async function getDataVersion() {
    if (cachedDataVer) return cachedDataVer;
    if (window.currentDataVersion) {
      cachedDataVer = String(window.currentDataVersion);
      return cachedDataVer;
    }
    if (!dataVerPromise) {
      dataVerPromise = fetch('data/data_version.json')
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          cachedDataVer = d && d.version ? String(d.version) : '';
          return cachedDataVer;
        })
        .catch(() => '');
    }
    return dataVerPromise;
  }

  let activeSylPopover = null;
  function closeSyllablePopover() {
    if (activeSylPopover) {
      activeSylPopover.remove();
      activeSylPopover = null;
    }
  }

  function showBlockedAlert(anchorEl, data) {
    closeStatusTip();
    const tip = document.createElement('div');
    tip.className = 'romaine-status-tip romaine-blocked-tip';
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const mailto = (data && data.mailto) || 'mailto:aiuanyu777@gmail.com';
    const msg = (data && data.error) || t('overlay.blockedFallback');
    tip.innerHTML = `${esc(msg)} <a href="${esc(mailto)}" style="color:#ffd54f;text-decoration:underline;margin-left:4px;">${esc(t('overlay.mailAdminLink'))}</a>`;
    document.body.appendChild(tip);
    const rect = anchorEl.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    let left = Math.max(8, Math.min(rect.left, window.innerWidth - tipRect.width - 8));
    let top = rect.top - tipRect.height - 8;
    if (top < 8) top = rect.bottom + 8;
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
    activeTipEl = tip;
    activeTipTarget = anchorEl;
    activeTipTimer = setTimeout(closeStatusTip, 8000);
  }

  let sylTurnstilePromise = null;
  function loadTurnstileForPopover() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (sylTurnstilePromise) return sylTurnstilePromise;
    sylTurnstilePromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.defer = true;
      s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error(t('overlay.turnstileLoadFail'))));
      s.onerror = () => reject(new Error(t('overlay.turnstileUnavailable')));
      document.head.appendChild(s);
    });
    return sylTurnstilePromise;
  }

  async function openSyllablePopover({
    targetEl,
    eng,
    dialect,
    sourceRef,
    han,
    origHpp,
    sylIdx,
    origSylHpp,
    sylHan,
    tokHan,
  }) {
    closeSyllablePopover();
    const pop = document.createElement('div');
    pop.id = 'romaineSyllablePopover';
    pop.className = 'romaine-syl-popover';
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

    const cands = eng && typeof eng.getCharCandidates === 'function' ? eng.getCharCandidates(sylHan) : [];
    const candChipsHtml = cands.length
      ? cands
          .slice(0, 10)
          .map(
            (c) =>
              `<button type="button" class="romaine-syl-chip${c.hpp === origSylHpp ? ' is-current' : ''}" data-hpp="${esc(c.hpp)}" title="${esc(c.label)}">${esc(c.hpp)}</button>`,
          )
          .join('')
      : `<span class="romaine-syl-empty">${esc(t('overlay.sylNoOther'))}</span>`;

    pop.innerHTML = `
      <div class="romaine-syl-pop-head">
        <span>${t('overlay.sylTitleHtml', { han: esc(sylHan || tokHan || '?'), orig: esc(origSylHpp) })}</span>
        <button type="button" class="romaine-syl-pop-close" aria-label="${esc(t('overlay.closeAria'))}">&times;</button>
      </div>
      <div class="romaine-syl-cands">${candChipsHtml}</div>
      <div class="romaine-syl-form">
        <input type="text" class="romaine-syl-input" value="${esc(origSylHpp)}" placeholder="${esc(t('overlay.sylInputPlaceholder'))}" maxlength="60" />
        <input type="text" class="romaine-syl-note" placeholder="${esc(t('overlay.sylNotePlaceholder'))}" maxlength="300" />
        <input type="text" class="wb-fb-honeypot romaine-syl-hp" tabindex="-1" autocomplete="off" aria-hidden="true" />
        <div class="romaine-syl-turnstile" hidden></div>
        <div class="romaine-syl-actions">
          <button type="button" class="romaine-syl-submit">${esc(t('overlay.sylSubmit'))}</button>
          <span class="romaine-syl-status"></span>
        </div>
      </div>
    `;
    document.body.appendChild(pop);
    activeSylPopover = pop;

    const rect = targetEl.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    let left = Math.max(8, Math.min(rect.left, window.innerWidth - popRect.width - 8));
    let top = rect.bottom + 6;
    if (top + popRect.height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - popRect.height - 6);
    }
    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;

    const inputEl = pop.querySelector('.romaine-syl-input');
    const noteInput = pop.querySelector('.romaine-syl-note');
    const hpInput = pop.querySelector('.romaine-syl-hp');
    const tsWrap = pop.querySelector('.romaine-syl-turnstile');
    const submitBtn = pop.querySelector('.romaine-syl-submit');
    const statusEl = pop.querySelector('.romaine-syl-status');
    let tsToken = '';
    let tsRendered = false;

    pop.addEventListener('click', (e) => e.stopPropagation());
    pop.querySelector('.romaine-syl-pop-close').addEventListener('click', closeSyllablePopover);

    pop.querySelectorAll('.romaine-syl-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        inputEl.value = chip.dataset.hpp || '';
        pop.querySelectorAll('.romaine-syl-chip').forEach((c) => c.classList.remove('is-selected'));
        chip.classList.add('is-selected');
      });
    });

    noteInput.addEventListener('input', async () => {
      const hasNote = noteInput.value.trim().length > 0;
      tsWrap.hidden = !hasNote;
      if (hasNote && !tsRendered) {
        tsRendered = true;
        try {
          const cfgResp = await fetch(`${getFeedbackApiUrl()}?action=config`);
          const cfg = await parseJsonResponseSafe(cfgResp);
          if (!cfgResp.ok || (cfg && cfg._nonJson)) {
            tsWrap.textContent = (cfg && cfg.error) || t('overlay.sylNeedBackend');
            return;
          }
          if (!cfg || !cfg.turnstileEnabled || !cfg.siteKey) {
            tsWrap.textContent = t('overlay.sylNeedTurnstile');
            return;
          }
          const ts = await loadTurnstileForPopover();
          tsWrap.innerHTML = '';
          ts.render(tsWrap, {
            sitekey: cfg.siteKey,
            callback: (tok) => {
              tsToken = tok;
            },
            'expired-callback': () => {
              tsToken = '';
            },
          });
        } catch (err) {
          tsRendered = false;
          tsWrap.textContent = t('overlay.sylTurnstileErr', { msg: err && err.message ? err.message : t('overlay.retryLater') });
        }
      }
    });

    submitBtn.addEventListener('click', async () => {
      const proposed = inputEl.value.trim();
      const note = noteInput.value.trim();
      if (!proposed) {
        statusEl.textContent = t('overlay.sylNeedHpp');
        return;
      }
      if (proposed === origSylHpp && !note) {
        statusEl.textContent = t('overlay.sylNeedDiff');
        return;
      }
      if (note && !tsToken) {
        statusEl.textContent = t('overlay.sylNeedCaptcha');
        return;
      }
      submitBtn.disabled = true;
      statusEl.textContent = t('overlay.submitting');
      try {
        const dataVer = await getDataVersion();
        const resp = await fetch(getFeedbackApiUrl(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tier: 1,
            dialect,
            source_ref: sourceRef,
            han,
            syllable_idx: sylIdx,
            syllable_han: sylHan,
            orig_syllable_hpp: origSylHpp,
            orig_hpp: origHpp,
            proposed_hpp: proposed,
            note,
            website: hpInput.value,
            turnstile_token: tsToken || undefined,
            engine_ver: getEngineVersion(),
            data_ver: dataVer,
            submitter_id: getSubmitterId(),
            proposal_code: getProposalCode(),
          }),
        });
        const data = await parseJsonResponseSafe(resp);
        if (resp.status === 403 && data && data.blocked) {
          closeSyllablePopover();
          showBlockedAlert(targetEl, data);
          return;
        }
        if (!resp.ok) {
          statusEl.textContent = (data && data.error) || t('overlay.submitFail', { status: resp.status });
          submitBtn.disabled = false;
          return;
        }
        closeSyllablePopover();
        targetEl.classList.add('is-suggested');
        showStatusTip(targetEl, t('overlay.sylOk'));
      } catch (err) {
        statusEl.textContent = t('overlay.netFail', { msg: err.message });
        submitBtn.disabled = false;
      }
    });
  }

  function showStatusTip(targetEl, text) {
    if (!targetEl || !text) return;
    if (activeTipTarget === targetEl && activeTipEl) {
      closeStatusTip();
      return;
    }
    closeStatusTip();
    const tip = document.createElement('div');
    tip.className = 'romaine-status-tip';
    tip.textContent = text;
    document.body.appendChild(tip);
    const rect = targetEl.getBoundingClientRect();
    const tipRect = tip.getBoundingClientRect();
    let left = rect.left + rect.width / 2 - tipRect.width / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - tipRect.width - 8));
    let top = rect.top - tipRect.height - 8;
    if (top < 8) top = rect.bottom + 8;
    tip.style.left = `${Math.round(left)}px`;
    tip.style.top = `${Math.round(top)}px`;
    activeTipEl = tip;
    activeTipTarget = targetEl;
    activeTipTimer = setTimeout(closeStatusTip, 3800);
  }

  function getNoSandhiMarkerPref() {
    if (window.RomaineAutoEngine && typeof window.RomaineAutoEngine.getNoSandhiMarker === 'function') {
      return window.RomaineAutoEngine.getNoSandhiMarker();
    }
    try {
      return localStorage.getItem('romaineNoSandhiMarker') === '#' ? '#' : '~';
    } catch {
      return '~';
    }
  }

  function setNoSandhiMarkerPref(val) {
    if (window.RomaineAutoEngine && typeof window.RomaineAutoEngine.setNoSandhiMarker === 'function') {
      return window.RomaineAutoEngine.setNoSandhiMarker(val);
    }
    const m = val === '#' ? '#' : '~';
    try {
      localStorage.setItem('romaineNoSandhiMarker', m);
    } catch {}
    return m;
  }

  function getUnverifiedItalicPref() {
    if (window.RomaineAutoEngine && typeof window.RomaineAutoEngine.getUnverifiedItalic === 'function') {
      return window.RomaineAutoEngine.getUnverifiedItalic();
    }
    try {
      const v = localStorage.getItem('romaineUnverifiedItalic');
      return v === null ? true : v !== 'false';
    } catch {
      return true;
    }
  }

  function setUnverifiedItalicPref(flag) {
    if (window.RomaineAutoEngine && typeof window.RomaineAutoEngine.setUnverifiedItalic === 'function') {
      return window.RomaineAutoEngine.setUnverifiedItalic(flag);
    }
    const b = Boolean(flag);
    try {
      localStorage.setItem('romaineUnverifiedItalic', String(b));
    } catch {}
    return b;
  }

  function getTrustUnderlinePref() {
    if (window.RomaineAutoEngine && typeof window.RomaineAutoEngine.getTrustUnderline === 'function') {
      return window.RomaineAutoEngine.getTrustUnderline();
    }
    try {
      return localStorage.getItem('romaineTrustUnderline') === 'true';
    } catch {
      return false;
    }
  }

  function setTrustUnderlinePref(flag) {
    if (window.RomaineAutoEngine && typeof window.RomaineAutoEngine.setTrustUnderline === 'function') {
      return window.RomaineAutoEngine.setTrustUnderline(flag);
    }
    const b = Boolean(flag);
    try {
      localStorage.setItem('romaineTrustUnderline', String(b));
    } catch {}
    return b;
  }

  function applyNoSandhiMarkerToDom() {
    const sym = getNoSandhiMarkerPref();
    for (const rt of document.querySelectorAll('#generated .romaine-auto-hpp ruby.sandhi-none > rt')) {
      rt.textContent = sym;
    }
  }

  function applyUnverifiedItalicToDom() {
    const useItalic = getUnverifiedItalicPref();
    if (document.body) {
      document.body.classList.toggle('romaine-no-italic-auto', !useItalic);
    }
  }

  function applyTrustUnderlineToDom() {
    const useUnderline = getTrustUnderlinePref();
    if (document.body) {
      document.body.classList.toggle('romaine-trust-underline', useUnderline);
    }
  }

  function syncSettingsControls() {
    const sym = getNoSandhiMarkerPref();
    for (const r of document.querySelectorAll('input[name="romaineNoSandhiMarker"]')) {
      r.checked = r.value === sym;
    }
    const italicChk = document.getElementById('romaineUnverifiedItalicToggle');
    if (italicChk) {
      italicChk.checked = getUnverifiedItalicPref();
    }
    const underlineChk = document.getElementById('romaineTrustUnderlineToggle');
    if (underlineChk) {
      underlineChk.checked = getTrustUnderlinePref();
    }
    const tracks = getRaopingTracksPref();
    for (const chk of document.querySelectorAll('input[name="romaineRaopingTrackSetting"]')) {
      chk.checked = tracks.includes(chk.value);
    }
    const mainBar = document.getElementById('romaineRaopingMainBar');
    if (mainBar) {
      for (const chk of mainBar.querySelectorAll('input[type="checkbox"]')) {
        chk.checked = tracks.includes(chk.value);
      }
    }
  }

  function getRaopingTracksPref() {
    if (window.RomaineAutoEngine && typeof window.RomaineAutoEngine.getRaopingTracks === 'function') {
      return window.RomaineAutoEngine.getRaopingTracks();
    }
    const order = ['zhuk', 'zhuolan', 'taoyuan'];
    try {
      const raw = JSON.parse(localStorage.getItem('romaineRaopingTracks') || '["zhuk","zhuolan","taoyuan"]');
      if (Array.isArray(raw)) {
        const filtered = order.filter((k) => raw.includes(k));
        if (filtered.length > 0) return filtered;
      }
    } catch {}
    return order.slice();
  }

  function setRaopingTracksPref(tracks) {
    if (window.RomaineAutoEngine && typeof window.RomaineAutoEngine.setRaopingTracks === 'function') {
      return window.RomaineAutoEngine.setRaopingTracks(tracks);
    }
    const order = ['zhuk', 'zhuolan', 'taoyuan'];
    const filtered = Array.isArray(tracks) ? order.filter((k) => tracks.includes(k)) : [];
    const finalTracks = filtered.length > 0 ? filtered : ['zhuk'];
    try {
      localStorage.setItem('romaineRaopingTracks', JSON.stringify(finalTracks));
    } catch {}
    return finalTracks;
  }

  function rerenderRaopingRows() {
    const generated = document.getElementById('generated');
    if (!generated) return;
    for (const row of generated.querySelectorAll('tr')) {
      const info = detectContextInfo(row);
      if (info && info.dialect === 'ngiaupin') {
        resetRowOverlay(row);
      }
    }
    scheduleApply();
  }

  function ensureRaopingMainBar(generated, show) {
    let bar = document.getElementById('romaineRaopingMainBar');
    if (!show) {
      if (bar) bar.style.display = 'none';
      return;
    }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'romaineRaopingMainBar';
      bar.className = 'romaine-raoping-main-bar';
      bar.innerHTML = `
        <span class="wb-raoping-title">${t('overlay.raopingPrefix')}</span>
        <label class="wb-raoping-chip"><input type="checkbox" value="zhuk" />${t('settings.raopingZhukChipHtml')}</label>
        <label class="wb-raoping-chip"><input type="checkbox" value="zhuolan" />${t('settings.raopingZhuolanChipHtml')}</label>
        <label class="wb-raoping-chip"><input type="checkbox" value="taoyuan" />${t('settings.raopingTaoyuanChipHtml')}</label>
      `;
      const anchorTarget = generated.closest('.main-workspace-layout') || generated;
      anchorTarget.insertAdjacentElement('beforebegin', bar);
      const chks = Array.from(bar.querySelectorAll('input[type="checkbox"]'));
      chks.forEach((c) => {
        c.addEventListener('change', () => {
          const checked = chks.filter((x) => x.checked).map((x) => x.value);
          if (!checked.length) {
            c.checked = true;
            return;
          }
          setRaopingTracksPref(checked);
          syncSettingsControls();
          rerenderRaopingRows();
        });
      });
    }
    const tracks = getRaopingTracksPref();
    for (const c of bar.querySelectorAll('input[type="checkbox"]')) {
      c.checked = tracks.includes(c.value);
    }
    bar.style.display = 'flex';
  }

  function isFirstVisitBannerDismissed() {
    try {
      return localStorage.getItem(FIRST_VISIT_BANNER_DISMISSED_KEY) === '1';
    } catch {
      return false;
    }
  }

  function dismissFirstVisitBanner() {
    try {
      localStorage.setItem(FIRST_VISIT_BANNER_DISMISSED_KEY, '1');
    } catch {}
    const banner = document.getElementById('romaineFirstVisitBanner');
    if (banner) banner.remove();
  }

  function syncFirstVisitBanner(generated) {
    const existing = document.getElementById('romaineFirstVisitBanner');
    const hasAutoHpp = Boolean(generated && generated.querySelector('.romaine-auto-hpp'));
    const shouldShow = enabled && !isFirstVisitBannerDismissed() && hasAutoHpp;

    if (!shouldShow) {
      if (existing) existing.remove();
      return;
    }

    if (existing) return;

    const banner = document.createElement('div');
    banner.id = 'romaineFirstVisitBanner';
    banner.className = 'romaine-first-visit-banner';
    banner.setAttribute('role', 'note');
    banner.innerHTML =
      t('banner.firstVisitHtml') +
      `<button type="button" class="romaine-banner-close" aria-label="${t('banner.closeAria')}">${t('banner.closeBtn')}</button>`;

    const closeBtn = banner.querySelector('.romaine-banner-close');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        dismissFirstVisitBanner();
      });
    }

    const anchorTarget = generated.closest('.main-workspace-layout') || generated;
    anchorTarget.insertAdjacentElement('beforebegin', banner);
  }

  function updateToggleButton() {
    const btn = document.getElementById('autoSentenceHppBtn');
    if (!btn) return;
    btn.classList.toggle('is-active', enabled);
    btn.setAttribute('aria-pressed', String(enabled));
  }

  async function buildSentenceOverlay({
    sentText,
    hanLines = [],
    transLines = [],
    dialect,
    level = '',
    rowId = '',
    sourceType = '',
    word = '',
    openBook = null,
    includeEditBtn = false,
    onEdit = null,
  }) {
    if (!sentText || !dialect || !enabled) return null;
    const verifiedItem = getVerifiedItem(dialect, level, rowId, sentText);
    const eng = await getEngine(dialect);
    if (!eng || !enabled) return null;

    const resolvedSourceType = sourceType || (level === '外來' ? 'loanwords' : (level ? 'cert' : 'gip'));
    const sourceRef = (rowId || level || word || sourceType)
      ? { sourceType: resolvedSourceType, dialect, level: level || '', id: rowId || '', word: word || '' }
      : null;

    const raopingTracks = dialect === 'ngiaupin' ? getRaopingTracksPref() : ['zhuk'];
    const useMultiRaoping =
      dialect === 'ngiaupin' &&
      (raopingTracks.length > 1 || raopingTracks[0] !== 'zhuk');

    const ob = openBook || { mainMap: null, nanMap: null, zhuolanMap: null, taoyuanMap: null };
    const openBookMap = dialect === 'namxiian'
      ? (ob.nanMap && ob.nanMap.size > 0 ? ob.nanMap : ob.mainMap)
      : ob.mainMap;
    let rawHppHtml = '';
    let isVerified = false;
    let rowTokens = null;
    const trackLinesMap = {};
    let pairCount = hanLines.length || sentText.split('\n').length;

    if (verifiedItem) {
      isVerified = true;
      rowTokens = verifiedItem.tokens && eng ? renderVerifiedTokens(verifiedItem) : null;
      if (rowTokens && dialect === 'ngiaupin' && typeof eng.populateRaopingSubTokens === 'function') {
        eng.populateRaopingSubTokens(rowTokens);
      }
      if (rowTokens && dialect === 'xiien' && typeof eng.populateNanSubTokens === 'function') {
        eng.populateNanSubTokens(rowTokens);
      }
      rawHppHtml = rowTokens
        ? eng.formatTokensToSandhiHtml(rowTokens, 'none', null, 'auto', true)
        : formatPlainFallbackByScript(verifiedItem.joined_hpp || '', eng);
      if (useMultiRaoping && rowTokens) {
        for (const tk of raopingTracks) {
          const html =
            tk === 'zhuk'
              ? rawHppHtml
              : eng.formatTokensToVariantHtml(rowTokens, 'none', tk, false, 'auto');
          const lines = html.split('\n');
          trackLinesMap[tk] = lines;
          if (lines.length > pairCount) pairCount = lines.length;
        }
      } else {
        trackLinesMap.zhuk = rawHppHtml.split('\n');
        if (trackLinesMap.zhuk.length > pairCount) pairCount = trackLinesMap.zhuk.length;
      }
    } else if (useMultiRaoping) {
      const exp =
        window.RomaineAutoEngine && typeof window.RomaineAutoEngine.expandRaopingSentenceVariants === 'function'
          ? window.RomaineAutoEngine.expandRaopingSentenceVariants(sentText)
          : { hasVariant: false, zhuk: sentText, zhuolan: sentText, taoyuan: sentText };
      const zhukToks = eng.segmentAndConvert(exp.zhuk, ob.mainMap);
      const zhukHtml = eng.formatTokensToSandhiHtml(zhukToks, 'none', null, 'auto', true);
      if (!rowTokens) rowTokens = zhukToks;

      for (const tk of raopingTracks) {
        let html = '';
        if (tk === 'zhuk') {
          html = zhukHtml;
        } else {
          const subText = tk === 'zhuolan' ? exp.zhuolan : exp.taoyuan;
          const subOpenBook = tk === 'zhuolan' ? ob.zhuolanMap : ob.taoyuanMap;
          const subToks = subText === exp.zhuk ? zhukToks : eng.segmentAndConvert(subText, ob.mainMap);
          if (subOpenBook && subOpenBook.size > 0) {
            for (const st of subToks) {
              if (!st.punct && !st.nonCjk && !st.isComment && subOpenBook.has(st.han)) {
                const obRaw = subOpenBook.get(st.han);
                const obItem = Array.isArray(obRaw) ? obRaw[0] : obRaw;
                if (!obItem) continue;
                const firstCh = (st.hpp || '').charAt(0);
                const wasCap = firstCh && firstCh !== firstCh.toLowerCase();
                const finalOb = wasCap ? obItem.charAt(0).toUpperCase() + obItem.slice(1) : obItem;
                if (tk === 'zhuolan') {
                  st.zhuolanHpp = finalOb;
                  st.zhuolanTrust = 'official';
                } else {
                  st.taoyuanHpp = finalOb;
                  st.taoyuanTrust = 'official';
                }
              }
            }
          }
          html = eng.formatTokensToVariantHtml(subToks, 'none', tk, false, 'auto');
        }
        const lines = html.split('\n');
        trackLinesMap[tk] = lines;
        if (lines.length > pairCount) pairCount = lines.length;
      }
    } else {
      rowTokens = eng.segmentAndConvert(sentText, openBookMap);
      rawHppHtml = eng.formatTokensToSandhiHtml(rowTokens, 'none', null, 'auto', true);
      trackLinesMap.zhuk = rawHppHtml.split('\n');
      if (trackLinesMap.zhuk.length > pairCount) pairCount = trackLinesMap.zhuk.length;
    }

    const TRACK_META = {
      zhuk: { badge: '竹', cls: 'variant-label-竹', title: t('overlay.raopingZhukTitle') },
      zhuolan: { badge: '卓', cls: 'variant-label-卓', title: t('overlay.raopingZhuolanTitle') },
      taoyuan: { badge: '桃', cls: 'variant-label-桃', title: t('overlay.raopingTaoyuanTitle') },
    };

    const container = document.createElement('div');
    container.className = 'romaine-interleaved';
    const interleaveTrans = Boolean(transLines.length && pairCount > 1 && transLines.length === pairCount);
    const pairItems = [];

    for (let i = 0; i < pairCount; i++) {
      const pair = document.createElement('div');
      pair.className = 'romaine-pair ' + (isVerified ? 'is-verified' : 'is-auto');

      const statusTitle = isVerified
        ? t('overlay.trustReviewing')
        : t('overlay.trustAuto');
      const activeTracks = useMultiRaoping ? raopingTracks : ['zhuk'];

      const hppDivs = [];
      let noteElToAppend = null;

      activeTracks.forEach((tk, tIdx) => {
        const hppDiv = document.createElement('div');
        hppDiv.className = 'romaine-auto-hpp' + (useMultiRaoping ? ' is-raoping-track' : '');

        if (useMultiRaoping) {
          const m = TRACK_META[tk];
          const badgeEl = document.createElement('span');
          badgeEl.className = `variant-label ${m.cls} romaine-track-badge`;
          badgeEl.title = m.title;
          badgeEl.textContent = m.badge;
          hppDiv.appendChild(badgeEl);
        }

        const hppTextSpan = document.createElement('span');
        hppTextSpan.className = 'romaine-auto-hpp-text';
        hppTextSpan.title = statusTitle;
        const hppLineHtml = (trackLinesMap[tk] && trackLinesMap[tk][i] !== undefined) ? trackLinesMap[tk][i] : '';
        hppTextSpan.innerHTML = tk === 'zhuk' ? applyHppVariantColors(hppLineHtml, dialect) : hppLineHtml;
        if (tk === 'zhuk' && rowTokens) {
          const origHppStr = eng.formatTokensToHpp(rowTokens, 'none');
          hppTextSpan.addEventListener('click', (e) => {
            const sylEl = e.target && e.target.closest ? e.target.closest('.romaine-syl-pick') : null;
            if (!sylEl) return;
            e.preventDefault();
            e.stopPropagation();
            openSyllablePopover({
              targetEl: sylEl,
              eng,
              dialect,
              sourceRef,
              han: sentText,
              origHpp: origHppStr,
              sylIdx: Number(sylEl.dataset.sylIdx || 0),
              origSylHpp: sylEl.dataset.sylHpp || '',
              sylHan: sylEl.dataset.sylHan || '',
              tokHan: sylEl.dataset.tokHan || '',
            });
          });
        }
        hppDiv.appendChild(hppTextSpan);

        const statusIcon = document.createElement('button');
        statusIcon.type = 'button';
        statusIcon.className = 'romaine-status-icon ' + (isVerified ? 'verified' : 'auto');
        statusIcon.textContent = 'i';
        statusIcon.title = statusTitle;
        statusIcon.setAttribute('aria-label', statusTitle);
        const stopIconEvent = (e) => {
          e.stopPropagation();
        };
        statusIcon.addEventListener('mousedown', stopIconEvent);
        statusIcon.addEventListener('mouseup', stopIconEvent);
        statusIcon.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          showStatusTip(statusIcon, statusTitle);
        });
        hppDiv.appendChild(statusIcon);

        if (tIdx === 0 && i === 0) {
          const origHppStr = rowTokens ? eng.formatTokensToHpp(rowTokens, 'none') : ((verifiedItem && verifiedItem.joined_hpp) || '');
          const flagBtn = document.createElement('button');
          flagBtn.type = 'button';
          flagBtn.className = 'romaine-flag-btn';
          flagBtn.textContent = '🚩';
          flagBtn.title = t('overlay.flagTitle');
          flagBtn.setAttribute('aria-label', t('overlay.flagTitle'));
          flagBtn.addEventListener('mousedown', stopIconEvent);
          flagBtn.addEventListener('mouseup', stopIconEvent);
          flagBtn.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            if (flagBtn.dataset.sending === '1') return;
            flagBtn.dataset.sending = '1';
            try {
              const dataVer = await getDataVersion();
              const resp = await fetch(getFeedbackApiUrl(), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  tier: 0,
                  dialect,
                  source_ref: sourceRef,
                  han: sentText,
                  orig_hpp: origHppStr,
                  engine_ver: getEngineVersion(),
                  data_ver: dataVer,
                  submitter_id: getSubmitterId(),
                  proposal_code: getProposalCode(),
                }),
              });
              const data = await parseJsonResponseSafe(resp);
              if (resp.status === 403 && data && data.blocked) {
                showBlockedAlert(flagBtn, data);
                return;
              }
              if (!resp.ok) {
                showStatusTip(flagBtn, (data && data.error) || t('overlay.flagFail', { status: resp.status }));
                return;
              }
              flagBtn.classList.add('is-flagged');
              flagBtn.textContent = '🚩✓';
              showStatusTip(flagBtn, data.duplicate ? t('overlay.flagDup') : t('overlay.flagOk'));
            } catch (err) {
              showStatusTip(flagBtn, t('overlay.netFail', { msg: err.message }));
            } finally {
              flagBtn.dataset.sending = '';
            }
          });
          hppDiv.appendChild(flagBtn);
        }

        if (includeEditBtn && typeof onEdit === 'function' && tIdx === 0 && i === 0) {
          const editBtn = document.createElement('button');
          editBtn.type = 'button';
          editBtn.className = 'romaine-edit-btn';
          editBtn.textContent = '✎';
          editBtn.title = t('overlay.editInWbTitle');
          editBtn.setAttribute('aria-label', t('overlay.editInWbTitle'));
          editBtn.addEventListener('mousedown', stopIconEvent);
          editBtn.addEventListener('mouseup', stopIconEvent);
          editBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            onEdit();
          });
          hppDiv.appendChild(editBtn);
        }

        if (tIdx === activeTracks.length - 1 && i === pairCount - 1 && isVerified && verifiedItem.note) {
          const qBtn = document.createElement('button');
          qBtn.type = 'button';
          qBtn.className = 'romaine-note-toggle';
          qBtn.textContent = '？';
          qBtn.title = t('overlay.viewNoteTitle');
          qBtn.setAttribute('aria-expanded', 'false');
          hppDiv.appendChild(qBtn);

          const noteEl = document.createElement('p');
          noteEl.className = 'notes romaine-auto-note';
          noteEl.style.display = 'none';
          const escNote = verifiedItem.note
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/\n/g, '<br>');
          noteEl.innerHTML = `（${escNote}）`;

          const stopAll = (e) => {
            e.stopPropagation();
          };
          qBtn.addEventListener('mousedown', stopAll);
          qBtn.addEventListener('mouseup', stopAll);
          qBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const isOpen = noteEl.style.display !== 'none';
            noteEl.style.display = isOpen ? 'none' : 'block';
            qBtn.setAttribute('aria-expanded', String(!isOpen));
            qBtn.classList.toggle('is-open', !isOpen);
          });
          noteElToAppend = noteEl;
        }

        pair.appendChild(hppDiv);
        hppDivs.push(hppDiv);
      });

      const hanDiv = document.createElement('div');
      hanDiv.className = 'romaine-han-line sentence';
      hanDiv.innerHTML = hanLines[i] !== undefined ? hanLines[i] : '';
      pair.appendChild(hanDiv);
      if (interleaveTrans) {
        const transDiv = document.createElement('div');
        transDiv.className = 'romaine-trans-line sentence-translation';
        transDiv.innerHTML = transLines[i] !== undefined ? transLines[i] : '';
        pair.appendChild(transDiv);
      }
      if (noteElToAppend) pair.appendChild(noteElToAppend);
      container.appendChild(pair);
      pairItems.push({ pair, hppDivs, hanDiv, noteEl: noteElToAppend });
    }

    return { container, isVerified, interleaveTrans, pairItems };
  }

  async function renderSentenceOverlay(opts = {}) {
    const rawHan = String(opts.han || '').trim();
    const hanLines = Array.isArray(opts.hanLines) ? opts.hanLines : (rawHan ? rawHan.split('\n') : []);
    const sentText = rawHan || hanLines.join('\n').trim();
    const dialect = detectDialectFromText(opts.dialect) || opts.dialect;
    if (!sentText || !dialect) return null;
    return buildSentenceOverlay({
      sentText,
      hanLines,
      transLines: Array.isArray(opts.transLines) ? opts.transLines : [],
      dialect,
      level: opts.level || '',
      rowId: opts.rowId || '',
      sourceType: opts.sourceType || '',
      word: opts.word || '',
      openBook: opts.openBook || null,
      includeEditBtn: Boolean(opts.includeEditBtn),
      onEdit: opts.onEdit || null,
    });
  }

  async function renderRowOverlay(row) {
    const td3 = row.querySelector('td[data-label="例句"]');
    if (!td3) return;
    if (td3.querySelector('.romaine-interleaved')) return;
    const sentSpan = td3.querySelector('.sentence');
    if (!sentSpan) return;

    const { dialect, level, rowId, sourceType } = detectContextInfo(row);
    if (!dialect) return;
    const cellWord = extractCleanCellWord(row);

    const hanLines = splitSentenceHtmlLines(sentSpan.innerHTML);
    const tmpDiv = document.createElement('div');
    const sentText = hanLines
      .map((h) => {
        tmpDiv.innerHTML = h;
        return (tmpDiv.textContent || '').trim();
      })
      .join('\n')
      .trim();
    if (!sentText) return;

    const openBook = extractRowOpenBook(row, dialect);
    const openBookMap = dialect === 'namxiian'
      ? (openBook.nanMap.size > 0 ? openBook.nanMap : openBook.mainMap)
      : openBook.mainMap;
    const transSpan = td3.querySelector('.sentence-translation');
    const transLines = transSpan ? splitSentenceHtmlLines(transSpan.innerHTML) : [];

    const res = await buildSentenceOverlay({
      sentText,
      hanLines,
      transLines,
      dialect,
      level,
      rowId,
      sourceType,
      word: cellWord,
      openBook,
      includeEditBtn: true,
      onEdit: () => {
        if (window.romaineWorkbench && typeof window.romaineWorkbench.loadRow === 'function') {
          const ctxInfo = detectContextInfo(row);
          window.romaineWorkbench.loadRow({
            han: sentText,
            dialect,
            level,
            rowId,
            sourceType: ctxInfo.sourceType,
            word: extractCleanCellWord(row),
            rowEl: row,
            openBookMap,
          });
        }
      },
    });
    if (!res || !enabled || td3.querySelector('.romaine-interleaved')) return;

    const { container, interleaveTrans } = res;

    sentSpan.style.display = 'none';
    if (interleaveTrans && transSpan) {
      transSpan.style.display = 'none';
      transSpan.dataset.romaineHiddenTrans = '1';
    }
    sentSpan.insertAdjacentElement('afterend', container);
    let after = container.nextElementSibling;
    while (after && after.tagName === 'AUDIO' && (after.style.display === 'none' || after.dataset.skip === 'true')) {
      after = after.nextElementSibling;
    }
    if (after && after.tagName === 'BR') {
      after.style.display = 'none';
      after.dataset.romaineHiddenBr = '1';
      if (interleaveTrans) {
        let afterTrans = transSpan ? transSpan.nextElementSibling : null;
        if (afterTrans && afterTrans.tagName === 'BR') {
          afterTrans.style.display = 'none';
          afterTrans.dataset.romaineHiddenBr = '1';
        }
      }
    }
  }

  async function applyToTable() {
    const generated = document.getElementById('generated');
    if (!generated) return;

    if (!enabled) {
      ensureRaopingMainBar(generated, false);
      syncFirstVisitBanner(generated);
      for (const el of generated.querySelectorAll('.romaine-interleaved')) {
        const td3 = el.closest('td[data-label="例句"]');
        if (td3) {
          for (const br of td3.querySelectorAll('br[data-romaine-hidden-br="1"]')) {
            br.style.display = '';
            delete br.dataset.romaineHiddenBr;
          }
          for (const trEl of td3.querySelectorAll('.sentence-translation[data-romaine-hidden-trans="1"]')) {
            trEl.style.display = '';
            delete trEl.dataset.romaineHiddenTrans;
          }
        }
        el.remove();
      }
      for (const s of generated.querySelectorAll('td[data-label="例句"] .sentence')) {
        s.style.display = '';
      }
      return;
    }

    await ensureVerifiedLoaded();

    const rows = Array.from(generated.querySelectorAll('tr'));
    const hasRaopingRows = rows.some((r) => detectContextInfo(r).dialect === 'ngiaupin');
    ensureRaopingMainBar(generated, hasRaopingRows);

    for (const row of rows) {
      await renderRowOverlay(row);
    }
    syncFirstVisitBanner(generated);
  }

  function scheduleApply() {
    clearTimeout(applyTimer);
    applyTimer = setTimeout(() => {
      applyToTable().catch((err) => console.warn('[romaine-table-overlay]', err));
    }, 60);
  }

  function init() {
    document.addEventListener('click', (e) => {
      if (activeTipEl && activeTipTarget && !activeTipTarget.contains(e.target)) {
        closeStatusTip();
      }
    });
    window.addEventListener('scroll', closeStatusTip, { passive: true });
    applyUnverifiedItalicToDom();
    applyTrustUnderlineToDom();
    syncSettingsControls();

    for (const r of document.querySelectorAll('input[name="romaineNoSandhiMarker"]')) {
      r.addEventListener('change', () => {
        if (r.checked) {
          setNoSandhiMarkerPref(r.value);
          applyNoSandhiMarkerToDom();
        }
      });
    }

    const italicChk = document.getElementById('romaineUnverifiedItalicToggle');
    if (italicChk) {
      italicChk.addEventListener('change', () => {
        setUnverifiedItalicPref(italicChk.checked);
        applyUnverifiedItalicToDom();
      });
    }

    const underlineChk = document.getElementById('romaineTrustUnderlineToggle');
    if (underlineChk) {
      underlineChk.addEventListener('change', () => {
        setTrustUnderlinePref(underlineChk.checked);
        applyTrustUnderlineToDom();
      });
    }

    const raopingSettingChks = Array.from(document.querySelectorAll('input[name="romaineRaopingTrackSetting"]'));
    raopingSettingChks.forEach((chk) => {
      chk.addEventListener('change', () => {
        const checked = raopingSettingChks.filter((x) => x.checked).map((x) => x.value);
        if (!checked.length) {
          chk.checked = true;
          return;
        }
        setRaopingTracksPref(checked);
        syncSettingsControls();
        rerenderRaopingRows();
      });
    });

    const settingsBtn = document.getElementById('settingsBtn');
    if (settingsBtn) {
      settingsBtn.addEventListener('click', syncSettingsControls);
    }

    window.addEventListener('romainePrefsChanged', (e) => {
      syncSettingsControls();
      applyUnverifiedItalicToDom();
      applyTrustUnderlineToDom();
      applyNoSandhiMarkerToDom();
      if (e && e.detail && e.detail.key === 'romaineRaopingTracks' && enabled) {
        rerenderRaopingRows();
      }
    });

    window.addEventListener('hakfaDisplayScriptChanged', () => {
      if (!enabled) return;
      const generated = document.getElementById('generated');
      if (!generated) return;
      for (const row of generated.querySelectorAll('tr')) {
        resetRowOverlay(row);
      }
      scheduleApply();
    });

    window.addEventListener('storage', (e) => {
      if (e && e.key === 'romaineAutoVerifiedCorpus') {
        for (const el of document.querySelectorAll('#generated .romaine-interleaved')) {
          const td3 = el.closest('td[data-label="例句"]');
          if (td3) {
            for (const br of td3.querySelectorAll('br[data-romaine-hidden-br="1"]')) {
              br.style.display = '';
              delete br.dataset.romaineHiddenBr;
            }
          }
          el.remove();
        }
        for (const s of document.querySelectorAll('#generated td[data-label="例句"] .sentence')) {
          s.style.display = '';
        }
        scheduleApply();
      }
    });

    const btn = document.getElementById('autoSentenceHppBtn');
    if (btn) {
      updateToggleButton();
      btn.addEventListener('click', () => {
        enabled = !enabled;
        try {
          localStorage.setItem(STORAGE_KEY, String(enabled));
        } catch {}
        updateToggleButton();
        if (!enabled) {
          syncFirstVisitBanner(document.getElementById('generated'));
        }
        scheduleApply();
      });
    }

    const generated = document.getElementById('generated');
    if (generated) {
      observer = new MutationObserver((mutations) => {
        const hasRelevant = mutations.some((m) =>
          Array.from(m.addedNodes).some(
            (n) =>
              n.nodeType === 1 &&
              !n.classList.contains('romaine-interleaved') &&
              !n.closest?.('.romaine-interleaved')
          )
        );
        if (hasRelevant) {
          scheduleApply();
        } else if (
          mutations.some((m) => m.removedNodes.length > 0) &&
          !generated.querySelector('.romaine-auto-hpp')
        ) {
          syncFirstVisitBanner(generated);
        }
      });
      observer.observe(generated, { childList: true, subtree: true });
      scheduleApply();
    }
  }

  function resetRowOverlay(row) {
    if (!row) return;
    for (const el of row.querySelectorAll('.romaine-interleaved')) {
      const td3 = el.closest('td[data-label="例句"]');
      if (td3) {
        for (const br of td3.querySelectorAll('br[data-romaine-hidden-br="1"]')) {
          br.style.display = '';
          delete br.dataset.romaineHiddenBr;
        }
        for (const trEl of td3.querySelectorAll('.sentence-translation[data-romaine-hidden-trans="1"]')) {
          trEl.style.display = '';
          delete trEl.dataset.romaineHiddenTrans;
        }
      }
      el.remove();
    }
    for (const s of row.querySelectorAll('td[data-label="例句"] .sentence')) {
      s.style.display = '';
    }
  }

  async function upsertVerifiedItem(item, rowEl) {
    if (!item || !item.han) return;
    registerVerifiedItem(item, false);
    if (rowEl && enabled) {
      resetRowOverlay(rowEl);
      await renderRowOverlay(rowEl);
      syncFirstVisitBanner(document.getElementById('generated'));
    } else if (enabled) {
      refreshFromStorage();
    }
  }

  function refreshFromStorage() {
    verifiedByKey = new Map(repoVerifiedByKey);
    verifiedByCjk = new Map(repoVerifiedByCjk);
    mergeLocalVerifiedCorpus();
    const generated = document.getElementById('generated');
    if (generated) {
      for (const row of generated.querySelectorAll('tr')) {
        resetRowOverlay(row);
      }
      scheduleApply();
    }
  }

  function getVerifiedItem(dialect, level, rowId, han) {
    const d = normDialect(dialect || 'xiien');
    const cjk = pureCjk(han);
    const lookup = (dk) => {
      if (rowId && level) {
        const byKey = verifiedByKey.get(`${dk}|${level}|${rowId}`);
        if (byKey) return byKey;
        if (String(rowId).includes('-')) {
          const shortId = String(rowId).split('-')[1];
          const byShort = shortId ? verifiedByKey.get(`${dk}|${level}|${shortId}`) : null;
          if (byShort && (!cjk || pureCjk(byShort.han) === cjk)) return byShort;
        }
      }
      return cjk ? verifiedByCjk.get(`${dk}|${cjk}`) || null : null;
    };
    return lookup(d) || (d === 'namxiian' && level ? lookup('xiien') : null);
  }

  window.romaineTableOverlay = {
    upsertVerifiedItem,
    refreshFromStorage,
    getVerifiedItem,
    renderSentenceOverlay,
    getFeedbackApiUrl,
    parseJsonResponseSafe,
    getSubmitterId,
    getProposalCode,
    getEngineVersion,
    getDataVersion,
    showBlockedAlert,
  };

  document.addEventListener('click', (e) => {
    if (activeSylPopover && !activeSylPopover.contains(e.target)) {
      closeSyllablePopover();
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
