# 庭院「真瀏覽器」驗證（CDP）

headless 模擬事件測毋出來个互動問題（指標捕捉、拖曳卡住、觸控捲動…），用 Chrome DevTools Protocol 送**真个**滑鼠、鍵盤、觸控事件來驗證。**毋放進 CI**（愛本機有 Chrome）；CI 跑个係 `tests/garden_*_test.js`。

## 用法

```bash
# 需要 Node 22+（內建 WebSocket、fetch）與 Google Chrome
node tests/manual/garden/run.js all                      # 全部情境
node tests/manual/garden/run.js select --scheme dark     # 單一情境，暗色主題
node tests/manual/garden/run.js shots --hour 17          # 截圖（黃昏）；輸出目錄見終端機第一行，或 --out 指定
CHROME=/path/to/chrome node tests/manual/garden/run.js all   # 指定 Chrome 位置
```

| 情境 | 驗證什麼 |
|---|---|
| `select` | 點選每一棵可見个樹（含轉半圈後）、點空地種樹、旋轉鈕、簡易／立體切換 |
| `focus` | 點樹後鏡頭柔和聚焦、拉得更近就維持、上一欉／下一欉 |
| `gestures` | 右鍵／Shift 平移、雙擊移動、鍵盤、兩指捏合轉動俯仰 |
| `pour` | 淋水動畫（疊層有畫）、長大到「開花」、按鈕字樣 |
| `mobile` | 390×740 觸控：面板上下滑、關閉鈕釘住、橫向拖曳旋轉 |
| `audio` | 學習事件層：完整播完 10 擺主表音檔得 1 滴；遊戲視窗內、提示音效不算 |
| `species` | 換樹仁選樹種（淨列已解鎖、顯示價錢、贈送个樹仁先用）、種新樹種 |
| `harvest` | 打子換收成鈕、收成進倉庫、樹退回大樹、再長回打子毋會自動收；圖鑑剪影 |
| `toast` | 解鎖提示第一次跳、再開毋跳、看過个記在本機 |
| `shots` | 日夜、各時段截圖（供人眼看） |
| `g1a` | 新樹種畫面截圖：淺色、暗色、窄螢幕（不在 `all` 裡）：`--out 目錄` |
| `big` | G1b-2：樹上大粒果實、收成提示列全部物品、切開動畫、獎品入帳、減少動態直接顯示結果 |
| `craft` | G1b-2：加工合成（材料不足停用、合成成功、假時鐘跳過加工等待、月份限定、外殼重畫後仍在倉庫分頁） |
| `place` | G1b-2：放置（3D、2D 各放一次、離樹太近被擋、點選收回） |
| `glow` | G1b-2：夜間發光（3D 比對有無油燈的像素、2D 發光圓、火苗閃爍與減少動態） |
| `g1b2` | G1b-2 截圖：倉庫頁、切開動畫中途、放了裝飾的白天／黃昏／夜晚（3D、2D）、手機寬度（不在 `all` 裡）：`--out 目錄` |

`fixture.html` 會先塞好存檔再載入真个 `js/garden/*.js`；網址參數 `?preset=default|pour|few|g1a|g1b`（g1b＝v6 帳本，收成過、有大粒；`&decos=1` 另放好五種裝飾；另有 `&toast=1`、`&keep=1`）、`&dock=1`（模擬主站浮動面板）。

## 本機測試伺服器與雲端同步

- 手動試玩：在專案根目錄 `python3 -m http.server 8731 --bind 127.0.0.1`，開 `http://127.0.0.1:8731/?sync-api=<分支預覽站子網域>`（本機預設會打正式站 API，正式站還毋認得新欄位時會洗掉，所以愛指定預覽站；`?sync-api=off` 取消）。
- 開發者面板：網址加 `?garden-dev=1`。
- 預覽各時段光影：Console 輸入 `window.__hakfaGardenNow = new Date(2026,10,28,17,0).getTime(); hakfaGarden.__view().render()`。
