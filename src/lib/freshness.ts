/**
 * Every dataset WASALNY relies on, how current it is, and how often it must be re-checked.
 * Shared by the public "Data sources" page and the admin freshness panel.
 * Update `verifiedOn` / `asOf` whenever a dataset is refreshed.
 */
export interface DataSource {
  id: string;
  titleEn: string;
  titleAr: string;
  /** What the data describes, e.g. the survey period or the date a tariff took effect. */
  asOfEn: string;
  asOfAr: string;
  /** When we last confirmed the data against its source (YYYY-MM-DD). */
  verifiedOn: string;
  checkEveryDays: number;
  /** A known date after which the data is likely to change (e.g. a freeze ending). */
  recheckBy?: string;
  source: string;
  url: string;
  howToRefreshEn: string;
}

export const DATA_SOURCES: readonly DataSource[] = [
  {
    id: "metro-stations",
    titleEn: "Metro lines and stations", titleAr: "خطوط ومحطات المترو",
    asOfEn: "Lines 1–3, 84 stations (Line 3 complete since May 2024)", asOfAr: "الخطوط ١–٣، ٨٤ محطة (اكتمال الخط الثالث مايو ٢٠٢٤)",
    verifiedOn: "2026-11-11", checkEveryDays: 90, recheckBy: "2028-01-01",
    source: "Wikidata", url: "https://www.wikidata.org/w/index.php?search=Cairo+Metro+Line",
    howToRefreshEn: "Line 4 phase 1 is due in the first half of 2028. When a station opens, add it in Admin → Stations and Routes.",
  },
  {
    id: "metro-fares",
    titleEn: "Metro fares", titleAr: "أسعار تذاكر المترو",
    asOfEn: "Effective 27 Mar 2026", asOfAr: "سارية من ٢٧ مارس ٢٠٢٦",
    verifiedOn: "2026-11-11", checkEveryDays: 30, recheckBy: "2027-01-01",
    source: "Ministry of Transport (Egyptian Streets)", url: "https://egyptianstreets.com/2026/03/27/egypt-raises-train-and-metro-ticket-prices-starting-today/",
    howToRefreshEn: "Fuel prices are frozen until 31 Dec 2026; fares often change with fuel. Edit in Admin → Fares → Shared ticket fares.",
  },
  {
    id: "metro-hours",
    titleEn: "Metro, LRT and monorail hours", titleAr: "مواعيد المترو والقطار الخفيف والمونوريل",
    asOfEn: "Winter timetable from 29 Oct 2026", asOfAr: "المواعيد الشتوية من ٢٩ أكتوبر ٢٠٢٦",
    verifiedOn: "2026-11-11", checkEveryDays: 60, recheckBy: "2027-04-23",
    source: "Ministry of Transport (Ahram Online)", url: "https://english.ahram.org.eg/NewsContentP/1/581160/Egypt/Egypt-announces-metro,-LRT-and-monorail-schedules-.aspx",
    howToRefreshEn: "Hours change when Egypt switches to summer time (late April). Edit operating hours on each route in Admin → Routes.",
  },
  {
    id: "road-routes",
    titleEn: "Bus and microbus routes", titleAr: "خطوط الأتوبيس والميكروباص",
    asOfEn: "Fieldwork 2019–2023, published Sep 2025 (1,011 routes)", asOfAr: "مسح ميداني ٢٠١٩–٢٠٢٣، نُشر سبتمبر ٢٠٢٥ (١٬٠١١ خطًا)",
    verifiedOn: "2026-11-11", checkEveryDays: 90,
    source: "Transport for Cairo (CC BY-NC-SA)", url: "https://data.transportforcairo.com/documents/88/link",
    howToRefreshEn: "When TfC publishes a newer feed, run scripts/import-tfc-gtfs.py on it and add a migration. Riders' route reports flag individual changes in between.",
  },
  {
    id: "bus-fares",
    titleEn: "CTA bus and minibus fares", titleAr: "أسعار أتوبيسات وميني باص الهيئة",
    asOfEn: "Cairo Governorate tariff, 10 Mar 2026", asOfAr: "تعريفة محافظة القاهرة، ١٠ مارس ٢٠٢٦",
    verifiedOn: "2026-11-11", checkEveryDays: 30, recheckBy: "2027-01-01",
    source: "Cairo Governorate (Youm7)", url: "https://www.youm7.com/story/2026/3/10/%D8%AA%D8%B9%D8%B1%D9%8A%D9%81%D8%A9-%D8%B1%D9%83%D9%88%D8%A8-%D8%A3%D8%AA%D9%88%D8%A8%D9%8A%D8%B3%D8%A7%D8%AA-%D8%A7%D9%84%D9%86%D9%82%D9%84-%D8%A7%D9%84%D8%B9%D8%A7%D9%85-%D8%A8%D8%A7%D9%84%D9%82%D8%A7%D9%87%D8%B1%D8%A9-%D8%A7%D9%84%D9%83%D8%A8%D8%B1%D9%89-%D8%A8%D8%B9%D8%AF-%D8%AA%D8%AD%D8%B1%D9%8A%D9%83-%D8%A3%D8%B3%D8%B9%D8%A7%D8%B1/7334986",
    howToRefreshEn: "Recheck when the fuel freeze ends (31 Dec 2026). Update in Admin → Fares → Route fares (filter: bus).",
  },
  {
    id: "monorail",
    titleEn: "East Nile Monorail stations and fares", titleAr: "محطات وأسعار مونوريل شرق النيل",
    asOfEn: "Full line open since June 2026; fares from 9 May 2026", asOfAr: "الخط كامل منذ يونيو ٢٠٢٦؛ الأسعار من ٩ مايو ٢٠٢٦",
    verifiedOn: "2026-11-11", checkEveryDays: 60,
    source: "OpenStreetMap + Ministry of Transport", url: "https://www.openstreetmap.org/relation/13186211",
    howToRefreshEn: "Fares: Admin → Fares → Shared ticket fares (monorail). Stations: Admin → Routes → MR.",
  },
  {
    id: "brt-lrt",
    titleEn: "BRT and LRT (information only)", titleAr: "الأتوبيس الترددي والقطار الخفيف (معلومات فقط)",
    asOfEn: "BRT phase 2 opened 26 Sep 2026; LRT hours from 29 Oct 2026", asOfAr: "المرحلة الثانية للترددي ٢٦ سبتمبر ٢٠٢٦؛ مواعيد الخفيف من ٢٩ أكتوبر ٢٠٢٦",
    verifiedOn: "2026-11-11", checkEveryDays: 30,
    source: "Ministry of Transport (Ahram Online)", url: "https://english.ahram.org.eg/News/577596.aspx",
    howToRefreshEn: "Add as routes once station order and locations are published (Admin → Routes → draw on map).",
  },
];

export type FreshnessStatus = "current" | "due" | "newer_available";

const DAY_MS = 86_400_000;

export function dueDate(source: DataSource, lastChecked: string): string {
  const byInterval = new Date(Date.parse(lastChecked) + source.checkEveryDays * DAY_MS).toISOString().slice(0, 10);
  return source.recheckBy && source.recheckBy < byInterval ? source.recheckBy : byInterval;
}

export function statusOf(source: DataSource, lastChecked: string, today: string, flagged: boolean): FreshnessStatus {
  if (flagged) return "newer_available";
  return today >= dueDate(source, lastChecked) ? "due" : "current";
}
