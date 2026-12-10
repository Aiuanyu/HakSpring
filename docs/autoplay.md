# 主表自動播放與過渡音檔機制（Autoplay & Transition Audio）

本文件說明客源翠（HakSpring）主表查詢結果的自動播放架構，包含「連續自動播放」、「單詞循環」、無音檔詞句的「過渡音檔」填充邏輯，以及「速度」與「幾擺（重播次數）」的套用規則。核心實作位於 `main.js`（`initializeAppUI()` 內）。

---

## 一、兩條播放路徑

1. **主表連續播放（`playAudio(itemIndex, sessionId)`）**
   - 依序播放 `activeCategoryData` 中每一列，播完當前類別最後一筆後呼叫 `advanceToNextCategory()` 接續下一類別。
   - 透過 `playbackSessionId` 與 `audioAbortController`（`signal`）做雙重生命週期防呆：只要停止、重新搜尋或切換詞條，舊 session 的計時器與 `ended` 監聽立即失效。
   - **同步預載入**：當 `itemIndex >= lastLoadedIndex - PRELOAD_THRESHOLD`（`PRELOAD_THRESHOLD = 5`）或目標列尚未渲染進 DOM 時，會即時補渲染下一批資料列再播放。
2. **單詞／單列循環（`startSingleWordLoop`）**
   - 針對單一資料列重複輪播「詞 → 句（若有）→ 詞…」，由獨立的 `singleLoopAbortController` 與 `singleLoopingAudio`（`.word` / `.sentence` / `.transition`）管理，直到使用者再次點擊停止或啟動其他播放。

---

## 二、詞／句兩段式判斷（`getRowAudioStepInfo(row)`）

每一列最多包含兩個 `<audio class="media">` 元素（`audios[0]` 為詞、`audios[1]` 為句）。`getRowAudioStepInfo(row)` 會依據 `dataset.skip !== 'true'` 與 `src` 決定該列如何播放：

| 項目 | 條件 | 行為 |
|---|---|---|
| 詞（`td2`） | `hasWordPlayable === true` | 直接播放官方／詞庫詞音檔 |
| 詞（`td2`） | `hasWordPlayable === false` | `useTransitionForWord = true`，播放過渡音檔 |
| 句（`td3`） | `hasSentencePlayable === true` | 直接播放官方例句音檔 |
| 句（`td3`） | 有 `.sentence` 非空文字，且 `hasSentencePlayable === false` | `useTransitionForSentence = true`，播放過渡音檔 |
| 句（`td3`） | 無例句文字 | **不播放**過渡音檔，直接結束本列進入下一輪／下一列 |

- **`twoStepsPlayable`**：`hasSentencePlayable || useTransitionForSentence`。為 `true` 時採詞→句配對模式（`pairMode`），且窄螢幕自動捲動（`scrollTdIntoView`）會對準當下播放的 `td` 儲存格；為 `false` 時捲動至整張卡片列（`tr`）。
- **缺音標記來源**：`NAmedias.json` 記錄已知缺音項目（於渲染時標記 `dataset.skip = 'true'`）；高級認證詞目前官方無句音檔，亦於渲染時略過，避免送出無效請求。

---

## 三、「幾擺」與「速度」設定

### 1. 重播「幾擺」（`getGlobalRepeatCount()`、`shouldRepeatWord()`）
- 主表連續播放時，以「詞 →（若有句）句」為一輪，重複 `targetRepeats` 擺後呼叫 `playNextItem()` 前進下一筆。
- 無詞音檔時，詞段的過渡音檔一樣受外層 `runWordCycle()` 的 `shouldRepeatWord()` 控制，與一般詞彙遵守相同的「幾擺」設定（單次詞段內部傳入 `repeatLimit: 1`）。

### 2. 播放速度（`g_playbackSpeed`）
- **一般詞／句音檔**：`applyPlaybackSpeedAndPitch(audioElement)` 設定 `audioElement.playbackRate = g_playbackSpeed`，並啟用 `preservesPitch = true` 維持音高不變。
- **過渡音檔**：`createRandomTransitionAudio()` 會標記 `dataset.keepNormalSpeed = 'true'`，`applyPlaybackSpeedAndPitch()` 遇到此標記會強制維持 `playbackRate = 1.0`（自然聲景不變速、不變調），改由下方「按比例縮放播放時長」套用速度設定。
- **記憶設定**：使用者調整速度或幾擺時，`autoRecordAudioProfile()` 會依目前腔調與級別寫入 `localStorage['hakkaAudioProfiles']`（可透過 D1 雲端同步）。

---

## 四、過渡音檔機制（`audio/transition/`）

### 1. 音檔池與學習紀錄隔離
- `TRANSITION_AUDIO_FILES` 收錄 8 組自然聲景 × 3 段，共 24 支 30 秒 MP3（`evening-air`、`ocean-waves`、`forest-birds`、`forest-stream`、`nanren-cicadas`、`taiwan-cicadas`、`tree-frogs`、`rain-thunder`）。
- `createRandomTransitionAudio()` 隨機抽檔並避開與上一支相同（`window.__lastTransitionAudioIndex`）。
- 每支過渡音檔皆標記 `dataset.guardenIgnore = 'true'`，且 `js/guarden/learn-events.js` 的 `AUDIO_IGNORE_RE` 亦排除 `audio/transition/*.mp3`，確保過渡音檔不會計入 Guarden 聽音次數與水滴獎勵。

