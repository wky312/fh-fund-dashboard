import type { HoldRow } from "@/lib/types";

/** 單向長條（占淨資產 %）。中性色，不套用漲跌紅綠。Server / client 皆可用。 */
export default function HoldBars({ items, labelW = 120 }: { items: HoldRow[]; labelW?: number }) {
  const mx = Math.max(...items.map((i) => i.r), 1);
  return (
    <div className="flex flex-col">
      {items.map((i, k) => (
        <div key={`${i.n}-${k}`} className="flex min-h-[38px] items-center gap-3 border-b border-line py-1.5">
          <div className="shrink-0" style={{ width: labelW }}>
            <div className="truncate text-[13px] leading-tight text-t1" title={i.n}>{i.n}</div>
            {i.s && <div className="truncate text-[10.5px] leading-tight text-t3" title={i.s}>{i.s}</div>}
          </div>
          <div className="relative h-2 min-w-0 flex-1 bg-wash">
            <div className="absolute left-0 top-0 h-full bg-t2" style={{ width: `${(i.r / mx) * 100}%` }} />
          </div>
          <div className="num w-[58px] shrink-0 text-right text-[12.5px] text-t1">{i.r.toFixed(2)}%</div>
        </div>
      ))}
    </div>
  );
}
