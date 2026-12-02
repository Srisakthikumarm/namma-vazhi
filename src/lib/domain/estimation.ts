import type { BusDatabase } from "../db";
import type {
  BoardingStopArrival,
  EstimatedProgress,
  InformationState,
  ReliabilityAssessment,
  TripDetailResponse,
  TripStopWithMeta,
} from "../types";
import { assessSourceReliability } from "./reliability";
import { validateTripSchedule } from "./schedule";
import {
  doesCalendarOperateOnDate,
  isValidDateStr,
  toLocalDateTime,
} from "./time";

function getStopAnchorTime(
  stop: TripStopWithMeta,
  prefer: "arrival" | "departure"
): string | null {
  if (!stop.timingReliable) return null;
  if (prefer === "arrival") {
    return stop.scheduledArrival ?? stop.scheduledDeparture;
  }
  return stop.scheduledDeparture ?? stop.scheduledArrival;
}

export function calculateEstimatedProgress(params: {
  stops: TripStopWithMeta[];
  serviceDate: string;
  referenceNow: Date;
  reliability: ReliabilityAssessment;
  scheduleValidationErrors: string[];
}): EstimatedProgress {
  const {
    stops,
    serviceDate,
    referenceNow,
    reliability,
    scheduleValidationErrors,
  } = params;

  if (scheduleValidationErrors.length > 0) {
    return {
      state: "Unavailable",
      phase: "unavailable",
      percentComplete: null,
      currentSegment: null,
      lastPassedStop: null,
      nextExpectedStop: null,
      explanation:
        "Journey progress is unavailable because schedule timings failed validation.",
      limitations: scheduleValidationErrors,
    };
  }

  if (reliability.state === "Unavailable") {
    return {
      state: "Unavailable",
      phase: "unavailable",
      percentComplete: null,
      currentSegment: null,
      lastPassedStop: null,
      nextExpectedStop: null,
      explanation:
        "Journey progress is unavailable because the source is unverified.",
      limitations: reliability.reasons,
    };
  }

  if (reliability.isOutdated) {
    return {
      state: "Outdated",
      phase: "unavailable",
      percentComplete: null,
      currentSegment: null,
      lastPassedStop: null,
      nextExpectedStop: null,
      explanation:
        "Schedule source has exceeded its freshness threshold; estimated progress is suppressed.",
      limitations: reliability.reasons,
    };
  }

  const firstStop = stops[0];
  const lastStop = stops[stops.length - 1];
  const startStr = getStopAnchorTime(firstStop, "departure");
  const endStr = getStopAnchorTime(lastStop, "arrival");

  if (!startStr || !endStr) {
    return {
      state: "Unavailable",
      phase: "unavailable",
      percentComplete: null,
      currentSegment: null,
      lastPassedStop: null,
      nextExpectedStop: null,
      explanation:
        "Origin or terminal timing is missing; journey progress cannot be estimated.",
      limitations: ["Missing origin or terminal scheduled time."],
    };
  }

  const tripStart = toLocalDateTime(serviceDate, startStr, firstStop.dayOffset);
  const tripEnd = toLocalDateTime(serviceDate, endStr, lastStop.dayOffset);
  const nowMs = referenceNow.getTime();
  const startMs = tripStart.getTime();
  const endMs = tripEnd.getTime();

  // Not yet departed
  if (nowMs < startMs) {
    return {
      state: "Scheduled",
      phase: "not_departed",
      percentComplete: 0,
      currentSegment: null,
      lastPassedStop: null,
      nextExpectedStop: firstStop,
      explanation: `Scheduled to depart ${firstStop.stop.name} at ${startStr}.`,
      limitations: [
        "Timetable departure time; actual dispatch is unconfirmed.",
      ],
    };
  }

  // Scheduled journey window already elapsed
  if (nowMs >= endMs) {
    return {
      state: "Scheduled",
      phase: "completed_scheduled",
      percentComplete: null,
      currentSegment: null,
      lastPassedStop: lastStop,
      nextExpectedStop: null,
      explanation: `Scheduled arrival at ${lastStop.stop.name} (${endStr}) has passed; arrival unconfirmed.`,
      limitations: [
        "Scheduled completion time has passed.",
      ],
    };
  }

  // Mid-journey: find the tightest bounding pair of stops with valid, reliable timings
  // Do NOT interpolate across stops with missing intermediate timings if the current time falls inside an un-timed sub-segment!
  for (let i = 0; i < stops.length - 1; i++) {
    const segFrom = stops[i];
    const segTo = stops[i + 1];

    const fromTimeStr = getStopAnchorTime(segFrom, "departure");
    const toTimeStr = getStopAnchorTime(segTo, "arrival");

    // Check if the passenger's current time falls inside a gap where an immediate adjacent stop lacks timing
    if (!fromTimeStr || !toTimeStr) {
      // Determine the time bounds of the surrounding reliable anchors to see if nowMs falls inside this unsupported gap
      let leftAnchorIdx = i;
      while (
        leftAnchorIdx >= 0 &&
        !getStopAnchorTime(stops[leftAnchorIdx], "departure")
      ) {
        leftAnchorIdx--;
      }
      let rightAnchorIdx = i + 1;
      while (
        rightAnchorIdx < stops.length &&
        !getStopAnchorTime(stops[rightAnchorIdx], "arrival")
      ) {
        rightAnchorIdx++;
      }

      if (leftAnchorIdx >= 0 && rightAnchorIdx < stops.length) {
        const leftStr = getStopAnchorTime(stops[leftAnchorIdx], "departure")!;
        const rightStr = getStopAnchorTime(stops[rightAnchorIdx], "arrival")!;
        const leftMs = toLocalDateTime(
          serviceDate,
          leftStr,
          stops[leftAnchorIdx].dayOffset
        ).getTime();
        const rightMs = toLocalDateTime(
          serviceDate,
          rightStr,
          stops[rightAnchorIdx].dayOffset
        ).getTime();

        if (nowMs >= leftMs && nowMs < rightMs) {
          return {
            state: "Scheduled",
            phase: "in_progress",
            percentComplete: null,
            currentSegment: null,
            lastPassedStop: stops[leftAnchorIdx],
            nextExpectedStop: stops[rightAnchorIdx],
            explanation: `Intermediate stop timing between ${stops[leftAnchorIdx].stop.name} and ${stops[rightAnchorIdx].stop.name} is incomplete; expected progress is not estimated for this segment.`,
            limitations: [
              "Missing intermediate timing is never fabricated.",
              "Showing verified scheduled anchor stops only.",
            ],
          };
        }
      }
      continue;
    }

    const fromMs = toLocalDateTime(
      serviceDate,
      fromTimeStr,
      segFrom.dayOffset
    ).getTime();
    const toMs = toLocalDateTime(
      serviceDate,
      toTimeStr,
      segTo.dayOffset
    ).getTime();

    // Check if bus is dwelling at segFrom (between arrival and departure at segFrom)
    const segFromArrStr = getStopAnchorTime(segFrom, "arrival");
    if (segFromArrStr) {
      const segFromArrMs = toLocalDateTime(
        serviceDate,
        segFromArrStr,
        segFrom.dayOffset
      ).getTime();
      if (nowMs >= segFromArrMs && nowMs < fromMs) {
        const overallPct = Math.round(((nowMs - startMs) / (endMs - startMs)) * 100);
        return {
          state: "Estimated",
          phase: "in_progress",
          percentComplete: Math.max(0, Math.min(100, overallPct)),
          currentSegment: {
            fromStop: segFrom,
            toStop: segTo,
            segmentPercent: 0,
          },
          lastPassedStop: segFrom,
          nextExpectedStop: segTo,
          explanation: `Estimated at ${segFrom.stop.name} (scheduled stop until ${fromTimeStr}).`,
          limitations: [
            "Schedule-based estimate.",
          ],
        };
      }
    }

    if (nowMs >= fromMs && nowMs < toMs) {
      const segSpan = Math.max(1, toMs - fromMs);
      const segPct = Math.round(((nowMs - fromMs) / segSpan) * 100);
      const overallPct = Math.round(((nowMs - startMs) / (endMs - startMs)) * 100);

      return {
        state: "Estimated",
        phase: "in_progress",
        percentComplete: Math.max(0, Math.min(100, overallPct)),
        currentSegment: {
          fromStop: segFrom,
          toStop: segTo,
          segmentPercent: Math.max(0, Math.min(100, segPct)),
        },
        lastPassedStop: segFrom,
        nextExpectedStop: segTo,
        explanation: `Estimated between ${segFrom.stop.name} and ${segTo.stop.name} (${segPct}%).`,
        limitations: [
          "Estimated from verified timetable.",
        ],
      };
    }
  }

  return {
    state: "Scheduled",
    phase: "in_progress",
    percentComplete: null,
    currentSegment: null,
    lastPassedStop: null,
    nextExpectedStop: null,
    explanation:
      "Insufficient verified segment timings for current time window; showing timetable only.",
    limitations: ["Schedule-only fallback applied."],
  };
}

