import Card from "@/components/Card";
import { SITE } from "@/config/site";

export const metadata = { title: "聯絡我" };

export default function ContactPage() {
  const { lineUrl, openAccountUrl, phone, email } = SITE.contact;
  const items = [
    { k: "LINE 諮詢", v: lineUrl, href: lineUrl, cta: "加 LINE 好友" },
    { k: "線上開戶", v: openAccountUrl, href: openAccountUrl, cta: "前往復華線上開戶" },
    { k: "電話", v: phone, href: phone ? `tel:${phone}` : "", cta: phone },
    { k: "Email", v: email, href: email ? `mailto:${email}` : "", cta: email },
  ];
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold text-t1">聯絡我</h1>
      <p className="mb-6 max-w-xl text-sm leading-relaxed text-t2">對基金有興趣、想了解適合自己的配置，或需要協助開戶，歡迎直接聯繫。</p>
      <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
        {items.map((i) => (
          <Card key={i.k} title={i.k}>
            {i.v ? (
              <a href={i.href} target="_blank" rel="noopener noreferrer" className="w-fit rounded-md bg-row px-4 py-2 text-sm text-t1 hover:bg-line2">{i.cta}</a>
            ) : (
              <span className="text-xs text-t3">尚未設定（待填入 src/config/site.ts，之後改由後台管理）</span>
            )}
          </Card>
        ))}
      </div>
    </>
  );
}
