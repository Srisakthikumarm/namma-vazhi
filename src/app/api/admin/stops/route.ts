import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { cloudCreateStop } from "@/lib/cloud-backend";
import { getBusDb, hasLocalSqliteDb } from "@/lib/db";
import { createStopAdmin } from "@/lib/domain/admin";
import { geocodeStopLocation } from "@/lib/geocoding";
import { syncAdminRouteBundleToSupabase } from "@/lib/supabase";

export async function POST(req: NextRequest) {
  const guard = requireAdminSession(req);
  if ("response" in guard) return guard.response;

  try {
    const body = await req.json();
    const aliases = Array.isArray(body.aliases)
      ? body.aliases.map(String)
      : String(body.aliases ?? "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

    if (!hasLocalSqliteDb()) {
      const res = await cloudCreateStop({
        stopId: String(body.stopId ?? ""),
        name: String(body.name ?? ""),
        town: String(body.town ?? ""),
        district: String(body.district ?? ""),
        aliases,
        landmark: body.landmark ? String(body.landmark) : undefined,
        lat: typeof body.lat === "number" ? body.lat : undefined,
        lng: typeof body.lng === "number" ? body.lng : undefined,
      });
      if (!res.ok) {
        return NextResponse.json({ errors: res.errors }, { status: 400 });
      }
      return NextResponse.json({ stop: res.data }, { status: 201 });
    }

    const db = getBusDb();
    let lat = typeof body.lat === "number" ? body.lat : undefined;
    let lng = typeof body.lng === "number" ? body.lng : undefined;
    if (lat == null || lng == null) {
      const geo = await geocodeStopLocation(
        String(body.name ?? ""),
        String(body.district ?? "")
      );
      if (geo) {
        lat = geo.lat;
        lng = geo.lng;
      }
    }

    const result = createStopAdmin(db, {
      stopId: String(body.stopId ?? ""),
      name: String(body.name ?? ""),
      town: String(body.town ?? ""),
      district: String(body.district ?? ""),
      aliases,
      landmark: body.landmark ? String(body.landmark) : undefined,
      lat,
      lng,
      editor: guard.session.loginId,
      sourceId: String(body.sourceId ?? "SRC-RTC-OFFICIAL"),
    });

    if (!result.ok || !result.data) {
      return NextResponse.json({ errors: result.errors }, { status: 400 });
    }
    await syncAdminRouteBundleToSupabase({ stops: [result.data] });
    return NextResponse.json({ stop: result.data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { errors: [(err as Error).message] },
      { status: 500 }
    );
  }
}