export function calculateBoardingStopArrival(params: {
  stops: TripStopWithMeta[];
  boardingStopId: string;
  destinationStopId?: string;
  serviceDate: string;
  referenceNow: Date;
  reliability: ReliabilityAssessment;
  progress: EstimatedProgress;
  scheduleValidationErrors: string[];
}): BoardingStopArrival | null {
  const {
    stops,
    boardingStopId,
    destinationStopId,
    serviceDate,
    referenceNow,
    reliability,
    progress,
    scheduleValidationErrors,
  } = params;

  const boardingIdx = stops.findIndex((s) => s.stopId === boardingStopId);
  if (boardingIdx === -1) {
    return null;
  }

  const boardingStop = stops[boardingIdx];
  if (destinationStopId) {
    const destIdx = stops.findIndex((s) => s.stopId === destinationStopId);
    if (destIdx === -1 || boardingIdx >= destIdx) {
      return {
        stop: boardingStop,
        state: "Unavailable",
        scheduledTime: boardingStop.scheduledArrival ?? boardingStop.scheduledDeparture,
        scheduledDateTimeIso: null,
        estimatedMinutesRemaining: null,
        isPastScheduled: false,
        explanation:
          "Selected boarding stop must occur before your destination on this trip.",
        canBoard: false,
        validationError:
          "Invalid boarding stop: must precede the selected destination stop.",
      };
    }
  }

  if (boardingIdx === stops.length - 1) {
    return {
      stop: boardingStop,
      state: "Unavailable",
      scheduledTime: boardingStop.scheduledArrival,
      scheduledDateTimeIso: null,
      estimatedMinutesRemaining: null,
      isPastScheduled: false,
      explanation:
        "Terminal stop cannot be selected as a boarding stop for onward travel.",
      canBoard: false,
      validationError: "Cannot board at the final terminal stop.",
    };
  }

  const targetTimeStr =
    getStopAnchorTime(boardingStop, "arrival") ??
    getStopAnchorTime(boardingStop, "departure");

  if (!targetTimeStr || !boardingStop.timingReliable) {
    return {
      stop: boardingStop,
      state: "Unavailable",
      scheduledTime: null,
      scheduledDateTimeIso: null,
      estimatedMinutesRemaining: null,
      isPastScheduled: false,
      explanation: `Scheduled timing is unavailable for ${boardingStop.stop.name}.`,
      canBoard: true,
      validationError: null,
    };
  }

  const targetDate = toLocalDateTime(
    serviceDate,
    targetTimeStr,
    boardingStop.dayOffset
  );
  const diffMinutes = Math.round(
    (targetDate.getTime() - referenceNow.getTime()) / 60000
  );
  const isPast = targetDate.getTime() < referenceNow.getTime();

  if (scheduleValidationErrors.length > 0 || reliability.state === "Unavailable") {
    return {
      stop: boardingStop,
      state: "Unavailable",
      scheduledTime: targetTimeStr,
      scheduledDateTimeIso: targetDate.toISOString(),
      estimatedMinutesRemaining: null,
      isPastScheduled: isPast,
      explanation:
        "Arrival estimate is unavailable because schedule or source validation failed.",
      canBoard: true,
      validationError: null,
    };
  }

  if (reliability.isOutdated) {
    return {
      stop: boardingStop,
      state: "Outdated",
      scheduledTime: targetTimeStr,
      scheduledDateTimeIso: targetDate.toISOString(),
      estimatedMinutesRemaining: null,
      isPastScheduled: isPast,
      explanation: `Timetable lists ${targetTimeStr}, but source data is outdated (>${reliability.thresholdHours}h old). Verify locally before relying on this timing.`,
      canBoard: true,
      validationError: null,
    };
  }

  // FR-07: A scheduled arrival time in the past must NOT be presented as a future ETA,
  // and the system must NOT claim that a bus has arrived without confirmation.
  if (isPast) {
    return {
      stop: boardingStop,
      state: "Unavailable",
      scheduledTime: targetTimeStr,
      scheduledDateTimeIso: targetDate.toISOString(),
      estimatedMinutesRemaining: null,
      isPastScheduled: true,
      explanation: `Scheduled time (${targetTimeStr}) passed ${Math.abs(diffMinutes)} min ago (unconfirmed).`,
      canBoard: true,
      validationError: null,
    };
  }

  // If trip is actively underway with an Estimated progress state, we can present an Estimated arrival
  // Otherwise (not departed or missing segment timings), present reliable Scheduled timing
  const state: InformationState =
    progress.state === "Estimated" ? "Estimated" : "Scheduled";

  const explanation =
    state === "Estimated"
      ? `Expected at ${boardingStop.stop.name} around ${targetTimeStr} (~${diffMinutes} min from reference time) based on scheduled journey progress.`
      : `Scheduled at ${boardingStop.stop.name} for ${targetTimeStr} (in ${diffMinutes} min). Timetable information only; live operation is not confirmed.`;

  return {
    stop: boardingStop,
    state,
    scheduledTime: targetTimeStr,
    scheduledDateTimeIso: targetDate.toISOString(),
    estimatedMinutesRemaining: diffMinutes,
    isPastScheduled: false,
    explanation,
    canBoard: true,
    validationError: null,
  };
}

