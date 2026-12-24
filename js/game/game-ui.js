// js/game/game-ui.js
// Handles UI logic for the SRS game PoC

let currentSession = [];
let currentQuestionIndex = 0;
let score = 0;
let gameActiveDialect = '';
let gameActiveDataVarName = '';

// 【新增】輔助函式：確保在跨腔級模式下能正確抓到單題的腔級，即使 dataVarName 遺失也能從 progressKey 救回
function getQuestionDataVarName(q) {
  if (q && q.targetWord) {
    if (q.targetWord.dataVarName) return q.targetWord.dataVarName;
    if (q.targetWord.progressKey) {
      const vn = varNameFromProgressKey(q.targetWord.progressKey);
      if (vn) return vn;
    }
  }
  return typeof gameActiveDataVarName !== 'undefined' ? gameActiveDataVarName : '';
}


let currentGameAudioElements = [];
let currentQuestionAudioPromise = Promise.resolve();

// 記住「上一次玩遊戲」用的腔調＋級別（dataVarName，如 '四基'）。
// 開遊戲 modal 仍照舊優先用網頁本身（或其他功能）目前設定的腔調/級別；
// 「搞上擺个腔級」按鈕按下去才會代入這裡記住的上次遊戲腔級。
const GAME_LAST_VAR_NAME_KEY = 'hakkaGameLastDataVarName';

function getLastPlayedGameVarName() {
  try {
    return localStorage.getItem(GAME_LAST_VAR_NAME_KEY) || null;
  } catch (e) {
    console.warn('Failed to read last played game level', e);
    return null;
  }
}

// 遊戲實際開打時才記錄，藉此代表「上一次玩」而非「選過但沒玩」
function saveLastPlayedGameVarName(dataVarName) {
  if (!dataVarName || dataVarName === 'ALL_OVERDUE') return;
  try {
    if (localStorage.getItem(GAME_LAST_VAR_NAME_KEY) === dataVarName) return;
    localStorage.setItem(GAME_LAST_VAR_NAME_KEY, dataVarName);
    if (typeof window.triggerCloudSync === 'function') {
      window.triggerCloudSync();
    }
  } catch (e) {
    console.warn('Failed to save last played game level', e);
  }
}

// 只在「有上次玩過的紀錄、且跟目前 ready block 顯示的腔級不同」時才秀出按鈕，
// 避免使用者按了卻沒變化、一頭霧水。
function refreshUseLastPlayedBtn() {
  const btn = document.getElementById('gameUseLastPlayedBtn');
  if (!btn) return;
  const lastVarName = getLastPlayedGameVarName();
  const hasDifferentLast = !!lastVarName && !!window[lastVarName] && lastVarName !== gameActiveDataVarName;
  btn.style.display = hasDifferentLast ? 'inline-block' : 'none';
  if (hasDifferentLast && typeof getFullLevelName === 'function') {
    btn.textContent = `繼續搞 ${getFullLevelName(lastVarName)}`;
  }
}

function initGameUI() {
  const startGameBtn = document.getElementById('startGameBtn');
  const headerStartGameBtn = document.getElementById('headerStartGameBtn');
  const floatingStartGameBtn = document.getElementById('floatingStartGameBtn');
  const gameModal = document.getElementById('gameModal');
  const gameCloseBtn = document.getElementById('gameCloseBtn');
  const gameStartSessionBtn = document.getElementById('gameStartSessionBtn');
  const gameRetryBtn = document.getElementById('gameRetryBtn');
  const gamePlayAudioBtn = document.getElementById('game-play-audio-btn');

  window.addEventListener('hakkaFavChanged', function () {
    const gameFavBtn = document.getElementById('game-fav-btn');
    if (gameFavBtn && gameFavBtn.dataset.favId && typeof DailyWord !== 'undefined' && DailyWord.isFav) {
      const isFaved = DailyWord.isFav(gameFavBtn.dataset.favId);
      gameFavBtn.classList.toggle('faved', isFaved);
    }
  });

  const handleStartGameClick = () => {
    if (typeof trackEvent === 'function') {
      trackEvent('open_modal', 'Game', 'floating_btn');
    }

    const readyBlock = document.getElementById('game-setup-ready-block');
    const selectBlock = document.getElementById('game-setup-select-block');

    if (currentActiveDialectLevelFullName) {
      gameActiveDialect = gameDialectNameOf(currentDataVarName);
      gameActiveDataVarName = currentDataVarName;
      document.getElementById('game-target-level').textContent = currentActiveDialectLevelFullName;
      if (readyBlock) readyBlock.style.display = 'block';
      if (selectBlock) selectBlock.style.display = 'none';
      const startSessionBtn = document.getElementById('gameStartSessionBtn');
      if (startSessionBtn) startSessionBtn.style.display = 'block';
      refreshUseLastPlayedBtn();
      showGameView('setup');
      gameModal.style.display = 'flex';
      return;
    }

    // Infer from progress
    let latestVarName = null;
    let maxDue = -1;
    try {
      const progressObj = JSON.parse(localStorage.getItem('hakkaLearningProgress') || '{}');
      for (const key in progressObj) {
        if (key.startsWith('s') || !key.endsWith('|m')) continue;
        const record = progressObj[key];
        const due = record[3] || 0;
        if (due > maxDue) {
          maxDue = due;
          const vn = varNameFromProgressKey(key);
          if (vn) latestVarName = vn;
        }
      }
    } catch (e) {
      console.warn('Failed to parse progress for inference', e);
    }

    if (latestVarName) {
      const varData = window[latestVarName];
      if (varData) {
        // Set game variables without triggering main UI changes
        gameActiveDataVarName = varData.name;
        // The getDialectInfo function is in main.js, but we can just set it from the first character
        gameActiveDialect = gameDialectNameOf(varData.name); // fallback 四縣

        document.getElementById('game-target-level').textContent = getFullLevelName(varData.name);
        if (readyBlock) readyBlock.style.display = 'block';
        if (selectBlock) selectBlock.style.display = 'none';
        const startSessionBtn = document.getElementById('gameStartSessionBtn');
        if (startSessionBtn) startSessionBtn.style.display = 'block';
        refreshUseLastPlayedBtn();
        showGameView('setup');
        gameModal.style.display = 'flex';
        return;
      }
    }

    if (readyBlock) readyBlock.style.display = 'none';
    if (selectBlock) selectBlock.style.display = 'block';
    const startSessionBtnFallback = document.getElementById('gameStartSessionBtn');
    if (startSessionBtnFallback) startSessionBtnFallback.style.display = 'none';
    showGameView('setup');
    gameModal.style.display = 'flex';
  };

  if (startGameBtn) startGameBtn.addEventListener('click', handleStartGameClick);
  if (headerStartGameBtn) headerStartGameBtn.addEventListener('click', handleStartGameClick);
  if (floatingStartGameBtn) floatingStartGameBtn.addEventListener('click', handleStartGameClick);

  const gameChangeLevelBtn = document.getElementById('gameChangeLevelBtn');
  if (gameChangeLevelBtn) {
    gameChangeLevelBtn.addEventListener('click', () => {
      document.getElementById('game-setup-ready-block').style.display = 'none';
      document.getElementById('gameStartSessionBtn').style.display = 'none';
      document.getElementById('game-setup-select-block').style.display = 'block';
    });
  }

  // 擇南四縣：級別淨伸「教典」（南四縣無認證詞），並且自動擇好；換轉別腔就全部恢復
  const gameSelectDialectEl = document.getElementById('gameSelectDialect');
  const gameSelectLevelEl = document.getElementById('gameSelectLevel');
  if (gameSelectDialectEl && gameSelectLevelEl) {
    // 有兜瀏覽器（Safari 等）个原生下拉選單毋管 option.hidden，所以直接拿掉、換腔時再放轉來
    const allLevelOptions = Array.from(gameSelectLevelEl.options);
    gameSelectDialectEl.addEventListener('change', () => {
      const onlyGip = gameSelectDialectEl.value === '南';
      const prev = gameSelectLevelEl.value;
      gameSelectLevelEl.innerHTML = '';
      allLevelOptions.forEach(opt => {
        if (!onlyGip || !opt.value || opt.value === '教典') gameSelectLevelEl.appendChild(opt);
      });
      gameSelectLevelEl.value = onlyGip ? '教典' : prev;
    });
  }

  const gameConfirmLevelBtn = document.getElementById('gameConfirmLevelBtn');
  if (gameConfirmLevelBtn) {
    gameConfirmLevelBtn.addEventListener('click', () => {
      const dialect = document.getElementById('gameSelectDialect').value;
      const level = document.getElementById('gameSelectLevel').value;
      if (dialect && level) {
        // 級別擇「教典」：腔級代號係 `教典四`、`教典南`…；南四縣淨有教典
        if (dialect === '南' && level !== '教典') {
          alert('南四縣淨有教典，請級別擇「教典」！');
          return;
        }
        const dataVarName = level === '教典' ? '教典' + dialect : dialect + level;
        const varData = window[dataVarName];
        if (varData) {
          gameActiveDataVarName = varData.name;
          gameActiveDialect = gameDialectNameOf(dataVarName);

          document.getElementById('game-target-level').textContent = getFullLevelName(varData.name);
          document.getElementById('game-setup-select-block').style.display = 'none';
          document.getElementById('game-setup-ready-block').style.display = 'block';
          document.getElementById('gameStartSessionBtn').style.display = 'block';
          refreshUseLastPlayedBtn();
        } else {
          alert('無此腔調/級別組合的資料！');
        }
      } else {
        alert('請擇腔調摎級別！');
      }
    });
  }

  const gameUseLastPlayedBtn = document.getElementById('gameUseLastPlayedBtn');
  if (gameUseLastPlayedBtn) {
    gameUseLastPlayedBtn.addEventListener('click', () => {
      const lastVarName = getLastPlayedGameVarName();
      if (!lastVarName) return;
      const varData = window[lastVarName];
      if (!varData) {
        alert('揣無上擺个腔調/級別資料！');
        return;
      }
      gameActiveDataVarName = varData.name;
      gameActiveDialect = gameDialectNameOf(lastVarName);
      document.getElementById('game-target-level').textContent = getFullLevelName(varData.name);
      refreshUseLastPlayedBtn();
      if (typeof trackEvent === 'function') {
        trackEvent('use_last_played_level', 'Game', gameActiveDataVarName);
      }
    });
  }

  if (gameCloseBtn) {
    gameCloseBtn.addEventListener('click', () => {
      gameModal.style.display = 'none';
      stopGameAudio(); // 關 modal 立刻中斷任何正在播（或排隊要播）的音效
      if (currentSession && currentSession.length && currentQuestionIndex < currentSession.length) {
        if (typeof trackEvent === 'function') {
          trackEvent('quit_session', 'Game', `${gameActiveDataVarName}_q${currentQuestionIndex + 1}`);
        }
      }
    });
  }

  if (gameStartSessionBtn) {
    gameStartSessionBtn.addEventListener('click', startSession);
  }

  if (gameRetryBtn) {
    gameRetryBtn.addEventListener('click', retryGame);
  }

  const gameSetupReturnBtn = document.getElementById('gameSetupReturnBtn');
  if (gameSetupReturnBtn) {
    gameSetupReturnBtn.addEventListener('click', () => {
      // 回選項畫面（沿用剛打完那局的腔調/級別），使用者不一定要換腔換級，
      // 想換的話畫面上本來就有「換其他腔／其他級」按鈕可以點，不必每次都先逼著重選。
      document.getElementById('game-setup-select-block').style.display = 'none';
      document.getElementById('game-setup-ready-block').style.display = 'block';
      document.getElementById('gameStartSessionBtn').style.display = 'block';
      // 跨腔級復習完回到 setup 時，不能讓 gameActiveDataVarName 停留在 ALL_OVERDUE，
      // 否則按「開始挑戰」會帶入 ALL_OVERDUE 而非真正的腔級。
      // 優先用頁面當前選定的腔級，其次用進度推斷的最近腔級。
      if (gameActiveDataVarName === 'ALL_OVERDUE') {
        if (currentDataVarName && window[currentDataVarName]) {
          gameActiveDataVarName = currentDataVarName;
          gameActiveDialect = gameDialectNameOf(currentDataVarName);
          document.getElementById('game-target-level').textContent = getFullLevelName(currentDataVarName);
        }
      }
      refreshUseLastPlayedBtn();
      showGameView('setup');
    });
  }
  
  if (gamePlayAudioBtn) {
    gamePlayAudioBtn.addEventListener('click', () => {
      const question = currentSession[currentQuestionIndex];
      if (question && question.type === 'c') {
        playCurrentSentenceAudio();
      } else {
        playCurrentQuestionAudio();
      }
    });
  }

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    const gameModal = document.getElementById('gameModal');
    if (!gameModal || gameModal.style.display === 'none') return;
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

    if (['1', '2', '3', '4'].includes(e.key)) {
      const index = parseInt(e.key) - 1;
      const options = document.querySelectorAll('.game-option-btn');
      if (options.length > index && !options[0].disabled) {
        e.preventDefault();
        options[index].click();
      }
    }

    if (['q', 'w', 'e', 'Q', 'W', 'E'].includes(e.key)) {
      const evalBtns = document.querySelectorAll('.game-eval-btn');
      if (evalBtns.length > 0) {
        const keyMap = { 'q': 0, 'w': 1, 'e': 2 };
        const index = keyMap[e.key.toLowerCase()];
        if (evalBtns[index]) {
          e.preventDefault();
          evalBtns[index].click();
        }
      }
    }

    if (e.key.toLowerCase() === 'a') {
      const nextBtn = document.querySelector('.game-next-btn');
      if (nextBtn) {
        e.preventDefault();
        nextBtn.click();
      }
    }
    
    if (e.key.toLowerCase() === 'r') {
      const sentenceBtn = document.querySelector('.game-sentence-btn');
      if (sentenceBtn && sentenceBtn.style.display !== 'none') {
        e.preventDefault();
        sentenceBtn.click();
      }
    }

    if (e.key === 'Enter') {
      const composeSubmit = document.querySelector('.game-compose-submit:not(:disabled)');
      if (composeSubmit) {
        e.preventDefault();
        composeSubmit.click();
        return;
      }
      const nextBtn = document.querySelector('.game-next-btn');
      if (nextBtn) {
        e.preventDefault();
        nextBtn.click();
      } else {
        const evalBtns = document.querySelectorAll('.game-eval-btn');
        if (evalBtns.length > 0) {
          e.preventDefault();
          evalBtns[1].click(); // Default to 'good' on enter
        }
      }
    }
  });
}

function getSelectedTypes() {
  const checkboxes = document.querySelectorAll('input[name="gameType"]:checked');
  const types = Array.from(checkboxes).map(cb => cb.value);
  return types.length > 0 ? types : ['m']; // fallback to 'm'
}

// 記住上一局是不是「清債純復習」模式，讓「再過搞一局」沿用同模式（否則會跳回一般 10 題混合）。
let lastSessionWasReviewOnly = false;
let lastReviewOnlyVarName = null;

// 「再過搞一局」派發：清債局→再開一次清債（同腔級）；一般局→照設定面板重開。
function retryGame() {
  if (lastSessionWasReviewOnly && lastReviewOnlyVarName) {
    startReviewDebtSession(lastReviewOnlyVarName);
  } else {
    startSession();
  }
}

async function startSession() {
  lastSessionWasReviewOnly = false;
  const loadingIndicator = document.getElementById('loading-indicator');
  const loadingText = document.getElementById('loading-text');
  const startBtn = document.getElementById('gameStartSessionBtn');
  const retryBtn = document.getElementById('gameRetryBtn');

  loadingText.textContent = '出題中，請小等一下……';
  loadingIndicator.style.display = 'flex';
  if (startBtn) startBtn.disabled = true;
  if (retryBtn) retryBtn.disabled = true;

  // 出題運算在慢速裝置（尤其手機）上是同步且吃重的，會卡住主執行緒數秒。
  // 若不先讓瀏覽器畫出上面這層遮罩就直接算題，使用者在等待期間亂點的觸控事件
  // 會被排進佇列，等運算結束、第一題畫面一出現就立刻誤觸到選項——導致第一題答錯。
  // 用雙重 requestAnimationFrame 確保遮罩「真的畫出來」了，才開始算題，
  // 讓期間的誤觸都被這層遮罩擋掉，而不是穿透到後面的答案按鈕。
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  try {
    const orderMode = document.querySelector('input[name="gameOrderMode"]:checked')?.value || 'random';
    const mixMode = document.querySelector('input[name="gameMixMode"]:checked')?.value || 'reviewFirst';
    const types = getSelectedTypes();

    currentSession = await generateGameSession(gameActiveDialect, gameActiveDataVarName, { orderMode, mixMode, types });
    currentQuestionIndex = 0;
    score = 0;

    saveLastPlayedGameVarName(gameActiveDataVarName);

    if (typeof trackEvent === 'function') {
      trackEvent('start_session', 'Game', `${gameActiveDataVarName}_${orderMode}_${mixMode}`);
    }

    loadingIndicator.style.display = 'none';
    showGameView('play');
    renderQuestion();
  } catch (err) {
    loadingIndicator.style.display = 'none';
    alert('產生題目失敗：' + err.message);
    console.error(err);
  } finally {
    if (startBtn) startBtn.disabled = false;
    if (retryBtn) retryBtn.disabled = false;
  }
}

async function startReviewDebtSession(dataVarName) {
  lastSessionWasReviewOnly = true;
  lastReviewOnlyVarName = dataVarName;
  const loadingIndicator = document.getElementById('loading-indicator');
  const loadingText = document.getElementById('loading-text');
  
  if (loadingIndicator && loadingText) {
    if (dataVarName === 'ALL_OVERDUE') {
      const today = Math.floor(Date.now() / 86400000);
      const snapshot = typeof computeSrsSnapshot === 'function' ? computeSrsSnapshot(today) : null;
      const todayDue = snapshot ? (snapshot.forecast[0] || 0) : 0;
      loadingText.textContent = todayDue > 0 ? '正在載入跨腔級復習詞彙...' : '正在載入跨腔級提早復習詞彙...';
    } else {
      loadingText.textContent = '正在載入復習詞彙...';
    }
    loadingIndicator.style.display = 'flex';
  }
  
  await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

  const previousDataVarName = gameActiveDataVarName;
  const previousDialect = gameActiveDialect;

  const dialect = dataVarName.substring(0, 1);
  try {
    gameActiveDataVarName = dataVarName;
    if (dataVarName === 'ALL_OVERDUE') {
      gameActiveDialect = '跨腔級';
    } else {
      gameActiveDialect = gameDialectNameOf(dataVarName);
    }

    currentSession = await generateGameSession(dialect, dataVarName, {
      orderMode: 'random',
      types: getSelectedTypes(),
      reviewOnly: true,
    });
    currentQuestionIndex = 0;
    score = 0;

    saveLastPlayedGameVarName(gameActiveDataVarName);

    if (typeof trackEvent === 'function') {
      trackEvent('start_session', 'Game', `${gameActiveDataVarName}_random_reviewOnly`);
    }

    loadingIndicator.style.display = 'none';
    showGameView('play');
    renderQuestion();
  } catch (err) {
    // 跨腔級/單腔復習出題失敗（無到期詞彙）時，恢復出題前原本的腔級狀態，避免 gameActiveDataVarName 殘留 ALL_OVERDUE
    gameActiveDataVarName = previousDataVarName;
    gameActiveDialect = previousDialect;
    loadingIndicator.style.display = 'none';
    showGameView('setup');
    alert(err.message);
    console.error(err);
  }
}

