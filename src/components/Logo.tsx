/** WASALNY mark: a route line that bends into a location pin. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <rect width="48" height="48" rx="14" fill="#1769AA" />
      <path d="M12 36 C12 26, 22 28, 22 20 S30 12, 34 14" fill="none" stroke="#56B4E9" strokeWidth="4" strokeLinecap="round" />
      <circle cx="12" cy="36" r="3.5" fill="#fff" />
      <path d="M34 7a7 7 0 0 1 7 7c0 5.2-7 12-7 12s-7-6.8-7-12a7 7 0 0 1 7-7z" fill="#FF9F43" />
      <circle cx="34" cy="14" r="2.6" fill="#fff" />
    </svg>
  );
}

export function Wordmark({ locale }: { locale: "ar" | "en" }) {
  return (
    <span className="flex items-baseline gap-2 font-bold tracking-tight">
      <span className="text-xl">{locale === "ar" ? "وصلني" : "WASALNY"}</span>
      <span className="text-xs font-medium opacity-70">{locale === "ar" ? "WASALNY" : "وصلني"}</span>
    </span>
  );
}
