"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Group, Row } from "@/lib/types";
import { PERIOD_DAYS, fmt, fmtPct, heat, md, mn, ymd, yi, ytdDays } from "@/lib/format";

type View = "perf" | "year" | "scale";
type Col = {
  key: string; label: string; get: (r: Row) => number | null;
  render?: (r: Row, v: number | null) => React.ReactNode; days?: number | "ytd"; plain?: boolean;
};

const P = (k: "w1" | "m1" | "m3" | "ytd" | "y1" | "y2", label: string): Col => ({
  key: k, label, get: (r) => r.m[k], days: k === "ytd" ? "ytd" : PERIOD_DAYS[k],
});
const YEARS = ["2025", "2024", "2023", "2022", "2021", "2020"];
const COLS: Record<View, Col[]> = {
  perf: [
    { key: "nav", label: "最新淨值", get: (r) => r.m.nav, plain: true },
    { key: "chg", label: "漲跌%", get: (r) => r.m.chg_pct ?? null, days: 1 },
    P("w1", "一週"), P("m1", "一個月"), P("m3", "三個月"), P("ytd", "YTD"), P("y1", "一年"), P("y2", "兩年"),
  ],
  year: [
    ...YEARS.map((y): Col => ({ key: `y${y}`, label: `${y}年`, get: (r) => r.m.years[y] ?? null, days: 252 })),
    { key: "cagr", label: "成立年化", get: (r) => r.m.cagr ?? null, days: 252 },
    { key: "vol", label: "年化波動", get: (r) => r.m.vol ?? null, plain: true },
    { key: "dd", label: "高點至今", get: (r) => r.m.dd_from_high, days: 252 },
  ],
  scale: [
    { key: "nav", label: "最新淨值", get: (r) => r.m.nav, plain: true },
    {
      key: "high", label: "最高淨值", get: (r) => r.m.high_nav, plain: true,
      render: (r, v) => (<><div>{fmt(v)}</div><div className="text-[10.5px] leading-tight text-t3">{ymd(r.m.high_date)}</div></>),
    },
    { key: "dd", label: "高點至今", get: (r) => r.m.dd_from_high, days: 252 },
    { key: "scale", label: "規模(億)", get: (r) => r.scale?.scale_twd ?? null, plain: true, render: (_r, v) => yi(v) },
    { key: "units", label: "單位數(百萬)", get: (r) => r.scale?.units ?? null, plain: true, render: (_r, v) => mn(v) },
    { key: "inv", label: "受益人數", get: (r) => r.scale?.investors ?? null, plain: true, render: (_r, v) => (v == null ? "—" : fmt(v, 0)) },
  ],
};

