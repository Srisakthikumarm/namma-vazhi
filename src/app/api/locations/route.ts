import { NextRequest, NextResponse } from "next/server";
import { cloudSearchStops } from "@/lib/cloud-backend";
import { getBusDb, hasLocalSqliteDb } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const q = req.nextUrl.searchParams.get("q") ?? "";
    const district = req.nextUrl.searchParams.get("district") ?? undefined;
    const preferDistrict =
      req.nextUrl.searchParams.get("preferDistrict") ?? undefined;

    if (!hasLocalSqliteDb()) {
      const stops = await cloudSearchStops(q, 60, district, preferDistrict);
      return NextResponse.json({ stops });
    }

    const db = getBusDb();
    const stops = db.searchStops(q, 60, district, preferDistrict);
    return NextResponse.json({ stops });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to search locations", detail: (err as Error).message },
      { status: 500 }
    );
  }
}
