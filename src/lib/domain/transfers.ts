import type { BusDatabase } from "../db";
import type {
  CommuterInstructionStep,
  SearchServiceMatch,
  StopLocation,
  TransferJourneyMatch,
  TripDetailResponse,
  TripStopWithMeta,
} from "../types";
import { assessSourceReliability } from "./reliability";
import { validateTripSchedule } from "./schedule";
import { doesCalendarOperateOnDate, toLocalDateTime } from "./time";

function distanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function expandVicinityStopIds(db: BusDatabase, hub: StopLocation): StopLocation[] {
  const sameNameStops = db
    .searchStops(hub.name, 8)
    .filter((s) => s.name.toLowerCase() === hub.name.toLowerCase());

  if (hub.lat == null || hub.lng == null) {
    return sameNameStops.length > 0 ? sameNameStops : [hub];
  }
  const near = db
    .findStopsInBounds(
      hub.lat - 0.0045,
      hub.lat + 0.0045,
      hub.lng - 0.0045,
      hub.lng + 0.0045
    )
    .filter((s) =>
      s.lat != null && s.lng != null
        ? distanceKm(hub.lat!, hub.lng!, s.lat, s.lng) <= 0.45
        : false
    );

  const map = new Map<string, StopLocation>();
  for (const s of [hub, ...sameNameStops, ...near]) {
    map.set(s.stopId, s);
  }
  return Array.from(map.values());
}

function buildServiceMatchFromTrip(
  db: BusDatabase,
  tripId: string,
  originIdx: number,
  destIdx: number,
  tripStops: TripStopWithMeta[],
  travelDate: string,
  referenceNow: Date,
  calendars: Map<string, ReturnType<BusDatabase["getCalendars"]>[number]>,
  sources: Map<string, ReturnType<BusDatabase["getSources"]>[number]>
): SearchServiceMatch | null {
  const trip = db.getTripById(tripId);
  if (!trip || !trip.isActive) return null;
  const route = db.getRouteById(trip.routeId);
  if (!route || !route.isActive) return null;
  const calendar = calendars.get(trip.calendarId);
  if (!calendar || !doesCalendarOperateOnDate(calendar, travelDate)) return null;

  if (validateTripSchedule(tripStops, travelDate).length > 0) return null;

  const source = sources.get(trip.sourceId) ?? sources.get(route.sourceId);
  if (!source) return null;

  const reliability = assessSourceReliability(
    source,
    trip.updatedAt,
    referenceNow,
    trip.conflictingSourceNote
  );

  const hasIncompleteIntermediateTimings = tripStops
    .slice(originIdx, destIdx + 1)
    .some(
      (ts) =>
        !ts.timingReliable || (!ts.scheduledArrival && !ts.scheduledDeparture)
    );

  return {
    trip,
    route,
    calendar,
    originStop: tripStops[originIdx],
    destinationStop: tripStops[destIdx],
    serviceDate: travelDate,
    reliability,
    stopCountBetween: destIdx - originIdx,
    hasIncompleteIntermediateTimings,
  };
}

