import type { ReactNode } from "react";

/** 「你的設定」清單：左邊是要做的事、右邊是答案，一眼看完 */
export default function PlanList({ rows }: { rows: { k: string; v: ReactNode; note?: ReactNode }[] }) {
  return (
    <dl className="flex flex-col border-t border-t1">
      {rows.map((r) => (
        <div key={r.k} className="grid gap-x-4 gap-y-0.5 border-b border-line py-3 sm:grid-cols-[7.5em_1fr]">
          <dt className="text-xs font-bold tracking-[.12em] text-accent">{r.k}</dt>
          <dd className="min-w-0 text-[15px] font-medium leading-snug text-t1">
            {r.v}
            {r.note && <span className="mt-0.5 block text-xs font-normal leading-relaxed text-t3">{r.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}
