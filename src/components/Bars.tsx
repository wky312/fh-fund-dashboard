import { DOWN, UP, fmtPct } from "@/lib/format";

export type BarItem = { id?: string; label: string; v: number | null; peer?: number | null; sub?: string; checked?: boolean; color?: string };

/** 橫向長條（漲紅跌綠，0 為中軸），同類型平均以琥珀金刻度標示。沒有 hooks，server / client 皆可用。 */
export default function Bars({ items, dp = 2, labelW = 64, onToggle }: { items: BarItem[]; dp?: number; labelW?: number; onToggle?: (id: string) => void }) {
  const nums = items.flatMap((i) => [i.v, i.peer ?? null]).filter((x): x is number => x != null);
  const mn = Math.min(0, ...nums), mx = Math.max(0, ...nums), range = mx - mn || 1;
  const zero = (-mn / range) * 100;
  return (
    <div className="flex flex-col">
      {items.map((i) => {
        const v = i.v;
        const left = v == null ? zero : v >= 0 ? zero : zero - (Math.abs(v) / range) * 100;
        const width = v == null ? 0 : (Math.abs(v) / range) * 100;
        const peerPos = i.peer != null ? ((i.peer - mn) / range) * 100 : null;
        return (
          <div key={i.id ?? i.label} className="flex min-h-[40px] items-center gap-3 border-b border-line py-1.5">
            {onToggle && i.id ? (
              <button type="button" onClick={() => onToggle(i.id!)} title="加入/移除比較" aria-pressed={!!i.checked}
                className="flex shrink-0 items-center gap-2 text-left" style={{ width: labelW }}>
                <i className="inline-block h-[13px] w-[13px] shrink-0 border border-t1" style={{ background: i.checked ? i.color : "transparent", borderColor: i.checked ? i.color : undefined }} />
                <span className="min-w-0">
                  <span className="block truncate text-[13px] font-medium leading-tight text-t1">{i.label}</span>
                  {i.sub && <span className="block truncate text-[10.5px] leading-tight text-t3">{i.sub}</span>}
                </span>
              </button>
            ) : (
              <div className="shrink-0" style={{ width: labelW }}>
                <div className="truncate text-[13px] leading-tight text-t1">{i.label}</div>
                {i.sub && <div className="truncate text-[10.5px] leading-tight text-t3">{i.sub}</div>}
              </div>
            )}
            <div className="relative h-5 min-w-0 flex-1">
              <div className="absolute top-0 h-full w-px bg-line" style={{ left: `${zero}%` }} />
              {v != null && (
                <div className="absolute top-[6px] h-2" style={{ left: `${left}%`, width: `${width}%`, background: v >= 0 ? UP : DOWN }} />
              )}
              {peerPos != null && (
                <div className="absolute top-[1px] h-[18px] w-0.5 bg-accent" style={{ left: `calc(${peerPos}% - 1px)` }} title={`同類型平均 ${fmtPct(i.peer ?? null, dp)}`} />
              )}
            </div>
            <div className="num w-[68px] shrink-0 text-right text-[12.5px]" style={{ color: v == null ? "var(--t3)" : v >= 0 ? UP : DOWN }}>{fmtPct(v, dp)}</div>
          </div>
        );
      })}
    </div>
  );
}

/** 長條圖圖例（說明同類型刻度） */
export function PeerLegend() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-t3">
      <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-3 bg-up" />上漲</span>
      <span className="flex items-center gap-1.5"><i className="inline-block h-2 w-3 bg-down" />下跌</span>
      <span className="flex items-center gap-1.5"><i className="inline-block h-[14px] w-0.5 bg-accent" />同類型平均</span>
    </div>
  );
}
