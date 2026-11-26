import Link from "next/link";
import { SITE } from "@/config/site";

/** 右下浮動鈕：有設定 LINE 就直接開 LINE，否則導到聯絡頁 */
export default function ContactFab() {
  const { lineUrl } = SITE.contact;
  const cls = "pointer-events-auto flex items-center gap-2 rounded-full bg-[#06C755] px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-black/40 hover:brightness-110";
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2 sm:bottom-6 sm:right-6">
      {lineUrl ? (
        <a href={lineUrl} target="_blank" rel="noopener noreferrer" className={cls}>LINE 諮詢</a>
      ) : (
        <Link href="/contact" className={cls}>聯絡我 / 開戶諮詢</Link>
      )}
    </div>
  );
}
