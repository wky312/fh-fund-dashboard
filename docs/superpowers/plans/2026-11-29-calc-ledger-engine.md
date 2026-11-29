# 試算逐日帳本引擎 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 以一個共用逐日帳本引擎，重做定時定額（F1）、複合投資法（F5）試算，新增月月領（F7）與組合試算，全部套用表單規則與各基金 T+N 在途時程。

**Architecture:** Python 管線補進每檔買回天數等欄位、配息事件與營業日曆；`src/lib/engine/` 是純 TS 引擎（日曆 → 撮合 → 合約 step → 每日快照），四種合約共用同一套撮合規則；頁面只負責載入資料、組合約規格、畫結果。

**Tech Stack:** Python 3.12（requests）、Next.js 16 App Router、React 19、TypeScript、Tailwind v4、vitest（新增）。

**Spec:** `docs/superpowers/specs/2026-11-29-calc-ledger-engine-design.md`

## Global Constraints

- 歷史淨值回測；價格用實際淨值 `n`；配息現金發給客戶、不再投入。
- 進位：金額、手續費四捨五入到整數元；單位數四捨五入到小數 1 位（常數 `UNIT_DP = 1`，集中在 `engine/round.ts`）。
- 資格：定時定額只開放 `kind ∈ {stock, balanced}` 且 `url_kind === "fund"`；複合投資法／月月領原始基金 `kind ∈ {balanced, combo, bond}`、標的基金 `kind === "stock"`、皆限 `ccy === "新臺幣"` 與 `url_kind === "fund"`；`settle_days == null` 的基金不出現在任何選單。
- 月月領專戶基金固定 id `"02"`（復華貨幣市場基金）。
- 漲紅跌綠；沿用現有 Editorial 元件與樣式（`Card`、`PageHead`、`LineChart` 等）；自寫 SVG，不加圖表套件。
- Next.js 16：寫頁面前先讀 `node_modules/next/dist/docs/`；`params` 是 Promise。
- 不 push、不部署：每個「使用者檢查點」只在本機 `npm run build && npm run dev` 給使用者看。工作分支 `feat/calc-ledger`。
- 不模擬：贖回費、稅、匯率、扣款失敗、授權暫停、自行買回終止合約。

## Review Focus

1. 合約開始日早於基金成立日（或該基金在開始日還沒有淨值）→ 驗證回傳錯誤「X 基金成立於 YYYY-MM-DD，開始日不可早於此日」，不得算出 NaN。（Task 5 `validate` 測試）
2. 開始日是假日、或開始日晚於結束日 → 假日順延到次一營業日；晚於結束日回傳驗證錯誤，引擎不丟例外。（Task 4、5 測試）
3. 結束日當下仍有在途資金 → 計入總值與該合約現值，不遺失。（Task 4 測試）
4. 海外基金在日曆第一天（`k = 0`）需要 `L_f(k)=P_f(k−1)` → 取 `P_f(0)`，不得越界。（Task 3 測試）
5. 原始基金用罄後，停利價金在途回流 → 入帳後的下一個約定轉申購日恢復轉申購。（Task 7 測試）

---

## File Structure

| 檔案 | 責任 |
|---|---|
| `scripts/build_universe.py`（改） | `FundMeta` 加 `settle_days`、`domestic`、`tw_eq_bal`、`distributing` |
| `scripts/update_funds.py`（改） | nav JSON 加 `dv`（配息，key＝落點淨值日）；輸出 `public/data/calendar.json` |
| `src/lib/types.ts`（改） | `FundMeta`、`NavSeries` 新欄位 |
| `src/lib/engine/round.ts` | `money()`、`units()` 進位 |
| `src/lib/engine/calendar.ts` | 營業日曆、`scheduleIdx` |
| `src/lib/engine/market.ts` | `FundInfo`、`Market`（價格向前補值、`L_f`、配息） |
| `src/lib/engine/ledger.ts` | 持倉、在途、現金流、交易明細 |
| `src/lib/engine/orders.ts` | 申購、轉換、全數買回、配息、在途入帳 |
| `src/lib/engine/stats.ts` | `xirr`（自 `dca.ts` 搬來）、`maxDrawdown`、合約統計 |
| `src/lib/engine/contracts/{lump,dca,composite,monthly}.ts` | 各合約每日 step |
| `src/lib/engine/specs.ts` | 合約規格型別、URL 編解碼 |
| `src/lib/engine/validate.ts` | 表單門檻驗證 |
| `src/lib/engine/simulate.ts` | 主迴圈、結果組裝 |
| `src/lib/engine/load.ts` | client 端載入 nav/calendar → `Market` |
| `src/lib/engine/__tests__/*.test.ts` | 單元測試；`fixtures.ts` 建小型市場 |
| `src/components/calc/*` | 共用的合約表單欄位（扣款日格子、費率、標的列）、結果圖、交易明細表 |
| `src/components/{DcaCalc,MotherChildCalc}.tsx`（重寫）、`MonthlyCalc.tsx`、`PortfolioCalc.tsx`（新） | 各試算頁 |
| `src/app/calc/{monthly,portfolio}/page.tsx`（新）、`src/app/calc/page.tsx`、`src/app/portfolios/page.tsx`、`src/lib/portfolios.ts`、`src/config/portfolios.json`（改） | 路由與推薦組合 |
| 刪除 `src/lib/dca.ts`、`src/lib/mother-child.ts` | Task 8 結束時已無引用 |

