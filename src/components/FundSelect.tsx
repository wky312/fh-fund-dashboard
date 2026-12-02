"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";

export type FundOpt = { id: string; label: string; group?: string; hint?: string };

/**
 * 可搜尋的基金下拉：點開後直接輸入文字（名稱 / 代號 / 類型）即時篩選；
 * 支援鍵盤（↑↓ Enter Esc）。用法同 <select>：value 是 id，onChange 回傳 id。
 */
export default function FundSelect({ value, onChange, options, className = "inp", ariaLabel, placeholder = "輸入名稱搜尋…" }: {
  value: string; onChange: (id: string) => void; options: FundOpt[]; className?: string; ariaLabel?: string; placeholder?: string;
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const [cursor, setCursor] = useState(0);
  const box = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const id = useId();
  const cur = options.find((o) => o.id === value);

  const filtered = useMemo(() => {
    const t = q.trim().toLowerCase();
    if (!t) return options;
    return options.filter((o) => `${o.label} ${o.group ?? ""} ${o.hint ?? ""} ${o.id}`.toLowerCase().includes(t));
  }, [options, q]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) { setOpen(false); setQ(""); } };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);
  useEffect(() => { list.current?.querySelector<HTMLElement>(`[data-i="${cursor}"]`)?.scrollIntoView({ block: "nearest" }); }, [cursor]);

  const pick = (o: FundOpt) => { onChange(o.id); setOpen(false); setQ(""); };
  const openList = () => { setOpen(true); setCursor(Math.max(0, filtered.findIndex((o) => o.id === value))); };

  return (
    <div ref={box} className="relative min-w-0">
      <input type="text" role="combobox" aria-expanded={open} aria-controls={id} aria-label={ariaLabel} autoComplete="off"
        className={`${className} w-full pr-8`}
        value={open ? q : cur?.label ?? ""} placeholder={open || !cur ? placeholder : undefined}
        onFocus={openList} onClick={() => !open && openList()}
        onChange={(e) => { setQ(e.target.value); setCursor(0); setOpen(true); }}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setCursor((c) => Math.min(filtered.length - 1, c + 1)); }
          else if (e.key === "ArrowUp") { e.preventDefault(); setCursor((c) => Math.max(0, c - 1)); }
          else if (e.key === "Enter") { if (open && filtered[cursor]) { e.preventDefault(); pick(filtered[cursor]); } }
          else if (e.key === "Escape" || e.key === "Tab") { setOpen(false); setQ(""); }
        }} />
      <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[10px] text-t3">▾</span>
      {open && (
        <ul ref={list} id={id} role="listbox" className="absolute left-0 right-0 z-40 mt-px max-h-72 overflow-auto border border-t1 bg-background">
          {filtered.length === 0 && <li className="px-3 py-3 text-xs text-t3">找不到符合的基金</li>}
          {filtered.map((o, i) => {
            const head = o.group && (i === 0 || filtered[i - 1].group !== o.group);
            return (
              <li key={o.id} role="presentation">
                {head && <div className="border-b border-line bg-wash px-3 py-1 text-[11px] font-bold tracking-wider text-t3">{o.group}</div>}
                <div role="option" aria-selected={o.id === value} data-i={i}
                  onMouseDown={(e) => { e.preventDefault(); pick(o); }} onMouseEnter={() => setCursor(i)}
                  className={`cursor-pointer px-3 py-2 text-[13.5px] ${i === cursor ? "bg-wash" : ""} ${o.id === value ? "font-bold text-t1" : "text-t1"}`}>
                  {o.label}{o.hint && <span className="ml-2 text-[11px] text-t3">{o.hint}</span>}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
