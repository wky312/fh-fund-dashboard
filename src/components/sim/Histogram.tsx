"use client";

import type { HistBin } from "@/lib/sim/aggregate";
import { DOWN, UP } from "@/lib/format";
import { wan } from "./simFormat";

/** 期末資產分布：低於投入本金的格子用跌色（綠）、高於用漲色（紅），跨越本金的格子用中性色 */
export default function Histogram({ bins, invested, marks }: { bins: HistBin[]; invested: number; marks: { v: number; label: string }[] }) {
  if (!bins.length) return null;
  const max = Math.max(...bins.map((b) => b.n), 1);
  const lo = bins[0].lo, hi = bins[bins.length - 1].hi;
  const pos = (v: number) => `${Math.min(100, Math.max(0, ((v - lo) / (hi - lo || 1)) * 100))}%`;
  const total = bins.reduce((s, b) => s + b.n, 0);
  return (
    <div className="flex flex-col gap-1">
      <div className="relative h-[160px] border-b border-t1">
        <div className="absolute inset-0 flex items-end gap-px">
          {bins.map((b, i) => (
            <div key={i} className="flex-1" title={`${wan(b.lo)}～${wan(b.hi)}：${b.n} 個情境（${((b.n / total) * 100).toFixed(1)}%）`}
              style={{ height: `${(b.n / max) * 100}%`, background: b.hi <= invested ? DOWN : b.lo >= invested ? UP : "var(--t3)", opacity: 0.75 }} />
          ))}
        </div>
        {invested >= lo && invested <= hi && (
          <div className="absolute inset-y-0 border-l-2 border-dashed border-t1" style={{ left: pos(invested) }}>
            <span className="absolute -top-0.5 left-1 whitespace-nowrap text-[10.5px] font-bold text-t1">投入本金 {wan(invested)}</span>
          </div>
        )}
      </div>
      <div className="relative h-8 text-[10.5px] text-t3">
        {marks.map((m) => (
          <span key={m.label} className="num absolute -translate-x-1/2 whitespace-nowrap text-center leading-tight" style={{ left: pos(m.v) }}>
            ▲<br />{m.label}
          </span>
        ))}
      </div>
    </div>
  );
}
