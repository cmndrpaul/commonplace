import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import { getViewer } from "@/lib/auth";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000"),
  title: { default: "Commonplace | Community Project Sharing", template: "%s | Commonplace" },
  description: "A community library for useful school, programming, and research projects.",
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const { user } = await getViewer();
  return (
    <html lang="en" className={geist.variable} data-scroll-behavior="smooth">
      <body>
        <SiteHeader isLoggedIn={Boolean(user)} />
        <main>{children}</main>
        <footer className="site-footer"><div className="page-width footer-inner"><span className="footer-brand">Commonplace<span className="brand-period">.</span></span><span>A shared library for community-made work.</span><span>Learn openly. Build thoughtfully.</span></div></footer>
      </body>
    </html>
  );
}
