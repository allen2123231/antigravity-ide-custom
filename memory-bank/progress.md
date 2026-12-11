# Progress：功能里程碑清單

## 已完成項目
- [x] **基礎主題與雙色自動切換**：設定 `Nord`（Dark）／`Everforest Light`（Light）與統一色票（[settings.json](config/settings.json)）
- [x] **無縫圓角卡片與薄毛玻璃膠囊分頁**：左右側欄、編輯器與終端機融合為 `12px` 圓角 `#2E3440` 卡片，修正 `#jetski-frame` 左下角圓角遮切與雙框重影
- [x] **空編輯器對稱圓角卡片**：無開檔時顯示 `#2E3440` 圓角卡片與低對比浮水印
- [x] **左側 `42px` 三層對稱工作流直欄**：動態鏡像左側面板切換＋單選毛玻璃＋徽章、5 顆中層快捷動作、下層版面三兄弟與設定（[left-workflow-rail.js](extension/local.antigravity-custom-1.0.0/scripts/left-workflow-rail.js)）
- [x] **左側頂部膠囊 Tab 短名稱與高度鎖定**：自動剝除 `(Ctrl+Shift+...)` 括號，修復 Source Control／Extensions 切換時變短 `35px` 與文字右緣裁切問題
- [x] **磁吸分割線**：主工作區與分割編輯器拖曳比例吸附與視覺輔助線（[center-snap.js](extension/local.antigravity-custom-1.0.0/scripts/center-snap.js)）
- [x] **編輯器右上角精簡工具列**：`local.md-preview-toolbar@1.1.0`（同分頁原地預覽 `👁️` ↔ 原始碼 `✏️`、專注並排預覽、AI 批註、行內 Diff）與隱藏重複原生預覽／`Show Source` 鈕
- [x] **全域專案對話清單與一鍵跳轉（方案 A 完整版）**：`local.project-conversations@1.0.0` + [project-conversations-drawer.js](extension/local.antigravity-custom-1.0.0/scripts/project-conversations-drawer.js) 提供左側薄毛玻璃浮動抽屜（`Ctrl+Alt+C`）、左側虛擬對話分頁列、右側編輯器唯讀對照分頁（`reader-panel.js`）、封存狀態寫回（`annotations/*.pbtxt`），以及**對話 Tab／卡片直接拖曳至對話窗產生原生 `@對話` 引用晶片**
- [x] **Google 帳號切換器（Nord 薄毛玻璃浮動卡片＋方案 1 並排認證視窗）**：[scripts/account-switcher.js](extension/local.antigravity-custom-1.0.0/scripts/account-switcher.js) + [modules/account-switcher.js](extension/local.antigravity-custom-1.0.0/modules/account-switcher.js)（含 [chrome-window-helper.ps1](extension/local.antigravity-custom-1.0.0/modules/chrome-window-helper.ps1)）整合左側直欄頭像鈕、`Ctrl+Alt+A` 快捷鍵、名冊管理、Chrome 多設定檔一鍵匯入、右側並排認證小視窗＋登入完自動關閉回焦、即時帳號偵測、多視窗同步與安全官方切換流程
- [x] **全域介面視覺一致性精修（2026-12-10）**：左側對話分頁列三段式防裁切與 `24px` 齊平、左右直欄 `0px` 像素對齊與版面三兄弟柔化、編輯器分頁 `12px / 500` 字級統一與溢位淡出、隱藏重複 `Conversations` 與 `Go Back/Forward` 按鈕、柔和左／中卡片中縫與 Markdown `pre` 區塊、統一浮動抽屜／Toast 基準線，以及補齊 `Everforest Light` 淺色 Token 與 Webview 支援
- [x] **嚴謹 UI/UX 深度結構修復（2026-12-10）**：滑桿與捲動條圓角安全限縮、動態同步編輯器／Agent Webview 覆蓋層圓角與細框、修復 `<pre><code>` 條紋破版、打通左側 `x = 24px / 48px` 縱軸、對話分頁 `＋` 鍵緊跟與抽屜遮罩／去重／高對比度優化
- [x] **一般啟動 DevTools 截圖支援**：於 [argv.example.json](config/argv.example.json) 提供 `"remote-debugging-port": "9223"` 範例
- [x] **建立專案 Memory Bank**：建立 `AGENTS.md` 與 `memory-bank/` 全套 6 份核心文件
- [x] **整併為單一專屬套件 `local.antigravity-custom@1.0.0` 並清理無用市集套件**：將 3 個自製擴充套件、4 支注入腳本與 Nord／Everforest 主題整併為 `local.antigravity-custom@1.0.0`（保留 `subframe7536.custom-ui-style`），並卸載 `googlecloudtools.datacloud`、`ms-toolsai.jupyter*`（5 件組）、`zhuangtongfa.material-theme` 及獨立版 Nord／Everforest 主題，IDE 擴充套件精簡至 3 個
- [x] **納入 Git 版本控制並發布至 GitHub**：建立 `scripts/install.ps1`、`scripts/sync-from-local.ps1`、`README.md` 與範本化 `config/settings.json`，並推送至 `allen2123231/antigravity-ide-custom`

## 後續可選待辦
- [ ] 在 Antigravity IDE 重載後進行全頁面（含空編輯器與已移至左側的 `Conversations`）最終截圖驗收
- [ ] 視需要決定空編輯器浮水印要維持低對比或完全隱藏