---

## 階段 1：資料與引擎核心

### Task 1: 管線補欄位、配息事件、營業日曆

**Files:**
- Modify: `scripts/build_universe.py`（`funds[fid] = {...}` 區塊）、`scripts/update_funds.py:85-86`（nav 輸出）、`src/lib/types.ts`
- Create: `scripts/check_engine_data.py`

**Interfaces:**
- Produces（JSON）：`FundMeta` 加 `settle_days: number | null`、`domestic: boolean`、`tw_eq_bal: boolean`、`distributing: boolean`；`NavSeries` 加 `dv?: Record<string, number>`；`public/data/calendar.json` = `{ "d": string[] }`（升冪 ISO 日期）。

- [ ] **Step 0:** `git switch -c feat/calc-ledger`
- [ ] **Step 1: 寫檢查腳本 `scripts/check_engine_data.py`**（執行即斷言，失敗非 0 結束）：
  - 每檔 `url_kind=="fund"` 的 `settle_days` 為 1–10 整數；`02`、`05` 為 1；`119`、`120` 為 7；所有 `ETF*` 為 null。
  - `01` 的 `domestic is True`、`tw_eq_bal is True`；`distributing == (ec312 != 2)`。
  - `calendar.json` 的 `d` 升冪、無重複、包含 `public/data/nav/01.json` 的每一個日期、最後一天 = 所有國內新臺幣基金最新淨值日的最大值。
  - 至少一檔 `ec312 != 2` 的基金 nav JSON 有非空 `dv`，且 `dv` 每個 key 都在該檔 `d` 裡。
- [ ] **Step 2:** `python scripts/check_engine_data.py` → 預期 FAIL（KeyError `settle_days`）。
- [ ] **Step 3: 實作**
  - `build_universe.py`：`settle_days` 由 `ec030` 以 `re.match(r"T\+(\d+)", s)` 解析，否則 None；`domestic = ec024 == "台灣"`；`tw_eq_bal = ec020 in ("國內股票型", "國內平衡型")`；`distributing = ec312 != 2`（`ec312 == 2` 是官方「無配息機制」旗標，比 spec 寫的「有無配息紀錄」更準，取代之）。
  - `update_funds.py`：沿用 `merged_series` 的除息落點邏輯，輸出 `dv = {落點淨值日: 每單位配息}`（無配息時省略此 key）。另寫 `calendar.json`：所有 `domestic and ccy=="新臺幣" and url_kind=="fund"` 基金 nav 日期的聯集。
  - `types.ts`：補上述欄位。
- [ ] **Step 4:** `python scripts/build_universe.py && python scripts/update_funds.py --rebuild-only && python scripts/check_engine_data.py` → PASS；`npm run build` 通過。
- [ ] **Step 5:** Commit `feat(data): settle days, domestic flags, dividend events, business calendar`

### Task 2: vitest、進位、日曆與約定日排程

**Files:**
- Modify: `package.json`（devDependency `vitest`；script `"test": "vitest run"`）
- Create: `vitest.config.ts`（`test.include: ["src/**/*.test.ts"]`）、`src/lib/engine/round.ts`、`src/lib/engine/calendar.ts`、`src/lib/engine/__tests__/calendar.test.ts`

**Interfaces:**
- Produces:
  - `money(x: number): number`（四捨五入整數）、`units(x: number): number`（四捨五入 `UNIT_DP` 位）、`export const UNIT_DP = 1`
  - `type Calendar = { d: string[]; onOrAfter(date: string): number /* -1 if none */; onOrBefore(date: string): number }`
  - `makeCalendar(d: string[]): Calendar`
  - `scheduleIdx(cal: Calendar, fromIdx: number, toIdx: number, monthDays: number[]): number[]` — 升冪、去重的日曆索引；每個 (年,月,日) 只在該月有此日時產生，順延到 `onOrAfter`；落在 `[fromIdx, toIdx]` 外的丟棄；多個約定日順延到同一索引只留一個。

- [ ] **Step 1: 測試**（日曆用 2026-01 的真實式樣：週末缺日）
```ts
const cal = makeCalendar(["2026-01-29","2026-01-30","2026-02-02","2026-02-03","2026-02-27","2026-03-02","2026-03-30","2026-03-31"]);
test("29–31 在無該日的月份不執行", () => {
  expect(scheduleIdx(cal, 0, 7, [31]).map(i => cal.d[i])).toEqual(["2026-02-02" /* 1/31 週六順延 */, "2026-03-31"]);
});
test("連續假日順延到同一天只留一筆", () => {
  expect(scheduleIdx(cal, 0, 7, [31, 1]).map(i => cal.d[i])).toEqual(["2026-02-02", "2026-03-02", "2026-03-31"]);
});
test("fromIdx 之前的約定日丟棄；2 月無 30 日", () => {
  expect(scheduleIdx(cal, 2, 7, [30]).map(i => cal.d[i])).toEqual(["2026-03-30"]);
});
test("money / units", () => { expect(money(5024.63)).toBe(5025); expect(units(507.54)).toBe(507.5); });
```
- [ ] **Step 2:** `npm test` → FAIL（module not found）
- [ ] **Step 3:** 實作上列簽名；`onOrAfter/onOrBefore` 二分搜尋。
- [ ] **Step 4:** `npm test` → PASS
- [ ] **Step 5:** Commit `feat(engine): calendar and schedule rules (F1/F5 day rules)`

