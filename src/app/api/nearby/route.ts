import { NextRequest, NextResponse } from "next/server";
import { parseReferenceNow, parseServiceDate } from "@/lib/api-helpers";
import { cloudDiscoverNearbyBuses } from "@/lib/cloud-backend";
import { getBusDb, hasLocalSqliteDb } from "@/lib/db";
import { discoverNearbyBuses } from "@/lib/domain/nearby";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const lat = Number(sp.get("lat"));
    const lng = Number(sp.get("lng"));

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return NextResponse.json(
        { error: "Valid lat and lng coordinates are required." },
        { status: 400 }
      );
    }

    const radiusKm = sp.get("radiusKm") ? Number(sp.get("radiusKm")) : 5;
    const stopIdFilter = sp.get("stopId") || undefined;
    const referenceNow = parseReferenceNow(sp.get("refTime"));
    const serviceDate = parseServiceDate(sp.get("date"), referenceNow);
    const fullDay =
      sp.get("fullDay") === "1" || sp.get("fullDay") === "true";

    if (!hasLocalSqliteDb()) {
      const result = await cloudDiscoverNearbyBuses({
        lat,
        lng,
        radiusKm: Number.isFinite(radiusKm) ? radiusKm : 5,
        serviceDate,
        referenceNow,
        stopIdFilter,
        fullDay,
      });
      return NextResponse.json(result);
    }

    const db = getBusDb();
    const result = discoverNearbyBuses(db, {
      lat,
      lng,
      radiusKm: Number.isFinite(radiusKm) ? radiusKm : 5,
      serviceDate,
      referenceNow,
      stopIdFilter,
      fullDay,
    });

    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to find nearby buses", detail: (err as Error).message },
      { status: 500 }
    );
  }
}
