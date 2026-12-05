# 呼吸模組轉 React／TypeScript 評估

評估基準：`public/breathing/app.js` 與 Rehab-Workout commit `314b5791df74abe732809112855d1c43917f8123`。

## 結論

可轉換，但不是單純把 HTML 改成 JSX。現行約 61.5 KB 的單檔原生程式包含七項內容、22 格圖解、安全狀態機、草稿、Web Locks、跨頁合併、計數、停止、紀錄、匯出與三種 dialog。建議漸進遷移，不在同一切片同時改內容、安全門檻、視覺與資料 schema。

## 固定契約

- stable IDs 與 numeric index：`side-roll`、`diagonal-slide`、`wall-breath`、`supine-breath`、`seated-breath`、`supine-9090-supported`、`supine-9090-hip-lift`。
- v1／v2 draft、log、queue、休息、跳過、提早停止、checkIns、notes 與原 LocalStorage keys 保持可讀。
- 每次開始與續練都維持疼痛 ≤3、無警訊、姿勢確認；續練疼痛不得高於原開始值。
- 練習中疼痛增加、疼痛 >3 或警訊維持停止行為。
- 10 組 PNG／WebP、22 frame、影片 start／end、youtube-nocookie 與圖解 overlay 不變。
- `breathing:<id>` 精確連結、Records 去重與刪除契約不變。

## 建議檔案邊界

| 位置 | 責任 |
|---|---|
| `src/data/breathing.ts` | 七個 stable IDs、numeric index、queue、內容、器材、影片與 frame 資料 |
| `src/types/breathing.ts` | 完整 v1／v2 draft、log、queue 與 session 型別 |
| `src/services/breathingSessionStorage.ts` | 驗證、原鍵名讀寫、最新 logs 合併、失敗保留與同 ID 草稿清除 |
| `src/hooks/useBreathingSession.ts` | 安全確認、計數、暫停、跳過、停止、完成、Web Locks 與 visibilitychange |
| `src/pages/BreathingPage.tsx` | 今日、指南、歷史與練習階段組合 |
| `src/components/breathing/` | Preflight、Diagram、Counter、Finish、VideoDialog、FigureDialog、SymptomDialog |
| `src/styles/breathing.css` | 先保留現有視覺並限制 selector 範圍，避免污染主站 |

資產可留在 `public/breathing/assets/exercises/`，改用明確絕對路徑。不要重新生成圖片。

## 可重用

- `I18nProvider`／`useI18n`、`AppShell`、focus-ring、safe-area 與主站入口。
- `breathingLogStorage.ts` 的 keys、stable ID 清單、唯讀 adapter 與名稱映射。
- `buildBodyResponseRecords`、`breathing:<id>` 連結與身體反應頁。
- `safeSetItem`／`safeRemoveItem` 可作底層工具；完整交易仍由呼吸專用 service 負責。

## 不可直接套用

- `SessionTracker`：資料模型、queue、無目標計數、草稿與鎖不同。
- `SafetyRouteGuard`：主站當日狀態不能取代呼吸每次 preflight／resume gate。
- `YouTubeEmbed`／`videoUtils`：目前不能完整保留 start／end 與 youtube-nocookie。
- `RestTimer`：不可加入現行不存在的倒數或呼吸節拍。
- `useLocalStorage`：無條件 effect 寫入與讀取失敗 fallback 不符合 corrupt／quota／多分頁契約。
- 現有 `breathingLogStorage.ts` 型別只是主站 reader，不是完整 writer schema。

## 工時估計

以熟悉此 repo 的一位工程師、每人日 6–8 小時有效工作估算：

| 方案 | 範圍 | 工時 |
|---|---|---|
| 保守遷移 | 全部既有功能轉 React／TS；保留原視覺、繁中、keys、schema、安全與主站 adapter | 8–12 人日 |
| 完整整合 | 保守方案，加 AppShell／導覽整合、完整 TW／EN、樣式整合、深連結、返回保護與較完整無障礙驗收 | 13–20 人日 |

估計包含開發者 QA 與一般返工；不含等待 AI 審查、產品擁有者真人驗收、實體 iPhone Safari、VoiceOver 或專業內容審查。也不包含新增醫療內容、處方、推薦資格、雲端同步或舊站匯入。

## 建議順序

1. 建立 v1／v2、零分、休息、跳過、部分完成、失敗寫入與雙分頁 fixture。
2. 抽出資料與純函式；先不改內容與 numeric index。
3. 建立完整型別與專用 storage service；不要順手收緊既有可讀資料。
4. 先轉指南、圖解、影片與歷史等唯讀介面。
5. 再轉 preflight、session、finish 與 Web Locks 副作用。
6. 最後切路由；原生與 React 版不得同時成為兩個未協調 writer。
7. 另開切片整合 AppShell、雙語與樣式；保留可回復的舊入口直到驗收完成。

## 主要風險

- React StrictMode 或 effect cleanup 導致鎖重入、過早解鎖、重複寫入或 stale state 覆蓋。
- Router 返回或切頁繞過現行未完成練習保護。
- 五大畫面排序與七個 numeric index 混淆，讓歷史 queue 指向錯誤動作。
- 原生 `validDraft`／`validQueue` 與主站 reader 接受範圍不同；錯誤統一可能隱藏歷史資料。
- 現有字串比對測試在 React 化後失去效果；必須補真正狀態與瀏覽器行為測試。

## 驗收

- 七 ID、numeric index、routine、22 frame、10 組媒體及所有影片區間完全相同。
- 0 分有效；未選、>3、警訊或未確認姿勢不能開始；續練疼痛增加不能開始。
- 練習中疼痛增加、>3 或警訊立即停止；影片、圖解、症狀 dialog 與頁面隱藏會暫停。
- v1／v2 草稿與紀錄可讀；quota、corrupt、重試、最新 logs 合併與同 ID 去重通過。
- 320／375 px、鍵盤焦點、Escape、背景隔離、iframe 卸載、返回與重開通過。
- `npm test`、`npm run build` 與必要的 exact-head Tier 3 審查通過。

推薦先維持現有靜態模組完成正式 Preview 與產品擁有者真人驗收。只有在內容會持續演進、需要完整雙語或主站導覽一致性時，再投入完整 React 遷移。
