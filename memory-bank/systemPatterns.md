# System Patterns：架構、檔案映射與關鍵避坑紀錄

## 2026-12-14　Codex 左右側獨立狀態與同對話互斥守衛

- `project-conversations.js` 的 `codex` 快照拆分 `leftActiveId`/`leftOpenSeq` 與 `rightActiveId`/`rightOpenSeq`/`rightTabThreadId`/`rightTabIsNew`/`rightHasTab`；`localStorage` 對應拆為作用中記憶鍵（`agy-pc-codex-left-active-v1:` / `agy-pc-codex-right-active-v1:`）與分頁清單鍵（`agy-pc-codex-left-tabs-v1:` / `agy-pc-codex-right-tabs-v1:`，初次載入從舊 `agy-pc-codex-tabs-v1:` 無重複遷移）。
- 嚴禁左側 Sidebar Webview 與右側 Custom Editor Webview 同時開啟同一 Codex `threadId`（避免 `openai.chatgpt` `broadcastToAllViews()` 在串流時互搶重繪卡死）：前端透過 `codexTabsBySide` 與 `dedupeCodexSideTabs()` 確保左右 Codex 標籤列（含草稿分頁）嚴格零重複；當左側處於 Gemini 或收合狀態卻需避讓背景存活的左側 Codex Webview 時，後端依據前端傳入的 `leftPanelMode` 在避讓後立即呼叫 `restoreLeftPanelMode()` 切回 Gemini（`agyCodexHandoff.focusAgentSidebar`）或收合側欄，避免左側意外跳回 Codex。
- 左側 Codex 冷啟動採等待 `div[data-agy-wv="aux"] iframe.webview` 掛載後的兩階段冪等還原（`600ms` ＋ `3200ms`，避開 `openai.chatgpt` React 路由約 `2.2–4.1s` 的冷啟窗口，使用者先操作則立即取消）；右側偵測到 `rightTabIsNew === true` 且未綁定對話時於 `350ms` 自動還原至上次右側對話（自動排除左側佔用 ID）。

## 2026-12-13　檔案分頁、Codex 側欄還原與 Markdown 圖表

- 全域 `workbench.editor.enablePreview: false` 關閉檔案的可替換預覽分頁，Explorer 開啟不同檔案時各自保留分頁。
- Codex 左側還原以工作區的 `leftOpenSeq` 與最近一次左側對話 ID 判斷。舊版共享記憶仍可作為初次遷移備援。側欄連結先經 `vscode.env.asExternalUri` 加入視窗識別，再交由 `vscode.open` 導覽。
- Markdown 原地預覽沿用 IDE 的 Markdown 預覽引擎，由 `bierner.markdown-mermaid` 的 Markdown 擴充介面渲染 Mermaid 程式碼區塊。全域安裝腳本從 `extensionPack` 讀取所需套件。

## 2026-12-12　雙腦模式橋接與右側分頁

- `layout-bridge.js` 將 `chatgpt.conversationEditor` 的 `TabInputCustom` 分類為 `codex`，橋接標籤維持 `agy-layout-state:<activeRight>:<hasCodex>:<hasReader>`。前端以 `aria-label` 的 `MutationObserver` 追蹤；左側為 Gemini 且 `hasCodex=1` 時啟用雙區段。
- 右側 Codex 跳轉使用 `vscode.openWith(openai-codex://route/local/<uuid>, 'chatgpt.conversationEditor', { viewColumn, preserveFocus:false, preview:false })`；開新對話使用 `/extension/panel/new`。關閉舊分頁前需重新確認原 `Tab` 物件仍存在，因 `openWith` 可能直接替換它。
- `#agy-pc-right-tabs` 依編輯器 `.title` 定位，`top=title.top`、`left=title.left+10`、`height=30px`、`width=title.width-editorActions.width-18`。只有右側作用中類型是 Codex 時隱藏原生捲動分頁列，切回程式碼立即移除隱藏 class。對話卡片以 `provider:id` 作 Keyed DOM 鍵值。

## 2026-12-12　分頁圖示與雙 AI 底座幾何

