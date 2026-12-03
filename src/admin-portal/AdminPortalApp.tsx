"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Bus,
  CheckCircle2,
  Database,
  ExternalLink,
  Inbox,
  KeyRound,
  LogOut,
  PlusCircle,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  XCircle,
} from "lucide-react";
import { NammaVazhiAdminLogo } from "@/components/BrandLogos";
import type {
  AuditEntry,
  BusReport,
  BusReportStatus,
  BusRoute,
  BusTrip,
  StopLocation,
  TripStopWithMeta,
} from "@/lib/types";

interface AdminSessionInfo {
  loginId: string;
  displayName: string;
  role: string;
}

interface PlatformStats {
  stops: number;
  routes: number;
  trips: number;
  tripStops: number;
  pendingReports: number;
  totalReports: number;
}

interface SupabaseStatusInfo {
  configured: boolean;
  connected: boolean;
  message: string;
  urlPreview: string | null;
  hasServiceRoleKey: boolean;
  hasAnonKey: boolean;
  tableCounts?: Record<string, number>;
}

interface TripRow extends BusTrip {
  stops: TripStopWithMeta[];
}

type AdminTab = "inbox" | "quick_add" | "manage" | "backend";

const TN_DISTRICTS = [
  "Chennai",
  "Ariyalur",
  "Chengalpattu",
  "Coimbatore",
  "Cuddalore",
  "Dharmapuri",
  "Dindigul",
  "Erode",
  "Kallakurichi",
  "Kancheepuram",
  "Kanniyakumari",
  "Karur",
  "Krishnagiri",
  "Madurai",
  "Mayiladuthurai",
  "Nagapattinam",
  "Namakkal",
  "Nilgiris",
  "Perambalur",
  "Pudukkottai",
  "Ramanathapuram",
  "Ranipet",
  "Salem",
  "Sivaganga",
  "Tenkasi",
  "Thanjavur",
  "Theni",
  "Thoothukudi",
  "Tiruchirappalli",
  "Tirunelveli",
  "Tirupattur",
  "Tiruppur",
  "Tiruvallur",
  "Tiruvannamalai",
  "Tiruvarur",
  "Vellore",
  "Villupuram",
  "Virudhunagar",
  "Puducherry",
];

const CATEGORY_LABELS: Record<string, { label: string; color: string }> = {
  bus_not_coming: {
    label: "Bus Not Coming",
    color: "bg-rose-100 text-rose-800 border-rose-200",
  },
  wrong_bus_number: {
    label: "Wrong Bus No.",
    color: "bg-orange-100 text-orange-800 border-orange-200",
  },
  wrong_route_or_stop: {
    label: "Wrong Route / Stop",
    color: "bg-amber-100 text-amber-800 border-amber-200",
  },
  wrong_timing: {
    label: "Wrong Timing",
    color: "bg-sky-100 text-sky-800 border-sky-200",
  },
  new_bus_route: {
    label: "New Bus Suggestion",
    color: "bg-emerald-100 text-emerald-800 border-emerald-200",
  },
};

