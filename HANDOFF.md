# HANDOFF — 換機從這裡開始（更新 2026-12-03）

## 最新狀態（先讀這段）
- 線上：https://fh-invest.vercel.app（Vercel 專案 `fh-invest`；以 wky312 身分 push `main` 會由 Vercel Git 整合自動部署；機器人資料更新走 Actions + `VERCEL_TOKEN`，見 `docs/AUTO_DEPLOY.md`）。
- ✅ 已完成並上線：Editorial 改版、`/admin` 後台（Supabase）、自動資料更新＋自動部署、推薦組合分「複合投資法／定時定額」、歷史事件分析（`/calc/events`）。
- ✅ **2026-12-03 Phase 2 未來情境模擬（Bootstrap）完成並上線**：
  - `/calc/portfolio` 結果區新增「未來情境模擬（非預測）」（錨點 `#future`）：期間 5/10/20 年、報酬假設 保守（預設）/歷史平均/零報酬、按「開始模擬」才跑 1,000 條路徑（Web Worker 池，桌機約 1 秒）；先講下檔的摘要句、統計列、扇形圖（可「隨機看一個情境」或看 第10/50/90 百分位情境）、第 N 年帳面虧損機率表、期末分布直方圖、跌幅卡、方法與限制、警語。設定存在網址 `?p=` 的 `sim` 欄位，重新整理自動重跑。
  - `/portfolios` 每張卡片：「模擬未來 10 年」按鈕 → 小扇形＋一句摘要＋警語＋「看完整未來情境模擬 →」（帶入組合並自動執行）。共同歷史 <3 年的組合（目前示意的 122 高股息）顯示「暫不提供」。
  - 程式：`src/lib/sim/`（rng、returns、bootstrap、synth、runPaths、aggregate、history、job、sim.worker、useBootstrap）、`src/components/sim/{FutureTab,FutureMini,Histogram,simFormat}`、`LineChart` 新增 `ribbons`。規則與決策（含 review 後三方討論定案的「淨值跌幅＝時間加權回檔」）見 `docs/calc-decisions.md` 最後一節；原計畫 `docs/PHASE2_FUTURE_SCENARIOS.md`。
  - 驗證：`npm test` 138 個、`tsc`、`eslint`、`next build` 全綠；Playwright（production server）跑過卡片→完整頁自動執行、切換假設、隨機情境、重新整理還原、390px 深色、無 console 錯誤。
- ⚠️ **對外前必送法遵**：未來情境屬前瞻性內容；法遵角度檢視另提醒「業務個人網站自製基金素材需經公司審核」、金額區間易被讀成預期報酬（已改為先列較差 1/10）、CTA 已改為先做風險屬性評估。
- ⬜ 其他待辦：推薦基金理由仍是「（示意）」（使用者自己在 /admin 填）；基金 119/120 年化波動與 PDF 差很多（原因未明）；Vercel 後台殘留舊 Deploy Hook `data-update`（使用者自行刪除）；Phase 3 才評估用指數補齊成立較晚基金（預設關閉、需法遵同意）；可另開「定期定額重在及早投資」觀念頁。
- 換機後：`git pull`、`npm ci`、`npm run dev`（若 dev 出現「xxx is not a function」多半是 Turbopack 舊快取，刪 `.next/dev` 重啟）。`npm test`、`npx tsc --noEmit`、`npx eslint src` 都應全綠。

---

# （以下為 2026-11-26 的舊交接內容，仍適用於資料管線與引擎說明）

## 目前進度
- ✅ Phase 0：private repo `wky312/fh-fund-dashboard`
- ✅ Phase 1 資料管線：54 檔（PDF 第一頁）淨值＋配息 → 還原指數 → 指標，輸出 `public/data/funds.json`、`public/data/nav/*.json`；原始快取 `data/nav_raw/`（已 commit，增量更新用）
- ✅ 與內部 PDF（2026/11/25）逐欄比對腳本；公會月底規模/單位數抓取（`scripts/fetch_scale.py`）
- ✅ **Next.js 前端（Phase 1）**：首頁（推薦基金卡＋各類型 YTD）、`/funds` 基金總覽（績效/年度/規模三視角、熱力格、同類型平均列、排序、搜尋）、`/funds/[id]` 單檔頁（淨值、回檔、區間/年度報酬 vs 同類型、基本資料）、`/returns` 區間報酬（排行＋勾選疊圖＋自訂區間）、`/contact`、**`/calc` 試算入口＋四個試算頁**（`/calc/dca` 定期定額、`/calc/mother-child` 複合投資法、`/calc/monthly` 月月領、`/calc/portfolio` 組合試算；全部跑在 `src/lib/engine/` 逐日帳本引擎上，規則見下節「試算規則」；舊 `src/lib/dca.ts`、`mother-child.ts` 已刪除）、**`/portfolios` 推薦組合**（`src/config/portfolios.json` 設定→卡片附回測摘要→一鍵帶參數進試算）
- ✅ 試算引擎改版已在分支 `feat/calc-ledger` 完成並通過 test/build（**尚未合併、尚未部署**，部署等使用者明說）
- ⬜ **尚未做**：Vercel 專案/部署、Supabase 後台（推薦基金、**推薦組合**、聯絡設定；目前都是 `src/config/*.json|ts` 的示意資料）、市場多空頁；`src/config/site.ts` 聯絡資訊與 `src/config/featured.json` 推薦基金目前是**示意/待填**
- ⬜ GitHub Actions（`.github/workflows/update-data.yml`）已寫好但**還沒手動觸發測試**；需確認 push 權限與排程

