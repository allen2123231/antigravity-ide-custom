# System Patterns：架構、檔案映射與關鍵避坑紀錄

## 1. 全域檔案映射表

| 元件 | 本機部署路徑 | 職責與載入方式 |
|---|---|---|
| 主題與注入樣式核心 | `%APPDATA%\Antigravity IDE\User\settings.json` | ColorCustomizations、`custom-ui-style.stylesheet`、`custom-ui-style.webview.stylesheet`、`custom-ui-style.external.imports`（Repo 範本位於 `config/settings.json`） |
| 輔助快捷鍵 | `%APPDATA%\Antigravity IDE\User\keybindings.json` | 行內 Diff (`ctrl+alt+shift+d`)、上下則對話 (`ctrl+alt+shift+up/down`)（Repo 位於 `config/keybindings.json`） |
| 啟動參數設定 | `%USERPROFILE%\.antigravity-ide\argv.json` | 啟用 `"remote-debugging-port": "9223"` 供一般啟動時直接 DevTools 連線截圖（Repo 範例位於 `config/argv.example.json`） |
| 專屬整合套件主體 | `%USERPROFILE%\.antigravity-ide\extensions\local.antigravity-custom-1.0.0\` | `package.json` + `extension.js`（統一註冊所有指令／視圖／快捷鍵，並透過 `extensionPack` 宣告依賴 `subframe7536.custom-ui-style`；Repo 位於 `extension/local.antigravity-custom-1.0.0/`） |
| 內嵌主題檔案 | `...\local.antigravity-custom-1.0.0\themes\` | 內嵌 `nord-color-theme.json`、`everforest-light.json`、`everforest-dark.json` |
| 左側工作流直欄腳本 | `...\local.antigravity-custom-1.0.0\scripts\left-workflow-rail.js` | 透過 Custom UI Style 注入三層直欄、同步左側面板按鈕、專案對話／帳號頭像鈕與 `data-agy-label` 短名稱 |
| 專案對話抽屜腳本 | `...\local.antigravity-custom-1.0.0\scripts\project-conversations-drawer.js` | 透過 Custom UI Style 注入方案 A 薄毛玻璃浮動抽屜、左側虛擬對話分頁列與 Loopback Bridge 客戶端 |
| Google 帳號切換器腳本 | `...\local.antigravity-custom-1.0.0\scripts\account-switcher.js` | 透過 Custom UI Style 注入 Nord 薄毛玻璃浮動切換卡片、名冊管理、Chrome 多設定檔匯入與並排認證視窗聯動 |
| 磁吸分割線腳本 | `...\local.antigravity-custom-1.0.0\scripts\center-snap.js` | 透過 Custom UI Style 注入拖曳吸附比例與視覺輔助線 |
| 功能模組（Markdown／對話／帳號） | `...\local.antigravity-custom-1.0.0\modules\` | `md-preview-toolbar.js`、`project-conversations.js`、`conversations-store.js`、`reader-panel.js`、`account-switcher.js`、`chrome-window-helper.ps1`（提供右側並排迷你 Chrome 視窗追蹤與認證完成自動 `WM_CLOSE` 回焦 IDE） |
| 擴充套件註冊表 | `%USERPROFILE%\.antigravity-ide\extensions\extensions.json` | 註冊本機自製整合套件 `local.antigravity-custom` |
| 安裝與同步腳本 | `scripts/install.ps1`、`scripts/sync-from-local.ps1` | Windows 一鍵部署／備份與從本機環境同步回 Repo（自動去識別化） |

---

## 2. 關鍵像素幾何公式（以 `1707x1019` 視窗實測驗證）

- **視窗骨架**：`titlebar = 35px`、`statusbar = 22px`、主工作區高 `962px`（`y = 35..997`）。
- **左右直欄與留白**：左側工作流直欄寬 `48px`（`32px` 按鈕左右各 `8px` 置中，右緣貼齊卡片起點 `x = 48px`）；右側 Activity Bar 寬 `42px`，外留白 `6px`。
- **左側 Auxiliary Bar 卡片**：
  - `.header-or-footer`：高 `30px`（`y = 35..65`），`padding: 0 108px 0 58px`（左側膠囊與右側 `[M↓ SKILL.md]` 對稱內縮 `10px`，右側預留 `108px` 給浮動工具按鈕）。
  - `.content`：強制鎖定 `height: calc(100% - 36px)`（`926px`）。
  - `.composite`：`margin: 2px 0 0 48px; width: calc(100% - 47px); height: 100%`（延伸 `1px` 貼合編輯器左緣，配合 `--agy-seam-border` 柔和左／中卡片中縫）→ 實際卡片區間 **`y = 67..993`**。
- **右側 Editor 卡片（開檔與空編輯器完全齊平）**：
  - 開檔時：`.editor-container`（`y = 65..997`）搭配 `clip-path: inset(2px 6px 4px 0px round 0px 12px 12px 0px)` → **`y = 67..993`**。
  - 空編輯器時：`.editor-group-container.empty`（`y = 35..997`）透過 `::before` 搭配 `inset: 32px 6px 4px 0px` → **`y = 67..993`**（開終端機時下方改為 `0px` 與 `.part.panel` 無縫融合）。
- **通知 Toast**：`.notifications-toasts` 設為 `left: 48px !important; z-index: 2700 !important`，避開左側 `42px` 直欄。

---

## 3. 關鍵避坑紀錄（Pitfalls & Solutions）

1. **`AuxiliaryBarPart.updateTitleVisibility()` 導致非 Agent 面板變短 `35px`**
   - **成因**：VS Code 僅在 Agent 頁隱藏 `.title`；切換至 Source Control／Extensions／自訂面板時，`PartLayout` 會扣除 `TITLE_HEIGHT = 35px` 並寫入 `.content` 的 inline `height`。
   - **解法**：強制 `.part.auxiliarybar > .content` 鎖定 `calc(100% - 36px) !important`；將 `.title` 改為 `position: absolute; top: 0; right: 8px; height: 30px` 浮動整合至頂部膠囊列右側，且**不可對 `.title` 加上 `display: flex !important`**（否則會覆寫 Agent 頁的 inline `display: none`）。
2. **左側內建面板文字向右超出裁切 `48px`**
   - **成因**：`.composite` 左移 `margin-left: 48px` 後，內部 `.monaco-pane-view`／`.welcome-view-content` 仍按原容器寬度排版。
   - **解法**：針對 `.part.auxiliarybar > .content > .composite` 內部的 `.monaco-pane-view`、`.pane`、`.pane-body`、`.welcome-view-content` 與 `.monaco-scrollable-element` 加上 `max-width: 100% !important; box-sizing: border-box !important`。
3. **左下角圓角被 `#jetski-frame` 遮切與雙層邊框重影**
   - **成因**：Webview 覆蓋層高度比 `.composite` 多 `3px` 且帶有不透明底色與重複邊框。
   - **解法**：`custom-ui-style.webview.stylesheet` 中將外層設為 `transparent`，`#jetski-frame` 與前後偽元素高度收為 `calc(100% - 3px) !important`，並移除內層重複 `border`。
