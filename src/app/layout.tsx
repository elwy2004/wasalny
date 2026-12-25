import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import "leaflet/dist/leaflet.css";
import "./globals.css";
import { AppProviders } from "@/components/providers";
import { LOCALE_COOKIE, THEME_BOOT_SCRIPT, THEME_COOKIE, type Locale, type ThemeChoice } from "@/lib/i18n/dict";

const plex = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-plex",
  display: "swap",
});

export const metadata: Metadata = {
  title: "وصلني WASALNY — كل الطرق توصلك",
  description: "Find the metro, microbus and bus combination for any trip in Cairo, with fares, time and step-by-step directions.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = { themeColor: "#1769AA", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const jar = await cookies();
  const locale: Locale = jar.get(LOCALE_COOKIE)?.value === "en" ? "en" : "ar";
  const savedTheme = jar.get(THEME_COOKIE)?.value;
  const theme: ThemeChoice = savedTheme === "light" || savedTheme === "dark" ? savedTheme : "system";
  return (
    // The head script sets data-theme before paint, so the server value may differ on purpose.
    <html
      lang={locale}
      dir={locale === "ar" ? "rtl" : "ltr"}
      className={plex.variable}
      data-theme={theme === "system" ? undefined : theme}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} />
      </head>
      <body className="min-h-dvh antialiased">
        <AppProviders initialLocale={locale} initialTheme={theme}>{children}</AppProviders>
      </body>
    </html>
  );
}
