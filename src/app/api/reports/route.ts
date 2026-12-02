import { NextRequest, NextResponse } from "next/server";
import { cloudCreateReport } from "@/lib/cloud-backend";
import { getBusDb, hasLocalSqliteDb } from "@/lib/db";
import { syncReportToSupabase } from "@/lib/supabase";
import type { BusReportCategory } from "@/lib/types";

const ALLOWED_CATEGORIES: BusReportCategory[] = [
  "bus_not_coming",
  "wrong_bus_number",
  "wrong_route_or_stop",
  "wrong_timing",
  "new_bus_route",
];

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const category = String(body.category ?? "") as BusReportCategory;
    const district = String(body.district ?? "").trim();
    const reporterName = String(body.reporterName ?? "Passenger").trim() || "Passenger";
    const reporterNote = String(body.reporterNote ?? "").trim();
    const busNumber = body.busNumber ? String(body.busNumber).trim() : undefined;
    const originName = body.originName ? String(body.originName).trim() : undefined;
    const destinationName = body.destinationName
      ? String(body.destinationName).trim()
      : undefined;
    const stopsText = body.stopsText ? String(body.stopsText).trim() : undefined;
    const expectedTime = body.expectedTime ? String(body.expectedTime).trim() : undefined;
    const routeId = body.routeId ? String(body.routeId).trim() : undefined;
    const tripId = body.tripId ? String(body.tripId).trim() : undefined;

    const errors: string[] = [];
    if (!ALLOWED_CATEGORIES.includes(category)) {
      errors.push("Please select a valid report type.");
    }
    if (!district) {
      errors.push("Please select or enter the district.");
    }
    if (
      !reporterNote &&
      !busNumber &&
      !originName &&
      !destinationName &&
      !stopsText
    ) {
      errors.push("Please enter bus number, route details, or a short description.");
    }

    if (category === "new_bus_route" && (!originName || !destinationName)) {
      errors.push("For a new bus suggestion, please provide both From and To places.");
    }

    if (errors.length > 0) {
      return NextResponse.json({ errors }, { status: 400 });
    }

    const input = {
      category,
      district,
      routeId,
      tripId,
      busNumber,
      originName,
      destinationName,
      stopsText,
      expectedTime,
      reporterName,
      reporterNote:
        reporterNote ||
        `${category.replace(/_/g, " ")}: ${busNumber ?? ""} ${originName ?? ""} -> ${destinationName ?? ""}`.trim(),
    };

    if (!hasLocalSqliteDb()) {
      const report = await cloudCreateReport(input);
      return NextResponse.json(
        {
          report,
          message:
            "Thank you! Your feedback has been saved to the cloud Admin review queue.",
        },
        { status: 201 }
      );
    }

    const db = getBusDb();
    const report = db.createBusReport(input);
    await syncReportToSupabase(report);

    return NextResponse.json(
      {
        report,
        message:
          "Thank you! Your feedback has been sent to the Admin review queue.",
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
