import type { BusDatabase } from "../db";
import type {
  RouteSearchResponse,
  SearchServiceMatch,
  TripStopWithMeta,
} from "../types";
import { resolveLocationQuery } from "./locations";
import { assessSourceReliability } from "./reliability";
import {
  doesCalendarOperateOnDate,
  isValidDateStr,
  isValidTimeStr,
  toLocalDateTime,
} from "./time";
import { findTwoLegTransfers } from "./transfers";

export function validateTripSchedule(
  stops: TripStopWithMeta[],
  serviceDate: string
): string[] {
  const errors: string[] = [];
  if (stops.length < 2) {
    errors.push("Trip must contain at least two stops.");
    return errors;
  }

  let prevSeq = -Infinity;
  let prevTimeMs = -Infinity;

  for (let i = 0; i < stops.length; i++) {
    const s = stops[i];
    if (s.stopSequence <= prevSeq) {
      errors.push(
        `Invalid stop sequence at stop ${s.stopId} (sequence ${s.stopSequence}).`
      );
    }
    prevSeq = s.stopSequence;

    if (s.dayOffset < 0 || s.dayOffset > 2) {
      errors.push(`Invalid day offset (${s.dayOffset}) at stop ${s.stop.name}.`);
    }

    if (s.scheduledArrival !== null && !isValidTimeStr(s.scheduledArrival)) {
      errors.push(
        `Invalid scheduled arrival "${s.scheduledArrival}" at ${s.stop.name}.`
      );
    }
    if (s.scheduledDeparture !== null && !isValidTimeStr(s.scheduledDeparture)) {
      errors.push(
        `Invalid scheduled departure "${s.scheduledDeparture}" at ${s.stop.name}.`
      );
    }

    const arrMs =
      s.scheduledArrival && isValidTimeStr(s.scheduledArrival)
        ? toLocalDateTime(serviceDate, s.scheduledArrival, s.dayOffset).getTime()
        : null;
    const depMs =
      s.scheduledDeparture && isValidTimeStr(s.scheduledDeparture)
        ? toLocalDateTime(serviceDate, s.scheduledDeparture, s.dayOffset).getTime()
        : null;

    if (arrMs !== null && depMs !== null && depMs < arrMs) {
      errors.push(
        `Departure (${s.scheduledDeparture}) is earlier than arrival (${s.scheduledArrival}) at ${s.stop.name}.`
      );
    }

    const checkMs = arrMs ?? depMs;
    if (checkMs !== null) {
      if (checkMs < prevTimeMs) {
        errors.push(
          `Inconsistent stop timing at ${s.stop.name}: earlier than previous stop.`
        );
      }
      prevTimeMs = depMs ?? arrMs ?? prevTimeMs;
    }
  }

  const first = stops[0];
  const last = stops[stops.length - 1];
  if (!first.scheduledDeparture && !first.scheduledArrival) {
    errors.push(`Origin stop ${first.stop.name} is missing departure timing.`);
  }
  if (!last.scheduledArrival && !last.scheduledDeparture) {
    errors.push(`Terminal stop ${last.stop.name} is missing arrival timing.`);
  }

  return errors;
}

