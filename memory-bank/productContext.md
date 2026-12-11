# Product Context：視覺設計系統與互動體驗

## 1. 視覺設計系統（Nord + 薄毛玻璃）

| 設計 Token | 色值 / 樣式 | 用途 |
|---|---|---|
| 外殼底色 | `#393D49` | Workbench、Titlebar、Activity Bar、左側直欄、Statusbar |
| 卡片主底色 | `#2E3440` | AI 側欄卡片、編輯器（含空編輯器）、終端機、面板內容區 |
| 強調冰藍 | `#8BB5C5` | 按鈕主色、進度條、磁吸輔助線、徽章底色、焦點外框 |
| 主文字 / 高光 | `#D8DEE9` / `#F2F5FA` | 編輯器內文 / 選中分頁與直欄圖示高光 |
| 次要文字 | `#9AA3B5` / `#8A93A6` | 未選中分頁與直欄圖示 |
| 卡片邊框 | `1px solid rgba(255,255,255,0.08)` | 工作卡片單層細框 |
| 薄毛玻璃選中態 | `linear-gradient(180deg, rgba(255,255,255,0.095) 0%, rgba(255,255,255,0.05) 100%)` + `border: 1px solid rgba(255,255,255,0.11)` | 選中分頁膠囊、直欄作用中按鈕、側欄選中列 |

### 同心圓角比例
- **外層大工作卡片**：`12px`
- **AI Webview 內層元素**：`8px`
- **雙側直欄按鈕**：`9px`
- **分頁膠囊（Tab）**：`999px`

### 主題自動切換
- `window.autoDetectColorScheme: true`
- Dark：`Nord`（`workbench.preferredDarkColorTheme`）
- Light：`Everforest Light`（`workbench.preferredLightColorTheme`）

---

## 2. 版面配置與互動體驗

### 2.1 左側 `42px` 三層工作流直欄（`left-workflow-rail.js`）
- **上層 — 動態左側面板切換區（鏡像右側 Activity Bar）**：
  - 自動偵測並同步左側 Auxiliary Bar 的所有分頁（如 `Agent`、`Source Control`、`Extensions`、`Conversations`）。
  - 單選薄毛玻璃亮框＋冰藍徽章同步；點擊已選中的面板圖示會自動收合左側欄，關閉時點擊任一圖示則展開並切換過去。
- **中層 — 5 顆高頻動作（不亮常駐框）**：
  1. `開新 AI 對話 (Ctrl+Shift+L)`
  2. `搜尋 AI 對話`（`Shift` 點擊：上一則／`Alt` 點擊：下一則）
  3. `送交目前上下文給 AI (@)`（自動判斷編輯器或終端機焦點）
  4. `快速開檔 (Ctrl+P)`
  5. `指令面板 (Ctrl+Shift+P)`
- **下層 — 版面控制、帳號與設定**：
  - 版面三兄弟：`開關左側面板`、`開關下方終端機 (Ctrl+J)`、`開關右側檔案欄 (Ctrl+B)`
  - `Google 帳號切換器`（`Ctrl+Alt+A`）：顯示目前登入帳號頭像色標、縮寫與狀態點，點擊彈出 Nord 薄毛玻璃浮動切換卡片（同步支援 Everforest Light），支援多帳號名冊管理（新增／編輯／刪除／排序／8 色票／標籤）、Chrome 多設定檔一鍵匯入與自動對應（切換時於 IDE 右半邊開出對齊的迷你 Chrome 認證視窗，登入完成後自動溫和關閉該小視窗並將 IDE 拉回前景）、即時偵測目前登入帳號、多視窗同步、自動複製目標信箱，以及鍵盤導覽（`↑↓`、`Enter`、`1–9`、`Esc`）
  - `Antigravity 設定`（`Shift` 點擊：IDE 設定）

### 2.2 左側 Auxiliary Bar 頂部膠囊與工具列
- 頂部 `30px` 懸浮薄毛玻璃膠囊 Tab，與右側編輯器分頁列水平齊平。
- 透過 `data-agy-label` 自動去除原生標題尾端的 `(Ctrl+Shift+...)` 快捷鍵括號，避免窄版時被截斷。
- 非 Agent 面板（如 Source Control、Extensions、Conversations）的工具列按鈕自動浮動整合至頂部膠囊列最右側，並鎖定所有面板高度與 Agent 頁一致。

### 2.3 右側編輯器、空編輯器與終端機卡片
- 編輯器與下方終端機共用無縫圓角融合外觀；無檔案開啟時（`.editor-group-container.empty`）自動呈現對稱 `#2E3440` 圓角卡片與低對比 Antigravity IDE 浮水印。
- 編輯器右上角精簡為 `👁️ 原地預覽 ↔ ✏️ 切回原始碼`（同分頁原地切換，不另開 `Preview` 分頁）、`📖 專注並排預覽`、`💬 對選取段落留 AI 批註`、`± 切換 AI 行內 Diff`（已隱藏重複的原生 `Open Preview to the Side` 與會多開分頁的原生 `Show Source` 按鈕）。
- 標題列右側極簡化，僅保留視窗控制三鍵。

### 2.4 磁吸分割線（`center-snap.js`）
- 主工作區（AI 側欄 ↔ 編輯器）支援 `25 / 75`、`33 / 67`、`50 / 50`、`67 / 33`、`75 / 25` 磁吸停靠；分割編輯器支援 `33 / 67`、`50 / 50`、`67 / 33`。
- 拖曳時顯示冰藍輔助線與比例膠囊提示；按住 `Alt` 鍵可暫時關閉吸附自由微調。

### 2.5 專案對話快速跳轉面板（`local.project-conversations`）
- 頂層直接列出目前開啟專案的所有頂層對話（釘選置頂、相對時間、運行狀態提示）。
- 底部附帶預設收合的「其他專案 / 近期對話 (N)」群組。
- 點擊任一對話即呼叫 `antigravity.openConversation` 自動切回 Agent 並跳轉至該對話；支援即時監聽資料庫與註解變動自動刷新。
