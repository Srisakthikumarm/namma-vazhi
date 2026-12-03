import { geocodeStopLocation } from "../geocoding";
import type { BusDatabase } from "../db";
import type { BusRoute, BusTrip, StopLocation, TripStopWithMeta } from "../types";
import { createRouteAdmin, createStopAdmin, upsertTripWithScheduleAdmin } from "./admin";
import { haversineDistanceKm } from "./nearby";

export interface QuickBusInput {
  routeCode: string;
  district: string;
  operator: string;
  serviceType: BusRoute["serviceType"];
  originName: string;
  intermediateStopsText?: string;
  destinationName: string;
  departureTimesText: string;
  minutesPerHop?: number;
  editor: string;
  stopCoordinates?: Record<string, { lat: number; lng: number }>;
}

function addMins(hhmm: string, mins: number): { hhmm: string; dayOffset: number } {
  const [hh, mm] = hhmm.split(":").map(Number);
  const tot = hh * 60 + mm + mins;
  const dayOffset = Math.floor(tot / 1440);
  const rem = ((tot % 1440) + 1440) % 1440;
  return {
    hhmm: `${String(Math.floor(rem / 60)).padStart(2, "0")}:${String(rem % 60).padStart(2, "0")}`,
    dayOffset,
  };
}

function slugify(val: string): string {
  return val
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 32);
}

export function extractQuickBusStopNames(input: {
  originName: string;
  intermediateStopsText?: string;
  destinationName: string;
}): string[] {
  const originName = input.originName.trim();
  const destinationName = input.destinationName.trim();
  const midNames = (input.intermediateStopsText ?? "")
    .split(/[,–—>|;\n]+|\s+-\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 2);

  const stopNames: string[] = [];
  for (const name of [originName, ...midNames, destinationName]) {
    if (name && !stopNames.some((n) => n.toLowerCase() === name.toLowerCase())) {
      stopNames.push(name);
    }
  }
  return stopNames;
}

export async function quickCreateBusServiceWithGeocoding(
  db: BusDatabase,
  input: QuickBusInput
) {
  const stopNames = extractQuickBusStopNames(input);
  const coordMap: Record<string, { lat: number; lng: number }> = {
    ...(input.stopCoordinates ?? {}),
  };

  await Promise.all(
    stopNames.map(async (sname) => {
      const existing = db
        .searchStops(sname, 8, input.district)
        .find((h) => h.name.toLowerCase() === sname.toLowerCase() && h.lat != null && h.lng != null);
      if (existing || coordMap[sname.toLowerCase()]) return;
      const geo = await geocodeStopLocation(sname, input.district);
      if (geo) {
        coordMap[sname.toLowerCase()] = geo;
      }
    })
  );

  return quickCreateBusServiceAdmin(db, {
    ...input,
    stopCoordinates: coordMap,
  });
}

export async function quickUpdateBusServiceWithGeocoding(
  db: BusDatabase,
  input: QuickBusInput & { routeId: string }
) {
  const stopNames = extractQuickBusStopNames(input);
  const coordMap: Record<string, { lat: number; lng: number }> = {
    ...(input.stopCoordinates ?? {}),
  };

  await Promise.all(
    stopNames.map(async (sname) => {
      const existing = db
        .searchStops(sname, 8, input.district)
        .find((h) => h.name.toLowerCase() === sname.toLowerCase() && h.lat != null && h.lng != null);
      if (existing || coordMap[sname.toLowerCase()]) return;
      const geo = await geocodeStopLocation(sname, input.district);
      if (geo) {
        coordMap[sname.toLowerCase()] = geo;
      }
    })
  );

  return quickUpdateBusServiceAdmin(db, {
    ...input,
    stopCoordinates: coordMap,
  });
}