export default function FundTable({ rows, groups, latestAsof, scaleYm }: {
  rows: Row[]; groups: Group[]; latestAsof: string; scaleYm: string | null;
}) {
  const [view, setView] = useState<View>("perf");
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
        return { g, rs };
      })
      .filter((b) => b.rs.length);
  }, [rows, groups, section, q, sort, cols]);

  const renderCell = (r: Row, c: Col) => {
    const v = c.get(r);
    if (c.render) return c.render(r, v);
    if (c.plain) return c.key === "vol" ? (v == null ? "—" : `${fmt(v, 1)}%`) : fmt(v);
    return v == null ? <span className="text-t3">—</span> : fmtPct(v, 2);
  };
  const days = (c: Col, r: Row) => (c.days === "ytd" ? ytdDays(r.m.asof) : (c.days as number));

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex rounded-md border border-line p-0.5 text-xs">
          {([["perf", "績效"], ["year", "年度報酬"], ["scale", "淨值與規模"]] as const).map(([k, l]) => (
            <button key={k} type="button" onClick={() => { setView(k); setSort(null); }}
              className={`rounded px-3 py-1 ${view === k ? "bg-row text-t1" : "text-t3 hover:text-t2"}`}>{l}</button>
          ))}
        </div>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜尋基金名稱 / 代號"
          className="w-44 rounded-md border border-line bg-inset px-2.5 py-1.5 text-xs text-t1 outline-none focus:border-line2" />
      </div>
      <div className="-mx-4 flex gap-1.5 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
        {["all", ...sections].map((s) => (
          <button key={s} type="button" onClick={() => setSection(s)}
            className={`shrink-0 whitespace-nowrap rounded-md border px-2.5 py-1 text-xs ${section === s ? "border-line2 bg-row text-t1" : "border-line text-t3 hover:text-t2"}`}>
            {s === "all" ? "全部" : s}
          </button>
        ))}
      </div>
      <p className="text-[11px] text-t3">
        色深 = 報酬相對該基金該區間正常波動的顯著程度 · 點欄位可排序 · 日期黃色＝淨值日比最新一天舊（海外基金 T+2）
        {view === "scale" && scaleYm ? ` · 規模/單位數/受益人數為公會 ${scaleYm.slice(0, 4)}/${scaleYm.slice(4)} 月底資料` : ""}
      </p>
      <div className="overflow-x-auto overscroll-x-contain rounded-[10px] border border-line bg-card-bg">
        <table className="w-full min-w-[760px] border-collapse font-mono text-[12px] tabular-nums">
          <thead>
            <tr className="bg-card-bg text-[11px] text-t3">
              <th className="sticky left-0 z-[2] bg-card-bg px-3 py-2.5 text-left font-normal">基金</th>
              <th className="px-1.5 py-2.5 text-right font-normal">淨值日</th>
              {cols.map((c) => (
                <th key={c.key} className="px-0.5 py-2 text-right font-normal">
                  <button type="button" onClick={() => cycle(c.key)}
                    className={`w-full rounded px-1.5 py-0.5 text-right hover:text-t1 ${sort?.key === c.key ? "text-t1" : ""}`}>
                    {c.label}{sort?.key === c.key ? (sort.dir === 1 ? " ↓" : " ↑") : ""}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {blocks.map(({ g, rs }) => (
              <GroupRows key={g.label} g={g} rs={rs} cols={cols} view={view} latestAsof={latestAsof} renderCell={renderCell} days={days} />
            ))}
            {!blocks.length && (
              <tr><td colSpan={cols.length + 2} className="py-10 text-center font-sans text-xs text-t3">沒有符合的基金</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function GroupRows({ g, rs, cols, view, latestAsof, renderCell, days }: {
  g: Group; rs: Row[]; cols: Col[]; view: View; latestAsof: string;
  renderCell: (r: Row, c: Col) => React.ReactNode; days: (c: Col, r: Row) => number;
}) {
  const span = cols.length + 2;
  const peerOf = (k: string) => (g.peer?.avg as Record<string, number | null> | undefined)?.[k] ?? null;
  return (
    <>
      <tr>
        <td colSpan={span} className="sticky left-0 border-t border-line2 bg-inset px-3 py-1.5 font-sans text-[11px] text-t3">
          {g.section}{g.label !== g.section ? ` · ${g.label}` : ""}
        </td>
      </tr>
      {rs.map((r) => (
        <tr key={r.id} className="border-t border-line">
          <td className="sticky left-0 z-[1] max-w-[150px] bg-card-bg py-1.5 pl-3 pr-2 text-left shadow-[6px_0_6px_-6px_rgba(0,0,0,0.6)] sm:max-w-[260px]">
            <Link href={`/funds/${r.id}`} className="block truncate font-sans text-[12.5px] leading-tight text-t1 hover:underline">{r.short}</Link>
            <div className="truncate text-[10.5px] leading-tight text-t3">
              {r.code ?? ""}{r.code ? " · " : ""}{r.rr ?? ""}{r.ccy && r.ccy !== "新臺幣" ? ` · ${r.ccy}` : ""}
            </div>
          </td>
          <td className={`px-1.5 py-1.5 text-right text-[11px] ${r.m.asof < latestAsof ? "text-warn" : "text-t3"}`}>{md(r.m.asof)}</td>
          {cols.map((c) => {
            const v = c.get(r);
            return (
              <td key={c.key} className="px-0.5 py-0.5 text-right">
                <div className="rounded-[4px] px-1.5 py-1.5 text-t1"
                  style={{ background: c.plain || c.days == null ? undefined : heat(v, r.m.vol, days(c, r)) }}>
                  {renderCell(r, c)}
                </div>
              </td>
            );
          })}
        </tr>
      ))}
      {view === "perf" && g.peer && (
        <tr className="border-t border-dashed border-line bg-inset/60 italic">
          <td className="sticky left-0 z-[1] bg-inset py-1.5 pl-3 pr-2 text-left font-sans text-[11.5px] text-t2">
            同類型平均 <span className="text-t3">({g.peer.n} 檔)</span>
          </td>
          <td className="px-1.5 py-1.5 text-right text-[11px] text-t3">{md(g.peer.asof)}</td>
          {cols.map((c) => {
            const v = c.key === "nav" || c.key === "chg" ? null : peerOf(c.key);
            return (
              <td key={c.key} className="px-0.5 py-1.5 text-right">
                <div className="px-1.5 text-t2">{c.key === "nav" || c.key === "chg" ? "" : v == null ? "—" : fmtPct(v)}</div>
              </td>
            );
          })}
        </tr>
      )}
    </>
  );
}
