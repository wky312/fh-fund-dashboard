import type { ReactNode } from "react";

export default function Card({ title, sub, right, children, className = "" }: {
  title?: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <div className={`flex min-w-0 max-w-full flex-col gap-4 rounded-[10px] border border-line bg-card-bg p-4 sm:p-[22px] ${className}`}>
      {(title || right) && (
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="flex min-w-0 flex-col gap-1">
            {title && <span className="text-[15px] font-semibold text-t1">{title}</span>}
            {sub && <span className="font-mono text-xs text-t3">{sub}</span>}
          </div>
          {right}
        </div>
      )}
      {children}
    </div>
  );
}

export function Section({ no, title, sub, children }: { no?: string; title: string; sub?: string; children: ReactNode }) {
  return (
    <section className="mb-8 flex flex-col gap-3">
      <div className="flex items-baseline gap-3">
        {no && <span className="font-mono text-xs text-t3">{no}</span>}
        <h2 className="text-lg font-semibold text-t1">{title}</h2>
        {sub && <span className="hidden text-xs text-t3 sm:inline">{sub}</span>}
      </div>
      {children}
    </section>
  );
}
