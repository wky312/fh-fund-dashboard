import { Suspense } from "react";
import { PageHead } from "@/components/Card";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "聯絡我" };

export default function ContactPage() {
  return (
    <>
      <PageHead eyebrow="CONTACT · 聯絡我" title="聯絡我" desc="對基金有興趣、想了解適合自己的配置，或需要協助開戶，歡迎直接聯繫。" />
      <Suspense fallback={<div className="py-16 text-center text-xs text-t3">載入中…</div>}><ContactBody /></Suspense>
    </>
  );
}

async function ContactBody() {
  const { lineUrl, openAccountUrl, phone, email } = (await getSettings()).contact;
  const unset = <span className="text-xs text-t3">尚未設定（可到 /admin 後台填寫）</span>;
  return (
    <>
      <div className="grid max-w-4xl gap-x-12 gap-y-10 [grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))]">
        <section className="flex flex-col items-start gap-3.5 border-t-2 border-t1 pt-4">
          <h2 className="serif text-[22px] font-bold">LINE 諮詢</h2>
          <p className="text-sm leading-[1.75] text-t2">加入 LINE 好友，直接詢問基金、配置與試算結果。</p>
          {lineUrl ? <a href={lineUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary">加 LINE 好友</a> : unset}
        </section>
        <section className="flex flex-col items-start gap-3.5 border-t-2 border-t1 pt-4">
          <h2 className="serif text-[22px] font-bold">線上開戶</h2>
          <p className="text-sm leading-[1.75] text-t2">已有想買的基金？可以直接在復華線上開戶，需要協助再跟我說。</p>
          {openAccountUrl ? <a href={openAccountUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost">前往復華線上開戶 ↗</a> : unset}
        </section>
      </div>
      <div className="mt-12 grid max-w-4xl gap-x-12 gap-y-6 [grid-template-columns:repeat(auto-fit,minmax(min(100%,320px),1fr))]">
        {([["電話", phone, phone ? `tel:${phone}` : ""], ["Email", email, email ? `mailto:${email}` : ""]] as const).map(([k, v, href]) => (
          <div key={k} className="flex flex-col gap-1.5 border-t border-line pt-3.5">
            <span className="text-xs text-t3">{k}</span>
            {v ? <a href={href} className="num text-[20px] hover:opacity-80">{v}</a> : <span className="text-xs text-t3">尚未設定</span>}
          </div>
        ))}
      </div>
    </>
  );
}
