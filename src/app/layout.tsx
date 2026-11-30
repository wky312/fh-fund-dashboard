import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, Noto_Sans_TC, Noto_Serif_TC } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import BottomTabs from "@/components/BottomTabs";
import Disclaimer from "@/components/Disclaimer";
import { SiteProvider } from "@/components/SiteContext";
import { SITE } from "@/config/site";
import { getSettings } from "@/lib/settings";
import { loadAll } from "@/lib/data";

// CJK 字型不預載子集（檔案大，由瀏覽器依用到的字按需下載）
const sans = Noto_Sans_TC({ variable: "--font-noto-sans", weight: ["400", "500", "700"], preload: false, display: "swap" });
const serif = Noto_Serif_TC({ variable: "--font-noto-serif", weight: ["700", "900"], preload: false, display: "swap" });
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

export const metadata: Metadata = { title: SITE.name, description: SITE.tagline };
export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F4F1EA" },
    { media: "(prefers-color-scheme: dark)", color: "#14130F" },
  ],
};

// 在繪製前套用使用者選擇的主題，避免閃爍；沒選過就跟隨系統
const THEME_SCRIPT = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { latestAsof, generatedAt } = loadAll();
  const { contact } = await getSettings();
  return (
    <html lang="zh-Hant" className={`${sans.variable} ${serif.variable} ${mono.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body className="flex min-h-screen flex-col"><SiteProvider contact={contact}>
        <Header latestAsof={latestAsof} updatedAt={generatedAt.slice(0, 16).replace("T", " ")} />
        <main className="mx-auto w-full max-w-[1200px] flex-1 px-[clamp(20px,4vw,40px)] pb-10 pt-8">{children}</main>
        <Disclaimer />
        <BottomTabs />
      </SiteProvider>
      </body>
    </html>
  );
}