4. **自訂側欄擴充套件的頂部膠囊 Tab 文字不顯示**
   - **成因**：`viewsContainers.activitybar` 若使用 `.svg` 圖示，VS Code 會渲染為 `.uri-icon` 而非 `.codicon`，導致僅針對 `.codicon::after` 的文字規則不生效。
   - **解法**：`viewsContainers.activitybar` 一律使用內建 Codicon（例如 `"$(comment-discussion)"`）。
5. **`argv.json` 的 `remote-debugging-port` 型別限制**
   - **成因**：`main.js` 的 `l3o()` 僅在 `typeof value === "string" && value` 時才會呼叫 `appendSwitch`。
   - **解法**：必須寫成字串 `"remote-debugging-port": "9223"`，不可寫成數字 `9223`。
6. **專案對話歸屬比對與過期運行狀態誤判**
   - **成因**：部分對話在 `conversation_summaries.db` 的 `workspace_uris` 為空（僅有 `project_id`）；且部分已結束的舊對話在資料庫仍殘留 `CASCADE_RUN_STATUS_RUNNING`。
   - **解法**：先比對 `~/.gemini/config/projects/*.json` 與 `workspace_uris` 建立 `matchedProjectIds`，再納入同 `project_id` 的所有頂層對話；僅在 `status` 為 `RUNNING` **且** `last_modified_time` 距今未滿 10 分鐘時才顯示運行中轉圈圖示。
7. **禁止誤殺桌面版 Antigravity 主程式**
   - 清理卡住的 IDE 背景程序時，務必限定 `ProcessName -eq 'Antigravity IDE'` 且 `Path -like '*Antigravity IDE*'`，不可波及 `Antigravity.exe`。
