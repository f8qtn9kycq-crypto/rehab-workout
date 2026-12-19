# 俯臥 Y／T／W 來源與 QA

- 來源：https://www.youtube.com/watch?v=QdGTI4Lshg4 ，The Active Life，Prone Y T W，30 秒。2026-10-21 以瀏覽器觀察示範及匯出英文自動字幕；自動字幕不是專業內容核准。
- 0:03–0:06：俯臥、額頭可墊衣物；0:08–0:14：Y、拇指朝上、抬離地面再回原位；0:15–0:21：T；0:21–0:27：W、肘彎靠側、受控放下。未提供組次、停留或休息時間。
- 僅新增 catalog-prone-ytw；catalogOnly、advanced_only；徒手。安全提醒為沿用專案規則的編輯補充，不是影片原話或治療保證。無圖片或 image-ID alias 變更；新動作保留無圖 fallback，沒有借用其他姿勢。
- dosageStatus=unspecified 的四個數值 0 是內部未指定值，卡片不顯示；詳細頁既有 catalogOnly 隱藏引導訓練。手動補記維持由使用者填入實際量。
- 本機 npm run build、npm test、npm run audit:exercise-coverage（46/46 canonical coverage）、npm run audit:safety-i18n、git diff --check 通過。新增回歸驗證雙語劑量提示、無數字格、catalog-only invariant、無引導入口、影片來源及無錯誤配圖；所有既有動作仍驗證原圖一致性。
- 本機瀏覽器：中英文詳細頁文字、影片 iframe QdGTI4Lshg4 載入、無 session link、桌面無水平 overflow；不是完整影片播放、真人、iPhone Safari、Preview 或 production 證據。
- 委派：指定 gpt-6-astra/high；可驗證的實際模型 NOT VERIFIED（工具僅回傳代理名稱）；Tier 3 repo／安全內容決策子任務，限只讀劑量與安全邊界建議。成果為未指定劑量方案及文案建議，父代理核對資料路徑並以實作回歸驗證。未將其當獨立 Claude PR 審查。返工：首個新增 SSR 測試錯將影片 ID 當成初始 HTML 內容，改為檢查實際資料 URL；實際 iframe 另以瀏覽器確認。
- CI、Claude 獨立 Tier 3 審查與 PM 合併綜整：建立 PR 後綁定 head 記錄，尚未核准合併。

## 補充影片：Dimitro Flex
- [Prone YTW](https://www.youtube.com/watch?v=B-cl8xpt4U8)，2026-12-19 在正常 YouTube 頁核對發布者、畫面、說明及內建逐字稿。Y 約 0:43、T 約 0:50、W 約 0:59–1:06；W 畫面約 1:03 可見俯臥、雙肘彎曲及拇指朝上。
- 1:06–1:12 含發布者的一般組次建議，App 不採用。第二支僅供補充查閱，原 The Active Life 示範與放大按鈕仍在前；不修改訓練、原有安全規則與補記數值。
- #435 初稿預覽確認實播及影片順序；補充參考文字與所有合併關卡需在修正後的同一個 head 重驗。

## #412 雙格圖稿：替代早期候選

- 三張獨立 2:1 WebP（1774 × 887）各自是一張「左起始／右抬起」高斜俯視圖。動作庫瀏覽與搜尋沿用 Y 作代表；詳情預設 Y，按 Y／T／W 切換，每次只呈現一張。無新訓練入口、推薦、劑量或資料改動。
- 只採用最新經展示驗收的三張。先前重複且僅示意 Y 的側視組不進正式頁。同一張圖切換前後肩頸、腿鞋和支撐位置應保持，兩肩胛向背部中線靠攏，右格離地以手臂位置及投影空隙表達，不把箭頭當上推範圍。
- 來源：本頁原示範與 [Dimitro Flex 0:43–1:06](https://www.youtube.com/watch?v=B-cl8xpt4U8&t=43s)。圖只示意動作，不新增組次、角度處方或治療聲明。原示範及補充影片次序、來源區別、書面步驟、警示與記錄維持。
- 終稿檢核：Breathing 低彩度簡圖是這組產品風格依據；舊 8 張 monochrome 素材只做既有基準的完整性查核，不宣稱本組是同一種線稿或已通過盲評。兩組風格不同，且舊基準沒有俯臥對照。使用者展示驗收與獨立同版動作／安全審查分開記錄。
