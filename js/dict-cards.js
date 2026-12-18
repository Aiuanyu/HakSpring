/**
 * 主表「辭書式卡片」模式（方案 K，初版）
 *
 * - 主表照舊係 table/tr/td（放送、書籤、熟悉度、無限捲動攏毋使改），
 *   這隻檔案淨加 html.hs-cards 這隻 class，由 dict-cards.css 共 tr 變做卡片；
 *   寬螢幕用 JS 排兩欄 masonry（照行排：每張卡放到較矮个該欄），窄螢幕一欄。
 * - main.js renderCategoryItems() 每畫一列就呼喚 HSDictCards.decorateRow()：
 *   編號鈕搬到詞目行尾、加跨腔牌（常時顯示，點牌開該腔个詞卡）、教典加同義詞行（一詞一鈕，點開 modal）。
 * - 開關：網址加 ?cards=1／?cards=0（記在 localStorage hsDictCards）；這隻分支預設開。
 *
 * 跨腔牌、同義詞 modal 个詞卡用 main.js 个 createComparisonRow() 畫，
 * 音檔、循環、看上下文全部照舊；modal 毋在 #category-table 肚，毋會干擾主表放送。
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'hsDictCards';
  const GAP = 16; // 卡片之間个間距（px），摎 dict-cards.css 个 --hs-gap 共樣
  const TWO_COL_MIN = 720; // 主表闊度到這隻數字正排兩欄
  const DIALECT_ORDER = ['四', '海', '大', '平', '安', '南'];
  const DIALECT_COLOR = {
    四: '#678d3f',
    海: '#76ad67',
    大: '#5898a9',
    平: '#834fa1',
    安: '#974a47',
    南: '#667a57',
  };

  function readEnabled() {
    let param = null;
    try {
      param = new URLSearchParams(window.location.search).get('cards');
    } catch (e) {
      param = null;
    }
    if (param === '1' || param === '0') {
      try {
        localStorage.setItem(STORAGE_KEY, param);
      } catch (e) {
        /* 私密模式等存毋著就算了 */
      }
      return param === '1';
    }
    let stored = null;
    try {
      stored = localStorage.getItem(STORAGE_KEY);
    } catch (e) {
      stored = null;
    }
    return stored === null ? true : stored === '1';
  }

  const enabled = readEnabled();
  if (enabled) document.documentElement.classList.add('hs-cards');

  // ---------------------------------------------------------------------------
  // 小工具
  // ---------------------------------------------------------------------------
  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function accentKeyOf(dialectInfo) {
    return (dialectInfo && dialectInfo.腔) || '';
  }

  function dialectNameOf(accentKey, dialectInfo) {
    if (dialectInfo && dialectInfo.腔名) return dialectInfo.腔名;
    try {
      if (typeof ACCENT_INFO !== 'undefined' && ACCENT_INFO[accentKey]) return ACCENT_INFO[accentKey].腔名;
    } catch (e) {
      /* ACCENT_INFO 在 main.js；無就用腔字 */
    }
    return accentKey;
  }

  function fullSourceNameOf(dialectInfo, isGip) {
    if (!dialectInfo) return '';
    if (isGip) return 'gip' + (dialectInfo.fullLvlName || '');
    return 'cert' + (dialectInfo.腔 || '') + (dialectInfo.級 || '');
  }

  function wordAudioUrl(line, dialectInfo, isGip) {
    try {
      if (typeof constructWordAudioUrl !== 'function') return '';
      let url = constructWordAudioUrl(line, fullSourceNameOf(dialectInfo, isGip));
      if (url && typeof applyAudioProxy === 'function') url = applyAudioProxy(url);
      return url || '';
    } catch (e) {
      return '';
    }
  }

  function readingOf(line, accentKey, isGip) {
    const raw = (line && line['客語標音_顯示']) || '';
    try {
      if (typeof formatPhoneticForDisplay === 'function') {
        return String(formatPhoneticForDisplay(raw, isGip, accentKey) || '').replace(/<[^>]+>/g, '');
      }
    } catch (e) {
      /* 格式化失敗就用原始標音 */
    }
    return raw;
  }

  // 跨腔牌、同義詞个迷你播放：共用一隻 Audio，毋放入 DOM（主表放送靠 audio.media 數音檔）
  let miniAudio = null;
  let miniBtn = null;
  function playMini(url, btn) {
    if (!url) return;
    if (miniAudio && miniBtn === btn && !miniAudio.paused) {
      miniAudio.pause();
      return;
    }
    if (miniAudio) miniAudio.pause();
    if (miniBtn) miniBtn.classList.remove('playing');
    miniAudio = new Audio(url);
    miniBtn = btn;
    btn.classList.add('playing');
    const done = () => btn.classList.remove('playing');
    miniAudio.addEventListener('ended', done);
    miniAudio.addEventListener('pause', done);
    miniAudio.addEventListener('error', done);
    miniAudio.play().catch(done);
  }

  // ---------------------------------------------------------------------------
  // 教典同義詞（data/gip/synonyms/腔.json，scripts/build_gip_synonyms.py 產生）
  // ---------------------------------------------------------------------------
  const SYNONYM_VERSION = '20261020';
  const synonymCache = {};
  function loadSynonyms(accentKey) {
    if (!accentKey) return Promise.resolve(null);
    if (!synonymCache[accentKey]) {
      synonymCache[accentKey] = fetch(
        `data/gip/synonyms/${encodeURIComponent(accentKey)}.json?v=${SYNONYM_VERSION}`,
      )
        .then((res) => (res.ok ? res.json() : null))
        .then((json) => (json && json.words) || null)
        .catch(() => null);
    }
    return synonymCache[accentKey];
  }

  function findGipItem(accentKey, word) {
    const data = window['教典' + accentKey];
    if (!data || !Array.isArray(data.content)) return null;
    return data.content.find((item) => item.客家語 === word) || null;
  }

  function appendSynonyms(tr, line, dialectInfo, isGip, ctx) {
    if (!isGip || !line || !line.客家語) return;
    const accentKey = accentKeyOf(dialectInfo);
    loadSynonyms(accentKey).then((words) => {
      const list = words && words[String(line.客家語).trim()];
      if (!list || list.length === 0) return;
      if (tr.isConnected) addRow(list);
      else window.requestAnimationFrame(() => tr.isConnected && addRow(list));
    });

    function addRow(list) {
      const td3 = tr.querySelector('td[data-label="例句"]');
      if (!td3 || td3.querySelector('.hs-syn')) return;
      const row = el('div', 'hs-syn');
      row.appendChild(el('span', 'hs-syn-label', '同義'));
      list.forEach((word) => {
        const target = findGipItem(accentKey, word);
        if (!target) {
          const span = el('span', 'hs-syn-word hs-syn-missing', word);
          span.title = '這隻詞無在本腔教典詞條';
          row.appendChild(span);
          return;
        }
        const btn = el('button', 'hs-syn-word', word);
        btn.type = 'button';
        btn.title = `看「${word}」个詞卡`;
        btn.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          openModal(
            { line: target, dialectInfo, isGip: true, isDiffWord: false },
            { from: line.客家語, via: '同義詞', label: word },
            ctx,
          );
        });
        row.appendChild(btn);
      });
      td3.classList.add('hs-has-syn');
      td3.appendChild(row);
    }
  }

  // ---------------------------------------------------------------------------
  // 跨腔牌
  // ---------------------------------------------------------------------------
  function appendCrossDialectChips(tr, line, crossResults, isGip, ctx) {
    if (!Array.isArray(crossResults) || crossResults.length === 0) return;
    const td2 = tr.querySelector('td[data-label="詞彙"]');
    if (!td2) return;
    const sorted = crossResults
      .slice()
      .sort((a, b) => DIALECT_ORDER.indexOf(a.accentKey) - DIALECT_ORDER.indexOf(b.accentKey));
    const wrap = el('div', 'hs-xd');
    sorted.forEach((result) => {
      const { foundItem, itemDialectInfo, accentKey } = result;
      if (!foundItem) return;
      const chip = el('span', 'hs-chip');
      chip.style.setProperty('--hs-dc', DIALECT_COLOR[accentKey] || '#888');
      const name = dialectNameOf(accentKey, itemDialectInfo);
      const main = el('button', 'hs-chip-main');
      main.type = 'button';
      main.title = `看${name}个詞卡`;
      main.appendChild(el('span', 'hs-chip-name', name));
      const diffWord = result.isDiffWord || (foundItem.客家語 && foundItem.客家語 !== line.客家語);
      if (diffWord) main.appendChild(el('span', 'hs-chip-word', foundItem.客家語));
      const reading = readingOf(foundItem, accentKey, isGip);
      if (reading) main.appendChild(el('span', 'hs-chip-rd', reading));
      main.addEventListener('click', (event) => {
        event.preventDefault();
        event.stopPropagation();
        openModal(
          { line: foundItem, dialectInfo: itemDialectInfo, isGip, isDiffWord: diffWord },
          { from: line.客家語, via: null, label: name },
          ctx,
        );
      });
      chip.appendChild(main);
      const url = wordAudioUrl(foundItem, itemDialectInfo, isGip);
      if (url) {
        const play = el('button', 'hs-chip-play');
        play.type = 'button';
        play.title = `放${name}个詞彙音檔`;
        play.setAttribute('aria-label', play.title);
        play.innerHTML = '<i class="fas fa-play" aria-hidden="true"></i>';
        play.addEventListener('click', (event) => {
          event.preventDefault();
          event.stopPropagation();
          playMini(url, play);
        });
        chip.appendChild(play);
      }
      wrap.appendChild(chip);
    });
    if (wrap.childNodes.length) td2.appendChild(wrap);
  }

  // ---------------------------------------------------------------------------
  // 列裝飾（main.js renderCategoryItems 呼喚；modal 个詞卡乜用）
  // ---------------------------------------------------------------------------
  function decorateRow(tr, line, dialectInfo, isGip, currentVar, crossResults, ctx) {
    if (!enabled || !tr) return;
    tr.classList.add('hs-card');
    const td1 = tr.querySelector('td.no');
    const td2 = tr.querySelector('td[data-label="詞彙"]');
    const td3 = tr.querySelector('td[data-label="例句"]');
    if (td2) {
      // 華語詞義个 span（td2 直屬、無 class 个該隻）
      const def = Array.from(td2.children).find((c) => c.tagName === 'SPAN' && !c.className);
      if (def) def.classList.add('hs-def');
      // 編號（書籤鈕）搬到詞目行尾
      const bookmark = td1 && td1.querySelector('.bookmarkBtn');
      if (bookmark) {
        bookmark.classList.add('hs-num');
        if (def) def.after(bookmark);
        else td2.appendChild(bookmark);
      }
    }
    if (td3 && td3.classList.contains('empty-sentence-cell')) td3.classList.add('hs-no-sentence');
    let results = crossResults;
    if (!Array.isArray(results)) {
      try {
        results = typeof findCrossDialectRows === 'function' ? findCrossDialectRows(line, dialectInfo, isGip) : [];
      } catch (e) {
        results = [];
      }
    }
    appendCrossDialectChips(tr, line, results, isGip, ctx);
    appendSynonyms(tr, line, dialectInfo, isGip, ctx);
    scheduleLayout();
  }

  // ---------------------------------------------------------------------------
  // Modal：一詞一張卡；同義詞／跨腔牌點落去換卡，頂高有麵包屑摎「轉去」
  // ---------------------------------------------------------------------------
  let modalEl = null;
  let modalStack = [];

  function closeModal() {
    if (!modalEl) return;
    modalEl.remove();
    modalEl = null;
    modalStack = [];
    document.removeEventListener('keydown', onModalKey, true);
    if (miniAudio) miniAudio.pause();
  }

  function onModalKey(event) {
    if (event.key === 'Escape') {
      event.stopPropagation();
      closeModal();
    }
  }

  function openModal(entry, crumb, ctx) {
    const fresh = !ctx || !ctx.inModal;
    if (fresh) modalStack = [];
    modalStack.push({ entry, crumb });
    renderModal();
  }

  function renderModal() {
    const top = modalStack[modalStack.length - 1];
    if (!top) {
      closeModal();
      return;
    }
    if (!modalEl) {
      modalEl = el('div', 'hs-modal-backdrop');
      modalEl.addEventListener('click', (event) => {
        if (event.target === modalEl) closeModal();
      });
      document.body.appendChild(modalEl);
      document.addEventListener('keydown', onModalKey, true);
    }
    modalEl.innerHTML = '';
    const box = el('div', 'hs-modal');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    const head = el('div', 'hs-modal-head');
    const crumb = el('div', 'hs-modal-crumb');
    const parts = [top.crumb.from];
    if (top.crumb.via) parts.push(top.crumb.via);
    parts.push(top.crumb.label);
    crumb.textContent = parts.join(' › ');
    head.appendChild(crumb);
    const back = el('button', 'hs-modal-back', `‹ 轉去${top.crumb.from}`);
    back.type = 'button';
    back.addEventListener('click', () => {
      modalStack.pop();
      if (modalStack.length) renderModal();
      else closeModal();
    });
    head.appendChild(back);
    const close = el('button', 'hs-modal-close', '×');
    close.type = 'button';
    close.title = '關忒';
    close.setAttribute('aria-label', '關忒');
    close.addEventListener('click', closeModal);
    head.appendChild(close);
    box.appendChild(head);

    const { line, dialectInfo, isGip, isDiffWord } = top.entry;
    const table = el('table', 'hs-modal-table');
    const tbody = table.createTBody();
    let row = null;
    try {
      row = createComparisonRow(line, dialectInfo, isGip, isDiffWord);
    } catch (err) {
      console.error('畫詞卡失敗', err);
    }
    if (row) {
      row.classList.add('hs-modal-card');
      row.style.setProperty('--hs-dc', DIALECT_COLOR[accentKeyOf(dialectInfo)] || '#888');
      tbody.appendChild(row);
      decorateRow(row, line, dialectInfo, isGip, '', null, { inModal: true });
    } else {
      tbody.appendChild(el('tr')).appendChild(el('td', '', '這隻詞卡畫毋出來。'));
    }
    box.appendChild(table);
    modalEl.appendChild(box);
    back.focus({ preventScroll: true });
  }

  // ---------------------------------------------------------------------------
  // 兩欄 masonry（照行排：每張卡放到較矮个該欄）
  // ---------------------------------------------------------------------------
  let rafId = 0;
  let observedTbody = null;
  let rowObserver = null;
  let childObserver = null;

  function scheduleLayout() {
    if (!enabled || rafId) return;
    rafId = window.requestAnimationFrame(layout);
  }

  function resetRows(tbody) {
    tbody.classList.remove('hs-masonry');
    tbody.style.height = '';
    Array.from(tbody.rows).forEach((r) => {
      r.style.left = '';
      r.style.top = '';
      r.style.width = '';
    });
  }

  function layout() {
    rafId = 0;
    const table = document.getElementById('category-table');
    if (!table || !table.tBodies[0]) return;
    const tbody = table.tBodies[0];
    watchTbody(tbody);
    const width = tbody.clientWidth || table.clientWidth;
    const narrow = window.matchMedia('(max-width: 768px)').matches;
    if (narrow || width < TWO_COL_MIN) {
      resetRows(tbody);
      return;
    }
    const cols = 2;
    const colW = Math.floor((width - GAP * (cols - 1)) / cols);
    tbody.classList.add('hs-masonry');
    const rows = Array.from(tbody.rows);
    rows.forEach((r) => {
      r.style.width = colW + 'px';
    });
    const heights = rows.map((r) => (r.getClientRects().length ? r.offsetHeight : -1));
    const colH = new Array(cols).fill(0);
    rows.forEach((r, i) => {
      if (heights[i] < 0) return; // 隱藏个列（熟悉度篩選等）
      let c = 0;
      for (let k = 1; k < cols; k += 1) if (colH[k] < colH[c] - 1) c = k;
      r.style.left = c * (colW + GAP) + 'px';
      r.style.top = colH[c] + 'px';
      colH[c] += heights[i] + GAP;
    });
    tbody.style.height = Math.max(0, Math.max(...colH) - GAP) + 'px';
  }

  function watchTbody(tbody) {
    if (observedTbody === tbody) return;
    if (rowObserver) rowObserver.disconnect();
    if (childObserver) childObserver.disconnect();
    observedTbody = tbody;
    if ('ResizeObserver' in window) {
      rowObserver = new ResizeObserver(scheduleLayout);
      rowObserver.observe(tbody);
      Array.from(tbody.rows).forEach((r) => rowObserver.observe(r));
    }
    childObserver = new MutationObserver((mutations) => {
      mutations.forEach((m) => {
        m.addedNodes.forEach((n) => {
          if (n.nodeType === 1 && n.tagName === 'TR' && rowObserver) rowObserver.observe(n);
        });
      });
      scheduleLayout();
    });
    // 淨看加減列；列隱藏（display:none）會改尺寸，由 ResizeObserver 接手。
    // 莫看 style 屬性：layout() 自家會改 style，會變無限循環。
    childObserver.observe(tbody, { childList: true });
  }

  if (enabled) {
    const startObserving = () => {
      const container = document.getElementById('generated');
      if (container) {
        new MutationObserver(scheduleLayout).observe(container, { childList: true });
      }
      window.addEventListener('resize', scheduleLayout);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(scheduleLayout);
      scheduleLayout();
    };
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', startObserving);
    } else {
      startObserving();
    }
  }

  window.HSDictCards = {
    enabled,
    decorateRow,
    relayout: scheduleLayout,
    openModal,
    closeModal,
  };
})();
