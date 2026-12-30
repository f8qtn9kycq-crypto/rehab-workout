# 站姿小腿提踵補充來源（2026-12-31）

- 目標：`ankle-calf-raise`，站姿小腿提踵 / Standing calf raise，intermediate。Owner 要求加入來源，非更新動作處方；相關規格 #282 comment 8227129996。
- 正規化原片：https://www.youtube.com/watch?v=mkHmanFkXIQ — Squat University, *He Did 100 Calf Raises And Suddenly…*（51 秒）。2026-12-31 原站 oEmbed 與 watch HTML player metadata 標題、作者、長度一致，playability OK、說明空白；未取得完整字幕或觀看畫面，發布日期未驗證。
- 僅作可點擊、具名的補充連結；不聲稱影片示範與本頁一致、不採其標題所述 100 次或任何未核實結果。既有主影片 UV8gOrHmuKc、步驟、器材、3 組 × 20 次、停止規則、動畫、原圖及資料／推薦契約完全保留。膝痛友善及坐姿提踵不新增該連結。適用 Tier1 來源呈現（不是臨床內容更動）。
- 原站 metadata 不等於實際播放／App iframe 驗收。未下載影片或音訊、未改播放器。

## 本機驗證

- 兩個既有精確凍結回歸測試僅允許已核准的來源欄位：實際 SSR 一個補充連結、舊主 iframe、劑量不變；將唯一新 metadata 反轉後 47 定義原 hash 不變（其餘欄位完整保護）。
- Chromium/WebKit × 320/375/390 × TW/EN：12/12，正確原片 URL、credit、雙語 100 次註記、新分頁/rel/aria-describedby、44px、可鍵盤聚焦、既有 iframe ID、無溢出／page error／synthetic 資料寫入；另確認膝痛及坐姿頁無新增連結。第三方媒體請求阻擋，未聲稱影片播放。log SHA256 `d7c1e83e837298b8369c263578c5456485db6f83f0cf9285f30dab71efa4e6f7`。
- Release gate：確切 head 的 build/full suite/coverage/safety i18n、CI/Vercel Preview、適用 PR review、正式站。實機與完整原片內容仍未驗證。沒有新增動畫。
