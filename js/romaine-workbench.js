/**
 * js/romaine-workbench.js
 * 主頁右側「蘿蔓生菜工作台」：
 *   - 取代舊版 #romanizerContainer 彈窗，由 #header #showRomanizerBtn 開關
 *   - 寬螢幕為右側 sticky 分欄；窄螢幕（手機）為底部可展開抽屜
 *   - 支援自由輸入詞句轉換，也支援直接點選主表例句 ✎ 即時編輯並回存 localStorage
 *   - 回存後即時重繪左側對應列，不須重整頁面
 */
(function () {
  'use strict';

  const STORAGE_KEY = 'romaineAutoVerifiedCorpus';
  const RAOPING_TRACKS_KEY = 'romaineRaopingTracks';
  const CJK_CHAR_TEST_RE = /[\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2ebef}]/u;

  function loadRaopingTracks() {
    if (window.RomaineAutoEngine && typeof window.RomaineAutoEngine.getRaopingTracks === 'function') {
      return window.RomaineAutoEngine.getRaopingTracks();
    }
    const order = ['zhuk', 'zhuolan', 'taoyuan'];
    try {
      const raw = JSON.parse(localStorage.getItem(RAOPING_TRACKS_KEY) || '["zhuk","zhuolan","taoyuan"]');
      if (Array.isArray(raw)) {
        const filtered = order.filter((k) => raw.includes(k));
        if (filtered.length > 0) return filtered;
      }
    } catch {}
    return order.slice();
  }

  function saveRaopingTracks(tracks) {
    if (window.RomaineAutoEngine && typeof window.RomaineAutoEngine.setRaopingTracks === 'function') {
      return window.RomaineAutoEngine.setRaopingTracks(tracks);
    }
    try {
      localStorage.setItem(RAOPING_TRACKS_KEY, JSON.stringify(tracks));
    } catch {}
    return tracks;
  }

  const DIALECT_OPTIONS = [
    { key: 'xiien', label: '四縣' },
    { key: 'namxiian', label: '南四縣' },
    { key: 'hoiliug', label: '海陸' },
    { key: 'taibu', label: '大埔' },
    { key: 'ngiaupin', label: '饒平' },
    { key: 'zhioon', label: '詔安' },
  ];

  const DIALECT_NAME_TO_KEY = {
    四縣: 'xiien',
    北四縣: 'xiien',
    南四縣: 'namxiian',
    '南四縣（美濃）': 'namxiian',
    海陸: 'hoiliug',
    大埔: 'taibu',
    饒平: 'ngiaupin',
    '饒平（新竹）': 'ngiaupin',
    '饒平（卓蘭）': 'ngiaupin',
    '饒平（桃園）': 'ngiaupin',
    詔安: 'zhioon',
  };

  let isOpen = false;
  let isExpandedMobile = false;
  let engine = null;
  let engineDialect = null;
  let currentTokens = [];
  let prevPureCjk = [];
  let manualCharOverrides = new Map();
  let activeCertRef = null;
  let activeLoadedHan = '';
  let activeFreeTextIdentity = '';
  let activeRowEl = null;
  let activeOpenBookMap = null;
  let activeOrigHpp = '';
  let feedbackEditStartedAt = Date.now();
  let inputDebounceTimer = null;

  // DOM refs (created lazily on init)
  let paneEl = null;
  let candPopupEl = null;
  let dialectSel = null;
  let autoChk = null;
  let sandhiChk = null;
  let joinSel = null;
  let scriptSel = null;
  let inputEl = null;
  let tokensEl = null;
  let outputEl = null;
  let outputLabelEl = null;
  let noteEl = null;
  let certBadgeEl = null;
  let statusEl = null;
  let localCountEl = null;
  let pendingListEl = null;
  let isPendingListOpen = false;
  let importFileEl = null;
  let raopingBarEl = null;
  let raopingTracks = loadRaopingTracks();

  function normDialect(d) {
    if (DIALECT_NAME_TO_KEY[d]) return DIALECT_NAME_TO_KEY[d];
    if (window.RomaineAutoEngine && typeof window.RomaineAutoEngine.normalizeDialect === 'function') {
      return window.RomaineAutoEngine.normalizeDialect(d);
    }
    return d || 'xiien';
  }

  function loadVerifiedList() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      if (!Array.isArray(raw)) return [];
      let changed = false;
      const byKey = new Map();
      for (const it of raw) {
        if (!it) continue;
        const ref = it.cert_ref;
        const isCert = Boolean(ref && (ref.sourceType === 'cert' || ref.sourceType === 'loanwords' || (!ref.sourceType && ref.level)));
        const isGip = Boolean(ref && (ref.sourceType === 'gip' || (!ref.level && (ref.id || ref.word))));
        if (isCert && normDialect(ref.dialect || it.dialect) === 'namxiian') {
          it.dialect = 'xiien';
          ref.dialect = 'xiien';
          changed = true;
        }
        if (isGip && ref.id && typeof window.resolveGipWordById === 'function') {
          const cleanWord = window.resolveGipWordById(ref.id, ref.dialect || it.dialect, it.han);
          if (cleanWord && ref.word !== cleanWord) {
            ref.word = cleanWord;
            changed = true;
          }
        }
        if (ref && !ref.level && ref.id && String(ref.id).includes('-')) {
          const lwCharMap = { xiien: '四', hoiliug: '海', taibu: '大', ngiaupin: '平', zhioon: '安' };
          const lwChar = lwCharMap[normDialect(ref.dialect || it.dialect)];
          const lwObj = lwChar ? window[`${lwChar}外`] : null;
          if (lwObj && Array.isArray(lwObj.content)) {
            const hit = lwObj.content.find((e) => e && e.編號 === ref.id);
            if (hit) {
              ref.sourceType = 'loanwords';
              ref.level = '外來';
              if (!ref.word && hit.客家語) ref.word = hit.客家語;
              changed = true;
            }
          }
        }
        const k = buildItemIdentity(it);
        const prev = byKey.get(k);
        if (!prev || (Date.parse(it.updated_at || 0) || 0) >= (Date.parse(prev.updated_at || 0) || 0)) {
          byKey.set(k, it);
        } else {
          changed = true;
        }
      }
      const list = Array.from(byKey.values());
      if (changed) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
        } catch {}
      }
      return list;
    } catch {
      return [];
    }
  }

  function saveVerifiedList(list) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    } catch (e) {
      console.warn('[romaine-workbench] localStorage save failed:', e);
    }
    updateLocalCount(list.length);
  }

  function renderPendingList() {
    if (!pendingListEl) return;
    const list = loadVerifiedList();
    pendingListEl.innerHTML = '';
    if (!list.length) {
      pendingListEl.hidden = true;
      isPendingListOpen = false;
      return;
    }
    const items = [...list].reverse();
    items.forEach((it) => {
      const ref = it.cert_ref || null;
      const dk = normDialect((ref && ref.dialect) || it.dialect || 'xiien');
      const dLabel = DIALECT_OPTIONS.find((x) => x.key === dk)?.label || dk;
      const isCert = Boolean(ref && (ref.sourceType === 'cert' || ref.sourceType === 'loanwords' || (!ref.sourceType && ref.level)));
      const isGip = Boolean(ref && (ref.sourceType === 'gip' || (!ref.level && (ref.id || ref.word))));
      const canJump = isCert || isGip;

      let metaLabel = `${dLabel} 自由輸入`;
      if (isCert) {
        metaLabel = [dLabel, ref.level, ref.id].filter(Boolean).join(' ');
      } else if (isGip) {
        metaLabel = [dLabel, '教典', ref.id].filter(Boolean).join(' ');
      }

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'wb-pending-item';
      btn.title = canJump ? `跳轉至 ${metaLabel}` : '載入此自由輸入至工作台';

      const metaSpan = document.createElement('span');
      metaSpan.className = 'wb-pending-meta';
      metaSpan.textContent = metaLabel;
      btn.appendChild(metaSpan);

      const textSpan = document.createElement('span');
      textSpan.className = 'wb-pending-text';
      const wordPrefix = ref && ref.word ? `${ref.word}｜` : '';
      textSpan.textContent = `${wordPrefix}${it.han || ''}`;
      btn.appendChild(textSpan);

      const jumpSpan = document.createElement('span');
      jumpSpan.className = 'wb-pending-jump';
      jumpSpan.textContent = canJump ? '↗' : '✎';
      btn.appendChild(jumpSpan);

      if (canJump) {
        btn.addEventListener('click', () => {
          if (typeof window.jumpToHakSpringEntry === 'function') {
            const ok = window.jumpToHakSpringEntry({
              ...ref,
              dialect: dk,
              han: it.han || '',
            });
            if (ok) {
              setStatus(`已跳轉至 ${metaLabel}`);
            } else {
              setStatus(`找不到對應條目（${metaLabel}）`);
            }
          }
        });
      } else {
        btn.addEventListener('click', () => {
          loadFreeTextItem(it);
        });
      }
      pendingListEl.appendChild(btn);
    });
  }

  function togglePendingList() {
    if (!localCountEl || !pendingListEl) return;
    const list = loadVerifiedList();
    if (!list.length) {
      isPendingListOpen = false;
      pendingListEl.hidden = true;
      localCountEl.setAttribute('aria-expanded', 'false');
      return;
    }
    isPendingListOpen = !isPendingListOpen;
    pendingListEl.hidden = !isPendingListOpen;
    localCountEl.setAttribute('aria-expanded', String(isPendingListOpen));
    if (isPendingListOpen) renderPendingList();
    updateLocalCount(list.length);
  }

  function updateLocalCount(count) {
    if (!localCountEl) return;
    const n = typeof count === 'number' ? count : loadVerifiedList().length;
    localCountEl.textContent = n > 0 ? `未整合 ${n} 筆 ${isPendingListOpen ? '▴' : '▾'}` : '無本機暫存';
    localCountEl.classList.toggle('has-pending', n > 0);
    localCountEl.disabled = n === 0;
    if (n === 0 && pendingListEl) {
      isPendingListOpen = false;
      pendingListEl.hidden = true;
      localCountEl.setAttribute('aria-expanded', 'false');
    } else if (isPendingListOpen) {
      renderPendingList();
    }
  }

  function buildDom() {
    paneEl = document.getElementById('romaineWorkbenchPane');
    if (!paneEl) return false;

    paneEl.innerHTML = `
      <div class="wb-header">
        <div class="wb-title-row">
          <span class="wb-title">🌿 蘿蔓生菜工作台</span>
          <span class="wb-cert-badge" id="wbCertBadge">自由輸入</span>
          <button type="button" class="wb-detach-btn" id="wbDetachBtn" title="解除例句關聯，切回自由輸入" hidden>&times; 自由輸入</button>
        </div>
        <div class="wb-header-actions">
          <button type="button" class="wb-icon-btn wb-expand-btn" id="wbExpandBtn" title="展開／收合高度" aria-label="展開或收合工作台">⇕</button>
          <button type="button" class="wb-icon-btn" id="wbCloseBtn" title="關閉工作台" aria-label="關閉工作台">&times;</button>
        </div>
      </div>

      <div class="wb-toolbar">
        <select id="wbDialectSelect" aria-label="選擇腔調">
          ${DIALECT_OPTIONS.map((d) => `<option value="${d.key}">${d.label}</option>`).join('')}
        </select>
        <select id="wbJoiningMode" aria-label="連寫模式">
          <option value="none">連寫（無空格）</option>
          <option value="hyphen">連字號（-）</option>
          <option value="space">分音節（空格）</option>
        </select>
        <select id="wbScriptSelect" aria-label="書寫系統">
          <option value="auto">書寫：跟隨全站</option>
          <option value="hpp">書寫：HPP</option>
          <option value="pfs">書寫：四 PFS</option>
          <option value="gip">書寫：GIP</option>
        </select>
        <label class="wb-check"><input type="checkbox" id="wbAutoToggle" checked /> 自動斷詞</label>
        <label class="wb-check"><input type="checkbox" id="wbSandhiToggle" checked /> 變調標示</label>
      </div>

      <div class="wb-raoping-bar" id="wbRaopingBar" style="display:none;">
        <span class="wb-raoping-title">饒平地區：</span>
        <label class="wb-raoping-chip"><input type="checkbox" value="zhuk" /><span class="variant-label variant-label-竹">竹</span>新竹</label>
        <label class="wb-raoping-chip"><input type="checkbox" value="zhuolan" /><span class="variant-label variant-label-卓">卓</span>卓蘭</label>
        <label class="wb-raoping-chip"><input type="checkbox" value="taoyuan" /><span class="variant-label variant-label-桃">桃</span>桃園</label>
      </div>

      <div class="wb-section">
        <textarea id="wbInputHan" rows="3" placeholder="輸入客話漢字，或點左側例句「✎」載入校對…&#10;控制符：- 強制連詞 / = 加連字號 / + 斷開 / ~ 或 # 不變調 / %%註解%%"></textarea>
        <div class="wb-input-actions">
          <button type="button" id="wbConvertBtn" class="wb-btn">重新斷詞</button>
          <button type="button" id="wbNewFreeBtn" class="wb-btn" title="清空目前內容與關聯，開始全新自由輸入">全新輸入</button>
          <span class="wb-status" id="wbStatusLine">準備就緒</span>
        </div>
      </div>

      <div class="wb-section">
        <div class="wb-label">詞彙切分與讀音微調（點詞片換音、右上 U/l 切換大小寫）</div>
        <div class="wb-tokens-wrap" id="wbTokensWrap"></div>
      </div>

      <div class="wb-section">
        <div class="wb-output-head">
          <span class="wb-label" id="wbOutputLabel">羅馬字輸出（HPP）</span>
          <button type="button" id="wbCopyBtn" class="wb-btn wb-btn-sm">複製</button>
        </div>
        <div class="wb-output-box" id="wbOutputHpp"></div>
      </div>

      <div class="wb-section">
        <input type="text" id="wbNoteInput" class="wb-note-input" placeholder="校對備註（選填，將附於例句「？」按鈕）" />
      </div>

      <div class="wb-footer">
        <button type="button" id="wbSaveBtn" class="wb-btn wb-btn-primary">儲存／核可</button>
        <button type="button" id="wbFeedbackBtn" class="wb-btn" title="將修改後个審校結果送出與愛灣語商榷">💬 商榷／回報</button>
        <button type="button" id="wbAdminBtn" class="wb-btn" title="站長回報排行榜與防濫用管理">📋 回報後台</button>
        <button type="button" id="wbDeleteBtn" class="wb-btn wb-btn-danger" title="從本機暫存刪除此筆黃金語料" hidden>刪除此筆</button>
        <button type="button" id="wbExportBtn" class="wb-btn">匯出 JSON</button>
        <button type="button" id="wbImportBtn" class="wb-btn">匯入 JSON</button>
        <input type="file" id="wbImportFile" accept=".json,application/json" style="display:none" />
        <button type="button" class="wb-local-badge" id="wbLocalCountBadge" aria-expanded="false" disabled>無本機暫存</button>
      </div>
      <div class="wb-pending-list" id="wbPendingList" hidden></div>
    `;

    candPopupEl = document.createElement('div');
    candPopupEl.id = 'wbCandPopup';
    candPopupEl.className = 'wb-cand-popup';
    document.body.appendChild(candPopupEl);

    dialectSel = document.getElementById('wbDialectSelect');
    autoChk = document.getElementById('wbAutoToggle');
    sandhiChk = document.getElementById('wbSandhiToggle');
    joinSel = document.getElementById('wbJoiningMode');
    scriptSel = document.getElementById('wbScriptSelect');
    inputEl = document.getElementById('wbInputHan');
    tokensEl = document.getElementById('wbTokensWrap');
    outputEl = document.getElementById('wbOutputHpp');
    outputLabelEl = document.getElementById('wbOutputLabel');
    noteEl = document.getElementById('wbNoteInput');
    certBadgeEl = document.getElementById('wbCertBadge');
    statusEl = document.getElementById('wbStatusLine');
    localCountEl = document.getElementById('wbLocalCountBadge');
    pendingListEl = document.getElementById('wbPendingList');
    importFileEl = document.getElementById('wbImportFile');
    raopingBarEl = document.getElementById('wbRaopingBar');

    if (tokensEl) {
      tokensEl.addEventListener('pointerover', (e) => {
        const chip = e.target.closest('.wb-tok-chip:not(.punct):not(.comment)');
        for (const el of tokensEl.querySelectorAll('.wb-tok-chip.is-hovered')) {
          if (el !== chip) el.classList.remove('is-hovered');
        }
        if (chip) chip.classList.add('is-hovered');
      });
      tokensEl.addEventListener('pointerout', (e) => {
        const chip = e.target.closest('.wb-tok-chip');
        if (chip && (!e.relatedTarget || !chip.contains(e.relatedTarget))) {
          chip.classList.remove('is-hovered');
        }
      });
    }

    if (raopingBarEl) {
      const chks = Array.from(raopingBarEl.querySelectorAll('input[type="checkbox"]'));
      const syncChks = () => {
        chks.forEach((c) => {
          c.checked = raopingTracks.includes(c.value);
        });
      };
      syncChks();
      chks.forEach((c) => {
        c.addEventListener('change', () => {
          const order = ['zhuk', 'zhuolan', 'taoyuan'];
          const checked = chks.filter((x) => x.checked).map((x) => x.value);
          if (!checked.length) {
            c.checked = true;
            return;
          }
          raopingTracks = order.filter((k) => checked.includes(k));
          saveRaopingTracks(raopingTracks);
          render();
        });
      });
    }

    const savedJoin = localStorage.getItem('romanizerJoiningMode');
    if (savedJoin && ['none', 'hyphen', 'space'].includes(savedJoin)) {
      joinSel.value = savedJoin;
    }

    document.getElementById('wbCloseBtn').addEventListener('click', close);
    const detachBtn = document.getElementById('wbDetachBtn');
    if (detachBtn) {
      detachBtn.addEventListener('click', detachCertRef);
    }
    document.getElementById('wbExpandBtn').addEventListener('click', () => {
      isExpandedMobile = !isExpandedMobile;
      paneEl.classList.toggle('is-expanded', isExpandedMobile);
    });

    dialectSel.addEventListener('change', async () => {
      await ensureEngine(dialectSel.value);
      manualCharOverrides.clear();
      runConvert();
    });

    joinSel.addEventListener('change', () => {
      localStorage.setItem('romanizerJoiningMode', joinSel.value);
      render();
    });

    if (scriptSel) {
      scriptSel.addEventListener('change', render);
    }

    sandhiChk.addEventListener('change', render);

    document.getElementById('wbConvertBtn').addEventListener('click', () => {
      manualCharOverrides.clear();
      runConvert();
    });
    const newFreeBtn = document.getElementById('wbNewFreeBtn');
    if (newFreeBtn) newFreeBtn.addEventListener('click', newFreeText);

    inputEl.addEventListener('input', () => {
      clearTimeout(inputDebounceTimer);
      inputDebounceTimer = setTimeout(() => {
        if (autoChk.checked) runConvert();
      }, 150);
    });

    document.getElementById('wbCopyBtn').addEventListener('click', async () => {
      const txt = getPlainJoinedOutput();
      if (!txt) return;
      try {
        await navigator.clipboard.writeText(txt);
        setStatus(`已複製 ${getResolvedScript().toUpperCase()} 結果`);
      } catch {
        setStatus('複製失敗，請手動選取');
      }
    });

    document.getElementById('wbSaveBtn').addEventListener('click', saveCurrentItem);
    const feedbackBtn = document.getElementById('wbFeedbackBtn');
    if (feedbackBtn) feedbackBtn.addEventListener('click', openFeedbackModal);
    const adminBtn = document.getElementById('wbAdminBtn');
    if (adminBtn) adminBtn.addEventListener('click', openAdminModal);
    const deleteBtn = document.getElementById('wbDeleteBtn');
    if (deleteBtn) deleteBtn.addEventListener('click', deleteCurrentItem);
    document.getElementById('wbExportBtn').addEventListener('click', exportJson);
    document.getElementById('wbImportBtn').addEventListener('click', () => importFileEl.click());
    importFileEl.addEventListener('change', handleImportFile);
    if (localCountEl) localCountEl.addEventListener('click', togglePendingList);

    document.addEventListener('click', (e) => {
      if (candPopupEl && candPopupEl.style.display === 'block') {
        if (!candPopupEl.contains(e.target) && !e.target.closest('.wb-tok-chip')) {
          candPopupEl.style.display = 'none';
        }
      }
    });

    window.addEventListener('romainePrefsChanged', () => {
      raopingTracks = loadRaopingTracks();
      if (raopingBarEl) {
        raopingBarEl.querySelectorAll('input[type="checkbox"]').forEach((c) => {
          c.checked = raopingTracks.includes(c.value);
        });
      }
      if (isOpen) render();
    });

    window.addEventListener('hakfaDisplayScriptChanged', () => {
      if (isOpen || currentTokens.length > 0) render();
    });

    updateLocalCount();
    return true;
  }

  function setStatus(msg) {
    if (statusEl) statusEl.textContent = msg;
  }

  async function ensureEngine(dialectKey) {
    const dk = normDialect(dialectKey);
    if (engine && engineDialect === dk) return engine;
    if (typeof window.RomaineAutoEngine !== 'function') return null;
    setStatus(`載入 ${dk} 語料中…`);
    const eng = new window.RomaineAutoEngine();
    await eng.init('.', dk);
    engine = eng;
    engineDialect = dk;
    if (dialectSel && dialectSel.value !== dk) dialectSel.value = dk;
    if (raopingBarEl) raopingBarEl.style.display = dk === 'ngiaupin' ? 'flex' : 'none';
    setStatus(`${eng.dialectLabel || dk} 就緒`);
    return engine;
  }

  function extractPureCjkChars(tokens) {
    const list = [];
    for (const tok of tokens) {
      if (tok.punct || tok.nonCjk || tok.comment) continue;
      for (const ch of Array.from(tok.han || '')) {
        if (CJK_CHAR_TEST_RE.test(ch)) list.push(ch);
      }
    }
    return list;
  }

  function remapOverrides(oldChars, oldMap, newChars) {
    const remapped = new Map();
    if (!oldMap.size || !oldChars.length || !newChars.length) return remapped;
    const m = oldChars.length;
    const n = newChars.length;
    const dp = Array.from({ length: m + 1 }, () => new Uint32Array(n + 1));
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        dp[i][j] = oldChars[i - 1] === newChars[j - 1]
          ? dp[i - 1][j - 1] + 1
          : Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
    let i = m;
    let j = n;
    while (i > 0 && j > 0) {
      if (oldChars[i - 1] === newChars[j - 1]) {
        const ov = oldMap.get(i - 1);
        if (ov) remapped.set(j - 1, ov);
        i--;
        j--;
      } else if (dp[i - 1][j] >= dp[i][j - 1]) {
        i--;
      } else {
        j--;
      }
    }
    return remapped;
  }

  function applyOverridesToTokens(tokens, ovMap) {
    let cjkIdx = 0;
    for (const tok of tokens) {
      if (tok.punct || tok.nonCjk || tok.comment) continue;
      const chars = Array.from(tok.han || '').filter((c) => CJK_CHAR_TEST_RE.test(c));
      const syls = (tok.hpp || '').trim().split(/\s+/).filter(Boolean);
      let changed = false;
      let anyUncertain = false;
      let anyClearNan = false;
      for (let k = 0; k < chars.length; k++) {
        const ov = ovMap.get(cjkIdx + k);
        if (ov && ov.ch === chars[k]) {
          if (ov.syl && syls[k]) {
            syls[k] = ov.syl;
            changed = true;
          }
          if (typeof ov.isUpper === 'boolean' && syls[k]) {
            syls[k] = ov.isUpper
              ? syls[k].charAt(0).toUpperCase() + syls[k].slice(1)
              : syls[k].charAt(0).toLowerCase() + syls[k].slice(1);
            changed = true;
          }
          if (ov.uncertain) anyUncertain = true;
          if (ov.clearNan) anyClearNan = true;
        }
      }
      if (anyUncertain) tok.uncertain = true;
      if (changed) tok.hpp = syls.join(' ');
      if (anyClearNan || (tok.nanHpp && tok.hpp && tok.hpp.toLowerCase() === tok.nanHpp.toLowerCase())) {
        tok.nanHpp = null;
      } else if (tok.nanHpp && tok.hpp && engine && typeof engine._syncCaseWithHpp === 'function') {
        tok.nanHpp = engine._syncCaseWithHpp(tok.nanHpp, tok.hpp);
      }
      cjkIdx += chars.length;
    }
  }

  function recordTokenManualOverride(tokIdx, saveSyl, saveCase, saveUncertain) {
    let cjkIdx = 0;
    for (let t = 0; t < currentTokens.length; t++) {
      const tok = currentTokens[t];
      if (tok.punct || tok.nonCjk || tok.comment) continue;
      const chars = Array.from(tok.han || '').filter((c) => CJK_CHAR_TEST_RE.test(c));
      const syls = (tok.hpp || '').trim().split(/\s+/).filter(Boolean);
      if (t === tokIdx) {
        for (let k = 0; k < chars.length; k++) {
          const prev = manualCharOverrides.get(cjkIdx + k) || { ch: chars[k] };
          if (saveSyl && syls[k]) {
            prev.syl = syls[k];
            if (engineDialect === 'namxiian') prev.clearNan = true;
          }
          if (saveCase && syls[k]) {
            const first = syls[k].charAt(0);
            prev.isUpper = Boolean(first && first !== first.toLowerCase());
          }
          if (saveUncertain) prev.uncertain = Boolean(tok.uncertain);
          manualCharOverrides.set(cjkIdx + k, prev);
        }
        break;
      }
      cjkIdx += chars.length;
    }
  }

  function seedOverridesFromTokens(tokens) {
    manualCharOverrides.clear();
    let cjkIdx = 0;
    for (const tok of tokens) {
      if (tok.punct || tok.nonCjk || tok.comment) continue;
      const chars = Array.from(tok.han || '').filter((c) => CJK_CHAR_TEST_RE.test(c));
      const syls = (tok.hpp || '').trim().split(/\s+/).filter(Boolean);
      for (let k = 0; k < chars.length; k++) {
        if (syls[k]) {
          const first = syls[k].charAt(0);
          manualCharOverrides.set(cjkIdx + k, {
            ch: chars[k],
            syl: syls[k],
            isUpper: Boolean(first && first !== first.toLowerCase()),
            uncertain: Boolean(tok.uncertain),
          });
        }
      }
      cjkIdx += chars.length;
    }
    prevPureCjk = extractPureCjkChars(tokens);
  }

  function runConvert() {
    if (!engine || !inputEl) return;
    const text = inputEl.value;
    if (!text.trim()) {
      currentTokens = [];
      prevPureCjk = [];
      render();
      return;
    }
    const newTokens = engine.segmentAndConvert(text, activeOpenBookMap);
    const newPureCjk = extractPureCjkChars(newTokens);
    if (manualCharOverrides.size > 0 && prevPureCjk.length > 0) {
      manualCharOverrides = remapOverrides(prevPureCjk, manualCharOverrides, newPureCjk);
      applyOverridesToTokens(newTokens, manualCharOverrides);
      if (engineDialect === 'ngiaupin' && typeof engine.populateRaopingSubTokens === 'function') {
        engine.populateRaopingSubTokens(newTokens);
      }
    }
    currentTokens = newTokens;
    prevPureCjk = newPureCjk;
    if (manualCharOverrides.size === 0) {
      activeOrigHpp = engine.formatTokensToHpp(newTokens, 'none');
    }
    render();
  }

  function getWorkbenchScript() {
    return scriptSel && scriptSel.value ? scriptSel.value : 'auto';
  }

  function getResolvedScript() {
    const raw = getWorkbenchScript();
    if (engine && typeof engine._resolveDisplayScript === 'function') {
      return engine._resolveDisplayScript(raw);
    }
    return 'hpp';
  }

  function getPlainJoinedOutput() {
    if (!engine || !currentTokens.length) return '';
    const mode = joinSel ? joinSel.value : 'none';
    const script = getWorkbenchScript();
    if (engineDialect === 'ngiaupin') {
      const tracks = raopingTracks.length ? raopingTracks : ['zhuk'];
      if (tracks.length === 1) {
        return engine.formatTokensToHppForVariant(currentTokens, mode, tracks[0], script);
      }
      const lbl = { zhuk: '竹', zhuolan: '卓', taoyuan: '桃' };
      return tracks
        .map((t) => `[${lbl[t]}] ${engine.formatTokensToHppForVariant(currentTokens, mode, t, script)}`)
        .join('\n');
    }
    return engine.formatTokensToHpp(currentTokens, mode, script);
  }

  function toggleTokenCase(tokIdx) {
    const tok = currentTokens[tokIdx];
    if (!tok || !tok.hpp) return;
    const first = tok.hpp.charAt(0);
    const isUpper = first !== first.toLowerCase();
    const nextUpper = !isUpper;
    tok.hpp = (nextUpper ? first.toUpperCase() : first.toLowerCase()) + tok.hpp.slice(1);
    if (tok.nanHpp) {
      const nanFirst = tok.nanHpp.charAt(0);
      tok.nanHpp = (nextUpper ? nanFirst.toUpperCase() : nanFirst.toLowerCase()) + tok.nanHpp.slice(1);
    }
    recordTokenManualOverride(tokIdx, false, true);
    if (engineDialect === 'ngiaupin' && typeof engine.populateRaopingSubTokens === 'function') {
      engine.populateRaopingSubTokens([tok]);
    }
    render();
  }

  function lookupCandidateMeaning(han, hpp) {
    if (typeof window.getRomaineCandidateMeaning !== 'function') return '';
    return window.getRomaineCandidateMeaning(han, hpp, engineDialect) || '';
  }

  function makeCandidateButton(han, c, onClick) {
    const btn = document.createElement('button');
    btn.type = 'button';

    const hppSpan = document.createElement('span');
    hppSpan.className = 'wb-cand-hpp';
    const script = getWorkbenchScript();
    hppSpan.textContent = engine && typeof engine.formatWordHpp === 'function'
      ? engine.formatWordHpp(c.hpp, 'none', null, script)
      : c.hpp;
    btn.appendChild(hppSpan);

    const gloss = lookupCandidateMeaning(han, c.hpp);
    if (gloss) {
      const glossSpan = document.createElement('span');
      glossSpan.className = 'wb-cand-gloss';
      glossSpan.textContent = gloss;
      glossSpan.title = gloss;
      btn.appendChild(glossSpan);
    }

    const tagSpan = document.createElement('span');
    tagSpan.className = 'wb-cand-tag';
    tagSpan.textContent = c.label || '';
    btn.appendChild(tagSpan);

    btn.addEventListener('click', onClick);
    return btn;
  }

  function openCandidatePopup(tokIdx, anchorEl) {
    const tok = currentTokens[tokIdx];
    if (!tok || tok.punct || tok.nonCjk || tok.comment || !candPopupEl) return;
    candPopupEl.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'wb-cand-head';
    const title = document.createElement('strong');
    title.textContent = tok.displayHan || tok.han;
    head.appendChild(title);

    const ext = document.createElement('a');
    ext.className = 'wb-cand-ext';
    ext.href = `?musiid=hak&ca=${encodeURIComponent(tok.han)}&kiong=${engine ? engine.kiong : 'si'}`;
    ext.target = '_blank';
    ext.rel = 'noopener';
    ext.title = '在新分頁查詞典';
    ext.textContent = '↗';
    head.appendChild(ext);
    candPopupEl.appendChild(head);

    if (tok.candidates && tok.candidates.length > 0) {
      for (const c of tok.candidates) {
        const btn = makeCandidateButton(tok.han, c, () => {
          const oldFirst = (tok.hpp || '').trim().charAt(0);
          const wasUpper = oldFirst && oldFirst !== oldFirst.toLowerCase();
          tok.hpp = wasUpper ? c.hpp.charAt(0).toUpperCase() + c.hpp.slice(1) : c.hpp;
          tok.trust = c.trust;
          tok.label = c.label;
          tok.oov = false;
          recordTokenManualOverride(tokIdx, true, false);
          if (engineDialect === 'ngiaupin' && typeof engine.populateRaopingSubTokens === 'function') {
            engine.populateRaopingSubTokens([tok]);
          }
          candPopupEl.style.display = 'none';
          render();
        });
        candPopupEl.appendChild(btn);
      }
    }

    if (tok.partsMeta && tok.partsMeta.length > 0) {
      for (const pm of tok.partsMeta) {
        if (!pm.candidates || !pm.candidates.length) continue;
        const subLbl = document.createElement('div');
        subLbl.className = 'wb-cand-sub';
        subLbl.textContent = pm.han;
        candPopupEl.appendChild(subLbl);
        for (const c of pm.candidates) {
          const btn = makeCandidateButton(pm.han, c, () => {
            const offset = tok.partsMeta
              .slice(0, tok.partsMeta.indexOf(pm))
              .reduce((s, item) => s + item.sylCount, 0);
            const curSyls = (tok.hpp || '').trim().split(/\s+/).filter(Boolean);
            const repSyls = c.hpp.trim().split(/\s+/).filter(Boolean);
            for (let k = 0; k < pm.sylCount && k < repSyls.length; k++) {
              const oldSyl = curSyls[offset + k] || '';
              const wasUpper = oldSyl && oldSyl.charAt(0) !== oldSyl.charAt(0).toLowerCase();
              curSyls[offset + k] = wasUpper
                ? repSyls[k].charAt(0).toUpperCase() + repSyls[k].slice(1)
                : repSyls[k];
            }
            tok.hpp = curSyls.join(' ');
            recordTokenManualOverride(tokIdx, true, false);
            if (engineDialect === 'ngiaupin' && typeof engine.populateRaopingSubTokens === 'function') {
              engine.populateRaopingSubTokens([tok]);
            }
            candPopupEl.style.display = 'none';
            render();
          });
          candPopupEl.appendChild(btn);
        }
      }
    }

    if ((!tok.candidates || !tok.candidates.length) && (!tok.partsMeta || !tok.partsMeta.length)) {
      const empty = document.createElement('div');
      empty.className = 'wb-cand-sub';
      empty.textContent = '無其他候選讀音';
      candPopupEl.appendChild(empty);
    }

    const capBtn = document.createElement('button');
    capBtn.type = 'button';
    capBtn.textContent = '切換首字母大寫 (Aa)';
    capBtn.addEventListener('click', () => {
      toggleTokenCase(tokIdx);
      candPopupEl.style.display = 'none';
    });
    candPopupEl.appendChild(capBtn);

    const uncertainBtn = document.createElement('button');
    uncertainBtn.type = 'button';
    uncertainBtn.textContent = tok.uncertain ? '✓ 取消「不確定」標記' : '？ 標記為「不確定」';
    uncertainBtn.addEventListener('click', () => {
      tok.uncertain = !tok.uncertain;
      recordTokenManualOverride(tokIdx, false, false, true);
      candPopupEl.style.display = 'none';
      render();
    });
    candPopupEl.appendChild(uncertainBtn);

    const customBtn = document.createElement('button');
    customBtn.type = 'button';
    customBtn.textContent = '自訂讀音…';
    customBtn.addEventListener('click', () => {
      const curSyls = (tok.hpp || '').trim().split(/\s+/).filter(Boolean);
      let defaultInput = curSyls[0] || '';
      for (let i = 1; i < curSyls.length; i++) {
        const isEq = tok.sylBoundaries && tok.sylBoundaries[i - 1] === 'hyphen';
        defaultInput += (isEq ? '=' : ' ') + curSyls[i];
      }

      const val = prompt(
        `輸入「${tok.displayHan || tok.han}」的 HPP 讀音（空格/-/' 分隔音節；= 強制 hyphen；+ 強制空格拆詞）：`,
        defaultInput
      );
      if (val !== null && val.trim()) {
        const rawParts = val.trim().split(/(\s*=\s*|\s*\+\s*|[\s'-]+)/).filter((p) => p && !/^\s+$/.test(p));
        const newSyls = [];
        const newOps = [];
        for (const part of rawParts) {
          if (/^[\s'-]+$/.test(part)) continue;
          if (part.includes('=')) {
            newOps.push('=');
          } else if (part.includes('+')) {
            newOps.push('+');
          } else {
            if (newSyls.length > newOps.length) newOps.push('normal');
            newSyls.push(part.normalize('NFC'));
          }
        }

        const chars = Array.from(tok.han || '');
        const hadEq = tok.sylBoundaries && tok.sylBoundaries.includes('hyphen');
        const hasNewStruct = newOps.includes('=') || newOps.includes('+') || hadEq;

        if (newSyls.length > 0) {
          tok.hpp = newSyls.join(' ');
          if (tok.nanHpp && tok.hpp.toLowerCase() === tok.nanHpp.toLowerCase()) {
            tok.nanHpp = null;
          }
          tok.oov = false;
          tok.trust = 'official';
          tok.label = '人工自訂';
          recordTokenManualOverride(tokIdx, true, true);
          if (engineDialect === 'ngiaupin' && typeof engine.populateRaopingSubTokens === 'function') {
            engine.populateRaopingSubTokens([tok]);
          }

          if (
            hasNewStruct &&
            inputEl &&
            newSyls.length === chars.length &&
            tok.srcStart !== undefined &&
            tok.srcEnd !== undefined
          ) {
            const oldDisp = tok.displayHan || tok.han;
            let rebuilt = chars[0];
            for (let k = 1; k < chars.length; k++) {
              const op = newOps[k - 1];
              if (op === '=' || op === '+') {
                rebuilt += op;
              } else if (oldDisp.includes('-')) {
                rebuilt += '-';
              }
              rebuilt += chars[k];
            }
            if (rebuilt !== oldDisp) {
              const txt = inputEl.value;
              inputEl.value = txt.slice(0, tok.srcStart) + rebuilt + txt.slice(tok.srcEnd);
              candPopupEl.style.display = 'none';
              runConvert();
              return;
            }
          }
          render();
        }
      }
      candPopupEl.style.display = 'none';
    });
    candPopupEl.appendChild(customBtn);

    candPopupEl.style.display = 'block';
    const rect = anchorEl.getBoundingClientRect();
    const popRect = candPopupEl.getBoundingClientRect();
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - popRect.width - 8));
    let top = rect.bottom + 6;
    if (top + popRect.height > window.innerHeight - 8) {
      top = Math.max(8, rect.top - popRect.height - 6);
    }
    candPopupEl.style.left = `${Math.round(left)}px`;
    candPopupEl.style.top = `${Math.round(top)}px`;
  }

  function render() {
    if (!tokensEl || !outputEl || !engine) return;
    tokensEl.innerHTML = '';

    currentTokens.forEach((tok, idx) => {
      const chip = document.createElement('div');
      chip.className = 'wb-tok-chip';
      if (tok.punct) chip.classList.add('punct');
      else if (tok.comment) chip.classList.add('comment');
      else if (tok.oov) chip.classList.add('oov');
      else if (tok.trust === 'supp-nisim') chip.classList.add('supp-nisim');
      else if (tok.trust === 'supp-derived') chip.classList.add('supp-derived');
      else if (tok.candidates && tok.candidates.length > 1) chip.classList.add('poly');
      if (tok.uncertain) chip.classList.add('uncertain');

      if (tok.comment) {
        chip.textContent = tok.han;
      } else if (tok.punct || tok.nonCjk) {
        chip.textContent = tok.han === '\n' ? '↵' : tok.han;
      } else {
        const hanSpan = document.createElement('span');
        hanSpan.className = 'wb-tok-han';
        hanSpan.textContent = tok.han;
        chip.appendChild(hanSpan);

        const hppSpan = document.createElement('span');
        hppSpan.className = 'wb-tok-hpp';
        hppSpan.textContent = engine.formatWordHpp(tok.hpp, joinSel ? joinSel.value : 'none', tok.sylBoundaries, getWorkbenchScript());
        chip.appendChild(hppSpan);

        const caseBtn = document.createElement('button');
        caseBtn.type = 'button';
        caseBtn.className = 'wb-tok-case';
        const first = (tok.hpp || '').charAt(0);
        caseBtn.textContent = first && first !== first.toLowerCase() ? 'l' : 'U';
        caseBtn.title = '切換首字母大小寫';
        caseBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          toggleTokenCase(idx);
        });
        chip.appendChild(caseBtn);

        chip.addEventListener('click', (e) => {
          e.stopPropagation();
          openCandidatePopup(idx, chip);
        });
      }
      tokensEl.appendChild(chip);
    });

    const mode = joinSel ? joinSel.value : 'none';
    const useSandhi = Boolean(sandhiChk && sandhiChk.checked);
    const script = getWorkbenchScript();
    const resolved = getResolvedScript();
    if (outputLabelEl) {
      const rawChoice = getWorkbenchScript();
      const note = rawChoice === 'pfs' && resolved !== 'pfs' ? '（PFS 僅四縣）' : '';
      outputLabelEl.textContent = `羅馬字輸出（${resolved.toUpperCase()}）${note}`;
    }
    if (engineDialect === 'ngiaupin' && (raopingTracks.length > 1 || raopingTracks[0] !== 'zhuk')) {
      const tracks = raopingTracks.length ? raopingTracks : ['zhuk'];
      const meta = {
        zhuk: { badge: '竹', cls: 'variant-label-竹', title: '新竹饒平（含 6 條連讀變調）' },
        zhuolan: { badge: '卓', cls: 'variant-label-卓', title: '卓蘭饒平（本調，尚無官方變調規則）' },
        taoyuan: { badge: '桃', cls: 'variant-label-桃', title: '桃園饒平（本調，尚無官方變調規則）' },
      };
      const italicUnverified =
        window.RomaineAutoEngine && typeof window.RomaineAutoEngine.getUnverifiedItalic === 'function'
          ? window.RomaineAutoEngine.getUnverifiedItalic()
          : true;
      const rowsHtml = tracks
        .map((t) => {
          const m = meta[t];
          let bodyHtml = '';
          let noteHtml = '';
          if (t === 'zhuk') {
            bodyHtml = useSandhi
              ? engine.formatTokensToSandhiHtml(currentTokens, mode, null, script)
              : engine.formatTokensToHpp(currentTokens, mode, script);
          } else {
            bodyHtml = engine.formatTokensToVariantHtml(currentTokens, mode, t, italicUnverified, script);
            if (useSandhi) {
              noteHtml = '<span class="wb-no-sandhi-note" title="尚無官方卓蘭／桃園連讀變調規則">本調</span>';
            }
          }
          return `<div class="wb-track-row"><span class="wb-track-badge"><span class="variant-label ${m.cls}" title="${m.title}">${m.badge}</span>${noteHtml}</span><span class="wb-track-text">${bodyHtml}</span></div>`;
        })
        .join('');
      outputEl.innerHTML = `<div class="wb-track-list">${rowsHtml}</div>`;
    } else if (useSandhi) {
      outputEl.innerHTML = engine.formatTokensToSandhiHtml(currentTokens, mode, null, script);
    } else {
      outputEl.textContent = engine.formatTokensToHpp(currentTokens, mode, script);
    }
  }

  function buildItemIdentity(it) {
    const d = normDialect((it.cert_ref && it.cert_ref.dialect) || it.dialect || 'xiien');
    const lvl = (it.cert_ref && it.cert_ref.level) || '';
    const id = (it.cert_ref && it.cert_ref.id) || '';
    if (id) return `id:${d}|${lvl}|${id}`;
    return `han:${d}|${(it.han || '').trim()}`;
  }

  function saveCurrentItem() {
    if (!engine || !inputEl) return;
    const han = inputEl.value.trim();
    if (!han) {
      setStatus('請先輸入或載入例句');
      return;
    }
    const dialect = dialectSel ? dialectSel.value : 'xiien';
    if (activeCertRef && activeLoadedHan) {
      const toPureCjk = (s) =>
        String(s || '')
          .replace(/%%.*?%%/g, '')
          .replace(/[^\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2ebef}]/gu, '');
      const origCjk = toPureCjk(activeLoadedHan);
      const curCjk = toPureCjk(han);
      if (origCjk && curCjk && origCjk !== curCjk && !origCjk.includes(curCjk) && !curCjk.includes(origCjk)) {
        const origCounts = new Map();
        for (const ch of Array.from(origCjk)) origCounts.set(ch, (origCounts.get(ch) || 0) + 1);
        let shared = 0;
        for (const ch of Array.from(curCjk)) {
          const n = origCounts.get(ch) || 0;
          if (n > 0) {
            shared++;
            origCounts.set(ch, n - 1);
          }
        }
        const minLen = Math.min(Array.from(origCjk).length, Array.from(curCjk).length);
        if (minLen > 0 && shared / minLen < 0.4) {
          const badgeLabel = certBadgeEl ? certBadgeEl.textContent : '原載入例句';
          const ok = confirm(
            `目前輸入的文句與「${badgeLabel}」原句差異過大，繼續儲存將會覆蓋「${badgeLabel}」：\n\n原句：${activeLoadedHan}\n現句：${han}\n\n確定要覆蓋嗎？（若要存成自由輸入，請按「取消」，再點標題列的「× 自由輸入」）`
          );
          if (!ok) {
            setStatus('已取消儲存；可點「× 自由輸入」解除關聯');
            return;
          }
        }
      }
    }
    const isCertRow = activeCertRef && (activeCertRef.sourceType === 'cert' || (!activeCertRef.sourceType && activeCertRef.level));
    const certDialect =
      activeCertRef && activeCertRef.dialect
        ? (isCertRow && activeCertRef.dialect === 'namxiian' ? 'xiien' : activeCertRef.dialect)
        : null;
    const saveDialect = certDialect || dialect;
    const xiienEng = saveDialect === 'xiien' && dialect === 'namxiian' ? engines.get('xiien') : null;
    let tokensToSave = currentTokens;
    if (xiienEng) {
      tokensToSave = xiienEng.segmentAndConvert(han, activeOpenBookMap);
      applyOverridesToTokens(tokensToSave, manualCharOverrides);
    }
    const cleanTokens = tokensToSave.map((t) => {
      const out = { han: t.han, hpp: t.hpp || '' };
      if (t.punct) out.punct = true;
      if (t.nonCjk) out.nonCjk = true;
      if (t.comment) out.comment = true;
      if (t.noSandhi) out.noSandhi = t.noSandhi;
      if (t.sylBoundaries) out.sylBoundaries = t.sylBoundaries;
      if (t.nanHpp) out.nanHpp = t.nanHpp;
      else if (t.nanHpp === null) out.nanHpp = null;
      return out;
    });
    const item = {
      dialect: saveDialect,
      han,
      tokens: cleanTokens,
      joined_hpp: (xiienEng || engine).formatTokensToHpp(tokensToSave, 'none'),
      note: noteEl ? noteEl.value.trim() : '',
      updated_at: new Date().toISOString(),
    };
    if (activeCertRef && (activeCertRef.id || activeCertRef.sourceType)) {
      item.cert_ref = { ...activeCertRef, dialect: saveDialect };
    }

    const list = loadVerifiedList();
    const key = buildItemIdentity(item);
    let idx = list.findIndex((existing) => buildItemIdentity(existing) === key);
    if (idx < 0 && !item.cert_ref && activeFreeTextIdentity) {
      idx = list.findIndex((existing) => buildItemIdentity(existing) === activeFreeTextIdentity);
    }
    if (idx >= 0) list[idx] = item;
    else list.push(item);
    if (!item.cert_ref) {
      activeFreeTextIdentity = key;
      if (certBadgeEl) certBadgeEl.textContent = '自由輸入（編輯已存）';
    }
    saveVerifiedList(list);
    if (isPendingListOpen) renderPendingList();
    updateDeleteBtnState();

    if (item.cert_ref) {
      if (window.romaineTableOverlay && typeof window.romaineTableOverlay.upsertVerifiedItem === 'function') {
        window.romaineTableOverlay.upsertVerifiedItem(item, activeRowEl);
      }
      if (paneEl) paneEl.classList.add('is-saved');
      setStatus('已儲存至本機並更新左表 ✓');
    } else {
      if (paneEl) paneEl.classList.add('is-saved');
      setStatus('已儲存自由輸入至本機 ✓');
    }
  }

  function findCurrentLocalIndex(list) {
    if (!Array.isArray(list) || !list.length) return -1;
    const dialect = dialectSel ? dialectSel.value : 'xiien';
    const isCertRow = activeCertRef && (activeCertRef.sourceType === 'cert' || (!activeCertRef.sourceType && activeCertRef.level));
    const certDialect =
      activeCertRef && activeCertRef.dialect
        ? (isCertRow && activeCertRef.dialect === 'namxiian' ? 'xiien' : activeCertRef.dialect)
        : null;
    if (activeCertRef && (activeCertRef.id || activeCertRef.sourceType)) {
      const refKey = buildItemIdentity({
        dialect: certDialect || dialect,
        han: inputEl ? inputEl.value.trim() : '',
        cert_ref: { ...activeCertRef, dialect: certDialect || dialect },
      });
      return list.findIndex((existing) => buildItemIdentity(existing) === refKey);
    }
    if (activeFreeTextIdentity) {
      const idx = list.findIndex((existing) => buildItemIdentity(existing) === activeFreeTextIdentity);
      if (idx >= 0) return idx;
    }
    const han = inputEl ? inputEl.value.trim() : '';
    if (!han) return -1;
    const hanKey = buildItemIdentity({ dialect, han });
    return list.findIndex((existing) => buildItemIdentity(existing) === hanKey);
  }

  function updateDeleteBtnState() {
    const deleteBtn = document.getElementById('wbDeleteBtn');
    if (!deleteBtn) return;
    const idx = findCurrentLocalIndex(loadVerifiedList());
    deleteBtn.hidden = idx < 0;
  }

  function deleteCurrentItem() {
    const list = loadVerifiedList();
    const idx = findCurrentLocalIndex(list);
    if (idx < 0) return;
    if (!confirm('確定要從本機暫存刪除此筆黃金語料嗎？')) return;
    const removed = list.splice(idx, 1)[0];
    saveVerifiedList(list);
    activeFreeTextIdentity = '';
    if (!activeCertRef && certBadgeEl) certBadgeEl.textContent = '自由輸入';
    if (paneEl) paneEl.classList.remove('is-saved');
    if (isPendingListOpen) renderPendingList();
    updateDeleteBtnState();
    if (removed && removed.cert_ref && window.romaineTableOverlay && typeof window.romaineTableOverlay.refreshFromStorage === 'function') {
      window.romaineTableOverlay.refreshFromStorage();
    }
    setStatus('已從本機暫存刪除此筆');
  }

  function exportJson() {
    const list = loadVerifiedList();
    if (!list.length) {
      setStatus('目前無本機待匯出資料');
      return;
    }
    const payload = {
      schema: 'hakspring-romaine-verified-v1',
      exported_at: new Date().toISOString(),
      count: list.length,
      items: list,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `romaine-verified-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setStatus(`已匯出 ${list.length} 筆 JSON`);
  }

  function handleImportFile(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result || '{}'));
        const incoming = Array.isArray(parsed) ? parsed : (parsed.items || []);
        const list = loadVerifiedList();
        const byKey = new Map(list.map((it) => [buildItemIdentity(it), it]));
        let added = 0;
        let updated = 0;
        for (const it of incoming) {
          if (!it || !it.han) continue;
          const k = buildItemIdentity(it);
          const prev = byKey.get(k);
          const inTs = Date.parse(it.updated_at || 0) || 0;
          const prevTs = prev ? (Date.parse(prev.updated_at || 0) || 0) : -1;
          if (!prev) {
            byKey.set(k, it);
            added++;
          } else if (inTs >= prevTs) {
            byKey.set(k, it);
            updated++;
          }
        }
        const merged = Array.from(byKey.values());
        saveVerifiedList(merged);
        if (isPendingListOpen) renderPendingList();
        updateDeleteBtnState();
        if (window.romaineTableOverlay && typeof window.romaineTableOverlay.refreshFromStorage === 'function') {
          window.romaineTableOverlay.refreshFromStorage();
        }
        setStatus(`匯入完成：新增 ${added}、更新 ${updated}`);
      } catch {
        setStatus('JSON 格式錯誤，匯入失敗');
      } finally {
        e.target.value = '';
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  function updateHeaderToggleBtn() {
    const btn = document.getElementById('showRomanizerBtn');
    if (!btn) return;
    btn.classList.toggle('is-active', isOpen);
    btn.setAttribute('aria-pressed', String(isOpen));
  }

  function updateStickyTop() {
    if (!paneEl || !isOpen) return;
    const headerEl = document.getElementById('header');
    const summaryEl = document.getElementById('results-summary');
    let bottom = 12;
    if (headerEl) {
      const hStyle = getComputedStyle(headerEl);
      const hTop = parseFloat(hStyle.top) || 10;
      bottom = Math.max(bottom, hTop + headerEl.offsetHeight);
    }
    if (summaryEl && summaryEl.offsetParent !== null && getComputedStyle(summaryEl).display !== 'none') {
      const sStyle = getComputedStyle(summaryEl);
      const sTop = parseFloat(sStyle.top) || 80;
      bottom = Math.max(bottom, sTop + summaryEl.offsetHeight);
    }
    paneEl.style.setProperty('--wb-sticky-top', `${Math.max(12, Math.ceil(bottom + 8))}px`);
  }

  function open() {
    if (!paneEl && !buildDom()) return;
    isOpen = true;
    paneEl.hidden = false;
    document.body.classList.add('romaine-workbench-open');
    updateHeaderToggleBtn();
    updateStickyTop();
    const d = dialectSel ? dialectSel.value : 'xiien';
    ensureEngine(d).then(() => {
      if (inputEl && inputEl.value.trim() && currentTokens.length === 0) {
        runConvert();
      }
    });
  }

  function close() {
    isOpen = false;
    if (paneEl) paneEl.hidden = true;
    if (candPopupEl) candPopupEl.style.display = 'none';
    document.body.classList.remove('romaine-workbench-open');
    if (activeRowEl) {
      activeRowEl.classList.remove('romaine-row-editing');
      activeRowEl = null;
    }
    updateHeaderToggleBtn();
  }

  function toggle() {
    if (isOpen) close();
    else open();
  }

  function newFreeText() {
    activeCertRef = null;
    activeLoadedHan = '';
    activeFreeTextIdentity = '';
    activeOpenBookMap = null;
    if (activeRowEl) {
      activeRowEl.classList.remove('romaine-row-editing');
      activeRowEl = null;
    }
    if (certBadgeEl) certBadgeEl.textContent = '自由輸入';
    const detachBtn = document.getElementById('wbDetachBtn');
    if (detachBtn) detachBtn.hidden = true;
    if (paneEl) paneEl.classList.remove('is-saved');
    if (inputEl) {
      inputEl.value = '';
      inputEl.focus();
    }
    if (noteEl) noteEl.value = '';
    manualCharOverrides.clear();
    currentTokens = [];
    prevPureCjk = [];
    activeOrigHpp = '';
    feedbackEditStartedAt = Date.now();
    render();
    updateDeleteBtnState();
    setStatus('已清空，可開始全新自由輸入');
  }

  function detachCertRef() {
    activeCertRef = null;
    activeLoadedHan = '';
    activeFreeTextIdentity = '';
    activeOpenBookMap = null;
    if (activeRowEl) {
      activeRowEl.classList.remove('romaine-row-editing');
      activeRowEl = null;
    }
    if (certBadgeEl) certBadgeEl.textContent = '自由輸入';
    const detachBtn = document.getElementById('wbDetachBtn');
    if (detachBtn) detachBtn.hidden = true;
    if (paneEl) paneEl.classList.remove('is-saved');
    updateDeleteBtnState();
    setStatus('已解除例句關聯，切為自由輸入');
  }

  async function loadFreeTextItem(it) {
    if (!it) return;
    open();
    if (paneEl) paneEl.classList.remove('is-saved');
    const dk = normDialect(it.dialect || (dialectSel ? dialectSel.value : 'xiien'));
    activeCertRef = null;
    activeLoadedHan = '';
    activeFreeTextIdentity = buildItemIdentity(it);
    activeOpenBookMap = null;
    if (activeRowEl) {
      activeRowEl.classList.remove('romaine-row-editing');
      activeRowEl = null;
    }
    if (certBadgeEl) certBadgeEl.textContent = '自由輸入（編輯已存）';
    const detachBtn = document.getElementById('wbDetachBtn');
    if (detachBtn) detachBtn.hidden = true;
    if (dialectSel) dialectSel.value = dk;
    await ensureEngine(dk);
    if (inputEl) inputEl.value = it.han || '';
    if (noteEl) noteEl.value = it.note || '';
    if (it.tokens && it.tokens.length) {
      const freshTokens = engine.segmentAndConvert(inputEl.value, null);
      seedOverridesFromTokens(it.tokens);
      const newPure = extractPureCjkChars(freshTokens);
      const remapped = remapOverrides(prevPureCjk, manualCharOverrides, newPure);
      manualCharOverrides = remapped;
      applyOverridesToTokens(freshTokens, manualCharOverrides);
      currentTokens = freshTokens;
      prevPureCjk = newPure;
      activeOrigHpp = it.joined_hpp || engine.formatTokensToHpp(freshTokens, 'none');
      feedbackEditStartedAt = Date.now();
      render();
      updateDeleteBtnState();
      setStatus('已載入既有自由輸入校對');
    } else {
      manualCharOverrides.clear();
      feedbackEditStartedAt = Date.now();
      runConvert();
      updateDeleteBtnState();
      setStatus('已載入自由輸入');
    }
  }

  async function openWithText(text, dialectNameOrKey) {
    open();
    if (paneEl) paneEl.classList.remove('is-saved');
    const dk = normDialect(dialectNameOrKey || (dialectSel ? dialectSel.value : 'xiien'));
    activeCertRef = null;
    activeLoadedHan = '';
    activeFreeTextIdentity = '';
    activeOpenBookMap = null;
    if (activeRowEl) {
      activeRowEl.classList.remove('romaine-row-editing');
      activeRowEl = null;
    }
    if (certBadgeEl) certBadgeEl.textContent = '自由輸入';
    const detachBtn = document.getElementById('wbDetachBtn');
    if (detachBtn) detachBtn.hidden = true;
    if (noteEl) noteEl.value = '';
    if (dialectSel) dialectSel.value = dk;
    await ensureEngine(dk);
    if (inputEl) inputEl.value = text || '';
    manualCharOverrides.clear();
    feedbackEditStartedAt = Date.now();
    runConvert();
    updateDeleteBtnState();
    setStatus('已載入自由輸入');
  }

  async function loadRow(meta) {
    open();
    if (paneEl) paneEl.classList.remove('is-saved');
    const isCertMeta = meta.sourceType === 'cert' || (!meta.sourceType && Boolean(meta.level));
    const rawDk = normDialect(meta.dialect || 'xiien');
    const dk = isCertMeta && rawDk === 'namxiian' ? 'xiien' : rawDk;
    if (activeRowEl && activeRowEl !== meta.rowEl) {
      activeRowEl.classList.remove('romaine-row-editing');
    }
    activeRowEl = meta.rowEl || null;
    if (activeRowEl) activeRowEl.classList.add('romaine-row-editing');

    activeOpenBookMap = meta.openBookMap || null;
    activeLoadedHan = meta.han || '';
    activeFreeTextIdentity = '';
    activeCertRef = (meta.rowId || meta.sourceType)
      ? {
          dialect: dk,
          level: meta.level || '',
          id: meta.rowId || '',
          word: meta.word || '',
          sourceType: meta.sourceType || (meta.level ? 'cert' : ''),
        }
      : null;

    if (certBadgeEl) {
      const parts = [DIALECT_OPTIONS.find((x) => x.key === dk)?.label || dk, meta.level, meta.rowId].filter(Boolean);
      certBadgeEl.textContent = parts.length ? parts.join(' ') : '例句校對';
    }
    const detachBtn = document.getElementById('wbDetachBtn');
    if (detachBtn) detachBtn.hidden = !activeCertRef;

    if (dialectSel) dialectSel.value = dk;
    await ensureEngine(dk);

    const existing =
      window.romaineTableOverlay && typeof window.romaineTableOverlay.getVerifiedItem === 'function'
        ? window.romaineTableOverlay.getVerifiedItem(dk, meta.level, meta.rowId, meta.han)
        : null;

    if (existing && existing.tokens && existing.tokens.length) {
      if (inputEl) inputEl.value = existing.han || meta.han || '';
      if (noteEl) noteEl.value = existing.note || '';
      const freshTokens = engine.segmentAndConvert(inputEl.value, activeOpenBookMap);
      // 將已校對 token 讀音與邊界套回 freshTokens（保留 candidates 供點選微調）
      seedOverridesFromTokens(existing.tokens);
      const newPure = extractPureCjkChars(freshTokens);
      const remapped = remapOverrides(prevPureCjk, manualCharOverrides, newPure);
      manualCharOverrides = remapped;
      applyOverridesToTokens(freshTokens, manualCharOverrides);
      currentTokens = freshTokens;
      prevPureCjk = newPure;
      activeOrigHpp = existing.joined_hpp || engine.formatTokensToHpp(freshTokens, 'none');
      feedbackEditStartedAt = Date.now();
      render();
      updateDeleteBtnState();
      setStatus('已載入既有校對版本');
    } else {
      if (inputEl) inputEl.value = meta.han || '';
      if (noteEl) noteEl.value = '';
      manualCharOverrides.clear();
      feedbackEditStartedAt = Date.now();
      runConvert();
      updateDeleteBtnState();
      setStatus('已載入例句，待校對');
    }
  }

  const GITHUB_ISSUES_NEW_URL = 'https://github.com/Aiuanyu/HakSpring/issues/new';
  let fbModalEl = null;
  let fbTurnstileWidgetId = null;
  let fbTurnstileToken = '';
  let fbTurnstileScriptPromise = null;

  function getFeedbackApiUrl() {
    if (window.romaineTableOverlay && typeof window.romaineTableOverlay.getFeedbackApiUrl === 'function') {
      return window.romaineTableOverlay.getFeedbackApiUrl();
    }
    try {
      const host = window.location && window.location.hostname;
      if (host === 'localhost' || host === '127.0.0.1' || /\.hakspring\.pages\.dev$/.test(host) || host === 'hakspring.pages.dev') {
        return '/api/feedback';
      }
    } catch {}
    return 'https://hakspring.pages.dev/api/feedback';
  }

  async function parseJsonResponseSafe(resp) {
    if (window.romaineTableOverlay && typeof window.romaineTableOverlay.parseJsonResponseSafe === 'function') {
      return window.romaineTableOverlay.parseJsonResponseSafe(resp);
    }
    const text = await resp.text();
    try {
      return text ? JSON.parse(text) : null;
    } catch {
      return { _nonJson: true, error: `伺服器回應非 JSON（HTTP ${resp.status}）` };
    }
  }

  function getSubmitterId() {
    if (window.romaineTableOverlay && typeof window.romaineTableOverlay.getSubmitterId === 'function') {
      return window.romaineTableOverlay.getSubmitterId();
    }
    try {
      let sid = localStorage.getItem('romaineFeedbackSubmitterId');
      if (!sid) {
        sid = `sub-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
        localStorage.setItem('romaineFeedbackSubmitterId', sid);
      }
      return sid;
    } catch {
      return '';
    }
  }

  async function getFeedbackVersions() {
    const engine_ver = (window.romaineTableOverlay && typeof window.romaineTableOverlay.getEngineVersion === 'function')
      ? window.romaineTableOverlay.getEngineVersion()
      : 'romaine-auto.js';
    const data_ver = (window.romaineTableOverlay && typeof window.romaineTableOverlay.getDataVersion === 'function')
      ? await window.romaineTableOverlay.getDataVersion()
      : '';
    return { engine_ver, data_ver };
  }

  function hasSubstantialFeedbackChange({ origHpp = '', proposedHpp = '', note = '' }) {
    const o = String(origHpp || '').trim();
    const p = String(proposedHpp || '').trim();
    const n = String(note || '').trim();
    if (!p) return false;
    return (o !== '' && p !== o) || n.length >= 8;
  }

  function buildGithubFeedbackUrl(payload) {
    const dialectLabel = DIALECT_OPTIONS.find((x) => x.key === payload.dialect)?.label || payload.dialect;
    const refParts = payload.source_ref
      ? [payload.source_ref.level, payload.source_ref.id].filter(Boolean).join(' ')
      : '自由輸入';
    const hanShort = String(payload.han || '').slice(0, 20);
    const title = `[Romaine 商榷] ${dialectLabel} ${refParts}：${hanShort}`;

    const fullJson = JSON.stringify(
      {
        dialect: payload.dialect,
        han: payload.han,
        joined_hpp: payload.proposed_hpp,
        note: payload.note || undefined,
        cert_ref: payload.source_ref || undefined,
        tokens: payload.tokens,
      },
      null,
      2,
    );

    const buildBody = (jsonBlock) => [
      `### 審校商榷（${dialectLabel}｜${refParts || '自由輸入'}）`,
      '',
      `- **漢字原文**：${payload.han}`,
      `- **系統原輸出（HPP）**：\`${payload.orig_hpp || '（無）'}\``,
      `- **建議修改（HPP）**：\`${payload.proposed_hpp}\``,
      payload.note ? `- **說明／理由**：${payload.note}` : '',
      '',
      jsonBlock ? `### 工作台結構化資料\n\`\`\`json\n${jsonBlock}\n\`\`\`` : '',
    ]
      .filter((l) => l !== '')
      .join('\n');

    let body = buildBody(fullJson);
    if (body.length > 5500) {
      const compactJson = JSON.stringify({
        dialect: payload.dialect,
        han: payload.han,
        orig_hpp: payload.orig_hpp,
        joined_hpp: payload.proposed_hpp,
        note: payload.note || undefined,
      });
      body = buildBody(compactJson);
    }

    const params = new URLSearchParams({
      title,
      body,
      labels: 'romaine-feedback',
    });
    return `${GITHUB_ISSUES_NEW_URL}?${params.toString()}`;
  }

  function loadTurnstileScript() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (fbTurnstileScriptPromise) return fbTurnstileScriptPromise;
    fbTurnstileScriptPromise = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
      s.async = true;
      s.defer = true;
      s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('Turnstile 載入失敗')));
      s.onerror = () => reject(new Error('無法載入 Cloudflare Turnstile'));
      document.head.appendChild(s);
    });
    return fbTurnstileScriptPromise;
  }

  function collectCurrentFeedbackPayload() {
    const han = inputEl ? inputEl.value.trim() : '';
    const dialect = dialectSel ? dialectSel.value : 'xiien';
    const proposedHpp = engine ? engine.formatTokensToHpp(currentTokens, 'none') : '';
    const note = noteEl ? noteEl.value.trim() : '';
    const tokens = currentTokens.map((t) => ({
      han: t.han,
      hpp: t.hpp,
      ...(t.punct ? { punct: true } : {}),
      ...(t.nonCjk ? { nonCjk: true } : {}),
      ...(t.isSpace ? { isSpace: true } : {}),
      ...(t.noSandhi ? { noSandhi: t.noSandhi } : {}),
      ...(t.sylBoundaries ? { sylBoundaries: t.sylBoundaries } : {}),
    }));
    return {
      dialect,
      source_ref: activeCertRef || null,
      han,
      orig_hpp: activeOrigHpp || '',
      proposed_hpp: proposedHpp,
      tokens,
      note,
    };
  }

  function closeFeedbackModal() {
    if (fbModalEl) fbModalEl.hidden = true;
  }

  async function openFeedbackModal() {
    if (!engine || !inputEl || !inputEl.value.trim() || !currentTokens.length) {
      setStatus('請先輸入或載入例句再送出商榷');
      return;
    }
    const payload = collectCurrentFeedbackPayload();
    const substantial = hasSubstantialFeedbackChange({
      origHpp: payload.orig_hpp,
      proposedHpp: payload.proposed_hpp,
      note: payload.note,
    });

    if (!fbModalEl) {
      fbModalEl = document.createElement('div');
      fbModalEl.id = 'wbFeedbackModal';
      fbModalEl.className = 'wb-fb-backdrop';
      fbModalEl.hidden = true;
      fbModalEl.innerHTML = `
        <div class="wb-fb-dialog" role="dialog" aria-modal="true" aria-labelledby="wbFbTitle">
          <div class="wb-fb-head">
            <strong id="wbFbTitle">💬 送出審校結果與愛灣語商榷</strong>
            <button type="button" class="wb-icon-btn" id="wbFbCloseBtn" aria-label="關閉">&times;</button>
          </div>
          <div class="wb-fb-body">
            <div class="wb-fb-preview" id="wbFbPreview"></div>
            <div class="wb-fb-warn" id="wbFbWarn" hidden>
              請先在工作台微調讀音／斷詞，或於下方補充至少 8 字商榷說明，再送出回報。
            </div>
            <div class="wb-fb-track">
              <div class="wb-fb-track-title">軌道一：GitHub 公開商榷（推薦，支援來回討論）</div>
              <button type="button" id="wbFbGithubBtn" class="wb-btn wb-btn-primary">↗ 前往 GitHub 開 Issue 商榷</button>
            </div>
            <div class="wb-fb-track">
              <div class="wb-fb-track-title">軌道二：站內直接送出（免 GitHub 帳號）</div>
              <div class="wb-fb-fields">
                <input type="text" id="wbFbName" placeholder="您的稱呼（選填）" maxlength="60" />
                <input type="text" id="wbFbContact" placeholder="聯絡方式 Email／LINE（選填，方便回覆商榷）" maxlength="120" />
                <input type="text" id="wbFbProposalCode" placeholder="翠友碼（選填，核發後免限流）" maxlength="80" />
                <textarea id="wbFbNoteExtra" rows="2" placeholder="補充商榷說明（300 字內；若未改動音節，請寫至少 8 字理由）" maxlength="300"></textarea>
                <input type="text" id="wbFbWebsite" class="wb-fb-honeypot" tabindex="-1" autocomplete="off" aria-hidden="true" />
              </div>
              <div id="wbFbTurnstileWrap" class="wb-fb-turnstile"></div>
              <div class="wb-fb-site-actions">
                <button type="button" id="wbFbSiteSubmitBtn" class="wb-btn">送出站內商榷</button>
                <span class="wb-fb-site-status" id="wbFbSiteStatus">檢查站內通道中…</span>
              </div>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(fbModalEl);
      document.getElementById('wbFbCloseBtn').addEventListener('click', closeFeedbackModal);
      fbModalEl.addEventListener('click', (e) => {
        if (e.target === fbModalEl) closeFeedbackModal();
      });
    }

    const previewEl = document.getElementById('wbFbPreview');
    const warnEl = document.getElementById('wbFbWarn');
    const ghBtn = document.getElementById('wbFbGithubBtn');
    const extraNoteEl = document.getElementById('wbFbNoteExtra');
    const siteBtn = document.getElementById('wbFbSiteSubmitBtn');
    const siteStatus = document.getElementById('wbFbSiteStatus');
    const turnstileWrap = document.getElementById('wbFbTurnstileWrap');

    const proposalCodeEl = document.getElementById('wbFbProposalCode');
    try {
      proposalCodeEl.value = localStorage.getItem('romaineProposalCode') || '';
    } catch {}
    extraNoteEl.value = payload.note || '';
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const changed = payload.orig_hpp && payload.proposed_hpp !== payload.orig_hpp;
    previewEl.innerHTML = `
      <div><strong>漢字：</strong>${esc(payload.han)}</div>
      <div><strong>原結果：</strong><code>${esc(payload.orig_hpp || '（無）')}</code></div>
      <div><strong>修改後：</strong><code class="${changed ? 'wb-fb-diff' : ''}">${esc(payload.proposed_hpp)}</code></div>
    `;

    const refreshGateUI = () => {
      const mergedNote = extraNoteEl.value.trim();
      const ok = hasSubstantialFeedbackChange({
        origHpp: payload.orig_hpp,
        proposedHpp: payload.proposed_hpp,
        note: mergedNote,
      });
      warnEl.hidden = ok;
      ghBtn.disabled = !ok;
      return ok;
    };
    refreshGateUI();
    extraNoteEl.oninput = refreshGateUI;

    ghBtn.onclick = () => {
      const merged = { ...payload, note: extraNoteEl.value.trim() };
      if (!hasSubstantialFeedbackChange({ origHpp: merged.orig_hpp, proposedHpp: merged.proposed_hpp, note: merged.note })) {
        warnEl.hidden = false;
        return;
      }
      window.open(buildGithubFeedbackUrl(merged), '_blank', 'noopener');
      closeFeedbackModal();
    };

    fbTurnstileToken = '';
    turnstileWrap.innerHTML = '';
    siteBtn.disabled = true;
    siteStatus.textContent = '檢查站內通道中…';
    fbModalEl.hidden = false;

    try {
      const apiUrl = getFeedbackApiUrl();
      const cfgResp = await fetch(`${apiUrl}?action=config`);
      const cfg = await parseJsonResponseSafe(cfgResp);
      if (!cfgResp.ok || (cfg && cfg._nonJson)) {
        siteStatus.textContent = (cfg && cfg.error) || '站內後端尚未啟用，請先使用上方 GitHub 商榷。';
        return;
      }
      if (!cfg || !cfg.enabled || !cfg.siteKey) {
        siteStatus.textContent = '站內通道尚未啟用（待配置 Turnstile），請先使用上方 GitHub 商榷。';
        return;
      }
      const turnstile = await loadTurnstileScript();
      siteStatus.textContent = '請先完成上方人機驗證';
      fbTurnstileWidgetId = turnstile.render(turnstileWrap, {
        sitekey: cfg.siteKey,
        callback: (token) => {
          fbTurnstileToken = token;
          siteBtn.disabled = false;
          siteStatus.textContent = '人機驗證通過，可送出';
        },
        'expired-callback': () => {
          fbTurnstileToken = '';
          siteBtn.disabled = true;
          siteStatus.textContent = '驗證已過期，請重新驗證';
        },
      });

      siteBtn.onclick = async () => {
        const mergedNote = extraNoteEl.value.trim();
        if (!hasSubstantialFeedbackChange({ origHpp: payload.orig_hpp, proposedHpp: payload.proposed_hpp, note: mergedNote })) {
          warnEl.hidden = false;
          return;
        }
        if (!fbTurnstileToken) {
          siteStatus.textContent = '請先完成人機驗證';
          return;
        }
        siteBtn.disabled = true;
        siteStatus.textContent = '送出中…';
        try {
          const proposalCode = proposalCodeEl ? proposalCodeEl.value.trim() : '';
          try {
            if (proposalCode) localStorage.setItem('romaineProposalCode', proposalCode);
            else localStorage.removeItem('romaineProposalCode');
          } catch {}
          const versions = await getFeedbackVersions();
          const resp = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              tier: 2,
              ...payload,
              note: mergedNote,
              contact_name: document.getElementById('wbFbName').value.trim(),
              contact_info: document.getElementById('wbFbContact').value.trim(),
              website: document.getElementById('wbFbWebsite').value,
              elapsed_ms: Date.now() - feedbackEditStartedAt,
              turnstile_token: fbTurnstileToken,
              proposal_code: proposalCode,
              submitter_id: getSubmitterId(),
              ...versions,
            }),
          });
          const data = await parseJsonResponseSafe(resp);
          if (resp.status === 403 && data && data.blocked) {
            const mailto = data.mailto || 'mailto:aiuanyu777@gmail.com';
            siteStatus.innerHTML = `<span class="wb-fb-blocked-msg">${esc(data.error)} <a href="${esc(mailto)}">寄信聯絡站長</a></span>`;
            siteBtn.disabled = false;
            return;
          }
          if (!resp.ok) {
            siteStatus.textContent = data.error || `送出失敗（HTTP ${resp.status}）`;
            siteBtn.disabled = false;
            return;
          }
          setStatus(`已送出站內商榷（#${data.id || 'ok'}），感謝回饋！`);
          closeFeedbackModal();
        } catch (err) {
          siteStatus.textContent = `連線失敗：${err.message}`;
          siteBtn.disabled = false;
        }
      };
    } catch {
      siteStatus.textContent = '站內通道目前無法連線，請先使用上方 GitHub 公開商榷。';
    }
  }

  let adminModalEl = null;

  async function openAdminModal() {
    if (!adminModalEl) {
      adminModalEl = document.createElement('div');
      adminModalEl.id = 'wbAdminModal';
      adminModalEl.className = 'wb-fb-backdrop';
      adminModalEl.hidden = true;
      adminModalEl.innerHTML = `
        <div class="wb-fb-dialog wb-admin-dialog" role="dialog" aria-modal="true" aria-labelledby="wbAdminTitle">
          <div class="wb-fb-head">
            <strong id="wbAdminTitle">📋 站長回報排行榜與防濫用後台</strong>
            <button type="button" class="wb-icon-btn" id="wbAdminCloseBtn" aria-label="關閉">&times;</button>
          </div>
          <div class="wb-fb-body">
            <div class="wb-admin-bar">
              <input type="password" id="wbAdminKeyInput" placeholder="輸入 X-Admin-Key" autocomplete="off" />
              <select id="wbAdminStatusSel">
                <option value="pending">待處理 (pending)</option>
                <option value="resolved">已解決 (resolved)</option>
                <option value="accepted">已採納 (accepted)</option>
                <option value="rejected">已駁回 (rejected)</option>
                <option value="archived">已封存 (archived)</option>
                <option value="all">全部</option>
              </select>
              <button type="button" id="wbAdminLoadBtn" class="wb-btn wb-btn-primary">載入排行榜</button>
              <button type="button" id="wbAdminMaintainBtn" class="wb-btn" title="自動結案引擎已修正項目並封存 30 天低分項目">🧹 自動結案／封存</button>
              <button type="button" id="wbAdminCodeBtn" class="wb-btn" title="核發 Trusted 翠友碼給申請人">🔑 核發翠友碼</button>
            </div>
            <div class="wb-admin-status" id="wbAdminStatus">請輸入管理金鑰載入前 20 名回報</div>
            <div class="wb-admin-list" id="wbAdminList"></div>
            <div class="wb-admin-more-wrap" id="wbAdminMoreWrap" hidden>
              <button type="button" id="wbAdminShowAllBtn" class="wb-btn">展開其餘回報（顯示前 200 名）</button>
            </div>
          </div>
        </div>
      `;
      document.body.appendChild(adminModalEl);
      document.getElementById('wbAdminCloseBtn').addEventListener('click', () => {
        adminModalEl.hidden = true;
      });
      adminModalEl.addEventListener('click', (e) => {
        if (e.target === adminModalEl) adminModalEl.hidden = true;
      });
    }

    const keyInput = document.getElementById('wbAdminKeyInput');
    const statusSel = document.getElementById('wbAdminStatusSel');
    const loadBtn = document.getElementById('wbAdminLoadBtn');
    const maintainBtn = document.getElementById('wbAdminMaintainBtn');
    const codeBtn = document.getElementById('wbAdminCodeBtn');
    const statusMsg = document.getElementById('wbAdminStatus');
    const listEl = document.getElementById('wbAdminList');
    const moreWrap = document.getElementById('wbAdminMoreWrap');
    const showAllBtn = document.getElementById('wbAdminShowAllBtn');

    try {
      const savedKey = sessionStorage.getItem('romaineFeedbackAdminKey') || '';
      if (savedKey) keyInput.value = savedKey;
    } catch {}

    let currentLimit = 20;
    let lastItems = [];

    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const adminFetch = async (url, opts = {}) => {
      const key = keyInput.value.trim();
      try {
        if (key) sessionStorage.setItem('romaineFeedbackAdminKey', key);
      } catch {}
      const headers = { ...(opts.headers || {}), 'X-Admin-Key': key };
      return fetch(url, { ...opts, headers });
    };

    const enrichItemClientSide = (item) => {
      let score = Number(item.score || 0);
      const badges = [];
      let isAutoResolved = false;

      let ref = null;
      try {
        ref = item.source_ref ? JSON.parse(item.source_ref) : null;
      } catch {}

      if (window.romaineTableOverlay && typeof window.romaineTableOverlay.getVerifiedItem === 'function') {
        const verified = window.romaineTableOverlay.getVerifiedItem(
          item.dialect,
          (ref && ref.level) || '',
          (ref && ref.id) || '',
          item.han,
        );
        if (verified) {
          score -= 20;
          badges.push({ text: '已在黃金語料', cls: 'is-golden' });
        }
      }

      if (engine && item.dialect === dialectSel?.value) {
        if (item.tier === 1 && item.syllable_han && typeof engine.getCharCandidates === 'function') {
          const cands = engine.getCharCandidates(item.syllable_han);
          const inDict = cands.some((c) => c.hpp === item.proposed_hpp);
          if (inDict) {
            score += 15;
            badges.push({ text: '教典有此音', cls: 'is-dict' });
          } else if (cands.length > 0) {
            score -= 10;
            badges.push({ text: '查無此音', cls: 'is-nodict' });
          }
        }
        try {
          const curToks = engine.segmentAndConvert(item.han);
          if (item.tier === 2 && item.proposed_hpp) {
            const curHpp = engine.formatTokensToHpp(curToks, 'none');
            if (curHpp === item.proposed_hpp) {
              isAutoResolved = true;
              badges.push({ text: '引擎已修正', cls: 'is-resolved' });
            }
          } else if (item.tier === 1 && item.syllable_idx !== null && item.proposed_hpp) {
            const flatSyls = [];
            for (const t of curToks) {
              if (t.punct || t.nonCjk || t.isComment) continue;
              for (const s of (t.hpp || '').trim().split(/\s+/).filter(Boolean)) flatSyls.push(s);
            }
            if (flatSyls[item.syllable_idx] === item.proposed_hpp) {
              isAutoResolved = true;
              badges.push({ text: '引擎已修正', cls: 'is-resolved' });
            }
          }
        } catch {}
      }

      return { ...item, clientScore: score, badges, isAutoResolved, parsedRef: ref };
    };

    const loadSummary = async (limit = currentLimit) => {
      const key = keyInput.value.trim();
      if (!key) {
        statusMsg.textContent = '請先輸入管理金鑰';
        return;
      }
      currentLimit = limit;
      statusMsg.textContent = '載入中…';
      listEl.innerHTML = '';
      moreWrap.hidden = true;
      try {
        const resp = await adminFetch(`${getFeedbackApiUrl()}?action=summary&status=${encodeURIComponent(statusSel.value)}&limit=${limit}`);
        const data = await parseJsonResponseSafe(resp);
        if (!resp.ok || (data && data._nonJson)) {
          statusMsg.textContent = (data && data.error) || `載入失敗（${resp.status}）`;
          return;
        }
        const enriched = (data.items || []).map(enrichItemClientSide).sort((a, b) => b.clientScore - a.clientScore);
        lastItems = enriched;
        statusMsg.textContent = `共 ${data.totalCount || enriched.length} 筆彙總（顯示前 ${enriched.length} 名｜模式：${data.mode || 'full'}）`;
        moreWrap.hidden = !((data.totalCount || 0) > enriched.length && limit <= 20);

        if (!enriched.length) {
          listEl.innerHTML = '<div class="wb-admin-empty">目前沒有符合條件的回報紀錄</div>';
          return;
        }

        const tierLabel = { 0: '0 一鍵', 1: '1 點字', 2: '2 工作台' };
        listEl.innerHTML = enriched
          .map(
            (it, idx) => `
            <div class="wb-admin-item" data-idx="${idx}">
              <div class="wb-admin-item-head">
                <span class="wb-admin-score">分數 ${it.clientScore}</span>
                <span class="wb-admin-tier">${tierLabel[it.tier] || it.tier}</span>
                <span class="wb-admin-dialect">${esc(DIALECT_OPTIONS.find((d) => d.key === it.dialect)?.label || it.dialect)}</span>
                <span class="wb-admin-count">${it.distinct_submitters || 1} 人回報</span>
                ${it.submitter_status === 'trusted' ? '<span class="wb-admin-badge is-trusted">Trusted</span>' : ''}
                ${(it.code_display || it.code_label) ? `<span class="wb-admin-badge is-trusted">翠友碼：${esc(it.code_display || '已驗證')}${it.code_label ? `（${esc(it.code_label)}）` : ''}</span>` : ''}
                ${it.submitter_status === 'blocked' ? '<span class="wb-admin-badge is-blocked">Blocked</span>' : ''}
                ${it.badges.map((b) => `<span class="wb-admin-badge ${b.cls}">${esc(b.text)}</span>`).join('')}
              </div>
              <div class="wb-admin-han">${esc(it.han)}</div>
              ${it.tier === 1
                ? `<div class="wb-admin-diff">音節 #${it.syllable_idx}（${esc(it.syllable_han)}）：<code>${esc(it.orig_syllable_hpp)}</code> → <code class="wb-fb-diff">${esc(it.proposed_hpp)}</code></div>`
                : it.tier === 2
                  ? `<div class="wb-admin-diff"><code>${esc(it.orig_hpp)}</code> → <code class="wb-fb-diff">${esc(it.proposed_hpp)}</code></div>`
                  : `<div class="wb-admin-diff">原輸出：<code>${esc(it.orig_hpp || '（無）')}</code></div>`}
              ${it.note ? `<div class="wb-admin-note">說明：${esc(it.note)}</div>` : ''}
              <div class="wb-admin-meta">
                ${it.contact_name || it.contact_info ? `聯絡：${esc(it.contact_name)} ${esc(it.contact_info)} ｜ ` : ''}
                引擎：${esc(it.engine_ver || '-')} ｜ 資料：${esc(it.data_ver || '-')}
              </div>
              <div class="wb-admin-actions">
                <button type="button" class="wb-btn wb-btn-sm" data-act="load" data-idx="${idx}">載入工作台</button>
                <button type="button" class="wb-btn wb-btn-sm" data-act="accept" data-idx="${idx}">採納</button>
                <button type="button" class="wb-btn wb-btn-sm" data-act="resolve" data-idx="${idx}">已解</button>
                <button type="button" class="wb-btn wb-btn-sm" data-act="reject" data-idx="${idx}">駁回</button>
                <button type="button" class="wb-btn wb-btn-sm" data-act="trust" data-idx="${idx}">設 Trusted</button>
                <button type="button" class="wb-btn wb-btn-sm wb-btn-danger" data-act="block" data-idx="${idx}">封鎖 Flag</button>
              </div>
            </div>
          `,
          )
          .join('');

        listEl.querySelectorAll('button[data-act]').forEach((btn) => {
          btn.addEventListener('click', async () => {
            const it = lastItems[Number(btn.dataset.idx)];
            if (!it) return;
            const act = btn.dataset.act;
            if (act === 'load') {
              let parsedToks = null;
              try {
                const t = JSON.parse(it.tokens_json || '[]');
                if (Array.isArray(t) && t.length) parsedToks = t;
              } catch {}
              adminModalEl.hidden = true;
              await loadRow({
                han: it.han,
                dialect: it.dialect,
                level: (it.parsedRef && it.parsedRef.level) || '',
                rowId: (it.parsedRef && it.parsedRef.id) || '',
                sourceType: (it.parsedRef && it.parsedRef.sourceType) || '',
                word: (it.parsedRef && it.parsedRef.word) || '',
              });
              if (parsedToks && engine) {
                currentTokens = parsedToks;
                renderTokens();
                renderOutput();
              }
              return;
            }
            if (act === 'accept' || act === 'resolve' || act === 'reject') {
              const statusMap = { accept: 'accepted', resolve: 'resolved', reject: 'rejected' };
              await adminFetch(getFeedbackApiUrl(), {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ ids: it.ids, status: statusMap[act] }),
              });
              loadSummary(currentLimit);
              return;
            }
            if (act === 'trust' || act === 'block') {
              const nextSt = act === 'trust' ? 'trusted' : 'blocked';
              if (it.ip_hash) {
                await adminFetch(getFeedbackApiUrl(), {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ action: 'set_submitter_status', key_hash: it.ip_hash, key_type: 'ip', status: nextSt }),
                });
              }
              if (it.submitter_id) {
                await adminFetch(getFeedbackApiUrl(), {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ action: 'set_submitter_status', key_hash: it.submitter_id, key_type: 'submitter', status: nextSt }),
                });
              }
              loadSummary(currentLimit);
            }
          });
        });
      } catch (err) {
        statusMsg.textContent = `連線失敗：${err.message}`;
      }
    };

    loadBtn.onclick = () => loadSummary(20);
    statusSel.onchange = () => loadSummary(20);
    showAllBtn.onclick = () => loadSummary(200);
    maintainBtn.onclick = async () => {
      const resolvedIds = lastItems.filter((x) => x.isAutoResolved).flatMap((x) => x.ids || []);
      if (resolvedIds.length) {
        await adminFetch(getFeedbackApiUrl(), {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ids: resolvedIds, status: 'resolved' }),
        });
      }
      const archResp = await adminFetch(getFeedbackApiUrl(), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'archive_stale' }),
      });
      const archRes = await parseJsonResponseSafe(archResp);
      statusMsg.textContent = `已自動結案 ${resolvedIds.length} 筆、封存 ${archRes.archived || 0} 筆過期項目`;
      loadSummary(currentLimit);
    };
    codeBtn.onclick = async () => {
      const label = window.prompt('請輸入申請人稱呼／備註（選填）：') || '';
      const randomCode = `HAK-${Math.random().toString(36).slice(2, 6).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const code = window.prompt('將核發以下翠友碼（可直接修改，至少 6 碼）：', randomCode);
      if (!code || code.trim().length < 6) return;
      const codeResp = await adminFetch(getFeedbackApiUrl(), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'create_proposal_code', code: code.trim(), label: label.trim() }),
      });
      const res = await parseJsonResponseSafe(codeResp);
      if (res && res.ok) {
        statusMsg.textContent = `已核發翠友碼：${code.trim()}（已設為 Trusted）`;
      } else {
        statusMsg.textContent = (res && res.error) || '核發失敗';
      }
    };

    adminModalEl.hidden = false;
    if (keyInput.value.trim()) loadSummary(20);
  }

  function init() {
    buildDom();
    const btn = document.getElementById('showRomanizerBtn');
    if (btn) {
      btn.addEventListener('click', toggle);
      updateHeaderToggleBtn();
    }
    window.addEventListener('resize', updateStickyTop, { passive: true });
    window.addEventListener('scroll', updateStickyTop, { passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

  window.romaineWorkbench = {
    open,
    close,
    toggle,
    openWithText,
    loadRow,
    updateLocalCount,
    buildGithubFeedbackUrl,
    hasSubstantialFeedbackChange,
  };
})();
