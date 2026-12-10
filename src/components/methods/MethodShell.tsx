import type { ReactNode } from "react";

export const money = (v: number) => `${v.toLocaleString("en-US")} 元`;

/** 3 步驟：大數字＋一句話 */
export function Steps({ items }: { items: { title: string; body: string }[] }) {
  return (
    <ol className="grid gap-x-10 gap-y-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr))]">
      {items.map((s, i) => (
        <li key={s.title} className="flex flex-col gap-2 border-t border-t1 pt-3">
          <span className="serif text-[40px] font-bold leading-none text-t3">{i + 1}</span>
          <h3 className="serif text-xl font-bold leading-snug">{s.title}</h3>
          <p className="text-sm leading-[1.75] text-t2">{s.body}</p>
        </li>
      ))}
    </ol>
  );
}

/** 適合誰／要注意什麼：兩欄 */
export function FitBox({ fit, watch }: { fit: string[]; watch: string[] }) {
  const col = (title: string, items: string[], mark: string) => (
    <div className="flex flex-col gap-2 border-t border-t1 pt-3">
      <h3 className="serif text-lg font-bold">{title}</h3>
      <ul className="flex flex-col gap-1.5 text-sm leading-[1.7] text-t2">
        {items.map((t) => <li key={t} className="flex gap-2"><span className="text-accent" aria-hidden>{mark}</span><span>{t}</span></li>)}
      </ul>
    </div>
  );
  return <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">{col("適合這樣的人", fit, "●")}{col("先知道這些", watch, "▲")}</div>;
}

export function Faq({ items }: { items: { q: string; a: ReactNode }[] }) {
  return (
    <div className="flex flex-col border-t border-t1">
      {items.map((f) => (
        <details key={f.q} className="group border-b border-line py-3">
          <summary className="flex min-h-[32px] cursor-pointer list-none items-center justify-between gap-4 text-[15px] font-medium">
            {f.q}<span className="text-t3 transition-transform group-open:rotate-45" aria-hidden>＋</span>
          </summary>
          <div className="pt-2 text-sm leading-[1.75] text-t2">{f.a}</div>
        </details>
      ))}
    </div>
  );
}
