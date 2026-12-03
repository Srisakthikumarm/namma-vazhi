import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { BusReport, BusRoute, BusTrip, StopLocation, TripStopWithMeta } from "./types";

let cachedAdminClient: SupabaseClient | null | undefined;

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return Boolean(url?.trim() && key?.trim());
}

export function getSupabaseConfigSummary() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL || process.env.SUPABASE_URL || "";
  const hasServiceKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  const hasAnonKey = Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim());
  return {
    configured: isSupabaseConfigured(),
    urlPreview: url ? `${url.slice(0, 32)}...` : null,
    hasServiceRoleKey: hasServiceKey,
    hasAnonKey,
  };
}

export function getSupabaseAdminClient(): SupabaseClient | null {
  if (cachedAdminClient !== undefined) return cachedAdminClient;
  const url = (
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.SUPABASE_URL ||
    ""
  ).trim();
  const key = (
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    ""
  ).trim();
  if (!url || !key) {
    cachedAdminClient = null;
    return null;
  }
  cachedAdminClient = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return cachedAdminClient;
}

export async function testSupabaseConnection(): Promise<{
  connected: boolean;
  message: string;
  tableCounts?: Record<string, number>;
}> {
  const client = getSupabaseAdminClient();
  if (!client) {
    return {
      connected: false,
      message:
        "Supabase keys are not configured yet in .env.local. Running on local SQLite fallback.",
    };
  }
  const hasServiceKey = Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
  try {
    const [stopsRes, routesRes, tripsRes, reportsRes] = await Promise.all([
      client.from("stops").select("stop_id", { count: "exact", head: true }),
      client.from("routes").select("route_id", { count: "exact", head: true }),
      client.from("trips").select("trip_id", { count: "exact", head: true }),
      hasServiceKey
        ? client.from("bus_reports").select("report_id", { count: "exact", head: true })
        : Promise.resolve({ count: null, error: null }),
    ]);
    const err = stopsRes.error || routesRes.error || tripsRes.error || reportsRes.error;
    if (err) {
      return {
        connected: false,
        message: `Supabase reachable, but schema/query error: ${err.message}. Run supabase/schema.sql in Supabase SQL Editor.`,
      };
    }
    return {
      connected: true,
      message: hasServiceKey
        ? "Connected to Supabase Postgres (Full Admin Sync Active)."
        : "Connected to Supabase Postgres (Public Schedule + Report Submit Active). Add SUPABASE_SERVICE_ROLE_KEY in .env.local to enable Admin cloud writes & bulk sync.",
      tableCounts: {
        stops: stopsRes.count ?? 0,
        routes: routesRes.count ?? 0,
        trips: tripsRes.count ?? 0,
        ...(hasServiceKey ? { bus_reports: reportsRes.count ?? 0 } : {}),
      },
    };
  } catch (err) {
    return {
      connected: false,
      message: `Supabase connection error: ${(err as Error).message}`,
    };
  }
}

export async function syncReportToSupabase(report: BusReport): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  try {
    await client.from("bus_reports").upsert(
      {
        report_id: report.reportId,
        category: report.category,
        district: report.district,
        route_id: report.routeId ?? null,
        trip_id: report.tripId ?? null,
        bus_number: report.busNumber ?? null,
        origin_name: report.originName ?? null,
        destination_name: report.destinationName ?? null,
        stops_text: report.stopsText ?? null,
        expected_time: report.expectedTime ?? null,
        reporter_name: report.reporterName,
        reporter_note: report.reporterNote,
        status: report.status,
        admin_note: report.adminNote ?? null,
        admin_user: report.adminUser ?? null,
        created_at: report.createdAt,
        updated_at: report.updatedAt,
      },
      { onConflict: "report_id" }
    );
  } catch {
    // Non-fatal fallback: SQLite remains authoritative offline
  }
}

export async function deleteReportInSupabase(reportId: string): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  try {
    await client.from("bus_reports").delete().eq("report_id", reportId);
  } catch {
    // ignore
  }
}

export async function syncAdminRouteBundleToSupabase(params: {
  stops?: StopLocation[];
  route?: BusRoute;
  trip?: BusTrip;
  tripStops?: TripStopWithMeta[];
}): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  try {
    if (params.stops && params.stops.length > 0) {
      await client.from("stops").upsert(
        params.stops.map((s) => ({
          stop_id: s.stopId,
          name: s.name,
          town: s.town,
          district: s.district,
          aliases_json: s.aliases,
          landmark: s.landmark ?? null,
          lat: s.lat ?? null,
          lng: s.lng ?? null,
          is_active: s.isActive,
        })),
        { onConflict: "stop_id" }
      );
    }
    if (params.route) {
      const r = params.route;
      await client.from("routes").upsert(
        {
          route_id: r.routeId,
          route_code: r.routeCode,
          name: r.name,
          operator: r.operator,
          service_type: r.serviceType,
          direction_label: r.directionLabel,
          is_active: r.isActive,
          source_id: r.sourceId,
          updated_at: r.updatedAt,
          version: r.version,
        },
        { onConflict: "route_id" }
      );
    }
    if (params.trip) {
      const t = params.trip;
      await client.from("trips").upsert(
        {
          trip_id: t.tripId,
          route_id: t.routeId,
          calendar_id: t.calendarId,
          headsign: t.headsign,
          departure_time: t.departureTime,
          arrival_time: t.arrivalTime,
          crosses_midnight: t.crossesMidnight,
          source_id: t.sourceId,
          updated_at: t.updatedAt,
          is_active: t.isActive,
          conflicting_source_note: t.conflictingSourceNote ?? null,
        },
        { onConflict: "trip_id" }
      );
    }
    if (params.trip && params.tripStops && params.tripStops.length > 0) {
      await client.from("trip_stops").delete().eq("trip_id", params.trip.tripId);
      await client.from("trip_stops").insert(
        params.tripStops.map((ts) => ({
          trip_id: ts.tripId,
          stop_id: ts.stopId,
          stop_sequence: ts.stopSequence,
          scheduled_arrival: ts.scheduledArrival ?? null,
          scheduled_departure: ts.scheduledDeparture ?? null,
          day_offset: ts.dayOffset,
          timing_reliable: ts.timingReliable,
        }))
      );
    }
  } catch {
    // Non-fatal
  }
}

export async function deleteRouteOrTripInSupabase(
  entity: "route" | "trip",
  id: string
): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  try {
    if (entity === "route") {
      await client.from("routes").delete().eq("route_id", id);
    } else {
      await client.from("trips").delete().eq("trip_id", id);
    }
  } catch {
    // ignore
  }
}

export async function deleteRouteTripsInSupabase(routeId: string): Promise<void> {
  const client = getSupabaseAdminClient();
  if (!client) return;
  try {
    await client.from("trips").delete().eq("route_id", routeId);
  } catch {
    // ignore
  }
}
