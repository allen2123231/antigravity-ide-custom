# Progress：功能里程碑清單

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
