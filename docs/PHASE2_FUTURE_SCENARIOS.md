# Phase 2：未來情境模擬（Bootstrap）— 接手計畫（2026-12-03）

> 狀態：**2026-12-03 已完成並上線**（實作與 review 後的調整見 `docs/calc-decisions.md`「未來情境模擬」一節；與本計畫差異：改用環狀區塊、淨值跌幅改用時間加權回檔、卡片也跑 1,000 條）。以下為原計畫。
> 原狀態：尚未開始寫程式。前置的 Phase 1（歷史事件分析）已完成並部署（commit 8a90691）。
> 使用者要求：先做歷史事件、驗收後才做這一段；做完同樣要先給使用者在 localhost 看過，再 commit／部署（明說才部署）。

## 為什麼做
客戶會問「未來可能發生什麼？」。用**歷史抽樣（Bootstrap）**呈現未來可能範圍，**先講下檔風險**、不做預測或保證。標題固定為「未來情境模擬（非預測）」。

## 已定案的決定（使用者已確認）
- 方法＝**Bootstrap**（不用常態分布蒙地卡羅）：直接從基金真實歷史報酬抽樣，保留厚尾與大跌。
- **只用基金真實歷史**，不用指數補齊成立較晚的基金（Phase 3 才評估：預設關閉、需法遵同意、畫面標「N 年為指數推估」）。
- 放置：組合試算 `/calc/portfolio` 結果區（與歷史事件並列的新區塊／分頁）＋ `/portfolios` 每張推薦組合卡片放小摘要。
- 使用者按「開始模擬」才跑（前瞻內容須主動要求；也避開 React effect 內 setState 規則）。

## 設計
放在 `src/lib/sim/`（純 TS，相對路徑 import，vitest 無 `@/` alias）：
- `rng.ts`：seeded PRNG（mulberry32）＋每條路徑獨立 seed（結果與 worker 數無關）。
- `returns.ts`：用**還原淨值 `i`** 建「共同區間」的對數報酬矩陣（需在 `src/lib/engine/load.ts` 匯出 `loadNavs`；引擎只讀 `n`/`dv`）。配息型基金以總報酬處理（等於配息再投入，UI 要註明）。
- `bootstrap.ts`：21 個交易日移動區塊，**所有基金共用同一組區塊起點**（保留基金間連動與同時大跌）；報酬假設 `r' = r − muCommon + α·muFull`，α＝1「歷史平均」、**0.5「保守」（預設）**、0「零報酬（只看風險）」。（已試過：常態法與 bootstrap 期末值相近，但 bootstrap 回檔更深；歷史平均報酬約 17%/年會主導結果，所以預設保守。）
- `synth.ts`：合成日曆＝把過去 H 年真實日曆整段平移 H 年（保留真實交易日密度，否則 10 年複利約差 6%）；直接實作 `Market` 介面（參考 `src/lib/engine/market.ts`），`FundInfo` 複製真實基金、`inception=cal.d[0]`、需要時含基金 02。
- `runPaths.ts` ＋ `sim.worker.ts` ＋ `useBootstrap.ts`：每條路徑 `simulate(shiftSpecs(...))`（`shiftSpecs` 在 `src/lib/scenarios/events.ts`），只留月底序列、期末值、MDD、IRR；Worker 池（`new Worker(new URL(...), import.meta.url)`，需驗 dev 與 `next build`）＋主執行緒分批備援。預設 10 年（可選 5/10/20）、1,000 條路徑。**第 0 步先量測每條路徑毫秒數**，必要時才在 `simulate` 加 lean 選項（跳過 `byFund`／逐日序列、預先算好 XIRR 天數）。
- `aggregate.ts`：逐月 P5/P25/P50/P75/P95、期末值直方圖、P(低於本金)、P(MDD<−30%/−50%)、MDD 與年化分位。
- `history.ts`：充足度分級——共同歷史 ≥5 年可用；3–5 年警告「歷史較短，可能低估極端風險」；<3 年停用並指出限制基金、建議同類型歷史較長的基金。
- UI（`src/components/sim/FutureTab.tsx`、`Histogram.tsx`）：控制列（期間、報酬假設＋一行說明、開始、進度）→ 資料充足度與涵蓋事件 → **先講下檔的摘要句**（「1,000 個情境中約 X% 低於投入本金…」）→ 扇形圖（`LineChart` 新增 `bands` 參數；`markers`/`bands` 已在 Phase 1 加入，可參考寫法，扇形需要的是「兩條線之間的面積」）→ 期末分布圖 → 回檔機率 → 假設與限制＋警語。
- `PortfolioState`（`src/lib/engine/specs.ts`）可新增選填 `view`/`sim`，`decodePortfolio` 放行，舊網址不壞。

## 驗證（vitest ＋ Playwright）
- vitest：rng 決定性；bootstrap 區塊連續且基金間聯動（B＝2×A 的構造）；α=0 平均報酬≈0；常數報酬路徑 IRR 吻合（±0.1pp）；分位單調、機率∈[0,1]、直方圖加總＝路徑數；合成日曆每年 235–255 天；`validate()` 通過；真實資料 200 條路徑無 NaN。
- Playwright：按「開始模擬」出現進度與扇形圖、摘要句以「低於投入本金」開頭；切換報酬假設數字改變；重新整理可由 `?p=` 還原；`/portfolios` 卡片摘要；桌機／390px、淺／深色；無 console 錯誤；`next build` 含 worker。

## 合規提醒
前瞻性內容對外前必須送法遵審閱（績效揭露、風險警語、不得保證收益）。文案保持中性，不寫「鼓勵多投入」。
