# Romaine（蘿蔓生菜）UI 字串 i18n 對照表

> **審閱與追蹤修訂正本（AI 嚴禁整份覆寫本檔）**
> - 第 1 次審閱可直接在本表「客話（四縣）」欄以追蹤修訂標記（`~~舊字~~ ++新字++`、`%%批註%%`）修改；第 2 次以後需要時可自行在右側開新欄（如 `| R2 修訂 |`）。
> - 修訂後請 AI 依標記將定稿同步進 `js/romaine-i18n.js`（本表上的追蹤修訂標記與歷史欄位會完整留存）。
> - 若 `js/romaine-i18n.js` 有新增 key，僅可使用 `node tools/romaine-i18n-table.js --append-missing` 在對應分類末尾補列；若 JS 經全域修訂且 MD 該列無追蹤修訂標記，可用 `--sync-clean-from-js` 安全寫回該列。
> - 預設腔調：**四縣**（經 `hakfa` skill 查詞與 `hakfa_check.py` 體檢通過），共收錄 **261** 筆 UI 字串。

## 頂列按鈕摎主配置（index.html）

| Key                           | 客話（四縣）                            | 原／Chinese 意念            | 位置         | 備註    |
| ----------------------------- | --------------------------------- | ----------------------- | ---------- | ----- |
| `header.workbenchBtnTitle`    | 蘿蔓生菜工作台（客話羅馬字轉換／主表即時校對）           | 蘿蔓生菜工作台（客語羅馬字轉換／主表即時校對） | index.html | —     |
| `header.autoSentenceBtn`      | 句 Lo                              | 句 Lo                    | index.html | 專有短標籤 |
| `header.autoSentenceBtnTitle` | 切換主表例句羅馬字摎 ++s++%%~~S~~%%andhi 顯示 | 切換主表例句羅馬字＋Sandhi 顯示     | index.html | —     |
| `header.workbenchPaneAria`    | 蘿蔓生菜工作台                           | 蘿蔓生菜工作台                 | index.html | —     |

## 設定視窗（index.html）

| Key                               | 客話（四縣）                                                                                         | 原／Chinese 意念                                | 位置                                                         | 備註  |
| --------------------------------- | ---------------------------------------------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------- | --- |
| `settings.sandhiColorLabel`       | 變調字有色目                                                                                         | 變調字顯示顏色                                     | index.html                                                 | —   |
| `settings.sandhiColorDesc`        | 預設開，++照++%%~~依~~%%變調調值顯示無共樣个色目；關忒時變調字維持原字色（上標變調數字++還係++%%~~仍~~%%保留）                            | 預設開啟，依變調調值顯示不同顏色；關閉時變調字維持原字色（上標變調數字仍保留）     | index.html                                                 | —   |
| `settings.noSandhiMarkerLabel`    | 無愛變調个標示字元                                                                                      | 不變調標示字元                                     | index.html                                                 | —   |
| `settings.noSandhiMarkerDescHtml` | 語料裡肚打 <code>~</code> 還係 <code>#</code> 都做得，這位切換畫面頂高顯示个標示字元（同工作台設定連動）                           | 語料中輸入 ~ 或 # 皆可，此處切換畫面上顯示的標示字元（與工作台設定連動）     | index.html                                                 | —   |
| `settings.unverifiedItalicLabel`  | 還毋曾有人審查過个句仔用竵體／斜體                                                                              | 未經人工審查的句子使用斜體                               | index.html                                                 | —   |
| `settings.unverifiedItalicDesc`   | 勾擇時，程式自動推導、還毋曾人工審查過个例句羅馬字會用竵體／斜體顯示（同工作台設定連動）                                                   | 勾選時，程式自動推導、尚未人工審查的例句羅馬字會以斜體顯示（與工作台設定連動）     | index.html                                                 | —   |
| `settings.trustUnderlineLabel`    | 用底線表示例句羅馬字个可信度                                                                                 | 以底線表示例句羅馬字可信度                               | index.html                                                 | —   |
| `settings.trustUnderlineDescHtml` | 預設關（用空心圓圈 <code>i</code> 圖示：紫紅＝還吂校對、黃＝愛灣語初校、綠＝社群確認）；勾擇時改用底線（虛線＝還吂校對、點線＝愛灣語初校、實線＝社群確認，同工作台設定連動） | 預設關閉（使用空心圓圈 i 圖示）；勾選時改用底線表示（與工作台設定連動）       | index.html                                                 | —   |
| `settings.raopingTrackLabel`      | 饒平例句地區顯示（竹／卓／桃）                                                                                | 饒平例句地區顯示（竹／卓／桃）                             | index.html                                                 | —   |
| `settings.raopingTrackDesc`       | 打開「句 Lo」還係工作台顯示饒平例句時節，做得自由切換愛顯示哪幾隻地區音（新竹含 6 ++型++%%~~條~~%%連讀變調；卓蘭、桃園這下顯示本調，同工作台設定連動）           | 開啟「句 Lo」或工作台顯示饒平例句時，可自由切換要顯示哪些地區音（同工作台設定連動） | index.html                                                 | —   |
| `settings.raopingZhukChipHtml`    | <span class="variant-label variant-label-竹">竹</span>新竹                                         | 竹 新竹                                        | index.html, romaine-table-overlay.js, romaine-workbench.js | —   |
| `settings.raopingZhuolanChipHtml` | <span class="variant-label variant-label-卓">卓</span>卓蘭                                         | 卓 卓蘭                                        | index.html, romaine-table-overlay.js, romaine-workbench.js | —   |
| `settings.raopingTaoyuanChipHtml` | <span class="variant-label variant-label-桃">桃</span>桃園                                         | 桃 桃園                                        | index.html, romaine-table-overlay.js, romaine-workbench.js | —   |

## 首次導覽橫幅（romaine-table-overlay.js）

