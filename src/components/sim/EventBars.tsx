import { DOWN, UP, chgColor, fmt, fmtPct } from "@/lib/format";

/** 精簡摘要的一列（server / client 共用，可序列化） */
export type EventBarRow = {
  id: string; label: string;
  worst: number | null; worstGain: number | null; investedAtWorst: number | null;
  recover: string; // 回本說明（精簡）；無資料時放原因
  r36: number | null; r60: number | null; // 進場後 3 年、5 年的帳面報酬
};

const pct0 = (v: number) => `${v > 0 ? "+" : ""}${fmt(v, 0)}%`;
const loss = (g: number, inv: number) => `帳面最大${g >= 0 ? "獲利" : "虧損"}${g < 0 ? "-" : "+"}${fmt(Math.abs(g), 0)}元(累積投入${fmt(inv, 0)}元)`;

/** 歷史事件精簡列：長條＝最深帳面虧損（%），下方一行分三欄（金額／回本／進場後 3、5 年），各列欄位對齊 */
export default function EventBars({ rows }: { rows: EventBarRow[] }) {
  const mn = Math.min(0, ...rows.map((r) => r.worst ?? 0));
  const mx = Math.max(0, ...rows.map((r) => r.worst ?? 0));
  const range = mx - mn || 1;
  const zero = (-mn / range) * 100;
  return (
    <div className="@container flex flex-col">
      {rows.map((r) => {
        const v = r.worst;
        const width = v == null ? 0 : (Math.abs(v) / range) * 100;
        const left = v == null ? zero : v >= 0 ? zero : zero - width;
        return (
          <div key={r.id} className="flex flex-col gap-1 border-b border-line py-2">
            <div className="flex items-center gap-3">
              <span className="w-[92px] shrink-0 text-[13px] text-t1">{r.label}</span>
              <div className="relative h-4 min-w-0 flex-1">
                <div className="absolute top-0 h-full w-px bg-line" style={{ left: `${zero}%` }} />
                {v != null && <div className="absolute top-[4px] h-2" style={{ left: `${left}%`, width: `${width}%`, background: v >= 0 ? UP : DOWN }} />}
              </div>
              <span className="num w-[56px] shrink-0 text-right text-[12.5px]" style={{ color: chgColor(v) }}>{v == null ? "—" : fmtPct(v, 0)}</span>
            </div>
            <div className="num flex flex-wrap gap-x-1 gap-y-0.5 pl-[104px] text-[11px] leading-snug text-t3 @[640px]:grid @[640px]:grid-cols-[24em_10em_1fr] @[640px]:gap-x-3">
              <span>{r.worstGain != null && r.investedAtWorst != null ? `${loss(r.worstGain, r.investedAtWorst)}，` : ""}</span>
              <span>{r.recover}{r.recover && "。"}</span>
              <span>
                {(r.r36 != null || r.r60 != null) && <>進場後{r.r36 != null && <>3年<b style={{ color: chgColor(r.r36) }}>{pct0(r.r36)}</b></>}{r.r36 != null && r.r60 != null && "、"}{r.r60 != null && <>5年<b style={{ color: chgColor(r.r60) }}>{pct0(r.r60)}</b></>}</>}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