### Task 3: Market、Ledger、撮合規則

**Files:**
- Create: `src/lib/engine/market.ts`、`ledger.ts`、`orders.ts`、`__tests__/fixtures.ts`、`__tests__/orders.test.ts`

**Interfaces:**
- Consumes: Task 2 全部。
- Produces:
  - `type FundInfo = { id: string; kind: Kind; ccy: string; settleDays: number; domestic: boolean; twEqBal: boolean; distributing: boolean; inception: string }`；`toFundInfo(m: FundMeta): FundInfo | null`（`settle_days == null` 回 null）
  - `type Market = { cal: Calendar; fund(id): FundInfo; P(id, k): number /* 向前補值；k 前無淨值回 NaN */; L(id, k): number /* 國內 P(k)、海外 P(max(k−1,0)) */; div(id, k): number /* 0 if none */; firstIdx(id): number }`
  - `makeMarket(cal: Calendar, funds: Record<string, FundInfo>, navs: Record<string, NavSeries>): Market`
  - `type Position = { units: number; cost: number }`（cost＝申購金額累計，不含手續費）；`avgCost(p): number | null`
  - `type Pending = { contract: string; to: string; amount: number /* 買回價金 R */; feeRate: number; dueIdx: number; tag: TxnTag }`
  - `type TxnTag = "buy" | "debit" | "debit2x" | "switch" | "switch2x" | "switch3x" | "stop" | "provision" | "payout" | "dividend" | "settle"`
  - `type Txn = { date: string; contract: string; tag: TxnTag; fund: string; amount: number; fee: number; units: number; price: number; priceDate: string; note?: string }`
  - `class Ledger { pos(c, f): Position; pending: Pending[]; cashflows: Record<string, { date: string; v: number }[]>; received: Record<string, number>; invested: Record<string, number>; txns: Txn[]; inTransit(c?: string): number }`
  - `buy(L: Ledger, m: Market, c: string, f: string, k: number, amount: number, feeRate: number, tag: TxnTag): void` — 現金流 `-(amount + money(amount×feeRate))`、`invested += 同額`、單位 `units(amount / P(f,k))`、`cost += amount`。
  - `switchOut(L, m, c, from, to, k, targetAmount, feeRate, tag): number` — 回傳實際買回單位。u = `units((targetAmount + targetAmount×feeRate) / L(from,k))`，上限為持有單位；持倉單位、cost 依比例扣減；R = `money(u × P(from, k+1))`；`dueIdx = (from.twEqBal && to.twEqBal) ? k+1 : k + from.settleDays`；推入 Pending。
  - `redeemAll(L, m, c, from, to, k, feeRate, tag): number` — u＝全部持有單位，其餘同 `switchOut`（停利用）。
  - `settleDue(L, m, k): void` — 處理 `dueIdx === k` 的 Pending：申購金額 `a = money(R / (1+feeRate))`、手續費 `money(a×feeRate)`、單位 `units(a / P(to,k))`、`cost += a`；記一筆 `settle` Txn。`dueIdx` 超出日曆者保留在途。
  - `payDividends(L, m, k): void` — 每個合約每檔持倉 `money(units × div(f,k))` > 0 → 現金流 +、`received += `、Txn `dividend`。
  - `fixtures.ts`：`mk({ days: string[], funds: Record<id, { n: number[]; settleDays?: number; domestic?: boolean; twEqBal?: boolean; kind?: Kind; dv?: Record<string, number> }> }): Market`（預設 settleDays 3、domestic true、twEqBal false、kind "bond"）