| Key                     | 客話（四縣）                                                                                                                                         | 原／Chinese 意念                                                           | 位置                       | 備註  |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------ | --- |
| `banner.firstVisitHtml` | <span class="romaine-banner-text">💡 新功能「句 Lo」：<em>斜體</em>係程式自動推導个例句羅馬字，難免有毋著；正體係人工校對。點任一音節還係 🚩 就做得直接指正，點頂高「句 Lo」做得++隨++%%~~不~~%%時關起來。</span> | 新功能「句 Lo」：斜體為程式自動推導的例句羅馬字，難免有誤；正體為人工校對。點任一音節或 🚩 可直接指正，點上方「句 Lo」可隨時關閉。 | romaine-table-overlay.js | —   |
| `banner.closeBtn`       | 知吔 ✕                                                                                                                                           | 知道了 ✕                                                                  | romaine-table-overlay.js | —   |
| `banner.closeAria`      | %%~~關忒~~%%++同++提示++關核++                                                                                                                        | 關閉提示                                                                   | romaine-table-overlay.js | —   |

## 主表／例句覆寫摎點字氣泡（romaine-table-overlay.js）

| Key                            | 客話（四縣）                                                                   | 原／Chinese 意念                                             | 位置                                             | 備註  |
| ------------------------------ | ------------------------------------------------------------------------ | -------------------------------------------------------- | ---------------------------------------------- | --- |
| `overlay.raopingZhukTitle`     | 新竹饒平（含 6 ++型++%%~~條~~%%連讀變調）                                             | 新竹饒平（含 6 條連讀變調）                                          | romaine-table-overlay.js, romaine-workbench.js | —   |
| `overlay.raopingZhuolanTitle`  | 卓蘭饒平（本調，還吂有官方變調規則）                                                       | 卓蘭饒平（本調，尚無官方變調規則）                                        | romaine-table-overlay.js, romaine-workbench.js | —   |
| `overlay.raopingTaoyuanTitle`  | 桃園饒平（本調，還吂有官方變調規則）                                                       | 桃園饒平（本調，尚無官方變調規則）                                        | romaine-table-overlay.js, romaine-workbench.js | —   |
| `overlay.raopingPrefix`        | 饒平例句地區：                                                                  | 饒平例句地區：                                                  | romaine-table-overlay.js                       | —   |
| `overlay.trustReviewing`       | 愛灣語既經初校（等社群回報確認）                                                         | 愛灣語已初校（待社群回報確認）                                          | romaine-table-overlay.js                       | —   |
| `overlay.trustAuto`            | 單純程式產生，還毋曾經過人工檢驗，請細義使用！                                                  | 單純程式產生，尚未經過人工檢驗，請小心使用！                                   | romaine-table-overlay.js                       | —   |
| `overlay.flagTitle`            | 這句怪怪（%%~~一~~%%撳++一下++回報）                                                 | 這句怪怪（一鍵回報）                                               | romaine-table-overlay.js                       | —   |
| `overlay.editInWbTitle`        | 在工作台校對這句                                                                 | 在工作台校對這句                                                 | romaine-table-overlay.js                       | —   |
| `overlay.viewNoteTitle`        | 看校對註解                                                                    | 檢視校對註解                                                   | romaine-table-overlay.js                       | —   |
| `overlay.flagFail`             | 回報失敗（{status}）                                                           | 回報失敗（{status}）                                           | romaine-table-overlay.js                       | —   |
| `overlay.flagDup`              | 既經記錄過你个回報                                                                | 已記錄過您的回報                                                 | romaine-table-overlay.js                       | —   |
| `overlay.flagOk`               | 既經記錄：這句怪怪，感謝回報！                                                          | 已記錄：這句怪怪，感謝回報！                                           | romaine-table-overlay.js                       | —   |
| `overlay.netFail`              | 連線失敗：{msg}                                                               | 連線失敗：{msg}                                               | romaine-table-overlay.js, romaine-workbench.js | —   |
| `overlay.sylTitleHtml`         | 點字建議讀音：<strong>{han}</strong>（這下：<code>{orig}</code>）                    | 點字建議讀音：{han}（目前：{orig}）                                  | romaine-table-overlay.js                       | —   |
| `overlay.closeAria`            | 關起來                                                                      | 關閉                                                       | romaine-table-overlay.js, romaine-workbench.js | —   |
| `overlay.sylNoOther`           | （辭典無別隻單字讀音，請直接打入）                                                        | （辭典無其他單字讀音，請直接輸入）                                        | romaine-table-overlay.js                       | —   |
| `overlay.sylInputPlaceholder`  | 打入建議拼音（HPP）                                                              | 輸入建議拼音（HPP）                                              | romaine-table-overlay.js                       | —   |
| `overlay.sylNotePlaceholder`   | 簡短說明（選填，300 字內；有寫++就++愛++做++++真++人%%~~機~~%%驗證）                           | 簡短說明（選填，300 字內；填寫需人機驗證）                                  | romaine-table-overlay.js                       | —   |
| `overlay.sylSubmit`            | 送出建議                                                                     | 送出建議                                                     | romaine-table-overlay.js                       | —   |
| `overlay.sylNeedBackend`       | 站內後端還吂啟用，請清忒說明直接擇音送出。                                                    | 站內後端尚未啟用，請清空說明直接選音送出。                                    | romaine-table-overlay.js                       | —   |
| `overlay.sylNeedTurnstile`     | 站內真人驗證還吂啟用，請清忒說明直接擇音送出。 | 站內人機驗證尚未啟用，請清空說明直接選音送出。                                  | romaine-table-overlay.js                       | —   |
| `overlay.sylTurnstileErr`      | 無法度載入++真++人%%~~機~~%%驗證：{msg}                                             | 無法載入人機驗證：{msg}                                           | romaine-table-overlay.js                       | —   |
| `overlay.retryLater`           | 請等一下再++過++試                                                              | 請稍後再試                                                    | romaine-table-overlay.js                       | —   |
| `overlay.sylNeedHpp`           | 請打入建議拼音                                                                  | 請輸入建議拼音                                                  | romaine-table-overlay.js                       | —   |
| `overlay.sylNeedDiff`          | 請擇還係打入無共樣个讀音                                                             | 請選擇或輸入不同的讀音                                              | romaine-table-overlay.js                       | —   |
| `overlay.sylNeedCaptcha`       | 有寫說明愛先做++真++人%%~~機~~%%驗證                                                 | 填寫說明須先完成人機驗證                                             | romaine-table-overlay.js                       | —   |
| `overlay.submitting`           | 當在送出…                                                                    | 送出中…                                                     | romaine-table-overlay.js, romaine-workbench.js | —   |
| `overlay.submitFail`           | 送出失敗（{status}）                                                           | 送出失敗（{status}）                                           | romaine-table-overlay.js                       | —   |
| `overlay.sylOk`                | 既經送出音節建議，感謝回饋！                                                           | 已送出音節建議，感謝回饋！                                            | romaine-table-overlay.js                       | —   |
| `overlay.staticServerErr`      | 本機純靜態伺服器無 /api/feedback 後端（HTTP {status}），請改用 wrangler pages dev 還係線上站測試 | 本機純靜態伺服器無 /api/feedback 後端，請改用 wrangler pages dev 或線上站測試 | romaine-table-overlay.js                       | —   |
| `overlay.nonJsonErr`           | 伺服器回應毋係 JSON（HTTP {status}）                                              | 伺服器回應非 JSON（HTTP {status}）                               | romaine-table-overlay.js, romaine-workbench.js | —   |
| `overlay.blockedFallback`      | 為著避免濫用機制，請寄信仔聯絡站長 aiuanyu777@gmail.com 打開提案權。                            | 為避免濫用機制，請寄信聯絡站長打開提案權。                                    | romaine-table-overlay.js                       | —   |
| `overlay.mailAdminLink`        | 寄信聯絡站長                                                                   | 寄信聯絡站長                                                   | romaine-table-overlay.js, romaine-workbench.js | —   |
| `overlay.turnstileLoadFail`    | Turnstile 載入失敗                                                           | Turnstile 載入失敗                                           | romaine-table-overlay.js, romaine-workbench.js | —   |
| `overlay.turnstileUnavailable` | 無法度載入 Cloudflare Turnstile                                               | 無法載入 Cloudflare Turnstile                                | romaine-table-overlay.js, romaine-workbench.js | —   |