8. **DOM 腳本與自製擴充套件橋接（StatusBarItem Bridge）**
   - `scripts/account-switcher.js` 屬於瀏覽器渲染層腳本，不能直接呼叫 `vscode.commands.executeCommand`；透過 `local.antigravity-custom` 建立隱藏 `StatusBarItem`（以 CSS `[id^="local.antigravity-custom.bridge"]` 隱藏視覺占位）作為安全橋接，由擴充套件呼叫官方 `antigravity.signOut`、`antigravity.signIn` 與 `antigravity.statusMenu`。
   - 注意 DOM 查詢時**不可**使用 `document.querySelector('#local.antigravity-custom...')`（`.` 會被解析為 class selector），必須使用 `document.getElementById('local.antigravity-custom.bridgeSwitch')`。
   - `vscode.window.createStatusBarItem(id, ...)` 會自動前綴 `${publisher}.${name}.`（即 `local.antigravity-custom.`），因此不可再手動傳入該前綴；且 `text` 不可為空字串，否則 VS Code 會將內層 `<a>` 設為 `display: none`。
9. **VS Code Workbench 強制啟用 Trusted Types**
   - 注入腳本嚴禁使用 `.innerHTML`、`outerHTML`、`insertAdjacentHTML` 或 `document.write`，否則會被 `TrustedHTML` 策略直接阻擋拋錯；所有 DOM 元素與 Codicon 必須使用 `document.createElement` 與 `textContent` 建立。
10. **專案對話方案 A 多視窗 Bridge 與頂部同排分頁列**
    - 每個 IDE 視窗的 `modules/project-conversations.js` 啟動獨立 `127.0.0.1:0` HTTP 伺服器與 24-byte 隨機 `token`（`workbench.html` CSP 原生允許 `connect-src http://127.0.0.1:*`），並透過隱藏 `StatusBarItem`（`local.antigravity-custom.bridgeMeta`）的 `aria-label`（`agy-pc-bridge:<port>:<token>:<rev>:<toggleSeq>:<promotedSeq>`）即時喚醒同視窗的 `scripts/project-conversations-drawer.js`，避免多視窗狀態互相覆蓋。
    - 當左側虛擬分頁數 `>= 2` 且處於 `Agent` 頁時，`#agy-pc-left-tabs` 定位於上方 `.part.auxiliarybar > .header-or-footer`（`y = 35..65`）與 `Agent` 膠囊同一排（三段式：固定分隔線 + 可水平捲動且帶漸層淡出的 `.agy-pc-ltab-scroll` + 固定尾端 `.agy-pc-ltab-tail` 放置 `＋` 與琥珀色 `⚠ N 執行中` 防呆提示），並自動將同排未選中的系統分頁收斂為純圖示及柔化 `Agent` 外框。
    - **Token 化雙色主題架構**：`settings.json` 的 `custom-ui-style.stylesheet` 於 `.monaco-workbench`（Nord 深色）與 `.monaco-workbench.vs`（Everforest Light 淺色）切換 `--agy-shell`、`--agy-card`、`--agy-seam-border` 等 CSS 變數；注入腳本亦同步匹配 `body.vscode-light` 與 `body:has(.monaco-workbench.vs)`。
    - **Webview Overlay 圓角細框同步與滑桿安全區**：VS Code 將 Markdown 預覽等 Webview 掛載於 `.monaco-workbench` 頂層獨立覆蓋層，透過 `left-workflow-rail.js` 的 `syncWebviewOverlayFrames()` 即時同步對應卡片的 `clip-path`、`inset` 與 `::after` 細框；`.monaco-sash::before` 與 `.scrollbar.vertical` 亦透過 `top/bottom` 內縮與 `clip-path` 避開 `12px` 圓角。
    - **原生對話拖曳引用（免按 Shift）**：左側對話 Tab（`.agy-pc-ltab`）與抽屜卡片（`.agy-pc-card`）於 `dragstart` 透過 `application/context-scope-item-cider` 寫入 `ContextScopeItem`（`{ conversation: { id, title, source: '', lastModifiedTime } }`），並以 `e.stopPropagation()` 與 `body.agy-pc-dragging-conv` 強制保持 `iframe.webview` 的 `pointer-events: auto` 避開 VS Code `WebviewWindowDragMonitor` 攔截；抽屜卡片於 `setTimeout(..., 0)` 加上 `.is-drag-pass` 讓抽屜透明穿透露出底下對話窗。
11. **Markdown 原地預覽改用 Custom Editor 同分頁切換**
    - **成因**：內建 `markdown.showPreview`、`markdown.showSource` 與預覽區 `doubleClickToSwitchToEditor` 皆會開啟新的 WebviewPanel 或文字編輯器分頁，導致編輯器分頁列多出 `Preview xxx.md` 或重複分頁。
    - **解法**：`local.md-preview-toolbar` 改用 `reopenActiveEditorWith` 搭配 `vscode.markdown.preview.editor`（內建 `CustomTextEditorProvider`，可保留未存檔內容與捲動位置）與 `default` 在同一分頁內原地切換；並於 `settings.json` 關閉 `markdown.preview.doubleClickToSwitchToEditor` 及隱藏原生 `Show Source` 按鈕。