- [ ] **Step 1: 測試 `orders.test.ts`**
```ts
// F5 第 3 頁範例：原始基金國內型，D 淨值 10.00、D+1 淨值 10.05
const m = mk({ days: ["d0","d1","d2","d3","d4"], funds: {
  O: { n: [10, 10.05, 10.05, 10.05, 10.05], twEqBal: true }, T: { n: [11, 11, 11, 11, 11], twEqBal: true, kind: "stock" } } });
test.each([[5000, 0.015, 507.5, 5100, 5025, 75], [10000, 0.012, 1012, 10171, 10050, 121], [15000, 0.009, 1513.5, 15211, 15075, 136]])(
  "F5 範例 %i", (amt, fee, u, R, a, f) => {
    const L = new Ledger(); L.pos("c","O").units = 100000; L.pos("c","O").cost = 1_000_000;
    expect(switchOut(L, m, "c", "O", "T", 0, amt, fee, "switch")).toBe(u);
    expect(L.pending[0]).toMatchObject({ amount: R, dueIdx: 1 });       // 國內股/平衡互轉 → D+1
    settleDue(L, m, 1);
    const t = L.txns.at(-1)!; expect([t.amount, t.fee]).toEqual([a, f]);
  });
test("非股/平衡互轉 → D + settleDays(from) 才入帳，期間計入在途", () => {
  const m2 = mk({ days: ["d0","d1","d2","d3","d4","d5","d6","d7"], funds: { B: { n: Array(8).fill(10), settleDays: 6 }, S: { n: Array(8).fill(20), kind: "stock" } } });
  const L = new Ledger(); L.pos("c","B").units = 1000; L.pos("c","B").cost = 10000;
  switchOut(L, m2, "c", "B", "S", 0, 3000, 0, "switch");
  expect(L.pending[0].dueIdx).toBe(6); expect(L.inTransit("c")).toBe(3000);
  settleDue(L, m2, 5); expect(L.pos("c","S").units).toBe(0);
  settleDue(L, m2, 6); expect(L.pos("c","S").units).toBe(150); expect(L.inTransit("c")).toBe(0);
});
test("海外基金 L(k) 用前一營業日；k=0 用 P(0)", () => {
  const m3 = mk({ days: ["d0","d1"], funds: { X: { n: [10, 12], domestic: false } } });
  expect(m3.L("X", 0)).toBe(10); expect(m3.L("X", 1)).toBe(10);
});
test("買回單位上限為持有單位", () => { /* 持有 100 單位、要 5000 元 → 回傳 100 */ });
test("配息現金發放、單位不變", () => { /* dv: { d1: 0.5 }, 持有 1000 單位 → received 500、units 仍 1000 */ });
test("buy：現金流含手續費、cost 不含", () => { /* buy 10000 費率 1.5% @10 → cashflow -10150、units 1000、cost 10000 */ });
```
（最後三個測試照註解寫出具體 expect。）
- [ ] **Step 2:** `npm test` → FAIL
- [ ] **Step 3:** 實作上列簽名。`makeMarket` 先把每檔 `n` 依 `cal.d` 向前補值成 `Float64Array`，成立前為 NaN。
- [ ] **Step 4:** `npm test` → PASS
- [ ] **Step 5:** Commit `feat(engine): market, ledger and switch rules (F5 3(2)-(4), T+N settlement)`

### Task 4: 主迴圈、單筆合約、統計

**Files:**
- Create: `src/lib/engine/specs.ts`、`stats.ts`、`contracts/lump.ts`、`simulate.ts`、`__tests__/simulate.test.ts`
- Modify: `src/lib/dca.ts`（`xirr` 改為 `export { xirr } from "./engine/stats"`，Task 6 前維持舊頁可用）

**Interfaces:**
- Produces:
  - `specs.ts`：
```ts
export type LumpSpec = { type: "lump"; id: string; label?: string; start: string; fund: string; amount: number; feePct: number };
export type DcaSpec = { type: "dca"; id: string; label?: string; start: string; fund: string; amount: number; days: number[]; feePct: number;
  double: { r: number } | null; stop: { tp: number; to: string; feePct: number } | null };
export type Target = { fund: string; amount: number; tp: number | null };
export type CompositeSpec = { type: "composite"; id: string; label?: string; start: string; origin: string; initial: number; feePct: number;
  days: number[]; mode: "std" | "enh" | "agg" | "custom"; r?: number; switchFeePct: number; stopFeePct: number; targets: Target[] };
export type MonthlySpec = Omit<CompositeSpec, "type"> & { type: "monthly"; payDay: 1 | 15; firstPay: string /* YYYY-MM */; payAmount: number; multiple: number };
export type ContractSpec = LumpSpec | DcaSpec | CompositeSpec | MonthlySpec;
```
  - `contracts/*`：`type Contract = { id: string; startIdx: number; step(L: Ledger, m: Market, k: number): void; events: Record<string, string> }`；`makeLump(spec, m): Contract`（在 `startIdx = cal.onOrAfter(start)` 執行 `buy`）。
  - `stats.ts`：`xirr(cfs)`（自 `dca.ts` 原樣搬）、`maxDrawdown(v: number[]): number`、`type Stats = { invested: number; value: number; received: number; profit: number; ret: number; irr: number | null; mdd: number; stops: number }`。`profit = value + received − invested`；`ret = profit / invested × 100`；`irr` 的現金流＝投入（負）、配息與領回（正）、期末現值（正）。
  - `simulate(specs: ContractSpec[], end: string, m: Market): SimResult`
```ts
export type SimResult = { x: string[]; total: number[]; inTransit: number[]; invested: number[]; received: number[];
  byContract: Record<string, number[]>; byFund: Record<string, number[]>; txns: Txn[];
  stats: Record<string, Stats> /* key 為合約 id 與 "all" */; events: Record<string, Record<string, string>> };
```
  - 每日順序（k 從所有合約最小 startIdx 到 `cal.onOrBefore(end)`）：`settleDue` → `payDividends` → 各合約 `step` → 快照（各合約值＝Σ持倉×P + 該合約在途）。`x` 從最早合約開始；某合約開始前其值為 0。