## 商榷／回報彈窗（romaine-workbench.js）

| Key                     | 客話（四縣）                                            | 原／Chinese 意念                              | 位置                   | 備註  |
| ----------------------- | ------------------------------------------------- | ----------------------------------------- | -------------------- | --- |
| `fb.needEditFirst`      | 請先打入還係載入例句再送出商榷                                   | 請先輸入或載入例句再送出商榷                            | romaine-workbench.js | —   |
| `fb.title`              | 💬 送出審校結果同愛灣語商榷                                   | 💬 送出審校結果與愛灣語商榷                           | romaine-workbench.js | —   |
| `fb.guide`              | 請先在工作台微調讀音／斷詞，還係在下方補充至少 8 字商榷說明，正送出回報。            | 請先在工作台微調讀音／斷詞，或於下方補充至少 8 字商榷說明，再送出回報。     | romaine-workbench.js | —   |
| `fb.track1Title`        | 軌道一：GitHub 公開商榷（推薦，支援來回討論）                        | 軌道一：GitHub 公開商榷（推薦，支援來回討論）                | romaine-workbench.js | —   |
| `fb.githubBtn`          | ↗ 去 GitHub 開 Issue 商榷                             | ↗ 前往 GitHub 開 Issue 商榷                    | romaine-workbench.js | —   |
| `fb.track2Title`        | 軌道二：站內直接送出（毋使 GitHub 帳號）                          | 軌道二：站內直接送出（免 GitHub 帳號）                   | romaine-workbench.js | —   |
| `fb.namePlaceholder`    | 你个稱呼（++做你決定愛++%%~~選~~%%填++無++）                    | 您的稱呼（選填）                                  | romaine-workbench.js | —   |
| `fb.contactPlaceholder` | 聯絡方式 Email／LINE（++自由++%%~~選~~%%填，方便回覆商榷）          | 聯絡方式 Email／LINE（選填，方便回覆商榷）                | romaine-workbench.js | —   |
| `fb.codePlaceholder`    | 翠友碼（++自由++%%~~選~~%%填，核發過後++毋會受著自動限制++%%~~免限流~~%%） | 翠友碼（選填，核發後免限流）                            | romaine-workbench.js | —   |
| `fb.notePlaceholder`    | 補充商榷說明（300 字內；係講無改著音節，請寫至少 8 字理由）                 | 補充商榷說明（300 字內；若未改動音節，請寫至少 8 字理由）          | romaine-workbench.js | —   |
| `fb.submitBtn`          | 送出站內商榷                                            | 送出站內商榷                                    | romaine-workbench.js | —   |
| `fb.checking`           | 當在檢查站內通道…                                         | 檢查站內通道中…                                  | romaine-workbench.js | —   |
| `fb.hanLabel`           | 漢字：                                               | 漢字：                                       | romaine-workbench.js | —   |
| `fb.origLabel`          | 原結果：                                              | 原結果：                                      | romaine-workbench.js | —   |
| `fb.proposedLabel`      | 修改後：                                              | 修改後：                                      | romaine-workbench.js | —   |
| `fb.none`               | （無）                                               | （無）                                       | romaine-workbench.js | —   |
| `fb.backendDisabled`    | 站內後端還吂啟用，請先用頂高 GitHub 商榷。                         | 站內後端尚未啟用，請先使用上方 GitHub 商榷。                | romaine-workbench.js | —   |
| `fb.turnstileDisabled`  | 站內通道還吂啟用（等配置 Turnstile），請先用頂高 GitHub 商榷。          | 站內通道尚未啟用（待配置 Turnstile），請先使用上方 GitHub 商榷。 | romaine-workbench.js | —   |
| `fb.needCaptcha`        | 請先做頂高++真++人%%~~機~~%%驗證                            | 請先完成上方人機驗證                                | romaine-workbench.js | —   |
| `fb.captchaOk`          | ++真++人%%~~機~~%%驗證通過，做得送出    | 人機驗證通過，可送出                                | romaine-workbench.js | 「人機驗證」→「真人驗證」   |
| `fb.captchaExpired`     | 驗證既經過期，請重新驗證                                      | 驗證已過期，請重新驗證                               | romaine-workbench.js | —   |
| `fb.needCaptchaShort`   | 請先做真人驗證 | 請先完成人機驗證                                  | romaine-workbench.js | —   |
| `fb.submitFail`         | 送出失敗（HTTP {status}）                               | 送出失敗（HTTP {status}）                       | romaine-workbench.js | —   |
| `fb.submitOk`           | 既經送出站內商榷（#{id}），感謝回饋！                             | 已送出站內商榷（#{id}），感謝回饋！                      | romaine-workbench.js | —   |
| `fb.channelOffline`     | 站內通道這下無法度連線，請先用頂高 GitHub 公開商榷。                    | 站內通道目前無法連線，請先使用上方 GitHub 公開商榷。            | romaine-workbench.js | —   |

