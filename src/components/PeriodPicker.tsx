"use client";

import { ymd } from "@/lib/format";

export const addYears = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCFullYear(d.getUTCFullYear() + n);
  return d.toISOString().slice(0, 10);
};
export const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v);

const PRESETS = [{ k: "1Y", y: 1 }, { k: "3Y", y: 3 }, { k: "5Y", y: 5 }, { k: "10Y", y: 10 }, { k: "成立以來", y: 0 }] as const;
const inp = "w-full rounded-md border border-line bg-inset px-2.5 py-1.5 text-sm text-t1 outline-none focus:border-line2";

/**
 * 投資期間：欄位保留使用者輸入的原始值（逐段輸入年份時才不會被重設）；
 * 夾到資料範圍只在「計算」時做，這裡只顯示提示。
 */
export default function PeriodPicker({ start, end, onStart, onEnd, firstDate, lastDate, defaultEnd }: {
  start: string; end: string; onStart: (v: string) => void; onEnd: (v: string) => void;
  firstDate?: string; lastDate: string;
  /** 預設迄日（全站最新淨值日）：使用者沒改時，T+2 基金較舊的淨值日不提示 */
  defaultEnd?: string;
}) {
  const ok = isDate(start) && isDate(end);
  const preset = (y: number) => { onEnd(lastDate); onStart(y === 0 ? (firstDate ?? addYears(lastDate, -20)) : addYears(lastDate, -y)); };
  return (
    <div className="flex flex-col gap-1 text-xs text-t3">投資期間
      <div className="flex flex-wrap gap-1">
        {PRESETS.map((p) => (
          <button key={p.k} type="button" onClick={() => preset(p.y)} className="rounded border border-line px-2 py-1 text-t2 hover:bg-row hover:text-t1">{p.k}</button>
        ))}
      </div>
      <div className="mt-1 flex items-center gap-1.5">
        <input type="date" value={start} onChange={(e) => onStart(e.target.value)} className={inp} />
        <span>→</span>
        <input type="date" value={end} onChange={(e) => onEnd(e.target.value)} className={inp} />
      </div>
      {firstDate && <span>淨值資料自 {ymd(firstDate)} 起，至 {ymd(lastDate)}</span>}
      {ok && firstDate && start < firstDate && <span className="text-warn">起日早於淨值資料起點，已自動從 {ymd(firstDate)} 起算</span>}
      {ok && end > lastDate && end !== defaultEnd && <span className="text-warn">迄日晚於最新淨值日，已算到 {ymd(lastDate)}</span>}
    </div>
  );
}
