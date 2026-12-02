import { NextRequest, NextResponse } from "next/server";
import { parseReferenceNow, parseServiceDate } from "@/lib/api-helpers";
import { cloudGetTripDetail } from "@/lib/cloud-backend";
import { getBusDb, hasLocalSqliteDb } from "@/lib/db";
import { getTripDetail } from "@/lib/domain/estimation";
import { buildCommuterInstructions } from "@/lib/domain/nearby";
import { findBestFeederBusForTrip } from "@/lib/domain/transfers";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const { tripId } = await context.params;
    const sp = req.nextUrl.searchParams;
    const referenceNow = parseReferenceNow(sp.get("refTime"));
    const serviceDate = parseServiceDate(sp.get("date"), referenceNow);
    const boardingStopId = sp.get("boardingStopId") || undefined;
    const destinationStopId = sp.get("destinationStopId") || undefined;
    const userLat = sp.get("userLat") ? Number(sp.get("userLat")) : null;
    const userLng = sp.get("userLng") ? Number(sp.get("userLng")) : null;

    if (!hasLocalSqliteDb()) {
      const detail = await cloudGetTripDetail({
        tripId,
        serviceDate,
        referenceNow,
        boardingStopId,
        destinationStopId,
        userLat: userLat != null && Number.isFinite(userLat) ? userLat : null,
        userLng: userLng != null && Number.isFinite(userLng) ? userLng : null,
      });
      if (!detail) {
        return NextResponse.json(
          { error: `Trip "${tripId}" was not found or is inactive.` },
          { status: 404 }
        );
      }
      return NextResponse.json(detail);
    }

    const db = getBusDb();
    let effBoardId = boardingStopId;
    if (!effBoardId && userLat != null && userLng != null && Number.isFinite(userLat) && Number.isFinite(userLng)) {
      const tStops = db.getTripStops(tripId);
      const destLimitIdx = destinationStopId
        ? Math.max(1, tStops.findIndex((s) => s.stopId === destinationStopId))
        : Math.max(1, tStops.length - 1);
      let bestDist = Infinity;
      for (let i = 0; i < destLimitIdx && i < tStops.length; i++) {
        const st = tStops[i].stop;
        if (st.lat != null && st.lng != null) {
          const d = Math.hypot(st.lat - userLat, st.lng - userLng);
          if (d < bestDist) {
            bestDist = d;
            effBoardId = st.stopId;
          }
        }
      }
    }

    const detail = getTripDetail(db, {
      tripId,
      serviceDate,
      referenceNow,
      boardingStopId: effBoardId,
      destinationStopId,
    });

    if (!detail) {
      return NextResponse.json(
        { error: `Trip "${tripId}" was not found or is inactive.` },
        { status: 404 }
      );
    }

    const effBoard = effBoardId ?? detail.stops[0]?.stopId;
    const effDest =
      destinationStopId ?? detail.stops[detail.stops.length - 1]?.stopId;
    if (effBoard && effDest) {
      const boardMeta = detail.stops.find((s) => s.stopId === effBoard);
      const validLat = userLat != null && Number.isFinite(userLat) ? userLat : null;
      const validLng = userLng != null && Number.isFinite(userLng) ? userLng : null;
      const feederInfo =
        validLat != null && validLng != null && boardMeta
          ? findBestFeederBusForTrip(db, {
              userLat: validLat,
              userLng: validLng,
              boardStop: boardMeta.stop,
              mainTripId: detail.trip.tripId,
              mainBoardTime:
                boardMeta.scheduledDeparture ?? boardMeta.scheduledArrival,
              mainDayOffset: boardMeta.dayOffset,
              serviceDate: detail.serviceDate,
            })
          : null;

      detail.feederInfo = feederInfo;
      detail.instructions = buildCommuterInstructions({
        detail,
        boardingStopId: effBoard,
        destinationStopId: effDest,
        userLat: validLat,
        userLng: validLng,
        db,
        feederInfo,
      });
    }

    return NextResponse.json(detail);
  } catch (err) {
    return NextResponse.json(
      { error: "Failed to load trip details", detail: (err as Error).message },
      { status: 500 }
    );
  }
}
