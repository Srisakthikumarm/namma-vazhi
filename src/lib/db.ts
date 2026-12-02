import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { buildPilotSeedData } from "./seed-data";
import type {
  AuditEntry,
  BusReport,
  BusReportCategory,
  BusReportInput,
  BusReportStatus,
  BusRoute,
  BusTrip,
  ServiceCalendar,
  SourceRecord,
  StopLocation,
  TripStop,
  TripStopWithMeta,
} from "./types";

const DEFAULT_DB_PATH = path.join(process.cwd(), "data", "bus-platform.db");

export function hasLocalSqliteDb(): boolean {
  return fs.existsSync(DEFAULT_DB_PATH);
}

export class BusDatabase {
  public readonly db: DatabaseSync;

  constructor(dbPath: string = DEFAULT_DB_PATH, seedNow = new Date()) {
    if (dbPath !== ":memory:") {
      fs.mkdirSync(path.dirname(dbPath), { recursive: true });
    }
    this.db = new DatabaseSync(dbPath);
    this.db.exec("PRAGMA foreign_keys = ON;");
    this.migrate();
    this.seedIfEmpty(seedNow);
  }

  private migrate(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS sources (
        source_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        source_type TEXT NOT NULL,
        authority_priority INTEGER NOT NULL,
        verification_status TEXT NOT NULL,
        freshness_threshold_hours INTEGER NOT NULL,
        updated_at TEXT NOT NULL,
        retrieved_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS stops (
        stop_id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        town TEXT NOT NULL,
        district TEXT NOT NULL,
        aliases_json TEXT NOT NULL,
        landmark TEXT,
        lat REAL,
        lng REAL,
        is_active INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS calendars (
        calendar_id TEXT PRIMARY KEY,
        label TEXT NOT NULL,
        days_of_week_json TEXT NOT NULL,
        start_date TEXT NOT NULL,
        end_date TEXT NOT NULL,
        excluded_dates_json TEXT NOT NULL,
        added_dates_json TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS routes (
        route_id TEXT PRIMARY KEY,
        route_code TEXT NOT NULL,
        name TEXT NOT NULL,
        operator TEXT NOT NULL,
        service_type TEXT NOT NULL,
        direction_label TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        source_id TEXT NOT NULL REFERENCES sources(source_id),
        updated_at TEXT NOT NULL,
        version INTEGER NOT NULL DEFAULT 1
      );

      CREATE TABLE IF NOT EXISTS trips (
        trip_id TEXT PRIMARY KEY,
        route_id TEXT NOT NULL REFERENCES routes(route_id),
        calendar_id TEXT NOT NULL REFERENCES calendars(calendar_id),
        headsign TEXT NOT NULL,
        departure_time TEXT NOT NULL,
        arrival_time TEXT NOT NULL,
        crosses_midnight INTEGER NOT NULL DEFAULT 0,
        source_id TEXT NOT NULL REFERENCES sources(source_id),
        updated_at TEXT NOT NULL,
        is_active INTEGER NOT NULL DEFAULT 1,
        conflicting_source_note TEXT
      );

      CREATE TABLE IF NOT EXISTS trip_stops (
        trip_id TEXT NOT NULL REFERENCES trips(trip_id) ON DELETE CASCADE,
        stop_id TEXT NOT NULL REFERENCES stops(stop_id),
        stop_sequence INTEGER NOT NULL,
        scheduled_arrival TEXT,
        scheduled_departure TEXT,
        day_offset INTEGER NOT NULL DEFAULT 0,
        timing_reliable INTEGER NOT NULL DEFAULT 1,
        PRIMARY KEY (trip_id, stop_sequence)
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
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS bus_reports (
        report_id TEXT PRIMARY KEY,
        category TEXT NOT NULL,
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
        status TEXT NOT NULL DEFAULT 'pending',
        admin_note TEXT,
        admin_user TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS admin_users (
        login_id TEXT PRIMARY KEY,
        display_name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL DEFAULT 'admin',
        is_active INTEGER NOT NULL DEFAULT 1,
        created_at TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_bus_reports_status_created ON bus_reports(status, created_at DESC);
    `);
  }

  private seedIfEmpty(now: Date): void {
    const row = this.db
      .prepare("SELECT COUNT(*) AS count FROM sources")
      .get() as { count: number };
    if (row.count > 0) return;

    const bundle = buildPilotSeedData(now);

    this.db.exec("BEGIN");
    try {
      const insertSource = this.db.prepare(`
        INSERT INTO sources (source_id, name, source_type, authority_priority, verification_status, freshness_threshold_hours, updated_at, retrieved_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const s of bundle.sources) {
        insertSource.run(
          s.sourceId,
          s.name,
          s.sourceType,
          s.authorityPriority,
          s.verificationStatus,
          s.freshnessThresholdHours,
          s.updatedAt,
          s.retrievedAt
        );
      }

      const insertStop = this.db.prepare(`
        INSERT INTO stops (stop_id, name, town, district, aliases_json, landmark, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      for (const st of bundle.stops) {
        insertStop.run(
          st.stopId,
          st.name,
          st.town,
          st.district,
          JSON.stringify(st.aliases),
          st.landmark ?? null,
          st.isActive ? 1 : 0
        );
      }

      const insertCal = this.db.prepare(`
        INSERT INTO calendars (calendar_id, label, days_of_week_json, start_date, end_date, excluded_dates_json, added_dates_json)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      for (const c of bundle.calendars) {
        insertCal.run(
          c.calendarId,
          c.label,
          JSON.stringify(c.daysOfWeek),
          c.startDate,
          c.endDate,
          JSON.stringify(c.excludedDates),
          JSON.stringify(c.addedDates)
        );
      }

      const insertRoute = this.db.prepare(`
        INSERT INTO routes (route_id, route_code, name, operator, service_type, direction_label, is_active, source_id, updated_at, version)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const r of bundle.routes) {
        insertRoute.run(
          r.routeId,
          r.routeCode,
          r.name,
          r.operator,
          r.serviceType,
          r.directionLabel,
          r.isActive ? 1 : 0,
          r.sourceId,
          r.updatedAt,
          r.version
        );
      }

      const insertTrip = this.db.prepare(`
        INSERT INTO trips (trip_id, route_id, calendar_id, headsign, departure_time, arrival_time, crosses_midnight, source_id, updated_at, is_active, conflicting_source_note)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const t of bundle.trips) {
        insertTrip.run(
          t.tripId,
          t.routeId,
          t.calendarId,
          t.headsign,
          t.departureTime,
          t.arrivalTime,
          t.crossesMidnight ? 1 : 0,
          t.sourceId,
          t.updatedAt,
          t.isActive ? 1 : 0,
          t.conflictingSourceNote ?? null
        );
      }

      const insertTripStop = this.db.prepare(`
        INSERT INTO trip_stops (trip_id, stop_id, stop_sequence, scheduled_arrival, scheduled_departure, day_offset, timing_reliable)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      for (const ts of bundle.tripStops) {
        insertTripStop.run(
          ts.tripId,
          ts.stopId,
          ts.stopSequence,
          ts.scheduledArrival,
          ts.scheduledDeparture,
          ts.dayOffset,
          ts.timingReliable ? 1 : 0
        );
      }

      const insertAudit = this.db.prepare(`
        INSERT INTO audit_log (audit_id, entity_type, entity_id, action, editor, source_id, summary, before_json, after_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const a of bundle.audits) {
        insertAudit.run(
          a.auditId,
          a.entityType,
          a.entityId,
          a.action,
          a.editor,
          a.sourceId,
          a.summary,
          a.beforeJson,
          a.afterJson,
          a.createdAt
        );
      }

      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
  }

  public getSources(): SourceRecord[] {
    const rows = this.db
      .prepare("SELECT * FROM sources ORDER BY authority_priority DESC")
      .all() as Record<string, unknown>[];
    return rows.map(mapSourceRow);
  }

  public getSourceById(sourceId: string): SourceRecord | null {
    const row = this.db
      .prepare("SELECT * FROM sources WHERE source_id = ?")
      .get(sourceId) as Record<string, unknown> | undefined;
    return row ? mapSourceRow(row) : null;
  }

  public getStops(includeInactive = false): StopLocation[] {
    const sql = includeInactive
      ? "SELECT * FROM stops ORDER BY town ASC, name ASC"
      : "SELECT * FROM stops WHERE is_active = 1 ORDER BY town ASC, name ASC";
    const rows = this.db.prepare(sql).all() as Record<string, unknown>[];
    return rows.map(mapStopRow);
  }

  public getStopById(stopId: string): StopLocation | null {
    const row = this.db
      .prepare("SELECT * FROM stops WHERE stop_id = ?")
      .get(stopId) as Record<string, unknown> | undefined;
    return row ? mapStopRow(row) : null;
  }

  public getCalendars(): ServiceCalendar[] {
    const rows = this.db
      .prepare("SELECT * FROM calendars ORDER BY calendar_id ASC")
      .all() as Record<string, unknown>[];
    return rows.map(mapCalendarRow);
  }

  public getCalendarById(calendarId: string): ServiceCalendar | null {
    const row = this.db
      .prepare("SELECT * FROM calendars WHERE calendar_id = ?")
      .get(calendarId) as Record<string, unknown> | undefined;
    return row ? mapCalendarRow(row) : null;
  }

  public getRoutes(includeInactive = false): BusRoute[] {
    const sql = includeInactive
      ? "SELECT * FROM routes ORDER BY route_code ASC, route_id ASC"
      : "SELECT * FROM routes WHERE is_active = 1 ORDER BY route_code ASC, route_id ASC";
    const rows = this.db.prepare(sql).all() as Record<string, unknown>[];
    return rows.map(mapRouteRow);
  }

  public getRouteById(routeId: string): BusRoute | null {
    const row = this.db
      .prepare("SELECT * FROM routes WHERE route_id = ?")
      .get(routeId) as Record<string, unknown> | undefined;
    return row ? mapRouteRow(row) : null;
  }

  public getTrips(includeInactive = false): BusTrip[] {
    const sql = includeInactive
      ? "SELECT * FROM trips ORDER BY departure_time ASC"
      : "SELECT * FROM trips WHERE is_active = 1 ORDER BY departure_time ASC";
    const rows = this.db.prepare(sql).all() as Record<string, unknown>[];
    return rows.map(mapTripRow);
  }

  public getTripById(tripId: string): BusTrip | null {
    const row = this.db
      .prepare("SELECT * FROM trips WHERE trip_id = ?")
      .get(tripId) as Record<string, unknown> | undefined;
    return row ? mapTripRow(row) : null;
  }

  public getTripStops(tripId: string): TripStopWithMeta[] {
    const rows = this.db
      .prepare(
        `
        SELECT ts.*, s.name AS stop_name, s.town AS stop_town, s.district AS stop_district,
               s.aliases_json AS stop_aliases_json, s.landmark AS stop_landmark,
               s.lat AS stop_lat, s.lng AS stop_lng, s.is_active AS stop_is_active
        FROM trip_stops ts
        JOIN stops s ON s.stop_id = ts.stop_id
        WHERE ts.trip_id = ?
        ORDER BY ts.stop_sequence ASC
      `
      )
      .all(tripId) as Record<string, unknown>[];

    return rows.map((row) => ({
      tripId: String(row.trip_id),
      stopId: String(row.stop_id),
      stopSequence: Number(row.stop_sequence),
      scheduledArrival: row.scheduled_arrival ? String(row.scheduled_arrival) : null,
      scheduledDeparture: row.scheduled_departure ? String(row.scheduled_departure) : null,
      dayOffset: Number(row.day_offset),
      timingReliable: Boolean(row.timing_reliable),
      stop: {
        stopId: String(row.stop_id),
        name: String(row.stop_name),
        town: String(row.stop_town),
        district: String(row.stop_district),
        aliases: JSON.parse(String(row.stop_aliases_json)) as string[],
        landmark: row.stop_landmark ? String(row.stop_landmark) : undefined,
        lat: row.stop_lat !== null && row.stop_lat !== undefined ? Number(row.stop_lat) : null,
        lng: row.stop_lng !== null && row.stop_lng !== undefined ? Number(row.stop_lng) : null,
        isActive: Boolean(row.stop_is_active),
      },
    }));
  }

  public searchStops(
    query: string,
    limit = 60,
    district?: string,
    preferDistrict?: string
  ): StopLocation[] {
    let q = query.trim();
    if (/\beroad\b/i.test(q)) {
      q = q.replace(/\beroad\b/gi, "Erode");
    }
    const normalizeDist = (val?: string) =>
      (val ?? "")
        .trim()
        .replace(/\s*\(.*?\)\s*/g, "")
        .replace(/\s*\/.*$/g, "")
        .trim();

    const normalizedDistrict = normalizeDist(district);
    const hasDistrictFilter =
      normalizedDistrict.length > 0 &&
      normalizedDistrict.toLowerCase() !== "all" &&
      normalizedDistrict.toLowerCase() !== "all districts";

    const normalizedPrefer = normalizeDist(preferDistrict);
    const hasPrefer =
      !hasDistrictFilter &&
      normalizedPrefer.length > 0 &&
      normalizedPrefer.toLowerCase() !== "all" &&
      normalizedPrefer.toLowerCase() !== "all districts";

    const districtClause = hasDistrictFilter ? " AND LOWER(district) = LOWER(?)" : "";
    const districtArgs: string[] = hasDistrictFilter ? [normalizedDistrict] : [];
    const preferOrderSql = hasPrefer
      ? "CASE WHEN LOWER(district) = LOWER(?) THEN 0 ELSE 1 END, "
      : "";
    const preferArgs: string[] = hasPrefer ? [normalizedPrefer] : [];
    const fetchLimit = Math.min(400, Math.max(limit * 4, 240));

    const hubOrderSql = `
      CASE WHEN stop_id LIKE 'TN-DIST-%' OR stop_id LIKE 'OS-HUB-%' THEN 0
           WHEN name LIKE '%Bus Stand%' OR name LIKE '%Bus Station%' OR name LIKE '%Terminus%' OR name LIKE '%CMBT%' OR name LIKE '%KCBT%' OR landmark LIKE '%Bus Stand%' OR landmark LIKE '%Bus Station%' OR landmark LIKE '%Hub%' THEN 1
           WHEN stop_id LIKE 'MTC-%' OR stop_id LIKE 'TTGL-%' THEN 2
           ELSE 3 END`;

    const dedupeStops = (rows: Record<string, unknown>[]): StopLocation[] => {
      const seen = new Set<string>();
      const out: StopLocation[] = [];
      for (const row of rows) {
        const mapped = mapStopRow(row);
        const key = `${mapped.name.trim().toLowerCase()}::${mapped.district.trim().toLowerCase()}`;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push(mapped);
        if (out.length >= limit) break;
      }
      return out;
    };

    if (!q) {
      const rows = this.db
        .prepare(
          `SELECT * FROM stops
           WHERE is_active = 1${districtClause}
           ORDER BY ${preferOrderSql}${hubOrderSql}, name ASC
           LIMIT ?`
        )
        .all(...districtArgs, ...preferArgs, fetchLimit) as Record<string, unknown>[];
      return dedupeStops(rows);
    }
    const tokens = q
      .split(/[\s·,()]+/)
      .map((t) => t.trim())
      .filter((t) => t.length >= 1)
      .slice(0, 4);

    if (tokens.length <= 1) {
      const like = `%${q}%`;
      const rows = this.db
        .prepare(
          `SELECT * FROM stops
           WHERE is_active = 1${districtClause}
             AND (name LIKE ? COLLATE NOCASE
               OR town LIKE ? COLLATE NOCASE
               OR district LIKE ? COLLATE NOCASE
               OR stop_id LIKE ? COLLATE NOCASE
               OR aliases_json LIKE ? COLLATE NOCASE)
           ORDER BY
             ${preferOrderSql}CASE WHEN LOWER(name) = LOWER(?) THEN 0
                  WHEN name LIKE ? COLLATE NOCASE THEN 1
                  WHEN town LIKE ? COLLATE NOCASE THEN 2
                  ELSE 3 END,
             ${hubOrderSql},
             name ASC
           LIMIT ?`
        )
        .all(...districtArgs, like, like, like, like, like, ...preferArgs, q, `${q}%`, `${q}%`, fetchLimit) as Record<string, unknown>[];
      return dedupeStops(rows);
    }

    const tokenClauses = tokens
      .map(
        () =>
          "(name LIKE ? COLLATE NOCASE OR town LIKE ? COLLATE NOCASE OR district LIKE ? COLLATE NOCASE OR aliases_json LIKE ? COLLATE NOCASE)"
      )
      .join(" AND ");
    const params: Array<string | number> = [...districtArgs];
    for (const tok of tokens) {
      const l = `%${tok}%`;
      params.push(l, l, l, l);
    }
    params.push(...preferArgs, `${tokens[0]}%`, fetchLimit);

    const rows = this.db
      .prepare(
        `SELECT * FROM stops
         WHERE is_active = 1${districtClause} AND ${tokenClauses}
         ORDER BY
           ${preferOrderSql}CASE WHEN name LIKE ? COLLATE NOCASE THEN 0 ELSE 1 END,
           ${hubOrderSql},
           name ASC
         LIMIT ?`
      )
      .all(...params) as Record<string, unknown>[];
    return dedupeStops(rows);
  }

  public hasAnyTripStops(stopIds: string[]): boolean {
    if (stopIds.length === 0) return false;
    const ph = stopIds.map(() => "?").join(",");
    const row = this.db
      .prepare(`SELECT 1 AS ok FROM trip_stops WHERE stop_id IN (${ph}) LIMIT 1`)
      .get(...stopIds) as { ok?: number } | undefined;
    return Boolean(row?.ok);
  }

  public findStopsInBounds(
    minLat: number,
    maxLat: number,
    minLng: number,
    maxLng: number
  ): StopLocation[] {
    const rows = this.db
      .prepare(
        `SELECT * FROM stops
         WHERE is_active = 1
           AND lat IS NOT NULL AND lng IS NOT NULL
           AND lat BETWEEN ? AND ?
           AND lng BETWEEN ? AND ?`
      )
      .all(minLat, maxLat, minLng, maxLng) as Record<string, unknown>[];
    return rows.map(mapStopRow);
  }

  public findConnectingTripIds(
    originStopIds: string[],
    destStopIds: string[],
    limit = 120
  ): string[] {
    if (originStopIds.length === 0 || destStopIds.length === 0) return [];
    const origPh = originStopIds.map(() => "?").join(",");
    const destPh = destStopIds.map(() => "?").join(",");
    // When scanning broad transfer hubs (many stops or small limit), cap candidate rows before sorting
    // so SQLite never sorts 50k+ rows across busy hubs like Madurai/Chennai.
    const innerCap = originStopIds.length > 25 ? Math.max(limit * 4, 480) : Math.max(limit * 8, 2500);
    const sql = `
      WITH cand AS (
        SELECT t.trip_id, COALESCE(a.scheduled_departure, a.scheduled_arrival) AS sort_t
        FROM trip_stops a
        JOIN trip_stops b ON a.trip_id = b.trip_id AND a.stop_sequence < b.stop_sequence
        JOIN trips t ON t.trip_id = a.trip_id
        JOIN routes r ON r.route_id = t.route_id
        WHERE a.stop_id IN (${origPh})
          AND b.stop_id IN (${destPh})
          AND t.is_active = 1
          AND r.is_active = 1
        LIMIT ?
      )
      SELECT trip_id
      FROM cand
      GROUP BY trip_id
      ORDER BY MIN(sort_t) ASC
      LIMIT ?
    `;
    const rows = this.db
      .prepare(sql)
      .all(...originStopIds, ...destStopIds, innerCap, limit) as Array<{ trip_id: string }>;
    return rows.map((r) => r.trip_id);
  }

  public findOutboundReachableStops(
    originStopIds: string[],
    limit = 90
  ): StopLocation[] {
    if (originStopIds.length === 0) return [];
    const ph = originStopIds.map(() => "?").join(",");
    // Sample 1 representative trip per active route first so multi-trip corridors don't scan 200k+ trip_stops
    const rows = this.db
      .prepare(
        `WITH sample_trips AS (
           SELECT MIN(t.trip_id) AS trip_id, MIN(a.stop_sequence) AS min_seq
           FROM trip_stops a
           JOIN trips t ON t.trip_id = a.trip_id AND t.is_active = 1
           JOIN routes r ON r.route_id = t.route_id AND r.is_active = 1
           WHERE a.stop_id IN (${ph})
           GROUP BY t.route_id
           LIMIT 120
         )
         SELECT DISTINCT s.*
         FROM sample_trips st
         JOIN trip_stops m ON m.trip_id = st.trip_id AND m.stop_sequence > st.min_seq
         JOIN stops s ON s.stop_id = m.stop_id AND s.is_active = 1
         ORDER BY
           CASE WHEN s.name LIKE '%Bus Stand%' OR s.name LIKE '%Bus Station%' OR s.name LIKE '%Terminus%' THEN 0 ELSE 1 END,
           m.stop_sequence ASC
         LIMIT ?`
      )
      .all(...originStopIds, limit) as Record<string, unknown>[];
    return rows.map(mapStopRow);
  }

  public searchRoutes(query: string, limit = 40): BusRoute[] {
    const q = query.trim();
    if (!q) {
      const rows = this.db
        .prepare("SELECT * FROM routes WHERE is_active = 1 ORDER BY route_code ASC LIMIT ?")
        .all(limit) as Record<string, unknown>[];
      return rows.map(mapRouteRow);
    }
    const like = `%${q}%`;
    const rows = this.db
      .prepare(
        `SELECT * FROM routes
         WHERE is_active = 1
           AND (route_code LIKE ? COLLATE NOCASE
             OR name LIKE ? COLLATE NOCASE
             OR operator LIKE ? COLLATE NOCASE
             OR route_id LIKE ? COLLATE NOCASE)
         ORDER BY
           CASE WHEN UPPER(route_code) = UPPER(?) THEN 0
                WHEN route_code LIKE ? COLLATE NOCASE THEN 1
                WHEN route_code NOT IN ('TNSTC', 'SETC', 'TOWN', 'LOC') THEN 2
                ELSE 3 END,
           LENGTH(route_code) ASC,
           route_code ASC
         LIMIT ?`
      )
      .all(like, like, like, like, q, `${q}%`, limit) as Record<string, unknown>[];
    return rows.map(mapRouteRow);
  }

  public getAudits(limit = 50): AuditEntry[] {
    const rows = this.db
      .prepare("SELECT * FROM audit_log ORDER BY created_at DESC LIMIT ?")
      .all(limit) as Record<string, unknown>[];
    return rows.map(mapAuditRow);
  }

  public insertAudit(entry: AuditEntry): void {
    this.db
      .prepare(
        `
      INSERT INTO audit_log (audit_id, entity_type, entity_id, action, editor, source_id, summary, before_json, after_json, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `
      )
      .run(
        entry.auditId,
        entry.entityType,
        entry.entityId,
        entry.action,
        entry.editor,
        entry.sourceId,
        entry.summary,
        entry.beforeJson,
        entry.afterJson,
        entry.createdAt
      );
  }

  public createBusReport(input: BusReportInput): BusReport {
    const now = new Date().toISOString();
    const reportId = `RPT-${Date.now()}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const cleanNote = input.reporterNote.trim();
    const cleanReporter = (input.reporterName || "Commuter").trim() || "Commuter";

    this.db
      .prepare(
        `INSERT INTO bus_reports (
          report_id, category, district, route_id, trip_id, bus_number,
          origin_name, destination_name, stops_text, expected_time,
          reporter_name, reporter_note, status, admin_note, admin_user,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', NULL, NULL, ?, ?)`
      )
      .run(
        reportId,
        input.category,
        input.district.trim() || "Tamil Nadu",
        input.routeId?.trim() || null,
        input.tripId?.trim() || null,
        input.busNumber?.trim() || null,
        input.originName?.trim() || null,
        input.destinationName?.trim() || null,
        input.stopsText?.trim() || null,
        input.expectedTime?.trim() || null,
        cleanReporter,
        cleanNote,
        now,
        now
      );

    return this.getBusReportById(reportId)!;
  }

  public getBusReportById(reportId: string): BusReport | null {
    const row = this.db
      .prepare("SELECT * FROM bus_reports WHERE report_id = ?")
      .get(reportId) as Record<string, unknown> | undefined;
    return row ? mapReportRow(row) : null;
  }

  public listBusReports(
    status?: BusReportStatus | "all",
    limit = 120
  ): BusReport[] {
    if (status && status !== "all") {
      const rows = this.db
        .prepare(
          "SELECT * FROM bus_reports WHERE status = ? ORDER BY created_at DESC LIMIT ?"
        )
        .all(status, limit) as Record<string, unknown>[];
      return rows.map(mapReportRow);
    }
    const rows = this.db
      .prepare(
        "SELECT * FROM bus_reports WHERE status != 'deleted' ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT ?"
      )
      .all(limit) as Record<string, unknown>[];
    return rows.map(mapReportRow);
  }

  public updateBusReportStatus(
    reportId: string,
    status: BusReportStatus,
    adminNote: string | null,
    adminUser: string
  ): BusReport | null {
    const existing = this.getBusReportById(reportId);
    if (!existing) return null;
    const now = new Date().toISOString();
    this.db
      .prepare(
        `UPDATE bus_reports
         SET status = ?, admin_note = ?, admin_user = ?, updated_at = ?
         WHERE report_id = ?`
      )
      .run(status, adminNote?.trim() || null, adminUser, now, reportId);

    const updated = this.getBusReportById(reportId)!;
    this.insertAudit({
      auditId: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      entityType: "report",
      entityId: reportId,
      action: status === "deleted" ? "delete" : "update",
      editor: adminUser,
      sourceId: existing.routeId || "SRC-RTC-OFFICIAL",
      summary: `Marked report ${reportId} as ${status}${adminNote ? `: ${adminNote}` : ""}`,
      beforeJson: JSON.stringify(existing),
      afterJson: JSON.stringify(updated),
      createdAt: now,
    });
    return updated;
  }

  public deleteBusReportPermanent(reportId: string, adminUser: string): boolean {
    const existing = this.getBusReportById(reportId);
    if (!existing) return false;
    this.db.prepare("DELETE FROM bus_reports WHERE report_id = ?").run(reportId);
    this.insertAudit({
      auditId: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      entityType: "report",
      entityId: reportId,
      action: "delete",
      editor: adminUser,
      sourceId: existing.routeId || "SRC-RTC-OFFICIAL",
      summary: `Deleted report ${reportId} (${existing.category})`,
      beforeJson: JSON.stringify(existing),
      afterJson: null,
      createdAt: new Date().toISOString(),
    });
    return true;
  }

  public deleteRoutePermanent(routeId: string, adminUser: string): boolean {
    const existing = this.getRouteById(routeId);
    if (!existing) return false;
    this.db.exec("BEGIN");
    try {
      this.db
        .prepare("DELETE FROM trip_stops WHERE trip_id IN (SELECT trip_id FROM trips WHERE route_id = ?)")
        .run(routeId);
      this.db.prepare("DELETE FROM trips WHERE route_id = ?").run(routeId);
      this.db.prepare("DELETE FROM routes WHERE route_id = ?").run(routeId);
      this.db.exec("COMMIT");
    } catch (err) {
      this.db.exec("ROLLBACK");
      throw err;
    }
    this.insertAudit({
      auditId: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      entityType: "route",
      entityId: routeId,
      action: "delete",
      editor: adminUser,
      sourceId: existing.sourceId,
      summary: `Deleted route ${existing.routeCode} (${existing.name}) from backend`,
      beforeJson: JSON.stringify(existing),
      afterJson: null,
      createdAt: new Date().toISOString(),
    });
    return true;
  }

  public deleteTripPermanent(tripId: string, adminUser: string): boolean {
    const existing = this.getTripById(tripId);
    if (!existing) return false;
    this.db.prepare("DELETE FROM trip_stops WHERE trip_id = ?").run(tripId);
    this.db.prepare("DELETE FROM trips WHERE trip_id = ?").run(tripId);
    this.insertAudit({
      auditId: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      entityType: "trip",
      entityId: tripId,
      action: "delete",
      editor: adminUser,
      sourceId: existing.sourceId,
      summary: `Deleted trip ${tripId} (${existing.headsign} at ${existing.departureTime})`,
      beforeJson: JSON.stringify(existing),
      afterJson: null,
      createdAt: new Date().toISOString(),
    });
    return true;
  }

  public getPlatformStats(): {
    stops: number;
    routes: number;
    trips: number;
    tripStops: number;
    pendingReports: number;
    totalReports: number;
  } {
    return {
      stops: (this.db.prepare("SELECT COUNT(*) AS c FROM stops").get() as { c: number }).c,
      routes: (this.db.prepare("SELECT COUNT(*) AS c FROM routes").get() as { c: number }).c,
      trips: (this.db.prepare("SELECT COUNT(*) AS c FROM trips").get() as { c: number }).c,
      tripStops: (this.db.prepare("SELECT COUNT(*) AS c FROM trip_stops").get() as { c: number }).c,
      pendingReports: (
        this.db
          .prepare("SELECT COUNT(*) AS c FROM bus_reports WHERE status = 'pending'")
          .get() as { c: number }
      ).c,
      totalReports: (
        this.db
          .prepare("SELECT COUNT(*) AS c FROM bus_reports WHERE status != 'deleted'")
          .get() as { c: number }
      ).c,
    };
  }
}

function mapReportRow(r: Record<string, unknown>): BusReport {
  return {
    reportId: String(r.report_id),
    category: String(r.category) as BusReportCategory,
    district: String(r.district),
    routeId: r.route_id ? String(r.route_id) : null,
    tripId: r.trip_id ? String(r.trip_id) : null,
    busNumber: r.bus_number ? String(r.bus_number) : null,
    originName: r.origin_name ? String(r.origin_name) : null,
    destinationName: r.destination_name ? String(r.destination_name) : null,
    stopsText: r.stops_text ? String(r.stops_text) : null,
    expectedTime: r.expected_time ? String(r.expected_time) : null,
    reporterName: String(r.reporter_name),
    reporterNote: String(r.reporter_note),
    status: String(r.status) as BusReportStatus,
    adminNote: r.admin_note ? String(r.admin_note) : null,
    adminUser: r.admin_user ? String(r.admin_user) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapSourceRow(r: Record<string, unknown>): SourceRecord {
  return {
    sourceId: String(r.source_id),
    name: String(r.name),
    sourceType: String(r.source_type) as SourceRecord["sourceType"],
    authorityPriority: Number(r.authority_priority),
    verificationStatus: String(r.verification_status) as SourceRecord["verificationStatus"],
    freshnessThresholdHours: Number(r.freshness_threshold_hours),
    updatedAt: String(r.updated_at),
    retrievedAt: String(r.retrieved_at),
  };
}

function mapStopRow(r: Record<string, unknown>): StopLocation {
  return {
    stopId: String(r.stop_id),
    name: String(r.name),
    town: String(r.town),
    district: String(r.district),
    aliases: JSON.parse(String(r.aliases_json)) as string[],
    landmark: r.landmark ? String(r.landmark) : undefined,
    lat: r.lat !== null && r.lat !== undefined ? Number(r.lat) : null,
    lng: r.lng !== null && r.lng !== undefined ? Number(r.lng) : null,
    isActive: Boolean(r.is_active),
  };
}

function mapCalendarRow(r: Record<string, unknown>): ServiceCalendar {
  return {
    calendarId: String(r.calendar_id),
    label: String(r.label),
    daysOfWeek: JSON.parse(String(r.days_of_week_json)) as number[],
    startDate: String(r.start_date),
    endDate: String(r.end_date),
    excludedDates: JSON.parse(String(r.excluded_dates_json)) as string[],
    addedDates: JSON.parse(String(r.added_dates_json)) as string[],
  };
}

function mapRouteRow(r: Record<string, unknown>): BusRoute {
  return {
    routeId: String(r.route_id),
    routeCode: String(r.route_code),
    name: String(r.name),
    operator: String(r.operator),
    serviceType: String(r.service_type) as BusRoute["serviceType"],
    directionLabel: String(r.direction_label),
    isActive: Boolean(r.is_active),
    sourceId: String(r.source_id),
    updatedAt: String(r.updated_at),
    version: Number(r.version),
  };
}

function mapTripRow(r: Record<string, unknown>): BusTrip {
  return {
    tripId: String(r.trip_id),
    routeId: String(r.route_id),
    calendarId: String(r.calendar_id),
    headsign: String(r.headsign),
    departureTime: String(r.departure_time),
    arrivalTime: String(r.arrival_time),
    crossesMidnight: Boolean(r.crosses_midnight),
    sourceId: String(r.source_id),
    updatedAt: String(r.updated_at),
    isActive: Boolean(r.is_active),
    conflictingSourceNote: r.conflicting_source_note
      ? String(r.conflicting_source_note)
      : null,
  };
}

function mapAuditRow(r: Record<string, unknown>): AuditEntry {
  return {
    auditId: String(r.audit_id),
    entityType: String(r.entity_type) as AuditEntry["entityType"],
    entityId: String(r.entity_id),
    action: String(r.action) as AuditEntry["action"],
    editor: String(r.editor),
    sourceId: String(r.source_id),
    summary: String(r.summary),
    beforeJson: r.before_json ? String(r.before_json) : null,
    afterJson: r.after_json ? String(r.after_json) : null,
    createdAt: String(r.created_at),
  };
}

const globalForDb = globalThis as unknown as { __busDb?: BusDatabase };

export function getBusDb(): BusDatabase {
  if (!globalForDb.__busDb) {
    globalForDb.__busDb = new BusDatabase();
  }
  return globalForDb.__busDb;
}
