import { NextRequest, NextResponse } from "next/server";
import { cloudGetRouteDetail, cloudSearchRoutes } from "@/lib/cloud-backend";
import { getBusDb, hasLocalSqliteDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const routeId = sp.get("routeId");

    if (!hasLocalSqliteDb()) {
      if (routeId) {
        const res = await cloudGetRouteDetail(routeId);
        if (!res) {
          return NextResponse.json({ error: "Route not found" }, { status: 404 });
        }
        return NextResponse.json(res);
      }
      const routes = await cloudSearchRoutes(sp.get("q") ?? "");
      return NextResponse.json({ routes });
    }

    const db = getBusDb();

    if (routeId) {
      const route = db.getRouteById(routeId);
      if (!route || !route.isActive) {
        return NextResponse.json({ error: "Route not found" }, { status: 404 });
      }
      const tripRows = db.db
        .prepare(
          "SELECT * FROM trips WHERE route_id = ? AND is_active = 1 ORDER BY departure_time ASC LIMIT 50"
        )
        .all(routeId) as Array<Record<string, unknown>>;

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
      }));

      const sampleStops = trips[0] ? db.getTripStops(trips[0].tripId) : [];
      return NextResponse.json({ route, trips, sampleStops });
    }

    const q = sp.get("q") ?? "";
    const routes = db.searchRoutes(q, 40);
    return NextResponse.json({ routes });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to search routes", detail: (err as Error).message },
      { status: 500 }
    );
  }
}
