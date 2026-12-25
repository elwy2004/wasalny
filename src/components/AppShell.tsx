"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, ArrowRight, Compass, Home, MapPin, User } from "lucide-react";
import type { ReactNode } from "react";
import { useApp } from "./providers";
import type { DictKey } from "@/lib/i18n/dict";

const NAV: { href: string; key: DictKey; Icon: typeof Home }[] = [
  { href: "/", key: "home", Icon: Home },
  { href: "/explore", key: "explore", Icon: Compass },
  { href: "/nearby", key: "nearby", Icon: MapPin },
  { href: "/profile", key: "profile", Icon: User },
];

interface AppShellProps {
  title?: string;
  back?: boolean;
  actions?: ReactNode;
  children: ReactNode;
  hideNav?: boolean;
}

export function AppShell({ title, back, actions, children, hideNav }: AppShellProps) {
  const { t, locale } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const BackIcon = locale === "ar" ? ArrowRight : ArrowLeft;

  return (
    <div className="mx-auto flex min-h-dvh max-w-xl flex-col bg-bg-soft">
      {title && (
        <header className="safe-top sticky top-0 z-[500] border-b border-line bg-surface/95 backdrop-blur">
          <div className="flex items-center gap-2 px-4 py-3">
          {back && (
            <button aria-label={t("back")} onClick={() => router.back()} className="-ms-1 rounded-full p-1.5 hover:bg-bg-soft">
              <BackIcon size={20} />
            </button>
          )}
          <h1 className="flex-1 truncate text-lg font-bold">{title}</h1>
          {actions}
          </div>
        </header>
      )}
      <main className={`flex-1 ${hideNav ? "" : "pb-[calc(6rem+var(--safe-bottom))]"}`}>{children}</main>
      {!hideNav && (
        <nav className="fixed inset-x-0 bottom-0 z-[600] mx-auto max-w-xl border-t border-line bg-surface/95 pb-[var(--safe-bottom)] backdrop-blur">
          <ul className="grid grid-cols-4">
            {NAV.map(({ href, key, Icon }) => {
              const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
              return (
                <li key={href}>
                  <Link
                    href={href}
                    className={`flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium ${active ? "text-primary" : "text-muted"}`}
                    aria-current={active ? "page" : undefined}
                  >
                    <Icon size={22} strokeWidth={active ? 2.4 : 1.8} />
                    {t(key)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </div>
  );
}
