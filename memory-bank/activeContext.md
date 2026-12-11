# Active Context：當前進度與待確認事項

**最後更新**：2026-12-11

## 當前焦點
1. **修復帳號切換器方案 1 套件衝突並整併至 `local.antigravity-custom@1.0.0`**（2026-12-11）：
   - 清除前次跨對話殘留的獨立 `local.account-switcher-1.0.0` 套件（避免與 `local.antigravity-custom` 重複註冊 `agyAccountSwitcher.*` 指令導致 `command already exists` 啟動拋錯失效）。
   - 將 `chrome-window-helper.ps1`（強化多螢幕工作區定位備援）與並排認證視窗／自動關閉回焦邏輯完整合入 `local.antigravity-custom-1.0.0/modules/account-switcher.js`，並統一 `scripts/account-switcher.js` 的所有橋接 ID 為 `local.antigravity-custom.*`，同步回 Repo。
2. 已完成 **GitHub 公開專案打包與去識別化**（`allen2123231/antigravity-ide-custom`）：將專屬整合套件 `local.antigravity-custom@1.0.0`、範本化全域設定（`__USERPROFILE__`）、一鍵安裝腳本（`scripts/install.ps1`）、本機同步備份腳本（`scripts/sync-from-local.ps1`）與 `README.md` 納入 Git 版本控制並推送至 GitHub。

## 近期剛完成的變動（2026-12-10）
1. **GitHub 專案打包與跨機部署腳本（`antigravity-ide-custom`）**：
   - 收錄 `extension/local.antigravity-custom-1.0.0/` 完整原始碼與內嵌主題。
   - 建立 `config/settings.json`（以 `__USERPROFILE__` 範本化）、`config/keybindings.json` 與 `config/argv.example.json`。
   - 建立 Windows PowerShell 5.1 相容的 `scripts/install.ps1`（自動備份、安裝 `custom-ui-style`、部署套件並安全更新 `extensions.json`）與 `scripts/sync-from-local.ps1`（同步回 Repo 並內建隱私自檢）。
   - 完成 `AGENTS.md` 與 `memory-bank/` 全面去識別化，並加上 `README.md` 與 MIT `LICENSE`。
1. **左側對話分頁列與抽屜精修（`project-conversations-drawer.js`）**：
   - 重構 `#agy-pc-left-tabs` 為三段式（固定分隔線 + 可橫向捲動 `.agy-pc-ltab-scroll` 含滾輪支援與漸層淡出 + 固定尾端 `.agy-pc-ltab-tail` 放置 `＋` 與 `⚠ N 執行中`），徹底防止警示徽章被裁切。
   - 補齊 `box-sizing: border-box` 使分頁膠囊高度精準齊平 `24px`；開啟對話分頁時柔化原生 `Agent` 外框並以最後一個可見系統圖示右緣定位起點（附 `180ms` 補算），消除雙亮框與分隔線偏移。
   - 統一抽屜 `bottom: 26px`、Toast `left: 56px; bottom: 34px; z-index: 2690`，並補上 `body:has(.monaco-workbench.vs)` 淺色匹配。
2. **左右直欄像素對齊、圖示柔化與分頁淡出（`left-workflow-rail.js`）**：
   - 移除左側直欄 `border-right`、將寬度由 `42px` 調整為 `48px`（使 `32px` 按鈕在 `0..48px` 槽道中呈現 `8px / 8px` 置中，Tooltip `left: 44px`），並將按鈕 `margin` 調整為 `6px auto`、徽章 `top/right: -5px`，與右側 Activity Bar 垂直對齊誤差為 `0px`（`y = 45` 起點、步距 `44px`）。
   - 版面三兄弟統一採用細線框圖示，開啟態改以底緣 `10px × 2px` 冰藍微光條呈現；補齊 `--agy-rail-*` 淺色變數。
   - 新增編輯器分頁列水平溢位偵測（`.agy-ed-tabs-fade-left/right`），以 `20px` 漸層遮罩取代硬切檔名。
