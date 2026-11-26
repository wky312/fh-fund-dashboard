import Link from "next/link";
import Card from "@/components/Card";

export const metadata = { title: "投資試算" };

const TOOLS = [
  { href: "/calc/dca", title: "定期定額試算", desc: "選一檔股票型或平衡型基金、設定每月金額與扣款日（可多日），用真實歷史淨值回測累積成果，並與單筆投入、不同起始年份比較。" },
  { href: "/calc/mother-child", title: "複合投資法（母子基金）試算", desc: "母基金（平衡／組合／債券型）單筆投入，每月轉申購子基金（股票型），達停利點回流母基金。比較有無停利、與母基金或子基金單筆持有的差異。" },
];

export default function CalcHub() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold text-t1">投資試算</h1>
      <p className="mb-6 text-sm text-t2">用歷史資料模擬不同投資方式的結果，協助你做決定。</p>
      <Link href="/portfolios" className="mb-4 block">
        <Card title="不想自己選？看我的推薦組合" className="hover:bg-row">
          <p className="text-sm leading-relaxed text-t2">我整理好的基金搭配與投入方式，附歷史回測摘要，一鍵帶入試算。</p>
          <span className="text-xs text-t3">查看推薦組合 →</span>
        </Card>
      </Link>
      <div className="grid gap-4 sm:grid-cols-2">
        {TOOLS.map((t) => (
          <Link key={t.title} href={t.href}>
            <Card title={t.title} className="h-full hover:bg-row">
              <p className="text-sm leading-relaxed text-t2">{t.desc}</p>
              <span className="text-xs text-t3">開始試算 →</span>
            </Card>
          </Link>
        ))}
      </div>
    </>
  );
}
