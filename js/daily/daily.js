/* ==========================================================================
   日日一詞 (Daily Word)
   P2: 真資料串接、聯集抽籤池、Mulberry32/LCG 演算法、門面腔判定
   ========================================================================== */

// 學習事件層：日日一詞个詞目音檔按鈕標腔別（main.js 个 getWordAudioDialectAttrs：教典詞標 data-dialect，四縣認證【】詞標 data-dialect-extra="na"）。
// 回傳要接在 <button ...> 屬性後个字串；無腔別（或 main.js 還無載入）就回空字串。
function dialectAttrHTML(line, 腔, isGip) {
  if (typeof getWordAudioDialectAttrs !== 'function') return '';
  const a = getWordAudioDialectAttrs(line, 腔, isGip);
  return (a.dialect ? ` data-dialect="${a.dialect}"` : '') + (a.dialectExtra ? ` data-dialect-extra="${a.dialectExtra}"` : '');
}

const DailyWord = (function () {
  
  // DOM Elements
  let dailyModalBody;
  
  // State
  let dailyPool = []; // Unified pool
  let certCount = 0;
  let gipCount = 0;
  let dataVersion = 'unknown';
  let isPoolBuilt = false;
  let currentMode = 'today'; // 'today', 'random', or 'specific'
  let currentSpecificFavId = null;
  let currentDailyWordIdx = 0;

  // --- Favorites Manager (P4) ---
  const DailyFavManager = {
    key: 'hakkaDailyFavs',
    getFavs: function() {
      try {
        const stored = localStorage.getItem(this.key);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed.items)) {
            const migratedItems = {};
            const now = Date.now();
            parsed.items.forEach(key => { migratedItems[key] = now; });
            parsed.items = migratedItems;
          }

          // 教典收藏 id 舊格式（g教典四gip-…、g四gip-…）轉做 g四10927 這款（normalizeDailyFavKey 在 cloud-sync.js）
          if (typeof normalizeDailyFavMap === 'function') {
            const before = JSON.stringify([parsed.items, parsed.tomb || {}]);
            parsed.items = normalizeDailyFavMap(parsed.items);
            parsed.tomb = normalizeDailyFavMap(parsed.tomb);
            if (JSON.stringify([parsed.items, parsed.tomb]) !== before) this.saveFavs(parsed);
          }

          // Deduplicate items by (type + word / cert id) to clean up legacy duplicates
          const rawItems = parsed.items || {};
          const dedupedItems = {};
          const seenKeys = new Set();
          let hasDuplicates = false;

          // Process newest first so the latest entry is preserved
          const sortedKeys = Object.keys(rawItems).sort((a, b) => (rawItems[b] || 0) - (rawItems[a] || 0));
          for (const k of sortedKeys) {
            const isGip = k.charAt(0) === 'g';
            const colonIdx = k.indexOf(':');
            const word = colonIdx !== -1 ? k.substring(colonIdx + 1) : k;
            let dedupKey;
            if (isGip) {
              dedupKey = `g:${word}`;
            } else {
              const idPart = k.substring(0, colonIdx);
              const m = idPart.match(/^c.(.*?)([0-9].*)$/);
              dedupKey = m ? `c:${m[1]}|${m[2]}` : `c:${word}`;
            }

            if (seenKeys.has(dedupKey)) {
              hasDuplicates = true;
              parsed.tomb = parsed.tomb || {};
              parsed.tomb[k] = Date.now();
            } else {
              seenKeys.add(dedupKey);
              dedupedItems[k] = rawItems[k];
            }
          }

          if (hasDuplicates) {
            parsed.items = dedupedItems;
            this.saveFavs(parsed);
          }

          return {
            items: dedupedItems,
            tomb: parsed.tomb || {}
          };
        }
      } catch (e) {
        console.error('Error reading hakkaDailyFavs:', e);
      }
      return { items: {}, tomb: {} };
    },
    saveFavs: function(data) {
      try {
        localStorage.setItem(this.key, JSON.stringify(data));
      } catch (e) {
        console.error('Error saving hakkaDailyFavs:', e);
      }
    },
    findExistingKey: function(idString) {
      if (!idString) return null;
      const items = this.getFavs().items;
      if (items[idString]) return idString;

      const isGip = idString.charAt(0) === 'g';
      const colonIdx = idString.indexOf(':');
      const word = colonIdx !== -1 ? idString.substring(colonIdx + 1) : '';
      if (!word) return null;

      for (const existingKey of Object.keys(items)) {
        const existingIsGip = existingKey.charAt(0) === 'g';
        if (isGip !== existingIsGip) continue;
        const existingWord = existingKey.substring(existingKey.indexOf(':') + 1);
        if (existingWord === word) {
          if (isGip) return existingKey;
          const idPart1 = idString.substring(0, colonIdx);
          const idPart2 = existingKey.substring(0, existingKey.indexOf(':'));
          const m1 = idPart1.match(/^c.(.*?)([0-9].*)$/);
          const m2 = idPart2.match(/^c.(.*?)([0-9].*)$/);
          if (m1 && m2 && m1[1] === m2[1] && m1[2] === m2[2]) {
            return existingKey;
          }
          return existingKey;
        }
      }
      return null;
    },
    toggleFav: function(idString) { // e.g. "c四基1-1:客家"
      const data = this.getFavs();
      const existingKey = this.findExistingKey(idString);
      if (existingKey) {
        // Remove and tombstone existing key (and any potential duplicate of this word)
        const colonIdx = idString.indexOf(':');
        const word = colonIdx !== -1 ? idString.substring(colonIdx + 1) : '';
        const isGip = idString.charAt(0) === 'g';
        const now = Date.now();

        for (const key of Object.keys(data.items)) {
          if (key === existingKey || (isGip && key.charAt(0) === 'g' && key.substring(key.indexOf(':') + 1) === word)) {
            delete data.items[key];
            data.tomb[key] = now;
          }
        }
      } else {
        // Add
        data.items[idString] = Date.now();
        delete data.tomb[idString];
      }
      this.saveFavs(data);
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('hakkaFavChanged', {
          detail: { idString, isFav: this.isFav(idString) }
        }));
        if (typeof window.triggerCloudSync === 'function') {
          window.triggerCloudSync();
        }
      }
    },
    isFav: function(idString) {
      return !!this.findExistingKey(idString);
    },
    clearAll: function() {
      const data = this.getFavs();
      const now = Date.now();
      Object.keys(data.items).forEach(item => {
        data.tomb[item] = now;
      });
      data.items = {};
      this.saveFavs(data);
    },
    getCount: function() {
      return Object.keys(this.getFavs().items).length;
    },
    getAllFavs: function() {
      return Object.keys(this.getFavs().items);
    }
  };

  // Initialize
  async function init() {
    dailyModalBody = document.getElementById('daily-modal-body');
    await fetchVersion();
    renderDailyWord('today');
  }

  async function fetchVersion() {
    try {
      const res = await fetch('data/data_version.json?cachebust=' + new Date().getTime());
      if (res.ok) {
        const json = await res.json();
        dataVersion = json.version || 'unknown';
      }
    } catch (e) {
      console.warn('DailyWord: Cannot fetch data_version.json', e);
    }
  }

  function buildDailyPool() {
    if (isPoolBuilt) return true;
    
    const certDialects = ['四', '海', '大', '平', '安'];
    const certLevels = ['基', '初', '中', '中高', '高'];
    const gipDialects = ['四', '海', '大', '平', '安', '南'];

    // Check if ALL data is loaded
    let allLoaded = true;
    certDialects.forEach(d => {
      certLevels.forEach(l => {
        if (!window[d + l]) allLoaded = false;
      });
    });
    gipDialects.forEach(d => {
      if (!window['教典' + d]) allLoaded = false;
    });
    
    if (!allLoaded) return false;

    let certSet = new Set();
    let gipSet = new Set();

    certDialects.forEach(d => {
      certLevels.forEach(l => {
        const data = window[d + l];
        if (data && Array.isArray(data.content)) {
          data.content.forEach(row => {
            if (!row['客家語'] || row['客家語'].includes('此腔無此詞條')) return;
            if (!row['編號'] || String(row['編號']).includes('此級無此單元')) return;
            certSet.add(`${l}|${row['編號']}`);
          });
        }
      });
    });
    
    gipDialects.forEach(d => {
      const data = window['教典' + d];
      if (data && Array.isArray(data.content)) {
        data.content.forEach(row => {
          if (!row['客家語'] || row['客家語'].includes('此腔無此詞條')) return;
          gipSet.add(row['客家語']);
        });
      }
    });

    certCount = certSet.size;
    gipCount = gipSet.size;

    // Add items with origin marker
    certSet.forEach(key => dailyPool.push({ type: 'cert', key }));
    gipSet.forEach(key => dailyPool.push({ type: 'gip', key }));

    // Sort to make it deterministic across machines
    dailyPool.sort((a, b) =>
      a.type !== b.type ? (a.type === 'cert' ? -1 : 1)
                        : (a.key < b.key ? -1 : a.key > b.key ? 1 : 0)
    );
    isPoolBuilt = true;
    return true;
  }

  const NAME_TO_CODE = { '四縣':'四', '南四縣':'南', '海陸':'海', '大埔':'大', '饒平':'平', '詔安':'安' };

  function getDisplayAccent() {
    try {
      const s = localStorage.getItem('lastSearchDialect');
      if (s && NAME_TO_CODE[s]) return NAME_TO_CODE[s];
      
      const g = localStorage.getItem('hakkaGameLastDataVarName');
      // 教典級名係「教典海」這款，腔別在第三字
      if (g && g !== 'ALL_OVERDUE') return g.startsWith('教典') ? g.charAt(2) : g.charAt(0);
    } catch(e) {}
    
    return '四';
  }

  function getDialectFullName(short) {
    const map = { '四': '四縣', '南': '南四縣', '海': '海陸', '大': '大埔', '平': '饒平', '安': '詔安' };
    return map[short] || '四縣';
  }

  function getRowForAccent(item, targetAccentShort) {
    if (item.type === 'cert') {
      const [level, id] = item.key.split('|');
      const dialects = ['四', '海', '大', '平', '安'];
      const orderedDialects = [targetAccentShort, ...dialects.filter(d => d !== targetAccentShort)];
      
      for (const d of orderedDialects) {
        if (d === '南') continue; // cert doesn't have '南'
        const data = window[d + level];
        if (data && Array.isArray(data.content)) {
          const found = data.content.find(r => String(r['編號']) === id && r['客家語'] && !r['客家語'].includes('此腔無此詞條'));
          if (found) return { row: found, dialect: d, level };
        }
      }
    } else if (item.type === 'gip') {
      const word = item.key;
      const dialects = ['四', '海', '大', '平', '安', '南'];

      // 1. 優先檢查門面腔是否已有完全同名詞目
      const targetData = window['教典' + targetAccentShort];
      if (targetData && Array.isArray(targetData.content)) {
        const idx = targetData.content.findIndex(r => r['客家語'] === word && !r['客家語'].includes('此腔無此詞條'));
        if (idx !== -1) return { row: targetData.content[idx], dialect: targetAccentShort, index: idx + 1 };
      }

      // 2. 門面腔反向對齊（Fallback 升級）：若門面腔無同名詞，嘗試透過 crossDialectMap 尋找門面腔對應之方言差詞目
      const map = window.crossDialectMap;
      if (map && map.wordIndex && map.groups) {
        const groupId = map.wordIndex[word];
        if (groupId && map.groups[groupId]) {
          const group = map.groups[groupId];
          if (group.members && group.members[targetAccentShort] && targetData && Array.isArray(targetData.content)) {
            const memberList = group.members[targetAccentShort];
            for (const member of memberList) {
              let foundRow = targetData.content[member.idx];
              if (!foundRow || foundRow['客家語'] !== member.word) {
                foundRow = targetData.content.find(r => r['客家語'] === member.word && !r['客家語'].includes('此腔無此詞條'));
              }
              if (foundRow && foundRow['客家語'] && !foundRow['客家語'].includes('此腔無此詞條')) {
                return { row: foundRow, dialect: targetAccentShort, index: (member.idx !== undefined ? member.idx + 1 : 1) };
              }
            }
          }
        }
      }

      // 3. 降級至其他腔調取原詞資料
      const fallbackDialects = dialects.filter(d => d !== targetAccentShort);
      for (const d of fallbackDialects) {
        const data = window['教典' + d];
        if (data && Array.isArray(data.content)) {
          const idx = data.content.findIndex(r => r['客家語'] === word && !r['客家語'].includes('此腔無此詞條'));
          if (idx !== -1) return { row: data.content[idx], dialect: d, index: idx + 1 };
        }
      }
    }
    return null;
  }

  // --- Random Algorithms ---
  function mulberry32(a) {
    return function() {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      let t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    }
  }

  function getTodayIndex(N) {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const seed = parseInt(`${yyyy}${mm}${dd}`, 10);
    return Math.floor(mulberry32(seed)() * N);
  }

  function gcd(a, b) {
    return b === 0 ? a : gcd(b, a % b);
  }

  function getCoprime(N) {
    if (N <= 1) return 1;
    let a = Math.floor(N * 0.618);
    if (a === 0) a = 1;
    while (gcd(a, N) !== 1 && a < N) {
      a++;
    }
    if (a >= N) return 1; // Fallback to 1 (stride of 1 visits all)
    return a;
  }

  function getCycleState(N, ver) {
    let state = { a: 0, b: 0, pos: 0, n: N, ver: ver };
    try {
      const saved = localStorage.getItem('hakkaDailyCycle');
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.n === N && parsed.ver === ver && parsed.pos < N) {
          state = parsed;
          return state;
        }
      }
    } catch(e) {}
    
    // Initialize new cycle
    state.a = getCoprime(N);
    state.b = Math.floor(Math.random() * N);
    state.pos = 0;
    saveCycleState(state);
    return state;
  }

  function saveCycleState(state) {
    try {
      localStorage.setItem('hakkaDailyCycle', JSON.stringify(state));
    } catch(e) {}
  }

  function getRandomIndex(state) {
    const N = state.n;
    return (state.a * state.pos + state.b) % N;
  }

  // --- Rendering ---
  function renderDailyWord(mode = 'today', retryCount = 0, specificFavId = null) {
    if (!dailyModalBody) return;
    // Don't update currentMode if it's 'specific' or 'current' so that "Back" knows what to return to
    if (mode !== 'specific' && mode !== 'current') {
      currentMode = mode;
      currentSpecificFavId = null;
    } else if (mode === 'specific') {
      currentSpecificFavId = specificFavId;
    }

    if (!buildDailyPool()) {
      dailyModalBody.innerHTML = '<div style="padding: 40px; text-align: center; color: var(--main-text-color);">資料載入中，請稍候...</div>';
      // Wait and try again
      if (retryCount < 20) {
        setTimeout(() => renderDailyWord(mode, retryCount + 1, specificFavId), 500);
      } else {
        dailyModalBody.innerHTML = '<div style="padding: 40px; text-align: center; color: #ff6b6b;">資料載入失敗，請重新整理頁面。</div>';
      }
      return;
    }

    const N = dailyPool.length;
    let idx = 0;
    let isToday = false;
    let state = getCycleState(N, dataVersion);

    if (mode === 'specific' && specificFavId) {
      const isGipFav = specificFavId.charAt(0) === 'g';
      const wordFav = specificFavId.substring(specificFavId.indexOf(':') + 1);
      
      if (isGipFav) {
        idx = dailyPool.findIndex(i => i.type === 'gip' && i.key === wordFav);
      } else {
        const idPart = specificFavId.split(':')[0];
        const match = idPart.match(/^c.(.*?)([0-9].*)$/);
        if (match) {
          const level = match[1];
          const rowId = match[2];
          const expectedKey = `${level}|${rowId}`;
          idx = dailyPool.findIndex(i => i.type === 'cert' && i.key === expectedKey);
        } else {
          idx = -1;
        }
      }

      if (idx === -1) {
        // Fallback to searching by word text
        const targetAccentShort = getDisplayAccent();
        const certLevels = ['基', '初', '中', '中高', '高'];
        let foundKey = null;
        for (const lvl of certLevels) {
          const data = window[targetAccentShort + lvl];
          if (data && Array.isArray(data.content)) {
            const foundRow = data.content.find(r => r['客家語'] === wordFav && !r['客家語'].includes('此腔無此詞條'));
            if (foundRow) {
              foundKey = `${lvl}|${foundRow['編號']}`;
              break;
            }
          }
        }
        
        if (foundKey) {
           idx = dailyPool.findIndex(i => i.type === 'cert' && i.key === foundKey);
        }
      }

      if (idx === -1) {
        // Ultimate fallback if missing
        idx = getTodayIndex(N);
        isToday = true;
      }
    } else if (mode === 'today') {
      idx = getTodayIndex(N);
      isToday = true;
    } else if (mode === 'current') {
      idx = currentDailyWordIdx;
    } else {
      idx = getRandomIndex(state);
      state.pos++;
      saveCycleState(state);
    }
    
    currentDailyWordIdx = idx;

    const item = dailyPool[idx];
    let targetAccent = getDisplayAccent();
    const effectiveFavId = (mode === 'specific' ? specificFavId : (mode === 'current' ? currentSpecificFavId : null));
    if (effectiveFavId) {
      const favDialect = effectiveFavId.charAt(1);
      if (favDialect && ['四', '海', '大', '平', '安', '南'].includes(favDialect)) {
        targetAccent = favDialect;
      }
    }
    const matchInfo = getRowForAccent(item, targetAccent);

    if (!matchInfo) {
      dailyModalBody.innerHTML = '<div style="padding: 40px; text-align: center;">詞彙對應錯誤，請重試。</div>';
      return;
    }

    const { row, dialect, level } = matchInfo;
    
    const today = new Date();
    const dayStr = today.getDate();
    const monthStr = today.toLocaleDateString('zh-TW', { month: 'long' });
    
    // Set YYYY.MM.DD header date
    const yyyy = today.getFullYear();
    const mm = String(today.getMonth() + 1).padStart(2, '0');
    const dd = String(today.getDate()).padStart(2, '0');
    const headerDateEl = document.getElementById('daily-header-date');
    if (headerDateEl) {
      headerDateEl.innerText = `${yyyy}.${mm}.${dd}`;
    }

    // Set Hakka weekday
    const dayOfWeek = today.getDay();
    const hakkaNumbers = ['日', '一', '二', '三', '四', '五', '六'];
    let weekdayStr;
    if (dayOfWeek === 0 && dialect === '安') {
      weekdayStr = '禮拜日';
    } else {
      weekdayStr = '拜' + hakkaNumbers[dayOfWeek];
    }
    
    const modeText = (mode === 'specific') ? '收藏詞' : (isToday ? (dialect === '安' ? '今日' : '今晡日') : '隨機拈詞');
    const rawWord = row['客家語'] || '';
    const rawPinyin = row['客語標音_顯示'] || row['客語標音_查詢'] || '';
    const rowVariants = (item.type === 'cert' && typeof getLineVariants === 'function')
      ? getLineVariants(row, typeof getDialectFullName === 'function' ? getDialectFullName(dialect) : dialect)
      : null;
    const word = rowVariants ? rowVariants.cleanWord : rawWord;
    const cleanPinyin = rowVariants ? rowVariants.cleanPhonetic : rawPinyin;
    
    // Use main.js formatter if available
    let pinyinHTML = '';
    
    // First, format and clean the base pinyin
    if (item.type === 'cert') {
        const baseCertPhonetic = cleanPinyin.split('或')[0].trim();
        pinyinHTML = typeof window.formatPhoneticForDisplay === 'function'
            ? window.formatPhoneticForDisplay(baseCertPhonetic, false, dialect)
            : baseCertPhonetic;
    } else {
        pinyinHTML = typeof window.formatPhoneticForDisplay === 'function' ? window.formatPhoneticForDisplay(rawPinyin, true, dialect) : rawPinyin;
    }
    
    // Apply sandhi
    if (typeof window.getSandhiPronunciation === 'function') {
        const fullDialectName = getDialectFullName(dialect);
        const sandhiResult = window.getSandhiPronunciation(pinyinHTML, fullDialectName);
        if (sandhiResult) {
            pinyinHTML = sandhiResult.sandhi;
        }
    }
    
    // Adjust font size for long ruby tags
    if (typeof window.adjustRubyFontSize === 'function') {
        const span = document.createElement('span');
        span.innerHTML = pinyinHTML;
        window.adjustRubyFontSize(span);
        pinyinHTML = span.innerHTML;
    }
    // 讀音註記（【特】、【又讀】…）轉做小 label
    if (typeof window.renderPhoneticNoteLabels === 'function') {
        pinyinHTML = window.renderPhoneticNoteLabels(pinyinHTML);
    }
    
    let metaStr = '';
    if (item.type === 'cert') {
      const sourceName = typeof getFullLevelName === 'function' ? getFullLevelName(dialect + level) : (dialect + level);
      metaStr = `${sourceName}認證詞彙編號 ${row['編號']}`;
    } else {
      const sourceName = typeof getFullLevelName === 'function' ? getFullLevelName('教典' + dialect) : ('教典' + dialect);
      const formattedIndex = matchInfo.index.toLocaleString('en-US');
      metaStr = `${sourceName}第 ${formattedIndex} 條`;
    }
    
    let isGip = item.type !== 'cert';
    let originalDialectInfo = {};
    if (isGip) {
       originalDialectInfo = { 腔: dialect, 腔名: typeof ACCENT_INFO !== 'undefined' && ACCENT_INFO[dialect] ? ACCENT_INFO[dialect].腔名 : '', 級: '', fullLvlName: typeof ACCENT_INFO !== 'undefined' && ACCENT_INFO[dialect] ? ACCENT_INFO[dialect].腔名 + '教典' : '' };
    } else {
       originalDialectInfo = typeof getDialectInfo === 'function' ? getDialectInfo(dialect, level) : {腔: dialect, 級: level};
    }
    

    const applyDailySentenceRomaine = async (blockEl, parts, rowObj, dialectHint, levelName, sourceTypeHint) => {
      if (!blockEl || !parts || !parts.length) return;
      if (!window.romaineTableOverlay || typeof window.romaineTableOverlay.renderSentenceOverlay !== 'function') return;
      const cleanLines = parts.map((s) => s.replace(/^(例|例如)\s*[：:]\s*/, '').trim()).filter(Boolean);
      if (!cleanLines.length) return;
      const resolvedSourceType = sourceTypeHint || (levelName === '外來' ? 'loanwords' : (levelName ? 'cert' : 'gip'));
      const res = await window.romaineTableOverlay.renderSentenceOverlay({
        han: cleanLines.join('\n'),
        hanLines: cleanLines,
        dialect: dialectHint,
        level: levelName || '',
        rowId: (rowObj && (rowObj['編號'] || rowObj['序號'])) || '',
        sourceType: resolvedSourceType,
        word: (rowObj && (rowObj['客家語'] || rowObj['詞彙'])) || '',
        includeEditBtn: false,
      });
      if (!res || !res.pairItems || !res.pairItems.length) return;
      const items = blockEl.querySelectorAll('.daily-sentence-item');
      items.forEach((itemEl, idx) => {
        const pairInfo = res.pairItems[idx];
        const bodyEl = itemEl.querySelector('.daily-sentence-body');
        const textEl = itemEl.querySelector('.daily-sentence-text');
        if (!pairInfo || !bodyEl || !textEl || bodyEl.querySelector('.romaine-pair')) return;
        const pairWrap = document.createElement('div');
        pairWrap.className = 'romaine-pair ' + (res.isVerified ? 'is-verified' : 'is-auto');
        pairInfo.hppDivs.forEach((d) => pairWrap.appendChild(d));
        pairWrap.appendChild(textEl);
        if (pairInfo.noteEl) pairWrap.appendChild(pairInfo.noteEl);
        bodyEl.appendChild(pairWrap);
      });
    };

    const crossDialectResults = typeof findCrossDialectRows === 'function' ? findCrossDialectRows(row, originalDialectInfo, isGip) : [];

    let meaning = row['華語詞義'] || '';
    let sentenceRaw = row['例句'] ? String(row['例句']).replace(/"/g, '') : '';

    // 教典條目釋義摎例句都空時，借用別腔同詞目（共用 main.js 个 borrowMissingGipFields）
    if (isGip && typeof window.borrowMissingGipFields === 'function') {
      const borrowed = window.borrowMissingGipFields(row, dialect, crossDialectResults);
      if (borrowed) {
        if (borrowed.meaning) meaning = borrowed.meaning;
        if (borrowed.sentence) sentenceRaw = borrowed.sentence.replace(/"/g, '');
        metaStr += borrowed.note;
      }
    }
    sentenceRaw = sentenceRaw.replace(/\n/g, '<br>').replace(/\r/g, ''); // Ensure newlines are <br>
    
    // Also split by " 例：" (space + 例：)
    sentenceRaw = sentenceRaw.replace(/\s+(例|例如)\s*[：:]\s*/g, '<br>');
    
    const sentenceParts = sentenceRaw.split('<br>').map(s => s.trim()).filter(s => s !== '');

    let lineForAudio = Object.assign({}, row, {
      sourceType: isGip ? 'gip' : 'cert',
      sourceName: isGip ? '教典' + dialect : dialect + level
    });
    
    let mainWordAudio = '';
    let mainSentenceAudio = '';
    if (typeof constructWordAudioUrl === 'function') {
      let fullSourceName = isGip ? 'gip' + originalDialectInfo.fullLvlName : 'cert' + originalDialectInfo.腔 + originalDialectInfo.級;
      mainWordAudio = constructWordAudioUrl(lineForAudio, fullSourceName);
      if (mainWordAudio && typeof applyAudioProxy === 'function') mainWordAudio = applyAudioProxy(mainWordAudio);
      
      if (typeof constructSentenceAudioUrl === 'function') {
        mainSentenceAudio = constructSentenceAudioUrl(lineForAudio, fullSourceName);
        if (mainSentenceAudio && typeof applyAudioProxy === 'function') mainSentenceAudio = applyAudioProxy(mainSentenceAudio);
      }
    }

    let sentenceBlock = '';
    if (sentenceParts.length > 0) {
      const sentenceLines = sentenceParts.map(s => {
        let cleanSentence = s.replace(/^(例|例如)\s*[：:]\s*/, '');
        if (typeof formatSentenceVariants === 'function') {
          cleanSentence = formatSentenceVariants(cleanSentence, dialect);
        }
        return `
        <div class="daily-sentence-item">
          <span class="daily-sentence-badge">例</span>
          <div class="daily-sentence-body">
            <span class="daily-sentence-text">${cleanSentence}</span>
          </div>
        </div>`;
      }).join('');

      sentenceBlock = `
      <div class="daily-sentence-block">
        <div class="daily-sentence-list">
          ${sentenceLines}
        </div>
        ${mainSentenceAudio ? `<button class="playBtn" data-src="${mainSentenceAudio}" style="background:none; border:none; color:#888; margin-left:8px; cursor:pointer; align-self: center; padding: 4px; font-size: 1.1em;" title="播放例句"><i class="fas fa-volume-up"></i></button>` : ''}
      </div>`;
    }

    
    const crossBtnHTML = crossDialectResults.length > 0 ? 
      `<button id="dailyCrossBtn" class="crossDialectBtn" style="font-size: 0.8em; padding: 2px; margin-left: 2px; vertical-align: middle;"><i class="fas fa-plus-circle"></i></button>` : '';

    // Favorites ID calculation
    const sourcePrefix = isGip ? 'g' : 'c';
    // 教典：g＋腔字＋流水號（省 gip-），例 g四10927:淚淒淒
    const rowId = String(row['編號'] || row['序號'] || '').replace(isGip ? /^gip-/ : /^$/, '');
    const dataVarName = isGip ? dialect : dialect + level;
    const computedFavId = `${sourcePrefix}${dataVarName}${rowId}:${rawWord}`;
    const existingFavKey = DailyFavManager.findExistingKey(computedFavId);
    const favId = existingFavKey || computedFavId;
    const isFav = !!existingFavKey;
    const favCount = DailyFavManager.getCount();

    const dialectFullName = typeof getDialectFullName === 'function' ? getDialectFullName(dialect) : dialect;
    const hasVariants = !!(rowVariants && rowVariants.hasVariants);
    const wordCompactHTML = (hasVariants && typeof buildVariantsCompactHTML === 'function')
      ? buildVariantsCompactHTML(rawWord, rawPinyin, dialectFullName, { part: 'word' })
      : null;
    const pinyinCompactHTML = (hasVariants && typeof buildVariantsCompactHTML === 'function')
      ? buildVariantsCompactHTML(rawWord, rawPinyin, dialectFullName, { part: 'phonetic', sandhi: true, splitOr: true })
      : null;

    const audioTitle = typeof getVariantAudioTitle === 'function'
      ? getVariantAudioTitle(item.type === 'cert' ? dialectFullName : '')
      : '播放發音';
    const scriptLabels = { hpp: 'HPP', pfs: '四 PFS', gip: 'GIP' };
    const currentScript = typeof window.getHakfaDisplayScript === 'function'
      ? window.getHakfaDisplayScript()
      : (window.pfsConverter
        ? window.pfsConverter.normalizeDisplayScript(localStorage.getItem('hakfaDisplayScript'))
        : 'hpp');

    dailyModalBody.innerHTML = `
      <div class="daily-card-container">
        <div class="daily-card">
          <div class="daily-card-header">
            <div class="daily-cal-block">
              <div class="daily-cal-day">${dayStr}</div>
              <div class="daily-cal-month">
                <div>${monthStr}</div>
                <div>${weekdayStr}</div>
              </div>
            </div>
            <div class="daily-header-badges">
              <button
                id="dailyScriptModeToggleBtn"
                class="daily-mode-badge daily-script-btn ${currentScript === 'pfs' ? 'is-pfs' : ''} ${currentScript === 'gip' ? 'is-gip' : ''}"
                title="切換拼音顯示模式（HPP → 四 PFS → GIP）。PFS 淨影響四縣／南四縣"
              >
                ${scriptLabels[currentScript]}
              </button>
              <div class="daily-mode-badge">${modeText}</div>
            </div>
          </div>
          
          <div class="daily-tear-line"></div>
          
          <div class="daily-word-section">
            <button class="daily-fav-btn ${isFav ? 'active' : ''}" data-favid="${favId}" title="加入收藏">${isFav ? '★' : '☆'}</button>
            <div class="daily-word">
              ${wordCompactHTML || word}
            </div>
            <div class="daily-pinyin-wrapper" style="display: flex; ${pinyinCompactHTML ? 'flex-direction: column;' : 'flex-wrap: wrap;'} align-items: center; justify-content: center; gap: 8px; margin-bottom: 30px;">
              <div class="daily-pinyin ${pinyinCompactHTML ? 'daily-pinyin-variants' : ''}" style="margin-bottom: 0;">${pinyinCompactHTML || pinyinHTML}</div>
              <div class="daily-pinyin-controls" style="display: inline-flex; align-items: center; gap: 6px; ${pinyinCompactHTML ? 'margin-top: 4px;' : 'margin-left: 2px;'}">
                ${mainWordAudio ? `<button class="playBtn" data-src="${mainWordAudio}"${dialectAttrHTML(row, dialect, isGip)} style="background:none; border:none; color:var(--daily-card-text); font-size: 0.85em; cursor:pointer; padding: 2px;" title="${audioTitle}"><i class="fas fa-volume-up"></i></button>` : ''}
                ${crossBtnHTML}
              </div>
            </div>
            <div class="daily-meta">${metaStr}</div>
            
            ${sentenceBlock}
            
            <div id="dailyCrossContainer" class="daily-cross-container" style="display: none; margin-top: 15px; border-top: 1px dashed rgba(0,0,0,0.1); padding-top: 10px;"></div>
          </div>
          
          <div class="daily-meaning-section">
            <span class="daily-lang-badge">華語</span>
            <span class="daily-meaning-text">${meaning}</span>
          </div>
          
          <div class="daily-source-section">
            資料來源：客委會認證詞彙、教育部常用詞典<br>介面、配色及功能參照：<a href="https://khutian.liz462liz.workers.dev/" target="_blank" style="color: inherit; text-decoration: underline;">Liz Lim「逐工一詞」</a>
          </div>
        </div>
        
        <div class="daily-actions">
          <button id="dailyBtnToday" class="daily-btn daily-btn-outline">${dialect === '安' ? '今日' : '今晡日'}</button>
          <button id="dailyBtnRandom" class="daily-btn daily-btn-outline">隨機拈詞</button>
          <button id="dailyBtnFavList" class="daily-btn daily-btn-outline daily-fav-count-btn"><span style="color: #BE3B2B;">★</span> ${favCount.toLocaleString()}</button>
        </div>
        
        <div class="daily-footer-stats">
          共 ${(certCount + gipCount).toLocaleString()} 個客語詞條 ・ 本輪進度 ${state.pos.toLocaleString()} / ${N.toLocaleString()}
        </div>
      </div>
    `;

    if (sentenceParts.length > 0) {
      applyDailySentenceRomaine(
        dailyModalBody.querySelector('.daily-sentence-block'),
        sentenceParts,
        row,
        originalDialectInfo.腔名 || dialect,
        originalDialectInfo.級名 || level,
        isGip ? 'gip' : (level === '外來' ? 'loanwords' : 'cert')
      );
    }

    // Bind events
    const btnToday = dailyModalBody.querySelector('#dailyBtnToday');
    const btnRandom = dailyModalBody.querySelector('#dailyBtnRandom');
    const btnFavToggle = dailyModalBody.querySelector('.daily-fav-btn');
    const btnFavList = dailyModalBody.querySelector('#dailyBtnFavList');
    const dailyScriptBtn = dailyModalBody.querySelector('#dailyScriptModeToggleBtn');

    if (dailyScriptBtn) {
      dailyScriptBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        const converter = window.pfsConverter;
        if (!converter) return;
        const current = typeof window.getHakfaDisplayScript === 'function'
          ? window.getHakfaDisplayScript()
          : converter.normalizeDisplayScript(localStorage.getItem('hakfaDisplayScript'));
        const next = converter.nextDisplayScript(current);
        if (typeof window.setHakfaDisplayScript === 'function') {
          window.setHakfaDisplayScript(next);
        } else {
          localStorage.setItem('hakfaDisplayScript', next);
          window.dispatchEvent(
            new CustomEvent('hakfaDisplayScriptChanged', {
              detail: { script: next },
            }),
          );
        }
      });
    }
    
    if (btnToday) {
      btnToday.addEventListener('click', () => {
        if (typeof trackEvent === 'function') {
          trackEvent('click_today', 'DailyWord', word);
        }
        renderDailyWord('today');
      });
    }
    if (btnRandom) {
      btnRandom.addEventListener('click', () => {
        if (typeof trackEvent === 'function') {
          trackEvent('click_random', 'DailyWord', word);
        }
        renderDailyWord('random');
        if (dailyModalBody) dailyModalBody.scrollTop = 0;
      });
    }
    if (btnFavToggle) {
      btnFavToggle.addEventListener('click', (e) => {
        const fId = e.currentTarget.dataset.favid;
        const willBeFav = !DailyFavManager.isFav(fId);
        DailyFavManager.toggleFav(fId);
        if (typeof trackEvent === 'function') {
          trackEvent('toggle_fav', 'DailyWord', willBeFav ? 'add' : 'remove');
        }
        // Only update UI elements without full re-render
        refreshUI(); 
      });
    }
    if (btnFavList) {
      btnFavList.addEventListener('click', () => {
        if (typeof trackEvent === 'function') {
          trackEvent('view_fav_list', 'DailyWord', String(DailyFavManager.getCount()));
        }
        renderFavoritesPanel();
      });
    }

    // Global playBtn delegation for daily mode
    const playBtns = dailyModalBody.querySelectorAll('.playBtn');
    playBtns.forEach(btn => {
      btn.addEventListener('click', function(e) {
        e.stopPropagation();
        const src = this.dataset.src;
        if (src && typeof window.playAudioWithAnimation === 'function') {
          const isSentence = this.title === '播放例句' || this.closest('.daily-sentence-block');
          if (typeof trackEvent === 'function') {
            trackEvent('play_audio', 'DailyWord', isSentence ? 'sentence' : 'word');
          }
          window.playAudioWithAnimation(this, src);
        }
      });
    });

    if (crossDialectResults.length > 0) {
       const crossBtn = dailyModalBody.querySelector('#dailyCrossBtn');
       const crossContainer = dailyModalBody.querySelector('#dailyCrossContainer');
       if (crossBtn && crossContainer) {
         crossBtn.addEventListener('click', () => {
           if (crossContainer.style.display === 'none') {
             if (typeof trackEvent === 'function') {
               trackEvent('expand_cross', 'DailyWord', word);
             }
             crossContainer.style.display = 'block';
             crossBtn.querySelector('i').className = 'fas fa-minus-circle';
             
             if (crossContainer.children.length === 0) {
               crossDialectResults.forEach(({ foundItem, itemDialectInfo }) => {
                 const crossItem = document.createElement('div');
                 crossItem.className = 'daily-cross-item';
                 
                 const rawCrossPinyin = foundItem['客語標音_顯示'] || foundItem['客語標音_查詢'] || '';
                 let crossPinyin = '';
                 if (!isGip) {
                   const compactCrossPinyin = typeof buildVariantsCompactHTML === 'function'
                     ? buildVariantsCompactHTML('', rawCrossPinyin, itemDialectInfo.腔名, { part: 'phonetic', sandhi: true, splitOr: true })
                     : null;
                   if (compactCrossPinyin) {
                     crossPinyin = compactCrossPinyin;
                   } else {
                     crossPinyin = rawCrossPinyin.split('或')[0].trim();
                     if (typeof window.getSandhiPronunciation === 'function') {
                       const fullDialectName = typeof getDialectFullName === 'function' ? getDialectFullName(itemDialectInfo.腔) : itemDialectInfo.腔名;
                       const sandhiResult = window.getSandhiPronunciation(crossPinyin, fullDialectName);
                       if (sandhiResult) crossPinyin = sandhiResult.sandhi;
                     }
                   }
                 } else {
                   const crossDialectName = itemDialectInfo.腔名 || itemDialectInfo.腔;
                   crossPinyin = typeof window.formatPhoneticForDisplay === 'function' ? window.formatPhoneticForDisplay(rawCrossPinyin, true, crossDialectName) : rawCrossPinyin;
                   if (typeof window.getSandhiPronunciation === 'function') {
                     const fullDialectName = typeof getDialectFullName === 'function' ? getDialectFullName(itemDialectInfo.腔) : itemDialectInfo.腔名;
                     const sandhiResult = window.getSandhiPronunciation(crossPinyin, fullDialectName);
                     if (sandhiResult) crossPinyin = sandhiResult.sandhi;
                   }
                 }
                 
                 if (typeof window.renderPhoneticNoteLabels === 'function') {
                   crossPinyin = window.renderPhoneticNoteLabels(crossPinyin);
                 }

                 let audioUrl = '';
                 let sentenceAudioUrl = '';
                 if (typeof constructWordAudioUrl === 'function') {
                    let fullSourceName = isGip ? 'gip' + itemDialectInfo.fullLvlName : 'cert' + itemDialectInfo.腔 + itemDialectInfo.級;
                    audioUrl = constructWordAudioUrl(foundItem, fullSourceName);
                    if (audioUrl && typeof applyAudioProxy === 'function') audioUrl = applyAudioProxy(audioUrl);
                    
                    if (typeof constructSentenceAudioUrl === 'function') {
                      sentenceAudioUrl = constructSentenceAudioUrl(foundItem, fullSourceName);
                      if (sentenceAudioUrl && typeof applyAudioProxy === 'function') sentenceAudioUrl = applyAudioProxy(sentenceAudioUrl);
                    }
                 }
                 
                 let sentenceRaw = foundItem['例句'] ? String(foundItem['例句']).replace(/"/g, '') : '';
                 let sentenceHTML = '';
                 if (sentenceRaw) {
                   sentenceRaw = sentenceRaw.replace(/\n/g, '<br>').replace(/\r/g, '');
                   sentenceRaw = sentenceRaw.replace(/\s+(例|例如)\s*[：:]\s*/g, '<br>');
                   const parts = sentenceRaw.split('<br>').map(s => s.trim()).filter(s => s !== '');
                   if (parts.length > 0) {
                     const sentenceItems = parts.map(s => {
                       let cleanS = s.replace(/^(例|例如)\s*[：:]\s*/, '');
                       if (typeof formatSentenceVariants === 'function') {
                         cleanS = formatSentenceVariants(cleanS, itemDialectInfo.腔名 || itemDialectInfo.腔);
                       }
                       return `<div class="daily-sentence-item" style="gap: 6px;"><span class="daily-sentence-badge" style="transform: scale(0.85); margin-right: 2px; padding-top: 2px;">例</span><div class="daily-sentence-body"><span class="daily-sentence-text" style="font-size: 1rem;">${cleanS}</span></div></div>`;
                     }).join('');
                     sentenceHTML = `<div class="daily-sentence-block" style="margin-top: 6px; font-size: 0.95em; padding: 4px 8px; border-radius: 4px; background: rgba(0,0,0,0.02); border-left: none;"><div class="daily-sentence-list" style="gap: 4px;">${sentenceItems}</div>${sentenceAudioUrl ? `<button class="playBtn" data-src="${sentenceAudioUrl}" style="background:none; border:none; color:#888; margin-left:8px; cursor:pointer; align-self: center; padding: 2px;" title="播放例句"><i class="fas fa-volume-up"></i></button>` : ''}</div>`;
                   }
                 }
                 
                 let displayWord = '';
                 const compactCrossWord = (!isGip && typeof buildVariantsCompactHTML === 'function')
                   ? buildVariantsCompactHTML(foundItem['客家語'], '', itemDialectInfo.腔名, { part: 'word', baseWord: word })
                   : null;
                 if (compactCrossWord) {
                   displayWord = compactCrossWord;
                 } else {
                   const rawCrossWord = foundItem['客家語'] || '';
                   const crossVariants = (!isGip && typeof getLineVariants === 'function')
                     ? getLineVariants(foundItem, typeof getDialectFullName === 'function' ? getDialectFullName(itemDialectInfo.腔) : itemDialectInfo.腔名)
                     : null;
                   const cleanCrossWord = crossVariants ? crossVariants.cleanWord : rawCrossWord;
                   displayWord = cleanCrossWord === word ? '' : cleanCrossWord;
                 }
                 
                 crossItem.innerHTML = `
                   <div style="margin-bottom: 8px; border-radius: 6px; background: rgba(0,0,0,0.03); padding: 6px; border: 1px solid rgba(0,0,0,0.05);">
                     <div class="daily-cross-item-header" style="display: flex; align-items: center; justify-content: space-between;">
                       <div style="display: flex; align-items: center; gap: 8px;">
                          <span class="source-tag ${isGip ? 'gip' : 'cert'}-source" style="font-size: 0.8em; padding: 2px 6px;">${itemDialectInfo.腔名}</span>
                          ${displayWord ? `<span class="daily-cross-word" style="font-family: var(--title-font); font-size: 1.05em; color: var(--daily-card-text); font-weight: bold;">${displayWord}</span>` : ''}
                         <span class="daily-cross-pinyin" style="font-size: 0.9em; margin-bottom: 0; color: #777;">${crossPinyin}</span>
                       </div>
                       <div style="display: flex; align-items: center; gap: 6px;">
                         ${audioUrl ? `<button class="crossWordPlayBtn number-btn" data-src="${audioUrl}"${dialectAttrHTML(foundItem, itemDialectInfo.腔, isGip)} style="border-radius: 50%; width: 28px; height: 28px; padding: 0; display: flex; align-items: center; justify-content: center; border: 1px solid #ccc; background: white;"><i class="fas fa-play" style="font-size: 10px; margin-left: 2px; color: #555;"></i></button>` : ''}
                         ${sentenceHTML ? `<button class="crossSubBtn" style="background: none; border: none; color: #888; width: 28px; height: 28px; cursor: pointer; display: flex; align-items: center; justify-content: center; font-size: 14px;"><i class="fas fa-plus"></i></button>` : ''}
                       </div>
                     </div>
                     ${sentenceHTML ? `<div class="daily-cross-item-body" style="display: none; padding-top: 4px; margin-top: 4px; border-top: 1px solid rgba(0,0,0,0.05);">${sentenceHTML}</div>` : ''}
                   </div>
                 `;
                 
                 const playBtn = crossItem.querySelector('.crossWordPlayBtn');
                 const subBtn = crossItem.querySelector('.crossSubBtn');
                 const bodyDiv = crossItem.querySelector('.daily-cross-item-body');
                 if (sentenceHTML) {
                   applyDailySentenceRomaine(
                     crossItem.querySelector('.daily-sentence-block'),
                     sentenceRaw.split('<br>').map(s => s.trim()).filter(s => s !== ''),
                     foundItem,
                     itemDialectInfo.腔名 || itemDialectInfo.腔,
                     itemDialectInfo.級名 || '',
                     isGip ? 'gip' : (itemDialectInfo.級名 === '外來' ? 'loanwords' : 'cert')
                   );
                 }
                 
                 const expandSubAccordion = () => {
                   if (bodyDiv && bodyDiv.style.display === 'none') {
                     bodyDiv.style.display = 'block';
                     if (subBtn) subBtn.innerHTML = '<i class="fas fa-minus"></i>';
                   }
                 };
                 
                 if (subBtn) {
                   subBtn.addEventListener('click', (e) => {
                     e.stopPropagation();
                     if (bodyDiv.style.display === 'none') {
                       if (typeof trackEvent === 'function') {
                         trackEvent('expand_cross_sentence', 'DailyWord', itemDialectInfo.腔名);
                       }
                       expandSubAccordion();
                     } else {
                       bodyDiv.style.display = 'none';
                       subBtn.innerHTML = '<i class="fas fa-plus"></i>';
                     }
                   });
                 }
                 
                 if (playBtn) {
                   playBtn.addEventListener('click', function(e) {
                     e.stopPropagation();
                     expandSubAccordion();
                     const src = this.dataset.src;
                     if (typeof trackEvent === 'function') {
                       trackEvent('play_cross_audio', 'DailyWord', itemDialectInfo.腔名);
                     }
                     if (src && typeof window.playAudioWithAnimation === 'function') {
                        window.playAudioWithAnimation(this, src);
                     }
                   });
                 }
                 
                 // Also attach events to sentence play btns inside crossItem
                 const sentenceBtns = crossItem.querySelectorAll('.daily-cross-item-body .playBtn');
                 sentenceBtns.forEach(btn => {
                     btn.addEventListener('click', function(e) {
                       e.stopPropagation();
                       const src = this.dataset.src;
                       if (typeof trackEvent === 'function') {
                         trackEvent('play_cross_sentence_audio', 'DailyWord', itemDialectInfo.腔名);
                       }
                       if (src && typeof window.playAudioWithAnimation === 'function') {
                         window.playAudioWithAnimation(this, src);
                       }
                     });
                 });
                 
                 crossContainer.appendChild(crossItem);
               });
             }
           } else {
             crossContainer.style.display = 'none';
             crossBtn.querySelector('i').className = 'fas fa-plus-circle';
           }
         });
       }
    }
  }

  // 收藏 id 會對雲端同步、備份匯入來，塞入 innerHTML 進前愛跳脫
  function escapeFavHtml(s) {
    return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function renderFavoritesPanel() {
    if (!dailyModalBody) return;
    const favsObj = DailyFavManager.getFavs().items;
    const favs = Object.keys(favsObj).sort((a, b) => favsObj[b] - favsObj[a]); // sort by newest first
    
    let html = `
      <div class="daily-card-container" style="display: flex; flex-direction: column; max-height: 90vh;">
        <div class="daily-card" style="flex: 1; overflow-y: auto; padding-top: 20px;">
          <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
            <h2 style="margin: 0; font-family: var(--title-font); font-size: 1.5rem; color: #C23628;"><span style="color: #BE3B2B;">★</span> 我的收藏</h2>
            <button id="dailyBtnBack" class="daily-btn" style="padding: 4px 12px; font-size: 0.9em; background: rgba(0,0,0,0.05); border: none; border-radius: 4px; cursor: pointer;">返回</button>
          </div>
    `;

    if (favs.length === 0) {
      html += `<div style="text-align: center; padding: 40px; color: #888;">目前還沒有收藏任何詞彙喔！<br>趕快去按星星吧 ⭐</div>`;
    } else {
      html += `<div class="daily-fav-list" style="display: flex; flex-direction: column; gap: 8px;">`;
      favs.forEach(favId => {
        // favId format: g海中高123:打早
        const wordFav = favId.substring(favId.indexOf(':') + 1);
        html += `
          <div class="daily-fav-list-item" data-favid="${escapeFavHtml(favId)}" style="padding: 12px 16px; border-radius: 8px; background: rgba(0,0,0,0.03); border: 1px solid rgba(0,0,0,0.05); cursor: pointer; display: flex; justify-content: space-between; align-items: center;">
            <span style="font-family: var(--title-font); font-size: 1.2rem; font-weight: bold; color: var(--daily-card-text);">${escapeFavHtml(wordFav)}</span>
            <i class="fas fa-chevron-right" style="color: #ccc; font-size: 0.8em;"></i>
          </div>
        `;
      });
      html += `</div>`;
      
      html += `
        <div style="margin-top: 30px; text-align: center;">
          <button id="dailyBtnClearFavs" class="daily-btn" style="color: #ff4d4f; border: 1px solid rgba(255,77,79,0.3); background: transparent; padding: 6px 16px; border-radius: 4px; cursor: pointer;">清空收藏</button>
        </div>
      `;
    }

    html += `
        </div>
      </div>
    `;

    dailyModalBody.innerHTML = html;

    // Bind events
    const btnBack = dailyModalBody.querySelector('#dailyBtnBack');
    if (btnBack) {
      btnBack.addEventListener('click', () => renderDailyWord('current'));
    }

    const listItems = dailyModalBody.querySelectorAll('.daily-fav-list-item');
    listItems.forEach(item => {
      item.addEventListener('click', (e) => {
        const targetFavId = e.currentTarget.dataset.favid;
        const wordFav = targetFavId.substring(targetFavId.indexOf(':') + 1);
        if (typeof trackEvent === 'function') {
          trackEvent('fav_item_click', 'DailyWord', wordFav);
        }
        renderDailyWord('specific', 0, targetFavId);
      });
    });

    const btnClear = dailyModalBody.querySelector('#dailyBtnClearFavs');
    if (btnClear) {
      btnClear.addEventListener('click', () => {
        if (confirm('確定要清空所有收藏的詞彙嗎？')) {
          if (typeof trackEvent === 'function') {
            trackEvent('clear_favs', 'DailyWord', '');
          }
          DailyFavManager.clearAll();
          renderFavoritesPanel();
        }
      });
    }
  }

  function refreshUI() {
    // Only refresh if the modal is currently open and has content
    const modal = document.getElementById('dailyWordModal');
    if (!modal || modal.style.display === 'none' || !dailyModalBody) return;
    
    // Determine which view is currently active
    if (dailyModalBody.querySelector('#dailyBtnBack')) {
      // Restore scroll position after rendering the list
      const container = dailyModalBody.querySelector('.daily-card');
      const scrollTop = container ? container.scrollTop : 0;
      renderFavoritesPanel();
      const newContainer = dailyModalBody.querySelector('.daily-card');
      if (newContainer) newContainer.scrollTop = scrollTop;
    } else {
      // Just update the UI states without re-rendering the whole card
      const btnFavToggle = dailyModalBody.querySelector('.daily-fav-btn');
      if (btnFavToggle) {
        const fId = btnFavToggle.dataset.favid;
        const existingKey = DailyFavManager.findExistingKey(fId);
        const isFav = !!existingKey;
        if (existingKey) {
          btnFavToggle.dataset.favid = existingKey;
        }
        btnFavToggle.innerHTML = isFav ? '★' : '☆';
        if (isFav) {
          btnFavToggle.classList.add('is-fav');
        } else {
          btnFavToggle.classList.remove('is-fav');
        }
      }
      
      const btnFavList = dailyModalBody.querySelector('#dailyBtnFavList');
      if (btnFavList) {
        const favCount = DailyFavManager.getCount();
        btnFavList.innerHTML = `<span style="color: #BE3B2B;">★</span> ${favCount.toLocaleString()}`;
      }
    }
  }

  // 切換 PFS／HPP 顯示時，若日日一詞視窗開著，就用目前个字重新算繪卡片
  window.addEventListener('hakfaDisplayScriptChanged', () => {
    const dailyModal = document.getElementById('dailyWordModal');
    if (dailyModal && dailyModal.style.display !== 'none' && currentDailyWordIdx !== null) {
      renderDailyWord('current');
    }
  });

  return {
    init,
    renderDailyWord,
    refreshUI,
    DailyFavManager,
    isFav: (idString) => DailyFavManager.isFav(idString),
    toggleFav: (idString) => {
      DailyFavManager.toggleFav(idString);
      try {
        refreshUI();
      } catch (e) {
        // refreshUI 可能在 dailyModal 未開啟時忽略
      }
      return DailyFavManager.isFav(idString);
    }
  };
})();

window.DailyWord = DailyWord;

window.playAudioWithAnimation = function(btn, src) {
  if (!src) return;
  if (window.currentAudio) {
    window.currentAudio.pause();
    document.querySelectorAll('.daily-playing').forEach(el => el.classList.remove('daily-playing'));
  }
  btn.classList.add('daily-playing');
  window.currentAudio = new Audio(src);
  // 學習事件層：把按鈕上个腔別標記帶去 audio 元素（認證音檔由網址判斷；教典詞、四縣認證【】詞靠這個標記）
  if (btn && btn.dataset) {
    if (btn.dataset.dialect) window.currentAudio.dataset.dialect = btn.dataset.dialect;
    if (btn.dataset.dialectExtra) window.currentAudio.dataset.dialectExtra = btn.dataset.dialectExtra;
  }
  window.currentAudio.addEventListener('ended', () => btn.classList.remove('daily-playing'));
  window.currentAudio.addEventListener('pause', () => btn.classList.remove('daily-playing'));
  window.currentAudio.play().catch(err => {
    console.error('Audio play failed:', err);
    btn.classList.remove('daily-playing');
  });
};