export function getTripDetail(
  db: BusDatabase,
  params: {
    tripId: string;
    serviceDate: string;
    referenceNow: Date;
    boardingStopId?: string;
    destinationStopId?: string;
  }
): TripDetailResponse | null {
  const { tripId, serviceDate, referenceNow, boardingStopId, destinationStopId } =
    params;

  if (!isValidDateStr(serviceDate)) {
    return null;
  }

  const trip = db.getTripById(tripId);
  if (!trip || !trip.isActive) return null;

  const route = db.getRouteById(trip.routeId);
  if (!route || !route.isActive) return null;

  const calendar = db.getCalendarById(trip.calendarId);
  if (!calendar) return null;

  const source = db.getSourceById(trip.sourceId) ?? db.getSourceById(route.sourceId);
  if (!source) return null;

  const stops = db.getTripStops(trip.tripId);
  const scheduleValidationErrors = validateTripSchedule(stops, serviceDate);

  if (!doesCalendarOperateOnDate(calendar, serviceDate)) {
    scheduleValidationErrors.push(
      `Trip ${trip.tripId} does not operate on service date ${serviceDate} (${calendar.label}).`
    );
  }

  const reliability = assessSourceReliability(
    source,
    trip.updatedAt,
    referenceNow,
    trip.conflictingSourceNote
  );

  const progress = calculateEstimatedProgress({
    stops,
    serviceDate,
    referenceNow,
    reliability,
    scheduleValidationErrors,
  });

  const effectiveBoardingId = boardingStopId ?? stops[0]?.stopId;
  const boardingArrival = effectiveBoardingId
    ? calculateBoardingStopArrival({
        stops,
        boardingStopId: effectiveBoardingId,
        destinationStopId,
        serviceDate,
        referenceNow,
        reliability,
        progress,
        scheduleValidationErrors,
      })
    : null;

  return {
    trip,
    route,
    calendar,
    serviceDate,
    referenceTime: referenceNow.toISOString(),
    stops,
    reliability,
    progress,
    boardingArrival,
    scheduleValidationErrors,
  };
}
