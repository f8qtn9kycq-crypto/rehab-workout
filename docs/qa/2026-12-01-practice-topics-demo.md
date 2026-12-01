# 練習主題 Demo QA

## 範圍

- Repo：`f8qtn9kycq-crypto/rehab-workout`
- Branch：`codex/practice-topics-demo`
- Base：PR #254 exact head `a1de808cafbacdbc85d5bb79add067f4e98ab7be`
- 風險：Tier 1，動作發現、首頁資訊層級、i18n 與行動版 UX。
- 目標：呼吸、小腿、髖、肩／肩頸、膝、踝、核心、肌力以同層主題入口呈現。
- 非目標：不改安全 gate、疼痛門檻、route table、推薦資格、canonical IDs、動作內容、劑量或 LocalStorage。

## 實作契約

- 首頁與動作庫重用同一組 8 張主題卡。
- 呼吸直達既有 `/breathing/index.html`；其他主題開啟既有動作庫並套用探索條件。
- 小腿使用 5 個明確 canonical IDs，不用文字搜尋推測。
- 肩／肩頸合併既有兩個 body area；核心與肌力沿用既有 taxonomy。
- 主題可重疊，但不複製動作或紀錄。
- 首頁先顯示練習主題；安全說明、情境下一步與既有 gate 仍保留。

## 驗證

| 項目 | 結果 | 邊界 |
| --- | --- | --- |
| Build | `npm run build` Pass | 既有 bundle size warning；未作效能宣稱 |
| 完整 regression | `npm test` Pass | 本機 Node／Vite |
| 安全文案 | `npm run audit:safety-i18n` Pass | 不取代真人文案審查 |
| 動作覆蓋 | `npm run audit:exercise-coverage` Pass；47 IDs，catalog isolation Pass | 產生的時戳差異未納入 |
| 320／375／390px | 瀏覽器自動化 Pass；無水平溢出，8 卡均至少 80px 高 | 非實體 iPhone Safari |
| 中英文 | 320px 均無截斷或水平溢出 | VoiceOver NOT VERIFIED |
| 鍵盤 | 焦點依序經語言切換、8 個主題、安全確認、補記入口 | 實體鍵盤／Safari NOT VERIFIED |
| 小腿 | 精確顯示 5 個 canonical IDs | 主題成員後續增修需明確更新 |
| 呼吸 | 主題入口到既有呼吸模組，標題與 URL 正確 | 真人可發現性由使用者驗證 |
| 真人／真機／production | NOT VERIFIED | Demo Preview 交由使用者驗證；不合併、不部署 production |

## 委派紀錄

- 指定模型：`gpt-6.1-sol`／`medium`；實際模型：NOT VERIFIED。
- 選模理由：Tier 1 跨檔案 React UX 實作，不涉及新增醫療決策。
- 子任務：共用主題資料、元件、首頁／動作庫整合、雙語與 regression。
- 成果：8 檔初版與本機測試通過。
- 父代理驗證：逐檔 diff、完整測試、coverage／i18n audit、320／375／390px、鍵盤、中英文、小腿與呼吸路徑。
- 返工：320px 初版把主題放在情境卡後，首屏看不到。父代理改為主題優先，並將卡片垂直 padding 調整為中英文固定 80px。