- 編輯器 `24px` 膠囊分頁：DevTools 實測 `.tab-label` 為 `22px`，但檔案圖示偽元素 `.monaco-icon-label::before` 與自訂圖示 `.monaco-icon-label-iconpath` 均繼承 `30px` 高度，超出膠囊。兩者統一設為 `16px` 並 `align-self: center`，保留既有檔案圖示來源、預覽斜體、釘選態與分頁淡出。
- 左側直欄雙 AI 底座：外框 `34px`、內距 `2px`、圓角 `11px`；兩顆 `30px` 按鈕間距 `2px`、圓角 `9px`，滑塊在索引 `0/1` 對應 `translate3d(0, 0/32px, 0)`。底座邊框以 inset shadow 繪製，避免實體邊框多占 `1px` 而使滑塊與按鈕錯位。其他原生面板位於獨立容器，左側 Auxiliary Bar 收合時滑塊淡出。
- `127.0.0.1:9223` 已恢復連線；尚須在 IDE 重載後量測全部分頁類型與雙主題畫面。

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
| 功能模組（版面／Markdown／對話／帳號） | `...\local.antigravity-custom-1.0.0\modules\` | `layout-bridge.js`、`md-preview-toolbar.js`、`project-conversations.js`、`conversations-store.js`、`reader-panel.js`、`account-switcher.js`、`chrome-window-helper.ps1`（提供右側並排迷你 Chrome 視窗追蹤與認證完成自動 `WM_CLOSE` 回焦 IDE） |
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
- **Codex 側欄輸入框底部留白**：`PartLayout` 為顯示標題的 Codex 側欄分配較短的分割面板高度，即使標題已移至頂部列。全域樣式讓 `codexSecondaryViewContainer` 內唯一且已展開的合併標題面板使用分割容器的 `height: 100% !important`，Webview 隨錨點尺寸更新。Codex 內部原生輸入區下距為 `16px`，另有約 `0.7px` 卡片邊框，與 Gemini 實測的 `16px` 相差不到 `1px`。
- **Codex 自己的訊息與輸入框**：Webview 樣式限定 `data-codex-window-type="extension"`。使用者氣泡以 `12px` 圓角、`8px` 內距、`80%` 寬度上限排版。輸入框以 `16px` 圓角與內縮輪廓線繪製細框，維持原生底距。兩者共用由 IDE 前景和編輯器背景混合的底色與框線。
- **Codex 對話導覽與全寬排版**：目前版本的原生導覽需至少四則可導覽訊息，且正文容器左側有至少 `48px` 空間。Webview 為導覽保留最多 `56px`，一般導覽標記改成 `6px` 圓點。正文及輸入區解除 `960px` 寬度上限，共用左右對齊線。寬版增加 `8px` 外框邊距，極窄側欄收回左側保留區。
- **Codex 展開與還原圖示**：工作區 CSS 在 `codexSecondaryViewContainer` 掛載時替換頂部按鈕的 `::before` 圖形。原生按鈕依 `aria-checked` 切換，備援按鈕沿用 `codicon-auxiliarybar-restore` 狀態。兩者沿用原有按鈕與動作。
- **右側 Editor 卡片（開檔與空編輯器完全齊平）**：
  - 開檔時：`.editor-container`（`y = 65..997`）搭配 `clip-path: inset(2px 6px 4px 0px round 0px 12px 12px 0px)` → **`y = 67..993`**。
  - 空編輯器時：`.editor-group-container.empty`（`y = 35..997`）透過 `::before` 搭配 `inset: 32px 6px 4px 0px` → **`y = 67..993`**（開終端機時下方改為 `0px` 與 `.part.panel` 無縫融合）。
- **通知 Toast**：`.notifications-toasts` 左距 `48px`，通知卡使用實心 `--agy-card`。專案對話抽屜視口 `#agy-pc-viewport` 掛在 `.monaco-workbench`，讓通知的 `z-index: 3200` 與抽屜的 `2480` 在同一疊放環境比較。若抽屜掛在 `body`，它會位於原生工作區的疊放環境上方，蓋住通知。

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
   - `scripts/account-switcher.js` 與 `scripts/left-workflow-rail.js` 屬於瀏覽器渲染層腳本，不能直接呼叫 `vscode.commands.executeCommand`；透過 `local.antigravity-custom` 建立隱藏 `StatusBarItem`（以 CSS `[id^="local.antigravity-custom.bridge"]` 隱藏視覺占位）作為安全橋接，由擴充套件呼叫官方 `antigravity.signOut`、`antigravity.signIn`、`antigravity.statusMenu` 及版面容器指令 `workbench.action.toggleAuxiliaryBar`／`workbench.action.togglePanel`（避免誤用 `Toggle Agent` 導致非 Agent 視圖收合時跳回 Agent）。
   - 注意 DOM 查詢時**不可**使用 `document.querySelector('#local.antigravity-custom...')`（`.` 會被解析為 class selector），必須使用 `document.getElementById('local.antigravity-custom.bridgeSwitch')`。
   - `vscode.window.createStatusBarItem(id, ...)` 會自動前綴 `${publisher}.${name}.`（即 `local.antigravity-custom.`），因此不可再手動傳入該前綴；且 `text` 不可為空字串，否則 VS Code 會將內層 `<a>` 設為 `display: none`。
