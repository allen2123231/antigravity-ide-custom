# Active Context：當前進度與待確認事項

**最後更新**：2026-12-15

## 2026-12-15　緊急修復：Antigravity IDE 啟動卡死（`jetski.pendingInlineEdits` 同步 `jsdiff` 鎖死 Extension Host）

- 透過 `exthost-*.cpuprofile` 與 `workspaceStorage` 盤點，定位出 `t3code` 工作區的 `state.vscdb` 膨脹至 **42.01 MB**（其中 `google.google-antigravity` 佔 **18.42 MB**：`jetski.reviewedContents` 12.28 MB ＋ `jetski.pendingInlineEdits` 6.11 MB，內含 5 個 1–1.5 MB 級 i18n JSON 檔），導致 IDE 啟動時在主執行緒對大檔跑同步 `jsdiff`（`handleAddAgentEdit` → `renderTextEdit` → `structuredPatch`），連續吃滿 98–99.5% CPU 鎖死 Extension Host 並觸發 `No ptyHost heartbeat`。
- 已備份 `state.vscdb.bak-20261215-freeze-fix`，清除該工作區膨脹的 `jetski.pendingInlineEdits`／`jetski.reviewedContents`／`jetski.contentSnapshots`／`jetski.resolvedHunks`（保留 `lastConversationId`）並執行 `VACUUM`（`18.42 MB → 0.17 KB`，檔案 `42.01 MB → 64 KB`）；同時確認 `workbench.html` 無重複注入、`storage.json` 僅還原單一視窗。實機重啟 `t3code`（工作階段 `20261215T120831`）驗證 `renderer.log` 與 `main.log` 零 `UNRESPONSIVE`／零 `large extension state`／零 `ptyHost` 逾時。
- 新增防呆模組 [state-guard.js](../extension/local.antigravity-custom-1.0.0/modules/state-guard.js) 並註冊 `agyStateGuard.inspectNow` 與 `agyStateGuard.cleanAndRestart` 指令：啟動後 8 秒與每 10 分鐘低負擔檢查目前工作區 `state.vscdb`（`google.google-antigravity >= 2 MB`、`pendingInlineEdits >= 1 MB` 或檔案 `>= 15 MB` 即預警），提供一鍵優雅關閉 IDE → 獨立 Node 接力備份（保留最新 2 份）＋清理 `jetski.*`＋`VACUUM` → 自動重開原工作區；已同步本機全域套件並通過語法、SHA-256 與模擬清理測試，待執行 `Developer: Reload Window` 啟用。

## 2026-12-14　雙 Codex 模式焦點跟隨（Focus-Follow）＆ 雙側狀態標示

- 於 [project-conversations-drawer.js](../extension/local.antigravity-custom-1.0.0/scripts/project-conversations-drawer.js) 新增 `isDualCodexMode()` 與 `focusedCodexSide` 焦點追蹤（透過 `pointerdown` 與 `window` `blur` iframe 偵測，僅在點擊左／右 Codex 面板或各自頂部分頁列時切換，操作側欄或切去程式碼不誤覆蓋）；雙 Codex 下點擊對話列、`Ctrl+點`、中鍵及側欄 `+` 開新對話自動套用至最後聚焦的 Codex 側。
- 標題列新增可點擊切換的精簡焦點指示（`焦點：左`／`焦點：右`）；清單卡片新增 `.agy-pc-side-badge`（`左`／`右`／`左·右` 徽章）與 `.is-right-active` 淡框區分雙側作用中對話；並移除 Hover「複製對話 ID」，替換為「開到右側／左側 Codex」快捷鈕（`.agy-pc-send-other-btn`）。已同步至本機全域目錄並通過語法、SHA-256 與 Trusted Types 驗證，待 `Custom UI Style: Reload` 套用。

## 2026-12-14　統一 Gemini 與左／右 Codex 分頁關閉與無分頁自動新對話

