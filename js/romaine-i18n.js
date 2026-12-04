// 蘿蔓生菜（Romaine）UI 多語系字典與套用工具
// 唯一真相：所有 Romaine 新功能介面字串（index.html、romaine-table-overlay.js、
// romaine-workbench.js、romaine-auto.html、functions/api/feedback.js）集中於此。
// 修改客話翻譯後，請執行 `node tools/romaine-i18n-table.js` 同步更新 docs/romaine-i18n.md。
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.romaineI18n = api;
})(typeof window !== 'undefined' ? window : this, function () {
  'use strict';

  var DEFAULT_LANG = 'hak';

  // 分類順序（供 docs/romaine-i18n.md 產生器依序輸出）
  var GROUPS = [
    { id: 'header', label: '頂列按鈕摎主配置（index.html）' },
    { id: 'settings', label: '設定視窗（index.html）' },
    { id: 'banner', label: '首次導覽橫幅（romaine-table-overlay.js）' },
    { id: 'overlay', label: '主表／例句覆寫摎點字氣泡（romaine-table-overlay.js）' },
    { id: 'workbench', label: '蘿蔓生菜工作台（romaine-workbench.js）' },
    { id: 'fb', label: '商榷／回報彈窗（romaine-workbench.js）' },
    { id: 'admin', label: '站長回報排行榜後台（romaine-workbench.js）' },
    { id: 'api', label: '後端 API 回應訊息（functions/api/feedback.js）' },
    { id: 'poc', label: '獨立測試頁（romaine-auto.html）' }
  ];

  // 各鍵格式：{ hak: '四縣客話', zh: 'Chinese 意念／原句', places: '出現位置', note: '備註（選填）' }
  var STRINGS = {
    // === header ===
    'header.workbenchBtnTitle': {
      hak: '蘿蔓生菜工作台（客話羅馬字轉換／主表即時校對）',
      zh: '蘿蔓生菜工作台（客語羅馬字轉換／主表即時校對）',
      places: 'index.html'
    },
    'header.autoSentenceBtn': {
      hak: '句 Lo',
      zh: '句 Lo',
      places: 'index.html',
      note: '專有短標籤'
    },
    'header.autoSentenceBtnTitle': {
      hak: '切換主表例句羅馬字摎 sandhi 顯示',
      zh: '切換主表例句羅馬字＋Sandhi 顯示',
      places: 'index.html'
    },
    'header.workbenchPaneAria': {
      hak: '蘿蔓生菜工作台',
      zh: '蘿蔓生菜工作台',
      places: 'index.html'
    },

    // === settings ===
    'settings.sandhiColorLabel': {
      hak: '變調字有色目',
      zh: '變調字顯示顏色',
      places: 'index.html'
    },
    'settings.sandhiColorDesc': {
      hak: '預設開，照變調調值顯示無共樣个色目；關忒時變調字維持原字色（上標變調數字還係保留）',
      zh: '預設開啟，依變調調值顯示不同顏色；關閉時變調字維持原字色（上標變調數字仍保留）',
      places: 'index.html'
    },
    'settings.noSandhiMarkerLabel': {
      hak: '無愛變調个標示字元',
      zh: '不變調標示字元',
      places: 'index.html'
    },
    'settings.noSandhiMarkerDescHtml': {
      hak: '語料裡肚打 <code>~</code> 還係 <code>#</code> 都做得，這位切換畫面頂高顯示个標示字元（同工作台設定連動）',
      zh: '語料中輸入 ~ 或 # 皆可，此處切換畫面上顯示的標示字元（與工作台設定連動）',
      places: 'index.html'
    },
    'settings.unverifiedItalicLabel': {
      hak: '還毋曾有人審查過个句仔用竵體／斜體',
      zh: '未經人工審查的句子使用斜體',
      places: 'index.html'
    },
    'settings.unverifiedItalicDesc': {
      hak: '勾擇時，程式自動推導、還毋曾人工審查過个例句羅馬字會用竵體／斜體顯示（同工作台設定連動）',
      zh: '勾選時，程式自動推導、尚未人工審查的例句羅馬字會以斜體顯示（與工作台設定連動）',
      places: 'index.html'
    },
    'settings.trustUnderlineLabel': {
      hak: '用底線表示例句羅馬字个可信度',
      zh: '以底線表示例句羅馬字可信度',
      places: 'index.html'
    },
    'settings.trustUnderlineDescHtml': {
      hak: '預設關（用空心圓圈 <code>i</code> 圖示：紫紅＝還吂校對、黃＝愛灣語初校、綠＝社群確認）；勾擇時改用底線（虛線＝還吂校對、點線＝愛灣語初校、實線＝社群確認，同工作台設定連動）',
      zh: '預設關閉（使用空心圓圈 i 圖示）；勾選時改用底線表示（與工作台設定連動）',
      places: 'index.html'
    },
    'settings.raopingTrackLabel': {
      hak: '饒平例句地區顯示（竹／卓／桃）',
      zh: '饒平例句地區顯示（竹／卓／桃）',
      places: 'index.html'
    },
    'settings.raopingTrackDesc': {
      hak: '打開「句 Lo」還係工作台顯示饒平例句時節，做得自由切換愛顯示哪幾隻地區音（新竹含 6 型連讀變調；卓蘭、桃園這下顯示本調，同工作台設定連動）',
      zh: '開啟「句 Lo」或工作台顯示饒平例句時，可自由切換要顯示哪些地區音（同工作台設定連動）',
      places: 'index.html'
    },
    'settings.raopingZhukChipHtml': {
      hak: '<span class="variant-label variant-label-竹">竹</span>新竹',
      zh: '竹 新竹',
      places: 'index.html, romaine-table-overlay.js, romaine-workbench.js'
    },
    'settings.raopingZhuolanChipHtml': {
      hak: '<span class="variant-label variant-label-卓">卓</span>卓蘭',
      zh: '卓 卓蘭',
      places: 'index.html, romaine-table-overlay.js, romaine-workbench.js'
    },
    'settings.raopingTaoyuanChipHtml': {
      hak: '<span class="variant-label variant-label-桃">桃</span>桃園',
      zh: '桃 桃園',
      places: 'index.html, romaine-table-overlay.js, romaine-workbench.js'
    },

    // === banner ===
    'banner.firstVisitHtml': {
      hak: '<span class="romaine-banner-text">💡 新功能「句 Lo」：<em>斜體</em>係程式自動推導个例句羅馬字，難免有毋著；正體係人工校對。點任一音節還係 🚩 就做得直接指正，點頂高「句 Lo」做得隨時關起來。</span>',
      zh: '新功能「句 Lo」：斜體為程式自動推導的例句羅馬字，難免有誤；正體為人工校對。點任一音節或 🚩 可直接指正，點上方「句 Lo」可隨時關閉。',
      places: 'romaine-table-overlay.js'
    },
    'banner.closeBtn': {
      hak: '知吔 ✕',
      zh: '知道了 ✕',
      places: 'romaine-table-overlay.js'
    },
    'banner.closeAria': {
      hak: '同提示關核',
      zh: '關閉提示',
      places: 'romaine-table-overlay.js'
    },

    // === overlay ===
    'overlay.raopingZhukTitle': {
      hak: '新竹饒平（含 6 型連讀變調）',
      zh: '新竹饒平（含 6 條連讀變調）',
      places: 'romaine-table-overlay.js, romaine-workbench.js'
    },
    'overlay.raopingZhuolanTitle': {
      hak: '卓蘭饒平（本調，還吂有官方變調規則）',
      zh: '卓蘭饒平（本調，尚無官方變調規則）',
      places: 'romaine-table-overlay.js, romaine-workbench.js'
    },
    'overlay.raopingTaoyuanTitle': {
      hak: '桃園饒平（本調，還吂有官方變調規則）',
      zh: '桃園饒平（本調，尚無官方變調規則）',
      places: 'romaine-table-overlay.js, romaine-workbench.js'
    },
    'overlay.raopingPrefix': {
      hak: '饒平例句地區：',
      zh: '饒平例句地區：',
      places: 'romaine-table-overlay.js'
    },
    'overlay.trustReviewing': {
      hak: '愛灣語既經初校（等社群回報確認）',
      zh: '愛灣語已初校（待社群回報確認）',
      places: 'romaine-table-overlay.js'
    },
    'overlay.trustAuto': {
      hak: '單純程式產生，還毋曾經過人工檢驗，請細義使用！',
      zh: '單純程式產生，尚未經過人工檢驗，請小心使用！',
      places: 'romaine-table-overlay.js'
    },
    'overlay.flagTitle': {
      hak: '這句怪怪（撳一下回報）',
      zh: '這句怪怪（一鍵回報）',
      places: 'romaine-table-overlay.js'
    },
    'overlay.editInWbTitle': {
      hak: '在工作台校對這句',
      zh: '在工作台校對這句',
      places: 'romaine-table-overlay.js'
    },
    'overlay.viewNoteTitle': {
      hak: '看校對註解',
      zh: '檢視校對註解',
      places: 'romaine-table-overlay.js'
    },
    'overlay.flagFail': {
      hak: '回報失敗（{status}）',
      zh: '回報失敗（{status}）',
      places: 'romaine-table-overlay.js'
    },
    'overlay.flagDup': {
      hak: '既經記錄過你个回報',
      zh: '已記錄過您的回報',
      places: 'romaine-table-overlay.js'
    },
    'overlay.flagOk': {
      hak: '既經記錄：這句怪怪，感謝回報！',
      zh: '已記錄：這句怪怪，感謝回報！',
      places: 'romaine-table-overlay.js'
    },
    'overlay.netFail': {
      hak: '連線失敗：{msg}',
      zh: '連線失敗：{msg}',
      places: 'romaine-table-overlay.js, romaine-workbench.js'
    },
    'overlay.sylTitleHtml': {
      hak: '點字建議讀音：<strong>{han}</strong>（這下：<code>{orig}</code>）',
      zh: '點字建議讀音：{han}（目前：{orig}）',
      places: 'romaine-table-overlay.js'
    },
    'overlay.closeAria': {
      hak: '關起來',
      zh: '關閉',
      places: 'romaine-table-overlay.js, romaine-workbench.js'
    },
    'overlay.sylNoOther': {
      hak: '（辭典無別隻單字讀音，請直接打入）',
      zh: '（辭典無其他單字讀音，請直接輸入）',
      places: 'romaine-table-overlay.js'
    },
    'overlay.sylInputPlaceholder': {
      hak: '打入建議拼音（HPP）',
      zh: '輸入建議拼音（HPP）',
      places: 'romaine-table-overlay.js'
    },
    'overlay.sylNotePlaceholder': {
      hak: '簡短說明（選填，300 字內；有寫就愛做真人驗證）',
      zh: '簡短說明（選填，300 字內；填寫需人機驗證）',
      places: 'romaine-table-overlay.js'
    },
    'overlay.sylSubmit': {
      hak: '送出建議',
      zh: '送出建議',
      places: 'romaine-table-overlay.js'
    },
    'overlay.sylNeedBackend': {
      hak: '站內後端還吂啟用，請清忒說明直接擇音送出。',
      zh: '站內後端尚未啟用，請清空說明直接選音送出。',
      places: 'romaine-table-overlay.js'
    },
    'overlay.sylNeedTurnstile': {
      hak: '站內真人驗證還吂啟用，請清忒說明直接擇音送出。',
      zh: '站內人機驗證尚未啟用，請清空說明直接選音送出。',
      places: 'romaine-table-overlay.js'
    },
    'overlay.sylTurnstileErr': {
      hak: '無法度載入真人驗證：{msg}',
      zh: '無法載入人機驗證：{msg}',
      places: 'romaine-table-overlay.js'
    },
    'overlay.retryLater': {
      hak: '請等一下再過試',
      zh: '請稍後再試',
      places: 'romaine-table-overlay.js'
    },
    'overlay.sylNeedHpp': {
      hak: '請打入建議拼音',
      zh: '請輸入建議拼音',
      places: 'romaine-table-overlay.js'
    },
    'overlay.sylNeedDiff': {
      hak: '請擇還係打入無共樣个讀音',
      zh: '請選擇或輸入不同的讀音',
      places: 'romaine-table-overlay.js'
    },
    'overlay.sylNeedCaptcha': {
      hak: '有寫說明愛先做真人驗證',
      zh: '填寫說明須先完成人機驗證',
      places: 'romaine-table-overlay.js'
    },
    'overlay.submitting': {
      hak: '當在送出…',
      zh: '送出中…',
      places: 'romaine-table-overlay.js, romaine-workbench.js'
    },
    'overlay.submitFail': {
      hak: '送出失敗（{status}）',
      zh: '送出失敗（{status}）',
      places: 'romaine-table-overlay.js'
    },
    'overlay.sylOk': {
      hak: '既經送出音節建議，感謝回饋！',
      zh: '已送出音節建議，感謝回饋！',
      places: 'romaine-table-overlay.js'
    },
    'overlay.staticServerErr': {
      hak: '本機純靜態伺服器無 /api/feedback 後端（HTTP {status}），請改用 wrangler pages dev 還係線上站測試',
      zh: '本機純靜態伺服器無 /api/feedback 後端，請改用 wrangler pages dev 或線上站測試',
      places: 'romaine-table-overlay.js'
    },
    'overlay.nonJsonErr': {
      hak: '伺服器回應毋係 JSON（HTTP {status}）',
      zh: '伺服器回應非 JSON（HTTP {status}）',
      places: 'romaine-table-overlay.js, romaine-workbench.js'
    },
    'overlay.blockedFallback': {
      hak: '為著避免濫用機制，請寄信仔聯絡站長 aiuanyu777@gmail.com 打開提案權。',
      zh: '為避免濫用機制，請寄信聯絡站長打開提案權。',
      places: 'romaine-table-overlay.js'
    },
    'overlay.mailAdminLink': {
      hak: '寄信聯絡站長',
      zh: '寄信聯絡站長',
      places: 'romaine-table-overlay.js, romaine-workbench.js'
    },
    'overlay.turnstileLoadFail': {
      hak: 'Turnstile 載入失敗',
      zh: 'Turnstile 載入失敗',
      places: 'romaine-table-overlay.js, romaine-workbench.js'
    },
    'overlay.turnstileUnavailable': {
      hak: '無法度載入 Cloudflare Turnstile',
      zh: '無法載入 Cloudflare Turnstile',
      places: 'romaine-table-overlay.js, romaine-workbench.js'
    },

    // === workbench ===
    'wb.title': {
      hak: '🌿 蘿蔓生菜工作台',
      zh: '🌿 蘿蔓生菜工作台',
      places: 'romaine-workbench.js'
    },
    'wb.freeInput': {
      hak: '自由輸入',
      zh: '自由輸入',
      places: 'romaine-workbench.js'
    },
    'wb.freeInputWithDialect': {
      hak: '{dialect} 自由輸入',
      zh: '{dialect} 自由輸入',
      places: 'romaine-workbench.js'
    },
    'wb.freeInputEdited': {
      hak: '自由輸入（編輯既經儲存）',
      zh: '自由輸入（編輯已存）',
      places: 'romaine-workbench.js'
    },
    'wb.detachTitle': {
      hak: '解除例句關聯，切轉自由輸入',
      zh: '解除例句關聯，切回自由輸入',
      places: 'romaine-workbench.js'
    },
    'wb.detachBtn': {
      hak: '× 自由輸入',
      zh: '× 自由輸入',
      places: 'romaine-workbench.js'
    },
    'wb.expandTitle': {
      hak: '展開／收合高度',
      zh: '展開／收合高度',
      places: 'romaine-workbench.js'
    },
    'wb.expandAria': {
      hak: '展開還係收合工作台',
      zh: '展開或收合工作台',
      places: 'romaine-workbench.js'
    },
    'wb.closeTitle': {
      hak: '關起來工作台',
      zh: '關閉工作台',
      places: 'romaine-workbench.js'
    },
    'wb.dialectAria': {
      hak: '擇腔頭',
      zh: '選擇腔調',
      places: 'romaine-workbench.js'
    },
    'wb.joiningAria': {
      hak: '連寫模式',
      zh: '連寫模式',
      places: 'romaine-workbench.js'
    },
    'wb.joinNone': {
      hak: '連寫（無閬縫）',
      zh: '連寫（無空格）',
      places: 'romaine-workbench.js'
    },
    'wb.joinHyphen': {
      hak: '連字號（-）',
      zh: '連字號（-）',
      places: 'romaine-workbench.js'
    },
    'wb.joinSpace': {
      hak: '分音節（閬縫）',
      zh: '分音節（空格）',
      places: 'romaine-workbench.js'
    },
    'wb.scriptAria': {
      hak: '書寫系統',
      zh: '書寫系統',
      places: 'romaine-workbench.js'
    },
    'wb.scriptAuto': {
      hak: '書寫：跈全站',
      zh: '書寫：跟隨全站',
      places: 'romaine-workbench.js'
    },
    'wb.scriptHpp': {
      hak: '書寫：HPP',
      zh: '書寫：HPP',
      places: 'romaine-workbench.js'
    },
    'wb.scriptPfs': {
      hak: '書寫：四 PFS',
      zh: '書寫：四 PFS',
      places: 'romaine-workbench.js'
    },
    'wb.scriptGip': {
      hak: '書寫：GIP',
      zh: '書寫：GIP',
      places: 'romaine-workbench.js'
    },
    'wb.autoSeg': {
      hak: '自動斷詞',
      zh: '自動斷詞',
      places: 'romaine-workbench.js'
    },
    'wb.sandhiMark': {
      hak: '變調標示',
      zh: '變調標示',
      places: 'romaine-workbench.js'
    },
    'wb.raopingPrefix': {
      hak: '饒平地區：',
      zh: '饒平地區：',
      places: 'romaine-workbench.js'
    },
    'wb.inputPlaceholder': {
      hak: '打入客話漢字，還係點左片例句「✎」載入校對…\n控制符：- 強制連詞 / = 加連字號 / + 斷開 / ~ 或 # 毋變調 / %%註解%%',
      zh: '輸入客話漢字，或點左側例句「✎」載入校對…',
      places: 'romaine-workbench.js'
    },
    'wb.resegment': {
      hak: '重新斷詞',
      zh: '重新斷詞',
      places: 'romaine-workbench.js'
    },
    'wb.newFree': {
      hak: '全新輸入',
      zh: '全新輸入',
      places: 'romaine-workbench.js'
    },
    'wb.newFreeTitle': {
      hak: '清忒這下內容摎關聯，開始全新自由輸入',
      zh: '清空目前內容與關聯，開始全新自由輸入',
      places: 'romaine-workbench.js'
    },
    'wb.ready': {
      hak: '準備好勢',
      zh: '準備就緒',
      places: 'romaine-workbench.js'
    },
    'wb.segLabel': {
      hak: '詞彙切分摎讀音微調（點詞片換音、右上 U/l 切換大細寫）',
      zh: '詞彙切分與讀音微調（點詞片換音、右上 U/l 切換大小寫）',
      places: 'romaine-workbench.js'
    },
    'wb.outputLabel': {
      hak: '羅馬字輸出（{script}）{note}',
      zh: '羅馬字輸出（{script}）{note}',
      places: 'romaine-workbench.js'
    },
    'wb.pfsOnlySixian': {
      hak: '（PFS 單淨四縣）',
      zh: '（PFS 僅四縣）',
      places: 'romaine-workbench.js'
    },
    'wb.copy': {
      hak: '複製',
      zh: '複製',
      places: 'romaine-workbench.js'
    },
    'wb.notePlaceholder': {
      hak: '校對備註（擇填，會附在例句「？」撳鈕）',
      zh: '校對備註（選填，將附於例句「？」按鈕）',
      places: 'romaine-workbench.js'
    },
    'wb.save': {
      hak: '儲存／核可',
      zh: '儲存／核可',
      places: 'romaine-workbench.js'
    },
    'wb.feedback': {
      hak: '💬 商榷／回報',
      zh: '💬 商榷／回報',
      places: 'romaine-workbench.js'
    },
    'wb.feedbackTitle': {
      hak: '摎修改過後个審校結果送出同愛灣語商榷',
      zh: '將修改後的審校結果送出與愛灣語商榷',
      places: 'romaine-workbench.js'
    },
    'wb.admin': {
      hak: '📋 回報後台',
      zh: '📋 回報後台',
      places: 'romaine-workbench.js'
    },
    'wb.adminTitle': {
      hak: '站長回報排行榜摎防濫用管理',
      zh: '站長回報排行榜與防濫用管理',
      places: 'romaine-workbench.js'
    },
    'wb.delete': {
      hak: '刪忒這筆',
      zh: '刪除此筆',
      places: 'romaine-workbench.js'
    },
    'wb.deleteTitle': {
      hak: '對本機暫存刪忒這筆黃金語料',
      zh: '從本機暫存刪除此筆黃金語料',
      places: 'romaine-workbench.js'
    },
    'wb.exportJson': {
      hak: '匯出 JSON',
      zh: '匯出 JSON',
      places: 'romaine-workbench.js, romaine-auto.html'
    },
    'wb.importJson': {
      hak: '匯入 JSON',
      zh: '匯入 JSON',
      places: 'romaine-workbench.js, romaine-auto.html'
    },
    'wb.localNone': {
      hak: '無本機暫存',
      zh: '無本機暫存',
      places: 'romaine-workbench.js'
    },
    'wb.localPending': {
      hak: '還吂整合 {n} 筆 {arrow}',
      zh: '未整合 {n} 筆 {arrow}',
      places: 'romaine-workbench.js'
    },
    'wb.copied': {
      hak: '既經複製 {script} 結果',
      zh: '已複製 {script} 結果',
      places: 'romaine-workbench.js, romaine-auto.html'
    },
    'wb.copyFail': {
      hak: '複製失敗，請手動擇取',
      zh: '複製失敗，請手動選取',
      places: 'romaine-workbench.js'
    },
    'wb.loadingCorpus': {
      hak: '當在載入 {dialect} 語料…',
      zh: '載入 {dialect} 語料中…',
      places: 'romaine-workbench.js'
    },
    'wb.dialectReady': {
      hak: '{dialect} 就緒',
      zh: '{dialect} 就緒',
      places: 'romaine-workbench.js'
    },
    'wb.lookupNewTab': {
      hak: '在新分頁查詞典',
      zh: '在新分頁查詞典',
      places: 'romaine-workbench.js'
    },
    'wb.noOtherCandidates': {
      hak: '無別隻候選讀音',
      zh: '無其他候選讀音',
      places: 'romaine-workbench.js'
    },
    'wb.toggleCase': {
      hak: '切換頭一字字母大寫 (Aa)',
      zh: '切換首字母大寫 (Aa)',
      places: 'romaine-workbench.js, romaine-auto.html'
    },
    'wb.toggleFirstCase': {
      hak: '切換頭一字字母大細寫',
      zh: '切換首字母大小寫',
      places: 'romaine-workbench.js'
    },
    'wb.unmarkUncertain': {
      hak: '✓ 取消「無確定」標記',
      zh: '✓ 取消「不確定」標記',
      places: 'romaine-workbench.js, romaine-auto.html'
    },
    'wb.markUncertain': {
      hak: '？ 標記做「無確定」',
      zh: '？ 標記為「不確定」',
      places: 'romaine-workbench.js, romaine-auto.html'
    },
    'wb.customPron': {
      hak: '自訂讀音…',
      zh: '自訂讀音…',
      places: 'romaine-workbench.js, romaine-auto.html'
    },
    'wb.customPronPrompt': {
      hak: '打入「{han}」个 HPP 讀音（閬縫/-\x27 分隔音節；= 強制 hyphen；+ 強制閬縫拆詞）：',
      zh: '輸入「{han}」的 HPP 讀音（空格/-\x27 分隔音節；= 強制 hyphen；+ 強制空格拆詞）：',
      places: 'romaine-workbench.js, romaine-auto.html'
    },
    'wb.customTag': {
      hak: '人工自訂',
      zh: '人工自訂',
      places: 'romaine-workbench.js, romaine-auto.html'
    },
    'wb.noSandhiTag': {
      hak: '本調',
      zh: '本調',
      places: 'romaine-workbench.js'
    },
    'wb.noSandhiTitle': {
      hak: '還吂有官方卓蘭／桃園連讀變調規則',
      zh: '尚無官方卓蘭／桃園連讀變調規則',
      places: 'romaine-workbench.js'
    },
    'wb.needInputOrLoad': {
      hak: '請先打入還係載入例句',
      zh: '請先輸入或載入例句',
      places: 'romaine-workbench.js'
    },
    'wb.origSentence': {
      hak: '原載入例句',
      zh: '原載入例句',
      places: 'romaine-workbench.js'
    },
    'wb.overwriteConfirm': {
      hak: '這下打入个文句同「{badge}」原句差昶多，繼續儲存會蓋著「{badge}」：\n\n原句：{orig}\n現句：{han}\n\n確定愛弇起來無？（係愛存做自由輸入，請撳「取消」，再點標題列个「× 自由輸入」）',
      zh: '目前輸入的文句與「{badge}」原句差異過大，繼續儲存將會覆蓋「{badge}」。確定要覆蓋嗎？',
      places: 'romaine-workbench.js'
    },
    'wb.saveCancelled': {
      hak: '既經取消儲存；做得點「× 自由輸入」解除關聯',
      zh: '已取消儲存；可點「× 自由輸入」解除關聯',
      places: 'romaine-workbench.js'
    },
    'wb.savedAndUpdated': {
      hak: '既經儲存到本機並更新左表 ✓',
      zh: '已儲存至本機並更新左表 ✓',
      places: 'romaine-workbench.js'
    },
    'wb.savedFree': {
      hak: '既經儲存自由輸入到本機 ✓',
      zh: '已儲存自由輸入至本機 ✓',
      places: 'romaine-workbench.js'
    },
    'wb.deleteConfirm': {
      hak: '確定愛對本機暫存刪忒這筆黃金語料無？',
      zh: '確定要從本機暫存刪除此筆黃金語料嗎？',
      places: 'romaine-workbench.js'
    },
    'wb.deleted': {
      hak: '既經對本機暫存刪忒這筆',
      zh: '已從本機暫存刪除此筆',
      places: 'romaine-workbench.js'
    },
    'wb.noExportData': {
      hak: '這下無本機愛匯出資料',
      zh: '目前無本機待匯出資料',
      places: 'romaine-workbench.js'
    },
    'wb.exportedCount': {
      hak: '既經匯出 {count} 筆 JSON',
      zh: '已匯出 {count} 筆 JSON',
      places: 'romaine-workbench.js'
    },
    'wb.importedSummary': {
      hak: '匯入完成：新增 {added}、更新 {updated}',
      zh: '匯入完成：新增 {added}、更新 {updated}',
      places: 'romaine-workbench.js'
    },
    'wb.importBadJson': {
      hak: 'JSON 格式毋著，匯入失敗',
      zh: 'JSON 格式錯誤，匯入失敗',
      places: 'romaine-workbench.js'
    },
    'wb.cleared': {
      hak: '既經清忒，做得開始全新自由輸入',
      zh: '已清空，可開始全新自由輸入',
      places: 'romaine-workbench.js'
    },
    'wb.detached': {
      hak: '既經解除例句關聯，切做自由輸入',
      zh: '已解除例句關聯，切為自由輸入',
      places: 'romaine-workbench.js'
    },
    'wb.loadedSavedFree': {
      hak: '既經載入既經有个自由輸入校對',
      zh: '已載入既有自由輸入校對',
      places: 'romaine-workbench.js'
    },
    'wb.loadedFree': {
      hak: '既經載入自由輸入',
      zh: '已載入自由輸入',
      places: 'romaine-workbench.js'
    },
    'wb.sentenceProofread': {
      hak: '例句校對',
      zh: '例句校對',
      places: 'romaine-workbench.js'
    },
    'wb.loadedProofread': {
      hak: '既經載入既經有个校對版本',
      zh: '已載入既有校對版本',
      places: 'romaine-workbench.js'
    },
    'wb.loadedToProofread': {
      hak: '既經載入例句，等校對',
      zh: '已載入例句，待校對',
      places: 'romaine-workbench.js'
    },
    'wb.jumpTo': {
      hak: '跳轉到 {label}',
      zh: '跳轉至 {label}',
      places: 'romaine-workbench.js'
    },
    'wb.loadFreeToWb': {
      hak: '載入這自由輸入到工作台',
      zh: '載入此自由輸入至工作台',
      places: 'romaine-workbench.js'
    },
    'wb.jumpedTo': {
      hak: '既經跳轉到 {label}',
      zh: '已跳轉至 {label}',
      places: 'romaine-workbench.js'
    },
    'wb.entryNotFound': {
      hak: '尋無對應條目（{label}）',
      zh: '找不到對應條目（{label}）',
      places: 'romaine-workbench.js'
    },

    // === fb ===
    'fb.needEditFirst': {
      hak: '請先打入還係載入例句再送出商榷',
      zh: '請先輸入或載入例句再送出商榷',
      places: 'romaine-workbench.js'
    },
    'fb.title': {
      hak: '💬 送出審校結果同愛灣語商榷',
      zh: '💬 送出審校結果與愛灣語商榷',
      places: 'romaine-workbench.js'
    },
    'fb.guide': {
      hak: '請先在工作台微調讀音／斷詞，還係在下方補充至少 8 字商榷說明，正送出回報。',
      zh: '請先在工作台微調讀音／斷詞，或於下方補充至少 8 字商榷說明，再送出回報。',
      places: 'romaine-workbench.js'
    },
    'fb.track1Title': {
      hak: '軌道一：GitHub 公開商榷（推薦，支援來回討論）',
      zh: '軌道一：GitHub 公開商榷（推薦，支援來回討論）',
      places: 'romaine-workbench.js'
    },
    'fb.githubBtn': {
      hak: '↗ 去 GitHub 開 Issue 商榷',
      zh: '↗ 前往 GitHub 開 Issue 商榷',
      places: 'romaine-workbench.js'
    },
    'fb.track2Title': {
      hak: '軌道二：站內直接送出（毋使 GitHub 帳號）',
      zh: '軌道二：站內直接送出（免 GitHub 帳號）',
      places: 'romaine-workbench.js'
    },
    'fb.namePlaceholder': {
      hak: '你个稱呼（做你決定愛填無）',
      zh: '您的稱呼（選填）',
      places: 'romaine-workbench.js'
    },
    'fb.contactPlaceholder': {
      hak: '聯絡方式 Email／LINE（自由填，方便回覆商榷）',
      zh: '聯絡方式 Email／LINE（選填，方便回覆商榷）',
      places: 'romaine-workbench.js'
    },
    'fb.codePlaceholder': {
      hak: '翠友碼（自由填，核發過後毋會受著自動限制）',
      zh: '翠友碼（選填，核發後免限流）',
      places: 'romaine-workbench.js'
    },
    'fb.notePlaceholder': {
      hak: '補充商榷說明（300 字內；係講無改著音節，請寫至少 8 字理由）',
      zh: '補充商榷說明（300 字內；若未改動音節，請寫至少 8 字理由）',
      places: 'romaine-workbench.js'
    },
    'fb.submitBtn': {
      hak: '送出站內商榷',
      zh: '送出站內商榷',
      places: 'romaine-workbench.js'
    },
    'fb.checking': {
      hak: '當在檢查站內通道…',
      zh: '檢查站內通道中…',
      places: 'romaine-workbench.js'
    },
    'fb.hanLabel': {
      hak: '漢字：',
      zh: '漢字：',
      places: 'romaine-workbench.js'
    },
    'fb.origLabel': {
      hak: '原結果：',
      zh: '原結果：',
      places: 'romaine-workbench.js'
    },
    'fb.proposedLabel': {
      hak: '修改後：',
      zh: '修改後：',
      places: 'romaine-workbench.js'
    },
    'fb.none': {
      hak: '（無）',
      zh: '（無）',
      places: 'romaine-workbench.js'
    },
    'fb.backendDisabled': {
      hak: '站內後端還吂啟用，請先用頂高 GitHub 商榷。',
      zh: '站內後端尚未啟用，請先使用上方 GitHub 商榷。',
      places: 'romaine-workbench.js'
    },
    'fb.turnstileDisabled': {
      hak: '站內通道還吂啟用（等配置 Turnstile），請先用頂高 GitHub 商榷。',
      zh: '站內通道尚未啟用（待配置 Turnstile），請先使用上方 GitHub 商榷。',
      places: 'romaine-workbench.js'
    },
    'fb.needCaptcha': {
      hak: '請先做頂高真人驗證',
      zh: '請先完成上方人機驗證',
      places: 'romaine-workbench.js'
    },
    'fb.captchaOk': {
      hak: '真人驗證通過，做得送出',
      zh: '人機驗證通過，可送出',
      places: 'romaine-workbench.js'
    },
    'fb.captchaExpired': {
      hak: '驗證既經過期，請重新驗證',
      zh: '驗證已過期，請重新驗證',
      places: 'romaine-workbench.js'
    },
    'fb.needCaptchaShort': {
      hak: '請先做真人驗證',
      zh: '請先完成人機驗證',
      places: 'romaine-workbench.js'
    },
    'fb.submitFail': {
      hak: '送出失敗（HTTP {status}）',
      zh: '送出失敗（HTTP {status}）',
      places: 'romaine-workbench.js'
    },
    'fb.submitOk': {
      hak: '既經送出站內商榷（#{id}），感謝回饋！',
      zh: '已送出站內商榷（#{id}），感謝回饋！',
      places: 'romaine-workbench.js'
    },
    'fb.channelOffline': {
      hak: '站內通道這下無法度連線，請先用頂高 GitHub 公開商榷。',
      zh: '站內通道目前無法連線，請先使用上方 GitHub 公開商榷。',
      places: 'romaine-workbench.js'
    },

    // === admin ===
    'admin.title': {
      hak: '📋 站長回報排行榜摎防濫用後台',
      zh: '📋 站長回報排行榜與防濫用後台',
      places: 'romaine-workbench.js'
    },
    'admin.keyPlaceholder': {
      hak: '打入 X-Admin-Key',
      zh: '輸入 X-Admin-Key',
      places: 'romaine-workbench.js'
    },
    'admin.statusPending': {
      hak: '待處理 (pending)',
      zh: '待處理 (pending)',
      places: 'romaine-workbench.js'
    },
    'admin.statusResolved': {
      hak: '既經解決 (resolved)',
      zh: '已解決 (resolved)',
      places: 'romaine-workbench.js'
    },
    'admin.statusAccepted': {
      hak: '既經採納 (accepted)',
      zh: '已採納 (accepted)',
      places: 'romaine-workbench.js'
    },
    'admin.statusRejected': {
      hak: '既經駁回 (rejected)',
      zh: '已駁回 (rejected)',
      places: 'romaine-workbench.js'
    },
    'admin.statusArchived': {
      hak: '既經封存 (archived)',
      zh: '已封存 (archived)',
      places: 'romaine-workbench.js'
    },
    'admin.statusAll': {
      hak: '全部',
      zh: '全部',
      places: 'romaine-workbench.js'
    },
    'admin.loadBtn': {
      hak: '載入排行榜',
      zh: '載入排行榜',
      places: 'romaine-workbench.js'
    },
    'admin.maintainBtn': {
      hak: '🧹 自動結案／封存',
      zh: '🧹 自動結案／封存',
      places: 'romaine-workbench.js'
    },
    'admin.maintainTitle': {
      hak: '自動結案引擎既經修正項目還過封存 30 日低分項目',
      zh: '自動結案引擎已修正項目並封存 30 天低分項目',
      places: 'romaine-workbench.js'
    },
    'admin.codeBtn': {
      hak: '🔑 核發翠友碼',
      zh: '🔑 核發翠友碼',
      places: 'romaine-workbench.js'
    },
    'admin.codeTitle': {
      hak: '核發 Trusted 翠友碼分申請人',
      zh: '核發 Trusted 翠友碼給申請人',
      places: 'romaine-workbench.js'
    },
    'admin.statusInit': {
      hak: '請打入管理金鑰載入前 20 名回報',
      zh: '請輸入管理金鑰載入前 20 名回報',
      places: 'romaine-workbench.js'
    },
    'admin.showAllBtn': {
      hak: '展開其餘回報（顯示前 200 名）',
      zh: '展開其餘回報（顯示前 200 名）',
      places: 'romaine-workbench.js'
    },
    'admin.needKey': {
      hak: '請先打入管理金鑰',
      zh: '請先輸入管理金鑰',
      places: 'romaine-workbench.js'
    },
    'admin.loading': {
      hak: '當在載入…',
      zh: '載入中…',
      places: 'romaine-workbench.js'
    },
    'admin.loadFail': {
      hak: '載入失敗（{status}）',
      zh: '載入失敗（{status}）',
      places: 'romaine-workbench.js'
    },
    'admin.summary': {
      hak: '共 {total} 筆彙總（顯示前 {shown} 名｜模式：{mode}）',
      zh: '共 {total} 筆彙總（顯示前 {shown} 名｜模式：{mode}）',
      places: 'romaine-workbench.js'
    },
    'admin.empty': {
      hak: '這下無符合條件个回報紀錄',
      zh: '目前沒有符合條件的回報紀錄',
      places: 'romaine-workbench.js'
    },
    'admin.tier0': {
      hak: '0 撳一下',
      zh: '0 一鍵',
      places: 'romaine-workbench.js'
    },
    'admin.tier1': {
      hak: '1 點音節',
      zh: '1 點字',
      places: 'romaine-workbench.js'
    },
    'admin.tier2': {
      hak: '2 工作台',
      zh: '2 工作台',
      places: 'romaine-workbench.js'
    },
    'admin.score': {
      hak: '分數 {score}',
      zh: '分數 {score}',
      places: 'romaine-workbench.js'
    },
    'admin.submitters': {
      hak: '{count} 儕回報',
      zh: '{count} 人回報',
      places: 'romaine-workbench.js'
    },
    'admin.codeVerified': {
      hak: '既經驗證',
      zh: '已驗證',
      places: 'romaine-workbench.js'
    },
    'admin.codeBadgePrefix': {
      hak: '翠友碼：',
      zh: '翠友碼：',
      places: 'romaine-workbench.js'
    },
    'admin.sylDiffPrefix': {
      hak: '音節 #{idx}（{han}）：',
      zh: '音節 #{idx}（{han}）：',
      places: 'romaine-workbench.js'
    },
    'admin.origOutPrefix': {
      hak: '原輸出：',
      zh: '原輸出：',
      places: 'romaine-workbench.js'
    },
    'admin.notePrefix': {
      hak: '說明：',
      zh: '說明：',
      places: 'romaine-workbench.js'
    },
    'admin.contactPrefix': {
      hak: '聯絡：',
      zh: '聯絡：',
      places: 'romaine-workbench.js'
    },
    'admin.verMeta': {
      hak: '引擎：{engine} ｜ 資料：{data}',
      zh: '引擎：{engine} ｜ 資料：{data}',
      places: 'romaine-workbench.js'
    },
    'admin.actLoad': {
      hak: '載入工作台',
      zh: '載入工作台',
      places: 'romaine-workbench.js'
    },
    'admin.actAccept': {
      hak: '採納',
      zh: '採納',
      places: 'romaine-workbench.js'
    },
    'admin.actResolve': {
      hak: '既經解決',
      zh: '已解',
      places: 'romaine-workbench.js'
    },
    'admin.actReject': {
      hak: '駁回',
      zh: '駁回',
      places: 'romaine-workbench.js'
    },
    'admin.actTrust': {
      hak: '設 Trusted',
      zh: '設 Trusted',
      places: 'romaine-workbench.js'
    },
    'admin.actBlock': {
      hak: '封鎖 Flag',
      zh: '封鎖 Flag',
      places: 'romaine-workbench.js'
    },
    'admin.tagInGold': {
      hak: '既經在黃金語料',
      zh: '已在黃金語料',
      places: 'romaine-workbench.js'
    },
    'admin.tagInGip': {
      hak: '教典有這隻音',
      zh: '教典有此音',
      places: 'romaine-workbench.js'
    },
    'admin.tagNoGip': {
      hak: '尋無這隻音',
      zh: '查無此音',
      places: 'romaine-workbench.js'
    },
    'admin.tagEngineFixed': {
      hak: '引擎既經修正',
      zh: '引擎已修正',
      places: 'romaine-workbench.js'
    },
    'admin.maintainDone': {
      hak: '既經自動結案 {resolved} 筆、封存 {archived} 筆過期項目',
      zh: '已自動結案 {resolved} 筆、封存 {archived} 筆過期項目',
      places: 'romaine-workbench.js'
    },
    'admin.issueLabelPrompt': {
      hak: '請打入申請人稱呼／備註（選填）：',
      zh: '請輸入申請人稱呼／備註（選填）：',
      places: 'romaine-workbench.js'
    },
    'admin.issueCodePrompt': {
      hak: '會核發下背个翠友碼（做得直接修改，至少 6 碼）：',
      zh: '將核發以下翠友碼（可直接修改，至少 6 碼）：',
      places: 'romaine-workbench.js'
    },
    'admin.issueSuccess': {
      hak: '既經核發翠友碼：{code}（既經設做 Trusted）',
      zh: '已核發翠友碼：{code}（已設為 Trusted）',
      places: 'romaine-workbench.js'
    },
    'admin.issueFail': {
      hak: '核發失敗',
      zh: '核發失敗',
      places: 'romaine-workbench.js'
    },

    // === api ===
    'api.blockedMsg': {
      hak: '為著避免濫用機制，請寄信仔聯絡站長 {email} 打開提案權。',
      zh: '為避免濫用機制，請寄信聯絡站長打開提案權。',
      places: 'functions/api/feedback.js'
    },
    'api.blockedSubject': {
      hak: '申請開啟 HakSpring 客源翠提案權',
      zh: '申請開啟 HakSpring 客源翠提案權',
      places: 'functions/api/feedback.js'
    },
    'api.badRequest': {
      hak: '請求格式無效',
      zh: '請求格式無效',
      places: 'functions/api/feedback.js'
    },
    'api.badTier': {
      hak: '無效个回饋層級',
      zh: '無效的回饋層級',
      places: 'functions/api/feedback.js'
    },
    'api.badDialect': {
      hak: '無效个腔調代碼',
      zh: '無效的腔調代碼',
      places: 'functions/api/feedback.js'
    },
    'api.badHan': {
      hak: '漢字例句做毋得係空个，還過愛包含漢字（500 字內）',
      zh: '漢字例句不可為空，且須包含漢字（500 字內）',
      places: 'functions/api/feedback.js'
    },
    'api.badSylIdx': {
      hak: '音節索引無效',
      zh: '音節索引無效',
      places: 'functions/api/feedback.js'
    },
    'api.badSylHpp': {
      hak: '建議音節拼音格式無效',
      zh: '建議音節拼音格式無效',
      places: 'functions/api/feedback.js'
    },
    'api.needDiffOrNote': {
      hak: '請擇還係打入無共樣个讀音，還係寫說明',
      zh: '請選擇或輸入不同的讀音，或填寫說明',
      places: 'functions/api/feedback.js'
    },
    'api.tooFast': {
      hak: '操作時間昶短，請詳細核對過後正送出',
      zh: '操作時間過短，請仔細核對後再送出',
      places: 'functions/api/feedback.js'
    },
    'api.badProposedHpp': {
      hak: '修改過後个羅馬字做毋得係空个（1500 字內）',
      zh: '修改後的羅馬字不可為空（1500 字內）',
      places: 'functions/api/feedback.js'
    },
    'api.badTokens': {
      hak: '詞彙切分 tokens 結構無效',
      zh: '詞彙切分 tokens 結構無效',
      places: 'functions/api/feedback.js'
    },
    'api.needChangeOrMinNote': {
      hak: '請先微調讀音／斷詞，還係寫至少 {min} 字商榷說明',
      zh: '請先微調讀音／斷詞，或填寫至少 {min} 字商榷說明',
      places: 'functions/api/feedback.js'
    },
    'api.tokensTooLong': {
      hak: 'tokens 資料昶長',
      zh: 'tokens 資料過長',
      places: 'functions/api/feedback.js'
    },
    'api.unauthorized': {
      hak: '還吂授權存取',
      zh: '未授權存取',
      places: 'functions/api/feedback.js'
    },
    'api.noDb': {
      hak: '還吂綁定 D1 資料庫',
      zh: '尚未綁定 D1 資料庫',
      places: 'functions/api/feedback.js'
    },
    'api.badStatusFilter': {
      hak: '無效个狀態篩選',
      zh: '無效的狀態篩選',
      places: 'functions/api/feedback.js'
    },
    'api.badJson': {
      hak: 'JSON 格式毋著',
      zh: 'JSON 格式錯誤',
      places: 'functions/api/feedback.js'
    },
    'api.badSubmitter': {
      hak: '無效个提交者參數',
      zh: '無效的提交者參數',
      places: 'functions/api/feedback.js'
    },
    'api.badCodeLen': {
      hak: '翠友碼長度愛在 6 到 80 字元之間',
      zh: '翠友碼長度須介於 6 至 80 字元',
      places: 'functions/api/feedback.js'
    },
    'api.badIdOrStatus': {
      hak: '無效个 id 還係 status',
      zh: '無效的 id 或 status',
      places: 'functions/api/feedback.js'
    },
    'api.modeOff': {
      hak: '站內回饋功能這下既經暫停，請改用 GitHub 公開商榷',
      zh: '站內回饋功能目前已暫停，請改用 GitHub 公開商榷',
      places: 'functions/api/feedback.js'
    },
    'api.payloadTooLarge': {
      hak: '資料昶大',
      zh: '資料過大',
      places: 'functions/api/feedback.js'
    },
    'api.modeFlagOnly': {
      hak: '自由文字回饋通道這下暫時關起來，單淨開放一撳回報／點字擇音，還係改用 GitHub 商榷',
      zh: '自由文字回饋通道目前已暫時關閉，僅開放一鍵回報／點字選音，或改用 GitHub 商榷',
      places: 'functions/api/feedback.js'
    },
    'api.noTurnstileKey': {
      hak: '站內回饋通道還吂配置 Turnstile 金鑰，請先改用 GitHub 公開商榷',
      zh: '站內回饋通道尚未配置 Turnstile 金鑰，請先改用 GitHub 公開商榷',
      places: 'functions/api/feedback.js'
    },
    'api.turnstileFail': {
      hak: '真人驗證失敗，請重新勾擇驗證過後正送出',
      zh: '人機驗證失敗，請重新勾選驗證後再送出',
      places: 'functions/api/feedback.js'
    },
    'api.rateLimitTier2': {
      hak: '送出昶頻繁（逐點鐘上限 {limit} 筆），請等一下再試還係改用 GitHub 商榷',
      zh: '送出過於頻繁（每小時上限 {limit} 筆），請稍後再試或改用 GitHub 商榷',
      places: 'functions/api/feedback.js'
    },
    'api.rateLimitTier01': {
      hak: '今晡日快速回報既經到上限（{limit} 筆），歡迎天光日再試',
      zh: '今日快速回報已達上限（{limit} 筆），歡迎明日再試',
      places: 'functions/api/feedback.js'
    },

    // === poc ===
    'poc.title': {
      hak: 'Romaine Auto (PoC) — 全自動客話羅馬字轉換',
      zh: 'Romaine Auto (PoC) — 全自動客語羅馬字轉換',
      places: 'romaine-auto.html'
    },
    'poc.certSummary': {
      hak: 'CERT 認證例句載入器（緊學緊測）',
      zh: 'CERT 認證例句載入器（邊學邊測）',
      places: 'romaine-auto.html'
    },
    'poc.certPrevBtn': {
      hak: '◀ 上一句',
      zh: '◀ 上一句',
      places: 'romaine-auto.html'
    },
    'poc.certNextBtn': {
      hak: '下一句 ▶',
      zh: '下一句 ▶',
      places: 'romaine-auto.html'
    },
    'poc.heading': {
      hak: 'Romaine Auto PoC（多腔詞典／例句測試）',
      zh: 'Romaine Auto PoC（多腔詞典／例句測試）',
      places: 'romaine-auto.html'
    },
    'poc.autoLive': {
      hak: '全自動即時產生',
      zh: '全自動即時產生',
      places: 'romaine-auto.html'
    },
    'poc.joinNone': {
      hak: '連寫（標準 HPP）',
      zh: '連寫（標準 HPP）',
      places: 'romaine-auto.html'
    },
    'poc.joinSpace': {
      hak: '閬縫（　）',
      zh: '空格（　）',
      places: 'romaine-auto.html'
    },
    'poc.runBtn': {
      hak: '即時轉換',
      zh: '立即轉換',
      places: 'romaine-auto.html'
    },
    'poc.loadSampleBtn': {
      hak: '載入 P0 範例',
      zh: '載入 P0 範例',
      places: 'romaine-auto.html'
    },
    'poc.evalP0Btn': {
      hak: '跑 P0 基準分',
      zh: '跑 P0 基準分',
      places: 'romaine-auto.html'
    },
    'poc.statusLoading': {
      hak: '詞庫（教典＋認證＋補字典）當在載入…',
      zh: '詞庫（教典＋認證＋補字典）載入中…',
      places: 'romaine-auto.html'
    },
    'poc.inputPlaceholder': {
      hak: '打入客話諸夏字…（試看：輕-井-澤、美=臺、恁+早、妳）',
      zh: '輸入客話漢字…',
      places: 'romaine-auto.html'
    },
    'poc.outputHeading': {
      hak: 'HagPinPlus 輸出',
      zh: 'HagPinPlus 輸出',
      places: 'romaine-auto.html'
    },
    'poc.showSandhi': {
      hak: '顯示變調 (Sandhi)',
      zh: '顯示變調 (Sandhi)',
      places: 'romaine-auto.html'
    },
    'poc.copyBtn': {
      hak: '複製結果',
      zh: '複製結果',
      places: 'romaine-auto.html'
    },
    'poc.verifyBtn': {
      hak: '✓ 確認校正過入庫（localStorage）',
      zh: '✓ 確認校正並入庫（localStorage）',
      places: 'romaine-auto.html'
    },
    'poc.saveAsNewBtn': {
      hak: '另存別筆',
      zh: '另存別筆',
      places: 'romaine-auto.html'
    },
    'poc.toggleVerifiedBtnHtml': {
      hak: '看黃金語料 (<span id="verifiedCount">0</span>)',
      zh: '檢視黃金語料 (0)',
      places: 'romaine-auto.html'
    },
    'poc.notePlaceholder': {
      hak: '註解／校對備註（單淨記入黃金語料，無影響轉換）',
      zh: '註解／校對備註（僅記入黃金語料，不影響轉換）',
      places: 'romaine-auto.html'
    },
    'poc.verifiedTitle': {
      hak: '既經存黃金語料（localStorage）',
      zh: '已存黃金語料（localStorage）',
      places: 'romaine-auto.html'
    },
    'poc.clearVerifiedBtn': {
      hak: '清忒全部',
      zh: '清空全部',
      places: 'romaine-auto.html'
    },
    'poc.dictModalTitle': {
      hak: '客源翠詞典查詢',
      zh: '客源翠詞典查詢',
      places: 'romaine-auto.html'
    },
    'poc.dictModalExtLink': {
      hak: '在新分頁打開 ↗',
      zh: '在新分頁開啟 ↗',
      places: 'romaine-auto.html'
    },
    'poc.dictModalCloseBtn': {
      hak: '✕ 關起來',
      zh: '✕ 關閉',
      places: 'romaine-auto.html'
    }
  };

  function format(str, params) {
    if (!params) return str;
    return String(str).replace(/\{(\w+)\}/g, function (_, k) {
      return Object.prototype.hasOwnProperty.call(params, k) && params[k] !== undefined && params[k] !== null
        ? String(params[k])
        : '';
    });
  }

  function getLang() {
    if (typeof window !== 'undefined' && window.romaineLang) return window.romaineLang;
    return DEFAULT_LANG;
  }

  function t(key, params, lang) {
    var entry = STRINGS[key];
    if (!entry) return key;
    var l = lang || getLang();
    var text = entry[l] || entry[DEFAULT_LANG] || entry.zh || key;
    return format(text, params);
  }

  function applyDom(rootEl, lang) {
    if (typeof document === 'undefined') return;
    var scope = rootEl || document;
    var setAttr = function (sel, attr, fn) {
      var nodes = scope.querySelectorAll(sel);
      for (var i = 0; i < nodes.length; i++) {
        fn(nodes[i], nodes[i].getAttribute(attr));
      }
    };
    setAttr('[data-romaine-i18n]', 'data-romaine-i18n', function (el, k) {
      el.textContent = t(k, null, lang);
    });
    setAttr('[data-romaine-i18n-html]', 'data-romaine-i18n-html', function (el, k) {
      el.innerHTML = t(k, null, lang);
    });
    setAttr('[data-romaine-i18n-title]', 'data-romaine-i18n-title', function (el, k) {
      el.setAttribute('title', t(k, null, lang));
    });
    setAttr('[data-romaine-i18n-placeholder]', 'data-romaine-i18n-placeholder', function (el, k) {
      el.setAttribute('placeholder', t(k, null, lang));
    });
    setAttr('[data-romaine-i18n-aria-label]', 'data-romaine-i18n-aria-label', function (el, k) {
      el.setAttribute('aria-label', t(k, null, lang));
    });
  }

  if (typeof document !== 'undefined') {
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', function () { applyDom(document); });
    } else {
      applyDom(document);
    }
  }

  return {
    DEFAULT_LANG: DEFAULT_LANG,
    GROUPS: GROUPS,
    STRINGS: STRINGS,
    t: t,
    applyDom: applyDom
  };
});
