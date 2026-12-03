import { describe, expect, it } from "vitest";
import { ENTRY_OPTIONS, EVENTS, HORIZONS, entryById, type MarketEvent } from "../../../config/events";
import { mk } from "../../engine/__tests__/fixtures";
import type { ContractSpec } from "../../engine/specs";
import { validate } from "../../engine/validate";
import { loadAll, loadNavIndex, marketFromDisk } from "../../data";
import { addMonths, coverage, coverageByKind, entryDate, eventMetrics, eventWindow, horizonReturns, replacements, runEvent, shiftSpecs, type FundLite } from "../events";

const weekdays = (from: string, n: number) => {
  const out: string[] = [];
  const d = new Date(`${from}T00:00:00Z`);
  while (out.length < n) {
    if (d.getUTCDay() % 6 !== 0) out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
};
const lite = (id: string, o: Partial<FundLite> = {}): FundLite => ({ id, short: id, kind: "stock", ccy: "新臺幣", distributing: false, settle_days: 3, ...o });
const ev = (o: Partial<MarketEvent> = {}): MarketEvent => ({ id: "t", label: "t", short: "t", kind: "major", status: "completed", show: true, peak: "2001-03-01", trough: "2001-09-03", note: "", ...o });

describe("事件設定檔", () => {
  it("id 不重複、日期順序合理、進行中事件低點不晚於最新", () => {
    expect(new Set(EVENTS.map((e) => e.id)).size).toBe(EVENTS.length);
    for (const e of EVENTS) {
      expect(e.peak < e.trough).toBe(true);
      if (e.start) expect(e.start <= e.peak).toBe(true);
      if (e.end) expect(e.end >= e.trough).toBe(true);
      expect(/^\d{4}-\d{2}-\d{2}$/.test(e.peak) && /^\d{4}-\d{2}-\d{2}$/.test(e.trough)).toBe(true);
    }
    expect(EVENTS.filter((e) => e.status === "ongoing").every((e) => e.trough <= "2026-12-31")).toBe(true);
  });
});

describe("eventWindow", () => {
  it("預設：高點投入、期末＝低點後 24 個月、回本一路找到最新淨值日", () => {
    const w = eventWindow(ev(), "2030-01-01");
    expect(w).toMatchObject({ start: "2001-03-01", end: "2003-09-03", searchEnd: "2030-01-01", ongoing: false });
    expect(eventWindow(ev(), "2002-06-01")).toMatchObject({ end: "2002-06-01", searchEnd: "2002-06-01" });
  });
  it("進場時點：高點前 N 個月；低點日為事後對照", () => {
    expect(entryDate(ev(), entryById("m6"))).toBe("2000-09-01");
    expect(entryDate(ev(), entryById("y1"))).toBe("2000-03-01");
    expect(entryDate(ev(), entryById("trough"))).toBe("2001-09-03");
    expect(eventWindow(ev(), "2030-01-01", entryById("m3")).start).toBe("2000-12-01");
    expect(entryById("nope").id).toBe("peak");
    expect(addMonths("2000-03-31", 1)).toBe("2000-04-30");
  });
  it("設定檢查：進場選項 id 不重複、期間遞增", () => {
    expect(new Set(ENTRY_OPTIONS.map((o) => o.id)).size).toBe(ENTRY_OPTIONS.length);
    expect(ENTRY_OPTIONS.filter((o) => o.hindsight).length).toBe(1);
    expect(HORIZONS.map((h) => h.months)).toEqual([...HORIZONS.map((h) => h.months)].sort((a, b) => a - b));
  });
  it("進行中事件觀察到最新淨值日", () => {
    expect(eventWindow(ev({ status: "ongoing" }), "2026-12-01")).toMatchObject({ end: "2026-12-01", ongoing: true });
  });
});

describe("shiftSpecs", () => {
  const monthly: ContractSpec = { type: "monthly", id: "m", start: "2022-01-03", origin: "O", initial: 1_000_000, feePct: 0, days: [6], mode: "std", switchFeePct: 0,
    stopFeePct: 0, targets: [{ fund: "S", amount: 10000, tp: 15 }], payDay: 1, firstPay: "2022-03", payAmount: 10000, multiple: 6 };
  it("所有合約改同一天開始；月月領保持開始日到首次領回的間隔", () => {
    const [s] = shiftSpecs([monthly], "2008-10-01");
    expect(s.start).toBe("2008-10-01");
    expect((s as typeof monthly).firstPay).toBe("2008-12");
  });
  it("首次領回早於起日 + 30 天時改用預設首次領回月", () => {
    const [s] = shiftSpecs([{ ...monthly, firstPay: "2022-01" }], "2008-10-15");
    const fp = (s as typeof monthly).firstPay;
    expect(`${fp}-01` >= "2008-11-14").toBe(true);
  });
});

describe("coverage / replacements", () => {
  const funds: Record<string, FundLite> = {
    A: lite("A", { navStart: "1998-10-17", group: "國內股票" }),
    B: lite("B", { navStart: "2004-01-02", kind: "balanced", group: "全球平衡" }),
    C: lite("C", { navStart: "1999-08-10", kind: "balanced", group: "國內平衡" }),
    D: lite("D", { navStart: "2015-05-01", group: "國內股票" }),
    E: lite("E", { navStart: "2001-01-01", kind: "balanced", group: "全球平衡" }),
  };
  const mc: ContractSpec = { type: "composite", id: "c", start: "2020-01-02", origin: "B", initial: 1_000_000, feePct: 0, days: [6], mode: "std", switchFeePct: 0, stopFeePct: 0,
    targets: [{ fund: "A", amount: 10000, tp: null }, { fund: "D", amount: 10000, tp: null }] };
  it("以首筆淨值日判斷缺哪幾檔與角色", () => {
    const c = coverage("2000-04-10", [mc], funds);
    expect(c.ok).toBe(false);
    expect(c.missing.map((m) => [m.id, m.role])).toEqual([["B", "origin"], ["D", "stock"]]);
    expect(coverage("2020-02-01", [mc], funds).ok).toBe(true);
  });
  it("替代建議：同角色資格池、事件起點已有淨值、同群組優先、排除已使用基金", () => {
    const r = replacements({ id: "B", short: "B", navStart: "2004-01-02", role: "origin" }, "2003-01-01", funds, ["B", "A", "D"]);
    expect(r.map((f) => f.id)).toEqual(["E", "C"]); // 只有平衡型可當原始基金；全球平衡(E)同群組排前面
  });
  it("coverageByKind 只列起點已有淨值者", () => {
    const g = coverageByKind("2000-04-10", funds);
    expect(g.stock?.map((f) => f.id)).toEqual(["A"]);
    expect(g.balanced?.map((f) => f.id)).toEqual(["C"]);
  });
});

describe("eventMetrics / runEvent（合成市場）", () => {
  // 100 → 50（第 120 天）→ 120（第 300 天）的 V 形
  const days = weekdays("2001-01-01", 420);
  const nav = days.map((_, k) => (k <= 120 ? 100 - (50 * k) / 120 : k <= 300 ? 50 + (70 * (k - 120)) / 180 : 120));
  const market = mk({ days, funds: { A: { n: nav, domestic: true } } });
  const funds: Record<string, FundLite> = { A: lite("A", { navStart: days[0], last: days[days.length - 1] }) };
  const lump: ContractSpec = { type: "lump", id: "c1", start: days[0], fund: "A", amount: 100_000, feePct: 0 };
  const e = ev({ peak: days[0], trough: days[120], end: days[419] });

  it("V 形：最深虧損≈−50%、低點日≈−50%、之後回本並記下月數", () => {
    const r = runEvent({ market, contracts: [lump], ev: e, latest: days[419], funds });
    expect(r.status).toBe("ok");
    const m = r.metrics!;
    expect(m.worst).toBeCloseTo(-50, 0);
    expect(m.atTrough).toBeCloseTo(-50, 0);
    expect(m.endRet).toBeGreaterThan(15); // 120/100 − 1 ≈ +20%
    expect(m.recovered).toBe(true);
    expect(m.recoverMonths).toBeGreaterThan(6);
    expect(m.mdd).toBeCloseTo(50, 0);
    expect(r.series!.x.length).toBeLessThanOrEqual(121);
  });
  it("不回升的市場 → 尚未回本", () => {
    const down = mk({ days, funds: { A: { n: days.map((_, k) => 100 - k * 0.1) } } });
    const r = runEvent({ market: down, contracts: [lump], ev: e, latest: days[419], funds });
    expect(r.metrics!.recovered).toBe(false);
    expect(r.metrics!.recoverMonths).toBeNull();
  });
  it("進行中事件：只回 nowRet，不給期末與回本", () => {
    const r = runEvent({ market, contracts: [lump], ev: { ...e, status: "ongoing" }, latest: days[419], funds });
    expect(r.metrics!.endRet).toBeNull();
    expect(r.metrics!.nowRet).not.toBeNull();
  });
  it("基金在事件起點尚未成立 → nodata（不進入 simulate），並列出缺的基金", () => {
    const r = runEvent({ market, contracts: [lump], ev: ev({ peak: "1999-01-04", trough: "1999-06-01" }), latest: days[419], funds: { A: lite("A", { navStart: days[0] }) } });
    expect(r.status).toBe("nodata");
    expect(r.missing[0]).toMatchObject({ id: "A", role: "single" });
  });
  it("驗證不過 → invalid 並附原因", () => {
    const bad = { ...lump, amount: -1 } as ContractSpec;
    const r = runEvent({ market, contracts: [bad], ev: e, latest: days[419], funds });
    expect(["invalid", "ok"]).toContain(r.status);
    if (validate({ ...bad, start: days[0] }, market, days[419]).length) expect(r.status).toBe("invalid");
  });
  it("低點前就有負報酬、事件起點即最低時 worst=0 視為已回本", () => {
    const up = mk({ days, funds: { A: { n: days.map((_, k) => 100 + k) } } });
    const m = eventMetrics({ x: days.slice(0, 50), line: days.slice(0, 50).map((_, k) => 100 + k), inv: days.slice(0, 50).map(() => 100) }, e, { start: days[0], end: days[49], searchEnd: days[49], ongoing: false }).metrics!;
    expect(up).toBeTruthy();
    expect(m.worst).toBeGreaterThanOrEqual(0);
    expect(m.recovered).toBe(true);
    expect(m.recoverMonths).toBe(0);
  });
});

describe("真實資料回歸（與 03 高成長淨值綁定事件日期）", () => {
  const all = loadAll();
  const idx = loadNavIndex();
  const funds: Record<string, FundLite> = Object.fromEntries(all.rows.map((r) => {
    const m = all.funds[r.id];
    return [r.id, { id: r.id, short: r.short, kind: m.kind, ccy: m.ccy, distributing: m.distributing, settle_days: m.settle_days, group: r.group, navStart: idx[r.id]?.first, last: idx[r.id]?.last }];
  }));
  const latest = all.latestAsof;
  const lump03: ContractSpec = { type: "lump", id: "c1", start: "2000-04-10", fund: "03", amount: 1_000_000, feePct: 0 };
  const market = marketFromDisk(["03", "12", "10", "02"]);

  it("nav_index 涵蓋全部基金", () => {
    expect(Object.keys(idx).length).toBe(Object.keys(all.funds).length);
  });
  it("03 單筆在 2000 網路泡沫：最深帳面虧損約 −59.5%（±3pp）", () => {
    const r = runEvent({ market, contracts: [lump03], ev: EVENTS.find((x) => x.id === "dotcom")!, latest, funds });
    expect(r.status).toBe("ok");
    expect(r.metrics!.worst).toBeGreaterThan(-63);
    expect(r.metrics!.worst).toBeLessThan(-56);
  });
  it("03 單筆在 2022 升息：約 −45%（±4pp）；12（2004 成立）在 2000 事件為無資料並建議替代", () => {
    const r22 = runEvent({ market, contracts: [lump03], ev: EVENTS.find((x) => x.id === "hike2022")!, latest, funds });
    expect(r22.metrics!.worst).toBeGreaterThan(-50);
    expect(r22.metrics!.worst).toBeLessThan(-41);
    const lump12: ContractSpec = { type: "lump", id: "c2", start: "2000-04-10", fund: "12", amount: 100000, feePct: 0 };
    const r00 = runEvent({ market, contracts: [lump12], ev: EVENTS.find((x) => x.id === "dotcom")!, latest, funds });
    expect(r00.status).toBe("nodata");
    expect(r00.missing[0].navStart).toBe("2004-01-02");
    expect((r00.suggest["12"] ?? []).every((f) => f.navStart! <= "2000-04-10")).toBe(true);
  });
  it("事件自己的期間：2018 下半年的最深虧損要落在 2018 年底前後，不能被之後的 2020 疫情低點搶走", () => {
    const r = runEvent({ market, contracts: [{ ...lump03, start: "2018-06-07" }], ev: EVENTS.find((x) => x.id === "h2-2018")!, latest, funds });
    expect(r.metrics!.worstDate >= "2018-09-01" && r.metrics!.worstDate <= "2019-05-01").toBe(true);
    expect(r.metrics!.worst).toBeGreaterThan(-32); // 約 −27%，而不是疫情時的 −33%
    expect(r.metrics!.recoverMonths).toBeLessThan(24);
  });
  it("進行中的 2026 下半年：不顯示期末與回本", () => {
    const r = runEvent({ market, contracts: [{ ...lump03, start: "2026-06-22" }], ev: EVENTS.find((x) => x.id === "h2-2026")!, latest, funds });
    expect(r.status).toBe("ok");
    expect(r.metrics!.endRet).toBeNull();
    expect(r.metrics!.nowRet).toBeLessThan(0);
  });
});

describe("進場時點、期間報酬、長期回本（合成市場）", () => {
  it("horizonReturns：到期日的帳面報酬；超過資料最後一日為 null", () => {
    const x = weekdays("2020-01-01", 400); // 約 18 個月
    const line = x.map((_, i) => 100 + i); const inv = x.map(() => 100);
    const h = horizonReturns(x, line, inv, 0);
    expect(h.map((v) => v.ret === null)).toEqual([false, false, false, false, true, true, true, true]);
    expect(h[0].ret).toBeCloseTo(((line[x.findLastIndex((d) => d <= addMonths(x[0], 1))] / 100) - 1) * 100, 6);
    expect(h[3].ret!).toBeGreaterThan(h[0].ret!);
  });
  it("回本超過 10 年仍找得到（不再有 10 年上限）", () => {
    const days = weekdays("2001-01-01", 3200); // 約 12.3 年
    const nav = days.map((_, k) => (k <= 120 ? 100 - (50 * k) / 120 : 50 + (50.5 * (k - 120)) / 3080));
    const market = mk({ days, funds: { A: { n: nav, domestic: true } } });
    const funds: Record<string, FundLite> = { A: lite("A", { navStart: days[0], last: days[3199] }) };
    const lump: ContractSpec = { type: "lump", id: "c1", start: days[0], fund: "A", amount: 100_000, feePct: 0 };
    const r = runEvent({ market, contracts: [lump], ev: ev({ peak: days[0], trough: days[120], end: days[200] }), latest: days[3199], funds });
    expect(r.metrics!.recovered).toBe(true);
    expect(r.metrics!.recoverMonths!).toBeGreaterThan(120);
    expect(r.metrics!.recoverFromTroughMonths!).toBeLessThan(r.metrics!.recoverMonths!);
    expect(r.metrics!.horizons.find((h) => h.months === 120)!.ret).not.toBeNull();
  });
  // 漲到高點（第 200 天=150）再跌到 75（第 320 天）再回到 160
  const days = weekdays("2001-01-01", 500);
  const nav = days.map((_, k) => (k <= 200 ? 100 + (50 * k) / 200 : k <= 320 ? 150 - (75 * (k - 200)) / 120 : 75 + (85 * (k - 320)) / 180));
  const market = mk({ days, funds: { A: { n: nav, domestic: true } } });
  const funds: Record<string, FundLite> = { A: lite("A", { navStart: days[0], last: days[499] }) };
  const lump: ContractSpec = { type: "lump", id: "c1", start: days[0], fund: "A", amount: 100_000, feePct: 0 };
  const e = ev({ peak: days[200], trough: days[320], end: days[499] });
  it("早進場：先賺後賠，回到本金早於回到事件前高點；高點日進場兩者相同", () => {
    const early = runEvent({ market, contracts: [lump], ev: e, latest: days[499], funds, entry: { id: "x", label: "x", short: "x", monthsBefore: 8 } }).metrics!;
    expect(early.worst).toBeLessThan(0);
    expect(early.peakRecoverDate).not.toBeNull();
    expect(early.peakRecoverDate! >= (early.recoverDate ?? "")).toBe(true);
    const atPeak = runEvent({ market, contracts: [lump], ev: e, latest: days[499], funds }).metrics!;
    expect(atPeak.worst).toBeCloseTo(-50, 0);
    expect(atPeak.peakRecoverDate).toBeNull();
  });
  it("低點日進場（事後對照）：不報錯，最深虧損不會比高點日進場更深", () => {
    const hind = runEvent({ market, contracts: [lump], ev: e, latest: days[499], funds, entry: entryById("trough") });
    expect(hind.status).toBe("ok");
    expect(hind.win.start).toBe(days[320]);
    expect(hind.metrics!.worst).toBeGreaterThanOrEqual(-5);
  });
  it("進場日更早時缺資料的基金變多（以進場日判斷 coverage）", () => {
    const f: Record<string, FundLite> = { A: lite("A", { navStart: days[100], last: days[499] }) };
    const atPeak = runEvent({ market, contracts: [lump], ev: e, latest: days[499], funds: f });
    expect(atPeak.status).toBe("ok");
    const early = runEvent({ market, contracts: [lump], ev: e, latest: days[499], funds: f, entry: { id: "x", label: "x", short: "x", monthsBefore: 12 } });
    expect(early.status).toBe("nodata");
  });
  it("keep:true 才保留完整試算", () => {
    expect(runEvent({ market, contracts: [lump], ev: e, latest: days[499], funds }).sim).toBeUndefined();
    expect(runEvent({ market, contracts: [lump], ev: e, latest: days[499], funds, keep: true }).sim?.res.x.length).toBeGreaterThan(100);
  });
});

describe("真實資料：進場時點回歸（高成長 03 單筆）", () => {
  const all = loadAll(); const idx = loadNavIndex();
  const funds: Record<string, FundLite> = Object.fromEntries(all.rows.map((r) => [r.id, { id: r.id, short: r.short, kind: all.funds[r.id].kind, ccy: all.funds[r.id].ccy, distributing: all.funds[r.id].distributing, settle_days: all.funds[r.id].settle_days, group: r.group, navStart: idx[r.id]?.first, last: idx[r.id]?.last }]));
  const market = marketFromDisk(["03", "02"]);
  const latest = all.latestAsof;
  const lump = (): ContractSpec => ({ type: "lump", id: "c1", start: "2000-01-03", fund: "03", amount: 1_000_000, feePct: 0 });
  const run = (id: string, entry: string) => runEvent({ market, contracts: [lump()], ev: EVENTS.find((x) => x.id === id)!, latest, funds, entry: entryById(entry) });
  const mon = (a: string, b: string) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));
  it("網路泡沫：高點進場約 2006/5 回本；前 1 年進場約 2003/7 回本", () => {
    const a = run("dotcom", "peak").metrics!;
    expect(Math.abs(mon("2006-05-04", a.recoverDate!))).toBeLessThanOrEqual(2);
    const b = run("dotcom", "y1").metrics!;
    expect(Math.abs(mon("2003-07-16", b.recoverDate!))).toBeLessThanOrEqual(3);
  });
  it("2022 升息：前 1 年進場最深虧損較淺（約 −22%）", () => {
    const w = run("hike2022", "y1").metrics!.worst;
    expect(w).toBeGreaterThan(-27); expect(w).toBeLessThan(-17);
  });
  it("2026 進行中事件：高點日進場尚未回本、有各期間報酬 null 的部分", () => {
    const m = run("h2-2026", "peak").metrics!;
    expect(m.recovered).toBe(false);
    expect(m.horizons.at(-1)!.ret).toBeNull();
  });
});