- 於 [project-conversations-drawer.js](../extension/local.antigravity-custom-1.0.0/scripts/project-conversations-drawer.js) 統一左右分頁列與下拉選單的 `×` 顯示規則（`tabs.length > 1 || !tab.isDraft`）：無論 Gemini 或左／右 Codex，單一真實對話分頁亦顯示 `×`，僅在最後僅剩「新對話」草稿分頁時隱藏。
- 修改 `closeLeftTabById` 與 `closeRightTabById`：關閉最後一個分頁（`tabs.length === 0`）時自動呼叫 `startNewConversation` 開啟對應側的新對話視窗與草稿分頁（含兩側皆為 Codex 的場景）。已同步至本機全域目錄並通過語法、SHA-256 與 Trusted Types 驗證，待 `Custom UI Style: Reload` 套用。

## 2026-12-14　修復 Codex 側欄意外跳轉 ＆ 雙側標籤頁零重複

- **點擊右側 Codex 不再讓左側跳回 Codex**：當左側處於 Gemini 或收合狀態、背景左側 Codex Webview 剛好佔用右側要開啟的 `threadId` 時，[project-conversations-drawer.js](../extension/local.antigravity-custom-1.0.0/scripts/project-conversations-drawer.js) 於每次請求附帶 `leftPanelMode`（`gemini` / `codex` / `collapsed` / `other`）；[project-conversations.js](../extension/local.antigravity-custom-1.0.0/modules/project-conversations.js) 完成背景 Codex 避讓後若 `leftPanelMode !== 'codex'` 會透過 `restoreLeftPanelMode()` 立即切回 Gemini（`agyCodexHandoff.focusAgentSidebar`）或收合側欄，且不彈出左側切換 Toast，焦點維持在右側 Codex。
- **左右側 Codex 標籤頁徹底拆離、嚴格零重複**：將原本共用的 `leftTabsByProvider.codex` 拆分為獨立且互斥的 `codexTabsBySide.left` / `codexTabsBySide.right`（`localStorage` 拆為 `agy-pc-codex-left-tabs-v1:` 與 `agy-pc-codex-right-tabs-v1:`，初次載入自動無重複遷移舊 `agy-pc-codex-tabs-v1:`）；任何新增、切換、開新草稿與關閉動作皆透過 `dedupeCodexSideTabs()` 保證左右標籤列交集永遠為空，兩邊同為 Codex 時不再出現重複標籤頁或誤導性標記（已同步全域，待執行 `Custom UI Style: Reload` 與 `Developer: Reload Window` 實機套用）。

## 2026-12-14　修復 Codex 冷啟動空白頁 ＆ 雙側同對話卡死（Bug 1 & Bug 2）

- **Bug 1（左右兩側 Codex 冷啟動還原）**：右側 Codex 在開新對話後雖於虛擬分頁升級標題，原生分頁 URI 仍停在 `openai-codex://route/extension/panel/new`，重開會回到空白首頁；左側 Codex 原 250ms 單次還原快於 `openai.chatgpt` React 掛載（2.2–4.1s）。現已於 [project-conversations.js](../extension/local.antigravity-custom-1.0.0/modules/project-conversations.js) 回報 `rightTabThreadId` / `rightTabIsNew` / `rightHasTab`，並於 [project-conversations-drawer.js](../extension/local.antigravity-custom-1.0.0/scripts/project-conversations-drawer.js) 加入右側 `new` 空白頁自動還原（350ms）與左側等待 Webview 掛載後的兩階段冷啟動冪等還原（600ms ＋ 3200ms，手動操作立即取消），且還原時先呼叫 `ensureCodexExtensionActive()` 確保擴充套件已啟用。
- **Bug 2（左右側狀態分離 ＆ 強制互斥防撞）**：`openai.chatgpt` 會透過 `broadcastToAllViews()` 將串流與持久化狀態廣播給所有 Webview，雙側開同一對話時互相重排搶占導致卡死。現已分離 `leftActiveId`／`rightActiveId` 與 `localStorage`（`agy-pc-codex-left-active-v1:` / `agy-pc-codex-right-active-v1:`），新增 `bindActive` 供草稿落庫原地綁定（不打斷串流），並在後端開啟、自動還原與 `tabGroups.onDidChangeTabs` 加上強制互斥守衛：自動還原撞到對側自動避讓替代對話；手動在某側點選對側正在開啟的對話時，自動將對側切換至替代對話（或新對話）並以 `.is-other-side` 微標記與 Toast 提示（待執行 `Custom UI Style: Reload` 與 `Developer: Reload Window` 持久套用）。