function showGameView(viewName) {
  if (viewName === 'setup') {
    // 進入 setup 畫面時，若 gameActiveDataVarName 卡佇 ALL_OVERDUE，必須歸位到正常的腔級
    if (gameActiveDataVarName === 'ALL_OVERDUE') {
      const fallbackVarName = (typeof currentDataVarName !== 'undefined' && currentDataVarName && window[currentDataVarName]) ? currentDataVarName : (typeof getLastPlayedGameVarName === 'function' ? getLastPlayedGameVarName() : null);
      if (fallbackVarName && window[fallbackVarName]) {
        gameActiveDataVarName = fallbackVarName;
        gameActiveDialect = gameDialectNameOf(fallbackVarName);
        const targetLevelElem = document.getElementById('game-target-level');
        if (targetLevelElem && typeof getFullLevelName === 'function') {
          targetLevelElem.textContent = getFullLevelName(fallbackVarName);
        }
      }
    }
  }

  document.getElementById('game-setup-view').style.display = viewName === 'setup' ? 'block' : 'none';
  document.getElementById('game-play-view').style.display = viewName === 'play' ? 'block' : 'none';
  document.getElementById('game-result-view').style.display = viewName === 'result' ? 'block' : 'none';

  if (viewName === 'setup' && typeof renderDueByLevel === 'function') {
    renderDueByLevel();
  }
}

function startChallengeSessionForLevel(varName) {
  const varData = window[varName];
  if (!varData) return;

  gameActiveDataVarName = varName;
  gameActiveDialect = gameDialectNameOf(varName);

  const targetLevelElem = document.getElementById('game-target-level');
  if (targetLevelElem && typeof getFullLevelName === 'function') {
    targetLevelElem.textContent = getFullLevelName(varName);
  }
  refreshUseLastPlayedBtn();

  const startBtn = document.getElementById('gameStartSessionBtn');
  if (startBtn) {
    startBtn.click();
  }
}

function renderDueByLevel() {
  const el = document.getElementById('due-by-level-panel');
  if (!el) return;
  if (typeof computeSrsSnapshot !== 'function') return;
  const today = Math.floor(Date.now() / 86400000);
  const { byLevel, forecast } = computeSrsSnapshot(today);
  const entries = Object.entries(byLevel)
    .filter(([, v]) => v.total > 0)
    .sort((a, b) => b[1].due - a[1].due);        // 欠最多的排最上
  if (entries.length === 0) { el.innerHTML = ''; return; }

  const todayDueTotal = forecast ? (forecast[0] || 0) : 0;
  const futureDueTotal = forecast ? forecast.slice(1, 8).reduce((a, b) => a + b, 0) : 0;

  let crossBtnText = '跨腔級全部做下復習';
  let crossBtnStyle = 'background:#3b82f6;';
  if (todayDueTotal === 0 && futureDueTotal > 0) {
    crossBtnText = '🌱 跨腔級提早復習';
    crossBtnStyle = 'background:#10b981;';
  }

  let html = `<div style="display:flex; justify-content:space-between; align-items:center; margin:4px 0 8px;">
      <h6 style="margin:0; font-size:0.9rem; font-weight:bold;">📅 各腔級今日待復習</h6>
      <button class="review-debt-btn" data-varname="ALL_OVERDUE"
              style="border:none; border-radius:8px; padding:4px 12px; cursor:pointer; ${crossBtnStyle} color:#fff; font-weight:bold; font-size:0.85rem;">
        ${crossBtnText}
      </button>
    </div>
    <div style="display:flex; flex-direction:column; gap:8px; text-align:left;">`;
  for (const [varName, v] of entries) {
    const label = (typeof getFullLevelName === 'function' ? getFullLevelName(varName) : varName);
    const duePct = v.total > 0 ? Math.min(100, v.due / v.total * 100) : 0;
    const overdueTag = v.overdue > 0
      ? `<span style="color:#dc3545; margin-left:4px;">（逾期 ${v.overdue}）</span>` : '';
      
    const playBtn = v.due === 0
      ? `<button class="play-level-btn" data-varname="${varName}"
            style="border:none; border-radius:6px; padding:2px 8px; margin-left:6px; cursor:pointer;
                   background:#3b82f6; color:#fff; font-weight:bold; font-size:0.75rem;"
            title="以 ${label} 開始挑戰">搞</button>`
      : '';

    const dueBtn = v.due > 0
      ? `<button class="review-debt-btn" data-varname="${varName}"
           style="border:none; border-radius:8px; padding:4px 12px; cursor:pointer;
                  background:#22c55e; color:#fff; font-weight:bold;">
           復習 ${v.due} 題 →</button>`
      : `<span style="color:var(--text-muted,#999); font-size:0.85rem;">已清空 ✓</span>`;

    html += `<div>
      <div style="display:flex; justify-content:space-between; align-items:center; font-size:0.85rem; margin-bottom:3px;">
        <span>${label} ${playBtn} <span style="color:var(--text-muted,#999); font-size:0.75rem; margin-left:4px;">/ 共 ${v.total}</span> ${overdueTag}</span>
        ${dueBtn}
      </div>
      <div style="height:12px; border-radius:6px; overflow:hidden; background:rgba(128,128,128,0.15);">
        <div style="width:${duePct}%; height:100%; background:#22c55e;"></div>
      </div>
    </div>`;
  }
  html += `</div>`;
  el.innerHTML = html;

  el.querySelectorAll('.review-debt-btn').forEach(btn => {
    btn.addEventListener('click', () => startReviewDebtSession(btn.dataset.varname));
  });

  el.querySelectorAll('.play-level-btn').forEach(btn => {
    btn.addEventListener('click', () => startChallengeSessionForLevel(btn.dataset.varname));
  });
}

function formatGamePinyinWithSandhi(pinyinStr, targetVarName) {
  if (!pinyinStr) return '';
  // 教典資料（dataVarName 以「教」起頭）開頭个「特」會補上【】，後尾才轉做 label
  const isGipVar = !!targetVarName && String(targetVarName).startsWith('教');
  const activeDialect = targetVarName || (typeof gameActiveDialect !== 'undefined' ? gameActiveDialect : '');
  let formatted = typeof formatPhoneticForDisplay === 'function' ? formatPhoneticForDisplay(pinyinStr, isGipVar, activeDialect) : pinyinStr;
  
  if (typeof getSandhiHtml === 'function') {
    // 先試資料變數前綴（單一腔字），再退回完整腔名；共用 main.js 的 getDialectCode
    const varName = targetVarName || gameActiveDataVarName;
    const prefix = varName ? varName.charAt(0) : '';
    const dialectCode =
      (typeof getDialectCode === 'function' &&
        (getDialectCode(prefix) || getDialectCode(gameActiveDialect))) ||
      null;

    if (dialectCode) {
      formatted = getSandhiHtml(formatted, dialectCode);
    }
  }
  // 讀音註記（【特】、【又讀】…）轉做小 label
  return typeof renderPhoneticNoteLabels === 'function' ? renderPhoneticNoteLabels(formatted) : formatted;
}

// 把標音 HTML 拆做一個一個音節：{ html, text, tone }；tone＝變調 ruby 个調值（無變調就空字串）
function splitPinyinUnits(html) {
  const box = document.createElement('div');
  box.innerHTML = html;
  const units = [];
  const walk = (node) => {
    if (node.nodeType === Node.TEXT_NODE) {
      for (const t of node.textContent.split(/[\s-]+/)) if (t) units.push({ text: t, tone: '' });
    } else if (node.nodeName === 'RUBY') {
      const rt = node.querySelector('rt');
      const tone = rt ? rt.textContent : '';
      if (rt) rt.remove();
      units.push({ text: node.textContent, tone });
    } else {
      node.childNodes.forEach(walk);
    }
  };
  box.childNodes.forEach(walk);
  return units;
}

function pinyinUnitHtml(inner, tone) {
  return tone ? `<ruby class="sandhi-t${tone}">${inner}<rt>${tone}</rt></ruby>` : inner;
}

/**
 * 音節題个選項：放轉原詞个位置去算變調，所以每個選項都照自家个聲調、後背（抑係頭前）个字標變調。
 * 干擾項也共樣算，毋會因為有標無標就看出答案。
 * @returns {{text: string, tone: string}} text＝照顯示模式（HPP／PFS／GIP）轉過个音節
 */
function syllableOptionUnit(question, opt) {
  const varName = getQuestionDataVarName(question);
  const word = question.wordSyllables || [];
  const at = question.targetCharIndex;
  if (word[at] === question.targetSyllable) {
    const inWord = word.map((syl, i) => i === at ? opt : numericSyllableToHpp(syl, question.dialectChar)).join(' ');
    const units = splitPinyinUnits(formatGamePinyinWithSandhi(inWord, varName));
    if (units.length === word.length) return units[at];
  }
  return splitPinyinUnits(formatGamePinyinWithSandhi(opt, varName))[0] || { text: opt, tone: '' };
}

// 答錯後，正解標出摎揀著个選項差在哪（照顯示模式，變調標示留等）
function pinyinDiffHtml(question, wrongOpt, correctOpt) {
  if (question.type === 's') {
    const wrong = syllableOptionUnit(question, wrongOpt);
    const correct = syllableOptionUnit(question, correctOpt);
    return pinyinUnitHtml(highlightDiff(wrong.text, correct.text), correct.tone);
  }
  const varName = getQuestionDataVarName(question);
  const wrong = splitPinyinUnits(formatGamePinyinWithSandhi(wrongOpt, varName));
  const correct = splitPinyinUnits(formatGamePinyinWithSandhi(correctOpt, varName));
  if (wrong.length !== correct.length) return formatGamePinyinWithSandhi(correctOpt, varName);
  return correct.map((c, i) => pinyinUnitHtml(highlightDiff(wrong[i].text, c.text), c.tone)).join(' ');
}

// 中斷並清掉所有進行中的遊戲音效（換題、關 modal、進下一題時都用）。
// 克漏字/聽力會連放兩遍，若不中斷，關掉 modal 後仍會繼續播。
function stopGameAudio() {
  currentGameAudioElements.forEach(audio => {
    audio.pause();
    audio.currentTime = 0;
  });
  currentGameAudioElements = [];
}

