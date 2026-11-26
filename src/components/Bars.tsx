import { DOWN, UP, fmtPct } from "@/lib/format";

export type BarItem = { id?: string; label: string; v: number | null; peer?: number | null; sub?: string; checked?: boolean; color?: string };

/** 橫向長條（漲紅跌綠），可附同類型平均的虛線標記。沒有 hooks，server / client 皆可用。 */
export default function Bars({ items, dp = 2, labelW = 64, onToggle }: { items: BarItem[]; dp?: number; labelW?: number; onToggle?: (id: string) => void }) {
  const nums = items.flatMap((i) => [i.v, i.peer ?? null]).filter((x): x is number => x != null);
  const mn = Math.min(0, ...nums), mx = Math.max(0, ...nums), range = mx - mn || 1;
  const zero = (-mn / range) * 100;
  return (
    <div className="flex flex-col gap-1.5">
      {items.map((i) => {
        const v = i.v;
        const left = v == null ? zero : v >= 0 ? zero : zero - (Math.abs(v) / range) * 100;
        const width = v == null ? 0 : (Math.abs(v) / range) * 100;
        const peerPos = i.peer != null ? ((i.peer - mn) / range) * 100 : null;
        return (
          <div key={i.label} className="flex items-center gap-2 font-mono text-[11.5px]">
            {onToggle && i.id ? (
              <button type="button" onClick={() => onToggle(i.id!)} title="加入/移除比較"
                className="shrink-0 text-left text-t2 hover:text-t1" style={{ width: labelW }}>
                <div className="flex items-center gap-1.5 truncate font-sans leading-tight">
                  <i className="inline-block h-2.5 w-2.5 shrink-0 rounded-[3px] border border-line2" style={{ background: i.checked ? i.color : "transparent" }} />
                  <span className="truncate">{i.label}</span>
                </div>
                {i.sub && <div className="truncate pl-4 text-[10px] leading-tight text-t3">{i.sub}</div>}
              </button>
            ) : (
              <div className="shrink-0 text-t2" style={{ width: labelW }}>
                <div className="truncate font-sans leading-tight">{i.label}</div>
                {i.sub && <div className="truncate text-[10px] leading-tight text-t3">{i.sub}</div>}
              </div>
            )}
            <div className="relative h-5 flex-1">
              <div className="absolute top-0 h-full w-px bg-line2" style={{ left: `${zero}%` }} />
              {v != null && (
                <div className="absolute top-[3px] h-[14px] rounded-[2px]"
                  style={{ left: `${left}%`, width: `${width}%`, background: (v >= 0 ? UP : DOWN) + "cc" }} />
              )}
              {peerPos != null && (
                <div className="absolute top-0 h-full border-l border-dashed border-t1/80" style={{ left: `${peerPos}%` }} title={`同類型平均 ${fmtPct(i.peer ?? null, dp)}`} />
              )}
            </div>
            <div className="w-[70px] shrink-0 text-right" style={{ color: v == null ? "#6e747e" : v >= 0 ? UP : DOWN }}>{fmtPct(v, dp)}</div>
          </div>
        );
      })}
    </div>
  );
}