## 2026-12-14　緊急修復：啟動多開與每幀死迴圈卡死

- 排查發現 `storage.json` 殘留 4 個還原視窗、未設定 `window.restoreWindows`，且 `workbench.html` 重複注入兩份 `external.css`/`external.js`/`external.module.js`；同時 `left-workflow-rail.js` 的 `syncWebviewOverlayFrames()` 因 `child.style.clipPath !== clipPath`（Chromium CSSOM 正規化後永遠不等於原字串）觸發 `ovObs` 每幀死迴圈，`project-conversations-drawer.js` 的 `positionRightTabsBar()` 先移除再加回 `.agy-pc-right-codex-active` 亦每幀反覆觸發無過濾的 `editorTabObs`。
- 已將 `storage.json` 精簡為單一工作區並於設定檔加入 `"window.restoreWindows": "one"`；修復兩處每幀死迴圈、收斂 `.part.editor` 觀察器及捲動事件過濾、新增 `layout-bridge.js` 狀態標籤去重，並同步至全域套件、修補已注入的 `external.module.js` 及去重 `workbench.html`（待重開 IDE 實測並執行 `Custom UI Style: Reload`）。

## 2026-12-13　Explorer、Codex 還原與 Mermaid

- Explorer 雙擊以正式分頁開檔。Codex 左側獨立記住最後開啟的對話，使用帶視窗識別的 URI 導覽，右側開啟其他對話時仍可還原。
- DevTools 驗證兩個 Explorer 檔案分頁同時保留。Codex 日誌確認正確視窗收到導覽，並成功接上既有對話紀錄。
- Mermaid 已全域安裝並加入安裝清單。IDE 日誌確認預覽擴充套件啟用，Chromium 渲染測試產生流程圖與循序圖。IDE 原地預覽的 DevTools 連線逾時，正式套用待兩道重載指令。

## 2026-12-13　最多二分版面交回

- `layout-bridge.js`、`center-snap.js` 已同步全域。右側全螢幕只開放程式碼分屏，開啟左側 AI 欄或切入 Codex 即合併。
- 獨立視窗的 DevTools 驗收與語法、SHA-256、Trusted Types 檢查通過。原生第三群組會立即隱藏並合併，逐幀量測最多兩欄可見。
- 目前對話視窗待 `Custom UI Style: Reload` 與 `Developer: Reload Window` 正式套用。

## 2026-12-13　右側全螢幕分屏交回

- 已同步 `layout-bridge.js` 與 `center-snap.js` 至全域擴充套件。小耳朵明確建立的雙欄可保留，縮放後 Codex Webview 貼齊中縫。
- 語法、SHA-256、Trusted Types 檢查通過。DevTools 確認 Codex／`PLAN.md` 水平並排、三段比例及 `1 → 2 → 1` 合併。
- 重載期間曾出現 Codex Webview 啟動逾時，恢復後複驗分屏前後及合併後的對話輸入區皆正常。全域樣式正式載入請於可中斷對話時執行兩道重載指令。

## 2026-12-12　Codex 輸入框比照 Gemini

- 更新 `config/settings.json` 及全域副本，恢復 Gemini 原生輸入框，用同款底色、邊框與 16px 圓角調整 Codex。保留 Gemini 訊息導覽圓點。
- Nord 即時截圖與量測確認左右輸入框皆為 82px、底緣對齊。JSON 與差異檢查通過，持久套用待 `Custom UI Style: Reload`。

## 2026-12-12　左右對話輸入框對齊