export function findTwoLegTransfers(
  db: BusDatabase,
  params: {
    originGroupIds: string[];
    destGroupIds: string[];
    travelDate: string;
    referenceNow: Date;
    userLat?: number;
    userLng?: number;
    limit?: number;
  }
): TransferJourneyMatch[] {
  const {
    originGroupIds,
    destGroupIds,
    travelDate,
    referenceNow,
    userLat,
    userLng,
    limit = 6,
  } = params;

  if (originGroupIds.length === 0 || destGroupIds.length === 0) return [];

  // Step 1: Discover stops directly reachable from Origin stops
  const reachableStops = db.findOutboundReachableStops(originGroupIds, 75);
  if (reachableStops.length === 0) return [];

  const originSet = new Set(originGroupIds);
  const destSet = new Set(destGroupIds);

  // Map each reachable hub name/stop to co-located stop IDs (< 450m)
  const hubGroups: Array<{ hub: StopLocation; ids: Set<string> }> = [];
  const allTransferIds = new Set<string>();
  const stopIdToGroupIdx = new Map<string, number>();

  for (const hub of reachableStops) {
    if (originSet.has(hub.stopId) || destSet.has(hub.stopId)) continue;
    if (stopIdToGroupIdx.has(hub.stopId)) continue;

    const expanded = expandVicinityStopIds(db, hub);
    const ids = new Set<string>();
    const groupIdx = hubGroups.length;
    for (const s of expanded) {
      if (!originSet.has(s.stopId) && !destSet.has(s.stopId)) {
        ids.add(s.stopId);
        allTransferIds.add(s.stopId);
        stopIdToGroupIdx.set(s.stopId, groupIdx);
      }
    }
    if (ids.size > 0) {
      hubGroups.push({ hub, ids });
    }
  }

  if (allTransferIds.size === 0) return [];
  const transferStopIdArr = Array.from(allTransferIds).slice(0, 120);

  // Step 2: Find Leg 2 trips from transfer stops -> destination stops
  const leg2TripIds = db.findConnectingTripIds(transferStopIdArr, destGroupIds, 180);
  if (leg2TripIds.length === 0) return [];

  // Filter transfer stops down to ONLY those that actually serve a Leg 2 trip!
  const calendars = new Map(db.getCalendars().map((c) => [c.calendarId, c]));
  const sources = new Map(db.getSources().map((s) => [s.sourceId, s]));

  interface LegCandidate {
    match: SearchServiceMatch;
    stops: TripStopWithMeta[];
    transferGroupIdx: number;
    transferStop: TripStopWithMeta;
    timeMs: number;
  }

  const leg2ByGroup = new Map<number, LegCandidate[]>();
  const confirmedTransferIds = new Set<string>();

  for (const tripId of leg2TripIds) {
    const tStops = db.getTripStops(tripId);
    const destIdx = tStops.findIndex((s) => destSet.has(s.stopId));
    if (destIdx <= 0) continue;

    for (let i = 0; i < destIdx; i++) {
      const gIdx = stopIdToGroupIdx.get(tStops[i].stopId);
      if (gIdx === undefined) continue;
      const depStr = tStops[i].scheduledDeparture ?? tStops[i].scheduledArrival;
      if (!depStr) continue;

      const match = buildServiceMatchFromTrip(
        db,
        tripId,
        i,
        destIdx,
        tStops,
        travelDate,
        referenceNow,
        calendars,
        sources
      );
      if (!match) continue;

      const depMs = toLocalDateTime(
        travelDate,
        depStr,
        tStops[i].dayOffset
      ).getTime();

      for (const id of hubGroups[gIdx].ids) {
        confirmedTransferIds.add(id);
      }
      const list = leg2ByGroup.get(gIdx) ?? [];
      list.push({
        match,
        stops: tStops.slice(i, destIdx + 1),
        transferGroupIdx: gIdx,
        transferStop: tStops[i],
        timeMs: depMs,
      });
      leg2ByGroup.set(gIdx, list);
      break; // earliest boarding stop on this Leg 2 trip
    }
  }

  if (confirmedTransferIds.size === 0) return [];

  // Step 3: Find Leg 1 trips from Origin stops -> confirmed transfer stops
  const leg1TripIds = db.findConnectingTripIds(
    originGroupIds,
    Array.from(confirmedTransferIds),
    150
  );
  if (leg1TripIds.length === 0) return [];

  const leg1Candidates: LegCandidate[] = [];
  for (const tripId of leg1TripIds) {
    const tStops = db.getTripStops(tripId);
    const origIdx = tStops.findIndex((s) => originSet.has(s.stopId));
    if (origIdx < 0) continue;

    for (let j = origIdx + 1; j < tStops.length; j++) {
      const gIdx = stopIdToGroupIdx.get(tStops[j].stopId);
      if (gIdx === undefined || !leg2ByGroup.has(gIdx)) continue;
      const arrStr = tStops[j].scheduledArrival ?? tStops[j].scheduledDeparture;
      if (!arrStr) continue;

      const match = buildServiceMatchFromTrip(
        db,
        tripId,
        origIdx,
        j,
        tStops,
        travelDate,
        referenceNow,
        calendars,
        sources
      );
      if (!match) continue;

      const arrMs = toLocalDateTime(
        travelDate,
        arrStr,
        tStops[j].dayOffset
      ).getTime();

      leg1Candidates.push({
        match,
        stops: tStops.slice(origIdx, j + 1),
        transferGroupIdx: gIdx,
        transferStop: tStops[j],
        timeMs: arrMs,
      });
    }
  }

  // Step 4: Pair Leg 1 -> Leg 2 with sensible layover (4..90 min)
  const results: TransferJourneyMatch[] = [];
  const seenPairs = new Set<string>();

  for (const l1 of leg1Candidates) {
    const l2List = leg2ByGroup.get(l1.transferGroupIdx) ?? [];
    for (const l2 of l2List) {
      if (l1.match.route.routeId === l2.match.route.routeId) continue;
      const layoverMins = Math.round((l2.timeMs - l1.timeMs) / 60000);
      if (layoverMins < 4 || layoverMins > 90) continue;

      const pairKey = `${l1.match.route.routeCode}|${hubGroups[l1.transferGroupIdx].hub.name}|${l2.match.route.routeCode}`;
      if (seenPairs.has(pairKey)) continue;
      seenPairs.add(pairKey);

      const boardTimeStr =
        l1.match.originStop.scheduledDeparture ??
        l1.match.originStop.scheduledArrival ??
        "00:00";
      const finalArrStr =
        l2.match.destinationStop.scheduledArrival ??
        l2.match.destinationStop.scheduledDeparture ??
        "00:00";
      const startMs = toLocalDateTime(
        travelDate,
        boardTimeStr,
        l1.match.originStop.dayOffset
      ).getTime();
      const endMs = toLocalDateTime(
        travelDate,
        finalArrStr,
        l2.match.destinationStop.dayOffset
      ).getTime();
      const totalDurationMinutes = Math.max(10, Math.round((endMs - startMs) / 60000));

      const xferStop = l1.transferStop.stop;
      const boardStop = l1.match.originStop.stop;
      const destStop = l2.match.destinationStop.stop;

      const instructions: CommuterInstructionStep[] = [];
      let sn = 1;
      if (
        userLat != null &&
        userLng != null &&
        boardStop.lat != null &&
        boardStop.lng != null
      ) {
        const distMeters = Math.round(
          distanceKm(userLat, userLng, boardStop.lat, boardStop.lng) * 1000
        );
        const walkMins = Math.max(1, Math.round(distMeters / 75));
        instructions.push({
          stepNumber: sn++,
          kind: "walk",
          title:
            distMeters < 40
              ? `At ${boardStop.name}`
              : distMeters <= 1200
                ? `Walk ~${walkMins} min to ${boardStop.name}`
                : `Reach ${boardStop.name} (${(distMeters / 1000).toFixed(1)} km)`,
          detail:
            distMeters <= 1200
              ? `Walk ${distMeters} m (~${walkMins} min) from your location to ${boardStop.name}.`
              : `${boardStop.name} is ${(distMeters / 1000).toFixed(1)} km away (~${Math.max(3, Math.round(distMeters / 350))} min by auto/two-wheeler).`,
          timeLabel: distMeters < 40 ? "At stop" : `${walkMins}m walk`,
        });
      }

      instructions.push({
        stepNumber: sn++,
        kind: "board",
        title: `Leg 1: Catch Bus ${l1.match.route.routeCode} to ${xferStop.name}`,
        detail: `Board ${l1.match.route.routeCode} (${l1.match.route.operator}) at ${boardStop.name} at ${boardTimeStr}. Get down at ${xferStop.name} at ${l1.transferStop.scheduledArrival ?? l1.transferStop.scheduledDeparture}.`,
        timeLabel: boardTimeStr,
        badge: l1.match.reliability.state,
      });

      instructions.push({
        stepNumber: sn++,
        kind: "ride",
        title: `Transfer at ${xferStop.name} (${layoverMins} min wait)`,
        detail: `Alight at ${xferStop.name} (${xferStop.district}) and wait ${layoverMins} min to board ${l2.match.route.routeCode} departing ${l2.transferStop.scheduledDeparture ?? l2.transferStop.scheduledArrival}.`,
        timeLabel: `${layoverMins}m transfer`,
      });

      instructions.push({
        stepNumber: sn++,
        kind: "board",
        title: `Leg 2: Catch Bus ${l2.match.route.routeCode} to ${destStop.name}`,
        detail: `Board Bus ${l2.match.route.routeCode} towards ${l2.match.trip.headsign} from ${l2.transferStop.stop.name} at ${l2.transferStop.scheduledDeparture ?? l2.transferStop.scheduledArrival}.`,
        timeLabel:
          l2.transferStop.scheduledDeparture ??
          l2.transferStop.scheduledArrival ??
          undefined,
        badge: l2.match.reliability.state,
      });

      instructions.push({
        stepNumber: sn++,
        kind: "alight",
        title: `Arrive at ${destStop.name}`,
        detail: `Alight at ${destStop.name} (${destStop.district}). Total journey ~${Math.floor(totalDurationMinutes / 60) > 0 ? `${Math.floor(totalDurationMinutes / 60)}h ` : ""}${totalDurationMinutes % 60}m.`,
        timeLabel: finalArrStr,
      });

      results.push({
        transferId: `XFER-${l1.match.trip.tripId}-${l2.match.trip.tripId}`,
        transferStop: xferStop,
        layoverMinutes: layoverMins,
        totalDurationMinutes,
        leg1: l1.match,
        leg2: l2.match,
        leg1Stops: l1.stops,
        leg2Stops: l2.stops,
        instructions,
      });
    }
  }

  results.sort((a, b) => a.totalDurationMinutes - b.totalDurationMinutes);
  return results.slice(0, limit);
}

