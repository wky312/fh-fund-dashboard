"use client";

import Link from "next/link";
import { useCallback, useMemo, useRef, useState } from "react";
import type { NavSeries } from "@/lib/types";
import { chgColor, fmtPct, ymd } from "@/lib/format";

type P = "m1" | "m3" | "ytd" | "y1";
type PK = P | "custom";
export type RankRow = { id: string; short: string; kind: string; rr: string | null; m1: number | null; m3: number | null; ytd: number | null; y1: number | null };

const PERIODS: { k: PK; label: string; side?: P }[] = [
  { k: "m1", label: "近一個月", side: "m3" },
  { k: "m3", label: "近三個月", side: "ytd" },
  { k: "ytd", label: "今年以來", side: "y1" },
  { k: "y1", label: "近一年", side: "ytd" },
  { k: "custom", label: "自訂區間" },
];
const LABEL: Record<P, string> = { m1: "一個月", m3: "三個月", ytd: "YTD", y1: "一年" };

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);
const r2 = (x: number) => Math.round(x * 100) / 100;
const onOrBefore = (d: string[], t: string) => { let lo = 0, hi = d.length - 1, ans = -1; while (lo <= hi) { const m = (lo + hi) >> 1; if (d[m] <= t) { ans = m; lo = m + 1; } else hi = m - 1; } return ans; };

/** 首頁報酬排行：可切換區間（含自訂起訖日），看近期強勢基金 */
export default function RankingBoard({ rows, total, latestAsof }: { rows: RankRow[]; total: number; latestAsof: string }) {
  const [p, setP] = useState<PK>("ytd");
  const [start, setStart] = useState(`${latestAsof.slice(0, 4)}-01-01`);
  const [end, setEnd] = useState(latestAsof);
  const [navs, setNavs] = useState<Record<string, NavSeries>>({});
  const [loading, setLoading] = useState(false);
  const started = useRef(false);

  // 自訂區間才需要逐檔淨值：第一次選到時一次抓齊
  const loadAll = useCallback(async () => {
    if (started.current) return;
    started.current = true;
    setLoading(true);
    const got = await Promise.all(rows.map((r) =>
      fetch(`/data/nav/${r.id}.json`).then((x) => x.json() as Promise<NavSeries>).then((n) => [r.id, n] as const).catch(() => null)));
    setNavs(Object.fromEntries(got.filter((x): x is readonly [string, NavSeries] => !!x)));
    setLoading(false);
  }, [rows]);
  const pick = (k: PK) => { setP(k); if (k === "custom") loadAll(); };

  const datesOk = isDate(start) && isDate(end) && start < end;
  // 還原指數、兩端先進位（同區間報酬頁口徑）
  const customRet = useCallback((id: string) => {
    const n = navs[id];
    if (!n || !datesOk) return null;
    const a = onOrBefore(n.d, start), b = onOrBefore(n.d, end);
    if (a < 0 || b <= a) return null;
    return ((r2(n.i[b]) - r2(n.i[a])) / r2(n.i[a])) * 100;
  }, [navs, start, end, datesOk]);

  const val = useCallback((r: RankRow) => (p === "custom" ? customRet(r.id) : r[p]), [p, customRet]);
  const top = useMemo(
    () => rows.map((r) => ({ r, v: val(r) })).filter((x) => x.v != null).sort((a, b) => (b.v as number) - (a.v as number)).slice(0, 8),
    [rows, val],
  );
  const cur = PERIODS.find((x) => x.k === p)!;

  return (
    <div className="flex min-w-0 flex-col gap-3 border-t-2 border-t1 pt-3.5">
      <h2 className="serif text-[22px] font-black">報酬排行</h2>
      <div className="chip-row scroll">
        {PERIODS.map((x) => (
          <button key={x.k} type="button" aria-pressed={p === x.k} onClick={() => pick(x.k)} className="chip">{x.label}</button>
        ))}
      </div>
      {p === "custom" && (
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-t2">
            <input type="date" aria-label="起日" value={start} max={end} onChange={(e) => setStart(e.target.value)} className="inp inp-line !w-auto !px-2 !text-[13px]" />
            <span>→</span>
            <input type="date" aria-label="迄日" value={end} min={start} max={latestAsof} onChange={(e) => setEnd(e.target.value)} className="inp inp-line !w-auto !px-2 !text-[13px]" />
          </div>
          {loading && <span className="text-[11px] text-t3">載入淨值中…</span>}
          {!loading && !datesOk && <span className="text-[11px] text-accent">請填完整日期，且起日需早於迄日</span>}
        </div>
      )}
      <ol className="flex flex-col">
        {top.map(({ r, v }, k) => (
          <li key={r.id}>
            <Link href={`/funds/${r.id}`} className="row-hover flex min-h-[48px] items-center gap-3.5 border-b border-line py-2">
              <span className="serif w-6 shrink-0 text-xl font-bold text-t3">{k + 1}</span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{r.short}</span>
                <span className="block text-[11px] text-t3">{r.kind} · {r.rr}</span>
              </span>
              {cur.side && <span className="num hidden text-xs text-t3 sm:inline">{LABEL[cur.side]} {fmtPct(r[cur.side])}</span>}
              <span className="num w-[76px] shrink-0 text-right text-[15px]" style={{ color: chgColor(v) }}>{fmtPct(v)}</span>
            </Link>
          </li>
        ))}
        {p === "custom" && !loading && datesOk && !top.length && <li className="py-8 text-center text-xs text-t3">此區間沒有可計算的基金</li>}
      </ol>
      <p className="text-[11px] text-t3">
        還原（含息）報酬；{p === "custom" ? `${ymd(start)} → ${ymd(end)}，起迄日若非交易日，取前一個淨值日。` : "各基金以自己的最新淨值日計算。"}
      </p>
      <Link href="/funds" className="text-sm text-accent">全部 {total} 檔 →</Link>
    </div>
  );
}
