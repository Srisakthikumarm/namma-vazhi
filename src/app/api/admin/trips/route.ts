import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { getBusDb, hasLocalSqliteDb } from "@/lib/db";
import { upsertTripWithScheduleAdmin } from "@/lib/domain/admin";
import {
  deleteRouteOrTripInSupabase,
  syncAdminRouteBundleToSupabase,
} from "@/lib/supabase";

async function handleUpsert(req: NextRequest, mode: "create" | "update") {
  const guard = requireAdminSession(req);
  if ("response" in guard) return guard.response;

  try {
    const body = await req.json();
    if (!hasLocalSqliteDb()) {
      const stops = Array.isArray(body.stops) ? body.stops : [];
      const first = stops[0];
      const last = stops[stops.length - 1];
      const trip = {
        tripId: String(body.tripId ?? "").trim().toUpperCase(),
        routeId: String(body.routeId ?? ""),
        calendarId: String(body.calendarId ?? "CAL-DAILY"),
        headsign: String(body.headsign ?? ""),
        departureTime: String(first?.scheduledDeparture ?? first?.scheduledArrival ?? "07:00"),
        arrivalTime: String(last?.scheduledArrival ?? last?.scheduledDeparture ?? "08:00"),
        crossesMidnight: false,
        sourceId: String(body.sourceId ?? "SRC-RTC-OFFICIAL"),
        updatedAt: new Date().toISOString(),
        isActive: typeof body.isActive === "boolean" ? body.isActive : true,
        conflictingSourceNote: body.conflictingSourceNote
          ? String(body.conflictingSourceNote)
          : null,
      };
      await syncAdminRouteBundleToSupabase({
        trip,
        tripStops: stops.map((s: Record<string, unknown>) => ({
          tripId: trip.tripId,
          stopId: String(s.stopId),
          stopSequence: Number(s.stopSequence),
          scheduledArrival: s.scheduledArrival ? String(s.scheduledArrival) : null,
          scheduledDeparture: s.scheduledDeparture ? String(s.scheduledDeparture) : null,
          dayOffset: Number(s.dayOffset ?? 0),
          timingReliable: Boolean(s.timingReliable ?? true),
          stop: {
            stopId: String(s.stopId),
            name: "",
            town: "",
            district: "",
            aliases: [],
            isActive: true,
          },
        })),
      });
      return NextResponse.json({ trip, stops }, { status: mode === "create" ? 201 : 200 });
    }

    const db = getBusDb();
    const result = upsertTripWithScheduleAdmin(
      db,
      {
        tripId: String(body.tripId ?? ""),
        routeId: String(body.routeId ?? ""),
        calendarId: String(body.calendarId ?? ""),
        headsign: String(body.headsign ?? ""),
        sourceId: String(body.sourceId ?? "SRC-RTC-OFFICIAL"),
        editor: guard.session.loginId,
        isActive:
          typeof body.isActive === "boolean" ? body.isActive : undefined,
        conflictingSourceNote: body.conflictingSourceNote
          ? String(body.conflictingSourceNote)
          : null,
        stops: Array.isArray(body.stops) ? body.stops : [],
      },
      mode
    );

    if (!result.ok || !result.data) {
      return NextResponse.json({ errors: result.errors }, { status: 400 });
    }
    await syncAdminRouteBundleToSupabase({
      trip: result.data.trip,
      tripStops: db.getTripStops(result.data.trip.tripId),
    });
    return NextResponse.json(result.data, {
      status: mode === "create" ? 201 : 200,
    });
  } catch (err) {
    return NextResponse.json(
      { errors: [(err as Error).message] },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  return handleUpsert(req, "create");
}

export async function PUT(req: NextRequest) {
  return handleUpsert(req, "update");
}

export async function DELETE(req: NextRequest) {
  const guard = requireAdminSession(req);
  if ("response" in guard) return guard.response;

  try {
    const tripId =
      req.nextUrl.searchParams.get("tripId")?.trim() ||
      String((await req.json().catch(() => ({}))).tripId ?? "").trim();
    if (!tripId) {
      return NextResponse.json({ errors: ["tripId is required."] }, { status: 400 });
    }

    if (!hasLocalSqliteDb()) {
      await deleteRouteOrTripInSupabase("trip", tripId);
      return NextResponse.json({ deleted: true, tripId });
    }

    const db = getBusDb();
    const deleted = db.deleteTripPermanent(tripId, guard.session.loginId);
    if (!deleted) {
      return NextResponse.json({ errors: ["Trip not found."] }, { status: 404 });
    }
    await deleteRouteOrTripInSupabase("trip", tripId);
    return NextResponse.json({ deleted: true, tripId });
  } catch (err) {
    return NextResponse.json(
      { errors: [(err as Error).message] },
      { status: 500 }
    );
  }
}