- 即時截圖確認左右目前皆為 Codex。右側輸入框原先低約 5 CSS px，且窄欄仍保留 72px 左側內距。收回編輯器 Webview 底部 5px，並依 Codex 欄寬縮放導覽留白。
- DevTools 即時試套後，兩框底緣差小於 1 CSS px，右框增加約 31px 可用寬度。右側權限控制仍依 Codex 原生窄欄規則顯示圖示。

## 2026-12-12　右側編輯器禁止再分割

- 隱藏程式碼與 Codex 共用標題列的原生 `Split Editor` 按鈕，解除 `Ctrl+\\` 分割快捷鍵；移除自製 Markdown 工具列的「專注並排預覽」入口與命令。
- `layout-bridge.js` 監看編輯器群組變動；若由選單、拖曳或其他命令建立第二群組，立即執行 `workbench.action.joinAllGroups`，維持右側單一群組。已同步全域設定、快捷鍵與擴充套件副本；本次未重載 IDE。

## 2026-12-12　Bug 修復：Gemini 即時草稿分頁 ＆ 程式碼分頁列隱藏右側 Codex 標籤

- **Gemini 即時草稿分頁（Bug 1）**：於 `scripts/project-conversations-drawer.js` 比照 Codex 加入 `GEMINI_DRAFT_TAB_ID`（`__gemini_new__`）、`startNewGeminiConversation()` 與 `updateGeminiDraft()`；點擊 Gemini 的 `＋`（頂部分頁列、側欄標題或雙區段 Gemini 區段）立即顯示「新對話」草稿分頁，避免焦點停留在舊分頁，並在首則訊息落庫後原地升級為真實標題與 ID。
- **右側 Codex 單一槽位去重＋程式碼分頁列隱藏（Bug 3）**：修正 `modules/project-conversations.js` 的 `openRightCodexConversation` 與 `newRightCodexConversation`，開啟目標分頁後重新查詢 `findRightCodexTabs()` 精準關閉舊 Codex 槽位（解決 `tabGroups.all` 新快照物件導致 `Set.has` 漏關而殘留兩個 Codex 分頁的問題）；並於 `scripts/project-conversations-drawer.js` 新增 `syncHiddenCodexEditorTabs()`（搭配 `.agy-pc-hidden-codex-tab` 與 `.part.editor` MutationObserver），在切回程式碼分頁時隱藏右側 Codex 原生分頁標籤。
- **中縫分割切換選單 3 vs 3 對稱精簡**：因 Antigravity 官方 `agy` 擴充套件僅提供單例側欄 Webview（`antigravity.panel`），無右側編輯器互動對話分頁，已於 `scripts/center-snap.js` 移除右側誤導性的「Gemini 讀」按鈕，使中縫選單成為頂部 `[雙腦 G｜C]`＋`[右側全屏]`、中間完美 3 vs 3 對稱（左：`[Gemini, Codex, 收合左欄]` vs 右：`[程式碼, Codex, 收合右欄]`）。
- **右側全螢幕分屏控制與右側貼邊小耳朵**：於 `modules/layout-bridge.js` 新增 `agyLayout.splitEditorRight`／`joinEditorGroups` 橋接（`bridgeSplitEditorRight`／`bridgeJoinEditorGroups`，當右側正顯示 Codex 時智慧改開既有程式碼分頁至右側並排，避免複製雙 Codex）；於 `scripts/center-snap.js` 加入編輯器分屏偵測、`applyEditorSplitRatio(ratio)`、貼邊小耳朵選單分屏控制與右側卡片右緣中央鏡像小耳朵 `#agy-editor-split-ear`（未分屏顯示 `<` 單擊向右分屏，已分屏顯示 `>` 單擊合併單欄）。
- 已雙向同步至本機全域目錄並通過語法、SHA-256 一致性與 Trusted Types 檢查（需執行 `Custom UI Style: Reload` 與 `Developer: Reload Window` 持久套用）。

## 2026-12-12　雙腦模式右側對話分頁與雙區段側欄

