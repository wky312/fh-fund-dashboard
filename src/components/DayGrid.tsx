"use client";

import type { ReactNode } from "react";

/** 每月扣款日（預設 1–28，max 可放寬到 31）7 欄方格多選；至少保留一個 */
export default function DayGrid({ label, days, onChange, footer, max = 28 }: {
  label: string; days: number[]; onChange: (d: number[]) => void; footer?: ReactNode; max?: number;
}) {
  return (
    <div className="flex flex-col gap-2 text-xs text-t3">
      <span>{label}</span>
      <div className="grid grid-cols-7 gap-1">
        {Array.from({ length: max }, (_, k) => k + 1).map((dd) => {
          const on = days.includes(dd);
          return (
            <button key={dd} type="button" aria-pressed={on}
              onClick={() => onChange(on ? (days.length > 1 ? days.filter((x) => x !== dd) : days) : [...days, dd].sort((a, b) => a - b))}
              className={`num flex aspect-square min-h-[34px] items-center justify-center border text-[12.5px] ${on ? "border-t1 bg-t1 text-background" : "border-line text-t2 hover:text-t1"}`}>{dd}</button>
          );
        })}
      </div>
      {footer && <span className="text-t2">{footer}</span>}
    </div>
  );
}

export function parseDays(v: string | null, max = 28): number[] | null {
  if (!v) return null;
  const out = [...new Set(v.split(",").map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= max))].sort((a, b) => a - b);
  return out.length ? out : null;
}
