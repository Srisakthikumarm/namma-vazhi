-- Tamil Nadu Bus Intelligence ("Namma Vazhi") — Supabase Postgres Schema
-- Run this inside Supabase SQL Editor (Dashboard -> SQL Editor -> New Query)

CREATE TABLE IF NOT EXISTS sources (
  source_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  source_type TEXT NOT NULL,
  authority_priority INTEGER NOT NULL,
  verification_status TEXT NOT NULL,
  freshness_threshold_hours INTEGER NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL,
  retrieved_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS stops (
  stop_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  town TEXT NOT NULL,
  district TEXT NOT NULL,
  aliases_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  landmark TEXT,
  lat DOUBLE PRECISION,
  lng DOUBLE PRECISION,
  is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS calendars (
  calendar_id TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  days_of_week_json JSONB NOT NULL DEFAULT '[0,1,2,3,4,5,6]'::jsonb,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  excluded_dates_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  added_dates_json JSONB NOT NULL DEFAULT '[]'::jsonb
);

CREATE TABLE IF NOT EXISTS routes (
  route_id TEXT PRIMARY KEY,
  route_code TEXT NOT NULL,
  name TEXT NOT NULL,
  operator TEXT NOT NULL,
  service_type TEXT NOT NULL,
  direction_label TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  source_id TEXT NOT NULL REFERENCES sources(source_id),
  updated_at TIMESTAMPTZ NOT NULL,
  version INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS trips (
  trip_id TEXT PRIMARY KEY,
  route_id TEXT NOT NULL REFERENCES routes(route_id) ON DELETE CASCADE,
  calendar_id TEXT NOT NULL REFERENCES calendars(calendar_id),
  headsign TEXT NOT NULL,
  departure_time TEXT NOT NULL,
  arrival_time TEXT NOT NULL,
  crosses_midnight BOOLEAN NOT NULL DEFAULT FALSE,
  source_id TEXT NOT NULL REFERENCES sources(source_id),
  updated_at TIMESTAMPTZ NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  conflicting_source_note TEXT
);

CREATE TABLE IF NOT EXISTS trip_stops (
  trip_id TEXT NOT NULL REFERENCES trips(trip_id) ON DELETE CASCADE,
  stop_id TEXT NOT NULL REFERENCES stops(stop_id),
  stop_sequence INTEGER NOT NULL,
  scheduled_arrival TEXT,
  scheduled_departure TEXT,
  day_offset INTEGER NOT NULL DEFAULT 0,
  timing_reliable BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (trip_id, stop_sequence)
);

CREATE TABLE IF NOT EXISTS bus_reports (
  report_id TEXT PRIMARY KEY,
  category TEXT NOT NULL CHECK (category IN ('bus_not_coming', 'wrong_bus_number', 'wrong_route_or_stop', 'wrong_timing', 'new_bus_route')),
  district TEXT NOT NULL,
  route_id TEXT,
  trip_id TEXT,
  bus_number TEXT,
  origin_name TEXT,
  destination_name TEXT,
  stops_text TEXT,
  expected_time TEXT,
  reporter_name TEXT NOT NULL DEFAULT 'Commuter',
  reporter_note TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'updated', 'wrong', 'deleted')),
  admin_note TEXT,
  admin_user TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS admin_users (
  login_id TEXT PRIMARY KEY,
  display_name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'admin',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_log (
  audit_id TEXT PRIMARY KEY,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  action TEXT NOT NULL,
  editor TEXT NOT NULL,
  source_id TEXT NOT NULL,
  summary TEXT NOT NULL,
  before_json TEXT,
  after_json TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexes for fast regional search and spatial lookup
CREATE INDEX IF NOT EXISTS idx_stops_district_name ON stops (district, name);
CREATE INDEX IF NOT EXISTS idx_stops_lat_lng ON stops (lat, lng);
CREATE INDEX IF NOT EXISTS idx_routes_code ON routes (route_code);
CREATE INDEX IF NOT EXISTS idx_trips_route ON trips (route_id);
CREATE INDEX IF NOT EXISTS idx_trip_stops_stop_trip ON trip_stops (stop_id, trip_id, stop_sequence);
CREATE INDEX IF NOT EXISTS idx_bus_reports_status_created ON bus_reports (status, created_at DESC);

-- Enable Row Level Security (RLS)
ALTER TABLE sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE calendars ENABLE ROW LEVEL SECURITY;
ALTER TABLE routes ENABLE ROW LEVEL SECURITY;
ALTER TABLE trips ENABLE ROW LEVEL SECURITY;
ALTER TABLE trip_stops ENABLE ROW LEVEL SECURITY;
ALTER TABLE bus_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE admin_users ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_log ENABLE ROW LEVEL SECURITY;

-- Public read access for transit schedules + validated public submit for commuter reports
-- (Service role key used by Next.js server routes bypasses RLS cleanly for Admin operations)
CREATE POLICY "Public read stops" ON stops FOR SELECT TO anon, authenticated USING (is_active = TRUE);
CREATE POLICY "Public read routes" ON routes FOR SELECT TO anon, authenticated USING (is_active = TRUE);
CREATE POLICY "Public read trips" ON trips FOR SELECT TO anon, authenticated USING (is_active = TRUE);
CREATE POLICY "Public read trip_stops" ON trip_stops FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "Public read calendars" ON calendars FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "Public read sources" ON sources FOR SELECT TO anon, authenticated USING (TRUE);
CREATE POLICY "Public submit bus_reports" ON bus_reports FOR INSERT TO anon, authenticated WITH CHECK (LENGTH(TRIM(reporter_note)) > 0 AND LENGTH(TRIM(district)) > 0);
