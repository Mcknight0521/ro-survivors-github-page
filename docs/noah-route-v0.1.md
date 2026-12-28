# 諾亞：旅人之詩 — 現站路線開發版 v0.1（2026-12-28）
**這是開發候選，不是正式發布或遊戲驗收。** 基於現站 noah-development 的 67e5f80554a9ce6cff0054c1027af1d071229d7c，main a4881412243df77b41634da08e5c81e7358687b4 不更動。

## 操作
在完整、自有且有權使用素材的既有程式庫副本上試玩；本包不包含第三方遊戲圖像、地圖、音樂、帳密或正式資料庫。
在開發分支根目錄執行：
1. 前置：Node.js、Python 3；原本網站資產須完整。多人另需 npm ci 安裝原有依賴。
2. 單人：`python serve_local.py --port 8765 --no-browser`。
3. 以獨立瀏覽器設定檔或訪客模式開 http://127.0.0.1:8765/?noah=1 。首次選擇既有角色，進共享晨港城。
4. 左鍵移動；沿中央大道走到金色門區，進翠野（原生首次野外戰鬥）。按原有技能操作、拾取。沿中央小徑向北回金色門區，觸發原生離場結算；確認畫面上的背包、EXP，再按「返回晨港城」。用相同測試角色重登比對。
5. 多人：另開終端機，在同一開發副本執行（PowerShell）`$env:PORT="8798"; $env:WORLD_BOSS="off"; $env:SHARED_BOSS="off"; node server/party-server.mjs`。三個獨立測試瀏覽器都必須開上述 Noah URL 且使用不同帳號/訪客身分。原生房間由本地 8798 服務主持，非本機來源停用組隊。組隊 A、B 使用首張普通野外，兩人準備，由隊長步行進門；C 不入隊，獨自進門。共享城鎮 Presence 仍使用既有城鎮配置，但追加獨立 room 後綴，不與舊版城鎮混用。若沒有適用的測試帳號與 Supabase 設定，只能單人測試，不要以正式帳號覆蓋存檔。

## Overlay 應用
若已拉取本次 GitHub 提交，無需再執行 patch。若使用舊分支基準副本，將 noah-route.js 複製到 ro-survivors-frontend-2026-12-02/，再從本包執行 `node scripts/apply-noah-route.mjs "完整程式庫路徑"`。腳本只接受兩個精確的原始 Git blob，任一不符即在寫入前停止。可回復：回到基準提交的兩個受控檔案並移除新增檔；不必刪存檔。

## 基準與實測
- main bundle 原 blob 9e849cc942fdb770907515194b9dd7a33dcc458e，新 blob 3a487ccd1b85563b9b0f018095f06d2583170f03。
- town 原 blob 8721220e06d88678a318c6b7c0ec408f4f78e250，新 blob a15baaca21a6e98b821c0a8d8ad0ed4d0b02734a。
- 戰鬥/數值核心 soul_linker blob ecf6b791c43629ac9b3ec002d3fad54abed2924d 完全不改；反向去除所有新增接點可逐 byte 還原原 main bundle 和 town JS。
- 原有角色、技能、屬性/HP、怪物、攻速、冷卻、傷害及掉落由原有 native 路徑；solo 取角色現有難度 Nr() 或存檔難度，party 取原生 room.trip.diff。未加任何獎勵倍率。場景尺寸、門區、落腳及方向是新地圖資料，不是戰鬥數值。
- 通過 Node 邏輯測試和原生城鎮通行協定測試，詳 TEST-RESULTS.txt。map buffer 測試不等於 GPU 畫面。
- 本機 WebGL 測試嘗試啟動 Playwright Chromium，執行環境的 /usr/bin/chromium 轉向不存在的二進位檔，無法完成。Git CLI TLS 信任失敗；透過已授權 GitHub connector 讀取程式、核對 Git blob、提交開發分支。
- 未驗：實際遊戲載入、人物渲染、原站戰鬥拾取、雙人怪物血量同步、非隊友傷害/拾取隔離、離隊、斷線、重登和雲端存檔前後值、重複結算、合法第二次結算。舊技能/時間限制/局內升級依原生程式保留，尚未取消全部倖存者子系統。隊伍由隊長到門觸發原生組隊出場，隊員自動跟進；不是每人必須走到門的獨立實例入場。回程使用原生結算畫面確認後回城，而非無畫面直接切換。未驗不打勾。
