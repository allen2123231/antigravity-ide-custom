# Antigravity IDE Custom Suite

將 **Antigravity IDE**（基於 VS Code）的視覺風格、工作流直欄與高頻輔助功能整合為單一專屬套件，打造對齊 Antigravity 桌面版體驗的雙側對稱開發環境。

---

## 核心特色

- **雙色自動切換與無縫圓角卡片**
  - 支援 `window.autoDetectColorScheme`，深色採用 **Nord**（`#393D49` 外殼 + `#2E3440` 工作卡片），淺色自動切換至 **Everforest Light**（`#EFEBD4` + `#FDF6E3`）。
  - 左側 AI 側欄、編輯器（含空編輯器卡片）與下方終端機共用單層細框 `12px` 圓角與 `30px` 薄毛玻璃膠囊分頁。
- **雙側對稱工作流直欄（Dual-Rail）**
  - 左側 `48px` 三層直欄與右側 Activity Bar 對稱：上層動態鏡像左側面板切換（點擊作用中圖示就近收合左欄），中層高頻工作流動作（專案對話清單、開新 AI 對話、搜尋對話、送交上下文 `@`、快速開檔、指令面板），下層精簡保留唯一無常駐直欄的「切換下方面板 (`Ctrl+J`)」開關、Google 帳號切換與設定。
- **磁吸分割線（Snap Sash）**
  - 主工作區支援 `25 / 75`、`33 / 67`、`50 / 50`、`67 / 33`、`75 / 25` 比例吸附與冰藍輔助線，按住 `Alt` 可暫時關閉吸附自由微調。
- **Markdown 原地與專注並排工具列**
  - 編輯器右上角提供同分頁原地預覽（`👁️` ↔ `✏️`）、專注並排預覽（自動收合左側 AI）、AI 批註與行內 Diff 切換。
- **專案對話抽屜與原生拖曳引用**
  - 左側薄毛玻璃浮動抽屜（`Ctrl+Alt+C`）與頂部虛擬分頁列，支援封存狀態寫回、右側唯讀對照頁，以及將對話卡片／分頁直接拖曳至對話窗產生原生 `@對話` 引用晶片。
- **Google 帳號切換器**
  - 浮動帳號名冊管理（`Ctrl+Alt+A`）、Chrome 多設定檔一鍵匯入與同步喚起、即時偵測目前登入帳號與安全官方切換流程。

---

## 架構設計：2 套件黃金架構

本專案將自製功能、注入腳本與主題整併為 `local.antigravity-custom`。全域安裝會依 `extensionPack` 安裝 `subframe7536.custom-ui-style` 載入介面樣式，以及 `bierner.markdown-mermaid` 渲染 Markdown 預覽中的 Mermaid 圖表。

```text
antigravity-ide-custom/
├── extension/
│   └── local.antigravity-custom-1.0.0/   # 單一專屬整合套件
│       ├── extension.js                  # 統一入口
│       ├── package.json                  # 指令、視圖、快捷鍵與主題宣告
│       ├── modules/                      # Node.js 擴充模組（Markdown／對話／帳號）
│       ├── scripts/                      # DOM 注入腳本（直欄／抽屜／帳號／磁吸）
│       └── themes/                       # 內嵌 Nord / Everforest 主題 JSON
├── config/
│   ├── settings.json                     # 全域主題與 Custom UI Style 樣式範本
│   ├── keybindings.json                  # 輔助快捷鍵
│   └── argv.example.json                 # DevTools 除錯埠設定範例（選用）
├── scripts/
│   ├── install.ps1                       # Windows 一鍵部署與備份腳本
│   └── sync-from-local.ps1               # 從本機環境同步回 Repo（自動去識別化）
├── memory-bank/                          # 設計脈絡、像素幾何規格與避坑紀錄
├── AGENTS.md
└── LICENSE
```

---

## 快速安裝（Windows PowerShell）

1. 複製專案並執行一鍵安裝腳本（會自動備份你原有的 `settings.json`、`keybindings.json` 與 `extensions.json`）：

```powershell
git clone https://github.com/allen2123231/antigravity-ide-custom.git
cd antigravity-ide-custom
powershell -ExecutionPolicy Bypass -File .\scripts\install.ps1
```

> 可選參數：
> - `-EnableDevToolsPort`：若需一般啟動下使用 DevTools 連線 `127.0.0.1:9223`，可加上此參數。
> - `-SkipCustomUiInstall`：若已手動安裝 `subframe7536.custom-ui-style` 可略過 CLI 檢查。
> - `-NoBackup`：略過自動備份。

2. 在 Antigravity IDE 內按 `Ctrl+Shift+P` 執行 **`Custom UI Style: Reload`**。
3. 若需要立即刷新擴充套件列表，再執行一次 **`Developer: Reload Window`**。

---

## 日常同步與備份

當你在本機調整過 `settings.json` 或專屬套件程式碼後，可執行以下命令同步回此 Repo（會自動將 `%USERPROFILE%` 範本化為 `__USERPROFILE__` 並進行隱私檢查）：

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\sync-from-local.ps1
```

---

## 常用快捷鍵

| 快捷鍵 | 功能 |
|---|---|
| `Ctrl+Alt+C` | 開啟／收合專案對話浮動抽屜 |
| `Ctrl+Alt+A` | 開啟 Google 帳號切換器 |
| `Ctrl+Alt+Shift+D` | 切換 AI 行內 Diff |
| `Ctrl+Alt+Shift+↑ / ↓` | 切換上一則／下一則對話 |

---

## 致謝與授權

- 程式碼與設定範本採用 [MIT License](LICENSE) 釋出。
- 內嵌色彩主題與注入引擎致謝原開源專案：
  - [Nord for Visual Studio Code](https://github.com/arcticicestudio/nord-visual-studio-code)（MIT）by Arctic Ice Studio
  - [Everforest for Visual Studio Code](https://github.com/sainnhe/everforest-vscode)（MIT）by sainnhe
  - [Custom UI Style](https://github.com/subframe7536/vscode-custom-ui-style) by subframe7536
