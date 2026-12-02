import { NextRequest, NextResponse } from "next/server";
import { parseReferenceNow, parseServiceDate } from "@/lib/api-helpers";
import { cloudSearchRoutesAndServices } from "@/lib/cloud-backend";
import { getBusDb, hasLocalSqliteDb } from "@/lib/db";
import { searchRoutesAndServices } from "@/lib/domain/schedule";

export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const referenceNow = parseReferenceNow(sp.get("refTime"));
    const travelDate = parseServiceDate(sp.get("date"), referenceNow);

    const userLatRaw = sp.get("userLat");
    const userLngRaw = sp.get("userLng");
    const userLat = userLatRaw != null ? Number(userLatRaw) : undefined;
    const userLng = userLngRaw != null ? Number(userLngRaw) : undefined;
    const liveLocation = sp.get("liveLocation") === "1";

    const params = {
      originQuery: sp.get("origin") ?? "",
      destinationQuery: sp.get("destination") ?? "",
      originStopId: sp.get("originStopId") || undefined,
      destinationStopId: sp.get("destinationStopId") || undefined,
      travelDate,
      referenceNow,
      userLat: userLat != null && Number.isFinite(userLat) ? userLat : undefined,
      userLng: userLng != null && Number.isFinite(userLng) ? userLng : undefined,
      liveLocation,
    };

    if (!hasLocalSqliteDb()) {
      const result = await cloudSearchRoutesAndServices(params);
      return NextResponse.json(result);
    }

    const db = getBusDb();
    const result = searchRoutesAndServices(db, params);
    return NextResponse.json(result);
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to search bus services", detail: (err as Error).message },
      { status: 500 }
    );
  }
}
