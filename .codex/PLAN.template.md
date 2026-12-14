# Codex 執行契約：<任務名稱>

> **撰寫原則**：本檔只定義 **What（目標、UX/UI 契約、邊界、驗收標準）**，不預先代寫大段實作程式碼；實作細節（How）由 Codex 讀取 `cwd` 檔案自行決定並自驗閉環。

## 0. 執行守則（固定）
1. **雙向同步部署**：凡修改 `config/` 或 `extension/local.antigravity-custom-1.0.0/`，須同步部署至本機全域生效路徑並驗證 SHA-256 一致。
2. **Trusted Types 禁令**：Workbench 注入腳本嚴禁使用 `.innerHTML` / `.outerHTML` / `.insertAdjacentHTML` / `document.write`，一律以 `document.createElement` 與 `textContent` 建立 DOM。
3. **雙主題相容**：樣式須同時相容 Nord（Dark）與 Everforest Light（`.monaco-workbench.vs` / `body.vscode-light`）。
4. **安全守則**：嚴禁終止桌面版 `Antigravity.exe`；文件與回報一律使用繁體中文（台灣常用詞彙）。

---

## 1. 目標與 UX / 介面契約
- **要解決的問題**：<1–3 句描述核心目標>
- **互動與狀態規格**：
  - <狀態 / 互動行為 1>
  - <狀態 / 互動行為 2>
- **視覺／像素契約**（若有 UI 異動）：
  - <尺寸、對齊基準、色票、hover / active 狀態>
- **邊界條件與禁止事項**：
  - <不可破壞的既有行為 / 邊界案例>

---

## 2. 檔案範圍與硬事實錨點
- **允許修改的檔案**：
  - `<repo 路徑>`（同步至 `<全域生效路徑>`）
- **關鍵錨點（函式 / 行號 / DOM / Bridge）**：
  - `<file:Lstart-Lend>`：`<函式名或 DOM selector 與簡要事實>`
- **禁止越界區域**：
  - <不可修改的檔案或現有邏輯>

---

## 3. 自驗清單與共享黑板交回（完成前必做）
1. **靜態與同步檢查**：
   - [ ] JS / JSON 語法檢查通過（`node --check` 等）
   - [ ] Repo 與全域生效檔 SHA-256 完全一致
   - [ ] Trusted Types 零違規檢查通過
2. **實機數值驗證（適用 UI / DOM 任務）**：
   - [ ] 透過 `antigravity-ide-devtools`（9223 埠）量測關鍵像素／對齊／狀態 class，不達標則當場修至通過：
     - `<驗收指標 1，例如：rect.height === 24 且垂直置中誤差 <= 1px>`
3. **更新共享黑板**：
   - [ ] 於 `memory-bank/activeContext.md` 補上 **≤ 5 行** 本次交回紀錄（變更檔案、驗證結果、已知限制／待重載提示），同步更新 `memory-bank/progress.md`。
4. **精簡回報格式**：
   - 結案僅回傳 **≤ 10 行摘要**（修改檔案清單、自驗結果、是否需 `Custom UI Style: Reload` / `Developer: Reload Window`）。
