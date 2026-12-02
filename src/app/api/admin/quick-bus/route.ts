import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { cloudQuickCreateBus } from "@/lib/cloud-backend";
import { getBusDb, hasLocalSqliteDb } from "@/lib/db";
import { quickCreateBusServiceWithGeocoding } from "@/lib/domain/quick-bus";
import { syncAdminRouteBundleToSupabase } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  const guard = requireAdminSession(req);
  if ("response" in guard) return guard.response;

  try {
    const body = await req.json();
    const payload = {
      routeCode: String(body.routeCode ?? ""),
      district: String(body.district ?? ""),
      operator: String(body.operator ?? ""),
      serviceType: body.serviceType ?? "Ordinary",
      originName: String(body.originName ?? ""),
      intermediateStopsText: body.intermediateStopsText
        ? String(body.intermediateStopsText)
        : "",
      destinationName: String(body.destinationName ?? ""),
      departureTimesText: String(body.departureTimesText ?? ""),
      minutesPerHop: body.minutesPerHop ? Number(body.minutesPerHop) : 12,
      editor: guard.session.loginId,
    };

    if (!hasLocalSqliteDb()) {
      const res = await cloudQuickCreateBus(payload);
      if (!res.ok) {
        return NextResponse.json({ errors: res.errors }, { status: 400 });
      }
      return NextResponse.json(
        {
          route: res.route,
          trips: res.trips,
          stopsCreated: res.stopsCreated,
          firstTripStops: res.firstTripStops,
        },
        { status: 201 }
      );
    }

    const db = getBusDb();
    const res = await quickCreateBusServiceWithGeocoding(db, payload);

    if (!res.ok) {
      return NextResponse.json({ errors: res.errors }, { status: 400 });
    }

    for (const t of res.trips) {
      await syncAdminRouteBundleToSupabase({
        stops: res.stopsCreated,
        route: res.route,
        trip: t,
        tripStops: db.getTripStops(t.tripId),
      });
    }

    return NextResponse.json(
      {
        route: res.route,
        trips: res.trips,
        stopsCreated: res.stopsCreated,
        firstTripStops: res.firstTripStops,
      },
      { status: 201 }
    );
  } catch (err) {
    return NextResponse.json(
      { errors: [(err as Error).message] },
      { status: 500 }
    );
  }
}