- [ ] **Step 1: 測試 `simulate.test.ts`**
  - 兩筆單筆、開始日不同（`start` 分別為 d0、d2）→ `byContract` 在 d2 前第二筆為 0；`stats.all.invested` = 兩筆含手續費合計。
  - 開始日是假日（日期介於兩個日曆日之間）→ 順延到下一個日曆日買進。
  - 結束日當天有在途 → `total` 最後一點 = 持倉市值 + 在途金額，`stats[c].value` 同。（Review Focus 3：建一筆 composite 前先以 `Ledger`+`switchOut` 在倒數第二天手動造在途，或在 Task 7 補整合測試；此處用 lump + 直接操作 ledger 的低階測試即可。）
  - `xirr`：投入 −100 於 2020-01-01、+110 於 2021-01-01 → ≈ 0.1（`toBeCloseTo(0.1, 3)`）。
- [ ] **Step 2:** `npm test` → FAIL
- [ ] **Step 3:** 實作。
- [ ] **Step 4:** `npm test` → PASS；`npm run build` 通過。
- [ ] **Step 5:** Commit `feat(engine): simulate loop, lump contract, stats`

---

## 階段 2：定時定額（F1）

### Task 5: DCA 合約與驗證

**Files:**
- Create: `src/lib/engine/contracts/dca.ts`、`src/lib/engine/validate.ts`、`__tests__/dca.test.ts`、`__tests__/validate.test.ts`

**Interfaces:**
- Produces:
  - `makeDca(spec: DcaSpec, m: Market, endIdx: number): Contract`
  - `validate(spec: ContractSpec, m: Market, end: string): string[]`（空陣列＝通過；訊息為中文、可直接顯示）
- 規則（F1）：
  - 扣款日＝`scheduleIdx(cal, startIdx, endIdx, days)`。
  - 加倍：`double` 有設且 `avgCost` 存在且 `L(fund, k−1) ≤ avgCost × (1 + r/100)` → 金額 ×2、費率 ×0.8、tag `debit2x`；否則 tag `debit`。`k−1 < 0` 時視為不加倍。
  - 停利：每日 step 最後檢查，`stop` 有設、持倉 > 0、該合約無 `to==stop.to` 的 Pending 中停利、`(P(fund,k) − avg)/avg ≥ tp/100` → `redeemAll(fund → stop.to, stop.feePct/100, "stop")`；`events` 不需記；`stats.stops` 由 Txn tag 計數。停利後扣款照常、平均成本自然歸零。
- `validate` 共用檢查（所有類型）：開始日 ≤ 結束日；開始日 ≥ 每檔相關基金 `inception` 且 `m.firstIdx(f) ≤ startIdx`（訊息：`${name} 成立於 ${inception}，開始日不可早於此日`）。
- `validate` DCA：`amount ≥ 3000 且 amount % 1000 === 0`；`days` 非空、皆為 1–31 整數；`double.r ≤ −5` 且整數；`stop.tp ≥ 5` 且整數；`stop.to ≠ fund`；`stop.to` 的 `kind !== "stock"`、`!distributing`、`ccy === "新臺幣"`；基金符合 Global Constraints 的定時定額資格。

- [ ] **Step 1: 測試**
  - `dca.test.ts`：每月 31 日扣款跨 2 月 → 2 月不扣；連續假日只扣一筆（沿用 Task 2 式樣日曆）。
  - 加倍：淨值 10、10、8、8（avg 10），`r = −5`，第 3 次扣款前一營業日淨值 8 ≤ 9.5 → 該筆 tag `debit2x`、金額 2×、手續費 = `money(2×amount × fee×0.8)`。
  - 停利：淨值 10 → 10.6，`tp = 5`，停利轉申購到國內平衡型（twEqBal 雙方 true）→ 隔日入帳 `stop.to` 單位；原基金持倉 0；之後下一次扣款重新累積、平均成本＝新淨值。
  - `validate.test.ts`：金額 2500 → 含「每次扣款金額不得低於新臺幣 3,000 元」；3500 → 含「千元」；`stop.to` 為股票型 → 含「停利轉申購基金不得為股票型」；`distributing` → 含「可分配收益」；開始日早於成立日 → Review Focus 1 訊息；開始日晚於結束日 → 含「開始日不可晚於結束日」。
- [ ] **Step 2:** `npm test` → FAIL
- [ ] **Step 3:** 實作。
- [ ] **Step 4:** `npm test` → PASS
- [ ] **Step 5:** Commit `feat(engine): F1 DCA contract (double debit, stop-profit) and validation`

### Task 6: 定時定額頁改版 ＋ 推薦組合 DCA 摘要（使用者檢查點）

**Files:**
- Create: `src/lib/engine/load.ts`、`src/components/calc/DayGrid.tsx`（1–31 複選格）、`src/components/calc/TxnTable.tsx`、`src/components/calc/ResultChart.tsx`（總值、累計投入、在途資金區塊、可疊對照線）
- Modify: `src/components/DcaCalc.tsx`（重寫）、`src/app/portfolios/page.tsx`（DCA 分支）、`src/lib/dca.ts`（若已無引用則刪除）