function validateAndParseQuickBusInput(input: QuickBusInput) {
  const errors: string[] = [];
  const routeCode = input.routeCode.trim().toUpperCase();
  const district = input.district.trim();
  const originName = input.originName.trim();
  const destinationName = input.destinationName.trim();
  const operator = input.operator.trim() || `TNSTC (${district})`;

  if (!routeCode) errors.push("Bus number / route code is required.");
  if (!district) errors.push("District is required.");
  if (!originName) errors.push("Origin stop / bus stand is required.");
  if (!destinationName) errors.push("Destination stop / bus stand is required.");
  if (originName.toLowerCase() === destinationName.toLowerCase()) {
    errors.push("Origin and destination must be different.");
  }

  const rawDeps = input.departureTimesText
    .split(/[,\s;]+/)
    .map((s) => s.trim())
    .filter((s) => /^\d{1,2}:\d{2}$/.test(s))
    .map((s) => {
      const [h, m] = s.split(":").map(Number);
      return h >= 0 && h <= 23 && m >= 0 && m <= 59
        ? `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`
        : null;
    })
    .filter((x): x is string => Boolean(x));

  const departures = Array.from(new Set(rawDeps)).sort();
  if (departures.length === 0) {
    errors.push("Provide at least one valid departure time in HH:MM format (e.g., 06:30, 09:00).");
  }

  return { errors, routeCode, district, originName, destinationName, operator, departures };
}

function resolveQuickBusStopsAndHops(
  db: BusDatabase,
  input: QuickBusInput,
  sourceId: string
):
  | { ok: false; errors: string[] }
  | { ok: true; stopsCreated: StopLocation[]; resolvedStops: StopLocation[]; cumulativeMins: number[] } {
  const stopNames = extractQuickBusStopNames(input);
  const district = input.district.trim();
  const districtStops = db.searchStops("", 5, district);
  const anchorLat = districtStops[0]?.lat ?? 11.1271;
  const anchorLng = districtStops[0]?.lng ?? 78.6569;

  const stopsCreated: StopLocation[] = [];
  const resolvedStops: StopLocation[] = [];

  for (let i = 0; i < stopNames.length; i++) {
    const sname = stopNames[i];
    const hits = db.searchStops(sname, 10, district);
    const exact = hits.find((h) => h.name.toLowerCase() === sname.toLowerCase());
    if (exact) {
      resolvedStops.push(exact);
      continue;
    }

    const geo = input.stopCoordinates?.[sname.toLowerCase()];
    const uniq = `${Date.now().toString(36).slice(-4)}${i}`;
    const newStopId = `ADM-STP-${slugify(district)}-${slugify(sname)}-${uniq}`.toUpperCase();
    const res = createStopAdmin(db, {
      stopId: newStopId,
      name: sname,
      town: sname,
      district,
      aliases: [sname, district],
      landmark: /bus\s*stand/i.test(sname) ? "Bus Stand" : `${district} Bus Stop`,
      lat: geo ? geo.lat : Number((anchorLat + i * 0.008).toFixed(6)),
      lng: geo ? geo.lng : Number((anchorLng + i * 0.008).toFixed(6)),
      editor: input.editor,
      sourceId,
    });
    if (!res.ok || !res.data) {
      return { ok: false, errors: res.errors };
    }
    stopsCreated.push(res.data);
    resolvedStops.push(res.data);
  }

  const defaultMinsPerHop = Math.max(4, Math.min(60, input.minutesPerHop ?? 12));
  const cumulativeMins: number[] = [0];
  for (let i = 1; i < resolvedStops.length; i++) {
    const prev = resolvedStops[i - 1];
    const curr = resolvedStops[i];
    let legMins = defaultMinsPerHop;
    if (prev.lat != null && prev.lng != null && curr.lat != null && curr.lng != null) {
      const km = haversineDistanceKm(prev.lat, prev.lng, curr.lat, curr.lng);
      if (km >= 0.3 && km <= 120) {
        legMins = Math.max(4, Math.round((km / 30) * 60));
      }
    }
    cumulativeMins.push(cumulativeMins[i - 1] + legMins);
  }

  return { ok: true, stopsCreated, resolvedStops, cumulativeMins };
}