3. **帳號切換器方案 1 並排視窗與磁吸分割線對齊／淺色相容（`scripts/account-switcher.js`、`modules/account-switcher.js`、`modules/chrome-window-helper.ps1`、`center-snap.js`）**：
   - 統一帳號彈窗 `bottom: 26px`、迷你膠囊 `bottom: 28px`、Toast `left: 56px; bottom: 34px; z-index: 2690`，補齊 `body:has(.monaco-workbench.vs)` 淺色樣式與 `<option>` 底色。
   - 於 `local.antigravity-custom` 內建 `modules/chrome-window-helper.ps1` Win32 視窗定位腳本：切換帳號時於 IDE 右半邊開啟對齊的迷你 Chrome 認證視窗（保留左半邊不遮擋 `Continue with Google`），登入完成後自動透過 `WM_CLOSE` 溫和關閉該臨時視窗並將 Antigravity IDE 拉回前景；表單與匯入抽屜亦提供「認證後自動關閉右側小視窗並回焦 IDE」開關。
   - `center-snap.js` 依淺／深色模式動態切換輔助線與比例膠囊配色。
4. **全域主題 Token 化與版面精簡（`settings.json`）**：
   - 新增 `"[Everforest Light]"` `colorCustomizations` 與 `.monaco-workbench.vs` CSS Token（`--agy-shell` / `--agy-card` 等），並於 `webview.stylesheet` 同步支援深淺色與柔化 Markdown `pre` 區塊邊框。
   - 統一編輯器分頁 `.label-name` 為 `12px / 500`（`padding: 0 8px 0 11px`）；隱藏右側 Activity Bar 重複的 `Conversations` 圖示與編輯器右上角 `Go Back` / `Go Forward`；將左側 `.composite` 寬度調整為 `calc(100% - 47px)` 柔和左／中卡片中縫。

## 待使用者確認／操作事項
1. **重載套用最新專屬套件與腳本路徑**：
   - 請於 Antigravity IDE 按 `Ctrl+Shift+P` 執行 **`Custom UI Style: Reload`**（套用新的 `scripts/` 路徑並重啟視窗，同時載入 `local.antigravity-custom` 與內嵌主題）。
   - 若重載後 Extensions 面板未即時刷新，可再執行一次 **`Developer: Reload Window`**。

## 5. 嚴謹 UI/UX 深度結構修復（7 大項）
   - **滑桿與捲動條避開圓角（`settings.json`）**：限縮 `.monaco-sash` 高亮條（垂直 `top: 44px; bottom: 16px`、水平 `left: 16px; right: 20px`）並以 `clip-path` 與圓角滑塊保護左／中／右卡片及 Webview 捲動條不壓到 `12px` 圓角。
   - **動態同步 Webview 覆蓋層圓角與細框（`left-workflow-rail.js`）**：新增 `syncWebviewOverlayFrames()`，自動偵測掛載於 `.monaco-workbench` 的編輯器／左側 Agent Webview 覆蓋容器，即時同步 `clip-path` 圓角、留白與 `::after` 細框（修復 Markdown 預覽等覆蓋層覆蓋圓角與底部錯階 `4px` 問題），並將編輯器分頁列漸層遮罩加寬至 `28px`（外加 `margin-right: 8px` 呼吸間距）。
   - **修復 Markdown `<pre><code>` 條紋破版（`settings.json`）**：將行內碼樣式限定為 `:not(pre) > code` 並明確清除 `pre code` 背景與內距。
   - **打通 `x = 24px / 48px` 左側縱軸（`settings.json`）**：將 `.window-appicon` 與 `#status.host` 寬度統一為 `48px` 居中，與左側工作流直欄完全同軸。
   - **對話分頁列與抽屜體驗升級（`project-conversations-drawer.js`）**：分頁捲動區改 `flex: 0 1 auto`（`max-width: 210px`）讓 `＋` 鍵緊跟分頁、新增抽屜背景遮罩 `#agy-pc-backdrop`（拖曳穿透自動隱藏）、移除過寬 hint 行精簡頂部高度、過濾 `preview === title` 重複摘要，並將深／淺色次要文字與 Statusbar／Explorer 對比度全面拉升至 WCAG AA 以上。
1. **重載套用最新樣式與腳本**：請於 Antigravity IDE 按 `Ctrl+Shift+P` 執行 **`Custom UI Style: Reload`**，套用後可再進行 DevTools 截圖驗收。
