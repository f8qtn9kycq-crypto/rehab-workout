# 統一身體反應與呼吸整合 QA

日期：2026-11-30  
分支：`codex/unified-body-response-record`  
Rehab-Workout 基準：`ca9b3dcf64153baee4b948eac33c5f6ff38afd74`  
呼吸站來源：Sites v26，commit `3907e181082c0c2dda4ebcf7d2c496ca0e904301`

## 實作範圍

- Rehab-Workout 為唯一主入口；首頁與 Records 提供呼吸練習入口。
- 呼吸模組保留七個 stable ID、原安全閘、練習狀態、影片與 10 組 PNG／WebP 主圖。
- Records 統一呈現詳細身體位置、引導訓練後、補記訓練後與呼吸練習後反應。
- 只用完整來源 ID 連結：`training:<id>`、`manual:<workout-id>:<index>`、`breathing:<id>`。
- 已連結的詳細位置取代同一來源粗略疼痛列；不同 ID 不依日期、名稱或分數推測合併。
- 運動前評估維持獨立；訓練後疼痛與身體反應共用呈現模型。
- 小腿指南與引導訓練完成頁提供選填精確位置入口。
- 新舊身體反應刪除都保留 tombstone；備份還原不得靜默復活。
- 不建立舊站匯入流程。使用者已確認舊資料不是實際資料。

## 自動驗證

- `npm test`：通過。
- `npm run build`：通過；僅既有 500 kB chunk 提示。
- `git diff --check`：通過。
- 新回歸涵蓋四來源排序、完整 ID 去重、零分、刪除防復活、呼吸資料驗證、七個 stable ID、安全門檻、圖檔與雙語入口。

## PR review 修正

修正前 exact head `d7d1ceead9a3141521641b871f96f1efc1c795f3` 的獨立 Tier 3 review 找到三項 P1；未發現 P0：

- 呼吸休息紀錄可合法保存 `painBefore: null`，主站 reader 現在保留「未填」語意，不再把整批紀錄判為損壞。
- 呼吸 writer 與 reader 共用 2,000 筆上限；到達上限時 writer 保留既有資料與草稿，提供匯出備份，不再先寫入 reader 會拒絕的資料。
- tombstone 與可見紀錄容量分離；使用總追蹤 ID 上限，200 次刪除後仍可刪除，不丟棄 tombstone。
- 單一身體反應來源讀取失敗只顯示該來源錯誤；其他正常來源仍可見。

新增的 round-trip、容量、刪除與來源隔離回歸通過；完整 `npm test`、`npm run build`、`npm run audit:exercise-coverage` 與 `git diff --check` 均通過。

## 瀏覽器驗證

本機 Vite 與自動化瀏覽器通過：

- 375 × 812 身體反應頁無橫向溢位。
- 小腿指南可帶入 `source=calf-guide` 與名稱，儲存後出現在 Records。
- 坐姿橫膈膜呼吸完成開始前 0 分、無警訊、姿勢確認、一次呼吸、結束後 1 分與儲存。
- 呼吸歷史顯示精確位置入口，帶入 `source=breathing`、`breathing:<id>` 與動作名稱。
- Records 顯示「呼吸練習後」、坐姿橫膈膜呼吸與 1/10。
- 唯一 console error 是既有 `/favicon.ico` 404；未觀察到功能錯誤。

## Preview、未驗證與發布邊界

- 分支已推送；Vercel Git Preview check 已在 commit `314b5791df74abe732809112855d1c43917f8123` 成功。正式真人驗收必須改用 PR current head 與其 Preview。
- 使用者本人驗收步驟見 `docs/qa/2026-11-30-unified-body-response-human-walkthrough.md`；目前為 Pending。
- 未合併、未部署 production。
- 未做實體手機、VoiceOver、真人 walkthrough、臨床或物理治療師審核。
- 外部 YouTube 影片目前可播放性未重新逐支驗證。
- 舊 Sites 尚未改唯讀或轉址；需在新站正式環境驗收後另行執行。

## 模型委派紀錄

- 指定模型：`gpt-6.1-sol`，推理 `medium`。
- 實際模型：NOT VERIFIED；工具未提供可獨立驗證證據。
- Repo／子任務風險：Tier 3／低決策風險純呈現 adapter。
- 範圍：`bodyResponseRecords`、對應回歸與 package script；不得改安全門檻或儲存 writer。
- 成果：完成三來源純 adapter；父代理擴充第四個呼吸來源並整合 UI、storage 與靜態模組。
- 父代理驗證：檢查 diff，執行完整測試、build 與瀏覽器端到端流程。
- 返工：第一次整合後新增呼吸來源與路由入口；原因是 P2 範圍由父代理後續完成，不是子任務缺陷。

PR review 委派：

- 指定模型：`gpt-6-astra`，推理 `high`；實際模型 NOT VERIFIED。
- Repo／子任務風險：Tier 3／安全、LocalStorage、刪除、session 與 routing 唯讀審查。
- 成果：在修正前 exact head 找到三項 P1、無 P0；父代理逐項重現、修正並新增回歸。
- 父代理驗證：針對測試與完整測試、build、coverage audit、diff check 通過。
- 返工原因：修正 reader／writer 契約、tombstone 容量及錯誤來源隔離。
- 此委派不是 Claude 審查，也不是正式 GitHub `APPROVE`。