## 站長回報排行榜後台（romaine-workbench.js）

| Key                      | 客話（四縣）                                              | 原／Chinese 意念                           | 位置                   | 備註  |
| ------------------------ | --------------------------------------------------- | -------------------------------------- | -------------------- | --- |
| `admin.title`            | 📋 站長回報排行榜摎防濫用後台                                    | 📋 站長回報排行榜與防濫用後台                       | romaine-workbench.js | —   |
| `admin.keyPlaceholder`   | 打入 X-Admin-Key                                      | 輸入 X-Admin-Key                         | romaine-workbench.js | —   |
| `admin.statusPending`    | 待處理 (pending)                                       | 待處理 (pending)                          | romaine-workbench.js | —   |
| `admin.statusResolved`   | 既經解決 (resolved)                                     | 已解決 (resolved)                         | romaine-workbench.js | —   |
| `admin.statusAccepted`   | 既經採納 (accepted)                                     | 已採納 (accepted)                         | romaine-workbench.js | —   |
| `admin.statusRejected`   | 既經駁回 (rejected)                                     | 已駁回 (rejected)                         | romaine-workbench.js | —   |
| `admin.statusArchived`   | 既經封存 (archived)                                     | 已封存 (archived)                         | romaine-workbench.js | —   |
| `admin.statusAll`        | 全部                                                  | 全部                                     | romaine-workbench.js | —   |
| `admin.loadBtn`          | 載入排行榜                                               | 載入排行榜                                  | romaine-workbench.js | —   |
| `admin.maintainBtn`      | 🧹 自動結案／封存                                          | 🧹 自動結案／封存                             | romaine-workbench.js | —   |
| `admin.maintainTitle`    | 自動結案引擎既經修正項目++還過++%%~~並~~%%封存 30 日低分項目              | 自動結案引擎已修正項目並封存 30 天低分項目                | romaine-workbench.js | —   |
| `admin.codeBtn`          | 🔑 核發翠友碼                                            | 🔑 核發翠友碼                               | romaine-workbench.js | —   |
| `admin.codeTitle`        | 核發 Trusted 翠友碼分申請人                                  | 核發 Trusted 翠友碼給申請人                     | romaine-workbench.js | —   |
| `admin.statusInit`       | 請打入管理金鑰載入前 20 名回報                                   | 請輸入管理金鑰載入前 20 名回報                      | romaine-workbench.js | —   |
| `admin.showAllBtn`       | 展開其餘回報（顯示前 200 名）                                   | 展開其餘回報（顯示前 200 名）                      | romaine-workbench.js | —   |
| `admin.needKey`          | 請先打入管理金鑰                                            | 請先輸入管理金鑰                               | romaine-workbench.js | —   |
| `admin.loading`          | 當在載入…                                               | 載入中…                                   | romaine-workbench.js | —   |
| `admin.loadFail`         | 載入失敗（{status}）                                      | 載入失敗（{status}）                         | romaine-workbench.js | —   |
| `admin.summary`          | 共 {total} 筆彙總（顯示前 {shown} 名｜模式：{mode}）              | 共 {total} 筆彙總（顯示前 {shown} 名｜模式：{mode}） | romaine-workbench.js | —   |
| `admin.empty`            | 這下無符合條件个回報紀錄                                        | 目前沒有符合條件的回報紀錄                          | romaine-workbench.js | —   |
| `admin.tier0`            | 0 %%~~一~~%%撳++一下++                                  | 0 一鍵                                   | romaine-workbench.js | —   |
| `admin.tier1`            | 1 點++音節++%%~~字~~%%                                  | 1 點字                                   | romaine-workbench.js | —   |
| `admin.tier2`            | 2 工作台                                               | 2 工作台                                  | romaine-workbench.js | —   |
| `admin.score`            | 分數 {score}                                          | 分數 {score}                             | romaine-workbench.js | —   |
| `admin.submitters`       | {count} 儕回報                                         | {count} 人回報                            | romaine-workbench.js | —   |
| `admin.codeVerified`     | 既經驗證                                                | 已驗證                                    | romaine-workbench.js | —   |
| `admin.codeBadgePrefix`  | 翠友碼：                                                | 翠友碼：                                   | romaine-workbench.js | —   |
| `admin.sylDiffPrefix`    | 音節 #{idx}（{han}）：                                   | 音節 #{idx}（{han}）：                      | romaine-workbench.js | —   |
| `admin.origOutPrefix`    | 原輸出：                                                | 原輸出：                                   | romaine-workbench.js | —   |
| `admin.notePrefix`       | 說明：                                                 | 說明：                                    | romaine-workbench.js | —   |
| `admin.contactPrefix`    | 聯絡：                                                 | 聯絡：                                    | romaine-workbench.js | —   |
| `admin.verMeta`          | 引擎：{engine} ｜ 資料：{data}                             | 引擎：{engine} ｜ 資料：{data}                | romaine-workbench.js | —   |
| `admin.actLoad`          | 載入工作台                                               | 載入工作台                                  | romaine-workbench.js | —   |
| `admin.actAccept`        | 採納                                                  | 採納                                     | romaine-workbench.js | —   |
| `admin.actResolve`       | 既經解++決++                                            | 已解                                     | romaine-workbench.js | —   |
| `admin.actReject`        | 駁回                                                  | 駁回                                     | romaine-workbench.js | —   |
| `admin.actTrust`         | 設 Trusted                                           | 設 Trusted                              | romaine-workbench.js | —   |
| `admin.actBlock`         | 封鎖 Flag                                             | 封鎖 Flag                                | romaine-workbench.js | —   |
| `admin.tagInGold`        | 既經在黃金語料                                             | 已在黃金語料                                 | romaine-workbench.js | —   |
| `admin.tagInGip`         | 教典有這隻音                                              | 教典有此音                                  | romaine-workbench.js | —   |
| `admin.tagNoGip`         | 尋無這隻音                                               | 查無此音                                   | romaine-workbench.js | —   |
| `admin.tagEngineFixed`   | 引擎既經修正                                              | 引擎已修正                                  | romaine-workbench.js | —   |
| `admin.maintainDone`     | 既經自動結案 {resolved} 筆、封存 {archived} 筆過期項目             | 已自動結案 {resolved} 筆、封存 {archived} 筆過期項目 | romaine-workbench.js | —   |
| `admin.issueLabelPrompt` | 請打入申請人稱呼／備註（選填）：                                    | 請輸入申請人稱呼／備註（選填）：                       | romaine-workbench.js | —   |
| `admin.issueCodePrompt`  | %%~~愛~~%%++會++核發%%~~以~~%%下++背个++翠友碼（做得直接修改，至少 6 碼）： | 將核發以下翠友碼（可直接修改，至少 6 碼）：                | romaine-workbench.js | —   |
| `admin.issueSuccess`     | 既經核發翠友碼：{code}（既經設做 Trusted）                        | 已核發翠友碼：{code}（已設為 Trusted）             | romaine-workbench.js | —   |
| `admin.issueFail`        | 核發失敗                                                | 核發失敗                                   | romaine-workbench.js | —   |