**Interfaces:**
- Produces:
  - `load.ts`（client）：`useMarket(fundIds: string[]): { market: Market | null; error: string | null }` — fetch `/data/calendar.json` 與 `/data/nav/<id>.json`（快取於 module 層 Map），funds 來自 props 傳入的 `Record<string, FundMeta>` → `toFundInfo`。
  - server 端：`marketFromDisk(ids: string[]): Market`（放在 `src/lib/data.ts`，用 `loadNav` 與 `calendar.json`）。
  - `TxnTable` props：`{ txns: Txn[]; funds: Record<string, FundMeta>; contracts?: Record<string, string> /* id→名稱，有則顯示合約欄與篩選 */ }`；在途期間以「計價日」欄呈現（`priceDate ≠ date` 時標示 T+N）。
  - `ResultChart` props：`{ r: SimResult; compare?: { label: string; line: number[] }[] }`
- 頁面欄位：基金、每次扣款金額、扣款日（DayGrid）、申購手續費率、加倍扣款（否／r）、停利（否／停利點、停利轉申購基金〔只列合格者〕、轉申購手續費率）、期間。顯示 `validate` 錯誤時不跑模擬。
- 對照：同引擎跑一筆 `lump`（首次扣款日、金額＝DCA 累計扣款總額含手續費前的申購金額合計）。保留「各起始年份」表（每年 1/1 開始各跑一次）。
- 網址參數相容：`fund, amount, days, years` 照舊；新增 `fee, dbl (r), tp, to, tofee`。
- 頁尾規則說明列出：F1 扣款日規則、加倍與停利規則、T+N 在途、價格用實際淨值、配息現金發放、進位方式、「歷史模擬不代表未來績效」。

- [ ] **Step 1:** 實作 `load.ts`、三個共用元件、重寫 `DcaCalc.tsx`。
- [ ] **Step 2:** `/portfolios` DCA 卡改用 `simulate([dcaSpec], last, marketFromDisk([...]))`。
- [ ] **Step 3:** `npm test && npm run lint && npm run build` → 全通過。
- [ ] **Step 4:** `npm run dev`，手動檢查 `/calc/dca?fund=122&amount=10000&days=6,16,26&years=2`：圖有在途區塊（設停利到 T+6 的基金時可見）、明細表有 `debit`/`settle`/`stop`；金額 2500 顯示錯誤訊息。
- [ ] **Step 5:** Commit `feat(calc): DCA page on ledger engine (F1 rules)`
- [ ] **Step 6: 使用者檢查點**：回報本機網址與重點，等使用者回饋後再進下一階段。

---

## 階段 3：複合投資法（F5）

### Task 7: Composite 合約與驗證

**Files:**
- Create: `src/lib/engine/contracts/composite.ts`、`__tests__/composite.test.ts`
- Modify: `src/lib/engine/validate.ts`

**Interfaces:**
- Produces: `makeComposite(spec: CompositeSpec | MonthlySpec, m: Market, endIdx: number): Contract & { originIdle: boolean /* 原始基金用罄 */ }`（Task 9 會在其上組合月月領）。
- 規則（F5）：
  - `startIdx` 以 `spec.feePct` `buy` 原始基金 `initial`。
  - 轉申購日＝`scheduleIdx(cal, startIdx + 1, endIdx, days)`（生效日為次一營業日）。
  - 每個轉申購日，每檔標的決定倍數與費率折數（平均成本為該合約該標的 `avgCost`；無持倉時 ×1）：`std` ×1；`enh` `L(t,k) < avg` → ×2/0.8；`agg` `0.8avg ≤ L < avg` → ×2/0.8、`L < 0.8avg` → ×3/0.6；`custom` `L ≤ avg×(1+r/100)` → ×2/0.8。tag 依倍數 `switch`/`switch2x`/`switch3x`。
  - 需求 `need_t = amount_t × mult × (1 + switchFee×disc)`；可用 `avail = units(O) × L(O,k)`；`Σneed > avail` 時每檔約當金額乘 `avail / Σneed`；`avail ≤ 0` 時當日跳過並設 `events.exhaustedOn ??= date`。
  - 停利：每日 step 最後，每檔標的 `tp != null` 且無該標的進行中停利 Pending，`(P(t,k) − avg)/avg ≥ tp/100` → `redeemAll(t → origin, stopFee, "stop")`。
- `validate` composite：`initial ≥ 240000`；`targets` 1–5 檔、不重複、皆 ≠ origin；每檔 `amount ≥ 3000`；`tp` 為 null（僅內部對照用）或 ≥1 整數；`mode === "custom"` 時 `r ≤ −5` 整數；資格依 Global Constraints。

- [ ] **Step 1: 測試**
  - 各扣款型態倍數：avg 15 時 L＝16/14/11 對應 F5 範例表：std 1/1/1、enh 1/2/2、agg 1/2/3、custom(r=−5，門檻 14.25) 16→1、14→2。
  - 兩檔標的、原始基金只剩一半需求 → 各檔約當金額按比例縮減、原始基金歸零、`events.exhaustedOn` 設定。
  - **Review Focus 5**：原始基金用罄後，某標的停利 → 價金在 `k + settleDays(標的)` 入帳原始基金 → 之後第一個轉申購日恢復轉申購（有 `switch` Txn）。
  - 停利後平均成本重新起算（下一次轉申購後 `avgCost` ＝ 該次申購淨值）。
  - `validate`：`initial` 200,000 → 含「240,000」；6 檔標的 → 含「一至五檔」；標的＝原始 → 含「不得與原始基金重複」；`tp` 0.5 → 含「停利點需至少為 1%」。
