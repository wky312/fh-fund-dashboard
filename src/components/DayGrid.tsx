"use client";

import type { ReactNode } from "react";

/** 每月扣款日（1–28）多選格；至少保留一個 */
export default function DayGrid({ label, days, onChange, footer }: {
  label: string; days: number[]; onChange: (d: number[]) => void; footer?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5 text-xs text-t3">
      <span>{label}</span>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: 28 }, (_, k) => k + 1).map((dd) => {
          const on = days.includes(dd);
          return (
            <button key={dd} type="button" aria-pressed={on}
              onClick={() => onChange(on ? (days.length > 1 ? days.filter((x) => x !== dd) : days) : [...days, dd].sort((a, b) => a - b))}
              className={`rounded border py-1 font-mono text-[12px] ${on ? "border-info bg-info/20 text-t1" : "border-line text-t3 hover:bg-row hover:text-t2"}`}>{dd}</button>
          );
        })}
      </div>
      {footer && <span className="text-t2">{footer}</span>}
    </div>
  );
}

export function parseDays(v: string | null): number[] | null {
  if (!v) return null;
  const out = [...new Set(v.split(",").map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 28))].sort((a, b) => a - b);
  return out.length ? out : null;
}
