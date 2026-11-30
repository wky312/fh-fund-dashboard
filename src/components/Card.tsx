import type { ReactNode } from "react";

/** 區塊：頂端 2px 粗線開頭（取代卡片外框），無圓角、無底色 */
export default function Card({ title, sub, right, children, className = "" }: {
  title?: ReactNode; sub?: ReactNode; right?: ReactNode; children: ReactNode; className?: string;
}) {
  return (
    <div className={`flex min-w-0 max-w-full flex-col gap-3.5 border-t-2 border-t1 pt-4 ${className}`}>
      {(title || right) && (
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <div className="flex min-w-0 flex-col gap-1">
            {title && <h2 className="serif text-[20px] font-bold leading-tight text-t1">{title}</h2>}
            {sub && <span className="text-xs leading-relaxed text-t3">{sub}</span>}
          </div>
          {right}
        </div>
      )}
      {children}
    </div>
  );
}

export function Section({ no, title, sub, right, children }: { no?: string; title: string; sub?: string; right?: ReactNode; children: ReactNode }) {
  return (
    <section className="mb-12 flex flex-col gap-3.5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-t-2 border-t1 pt-3.5">
        <div className="flex items-baseline gap-3">
          {no && <span className="num text-xs text-t3">{no}</span>}
          <h2 className="serif text-[22px] font-black text-t1">{title}</h2>
          {sub && <span className="hidden text-xs text-t3 sm:inline">{sub}</span>}
        </div>
        {right}
      </div>
      {children}
    </section>
  );
}

/** 頁首：英文眉標 + H1 + 說明 */
export function PageHead({ eyebrow, title, desc }: { eyebrow: string; title: string; desc?: ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-3">
      <span className="text-xs font-bold tracking-[.2em] text-accent">{eyebrow}</span>
      <h1 className="serif text-[clamp(28px,4vw,44px)] font-black leading-[1.15] text-t1 [text-wrap:balance]">{title}</h1>
      {desc && <p className="max-w-3xl text-sm leading-[1.75] text-t2 [text-wrap:pretty]">{desc}</p>}
    </div>
  );
}

/** 一排指標：列間細線 */
export function StatGrid({ items, cols = 5 }: { items: { k: string; v: ReactNode; c?: string }[]; cols?: 4 | 5 }) {
  return (
    // 依欄寬自動換行（金額很大時不會互相重疊）；cols 僅作最小欄寬的參考
    <div className="grid border-t-2 border-t1" style={{ gridTemplateColumns: `repeat(auto-fit, minmax(${cols === 5 ? 150 : 170}px, 1fr))` }}>
      {items.map((i) => (
        <div key={i.k} className="border-b border-line py-3 pr-3">
          <div className="text-[11px] text-t3">{i.k}</div>
          <div className="num mt-1 text-[15px] text-t1" style={i.c ? { color: i.c } : undefined}>{i.v}</div>
        </div>
      ))}
    </div>
  );
}

/** 試算頁底部 CTA 橫幅：上下細線 */
export function CtaBanner({ text, children }: { text: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-y border-t1 py-5">
      <span className="serif text-[17px] font-bold text-t1">{text}</span>
      {children}
    </div>
  );
}
