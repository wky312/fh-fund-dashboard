# 復華共同基金分析網站 — 規劃

## Context
使用者已有「復華主動式 ETF」分析站（fhactiveetf.vercel.app）與 macro-dashboard（macro-dashboard-xi.vercel.app）。
現在要做一個**給客戶看的復華共同基金分析網站**，內容以內部《每日總表》PDF 第一頁的 ~55 檔共同基金＋5 檔主動式 ETF 為範圍，**每日自動更新**，並有「聯繫我／開戶」入口與「推薦基金」頁。
之後要加：定期定額試算、母子基金（複合投資法）試算、macro-dashboard 指標的「多空判斷」頁。

### 已確認的決定
- 同類型平均：**顯示**（排名欄位先不顯示，資料保留）
- 聯繫：**LINE、復華線上開戶頁、電話/Email**（全站浮動按鈕＋聯絡頁）
- 推薦基金：**網頁後台＋密碼**，即時生效（Supabase 存設定）
- 資料：**全自動抓公開資料**，抓不到每日的欄位標註「截至日期」

### 已驗證的資料來源（2026-11-26 實測）
- `GET https://www.fhtrust.com.tw/api/fundList`：108 檔主檔資料（fundID、全名、RR 風險等級 ec009、幣別 ec006、成立日 ec005、經理費 ec012、保管費 ec013、經理人 manager、配息 divDate/disRate、roi3m/roi1y/roiY2D/roiLaunch 等），每檔帶最新 pnav/navDate。
- `GET https://www.fhtrust.com.tw/api/fundNav?fundID={id}&sDate=&eDate=`：每日淨值歷史；**需瀏覽器 UA + 每檔 Referer**（`/funds/funds_detail/{id}` 或 `/ETF/etf_detail/{id}`），**超過 1 年窗口會截斷 → 以 1 年分段抓、間隔 500ms**（見 `CLAUDE/etf-notify/docs/superpowers/specs/2026-04-18-fund-alert-design.md`）。
- 海外基金淨值 T+2（PDF 也註明），網站須逐檔顯示淨值日期。

## 技術架構（沿用使用者既有慣例）
- **Repo**：`wky312/fh-fund-dashboard`（private），本機 `C:\Users\WKY\CLAUDE\fh-fund-dashboard`
- **前端**：Next.js App Router + TypeScript + Tailwind，部署 Vercel（手動 `vercel --prod`，部署前先給使用者看 localhost；上線後 `gh repo edit --homepage`）
- **資料管線**（依 static-dashboard-pipeline 模式，不把行情放 DB）：
  - GitHub Actions 每個交易日 2 次（約 18:30 台股基金、隔日 10:00 補海外 T+2）跑 Python `scripts/update_funds.py`
  - 產出 `public/data/funds.json`（總表快照）＋ `public/data/nav/{fundID}.json`（淨值歷史）→ commit 回 repo → 觸發部署（或用 deploy hook，避免依賴 git 自動部署）
  - 時間準度需要時用 cron-job.org 觸發（reliable-cron）
- **Supabase**（只存後台設定）：`featured_funds`（fundID、排序、推薦理由、上架起訖）、`site_settings`（LINE/開戶連結/電話/Email、免責聲明文字）；後台以環境變數密碼 + httpOnly cookie 保護，寫入走 server action / route handler（service key 只在伺服器）
- 漲跌色：**台灣慣例漲紅跌綠**

## 指標計算（`scripts/metrics.py`，對齊 PDF 欄位）
| PDF 欄位 | 計算方式 / 來源 |
|---|---|
| 最新淨值、漲跌% | fundNav 最後兩筆 |
| YTD／一週／一個月／三個月／一年／兩年 | 以**還原淨值**（配息再投入）計算區間報酬 |
| 2020~2025 年度報酬 | 前一年最後淨值日 → 當年最後淨值日 |
| 成立以來最高淨值／日期、高點至今跌幅 | 淨值歷史 max 與 drawdown |
| 一年年化波動率 | 近 252 日日報酬標準差 × √252 |
| 成立以來年化報酬 | CAGR |
| 單位數、規模、上月高低 | 優先找復華官網單檔頁/投信投顧公會公開資料；若只有月資料就顯示月資料＋截至日 |
| 同類型平均 | 投信投顧公會（SITCA）公開的分類績效資料，月更，顯示截至日；排名欄先存不顯示 |

配息型基金：用 fundList / 配息公告取得歷史配息，建立還原因子；**驗收時與 PDF 2026/11/25 數字逐欄比對**，誤差 >0.05% 的檔案列出原因。

## 版面設計
全站：頂部導覽（首頁｜基金總覽｜區間報酬｜試算｜市場多空｜聯絡我）、右下浮動「LINE 諮詢／線上開戶」按鈕、每頁底部固定免責聲明（過去績效不代表未來、RR 等級、配息可能來自本金、詳見公開說明書）。深色/淺色沿用 macro-dashboard 的卡片設計語言；表格密度參考 fhactiveetf summary 頁。