- [ ] **Step 2:** `npm test` → FAIL
- [ ] **Step 3:** 實作。
- [ ] **Step 4:** `npm test` → PASS
- [ ] **Step 5:** Commit `feat(engine): F5 composite contract (4 modes, multi-target, stop back to origin)`

### Task 8: 複合投資法頁改版 ＋ 推薦組合（使用者檢查點）

**Files:**
- Create: `src/components/calc/TargetRows.tsx`（1–5 檔標的列：基金、約當金額、停利點）
- Modify: `src/components/MotherChildCalc.tsx`（重寫）、`src/app/portfolios/page.tsx`（母子分支）、`src/lib/portfolios.ts`、`src/config/portfolios.json`
- Delete: `src/lib/mother-child.ts`、`src/lib/dca.ts`（確認 `grep -r "lib/dca\|lib/mother-child" src` 無結果）

**Interfaces:**
- `McPortfolio` 改為 `{ ...; origin: string; initial: number; days: number[]; mode: CompositeSpec["mode"]; r?: number; targets: Target[]; years: number }`；`portfolios.json` 既有三筆轉換（`mother→origin`、`child/per/tp → targets[0]`、`mode: "std"`）。`calcHref` 產生新參數。
- 網址參數：舊的 `mother, child, initial, per, days, tp, years` 仍可解析（`child/per/tp` 視為第一檔標的）；新增 `t=fund:amount:tp|fund:amount:tp`（tp 為 `none` 表示不停利）、`mode`、`r`、`fee`、`sfee`、`tfee`。
- 對照線（同引擎）：「同樣轉入、不停利」（所有 tp=null）、「原始基金單筆持有」（lump origin initial）、「第一檔標的單筆持有」（lump targets[0] initial）。
- 結果另顯示：停利紀錄表（日期、標的、成本、價金、報酬、歷時）、原始基金用罄日、在途資金曲線。

- [ ] **Step 1:** 實作 `TargetRows`、重寫頁面、更新 portfolios 型別/設定/頁面。
- [ ] **Step 2:** 刪除舊引擎檔。
- [ ] **Step 3:** `npm test && npm run lint && npm run build` → 通過。
- [ ] **Step 4:** `npm run dev` 手動檢查：`/portfolios` 三張卡數字與點進去試算頁的數字一致；舊網址 `/calc/mother-child?mother=12&child=03&initial=1000000&per=10000&days=6&tp=15&years=5` 能正常帶入。
- [ ] **Step 5:** Commit `feat(calc): composite page on ledger engine (F5), portfolios migrated`
- [ ] **Step 6: 使用者檢查點**

---

## 階段 4：月月領（F7）

### Task 9: Monthly 合約與驗證

**Files:**
- Create: `src/lib/engine/contracts/monthly.ts`、`__tests__/monthly.test.ts`
- Modify: `src/lib/engine/validate.ts`、`src/lib/engine/simulate.ts`（`type` 分派）

**Interfaces:**
- Produces: `makeMonthly(spec: MonthlySpec, m: Market, endIdx: number): Contract` — 內部包一個 `makeComposite(spec, …)`，每日先跑 composite step，再跑月月領邏輯。`events` 增 `firstPayIdx`、`stoppedOn`。
- 規則（F7）：
  - 首次領回日 `firstPayDate = ${firstPay}-${payDay 補 0}`；領回日＝`scheduleIdx(cal, onOrAfter(firstPayDate), endIdx, [payDay])`。
  - 提撥窗：`cal.d[k] ≥ firstPayDate − 30 日曆天`。窗內每日：若「專戶價值 `units(02)×P(02,k)` < payAmount」且無 `to==="02"` 的 Pending → 提撥 `amt = payAmount × multiple`：
    - 原始基金現值 `≥ amt` → `switchOut(origin → "02", amt, 0, "provision")`。
    - 不足：若有 `to===origin` 的 Pending → 今日不提撥；否則原始基金全數提撥，差額依各標的現值（`units × L`）比例 `switchOut(t → "02", share, 0, "provision")`；全部基金總現值 < amt 時全數提撥。
    - 提撥手續費率為 0（**設計決定**：貨幣市場基金轉申購不收手續費）。
  - 領回日：專戶價值 ≥ payAmount → 減 `units(payAmount / P(02,k))` 單位、`received += payAmount`、現金流 +、Txn `payout`、失敗計數歸零；否則失敗計數 +1，Txn `payout` 金額 0、note「領回失敗」。合約無任何基金單位、無 Pending、且失敗連續 3 次 → `events.stoppedOn = date`，之後 step 不再做任何事。
- `validate` monthly：composite 全部規則；`payDay ∈ {1, 15}`；`firstPayDate ≥ start + 30 天`（訊息含「首次領回日須為授權生效日起滿三十日後」）；`payAmount ≥ 1000 且 % 1000 === 0 且 ≤ initial × 0.02`；`multiple` 2–24 整數；`"02"` 的淨值在開始日已存在。

