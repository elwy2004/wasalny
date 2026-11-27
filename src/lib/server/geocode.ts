import { getDb } from "@/lib/db";

export interface PlaceResult {
  id: string;
  nameEn: string;
  nameAr: string;
  lat: number;
  lng: number;
  kind: "place" | "station" | "osm";
}

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const NOMINATIM_TIMEOUT_MS = 4000;
// Greater Cairo bounding box: west, north, east, south
const CAIRO_VIEWBOX = "30.85,30.35,31.80,29.75";
const LOCAL_LIMIT = 8;

interface LocalRow { id: string | number; name_en: string; name_ar: string; lat: number; lng: number }

async function localSearch(q: string): Promise<PlaceResult[]> {
  const db = await getDb();
  const like = `%${q}%`;
  const places = (await db.all<LocalRow>(
    `SELECT id, name_en, name_ar, lat, lng FROM places
      WHERE name_en ILIKE ? OR name_ar ILIKE ? OR aliases ILIKE ? LIMIT ?`,
    like, like, like, LOCAL_LIMIT,
  )).map((p): PlaceResult => ({
    id: `p${p.id}`, nameEn: p.name_en, nameAr: p.name_ar, lat: p.lat, lng: p.lng, kind: "place",
  }));
  const stations = (await db.all<LocalRow>(
    `SELECT id, name_en, name_ar, lat, lng FROM stations
      WHERE kind = 'station' AND (name_en ILIKE ? OR name_ar ILIKE ?) LIMIT ?`,
    like, like, LOCAL_LIMIT,
  )).map((s): PlaceResult => ({
    id: `s${s.id}`, nameEn: `${s.name_en} (Metro)`, nameAr: `محطة ${s.name_ar}`, lat: s.lat, lng: s.lng, kind: "station",
  }));
  return [...places, ...stations];
}

const osmCache = new Map<string, PlaceResult[]>();

interface NominatimRow { place_id: number; display_name: string; lat: string; lon: string; namedetails?: Record<string, string> }

async function nominatimSearch(q: string): Promise<PlaceResult[]> {
  const key = q.toLowerCase();
  const hit = osmCache.get(key);
  if (hit) return hit;
  const url = new URL(NOMINATIM_URL);
  url.search = new URLSearchParams({
    q, format: "jsonv2", countrycodes: "eg", viewbox: CAIRO_VIEWBOX, bounded: "1", limit: "6", namedetails: "1",
  }).toString();
  const contact = process.env.NOMINATIM_CONTACT ? ` (${process.env.NOMINATIM_CONTACT})` : "";
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": `WASALNY/0.1${contact}`, "Accept-Language": "ar,en" },
      signal: AbortSignal.timeout(NOMINATIM_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Nominatim HTTP ${res.status}`);
    const rows = (await res.json()) as NominatimRow[];
    const results = rows.map((r): PlaceResult => {
      const short = r.display_name.split(",").slice(0, 2).join(",");
      return {
        id: `o${r.place_id}`,
        nameEn: r.namedetails?.["name:en"] ?? short,
        nameAr: r.namedetails?.["name:ar"] ?? r.namedetails?.name ?? short,
        lat: Number(r.lat), lng: Number(r.lon), kind: "osm",
      };
    });
    osmCache.set(key, results);
    return results;
  } catch (err) {
    console.warn("[wasalny] Nominatim lookup failed", err);
    return [];
  }
}

/** Local places and stations first; OpenStreetMap only when we have few local matches. */
export async function searchPlaces(q: string): Promise<PlaceResult[]> {
  const local = await localSearch(q);
  if (local.length >= 4) return local;
  return [...local, ...(await nominatimSearch(q))];
}
