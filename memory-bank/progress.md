# Progress：功能里程碑清單

## 2026-12-15　緊急修復：Antigravity IDE 工作區狀態庫膨脹與 Extension Host 卡死

- [x] 分析 `exthost-*.cpuprofile` 確認 98–99.5% CPU 卡死於 `agy/vscode/extension.js` 的 `handleAddAgentEdit` → `renderTextEdit` → `structuredPatch` 同步 `jsdiff` 運算。
- [x] 備份並清理 `t3code` 工作區 `workspaceStorage/c1b09607d7009c537b77acf71afe18d8/state.vscdb` 內 18.42 MB 的 `jetski.pendingInlineEdits`／`jetski.reviewedContents` 並執行 `VACUUM`（檔案由 `42.01 MB` 縮減至 `64 KB`）。
- [x] 實機重啟 `Antigravity IDE`（`20261215T120831`）驗證零 `UNRESPONSIVE`、零 `large extension state`、零 `No ptyHost heartbeat`，且 `workbench.html` 注入無重複。
- [x] 新增 `modules/state-guard.js` 狀態庫膨脹預警與一鍵安全清理重啟功能（`agyStateGuard.inspectNow` / `agyStateGuard.cleanAndRestart`），同步至全域擴充套件並通過語法、SHA-256 與模擬清理測試（3.91 MB → 12.0 KB，保留 `lastConversationId`）。
- [ ] 待使用者於 Antigravity IDE 執行 `Developer: Reload Window` 載入新版 `local.antigravity-custom`。

## 2026-12-14　Codex 側欄不跳轉保護 ＆ 雙側標籤頁零重複

- [x] 後端 [project-conversations.js](../extension/local.antigravity-custom-1.0.0/modules/project-conversations.js) 接收 `leftPanelMode`（`gemini` / `codex` / `collapsed` / `other`），避讓背景左側 Codex 後依 `restoreLeftPanelMode()` 立即還原非 Codex 面板並維持右側焦點，且不顯示左側切換 Toast。
- [x] 前端 [project-conversations-drawer.js](../extension/local.antigravity-custom-1.0.0/scripts/project-conversations-drawer.js) 將 Codex 分頁拆分為獨立互斥的 `codexTabsBySide.left` 與 `codexTabsBySide.right`（`agy-pc-codex-left-tabs-v1:` / `agy-pc-codex-right-tabs-v1:`），支援舊鍵自動零重複遷移與 `dedupeCodexSideTabs()` 嚴格去重，確保雙側同為 Codex 時無任何重複標籤頁或草稿混入。
- [x] 已同步本機全域擴充套件，通過 `node --check`、SHA-256 一致性、Trusted Types 檢查，以及第二輪前後端模擬測試（`BACKEND_ROUND2_TESTS_PASSED`、`FRONTEND_ROUND2_TESTS_PASSED`）。
- [ ] 待使用者執行 `Custom UI Style: Reload` 與 `Developer: Reload Window` 後實機驗收。

## 2026-12-14　Codex 冷啟動還原 ＆ 雙側同對話強制互斥防撞

- [x] 後端 [project-conversations.js](../extension/local.antigravity-custom-1.0.0/modules/project-conversations.js) 分離追蹤 `codexLeftActiveId` 與 `codexRightActiveId`、回報 `rightTabThreadId`/`rightTabIsNew`/`rightHasTab`、新增 `ensureCodexExtensionActive()` 與 `bindActive` 原地綁定，並在左右開啟與 `tabGroups.onDidChangeTabs` 實作同對話強制互斥避讓。
- [x] 前端 [project-conversations-drawer.js](../extension/local.antigravity-custom-1.0.0/scripts/project-conversations-drawer.js) 分離左右側 `localStorage` 與分頁高亮（含 `.is-other-side` 跨側提示）、加入右側 `new` 空白頁自動還原（350ms）與左側等待 Webview 掛載的兩階段冷啟動冪等還原（600ms ＋ 3200ms），並修補草稿落庫 `bindActive` 與自動還原搶佔重挑邏輯。
- [x] 已同步本機全域擴充套件，通過全部 JS `node --check`、SHA-256 一致性、Trusted Types 禁用 API 零命中，以及後端／前端模擬測試（`BACKEND_SIM_TESTS_PASSED`、`FRONTEND_SIM_TESTS_PASSED`）。
- [ ] 待使用者執行 `Custom UI Style: Reload` 與 `Developer: Reload Window` 後，進行實機雙側 Codex 開啟與重開驗收。

