import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { createClient } from "@supabase/supabase-js";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) {
      process.env[m[1]] = m[2].replace(/^['"]|['"]$/g, "");
    }
  }
}

loadEnvLocal();

const url = (
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL ||
  ""
).trim();
const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();

if (!url || !serviceKey) {
  console.error(
    "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.\nSee SUPABASE_SETUP.md for step-by-step instructions."
  );
  process.exit(1);
}

const fullTripStops = process.argv.includes("--with-trip-stops");
const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const db = new DatabaseSync(path.join(process.cwd(), "data", "bus-platform.db"));

async function upsertChunkWithRetry(table, chunk, conflictCol, retries = 3) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    const { error } = await supabase
      .from(table)
      .upsert(chunk, { onConflict: conflictCol });
    if (!error) return;
    if (attempt === retries) {
      throw new Error(`Failed uploading ${table}: ${error.message}`);
    }
    await new Promise((r) => setTimeout(r, 400 * attempt));
  }
}

async function upsertBatched(
  table,
  rows,
  conflictCol,
  batchSize = 1000,
  concurrency = 4,
  quiet = false
) {
  if (rows.length === 0) return;
  if (!quiet) console.log(`Uploading ${rows.length} rows -> ${table}...`);
  const chunks = [];
  for (let i = 0; i < rows.length; i += batchSize) {
    chunks.push(rows.slice(i, i + batchSize));
  }

  let uploaded = 0;
  for (let c = 0; c < chunks.length; c += concurrency) {
    const group = chunks.slice(c, c + concurrency);
    await Promise.all(
      group.map((chunk) => upsertChunkWithRetry(table, chunk, conflictCol))
    );
    uploaded += group.reduce((acc, g) => acc + g.length, 0);
    if (!quiet && (uploaded % 10000 === 0 || uploaded === rows.length)) {
      console.log(`  ${table}: ${uploaded}/${rows.length}`);
    }
  }
}