export function AdminPortalApp() {
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [session, setSession] = useState<AdminSessionInfo | null>(null);

  // Login form state
  const [loginId, setLoginId] = useState("");
  const [password, setPassword] = useState("");
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // Portal state
  const [activeTab, setActiveTab] = useState<AdminTab>("inbox");
  const [loading, setLoading] = useState(false);
  const [banner, setBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const [stats, setStats] = useState<PlatformStats | null>(null);
  const [supabaseInfo, setSupabaseInfo] = useState<SupabaseStatusInfo | null>(
    null
  );
  const [reports, setReports] = useState<BusReport[]>([]);
  const [reportFilter, setReportFilter] = useState<BusReportStatus | "all">(
    "all"
  );
  const [noteDrafts, setNoteDrafts] = useState<Record<string, string>>({});

  const [routes, setRoutes] = useState<BusRoute[]>([]);
  const [trips, setTrips] = useState<TripRow[]>([]);
  const [stops, setStops] = useState<StopLocation[]>([]);
  const [audits, setAudits] = useState<AuditEntry[]>([]);
  const [searchQ, setSearchQ] = useState("");

  // Quick-Add unified bus form state
  const [qbDistrict, setQbDistrict] = useState("Chennai");
  const [qbRouteCode, setQbRouteCode] = useState("");
  const [qbOperator, setQbOperator] = useState("TNSTC");
  const [qbServiceType, setQbServiceType] =
    useState<BusRoute["serviceType"]>("Ordinary");
  const [qbOrigin, setQbOrigin] = useState("");
  const [qbMidStops, setQbMidStops] = useState("");
  const [qbDest, setQbDest] = useState("");
  const [qbDeps, setQbDeps] = useState("06:30, 09:00, 14:30, 18:00");
  const [qbMinsPerHop, setQbMinsPerHop] = useState(12);
  const [qbBusy, setQbBusy] = useState(false);

  // Inline Route Edit modal state
  const [editingRouteId, setEditingRouteId] = useState<string | null>(null);
  const [editLoading, setEditLoading] = useState(false);
  const [editBusy, setEditBusy] = useState(false);
  const [editDistrict, setEditDistrict] = useState("Tamil Nadu");
  const [editRouteCode, setEditRouteCode] = useState("");
  const [editOperator, setEditOperator] = useState("TNSTC");
  const [editServiceType, setEditServiceType] =
    useState<BusRoute["serviceType"]>("Ordinary");
  const [editOrigin, setEditOrigin] = useState("");
  const [editMidStops, setEditMidStops] = useState("");
  const [editDest, setEditDest] = useState("");
  const [editDeps, setEditDeps] = useState("06:30, 09:00, 14:30, 18:00");
  const [editMinsPerHop, setEditMinsPerHop] = useState(12);

  const loadPortalData = useCallback(async (query = "") => {
    setLoading(true);
    try {
      const [ovRes, sbRes] = await Promise.all([
        fetch(`/api/admin/overview${query ? `?q=${encodeURIComponent(query)}` : ""}`),
        fetch("/api/admin/supabase-status"),
      ]);
      if (ovRes.status === 401 || sbRes.status === 401) {
        setSession(null);
        return;
      }
      if (ovRes.ok) {
        const ov = await ovRes.json();
        setRoutes(ov.routes ?? []);
        setTrips(ov.trips ?? []);
        setStops(ov.stops ?? []);
        setAudits(ov.audits ?? []);
        setStats(ov.stats ?? null);
        setReports(ov.reports ?? []);
      }
      if (sbRes.ok) {
        const sb = await sbRes.json();
        setSupabaseInfo(sb.supabase ?? null);
        if (sb.stats) setStats(sb.stats);
      }
    } catch (err) {
      setBanner({ type: "err", text: (err as Error).message });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/admin/auth");
        const json = await res.json();
        if (json.authenticated && json.session) {
          setSession(json.session);
          await loadPortalData();
        }
      } finally {
        setCheckingAuth(false);
      }
    })();
  }, [loadPortalData]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loginId, password }),
      });
      const json = await res.json();
      if (!res.ok) {
        setLoginError(json.error || "Invalid Login ID or Password.");
      } else {
        setSession(json.session);
        setPassword("");
        await loadPortalData();
      }
    } catch (err) {
      setLoginError((err as Error).message);
    } finally {
      setLoginBusy(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/admin/auth", { method: "DELETE" });
    setSession(null);
  }

  async function handleStartEditRoute(routeId: string) {
    setEditLoading(true);
    setEditingRouteId(routeId);
    try {
      const res = await fetch(`/api/admin/routes?routeId=${encodeURIComponent(routeId)}`);
      const json = await res.json();
      if (!res.ok || !json.route) {
        setEditingRouteId(null);
        setBanner({
          type: "err",
          text: json.error || "Could not load route details for editing.",
        });
        return;
      }

      const route = json.route as BusRoute;
      const loadedTrips = (json.trips ?? []) as Array<{ departureTime?: string }>;
      const sampleStops = (json.sampleStops ?? []) as Array<{
        scheduledDeparture?: string | null;
        stop?: { name?: string; district?: string };
      }>;

      const nameParts = route.name.split(/\s+-\s+|\s+to\s+/i);
      const origin = sampleStops[0]?.stop?.name || nameParts[0]?.trim() || "";
      const dest =
        sampleStops.length > 1
          ? sampleStops[sampleStops.length - 1]?.stop?.name || ""
          : nameParts[1]?.trim() || "";
      const mid =
        sampleStops.length > 2
          ? sampleStops
              .slice(1, -1)
              .map((s) => s.stop?.name || "")
              .filter(Boolean)
              .join(", ")
          : "";
      const deps = loadedTrips
        .map((t) => t.departureTime || "")
        .filter(Boolean)
        .join(", ");

      let minsHop = 12;
      const t0 = sampleStops[0]?.scheduledDeparture;
      const t1 = sampleStops[1]?.scheduledDeparture;
      if (t0 && t1 && /^\d{1,2}:\d{2}$/.test(t0) && /^\d{1,2}:\d{2}$/.test(t1)) {
        const [h0, m0] = t0.split(":").map(Number);
        const [h1, m1] = t1.split(":").map(Number);
        let diff = h1 * 60 + m1 - (h0 * 60 + m0);
        if (diff < 0) diff += 1440;
        if (diff >= 4 && diff <= 60) minsHop = diff;
      }

      setEditRouteCode(route.routeCode || "");
      setEditOperator(route.operator || "TNSTC");
      setEditServiceType(route.serviceType || "Ordinary");
      setEditDistrict(sampleStops[0]?.stop?.district || "Tamil Nadu");
      setEditOrigin(origin);
      setEditMidStops(mid);
      setEditDest(dest);
      setEditDeps(deps || "06:30, 09:00, 14:30, 18:00");
      setEditMinsPerHop(minsHop);
    } catch (err) {
      setEditingRouteId(null);
      setBanner({ type: "err", text: (err as Error).message });
    } finally {
      setEditLoading(false);
    }
  }

  async function handleSaveEditRoute(e: React.FormEvent) {
    e.preventDefault();
    if (!editingRouteId) return;
    setEditBusy(true);
    try {
      const res = await fetch("/api/admin/routes", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          routeId: editingRouteId,
          district: editDistrict,
          routeCode: editRouteCode,
          operator: editOperator,
          serviceType: editServiceType,
          originName: editOrigin,
          intermediateStopsText: editMidStops,
          destinationName: editDest,
          departureTimesText: editDeps,
          minutesPerHop: editMinsPerHop,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({
          type: "err",
          text: (json.errors ?? ["Failed to update route."]).join(" "),
        });
      } else {
        setBanner({
          type: "ok",
          text: `Updated Bus ${json.route.routeCode} (${json.route.name}) with ${json.trips.length} trip(s) in backend database & passenger search.`,
        });
        setEditingRouteId(null);
        await loadPortalData(searchQ);
      }
    } catch (err) {
      setBanner({ type: "err", text: (err as Error).message });
    } finally {
      setEditBusy(false);
    }
  }

  async function handleReportAction(
    report: BusReport,
    status: BusReportStatus,
    applyQuickBus = false
  ) {
    setBanner(null);
    const adminNote = noteDrafts[report.reportId] ?? report.adminNote ?? "";
    const res = await fetch("/api/admin/reports", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        reportId: report.reportId,
        status,
        adminNote,
        applyQuickBus,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner({
        type: "err",
        text: Array.isArray(json.errors)
          ? json.errors.join(" ")
          : json.error || "Could not update report.",
      });
      return;
    }
    setBanner({
      type: "ok",
      text: applyQuickBus
        ? `Added Bus ${json.createdService?.route?.routeCode ?? ""} (${json.createdService?.tripCount ?? 1} trips) and marked report Updated.`
        : `Report marked as ${status.toUpperCase()}.`,
    });
    await loadPortalData(searchQ);
  }

  async function handleDeleteReport(reportId: string) {
    const res = await fetch(
      `/api/admin/reports?reportId=${encodeURIComponent(reportId)}`,
      { method: "DELETE" }
    );
    if (!res.ok) {
      setBanner({ type: "err", text: "Failed to delete report." });
      return;
    }
    setBanner({ type: "ok", text: "Report deleted permanently from backend." });
    await loadPortalData(searchQ);
  }

  async function handleQuickCreateBus(e: React.FormEvent) {
    e.preventDefault();
    setQbBusy(true);
    setBanner(null);
    try {
      const res = await fetch("/api/admin/quick-bus", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          district: qbDistrict,
          routeCode: qbRouteCode,
          operator: qbOperator || `TNSTC (${qbDistrict})`,
          serviceType: qbServiceType,
          originName: qbOrigin,
          intermediateStopsText: qbMidStops,
          destinationName: qbDest,
          departureTimesText: qbDeps,
          minutesPerHop: qbMinsPerHop,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBanner({
          type: "err",
          text: Array.isArray(json.errors)
            ? json.errors.join(" ")
            : "Could not publish bus route.",
        });
      } else {
        setBanner({
          type: "ok",
          text: `Published Bus ${json.route.routeCode} (${json.route.name}) with ${json.trips.length} trip(s)! Visible on Passenger search immediately.`,
        });
        setQbRouteCode("");
        setQbOrigin("");
        setQbMidStops("");
        setQbDest("");
        await loadPortalData(searchQ);
      }
    } finally {
      setQbBusy(false);
    }
  }

  async function handleToggleRoute(routeId: string, nextActive: boolean) {
    const res = await fetch("/api/admin/routes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ routeId, isActive: nextActive }),
    });
    if (res.ok) {
      setBanner({
        type: "ok",
        text: `Route ${routeId} ${nextActive ? "enabled" : "disabled"}.`,
      });
      await loadPortalData(searchQ);
    }
  }

  async function handleDeleteRoute(routeId: string, label: string) {
    if (!window.confirm(`Permanently delete route "${label}" and all its trips?`)) {
      return;
    }
    const res = await fetch(
      `/api/admin/routes?routeId=${encodeURIComponent(routeId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setBanner({
        type: "ok",
        text: `Deleted route ${label} permanently from backend.`,
      });
      await loadPortalData(searchQ);
    } else {
      setBanner({ type: "err", text: "Failed to delete route." });
    }
  }

  async function handleDeleteTrip(tripId: string) {
    if (!window.confirm(`Permanently delete trip "${tripId}"?`)) return;
    const res = await fetch(
      `/api/admin/trips?tripId=${encodeURIComponent(tripId)}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setBanner({ type: "ok", text: `Deleted trip ${tripId}.` });
      await loadPortalData(searchQ);
    }
  }

  // Loading auth splash
  if (checkingAuth) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950 text-white">
        <div className="flex flex-col items-center gap-3">
          <NammaVazhiAdminLogo className="h-14 w-14 animate-pulse" />
          <p className="text-xs font-semibold tracking-wider text-slate-300 uppercase">
            Verifying Ops Session...
          </p>
        </div>
      </div>
    );
  }

  // Admin Login Screen
  if (!session) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-gradient-to-br from-slate-950 via-slate-900 to-slate-800 p-4">
        <div className="w-full max-w-md rounded-3xl border border-slate-700/70 bg-slate-900/90 p-7 shadow-2xl backdrop-blur">
          <div className="flex flex-col items-center text-center">
            <NammaVazhiAdminLogo className="h-14 w-14 shadow-lg" />
            <h1 className="mt-4 text-xl font-extrabold tracking-tight text-white">
              Namma Vazhi Ops
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Restricted Transit Control Center · Backend Authentication Required
            </p>
          </div>

          <form onSubmit={handleLogin} className="mt-6 space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Admin Login ID
              </label>
              <input
                type="text"
                autoComplete="username"
                required
                value={loginId}
                onChange={(e) => setLoginId(e.target.value)}
                placeholder="Enter Admin Login ID"
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-300">
                Password
              </label>
              <input
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter Password"
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white placeholder-slate-500 outline-none focus:border-amber-500 focus:ring-1 focus:ring-amber-500"
              />
            </div>

            {loginError && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/40 bg-rose-950/60 px-3 py-2 text-xs text-rose-200">
                <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>{loginError}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loginBusy}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-3 text-sm font-bold text-slate-950 shadow-lg hover:bg-amber-400 disabled:opacity-50 cursor-pointer"
            >
              <KeyRound className="h-4 w-4" />
              <span>{loginBusy ? "Signing in..." : "Sign In to Control Center"}</span>
            </button>
          </form>

          <div className="mt-6 flex items-center justify-between border-t border-slate-800 pt-4 text-xs text-slate-400">
            <Link href="/" className="hover:text-white inline-flex items-center gap-1">
              ← Back to Passenger App
            </Link>
            <span className="inline-flex items-center gap-1 text-emerald-400">
              <ShieldCheck className="h-3.5 w-3.5" /> HTTP-Only Auth
            </span>
          </div>
        </div>
      </div>
    );
  }

  const visibleReports =
    reportFilter === "all"
      ? reports
      : reports.filter((r) => r.status === reportFilter);

  return (
    <div className="fixed inset-0 z-40 overflow-y-auto bg-slate-100 text-slate-900">
      {/* Dedicated Ops Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-slate-950 text-white shadow-sm">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <NammaVazhiAdminLogo className="h-10 w-10 shrink-0" />
            <div>
              <div className="flex items-center gap-2">
                <span className="text-base font-extrabold tracking-tight">
                  Namma Vazhi Ops
                </span>
                <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-300 border border-amber-500/30">
                  Admin Control Center
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                Signed in as <strong className="text-slate-200">{session.loginId}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-semibold ${
                supabaseInfo?.connected
                  ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"
                  : "bg-amber-500/20 text-amber-200 border border-amber-500/30"
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              {supabaseInfo?.connected
                ? "Supabase Connected"
                : "SQLite Active (Supabase Optional)"}
            </span>

            <button
              type="button"
              onClick={() => void loadPortalData(searchQ)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              <span>Refresh</span>
            </button>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>Passenger App</span>
            </Link>

            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-500 cursor-pointer"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      <div className="mx-auto max-w-7xl space-y-5 px-4 py-5">
        {/* Live Metrics Strip */}
        {stats && (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Pending Reports
              </p>
              <p className="mt-1 text-2xl font-extrabold text-amber-600">
                {stats.pendingReports}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Total Reports
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {stats.totalReports}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Routes
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {stats.routes.toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Bus Stops / Stands
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {stats.stops.toLocaleString()}
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs col-span-2 sm:col-span-1">
              <p className="text-[11px] font-semibold uppercase text-slate-500">
                Scheduled Trips
              </p>
              <p className="mt-1 text-2xl font-extrabold text-slate-900">
                {stats.trips.toLocaleString()}
              </p>
            </div>
          </div>
        )}

        {banner && (
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-semibold ${
              banner.type === "ok"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-900"
            }`}
          >
            <span>{banner.text}</span>
            <button
              type="button"
              onClick={() => setBanner(null)}
              className="text-slate-500 hover:text-slate-800"
            >
              ✕
            </button>
          </div>
        )}

        {editingRouteId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-xs">
            <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-slate-200 bg-white p-6 shadow-2xl space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Edit Bus, Route, Stops &amp; Timings
                  </h2>
                  <p className="text-xs text-slate-500">
                    Updates the route, stop sequence, and departure timings in
                    both backend database (SQLite / Supabase) and passenger search.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setEditingRouteId(null)}
                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              {editLoading ? (
                <p className="py-6 text-center text-xs font-semibold text-slate-500">
                  Loading route stops and timings...
                </p>
              ) : (
                <form onSubmit={handleSaveEditRoute} className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                    <div>
                      <label className="text-[11px] font-bold uppercase text-slate-600">
                        Bus Number *
                      </label>
                      <input
                        value={editRouteCode}
                        onChange={(e) => setEditRouteCode(e.target.value)}
                        required
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold uppercase text-slate-600">
                        District *
                      </label>
                      <input
                        value={editDistrict}
                        onChange={(e) => setEditDistrict(e.target.value)}
                        required
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold uppercase text-slate-600">
                        Operator
                      </label>
                      <input
                        value={editOperator}
                        onChange={(e) => setEditOperator(e.target.value)}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold uppercase text-slate-600">
                        Bus Type
                      </label>
                      <select
                        value={editServiceType}
                        onChange={(e) =>
                          setEditServiceType(e.target.value as BusRoute["serviceType"])
                        }
                        className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                      >
                        <option value="Ordinary">Ordinary / Town</option>
                        <option value="Mofussil">Mofussil</option>
                        <option value="Express">Express</option>
                        <option value="Deluxe">Deluxe</option>
                        <option value="AC">AC</option>
                        <option value="Ultra Deluxe">Ultra Deluxe</option>
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="text-[11px] font-bold uppercase text-slate-600">
                        Starting Stop / Origin *
                      </label>
                      <input
                        value={editOrigin}
                        onChange={(e) => setEditOrigin(e.target.value)}
                        required
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold uppercase text-slate-600">
                        Final Destination *
                      </label>
                      <input
                        value={editDest}
                        onChange={(e) => setEditDest(e.target.value)}
                        required
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold uppercase text-slate-600">
                      Intermediate Stops (comma-separated)
                    </label>
                    <input
                      value={editMidStops}
                      onChange={(e) => setEditMidStops(e.target.value)}
                      placeholder="e.g. Kanakkampalayam, Perumanallur"
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="text-[11px] font-bold uppercase text-slate-600">
                        Departure Timings (24h HH:MM, comma-separated) *
                      </label>
                      <input
                        value={editDeps}
                        onChange={(e) => setEditDeps(e.target.value)}
                        required
                        placeholder="06:30, 09:00, 14:30, 18:00"
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold uppercase text-slate-600">
                        Minutes Between Stops
                      </label>
                      <input
                        type="number"
                        min={4}
                        max={60}
                        value={editMinsPerHop}
                        onChange={(e) => setEditMinsPerHop(Number(e.target.value) || 12)}
                        className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs font-semibold focus:border-blue-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setEditingRouteId(null)}
                      className="rounded-xl border border-slate-300 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={editBusy}
                      className="rounded-xl bg-blue-600 px-5 py-2 text-xs font-bold text-white hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                    >
                      {editBusy ? "Saving Changes..." : "Save Changes to Backend"}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              {
                id: "inbox",
                label: `Passenger Reports (${stats?.pendingReports ?? 0} Pending)`,
                icon: Inbox,
              },
              { id: "quick_add", label: "Easy Add Bus & Route", icon: PlusCircle },
              { id: "manage", label: "Manage / Edit Routes", icon: Bus },
              { id: "backend", label: "Supabase & Audit Log", icon: Database },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-bold transition cursor-pointer ${
                  active
                    ? "bg-slate-900 text-white shadow-sm"
                    : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        {/* TAB 1: PASSENGER REPORTS INBOX */}
        {activeTab === "inbox" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div>
                <h2 className="text-sm font-bold text-slate-900">
                  Passenger Feedback &amp; New Bus Requests
                </h2>
                <p className="text-xs text-slate-500">
                  Review reports anytime — mark as <strong>Updated</strong>,{" "}
                  <strong>Wrong</strong>, approve new bus routes in 1 click, or{" "}
                  <strong>Delete</strong> from backend.
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                {(["all", "pending", "updated", "wrong"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setReportFilter(st)}
                    className={`rounded-full px-3 py-1 text-xs font-bold capitalize cursor-pointer ${
                      reportFilter === st
                        ? "bg-blue-600 text-white"
                        : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {visibleReports.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                No reports matching this filter yet. Commuter reports submitted from
                the Passenger App appear here immediately.
              </div>
            ) : (
              <div className="space-y-3">
                {visibleReports.map((r) => {
                  const cat = CATEGORY_LABELS[r.category] ?? {
                    label: r.category,
                    color: "bg-slate-100 text-slate-800 border-slate-200",
                  };
                  const canApproveBus = Boolean(r.originName && r.destinationName);
                  return (
                    <div
                      key={r.reportId}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${cat.color}`}
                          >
                            {cat.label}
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                              r.status === "updated"
                                ? "bg-emerald-100 text-emerald-800"
                                : r.status === "wrong"
                                  ? "bg-rose-100 text-rose-800"
                                  : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {r.status}
                          </span>
                          <span className="text-xs font-bold text-slate-800">
                            {r.district} Dist.
                          </span>
                          {r.busNumber && (
                            <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-xs font-extrabold text-white">
                              Bus {r.busNumber}
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {new Date(r.createdAt).toLocaleString()} · by {r.reporterName}
                        </span>
                      </div>

                      {(r.originName || r.destinationName || r.stopsText || r.expectedTime) && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-xs">
                          <div>
                            <span className="text-slate-400 font-semibold">Route: </span>
                            <strong className="text-slate-800">
                              {r.originName || "?"} → {r.destinationName || "?"}
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-400 font-semibold">Timings: </span>
                            <strong className="font-mono text-slate-800">
                              {r.expectedTime || "—"}
                            </strong>
                          </div>
                          <div>
                            <span className="text-slate-400 font-semibold">Stops: </span>
                            <span className="text-slate-700">{r.stopsText || "—"}</span>
                          </div>
                        </div>
                      )}

                      <p className="text-xs leading-relaxed text-slate-700">
                        {r.reporterNote}
                      </p>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={noteDrafts[r.reportId] ?? r.adminNote ?? ""}
                          onChange={(e) =>
                            setNoteDrafts((prev) => ({
                              ...prev,
                              [r.reportId]: e.target.value,
                            }))
                          }
                          placeholder="Admin response / verification note..."
                          className="min-w-[220px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs outline-none focus:border-blue-500 focus:bg-white"
                        />

                        {canApproveBus && r.status !== "updated" && (
                          <button
                            type="button"
                            onClick={() =>
                              void handleReportAction(r, "updated", true)
                            }
                            className="inline-flex items-center gap-1 rounded-xl bg-blue-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-700 cursor-pointer"
                          >
                            <PlusCircle className="h-3.5 w-3.5" />
                            <span>Add Bus &amp; Mark Updated</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={() => void handleReportAction(r, "updated")}
                          className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Mark Updated</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleReportAction(r, "wrong")}
                          className="inline-flex items-center gap-1 rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-amber-700 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          <span>Mark Wrong</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void handleDeleteReport(r.reportId)}
                          className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Delete</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: EASY ONE-FORM BUS / ROUTE / TIMING ENTRY */}
        {activeTab === "quick_add" && (
          <section className="rounded-3xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="text-base font-extrabold text-slate-900">
              Publish New Bus, Route &amp; Timings (Single Form)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Auto-resolves existing stops (or adds missing village/town stops) and
              creates live searchable departures immediately.
            </p>

            <form
              onSubmit={handleQuickCreateBus}
              className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2"
            >
              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  District *
                </label>
                <select
                  value={qbDistrict}
                  onChange={(e) => setQbDistrict(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium outline-none focus:border-blue-500 focus:bg-white"
                >
                  {TN_DISTRICTS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Bus Number / Route Code *
                </label>
                <input
                  type="text"
                  required
                  value={qbRouteCode}
                  onChange={(e) => setQbRouteCode(e.target.value)}
                  placeholder="e.g., 21G, 10A, S44"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Operator
                </label>
                <input
                  type="text"
                  value={qbOperator}
                  onChange={(e) => setQbOperator(e.target.value)}
                  placeholder="MTC Chennai / TNSTC Coimbatore / SETC"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Service Type
                </label>
                <select
                  value={qbServiceType}
                  onChange={(e) =>
                    setQbServiceType(e.target.value as BusRoute["serviceType"])
                  }
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
                >
                  <option value="Ordinary">Ordinary</option>
                  <option value="Express">Express</option>
                  <option value="Semi-Deluxe">Semi-Deluxe</option>
                  <option value="Night Regional">Night Regional</option>
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  From Bus Stand / Starting Stop *
                </label>
                <input
                  type="text"
                  required
                  value={qbOrigin}
                  onChange={(e) => setQbOrigin(e.target.value)}
                  placeholder="e.g., Perumanallur"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  To Bus Stand / Final Stop *
                </label>
                <input
                  type="text"
                  required
                  value={qbDest}
                  onChange={(e) => setQbDest(e.target.value)}
                  placeholder="e.g., Tiruppur Old Bus Stand"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Stops in Between (comma-separated, in travel order)
                </label>
                <input
                  type="text"
                  value={qbMidStops}
                  onChange={(e) => setQbMidStops(e.target.value)}
                  placeholder="e.g., Pandian Nagar, Pooluvapatti, New Bus Stand"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Departure Times (24h HH:MM, comma-separated) *
                </label>
                <input
                  type="text"
                  required
                  value={qbDeps}
                  onChange={(e) => setQbDeps(e.target.value)}
                  placeholder="06:30, 08:15, 11:00, 17:45"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-mono outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold text-slate-700">
                  Approx. Minutes Between Stops
                </label>
                <input
                  type="number"
                  min={4}
                  max={60}
                  value={qbMinsPerHop}
                  onChange={(e) => setQbMinsPerHop(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>

              <div className="sm:col-span-2 flex justify-end pt-2">
                <button
                  type="submit"
                  disabled={qbBusy}
                  className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-50 cursor-pointer"
                >
                  <PlusCircle className="h-4 w-4" />
                  <span>{qbBusy ? "Publishing..." : "Publish Bus Service Live"}</span>
                </button>
              </div>
            </form>
          </section>
        )}

        {/* TAB 3: SEARCH, TOGGLE OR DELETE ROUTES & TRIPS */}
        {activeTab === "manage" && (
          <section className="space-y-4">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void loadPortalData(searchQ);
              }}
              className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-3"
            >
              <div className="relative flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchQ}
                  onChange={(e) => setSearchQ(e.target.value)}
                  placeholder="Search routes, bus numbers, stops or headsigns..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-blue-500 focus:bg-white"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
              >
                Search Backend
              </button>
            </form>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Routes ({routes.length} shown)
                </h3>
                <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                  {routes.map((r) => (
                    <div
                      key={r.routeId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="rounded-md bg-blue-600 px-2 py-0.5 text-xs font-extrabold text-white">
                            {r.routeCode}
                          </span>
                          <span className="truncate text-xs font-bold text-slate-900">
                            {r.name}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          {r.operator} · {r.serviceType} · {r.routeId}
                        </p>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleStartEditRoute(r.routeId)}
                          className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                          title="Edit Bus No., Route, Stops & Timings"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            className="h-3 w-3"
                            aria-hidden="true"
                          >
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                          <span>Edit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void handleToggleRoute(r.routeId, !r.isActive)
                          }
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold cursor-pointer ${
                            r.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-600"
                          }`}
                        >
                          {r.isActive ? "Active" : "Inactive"}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteRoute(r.routeId, r.name)}
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 cursor-pointer"
                          title="Delete Route Permanently"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-4">
                <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
                  Trips &amp; Timings ({trips.length} shown · {stops.length} stops matched)
                </h3>
                <div className="space-y-2 max-h-[500px] overflow-y-auto pr-1">
                  {trips.map((t) => (
                    <div
                      key={t.tripId}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50 p-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-blue-700">
                            {t.departureTime} → {t.arrivalTime}
                          </span>
                          <span className="truncate text-xs font-bold text-slate-900">
                            {t.headsign}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-[11px] text-slate-500">
                          {t.stops?.length ?? 0} stops · {t.tripId}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleStartEditRoute(t.routeId)}
                          className="rounded-lg border border-blue-200 bg-blue-50 px-2 py-1 text-[11px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                          title="Edit Bus Route, Stops & Timings"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteTrip(t.tripId)}
                          className="rounded-lg border border-rose-200 bg-rose-50 p-1.5 text-rose-700 hover:bg-rose-100 cursor-pointer"
                          title="Delete Trip Permanently"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: SUPABASE & AUDIT LOG */}
        {activeTab === "backend" && (
          <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
              <h3 className="text-sm font-bold text-slate-900">
                Supabase Postgres Cloud Backend Status
              </h3>
              <p className="text-xs text-slate-600">
                {supabaseInfo?.message || "Checking configuration..."}
              </p>

              <div className="rounded-xl bg-slate-50 p-3.5 text-xs space-y-1.5">
                <div>
                  <strong>SQL Schema File:</strong>{" "}
                  <code className="text-blue-700">supabase/schema.sql</code>
                </div>
                <div>
                  <strong>Environment Variables:</strong>{" "}
                  <code className="text-blue-700">NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
                  <code className="text-blue-700">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>,{" "}
                  <code className="text-blue-700">SUPABASE_SERVICE_ROLE_KEY</code>
                </div>
                <div>
                  <strong>Full Sync Command:</strong>{" "}
                  <code className="text-blue-700">node scripts/sync-to-supabase.mjs</code>
                </div>
                {supabaseInfo?.tableCounts && (
                  <div className="pt-1 font-mono text-emerald-700">
                    Cloud Counts: {JSON.stringify(supabaseInfo.tableCounts)}
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h3 className="mb-3 text-sm font-bold text-slate-900">
                Recent Admin &amp; System Audit Log ({audits.length})
              </h3>
              <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
                {audits.map((a) => (
                  <div
                    key={a.auditId}
                    className="rounded-xl border border-slate-100 bg-slate-50 px-3 py-2 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase text-slate-800">
                        {a.action} · {a.entityType} ({a.entityId})
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {new Date(a.createdAt).toLocaleString()}
                      </span>
                    </div>
                    <p className="mt-0.5 text-slate-600">{a.summary}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
