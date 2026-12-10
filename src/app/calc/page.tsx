import Link from "next/link";
import { PageHead } from "@/components/Card";

export const metadata = { title: "投資試算" };

const TOOLS = [
  { no: "01", href: "/calc/dca", title: "定期定額試算", desc: "選一檔股票型或平衡型基金、設定每月金額與扣款日（可多日），用真實歷史淨值回測累積成果，並與單筆投入、不同起始年份比較。" },
  { no: "02", href: "/calc/mother-child", title: "複合投資法（母子基金）試算", desc: "母基金（平衡／組合／債券型）單筆投入，每月轉申購子基金（股票型），達停利點回流母基金。比較有無停利、與母基金或子基金單筆持有的差異。" },
  { no: "03", href: "/calc/monthly", title: "月月領試算", desc: "原始基金單筆投入、每月轉申購股票型標的，並自動提撥到貨幣市場基金專戶，每月固定領回。依「金複合月月領」約定規則回測，看能領多久、資產怎麼變化。" },
  { no: "04", href: "/calc/portfolio", title: "組合試算", desc: "自由組合多筆單筆、定時定額、複合投資法與月月領合約，每筆各自設定開始日，合併看整體資產、在途資金與每筆合約的表現，更貼近實際的帳戶狀況。" },
  { no: "05", href: "/calc/events", title: "歷史事件分析", desc: "把你的組合放回 2000 年網路泡沫、2008 金融海嘯、2020 疫情等大事件：最深虧損多少、哪一天回本、進場後 1 個月到 10 年的狀況，也能比較提早或延後進場的差異。" },
];

export default function CalcHub() {
  return (
    <>
      <PageHead eyebrow="CALCULATORS · 投資試算" title="投資試算" desc="用歷史資料模擬不同投資方式的結果，協助你做決定。" />
      <div className="grid gap-x-12 gap-y-10 [grid-template-columns:repeat(auto-fit,minmax(min(100%,420px),1fr))]">
        {TOOLS.map((t) => (
          <Link key={t.href} href={t.href} className="flex flex-col gap-3 border-t-2 border-t1 pt-4 hover:opacity-80">
            <span className="serif text-[44px] font-bold leading-none text-t3">{t.no}</span>
            <h2 className="serif text-[26px] font-bold leading-tight">{t.title}</h2>
            <p className="text-sm leading-[1.75] text-t2">{t.desc}</p>
            <span className="text-sm font-medium text-accent">開始試算 →</span>
          </Link>
        ))}
      </div>
      <Link href="/methods" className="mt-12 flex flex-wrap items-center justify-between gap-3 border-y border-t1 py-5 hover:opacity-80">
        <span>
          <span className="serif block text-[20px] font-bold">第一次來？先看懂投資方法</span>
          <span className="mt-1 block text-sm text-t2">定時定額與複合投資法的介紹影片、步驟，以及照著做的設定。</span>
        </span>
        <span className="text-sm font-medium text-accent">看投資方法 →</span>
      </Link>
      <Link href="/portfolios" className="mt-6 flex flex-wrap items-center justify-between gap-3 border-y border-t1 py-5 hover:opacity-80">
        <span>
          <span className="serif block text-[20px] font-bold">不想自己選？看我的推薦組合</span>
          <span className="mt-1 block text-sm text-t2">我整理好的基金搭配與投入方式，附歷史回測摘要，一鍵帶入試算。</span>
        </span>
        <span className="text-sm font-medium text-accent">查看推薦組合 →</span>
      </Link>
    </>
  );
}
