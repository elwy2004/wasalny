// Embedded so serverless bundles carry it without file tracing.
export const SCHEMA_SQL = `
-- WASALNY schema (PostgreSQL; PGlite locally, Neon in production).
-- Coordinates are plain lat/lng columns; with PostGIS these become a
-- geography(Point) column with a GiST index and nearby search uses ST_DWithin.

CREATE TABLE IF NOT EXISTS app_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS governorates (
  id INTEGER PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cities (
  id INTEGER PRIMARY KEY,
  governorate_id INTEGER NOT NULL REFERENCES governorates(id),
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS transport_types (
  code TEXT PRIMARY KEY,            -- metro, microbus, bus, brt, lrt, monorail, train, walk
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  color TEXT NOT NULL,
  avg_speed_kmh DOUBLE PRECISION NOT NULL,  -- used for time estimates when no schedule exists
  avg_wait_min DOUBLE PRECISION NOT NULL,
  routable INTEGER NOT NULL DEFAULT 1
);

-- Stations and stops share one table; kind distinguishes them.
CREATE TABLE IF NOT EXISTS stations (
  id TEXT PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('station', 'stop', 'hub')),
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  city_id INTEGER REFERENCES cities(id),
  wheelchair TEXT NOT NULL DEFAULT 'unknown' CHECK (wheelchair IN ('yes', 'no', 'limited', 'unknown')),
  opened_on TEXT,
  data_source TEXT NOT NULL,
  verification_status TEXT NOT NULL CHECK (verification_status IN ('verified', 'community', 'estimated', 'unverified')),
  last_verified TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_stations_latlng ON stations(lat, lng);

CREATE TABLE IF NOT EXISTS routes (
  id TEXT PRIMARY KEY,
  type_code TEXT NOT NULL REFERENCES transport_types(code),
  ref TEXT,                          -- line number / bus number
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  color TEXT,
  fare_group TEXT,                   -- routes in the same group share one ticket (e.g. all metro lines)
  operating_hours TEXT,
  hours_status TEXT NOT NULL DEFAULT 'estimated',
  data_source TEXT NOT NULL,
  verification_status TEXT NOT NULL CHECK (verification_status IN ('verified', 'community', 'estimated', 'unverified')),
  last_verified TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  active INTEGER NOT NULL DEFAULT 1,
  women_only_car INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_routes_type ON routes(type_code);
-- Added 2026-11-04 for surveyed routes (Transport for Cairo import).
ALTER TABLE routes ADD COLUMN IF NOT EXISTS one_way INTEGER NOT NULL DEFAULT 0;
ALTER TABLE routes ADD COLUMN IF NOT EXISTS speed_kmh DOUBLE PRECISION;
ALTER TABLE routes ADD COLUMN IF NOT EXISTS vehicle_en TEXT;
ALTER TABLE routes ADD COLUMN IF NOT EXISTS vehicle_ar TEXT;

CREATE TABLE IF NOT EXISTS route_stops (
  route_id TEXT NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  seq INTEGER NOT NULL,
  station_id TEXT NOT NULL REFERENCES stations(id),
  PRIMARY KEY (route_id, seq)
);
CREATE INDEX IF NOT EXISTS idx_route_stops_station ON route_stops(station_id);

-- fare rules: 'bands' = [{maxStops, fare}], 'flat' = {fare}
CREATE TABLE IF NOT EXISTS fares (
  id SERIAL PRIMARY KEY,
  fare_group TEXT NOT NULL UNIQUE,
  rule_type TEXT NOT NULL CHECK (rule_type IN ('bands', 'flat')),
  rule_json TEXT NOT NULL,
  currency TEXT NOT NULL DEFAULT 'EGP',
  effective_from TEXT,
  data_source TEXT NOT NULL,
  source_url TEXT,
  verification_status TEXT NOT NULL CHECK (verification_status IN ('verified', 'community', 'estimated', 'unverified')),
  last_verified TEXT,
  is_demo INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS schedules (
  id SERIAL PRIMARY KEY,
  route_id TEXT NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  day_type TEXT NOT NULL DEFAULT 'all',
  first_departure TEXT,
  last_departure TEXT,
  headway_min DOUBLE PRECISION,
  verification_status TEXT NOT NULL DEFAULT 'estimated'
);

-- Fixed information about modes we cannot route yet (no stop geometry).
CREATE TABLE IF NOT EXISTS mode_notes (
  id SERIAL PRIMARY KEY,
  type_code TEXT NOT NULL REFERENCES transport_types(code),
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  body_en TEXT NOT NULL,
  body_ar TEXT NOT NULL,
  source_url TEXT,
  verification_status TEXT NOT NULL,
  last_verified TEXT
);

CREATE TABLE IF NOT EXISTS places (
  id SERIAL PRIMARY KEY,
  name_en TEXT NOT NULL,
  name_ar TEXT NOT NULL,
  aliases TEXT NOT NULL DEFAULT '',
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL,
  category TEXT NOT NULL DEFAULT 'area'
);

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  locale TEXT NOT NULL DEFAULT 'ar',
  notify_disruptions INTEGER NOT NULL DEFAULT 1,
  prefs_json TEXT NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS saved_locations (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  name TEXT NOT NULL,
  lat DOUBLE PRECISION NOT NULL,
  lng DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS favorite_routes (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_name TEXT NOT NULL, from_lat DOUBLE PRECISION NOT NULL, from_lng DOUBLE PRECISION NOT NULL,
  to_name TEXT NOT NULL, to_lat DOUBLE PRECISION NOT NULL, to_lng DOUBLE PRECISION NOT NULL,
  summary TEXT NOT NULL,
  journey_json TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS journey_history (
  id SERIAL PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  from_name TEXT NOT NULL, from_lat DOUBLE PRECISION NOT NULL, from_lng DOUBLE PRECISION NOT NULL,
  to_name TEXT NOT NULL, to_lat DOUBLE PRECISION NOT NULL, to_lng DOUBLE PRECISION NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_history_user ON journey_history(user_id, created_at);

-- Anonymous search log for analytics (no user id).
CREATE TABLE IF NOT EXISTS search_logs (
  id SERIAL PRIMARY KEY,
  from_name TEXT NOT NULL,
  to_name TEXT NOT NULL,
  result_count INTEGER NOT NULL,
  modes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_search_logs_created ON search_logs(created_at);

-- Reports of wrong info AND community contributions (new routes / fares).
CREATE TABLE IF NOT EXISTS user_reports (
  id SERIAL PRIMARY KEY,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('wrong_info', 'fare_update', 'new_route', 'disruption', 'other')),
  route_id TEXT REFERENCES routes(id) ON DELETE SET NULL,
  station_id TEXT REFERENCES stations(id) ON DELETE SET NULL,
  message TEXT NOT NULL,
  payload_json TEXT NOT NULL DEFAULT '{}',
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'rejected')),
  admin_note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_reports_status ON user_reports(status, created_at);

-- Rider status taps ("crowded", "delayed"...). Shown for a short window, never reviewed.
CREATE TABLE IF NOT EXISTS live_reports (
  id SERIAL PRIMARY KEY,
  route_id TEXT NOT NULL REFERENCES routes(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('crowded', 'delayed', 'not_running', 'ok')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_live_reports_route ON live_reports(route_id, created_at);

-- Service alerts published by admins; surfaced as in-app notifications.
CREATE TABLE IF NOT EXISTS alerts (
  id SERIAL PRIMARY KEY,
  route_id TEXT REFERENCES routes(id) ON DELETE CASCADE,
  title_en TEXT NOT NULL,
  title_ar TEXT NOT NULL,
  body_en TEXT NOT NULL DEFAULT '',
  body_ar TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
`;
