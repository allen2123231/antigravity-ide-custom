# Project Brief：Antigravity IDE 全域主題與工作流客製化

## 專案目標
將 **Antigravity IDE**（基於 VS Code `1.107.0`）的視覺風格與操作動線對齊 **Antigravity 2.0 桌面版**，打造統一、低視覺干擾且左右對稱的開發環境：
- **Nord 深色系與單層細框圓角工作卡片**（支援跟隨系統自動切換至 Everforest Light）
- **雙側對稱工具欄（Dual-Rail）**：左側 `42px` 三層工作流直欄與右側 `42px` Activity Bar 鏡像對稱
- **無縫膠囊分頁列（Pill Tabs）**：左右卡片頂部維持齊平的 `30px` 薄毛玻璃膠囊分頁
- **高效率輔助工具**：磁吸分割線、Markdown 專注並排預覽工具列，以及**目前專案對話一鍵跳轉面板**

## 核心原則
1. **100% 全域生效**：所有設定與擴充套件皆安裝於使用者全域目錄，不污染任何專案的 `.vscode/`。
2. **零外部依賴**：注入腳本與自製擴充套件完全使用瀏覽器原生 DOM API 與 Node.js 內建模組（如 `node:sqlite`）。
3. **像素級四邊對齊**：左、中、右與下方終端機工作區維持 0–1px 等距外框與圓角收邊，無雙層邊框重影或高度落差。
4. **可隨時恢復**：IDE 版本更新若覆蓋注入樣式，只需執行 `Custom UI Style: Reload` 即可瞬間恢復完整介面。

## 演進階段
- **階段一**：初始建置與像素級對齊調校（Nord／Everforest 主題、雙側直欄、磁吸分割線、Markdown 工具列）
- **階段二**：一般啟動截圖支援、面板高度修復、專案對話抽屜、Google 帳號切換器、Memory Bank 建立，以及整併為單一專屬套件 `local.antigravity-custom` 並納入 GitHub 版本控制
