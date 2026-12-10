# Antigravity IDE 全域客製化專案指南（IDE_custom）

本工作區用於紀錄、維護與版本管理 **Antigravity IDE** 的全域介面主題、工作流直欄、磁吸排版與自製擴充套件設計。

> **重要**：所有實際生效的樣式、腳本與擴充套件皆部署於**全域使用者目錄**（不修改個別專案的 `.vscode/`），本目錄的 `memory-bank/` 為完整設計脈絡與技術知識庫。

---

## Memory Bank 讀取規範

每次在此專案開始新對話或接續調整時，請依序讀取以下 6 份核心文件：

1. [projectbrief.md](memory-bank/projectbrief.md) — 專案目標、核心原則與範圍
2. [productContext.md](memory-bank/productContext.md) — 視覺設計系統、色彩 Token 與互動體驗規格
3. [systemPatterns.md](memory-bank/systemPatterns.md) — 全域檔案映射、像素幾何公式與關鍵避坑紀錄
4. [techContext.md](memory-bank/techContext.md) — 執行環境、資料來源與常用驗證／恢復指令
5. [activeContext.md](memory-bank/activeContext.md) — 當前進度焦點與待確認事項
6. [progress.md](memory-bank/progress.md) — 已完成里程碑與後續可選待辦

完成任何全域設定或擴充套件修改後，必須同步更新 [activeContext.md](memory-bank/activeContext.md) 與 [progress.md](memory-bank/progress.md)（若涉及架構或幾何公式異動，一併更新 [systemPatterns.md](memory-bank/systemPatterns.md)）。

---

## 關鍵操作安全守則

1. **套用修改後的重載流程**
   - 修改 `settings.json`、`left-workflow-rail.js` 或 `center-snap.js` 後，提醒使用者在 Antigravity IDE 按 `Ctrl+Shift+P` 執行 **`Custom UI Style: Reload`**。
   - 若修改自製擴充套件（`local.antigravity-custom`），需再執行一次 **`Developer: Reload Window`** 或重啟視窗。
2. **一般啟動下的即時截圖與 DOM 檢視**
   - `%USERPROFILE%\.antigravity-ide\argv.json` 可設定 `"remote-debugging-port": "9223"`，一般啟動 Antigravity IDE 後即可直接透過 `antigravity-ide-devtools` MCP 連線進行即時 DOM 量測與截圖驗收。
3. **絕對不可誤殺桌面版 Antigravity 主程式**
   - 若需清理卡住的 IDE 背景程序，僅限停止 `ProcessName -eq 'Antigravity IDE'` 且 `Path -like '*Antigravity IDE*'` 的程序，**嚴禁**動到桌面版 `Antigravity.exe`。
4. **語言規範**
   - 所有對話回覆、步驟摘要與 Memory Bank 文件一律使用**繁體中文（台灣常用詞彙）**，程式碼、識別字、檔案路徑與指令保持原文。
