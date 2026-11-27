import { SITE } from "@/config/site";

export default function Disclaimer() {
  return (
    <footer className="mx-auto w-full max-w-[1200px] px-[clamp(20px,4vw,40px)] pb-8">
      <div className="border-t border-t1 pt-4 text-[11px] leading-relaxed text-t3">
        <p>{SITE.disclaimer}</p>
        <p className="mt-2">資料來源：復華投信官網公開資料、投信投顧公會；淨值日期因基金投資區域而異（海外基金公會淨值為 T+2）。</p>
      </div>
    </footer>
  );
}
