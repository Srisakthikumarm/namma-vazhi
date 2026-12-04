"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  ArrowUpDown,
  Bus,
  Calendar,
  ChevronDown,
  Clock,
  ExternalLink,
  Footprints,
  History,
  Loader2,
  LocateFixed,
  MapPin,
  MessageSquarePlus,
  Navigation,
  Repeat,
  Search,
  X,
} from "lucide-react";
import type {
  BusReportCategory,
  BusRoute,
  BusTrip,
  NearbyDiscoveryResponse,
  RouteSearchResponse,
  SearchServiceMatch,
  StopLocation,
  TransferJourneyMatch,
  TripDetailResponse,
  TripStopWithMeta,
} from "@/lib/types";
import { ReportBusModal } from "./ReportBusModal";
import { StartupSplash } from "./StartupSplash";
import { StatusBadge } from "./StatusBadge";
import { TransitMap } from "./TransitMap";

interface DistrictPreset {
  district: string;
  label: string;
  lat: number;
  lng: number;
}

const ALL_TN_DISTRICTS: DistrictPreset[] = [
  { district: "All Districts", label: "All 38 Districts", lat: 11.1271, lng: 78.6569 },
  { district: "Chennai", label: "Chennai", lat: 13.0827, lng: 80.2707 },
  { district: "Ariyalur", label: "Ariyalur", lat: 11.1401, lng: 79.0786 },
  { district: "Chengalpattu", label: "Chengalpattu", lat: 12.6921, lng: 79.976 },
  { district: "Coimbatore", label: "Coimbatore", lat: 11.0183, lng: 76.9685 },
  { district: "Cuddalore", label: "Cuddalore", lat: 11.748, lng: 79.7714 },
  { district: "Dharmapuri", label: "Dharmapuri", lat: 12.1211, lng: 78.1582 },
  { district: "Dindigul", label: "Dindigul", lat: 10.3624, lng: 77.9695 },
  { district: "Erode", label: "Erode", lat: 11.341, lng: 77.7172 },
  { district: "Kallakurichi", label: "Kallakurichi", lat: 11.7384, lng: 78.9639 },
  { district: "Kancheepuram", label: "Kancheepuram", lat: 12.8342, lng: 79.7036 },
  { district: "Kanniyakumari", label: "Kanniyakumari", lat: 8.1833, lng: 77.4119 },
  { district: "Karur", label: "Karur", lat: 10.9601, lng: 78.0766 },
  { district: "Krishnagiri", label: "Krishnagiri", lat: 12.5186, lng: 78.2137 },
  { district: "Madurai", label: "Madurai", lat: 9.9469, lng: 78.1573 },
  { district: "Mayiladuthurai", label: "Mayiladuthurai", lat: 11.1018, lng: 79.6524 },
  { district: "Nagapattinam", label: "Nagapattinam", lat: 10.7672, lng: 79.8449 },
  { district: "Namakkal", label: "Namakkal", lat: 11.2189, lng: 78.1674 },
  { district: "Nilgiris", label: "Nilgiris (Ooty)", lat: 11.4064, lng: 76.6932 },
  { district: "Perambalur", label: "Perambalur", lat: 11.2342, lng: 78.8807 },
  { district: "Pudukkottai", label: "Pudukkottai", lat: 10.3797, lng: 78.8208 },
  { district: "Ramanathapuram", label: "Ramanathapuram", lat: 9.3639, lng: 78.8395 },
  { district: "Ranipet", label: "Ranipet", lat: 12.9275, lng: 79.333 },
  { district: "Salem", label: "Salem", lat: 11.6741, lng: 78.1338 },
  { district: "Sivaganga", label: "Sivaganga", lat: 9.8477, lng: 78.4836 },
  { district: "Tenkasi", label: "Tenkasi", lat: 8.9594, lng: 77.3161 },
  { district: "Thanjavur", label: "Thanjavur", lat: 10.7528, lng: 79.1103 },
  { district: "Theni", label: "Theni", lat: 10.0104, lng: 77.4768 },
  { district: "Thoothukudi", label: "Thoothukudi", lat: 8.8053, lng: 78.146 },
  { district: "Tiruchirappalli", label: "Tiruchirappalli (Trichy)", lat: 10.7985, lng: 78.6806 },
  { district: "Tirunelveli", label: "Tirunelveli", lat: 8.7024, lng: 77.7438 },
  { district: "Tirupattur", label: "Tirupattur", lat: 12.495, lng: 78.568 },
  { district: "Tiruppur", label: "Tiruppur", lat: 11.1018, lng: 77.349 },
  { district: "Tiruvallur", label: "Tiruvallur", lat: 13.1438, lng: 79.9089 },
  { district: "Tiruvannamalai", label: "Tiruvannamalai", lat: 12.2253, lng: 79.0747 },
  { district: "Tiruvarur", label: "Tiruvarur", lat: 10.7727, lng: 79.6368 },
  { district: "Vellore", label: "Vellore", lat: 12.9349, lng: 79.1394 },
  { district: "Villupuram", label: "Villupuram", lat: 11.9401, lng: 79.4861 },
  { district: "Virudhunagar", label: "Virudhunagar", lat: 9.5851, lng: 77.9579 },
  { district: "Puducherry", label: "Puducherry", lat: 11.9341, lng: 79.8142 },
];

function getOperatorBadgeClass(operator: string): string {
  const op = operator.toLowerCase();
  if (op.includes("mtc") || op.includes("metropolitan")) return "bg-rose-600 text-white";
  if (op.includes("setc") || op.includes("express")) return "bg-indigo-600 text-white";
  if (
    op.includes("ksrtc") ||
    op.includes("apsrtc") ||
    op.includes("karnataka") ||
    op.includes("kerala") ||
    op.includes("andhra")
  ) {
    return "bg-emerald-700 text-white";
  }
  return "bg-blue-600 text-white";
}

function formatStopWithDistrict(stop: StopLocation): string {
  if (!stop.district || stop.district === stop.name) return stop.name;
  return `${stop.name} · ${stop.district}`;
}

const IST_OFFSET_MS = 330 * 60 * 1000;

