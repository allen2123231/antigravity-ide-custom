# Tech Context：技術棧、環境與常用指令

## 1. 執行環境規格
- **作業系統**：Windows（PowerShell 5.1 / UTF-8）
- **目標 IDE**：Antigravity IDE `1.107.0`（`ideVersion: 2.10.0`）
  - 執行檔：`%LOCALAPPDATA%\Programs\Antigravity IDE\Antigravity IDE.exe`
- **Node.js 執行環境**：IDE 內建 Node `v22.21.1`（原生支援 `node:sqlite` 的 `DatabaseSync`，另備有 `python` `sqlite3` 唯讀備援）。
- **DevTools 檢視連線**：`127.0.0.1:9223`（透過 `argv.json` 常駐開啟，搭配 `antigravity-ide-devtools` MCP 使用）。

## 2. 已安裝關鍵擴充套件
位於 `%USERPROFILE%\.antigravity-ide\extensions\`（目前已精簡為 **2 套件黃金架構** + 1 個 Git 工具）：
- `local.antigravity-custom` (`1.0.0`) — **自製專屬整合套件**（整合 `Nord`／`Everforest Light`／`Everforest Dark` 主題、4 支 DOM 注入腳本、Markdown 工具列、專案對話清單與抽屜、Google 帳號切換橋接，並透過 `extensionPack` 宣告依賴 `Custom UI Style`）
- `subframe7536.custom-ui-style` (`0.7.3`) — CSS 與 JS 注入引擎（保留官方市集版以相容 IDE 升級）
- `eamodio.gitlens` (`19.7.0`) — Git 整合

## 3. Antigravity 本機資料來源
- **對話索引資料庫**：`~/.gemini/antigravity/conversation_summaries.db`（SQLite WAL 模式，唯讀開啟後須在 `finally` 立即 `close()`）
- **對話註解**：`~/.gemini/antigravity/annotations/<conversation_id>.pbtxt`（含自訂 `title`、`pinned`、`archived`）
- **專案定義檔**：`~/.gemini/config/projects/<project_id>.json`（含 `name` 與 `projectResources.resources[].folderUri`）
- **原生對話跳轉指令**：`antigravity.openConversation`（傳入 `conversationId`）

## 4. 常用驗證與維護指令

### 驗證設定檔與擴充套件 JSON（UTF-8）
```powershell
Get-Content "$env:APPDATA\Antigravity IDE\User\settings.json" -Raw -Encoding UTF8 | ConvertFrom-Json | Out-Null;
Get-Content "$env:USERPROFILE\.antigravity-ide\extensions\extensions.json" -Raw -Encoding UTF8 | ConvertFrom-Json | Out-Null;
Write-Output 'JSON_OK'
```

### 驗證注入腳本與擴充套件 JS 語法
```powershell
Get-ChildItem "$env:USERPROFILE\.antigravity-ide\extensions\local.antigravity-custom-1.0.0" -Filter '*.js' -Recurse | ForEach-Object { node --check $_.FullName }
```

### 實測專案對話查詢模組
```powershell
node -e "const path = require('node:path'); const {loadConversations}=require(path.join(process.env.USERPROFILE, '.antigravity-ide', 'extensions', 'local.antigravity-custom-1.0.0', 'modules', 'conversations-store.js')); console.log(loadConversations([process.cwd()]));"
```

### 僅清理殘留的 Antigravity IDE 程序（安全指令）
```powershell
Get-Process -Name 'Antigravity IDE' -ErrorAction SilentlyContinue | Where-Object { $_.Path -like '*Antigravity IDE*' } | Stop-Process -Force -ErrorAction SilentlyContinue
```