9. **VS Code Workbench 強制啟用 Trusted Types**
   - 注入腳本嚴禁使用 `.innerHTML`、`outerHTML`、`insertAdjacentHTML` 或 `document.write`，否則會被 `TrustedHTML` 策略直接阻擋拋錯；所有 DOM 元素與 Codicon 必須使用 `document.createElement` 與 `textContent` 建立。
10. **專案對話方案 A 多視窗 Bridge 與頂部同排分頁列**
    - 每個 IDE 視窗的 `modules/project-conversations.js` 啟動獨立 `127.0.0.1:0` HTTP 伺服器與 24-byte 隨機 `token`（`workbench.html` CSP 原生允許 `connect-src http://127.0.0.1:*`），並透過隱藏 `StatusBarItem`（`local.antigravity-custom.bridgeMeta`）的 `aria-label`（`agy-pc-bridge:<port>:<token>:<rev>:<toggleSeq>:<promotedSeq>`）即時喚醒同視窗的 `scripts/project-conversations-drawer.js`，避免多視窗狀態互相覆蓋。
    - 當處於 `Agent` 頁且有開啟中對話（`>= 1`）時，`#agy-pc-left-tabs` 永遠顯示於上方 `.part.auxiliarybar > .header-or-footer`（`y = 35..65`，消除重複 `[Agent]` 膠囊；對 `.composite-bar-container` 採 `opacity: 0; visibility: hidden; pointer-events: none` 隱藏視覺但不設 `display: none`，保留 DOM 供 `readNativeAuxTabs()` 同步與點擊切換）；採用 `flex: 0 0 auto` 可讀寬度橫向捲動（`22px` 漸層淡出＋切換分頁自動 `scrollIntoView`）、非作用中分頁 Hover 覆蓋 `×` 鈕，以及尾端「已開分頁計數下拉選單 `#agy-pc-tabs-menu`（支援總覽快切、關閉其他與直接拖曳引用）」＋`＋`（直接開新 AI 對話）＋琥珀色 `⚠ N 執行中` 防呆提示。並排展開對話側欄時，左半邊顯示 `#agy-pc-dock-header`（`left: 48px, width: dockW`），`#agy-pc-left-tabs` 自動對齊至 `headerRect.left + 48 + dockW + 6 + 10`（具備 `12px` 左圓角之 Agent 對話卡片正上方）。
    - **Token 化雙色主題架構**：`settings.json` 的 `custom-ui-style.stylesheet` 於 `.monaco-workbench`（Nord 深色）與 `.monaco-workbench.vs`（Everforest Light 淺色）切換 `--agy-shell`、`--agy-card`、`--agy-seam-border` 等 CSS 變數；注入腳本亦同步匹配 `body.vscode-light` 與 `body:has(.monaco-workbench.vs)`。
    - **Webview Overlay 圓角細框同步與滑桿安全區**：VS Code 將 Markdown 預覽等 Webview 掛載於 `.monaco-workbench` 頂層獨立覆蓋層，透過 `left-workflow-rail.js` 的 `syncWebviewOverlayFrames()` 即時同步對應卡片的 `clip-path`、`inset` 與 `::after` 細框；`.monaco-sash::before` 與 `.scrollbar.vertical` 亦透過 `top/bottom` 內縮與 `clip-path` 避開 `12px` 圓角。
    - **原生對話拖曳引用（免按 Shift）**：左側對話 Tab（`.agy-pc-ltab`）與抽屜卡片（`.agy-pc-card`）於 `dragstart` 透過 `application/context-scope-item-cider` 寫入 `ContextScopeItem`（`{ conversation: { id, title, source: '', lastModifiedTime } }`），並以 `e.stopPropagation()` 與 `body.agy-pc-dragging-conv` 強制保持 `iframe.webview` 的 `pointer-events: auto` 避開 VS Code `WebviewWindowDragMonitor` 攔截；抽屜卡片於 `setTimeout(..., 0)` 加上 `.is-drag-pass` 讓抽屜透明穿透露出底下對話窗。