export function quickCreateBusServiceAdmin(
  db: BusDatabase,
  input: QuickBusInput
):
  | {
      ok: true;
      stopsCreated: StopLocation[];
      route: BusRoute;
      trips: BusTrip[];
      firstTripStops: TripStopWithMeta[];
    }
  | { ok: false; errors: string[] } {
  const parsed = validateAndParseQuickBusInput(input);
  if (parsed.errors.length > 0) {
    return { ok: false, errors: parsed.errors };
  }
  const { routeCode, originName, destinationName, operator, departures } = parsed;

  const sources = db.getSources();
  const sourceId =
    sources.find((s) => s.sourceId === "SRC-RTC-OFFICIAL")?.sourceId ??
    sources[0]?.sourceId ??
    "SRC-TN-TOWN-RURAL";
  const cals = db.getCalendars();
  const calId =
    cals.find((c) => c.daysOfWeek.length === 7)?.calendarId ??
    cals[0]?.calendarId ??
    "CAL-DAILY";

  const stopPrep = resolveQuickBusStopsAndHops(db, input, sourceId);
  if (!stopPrep.ok) {
    return { ok: false, errors: stopPrep.errors };
  }
  const { stopsCreated, resolvedStops, cumulativeMins } = stopPrep;

  const routeId = `ADM-RTE-${slugify(routeCode)}-${Date.now().toString(36).slice(-5)}`.toUpperCase();
  const routeName = `${originName} - ${destinationName}`;
  const routeRes = createRouteAdmin(db, {
    routeId,
    routeCode,
    name: routeName,
    operator,
    serviceType: input.serviceType || "Ordinary",
    directionLabel: routeName,
    sourceId,
    editor: input.editor,
  });
  if (!routeRes.ok || !routeRes.data) {
    return { ok: false, errors: routeRes.errors };
  }
  const createdRouteId = routeRes.data.routeId;

  const createdTrips: BusTrip[] = [];
  let firstTripStops: TripStopWithMeta[] = [];

  for (let tIdx = 0; tIdx < departures.length; tIdx++) {
    const dep = departures[tIdx];
    const tripId = `ADM-TRP-${slugify(routeCode)}-${dep.replace(":", "")}-${Date.now().toString(36).slice(-4)}-${tIdx}`.toUpperCase();
    const stopsPayload = resolvedStops.map((st, idx) => {
      const t = addMins(dep, cumulativeMins[idx]);
      return {
        stopId: st.stopId,
        stopSequence: idx + 1,
        scheduledArrival: t.hhmm,
        scheduledDeparture: t.hhmm,
        dayOffset: t.dayOffset,
        timingReliable: true,
      };
    });

    const tripRes = upsertTripWithScheduleAdmin(
      db,
      {
        tripId,
        routeId: createdRouteId,
        calendarId: calId,
        headsign: destinationName,
        sourceId,
        editor: input.editor,
        isActive: true,
        stops: stopsPayload,
      },
      "create"
    );
    if (!tripRes.ok || !tripRes.data) {
      return { ok: false, errors: tripRes.errors };
    }
    createdTrips.push(tripRes.data.trip);
    if (firstTripStops.length === 0) {
      firstTripStops = db.getTripStops(tripRes.data.trip.tripId);
    }
  }

  return {
    ok: true,
    stopsCreated,
    route: routeRes.data,
    trips: createdTrips,
    firstTripStops,
  };
}