## 2026-12-14　緊急修復：啟動多開與每幀死迴圈卡死

- [x] 清理 `storage.json` 殘留的 4 個還原視窗並加入 `"window.restoreWindows": "one"`，避免啟動同時拉起多視窗。
- [x] 修復 `left-workflow-rail.js` Webview `clip-path` 每幀死迴圈（移除 CSSOM 字串比對並加上 `applyingOverlayClip` 護欄）與 `edObs`／`scroll` 過度監聽。
- [x] 修復 `project-conversations-drawer.js` `positionRightTabsBar()` 先移再加 class 導致 `editorTabObs` 每幀自我觸發死迴圈，並收斂 `.editor-container` 雜訊過濾；新增 `layout-bridge.js` 狀態標籤去重。
- [x] 同步全域擴充套件並直接修補已注入的 `external.module.js`、去重 `workbench.html`；JSON、27 支 JS 語法、SHA-256、Trusted Types 與 HTML 標籤檢查全數通過。

## 2026-12-13　Explorer、Codex 還原與 Mermaid

- [x] Explorer 雙擊開兩個檔案時保留兩個正式分頁，重開同一檔會聚焦既有分頁。
- [x] 左側 Codex 的首次還原可在右側已開其他對話時執行。實測確認視窗路由與原對話紀錄載入。
- [x] 全域部署 `bierner.markdown-mermaid` 並納入擴充套件安裝清單。IDE 日誌確認擴充套件啟用，Chromium 測試成功渲染流程圖與循序圖。

## 2026-12-13　最多二分與程式碼分屏

- [x] 右側小耳朵、分屏列及橋接只開放程式碼分屏。Codex 全螢幕的比例按鈕還原左側 AI 欄與主工作區比例。
- [x] 展開左側 AI 欄或切入 Codex 時合併右側群組。獨立 IDE 視窗以實際操作驗證兩欄限制、分屏、合併及比例切換。全域副本與靜態檢查通過。

## 2026-12-13　右緣貼邊小耳朵

- [x] 修正單群組保護誤合併小耳朵建立的雙欄，並限制左欄 Webview 寬度以防跨過中縫。已同步全域並通過靜態檢查。
- [x] 實際點擊驗證 Codex／程式碼兩欄、程式碼雙欄、三段比例與合併。重載期間 Codex Webview 曾啟動逾時，恢復後確認分屏與合併皆可正常使用原對話。

## 2026-12-12　Codex 輸入框比照 Gemini 與 Gemini 訊息導覽圓點

- [x] 以 Gemini 原生輸入框為基準，對齊 Codex 配色與空白輸入框尺寸。Gemini 左側圓點已驗證可跳轉至使用者訊息。

## 2026-12-12　左右對話輸入框對齊

- [x] 完成目前 Nord 雙 Codex 畫面的截圖及 DOM 驗證，將兩側輸入框底緣對齊至 1 CSS px 內，並縮減窄欄留白。

## 2026-12-12　右側編輯器單一群組

- [x] 隱藏原生分割按鈕、解除 `Ctrl+\\` 分割快捷鍵、移除 Markdown 並排預覽入口。
- [x] 新增群組變動後自動合併保護，涵蓋程式碼與 Codex 分頁；同步全域副本並完成語法、設定及守衛邏輯檢查。
- [ ] 待一次 IDE 重載後，在實際操作中驗證滑鼠、快捷鍵、命令選單與拖曳分割均無法留下第二群組。

## 2026-12-12　雙腦模式（左 Gemini ＋ 右 Codex）

- [x] 統一 Gemini 與左／右 Codex 分頁關閉邏輯（`project-conversations-drawer.js`）：單一真實對話分頁皆顯示 `×`，關閉最後一個分頁時自動進入新對話視窗與草稿分頁（含兩側皆 Codex）。
- [x] 實作雙 Codex 模式焦點跟隨（Focus-Follow）與雙側狀態標示（`project-conversations-drawer.js`）：自動追蹤左／右 Codex 面板與 `iframe` 焦點（切去程式碼不誤觸）、標題列焦點指示膠囊、清單「左 / 右」雙側徽章與淡框區分，並將 Hover「複製對話 ID」替換為「開到右側／左側 Codex」快捷鈕。