- 已修改 `layout-bridge.js`、`project-conversations.js`、`project-conversations-drawer.js` 並同步本機全域副本；Codex Custom Editor 可回報右側狀態，HTTP `target:right` 走右側單一槽位，前端共用 Codex 對話分頁記憶並在左 Gemini 時顯示 Gemini／Codex 兩區。
- DevTools 即時載入新版前端後，實測左／右分頁列 `top` 均為 `35px`；右側 Codex 原生分頁列隱藏且 `.editor-actions` 寬 `64px` 保留。點擊 Codex 對話列後左側仍為 Gemini；修正 `openWith` 已替換舊分頁時的清理錯誤後，右側只留單一 Codex 槽位。點返回鈕後橋接為 `code:1:0`、右側虛擬列隱藏、雙區段仍顯示。
- `Custom UI Style: Reload` 已產生包含新版程式的 `external.module.js`，但目前視窗重載後工作台仍呈現舊版抽屜腳本。停止重複重載；持久載入與 Everforest Light 實際畫面尚未通過驗收。

## 2026-12-12　編輯器圖示對齊與雙 AI 直欄

- 透過已恢復的 `127.0.0.1:9223` 量到目前 `Codex` 與 `PLAN.md` 分頁圖示容器皆為 `30px` 高、膠囊為 `24px`；已在 Repo 的 `settings.json` 將偽元素與自訂圖示容器改為 `16px` 並置中。
- `left-workflow-rail.js` 已加入 Agent／Codex 共用底座、滑動選中塊、其他原生面板獨立區及專案對話清單的底緣開啟指示線；Repo 與全域腳本 SHA-256 一致。全域 `settings.json` 已補入兩種圖示規則，保留 Repo 的 `__USERPROFILE__` 佔位符。
- 在目前 IDE 即時套用同一 CSS 後，`Codex` 自訂圖示中心與分頁中心皆為 `y=50px`，`PLAN.md` 檔案圖示偽元素為 `16px` 且標籤中心亦為 `y=50px`。其他分頁類型與雙 AI 底座互動待執行 `Custom UI Style: Reload` 後驗收。

## 當前焦點
-1. **左側常駐專案對話側欄、雙欄頂部對齊與直欄精簡重構（1:1 對齊右側 Explorer 層級）**（2026-12-11）：
   - **外殼層級（Shell Surface）＋ `6px` 留白 ＋ Agent 完整 `12px` 左圓角**：左側寬度 `≥ 620px` 並排展開時，專案對話側欄直接融入 `--agy-shell`（`#393D49`）無邊框外殼層（預設 `248px`，右緣可調 `200–340px`），與右側 Agent 卡片之間保留對稱 `6px` 間距與完整 `12px 0 0 12px` 左圓角，徹底實現「雙側外殼側欄夾持中間圓角工作卡片」對稱層級；拉窄至 `< 620px` 時自動退化為常駐覆蓋模式。
   - **Explorer 同款折疊區段＋緊湊單行樹狀列**：移除厚重常駐搜尋框、篩選膠囊、模式切換器與底部 Footer；改為「頂部 `專案對話`（`🔍` 按需搜尋／`+`／`↻`）＋主折疊群組（專案名）＋`24px` 單行薄毛玻璃樹狀列（無左側粗線，Hover 原位浮現快捷圖示）＋底部貼齊折疊區（`▸ 其他專案 / 近期對話`、`▸ 已封存對話`）」。
   - **頂部列零跳變＋雙欄對齊**：單一對話時亦永遠顯示 `#agy-pc-left-tabs`（消除重複 `[Agent]` 膠囊），尾端 `＋` 鈕改為直接開新 AI 對話；並排展開時 `#agy-pc-dock-header` 對齊右側 `Explorer` 標題列，`#agy-pc-left-tabs` 自動對齊於 Agent 對話窗左緣內縮 `10px`。
   - **左側直欄（`48px` Rail）職責分層與去重**：上層以「專案對話清單」作為常駐主開關（僅剩單一 `Agent` 面板時隱藏重複 `Agent` 鈕，若有其他原生面板移回左側仍會自動顯示）；中層僅保留 `@ 送交目前上下文給 AI`；下層由上而下分為三組：**全域快捷（`Ctrl+P`、`Ctrl+Shift+P`）｜版面雙開關（左 AI 面板、下方面板 `Ctrl+J`）｜帳號與設定**。
