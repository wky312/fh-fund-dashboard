import Link from "next/link";
import Card from "@/components/Card";

export const metadata = { title: "投資試算" };

const TOOLS = [
  { href: "/calc/dca", title: "定期定額試算", desc: "選一檔基金、設定每月金額與期間，用真實歷史淨值回測累積成果，並與單筆投入、不同起始年份比較。", ready: true },
  { href: "", title: "複合投資法（母子基金）試算", desc: "母基金單筆投入、每月轉申購子基金，達停利點後回流母基金。即將推出。", ready: false },
];

export default function CalcHub() {
  return (
    <>
      <h1 className="mb-1 text-xl font-semibold text-t1">投資試算</h1>
      <p className="mb-6 text-sm text-t2">用歷史資料模擬不同投資方式的結果，協助你做決定。</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {TOOLS.map((t) => {
          const body = (
            <Card title={t.title} className={t.ready ? "h-full hover:bg-row" : "h-full opacity-60"}>
              <p className="text-sm leading-relaxed text-t2">{t.desc}</p>
              <span className="text-xs text-t3">{t.ready ? "開始試算 →" : "準備中"}</span>
            </Card>
          );
          return t.ready ? <Link key={t.title} href={t.href}>{body}</Link> : <div key={t.title}>{body}</div>;
        })}
      </div>
    </>
  );
}