1. **首頁＝推薦基金**（`/`）
   - Hero：本期推薦主題一句話＋資料更新時間
   - 3~6 張推薦卡：基金名、RR 等級、類型、最新淨值、YTD/一年報酬（迷你走勢線）、推薦理由、「看詳情」「我想了解」(→LINE)
   - 下方：市場快照（大盤、美股、匯率 4 格，Phase 3 前先放淨值面）、各類型 YTD 熱力小格
2. **基金總覽**（`/funds`）＝PDF 第一頁的網頁版
   - 依 PDF 分類分組（國內股票、國內平衡、組合型、海外平衡、大中華、亞太、全球、美國、平衡組合、債券各類、貨幣、指數基金、主動式 ETF），每組末列「同類型平均」
   - 欄位可切換「績效」/「淨值與規模」/「年度報酬」三種視角，避免 30 欄塞爆；報酬欄熱力色
   - 篩選：類型、RR、幣別；排序任一欄；手機版改卡片列表
   - 淨值日期 T+2 的列以小字標註
3. **區間報酬**（`/returns`）— 複刻 macro-dashboard 區間報酬的設計感
   - 期間切換（1W/1M/3M/YTD/1Y/2Y/自訂起訖），水平長條圖排序，同類型平均以虛線標記
   - 可勾選多檔做走勢疊圖（以起點=100 正規化）
4. **單檔基金頁**（`/funds/[fundID]`）
   - 頂部：名稱、RR、類型、幣別、淨值/漲跌、規模、經理人、費率、配息資訊、「我想了解/開戶」
   - 淨值走勢（含還原淨值切換）、區間報酬長條（vs 同類型平均）、年度報酬柱狀、回檔（drawdown）圖、波動率
   - 主動式 ETF 頁連到 fhactiveetf 對應分頁（持股資料不重做）
5. **試算**（`/calc`，Phase 2）
   - 定期定額：選基金、每月金額、扣款日、起訖 → 用真實淨值歷史回測（總投入、市值、報酬率、IRR）＋與單筆比較
   - 母子基金：母基金（債/貨幣/平衡）單筆，每月轉申購子基金（股票型），可設停利 % 後回流母基金 → 回測曲線與交易紀錄
6. **市場多空**（`/market`，Phase 3）：從 macro-dashboard 挑 6~10 個指標（如 0050/SOX 200MA、VIX、殖利率曲線、美元、台股融資、外資期貨），每項顯示「偏多/中性/偏空」燈號＋說明，總覽儀表；資料可直接呼叫 macro-dashboard API 或複用其 `src/lib/yahoo.ts`
7. **聯絡我**（`/contact`）：LINE QR + 按鈕、線上開戶連結、電話/Email、服務說明
8. **後台**（`/admin`，密碼）：勾選推薦基金、拖曳排序、填推薦理由與期間、編輯聯絡資訊與首頁主題

## 分期
- **Phase 0**：建 repo、Next.js 骨架、Vercel 專案、CLAUDE.md/HANDOFF.md
- **Phase 1（MVP）**：資料管線（fundList＋淨值回補＋指標計算＋與 PDF 比對）→ 基金總覽、單檔頁、區間報酬、聯絡浮動按鈕、免責聲明
- **Phase 1.5**：Supabase 後台＋推薦首頁；單位數/規模/同類型平均資料源接上
- **Phase 2**：定期定額、母子基金試算
- **Phase 3**：市場多空頁

## 關鍵檔案（新建）
- `scripts/update_funds.py`、`scripts/metrics.py`、`scripts/fund_universe.json`（PDF 第一頁的基金清單＋分類＋fundID 對照＋顯示順序）
- `.github/workflows/update-data.yml`
- `app/page.tsx`、`app/funds/page.tsx`、`app/funds/[id]/page.tsx`、`app/returns/page.tsx`、`app/contact/page.tsx`、`app/admin/*`
- `components/ReturnBars.tsx`（參考 `C:\Users\WKY\CLAUDE\macro-dashboard` 區間報酬元件）、`components/FundTable.tsx`、`components/ContactFab.tsx`、`components/Disclaimer.tsx`
- 參考重用：`C:\Users\WKY\CLAUDE\00998a-web\lib\fhtrust.ts`（復華 API header 寫法）、fhactiveetf 的 `pct()` 先進位慣例

## 驗證
1. 執行 `python scripts/update_funds.py` 後，`funds.json` 對 2026/11/25 的 PDF 第一頁逐欄比對（淨值、各區間報酬、年度報酬、高點跌幅、波動率），輸出差異報表
2. `npm run build` + `npm run dev`，用 playwright-cli 截圖桌機/手機版各頁給使用者確認
3. GitHub Actions 手動觸發一次，確認 JSON 有更新、網站顯示新日期
4. 後台：設定推薦→首頁即時變化；未登入打 `/admin` API 應被拒
5. 使用者看過 localhost 並明說後才 `vercel --prod`

## 提醒
- 對外公開前建議送公司法遵確認（基金廣告規範：績效揭露期間、風險警語、不可保證收益）。