- [x] 完成右側 Codex Custom Editor 分類、指定對話與開新對話路由、單一槽位清理及作用中對話同步。
- [x] 完成右側單層對話分頁列、返回程式碼、共用 Codex 分頁記憶及 Gemini／Codex 雙區段專案對話側欄。
- [x] 修復 Gemini 按 `＋` 開新對話立即建立「新對話」草稿分頁並於首則訊息落庫後原位升級（`GEMINI_DRAFT_TAB_ID`）。
- [x] 修復右側 Codex 切換／開新對話殘留雙分頁問題（改以最新 `findRightCodexTabs()` 關閉舊槽位），並在切回程式碼分頁時透過 `syncHiddenCodexEditorTabs()` 隱藏程式碼分頁列中的 Codex 原生標籤。
- [x] 精簡中縫分割切換選單（`center-snap.js`）：移除右側「Gemini 讀」，使雙槽矩陣達成左右 3 vs 3 完美對稱（`[Gemini, Codex, 收合左欄]` vs `[程式碼, Codex, 收合右欄]`）。
- [x] 新增右側全螢幕分屏支援（`layout-bridge.js` + `center-snap.js`）：於右側全螢幕編輯器右緣中央新增鏡像貼邊小耳朵 `#agy-editor-split-ear`（單擊向右分屏顯示檔案／程式碼，已分屏則合併單欄；看 Codex 時智慧將既有程式碼開到右半邊並排），並於小耳朵選單提供「向右分屏／合併單欄」與 `33% / 50% / 67%` 分屏比例快切。
- [x] 三個 Repo／全域檔案語法與 SHA-256 同步檢查通過，Trusted Types 禁用 API 搜尋無命中；DevTools 即時載入後驗證深色版面、左右頂列 `0px` 誤差、單一 Codex 槽位及返回程式碼。
- [ ] 執行 `Custom UI Style: Reload` 與 `Developer: Reload Window` 後，驗證 Gemini 即時草稿分頁、切回程式碼零 Codex 標籤殘留與 Everforest Light 畫面。

## 2026-12-12　分頁圖示與雙 AI 直欄

- [x] DevTools 定位 `30px` 圖示容器超出 `24px` 分頁，將 `.monaco-icon-label::before` 與 `.monaco-icon-label-iconpath` 固定為 `16px` 並置中。
- [x] 將 Agent／Codex 切換鈕整併到 `34px` 內凹底座，加入共用滑塊、非 AI 面板獨立區與分隔線；專案對話清單展開態改為底緣冰藍線。
- [x] 同步全域設定與腳本；JSON、JavaScript 語法、SHA-256 一致性與 Trusted Types 禁用 API 檢查通過。即時 DOM 驗證 `Codex` 圖示與分頁中心偏差為 `0px`。
- [ ] IDE 重載後量測各分頁圖示與膠囊中心偏差（目標 `≤ 0.5px`），並驗收 Agent／Codex 切換、收合、對話清單及 Nord／Everforest Light 畫面。

