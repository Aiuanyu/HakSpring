// js/game/game-lab.js
// 復習遊戲題型測試頁个控制列摎無限出題（淨由 game-lab.html 載入，正式站毋會載入）。
//
// 出題流程（模擬「一直到期、一直復習」）：
//   隨機抽一批新詞 → 認識新詞（|m）→ 這批詞个詞音題（|p）＋所有音節卡，
//   一輪一輪出到逐張音節卡个聲母／韻腹／韻尾／聲調都答對過、組音節題（混合題位）也答對 → 正抽下一批新詞。
//   「打拼音題」勾起來，這批詞也會考一擺打拼音（|k）；「例句標詞題」勾起來，有合用例句个詞也會考一擺（|r）；
//   「字卡排序題」勾起來，有斷好例句个詞，譯句／聽句／排序做得出个題幹各考一擺（|o）；「直接組音節」勾起來，音節卡毋使先過四類，直接出組音節題。
// 音節題直接用正式个 selectSyllableQuestionsForSession 出，作答、記錄也係正式流程，淨「到期日」改做永遠今天。
(function () {
  'use strict';

  if (!document.getElementById('gameModal')) return;

  const DIALECTS = [['四', '四縣'], ['南', '南四縣'], ['海', '海陸'], ['大', '大埔'], ['平', '饒平'], ['安', '詔安']];
  const LEVELS = [['基', '基礎'], ['初', '初級'], ['中', '中級'], ['中高', '中高'], ['高', '高級'], ['教典', '教典']];
  const CAT_NAMES = { i: '聲母', n: '韻腹', c: '韻尾', t: '聲調', x: '混合' };
  const TYPE_NAMES = { m: '新詞', p: '詞音題', k: '打拼音題', s: '音節題', a: '配對題', r: '例句標詞題', o: '字卡排序題' };
  const ORDER_MODE_NAMES = { t: '譯句', l: '聽句', n: '排序' };
  const PAIR_FACE_NAMES = { m: '詞↔華語', p: '詞↔拼音', l: '聲音↔詞', lp: '聲音↔拼音' };
  const NOTE_KEY = 'gameLabNotes';   // sessionStorage：記下个問題題
  const STATE_KEY = 'gameLabState';  // sessionStorage：上擺个腔級摎選項
  const FAR_DUE = 9999999;

  const readSession = (key, fallback) => {
    try { return JSON.parse(sessionStorage.getItem(key)) ?? fallback; } catch (e) { return fallback; }
  };
  const writeSession = (key, value) => {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 存毋著無要緊 */ }
  };

  const saved = readSession(STATE_KEY, {});
  const ui = {
    dialect: saved.dialect || '四',
    level: saved.level || '基',
    types: { m: true, p: true, k: true, s: true, a: true, r: true, o: true, ...(saved.types || {}) },
    forceCompose: !!saved.forceCompose,
    batch: saved.batch || 3
  };
  let notes = readSession(NOTE_KEY, []);

  // 這個腔級个出題狀態
  let lab = null;
  let runId = 0;
  let lastPick = null; // 最近一題揀著个選項

  const todayEpoch = () => Math.floor(Date.now() / 86400000);
  const varNameOf = () => (ui.dialect === '南' || ui.level === '教典') ? `教典${ui.dialect}` : `${ui.dialect}${ui.level}`;
  const shuffled = (arr) => getRandomItems(arr, arr.length);

  // ── 控制列 ────────────────────────────────────────────
  const style = document.createElement('style');
  style.textContent = `
    #gameLabBar { position: fixed; inset: 0 0 auto 0; z-index: 10000; box-sizing: border-box; padding: 8px 12px;
      background: #f4f6f1; color: #1f2a1f; border-bottom: 2px solid #4f6b3f; font-size: 14px; line-height: 1.4;
      display: flex; flex-direction: column; gap: 6px; max-height: 55vh; overflow-y: auto; }
    #gameLabBar .lab-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
    #gameLabBar button, #gameLabBar input[type=search], #gameLabBar select { font: inherit; color: inherit; background: #fff;
      border: 1px solid #7d8f70; border-radius: 6px; padding: 4px 10px; min-height: 32px; margin: 0; box-sizing: border-box; }
    #gameLabBar button { cursor: pointer; }
    #gameLabBar button:hover:not(:disabled) { border-color: #2f4a22; }
    #gameLabBar button:focus-visible, #gameLabBar input:focus-visible, #gameLabBar select:focus-visible { outline: 3px solid #2563eb; outline-offset: 1px; }
    #gameLabBar button:disabled { opacity: .45; cursor: not-allowed; }
    #gameLabBar button[aria-pressed=true] { background: #3f5a30; border-color: #3f5a30; color: #fff; }
    #gameLabBar input[type=search] { width: 9em; }
    #gameLabBar .lab-sep { width: 1px; align-self: stretch; background: #a9b59f; }
    #gameLabBar .lab-info { font-size: 13px; }
    #gameLabBar .lab-detail { font-size: 13px; padding: 4px 8px; background: #e3eadc; border-radius: 6px; overflow-wrap: anywhere; }
    #gameModal { top: var(--lab-h, 0px) !important; height: calc(100% - var(--lab-h, 0px)) !important; padding: 10px !important; }
    #gameModal .modal-dialog { height: 100% !important; max-height: 760px !important; }
    #garden-drop-hint, #gameModal .modal-header { display: none !important; }
    @media (max-width: 600px) {
      #gameModal .modal-dialog { width: 100% !important; }
      #gameLabBar { padding: 6px 8px; gap: 4px; }
      #gameLabBar .lab-row { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; }
      #gameLabBar .lab-row > *, #gameLabBar .lab-row > span > * { flex-shrink: 0; white-space: nowrap; }
      #gameLabBar button { padding: 3px 8px; }
      #gameLabBar .lab-info { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      #gameLabBar .lab-detail { max-height: 4.4em; overflow-y: auto; }
    }
    @media (prefers-color-scheme: dark) {
      #gameLabBar { background: #1d241b; color: #e6ede1; border-bottom-color: #8fae7c; }
      #gameLabBar button, #gameLabBar input[type=search], #gameLabBar select { background: #2b3427; border-color: #7d8f70; }
      #gameLabBar button:hover:not(:disabled) { border-color: #c6dab8; }
      #gameLabBar button[aria-pressed=true] { background: #b9d3a8; border-color: #b9d3a8; color: #16200f; }
      #gameLabBar .lab-sep { background: #55634c; }
      #gameLabBar .lab-detail { background: #2b3427; }
    }`;
  document.head.appendChild(style);

  const bar = document.createElement('section');
  bar.id = 'gameLabBar';
  bar.setAttribute('aria-label', '題型測試控制列');
  bar.innerHTML = `
    <div class="lab-row" data-row="dialect"></div>
    <div class="lab-row" data-row="level"></div>
    <div class="lab-row">
      <span data-row="types" style="display:contents"></span>
      <span class="lab-sep"></span>
      <span data-row="script" style="display:contents"></span>
      <span class="lab-sep"></span>
      <label>每批 <select data-el="batch"><option>1</option><option>3</option><option>5</option></select> 詞</label>
      <input type="search" data-el="word" placeholder="指定詞，按 Enter" aria-label="指定要考的詞" />
    </div>
    <div class="lab-row">
      <button type="button" data-act="skip" title="快速鍵：→">跳過這題（→）</button>
      <button type="button" data-act="fresh" title="快速鍵：N">換一批新詞（N）</button>
      <button type="button" data-act="note" title="快速鍵：B">這題有問題（B）</button>
      <button type="button" data-act="copy"></button>
      <button type="button" data-act="clear">清空</button>
    </div>
    <div class="lab-info" data-el="info" role="status">資料載入中…</div>
    <div class="lab-detail" data-el="detail" hidden></div>`;
  document.body.appendChild(bar);
  const el = (name) => bar.querySelector(`[data-el="${name}"]`);
  const row = (name) => bar.querySelector(`[data-row="${name}"]`);

  const syncHeight = () => document.documentElement.style.setProperty('--lab-h', `${bar.offsetHeight}px`);
  new ResizeObserver(syncHeight).observe(bar);

  function addToggle(parent, label, isOn, onClick) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b._isOn = isOn;
    b.addEventListener('click', () => { onClick(); refreshBar(); b.blur(); });
    parent.appendChild(b);
    return b;
  }

  const setInfo = (text) => { el('info').textContent = text; };

  for (const [code, name] of DIALECTS) {
    addToggle(row('dialect'), name, () => ui.dialect === code, () => { ui.dialect = code; start(); });
  }
  for (const [code, name] of LEVELS) {
    const b = addToggle(row('level'), name, () => (ui.dialect === '南' ? '教典' : ui.level) === code, () => { ui.level = code; start(); });
    b._isDisabled = () => ui.dialect === '南' && code !== '教典'; // 南四縣淨有教典
  }
  for (const code of ['m', 'p', 'k', 's', 'a', 'r', 'o']) {
    addToggle(row('types'), TYPE_NAMES[code], () => ui.types[code], () => {
      const next = { ...ui.types, [code]: !ui.types[code] };
      if (!next.p && !next.s && !next.m && !next.k && !next.a && !next.r && !next.o) return; // 至少留一種
      ui.types = next;
      start();
    });
  }
  addToggle(row('types'), '直接組音節', () => ui.forceCompose, () => { ui.forceCompose = !ui.forceCompose; start(); })
    ._isDisabled = () => !ui.types.s;
  for (const [code, name] of [['hpp', 'HPP'], ['pfs', 'PFS'], ['gip', 'GIP']]) {
    addToggle(row('script'), name, () => pfsConverter.normalizeDisplayScript(localStorage.getItem('hakfaDisplayScript')) === code, () => {
      localStorage.setItem('hakfaDisplayScript', code);
      // 還沒作答就原題重畫；作答過就下一題開始生效
      if (lab && currentSession[currentQuestionIndex] && !isAnswered()) renderQuestion();
    });
  }

  function refreshBar() {
    bar.querySelectorAll('button').forEach(b => {
      if (b._isOn) b.setAttribute('aria-pressed', String(!!b._isOn()));
      if (b._isDisabled) b.disabled = b._isDisabled();
    });
    el('batch').value = String(ui.batch);
    bar.querySelector('[data-act="copy"]').textContent = `複製問題清單（${notes.length}）`;
    bar.querySelector('[data-act="copy"]').disabled = notes.length === 0;
    bar.querySelector('[data-act="clear"]').disabled = notes.length === 0;
    writeSession(STATE_KEY, ui);
  }

  // ── 出題 ─────────────────────────────────────────────
  const syllableKeysOf = (word) => extractWordSyllables(word, getDialectCharForWord(word))
    .map(x => ({ key: `s${x.dialectChar}:${x.syllable}|s`, char: x.char }));

  async function start(pinnedWords) {
    const run = ++runId;
    stopGameAudio();
    lab = null;
    const varName = varNameOf();
    localStorage.removeItem('hakkaLearningProgress');
    gameActiveDataVarName = varName;
    gameActiveDialect = gameDialectNameOf(varName);
    setInfo('出題中…');
    const all = await getWordsForDialectAndLevel(gameActiveDialect, varName);
    if (run !== runId) return;
    if (!all.length) { setInfo(`${varName} 沒有資料`); return; }
    if (ui.types.o) await ensureSentenceCardsFor(all); // 字卡排序要斷好个例句
    if (run !== runId) return;
    lab = { run, varName, all, rest: shuffled(all), learned: [], pending: new Set(), pendingP: [], pendingK: [], pendingR: [], pendingO: [], batches: 0, answered: 0 };
    currentSession = [];
    currentQuestionIndex = 0;
    score = 0;
    document.getElementById('gameModal').style.display = 'flex';
    showGameView('play');
    await beginBatch(pinnedWords);
    if (run === runId) renderQuestion();
  }

  // 抽一批新詞
  async function beginBatch(pinnedWords) {
    const me = lab;
    if (me.rest.length === 0) { // 全級都抽過就重新洗牌再來
      me.rest = shuffled(me.all);
      me.learned = [];
      me.pending.clear();
      localStorage.removeItem('hakkaLearningProgress');
    }
    const words = pinnedWords || me.rest.slice(0, ui.batch);
    const chosen = new Set(words);
    me.rest = me.rest.filter(w => !chosen.has(w));
    me.batches++;
    me.batchWords = words;
    me.pairDone = false; // 一批出一關配對
    for (const w of words) {
      if (!me.learned.includes(w)) me.learned.push(w);
      if (ui.types.s) {
        for (const { key, char } of syllableKeysOf(w)) {
          const p = await getProgress(key);
          if (p && p.seenChars.includes(char)) continue;
          // 新音節，抑係學會个音節遇著新同音字：到期再考
          if (p) await putProgress(key, { ...p, due: todayEpoch() });
          me.pending.add(key);
        }
      }
    }
    me.pendingP = ui.types.p ? words.filter(w => isEligibleForType(w, 'p')) : [];
    me.pendingK = ui.types.k ? words.filter(w => isEligibleForType(w, 'k')) : [];
    me.pendingR = ui.types.r ? words.filter(w => isEligibleForType(w, 'r')) : [];
    me.pendingO = ui.types.o ? words.filter(w => isEligibleForType(w, 'o')) : [];
    if (ui.types.m) {
      pushQuestions(words.map(w => ({ targetWord: w, type: 'm', isNew: true, options: buildOptionsForType(w, 'm', me.all) })));
    }
  }

  function pushQuestions(list) {
    for (const q of list) currentSession.push(q);
  }

  // 題目出到尾時補下一輪；這批全部考完就抽下一批
  async function refill() {
    const me = lab;
    for (let guard = 0; guard < 200 && currentQuestionIndex >= currentSession.length; guard++) {
      const round = me.pendingP.map(w => ({ targetWord: w, type: 'p', isNew: false, options: buildOptionsForType(w, 'p', me.all) }));
      round.push(...me.pendingK.map(w => ({ targetWord: w, type: 'k', isNew: false, options: [] })));
      round.push(...(me.pendingR || []).map(w => ({ targetWord: w, type: 'r', isNew: false, options: buildOptionsForType(w, 'r', me.all), ...pickReadMark(w) })));
      for (const w of me.pendingO || []) {
        // 測試頁：這隻詞做得出个題幹逐種出一擺
        const modes = new Set(getSentenceOrderCandidates(w).flatMap(c => sentenceOrderModes(w, c)));
        for (const mode of ['t', 'l', 'n'].filter(m => modes.has(m))) round.push({ targetWord: w, type: 'o', isNew: false, options: [], ...pickSentenceOrder(w, { mode }) });
      }
      me.pendingP = [];
      me.pendingK = [];
      me.pendingR = [];
      me.pendingO = [];
      if (me.pending.size > 0) {
        // 淨交有關个詞分正式出題函式（載體字也包含前背學過个同音字）
        const related = me.learned.filter(w => syllableKeysOf(w).some(x => me.pending.has(x.key)));
        const qs = (await selectSyllableQuestionsForSession(related.map(word => ({ word })), me.all, todayEpoch(), 999, { forceCompose: ui.forceCompose }))
          .filter(q => me.pending.has(q.progressKey));
        const produced = new Set(qs.map(q => q.progressKey));
        for (const key of [...me.pending]) if (!produced.has(key)) me.pending.delete(key); // 產毋出題个音節
        round.push(...qs);
      }
      // 配對關：一批一關，用學過个詞（湊毋夠四對就等下一批）
      if (ui.types.a && !me.pairDone && me.learned.length >= PAIR_STAGE_MIN) {
        const stage = buildPairStage(shuffled(me.learned));
        if (stage) { me.pairDone = true; round.push(stage); }
      }
      if (me !== lab) return;
      if (round.length > 0) pushQuestions(shuffled(round));
      else await beginBatch();
      if (me !== lab) return;
    }
  }

  const isAnswered = () => {
    const q = currentSession[currentQuestionIndex];
    if (q && q.answered) return true;
    const btn = document.querySelector('.game-option-btn');
    return !!(btn && btn.disabled);
  };

  // ── 接上正式个遊戲流程 ───────────────────────────────
  function hookGame() {
    const origRender = window.renderQuestion;
    const origAnswer = window.handleAnswer;
    const origSave = window.saveProgressAndNext;
    const origSM2 = window.computeSM2;

    // 永遠到期
    window.computeSM2 = (prev, grade, today) => ({ ...origSM2(prev, grade, today), due: today });

    window.renderQuestion = function () {
      if (!lab) return;
      const me = lab;
      const draw = () => {
        if (me !== lab || !currentSession[currentQuestionIndex]) return;
        lastPick = null;
        el('detail').hidden = true;
        origRender();
        const words = me.batchWords.map(w => cleanClozeWord(w.客家語)).join('、');
        setInfo(`第 ${me.batches} 批：${words}｜這批還有 ${me.pending.size} 個音節未過｜已答 ${me.answered} 題`);
      };
      if (currentQuestionIndex < currentSession.length) draw();
      else refill().then(draw).catch(err => { console.error(err); setInfo('出題失敗：' + err.message); });
    };

    window.handleAnswer = function (selected, btn) {
      const q = currentSession[currentQuestionIndex];
      lastPick = selected;
      const result = origAnswer(selected, btn);
      if (!q.answered) return result; // 打拼音格式毋著：毋算作答
      if (lab) lab.answered++;
      showDetail(q);
      return result;
    };

    let saving = false;
    window.saveProgressAndNext = async function (grade) {
      if (saving) return;
      saving = true;
      try {
        const q = currentSession[currentQuestionIndex];
        if (q && q.type === 's' && q.syllableType === 'x' && q.answeredCorrectly && lab) {
          // 混合題答對＝這張卡復習完；先移出待考，存檔後把到期日推遠
          lab.pending.delete(q.progressKey);
          window.computeSM2 = (prev, g, today) => ({ ...origSM2(prev, g, today), due: FAR_DUE });
          try { await origSave(grade); } finally {
            window.computeSM2 = (prev, g, today) => ({ ...origSM2(prev, g, today), due: today });
          }
        } else {
          await origSave(grade);
        }
      } finally { saving = false; }
    };
  }

  // ── 題目細節摎問題清單 ────────────────────────────────
  function describe(q) {
    if (q.type === 'a') {
      const pairs = q.pairWords.map(w => `${w.客家語}（${w.客語標音_顯示 || w.標音}）${q.pairFace === 'm' ? '＝' + w.華語詞義 : ''}`);
      return `${TYPE_NAMES.a}｜${PAIR_FACE_NAMES[q.pairFace]}｜${pairs.join('、')}`;
    }
    const w = q.targetWord;
    const head = `${w.dataVarName} ${w.編號}｜${w.客家語}｜${w.客語標音_顯示 || w.標音}`;
    if (q.type === 'k') {
      return `${head}｜${TYPE_NAMES.k}｜打：${lastPick || ''}｜算著：${getAcceptedSpellings(w).join('、')}`;
    }
    if (q.type === 'r') {
      return `${head}｜${TYPE_NAMES.r}｜例句：${q.readSentence.slice(0, q.readStart)}【${q.readSentence.slice(q.readStart, q.readEnd)}】${q.readSentence.slice(q.readEnd)}｜正解：${w.華語詞義}｜選項：${q.options.join('、')}`;
    }
    if (q.type === 'o') {
      const placed = (q.orderPlaced || []).map(i => q.orderCards[i]).join('／');
      return `${head}｜${TYPE_NAMES.o}（${ORDER_MODE_NAMES[q.orderMode] || q.orderMode}）｜正解：${q.orderCards.join('／')}${q.orderTranslation ? `｜翻譯：${q.orderTranslation}` : ''}｜排：${placed}`;
    }
    if (q.type !== 's') {
      const correct = q.type === 'p' ? (w.客語標音_顯示 || w.標音) : w.華語詞義;
      return `${head}｜${TYPE_NAMES[q.type]}｜正解：${correct}｜選項：${q.options.join('、')}`;
    }
    if (q.compose) {
      const parts = (q.compose.cats || ['i', 'n', 'c', 't']).map(c => `${CAT_NAMES[c]} ${q.compose.parts[c].map(v => (c === 't' ? `${(q.compose.toneGlyphs || {})[v] || ''}${v}` : v) + (v === q.compose.correct[c] ? '✓' : '')).join('／')}`);
      return `${head}｜組音節題｜考「${q.targetChar}」${q.isLiterary ? '（文讀）' : ''}｜正解 ${q.targetSyllable}｜組：${lastPick || ''}｜${parts.join('｜')}`;
    }
    const opts = q.options.map(o => {
      const syl = q.optionSyllables[o];
      if (syl === q.targetSyllable) return `${o} ${syl}（正解）`;
      const cats = q.syllableType === 'c' ? ['c'] : diffSyllableCategories(q.targetSyllable, syl);
      const noWord = buildDialectSyllableIndex(q.dialectChar).syllableSet.has(syl) ? '' : '，無字';
      return `${o} ${syl}（${cats.map(c => CAT_NAMES[c]).join('＋')}${noWord}）`;
    });
    // 這個音節愛過幾題：適用个分類各一題＋混合題
    const steps = [...q.applicableCats, 'x'];
    const plan = `這個音節要過 ${steps.length} 題：${steps.map(c => CAT_NAMES[c] + ((q.typeReps[c] || 0) > 0 ? '✓' : '')).join('、')}`;
    return `${head}｜音節題・${CAT_NAMES[q.syllableType]}｜考「${q.targetChar}」${q.isLiterary ? '（文讀）' : ''}｜選項：${opts.join('、')}｜${plan}`;
  }

  function showDetail(q) {
    el('detail').textContent = describe(q);
    el('detail').hidden = false;
  }

  function noteCurrent() {
    const q = lab && currentSession[currentQuestionIndex];
    if (!q) return;
    const line = describe(q) + (lastPick ? `｜我選：${lastPick}` : '');
    if (notes[notes.length - 1] !== line) notes.push(line);
    writeSession(NOTE_KEY, notes);
    refreshBar();
    setInfo(`已記下（共 ${notes.length} 題），全部試完再複製給 Claude`);
  }

  async function copyNotes() {
    const text = notes.map((n, i) => `${i + 1}. ${n}`).join('\n');
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text;
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (!ok) { setInfo('複製失敗，請開 Console 看清單'); console.log(text); return; }
    }
    setInfo(`已複製 ${notes.length} 題`);
  }

  // 跳過＝當做答對，直接去下一題
  function skip() {
    const q = lab && currentSession[currentQuestionIndex];
    if (!q) return;
    if (!isAnswered()) q.answeredCorrectly = true;
    saveProgressAndNext(q.answeredCorrectly === false ? 'again' : 'good');
  }

  const actions = {
    skip,
    fresh: async () => {
      if (!lab) return;
      const me = lab;
      stopGameAudio();
      me.pending.clear();
      me.pendingP = [];
      me.pendingR = [];
      me.pendingO = [];
      currentSession.length = 0;
      currentQuestionIndex = 0;
      renderQuestion();
    },
    note: noteCurrent,
    copy: copyNotes,
    clear: () => { notes = []; writeSession(NOTE_KEY, notes); refreshBar(); }
  };
  bar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (btn) { actions[btn.dataset.act](); btn.blur(); }
  });
  el('batch').addEventListener('change', (e) => { ui.batch = Number(e.target.value); refreshBar(); e.target.blur(); });
  el('word').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' || e.isComposing) return;
    const text = e.target.value.trim();
    if (!text || !lab) return;
    const clean = (w) => cleanClozeWord(w.客家語);
    const hit = lab.all.find(w => clean(w) === text) || lab.all.find(w => String(w.客家語).includes(text));
    if (!hit) { setInfo(`這個腔級找不到「${text}」`); return; }
    e.target.blur();
    start([hit]);
  });
  document.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const act = { ArrowRight: 'skip', n: 'fresh', b: 'note' }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (act) { e.preventDefault(); actions[act](); }
  });

  // ── 等資料載好正開始 ─────────────────────────────────
  const needed = DIALECTS.flatMap(([d]) => [...(d === '南' ? [] : ['基', '初', '中', '中高', '高'].map(l => d + l)), `教典${d}`]);
  (function waitReady() {
    const missing = needed.filter(v => !(window[v] && Array.isArray(window[v].content)));
    const loading = document.getElementById('loading-indicator');
    if (missing.length || (loading && loading.style.display !== 'none')) {
      setTimeout(waitReady, 200);
      return;
    }
    hookGame();
    refreshBar();
    start();
  })();
})();
