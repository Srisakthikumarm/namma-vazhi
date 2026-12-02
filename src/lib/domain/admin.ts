import crypto from "node:crypto";
import type { BusDatabase } from "../db";
import type {
  BusRoute,
  BusTrip,
  StopLocation,
  TripStop,
  TripStopWithMeta,
} from "../types";
import { validateTripSchedule } from "./schedule";

export interface AdminResult<T> {
  ok: boolean;
  data?: T;
  errors: string[];
}

function makeAuditId(): string {
  return `AUD-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`;
}

export function createStopAdmin(
  db: BusDatabase,
  input: {
    stopId: string;
    name: string;
    town: string;
    district: string;
    aliases: string[];
    landmark?: string;
    lat?: number | null;
    lng?: number | null;
    editor: string;
    sourceId: string;
  }
): AdminResult<StopLocation> {
  const errors: string[] = [];
  const stopId = input.stopId.trim().toUpperCase();
  if (!stopId) errors.push("Stop ID is required.");
  if (!input.name.trim()) errors.push("Stop name is required.");
  if (!input.town.trim()) errors.push("Town is required.");
  if (!input.district.trim()) errors.push("District is required.");
  if (!input.editor.trim()) errors.push("Editor name is required.");

  if (db.getStopById(stopId)) {
    errors.push(`Stop ID "${stopId}" already exists.`);
  }
  if (!db.getSourceById(input.sourceId)) {
    errors.push(`Unknown source ID "${input.sourceId}".`);
  }
  if (errors.length > 0) return { ok: false, errors };

  const stop: StopLocation = {
    stopId,
    name: input.name.trim(),
    town: input.town.trim(),
    district: input.district.trim(),
    aliases: input.aliases.map((a) => a.trim()).filter(Boolean),
    landmark: input.landmark?.trim() || undefined,
    lat: typeof input.lat === "number" ? input.lat : null,
    lng: typeof input.lng === "number" ? input.lng : null,
    isActive: true,
  };

  db.db.exec("BEGIN");
  try {
    db.db
      .prepare(
        `INSERT INTO stops (stop_id, name, town, district, aliases_json, landmark, lat, lng, is_active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
      )
      .run(
        stop.stopId,
        stop.name,
        stop.town,
        stop.district,
        JSON.stringify(stop.aliases),
        stop.landmark ?? null,
        stop.lat ?? null,
        stop.lng ?? null
      );

    db.insertAudit({
      auditId: makeAuditId(),
      entityType: "stop",
      entityId: stop.stopId,
      action: "create",
      editor: input.editor.trim(),
      sourceId: input.sourceId,
      summary: `Created stop ${stop.name} (${stop.stopId}).`,
      beforeJson: null,
      afterJson: JSON.stringify(stop),
      createdAt: new Date().toISOString(),
    });
    db.db.exec("COMMIT");
  } catch (err) {
    db.db.exec("ROLLBACK");
    return { ok: false, errors: [(err as Error).message] };
  }

  return { ok: true, data: stop, errors: [] };
}

export function createRouteAdmin(
  db: BusDatabase,
  input: {
    routeId: string;
    routeCode: string;
    name: string;
    operator: string;
    serviceType: BusRoute["serviceType"];
    directionLabel: string;
    sourceId: string;
    editor: string;
  }
): AdminResult<BusRoute> {
  const errors: string[] = [];
  const routeId = input.routeId.trim().toUpperCase();
  if (!routeId) errors.push("Route ID is required.");
  if (!input.routeCode.trim()) errors.push("Route code is required.");
  if (!input.name.trim()) errors.push("Route name is required.");
  if (!input.operator.trim()) errors.push("Operator is required.");
  if (!input.directionLabel.trim()) errors.push("Direction label is required.");
  if (!input.editor.trim()) errors.push("Editor name is required.");

  if (db.getRouteById(routeId)) {
    errors.push(`Route ID "${routeId}" already exists.`);
  }
  if (!db.getSourceById(input.sourceId)) {
    errors.push(`Unknown source ID "${input.sourceId}".`);
  }
  if (errors.length > 0) return { ok: false, errors };

  const nowIso = new Date().toISOString();
  const route: BusRoute = {
    routeId,
    routeCode: input.routeCode.trim(),
    name: input.name.trim(),
    operator: input.operator.trim(),
    serviceType: input.serviceType,
    directionLabel: input.directionLabel.trim(),
    isActive: true,
    sourceId: input.sourceId,
    updatedAt: nowIso,
    version: 1,
  };

  db.db.exec("BEGIN");
  try {
    db.db
      .prepare(
        `INSERT INTO routes (route_id, route_code, name, operator, service_type, direction_label, is_active, source_id, updated_at, version)
         VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?, 1)`
      )
      .run(
        route.routeId,
        route.routeCode,
        route.name,
        route.operator,
        route.serviceType,
        route.directionLabel,
        route.sourceId,
        route.updatedAt
      );

    db.insertAudit({
      auditId: makeAuditId(),
      entityType: "route",
      entityId: route.routeId,
      action: "create",
      editor: input.editor.trim(),
      sourceId: route.sourceId,
      summary: `Created route ${route.routeCode} (${route.name}).`,
      beforeJson: null,
      afterJson: JSON.stringify(route),
      createdAt: nowIso,
    });
    db.db.exec("COMMIT");
  } catch (err) {
    db.db.exec("ROLLBACK");
    return { ok: false, errors: [(err as Error).message] };
  }

  return { ok: true, data: route, errors: [] };
}

export function setRouteActiveAdmin(
  db: BusDatabase,
  input: {
    routeId: string;
    isActive: boolean;
    editor: string;
    sourceId: string;
    reason?: string;
  }
): AdminResult<BusRoute> {
  const existing = db.getRouteById(input.routeId);
  if (!existing) {
    return { ok: false, errors: [`Route "${input.routeId}" not found.`] };
  }
  if (!input.editor.trim()) {
    return { ok: false, errors: ["Editor name is required."] };
  }
  if (!db.getSourceById(input.sourceId)) {
    return { ok: false, errors: [`Unknown source ID "${input.sourceId}".`] };
  }

  const nowIso = new Date().toISOString();
  const updated: BusRoute = {
    ...existing,
    isActive: input.isActive,
    sourceId: input.sourceId,
    updatedAt: nowIso,
    version: existing.version + 1,
  };

  db.db.exec("BEGIN");
  try {
    db.db
      .prepare(
        `UPDATE routes SET is_active = ?, source_id = ?, updated_at = ?, version = ? WHERE route_id = ?`
      )
      .run(
        updated.isActive ? 1 : 0,
        updated.sourceId,
        updated.updatedAt,
        updated.version,
        updated.routeId
      );

    db.insertAudit({
      auditId: makeAuditId(),
      entityType: "route",
      entityId: updated.routeId,
      action: input.isActive ? "activate" : "deactivate",
      editor: input.editor.trim(),
      sourceId: input.sourceId,
      summary:
        input.reason?.trim() ||
        `${input.isActive ? "Activated" : "Deactivated"} route ${updated.routeCode} (${updated.routeId}).`,
      beforeJson: JSON.stringify(existing),
      afterJson: JSON.stringify(updated),
      createdAt: nowIso,
    });
    db.db.exec("COMMIT");
  } catch (err) {
    db.db.exec("ROLLBACK");
    return { ok: false, errors: [(err as Error).message] };
  }

  return { ok: true, data: updated, errors: [] };
}

export interface UpsertTripInput {
  tripId: string;
  routeId: string;
  calendarId: string;
  headsign: string;
  sourceId: string;
  editor: string;
  isActive?: boolean;
  conflictingSourceNote?: string | null;
  stops: Array<{
    stopId: string;
    stopSequence: number;
    scheduledArrival: string | null;
    scheduledDeparture: string | null;
    dayOffset: number;
    timingReliable: boolean;
  }>;
}

export function upsertTripWithScheduleAdmin(
  db: BusDatabase,
  input: UpsertTripInput,
  mode: "create" | "update"
): AdminResult<{ trip: BusTrip; stops: TripStop[] }> {
  const errors: string[] = [];
  const tripId = input.tripId.trim().toUpperCase();
  if (!tripId) errors.push("Trip ID is required.");
  if (!input.headsign.trim()) errors.push("Headsign is required.");
  if (!input.editor.trim()) errors.push("Editor name is required.");

  const existingTrip = db.getTripById(tripId);
  if (mode === "create" && existingTrip) {
    errors.push(`Trip ID "${tripId}" already exists.`);
  }
  if (mode === "update" && !existingTrip) {
    errors.push(`Trip ID "${tripId}" not found.`);
  }

  const route = db.getRouteById(input.routeId);
  if (!route) {
    errors.push(`Trip must reference a valid route ("${input.routeId}" not found).`);
  }
  if (!db.getCalendarById(input.calendarId)) {
    errors.push(`Invalid calendar ID "${input.calendarId}".`);
  }
  if (!db.getSourceById(input.sourceId)) {
    errors.push(`Invalid source ID "${input.sourceId}".`);
  }

  const seenStopIds = new Set<string>();
  const seenSeq = new Set<number>();
  const resolvedStops: TripStopWithMeta[] = [];

  for (const s of input.stops) {
    const stopMeta = db.getStopById(s.stopId);
    if (!stopMeta) {
      errors.push(`Unknown stop ID "${s.stopId}".`);
      continue;
    }
    if (seenStopIds.has(s.stopId)) {
      errors.push(`Duplicate stop "${s.stopId}" in trip sequence.`);
    }
    if (seenSeq.has(s.stopSequence)) {
      errors.push(`Duplicate stop sequence number ${s.stopSequence}.`);
    }
    seenStopIds.add(s.stopId);
    seenSeq.add(s.stopSequence);
    resolvedStops.push({
      tripId,
      stopId: s.stopId,
      stopSequence: s.stopSequence,
      scheduledArrival: s.scheduledArrival ? s.scheduledArrival.trim() : null,
      scheduledDeparture: s.scheduledDeparture ? s.scheduledDeparture.trim() : null,
      dayOffset: s.dayOffset,
      timingReliable: s.timingReliable,
      stop: stopMeta,
    });
  }

  resolvedStops.sort((a, b) => a.stopSequence - b.stopSequence);

  // Validate schedule timings using canonical schedule validator
  if (resolvedStops.length >= 2) {
    const scheduleErrors = validateTripSchedule(resolvedStops, "2026-11-30");
    errors.push(...scheduleErrors);
  } else {
    errors.push("Trip must have at least 2 valid stops.");
  }

  if (errors.length > 0) {
    return { ok: false, errors };
  }

  const first = resolvedStops[0];
  const last = resolvedStops[resolvedStops.length - 1];
  const departureTime = (first.scheduledDeparture ?? first.scheduledArrival)!;
  const arrivalTime = (last.scheduledArrival ?? last.scheduledDeparture)!;
  const crossesMidnight = resolvedStops.some((s) => s.dayOffset > 0);
  const nowIso = new Date().toISOString();

  const trip: BusTrip = {
    tripId,
    routeId: input.routeId,
    calendarId: input.calendarId,
    headsign: input.headsign.trim(),
    departureTime,
    arrivalTime,
    crossesMidnight,
    sourceId: input.sourceId,
    updatedAt: nowIso,
    isActive: input.isActive ?? existingTrip?.isActive ?? true,
    conflictingSourceNote: input.conflictingSourceNote ?? null,
  };

  const beforeStops = existingTrip ? db.getTripStops(tripId) : [];

  db.db.exec("BEGIN");
  try {
    if (mode === "create") {
      db.db
        .prepare(
          `INSERT INTO trips (trip_id, route_id, calendar_id, headsign, departure_time, arrival_time, crosses_midnight, source_id, updated_at, is_active, conflicting_source_note)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          trip.tripId,
          trip.routeId,
          trip.calendarId,
          trip.headsign,
          trip.departureTime,
          trip.arrivalTime,
          trip.crossesMidnight ? 1 : 0,
          trip.sourceId,
          trip.updatedAt,
          trip.isActive ? 1 : 0,
          trip.conflictingSourceNote ?? null
        );
    } else {
      db.db
        .prepare(
          `UPDATE trips
           SET route_id = ?, calendar_id = ?, headsign = ?, departure_time = ?, arrival_time = ?,
               crosses_midnight = ?, source_id = ?, updated_at = ?, is_active = ?, conflicting_source_note = ?
           WHERE trip_id = ?`
        )
        .run(
          trip.routeId,
          trip.calendarId,
          trip.headsign,
          trip.departureTime,
          trip.arrivalTime,
          trip.crossesMidnight ? 1 : 0,
          trip.sourceId,
          trip.updatedAt,
          trip.isActive ? 1 : 0,
          trip.conflictingSourceNote ?? null,
          trip.tripId
        );
      db.db.prepare("DELETE FROM trip_stops WHERE trip_id = ?").run(trip.tripId);
    }

    const insertStopStmt = db.db.prepare(
      `INSERT INTO trip_stops (trip_id, stop_id, stop_sequence, scheduled_arrival, scheduled_departure, day_offset, timing_reliable)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );
    for (const s of resolvedStops) {
      insertStopStmt.run(
        trip.tripId,
        s.stopId,
        s.stopSequence,
        s.scheduledArrival,
        s.scheduledDeparture,
        s.dayOffset,
        s.timingReliable ? 1 : 0
      );
    }

    db.insertAudit({
      auditId: makeAuditId(),
      entityType: "trip",
      entityId: trip.tripId,
      action: mode,
      editor: input.editor.trim(),
      sourceId: input.sourceId,
      summary: `${mode === "create" ? "Created" : "Updated"} trip ${trip.tripId} on route ${trip.routeId} (${departureTime} -> ${arrivalTime}).`,
      beforeJson: existingTrip
        ? JSON.stringify({ trip: existingTrip, stops: beforeStops })
        : null,
      afterJson: JSON.stringify({ trip, stops: resolvedStops }),
      createdAt: nowIso,
    });

    db.db.exec("COMMIT");
  } catch (err) {
    db.db.exec("ROLLBACK");
    return { ok: false, errors: [(err as Error).message] };
  }

  return {
    ok: true,
    data: {
      trip,
      stops: resolvedStops.map(({ stop: _stop, ...rest }) => rest),
    },
    errors: [],
  };
}