0. **左側直欄下層版面控制減法重構（方案 A）與容器級收合修復**（2026-12-11）：
   - **消除同軌冗餘與跨區遙控**：移除左側直欄下層與上層分頁圖示／右側 Activity Bar 職責重疊且「垂直排列映射水平左右」的 `ai-toggle` 與 `right-sidebar-toggle`，僅保留全視窗唯一缺少常駐直欄的 `panel-toggle`（文案對齊容器層級為 `切換下方面板 (Ctrl+J)`），並依開啟／收合狀態自動切換實心 `codicon-layout-panel` 與空心 `codicon-layout-panel-off` 圖示。
   - **新增 `modules/layout-bridge.js` 原生容器橋接**：透過隱藏 `StatusBarItem`（`bridgeToggleAux`／`bridgeTogglePanel`）直接呼叫 `workbench.action.toggleAuxiliaryBar` 與 `workbench.action.togglePanel`（附 `Ctrl+Alt+B`／`Ctrl+J` 即時備援），修復左直欄上層在 `Source Control`／`Extensions` 點擊作用中圖示收合時誤觸 `Toggle Agent` 而跳回 Agent 的問題。
1. **左側頂部分頁列 UI/UX 全面升級（解決多分頁擁擠壓扁問題）**（2026-12-11）：
   - **全幅獨佔頂部列**：開啟 `>= 2` 個對話分頁時，透過 `opacity: 0; visibility: hidden; pointer-events: none` 隱藏重複的系統頁籤（保留 DOM 供左側直欄同步與點擊切換），釋放約 `145px` 寬度給對話分頁。
   - **維持可讀寬度＋Hover 覆蓋 `×` 鈕**：分頁改採 `flex: 0 0 auto`（一般 `84..152px`、作用中 `108..210px`）不再硬壓扁；非作用中分頁的 `×` 鈕改為絕對定位 Hover 覆蓋右緣，平時不佔文字寬度，切換分頁時自動平滑捲入可視區。
   - **尾端已開分頁下拉管理選單（`#agy-pc-tabs-menu`）**：尾端新增分頁計數＋下拉鈕（溢位時自動亮起冰藍提示），點擊可總覽所有已開分頁、快速切換、單獨關閉或一鍵「關閉其他」，且選單內每一列皆支援直接拖曳至對話窗產生 `@對話` 引用晶片。
2. **專案對話清單重構為貼邊滑出式半常駐 Drawer、根除無限閃爍並統一 IDE 視覺風格**（2026-12-11）：
   - **貼邊滑出覆蓋式結構與半常駐邏輯**：改以 `#agy-pc-viewport` 動態貼合左側 Agent 卡片幾何（`x = 48px`、上下滿版對齊卡片高度、左圓角 `12px 0 0 12px`、右側直邊抽屜縫線＋向右側影），由左欄邊緣水平滑出（`translate3d(-102% → 0)`），並僅在左側 Agent 卡片內顯示局部暗化遮罩（右緣預留 `4px` 不擋中間磁吸分割線，`z-index: 2480` 不擋左欄 Tooltip 與 `Ctrl+P` 指令面板）；移除全域外部點擊即關的懸浮選單行為，點擊右側編輯器／終端機／檔案欄時保持常駐，點選對話切換、點左側遮罩、按收合鈕 `‹`／`Ctrl+Alt+C`／`Esc` 或切換左側面板視圖時才平滑滑回收合。
   - **徹底根除閃爍迴圈**：定位出 Windows 下 `node:sqlite` 唯讀開啟 WAL 資料庫仍會寫入 `conversation_summaries.db-shm`，觸發 `fs.watch` 每 `0.5s` 自我喚醒並全量銷毀重建清單 DOM。現已於 [project-conversations.js](../extension/local.antigravity-custom-1.0.0/modules/project-conversations.js) 嚴格限定僅監聽 `.db`／`.db-wal` 與 `.pbtxt`、加入 SHA-1 快照雜湊去重與快取共用，並解析 `annotations/*.pbtxt` 的 `last_user_view_time` 自動標示目前開啟中的對話；前端 [project-conversations-drawer.js](../extension/local.antigravity-custom-1.0.0/scripts/project-conversations-drawer.js) 與 [reader-panel.js](../extension/local.antigravity-custom-1.0.0/modules/reader-panel.js) 全面改為 Keyed DOM 原地增量更新（DevTools 實測背景高頻刷新下 DOM 異動數降為 `0`）。
   - **UI/UX 與 Antigravity IDE 全面統一**：全面改採 IDE 共用 `--agy-glass-*` 薄毛玻璃膠囊選中態、右側 Explorer 同款無邊框懸浮對話列（作用中附左側 `2.5px` 冰藍指示條，同時為左側內建 `Conversations` TreeView 補齊同款薄毛玻璃列樣式），並將所有純文字／Unicode 符號統一替換為原生 VS Code `Codicon` 向量圖示。
