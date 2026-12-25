import { getDb } from "@/lib/db";

export interface PlaceResult {
  id: string;
  nameEn: string;
  nameAr: string;
  lat: number;
  lng: number;
  kind: "place" | "station" | "osm";
}

const PHOTON_URL = "https://photon.komoot.io/api/";
const PHOTON_TIMEOUT_MS = 4000;
// Greater Cairo bounding box: west, south, east, north
const CAIRO_BBOX = "30.85,29.75,31.80,30.35";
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
const OSM_CACHE_MAX = 2000;

interface PhotonProps { osm_type: string; osm_id: number; name?: string; street?: string; district?: string; city?: string; countrycode?: string }
interface PhotonFeature { properties: PhotonProps; geometry: { coordinates: [number, number] } }

/** Photon is OpenStreetMap search built for typeahead; Nominatim's public server forbids autocomplete. */
async function photonSearch(q: string): Promise<PlaceResult[]> {
  const key = q.toLowerCase();
  const hit = osmCache.get(key);
  if (hit) return hit;
  const url = new URL(PHOTON_URL);
  url.search = new URLSearchParams({ q, bbox: CAIRO_BBOX, lat: "30.0444", lon: "31.2357", limit: "6" }).toString();
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "WASALNY/1.0 (+https://wasalny-delta.vercel.app)" },
      signal: AbortSignal.timeout(PHOTON_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`Photon HTTP ${res.status}`);
    const { features } = (await res.json()) as { features: PhotonFeature[] };
    const results = features
      .filter((f) => f.properties.countrycode === "EG" && (f.properties.name || f.properties.street))
      .map((f): PlaceResult => {
        const p = f.properties;
        const name = p.name ?? p.street!;
        const area = [p.district, p.city].find((a) => a && a !== name);
        const label = area ? `${name}، ${area}` : name;
        return { id: `o${p.osm_type}${p.osm_id}`, nameEn: label, nameAr: label, lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0], kind: "osm" };
      });
    if (osmCache.size >= OSM_CACHE_MAX) osmCache.clear();
    osmCache.set(key, results);
    return results;
  } catch (err) {
    console.warn("[wasalny] place lookup failed", err);
    return [];
  }
}

/** Local places and stations first; OpenStreetMap only when we have few local matches. */
export async function searchPlaces(q: string): Promise<PlaceResult[]> {
  const local = await localSearch(q);
  if (local.length >= 4) return local;
  return [...local, ...(await photonSearch(q))];
}
