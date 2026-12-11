"use client";

import Image from "next/image";
import { useState, type ReactNode } from "react";
import type { GuideStep } from "./guideShots";

export const ITRADE_MOBILE_URL = "https://itrade.fhtrust.com.tw/Mobile/FuhhwaMobileEC/";
export const ITRADE_PC_URL = "https://itrade.fhtrust.com.tw/";

/** 「到 iTrade 怎麼操作」：每步一張實際畫面（個資已遮蔽、重點用紅框標出），有手機版畫面時可切換電腦版／手機版 */
export default function ItradeGuide({ steps, summary, note }: { steps: GuideStep[]; summary: string; note?: ReactNode }) {
  const [device, setDevice] = useState<"pc" | "mobile">("pc");
  const hasMobile = steps.some((s) => s.mobile.length > 0);
  const isMobile = device === "mobile";
  return (
    <details className="group border-y border-t1">
      <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between gap-4 py-3 text-[15px] font-medium">
        <span>{summary}<span className="ml-2 text-xs font-normal text-t3">點開看實際畫面</span></span>
        <span className="text-xl text-t3 transition-transform group-open:rotate-45" aria-hidden>＋</span>
      </summary>
    <div className="flex flex-col gap-7 pb-6 pt-3">
      <div className="flex flex-wrap items-center gap-3">
        {hasMobile && (
          <div className="chip-row" role="group" aria-label="選擇操作畫面">
            <button type="button" className="chip" aria-pressed={!isMobile} onClick={() => setDevice("pc")}>電腦版畫面</button>
            <button type="button" className="chip" aria-pressed={isMobile} onClick={() => setDevice("mobile")}>手機版畫面</button>
          </div>
        )}
        <a href={isMobile ? ITRADE_MOBILE_URL : ITRADE_PC_URL} target="_blank" rel="noopener noreferrer" className="text-sm text-accent underline underline-offset-4">
          開啟 iTrade {isMobile ? "手機版" : "交易網"} →
        </a>
      </div>
      <ol className="flex flex-col gap-10">
        {steps.map((s, i) => {
          const shots = isMobile ? s.mobile : s.pc;
          return (
            <li key={s.title} className="grid gap-x-8 gap-y-3 md:grid-cols-[minmax(0,1fr)_minmax(0,1.8fr)]">
              <div className="flex flex-col gap-2">
                <span className="serif text-[34px] font-bold leading-none text-t3">{i + 1}</span>
                <h3 className="serif text-xl font-bold leading-snug">{s.title}</h3>
                <div className="text-sm leading-[1.75] text-t2">{s.body}</div>
                {isMobile && s.mobileNote && <p className="text-sm leading-[1.75] text-t2">{s.mobileNote}</p>}
              </div>
              <div className={`flex min-w-0 gap-3 ${isMobile ? "flex-row flex-wrap items-start" : "flex-col"}`}>
                {shots.map((p) => (
                  <a key={p.src} href={p.src} target="_blank" rel="noopener noreferrer" aria-label={`放大：${p.alt}`}
                    className={`block border border-line ${isMobile ? "w-[calc(50%-6px)] max-w-[280px]" : ""}`}>
                    <Image src={p.src} alt={p.alt} width={p.w} height={p.h} sizes={isMobile ? "(min-width: 768px) 280px, 45vw" : "(min-width: 768px) 60vw, 100vw"} className="h-auto w-full" />
                  </a>
                ))}
              </div>
            </li>
          );
        })}
      </ol>
      <p className="text-[11px] leading-relaxed text-t3">{note ?? <>畫面取自復華投信 iTrade 交易網，姓名、帳號已遮蔽，「停利轉申購手續費率」依各帳戶實際費率顯示（一般為 0.6%），紅框是要填或要按的地方；圖中的基金與金額僅為示範，實際請依你的設定填寫。點圖可放大。畫面如有更新，以 iTrade 現行頁面為準。</>}</p>
    </div>
    </details>
  );
}
