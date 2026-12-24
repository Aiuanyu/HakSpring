/**
 * 客源翠 HakSpring Onboarding 導覽腳本
 * 使用 Driver.js (https://driverjs.com/)
 */

// 每一步要開等哪隻視窗：'info'＝網站說明、'game'＝遊戲、null＝全部關著。
// 進前、退後、鍵盤左右鍵都行同一條路（goTo），先摎視窗開關好，正徙到該步。
const ONBOARDING_WINDOW_DELAY_MS = 300;

function isOnboardingWindowOpen(id) {
  const el = document.getElementById(id);
  return !!el && getComputedStyle(el).display !== 'none';
}

/** 摎視窗開關到這步愛个樣，有變動就回傳 true（愛等畫面排好）。 */
function syncOnboardingWindows(wanted) {
  const click = (id) => {
    const btn = document.getElementById(id);
    if (btn) btn.click();
  };
  let changed = false;
  if (wanted !== 'info' && isOnboardingWindowOpen('infoModal')) {
    click('infoModalCloseBtn');
    changed = true;
  }
  if (wanted !== 'game' && isOnboardingWindowOpen('gameModal')) {
    click('gameCloseBtn');
    changed = true;
  }
  if (wanted === 'info' && !isOnboardingWindowOpen('infoModal')) {
    click('infoButton');
    changed = true;
  }
  if (wanted === 'game' && !isOnboardingWindowOpen('gameModal')) {
    click('floatingStartGameBtn');
    changed = true;
  }
  return changed;
}

function initHakSpringOnboarding() {
  if (!window.driver) return;
  const driver = window.driver.js.driver;
  
  if (typeof trackEvent === 'function') {
    trackEvent('start', 'Onboarding', 'guest');
  }

  const steps = [
    {
      element: '#infoButton',
      window: null,
      popover: {
        title: '資訊與設定',
        description: '點擊此處打開資訊面板，你可以找到關於設定與帳號的功能。',
        side: "bottom",
        align: 'end'
      }
    },
    {
      element: '#manualSyncBtn',
      window: 'info',
      popover: {
        title: '共步摎備份',
        description: '書籤摎學習進度做得共步到別台裝置：開啟「雲端同步金鑰」自動共步，抑係用網址、備份檔手動共步。',
        side: "bottom",
        align: 'start'
      }
    },
    {
      element: '#infoModalCloseBtn',
      window: 'info',
      popover: {
        title: '關閉資訊面板',
        description: '點擊這裡關閉資訊面板，我們接著去看看遊戲功能！',
        side: "bottom",
        align: 'end'
      }
    },
    {
      element: '#floatingStartGameBtn',
      window: null,
      popover: {
        title: '進入遊戲',
        description: '點擊右側這個搖桿按鈕，隨時隨地進入客語挑戰！',
        side: "left",
        align: 'center'
      }
    },
    {
      element: '#game-options-area',
      window: 'game',
      popover: {
        title: '選項設定',
        description: '在這裡選擇你想挑戰的腔調與級別，還能自訂「復習優先」或「固定依序」等學習模式。',
        side: "top",
        align: 'center'
      }
    },
    {
      element: '#gameStartSessionBtn',
      // 頭擺來个人還吂擇腔調級別，「開始挑戰」係收起來个，改指「確定」
      fallback: {
        element: '#gameConfirmLevelBtn',
        description: '選好腔調與級別，按「確定」就能開始！每局 10 題選擇題，系統會根據你的答對次數自動安排間隔復習（SRS 機制）。祝你學習愉快！'
      },
      window: 'game',
      popover: {
        title: '玩的過程',
        description: '準備好就點擊開始！每局 10 題選擇題，系統會根據你的答對次數自動安排間隔復習（SRS 機制）。祝你學習愉快！',
        side: "top",
        align: 'center'
      }
    }
  ];

  let currentIndex = 0; // driver.js 在 onDestroyed 以前就清掉狀態，所以自家記行到哪步
  let isMoving = false; // 等視窗開關个時節，連撳毋會跳過一步

  const goTo = (index) => {
    if (isMoving) return;
    if (index < 0) return;
    if (index >= steps.length) {
      onboardingDriver.destroy();
      return;
    }
    const step = steps[index];
    const changed = syncOnboardingWindows(step.window);
    const move = () => {
      isMoving = false;
      if (!onboardingDriver.isActive()) return; // 等个時節使用者既經關忒導覽
      if (step.fallback) {
        const main = document.querySelector(step.element);
        if (!main || !main.getClientRects().length) {
          step.element = step.fallback.element;
          step.popover.description = step.fallback.description;
          step.fallback = null;
        }
      }
      currentIndex = index;
      onboardingDriver.moveTo(index);
    };
    if (changed) {
      isMoving = true;
      setTimeout(move, ONBOARDING_WINDOW_DELAY_MS);
    } else {
      move();
    }
  };

  const onboardingDriver = driver({
    showProgress: true,
    animate: true,
    allowClose: true,
    doneBtnText: '完成',
    closeBtnText: '關閉',
    nextBtnText: '下一步 &rarr;',
    prevBtnText: '&larr; 上一步',
    steps: steps,
    // 放在頂層：driver.js 1.0.1 淨認頂層抑係 popover 裡肚个 onNextClick，放在 step 該層毋會行
    onNextClick: () => goTo(currentIndex + 1),
    onPrevClick: () => goTo(currentIndex - 1),
    onDestroyed: () => {
      if (typeof trackEvent === 'function') {
        if (currentIndex === steps.length - 1) {
          trackEvent('complete', 'Onboarding', '');
        } else {
          trackEvent('skip', 'Onboarding', `step_${currentIndex}`);
        }
      }
    }
  });

  syncOnboardingWindows(steps[0].window);
  onboardingDriver.drive();
}

// 暴露全域函數供外部呼叫
window.startHakSpringOnboarding = initHakSpringOnboarding;
window.resetHakSpringOnboardingTest = () => {
  localStorage.removeItem('whatsNewVersion');
  localStorage.removeItem('seenOnboarding20260705');
  console.log('✅ 已清除 whatsNewVersion 與 seenOnboarding20260705');
  alert('已重設導覽狀態！請重新整理網頁即可模擬一般使用者首次看到的流程。');
};