2. **修復帳號切換器方案 1 套件衝突並整併至 `local.antigravity-custom@1.0.0`**（2026-12-11）：
   - 清除前次跨對話殘留的獨立 `local.account-switcher-1.0.0` 套件（避免與 `local.antigravity-custom` 重複註冊 `agyAccountSwitcher.*` 指令導致 `command already exists` 啟動拋錯失效）。
   - 將 `chrome-window-helper.ps1`（強化多螢幕工作區定位備援）與並排認證視窗／自動關閉回焦邏輯完整合入 `local.antigravity-custom-1.0.0/modules/account-switcher.js`，並統一 `scripts/account-switcher.js` 的所有橋接 ID 為 `local.antigravity-custom.*`，同步回 Repo。
3. 已完成 **GitHub 公開專案打包與去識別化**（`allen2123231/antigravity-ide-custom`）：將專屬整合套件 `local.antigravity-custom@1.0.0`、範本化全域設定（`__USERPROFILE__`）、一鍵安裝腳本（`scripts/install.ps1`）、本機同步備份腳本（`scripts/sync-from-local.ps1`）與 `README.md` 納入 Git 版本控制並推送至 GitHub。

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

## 2026-12-11　Gemini 與 Codex 計畫交棒

已部署 codex-handoff.js。編輯 Markdown 時，Ctrl+Alt+Enter 會儲存並附掛計畫，將開工提示詞複製到剪貼簿。請在 Codex 輸入框按 Ctrl+V、Enter 送出。Ctrl+Alt+X 開啟側欄，Ctrl+Alt+Shift+X 開啟編輯器分頁。Shift+點擊直欄 @ 附掛選取段落或檔案。重載後待確認雙主題膠囊、抽屜切換與兩種 Webview 的圓角。

## 2026-12-11　編輯器反白浮動條

已部署方案 2。選取文字後，Chat 與「…」之間依序顯示「送 Codex」、「側欄」、「分頁」。分頁使用新增的 bridgeOpenCodexPanel。待重載實測選取段落傳送、抽屜收合與深淺主題的 Codex 膠囊選中亮度。
反白浮動條已改用三顆 24px Codicon，名稱與快捷鍵放在滑鼠提示。靠近編輯器右緣時自動左移。Edge 測試頁已驗證，待 IDE 重載確認。

## 2026-12-11　雙 AI 操作 Phase 1
已部署「問 Gemini／送 Codex」雙官方 Logo 浮動條，開啟側欄／分頁位於更多選單。左直欄 Agent 與 Codex 使用對應 Logo；@ 跟隨目前面板，Shift 反向送交。Ctrl+Alt+X 雙向切換，計畫交棒保留 Ctrl+Alt+Enter 與指令面板入口。已更新 Codex 膠囊、深淺 Webview 色彩與捲動條，待 IDE 重載實測。

## 2026-12-11　Phase 2 雙 AI 專案對話
已部署 Ctrl+Alt+L 編輯器快捷鍵。常駐對話側欄、頂部對話分頁與唯讀對照會跟隨 Agent／Codex；切換面板時保留抽屜開關及各自的分頁。Codex SQLite 與 JSONL 已實測唯讀解析。待重載後驗證實際跳轉、開新對話與分割窗版面。

