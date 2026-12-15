# 試算頁未來模擬＋指數推估 Implementation Plan

**Goal:** 三個試算頁可直接跑未來模擬，年輕基金用指數推估補到 2007 年。
**Spec:** `docs/superpowers/specs/2026-12-15-future-sim-design.md`
**Tech Stack:** Next 16、TypeScript、vitest；推估資料用 Python（numpy/pandas/scipy，本機離線跑）。

## Global Constraints
- 不 commit、不部署（使用者說了才做）。漲紅跌綠。歷史回測不得讀推估資料。

## Review Focus
- 沒有推估檔的基金：行為與現在相同。
- 推估檔抓取失敗：模擬照舊跑（不推估），不得卡在載入中。
- 平均報酬只算實際淨值期間。
- 月月領以外的合約不顯示領回指標。
- 上方條件改變後，舊結果標示為過期。

### Task 1: 推估資料 `scripts/build_proxy.py`
- 輸出 `public/data/proxy/index.json`：`{[id]: {from, until, r2, weights: [string, number][]}}`；`proxy/<id>.json`：`{d: string[], r: number[]}`，`d` 末筆＝首筆實際淨值日，`r.length === d.length - 1`。
- 指數原始檔快取在 `data/proxy_raw/`。
- [ ] 驗證：列印每檔權重、R²、推估波動 vs 實際波動。

### Task 2: 模擬接上推估
- 新增 `src/lib/sim/proxy.ts`：`withProxy(navs, proxies: Record<string,{d:string[];r:number[]}>): {navs, actualStart: Record<string,string>}`。
- `buildReturns(..., latest?, actualStart?)`：`muFull`、`navStart` 以 `actualStart` 起算。`buildJob` 透傳。
- `assess` 增加 `proxied: {id, short, from, until}[]`；`useBootstrap` 抓 `/data/proxy/`，失敗就不推估。
- [ ] 測試：接點連續、`muFull` 只算實際期間、無推估檔時不變。`npx vitest run src/lib/sim`

### Task 3: 月月領指標
- `PathOut.depletedOn: string | null`；`SimSummary.pay: null | {pKeep:number; dates:string[]}`（用罄日升冪）。
- [ ] 測試：無月月領為 null；領回額過高時 `pKeep` 接近 0。

### Task 4: 畫面
- `DcaCalc`、`MotherChildCalc`、`MonthlyCalc` 在 `ScenarioSummary` 後放 `<FutureTab contracts={evContracts} funds={...} latestAsof={latestAsof} />`。
- `FutureTab` 文字改「所選基金」，加推估註記與月月領區塊。
- [ ] `npx tsc --noEmit && npx eslint src && npm test && npm run build`

### Task 5: 本機瀏覽器驗收
- [ ] 三頁＋組合試算各跑一次模擬，含 122；390px 版面；console 無錯誤。