- [ ] **Step 1: 測試**
  - 首次提撥發生在 `firstPayDate − 30` 天後的第一個營業日、金額 = payAmount × multiple，`"02"` 單位在 `k + settleDays(origin)` 入帳。
  - 提撥進行中（Pending 未入帳）時專戶不足也不重複提撥。
  - 原始基金不足 → 差額依兩檔標的現值 3:1 比例分攤。
  - 領回成功 → `received` 累加、`stats.ret` 計入領回；全部用罄後連續 3 次失敗 → `stoppedOn` 設定。
  - `validate`：payAmount 1500 → 含「千元」；payAmount > 2% → 含「2%」；multiple 1 → 含「2 倍」；首次領回日 29 天後 → 含「三十日」。
- [ ] **Step 2:** `npm test` → FAIL
- [ ] **Step 3:** 實作。
- [ ] **Step 4:** `npm test` → PASS
- [ ] **Step 5:** Commit `feat(engine): F7 monthly payout contract`

### Task 10: 月月領頁（使用者檢查點）

**Files:**
- Create: `src/components/MonthlyCalc.tsx`、`src/app/calc/monthly/page.tsx`
- Modify: `src/app/calc/page.tsx`（`TOOLS` 加 `03 月月領試算`）

- 欄位：複合投資法全部欄位（重用 `TargetRows`、`DayGrid`）＋ 每月領回日（1/15）、首次領回年月（預設開始日 +2 個月）、每月領回金額、提撥倍數。
- 結果：合約現值曲線、專戶（`byFund["02"]`）餘額、累計領回曲線、每月領回紀錄（成功/失敗）、合約停止日、XIRR（含領回現金流）。
- 網址參數：composite 參數 ＋ `pday, first, pay, mult`。
- [ ] **Step 1:** 實作。
- [ ] **Step 2:** `npm test && npm run lint && npm run build` → 通過。
- [ ] **Step 3:** `npm run dev` 手動檢查 `/calc/monthly`：領回紀錄每月一筆、提撥 Txn 計價日 = T+N。
- [ ] **Step 4:** Commit `feat(calc): monthly payout calculator (F7)`
- [ ] **Step 5: 使用者檢查點**

---

## 階段 5：組合試算

### Task 11: 組合試算頁（使用者檢查點）

**Files:**
- Modify: `src/lib/engine/specs.ts`（URL 編解碼）
- Create: `src/lib/engine/__tests__/specs.test.ts`、`src/components/PortfolioCalc.tsx`、`src/components/calc/ContractCard.tsx`、`src/app/calc/portfolio/page.tsx`
- Modify: `src/app/calc/page.tsx`（`TOOLS` 加 `04 組合試算`）

**Interfaces:**
- `encodePortfolio(p: { end?: string; contracts: ContractSpec[] }): string`（JSON → base64url）、`decodePortfolio(s: string): { end?: string; contracts: ContractSpec[] } | null`（壞字串回 null，不丟例外）；網址 `?p=<encoded>`。
- `ContractCard`：依 `type` 渲染單筆／定時定額／複合投資法／月月領欄位（重用前面元件），含各自開始日、刪除鈕、`validate` 錯誤即時顯示。
- 頁面：「新增合約」選單（四種），每種可新增多筆；共用結束日；任一合約驗證失敗時只模擬通過的合約並標示被略過者。
- 結果：合併總值曲線＋各合約疊線（可切換）、在途資金、合併與各合約統計表（投入、現值、已領配息＋月月領領回、損益、報酬率、XIRR、最大回檔、停利次數）、合併交易明細（`TxnTable` 帶 `contracts` 可篩選）。

- [ ] **Step 1: 測試 `specs.test.ts`**：四種合約各一筆 encode→decode 相等；`decodePortfolio("%%%")` 為 null；`decodePortfolio(encode({contracts: [{ type: "unknown" }]}))` 為 null。
- [ ] **Step 2:** `npm test` → FAIL；實作編解碼 → PASS。
- [ ] **Step 3:** 實作頁面與元件。
- [ ] **Step 4:** `npm test && npm run lint && npm run build` → 通過；`npm run dev` 手動建「2020 單筆 + 2022 定時定額 + 2023 複合投資法」三筆，確認各自開始日前曲線為 0、合併統計 = 各合約加總、重新整理網址可還原。
- [ ] **Step 5:** Commit `feat(calc): portfolio builder with per-contract start dates`
- [ ] **Step 6: 使用者檢查點**

### Task 12: 收尾文件

**Files:**
- Modify: `HANDOFF.md`（「試算規則」改寫為新引擎與表單規則摘要、設計決定清單、`npm test`、`check_engine_data.py`）

- [ ] **Step 1:** 更新 HANDOFF。
- [ ] **Step 2:** `npm test && npm run build && python scripts/check_engine_data.py` → 全通過。
- [ ] **Step 3:** Commit `docs: handoff for ledger calc engine`；回報使用者分支 `feat/calc-ledger` 狀態，部署等使用者明說。
