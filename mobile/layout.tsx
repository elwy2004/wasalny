import type { Metadata, Viewport } from "next";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { MobileRoot } from "@/components/MobileRoot";
import { APP_BOOT_SCRIPT } from "@/lib/i18n/dict";

/** Root layout for the store apps: replaces src/app/layout.tsx, which needs a server to read cookies. */
const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], variable: "--font-plex", display: "swap" });

export const metadata: Metadata = { title: "وصلني WASALNY" };
export const viewport: Viewport = { themeColor: "#1769AA", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function MobileLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" className={plex.variable} suppressHydrationWarning>
      {/* eslint-disable-next-line @next/next/no-head-element */}
      <head>
        <script dangerouslySetInnerHTML={{ __html: APP_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <MobileRoot>{children}</MobileRoot>
      </body>
    </html>
  );
}