11. **Markdown 原地預覽改用 Custom Editor 同分頁切換**
    - **成因**：內建 `markdown.showPreview`、`markdown.showSource` 與預覽區 `doubleClickToSwitchToEditor` 皆會開啟新的 WebviewPanel 或文字編輯器分頁，導致編輯器分頁列多出 `Preview xxx.md` 或重複分頁。
    - **解法**：`local.md-preview-toolbar` 改用 `reopenActiveEditorWith` 搭配 `vscode.markdown.preview.editor`（內建 `CustomTextEditorProvider`，可保留未存檔內容與捲動位置）與 `default` 在同一分頁內原地切換；並於 `settings.json` 關閉 `markdown.preview.doubleClickToSwitchToEditor` 及隱藏原生 `Show Source` 按鈕。
12. **SQLite WAL `-shm` 唯讀查詢自我觸發 `fs.watch` 無限閃爍迴圈與 Keyed DOM 增量渲染**
    - **成因**：在 Windows 上對 WAL 模式的 `conversation_summaries.db` 執行唯讀查詢（`new DatabaseSync(dbPath, { readOnly: true })`）仍會更新共享記憶體索引檔 `conversation_summaries.db-shm` 並觸發 `fs.watch` `change` 事件；若監聽條件寫成 `filename.startsWith('conversation_summaries.db')`，會導致「讀取 DB → 觸發 `-shm` 事件 → 遞增 `rev` → 前端重抓 `/state` 再讀 DB」每 `500ms` 無限循環，加上前端 `textContent = ''` 全量重建造成清單持續閃爍、Hover 消失與點擊漏接。
    - **解法**：後端 `fs.watch(ANTIGRAVITY_DIR)` 嚴格限定僅處理 `conversation_summaries.db` 與 `conversation_summaries.db-wal`（忽略 `-shm`／`-journal` 及註解目錄 `.tmp-*` 暫存檔），並以 SHA-1 快照雜湊去重與記憶體快取供 `/state` 與 `TreeView` 共用；前端 `project-conversations-drawer.js` 與 `reader-panel.js` 全面改為依 `data-conv-id`／`data-tab-id` 原地差量更新（`postMessage` 局部刷新與拖曳期間渲染鎖定），確保背景對話執行中亦零閃爍。
13. **Explorer 外殼層級常駐側欄與並排 Webview 幾何連動（`#agy-pc-viewport` + `agy-pc-docked`）**
    - **智慧雙模與外殼層級**：以 `.part.auxiliarybar` 寬度（`>= 620px`）決定是否啟用停靠推擠並排（`agy-pc-docked`）。並排時計算 `effectiveDockW = clamp(dockWidth, 200, min(340, auxWidth - 48 - 320 - 6))` 並寫入 `--agy-pc-dock-width` 與 `--agy-pc-aux-width`；側欄本身直接融入 `--agy-shell`（無邊框、無卡片底色、起點 `y = 65` 齊平右側 `Explorer`），並於側欄與 Agent 卡片之間保留對稱 `6px` 留白，使 `.part.auxiliarybar > .content > .composite` 與 `div[data-agy-wv="aux"]` 維持完整 `12px 0 0 12px`（`11px 0 0 11px`）左圓角。右側 `.agy-pc-dock-resizer` 拖曳期間暫停 Webview `pointer-events`。當左側寬度 `< 620px` 時自動退化為常駐覆蓋模式；切去其他面板時僅暫時隱藏視覺而不重設 `uiState.isOpen`，切回 `Agent` 即自動恢復常駐展開。
14. **防止瀏覽器注入腳本的每幀 `MutationObserver` 死迴圈與多視窗同時還原**
    - **CSSOM `clip-path` 正規化陷阱**：Chromium 讀回 `el.style.clipPath` 時會將 `0px`／重複圓角縮寫正規化，造成 `el.style.clipPath !== clipPath` 永遠為 `true`。搭配監聽 `style` 的 `ovObs` 會形成每幀重算 GPU 遮罩的死迴圈；改以 `data-agy-clip` 字串比對、僅在 `!el.style.clipPath` 時補寫，並以 `applyingOverlayClip` 旗標保護。
    - **觀察器內禁先 `remove` 再 `add` 同一 class 與無過濾子樹監聽**：在 `MutationObserver` 觸發的函式內先對目標移除 class 再立刻加回（如 `positionRightTabsBar()` 的 `.agy-pc-right-codex-active`），即使最終類別沒變仍會產生兩筆 `attributes` 異動而自我喚醒成死迴圈；應先算出目標再差量切換。監聽 `.part.editor` 時務必過濾 `.editor-container` 內部編輯器與 `.monaco-scrollable-element` 捲動雜訊，避免游標／語法高頻異動拖垮渲染執行緒。
    - **視窗還原上限**：設定 `"window.restoreWindows": "one"`，避免多視窗殘留在 `storage.json` 時一啟動就同時拉起多個實例疊加負載。
