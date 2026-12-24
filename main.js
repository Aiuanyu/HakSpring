function handleDomainMigration() {
  if (
    window.location.hostname !== 'aiuanyu.github.io' &&
    window.location.hostname !==
      'fix-migration-dark-theme.hakspring.pages.dev' &&
    window.location.hostname !==
      'feat-dark-theme-loading-over.hakspring.pages.dev' &&
    window.location.hostname !== 'fix-migration-page-scroll.hakspring.pages.dev'
  ) {
    return false;
  }

  // Create the overlay
  const overlay = document.createElement('div');
  overlay.id = 'migration-overlay'; // Add ID for styling
  overlay.style.position = 'fixed';
  overlay.style.top = '0';
  overlay.style.left = '0';
  overlay.style.width = '100vw';
  overlay.style.height = '100vh';
  overlay.style.zIndex = '999999';
  overlay.style.display = 'flex';
  overlay.style.justifyContent = 'center';
  overlay.style.padding = '1.5em';
  overlay.style.boxSizing = 'border-box';

  const newHost = 'https://hakspring.pages.dev';
  const originalPath = window.location.pathname;
  let newPath = originalPath
    .replace(/^\/HakSpring/, '')
    .replace(/^\/index\.html/, '');
  if (newPath === '') newPath = '/';
  const newBaseUrl = newHost + newPath;

  // Define the HTML content for the overlay
  overlay.innerHTML = `
    <div class="migration-container">
      <img src="img/20250918-return.png" alt="Domain Migration" class="migration-image">
      <div class="migration-text-content">
        <h1>網域徙竇 lió！</h1>
        <p>為著提供還較穩定个服務，客源翠个網址既經徙竇吔。</p>
        <p>請撳下面个撳鈕，同你个進度、設定款起來，共下運過去。</p>
        <button id="migrationBtn">知哩！同吾進度行李款好，渡𠊎(ngǎi)去新竇！</button>
      </div>
    </div>
  `;

  // Append to the body
  document.body.appendChild(overlay);

  // Add the event listener
  const migrateBtn = document.getElementById('migrationBtn');
  if (migrateBtn) {
    migrateBtn.addEventListener('click', function () {
      const keysToMigrate = [
        'hakkaBookmarks',
        'dontShowInfoModalAgain',
        'lastSearchMode',
        'lastSearchDialect',
        'hideInfoModal',
        'autoBookmarkMode',
        'certAdvancedRepeatCount',
      ];
      const migrationData = {};
      keysToMigrate.forEach(function (key) {
        let value = localStorage.getItem(key);
        if (value !== null) {
          // The "hakkaBookmarks" key contains a JSON string, which should be parsed before being re-encoded.
          if (key === 'hakkaBookmarks') {
            try {
              value = JSON.parse(value);
            } catch (e) {
              console.error(
                'Could not parse hakkaBookmarks from localStorage. Sending as raw string.',
                e,
              );
            }
          }
          migrationData[key] = value;
        }
      });

      let finalUrl = newBaseUrl;
      if (Object.keys(migrationData).length > 0) {
        try {
          const encodedData = btoa(
            unescape(encodeURIComponent(JSON.stringify(migrationData))),
          );
          const searchParams = new URLSearchParams(window.location.search);
          searchParams.set('migrateData', encodedData);
          finalUrl = newBaseUrl.split('?')[0] + '?' + searchParams.toString();
        } catch (e) {
          console.error('Could not process migration data:', e);
        }
      }

      window.location.href = finalUrl;
    });
  }

  // Signal that the app should not continue initializing
  return true;
}

// Agent Jules was here.
function isIOS() {
  // Using navigator.userAgent is more robust than the deprecated navigator.platform.
  // This regex covers iPhones, iPads, iPods, and their simulators.
  const isIOSDevice = /iPad|iPhone|iPod/.test(navigator.userAgent);

  // Also, iPad on iOS 13+ detection, which may report as a Mac.
  const isModernIPad =
    navigator.userAgent.includes('Mac') && 'ontouchend' in document;

  return isIOSDevice || isModernIPad;
}

function isFirefox() {
  return navigator.userAgent.toLowerCase().includes('firefox');
}

/**
 * 認證詞彙標音有斜線時，展開成「完整个多隻讀音」，供 Firefox 用 <rtc> 多層 <rt> 顯示
 * （漢字淨留一份，每種讀音一層，第一層 rt 在漢字上背，後背个 rtc 層往下排）。
 * - 整詞並列：斜線兩爿（逐段）音節數攏摎漢字字數相同（例：溜走 tiu zèu/liu zèu）
 * - 單音節異讀：逐個音節各自展開，組合出完整讀音（例：欣賞 hím/hiún sòng → hím sòng、hiún sòng）
 * 展開後每隻讀音音節數愛摎漢字字數相同，毋然就放棄（回傳 null，走原本个顯示）。
 * 漢字抑係標音有括號、【】註記，這擺保守毋處理（帶括號个詞後續再做）。
 *
 * @param {string} rawWord - 漢字詞目
 * @param {string} phoneticText - 已經 formatPhoneticForDisplay 个標音（尚未變調）
 * @returns {string[]|null} 展開後个各讀音，毋適用就 null
 */
function expandSlashReadings(rawWord, phoneticText) {
  if (!rawWord || !phoneticText) return null;
  if (/[（）()【】\[\]／/]/.test(rawWord)) return null;
  if (/[（）()【】\[\]<>]/.test(phoneticText)) return null;

  const text = phoneticText.replace(/\s*\/\s*/g, '/').trim();
  if (!text.includes('/')) return null;

  const han = Array.from(rawWord).filter((c) => /[\p{L}\p{N}]/u.test(c)).length;
  if (han < 1) return null;
  const count = (s) => s.split(/[\s\-]+/).filter(Boolean).length;

  // 1. 整詞並列（字數 ≥ 2，毋會摎單字異讀混著）
  const parts = text.split('/').map((p) => p.trim());
  if (han >= 2 && parts.length >= 2 && parts.every((p) => count(p) === han)) {
    return Array.from(new Set(parts));
  }

  // 2. 單音節異讀：逐音節展開成組合
  const alts = text.split(/\s+/).map((tok) => tok.split('/').filter(Boolean));
  const total = alts.reduce((n, a) => n * a.length, 1);
  if (total < 2 || total > 8) return null;
  let readings = [[]];
  for (const a of alts) {
    const next = [];
    for (const r of readings) for (const x of a) next.push(r.concat(x));
    readings = next;
  }
  const out = readings.map((r) => r.join(' '));
  if (!out.every((r) => count(r) === han)) return null;
  return Array.from(new Set(out));
}

/**
 * 教典讀音有「又讀、俗音、又俗音、文／白、特」註記个，展開成多層讀音（Firefox <rtc> 用）。
 * 例：`sán zá【俗音】xién zá` → [{label:null, text:'sán zá'}, {label:'俗音', text:'xién zá'}]
 * - 本函式吃「已經 formatPhoneticForDisplay、註記已經包成【】」个標音。
 * - 淨處理「完整讀音个別讀」：每層音節數愛摎漢字字數相同。
 * - 合音、特殊音、小稱變調讀、後字變調、本調為這類毋係別讀个註記，抑係音節數對毋著、
 *   有括號、有其他【】，一律回傳 null（走原本个顯示）。
 * @param {string} rawWord - 漢字詞目
 * @param {string} phoneticText - 已格式化个標音（尚未變調）
 * @returns {{label:(string|null), text:string}[]|null}
 */
const PHONETIC_ALT_READING_NOTES = new Set(['又俗音', '又讀', '又音', '俗音', '文', '白', '特']);
function expandNoteReadings(rawWord, phoneticText) {
  if (!rawWord || !phoneticText) return null;
  if (/[（）()\[\]／/]/.test(rawWord) || /[（）()\[\]<>/]/.test(phoneticText)) return null;
  const han = Array.from(rawWord).filter((c) => /[\p{L}\p{N}]/u.test(c)).length;
  if (han < 1) return null;
  const count = (s) => s.split(/[\s\-]+/).filter(Boolean).length;

  // 依【註記】切開：[文字, 註記, 文字, 註記, 文字…]
  const pieces = phoneticText.split(/【([^】]*)】/);
  const layers = [];
  for (let i = 0; i < pieces.length; i += 2) {
    const text = (pieces[i] || '').trim();
    const label = i === 0 ? null : pieces[i - 1];
    if (label !== null && !PHONETIC_ALT_READING_NOTES.has(label)) return null;
    if (!text) {
      // 開頭个空段（例：【特】xxx 前背無字）正常；其他位置空段就放棄
      if (i === 0) continue;
      return null;
    }
    layers.push({ label, text });
  }
  if (layers.length < 2) return null;
  if (!layers.every((l) => count(l.text) === han)) return null;
  return layers;
}

/**
 * 渲染時，將標音展開成多層讀音（Firefox 用 <rtc> 疊層），認證、教典共用（P3，20261127）。
 * - 教典：先試讀音註記（又讀、俗音、文、白…，expandNoteReadings）；無註記、用 ` / ` 隔開个
 *   第二讀音（split_gip_phonetic 產生）改走「整詞並列」（expandSlashReadings），摎認證个 `/` 共樣疊層。
 * - 認證：expandSlashReadings。
 * 展開後每層音節數愛摎漢字字數相同，毋然就回傳 null（走原本个顯示）。
 * @param {string} rawWord - 漢字詞目
 * @param {string} phoneticText - 已經 formatPhoneticForDisplay 个標音（尚未變調）
 * @param {boolean} isGip - 係毋係教典資料
 * @returns {Array<string|{label:(string|null), text:string}>|null}
 */
function expandReadingsForDisplay(rawWord, phoneticText, isGip) {
  if (isGip) {
    return expandNoteReadings(rawWord, phoneticText) || expandSlashReadings(rawWord, phoneticText);
  }
  return expandSlashReadings(rawWord, phoneticText);
}

/**
 * <rtc> 多層標音裡肚，變調改用上標（免巢狀 ruby）：
 * <ruby class="sandhi-t53">tiu<rt>53</rt></ruby> → <span class="sandhi-sup sandhi-t53">tiu<sup data-tone="53"></sup></span>
 * 數字放 data-tone，由 CSS ::before 顯示（生成內容毋會被選取、複製；user-select: none 在 Firefox 擋毋住複製）
 * 因為 Firefox 算 rt 高度時毋會算著巢在裡肚个 ruby 標註，會摎別層重疊。
 * @param {string} html
 * @returns {string}
 */
function sandhiRubyToSup(html) {
  return html.replace(
    /<ruby class="(sandhi-t\d+)"[^>]*>([^<]*)<rt>([^<]*)<\/rt><\/ruby>/g,
    '<span class="sandhi-sup $1">$2<sup data-tone="$3"></sup></span>',
  );
}

/**
 * 將展開後个多隻讀音填入 ruby：第一層係 <rt>，後背每層一隻 <rtc><rt>（rt 在漢字上背，rtc 往下排）。
 * 每隻讀音各自算變調，變調用上標（見 sandhiRubyToSup）。
 * @param {HTMLElement} ruby - 已放好漢字（或隱藏 base）个 <ruby>
 * @param {string[]} readings - expandSlashReadings 个結果
 * @param {string|null} dialectCode - getDialectCode 个結果（null／false 就毋算變調）
 * @param {{lead?:string, trail?:string}} [wrap] - 每層前後愛補回个括號／頓號（斷行後个括號段用）
 */
function appendMultiReadingLayers(ruby, readings, dialectCode, wrap) {
  ruby.classList.add('ruby-multi-reading');
  readings.forEach((item, idx) => {
    // item 可係字串（斜線展開），也可係 { label, text }（教典別讀，label 轉做註記小標）
    const reading = typeof item === 'string' ? item : item.text;
    const label = typeof item === 'string' ? null : item.label;
    let html = dialectCode ? getSandhiHtml(reading, dialectCode) : reading;
    html = sandhiRubyToSup(html);
    if (label) {
      html = `<span class="phonetic-note-label">${label}</span>` + html;
    }
    // 斷行後个括號段：每層前後補回括號、頓號（例：(gá tiám)、(di、）
    if (wrap) html = (wrap.lead || '') + html + (wrap.trail || '');
    const layerRt = document.createElement('rt');
    layerRt.innerHTML = html;
    if (idx === 0) {
      ruby.appendChild(layerRt);
    } else {
      const rtc = document.createElement('rtc');
      rtc.appendChild(layerRt);
      ruby.appendChild(rtc);
    }
  });
}

// 分句斷點用个字元（見 splitRubyByBaseBreakpoints）
const BASE_CLAUSE_PUNCT = '、，；'; // 漢字側
const RT_CLAUSE_PUNCT = ',;、，；'; // 標音側：顯示用半形 , ;，舊式全形也認
const BASE_DASH_CHARS = '－─—'; // 歇後語破折號（漢字側）

/**
 * 判斷 text[i] 係毋係「連續兩个以上破折號」个最後一个（歇後語「－－」「──」，標音側係 `--`）。
 * 單獨一个 `-`（PFS 个音節連字號）毋算。
 * @param {string} text - 文字節點內容
 * @param {number} i - 目前字元位置
 * @param {boolean} isRt - 係標音側（破折號用 `-`）抑係漢字側
 * @returns {boolean}
 */
function isDashRunEnd(text, i, isRt) {
  const dashes = isRt ? '-' : BASE_DASH_CHARS;
  if (!dashes.includes(text[i])) return false;
  if (i + 1 < text.length && dashes.includes(text[i + 1])) return false;
  let run = 0;
  for (let j = i; j >= 0 && dashes.includes(text[j]); j--) run++;
  return run >= 2;
}

/**
 * 標音側無分句標點時，照各分句个漢字字數對應音節數，切標音（顯示端對齊，毋改資料）。
 * 例：教典「人老三件歪，行路頭犁犁；…」个標音 `ngǐn lò sám kien vái hǎng lu…` 無逗號，
 * 漢字分句 5＋5＋5＋5 字，就每 5 隻音節切一段。
 * - 音節係空白抑連字號（PFS）隔開个詞；巢狀 <rt>（變調數字）毋算；純標點詞毋算。
 * - 漢字字數摎音節數總數對毋著（缺字、標音含註記等），就回傳 null，維持縮字。
 * - 連字號个接縫（PFS 全詞連字號）切斷時拿忒連字號，空白保留（後背 trimStart）。
 *
 * @param {string[]} baseSegs - 漢字分句（HTML）
 * @param {string} rtHtml - 標音 HTML
 * @param {function} tokenize - 將 HTML 切成 tag／文字 token 个函式
 * @returns {string[] | null} 切好个標音段落，毋適用就 null
 */
function alignRtBySyllableCounts(baseSegs, rtHtml, tokenize) {
  if (!rtHtml || !baseSegs || baseSegs.length < 2) return null;
  const SYLLABLE_CHAR = /[\p{L}\p{N}□]/u;
  const counts = baseSegs.map((seg) =>
    Array.from(seg.replace(/<[^>]+>/g, '')).filter((c) => SYLLABLE_CHAR.test(c)).length);
  if (counts.some((n) => n < 1)) return null;

  const segs = [];
  let cur = '';
  const openTags = [];
  const closeAll = () => openTags.slice().reverse().map((t) => `</${t.tag}>`).join('');
  const reopenAll = () => openTags.map((t) => t.full).join('');
  let nestedRt = 0; // 巢狀 <rt>（sandhi 變調數字）裡肚毋算音節
  let inWord = false;
  let wordHasLetter = false;
  let done = 0; // 目前這段已經完成个音節數
  let segIdx = 0;

  const endWord = () => {
    if (inWord && wordHasLetter) done++;
    inWord = false;
    wordHasLetter = false;
  };
  // 這段个音節到齊，就在目前（音節摎音節中央）斷。傳回係毋係斷著
  const cutIfComplete = () => {
    if (segIdx < counts.length - 1 && done === counts[segIdx]) {
      segs.push(cur + closeAll());
      cur = reopenAll();
      segIdx++;
      done = 0;
      return true;
    }
    return false;
  };

  for (const t of tokenize(rtHtml)) {
    if (t.isTag) {
      const m = t.text.match(/^<(\/?)([a-zA-Z0-9\-]+)[^>]*>/);
      if (m) {
        const name = m[2].toLowerCase();
        const isClose = m[1] === '/';
        const isSelf = t.text.endsWith('/>') || ['br', 'img', 'hr', 'input'].includes(name);
        if (name === 'rt') nestedRt += isClose ? -1 : 1;
        if (!isClose && !isSelf) {
          openTags.push({ tag: name, full: t.text });
        } else if (isClose) {
          for (let j = openTags.length - 1; j >= 0; j--) {
            if (openTags[j].tag === name) { openTags.splice(j, 1); break; }
          }
        }
      }
      cur += t.text;
      continue;
    }
    if (nestedRt > 0) { cur += t.text; continue; }
    for (const ch of t.text) {
      if (/[\s\-]/.test(ch)) {
        endWord();
        const cut = cutIfComplete();
        if (!(cut && ch === '-')) cur += ch; // 斷佇連字號个接縫：連字號拿忒
      } else {
        inWord = true;
        if (SYLLABLE_CHAR.test(ch)) wordHasLetter = true;
        cur += ch;
      }
    }
  }
  endWord();
  if (segIdx !== counts.length - 1 || done !== counts[segIdx]) return null;
  segs.push(cur + closeAll());
  return segs.map((seg, i) => (i > 0 ? seg.trimStart() : seg));
}

/**
 * 依據漢字／主詞斷點（（）同義詞項前、／或 / 處）切分 ruby HTML 內容
 * 安全處理 HTML 標籤（如 <mark>、<ruby>、<span class="phonetic-paren">），不破壞標籤結構。
 *
 * @param {string} baseHtml - ruby 基礎文字（漢字/詞彙 HTML）
 * @param {string} rtHtml - ruby rt 標音 HTML
 * @returns {{ baseSegs: string[], rtSegs: string[] } | null} 切分後的段落，若無斷點則回傳 null
 *
 * 斷點種類（20261127 P1 擴充）：
 * - 主斷點（primary）：`（` 前、`／`／`/` 後。
 * - 分句斷點（dun，空間毋夠正逐隻拆）：漢字个 `、` `，` `；`（括號內外都算）、連續兩个以上个破折號（`－－`、`──`，歇後語）後背。
 *   標音側對應 `,` `;`（顯示時 `、` `，` 攏轉做半形 `, `，見 normalizeRomanPunctuation）、`--`；舊式全形標點也認。
 *   南四縣等地區變體个【】內容剝掉【】後，頓號就在最外層，也係靠這條斷。
 */
function splitRubyByBaseBreakpoints(baseHtml, rtHtml) {
  if (!baseHtml) return null;

  function tokenize(html) {
    const tokens = [];
    const re = /<[^>]+>|[^<]+/g;
    let m;
    while ((m = re.exec(html)) !== null) {
      tokens.push({ text: m[0], isTag: m[0].startsWith('<') });
    }
    return tokens;
  }

  const baseTokens = tokenize(baseHtml || '');
  let baseHasParen = false;
  let baseHasSlash = false;
  let baseHasDun = false; // 分句標點：、，；摎連續破折號（異體詞分隔，例：沙壩（沙埔、沙灘）；諺語、歇後語）

  {
    for (const t of baseTokens) {
      if (t.isTag) continue;
      let dashRun = 0;
      for (const ch of t.text) {
        dashRun = BASE_DASH_CHARS.includes(ch) ? dashRun + 1 : 0;
        if (ch === '（' || ch === '(') baseHasParen = true;
        else if (ch === '／' || ch === '/') baseHasSlash = true;
        else if (BASE_CLAUSE_PUNCT.includes(ch) || dashRun >= 2) baseHasDun = true;
      }
    }
  }

  if (!baseHasParen && !baseHasSlash && !baseHasDun) {
    // 漢字無斷點：毋斷（標音有斜線者，渲染時已經疊成多層讀音，見 expandReadingsForDisplay）
    return null;
  }

  function splitTokens(tokens, isRt, targetCount) {
    const segs = [];
    const breakKinds = [];
    let nextBreakKind = null;
    let curSeg = '';
    const openTags = [];

    function pushSegment(kindForNext) {
      if (curSeg.trim().length > 0) {
        let closeStr = openTags.slice().reverse().map(tag => `</${tag.tag}>`).join('');
        segs.push(curSeg + closeStr);
        if (segs.length > 1) breakKinds.push(nextBreakKind || 'primary');
        nextBreakKind = kindForNext || 'primary';
        let openStr = openTags.map(tag => tag.full).join('');
        curSeg = openStr;
      }
    }

    for (let i = 0; i < tokens.length; i++) {
      const t = tokens[i];
      if (t.isTag) {
        let doSplitBefore = false;
        if (isRt && targetCount !== undefined && segs.length < targetCount - 1) {
          if (/class="[^"]*phonetic-paren[^"]*"/i.test(t.text)) {
            // Only split on the opening parenthesis span
            if (i + 1 < tokens.length && /^[（\(]/.test(tokens[i+1].text)) {
              if (curSeg.trim().length > 0) doSplitBefore = true;
            }
          }
        }

        if (doSplitBefore) pushSegment('primary');

        const match = t.text.match(/^<\/?([a-zA-Z0-9\-]+)[^>]*>/);
        if (match) {
          const tagName = match[1].toLowerCase();
          const isCloseTag = t.text.startsWith('</');
          const isSelfClosing = t.text.endsWith('/>') || ['br', 'img', 'hr', 'input'].includes(tagName);

          if (!isCloseTag && !isSelfClosing) {
            openTags.push({ tag: tagName, full: t.text });
          } else if (isCloseTag) {
            for (let j = openTags.length - 1; j >= 0; j--) {
              if (openTags[j].tag === tagName) {
                openTags.splice(j, 1);
                break;
              }
            }
          }
        }

        curSeg += t.text;
      } else {
        let text = t.text;
        let iPos = 0;
        while (iPos < text.length) {
          let char = text[iPos];
          let doSplitBefore = false;
          let doSplitAfter = false;
          let afterKind = 'primary';

          if (!isRt || targetCount === undefined || segs.length < targetCount - 1) {
            if (!isRt || (isRt && baseHasParen)) {
              if (char === '（' || char === '(') doSplitBefore = true;
            }
            if (!isRt || (isRt && baseHasSlash)) {
              if (char === '／' || char === '/') doSplitAfter = true;
            }
            // 分句標點（、，；摎破折號）：像括號共樣斷行（標點留佇頭前該行尾），空間毋夠正逐隻拆
            if (baseHasDun) {
              const clausePunct = isRt ? RT_CLAUSE_PUNCT : BASE_CLAUSE_PUNCT;
              if (clausePunct.includes(char)) {
                doSplitAfter = true;
                afterKind = 'dun';
              } else if (isDashRunEnd(text, iPos, isRt)) {
                doSplitAfter = true;
                afterKind = 'dun';
              }
            }
          }

          if (doSplitBefore) {
            if (curSeg.trim().length > 0) pushSegment('primary');
            curSeg += char;
          } else if (doSplitAfter) {
            curSeg += char;
            if (curSeg.trim().length > 0 && (!isRt || targetCount === undefined || segs.length < targetCount - 1)) {
              pushSegment(afterKind);
            }
          } else {
            curSeg += char;
          }
          iPos++;
        }
      }
    }

    if (curSeg.trim().length > 0) {
      let closeStr = openTags.slice().reverse().map(tag => `</${tag.tag}>`).join('');
      segs.push(curSeg + closeStr);
      if (segs.length > 1) breakKinds.push(nextBreakKind || 'primary');
    }

    return { segs, breakKinds };
  }

  let baseSplit = splitTokens(baseTokens, false);
  let baseSegs = baseSplit.segs;
  if (baseSegs.length <= 1) return null;

  let rtTokens = tokenize(rtHtml || '');
  let rtSegs = splitTokens(rtTokens, true, baseSegs.length).segs;

  // 頓號斷行對毋著（標音摎漢字个頓號數無共樣，例：標音用「/」）：退回淨用括號斷行
  if (baseHasDun && baseSegs.length !== rtSegs.length) {
    const clauseSplit = baseSplit; // 漢字分句斷點：標音無標點時，改用音節數對齊
    baseHasDun = false;
    baseSplit = splitTokens(baseTokens, false);
    baseSegs = baseSplit.segs;
    if (baseSegs.length <= 1) {
      // 無括號、斜線可退：標音若淨係缺標點（教典有兜諺語、歇後語會恁樣），
      // 照各分句个漢字字數對應音節數，切標音
      const aligned = alignRtBySyllableCounts(clauseSplit.segs, rtHtml, tokenize);
      return aligned
        ? { baseSegs: clauseSplit.segs, rtSegs: aligned, breakKinds: clauseSplit.breakKinds }
        : null;
    }
    rtSegs = splitTokens(rtTokens, true, baseSegs.length).segs;
  }

  // If the RT segment length mismatches, fallback to non-split to avoid phonetics misaligning
  if (baseSegs.length !== rtSegs.length) {
    return null;
  }

  rtSegs = rtSegs.map((seg, i) => i > 0 ? seg.trimStart() : seg);

  return { baseSegs, rtSegs, breakKinds: baseSplit.breakKinds };
}

/**
 * 在 ruby 上記變調腔碼（data-sandhi-code），斷行後重新展開標音要用。
 * 測試環境个假 DOM 元素可能無 dataset，所以愛防呆。
 */
function setSandhiCodeData(el, code) {
  if (!el || !code) return;
  if (el.dataset) el.dataset.sandhiCode = code;
  else if (typeof el.setAttribute === 'function') el.setAttribute('data-sandhi-code', code);
}

/**
 * 斷行後，替每一段（行）建 ruby。若該段个標音有斜線（例：「增添」个 zen/zén tiám、
 * 括號段「（懶懶）」个 lán lán/nán nán），就像無括號个詞共樣用 <rtc> 多層展開，
 * 括號、頓號補回每層前後；毋適用就維持單一 <rt>。
 * 變調愛重算，所以淨當 ruby 有 data-sandhi-code（建立時記）正展開。
 * @param {string} bSeg - 該段漢字 HTML
 * @param {string} rSeg - 該段標音 HTML（已含變調 ruby）
 * @param {boolean} isPhoneticOnly
 * @param {string} sandhiCode - 變調腔碼（空字串＝毋算變調）
 * @returns {HTMLElement}
 */
function buildSplitLineRuby(bSeg, rSeg, isPhoneticOnly, sandhiCode) {
  const lineRuby = document.createElement('ruby');
  if (isPhoneticOnly) lineRuby.classList.add('variant-ruby-phonetic-only');
  if (rSeg) {
    // 還原成未變調个純文字：拿忒巢狀變調 ruby、標籤
    const plainRt = rSeg
      .replace(/<ruby class="sandhi-[^"]*"[^>]*>([^<]*)<rt>[^<]*<\/rt><\/ruby>/g, '$1')
      .replace(/<[^>]+>/g, '');
    const m = plainRt.match(/^([\s（(]*)([\s\S]*?)([\s）),;、，；]*)$/);
    const plainBase = bSeg.replace(/<[^>]+>/g, '').replace(/[（）()、，；\s]/g, '');
    if (m && m[2].includes('/')) {
      const readings = expandSlashReadings(plainBase, m[2].replace(/\u00a0/g, ' ').trim());
      if (readings) {
        lineRuby.innerHTML = bSeg;
        appendMultiReadingLayers(lineRuby, readings, sandhiCode || null, {
          lead: m[1].trim(),
          trail: m[3].trim(),
        });
        return lineRuby;
      }
    }
    lineRuby.innerHTML = `${bSeg}<rt>${rSeg}</rt>`;
  } else {
    lineRuby.innerHTML = bSeg;
  }
  return lineRuby;
}

/**
 * 合併相鄰个標音段落：段落頭尾無空白，就補一格（切分時後段个前導空白已拿忒，
 * 毋補會變「pú,zo」）；已經有空白就毋重複補。
 * @param {string[]} parts
 * @returns {string}
 */
function joinRtSegs(parts) {
  return parts.reduce((acc, seg) => {
    if (!acc) return seg;
    const needSpace = !/\s$/.test(acc) && !/^\s/.test(seg);
    return acc + (needSpace ? ' ' : '') + seg;
  }, '');
}

/**
 * 多層讀音（又讀、文、白…，漢字留一份、各讀音疊成 rt／rtc 多層）个詞，愛照分句斷行時，
 * 每一層讀音都照同款斷點切開，同一句各層讀音疊佇該句漢字下背（一句一個斷行單位）。
 * 例：「耕田又耕埔，做到兩頭烏」本調＋【文】兩層 → 「耕田又耕埔，」配兩層第一句、「做到兩頭烏」配兩層第二句。
 * - 每層个讀音註記 label（<span class="phonetic-note-label">）會補回每一段，免第二段看毋出係麼个讀音。
 * - 任何一層切毋開（段數對毋著），或各層斷出來个漢字段數無共樣，就回傳 null（維持縮字）。
 *
 * @param {string} baseHtml - 漢字 HTML（毋含 rt、rtc）
 * @param {string[]} layerHtmls - 各層讀音 HTML（第一層係 rt，後背係 rtc 裡肚个 rt）
 * @returns {{ baseSegs: string[], rtSegs: string[], layerSegs: string[][], breakKinds: string[] } | null}
 */
function splitRubyMultiReading(baseHtml, layerHtmls) {
  if (!baseHtml || !layerHtmls || layerHtmls.length < 2) return null;
  const LABEL = /^\s*(<span class="phonetic-note-label">[^<]*<\/span>)/;
  let baseSegs = null;
  let breakKinds = null;
  const layerSegs = [];
  for (const html of layerHtmls) {
    const m = html.match(LABEL);
    const label = m ? m[1] : '';
    const body = m ? html.slice(m[0].length) : html;
    const res = splitRubyByBaseBreakpoints(baseHtml, body);
    if (!res || !res.baseSegs || res.baseSegs.length < 2) return null;
    if (baseSegs && res.baseSegs.length !== baseSegs.length) return null;
    if (!baseSegs) { baseSegs = res.baseSegs; breakKinds = res.breakKinds; }
    layerSegs.push(res.rtSegs.map((seg) => label + seg));
  }
  return { baseSegs, rtSegs: layerSegs[0], layerSegs, breakKinds };
}

/**
 * 斷行後，替每一段（行）建「多層讀音」ruby：漢字 ＋ 第一層 <rt> ＋ 後背每層一隻 <rtc><rt>
 * （摎 appendMultiReadingLayers 个結構共樣）。
 * @param {string} bSeg - 該段漢字 HTML
 * @param {string[]} layers - 該段各層讀音 HTML（已含 label、上標變調）
 * @param {boolean} isPhoneticOnly
 * @param {string} sandhiCode - 變調腔碼（空字串＝毋算變調）
 * @returns {HTMLElement}
 */
function buildMultiSplitLineRuby(bSeg, layers, isPhoneticOnly, sandhiCode) {
  const lineRuby = document.createElement('ruby');
  lineRuby.classList.add('ruby-multi-reading');
  if (isPhoneticOnly) lineRuby.classList.add('variant-ruby-phonetic-only');
  if (sandhiCode) setSandhiCodeData(lineRuby, sandhiCode);
  const rtc = layers.slice(1).map((l) => `<rtc><rt>${l}</rt></rtc>`).join('');
  lineRuby.innerHTML = `${bSeg}<rt>${layers[0] || ''}</rt>${rtc}`;
  return lineRuby;
}

function adjustRubyFontSize(targetElement) {
  if (!isFirefox() || !targetElement) return;

  // 若目標屬於已切分的群組，還原為單一 ruby 後再重新評估
  let rubyElement = targetElement;
  let splitGroup = rubyElement.closest ? rubyElement.closest('.ruby-split-group') : null;
  if (splitGroup) {
    if (!splitGroup.parentNode) return; // Prevent TypeError if group is detached
    const unsplitBase = splitGroup.dataset.unsplitBase;
    const unsplitRt = splitGroup.dataset.unsplitRt;
    let restoredRuby;
    if (splitGroup.dataset.unsplitLayers) {
      // 多層讀音（rt＋rtc）：照存起來个各層還原
      restoredRuby = buildMultiSplitLineRuby(
        unsplitBase,
        JSON.parse(splitGroup.dataset.unsplitLayers),
        splitGroup.classList.contains('variant-ruby-phonetic-only'),
        splitGroup.dataset.sandhiCode || '',
      );
    } else {
      restoredRuby = document.createElement('ruby');
      if (splitGroup.classList.contains('variant-ruby-phonetic-only')) {
        restoredRuby.classList.add('variant-ruby-phonetic-only');
      }
      if (splitGroup.dataset.sandhiCode) restoredRuby.dataset.sandhiCode = splitGroup.dataset.sandhiCode;
      if (unsplitRt) {
        restoredRuby.innerHTML = `${unsplitBase}<rt>${unsplitRt}</rt>`;
      } else {
        restoredRuby.innerHTML = unsplitBase;
      }
    }
    splitGroup.parentNode.replaceChild(restoredRuby, splitGroup);
    rubyElement = restoredRuby;
  }

  const tdElement = rubyElement.closest('td');
  if (!tdElement) return;

  rubyElement.style.fontSize = '';
  const forcedStyle = window.getComputedStyle(rubyElement);
  const currentFontSize = parseFloat(forcedStyle.fontSize);
  const rubyWidth = rubyElement.scrollWidth;
  const computedTdStyle = window.getComputedStyle(tdElement);
  const isCardMode = computedTdStyle.display === 'block';
  let availableWidth;
  const buffer = 5;
  if (isCardMode) {
    const paddingLeftPx = parseFloat(computedTdStyle.paddingLeft);
    availableWidth = tdElement.clientWidth - paddingLeftPx - buffer * 3;
  } else {
    availableWidth = tdElement.clientWidth - buffer;
  }

  // 詞格按鈕（.cell-flex 內个喇叭／蝸牛鈕）：兩種版面按鈕都掛在文字區左外側（絕對定位），位置由 td 左右 padding 預留。
  // - 寬螢幕：詞目真正个可用寬度＝td 內容區（扣左右 padding）。
  // - 窄螢幕（卡片式）：照原本卡片算法（已經扣 padding-left），毋使再扣。
  const cellFlexBox = rubyElement.closest('.cell-flex');
  if (cellFlexBox && !isCardMode) {
    availableWidth =
      tdElement.clientWidth -
      (parseFloat(computedTdStyle.paddingLeft) || 0) -
      (parseFloat(computedTdStyle.paddingRight) || 0) -
      buffer;
  }

  // 地區變體（.variant）：ruby 左爿有 badge 標籤摎 gap，愛先扣掉
  const variantBlock = rubyElement.closest('.variant');
  if (variantBlock) {
    const label = variantBlock.querySelector('.variant-label');
    if (label) {
      const gap = parseFloat(window.getComputedStyle(variantBlock).columnGap) || 0;
      availableWidth -= label.offsetWidth + gap;
    }
  }

  // 要不要斷都以該行有沒有要縮小文字（rubyWidth > availableWidth）而定
  if (rubyWidth > availableWidth) {
    const rtElement = rubyElement.querySelector('rt');
    // 多層讀音（rt＋rtc，又讀、文、白…）：每層讀音各自照分句切，一句一個斷行單位
    const isMulti = !!(rubyElement.classList && rubyElement.classList.contains('ruby-multi-reading'));
    let baseHtml = '';
    let rtHtml = '';
    let layerHtmls = null;
    if (isMulti) {
      layerHtmls = Array.from(rubyElement.querySelectorAll('rt')).map((el) => el.innerHTML);
      const clone = rubyElement.cloneNode(true);
      clone.querySelectorAll('rtc').forEach((el) => el.remove());
      clone.querySelectorAll('rt').forEach((el) => el.remove());
      baseHtml = clone.innerHTML;
      rtHtml = layerHtmls[0] || '';
    } else if (rtElement) {
      rtHtml = rtElement.innerHTML;
      const clone = rubyElement.cloneNode(true);
      const cloneRt = clone.querySelector('rt');
      if (cloneRt) cloneRt.remove();
      baseHtml = clone.innerHTML;
    } else {
      baseHtml = rubyElement.innerHTML;
    }

    const splitRes = isMulti
      ? splitRubyMultiReading(baseHtml, layerHtmls)
      : splitRubyByBaseBreakpoints(baseHtml, rtHtml);
    if (splitRes && splitRes.baseSegs && splitRes.baseSegs.length > 1) {
      // 依斷點重繪為不同行 ruby
      const group = document.createElement('span');
      group.className = 'ruby-split-group';
      group.style.display = 'inline-flex';
      group.style.flexDirection = 'column';

      const isPhoneticOnly = rubyElement.classList.contains('variant-ruby-phonetic-only');
      if (isPhoneticOnly) {
        group.classList.add('variant-ruby-phonetic-only');
      } else {
        group.style.rowGap = '1em';
        group.style.marginBottom = '0.5em';
      }

      group.dataset.unsplitBase = baseHtml;
      group.dataset.unsplitRt = rtHtml;
      if (isMulti) group.dataset.unsplitLayers = JSON.stringify(layerHtmls);

      const sandhiCode = rubyElement.dataset ? rubyElement.dataset.sandhiCode || '' : '';
      if (sandhiCode) group.dataset.sandhiCode = sandhiCode;

      // 依主斷點（括號、斜線）先分組；組內若有頓號分隔个異體詞，先整行放落去，
      // 空間毋夠正對最尾一個 segment 開始逐隻斷行，空間夠就毋使全斷。
      const makeSeg = (i) => ({
        b: splitRes.baseSegs[i],
        r: splitRes.rtSegs[i] || '',
        layers: isMulti ? splitRes.layerSegs.map((l) => l[i] || '') : null,
      });
      const primaryGroups = [[makeSeg(0)]];
      for (let i = 1; i < splitRes.baseSegs.length; i++) {
        const seg = makeSeg(i);
        if (splitRes.breakKinds && splitRes.breakKinds[i - 1] === 'dun') {
          primaryGroups[primaryGroups.length - 1].push(seg);
        } else {
          primaryGroups.push([seg]);
        }
      }

      rubyElement.parentNode.replaceChild(group, rubyElement);

      // 單段、合併段共用：多層讀音就每層各自合併
      const buildLine = (b, r, layers) => (layers
        ? buildMultiSplitLineRuby(b, layers, isPhoneticOnly, sandhiCode)
        : buildSplitLineRuby(b, r, isPhoneticOnly, sandhiCode));
      primaryGroups.forEach((segGroup) => {
        if (segGroup.length === 1) {
          group.appendChild(buildLine(segGroup[0].b, segGroup[0].r, segGroup[0].layers));
          return;
        }
        const buildCombinedHead = (count) => {
          const part = segGroup.slice(0, count);
          const b = part.map((s) => s.b).join('');
          const r = joinRtSegs(part.map((s) => s.r));
          const layers = isMulti
            ? part[0].layers.map((_, li) => joinRtSegs(part.map((s) => s.layers[li])))
            : null;
          return buildLine(b, r, layers);
        };
        let keepCount = segGroup.length;
        let headRuby = buildCombinedHead(keepCount);
        group.appendChild(headRuby);
        const tailRubies = [];
        while (keepCount > 1 && headRuby.scrollWidth > availableWidth) {
          keepCount -= 1;
          const detachedSeg = segGroup[keepCount];
          const nextHeadRuby = buildCombinedHead(keepCount);
          group.replaceChild(nextHeadRuby, headRuby);
          headRuby = nextHeadRuby;
          tailRubies.unshift(buildLine(detachedSeg.b, detachedSeg.r, detachedSeg.layers));
        }
        tailRubies.forEach((tailRuby) => group.appendChild(tailRuby));
      });

      // 分別計算各行 ruby 的文字大小
      const lineRubies = group.querySelectorAll(':scope > ruby');
      lineRubies.forEach((lineRuby) => {
        lineRuby.style.fontSize = '';
        const lineStyle = window.getComputedStyle(lineRuby);
        const lineFontSize = parseFloat(lineStyle.fontSize);
        const lineRubyWidth = lineRuby.scrollWidth;
        if (lineRubyWidth > availableWidth) {
          let lineSize = Math.floor((lineFontSize * availableWidth) / lineRubyWidth);
          const minSize = 10;
          lineSize = Math.max(lineSize, minSize);
          if (lineSize < lineFontSize) {
            lineRuby.style.fontSize = `${lineSize}px`;
          }
        }
      });
      return;
    }

    // 無斷點可切分時，常規縮小文字
    let newSize = Math.floor((currentFontSize * availableWidth) / rubyWidth);
    const minSize = 10;
    newSize = Math.max(newSize, minSize);
    if (newSize < currentFontSize) {
      if (rubyElement.style.fontSize !== `${newSize}px`) {
        rubyElement.style.fontSize = `${newSize}px`;
      }
    } else {
      if (rubyElement.style.fontSize) {
        rubyElement.style.fontSize = '';
      }
    }
  } else {
    if (rubyElement.style.fontSize) {
      rubyElement.style.fontSize = '';
    }
  }
}

function toggleSearchAccordion(clickedButton, line) {
  const parentRow = clickedButton.closest('tr');
  const wasOpen = parentRow.classList.contains('accordion-parent');

  // Always close any currently open accordion first
  document.querySelectorAll('.accordion-parent').forEach((row) => {
    row.classList.remove('accordion-parent');
    const button = row.querySelector('.crossDialectBtn i');
    if (button) button.className = 'fas fa-plus-circle';
  });
  document.querySelectorAll('.accordion-row').forEach((row) => row.remove());

  // If the one we clicked was already open, we just want to close it, so we're done.
  if (wasOpen) {
    return;
  }

  // Pause autoplay if it's running
  const stopButton = document.getElementById('stopBtn');
  if (isPlaying && stopButton) {
    stopButton.click();
  }

  parentRow.classList.add('accordion-parent');
  clickedButton.querySelector('i').className = 'fas fa-minus-circle';

  const lineId = line.編號;
  const { sourceName } = line; // e.g., "四中高" or "教典四"

  if (!sourceName || sourceName.length < 2) {
    console.error('Invalid sourceName for search accordion:', sourceName);
    return;
  }

  let 腔 = '';
  let 級 = '';
  let originalDialectInfo = {};
  const isGip = line.sourceType === 'gip' || sourceName.startsWith('教典');

  if (isGip) {
     腔 = sourceName.replace('教典', '');
     const accentObj = ACCENT_INFO[腔] || { 腔名: '' };
     originalDialectInfo = { 腔: 腔, 腔名: accentObj.腔名, 級: '', fullLvlName: accentObj.腔名 + '教典' };
  } else {
     腔 = sourceName.substring(0, 1);
     級 = sourceName.substring(1);
     originalDialectInfo = getDialectInfo(腔, 級);
  }

  let lastAppendedRow = parentRow;
  let createdRows = [];

  const crossDialectResults = findCrossDialectRows(line, originalDialectInfo, isGip);

  crossDialectResults.forEach(({ foundItem, itemDialectInfo, isDiffWord }) => {
    const newRow = createComparisonRow(foundItem, itemDialectInfo, isGip, isDiffWord);
    newRow.classList.add('accordion-row');
    lastAppendedRow.after(newRow);
    lastAppendedRow = newRow;
    createdRows.push(newRow);
  });

  if (createdRows.length > 0) {
    createdRows[createdRows.length - 1].classList.add('accordion-row-last');
  }

  g_isAccordionScrolling = true;
  try {
    if (isFirefox()) {
      const table = parentRow.closest('table');
      if (table) {
        adjustAllRubyFontSizes(table);
      }
    }
    parentRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) {
    console.error('Error during search accordion toggle:', e);
  } finally {
    setTimeout(() => {
      g_isAccordionScrolling = false;
    }, 500);
  }
}

function adjustAllRubyFontSizes(containerElement) {
  if (!isFirefox() || !containerElement) return;
  const rubyElements = containerElement.querySelectorAll(
    'td[data-label="詞彙"] ruby, td[data-label="詞彙"] .ruby-split-group',
  );
  rubyElements.forEach((rubyElement) => {
    // Skip inner rubies inside a .ruby-split-group (they are handled by the group)
    if (rubyElement.tagName.toLowerCase() === 'ruby' && rubyElement.closest('.ruby-split-group')) {
      return;
    }
    // Skip sandhi rubies nested inside an <rt> tag
    if (rubyElement.tagName.toLowerCase() === 'ruby' && rubyElement.closest('rt')) {
      return;
    }
    // Prevent operating on detached nodes
    if (!rubyElement.isConnected && !rubyElement.parentNode) {
      return;
    }
    rubyElement.style.fontSize = '';
    adjustRubyFontSize(rubyElement);
  });
}
const DATA_FILES_TO_CACHE = [
  // 認證詞彙
  'data/cert/115四基.json',
  'data/cert/115四初.json',
  'data/cert/115四中.json',
  'data/cert/115四中高.json',
  'data/cert/115四高.json',
  'data/cert/115海基.json',
  'data/cert/115海初.json',
  'data/cert/115海中.json',
  'data/cert/115海中高.json',
  'data/cert/115海高.json',
  'data/cert/115大基.json',
  'data/cert/115大初.json',
  'data/cert/115大中.json',
  'data/cert/115大中高.json',
  'data/cert/115大高.json',
  'data/cert/115平基.json',
  'data/cert/115平初.json',
  'data/cert/115平中.json',
  'data/cert/115平中高.json',
  'data/cert/115平高.json',
  'data/cert/115安基.json',
  'data/cert/115安初.json',
  'data/cert/115安中.json',
  'data/cert/115安中高.json',
  'data/cert/115安高.json',
  // 教典資料
  'data/gip/20261020-四.json',
  'data/gip/20261020-南.json',
  'data/gip/20261020-海.json',
  'data/gip/20261020-大.json',
  'data/gip/20261020-平.json',
  'data/gip/20261020-安.json',
  // 客源翠補字典（教典無獨立建字个單字音，見 data/supp/README.md）
  'data/supp/補字典-四.json',
  'data/supp/補字典-南.json',
  'data/supp/補字典-海.json',
  'data/supp/補字典-大.json',
  'data/supp/補字典-平.json',
  'data/supp/補字典-安.json',
  // 愛灣語加詞（教典、認證未收、人工加个字詞，見 data/curated/README.md）
  'data/curated/加詞-四.json',
  'data/curated/加詞-南.json',
  'data/curated/加詞-海.json',
  'data/curated/加詞-大.json',
  'data/curated/加詞-平.json',
  'data/curated/加詞-安.json',
  // 客委會《客語外來語》（LW）
  'data/loanwords/外來語-四.json',
  'data/loanwords/外來語-海.json',
  'data/loanwords/外來語-大.json',
  'data/loanwords/外來語-平.json',
  'data/loanwords/外來語-安.json',
  // 其他資料
  'tone_mapping.json',
  'reverse_tone_mapping.json',
  'sandhi_rules.json',
  'NAmedias.json',
  'exclusions.json',
];

const DB_NAME = 'HakkaDataDB';
const DB_VERSION = 1;
const STORE_FILES = 'data_files';
const STORE_VERSION = 'version_info';

// --- 全域變數 ---
let isCrossCategoryPlaying = false; // 標記是否正在進行跨類別連續播放
let categoryList = []; // 儲存目前腔調級別的類別列表
let currentCategoryIndex = -1; // 儲存目前播放類別的索引
let currentAudio = null; // 將 currentAudio 移到全域，以便在 playAudio 和其他地方共享
let isPlaying = false; // 播放狀態也移到全域
let isPaused = false; // 暫停狀態也移到全域
let currentAudioIndex = 0; // 當前音檔索引也移到全域
let finishedTableName = null; // 暫存剛播放完畢的表格名稱 (用於書籤替換)
let finishedCat = null; // 暫存剛播放完畢的類別名稱 (用於書籤替換)
let loadedViaUrlParams = false; // <-- 新增：標記是否透過 URL 參數載入
let activeSelectionPopup = false; // <-- 新增：標記選詞 popup 是否開啟
let currentActiveDialectLevelFullName = ''; // <-- 修改變數名：儲存目前頁面顯示的完整腔調級別全名
let currentActiveMainDialectName = ''; // <-- 新增：儲存目前頁面顯示的主要腔調名稱 (例如：四縣)
let lastAnchorElementForPopup = null; // <-- 修改：儲存 popup 定位的錨點元素
let lastRectForPopupPositioning = null; // <-- 新增：儲存 popup 定位的 DOMRect (主要分手機版)
let preprocessedDataCache = {};
let indexedDataCache = {}; // <-- 新增此索引快取物件

window.getRomaineCandidateMeaning = function (han, hpp, dialectKey) {
  if (!han || !indexedDataCache) return '';
  const list = indexedDataCache[han];
  if (!Array.isArray(list) || list.length === 0) return '';

  const dialectNameMap = {
    xiien: '四縣',
    namxiian: '南四縣',
    hoiliug: '海陸',
    taibu: '大埔',
    ngiaupin: '饒平',
    zhioon: '詔安',
  };
  const dName = dialectNameMap[dialectKey] || dialectKey || '';
  const scoped = dName
    ? list.filter((e) => typeof isSourceMatchingDialect === 'function' && isSourceMatchingDialect(e.source, dName))
    : list;
  const pool = scoped.length > 0 ? scoped : list;

  const norm = (s) => String(s || '').toLowerCase().replace(/[\s'-]+/g, ' ').trim();
  const target = norm(hpp);

  const matchReadingStr = (raw) => {
    if (!raw || !target) return false;
    const parts = String(raw).split(/[／/、,，或]/);
    return parts.some((p) => {
      const cleaned = p.replace(/\([^)]*\)/g, '').trim();
      return norm(cleaned) === target || norm(p) === target;
    });
  };

  for (const e of pool) {
    if (!e.mandarinMeaning) continue;
    if (
      matchReadingStr(e.pronunciation) ||
      matchReadingStr(e.rawPhonetic) ||
      (Array.isArray(e.variants) && e.variants.some((v) => matchReadingStr(v.phonetic) || matchReadingStr(v.rawPhonetic)))
    ) {
      return String(e.mandarinMeaning).replace(/"/g, '').replace(/\s+/g, ' ').trim();
    }
  }
  return '';
};
let crossDialectMap = null; // GIP 跨腔對照表 (from cross_dialect_map.json)
let mobileLookupButton = null; // <-- 新增：手機版查詞按鈕
let lastContextualDialectForMobile = null; // <-- 新增：手機版查詞按鈕个腔調脈絡
let lastSelectionRectForMobile = null; // <-- 新增：手機版最後選取範圍 (分按鈕點擊時用)
let currentDataVarName = ''; // Keep track of the active file var name
let isNavigatingViaCode = false; // <--- 在這裡新增這一行
let currentFamiliarityFilter = 'all'; // 'all' | 'hard-only' | 'exclude-easy' | 'fav-only'
let activeCategoryData = [];
let firstLoadedIndex = 0;
let lastLoadedIndex = 0;
let isLoadingMoreItems = false;
let lastCenteredRow = null;
let isRepositioning = false;
let g_isAccordionScrolling = false;
let g_pendingScrollToCenter = false;
let g_lastRenderTime = 0;
let lastViewportWidth = typeof window !== 'undefined' ? window.innerWidth : 0;
let lastViewportHeight = typeof window !== 'undefined' ? window.innerHeight : 0;
const ITEMS_PER_LOAD = 20;
let g_summary_minFontSize = 10;
let g_summary_breakThreshold = 16;
let g_summary_tightLineHeight = 1.1;

// --- 【新增】循環播放相關全域變數 ---
let isCategoryLooping = false; // 用於分類循環
let isSingleWordLooping = false; // 用於單詞循環
let singleLoopingAudio = {
  word: null,
  sentence: null,
  row: null,
  button: null,
}; // 儲存單詞循環的元素
let singleLoopAbortController = new AbortController(); // 用於中斷單詞循環
let g_mainPlaybackIndexBeforeLoop = null;

let g_playbackSpeed = 1.0;
let g_audioElementsList = [];
let g_bookmarkButtonsList = [];
let g_currentDialectInfo = null;
let g_currentCategory = '';
let g_currentLevelData = []; // Store the full data for the current level
let audioAbortController = new AbortController();
let playbackSessionId = null; // <-- 【新增此行】
let g_currentSearchResults = [];

// --- Auto Bookmark Mode: WeakMap to track audio event handlers ---
const audioPlayHandlers = new WeakMap();
// --- End of Auto Bookmark Mode ---

const LEVEL_TO_EXCEPTION_FILE = {
  基: '基例外音檔',
  初: '初例外音檔',
  中: '中例外音檔',
  中高: '中高例外音檔',
  高: '高例外音檔',
};

const ACCENT_INFO = {
  四: { 檔腔: 'si', 腔名: '四縣' },
  南: { 檔腔: 'na', 腔名: '南四縣' },
  海: { 檔腔: 'ha', 腔名: '海陸' },
  大: { 檔腔: 'da', 腔名: '大埔' },
  平: { 檔腔: 'rh', 腔名: '饒平' },
  安: { 檔腔: 'zh', 腔名: '詔安' },
};

// ---- 學習事件層（js/guarden/learn-events.js）个音檔腔別標記 ----
// 播放端愛在 audio 元素標上腔別，學習事件層讀它記名產碎片（認證音檔个腔別由網址判斷，免標；教典音檔網址看毋出腔，愛標）：
//   data-dialect＝教典詞所屬个腔檔（ACCENT_INFO 个檔腔；南四縣教典＝na）
//   data-dialect-extra＝四縣認證詞个詞目含【】（有南四縣詞／音）時加 na
// 回傳 { dialect?, dialectExtra? }；腔毋識抑無音檔腔別就回空物件（判斷毋出腔：不標，水滴照舊、毋給名產）。
function getWordAudioDialectAttrs(line, 腔, isGip) {
  const attrs = {};
  const code = (ACCENT_INFO[腔] || {}).檔腔 || '';
  if (!code) return attrs;
  if (isGip) attrs.dialect = code;
  else if (code === 'si' && line && typeof line.客家語 === 'string' && line.客家語.indexOf('【') >= 0) attrs.dialectExtra = 'na';
  return attrs;
}
// 由「腔名＋級名」來源字串（例：'南四縣教典'、'四縣基礎級'）反查 ACCENT_INFO 个腔鍵（取最長腔名，免四縣誤配南四縣）；查無回傳 ''
function getAccentKeyBySource(source) {
  let best = '', bestLen = 0;
  Object.keys(ACCENT_INFO).forEach((k) => {
    const name = ACCENT_INFO[k].腔名;
    if (source && String(source).startsWith(name) && name.length > bestLen) { best = k; bestLen = name.length; }
  });
  return best;
}
function applyAudioDialectAttrs(el, attrs) {
  if (!el || !attrs) return;
  if (attrs.dialect) el.dataset.dialect = attrs.dialect;
  if (attrs.dialectExtra) el.dataset.dialectExtra = attrs.dialectExtra;
}

const LEVEL_INFO = {
  基: { 目錄級: '5', 目錄另級: '1', 檔級: '', 級名: '基礎級' },
  初: { 目錄級: '1', 檔級: '', 級名: '初級' },
  中: { 目錄級: '2', 檔級: '1', 級名: '中級' },
  中高: { 目錄級: '3', 檔級: '2', 級名: '中高級' },
  高: { 目錄級: '4', 檔級: '3', 級名: '高級' },
};

/**
 * [新增] 針對 elearning.hakka.gov.tw 的音檔網址套用 Proxy 轉導，
 * 以解決 Cross-Origin-Resource-Policy (CORP) 封鎖問題。
 * @param {string} url - 原始音檔網址。
 * @returns {string} 套用 Proxy 後的網址，或原網址。
 */
function applyAudioProxy(url) {
  if (!url) return url;

  const isHakkaGov = url.startsWith('https://elearning.hakka.gov.tw/');
  const isLocalhost = /^https?:\/\/localhost([:/]|$)/.test(url);

  if (!isHakkaGov && !isLocalhost) {
    return url;
  }
  
  // 預設的 proxy 路徑，適用於上線環境或 wrangler 開發環境
  let proxyPath = '/audio-proxy?url=';

  // 若在本機或區網／Tailscale HTTP 預覽伺服器（非 wrangler 預設 port 8788），
  // 則強制導向正式環境的 Proxy API，解決本機靜態伺服器找不到 Endpoint 的問題。
  if ((window.location.protocol === 'http:' || window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1') && window.location.port !== '8788') {
    proxyPath = 'https://hakspring.pages.dev/audio-proxy?url=';
  }

  return proxyPath + encodeURIComponent(url);
}

function getDialectInfo(腔, 級) {
  const { 檔腔, 腔名 } = ACCENT_INFO[腔] || { 檔腔: '', 腔名: '' };
  if (級 === '外') {
    return {
      腔,
      級,
      例外音檔: [],
      fullLvlName: 腔名 ? `${腔名}外來語` : '外來語',
      generalMediaYr: '',
      目錄級: '',
      目錄另級: undefined,
      檔級: '',
      腔名,
      級名: '外來語',
    };
  }
  const selected例外音檔 = window[LEVEL_TO_EXCEPTION_FILE[級]] || [];
  const { 目錄級, 目錄另級, 檔級, 級名 } =
    級 === '教典'
      ? { 目錄級: '', 目錄另級: undefined, 檔級: '', 級名: '教典' }
      : LEVEL_INFO[級] || {
          目錄級: '',
          目錄另級: undefined,
          檔級: '',
          級名: '',
        };

  if (!腔名 || !級名) {
    console.warn(`Could not get full dialect info for 腔: ${腔}, 級: ${級}`);
  }

  return {
    腔,
    級,
    例外音檔: selected例外音檔,
    fullLvlName: 腔名 + 級名,
    generalMediaYr: '115',
    目錄級,
    目錄另級,
    檔腔,
    檔級,
    腔名,
    級名,
  };
}

// --- Media Session API Integration ---

/**
 * Updates the Media Session API with the current track's metadata and sets up action handlers.
 * @param {object} track - The current track object from the playlist.
 * @param {object} dialectInfo - Information about the current dialect and level.
 */
function updateMediaSession(track, dialectInfo, isSingleLoop = false) {
  if (!('mediaSession' in navigator)) {
    return;
  }

  // Clear metadata and handlers if playback is finished (track is null)
  if (!track) {
    navigator.mediaSession.metadata = null;
    navigator.mediaSession.setActionHandler('play', null);
    navigator.mediaSession.setActionHandler('pause', null);
    navigator.mediaSession.setActionHandler('nexttrack', null);
    navigator.mediaSession.setActionHandler('previoustrack', null);
    navigator.mediaSession.playbackState = 'none';
    return;
  }

  // --- New: Calculate overall progress ---
  const hasLevelData = Array.isArray(g_currentLevelData) && g_currentLevelData.length > 0;
  const overallIndex = (hasLevelData && track.編號)
    ? g_currentLevelData.findIndex((item) => item.編號 === track.編號)
    : -1;
  const overallPercentage = (hasLevelData && overallIndex !== -1)
    ? ((overallIndex + 1) / g_currentLevelData.length) * 100
    : 0;

  let title = track.客家語 || '';
  if (track.編號) {
    title += ` (${track.編號})`;
  }
  if (isSingleLoop) {
    title = `[反覆] ${title}`;
  }

  const dialectName = (dialectInfo && dialectInfo.fullLvlName)
    || (track.sourceName ? getFullLevelName(track.sourceName) : '客源翠');
  const categoryName = g_currentCategory || (track.sourceType === 'gip' ? '教典' : '查詞結果');
  let artist = `${dialectName} - ${categoryName}`;
  if (isCategoryLooping) {
    // Read global state for category loop
    artist = `[反覆] ${artist}`;
  }
  if (overallPercentage > 0) {
    artist = `${artist} (${overallPercentage.toFixed(1)}%)`;
  }

  navigator.mediaSession.metadata = new MediaMetadata({
    title: title,
    artist: artist,
    album: '客源翠 HakSpring',
    artwork: [
      { src: '宣傳圖.png', type: 'image/png' },
      {
        src: 'android-chrome-512x512.png',
        sizes: '512x512',
        type: 'image/png',
      },
      {
        src: 'android-chrome-192x192.png',
        sizes: '192x192',
        type: 'image/png',
      },
    ],
  });

  // Action Handlers
  const playNextItem = () =>
    playAudio(currentAudioIndex + 1, playbackSessionId);
  const playPreviousItem = () =>
    playAudio(currentAudioIndex - 1, playbackSessionId);

  navigator.mediaSession.setActionHandler('play', () => {
    const pauseResumeButton = document.getElementById('pauseResumeBtn');
    if (pauseResumeButton && isPaused) {
      pauseResumeButton.click();
    }
    navigator.mediaSession.playbackState = 'playing';
  });

  navigator.mediaSession.setActionHandler('pause', () => {
    const pauseResumeButton = document.getElementById('pauseResumeBtn');
    if (pauseResumeButton && !isPaused) {
      pauseResumeButton.click();
    }
    navigator.mediaSession.playbackState = 'paused';
  });

  navigator.mediaSession.setActionHandler('nexttrack', playNextItem);
  navigator.mediaSession.setActionHandler('previoustrack', playPreviousItem);
}

// --- End of Media Session API Integration ---

/**
 * 將事件傳送分 Google Analytics。
 * @param {string} action - 事件動作 (例如 'open', 'click')。
 * @param {string} category - 事件類別 (例如 'Romaine', 'Playback')。
 * @param {string} label - 事件標籤 (例如 'open_container', 'start_segmentation')。
 */
function trackEvent(action, category, label) {
  // 檢查 gtag 函式係無係存在，避免在無載入 GA 个環境下出錯
  if (typeof gtag === 'function') {
    gtag('event', action, {
      event_category: category,
      event_label: label,
    });
    console.log(
      `GA Event Sent: { Action: ${action}, Category: ${category}, Label: ${label} }`,
    );
  } else {
    console.warn('gtag function not found. GA event not sent.');
  }
}

// --- IndexedDB Helper Functions (Improved Error Handling) ---

/**
 * 教典讀音欄个註記名稱（對照 data/gip/*.csv 實際出現个寫法，逐隻明確列舉，毋用 `?` 省字）。
 * 順序愛「長个在前」（又俗音 > 又讀、特殊音 > 特、合音讀 > 合音…），正規表示式正毋會先食著短个。
 * 新增註記種類只愛改這位；【南】【卓】等地區標記毋在此列（另由變體 label 處理）。
 */
const PHONETIC_NOTE_NAMES = [
  '又俗音', '又讀', '又音', '俗音', '特殊音',
  '小稱變調讀本調為', '小稱變調讀', '合音讀', '合音',
  '後字變調讀', '後字變調', '本調為',
  '特', '文', '白',
];
const PHONETIC_NOTE_ALT = PHONETIC_NOTE_NAMES.join('|');
// 已經包好【】个註記 → 轉做 label（split 帶捕獲群組）
const PHONETIC_NOTE_BRACKETED_REGEX = new RegExp(`【(${PHONETIC_NOTE_ALT})】`, 'g');
// 教典原始資料个註記無【】：出現在開頭抑係空白／逗號等分隔後背，且後背接標音（可有「2.」等編號，含帶調符拉丁字母）
const PHONETIC_NOTE_RAW_REGEX = new RegExp(
  `(^|[\\s\u3000，、；])(${PHONETIC_NOTE_ALT})(?=\\s*[0-9.]*\\s*[a-zA-Z\\u00C0-\\u024F\\u1E00-\\u1EFF])`,
  'g',
);

/**
 * 把標音裡肚「斜線兩爿完全共樣」个異讀合併成一隻：`dui/dui` → `dui`、`lán/lán` → `lán`。
 * 淨處理整隻音節（前後係空白、括號、頓號抑係頭尾）完全相同个，毋會動著 `di/dui` 這類真个異讀。
 * @param {string} text
 * @returns {string}
 */
function collapseIdenticalSlashAlternatives(text) {
  if (!text || !text.includes('/')) return text;
  // 免用 lookbehind（舊版 Safari 解析會出錯）：用捕獲前綴（頭／空白／括號／頓號）代替
  return text.replace(
    /(^|[\s()（）、])([^\s/()（）、]+)(?:\/\2)+(?![^\s/()（）、])/g,
    '$1$2',
  );
}

/**
 * 羅馬字（標音）側个標點轉半形、依西文寫法排空白（20261127 平哥定）：
 * 「、」「，」→ `, `（標點貼前背，後背一格空白）、「；」→ `; `，頭尾毋留空白。
 * 漢字側个全形標點（，、；）毋在這處理：漢字統一用全形、毋加空白。
 * 純函式；只處理文字，毋會動著 HTML 標籤內部（呼叫个人愛傳「標籤外」个文字抑係無標籤个標音）。
 * @param {string} text - 標音字串
 * @returns {string}
 */
function normalizeRomanPunctuation(text) {
  if (!text) return text;
  return text
    .replace(/\s*[，、]\s*/g, ', ')
    .replace(/\s*；\s*/g, '; ')
    // 標點後背係結尾、右括號：拿忒多餘空白
    .replace(/([,;]) +(?=[)\]】]|$)/g, '$1');
}

/**
 * 格式化愛顯示个標音字串，拿忒為著搜尋加个多餘空白。
 * @param {string} text - 從資料庫讀出來个「客語標音_顯示」欄位內容。
 * @param {string} text - 原始標音字串。
 * @param {boolean} [isGip=false] - 是否為教典資料。
 * @param {string} [dialect] - 腔調名稱（如「四縣」、「南四縣」、「海陸」等）。
 * @returns {string} 格式化後个淨俐字串。
 */
function formatPhoneticForDisplay(text, isGip = false, dialect = '') {
  if (!text) return '';
  // 1. 拿忒全形括號【】（）前後个所有空白
  let result = text.replace(/\s*([【（】）])\s*/g, '$1');
  // 1b. 羅馬字側全形括號轉半形，後背 2～4 就照半形括號處理。
  //     括號內有漢字个（例：教典註記（後字變調））係說明文字，毋轉。
  result = result.replace(/（([^（）\u3400-\u9fff]*)）/g, '($1)');
  // 2. 處理半形括號 (：淨拿忒佢「後背」个空白
  result = result.replace(/\(\s+/g, '(');
  // 3. 處理半形括號 )：淨拿忒佢「頭前」个空白
  result = result.replace(/\s+\)/g, ')');
  // 4. 讀音有 (...) 時，( 前面若無空白且非括號開頭，加上半形空格以提升視覺美觀與清晰度
  result = result.replace(/([^\s【（(\[])\(/g, '$1 (');
  // 4b. 斜線兩爿係共樣个異讀（例：擬南「從（對、自）」个 dui/dui）合併，免白白變闊、害斷行
  result = collapseIdenticalSlashAlternatives(result);
  // 5. 教典詞音裡肚个註記（特、文、白、又讀、俗音…）加上【】，後尾才轉做 label
  if (isGip) {
    result = result.replace(PHONETIC_NOTE_RAW_REGEX, '$1【$2】');
  }
  // 6. 依目前顯示模式轉換：pfs 淨轉四縣／南四縣；gip（教育部客拼）五腔都轉；hpp 維持原樣
  const converter = typeof pfsConverter !== 'undefined'
    ? pfsConverter
    : (typeof window !== 'undefined' && window.pfsConverter);
  if (converter) {
    const script = converter.getEffectiveScript(dialect);
    if (script === 'pfs') {
      result = converter.toPFS(result);
    } else if (script === 'gip') {
      const gip = typeof gipConverter !== 'undefined'
        ? gipConverter
        : (typeof window !== 'undefined' && window.gipConverter);
      if (gip) result = gip.toGIP(result);
    }
  }
  // 7. 標點轉半形（、，→ `, `；→ `; `）：放最尾，轉調符程式正毋會看著新標點
  return normalizeRomanPunctuation(result);
}

/**
 * 將讀音欄裡个註記標記（【特】、【文】、【白】、【又讀】、【俗音】…）抽出來，轉做 inline 个小 label。
 * 註記名稱見 PHONETIC_NOTE_NAMES。【南】【卓】這類地區標記毋會轉（另由變體 label 處理）。
 * 注意：輸入係「已經格式化个 HTML 字串」（可含 sandhi ruby），輸出亦係 HTML，
 * 只可傳專案自家資料衍生个內容，毋好直接傳使用者輸入。
 * @param {string} html - 已經格式化个標音 HTML 字串。
 * @returns {string}
 */
function renderPhoneticNoteLabels(html) {
  if (!html) return html;
  return html.replace(
    PHONETIC_NOTE_BRACKETED_REGEX,
    '<span class="phonetic-note-label">$1</span>',
  );
}

/**
 * 根據羅馬字拼音个分隔規則，準確計算音節數量。
 * @param {string} romanizationText - 包含羅馬字拼音个字串。
 * @returns {number} - 實際个音節數量。
 */
function countSyllables(romanizationText) {
  if (!romanizationText) return 0;
  // 這隻正規表示式直接對應 romanizer.js 內底个 tokenizeRomanization 函式
  const tokens =
    romanizationText.match(/[【】（）()\/]|[^【】（）()\/\s]+/g) || [];
  // 過濾掉所有淨係標點符號个 token，淨留下音節
  const syllables = tokens.filter((token) => !/^[【】（）()\/]$/.test(token));
  return syllables.length;
}

/**
 * 將可能包含補零的 rowId 標準化為無補零的字串版本，以便進行資料比對。
 * @param {string | number} rowId - 原始的 rowId 字串，例如 "60" 或 "060"。
 * @returns {string} 標準化後的字串，例如 "60"。
 */
function normalizeRowId(rowId) {
  if (rowId === null || rowId === undefined) return '';
  return String(parseInt(rowId, 10));
}

/**
 * 將 rowId 補零至三位數，以符合舊版書籤與 URL 格式。
 * @param {string|number} rowId - 原始的 rowId，例如 "60"。
 * @returns {string} 補零後的字串，例如 "060"。
 */
function padRowIdForLegacy(rowId) {
  return String(rowId).padStart(3, '0');
}

function isSourceMatchingDialect(source, dialect) {
  if (!source || !dialect) return false;
  if (dialect === '南四縣') {
    return (
      source.startsWith('南四縣') ||
      (source.startsWith('四縣') && !source.endsWith('教典'))
    );
  }
  return source.startsWith(dialect);
}

/**
 * 取得 Romanizer 模式資訊
 * @param {string} mode - Romanizer 模式名稱
 * @returns {{ baseDialect: string, pickChain: string[][] | null }}
 */
function getRomanizerModeInfo(mode) {
  switch (mode) {
    case '北四縣':
      return { baseDialect: '四縣', pickChain: [['北']] };
    case '南四縣':
      return { baseDialect: '南四縣', pickChain: [['南']] };
    case '南四縣（美濃）':
      return { baseDialect: '南四縣', pickChain: [['美'], ['南']] };
    case '饒平（新竹）':
      return { baseDialect: '饒平', pickChain: [['竹']] };
    case '饒平（卓蘭）':
      return { baseDialect: '饒平', pickChain: [['卓', '卓桃']] };
    case '饒平（桃園）':
      return { baseDialect: '饒平', pickChain: [['桃', '卓桃']] };
    default:
      return { baseDialect: mode, pickChain: null };
  }
}

/**
 * 把一筆 reading 依 Romanizer 模式之 pickChain 展開為專屬讀音陣列
 * @param {Object} reading - 字典讀音物件
 * @param {string[][] | null} pickChain - 標籤群組順序陣列
 * @param {string} [searchText] - 搜尋文字（可選，用於字詞變體過濾）
 * @returns {Object[]} 解析後的專屬讀音陣列
 */
function resolveReadingForMode(reading, pickChain, searchText) {
  if (!reading) return [];
  if (!pickChain || !reading.variants || reading.variants.length === 0) {
    return [reading];
  }

  let matchedItems = [];
  for (const group of pickChain) {
    const vMatches = reading.variants.filter((v) => group.includes(v.label));
    if (vMatches.length > 0) {
      matchedItems = vMatches.map((v) => ({ ...v, inherited: false }));
      break;
    }
    if (reading.mainVariant && group.includes(reading.mainVariant.label)) {
      matchedItems = [{ ...reading.mainVariant, inherited: false }];
      break;
    }
  }

  if (matchedItems.length === 0 && reading.mainVariant) {
    matchedItems = [{ ...reading.mainVariant, inherited: true }];
  }

  const result = [];
  const trimmedSearch = searchText ? searchText.trim() : '';

  matchedItems.forEach((item) => {
    const displayWord =
      item.word ||
      (reading.mainVariant && reading.mainVariant.word) ||
      reading.originalTerm;

    if (trimmedSearch && !displayWord.includes(trimmedSearch)) {
      return;
    }

    const resolved = {
      ...reading,
      pronunciation: item.phonetic,
      originalTerm: displayWord,
      variants: null,
      resolvedLabel: item.label,
      inherited: item.inherited || false,
    };
    if (trimmedSearch && displayWord === trimmedSearch) {
      resolved.isExactMatch = true;
    }
    result.push(resolved);
  });

  return result;
}

function findPronunciationsInAllDataAsync(searchText, callback) {
  console.log('findPronunciationsInAllDataAsync called with:', searchText);
  if (!searchText || searchText.trim().length === 0) {
    callback([]);
    return;
  }

  const normalizedSearchText = searchText.trim();
  let foundReadings = [];
  const uniqueEntries = new Set();
  const terms = Object.keys(indexedDataCache);
  let i = 0;
  const chunkSize = 500; // Process in chunks to avoid blocking

  function processChunk() {
    const end = Math.min(i + chunkSize, terms.length);
    for (; i < end; i++) {
      const term = terms[i];
      if (term.includes(normalizedSearchText)) {
        const isExact = term === normalizedSearchText;
        const readings = JSON.parse(JSON.stringify(indexedDataCache[term])); // 一擺 clone 好歸个陣列
        readings.forEach((reading) => {
          reading.isExactMatch = isExact;
          const entryKey = `${reading.pronunciation}|${reading.source}|${reading.originalTerm}`;
          if (!uniqueEntries.has(entryKey)) {
            foundReadings.push(reading);
            uniqueEntries.add(entryKey);
          }
        });
      }
    }

    if (i < terms.length) {
      setTimeout(processChunk, 0); // Schedule next chunk
    } else {
      console.log('findPronunciationsInAllDataAsync returned:', foundReadings);
      callback(foundReadings); // All done
    }
  }

  processChunk();
}

function findPronunciationsInAllData(searchText) {
  if (!searchText || searchText.trim().length === 0) return [];
  const normalizedSearchText = searchText.trim();
  let foundReadings = [];
  const uniqueEntries = new Set();
  if (indexedDataCache[normalizedSearchText]) {
    const exactMatches = JSON.parse(
      JSON.stringify(indexedDataCache[normalizedSearchText]),
    );
    exactMatches.forEach((reading) => {
      reading.isExactMatch = true;
      const entryKey = `${reading.pronunciation}|${reading.source}|${reading.originalTerm}`;
      if (!uniqueEntries.has(entryKey)) {
        foundReadings.push(reading);
        uniqueEntries.add(entryKey);
      }
    });
  }
  for (const term in indexedDataCache) {
    if (term.includes(normalizedSearchText) && term !== normalizedSearchText) {
      indexedDataCache[term].forEach((reading) => {
        const entryKey = `${reading.pronunciation}|${reading.source}|${reading.originalTerm}`;
        if (!uniqueEntries.has(entryKey)) {
          const partialMatchReading = {
            ...JSON.parse(JSON.stringify(reading)),
            isExactMatch: false,
          };
          foundReadings.push(partialMatchReading);
          uniqueEntries.add(entryKey);
        }
      });
    }
  }
  return foundReadings;
}

function constructWordAudioUrl(lineData, fullSourceName) {
  if (!fullSourceName) return null;
  // 補字典係程式自動補个音，無音檔
  if (fullSourceName.startsWith('supp') || fullSourceName.includes('補字典')) return null;
  // 愛灣語加詞係人工加个字詞，嗄無音檔
  if (fullSourceName.startsWith('curated') || fullSourceName.includes('愛灣語加詞')) return null;
  // 客委會外來語（LW）無認證音檔
  if (fullSourceName.startsWith('loanwords') || fullSourceName.includes('外來語')) return null;
  const isGip = fullSourceName.startsWith('gip') || fullSourceName.includes('教典');
  const isCert = fullSourceName.startsWith('cert') || (!isGip && typeof getDialectInfo === 'function'); // Fallback

  if (isGip) {
    // 詞目音檔名有時有兩個檔名，用全形空白隔開（例：`hk0000006615-2-3-1　hk0000006615-2-3-2`）；
    // 黏做一個網址會載毋著，取第一個（20261203）
    const audioFileName = String(lineData['詞目音檔名'] || '').trim().split(/[\s\u3000]+/)[0];
    if (audioFileName && audioFileName.trim() !== '') {
      const finalName = audioFileName.endsWith('.mp3')
        ? audioFileName
        : `${audioFileName}.mp3`;
      return `https://hakkadict.moe.edu.tw/static/audio/${finalName}`;
    }
    return null;
  }
  
  if (isCert) {
    let sourceName = fullSourceName.replace(/^cert/, '');
    const 腔 = sourceName.substring(0, 1);
    const 級 = sourceName.substring(1);
    if (級 === '外') return null;
    const dialectInfo = getDialectInfo(腔, 級);

    const missingAudioInfo =
      typeof getMissingAudioInfo === 'function'
        // NAmedias.js 的鍵是「腔調級別全名」（如 '海陸中高級'），不是 fullSourceName（'cert海中高'）
        ? getMissingAudioInfo(dialectInfo.fullLvlName, lineData.分類, lineData.編號)
        : null;

    let wordAudioActuallyMissing =
      missingAudioInfo && missingAudioInfo.word === false;

    if (wordAudioActuallyMissing) return null;

    let mediaYr = '115',
      pre112Insertion詞 = '',
      詞目錄級 = dialectInfo.目錄級,
      mediaNo = '';
    
    var no = lineData.編號.split('-');
    if (!no || no.length < 2) return null;
    
    let no_0 = no[0];
    if (no_0.length === 1 && !isNaN(parseInt(no_0))) no_0 = '0' + no_0;
    
    let mediaNo_raw = no[1];
    if (mediaNo_raw.length < 2 && !isNaN(parseInt(mediaNo_raw)))
      mediaNo_raw = '0' + mediaNo_raw;
    if (mediaNo_raw.length < 3 && !isNaN(parseInt(mediaNo_raw)))
      mediaNo_raw = '0' + mediaNo_raw;
    mediaNo = mediaNo_raw;
    
    const index = dialectInfo.例外音檔.findIndex(
      ([編號]) => 編號 === lineData.編號,
    );
    if (index !== -1) {
      const matchedElement = dialectInfo.例外音檔[index];
      mediaYr = matchedElement[1] || mediaYr;
      mediaNo = matchedElement[2] || mediaNo;
      pre112Insertion詞 = 'w/';
      if (dialectInfo.目錄另級 !== undefined) {
        詞目錄級 = dialectInfo.目錄另級;
      }
    }
    
    const 詞目錄 = `${詞目錄級}/${dialectInfo.檔腔}/${pre112Insertion詞}${dialectInfo.檔級}${dialectInfo.檔腔}`;
    let audioSrc = `https://elearning.hakka.gov.tw/hakka/files/cert/vocabulary/${mediaYr}/${詞目錄}-${no_0}-${mediaNo}.mp3`;
    return audioSrc; // Do not apply proxy here, caller handles it
  }
  return null;
}

/**
 * Constructs the audio URL for the sentence audio of a specific word line.
 * @param {object} lineData - The word data object from the database.
 * @param {string} fullSourceName - The full source name (e.g. 'cert四基').
 * @returns {string|null} The audio URL, or null if missing.
 */
function constructSentenceAudioUrl(lineData, fullSourceName) {
  if (!fullSourceName || !fullSourceName.startsWith('cert')) return null;
  const sourceName = fullSourceName.replace(/^cert/, '');
  const 腔 = sourceName.substring(0, 1);
  const 級 = sourceName.substring(1);
  const dialectInfo = getDialectInfo(腔, 級);

  const missingAudioInfo =
    typeof getMissingAudioInfo === 'function'
      // 同上：NAmedias.js 的鍵是「腔調級別全名」
      ? getMissingAudioInfo(dialectInfo.fullLvlName, lineData.分類, lineData.編號)
      : null;

  let sentenceAudioActuallyMissing =
    (missingAudioInfo && missingAudioInfo.sentence === false) || 級 === '高';
  
  if (sentenceAudioActuallyMissing) return null;

  let mediaYr = '115',
    pre112Insertion句 = '',
    句目錄級 = dialectInfo.目錄級,
    mediaNo = '';
  
  var no = lineData.編號.split('-');
  if (!no || no.length < 2) return null;

  let no_0 = no[0];
  if (no_0 <= 9) no_0 = '0' + no_0;
  
  let no_1 = no[1];
  if (no_1 <= 9) no_1 = '0' + no_1;
  if (no_1 <= 99) no_1 = '0' + no_1;
  mediaNo = no_1;
  
  const index = dialectInfo.例外音檔.findIndex(
    ([編號]) => 編號 === lineData.編號,
  );
  if (index !== -1) {
    const matchedElement = dialectInfo.例外音檔[index];
    mediaYr = matchedElement[1];
    mediaNo = matchedElement[2];
    pre112Insertion句 = 's/';
    if (dialectInfo.目錄另級 !== undefined) {
      句目錄級 = dialectInfo.目錄另級;
    }
  }
  const 句目錄 = `${句目錄級}/${dialectInfo.檔腔}/${pre112Insertion句}${dialectInfo.檔級}${dialectInfo.檔腔}`;
  return applyAudioProxy(`https://elearning.hakka.gov.tw/hakka/files/cert/vocabulary/${mediaYr}/${句目錄}-${no_0}-${mediaNo}s.mp3`);
}

function updatePopupPosition(popupEl, selectionRect) {
  if (!popupEl || !selectionRect) return;
  const initialDisplay = popupEl.style.display;
  popupEl.style.visibility = 'hidden';
  if (initialDisplay !== 'block') {
    popupEl.style.display = 'block';
  }
  const popupWidth = popupEl.offsetWidth;
  const popupHeight = popupEl.offsetHeight;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const scrollY = window.scrollY;
  const scrollX = window.scrollX;
  let popupTop = scrollY + selectionRect.bottom + 5;
  let popupLeft = scrollX + selectionRect.left;
  if (popupLeft + popupWidth > scrollX + viewportWidth - 10) {
    popupLeft = scrollX + viewportWidth - popupWidth - 10;
  }
  if (popupLeft < scrollX + 10) {
    popupLeft = scrollX + 10;
  }
  if (popupTop + popupHeight > scrollY + viewportHeight - 10) {
    let topAbove = scrollY + selectionRect.top - popupHeight - 5;
    if (topAbove > scrollY + 10) {
      popupTop = topAbove;
    }
  }
  if (popupTop < scrollY + 10) {
    popupTop = scrollY + 10;
  }
  popupEl.style.left = `${popupLeft}px`;
  popupEl.style.top = `${popupTop}px`;
  popupEl.style.visibility = 'visible';
}

/**
 * 統一「腔別字串 → 變調引擎腔碼」，避免各呼叫點各寫一份 if/else 而悄悄漂移
 * （曾因此漏接：海陸被寫死 'da'、遊戲忘記饒平）。
 * 接受三種輸入：完整腔名／來源字串（'大埔'、'海陸基'、'四縣教典'，用 includes 比對）、
 * 單一腔字（'大'/'海'/'四'/'南'/'平'/'安'）、遊戲資料變數前綴（含 '饒'）。
 * 註：'南四縣…' 因含子字串 '四縣' 亦歸 si。
 * @param {string} dialect
 * @returns {'da'|'ha'|'si'|'zh'|'rh'|null}
 */
function getDialectCode(dialect) {
  if (!dialect) return null;
  const s = String(dialect);
  if (s.includes('大埔') || s === '大') return 'da';
  if (s.includes('海陸') || s === '海') return 'ha';
  if (s.includes('四縣') || s === '四' || s === '南') return 'si';
  if (s.includes('詔安') || s === '安') return 'zh';
  if (s.includes('饒平') || s === '平' || s === '饒') return 'rh';
  return null;
}

/**
 * 判斷該腔調是否需要進行區域變體解析（僅四縣與饒平認證詞彙需要）
 * @param {string} dialect
 * @returns {'四縣'|'饒平'|null}
 */
function getVariantDialectType(dialect) {
  if (!dialect) return null;
  const s = String(dialect);
  if (s.includes('四縣') || s.includes('四') || s.includes('南')) return '四縣';
  if (s.includes('饒平') || s.includes('平') || s.includes('饒')) return '饒平';
  return null;
}

/**
 * 建立單一變體區塊元素（包含地區標籤與 ruby/phonetic）
 * 視覺平等設計：各變體（主音與各副音）字型大小、粗細、透明度完全一致。
 * 
 * @param {object} entry - 變體資料物件 { label, title, word, phonetic, phoneticOnly }
 * @param {string} dialectName - 腔調名稱
 * @param {boolean} isGipData - 是否為教典資料
 * @param {boolean} isMain - 是否為主音
 * @param {object} [highlightOptions] - 搜尋高亮選項
 * @returns {HTMLElement}
 */
function createVariantBlock(entry, dialectName, isGipData, isMain, highlightOptions, fallbackWord) {
  const block = document.createElement('div');
  block.className = isMain ? 'variant variant-main' : 'variant variant-sub';

  // 1. 地區標籤 badge
  if (entry.label) {
    const badge = document.createElement('span');
    badge.className = `variant-label variant-label-${entry.label}`;
    if (entry.derived && (entry.label === '南' || entry.label === '美')) {
      badge.textContent = '擬' + entry.label;
      badge.className += ' variant-derived';
      badge.title = '認證無標這隻音，客源翠程式推導（見 data/sub-dialects-fill/README.md）';
    } else {
      badge.textContent = entry.label;
      if (entry.title) badge.title = entry.title;
    }
    block.appendChild(badge);
  }

  // 2. 標音處理（格式化 + sandhi 變調）
  let phoneticText = formatPhoneticForDisplay(entry.phonetic, isGipData, dialectName);
  const dialectCode = getDialectCode(dialectName);
  // 根據官方資料，饒平變調規則僅針對新竹腔說明；變體（卓蘭、桃園、卓桃）不套用 sandhi
  const shouldApplySandhi = dialectCode && (dialectCode !== 'rh' || isMain);
  // Firefox 系：認證詞彙標音有斜線，漢字（phoneticOnly 係隱藏 base）留一份，各讀音用 <rtc> 多層展開
  const multiWord = entry.phoneticOnly ? fallbackWord : entry.word;
  const multiReadings = !isFirefox()
    ? null
    : expandReadingsForDisplay(multiWord, phoneticText, isGipData);
  if (!multiReadings && shouldApplySandhi) {
    phoneticText = getSandhiHtml(phoneticText, dialectCode);
  }
  const sandhiCodeForSplit = shouldApplySandhi ? dialectCode : '';

  // 3. 內容渲染
  if (entry.phoneticOnly) {
    // 模式 1：採用 ruby + hidden base 結構
    // 讓變體標音原生以 rt 渲染，大小、字型、粗細與寬窄螢幕縮放永遠與主音 rt 100% 同步，且音節水平精準對齊
    const ruby = document.createElement('ruby');
    ruby.className = 'variant-ruby-phonetic-only';
    if (sandhiCodeForSplit) setSandhiCodeData(ruby, sandhiCodeForSplit);
    const hiddenBase = document.createElement('span');
    hiddenBase.className = 'variant-hidden-base';
    hiddenBase.textContent = fallbackWord || '';
    ruby.appendChild(hiddenBase);
    if (multiReadings) {
      appendMultiReadingLayers(ruby, multiReadings, shouldApplySandhi ? dialectCode : null);
    } else {
      const rt = document.createElement('rt');
      rt.innerHTML = renderPhoneticNoteLabels(phoneticText);
      ruby.appendChild(rt);
    }
    block.appendChild(ruby);
  } else {
    // 完整 ruby 渲染（漢字 + rt 標音）
    const ruby = document.createElement('ruby');
    if (sandhiCodeForSplit) setSandhiCodeData(ruby, sandhiCodeForSplit);
    if (highlightOptions && highlightOptions.highlightWord && highlightOptions.highlightRegex) {
      ruby.innerHTML = entry.word.replace(highlightOptions.highlightRegex, '<mark>$1</mark>');
    } else {
      ruby.textContent = entry.word;
    }
    if (multiReadings) {
      appendMultiReadingLayers(ruby, multiReadings, shouldApplySandhi ? dialectCode : null);
    } else {
      const rt = document.createElement('rt');
      rt.innerHTML = renderPhoneticNoteLabels(phoneticText);
      ruby.appendChild(rt);
    }
    block.appendChild(ruby);
  }

  return block;
}

/**
 * 建立詞彙變體容器元素（.vocab-variants）（P1-0 共用地基）。
 * 若詞條含有變體且非教典資料，則回傳包含主音與所有變體的 DOM element；
 * 若無變體或為教典資料，回傳 null。
 * 
 * @param {object} line - 詞條資料物件
 * @param {object|string} [dialectInfo] - 腔調資訊物件或腔名（例如 '四縣' 或 { 腔: '四縣' }）
 * @param {boolean} [isGipData] - 是否為教典資料
 * @param {object} [highlightOptions] - 搜尋反白選項 { highlightWord: boolean, highlightRegex: RegExp }
 * @returns {HTMLElement|null}
 */
/**
 * 次方言補音（data/sub-dialects-fill/）：認證、教典無標个次方言音，資料端推導。
 * 網站淨讀精簡版 *.web.json：
 * - 南四縣.web.json：{ '四基|1-3': [標音, 推導層] }，淨收摎北四縣無共樣个；一開始就抓
 * - 美濃.web.json：{ '四基|1-3': 標音, '教典|詞目': 標音 }，淨收詞彙性差異（用著字級對照个，例：冷 láng→nāng）；
 *   約 11 KB，設定「美濃腔」開了正抓（預設關）
 */
window.SUB_DIALECT_FILL = window.SUB_DIALECT_FILL || { 南: null, 美: null };
const SUB_DIALECT_FILL_FILES = { 南: '南四縣', 美: '美濃' };
const SUB_DIALECT_FILL_LOADING = {};
const MEINUNG_FILL_STORAGE_KEY = 'showMeinungFill';

/**
 * 網址 ?mn=1 个「本次瀏覽」覆蓋：只讀一擺、毋寫 localStorage，
 * 避免分享連結改著收件人（會經雲端同步）个偏好。使用者自家撥開關，或雲端拉下新值，就解除覆蓋。
 */
let meinungSessionOverride = null;
try {
  if (new URLSearchParams(window.location.search).get('mn') === '1') meinungSessionOverride = true;
} catch (e) {
  // 無 location（測試環境）就當無覆蓋
}

/** 設定「美濃腔」有開無（預設關）。開等：四縣／南四縣个 24 調註 ruby 33，加詞彙性差異个美濃音一列。 */
function isMeinungFillEnabled() {
  if (meinungSessionOverride !== null) return meinungSessionOverride;
  try {
    return localStorage.getItem(MEINUNG_FILL_STORAGE_KEY) === 'true';
  } catch (e) {
    return false;
  }
}

/**
 * 美濃腔開等時，四縣／南四縣个顯示名前背加「美濃」（摘要、頁面標題用）。
 * @param {string} dialectName - 腔名（四縣、南四縣…）
 * @param {string} baseName - 原本愛顯示个名（腔名，抑係 fullLvlName）
 */
function getMeinungDisplayName(dialectName, baseName) {
  return isMeinungFillEnabled() && (dialectName === '四縣' || dialectName === '南四縣')
    ? '美濃' + baseName
    : baseName;
}

/**
 * 抓一份次方言補音精簡版；載入好發 subdialectfill:ready 事件。重複呼叫淨抓一擺。
 * @param {string} label - 南、美
 * @returns {Promise<void>}
 */
function loadSubDialectFill(label) {
  if (window.SUB_DIALECT_FILL[label]) return Promise.resolve();
  if (SUB_DIALECT_FILL_LOADING[label]) return SUB_DIALECT_FILL_LOADING[label];
  const file = SUB_DIALECT_FILL_FILES[label];
  SUB_DIALECT_FILL_LOADING[label] = fetch(`data/sub-dialects-fill/${file}.web.json`, { cache: 'no-cache' })
    .then((res) => (res.ok ? res.json() : null))
    .then((data) => {
      if (!data) return;
      window.SUB_DIALECT_FILL[label] = data;
      console.log(`次方言補音載入完成：${file} ${Object.keys(data).length} 條`);
      document.dispatchEvent(new Event('subdialectfill:ready'));
    })
    .catch((err) => console.warn(`次方言補音（${file}）載入失敗（不影響基本功能）:`, err))
    .finally(() => {
      delete SUB_DIALECT_FILL_LOADING[label];
    });
  return SUB_DIALECT_FILL_LOADING[label];
}

// 一開始就抓（比 IndexedDB 讀資料較早好）
loadSubDialectFill('南');
if (isMeinungFillEnabled()) loadSubDialectFill('美');

const CERT_LEVEL_SHORT = { 基礎級: '基', 初級: '初', 中級: '中', 中高級: '中高', 高級: '高' };

/**
 * 詞條在附表个鍵。認證：「四基|1-3」（sourceName 有時係「四基」，有時係「四縣基礎級」，兩種都接）；
 * 教典（淨美濃有）：「教典|詞目」，教典四縣、南四縣共用。
 * @param {object} line
 * @param {string} [label='南']
 * @returns {string|null}
 */
function getSubDialectFillKey(line, label = '南') {
  if (!line) return null;
  let src = String(line.sourceName || line.dataVarName || '');
  if (src === '教典四' || src === '教典南') {
    return label === '美' && line['客家語'] ? `教典|${line['客家語'].trim()}` : null;
  }
  if (!line.編號) return null;
  const full = src.match(/^四縣(基礎級|初級|中高級|中級|高級)$/);
  if (full) src = '四' + CERT_LEVEL_SHORT[full[1]];
  if (!/^四(基|初|中|中高|高)$/.test(src)) return null;
  return `${src}|${line.編號}`;
}

/**
 * 這條詞个推導次方言音；無就回傳 null。
 * @param {object} line
 * @param {string} [label='南'] - 變體標籤：南、美
 * @returns {{phonetic: string, method: string}|null}
 */
function getSubDialectFill(line, label = '南') {
  if (label === '美' && !isMeinungFillEnabled()) return null;
  const map = window.SUB_DIALECT_FILL && window.SUB_DIALECT_FILL[label];
  if (!map) return null;
  const key = getSubDialectFillKey(line, label);
  const hit = key && map[key];
  if (!hit) return null;
  // 南四縣：[標音, 推導層]；美濃：標音（全部係系統規則）
  return Array.isArray(hit) ? { phonetic: hit[0], method: hit[1] } : { phonetic: hit, method: '系統規則' };
}

/**
 * 教典詞條个變體區塊：教典本身無【】變體，淨在設定「美濃腔」開等時，加一列美濃推導音（詞彙性差異个）。
 * @returns {HTMLElement|null}
 */
function buildGipFillVariantsElement(line, dialectName, highlightOptions) {
  const fill = getSubDialectFill(line, '美');
  if (!fill) return null;
  const src = String(line.sourceName || line.dataVarName || '');
  const word = line['客家語'] || '';
  const container = document.createElement('div');
  container.className = 'vocab-variants';
  container.appendChild(
    createVariantBlock(
      { label: src === '教典南' ? '南' : '北', title: src === '教典南' ? '南四縣' : '北四縣',
        word, phonetic: line['客語標音_顯示'] || '', phoneticOnly: false },
      dialectName, /* isGipData */ true, /* isMain */ true, highlightOptions, word,
    ),
  );
  container.appendChild(
    createVariantBlock(
      { label: '美', title: '美濃（程式推導，教典無標）', word, phonetic: fill.phonetic,
        phoneticOnly: true, derived: true },
      dialectName, false, false, highlightOptions, word,
    ),
  );
  return container;
}

function buildVariantsElement(line, dialectInfo, isGipData, highlightOptions) {
  if (!line || typeof line !== 'object') return null;

  const isGip = typeof isGipData === 'boolean'
    ? isGipData
    : (line.sourceType === 'gip' || line.source === 'gip' || (typeof line.dataVarName === 'string' && line.dataVarName.startsWith('教典')));
  const dialectName = typeof dialectInfo === 'string' ? dialectInfo : (dialectInfo && dialectInfo.腔);
  if (isGip) return buildGipFillVariantsElement(line, dialectName, highlightOptions);


  // 取得變體解析資訊
  let v = null;
  if (typeof getLineVariants === 'function') {
    v = getLineVariants(line, dialectName);
  } else if (typeof parseVariants === 'function') {
    const rawWord = line['客家語'] || line.word || '';
    const rawPhonetic = line['客語標音_顯示'] || line.phonetic || line['標音'] || '';
    const dialectType = typeof getVariantDialectType === 'function' ? getVariantDialectType(dialectName) : null;
    v = parseVariants(rawWord, rawPhonetic, dialectType);
  }

  // 次方言補音：認證無標个南四縣、美濃音，加推導个
  const SUB_DIALECT_TITLES = { 南: '南四縣', 美: '美濃' };
  ['南', '美'].forEach((label) => {
    const fill = getSubDialectFill(line, label);
    if (fill && !(v && v.variants && v.variants.some((x) => x.label === label))) {
      if (!v || !v.hasVariants) {
        v = {
          hasVariants: true,
          dialectType: '四縣',
          main: {
            label: '北',
            title: '北四縣',
            word: line['客家語'] || '',
            phonetic: line['客語標音_顯示'] || '',
            phoneticOnly: false,
          },
          variants: [],
        };
      }
      v.variants.push({
        label,
        title: `${SUB_DIALECT_TITLES[label]}（程式推導，認證無標）`,
        word: v.main.word,
        phonetic: fill.phonetic,
        phoneticOnly: true,
        derived: true,
      });
    }
  });

  if (!v || !v.hasVariants) {
    return null;
  }

  // 決定傳入 createVariantBlock 的 dialectName
  let finalDialectName = dialectName;
  if (!finalDialectName) {
    finalDialectName = v.dialectType === '四縣' ? '四縣' : (v.dialectType === '饒平' ? '饒平' : '');
  }

  const container = document.createElement('div');
  container.className = 'vocab-variants';

  // 主音
  container.appendChild(
    createVariantBlock(v.main, finalDialectName, false, /* isMain */ true, highlightOptions, v.main.word)
  );

  // 各變體
  for (const variant of v.variants) {
    container.appendChild(
      createVariantBlock(variant, finalDialectName, false, /* isMain */ false, highlightOptions, v.main.word)
    );
  }

  return container;
}

/**
 * 精簡版變體顯示：逐行「badge + 文字」，不用 ruby。無變體回傳 null（呼叫端走原路）。
 * @param {string} rawWord 原始客家語（可含【】；part='phonetic' 時可傳 ''）
 * @param {string} rawPhonetic 原始標音（可含【】；part='word' 時可傳 ''）
 * @param {string} dialectName 腔名或 dataVarName（內部用 getVariantDialectType 判斷）
 * @param {{ part?: 'word'|'phonetic'|'both', sandhi?: boolean, splitOr?: boolean }} [opts]
 * @returns {string|null}
 */
function buildVariantsCompactHTML(rawWord, rawPhonetic, dialectName, opts) {
  opts = opts || {};
  const part = opts.part || 'both';

  const dialectType = typeof getVariantDialectType === 'function' ? getVariantDialectType(dialectName) : null;
  if (!dialectType) return null;

  if (typeof parseVariants !== 'function') return null;
  const parsed = parseVariants(rawWord || '', rawPhonetic || '', dialectType);
  if (!parsed || !parsed.hasVariants) return null;

  const lines = [];

  if (part === 'word') {
    // 檢查字詞是否有變體：若所有變體皆與主詞相同（純標音變體），回傳 null 走原路
    const hasDifferentWord = parsed.variants.some(v => v.word && v.word !== parsed.main.word);
    if (!hasDifferentWord) {
      return null;
    }

    const candidateLines = [
      { label: parsed.main.label, text: parsed.main.word },
      ...parsed.variants.map(v => ({ label: v.label, text: v.word || parsed.main.word }))
    ];

    if (opts.baseWord) {
      const hasDiffWithBase = candidateLines.some(line => line.text !== opts.baseWord);
      if (!hasDiffWithBase) {
        return null;
      }
      for (const line of candidateLines) {
        lines.push({
          label: line.label,
          text: line.text === opts.baseWord ? '～' : line.text
        });
      }
    } else {
      lines.push(...candidateLines);
    }
  } else if (part === 'phonetic') {
    const processPhonetic = (p, label) => {
      let ph = p || '';
      if (opts.splitOr) {
        ph = ph.split('或')[0].trim();
      }
      ph = typeof formatPhoneticForDisplay === 'function' ? formatPhoneticForDisplay(ph, false, dialectType) : ph;

      let shouldSandhi = !!opts.sandhi;
      if (dialectType === '饒平' && label !== '竹') {
        shouldSandhi = false;
      }
      if (shouldSandhi && typeof window !== 'undefined' && typeof window.getSandhiPronunciation === 'function') {
        const sandhiRes = window.getSandhiPronunciation(ph, dialectType);
        if (sandhiRes && sandhiRes.sandhi) ph = sandhiRes.sandhi;
      }
      return ph;
    };

    lines.push({
      label: parsed.main.label,
      text: processPhonetic(parsed.main.phonetic, parsed.main.label)
    });

    for (const v of parsed.variants) {
      lines.push({
        label: v.label,
        text: processPhonetic(v.phonetic, v.label)
      });
    }
  } else {
    const processPhonetic = (p, label) => {
      let ph = p || '';
      if (opts.splitOr) ph = ph.split('或')[0].trim();
      ph = typeof formatPhoneticForDisplay === 'function' ? formatPhoneticForDisplay(ph, false, dialectType) : ph;
      let shouldSandhi = !!opts.sandhi;
      if (dialectType === '饒平' && label !== '竹') shouldSandhi = false;
      if (shouldSandhi && typeof window !== 'undefined' && typeof window.getSandhiPronunciation === 'function') {
        const sandhiRes = window.getSandhiPronunciation(ph, dialectType);
        if (sandhiRes && sandhiRes.sandhi) ph = sandhiRes.sandhi;
      }
      return ph;
    };

    lines.push({
      label: parsed.main.label,
      word: parsed.main.word,
      phonetic: processPhonetic(parsed.main.phonetic, parsed.main.label),
      text: `${parsed.main.word} ${processPhonetic(parsed.main.phonetic, parsed.main.label)}`
    });

    for (const v of parsed.variants) {
      lines.push({
        label: v.label,
        word: v.word || parsed.main.word,
        phonetic: processPhonetic(v.phonetic, v.label),
        text: `${v.word || parsed.main.word} ${processPhonetic(v.phonetic, v.label)}`
      });
    }
  }

  if (lines.length === 0) return null;

  const linesHTML = lines.map(line => {
    let content = '';
    if (part === 'word') {
      content = `<span class="variant-compact-text variant-compact-word">${line.text}</span>`;
    } else if (part === 'phonetic') {
      content = `<span class="variant-compact-text variant-compact-phonetic">${line.text}</span>`;
    } else {
      content = `<span class="variant-compact-text"><span class="variant-compact-word">${line.word || ''}</span> <span class="variant-compact-phonetic">${line.phonetic || ''}</span></span>`;
    }
    return `<span class="variant-compact-line"><span class="variant-label variant-label-${line.label}">${line.label}</span>${content}</span>`;
  }).join('');

  return `<span class="variant-compact variant-compact-part-${part}">${linesHTML}</span>`;
}

/**
 * 取得詞條音檔之提示文字
 * cert 音檔在四縣先讀北再讀南；饒平竹卓桃皆讀，因此提示所有方言讀音
 */
function getVariantAudioTitle(dialectType) {
  const type = typeof getVariantDialectType === 'function' ? getVariantDialectType(dialectType) : dialectType;
  if (type === '四縣') {
    return '播放發音（含北四縣、南四縣）';
  } else if (type === '饒平') {
    return '播放發音（含新竹、卓蘭、桃園）';
  }
  return '播放發音';
}

if (typeof window !== 'undefined') {
  window.buildVariantsElement = buildVariantsElement;
  window.buildVariantsCompactHTML = buildVariantsCompactHTML;
  window.getVariantAudioTitle = getVariantAudioTitle;
  window.getSandhiPronunciation = getSandhiPronunciation;
  window.getRomanizerModeInfo = getRomanizerModeInfo;
  window.resolveReadingForMode = resolveReadingForMode;
  window.splitRubyByBaseBreakpoints = splitRubyByBaseBreakpoints;
  window.adjustRubyFontSize = adjustRubyFontSize;
  window.adjustAllRubyFontSizes = adjustAllRubyFontSizes;
}

/**
 * 渲染詞彙儲存格（含子方言區域變體支援）。
 * 若詞條含有【】變體標記且為四縣或饒平認證資料，則渲染為多列平等的變體區塊；
 * 否則維持原有的單一 ruby 渲染。
 * 
 * @param {HTMLElement} td - 目標 td 元素
 * @param {object} line - 詞條資料物件
 * @param {object|string} dialectInfo - 腔調資訊物件或腔調字串（例如 { 腔: '四縣' } 或 '四縣'）
 * @param {boolean} isGipData - 是否為教典資料
 * @param {object} [highlightOptions] - 搜尋反白選項 { highlightWord: boolean, highlightRegex: RegExp }
 */
function renderVocabWithVariants(td, line, dialectInfo, isGipData, highlightOptions) {
  const dialectName = typeof dialectInfo === 'string' ? dialectInfo : (dialectInfo && dialectInfo.腔);
  const isGip = typeof isGipData === 'boolean' 
    ? isGipData 
    : (line && (line.sourceType === 'gip' || line.source === 'gip' || (typeof line.dataVarName === 'string' && line.dataVarName.startsWith('教典'))));

  // 嘗試建置變體容器
  if (typeof buildVariantsElement === 'function') {
    const container = buildVariantsElement(line, dialectName, isGip, highlightOptions);
    if (container) {
      td.appendChild(container);
      return;
    }
  }

  // 原始渲染路徑（無變體、非四饒或教典）
  const rawWord = (line && line['客家語']) || '';
  const rawPhonetic = (line && line['客語標音_顯示']) || '';
  const ruby = document.createElement('ruby');
  if (highlightOptions && highlightOptions.highlightWord && highlightOptions.highlightRegex) {
    ruby.innerHTML = rawWord.replace(highlightOptions.highlightRegex, '<mark>$1</mark>');
  } else {
    ruby.textContent = rawWord;
  }
  const rt = document.createElement('rt');
  let phoneticText = formatPhoneticForDisplay(rawPhonetic, isGip, dialectName);
  const dialectCode = getDialectCode(dialectName);
  if (dialectCode) setSandhiCodeData(ruby, dialectCode); // 斷行後重新展開標音要用
  // Firefox 系：認證詞彙標音有斜線，漢字留一份，各讀音用 <rtc> 多層 <rt> 完整展開（rt 在上、rtc 往下排）
  if (isFirefox()) {
    const readings = expandReadingsForDisplay(rawWord, phoneticText, isGip);
    if (readings) {
      appendMultiReadingLayers(ruby, readings, dialectCode);
      td.appendChild(ruby);
      return;
    }
  }
  if (dialectCode) {
    phoneticText = getSandhiHtml(phoneticText, dialectCode);
  }
  rt.innerHTML = renderPhoneticNoteLabels(phoneticText);
  ruby.appendChild(rt);
  td.appendChild(ruby);
}

/**
 * 目前是否處於「四縣 PFS 顯示」：此時進到變調函式个標音已經係 PFS，
 * 調符摎音節間个連字號都摎 HagPinPlus 無共樣，愛改用 PFS 个方式判斷調類摎切音節。
 * @param {string} dialectCode - getDialectCode() 个結果
 * @returns {boolean}
 */
function isPfsSandhiMode(dialectCode) {
  if (dialectCode !== 'si') return false;
  const converter = typeof pfsConverter !== 'undefined'
    ? pfsConverter
    : (typeof window !== 'undefined' && window.pfsConverter);
  return !!(converter && converter.isPfsDisplayActive('四縣'));
}

function classifyTone(syllable, dialectCode) {
  if (isPfsSandhiMode(dialectCode)) {
    const converter = typeof pfsConverter !== 'undefined' ? pfsConverter : window.pfsConverter;
    return converter.classifyPfsTone(syllable);
  }
  // 順帶檢查 vowel_map 存在：本函式已改走 NFD 拆調號、不再直接用 vowel_map，
  // 但它與 dialect_reverse_map 同在 reverse_tone_mapping.json，故拿它當「反查表資料已載入」的存在性檢查。
  const rtm = (typeof window !== 'undefined' && window.reverseToneMappingData)
    ? window.reverseToneMappingData
    : (typeof global !== 'undefined' && global.reverseToneMappingData ? global.reverseToneMappingData : null);
  if (!rtm || !rtm.dialect_reverse_map || !rtm.vowel_map) {
    return null;
  }
  // GIP（教育部客拼）个調號係貼在音節字母後面个符號（bodˋ），先拆出來，後面个入聲判斷摎調號判斷才正確。
  // ^、+ 係教育部原檔用个 ASCII 寫法；ˆ（U+02C6）、˖（U+02D6）係客委會表格个修飾字母寫法；相容 ASCII 反引號 `。
  let gipSymbol = null;
  const gipMatch = syllable.match(/^(.+?)([\u02CA\u02C7\u02CB\u02C6\u02D6^+`])$/);
  if (gipMatch) {
    syllable = gipMatch[1];
    gipSymbol = gipMatch[2];
  }
  // -b/-d 或 -p/-t 結尾是入聲；-g 或 -k 結尾但前面是 n（即 -ng）是鼻音韻尾，不是入聲
  const hasStop = /[bdpt]$/i.test(syllable) || (/[gk]$/i.test(syllable) && !syllable.toLowerCase().endsWith('ng'));
  // 捨棄逐字元 vowel_map 比對，改用 NFD 拆解提取調號
  // 支援預先組合字元（如 á）以及獨立注音符號（如 ˊ）
  // 註：下面 .replace 非全域、只換第一個調號——呼叫端一律傳「單一音節」，每音節至多一個調號故安全；
  //     若日後改成傳多音節字串，須改成 /g 全域替換。
  let nfdSyllable = syllable.normalize('NFD')
    .replace('ˊ', '\u0301')
    .replace('ˋ', '\u0300')
    .replace('`', '\u0300')
    .replace('ˇ', '\u030C')
    .replace('ˆ', '\u0302')
    .replace(/¯|⁺|\+/, '\u0304');

  // Hakka Pinyin 調號：\u0301 (ˊ), \u0300 (ˋ), \u030C (ˇ), \u0302 (ˆ), \u0304 (¯)
  const toneMatch = nfdSyllable.match(/[\u0301\u0300\u030C\u0302\u0304]/);
  
  let aForm = 'a';
  if (gipSymbol) {
    const gipMarks = {
      '\u02CA': '\u0301',
      '\u02C7': '\u030C',
      '\u02CB': '\u0300',
      '`': '\u0300',
      '\u02C6': '\u0302',
      '^': '\u0302',
      '\u02D6': '\u0304',
      '+': '\u0304',
    };
    aForm = ('a' + gipMarks[gipSymbol]).normalize('NFC');
  } else if (toneMatch) {
    aForm = ('a' + toneMatch[0]).normalize('NFC');
  }

  let key = aForm + (hasStop ? 'd' : '');
  const map = rtm.dialect_reverse_map[dialectCode];
  if (!map) return null;
  return map[key] || null;
}

function getSandhiHtml(htmlContent, dialectCode) {
  // 資料陷阱防護：把 GIP 資料裡个漢字標記（又讀、俗音、小稱變調讀…）
  // 包成【】，讓 tokenizer 視為阻斷邊界，sandhi 毋會跨越這兜標記。
  const PHONETIC_MARKERS = /(?<!【)(?:又(?:俗音|讀|音)|俗音|小稱變調讀(?:本調為)?|特殊音|合音讀?|後字變調讀?|本調為|詞目刪除)(?!】)/g;
  htmlContent = htmlContent.replace(PHONETIC_MARKERS, '【$&】');

  // 阻斷標點：括號、頓號、逗號、分號、句號等皆為詞項邊界或語音停頓，不可跨越連讀變調。
  // 僅空白（\s）為音節間隔，可跳過以比對前後音節。
  const BLOCKING_PUNCTUATION = '()（）【】、，,；;。';
  // PFS 顯示時，詞內音節係用連字號 - 相連，也愛當做音節間隔
  const SKIPPABLE_PUNCTUATION = isPfsSandhiMode(dialectCode) ? '\\s\\-' : '\\s';
  const ALL_PUNCTUATION_CHARS = SKIPPABLE_PUNCTUATION + BLOCKING_PUNCTUATION;

  const TOKENIZER_REGEX = new RegExp(
    `[^<>` +
      ALL_PUNCTUATION_CHARS +
      `]+|[${SKIPPABLE_PUNCTUATION}]+|[${BLOCKING_PUNCTUATION}]+`,
    'g',
  );
  const SKIPPABLE_REGEX = new RegExp(`^[${SKIPPABLE_PUNCTUATION}]+$`);
  const BLOCKING_REGEX = new RegExp(`^[${BLOCKING_PUNCTUATION}]+$`);

  const sandhiRubyRegex =
    /<ruby class="sandhi-t\d+"[^>]*>.*?<\/ruby>/g;
  let preliminaryTokens = [];
  let lastIndex = 0;

  htmlContent.replace(sandhiRubyRegex, (match, offset) => {
    if (offset > lastIndex) {
      preliminaryTokens.push(htmlContent.substring(lastIndex, offset));
    }
    preliminaryTokens.push(match);
    lastIndex = offset + match.length;
    return match;
  });
  if (lastIndex < htmlContent.length) {
    preliminaryTokens.push(htmlContent.substring(lastIndex));
  }

  const tokens = preliminaryTokens
    .flatMap((token) => {
      if (token.startsWith('<ruby class="sandhi-')) {
        return [token];
      }
      return token.match(TOKENIZER_REGEX) || [];
    })
    .filter((t) => t && t.length > 0);

  let modifiedTokens = [];
  let hasActualModification = false;

  // 美濃模式（設定「美濃腔」開等，四縣／南四縣）：美濃个 24 調攏講 33，
  // 所以四縣唯一一條變調規則（24 觸發）無機會；24 調个音節改註 ruby 33，毋做變調。
  const meinungMode = dialectCode === 'si' && isMeinungFillEnabled();

  const ZH_POST_SANDHI = {
    'ngài|ngìn': '33',
    'hèn|ngìn': '33',
    'gùi|ngìn': '33',
    'ěen|ngìn': '33',
    'hôo|mò': '11',
    'rhiǔ|mò': '11',
    'ngìb|lòi': '11',
    'loo|lòi': '11',
    'lòo|lòi': '11',
  };

  const normSyl = (s) => String(s || '').trim().toLowerCase();

  // 回傳字串為目標調值；'' 表示明確不變調；null 表示繼續套用一般規則
  const resolveSpecialSandhi = (prev, curr, next, next2, frontTone) => {
    const prevN = normSyl(prev);
    const currN = normSyl(curr);
    const nextN = normSyl(next);
    const next2N = normSyl(next2);

    if (dialectCode === 'zh') {
      if (prevN && ZH_POST_SANDHI[`${prevN}|${currN}`]) {
        return ZH_POST_SANDHI[`${prevN}|${currN}`];
      }
      if (nextN && ZH_POST_SANDHI[`${currN}|${nextN}`]) {
        return '';
      }
      // 詔安 AA 疊詞（入聲除外）前字變 55；AAA 首字亦同、中字不套用
      if (nextN && currN === nextN && prevN !== currN && frontTone && !['24', '24v', '43'].includes(frontTone)) {
        return frontTone === '55' ? '' : '55';
      }
    } else if (dialectCode === 'da') {
      // 大埔 AAA 三疊詞：首字 33/113/31/54 → 35；中字 33/31/54 → 113（113 續走一般 113+113→33）
      if (prevN !== currN && nextN && currN === nextN && nextN === next2N) {
        if (['33', '113', '31', '54'].includes(frontTone)) return '35';
      } else if (prevN === currN && nextN && currN === nextN && nextN !== next2N) {
        if (['33', '31', '54'].includes(frontTone)) return '113';
      }
    }
    return null;
  };

  const applySandhiRule = (variant, next, prev = '', next2 = '') => {
    let newTone = null;

    if (meinungMode) {
      newTone = classifyTone(variant, dialectCode) === '24' ? '33' : null;
    } else if (window.sandhiRulesData && window.sandhiRulesData[dialectCode]) {
      const frontTone = classifyTone(variant, dialectCode);
      const special = resolveSpecialSandhi(prev, variant, next, next2, frontTone);
      if (special !== null) {
        newTone = special || null;
      } else if (next) {
        const rule = window.sandhiRulesData[dialectCode][frontTone];
        if (rule) {
          if (rule.always) {
            newTone = rule.always;
          } else if (rule.when) {
            const nextTone = classifyTone(next, dialectCode);
            newTone = rule.when[nextTone] || rule.else || null;
          } else {
            newTone = rule.else || null;
          }
        }
      }
    }

    if (newTone) {
      let rubyClass = `sandhi-t${newTone}`;
      let rubyElement = document.createElement('ruby');
      rubyElement.className = rubyClass;
      rubyElement.textContent = variant;
      let rtInnerElement = document.createElement('rt');
      rtInnerElement.textContent = newTone;
      rubyElement.appendChild(rtInnerElement);
      return rubyElement.outerHTML;
    }
    return variant;
  };

  let inBracket = false;
  let prevWordToken = '';
  for (let i = 0; i < tokens.length; i++) {
    let currentToken = tokens[i];

    if (currentToken.startsWith('<ruby class="sandhi-')) {
      prevWordToken = '';
      modifiedTokens.push(currentToken);
      continue;
    }

    if (BLOCKING_REGEX.test(currentToken)) {
      if (currentToken.includes('【')) {
        inBracket = true;
      } else if (currentToken.includes('】')) {
        inBracket = false;
      }
      prevWordToken = '';
      modifiedTokens.push(currentToken);
      continue;
    }

    if (SKIPPABLE_REGEX.test(currentToken)) {
      modifiedTokens.push(currentToken);
      continue;
    }

    // 僅饒平（rh）跳過【】內變調：【】裡是卓蘭／桃園異腔音，聲調系統與新竹不同，
    // 官方也沒給那兩地的變調規則，套新竹規則會出錯，故整段保留本調。
    // 其他腔的【】（）內部仍照常連讀變調（20260717 裁示），不要一起擋。
    if (inBracket && dialectCode === 'rh') {
      prevWordToken = '';
      modifiedTokens.push(currentToken);
      continue;
    }

    let nextWordToken = '';
    let next2WordToken = '';
    for (let j = i + 1; j < tokens.length; j++) {
      if (
        tokens[j].startsWith('<ruby class="sandhi-') ||
        SKIPPABLE_REGEX.test(tokens[j])
      ) {
        continue;
      }
      if (BLOCKING_REGEX.test(tokens[j])) {
        break;
      }
      if (!nextWordToken) {
        nextWordToken = tokens[j];
      } else {
        next2WordToken = tokens[j];
        break;
      }
    }

    const canCheckZhPost = dialectCode === 'zh' && Boolean(prevWordToken);
    // 美濃模式毋使看後一隻音節（單音節、詞尾个 24 調乜愛註 ruby 33）；詔安後字變調亦可能落於詞尾
    if (currentToken.length === 0 || (!meinungMode && !nextWordToken && !canCheckZhPost)) {
      prevWordToken = currentToken;
      modifiedTokens.push(currentToken);
      continue;
    }

    let finalToken;
    if (currentToken.includes('/')) {
      const variants = currentToken.split('/');
      const processedVariants = variants.map((variant) =>
        applySandhiRule(variant, nextWordToken, prevWordToken, next2WordToken),
      );
      finalToken = processedVariants.join('/');
    } else {
      finalToken = applySandhiRule(currentToken, nextWordToken, prevWordToken, next2WordToken);
    }

    if (finalToken !== currentToken) {
      hasActualModification = true;
    }
    prevWordToken = currentToken;
    modifiedTokens.push(finalToken);
  }

  if (hasActualModification) {
    return modifiedTokens.join('');
  } else {
    return htmlContent;
  }
}

/**
 * Checks for and applies tone sandhi for a given pronunciation and dialect.
 * Currently supports Dapu and Hailu dialects.
 * @param {string} pronunciation - The original pronunciation string.
 * @param {string} dialect - The dialect name (e.g., '大埔教典', '海陸基').
 * @returns {object|null} An object with original and sandhi versions, or null if no change.
 */
function getSandhiPronunciation(pronunciation, dialect) {
  if (!dialect) return null;

  const dialectCode = getDialectCode(dialect);

  if (dialectCode) {
    const sandhiPron = getSandhiHtml(pronunciation, dialectCode);
    // Return an object only if a change was actually made.
    if (sandhiPron !== pronunciation) {
      return {
        original: pronunciation,
        sandhi: sandhiPron,
      };
    }
  }
  
  // If no sandhi applies or it's not the right dialect, return null.
  return null;
}

function applySandhiToGenerated() {
  const rtElements = document.querySelectorAll('#generated rt');
  rtElements.forEach((rt) => {
    const originalHtml = rt.innerHTML;
    // Currently hardcoded to 'da' since this function was specifically for Dapu
    const newHtml = getSandhiHtml(originalHtml, 'da');
    if (originalHtml !== newHtml) {
      rt.innerHTML = newHtml;
    }
  });
}

function showPronunciationPopup(
  selectedText,
  readings,
  anchorElementOrRect,
  callbackOnSelect,
  contextualDialect = null,
  options = {},
) {
  const popupEl = document.getElementById('selectionPopup');
  const contentEl = document.getElementById('selectionPopupContent');
  const backdropEl = document.getElementById('selectionPopupBackdrop');
  const showOtherAccentsToggle = document.getElementById(
    'showOtherAccentsToggle',
  );
  const popupTitleElement = document.getElementById('selectionPopupTitle');

  if (
    !popupEl ||
    !contentEl ||
    !backdropEl ||
    !showOtherAccentsToggle ||
    !popupTitleElement
  )
    return;

  lastAnchorElementForPopup = null;
  lastRectForPopupPositioning = null;
  let initialRect;

  if (anchorElementOrRect instanceof HTMLElement) {
    lastAnchorElementForPopup = anchorElementOrRect;
    initialRect = lastAnchorElementForPopup.getBoundingClientRect();
  } else if (anchorElementOrRect instanceof DOMRect) {
    lastRectForPopupPositioning = anchorElementOrRect;
    initialRect = anchorElementOrRect;
  } else {
    popupEl.style.left = '50%';
    popupEl.style.top = '50%';
    popupEl.style.transform = 'translate(-50%, -50%)';
  }

  popupTitleElement.textContent = `尋「${selectedText}」个讀音`;
  showOtherAccentsToggle.checked = false;

  // Show loading state immediately
  contentEl.innerHTML = '<p>當在尋讀音...</p>';
  popupEl.style.display = 'block';
  backdropEl.style.display = 'block';
  activeSelectionPopup = true;

  if (initialRect) {
    updatePopupPosition(popupEl, initialRect);
  }
  popupEl.focus();

  // Defer the actual data processing
  findPronunciationsInAllDataAsync(selectedText, (allReadings) => {
    console.log(
      'renderPronunciationList called with allReadings:',
      allReadings,
    );
    function renderPronunciationList() {
      contentEl.innerHTML = '';
      const showAllAccents = showOtherAccentsToggle.checked;
      let currentDialect =
        contextualDialect || currentActiveMainDialectName || '四縣';
      const modeInfo = typeof getRomanizerModeInfo === 'function'
        ? getRomanizerModeInfo(currentDialect)
        : { baseDialect: currentDialect, pickChain: null };
      const baseDialect = modeInfo.baseDialect;
      const pickChain = modeInfo.pickChain;

      let displayReadings = [...allReadings];

      if (!showAllAccents) {
        displayReadings = displayReadings.filter((r) =>
          isSourceMatchingDialect(r.source, baseDialect),
        );
      }

      if (options.resolveSubDialect && pickChain && typeof resolveReadingForMode === 'function') {
        displayReadings = displayReadings.flatMap((r) => {
          if (isSourceMatchingDialect(r.source, baseDialect)) {
            return resolveReadingForMode(r, pickChain, selectedText);
          }
          return [r];
        });
      }

      displayReadings.sort((a, b) => {
        if (a.isExactMatch !== b.isExactMatch) return a.isExactMatch ? -1 : 1;
        const aSyllables = countSyllables(a.pronunciation);
        const bSyllables = countSyllables(b.pronunciation);
        if (aSyllables !== bSyllables) return aSyllables - bSyllables;
        if (a.originalTerm !== b.originalTerm)
          return a.originalTerm.localeCompare(b.originalTerm);
        return a.source.localeCompare(b.source);
      });

      if (displayReadings.length > 0) {
        const accordionContainer = document.createElement('div');
        accordionContainer.className = 'accordion-container';

        const LABEL_TITLE_MAP = {
          '北': '北四縣',
          '南': '南四縣',
          '美': '美濃',
          '竹': '新竹',
          '卓': '卓蘭',
          '桃': '桃園',
          '卓桃': '卓蘭/桃園',
        };

        displayReadings.forEach((reading) => {
          const itemDiv = document.createElement('div');
          itemDiv.className = 'accordion-item';
          const headerBtn = document.createElement('button');
          headerBtn.className = 'accordion-header';

          let headerText = '';
          let audioTitle = '播放讀音';

          // 動態依當前顯示腳本（PFS / HPP）確保標音格式化
          const ensurePhoneticScript = (readingItem, fallbackPh, source) => {
            const raw = (readingItem && readingItem.rawPhonetic) || fallbackPh;
            const isGip = Boolean(
              (readingItem && readingItem.source && String(readingItem.source).includes('教典')) ||
              (source && String(source).includes('教典'))
            );
            if (typeof formatPhoneticForDisplay === 'function') {
              return formatPhoneticForDisplay(raw, isGip, source);
            }
            return raw;
          };
          const renderNote = (html) =>
            typeof renderPhoneticNoteLabels === 'function'
              ? renderPhoneticNoteLabels(html)
              : html;

          if (reading.resolvedLabel) {
            // Case 1: Romanizer 專屬讀音模式
            const labelTitle = LABEL_TITLE_MAP[reading.resolvedLabel] || reading.resolvedLabel;
            let allowSandhi = true;
            if (baseDialect === '饒平') {
              allowSandhi = (currentDialect === '饒平（新竹）');
            }
            const formattedPron = ensurePhoneticScript(reading, reading.pronunciation, reading.source || currentDialect);
            const sandhiResult = allowSandhi
              ? getSandhiPronunciation(formattedPron, reading.source)
              : null;
            const phoneticDisplay = sandhiResult ? sandhiResult.sandhi : formattedPron;
            headerText = `<div class="popup-variant-line"><span class="variant-label variant-label-${reading.resolvedLabel}" title="${labelTitle}">${reading.resolvedLabel}</span><span class="pronunciation-text">${renderNote(phoneticDisplay)}</span></div>`;
            if (!reading.isExactMatch) {
              headerText += ` <span class="popup-original-term">(詞目: ${reading.originalTerm})</span>`;
            }
            if (reading.inherited) {
              audioTitle = '播放讀音';
            } else if (typeof getVariantAudioTitle === 'function' && reading.variantType) {
              audioTitle = getVariantAudioTitle(reading.variantType);
            }
          } else if (reading.variants && reading.variants.length > 0 && reading.mainVariant) {
            // Case 2: 主表選字彈窗（或未解析子方言的其他腔）——堆疊顯示所有變體
            // 【地區平等機制】：以使用者所選/所查文字 (selectedText) 為主體。
            // 若所選文字為變體詞（如選「番鹼」），則南四縣行隱藏詞目，改由北四縣行顯示「茶箍」；
            // 饒平 2 元或 3 元對換（如「生牙包」vs「發牙包」）亦完全同理對稱。
            const allWords = [
              reading.mainVariant.word || reading.originalTerm,
              ...reading.variants.map((v) => v.word || reading.mainVariant.word || reading.originalTerm),
            ];
            const trimmedSelected = (selectedText || '').trim();
            let baseWord = reading.mainVariant.word || reading.originalTerm;
            if (trimmedSelected) {
              const matchedWord = allWords.find((w) => w === trimmedSelected || w.includes(trimmedSelected));
              if (matchedWord) {
                baseWord = matchedWord;
              }
            }

            const mainDialectSource = reading.variantType || reading.source;
            const formattedMainP = ensurePhoneticScript(reading.mainVariant, reading.mainVariant.phonetic, mainDialectSource);
            const mainLabelTitle = reading.mainVariant.title || LABEL_TITLE_MAP[reading.mainVariant.label] || reading.mainVariant.label;
            const mainSandhi = getSandhiPronunciation(formattedMainP, reading.source);
            const mainPhonetic = mainSandhi ? mainSandhi.sandhi : formattedMainP;
            const mainWord = reading.mainVariant.word || reading.originalTerm;
            const hasDiffWordMain = mainWord !== baseWord;
            const mainWordHtml = hasDiffWordMain ? `<span class="popup-variant-word">${mainWord}</span>` : '';
            const mainLineHtml = `<div class="popup-variant-line"><span class="variant-label variant-label-${reading.mainVariant.label}" title="${mainLabelTitle}">${reading.mainVariant.label}</span><span class="pronunciation-text">${renderNote(mainPhonetic)}</span>${mainWordHtml}</div>`;

            const subLinesHtml = reading.variants.map((v) => {
              const subDialectSource = v.label === '南' ? '南四縣' : mainDialectSource;
              const formattedSubP = ensurePhoneticScript(v, v.phonetic, subDialectSource);
              const subLabelTitle = v.title || LABEL_TITLE_MAP[v.label] || v.label;
              const allowSubSandhi = reading.variantType !== '饒平';
              const subSandhi = allowSubSandhi
                ? getSandhiPronunciation(formattedSubP, reading.source)
                : null;
              const subPhonetic = subSandhi ? subSandhi.sandhi : formattedSubP;
              const vWord = v.word || reading.mainVariant.word || reading.originalTerm;
              const hasDiffWordSub = vWord !== baseWord;
              const wordHtml = hasDiffWordSub ? `<span class="popup-variant-word">${vWord}</span>` : '';
              return `<div class="popup-variant-line"><span class="variant-label variant-label-${v.label}" title="${subLabelTitle}">${v.label}</span><span class="pronunciation-text">${renderNote(subPhonetic)}</span>${wordHtml}</div>`;
            }).join('');

            headerText = `<div class="popup-variant-lines">${mainLineHtml}${subLinesHtml}</div>`;
            if (!reading.isExactMatch) {
              const displayOriginalTerm = baseWord || reading.originalTerm;
              headerText += ` <span class="popup-original-term">(詞目: ${displayOriginalTerm})</span>`;
            }
            if (typeof getVariantAudioTitle === 'function' && reading.variantType) {
              audioTitle = getVariantAudioTitle(reading.variantType);
            }
          } else {
            // Case 3: 無變體一般詞條
            const formattedPron = ensurePhoneticScript(reading, reading.pronunciation, reading.source);
            const sandhiResult = getSandhiPronunciation(
              formattedPron,
              reading.source,
            );
            const displayPhonetic = sandhiResult ? sandhiResult.sandhi : formattedPron;
            headerText = `<span class="pronunciation-text">${renderNote(displayPhonetic)}</span>`;
            if (!reading.isExactMatch) {
              headerText += ` (詞目: ${reading.originalTerm})`;
            }
          }

          let audioUrl = reading.audioDetails
            ? constructWordAudioUrl(
                reading.audioDetails.lineData,
                reading.audioDetails.fullSourceName,
              )
            : null;
          if (audioUrl) audioUrl = applyAudioProxy(audioUrl);
          // 學習事件層：教典詞个腔別由 reading.source（例 '南四縣教典'）反查；四縣認證詞詞目含【】加 na
          const popupAudioAttrs = reading.audioDetails
            ? getWordAudioDialectAttrs(reading.audioDetails.lineData, getAccentKeyBySource(reading.source), /教典$/.test(reading.source || ''))
            : {};
          const popupDialectAttrHTML = (popupAudioAttrs.dialect ? ` data-dialect="${popupAudioAttrs.dialect}"` : '') + (popupAudioAttrs.dialectExtra ? ` data-dialect-extra="${popupAudioAttrs.dialectExtra}"` : '');
          let audioElementHTML = audioUrl
            ? `<button class="popup-audio-play-btn" data-audio-src="${audioUrl}"${popupDialectAttrHTML} title="${audioTitle}" style="background:none; border:none; color:inherit; font-size:1.1em; padding:0 5px; margin-left:8px; vertical-align:middle; cursor:pointer;"><i class="fas fa-volume-up"></i></button>`
            : '';
          let substituteButtonHTML =
            typeof callbackOnSelect === 'function'
              ? `<button class="popup-substitute-btn" title="選用這个讀音"><i class="fas fa-arrow-up-from-bracket"></i></button>`
              : '';

          headerBtn.innerHTML = `<div class="accordion-header-content">${headerText}<span class="pronunciation-source">(${reading.source})</span></div><div class="accordion-header-controls">${audioElementHTML}${substituteButtonHTML}<span class="indicator">+</span></div>`;
          const panelDiv = document.createElement('div');
          panelDiv.className = 'accordion-panel';
          let popupMeaning = reading.mandarinMeaning || '';
          let popupBorrowNote = '';
          const popupLine = reading.audioDetails && reading.audioDetails.lineData;
          if (!String(popupMeaning).trim() && popupLine && /^教典/.test(reading.source || '')) {
            // 教典條目釋義空，借用別腔同詞目
            const popupAccent = String(reading.source).replace('教典', '');
            const popupCross = findCrossDialectRows(popupLine, { 腔: popupAccent }, true);
            const popupBorrowed = borrowMissingGipFields(popupLine, popupAccent, popupCross);
            if (popupBorrowed && popupBorrowed.meaning) {
              popupMeaning = popupBorrowed.meaning;
              popupBorrowNote = `<p class="borrowed-note"><small>${popupBorrowed.note}</small></p>`;
            }
          }
          panelDiv.innerHTML = `<p><strong>華語詞義：</strong> ${(popupMeaning || '無資料').replace(/"/g, '')}</p>${popupBorrowNote}`;

          itemDiv.appendChild(headerBtn);
          itemDiv.appendChild(panelDiv);
          accordionContainer.appendChild(itemDiv);

          const playButton = headerBtn.querySelector('.popup-audio-play-btn');
          if (playButton) {
            playButton.addEventListener('click', (e) => {
              e.stopPropagation(); // 保持 stopPropagation 以避免 headerBtn 也響應
              const header = playButton.closest('.accordion-header');
              const panel = header ? header.nextElementSibling : null;
              if (header && panel && !header.classList.contains('active')) {
                header.classList.add('active');
                const indicator = header.querySelector('.indicator');
                panel.style.maxHeight = panel.scrollHeight + 'px';
                if (indicator) indicator.textContent = '−';
              }
              const audioSrc = playButton.dataset.audioSrc;
              if (audioSrc) {
                if (window.currentPopupAudio) {
                  window.currentPopupAudio.pause();
                }

                const audio = new Audio(audioSrc);
                if (playButton.dataset.dialect) audio.dataset.dialect = playButton.dataset.dialect;
                if (playButton.dataset.dialectExtra) audio.dataset.dialectExtra = playButton.dataset.dialectExtra;
                window.currentPopupAudio = audio;

                const icon = playButton.querySelector('i');
                const originalIconClass = icon
                  ? icon.className
                  : 'fas fa-volume-up';

                if (icon) icon.className = 'fas fa-spinner fa-spin'; // Loading spinner

                audio
                  .play()
                  .then(() => {
                    if (icon) icon.className = originalIconClass; // Reset on play
                  })
                  .catch((err) => {
                    console.error('Audio playback error:', err);
                    if (icon) icon.className = 'fas fa-exclamation-circle'; // Error icon
                    setTimeout(() => {
                      if (icon) icon.className = originalIconClass;
                    }, 2000);
                  });

                audio.addEventListener('ended', () => {
                  if (icon) icon.className = originalIconClass;
                });
              }
            });
          }
          const substituteBtn = headerBtn.querySelector(
            '.popup-substitute-btn',
          );
          if (substituteBtn) {
            substituteBtn.addEventListener('click', (e) => {
              e.stopPropagation();
              if (typeof callbackOnSelect === 'function') {
                callbackOnSelect(anchorElementOrRect, reading.pronunciation);
                hidePronunciationPopup(popupEl, backdropEl);
              }
            });
          }
          headerBtn.addEventListener('click', () => {
            headerBtn.classList.toggle('active');
            const indicator = headerBtn.querySelector('.indicator');
            if (panelDiv.style.maxHeight) {
              panelDiv.style.maxHeight = null;
              if (indicator) indicator.textContent = '+';
            } else {
              panelDiv.style.maxHeight = panelDiv.scrollHeight + 'px';
              if (indicator) indicator.textContent = '−';
            }
          });
        });
        contentEl.appendChild(accordionContainer);
      } else {
        const dialectName =
          currentDialect === '四縣' ? '四縣或南四縣' : currentDialect;
        contentEl.innerHTML =
          allReadings.length === 0
            ? `<p class="popup-not-found">在所有腔調中都尋無「${selectedText}」个讀音。<br>請試看啊重新斷詞，或者縮短尋个字詞。</p>`
            : `<p class="popup-not-found">在「${dialectName}」腔頭尋無讀音。<br>請試看啊打開「顯示其他腔頭」。</p>`;
      }
    }

    renderPronunciationList(); // Initial render
    showOtherAccentsToggle.onchange = renderPronunciationList; // Re-render on toggle change
  });

  const romanizerBtn = document.getElementById('selectionPopupRomanizerBtn');
  if (romanizerBtn) {
    romanizerBtn.onclick = (e) => {
      e.stopPropagation();
      if (window.romaineWorkbench && typeof window.romaineWorkbench.openWithText === 'function') {
        const dialectCtx = contextualDialect || currentActiveMainDialectName || '四縣';
        window.romaineWorkbench.openWithText(selectedText, dialectCtx);
        hidePronunciationPopup(popupEl, backdropEl);
      }
    };
  }
}

function hidePronunciationPopup(popupEl, backdropEl) {
  if (popupEl) popupEl.style.transform = '';
  if (popupEl) popupEl.style.display = 'none';
  if (backdropEl) backdropEl.style.display = 'none';
  lastAnchorElementForPopup = null;
  lastRectForPopupPositioning = null;
  activeSelectionPopup = false;
  if (isMobileDevice()) {
    hideMobileLookupButton();
  }
}

function handleTextSelectionInSentence(
  event,
  popupEl,
  contentEl,
  backdropEl,
  generatedArea,
) {
  setTimeout(() => {
    const selection = window.getSelection();
    if (selection.rangeCount > 0) {
      const selectedText = selection.toString().trim();
      if (selectedText.length === 0) {
        return;
      }
      const range = selection.getRangeAt(0);
      const commonAncestor = range.commonAncestorContainer;

      const sentenceElement = (
        commonAncestor.nodeType === Node.ELEMENT_NODE
          ? commonAncestor
          : commonAncestor.parentElement
      ).closest('.sentence');
      if (!sentenceElement) {
        return;
      }

      const trElement = sentenceElement.closest('tr');
      if (!trElement || !generatedArea.contains(trElement)) {
        return;
      }
      let contextualDialect = null;
      if (trElement.classList.contains('accordion-row')) {
        const dialectClass = Array.from(trElement.classList).find((c) =>
          ['四縣', '海陸', '大埔', '饒平', '詔安'].includes(c),
        );
        if (dialectClass) {
          contextualDialect = dialectClass;
        }
      } else if (trElement.closest('#category-table')) {
        if (g_currentDialectInfo && g_currentDialectInfo.腔名) {
          contextualDialect = g_currentDialectInfo.腔名;
        }
      }
      const rect = range.getBoundingClientRect();
      showPronunciationPopup(selectedText, null, rect, null, contextualDialect);
    }
  }, 0);
}

function normalizePhonetics(text) {
  if (!text) return '';
  return text
    .toLowerCase()
    .replace(/[áàăâāǎ]/g, 'a')
    .replace(/[éèĕêēě]/g, 'e')
    .replace(/[íìĭîīǐ]/g, 'i')
    .replace(/[óòŏôōǒ]/g, 'o')
    .replace(/[úùŭûūǔ]/g, 'u')
    .replace(/[ńňǹ]/g, 'n')
    .replace(/[ˊˋˇˆ^+\u02CA\u02CB\u02C7\u02C6\u02D6`]/g, '')
    .replace(/\d+/g, '');
}

function isRomanizedHakka(text) {
  const hasChinese = /[\u4e00-\u9fa5]/.test(text);
  if (hasChinese) {
    return false;
  }
  const isRoman = /^[a-zA-Z0-9áàăâāǎéèĕêēěíìĭîīǐóòŏôōǒúùŭûūǔńňǹ\s\-\'ˊˋˇˆ^+\u02CA\u02CB\u02C7\u02C6\u02D6`]+$/.test(
    text,
  );
  if (!isRoman) {
    return false;
  }
  const hasLetters = /[a-zA-Z]/.test(text);
  if (!hasLetters) {
    return false;
  }
  return true;
}

/**
 * 將使用者在查詞框輸入的 GIP 調符（或 HPP 帶調字母）轉為客源翠資料庫查詢專用的數字調字串
 * 例如：
 * 四縣：'sabˋ' -> 'sab2', 'bodˋ ziiˋ' -> 'bod2 zii31', 'piangˇ' -> 'piang11', 'báu' -> 'bau24'
 * 海陸：'sabˋ' -> 'sab53', 'sed+' -> 'sed5', 'hói' -> 'hoi24'
 * 
 * @param {string} queryText - 使用者輸入關鍵字
 * @param {string} dialect - 腔調名稱或代碼
 * @returns {{ numericQuery: string, hasTone: boolean, baseQuery: string, originalQuery: string }}
 */
function convertPinyinQueryToNumeric(queryText, dialect) {
  if (!queryText || typeof queryText !== 'string') {
    return { numericQuery: '', hasTone: false, baseQuery: '', originalQuery: queryText || '' };
  }
  const dialectCode = getDialectCode(dialect) || 'si';

  // 正規化反引號 ` 為 ˋ
  let cleanInput = queryText.replace(/`/g, '\u02CB');

  // 切割 tokens：依空白或連字號分隔
  const tokens = cleanInput.split(/(\s+|-+)/);
  let hasTone = false;
  const numericTokens = [];
  const baseTokens = [];

  for (const token of tokens) {
    if (/^(\s+|-+)$/.test(token)) {
      numericTokens.push(token);
      baseTokens.push(token);
      continue;
    }

    // 若已經是數字調結尾（如 "sab2"、"piang11"）
    if (/^[a-zA-Z]+[0-9]+$/i.test(token)) {
      hasTone = true;
      numericTokens.push(token.toLowerCase());
      baseTokens.push(token.replace(/[0-9]+/g, '').toLowerCase());
      continue;
    }

    // 檢查是否有 GIP 調符結尾或 HPP 帶調母音
    const hasGipSymbol = /[\u02CA\u02C7\u02CB\u02C6\u02D6^+`]/.test(token);
    const hasHppDiacritic = /[áàǎâāéèěêēíìǐîīóòŏôōúùǔûūńňǹḿm̌m̀m̂m̄]/i.test(token) || /[\u0300\u0301\u0302\u0304\u030C]/.test(token.normalize('NFD'));

    if (hasGipSymbol || hasHppDiacritic) {
      hasTone = true;
      let cleanSyl = token.replace(/[\u02CA\u02C7\u02CB\u02C6\u02D6^+`]/g, '');
      let baseSyl = normalizePhonetics(cleanSyl).toLowerCase();

      // 促音尾相容：p, t, k 轉為 b, d, g（資料庫主要使用 b, d, g）
      if (/p$/i.test(baseSyl)) baseSyl = baseSyl.replace(/p$/i, 'b');
      else if (/t$/i.test(baseSyl)) baseSyl = baseSyl.replace(/t$/i, 'd');
      else if (/k$/i.test(baseSyl)) baseSyl = baseSyl.replace(/k$/i, 'g');

      let toneVal = classifyTone(token, dialectCode);
      if (!toneVal) {
        // 若以 p/t/k 結尾導致入聲未命中，轉成 b/d/g 測試
        let adjustedToken = token;
        if (/p([\u02CA\u02C7\u02CB\u02C6\u02D6^+`]?)$/i.test(token)) {
          adjustedToken = token.replace(/p([\u02CA\u02C7\u02CB\u02C6\u02D6^+`]?)$/i, 'b$1');
        } else if (/t([\u02CA\u02C7\u02CB\u02C6\u02D6^+`]?)$/i.test(token)) {
          adjustedToken = token.replace(/t([\u02CA\u02C7\u02CB\u02C6\u02D6^+`]?)$/i, 'd$1');
        } else if (/k([\u02CA\u02C7\u02CB\u02C6\u02D6^+`]?)$/i.test(token)) {
          adjustedToken = token.replace(/k([\u02CA\u02C7\u02CB\u02C6\u02D6^+`]?)$/i, 'g$1');
        }
        toneVal = classifyTone(adjustedToken, dialectCode);
      }

      if (toneVal) {
        numericTokens.push(baseSyl + toneVal);
      } else {
        // 使用者帶有調符但無法匹配該腔調之合法調值（如四縣入聲配陽平 sabˇ）
        // 保留原 token 避免退化為無調字母誤將精確比對視為命中，促發後續 Fallback 流程
        numericTokens.push(token);
      }
      baseTokens.push(baseSyl);
    } else {
      // 無調音節
      let baseSyl = normalizePhonetics(token).toLowerCase();
      if (/p$/i.test(baseSyl)) baseSyl = baseSyl.replace(/p$/i, 'b');
      else if (/t$/i.test(baseSyl)) baseSyl = baseSyl.replace(/t$/i, 'd');
      else if (/k$/i.test(baseSyl)) baseSyl = baseSyl.replace(/k$/i, 'g');

      numericTokens.push(baseSyl);
      baseTokens.push(baseSyl);
    }
  }

  return {
    numericQuery: numericTokens.join(''),
    hasTone: hasTone,
    baseQuery: baseTokens.join(''),
    originalQuery: queryText,
  };
}

function debounce(func, wait, immediate) {
  let timeout;
  return function () {
    const context = this,
      args = arguments;
    const later = function () {
      timeout = null;
      if (!immediate) func.apply(context, args);
    };
    const callNow = immediate && !timeout;
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
    if (callNow) func.apply(context, args);
  };
}

function isMobileDevice() {
  // Standard mobile user agent check
  const isLegacyMobile =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent,
    );

  // iPad on iOS 13+ may report as a Mac. We can detect it by checking for touch capabilities.
  const isModernIPad =
    navigator.userAgent.includes('Mac') && 'ontouchend' in document;

  return isLegacyMobile || isModernIPad;
}

function createMobileLookupButton(popupEl, contentEl, backdropEl) {
  if (mobileLookupButton) return;
  mobileLookupButton = document.createElement('button');
  mobileLookupButton.id = 'mobileLookupBtn';
  mobileLookupButton.innerHTML = '尋讀音 <i class="fas fa-search"></i>';
  mobileLookupButton.style.display = 'none';
  document.body.appendChild(mobileLookupButton);

  const handleLookup = () => {
    const selection = window.getSelection();
    if (
      selection &&
      selection.toString().trim().length > 0 &&
      lastSelectionRectForMobile
    ) {
      const selectedText = selection.toString().trim();
      if (selectedText.length > 0) {
        showPronunciationPopup(
          selectedText,
          null,
          lastSelectionRectForMobile,
          null,
          lastContextualDialectForMobile,
        );
        hideMobileLookupButton();
      }
    } else {
      hideMobileLookupButton();
    }
  };

  if (isIOS()) {
    // For iOS, `touchend` is more reliable than `click` for dynamically added elements.
    // We also prevent default on `touchstart` to avoid issues like double-tap-to-zoom
    // and to make the interaction feel more responsive.
    mobileLookupButton.addEventListener('touchstart', (e) => {
      e.preventDefault();
    });
    mobileLookupButton.addEventListener('touchend', handleLookup);
  } else {
    // For other devices, `click` works just fine.
    mobileLookupButton.addEventListener('click', handleLookup);
  }
}

function showMobileLookupButton(selectionRect) {
  if (!mobileLookupButton) return;
  lastSelectionRectForMobile = selectionRect;
  mobileLookupButton.style.visibility = 'hidden';
  mobileLookupButton.style.display = 'block';
  const btnWidth = mobileLookupButton.offsetWidth;
  const btnHeight = mobileLookupButton.offsetHeight;
  const scrollX = window.scrollX;
  const scrollY = window.scrollY;
  const margin = 3;
  let btnTop = scrollY + selectionRect.bottom + margin;
  let btnLeft = scrollX + selectionRect.right - btnWidth;
  if (selectionRect.width < btnWidth) {
    btnLeft = scrollX + selectionRect.left;
  }
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const edgeMargin = 5;
  if (btnLeft + btnWidth > scrollX + viewportWidth - edgeMargin) {
    btnLeft = scrollX + viewportWidth - btnWidth - edgeMargin;
  }
  if (btnLeft < scrollX + edgeMargin) {
    btnLeft = scrollX + edgeMargin;
  }
  if (btnTop + btnHeight > scrollY + viewportHeight - edgeMargin) {
    let topAbove = scrollY + selectionRect.top - btnHeight - margin;
    if (topAbove > scrollY + edgeMargin) {
      btnTop = topAbove;
    }
  }
  if (btnTop < scrollY + edgeMargin) {
    btnTop = scrollY + edgeMargin;
  }
  mobileLookupButton.style.top = `${btnTop}px`;
  mobileLookupButton.style.left = `${btnLeft}px`;
  mobileLookupButton.style.visibility = 'visible';
}

function hideMobileLookupButton() {
  if (mobileLookupButton) {
    mobileLookupButton.style.display = 'none';
  }
  lastSelectionRectForMobile = null;
}

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(STORE_FILES)) {
        db.createObjectStore(STORE_FILES); // key will be the file path
      }
      if (!db.objectStoreNames.contains(STORE_VERSION)) {
        db.createObjectStore(STORE_VERSION);
      }
    };
    request.onsuccess = (event) => resolve(event.target.result);
    request.onerror = (event) =>
      reject('IndexedDB error: ' + event.target.error);
  });
}

function dbGet(db, storeName, key) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.get(key);
    request.onsuccess = () => resolve(request.result);
    request.onerror = (event) =>
      reject('Error getting data from DB: ' + event.target.error);
  });
}

function dbPut(db, storeName, value, key) {
  return new Promise((resolve, reject) => {
    if (value === undefined) {
      return reject(
        new DOMException(
          `Attempted to store an undefined value with key "${key}"`,
          'DataError',
        ),
      );
    }
    const transaction = db.transaction([storeName], 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.put(value, key);
    request.onsuccess = () => resolve();
    request.onerror = (event) => reject(event.target.error);
  });
}

/**
 * 剖析由 Python 腳本產生的統一格式 CSV 字串。
 * @param {string} csvString - 來自 JS 物件个 content 內容。
 * @returns {Array<object>} 轉換後个物件陣列。
 */
function parseUnifiedCsv(csvString) {
  if (!csvString) return [];
  const rows = csvString.trim().split('\n');
  if (rows.length < 2) return [];

  const headers = rows[0].split(',');
  const data = [];

  for (let i = 1; i < rows.length; i++) {
    if (rows[i].trim() === '') continue;
    // 這邊用正規表示式來切分，較能處理包含逗號个欄位
    const values = rows[i].split(/,(?=(?:(?:[^"]*"){2})*[^"]*$)/);
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      if (headers[j]) {
        let value = values[j] || '';
        // 拿掉頭尾可能个引號
        value = value.replace(/^\"|\"$/g, '');
        // 將 <br> 標籤轉回換行符，再做解碼
        value = value.replace(/<br>/g, '\n');
        // --- FIX: 拿掉無必要且會造成錯誤个 decodeURIComponent ---
        obj[headers[j]] = value;
      }
    }
    data.push(obj);
  }
  return data;
}

/**
 * [新增] 從檔案路徑生成唯一的儲存索引 (key)。
 * 這個函式統一了存入和讀取快取時的 key 生成邏輯。
 * @param {string} filePath - 資料檔案的路徑。
 * @returns {string|null} - 對應的 key 名稱，或在無法匹配時返回 null。
 */
function getKeyNameFromPath(filePath) {
  // 1. 從完整路徑中取出檔名並移除 .json 副檔名
  const fileName = filePath.split('/').pop().replace('.json', '');

  // 2. 根據檔案所在的不同資料夾，套用不同的命名規則
  if (filePath.includes('/cert/')) {
    // 認證詞彙檔：從檔名中提取簡稱 (例如 '113大中' -> '大中')
    const match = fileName.match(/\d*([四海大平安])(基|初|中高|中|高)/);
    if (match) {
      const dialectChar = match[1];
      const levelChar = match[2];
      return `${dialectChar}${levelChar}`;
    } else {
      console.warn(
        `getKeyNameFromPath: 無法解析認證檔名: ${fileName}。將使用完整檔名作為鍵名。`,
      );
      return fileName;
    }
  }
  if (filePath.includes('/gip/')) {
    // 教典資料檔：將檔名 (例如 '20250630-四') 轉換為 '教典四'
    const gipMap = {
      四: '教典四',
      南: '教典南',
      海: '教典海',
      大: '教典大',
      平: '教典平',
      安: '教典安',
    };
    const gipKey = fileName.split('-')[1];
    return gipMap[gipKey];
  }

  if (filePath.includes('/supp/')) {
    // 補字典檔：'補字典-四' → '補字典四'
    return fileName.replace('-', '');
  }

  if (filePath.includes('/curated/')) {
    // 愛灣語加詞檔：'加詞-四' → '愛灣語加詞四'（同 JSON 內个 sourceName 共樣）
    return '愛灣語' + fileName.replace('-', '');
  }

  if (filePath.includes('/loanwords/')) {
    // 外來語檔：'外來語-四' → '四外'
    const lwChar = fileName.split('-')[1];
    return `${lwChar}外`;
  }

  // 3. 處理其餘的特殊檔案
  const otherMap = {
    tone_mapping: 'toneMappingData',
    reverse_tone_mapping: 'reverseToneMappingData',
    sandhi_rules: 'sandhiRulesData',
    NAmedias: 'missingAudioData',
    exclusions: '例外音檔',
  };
  return otherMap[fileName];
}

function getFullLevelName(varName) {
  if (!varName) return '未知級別';
  if (varName.startsWith('愛灣語加詞')) {
    const accent = ACCENT_INFO[varName.substring(5)];
    return accent ? `${accent.腔名}愛灣語加詞` : varName;
  }
  if (varName.startsWith('補字典')) {
    const accent = ACCENT_INFO[varName.substring(3)];
    return accent ? `${accent.腔名}補字典` : varName;
  }
  if (varName.startsWith('教典')) {
    const gipNameMap = {
      教典四: '四縣教典',
      教典海: '海陸教典',
      教典大: '大埔教典',
      教典平: '饒平教典',
      教典安: '詔安教典',
      教典南: '南四縣教典',
    };
    return gipNameMap[varName] || varName;
  }
  const 腔調 = varName.substring(0, 1);
  const 級別 = varName.substring(1);
  let full腔調 = '';
  let full級別 = '';
  switch (腔調) {
    case '四':
      full腔調 = '四縣';
      break;
    case '海':
      full腔調 = '海陸';
      break;
    case '大':
      full腔調 = '大埔';
      break;
    case '平':
      full腔調 = '饒平';
      break;
    case '安':
      full腔調 = '詔安';
      break;
    default:
      full腔調 = '未知';
  }
  switch (級別) {
    case '基':
      full級別 = '基礎級';
      break;
    case '初':
      full級別 = '初級';
      break;
    case '中':
      full級別 = '中級';
      break;
    case '中高':
      full級別 = '中高級';
      break;
    case '高':
      full級別 = '高級';
      break;
    case '外':
      full級別 = '外來語';
      break;
    default:
      full級別 = '級別';
  }
  return full腔調 + full級別;
}

// --- Data Loading Logic (Refactored) ---

async function fetchAndCacheDataInDB(db, newVersion) {
  const loadingText = document.getElementById('loading-text');
  loadingText.textContent = '有新資料，當在該下載處理...';
  const CHUNK_SIZE = 500;

  try {
    // 進度分配：下載 0~50%、解析處理 50~100%（寫入交易為同步，瞬間完成）
    const totalFiles = DATA_FILES_TO_CACHE.length;
    const showProgress = (percent) => {
      loadingText.textContent = `當在該處理最新資料... (${percent}%)`;
    };
    // 讓出主執行緒，使瀏覽器有機會重繪進度（⚠️ 不可在 IndexedDB 交易期間使用，會使交易自動結束）
    // 先等 requestAnimationFrame（確保有繪製），再 setTimeout；背景分頁 rAF 會暫停，故加 50ms 保底避免卡住
    const yieldToPaint = () =>
      new Promise((resolve) => {
        const fallback = setTimeout(resolve, 50);
        requestAnimationFrame(() => {
          setTimeout(() => {
            clearTimeout(fallback);
            resolve();
          }, 0);
        });
      });

    // 步驟 1: 平行 fetch 所有 JSON 檔並直接解析，每完成一個檔案就更新進度
    let downloadedCount = 0;
    showProgress(0);
    const jsonDataArray = await Promise.all(
      DATA_FILES_TO_CACHE.map((filePath) =>
        // no-cache：每擺都摎伺服器核對 ETag，無改个檔回 304，淨下載有改个
        fetch(filePath, { cache: 'no-cache' })
          .then((res) => {
            if (!res.ok) throw new Error(`無法取得 ${filePath}`);
            return res.json(); // 直接解析為 JSON 物件
          })
          .catch((err) => {
            console.error(err);
            return null; // 若失敗則返回 null
          })
          .finally(() => {
            downloadedCount++;
            showProgress(Math.round((downloadedCount / totalFiles) * 50));
          }),
      ),
    );

    // 步驟 2: 在交易「外面」逐檔解析、切 chunk（可讓出畫面更新進度），暫存成待寫入清單
    const entriesToPut = [];
    const hasDownloadFailure = jsonDataArray.some((d) => d === null);
    for (const [index, dataObject] of jsonDataArray.entries()) {
      if (dataObject !== null) {
        const filePath = DATA_FILES_TO_CACHE[index];
        // [修正] 直接呼叫統一的工具函式來生成 key
        const keyName = getKeyNameFromPath(filePath);

        if (!keyName) {
          console.warn(`無法為檔案路徑生成 key: ${filePath}`);
        } else if (dataObject.content && typeof dataObject.content === 'string') {
          const parsedData = parseUnifiedCsv(dataObject.content);
          const numChunks = Math.ceil(parsedData.length / CHUNK_SIZE);
          entriesToPut.push([{ chunkCount: numChunks, isChunked: true }, keyName]);
          for (let i = 0; i < numChunks; i++) {
            const chunk = parsedData.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
            entriesToPut.push([chunk, `${keyName}_chunk_${i}`]);
          }
        } else {
          entriesToPut.push([dataObject, keyName]);
        }
      }
      jsonDataArray[index] = null; // 處理完就釋放，減少記憶體同時佔用
      showProgress(50 + Math.round(((index + 1) / totalFiles) * 50));
      await yieldToPaint();
    }

    // 有檔案下載失敗、本機又有舊个完整快取：整批毋寫，避免新舊版資料混用
    // （下載著个檔留在瀏覽器 HTTP 快取，下擺回 304）
    if (hasDownloadFailure && (await dbGet(db, STORE_VERSION, 'currentVersion'))) {
      console.warn('部分資料檔下載失敗，沿用舊快取，下擺開啟會重新下載。');
      return;
    }

    // 步驟 3: 建立單一交易，同步寫入全部資料（交易期間不可 await 非 IDB 的 Promise）
    const transaction = db.transaction([STORE_FILES], 'readwrite');
    const fileStore = transaction.objectStore(STORE_FILES);
    // 全部下載成功正清舊資料，清摎寫在同一个交易，失敗會共下還原；
    // 行到這位還有失敗个，係本機吂有完整快取，下載著个先寫入來用
    if (!hasDownloadFailure) fileStore.clear();
    for (const [value, key] of entriesToPut) {
      fileStore.put(value, key);
    }

    // 等待交易完成
    await new Promise((resolve, reject) => {
      transaction.oncomplete = () => {
        console.log('所有資料已在單一交易中成功寫入。');
        resolve();
      };
      transaction.onerror = (event) => {
        console.error('資料庫交易失敗:', event.target.error);
        reject(event.target.error);
      };
      // 空間毋罅（quota）等情形淨會觸發 abort
      transaction.onabort = () =>
        reject(transaction.error || new Error('資料庫交易中止'));
    });

    if (hasDownloadFailure) {
      // 有檔案下載失敗就毋寫入新版本號，下擺開啟會再重抓，避免缺檔个快取被當成最新
      console.warn('部分資料檔下載失敗，未更新版本號，下擺開啟會重新下載。');
    } else {
      await dbPut(db, STORE_VERSION, newVersion, 'currentVersion');
      console.log('所有新資料已處理並快取。');
    }
  } catch (error) {
    console.error('快取資料時發生嚴重錯誤:', error);
    loadingText.textContent = '資料處理失敗，請重新整理頁面。';
    throw error;
  }
}

async function loadDataFromDB(db) {
  const loadingText = document.getElementById('loading-text');
  loadingText.textContent = '遽啊讀本機資料黏時就好...';

  try {
    // [修正] 直接遍歷檔案列表，並在迴圈內呼叫工具函式
    for (const filePath of DATA_FILES_TO_CACHE) {
      const keyName = getKeyNameFromPath(filePath);

      if (!keyName) continue;

      const metadata = await dbGet(db, STORE_FILES, keyName);
      if (metadata) {
        if (metadata.isChunked) {
          // 處理分塊資料
          let reassembledData = [];
          for (let i = 0; i < metadata.chunkCount; i++) {
            const chunk = await dbGet(db, STORE_FILES, `${keyName}_chunk_${i}`);
            if (chunk) {
              reassembledData = reassembledData.concat(chunk);
            }
          }
          window[keyName] = {
            name: keyName,
            content: reassembledData,
          };
          console.log(
            `已成功從 ${metadata.chunkCount} 個區塊重組資料並建立物件: ${keyName}`,
          );
        } else {
          // 處理非分塊資料
          if (keyName === '例外音檔') {
            Object.assign(window, metadata);
          } else {
            window[keyName] = metadata;
          }
        }
      } else {
        console.warn(`在快取中找不到資料: ${keyName}`);
      }
    }
    console.log('所有資料已從快取載入。');
  } catch (error) {
    console.error('從快取載入資料失敗:', error);
    loadingText.textContent = '對本機載入資料失敗，請重新整理頁面。';
    throw error;
  }
}

// --- Application Initialization ---

function handleDataImport() {
  // Allow import on both the final domain and the preview domain
  const allowedHostnames = [
    'hakspring.pages.dev',
    'feature-data-migration-promp.hakspring.pages.dev',
    'fix-migration-page-scroll.hakspring.pages.dev',
    '',
  ]; // Allow empty hostname for file://
  if (!allowedHostnames.includes(window.location.hostname)) {
    return;
  }

  const urlParams = new URLSearchParams(window.location.search);
  const migrateData = urlParams.get('migrateData');

  if (migrateData) {
    try {
      // The `unescape(encodeURIComponent())` trick on the sending side must be reversed on the receiving side.
      const decodedData = decodeURIComponent(escape(atob(migrateData)));
      const parsedData = JSON.parse(decodedData);

      // --- Smart Bookmark Merging Logic ---
      if (parsedData.hakkaBookmarks) {
        const migratedBookmarks = Array.isArray(parsedData.hakkaBookmarks)
          ? parsedData.hakkaBookmarks
          : [];
        const localBookmarksRaw = localStorage.getItem('hakkaBookmarks');

        if (localBookmarksRaw) {
          // If local bookmarks exist, merge them
          let localBookmarks = [];
          try {
            const parsedLocal = JSON.parse(localBookmarksRaw);
            // Ensure the parsed data is an array
            if (Array.isArray(parsedLocal)) {
              localBookmarks = parsedLocal;
            } else {
              console.warn(
                'Local bookmarks are not an array, they will be overwritten.',
              );
            }
          } catch (e) {
            console.error(
              'Failed to parse local bookmarks, they will be overwritten.',
              e,
            );
          }
          const combinedBookmarks = [...localBookmarks, ...migratedBookmarks];

          const bookmarkMap = new Map();
          combinedBookmarks.forEach((bm) => {
            const key = `${bm.tableName}||${bm.filter || 'all'}`;
            const existing = bookmarkMap.get(key);
            if (!existing || bm.timestamp > existing.timestamp) {
              bookmarkMap.set(key, bm);
            }
          });

          let mergedBookmarks = Array.from(bookmarkMap.values());
          mergedBookmarks.sort((a, b) => b.timestamp - a.timestamp);

          if (mergedBookmarks.length > 15) {
            mergedBookmarks = mergedBookmarks.slice(0, 15);
          }

          localStorage.setItem(
            'hakkaBookmarks',
            JSON.stringify(mergedBookmarks),
          );
          console.log('Bookmarks merged successfully.');
        } else {
          // If no local bookmarks, just use the migrated ones
          localStorage.setItem(
            'hakkaBookmarks',
            JSON.stringify(migratedBookmarks),
          );
          console.log('No local bookmarks found, imported migrated bookmarks.');
        }

        // Remove the key from parsedData so it's not processed again
        delete parsedData.hakkaBookmarks;
      }

      // --- Smart Learning Progress Merging Logic ---
      if (parsedData.hakkaLearningProgress) {
        const migratedProgress = parsedData.hakkaLearningProgress;
        const localProgressRaw = localStorage.getItem('hakkaLearningProgress');
        let localProgress = {};
        
        if (localProgressRaw) {
          try {
            localProgress = JSON.parse(localProgressRaw);
          } catch (e) {
            console.error('Failed to parse local learning progress, it will be overwritten.', e);
          }
        }
        
        if (typeof mergeProgress === 'function') {
          const mergedProgress = mergeProgress(localProgress, migratedProgress);
          localStorage.setItem('hakkaLearningProgress', JSON.stringify(mergedProgress));
          console.log('Learning progress merged successfully.');
        } else {
          // Fallback
          localStorage.setItem('hakkaLearningProgress', JSON.stringify(migratedProgress));
          console.log('mergeProgress not found, imported migrated learning progress directly.');
        }
        
        // Remove the key from parsedData so it's not processed again
        delete parsedData.hakkaLearningProgress;
      }

      // --- Handle other settings (overwrite) ---
      for (const key in parsedData) {
        if (Object.prototype.hasOwnProperty.call(parsedData, key)) {
          let value = parsedData[key];
          // Other values are directly set
          localStorage.setItem(
            key,
            typeof value === 'object' ? JSON.stringify(value) : value,
          );
        }
      }

      // Clean the URL
      const newUrl = new URL(window.location);
      newUrl.searchParams.delete('migrateData');
      history.replaceState({}, document.title, newUrl.toString());
    } catch (e) {
      console.error('Failed to parse or import migration data:', e);
    }
  }
}

async function initializeApp() {
  // --- 【Jules 修正 iOS 捲動問題】 ---
  // 手動設定捲動位置，避免瀏覽器自動處理，這在 iOS 上常會造成問題
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
  // --- 【修正結束】 ---

  // --- 註冊 Service Worker (iOS 除外) ---
  if ('serviceWorker' in navigator && !isIOS()) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('service-worker.js')
        .then((registration) => {
          console.log(
            'Service Worker registered successfully with scope:',
            registration.scope,
          );
        })
        .catch((error) => {
          console.error('Service Worker registration failed:', error);
        });
    });
  }

  handleDataImport();
  if (handleDomainMigration()) {
    const loadingIndicator = document.getElementById('loading-indicator');
    if (loadingIndicator) {
      loadingIndicator.style.display = 'none';
    }
    return;
  }
  const loadingIndicator = document.getElementById('loading-indicator');
  const loadingText = document.getElementById('loading-text');
  const mainContent = document.getElementById('main-content');

  if (!window.indexedDB) {
    loadingText.textContent =
      '若个瀏覽器版本忒舊，無支援這網站程式需要个快取技術。請更新若个瀏覽器。';
    return;
  }

  try {
    // [新增] 強制重新快取邏輯
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.has('force-refresh')) {
      console.warn('偵測到 ?force-refresh 參數，正在強制清除 IndexedDB...');
      loadingText.textContent = '當在該強制清除快取...';

      // 刪除整個資料庫以確保完全乾淨
      await new Promise((resolve, reject) => {
        const deleteRequest = indexedDB.deleteDatabase(DB_NAME);
        deleteRequest.onsuccess = () => {
          console.log('IndexedDB 已成功刪除。');
          // 清掉網址个 force-refresh 參數，避免書籤／重新整理每擺都清快取
          urlParams.delete('force-refresh');
          const cleanQuery = urlParams.toString();
          history.replaceState(
            null,
            '',
            window.location.pathname +
              (cleanQuery ? '?' + cleanQuery : '') +
              window.location.hash,
          );
          resolve();
        };
        deleteRequest.onerror = (event) => {
          console.error('刪除 IndexedDB 失敗:', event.target.error);
          reject(event.target.error);
        };
        deleteRequest.onblocked = () => {
          console.warn('刪除 IndexedDB 被封鎖，請關閉其他分頁後再試。');
          reject(new Error('IndexedDB delete blocked.'));
        };
      });
    }
    // [新增結束]
    const serverVersionResponse = await fetch(
      'data/data_version.json?cachebust=' + new Date().getTime(),
    );

    // --- 新增的錯誤處理 START ---
    if (!serverVersionResponse.ok) {
      loadingText.textContent =
        '毋著：無法度拿著版本控制檔 (data/data_version.json)，請檢查檔案敢有在、路徑有著無。';
      throw new Error(
        'Failed to fetch server version file. Status: ' +
          serverVersionResponse.status,
      );
    }

    const serverVersionData = await serverVersionResponse.json();
    const serverVersion = serverVersionData.version;

    // 檢查版本號本身是否有效
    if (!serverVersion) {
      loadingText.textContent =
        '毋著：版本控制檔 (data/data_version.json) 內容格式毋著，欠 "version" 欄位。';
      throw new Error('Invalid version data in data_version.json.');
    }
    // --- 新增的錯誤處理 END ---

    const db = await openDB();
    const localVersion = await dbGet(db, STORE_VERSION, 'currentVersion');

    if (localVersion !== serverVersion) {
      console.log(
        `Version mismatch. Local: ${localVersion}, Server: ${serverVersion}. Fetching new data.`,
      );
      await fetchAndCacheDataInDB(db, serverVersion);
    } else {
      console.log('Versions match. Loading data from IndexedDB.');
    }

    await loadDataFromDB(db);

    initializeAppUI();

    // Hide loading indicator and show main content
    loadingIndicator.style.display = 'none';
    mainContent.style.display = 'block';
  } catch (error) {
    console.error('Application initialization failed:', error);
    // The specific error message is already set by the throwing function
    // loadingText.textContent = '應用程式載入失敗，請重新整理頁面再試一次。';
  }
}

function getCertAdvancedRepeatCount() {
  const val = parseInt(localStorage.getItem('certAdvancedRepeatCount') || '2', 10);
  if (isNaN(val) || val < 1) return 2;
  if (val > 3) return 3;
  return val;
}

/**
 * 決定詞彙音檔是否應該再重播一擺。
 * @param {number} wordPlayCount - 該詞彙音檔已經播放个次數（含這擺）。
 * @param {number} targetRepeats - 設定个目標播放次數。
 * @param {boolean} isPlaying - 是否還在播放狀態。
 * @param {boolean} isPaused - 是否處於暫停狀態。
 * @param {*} sessionId - 這擺播放个 session id。
 * @param {*} playbackSessionId - 目前有效个 session id。
 * @param {number} itemIndex - 這擺播放个項目索引。
 * @param {number} currentAudioIndex - 目前正經在播个項目索引。
 */
function shouldRepeatWord(
  wordPlayCount,
  targetRepeats,
  isPlaying,
  isPaused,
  sessionId,
  playbackSessionId,
  itemIndex,
  currentAudioIndex,
) {
  return (
    wordPlayCount < targetRepeats &&
    isPlaying &&
    !isPaused &&
    sessionId === playbackSessionId &&
    itemIndex === currentAudioIndex
  );
}


// 是否為認證「高級」詞（高級詞摎非高級詞，播放速度分開記）
function isAdvancedLevel() {
  return !!(g_currentDialectInfo && g_currentDialectInfo.級 === '高');
}

// ---- 腔級播放設定：特定腔級（如 四基、海中高）自訂播放速度摎重播擺數，可雲端同步 ----
// localStorage['hakkaAudioProfiles'] = { '四基': [速度, 擺數, 時間戳ms, 刪除旗標] }（格式摎合併見 js/cloud-sync.js mergeAudioProfiles）
const AUDIO_PROFILES_KEY = 'hakkaAudioProfiles';

function readAudioProfiles() {
  try {
    const obj = JSON.parse(localStorage.getItem(AUDIO_PROFILES_KEY) || '{}');
    return obj && typeof obj === 'object' && !Array.isArray(obj) ? obj : {};
  } catch (e) {
    return {};
  }
}

function writeAudioProfiles(obj, immediate = false) {
  try {
    localStorage.setItem(AUDIO_PROFILES_KEY, JSON.stringify(obj));
  } catch (e) {
    console.warn('儲存腔級播放設定失敗:', e);
  }
  if (typeof window !== 'undefined' && typeof window.triggerCloudSync === 'function') {
    window.triggerCloudSync({ immediate });
  }
}

// 取某腔級个有效設定（無設定抑係已刪除就回 null）
function getAudioProfile(key) {
  const entry = key ? readAudioProfiles()[key] : null;
  if (!Array.isArray(entry) || entry[3]) return null;
  const speed = parseFloat(entry[0]);
  const repeat = parseInt(entry[1], 10);
  if (isNaN(speed) || speed < 0.5 || speed > 3.0) return null;
  if (isNaN(repeat) || repeat < 1 || repeat > 3) return null;
  return { speed, repeat };
}

function saveAudioProfile(key, speed, repeat, immediate = false) {
  if (!key) return false;
  const sp = parseFloat(speed);
  const rp = parseInt(repeat, 10);
  if (isNaN(sp) || sp < 0.5 || sp > 3.0 || isNaN(rp) || rp < 1 || rp > 3) return false;
  const all = readAudioProfiles();
  all[key] = [sp, rp, Date.now(), 0];
  writeAudioProfiles(all, immediate);
  return true;
}

// 刪除用 tombstone，雲端同步時別台正會跟到刪除
function deleteAudioProfile(key, immediate = false) {
  const all = readAudioProfiles();
  if (!all[key]) return;
  all[key] = [1, 1, Date.now(), 1];
  writeAudioProfiles(all, immediate);
}

function getCurrentAudioProfileKey() {
  return g_currentDialectInfo && g_currentDialectInfo.腔 && g_currentDialectInfo.級
    ? g_currentDialectInfo.腔 + g_currentDialectInfo.級
    : null;
}

function getPlaybackSpeedStorageKey() {
  return isAdvancedLevel() ? 'playbackSpeedAdvanced' : 'playbackSpeed';
}

// 依目前級別，從 localStorage 載入對應个播放速度（預設 1x）
// 無腔級設定時个基準速度（舊版依高級／非高級分開記，預設 1x）
function getBasePlaybackSpeed() {
  let speed = 1.0;
  try {
    const saved = localStorage.getItem(getPlaybackSpeedStorageKey());
    if (saved) {
      const parsed = parseFloat(saved);
      if (!isNaN(parsed) && parsed >= 0.5 && parsed <= 3.0) speed = parsed;
    }
  } catch (e) {
    console.warn('讀取播放速度失敗:', e);
  }
  return speed;
}

function loadPlaybackSpeedForCurrentLevel() {
  const profile = getAudioProfile(getCurrentAudioProfileKey());
  const speed = profile ? profile.speed : getBasePlaybackSpeed();
  g_playbackSpeed = speed;
  updateSpeedMenuUI(speed);
  return speed;
}

function updateSpeedMenuUI(speed) {
  const btn = document.getElementById('speedControlBtn');
  // 整數補 .0（1 → 1.0x），0.75／1.25 等照原樣顯示，毋使 toFixed(1) 四捨五入變 0.8x／1.3x
  if (btn) btn.textContent = (Number.isInteger(speed) ? speed.toFixed(1) : String(speed)) + 'x';

  document.querySelectorAll('#speedControlMenu li').forEach(li => {
    if (parseFloat(li.dataset.speed) === parseFloat(speed)) {
      li.classList.add('active');
    } else {
      li.classList.remove('active');
    }
  });
}

function applyPlaybackSpeedAndPitch(audioElement) {
  if (audioElement) {
    if (audioElement.dataset && audioElement.dataset.keepNormalSpeed === 'true') {
      audioElement.playbackRate = 1.0;
      return;
    }
    audioElement.playbackRate = g_playbackSpeed;
    if ('preservesPitch' in audioElement) {
      audioElement.preservesPitch = true;
    }
  }
}

function applyGlobalSpeedToAudioElements() {
  if (currentAudio) {
    applyPlaybackSpeedAndPitch(currentAudio);
  }
  if (isSingleWordLooping) {
    if (singleLoopingAudio.word) applyPlaybackSpeedAndPitch(singleLoopingAudio.word);
    if (singleLoopingAudio.sentence) applyPlaybackSpeedAndPitch(singleLoopingAudio.sentence);
  }
}

function setupPlaybackSpeedControls() {
  loadPlaybackSpeedForCurrentLevel();

  const btn = document.getElementById('speedControlBtn');
  const menu = document.getElementById('speedControlMenu');

  if (btn && menu) {
    btn.onclick = function(e) {
      e.stopPropagation();
      const isHidden = menu.style.display === 'none';
      menu.style.display = isHidden ? 'flex' : 'none';
      btn.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
    };

    document.addEventListener('click', function closeMenuOutside(e) {
      if (!menu.contains(e.target) && e.target !== btn) {
        menu.style.display = 'none';
        btn.setAttribute('aria-expanded', 'false');
      }
    });

    menu.onclick = function(e) {
      if (e.target.tagName === 'LI') {
        const newSpeed = parseFloat(e.target.dataset.speed);
        if (isNaN(newSpeed) || newSpeed < 0.5 || newSpeed > 3.0) return;
        // 記住這個腔級最新个設定（摎基準無共樣就自動新增），下擺開這個腔級會自動套用
        autoRecordAudioProfile(newSpeed, getGlobalRepeatCount());
        g_playbackSpeed = newSpeed;

        updateSpeedMenuUI(newSpeed);
        applyGlobalSpeedToAudioElements();

        menu.style.display = 'none';
      }
    };
  }
}


function formatSpeedLabel(speed) {
  return (Number.isInteger(speed) ? speed.toFixed(1) : String(speed)) + 'x';
}

// 設定頁个「腔級播放設定」：新增／編輯／刪除
function setupAudioProfilesUI() {
  const accentSel = document.getElementById('audioProfileAccent');
  const levelSel = document.getElementById('audioProfileLevel');
  const speedSel = document.getElementById('audioProfileSpeed');
  const repeatSel = document.getElementById('audioProfileRepeat');
  const saveBtn = document.getElementById('audioProfileSaveBtn');
  const list = document.getElementById('audioProfileList');
  if (!accentSel || !levelSel || !speedSel || !repeatSel || !saveBtn || !list) return;

  const levelEntries = [
    ...Object.keys(LEVEL_INFO).map((k) => [k, LEVEL_INFO[k].級名]),
    ['外', '外來語'],
  ];
  const levelNameMap = {
    ...Object.fromEntries(levelEntries),
    外來: '外來語',
  };

  accentSel.innerHTML = Object.keys(ACCENT_INFO)
    .map((k) => `<option value="${k}">${ACCENT_INFO[k].腔名}</option>`)
    .join('');
  levelSel.innerHTML = levelEntries
    .map(([k, name]) => `<option value="${k}">${name}</option>`)
    .join('');
  speedSel.innerHTML = [0.5, 0.75, 1.0, 1.25, 1.5, 2.0, 3.0]
    .map((v) => `<option value="${v}">${formatSpeedLabel(v)}</option>`)
    .join('');
  speedSel.value = '1';
  repeatSel.innerHTML = [1, 2, 3].map((v) => `<option value="${v}">${v} 擺</option>`).join('');

  function render() {
    const all = readAudioProfiles();
    const keys = Object.keys(all).filter((k) => getAudioProfile(k));
    list.innerHTML = '';
    if (keys.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'audio-profile-empty';
      empty.textContent = '還無設定。無設定个腔級照原本个播放速度摎擺數。';
      list.appendChild(empty);
      return;
    }
    keys.forEach((k) => {
      const p = getAudioProfile(k);
      const li = document.createElement('li');
      li.className = 'audio-profile-item';
      const label = document.createElement('span');
      label.className = 'audio-profile-label';
      const accent = ACCENT_INFO[k[0]];
      const rawLvl = k.substring(1);
      const levelName = levelNameMap[rawLvl] || rawLvl;
      label.textContent = `${accent ? accent.腔名 : k[0]}${levelName}　${formatSpeedLabel(p.speed)}　${p.repeat} 擺`;
      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'audio-profile-btn';
      editBtn.textContent = '編輯';
      editBtn.addEventListener('click', () => {
        accentSel.value = k[0];
        levelSel.value = k.substring(1);
        speedSel.value = String(p.speed);
        repeatSel.value = String(p.repeat);
        saveBtn.textContent = '更新';
      });
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'audio-profile-btn audio-profile-btn-danger';
      delBtn.textContent = '刪除';
      delBtn.addEventListener('click', () => {
        deleteAudioProfile(k, true);
        render();
        refreshAudioProfileInPlayer();
      });
      li.append(label, editBtn, delBtn);
      list.appendChild(li);
    });
  }

  // 設定變動後，若正在播个就係這個腔級，即時套用新設定
  function refreshAudioProfileInPlayer() {
    loadPlaybackSpeedForCurrentLevel();
    applyGlobalSpeedToAudioElements();
    updateRepeatControlState();
  }

  saveBtn.addEventListener('click', () => {
    const key = accentSel.value + levelSel.value;
    if (saveAudioProfile(key, speedSel.value, repeatSel.value, true)) {
      saveBtn.textContent = '新增';
      render();
      refreshAudioProfileInPlayer();
      trackEvent('save', 'AudioProfile', key);
    }
  });

  // 選著已有設定个腔級，按鈕就變成「更新」
  const syncSaveLabel = () => {
    saveBtn.textContent = getAudioProfile(accentSel.value + levelSel.value) ? '更新' : '新增';
  };
  accentSel.addEventListener('change', syncSaveLabel);
  levelSel.addEventListener('change', syncSaveLabel);

  // 雲端同步拉下新設定，重畫清單摎套用
  window.addEventListener('hakkaAudioProfilesChanged', () => {
    render();
    refreshAudioProfileInPlayer();
  });

  render();
}

function updateRepeatMenuUI(repeatCount) {
  const btn = document.getElementById('repeatControlBtn');
  if (btn) btn.textContent = repeatCount + '擺';

  document.querySelectorAll('#repeatControlMenu li').forEach(li => {
    if (parseInt(li.dataset.repeat, 10) === parseInt(repeatCount, 10)) {
      li.classList.add('active');
    } else {
      li.classList.remove('active');
    }
  });
}

function updateRepeatControlState() {
  const btn = document.getElementById('repeatControlBtn');
  if (btn) {
    if (isSingleWordLooping) {
      btn.disabled = true;
      btn.setAttribute('disabled', 'true');
      btn.style.opacity = '0.5';
      btn.style.cursor = 'not-allowed';
      btn.title = '單詞循環中，毋使設定播放次數';
    } else {
      btn.disabled = false;
      btn.removeAttribute('disabled');
      btn.style.opacity = '1';
      btn.style.cursor = 'pointer';
      btn.title = '每詞播放幾擺';

      // Update UI to reflect current global setting or default
      const count = getGlobalRepeatCount();
      updateRepeatMenuUI(count);
    }
  }
}

// 無腔級設定時个基準擺數
function getBaseRepeatCount() {
  if (g_currentDialectInfo && g_currentDialectInfo.級 === '高') {
    return getCertAdvancedRepeatCount();
  }
  const val = parseInt(localStorage.getItem('globalRepeatCount') || '1', 10);
  if (isNaN(val) || val < 1) return 1;
  if (val > 3) return 3;
  return val;
}

function getGlobalRepeatCount() {
  const profile = getAudioProfile(getCurrentAudioProfileKey());
  return profile ? profile.repeat : getBaseRepeatCount();
}

// 使用者在播放面板改速度／擺數：直接明確記入這個腔級个設定並立即觸發雲端同步，
// 毋再拿各裝置不同步个基準值（certAdvancedRepeatCount／playbackSpeed／globalRepeatCount）去判定冗餘或刪除，
// 避免 A 裝置選 1.0x／2 擺（或 1.0x／1 擺）時無寫入或發送 tombstone，害 B 裝置退回自家舊本機設定。
function autoRecordAudioProfile(speed, repeat) {
  const key = getCurrentAudioProfileKey();
  if (!key) return;
  saveAudioProfile(key, speed, repeat, true);
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent('hakkaAudioProfilesChanged'));
}

function setupRepeatControls() {
  const btn = document.getElementById('repeatControlBtn');
  const menu = document.getElementById('repeatControlMenu');

  if (btn && menu) {
    btn.onclick = function(e) {
      if (btn.disabled) return;
      e.stopPropagation();
      const isHidden = menu.style.display === 'none';
      menu.style.display = isHidden ? 'flex' : 'none';
      btn.setAttribute('aria-expanded', isHidden ? 'true' : 'false');
    };

    document.addEventListener('click', function closeRepeatMenuOutside(e) {
      if (!menu.contains(e.target) && e.target !== btn) {
        menu.style.display = 'none';
        btn.setAttribute('aria-expanded', 'false');
      }
    });

    menu.onclick = function(e) {
      if (e.target.tagName === 'LI') {
        const newRepeat = parseInt(e.target.dataset.repeat, 10);

        // 記住這個腔級最新个設定（摎基準無共樣就自動新增）
        autoRecordAudioProfile(g_playbackSpeed, newRepeat);

        updateRepeatMenuUI(newRepeat);
        menu.style.display = 'none';
        btn.setAttribute('aria-expanded', 'false');
      }
    };
  }
}

/**
 * 浮動控制列上緣个進度條（CSS 在 style.css `#newAudioControlsPanel::after`，用 transform 縮放，毋傷 GPU）。
 * ratio：0～1。
 */
function setAudioProgress(ratio) {
  const panel = document.getElementById('newAudioControlsPanel');
  if (!panel) return;
  const r = Number.isFinite(ratio) ? Math.min(1, Math.max(0, ratio)) : 0;
  panel.style.setProperty('--audio-progress', r.toFixed(4));
}

/** 進度條長度＝控制列「毋含圓角」个平直段：左右各縮進實際圓角半徑（min(50px, 高度/2)）。 */
function updateAudioProgressInset() {
  const panel = document.getElementById('newAudioControlsPanel');
  if (!panel || panel.style.display === 'none') return;
  const radius = Math.min(50, panel.offsetHeight / 2);
  panel.style.setProperty('--bar-inset', `${radius}px`);
}

function updateNewAudioControlsVisibility() {
  // 蝸牛殼紋鈕淨在自動放送排程中顯示（暫停時繼續顯示，停止時才隱藏）；樣式見 style.css
  document.body.classList.toggle(
    'autoplay-session',
    Boolean(isPlaying || isPaused || isSingleWordLooping),
  );
  const panel = document.getElementById('newAudioControlsPanel');
  if (panel) {
    if (isPlaying || isPaused || isSingleWordLooping) {
      const placeholder = document.getElementById('audioControlsPlaceholder');
      if (placeholder && !placeholder.querySelector('#pauseResumeBtn') && typeof window.setupPlaybackControls === 'function') {
        window.setupPlaybackControls();
      }
      panel.style.display = 'flex';
      document.body.classList.add('audio-panel-visible');
      updateAudioProgressInset();
      // 切換級別後，速度愛換成該級別个記憶值
      loadPlaybackSpeedForCurrentLevel();
      applyGlobalSpeedToAudioElements();
      updateRepeatControlState();
      updateReturnButtonVisibility();
      updateLoopCategoryButtonVisibility();
    } else {
      panel.style.display = 'none';
      document.body.classList.remove('audio-panel-visible');
      setAudioProgress(0);
    }
  }
}

function initializeAppUI() {
  // All the original code from DOMContentLoaded goes here
  setupPlaybackSpeedControls();
  setupRepeatControls();
  // 分享／複製文字用个站名，排在腔調名前背（例：客源翠四縣）
  const SHARE_SITE_NAME = '客源翠';
  console.log('Initializing UI...');

  function updateAppTitles() {
    const userNameRaw = localStorage.getItem('hakkaUserName') || '';
    const userLocationRaw = localStorage.getItem('hakkaUserLocation') || '';
    
    const userName = userNameRaw.trim();
    const userLocation = userLocationRaw.trim();
    
    let defaultSubtitle = '你个客援隊／客研隊。詞典+分類學習';
    let defaultGameTitle = '客源翠學習遊戲';
    
    if (userName) {
      const locationPrefix = userLocation ? `${userLocation}个` : '';
      
      const mainSubtitle = document.getElementById('mainSubtitle');
      if (mainSubtitle) {
        mainSubtitle.textContent = `${userName}个客援隊／客研隊。詞典+分類學習`;
      }
      
      const gameModalTitle = document.getElementById('gameModalTitle');
      if (gameModalTitle) {
        gameModalTitle.textContent = `${userName}个挑戰競技場`;
      }
      
      const statsModalTitle = document.getElementById('statsModalTitle');
      if (statsModalTitle) {
        statsModalTitle.textContent = `${locationPrefix}${userName}，客話戰績回顧`;
      }
    } else {
      const mainSubtitle = document.getElementById('mainSubtitle');
      if (mainSubtitle) mainSubtitle.textContent = defaultSubtitle;
      
      const gameModalTitle = document.getElementById('gameModalTitle');
      if (gameModalTitle) gameModalTitle.textContent = defaultGameTitle;
      
      const statsModalTitle = document.getElementById('statsModalTitle');
      if (statsModalTitle) statsModalTitle.textContent = '學習戰績面板';
    }
    // 庭院標題摎使用者名仔連動
    if (window.hakfaGarden && typeof window.hakfaGarden.refresh === 'function') {
      window.hakfaGarden.refresh();
    }
  }

  // 暴露給全域以便設定視窗儲存後呼叫
  window.updateAppTitles = updateAppTitles;
  updateAppTitles();

  if (isMobileDevice()) {
    document.body.classList.add('mobile-device');
  }

  /**
   * 從資料陣列中尋找與 strippedCat 匹配的完整分類名稱。
   * @param {string} strippedCat - 不含數字前綴的分類名稱 (如 "人體與醫療")
   * @param {Array} dataArray - 詞彙資料陣列
   * @returns {string} - 完整的分類名稱 (如 "01人體與醫療")
   */
  function getFullOfficialCategoryName(strippedCat, dataArray) {
    if (!dataArray || !Array.isArray(dataArray)) return strippedCat;
    const item = dataArray.find(
      (line) => line.分類 && line.分類.replace(/^\d+/, '') === strippedCat,
    );
    return item ? item.分類 : strippedCat;
  }

  function updateLastCenteredRow() {
    if (isRepositioning || isLoadingMoreItems) return;

    const table = document.getElementById('category-table');
    if (!table || (isPlaying && !isPaused)) {
      lastCenteredRow = null;
      return;
    }
    const rows = Array.from(table.querySelectorAll('tbody tr'));
    if (rows.length === 0) {
      lastCenteredRow = null;
      return;
    }

    const viewportCenterY = window.innerHeight / 2;
    let closestRow = null;
    let smallestDistance = Infinity;

    for (const row of rows) {
      const rect = row.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) continue;

      const rowCenterY = rect.top + rect.height / 2;
      const distance = Math.abs(viewportCenterY - rowCenterY);

      if (distance < smallestDistance) {
        smallestDistance = distance;
        closestRow = row;
      }
    }

    if (closestRow) {
      lastCenteredRow = closestRow;
    }
  }

  const DEBOUNCE_UPDATE_CENTERED_ROW_MS = 100;
  const DEBOUNCE_REPOSITION_ACTIONS_MS = 150;
  const REPOSITION_FLAG_RESET_DELAY_MS = 300;
  const VIEWPORT_HEIGHT_JITTER_PX = 100; // 高度變動 ≤ 呢个值視為網址列收放

  const debouncedUpdateLastCenteredRow = debounce(
    updateLastCenteredRow,
    DEBOUNCE_UPDATE_CENTERED_ROW_MS,
  );

  const debouncedRepositionActions = debounce(() => {
    // Read and reset the flag inside the debounced function
    const shouldScrollToCenter = g_pendingScrollToCenter;
    g_pendingScrollToCenter = false;

    // This contains the actual logic, which is debounced.
    // Defer the scrolling to prevent race conditions with layout reflow.
    setTimeout(() => {
      if (isPlaying && !isPaused) {
        const nowPlayingRow = document.getElementById('nowPlaying');
        if (nowPlayingRow) {
          nowPlayingRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else if (shouldScrollToCenter) {
        // 暫停時：使用者暫停後有捲過就以畫面中央該列為準；無捲過（lastCenteredRow 為 null，
        // 因為放送中每擺 scroll 都會清掉）就退到暫停个該列（#nowPlaying 暫停時猶原在）。
        const pausedRow = document.getElementById('nowPlaying');
        const target =
          lastCenteredRow && document.body.contains(lastCenteredRow)
            ? lastCenteredRow
            : isPlaying && isPaused
              ? pausedRow
              : null;
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 0);

    // Re-run the original layout adjustment logic
    const contentContainer = document.getElementById('generated');
    if (contentContainer) {
      adjustAllRubyFontSizes(contentContainer);
    }
    const rubies = document.querySelectorAll('ruby');
    rubies.forEach((ruby) => {
      const rt = ruby.querySelector('rt');
      if (rt) {
        if (rt.offsetWidth > ruby.offsetWidth) {
          const scale = ruby.offsetWidth / rt.offsetWidth;
          rt.style.transform = `scaleX(${scale * 0.95})`;
          rt.style.transformOrigin = 'left';
        } else {
          rt.style.transform = 'none';
        }
      }
    });
    adjustHeaderFontSizeOnOverflow();
    adjustResultsSummaryFontSize();
    if (activeSelectionPopup) {
      const popupEl = document.getElementById('selectionPopup');
      if (popupEl && popupEl.style.display === 'block') {
        let rectToUse = null;
        if (
          lastAnchorElementForPopup &&
          document.body.contains(lastAnchorElementForPopup)
        ) {
          rectToUse = lastAnchorElementForPopup.getBoundingClientRect();
        } else if (lastRectForPopupPositioning) {
          rectToUse = lastRectForPopupPositioning;
        }

        if (rectToUse) {
          requestAnimationFrame(() => {
            setTimeout(() => {
              if (
                lastAnchorElementForPopup &&
                !document.body.contains(lastAnchorElementForPopup)
              ) {
                return;
              }
              let currentRect = rectToUse;
              if (
                lastAnchorElementForPopup &&
                document.body.contains(lastAnchorElementForPopup)
              ) {
                currentRect = lastAnchorElementForPopup.getBoundingClientRect();
              }
              updatePopupPosition(popupEl, currentRect);
            }, DEBOUNCE_UPDATE_CENTERED_ROW_MS);
          });
        }
      }
    }

    // 注意：這 300 毫秒个延遲係一隻經驗值，用來等「滑溜捲動」動畫做核。假使動畫時間較長，恁樣做可能會無罅穩當。
    setTimeout(() => {
      isRepositioning = false;
    }, REPOSITION_FLAG_RESET_DELAY_MS);
  }, DEBOUNCE_REPOSITION_ACTIONS_MS);

  function repositionViewport(options = {}) {
    if (g_isAccordionScrolling) return;

    let shouldScroll = false;
    const currentWidth = window.innerWidth;
    const currentHeight = window.innerHeight;

    if (options.fromRender) {
      if (!options.noScroll) {
        shouldScroll = true;
      }
    } else {
      const timeSinceLastRender = Date.now() - g_lastRenderTime;

      // Only scroll to center if:
      // 1. Width changed (device rotation, desktop window resize)
      // 2. OR it's been triggered by layout shift that isn't a direct resize event (e.g. font size change)
      // AND it's not immediately after a render (to prevent interference with auto play)
      // We explicitly IGNORE height-only changes on mobile (address bar hiding/showing).
      if (timeSinceLastRender > 500) {
        // 要忽略个情況：寬度無變、高度只小幅變動（手機網址列收放）
        const heightOnlySmallChange =
          currentWidth === lastViewportWidth &&
          currentHeight !== lastViewportHeight &&
          Math.abs(currentHeight - lastViewportHeight) <=
            VIEWPORT_HEIGHT_JITTER_PX;
        shouldScroll = !heightOnlySmallChange;
      }
    }

    // Always update these baselines to accurately measure the *next* resize delta
    lastViewportWidth = currentWidth;
    lastViewportHeight = currentHeight;

    if (shouldScroll) {
      g_pendingScrollToCenter = true;
    }

    isRepositioning = true;
    debouncedRepositionActions();
  }

  let successfullyLoadedFromUrl = false;

  const resultsSummaryContainer = document.getElementById('results-summary');
  const summaryTextContent = document.getElementById('summary-text-content');
  const copyUrlBtn = document.getElementById('copyUrlBtn');

  if (copyUrlBtn) {
    // 撳鈕預設个 icon HTML，在 handler 外背存做常數。
    // 另外用一隻同步旗標檔重入：navigator.clipboard.writeText() 到
    // showCopySuccess() 中間有一節無同步个空檔，該時 copyUrlBtn.disabled
    // 都吂設做 true，若在該節再撳一擺，第二擺个 showCopySuccess() 會將
    // 頭擺已經改做个打勾圖示錯認做「原本个圖示」存起來，setTimeout 還原
    // 時就會卡在打勾圖示轉毋轉去。isCopying 在點下去該下就同步設 true，
    // 恰好無恁个空檔。
    const defaultIconHTML = copyUrlBtn.innerHTML;
    let isCopying = false;

    copyUrlBtn.addEventListener('click', () => {
      if (isCopying) return;
      isCopying = true;
      let currentUrl = window.location.href;
      // 美濃腔開等就帶 mn=1，無開就摒掉，毋會留著舊 mn
      const urlObj = new URL(currentUrl);
      if (isMeinungFillEnabled()) {
        urlObj.searchParams.set('mn', '1');
      } else {
        urlObj.searchParams.delete('mn');
      }
      currentUrl = urlObj.toString();
      // 複製个內容：摘要文字換行後再擺網址。
      // 來源用 dataset.shareText —— 佢係專門為著分享做个版本，
      // 腔調名前背有加站名（例：（客源翠四縣）），畫面頂高个摘要毋使恁長。
      // 退轉去用 originalText，係因為 adjustResultsSummaryFontSize() 會將
      // 忒長个摘要改寫做兩行（line1 + <br> + line2.trim()），
      // originalText 正係無經過改寫个原始值。
      const summaryLine = summaryTextContent
        ? (
            summaryTextContent.dataset.shareText ||
            summaryTextContent.dataset.originalText ||
            summaryTextContent.textContent ||
            ''
          ).trim()
        : '';
      const textToCopy = summaryLine
        ? `${summaryLine}\n${currentUrl}`
        : currentUrl;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(textToCopy).then(showCopySuccess).catch(fallbackCopy);
      } else {
        fallbackCopy();
      }

      function fallbackCopy() {
        const textarea = document.createElement('textarea');
        textarea.value = textToCopy;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        try {
          document.execCommand('copy');
          showCopySuccess();
        } catch (err) {
          console.error('複製失敗:', err);
          isCopying = false; // 複製失敗，將旗標放轉來，毋使卡核撳鈕
        } finally {
          document.body.removeChild(textarea);
        }
      }

      function showCopySuccess() {
        copyUrlBtn.innerHTML = '<i class="fas fa-check"></i>';
        copyUrlBtn.disabled = true;
        setTimeout(() => {
          copyUrlBtn.innerHTML = defaultIconHTML;
          copyUrlBtn.disabled = false;
          isCopying = false;
        }, 1500);
      }
    });
  }
  const searchContainer = document.getElementById('search-container');
  const searchInput = document.getElementById('search-input');
  const searchPopup = document.getElementById('search-popup');
  const searchDialectRadios = document.querySelectorAll(
    '#search-popup input[name="dialect"]',
  );
  const searchModeRadios = document.querySelectorAll(
    '#search-popup input[name="search-mode"]',
  );
  const progressDropdown = document.getElementById('progressDropdown');
  const progressDetailsSpan = document.getElementById('progressDetails');
  const contentContainer = document.getElementById('generated');
  const header = document.getElementById('header');
  const backToTopButton = document.getElementById('backToTopBtn');
  const autoplayModal = document.getElementById('autoplayModal');
  const modalContent = autoplayModal
    ? autoplayModal.querySelector('.modal-content')
    : null;
  const dialectLevelLinks = document.querySelectorAll('.dialect a');
  const selectionPopup = document.getElementById('selectionPopup');
  const selectionPopupBackdrop = document.getElementById(
    'selectionPopupBackdrop',
  );
  const selectionPopupContent = document.getElementById(
    'selectionPopupContent',
  );
  const selectionPopupCloseBtn = document.getElementById(
    'selectionPopupCloseBtn',
  );
  const infoButton = document.getElementById('infoButton');
  const infoModal = document.getElementById('infoModal');
  const infoModalCloseBtn = document.getElementById('infoModalCloseBtn');
  const statsModalBtn = document.getElementById('statsModalBtn');
  const statsModal = document.getElementById('statsModal');
  const statsModalCloseBtn = document.getElementById('statsCloseBtn'); // HTML 的 id 是 statsCloseBtn，非 statsModalCloseBtn
  const romanizerContainer = document.getElementById('romanizerContainer');
  const dailyWordBtn = document.getElementById('dailyWordBtn');
  const dailyWordModal = document.getElementById('dailyWordModal');
  const dailyCloseBtn = document.getElementById('dailyCloseBtn');
  initializeCloudSync(); // <-- 【新增】初始化雲端同步

  // All data variables from the included JS files
  const allData = {
    四縣: [
      window['四基'],
      window['四初'],
      window['四中'],
      window['四中高'],
      window['四高'],
    ],
    南四縣: [
      window['四基'],
      window['四初'],
      window['四中'],
      window['四中高'],
      window['四高'],
    ],
    海陸: [
      window['海基'],
      window['海初'],
      window['海中'],
      window['海中高'],
      window['海高'],
    ],
    大埔: [
      window['大基'],
      window['大初'],
      window['大中'],
      window['大中高'],
      window['大高'],
    ],
    饒平: [
      window['平基'],
      window['平初'],
      window['平中'],
      window['平中高'],
      window['平高'],
    ],
    詔安: [
      window['安基'],
      window['安初'],
      window['安中'],
      window['安中高'],
      window['安高'],
    ],
  };

  // --- 新增：教典資料 ---
  const gipData = {
    四縣: window['教典四'],
    海陸: window['教典海'],
    大埔: window['教典大'],
    饒平: window['教典平'],
    詔安: window['教典安'],
    南四縣: window['教典南'],
  };

  // --- 客源翠補字典 ---
  const suppData = {
    四縣: window['補字典四'],
    海陸: window['補字典海'],
    大埔: window['補字典大'],
    饒平: window['補字典平'],
    詔安: window['補字典安'],
    南四縣: window['補字典南'],
  };

  // --- 愛灣語加詞（人工加个字詞，教典、認證未收） ---
  const curatedData = {
    四縣: window['愛灣語加詞四'],
    海陸: window['愛灣語加詞海'],
    大埔: window['愛灣語加詞大'],
    饒平: window['愛灣語加詞平'],
    詔安: window['愛灣語加詞安'],
    南四縣: window['愛灣語加詞南'],
  };

  // --- 客委會《客語外來語》（LW） ---
  const LOANWORDS_STORAGE_KEY = 'showLoanwordsData';
  function isLoanwordsEnabled() {
    try {
      return localStorage.getItem(LOANWORDS_STORAGE_KEY) === 'true';
    } catch (e) {
      return false;
    }
  }
  function applyLoanwordsVisibility(enabled) {
    const lwRow = document.getElementById('lwDialectRow');
    if (lwRow) {
      lwRow.style.display = enabled ? '' : 'none';
    }
    const toggle = document.getElementById('showLoanwordsToggle');
    if (toggle) {
      toggle.checked = !!enabled;
    }
  }
  window.isLoanwordsEnabled = isLoanwordsEnabled;
  window.applyLoanwordsVisibility = applyLoanwordsVisibility;

  const lwData = {
    四縣: window['四外'],
    海陸: window['海外'],
    大埔: window['大外'],
    饒平: window['平外'],
    詔安: window['安外'],
  };

  function updateProgressDropdown() {
    const progressDropdown = document.getElementById('progressDropdown');
    const progressDetailsSpan = document.getElementById('progressDetails');

    if (!progressDropdown) return;

    const previousValue = progressDropdown.value;

    let bookmarks = JSON.parse(localStorage.getItem('hakkaBookmarks')) || [];
    const deduped = deduplicateBookmarks(bookmarks);
    if (deduped.length !== bookmarks.length) {
      bookmarks = deduped;
      localStorage.setItem('hakkaBookmarks', JSON.stringify(bookmarks));
    }

    progressDropdown.innerHTML =
      '<option selected disabled>認證詞彙進度擇單</option>';
    if (bookmarks.length === 0 && progressDetailsSpan) {
      progressDetailsSpan.textContent = '';
    }

    bookmarks.forEach((bookmark, index) => {
      const option = document.createElement('option');
      const filterPrefix = getFilterPrefix(bookmark.filter);
      if (bookmark.isLevelFinished) {
        option.textContent = `${filterPrefix}${bookmark.tableName}全部放送煞，重新開始？`;
      } else {
        let displayCat = bookmark.cat;
        const dataVar = mapTableNameToDataVar(bookmark.tableName);
        if (dataVar && window[dataVar] && window[dataVar].content) {
          const fullCat = getFullOfficialCategoryName(
            bookmark.cat,
            window[dataVar].content,
          );
          displayCat = formatCategoryLabel(fullCat);
        }
        option.textContent = `${filterPrefix}${bookmark.tableName} - ${displayCat} - #${bookmark.rowId} (${bookmark.percentage}%)`;
      }
      option.value =
        bookmark.tableName +
        '||' +
        bookmark.cat +
        '||' +
        (bookmark.filter || 'all');
      progressDropdown.appendChild(option);
    });

    let valueToSelect = null;
    if (g_currentDialectInfo && g_currentCategory) {
      const currentExpectedValue =
        g_currentDialectInfo.fullLvlName +
        '||' +
        g_currentCategory +
        '||' +
        (currentFamiliarityFilter || 'all');
      if (progressDropdown.querySelector(`option[value="${currentExpectedValue}"]`)) {
        valueToSelect = currentExpectedValue;
      }
    }
    if (!valueToSelect && previousValue && previousValue !== '認證詞彙進度擇單' && previousValue !== '進度擇單' && previousValue !== '擇進前个進度') {
      if (progressDropdown.querySelector(`option[value="${previousValue}"]`)) {
        valueToSelect = previousValue;
      }
    }

    if (valueToSelect) {
      const selectedBookmark = bookmarks.find(
        (bm) =>
          bm.tableName +
            '||' +
            bm.cat +
            '||' +
            (bm.filter || 'all') ===
          valueToSelect,
      );
      if (selectedBookmark && progressDetailsSpan) {
        let baseURL = '';
        if (window.location.protocol === 'file:') {
          baseURL = window.location.href.substring(
            0,
            window.location.href.lastIndexOf('/') + 1,
          );
        } else {
          let path = window.location.pathname;
          baseURL =
            window.location.origin +
            path.substring(0, path.lastIndexOf('/') + 1);
          if (!baseURL.endsWith('/')) {
            baseURL += '/';
          }
        }

        const dialectLevelCodes = extractDialectLevelCodes(
          selectedBookmark.tableName,
        );
        if (dialectLevelCodes) {
          let shareURL = `${baseURL}?dialect=${dialectLevelCodes.dialect}&level=${dialectLevelCodes.level}&category=${selectedBookmark.cat}&row=${selectedBookmark.rowId}`;
          if (selectedBookmark.filter && selectedBookmark.filter !== 'all') {
            shareURL += `&filter=${encodeURIComponent(selectedBookmark.filter)}`;
          }
          const linkElement = document.createElement('a');
          linkElement.href = shareURL;
          linkElement.textContent = `#${selectedBookmark.rowId} (${selectedBookmark.percentage}%)`;
          linkElement.style.marginLeft = '5px';
          progressDetailsSpan.innerHTML = '';
          progressDetailsSpan.appendChild(linkElement);
        } else {
          progressDetailsSpan.textContent = `#${selectedBookmark.rowId} (${selectedBookmark.percentage}%)`;
        }
      }
    }
    // 選單外觀常駐顯示「認證詞彙進度擇單」，不被長書籤名稱佔據狹小手機空間
    progressDropdown.selectedIndex = 0;
    setTimeout(adjustHeaderFontSizeOnOverflow, 0);
  }

  // 【新增】將 updateProgressDropdown 暴露到全域，讓 cloud-sync.js 能存取
  window.updateProgressDropdown = updateProgressDropdown;

  /**
   * 去重清洗書籤清單：確保同表格 + 同過濾模式只保留最新一筆進度
   */
  function deduplicateBookmarks(bookmarks) {
    if (!Array.isArray(bookmarks)) return [];
    const seen = new Set();
    const result = [];
    for (const bm of bookmarks) {
      const key = `${bm.tableName}||${bm.filter || 'all'}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push(bm);
      }
    }
    return result;
  }

  function saveBookmark(
    rowId,
    percentage,
    category,
    tableName,
    isPlayingContext = false,
    isLevelFinished = false,
    restartCat = null,
  ) {
    let bookmarks = JSON.parse(localStorage.getItem('hakkaBookmarks')) || [];
    bookmarks = deduplicateBookmarks(bookmarks);

    const targetFilter = currentFamiliarityFilter || 'all';
    const newBookmark = {
      rowId: rowId,
      percentage: percentage,
      cat: category,
      tableName: tableName,
      timestamp: Date.now(),
      isLevelFinished: isLevelFinished,
      restartCat: restartCat,
      filter: targetFilter,
    };

    // 1. 移除同表格同 filter 的所有舊紀錄（確保同腔級同模式永遠只保留最新一筆進度，不會殘留舊類別）
    bookmarks = bookmarks.filter(
      (bm) =>
        !(
          bm.tableName === newBookmark.tableName &&
          (bm.filter || 'all') === targetFilter
        ),
    );

    // 2. 將新紀錄加到最前面
    bookmarks.unshift(newBookmark);

    // 3. 全域上限 15 筆：若超過 15 筆，移除最舊的一筆
    while (bookmarks.length > 15) {
      bookmarks.pop();
    }

    // 4. 儲存更新後的紀錄
    localStorage.setItem('hakkaBookmarks', JSON.stringify(bookmarks));

    // 4.5 【新增】觸發雲端同步
    if (typeof triggerCloudSync === 'function') {
      triggerCloudSync();
    }

    // 5. 更新下拉選單 UI
    updateProgressDropdown();

    // 6. 更新進度詳情連結 (採用新版清晰的邏輯)
    const progressDetailsSpan = document.getElementById('progressDetails');
    if (progressDetailsSpan) {
      let baseURL = '';
      if (window.location.protocol === 'file:') {
        baseURL = window.location.href.substring(
          0,
          window.location.href.lastIndexOf('/') + 1,
        );
      } else {
        let path = window.location.pathname;
        baseURL =
          window.location.origin + path.substring(0, path.lastIndexOf('/') + 1);
        if (!baseURL.endsWith('/')) {
          baseURL += '/';
        }
      }

      const dialectLevelCodes = extractDialectLevelCodes(tableName);
      if (dialectLevelCodes) {
        let shareURL = `${baseURL}?dialect=${dialectLevelCodes.dialect}&level=${dialectLevelCodes.level}&category=${category}&row=${rowId}`;
        const currentFilter = newBookmark.filter || currentFamiliarityFilter || 'all';
        if (currentFilter && currentFilter !== 'all') {
          shareURL += `&filter=${encodeURIComponent(currentFilter)}`;
        }
        const linkElement = document.createElement('a');
        linkElement.href = shareURL;
        linkElement.textContent = `#${rowId} (${percentage}%)`;
        linkElement.style.marginLeft = '5px';
        progressDetailsSpan.innerHTML = '';
        progressDetailsSpan.appendChild(linkElement);
      } else {
        progressDetailsSpan.textContent = `#${rowId} (${percentage}%)`;
        console.error(
          'Could not generate share link for bookmark; tableName invalid:',
          tableName,
        );
      }
    }
  }

  /**
   * 隨模式切換、總數變動或手動操作，即時重算當前模式下的百分比並更新 UI
   */
  function syncProgressWithCurrentMode() {
    if (!g_currentCategory || !activeCategoryData || !g_currentDialectInfo) {
      updateProgressDropdown();
      return;
    }

    const totalRows = activeCategoryData.length;
    const currentTableName = g_currentDialectInfo.fullLvlName;

    if (totalRows === 0) {
      const progressDetailsSpan = document.getElementById('progressDetails');
      if (progressDetailsSpan) progressDetailsSpan.innerHTML = '';
      updateProgressDropdown();
      return;
    }

    // 【核心原則】只有在「正在播放（isPlaying）」的情境下，才隨播放行即時更新並儲存書籤
    if (isPlaying && currentAudioIndex >= 0 && currentAudioIndex < activeCategoryData.length) {
      const targetIndex = currentAudioIndex;
      const targetRowId = activeCategoryData[targetIndex].編號.split('-')[1];
      const paddedRowId = padRowIdForLegacy(targetRowId);
      const percentage = (((targetIndex + 1) / totalRows) * 100).toFixed(2);
      saveBookmark(
        paddedRowId,
        percentage,
        g_currentCategory,
        currentTableName,
        true,
      );
    } else {
      // 未在播放狀態（如切換過濾模式、瀏覽不同類別）：純更新 UI，絕對不主動寫入或覆寫任何書籤！
      updateProgressDropdown();
    }
  }

  function mapTableNameToDataVar(tableName) {
    if (!tableName) return null;
    let simplified = tableName.replace(/[級語]/g, '');
    const mapping = {
      四縣基礎: '四基',
      四縣初: '四初',
      四縣中: '四中',
      四縣中高: '四中高',
      四縣高: '四高',
      海陸基礎: '海基',
      海陸初: '海初',
      海陸中: '海中',
      海陸中高: '海中高',
      海陸高: '海高',
      大埔基礎: '大基',
      大埔初: '大初',
      大埔中: '大中',
      大埔中高: '大中高',
      大埔高: '大高',
      饒平基礎: '平基',
      饒平初: '平初',
      饒平中: '平中',
      饒平中高: '平中高',
      饒平高: '平高',
      詔安基礎: '安基',
      詔安初: '安初',
      詔安中: '安中',
      詔安中高: '安中高',
      詔安高: '安高',
      四縣外來: '四外',
      海陸外來: '海外',
      大埔外來: '大外',
      饒平外來: '平外',
      詔安外來: '安外',
      四縣教典: '教典四',
      南四縣教典: '教典南',
      海陸教典: '教典海',
      大埔教典: '教典大',
      饒平教典: '教典平',
      詔安教典: '教典安',
      四縣外來語: '四外',
      海陸外來語: '海外',
      大埔外來語: '大外',
      饒平外來語: '平外',
      詔安外來語: '安外',
    };
    return mapping[simplified] || null;
  }

  // --- 變調標示範例：開个時節查詞框摎結果區會收起來，離開時愛放轉來 ---
  function openSandhiShowcase() {
    const showcase = document.getElementById('sandhi-showcase');
    if (!showcase) return;
    showcase.style.display = 'block';
    searchContainer.style.display = 'none';
    contentContainer.style.display = 'none';
    const backBtn = document.getElementById('showcaseBackBtn');
    if (backBtn) {
      backBtn.hidden = false;
      backBtn.focus({ preventScroll: true }); // 原本个焦點在收起來个小窗裡肚，毋接會跌走
    }
    window.scrollTo({ top: 0, behavior: 'auto' }); // 範例表當長，滑溜捲會先看著中央一大段
  }

  function closeSandhiShowcase() {
    const showcase = document.getElementById('sandhi-showcase');
    if (!showcase || showcase.style.display === 'none') return false;
    showcase.style.display = 'none';
    searchContainer.style.display = '';
    contentContainer.style.display = '';
    const backBtn = document.getElementById('showcaseBackBtn');
    if (backBtn) backBtn.hidden = true;
    return true;
  }

  function performSearch(page = 1, itemsPerPage = 50, options = {}) {
    closeSandhiShowcase();
    const selectedDialect = document.querySelector(
      '#search-popup input[name="dialect"]:checked',
    ).value;
    let searchMode = document.querySelector(
      '#search-popup input[name="search-mode"]:checked',
    ).value;
    const keyword = searchInput.value.trim();

    // 拼音 regex 模式偵測：含 regex 元字元，且淨由拼音允許个字元（英數、空白、-'）＋元字元組成，
    // 無漢字、無變音符。用來對「客語標音_查詢」个數字調字串做 regex 比對，方便測變調（如 `.+53 .+53`）。
    const looksLikePhoneticRegex =
      keyword.length > 0 &&
      /[.^$*+?()[\]{}|\\]/.test(keyword) &&
      /^[a-z0-9\s.^$*+?()[\]{}|\\/'-]+$/i.test(keyword);

    if (
      keyword.length > 0 &&
      (isRomanizedHakka(keyword) || looksLikePhoneticRegex)
    ) {
      searchMode = '客話';
      const hakkaModeRadio = document.querySelector(
        'input[name="search-mode"][value="客話"]',
      );
      if (hakkaModeRadio) {
        hakkaModeRadio.checked = true;
      }
    }

    if (!keyword) {
      if (summaryTextContent) {
        summaryTextContent.textContent = '';
        summaryTextContent.dataset.originalText = '';
        summaryTextContent.dataset.shareText = '';
      }
      contentContainer.innerHTML =
        '<p style="text-align: center;">請輸入關鍵字</p>';
      updatePageTitle();
      updateResultsSummaryVisibility();
      return;
    }

    searchPopup.style.display = 'none';
    searchPopup.classList.remove('active');
    searchContainer.classList.remove('active');
    if (searchInput) {
      searchInput.setAttribute('aria-expanded', 'false');
      searchInput.blur();
    }

    const learningPanel = document.getElementById('learningSelectionPanel');
    if (learningPanel) {
      learningPanel.open = false;
    }

    currentActiveMainDialectName = selectedDialect;
    currentActiveDialectLevelFullName = '';

    const dialectCertData = allData[selectedDialect] || [];
    let combinedData = [];

    dialectCertData.forEach((level) => {
      if (level && level.content && Array.isArray(level.content)) {
        const levelData = level.content;
        levelData.forEach((item) => {
          item.sourceName = level.name;
          item.sourceType = 'cert';
        });
        combinedData = combinedData.concat(levelData);
      }
    });

    const gipDialectData = gipData[selectedDialect];
    if (
      gipDialectData &&
      gipDialectData.content &&
      Array.isArray(gipDialectData.content)
    ) {
      const gipParsedData = gipDialectData.content;
      gipParsedData.forEach((item) => {
        item.sourceName = gipDialectData.name;
        item.sourceType = 'gip';
      });
      combinedData = combinedData.concat(gipParsedData);
    }

    // 補字典無釋義，淨用客文查詞
    const suppDialectData = suppData[selectedDialect];
    if (
      searchMode === '客話' &&
      suppDialectData &&
      suppDialectData.content &&
      Array.isArray(suppDialectData.content)
    ) {
      const suppParsedData = suppDialectData.content;
      suppParsedData.forEach((item) => {
        item.sourceName = suppDialectData.name;
        item.sourceType = 'supp';
      });
      combinedData = combinedData.concat(suppParsedData);
    }

    // 愛灣語加詞有一句固定个說明，同補字典共樣淨用客文查詞
    const curatedDialectData = curatedData[selectedDialect];
    if (
      searchMode === '客話' &&
      curatedDialectData &&
      curatedDialectData.content &&
      Array.isArray(curatedDialectData.content)
    ) {
      const curatedParsedData = curatedDialectData.content;
      curatedParsedData.forEach((item) => {
        item.sourceName = curatedDialectData.name;
        item.sourceType = 'curated';
      });
      combinedData = combinedData.concat(curatedParsedData);
    }

    // 客委會《客語外來語》（LW）：需於設定開啟「顯示客委會外來語資料」才納入查詞
    const lwDialectData = lwData[selectedDialect];
    if (
      isLoanwordsEnabled() &&
      lwDialectData &&
      lwDialectData.content &&
      Array.isArray(lwDialectData.content)
    ) {
      const lwParsedData = lwDialectData.content;
      lwParsedData.forEach((item) => {
        item.sourceName = lwDialectData.name;
        item.sourceType = 'loanwords';
      });
      combinedData = combinedData.concat(lwParsedData);
    }

    let results;
    let isToneFallback = false;
    if (searchMode === '客話') {
      const lowerCaseKeyword = keyword.toLowerCase();
      const parsedPinyin = convertPinyinQueryToNumeric(lowerCaseKeyword, selectedDialect);
      const precisePhoneticRegex = /^([a-z]+[0-9]+(\s+|$))+$/i;
      const targetNumericQuery = parsedPinyin.hasTone
        ? parsedPinyin.numericQuery.replace(/-/g, ' ').replace(/\s+/g, ' ').trim()
        : lowerCaseKeyword;

      if (parsedPinyin.hasTone) {
        if (precisePhoneticRegex.test(targetNumericQuery)) {
          results = combinedData
            .filter(
              (item) =>
                item['客語標音_查詢'] &&
                item['客語標音_查詢'].toLowerCase().includes(targetNumericQuery),
            )
            .map((item) => ({
              ...item,
              _match: { inPhonetics: true, isExact: true },
            }));
        } else {
          // 輸入帶調但無法對應任何合法數字調（如四縣入聲帶陽平調符）
          results = [];
        }

        // Fallback 機制：若帶調精確搜尋查無結果，自動降級為無調模糊搜尋，兼顧容錯
        if (results.length === 0 && parsedPinyin.baseQuery) {
          const fallbackBase = parsedPinyin.baseQuery.replace(/-/g, ' ').replace(/\s+/g, ' ').trim();
          results = combinedData
            .map((item) => {
              const inWord =
                item['客家語'] &&
                item['客家語'].toLowerCase().includes(lowerCaseKeyword);
              const normalizedPhonetics = normalizePhonetics(
                item['客語標音_查詢'] || '',
              );
              const inPhonetics = normalizedPhonetics.includes(fallbackBase);
              const inSentence =
                item['例句'] &&
                item['例句'].toLowerCase().includes(lowerCaseKeyword);

              if (inWord || inPhonetics || inSentence) {
                return {
                  ...item,
                  _match: { inWord, inPhonetics, inSentence, isExact: false, isToneFallback: true },
                };
              }
              return null;
            })
            .filter(Boolean);
          if (results.length > 0) {
            isToneFallback = true;
          }
        }
      } else if (precisePhoneticRegex.test(targetNumericQuery)) {
        results = combinedData
          .filter(
            (item) =>
              item['客語標音_查詢'] &&
              item['客語標音_查詢'].toLowerCase().includes(targetNumericQuery),
          )
          .map((item) => ({
            ...item,
            _match: { inPhonetics: true, isExact: true },
          }));
      } else if (looksLikePhoneticRegex) {
        // 拼音 regex 模式：對數字調字串「客語標音_查詢」做 regex 比對。
        let phoneticRegex = null;
        try {
          phoneticRegex = new RegExp(keyword, 'i');
        } catch (e) {
          phoneticRegex = null;
        }
        results = phoneticRegex
          ? combinedData
              .filter(
                (item) =>
                  item['客語標音_查詢'] &&
                  phoneticRegex.test(item['客語標音_查詢']),
              )
              .map((item) => ({
                ...item,
                _match: { inPhonetics: true, isExact: true },
              }))
          : [];
      } else {
        const normalizedKeyword = normalizePhonetics(lowerCaseKeyword);
        results = combinedData
          .map((item) => {
            const inWord =
              item['客家語'] &&
              item['客家語'].toLowerCase().includes(lowerCaseKeyword);
            const normalizedPhonetics = normalizePhonetics(
              item['客語標音_查詢'] || '',
            );
            const inPhonetics = normalizedPhonetics.includes(normalizedKeyword);
            const inSentence =
              item['例句'] &&
              item['例句'].toLowerCase().includes(lowerCaseKeyword);

            if (inWord || inPhonetics || inSentence) {
              return {
                ...item,
                _match: { inWord, inPhonetics, inSentence, isExact: false },
              };
            }
            return null;
          })
          .filter(Boolean);
      }
    } else {
      // 華語
      const lowerCaseKeyword = keyword.toLowerCase();
      results = combinedData
        .map((item) => {
          const inMeaning =
            item &&
            item['華語詞義'] &&
            item['華語詞義'].toLowerCase().includes(lowerCaseKeyword);
          const inTranslation =
            item &&
            item['翻譯'] &&
            item['翻譯'].toLowerCase().includes(lowerCaseKeyword);
          if (inMeaning || inTranslation) {
            return { ...item, _match: { inMeaning, inTranslation } };
          }
          return null;
        })
        .filter(Boolean);
    }

    const getCategoryRank = (item, mode) => {
      if (mode === '客話') {
        const { inWord, inSentence, inPhonetics } = item._match;
        if ((inWord || inPhonetics) && inSentence) return 1;
        if (inWord || inPhonetics) return 2;
        if (inSentence) return 3;
      } else {
        // 華語
        const { inMeaning, inTranslation } = item._match;
        if (inMeaning && inTranslation) return 1;
        if (inMeaning) return 2;
        if (inTranslation) return 3;
      }
      return 4;
    };

    results.sort((a, b) => {
      const rankA = getCategoryRank(a, searchMode);
      const rankB = getCategoryRank(b, searchMode);
      if (rankA !== rankB) {
        return rankA - rankB;
      }
      return 0;
    });

    let summaryText = `在${searchMode === '客話' ? '客文' : '華文'}部分尋「${keyword}」，`;
    if (isToneFallback) {
      summaryText = `在客文部分尋「${keyword}」（無特定聲調結果，顯示同音詞），`;
    }

    const newUrl = getBaseUrlWithoutIndex();
    if (options?.focusId && !options?.pageExplicit) {
      const focusIdx = results.findIndex(
        (it) => it.sourceType === 'gip' && it.編號 === options.focusId,
      );
      if (focusIdx !== -1) {
        page = Math.floor(focusIdx / itemsPerPage) + 1;
      }
    }
    newUrl.searchParams.set('musiid', searchMode === '客話' ? 'hak' : 'zh');
    newUrl.searchParams.set('ca', keyword);
    newUrl.searchParams.set('bidsu', itemsPerPage.toString());
    newUrl.searchParams.set('iab', page.toString());
    newUrl.searchParams.set('kiong', DIALECT_NAME_TO_CODE[selectedDialect]);
    if (options?.focusId) {
      newUrl.searchParams.set('focus', options.focusId);
    }
    history.pushState({}, '', newUrl);

    displayQueryResults(
      results,
      keyword,
      searchMode,
      summaryText,
      selectedDialect,
      page,
      itemsPerPage,
      options,
    );
  }

  function displayQueryResults(
    results,
    keyword,
    searchMode,
    summaryText,
    selectedDialect,
    page = 1,
    itemsPerPage = 50,
    options = {},
  ) {
    options = options || {};
    g_currentSearchResults = results; // Store results globally
    let globalRowIndex = (page - 1) * itemsPerPage;
    if (isSingleWordLooping) stopSingleWordLoop();
    const contentContainer = document.getElementById('generated');
    contentContainer.innerHTML = '';
    updateNewAudioControlsVisibility();
    updateLoopCategoryButtonVisibility();
    hideFamiliarityFilterUI();

    const totalResults = results.length;
    const totalPages = Math.ceil(totalResults / itemsPerPage);
    const startIndex = (page - 1) * itemsPerPage;
    const endIndex = startIndex + itemsPerPage;
    const paginatedResults = results.slice(startIndex, endIndex);

    const searchModeText = searchMode === '客話' ? '客文' : '華文';
    const displayDialect = getMeinungDisplayName(selectedDialect, selectedDialect);
    updatePageTitle([
      `${displayDialect}尋「${keyword}」（${searchModeText}）`,
    ]);

    if (totalResults === 0) {
      summaryTextContent.textContent =
        summaryText + `尋著 0 筆結果（${displayDialect}）`;
      summaryTextContent.dataset.originalText = summaryTextContent.textContent;
      summaryTextContent.dataset.shareText =
        summaryText + `尋著 0 筆結果（${SHARE_SITE_NAME}${displayDialect}）`;
      updateResultsSummaryVisibility();
      return;
    }

    summaryTextContent.textContent =
      summaryText + `尋著 ${totalResults} 筆結果（${displayDialect}）`;
    summaryTextContent.dataset.originalText = summaryTextContent.textContent;
    summaryTextContent.dataset.shareText =
      summaryText +
      `尋著 ${totalResults} 筆結果（${SHARE_SITE_NAME}${displayDialect}）`;

    const highlightRegex = new RegExp(
      `(${keyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`,
      'ig',
    );

    const highlightHtmlText = (html, regex) => {
      if (!html || !regex) return html;
      const safeRegex = new RegExp(`(<[^>]+>)|${regex.source}`, regex.flags);
      return html.replace(safeRegex, (match, tag) => tag ? tag : `<mark>${match}</mark>`);
    };

    const createResultRow = (line, highlight, rowIndex) => {
      globalRowIndex++;
      if (!line || !line['客家語']) return null;

      const item = document.createElement('tr');
      item.dataset.source = line.sourceName;

      const td1 = document.createElement('td');
      td1.className = 'no';
      td1.dataset.label = '編號';
      const seqNum = document.createElement('span');
      seqNum.className = 'result-sequence-number';
      seqNum.textContent = globalRowIndex;
      td1.appendChild(seqNum);
      td1.appendChild(document.createElement('br'));

      if (line.sourceType === 'cert' && line.編號) {
        const noText = document.createTextNode(line.編號 + ' ');
        td1.appendChild(noText);
      }

      let 腔 = '';
      let 級 = '';
      let originalDialectInfo = {};
      const isGip = line.sourceType === 'gip' || line.sourceName.startsWith('教典');
      const isCurated = line.sourceType === 'curated';
      // 補字典、愛灣語加詞都無跨腔對照、無音檔、毋做收藏，共用 isSupp 个處理
      const isSupp = line.sourceType === 'supp' || isCurated;

      if (isSupp) {
         const suppLabel = isCurated ? '愛灣語加詞' : '補字典';
         腔 = line.sourceName.replace(suppLabel, '');
         const accentObj = ACCENT_INFO[腔] || { 腔名: '' };
         originalDialectInfo = { 腔: 腔, 腔名: accentObj.腔名, 級: '', fullLvlName: accentObj.腔名 + suppLabel };
      } else if (isGip) {
         腔 = line.sourceName.replace('教典', '');
         const accentObj = ACCENT_INFO[腔] || { 腔名: '' };
         originalDialectInfo = { 腔: 腔, 腔名: accentObj.腔名, 級: '', fullLvlName: accentObj.腔名 + '教典' };
      } else {
         腔 = line.sourceName.substring(0, 1);
         級 = line.sourceName.substring(1);
         originalDialectInfo = getDialectInfo(腔, 級);
      }

      // 補字典還無跨腔對照（認證靠編號、教典靠跨腔表，補字典兩樣都無）
      const crossDialectResults = isSupp ? [] : findCrossDialectRows(line, originalDialectInfo, isGip);
      // 教典條目釋義摎例句都空時，借用別腔同詞目（見 borrowMissingGipFields）
      const borrowed = isGip ? borrowMissingGipFields(line, 腔, crossDialectResults) : null;

      // 提早計算音檔網址，以便決定 td1 是否加單詞循環播放按鈕
      const dataKey = isSupp
        ? null
        : line.sourceType === 'gip' ? line.sourceName : 'cert' + line.sourceName;
      let audioSrc = constructWordAudioUrl(line, dataKey);
      if (audioSrc) {
        audioSrc = applyAudioProxy(audioSrc);
      }
      let sentenceAudioUrl = null;
      if (line.sourceType === 'cert') {
        const sKey = 'cert' + line.sourceName;
        sentenceAudioUrl = constructSentenceAudioUrl(line, sKey);
        if (sentenceAudioUrl) {
          sentenceAudioUrl = applyAudioProxy(sentenceAudioUrl);
        }
      }
      // 單詞循環淨有詞音檔正做得（淨有句音檔、無詞音檔个列毋給循環鈕）
      const hasWordAudio = Boolean(audioSrc);

      let wordAudioElem = null;
      let sentenceAudioElem = null;

      if (crossDialectResults.length > 0) {
        const crossDialectBtn = document.createElement('button');
        crossDialectBtn.className = 'crossDialectBtn';
        crossDialectBtn.title = '跨腔調對照';
        crossDialectBtn.innerHTML = '<i class="fas fa-plus-circle"></i>';
        crossDialectBtn.dataset.rowIndex = rowIndex;
        td1.appendChild(crossDialectBtn);
      }

      // 【新增】有音檔時，在 td1 加單詞循環播放按鈕（共 cert 辭彙樣式一致）
      if (hasWordAudio) {
        const loopOneBtn = document.createElement('button');
        loopOneBtn.className = 'loop-one-btn';
        loopOneBtn.title = '循環播放此行';
        loopOneBtn.innerHTML = '<i class="fas fa-repeat"></i>';
        if (line.編號) {
          loopOneBtn.dataset.rowId = line.編號.includes('-') ? line.編號.split('-')[1] : line.編號;
        }
        loopOneBtn.addEventListener('click', (event) => {
          event.stopPropagation();
          if (isSingleWordLooping && singleLoopingAudio.row === item) {
            stopSingleWordLoop();
          } else {
            startSingleWordLoop(
              wordAudioElem,
              sentenceAudioElem,
              item,
              loopOneBtn,
              line,
            );
          }
        });
        td1.appendChild(loopOneBtn);
      }

      const sourceSpan = document.createElement('span');
      sourceSpan.className = `source-tag ${line.sourceType}-source`;
      let fullSourceName = getFullLevelName(line.sourceName);
      sourceSpan.textContent = `(${fullSourceName})`;
      td1.appendChild(sourceSpan);

      // --- 搜尋結果加 🤍 收藏按鈕 ---
      const sourcePrefix = isGip ? 'g' : 'c';
      const favId = `${sourcePrefix}${line.sourceName}${line.編號 || ''}:${line.客家語}`;
      const favBtn = document.createElement('button');
      favBtn.className = 'fam-btn fav-btn';
      favBtn.title = '收藏';
      const isFaved = typeof DailyWord !== 'undefined'
        && DailyWord.isFav
        && DailyWord.isFav(favId);
      favBtn.innerHTML = '❤️';
      if (isFaved) favBtn.classList.add('faved');
      favBtn.dataset.favId = favId;
      // 收藏 ID 淨分認證（c）、教典（g），補字典先毋做收藏
      if (!isSupp) {
        td1.appendChild(document.createTextNode(' '));
        td1.appendChild(favBtn);
      }

      if (isGip && line.編號) {
        item.dataset.gipId = line.編號;
        const copyGipLinkBtn = document.createElement('button');
        copyGipLinkBtn.type = 'button';
        copyGipLinkBtn.className = 'copy-gip-link-btn copy-url-btn';
        copyGipLinkBtn.title = '複製此詞連結';
        copyGipLinkBtn.innerHTML = '<i class="fas fa-link"></i>';
        copyGipLinkBtn.addEventListener('click', (event) => {
          event.stopPropagation();
          copyGipWordLink(copyGipLinkBtn, line, selectedDialect, fullSourceName);
        });
        td1.appendChild(document.createTextNode(' '));
        td1.appendChild(copyGipLinkBtn);
      }

      let hasGipCatTags = false;
      if (isGip && line.分類) {
        const cats = line.分類.split('｜').map((c) => c.trim()).filter(Boolean);
        if (cats.length > 0) {
          const tagsWrap = document.createElement('div');
          tagsWrap.className = 'gip-cat-tags';
          cats.forEach((cat) => {
            const tag = document.createElement('span');
            tag.className =
              cat === '官方毋曾分類'
                ? 'gip-cat-tag uncategorized'
                : 'gip-cat-tag';
            tag.textContent = cat;
            tagsWrap.appendChild(tag);
          });
          td1.appendChild(tagsWrap);
          hasGipCatTags = true;
        }
      }

      if (line.sourceType === 'cert' || line.sourceType === 'loanwords' || isGip) {
        const contextBtn = createContextJumpButton(line, line.sourceName, fullSourceName);
        if (contextBtn) {
          if (!hasGipCatTags) {
            td1.appendChild(document.createElement('br'));
          }
          td1.appendChild(contextBtn);
        }
      }

      item.appendChild(td1);

      const td2 = document.createElement('td');
      td2.dataset.label = '詞彙';
      renderVocabWithVariants(td2, line, selectedDialect, isGip, {
        highlightWord: highlight.word,
        highlightRegex: highlightRegex
      });
      td2.appendChild(document.createElement('br'));

      if (audioSrc) {
        const audio = document.createElement('audio');
        audio.className = 'media';
        audio.controls = true;
        audio.preload = 'none';
        audio.src = audioSrc;
        applyAudioDialectAttrs(audio, getWordAudioDialectAttrs(line, 腔, isGip)); // 學習事件層：腔別標記
        td2.appendChild(audio);
        wordAudioElem = audio;
      }
      const meaningText = document.createElement('span');
      const processedMeaning = ((borrowed && borrowed.meaning) || line['華語詞義'])
        .replace(/"/g, '')
        .replace(/\n/g, '<br>');
      meaningText.innerHTML = highlight.meaning
        ? processedMeaning.replace(highlightRegex, '<mark>$1</mark>')
        : processedMeaning;
      td2.appendChild(meaningText);
      if (borrowed && borrowed.note) {
        td2.appendChild(document.createElement('br'));
        const borrowedNote = document.createElement('small');
        borrowedNote.className = 'borrowed-note';
        borrowedNote.textContent = borrowed.note;
        td2.appendChild(borrowedNote);
      }
      if (line.備註 && line.備註.trim() !== '') {
        const notesP = document.createElement('p');
        notesP.className = 'notes';
        notesP.textContent = `（${line.備註}）`;
        td2.appendChild(notesP);
      }
      item.appendChild(td2);

      const td3 = document.createElement('td');
      td3.dataset.label = '例句';
      const sentenceSource = (borrowed && borrowed.sentence) || line['例句'];
      const translationSource = borrowed && borrowed.sentence ? borrowed.translation : line['翻譯'];
      if (sentenceSource && sentenceSource.trim() !== '') {
        const sentenceSpan = document.createElement('span');
        sentenceSpan.className = 'sentence';
        let rawSentence = sentenceSource.replace(/"/g, '').replace(/\n/g, '<br>');
        if (typeof formatSentenceVariants === 'function') {
          rawSentence = formatSentenceVariants(rawSentence, line.sourceName || line.腔調);
        }
        if (highlight.sentence && highlightRegex) {
          rawSentence = highlightHtmlText(rawSentence, highlightRegex);
        }
        sentenceSpan.innerHTML = rawSentence;
        td3.appendChild(sentenceSpan);

        td3.appendChild(document.createElement('br'));
        const translationText = document.createElement('span');
        translationText.className = 'sentence-translation';
        translationText.innerHTML = (
          highlight.translation
            ? translationSource.replace(highlightRegex, '<mark>$1</mark>')
            : translationSource
        )
          .replace(/"/g, '')
          .replace(/\n/g, '<br>');
        td3.appendChild(translationText);

        if (sentenceAudioUrl) {
          const audio2 = document.createElement('audio');
          audio2.className = 'media';
          audio2.controls = true;
          audio2.preload = 'none';
          audio2.src = sentenceAudioUrl;
          td3.appendChild(audio2);
          sentenceAudioElem = audio2;
        }
      } else {
        td3.classList.add('empty-sentence-cell');
      }
      item.appendChild(td3);
      // 詞、句格个音檔按鈕（喇叭／蝸牛）：搜尋結果淨有單詞循環，蝸牛淨在循環該列顯示
      applyCellAudioUi(item, td2, td3, line, wordAudioElem, sentenceAudioElem, hasWordAudio,
        Boolean(sentenceSource && sentenceSource.trim() !== ''));
      return item;
    };

    let currentCategoryKey = null;
    let currentTable = null;

    const categoryConfig = {
      客話: {
        both: {
          title: '詞、句裡肚都有：',
          highlight: {
            word: true,
            sentence: true,
            meaning: false,
            translation: false,
          },
        },
        word_only: {
          title: '淨詞彙裡肚有：',
          highlight: {
            word: true,
            sentence: false,
            meaning: false,
            translation: false,
          },
        },
        sentence_only: {
          title: '僅例句裡肚有：',
          highlight: {
            word: false,
            sentence: true,
            meaning: false,
            translation: false,
          },
        },
      },
      華語: {
        both: {
          title: '華語詞義、翻譯裡肚都有出現：',
          highlight: {
            word: false,
            sentence: false,
            meaning: true,
            translation: true,
          },
        },
        meaning_only: {
          title: '淨出現在華語詞義裡肚：',
          highlight: {
            word: false,
            sentence: false,
            meaning: true,
            translation: false,
          },
        },
        translation_only: {
          title: '淨出現在例句翻譯裡肚：',
          highlight: {
            word: false,
            sentence: false,
            meaning: false,
            translation: true,
          },
        },
      },
    };

    const getCategoryKey = (item, mode) => {
      if (mode === '客話') {
        const { inWord, inSentence, inPhonetics } = item._match;
        if ((inWord || inPhonetics) && inSentence) return 'both';
        if (inWord || inPhonetics) return 'word_only';
        if (inSentence) return 'sentence_only';
      } else {
        // 華語
        const { inMeaning, inTranslation } = item._match;
        if (inMeaning && inTranslation) return 'both';
        if (inMeaning) return 'meaning_only';
        if (inTranslation) return 'translation_only';
      }
      return null;
    };

    paginatedResults.forEach((line, index) => {
      const categoryKey = getCategoryKey(line, searchMode);
      if (!categoryKey) return;

      if (categoryKey !== currentCategoryKey) {
        currentCategoryKey = categoryKey;
        const config = categoryConfig[searchMode][categoryKey];
        const heading = document.createElement('h4');
        heading.textContent = config.title;
        heading.className = 'results-section-heading';
        contentContainer.appendChild(heading);
        currentTable = document.createElement('table');
        currentTable.setAttribute('width', '100%');
        contentContainer.appendChild(currentTable);
      }

      const config = categoryConfig[searchMode][categoryKey];
      const row = createResultRow(line, config.highlight, startIndex + index);
      if (row && currentTable) {
        currentTable.appendChild(row);
      }
    });

    if (totalPages > 1) {
      const paginationContainer = document.createElement('div');
      paginationContainer.className = 'pagination-container';
      for (let i = 1; i <= totalPages; i++) {
        const pageButton = document.createElement('button');
        pageButton.textContent = i;
        pageButton.className = 'page-button';
        if (i === page) {
          pageButton.classList.add('active');
        }
        pageButton.addEventListener('click', () => {
          performSearch(i, itemsPerPage);
          setTimeout(() => {
            const firstResultElement = document.querySelector(
              '#generated > h4, #generated > table',
            );
            if (firstResultElement) {
              firstResultElement.scrollIntoView({
                behavior: 'smooth',
                block: 'center',
              });
            }
          }, 100);
        });
        paginationContainer.appendChild(pageButton);
      }
      contentContainer.appendChild(paginationContainer);
    }

    updateResultsSummaryVisibility();

    setTimeout(() => repositionViewport({ fromRender: true }), 0); // Trigger font size adjustment after table is rendered

    const focusTr = options?.focusId
      ? contentContainer.querySelector(`tr[data-gip-id="${CSS.escape(options.focusId)}"]`)
      : null;
    if (focusTr) {
      setTimeout(() => {
        focusTr.scrollIntoView({ behavior: 'smooth', block: 'center' });
        focusTr.classList.add('focus-row-flash');
        setTimeout(() => focusTr.classList.remove('focus-row-flash'), 3000);
      }, 300);
    } else if (!options?.preserveScroll) {
      setTimeout(() => {
        const firstResultElement = contentContainer.querySelector('h4, table');
        if (firstResultElement) {
          firstResultElement.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        }
      }, 100);
    }
  }

  /**
   * 動態調整 #header 內主要元素 (#progressDropdown, #progressDetails) 的字體大小，
   * 檢查 #header 是否發生橫向溢出 (overflow)，如果是，則縮小字體。
   */
  function adjustHeaderFontSizeOnOverflow() {
    console.log('--- adjustHeaderFontSizeOnOverflow function CALLED ---');
    const header = document.getElementById('header');
    const dropdown = document.getElementById('progressDropdown');
    const detailsContainer = document.getElementById('progressDetails');
    const searchInput = document.getElementById('search-input'); // <-- 新增

    // --- MODIFIED: Check for essential container elements first ---
    if (!header || !dropdown || !detailsContainer) {
      console.warn(
        'adjustHeaderFontSizeOnOverflow: Missing essential elements (header, dropdown, or detailsContainer). Skipping execution.',
      );
      return;
    }

    const linkElement = detailsContainer.querySelector('a'); // May be null

    // --- MODIFIED: Dynamically build the list of elements to resize ---
    const elementsToResize = [{ element: dropdown, minSize: 10 }];
    if (linkElement) {
      elementsToResize.push({ element: linkElement, minSize: 8 });
    }
    if (searchInput) {
      elementsToResize.push({ element: searchInput, minSize: 12 });
    }

    // --- 記錄目標元素的初始字體大小 ---
    const initialStyles = elementsToResize.map((item) => ({
      element: item.element,
      initialSize: parseFloat(window.getComputedStyle(item.element).fontSize),
      minSize: item.minSize,
    }));

    // --- 重設行內樣式，以便計算自然寬度 ---
    initialStyles.forEach((item) => {
      item.element.style.fontSize = '';
    });
    if (linkElement) {
      linkElement.style.whiteSpace = ''; // Also reset whitespace
    }

    // 強制瀏覽器重繪
    header.offsetHeight;

    // --- 計算 Header 可用寬度與初始需求寬度 ---
    const headerWidth = header.clientWidth;
    let totalRequiredWidth = calculateTotalRequiredWidth(header);

    console.log(
      `Header Width: ${headerWidth}, Initial Required Width: ${totalRequiredWidth}`,
    );

    // --- 檢查是否溢出 ---
    const isOverflowing = totalRequiredWidth > headerWidth;
    const buffer = 1; // 允許一點點誤差

    if (isOverflowing && totalRequiredWidth - headerWidth > buffer) {
      console.log(
        `#header is overflowing by ${totalRequiredWidth - headerWidth}px. Shrinking fonts.`,
      );

      if (linkElement) {
        linkElement.style.whiteSpace = 'nowrap';
      }

      // --- 逐步縮小字體 ---
      let canShrinkMore = true;
      for (
        let i = 0;
        i < 50 && totalRequiredWidth > headerWidth && canShrinkMore;
        i++
      ) {
        canShrinkMore = false;
        let currentTotalWidthBeforeShrink = totalRequiredWidth;

        initialStyles.forEach((item) => {
          let currentElementSize = parseFloat(
            item.element.style.fontSize || item.initialSize,
          );
          if (currentElementSize > item.minSize) {
            currentElementSize -= 1;
            item.element.style.fontSize = `${currentElementSize}px`;
            canShrinkMore = true;
          } else {
            item.element.style.fontSize = `${item.minSize}px`;
          }
        });

        if (!canShrinkMore) {
          console.log('All elements reached minimum font size.');
          break;
        }

        header.offsetHeight;
        totalRequiredWidth = calculateTotalRequiredWidth(header);
        console.log(
          `  Shrunk step ${i + 1}, new required width: ${totalRequiredWidth}`,
        );

        if (
          totalRequiredWidth >= currentTotalWidthBeforeShrink &&
          canShrinkMore
        ) {
          console.warn(
            '  Width did not decrease after shrinking, breaking loop to prevent infinite loop.',
          );
          break;
        }
      }

      if (totalRequiredWidth > headerWidth) {
        console.warn(
          `Fonts shrunk to minimum, but header might still overflow by ${totalRequiredWidth - headerWidth}px.`,
        );
      } else {
        console.log(
          `Font sizes adjusted. Final required width: ${totalRequiredWidth}`,
        );
      }
    } else {
      // --- 未溢出 ---
      let stylesReset = false;
      initialStyles.forEach((item) => {
        if (item.element.style.fontSize !== '') {
          item.element.style.fontSize = '';
          stylesReset = true;
        }
      });
      if (linkElement && linkElement.style.whiteSpace !== '') {
        linkElement.style.whiteSpace = '';
        stylesReset = true;
      }
      if (stylesReset) {
        console.log('Reset font sizes to default.');
      }
    }
  }

  /**
   * 輔助函式：計算 Header 內部可見子元素的總需求寬度 (包含 gap)
   * @param {HTMLElement} headerElement - #header 元素
   * @returns {number} 總需求寬度 (px)
   */
  function calculateTotalRequiredWidth(headerElement) {
    const children = headerElement.children;
    let totalWidth = 0;
    const computedHeaderStyle = window.getComputedStyle(headerElement);
    const gapValue = parseFloat(computedHeaderStyle.gap) || 0;
    let visibleChildrenCount = 0;

    for (const child of children) {
      // 確保只計算實際顯示的元素
      if (
        child.offsetParent !== null &&
        window.getComputedStyle(child).display !== 'none'
      ) {
        totalWidth += child.scrollWidth;
        visibleChildrenCount++;
      }
    }

    // 只有在超過一個可見元素時才加上 gap
    if (visibleChildrenCount > 1) {
      totalWidth += (visibleChildrenCount - 1) * gapValue;
    }
    return totalWidth;
  }

  function adjustResultsSummaryFontSize() {
    const summaryContainer = document.getElementById('results-summary');
    const summaryText = document.getElementById('summary-text-content');

    if (
      !summaryContainer ||
      !summaryText ||
      summaryContainer.style.display === 'none' ||
      !summaryText.dataset.originalText
    ) {
      return;
    }

    // --- 1. Create a hidden helper for reliable measurement ---
    let helper = document.createElement('span');
    helper.style.position = 'absolute';
    helper.style.left = '-9999px';
    helper.style.whiteSpace = 'nowrap';
    document.body.appendChild(helper);

    // --- 2. Reset styles and get initial state ---
    summaryText.innerHTML = summaryText.dataset.originalText;
    summaryText.style.fontSize = '';
    summaryText.style.lineHeight = '';
    summaryText.style.whiteSpace = 'nowrap';
    window.getComputedStyle(summaryText).fontSize;

    const initialFontSize = parseFloat(
      window.getComputedStyle(summaryText).fontSize,
    );
    const minFontSize = g_summary_minFontSize;
    const breakThreshold = g_summary_breakThreshold;
    // #summary-text-content 已經無 flex-grow，係貼文字大細，
    // 所以量測基準愛用外層 .summary-inline 个闊度減掉複製撳鈕摎間隙。
    const summaryInline = summaryText.parentElement;
    let containerWidth = summaryText.clientWidth;
    if (summaryInline && summaryInline.classList.contains('summary-inline')) {
      // .summary-inline 裡肚除了摘要文字，還有複製網址撳鈕、PFS／HPP 切換掣等，
      // 所以愛將「所有看得見个兄弟元素」个闊度（含左右 margin）摎各自前頭个間隙
      // 全部扣掉，毋係淨扣 copyUrlBtn（後來加个按鈕就會漏扣，文字會摎按鈕重疊）。
      const gap =
        parseFloat(window.getComputedStyle(summaryInline).columnGap) || 0;
      let reserved = 0;
      Array.from(summaryInline.children).forEach((child) => {
        if (child === summaryText || child.offsetWidth === 0) return;
        const style = window.getComputedStyle(child);
        reserved +=
          child.offsetWidth +
          (parseFloat(style.marginLeft) || 0) +
          (parseFloat(style.marginRight) || 0) +
          gap;
      });
      const available = summaryInline.clientWidth - reserved;
      if (available > 0) containerWidth = available;
    }
    let currentSize = initialFontSize;
    let needsLineBreak = false;

    // --- 3. First Pass: Use helper to find single-line font size ---
    helper.style.font = window.getComputedStyle(summaryText).font;
    helper.innerHTML = summaryText.dataset.originalText;

    for (let i = 0; i < 30; i++) {
      helper.style.fontSize = `${currentSize}px`;
      if (helper.scrollWidth <= containerWidth) {
        break;
      }
      if (currentSize <= breakThreshold) {
        needsLineBreak = true;
        break;
      }
      if (currentSize <= minFontSize) break;
      currentSize -= 0.5;
    }

    // --- 4. If line break is needed, find the best two-line font size ---
    if (needsLineBreak) {
      let text = summaryText.dataset.originalText;
      let breakPoint = -1;
      const colonIndex = text.indexOf('\uff1a');
      const commaIndex = text.indexOf('，');

      if (colonIndex > -1) breakPoint = colonIndex + 1;
      else if (commaIndex > -1) breakPoint = commaIndex + 1;

      if (breakPoint > 0) {
        const line1 = text.substring(0, breakPoint);
        const line2 = text.substring(breakPoint).trim();

        currentSize = initialFontSize; // Reset for second pass
        for (let i = 0; i < 30; i++) {
          helper.style.fontSize = `${currentSize}px`;
          helper.innerHTML = line1;
          const width1 = helper.scrollWidth;
          helper.innerHTML = line2;
          const width2 = helper.scrollWidth;

          if (Math.max(width1, width2) <= containerWidth) {
            break;
          }
          if (currentSize <= minFontSize) break;
          currentSize -= 0.5;
        }
        summaryText.innerHTML = `${line1}<br>${line2}`;
        summaryText.style.whiteSpace = 'normal';
        summaryText.style.lineHeight = g_summary_tightLineHeight.toString();
      }
    }

    // --- 5. Apply the final calculated font size and clean up ---
    summaryText.style.fontSize = `${currentSize}px`;
    document.body.removeChild(helper);
  }

  const debouncedMobileSelectionHandler = debounce(function () {
    const selection = window.getSelection();
    const contentContainer = document.getElementById('generated');
    lastContextualDialectForMobile = null;
    if (
      selection &&
      selection.rangeCount > 0 &&
      selection.toString().trim().length > 0
    ) {
      const range = selection.getRangeAt(0);
      const selectedText = selection.toString().trim();
      const commonAncestorContainer = range.commonAncestorContainer;
      const trElement =
        commonAncestorContainer.nodeType === Node.ELEMENT_NODE
          ? commonAncestorContainer.closest('tr')
          : commonAncestorContainer.parentNode.closest('tr');
      if (
        trElement &&
        contentContainer.contains(trElement) &&
        selectedText.length > 0
      ) {
        let contextualDialect = null;
        if (trElement.classList.contains('accordion-row')) {
          const dialectClass = Array.from(trElement.classList).find((c) =>
            ['四縣', '海陸', '大埔', '饒平', '詔安'].includes(c),
          );
          if (dialectClass) {
            contextualDialect = dialectClass;
          }
        } else if (trElement.closest('#category-table')) {
          if (g_currentDialectInfo && g_currentDialectInfo.腔名) {
            contextualDialect = g_currentDialectInfo.腔名;
          }
        }
        lastContextualDialectForMobile = contextualDialect;
        if (!activeSelectionPopup) {
          const rect = range.getBoundingClientRect();
          showMobileLookupButton(rect);
        } else {
          hideMobileLookupButton();
        }
      } else {
        hideMobileLookupButton();
      }
    } else {
      hideMobileLookupButton();
    }
  }, 250);

  // 目前浮在最頂高个視窗（z-index 大个贏；共樣就後背个贏）
  function getTopOpenOverlay() {
    let top = null;
    let topZ = -Infinity;
    document
      .querySelectorAll('.modal-overlay, #dailyWordModal, #autoplayModal')
      .forEach((el) => {
        const style = getComputedStyle(el);
        if (style.display === 'none') return;
        const z = parseInt(style.zIndex, 10) || 0;
        if (z >= topZ) {
          top = el;
          topZ = z;
        }
      });
    return top;
  }

  // Esc 用各視窗自家个關閉鈕來關，收尾（儲存、記版本）正會同用手撳共樣
  const ESC_CLOSE_BUTTONS = {
    whatsNewModal: { close: 'whatsNewModalCloseBtn' },
    settingsModal: { close: 'settingsCloseBtn', opener: 'settingsBtn' },
    statsModal: { close: 'statsCloseBtn', opener: 'statsModalBtn' },
    manualSyncModal: { close: 'closeManualSyncModalBtn', opener: 'manualSyncBtn' },
  };

  function globalKeydownHandler(event) {
    const activeElement = document.activeElement;

    const isGeneralInputLikeFocused =
      activeElement &&
      (activeElement.tagName === 'INPUT' ||
        activeElement.tagName === 'TEXTAREA' ||
        activeElement.tagName === 'SELECT' ||
        activeElement.tagName === 'BUTTON' ||
        activeElement.isContentEditable);

    if (event.key === 'Escape' || event.code === 'Escape') {
      // 輸入法選字中个 Esc 係取消選字；導覽中个 Esc 由 driver.js 自家關導覽
      if (event.isComposing || document.body.classList.contains('driver-active')) return;
      const topOverlay = getTopOpenOverlay();
      const escTarget = topOverlay && ESC_CLOSE_BUTTONS[topOverlay.id];
      if (activeSelectionPopup) {
        event.preventDefault();
        const popupEl = document.getElementById('selectionPopup');
        const backdropEl = document.getElementById('selectionPopupBackdrop');
        hidePronunciationPopup(popupEl, backdropEl);
        console.log('Global hotkey: Escape pressed, closing selection popup.');
      } else if (escTarget) {
        event.preventDefault();
        document.getElementById(escTarget.close)?.click();
        const opener = escTarget.opener && document.getElementById(escTarget.opener);
        if (opener) opener.focus();
        console.log('Global hotkey: Escape pressed, closing top modal:', topOverlay.id);
      } else if (
        infoModal &&
        infoModal.classList.contains('is-visible') &&
        topOverlay === infoModal // 分別隻視窗壓著就毋好先關下背這隻
      ) {
        event.preventDefault();
        infoModal.classList.remove('is-visible');
        if (infoButton) infoButton.focus();
        console.log('Global hotkey: Escape pressed, closing info modal.');
      } else if (
        romanizerContainer &&
        romanizerContainer.classList.contains('is-visible')
      ) {
        event.preventDefault();
        document.dispatchEvent(new CustomEvent('closeRomanizer'));
        const showRomanizerBtn = document.getElementById('showRomanizerBtn');
        if (showRomanizerBtn) showRomanizerBtn.focus();
        console.log(
          'Global hotkey: Escape pressed, closing romanizer modal via custom event.',
        );
      } else if (dailyWordModal && dailyWordModal.style.display === 'flex') {
        event.preventDefault();
        if (typeof window.closeDailyModal === 'function') {
          window.closeDailyModal();
        } else {
          dailyWordModal.style.display = 'none';
          if (location.hash === '#daily') {
            history.pushState(null, '', location.pathname + location.search);
          }
        }
        const floatingDailyBtn = document.getElementById('dailyWordBtn');
        if (floatingDailyBtn) floatingDailyBtn.focus();
        console.log('Global hotkey: Escape pressed, closing daily word modal.');
      } else if (
        isGeneralInputLikeFocused &&
        activeElement &&
        activeElement.tagName !== 'BODY'
      ) {
        if (activeElement) {
          activeElement.blur();
          event.preventDefault();
          console.log(
            'Global hotkey: Escape pressed, blurred active element:',
            activeElement,
          );
        }
      } else if (isPlaying) {
        const stopButton = document.getElementById('stopBtn');
        if (stopButton) {
          stopButton.click();
          console.log(
            'Global hotkey: Escape pressed (no interactive focus/popup closed), stopping playback.',
          );
        }
      }
      return;
    }

    const isSlashKey = event.key === '/' || event.code === 'Slash';
    const isPlainSlash = isSlashKey && !event.ctrlKey && !event.metaKey && !event.altKey;
    const isCtrlOrCmdSlash = isSlashKey && (event.ctrlKey || event.metaKey) && !event.altKey;

    if (!isMobileDevice() && (isPlainSlash || isCtrlOrCmdSlash)) {
      const isTextInputFocused =
        activeElement &&
        (activeElement.tagName === 'INPUT' ||
          activeElement.tagName === 'TEXTAREA' ||
          activeElement.tagName === 'SELECT' ||
          activeElement.isContentEditable);

      if (isCtrlOrCmdSlash || !isTextInputFocused) {
        const hasOpenModal = Array.from(
          document.querySelectorAll('.modal-overlay, #dailyWordModal'),
        ).some(
          (el) =>
            el.classList.contains('is-visible') ||
            (el.style.display && el.style.display !== 'none'),
        );

        if (!hasOpenModal && searchInput) {
          event.preventDefault();
          closeSandhiShowcase(); // 變調範例開等時查詞框係收起來个
          searchInput.focus();
          searchInput.select();
          openSearchPopup();
          console.log('Global hotkey: / or Ctrl/Cmd+/ pressed, focused search input.');
          return;
        }
      }
    }

    if (
      !activeSelectionPopup &&
      (event.key === ' ' || event.code === 'Space')
    ) {
      if (!isGeneralInputLikeFocused) {
        if (isPlaying) {
          event.preventDefault();
          const pauseResumeButton = document.getElementById('pauseResumeBtn');
          if (pauseResumeButton) {
            pauseResumeButton.click();
            console.log(
              'Global hotkey: Spacebar pressed (isPlaying), toggling pause/resume.',
            );
          }
        } else {
          const progressDropdown = document.getElementById('progressDropdown');
          if (progressDropdown && progressDropdown.options.length > 1) {
            event.preventDefault();
            const selectedValue = progressDropdown.options[1].value;
            const bookmarks =
              JSON.parse(localStorage.getItem('hakkaBookmarks')) || [];
            const firstBookmark = bookmarks.find(
              (bm) =>
                bm.tableName +
                  '||' +
                  bm.cat +
                  '||' +
                  (bm.filter || 'all') ===
                selectedValue,
            );

            if (firstBookmark) {
              const targetTableName = firstBookmark.tableName;
              const targetCategory = firstBookmark.cat;
              const targetRowIdToGo = firstBookmark.rowId;
              const targetFilter = firstBookmark.filter || 'all';

              currentFamiliarityFilter = targetFilter;
              const filterSelect = document.getElementById('famFilterSelect');
              if (filterSelect) {
                filterSelect.value = targetFilter;
              }

              const dataVarName = mapTableNameToDataVar(targetTableName);

              if (dataVarName) {
                let dataObject = window[dataVarName];
                if (typeof dataObject !== 'undefined') {
                  console.log(
                    'Global hotkey: Spacebar pressed (!isPlaying), loading first bookmark:',
                    firstBookmark,
                  );

                  document
                    .querySelectorAll('span[data-varname]')
                    .forEach((span) => {
                      span.classList.remove('active-dialect-level');
                    });
                  const activeDialectSpan = document.querySelector(
                    `.dialect > span[data-varname="${dataVarName}"]`,
                  );
                  if (activeDialectSpan) {
                    activeDialectSpan.classList.add('active-dialect-level');
                  }
                  generate(dataObject, targetCategory, targetRowIdToGo);
                  progressDropdown.selectedIndex = 1;
                }
              }
            }
          }
        }
      }
    }
  }

  if (isMobileDevice()) {
    createMobileLookupButton();
    document.addEventListener(
      'selectionchange',
      debouncedMobileSelectionHandler,
    );
  } else {
    contentContainer.addEventListener('mouseup', (event) => {
      handleTextSelectionInSentence(
        event,
        selectionPopup,
        selectionPopupContent,
        selectionPopupBackdrop,
        contentContainer,
      );
    });
  }

  document.addEventListener('keydown', globalKeydownHandler);

  document.addEventListener('click', (event) => {
    if (event.target.tagName === 'BUTTON' || event.target.closest('button')) {
      const button =
        event.target.tagName === 'BUTTON'
          ? event.target
          : event.target.closest('button');
      setTimeout(() => button.blur(), 300);
    }

    const anchor = event.target.closest('a');
    if (anchor) {
      const href = anchor.getAttribute('href') || '';
      if (anchor.id === 'charCoverageBtn' || href === 'coverage.html' || href.endsWith('/coverage.html')) {
        event.preventDefault();
        window.open('coverage.html', '_blank', 'noopener,noreferrer');
      }
    }
  });

  // --- 新增：更新網頁標題函式 ---
  const BASE_TITLE = '客源翠 HakSpring';
  function updatePageTitle(titleParts = []) {
    const rawTitle =
      titleParts.length === 0
        ? BASE_TITLE
        : [...titleParts, BASE_TITLE].join(' - ');
    if (typeof window.applyEnvTitle === 'function') {
      window.applyEnvTitle(rawTitle);
    } else {
      document.title = rawTitle;
    }
  }

  function preprocessAllData() {
    console.log('開始根據快取資料建立搜尋索引...');
    const startTime = performance.now();
    const allDataSourceVars = [...allKnownDataVars, ...allKnownGipDataVars, ...allKnownLwDataVars];

    // 清空舊的快取，確保索引是最新的
    preprocessedDataCache = {};
    indexedDataCache = {};

    // 步驟 1: 資料已在 loadDataFromDB 中載入到 window，直接從 window 讀取
    allDataSourceVars.forEach((dataVarName) => {
      const dataObject = window[dataVarName];
      // Corrected check for the new data structure { name: '...', content: [...] }
      if (
        dataObject &&
        dataObject.content &&
        Array.isArray(dataObject.content)
      ) {
        preprocessedDataCache[dataVarName] = dataObject.content;
      } else {
        // console.warn(`建立索引時找不到或格式不符的資料變數: ${dataVarName}`);
      }
    });

    // 步驟 2: 根據已解析的資料，建立索引 (這部分邏輯與您原本的程式碼相同)
    for (const dataVarName in preprocessedDataCache) {
      const vocabularyArray = preprocessedDataCache[dataVarName];
      const isGipData = dataVarName.startsWith('教典');
      const isLwData = dataVarName.endsWith('外');
      let sourceName;

      if (isGipData) {
        const gipNameMap = {
          教典四: '四縣教典',
          教典海: '海陸教典',
          教典大: '大埔教典',
          教典平: '饒平教典',
          教典安: '詔安教典',
          教典南: '南四縣教典',
        };
        sourceName = gipNameMap[dataVarName] || dataVarName;
      } else {
        sourceName = getFullLevelName(dataVarName);
      }

      vocabularyArray.forEach((line) => {
        const rawTerm = line.客家語 ? line.客家語.trim() : null;
        if (!rawTerm || rawTerm.length === 0) return;
        const v = typeof getLineVariants === 'function'
          ? getLineVariants({ ...line, sourceName, sourceType: isGipData ? 'gip' : (isLwData ? 'loanwords' : 'cert') })
          : null;
        const hasV = v && v.hasVariants;
        const entryDialect = hasV ? v.dialectType : (line.腔調 || sourceName);
        const rawPhonetic = hasV ? v.main.phonetic : line['客語標音_顯示'];
        const formattedMainPhonetic = formatPhoneticForDisplay(
          rawPhonetic,
          isGipData,
          entryDialect,
        );
        const entry = {
          pronunciation: formattedMainPhonetic,
          rawPhonetic: rawPhonetic,
          source: sourceName,
          isExactMatch: true,
          originalTerm: hasV ? v.main.word : rawTerm,
          mandarinMeaning: line.華語詞義,
          audioDetails: {
            lineData: { ...line },
            fullSourceName: isGipData ? 'gip' : (isLwData ? 'loanwords' : 'cert' + dataVarName),
          },
          variantType: hasV ? v.dialectType : null,
          mainVariant: hasV
            ? { ...v.main, phonetic: formattedMainPhonetic, rawPhonetic: v.main.phonetic }
            : null,
          variants: hasV
            ? v.variants.map((x) => ({
                ...x,
                phonetic: formatPhoneticForDisplay(x.phonetic, false, entryDialect),
                rawPhonetic: x.phonetic,
              }))
            : null,
        };
        const keys = new Set([
          entry.originalTerm,
          ...(entry.variants || []).filter((x) => x.word).map((x) => x.word),
        ]);
        keys.forEach((k) => {
          if (k && k.length > 0) {
            if (!indexedDataCache[k]) {
              indexedDataCache[k] = [];
            }
            indexedDataCache[k].push(entry);
          }
        });
      });
    }

    const endTime = performance.now();
    console.log(
      `搜尋索引建立完成，耗時：${(endTime - startTime).toFixed(2)} 毫秒。`,
    );
    console.log(
      `總共索引了 ${Object.keys(indexedDataCache).length} 筆獨特詞彙。`,
    );
    
    // 初始化沙盒展示區的音檔
    initShowcaseAudio();

    // 載入 GIP 跨腔對照表
    fetch('data/gip/cross_dialect_map.json?v=' + (window.DATA_VERSION || '1'))
      .then(res => res.ok ? res.json() : null)
      .then(data => {
        if (data) {
          crossDialectMap = data;
          window.crossDialectMap = data;
          window.CROSS_DIALECT_CACHE = new WeakMap(); // 清除載入前可能暫存的降級查詢
          console.log(`跨腔對照表載入完成：${Object.keys(data.groups).length} 群組，${Object.keys(data.wordIndex).length} 詞目索引`);
        }
      })
      .catch(err => console.warn('跨腔對照表載入失敗（不影響基本功能）:', err));
  }

  function initShowcaseAudio() {
    const rows = document.querySelectorAll('#sandhi-showcase tbody tr[data-search-word]');
    rows.forEach(row => {
      if (row.hasAttribute('data-audio-init')) return;
      
      const word = row.getAttribute('data-search-word');
      const dialectPrefix = row.getAttribute('data-dialect-prefix');
      const sentenceFilter = row.getAttribute('data-search-sentence');
      
      const matches = indexedDataCache[word];
      if (matches && matches.length > 0) {
        const match = matches.find(m => {
           const isDialect = m.audioDetails.fullSourceName.includes(dialectPrefix);
           const isSentence = sentenceFilter ? (m.audioDetails.lineData.例句 || '') === sentenceFilter : true;
           return isDialect && isSentence;
        }) || matches.find(m => m.audioDetails.fullSourceName.includes(dialectPrefix)); // 找不到完美句子就用第一個符合腔調的
        
        if (match) {
          const { lineData, fullSourceName } = match.audioDetails;
          let wordAudioSrc = typeof constructWordAudioUrl === 'function' ? constructWordAudioUrl(lineData, fullSourceName) : null;
          let sentenceAudioSrc = typeof constructSentenceAudioUrl === 'function' ? constructSentenceAudioUrl(lineData, fullSourceName) : null;
          
          // 套用 proxy 繞過 CORS
          if (wordAudioSrc && typeof applyAudioProxy === 'function') wordAudioSrc = applyAudioProxy(wordAudioSrc);
          if (sentenceAudioSrc && typeof applyAudioProxy === 'function') sentenceAudioSrc = applyAudioProxy(sentenceAudioSrc);
          
          const tdWord = row.querySelector('td[data-label="詞彙"]');
          const tdSentence = row.querySelector('td[data-label="例句"]');
          
          if (tdWord && wordAudioSrc) {
            const audio = document.createElement('audio');
            audio.className = 'media';
            audio.controls = true;
            audio.preload = 'none';
            audio.src = wordAudioSrc;
            if (/^cert/.test(fullSourceName)) { // 學習事件層：四縣認證詞詞目含【】加 na（教典 fullSourceName 無腔別，不標）
              applyAudioDialectAttrs(audio, getWordAudioDialectAttrs(lineData, fullSourceName.replace(/^cert/, '').charAt(0), false));
            }
            
            const meaningSpan = tdWord.querySelector('.mandarin-meaning');
            if (meaningSpan) {
              tdWord.insertBefore(audio, meaningSpan);
              tdWord.insertBefore(document.createElement('br'), meaningSpan);
            } else {
              tdWord.appendChild(document.createElement('br'));
              tdWord.appendChild(audio);
            }
          }
          
          if (tdSentence && sentenceAudioSrc) {
            const audio = document.createElement('audio');
            audio.className = 'media';
            audio.controls = true;
            audio.preload = 'none';
            audio.src = sentenceAudioSrc;
            // 為了美觀，若有例句文字且有音檔，才換行
            if (tdSentence.textContent.trim().length > 0) {
              tdSentence.appendChild(document.createElement('br'));
            }
            tdSentence.appendChild(audio);
          }
        }
      }
      row.setAttribute('data-audio-init', 'true');
    });
  }

  // --- 新增：根據 #generated 內容，控制 #results-summary 顯示或隱藏 ---
  function updateResultsSummaryVisibility() {
    const resultsSummaryContainer = document.getElementById('results-summary');
    const summaryTextContent = document.getElementById('summary-text-content');
    if (!resultsSummaryContainer || !summaryTextContent) return;

    if (summaryTextContent.textContent.trim() !== '') {
      resultsSummaryContainer.style.display = 'flex';
    } else {
      resultsSummaryContainer.style.display = 'none';
    }
  }

  /**
   * 從表格名稱 (例如 "四縣基礎級") 解析出腔調和級別代碼。
   * @param {string} tableName - 表格名稱 (例如 "四縣基礎級")
   * @returns {object|null} 包含 dialect 和 level 代碼的物件，或在無法解析時返回 null。
   */
  function extractDialectLevelCodes(tableName) {
    if (!tableName || typeof tableName !== 'string') {
      console.error('無效的 tableName:', tableName);
      return null;
    }

    let dialectCode = '';
    let levelCode = '';

    // 提取腔調部分
    if (tableName.startsWith('南四縣')) {
      dialectCode = 'na';
    } else if (tableName.startsWith('四縣')) {
      dialectCode = 'si';
    } else if (tableName.startsWith('海陸')) {
      dialectCode = 'ha';
    } else if (tableName.startsWith('大埔')) {
      dialectCode = 'da';
    } else if (tableName.startsWith('饒平')) {
      dialectCode = 'rh';
    } else if (tableName.startsWith('詔安')) {
      dialectCode = 'zh';
    } else {
      console.error('無法從 tableName 解析腔調:', tableName);
      return null; // 無法識別腔調
    }

    // 提取級別部分
    if (tableName.endsWith('基礎級')) {
      levelCode = '5'; // 基礎級對應代碼 5
    } else if (tableName.endsWith('初級')) {
      levelCode = '1'; // 初級對應代碼 1
    } else if (tableName.endsWith('中級')) {
      levelCode = '2'; // 中級對應代碼 2
    } else if (tableName.endsWith('中高級')) {
      levelCode = '3'; // 中高級對應代碼 3
    } else if (tableName.endsWith('高級')) {
      levelCode = '4'; // 高級對應代碼 4
    } else if (tableName.endsWith('教典')) {
      levelCode = 'gip';
    } else if (tableName.endsWith('外來語') || tableName.endsWith('外來')) {
      levelCode = 'lw'; // 客委會《客語外來語》
    } else {
      console.error('無法從 tableName 解析級別:', tableName);
      return null; // 無法識別級別
    }

    return { dialect: dialectCode, level: levelCode };
  }

  // --- 新增：所有已知的資料變數名稱 (用於「共腔尋詞」) ---
  const allKnownDataVars = [
    '四基',
    '四初',
    '四中',
    '四中高',
    '四高',
    '海基',
    '海初',
    '海中',
    '海中高',
    '海高',
    '大基',
    '大初',
    '大中',
    '大中高',
    '大高',
    '平基',
    '平初',
    '平中',
    '平中高',
    '平高',
    '安基',
    '安初',
    '安中',
    '安中高',
    '安高',
  ];

  // --- 新增：所有教典資料變數名稱 ---
  const allKnownGipDataVars = [
    '教典四',
    '教典海',
    '教典大',
    '教典平',
    '教典安',
    '教典南',
  ];

  // --- 客委會外來語（LW）資料變數名稱 ---
  const allKnownLwDataVars = ['四外', '海外', '大外', '平外', '安外'];

  // 新增：腔調代碼與腔調名稱的對應
  const DIALECT_CODE_TO_NAME = {
    si: '四縣',
    na: '南四縣',
    ha: '海陸',
    da: '大埔',
    rh: '饒平',
    zh: '詔安',
  };
  const DIALECT_NAME_TO_CODE = {
    四縣: 'si',
    南四縣: 'na',
    海陸: 'ha',
    大埔: 'da',
    饒平: 'rh',
    詔安: 'zh',
  };

  // --- 新增：當學習模式改變時，同步更新查詞腔調設定 ---
  function updateSearchDialect(dialectName) {
    if (!dialectName) return;

    // 1. 更新 localStorage
    localStorage.setItem('lastSearchDialect', dialectName);
    console.log(
      `學習模式觸發：查詞腔調已更新並儲存到 localStorage: "${dialectName}"`,
    );

    // 2. 更新查詞 popup 裡肚个 radio button
    const radioToSelect = document.querySelector(
      `#search-popup input[name="dialect"][value="${dialectName}"]`,
    );
    if (radioToSelect) {
      radioToSelect.checked = true;
      console.log(
        `學習模式觸發：查詞介面个腔調 radio button 已更新為 "${dialectName}"`,
      );
    } else {
      console.warn(`無法尋著對應个查詞腔調 radio button: "${dialectName}"`);
    }
  }

  // 加入新的可選參數：initialCategory, targetRowId
  /**
   * [新增] 取得目前頁面的基底 URL，並確保路徑中不包含 index.html。
   * @returns {URL} 一個新的 URL 物件。
   */
  function getBaseUrlWithoutIndex() {
    const url = new URL(window.location.href);
    if (url.pathname.endsWith('/index.html')) {
      url.pathname = url.pathname.slice(0, -10); // 拿掉 "index.html"
    }
    return url;
  }

  /**
   * [新增] 根據當前的腔調級別和類別，更新瀏覽器 URL 並新增一筆歷史紀錄。
   * @param {object} dialectInfo - 包含腔調級別資訊的物件。
   * @param {string} selectedCategory - 使用者選擇的類別名稱。
   */
  function updateUrlForCategory(dialectInfo, selectedCategory) {
    const dialectLevelCodes = extractDialectLevelCodes(dialectInfo.fullLvlName);
    if (dialectLevelCodes) {
      const newUrl = getBaseUrlWithoutIndex();
      newUrl.searchParams.set('dialect', dialectLevelCodes.dialect);
      newUrl.searchParams.set('level', dialectLevelCodes.level);
      newUrl.searchParams.set('category', selectedCategory);

      // 拿忒所有其他無相關个參數，確保 URL 淨俐
      newUrl.searchParams.delete('row');
      newUrl.searchParams.delete('focus');
      newUrl.searchParams.delete('musiid');
      newUrl.searchParams.delete('ca');
      newUrl.searchParams.delete('bidsu');
      newUrl.searchParams.delete('iab');
      newUrl.searchParams.delete('kiong');

      if (currentFamiliarityFilter && currentFamiliarityFilter !== 'all') {
        newUrl.searchParams.set('filter', currentFamiliarityFilter);
      } else {
        newUrl.searchParams.delete('filter');
      }

      // 只有在產生的新 URL 和當前 URL 不同的情況下，才執行 pushState
      if (newUrl.toString() !== window.location.href) {
        history.pushState({}, '', newUrl.toString());
        console.log(`URL 已更新: ${newUrl.toString()}`);
      }
    }
  }

  /**
   * 從資料中抽取所有類別，並依官方編號排序
   * @param {Array} data - 詞彙資料陣列
   * @returns {Array} - 排序後的類別陣列（含數字前綴，如 "1人體與醫療"）
   */
  function getOfficialCategories(data) {
    const cats = new Set();
    data.forEach((item) => {
      if (!item.分類) return;
      item.分類.split('｜').forEach((c) => {
        const trimmed = c.trim();
        if (trimmed) cats.add(trimmed);
      });
    });
    const tailOrder = { 諺語: 1, 官方毋曾分類: 2 };
    return Array.from(cats).sort((a, b) => {
      const matchA = a.match(/^\d+/); // 修正：使用錨點 ^ 確保只匹配開頭數字
      const matchB = b.match(/^\d+/);
      if (matchA && matchB) {
        return parseInt(matchA[0], 10) - parseInt(matchB[0], 10);
      }
      if (matchA) return -1;
      if (matchB) return 1;
      const tailA = tailOrder[a] || 0;
      const tailB = tailOrder[b] || 0;
      if (tailA !== tailB) return tailA - tailB;
      return a.localeCompare(b, 'zh-Hant');
    });
  }

  /**
   * 格式化類別標籤，將 "1人體與醫療" 轉換成 "1. 人體與醫療"
   * @param {string} catStr - 原始類別字串（如 "1人體與醫療"）
   * @returns {string} - 格式化後的類別標籤（如 "1. 人體與醫療"）
   */
  function formatCategoryLabel(catStr) {
    const match = catStr.match(/^(\d+)(.*)$/);
    if (match) {
      return `${parseInt(match[1], 10)}. ${match[2]}`;
    }
    return catStr;
  }

  /**
   * 動態渲染類別面板
   * @param {Array} categories - 類別陣列（含數字前綴，如 "1人體與醫療"）
   */
  function renderCategoryPanel(categories) {
    const catPanel = document.getElementById('cat-panel');
    if (!catPanel) return;

    catPanel.innerHTML = '再擇類別：\n          ';

    // 邊界處理：如果沒有類別，顯示提示訊息
    if (!categories || categories.length === 0) {
      console.warn('renderCategoryPanel: 沒有可用的類別資料');
      return;
    }

    categories.forEach((cat) => {
      const label = document.createElement('label');
      label.className = 'radioItem';

      const radio = document.createElement('input');
      radio.type = 'radio';
      radio.name = 'category';
      radio.className = 'radioButton';
      // 重要：radio.value 儲存不含數字前綴的類別名（如 "人體與醫療"），以確保書籤相容性
      radio.value = cat.replace(/^\d+/, '');

      // 顯示文字包含數字前綴（如 "1. 人體與醫療"）
      const labelText = formatCategoryLabel(cat);
      label.appendChild(radio);
      label.appendChild(document.createTextNode('\n            ' + labelText + '\n          '));
      catPanel.appendChild(label);
      catPanel.appendChild(document.createTextNode('\n          '));
    });
  }

  // --- 載入類別以後，摎第一筆詞捲到看得著个位所 ---
  // 使用者自家有捲過就毋搶。視窗（說明、最新消息）裡肚个捲動毋算。
  let lastUserScrollAt = -1;
  const noteUserScroll = (event) => {
    const target = event.target;
    if (target instanceof Element && target.closest('.modal-overlay, #dailyWordModal')) return;
    lastUserScrollAt = performance.now();
  };
  window.addEventListener('wheel', noteUserScroll, { passive: true, capture: true });
  window.addEventListener('touchmove', noteUserScroll, { passive: true, capture: true });
  window.addEventListener('keydown', (event) => {
    if (['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', ' '].includes(event.key)) {
      noteUserScroll(event);
    }
  }, true);
  window.addEventListener('pointerdown', (event) => {
    if (event.clientX >= document.documentElement.clientWidth) noteUserScroll(event); // 拖捲軸
  }, true);

  const FIRST_WORD_SCROLL_DELAY_MS = 250; // 等表格排好、換過摘要列原本个捲動
  const FIRST_WORD_SETTLE_DELAY_MS = 1200; // 等字型、說明橫幅落位，走位正補一擺

  /**
   * @param {number} since 這個時間（performance.now()）以後使用者有捲過，就毋徙畫面
   */
  function scrollToFirstWord(since) {
    const table = document.getElementById('category-table');
    if (!table) return;
    const attempt = () => {
      if (lastUserScrollAt > since || isPlaying || !table.isConnected) return;
      const row = table.querySelector('tbody tr');
      if (!row) return;
      const bar = document.getElementById('results-summary');
      const barBottom = bar && bar.offsetHeight
        ? (parseFloat(getComputedStyle(bar).top) || 0) + bar.offsetHeight
        : 0;
      const rect = row.getBoundingClientRect();
      if (rect.top >= barBottom && rect.bottom <= window.innerHeight) return; // 本來就看得著
      if (Math.abs(rect.top - barBottom - 8) <= 4) return; // 既經在定位
      const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({
        top: Math.max(0, window.scrollY + rect.top - barBottom - 8),
        behavior: reduceMotion ? 'auto' : 'smooth',
      });
    };
    setTimeout(attempt, FIRST_WORD_SCROLL_DELAY_MS);
    setTimeout(attempt, FIRST_WORD_SETTLE_DELAY_MS);
  }

  // --- generate() 函式從這裡開始 ---
  // 頂層个 createContextJumpButton() 要用，函式宣告會提升，在這位掛出去就好
  window.generate = generate;
  function generate(content, initialCategory = null, targetRowId = null, focusRowId = null) {
    console.log('Generate called for:', content.name);
    closeSandhiShowcase(); // 毋然詞表會畫在收起來个結果區
    lastCenteredRow = null; // Reset centered row on new data generation to prevent stale scrolling
    currentDataVarName = content.name; // Keep track of the active file var name
    currentActiveDialectLevelFullName = getFullLevelName(content.name);
    g_currentLevelData = [...content.content]; // Create a mutable copy to be sorted

    const isGipDataset = content.name.startsWith('教典');
    const 腔 = isGipDataset ? content.name.substring(2) : content.name.substring(0, 1);
    const 級 = isGipDataset ? '教典' : content.name.substring(1);
    const dialectInfo = getDialectInfo(腔, 級);

    if (dialectInfo.腔名) {
      currentDialect = dialectInfo.腔名;
      currentActiveMainDialectName = dialectInfo.腔名;
      updateSearchDialect(dialectInfo.腔名);
    }
    
    const gameControls = document.getElementById('game-controls');
    if (gameControls) gameControls.style.display = isGipDataset ? 'none' : 'block';

    // --- 動態渲染類別面板（使用官方類別順序） ---
    const officialCategories = getOfficialCategories(content.content);
    renderCategoryPanel(officialCategories);

    // --- BUG FIX: Sort level data according to UI category order for correct progress calculation ---
    // Moved here after panel rendering to ensure we use the current UI order.
    const categoryOrder = Array.from(
      document.querySelectorAll('#cat-panel input[name="category"]'),
    ).map((radio) => radio.value);

    const getSortIndex = (itemCategories) => {
      if (!itemCategories) return categoryOrder.length; // Put items without category at the end
      // 移除資料中類別的數字前綴以進行比對（多分類取第一個）
      const firstCat = itemCategories.split('｜')[0].trim();
      const cleanedItemCat = firstCat.replace(/^\d+/, '');
      for (let i = 0; i < categoryOrder.length; i++) {
        if (cleanedItemCat === categoryOrder[i]) {
          return i;
        }
      }
      return categoryOrder.length; // If no match found, put at the end
    };

    g_currentLevelData.sort((a, b) => {
      if (isGipDataset) {
        const numA = parseInt((a.編號 || '').replace(/^gip-/, ''), 10) || 0;
        const numB = parseInt((b.編號 || '').replace(/^gip-/, ''), 10) || 0;
        return numA - numB;
      }
      const indexA = getSortIndex(a.分類);
      const indexB = getSortIndex(b.分類);

      if (indexA !== indexB) {
        return indexA - indexB;
      }

      // If primary categories are the same, sort by the original '編號' to maintain internal order.
      const [catPartA, numPartA] = a.編號.split('-').map(Number);
      const [catPartB, numPartB] = b.編號.split('-').map(Number);
      if (catPartA !== catPartB) {
        return catPartA - catPartB;
      }
      return numPartA - numPartB;
    });
    // --- End of BUG FIX ---

    document.querySelectorAll('.radioItem').forEach((label) => {
      label.classList.remove('active-category');
    });
    if (!initialCategory && !targetRowId) {
      const progressDetailsSpan = document.getElementById('progressDetails');
      if (progressDetailsSpan) progressDetailsSpan.textContent = '';
    }

    // --- 在底下加入這一行，確保 categoryList 總是更新的 ---
    categoryList = Array.from(
      document.querySelectorAll('input[name="category"]'),
    ).map((radio) => radio.value);

    var contentContainer = document.getElementById('generated');
    contentContainer.innerHTML = '';

    const catPanel = document.getElementById('cat-panel');
    if (catPanel) {
      const catPanelClone = catPanel.cloneNode(true);
      catPanel.parentNode.replaceChild(catPanelClone, catPanel);
    } else {
      console.error('Could not find #cat-panel to clone.');
    }

    var radios = document.querySelectorAll('input[name="category"]');
    const radioLabels = document.querySelectorAll('.radioItem');

    radios.forEach(function (radio) {
      radio.addEventListener('change', function () {
        // 【關鍵修正】只在不是由程式碼觸發導航時才執行
        if (!isNavigatingViaCode) {
          // <--- 拿掉 !isCrossCategoryPlaying 以修正 regression
          if (this.checked) {
            const selectedCategory = this.value;

            // --- 將原本一大段 pushState 邏輯，替換成底下這一行 ---
            updateUrlForCategory(dialectInfo, selectedCategory);

            // 移除舊的樣式設定和進度詳情清除，統一由 buildTableAndSetupPlayback 處理
            radioLabels.forEach((label) =>
              label.classList.remove('active-category'),
            );
            const currentLabel = this.closest('.radioItem');
            if (currentLabel) {
              currentLabel.classList.add('active-category');
            }

            buildTableAndSetupPlayback(
              selectedCategory,
              g_currentLevelData,
              dialectInfo,
            );
            // 用鍵盤方向鍵揀類別時（:focus-visible）畫面留在選單，正做得繼續揀
            if (!this.matches(':focus-visible')) {
              scrollToFirstWord(performance.now());
            }
          }
        }
      });
    });

    if (initialCategory) {
      const targetRadio = document.querySelector(
        `input[name="category"][value="${initialCategory}"]`,
      );
      if (targetRadio) {
        targetRadio.checked = true;
        const targetLabel = targetRadio.closest('.radioItem');
        if (targetLabel) {
          radioLabels.forEach((label) =>
            label.classList.remove('active-category'),
          );
          targetLabel.classList.add('active-category');
        }
        // --- 【關鍵修正】在這裡手動呼叫 URL 更新函式 ---
        updateUrlForCategory(dialectInfo, initialCategory);

        buildTableAndSetupPlayback(
          initialCategory,
          g_currentLevelData,
          dialectInfo,
          targetRowId,
          focusRowId,
        );
      } else {
        console.warn('找不到要自動選擇的類別按鈕:', initialCategory);
      }
    } else {
      updatePageTitle([currentActiveDialectLevelFullName]);
      radios.forEach((radio) => (radio.checked = false));
      contentContainer.innerHTML =
        '<p style="text-align: center; margin-top: 20px;">請選擇一個類別來顯示詞彙。</p>';
      updateResultsSummaryVisibility();
      updateNewAudioControlsVisibility();
    }
    updateRepeatControlState();
    updateReturnButtonVisibility();
    setTimeout(adjustHeaderFontSizeOnOverflow, 0);
  }

  function isLineMatchingFilter(line, dataVarName, filter) {
    if (filter === 'all') return true;
    const isGip = Boolean(
      (line && (line.source === 'gip' || line.sourceType === 'gip')) ||
      (typeof dataVarName === 'string' && (dataVarName.startsWith('教典') || dataVarName.startsWith('gip')))
    );
    const sourcePrefix = isGip ? 'g' : 'c';
    const itemKey = `${sourcePrefix}${dataVarName}${line.編號}`;
    const favId = `${sourcePrefix}${dataVarName}${line.編號}:${line.客家語}`;

    if (filter === 'hard-only') {
      return typeof getFamiliarity === 'function' && getFamiliarity(itemKey) === -1;
    }
    if (filter === 'exclude-easy') {
      return typeof getFamiliarity === 'function' ? getFamiliarity(itemKey) !== 1 : true;
    }
    if (filter === 'fav-only') {
      return typeof DailyWord !== 'undefined' && DailyWord.isFav ? DailyWord.isFav(favId) : false;
    }
    return true;
  }

  function getFilterPrefix(filter) {
    if (filter === 'hard-only') return '[難詞] ';
    if (filter === 'exclude-easy') return '[熟詞外] ';
    if (filter === 'fav-only') return '[收囥詞] ';
    return '';
  }

  function getFilterSuffix(filter) {
    if (filter === 'hard-only') return '（難詞加強）';
    if (filter === 'exclude-easy') return '（加強無熟）';
    if (filter === 'fav-only') return '（收囥詞）';
    return '';
  }

  // 窄螢幕：過濾 dropdown 緊貼 #results-summary 下沿。摘要列高度會隨字體大細變，
  // 所以用實際量到个高度（sticky top + 本身高度）寫入 --fam-panel-top，毋用固定 px。
  function syncFamiliarityPanelTop(panel, summaryElem) {
    if (!panel || !summaryElem) return;
    const update = () => {
      if (summaryElem.offsetHeight === 0) return; // 摘要列隱藏時毋量
      const stickyTop = parseFloat(getComputedStyle(summaryElem).top) || 0;
      panel.style.setProperty(
        '--fam-panel-top',
        `${Math.ceil(stickyTop + summaryElem.offsetHeight)}px`,
      );
    };
    update();
    if (typeof ResizeObserver === 'function') {
      new ResizeObserver(update).observe(summaryElem);
    }
    window.addEventListener('resize', update);
  }

  function setupFamiliarityFilterUI() {
    let panel = document.getElementById('famFilterFloatingPanel');
    if (!panel) {
      panel = document.createElement('div');
      panel.id = 'famFilterFloatingPanel';
      panel.className = 'fam-filter-floating-panel';
      panel.innerHTML = `
        <div class="fam-filter-controls" id="famFilterControls">
          <select id="famFilterSelect" class="fam-filter-select" aria-label="詞彙過濾">
            <option value="all">全部</option>
            <option value="hard-only">難詞加強 🔴</option>
            <option value="exclude-easy">加強無熟</option>
            <option value="fav-only">收囥詞 ❤️</option>
          </select>
        </div>
      `;
      const summaryElem = document.getElementById('results-summary');
      if (summaryElem && summaryElem.parentNode) {
        summaryElem.parentNode.insertBefore(panel, summaryElem.nextSibling);
      } else {
        const headerElem = document.getElementById('header');
        if (headerElem && headerElem.parentNode) {
          headerElem.parentNode.insertBefore(panel, headerElem.nextSibling);
        } else {
          document.body.appendChild(panel);
        }
      }

      syncFamiliarityPanelTop(panel, summaryElem);

      const select = panel.querySelector('#famFilterSelect');
      select.value = currentFamiliarityFilter;
      select.addEventListener('change', (e) => {
        currentFamiliarityFilter = e.target.value;
        if (g_currentCategory && g_currentLevelData && g_currentDialectInfo) {
          updateUrlForCategory(g_currentDialectInfo, g_currentCategory);
          buildTableAndSetupPlayback(
            g_currentCategory,
            g_currentLevelData,
            g_currentDialectInfo,
          );
        }
      });
    } else {
      panel.style.display = 'flex';
      const select = panel.querySelector('#famFilterSelect');
      if (select) select.value = currentFamiliarityFilter;
    }
  }

  function hideFamiliarityFilterUI() {
    const panel = document.getElementById('famFilterFloatingPanel');
    if (panel) {
      panel.style.display = 'none';
    }
  }

  function updateCategorySummaryCount() {
    const summaryTextContent = document.getElementById('summary-text-content');
    if (!summaryTextContent) return;
    const currentCount = activeCategoryData.length;
    const originalText = summaryTextContent.dataset.originalText || '';
    const updatedOriginal = originalText.replace(/\(\d+\)/, `(${currentCount})`);
    summaryTextContent.dataset.originalText = updatedOriginal;
    summaryTextContent.textContent = `${updatedOriginal}${getFilterSuffix(currentFamiliarityFilter)}`;
    if (summaryTextContent.dataset.shareText) {
      summaryTextContent.dataset.shareText = `${SHARE_SITE_NAME}${updatedOriginal}`;
    }
  }

  function hasMatchingWordsAfterCategory(category, filter) {
    if (filter === 'all' || !Array.isArray(categoryList) || categoryList.length === 0) {
      return false;
    }
    const currentIdx = categoryList.indexOf(category);
    if (currentIdx === -1 || currentIdx >= categoryList.length - 1) {
      return false;
    }
    if (!g_currentLevelData || !Array.isArray(g_currentLevelData)) {
      return false;
    }
    const currentVar =
      currentDataVarName ||
      (g_currentDialectInfo && g_currentDialectInfo.腔 && g_currentDialectInfo.級
        ? g_currentDialectInfo.腔 + g_currentDialectInfo.級
        : '');
    const remainingCategories = new Set(categoryList.slice(currentIdx + 1));

    if (typeof beginFamiliarityBatch === 'function') beginFamiliarityBatch();
    try {
      return g_currentLevelData.some((line) => {
        if (!line.分類) return false;
        const hasCat = line.分類
          .split('｜')
          .some((c) => remainingCategories.has(c.trim().replace(/^\d+/, '')));
        if (!hasCat) return false;
        return isLineMatchingFilter(line, currentVar, filter);
      });
    } finally {
      if (typeof endFamiliarityBatch === 'function') endFamiliarityBatch();
    }
  }

  function renderFilteredEmptyState() {
    const contentContainer = document.getElementById('generated');
    if (!contentContainer) return;

    let emptyMsg = '本類別目前無符合條件个內容，故所全部無顯示';
    if (currentFamiliarityFilter === 'hard-only') {
      emptyMsg = '本類別目前無你設定个難詞，故所全部無顯示';
    } else if (currentFamiliarityFilter === 'exclude-easy') {
      emptyMsg = '本類別目前全部都係你設定个熟詞，故所全部無顯示';
    } else if (currentFamiliarityFilter === 'fav-only') {
      emptyMsg = '本類別目前你無收藏任何詞，故所全部無顯示';
    }

    if (
      currentFamiliarityFilter !== 'all' &&
      !hasMatchingWordsAfterCategory(g_currentCategory, currentFamiliarityFilter)
    ) {
      emptyMsg += '<br>係講緊停在這畫面，表示後背都無難詞／收囥詞吔';
      playEndOfPlayback();
    }

    contentContainer.innerHTML = `<p class="fam-filter-empty-msg" style="text-align: center; margin-top: 35px; font-size: 1.1em; color: var(--main-text-color); opacity: 0.85;">${emptyMsg}</p>`;
    updateNewAudioControlsVisibility();
    const navBottom = renderCategoryNavBottom(g_currentCategory);
    if (navBottom) {
      contentContainer.appendChild(navBottom);
    }
  }

  function checkAndFilterOutRow(tr) {
    if (currentFamiliarityFilter === 'all') return;
    // 防禦：僅限主分類表格（#category-table）且具備 lineNo 與 itemKey 的資料列才執行主表消行
    if (!tr || !tr.closest('#category-table') || !tr.dataset.lineNo || !tr.dataset.itemKey) return;
    const itemKey = tr.dataset.itemKey;
    const favId = tr.dataset.favId;
    const lineNo = tr.dataset.lineNo;

    let stillMatches = true;
    if (currentFamiliarityFilter === 'hard-only') {
      stillMatches = typeof getFamiliarity === 'function' && getFamiliarity(itemKey) === -1;
    } else if (currentFamiliarityFilter === 'exclude-easy') {
      stillMatches = typeof getFamiliarity === 'function' ? getFamiliarity(itemKey) !== 1 : true;
    } else if (currentFamiliarityFilter === 'fav-only') {
      stillMatches = typeof DailyWord !== 'undefined' && DailyWord.isFav ? DailyWord.isFav(favId) : false;
    }

    if (!stillMatches) {
      const isCurrentPlayingRow = isPlaying && (
        tr.id === 'nowPlaying' ||
        tr.classList.contains('now-playing') ||
        (activeCategoryData[currentAudioIndex] && activeCategoryData[currentAudioIndex].編號 === lineNo)
      );

      if (isCurrentPlayingRow) {
        if (isSingleWordLooping) stopSingleWordLoop();

        // --- 正在播放的那一行被消掉：無縫由下一行馬上遞補播放 ---
        // 1. 作廢舊行的所有非同步播放回呼（重複播放、句音檔排程等）
        audioAbortController.abort();
        audioAbortController = new AbortController();
        playbackSessionId = Date.now();
        const currentSession = playbackSessionId;

        // 2. 立即停止當前正在播放的音訊
        if (currentAudio) {
          try {
            currentAudio.pause();
            currentAudio.currentTime = 0;
          } catch (e) {}
          currentAudio = null;
        }

        // 3. 立即移除 DOM 與陣列資料
        tr.remove();
        const idx = activeCategoryData.findIndex((item) => item.編號 === lineNo);
        if (idx !== -1) {
          activeCategoryData.splice(idx, 1);
          if (idx < lastLoadedIndex) {
            lastLoadedIndex = Math.max(0, lastLoadedIndex - 1);
          }
          if (idx < firstLoadedIndex) {
            firstLoadedIndex = Math.max(0, firstLoadedIndex - 1);
          }
        }
        updateCategorySummaryCount();
        syncProgressWithCurrentMode();

        // 4. 檢查是否已無項目
        const tbody = document.querySelector('#category-table tbody');
        if ((!tbody || tbody.children.length === 0) && activeCategoryData.length === 0) {
          stopPlayback();
          renderFilteredEmptyState();
          return;
        }

        // 5. 確保播放狀態為進行中，無縫播放遞補上來的這一行
        isPlaying = true;
        isPaused = false;
        if (currentAudioIndex < activeCategoryData.length) {
          playAudio(currentAudioIndex, currentSession);
        } else {
          // 已到本類別最後一筆，前進下一類別
          advanceToNextCategory();
        }
      } else {
        // --- 非正在播放的行：平滑淡出後移除 ---
        tr.style.transition = 'opacity 0.25s ease, transform 0.25s ease';
        tr.style.opacity = '0';
        tr.style.transform = 'scale(0.96)';
        setTimeout(() => {
          tr.remove();
          const idx = activeCategoryData.findIndex((item) => item.編號 === lineNo);
          if (idx !== -1) {
            activeCategoryData.splice(idx, 1);
            if (idx < currentAudioIndex) {
              currentAudioIndex--;
            }
            if (idx < lastLoadedIndex) {
              lastLoadedIndex = Math.max(0, lastLoadedIndex - 1);
            }
            if (idx < firstLoadedIndex) {
              firstLoadedIndex = Math.max(0, firstLoadedIndex - 1);
            }
          }
          updateCategorySummaryCount();
          syncProgressWithCurrentMode();
          const tbody = document.querySelector('#category-table tbody');
          if ((!tbody || tbody.children.length === 0) && activeCategoryData.length === 0) {
            if (isPlaying) {
              stopPlayback();
            }
            renderFilteredEmptyState();
          }
        }, 250);
      }
    }
  }

  function buildTableAndSetupPlayback(
    category,
    vocabularyArray,
    dialectInfo,
    autoPlayTargetRowId = null,
    focusRowId = null, // 專屬連結：載入該行前後 20 行並捲到該行，但毋播放
  ) {
    const contentContainer = document.getElementById('generated');

    if (isSingleWordLooping) {
      stopSingleWordLoop();
    }

    // 1. Reset global state for the new category
    g_currentDialectInfo = dialectInfo;
    g_currentCategory = category;
    g_audioElementsList = []; // This list is no longer pre-populated, but kept for potential future use
    g_bookmarkButtonsList = [];
    currentAudioIndex = 0;
    isPlaying = false;
    isPaused = false;
    window.removeEventListener('scroll', scrollHandler); // Remove old listener

    // 2. Filter data by category first
    const rawCategoryData = vocabularyArray.filter(
      (line) =>
        line.分類 &&
        line.分類
          .split('｜')
          .some((c) => c.trim().replace(/^\d+/, '') === category),
    );

    if (rawCategoryData.length === 0) {
      // If in cross-category playback mode, handle advancing automatically
      if (isCrossCategoryPlaying) {
        console.log(
          `Category "${category}" is empty, playing notification and skipping.`,
        );
        contentContainer.innerHTML = `<p style="text-align: center; margin-top: 20px;">${dialectInfo.級名} 無「${category}」个內容，馬上跳到下一類...</p>`;
        updateResultsSummaryVisibility(); // Update summary to show the message

        const emptyCategoryAudio = new Audio('empty_category.mp3');

        // Play the sound, then advance. If sound fails, advance immediately.
        emptyCategoryAudio.addEventListener('ended', advanceToNextCategory);
        emptyCategoryAudio.play().catch((err) => {
          console.error(
            'Could not play empty_category.mp3, skipping directly.',
            err,
          );
          advanceToNextCategory();
        });
      } else {
        // Original behavior when not in continuous play mode
        contentContainer.innerHTML = `<p style="text-align: center; margin-top: 20px;">${dialectInfo.級名} 無「${category}」个內容。</p>`;
        updateNewAudioControlsVisibility();
        hideFamiliarityFilterUI();
        updateResultsSummaryVisibility();
      }
      return; // Important to stop further execution for this empty category
    }

    // 2.1 套用熟悉度與收藏過濾
    const currentVar = currentDataVarName || (dialectInfo.腔 && dialectInfo.級 ? (dialectInfo.腔 + dialectInfo.級) : '');
    if (typeof beginFamiliarityBatch === 'function') beginFamiliarityBatch();
    try {
      activeCategoryData = rawCategoryData.filter(line => isLineMatchingFilter(line, currentVar, currentFamiliarityFilter));
    } finally {
      if (typeof endFamiliarityBatch === 'function') endFamiliarityBatch();
    }
    const totalResults = activeCategoryData.length;

    if (totalResults === 0) {
      if (isCrossCategoryPlaying) {
        const hasWordsAfter = hasMatchingWordsAfterCategory(
          category,
          currentFamiliarityFilter,
        );
        if (hasWordsAfter) {
          console.log(
            `類別「${category}」過濾後無項目，但後續類別仍有符合項目，自動跳下一類...`,
          );
          advanceToNextCategory();
          return;
        } else {
          isCrossCategoryPlaying = false;
        }
      }

      setupFamiliarityFilterUI();
      renderFilteredEmptyState();

      const summaryTextContent = document.getElementById('summary-text-content');
      const displayLvlName = getMeinungDisplayName(dialectInfo.腔名, dialectInfo.fullLvlName);
      if (summaryTextContent) {
        const fullCategoryName = getFullOfficialCategoryName(category, rawCategoryData);
        const formattedCategory = formatCategoryLabel(fullCategoryName);
        const summaryText = `${displayLvlName}：${formattedCategory} (0)`;
        summaryTextContent.textContent = `${summaryText}${getFilterSuffix(currentFamiliarityFilter)}`;
        summaryTextContent.dataset.originalText = summaryText;
        summaryTextContent.dataset.shareText = `${SHARE_SITE_NAME}${summaryText}`;
      }

      const fullCategoryName = getFullOfficialCategoryName(category, rawCategoryData);
      const formattedCategory = formatCategoryLabel(fullCategoryName);
      updatePageTitle([displayLvlName, formattedCategory]);
      setTimeout(adjustHeaderFontSizeOnOverflow, 0);
      updateResultsSummaryVisibility();
      return;
    }

    // 3. Determine initial rendering range
    let start = 0;
    if (autoPlayTargetRowId) {
      const normalizedTargetId = normalizeRowId(autoPlayTargetRowId);
      const targetIndex = activeCategoryData.findIndex(
        (item) => item.編號.split('-')[1] === normalizedTargetId,
      );
      if (targetIndex !== -1) {
        start = Math.floor(targetIndex / ITEMS_PER_LOAD) * ITEMS_PER_LOAD;
      }
    }
    let end = Math.min(start + ITEMS_PER_LOAD, totalResults);
    let focusIndex = -1;
    if (!autoPlayTargetRowId && focusRowId) {
      const normalizedFocusId = normalizeRowId(focusRowId);
      focusIndex = activeCategoryData.findIndex(
        (item) => normalizeRowId(item.編號.split('-')[1]) === normalizedFocusId,
      );
      if (focusIndex !== -1) {
        start = Math.max(0, focusIndex - ITEMS_PER_LOAD);
        end = Math.min(focusIndex + ITEMS_PER_LOAD + 1, totalResults);
      }
    }
    firstLoadedIndex = start;
    lastLoadedIndex = end;
    const initialItems = activeCategoryData.slice(
      firstLoadedIndex,
      lastLoadedIndex,
    );

    // 4. Render the initial chunk of items (no return value handled)
    renderCategoryItems(
      initialItems,
      dialectInfo,
      category,
      true,
      totalResults,
      autoPlayTargetRowId || focusRowId,
    );

    // 5. Setup controls and event listeners
    setupPlaybackControls(
      dialectInfo,
      category,
      totalResults,
      autoPlayTargetRowId,
    );
    setupFamiliarityFilterUI();
    setupDynamicEventListeners(dialectInfo, category);

    // 6. Setup infinite scroll
    if (totalResults > ITEMS_PER_LOAD) {
      window.addEventListener('scroll', scrollHandler);
    }

    // 7. Handle auto-play for the specific row if requested
    if (autoPlayTargetRowId) {
      handleAutoPlay(autoPlayTargetRowId, dialectInfo, category);
    }
    // 專屬連結（focus）：只捲到該行並閃一下，毋播放
    else if (focusIndex !== -1) {
      const focusAnchor = document.querySelector(
        `#category-table a[name="${activeCategoryData[focusIndex].編號.split('-')[1]}"]`,
      );
      const focusTr = focusAnchor && focusAnchor.closest('tr');
      if (focusTr) {
        isRepositioning = true;
        setTimeout(() => {
          focusTr.scrollIntoView({ behavior: 'smooth', block: 'center' });
          focusTr.classList.add('focus-row-flash');
          setTimeout(() => focusTr.classList.remove('focus-row-flash'), 3000);
          setTimeout(() => {
            isRepositioning = false;
          }, 800);
        }, 150);
      }
    }
    // --- 在此處新增 else if 區塊 ---
    else if (isCrossCategoryPlaying) {
      // 如果是跨類別播放，自動從新類別的第一筆開始
      console.log('偵測到 isCrossCategoryPlaying，自動從頭播放。');
      startPlayingFromIndex(0); // 行動裝置頂項螢幕關忒个時節，setTimeout 會中斷跨類別放送！下後都莫再過加 setTimeout！
    }

    // 8. Final UI updates
    const fullCategoryName = getFullOfficialCategoryName(
      category,
      vocabularyArray,
    );
    const formattedCategory = formatCategoryLabel(fullCategoryName);
    const displayLvlName = getMeinungDisplayName(dialectInfo.腔名, dialectInfo.fullLvlName);
    updatePageTitle([displayLvlName, formattedCategory]);
    setTimeout(adjustHeaderFontSizeOnOverflow, 0);
    updateResultsSummaryVisibility();
    if (!autoPlayTargetRowId && !focusRowId && !isCrossCategoryPlaying) {
      syncProgressWithCurrentMode();
    }
    isCrossCategoryPlaying = false; // 這隻旗標應該愛放在這位，做毋得放在函式最頭前
  }

  function updateFamBtnGroup(famGroup, itemKey) {
    const easyBtn = famGroup.querySelector('.easy-btn');
    const hardBtn = famGroup.querySelector('.hard-btn');
    if (!easyBtn || !hardBtn) return;

    const currentGrade = typeof getFamiliarity === 'function' ? getFamiliarity(itemKey) : 0;
    const suggestion = typeof getFamiliaritySuggestion === 'function' ? getFamiliaritySuggestion(itemKey) : null;

    // 易 按鈕
    if (currentGrade === 1) {
      if (suggestion === 'cancel-easy') {
        easyBtn.innerHTML = '熟？';
        easyBtn.title = '這隻詞對你像形過難，敢愛取消「熟」標記？';
        easyBtn.className = 'fam-btn easy-btn active suggest-cancel';
      } else {
        easyBtn.innerHTML = '🟢';
        easyBtn.title = '已標記做熟（點擊取消）';
        easyBtn.className = 'fam-btn easy-btn active';
      }
    } else {
      if (suggestion === 'easy') {
        easyBtn.innerHTML = '熟？';
        easyBtn.title = '你像形對這隻詞有熟，敢愛標熟？';
        easyBtn.className = 'fam-btn easy-btn suggest-easy';
      } else {
        easyBtn.innerHTML = '🟢';
        easyBtn.title = '標記做熟';
        easyBtn.className = 'fam-btn easy-btn';
      }
    }

    // 難 按鈕
    if (currentGrade === -1) {
      if (suggestion === 'cancel-hard') {
        hardBtn.innerHTML = '難？';
        hardBtn.title = '你像形對這隻詞有熟，敢愛取消「困難」標記？';
        hardBtn.className = 'fam-btn hard-btn active suggest-cancel';
      } else {
        hardBtn.innerHTML = '🔴';
        hardBtn.title = '已標記做困難（點擊取消）';
        hardBtn.className = 'fam-btn hard-btn active';
      }
    } else {
      if (suggestion === 'hard') {
        hardBtn.innerHTML = '難？';
        hardBtn.title = '這隻詞對你像形過難，敢愛標難？';
        hardBtn.className = 'fam-btn hard-btn suggest-hard';
      } else {
        hardBtn.innerHTML = '🔴';
        hardBtn.title = '標記做困難';
        hardBtn.className = 'fam-btn hard-btn';
      }
    }
  }
  window.updateFamBtnGroup = updateFamBtnGroup;

  /**
   * 渲染 CERT 主表底部的「上一類」、「下一類」導覽按鈕
   * @param {string} category - 目前類別代碼
   * @returns {HTMLElement|null}
   */
  function renderCategoryNavBottom(category) {
    if (!categoryList || categoryList.length <= 1) return null;

    const currentIdx = categoryList.indexOf(category);
    if (currentIdx === -1) return null;

    const navContainer = document.createElement('div');
    navContainer.id = 'categoryNavBottom';
    navContainer.className = 'category-nav-bottom';

    // 上一類
    const prevBtn = document.createElement('button');
    prevBtn.type = 'button';
    prevBtn.className = 'cat-nav-btn prev-cat-btn';

    if (currentIdx > 0) {
      const prevCatValue = categoryList[currentIdx - 1];
      const prevCatLabel = typeof formatCategoryLabel === 'function'
        ? formatCategoryLabel(prevCatValue)
        : prevCatValue;
      prevBtn.innerHTML = `
        <i class="fas fa-chevron-left"></i>
        <div class="cat-nav-text">
          <span class="cat-nav-label">上一類</span>
          <span class="cat-nav-name" title="${prevCatLabel}">${prevCatLabel}</span>
        </div>
      `;
      prevBtn.onclick = () => {
        const prevRadio = document.querySelector(`input[name="category"][value="${prevCatValue}"]`);
        if (prevRadio) {
          prevRadio.click();
        }
      };
    } else {
      prevBtn.disabled = true;
      prevBtn.innerHTML = `
        <i class="fas fa-chevron-left"></i>
        <div class="cat-nav-text">
          <span class="cat-nav-label">上一類</span>
          <span class="cat-nav-name">已是第一類</span>
        </div>
      `;
    }

    // 下一類
    const nextBtn = document.createElement('button');
    nextBtn.type = 'button';
    nextBtn.className = 'cat-nav-btn next-cat-btn';

    if (currentIdx < categoryList.length - 1) {
      const nextCatValue = categoryList[currentIdx + 1];
      const nextCatLabel = typeof formatCategoryLabel === 'function'
        ? formatCategoryLabel(nextCatValue)
        : nextCatValue;
      nextBtn.innerHTML = `
        <div class="cat-nav-text">
          <span class="cat-nav-label">下一類</span>
          <span class="cat-nav-name" title="${nextCatLabel}">${nextCatLabel}</span>
        </div>
        <i class="fas fa-chevron-right"></i>
      `;
      nextBtn.onclick = () => {
        const nextRadio = document.querySelector(`input[name="category"][value="${nextCatValue}"]`);
        if (nextRadio) {
          nextRadio.click();
        }
      };
    } else {
      nextBtn.disabled = true;
      nextBtn.innerHTML = `
        <div class="cat-nav-text">
          <span class="cat-nav-label">下一類</span>
          <span class="cat-nav-name">已是最後一類</span>
        </div>
        <i class="fas fa-chevron-right"></i>
      `;
    }

    navContainer.appendChild(prevBtn);
    navContainer.appendChild(nextBtn);
    return navContainer;
  }

  function renderCategoryItems(
    itemsToRender,
    dialectInfo,
    category,
    isInitialLoad,
    totalResults,
    autoPlayTargetRowId = null,
    prepend = false,
    isInfiniteScroll = false,
  ) {
    const contentContainer = document.getElementById('generated');
    let table = document.getElementById('category-table');
    let tbody;

    if (isInitialLoad) {
      // --- Auto Bookmark Mode: Clean up audio event listeners before clearing ---
      const existingTable = document.getElementById('category-table');
      if (existingTable) {
        const audioElements = existingTable.querySelectorAll('audio.media');
        audioElements.forEach((audio) => {
          const handler = audioPlayHandlers.get(audio);
          if (handler) {
            audio.removeEventListener('play', handler);
            audioPlayHandlers.delete(audio);
          }
        });
      }
      // --- End of Auto Bookmark Mode ---

      contentContainer.innerHTML = '';
      updateNewAudioControlsVisibility();

      const summaryTextContent = document.getElementById(
        'summary-text-content',
      );
      if (summaryTextContent) {
        const fullCategoryName = getFullOfficialCategoryName(
          category,
          activeCategoryData,
        );
        const formattedCategory = formatCategoryLabel(fullCategoryName);

        const displayLvlName = getMeinungDisplayName(dialectInfo.腔名, dialectInfo.fullLvlName);

        let summaryText = `${displayLvlName}：${formattedCategory}`;
        if (totalResults > 0) {
          summaryText += ` (${totalResults})`;
        }
        summaryTextContent.textContent = `${summaryText}${getFilterSuffix(currentFamiliarityFilter)}`;
        summaryTextContent.dataset.originalText = summaryText; // Set data attribute with the full text
        summaryTextContent.dataset.shareText = `${SHARE_SITE_NAME}${summaryText}`;
        const resultsSummaryContainer =
          document.getElementById('results-summary');
        if (resultsSummaryContainer && !autoPlayTargetRowId) {
          resultsSummaryContainer.scrollIntoView({
            behavior: 'smooth',
            block: 'center',
          });
        }
      }

      table = document.createElement('table');
      table.id = 'category-table';
      table.setAttribute('width', '100%');
      tbody = table.createTBody();
      contentContainer.appendChild(table);

      const navBottom = renderCategoryNavBottom(category);
      if (navBottom) {
        contentContainer.appendChild(navBottom);
      }
    } else {
      table = document.getElementById('category-table');
      tbody = table.tBodies[0];
    }

    if (!table || !tbody) {
      console.error('renderCategoryItems: Table or tbody does not exist!');
      return;
    }

    const isGipData = Boolean(
      dialectInfo && dialectInfo.fullLvlName && dialectInfo.fullLvlName.includes('教典')
    );
    const isLoanwords = Boolean(dialectInfo && dialectInfo.級 === '外');
    const fragment = document.createDocumentFragment();

    for (const line of itemsToRender) {
      const originalRowId = line.編號.split('-')[1];

      const missingAudioInfo =
        typeof getMissingAudioInfo === 'function'
          ? getMissingAudioInfo(dialectInfo.fullLvlName, category, line.編號)
          : null;
      let mediaYr = dialectInfo.generalMediaYr;
      let pre112Insertion詞 = '',
        pre112Insertion句 = '';
      let 詞目錄級 = dialectInfo.目錄級,
        句目錄級 = dialectInfo.目錄級;
      let mediaNo = '';
      var no = line.編號.split('-');
      if (no[0] <= 9) no[0] = '0' + no[0];
      if (no[1] <= 9) no[1] = '0' + no[1];
      if (no[1] <= 99) no[1] = '0' + no[1];
      mediaNo = no[1];
      const index = dialectInfo.例外音檔.findIndex(
        ([編號]) => 編號 === line.編號,
      );
      if (index !== -1) {
        const matchedElement = dialectInfo.例外音檔[index];
        mediaYr = matchedElement[1];
        mediaNo = matchedElement[2];
        pre112Insertion詞 = 'w/';
        pre112Insertion句 = 's/';
        if (dialectInfo.目錄另級 !== undefined) {
          詞目錄級 = dialectInfo.目錄另級;
          句目錄級 = dialectInfo.目錄另級;
        }
      }
      const 詞目錄 = `${詞目錄級}/${dialectInfo.檔腔}/${pre112Insertion詞}${dialectInfo.檔級}${dialectInfo.檔腔}`;
      const 句目錄 = `${句目錄級}/${dialectInfo.檔腔}/${pre112Insertion句}${dialectInfo.檔級}${dialectInfo.檔腔}`;
      const item = document.createElement('tr');
      item.dataset.lineNo = line.編號;

      const td1 = document.createElement('td');
      td1.className = 'no';
      td1.dataset.label = '編號';
      const anchor = document.createElement('a');
      anchor.name = originalRowId;
      td1.appendChild(anchor);
      const bookmarkBtn = document.createElement('button');
      bookmarkBtn.className = 'bookmarkBtn number-btn';
      bookmarkBtn.dataset.rowId = originalRowId;
      bookmarkBtn.innerHTML = `${line.編號} <i class="fas fa-bookmark"></i>`;
      td1.appendChild(bookmarkBtn);

      // Add the cross-dialect comparison button only if there are matches
      const crossDialectResults = findCrossDialectRows(line, dialectInfo, isGipData);
      if (crossDialectResults.length > 0) {
        const crossDialectBtn = document.createElement('button');
        crossDialectBtn.className = 'crossDialectBtn';
        crossDialectBtn.title = '跨腔調對照';
        crossDialectBtn.innerHTML = '<i class="fas fa-plus-circle"></i>';
        crossDialectBtn.addEventListener('click', (event) => {
          toggleAccordion(event, line, dialectInfo);
        });
        td1.appendChild(crossDialectBtn);
      }

      const currentVar = currentDataVarName || (dialectInfo.腔 && dialectInfo.級 ? (dialectInfo.腔 + dialectInfo.級) : '');
      const isGip = Boolean(
        isGipData ||
        (line && (line.source === 'gip' || line.sourceType === 'gip')) ||
        (typeof currentVar === 'string' && currentVar.startsWith('教典')) ||
        (dialectInfo && dialectInfo.fullLvlName && dialectInfo.fullLvlName.includes('教典'))
      );
      const gipWordAudioUrl = isGip ? constructWordAudioUrl(line, currentVar) : null;
      const hasWordAudio = !isLoanwords && !(missingAudioInfo && missingAudioInfo.word === false) && (!isGip || Boolean(gipWordAudioUrl));
      const hasSentenceAudio = Boolean(
        !isLoanwords &&
        !isGip &&
        line.例句 &&
        line.例句.trim() !== '' &&
        dialectInfo.級名 !== '高級' &&
        !(missingAudioInfo && missingAudioInfo.sentence === false)
      );
      const hasAnyAudio = hasWordAudio || hasSentenceAudio;

      if (isLoanwords || isGip || hasAnyAudio) {
        const playBtn = document.createElement('button');
        playBtn.className = 'playFromThisRow';
        playBtn.dataset.rowId = originalRowId;
        playBtn.title = '從此列播放';
        playBtn.innerHTML = '<i class="fas fa-play"></i>';
        td1.appendChild(playBtn);
      }

      if (!isLoanwords && hasAnyAudio) {
        const loopOneBtn = document.createElement('button');
        loopOneBtn.className = 'loop-one-btn';
        loopOneBtn.dataset.rowId = originalRowId;
        loopOneBtn.title = '循環播放此行';
        loopOneBtn.innerHTML = '<i class="fas fa-repeat"></i>';
        td1.appendChild(loopOneBtn);
      }

      // 複製此詞專屬連結（載入前後 20 行，但毋自動播放）
      const copyWordLinkBtn = document.createElement('button');
      copyWordLinkBtn.className = 'copy-word-link-btn copy-url-btn'; // 鈕樣式共 result-summary 个複製網址鈕
      copyWordLinkBtn.dataset.rowId = originalRowId;
      copyWordLinkBtn.title = '複製此詞連結';
      copyWordLinkBtn.innerHTML = '<i class="fas fa-link"></i>';
      td1.appendChild(copyWordLinkBtn);

      // --- 收藏 + 熟悉度標記按鈕（接在 td1 現有按鈕後） ---
      const famBr = document.createElement('br');
      famBr.className = 'fam-btn-br';
      td1.appendChild(famBr);
      const famGroup = document.createElement('span');
      famGroup.className = 'fam-btn-group';
      const sourcePrefix = isGip ? 'g' : 'c';
      const itemKey = `${sourcePrefix}${currentVar}${line.編號}`;
      const favId = `${sourcePrefix}${currentVar}${line.編號}:${line.客家語}`;

      // ❤️ 收藏按鈕
      const favBtn = document.createElement('button');
      favBtn.className = 'fam-btn fav-btn';
      favBtn.title = '收藏';
      const isFaved = typeof DailyWord !== 'undefined'
        && DailyWord.isFav
        && DailyWord.isFav(favId);
      favBtn.innerHTML = '❤️';
      favBtn.dataset.favId = favId;
      favBtn.dataset.itemKey = itemKey;
      if (isFaved) favBtn.classList.add('faved');

      // 🟢 易 按鈕
      const easyBtn = document.createElement('button');
      easyBtn.className = 'fam-btn easy-btn';
      easyBtn.dataset.itemKey = itemKey;

      // 🔴 難 按鈕
      const hardBtn = document.createElement('button');
      hardBtn.className = 'fam-btn hard-btn';
      hardBtn.dataset.itemKey = itemKey;

      famGroup.appendChild(favBtn);
      famGroup.appendChild(easyBtn);
      famGroup.appendChild(hardBtn);
      updateFamBtnGroup(famGroup, itemKey);
      td1.appendChild(famGroup);

      item.dataset.itemKey = itemKey;
      item.dataset.favId = favId;
      item.appendChild(td1);

      const td2 = document.createElement('td');
      td2.dataset.label = '詞彙';
      renderVocabWithVariants(td2, line, dialectInfo, isGipData);
      td2.appendChild(document.createElement('br'));
      if (!hasWordAudio) {
        const dummyAudio = document.createElement('audio');
        dummyAudio.className = 'media';
        dummyAudio.dataset.skip = 'true';
        dummyAudio.style.display = 'none';
        td2.appendChild(dummyAudio);
        // 無詞音檔：蝸牛殼紋鈕（自動放送會用過渡音檔填充）
        attachCellTransitionButton(td2);
      } else {
        const audio1 = document.createElement('audio');
        audio1.className = 'media';
        audio1.controls = true;
        audio1.preload = 'none';
        let wordAudioSrc = applyAudioProxy(
          isGip
            ? gipWordAudioUrl
            : `https://elearning.hakka.gov.tw/hakka/files/cert/vocabulary/${mediaYr}/${詞目錄}-${no[0]}-${mediaNo}.mp3`,
        );
        audio1.src = wordAudioSrc;
        applyAudioDialectAttrs(audio1, getWordAudioDialectAttrs(line, dialectInfo.腔, isGipData)); // 學習事件層：腔別標記

        // --- Auto Bookmark Mode: Add play event listener with proper cleanup ---
        const wordPlayHandler = () => {
          const autoBookmarkEnabled =
            localStorage.getItem('autoBookmarkMode') === 'true';
          if (autoBookmarkEnabled && dialectInfo.腔 && dialectInfo.級) {
            const itemIndex = activeCategoryData.findIndex(
              (item) => item.編號 === line.編號,
            );
            if (itemIndex !== -1) {
              const paddedRowId = padRowIdForLegacy(originalRowId);
              const totalRows = activeCategoryData.length;
              const percentage = (((itemIndex + 1) / totalRows) * 100).toFixed(
                2,
              );
              saveBookmark(
                paddedRowId,
                percentage,
                category,
                dialectInfo.fullLvlName,
                false,
              );
            }
          }
        };

        // Remove old handler if exists
        const oldHandler = audioPlayHandlers.get(audio1);
        if (oldHandler) {
          audio1.removeEventListener('play', oldHandler);
        }

        // Add new handler and store it
        audio1.addEventListener('play', wordPlayHandler);
        audioPlayHandlers.set(audio1, wordPlayHandler);
        // --- End of Auto Bookmark Mode ---

        audio1.controls = false; // 原生播放列改用格頭个喇叭鈕
        td2.appendChild(audio1);
        attachCellSpeakerButton(td2, audio1, '放詞彙音檔');
      }
      const meaningSpan = document.createElement('span');
      meaningSpan.innerHTML = line.華語詞義
        .replace(/"/g, '')
        .replace(/\n/g, '<br>');
      td2.appendChild(meaningSpan);
      if (line.備註 && line.備註.trim() !== '') {
        const notesP = document.createElement('p');
        notesP.className = 'notes';
        notesP.textContent = `（${line.備註}）`;
        td2.appendChild(notesP);
      }
      wrapCellWithAudioMark(td2);
      item.appendChild(td2);

      const td3 = document.createElement('td');
      td3.dataset.label = '例句';
      if (line.例句 && line.例句.trim() !== '') {
        const sentenceSpan = document.createElement('span');
        sentenceSpan.className = 'sentence';
        const rawSentence = line.例句
          .replace(/"/g, '')
          .replace(/\n/g, '<br>');
        sentenceSpan.innerHTML = typeof formatSentenceVariants === 'function'
          ? formatSentenceVariants(rawSentence, line.腔調 || dialectInfo.腔名 || dialectInfo.腔)
          : rawSentence;
        td3.appendChild(sentenceSpan);
        td3.appendChild(document.createElement('br'));
        const translationText = document.createElement('span');
        translationText.className = 'sentence-translation';
        translationText.innerHTML = line.翻譯
          .replace(/"/g, '')
          .replace(/\n/g, '<br>');
        td3.appendChild(translationText);

        if (
          isLoanwords ||
          isGip ||
          dialectInfo.級名 === '高級' ||
          (missingAudioInfo && missingAudioInfo.sentence === false)
        ) {
          const dummyAudio = document.createElement('audio');
          dummyAudio.className = 'media';
          dummyAudio.dataset.skip = 'true';
          dummyAudio.style.display = 'none';
          td3.appendChild(dummyAudio);
          // 無句音檔：蝸牛殼紋鈕（自動放送會用過渡音檔填充）
          attachCellTransitionButton(td3);
        } else {
          const audio2 = document.createElement('audio');
          audio2.className = 'media';
          audio2.controls = true;
          audio2.preload = 'none';
          audio2.controls = false; // 原生播放列改用格頭个喇叭鈕
          audio2.src = applyAudioProxy(`https://elearning.hakka.gov.tw/hakka/files/cert/vocabulary/${mediaYr}/${句目錄}-${no[0]}-${mediaNo}s.mp3`);

          // --- Auto Bookmark Mode: Add play event listener with proper cleanup ---
          const sentencePlayHandler = () => {
            const autoBookmarkEnabled =
              localStorage.getItem('autoBookmarkMode') === 'true';
            if (autoBookmarkEnabled && dialectInfo.腔 && dialectInfo.級) {
              const itemIndex = activeCategoryData.findIndex(
                (item) => item.編號 === line.編號,
              );
              if (itemIndex !== -1) {
                const paddedRowId = padRowIdForLegacy(originalRowId);
                const totalRows = activeCategoryData.length;
                const percentage = (
                  ((itemIndex + 1) / totalRows) *
                  100
                ).toFixed(2);
                saveBookmark(
                  paddedRowId,
                  percentage,
                  category,
                  dialectInfo.fullLvlName,
                  false,
                );
              }
            }
          };

          // Remove old handler if exists
          const oldHandler = audioPlayHandlers.get(audio2);
          if (oldHandler) {
            audio2.removeEventListener('play', oldHandler);
          }

          // Add new handler and store it
          audio2.addEventListener('play', sentencePlayHandler);
          audioPlayHandlers.set(audio2, sentencePlayHandler);
          // --- End of Auto Bookmark Mode ---

          td3.appendChild(audio2);
          attachCellSpeakerButton(td3, audio2, '放例句音檔');
        }
      } else {
        td3.classList.add('empty-sentence-cell');
        const dummyAudio = document.createElement('audio');
        dummyAudio.className = 'media';
        dummyAudio.dataset.skip = 'true';
        dummyAudio.style.display = 'none';
        td3.appendChild(dummyAudio);
      }
      item.appendChild(td3);
      fragment.appendChild(item);
    }

    if (prepend) {
      tbody.prepend(fragment);
    } else {
      tbody.appendChild(fragment);
    }

    g_lastRenderTime = Date.now();
    setTimeout(
      () =>
        repositionViewport({ fromRender: true, noScroll: isInfiniteScroll }),
      50,
    );
  }

  function scrollHandler() {
    if (isLoadingMoreItems || isRepositioning || !g_currentDialectInfo) {
      return;
    }

    const { scrollTop, scrollHeight, clientHeight } = document.documentElement;
    const table = document.getElementById('category-table');
    if (!table) return;

    if (
      scrollTop + clientHeight >= scrollHeight - 250 &&
      lastLoadedIndex < activeCategoryData.length
    ) {
      isLoadingMoreItems = true;
      const start = lastLoadedIndex;
      const end = Math.min(start + ITEMS_PER_LOAD, activeCategoryData.length);

      if (start < end) {
        const itemsToRender = activeCategoryData.slice(start, end);
        renderCategoryItems(
          itemsToRender,
          g_currentDialectInfo,
          g_currentCategory,
          false,
          activeCategoryData.length,
          null,
          false,
          true,
        );
        lastLoadedIndex = end;
      }
      isLoadingMoreItems = false;
    }

    if (scrollTop <= 250 && firstLoadedIndex > 0) {
      isLoadingMoreItems = true;
      const currentHeight = table.offsetHeight;

      const end = firstLoadedIndex;
      const start = Math.max(0, end - ITEMS_PER_LOAD);

      if (start < end) {
        const itemsToRender = activeCategoryData.slice(start, end);
        renderCategoryItems(
          itemsToRender,
          g_currentDialectInfo,
          g_currentCategory,
          false,
          activeCategoryData.length,
          null,
          true,
          true,
        );
        firstLoadedIndex = start;

        const newHeight = table.offsetHeight;
        window.scrollTo({
          top: scrollTop + (newHeight - currentHeight),
          behavior: 'instant',
        });
      }
      isLoadingMoreItems = false;
    }
  }

  // --- Playback Logic (New Version) ---

  /**
   * 標記目前正在播放的列。
   * @param {HTMLElement} element - 要標記的 <tr> 元素。
   */
  function addNowPlaying(element) {
    removeNowPlaying();
    if (element) {
      element.id = 'nowPlaying';
      element.classList.remove('paused-playback');
    }
  }

  /**
   * 移除正在播放列的標記。
   */
  function removeNowPlaying() {
    const nowPlaying = document.getElementById('nowPlaying');
    if (nowPlaying) {
      nowPlaying.removeAttribute('id');
      // 放送中途暫停時留著个按鈕填色／td 色條，換列抑係停止放送就愛清掉
      clearRowAudioMarks(nowPlaying);
    }
  }

  /**
   * 從指定的資料索引開始播放。
   * @param {number} itemIndex - 在 activeCategoryData 中的索引。
   */
  function startPlayingFromIndex(itemIndex) {
    if (itemIndex < 0 || itemIndex >= activeCategoryData.length) {
      console.error('無效的播放起始索引:', itemIndex);
      return;
    }

    // 重設狀態
    // 【新增此行】用當前時間戳記產生一個獨一無二的 ID
    playbackSessionId = Date.now();

    isCrossCategoryPlaying = false;
    finishedTableName = null;
    finishedCat = null;
    currentAudioIndex = itemIndex;
    isPlaying = true;
    isPaused = false;
    audioFailureBreaker.reset(); // 重新按播放：失敗計數歸零

    updateNewAudioControlsVisibility();
    // 更新 UI 控制按鈕
    const pauseResumeButton = document.getElementById('pauseResumeBtn');
    const stopButton = document.getElementById('stopBtn');
    if (pauseResumeButton) {
      pauseResumeButton.innerHTML = '<i class="fas fa-pause"></i>';
      pauseResumeButton.classList.remove('ended');
      pauseResumeButton.classList.add('ongoing');
    }
    if (stopButton) {
      stopButton.classList.remove('ended');
      stopButton.classList.add('ongoing');
    }
    updateReturnButtonVisibility();
    updateRepeatControlState();

    playAudio(currentAudioIndex, playbackSessionId); // <-- 【修改此行】傳入新的 ID
  }

  /**
   * Helper function: Check if the layout is narrow (e.g. mobile stacked td).
   */
  function isNarrowLayout() {
    return window.matchMedia('(max-width: 768px)').matches;
  }

  /**
   * Helper function: 取得列內詞／句格與「詞／句是否需用過渡音訊填充」狀態（適用認證詞、教典、外來語）
   */
  function getRowAudioStepInfo(row) {
    if (!row) {
      return {
        wordTd: null,
        sentenceTd: null,
        useTransitionForWord: false,
        useTransitionForSentence: false,
        hasWordPlayable: false,
        hasSentencePlayable: false,
        twoStepsPlayable: false,
      };
    }
    const audios = Array.from(row.querySelectorAll('audio.media'));
    const wordAudio = audios[0];
    const sentenceAudio = audios[1];
    const hasWordPlayable = Boolean(wordAudio && wordAudio.dataset.skip !== 'true' && wordAudio.src);
    const hasSentencePlayable = Boolean(sentenceAudio && sentenceAudio.dataset.skip !== 'true' && sentenceAudio.src);
    const wordTd = row.querySelector('td[data-label="詞彙"]') || row.querySelector('td:nth-child(2)');
    const sentenceTd = row.querySelector('td[data-label="例句"]') || row.querySelector('td:nth-child(3)');
    const sentenceEl = sentenceTd ? sentenceTd.querySelector('.sentence') : null;
    const hasSentenceText = Boolean(sentenceEl && sentenceEl.textContent.trim());
    const useTransitionForWord = !hasWordPlayable;
    const useTransitionForSentence = hasSentenceText && !hasSentencePlayable;
    const twoStepsPlayable = hasSentencePlayable || useTransitionForSentence;
    return {
      wordTd,
      sentenceTd,
      useTransitionForWord,
      useTransitionForSentence,
      hasWordPlayable,
      hasSentencePlayable,
      twoStepsPlayable,
    };
  }

  /**
   * Helper function: 窄螢幕捲動。詞摎句兩段都愛放（含過渡音訊填充），
   * 就捲到該音檔个 td（td2 詞／td3 句）；無例句就捲到整張卡片（tr）中央。
   */
  function rowHasTwoAudioSteps(row) {
    return getRowAudioStepInfo(row).twoStepsPlayable;
  }

  function scrollTdIntoView(audioElement) {
    if (audioElement && isNarrowLayout()) {
      const row = audioElement.closest('tr');
      const target = rowHasTwoAudioSteps(row) ? audioElement.closest('td') : row;
      if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  const TRANSITION_AUDIO_FILES = [
    'audio/transition/evening-air.mp3',
    'audio/transition/evening-air-2.mp3',
    'audio/transition/evening-air-3.mp3',
    'audio/transition/ocean-waves.mp3',
    'audio/transition/ocean-waves-2.mp3',
    'audio/transition/ocean-waves-3.mp3',
    'audio/transition/forest-birds.mp3',
    'audio/transition/forest-birds-2.mp3',
    'audio/transition/forest-birds-3.mp3',
    'audio/transition/forest-stream.mp3',
    'audio/transition/forest-stream-2.mp3',
    'audio/transition/forest-stream-3.mp3',
    'audio/transition/nanren-cicadas.mp3',
    'audio/transition/nanren-cicadas-2.mp3',
    'audio/transition/nanren-cicadas-3.mp3',
    'audio/transition/taiwan-cicadas.mp3',
    'audio/transition/taiwan-cicadas-2.mp3',
    'audio/transition/taiwan-cicadas-3.mp3',
    'audio/transition/tree-frogs.mp3',
    'audio/transition/tree-frogs-2.mp3',
    'audio/transition/tree-frogs-3.mp3',
    'audio/transition/rain-thunder.mp3',
    'audio/transition/rain-thunder-2.mp3',
    'audio/transition/rain-thunder-3.mp3',
  ];

  function countTransitionWordSyllables(romanText) {
    if (!romanText) return 0;
    const cleaned = String(romanText)
      .replace(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff]+/g, ' ')
      .replace(/[【】()（）/／,，.。、!！?？;；:：「」『』…—\-~～[\]{}]+/g, ' ');
    return cleaned
      .trim()
      .split(/\s+/)
      .filter((t) => /[A-Za-zÀ-ÖØ-öø-ÿ\u0100-\u024f\u1e00-\u1eff]/.test(t)).length;
  }

  function countTransitionSentenceHanzi(sentenceText) {
    if (!sentenceText) return 0;
    const cleaned = String(sentenceText)
      .replace(/<br\s*\/?>/gi, '')
      .replace(/<[^>]+>/g, '');
    const matches = cleaned.match(/[\u4e00-\u9fff\u3400-\u4dbf\uf900-\ufaff\u{20000}-\u{2ebe0}]/gu);
    return matches ? matches.length : 0;
  }

  function computeTransitionTargetSeconds(kind, itemData, row) {
    if (kind === 'word') {
      let roman = (itemData && itemData['客語標音_顯示']) || '';
      if (!roman && row) {
        const wordTd = row.querySelector('td[data-label="詞彙"]') || row.querySelector('td:nth-child(2)');
        if (wordTd) {
          roman = Array.from(wordTd.querySelectorAll('rt'))
            .map((rt) => rt.textContent)
            .join(' ');
        }
      }
      const syllables = countTransitionWordSyllables(roman);
      return syllables > 0 ? Math.max(1.2, 0.75 + 0.55 * syllables) : 2.4;
    }
    let sentence = (itemData && itemData['例句']) || '';
    if (!sentence && row) {
      const sentenceEl = row.querySelector('td[data-label="例句"] .sentence') || row.querySelector('td:nth-child(3) .sentence');
      if (sentenceEl) sentence = sentenceEl.textContent || '';
    }
    const chars = countTransitionSentenceHanzi(sentence);
    return chars > 0 ? Math.max(1.5, 1.0 + 0.48 * chars) : 5.0;
  }

  // [DEBUG 暫時測試用，20261206 已測完註解]
  // const SHOW_TRANSITION_DURATION_DEBUG = true;
  // function showTransitionDurationDebugBadge(targetEl, baseSeconds) {
  //   if (!SHOW_TRANSITION_DURATION_DEBUG || !targetEl) {
  //     return { update: () => {}, remove: () => {} };
  //   }
  //   const prevPos = targetEl.style.position;
  //   if (!prevPos && getComputedStyle(targetEl).position === 'static') {
  //     targetEl.style.position = 'relative';
  //   }
  //   const badge = document.createElement('span');
  //   badge.className = 'transition-duration-debug-badge';
  //   badge.setAttribute('aria-hidden', 'true');
  //   badge.style.cssText = [
  //     'position:absolute',
  //     'top:10px',
  //     'right:40px',
  //     'z-index:51',
  //     'padding:1px 5px',
  //     'border-radius:999px',
  //     'background:rgba(0,0,0,0.68)',
  //     'color:#fff',
  //     'font-size:11px',
  //     'line-height:1.25',
  //     'font-variant-numeric:tabular-nums',
  //     'white-space:nowrap',
  //     'pointer-events:none',
  //   ].join(';');
  //   targetEl.appendChild(badge);
  //
  //   let lastText = '';
  //   const update = (speed, remainingSec) => {
  //     const spdLabel = Number.isInteger(speed) ? speed.toFixed(1) : String(speed);
  //     const secInt = Math.max(0, Math.ceil(remainingSec));
  //     const text = `${baseSeconds.toFixed(2)} ÷ ${spdLabel} = ${secInt}`;
  //     if (text !== lastText) {
  //       badge.textContent = text;
  //       lastText = text;
  //     }
  //   };
  //   const initSpeed = Number.isFinite(g_playbackSpeed) && g_playbackSpeed > 0 ? g_playbackSpeed : 1.0;
  //   update(initSpeed, baseSeconds / initSpeed);
  //
  //   return {
  //     update,
  //     remove: () => {
  //       badge.remove();
  //       if (!prevPos && targetEl.style.position === 'relative' && !targetEl.querySelector('.transition-playing-shell-icon')) {
  //         targetEl.style.position = '';
  //       }
  //     },
  //   };
  // }

  // --- 主表詞／句格个音檔按鈕（喇叭）摎過渡音檔按鈕（蝸牛殼紋）---
  // 每格詞句開頭一粒按鈕（詞格置中、句格靠左）：有音檔个用喇叭（放摎停同一粒），播放中長線短線雙相動畫；
  // 無音檔（自動放送會用過渡音檔填充）个用蝸牛殼紋鈕（放送中才顯示，點一下暫停／繼續，過渡音檔時亮起），播放中填實心＋向外漣漪（兩種共用）。樣式在 style.css `.cell-audio-btn`。
  const CELL_SPEAKER_SVG = `
    <svg class="cell-audio-icon" viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" focusable="false">
      <path d="M3 9.5v5h3.8L12 18.8V5.2L6.8 9.5H3z" fill="currentColor"/>
      <path class="spk-wave spk-wave-short" d="M15.2 9.3a3.7 3.7 0 0 1 0 5.4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
      <path class="spk-wave spk-wave-long" d="M17.9 6.4a7.8 7.8 0 0 1 0 11.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
    </svg>`;
  const CELL_SNAIL_SVG = `
    <svg class="cell-audio-icon" viewBox="0 0 64 64" width="22" height="22" aria-hidden="true" focusable="false">
      <path d="M33.2,32.0 L33.4,32.3 L33.5,32.6 L33.6,33.0 L33.6,33.4 L33.5,33.8 L33.2,34.3 L32.9,34.7 L32.4,35.0 L31.8,35.2 L31.2,35.4 L30.5,35.4 L29.8,35.3 L29.1,35.0 L28.4,34.6 L27.8,34.0 L27.3,33.3 L27.0,32.4 L26.7,31.5 L26.7,30.5 L26.8,29.5 L27.2,28.4 L27.8,27.5 L28.5,26.6 L29.4,25.9 L30.5,25.3 L31.8,24.9 L33.1,24.7 L34.4,24.8 L35.8,25.2 L37.1,25.8 L38.3,26.7 L39.3,27.7 L40.2,29.1 L40.8,30.5 L41.2,32.1 L41.2,33.8 L40.9,35.5 L40.4,37.2 L39.5,38.7 L38.3,40.1 L36.8,41.3 L35.1,42.3 L33.3,42.9 L31.3,43.2 L29.3,43.1 L27.2,42.6 L25.3,41.8 L23.5,40.6 L21.9,39.1 L20.6,37.2 L19.6,35.1 L19.0,32.9 L18.8,30.5 L19.1,28.1 L19.8,25.8 L20.9,23.6 L22.5,21.5 L24.4,19.8 L26.6,18.4 L29.1,17.5 L31.7,16.9 L34.4,16.9 L37.2,17.4 L39.8,18.3 L42.3,19.8 L44.5,21.7 L46.3,24.0 L47.7,26.6 L48.7,29.5 L49.1,32.5 L49.0,35.6 L48.3,38.7 L47.0,41.6 L45.2,44.3 L42.9,46.6 L40.2,48.5 L37.2,50.0 L33.9,50.8 L30.5,51.1 L27.1,50.7 L23.7,49.8 L20.5,48.2 L17.7,46.0 L15.2,43.4 L13.2,40.3 L11.8,36.8 L11.1,33.1 L11.0,29.3 L11.6,25.6 L12.8,21.9 L14.8,18.5 L17.3,15.5 L20.4,12.9 L23.9,10.9 L27.8,9.6 L31.9,9.0 L36.0,9.1 L40.1,10.0 L44.1,11.6 L47.7,13.9 L50.8,16.9 L53.4,20.4 L55.4,24.3 L56.6,28.6 L57.0,33.1 L56.7,37.6 L55.5,42.0 L53.5,46.2 L50.8,49.9 L47.4,53.2 Q43.5,56.0 39.0,55.5 Q37.5,52.5 39.2,49.0"
            fill="none" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>`;

  /**
   * 放送中正在放个列（tr#nowPlaying），透過音檔自家（喇叭鈕、原生）暫停時，
   * 也共整個放送暫停仝款套用 `paused-playback`（暫停呼吸動畫）；繼續放就移除。
   * 自然播完（ended）、放送已停止（isPlaying 為 false）毋算暫停。
   */
  function syncRowPausedState(td, audio, isPlayingNow) {
    const row = td.closest('tr');
    if (!isActivePlaybackRow(row)) return;
    if (isPlayingNow) {
      row.classList.remove('paused-playback');
    } else if (audio.paused && !audio.ended) {
      row.classList.add('paused-playback');
    }
  }

  /** 該列係自動放送正在放个列（tr#nowPlaying），抑係單詞循環正在循環个列（tr.looping-row）。 */
  function isActivePlaybackRow(row) {
    if (!row) return false;
    return (
      (isPlaying && row.id === 'nowPlaying') ||
      (isSingleWordLooping && row.classList.contains('looping-row'))
    );
  }

  /** 清掉某列因為中途暫停留著个按鈕填色、td 色條摎暫停標記（換列、停止放送、停止循環時用）。 */
  function clearRowAudioMarks(row) {
    if (!row) return;
    row.classList.remove('paused-playback');
    row.querySelectorAll('.cell-speaker-btn.playing').forEach((b) => {
      b.classList.remove('playing');
      b.setAttribute('aria-pressed', 'false');
    });
    row.querySelectorAll('td.cell-playing-audio').forEach((td) => {
      td.classList.remove('cell-playing-audio');
    });
  }

  function makeCellAudioButton(extraClass, svg, label) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cell-audio-btn ${extraClass}`;
    btn.title = label;
    btn.setAttribute('aria-label', label);
    btn.setAttribute('aria-pressed', 'false');
    btn.innerHTML = svg;
    return btn;
  }

  /** 有音檔个格：喇叭鈕，點一下放、再點一下停；按鈕狀態跟音檔事件走（自動放送放著乜會動）。 */
  function attachCellSpeakerButton(td, audio, label) {
    const btn = makeCellAudioButton('cell-speaker-btn', CELL_SPEAKER_SVG, label);
    const sync = () => {
      const on = !audio.paused && !audio.ended;
      const row = td.closest('tr');
      // 放送中途暫停（整個放送暫停抑係音檔自家暫停）：按鈕動畫停，但 td 左邊色條摎填色維持，看得出停在佗一格
      const pausedMid =
        !on && audio.paused && !audio.ended && audio.currentTime > 0 && isActivePlaybackRow(row);
      const lit = on || pausedMid;
      btn.classList.toggle('playing', lit);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
      td.classList.toggle('cell-playing-audio', lit); // 整格標示：放詞抑句
      syncRowPausedState(td, audio, on);
    };
    ['play', 'playing', 'pause', 'ended', 'emptied', 'error', 'abort'].forEach((ev) =>
      audio.addEventListener(ev, sync),
    );
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      // 完全等同原生 <audio> 个播放／暫停：直接 audio.play()／pause()，
      // 毋動著自動放送狀態（isPlaying／isPaused）、毋動著 mediaSession、毋重設播放位置。
      // 手機瀏覽器上，放送暫停後再按音檔个繼續，做得摎別个 App（如 Spotify）同時放，
      // 這就靠『音檔自家直接 play()』，毋可經過放送个暫停／繼續鈕（會設 mediaSession 做 playing，搶走音訊焦點）。
      if (!audio.paused) {
        audio.pause();
        return;
      }
      applyPlaybackSpeedAndPitch(audio);
      audio.play().catch((err) => {
        console.error('播放音檔失敗', err);
        noteAudioFailure();
      });
    });
    td.insertBefore(btn, td.firstChild);
    return btn;
  }

  /**
   * 無音檔个格：蝸牛殼紋鈕。平常隱藏，淨在自動放送排程中顯示（見 style.css `body.autoplay-session`）；
   * 放著過渡音檔个該格，點一下＝暫停／繼續「這段過渡音」（放送本身毋會停止）。
   * 整個放送暫停中（isPaused），抑係該格無在放過渡音，點著無動作。
   */
  function attachCellTransitionButton(td) {
    const btn = makeCellAudioButton('cell-transition-btn', CELL_SNAIL_SVG, '暫停／繼續這段過渡音');
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      if (isPaused || !btn.classList.contains('playing')) return;
      const clip = isPlaying
        ? currentAudio
        : isSingleWordLooping && singleLoopingAudio
          ? singleLoopingAudio.transition
          : null;
      if (!clip || clip.dataset.keepNormalSpeed !== 'true') return;
      const row = btn.closest('tr');
      if (clip.paused) {
        clip.play().catch((err) => console.error('繼續過渡音失敗', err));
        btn.classList.remove('transition-paused');
        if (row) row.classList.remove('paused-playback');
      } else {
        clip.pause();
        btn.classList.add('transition-paused');
        if (row) row.classList.add('paused-playback'); // 共音檔暫停仝款：該列暫停呼吸動畫
        // 若之後由整個放送个繼續鈕接手放，亦愛還原外觀
        clip.addEventListener('play', () => {
          btn.classList.remove('transition-paused');
          if (row) row.classList.remove('paused-playback');
        }, { once: true });
      }
    });
    td.insertBefore(btn, td.firstChild);
    return btn;
  }

  /**
   * 搜尋結果列（含跨腔展開列）个詞、句格音檔按鈕：有音檔用喇叭取代原生播放列。
   * 單詞循環淨有詞音檔正做得（hasWordAudio）；循環缺句音檔時用過渡音檔填空，所以該列句格補隱藏个
   * dummy audio（讓 getRowAudioStepInfo 照 [詞, 句] 位置判斷）摎蝸牛鈕（有例句文字正放）。
   * 蝸牛淨在循環該列顯示（style.css `tr.looping-row`）。無詞音檔个列毋給循環，亦毋放蝸牛。
   */
  function applyCellAudioUi(item, td2, td3, line, wordAudioElem, sentenceAudioElem, hasWordAudio, hasSentenceText) {
    if (wordAudioElem) {
      wordAudioElem.controls = false;
      attachCellSpeakerButton(td2, wordAudioElem, '放詞彙音檔');
    }
    if (sentenceAudioElem) {
      sentenceAudioElem.controls = false;
      attachCellSpeakerButton(td3, sentenceAudioElem, '放例句音檔');
    } else if (hasWordAudio) {
      const dummy = document.createElement('audio');
      dummy.className = 'media';
      dummy.dataset.skip = 'true';
      dummy.style.display = 'none';
      td3.appendChild(dummy);
      if (hasSentenceText) attachCellTransitionButton(td3);
    }
    wrapCellWithAudioMark(td2);
  }
  window.applyCellAudioUi = applyCellAudioUi;

  /**
   * 詞格：按鈕摎「詞目本體（ruby／變體區塊，第一个 <br> 前頭）」並排成 flex，按鈕在左上，整組置中。
   * 華語詞義、音檔、備註留在 flex 外背，毋會因為詞義傷闊就拉遠按鈕摎詞目个距離。
   */
  function wrapCellWithAudioMark(td) {
    const mark = td.querySelector(':scope > .cell-audio-btn');
    if (!mark) return;
    const flex = document.createElement('div');
    flex.className = 'cell-flex';
    const text = document.createElement('div');
    text.className = 'cell-text';
    while (mark.nextSibling && mark.nextSibling.nodeName !== 'BR') {
      text.appendChild(mark.nextSibling);
    }
    flex.appendChild(mark);
    flex.appendChild(text);
    td.classList.add('cell-audio-host'); // 寬螢幕左右 padding 預留按鈕位置（見 style.css）
    td.insertBefore(flex, td.querySelector(':scope > br'));
  }

  /** 過渡音檔播放中：讓該格个蝸牛鈕旋轉；結束抑係中止就停。回傳還原函式。 */
  function showTransitionPlayingShellIcon(targetEl) {
    const btn = targetEl && targetEl.querySelector('.cell-transition-btn');
    if (!btn) return () => {};
    btn.classList.add('playing');
    btn.setAttribute('aria-pressed', 'true');
    targetEl.classList.add('cell-playing-transition');
    return () => {
      btn.classList.remove('playing', 'transition-paused');
      btn.setAttribute('aria-pressed', 'false');
      targetEl.classList.remove('cell-playing-transition');
    };
  }

  function getEffectiveTransitionDurationSec(baseDurationSec) {
    const speed = Number.isFinite(g_playbackSpeed) && g_playbackSpeed > 0 ? g_playbackSpeed : 1.0;
    return baseDurationSec / speed;
  }

  function playTransitionSegmentSequence({
    targetDurationSec,
    signal,
    debugTargetEl,
    onAudioStart,
    onComplete,
    onError,
  }) {
    if (signal && signal.aborted) return;
    const fadeSec = 0.5;
    let playedBefore = 0;
    let activeAudio = null;
    let tickTimer = null;
    let finished = false;
    const removePlayingIcon = showTransitionPlayingShellIcon(debugTargetEl);
    // const debugBadge = showTransitionDurationDebugBadge(debugTargetEl, targetDurationSec);

    const cleanup = () => {
      removePlayingIcon();
      // debugBadge.remove();
      if (tickTimer) {
        clearInterval(tickTimer);
        tickTimer = null;
      }
      if (activeAudio) {
        activeAudio.pause();
        activeAudio.currentTime = 0;
        activeAudio.volume = 1;
        activeAudio = null;
      }
    };

    const finishSuccess = () => {
      if (finished) return;
      finished = true;
      cleanup();
      if (!signal || !signal.aborted) onComplete();
    };

    if (signal) {
      signal.addEventListener(
        'abort',
        () => {
          finished = true;
          cleanup();
        },
        { once: true },
      );
    }

    const startNextClip = () => {
      if (finished || (signal && signal.aborted)) return;
      const clip = createRandomTransitionAudio();
      if (!clip) {
        finished = true;
        cleanup();
        if (onError) onError(new Error('無可用過渡音檔'));
        return;
      }
      activeAudio = clip;
      clip.volume = 1;
      if (onAudioStart) onAudioStart(clip);
      applyPlaybackSpeedAndPitch(clip);

      if (tickTimer) clearInterval(tickTimer);
      let lastProgressAt = 0; // 進度條上擺更新時間
      tickTimer = setInterval(() => {
        if (finished || (signal && signal.aborted) || !activeAudio) return;
        const speed = Number.isFinite(g_playbackSpeed) && g_playbackSpeed > 0 ? g_playbackSpeed : 1.0;
        const effectiveTargetSec = targetDurationSec / speed;
        const effectiveFadeSec = Math.min(fadeSec, effectiveTargetSec * 0.5);
        const elapsed = playedBefore + (activeAudio.currentTime || 0);
        const remaining = effectiveTargetSec - elapsed;
        // 音量淡出照 50ms 行；進度條淨約 250ms 畫一擺，省 GPU
        const now = performance.now();
        if (now - lastProgressAt >= 250) {
          lastProgressAt = now;
          setAudioProgress(elapsed / effectiveTargetSec); // 過渡音：照換算後个時長走進度
        }
        // debugBadge.update(speed, remaining);
        if (remaining <= 0) {
          finishSuccess();
        } else if (remaining <= effectiveFadeSec) {
          activeAudio.volume = Math.max(0, Math.min(1, remaining / effectiveFadeSec));
        } else {
          activeAudio.volume = 1;
        }
      }, 50);

      clip.addEventListener(
        'ended',
        () => {
          if (finished || (signal && signal.aborted)) return;
          if (tickTimer) {
            clearInterval(tickTimer);
            tickTimer = null;
          }
          const clipDur = Number.isFinite(clip.duration) && clip.duration > 0 ? clip.duration : 30;
          playedBefore += clipDur;
          const effectiveTargetSec = getEffectiveTransitionDurationSec(targetDurationSec);
          if (playedBefore >= effectiveTargetSec - 0.05) {
            finishSuccess();
          } else {
            startNextClip();
          }
        },
        { once: true, signal },
      );

      clip.play().catch((err) => {
        if (finished || (signal && signal.aborted)) return;
        finished = true;
        cleanup();
        if (onError) onError(err);
      });
    };

    startNextClip();
  }

  function createRandomTransitionAudio() {
    if (TRANSITION_AUDIO_FILES.length === 0) return null;
    let idx;
    if (TRANSITION_AUDIO_FILES.length === 1) {
      idx = 0;
    } else {
      do {
        idx = Math.floor(Math.random() * TRANSITION_AUDIO_FILES.length);
      } while (idx === window.__lastTransitionAudioIndex);
    }
    window.__lastTransitionAudioIndex = idx;
    const transitionAudio = new Audio(TRANSITION_AUDIO_FILES[idx]);
    transitionAudio.dataset.guardenIgnore = 'true';
    transitionAudio.dataset.keepNormalSpeed = 'true';
    return transitionAudio;
  }

  /**
   * 播放指定資料索引的音檔。這是新的播放核心。
   * @param {number} itemIndex - 在 activeCategoryData 中的索引。
   */
  // --- 音檔失敗斷路器（音檔來源連毋著時，毋好一直衝下去）---
  // 連續 3 擺播放失敗（中間無任何一擺成功）就停下自動放送／單詞循環，共使用者講一聲，
  // 毋再每筆都試一擺。使用者重新按播放會歸零。js/audio-breaker.js；Service Worker 另有一層。
  const audioFailureBreaker = (
    window.AudioBreaker || {
      createFailureBreaker: () => ({ fail: () => false, succeed() {}, reset() {} }),
    }
  ).createFailureBreaker({ limit: 3 });

  // 任何音檔真正開始放，就代表來源活著：失敗計數歸零。
  document.addEventListener(
    'playing',
    (event) => {
      if (event.target instanceof HTMLAudioElement) audioFailureBreaker.succeed();
    },
    true,
  );

  // 視窗縮放時重量控制列圓角，進度條長度跟著走（放在這兜，毋放最上層：測試用个 node 沙盒無 window.addEventListener）
  window.addEventListener('resize', updateAudioProgressInset);

  // 控制列上緣進度條：任何音檔（詞、句、單獨點放）个播放進度。過渡音另在 playTransitionSegmentSequence 內推進。
  document.addEventListener(
    'timeupdate',
    (event) => {
      const audio = event.target;
      if (!(audio instanceof HTMLAudioElement) || !(audio.duration > 0)) return;
      setAudioProgress(audio.currentTime / audio.duration);
    },
    true,
  );
  document.addEventListener(
    'ended',
    (event) => {
      if (event.target instanceof HTMLAudioElement) setAudioProgress(0);
    },
    true,
  );

  /** 記一擺播放失敗；已達上限就停止放送並提示，回傳 true（呼叫个人愛 return，毋好再前進）。 */
  function noteAudioFailure() {
    if (!audioFailureBreaker.fail()) return false;
    if (isSingleWordLooping) stopSingleWordLoop();
    if (isPlaying) stopPlayback();
    showAudioOutageNotice();
    return true;
  }

  // 按個別音檔（原生 <audio controls> 个播放鈕）放毋出來：毋經過 play()，淨有 `error` 事件。
  // 音檔元素 error 不冒泡，用 capture 接。只探認證詞句个轉送網址；用 Range 0-0 个小請求問一擺上游个
  // 狀態：5xx（530 等）就浮同樣个說明，404（單隻檔案無）抑係放得出來就毋吵。無網路也毋浮（毋係上游問題）。
  let audioOutageProbing = false;
  async function probeAudioOutage(src) {
    if (audioOutageProbing || document.getElementById('audioOutageNotice')) return;
    if (navigator.onLine === false) return;
    audioOutageProbing = true;
    try {
      const response = await fetch(src, { headers: { Range: 'bytes=0-0' }, cache: 'no-store' });
      const isOutage = window.AudioBreaker
        ? window.AudioBreaker.isOutageStatus(response.status)
        : response.status >= 500;
      if (isOutage) showAudioOutageNotice();
    } catch (e) {
      showAudioOutageNotice(); // 連請求都送毋出（DNS／連線失敗）
    } finally {
      audioOutageProbing = false;
    }
  }
  document.addEventListener(
    'error',
    (event) => {
      const element = event.target;
      if (!(element instanceof HTMLAudioElement)) return;
      const src = element.currentSrc || element.src;
      if (src && src.includes('/audio-proxy?url=')) probeAudioOutage(src);
    },
    true,
  );

  /** 音檔連續放毋出來：頁面下方浮一則可關掉个說明（講原因、已報告、等回覆）。 */
  function showAudioOutageNotice() {
    if (document.getElementById('audioOutageNotice')) return;
    const notice = document.createElement('div');
    notice.id = 'audioOutageNotice';
    notice.setAttribute('role', 'alert');
    notice.style.cssText =
      'position:fixed;left:12px;right:12px;bottom:12px;z-index:100000;max-width:640px;margin:0 auto;' +
      'padding:12px 40px 12px 14px;border-radius:8px;background:#fff8e1;color:#4e342e;' +
      'border:1px solid #ffb300;box-shadow:0 2px 10px rgba(0,0,0,.25);font-size:15px;line-height:1.6;';
    notice.innerHTML =
      '<strong>認證詞彙音檔暫時放毋出來，既經同自動放送頓恬。（查教典詞彙無受影響）</strong><br>' +
      '認證詞彙个音檔來源係哈客學院網站（網域 <code>elearning.hakka.gov.tw</code>），目前連毋著；' +
      '毋係你个裝置，乜毋係客源翠壞忒。𠊎等既經對哈客學院網站報告，等候回應，修好就會恢復。' +
      '造成不便，還失禮。<br>' +
      '（查詞結果、日日一詞个教育部「教典」詞句音檔目前播放正常，請放心使用）';
    const close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', '關忒');
    close.textContent = '×';
    close.style.cssText =
      'position:absolute;top:4px;right:8px;border:0;background:transparent;font-size:22px;cursor:pointer;color:inherit;';
    close.addEventListener('click', () => notice.remove());
    notice.appendChild(close);
    document.body.appendChild(notice);
  }

  function playAudio(itemIndex, sessionId) {
    // 【新增此區塊】在函式最開頭驗證對談 ID
    if (sessionId !== playbackSessionId) {
      console.log(`一個過時的播放對談 (ID: ${sessionId}) 被攔截，不予執行。`);
      return;
    }

    if (!isPlaying) return;

    // --- 檢查是否已播完目前類別的所有項目 ---
    if (itemIndex >= activeCategoryData.length) {
      advanceToNextCategory();
      return;
    }

    // --- 【新增】播放器同步預載入機制 ---
    const PRELOAD_THRESHOLD = 5;
    // 檢查是否接近或超出已載入項目的結尾，且還有更多項目未載入，且目前不在載入中
    if (
      (itemIndex >= lastLoadedIndex - PRELOAD_THRESHOLD || itemIndex >= lastLoadedIndex) &&
      lastLoadedIndex < activeCategoryData.length &&
      !isLoadingMoreItems
    ) {
      console.log(
        `[Autoplay Preload] Index: ${itemIndex}, LastLoaded: ${lastLoadedIndex}. Triggering load.`,
      );
      isLoadingMoreItems = true; // 防止重複觸發
      const start = lastLoadedIndex;
      const end = Math.min(Math.max(start + ITEMS_PER_LOAD, itemIndex + 1), activeCategoryData.length);
      if (start < end) {
        const itemsToRender = activeCategoryData.slice(start, end);
        renderCategoryItems(
          itemsToRender,
          g_currentDialectInfo,
          g_currentCategory,
          false,
          activeCategoryData.length,
          null,
          false,
          true,
        );
        lastLoadedIndex = end;
      }
      isLoadingMoreItems = false; // 完成後重設旗標
    }

    currentAudioIndex = itemIndex;
    const currentItemData = activeCategoryData[itemIndex];
    const rowId = currentItemData.編號.split('-')[1];

    let targetRow = document
      .querySelector(`a[name="${rowId}"]`)
      ?.closest('tr');

    if (!targetRow) {
      console.warn(`項目 #${itemIndex} (ID: ${rowId}) 暫時不在畫面上，嘗試立即補載入...`);
      if (lastLoadedIndex < activeCategoryData.length) {
        const start = lastLoadedIndex;
        const end = Math.min(Math.max(start + ITEMS_PER_LOAD, itemIndex + 1), activeCategoryData.length);
        if (start < end) {
          const itemsToRender = activeCategoryData.slice(start, end);
          renderCategoryItems(
            itemsToRender,
            g_currentDialectInfo,
            g_currentCategory,
            false,
            activeCategoryData.length,
            null,
            false,
            true,
          );
          lastLoadedIndex = end;
          targetRow = document
            .querySelector(`a[name="${rowId}"]`)
            ?.closest('tr');
        }
      }
    }

    if (!targetRow) {
      console.warn(`項目 #${itemIndex} (ID: ${rowId}) 補載入後仍不在畫面上，跳過此項前進下一項。`);
      if (itemIndex + 1 < activeCategoryData.length) {
        playAudio(itemIndex + 1, sessionId);
      } else {
        advanceToNextCategory();
      }
      return;
    }

    const audioElementsInRow = Array.from(
      targetRow.querySelectorAll('audio.media'),
    );
    const wordAudio = audioElementsInRow[0];
    const sentenceAudio = audioElementsInRow[1];

    // 更新 UI 並儲存書籤
    addNowPlaying(targetRow);

    const {
      wordTd,
      sentenceTd,
      useTransitionForSentence,
      hasWordPlayable,
      hasSentencePlayable,
      twoStepsPlayable,
    } = getRowAudioStepInfo(targetRow);

    // 窄螢幕（手機版 td 變垂直排列）時，播詞／句（含過渡音訊填充）逐個 td 捲動；無例句則捲整張卡片
    if (!isNarrowLayout() || !twoStepsPlayable) {
      targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    const bookmarkButton = targetRow.querySelector('.bookmarkBtn');
    if (bookmarkButton) {
      const rowId = bookmarkButton.dataset.rowId;
      const paddedRowId = padRowIdForLegacy(rowId);
      const totalRows = activeCategoryData.length;
      const percentage = (((currentAudioIndex + 1) / totalRows) * 100).toFixed(
        2,
      );
      saveBookmark(
        paddedRowId,
        percentage,
        g_currentCategory,
        g_currentDialectInfo.fullLvlName,
        true,
      );
    }

    // --- 【整合 Media Session】 ---
    updateMediaSession(currentItemData, g_currentDialectInfo, false); // Explicitly set single loop to false
    navigator.mediaSession.playbackState = 'playing';
    // --- 【整合結束】 ---

    const signal = audioAbortController.signal;

    const playNextItem = () => {
      // 【修改此行】將 sessionId 傳遞下去
      playAudio(currentAudioIndex + 1, sessionId);
    };

    // next：例句播完（抑係無例句）以後愛做个事，預設係接去下一項
    const playSentence = (next = playNextItem) => {
      if (sentenceAudio && sentenceAudio.dataset.skip !== 'true' && isPlaying) {
        scrollTdIntoView(sentenceAudio);
        currentAudio = sentenceAudio;
        applyPlaybackSpeedAndPitch(currentAudio);
        currentAudio.play().catch((e) => {
          console.error('播放例句音檔失敗', e);
          if (noteAudioFailure()) return;
          next();
        });
        currentAudio.addEventListener('ended', next, {
          once: true,
          signal,
        });
      } else if (useTransitionForSentence && isPlaying) {
        playTransitionAudio(next, { repeatLimit: 1, scrollTarget: sentenceTd, kind: 'sentence' });
      } else {
        next();
      }
    };

    const playTransitionAudio = (next = playNextItem, options = {}) => {
      if (!isPlaying || signal.aborted) return;
      if (options.scrollTarget && isNarrowLayout()) {
        options.scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const targetDurationSec = computeTransitionTargetSeconds(
        options.kind === 'sentence' ? 'sentence' : 'word',
        currentItemData,
        targetRow,
      );
      const repeatLimit = Number.isInteger(options.repeatLimit) ? options.repeatLimit : getGlobalRepeatCount();
      let transitionPlayCount = 0;

      const runTransitionOnce = () => {
        playTransitionSegmentSequence({
          targetDurationSec,
          signal,
          debugTargetEl: options.kind === 'sentence' ? sentenceTd : wordTd,
          onAudioStart: (clip) => {
            currentAudio = clip;
          },
          onComplete: () => {
            transitionPlayCount++;
            if (
              shouldRepeatWord(
                transitionPlayCount,
                repeatLimit,
                isPlaying,
                isPaused,
                sessionId,
                playbackSessionId,
                itemIndex,
                currentAudioIndex,
              )
            ) {
              runTransitionOnce();
            } else if (sessionId === playbackSessionId && isPlaying && !signal.aborted) {
              next();
            }
          },
          onError: (e) => {
            console.warn('播放過渡音訊失敗，改用計時等待後接續:', e);
            if (sessionId === playbackSessionId && isPlaying && !signal.aborted) {
              const fallbackMs = Math.round(getEffectiveTransitionDurationSec(targetDurationSec) * 1000);
              const fallbackTimer = setTimeout(() => {
                if (sessionId === playbackSessionId && isPlaying && !signal.aborted) {
                  next();
                }
              }, fallbackMs);
              signal.addEventListener('abort', () => clearTimeout(fallbackTimer), { once: true });
            }
          },
        });
      };

      runTransitionOnce();
    };

    const playWordStep = (onStepDone) => {
      if (!isPlaying || signal.aborted) return;
      if (hasWordPlayable) {
        scrollTdIntoView(wordAudio);
        currentAudio = wordAudio;
        wordAudio.currentTime = 0;
        applyPlaybackSpeedAndPitch(wordAudio);
        wordAudio.addEventListener('ended', onStepDone, { once: true, signal });
        wordAudio.play().catch((e) => {
          console.error('播放詞彙音檔失敗', e);
          wordAudio.removeEventListener('ended', onStepDone);
          if (noteAudioFailure()) return;
          onStepDone();
        });
      } else {
        playTransitionAudio(onStepDone, {
          repeatLimit: 1,
          scrollTarget: twoStepsPlayable ? wordTd : targetRow,
          kind: 'word',
        });
      }
    };

    let wordPlayCount = 0;
    const pairMode = twoStepsPlayable;

    const runWordCycle = () => {
      playWordStep(() => {
        if (!isPlaying || signal.aborted || sessionId !== playbackSessionId || itemIndex !== currentAudioIndex) return;
        wordPlayCount++;
        if (pairMode) {
          playSentence(() => {
            if (
              shouldRepeatWord(
                wordPlayCount,
                getGlobalRepeatCount(),
                isPlaying,
                isPaused,
                sessionId,
                playbackSessionId,
                itemIndex,
                currentAudioIndex,
              )
            ) {
              runWordCycle();
            } else {
              playNextItem();
            }
          });
          return;
        }
        if (
          shouldRepeatWord(
            wordPlayCount,
            getGlobalRepeatCount(),
            isPlaying,
            isPaused,
            sessionId,
            playbackSessionId,
            itemIndex,
            currentAudioIndex,
          )
        ) {
          runWordCycle();
        } else {
          playNextItem();
        }
      });
    };

    if (isPlaying) {
      runWordCycle();
    }
  }

  /**
   * 結束播放流程並重設 UI。
   */
  function playEndOfPlayback() {
    audioAbortController.abort();
    audioAbortController = new AbortController();
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    }
    playbackSessionId = null;
    isPlaying = false;
    isPaused = false;
    currentAudio = null;
    currentAudioIndex = 0;
    removeNowPlaying();
    stopSingleWordLoop(); // 【新增】停止單詞循環
    updateMediaSession(null); // --- 【整合 Media Session】 ---

    const pauseResumeButton = document.getElementById('pauseResumeBtn');
    const stopButton = document.getElementById('stopBtn');
    if (pauseResumeButton) {
      pauseResumeButton.innerHTML = '<i class="fas fa-play"></i>';
      pauseResumeButton.classList.add('ended');
      pauseResumeButton.classList.remove('ongoing');
    }
    if (stopButton) {
      stopButton.classList.add('ended');
      stopButton.classList.remove('ongoing');
    }

    updateNewAudioControlsVisibility();

    const endAudio = new Audio('endOfPlay.mp3');
    endAudio.play().catch((e) => console.error('播放結束音效失敗:', e));
  }

  /**
   * 停止播放並重設 UI (供 stop 按鈕使用)。
   */
  function stopPlayback() {
    audioAbortController.abort();
    audioAbortController = new AbortController();
    if (currentAudio) {
      currentAudio.pause();
      currentAudio.currentTime = 0;
    }
    playbackSessionId = null;
    isPlaying = false;
    isPaused = false;
    currentAudio = null;
    currentAudioIndex = 0;
    removeNowPlaying();
    updateMediaSession(null); // --- 【整合 Media Session】 ---

    const pauseResumeButton = document.getElementById('pauseResumeBtn');
    const stopButton = document.getElementById('stopBtn');
    if (pauseResumeButton) {
      pauseResumeButton.innerHTML = '<i class="fas fa-play"></i>'; // 顯示播放圖示，表示可從頭播放
      pauseResumeButton.classList.add('ended');
      pauseResumeButton.classList.remove('ongoing');
    }
    if (stopButton) {
      stopButton.classList.add('ended');
      stopButton.classList.remove('ongoing');
    }

    updateNewAudioControlsVisibility();
  }

  /**
   * [新增] 處理前進到下一個播放類別的共享邏輯。
   */
  function advanceToNextCategory() {
    // 取得目前類別在列表中的索引
    currentCategoryIndex = categoryList.indexOf(g_currentCategory);
    const nextCategoryIndex = currentCategoryIndex + 1;

    // --- 【新增】檢查分類循環模式 ---
    if (isCategoryLooping) {
      console.log(`分類循環模式開啟中，重新播放類別: ${g_currentCategory}`);
      const CATEGORY_LOOP_RESTART_DELAY = 100;
      setTimeout(
        () => playAudio(0, playbackSessionId),
        CATEGORY_LOOP_RESTART_DELAY,
      );
      return;
    }

    // --- 檢查是否還有下一個類別 ---
    if (nextCategoryIndex < categoryList.length) {
      const nextCategoryValue = categoryList[nextCategoryIndex];
      const nextRadioButton = document.querySelector(
        `input[name="category"][value="${nextCategoryValue}"]`,
      );
      if (nextRadioButton) {
        console.log(
          `類別 ${g_currentCategory} 播放完畢，跳至下一個類別: ${nextCategoryValue}`,
        );
        isCrossCategoryPlaying = true; // 設定跨類別播放旗標
        nextRadioButton.click(); // 透過點擊觸發 generate 和 buildTable...
      } else {
        console.error(
          'Could not find radio button for next category, stopping playback.',
        );
        playEndOfPlayback(); // 找不到按鈕，只好結束
      }
    } else {
      // --- 所有類別都已播完，真正結束 ---
      console.log('所有類別播放完畢。');
      playEndOfPlayback();
      showRestartMessage();

      // 儲存特別書籤，標記為已完成並提供重新開始的目標
      if (categoryList && categoryList.length > 0 && g_currentDialectInfo) {
        const firstCategory = categoryList[0];
        const lastCategory = g_currentCategory;
        const totalRows = activeCategoryData.length;
        if (totalRows > 0) {
          const lastRowIdRaw = activeCategoryData[totalRows - 1].編號.split('-')[1];
          // 【回饋修正】更明確的 fallback 處理，避免 編號 格式異常時報錯
          const lastRowId = (lastRowIdRaw && lastRowIdRaw.trim()) ? lastRowIdRaw : '1';
          const paddedLastRowId = padRowIdForLegacy(lastRowId);

          saveBookmark(
            paddedLastRowId,
            '100.00',
            lastCategory,
            g_currentDialectInfo.fullLvlName,
            false,
            true,
            firstCategory,
          );
        }
      }
    }
  }

  /**
   * 在級別播放結束時，顯示重新開始的訊息。
   */
  function showRestartMessage() {
    // 避免重複顯示
    if (document.getElementById('level-restart-box')) return;

    const contentContainer = document.getElementById('generated');
    if (!contentContainer || !g_currentDialectInfo) return;

    const levelName = g_currentDialectInfo.fullLvlName;

    const restartBox = document.createElement('div');
    restartBox.id = 'level-restart-box';
    restartBox.setAttribute('role', 'button');
    restartBox.setAttribute('tabindex', '0');

    // 使用文本節點避免 XSS
    const p = document.createElement('p');
    p.textContent = `${levelName}全部放送煞，重新開始？`;
    restartBox.appendChild(p);

    const restartAction = () => {
      // 【回饋修正】顯式移除 DOM 元素，避免殘留
      restartBox.remove();
      if (categoryList && categoryList.length > 0) {
        const firstCategory = categoryList[0];

        const allRadios = document.querySelectorAll('input[name="category"]');
        const firstRadio = Array.from(allRadios).find((r) => r.value === firstCategory);
        if (firstRadio) {
          // 【回饋修正】設定跨類別播放旗標，讓跳轉後能自動開始播放（找到 radio 時才設定，避免殘留狀態）
          isCrossCategoryPlaying = true;
          firstRadio.click();
        }
      }
    };

    restartBox.addEventListener('click', restartAction);
    restartBox.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        restartAction();
      }
    });

    contentContainer.appendChild(restartBox);

    // 使用 double requestAnimationFrame 確保元素已在 DOM 中並完成排版
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        restartBox.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });
  }

  /**
   * 【新增】開始單詞循環播放。
   * @param {HTMLAudioElement} wordAudio - 詞彙音檔元素。
   * @param {HTMLAudioElement} sentenceAudio - 例句音檔元素。
   * @param {HTMLElement} row - 對應的 <tr> 元素。
   * @param {HTMLElement} button - 被點擊的 .loop-one-btn 按鈕。
   */
  function startSingleWordLoop(
    wordAudio,
    sentenceAudio,
    row,
    button,
    trackData,
  ) {
    const LOOP_DELAY_BETWEEN_AUDIO = 500; // 詞與句之間播放的延遲
    const LOOP_DELAY_WITHOUT_AUDIO = 1000; // 當其中一個音檔不存在時的循環延遲

    // --- BUG FIX: Save main playback state before starting loop ---
    if (isPlaying) {
      g_mainPlaybackIndexBeforeLoop = currentAudioIndex;
      stopPlayback();
    }
    // --- End of BUG FIX ---

    stopSingleWordLoop();

    // --- Auto Bookmark Mode: Save bookmark when starting single word loop ---
    const autoBookmarkEnabled =
      localStorage.getItem('autoBookmarkMode') === 'true';
    const isCertVocab =
      g_currentDialectInfo &&
      g_currentDialectInfo.腔 &&
      g_currentDialectInfo.級;

    if (autoBookmarkEnabled && isCertVocab && trackData) {
      const rowId = button.dataset.rowId;
      if (rowId) {
        const paddedRowId = padRowIdForLegacy(rowId);
        const itemIndex = activeCategoryData.indexOf(trackData);
        if (itemIndex !== -1) {
          const totalRows = activeCategoryData.length;
          const percentage = (((itemIndex + 1) / totalRows) * 100).toFixed(2);
          saveBookmark(
            paddedRowId,
            percentage,
            g_currentCategory,
            g_currentDialectInfo.fullLvlName,
            false, // Not in playback context
          );
        }
      }
    }
    // --- End of Auto Bookmark Mode ---

    isSingleWordLooping = true;
    audioFailureBreaker.reset(); // 重新啟動單詞循環：失敗計數歸零
    singleLoopingAudio = {
      word: wordAudio,
      sentence: sentenceAudio,
      row: row,
      button: button,
      track: trackData,
    };
    singleLoopAbortController = new AbortController();
    const signal = singleLoopAbortController.signal;

    updateMediaSession(trackData, g_currentDialectInfo, true); // Update media session for single loop
    if ('mediaSession' in navigator) {
      navigator.mediaSession.playbackState = 'playing';
    }

    button.innerHTML = '<i class="fas fa-stop"></i>';
    button.classList.add('looping');
    row.classList.add('looping-row');

    // 單詞循環開始，愛顯示浮動控制面板
    updateNewAudioControlsVisibility();

    // 更新浮動面板按鈕外觀：套用 CERT 播放時的 .ongoing 樣式（暗色下為亮黃色）
    const pauseResumeButton = document.getElementById('pauseResumeBtn');
    const stopButton = document.getElementById('stopBtn');
    if (pauseResumeButton) {
      pauseResumeButton.innerHTML = '<i class="fas fa-pause"></i>';
      pauseResumeButton.classList.remove('ended');
      pauseResumeButton.classList.add('ongoing');
    }
    if (stopButton) {
      stopButton.classList.remove('ended');
      stopButton.classList.add('ongoing');
    }
    updateReturnButtonVisibility();
    updateRepeatControlState();

    const {
      wordTd,
      sentenceTd,
      useTransitionForSentence,
      twoStepsPlayable,
    } = getRowAudioStepInfo(row);

    const playLoopTransition = (kind, scrollTarget, onDone, delayOnFail) => {
      if (scrollTarget && isNarrowLayout()) {
        scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      const targetDurationSec = computeTransitionTargetSeconds(kind, trackData, row);
      playTransitionSegmentSequence({
        targetDurationSec,
        signal,
        debugTargetEl: kind === 'sentence' ? sentenceTd : wordTd,
        onAudioStart: (clip) => {
          singleLoopingAudio.transition = clip;
        },
        onComplete: () => {
          singleLoopingAudio.transition = null;
          setTimeout(onDone, LOOP_DELAY_BETWEEN_AUDIO);
        },
        onError: (e) => {
          console.warn('單詞循環播放過渡音訊失敗，改用延遲接續:', e);
          singleLoopingAudio.transition = null;
          if (noteAudioFailure()) return;
          setTimeout(onDone, delayOnFail);
        },
      });
    };

    const playSentence = () => {
      if (!isSingleWordLooping || signal.aborted) return;
      if (sentenceAudio && sentenceAudio.src && sentenceAudio.dataset.skip !== 'true') {
        scrollTdIntoView(sentenceAudio);
        sentenceAudio.currentTime = 0;
        applyPlaybackSpeedAndPitch(sentenceAudio);
        sentenceAudio.play().catch((e) => {
          console.error('單詞循環播放例句失敗:', e);
          if (noteAudioFailure()) return;
          setTimeout(playWord, LOOP_DELAY_BETWEEN_AUDIO);
        });
        sentenceAudio.addEventListener(
          'ended',
          () => setTimeout(playWord, LOOP_DELAY_BETWEEN_AUDIO),
          { once: true, signal },
        );
      } else if (useTransitionForSentence) {
        playLoopTransition('sentence', sentenceTd, playWord, LOOP_DELAY_WITHOUT_AUDIO);
      } else {
        setTimeout(playWord, LOOP_DELAY_WITHOUT_AUDIO);
      }
    };

    const playWord = () => {
      if (!isSingleWordLooping || signal.aborted) return;
      if (wordAudio && wordAudio.src && wordAudio.dataset.skip !== 'true') {
        scrollTdIntoView(wordAudio);
        wordAudio.currentTime = 0;
        applyPlaybackSpeedAndPitch(wordAudio);
        wordAudio.play().catch((e) => {
          console.error('單詞循環播放詞彙失敗:', e);
          if (noteAudioFailure()) return;
          playSentence();
        });
        wordAudio.addEventListener('ended', playSentence, {
          once: true,
          signal,
        });
      } else {
        playLoopTransition('word', twoStepsPlayable ? wordTd : row, playSentence, LOOP_DELAY_BETWEEN_AUDIO);
      }
    };

    playWord(); // 首次啟動
  }

  /**
   * 【新增】停止單詞循環播放。
   */
  function stopSingleWordLoop() {
    if (!isSingleWordLooping) return;

    singleLoopAbortController.abort();

    if (singleLoopingAudio.word) {
      singleLoopingAudio.word.pause();
      singleLoopingAudio.word.currentTime = 0;
    }
    if (singleLoopingAudio.sentence) {
      singleLoopingAudio.sentence.pause();
      singleLoopingAudio.sentence.currentTime = 0;
    }
    if (singleLoopingAudio.transition) {
      singleLoopingAudio.transition.pause();
      singleLoopingAudio.transition.currentTime = 0;
    }

    if (singleLoopingAudio.button) {
      singleLoopingAudio.button.innerHTML = '<i class="fas fa-repeat"></i>';
      singleLoopingAudio.button.classList.remove('looping');
    }
    if (singleLoopingAudio.row) {
      singleLoopingAudio.row.classList.remove('looping-row');
      clearRowAudioMarks(singleLoopingAudio.row); // 循環中途暫停留著个填色摎色條
    }

    updateMediaSession(null); // Clear media session when stopping loop

    isSingleWordLooping = false;
    singleLoopingAudio = {
      word: null,
      sentence: null,
      row: null,
      button: null,
      track: null,
    };

    if (!isPlaying) {
      const pauseResumeButton = document.getElementById('pauseResumeBtn');
      const stopButton = document.getElementById('stopBtn');
      if (pauseResumeButton) {
        pauseResumeButton.innerHTML = '<i class="fas fa-play"></i>';
        pauseResumeButton.classList.remove('ongoing');
        pauseResumeButton.classList.add('ended');
      }
      if (stopButton) {
        stopButton.classList.remove('ongoing');
        stopButton.classList.add('ended');
      }
    }

    updateReturnButtonVisibility();
    updateRepeatControlState();
    updateNewAudioControlsVisibility();
  }

  /**
   * 更新「捲回正在播放个行」按鈕顯示狀態。
   * 只有在 single loop 時才顯示，並套用 CERT 播放時的 .ongoing 樣式（暗色下為亮黃色）；
   * 非 single loop 時一律隱藏 (display: none)。
   */
  function updateReturnButtonVisibility() {
    const returnBtn = document.getElementById('returnToPlayingBtn');
    if (returnBtn) {
      returnBtn.style.display = isSingleWordLooping ? 'inline-flex' : 'none';
      if (isSingleWordLooping) {
        returnBtn.classList.add('ongoing');
        returnBtn.classList.remove('ended');
      } else {
        returnBtn.classList.remove('ongoing');
      }
    }
  }

  /**
   * 更新「循環播放這个類別」按鈕顯示狀態。
   * 只有在主分類表格（#category-table 存在）時才顯示；
   * 在純查詞結果表（非主分類 category 表格）中一律隱藏 (display: none)。
   */
  function updateLoopCategoryButtonVisibility() {
    const loopCategoryBtn = document.getElementById('loopCategoryBtn');
    if (loopCategoryBtn) {
      const isCategoryTable = Boolean(document.getElementById('category-table'));
      loopCategoryBtn.style.display = isCategoryTable ? 'inline-flex' : 'none';
    }
  }

  /**
   * 一鍵自動將網頁捲回正在播放的那一行（包含跨腔展開列與主行）。
   */
  function scrollToPlayingRow() {
    let targetRow = null;
    // 1. 單詞循環模式：最精準指到當前循環的行（包含主行或跨腔展開列）
    if (isSingleWordLooping && singleLoopingAudio && singleLoopingAudio.row) {
      targetRow = singleLoopingAudio.row;
    }
    // 2. 整類別連續播放模式
    if (!targetRow && isPlaying) {
      targetRow = document.getElementById('nowPlaying') || document.querySelector('tr.nowPlaying');
    }
    // 3. 備用搜尋 looping-row
    if (!targetRow) {
      targetRow = document.querySelector('tr.looping-row');
    }

    if (targetRow) {
      targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
      targetRow.classList.add('focus-row-flash');
      setTimeout(() => {
        targetRow.classList.remove('focus-row-flash');
      }, 2000);
    }
  }

  window.startSingleWordLoop = startSingleWordLoop;
  window.stopSingleWordLoop = stopSingleWordLoop;
  window.scrollToPlayingRow = scrollToPlayingRow;
  window.updateReturnButtonVisibility = updateReturnButtonVisibility;
  window.updateLoopCategoryButtonVisibility = updateLoopCategoryButtonVisibility;
  window.setupPlaybackControls = setupPlaybackControls;

  function setupPlaybackControls(
    dialectInfo,
    category,
    totalRows,
    autoPlayTargetRowId,
  ) {
    const placeholder = document.getElementById('audioControlsPlaceholder');
    if (!placeholder) return;

    placeholder.innerHTML = `
        <button id="pauseResumeBtn" title="暫停/繼續"><i class="fas fa-pause"></i></button>
        <button id="stopBtn" title="停止"><i class="fas fa-stop"></i></button>
        <button id="returnToPlayingBtn" title="捲回正在播放个行" style="display: none;"><span class="return-icon">⏎</span></button>
        <button id="loopCategoryBtn" title="循環播放這个類別"><i class="fas fa-sync-alt"></i></button>
    `;

    const pauseResumeButton = document.getElementById('pauseResumeBtn');
    const stopButton = document.getElementById('stopBtn');
    const returnToPlayingButton = document.getElementById('returnToPlayingBtn');

    if (returnToPlayingButton) {
      returnToPlayingButton.onclick = scrollToPlayingRow;
    }

    if (pauseResumeButton) {
      pauseResumeButton.onclick = function () {
        if (!isPlaying) {
          if (isSingleWordLooping) {
            const wordAudio = singleLoopingAudio && singleLoopingAudio.word;
            const sentenceAudio = singleLoopingAudio && singleLoopingAudio.sentence;
            const transitionAudio = singleLoopingAudio && singleLoopingAudio.transition;
            const currentLoopAudio = (wordAudio && !wordAudio.paused) ? wordAudio
              : (sentenceAudio && !sentenceAudio.paused) ? sentenceAudio
              : (transitionAudio && !transitionAudio.paused) ? transitionAudio
              : (transitionAudio || wordAudio || sentenceAudio);

            if (isPaused) {
              if (currentLoopAudio) {
                applyPlaybackSpeedAndPitch(currentLoopAudio);
                currentLoopAudio.play().catch((e) => console.error('恢復單詞循環播放失敗:', e));
              }
              isPaused = false;
              this.innerHTML = '<i class="fas fa-pause"></i>';
              if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
            } else {
              if (wordAudio) wordAudio.pause();
              if (sentenceAudio) sentenceAudio.pause();
              isPaused = true;
              this.innerHTML = '<i class="fas fa-play"></i>';
              if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
            }
            return;
          }
          // If stopped, decide where to resume from.
          if (g_mainPlaybackIndexBeforeLoop !== null) {
            // If playback was interrupted by a single loop, resume from where it left off.
            const resumeIndex = g_mainPlaybackIndexBeforeLoop;
            g_mainPlaybackIndexBeforeLoop = null; // Reset the flag
            startPlayingFromIndex(resumeIndex);
          } else {
            // Otherwise, start from the beginning of the category.
            startPlayingFromIndex(0);
          }
          return;
        }
        const nowPlayingRow = document.getElementById('nowPlaying');
        if (isPaused) {
          applyPlaybackSpeedAndPitch(currentAudio);
          currentAudio?.play().catch((e) => console.error('恢復播放失敗:', e));
          isPaused = false;
          this.innerHTML = '<i class="fas fa-pause"></i>';
          if (nowPlayingRow) {
            nowPlayingRow.classList.remove('paused-playback');
            nowPlayingRow.scrollIntoView({
              behavior: 'smooth',
              block: 'center',
            });
          }
          if ('mediaSession' in navigator)
            navigator.mediaSession.playbackState = 'playing';
        } else {
          currentAudio?.pause();
          isPaused = true;
          this.innerHTML = '<i class="fas fa-play"></i>';
          if (nowPlayingRow) nowPlayingRow.classList.add('paused-playback');
          if ('mediaSession' in navigator)
            navigator.mediaSession.playbackState = 'paused';
        }
      };
    }

    if (stopButton) {
      stopButton.onclick = function () {
        if (isPlaying) {
          stopPlayback();
        } else if (isSingleWordLooping) {
          stopSingleWordLoop();
        }
      };
    }

    const loopCategoryButton = document.getElementById('loopCategoryBtn');
    if (loopCategoryButton) {
      // Init style from global state
      if (isCategoryLooping) loopCategoryButton.classList.add('active');

      loopCategoryButton.onclick = function () {
        isCategoryLooping = !isCategoryLooping;
        this.classList.toggle('active', isCategoryLooping);
        console.log(`分類循環模式已 ${isCategoryLooping ? '開啟' : '關閉'}`);
      };
    }

    updateReturnButtonVisibility();
    updateRepeatControlState();
    updateLoopCategoryButtonVisibility();
  }

  function copyTextWithButtonFeedback(btn, text) {
    const done = () => {
      const orig = btn.innerHTML;
      btn.innerHTML = '<i class="fas fa-check"></i>';
      btn.disabled = true;
      setTimeout(() => {
        btn.innerHTML = orig;
        btn.disabled = false;
      }, 1500);
    };
    const fallback = () => {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        // execCommand 失敗會回 false 毋係丟例外，愛檢查，毋然會假打勾
        if (document.execCommand('copy')) done();
        else console.error('複製失敗：execCommand 回傳 false');
      } catch (err) {
        console.error('複製失敗:', err);
      } finally {
        document.body.removeChild(ta);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  // 複製單詞專屬連結：文字格式「客源翠腔級：編號 詞目」換行後接網址
  function copyWordLink(btn, dialectInfo, category) {
    if (btn.disabled) return;
    const rowId = btn.dataset.rowId;
    const item = activeCategoryData.find(
      (it) => it.編號.split('-')[1] === rowId,
    );
    const codes = extractDialectLevelCodes(dialectInfo.fullLvlName);
    if (!item || !codes) return;
    const url = getBaseUrlWithoutIndex();
    ['row', 'musiid', 'ca', 'bidsu', 'iab', 'kiong', 'filter'].forEach((k) =>
      url.searchParams.delete(k),
    );
    url.searchParams.set('dialect', codes.dialect);
    url.searchParams.set('level', codes.level);
    url.searchParams.set('category', category);
    url.searchParams.set('focus', rowId);
    if (isMeinungFillEnabled()) url.searchParams.set('mn', '1');
    else url.searchParams.delete('mn');
    const displayLvlName = getMeinungDisplayName(dialectInfo.腔名, dialectInfo.fullLvlName);
    const text = `${SHARE_SITE_NAME}${displayLvlName}：${item.編號} ${item.客家語}\n${url.toString()}`;
    copyTextWithButtonFeedback(btn, text);
  }

  // 複製教典詞專屬連結：文字格式「客源翠腔教典：詞目」換行後接查詞定位網址
  function copyGipWordLink(btn, line, selectedDialect, fullSourceName) {
    if (!btn || btn.disabled || !line || !line.編號 || !line.客家語) return;
    const kiongCode = DIALECT_NAME_TO_CODE[selectedDialect];
    if (!kiongCode) return;
    const url = getBaseUrlWithoutIndex();
    ['dialect', 'level', 'category', 'row', 'bidsu', 'iab', 'filter'].forEach((k) =>
      url.searchParams.delete(k),
    );
    url.searchParams.set('musiid', 'hak');
    url.searchParams.set('ca', line.客家語);
    url.searchParams.set('kiong', kiongCode);
    url.searchParams.set('focus', line.編號);
    if (isMeinungFillEnabled()) url.searchParams.set('mn', '1');
    else url.searchParams.delete('mn');
    const displayLvlName = getMeinungDisplayName(selectedDialect, fullSourceName);
    const text = `${SHARE_SITE_NAME}${displayLvlName}：${line.客家語}\n${url.toString()}`;
    copyTextWithButtonFeedback(btn, text);
  }

  function setupDynamicEventListeners(dialectInfo, category) {
    const contentContainer = document.getElementById('generated');
    if (!contentContainer) return;

    contentContainer.onclick = function (event) {
      const target = event.target;
      const playButton = target.closest('.playFromThisRow');
      const bookmarkButton = target.closest('.bookmarkBtn');
      const loopOneButton = target.closest('.loop-one-btn');
      const copyWordLinkButton = target.closest('.copy-word-link-btn');

      if (copyWordLinkButton) {
        copyWordLink(copyWordLinkButton, dialectInfo, category);
        return;
      }

      if (loopOneButton) {
        const row = loopOneButton.closest('tr');
        if (!row) return;

        if (isSingleWordLooping && singleLoopingAudio.row === row) {
          stopSingleWordLoop();
        } else {
          const rowId = loopOneButton.dataset.rowId;
          const trackData = activeCategoryData.find(
            (item) => item.編號.split('-')[1] === rowId,
          );
          if (trackData) {
            const audioElements = row.querySelectorAll('audio.media');
            const wordAudio = audioElements[0];
            const sentenceAudio = audioElements[1];
            startSingleWordLoop(
              wordAudio,
              sentenceAudio,
              row,
              loopOneButton,
              trackData,
            );
          } else {
            console.error('Could not find track data for single word loop.');
          }
        }
        return;
      }

      if (playButton) {
        stopSingleWordLoop(); // 確保點擊單列播放時，停止單詞循環
        const rowId = playButton.dataset.rowId;
        const itemIndex = activeCategoryData.findIndex(
          (item) => item.編號.split('-')[1] === rowId,
        );

        if (itemIndex !== -1) {
          console.log(`從 row ID 播放: ${rowId}, 資料索引: ${itemIndex}`);

          const stopButton = document.getElementById('stopBtn');
          if (isPlaying) {
            if (stopButton) stopButton.click();
            setTimeout(() => startPlayingFromIndex(itemIndex), 100);
          } else {
            startPlayingFromIndex(itemIndex);
          }
        } else {
          console.error(
            `在 activeCategoryData 中找不到 rowId 為 ${rowId} 的項目`,
          );
        }
        return;
      }

      if (bookmarkButton) {
        const rowId = bookmarkButton.dataset.rowId;
        const targetIndex = activeCategoryData.findIndex(
          (item) => item.編號.split('-')[1] === rowId,
        );
        if (targetIndex !== -1) {
          const totalRows = activeCategoryData.length;
          const percentage = (((targetIndex + 1) / totalRows) * 100).toFixed(2);
          const paddedRowId = padRowIdForLegacy(rowId);
          saveBookmark(
            paddedRowId,
            percentage,
            category,
            dialectInfo.fullLvlName,
          );
        }
        return;
      }
    };
  }

  function handleAutoPlay(autoPlayTargetRowId, dialectInfo, category) {
    if (!autoPlayTargetRowId) return;

    const normalizedTargetId = normalizeRowId(autoPlayTargetRowId);
    let itemIndex = activeCategoryData.findIndex(
      (item) => item.編號.split('-')[1] === normalizedTargetId,
    );
    if (itemIndex === -1) {
      if (activeCategoryData.length > 0) {
        const targetNum = parseInt(normalizedTargetId, 10);
        let bestIndex = -1;
        for (let i = 0; i < activeCategoryData.length; i++) {
          const itemNum = parseInt(activeCategoryData[i].編號.split('-')[1], 10);
          if (itemNum <= targetNum) {
            bestIndex = i;
          } else {
            break;
          }
        }
        itemIndex = bestIndex !== -1 ? bestIndex : (targetNum > parseInt(activeCategoryData[activeCategoryData.length - 1].編號.split('-')[1], 10) ? activeCategoryData.length - 1 : 0);
        console.warn(
          `handleAutoPlay: 過濾後找不到 rowId ${autoPlayTargetRowId}，智慧對齊至最接近項目 index ${itemIndex} (${activeCategoryData[itemIndex].編號})`,
        );
      } else {
        console.error(
          '無法在資料中找到 autoPlayTargetRowId 且過濾後無任何項目:',
          autoPlayTargetRowId,
        );
        return;
      }
    }

    const actualRowId =
      activeCategoryData[itemIndex]?.編號?.split('-')[1] ||
      normalizedTargetId;
    const targetRow = document.querySelector(`a[name="${actualRowId}"]`);
    if (targetRow) {
      targetRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => {
        startPlayingFromIndex(itemIndex);
      }, 500); // 延遲以等待滾動動畫
    } else {
      console.warn(
        'handleAutoPlay: 找到了資料，但在 DOM 中找不到對應的 a[name] 錨點。可能尚未渲染。',
      );
      // 理論上 buildTableAndSetupPlayback 已確保會渲染，此處為防禦性程式碼
      startPlayingFromIndex(itemIndex);
    }
  }

  preprocessAllData(); // <-- 確保這一行被執行

  // 次方言補音若比查詞結果較晚到，用共樣个條件重查一擺，分推導个南四縣音現出來
  document.addEventListener('subdialectfill:ready', () => {
    if (!g_currentSearchResults.length || !searchInput.value.trim()) return;
    const params = new URLSearchParams(window.location.search);
    performSearch(parseInt(params.get('iab')) || 1, parseInt(params.get('bidsu')) || 50);
  });

  if (
    selectionPopup &&
    selectionPopupBackdrop &&
    selectionPopupContent &&
    selectionPopupCloseBtn &&
    contentContainer
  ) {
    if (isMobileDevice()) {
      console.log('手機裝置，設定 selectionchange 監聽器分查詞按鈕。');
      createMobileLookupButton(
        selectionPopup,
        selectionPopupContent,
        selectionPopupBackdrop,
      );
      document.addEventListener(
        'selectionchange',
        debouncedMobileSelectionHandler,
      );
    } else {
      console.log('桌機裝置，設定 mouseup 監聽器分 popup。');
      contentContainer.addEventListener('mouseup', (event) =>
        handleTextSelectionInSentence(
          event,
          selectionPopup,
          selectionPopupContent,
          selectionPopupBackdrop,
          contentContainer,
        ),
      );
    }

    selectionPopupCloseBtn.addEventListener('click', () =>
      hidePronunciationPopup(selectionPopup, selectionPopupBackdrop),
    );
    selectionPopupBackdrop.addEventListener('click', () =>
      hidePronunciationPopup(selectionPopup, selectionPopupBackdrop),
    );

    selectionPopup.addEventListener('click', (event) => {
      event.stopPropagation();
    });
  }

  function handleUrlChange(event) {
    const urlParams = new URLSearchParams(window.location.search);
    const kiongParam = urlParams.get('kiong');
    const lastUsedDialect = localStorage.getItem('lastSearchDialect');
    let dialectToSelect = '';
    if (kiongParam && DIALECT_CODE_TO_NAME[kiongParam]) {
      dialectToSelect = DIALECT_CODE_TO_NAME[kiongParam];
    } else if (lastUsedDialect && DIALECT_NAME_TO_CODE[lastUsedDialect]) {
      dialectToSelect = lastUsedDialect;
    } else {
      dialectToSelect = '四縣';
    }
    const radioToSelect = document.querySelector(
      `#search-popup input[name="dialect"][value="${dialectToSelect}"]`,
    );
    if (radioToSelect) {
      radioToSelect.checked = true;
    }

    const musiidParam = urlParams.get('musiid');
    const lastMode = localStorage.getItem('lastSearchMode');
    const searchModeValue = musiidParam
      ? musiidParam === 'hak'
        ? '客話'
        : '華語'
      : lastMode || '客話';

    // 比對 value 毋用字串拼 querySelector：localStorage 个值若含引號（被毒化、匯入壞檔），
    // 拼出來个選擇器會丟 SyntaxError，連帶整个應用程式初始化失敗。
    const modeRadio = Array.from(
      document.querySelectorAll('#search-popup input[name="search-mode"]'),
    ).find((radio) => radio.value === searchModeValue);
    if (modeRadio) {
      modeRadio.checked = true;
    }

    const caParam = urlParams.get('ca');
    const bidsuParam = urlParams.get('bidsu');
    const iabParam = urlParams.get('iab');
    const dialectParam = urlParams.get('dialect');
    const levelParam = urlParams.get('level');
    const categoryParam = urlParams.get('category');
    const rowParam = urlParams.get('row');
    const focusParam = urlParams.get('focus');
    const romParam = urlParams.get('rom');
    const filterParam = urlParams.get('filter');
    successfullyLoadedFromUrl = false;

    if (filterParam && ['all', 'hard-only', 'exclude-easy', 'fav-only'].includes(filterParam)) {
      currentFamiliarityFilter = filterParam;
    } else {
      currentFamiliarityFilter = 'all';
    }
    const filterSelect = document.getElementById('famFilterSelect');
    if (filterSelect) {
      filterSelect.value = currentFamiliarityFilter;
    }

    if (musiidParam && caParam) {
      const itemsPerPage = parseInt(bidsuParam) || 50;
      const page = parseInt(iabParam) || 1;
      searchInput.value = caParam;
      performSearch(page, itemsPerPage, {
        focusId: focusParam || undefined,
        pageExplicit: Boolean(iabParam),
      });
    } else if (dialectParam && levelParam && categoryParam) {
      loadedViaUrlParams = true; // 標記是透過 URL 載入
      const rowParam = urlParams.get('row'); // 獲取 row 參數備用

      let dialectName = '';
      let levelName = '';

      // --- 參數解析邏輯 (不變) ---
      switch (dialectParam) {
        case 'si':
          dialectName = '四縣';
          break;
        case 'na':
          dialectName = '南四縣';
          break;
        case 'ha':
          dialectName = '海陸';
          break;
        case 'da':
          dialectName = '大埔';
          break;
        case 'rh':
          dialectName = '饒平';
          break;
        case 'zh':
          dialectName = '詔安';
          break;
      }
      switch (levelParam) {
        case '5':
          levelName = '基礎級';
          break;
        case '1':
          levelName = '初級';
          break;
        case '2':
          levelName = '中級';
          break;
        case '3':
          levelName = '中高級';
          break;
        case '4':
          levelName = '高級';
          break;
        case 'gip':
          levelName = '教典';
          break;
        case 'lw':
          levelName = '外來語';
          break;
      }

      if (dialectName && levelName) {
        const targetTableName = dialectName + levelName;
        const dataVarName = mapTableNameToDataVar(targetTableName);
        if (dataVarName) {
          const dataObject = window[dataVarName];
          if (typeof dataObject !== 'undefined') {
            const decodedCategory = decodeURIComponent(categoryParam);

            if (rowParam) {
              // **情境：有 row 參數，需要自動播放 -> 所有裝置都顯示 Modal**
              console.log(
                '[handleUrlChange] 偵測到 row 參數，顯示 Modal 以啟動播放。',
              );
              if (autoplayModal && modalContent) {
                // 步驟 1: 將事件處理函式定義為具名函式，以便移除
                const startPlayback = () => {
                  autoplayModal.style.display = 'none';
                  generate(dataObject, decodedCategory, rowParam);
                  successfullyLoadedFromUrl = true;
                  if (progressDropdown) {
                    const targetValue =
                      targetTableName +
                      '||' +
                      decodedCategory +
                      '||' +
                      (currentFamiliarityFilter || 'all');
                    let optionToSelect = progressDropdown.querySelector(
                      `option[value="${targetValue}"]`,
                    );
                    if (!optionToSelect) {
                      optionToSelect = Array.from(
                        progressDropdown.options,
                      ).find(
                        (opt) =>
                          opt.value &&
                          opt.value.startsWith(
                            targetTableName + '||' + decodedCategory + '||',
                          ),
                      );
                    }
                    if (optionToSelect) {
                      optionToSelect.selected = true;
                    } else {
                      progressDropdown.selectedIndex = 0;
                    }
                  }
                  // 操作完成後，移除監聽器以避免記憶體洩漏
                  modalContent.removeEventListener('click', startPlayback);
                  autoplayModal.removeEventListener(
                    'click',
                    backdropClickHandler,
                  );
                };

                const backdropClickHandler = (event) => {
                  // 如果點擊的不是背景本身 (而是內容)，則不關閉
                  if (event.target !== autoplayModal) return;

                  autoplayModal.style.display = 'none';
                  // 同樣，操作完成後移除監聽器
                  modalContent.removeEventListener('click', startPlayback);
                  autoplayModal.removeEventListener(
                    'click',
                    backdropClickHandler,
                  );
                };

                // 步驟 2: 在新增監聽器前，先明確地移除舊的，確保狀態乾淨
                modalContent.removeEventListener('click', startPlayback);
                autoplayModal.removeEventListener(
                  'click',
                  backdropClickHandler,
                );

                // 步驟 3: 新增事件監聽器
                modalContent.addEventListener('click', startPlayback, {
                  once: true,
                });
                autoplayModal.addEventListener('click', backdropClickHandler, {
                  once: false,
                });

                // 步驟 4: 直接顯示 Modal
                autoplayModal.style.display = 'flex';
              }
            } else {
              // **情境：無 row 參數，僅顯示類別列表**
              console.log('[handleUrlChange] 偵測到無 row 參數，僅載入類別。');
              generate(dataObject, decodedCategory, null, focusParam); // rowId 傳 null；focus 只載入定位毋播放
              // 淨打開連結該擺捲去第一筆；popstate（上一頁）由瀏覽器自家還原位置
              if (!event && !focusParam) scrollToFirstWord(0);
              successfullyLoadedFromUrl = true;
            }
          } else {
            console.error('URL 處理錯誤：找不到對應的資料變數:', dataVarName);
          }
        }
      } else {
        console.error(
          'URL 處理錯誤：無法從參數映射腔調或級別:',
          dialectParam,
          levelParam,
        );
      }
    } else if (romParam) {
      const dialectParam = urlParams.get('kiong');
      if (dialectParam && DIALECT_CODE_TO_NAME[dialectParam]) {
        currentActiveMainDialectName = DIALECT_CODE_TO_NAME[dialectParam];
      } else {
        const lastUsedDialect = localStorage.getItem('lastSearchDialect');
        currentActiveMainDialectName =
          lastUsedDialect && DIALECT_NAME_TO_CODE[lastUsedDialect]
            ? lastUsedDialect
            : '四縣';
      }

      if (window.romaineWorkbench && typeof window.romaineWorkbench.openWithText === 'function') {
        window.romaineWorkbench.openWithText(decodeURIComponent(romParam), currentActiveMainDialectName);
      }

      const learningPanel = document.getElementById('learningSelectionPanel');
      if (learningPanel) {
        learningPanel.open = false;
      }
    }
  }

  handleUrlChange();
  window.addEventListener('popstate', handleUrlChange);

  window.resolveGipWordById = function (gipId, dialect, han) {
    const idStr = String(gipId || '').trim();
    if (!idStr || !indexedDataCache) return '';
    const DIALECT_KEY_TO_NAME = {
      xiien: '四縣',
      namxiian: '南四縣',
      hoiliug: '海陸',
      taibu: '大埔',
      ngiaupin: '饒平',
      zhioon: '詔安',
    };
    const dialectName = dialect ? (DIALECT_KEY_TO_NAME[dialect] || dialect) : '';
    const targetSource = dialectName ? `${dialectName}教典` : '';
    const toCjk = (s) =>
      String(s || '')
        .replace(/%%.*?%%/g, '')
        .replace(/[^\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2ebef}]/gu, '');
    const targetHanCjk = toCjk(han);

    let firstMatch = '';
    for (const list of Object.values(indexedDataCache)) {
      if (!Array.isArray(list)) continue;
      for (const e of list) {
        if (
          !e ||
          !e.audioDetails ||
          e.audioDetails.fullSourceName !== 'gip' ||
          !e.audioDetails.lineData ||
          String(e.audioDetails.lineData.編號 || '').trim() !== idStr
        ) {
          continue;
        }
        if (targetSource && e.source !== targetSource) continue;
        const word = String(e.originalTerm || e.audioDetails.lineData.客家語 || '').trim();
        if (!word) continue;
        if (!firstMatch) firstMatch = word;
        if (targetHanCjk) {
          const exCjk = toCjk(e.audioDetails.lineData.例句);
          if (exCjk && (exCjk === targetHanCjk || exCjk.includes(targetHanCjk) || targetHanCjk.includes(exCjk))) {
            return word;
          }
        } else {
          return word;
        }
      }
    }
    return firstMatch;
  };

  window.jumpToHakSpringEntry = function (ref) {
    if (!ref) return false;
    const DIALECT_KEY_TO_NAME = {
      xiien: '四縣',
      namxiian: '南四縣',
      hoiliug: '海陸',
      taibu: '大埔',
      ngiaupin: '饒平',
      zhioon: '詔安',
    };
    const dialectName = DIALECT_KEY_TO_NAME[ref.dialect] || ref.dialect || '四縣';
    const isCert = ref.sourceType === 'cert' || ref.sourceType === 'loanwords' || (!ref.sourceType && Boolean(ref.level));

    if (isCert && ref.level) {
      const certDialect = dialectName === '南四縣' ? '四縣' : dialectName;
      const targetTableName = certDialect + ref.level;
      const dataVarName = mapTableNameToDataVar(targetTableName);
      const dataObject = dataVarName ? window[dataVarName] : null;
      if (!dataObject || !Array.isArray(dataObject.content)) return false;

      const refId = String(ref.id || '').trim();
      const shortRefId = refId.includes('-') ? refId.split('-')[1] : refId;
      const toCjk = (s) =>
        String(s || '')
          .replace(/%%.*?%%/g, '')
          .replace(/[^\u4e00-\u9fff\u3400-\u4dbf\u{20000}-\u{2ebef}]/gu, '');
      const targetHanCjk = toCjk(ref.han);
      let found = dataObject.content.find((it) => it.編號 === refId);
      if (!found && shortRefId) {
        const sameNum = dataObject.content.filter(
          (it) => it.編號 && it.編號.split('-')[1] === shortRefId,
        );
        if (targetHanCjk) {
          found = sameNum.find((it) => {
            const sCjk = toCjk(it.例句);
            return sCjk && (sCjk === targetHanCjk || sCjk.includes(targetHanCjk) || targetHanCjk.includes(sCjk));
          });
        }
        if (!found && ref.word) {
          found = sameNum.find((it) => it.客家語 === ref.word);
        }
        if (!found && sameNum.length === 1) {
          found = sameNum[0];
        }
      }
      if (!found && targetHanCjk) {
        found = dataObject.content.find((it) => {
          const sCjk = toCjk(it.例句);
          return sCjk && (sCjk === targetHanCjk || sCjk.includes(targetHanCjk));
        });
      }
      if (!found && ref.word) {
        found = dataObject.content.find((it) => it.客家語 === ref.word);
      }
      if (!found || !found.分類) return false;

      const categoryName = found.分類.replace(/^\d+/, '');
      const focusRowId = found.編號.includes('-') ? found.編號.split('-')[1] : found.編號;

      if (typeof currentFamiliarityFilter !== 'undefined' && currentFamiliarityFilter !== 'all') {
        currentFamiliarityFilter = 'all';
        const filterSelect = document.getElementById('famFilterSelect');
        if (filterSelect) filterSelect.value = 'all';
      }
      document.querySelectorAll('span[data-varname]').forEach((span) => {
        span.classList.remove('active-dialect-level');
      });
      const activeDialectSpan = document.querySelector(`.dialect > span[data-varname="${dataVarName}"]`);
      if (activeDialectSpan) activeDialectSpan.classList.add('active-dialect-level');

      const codes = extractDialectLevelCodes(targetTableName);
      if (codes) {
        const url = getBaseUrlWithoutIndex();
        ['row', 'musiid', 'ca', 'bidsu', 'iab', 'kiong', 'filter'].forEach((k) =>
          url.searchParams.delete(k),
        );
        url.searchParams.set('dialect', codes.dialect);
        url.searchParams.set('level', codes.level);
        url.searchParams.set('category', categoryName);
        url.searchParams.set('focus', focusRowId);
        history.pushState({}, '', url);
      }
      generate(dataObject, categoryName, null, focusRowId);
      return true;
    }

    // GIP 跳轉（不重整頁面，維持工作台開啟）
    let word = ref.id ? window.resolveGipWordById(ref.id, ref.dialect, ref.han) : '';
    if (!word) {
      word = String(ref.word || '').trim();
    }
    if (!word) return false;

    const hakRadio = Array.from(
      document.querySelectorAll('#search-popup input[name="search-mode"]'),
    ).find((r) => r.value === '客話');
    if (hakRadio) hakRadio.checked = true;
    updateSearchDialect(dialectName);
    if (searchInput) searchInput.value = word;
    performSearch(1, 50, {
      focusId: ref.id || undefined,
      pageExplicit: false,
    });
    return true;
  };

  // --- Stats Modal Logic ---
  if (statsModalBtn && statsModal && statsModalCloseBtn) {
    const closeStatsModal = () => {
      statsModal.classList.remove('is-visible');
    };
    statsModalBtn.addEventListener('click', () => {
      statsModal.classList.add('is-visible');
      if (typeof window.renderStatsModal === 'function') {
        window.renderStatsModal();
      }
    });
    statsModalCloseBtn.addEventListener('click', closeStatsModal);
    statsModal.addEventListener('click', (event) => {
      if (event.target === statsModal) closeStatsModal();
    });

    // Tab switching logic
    const tabs = statsModal.querySelectorAll('.stats-tab');
    const tabContents = statsModal.querySelectorAll('.stats-tab-content');
    
    tabs.forEach(tab => {
      tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        tabContents.forEach(c => c.classList.remove('active'));
        
        tab.classList.add('active');
        const targetId = tab.getAttribute('data-target');
        const targetContent = document.getElementById(targetId);
        if (targetContent) targetContent.classList.add('active');
      });
    });
  }

  if (infoButton && infoModal && infoModalCloseBtn) {
    fetch('info.md')
      .then((response) => response.text())
      .then((markdown) => {
        const infoContent = document.getElementById('info-content');
        if (infoContent) {
          infoContent.innerHTML = marked.parse(markdown);
          if (typeof renderDynamicMarkdownTags === 'function') {
            renderDynamicMarkdownTags(infoContent);
          }
          infoContent.querySelectorAll('a').forEach((link) => {
            const href = link.getAttribute('href') || '';
            if (!href.startsWith('#')) {
              link.setAttribute('target', '_blank');
              link.setAttribute('rel', 'noopener noreferrer');
            }
          });
        }
      })
      .catch((error) => {
        document.getElementById('info-content').innerHTML =
          '<p>說明文件載入失敗。</p>';
      });
    const dontShowAgain = localStorage.getItem('dontShowInfoModalAgain');
    if (!dontShowAgain) {
      infoModal.classList.add('is-visible');
    }
    infoButton.addEventListener('click', () => {
      infoModal.classList.add('is-visible');
      trackEvent('open', 'InfoModal', 'click_info_button');
    });
    
    const showcaseBtn = document.getElementById('showcase-btn');
    if (showcaseBtn) {
      showcaseBtn.addEventListener('click', () => {
        closeSearchPopup();
        openSandhiShowcase();
      });
    }
    const showcaseBackBtn = document.getElementById('showcaseBackBtn');
    if (showcaseBackBtn) {
      showcaseBackBtn.addEventListener('click', (event) => {
        closeSandhiShowcase();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        // 用鍵盤撳个（detail 係 0）正徙焦點轉查詞框，手機毋會跳出鍵盤
        if (event.detail === 0 && searchInput) searchInput.focus({ preventScroll: true });
      });
    }
    const closeInfoModal = () => {
      if (document.getElementById('dontShowInfoModalAgain').checked) {
        localStorage.setItem('dontShowInfoModalAgain', 'true');
      }
      infoModal.classList.remove('is-visible');
    };
    infoModalCloseBtn.addEventListener('click', closeInfoModal);
    infoModal.addEventListener('click', (event) => {
      if (event.target === infoModal) closeInfoModal();
    });

    let originalDocTitle = document.title;

    // --- Daily Word Modal Logic ---
    const openDailyModal = (source = 'direct') => {
      if (dailyWordModal) {
        dailyWordModal.style.display = 'flex';
        originalDocTitle = document.title;
        const dailyTitle = '日日一詞 - 客源翠 HakSpring';
        if (typeof window.applyEnvTitle === 'function') {
          window.applyEnvTitle(dailyTitle);
        } else {
          document.title = dailyTitle;
        }
        if (location.hash !== '#daily') {
          history.pushState(null, '', location.pathname + location.search + '#daily');
        }

        // GA Tracking: Virtual pageview & open event
        if (typeof gtag === 'function') {
          gtag('event', 'page_view', {
            page_title: '日日一詞 - 客源翠 HakSpring',
            page_location: window.location.href,
            page_path: window.location.pathname + window.location.search + '#daily'
          });
        }
        if (typeof trackEvent === 'function') {
          trackEvent('open', 'DailyWord', source);
        }

        if (window.DailyWord) {
          window.DailyWord.init();
        }
      }
    };

    const closeDailyModal = () => {
      if (dailyWordModal) {
        dailyWordModal.style.display = 'none';
        if (typeof window.applyEnvTitle === 'function') {
          window.applyEnvTitle(originalDocTitle);
        } else {
          document.title = originalDocTitle;
        }
        if (location.hash === '#daily') {
          history.pushState(null, '', location.pathname + location.search);
        }
      }
    };
    window.closeDailyModal = closeDailyModal;

    if (dailyWordBtn) {
      dailyWordBtn.addEventListener('click', () => openDailyModal('floating_btn'));
    }
    if (dailyCloseBtn) {
      dailyCloseBtn.addEventListener('click', closeDailyModal);
    }


    // Hash routing for #daily
    if (location.hash === '#daily') {
      setTimeout(() => openDailyModal('direct_hash'), 100);
    }
    window.addEventListener('hashchange', () => {
      if (location.hash === '#daily') {
        openDailyModal('hashchange');
      } else {
        closeDailyModal();
      }
    });

    // --- Auto Bookmark Settings Logic ---
    const autoBookmarkToggle = document.getElementById('autoBookmarkToggle');
    if (autoBookmarkToggle) {
      // Load setting from localStorage
      const autoBookmarkEnabled = localStorage.getItem('autoBookmarkMode');
      if (autoBookmarkEnabled === 'true') {
        autoBookmarkToggle.checked = true;
      }

      // Save setting when changed
      autoBookmarkToggle.addEventListener('change', (event) => {
        localStorage.setItem('autoBookmarkMode', event.target.checked);
        trackEvent(
          'toggle',
          'AutoBookmarkMode',
          event.target.checked ? 'enabled' : 'disabled',
        );
      });
    }

    // --- 顯示模式（HPP／四 PFS／GIP）切換鈕摎設定選單 ---
    const SCRIPT_LABELS = { hpp: 'HPP', pfs: '四 PFS', gip: 'GIP' };

    function updateScriptModeUI(scriptValue) {
      const converter = typeof pfsConverter !== 'undefined' ? pfsConverter : window.pfsConverter;
      const script = converter ? converter.normalizeDisplayScript(scriptValue) : 'hpp';
      const nextScript = converter ? converter.nextDisplayScript(script) : script;
      const label = SCRIPT_LABELS[script];
      const title = `當前顯示：${label}（點擊切換為 ${SCRIPT_LABELS[nextScript]}）`;

      const badgeBtn = document.getElementById('scriptModeToggleBtn');
      const badgeText = document.getElementById('scriptModeBadgeText');
      if (badgeBtn && badgeText) {
        badgeText.textContent = label;
        badgeBtn.classList.toggle('is-pfs', script === 'pfs');
        badgeBtn.classList.toggle('is-gip', script === 'gip');
        badgeBtn.setAttribute('title', title);
      }
      const dailyBtn = document.getElementById('dailyScriptModeToggleBtn');
      if (dailyBtn) {
        dailyBtn.textContent = label;
        dailyBtn.classList.toggle('is-pfs', script === 'pfs');
        dailyBtn.classList.toggle('is-gip', script === 'gip');
        dailyBtn.setAttribute('title', `${title}。PFS 淨影響四縣／南四縣`);
      }
      const select = document.getElementById('displayScriptSelect');
      if (select && select.value !== script) {
        select.value = script;
      }
      // 切換掣文字闊度會跟等變，愛重算摘要字型大細
      if (typeof adjustResultsSummaryFontSize === 'function') {
        adjustResultsSummaryFontSize();
      }
    }

    /**
     * 就地重新產生主表每一列「詞彙」格个標音（詞目 ruby／變體區塊），
     * 保留 <tr>、<audio>、書籤等其他元素，所以自動播放毋會被中斷。
     * @returns {number} 更新到幾列
     */
    function refreshCategoryPhoneticsInPlace() {
      const table = document.getElementById('category-table');
      const tbody = table && table.tBodies[0];
      if (!tbody || !g_currentDialectInfo || !activeCategoryData) return 0;
      const isGipData = Boolean(
        g_currentDialectInfo.fullLvlName &&
          g_currentDialectInfo.fullLvlName.includes('教典'),
      );
      const lineByNo = new Map();
      activeCategoryData
        .slice(firstLoadedIndex, lastLoadedIndex)
        .forEach((line) => lineByNo.set(String(line.編號), line));
      let updated = 0;
      tbody.querySelectorAll('tr[data-line-no]').forEach((tr) => {
        const line = lineByNo.get(tr.dataset.lineNo);
        const td = tr.querySelector('td[data-label="詞彙"]');
        // 詞彙格結構：.cell-flex{[音檔／蝸牛鈕] .cell-text{ruby／變體區塊}} <br> [音檔] <br> [詞義] ；標音就在 .cell-text 裡肚
        // 詞目本體在 .cell-flex > .cell-text 裡肚（左邊个音檔／蝸牛鈕毋可動著）
        const host = td && td.querySelector(':scope > .cell-flex > .cell-text');
        if (!line || !host) return;
        const scratch = document.createElement('div');
        renderVocabWithVariants(scratch, line, g_currentDialectInfo, isGipData);
        while (host.firstChild) {
          host.removeChild(host.firstChild);
        }
        while (scratch.firstChild) {
          host.appendChild(scratch.firstChild);
        }
        updated++;
      });
      if (updated > 0) {
        setTimeout(
          () => repositionViewport({ fromRender: true, noScroll: true }),
          50,
        );
      }
      return updated;
    }

    /**
     * 讀目前个顯示模式（hpp／pfs／gip）；舊值 hagpin 或空值一律當 hpp。
     * 正規化个實作只放在 pfs-converter.js 一處。
     */
    function getHakfaDisplayScript() {
      const converter = typeof pfsConverter !== 'undefined'
        ? pfsConverter
        : window.pfsConverter;
      return converter
        ? converter.normalizeDisplayScript(localStorage.getItem('hakfaDisplayScript'))
        : 'hpp';
    }

    /**
     * 使用者主動切換顯示模式：存值、記事件、套用到畫面，最後觸發雲端同步。
     */
    function setHakfaDisplayScript(scriptValue) {
      localStorage.setItem('hakfaDisplayScript', scriptValue);
      trackEvent('toggle', 'PfsDisplayScript', scriptValue);
      applyHakfaDisplayScript(scriptValue);

      // 觸發雲端同步偏好更新
      if (typeof window.triggerCloudSync === 'function') {
        window.triggerCloudSync();
      }
    }

    /**
     * 把顯示模式套用到畫面（開關、膠囊鈕、已算繪个標音）。
     * 不寫 localStorage、不觸發同步，所以雲端拉下別台裝置个偏好時也做得直接呼叫。
     */
    function applyHakfaDisplayScript(scriptValue) {
      updateScriptModeUI(scriptValue);

      // 發送全域事件通知其他元件（如遊戲模式、日日一詞、羅馬字轉換工具）
      window.dispatchEvent(
        new CustomEvent('hakfaDisplayScriptChanged', {
          detail: { script: scriptValue },
        }),
      );

      rerenderCurrentVocabDisplay();
    }

    /**
     * 美濃腔開關變了，只換分類摘要／頁面標題前背个「美濃」字頭。
     * 筆數照原本摘要（originalText）裡个，毋重算，避免摎篩選、分頁个總數無共樣。
     */
    function refreshCategorySummaryMeinungPrefix() {
      const summaryTextContent = document.getElementById('summary-text-content');
      if (!summaryTextContent || !g_currentDialectInfo) return;
      const displayLvlName = getMeinungDisplayName(
        g_currentDialectInfo.腔名,
        g_currentDialectInfo.fullLvlName,
      );
      const fullCategoryName = getFullOfficialCategoryName(g_currentCategory, activeCategoryData || []);
      const formattedCategory = formatCategoryLabel(fullCategoryName);
      const countMatch = (summaryTextContent.dataset.originalText || '').match(/ \(\d+\)$/);
      const summaryText = `${displayLvlName}：${formattedCategory}${countMatch ? countMatch[0] : ''}`;
      summaryTextContent.textContent = `${summaryText}${getFilterSuffix(currentFamiliarityFilter)}`;
      summaryTextContent.dataset.originalText = summaryText;
      summaryTextContent.dataset.shareText = `${SHARE_SITE_NAME}${summaryText}`;
      updatePageTitle([displayLvlName, formattedCategory]);
    }

    /**
     * 標音顯示方式變了（顯示模式、美濃推導音），重畫當前畫面个詞彙標音：
     * 表格就地更新、查詞結果重查一擺。
     */
    function rerenderCurrentVocabDisplay() {
      // 記住當前捲動高度，避免重新算繪時畫面跳動回頂端
      const savedScrollY = window.scrollY;

      // 1. 若當前畫面正在顯示主分類／認證／教典表格（#category-table 存在）
      const categoryTable = document.getElementById('category-table');
      if (
        categoryTable &&
        g_currentCategory &&
        g_currentDialectInfo &&
        activeCategoryData &&
        activeCategoryData.length > 0
      ) {
        // 就地更新詞彙格个標音，毋重畫整張表：重畫會換掉 <audio> 摎正在播放个列，
        // 自動播放會中斷，播放控制个 UI 也會摎新畫面脫鉤。
        refreshCategoryPhoneticsInPlace();
        refreshCategorySummaryMeinungPrefix();
      }
      // 2. 若當前畫面正在顯示搜尋結果（URL 含 ca 參數，且無 category-table）
      else {
        const urlParams = new URLSearchParams(window.location.search);
        const hasSearchParam = urlParams.has('ca') && urlParams.get('ca').trim().length > 0;
        const isSearchContent = Boolean(document.querySelector('#generated .results-section-heading'));
        if ((hasSearchParam || isSearchContent) && typeof performSearch === 'function') {
          const page = parseInt(urlParams.get('iab'), 10) || 1;
          const itemsPerPage = parseInt(urlParams.get('bidsu'), 10) || 50;
          performSearch(page, itemsPerPage, { preserveScroll: true });
          window.scrollTo({ top: savedScrollY, behavior: 'instant' });
        }
      }
    }

    // --- 次方言補音：美濃腔（預設關；開了正下載 美濃.web.json） ---
    const meinungFillToggle = document.getElementById('meinungFillToggle');
    if (meinungFillToggle) {
      meinungFillToggle.checked = isMeinungFillEnabled();
      meinungFillToggle.addEventListener('change', (event) => {
        try {
          localStorage.setItem(MEINUNG_FILL_STORAGE_KEY, String(event.target.checked));
        } catch (e) {
          // 無痕視窗等存毋著，淨這擺有效
        }
        trackEvent('toggle', 'MeinungFill', event.target.checked ? 'enabled' : 'disabled');
        applyMeinungFillSetting(event.target.checked);
        // 觸發雲端同步偏好更新
        if (typeof window.triggerCloudSync === 'function') {
          window.triggerCloudSync();
        }
      });
    }

    // 顯示客委會外來語資料（LW）開關，預設關閉
    applyLoanwordsVisibility(isLoanwordsEnabled());
    const showLoanwordsToggle = document.getElementById('showLoanwordsToggle');
    if (showLoanwordsToggle) {
      showLoanwordsToggle.checked = isLoanwordsEnabled();
      showLoanwordsToggle.addEventListener('change', (event) => {
        try {
          localStorage.setItem(LOANWORDS_STORAGE_KEY, String(event.target.checked));
        } catch (e) {
          // 無痕視窗等存毋著，淨這擺有效
        }
        applyLoanwordsVisibility(event.target.checked);
        // 觸發雲端同步偏好更新
        if (typeof window.triggerCloudSync === 'function') {
          window.triggerCloudSync();
        }
      });
    }

    /**
     * 把美濃腔套用到畫面（開關、已算繪个標音）。不寫 localStorage、不觸發同步，
     * 所以雲端拉下別台裝置个偏好時也做得直接呼叫。
     */
    function applyMeinungFillSetting(enabled) {
      // 使用者撥開關抑係雲端拉下新值，就以這為準，解除網址 mn=1 个本次覆蓋
      meinungSessionOverride = null;
      const toggle = document.getElementById('meinungFillToggle');
      if (toggle) toggle.checked = !!enabled;
      if (enabled) {
        loadSubDialectFill('美').then(rerenderCurrentVocabDisplay);
      } else {
        rerenderCurrentVocabDisplay();
      }
    }
    window.applyMeinungFillSetting = applyMeinungFillSetting;

    // --- 變調字有色目（預設開；關忒時變調字維持原字色） ---
    const SANDHI_COLOR_STORAGE_KEY = 'hakspringSandhiColor';
    function isSandhiColorEnabled() {
      try {
        return localStorage.getItem(SANDHI_COLOR_STORAGE_KEY) !== 'false';
      } catch (e) {
        return true;
      }
    }
    function applySandhiColorSetting(enabled) {
      if (document.body) {
        document.body.classList.toggle('no-sandhi-color', !enabled);
      }
      const toggle = document.getElementById('sandhiColorToggle');
      if (toggle) toggle.checked = !!enabled;
    }
    window.applySandhiColorSetting = applySandhiColorSetting;

    applySandhiColorSetting(isSandhiColorEnabled());
    const sandhiColorToggle = document.getElementById('sandhiColorToggle');
    if (sandhiColorToggle) {
      sandhiColorToggle.addEventListener('change', (event) => {
        const enabled = !!event.target.checked;
        try {
          localStorage.setItem(SANDHI_COLOR_STORAGE_KEY, String(enabled));
        } catch (e) {
          // 無痕視窗等存毋著，淨這擺有效
        }
        applySandhiColorSetting(enabled);
      });
    }

    window.setHakfaDisplayScript = setHakfaDisplayScript;
    window.applyHakfaDisplayScript = applyHakfaDisplayScript;
    window.getHakfaDisplayScript = getHakfaDisplayScript;
    window.updateScriptModeUI = updateScriptModeUI;

    // 舊版存 'hagpin'，現在統一叫 'hpp'；讀到舊值就地升級
    const currentScript = getHakfaDisplayScript();
    if (localStorage.getItem('hakfaDisplayScript') === 'hagpin') {
      localStorage.setItem('hakfaDisplayScript', 'hpp');
    }
    updateScriptModeUI(currentScript);

    const displayScriptSelect = document.getElementById('displayScriptSelect');
    if (displayScriptSelect) {
      displayScriptSelect.value = currentScript;
      displayScriptSelect.addEventListener('change', (event) => {
        setHakfaDisplayScript(event.target.value);
      });
    }

    const scriptModeToggleBtn = document.getElementById('scriptModeToggleBtn');
    if (scriptModeToggleBtn) {
      scriptModeToggleBtn.addEventListener('click', () => {
        const converter = typeof pfsConverter !== 'undefined'
          ? pfsConverter
          : window.pfsConverter;
        if (!converter) return;
        setHakfaDisplayScript(converter.nextDisplayScript(getHakfaDisplayScript()));
      });
    }

    window.addEventListener('hakfaDisplayScriptChanged', (event) => {
      if (event.detail && event.detail.script) {
        updateScriptModeUI(event.detail.script);
      }
    });

    // --- CERT Advanced Repeat Setting Logic ---
    const certAdvancedRepeatSlider = document.getElementById('certAdvancedRepeatSlider');
    const certAdvancedRepeatValue = document.getElementById('certAdvancedRepeatValue');
    if (certAdvancedRepeatSlider && certAdvancedRepeatValue) {
      const savedCount = getCertAdvancedRepeatCount();
      certAdvancedRepeatSlider.value = savedCount;
      certAdvancedRepeatValue.textContent = savedCount;

      certAdvancedRepeatSlider.addEventListener('input', (event) => {
        const val = event.target.value;
        certAdvancedRepeatValue.textContent = val;
        localStorage.setItem('certAdvancedRepeatCount', val);
      });

      certAdvancedRepeatSlider.addEventListener('change', (event) => {
        trackEvent('change', 'CertAdvancedRepeatCount', event.target.value);
      });
    }

    // --- 腔級播放設定（速度摎擺數）---
    setupAudioProfilesUI();

    // --- Settings Modal Logic ---
    const settingsBtn = document.getElementById('settingsBtn');
    const settingsModal = document.getElementById('settingsModal');
    const settingsModalCloseBtn = document.getElementById('settingsCloseBtn');
    const userLocationInput = document.getElementById('userLocationInput');
    const userNameInput = document.getElementById('userNameInput');

    if (settingsBtn && settingsModal && settingsModalCloseBtn && userLocationInput && userNameInput) {
      settingsBtn.addEventListener('click', () => {
        // Load latest values
        userLocationInput.value = localStorage.getItem('hakkaUserLocation') || '';
        userNameInput.value = localStorage.getItem('hakkaUserName') || '';
        settingsModal.classList.add('is-visible');
        trackEvent('click', 'SettingsModal', 'opened');
      });

      const saveSettingsAndClose = () => {
        const newLocation = userLocationInput.value.trim();
        const newName = userNameInput.value.trim();
        
        localStorage.setItem('hakkaUserLocation', newLocation);
        localStorage.setItem('hakkaUserName', newName);

        if (typeof window.updateAppTitles === 'function') {
          window.updateAppTitles();
        }

        if (typeof window.triggerCloudSync === 'function') {
          window.triggerCloudSync();
        }

        settingsModal.classList.remove('is-visible');
      };

      settingsModalCloseBtn.addEventListener('click', saveSettingsAndClose);
      settingsModal.addEventListener('click', (event) => {
        if (event.target === settingsModal) saveSettingsAndClose();
      });
      
      // Load initial values for placeholders or immediate usage if needed
      userLocationInput.value = localStorage.getItem('hakkaUserLocation') || '';
      userNameInput.value = localStorage.getItem('hakkaUserName') || '';
    }
  }

  // --- What's New Modal Logic ---
  const whatsNewModal = document.getElementById('whatsNewModal');
  const whatsNewModalCloseBtn = document.getElementById(
    'whatsNewModalCloseBtn',
  );
  const whatsNewContent = document.getElementById('whats-new-content');
  let newWhatsNewVersion = null;

  // 新消息（whatsnew.md）个連結一律開新分頁，毋會跳離目前个頁面（hash 錨點連結除外）
  function forceLinksToNewTab(container) {
    if (!container) return;
    container.querySelectorAll('a').forEach((link) => {
      const href = link.getAttribute('href') || '';
      if (href && !href.startsWith('#')) {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
      }
    });
  }

  // Helper function to fetch and return markdown content, following DRY principle
  async function fetchWhatsNewContent() {
    const cacheBustUrl = `whatsnew.md?t=${new Date().getTime()}`;
    const response = await fetch(cacheBustUrl);
    if (!response.ok) {
      throw new Error('Failed to fetch whatsnew.md'); // Standardized error message
    }
    return await response.text();
  }

  // Checks if the modal should be shown on initial load
  async function checkWhatsNew() {
    const urlParams = new URLSearchParams(window.location.search);
    if (urlParams.get('whatsnew') === 'see') {
      showWhatsNewModal(true);
      return;
    }
    try {
      const markdownContent = await fetchWhatsNewContent();
      const versionMatch = markdownContent.match(
        /<!--\s*version:\s*(\d+)\s*-->/,
      );
      const serverVersion = versionMatch ? parseInt(versionMatch[1], 10) : 0;
      const localVersion = parseInt(
        localStorage.getItem('whatsNewVersion') || '0',
        10,
      );

      if (serverVersion > localVersion) {
        newWhatsNewVersion = serverVersion;
        whatsNewContent.innerHTML = marked.parse(markdownContent);
        renderDynamicMarkdownTags(whatsNewContent);
        forceLinksToNewTab(whatsNewContent);
        whatsNewModal.classList.add('is-visible');
      } else {
        if (localStorage.getItem('seenOnboarding20260705') !== 'true') {
          localStorage.setItem('seenOnboarding20260705', 'true');
          if (typeof window.startHakSpringOnboarding === 'function') {
            setTimeout(() => {
              window.startHakSpringOnboarding();
            }, 500);
          }
        }
      }
    } catch (error) {
      console.error('Error checking for whatsnew.md update:', error);
    }
  }

  // Forces the modal to show, e.g., when clicked from a link
  const showWhatsNewModal = async (force = false) => {
    if (!force) return;
    try {
      const markdownContent = await fetchWhatsNewContent();
      const versionMatch = markdownContent.match(
        /<!--\s*version:\s*(\d+)\s*-->/,
      );
      newWhatsNewVersion = versionMatch ? parseInt(versionMatch[1], 10) : null;
      whatsNewContent.innerHTML = marked.parse(markdownContent);
      renderDynamicMarkdownTags(whatsNewContent);
      forceLinksToNewTab(whatsNewContent);
      whatsNewModal.classList.add('is-visible');
    } catch (error) {
      console.error('Failed to load whatsnew.md:', error);
      whatsNewContent.innerHTML = '<p>最新消息載入失敗。</p>';
      whatsNewModal.classList.add('is-visible');
    }
  };

  const closeWhatsNewModal = () => {
    // Correctly handle version 0 by checking against null
    if (newWhatsNewVersion !== null) {
      localStorage.setItem('whatsNewVersion', newWhatsNewVersion);
    }
    whatsNewModal.classList.remove('is-visible');

    if (localStorage.getItem('seenOnboarding20260705') !== 'true') {
      localStorage.setItem('seenOnboarding20260705', 'true');
      if (typeof window.startHakSpringOnboarding === 'function') {
        setTimeout(() => {
          window.startHakSpringOnboarding();
        }, 300);
      }
    }
  };

  // Attach event listeners
  if (whatsNewModal && whatsNewModalCloseBtn && whatsNewContent) {
    whatsNewModalCloseBtn.addEventListener('click', closeWhatsNewModal);
    whatsNewModal.addEventListener('click', (event) => {
      if (event.target === whatsNewModal) closeWhatsNewModal();
    });
    const infoContent = document.getElementById('info-content');
    if (infoContent) {
      infoContent.addEventListener('click', (event) => {
        const target = event.target.closest('a');
        if (target && target.getAttribute('href') === '#show-whats-new') {
          event.preventDefault();
          infoModal.classList.remove('is-visible');
          showWhatsNewModal(true);
        }
      });
    }
    if (whatsNewContent) {
      whatsNewContent.addEventListener('click', (event) => {
        const target = event.target.closest('a');
        if (target && target.getAttribute('href') === '#show-info') {
          event.preventDefault();
          closeWhatsNewModal();
          infoModal.classList.add('is-visible');
        } else if (target && (target.getAttribute('href') === '#manual-sync' || target.id === 'manualSyncLink')) {
          event.preventDefault();
          closeWhatsNewModal();
          if (typeof window.showManualSyncModal === 'function') {
            window.showManualSyncModal();
          }
        }
      });
    }
  }

  // Run the check on startup
  checkWhatsNew();
  // --- End of What's New Modal Logic ---

  if (selectionPopup && selectionPopupBackdrop && selectionPopupCloseBtn) {
    const closePopup = () => {
      selectionPopup.style.display = 'none';
      selectionPopupBackdrop.style.display = 'none';
      activeSelectionPopup = false;
      const highlighted = document.querySelector('.highlighted-selection');
      if (highlighted) {
        highlighted.classList.remove('highlighted-selection');
      }
    };
    selectionPopupCloseBtn.addEventListener('click', closePopup);
    selectionPopupBackdrop.addEventListener('click', closePopup);
  }

  const openSearchPopup = () => {
    if (!searchPopup || !searchContainer || !searchInput) return;
    searchPopup.style.display = 'block';
    searchPopup.classList.add('active');
    searchContainer.classList.add('active');
    searchInput.setAttribute('aria-expanded', 'true');
  };

  const closeSearchPopup = () => {
    if (!searchPopup || !searchContainer || !searchInput) return;
    searchPopup.style.display = 'none';
    searchPopup.classList.remove('active');
    searchContainer.classList.remove('active');
    searchInput.setAttribute('aria-expanded', 'false');
  };

  if (searchInput) {
    searchInput.addEventListener('click', (event) => {
      event.stopPropagation();
      openSearchPopup();
    });

    document.addEventListener('click', (event) => {
      if (!searchContainer.contains(event.target)) {
        closeSearchPopup();
      }
    });

    const saveSearchSettings = (shouldSearch = false) => {
      const checkedDialect = document.querySelector(
        '#search-popup input[name="dialect"]:checked',
      );
      if (checkedDialect) {
        localStorage.setItem('lastSearchDialect', checkedDialect.value);
      }
      const checkedMode = document.querySelector(
        '#search-popup input[name="search-mode"]:checked',
      );
      if (checkedMode) {
        localStorage.setItem('lastSearchMode', checkedMode.value);
      }
      if (shouldSearch && searchInput.value.trim()) {
        performSearch();
      }
    };

    searchDialectRadios.forEach((radio) =>
      radio.addEventListener('change', () => saveSearchSettings(true)),
    );
    searchModeRadios.forEach((radio) =>
      radio.addEventListener('change', () => saveSearchSettings(true)),
    );

    const getNavigableItems = () => {
      return Array.from(
        searchPopup.querySelectorAll(
          'input[name="dialect"], input[name="search-mode"], #showcase-btn',
        ),
      ).filter((el) => !el.disabled && el.offsetParent !== null);
    };

    searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        closeSearchPopup();
        performSearch();
      } else if (event.key === 'ArrowDown') {
        event.preventDefault();
        openSearchPopup();
        const targetRadio =
          searchPopup.querySelector('input[name="dialect"]:checked') ||
          searchDialectRadios[0];
        if (targetRadio) {
          targetRadio.focus();
        }
      } else if (event.key === 'Escape') {
        if (searchPopup.style.display === 'block') {
          event.preventDefault();
          closeSearchPopup();
        }
      }
    });

    searchPopup.addEventListener('keydown', (event) => {
      // 數字鍵導覽：1～5 四海大平安、6 南四縣、9 尋客詞、0 尋 Chinese
      const numberShortcutMap = {
        '1': { name: 'dialect', value: '四縣' },
        '2': { name: 'dialect', value: '海陸' },
        '3': { name: 'dialect', value: '大埔' },
        '4': { name: 'dialect', value: '饒平' },
        '5': { name: 'dialect', value: '詔安' },
        '6': { name: 'dialect', value: '南四縣' },
        '9': { name: 'search-mode', value: '客話' },
        '0': { name: 'search-mode', value: '華語' },
      };

      if (
        !isMobileDevice() &&
        !event.ctrlKey &&
        !event.altKey &&
        !event.metaKey &&
        event.key in numberShortcutMap
      ) {
        event.preventDefault();
        const targetConfig = numberShortcutMap[event.key];
        const targetRadio = searchPopup.querySelector(
          `input[name="${targetConfig.name}"][value="${targetConfig.value}"]`,
        );
        if (targetRadio) {
          targetRadio.checked = true;
          targetRadio.focus();
          saveSearchSettings(false); // 保持面板開啟，更新設定
        }
        return;
      }

      const items = getNavigableItems();
      const currentIndex = items.indexOf(document.activeElement);

      if (event.key === 'ArrowDown') {
        event.preventDefault();
        const nextIndex = (currentIndex + 1) % items.length;
        const nextItem = items[nextIndex];
        if (nextItem) {
          nextItem.focus();
          if (nextItem.type === 'radio') {
            nextItem.checked = true;
            saveSearchSettings(false); // 保持面板開啟繼續導覽，不關閉、不提前觸發搜尋
          }
        }
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        let prevIndex = currentIndex - 1;
        if (prevIndex < 0) {
          prevIndex = items.length - 1; // 頂端循環至末尾，持續在面板內部導覽
        }
        const prevItem = items[prevIndex];
        if (prevItem) {
          prevItem.focus();
          if (prevItem.type === 'radio') {
            prevItem.checked = true;
            saveSearchSettings(false); // 保持面板開啟繼續導覽
          }
        }
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        const nextIndex = (currentIndex + 1) % items.length;
        const nextItem = items[nextIndex];
        if (nextItem) {
          nextItem.focus();
          if (nextItem.type === 'radio') {
            nextItem.checked = true;
            saveSearchSettings(false);
          }
        }
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        let prevIndex = currentIndex - 1;
        if (prevIndex < 0) {
          prevIndex = items.length - 1;
        }
        const prevItem = items[prevIndex];
        if (prevItem) {
          prevItem.focus();
          if (prevItem.type === 'radio') {
            prevItem.checked = true;
            saveSearchSettings(false);
          }
        }
      } else if (event.key === 'Escape') {
        event.preventDefault();
        closeSearchPopup();
        searchInput.focus();
      } else if (event.key === 'Enter') {
        if (
          document.activeElement &&
          document.activeElement.id === 'showcase-btn'
        ) {
          return;
        }
        if (document.activeElement && document.activeElement.type === 'radio') {
          event.preventDefault();
          document.activeElement.checked = true;
          saveSearchSettings(false);
          closeSearchPopup();
          searchInput.focus();
          if (searchInput.value.trim()) {
            performSearch();
          }
        }
      } else if (event.key === 'Tab') {
        if (event.shiftKey) {
          if (currentIndex <= 0) {
            event.preventDefault();
            items[items.length - 1]?.focus();
          }
        } else {
          if (currentIndex === items.length - 1) {
            event.preventDefault();
            items[0]?.focus();
          }
        }
      }
    });
  }

  if (backToTopButton) {
    window.onscroll = function () {
      if (
        document.body.scrollTop > 20 ||
        document.documentElement.scrollTop > 20
      ) {
        backToTopButton.style.display = 'block';
      } else {
        backToTopButton.style.display = 'none';
      }
    };
    backToTopButton.addEventListener('click', () => {
      if (
        g_currentDialectInfo &&
        g_currentCategory &&
        g_currentLevelData.length > 0 &&
        firstLoadedIndex > 0
      ) {
        // 如果是在類別瀏覽模式且不是從第一筆開始（lazy loading 中間開始），則重新載入該類別以回到頂端
        buildTableAndSetupPlayback(
          g_currentCategory,
          g_currentLevelData,
          g_currentDialectInfo,
        );
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  dialectLevelLinks.forEach(function (link) {
    link.addEventListener('click', function (e) {
      e.preventDefault();

      const targetSpan = this.closest('span[data-varname]');
      if (!targetSpan) {
        console.error('Could not find parent span with data-varname:', this);
        return;
      }
      const varName = targetSpan.dataset.varname;
      const dataObject = window[varName];

      if (dataObject) {
        document.querySelectorAll('span[data-varname]').forEach((span) => {
          span.classList.remove('active-dialect-level');
        });
        targetSpan.classList.add('active-dialect-level');

        // GCA：這段程式碼 document.querySelectorAll('.radioItem').forEach(...) 是多餘的。
        // 在下面呼叫的 generate(dataObject) 函式中，其開頭已經包含了移除所有 .radioItem 元素 active-category class 的邏輯。為了避免程式碼重複並提升可維護性，依 GCA 建議將這三行刪除。

        generate(dataObject);

        const catPanel = document.getElementById('cat-panel');
        if (catPanel) {
          catPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      } else {
        console.error(`找不到資料物件: ${varName}`);
      }
    });
  });

  updateProgressDropdown();
  progressDropdown.addEventListener('change', function () {
    const selectedValue = this.value;

    if (selectedValue && selectedValue !== '認證詞彙進度擇單' && selectedValue !== '進度擇單' && selectedValue !== '擇進前个進度') {
      const bookmarks =
        JSON.parse(localStorage.getItem('hakkaBookmarks')) || [];
      // [修正] 先從 bookmarks 陣列中找到完整的書籤物件
      const selectedBookmark = bookmarks.find(
        (bm) =>
          bm.tableName +
            '||' +
            bm.cat +
            '||' +
            (bm.filter || 'all') ===
          selectedValue,
      );

      if (selectedBookmark) {
        if (isSingleWordLooping) {
          stopSingleWordLoop();
        }

        // [修正] 從找到的物件中安全地取得所有資訊
        const targetTableName = selectedBookmark.tableName;
        let targetCategory = selectedBookmark.cat;
        let targetRowIdToGo = selectedBookmark.rowId; // <--- 這樣才能正確取得 rowId
        const targetFilter = selectedBookmark.filter || 'all';

        // 恢復過濾模式
        currentFamiliarityFilter = targetFilter;
        const filterSelect = document.getElementById('famFilterSelect');
        if (filterSelect) {
          filterSelect.value = targetFilter;
        }

        // 如果是已完成的級別，重新開始
        if (selectedBookmark.isLevelFinished) {
          const originalFinishedCat = targetCategory;
          const restartCat = selectedBookmark.restartCat || targetCategory;
          targetCategory = restartCat;
          targetRowIdToGo = '1';

          // 【使用者回饋修正】點選重新開始時，先移除原本的「已完成」書籤
          let bookmarks = JSON.parse(localStorage.getItem('hakkaBookmarks')) || [];
          const oldIndex = bookmarks.findIndex(
            (bm) =>
              bm.tableName === targetTableName &&
              bm.cat === originalFinishedCat &&
              (bm.filter || 'all') === targetFilter &&
              bm.isLevelFinished,
          );
          if (oldIndex > -1) {
            bookmarks.splice(oldIndex, 1);
            localStorage.setItem('hakkaBookmarks', JSON.stringify(bookmarks));
          }

          // 再儲存新的開始進度，這會自動觸發下拉選單更新
          saveBookmark(
            '001',
            '0.00',
            targetCategory,
            targetTableName,
            false, // isPlayingContext: false (此處刻意省略後兩個參數 isLevelFinished, restartCat)
          );
        }

        const dataVarName = mapTableNameToDataVar(targetTableName);

        if (dataVarName) {
          const dataObject = window[dataVarName];
          if (dataObject) {
            isNavigatingViaCode = true; // <--- 在呼叫 generate() 之前，設定旗標

            generate(dataObject, targetCategory, targetRowIdToGo);

            // <--- 在操作的最後，用 setTimeout 來重設旗標
            setTimeout(() => {
              isNavigatingViaCode = false;
            }, 0);
          } else {
            console.error(
              '無法找到對應的資料變數:',
              dataVarName || targetTableName,
            );
            // 多半係本機資料快取（IndexedDB）過時抑毋齊，問一下就自動清快取重載，免使用者手動加 ?force-refresh=true
            // 用 sessionStorage 記一擺：已經清過快取還是找無，就毋再問，避免無限迴圈
            let alreadyRetried = false;
            try {
              alreadyRetried = sessionStorage.getItem('bookmarkRefreshTried') === '1';
            } catch (e) {}
            if (alreadyRetried) {
              alert('載入選定進度時發生錯誤：找不到對應的資料集。');
            } else if (
              confirm(
                '載入選定進度時，本機資料集過時抑毋齊。\n愛現在清掉快取、重新下載資料無？',
              )
            ) {
              try {
                sessionStorage.setItem('bookmarkRefreshTried', '1');
              } catch (e) {}
              const refreshUrl = new URL(window.location.href);
              refreshUrl.searchParams.set('force-refresh', 'true');
              window.location.href = refreshUrl.toString();
            }
          }
        }
      } else {
        console.error('找不到對應 value 的書籤:', selectedValue);
        alert('載入選定進度時發生錯誤：選項與儲存資料不符。');
      }
    }
    // 選取後恢復顯示「認證詞彙進度擇單」
    this.selectedIndex = 0;
  });

  window.addEventListener('scroll', debouncedUpdateLastCenteredRow);
  // Set up a ResizeObserver to handle font size changes and other layout shifts
  if (window.ResizeObserver) {
    const resizeObserver = new ResizeObserver(() => repositionViewport());
    resizeObserver.observe(document.body, { box: 'border-box' });
  }
  // Always listen to the resize event as a fallback and for window resizes
  window.addEventListener('resize', () => repositionViewport());

  // Initial call to set things right
  repositionViewport({ fromRender: true });

  contentContainer.addEventListener('click', function (event) {
    const button = event.target.closest('.crossDialectBtn');
    if (button) {
      const rowIndex = parseInt(button.dataset.rowIndex, 10);
      if (!isNaN(rowIndex) && g_currentSearchResults[rowIndex]) {
        toggleSearchAccordion(button, g_currentSearchResults[rowIndex]);
      }
      return;
    }

    const btn = event.target.closest('.fam-btn');
    if (btn) {
      const itemKey = btn.dataset.itemKey;

      if (btn.classList.contains('fav-btn')) {
        const favId = btn.dataset.favId;
        if (typeof DailyWord !== 'undefined' && DailyWord.toggleFav) {
          const nowFaved = DailyWord.toggleFav(favId);
          btn.classList.toggle('faved', !!nowFaved);
        }
      } else if (btn.classList.contains('easy-btn')) {
        if (typeof toggleFamiliarity === 'function') {
          toggleFamiliarity(itemKey, 1);
          const famGroup = btn.closest('.fam-btn-group');
          if (famGroup && typeof updateFamBtnGroup === 'function') {
            updateFamBtnGroup(famGroup, itemKey);
          }
        }
      } else if (btn.classList.contains('hard-btn')) {
        if (typeof toggleFamiliarity === 'function') {
          toggleFamiliarity(itemKey, -1);
          const famGroup = btn.closest('.fam-btn-group');
          if (famGroup && typeof updateFamBtnGroup === 'function') {
            updateFamBtnGroup(famGroup, itemKey);
          }
        }
      }

      const tr = btn.closest('tr');
      if (tr) {
        checkAndFilterOutRow(tr);
      }
    }
  });

  window.addEventListener('hakkaFavChanged', function () {
    if (typeof DailyWord === 'undefined' || !DailyWord.isFav) return;
    document.querySelectorAll('.fav-btn').forEach((btn) => {
      if (!btn.dataset.favId) return;
      const isFaved = DailyWord.isFav(btn.dataset.favId);
      btn.classList.toggle('faved', isFaved);
    });
    if (currentFamiliarityFilter === 'fav-only') {
      document.querySelectorAll('#category-table tbody tr').forEach((tr) => {
        checkAndFilterOutRow(tr);
      });
    }
  });

  displayGitCommitInfo();
}

function startSingleWordLoop(...args) {
  if (typeof window.startSingleWordLoop === 'function') {
    return window.startSingleWordLoop(...args);
  }
}

function stopSingleWordLoop(...args) {
  if (typeof window.stopSingleWordLoop === 'function') {
    return window.stopSingleWordLoop(...args);
  }
}

function scrollToPlayingRow(...args) {
  if (typeof window.scrollToPlayingRow === 'function') {
    return window.scrollToPlayingRow(...args);
  }
}

function updateReturnButtonVisibility(...args) {
  if (typeof window.updateReturnButtonVisibility === 'function') {
    return window.updateReturnButtonVisibility(...args);
  }
}

function updateLoopCategoryButtonVisibility(...args) {
  if (typeof window.updateLoopCategoryButtonVisibility === 'function') {
    return window.updateLoopCategoryButtonVisibility(...args);
  }
}

window.CROSS_DIALECT_CACHE = window.CROSS_DIALECT_CACHE || new WeakMap();

function findCrossDialectRows(line, dialectInfo, isGip) {
  if (window.CROSS_DIALECT_CACHE.has(line)) {
    return window.CROSS_DIALECT_CACHE.get(line);
  }

  const accents = ['四', '南', '海', '大', '平', '安'];
  const results = [];

  if (!isGip) {
    // === CERT: 現有邏輯不變，靠編號 join ===
    accents.forEach((accentKey) => {
      if (accentKey === dialectInfo.腔) return;
      const dataVarName = accentKey + dialectInfo.級;
      const dataObject = window[dataVarName];
      if (dataObject && Array.isArray(dataObject.content)) {
        const foundItem = dataObject.content.find((item) => item.編號 === line.編號);
        if (foundItem) {
          const itemDialectInfo = getDialectInfo(accentKey, dialectInfo.級);
          results.push({ foundItem, itemDialectInfo, accentKey, dataVarName });
        }
      }
    });
  } else {
    // === GIP: 三層階梯 Join ===
    const myWord = line.客家語;
    const myDialect = dialectInfo.腔;

    // 嘗試用 crossDialectMap 查表
    const group = crossDialectMap
      ? (crossDialectMap.wordIndex[myWord]
        ? crossDialectMap.groups[crossDialectMap.wordIndex[myWord]]
        : null)
      : null;

    accents.forEach((accentKey) => {
      if (accentKey === myDialect) return;

      const dataVarName = '教典' + accentKey;
      const dataObject = window[dataVarName];
      if (!dataObject || !Array.isArray(dataObject.content)) return;

      let foundItems = [];
      let joinType = null;

      if (group && group.members[accentKey]) {
        // === 查表命中：直接從群組取 ===
        joinType = group.joinType;
        const memberList = group.members[accentKey];
        memberList.forEach(({ idx, word }) => {
          // idx 是 0-based CSV 行號，對應 content 陣列的 index
          const item = dataObject.content[idx];
          if (item && item.客家語 === word) {
            foundItems.push(item);
          } else {
            // idx 可能因資料更新而位移，fallback 用詞目搜尋
            const fallback = dataObject.content.find(i => i.客家語 === word);
            if (fallback) foundItems.push(fallback);
          }
        });
      } else {
        // === 查表未命中（crossDialectMap 未載入或該詞不在表中）：fallback 到現有 Layer 1 邏輯 ===
        const found = dataObject.content.find((item) => item.客家語 === myWord);
        if (found) {
          foundItems = [found];
          joinType = 'word';
        }
      }

      // 去重（同一 accentKey 不要重複推入相同的 item）
      const seen = new Set();
      foundItems.forEach((foundItem) => {
        const itemKey = foundItem.編號 || foundItem.客家語;
        if (seen.has(itemKey)) return;
        seen.add(itemKey);

        const accentObj = ACCENT_INFO[accentKey] || { 腔名: '' };
        const itemDialectInfo = {
          腔: accentKey,
          腔名: accentObj.腔名,
          級: '',
          fullLvlName: accentObj.腔名 + '教典'
        };
        results.push({
          foundItem,
          itemDialectInfo,
          accentKey,
          dataVarName,
          // 新增：標示此結果是哪一層 join 來的，以及是否為方言差
          joinType: joinType,
          isDiffWord: foundItem.客家語 !== myWord
        });
      });
    });
  }

  if (crossDialectMap || !isGip) {
    window.CROSS_DIALECT_CACHE.set(line, results);
  }
  return results;
}

/**
 * 教典有些條目原始資料釋義摎例句都係空个（例如教典四縣「腍腍」），但別腔同詞目有。
 * 這時借用別腔个資料：釋義（華語，毋分腔）優先借姊妹腔（四縣⇄南四縣），無正借別腔；
 * 例句（連翻譯）淨借姊妹腔（語感相近），別腔个例句毋借。
 * @param {object} line - 教典條目
 * @param {string} dialect - 該條目个腔別（'四'、'南'…）
 * @param {Array} crossResults - findCrossDialectRows() 个結果
 * @returns {null|{meaning:string, sentence:string, translation:string, note:string}} 無需借用或借無著就回 null
 */
function borrowMissingGipFields(line, dialect, crossResults) {
  if (!line) return null;
  if (String(line['華語詞義'] || '').trim() || String(line['例句'] || '').trim()) return null;
  const siblingKey = dialect === '四' ? '南' : dialect === '南' ? '四' : '';
  const ordered = (crossResults || [])
    .slice()
    .sort((a, b) => (b.accentKey === siblingKey) - (a.accentKey === siblingKey));
  const meaningSrc = ordered.find(
    (r) => r.foundItem && String(r.foundItem['華語詞義'] || '').trim(),
  );
  const sentenceSrc = ordered.find(
    (r) => r.accentKey === siblingKey && r.foundItem && String(r.foundItem['例句'] || '').trim(),
  );
  if (!meaningSrc && !sentenceSrc) return null;
  const nameOf = (r) => '教典' + ((r.itemDialectInfo && r.itemDialectInfo.腔名) || r.accentKey);
  let note;
  if (meaningSrc && sentenceSrc && meaningSrc.accentKey === sentenceSrc.accentKey) {
    note = `釋義、例句借自${nameOf(meaningSrc)}`;
  } else {
    const parts = [];
    if (meaningSrc) parts.push(`釋義借自${nameOf(meaningSrc)}`);
    if (sentenceSrc) parts.push(`例句借自${nameOf(sentenceSrc)}`);
    note = parts.join('，');
  }
  return {
    meaning: meaningSrc ? String(meaningSrc.foundItem['華語詞義']) : '',
    sentence: sentenceSrc ? String(sentenceSrc.foundItem['例句']) : '',
    translation: sentenceSrc ? String(sentenceSrc.foundItem['翻譯'] || '') : '',
    note: `（${note}）`,
  };
}
window.borrowMissingGipFields = borrowMissingGipFields;

function toggleAccordion(event, line, dialectInfo) {
  const clickedButton = event.currentTarget;
  const parentRow = clickedButton.closest('tr');
  const wasOpen = parentRow.classList.contains('accordion-parent');

  // Always close any currently open accordion first
  document.querySelectorAll('.accordion-parent').forEach((row) => {
    row.classList.remove('accordion-parent');
    const button = row.querySelector('.crossDialectBtn i');
    if (button) button.className = 'fas fa-plus-circle';
  });
  document.querySelectorAll('.accordion-row').forEach((row) => row.remove());

  // If the one we clicked was already open, we just want to close it, so we're done.
  if (wasOpen) {
    return;
  }

  // Pause autoplay if it's running
  const stopButton = document.getElementById('stopBtn');
  if (isPlaying && stopButton) {
    stopButton.click();
  }

  parentRow.classList.add('accordion-parent');
  clickedButton.querySelector('i').className = 'fas fa-minus-circle';

  let lastAppendedRow = parentRow;
  let createdRows = [];

  const isGip = line.sourceType === 'gip' || (!dialectInfo.級 && dialectInfo.fullLvlName && dialectInfo.fullLvlName.includes('教典'));
  const crossDialectResults = findCrossDialectRows(line, dialectInfo, isGip);

  crossDialectResults.forEach(({ foundItem, itemDialectInfo, isDiffWord }) => {
    const newRow = createComparisonRow(foundItem, itemDialectInfo, isGip, isDiffWord);
    newRow.classList.add('accordion-row');
    lastAppendedRow.after(newRow);
    lastAppendedRow = newRow;
    createdRows.push(newRow);
  });

  // Add class to the last created row for styling
  if (createdRows.length > 0) {
    createdRows[createdRows.length - 1].classList.add('accordion-row-last');
  }

  g_isAccordionScrolling = true;
  try {
    if (isFirefox()) {
      const table = parentRow.closest('table');
      if (table) {
        adjustAllRubyFontSizes(table);
      }
    }
    parentRow.scrollIntoView({ behavior: 'smooth', block: 'center' });
  } catch (e) {
    console.error('Error during accordion toggle:', e);
  } finally {
    setTimeout(() => {
      g_isAccordionScrolling = false;
    }, 500); // Wait for scroll animation to finish
  }
}

/**
 * 「看上下文」按鈕：跳轉去該詞所在个分類，並定位到該筆。
 * 搜尋結果列同跨腔對照（accordion）列共用。
 * @param {Object} line 詞條（需有 編號、分類）
 * @param {string} dataVarName window 上个資料變數名（如「四初」「教典海」）
 * @param {string} fullSourceName 顯示用全名（tooltip）
 * @returns {HTMLButtonElement|null} 資料毋齊就回傳 null
 */
function createContextJumpButton(line, dataVarName, fullSourceName) {
  if (!line || !line.編號 || !line.分類) return null;
  const dataObject = dataVarName ? window[dataVarName] : null;
  const primaryCat = line.分類.split('｜')[0].trim();
  const categoryName = primaryCat.replace(/^\d+/, '');
  const rowId = String(line.編號).includes('-') ? String(line.編號).split('-')[1] : String(line.編號);
  if (!dataObject || !categoryName || !rowId) return null;

  const contextBtn = document.createElement('button');
  contextBtn.type = 'button';
  contextBtn.className = 'cert-context-btn';
  contextBtn.textContent = '看上下文';
  contextBtn.title = `跳轉至 ${fullSourceName}「${categoryName}」第 ${line.編號} 筆`;
  contextBtn.addEventListener('click', (event) => {
    event.stopPropagation();
    if (typeof currentFamiliarityFilter !== 'undefined' && currentFamiliarityFilter !== 'all') {
      currentFamiliarityFilter = 'all';
      const filterSelect = document.getElementById('famFilterSelect');
      if (filterSelect) filterSelect.value = 'all';
    }
    document.querySelectorAll('span[data-varname]').forEach((span) => {
      span.classList.remove('active-dialect-level');
    });
    const activeDialectSpan = document.querySelector(
      `.dialect > span[data-varname="${dataVarName}"]`,
    );
    if (activeDialectSpan) {
      activeDialectSpan.classList.add('active-dialect-level');
    }
    window.generate(dataObject, categoryName, null, rowId);
  });
  return contextBtn;
}

function createComparisonRow(line, dialectInfo, isGip, isDiffWord = false) {
  const item = document.createElement('tr');
  item.className = dialectInfo.腔名; // Add dialect class for styling
  const isLoanwords = Boolean(dialectInfo && dialectInfo.級 === '外') || (line && line.sourceType === 'loanwords');
  if (isGip && line && line.編號) {
    item.dataset.gipId = String(line.編號).trim();
    item.dataset.sourceType = 'gip';
  } else if (!isGip && line && line.編號) {
    item.dataset.lineNo = String(line.編號).trim();
    item.dataset.sourceType = isLoanwords ? 'loanwords' : 'cert';
    if (isLoanwords) {
      item.dataset.level = '外來';
    } else if (dialectInfo && (dialectInfo.級名 || dialectInfo.級)) {
      item.dataset.level = dialectInfo.級名 || dialectInfo.級;
    }
  }

  // Audio setup using unified helpers
  let fullSourceName = '';
  if (isLoanwords) {
    fullSourceName = 'loanwords';
  } else if (isGip) {
    fullSourceName = 'gip' + dialectInfo.fullLvlName;
  } else {
    fullSourceName = 'cert' + dialectInfo.腔 + dialectInfo.級;
  }

  // ⚠️ constructWordAudioUrl() 回傳的是「未經 proxy」的原始網址（見該函式結尾註解），
  // 呼叫端必須自行套 applyAudioProxy()，否則 elearning.hakka.gov.tw 會被 CORS 擋掉。
  // （constructSentenceAudioUrl() 則是內部已套好，這裡再套一次會原樣返回、無副作用。）
  let wordAudioSrc = constructWordAudioUrl(line, fullSourceName);
  if (wordAudioSrc) wordAudioSrc = applyAudioProxy(wordAudioSrc);
  let sentenceAudioSrc = constructSentenceAudioUrl(line, fullSourceName);
  if (sentenceAudioSrc) sentenceAudioSrc = applyAudioProxy(sentenceAudioSrc);

  // 單詞循環淨有詞音檔正做得
  const hasWordAudio = Boolean(wordAudioSrc);
  let wordAudioElem = null;
  let sentenceAudioElem = null;

  // TD1: Dialect Name (replaces number/buttons)
  const td1 = document.createElement('td');
  td1.className = 'no';
  td1.dataset.label = '腔調';
  const sourceSpan = document.createElement('span');
  sourceSpan.className = `dialect ${dialectInfo.腔名}`;
  sourceSpan.textContent = dialectInfo.腔名;
  td1.appendChild(sourceSpan);

  // 【新增】跨腔展開行有音檔時，加單詞循環播放按鈕
  if (hasWordAudio) {
    const loopOneBtn = document.createElement('button');
    loopOneBtn.className = 'loop-one-btn';
    loopOneBtn.title = '循環播放此行';
    loopOneBtn.innerHTML = '<i class="fas fa-repeat"></i>';
    loopOneBtn.addEventListener('click', (event) => {
      event.stopPropagation();
      if (isSingleWordLooping && singleLoopingAudio.row === item) {
        stopSingleWordLoop();
      } else {
        startSingleWordLoop(
          wordAudioElem,
          sentenceAudioElem,
          item,
          loopOneBtn,
          line,
        );
      }
    });
    td1.appendChild(loopOneBtn);
  }

  // 「看上下文」：跨腔行个資料變數名由腔別＋級別組出（外來語為「腔別＋外」，如「海外」，同樣適用）
  const comparisonDataVarName = isGip ? '教典' + dialectInfo.腔 : dialectInfo.腔 + dialectInfo.級;
  const comparisonContextBtn = createContextJumpButton(line, comparisonDataVarName, dialectInfo.fullLvlName || fullSourceName);
  if (comparisonContextBtn) {
    td1.appendChild(document.createElement('br'));
    td1.appendChild(comparisonContextBtn);
  }

  item.appendChild(td1);

  // TD2: Vocabulary
  const td2 = document.createElement('td');
  td2.dataset.label = '詞彙';
  renderVocabWithVariants(td2, line, dialectInfo, isGip);
  td2.appendChild(document.createElement('br'));
  
  if (wordAudioSrc) {
    const audio1 = document.createElement('audio');
    audio1.className = 'media accordion-audio';
    audio1.controls = true;
    audio1.preload = 'none';
    audio1.src = wordAudioSrc;
    applyAudioDialectAttrs(audio1, getWordAudioDialectAttrs(line, dialectInfo.腔, isGip)); // 學習事件層：腔別標記
    td2.appendChild(audio1);
    wordAudioElem = audio1;
  }
  const meaningSpan = document.createElement('span');
  meaningSpan.innerHTML = line.華語詞義
    .replace(/"/g, '')
    .replace(/\n/g, '<br>');
  td2.appendChild(meaningSpan);
  if (line.備註 && line.備註.trim() !== '') {
    const notesP = document.createElement('p');
    notesP.className = 'notes';
    notesP.textContent = `（${line.備註}）`;
    td2.appendChild(notesP);
  }
  item.appendChild(td2);

  // TD3: Example Sentence
  const td3 = document.createElement('td');
  td3.dataset.label = '例句';
  if (line.例句 && line.例句.trim() !== '') {
    const sentenceSpan = document.createElement('span');
    sentenceSpan.className = 'sentence';
    const rawSentence = line.例句.replace(/"/g, '').replace(/\n/g, '<br>');
    sentenceSpan.innerHTML = typeof formatSentenceVariants === 'function'
      ? formatSentenceVariants(rawSentence, line.腔調 || dialectInfo.腔名 || dialectInfo.腔)
      : rawSentence;
    td3.appendChild(sentenceSpan);

    // Some GIP entries might not have a translation field. Use empty string if missing.
    const translationStr = line.翻譯 || '';
    if (translationStr) {
      td3.appendChild(document.createElement('br'));
      const translationText = document.createElement('span');
      translationText.className = 'sentence-translation';
      translationText.innerHTML = translationStr
        .replace(/"/g, '')
        .replace(/\n/g, '<br>');
      td3.appendChild(translationText);
    }

    if (sentenceAudioSrc) {
      const audio2 = document.createElement('audio');
      audio2.className = 'media accordion-audio';
      audio2.controls = true;
      audio2.preload = 'none';
      audio2.src = sentenceAudioSrc;
      td3.appendChild(audio2);
      sentenceAudioElem = audio2;
    }
  } else {
    td3.classList.add('empty-sentence-cell');
  }
  item.appendChild(td3);

  // 詞、句格个音檔按鈕（喇叭／蝸牛）；helper 在 initializeAppUI 內，透過 window 取用
  if (typeof window.applyCellAudioUi === 'function') {
    window.applyCellAudioUi(item, td2, td3, line, wordAudioElem, sentenceAudioElem, hasWordAudio,
      Boolean(line.例句 && line.例句.trim() !== ''));
  }

  return item;
}

// --- 【新增】雲端同步 UI 初始化 ---
function initializeCloudSync() {
  // 初始化 Supabase Client
  if (typeof initSupabase === 'function') {
    initSupabase();
  }

  // 初始化雲端同步模組
  if (typeof initCloudSync === 'function') {
    initCloudSync();
  }

  const cloudSyncBtn = document.getElementById('cloudSyncBtn');
  const cloudSyncLogoutBtn = document.getElementById('cloudSyncLogoutBtn');

  if (cloudSyncBtn) {
    cloudSyncBtn.addEventListener('click', () => {
      if (typeof cloudSyncState !== 'undefined' && cloudSyncState.isRestricted) {
        if (typeof showManualSyncModal === 'function') {
          showManualSyncModal();
        }
        return;
      }
      if (typeof cloudSyncState !== 'undefined' && cloudSyncState.isLoggedIn) {
        // 已登入，手動觸發同步
        if (typeof syncFromCloud === 'function') {
          syncFromCloud();
        }
      } else {
        // 未登入，進行登入
        if (typeof signInWithGoogle === 'function') {
          signInWithGoogle();
        }
      }
    });
  }

  if (cloudSyncLogoutBtn) {
    cloudSyncLogoutBtn.addEventListener('click', () => {
      if (confirm('確定愛登出雲端同步無？')) {
        if (typeof signOut === 'function') {
          signOut();
        }
      }
    });
  }
}

const GITHUB_COMMIT_API_URL =
  'https://api.github.com/repos/aiuanyu/HakSpring/commits?per_page=1';

async function displayGitCommitInfo() {
  const commitInfoSpan = document.getElementById('commit-info-modal');
  if (!commitInfoSpan) {
    console.error('Commit info span in modal not found.');
    return;
  }

  const displayFromCommit = (commit) => {
    const commitDate = new Date(commit.commit.committer.date);
    const commitUrl = commit.html_url;
    const commitSha = commit.sha.substring(0, 7);
    const formattedDate = `${commitDate.getFullYear()}${String(commitDate.getMonth() + 1).padStart(2, '0')}${String(commitDate.getDate()).padStart(2, '0')} ${commitDate.getHours()}:${String(commitDate.getMinutes()).padStart(2, '0')}`;
    commitInfoSpan.textContent = '網站更新：';
    const link = document.createElement('a');
    link.href = commitUrl;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = `${formattedDate} (${commitSha})`;
    commitInfoSpan.appendChild(link);
  };

  const CACHE_KEY = 'gitCommitInfo';
  const CACHE_EXPIRATION = 5 * 60 * 1000; // 5 minutes

  try {
    const cachedItem = sessionStorage.getItem(CACHE_KEY);
    if (cachedItem) {
      const { commit, timestamp } = JSON.parse(cachedItem);
      if (Date.now() - timestamp < CACHE_EXPIRATION) {
        console.log('Displaying commit info from cache.');
        displayFromCommit(commit);
        return;
      }
    }
  } catch (e) {
    console.error('Failed to read commit info from cache', e);
  }

  try {
    const response = await fetch(GITHUB_COMMIT_API_URL);
    if (!response.ok) {
      throw new Error(`GitHub API request failed: ${response.status}`);
    }
    const commits = await response.json();
    if (commits.length > 0) {
      const lastCommit = commits[0];
      displayFromCommit(lastCommit);
      try {
        sessionStorage.setItem(
          CACHE_KEY,
          JSON.stringify({ commit: lastCommit, timestamp: Date.now() }),
        );
      } catch (e) {
        console.error('Failed to save commit info to sessionStorage', e);
      }
    }
  } catch (error) {
    console.error('Error fetching commit info:', error);
    commitInfoSpan.textContent = '無法取得更新資訊。';
  }
}

// Start the application
if (typeof window !== 'undefined' && (typeof module === 'undefined' || !module.exports)) {
  initializeApp();
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    classifyTone,
    getSandhiHtml,
    getSandhiPronunciation,
    borrowMissingGipFields,
    formatPhoneticForDisplay,
    normalizeRomanPunctuation,
    renderPhoneticNoteLabels,
    getCertAdvancedRepeatCount,
    shouldRepeatWord,
    getAudioProfile,
    saveAudioProfile,
    deleteAudioProfile,
    getDialectCode,
    getVariantDialectType,
    buildVariantsElement,
    buildVariantsCompactHTML,
    getVariantAudioTitle,
    renderVocabWithVariants,
    expandSlashReadings,
    collapseIdenticalSlashAlternatives,
    buildSplitLineRuby,
    expandNoteReadings,
    sandhiRubyToSup,
    createVariantBlock,
    getSubDialectFillKey,
    getSubDialectFill,
    getRomanizerModeInfo,
    resolveReadingForMode,
    splitRubyByBaseBreakpoints,
    alignRtBySyllableCounts,
    splitRubyMultiReading,
    joinRtSegs,
    expandReadingsForDisplay,
    adjustRubyFontSize,
    adjustAllRubyFontSizes,
    convertPinyinQueryToNumeric,
    isRomanizedHakka,
    normalizePhonetics
  };
}
