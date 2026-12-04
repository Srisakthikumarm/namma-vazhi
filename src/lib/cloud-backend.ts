import { getSupabaseAdminClient } from "./supabase";
import { assessSourceReliability } from "./domain/reliability";
import {
  calculateBoardingStopArrival,
  calculateEstimatedProgress,
} from "./domain/estimation";
import { buildCommuterInstructions, haversineDistanceKm } from "./domain/nearby";
import {
  doesCalendarOperateOnDate,
  formatLocalTimeStr,
  toLocalDateTime,
} from "./domain/time";
import { extractQuickBusStopNames } from "./domain/quick-bus";
import { geocodeStopLocation } from "./geocoding";
import type {
  AuditEntry,
  BusReport,
  BusReportCategory,
  BusReportInput,
  BusReportStatus,
  BusRoute,
  BusTrip,
  NearbyBusItem,
  NearbyDiscoveryResponse,
  NearbyStopSummary,
  RouteSearchResponse,
  SearchServiceMatch,
  ServiceCalendar,
  SourceRecord,
  StopLocation,
  TransferJourneyMatch,
  TripDetailResponse,
  TripStopWithMeta,
} from "./types";

function getClient() {
  const sb = getSupabaseAdminClient();
  if (!sb) {
    throw new Error(
      "Supabase is not configured. Check NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }
  return sb;
}

function mapStop(r: Record<string, unknown>): StopLocation {
  return {
    stopId: String(r.stop_id),
    name: String(r.name),
    town: String(r.town),
    district: String(r.district),
    aliases: Array.isArray(r.aliases_json)
      ? r.aliases_json.map(String)
      : JSON.parse(String(r.aliases_json ?? "[]")),
    landmark: r.landmark ? String(r.landmark) : undefined,
    lat: r.lat !== null && r.lat !== undefined ? Number(r.lat) : null,
    lng: r.lng !== null && r.lng !== undefined ? Number(r.lng) : null,
    isActive: Boolean(r.is_active),
  };
}

function mapRoute(r: Record<string, unknown>): BusRoute {
  return {
    routeId: String(r.route_id),
    routeCode: String(r.route_code),
    name: String(r.name),
    operator: String(r.operator),
    serviceType: String(r.service_type) as BusRoute["serviceType"],
    directionLabel: String(r.direction_label),
    isActive: Boolean(r.is_active),
    sourceId: String(r.source_id),
    updatedAt: String(r.updated_at),
    version: Number(r.version),
  };
}

function mapTrip(r: Record<string, unknown>): BusTrip {
  return {
    tripId: String(r.trip_id),
    routeId: String(r.route_id),
    calendarId: String(r.calendar_id),
    headsign: String(r.headsign),
    departureTime: String(r.departure_time),
    arrivalTime: String(r.arrival_time),
    crossesMidnight: Boolean(r.crosses_midnight),
    sourceId: String(r.source_id),
    updatedAt: String(r.updated_at),
    isActive: Boolean(r.is_active),
    conflictingSourceNote: r.conflicting_source_note
      ? String(r.conflicting_source_note)
      : null,
  };
}

function mapSource(r: Record<string, unknown>): SourceRecord {
  return {
    sourceId: String(r.source_id),
    name: String(r.name),
    sourceType: String(r.source_type) as SourceRecord["sourceType"],
    authorityPriority: Number(r.authority_priority),
    verificationStatus: String(
      r.verification_status
    ) as SourceRecord["verificationStatus"],
    freshnessThresholdHours: Number(r.freshness_threshold_hours),
    updatedAt: String(r.updated_at),
    retrievedAt: String(r.retrieved_at),
  };
}

function mapCalendar(r: Record<string, unknown>): ServiceCalendar {
  return {
    calendarId: String(r.calendar_id),
    label: String(r.label),
    daysOfWeek: Array.isArray(r.days_of_week_json)
      ? r.days_of_week_json.map(Number)
      : JSON.parse(String(r.days_of_week_json ?? "[0,1,2,3,4,5,6]")),
    startDate: String(r.start_date),
    endDate: String(r.end_date),
    excludedDates: Array.isArray(r.excluded_dates_json)
      ? r.excluded_dates_json.map(String)
      : JSON.parse(String(r.excluded_dates_json ?? "[]")),
    addedDates: Array.isArray(r.added_dates_json)
      ? r.added_dates_json.map(String)
      : JSON.parse(String(r.added_dates_json ?? "[]")),
  };
}

function mapReport(r: Record<string, unknown>): BusReport {
  return {
    reportId: String(r.report_id),
    category: String(r.category) as BusReportCategory,
    district: String(r.district),
    routeId: r.route_id ? String(r.route_id) : null,
    tripId: r.trip_id ? String(r.trip_id) : null,
    busNumber: r.bus_number ? String(r.bus_number) : null,
    originName: r.origin_name ? String(r.origin_name) : null,
    destinationName: r.destination_name ? String(r.destination_name) : null,
    stopsText: r.stops_text ? String(r.stops_text) : null,
    expectedTime: r.expected_time ? String(r.expected_time) : null,
    reporterName: String(r.reporter_name ?? "Passenger"),
    reporterNote: String(r.reporter_note ?? ""),
    status: String(r.status) as BusReportStatus,
    adminNote: r.admin_note ? String(r.admin_note) : null,
    adminUser: r.admin_user ? String(r.admin_user) : null,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function parseHhMmToMins(hhmm: string | null | undefined): number | null {
  if (!hhmm || !/^\d{1,2}:\d{2}$/.test(hhmm.trim())) return null;
  const [h, m] = hhmm.trim().split(":").map(Number);
  return h * 60 + m;
}

function addMinutesToHhMm(
  baseHhMm: string,
  deltaMins: number
): { hhmm: string; dayOffset: number } {
  const base = parseHhMmToMins(baseHhMm) ?? 0;
  const total = base + deltaMins;
  const dayOffset = Math.floor(total / 1440);
  const rem = ((total % 1440) + 1440) % 1440;
  return {
    hhmm: `${String(Math.floor(rem / 60)).padStart(2, "0")}:${String(rem % 60).padStart(2, "0")}`,
    dayOffset,
  };
}

function hubRank(s: StopLocation): number {
  if (s.stopId.startsWith("ADM-STP-")) return 0;
  if (s.stopId.startsWith("TN-DIST-") || s.stopId.startsWith("OS-HUB-")) return 1;
  if (/(bus stand|bus station|terminus|cmbt|kcbt|hub)/i.test(`${s.name} ${s.landmark ?? ""}`)) {
    return 2;
  }
  return 3;
}

export async function cloudSearchStops(
  query: string,
  limit = 60,
  district?: string,
  preferDistrict?: string
): Promise<StopLocation[]> {
  const sb = getClient();
  let q = query.trim();
  if (/\beroad\b/i.test(q)) {
    q = q.replace(/\beroad\b/gi, "Erode");
  }

  const normalizeDist = (val?: string) =>
    (val ?? "")
      .trim()
      .replace(/\s*\(.*?\)\s*/g, "")
      .replace(/\s*\/.*$/g, "")
      .trim();

  const normDist = normalizeDist(district);
  const hasDist =
    normDist.length > 0 &&
    normDist.toLowerCase() !== "all" &&
    normDist.toLowerCase() !== "all districts";

  const normPref = normalizeDist(preferDistrict);
  const hasPref =
    !hasDist &&
    normPref.length > 0 &&
    normPref.toLowerCase() !== "all" &&
    normPref.toLowerCase() !== "all districts";

  let req = sb
    .from("stops")
    .select("*")
    .eq("is_active", true)
    .limit(Math.min(400, Math.max(limit * 5, 200)));

  if (hasDist) {
    req = req.ilike("district", normDist);
  }
  if (q) {
    req = req.or(`name.ilike.%${q}%,town.ilike.%${q}%,district.ilike.%${q}%`);
  }

  const { data, error } = await req;
  if (error || !data) return [];

  const qLower = q.toLowerCase();
  const mapped = data.map((r) => mapStop(r as Record<string, unknown>));
  mapped.sort((a, b) => {
    if (hasPref) {
      const aPref = a.district.toLowerCase() === normPref.toLowerCase() ? 0 : 1;
      const bPref = b.district.toLowerCase() === normPref.toLowerCase() ? 0 : 1;
      if (aPref !== bPref) return aPref - bPref;
    }
    if (qLower) {
      const aStarts = a.name.toLowerCase().startsWith(qLower) ? 0 : 1;
      const bStarts = b.name.toLowerCase().startsWith(qLower) ? 0 : 1;
      if (aStarts !== bStarts) return aStarts - bStarts;
    }
    const rDiff = hubRank(a) - hubRank(b);
    if (rDiff !== 0) return rDiff;
    const prefId = (s: StopLocation) =>
      s.stopId.startsWith("TN-DIST-") || s.stopId.startsWith("TN-LOC-")
        ? 0
        : s.stopId.startsWith("TNSTC-") || s.stopId.startsWith("MTC-")
          ? 1
          : s.stopId.startsWith("TTGL-")
            ? 2
            : 3;
    const pDiff = prefId(a) - prefId(b);
    if (pDiff !== 0) return pDiff;
    return a.name.localeCompare(b.name);
  });

  const seen = new Set<string>();
  const out: StopLocation[] = [];
  for (const st of mapped) {
    const key = `${st.name.toLowerCase()}|${st.district.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(st);
    if (out.length >= limit) break;
  }
  return out;
}

export async function cloudFindStopsInBounds(
  minLat: number,
  maxLat: number,
  minLng: number,
  maxLng: number
): Promise<StopLocation[]> {
  const sb = getClient();
  const { data, error } = await sb
    .from("stops")
    .select("*")
    .eq("is_active", true)
    .gte("lat", minLat)
    .lte("lat", maxLat)
    .gte("lng", minLng)
    .lte("lng", maxLng)
    .limit(1000);
  if (error || !data) return [];
  return data.map((r) => mapStop(r as Record<string, unknown>));
}

let cachedMeta: {
  expiresAt: number;
  sources: Map<string, SourceRecord>;
  calendars: Map<string, ServiceCalendar>;
} | null = null;

async function getAllSourcesAndCalendars() {
  if (cachedMeta && Date.now() < cachedMeta.expiresAt) {
    return { sources: cachedMeta.sources, calendars: cachedMeta.calendars };
  }
  const sb = getClient();
  const [srcRes, calRes] = await Promise.all([
    sb.from("sources").select("*"),
    sb.from("calendars").select("*"),
  ]);
  const sources = new Map<string, SourceRecord>(
    (srcRes.data ?? []).map((r) => {
      const s = mapSource(r as Record<string, unknown>);
      return [s.sourceId, s];
    })
  );
  const calendars = new Map<string, ServiceCalendar>(
    (calRes.data ?? []).map((r) => {
      const c = mapCalendar(r as Record<string, unknown>);
      return [c.calendarId, c];
    })
  );
  cachedMeta = {
    expiresAt: Date.now() + 10 * 60 * 1000,
    sources,
    calendars,
  };
  return { sources, calendars };
}

/**
 * Resolve trip_stops for a trip on Supabase. If the exact trip_id does not have
 * duplicate stop rows (free-tier optimization), derive from the route's canonical
 * trip pattern shifted to this trip's departure_time.
 */
async function cloudGetTripStops(
  trip: BusTrip
): Promise<TripStopWithMeta[]> {
  const sb = getClient();

  let { data: tsRows } = await sb
    .from("trip_stops")
    .select("*, stops(*)")
    .eq("trip_id", trip.tripId)
    .order("stop_sequence", { ascending: true });

  let deltaMins = 0;

  if (!tsRows || tsRows.length === 0) {
    // Look up canonical sample trip on the same route
    const { data: siblingTrips } = await sb
      .from("trips")
      .select("trip_id, departure_time")
      .eq("route_id", trip.routeId)
      .order("trip_id", { ascending: true })
      .limit(10);

    for (const sib of siblingTrips ?? []) {
      const { data: sibStops } = await sb
        .from("trip_stops")
        .select("*, stops(*)")
        .eq("trip_id", String(sib.trip_id))
        .order("stop_sequence", { ascending: true });
      if (sibStops && sibStops.length >= 2) {
        tsRows = sibStops;
        const origDep = parseHhMmToMins(String(sib.departure_time));
        const targetDep = parseHhMmToMins(trip.departureTime);
        if (origDep !== null && targetDep !== null) {
          deltaMins = targetDep - origDep;
        }
        break;
      }
    }
  }

  if (!tsRows || tsRows.length === 0) return [];

  return tsRows.map((row: Record<string, unknown>) => {
    const rawArr = row.scheduled_arrival ? String(row.scheduled_arrival) : null;
    const rawDep = row.scheduled_departure
      ? String(row.scheduled_departure)
      : null;
    const baseOffset = Number(row.day_offset ?? 0);

    let scheduledArrival = rawArr;
    let scheduledDeparture = rawDep;
    let dayOffset = baseOffset;

    if (deltaMins !== 0) {
      if (rawArr) {
        const s = addMinutesToHhMm(rawArr, deltaMins);
        scheduledArrival = s.hhmm;
        dayOffset = Math.max(0, baseOffset + s.dayOffset);
      }
      if (rawDep) {
        const s = addMinutesToHhMm(rawDep, deltaMins);
        scheduledDeparture = s.hhmm;
        dayOffset = Math.max(0, baseOffset + s.dayOffset);
      }
    }

    const stopObj = mapStop(row.stops as Record<string, unknown>);
    return {
      tripId: trip.tripId,
      stopId: String(row.stop_id),
      stopSequence: Number(row.stop_sequence),
      scheduledArrival,
      scheduledDeparture,
      dayOffset,
      timingReliable: Boolean(row.timing_reliable ?? true),
      stop: stopObj,
    };
  });
}

function stripStopSuffix(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .replace(/\b(new\s+bus\s+stand|old\s+bus\s+stand|central\s+bus\s+stand|bus\s+stand|bus\s+station|bus\s+terminus|terminus|station|stand|depot)\b/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function expandCloudStopGroupIds(stop: StopLocation): Promise<string[]> {
  const sb = getClient();
  const baseName = stripStopSuffix(stop.name) || stop.name.trim().toLowerCase();
  const safeBase = baseName.replace(/[%_,]/g, "");

  const [sameDistRes, nearRes] = await Promise.all([
    safeBase.length >= 3
      ? sb
          .from("stops")
          .select("stop_id, name, town, district, lat, lng")
          .eq("is_active", true)
          .eq("district", stop.district)
          .ilike("name", `%${safeBase}%`)
          .limit(80)
      : Promise.resolve({ data: [] as Array<Record<string, unknown>> }),
    stop.lat != null && stop.lng != null
      ? cloudFindStopsInBounds(
          stop.lat - 0.018,
          stop.lat + 0.018,
          stop.lng - 0.018,
          stop.lng + 0.018
        )
      : Promise.resolve([] as StopLocation[]),
  ]);

  const ids = new Set<string>([stop.stopId]);
  for (const row of (sameDistRes.data ?? []) as Array<Record<string, unknown>>) {
    const rName = stripStopSuffix(String(row.name ?? ""));
    const rLat = row.lat != null ? Number(row.lat) : null;
    const rLng = row.lng != null ? Number(row.lng) : null;
    const sameBase = rName === baseName || rName === stripStopSuffix(stop.town);
    const closeKm =
      stop.lat != null && stop.lng != null && rLat != null && rLng != null
        ? haversineDistanceKm(stop.lat, stop.lng, rLat, rLng) <= 2.0
        : true;
    if (sameBase && closeKm) {
      ids.add(String(row.stop_id));
    }
  }
  for (const n of nearRes) {
    if (n.lat == null || n.lng == null || stop.lat == null || stop.lng == null) continue;
    const dKm = haversineDistanceKm(stop.lat, stop.lng, n.lat, n.lng);
    if (dKm <= 0.65 || (dKm <= 1.8 && stripStopSuffix(n.name) === baseName)) {
      ids.add(n.stopId);
    }
  }
  return Array.from(ids);
}

async function cloudResolveStopGroup(
  query: string,
  stopId?: string
): Promise<{
  resolved: StopLocation | null;
  groupIds: string[];
  candidates: StopLocation[];
  ambiguous: boolean;
}> {
  const sb = getClient();
  if (stopId) {
    const { data } = await sb
      .from("stops")
      .select("*")
      .eq("stop_id", stopId)
      .maybeSingle();
    if (data) {
      const stop = mapStop(data as Record<string, unknown>);
      const groupIds = await expandCloudStopGroupIds(stop);
      return { resolved: stop, groupIds, candidates: [stop], ambiguous: false };
    }
  }

  const hits = await cloudSearchStops(query, 15);
  if (hits.length === 0) {
    return { resolved: null, groupIds: [], candidates: [], ambiguous: false };
  }

  const qLower = query.trim().toLowerCase();
  const exact = hits.find((h) => h.name.toLowerCase() === qLower) ?? hits[0];
  const groupIds = await expandCloudStopGroupIds(exact);

  return {
    resolved: exact,
    groupIds: Array.from(new Set(groupIds)),
    candidates: hits.slice(0, 5),
    ambiguous: false,
  };
}

export async function cloudSearchRoutesAndServices(params: {
  originQuery: string;
  destinationQuery: string;
  originStopId?: string;
  destinationStopId?: string;
  travelDate: string;
  referenceNow: Date;
  userLat?: number;
  userLng?: number;
  liveLocation?: boolean;
}): Promise<RouteSearchResponse> {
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
  const sb = getClient();

  if (
    !originQuery.trim() &&
    !originStopId &&
    !(liveLocation && userLat != null && userLng != null)
  ) {
    return {
      status: "validation_error",
      message: "Enter origin stop/district or use Near Me.",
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
      message: "Enter a destination or bus number.",
      originResolved: null,
      destinationResolved: null,
      originCandidates: [],
      destinationCandidates: [],
      travelDate,
      referenceTime: refIso,
      matches: [],
    };
  }

  let originGroup = await cloudResolveStopGroup(originQuery, originStopId);
  if (liveLocation && userLat != null && userLng != null) {
    const nearby = await cloudFindStopsInBounds(
      userLat - 0.025,
      userLat + 0.025,
      userLng - 0.025,
      userLng + 0.025
    );
    nearby.sort(
      (a, b) =>
        haversineDistanceKm(userLat, userLng, a.lat!, a.lng!) -
        haversineDistanceKm(userLat, userLng, b.lat!, b.lng!)
    );
    if (!originGroup.resolved && nearby.length > 0) {
      originGroup = {
        resolved: nearby[0],
        groupIds: nearby.slice(0, 20).map((s) => s.stopId),
        candidates: nearby.slice(0, 5),
        ambiguous: false,
      };
    } else if (originGroup.resolved) {
      originGroup.groupIds = Array.from(
        new Set([...originGroup.groupIds, ...nearby.slice(0, 15).map((s) => s.stopId)])
      );
    }
  }

  const destGroup = await cloudResolveStopGroup(
    destinationQuery,
    destinationStopId
  );

  if (!originGroup.resolved || !destGroup.resolved) {
    return {
      status: "no_matching_location",
      message: !originGroup.resolved
        ? `No bus stop found matching "${originQuery}".`
        : `No bus stop found matching "${destinationQuery}".`,
      originResolved: originGroup.resolved,
      destinationResolved: destGroup.resolved,
      originCandidates: originGroup.candidates,
      destinationCandidates: destGroup.candidates,
      travelDate,
      referenceTime: refIso,
      matches: [],
    };
  }

  const { sources, calendars } = await getAllSourcesAndCalendars();

  let { data: patternRows } = await sb.rpc("find_route_patterns_between", {
    origin_ids: originGroup.groupIds,
    dest_ids: destGroup.groupIds,
    max_rows: 60,
  });

  // If exact origin/destination stop IDs have no direct connecting routes (e.g. nearby village stop planning a trip), expand within ~3.5 km in the same district
  if (!Array.isArray(patternRows) || patternRows.length === 0) {
    const expandStopGroupNearby = async (
      baseStop: StopLocation,
      baseIds: string[]
    ): Promise<string[]> => {
      if (baseStop.lat == null || baseStop.lng == null) return baseIds;
      const dLat = 0.032; // ~3.5 km
      const dLng = 0.032;
      const nearby = await cloudFindStopsInBounds(
        baseStop.lat - dLat,
        baseStop.lat + dLat,
        baseStop.lng - dLng,
        baseStop.lng + dLng
      );
      const sameDist = nearby
        .filter(
          (s) =>
            !baseStop.district ||
            !s.district ||
            s.district.toLowerCase() === baseStop.district.toLowerCase()
        )
        .sort(
          (a, b) =>
            haversineDistanceKm(baseStop.lat!, baseStop.lng!, a.lat!, a.lng!) -
            haversineDistanceKm(baseStop.lat!, baseStop.lng!, b.lat!, b.lng!)
        )
        .slice(0, 20)
        .map((s) => s.stopId);
      return Array.from(new Set([...baseIds, ...sameDist]));
    };

    const [expandedOrigIds, expandedDestIds] = await Promise.all([
      expandStopGroupNearby(originGroup.resolved, originGroup.groupIds),
      expandStopGroupNearby(destGroup.resolved, destGroup.groupIds),
    ]);

    if (
      expandedOrigIds.length > originGroup.groupIds.length ||
      expandedDestIds.length > destGroup.groupIds.length
    ) {
      originGroup.groupIds = expandedOrigIds;
      destGroup.groupIds = expandedDestIds;
      const retry = await sb.rpc("find_route_patterns_between", {
        origin_ids: originGroup.groupIds,
        dest_ids: destGroup.groupIds,
        max_rows: 60,
      });
      patternRows = retry.data;
    }
  }

  const directMatches: SearchServiceMatch[] = [];

  if (Array.isArray(patternRows) && patternRows.length > 0) {
    const routeIds = Array.from(
      new Set(patternRows.map((p: Record<string, unknown>) => String(p.route_id)))
    );
    const stopIdsNeeded = Array.from(
      new Set(
        patternRows.flatMap((p: Record<string, unknown>) => [
          String(p.origin_stop_id),
          String(p.dest_stop_id),
        ])
      )
    );

    const [routesRes, stopsRes, tripsRes, sampleTripsRes] = await Promise.all([
      sb.from("routes").select("*").in("route_id", routeIds),
      sb.from("stops").select("*").in("stop_id", stopIdsNeeded),
      sb
        .from("trips")
        .select("*")
        .in("route_id", routeIds)
        .eq("is_active", true)
        .order("departure_time", { ascending: true })
        .limit(1000),
      sb
        .from("trips")
        .select("trip_id, departure_time")
        .in(
          "trip_id",
          patternRows.map((p: Record<string, unknown>) => String(p.sample_trip_id))
        ),
    ]);

    const routeMap = new Map(
      (routesRes.data ?? []).map((r) => {
        const mr = mapRoute(r as Record<string, unknown>);
        return [mr.routeId, mr];
      })
    );
    const stopMap = new Map(
      (stopsRes.data ?? []).map((s) => {
        const ms = mapStop(s as Record<string, unknown>);
        return [ms.stopId, ms];
      })
    );
    const sampleDepMap = new Map(
      (sampleTripsRes.data ?? []).map((t) => [
        String(t.trip_id),
        String(t.departure_time),
      ])
    );

    const refOrigLat =
      liveLocation && userLat != null ? userLat : originGroup.resolved.lat;
    const refOrigLng =
      liveLocation && userLng != null ? userLng : originGroup.resolved.lng;

    const patByRoute = new Map<string, Record<string, unknown>>();
    const patBestDist = new Map<string, number>();
    for (const p of patternRows as Array<Record<string, unknown>>) {
      const rId = String(p.route_id);
      const oStop = stopMap.get(String(p.origin_stop_id));
      const d =
        refOrigLat != null &&
        refOrigLng != null &&
        oStop?.lat != null &&
        oStop?.lng != null
          ? haversineDistanceKm(refOrigLat, refOrigLng, oStop.lat, oStop.lng)
          : Infinity;
      if (!patByRoute.has(rId) || d < (patBestDist.get(rId) ?? Infinity)) {
        patByRoute.set(rId, p);
        patBestDist.set(rId, d);
      }
    }

    for (const rawTrip of tripsRes.data ?? []) {
      const trip = mapTrip(rawTrip as Record<string, unknown>);
      const route = routeMap.get(trip.routeId);
      const pat = patByRoute.get(trip.routeId);
      const cal = calendars.get(trip.calendarId);
      const src = sources.get(trip.sourceId) ?? (route ? sources.get(route.sourceId) : undefined);
      if (!route || !pat || !cal || !src) continue;
      if (!doesCalendarOperateOnDate(cal, travelDate)) continue;

      const sampleDepMins = parseHhMmToMins(
        sampleDepMap.get(String(pat.sample_trip_id)) ?? ""
      );
      const tripDepMins = parseHhMmToMins(trip.departureTime);
      const delta =
        sampleDepMins !== null && tripDepMins !== null
          ? tripDepMins - sampleDepMins
          : 0;

      const oStop = stopMap.get(String(pat.origin_stop_id));
      const dStop = stopMap.get(String(pat.dest_stop_id));
      if (!oStop || !dStop) continue;

      const origShifted = addMinutesToHhMm(
        String(pat.origin_dep ?? trip.departureTime),
        delta
      );
      const destShifted = addMinutesToHhMm(
        String(pat.dest_arr ?? trip.arrivalTime),
        delta
      );

      directMatches.push({
        trip,
        route,
        calendar: cal,
        originStop: {
          tripId: trip.tripId,
          stopId: oStop.stopId,
          stopSequence: Number(pat.origin_seq),
          scheduledArrival: origShifted.hhmm,
          scheduledDeparture: origShifted.hhmm,
          dayOffset: Math.max(0, Number(pat.origin_day_offset ?? 0) + origShifted.dayOffset),
          timingReliable: true,
          stop: oStop,
        },
        destinationStop: {
          tripId: trip.tripId,
          stopId: dStop.stopId,
          stopSequence: Number(pat.dest_seq),
          scheduledArrival: destShifted.hhmm,
          scheduledDeparture: destShifted.hhmm,
          dayOffset: Math.max(0, Number(pat.dest_day_offset ?? 0) + destShifted.dayOffset),
          timingReliable: true,
          stop: dStop,
        },
        serviceDate: travelDate,
        reliability: assessSourceReliability(
          src,
          trip.updatedAt,
          referenceNow,
          trip.conflictingSourceNote
        ),
        stopCountBetween: Math.max(
          1,
          Number(pat.dest_seq) - Number(pat.origin_seq)
        ),
        hasIncompleteIntermediateTimings: false,
      });
    }
  }

  directMatches.sort((a, b) => {
    const aDay = a.originStop.dayOffset ?? 0;
    const bDay = b.originStop.dayOffset ?? 0;
    if (aDay !== bDay) return aDay - bDay;
    return (a.originStop.scheduledDeparture ?? "99:99").localeCompare(
      b.originStop.scheduledDeparture ?? "99:99"
    );
  });

  // 2-Leg Connecting Bus Transfer Search when direct options < 3
  const transferMatches: TransferJourneyMatch[] = [];
  if (directMatches.length < 3) {
    const { data: xferStopsRaw } = await sb.rpc("find_outbound_transfer_stops", {
      origin_ids: originGroup.groupIds,
      max_rows: 75,
    });
    const xferStops = (xferStopsRaw ?? []).map((s: Record<string, unknown>) =>
      mapStop(s)
    );
    if (xferStops.length > 0) {
      const xferIds = xferStops.map((s: StopLocation) => s.stopId);
      const { data: leg2Pats } = await sb.rpc("find_route_patterns_between", {
        origin_ids: xferIds,
        dest_ids: destGroup.groupIds,
        max_rows: 60,
      });

      if (Array.isArray(leg2Pats) && leg2Pats.length > 0) {
        const confirmedHubIds = Array.from(
          new Set(leg2Pats.map((p: Record<string, unknown>) => String(p.origin_stop_id)))
        );
        const { data: leg1Pats } = await sb.rpc("find_route_patterns_between", {
          origin_ids: originGroup.groupIds,
          dest_ids: confirmedHubIds,
          max_rows: 60,
        });

        if (Array.isArray(leg1Pats) && leg1Pats.length > 0) {
          const allPatRoutes = Array.from(
            new Set([
              ...leg1Pats.map((p: Record<string, unknown>) => String(p.route_id)),
              ...leg2Pats.map((p: Record<string, unknown>) => String(p.route_id)),
            ])
          );
          const allStopIds = Array.from(
            new Set([
              ...leg1Pats.flatMap((p: Record<string, unknown>) => [
                String(p.origin_stop_id),
                String(p.dest_stop_id),
              ]),
              ...leg2Pats.flatMap((p: Record<string, unknown>) => [
                String(p.origin_stop_id),
                String(p.dest_stop_id),
              ]),
            ])
          );

          const [rRes, sRes, tRes] = await Promise.all([
            sb.from("routes").select("*").in("route_id", allPatRoutes),
            sb.from("stops").select("*").in("stop_id", allStopIds),
            sb
              .from("trips")
              .select("*")
              .in("route_id", allPatRoutes)
              .eq("is_active", true)
              .order("departure_time", { ascending: true })
              .limit(500),
          ]);

          const routeMap = new Map(
            (rRes.data ?? []).map((r) => {
              const mr = mapRoute(r as Record<string, unknown>);
              return [mr.routeId, mr];
            })
          );
          const stopMap = new Map(
            (sRes.data ?? []).map((s) => {
              const ms = mapStop(s as Record<string, unknown>);
              return [ms.stopId, ms];
            })
          );
          const tripsByRoute = new Map<string, BusTrip[]>();
          for (const rt of tRes.data ?? []) {
            const mt = mapTrip(rt as Record<string, unknown>);
            const arr = tripsByRoute.get(mt.routeId) ?? [];
            arr.push(mt);
            tripsByRoute.set(mt.routeId, arr);
          }

          const seenPairs = new Set<string>();
          for (const p1 of leg1Pats as Array<Record<string, unknown>>) {
            const hubId = String(p1.dest_stop_id);
            const r1 = routeMap.get(String(p1.route_id));
            if (!r1) continue;
            const trips1 = tripsByRoute.get(r1.routeId) ?? [];
            if (trips1.length === 0) continue;

            for (const p2 of leg2Pats as Array<Record<string, unknown>>) {
              if (String(p2.origin_stop_id) !== hubId) continue;
              const r2 = routeMap.get(String(p2.route_id));
              if (!r2 || r2.routeId === r1.routeId) continue;

              const trips2 = tripsByRoute.get(r2.routeId) ?? [];
              if (trips2.length === 0) continue;

              const boardStop = stopMap.get(String(p1.origin_stop_id));
              const hubStop = stopMap.get(hubId);
              const finalStop = stopMap.get(String(p2.dest_stop_id));
              if (!boardStop || !hubStop || !finalStop) continue;

              const pairKey = `${r1.routeCode}|${hubStop.name}|${r2.routeCode}`;
              if (seenPairs.has(pairKey)) continue;

              // Pick first clean layover between 4..90 min
              const sample1 = trips1.find((t) => t.tripId === String(p1.sample_trip_id)) ?? trips1[0];
              const sample2 = trips2.find((t) => t.tripId === String(p2.sample_trip_id)) ?? trips2[0];
              const leg1Dur = Math.max(
                5,
                (parseHhMmToMins(String(p1.dest_arr)) ?? 30) -
                  (parseHhMmToMins(String(p1.origin_dep)) ?? 0)
              );
              const leg2Dur = Math.max(
                5,
                (parseHhMmToMins(String(p2.dest_arr)) ?? 30) -
                  (parseHhMmToMins(String(p2.origin_dep)) ?? 0)
              );

              let picked: { t1: BusTrip; t2: BusTrip; dep1: string; arrHub: string; depHub: string; arrDest: string; layover: number } | null = null;
              for (const t1 of trips1) {
                const s1Delta = (parseHhMmToMins(t1.departureTime) ?? 0) - (parseHhMmToMins(sample1.departureTime) ?? 0);
                const dep1 = addMinutesToHhMm(String(p1.origin_dep ?? t1.departureTime), s1Delta).hhmm;
                const arrHub = addMinutesToHhMm(String(p1.dest_arr ?? t1.arrivalTime), s1Delta).hhmm;
                const arrMs = toLocalDateTime(travelDate, arrHub, 0).getTime();

                for (const t2 of trips2) {
                  const s2Delta = (parseHhMmToMins(t2.departureTime) ?? 0) - (parseHhMmToMins(sample2.departureTime) ?? 0);
                  const depHub = addMinutesToHhMm(String(p2.origin_dep ?? t2.departureTime), s2Delta).hhmm;
                  const arrDest = addMinutesToHhMm(String(p2.dest_arr ?? t2.arrivalTime), s2Delta).hhmm;
                  const depMs = toLocalDateTime(travelDate, depHub, 0).getTime();
                  const layover = Math.round((depMs - arrMs) / 60000);
                  if (layover >= 4 && layover <= 90) {
                    picked = { t1, t2, dep1, arrHub, depHub, arrDest, layover };
                    break;
                  }
                }
                if (picked) break;
              }

              if (!picked) continue;
              seenPairs.add(pairKey);

              const [leg1Full, leg2Full] = await Promise.all([
                cloudGetTripStops(picked.t1),
                cloudGetTripStops(picked.t2),
              ]);
              const cal1 = calendars.get(picked.t1.calendarId) ?? Array.from(calendars.values())[0];
              const cal2 = calendars.get(picked.t2.calendarId) ?? Array.from(calendars.values())[0];
              const src1 = sources.get(picked.t1.sourceId) ?? Array.from(sources.values())[0];
              const src2 = sources.get(picked.t2.sourceId) ?? Array.from(sources.values())[0];

              const leg1OrigMeta: TripStopWithMeta = {
                tripId: picked.t1.tripId,
                stopId: boardStop.stopId,
                stopSequence: Number(p1.origin_seq),
                scheduledArrival: picked.dep1,
                scheduledDeparture: picked.dep1,
                dayOffset: 0,
                timingReliable: true,
                stop: boardStop,
              };
              const leg1HubMeta: TripStopWithMeta = {
                tripId: picked.t1.tripId,
                stopId: hubStop.stopId,
                stopSequence: Number(p1.dest_seq),
                scheduledArrival: picked.arrHub,
                scheduledDeparture: picked.arrHub,
                dayOffset: 0,
                timingReliable: true,
                stop: hubStop,
              };
              const leg2HubMeta: TripStopWithMeta = {
                tripId: picked.t2.tripId,
                stopId: hubStop.stopId,
                stopSequence: Number(p2.origin_seq),
                scheduledArrival: picked.depHub,
                scheduledDeparture: picked.depHub,
                dayOffset: 0,
                timingReliable: true,
                stop: hubStop,
              };
              const leg2DestMeta: TripStopWithMeta = {
                tripId: picked.t2.tripId,
                stopId: finalStop.stopId,
                stopSequence: Number(p2.dest_seq),
                scheduledArrival: picked.arrDest,
                scheduledDeparture: picked.arrDest,
                dayOffset: 0,
                timingReliable: true,
                stop: finalStop,
              };

              const totalMins = leg1Dur + picked.layover + leg2Dur;
              const rel1 = assessSourceReliability(src1, picked.t1.updatedAt, referenceNow, null);
              const rel2 = assessSourceReliability(src2, picked.t2.updatedAt, referenceNow, null);

              transferMatches.push({
                transferId: `XFER-${picked.t1.tripId}-${picked.t2.tripId}`,
                transferStop: hubStop,
                layoverMinutes: picked.layover,
                totalDurationMinutes: totalMins,
                leg1: {
                  trip: picked.t1,
                  route: r1,
                  calendar: cal1,
                  originStop: leg1OrigMeta,
                  destinationStop: leg1HubMeta,
                  serviceDate: travelDate,
                  reliability: rel1,
                  stopCountBetween: Math.max(1, Number(p1.dest_seq) - Number(p1.origin_seq)),
                  hasIncompleteIntermediateTimings: false,
                },
                leg2: {
                  trip: picked.t2,
                  route: r2,
                  calendar: cal2,
                  originStop: leg2HubMeta,
                  destinationStop: leg2DestMeta,
                  serviceDate: travelDate,
                  reliability: rel2,
                  stopCountBetween: Math.max(1, Number(p2.dest_seq) - Number(p2.origin_seq)),
                  hasIncompleteIntermediateTimings: false,
                },
                leg1Stops:
                  leg1Full.length >= 2
                    ? leg1Full.slice(
                        Math.max(0, leg1Full.findIndex((s) => s.stopId === boardStop.stopId)),
                        leg1Full.findIndex((s) => s.stopId === hubStop.stopId) + 1
                      )
                    : [leg1OrigMeta, leg1HubMeta],
                leg2Stops:
                  leg2Full.length >= 2
                    ? leg2Full.slice(
                        Math.max(0, leg2Full.findIndex((s) => s.stopId === hubStop.stopId)),
                        leg2Full.findIndex((s) => s.stopId === finalStop.stopId) + 1
                      )
                    : [leg2HubMeta, leg2DestMeta],
                instructions: [
                  {
                    stepNumber: 1,
                    kind: "board",
                    title: `Leg 1: Catch Bus ${r1.routeCode} to ${hubStop.name}`,
                    detail: `Board ${r1.routeCode} at ${boardStop.name} (${picked.dep1}). Get down at ${hubStop.name} (${picked.arrHub}).`,
                    timeLabel: picked.dep1,
                    badge: rel1.state,
                  },
                  {
                    stepNumber: 2,
                    kind: "ride",
                    title: `Change at ${hubStop.name} (${picked.layover}m wait)`,
                    detail: `Wait ${picked.layover} min at ${hubStop.name} to catch Bus ${r2.routeCode} departing ${picked.depHub}.`,
                    timeLabel: `${picked.layover}m wait`,
                  },
                  {
                    stepNumber: 3,
                    kind: "board",
                    title: `Leg 2: Catch Bus ${r2.routeCode} to ${finalStop.name}`,
                    detail: `Board Bus ${r2.routeCode} towards ${picked.t2.headsign} at ${picked.depHub}.`,
                    timeLabel: picked.depHub,
                    badge: rel2.state,
                  },
                  {
                    stepNumber: 4,
                    kind: "alight",
                    title: `Arrive at ${finalStop.name}`,
                    detail: `Scheduled arrival at ${finalStop.name}: ${picked.arrDest}.`,
                    timeLabel: picked.arrDest,
                  },
                ],
              });

              if (transferMatches.length >= 6) break;
            }
            if (transferMatches.length >= 6) break;
          }
        }
      }
    }
  }

  if (directMatches.length === 0 && transferMatches.length === 0) {
    return {
      status: "no_matching_route",
      message: `No direct or connecting bus found from ${originGroup.resolved.name} to ${destGroup.resolved.name}.`,
      originResolved: originGroup.resolved,
      destinationResolved: destGroup.resolved,
      originCandidates: originGroup.candidates,
      destinationCandidates: destGroup.candidates,
      travelDate,
      referenceTime: refIso,
      matches: [],
    };
  }

  return {
    status: "success",
    message:
      directMatches.length > 0
        ? `Found ${directMatches.length} scheduled service(s) from ${originGroup.resolved.name} to ${destGroup.resolved.name}.`
        : `Found ${transferMatches.length} connecting bus route(s) via transfer.`,
    originResolved: originGroup.resolved,
    destinationResolved: destGroup.resolved,
    originCandidates: originGroup.candidates,
    destinationCandidates: destGroup.candidates,
    travelDate,
    referenceTime: refIso,
    matches: directMatches,
    ...(transferMatches.length > 0 ? { transferMatches } : {}),
  };
}

export async function cloudDiscoverNearbyBuses(params: {
  lat: number;
  lng: number;
  radiusKm?: number;
  serviceDate: string;
  referenceNow: Date;
  stopIdFilter?: string;
  fullDay?: boolean;
}): Promise<NearbyDiscoveryResponse> {
  const {
    lat,
    lng,
    radiusKm = 5,
    serviceDate,
    referenceNow,
    stopIdFilter,
    fullDay = false,
  } = params;
  const sb = getClient();

  const dLat = radiusKm / 111.0;
  const dLng = radiusKm / (111.0 * Math.cos((lat * Math.PI) / 180));
  const { data: sortedStopRows, error: sortedStopErr } = await sb.rpc(
    "find_nearby_stops_sorted",
    {
      center_lat: lat,
      center_lng: lng,
      min_lat: lat - dLat,
      max_lat: lat + dLat,
      min_lng: lng - dLng,
      max_lng: lng + dLng,
      max_rows: 100,
    }
  );
  const rawStops =
    !sortedStopErr && Array.isArray(sortedStopRows) && sortedStopRows.length > 0
      ? sortedStopRows.map((r: Record<string, unknown>) => mapStop(r))
      : await cloudFindStopsInBounds(lat - dLat, lat + dLat, lng - dLng, lng + dLng);

  const stopsWithDist = rawStops
    .map((s) => ({
      stop: s,
      distKm: haversineDistanceKm(lat, lng, s.lat!, s.lng!),
    }))
    .filter((x) => x.distKm <= radiusKm)
    .sort((a, b) => a.distKm - b.distKm);

  const scopedStops = stopIdFilter
    ? stopsWithDist.filter((x) => x.stop.stopId === stopIdFilter)
    : stopsWithDist.slice(0, 45);

  if (scopedStops.length === 0) {
    return {
      centerLat: lat,
      centerLng: lng,
      radiusKm,
      referenceTime: referenceNow.toISOString(),
      serviceDate,
      nearbyStops: [],
      nearbyBuses: [],
    };
  }

  const stopIds = scopedStops.map((x) => x.stop.stopId);
  const [{ data: passingRows }, { sources, calendars }] = await Promise.all([
    sb.rpc("find_routes_passing_stops", {
      stop_ids: stopIds,
      max_rows: 800,
    }),
    getAllSourcesAndCalendars(),
  ]);

  const routeIds = Array.from(
    new Set((passingRows ?? []).map((p: Record<string, unknown>) => String(p.route_id)))
  );
  const sampleTripIds = Array.from(
    new Set((passingRows ?? []).map((p: Record<string, unknown>) => String(p.sample_trip_id)))
  );

  // Filter trip departure window around current IST clock (-45m..+3.5h) so past morning trips never starve .limit()
  const istNowStr = formatLocalTimeStr(referenceNow);
  const istNowMins = parseHhMmToMins(istNowStr) ?? 0;
  const minDepMins = Math.max(0, istNowMins - 45);
  const maxDepMins = Math.min(1439, istNowMins + 210);
  const minDepStr = `${String(Math.floor(minDepMins / 60)).padStart(2, "0")}:${String(minDepMins % 60).padStart(2, "0")}`;
  const maxDepStr = `${String(Math.floor(maxDepMins / 60)).padStart(2, "0")}:${String(maxDepMins % 60).padStart(2, "0")}`;

  let tripsQuery = sb
    .from("trips")
    .select("*")
    .in("route_id", routeIds)
    .eq("is_active", true)
    .order("departure_time", { ascending: true })
    .limit(1000);

  if (!fullDay) {
    if (istNowMins + 210 < 1440) {
      tripsQuery = tripsQuery
        .gte("departure_time", minDepStr)
        .lte("departure_time", maxDepStr);
    } else {
      const wrapMins = (istNowMins + 210) % 1440;
      const wrapEndStr = `${String(Math.floor(wrapMins / 60)).padStart(2, "0")}:${String(wrapMins % 60).padStart(2, "0")}`;
      tripsQuery = tripsQuery.or(
        `departure_time.gte.${minDepStr},departure_time.lte.${wrapEndStr}`
      );
    }
  }

  const [routesRes, tripsRes, sampleTripsRes] = await Promise.all([
    routeIds.length > 0 ? sb.from("routes").select("*").in("route_id", routeIds) : Promise.resolve({ data: [] }),
    routeIds.length > 0 ? tripsQuery : Promise.resolve({ data: [] }),
    sampleTripIds.length > 0
      ? sb.from("trips").select("trip_id, departure_time").in("trip_id", sampleTripIds)
      : Promise.resolve({ data: [] }),
  ]);

  const routeMap = new Map(
    (routesRes.data ?? []).map((r) => {
      const mr = mapRoute(r as Record<string, unknown>);
      return [mr.routeId, mr];
    })
  );
  const stopInfoMap = new Map(scopedStops.map((x) => [x.stop.stopId, x]));
  const sampleDepMap = new Map<string, string>();
  for (const rt of sampleTripsRes.data ?? []) {
    sampleDepMap.set(String(rt.trip_id), String(rt.departure_time));
  }
  for (const rt of tripsRes.data ?? []) {
    sampleDepMap.set(String(rt.trip_id), String(rt.departure_time));
  }

  const patByRouteStop = new Map<string, Record<string, unknown>>();
  const routeCodesByStop = new Map<string, Set<string>>();
  for (const p of (passingRows ?? []) as Array<Record<string, unknown>>) {
    const rId = String(p.route_id);
    const sId = String(p.stop_id);
    patByRouteStop.set(`${rId}|${sId}`, p);
    const rObj = routeMap.get(rId);
    if (rObj) {
      const set = routeCodesByStop.get(sId) ?? new Set<string>();
      set.add(rObj.routeCode);
      routeCodesByStop.set(sId, set);
    }
  }

  const servedStops = stopsWithDist.filter(
    (x) => (routeCodesByStop.get(x.stop.stopId)?.size ?? 0) > 0
  );
  const nearbyStopPool = servedStops.length > 0 ? servedStops : stopsWithDist;
  const nearbyStops: NearbyStopSummary[] = nearbyStopPool.slice(0, 14).map((x) => {
    const meters = Math.round(x.distKm * 1000);
    return {
      stop: x.stop,
      distanceMeters: meters,
      walkMinutes: Math.max(1, Math.round(meters / 75)),
      routeCodes: Array.from(routeCodesByStop.get(x.stop.stopId) ?? []).slice(0, 8),
    };
  });

  const candidates: NearbyBusItem[] = [];
  const seenTrip = new Set<string>();
  const refMs = referenceNow.getTime();

  for (const rt of tripsRes.data ?? []) {
    const trip = mapTrip(rt as Record<string, unknown>);
    const route = routeMap.get(trip.routeId);
    const cal = calendars.get(trip.calendarId);
    const src = sources.get(trip.sourceId) ?? (route ? sources.get(route.sourceId) : undefined);
    if (!route || !cal || !src) continue;
    if (!doesCalendarOperateOnDate(cal, serviceDate)) continue;

    for (const sEntry of scopedStops) {
      const pat = patByRouteStop.get(`${trip.routeId}|${sEntry.stop.stopId}`);
      if (!pat) continue;
      if (seenTrip.has(trip.tripId)) break;

      const sampleDep = sampleDepMap.get(String(pat.sample_trip_id));
      const delta =
        sampleDep && parseHhMmToMins(sampleDep) !== null && parseHhMmToMins(trip.departureTime) !== null
          ? parseHhMmToMins(trip.departureTime)! - parseHhMmToMins(sampleDep)!
          : 0;
      const rawT = String(
        pat.scheduled_departure ?? pat.scheduled_arrival ?? trip.departureTime
      );
      const shifted = addMinutesToHhMm(rawT, delta);
      const schedMs = toLocalDateTime(
        serviceDate,
        shifted.hhmm,
        Number(pat.day_offset ?? 0) + shifted.dayOffset
      ).getTime();
      const minsUntil = Math.round((schedMs - refMs) / 60000);
      if (!fullDay && (minsUntil < -2 || minsUntil > 180)) continue;

      seenTrip.add(trip.tripId);
      const stopMeters = Math.round(sEntry.distKm * 1000);
      const rel = assessSourceReliability(src, trip.updatedAt, referenceNow, trip.conflictingSourceNote);

      candidates.push({
        tripId: trip.tripId,
        routeId: route.routeId,
        routeCode: route.routeCode,
        routeName: route.name,
        operator: route.operator,
        serviceType: route.serviceType,
        headsign: trip.headsign,
        nearestStop: stopInfoMap.get(sEntry.stop.stopId)!.stop,
        stopDistanceMeters: stopMeters,
        walkMinutes: Math.max(1, Math.round(stopMeters / 75)),
        scheduledTimeAtStop: shifted.hhmm,
        minutesUntilArrival: minsUntil,
        state: rel.state,
        phase: minsUntil <= 0 ? "in_progress" : "not_departed",
        estimatedBusLat: sEntry.stop.lat ?? null,
        estimatedBusLng: sEntry.stop.lng ?? null,
        busDistanceKm: null,
        progressText:
          minsUntil <= 0
            ? `Scheduled at ${sEntry.stop.name} (${shifted.hhmm})`
            : `Scheduled at ${shifted.hhmm} in ${minsUntil} min`,
        sourceName: src.name,
      });
      break;
    }
  }

  // Rank walkable + soonest buses first and deduplicate by routeCode::headsign (like local SQLite)
  candidates.sort((a, b) => {
    if (fullDay) return a.minutesUntilArrival - b.minutesUntilArrival;
    const aWalk = a.walkMinutes <= 15 ? 0 : 1000;
    const bWalk = b.walkMinutes <= 15 ? 0 : 1000;
    const aCatch = a.minutesUntilArrival >= a.walkMinutes ? 0 : 400;
    const bCatch = b.minutesUntilArrival >= b.walkMinutes ? 0 : 400;
    return (aWalk + aCatch + a.minutesUntilArrival) - (bWalk + bCatch + b.minutesUntilArrival);
  });

  const nearbyBuses: NearbyBusItem[] = [];
  const seenDir = new Set<string>();
  const maxOut = fullDay ? 100 : 35;
  for (const item of candidates) {
    const dirKey = fullDay
      ? `${item.routeCode}::${item.headsign}::${item.scheduledTimeAtStop}`
      : `${item.routeCode}::${item.headsign}`;
    if (seenDir.has(dirKey)) continue;
    seenDir.add(dirKey);
    nearbyBuses.push(item);
    if (nearbyBuses.length >= maxOut) break;
  }

  return {
    centerLat: lat,
    centerLng: lng,
    radiusKm,
    referenceTime: referenceNow.toISOString(),
    serviceDate,
    nearbyStops,
    nearbyBuses,
  };
}

export async function cloudGetTripDetail(params: {
  tripId: string;
  serviceDate: string;
  referenceNow: Date;
  boardingStopId?: string;
  destinationStopId?: string;
  userLat?: number | null;
  userLng?: number | null;
}): Promise<TripDetailResponse | null> {
  const {
    tripId,
    serviceDate,
    referenceNow,
    boardingStopId,
    destinationStopId,
    userLat,
    userLng,
  } = params;
  const sb = getClient();

  const { data: rawTrip } = await sb
    .from("trips")
    .select("*")
    .eq("trip_id", tripId)
    .maybeSingle();
  if (!rawTrip || !rawTrip.is_active) return null;

  const trip = mapTrip(rawTrip as Record<string, unknown>);
  const [routeRes, sc] = await Promise.all([
    sb.from("routes").select("*").eq("route_id", trip.routeId).maybeSingle(),
    getAllSourcesAndCalendars(),
  ]);

  if (!routeRes.data || !routeRes.data.is_active) return null;
  const route = mapRoute(routeRes.data as Record<string, unknown>);
  const calendar =
    sc.calendars.get(trip.calendarId) ?? Array.from(sc.calendars.values())[0];
  const source =
    sc.sources.get(trip.sourceId) ??
    sc.sources.get(route.sourceId) ??
    Array.from(sc.sources.values())[0];

  const stops = await cloudGetTripStops(trip);
  if (stops.length === 0) return null;

  let effBoardId = boardingStopId;
  const effDestId = destinationStopId ?? stops[stops.length - 1]?.stopId;
  if (!effBoardId && userLat != null && userLng != null) {
    const destIdx = stops.findIndex((s) => s.stopId === effDestId);
    const limitIdx = destIdx > 0 ? destIdx : stops.length - 1;
    let bestD = Infinity;
    for (let i = 0; i < limitIdx; i++) {
      const st = stops[i].stop;
      if (st.lat != null && st.lng != null) {
        const d = haversineDistanceKm(userLat, userLng, st.lat, st.lng);
        if (d < bestD) {
          bestD = d;
          effBoardId = st.stopId;
        }
      }
    }
  }
  effBoardId = effBoardId ?? stops[0].stopId;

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
    scheduleValidationErrors: [],
  });
  const boardingArrival = calculateBoardingStopArrival({
    stops,
    boardingStopId: effBoardId,
    destinationStopId: effDestId,
    serviceDate,
    referenceNow,
    reliability,
    progress,
    scheduleValidationErrors: [],
  });

  const detail: TripDetailResponse = {
    trip,
    route,
    calendar,
    serviceDate,
    referenceTime: referenceNow.toISOString(),
    stops,
    reliability,
    progress,
    boardingArrival,
    scheduleValidationErrors: [],
  };

  if (effBoardId && effDestId) {
    detail.instructions = buildCommuterInstructions({
      detail,
      boardingStopId: effBoardId,
      destinationStopId: effDestId,
      userLat,
      userLng,
    });
  }

  return detail;
}

interface QuickBusCloudInput {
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
}

function validateCloudQuickBusInput(input: QuickBusCloudInput) {
  const routeCode = input.routeCode.trim().toUpperCase();
  const district = input.district.trim();
  const originName = input.originName.trim();
  const destinationName = input.destinationName.trim();
  const operator = input.operator.trim() || `TNSTC (${district})`;

  const rawDeps = input.departureTimesText
    .split(/[,\s;]+/)
    .map((s) => s.trim())
    .filter((s) => /^\d{1,2}:\d{2}$/.test(s));
  const departures = Array.from(new Set(rawDeps)).sort();
  if (!routeCode || !district || !originName || !destinationName || departures.length === 0) {
    return {
      ok: false as const,
      errors: ["Provide bus number, district, origin, destination, and valid HH:MM departure times."],
    };
  }

  return {
    ok: true as const,
    routeCode,
    district,
    originName,
    destinationName,
    operator,
    departures,
    defaultHop: Math.max(4, Math.min(60, input.minutesPerHop ?? 12)),
  };
}

async function resolveOrCreateCloudQuickStops(
  sb: ReturnType<typeof getClient>,
  stopNames: string[],
  district: string
): Promise<
  | { ok: true; resolvedStops: StopLocation[]; stopsCreated: StopLocation[] }
  | { ok: false; errors: string[] }
> {
  const resolvedStops: StopLocation[] = [];
  const stopsCreated: StopLocation[] = [];

  for (let i = 0; i < stopNames.length; i++) {
    const sname = stopNames[i];
    const existing = (await cloudSearchStops(sname, 8, district)).find(
      (s) => s.name.toLowerCase() === sname.toLowerCase()
    );
    if (existing) {
      resolvedStops.push(existing);
      continue;
    }

    const geo = await geocodeStopLocation(sname, district);
    const distAnchor = (await cloudSearchStops("", 3, district))[0];
    const lat = geo?.lat ?? Number(((distAnchor?.lat ?? 11.1271) + i * 0.008).toFixed(6));
    const lng = geo?.lng ?? Number(((distAnchor?.lng ?? 78.6569) + i * 0.008).toFixed(6));
    const stopId = `ADM-STP-${district.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${sname.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 20)}-${Date.now().toString(36).slice(-4)}${i}`.toUpperCase();

    const newStop: StopLocation = {
      stopId,
      name: sname,
      town: sname,
      district,
      aliases: [sname, district],
      landmark: /bus\s*stand/i.test(sname) ? "Bus Stand" : `${district} Bus Stop`,
      lat,
      lng,
      isActive: true,
    };

    const { error } = await sb.from("stops").upsert({
      stop_id: newStop.stopId,
      name: newStop.name,
      town: newStop.town,
      district: newStop.district,
      aliases_json: newStop.aliases,
      landmark: newStop.landmark ?? null,
      lat: newStop.lat,
      lng: newStop.lng,
      is_active: true,
    });
    if (error) return { ok: false as const, errors: [error.message] };

    stopsCreated.push(newStop);
    resolvedStops.push(newStop);
  }

  return { ok: true as const, resolvedStops, stopsCreated };
}

async function insertCloudRouteTrips(
  sb: ReturnType<typeof getClient>,
  routeId: string,
  routeCode: string,
  destinationName: string,
  departures: string[],
  resolvedStops: StopLocation[],
  defaultHop: number,
  nowIso: string,
  isActive = true
): Promise<
  | { ok: true; createdTrips: BusTrip[]; firstTripStops: TripStopWithMeta[] }
  | { ok: false; errors: string[] }
> {
  const cumMins = [0];
  for (let i = 1; i < resolvedStops.length; i++) {
    const prev = resolvedStops[i - 1];
    const curr = resolvedStops[i];
    let leg = defaultHop;
    if (prev.lat != null && prev.lng != null && curr.lat != null && curr.lng != null) {
      const km = haversineDistanceKm(prev.lat, prev.lng, curr.lat, curr.lng);
      if (km >= 0.3 && km <= 120) leg = Math.max(4, Math.round((km / 30) * 60));
    }
    cumMins.push(cumMins[i - 1] + leg);
  }

  const createdTrips: BusTrip[] = [];
  let firstTripStops: TripStopWithMeta[] = [];

  for (let i = 0; i < departures.length; i++) {
    const dep = departures[i];
    const endTime = addMinutesToHhMm(dep, cumMins[cumMins.length - 1]);
    const tripId = `ADM-TRP-${routeCode}-${dep.replace(":", "")}-${Date.now().toString(36).slice(-4)}${i}`.toUpperCase();

    const trip: BusTrip = {
      tripId,
      routeId,
      calendarId: "CAL-DAILY",
      headsign: destinationName,
      departureTime: dep,
      arrivalTime: endTime.hhmm,
      crossesMidnight: endTime.dayOffset > 0,
      sourceId: "SRC-RTC-OFFICIAL",
      updatedAt: nowIso,
      isActive,
      conflictingSourceNote: null,
    };

    const { error: tErr } = await sb.from("trips").insert({
      trip_id: trip.tripId,
      route_id: trip.routeId,
      calendar_id: trip.calendarId,
      headsign: trip.headsign,
      departure_time: trip.departureTime,
      arrival_time: trip.arrivalTime,
      crosses_midnight: trip.crossesMidnight,
      source_id: trip.sourceId,
      updated_at: trip.updatedAt,
      is_active: isActive,
    });
    if (tErr) return { ok: false as const, errors: [tErr.message] };

    const tsRows = resolvedStops.map((st, idx) => {
      const t = addMinutesToHhMm(dep, cumMins[idx]);
      return {
        trip_id: trip.tripId,
        stop_id: st.stopId,
        stop_sequence: idx + 1,
        scheduled_arrival: t.hhmm,
        scheduled_departure: t.hhmm,
        day_offset: t.dayOffset,
        timing_reliable: true,
      };
    });
    const { error: tsErr } = await sb.from("trip_stops").insert(tsRows);
    if (tsErr) return { ok: false as const, errors: [tsErr.message] };

    createdTrips.push(trip);
    if (firstTripStops.length === 0) {
      firstTripStops = resolvedStops.map((st, idx) => ({
        tripId: trip.tripId,
        stopId: st.stopId,
        stopSequence: idx + 1,
        scheduledArrival: tsRows[idx].scheduled_arrival,
        scheduledDeparture: tsRows[idx].scheduled_departure,
        dayOffset: tsRows[idx].day_offset,
        timingReliable: true,
        stop: st,
      }));
    }
  }

  return { ok: true as const, createdTrips, firstTripStops };
}

export async function cloudQuickCreateBus(input: QuickBusCloudInput) {
  const sb = getClient();
  const parsed = validateCloudQuickBusInput(input);
  if (!parsed.ok) return parsed;

  const stopNames = extractQuickBusStopNames(input);
  const stopRes = await resolveOrCreateCloudQuickStops(sb, stopNames, parsed.district);
  if (!stopRes.ok) return stopRes;

  const nowIso = new Date().toISOString();
  const routeId = `ADM-RTE-${parsed.routeCode.replace(/[^A-Z0-9]+/g, "-")}-${Date.now().toString(36).slice(-5)}`.toUpperCase();
  const route: BusRoute = {
    routeId,
    routeCode: parsed.routeCode,
    name: `${parsed.originName} - ${parsed.destinationName}`,
    operator: parsed.operator,
    serviceType: input.serviceType || "Ordinary",
    directionLabel: `${parsed.originName} - ${parsed.destinationName}`,
    isActive: true,
    sourceId: "SRC-RTC-OFFICIAL",
    updatedAt: nowIso,
    version: 1,
  };

  const { error: rErr } = await sb.from("routes").insert({
    route_id: route.routeId,
    route_code: route.routeCode,
    name: route.name,
    operator: route.operator,
    service_type: route.serviceType,
    direction_label: route.directionLabel,
    is_active: true,
    source_id: route.sourceId,
    updated_at: route.updatedAt,
    version: 1,
  });
  if (rErr) return { ok: false as const, errors: [rErr.message] };

  const tripRes = await insertCloudRouteTrips(
    sb,
    routeId,
    parsed.routeCode,
    parsed.destinationName,
    parsed.departures,
    stopRes.resolvedStops,
    parsed.defaultHop,
    nowIso,
    true
  );
  if (!tripRes.ok) return tripRes;

  return {
    ok: true as const,
    stopsCreated: stopRes.stopsCreated,
    route,
    trips: tripRes.createdTrips,
    firstTripStops: tripRes.firstTripStops,
  };
}

export async function cloudUpdateRouteAndSchedule(
  input: QuickBusCloudInput & { routeId: string; isActive?: boolean }
) {
  const sb = getClient();
  const routeId = input.routeId.trim();
  if (!routeId) {
    return { ok: false as const, errors: ["Missing routeId."] };
  }

  const parsed = validateCloudQuickBusInput(input);
  if (!parsed.ok) return parsed;

  const { data: existingRow, error: lookupErr } = await sb
    .from("routes")
    .select("*")
    .eq("route_id", routeId)
    .maybeSingle();
  if (lookupErr) return { ok: false as const, errors: [lookupErr.message] };
  if (!existingRow) {
    return { ok: false as const, errors: ["Route not found in Supabase."] };
  }

  const stopNames = extractQuickBusStopNames(input);
  const stopRes = await resolveOrCreateCloudQuickStops(sb, stopNames, parsed.district);
  if (!stopRes.ok) return stopRes;

  const nowIso = new Date().toISOString();
  const existingObj = existingRow as Record<string, unknown>;
  const nextActive = input.isActive ?? Boolean(existingObj.is_active);
  const nextVersion =
    (typeof existingObj.version === "number" ? existingObj.version : 1) + 1;

  const route: BusRoute = {
    routeId,
    routeCode: parsed.routeCode,
    name: `${parsed.originName} - ${parsed.destinationName}`,
    operator: parsed.operator,
    serviceType: input.serviceType || "Ordinary",
    directionLabel: `${parsed.originName} - ${parsed.destinationName}`,
    isActive: nextActive,
    sourceId:
      typeof existingObj.source_id === "string"
        ? existingObj.source_id
        : "SRC-RTC-OFFICIAL",
    updatedAt: nowIso,
    version: nextVersion,
  };

  const { error: uErr } = await sb
    .from("routes")
    .update({
      route_code: route.routeCode,
      name: route.name,
      operator: route.operator,
      service_type: route.serviceType,
      direction_label: route.directionLabel,
      is_active: route.isActive,
      updated_at: route.updatedAt,
      version: route.version,
    })
    .eq("route_id", routeId);
  if (uErr) return { ok: false as const, errors: [uErr.message] };

  const { data: oldTrips } = await sb
    .from("trips")
    .select("trip_id")
    .eq("route_id", routeId);
  const oldTripIds = (oldTrips ?? [])
    .map((row) => {
      const id = (row as { trip_id?: unknown }).trip_id;
      return typeof id === "string" ? id : "";
    })
    .filter(Boolean);

  for (let i = 0; i < oldTripIds.length; i += 200) {
    await sb
      .from("trip_stops")
      .delete()
      .in("trip_id", oldTripIds.slice(i, i + 200));
  }
  const { error: delErr } = await sb.from("trips").delete().eq("route_id", routeId);
  if (delErr) return { ok: false as const, errors: [delErr.message] };

  const tripRes = await insertCloudRouteTrips(
    sb,
    routeId,
    parsed.routeCode,
    parsed.destinationName,
    parsed.departures,
    stopRes.resolvedStops,
    parsed.defaultHop,
    nowIso,
    route.isActive
  );
  if (!tripRes.ok) return tripRes;

  return {
    ok: true as const,
    stopsCreated: stopRes.stopsCreated,
    route,
    trips: tripRes.createdTrips,
    firstTripStops: tripRes.firstTripStops,
  };
}

export async function cloudGetOverview(q = "") {
  const sb = getClient();
  const cleanQ = q.trim();

  let rReq = sb.from("routes").select("*").order("updated_at", { ascending: false }).limit(100);
  if (cleanQ) {
    rReq = rReq.or(`route_code.ilike.%${cleanQ}%,name.ilike.%${cleanQ}%,operator.ilike.%${cleanQ}%`);
  }
  let tReq = sb.from("trips").select("*").order("updated_at", { ascending: false }).limit(50);
  if (cleanQ) {
    tReq = tReq.or(`headsign.ilike.%${cleanQ}%,trip_id.ilike.%${cleanQ}%`);
  }

  const [
    rRes,
    tRes,
    stops,
    sc,
    repRes,
    audRes,
    cStops,
    cRoutes,
    cTrips,
    cPend,
    cTotRep,
  ] = await Promise.all([
    rReq,
    tReq,
    cloudSearchStops(cleanQ, 100),
    getAllSourcesAndCalendars(),
    sb
      .from("bus_reports")
      .select("*")
      .neq("status", "deleted")
      .order("created_at", { ascending: false })
      .limit(150),
    sb.from("audit_log").select("*").order("created_at", { ascending: false }).limit(60),
    sb.from("stops").select("stop_id", { count: "exact", head: true }),
    sb.from("routes").select("route_id", { count: "exact", head: true }),
    sb.from("trips").select("trip_id", { count: "exact", head: true }),
    sb.from("bus_reports").select("report_id", { count: "exact", head: true }).eq("status", "pending"),
    sb.from("bus_reports").select("report_id", { count: "exact", head: true }).neq("status", "deleted"),
  ]);

  return {
    routes: (rRes.data ?? []).map((r) => mapRoute(r as Record<string, unknown>)),
    trips: (tRes.data ?? []).map((t) => ({
      ...mapTrip(t as Record<string, unknown>),
      stops: [],
    })),
    stops,
    calendars: Array.from(sc.calendars.values()),
    sources: Array.from(sc.sources.values()),
    reports: (repRes.data ?? []).map((r) => mapReport(r as Record<string, unknown>)),
    audits: (audRes.data ?? []).map((a: Record<string, unknown>): AuditEntry => ({
      auditId: String(a.audit_id),
      entityType: String(a.entity_type) as AuditEntry["entityType"],
      entityId: String(a.entity_id),
      action: String(a.action) as AuditEntry["action"],
      editor: String(a.editor),
      sourceId: String(a.source_id),
      summary: String(a.summary),
      beforeJson: a.before_json ? String(a.before_json) : null,
      afterJson: a.after_json ? String(a.after_json) : null,
      createdAt: String(a.created_at),
    })),
    stats: {
      stops: cStops.count ?? 0,
      routes: cRoutes.count ?? 0,
      trips: cTrips.count ?? 0,
      tripStops: 0,
      pendingReports: cPend.count ?? 0,
      totalReports: cTotRep.count ?? 0,
    },
  };
}

export async function cloudCreateReport(input: BusReportInput): Promise<BusReport> {
  const sb = getClient();
  const now = new Date().toISOString();
  const reportId = `RPT-${Date.now()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const row = {
    report_id: reportId,
    category: input.category,
    district: input.district.trim(),
    route_id: input.routeId?.trim() || null,
    trip_id: input.tripId?.trim() || null,
    bus_number: input.busNumber?.trim() || null,
    origin_name: input.originName?.trim() || null,
    destination_name: input.destinationName?.trim() || null,
    stops_text: input.stopsText?.trim() || null,
    expected_time: input.expectedTime?.trim() || null,
    reporter_name: input.reporterName?.trim() || "Passenger",
    reporter_note: input.reporterNote.trim(),
    status: "pending",
    admin_note: null,
    admin_user: null,
    created_at: now,
    updated_at: now,
  };
  const { data, error } = await sb.from("bus_reports").insert(row).select("*").single();
  if (error) throw new Error(error.message);
  return mapReport(data as Record<string, unknown>);
}

export async function cloudListReports(
  status: BusReportStatus | "all" = "all",
  limit = 200
): Promise<BusReport[]> {
  const sb = getClient();
  let req = sb
    .from("bus_reports")
    .select("*")
    .neq("status", "deleted")
    .order("created_at", { ascending: false })
    .limit(limit);
  if (status !== "all") {
    req = req.eq("status", status);
  }
  const { data } = await req;
  return (data ?? []).map((r) => mapReport(r as Record<string, unknown>));
}

export async function cloudGetReportById(reportId: string): Promise<BusReport | null> {
  const sb = getClient();
  const { data } = await sb
    .from("bus_reports")
    .select("*")
    .eq("report_id", reportId)
    .maybeSingle();
  return data ? mapReport(data as Record<string, unknown>) : null;
}

export async function cloudUpdateReportStatus(
  reportId: string,
  status: BusReportStatus,
  adminNote: string | null,
  adminUser: string
): Promise<BusReport | null> {
  const sb = getClient();
  const { data } = await sb
    .from("bus_reports")
    .update({
      status,
      admin_note: adminNote?.trim() || null,
      admin_user: adminUser,
      updated_at: new Date().toISOString(),
    })
    .eq("report_id", reportId)
    .select("*")
    .maybeSingle();
  return data ? mapReport(data as Record<string, unknown>) : null;
}

export async function cloudDeleteReport(reportId: string): Promise<boolean> {
  const sb = getClient();
  const { error } = await sb.from("bus_reports").delete().eq("report_id", reportId);
  return !error;
}

export async function cloudGetRouteDetail(routeId: string, includeInactive = false) {
  const sb = getClient();
  const { data: rRow } = await sb
    .from("routes")
    .select("*")
    .eq("route_id", routeId)
    .maybeSingle();
  if (!rRow || (!includeInactive && !rRow.is_active)) return null;
  const route = mapRoute(rRow as Record<string, unknown>);
  let tripQuery = sb
    .from("trips")
    .select("*")
    .eq("route_id", routeId);
  if (!includeInactive) {
    tripQuery = tripQuery.eq("is_active", true);
  }
  const { data: tRows } = await tripQuery
    .order("departure_time", { ascending: true })
    .limit(50);
  const trips = (tRows ?? []).map((r) => mapTrip(r as Record<string, unknown>));
  const sampleStops = trips[0] ? await cloudGetTripStops(trips[0]) : [];
  return { route, trips, sampleStops };
}

export async function cloudSearchRoutes(q: string): Promise<BusRoute[]> {
  const sb = getClient();
  const clean = q.trim();
  let req = sb
    .from("routes")
    .select("*")
    .eq("is_active", true)
    .order("route_code", { ascending: true })
    .limit(40);
  if (clean) {
    req = req.or(`route_code.ilike.%${clean}%,name.ilike.%${clean}%,operator.ilike.%${clean}%`);
  }
  const { data } = await req;
  return (data ?? []).map((r) => mapRoute(r as Record<string, unknown>));
}

export async function cloudGetPlatformStats() {
  const sb = getClient();
  const [cStops, cRoutes, cTrips, cPend, cTotRep] = await Promise.all([
    sb.from("stops").select("stop_id", { count: "exact", head: true }),
    sb.from("routes").select("route_id", { count: "exact", head: true }),
    sb.from("trips").select("trip_id", { count: "exact", head: true }),
    sb.from("bus_reports").select("report_id", { count: "exact", head: true }).eq("status", "pending"),
    sb.from("bus_reports").select("report_id", { count: "exact", head: true }).neq("status", "deleted"),
  ]);
  return {
    stops: cStops.count ?? 0,
    routes: cRoutes.count ?? 0,
    trips: cTrips.count ?? 0,
    tripStops: 0,
    pendingReports: cPend.count ?? 0,
    totalReports: cTotRep.count ?? 0,
  };
}

export async function cloudSetRouteActive(routeId: string, isActive: boolean) {
  const sb = getClient();
  const { data, error } = await sb
    .from("routes")
    .update({ is_active: isActive, updated_at: new Date().toISOString() })
    .eq("route_id", routeId)
    .select("*")
    .maybeSingle();
  if (error || !data) return null;
  return mapRoute(data as Record<string, unknown>);
}

export async function cloudCreateStop(input: {
  stopId: string;
  name: string;
  town: string;
  district: string;
  aliases: string[];
  landmark?: string;
  lat?: number | null;
  lng?: number | null;
}) {
  const sb = getClient();
  const geo =
    typeof input.lat === "number" && typeof input.lng === "number"
      ? { lat: input.lat, lng: input.lng }
      : await geocodeStopLocation(input.name, input.district);
  const stop: StopLocation = {
    stopId: input.stopId.trim().toUpperCase(),
    name: input.name.trim(),
    town: input.town.trim(),
    district: input.district.trim(),
    aliases: input.aliases,
    landmark: input.landmark?.trim() || undefined,
    lat: geo?.lat ?? null,
    lng: geo?.lng ?? null,
    isActive: true,
  };
  const { error } = await sb.from("stops").insert({
    stop_id: stop.stopId,
    name: stop.name,
    town: stop.town,
    district: stop.district,
    aliases_json: stop.aliases,
    landmark: stop.landmark ?? null,
    lat: stop.lat,
    lng: stop.lng,
    is_active: true,
  });
  if (error) return { ok: false as const, errors: [error.message] };
  return { ok: true as const, data: stop };
}