function renderQuestion() {
  // Stop any currently playing audio
  stopGameAudio();

  if (currentQuestionIndex >= currentSession.length) {
    endSession();
    return;
  }

  const question = currentSession[currentQuestionIndex];
  
  const orderMode = document.querySelector('input[name="gameOrderMode"]:checked')?.value || 'random';
  const targetVarName = getQuestionDataVarName(question);
  const prefix = targetVarName ? `${getFullLevelName(targetVarName)} · ` : '';
  if (orderMode === 'sequential') {
    document.getElementById('game-question-counter').textContent = `${prefix}題 ${questionCounterText(currentSession, currentQuestionIndex)}${question.type === 'a' ? '' : ` (編號：${question.targetWord.編號})`}`;
  } else {
    document.getElementById('game-question-counter').textContent = `${prefix}題 ${questionCounterText(currentSession, currentQuestionIndex)}`;
  }
  
  const newBadge = document.getElementById('game-new-badge');
  newBadge.style.display = question.isNew ? 'inline-block' : 'none';

  // 遊戲題目 ❤️ 收藏按鈕更新
  const gameFavBtn = document.getElementById('game-fav-btn');
  // 配對關有幾隻詞，無單一个詞好收藏
  if (gameFavBtn) gameFavBtn.style.display = question.type === 'a' ? 'none' : '';
  if (gameFavBtn && question.type !== 'a') {
    const targetWord = question.targetWord;
    const currentVar = targetWord.dataVarName || getQuestionDataVarName(question);
    const wordId = targetWord['編號'] || targetWord['序號'] || '';
    const wordHakka = targetWord['客家語'] || '';
    const s = (targetWord.source === 'gip' || (currentVar && currentVar.startsWith('教典'))) ? 'g' : 'c';
    // 教典收藏 id：g＋腔字＋流水號（省「教典」摎 gip-），摎日日一詞共樣，例 g四10927:淚淒淒
    const favId = s === 'g'
      ? `g${String(currentVar).replace(/^教典/, '')}${String(wordId).replace(/^gip-/, '')}:${wordHakka}`
      : `${s}${currentVar}${wordId}:${wordHakka}`;

    const isFaved = typeof DailyWord !== 'undefined' && DailyWord.isFav && DailyWord.isFav(favId);
    gameFavBtn.innerHTML = '❤️';
    gameFavBtn.dataset.favId = favId;
    gameFavBtn.classList.toggle('faved', !!isFaved);

    gameFavBtn.onclick = (e) => {
      e.stopPropagation();
      if (typeof DailyWord !== 'undefined' && DailyWord.toggleFav) {
        const nowFaved = DailyWord.toggleFav(favId);
        gameFavBtn.classList.toggle('faved', !!nowFaved);
      }
    };
  }

  // Apply pastel background color to modal dialog
  const gameModalDialog = document.querySelector('#gameModal .modal-dialog');
  if (gameModalDialog) {
    gameModalDialog.classList.remove('game-type-m', 'game-type-p', 'game-type-d', 'game-type-c', 'game-type-l', 'game-type-s', 'game-type-k', 'game-type-a', 'game-type-r', 'game-type-o');
    gameModalDialog.classList.add(`game-type-${question.type}`);
  }

  // Pinyin Mode specific UI
  const pinyinElem = document.getElementById('game-target-pinyin');
  const targetWordElem = document.getElementById('game-target-word');
  
  // Reset previous inline styles and visibility
  targetWordElem.style.removeProperty('font-size');
  targetWordElem.style.removeProperty('font-family');
  targetWordElem.style.removeProperty('display');
  pinyinElem.style.removeProperty('display');

  const qVariants = (typeof getLineVariants === 'function') ? getLineVariants(question.targetWord) : null;
  const cleanWord = question.cleanWord || (qVariants ? qVariants.cleanWord : question.targetWord.客家語);
  const cleanPhonetic = question.cleanPhonetic || (qVariants ? qVariants.cleanPhonetic : (question.targetWord.客語標音_顯示 || question.targetWord.標音));

  if (question.type === 'a') {
    // 配對關：題幹淨講愛做麼个摎這關个卡面
    pinyinElem.style.display = 'none';
    targetWordElem.innerHTML = '';
    const stem = document.createElement('div');
    stem.className = 'game-pair-stem';
    stem.textContent = '點兩片相配个卡仔';
    const faceLine = document.createElement('div');
    faceLine.className = 'game-mandarin-translation';
    faceLine.textContent = PAIR_FACE_LABEL[question.pairFace] || '';
    targetWordElem.append(stem, faceLine);
  } else if (question.type === 'p' || question.type === 'k') {
    pinyinElem.style.display = 'none'; // hide pinyin in prompt for pinyin test
    const wordCompact = typeof buildVariantsCompactHTML === 'function'
      ? buildVariantsCompactHTML(question.targetWord.客家語, '', getQuestionDataVarName(question), { part: 'word' })
      : null;
    const displayWord = wordCompact || question.targetWord.客家語;
    const showMandarin = true;
    if (showMandarin && question.targetWord.華語詞義) {
      targetWordElem.innerHTML = `${displayWord}<div class="game-mandarin-translation">${question.targetWord.華語詞義}</div>`;
    } else {
      targetWordElem.innerHTML = displayWord;
    }
  } else if (question.type === 's') {
    pinyinElem.style.display = 'none';
    const targetChar = question.targetChar || '';
    const highlightedWord = highlightSyllableChar(cleanWord, targetChar, question.targetCharIndex);
    const literaryBadge = question.isLiterary
      ? ' <span class="phonetic-note-label" style="font-size:0.55em; vertical-align:middle;">文讀</span>'
      : '';
    const stemText = question.compose ? `拿卡仔拼出「${targetChar}」个音` : `「${targetChar}」仰般讀？`;
    targetWordElem.innerHTML = `${highlightedWord}${literaryBadge}<div class="game-mandarin-translation">${stemText}</div>`;
  } else if (question.type === 'l') {
    // 聽力題：隱藏目標詞和拼音，只播音檔
    targetWordElem.style.display = 'none';
    pinyinElem.style.display = 'none';
  } else if (question.type === 'd') {
    pinyinElem.style.display = 'none'; // hide pinyin in prompt since question is Chinese
    targetWordElem.textContent = question.targetWord.華語詞義;
    targetWordElem.style.setProperty('font-family', 'inherit', 'important');
    targetWordElem.style.setProperty('font-size', '1.3em', 'important');
  } else if (question.type === 'r') {
    // 例句標詞：例句裡肚標出這隻詞，下背問意思（看板 C1 階段 3）
    pinyinElem.style.display = 'none';
    targetWordElem.innerHTML = '';
    targetWordElem.appendChild(buildReadSentenceElement(question));
    const stem = document.createElement('div');
    stem.className = 'game-mandarin-translation game-read-stem';
    stem.textContent = READ_STEM_TEXT;
    targetWordElem.appendChild(stem);
  } else if (question.type === 'o') {
    // 字卡排序（看板 C1 階段 4）
    pinyinElem.style.display = 'none';
    buildSentenceOrderStem(question, targetWordElem);
  } else if (question.type === 'c') {
    pinyinElem.style.display = 'none';
    const dialectName = getQuestionDataVarName(question);
    targetWordElem.innerHTML = typeof formatSentenceVariants === 'function'
      ? formatSentenceVariants(question.clozeSentence, dialectName)
      : question.clozeSentence;
    // 例句用「文源楷書 Marion Bunguan」那組（同主表例句 .sentence 的字型）
    targetWordElem.style.setProperty('font-family', "'Marion', 'Marion+jfBunguan', tauhu-oo, cursive", 'important');
    targetWordElem.style.setProperty('font-size', '1.3em', 'important');
  } else {
    // m 題型：保持經典題幹格局（上方大字、下方拼音）；有變體時，用 compact 渲染各自的字詞與拼音
    const dialectName = getQuestionDataVarName(question);
    const wordCompact = (qVariants && qVariants.hasVariants && typeof buildVariantsCompactHTML === 'function')
      ? buildVariantsCompactHTML(question.targetWord.客家語, '', dialectName, { part: 'word' })
      : null;
    const pinyinCompact = (qVariants && qVariants.hasVariants && typeof buildVariantsCompactHTML === 'function')
      ? buildVariantsCompactHTML(question.targetWord.客家語, question.targetWord.客語標音_顯示 || question.targetWord.標音, dialectName, { part: 'phonetic', sandhi: true })
      : null;

    targetWordElem.style.display = 'block';
    if (wordCompact) {
      targetWordElem.innerHTML = wordCompact;
    } else {
      targetWordElem.textContent = cleanWord;
    }

    pinyinElem.style.display = 'block';
    if (pinyinCompact) {
      pinyinElem.innerHTML = pinyinCompact;
    } else {
      const rawPhonetic = question.targetWord.客語標音_顯示 || question.targetWord.標音;
      pinyinElem.innerHTML = formatGamePinyinWithSandhi(rawPhonetic, dialectName);
    }
  }
  
  // Audio button hidden until they answer correctly
  document.getElementById('game-play-audio-btn').style.display = 'none';

  const optionsContainer = document.getElementById('game-options-container');
  optionsContainer.innerHTML = '';
  
  const existingHint = document.querySelector('.game-hint');
  if (existingHint) existingHint.remove();
  
  document.getElementById('game-feedback').style.display = 'none';
  
  question.options.forEach((opt, index) => {
    const btn = document.createElement('button');
    btn.className = 'game-option-btn';
    let displayOpt = opt;
    let comparisonValue = opt;
    if (question.type === 'l') {
      comparisonValue = opt.客家語;
      btn.style.fontFamily = 'var(--title-font)';
      btn.style.textAlign = 'left';
      btn.style.padding = '10px 15px'; // Adjust padding for taller button

      const wordCompact = typeof buildVariantsCompactHTML === 'function'
        ? buildVariantsCompactHTML(opt.客家語, '', (opt.dataVarName || getQuestionDataVarName(question)), { part: 'word' })
        : null;
      const optWordHTML = wordCompact || opt.客家語;

      const pinyinCompact = typeof buildVariantsCompactHTML === 'function'
        ? buildVariantsCompactHTML('', (opt.客語標音_顯示 || opt.標音), (opt.dataVarName || getQuestionDataVarName(question)), { part: 'phonetic', sandhi: true })
        : null;
      const optPinyinHTML = pinyinCompact || formatGamePinyinWithSandhi(opt.客語標音_顯示 || opt.標音, (opt.dataVarName || getQuestionDataVarName(question)));
      const optMandarin = opt.華語詞義;

      // 3行排列
      const contentHtml = `
        <div style="display: inline-flex; flex-direction: column; vertical-align: middle;">
          <span style="font-family: var(--title-font); font-size: 1.2em; line-height: 1.2;">${optWordHTML}</span>
          <span style="font-family: var(--roman-font); font-size: 0.85em; color: #555; line-height: 1.2; margin-top: 2px;">${optPinyinHTML}</span>
          <span style="font-size: 0.8em; color: #888; line-height: 1.2; margin-top: 2px;">${optMandarin}</span>
        </div>
      `;
      displayOpt = contentHtml;
    } else if (question.type === 'p' || question.type === 's') {
      btn.classList.add('game-pinyin-option');
      const pinyinCompact = question.type === 'p' && typeof buildVariantsCompactHTML === 'function'
        ? buildVariantsCompactHTML('', opt, getQuestionDataVarName(question), { part: 'phonetic', sandhi: true })
        : null;
      if (question.type === 's') {
        const unit = syllableOptionUnit(question, opt);
        displayOpt = `<span class="pinyin-text">${pinyinUnitHtml(unit.text, unit.tone)}</span>`;
      } else {
        displayOpt = pinyinCompact || `<span class="pinyin-text">${formatGamePinyinWithSandhi(opt, getQuestionDataVarName(question))}</span>`;
      }
    } else if (question.type === 'd') {
      const wordCompact = typeof buildVariantsCompactHTML === 'function'
        ? buildVariantsCompactHTML(opt, '', getQuestionDataVarName(question), { part: 'word' })
        : null;
      displayOpt = wordCompact || `<span style="font-family: var(--title-font); font-size: 1.2em;">${opt}</span>`;
    } else if (question.type === 'c') {
      // 克漏字選項是客語詞 → 用 --title-font（比照 |d）
      displayOpt = `<span style="font-family: var(--title-font); font-size: 1.2em;">${opt}</span>`;
    }
    
    if (question.type === 'l') {
      btn.innerHTML = `<kbd class="kbd-shortcut" style="vertical-align: middle; margin-right: 10px;">${index + 1}</kbd> <span class="game-option-text">${displayOpt}</span>`;
    } else {
      btn.innerHTML = `<kbd class="kbd-shortcut">${index + 1}</kbd> <span class="game-option-text">${displayOpt}</span>`;
    }
    btn.dataset.option = comparisonValue;
    btn.onclick = () => handleAnswer(comparisonValue, btn);
    optionsContainer.appendChild(btn);
  });
  
  if (question.type === 's' && question.compose) renderComposeBuilder(question, optionsContainer);
  if (question.type === 'k') renderSpellingInput(question, optionsContainer);
  if (question.type === 'a') renderPairStage(question, optionsContainer);
  if (question.type === 'o') renderSentenceOrder(question, optionsContainer);

  if (question.type === 'c') {
    optionsContainer.insertAdjacentHTML('afterend', '<div class="game-hint" style="margin-top: 15px; font-size: 0.85em; color: #888;">克漏字是以教材例句出題，所以若選項中剛好有適合的詞但非標準答案，還請別介意！</div>');
  }
  
  // 題目出現時立刻播放音檔（音節卡也播整詞音，讓學習者聽音辨拼音）；配對關逐片卡仔自家播
  // 例句標詞係讀个題，題目出來先毋播，答了正播例句
  // 字卡排序：聽句題出來就播例句，譯句、排序答了正播
  if (question.type === 'a' || question.type === 'r' || (question.type === 'o' && question.orderMode !== 'l')) {
    currentQuestionAudioPromise = Promise.resolve();
  } else if (question.type === 'c' || question.type === 'o') {
    currentQuestionAudioPromise = playCurrentSentenceAudio();
  } else {
    currentQuestionAudioPromise = playCurrentQuestionAudio();
  }

  // 自動捲動到題目卡 (為了窄版螢幕體驗)
  const playView = document.getElementById('game-play-view');
  if (playView) {
    playView.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

// =====================================================================
// 組音節題（音節卡混合題 x，看板 C1 階段 1）：點（抑係拖）聲母、韻腹、韻尾、聲調卡入框
// =====================================================================
// 框仔無印專業名稱（平哥 20261212 R2），淨報讀器用
const COMPOSE_ARIA = { i: '頭框', n: '腹框', c: '尾框', t: '調框' };

// 調卡顯示調符；無調符个調（55、5…）係完全空个卡（平哥 R3）
function composePartText(question, cat, val) {
  if (val === null || val === undefined) return '';
  if (cat !== 't') return val;
  const glyph = (question.compose.toneGlyphs || {})[val] || val;
  return glyph === TONE_GLYPH_NONE ? '' : displayToneGlyph(glyph);
}

/**
 * 數字打調符（平哥 R8、R9）：摎企盤「打調號 數字＝調符」接軌，單碼 2 3 5 6 7 依次係 ˊ ˋ ˆ ˇ ˉ（GIP 顯示 +），1 係 ○ 無調符，
 * 打下去就轉做調符，同撳調符鈕共樣；毋使 Ctrl，也毋再收五度調值。
 */
const DIGIT_TONE_GLYPH = { 1: TONE_GLYPH_NONE, 2: 'ˊ', 3: 'ˋ', 5: 'ˆ', 6: 'ˇ', 7: 'ˉ' };
const toneDigitOfGlyph = glyph => Object.keys(DIGIT_TONE_GLYPH).find(k => DIGIT_TONE_GLYPH[k] === glyph) || '';
// 調符卡、調符鈕角落个數字提示（R9）
function toneKeyHintHtml(glyph) {
  const d = toneDigitOfGlyph(glyph);
  return d ? `<span class="game-tone-key" aria-hidden="true">${d}</span>` : '';
}

/**
 * 調符卡、調符鈕顯示用个字：GIP 模式下長音（ˉ）改用 GIP 个 +（同 gip-converter.js 共樣），平哥 R7。
 * 內部判斷照舊用 ˉ，淨換畫面上个字。
 */
function displayToneGlyph(glyph) {
  if (glyph !== 'ˉ') return glyph;
  const pfs = typeof window !== 'undefined' ? window.pfsConverter : null;
  return pfs && typeof pfs.getEffectiveScript === 'function' && pfs.getEffectiveScript() === 'gip' ? '+' : glyph;
}

/**
 * 組音節題：框仔照答案个音節結構出（頭、腹、尾），聲調框扁扁仔擺韻腹頂高；
 * 頭腹尾个卡仔逐組 2×3 放框仔下背，調符卡一橫排放調框頂高（平哥 R3）。
 * 點卡仔放入框、點框仔拿走，也做得拖；Enter／對答案送出，答案在提示區顯示。
 */
function renderComposeBuilder(question, container) {
  const cats = question.compose.cats || COMPOSE_CATS;
  const segCats = cats.filter(cat => cat !== 't');
  const choice = {};
  for (const cat of cats) choice[cat] = null;
  question.composeChoice = choice;

  const wrap = document.createElement('div');
  wrap.className = 'game-compose';
  const grid = document.createElement('div');
  grid.className = 'game-compose-grid';
  grid.style.gridTemplateColumns = `repeat(${Math.max(1, segCats.length)}, auto)`;
  const submit = document.createElement('button');
  submit.className = 'game-btn game-compose-submit';
  submit.innerHTML = '對答案 <kbd class="kbd-shortcut">Enter</kbd>';
  // 防呆（平哥 R4）：鈕仔毋反灰，還吂填好就撳／Enter 正提醒
  const notice = document.createElement('div');
  notice.className = 'game-compose-notice';
  notice.setAttribute('role', 'status');

  const slotEls = {};
  const chipEls = {};
  const refresh = () => {
    for (const cat of cats) {
      const v = choice[cat];
      const slot = slotEls[cat];
      slot.classList.toggle('filled', v !== null);
      slot.querySelector('.game-compose-slot-value').textContent = composePartText(question, cat, v);
      slot.setAttribute('aria-label', `${COMPOSE_ARIA[cat]}：${v === null ? '空个' : composePartText(question, cat, v)}`);
      for (const chip of chipEls[cat]) {
        const on = chip.dataset.val === v;
        chip.classList.toggle('selected', on);
        chip.setAttribute('aria-pressed', on ? 'true' : 'false');
      }
    }
    for (const cat of cats) if (choice[cat] !== null) slotEls[cat].classList.remove('missing');
    if (cats.every(cat => choice[cat] !== null)) notice.textContent = '';
  };
  const place = (cat, val) => {
    if (question.answered) return;
    choice[cat] = val;
    refresh();
  };

  const makeSlot = (cat) => {
    const slot = document.createElement('button');
    slot.type = 'button';
    slot.className = `game-compose-slot game-compose-slot-${cat}`;
    slot.dataset.cat = cat;
    slot.innerHTML = '<span class="game-compose-slot-value game-roman"></span>';
    slot.onclick = () => place(cat, null); // 點框仔＝拿走
    slot.addEventListener('dragover', (e) => {
      if (slot.disabled) return;
      e.preventDefault();
      slot.classList.add('drag-over');
    });
    slot.addEventListener('dragleave', () => slot.classList.remove('drag-over'));
    slot.addEventListener('drop', (e) => {
      e.preventDefault();
      slot.classList.remove('drag-over');
      const [dCat, ...rest] = (e.dataTransfer.getData('text/plain') || '').split(':');
      if (dCat === cat) place(cat, rest.join(':')); // 卡仔淨放得入自家這類个框
    });
    slotEls[cat] = slot;
    return slot;
  };
  const makeChips = (cat, className) => {
    const box = document.createElement('div');
    box.className = className;
    chipEls[cat] = [];
    for (const val of question.compose.parts[cat]) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = `game-compose-chip game-compose-chip-${cat}`;
      chip.dataset.cat = cat;
      chip.dataset.val = val;
      const chipText = composePartText(question, cat, val);
      // 拼音包一層 span 明寫羅馬字字型：body * 同瀏覽器 userContent.css 會蓋掉繼承來个字型（平哥 R6）
      const chipGlyph = cat === 't' ? ((question.compose.toneGlyphs || {})[val] || val) : '';
      chip.innerHTML = (chipText ? `<span class="game-roman">${escapeSpellingHtml(chipText)}</span>` : '') + (cat === 't' ? toneKeyHintHtml(chipGlyph) : '');
      if (chipText === '') chip.setAttribute('aria-label', '無調符');
      chip.draggable = true;
      chip.onclick = () => place(cat, choice[cat] === val ? null : val);
      chip.addEventListener('dragstart', (e) => e.dataTransfer.setData('text/plain', `${cat}:${val}`));
      chipEls[cat].push(chip);
      box.appendChild(chip);
    }
    return box;
  };

  // 第 1 行調符卡、第 2 行調框（韻腹頂高；成音節鼻音無韻腹就擺聲母頂高）、
  // 第 3 行頭腹尾框、第 4 行逐框下背 2×3 卡仔
  const toneCol = Math.max(0, segCats.indexOf('n') >= 0 ? segCats.indexOf('n') : segCats.length - 1) + 1;
  const toneChips = makeChips('t', 'game-compose-tones');
  toneChips.style.gridRow = '1';
  toneChips.style.gridColumn = '1 / -1';
  const toneSlot = makeSlot('t');
  toneSlot.style.gridRow = '2';
  toneSlot.style.gridColumn = String(toneCol);
  grid.append(toneChips, toneSlot);
  segCats.forEach((cat, i) => {
    const slot = makeSlot(cat);
    slot.style.gridRow = '3';
    slot.style.gridColumn = String(i + 1);
    const chips = makeChips(cat, 'game-compose-cands');
    chips.style.gridRow = '4';
    chips.style.gridColumn = String(i + 1);
    grid.append(slot, chips);
  });

  // 鍵盤（平哥 R3，像 Duolingo 網頁版）：打字母揀頭腹尾卡、打單碼數字揀調卡（R9：2 3 5 6 7，○ 卡係 1），
  // 淨一張卡對得著就直接放入（換掉原本揀个）；對著兩張以上就愛用點个。Backspace 拿走上一張。
  const keyCands = [];
  for (const cat of cats) if (cat !== 't') for (const val of question.compose.parts[cat]) keyCands.push({ cat, val, key: val });
  const placedOrder = [];
  let buffer = '';
  let bufferTimer = null;
  const resetBuffer = () => { buffer = ''; clearTimeout(bufferTimer); };
  const placeByKey = (c) => {
    place(c.cat, c.val);
    const at = placedOrder.indexOf(c.cat);
    if (at >= 0) placedOrder.splice(at, 1);
    placedOrder.push(c.cat);
    resetBuffer();
  };
  const tryBuffer = (allowPrefixWait) => {
    const exact = keyCands.filter(c => c.key === buffer);
    const longer = keyCands.filter(c => c.key !== buffer && c.key.startsWith(buffer));
    if (exact.length > 1) { resetBuffer(); return true; } // 對著兩張以上：愛用點个
    if (exact.length === 1 && (longer.length === 0 || !allowPrefixWait)) { placeByKey(exact[0]); return true; }
    if (exact.length === 0 && longer.length === 0) return false;
    // 還有較長个卡（像 n 摎 ng）：停一下無再打就放短个
    clearTimeout(bufferTimer);
    bufferTimer = setTimeout(() => { if (buffer) tryBuffer(false); resetBuffer(); }, 800);
    return true;
  };
  const onKey = (e) => {
    if (!wrap.isConnected || question.answered) {
      document.removeEventListener('keydown', onKey, true);
      return;
    }
    const gameModal = document.getElementById('gameModal');
    if (gameModal && gameModal.style.display === 'none') return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Backspace') {
      const last = placedOrder.pop();
      if (last) { e.preventDefault(); e.stopImmediatePropagation(); place(last, null); }
      resetBuffer();
      return;
    }
    // 單碼數字：揀調符一樣个調卡（R9）；對著兩張以上就愛用點个
    if (/^\d$/.test(e.key)) {
      const glyph = DIGIT_TONE_GLYPH[e.key];
      if (!glyph || !question.compose.parts.t) return;
      e.preventDefault(); e.stopImmediatePropagation();
      const glyphs = question.compose.toneGlyphs || {};
      const hits = question.compose.parts.t.filter(v => (glyphs[v] || v) === glyph);
      if (hits.length === 1) placeByKey({ cat: 't', val: hits[0] });
      resetBuffer();
      return;
    }
    const k = e.key.length === 1 ? e.key.toLowerCase() : '';
    if (!/^[a-z]$/.test(k)) return;
    buffer += k;
    let handled = tryBuffer(true);
    if (!handled && buffer.length > 1) {
      buffer = k;
      handled = tryBuffer(true);
    }
    if (!handled) resetBuffer();
    if (handled) { e.preventDefault(); e.stopImmediatePropagation(); }
  };
  document.addEventListener('keydown', onKey, true);
  // 點个也記入次序，Backspace 正拿得著
  const syncOrder = (cat) => {
    const at = placedOrder.indexOf(cat);
    if (at >= 0) placedOrder.splice(at, 1);
    if (choice[cat] !== null) placedOrder.push(cat);
  };
  for (const cat of cats) {
    for (const chip of chipEls[cat]) chip.addEventListener('click', () => syncOrder(cat));
    slotEls[cat].addEventListener('click', () => syncOrder(cat));
    slotEls[cat].addEventListener('drop', () => syncOrder(cat));
  }

  submit.onclick = () => {
    if (submit.disabled || question.answered) return;
    const missing = cats.filter(cat => choice[cat] === null);
    if (missing.length) {
      notice.textContent = '還毋曾全部填好！';
      for (const cat of missing) slotEls[cat].classList.add('missing');
      return;
    }
    handleAnswer(cats.map(cat => choice[cat]).join(''), submit);
  };

  wrap.append(grid, notice, submit);
  container.appendChild(wrap);
  refresh();
}

// 答過後：框仔標對錯，錯个框仔畫掉揀著个、補上正解
function markComposeResult(question) {
  const choice = question.composeChoice || {};
  document.querySelectorAll('.game-compose button').forEach(b => { b.disabled = true; });
  for (const cat of question.compose.cats || COMPOSE_CATS) {
    const slot = document.querySelector(`.game-compose-slot[data-cat="${cat}"]`);
    if (!slot) continue;
    const right = question.compose.correct[cat];
    const ok = choice[cat] === right;
    slot.classList.add(ok ? 'correct' : 'wrong');
    if (!ok) {
      slot.querySelector('.game-compose-slot-value').innerHTML =
        `<s class="game-roman">${escapeSpellingHtml(composePartText(question, cat, choice[cat]))}</s> <span class="game-roman">${escapeSpellingHtml(composePartText(question, cat, right))}</span>`;
    }
  }
}

// =====================================================================
// 打拼音題（|k，看板 C1 階段 1）：看詞打拼音（調符按鈕抑係數字調），合法異讀都算著
// =====================================================================
const SPELLING_SEP_RE = /[\s\-‐‑‒–—―_,，、.。]/;

function escapeSpellingHtml(str) {
  return String(str).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
}