## 2026-12-11　Phase 2 實測精修
已部署 Codex 頂部原生控制鈕留位、即時草稿分頁及首次切入時的上次對話還原。對話列保留釘選、右側唯讀對照與複製 ID。待 IDE 重載驗證首則訊息落庫後的實際跳轉與對照頁。

## 2026-12-11　Codex 輸入框底部留白

已更新專案範本與本機全域 `settings.json`，讓 Codex 側欄在單一面板展開時填滿卡片內高。以相同 CSS 規則在目前 IDE 視窗實測，Codex 輸入框底部留白從 49.3 CSS px 降為 16.7 CSS px，Gemini 為 16 CSS px。下次重載時由 `Custom UI Style: Reload` 正式載入全域設定。

## 2026-12-11　通知與專案對話抽屜的疊放順序

已將抽屜視口掛到 `.monaco-workbench`，使通知與抽屜在同一疊放環境。用目前視窗的通知容器重現重疊，實測「其他專案／近期對話」重疊處改由實心通知遮住，並確認列的位置與文字色一致。已同步部署腳本，持久套用待視窗重載。

## 2026-12-11　Codex 訊息氣泡與輸入框

依 Gemini 實測樣式調整 Codex 自己送出的訊息與輸入框。已更新專案範本和全域 `settings.json`，在目前 IDE 視窗驗證兩處細框、圓角與 14px 文字，並以 Everforest Light 色票模擬淺色。180px 訊息欄實測氣泡寬度上限 144px，維持靠右。重載後由全域設定套用。

## Codex 寬版對話與訊息導覽

依 Gemini 的寬版畫面調整 Codex 對話區的外框、左側導覽、正文和輸入框。已用目前 IDE 驗證 1410 CSS px 寬版的左右留白 80／24 px、輸入框底距約 24 px，並點擊第一個原生導覽圓點驗證捲動。574 px 側欄的正文與輸入框同樣對齊，250 px 極窄欄會收起導覽。已同步全域設定與專案範本。

## Codex 展開與還原圖示

已將 Codex 頂部按鈕改成外向四角的展開圖示和內向四角的還原圖示。已同步全域設定與專案範本，在目前 IDE 點擊驗證兩個狀態及實際側欄寬度切換。

## 2026-12-11　中縫分割把手與左右雙槽矩陣選單（方案 B）

已於 [center-snap.js](../extension/local.antigravity-custom-1.0.0/scripts/center-snap.js)、[layout-bridge.js](../extension/local.antigravity-custom-1.0.0/modules/layout-bridge.js)、[project-conversations.js](../extension/local.antigravity-custom-1.0.0/modules/project-conversations.js) 與 [package.json](../extension/local.antigravity-custom-1.0.0/package.json) 實作方案 B 並同步至本機全域目錄（待執行 `Custom UI Style: Reload` 與 `Developer: Reload Window` 後實機體驗）：
- **三態中縫把手＋防誤觸**：靜止時僅 `3px × 28px` 微光膠囊；靠近展開為 `9px × 44px` 薄毛玻璃握把；停留 `220ms`（Hover Intent）或單擊展開左右雙槽矩陣選單，壓住拖曳則直接轉發主中縫 Sash 維持 `33 / 50 / 67%` 磁吸調寬。
- **左右雙槽矩陣＋比例快切**：支援頂部「雙腦 G│C」與「右側全屏 / 還原雙欄」、左欄（Gemini / Codex / 收合左欄）、右欄（程式碼無損切回 / Codex 複用或新開 / Gemini 唯讀對照 / 收合右欄），以及 `33% / 50% / 67%` 寬度快切。
- **全屏閉環貼邊小耳朵**：進入右側（或左側）全屏時，把手自動貼齊左直欄右緣（或左卡片右緣），單擊一鍵還原全屏前配置，停留 `220ms` 開啟完整選單。
