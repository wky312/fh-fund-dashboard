# HANDOFF — 換機從這裡開始（2026-11-26）

## 目前進度
- ✅ Phase 0：private repo `wky312/fh-fund-dashboard`
- ✅ Phase 1 資料管線：54 檔（PDF 第一頁）淨值＋配息 → 還原指數 → 指標，輸出 `public/data/funds.json`、`public/data/nav/*.json`；原始快取 `data/nav_raw/`（已 commit，增量更新用）
- ✅ 與內部 PDF（2026/11/25）逐欄比對腳本；公會月底規模/單位數抓取（`scripts/fetch_scale.py`）
- ✅ **Next.js 前端（Phase 1）**：首頁（推薦基金卡＋各類型 YTD）、`/funds` 基金總覽（績效/年度/規模三視角、熱力格、同類型平均列、排序、搜尋）、`/funds/[id]` 單檔頁（淨值、回檔、區間/年度報酬 vs 同類型、基本資料）、`/returns` 區間報酬（排行＋勾選疊圖＋自訂區間）、`/contact`、**`/calc` 試算入口＋`/calc/dca` 定期定額試算**（`src/lib/dca.ts` 回測引擎：還原指數當價格、**每月可複選多個扣款日**（同月兩日順延到同一天各扣一次）、非營業日順延、XIRR、單筆比較、各起始年份表；`?fund=<id>&amount=&days=6,16&years=` 可預填）、**`/calc/mother-child` 複合投資法（母子基金）試算**（已改用 `src/lib/engine` 帳本引擎＋`src/lib/composite.ts`：1–5 檔標的、四種扣款型態、停利回流、對照不停利／原始基金單筆／第一檔標的單筆；網址 `origin,initial,days,t=fund:amt:tp|…,mode,r,fee,sfee,tfee,years`，舊 `mother,child,per,tp` 仍可解析）、**`/portfolios` 推薦組合**（`src/config/portfolios.json` 設定→卡片附回測摘要→一鍵帶參數進試算）
- ⬜ **尚未做**：Vercel 專案/部署、Supabase 後台（推薦基金、**推薦組合**、聯絡設定；目前都是 `src/config/*.json|ts` 的示意資料）、市場多空頁；`src/config/site.ts` 聯絡資訊與 `src/config/featured.json` 推薦基金目前是**示意/待填**
- ⬜ GitHub Actions（`.github/workflows/update-data.yml`）已寫好但**還沒手動觸發測試**；需確認 push 權限與排程

## 先讀
1. `docs/PLAN.md`：版面、功能、分期（使用者已核准）
2. `docs/DATA_NOTES.md`：復華 API 坑、與 PDF 差異、規模/單位數/同類平均來源盤點

## 試算規則（已與使用者確認的限制）
- 基金分類 `kind`（`scripts/build_universe.py` 的 `KIND`，人工判定）：stock / balanced / bond / combo / money；證券化基金歸 bond、指數基金依追蹤標的分股債
- **定期定額**只開放「股票型＋平衡型」**基金**（30 檔）；組合型、債券型、貨幣型、主動式 ETF（市價買賣、非淨值申購）都不列入
- **母子基金**：母基金＝平衡／組合／債券型，子基金＝股票型；目前限新臺幣計價基金（避免兩檔幣別不同無法相加），主動式 ETF 不列入
- 母子規則（我的預設，使用者尚未逐條確認）：期初單筆入母基金；每月轉入日自母基金贖回固定金額申購子基金；子基金「本輪」累積報酬率≥停利點→當日全數贖回回流母基金、成本重新起算；母基金餘額不足就轉剩餘；不計贖回費用

## 前端（src/）
- Next.js 16（App Router，**params 是 Promise、用 `PageProps<'/…'>`；先 `npx next typegen`**），Tailwind v4，設計語言沿用 macro-dashboard（深色卡片、漲紅跌綠、熱力格）
- 資料全部靜態：`src/lib/data.ts` 讀 `public/data/*.json`（build 時生成 62 頁）；**資料更新後要重新 build/部署才會反映**（尚未設計自動部署，見下）
- 圖表自寫 SVG（`LineChart.tsx` 會量測容器寬度重繪、`Bars.tsx`、`Sparkline.tsx`），不依賴圖表套件
- 日期 `<input type=date>` 要保留使用者原始輸入當 state，**不可在 render 時夾到範圍再回填**（Chrome 逐段輸入年份會送出 0002 等中間值，被重設就打不完）；夾取只在計算時做並顯示提示
- ESLint 的 React 19 規則：不可在 map/effect 內重新指派外部變數（用迴圈）
- 本機：`npm ci && npm run dev`；`npm run build` 驗證

## 環境
- Python 3.12+，`pip install requests pdfplumber`（pdfplumber 只在解析 PDF 時需要）
- 跑資料：`python scripts/update_funds.py`（增量；`--only 01,03` 可限定；`--rebuild-only` 只重算）
- 比對 PDF：`python scripts/compare_pdf.py 0.05`
- 重解 PDF 參考值：`python scripts/parse_pdf_ref.py <pdf> data/reference/pdf_20261125.json`（PDF 在使用者本機 Downloads，未入庫）
- ⚠ Windows 上 `python -I` 會忽略 `PYTHONIOENCODING`，印中文會亂碼 → 寫檔再讀，或用 `sys.stdout.reconfigure(encoding="utf-8")`

## 待決定／待使用者回覆
- 內部 Excel 的**年化波動公式**（目前簡單日報酬×√252，比 PDF 高 0.5~1pp）
- 單位數/規模每日更新：使用者每日上傳 PDF/Excel，或接受公會月底數字（落後 1~2 個月）
- 同類型平均：目前是 PDF 2026/11/25 快照；公會 IN2421（晨星類別）查詢參數待排查
- 聯絡資訊：LINE、復華線上開戶網址、電話/Email 尚未提供

## 下一步（建議順序）
1. 使用者看過 localhost 後調整版面
2. 每日資料更新如何觸發部署（Actions commit 資料後 → Vercel deploy hook；Git 自動部署預設不可靠）
3. 同意後才 `vercel --prod`
4. Supabase 後台（推薦基金、推薦組合、聯絡設定）→ 市場多空頁

## 規則提醒
- 部署上線前必須使用者明說；漲紅跌綠；對外前建議法遵確認（績效揭露、風險警語）