15. **`google.google-antigravity` 工作區狀態膨脹導致同步 `jsdiff` 鎖死 Extension Host**
    - **成因**：當 AI 在工作區編輯大型檔案（如 1 MB 級 i18n JSON）後未 Accept/Reject，會在 `%APPDATA%\Antigravity IDE\User\workspaceStorage\<hash>\state.vscdb` 的 `google.google-antigravity` 鍵下累積數 MB 的 `jetski.pendingInlineEdits` 與 `jetski.reviewedContents`。每次啟動 IDE 時，`agy/vscode/extension.js` 的 `handleAddAgentEdit` → `renderTextEdit` → `structuredPatch` 會在 Extension Host 主執行緒同步執行 `jsdiff`，導致 98–99.5% CPU 鎖死與 `No ptyHost heartbeat`。
    - **解法**：關閉 Antigravity IDE 後備份該工作區 `state.vscdb`，將 `google.google-antigravity` 內的 `jetski.pendingInlineEdits` 歸零（`[]`）、清空 `jetski.reviewedContents`／`jetski.contentSnapshots`／`jetski.resolvedHunks`（保留 `lastConversationId`）並執行 `VACUUM`。此操作不影響磁碟上的任何原始碼檔案。

## Codex 指令與介面整合

### 對話輸入區幾何

Codex 輸入框比照 Gemini 原生樣式，以 IDE 背景色混入 5% 前景色作為底色，混入 9.75% 前景色作為框線。空附件列不保留垂直內距，堆疊版型調整工具列與輸入文字內距，使空白輸入框高約 82px，文字增加時仍可伸展。

Gemini 的 `autoscroll-viewport` 使用 Chromium 原生 `scroll-marker-group`，每則已呈現的 `user-message` 產生一個可跳轉的圓點，並用 `:target-current` 標示目前位置。

當左側面板開啟且下方面板關閉時，Codex 編輯器 iframe 高度扣除 5 CSS px，使左右輸入區落在同一基線。Codex 對話導覽留白使用欄寬依比例增加，最大 56px，讓窄欄能騰出更多空間給訊息與輸入區。

### 右側單一編輯器群組
`settings.json` 隱藏所有編輯器標題列的 `Split Editor` 動作，`keybindings.json` 解除 `Ctrl+\\` 對 `workbench.action.splitEditorRight` 的繫結；Markdown 工具列移除 `openFocusSplit` 並只提供原地預覽。`layout-bridge.js` 透過 `tabGroups.onDidChangeTabGroups` 偵測群組數超過一個後排程 `workbench.action.joinAllGroups`，合併期間以旗標避免重入。程式碼與 Codex 仍可在同一群組內切換分頁。

modules/codex-handoff.js 註冊 agyCodexHandoff 指令。計畫檔優先採用目前 Markdown，其次取第一個工作區的 .codex/PLAN.md。Ctrl+Alt+Enter 附掛計畫與準備剪貼簿提示詞，Ctrl+Alt+X 開啟 Codex 側欄，Ctrl+Alt+Shift+X 開啟編輯器分頁。Shift+點擊 @ 經 bridgeSendToCodex 傳送目前選取段落或檔案。直欄切換至 Codex 前收起對話抽屜，透過 bridgeOpenCodex 聚焦側欄；展開專案對話前先選取 Agent。原生 URI 圖示保留固定遮罩尺寸，膠囊短名稱繪於父元素，避免被 SVG 遮罩裁掉。Webview 依所在卡片套用 aux 或 editor 裁切與編輯器細框。

### 編輯器反白浮動條（方案 2）

left-workflow-rail.js 掃描編輯器內現有的 div.antigravity-nudge，並透過 MutationObserver 處理後續新增的浮動條。ul.primary 以原生按鈕結構插入「送 Codex」、「側欄」、「分頁」，並在浮動條保留 data-agy-codex-nudge 標記避免重複。mousedown 取消預設行為並停止冒泡，以保留編輯器焦點與反白段落；click 觸發橋接後收起浮動條。「分頁」使用 bridgeOpenCodexPanel（優先序 -9985），呼叫 openCodexSidePanel。「側欄」先收合專案對話抽屜。頂部膠囊的 .action-item.checked 套用 --agy-fg-active，讓父元素的短名稱與圖示同步使用選中態顏色。
反白浮動條三顆按鈕各寬 24px，以 send、layout-sidebar-left、split-horizontal 顯示圖示，title 與 aria-label 提供操作名稱。以編輯器可視邊界和主列實際寬度計算水平位移，編輯器尺寸或原生浮動條位置變更時重算，兩側預留 4px。

