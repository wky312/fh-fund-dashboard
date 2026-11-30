"use client";

import { useState } from "react";

/**
 * 金額輸入：顯示千分位逗號（10,000），parent 仍拿到純數字。
 * 輸入時只保留數字（allowNegative 時可輸入負號、allowDecimal 時可輸入小數點）；
 * 輸入中保留使用者打的字串（不被回填），離開欄位後才依數值重新格式化。
 * 給 onCommit 時改為「離開欄位 / 按 Enter 才回報一次」（用在輸入值要被夾範圍或連動其他欄位的情況，打字途中不會被改掉）。
 */
export default function NumInput({ value, onChange, onCommit, className = "inp num", allowNegative = false, allowDecimal = false, ariaLabel, placeholder, readOnly = false }: {
  value: number; onChange?: (v: number) => void; onCommit?: (v: number) => void; className?: string; allowNegative?: boolean; allowDecimal?: boolean;
  ariaLabel?: string; placeholder?: string; readOnly?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const fmtText = (s: string) => {
    const neg = allowNegative && s.startsWith("-") ? "-" : "";
    let body = s.replace(allowDecimal ? /[^\d.]/g : /\D/g, "");
    let dec = "";
    if (allowDecimal && body.includes(".")) { const [a, ...b] = body.split("."); body = a; dec = "." + b.join(""); }
    return neg + (body ? Number(body).toLocaleString("en-US") : "") + dec;
  };
  const toNum = (t: string) => { const n = Number(t.replaceAll(",", "")); return t === "" || t === "-" || !Number.isFinite(n) ? 0 : n; };
  const shown = draft ?? (Number.isFinite(value) ? value.toLocaleString("en-US", { maximumFractionDigits: allowDecimal ? 6 : 0 }) : "");
  const commit = () => { if (onCommit && draft !== null) onCommit(toNum(draft)); setDraft(null); };
  return (
    <input type="text" inputMode={allowDecimal ? "decimal" : "numeric"} value={shown} placeholder={placeholder} aria-label={ariaLabel} className={className} readOnly={readOnly}
      onFocus={() => setDraft(shown)}
      onChange={(e) => {
        const t = fmtText(e.target.value);
        setDraft(t);
        if (!onCommit) onChange?.(toNum(t));
      }}
      onKeyDown={(e) => { if (e.key === "Enter" && onCommit) (e.target as HTMLInputElement).blur(); }}
      onBlur={commit} />
  );
}
