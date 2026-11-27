"""Convert Transport for Cairo's road-transport GTFS into data/tfc-gtfs.json.

Usage:  python3 -I scripts/import-tfc-gtfs.py <unzipped-gtfs-dir> <out.json> <source-url>

Each GTFS trip becomes one one-way WASALNY route (both directions are separate
trips in the feed). Keeps TfC's official Arabic translations, surveyed travel
times (as an average speed) and time-of-day headways.
"""
import csv
import json
import math
import re
import sys
from collections import defaultdict

ROAD_FACTOR = 1.3  # same distance model the planner uses for road vehicles
SPEED_RANGE = (4, 70)
BUS_AGENCIES = {"CTA", "CTA_M", "COOP", "MM", "GRN", "LTRA_M"}
GENERIC_REFS = {"Microbus", "Tomnaya", "Minibus", "Box", "Peugeot"}
REF_PREFIX = re.compile(r"^(CTA|Minibus|Green|Peugeot)\s+", re.I)  # keep "MM" so Mwasalat Misr M5 is not read as a metro line


def read(folder, name):
    with open(f"{folder}/{name}", encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


def haversine(a, b):
    r = 6371000
    p1, p2 = math.radians(a[0]), math.radians(b[0])
    dp, dl = p2 - p1, math.radians(b[1] - a[1])
    return 2 * r * math.asin(math.sqrt(math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2))


def seconds(t):
    h, m, s = map(int, t.split(":"))
    return h * 3600 + m * 60 + s


def minutes(t):
    return seconds(t) // 60


def main(folder, out_path, source_url):
    agencies = {a["agency_id"]: a for a in read(folder, "agency.txt")}
    routes = {r["route_id"]: r for r in read(folder, "routes.txt")}
    trips = read(folder, "trips.txt")
    stops = {s["stop_id"]: s for s in read(folder, "stops.txt")}
    feed = read(folder, "feed_info.txt")[0]

    ar = defaultdict(dict)
    for t in read(folder, "translations.txt"):
        if t["language"] == "ar":
            ar[(t["table_name"], t["field_name"])][t["field_value"]] = t["translation"]
    stop_ar = ar[("stops", "stop_name")]
    agency_ar = ar[("agency", "agency_name")]

    times = defaultdict(list)
    for st in read(folder, "stop_times.txt"):
        times[st["trip_id"]].append(st)
    freq = defaultdict(list)
    for f in read(folder, "frequencies.txt"):
        freq[f["trip_id"]].append(f)

    # Some routes list a weekday and a daily trip for the same direction: keep the longest per direction.
    best = {}
    for trip in trips:
        key = (trip["route_id"], trip["direction_id"] or "0")
        if key not in best or len(times[trip["trip_id"]]) > len(times[best[key]["trip_id"]]):
            best[key] = trip

    used, out_routes = set(), []
    for trip in best.values():
        route = routes.get(trip["route_id"])
        if not route or route["agency_id"] == "NAT":
            continue
        seq = sorted(times[trip["trip_id"]], key=lambda x: int(x["stop_sequence"]))
        ids = []
        for x in seq:
            if not ids or ids[-1] != x["stop_id"]:
                ids.append(x["stop_id"])
        if len(ids) < 2:
            continue
        pts = [(float(stops[i]["stop_lat"]), float(stops[i]["stop_lon"])) for i in ids]
        dist = sum(haversine(pts[i], pts[i + 1]) for i in range(len(pts) - 1))
        dur = seconds(seq[-1]["arrival_time"]) - seconds(seq[0]["departure_time"])
        speed = round(dist * ROAD_FACTOR / dur * 3.6, 1) if dur > 0 else None
        if speed is not None and not SPEED_RANGE[0] <= speed <= SPEED_RANGE[1]:
            speed = None
        windows = sorted(
            ({"start": minutes(f["start_time"]), "end": minutes(f["end_time"]), "headwayMin": round(int(f["headway_secs"]) / 60, 1)}
             for f in freq[trip["trip_id"]]),
            key=lambda w: w["start"],
        )
        agency = route["agency_id"]
        short = route["route_short_name"].strip()
        ref = None if short in GENERIC_REFS else REF_PREFIX.sub("", short) or None
        first, last = stops[ids[0]]["stop_name"].strip(), stops[ids[-1]]["stop_name"].strip()
        used.update(ids)
        out_routes.append({
            "id": f"TFC23-{trip['route_id']}-{trip['direction_id'] or '0'}",
            "routeKey": trip["route_id"],
            "agency": agency,
            "mode": "bus" if agency in BUS_AGENCIES else "microbus",
            "ref": ref,
            "en": f"{first} → {last}",
            "ar": f"من {stop_ar.get(first, first)} إلى {stop_ar.get(last, last)}",
            "longName": route["route_long_name"].strip(),
            "vehicleEn": agencies[agency]["agency_name"],
            "vehicleAr": agency_ar.get(agencies[agency]["agency_name"], agencies[agency]["agency_name"]),
            "speedKmh": speed,
            "headways": windows,
            "stops": [f"TFC23-{i}" for i in ids],
        })

    out_stops = [
        {"id": f"TFC23-{i}", "en": stops[i]["stop_name"].strip(), "ar": stop_ar.get(stops[i]["stop_name"], stops[i]["stop_name"]).strip(),
         "lat": round(float(stops[i]["stop_lat"]), 6), "lng": round(float(stops[i]["stop_lon"]), 6)}
        for i in sorted(used)
    ]
    meta = {
        "source": "Transport for Cairo, [Cairo] GTFS for Public Road-Transport (fieldwork 2019–2023)",
        "url": source_url,
        "feedVersion": feed.get("feed_version"),
        "feedValidity": f"{feed.get('feed_start_date')}–{feed.get('feed_end_date')}",
        "surveyed": "2019–2023",
        "license": "CC BY-NC-SA 2.0 (as listed by the Mobility Database mirror; the TfC portal lists no licence)",
        "attribution": "Transport for Cairo (TfC)",
    }
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump({"meta": meta, "stops": out_stops, "routes": out_routes}, f, ensure_ascii=False, separators=(",", ":"))
    print(f"{len(out_routes)} route-directions, {len(out_stops)} stops → {out_path}")


if __name__ == "__main__":
    main(*sys.argv[1:4])
