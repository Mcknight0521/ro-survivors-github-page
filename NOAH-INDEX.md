# Noah development — repository index

Baseline: a4881412243df77b41634da08e5c81e7358687b4

## 現有目錄（實際盤點）

| 路徑 | 用途 |
|---|---|
| `ro-survivors-frontend-2026-12-02/index.html` | 遊戲入口 |
| `ro-survivors-frontend-2026-12-02/assets/` | 現有遊戲素材 |
| `ro-survivors-frontend-2026-12-02/build/` | 現有建置檔，勿直接搬移 |
| `server/` | 伺服器與資料庫相關程式 |
| `services/` | 後端服務 |
| `rust/` | 底層程式 |
| `admin/` | 管理工具 |
| `scripts/` | 建置、素材處理、部署 |
| `tests/` | 測試 |
| `docs/` | 原作文件 |
| `custom-assets/` | 自訂素材入口 |
| `.github/` | CI 與部署設定 |

## 功能入口索引

以下檔名已確認存在，尚未驗證其完整執行相依。

- 主城：`standalone-town.js`、`standalone-town-motion.js`、`standalone-town-camera.js`、`standalone-town-network.js`
- 戰鬥：`standalone-battle-controls.js`、`standalone-battle-effects.js`、`standalone-stage-state.js`
- 地圖：`standalone-map-assets.js`、`standalone-collision.js`
- 組隊：`standalone-party-client.js`、`standalone-party-combat.js`、`standalone-party-protocol.js`
- 上述檔案皆位於 `ro-survivors-frontend-2026-12-02/`。

## 整理規則

- 不修改 main，不搬移運行檔直到引用與部署相依盤點完成。
- 公開儲存庫不存放私密設計、金鑰或未公開原創素材。
- 新架構尚屬提案，不視為正式鎖定規格。
- 歷史由 Git 保留，不重複複製大量素材。

## 已存在的驗證指令（package.json）

`npm run check:light`、`npm run test:ci`、`npm run test:town`、`npm run test:town:camera`、`npm run test:battle-controls`、`npm run test:collision`、`npm run test:party`、`npm run test:boot`。

本次僅建立索引，未執行測試、搬移檔案或修改運行程式。
