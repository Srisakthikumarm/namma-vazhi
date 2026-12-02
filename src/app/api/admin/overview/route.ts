import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { cloudGetOverview } from "@/lib/cloud-backend";
import { getBusDb, hasLocalSqliteDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  const guard = requireAdminSession(req);
  if ("response" in guard) return guard.response;

  try {
    const q = (req.nextUrl.searchParams.get("q") ?? "").trim();

    if (!hasLocalSqliteDb()) {
      const overview = await cloudGetOverview(q);
      return NextResponse.json(overview);
    }

    const db = getBusDb();

    const routeRows = q
      ? (db.db
          .prepare(
            `SELECT * FROM routes
             WHERE route_code LIKE ? OR name LIKE ? OR operator LIKE ? OR route_id LIKE ?
             ORDER BY is_active ASC, route_code ASC
             LIMIT 100`
          )
          .all(`%${q}%`, `%${q}%`, `%${q}%`, `%${q}%`) as Array<
          Record<string, unknown>
        >)
      : (db.db
          .prepare(
            "SELECT * FROM routes ORDER BY updated_at DESC, is_active ASC, route_code ASC LIMIT 100"
          )
          .all() as Array<Record<string, unknown>>);

    const routes = routeRows.map((r) => ({
      routeId: String(r.route_id),
      routeCode: String(r.route_code),
      name: String(r.name),
      operator: String(r.operator),
      serviceType: String(r.service_type),
      directionLabel: String(r.direction_label),
      isActive: Boolean(r.is_active),
      sourceId: String(r.source_id),
      updatedAt: String(r.updated_at),
      version: Number(r.version),
    }));

    const tripRows = q
      ? (db.db
          .prepare(
            `SELECT t.* FROM trips t
             JOIN routes r ON r.route_id = t.route_id
             WHERE r.route_code LIKE ? OR t.headsign LIKE ? OR t.trip_id LIKE ?
             ORDER BY t.departure_time ASC
             LIMIT 60`
          )
          .all(`%${q}%`, `%${q}%`, `%${q}%`) as Array<Record<string, unknown>>)
      : (db.db
          .prepare(
            "SELECT * FROM trips ORDER BY updated_at DESC, departure_time ASC LIMIT 50"
          )
          .all() as Array<Record<string, unknown>>);

    const trips = tripRows.map((r) => ({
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
      stops: db.getTripStops(String(r.trip_id)),
    }));

    const stops = db.searchStops(q, 100);
    const calendars = db.getCalendars();
    const sources = db.getSources();
    const audits = db.getAudits(80);
    const stats = db.getPlatformStats();
    const reports = db.listBusReports("all", 150);

    return NextResponse.json({
      routes,
      trips,
      stops,
      calendars,
      sources,
      audits,
      stats,
      reports,
    });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load admin overview", detail: (err as Error).message },
      { status: 500 }
    );
  }
}
