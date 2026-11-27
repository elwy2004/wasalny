import type { Db } from "./index";

/**
 * Official timetable and network facts found on 2026-11-11.
 * Hours: Ministry of Transport schedule for the switch to standard time, effective 29 Oct 2026
 * (https://english.ahram.org.eg/NewsContentP/1/581160/Egypt/Egypt-announces-metro,-LRT-and-monorail-schedules-.aspx).
 */
const SCHEDULE_URL = "https://english.ahram.org.eg/NewsContentP/1/581160/Egypt/Egypt-announces-metro,-LRT-and-monorail-schedules-.aspx";
const CHECKED = "2026-11-11";

/** First and last departures per metro line (the earliest first / latest last across both directions). */
const METRO_HOURS: readonly [string, string, string][] = [
  ["M1", "05:15", "23:40"],
  ["M2", "05:15", "00:05"],
  ["M3A", "05:15", "23:55"],
  ["M3B", "05:15", "23:52"],
];

interface Note {
  type: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  url: string;
  status: "verified" | "unverified";
}

const NOTES: readonly Note[] = [
  {
    type: "monorail",
    titleEn: "East Nile Monorail",
    titleAr: "مونوريل شرق النيل",
    bodyEn: "The full line runs from Cairo Stadium (walk to Stadium metro, Line 3) to Justice City in the New Administrative Capital, 22 stations. Daily 6:00 am, last trains 7:50 pm (schedule from 29 Oct 2026). Fares: up to 5 stations 20 EGP, 10 stations 40, 15 stations 55, full line 80 (50% off for over-60s and passengers with disabilities). Used in journey planning.",
    bodyAr: "يعمل الخط كاملًا من استاد القاهرة (مشي إلى محطة مترو الاستاد بالخط الثالث) حتى مدينة العدالة بالعاصمة الإدارية، ٢٢ محطة. يوميًا من ٦ صباحًا وآخر قطار ٧:٥٠ مساءً (مواعيد ٢٩ أكتوبر ٢٠٢٦). الأسعار: حتى ٥ محطات ٢٠ جنيه، ١٠ محطات ٤٠، ١٥ محطة ٥٥، الخط كامل ٨٠ (خصم ٥٠٪ لكبار السن وذوي الهمم). مستخدم في تخطيط الرحلات.",
    url: SCHEDULE_URL,
    status: "verified",
  },
  {
    type: "lrt",
    titleEn: "LRT (Light Rail Transit)",
    titleAr: "القطار الكهربائي الخفيف LRT",
    bodyEn: "Runs from Adly Mansour (Metro Line 3) to Arts and Culture City, with branches to Badr and New Obour. From 29 Oct 2026: first trains 6:00 am; last trains around 11:20–11:47 pm depending on the branch. Current fares could not be confirmed, so the LRT is not yet used in journey planning.",
    bodyAr: "يعمل من عدلي منصور (الخط الثالث للمترو) حتى مدينة الفنون والثقافة، مع فروع إلى بدر والعبور الجديدة. من ٢٩ أكتوبر ٢٠٢٦: أول قطار ٦ صباحًا، وآخر قطار بين ١١:٢٠ و١١:٤٧ مساءً حسب الفرع. لم نتمكن من تأكيد الأسعار الحالية، لذلك لا يُستخدم بعد في تخطيط الرحلات.",
    url: SCHEDULE_URL,
    status: "verified",
  },
  {
    type: "brt",
    titleEn: "Ring Road BRT",
    titleAr: "الأتوبيس الترددي BRT على الطريق الدائري",
    bodyEn: "Phase 2 opened on 26 Sept 2026: the BRT now runs about 75 km along the Ring Road from the Alexandria Agricultural Road junction to Sun Capital, with interchanges at El-Moshir Tantawy (monorail), Zahraa (Metro Line 1) and El-Bahr El-Azam (near El-Mounib, Line 2). Fares are distance-based, from 5 EGP (1–4 stations) to 35 EGP (27–30 stations). Station order and locations have not been published as data yet, so the BRT is not used in journey planning.",
    bodyAr: "بدأت المرحلة الثانية في ٢٦ سبتمبر ٢٠٢٦: يعمل الأتوبيس الترددي على حوالي ٧٥ كم من الطريق الدائري من تقاطع الطريق الزراعي حتى صن كابيتال، مع تبادل في المشير طنطاوي (المونوريل) والزهراء (الخط الأول) والبحر الأعظم (قرب المنيب، الخط الثاني). الأسعار حسب المسافة من ٥ جنيه (١–٤ محطات) حتى ٣٥ جنيه (٢٧–٣٠ محطة). لم يُنشر ترتيب المحطات ومواقعها كبيانات بعد، لذلك لا يُستخدم في تخطيط الرحلات.",
    url: "https://english.ahram.org.eg/News/577596.aspx",
    status: "verified",
  },
];

export const NETWORK_UPDATES_2026_11_11 = [
  {
    name: "2026-11-11-official-hours",
    up: async (db: Db): Promise<void> => {
      for (const [id, first, last] of METRO_HOURS) {
        await db.run(
          "UPDATE routes SET operating_hours = ?, hours_status = 'verified', last_verified = ?, updated_at = now() WHERE id = ?",
          `${first}–${last}`, CHECKED, id,
        );
        await db.run(
          "UPDATE schedules SET first_departure = ?, last_departure = ?, verification_status = 'verified' WHERE route_id = ?",
          first, last, id,
        );
      }
      for (const n of NOTES) {
        await db.run("DELETE FROM mode_notes WHERE type_code = ?", n.type);
        await db.run(
          `INSERT INTO mode_notes (type_code, title_en, title_ar, body_en, body_ar, source_url, verification_status, last_verified)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          n.type, n.titleEn, n.titleAr, n.bodyEn, n.bodyAr, n.url, n.status, CHECKED,
        );
      }
    },
  },
] as const;