function toLocalYmd(date: Date): string {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  const y = ist.getUTCFullYear();
  const m = String(ist.getUTCMonth() + 1).padStart(2, "0");
  const d = String(ist.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function parseServiceTimeMs(
  serviceDate: string,
  hhmm: string | null | undefined,
  dayOffset = 0
): number | null {
  if (!hhmm || !/^\d{2}:\d{2}$/.test(hhmm)) return null;
  const dt = new Date(`${serviceDate}T${hhmm}:00+05:30`);
  if (Number.isNaN(dt.getTime())) return null;
  return dt.getTime() + dayOffset * 86_400_000;
}

interface FilteredMatchItem {
  match: SearchServiceMatch;
  isPast: boolean;
}

function classifyAndFilterMatches(
  matches: SearchServiceMatch[],
  travelDate: string,
  useCustomTime: boolean,
  customTime: string,
  realNowMs: number,
  includeHiddenPast = false
): {
  items: FilteredMatchItem[];
  hiddenPastCount: number;
  upcomingFirst: FilteredMatchItem | undefined;
} {
  const todayStr = toLocalYmd(new Date(realNowMs));
  const isToday = travelDate === todayStr;
  const isFutureDate = travelDate > todayStr;
  const chosenMs =
    useCustomTime && customTime
      ? parseServiceTimeMs(travelDate, customTime, 0)
      : null;

  const items: FilteredMatchItem[] = [];
  let hiddenPastCount = 0;

  for (const match of matches) {
    const dep =
      match.originStop.scheduledDeparture ?? match.originStop.scheduledArrival;
    const boardMs = parseServiceTimeMs(
      match.serviceDate,
      dep,
      match.originStop.dayOffset
    );

    if (isFutureDate) {
      if (chosenMs != null && boardMs != null && boardMs < chosenMs) continue;
      items.push({ match, isPast: false });
      continue;
    }

    // Past travelDate (< today)
    if (!isToday) {
      if (chosenMs != null && boardMs != null && boardMs < chosenMs) continue;
      items.push({ match, isPast: true });
      continue;
    }

    // Today
    const isBeforeRealNow = boardMs != null && boardMs < realNowMs;
    if (useCustomTime) {
      if (chosenMs != null && boardMs != null && boardMs < chosenMs) {
        continue;
      }
      items.push({ match, isPast: isBeforeRealNow });
    } else {
      // "Now" mode on Today: hide buses before current clock unless user expands
      if (isBeforeRealNow) {
        hiddenPastCount += 1;
        if (includeHiddenPast) {
          items.push({ match, isPast: true });
        }
      } else {
        items.push({ match, isPast: false });
      }
    }
  }

  const upcomingFirst = items.find((it) => !it.isPast) ?? items[0];
  return { items, hiddenPastCount, upcomingFirst };
}

interface RecentSearchItem {
  origin: string;
  originStopId?: string;
  dest: string;
  destStopId?: string;
  district: string;
}

const RECENT_SEARCHES_KEY = "nv_recent_searches_v1";

interface MobileTransitAppProps {
  defaultDate: string;
  defaultTime: string;
}

export function MobileTransitApp({
  defaultDate,
  defaultTime,
}: MobileTransitAppProps) {
  const router = useRouter();
  const [recentSearches, setRecentSearches] = useState<RecentSearchItem[]>([]);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportPrefill, setReportPrefill] = useState<{
    category: BusReportCategory;
    busNumber: string;
    originName: string;
    destinationName: string;
    routeId: string | null;
    tripId: string | null;
  }>({
    category: "bus_not_coming",
    busNumber: "",
    originName: "",
    destinationName: "",
    routeId: null,
    tripId: null,
  });
  const footerTapRef = useRef(0);
  const footerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(RECENT_SEARCHES_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setRecentSearches(parsed.slice(0, 3));
      }
    } catch {
      // Ignore storage errors in private browsing
    }
  }, []);

  const saveRecentSearch = useCallback((item: RecentSearchItem) => {
    if (!item.origin.trim() || !item.dest.trim()) return;
    setRecentSearches((prev) => {
      const key = `${item.origin.toLowerCase()}::${item.dest.toLowerCase()}`;
      const next = [
        item,
        ...prev.filter((x) => `${x.origin.toLowerCase()}::${x.dest.toLowerCase()}` !== key),
      ].slice(0, 3);
      try {
        window.localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next));
      } catch {
        // Ignore quota errors
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey && e.shiftKey && (e.key === "A" || e.key === "a")) {
        e.preventDefault();
        router.push("/admin-portal");
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [router]);

  const openReportModal = useCallback(
    (prefill?: Partial<typeof reportPrefill>) => {
      setReportPrefill({
        category: prefill?.category ?? "new_bus_route",
        busNumber: prefill?.busNumber ?? "",
        originName: prefill?.originName ?? "",
        destinationName: prefill?.destinationName ?? "",
        routeId: prefill?.routeId ?? null,
        tripId: prefill?.tripId ?? null,
      });
      setReportModalOpen(true);
    },
    []
  );

  // Unified location & GPS state
  const [userLat, setUserLat] = useState<number>(13.0827);
  const [userLng, setUserLng] = useState<number>(80.2707);
  const [selectedDistrict, setSelectedDistrict] = useState<string>("Chennai");
  const [locatingGps, setLocatingGps] = useState(false);
  const [usingLiveLocation, setUsingLiveLocation] = useState(false);
  const [locationNotice, setLocationNotice] = useState<string | null>(null);

  // Date & Reference Clock
  const [travelDate, setTravelDate] = useState<string>(defaultDate);
  const [useCustomTime, setUseCustomTime] = useState<boolean>(false);
  const [customTime, setCustomTime] = useState<string>(defaultTime);
  const [realNowMs, setRealNowMs] = useState<number>(() => Date.now());
  const [showEarlierDeparted, setShowEarlierDeparted] = useState<boolean>(false);

  useEffect(() => {
    setRealNowMs(Date.now());
    const id = setInterval(() => setRealNowMs(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  const getEffectiveRefIso = useCallback((): string | null => {
    const now = new Date();
    const todayStr = toLocalYmd(now);
    if (!useCustomTime) {
      if (travelDate === todayStr) return now.toISOString();
      const dt = new Date(`${travelDate}T00:00:00+05:30`);
      return Number.isNaN(dt.getTime()) ? now.toISOString() : dt.toISOString();
    }
    const chosen = new Date(`${travelDate}T${customTime}:00+05:30`);
    return Number.isNaN(chosen.getTime()) ? null : chosen.toISOString();
  }, [travelDate, useCustomTime, customTime]);

  // Unified From -> To / Bus No inputs
  const [fromQuery, setFromQuery] = useState("");
  const [toQuery, setToQuery] = useState("");
  const [fromStopId, setFromStopId] = useState<string | undefined>(undefined);
  const [toStopId, setToStopId] = useState<string | undefined>(undefined);
  const [fromFocused, setFromFocused] = useState(false);
  const [toFocused, setToFocused] = useState(false);
  const [fromSuggestions, setFromSuggestions] = useState<StopLocation[]>([]);
  const [toStopSuggestions, setToStopSuggestions] = useState<StopLocation[]>([]);
  const [toRouteSuggestions, setToRouteSuggestions] = useState<BusRoute[]>([]);

  // Nearby discovery state (active when To is empty)
  const [nearbyData, setNearbyData] = useState<NearbyDiscoveryResponse | null>(null);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [nearbyError, setNearbyError] = useState<string | null>(null);
  const [selectedStopFilter, setSelectedStopFilter] = useState<string | null>(null);
  const [nearbyBusFilter, setNearbyBusFilter] = useState("");

  // Search From -> To results
  const [searchingTrips, setSearchingTrips] = useState(false);
  const [searchResult, setSearchResult] = useState<RouteSearchResponse | null>(null);
  const [selectedTransfer, setSelectedTransfer] = useState<TransferJourneyMatch | null>(null);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [googleTransitRoutes, setGoogleTransitRoutes] = useState<
    Array<{
      id: string;
      duration: string;
      distanceMeters: number;
      hasWalkingStep: boolean;
      steps: Array<{
        travelMode: string;
        distanceMeters?: number;
        staticDuration?: string;
        instruction?: string;
        lineShortName?: string;
        lineName?: string;
        headsign?: string;
        departureStop?: string;
        arrivalStop?: string;
        departureTime?: string;
        arrivalTime?: string;
        stopCount?: number;
      }>;
    }>
  >([]);

  // Selected Bus Route (if user picked a bus number directly)
  const [selectedRouteInfo, setSelectedRouteInfo] = useState<{
    route: BusRoute;
    trips: BusTrip[];
    sampleStops: TripStopWithMeta[];
  } | null>(null);

  // Selected Trip Detail (Journey Guide + Timeline)
  const [tripDetail, setTripDetail] = useState<TripDetailResponse | null>(null);
  const [loadingTrip, setLoadingTrip] = useState(false);
  const [tripError, setTripError] = useState<string | null>(null);
  const [boardingStopId, setBoardingStopId] = useState<string | undefined>(undefined);
  const [destinationStopId, setDestinationStopId] = useState<string | undefined>(undefined);

  const fetchNearby = useCallback(
    async (
      lat: number,
      lng: number,
      stopFilter: string | null = null,
      updateFromToNearest = false
    ) => {
      setLoadingNearby(true);
      setNearbyError(null);
      try {
        const todayStr = toLocalYmd(new Date());
        const isFullDay = travelDate !== todayStr && !useCustomTime;
        const sp = new URLSearchParams({
          lat: String(lat),
          lng: String(lng),
          radiusKm: "5",
          date: travelDate,
        });
        if (isFullDay) sp.set("fullDay", "1");
        if (stopFilter) sp.set("stopId", stopFilter);
        const refIso = getEffectiveRefIso();
        if (refIso) sp.set("refTime", refIso);

        const res = await fetch(`/api/nearby?${sp.toString()}`);
        if (!res.ok) throw new Error("Unable to load nearby buses.");
        const json: NearbyDiscoveryResponse = await res.json();
        setNearbyData(json);

        if (updateFromToNearest && json.nearbyStops[0]) {
          const ns = json.nearbyStops[0].stop;
          setFromQuery(`My Live Location · ${ns.name}`);
          setFromStopId(ns.stopId);
          setSelectedDistrict(ns.district || "All Districts");
        }
      } catch (err) {
        setNearbyError((err as Error).message);
      } finally {
        setLoadingNearby(false);
      }
    },
    [travelDate, useCustomTime, getEffectiveRefIso]
  );

  const requestGpsLocation = useCallback(
    (onResolved?: (lat: number, lng: number, nearestStop?: StopLocation) => void) => {
      if (typeof navigator === "undefined" || !navigator.geolocation) {
        setLocationNotice("Select a Tamil Nadu district or tap anywhere on the map.");
        return;
      }
      setLocatingGps(true);
      setLocationNotice(null);
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setUserLat(lat);
          setUserLng(lng);
          setUsingLiveLocation(true);
          setSelectedStopFilter(null);
          setLocatingGps(false);

          const sp = new URLSearchParams({
            lat: String(lat),
            lng: String(lng),
            radiusKm: "5",
            date: travelDate,
          });
          const refIso = getEffectiveRefIso();
          if (refIso) sp.set("refTime", refIso);
          try {
            const res = await fetch(`/api/nearby?${sp.toString()}`);
            if (res.ok) {
              const json: NearbyDiscoveryResponse = await res.json();
              setNearbyData(json);
              const ns = json.nearbyStops[0]?.stop;
              if (ns) {
                setFromQuery(`My Live Location · ${ns.name}`);
                setFromStopId(ns.stopId);
                setSelectedDistrict(ns.district || "All Districts");
              } else {
                setFromQuery("My Live Location (GPS)");
                setFromStopId(undefined);
              }
              onResolved?.(lat, lng, ns);
              return;
            }
          } catch {
            // Fallback below
          }
          void fetchNearby(lat, lng, null, true);
          onResolved?.(lat, lng, undefined);
        },
        () => {
          setLocatingGps(false);
          setLocationNotice("Location access denied — select a district or tap the map.");
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    },
    [fetchNearby, travelDate, getEffectiveRefIso]
  );

  useEffect(() => {
    setRealNowMs(Date.now());
    void fetchNearby(userLat, userLng, selectedStopFilter, false);
    if (searchResult && searchResult.travelDate !== travelDate && (toQuery.trim() || toStopId)) {
      void runTripSearch();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [travelDate, useCustomTime, customTime]);

  // From autocomplete strictly filtered to the selected District (unless All Districts)
  useEffect(() => {
    const cleanQ = fromQuery.replace(/^My Live Location\s*·\s*/i, "");
    const t = setTimeout(async () => {
      const sp = new URLSearchParams({ q: cleanQ });
      if (selectedDistrict && selectedDistrict !== "All Districts") {
        sp.set("district", selectedDistrict);
      }
      const res = await fetch(`/api/locations?${sp.toString()}`);
      if (res.ok) {
        const json = await res.json();
        setFromSuggestions(json.stops ?? []);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [fromQuery, selectedDistrict]);

  // To autocomplete: shows selected District stops FIRST, then other districts/interstate; Bus Numbers ONLY when From is at default (empty)
  useEffect(() => {
    const q = toQuery.trim();
    const isFromDefault = !fromQuery.trim() && !fromStopId;
    if (!isFromDefault) {
      setToRouteSuggestions([]);
    }
    const t = setTimeout(async () => {
      const sp = new URLSearchParams({ q });
      if (selectedDistrict && selectedDistrict !== "All Districts") {
        sp.set("preferDistrict", selectedDistrict);
      }
      const [stopRes, routeRes] = await Promise.all([
        fetch(`/api/locations?${sp.toString()}`),
        isFromDefault && q.length >= 1
          ? fetch(`/api/routes?q=${encodeURIComponent(q)}`)
          : Promise.resolve(null),
      ]);
      if (stopRes.ok) {
        const sj = await stopRes.json();
        setToStopSuggestions(sj.stops ?? []);
      }
      if (routeRes && routeRes.ok) {
        const rj = await routeRes.json();
        setToRouteSuggestions((rj.routes ?? []).slice(0, 6));
      } else {
        setToRouteSuggestions([]);
      }
    }, 180);
    return () => clearTimeout(t);
  }, [toQuery, fromQuery, fromStopId, selectedDistrict]);

  const loadTripDetail = useCallback(
    async (
      tripId: string,
      boardId?: string,
      destId?: string,
      serviceDateOverride?: string,
      coordOverride?: { lat: number; lng: number }
    ) => {
      setLoadingTrip(true);
      setTripError(null);
      try {
        const sp = new URLSearchParams({
          date: serviceDateOverride ?? travelDate,
          userLat: String(coordOverride?.lat ?? userLat),
          userLng: String(coordOverride?.lng ?? userLng),
        });
        if (boardId) sp.set("boardingStopId", boardId);
        if (destId) sp.set("destinationStopId", destId);
        const refIso = getEffectiveRefIso();
        if (refIso) sp.set("refTime", refIso);

        const res = await fetch(`/api/trips/${encodeURIComponent(tripId)}?${sp.toString()}`);
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err.error || "Unable to load trip details.");
        }
        const data: TripDetailResponse = await res.json();
        setTripDetail(data);
        setBoardingStopId(
          boardId ?? data.boardingArrival?.stop?.stopId ?? data.stops[0]?.stopId
        );
        setDestinationStopId(destId ?? data.stops[data.stops.length - 1]?.stopId);
      } catch (err) {
        setTripError((err as Error).message);
      } finally {
        setLoadingTrip(false);
      }
    },
    [travelDate, userLat, userLng, getEffectiveRefIso]
  );

  const openBusRouteById = useCallback(
    async (route: BusRoute) => {
      setToQuery(`Bus ${route.routeCode} · ${route.name}`);
      setToFocused(false);
      setSearchResult(null);
      setSearchError(null);
      const res = await fetch(`/api/routes?routeId=${encodeURIComponent(route.routeId)}`);
      if (res.ok) {
        const json = await res.json();
        setSelectedRouteInfo(json);
        if (json.trips?.[0]) {
          await loadTripDetail(json.trips[0].tripId);
        }
      }
    },
    [loadTripDetail]
  );

  const runTripSearch = useCallback(
    async (overrides?: {
      origin?: string;
      dest?: string;
      oId?: string;
      dId?: string;
      live?: boolean;
      lat?: number;
      lng?: number;
    }) => {
      const liveMode = overrides?.live ?? usingLiveLocation;
      const effLat = overrides?.lat ?? userLat;
      const effLng = overrides?.lng ?? userLng;
      const rawOq = (overrides?.origin ?? fromQuery).replace(/^My Live Location\s*·\s*/i, "");
      const oq =
        rawOq.trim() ||
        (selectedDistrict && selectedDistrict !== "All Districts"
          ? selectedDistrict
          : nearbyData?.nearbyStops?.[0]?.stop.name || "");
      const dq = overrides?.dest ?? toQuery;
      const oid = overrides !== undefined ? overrides.oId : fromStopId;
      const did = overrides !== undefined ? overrides.dId : toStopId;

      if (!dq.trim() && !did) {
        setSearchResult(null);
        setSelectedRouteInfo(null);
        setTripDetail(null);
        return;
      }

      if (!oq.trim() && !oid && !liveMode) {
        setSearchError("Select a District or a starting village/town first.");
        return;
      }

      setSearchingTrips(true);
      setSearchError(null);
      setSelectedRouteInfo(null);
      setTripDetail(null);
      setSelectedTransfer(null);
      setGoogleTransitRoutes([]);

      try {
        const currentMs = Date.now();
        setRealNowMs(currentMs);
        setShowEarlierDeparted(false);

        const sp = new URLSearchParams({
          origin: oq,
          destination: dq,
          date: travelDate,
        });
        if (oid) sp.set("originStopId", oid);
        if (did) sp.set("destinationStopId", did);
        if (liveMode) {
          sp.set("liveLocation", "1");
          sp.set("userLat", String(effLat));
          sp.set("userLng", String(effLng));
        }
        const refIso = getEffectiveRefIso();
        if (refIso) sp.set("refTime", refIso);

        const res = await fetch(`/api/search?${sp.toString()}`);
        if (!res.ok) throw new Error("Bus search failed.");
        const data: RouteSearchResponse = await res.json();
        setSearchResult(data);
        if (data.status === "success" && (data.matches.length > 0 || (data.transferMatches?.length ?? 0) > 0)) {
          saveRecentSearch({
            origin: data.originResolved ? formatStopWithDistrict(data.originResolved) : oq,
            originStopId: data.originResolved?.stopId ?? oid,
            dest: data.destinationResolved ? formatStopWithDistrict(data.destinationResolved) : dq,
            destStopId: data.destinationResolved?.stopId ?? did,
            district: selectedDistrict,
          });
        }

        // Fetch Google Transit fallback ONLY if no direct OR transfer bus matched
        if (
          data.status !== "success" ||
          (data.matches.length === 0 && (data.transferMatches?.length ?? 0) === 0)
        ) {
          const gtSp = new URLSearchParams({
            origin: oq.split("·")[0].trim(),
            destination: dq.split("·")[0].trim(),
          });
          if (liveMode) {
            gtSp.set("originLat", String(effLat));
            gtSp.set("originLng", String(effLng));
          } else if (data.originResolved?.lat != null && data.originResolved?.lng != null) {
            gtSp.set("originLat", String(data.originResolved.lat));
            gtSp.set("originLng", String(data.originResolved.lng));
          }
          if (data.destinationResolved?.lat != null && data.destinationResolved?.lng != null) {
            gtSp.set("destLat", String(data.destinationResolved.lat));
            gtSp.set("destLng", String(data.destinationResolved.lng));
          }
          const gtRes = await fetch(`/api/google-transit?${gtSp.toString()}`).catch(() => null);
          if (gtRes && gtRes.ok) {
            const gtJson = await gtRes.json().catch(() => ({}));
            if (gtJson.configured && Array.isArray(gtJson.routes)) {
              setGoogleTransitRoutes(gtJson.routes);
            }
          }
        }

        if (data.status === "success" && data.matches.length > 0) {
          const { upcomingFirst } = classifyAndFilterMatches(
            data.matches,
            travelDate,
            useCustomTime,
            customTime,
            currentMs,
            false
          );
          if (upcomingFirst) {
            const first = upcomingFirst.match;
            await loadTripDetail(
              first.trip.tripId,
              first.originStop.stopId,
              first.destinationStop.stopId,
              first.serviceDate,
              { lat: effLat, lng: effLng }
            );
          } else {
            setTripDetail(null);
          }
        } else if (
          data.status === "success" &&
          data.matches.length === 0 &&
          data.transferMatches &&
          data.transferMatches.length > 0
        ) {
          setTripDetail(null);
          setSelectedTransfer(data.transferMatches[0]);
        }
      } catch (err) {
        setSearchError((err as Error).message);
      } finally {
        setSearchingTrips(false);
      }
    },
    [
      fromQuery,
      toQuery,
      fromStopId,
      toStopId,
      selectedDistrict,
      nearbyData,
      usingLiveLocation,
      userLat,
      userLng,
      travelDate,
      useCustomTime,
      customTime,
      getEffectiveRefIso,
      loadTripDetail,
      saveRecentSearch,
    ]
  );

  const handleMapClick = (lat: number, lng: number) => {
    setUserLat(lat);
    setUserLng(lng);
    setSelectedStopFilter(null);
    setSearchResult(null);
    setSelectedRouteInfo(null);
    setTripDetail(null);
    setToQuery("");
    setToStopId(undefined);
    void fetchNearby(lat, lng, null, true);
  };

  const handleSelectDistrict = (preset: DistrictPreset) => {
    setUserLat(preset.lat);
    setUserLng(preset.lng);
    setSelectedDistrict(preset.district);
    setLocationNotice(null);
    setSelectedStopFilter(null);
    setFromQuery("");
    setFromStopId(undefined);
    setSearchResult(null);
    setSelectedTransfer(null);
    setSelectedRouteInfo(null);
    setTripDetail(null);
    void fetchNearby(preset.lat, preset.lng, null, false);
  };

  const handleClearDestination = () => {
    setToQuery("");
    setToStopId(undefined);
    setSearchResult(null);
    setSelectedTransfer(null);
    setSearchError(null);
    setSelectedRouteInfo(null);
    setTripDetail(null);
    setGoogleTransitRoutes([]);
  };

  const uniqueNearbyStops = useMemo(() => {
    const list = nearbyData?.nearbyStops ?? [];
    const seen = new Set<string>();
    const out: typeof list = [];
    for (const s of list) {
      const key = s.stop.name.trim().toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(s);
      if (out.length >= 8) break;
    }
    return out;
  }, [nearbyData]);

  const filteredNearbyBuses = useMemo(() => {
    const list = nearbyData?.nearbyBuses ?? [];
    const chosenMs =
      useCustomTime && customTime
        ? parseServiceTimeMs(travelDate, customTime, 0)
        : null;
    const q = nearbyBusFilter.trim().toLowerCase();
    return list.filter((b) => {
      if (chosenMs != null) {
        const bMs = parseServiceTimeMs(travelDate, b.scheduledTimeAtStop, 0);
        if (bMs != null && bMs < chosenMs) return false;
      }
      if (!q) return true;
      return (
        b.routeCode.toLowerCase().includes(q) ||
        b.headsign.toLowerCase().includes(q) ||
        b.nearestStop.name.toLowerCase().includes(q)
      );
    });
  }, [nearbyData, nearbyBusFilter, travelDate, useCustomTime, customTime]);

  const filteredMatchesData = useMemo(() => {
    if (!searchResult || searchResult.status !== "success") {
      return { items: [] as FilteredMatchItem[], hiddenPastCount: 0, upcomingFirst: undefined };
    }
    return classifyAndFilterMatches(
      searchResult.matches,
      travelDate,
      useCustomTime,
      customTime,
      realNowMs,
      showEarlierDeparted
    );
  }, [
    searchResult,
    travelDate,
    useCustomTime,
    customTime,
    realNowMs,
    showEarlierDeparted,
  ]);

  const filteredRouteTrips = useMemo(() => {
    if (!selectedRouteInfo) return [] as Array<{ trip: BusTrip; isPast: boolean }>;
    const todayStr = toLocalYmd(new Date(realNowMs));
    const isToday = travelDate === todayStr;
    const isFutureDate = travelDate > todayStr;
    const chosenMs =
      useCustomTime && customTime
        ? parseServiceTimeMs(travelDate, customTime, 0)
        : null;

    const out: Array<{ trip: BusTrip; isPast: boolean }> = [];
    for (const trip of selectedRouteInfo.trips) {
      const tripMs = parseServiceTimeMs(travelDate, trip.departureTime, 0);
      if (isFutureDate) {
        if (chosenMs != null && tripMs != null && tripMs < chosenMs) continue;
        out.push({ trip, isPast: false });
      } else if (!isToday) {
        if (chosenMs != null && tripMs != null && tripMs < chosenMs) continue;
        out.push({ trip, isPast: true });
      } else {
        const isBeforeRealNow = tripMs != null && tripMs < realNowMs;
        if (useCustomTime) {
          if (chosenMs != null && tripMs != null && tripMs < chosenMs) continue;
          out.push({ trip, isPast: isBeforeRealNow });
        } else {
          if (isBeforeRealNow && !showEarlierDeparted) continue;
          out.push({ trip, isPast: isBeforeRealNow });
        }
      }
    }
    return out;
  }, [
    selectedRouteInfo,
    travelDate,
    useCustomTime,
    customTime,
    realNowMs,
    showEarlierDeparted,
  ]);

  useEffect(() => {
    if (searchResult?.status !== "success") return;
    const items = filteredMatchesData.items;
    if (items.length === 0) {
      setTripDetail(null);
      return;
    }
    if (!tripDetail || !items.some((x) => x.match.trip.tripId === tripDetail.trip.tripId)) {
      const target = filteredMatchesData.upcomingFirst?.match;
      if (target) {
        void loadTripDetail(
          target.trip.tripId,
          target.originStop.stopId,
          target.destinationStop.stopId,
          target.serviceDate
        );
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredMatchesData]);

  const estimatedBusPosition = useMemo(() => {
    if (!tripDetail || tripDetail.progress.state !== "Estimated") return null;
    const seg = tripDetail.progress.currentSegment;
    if (!seg) return null;
    const { fromStop, toStop, segmentPercent } = seg;
    if (
      fromStop.stop.lat == null ||
      fromStop.stop.lng == null ||
      toStop.stop.lat == null ||
      toStop.stop.lng == null
    ) {
      return null;
    }
    const r = segmentPercent / 100;
    return {
      lat: fromStop.stop.lat + (toStop.stop.lat - fromStop.stop.lat) * r,
      lng: fromStop.stop.lng + (toStop.stop.lng - fromStop.stop.lng) * r,
      label: tripDetail.progress.explanation,
    };
  }, [tripDetail]);

  return (
    <div className="space-y-2.5 sm:space-y-3">
      <StartupSplash />

      {/* Unified Google Maps / Split Workspace */}
      <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12 items-start">
        {/* MAP FIRST ON MOBILE, STICKY RIGHT ON DESKTOP */}
        <div className="order-1 lg:order-2 lg:col-span-7 lg:sticky lg:top-[64px]">
          <TransitMap
            centerLat={userLat}
            centerLng={userLng}
            radiusKm={nearbyData?.radiusKm ?? 5}
            showRadius={!tripDetail && !selectedTransfer}
            nearbyStops={nearbyData?.nearbyStops ?? []}
            nearbyBuses={nearbyData?.nearbyBuses ?? []}
            selectedStopId={selectedStopFilter}
            routeStops={
              selectedTransfer
                ? selectedTransfer.leg1Stops
                : tripDetail?.stops ?? selectedRouteInfo?.sampleStops ?? []
            }
            secondaryRouteStops={
              selectedTransfer
                ? selectedTransfer.leg2Stops
                : tripDetail?.feederInfo?.stops ?? []
            }
            boardingStopId={
              selectedTransfer
                ? selectedTransfer.leg1.originStop.stopId
                : boardingStopId
            }
            transferStopId={
              selectedTransfer
                ? selectedTransfer.transferStop.stopId
                : tripDetail?.feederInfo?.transferStop.stopId ?? null
            }
            destinationStopId={
              selectedTransfer
                ? selectedTransfer.leg2.destinationStop.stopId
                : destinationStopId
            }
            estimatedBusPosition={selectedTransfer ? null : estimatedBusPosition}
            onMapClick={handleMapClick}
            onStopSelect={(stopId) => {
              setSelectedStopFilter(stopId);
              setSearchResult(null);
              setSelectedTransfer(null);
              setTripDetail(null);
              void fetchNearby(userLat, userLng, stopId, false);
            }}
            onLocateMe={requestGpsLocation}
            heightClass="h-48 sm:h-68 lg:h-[calc(100vh-104px)]"
          />
        </div>

        {/* LEFT RAIL / MOBILE INTERACTION SHEET */}
        <div className="order-2 lg:order-1 lg:col-span-5 space-y-3">
          {/* Unified From -> To / Bus No. Search Card */}
          <section className="rounded-2xl border border-slate-200/90 bg-white p-3 sm:p-3.5 shadow-sm space-y-2.5">
            {/* Row 1: Location Context (Near Me + District) */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => requestGpsLocation()}
                disabled={locatingGps}
                className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-blue-600 px-3 text-xs font-bold text-white shadow-xs hover:bg-blue-700 disabled:opacity-60 cursor-pointer"
              >
                {locatingGps ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" />
                ) : (
                  <LocateFixed className="h-3.5 w-3.5 shrink-0" />
                )}
                <span>Near Me</span>
              </button>

              <select
                aria-label="Select Tamil Nadu District"
                value={selectedDistrict}
                onChange={(e) => {
                  const found = ALL_TN_DISTRICTS.find(
                    (h) => h.district === e.target.value
                  );
                  if (found) handleSelectDistrict(found);
                }}
                className="h-9 min-w-0 flex-1 truncate rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-bold text-slate-800 focus:border-blue-500 focus:bg-white focus:outline-none"
              >
                {ALL_TN_DISTRICTS.map((h) => (
                  <option key={h.district} value={h.district}>
                    {h.label}
                  </option>
                ))}
                {!ALL_TN_DISTRICTS.some((h) => h.district === selectedDistrict) && (
                  <option value={selectedDistrict}>{selectedDistrict}</option>
                )}
              </select>
            </div>

            {/* Row 2: Symmetric Travel Date & Departure Time Controls */}
            <div className="grid grid-cols-2 gap-2">
              <label className="flex h-9 items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 focus-within:border-blue-500 focus-within:bg-white">
                <Calendar className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                <input
                  type="date"
                  aria-label="Travel date"
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  className="w-full min-w-0 bg-transparent text-xs font-semibold text-slate-800 focus:outline-none"
                />
              </label>

              {useCustomTime ? (
                <div className="flex h-9 items-center justify-between gap-1 rounded-xl border border-blue-500 bg-blue-50/70 px-2.5">
                  <Clock className="h-3.5 w-3.5 shrink-0 text-blue-600" />
                  <input
                    type="time"
                    aria-label="Custom departure time"
                    value={customTime}
                    onChange={(e) => setCustomTime(e.target.value)}
                    className="w-full min-w-0 bg-transparent font-mono text-xs font-bold text-blue-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setUseCustomTime(false)}
                    aria-label="Reset to current time"
                    className="rounded-md px-1 text-[10px] font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
                  >
                    Now
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setUseCustomTime(true)}
                  className="flex h-9 items-center justify-between gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold text-slate-700 hover:border-slate-300 hover:bg-slate-100/70 cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                    <Clock className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                    <span>Depart: Now</span>
                  </span>
                  <span className="text-[10px] font-bold text-blue-600">Edit</span>
                </button>
              )}
            </div>

            {locationNotice && (
              <p className="text-[11px] font-medium text-slate-500">{locationNotice}</p>
            )}

            {/* Connected From -> To Route Stack */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runTripSearch();
              }}
              className="space-y-2.5"
            >
              <div className="relative rounded-2xl border border-slate-200 bg-slate-50/70">
                {/* FROM */}
                <div className="relative flex items-center px-3 py-2.5 pr-11 focus-within:rounded-t-2xl focus-within:bg-white">
                  <span className="mr-2.5 h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500 ring-4 ring-emerald-100" />
                  <input
                    type="text"
                    value={fromQuery}
                    onFocus={() => setFromFocused(true)}
                    onBlur={() => setTimeout(() => setFromFocused(false), 180)}
                    onChange={(e) => {
                      setFromQuery(e.target.value);
                      setFromStopId(undefined);
                      setUsingLiveLocation(false);
                    }}
                    placeholder={
                      selectedDistrict === "All Districts"
                        ? "From: Live GPS or starting stop"
                        : `From: Stop in ${selectedDistrict} or GPS`
                    }
                    className="w-full min-w-0 bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                  {fromQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setFromQuery("");
                        setFromStopId(undefined);
                        setUsingLiveLocation(false);
                      }}
                      aria-label="Clear origin"
                      className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {fromFocused && (
                    <ul className="absolute left-0 top-full z-30 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                      <li className="border-b border-slate-100">
                        <button
                          type="button"
                          onMouseDown={() => {
                            setFromFocused(false);
                            requestGpsLocation((lat, lng, ns) => {
                              if (toQuery.trim() || toStopId) {
                                void runTripSearch({
                                  origin: ns?.name ?? "",
                                  oId: ns?.stopId,
                                  dest: toQuery,
                                  dId: toStopId,
                                  live: true,
                                  lat,
                                  lng,
                                });
                              }
                            });
                          }}
                          className="flex w-full items-center justify-between bg-blue-50/70 px-3 py-2.5 text-left text-xs hover:bg-blue-100/80 cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white">
                              <LocateFixed className="h-3.5 w-3.5" />
                            </span>
                            <div className="min-w-0">
                              <div className="font-bold text-blue-900">
                                Use My Live Location (GPS)
                              </div>
                              <div className="truncate text-[11px] text-blue-700">
                                Auto-pick nearest stop &amp; guide you
                              </div>
                            </div>
                          </div>
                          <span className="ml-2 shrink-0 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-bold text-white">
                            GPS
                          </span>
                        </button>
                      </li>
                      {fromSuggestions.map((s) => (
                        <li key={s.stopId}>
                          <button
                            type="button"
                            onMouseDown={() => {
                              setFromQuery(formatStopWithDistrict(s));
                              setFromStopId(s.stopId);
                              setUsingLiveLocation(false);
                              setFromFocused(false);
                              if (s.lat != null && s.lng != null) {
                                setUserLat(s.lat);
                                setUserLng(s.lng);
                                if (s.district) setSelectedDistrict(s.district);
                                void fetchNearby(s.lat, s.lng, s.stopId, false);
                              }
                            }}
                            className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-blue-50 cursor-pointer"
                          >
                            <div className="min-w-0">
                              <div className="truncate font-semibold text-slate-900">
                                {s.name}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {/bus stand|bus station|terminus|terminal|hub|cmbt|kcbt/i.test(
                                  `${s.name} ${s.landmark ?? ""}`
                                )
                                  ? "Bus Stand · "
                                  : "Bus Stop · "}
                                {s.town !== s.district && s.town !== s.name ? `${s.town} · ` : ""}
                                {s.district} Dist.
                              </div>
                            </div>
                            <span className="ml-2 shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                              {s.district}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="mx-3 border-t border-slate-200/80" />

                {/* Floating Swap Button centered cleanly on divider */}
                <button
                  type="button"
                  title="Swap From and To"
                  aria-label="Swap From and To"
                  onClick={() => {
                    const cleanFrom = fromQuery.replace(/^My Live Location\s*·\s*/i, "");
                    setFromQuery(toQuery);
                    setToQuery(cleanFrom);
                    setFromStopId(toStopId);
                    setToStopId(fromStopId);
                    setUsingLiveLocation(false);
                    if (toQuery.trim()) {
                      const parts = toQuery.split("·").map((s) => s.trim());
                      const swappedDist = parts.length > 1 ? parts[1] : "All Districts";
                      setSelectedDistrict(swappedDist);
                    }
                  }}
                  className="absolute right-2.5 top-1/2 z-20 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-xs hover:border-blue-400 hover:text-blue-600 cursor-pointer"
                >
                  <ArrowUpDown className="h-3.5 w-3.5" />
                </button>

                {/* TO (Destination OR Bus Number) */}
                <div className="relative flex items-center px-3 py-2.5 pr-11 focus-within:rounded-b-2xl focus-within:bg-white">
                  <MapPin className="mr-2.5 h-4 w-4 shrink-0 text-rose-500" />
                  <input
                    type="text"
                    value={toQuery}
                    onFocus={() => setToFocused(true)}
                    onBlur={() => setTimeout(() => setToFocused(false), 180)}
                    onChange={(e) => {
                      setToQuery(e.target.value);
                      setToStopId(undefined);
                      if (!e.target.value.trim()) {
                        setSearchResult(null);
                        setSelectedRouteInfo(null);
                      }
                    }}
                    placeholder={
                      !fromQuery.trim() && !fromStopId
                        ? "To: Stop, town or Bus No."
                        : "To: Destination stop or town"
                    }
                    className="w-full min-w-0 bg-transparent text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  />
                  {toQuery && (
                    <button
                      type="button"
                      onClick={handleClearDestination}
                      aria-label="Clear destination"
                      className="rounded-lg p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}

                  {/* Autocomplete: Bus Numbers shown ONLY when From is at District default */}
                  {toFocused &&
                    (toStopSuggestions.length > 0 ||
                      (!fromQuery.trim() && !fromStopId && toRouteSuggestions.length > 0)) && (
                      <div className="absolute left-0 top-full z-30 mt-1 max-h-72 w-full overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-xl">
                        {!fromQuery.trim() && !fromStopId && toRouteSuggestions.length > 0 && (
                          <div className="border-b border-slate-100 pb-1">
                            <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Bus Numbers
                            </div>
                            {toRouteSuggestions.map((r) => (
                              <button
                                key={r.routeId}
                                type="button"
                                onMouseDown={() => void openBusRouteById(r)}
                                className="flex w-full items-center gap-2.5 px-3 py-2 text-left text-xs hover:bg-blue-50 cursor-pointer"
                              >
                                <span
                                  className={`rounded-md px-2 py-0.5 text-[11px] font-extrabold ${getOperatorBadgeClass(
                                    r.operator
                                  )}`}
                                >
                                  {r.routeCode}
                                </span>
                                <span className="truncate font-semibold text-slate-900">
                                  {r.name}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}

                        {toStopSuggestions.length > 0 && (
                          <div>
                            <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                              Bus Stands, Bus Stops &amp; Towns
                            </div>
                            {toStopSuggestions.map((s) => (
                              <button
                                key={s.stopId}
                                type="button"
                                onMouseDown={() => {
                                  const label = formatStopWithDistrict(s);
                                  setToQuery(label);
                                  setToStopId(s.stopId);
                                  setToFocused(false);
                                  void runTripSearch({
                                    origin: fromQuery,
                                    oId: fromStopId,
                                    dest: label,
                                    dId: s.stopId,
                                  });
                                }}
                                className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-blue-50 cursor-pointer"
                              >
                                <div className="min-w-0">
                                  <div className="truncate font-semibold text-slate-900">
                                    {s.name}
                                  </div>
                                  <div className="text-[11px] text-slate-500">
                                    {/bus stand|bus station|terminus|terminal|hub|cmbt|kcbt/i.test(
                                      `${s.name} ${s.landmark ?? ""}`
                                    )
                                      ? "Bus Stand · "
                                      : "Bus Stop · "}
                                    {s.town !== s.district && s.town !== s.name ? `${s.town} · ` : ""}
                                    {s.district} Dist.
                                  </div>
                                </div>
                                <span className="ml-2 shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                  {s.district}
                                </span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                </div>
              </div>

              <button
                type="submit"
                disabled={searchingTrips || (!toQuery.trim() && !toStopId)}
                className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-bold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-45 cursor-pointer"
              >
                {searchingTrips ? (
                  <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                ) : (
                  <Search className="h-4 w-4 shrink-0" />
                )}
                <span>{searchingTrips ? "Finding Buses..." : "Find Buses"}</span>
              </button>
            </form>

            {/* Quick 1-Tap Recent Searches */}
            {recentSearches.length > 0 && !searchResult && !selectedRouteInfo && !tripDetail && (
              <div className="flex items-center gap-1.5 overflow-x-auto pt-0.5">
                <History className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                {recentSearches.map((item, idx) => (
                  <button
                    key={`${item.origin}-${item.dest}-${idx}`}
                    type="button"
                    onClick={() => {
                      setFromQuery(item.origin);
                      setFromStopId(item.originStopId);
                      setToQuery(item.dest);
                      setToStopId(item.destStopId);
                      setUsingLiveLocation(false);
                      if (item.district) setSelectedDistrict(item.district);
                      void runTripSearch({
                        origin: item.origin,
                        oId: item.originStopId,
                        dest: item.dest,
                        dId: item.destStopId,
                        live: false,
                      });
                    }}
                    className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:border-blue-400 hover:bg-blue-50 cursor-pointer"
                  >
                    <span>{item.origin.split("·")[0].trim()}</span>
                    <ArrowRight className="h-2.5 w-2.5 text-slate-400" />
                    <span>{item.dest.split("·")[0].trim()}</span>
                  </button>
                ))}
              </div>
            )}
          </section>

          {/* Search Error */}
          {searchError && (
            <div className="rounded-2xl bg-red-50 p-3.5 text-xs font-medium text-red-800">
              {searchError}
            </div>
          )}

          {/* Ambiguous Location Disambiguation (Town/Village + District clearly shown) */}
          {searchResult?.status === "ambiguous_location" && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-950">
                <AlertTriangle className="h-4 w-4 text-amber-600" />
                <span>Select the exact village/town &amp; district</span>
              </div>
              {searchResult.originCandidates.length > 1 && (
                <div className="rounded-xl bg-white p-2.5 space-y-1 max-h-48 overflow-y-auto">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Starting Point
                  </div>
                  {searchResult.originCandidates.slice(0, 12).map((c) => (
                    <button
                      key={c.stopId}
                      type="button"
                      onClick={() => {
                        const label = formatStopWithDistrict(c);
                        setFromQuery(label);
                        setFromStopId(c.stopId);
                        void runTripSearch({
                          origin: label,
                          oId: c.stopId,
                          dest: toQuery,
                          dId: toStopId,
                        });
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-blue-50 cursor-pointer"
                    >
                      <span className="font-semibold text-slate-900">{c.name}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {c.district}
                      </span>
                    </button>
                  ))}
                </div>
              )}
              {searchResult.destinationCandidates.length > 1 && (
                <div className="rounded-xl bg-white p-2.5 space-y-1 max-h-48 overflow-y-auto">
                  <div className="text-[10px] font-bold uppercase text-slate-400">
                    Destination
                  </div>
                  {searchResult.destinationCandidates.slice(0, 12).map((c) => (
                    <button
                      key={c.stopId}
                      type="button"
                      onClick={() => {
                        const label = formatStopWithDistrict(c);
                        setToQuery(label);
                        setToStopId(c.stopId);
                        void runTripSearch({
                          origin: fromQuery,
                          oId: fromStopId,
                          dest: label,
                          dId: c.stopId,
                        });
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-blue-50 cursor-pointer"
                    >
                      <span className="font-semibold text-slate-900">{c.name}</span>
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {c.district}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* Non-success search message */}
          {searchResult &&
            searchResult.status !== "success" &&
            searchResult.status !== "ambiguous_location" && (
              <div className="rounded-2xl border border-slate-200 bg-white p-5 text-center text-xs text-slate-600">
                {searchResult.message}
              </div>
            )}

          {/* SELECTED ROUTE BY BUS NO HEADER */}
          {selectedRouteInfo && (
            <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`rounded-lg px-2.5 py-1 text-xs font-extrabold ${getOperatorBadgeClass(
                      selectedRouteInfo.route.operator
                    )}`}
                  >
                    {selectedRouteInfo.route.routeCode}
                  </span>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-slate-900">
                      {selectedRouteInfo.route.name}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {selectedRouteInfo.route.operator}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClearDestination}
                  className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                >
                  Close
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {filteredRouteTrips.slice(0, 18).map(({ trip: t, isPast }) => (
                  <button
                    key={t.tripId}
                    type="button"
                    onClick={() => void loadTripDetail(t.tripId)}
                    className={`rounded-lg border px-2 py-1 font-mono text-[11px] cursor-pointer ${
                      tripDetail?.trip.tripId === t.tripId
                        ? isPast
                          ? "border-slate-500 bg-slate-200 font-bold text-slate-700"
                          : "border-blue-600 bg-blue-50 font-bold text-blue-700"
                        : isPast
                          ? "border-dashed border-slate-300 bg-slate-100 text-slate-400"
                          : "border-slate-200 bg-slate-50 text-slate-700"
                    }`}
                  >
                    {t.departureTime}
                    {isPast ? " · Past" : ""}
                  </button>
                ))}
                {filteredRouteTrips.length === 0 && (
                  <span className="text-[11px] text-slate-500">
                    No departures after {useCustomTime ? customTime : "now"} on {travelDate}.
                  </span>
                )}
              </div>
            </section>
          )}

          {/* MATCHING BUSES LIST (FROM -> TO) */}
          {searchResult?.status === "success" && (
            <section className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                <span className="text-xs font-bold text-slate-600">
                  {filteredMatchesData.items.length}{" "}
                  {filteredMatchesData.items.length === 1 ? "Bus" : "Buses"} Found
                  {useCustomTime ? ` (from ${customTime})` : travelDate === toLocalYmd(new Date(realNowMs)) ? " (upcoming)" : ""}
                </span>
                <div className="flex items-center gap-3">
                  {filteredMatchesData.hiddenPastCount > 0 && !useCustomTime && (
                    <button
                      type="button"
                      onClick={() => setShowEarlierDeparted((v) => !v)}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 underline cursor-pointer"
                    >
                      {showEarlierDeparted
                        ? "Hide departed"
                        : `Show ${filteredMatchesData.hiddenPastCount} departed`}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClearDestination}
                    className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
                  >
                    Back to nearby
                  </button>
                </div>
              </div>
              {filteredMatchesData.items.length === 0 ? (
                (searchResult.transferMatches?.length ?? 0) === 0 && (
                  <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-4 text-center text-xs text-slate-600 space-y-2">
                    <p>
                      No direct buses scheduled after{" "}
                      <span className="font-semibold">
                        {useCustomTime ? customTime : "current time"}
                      </span>{" "}
                      on {travelDate}.
                    </p>
                    {filteredMatchesData.hiddenPastCount > 0 && !useCustomTime && (
                      <button
                        type="button"
                        onClick={() => setShowEarlierDeparted(true)}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
                      >
                        Show {filteredMatchesData.hiddenPastCount} departed buses today
                      </button>
                    )}
                  </div>
                )
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                  {filteredMatchesData.items.map(({ match: m, isPast }) => {
                    const selected = tripDetail?.trip.tripId === m.trip.tripId;
                    const dep =
                      m.originStop.scheduledDeparture ??
                      m.originStop.scheduledArrival ??
                      "—";
                    const arr =
                      m.destinationStop.scheduledArrival ??
                      m.destinationStop.scheduledDeparture ??
                      "—";
                    const depMs =
                      dep !== "—"
                        ? parseServiceTimeMs(m.serviceDate, dep, m.originStop.dayOffset)
                        : null;
                    const minsUntil =
                      !isPast &&
                      depMs != null &&
                      m.serviceDate === toLocalYmd(new Date(realNowMs))
                        ? Math.round((depMs - realNowMs) / 60000)
                        : null;
                    return (
                      <button
                        key={m.trip.tripId}
                        type="button"
                        onClick={() => {
                          setSelectedTransfer(null);
                          void loadTripDetail(
                            m.trip.tripId,
                            m.originStop.stopId,
                            m.destinationStop.stopId,
                            m.serviceDate
                          );
                        }}
                        className={`w-full rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                          isPast
                            ? selected
                              ? "border-dashed border-slate-500 bg-slate-100 ring-2 ring-slate-200"
                              : "border-dashed border-slate-300 bg-slate-100/80 opacity-85 hover:opacity-100"
                            : selected
                              ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-100"
                              : "border-slate-200 bg-white hover:border-blue-300"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <span
                              className={`shrink-0 rounded-lg px-2.5 py-0.5 text-xs font-extrabold ${
                                isPast
                                  ? "bg-slate-400 text-white"
                                  : getOperatorBadgeClass(m.route.operator)
                              }`}
                            >
                              {m.route.routeCode}
                            </span>
                            <span
                              className={`truncate text-xs font-semibold ${
                                isPast ? "text-slate-500" : "text-slate-700"
                              }`}
                            >
                              {m.route.operator}
                            </span>
                          </div>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {minsUntil != null && minsUntil >= 0 && minsUntil <= 180 && (
                              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-extrabold tabular-nums text-emerald-800">
                                {minsUntil <= 1 ? "Now" : `In ${minsUntil}m`}
                              </span>
                            )}
                            {isPast ? (
                              <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-600">
                                Departed
                              </span>
                            ) : (
                              <StatusBadge state={m.reliability.state} compact />
                            )}
                          </div>
                        </div>

                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <span
                            className={`font-mono text-base font-extrabold tabular-nums ${
                              isPast
                                ? "text-slate-500 line-through decoration-slate-400"
                                : "text-slate-900"
                            }`}
                          >
                            {dep}
                          </span>
                          <div className="flex flex-1 items-center gap-1.5 px-1">
                            <span className="h-px flex-1 bg-slate-200" />
                            <span className="shrink-0 text-[11px] font-semibold text-slate-500">
                              {m.stopCountBetween}{" "}
                              {m.stopCountBetween === 1 ? "stop" : "stops"}
                            </span>
                            <span className="h-px flex-1 bg-slate-200" />
                          </div>
                          <span
                            className={`font-mono text-base font-extrabold tabular-nums ${
                              isPast ? "text-slate-500" : "text-slate-900"
                            }`}
                          >
                            {arr}
                            {m.destinationStop.dayOffset > 0
                              ? ` +${m.destinationStop.dayOffset}d`
                              : ""}
                          </span>
                        </div>

                        <div className="mt-1 truncate text-[11px] text-slate-500">
                          {m.originStop.stop.name} → {m.destinationStop.stop.name}
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}

              {/* 2-LEG CONNECTING TRANSFER BUSES */}
              {searchResult.transferMatches && searchResult.transferMatches.length > 0 && (
                <div className="mt-2 space-y-2">
                  <div className="flex items-center justify-between px-1">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-indigo-900">
                      <Repeat className="h-3.5 w-3.5 text-indigo-600" />
                      Connecting Buses · 1 Transfer ({searchResult.transferMatches.length})
                    </span>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-bold text-indigo-700">
                      Auto-linked Routes
                    </span>
                  </div>
                  <div className="space-y-2 max-h-56 overflow-y-auto pr-0.5">
                    {searchResult.transferMatches.map((xfer) => {
                      const active = selectedTransfer?.transferId === xfer.transferId;
                      const leg1Dep =
                        xfer.leg1.originStop.scheduledDeparture ??
                        xfer.leg1.originStop.scheduledArrival ??
                        "—";
                      const leg2Arr =
                        xfer.leg2.destinationStop.scheduledArrival ??
                        xfer.leg2.destinationStop.scheduledDeparture ??
                        "—";
                      return (
                        <button
                          key={xfer.transferId}
                          type="button"
                          onClick={() => {
                            setTripDetail(null);
                            setSelectedTransfer(xfer);
                          }}
                          className={`w-full rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                            active
                              ? "border-indigo-600 bg-indigo-50/70 ring-2 ring-indigo-100"
                              : "border-slate-200 bg-white hover:border-indigo-300"
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className="rounded-lg bg-blue-600 px-2 py-0.5 text-xs font-extrabold text-white">
                                {xfer.leg1.route.routeCode}
                              </span>
                              <ArrowRight className="h-3 w-3 text-slate-400" />
                              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                                {xfer.transferStop.name} ({xfer.layoverMinutes}m wait)
                              </span>
                              <ArrowRight className="h-3 w-3 text-slate-400" />
                              <span className="rounded-lg bg-violet-600 px-2 py-0.5 text-xs font-extrabold text-white">
                                {xfer.leg2.route.routeCode}
                              </span>
                            </div>
                          </div>
                          <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                            <span className="font-mono font-bold text-slate-900">{leg1Dep}</span>
                            <span>
                              ~{Math.floor(xfer.totalDurationMinutes / 60) > 0 ? `${Math.floor(xfer.totalDurationMinutes / 60)}h ` : ""}
                              {xfer.totalDurationMinutes % 60}m total
                            </span>
                            <span className="font-mono font-bold text-slate-900">{leg2Arr}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </section>
          )}

          {/* GOOGLE TRANSIT FALLBACK OPTIONS (shown only if neither direct nor transfer bus matched) */}
          {googleTransitRoutes.length > 0 &&
            (!searchResult ||
              searchResult.status !== "success" ||
              (searchResult.matches.length === 0 &&
                (searchResult.transferMatches?.length ?? 0) === 0)) && (
            <section className="rounded-2xl border border-blue-200 bg-white p-3.5 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-blue-900">
                  Google Transit Live Schedules ({googleTransitRoutes.length})
                </span>
                <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
                  Google Maps
                </span>
              </div>
              {googleTransitRoutes.some((r) => r.hasWalkingStep) && (
                <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-[10px] text-amber-900">
                  Note: Walking segments are in beta and may occasionally miss sidewalks or pedestrian paths.
                </p>
              )}
              <div className="space-y-2">
                {googleTransitRoutes.map((gr) => (
                  <div
                    key={gr.id}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-2.5 space-y-1.5"
                  >
                    {gr.steps.map((st, sidx) => (
                      <div key={sidx} className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          {st.travelMode === "TRANSIT" ? (
                            <span className="rounded-md bg-blue-700 px-2 py-0.5 text-[11px] font-extrabold text-white">
                              {st.lineShortName || st.lineName || "BUS"}
                            </span>
                          ) : (
                            <Footprints className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                          )}
                          <span className="truncate font-semibold text-slate-800">
                            {st.travelMode === "TRANSIT"
                              ? `${st.departureStop ?? ""} → ${st.arrivalStop ?? ""}`
                              : st.instruction || "Walk"}
                          </span>
                        </div>
                        <span className="shrink-0 font-mono text-[11px] text-slate-600">
                          {st.departureTime
                            ? new Date(st.departureTime).toLocaleTimeString([], {
                                hour: "2-digit",
                                minute: "2-digit",
                              })
                            : st.distanceMeters
                              ? `${st.distanceMeters}m`
                              : ""}
                        </span>
                      </div>
                    ))}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* SELECTED TRIP GUIDE & TIMELINE */}
          {loadingTrip && (
            <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-xs text-slate-500">
              <Loader2 className="mx-auto mb-2 h-5 w-5 animate-spin text-blue-600" />
              Loading route details...
            </div>
          )}

          {tripError && (
            <div className="rounded-2xl bg-red-50 p-3.5 text-xs text-red-800">
              {tripError}
            </div>
          )}

          {!loadingTrip && selectedTransfer && !tripDetail && (
            <VisualTransferSheet
              transfer={selectedTransfer}
              onBack={() => setSelectedTransfer(null)}
            />
          )}

          {!loadingTrip && tripDetail && (
            <VisualTripSheet
              detail={tripDetail}
              boardingStopId={boardingStopId}
              destinationStopId={destinationStopId}
              onBack={
                !searchResult && !selectedRouteInfo
                  ? () => setTripDetail(null)
                  : undefined
              }
              onSelectBoardingStop={(stopId) =>
                void loadTripDetail(
                  tripDetail.trip.tripId,
                  stopId,
                  destinationStopId,
                  tripDetail.serviceDate
                )
              }
              onReportIssue={(detailToReport) => {
                const firstStop = detailToReport.stops[0]?.stop.name ?? "";
                const lastStop =
                  detailToReport.stops[detailToReport.stops.length - 1]?.stop
                    .name ?? "";
                openReportModal({
                  category: "bus_not_coming",
                  busNumber: detailToReport.route.routeCode,
                  originName: firstStop,
                  destinationName: lastStop,
                  routeId: detailToReport.route.routeId,
                  tripId: detailToReport.trip.tripId,
                });
              }}
            />
          )}

          {/* DEFAULT NEARBY BUSES LIST (when To is empty and no trip detail is open) */}
          {!searchResult && !selectedRouteInfo && !tripDetail && !loadingTrip && (
            <section className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">
                    Buses Near You
                    <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                      {filteredNearbyBuses.length}
                    </span>
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Within {nearbyData?.radiusKm ?? 5} km ·{" "}
                    {useCustomTime
                      ? `From ${customTime}`
                      : travelDate !== toLocalYmd(new Date(realNowMs))
                        ? `All day (${travelDate})`
                        : "Next 3 hrs"}
                  </p>
                </div>

                <input
                  type="text"
                  value={nearbyBusFilter}
                  onChange={(e) => setNearbyBusFilter(e.target.value)}
                  placeholder="Filter bus no."
                  className="w-28 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs focus:border-blue-500 focus:bg-white focus:outline-none"
                />
              </div>

              {/* Nearby Stops Filter Pills (Deduplicated & Crisp) */}
              {uniqueNearbyStops.length > 0 && (
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedStopFilter(null);
                      void fetchNearby(userLat, userLng, null, false);
                    }}
                    className={`shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                      !selectedStopFilter
                        ? "bg-slate-900 text-white"
                        : "border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    All stops
                  </button>
                  {uniqueNearbyStops.map((s) => (
                    <button
                      key={s.stop.stopId}
                      type="button"
                      onClick={() => {
                        setSelectedStopFilter(s.stop.stopId);
                        void fetchNearby(userLat, userLng, s.stop.stopId, false);
                      }}
                      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                        selectedStopFilter === s.stop.stopId
                          ? "border-blue-600 bg-blue-50 text-blue-900"
                          : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                      }`}
                    >
                      <span>{s.stop.name}</span>
                      <span className="text-[10px] font-bold text-slate-400">
                        {s.walkMinutes}m
                      </span>
                    </button>
                  ))}
                </div>
              )}

              {loadingNearby && (
                <div className="flex items-center justify-center py-8 text-xs text-slate-500">
                  <Loader2 className="mr-2 h-4 w-4 animate-spin text-blue-600" />
                  Finding nearby buses...
                </div>
              )}

              {nearbyError && (
                <div className="rounded-xl bg-red-50 p-3 text-xs text-red-800">
                  {nearbyError}
                </div>
              )}

              {!loadingNearby && nearbyData && filteredNearbyBuses.length === 0 && (
                <div className="rounded-xl bg-slate-50 p-5 text-center text-xs text-slate-600">
                  No buses in the next 3 hrs. Search a destination above for full-day timings.
                </div>
              )}

              <div className="space-y-2 max-h-[440px] overflow-y-auto pr-0.5">
                {filteredNearbyBuses.map((bus, idx) => {
                  const todayStr = toLocalYmd(new Date(realNowMs));
                  const busMs = parseServiceTimeMs(
                    travelDate,
                    bus.scheduledTimeAtStop,
                    0
                  );
                  const isPastDate = travelDate < todayStr;
                  const isFutureDate = travelDate > todayStr;
                  const isPastBus =
                    isPastDate ||
                    (travelDate === todayStr && busMs != null && busMs < realNowMs);
                  const liveMins =
                    busMs != null
                      ? Math.max(0, Math.round((busMs - realNowMs) / 60000))
                      : bus.minutesUntilArrival;
                  const isUpNext = idx === 0 && !isPastBus && !isFutureDate;

                  return (
                    <button
                      key={`${bus.tripId}-${bus.nearestStop.stopId}`}
                      type="button"
                      onClick={() =>
                        void loadTripDetail(bus.tripId, bus.nearestStop.stopId)
                      }
                      className={`w-full rounded-2xl border p-3 text-left transition-all cursor-pointer ${
                        isPastBus
                          ? "border-dashed border-slate-300 bg-slate-100/90 opacity-90 hover:border-slate-400 hover:opacity-100"
                          : isUpNext
                            ? "border-emerald-300 bg-emerald-50/25 shadow-xs hover:border-emerald-400"
                            : "border-slate-200 bg-white hover:border-blue-400 hover:shadow-xs"
                      }`}
                    >
                      {/* Row 1: Bus No + Destination + Hero Countdown */}
                      <div className="flex items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span
                            className={`inline-flex min-w-[52px] shrink-0 items-center justify-center rounded-xl px-2 py-1 text-xs font-extrabold tracking-tight shadow-xs ${
                              isPastBus
                                ? "bg-slate-400 text-white"
                                : getOperatorBadgeClass(bus.operator)
                            }`}
                          >
                            {bus.routeCode}
                          </span>
                          <div className="min-w-0 flex-1">
                            <div
                              className={`truncate text-[13px] font-bold leading-snug ${
                                isPastBus ? "text-slate-600" : "text-slate-900"
                              }`}
                            >
                              {bus.routeName || bus.headsign}
                            </div>
                          </div>
                        </div>

                        <div className="shrink-0 text-right">
                          {isPastBus ? (
                            <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                              Departed
                            </span>
                          ) : isFutureDate ? (
                            <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-extrabold text-sky-700">
                              Scheduled
                            </span>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums whitespace-nowrap ${
                                liveMins <= 10
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-slate-100 text-slate-800"
                              }`}
                            >
                              {isUpNext && (
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600 animate-pulse" />
                              )}
                              {liveMins <= 0 ? "Now" : `${liveMins} min`}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Row 2: Aligned Walk Time + Stop on Left, Exact Clock + State on Right */}
                      <div className="mt-2 flex items-center justify-between gap-2 border-t border-slate-100 pt-1.5 text-[11px]">
                        <div className="flex min-w-0 items-center gap-1.5 text-slate-600">
                          <span
                            className={`inline-flex shrink-0 items-center gap-1 whitespace-nowrap font-semibold ${
                              isPastBus ? "text-slate-500" : "text-blue-700"
                            }`}
                          >
                            <Footprints className="h-3 w-3 shrink-0" />
                            <span>{bus.walkMinutes}m walk</span>
                          </span>
                          <span className="text-slate-300">·</span>
                          <span className="truncate font-medium text-slate-700">
                            {bus.nearestStop.name}
                          </span>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 whitespace-nowrap">
                          <span className="font-mono text-[11px] font-bold text-slate-900">
                            {bus.scheduledTimeAtStop}
                          </span>
                          {!isPastBus && (
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${
                                (isFutureDate ? "Scheduled" : bus.state) === "Estimated"
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-sky-50 text-sky-700"
                              }`}
                            >
                              {isFutureDate ? "Scheduled" : bus.state === "Estimated" ? "Est." : bus.state}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          {/* Commuter Feedback Strip (Compact) */}
          <div className="flex items-center justify-between gap-2.5 rounded-2xl border border-amber-200/80 bg-amber-50/70 px-3.5 py-2.5">
            <p className="min-w-0 text-xs font-bold text-slate-900">
              Missing bus or wrong time?
            </p>
            <button
              type="button"
              onClick={() =>
                openReportModal({
                  category: "new_bus_route",
                  originName: fromQuery.split("·")[0]?.trim() || "",
                  destinationName: toQuery.split("·")[0]?.trim() || "",
                })
              }
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl bg-amber-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-amber-700 cursor-pointer"
            >
              <MessageSquarePlus className="h-3.5 w-3.5" />
              <span>Report / Add Bus</span>
            </button>
          </div>

          <footer className="pt-1 text-center">
            <button
              type="button"
              onClick={() => {
                footerTapRef.current += 1;
                if (footerTimerRef.current) clearTimeout(footerTimerRef.current);
                if (footerTapRef.current >= 5) {
                  footerTapRef.current = 0;
                  router.push("/admin-portal");
                  return;
                }
                footerTimerRef.current = setTimeout(() => {
                  footerTapRef.current = 0;
                }, 2200);
              }}
              className="text-[11px] font-medium text-slate-400 hover:text-slate-500 select-none cursor-default"
            >
              Namma Vazhi · Tamil Nadu Public Transit Network
            </button>
          </footer>
        </div>
      </div>

      <ReportBusModal
        open={reportModalOpen}
        onClose={() => setReportModalOpen(false)}
        defaultDistrict={selectedDistrict}
        defaultCategory={reportPrefill.category}
        defaultBusNumber={reportPrefill.busNumber}
        defaultOrigin={reportPrefill.originName}
        defaultDestination={reportPrefill.destinationName}
        defaultRouteId={reportPrefill.routeId}
        defaultTripId={reportPrefill.tripId}
        districts={ALL_TN_DISTRICTS.map((d) => d.district)}
      />
    </div>
  );
}

function VisualTransferSheet({
  transfer,
  onBack,
}: {
  transfer: TransferJourneyMatch;
  onBack: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-indigo-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1 text-xs font-bold text-indigo-700 hover:underline cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to results</span>
          </button>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
            1 Transfer · {transfer.layoverMinutes}m Wait
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded-xl bg-blue-600 px-2.5 py-1 text-xs font-extrabold text-white">
            Leg 1: {transfer.leg1.route.routeCode}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
          <span className="text-xs font-bold text-slate-800">
            Change at {transfer.transferStop.name}
          </span>
          <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
          <span className="rounded-xl bg-violet-600 px-2.5 py-1 text-xs font-extrabold text-white">
            Leg 2: {transfer.leg2.route.routeCode}
          </span>
        </div>
        <div className="mt-2 flex items-center gap-3 text-[10px] font-semibold text-slate-500">
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-4 rounded-full bg-blue-600" /> Leg 1 Route
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Transfer Point
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2 w-4 rounded-full bg-violet-600" /> Leg 2 Route
          </span>
        </div>
      </div>

      {/* Step-by-Step Transfer Guide */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-bold text-slate-900">
            Connecting Journey · Step-by-Step Guide
          </span>
          <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
            Bus → Transfer → Bus
          </span>
        </div>
        <div className="space-y-2.5">
          {transfer.instructions.map((step, sIdx) => (
            <div key={step.stepNumber} className="relative flex items-start gap-2.5">
              {sIdx < transfer.instructions.length - 1 && (
                <span className="absolute left-3.5 top-7 h-[calc(100%-6px)] w-0.5 bg-slate-200" />
              )}
              <div
                className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white shadow-xs ${
                  step.kind === "walk"
                    ? "bg-blue-600"
                    : step.kind === "board"
                      ? "bg-emerald-600"
                      : step.kind === "ride"
                        ? "bg-amber-500"
                        : "bg-slate-900"
                }`}
              >
                {step.kind === "walk" ? (
                  <Footprints className="h-3.5 w-3.5" />
                ) : step.kind === "board" || step.kind === "ride" ? (
                  <Bus className="h-3.5 w-3.5" />
                ) : (
                  <MapPin className="h-3.5 w-3.5" />
                )}
              </div>
              <div className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-900">{step.title}</span>
                  {step.timeLabel && (
                    <span className="shrink-0 rounded-md bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold text-indigo-700 border border-slate-200">
                      {step.timeLabel}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                  {step.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function VisualTripSheet({
  detail,
  boardingStopId,
  destinationStopId,
  onBack,
  onSelectBoardingStop,
  onReportIssue,
}: {
  detail: TripDetailResponse;
  boardingStopId?: string;
  destinationStopId?: string;
  onBack?: () => void;
  onSelectBoardingStop: (stopId: string) => void;
  onReportIssue?: (detail: TripDetailResponse) => void;
}) {
  const [showMeta, setShowMeta] = useState(false);
  const destIdx = destinationStopId
    ? detail.stops.findIndex((s) => s.stopId === destinationStopId)
    : detail.stops.length - 1;

  return (
    <div className="space-y-3">
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-2">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 text-xs font-bold text-blue-600 hover:underline cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Nearby Buses</span>
            </button>
          ) : (
            <span />
          )}
          {onReportIssue && (
            <button
              type="button"
              onClick={() => onReportIssue(detail)}
              className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 hover:bg-amber-100 cursor-pointer"
            >
              <MessageSquarePlus className="h-3 w-3" />
              <span>Report Issue</span>
            </button>
          )}
        </div>

        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`rounded-xl px-2.5 py-1.5 text-sm font-extrabold ${getOperatorBadgeClass(
                detail.route.operator
              )}`}
            >
              {detail.route.routeCode}
            </span>
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-slate-900">
                {detail.route.name}
              </h3>
              <p className="truncate text-[11px] text-slate-500">
                {detail.route.operator}
              </p>
            </div>
          </div>
          <StatusBadge state={detail.progress.state} />
        </div>

        {detail.progress.currentSegment && (
          <div className="mt-2.5 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3 py-1.5 text-[11px] font-semibold text-emerald-900">
            <Navigation className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
            <span className="truncate">
              Bus Now: {detail.progress.currentSegment.fromStop.stop.name} →{" "}
              {detail.progress.currentSegment.toStop.stop.name}
            </span>
          </div>
        )}

        {/* Highlighted Boarding Summary + 1-Tap Walking Directions */}
        {(() => {
          const boardStopObj =
            detail.stops.find((s) => s.stopId === boardingStopId) ?? detail.stops[0];
          const destStopObj =
            detail.stops.find((s) => s.stopId === destinationStopId) ??
            detail.stops[detail.stops.length - 1];
          if (!boardStopObj) return null;
          const boardTime =
            detail.boardingArrival?.scheduledTime ??
            boardStopObj.scheduledDeparture ??
            boardStopObj.scheduledArrival ??
            detail.trip.departureTime;
          const hasCoords =
            boardStopObj.stop.lat != null && boardStopObj.stop.lng != null;
          return (
            <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl border border-blue-100 bg-blue-50/70 px-3 py-2">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-blue-950 truncate">
                  Board: {boardStopObj.stop.name} ·{" "}
                  <span className="font-mono text-blue-700">{boardTime}</span>
                </div>
                {destStopObj && destStopObj.stopId !== boardStopObj.stopId && (
                  <div className="text-[10px] font-medium text-blue-800/80 truncate">
                    To: {destStopObj.stop.name}
                  </div>
                )}
              </div>
              {hasCoords && (
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${boardStopObj.stop.lat},${boardStopObj.stop.lng}&travelmode=walking`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap rounded-lg bg-white px-2.5 py-1 text-[11px] font-bold text-blue-700 border border-blue-200 shadow-xs hover:bg-blue-50"
                >
                  <span>Directions</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          );
        })()}

        {detail.progress.percentComplete !== null && (
          <div className="mt-3">
            <div className="mb-1 flex justify-between text-[11px] font-semibold text-slate-600">
              <span>{detail.progress.explanation}</span>
              <span className="font-mono text-emerald-700">
                {detail.progress.percentComplete}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-emerald-500"
                style={{ width: `${detail.progress.percentComplete}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Step-by-Step Chennai One + Google Maps Style Journey Guidance */}
      {detail.instructions && detail.instructions.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
          <div className="mb-2.5 flex items-center justify-between">
            <span className="text-xs font-bold text-slate-900">
              How to Go · Step-by-Step Guide
            </span>
            <span className="rounded-full bg-blue-50 px-2 py-0.5 text-[10px] font-semibold text-blue-700">
              Walk · Bus · Arrive
            </span>
          </div>
          <div className="space-y-2.5">
            {detail.instructions.map((step, sIdx) => (
              <div key={step.stepNumber} className="relative flex items-start gap-2.5">
                {sIdx < (detail.instructions?.length ?? 0) - 1 && (
                  <span className="absolute left-3.5 top-7 h-[calc(100%-6px)] w-0.5 bg-slate-200" />
                )}
                <div
                  className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-white shadow-xs ${
                    step.kind === "walk"
                      ? "bg-blue-600"
                      : step.kind === "board"
                        ? "bg-emerald-600"
                        : step.kind === "ride"
                          ? "bg-indigo-600"
                          : "bg-slate-900"
                  }`}
                >
                  {step.kind === "walk" ? (
                    <Footprints className="h-3.5 w-3.5" />
                  ) : step.kind === "board" || step.kind === "ride" ? (
                    <Bus className="h-3.5 w-3.5" />
                  ) : (
                    <MapPin className="h-3.5 w-3.5" />
                  )}
                </div>
                <div className="min-w-0 flex-1 rounded-xl bg-slate-50 px-3 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">
                      {step.title}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      {step.badge && (
                        <span
                          className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
                            step.badge.includes("Auto")
                              ? "bg-amber-100 text-amber-800"
                              : step.badge.includes("Moderate")
                                ? "bg-sky-100 text-sky-800"
                                : "bg-slate-200 text-slate-700"
                          }`}
                        >
                          {step.badge}
                        </span>
                      )}
                      {step.timeLabel && (
                        <span className="rounded-md bg-white px-1.5 py-0.5 font-mono text-[11px] font-bold text-blue-700 border border-slate-200">
                          {step.timeLabel}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-slate-600">
                    {step.detail}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Visual Connected Stop Line */}
      <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Route Stops ({detail.stops.length})
          </span>
          <button
            type="button"
            onClick={() => setShowMeta((v) => !v)}
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            <span>Source</span>
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>

        {showMeta && (
          <div className="mb-3 rounded-xl bg-slate-50 p-2.5 text-[11px] text-slate-600 space-y-1">
            <div>
              <strong>Source:</strong> {detail.reliability.source.name}
            </div>
            <div>
              <strong>Updated:</strong>{" "}
              {new Date(detail.trip.updatedAt).toLocaleString()} (
              {detail.reliability.ageHours}h ago)
            </div>
            {detail.reliability.conflictDisclosure && (
              <div className="text-blue-800">{detail.reliability.conflictDisclosure}</div>
            )}
          </div>
        )}

        <div className="relative pl-4 max-h-72 overflow-y-auto pr-1 space-y-1">
          {detail.stops.map((ts, idx) => {
            const isBoard = ts.stopId === boardingStopId;
            const isDest = ts.stopId === destinationStopId;
            const isCurrentBus =
              detail.progress.currentSegment?.fromStop.stopId === ts.stopId;
            const canBoard = idx < destIdx;
            const timeStr =
              ts.timingReliable && (ts.scheduledArrival || ts.scheduledDeparture)
                ? ts.scheduledArrival ?? ts.scheduledDeparture
                : null;

            return (
              <div
                key={`${ts.stopId}-${ts.stopSequence}`}
                className={`relative flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 ${
                  isBoard
                    ? "bg-emerald-50"
                    : isCurrentBus
                      ? "bg-blue-50"
                      : isDest
                        ? "bg-rose-50/60"
                        : ""
                }`}
              >
                {idx < detail.stops.length - 1 && (
                  <span className="absolute -left-2.5 top-5 bottom-[-10px] w-0.5 bg-slate-200" />
                )}
                <span
                  className={`absolute -left-[15px] top-3.5 h-3 w-3 rounded-full border-2 border-white shadow-xs ${
                    isBoard
                      ? "bg-emerald-600"
                      : isDest
                        ? "bg-rose-600"
                        : isCurrentBus
                          ? "bg-blue-600 ring-4 ring-blue-100"
                          : "bg-slate-400"
                  }`}
                />

                <div className="min-w-0">
                  <div className="truncate text-xs font-bold text-slate-900">
                    {ts.stop.name}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    {isCurrentBus ? (
                      <span className="inline-flex items-center gap-1 font-bold text-blue-700">
                        <Bus className="h-3 w-3" /> Bus near here
                      </span>
                    ) : (
                      `${ts.stop.district} Dist.`
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-mono text-xs font-bold text-slate-800">
                    {timeStr ?? "—"}
                    {ts.dayOffset > 0 ? ` +${ts.dayOffset}d` : ""}
                  </span>
                  {canBoard && !isBoard && (
                    <button
                      type="button"
                      onClick={() => onSelectBoardingStop(ts.stopId)}
                      className="rounded-lg border border-slate-200 bg-white px-2 py-0.5 text-[10px] font-semibold text-slate-600 hover:border-blue-500 hover:text-blue-700 cursor-pointer"
                    >
                      Board
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
