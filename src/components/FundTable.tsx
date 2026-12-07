"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { GROUP_BENCHMARKS } from "@/config/benchmarks";
import type { BenchItem } from "@/lib/data";
import type { Group, Row } from "@/lib/types";
import { PERIOD_DAYS, fmt, fmtPct, heat, md, mn, ymd, yi, ytdDays } from "@/lib/format";

type View = "perf" | "year" | "scale";
type Col = {
  key: string; label: string; get: (r: Row) => number | null;
  render?: (r: Row, v: number | null) => React.ReactNode; days?: number | "ytd"; plain?: boolean;
};
type MP = "ytd" | "w1" | "m3" | "y1" | "y2";

const P = (k: "w1" | "m1" | "m3" | "ytd" | "y1" | "y2", label: string): Col => ({
  key: k, label, get: (r) => r.m[k], days: k === "ytd" ? "ytd" : PERIOD_DAYS[k],
});
const YEARS = ["2025", "2024", "2023", "2022", "2021", "2020"];
// 高點至今（還原指數）與「高點是哪一天」（最高原始淨值的日期）；點「高點日」欄可依日期排序
const DD: Col = { key: "dd", label: "高點至今", get: (r) => r.m.dd_from_high, days: 252 };
const HDATE: Col = {
  key: "hdate", label: "高點日", plain: true,
  get: (r) => (r.m.high_date ? Date.parse(r.m.high_date) : null),
  render: (r) => <span className="text-t2">{ymd(r.m.high_date)}</span>,
};
const COLS: Record<View, Col[]> = {
  perf: [
    { key: "nav", label: "最新淨值", get: (r) => r.m.nav, plain: true },
    { key: "chg", label: "漲跌%", get: (r) => r.m.chg_pct ?? null, days: 1 },
    P("w1", "一週"), P("m1", "一個月"), P("m3", "三個月"), P("ytd", "YTD"), P("y1", "一年"), P("y2", "兩年"),
    DD, HDATE,
  ],
  year: [
    ...YEARS.map((y): Col => ({ key: `y${y}`, label: `${y}年`, get: (r) => r.m.years[y] ?? null, days: 252 })),
    { key: "cagr", label: "成立年化", get: (r) => r.m.cagr ?? null, days: 252 },
    { key: "vol", label: "年化波動(5年)", get: (r) => r.m.vol5 ?? null, plain: true },
    DD, HDATE,
  ],
  scale: [
    { key: "nav", label: "最新淨值", get: (r) => r.m.nav, plain: true },
    { key: "high", label: "最高淨值", get: (r) => r.m.high_nav, plain: true },
    DD, HDATE,
    { key: "scale", label: "規模(億)", get: (r) => r.scale?.scale_twd ?? null, plain: true, render: (_r, v) => yi(v) },
    { key: "units", label: "單位數(百萬)", get: (r) => r.scale?.units ?? null, plain: true, render: (_r, v) => mn(v) },
    { key: "inv", label: "受益人數", get: (r) => r.scale?.investors ?? null, plain: true, render: (_r, v) => (v == null ? "—" : fmt(v, 0)) },
  ],
};
const MOBILE_PERIODS: { k: MP; label: string; days: number | "ytd" }[] = [
  { k: "ytd", label: "YTD", days: "ytd" }, { k: "w1", label: "一週", days: 5 }, { k: "m3", label: "三個月", days: 63 },
  { k: "y1", label: "一年", days: 252 }, { k: "y2", label: "兩年", days: 504 },
];

/** 基準指數轉成表格列（沿用基金列的欄位取值與熱力色） */
const benchRow = (b: BenchItem, g: Group, gi: number): Row => ({
  id: `bench-${b.id}`, name: b.name, short: b.name, code: null, rr: null, ccy: null, kind: "stock", isEtf: false,
  section: g.section, group: g.label, groupIdx: gi, m: b.m, scale: null,
});