export function quickUpdateBusServiceAdmin(
  db: BusDatabase,
  input: QuickBusInput & { routeId: string }
):
  | {
      ok: true;
      stopsCreated: StopLocation[];
      route: BusRoute;
      trips: BusTrip[];
      firstTripStops: TripStopWithMeta[];
    }
  | { ok: false; errors: string[] } {
  const existingRoute = db.getRouteById(input.routeId.trim());
  if (!existingRoute) {
    return { ok: false, errors: [`Route "${input.routeId}" not found.`] };
  }

  const parsed = validateAndParseQuickBusInput(input);
  if (parsed.errors.length > 0) {
    return { ok: false, errors: parsed.errors };
  }
  const { routeCode, originName, destinationName, operator, departures } = parsed;

  const sources = db.getSources();
  const sourceId = db.getSourceById(existingRoute.sourceId)?.sourceId ?? sources[0]?.sourceId ?? "SRC-RTC-OFFICIAL";
  const cals = db.getCalendars();
  const calId =
    cals.find((c) => c.daysOfWeek.length === 7)?.calendarId ??
    cals[0]?.calendarId ??
    "CAL-DAILY";

  const stopPrep = resolveQuickBusStopsAndHops(db, input, sourceId);
  if (!stopPrep.ok) {
    return { ok: false, errors: stopPrep.errors };
  }
  const { stopsCreated, resolvedStops, cumulativeMins } = stopPrep;

  const nowIso = new Date().toISOString();
  const routeName = `${originName} - ${destinationName}`;
  const updatedRoute: BusRoute = {
    ...existingRoute,
    routeCode,
    name: routeName,
    operator,
    serviceType: input.serviceType || existingRoute.serviceType,
    directionLabel: routeName,
    updatedAt: nowIso,
    version: existingRoute.version + 1,
  };

  db.db.exec("BEGIN");
  try {
    db.db
      .prepare(
        `UPDATE routes
         SET route_code = ?, name = ?, operator = ?, service_type = ?, direction_label = ?, updated_at = ?, version = ?
         WHERE route_id = ?`
      )
      .run(
        updatedRoute.routeCode,
        updatedRoute.name,
        updatedRoute.operator,
        updatedRoute.serviceType,
        updatedRoute.directionLabel,
        updatedRoute.updatedAt,
        updatedRoute.version,
        updatedRoute.routeId
      );

    db.db
      .prepare("DELETE FROM trip_stops WHERE trip_id IN (SELECT trip_id FROM trips WHERE route_id = ?)")
      .run(updatedRoute.routeId);
    db.db.prepare("DELETE FROM trips WHERE route_id = ?").run(updatedRoute.routeId);

    db.insertAudit({
      auditId: `AUD-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      entityType: "route",
      entityId: updatedRoute.routeId,
      action: "update",
      editor: input.editor.trim() || "admin",
      sourceId,
      summary: `Edited route ${updatedRoute.routeCode} (${updatedRoute.name}) with ${departures.length} departure(s).`,
      beforeJson: JSON.stringify(existingRoute),
      afterJson: JSON.stringify(updatedRoute),
      createdAt: nowIso,
    });
    db.db.exec("COMMIT");
  } catch (err) {
    db.db.exec("ROLLBACK");
    return { ok: false, errors: [(err as Error).message] };
  }

  const createdTrips: BusTrip[] = [];
  let firstTripStops: TripStopWithMeta[] = [];

  for (let tIdx = 0; tIdx < departures.length; tIdx++) {
    const dep = departures[tIdx];
    const tripId = `ADM-TRP-${slugify(routeCode)}-${dep.replace(":", "")}-${Date.now().toString(36).slice(-4)}-${tIdx}`.toUpperCase();
    const stopsPayload = resolvedStops.map((st, idx) => {
      const t = addMins(dep, cumulativeMins[idx]);
      return {
        stopId: st.stopId,
        stopSequence: idx + 1,
        scheduledArrival: t.hhmm,
        scheduledDeparture: t.hhmm,
        dayOffset: t.dayOffset,
        timingReliable: true,
      };
    });

    const tripRes = upsertTripWithScheduleAdmin(
      db,
      {
        tripId,
        routeId: updatedRoute.routeId,
        calendarId: calId,
        headsign: destinationName,
        sourceId,
        editor: input.editor,
        isActive: updatedRoute.isActive,
        stops: stopsPayload,
      },
      "create"
    );
    if (!tripRes.ok || !tripRes.data) {
      return { ok: false, errors: tripRes.errors };
    }
    createdTrips.push(tripRes.data.trip);
    if (firstTripStops.length === 0) {
      firstTripStops = db.getTripStops(tripRes.data.trip.tripId);
    }
  }

  return {
    ok: true,
    stopsCreated,
    route: updatedRoute,
    trips: createdTrips,
    firstTripStops,
  };
}