## 後端 API 回應訊息（functions/api/feedback.js）

| Key                       | 客話（四縣）                                       | 原／Chinese 意念                               | 位置                        | 備註  |
| ------------------------- | -------------------------------------------- | ------------------------------------------ | ------------------------- | --- |
| `api.blockedMsg`          | 為著避免濫用機制，請寄信仔聯絡站長 {email} 打開提案權。             | 為避免濫用機制，請寄信聯絡站長打開提案權。                      | functions/api/feedback.js | —   |
| `api.blockedSubject`      | 申請開啟 HakSpring 客源翠提案權                        | 申請開啟 HakSpring 客源翠提案權                      | functions/api/feedback.js | —   |
| `api.badRequest`          | 請求格式無效                                       | 請求格式無效                                     | functions/api/feedback.js | —   |
| `api.badTier`             | 無效个回饋層級                                      | 無效的回饋層級                                    | functions/api/feedback.js | —   |
| `api.badDialect`          | 無效个腔調代碼                                      | 無效的腔調代碼                                    | functions/api/feedback.js | —   |
| `api.badHan`              | 漢字例句做毋得係空个，++還過++%%~~並~~%%愛包含漢字（500 字內）      | 漢字例句不可為空，且須包含漢字（500 字內）                    | functions/api/feedback.js | —   |
| `api.badSylIdx`           | 音節索引無效                                       | 音節索引無效                                     | functions/api/feedback.js | —   |
| `api.badSylHpp`           | 建議音節拼音格式無效                                   | 建議音節拼音格式無效                                 | functions/api/feedback.js | —   |
| `api.needDiffOrNote`      | 請擇還係打入無共樣个讀音，還係寫說明                           | 請選擇或輸入不同的讀音，或填寫說明                          | functions/api/feedback.js | —   |
| `api.tooFast`             | 操作時間昶短，請詳細核對過後正送出                            | 操作時間過短，請仔細核對後再送出                           | functions/api/feedback.js | —   |
| `api.badProposedHpp`      | 修改過後个羅馬字做毋得係空个（1500 字內）                      | 修改後的羅馬字不可為空（1500 字內）                       | functions/api/feedback.js | —   |
| `api.badTokens`           | 詞彙切分 tokens 結構無效                             | 詞彙切分 tokens 結構無效                           | functions/api/feedback.js | —   |
| `api.needChangeOrMinNote` | 請先微調讀音／斷詞，還係寫至少 {min} 字商榷說明                  | 請先微調讀音／斷詞，或填寫至少 {min} 字商榷說明                | functions/api/feedback.js | —   |
| `api.tokensTooLong`       | tokens 資料昶長                                  | tokens 資料過長                                | functions/api/feedback.js | —   |
| `api.unauthorized`        | 還吂授權存取                                       | 未授權存取                                      | functions/api/feedback.js | —   |
| `api.noDb`                | 還吂綁定 D1 資料庫                                  | 尚未綁定 D1 資料庫                                | functions/api/feedback.js | —   |
| `api.badStatusFilter`     | 無效个狀態篩選                                      | 無效的狀態篩選                                    | functions/api/feedback.js | —   |
| `api.badJson`             | JSON 格式毋著                                    | JSON 格式錯誤                                  | functions/api/feedback.js | —   |
| `api.badSubmitter`        | 無效个提交者參數                                     | 無效的提交者參數                                   | functions/api/feedback.js | —   |
| `api.badCodeLen`          | 翠友碼長度愛在 6 到 80 字元之間                          | 翠友碼長度須介於 6 至 80 字元                         | functions/api/feedback.js | —   |
| `api.badIdOrStatus`       | 無效个 id 還係 status                             | 無效的 id 或 status                            | functions/api/feedback.js | —   |
| `api.modeOff`             | 站內回饋功能這下既經暫停，請改用 GitHub 公開商榷                 | 站內回饋功能目前已暫停，請改用 GitHub 公開商榷                | functions/api/feedback.js | —   |
| `api.payloadTooLarge`     | 資料昶大                                         | 資料過大                                       | functions/api/feedback.js | —   |
| `api.modeFlagOnly`        | 自由文字回饋通道這下暫時關起來，單淨開放一撳回報／點字擇音，還係改用 GitHub 商榷 | 自由文字回饋通道目前已暫時關閉，僅開放一鍵回報／點字選音，或改用 GitHub 商榷 | functions/api/feedback.js | —   |
| `api.noTurnstileKey`      | 站內回饋通道還吂配置 Turnstile 金鑰，請先改用 GitHub 公開商榷     | 站內回饋通道尚未配置 Turnstile 金鑰，請先改用 GitHub 公開商榷   | functions/api/feedback.js | —   |
| `api.turnstileFail`       | 真人驗證失敗，請重新勾擇驗證過後正送出 | 人機驗證失敗，請重新勾選驗證後再送出                         | functions/api/feedback.js | —   |
| `api.rateLimitTier2`      | 送出昶頻繁（逐點鐘上限 {limit} 筆），請等一下再試還係改用 GitHub 商榷  | 送出過於頻繁（每小時上限 {limit} 筆），請稍後再試或改用 GitHub 商榷 | functions/api/feedback.js | —   |
| `api.rateLimitTier01`     | 今晡日快速回報既經到上限（{limit} 筆），歡迎天光日再試              | 今日快速回報已達上限（{limit} 筆），歡迎明日再試               | functions/api/feedback.js | —   |