export default function FundTable({ rows, groups, latestAsof, scaleYm, benchmarks }: {
  rows: Row[]; groups: Group[]; latestAsof: string; scaleYm: string | null; benchmarks: Record<string, BenchItem>;
}) {
  const [view, setView] = useState<View>("perf");
  const [mobilePeriod, setMobilePeriod] = useState<MP>("ytd");
  const [section, setSection] = useState("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<{ key: string; dir: 1 | -1 } | null>(null);
  const cols = COLS[view];
  const sections = useMemo(() => [...new Set(groups.map((g) => g.section))], [groups]);
  const cycle = (key: string) =>
    setSort((s) => (!s || s.key !== key ? { key, dir: 1 } : s.dir === 1 ? { key, dir: -1 } : null));

  const blocks = useMemo(() => {
    const col = sort ? cols.find((c) => c.key === sort.key) : null;
    const ql = q.toLowerCase();
    return groups
      .map((g, gi) => {
        let rs = rows.filter(
          (r) => r.groupIdx === gi && (section === "all" || r.section === section) &&
            (!q || r.name.includes(q) || r.short.includes(q) || (r.code ?? "").toLowerCase().includes(ql)),
        );
        if (col && sort) {
          rs = [...rs].sort((a, b) => {
            const va = col.get(a), vb = col.get(b);
            if (va == null) return 1;
            if (vb == null) return -1;
            return (vb - va) * sort.dir;
          });
        }
        // 該群組對應的基準指數列（固定放在群組最後，不參與排序）
        const bs = (GROUP_BENCHMARKS[g.label] ?? []).map((id) => benchmarks[id]).filter(Boolean).map((b) => benchRow(b, g, gi));
        return { g, rs, bs };
      })
      .filter((b) => b.rs.length);
  }, [rows, groups, section, q, sort, cols, benchmarks]);

  const renderCell = (r: Row, c: Col) => {
    const v = c.get(r);
    if (c.render) return c.render(r, v);
    if (c.plain) return c.key === "vol" ? (v == null ? "—" : `${fmt(v, 1)}%`) : fmt(v);
    return v == null ? <span className="text-t3">—</span> : fmtPct(v, 2);
  };
  const days = (c: Col, r: Row) => (c.days === "ytd" ? ytdDays(r.m.asof) : (c.days as number));
  const mp = MOBILE_PERIODS.find((p) => p.k === mobilePeriod)!;
  const rrOf = (r: Row) => `${r.rr ?? ""}${r.ccy && r.ccy !== "新臺幣" ? ` · ${r.ccy}` : ""}${r.isEtf ? " · ETF" : ""}`;

  return (
    <div className="flex flex-col gap-4">
      {/* 控制列 */}
      <div className="flex flex-wrap items-center gap-3 border-t border-t1 pt-3.5">
        <div className="hidden flex-wrap gap-1.5 md:flex">
          {([["perf", "績效"], ["year", "年度報酬"], ["scale", "淨值與規模"]] as const).map(([k, l]) => (
            <button key={k} type="button" aria-pressed={view === k} onClick={() => { setView(k); setSort(null); }} className="chip">{l}</button>
          ))}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜尋基金名稱 / 代號" aria-label="搜尋基金"
          className="inp inp-line w-full md:w-60" />
      </div>
      <div className="chip-row scroll">
        {["all", ...sections].map((s) => (
          <button key={s} type="button" aria-pressed={section === s} onClick={() => setSection(s)} className="chip">{s === "all" ? "全部" : s}</button>
        ))}
      </div>

      {/* ── 手機：清單 ── */}
      <div className="flex flex-col gap-4 md:hidden">
        <div className="flex flex-col gap-2">
          <span className="text-xs text-t3">顯示</span>
          <div className="chip-row scroll">
            {MOBILE_PERIODS.map((p) => (
              <button key={p.k} type="button" aria-pressed={mobilePeriod === p.k} onClick={() => setMobilePeriod(p.k)} className="chip">{p.label}</button>
            ))}
          </div>
        </div>
        {blocks.map(({ g, rs, bs }) => (
          <section key={g.label}>
            <div className="sticky top-0 z-10 flex items-baseline justify-between border-b border-t1 bg-background pb-1.5 pt-2">
              <h3 className="serif text-base font-bold">{g.label}</h3>
              <span className="text-[11px] text-t3">{mp.label} 報酬率</span>
            </div>
            {[...rs, ...bs].map((r) => {
              const bench = r.id.startsWith("bench-");
              const v = r.m[mobilePeriod];
              const body = (
                <>
                  <span className="min-w-0">
                    <span className="block truncate text-[14.5px] leading-tight">
                      {bench && <span className="mr-1.5 text-[10px] font-bold tracking-wider text-accent">基準</span>}{r.short}
                    </span>
                    <span className={`num block text-[11px] leading-tight ${r.m.asof < latestAsof ? "text-accent" : "text-t3"}`}>
                      <span className="text-t3">{bench ? "指數" : rrOf(r)} · {bench ? "收盤" : "淨值"} {fmt(r.m.nav)} ·</span> {md(r.m.asof)}
                    </span>
                  </span>
                  <span className="num min-w-[4.8em] shrink-0 px-2 py-2 text-right text-[13px]"
                    style={{ background: heat(v, r.m.vol, mp.days === "ytd" ? ytdDays(r.m.asof) : mp.days), color: v == null ? "var(--t3)" : "var(--t1)" }}>
                    {fmtPct(v, 1)}
                  </span>
                </>
              );
              const cls = "flex min-h-[44px] items-center justify-between gap-3 border-b border-line py-2";
              return bench
                ? <div key={r.id} className={`${cls} bg-wash px-2`}>{body}</div>
                : <Link key={r.id} href={`/funds/${r.id}`} className={cls}>{body}</Link>;
            })}
          </section>
        ))}
        {!blocks.length && <div className="py-10 text-center text-xs text-t3">沒有符合的基金</div>}
      </div>

      {/* ── 桌機：表格 ── */}
      <div className="hidden flex-col gap-3 md:flex">
        <p className="text-xs leading-relaxed text-t3">
          色深 = 報酬相對該基金該區間正常波動的顯著程度 · 點欄位可排序 · 琥珀色日期＝淨值日比最新一天舊（海外基金 T+2）· 底色列為「基準指數」（價格指數，不含股息）
          {view === "year" ? " · 年化波動＝近五年（成立未滿五年者取成立以來，未滿一年不計）還原淨值每日報酬的標準差 × √252；數字越大代表淨值上下起伏越劇烈" : ""}
          {view === "scale" && scaleYm ? ` · 規模/單位數/受益人數為公會 ${scaleYm.slice(0, 4)}/${scaleYm.slice(4)} 月底資料` : ""}
        </p>
        <div className="max-h-[calc(100dvh-1rem)] overflow-auto overscroll-x-contain border-t-2 border-t1">
          <table className="num w-full min-w-[860px] border-collapse text-[12.5px]">
            <thead>
              <tr className="text-[11px] text-t3">
                <th className="sticky left-0 top-0 z-[4] bg-background px-0 py-2.5 text-left font-normal shadow-[inset_0_-1px_0_var(--t1)]">基金</th>
                <th className="sticky top-0 z-[3] bg-background px-1.5 py-2.5 text-right font-normal shadow-[inset_0_-1px_0_var(--t1)]">淨值日</th>
                {cols.map((c) => (
                  <th key={c.key} className="sticky top-0 z-[3] bg-background px-0.5 py-2 text-right font-normal shadow-[inset_0_-1px_0_var(--t1)]">
                    <button type="button" onClick={() => cycle(c.key)}
                      className={`w-full px-1.5 py-0.5 text-right hover:text-t1 ${sort?.key === c.key ? "font-medium text-t1" : ""}`}>
                      {c.label}{sort?.key === c.key ? (sort.dir === 1 ? " ↓" : " ↑") : ""}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {blocks.map(({ g, rs, bs }) => (
                <GroupRows key={g.label} g={g} rs={rs} bs={bs} cols={cols} latestAsof={latestAsof} renderCell={renderCell} days={days} rrOf={rrOf} />
              ))}
              {!blocks.length && (
                <tr><td colSpan={cols.length + 2} className="py-10 text-center font-sans text-xs text-t3">沒有符合的基金</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function GroupRows({ g, rs, bs, cols, latestAsof, renderCell, days, rrOf }: {
  g: Group; rs: Row[]; bs: Row[]; cols: Col[]; latestAsof: string;
  renderCell: (r: Row, c: Col) => React.ReactNode; days: (c: Col, r: Row) => number; rrOf: (r: Row) => string;
}) {
  const span = cols.length + 2;
  const cells = (r: Row) => cols.map((c) => {
    const v = c.get(r);
    return (
      <td key={c.key} className="px-0.5 py-0.5 text-right">
        <div className="px-1 py-1.5 text-t1" style={{ background: c.plain || c.days == null ? undefined : heat(v, r.m.vol, days(c, r)) }}>
          {renderCell(r, c)}
        </div>
      </td>
    );
  });
  return (
    <>
      <tr>
        <td colSpan={span} className="sticky left-0 border-b border-t1 pb-1.5 pt-6 text-left font-sans">
          <span className="serif text-[15px] font-bold">{g.section}{g.label !== g.section ? ` · ${g.label}` : ""}</span>
          <span className="ml-2 text-[11px] text-t3">{rs.length} 檔</span>
        </td>
      </tr>
      {rs.map((r) => (
        <tr key={r.id} className="row-hover border-b border-line">
          <td className="sticky left-0 z-[1] max-w-[150px] bg-background py-1.5 pr-2 text-left md:max-w-[170px] lg:max-w-[210px]">
            <Link href={`/funds/${r.id}`} className="block truncate font-sans text-[13.5px] font-medium leading-tight hover:underline">{r.short}</Link>
            <div className="truncate text-[10.5px] leading-tight text-t3">{rrOf(r)}</div>
          </td>
          <td className={`px-1.5 py-1.5 text-right text-[11px] ${r.m.asof < latestAsof ? "text-accent" : "text-t3"}`}>{md(r.m.asof)}</td>
          {cells(r)}
        </tr>
      ))}
      {bs.map((r) => (
        <tr key={r.id} className="border-b border-line bg-wash">
          <td className="sticky left-0 z-[1] max-w-[150px] bg-wash py-1.5 pl-1 pr-2 text-left md:max-w-[170px] lg:max-w-[210px]">
            <div className="truncate font-sans text-[13px] leading-tight text-t1">
              <span className="mr-1.5 text-[10px] font-bold tracking-wider text-accent">基準</span>{r.short}
            </div>
            <div className="truncate text-[10.5px] leading-tight text-t3">指數</div>
          </td>
          <td className={`px-1.5 py-1.5 text-right text-[11px] ${r.m.asof < latestAsof ? "text-accent" : "text-t3"}`}>{md(r.m.asof)}</td>
          {cells(r)}
        </tr>
      ))}
    </>
  );
}