## 已完成項目
- [x] **基礎主題與雙色自動切換**：設定 `Nord`（Dark）／`Everforest Light`（Light）與統一色票（[settings.json](config/settings.json)）
- [x] **無縫圓角卡片與薄毛玻璃膠囊分頁**：左右側欄、編輯器與終端機融合為 `12px` 圓角 `#2E3440` 卡片，修正 `#jetski-frame` 左下角圓角遮切與雙框重影
- [x] **空編輯器對稱圓角卡片**：無開檔時顯示 `#2E3440` 圓角卡片與低對比浮水印
- [x] **左側 `42px` 三層對稱工作流直欄**：動態鏡像左側面板切換＋單選毛玻璃＋徽章、5 顆中層快捷動作、下層版面三兄弟與設定（[left-workflow-rail.js](extension/local.antigravity-custom-1.0.0/scripts/left-workflow-rail.js)）
- [x] **左側頂部膠囊 Tab 短名稱與高度鎖定**：自動剝除 `(Ctrl+Shift+...)` 括號，修復 Source Control／Extensions 切換時變短 `35px` 與文字右緣裁切問題
- [x] **磁吸分割線**：主工作區與分割編輯器拖曳比例吸附與視覺輔助線（[center-snap.js](extension/local.antigravity-custom-1.0.0/scripts/center-snap.js)）
- [x] **編輯器右上角精簡工具列**：`local.md-preview-toolbar@1.1.0`（同分頁原地預覽 `👁️` ↔ 原始碼 `✏️`、專注並排預覽、AI 批註、行內 Diff）與隱藏重複原生預覽／`Show Source` 鈕
- [x] **全域專案對話清單與一鍵跳轉（方案 A 完整版）**：`local.project-conversations@1.0.0` + [project-conversations-drawer.js](extension/local.antigravity-custom-1.0.0/scripts/project-conversations-drawer.js) 提供左側薄毛玻璃浮動抽屜（`Ctrl+Alt+C`）、全幅不壓扁頂部虛擬對話分頁列（含 Hover 覆蓋 `×`、自動捲入可視區與已開分頁下拉管理選單）、右側編輯器唯讀對照分頁（`reader-panel.js`）、封存狀態寫回（`annotations/*.pbtxt`），以及**對話 Tab／卡片／下拉列直接拖曳至對話窗產生原生 `@對話` 引用晶片**
- [x] **Google 帳號切換器（Nord 薄毛玻璃浮動卡片＋方案 1 並排認證視窗）**：[scripts/account-switcher.js](extension/local.antigravity-custom-1.0.0/scripts/account-switcher.js) + [modules/account-switcher.js](extension/local.antigravity-custom-1.0.0/modules/account-switcher.js)（含 [chrome-window-helper.ps1](extension/local.antigravity-custom-1.0.0/modules/chrome-window-helper.ps1)）整合左側直欄頭像鈕、`Ctrl+Alt+A` 快捷鍵、名冊管理、Chrome 多設定檔一鍵匯入、右側並排認證小視窗＋登入完自動關閉回焦、即時帳號偵測、多視窗同步與安全官方切換流程
- [x] **全域介面視覺一致性精修（2026-12-10）**：左側對話分頁列三段式防裁切與 `24px` 齊平、左右直欄 `0px` 像素對齊與版面三兄弟柔化、編輯器分頁 `12px / 500` 字級統一與溢位淡出、隱藏重複 `Conversations` 與 `Go Back/Forward` 按鈕、柔和左／中卡片中縫與 Markdown `pre` 區塊、統一浮動抽屜／Toast 基準線，以及補齊 `Everforest Light` 淺色 Token 與 Webview 支援
- [x] **嚴謹 UI/UX 深度結構修復（2026-12-10）**：滑桿與捲動條圓角安全限縮、動態同步編輯器／Agent Webview 覆蓋層圓角與細框、修復 `<pre><code>` 條紋破版、打通左側 `x = 24px / 48px` 縱軸、對話分頁 `＋` 鍵緊跟與抽屜遮罩／去重／高對比度優化
- [x] **一般啟動 DevTools 截圖支援**：於 [argv.example.json](config/argv.example.json) 提供 `"remote-debugging-port": "9223"` 範例
- [x] **建立專案 Memory Bank**：建立 `AGENTS.md` 與 `memory-bank/` 全套 6 份核心文件
- [x] **整併為單一專屬套件 `local.antigravity-custom@1.0.0` 並清理無用市集套件**：將 3 個自製擴充套件、4 支注入腳本與 Nord／Everforest 主題整併為 `local.antigravity-custom@1.0.0`（保留 `subframe7536.custom-ui-style`），並卸載 `googlecloudtools.datacloud`、`ms-toolsai.jupyter*`（5 件組）、`zhuangtongfa.material-theme` 及獨立版 Nord／Everforest 主題，IDE 擴充套件精簡至 3 個
- [x] **納入 Git 版本控制並發布至 GitHub**：建立 `scripts/install.ps1`、`scripts/sync-from-local.ps1`、`README.md` 與範本化 `config/settings.json`，並推送至 `allen2123231/antigravity-ide-custom`
- [x] **左側常駐專案對話側欄、雙欄頂部對齊與直欄精簡重構（2026-12-11）**：將專案對話清單升級為對齊右側 Explorer 的智慧雙模常駐側欄（`≥ 620px` 停靠推擠並排＋`200–340px` 拖曳調寬＋Webview 同步右移；`< 620px` 自動退化為常駐覆蓋；記憶開關與寬度狀態）；頂部分頁列改為永遠顯示且並排時對齊 Agent 對話窗上方（尾端 `＋` 直接開新對話）；左側直欄精簡去重並調整為「上：對話清單｜中：`@`｜下：`Ctrl+P`／`Ctrl+Shift+P`、左 AI／下終端機開關、帳號／設定」
- [x] **左側直欄版面控制減法重構（方案 A）與輔助側欄容器橋接修復（2026-12-11）**：移除重複且空間錯位的左／右欄開關、將下方面板開關升級為實心／空心語意圖示與容器級命名，並新增 [layout-bridge.js](extension/local.antigravity-custom-1.0.0/modules/layout-bridge.js) 修復非 Agent 分頁點擊收合左欄時的行為錯位

