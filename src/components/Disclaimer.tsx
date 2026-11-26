import { SITE } from "@/config/site";

export default function Disclaimer() {
  return (
    <footer className="border-t border-line bg-inset">
      <div className="mx-auto max-w-[1280px] px-4 py-6 text-[11.5px] leading-relaxed text-t3 sm:px-6">
        <p>{SITE.disclaimer}</p>
        <p className="mt-2">資料來源：復華投信官網公開資料、投信投顧公會；淨值日期因基金投資區域而異（海外基金公會淨值為 T+2）。</p>
      </div>
    </footer>
  );
}