## 獨立測試頁（romaine-auto.html）

| Key                         | 客話（四縣）                                       | 原／Chinese 意念                    | 位置                | 備註     |
| --------------------------- | -------------------------------------------- | ------------------------------- | ----------------- | ------ |
| `poc.title`                 | Romaine Auto (PoC) — 全自動客話羅馬字轉換              | Romaine Auto (PoC) — 全自動客語羅馬字轉換 | romaine-auto.html | —      |
| `poc.certSummary`           | CERT 認證例句載入器（++緊++%%~~邊~~%%學++緊++%%~~邊~~%%測） | CERT 認證例句載入器（邊學邊測）              | romaine-auto.html | —      |
| `poc.certPrevBtn`           | ◀ 上一句                                        | ◀ 上一句                           | romaine-auto.html | —      |
| `poc.certNextBtn`           | 下一句 ▶                                        | 下一句 ▶                           | romaine-auto.html | —      |
| `poc.heading`               | Romaine Auto PoC（多腔詞典／例句測試）                  | Romaine Auto PoC（多腔詞典／例句測試）     | romaine-auto.html | —      |
| `poc.autoLive`              | 全自動即時產生                                      | 全自動即時產生                         | romaine-auto.html | —      |
| `poc.joinNone`              | 連寫（標準 HPP）                                   | 連寫（標準 HPP）                      | romaine-auto.html | —      |
| `poc.joinSpace`             | 閬縫（　）                                        | 空格（　）                           | romaine-auto.html | —      |
| `poc.runBtn`                | 即時轉換                                         | 立即轉換                            | romaine-auto.html | —      |
| `poc.loadSampleBtn`         | 載入 P0 範例                                     | 載入 P0 範例                        | romaine-auto.html | —      |
| `poc.evalP0Btn`             | 跑 P0 基準分                                     | 跑 P0 基準分                        | romaine-auto.html | —      |
| `poc.statusLoading`         | 詞庫（教典＋認證＋補字典）當在載入…                           | 詞庫（教典＋認證＋補字典）載入中…               | romaine-auto.html | 還有外來語？ |
| `poc.inputPlaceholder`      | 打入客話諸夏字…（試看：輕-井-澤、美=臺、恁+早、妳）                 | 輸入客話漢字…                         | romaine-auto.html | —      |
| `poc.outputHeading`         | HagPinPlus 輸出                                | HagPinPlus 輸出                   | romaine-auto.html | —      |
| `poc.showSandhi`            | 顯示變調 (Sandhi)                                | 顯示變調 (Sandhi)                   | romaine-auto.html | —      |
| `poc.copyBtn`               | 複製結果                                         | 複製結果                            | romaine-auto.html | —      |
| `poc.verifyBtn`             | ✓ 確認校正++過++%%~~並~~%%入庫（localStorage）         | ✓ 確認校正並入庫（localStorage）         | romaine-auto.html | —      |
| `poc.saveAsNewBtn`          | 另存別筆                                         | 另存別筆                            | romaine-auto.html | —      |
| `poc.toggleVerifiedBtnHtml` | 看黃金語料 (<span id="verifiedCount">0</span>)    | 檢視黃金語料 (0)                      | romaine-auto.html | —      |
| `poc.notePlaceholder`       | 註解／校對備註（單淨記入黃金語料，無影響轉換）                      | 註解／校對備註（僅記入黃金語料，不影響轉換）          | romaine-auto.html | —      |
| `poc.verifiedTitle`         | 既經存黃金語料（localStorage）                        | 已存黃金語料（localStorage）            | romaine-auto.html | —      |
| `poc.clearVerifiedBtn`      | 清忒全部                                         | 清空全部                            | romaine-auto.html | —      |
| `poc.dictModalTitle`        | 客源翠詞典查詢                                      | 客源翠詞典查詢                         | romaine-auto.html | —      |
| `poc.dictModalExtLink`      | 在新分頁打開 ↗                                     | 在新分頁開啟 ↗                        | romaine-auto.html | —      |
| `poc.dictModalCloseBtn`     | ✕ 關起來                                        | ✕ 關閉                            | romaine-auto.html | —      |

## 其他