## 後續可選待辦
- [ ] 在 Antigravity IDE 重載後進行全頁面（含空編輯器與已移至左側的 `Conversations`）最終截圖驗收
- [ ] 視需要決定空編輯器浮水印要維持低對比或完全隱藏

## 2026-12-11　Codex 整合

- [x] 部署 modules/codex-handoff.js、Markdown 工具列與 Ctrl+Alt+Enter 計畫交棒、Ctrl+Alt+X 側欄、Ctrl+Alt+Shift+X 編輯器分頁，以及 Shift+點擊 @ 傳送上下文。
- [ ] 人工重載後確認 Nord／Everforest Light 的 Codex 圖示、膠囊短名稱、專案對話切換與 Webview 細框。

- [x] 部署反白浮動條方案 2、分頁橋接 bridgeOpenCodexPanel 與頂部 Codex 膠囊選中態文字色。
- [ ] 重載後實測三顆按鈕、反白內容及兩種主題的選中態。
- [x] 將反白浮動條精簡為圖示，修正靠近右緣時原生「…」遭裁切；已部署並以 800、360、240px 編輯器寬度驗證。

## 2026-12-11　Phase 1
- [x] 部署 Gemini／Codex 雙 Logo 反白選單與直欄、智慧 @、Ctrl+Alt+X 雙向切換、精簡編輯器工具列、Codex 膠囊短名稱及深淺 Webview 主題。
- [ ] 重載後確認兩個面板的來回切換、實際送交與雙主題顯示。

## 2026-12-11　Phase 2
- [x] 部署 Ctrl+Alt+L、雙 AI 常駐側欄、獨立分頁與 Codex 唯讀對照。通過本機資料庫及逐字稿驗收、雙面板 DOM 測試。
- [ ] IDE 重載後確認實際快捷鍵、URI 跳轉、開新對話及 Webview 並排。

- [x] 完成 Phase 2 精修。獨立 DOM 測試通過原生控制鈕點擊、草稿原位升級、首次還原、手動開新優先及對話列操作。以本機逐字稿驗證對照頁及空白狀態。
- [ ] 重載 IDE 後實測 Codex 的 ⊡、×、＋、首則訊息落庫與唯讀對照。

- [x] 修正 Codex 側欄輸入框下方留白。專案與本機全域設定皆通過 JSON 驗證，並在目前 IDE 視窗即時驗證與 Gemini 相差不到 1 CSS px。
- [x] 修正通知與專案對話抽屜的疊放順序。部署腳本通過語法與 SHA-256 比對，以當前 IDE 通知容器驗證通知覆蓋「其他專案／近期對話」。
- [x] 部署參考 Gemini 的 Codex 使用者氣泡與輸入框樣式。已驗證目前 Webview 與窄欄、並比對輸入框底距及原生按鈕數量。
- [x] 部署 Codex 原生對話導覽圓點與全寬排版。驗證 1410、574、250 CSS px 三種寬度，以及導覽跳回第一則訊息。
- [x] 更新 Codex 頂部展開與還原的四角圖示，並實測切換後的圖形與版面復原。
- [x] 實作方案 B 中縫分割把手與左右雙槽矩陣懸浮選單（含 `220ms` Hover Intent、拖曳無縫轉發、右全屏貼邊小耳朵一鍵還原、`bridgeLayoutState` 即時狀態同步與 `openLatestGeminiReader`），已同步至本機全域目錄並通過語法與 Trusted Types 檢查。
- [ ] 於 Antigravity IDE 執行 `Custom UI Style: Reload` 與 `Developer: Reload Window` 後實測中縫把手與雙槽切換。