### 雙 AI 操作 Phase 1
浮動條保留原生 Chat 節點與事件，從原 .keybinding 讀取實際快捷鍵並放入提示；兩顆主動作採 14px currentColor 遮罩與中文文字，直欄採 19px。Agent 內嵌 jetski 拱門，Codex 優先沿用原生分頁遮罩，缺少時使用內嵌 blossom。@ 點擊與提示均依側欄可見狀態及選中頁決定目的地，Shift 反向。Ctrl+Alt+X 依 Codex 檢視可見狀態選擇開啟 Codex 或聚焦 Agent；聚焦 Agent 依序嘗試三個相容指令。計畫交棒保留快捷鍵與命令。URI 膠囊短名稱明確使用 inline-block；Webview 的 editor 與 sideBar 背景跟隨 Nord／Everforest Light，通用捲動條使用低優先序並排除 jetski-frame。

### 雙 AI 專案對話 Phase 2
codex-conversations-store.js 以唯讀連線查詢 state_5.sqlite，在 finally 關閉連線，缺少 node:sqlite 時以 Python SQLite 唯讀備援。依正規化工作區路徑比對，支援 Windows 兩種擴充路徑前綴與 file URI。逐字稿只擷取 JSONL 的使用者與助手文字及工具名稱。雙快照合併計算 SHA-1，Codex 監看僅接收主檔與 -wal，400ms 去彈跳。橋接保留 Gemini 頂層契約，Codex 資料置於 codex 欄位，對話透過 IDE URI 跳轉，閱讀器用 provider:id 識別。兩套分頁各用自己的工作區儲存鍵；抽屜共用原有停靠與寬度記憶。Codex 列提供唯讀對照與複製 ID。Ctrl+Alt+L 只在 editorTextFocus 生效。

### Phase 2 實測精修
頂部分頁列依可見的原生側欄標題寬度預留右側空間，標題尺寸改變時重算。Codex 三個 ＋ 共用新對話流程。草稿留在視窗記憶體，以開啟時的已知 ID 辨認後續新增的專案對話，落庫後在同一分頁位置更新標題及 ID。工作區分開儲存有效分頁和最後作用中 ID。首次切到 Codex 時等待 250ms 後還原有效對話，使用者先開新對話或切頁會取消等待。

### 中縫分割把手與左右雙槽矩陣（方案 B）
- **狀態橋接（`modules/layout-bridge.js`）**：透過隱藏 `StatusBarItem` `bridgeLayoutState`（`-9983`）將右側 `activeTabGroup.activeTab` 分類（`code` / `codex` / `gemini-read`）及是否存在已開分頁（`agy-layout-state:<activeRight>:<hasCodex>:<hasReader>`）即時同步至 `aria-label`；並註冊 6 條 `agyLayout.focusLeftGemini` / `focusLeftCodex` / `collapseLeft` / `focusRightCode` / `focusRightCodex` / `focusRightGeminiReader` 指令（對應 `bridgeSplit*` 隱藏項目）。切回 `程式碼` 時優先還原 `lastCodeTabRef` 而不關閉 Codex 或對照分頁；切往 `Codex` 或 `Gemini 讀` 時優先複用既有分頁。
- **最新 Gemini 對照頁（`modules/project-conversations.js`）**：註冊 `agyProjectConversations.openLatestGeminiReader`，優先開啟與目前 `activeId` 不同的最新未封存 Gemini 對話唯讀對照頁。
- **三態中縫把手與比例合成拖曳（`scripts/center-snap.js`）**：於 `.monaco-workbench` 掛載 `#agy-split-handle`（`z-index: 2470`）與 `#agy-split-popover`（`z-index: 2550`），採 `220ms` Hover Intent 防誤觸；拖曳把手時轉發 `mousedown` 至主中縫 `.monaco-sash.vertical`；`applyMainSplitRatio(ratio)` 透過 `suppressSnapDuringSyntheticDrag` 合成 Sash 拖曳精準切換 `33% / 50% / 67%`；右側或左側全屏時自動轉為貼邊小耳朵並支援單擊還原 `prevLayout`。
