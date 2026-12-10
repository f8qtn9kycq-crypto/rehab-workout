# 呼吸雙站：獨立 Preview (#288)

- **唯一來源：** `public/breathing`。原 `/breathing/index.html`、App 讀取本機呼吸紀錄、資料格式與練習流程不動。不維護第二份 HTML、程式或圖解。
- **輸出：** `node scripts/build-breathing-standalone.mjs /absolute/new/output`。輸出處必須尚不存在。它只在獨立產物改兩個整合邊界：返回使用正式 Rehab 網址；不顯示會把獨立版紀錄參數傳到主站的身體反應連結。單獨加一行本機／不互通提示。七個動作、來源、圖檔、練習／休息、警訊、暫存、JSON 匯出及保存程式沿用原檔。
- **Preview 發佈：** 同 Vercel 團隊的獨立專案（不連接正式部署分支，本次不使用 `--prod`）。把腳本輸出放到隔離工作目錄的 `.vercel/output/static`，與內容只為 `{"version":3}` 的 `.vercel/output/config.json` 一起用 `vercel deploy --prebuilt --environment preview` 發佈。原 Vercel 專案與舊獨立站的設定不動。先從相同提交驗證兩種使用路徑與版本；獨立正式域名另行審查。
- **驗收：** 七個動作、分步圖、連結、警訊、休息、回退/匯出、返回主站、不通過 URL 傳遞紀錄、合成資料雙域隔離。實機 iPhone 13 Safari 請另驗，不把瀏覽器模擬當成真機。兩站各自的 URL 與原本紀錄不遷移、不同步；JSON 是備份，沒有承諾匯入。
