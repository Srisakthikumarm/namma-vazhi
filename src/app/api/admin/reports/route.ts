import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import {
  cloudDeleteReport,
  cloudGetReportById,
  cloudListReports,
  cloudQuickCreateBus,
  cloudUpdateReportStatus,
} from "@/lib/cloud-backend";
import { getBusDb, hasLocalSqliteDb } from "@/lib/db";
import { quickCreateBusServiceWithGeocoding } from "@/lib/domain/quick-bus";
import {
  deleteReportInSupabase,
  syncAdminRouteBundleToSupabase,
  syncReportToSupabase,
} from "@/lib/supabase";
import type { BusReportStatus } from "@/lib/types";

const ALLOWED_STATUSES: BusReportStatus[] = ["pending", "updated", "wrong"];

export async function GET(req: NextRequest) {
  const guard = requireAdminSession(req);
  if ("response" in guard) return guard.response;

  try {
    const statusParam = req.nextUrl.searchParams.get("status") ?? "all";
    const status = (
      statusParam === "all" || ALLOWED_STATUSES.includes(statusParam as BusReportStatus)
        ? statusParam
        : "all"
    ) as BusReportStatus | "all";

    if (!hasLocalSqliteDb()) {
      const reports = await cloudListReports(status, 200);
      return NextResponse.json({ reports });
    }

    const db = getBusDb();
    const reports = db.listBusReports(status, 200);
    return NextResponse.json({ reports });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load reports", detail: (err as Error).message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  const guard = requireAdminSession(req);
  if ("response" in guard) return guard.response;

  try {
    const body = await req.json();
    const reportId = String(body.reportId ?? "").trim();
    const status = String(body.status ?? "") as BusReportStatus;
    const adminNote = body.adminNote ? String(body.adminNote).trim() : null;
    const applyQuickBus = Boolean(body.applyQuickBus);

    if (!reportId || !ALLOWED_STATUSES.includes(status)) {
      return NextResponse.json(
        { error: "Valid reportId and status (pending | updated | wrong) are required." },
        { status: 400 }
      );
    }

    if (!hasLocalSqliteDb()) {
      const existing = await cloudGetReportById(reportId);
      if (!existing) {
        return NextResponse.json({ error: "Report not found." }, { status: 404 });
      }
      let createdService: unknown = null;
      if (applyQuickBus) {
        const qb = body.quickBus ?? {};
        const res = await cloudQuickCreateBus({
          routeCode: String(qb.routeCode ?? existing.busNumber ?? "NEW"),
          district: String(qb.district ?? existing.district),
          operator: String(qb.operator ?? `TNSTC (${existing.district})`),
          serviceType: qb.serviceType ?? "Ordinary",
          originName: String(qb.originName ?? existing.originName ?? ""),
          intermediateStopsText: String(
            qb.intermediateStopsText ?? existing.stopsText ?? ""
          ),
          destinationName: String(
            qb.destinationName ?? existing.destinationName ?? ""
          ),
          departureTimesText: String(
            qb.departureTimesText ?? existing.expectedTime ?? "07:00"
          ),
          minutesPerHop: Number(qb.minutesPerHop ?? 12),
          editor: guard.session.loginId,
        });
        if (!res.ok) {
          return NextResponse.json({ errors: res.errors }, { status: 400 });
        }
        createdService = {
          route: res.route,
          tripCount: res.trips.length,
          stopsCreated: res.stopsCreated.length,
        };
      }
      const updated = await cloudUpdateReportStatus(
        reportId,
        status,
        adminNote,
        guard.session.loginId
      );
      return NextResponse.json({ report: updated, createdService });
    }

    const db = getBusDb();
    const existing = db.getBusReportById(reportId);
    if (!existing) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }

    let createdService: unknown = null;
    if (applyQuickBus) {
      const qb = body.quickBus ?? {};
      const res = await quickCreateBusServiceWithGeocoding(db, {
        routeCode: String(qb.routeCode ?? existing.busNumber ?? "NEW"),
        district: String(qb.district ?? existing.district),
        operator: String(qb.operator ?? `TNSTC (${existing.district})`),
        serviceType: qb.serviceType ?? "Ordinary",
        originName: String(qb.originName ?? existing.originName ?? ""),
        intermediateStopsText: String(
          qb.intermediateStopsText ?? existing.stopsText ?? ""
        ),
        destinationName: String(
          qb.destinationName ?? existing.destinationName ?? ""
        ),
        departureTimesText: String(
          qb.departureTimesText ?? existing.expectedTime ?? "07:00"
        ),
        minutesPerHop: Number(qb.minutesPerHop ?? 12),
        editor: guard.session.loginId,
      });

      if (!res.ok) {
        return NextResponse.json({ errors: res.errors }, { status: 400 });
      }
      createdService = {
        route: res.route,
        tripCount: res.trips.length,
        stopsCreated: res.stopsCreated.length,
      };

      for (const t of res.trips) {
        await syncAdminRouteBundleToSupabase({
          stops: res.stopsCreated,
          route: res.route,
          trip: t,
          tripStops: db.getTripStops(t.tripId),
        });
      }
    }

    const updated = db.updateBusReportStatus(
      reportId,
      status,
      adminNote,
      guard.session.loginId
    );
    if (updated) {
      await syncReportToSupabase(updated);
    }

    return NextResponse.json({ report: updated, createdService });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to update report", detail: (err as Error).message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const guard = requireAdminSession(req);
  if ("response" in guard) return guard.response;

  try {
    const reportId =
      req.nextUrl.searchParams.get("reportId")?.trim() ||
      String((await req.json().catch(() => ({}))).reportId ?? "").trim();
    if (!reportId) {
      return NextResponse.json(
        { error: "reportId is required." },
        { status: 400 }
      );
    }

    if (!hasLocalSqliteDb()) {
      const deleted = await cloudDeleteReport(reportId);
      if (!deleted) {
        return NextResponse.json({ error: "Report not found." }, { status: 404 });
      }
      return NextResponse.json({ deleted: true, reportId });
    }

    const db = getBusDb();
    const deleted = db.deleteBusReportPermanent(reportId, guard.session.loginId);
    if (!deleted) {
      return NextResponse.json({ error: "Report not found." }, { status: 404 });
    }
    await deleteReportInSupabase(reportId);
    return NextResponse.json({ deleted: true, reportId });
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to delete report", detail: (err as Error).message },
      { status: 500 }
    );
  }
}