// 幫一隻音節標調符：先拿掉舊調符摎數字調，再照 HPP 个母音次序標上（○＝無調符）
function applyToneGlyphToSyllable(syl, glyph) {
  const base = syl.normalize('NFD').replace(/[̀-ͯˊˇˋˆˉ´`^¯]/g, '').replace(/\d+$/, '');
  const lower = base.toLowerCase();
  const priority = typeof HPP_VOWEL_PRIORITY !== 'undefined' ? HPP_VOWEL_PRIORITY : ['a', 'o', 'e', 'u', 'i', 'n', 'm'];
  const vowel = priority.find(v => lower.includes(v));
  if (!vowel) return null; // 還吂打母音
  if (glyph === TONE_GLYPH_NONE) return base.normalize('NFC');
  const at = lower.indexOf(vowel);
  return (base.slice(0, at + 1) + TONE_COMBINING_BY_GLYPH[glyph] + base.slice(at + 1)).normalize('NFC');
}

// 尋游標所在該隻音節个頭尾；游標停在分隔符後背就揀前一隻
function spellingSyllableRangeAt(value, caret) {
  let start = caret;
  while (start > 0 && !SPELLING_SEP_RE.test(value[start - 1])) start--;
  let end = caret;
  while (end < value.length && !SPELLING_SEP_RE.test(value[end])) end++;
  if (start === end) {
    let e = caret;
    while (e > 0 && SPELLING_SEP_RE.test(value[e - 1])) e--;
    let st = e;
    while (st > 0 && !SPELLING_SEP_RE.test(value[st - 1])) st--;
    if (st === e) return null;
    return { start: st, end: e };
  }
  return { start, end };
}

function renderSpellingInput(question, container) {
  const wrap = document.createElement('div');
  wrap.className = 'game-spelling';
  const n = (getAcceptedSpellings(question.targetWord)[0] || '').split(' ').filter(Boolean).length;
  const dChar = getDialectCharForWord(question.targetWord);
  // 無調符个調毋使鈕仔：打字就好（平哥 R4）
  const glyphs = getDialectToneGlyphs(dChar).filter(g => g !== TONE_GLYPH_NONE);
  wrap.innerHTML = `
    <label class="game-spelling-label" for="game-spelling-input">打出拼音（撳調符抑係打數字 2 3 5 6 7 標調，音節中間空一格）</label>
    <div class="game-spelling-row">
      <input type="text" id="game-spelling-input" class="game-spelling-input" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="${n} 個音節">
      <button type="button" class="game-btn game-spelling-submit">對答案</button>
    </div>
    <div class="game-spelling-tones" role="group" aria-label="調符">${glyphs.map(g => `<button type="button" class="game-spelling-tone" data-glyph="${g}" aria-label="調符 ${displayToneGlyph(g)}" title="數字 ${toneDigitOfGlyph(g)}"><span class="game-roman">${displayToneGlyph(g)}</span>${toneKeyHintHtml(g)}</button>`).join('')}</div>
    <div class="game-spelling-hint" role="status"></div>`;
  container.appendChild(wrap);
  const input = wrap.querySelector('.game-spelling-input');
  const submit = wrap.querySelector('.game-spelling-submit');
  const hint = wrap.querySelector('.game-spelling-hint');
  let lastCaret = 0;
  const rememberCaret = () => { lastCaret = input.selectionEnd ?? input.value.length; };
  ['input', 'keyup', 'click', 'select', 'focus'].forEach(ev => input.addEventListener(ev, rememberCaret));

  const go = () => {
    if (question.answered) return;
    handleAnswer(input.value, submit);
  };
  submit.onclick = go;
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      go();
    }
  });
  input.addEventListener('input', () => { hint.textContent = ''; });

  // 在游標所在个音節加調符：調符鈕摎 Ctrl＋數字（R8）共用
  const applyGlyphAtCaret = (glyph) => {
    if (question.answered) return;
    const caret = document.activeElement === input ? (input.selectionEnd ?? lastCaret) : lastCaret;
    const range = spellingSyllableRangeAt(input.value, Math.min(caret, input.value.length));
    const marked = range ? applyToneGlyphToSyllable(input.value.slice(range.start, range.end), glyph) : null;
    if (!marked) {
      hint.textContent = '先打這隻音節个母音，再撳調符。';
      input.focus({ preventScroll: true });
      return;
    }
    input.value = input.value.slice(0, range.start) + marked + input.value.slice(range.end);
    lastCaret = range.start + marked.length;
    input.focus({ preventScroll: true });
    input.setSelectionRange(lastCaret, lastCaret);
    hint.textContent = '';
  };
  // 打數字（R9）：2 3 5 6 7 直接轉做調符、1 拿掉調符，其他數字毋收。beforeinput 手機鍵盤也行得
  const digitToGlyph = (d) => {
    const glyph = DIGIT_TONE_GLYPH[d];
    if (!glyph) { hint.textContent = '數字淨收 1 2 3 5 6 7（1 係拿掉調符）。'; return; }
    if (glyph !== TONE_GLYPH_NONE && !glyphs.includes(glyph)) { hint.textContent = `這隻腔無 ${displayToneGlyph(glyph)} 這隻調符。`; return; }
    applyGlyphAtCaret(glyph);
  };
  input.addEventListener('beforeinput', (e) => {
    if (e.inputType !== 'insertText' || !/^\d$/.test(e.data || '')) return;
    e.preventDefault();
    rememberCaret();
    digitToGlyph(e.data);
  });
  // 保險：貼上抑係無 beforeinput 个鍵盤留下來个數字，照樣換做調符、毋收五度調值
  input.addEventListener('input', () => {
    if (!/\d/.test(input.value)) return;
    let notice = '';
    const parts = input.value.split(/(\s+)/).map(part => {
      if (!/\d/.test(part)) return part;
      const ds = part.match(/\d/g);
      const d = [...ds].reverse().find(x => DIGIT_TONE_GLYPH[x] && (DIGIT_TONE_GLYPH[x] === TONE_GLYPH_NONE || glyphs.includes(DIGIT_TONE_GLYPH[x])));
      const bare = part.replace(/\d/g, '');
      if (!d) { notice = '數字淨收 1 2 3 5 6 7（1 係拿掉調符）。'; return bare; }
      return applyToneGlyphToSyllable(bare, DIGIT_TONE_GLYPH[d]) || bare;
    });
    input.value = parts.join('');
    lastCaret = input.value.length;
    input.setSelectionRange(lastCaret, lastCaret);
    hint.textContent = notice;
  });
  wrap.querySelectorAll('.game-spelling-tone').forEach(btn => {
    // 撳調符時毋好搶走輸入框个焦點（手機鍵盤正毋會收起來）
    btn.addEventListener('pointerdown', e => e.preventDefault());
    btn.addEventListener('mousedown', e => e.preventDefault());
    btn.onclick = () => applyGlyphAtCaret(btn.dataset.glyph);
  });
  setTimeout(() => input.focus({ preventScroll: true }), 0);
}

// 打拼音答後：對照你打个摎正解（調符，後背括號數字調），錯个音節加亮，下背再列顯示模式个拼音
function spellingFeedbackHtml(question, result) {
  const dChar = getDialectCharForWord(question.targetWord);
  const typed = result.typed.split(' ');
  const right = result.closest.split(' ');
  const hppOf = numeric => numeric.split(' ').map(t => numericSyllableToHpp(t, dChar)).join(' ');
  const codeOf = numeric => `<code class="game-spelling-code">${escapeSpellingHtml(hppOf(numeric))}</code> <span class="game-spelling-numeric">(${escapeSpellingHtml(numeric)})</span>`;
  let html = '';
  if (result.ok) {
    if (result.isAlternate) html += `<div class="game-spelling-note">你打个係另外一隻讀法，也算著；主讀係 ${codeOf(result.main)}</div>`;
  } else {
    const correctHtml = right.map((t, i) => {
      const hpp = escapeSpellingHtml(numericSyllableToHpp(t, dChar));
      return right.length === typed.length && !result.wrongIdx.includes(i) ? hpp : `<strong class="diff-highlight">${hpp}</strong>`;
    }).join(' ');
    html += `<div class="game-spelling-compare">你打个：<code class="game-spelling-code">${escapeSpellingHtml(result.typed)}</code></div>`;
    html += `<div class="game-spelling-compare">正解：<code class="game-spelling-code">${correctHtml}</code> <span class="game-spelling-numeric">(${escapeSpellingHtml(result.closest)})</span></div>`;
    const others = result.accepted.filter(a => a !== result.closest).slice(0, 3);
    if (others.length) html += `<div class="game-spelling-note">也算著：${others.map(codeOf).join('、')}</div>`;
  }
  const dialectName = getQuestionDataVarName(question);
  const rawPhonetic = question.targetWord.客語標音_顯示 || question.targetWord.標音;
  const compact = typeof buildVariantsCompactHTML === 'function'
    ? buildVariantsCompactHTML(question.targetWord.客家語, rawPhonetic, dialectName, { part: 'phonetic', sandhi: true })
    : null;
  html += `<div class="game-spelling-display">${compact || `拼音：<span class="pinyin-text">${formatGamePinyinWithSandhi(rawPhonetic, dialectName)}</span>`}</div>`;
  return html;
}

// 音節卡題幹：加亮要考个該隻字。詞裡肚有重複字時照字位（第幾個漢字）揀，毋係一律第一隻。
function highlightSyllableChar(word, targetChar, charIndex) {
  if (!targetChar) return word;
  const mark = `<mark class="syllable-target-char">${targetChar}</mark>`;
  const han = [...word.matchAll(/\p{Script=Han}/gu)];
  const hit = han[charIndex];
  if (hit && hit[0] === targetChar) {
    return word.slice(0, hit.index) + mark + word.slice(hit.index + targetChar.length);
  }
  return word.replace(targetChar, mark);
}

// 音節卡答後回饋：整詞拼音（帶變調標示，對照頭先聽著个音檔）＋其他有這個音个學過个詞
function appendSyllableFeedback(feedback, question) {
  const dialectName = getQuestionDataVarName(question);
  const rawPhonetic = question.targetWord.客語標音_顯示 || question.targetWord.標音;
  const compact = typeof buildVariantsCompactHTML === 'function'
    ? buildVariantsCompactHTML(question.targetWord.客家語, rawPhonetic, dialectName, { part: 'phonetic', sandhi: true })
    : null;
  const wordDiv = document.createElement('div');
  wordDiv.className = 'game-syllable-word-pinyin';
  wordDiv.style.cssText = 'margin:8px 0; font-size:0.9em; opacity:0.9;';
  // 有區域變體時逐行有自家个標籤，毋使再加「拼音：」
  wordDiv.innerHTML = compact || `拼音：<span class="pinyin-text">${formatGamePinyinWithSandhi(rawPhonetic, dialectName)}</span>`;
  feedback.appendChild(wordDiv);

  if (question.relatedWords && question.relatedWords.length > 0) {
    const relDiv = document.createElement('div');
    relDiv.className = 'game-syllable-related';
    relDiv.style.cssText = 'margin:8px 0; font-size:0.88em; opacity:0.85;';
    relDiv.textContent = `這個音也出現在：${question.relatedWords.join('、')}`;
    feedback.appendChild(relDiv);
  }
}

function highlightDiff(wrongStr, correctStr) {
  const dp = Array(correctStr.length + 1).fill(0).map(() => Array(wrongStr.length + 1).fill(0));
  for (let i = 1; i <= correctStr.length; i++) {
    for (let j = 1; j <= wrongStr.length; j++) {
      if (correctStr[i - 1] === wrongStr[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
  }
  
  let i = correctStr.length;
  let j = wrongStr.length;
  const matchCorrect = Array(correctStr.length).fill(false);
  
  while (i > 0 && j > 0) {
    if (correctStr[i - 1] === wrongStr[j - 1]) {
      matchCorrect[i - 1] = true;
      i--;
      j--;
    } else if (dp[i - 1][j] > dp[i][j - 1]) {
      i--;
    } else {
      j--;
    }
  }
  
  let result = '';
  let inStrong = false;
  for (let k = 0; k < correctStr.length; k++) {
    if (!matchCorrect[k]) {
      if (!inStrong) {
        result += '<strong class="diff-highlight">';
        inStrong = true;
      }
      result += correctStr[k];
    } else {
      if (inStrong) {
        result += '</strong>';
        inStrong = false;
      }
      result += correctStr[k];
    }
  }
  if (inStrong) {
    result += '</strong>';
  }
  return result;
}

// =====================================================================
// 例句標詞（題型 r，看板 C1 階段 3）：例句裡肚標出一隻詞，揀佢个華語義
// =====================================================================
const READ_STEM_TEXT = '做記號个詞係麼个意思？';

// 例句（例句字型）＋標記：先過 formatSentenceVariants（南四縣變體等），再將標記符換做 <mark>
function buildReadSentenceElement(question) {
  const wrap = document.createElement('div');
  wrap.className = 'game-read-sentence sentence';
  const dialectName = getQuestionDataVarName(question);
  const marked = readSentenceWithMarkers(question);
  const escaped = marked.replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
  const html = typeof formatSentenceVariants === 'function' ? formatSentenceVariants(escaped, dialectName) : escaped;
  wrap.innerHTML = html
    .split(READ_MARK_OPEN).join('<mark class="game-read-mark">')
    .split(READ_MARK_CLOSE).join('</mark>');
  return wrap;
}

// 回饋區：標著个詞摎佢个拼音
function readWordFeedbackHtml(question) {
  const dialectName = getQuestionDataVarName(question);
  const w = question.targetWord;
  const word = cleanClozeWord(w.客家語);
  const pinyinHtml = formatGamePinyinWithSandhi(w.客語標音_顯示 || w.標音, dialectName);
  const tr = String(question.readTranslation || '').replace(/[&<>]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch]));
  const trHtml = tr ? `<div class="game-read-translation">${tr}</div>` : '';
  return `<div class="game-read-feedback" style="margin-top: 8px; font-size: 0.9em; opacity: 0.9;"><span class="game-read-feedback-word">${word}</span>：<span class="pinyin-text game-roman">${pinyinHtml}</span>${trHtml}</div>`;
}

// =====================================================================
// 字卡排序（題型 o，看板 C1 階段 4）：點字卡排出客話句；譯句／聽句／排序三種題幹共一套介面
// =====================================================================
const ORDER_STEM_TEXT = {
  t: '照華語意思，排出客話句仔',
  l: '聽句仔，照順序點卡仔',
  n: '將卡仔排做一句話'
};

// ---- 卡仔頂高个 Romaine 羅馬字（ruby）----
// 斷詞時 Romaine 自動產生；人工審過个句仔（verified／confirmed）毋斜體，大寫照原樣。
// 小 i 擺在題幹邊仔、毋係例句邊仔，所以講明係「詞卡羅馬字」（平哥 20261219）
const ORDER_TRUST_TEXT = {
  auto: '詞卡羅馬字係程式自動產生个，還毋曾經過人工檢驗，請細義使用！',
  verified: '詞卡羅馬字既經愛灣語初校（等社群回報確認）',
  confirmed: '詞卡羅馬字既經愛灣語校對確認'
};
function orderTrustText(trust) {
  return ORDER_TRUST_TEXT[trust] || ORDER_TRUST_TEXT.auto;
}

// 一張卡个顯示用音節：轉做現在个拼音方案（HPP／PFS／GIP），變調毋標（毋好洩漏順序）
function orderCardSyllables(question, roman) {
  if (!roman) return [];
  const varName = getQuestionDataVarName(question);
  let units = [];
  try { units = splitPinyinUnits(formatGamePinyinWithSandhi(roman, varName)); } catch (e) { units = []; }
  const out = units.map(u => u.text).filter(Boolean);
  return out.length ? out : roman.split(/\s+/).filter(Boolean);
}

function orderEsc(s) {
  return String(s).replace(/[&<>"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[ch]));
}

// 卡仔字（含 ruby）：字數摎音節數對得著就逐字標，對毋著就歸張卡標一行
function orderCardInnerHtml(question, text, roman) {
  const syls = orderCardSyllables(question, roman);
  const chars = Array.from(String(text));
  if (!syls.length) return `<span class="game-order-text">${orderEsc(text)}</span>`;
  if (syls.length === chars.length) {
    return chars.map((ch, i) =>
      `<ruby class="game-order-ruby"><span class="game-order-text">${orderEsc(ch)}</span><rt class="game-order-rt">${orderEsc(syls[i])}</rt></ruby>`
    ).join('');
  }
  return `<ruby class="game-order-ruby"><span class="game-order-text">${orderEsc(text)}</span><rt class="game-order-rt">${orderEsc(syls.join(' '))}</rt></ruby>`;
}

// 主表共樣个三色小 i：撳一下講這句羅馬字係程式產生抑係人工審過
let orderTipEl = null;
let orderTipTimer = null;
function closeOrderTrustTip() {
  if (orderTipTimer) { clearTimeout(orderTipTimer); orderTipTimer = null; }
  if (orderTipEl) { orderTipEl.remove(); orderTipEl = null; }
}
function showOrderTrustTip(targetEl, text) {
  const reopen = !(orderTipEl && orderTipEl._target === targetEl);
  closeOrderTrustTip();
  if (!reopen || !text) return;
  const tip = document.createElement('div');
  tip.className = 'romaine-status-tip';
  tip.setAttribute('role', 'tooltip');
  tip.textContent = text;
  tip._target = targetEl;
  document.body.appendChild(tip);
  const rect = targetEl.getBoundingClientRect();
  const tipRect = tip.getBoundingClientRect();
  let left = rect.left + rect.width / 2 - tipRect.width / 2;
  left = Math.max(8, Math.min(left, window.innerWidth - tipRect.width - 8));
  let top = rect.top - tipRect.height - 8;
  if (top < 8) top = rect.bottom + 8;
  tip.style.left = `${Math.round(left)}px`;
  tip.style.top = `${Math.round(top)}px`;
  orderTipEl = tip;
  orderTipTimer = setTimeout(closeOrderTrustTip, 3800);
}
function buildOrderTrustIcon(trust) {
  const text = orderTrustText(trust);
  const icon = document.createElement('button');
  icon.type = 'button';
  icon.className = `romaine-status-icon game-order-trust ${ORDER_TRUST_TEXT[trust] ? trust : 'auto'}`;
  icon.textContent = 'i';
  icon.title = text;
  icon.setAttribute('aria-label', text);
  icon.onclick = (e) => { e.preventDefault(); e.stopPropagation(); showOrderTrustTip(icon, text); };
  return icon;
}
const orderHasRomans = q => Array.isArray(q.orderRomans) && q.orderRomans.some(Boolean);

// 題幹：譯句顯示華語翻譯；聽句擺一隻喇叭鈕（題目出來就播一擺）；排序淨講愛做麼个
function buildSentenceOrderStem(question, targetWordElem) {
  targetWordElem.innerHTML = '';
  if (question.orderMode === 't') {
    const tr = document.createElement('div');
    tr.className = 'game-order-translation';
    tr.textContent = question.orderTranslation;
    targetWordElem.appendChild(tr);
  } else if (question.orderMode === 'l') {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'game-btn game-order-listen';
    btn.setAttribute('aria-label', '再聽一擺');
    btn.innerHTML = '<i class="fas fa-volume-up"></i>';
    btn.onclick = (e) => { e.stopPropagation(); stopGameAudio(); playCurrentSentenceAudio(btn); };
    targetWordElem.appendChild(btn);
  }
  const stem = document.createElement('div');
  stem.className = 'game-mandarin-translation game-order-stem';
  stem.textContent = ORDER_STEM_TEXT[question.orderMode] || ORDER_STEM_TEXT.n;
  if (orderHasRomans(question)) stem.appendChild(buildOrderTrustIcon(question.orderTrust));
  targetWordElem.appendChild(stem);
}

// 答案行＋字卡堆：點堆裡个卡放到答案行尾，點答案行个卡放轉去；
// 鍵盤：數字 1–9 揀堆裡第幾張、Backspace 拿走尾張、Enter 對答案
function renderSentenceOrder(question, container) {
  const cards = question.orderCards || [];
  const bankOrder = question.orderBank || cards.map((_, i) => i);
  const placed = []; // 放入答案行个卡（cards 个 index）
  question.orderPlaced = placed;

  const wrap = document.createElement('div');
  wrap.className = 'game-order';
  if (orderHasRomans(question)) {
    wrap.classList.add('has-roman', question.orderTrust === 'auto' || !question.orderTrust ? 'is-auto' : 'is-reviewed');
  }
  const line = document.createElement('div');
  line.className = 'game-order-line';
  line.setAttribute('role', 'group');
  line.setAttribute('aria-label', '你排个句仔');
  const bank = document.createElement('div');
  bank.className = 'game-order-bank';
  bank.setAttribute('role', 'group');
  bank.setAttribute('aria-label', '卡仔');
  const notice = document.createElement('div');
  notice.className = 'game-order-notice';
  notice.setAttribute('role', 'status');
  const submit = document.createElement('button');
  submit.type = 'button';
  submit.className = 'game-btn game-order-submit';
  submit.innerHTML = '對答案 <kbd class="kbd-shortcut">Enter</kbd>';

  const romans = question.orderRomans || [];
  const textSpan = (cardIdx) => {
    // 例句字型設到 span 本身（平哥 R6：body *、瀏覽器 userContent.css 會蓋掉繼承个字型）
    const span = document.createElement('span');
    span.className = 'game-order-face';
    span.innerHTML = orderCardInnerHtml(question, cards[cardIdx], romans[cardIdx] || '');
    return span;
  };
  const bankBtns = new Map();
  bankOrder.forEach((cardIdx, pos) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'game-order-card';
    btn.dataset.idx = String(cardIdx);
    btn.setAttribute('aria-label', cards[cardIdx]);
    if (pos < 9) {
      btn.dataset.key = String(pos + 1);
      const key = document.createElement('span');
      key.className = 'game-order-key';
      key.textContent = String(pos + 1);
      key.setAttribute('aria-hidden', 'true');
      btn.appendChild(key);
    }
    btn.appendChild(textSpan(cardIdx));
    btn.onclick = () => take(cardIdx);
    bankBtns.set(cardIdx, btn);
    bank.appendChild(btn);
  });

  const refresh = () => {
    line.innerHTML = '';
    if (!placed.length) {
      const ph = document.createElement('span');
      ph.className = 'game-order-placeholder';
      ph.textContent = '點下背个卡仔';
      line.appendChild(ph);
    }
    placed.forEach((cardIdx, pos) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'game-order-card placed';
      btn.dataset.idx = String(cardIdx);
      btn.dataset.pos = String(pos);
      btn.appendChild(textSpan(cardIdx));
      btn.setAttribute('aria-label', `${cards[cardIdx]}（撳一下放轉去）`);
      btn.onclick = () => giveBack(pos);
      btn.disabled = !!question.answered;
      line.appendChild(btn);
    });
    // 放出去个卡在堆裡留位（毋好跳位），淨隱起來
    for (const [cardIdx, btn] of bankBtns) {
      const used = placed.includes(cardIdx);
      btn.classList.toggle('used', used);
      btn.disabled = used || !!question.answered;
      btn.setAttribute('aria-hidden', used ? 'true' : 'false');
    }
    if (placed.length === cards.length) notice.textContent = '';
  };
  const take = (cardIdx) => {
    if (question.answered || placed.includes(cardIdx)) return;
    placed.push(cardIdx);
    refresh();
  };
  const giveBack = (pos) => {
    if (question.answered) return;
    placed.splice(pos, 1);
    refresh();
  };
  submit.onclick = () => {
    if (question.answered) return;
    if (placed.length < cards.length) {
      notice.textContent = '還毋曾全部排好！';
      return;
    }
    handleAnswer(placed.map(i => cards[i]).join(''), submit);
  };

  const onKey = (e) => {
    if (!wrap.isConnected || question.answered) {
      document.removeEventListener('keydown', onKey, true);
      return;
    }
    const gameModal = document.getElementById('gameModal');
    if (gameModal && gameModal.style.display === 'none') return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Backspace') {
      if (placed.length) { e.preventDefault(); e.stopImmediatePropagation(); giveBack(placed.length - 1); }
      return;
    }
    if (e.key === 'Enter') {
      e.preventDefault(); e.stopImmediatePropagation();
      submit.click();
      return;
    }
    if (/^[1-9]$/.test(e.key)) {
      const btn = bank.querySelector(`.game-order-card[data-key="${e.key}"]`);
      e.preventDefault(); e.stopImmediatePropagation();
      if (btn && !btn.disabled) btn.click();
    }
  };
  document.addEventListener('keydown', onKey, true);

  wrap.append(line, bank, notice, submit);
  container.appendChild(wrap);
  refresh();
}

// 答過後：答案行逐張標對錯（同位所字一樣就算著）
function markSentenceOrderResult(question) {
  const cards = question.orderCards || [];
  const placed = question.orderPlaced || [];
  document.querySelectorAll('.game-order-line .game-order-card').forEach(btn => {
    const pos = Number(btn.dataset.pos);
    const ok = cards[placed[pos]] === cards[pos];
    btn.classList.add(ok ? 'correct' : 'wrong');
    btn.disabled = true;
  });
  document.querySelectorAll('.game-order-bank .game-order-card, .game-order-submit').forEach(b => { b.disabled = true; });
}

// 回饋：正確个句仔（例句字型，挖段就淨這段；有羅馬字就共樣標 ruby）
function sentenceOrderAnswerHtml(question) {
  const tokens = question.orderTokens || question.orderCards || [];
  const romans = question.orderRomans || [];
  const hasRoman = orderHasRomans(question);
  let ci = 0;
  const body = tokens.map(t => {
    if (typeof isOrderPunct === 'function' && isOrderPunct(t)) return `<span class="game-order-text">${orderEsc(t)}</span>`;
    const r = romans[ci++] || '';
    return orderCardInnerHtml(question, t, r);
  }).join('');
  const cls = hasRoman ? ` has-roman ${question.orderTrust === 'auto' || !question.orderTrust ? 'is-auto' : 'is-reviewed'}` : '';
  return `<div class="game-order-answer${cls}">${body}</div>`;
}

// =====================================================================
// 配對小關（題型 a，看板 C1 階段 2）：左右兩排卡仔，點一片再點對面相配个一片
// =====================================================================
// 鍵盤：左排 1～5，右排 6～0（照 Duolingo 網頁版个排法）。
// 一擺就配著个記 good；有配毋著過个（兩片都算）記 again。結算正記統計、按「下一題」正寫進度。
const PAIR_FACE_LABEL = { m: '客話詞 ↔ 華語', p: '客話詞 ↔ 拼音', l: '聲音 ↔ 客話詞', lp: '聲音 ↔ 拼音' };
const pairLeftIsAudio = face => face === 'l' || face === 'lp';
const PAIR_WRONG_FLASH_MS = 650;
const pairKeyOf = n => (n === 10 ? '0' : String(n));

function pairCleanWord(word) {
  const lv = (typeof getLineVariants === 'function') ? getLineVariants(word) : null;
  return (lv && lv.cleanWord) || pairWordText(word);
}

function pairCleanPhonetic(word) {
  const lv = (typeof getLineVariants === 'function') ? getLineVariants(word) : null;
  return (lv && lv.cleanPhonetic) || word.客語標音_顯示 || word.標音 || '';
}

// 播一隻詞个詞音檔（配對關無題目大喇叭，逐片卡仔自家播）
function playPairWordAudio(word) {
  const url = gameWordAudioUrl(word);
  if (!url) return Promise.resolve();
  stopGameAudio();
  const audio = new Audio(applyAudioProxy(url));
  currentGameAudioElements.push(audio);
  return audio.play().catch(e => console.warn('pair audio failed', e));
}

function pairCardContent(question, word, side) {
  const face = question.pairFace;
  const span = document.createElement('span');
  if ((side === 'left' && !pairLeftIsAudio(face)) || (side === 'right' && face === 'l')) {
    span.className = 'game-pair-han';
    span.textContent = pairCleanWord(word);
  } else if (side === 'left') {
    span.className = 'game-pair-audio';
    span.innerHTML = '<i class="fas fa-volume-up" aria-hidden="true"></i>';
  } else if (face === 'p' || face === 'lp') {
    span.className = 'pinyin-text game-roman game-pair-roman';
    span.innerHTML = formatGamePinyinWithSandhi(pairCleanPhonetic(word), getQuestionDataVarName({ targetWord: word }));
  } else {
    span.className = 'game-pair-meaning';
    span.textContent = pairMeaningText(word);
  }
  return span;
}

function renderPairStage(question, container) {
  const words = question.pairWords;
  const n = words.length;
  const state = question.pairState = { selected: null, matched: new Set(), missed: new Set(), busy: false };
  const board = document.createElement('div');
  board.className = 'game-pairs';
  board.setAttribute('role', 'group');
  board.setAttribute('aria-label', `配對：${PAIR_FACE_LABEL[question.pairFace]}`);
  const cards = { left: [], right: [] };

  const makeColumn = (side, order, keyOffset) => {
    const col = document.createElement('div');
    col.className = `game-pairs-col game-pairs-${side}`;
    order.forEach((wordIdx, pos) => {
      const word = words[wordIdx];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'game-pair-card';
      btn.dataset.side = side;
      btn.dataset.idx = String(wordIdx);
      const key = pairKeyOf(keyOffset + pos + 1);
      btn.dataset.key = key;
      const keyHint = document.createElement('span');
      keyHint.className = 'game-pair-key';
      keyHint.textContent = key;
      keyHint.setAttribute('aria-hidden', 'true');
      btn.appendChild(keyHint);
      btn.appendChild(pairCardContent(question, word, side));
      if (side === 'left' && pairLeftIsAudio(question.pairFace)) btn.setAttribute('aria-label', `聲音 ${key}`);
      btn.addEventListener('click', () => onPairCardClick(question, btn));
      cards[side].push(btn);
      col.appendChild(btn);
    });
    return col;
  };
  board.appendChild(makeColumn('left', question.leftOrder, 0));
  board.appendChild(makeColumn('right', question.rightOrder, n));
  container.appendChild(board);
  state.cards = cards;

  const onKey = (e) => {
    if (!board.isConnected || question.answered) {
      document.removeEventListener('keydown', onKey, true);
      return;
    }
    // 遊戲視窗關忒後牌面還連等，毋檢查就會食忒主畫面个按鍵（摎組字、排序題共樣）
    const gameModal = document.getElementById('gameModal');
    if (gameModal && gameModal.style.display === 'none') return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
    const btn = [...cards.left, ...cards.right].find(b => b.dataset.key === e.key);
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    if (!btn.disabled) btn.click();
  };
  document.addEventListener('keydown', onKey, true);
}

function onPairCardClick(question, btn) {
  const state = question.pairState;
  if (!state || question.answered || state.busy || btn.disabled) return;
  const side = btn.dataset.side;
  const idx = Number(btn.dataset.idx);
  const word = question.pairWords[idx];
  // 聲音卡：點著就播
  if (side === 'left' && pairLeftIsAudio(question.pairFace)) playPairWordAudio(word);

  const sel = state.selected;
  if (!sel || sel.dataset.side === side) {
    if (sel) sel.classList.remove('selected');
    if (sel === btn) { state.selected = null; return; }
    btn.classList.add('selected');
    state.selected = btn;
    return;
  }

  // 對面已經揀好一片：比對
  const otherIdx = Number(sel.dataset.idx);
  sel.classList.remove('selected');
  state.selected = null;
  if (otherIdx === idx) {
    state.matched.add(idx);
    [sel, btn].forEach(b => { b.classList.add('matched'); b.disabled = true; });
    // 聲音卡頭先點下去就播過吔，毋使重播
    const justPlayed = pairLeftIsAudio(question.pairFace) && side === 'left';
    if (!justPlayed) playPairWordAudio(word);
    if (state.matched.size === question.pairWords.length) finishPairStage(question);
    return;
  }
  // 配毋著：兩隻詞都記一擺
  state.missed.add(idx);
  state.missed.add(otherIdx);
  state.busy = true;
  [sel, btn].forEach(b => b.classList.add('wrong'));
  setTimeout(() => {
    [sel, btn].forEach(b => b.classList.remove('wrong'));
    state.busy = false;
  }, PAIR_WRONG_FLASH_MS);
}

function finishPairStage(question) {
  const state = question.pairState;
  question.answered = true;
  question.answeredCorrectly = state.missed.size === 0;
  const words = question.pairWords;
  const cleanCount = words.length - state.missed.size;
  score += cleanCount;
  // 每一對各記一擺（平哥 R2）
  words.forEach((word, i) => {
    const ok = !state.missed.has(i);
    bumpDailyStat(ok, false, 'a', getQuestionDataVarName({ targetWord: word }));
    if (window.guardenLearnEvents && typeof window.guardenLearnEvents.noteAnswer === 'function') {
      try { window.guardenLearnEvents.noteAnswer(getQuestionDialects({ targetWord: word })); } catch (e) { console.warn('guarden answer event failed', e); }
    }
    if (typeof trackEvent === 'function') trackEvent('answer', 'Game', ok ? 'correct' : 'wrong');
  });
  if (window.hakfaGarden) {
    try {
      const gainedDrops = window.hakfaGarden.onStatsChanged();
      if (gainedDrops > 0) showGardenDropHint(gainedDrops);
    } catch (e) { console.warn('garden sync failed', e); }
  }

  const feedback = document.getElementById('game-feedback');
  feedback.style.display = 'block';
  feedback.innerHTML = '';
  feedback.className = `game-feedback ${state.missed.size === 0 ? 'correct' : 'wrong'}`;
  const msg = document.createElement('div');
  msg.style.marginBottom = '10px';
  msg.textContent = state.missed.size === 0
    ? `全部配好吔！${words.length} 對都一擺就著。`
    : `配好吔！${cleanCount} 對一擺就著，${state.missed.size} 對配毋著過：`;
  feedback.appendChild(msg);
  if (state.missed.size > 0) {
    const list = document.createElement('ul');
    list.className = 'game-pair-missed';
    words.forEach((word, i) => {
      if (!state.missed.has(i)) return;
      const li = document.createElement('li');
      const han = document.createElement('span');
      han.className = 'game-pair-han';
      han.textContent = pairCleanWord(word);
      const roman = document.createElement('span');
      roman.className = 'pinyin-text game-roman';
      roman.innerHTML = formatGamePinyinWithSandhi(pairCleanPhonetic(word), getQuestionDataVarName({ targetWord: word }));
      const meaning = document.createElement('span');
      meaning.className = 'game-pair-meaning';
      meaning.textContent = pairMeaningText(word);
      li.append(han, ' ', roman, '：', meaning);
      list.appendChild(li);
    });
    feedback.appendChild(list);
  }
  const nextBtn = document.createElement('button');
  nextBtn.className = 'game-btn game-next-btn';
  nextBtn.innerHTML = `下一題 <kbd class="kbd-shortcut" style="margin-right: 0; margin-left: 4px; padding: 1px 4px; font-size: 0.8em; opacity: 0.8">A</kbd>`;
  nextBtn.onclick = () => saveProgressAndNext('pairs');
  feedback.appendChild(nextBtn);
  scrollNextBtnFullyIntoView(nextBtn);
}

// 配對關寫進度：逐隻詞照有無配毋著過記 good／again（詞卡 |m，題型 a）；未到期个詞配著毋推 SM-2
async function savePairStageProgress(question, todayEpochDay) {
  const missed = (question.pairState && question.pairState.missed) || new Set();
  for (let i = 0; i < question.pairWords.length; i++) {
    const word = question.pairWords[i];
    const grade = missed.has(i) ? 'again' : 'good';
    const wordKey = word.progressKey.replace(/\|.$/, '|m');
    const existingProgress = await getProgress(wordKey) || {};
    const typeReps = { ...(existingProgress.typeReps || {}) };
    if (typeReps.m == null && existingProgress.reps != null) typeReps.m = existingProgress.reps;
    typeReps.a = nextTypeRepCount(typeReps.a, 0);
    const typeLastGrade = { ...(existingProgress.typeLastGrade || {}), a: grade };
    // 未到期个詞（出題時 pairDue 記 false）一擺就配著：淨記題型，毋推 SM-2；配毋著照記 again
    const notDue = Array.isArray(question.pairDue) && question.pairDue[i] === false;
    const newState = (notDue && grade === 'good' && existingProgress.due != null)
      ? existingProgress
      : computeSM2(existingProgress, grade, todayEpochDay);
    await putProgress(wordKey, { ...newState, typeReps, typeLastGrade });
  }
}

// 一局个作答數：配對關一對算一題
const questionAnswerCount = q => (q.type === 'a' ? (q.pairWords || []).length : 1);
function sessionAnswerCount(session) {
  return session.reduce((sum, q) => sum + questionAnswerCount(q), 0);
}

// 題數提示：摎結算共樣照作答數算，配對關顯示「5–9 / 18」（平哥 20261215：邊玩 14 題、結算 18 題對毋著）
function questionCounterText(session, index) {
  const start = session.slice(0, index).reduce((sum, q) => sum + questionAnswerCount(q), 0) + 1;
  const n = session[index] ? questionAnswerCount(session[index]) : 1;
  const here = n > 1 ? `${start}–${start + n - 1}` : String(start);
  return `${here} / ${sessionAnswerCount(session)}`;
}

// 庭院水滴提示：短暫浮現在畫面下方，毋擋操作
function showGardenDropHint(n) {
  const old = document.getElementById('garden-drop-hint');
  if (old) old.remove();
  const el = document.createElement('div');
  el.id = 'garden-drop-hint';
  el.setAttribute('role', 'status');
  el.textContent = '💧 庭院多 ' + n + ' 滴水，撳 💧 鈕去淋水';
  el.style.cssText = 'position:fixed;left:50%;bottom:24px;transform:translateX(-50%);z-index:10000;' +
    'padding:8px 14px;border-radius:999px;background:#1f5f99;color:#fff;font-size:.9rem;box-shadow:0 2px 8px rgba(0,0,0,.3);';
  document.body.appendChild(el);
  setTimeout(function () { el.remove(); }, 2500);
}

// errorCats：音節卡答錯時錯在哪幾類（i 聲母、n 韻腹、c 韻尾、t 聲調），記在第 10～13 格，
// 跟其他格共樣「逐項相加」同步，留給第二階段个統計頁用。
function bumpDailyStat(isCorrect, isNew, qType, dataVarName, errorCats = []) {
  try {
    const today = new Date();
    const dateStr = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
    
    // 1. 原有每日總計
    const statsObj = JSON.parse(localStorage.getItem('hakkaDailyStats') || '{}');
    const statArr = statsObj[dateStr] || [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    
    statArr[0] = (statArr[0] ?? 0) + 1;
    if (isCorrect) {
      statArr[1] = (statArr[1] ?? 0) + 1;
    }
    if (isNew) {
      statArr[3] = (statArr[3] ?? 0) + 1;
    } else {
      statArr[2] = (statArr[2] ?? 0) + 1;
    }
    
    // 第 14 格：打拼音（k）。錯誤類別佔 10～13，所以 k 排在後背；第 15 格：配對（a，一對算一題）；第 16 格：例句標詞（r）；第 17 格：字卡排序（o）
    const typeIndexMap = { 'm': 4, 'p': 5, 'd': 6, 'c': 7, 'l': 8, 's': 9, 'k': 14, 'a': 15, 'r': 16, 'o': 17 };
    const typeIndex = typeIndexMap[qType];
    if (typeIndex !== undefined) {
      statArr[typeIndex] = (statArr[typeIndex] ?? 0) + 1;
    }
    const errorIndexMap = { 'i': 10, 'n': 11, 'c': 12, 't': 13 };
    for (const cat of errorCats) {
      const errorIndex = errorIndexMap[cat];
      if (errorIndex !== undefined) statArr[errorIndex] = (statArr[errorIndex] ?? 0) + 1;
    }
    // 舊紀錄个陣列較短，中央無補著个格補 0（毋好留空格）
    for (let i = 0; i < statArr.length; i++) statArr[i] = statArr[i] ?? 0;
    
    statsObj[dateStr] = statArr;
    localStorage.setItem('hakkaDailyStats', JSON.stringify(statsObj));

    // 2. 新增每日各腔級統計
    if (dataVarName) {
      const statsByLevelObj = JSON.parse(localStorage.getItem('hakkaDailyStatsByLevel') || '{}');
      const todayByLevel = statsByLevelObj[dateStr] || {};
      const levelStatArr = todayByLevel[dataVarName] || [0, 0];
      
      levelStatArr[0] = (levelStatArr[0] ?? 0) + 1; // 答題數
      if (isCorrect) {
        levelStatArr[1] = (levelStatArr[1] ?? 0) + 1; // 答對數
      }
      todayByLevel[dataVarName] = levelStatArr;
      statsByLevelObj[dateStr] = todayByLevel;
      localStorage.setItem('hakkaDailyStatsByLevel', JSON.stringify(statsByLevelObj));
    }
  } catch (e) {
    console.warn('Failed to save daily stats', e);
  }
}

// 這一題个腔碼清單（給學習事件層記名產碎片用，毋影響主站統計 hakkaDailyStats*）：
// 資料名（例 '四基'）第一个字對 main.js 个 ACCENT_INFO 得著檔腔；教典（例 '教典海'）腔字在第三个字。
// 認證四縣詞个詞目含【】（南四縣詞／音）再加 na；教典有獨立个南四縣詞庫，毋加（摎 main.js 个 getWordAudioDialectAttrs 共樣）。
// 對毋著腔就回空陣列（答題照常，毋給名產）。
function getQuestionDialects(question) {
  try {
    const varName = getQuestionDataVarName(question) || '';
    const isGip = varName.startsWith('教典');
    const accent = (typeof ACCENT_INFO !== 'undefined') ? ACCENT_INFO[varName.charAt(isGip ? 2 : 0)] : null;
    if (!accent || !accent.檔腔) return [];
    const list = [accent.檔腔];
    const word = (question && question.targetWord && question.targetWord.客家語) || '';
    if (!isGip && accent.檔腔 === 'si' && word.indexOf('【') >= 0) list.push('na');
    return list;
  } catch (e) { return []; }
}

async function handleAnswer(selectedOption, btnElement) {
  const question = currentSession[currentQuestionIndex];
  if (question.answered) return;
  let isCorrect = false;
  let correctText = '';
  let spellResult = null;
  
  const qVariants = (typeof getLineVariants === 'function') ? getLineVariants(question.targetWord) : null;
  const cleanWord = question.cleanWord || (qVariants ? qVariants.cleanWord : question.targetWord.客家語);
  const cleanPhonetic = question.cleanPhonetic || (qVariants ? qVariants.cleanPhonetic : (question.targetWord.客語標音_顯示 || question.targetWord.標音));

  if (question.type === 'p') {
    correctText = question.targetWord.客語標音_顯示 || question.targetWord.標音;
    isCorrect = selectedOption === correctText;
  } else if (question.type === 's') {
    correctText = question.correctHpp;
    // 組音節題交來个係組好个數字調音節
    isCorrect = question.compose ? selectedOption === question.targetSyllable : selectedOption === correctText;
  } else if (question.type === 'k') {
    spellResult = checkSpellingAnswer(question.targetWord, selectedOption);
    if (spellResult.malformed) {
      // 格式毋著（無數字調、有別个字元）：毋算分，請佢改
      const hint = document.querySelector('.game-spelling-hint');
      if (hint) hint.textContent = '拼音裡肚有毋係字母、調符抑係數字个字，改好再對一擺。';
      return;
    }
    correctText = spellResult.closest;
    isCorrect = spellResult.ok;
  } else if (question.type === 'd') {
    correctText = question.targetWord.客家語;
    isCorrect = selectedOption === correctText;
  } else if (question.type === 'c') {
    correctText = question.clozeTarget;
    isCorrect = selectedOption === correctText;
  } else if (question.type === 'l') {
    correctText = question.targetWord.客家語;
    isCorrect = selectedOption === correctText;
  } else if (question.type === 'o') {
    correctText = (question.orderCards || []).join('');
    isCorrect = checkSentenceOrder(question, (question.orderPlaced || []).map(i => question.orderCards[i]));
  } else {
    correctText = question.targetWord.華語詞義;
    isCorrect = selectedOption === correctText;
  }
  
  if (typeof trackEvent === 'function') {
    trackEvent('answer', 'Game', isCorrect ? 'correct' : 'wrong');
  }
  
  // 音節卡：記下答對無（存進度時用）；答錯就比對揀著个音節，看錯在哪幾類
  question.answeredCorrectly = isCorrect;
  question.answered = true;
  let errorCats = [];
  if (question.type === 's' && question.compose) {
    if (!isCorrect) errorCats = COMPOSE_CATS.filter(cat => (question.composeChoice || {})[cat] !== question.compose.correct[cat]);
  } else if (question.type === 's' && !isCorrect && question.optionSyllables && question.optionSyllables[selectedOption]) {
    // 韻尾題个干擾項會連母音、調值一下換，一律記韻尾；其他照揀著个選項判斷
    errorCats = question.syllableType === 'c'
      ? [question.syllableType]
      : diffSyllableCategories(question.targetSyllable, question.optionSyllables[selectedOption]);
  }
  // 音節卡出个詞全係學過个，新音節毋算「新詞」
  const countsAsNewWord = question.isNew && question.type !== 's';
  bumpDailyStat(isCorrect, countsAsNewWord, question.type, getQuestionDataVarName(question), errorCats);
  // 學習事件層：答題事件帶腔別（庭院按腔記名產碎片）；失敗毋影響答題
  if (window.guardenLearnEvents && typeof window.guardenLearnEvents.noteAnswer === 'function') {
    try { window.guardenLearnEvents.noteAnswer(getQuestionDialects(question)); } catch (e) { console.warn('guarden answer event failed', e); }
  }
  // 庭院：答題換水滴（由 hakkaDailyStats 推算，冪等）；有新水滴就在回饋區提示
  if (window.hakfaGarden) {
    try {
      const gainedDrops = window.hakfaGarden.onStatsChanged();
      if (gainedDrops > 0) showGardenDropHint(gainedDrops);
    } catch (e) { console.warn('garden sync failed', e); }
  }
  
  const options = document.querySelectorAll('.game-option-btn');
  options.forEach(btn => btn.disabled = true); // Disable all options
  if (question.type === 's' && question.compose) markComposeResult(question);
  if (question.type === 'o') markSentenceOrderResult(question);
  if (question.type === 'k') {
    const input = document.querySelector('.game-spelling-input');
    if (input) {
      input.disabled = true;
      input.classList.add(isCorrect ? 'correct' : 'wrong');
      input.blur(); // 放開焦點，Q／W／E、A 快捷鍵正用得
    }
    document.querySelectorAll('.game-spelling-submit').forEach(b => { b.disabled = true; });
  }

  const feedback = document.getElementById('game-feedback');
  feedback.style.display = 'block';
  feedback.innerHTML = ''; // clear previous
  
  const replayAudioPromise = currentQuestionAudioPromise.then(() => {
    // 音節題、打拼音題答了也播例句（平哥 R6）；詞音題、克漏字照舊播詞
    if (question.type === 'c' || question.type === 'p') {
      return playCurrentQuestionAudio();
    } else {
      const sentenceAudioUrl = gameSentenceAudioUrl(question.targetWord);
      if (sentenceAudioUrl) {
        return playCurrentSentenceAudio();
      } else {
        return playCurrentQuestionAudio();
      }
    }
  });

  const hasVariants = !!(qVariants && qVariants.hasVariants && typeof buildVariantsElement === 'function');

  if (isCorrect) {
    btnElement.classList.add('correct');
    feedback.className = 'game-feedback correct';
    score++;
    
    const msg = document.createElement('div');
    if (question.type === 'r') {
      msg.innerHTML = `著！（你覺著這題會難無：）${readWordFeedbackHtml(question)}`;
    } else if (question.type === 'o') {
      msg.innerHTML = `著！（你覺著這題會難無：）${sentenceOrderAnswerHtml(question)}`;
    } else if (question.type === 'd' || question.type === 'c') {
      const dialectName = getQuestionDataVarName(question);
      const feedbackPinyinCompact = (hasVariants && typeof buildVariantsCompactHTML === 'function')
        ? buildVariantsCompactHTML(question.targetWord.客家語, question.targetWord.客語標音_顯示 || question.targetWord.標音, dialectName, { part: 'phonetic', sandhi: true })
        : null;
      if (feedbackPinyinCompact) {
        msg.innerHTML = `著！（你覺著這題會難無：）<div class="game-feedback-variants" style="margin-top: 8px;">${feedbackPinyinCompact}</div>`;
      } else {
        const rawPhonetic = question.targetWord.客語標音_顯示 || question.targetWord.標音;
        const pinyinHtml = formatGamePinyinWithSandhi(rawPhonetic, dialectName);
        msg.innerHTML = `著！（你覺著這題會難無：）<div style="margin-top: 8px; font-size: 0.9em; opacity: 0.9;">拼音：<span class="pinyin-text">${pinyinHtml}</span></div>`;
      }
    } else if (question.type === 'k') {
      msg.innerHTML = `著！（你覺著這題會難無：）${spellingFeedbackHtml(question, spellResult)}`;
    } else {
      msg.textContent = '著！（你覺著這題會難無：）';
    }
    msg.style.marginBottom = '10px';
    feedback.appendChild(msg);
    
    const evalContainer = document.createElement('div');
    evalContainer.style.display = 'flex';
    evalContainer.style.flexWrap = 'wrap';
    evalContainer.style.gap = '10px';
    evalContainer.style.marginTop = '10px';
    
    const createEvalBtn = (text, color, result, shortcut) => {
      const b = document.createElement('button');
      b.className = 'game-btn game-eval-btn';
      b.style.backgroundColor = color;
      b.style.flex = '1 1 auto';
      b.innerHTML = `${text} <kbd class="kbd-shortcut" style="margin-right: 0; margin-left: 4px; padding: 1px 4px; font-size: 0.8em; opacity: 0.8">${shortcut}</kbd>`;
      b.onclick = () => saveProgressAndNext(result);
      return b;
    };
    
    evalContainer.appendChild(createEvalBtn('困難', '#ffc107', 'hard', 'Q'));
    evalContainer.appendChild(createEvalBtn('普通', '#28a745', 'good', 'W'));
    // 音節卡若只有兩個選項，猜中機會太大，答對最多記 good（不給 easy）
    if (!(question.type === 's' && !question.compose && question.options.length <= 2)) {
      evalContainer.appendChild(createEvalBtn('簡單', '#007bff', 'easy', 'E'));
    }
    
    feedback.appendChild(evalContainer);
    if (question.type === 's') appendSyllableFeedback(feedback, question);
    
    appendSentenceUI(feedback, question);
  } else {
    btnElement.classList.add('wrong');
    feedback.className = 'game-feedback wrong';
    
    // Highlight correct answer
    options.forEach(btn => {
      if (btn.dataset.option === correctText) {
        btn.classList.add('correct');
        if (question.type === 'p' || question.type === 's') {
          const kbdMatch = btn.innerHTML.match(/<kbd[^>]*>.*?<\/kbd>/);
          const kbdHTML = kbdMatch ? kbdMatch[0] : '';
          const pinyinCompact = question.type === 'p' && typeof buildVariantsCompactHTML === 'function'
            ? buildVariantsCompactHTML('', correctText, getQuestionDataVarName(question), { part: 'phonetic', sandhi: true })
            : null;
          if (pinyinCompact) {
            btn.innerHTML = `${kbdHTML} ${pinyinCompact}`;
          } else {
            btn.innerHTML = `${kbdHTML} <span class="pinyin-text">${pinyinDiffHtml(question, selectedOption, correctText)}</span>`;
          }
        }
      }
    });
    
    const msg = document.createElement('div');
    if (question.type === 'k') {
      msg.innerHTML = `毋著。${spellingFeedbackHtml(question, spellResult)}`;
    } else if (question.type === 'p' || question.type === 's') {
      const pinyinCompact = question.type === 'p' && typeof buildVariantsCompactHTML === 'function'
        ? buildVariantsCompactHTML('', correctText, getQuestionDataVarName(question), { part: 'phonetic', sandhi: true })
        : null;
      // 組音節題交來个係數字調，先轉做顯示用 HPP 正比對
      const chosenHpp = question.compose ? numericSyllableToHpp(selectedOption, question.dialectChar) : selectedOption;
      if (pinyinCompact) {
        msg.innerHTML = `毋著。正確答案係：${pinyinCompact}`;
      } else {
        msg.innerHTML = `毋著。正確答案係：<span class="pinyin-text">${pinyinDiffHtml(question, chosenHpp, correctText)}</span>`;
      }
    } else if (question.type === 'd' || question.type === 'c') {
      const wordCompact = typeof buildVariantsCompactHTML === 'function'
        ? buildVariantsCompactHTML(correctText, '', getQuestionDataVarName(question), { part: 'word' })
        : null;
      const displayCorrectWord = wordCompact || `<span style="font-family: var(--title-font); font-size: 1.2em;">${correctText}</span>`;
      const dialectName = getQuestionDataVarName(question);
      const feedbackPinyinCompact = (hasVariants && typeof buildVariantsCompactHTML === 'function')
        ? buildVariantsCompactHTML(question.targetWord.客家語, question.targetWord.客語標音_顯示 || question.targetWord.標音, dialectName, { part: 'phonetic', sandhi: true })
        : null;
      if (feedbackPinyinCompact) {
        msg.innerHTML = `毋著。正確答案係：${displayCorrectWord}<div class="game-feedback-variants" style="margin-top: 8px;">${feedbackPinyinCompact}</div>`;
      } else {
        const rawPhonetic = question.targetWord.客語標音_顯示 || question.targetWord.標音;
        const pinyinHtml = formatGamePinyinWithSandhi(rawPhonetic, dialectName);
        msg.innerHTML = `毋著。正確答案係：${displayCorrectWord}<div style="margin-top: 8px; font-size: 0.9em; opacity: 0.9;">拼音：<span class="pinyin-text">${pinyinHtml}</span></div>`;
      }
    } else if (question.type === 'r') {
      msg.textContent = `毋著。正確答案係：${correctText}`;
      msg.insertAdjacentHTML('beforeend', readWordFeedbackHtml(question));
    } else if (question.type === 'o') {
      msg.innerHTML = `毋著。正確个句仔係：${sentenceOrderAnswerHtml(question)}`;
    } else {
      msg.textContent = `毋著。正確答案係：${correctText}`;
    }
    msg.style.marginBottom = '10px';
    feedback.appendChild(msg);

    if (question.type === 's') appendSyllableFeedback(feedback, question);
    
    appendSentenceUI(feedback, question);
    
    const nextBtn = document.createElement('button');
    nextBtn.className = 'game-btn game-next-btn';
    nextBtn.innerHTML = `下一題 <kbd class="kbd-shortcut" style="margin-right: 0; margin-left: 4px; padding: 1px 4px; font-size: 0.8em; opacity: 0.8">A</kbd>`;
    const wrongGrade = (question.type === 's' && question.syllableType === 'x' && question.isNewCarrierChar) ? 'hard' : 'again';
    nextBtn.onclick = () => saveProgressAndNext(wrongGrade);
    feedback.appendChild(nextBtn);
  }

  // 自動捲動到評估區，讓評估區保持在上緣。
  // 答錯時提示區（例句羅馬字等）常常忒長，改捲到「下一題」鈕歸隻完全出現、下背還留一息仔空，毋使自家再往下滑（平哥 20261214）
  const wrongNextBtn = feedback.querySelector('.game-next-btn');
  if (wrongNextBtn) {
    scrollNextBtnFullyIntoView(wrongNextBtn);
  } else {
    feedback.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

// 捲到「下一題」鈕歸隻看得著，下背留 NEXT_BTN_BOTTOM_GAP 個 px。
// 先排版好正量，過一下仔再量一擺（例句羅馬字、圖片等可能後來正撐高），還係無全出現就再捲。
const NEXT_BTN_BOTTOM_GAP = 24;
function findScrollParent(el) {
  for (let p = el.parentElement; p; p = p.parentElement) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p;
  }
  return null;
}
function scrollNextBtnFullyIntoView(btn, attempt = 0) {
  requestAnimationFrame(() => {
    if (!btn.isConnected) return;
    const scroller = findScrollParent(btn);
    const btnRect = btn.getBoundingClientRect();
    let viewTop = 0;
    let viewBottom = window.visualViewport ? window.visualViewport.height : window.innerHeight;
    if (scroller) {
      const r = scroller.getBoundingClientRect();
      viewTop = Math.max(viewTop, r.top);
      viewBottom = Math.min(viewBottom, r.bottom);
    }
    const overflow = btnRect.bottom + NEXT_BTN_BOTTOM_GAP - viewBottom;
    if (overflow > 1) {
      if (scroller) scroller.scrollBy({ top: overflow, behavior: 'smooth' });
      else window.scrollBy({ top: overflow, behavior: 'smooth' });
    } else if (btnRect.top < viewTop) {
      // 鈕在頂高看毋著（少見），就捲到佢上緣
      const up = btnRect.top - viewTop - NEXT_BTN_BOTTOM_GAP;
      if (scroller) scroller.scrollBy({ top: up, behavior: 'smooth' });
      else window.scrollBy({ top: up, behavior: 'smooth' });
    }
    if (attempt < 1) setTimeout(() => scrollNextBtnFullyIntoView(btn, attempt + 1), 700);
  });
}

async function saveProgressAndNext(lastResult) {
  if (typeof trackEvent === 'function') {
    trackEvent('grade', 'Game', lastResult);
  }

  const question = currentSession[currentQuestionIndex];
  const todayEpochDay = Math.floor(Date.now() / 86400000);

  if (question.type === 'a') {
    await savePairStageProgress(question, todayEpochDay);
    currentQuestionIndex++;
    renderQuestion();
    return;
  }

  if (question.type === 's') {
    const sKey = question.progressKey;
    const existingProgress = await getProgress(sKey) || {};
    const typeReps = { ...(existingProgress.typeReps || {}) };
    // 淨答對正加次數。混合題新同音字答錯會記 hard，但毋算答對。
    if (question.answeredCorrectly) {
      typeReps[question.syllableType] = (typeReps[question.syllableType] || 0) + 1;
    }
    const typeLastGrade = { ...(existingProgress.typeLastGrade || {}) };
    typeLastGrade[question.syllableType] = lastResult;

    let seenChars = existingProgress.seenChars || '';
    if (question.targetChar && !seenChars.includes(question.targetChar)) {
      seenChars += question.targetChar;
    }

    // 混合題新同音字答毋著：記 hard 做紀錄，但進度毋照 SM-2 hard 算（見 srs.js computeSyllableSoftMiss）
    const softMiss = !question.answeredCorrectly
      && question.syllableType === 'x'
      && question.isNewCarrierChar;
    const newState = softMiss
      ? computeSyllableSoftMiss(existingProgress, todayEpochDay)
      : computeSM2(existingProgress, lastResult, todayEpochDay);
    await putProgress(sKey, { ...newState, typeReps, typeLastGrade, seenChars });

    currentQuestionIndex++;
    renderQuestion();
    return;
  }

  // 一詞一卡：進度一律寫回詞卡（|m key），題型只影響 typeReps 計數。
  const wordKey = question.targetWord.progressKey.replace(/\|.$/, '|m');
  const existingProgress = await getProgress(wordKey) || {};

  // typeReps：這次用的形式 +1
  const typeReps = { ...(existingProgress.typeReps || {}) };
  if (typeReps.m == null && existingProgress.reps != null) {
    typeReps.m = existingProgress.reps; // 舊詞卡首次補上 |m 歷史次數
  }
  // 新題型補到最低次數：比這詞其他題型最低个次數還少，先補上再 +1（question-gen.js getTypeRepFloor）
  typeReps[question.type] = nextTypeRepCount(typeReps[question.type], question.typeRepFloor);

  // typeLastGrade：記錄各題型最後一次的評分，用於出題時打破 typeReps 同分平手
  const typeLastGrade = { ...(existingProgress.typeLastGrade || {}) };
  typeLastGrade[question.type] = lastResult;

  if (question.isPlanting && lastResult !== 'again') {
    // 種植連發題答對：只記 typeReps，不推進 SM-2（避免同日兩次曝光雙重加速排程）
    await putProgress(wordKey, { ...existingProgress, typeReps, typeLastGrade });
  } else {
    const newState = computeSM2(existingProgress, lastResult, todayEpochDay);
    await putProgress(wordKey, { ...newState, typeReps, typeLastGrade });
  }

  currentQuestionIndex++;
  renderQuestion();
}

function playCurrentQuestionAudio() {
  // modal 已關就別播——擋掉「關閉時第一遍還在放、鏈上的第二遍才要觸發」的漏網音效
  const gameModal = document.getElementById('gameModal');
  if (!gameModal || gameModal.style.display === 'none') return Promise.resolve();
  const question = currentSession[currentQuestionIndex];
  if (!question) return Promise.resolve();

  const targetWord = question.targetWord;
  // Use existing constructWordAudioUrl logic from main.js
  // 認證、教典分開算來源名；教典另外對照實測缺漏名單（gameWordAudioUrl，見 question-gen.js）
  const audioUrl = gameWordAudioUrl(targetWord);
  
  if (audioUrl) {
    const finalUrl = applyAudioProxy(audioUrl);
    const audio = new Audio(finalUrl);
    currentGameAudioElements.push(audio);
    
    const audioBtn = document.getElementById('game-play-audio-btn');
    audioBtn.style.display = 'inline-block';
    
    // Animate button
    audioBtn.classList.add('playing');
    
    return new Promise(resolve => {
      audio.onended = () => {
        audioBtn.classList.remove('playing');
        resolve();
      };
      audio.onerror = () => {
        audioBtn.classList.remove('playing');
        resolve();
      };
      audio.play().catch(e => {
        console.error("Audio playback failed:", e);
        audioBtn.classList.remove('playing');
        resolve();
      });
    });
  }
  return Promise.resolve();
}

function appendSentenceUI(feedback, question) {
  const sentenceTextValue = question.targetWord.例句 ? question.targetWord.例句.trim() : '';
  if (sentenceTextValue && sentenceTextValue !== '-') {
    const sentenceDisplay = document.createElement('div');
    sentenceDisplay.className = 'game-sentence-display';
    
    const sentenceText = document.createElement('div');
    const dialectName = getQuestionDataVarName(question);
    const formatHakkaSentence = (text) => {
      if (!text) return '';
      const formatted = text.replace(/"/g, '').replace(/\n/g, '<br>');
      return typeof formatSentenceVariants === 'function' ? formatSentenceVariants(formatted, dialectName) : formatted;
    };
    const formatTranslation = (text) => {
      if (!text) return '';
      return text.replace(/"/g, '').replace(/\n/g, '<br>');
    };
    const hakkaText = `<span class="sentence" style="font-size: 1.1em;">${formatHakkaSentence(question.targetWord.例句)}</span>`;
    
    const audioUrl = gameSentenceAudioUrl(question.targetWord);
    const hasAudio = !!audioUrl;
    
    let sentenceAudioBtn = null;
    if (hasAudio) {
      sentenceAudioBtn = document.createElement('button');
      sentenceAudioBtn.innerHTML = '<i class="fas fa-volume-up"></i>';
      sentenceAudioBtn.className = 'game-btn';
      sentenceAudioBtn.style.marginLeft = '10px';
      sentenceAudioBtn.style.backgroundColor = 'var(--primary-color)';
      sentenceAudioBtn.style.color = '#fff';
      sentenceAudioBtn.style.padding = '2px 8px';
      sentenceAudioBtn.style.fontSize = '0.9em';
      
      sentenceAudioBtn.onclick = (e) => {
        e.stopPropagation();
        playCurrentSentenceAudio(sentenceAudioBtn);
      };
    }

    const headLine = document.createElement('div');
    headLine.innerHTML = `<strong>例句：</strong>`;
    if (sentenceAudioBtn) {
      headLine.appendChild(sentenceAudioBtn);
    }
    sentenceText.appendChild(headLine);

    const romaineSlot = document.createElement('div');
    romaineSlot.className = 'game-sentence-romaine-slot';
    romaineSlot.innerHTML = hakkaText;
    sentenceText.appendChild(romaineSlot);

    const translationTextValue = question.targetWord.翻譯 ? question.targetWord.翻譯.trim() : '';
    let transSlot = null;
    if (translationTextValue && translationTextValue !== '-') {
      transSlot = document.createElement('div');
      transSlot.className = 'game-sentence-trans-slot';
      transSlot.innerHTML = `<strong>翻譯：</strong> ${formatTranslation(question.targetWord.翻譯)}`;
      sentenceText.appendChild(transSlot);
    }

    if (window.romaineTableOverlay && typeof window.romaineTableOverlay.renderSentenceOverlay === 'function') {
      const rawLines = sentenceTextValue
        .replace(/"/g, '')
        .replace(/\r/g, '')
        .split(/<br\s*\/?>|\n/i)
        .map((s) => s.replace(/^(例|例如)\s*[：:]\s*/, '').trim())
        .filter(Boolean);
      const plainTmp = document.createElement('div');
      const hanLines = rawLines.map((s) => formatHakkaSentence(s));
      const sentText = hanLines
        .map((h) => {
          plainTmp.innerHTML = h;
          return (plainTmp.textContent || '').trim();
        })
        .join('\n')
        .trim();
      const transLines = translationTextValue && translationTextValue !== '-'
        ? translationTextValue.replace(/"/g, '').replace(/\r/g, '').split(/<br\s*\/?>|\n/i).map((s) => s.trim()).filter(Boolean)
        : [];
      const qFull = typeof getFullLevelName === 'function' ? getFullLevelName(dialectName) : dialectName;
      const lvlMatch = qFull.match(/(基礎級|初級|中級|中高級|高級|外來)/);
      const qDataVar = question.targetWord.dataVarName || getQuestionDataVarName(question) || '';
      const qSourceType = (question.targetWord.source === 'gip' || qDataVar.startsWith('教典'))
        ? 'gip'
        : ((lvlMatch && lvlMatch[1] === '外來') ? 'loanwords' : 'cert');
      window.romaineTableOverlay
        .renderSentenceOverlay({
          han: sentText,
          hanLines,
          transLines,
          dialect: qFull,
          level: lvlMatch ? lvlMatch[1] : '',
          rowId: question.targetWord.編號 || question.targetWord.序號 || '',
          sourceType: qSourceType,
          word: question.targetWord.客家語 || '',
          includeEditBtn: false,
        })
        .then((res) => {
          if (!res || !res.container) return;
          romaineSlot.innerHTML = '';
          romaineSlot.appendChild(res.container);
          if (res.interleaveTrans && transSlot) {
            transSlot.style.display = 'none';
          }
        });
    }
    
    sentenceDisplay.appendChild(sentenceText);

    const sentenceBtn = document.createElement('button');
    sentenceBtn.className = 'game-btn game-sentence-btn';
    sentenceBtn.style.backgroundColor = 'var(--text-light)';
    sentenceBtn.style.color = '#fff';
    sentenceBtn.style.marginRight = '10px';
    sentenceBtn.style.marginBottom = '10px';
    sentenceBtn.innerHTML = `看例句 <kbd class="kbd-shortcut" style="margin-right: 0; margin-left: 4px; padding: 1px 4px; font-size: 0.8em; opacity: 0.8">R</kbd>`;
    sentenceBtn.onclick = () => {
      sentenceDisplay.style.display = 'block';
      sentenceBtn.style.display = 'none';
      if (typeof trackEvent === 'function') {
        trackEvent('view_example', 'Game', getQuestionDataVarName(question));
      }
      if (hasAudio) {
        playCurrentSentenceAudio(sentenceAudioBtn);
      }
    };
    
    feedback.appendChild(sentenceBtn);
    
    const autoOpen = document.getElementById('gameAutoOpenSentence')?.checked;
    if (autoOpen) {
      sentenceDisplay.style.display = 'block';
      sentenceBtn.style.display = 'none';
    }
    feedback.appendChild(sentenceDisplay);
  }
}

function playCurrentSentenceAudio(btnEl) {
  // modal 已關就別播（同 playCurrentQuestionAudio；克漏字/聽力連放兩遍尤其需要）
  const gameModal = document.getElementById('gameModal');
  if (!gameModal || gameModal.style.display === 'none') return Promise.resolve();
  const question = currentSession[currentQuestionIndex];
  if (!question) return Promise.resolve();

  const targetWord = question.targetWord;
  // constructSentenceAudioUrl expects (lineData, fullSourceName)
  // We construct fullSourceName like 'cert四基'
  // But wait, getWordsForDialectAndLevel returns dataVarName like '四基'
  // and we know it's cert if we're in the game mode (which only uses cert so far)
  // 20261203：教典題目另外算來源名（gameSentenceAudioUrl，見 question-gen.js），毋好當做認證詞去算認證例句網址
  const audioUrl = gameSentenceAudioUrl(targetWord);
  
  if (audioUrl) {
    const finalUrl = applyAudioProxy(audioUrl);
    const audio = new Audio(finalUrl);
    currentGameAudioElements.push(audio);
    
    if (btnEl) {
      btnEl.classList.add('playing');
      btnEl.style.opacity = '0.7';
    } else {
      const audioBtn = document.getElementById('game-play-audio-btn');
      if (audioBtn) {
        audioBtn.style.display = 'inline-block';
        audioBtn.classList.add('playing');
      }
    }
    
    if (typeof trackEvent === 'function') {
      trackEvent('play_sentence_audio', 'Game', getQuestionDataVarName(question));
    }
    
    return new Promise(resolve => {
      audio.onended = () => {
        if (btnEl) {
          btnEl.classList.remove('playing');
          btnEl.style.opacity = '1';
        } else {
          const audioBtn = document.getElementById('game-play-audio-btn');
          if (audioBtn) audioBtn.classList.remove('playing');
        }
        resolve();
      };
      
      audio.onerror = () => {
        if (btnEl) {
          btnEl.classList.remove('playing');
          btnEl.style.opacity = '1';
        } else {
          const audioBtn = document.getElementById('game-play-audio-btn');
          if (audioBtn) audioBtn.classList.remove('playing');
        }
        resolve();
      };
      
      audio.play().catch(e => {
        console.error("Sentence audio playback failed:", e);
        if (btnEl) {
          btnEl.classList.remove('playing');
          btnEl.style.opacity = '1';
        } else {
          const audioBtn = document.getElementById('game-play-audio-btn');
          if (audioBtn) audioBtn.classList.remove('playing');
        }
        resolve();
      });
    });
  }
  return Promise.resolve();
}

function playAwesomeAudio(targetVarName) {
  if (typeof constructWordAudioUrl !== 'function') return;

  const dialects = ['四', '海', '大', '平', '安'];
  let code = '';

  if (targetVarName && targetVarName !== 'ALL_OVERDUE') {
    // 教典（教典四、教典南…）取腔字；南四縣用四縣个「湛斗」
    code = String(targetVarName).startsWith('教典') ? String(targetVarName).charAt(2) : targetVarName.charAt(0);
    if (code === '南') code = '四';
  } else if (typeof gameActiveDialect === 'string' && gameActiveDialect !== '跨腔級') {
    if (typeof getDialectCode === 'function') {
      code = getDialectCode(gameActiveDialect);
    }
  }

  if (!dialects.includes(code)) {
    code = dialects[Math.floor(Math.random() * dialects.length)];
  }

  // 動態切換結算標題：詔安腔為「仁仁！」，其他腔為「湛斗！」
  const resultTitleElem = document.getElementById('gameResultTitle');
  if (resultTitleElem) {
    resultTitleElem.textContent = (code === '安') ? '仁仁！' : '湛斗！';
  }

  const fullSourceName = `cert${code}高`;
  const lineData = { 編號: '8-509', 分類: '8抽象概念與形容' };
  const rawUrl = constructWordAudioUrl(lineData, fullSourceName);

  if (rawUrl) {
    const audioUrl = typeof applyAudioProxy === 'function' ? applyAudioProxy(rawUrl) : rawUrl;
    const audio = new Audio(audioUrl);
    audio.play().catch(e => {
      console.info('Auto-play awesome audio prevented by browser policy:', e);
    });
  }
}

function endSession() {
  showGameView('result');
  document.getElementById('game-final-score').textContent = score;
  // 配對關一對算一題（sessionAnswerCount）
  const total = sessionAnswerCount(currentSession);
  const totalElem = document.getElementById('game-total-questions');
  if (totalElem) totalElem.textContent = total;

  // 本局組成：複習 vs 新進度（isNew）＋答對率
  const newCount = currentSession.filter(q => q.isNew).length;
  const reviewCount = total - newCount;
  const acc = total > 0 ? Math.round((score / total) * 100) : 0;
  const breakdown = document.getElementById('game-session-breakdown');
  if (breakdown) breakdown.innerHTML = renderSessionBreakdown(reviewCount, newCount, acc);

  // 播放「湛斗/8-509」高級慶祝音檔
  playAwesomeAudio(gameActiveDataVarName);

  // 點擊阿翠妹可重播「湛斗」音檔
  const thumbupImg = document.querySelector('.result-thumbup-full-img');
  if (thumbupImg) {
    thumbupImg.title = '點擊聽「湛斗」語音';
    thumbupImg.onclick = () => playAwesomeAudio(gameActiveDataVarName);
  }

  if (typeof trackEvent === 'function') {
    trackEvent('complete_session', 'Game', `${gameActiveDataVarName}_${score}/${total}`);
  }

  // 自動捲動到結果畫面最上方 (為了窄版螢幕體驗，讓阿翠妹的鼓勵能正常顯示)
  const resultView = document.getElementById('game-result-view');
  if (resultView) {
    resultView.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

function renderDueSummaryCard() {
  const today = Math.floor(Date.now() / 86400000);
  let todayDue = 0;
  let tomorrowDue = 0;

  if (typeof computeSrsSnapshot === 'function') {
    const { forecast } = computeSrsSnapshot(today);
    todayDue = forecast[0] || 0;
    tomorrowDue = forecast[1] || 0;
  } else {
    const dataStr = localStorage.getItem('hakkaLearningProgress');
    if (dataStr) {
      try {
        const data = JSON.parse(dataStr);
        for (const key in data) {
          if (!key.endsWith('|m')) continue;
          const arr = data[key];
          if (!Array.isArray(arr)) continue;
          const due = arr[3];
          if (due == null) continue;
          const delta = due - today;
          if (delta <= 0) todayDue++;
          else if (delta === 1) tomorrowDue++;
        }
      } catch (e) {}
    }
  }

  const line1 = todayDue > 0
    ? `今晡日還有 <b>${todayDue}</b> 題到期`
    : `今晡日都復習忒吔！`;

  const line2 = `天光日會有 <b>${tomorrowDue}</b> 題到期`;

  return `
    <div class="result-due-card">
      <div class="due-text-main">${line1}</div>
      <div class="due-text-sub">${line2}</div>
    </div>
  `;
}

function renderSessionBreakdown(reviewCount, newCount, acc) {
  const total = reviewCount + newCount || 1;
  const reviewPct = reviewCount / total * 100;
  const dueCardHtml = renderDueSummaryCard();
  return `
    <div style="display:flex; justify-content:space-between; font-size:0.85rem; margin:14px 0 4px;">
      <span style="color:#3b82f6;">🔁 複習 ${reviewCount}</span>
      <span style="color:#22c55e;">🌱 新進度 ${newCount}</span>
    </div>
    <div style="display:flex; height:20px; border-radius:10px; overflow:hidden; background:rgba(128,128,128,0.15);">
      <div style="width:${reviewPct}%; background:#3b82f6;" title="複習 ${reviewCount}"></div>
      <div style="width:${100 - reviewPct}%; background:#22c55e;" title="新進度 ${newCount}"></div>
    </div>
    <div style="text-align:center; margin-top:10px; font-size:1rem;">
      本局答對率 <b style="font-size:1.3rem; color:${acc >= 80 ? '#22c55e' : acc >= 50 ? '#f59e0b' : '#dc3545'};">${acc}%</b>
      <span style="color:var(--text-muted,#666);">（${total} 題）</span>
    </div>
    ${dueCardHtml}`;
}

// Hook into existing initializeAppUI or run when DOM is loaded
document.addEventListener('DOMContentLoaded', initGameUI);

// --- 戰績面板與 Streak 邏輯 ---

function getLocalYMD() {
  const d = new Date();
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

function calculateStreak(stats) {
  if (!stats || Object.keys(stats).length === 0) return 0;
  
  const dates = Object.keys(stats).sort().reverse();
  const todayStr = getLocalYMD();
  
  const d = new Date();
  d.setDate(d.getDate() - 1);
  const yesterdayStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  
  let streak = 0;
  let currentCheckDateStr = dates[0] === todayStr ? todayStr : yesterdayStr;
  
  if (dates[0] !== todayStr && dates[0] !== yesterdayStr) {
    return 0; // 最新紀錄早於昨天，代表中斷
  }

  const checkDate = new Date(currentCheckDateStr + 'T00:00:00');

  for (let i = 0; i < dates.length; i++) {
    const dStr = checkDate.getFullYear() + '-' + String(checkDate.getMonth() + 1).padStart(2, '0') + '-' + String(checkDate.getDate()).padStart(2, '0');
    if (stats[dStr]) {
      streak++;
      checkDate.setDate(checkDate.getDate() - 1);
    } else {
      break;
    }
  }
  
  return streak;
}

function aggregateStats(startDateStr, endDateStr) {
  const stats = JSON.parse(localStorage.getItem('hakkaDailyStats') || '{}');
  const levelStats = JSON.parse(localStorage.getItem('hakkaDailyStatsByLevel') || '{}');
  
  const res = { correct: 0, wrong: 0, types: {}, levels: {} };
  
  // bumpDailyStat 存的陣列格式：[total, correct, reviews, new, m, p, d, c, l, s, 錯聲母, 錯韻腹, 錯韻尾, 錯聲調, k, a, r, o]
  // 索引對照：0=總題數, 1=正確數, 2=複習數, 3=新詞數, 4=m次, 5=p次, 6=d次, 7=c次, 8=l次, 9=s次, 14=k（打拼音）次, 15=a（配對，一對算一次）, 16=r（例句標詞）次, 17=o（字卡排序）次
  const typeIndexMap = { 'm': 4, 'p': 5, 'd': 6, 'c': 7, 'l': 8, 's': 9, 'k': 14, 'a': 15, 'r': 16, 'o': 17 };
  ['m', 'p', 'd', 'c', 'l', 's', 'k', 'a', 'r', 'o'].forEach(t => { res.types[t] = { correct: 0, wrong: 0 }; });
  
  for (const [date, dayStats] of Object.entries(stats)) {
    if ((!startDateStr || date >= startDateStr) && (!endDateStr || date <= endDateStr)) {
      if (Array.isArray(dayStats)) {
        // 陣列格式：[total, correct, reviews, new, m, p, d, c, l]
        const dayTotal = dayStats[0] || 0;
        const dayCorrect = dayStats[1] || 0;
        const dayWrong = dayTotal - dayCorrect;
        res.correct += dayCorrect;
        res.wrong += dayWrong;
        
        // 各題型只有「次數」，沒有「對錯」分開記（bumpDailyStat 只記該題型被答幾次）。
        // 所以這裡先把題型次數記到 correct，未來若需要分開再擴充。
        for (const [t, idx] of Object.entries(typeIndexMap)) {
          const typeCount = dayStats[idx] || 0;
          if (typeCount > 0) {
            // 以比例推估各題型的正確數
            const ratio = dayTotal > 0 ? dayCorrect / dayTotal : 0;
            res.types[t].correct += Math.round(typeCount * ratio);
            res.types[t].wrong += typeCount - Math.round(typeCount * ratio);
          }
        }
      } else if (typeof dayStats === 'object') {
        // 萬一有舊格式物件資料的兼容
        for (const [type, ts] of Object.entries(dayStats)) {
          if (!res.types[type]) res.types[type] = { correct: 0, wrong: 0 };
          res.types[type].correct += ts.correct || 0;
          res.types[type].wrong += ts.wrong || 0;
          res.correct += ts.correct || 0;
          res.wrong += ts.wrong || 0;
        }
      }
      
      // 腔級統計（hakkaDailyStatsByLevel）
      if (levelStats[date]) {
        for (const [lvl, lvlDayStats] of Object.entries(levelStats[date])) {
          if (!res.levels[lvl]) res.levels[lvl] = { correct: 0, wrong: 0 };
          if (Array.isArray(lvlDayStats)) {
            // [答題數, 答對數] 格式
            const lvlTotal = lvlDayStats[0] || 0;
            const lvlCorrect = lvlDayStats[1] || 0;
            res.levels[lvl].correct += lvlCorrect;
            res.levels[lvl].wrong += (lvlTotal - lvlCorrect);
          } else if (typeof lvlDayStats === 'object') {
            for (const [type, ts] of Object.entries(lvlDayStats)) {
              res.levels[lvl].correct += ts.correct || 0;
              res.levels[lvl].wrong += ts.wrong || 0;
            }
          }
        }
      }
    }
  }
  
  return res;
}

function generateStatsHTML(title, data) {
  if (data.correct + data.wrong === 0) {
    return `<div style="text-align: center; color: var(--text-muted, #666); margin: 20px 0;">無答題紀錄</div>`;
  }
  
  const total = data.correct + data.wrong;
  const acc = Math.round((data.correct / total) * 100);

  let html = `<h5 style="margin-top: 0;">${title}</h5>`;

  // 對錯：堆疊式橫條（左綠答對、右紅答錯）＋數字說明
  const correctPct = total > 0 ? (data.correct / total) * 100 : 0;
  html += `
    <div style="display:flex; justify-content:space-between; font-size:0.85rem; margin-bottom:4px;">
      <span style="color:#28a745;">✓ 答對 ${data.correct}</span>
      <span style="font-weight:bold;">正確率 ${acc}%</span>
      <span style="color:#dc3545;">✗ 答錯 ${data.wrong}</span>
    </div>
    <div style="display:flex; height:22px; border-radius:11px; overflow:hidden; margin-bottom:18px; background:rgba(128,128,128,0.15);">
      <div style="width:${correctPct}%; background:#28a745;" title="答對 ${data.correct}"></div>
      <div style="width:${100 - correctPct}%; background:#dc3545;" title="答錯 ${data.wrong}"></div>
    </div>`;

  // 題型分佈：堆疊式橫條，5 段用 5 題型粉彩（§E 同色）＋圖例
  const typeNames = { m: '看漢字選華語', p: '看漢字選拼音', d: '看華語選漢字', c: '克漏字', l: '聽音選漢字', s: '音節拼音', k: '打拼音', a: '配對', r: '例句標詞', o: '字卡排序' };
  const typeOrder = ['m', 'p', 'd', 'c', 'l', 's', 'k', 'a', 'r', 'o'];
  const typeTotals = typeOrder.map(t => ({ t, n: (data.types[t] ? data.types[t].correct + data.types[t].wrong : 0) }));
  const grandTypeTotal = typeTotals.reduce((s, x) => s + x.n, 0);
  if (grandTypeTotal > 0) {
    html += `<h6 style="margin-bottom:6px;">題型分佈</h6>`;
    html += `<div style="display:flex; height:22px; border-radius:11px; overflow:hidden; margin-bottom:8px; background:rgba(128,128,128,0.15);">`;
    for (const { t, n } of typeTotals) {
      if (n === 0) continue;
      const pct = (n / grandTypeTotal) * 100;
      html += `<div style="width:${pct}%; background:var(--game-type-${t});" title="${typeNames[t]}：${n} 題"></div>`;
    }
    html += `</div>`;
    // 圖例
    html += `<div style="display:flex; flex-wrap:wrap; gap:4px 12px; font-size:0.8rem; margin-bottom:18px;">`;
    for (const { t, n } of typeTotals) {
      if (n === 0) continue;
      html += `<span style="display:inline-flex; align-items:center; gap:4px;">
        <span style="width:12px; height:12px; border-radius:3px; background:var(--game-type-${t}); display:inline-block;"></span>
        ${typeNames[t]} ${n}
      </span>`;
    }
    html += `</div>`;
  }
  
  if (Object.keys(data.levels).length > 0) {
    html += `<h6 style="margin-bottom:6px;">腔級分佈</h6><div style="display: flex; flex-direction: column; gap: 10px;">`;
    const sortedLevels = Object.entries(data.levels).sort((a, b) => (b[1].correct + b[1].wrong) - (a[1].correct + a[1].wrong));
    for (const [lvl, stats] of sortedLevels) {
      const lTotal = stats.correct + stats.wrong;
      if (lTotal === 0) continue;
      const lAcc = Math.round((stats.correct / lTotal) * 100);
      const lCorrectPct = (stats.correct / lTotal) * 100;
      const lvlLabel = (typeof getFullLevelName === 'function' ? getFullLevelName(lvl) : null) || lvl;
      // 每腔級一條堆疊橫條（左綠答對、右紅答錯）＋標籤
      html += `<div>
        <div style="display:flex; justify-content:space-between; font-size:0.85rem; margin-bottom:3px;">
          <span>${lvlLabel}</span>
          <span style="color:var(--text-muted,#666);">${stats.correct} 對 / ${stats.wrong} 錯 (${lAcc}%)</span>
        </div>
        <div style="display:flex; height:16px; border-radius:8px; overflow:hidden; background:rgba(128,128,128,0.15);">
          <div style="width:${lCorrectPct}%; background:#28a745;" title="答對 ${stats.correct}"></div>
          <div style="width:${100 - lCorrectPct}%; background:#dc3545;" title="答錯 ${stats.wrong}"></div>
        </div>
      </div>`;
    }
    html += `</div>`;
  }
  
  return html;
}

window.renderStatsModal = function() {
  const stats = JSON.parse(localStorage.getItem('hakkaDailyStats') || '{}');
  
  const streakDays = calculateStreak(stats);
  const streakContainer = document.getElementById('stats-streak-container');
  const streakSpan = document.getElementById('stats-streak-days');
  if (streakContainer && streakSpan) {
    if (streakDays > 0) {
      streakSpan.textContent = streakDays;
      streakContainer.style.display = 'block';
    } else {
      streakContainer.style.display = 'none';
    }
  }
  
  const todayStr = getLocalYMD();
  
  const todayData = aggregateStats(todayStr, todayStr);
  document.getElementById('stats-tab-today').innerHTML = '<div id="srs-forecast" style="margin-bottom: 20px; border-bottom: 1px solid rgba(128,128,128,0.2); padding-bottom: 15px;"></div>' + generateStatsHTML('今晡日个戰績', todayData);
  
  const d = new Date();
  d.setDate(d.getDate() - 6);
  const weekAgoStr = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const weekData = aggregateStats(weekAgoStr, todayStr);
  document.getElementById('stats-tab-week').innerHTML = generateStatsHTML('這禮拜个戰績（近七日）', weekData);
  
  const d2 = new Date();
  d2.setDate(d2.getDate() - 29);
  const monthAgoStr = d2.getFullYear() + '-' + String(d2.getMonth() + 1).padStart(2, '0') + '-' + String(d2.getDate()).padStart(2, '0');
  const monthData = aggregateStats(monthAgoStr, todayStr);
  document.getElementById('stats-tab-month').innerHTML = generateStatsHTML('這隻月个戰績（近三十日）', monthData);
  
  const d3 = new Date();
  d3.setDate(d3.getDate() - 364);
  const yearAgoStr = d3.getFullYear() + '-' + String(d3.getMonth() + 1).padStart(2, '0') + '-' + String(d3.getDate()).padStart(2, '0');
  const yearData = aggregateStats(yearAgoStr, todayStr);
  document.getElementById('stats-tab-year').innerHTML = generateStatsHTML('今年个戰績（近三百六十五日）', yearData);
  
  const allTimeData = aggregateStats(null, null);
  document.getElementById('stats-tab-overview').innerHTML =
    '<div id="srs-maturity" style="margin-bottom:20px;"></div>' +
    '<div id="srs-accuracy-trend" style="margin-bottom:20px; border-bottom:1px solid rgba(128,128,128,0.2); padding-bottom:15px;"></div>' +
    generateStatsHTML('各腔總覽（所有紀錄）', allTimeData);

  if (typeof renderForecast === 'function') {
    renderForecast();
  }
  if (typeof renderMaturity === 'function') renderMaturity();
  if (typeof renderAccuracyTrend === 'function') renderAccuracyTrend();
};

function renderForecast() {
  const el = document.getElementById('srs-forecast');
  if (!el) return;
  const today = Math.floor(Date.now() / 86400000);
  const { forecast } = computeSrsSnapshot(today);
  const days = forecast.slice(0, 7);                 // 今天 + 未來 6 天
  const max = Math.max(1, ...days);                  // 防除以 0
  const weekLabels = ['今', '明', '後', '＋3', '＋4', '＋5', '＋6'];

  const bars = days.map((n, i) => {
    const hPct = (n / max) * 100;                       // 柱高比例
    const isToday = i === 0;
    const barColor = isToday ? '#f59e0b' : 'var(--game-type-m, #3b82f6)';
    return `
      <div style="flex:1; display:flex; flex-direction:column; align-items:center; gap:4px; min-width:0;">
        <div style="font-size:0.8rem; font-weight:${isToday ? 'bold' : 'normal'}; color:${n > 0 ? 'inherit' : 'var(--text-muted,#999)'};">${n}</div>
        <div style="width:100%; height:90px; display:flex; align-items:flex-end;">
          <div style="width:70%; margin:0 auto; height:${Math.max(hPct, n > 0 ? 6 : 0)}%;
                      background:${barColor}; border-radius:4px 4px 0 0; transition:height .3s;"></div>
        </div>
        <div style="font-size:0.75rem; color:${isToday ? '#f59e0b' : 'var(--text-muted,#666)'};">${weekLabels[i]}</div>
      </div>`;
  }).join('');

  const totalWeek = days.reduce((s, n) => s + n, 0);
  el.innerHTML = `
    <h6 style="margin:0 0 8px;">🔮 未來七日到期預報</h6>
    <div style="display:flex; align-items:flex-end; gap:6px; padding:4px 0;">${bars}</div>
    <div style="text-align:center; font-size:0.8rem; color:var(--text-muted,#666); margin-top:6px;">
      七日內共 ${totalWeek} 題到期
    </div>`;
}

function renderMaturity() {
  const el = document.getElementById('srs-maturity');
  if (!el || typeof computeSrsSnapshot !== 'function') return;
  const today = Math.floor(Date.now() / 86400000);
  const { maturity } = computeSrsSnapshot(today);
  const total = maturity.sprout + maturity.growing + maturity.mature;
  if (total === 0) { el.innerHTML = ''; return; }

  const seg = [
    { key: 'sprout',  label: '🌱 萌芽',  n: maturity.sprout,  color: '#a3e635' }, // interval <7
    { key: 'growing', label: '🌿 生長',  n: maturity.growing, color: '#22c55e' }, // 7–20
    { key: 'mature',  label: '🌳 成熟',  n: maturity.mature,  color: '#15803d' }, // ≥21
  ];
  const bars = seg.filter(s => s.n > 0).map(s =>
    `<div style="width:${s.n / total * 100}%; background:${s.color};" title="${s.label} ${s.n}"></div>`
  ).join('');
  const legend = seg.map(s =>
    `<span style="display:inline-flex; align-items:center; gap:4px;">
       <span style="width:12px; height:12px; border-radius:3px; background:${s.color}; display:inline-block;"></span>
       ${s.label} ${s.n}
     </span>`
  ).join('');

  el.innerHTML = `
    <h6 style="margin:0 0 6px;">🌱 記憶成熟度（已種下 ${total} 詞）</h6>
    <div style="display:flex; height:22px; border-radius:11px; overflow:hidden; background:rgba(128,128,128,0.15);">${bars}</div>
    <div style="display:flex; flex-wrap:wrap; gap:4px 12px; font-size:0.8rem; margin-top:6px;">${legend}</div>
    <div style="font-size:0.78rem; color:var(--text-muted,#666); margin-top:4px;">
      成熟＝間隔已拉到 21 天以上、真正記牢的詞。看著成熟區長大就對了 🌳
    </div>`;
}

function renderAccuracyTrend() {
  const el = document.getElementById('srs-accuracy-trend');
  if (!el) return;
  const stats = JSON.parse(localStorage.getItem('hakkaDailyStats') || '{}');

  // 近 30 天：算出每天（有資料才有點）的答對率
  const DAYS = 30;
  const pts = []; // {x:0..29, acc:0..100, dateStr}
  for (let i = 0; i < DAYS; i++) {
    const d = new Date();
    d.setDate(d.getDate() - (DAYS - 1 - i));
    const ds = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    const arr = stats[ds];
    if (Array.isArray(arr) && arr[0] > 0) {
      pts.push({ x: i, acc: Math.round(arr[1] / arr[0] * 100), dateStr: ds });
    }
  }
  if (pts.length < 2) { // 少於 2 天資料畫不出線
    el.innerHTML = `<h6 style="margin:0 0 6px;">📈 正確率趨勢</h6>
      <div style="font-size:0.8rem; color:var(--text-muted,#666);">累積兩天以上答題紀錄後，這裡就會長出折線圖 📈</div>`;
    return;
  }

  // SVG 座標：viewBox 300×100，左右各留 6 邊距，上下留給 0/100%
  const W = 300, H = 100, PAD = 6;
  const sx = x => PAD + x / (DAYS - 1) * (W - 2 * PAD);
  const sy = acc => PAD + (100 - acc) / 100 * (H - 2 * PAD);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${sx(p.x).toFixed(1)},${sy(p.acc).toFixed(1)}`).join(' ');
  const dots = pts.map(p =>
    `<circle cx="${sx(p.x).toFixed(1)}" cy="${sy(p.acc).toFixed(1)}" r="2.5" fill="#22c55e"><title>${p.dateStr}：${p.acc}%</title></circle>`
  ).join('');
  // 50% 參考線 + 100% 頂線（淡）
  const grid = [50, 100].map(g =>
    `<line x1="${PAD}" y1="${sy(g)}" x2="${W - PAD}" y2="${sy(g)}" stroke="rgba(128,128,128,0.25)" stroke-width="1" stroke-dasharray="3 3"/>
     <text x="${W - PAD}" y="${sy(g) - 2}" text-anchor="end" font-size="8" fill="var(--text-muted,#999)">${g}%</text>`
  ).join('');
  const avg = Math.round(pts.reduce((s, p) => s + p.acc, 0) / pts.length);

  el.innerHTML = `
    <h6 style="margin:0 0 6px;">📈 正確率趨勢（近 30 日 · 平均 ${avg}%）</h6>
    <svg viewBox="0 0 ${W} ${H}" style="width:100%; height:auto; display:block; overflow:visible;">
      ${grid}
      <path d="${line}" fill="none" stroke="#22c55e" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>
      ${dots}
    </svg>
    <div style="font-size:0.78rem; color:var(--text-muted,#666); margin-top:2px;">每點是一天的答對率，把滑鼠移上去看日期。</div>`;
}