| Key                       | 客話（四縣）                                                                                                                                  | 原／Chinese 意念                                        | 位置                                      | 備註  |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | --------------------------------------- | --- |
| `wb.title`                | 🌿 蘿蔓生菜工作台                                                                                                                              | 🌿 蘿蔓生菜工作台                                          | romaine-workbench.js                    | —   |
| `wb.freeInput`            | 自由輸入                                                                                                                                    | 自由輸入                                                | romaine-workbench.js                    | —   |
| `wb.freeInputWithDialect` | {dialect} 自由輸入                                                                                                                          | {dialect} 自由輸入                                      | romaine-workbench.js                    | —   |
| `wb.freeInputEdited`      | 自由輸入（編輯既經儲存）                                                                                                                            | 自由輸入（編輯已存）                                          | romaine-workbench.js                    | —   |
| `wb.detachTitle`          | 解除例句關聯，切轉自由輸入                                                                                                                           | 解除例句關聯，切回自由輸入                                       | romaine-workbench.js                    | —   |
| `wb.detachBtn`            | × 自由輸入                                                                                                                                  | × 自由輸入                                              | romaine-workbench.js                    | —   |
| `wb.expandTitle`          | 展開／收合高度                                                                                                                                 | 展開／收合高度                                             | romaine-workbench.js                    | —   |
| `wb.expandAria`           | 展開還係收合工作台                                                                                                                               | 展開或收合工作台                                            | romaine-workbench.js                    | —   |
| `wb.closeTitle`           | 關起來工作台                                                                                                                                  | 關閉工作台                                               | romaine-workbench.js                    | —   |
| `wb.dialectAria`          | 擇腔頭                                                                                                                                     | 選擇腔調                                                | romaine-workbench.js                    | —   |
| `wb.joiningAria`          | 連寫模式                                                                                                                                    | 連寫模式                                                | romaine-workbench.js                    | —   |
| `wb.joinNone`             | 連寫（無閬縫）                                                                                                                                 | 連寫（無空格）                                             | romaine-workbench.js                    | —   |
| `wb.joinHyphen`           | 連字號（-）                                                                                                                                  | 連字號（-）                                              | romaine-workbench.js                    | —   |
| `wb.joinSpace`            | 分音節（閬縫）                                                                                                                                 | 分音節（空格）                                             | romaine-workbench.js                    | —   |
| `wb.scriptAria`           | 書寫系統                                                                                                                                    | 書寫系統                                                | romaine-workbench.js                    | —   |
| `wb.scriptAuto`           | 書寫：跈全站                                                                                                                                  | 書寫：跟隨全站                                             | romaine-workbench.js                    | —   |
| `wb.scriptHpp`            | 書寫：HPP                                                                                                                                  | 書寫：HPP                                              | romaine-workbench.js                    | —   |
| `wb.scriptPfs`            | 書寫：四 PFS                                                                                                                                | 書寫：四 PFS                                            | romaine-workbench.js                    | —   |
| `wb.scriptGip`            | 書寫：GIP                                                                                                                                  | 書寫：GIP                                              | romaine-workbench.js                    | —   |
| `wb.autoSeg`              | 自動斷詞                                                                                                                                    | 自動斷詞                                                | romaine-workbench.js                    | —   |
| `wb.sandhiMark`           | 變調標示                                                                                                                                    | 變調標示                                                | romaine-workbench.js                    | —   |
| `wb.raopingPrefix`        | 饒平地區：                                                                                                                                   | 饒平地區：                                               | romaine-workbench.js                    | —   |
| `wb.inputPlaceholder`     | 打入客話漢字，還係點左片例句「✎」載入校對…<br>控制符：- 強制連詞 / = 加連字號 / + 斷開 / ~ 或 # 毋變調 / %%註解%%                                                               | 輸入客話漢字，或點左側例句「✎」載入校對…                               | romaine-workbench.js                    | —   |
| `wb.resegment`            | 重新斷詞                                                                                                                                    | 重新斷詞                                                | romaine-workbench.js                    | —   |
| `wb.newFree`              | 全新輸入                                                                                                                                    | 全新輸入                                                | romaine-workbench.js                    | —   |
| `wb.newFreeTitle`         | 清忒這下內容摎關聯，開始全新自由輸入                                                                                                                      | 清空目前內容與關聯，開始全新自由輸入                                  | romaine-workbench.js                    | —   |
| `wb.ready`                | 準備好勢                                                                                                                                    | 準備就緒                                                | romaine-workbench.js                    | —   |
| `wb.segLabel`             | 詞彙切分摎讀音微調（點詞片換音、右上 U/l 切換大細寫）                                                                                                           | 詞彙切分與讀音微調（點詞片換音、右上 U/l 切換大小寫）                       | romaine-workbench.js                    | —   |
| `wb.outputLabel`          | 羅馬字輸出（{script}）{note}                                                                                                                   | 羅馬字輸出（{script}）{note}                               | romaine-workbench.js                    | —   |
| `wb.pfsOnlySixian`        | （PFS 單淨四縣）                                                                                                                              | （PFS 僅四縣）                                           | romaine-workbench.js                    | —   |
| `wb.copy`                 | 複製                                                                                                                                      | 複製                                                  | romaine-workbench.js                    | —   |
| `wb.notePlaceholder`      | 校對備註（++擇++%%~~選~~%%填，會附在例句「？」撳鈕）                                                                                                        | 校對備註（選填，將附於例句「？」按鈕）                                 | romaine-workbench.js                    | —   |
| `wb.save`                 | 儲存／核可                                                                                                                                   | 儲存／核可                                               | romaine-workbench.js                    | —   |
| `wb.feedback`             | 💬 商榷／回報                                                                                                                                | 💬 商榷／回報                                            | romaine-workbench.js                    | —   |
| `wb.feedbackTitle`        | 摎修改過後个審校結果送出同愛灣語商榷                                                                                                                      | 將修改後的審校結果送出與愛灣語商榷                                   | romaine-workbench.js                    | —   |
| `wb.admin`                | 📋 回報後台                                                                                                                                 | 📋 回報後台                                             | romaine-workbench.js                    | —   |
| `wb.adminTitle`           | 站長回報排行榜摎防濫用管理                                                                                                                           | 站長回報排行榜與防濫用管理                                       | romaine-workbench.js                    | —   |
| `wb.delete`               | 刪忒這筆                                                                                                                                    | 刪除此筆                                                | romaine-workbench.js                    | —   |
| `wb.deleteTitle`          | 對本機暫存刪忒這筆黃金語料                                                                                                                           | 從本機暫存刪除此筆黃金語料                                       | romaine-workbench.js                    | —   |
| `wb.exportJson`           | 匯出 JSON                                                                                                                                 | 匯出 JSON                                             | romaine-workbench.js, romaine-auto.html | —   |
| `wb.importJson`           | 匯入 JSON                                                                                                                                 | 匯入 JSON                                             | romaine-workbench.js, romaine-auto.html | —   |
| `wb.localNone`            | 無本機暫存                                                                                                                                   | 無本機暫存                                               | romaine-workbench.js                    | —   |
| `wb.localPending`         | 還吂整合 {n} 筆 {arrow}                                                                                                                      | 未整合 {n} 筆 {arrow}                                   | romaine-workbench.js                    | —   |
| `wb.copied`               | 既經複製 {script} 結果                                                                                                                        | 已複製 {script} 結果                                     | romaine-workbench.js, romaine-auto.html | —   |
| `wb.copyFail`             | 複製失敗，請手動擇取                                                                                                                              | 複製失敗，請手動選取                                          | romaine-workbench.js                    | —   |
| `wb.loadingCorpus`        | 當在載入 {dialect} 語料…                                                                                                                      | 載入 {dialect} 語料中…                                   | romaine-workbench.js                    | —   |
| `wb.dialectReady`         | {dialect} 就緒                                                                                                                            | {dialect} 就緒                                        | romaine-workbench.js                    | —   |
| `wb.lookupNewTab`         | 在新分頁查詞典                                                                                                                                 | 在新分頁查詞典                                             | romaine-workbench.js                    | —   |
| `wb.noOtherCandidates`    | 無別隻候選讀音                                                                                                                                 | 無其他候選讀音                                             | romaine-workbench.js                    | —   |
| `wb.toggleCase`           | 切換頭一字字母大寫 (Aa)                                                                                                                          | 切換首字母大寫 (Aa)                                        | romaine-workbench.js, romaine-auto.html | —   |
| `wb.toggleFirstCase`      | 切換頭一字字母大細寫                                                                                                                              | 切換首字母大小寫                                            | romaine-workbench.js                    | —   |
| `wb.unmarkUncertain`      | ✓ 取消「無確定」標記                                                                                                                             | ✓ 取消「不確定」標記                                         | romaine-workbench.js, romaine-auto.html | —   |
| `wb.markUncertain`        | ？ 標記做「無確定」                                                                                                                              | ？ 標記為「不確定」                                          | romaine-workbench.js, romaine-auto.html | —   |
| `wb.customPron`           | 自訂讀音…                                                                                                                                   | 自訂讀音…                                               | romaine-workbench.js, romaine-auto.html | —   |
| `wb.customPronPrompt`     | 打入「{han}」个 HPP 讀音（閬縫/-' 分隔音節；= 強制 hyphen；+ 強制閬縫拆詞）：                                                                                     | 輸入「{han}」的 HPP 讀音（空格/-' 分隔音節；= 強制 hyphen；+ 強制空格拆詞）： | romaine-workbench.js, romaine-auto.html | —   |
| `wb.customTag`            | 人工自訂                                                                                                                                    | 人工自訂                                                | romaine-workbench.js, romaine-auto.html | —   |
| `wb.noSandhiTag`          | 本調                                                                                                                                      | 本調                                                  | romaine-workbench.js                    | —   |
| `wb.noSandhiTitle`        | 還吂有官方卓蘭／桃園連讀變調規則                                                                                                                        | 尚無官方卓蘭／桃園連讀變調規則                                     | romaine-workbench.js                    | —   |
| `wb.needInputOrLoad`      | 請先打入還係載入例句                                                                                                                              | 請先輸入或載入例句                                           | romaine-workbench.js                    | —   |
| `wb.origSentence`         | 原載入例句                                                                                                                                   | 原載入例句                                               | romaine-workbench.js                    | —   |
| `wb.overwriteConfirm`     | 這下打入个文句同「{badge}」原句差昶多，繼續儲存會蓋著「{badge}」：<br><br>原句：{orig}<br>現句：{han}<br><br>確定愛++弇++%%~~蓋著~~%%++起來++無？（係愛存做自由輸入，請撳「取消」，再點標題列个「× 自由輸入」） | 目前輸入的文句與「{badge}」原句差異過大，繼續儲存將會覆蓋「{badge}」。確定要覆蓋嗎？   | romaine-workbench.js                    | —   |
| `wb.saveCancelled`        | 既經取消儲存；做得點「× 自由輸入」解除關聯                                                                                                                  | 已取消儲存；可點「× 自由輸入」解除關聯                                | romaine-workbench.js                    | —   |
| `wb.savedAndUpdated`      | 既經儲存到本機並更新左表 ✓                                                                                                                          | 已儲存至本機並更新左表 ✓                                       | romaine-workbench.js                    | —   |
| `wb.savedFree`            | 既經儲存自由輸入到本機 ✓                                                                                                                           | 已儲存自由輸入至本機 ✓                                        | romaine-workbench.js                    | —   |
| `wb.deleteConfirm`        | 確定愛對本機暫存刪忒這筆黃金語料無？                                                                                                                      | 確定要從本機暫存刪除此筆黃金語料嗎？                                  | romaine-workbench.js                    | —   |
| `wb.deleted`              | 既經對本機暫存刪忒這筆                                                                                                                             | 已從本機暫存刪除此筆                                          | romaine-workbench.js                    | —   |
| `wb.noExportData`         | 這下無本機愛匯出資料                                                                                                                              | 目前無本機待匯出資料                                          | romaine-workbench.js                    | —   |
| `wb.exportedCount`        | 既經匯出 {count} 筆 JSON                                                                                                                     | 已匯出 {count} 筆 JSON                                  | romaine-workbench.js                    | —   |
| `wb.importedSummary`      | 匯入完成：新增 {added}、更新 {updated}                                                                                                            | 匯入完成：新增 {added}、更新 {updated}                        | romaine-workbench.js                    | —   |
| `wb.importBadJson`        | JSON 格式毋著，匯入失敗                                                                                                                          | JSON 格式錯誤，匯入失敗                                      | romaine-workbench.js                    | —   |
| `wb.cleared`              | 既經清忒，做得開始全新自由輸入                                                                                                                         | 已清空，可開始全新自由輸入                                       | romaine-workbench.js                    | —   |
| `wb.detached`             | 既經解除例句關聯，切做自由輸入                                                                                                                         | 已解除例句關聯，切為自由輸入                                      | romaine-workbench.js                    | —   |
| `wb.loadedSavedFree`      | 既經載入既經有++个++%%~~個~~%%自由輸入校對                                                                                                             | 已載入既有自由輸入校對                                         | romaine-workbench.js                    | —   |
| `wb.loadedFree`           | 既經載入自由輸入                                                                                                                                | 已載入自由輸入                                             | romaine-workbench.js                    | —   |
| `wb.sentenceProofread`    | 例句校對                                                                                                                                    | 例句校對                                                | romaine-workbench.js                    | —   |
| `wb.loadedProofread`      | 既經載入既經有++个++%%~~個~~%%校對版本                                                                                                               | 已載入既有校對版本                                           | romaine-workbench.js                    | —   |
| `wb.loadedToProofread`    | 既經載入例句，等校對                                                                                                                              | 已載入例句，待校對                                           | romaine-workbench.js                    | —   |
| `wb.jumpTo`               | 跳轉到 {label}                                                                                                                             | 跳轉至 {label}                                         | romaine-workbench.js                    | —   |
| `wb.loadFreeToWb`         | 載入這自由輸入到工作台                                                                                                                             | 載入此自由輸入至工作台                                         | romaine-workbench.js                    | —   |
| `wb.jumpedTo`             | 既經跳轉到 {label}                                                                                                                           | 已跳轉至 {label}                                        | romaine-workbench.js                    | —   |
| `wb.entryNotFound`        | 尋無對應條目（{label}）                                                                                                                         | 找不到對應條目（{label}）                                    | romaine-workbench.js                    | —   |
