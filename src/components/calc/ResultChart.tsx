"use client";

import LineChart from "../LineChart";
import type { SimResult } from "@/lib/engine/simulate";

const wan = (v: number) => (Math.abs(v) >= 1e8 ? `${(v / 1e8).toFixed(2)}億` : Math.abs(v) >= 1e4 ? `${Math.round(v / 1e4).toLocaleString("en-US")}萬` : Math.round(v).toLocaleString("en-US"));
const COLORS = ["var(--accent)", "var(--up)", "var(--down)"];

/** 總值（含在途）、累積投入、可疊對照線；有在途資金時另畫「持有／在途」堆疊區塊。 */
export default function ResultChart({ r, compare = [] }: { r: SimResult; compare?: { label: string; line: (number | null)[]; color?: string }[] }) {
  const hasTransit = r.inTransit.some((v) => v > 0);
  return (
    <div className="flex flex-col gap-5">
      <LineChart x={r.x} fmtY={wan} fill capBottom={0} height={260}
        series={[
          { key: "total", name: "總值（含在途）", color: "var(--t1)", y: r.total, width: 1.8 },
          { key: "inv", name: "累積投入", color: "var(--t3)", y: r.invested, dash: "4 3", width: 1.4 },
          ...compare.map((c, i) => ({ key: `cmp${i}`, name: c.label, color: c.color ?? COLORS[i % COLORS.length], y: c.line, width: 1.4 })),
        ]} />
      <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-t2">
        <span className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4 bg-t1" />總值（含在途）</span>
        <span className="flex items-center gap-1.5"><i className="inline-block h-0 w-4 border-t border-dashed border-t3" />累積投入</span>
        {compare.map((c, i) => <span key={i} className="flex items-center gap-1.5"><i className="inline-block h-0.5 w-4" style={{ background: c.color ?? COLORS[i % COLORS.length] }} />{c.label}</span>)}
      </div>
      {hasTransit && (
        <>
          <LineChart x={r.x} fmtY={wan} stacked capBottom={0} height={160}
            series={[
              { key: "hold", name: "持有基金市值", color: "var(--t3)", fillColor: "color-mix(in srgb, var(--t3) 35%, transparent)", y: r.total.map((v, i) => v - r.inTransit[i]) },
              { key: "tr", name: "在途資金", color: "var(--accent)", fillColor: "color-mix(in srgb, var(--accent) 85%, transparent)", y: r.inTransit },
            ]} />
          <div className="flex flex-wrap gap-x-5 gap-y-1 text-[11px] text-t2">
            <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-3.5 bg-t3 opacity-60" />持有基金市值</span>
            <span className="flex items-center gap-1.5"><i className="inline-block h-2.5 w-3.5 bg-accent" />在途資金（贖回後等待轉申購入帳）</span>
          </div>
        </>
      )}
    </div>
  );
}
