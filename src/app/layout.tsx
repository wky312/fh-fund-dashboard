import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import Disclaimer from "@/components/Disclaimer";
import ContactFab from "@/components/ContactFab";
import { SITE } from "@/config/site";

const sans = IBM_Plex_Sans({ variable: "--font-plex-sans", subsets: ["latin"], weight: ["400", "500", "600", "700"] });
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500", "600"] });

export const metadata: Metadata = { title: SITE.name, description: SITE.tagline };
export const viewport: Viewport = { themeColor: "#0b0c0e" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="zh-Hant" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-screen">
        <Header />
        <main className="mx-auto w-full max-w-[1280px] px-4 pb-24 pt-6 sm:px-6">{children}</main>
        <Disclaimer />
        <ContactFab />
      </body>
    </html>
  );
}