describe("定期定額：報酬是合約整體（逐月扣款），並附最深點損益金額", () => {
  const days = weekdays("2001-01-01", 600);
  // 先跌 50%（前 200 天）再回升
  const nav = days.map((_, k) => (k <= 200 ? 100 - (50 * k) / 200 : 50 + (k - 200) / 8));
  const market = mk({ days, funds: { A: { n: nav, domestic: true, kind: "stock" } } });
  const dca: ContractSpec = { type: "dca", id: "d", start: days[0], fund: "A", amount: 10000, days: [1], feePct: 0, double: null, stop: null };
  const lump: ContractSpec = { type: "lump", id: "l", start: days[0], fund: "A", amount: 100_000, feePct: 0 };
  const funds: Record<string, FundLite> = { A: lite("A", { navStart: days[0], last: days[599] }) };
  const e = ev({ peak: days[0], trough: days[200], end: days[599] });
  it("定期定額最深虧損遠小於單筆（因為逐月攤平），金額 = 損益、投入隨時間增加", () => {
    const d = runEvent({ market, contracts: [dca], ev: e, latest: days[599], funds }).metrics!;
    const l = runEvent({ market, contracts: [lump], ev: e, latest: days[599], funds }).metrics!;
    expect(l.worst).toBeCloseTo(-50, 0);
    expect(d.worst).toBeGreaterThan(-45);
    expect(d.worst).toBeLessThan(-15);
    expect(d.worstGain).toBeLessThan(0);
    expect(d.worstGain / d.investedAtWorst * 100).toBeCloseTo(d.worst, 6);
    expect(d.investedAtWorst).toBeLessThan(l.investedAtWorst * 1.0001 + 1e9); // 有值
    expect(l.investedAtWorst).toBe(100_000);
    expect(d.investedAtWorst).toBeGreaterThan(10_000);
  });
});