## 先讀
1. `docs/PLAN.md`：版面、功能、分期（使用者已核准）
2. `docs/DATA_NOTES.md`：復華 API 坑、與 PDF 差異、規模/單位數/同類平均來源盤點

## 試算規則（引擎改版後；逐條「設計決定」清單見 `docs/calc-decisions.md`，待使用者審閱）
- 基金分類 `kind`（`scripts/build_universe.py` 的 `KIND`，人工判定）：stock / balanced / bond / combo / money；證券化基金歸 bond、指數基金依追蹤標的分股債。`fund_universe.json` 另有 `settle_days`（ec030 的 T+N）、`domestic`（ec024=台灣）、`tw_eq_bal`（國內股票/平衡型）、`distributing`（有配息）；`settle_days` 為 null（主動式 ETF）不得出現在任何試算
- **引擎**（`src/lib/engine/`，純 TS、可測）：`calendar`（營業日＝任一國內型新臺幣基金有淨值的日期聯集、順延、D+k）→ `market`（價格向前補值、`P`=當日淨值、`L`=最新淨值：國內型當日、海外型前一營業日）→ `orders`（申購、轉換、全數買回、在途結算、配息）→ `contracts/{lump,dca,composite,monthly}`（各合約只決定何時下什麼單）→ `simulate`（逐日帳本、統計、XIRR）；`validate` 為表單門檻；`specs` 為網址編解碼。UI 不得自己寫撮合規則
- 共用規則：價格用**實際淨值 `n`**（不是還原指數 `i`）；金額四捨五入到元、單位四捨五入到 1 位（`round.ts` 的 `UNIT_DP`）；轉換＝買回 R=u×次一營業日淨值，國內股/平衡互轉 D+1 入帳，其餘 D+`settle_days`，**在途資金**按金額計值並顯示；停利以全數買回、次一營業日淨值計；平均成本＝累計申購金額（不含手續費）/單位，全數買回歸零；配息現金發放、不再投入；`Stats.mdd` 為正百分比
- **定期定額（F1）**：只開股票型＋平衡型、限新臺幣；扣款日 1–31 可複選（29–31 無該日不扣、同日順延只扣一筆）；每次 ≥3,000 且千元倍數；加倍扣款（前一營業日淨值 ≤ 平均成本×(1+r)，r≤−5%，金額×2、手續費 8 折）；停利點 ≥5%，轉申購基金≠扣款基金、非股票型、非配息型
- **複合投資法（F5，`/calc/mother-child`）**：原始基金＝平衡/組合/債券型、標的 1–5 檔股票型、限新臺幣；期初 ≥240,000、每檔約當金額 ≥3,000、停利點 ≥1%；四種扣款型態（標準/加強/積極/自訂）；停利價金回原始基金；原始基金不足時按需求比例分配；F5 範例（507.5 單位、5,100、5,025/75…）有測試鎖住。網址 `origin,initial,days,t=fund:amt:tp|…,mode,r,fee,sfee,tfee,years`，舊 `mother,child,per,tp` 仍可解析
- **月月領（F7，`/calc/monthly`）**＝複合投資法＋專戶（貨幣市場基金 `02`）：每月領回 1 或 15 日、首次領回 ≥ 生效日+30 天、金額千元倍數且 ≤ 期初 2%、提撥倍數 2–24；領回失敗連 3 次且無持有 → 合約停止
- **組合試算（`/calc/portfolio`）**：N 筆單筆/定期定額/複合/月月領，各自開始日、共用結束日；全部限新臺幣基金（`src/lib/portfolioPools.ts`）；網址以 `encodePortfolio` 序列化；`/portfolios` 推薦組合摘要與帶入也走同一引擎（`src/config/portfolios.json`）
- 不模擬：贖回費、短線交易費、稅、匯率、扣款失敗、客戶自行買回、授權書暫停；結果是歷史回測，頁面都有警語

## 前端（src/）
- Next.js 16（App Router，**params 是 Promise、用 `PageProps<'/…'>`；先 `npx next typegen`**），Tailwind v4，設計語言沿用 macro-dashboard（深色卡片、漲紅跌綠、熱力格）
- 資料全部靜態：`src/lib/data.ts` 讀 `public/data/*.json`（build 時生成 62 頁）；**資料更新後要重新 build/部署才會反映**（尚未設計自動部署，見下）
- 圖表自寫 SVG（`LineChart.tsx` 會量測容器寬度重繪、`Bars.tsx`、`Sparkline.tsx`），不依賴圖表套件
- 日期 `<input type=date>` 要保留使用者原始輸入當 state，**不可在 render 時夾到範圍再回填**（Chrome 逐段輸入年份會送出 0002 等中間值，被重設就打不完）；夾取只在計算時做並顯示提示
- ESLint 的 React 19 規則：不可在 map/effect 內重新指派外部變數（用迴圈）
- 本機：`npm ci && npm run dev`；`npm run build` 驗證；`npm test`（vitest，引擎單元測試）；`python scripts/check_engine_data.py`（斷言 `fund_universe.json`/nav JSON 的引擎欄位與配息資料）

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
