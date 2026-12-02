import type { BusDatabase } from "../db";
import type {
  CommuterInstructionStep,
  NearbyBusItem,
  NearbyDiscoveryResponse,
  NearbyStopSummary,
  StopLocation,
  TripDetailResponse,
} from "../types";
import { calculateEstimatedProgress } from "./estimation";
import { assessSourceReliability } from "./reliability";
import { validateTripSchedule } from "./schedule";
import { doesCalendarOperateOnDate, formatLocalTimeStr, toLocalDateTime } from "./time";

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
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
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function findNearbyStops(
  db: BusDatabase,
  lat: number,
  lng: number,
  radiusKm = 5,
  limit = 60
): NearbyStopSummary[] {
  const latDelta = radiusKm / 111.0;
  const lngDelta = radiusKm / (111.0 * Math.max(0.2, Math.cos((lat * Math.PI) / 180)));

  const candidates = db.findStopsInBounds(
    lat - latDelta,
    lat + latDelta,
    lng - lngDelta,
    lng + lngDelta
  );

  const within = candidates
    .map((stop) => {
      const distKm = haversineDistanceKm(lat, lng, stop.lat!, stop.lng!);
      const distanceMeters = Math.round(distKm * 1000);
      const walkMinutes = Math.max(1, Math.round(distanceMeters / 75));
      return { stop, distKm, distanceMeters, walkMinutes };
    })
    .filter((item) => item.distKm <= radiusKm)
    .sort((a, b) => a.distanceMeters - b.distanceMeters)
    .slice(0, limit);

  if (within.length === 0) return [];

  const stopIds = within.map((w) => w.stop.stopId);
  const ph = stopIds.map(() => "?").join(",");
  const routeRows = db.db
    .prepare(
      `SELECT DISTINCT ts.stop_id, r.route_code
       FROM trip_stops ts
       JOIN trips t ON t.trip_id = ts.trip_id
       JOIN routes r ON r.route_id = t.route_id
       WHERE ts.stop_id IN (${ph}) AND t.is_active = 1 AND r.is_active = 1`
    )
    .all(...stopIds) as Array<{ stop_id: string; route_code: string }>;

  const routeMap = new Map<string, string[]>();
  for (const row of routeRows) {
    const arr = routeMap.get(row.stop_id) ?? [];
    if (arr.length < 12 && !arr.includes(row.route_code)) {
      arr.push(row.route_code);
      routeMap.set(row.stop_id, arr);
    }
  }

  return within.map((w) => ({
    stop: w.stop,
    distanceMeters: w.distanceMeters,
    walkMinutes: w.walkMinutes,
    routeCodes: routeMap.get(w.stop.stopId) ?? [],
  }));
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function minutesToHHmm(totalMins: number): string {
  const m = ((totalMins % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(m / 60))}:${pad2(m % 60)}`;
}

export function discoverNearbyBuses(
  db: BusDatabase,
  params: {
    lat: number;
    lng: number;
    radiusKm?: number;
    serviceDate: string;
    referenceNow: Date;
    stopIdFilter?: string;
    fullDay?: boolean;
  }
): NearbyDiscoveryResponse {
  const requestedRadiusKm = Math.min(25, Math.max(0.5, params.radiusKm ?? 5));
  const { lat, lng, serviceDate, referenceNow, stopIdFilter, fullDay = false } = params;

  const radiiToTry = stopIdFilter
    ? [requestedRadiusKm]
    : [requestedRadiusKm, Math.max(requestedRadiusKm, 12), 25];

  let effectiveRadiusKm = requestedRadiusKm;
  let nearbyStops: NearbyStopSummary[] = [];
  let nearbyBuses: NearbyBusItem[] = [];

  for (const tryRadius of radiiToTry) {
    effectiveRadiusKm = tryRadius;
    nearbyStops = findNearbyStops(db, lat, lng, tryRadius, 60);

    let targetStops = nearbyStops;
    if (stopIdFilter) {
      const filtered = nearbyStops.filter((s) => s.stop.stopId === stopIdFilter);
      if (filtered.length > 0) {
        targetStops = filtered;
      } else {
        const explicitStop = db.getStopById(stopIdFilter);
        if (explicitStop && explicitStop.lat != null && explicitStop.lng != null) {
          const distMeters = Math.round(
            haversineDistanceKm(lat, lng, explicitStop.lat, explicitStop.lng) * 1000
          );
          targetStops = [
            {
              stop: explicitStop,
              distanceMeters: distMeters,
              walkMinutes: Math.max(1, Math.round(distMeters / 75)),
              routeCodes: [],
            },
          ];
        }
      }
    }

    const targetTopStops = targetStops.slice(0, 25);
    const stopMetaMap = new Map(targetTopStops.map((s) => [s.stop.stopId, s]));
    nearbyBuses = [];

    if (targetTopStops.length > 0) {
      const istTime = formatLocalTimeStr(referenceNow);
      const [istH, istM] = istTime.split(":").map(Number);
      const nowMins = istH * 60 + istM;
      const minTime = fullDay ? "00:00" : minutesToHHmm(nowMins - 5);
      const maxTime = fullDay ? "23:59" : minutesToHHmm(nowMins + 180);
      const wrapsMidnight = !fullDay && minTime > maxTime;

      const stopIds = targetTopStops.map((s) => s.stop.stopId);
      const ph = stopIds.map(() => "?").join(",");

      const timeFilter = wrapsMidnight
        ? `(COALESCE(ts.scheduled_arrival, ts.scheduled_departure) >= ? OR COALESCE(ts.scheduled_arrival, ts.scheduled_departure) <= ?)`
        : `COALESCE(ts.scheduled_arrival, ts.scheduled_departure) BETWEEN ? AND ?`;

      const rowLimit = fullDay ? 1200 : 350;
      const candidateRows = db.db
        .prepare(
          `SELECT ts.trip_id, ts.stop_id, ts.stop_sequence,
                  COALESCE(ts.scheduled_arrival, ts.scheduled_departure) AS stop_time,
                  ts.day_offset,
                  t.route_id, t.calendar_id, t.headsign, t.source_id, t.updated_at, t.conflicting_source_note,
                  r.route_code, r.name AS route_name, r.operator, r.service_type
           FROM trip_stops ts
           JOIN trips t ON t.trip_id = ts.trip_id
           JOIN routes r ON r.route_id = t.route_id
           WHERE ts.stop_id IN (${ph})
             AND t.is_active = 1
             AND r.is_active = 1
             AND ${timeFilter}
           ORDER BY stop_time ASC
           LIMIT ${rowLimit}`
        )
        .all(...stopIds, minTime, maxTime) as Array<Record<string, unknown>>;

      const calendars = new Map(db.getCalendars().map((c) => [c.calendarId, c]));
      const sources = new Map(db.getSources().map((s) => [s.sourceId, s]));

      const bestRowPerTrip = new Map<
        string,
        { row: Record<string, unknown>; stopEntry: NearbyStopSummary; minutesUntilArrival: number }
      >();

      for (const row of candidateRows) {
        const tripId = String(row.trip_id);
        const stopId = String(row.stop_id);
        const stopTime = String(row.stop_time);

        const calendar = calendars.get(String(row.calendar_id));
        if (!calendar || !doesCalendarOperateOnDate(calendar, serviceDate)) {
          continue;
        }
        const stopEntry = stopMetaMap.get(stopId);
        if (!stopEntry) continue;

        const rawDayOffset = Number(row.day_offset);
        const effectiveDayOffset =
          wrapsMidnight && stopTime <= maxTime && rawDayOffset === 0 ? 1 : rawDayOffset;
        const targetDt = toLocalDateTime(serviceDate, stopTime, effectiveDayOffset);
        const minutesUntilArrival = Math.round(
          (targetDt.getTime() - referenceNow.getTime()) / 60000
        );
        if (!fullDay && (minutesUntilArrival < -2 || minutesUntilArrival > 180)) continue;

        const prev = bestRowPerTrip.get(tripId);
        if (!prev || stopEntry.distanceMeters < prev.stopEntry.distanceMeters) {
          bestRowPerTrip.set(tripId, { row, stopEntry, minutesUntilArrival });
        }
      }

      const rankEntry = (x: {
        row: Record<string, unknown>;
        stopEntry: NearbyStopSummary;
        minutesUntilArrival: number;
      }) => {
        if (fullDay) {
          return x.minutesUntilArrival;
        }
        const walkablePenalty = x.stopEntry.walkMinutes <= 15 ? 0 : 1000;
        const catchablePenalty =
          x.minutesUntilArrival >= x.stopEntry.walkMinutes ? 0 : 400;
        return walkablePenalty + catchablePenalty + x.minutesUntilArrival;
      };

      const sortedBest = Array.from(bestRowPerTrip.values()).sort(
        (a, b) => rankEntry(a) - rankEntry(b)
      );
      const seenRouteDir = new Set<string>();
      const maxResults = fullDay ? 120 : 35;

      for (const { row, stopEntry, minutesUntilArrival } of sortedBest) {
        const tripId = String(row.trip_id);
        const routeCode = String(row.route_code);
        const headsign = String(row.headsign);
        const stopTime = String(row.stop_time);
        const dirKey = fullDay
          ? `${routeCode}::${headsign}::${stopTime}`
          : `${routeCode}::${headsign}`;
        if (seenRouteDir.has(dirKey)) continue;

        const source = sources.get(String(row.source_id));
        if (!source) continue;

        seenRouteDir.add(dirKey);
        const tripStops = db.getTripStops(tripId);
        const scheduleErrors = validateTripSchedule(tripStops, serviceDate);
        const reliability = assessSourceReliability(
          source,
          String(row.updated_at),
          referenceNow,
          row.conflicting_source_note ? String(row.conflicting_source_note) : null
        );

        const progress = calculateEstimatedProgress({
          stops: tripStops,
          serviceDate,
          referenceNow,
          reliability,
          scheduleValidationErrors: scheduleErrors,
        });

        let estimatedBusLat: number | null = null;
        let estimatedBusLng: number | null = null;
        let busDistanceKm: number | null = null;

        if (progress.state === "Estimated" && progress.currentSegment) {
          const { fromStop, toStop, segmentPercent } = progress.currentSegment;
          if (
            fromStop.stop.lat != null &&
            fromStop.stop.lng != null &&
            toStop.stop.lat != null &&
            toStop.stop.lng != null
          ) {
            const ratio = segmentPercent / 100;
            estimatedBusLat =
              fromStop.stop.lat + (toStop.stop.lat - fromStop.stop.lat) * ratio;
            estimatedBusLng =
              fromStop.stop.lng + (toStop.stop.lng - fromStop.stop.lng) * ratio;
            busDistanceKm =
              Math.round(
                haversineDistanceKm(lat, lng, estimatedBusLat, estimatedBusLng) * 10
              ) / 10;
          }
        }

        nearbyBuses.push({
          tripId,
          routeId: String(row.route_id),
          routeCode,
          routeName: String(row.route_name),
          operator: String(row.operator),
          serviceType: String(row.service_type),
          headsign,
          nearestStop: stopEntry.stop,
          stopDistanceMeters: stopEntry.distanceMeters,
          walkMinutes: stopEntry.walkMinutes,
          scheduledTimeAtStop: stopTime,
          minutesUntilArrival,
          state:
            progress.state === "Estimated"
              ? "Estimated"
              : reliability.isOutdated
                ? "Outdated"
                : reliability.state === "Unavailable"
                  ? "Unavailable"
                  : "Scheduled",
          phase: progress.phase,
          estimatedBusLat,
          estimatedBusLng,
          busDistanceKm,
          progressText: progress.explanation,
          sourceName: source.name,
        });

        if (nearbyBuses.length >= maxResults) break;
      }
    }

    if (nearbyBuses.length >= 3) break;
  }

  return {
    centerLat: lat,
    centerLng: lng,
    radiusKm: effectiveRadiusKm,
    referenceTime: referenceNow.toISOString(),
    serviceDate,
    nearbyStops,
    nearbyBuses,
  };
}

export function buildCommuterInstructions(params: {
  detail: TripDetailResponse;
  boardingStopId: string;
  destinationStopId: string;
  userLat?: number | null;
  userLng?: number | null;
  db?: BusDatabase;
  feederInfo?: TripDetailResponse["feederInfo"];
}): CommuterInstructionStep[] {
  const { detail, boardingStopId, destinationStopId, userLat, userLng, db, feederInfo } = params;
  const steps: CommuterInstructionStep[] = [];

  const boardIdx = detail.stops.findIndex((s) => s.stopId === boardingStopId);
  const destIdx = detail.stops.findIndex((s) => s.stopId === destinationStopId);
  const boardStop = detail.stops[boardIdx];
  const destStop = detail.stops[destIdx];

  if (!boardStop || !destStop || boardIdx < 0 || destIdx <= boardIdx) {
    return [
      {
        stepNumber: 1,
        kind: "warning",
        title: "Invalid stop order",
        detail:
          "Please select a boarding stop that appears before your destination on this route.",
        badge: "Unavailable",
      },
    ];
  }

  let stepNum = 1;

  // Step 1: Walk to boarding stop
  if (
    userLat != null &&
    userLng != null &&
    boardStop.stop.lat != null &&
    boardStop.stop.lng != null
  ) {
    const distMeters = Math.round(
      haversineDistanceKm(userLat, userLng, boardStop.stop.lat, boardStop.stop.lng) *
        1000
    );
    const walkMins = Math.max(1, Math.round(distMeters / 75));
    const etaMins = detail.boardingArrival?.estimatedMinutesRemaining ?? null;
    const stopType = /bus stand|bus station|terminus|hub|cmbt|kcbt/i.test(
      `${boardStop.stop.name} ${boardStop.stop.landmark ?? ""}`
    )
      ? "Bus Stand"
      : "Bus Stop";

    if (
      feederInfo &&
      feederInfo.boardingStop.lat != null &&
      feederInfo.boardingStop.lng != null
    ) {
      const fDistMeters = Math.round(
        haversineDistanceKm(
          userLat,
          userLng,
          feederInfo.boardingStop.lat,
          feederInfo.boardingStop.lng
        ) * 1000
      );
      const fWalkMins = Math.max(1, Math.round(fDistMeters / 75));
      steps.push({
        stepNumber: stepNum++,
        kind: "walk",
        title:
          fDistMeters < 40
            ? `At ${feederInfo.boardingStop.name}`
            : `Walk ~${fWalkMins} min to ${feederInfo.boardingStop.name}`,
        detail:
          fDistMeters < 40
            ? `Wait at ${feederInfo.boardingStop.name} (${feederInfo.boardingStop.district}) for connecting Feeder Bus ${feederInfo.feederRouteCode}.`
            : `Walk ${fDistMeters < 1000 ? `${fDistMeters} m` : `${(fDistMeters / 1000).toFixed(1)} km`} (~${fWalkMins} min) from your live location to ${feederInfo.boardingStop.name} to catch connecting Feeder Bus ${feederInfo.feederRouteCode}.`,
        timeLabel: fDistMeters < 40 ? "At stop" : `${fWalkMins} min walk`,
      });
      steps.push({
        stepNumber: stepNum++,
        kind: "board",
        title: `Feeder Bus ${feederInfo.feederRouteCode} -> ${feederInfo.transferStop.name}`,
        detail: `Catch Bus ${feederInfo.feederRouteCode} from ${feederInfo.boardingStop.name} at ${feederInfo.departureTime} and get down at ${feederInfo.transferStop.name} at ${feederInfo.arrivalTime} to connect to Bus ${detail.route.routeCode}.`,
        timeLabel: `${feederInfo.departureTime} -> ${feederInfo.arrivalTime}`,
        badge: "Connecting Bus",
      });
    } else if (distMeters < 40) {
      steps.push({
        stepNumber: stepNum++,
        kind: "walk",
        title: `At ${boardStop.stop.name}`,
        detail: `Wait at ${boardStop.stop.name} (${stopType}, ${boardStop.stop.district}).`,
        timeLabel: "At stop",
      });
    } else if (distMeters <= 800) {
      let pacingNote = `Walk ${distMeters} m (~${walkMins} min) from your live location to ${boardStop.stop.name} (${stopType}).`;
      if (etaMins !== null) {
        if (walkMins <= etaMins) {
          pacingNote += ` Leave now — ${etaMins - walkMins} min buffer before bus arrival.`;
        } else {
          pacingNote += ` Tight connection: bus expected in ${etaMins} min (~${walkMins} min walk).`;
        }
      }

      steps.push({
        stepNumber: stepNum++,
        kind: "walk",
        title: `Walk ~${walkMins} min to ${boardStop.stop.name}`,
        detail: pacingNote,
        timeLabel: `${walkMins} min walk`,
      });
    } else {
      const distKmText = `${(distMeters / 1000).toFixed(1)} km`;
      const autoMins = Math.max(3, Math.round(distMeters / 350));

      let closestLocalText = "";
      if (db) {
        const candidates = db.findStopsInBounds(
          userLat - 0.016,
          userLat + 0.016,
          userLng - 0.016,
          userLng + 0.016
        );
        let bestLocal: { stop: StopLocation; meters: number } | null = null;
        for (const st of candidates) {
          if (st.stopId === boardStop.stopId || st.lat == null || st.lng == null) {
            continue;
          }
          const m = Math.round(
            haversineDistanceKm(userLat, userLng, st.lat, st.lng) * 1000
          );
          if (m < distMeters - 300 && m <= 1200 && (!bestLocal || m < bestLocal.meters)) {
            bestLocal = { stop: st, meters: m };
          }
        }
        if (bestLocal) {
          const localWalk = Math.max(1, Math.round(bestLocal.meters / 75));
          closestLocalText = ` Nearest stop to you right now is ${bestLocal.stop.name} (${bestLocal.meters} m, ~${localWalk} min walk) — catch a local feeder bus or share-auto from there towards ${boardStop.stop.name}.`;
        }
      }

      if (distMeters <= 1800) {
        let pacingNote = `${boardStop.stop.name} (${stopType}) is ${distKmText} away (~${walkMins} min walk, or ~${autoMins} min by Auto / Share-Auto).`;
        if (etaMins !== null && etaMins < walkMins) {
          pacingNote += ` Take a Share-Auto / Auto to catch the bus in ${etaMins} min.`;
        } else if (etaMins !== null) {
          pacingNote += ` Bus expected in ${etaMins} min.`;
        }
        pacingNote += closestLocalText;

        steps.push({
          stepNumber: stepNum++,
          kind: "walk",
          title: `Walk (${walkMins}m) or Auto (${autoMins}m) to ${boardStop.stop.name}`,
          detail: pacingNote,
          timeLabel: `${distKmText} · Walk/Auto`,
          badge: "Moderate Distance",
        });
      } else {
        let longNote = `${boardStop.stop.name} (${stopType}) is ${distKmText} away — too far to walk (~${walkMins} min). Take an Auto, Share-Auto, Two-wheeler, or local feeder bus (~${autoMins} min travel).`;
        if (etaMins !== null) {
          longNote +=
            autoMins <= etaMins
              ? ` Bus expected in ${etaMins} min.`
              : ` Note: Bus departs in ${etaMins} min; check the next departure if you cannot reach in time.`;
        }
        longNote += closestLocalText;

        steps.push({
          stepNumber: stepNum++,
          kind: "walk",
          title: `Take Auto / Feeder (${distKmText}) to ${boardStop.stop.name}`,
          detail: longNote,
          timeLabel: `~${autoMins}m Auto`,
          badge: "Auto / Feeder",
        });
      }
    }
  } else {
    steps.push({
      stepNumber: stepNum++,
      kind: "walk",
      title: `Reach ${boardStop.stop.name}`,
      detail: `Arrive at ${boardStop.stop.name} (${boardStop.stop.town}) a few minutes before scheduled arrival.`,
    });
  }

  // Step 2: Board Bus
  const boardTime =
    detail.boardingArrival?.scheduledTime ??
    boardStop.scheduledDeparture ??
    boardStop.scheduledArrival ??
    "Unknown";
  const etaMins = detail.boardingArrival?.estimatedMinutesRemaining;
  const boardState = detail.boardingArrival?.state ?? detail.reliability.state;

  let boardDetail = `Board Bus ${detail.route.routeCode} towards ${detail.trip.headsign}.`;
  if (detail.boardingArrival?.isPastScheduled) {
    boardDetail += ` Scheduled time (${boardTime}) has passed.`;
  } else if (etaMins !== null && etaMins !== undefined) {
    boardDetail += ` Expected at ${boardTime} (in ${etaMins} min).`;
  } else {
    boardDetail += ` Scheduled time: ${boardTime}.`;
  }

  steps.push({
    stepNumber: stepNum++,
    kind: "board",
    title: `Catch Bus ${detail.route.routeCode}`,
    detail: boardDetail,
    timeLabel: boardTime,
    badge: boardState,
  });

  // Step 3: Ride N stops
  const stopsBetween = destIdx - boardIdx;
  const boardTimeStr = boardStop.scheduledDeparture ?? boardStop.scheduledArrival;
  const destTimeStr = destStop.scheduledArrival ?? destStop.scheduledDeparture;
  let rideDurationText = "";
  if (boardTimeStr && destTimeStr) {
    const startMs = toLocalDateTime(
      detail.serviceDate,
      boardTimeStr,
      boardStop.dayOffset
    ).getTime();
    const endMs = toLocalDateTime(
      detail.serviceDate,
      destTimeStr,
      destStop.dayOffset
    ).getTime();
    const mins = Math.max(1, Math.round((endMs - startMs) / 60000));
    rideDurationText = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins} min`;
  }

  steps.push({
    stepNumber: stepNum++,
    kind: "ride",
    title: `Ride ${stopsBetween} ${stopsBetween === 1 ? "stop" : "stops"}${rideDurationText ? ` (${rideDurationText})` : ""}`,
    detail: detail.progress.explanation,
    timeLabel: rideDurationText || undefined,
    badge: detail.progress.state,
  });

  // Step 4: Alight at destination
  steps.push({
    stepNumber: stepNum++,
    kind: "alight",
    title: `Get off at ${destStop.stop.name}`,
    detail: `Alight at ${destStop.stop.name} (${destStop.stop.town}). ${destTimeStr ? `Scheduled arrival ${destTimeStr}${destStop.dayOffset > 0 ? " (+1 day)" : ""}.` : "Arrival timing unavailable."}`,
    timeLabel: destTimeStr ?? undefined,
  });

  return steps;
}
