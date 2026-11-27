import type { Locale } from "@/lib/i18n/dict";

export function formatNumber(n: number, locale: Locale): string {
  return new Intl.NumberFormat(locale === "ar" ? "ar-EG" : "en-EG", { maximumFractionDigits: 0 }).format(n);
}

export function formatMinutes(min: number, locale: Locale): string {
  const m = Math.max(1, Math.round(min));
  if (m < 60) return locale === "ar" ? `${formatNumber(m, locale)} دقيقة` : `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  if (locale === "ar") return `${formatNumber(h, locale)} س ${rest ? `${formatNumber(rest, locale)} د` : ""}`.trim();
  return `${h} h ${rest ? `${rest} min` : ""}`.trim();
}

export function formatDistance(meters: number, locale: Locale): string {
  if (meters < 1000) return locale === "ar" ? `${formatNumber(meters, locale)} م` : `${Math.round(meters)} m`;
  const km = (meters / 1000).toFixed(1);
  return locale === "ar" ? `${new Intl.NumberFormat("ar-EG").format(Number(km))} كم` : `${km} km`;
}

/** "EGP 10", "EGP 10 + unknown fare", or the unknown label when nothing is known. */
export function formatJourneyFare(total: number, complete: boolean, locale: Locale, labels: { partial: string; unknown: string }): string {
  if (complete) return formatFare(total, locale);
  return total > 0 ? `${formatFare(total, locale)} ${labels.partial}` : labels.unknown;
}

const MINUTES_PER_DAY = 1440;

/** Minutes after midnight → "10:15 AM" / "١٠:١٥ ص" (wraps past midnight). */
export function formatClock(minute: number, locale: Locale): string {
  const m = ((Math.round(minute) % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const date = new Date(Date.UTC(2000, 0, 1, Math.floor(m / 60), m % 60));
  return new Intl.DateTimeFormat(locale === "ar" ? "ar-EG" : "en-GB", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" }).format(date);
}

/** "HH:MM" from a time input → minutes after midnight, or undefined. */
export function parseClock(value: string | null): number | undefined {
  const m = value?.match(/^(\d{2}):(\d{2})$/);
  return m ? Number(m[1]) * 60 + Number(m[2]) : undefined;
}

export function formatFare(fare: number | null, locale: Locale): string {
  if (fare === null) return "—";
  return locale === "ar" ? `${formatNumber(fare, locale)} جنيه` : `EGP ${fare}`;
}