export function searchRoutesAndServices(
  db: BusDatabase,
  params: {
    originQuery: string;
    destinationQuery: string;
    originStopId?: string;
    destinationStopId?: string;
    travelDate: string;
    referenceNow: Date;
    userLat?: number;
    userLng?: number;
    liveLocation?: boolean;
  }
): RouteSearchResponse {
  const {
    originQuery,
    destinationQuery,
    originStopId,
    destinationStopId,
    travelDate,
    referenceNow,
    userLat,
    userLng,
    liveLocation,
  } = params;

  const refIso = referenceNow.toISOString();

  if (!originQuery.trim() && !originStopId && !(liveLocation && userLat != null && userLng != null)) {
    return {
      status: "validation_error",
      message: "Starting location is required.",
      originResolved: null,
      destinationResolved: null,
      originCandidates: [],
      destinationCandidates: [],
      travelDate,
      referenceTime: refIso,
      matches: [],
    };
  }

  if (!destinationQuery.trim() && !destinationStopId) {
    return {
      status: "validation_error",
      message: "Destination location is required.",
      originResolved: null,
      destinationResolved: null,
      originCandidates: [],
      destinationCandidates: [],
      travelDate,
      referenceTime: refIso,
      matches: [],
    };
  }

  if (!isValidDateStr(travelDate)) {
    return {
      status: "validation_error",
      message: "Please select a valid travel date (YYYY-MM-DD).",
      originResolved: null,
      destinationResolved: null,
      originCandidates: [],
      destinationCandidates: [],
      travelDate,
      referenceTime: refIso,
      matches: [],
    };
  }

  const allStops = db.getStops(false);

  let originResult = originStopId
    ? resolveLocationQuery(originStopId, allStops)
    : resolveLocationQuery(originQuery, allStops);

  if (
    originResult.matches.length === 0 &&
    liveLocation &&
    userLat != null &&
    userLng != null
  ) {
    const nearby = db
      .findStopsInBounds(userLat - 0.03, userLat + 0.03, userLng - 0.03, userLng + 0.03)
      .sort((a, b) => {
        const da = Math.hypot((a.lat ?? 0) - userLat, (a.lng ?? 0) - userLng);
        const db2 = Math.hypot((b.lat ?? 0) - userLat, (b.lng ?? 0) - userLng);
        return da - db2;
      });
    if (nearby[0]) {
      originResult = {
        query: originQuery || "My Live Location",
        matches: [nearby[0]],
        ambiguous: false,
        exactMatch: nearby[0],
      };
    }
  }

  const destResult = destinationStopId
    ? resolveLocationQuery(destinationStopId, allStops)
    : resolveLocationQuery(destinationQuery, allStops);

  if (originResult.matches.length === 0 || destResult.matches.length === 0) {
    const missingParts: string[] = [];
    if (originResult.matches.length === 0) {
      missingParts.push(`starting location "${originQuery}"`);
    }
    if (destResult.matches.length === 0) {
      missingParts.push(`destination "${destinationQuery}"`);
    }
    return {
      status: "no_matching_location",
      message: `No matching location found for ${missingParts.join(" and ")}. Please choose from recognized stops.`,
      originResolved: originResult.exactMatch,
      destinationResolved: destResult.exactMatch,
      originCandidates: originResult.matches,
      destinationCandidates: destResult.matches,
      travelDate,
      referenceTime: refIso,
      matches: [],
    };
  }

  if (originResult.ambiguous || destResult.ambiguous) {
    return {
      status: "ambiguous_location",
      message:
        "Multiple stops match your entry. Please select the exact stop to continue.",
      originResolved: originResult.exactMatch,
      destinationResolved: destResult.exactMatch,
      originCandidates: originResult.matches.slice(0, 25),
      destinationCandidates: destResult.matches.slice(0, 25),
      travelDate,
      referenceTime: refIso,
      matches: [],
    };
  }

  const originStop = originResult.exactMatch!;
  const destStop = destResult.exactMatch!;

  if (originStop.stopId === destStop.stopId) {
    return {
      status: "validation_error",
      message: "Origin and destination cannot be the same stop.",
      originResolved: originStop,
      destinationResolved: destStop,
      originCandidates: [originStop],
      destinationCandidates: [destStop],
      travelDate,
      referenceTime: refIso,
      matches: [],
    };
  }

  const calendars = new Map(
    db.getCalendars().map((c) => [c.calendarId, c])
  );
  const sources = new Map(
    db.getSources().map((s) => [s.sourceId, s])
  );

  const sameStopGroup = (a: typeof originStop, b: typeof originStop) =>
    a.stopId === b.stopId ||
    (a.name.toLowerCase() === b.name.toLowerCase() &&
      (a.town.toLowerCase() === b.town.toLowerCase() ||
        (a.lat != null &&
          a.lng != null &&
          b.lat != null &&
          b.lng != null &&
          Math.abs(a.lat - b.lat) < 0.045 &&
          Math.abs(a.lng - b.lng) < 0.045)));

  // Include identical-name stops across agencies / opposite sides of the same street
  let originGroupIds = allStops
    .filter((s) => sameStopGroup(s, originStop))
    .map((s) => s.stopId);
  let destGroupIds = allStops
    .filter((s) => sameStopGroup(s, destStop))
    .map((s) => s.stopId);

  // When searching from Live GPS Location, include all walkable bus stops/stands within ~2.5 km
  if (liveLocation && userLat != null && userLng != null) {
    const walkableStops = db
      .findStopsInBounds(
        userLat - 0.023,
        userLat + 0.023,
        userLng - 0.023,
        userLng + 0.023
      )
      .map((s) => s.stopId);
    originGroupIds = Array.from(new Set([...originGroupIds, ...walkableStops]));
  }

  let candidateTripIds = db.findConnectingTripIds(
    originGroupIds,
    destGroupIds,
    400
  );

  // If exact stops have no direct connecting trips (e.g. village stop near a highway stop), expand safely within 3.5 km in the same district
  if (candidateTripIds.length === 0) {
    const expandNearbyIfUnscheduled = (
      baseStop: typeof originStop,
      baseIds: string[]
    ): string[] => {
      if (baseStop.lat == null || baseStop.lng == null) {
        return baseIds;
      }
      const dLat = 0.032; // ~3.5 km
      const dLng = 0.032;
      const nearby = db
        .findStopsInBounds(
          baseStop.lat - dLat,
          baseStop.lat + dLat,
          baseStop.lng - dLng,
          baseStop.lng + dLng
        )
        .filter(
          (s) =>
            !baseStop.district ||
            !s.district ||
            s.district.toLowerCase() === baseStop.district.toLowerCase()
        )
        .sort((a, b) => {
          const da =
            a.lat != null && a.lng != null
              ? Math.hypot(a.lat - baseStop.lat!, a.lng - baseStop.lng!)
              : Infinity;
          const dbDist =
            b.lat != null && b.lng != null
              ? Math.hypot(b.lat - baseStop.lat!, b.lng - baseStop.lng!)
              : Infinity;
          return da - dbDist;
        })
        .map((s) => s.stopId);
      return Array.from(new Set([...baseIds, ...nearby]));
    };

    const expandedOrigin = expandNearbyIfUnscheduled(originStop, originGroupIds);
    const expandedDest = expandNearbyIfUnscheduled(destStop, destGroupIds);
    if (
      expandedOrigin.length > originGroupIds.length ||
      expandedDest.length > destGroupIds.length
    ) {
      originGroupIds = expandedOrigin;
      destGroupIds = expandedDest;
      candidateTripIds = db.findConnectingTripIds(
        originGroupIds,
        destGroupIds,
        400
      );
    }
  }

  let foundForwardDirectionRoute = false;
  const matches: SearchServiceMatch[] = [];

  const originIdSet = new Set(originGroupIds);
  const destIdSet = new Set(destGroupIds);

  for (const tripId of candidateTripIds) {
    const trip = db.getTripById(tripId);
    if (!trip || !trip.isActive) continue;

    const route = db.getRouteById(trip.routeId);
    if (!route || !route.isActive) continue;

    const tripStops = db.getTripStops(trip.tripId);
    const matchingDestIndices: number[] = [];
    for (let i = 0; i < tripStops.length; i++) {
      if (destIdSet.has(tripStops[i].stopId)) matchingDestIndices.push(i);
    }
    if (matchingDestIndices.length === 0) continue;
    const lastDestIdx = matchingDestIndices[matchingDestIndices.length - 1];

    let originIdx = -1;
    const refOriginLat =
      liveLocation && userLat != null ? userLat : originStop.lat;
    const refOriginLng =
      liveLocation && userLng != null ? userLng : originStop.lng;
    if (refOriginLat != null && refOriginLng != null) {
      let bestDist = Infinity;
      for (let i = 0; i < lastDestIdx; i++) {
        if (!originIdSet.has(tripStops[i].stopId)) continue;
        const st = tripStops[i].stop;
        if (st.lat != null && st.lng != null) {
          const d = Math.hypot(st.lat - refOriginLat, st.lng - refOriginLng);
          if (d < bestDist) {
            bestDist = d;
            originIdx = i;
          }
        } else if (originIdx === -1) {
          originIdx = i;
        }
      }
    } else {
      originIdx = tripStops.findIndex(
        (ts, idx) => idx < lastDestIdx && originIdSet.has(ts.stopId)
      );
    }

    const destIdx = matchingDestIndices.find((idx) => idx > originIdx) ?? -1;

    // Must appear in forward journey order (FR-01 prevents reverse-direction matches)
    if (originIdx === -1 || destIdx === -1 || originIdx >= destIdx) {
      continue;
    }

    foundForwardDirectionRoute = true;

    const calendar = calendars.get(trip.calendarId);
    if (!calendar || !doesCalendarOperateOnDate(calendar, travelDate)) {
      continue;
    }

    const scheduleErrors = validateTripSchedule(tripStops, travelDate);
    if (scheduleErrors.length > 0) {
      // Suppress invalid schedule data (FR-09 / 1.9)
      continue;
    }

    const source = sources.get(trip.sourceId) ?? sources.get(route.sourceId);
    if (!source) continue;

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
          !ts.timingReliable ||
          (!ts.scheduledArrival && !ts.scheduledDeparture)
      );

    matches.push({
      trip,
      route,
      calendar,
      originStop: tripStops[originIdx],
      destinationStop: tripStops[destIdx],
      serviceDate: travelDate,
      reliability,
      stopCountBetween: destIdx - originIdx,
      hasIncompleteIntermediateTimings,
    });
  }

  if (matches.length === 0) {
    const transferMatches = foundForwardDirectionRoute
      ? []
      : findTwoLegTransfers(db, {
          originGroupIds,
          destGroupIds,
          travelDate,
          referenceNow,
          userLat,
          userLng,
          limit: 6,
        });

    if (transferMatches.length > 0) {
      return {
        status: "success",
        message: `Found ${transferMatches.length} connecting bus ${transferMatches.length === 1 ? "route" : "routes"} from ${originStop.name} to ${destStop.name} (1 transfer).`,
        originResolved: originStop,
        destinationResolved: destStop,
        originCandidates: [originStop],
        destinationCandidates: [destStop],
        travelDate,
        referenceTime: refIso,
        matches: [],
        transferMatches,
      };
    }

    if (!foundForwardDirectionRoute) {
      return {
        status: "no_matching_route",
        message: `No direct bus service found from ${originStop.name} to ${destStop.name} in this direction.`,
        originResolved: originStop,
        destinationResolved: destStop,
        originCandidates: [originStop],
        destinationCandidates: [destStop],
        travelDate,
        referenceTime: refIso,
        matches: [],
      };
    }

    return {
      status: "no_scheduled_trip",
      message: `Routes connect ${originStop.name} to ${destStop.name}, but no scheduled service operates on ${travelDate}.`,
      originResolved: originStop,
      destinationResolved: destStop,
      originCandidates: [originStop],
      destinationCandidates: [destStop],
      travelDate,
      referenceTime: refIso,
      matches: [],
    };
  }

  // Sort chronologically by dayOffset first, then origin stop departure/arrival time ascending
  matches.sort((a, b) => {
    const aDay = a.originStop.dayOffset ?? 0;
    const bDay = b.originStop.dayOffset ?? 0;
    if (aDay !== bDay) return aDay - bDay;
    const aTime =
      a.originStop.scheduledDeparture ?? a.originStop.scheduledArrival ?? "99:99";
    const bTime =
      b.originStop.scheduledDeparture ?? b.originStop.scheduledArrival ?? "99:99";
    return aTime.localeCompare(bTime);
  });

  const transferMatches =
    matches.length < 3
      ? findTwoLegTransfers(db, {
          originGroupIds,
          destGroupIds,
          travelDate,
          referenceNow,
          userLat,
          userLng,
          limit: 4,
        })
      : [];

  return {
    status: "success",
    message: `Found ${matches.length} scheduled ${matches.length === 1 ? "service" : "services"} from ${originStop.name} to ${destStop.name}.`,
    originResolved: originStop,
    destinationResolved: destStop,
    originCandidates: [originStop],
    destinationCandidates: [destStop],
    travelDate,
    referenceTime: refIso,
    matches,
    ...(transferMatches.length > 0 ? { transferMatches } : {}),
  };
}