async function main() {
  const sources = db
    .prepare("SELECT * FROM sources")
    .all()
    .map((r) => ({
      source_id: r.source_id,
      name: r.name,
      source_type: r.source_type,
      authority_priority: r.authority_priority,
      verification_status: r.verification_status,
      freshness_threshold_hours: r.freshness_threshold_hours,
      updated_at: r.updated_at,
      retrieved_at: r.retrieved_at,
    }));
  await upsertBatched("sources", sources, "source_id");

  const calendars = db
    .prepare("SELECT * FROM calendars")
    .all()
    .map((r) => ({
      calendar_id: r.calendar_id,
      label: r.label,
      days_of_week_json: JSON.parse(r.days_of_week_json),
      start_date: r.start_date,
      end_date: r.end_date,
      excluded_dates_json: JSON.parse(r.excluded_dates_json),
      added_dates_json: JSON.parse(r.added_dates_json),
    }));
  await upsertBatched("calendars", calendars, "calendar_id");

  const stops = db
    .prepare("SELECT * FROM stops")
    .all()
    .map((r) => ({
      stop_id: r.stop_id,
      name: r.name,
      town: r.town,
      district: r.district,
      aliases_json: JSON.parse(r.aliases_json),
      landmark: r.landmark,
      lat: r.lat,
      lng: r.lng,
      is_active: Boolean(r.is_active),
    }));
  await upsertBatched("stops", stops, "stop_id", 1000, 4);

  const routes = db
    .prepare("SELECT * FROM routes")
    .all()
    .map((r) => ({
      route_id: r.route_id,
      route_code: r.route_code,
      name: r.name,
      operator: r.operator,
      service_type: r.service_type,
      direction_label: r.direction_label,
      is_active: Boolean(r.is_active),
      source_id: r.source_id,
      updated_at: r.updated_at,
      version: r.version,
    }));
  await upsertBatched("routes", routes, "route_id", 1000, 4);

  // Stream trips using rowid cursor pagination
  const totalTrips = db.prepare("SELECT COUNT(*) AS c FROM trips").get().c;
  console.log(`Uploading ${totalTrips} rows -> trips...`);
  let lastTripRowId = 0;
  let syncedTrips = 0;
  while (true) {
    const rows = db
      .prepare(
        "SELECT rowid AS rid, * FROM trips WHERE rowid > ? ORDER BY rowid ASC LIMIT 8000"
      )
      .all(lastTripRowId);
    if (rows.length === 0) break;
    lastTripRowId = rows[rows.length - 1].rid;
    const mapped = rows.map((r) => ({
      trip_id: r.trip_id,
      route_id: r.route_id,
      calendar_id: r.calendar_id,
      headsign: r.headsign,
      departure_time: r.departure_time,
      arrival_time: r.arrival_time,
      crosses_midnight: Boolean(r.crosses_midnight),
      source_id: r.source_id,
      updated_at: r.updated_at,
      is_active: Boolean(r.is_active),
      conflicting_source_note: r.conflicting_source_note,
    }));
    await upsertBatched("trips", mapped, "trip_id", 1000, 4, true);
    syncedTrips += mapped.length;
    console.log(`  trips: ${syncedTrips}/${totalTrips}`);
  }

  // Sync trip_stops: either ALL (with --with-trip-stops) or one canonical trip per route (free-tier safe)
  if (fullTripStops) {
    const totalTs = db.prepare("SELECT COUNT(*) AS c FROM trip_stops").get().c;
    console.log(`Uploading all ${totalTs} rows -> trip_stops...`);
    let lastTsRowId = 0;
    let syncedTs = 0;
    while (true) {
      const rows = db
        .prepare(
          "SELECT rowid AS rid, * FROM trip_stops WHERE rowid > ? ORDER BY rowid ASC LIMIT 12000"
        )
        .all(lastTsRowId);
      if (rows.length === 0) break;
      lastTsRowId = rows[rows.length - 1].rid;
      const mapped = rows.map((r) => ({
        trip_id: r.trip_id,
        stop_id: r.stop_id,
        stop_sequence: r.stop_sequence,
        scheduled_arrival: r.scheduled_arrival,
        scheduled_departure: r.scheduled_departure,
        day_offset: r.day_offset,
        timing_reliable: Boolean(r.timing_reliable),
      }));
      await upsertBatched(
        "trip_stops",
        mapped,
        "trip_id,stop_sequence",
        1000,
        4,
        true
      );
      syncedTs += mapped.length;
      if (syncedTs % 60000 === 0 || syncedTs === totalTs) {
        console.log(`  trip_stops: ${syncedTs}/${totalTs}`);
      }
    }
  } else {
    console.log(
      "Uploading canonical route stop sequences -> trip_stops (pass --with-trip-stops for all 2.69M rows)..."
    );
    const canonicalRows = db
      .prepare(
        `SELECT ts.*
         FROM trip_stops ts
         WHERE ts.trip_id IN (SELECT MIN(trip_id) FROM trips GROUP BY route_id)`
      )
      .all()
      .map((r) => ({
        trip_id: r.trip_id,
        stop_id: r.stop_id,
        stop_sequence: r.stop_sequence,
        scheduled_arrival: r.scheduled_arrival,
        scheduled_departure: r.scheduled_departure,
        day_offset: r.day_offset,
        timing_reliable: Boolean(r.timing_reliable),
      }));
    await upsertBatched(
      "trip_stops",
      canonicalRows,
      "trip_id,stop_sequence",
      1000,
      4
    );
  }

  const reports = db
    .prepare("SELECT * FROM bus_reports")
    .all()
    .map((r) => ({
      report_id: r.report_id,
      category: r.category,
      district: r.district,
      route_id: r.route_id,
      trip_id: r.trip_id,
      bus_number: r.bus_number,
      origin_name: r.origin_name,
      destination_name: r.destination_name,
      stops_text: r.stops_text,
      expected_time: r.expected_time,
      reporter_name: r.reporter_name,
      reporter_note: r.reporter_note,
      status: r.status,
      admin_note: r.admin_note,
      admin_user: r.admin_user,
      created_at: r.created_at,
      updated_at: r.updated_at,
    }));
  if (reports.length > 0) {
    await upsertBatched("bus_reports", reports, "report_id");
  }

  console.log("Supabase sync completed cleanly!");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