/**
 * When a user stands > 900m away from a trip's boarding stop, check whether a
 * local connecting bus runs from near their live GPS to that boarding stop
 * in time to catch the main bus.
 */
export function findBestFeederBusForTrip(
  db: BusDatabase,
  params: {
    userLat: number;
    userLng: number;
    boardStop: StopLocation;
    mainTripId: string;
    mainBoardTime: string | null;
    mainDayOffset: number;
    serviceDate: string;
  }
): TripDetailResponse["feederInfo"] {
  const {
    userLat,
    userLng,
    boardStop,
    mainTripId,
    mainBoardTime,
    mainDayOffset,
    serviceDate,
  } = params;

  if (boardStop.lat == null || boardStop.lng == null || !mainBoardTime) {
    return null;
  }

  const distKm = distanceKm(userLat, userLng, boardStop.lat, boardStop.lng);
  if (distKm <= 0.9) return null; // short walkable distance

  const nearUserStops = db
    .findStopsInBounds(
      userLat - 0.022,
      userLat + 0.022,
      userLng - 0.022,
      userLng + 0.022
    )
    .filter(
      (s) =>
        s.stopId !== boardStop.stopId &&
        s.lat != null &&
        s.lng != null &&
        distanceKm(userLat, userLng, s.lat, s.lng) <= 2.4
    )
    .slice(0, 20)
    .map((s) => s.stopId);

  if (nearUserStops.length === 0) return null;

  const boardVicinityIds = expandVicinityStopIds(db, boardStop).map((s) => s.stopId);
  const candidateFeeders = db.findConnectingTripIds(
    nearUserStops,
    boardVicinityIds,
    60
  );

  if (candidateFeeders.length === 0) return null;

  const mainBoardMs = toLocalDateTime(
    serviceDate,
    mainBoardTime,
    mainDayOffset
  ).getTime();
  const calendars = new Map(db.getCalendars().map((c) => [c.calendarId, c]));
  const nearSet = new Set(nearUserStops);
  const boardSet = new Set(boardVicinityIds);

  let best: {
    feederInfo: NonNullable<TripDetailResponse["feederInfo"]>;
    bufferMins: number;
  } | null = null;

  for (const tripId of candidateFeeders) {
    if (tripId === mainTripId) continue;
    const trip = db.getTripById(tripId);
    if (!trip || !trip.isActive) continue;
    const route = db.getRouteById(trip.routeId);
    if (!route || !route.isActive) continue;
    const cal = calendars.get(trip.calendarId);
    if (!cal || !doesCalendarOperateOnDate(cal, serviceDate)) continue;

    const tStops = db.getTripStops(tripId);
    if (validateTripSchedule(tStops, serviceDate).length > 0) continue;

    const oIdx = tStops.findIndex((s) => nearSet.has(s.stopId));
    const dIdx = tStops.findIndex((s, i) => i > oIdx && boardSet.has(s.stopId));
    if (oIdx < 0 || dIdx <= oIdx) continue;

    const depTime =
      tStops[oIdx].scheduledDeparture ?? tStops[oIdx].scheduledArrival;
    const arrTime =
      tStops[dIdx].scheduledArrival ?? tStops[dIdx].scheduledDeparture;
    if (!depTime || !arrTime) continue;

    const arrMs = toLocalDateTime(
      serviceDate,
      arrTime,
      tStops[dIdx].dayOffset
    ).getTime();
    const bufferMins = Math.round((mainBoardMs - arrMs) / 60000);
    if (bufferMins < 3 || bufferMins > 75) continue;

    if (!best || bufferMins < best.bufferMins) {
      best = {
        bufferMins,
        feederInfo: {
          feederRouteCode: route.routeCode,
          feederTripId: trip.tripId,
          boardingStop: tStops[oIdx].stop,
          transferStop: tStops[dIdx].stop,
          departureTime: depTime,
          arrivalTime: arrTime,
          stops: tStops.slice(oIdx, dIdx + 1),
        },
      };
    }
  }

  return best?.feederInfo ?? null;
}
