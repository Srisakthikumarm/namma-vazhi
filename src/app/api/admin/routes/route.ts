import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { cloudSetRouteActive } from "@/lib/cloud-backend";
import { getBusDb, hasLocalSqliteDb } from "@/lib/db";
import { createRouteAdmin, setRouteActiveAdmin } from "@/lib/domain/admin";
import {
  deleteRouteOrTripInSupabase,
  syncAdminRouteBundleToSupabase,
} from "@/lib/supabase";

export async function POST(req: NextRequest) {
  const guard = requireAdminSession(req);
  if ("response" in guard) return guard.response;

  try {
    const body = await req.json();
    if (!hasLocalSqliteDb()) {
      const route = {
        routeId: String(body.routeId ?? "").trim().toUpperCase(),
        routeCode: String(body.routeCode ?? "").trim(),
        name: String(body.name ?? "").trim(),
        operator: String(body.operator ?? "").trim(),
        serviceType: (body.serviceType ?? "Ordinary") as "Ordinary",
        directionLabel: String(body.directionLabel ?? "").trim(),
        isActive: true,
        sourceId: String(body.sourceId ?? "SRC-RTC-OFFICIAL"),
        updatedAt: new Date().toISOString(),
        version: 1,
      };
      await syncAdminRouteBundleToSupabase({ route });
      return NextResponse.json({ route }, { status: 201 });
    }

    const db = getBusDb();
    const result = createRouteAdmin(db, {
      routeId: String(body.routeId ?? ""),
      routeCode: String(body.routeCode ?? ""),
      name: String(body.name ?? ""),
      operator: String(body.operator ?? ""),
      serviceType: body.serviceType ?? "Ordinary",
      directionLabel: String(body.directionLabel ?? ""),
      sourceId: String(body.sourceId ?? "SRC-RTC-OFFICIAL"),
      editor: guard.session.loginId,
    });

    if (!result.ok) {
      return NextResponse.json({ errors: result.errors }, { status: 400 });
    }
    await syncAdminRouteBundleToSupabase({ route: result.data });
    return NextResponse.json({ route: result.data }, { status: 201 });
  } catch (err) {
    return NextResponse.json(
      { errors: [(err as Error).message] },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const guard = requireAdminSession(req);
  if ("response" in guard) return guard.response;

  try {
    const body = await req.json();
    const routeId = String(body.routeId ?? "");
    const isActive = Boolean(body.isActive);

    if (!hasLocalSqliteDb()) {
      const route = await cloudSetRouteActive(routeId, isActive);
      if (!route) {
        return NextResponse.json({ errors: ["Route not found."] }, { status: 404 });
      }
      return NextResponse.json({ route });
    }

    const db = getBusDb();
    const result = setRouteActiveAdmin(db, {
      routeId,
      isActive,
      editor: guard.session.loginId,
      sourceId: String(body.sourceId ?? "SRC-RTC-OFFICIAL"),
      reason: body.reason ? String(body.reason) : undefined,
    });

    if (!result.ok) {
      return NextResponse.json({ errors: result.errors }, { status: 400 });
    }
    await syncAdminRouteBundleToSupabase({ route: result.data });
    return NextResponse.json({ route: result.data });
  } catch (err) {
    return NextResponse.json(
      { errors: [(err as Error).message] },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const guard = requireAdminSession(req);
  if ("response" in guard) return guard.response;

  try {
    const routeId =
      req.nextUrl.searchParams.get("routeId")?.trim() ||
      String((await req.json().catch(() => ({}))).routeId ?? "").trim();
    if (!routeId) {
      return NextResponse.json({ errors: ["routeId is required."] }, { status: 400 });
    }

    if (!hasLocalSqliteDb()) {
      await deleteRouteOrTripInSupabase("route", routeId);
      return NextResponse.json({ deleted: true, routeId });
    }

    const db = getBusDb();
    const deleted = db.deleteRoutePermanent(routeId, guard.session.loginId);
    if (!deleted) {
      return NextResponse.json({ errors: ["Route not found."] }, { status: 404 });
    }
    await deleteRouteOrTripInSupabase("route", routeId);
    return NextResponse.json({ deleted: true, routeId });
  } catch (err) {
    return NextResponse.json(
      { errors: [(err as Error).message] },
      { status: 500 }
    );
  }
}
