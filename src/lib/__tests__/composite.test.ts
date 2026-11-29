import { expect, test } from "vitest";
import raw from "../../config/portfolios.json";
import { parseDays } from "../../components/DayGrid";
import { addYears, parseCompositeParams, portfolioRun, resolveWindow, runComposite, specFromCfg, stopRecords, toQuery } from "../composite";
import { loadAll, marketFromDisk } from "../data";
import { simulate } from "../engine/simulate";
import { validate } from "../engine/validate";
import { calcHref, mcCfg, type McPortfolio, type Portfolio } from "../portfolios";
import { mk } from "../engine/__tests__/fixtures";

test("/portfolios 摘要數字＝以網址參數走試算頁流程得到的數字", () => {
  const { rows, latestAsof } = loadAll();
  const asof = (id: string) => rows.find((r) => r.id === id)!.m.asof;
  const items = (raw.items as Portfolio[]).filter((p): p is McPortfolio => p.type === "mother-child");
  expect(items.length).toBeGreaterThan(0);
  for (const p of items) {
    const cfg = mcCfg(p);
    const ids = [cfg.origin, ...cfg.targets.map((t) => t.fund)];
    const mk2 = marketFromDisk(ids);
    const page = portfolioRun(mk2, cfg, p.years, latestAsof, asof, validate);
    expect(page, p.id).not.toBeNull();

    // 試算頁：解析 calcHref 產生的網址 → 同樣的 spec builder
    const q = new URL(calcHref(p), "http://x").searchParams;
    const parsed = parseCompositeParams((k) => q.get(k), (v) => parseDays(v, 31));
    expect(parsed.cfg).toMatchObject({ origin: cfg.origin, initial: cfg.initial, days: cfg.days, mode: cfg.mode, targets: cfg.targets });
    const lastDate = ids.map(asof).reduce((a, b) => (a < b ? a : b));
    const { startEff, endEff } = resolveWindow(mk2, ids, addYears(latestAsof, -parsed.years!), latestAsof, lastDate);
    const direct = simulate([specFromCfg(parsed.cfg as typeof cfg, startEff)], endEff, mk2);
    expect(page!.res.stats[page!.spec.id]).toEqual(direct.stats.composite);
    expect(page!.res.total).toEqual(direct.total);
  }
});

test("舊網址參數仍可解析（child/per/tp 為第一檔標的）", () => {
  const q = new URLSearchParams("mother=12&child=03&initial=1000000&per=10000&days=6&tp=15&years=5");
  const p = parseCompositeParams((k) => q.get(k), (v) => parseDays(v, 31));
  expect(p.cfg).toMatchObject({ origin: "12", initial: 1000000, days: [6], mode: "std", targets: [{ fund: "03", amount: 10000, tp: 15 }] });
  expect(p.years).toBe(5);
  const n = new URLSearchParams("tp=none&child=03");
  expect(parseCompositeParams((k) => n.get(k), (v) => parseDays(v, 31)).cfg.targets[0].tp).toBeNull();
});

test("新網址 t= 多檔、none、自訂型態可往返", () => {
  const cfg = { origin: "10", initial: 600000, days: [6, 16], mode: "custom" as const, r: -8, feePct: 1, switchFeePct: 0.5, stopFeePct: 0.2,
    targets: [{ fund: "03", amount: 5000, tp: 12 }, { fund: "23", amount: 8000, tp: null }] };
  const q = toQuery(cfg, 3);
  const p = parseCompositeParams((k) => q.get(k), (v) => parseDays(v, 31));
  expect(p.cfg).toEqual(cfg);
  expect(p.years).toBe(3);
});

test("停利紀錄：成本＝本輪轉申購入帳合計、歷時自本輪首次入帳起算", () => {
  const days = Array.from({ length: 20 }, (_, i) => `2025-01-${String(i + 1).padStart(2, "0")}`);
  const n = [10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12];
  const m = mk({ days, funds: { O: { n: Array(20).fill(10), kind: "balanced" }, S: { n, kind: "stock" } } });
  const cfg = { origin: "O", initial: 300000, days: [2, 3], mode: "std" as const, feePct: 0, switchFeePct: 0, stopFeePct: 0, targets: [{ fund: "S", amount: 5000, tp: 10 }] };
  const run = runComposite(m, cfg, "2025-01-01", "2025-01-20");
  const stops = stopRecords(run.res.txns, "O");
  expect(stops.length).toBeGreaterThan(0);
  const s = stops[0];
  const settles = run.res.txns.filter((t) => t.tag === "settle" && t.fund === "S" && t.date <= s.date);
  expect(s.cost).toBeCloseTo(settles.reduce((a, t) => a + t.amount, 0), 6);
  expect(s.gainPct).toBeCloseTo((s.proceeds / s.cost - 1) * 100, 6);
  expect(s.held).toBe(Math.round((Date.parse(s.date) - Date.parse(settles[0].date)) / 86400000));
  expect(run.comps.map((c) => c.key)).toEqual(["noStop", "origin", "first"]);
});

test("月月領網址參數 round trip，預設值", async () => {
  const { defaultFirstPay, defaultPayAmount, monthlyToQuery, parseMonthlyParams } = await import("../monthly");
  const cfg = { origin: "12", initial: 1_000_000, days: [6, 20], mode: "enh" as const, feePct: 0, switchFeePct: 0, stopFeePct: 0,
    targets: [{ fund: "03", amount: 10000, tp: 15 }], payDay: 15 as const, firstPay: "2024-05", payAmount: 8000, multiple: 8 };
  const q = monthlyToQuery(cfg, 5);
  const p = parseMonthlyParams((k) => q.get(k), (v) => parseDays(v, 31));
  expect(p.cfg).toMatchObject({ origin: "12", initial: 1_000_000, days: [6, 20], mode: "enh", targets: cfg.targets });
  expect([p.payDay, p.firstPay, p.payAmount, p.multiple, p.years]).toEqual([15, "2024-05", 8000, 8, 5]);
  const d = parseMonthlyParams(() => null, () => null);
  expect([d.payDay, d.firstPay, d.payAmount, d.multiple]).toEqual([1, null, null, 6]);
  expect(defaultFirstPay("2024-03-10", 1)).toBe("2024-05");
  expect(defaultFirstPay("2024-12-20", 15)).toBe("2025-02");
  expect(defaultFirstPay("2023-01-31", 1)).toBe("2023-04");
  expect([defaultPayAmount(1_000_000), defaultPayAmount(300_000), defaultPayAmount(3_000_000)]).toEqual([10000, 6000, 10000]);
});