### 2. 基準秒數公式（`computeTransitionTargetSeconds(kind, itemData, row)`）
依據遠端實測音檔長度迴歸推算，1.0x 原速下的基準秒數為：
- **詞（`kind === 'word'`）**：
  $$\max(1.2,\ 0.75 + 0.55 \times \text{羅馬字音節數})$$
  由 `客語標音_顯示`（或 DOM 內的 `<rt>`）濾除諸夏字與標點後計算羅馬字音節數；無標音時保底 `2.4 s`。
- **句（`kind === 'sentence'`）**：
  $$\max(1.5,\ 1.0 + 0.48 \times \text{諸夏字數})$$
  由 `例句`（或 `.sentence` 文字）濾除 HTML 標籤後計算諸夏字數；有句文但無諸夏字時保底 `5.0 s`。

### 3. 依速度換算播放時長（`getEffectiveTransitionDurationSec(baseDurationSec)`）
- 換算公式：`effectiveTargetSec = baseDurationSec / speed`（`speed` 取 `g_playbackSpeed`，無效或非正數時退回 `1.0`）。
- 例如 `2.0x` 時播放時長減半、`0.5x` 時加倍，但聲景本身的 `playbackRate` 仍維持 `1.0`。

### 4. 分段播控與視覺提示（`playTransitionSegmentSequence`）
- **50 ms 輪詢追蹤**：以 `playedBefore + activeAudio.currentTime` 累計已播秒數，天然支援暫停／繼續；每次輪詢即時依 `g_playbackSpeed` 換算 `effectiveTargetSec`，因此播放途中切換速度也能立即反應。
- **平滑淡出**：最後 `effectiveFadeSec = Math.min(0.5, effectiveTargetSec * 0.5)` 秒線性降低 `volume` 至 `0` 後結束，兼顧高倍速短秒數的起始音量。
- **跨段接續**：若 `effectiveTargetSec` 超過單支 30 秒（如 `0.5x` 下的長例句），於 `ended` 事件累加 `clipDur` 後自動呼叫 `startNextClip()` 抽下一支隨機音檔補滿時長。
- **失敗備援**：`playTransitionAudio` 的 `onError` 改用 `Math.round(getEffectiveTransitionDurationSec(targetDurationSec) * 1000)` 毫秒計時等待後接續下一段，不誤觸 `audioFailureBreaker`。
- **蝸牛殼紋按鈕（`attachCellTransitionButton`、`showTransitionPlayingShellIcon`）**：主表無音檔的詞／句格（有例句文字者）在格頭放蝸牛殼紋按鈕。平常隱藏，淨在自動放送排程中顯示（`body.autoplay-session`，暫停時繼續顯示、停止時隱藏，由 `updateNewAudioControlsVisibility` 切換）。放著過渡音檔个該格，點一下＝暫停／繼續**這段過渡音**（放送本身不停止；整個放送暫停中或該格無在放過渡音則無動作）。用過渡音檔填空時，按鈕亮起：圓框填實心、向外漣漪（與喇叭共用），殼紋本身維持 7 相旋轉（`hakspring-shell-spin`），該格 `td` 加 `cell-playing-transition` 色條。
- **喇叭按鈕（`attachCellSpeakerButton`）**：有音檔的格以喇叭取代原生播放列，行為同原生 `<audio>`：點一下單獨放（再點停）該音檔，**不會**停止或動到自動放送（放送暫停時可特地去聽別隻）；但若點的是放送正在等的那隻音檔，則等於暫停／繼續放送，避免放送卡死。播放中長線短線雙相動畫（`cell-audio-btn`，樣式在 `style.css`）。

---

## 五、查詞結果表（含跨腔展開列）

查詞結果表（`#generated > table`）套用同一組按鈕樣式，但**沒有全表自動放送**，只有單詞循環（`startSingleWordLoop`）：

- 有音檔的詞／句格以喇叭取代原生播放列（`applyCellAudioUi`，`createResultRow` 與跨腔展開列 `createComparisonRow` 共用；後者經 `window.applyCellAudioUi` 取用）。
- 單詞循環鈕**只給有詞音檔的列**（只有句音檔、完全沒音檔的列沒有循環）。這種列在缺句音檔時，補隱藏的 dummy `audio`（`data-skip`），維持 `getRowAudioStepInfo` 以 `[詞, 句]` 位置判斷的前提，並在句格放蝸牛鈕（有例句文字才放）。
- 蝸牛鈕只在**正在單詞循環的那一列**（`tr.looping-row`）顯示；主表則是整個自動放送排程中全部顯示（`body.autoplay-session`）。
- 循環中途暫停時，色條與按鈕填色維持；停止循環時由 `clearRowAudioMarks` 清除。
