"use client";

import { useEffect, useState } from "react";
import {
  AdvancedMarker,
  APIProvider,
  InfoWindow,
  Map,
  useMap,
  useMapsLibrary,
} from "@vis.gl/react-google-maps";
import { ArrowLeft, Check, ChevronDown, LocateFixed, Share2 } from "lucide-react";
import { toTamilPlaceText } from "@/lib/tamil-translit";
import type { NearbyBusItem, NearbyStopSummary, TripStopWithMeta } from "@/lib/types";

interface GoogleTransitMapProps {
  apiKey: string;
  centerLat: number;
  centerLng: number;
  radiusKm?: number;
  showRadius?: boolean;
  nearbyStops?: NearbyStopSummary[];
  nearbyBuses?: NearbyBusItem[];
  selectedStopId?: string | null;
  routeStops?: TripStopWithMeta[];
  secondaryRouteStops?: TripStopWithMeta[];
  boardingStopId?: string | null;
  transferStopId?: string | null;
  destinationStopId?: string | null;
  estimatedBusPosition?: {
    lat: number;
    lng: number;
    label: string;
    shortLabel?: string;
  } | null;
  onMapClick?: (lat: number, lng: number) => void;
  onStopSelect?: (stopId: string) => void;
  onBusSelect?: (tripId: string, stopId: string) => void;
  onRadiusChange?: (radiusKm: number) => void;
  onLocateMe?: () => void;
  heightClass?: string;
  lang?: "en" | "ta";
  isMobile?: boolean;
  boardingWalkMinutes?: number | null;
  onFloatingBack?: () => void;
  onFloatingShare?: () => void;
  floatingCopied?: boolean;
  backLabel?: string;
  highlightedTripId?: string | null;
  highlightedStopId?: string | null;
}

export interface BusMarkerCluster {
  id: string;
  lat: number;
  lng: number;
  items: NearbyBusItem[];
}

/**
 * Group nearby estimated buses within ~400 m cells so map route pills never overlap into unreadable blobs.
 */
export function clusterNearbyBuses(buses: NearbyBusItem[]): BusMarkerCluster[] {
  const seen = new Set<string>();
  const buckets: Record<string, BusMarkerCluster> = {};
  const GRID = 0.006;

  for (const bus of buses) {
    if (bus.estimatedBusLat == null || bus.estimatedBusLng == null) continue;
    const dedupeKey = `${bus.routeCode}::${bus.nearestStop.name.trim().toLowerCase()}::${bus.scheduledTimeAtStop}`;
    if (seen.has(dedupeKey)) continue;
    seen.add(dedupeKey);

    const gx = Math.round(bus.estimatedBusLat / GRID);
    const gy = Math.round(bus.estimatedBusLng / GRID);
    const key = `${gx}:${gy}`;
    const existing = buckets[key];
    if (!existing) {
      buckets[key] = {
        id: key,
        lat: bus.estimatedBusLat,
        lng: bus.estimatedBusLng,
        items: [bus],
      };
    } else {
      const n = existing.items.length;
      existing.lat = (existing.lat * n + bus.estimatedBusLat) / (n + 1);
      existing.lng = (existing.lng * n + bus.estimatedBusLng) / (n + 1);
      existing.items.push(bus);
    }
  }

  return Object.values(buckets);
}

function decodePolyline(encoded: string): Array<{ lat: number; lng: number }> {
  const poly: Array<{ lat: number; lng: number }> = [];
  let index = 0;
  let lat = 0;
  let lng = 0;

  while (index < encoded.length) {
    let b: number;
    let shift = 0;
    let result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += dlat;

    shift = 0;
    result = 0;
    do {
      b = encoded.charCodeAt(index++) - 63;
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    const dlng = result & 1 ? ~(result >> 1) : result >> 1;
    lng += dlng;

    poly.push({ lat: lat / 1e5, lng: lng / 1e5 });
  }
  return poly;
}

function approxKmCoords(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const dLat = (lat2 - lat1) * 111.32;
  const dLng = (lng2 - lng1) * 111.32 * Math.cos((lat1 * Math.PI) / 180);
  return Math.sqrt(dLat * dLat + dLng * dLng);
}

function RouteAndRadiusOverlay({
  centerLat,
  centerLng,
  radiusKm,
  showRadius,
  routeStops,
  secondaryRouteStops,
  boardingStopId,
  destinationStopId,
  estimatedBusPosition,
  isMobile,
}: {
  centerLat: number;
  centerLng: number;
  radiusKm: number;
  showRadius: boolean;
  routeStops: TripStopWithMeta[];
  secondaryRouteStops: TripStopWithMeta[];
  boardingStopId: string | null;
  destinationStopId: string | null;
  estimatedBusPosition: {
    lat: number;
    lng: number;
    label: string;
    shortLabel?: string;
  } | null;
  isMobile: boolean;
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary("maps");
  const coreLib = useMapsLibrary("core");
  const [roadPath, setRoadPath] = useState<Array<{ lat: number; lng: number }> | null>(null);
  const [secondaryRoadPath, setSecondaryRoadPath] = useState<Array<{ lat: number; lng: number }> | null>(null);

  const coordStopSignature = routeStops
    .filter((s) => s.stop.lat != null && s.stop.lng != null)
    .map((s) => `${s.stop.stopId}:${s.stop.lat}:${s.stop.lng}`)
    .join("|");
  const secondaryStopSignature = secondaryRouteStops
    .filter((s) => s.stop.lat != null && s.stop.lng != null)
    .map((s) => `${s.stop.stopId}:${s.stop.lat}:${s.stop.lng}`)
    .join("|");

  useEffect(() => {
    const coordStops = routeStops.filter(
      (s) => s.stop.lat != null && s.stop.lng != null
    );
    if (coordStops.length < 2) {
      setRoadPath(null);
      return;
    }
    const ctrl = new AbortController();
    setRoadPath(null);

    fetch("/api/road-route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ctrl.signal,
      body: JSON.stringify({
        points: coordStops.map((s) => ({
          lat: s.stop.lat!,
          lng: s.stop.lng!,
        })),
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { encodedPolyline?: string | null } | null) => {
        if (!ctrl.signal.aborted && json?.encodedPolyline) {
          const decoded = decodePolyline(json.encodedPolyline);
          if (decoded.length >= 2) {
            setRoadPath(decoded);
          }
        }
      })
      .catch(() => {
        // Silent fallback to direct stop coordinates
      });

    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coordStopSignature]);

  useEffect(() => {
    const coordSecondary = secondaryRouteStops.filter(
      (s) => s.stop.lat != null && s.stop.lng != null
    );
    if (coordSecondary.length < 2) {
      setSecondaryRoadPath(null);
      return;
    }
    const ctrl = new AbortController();
    setSecondaryRoadPath(null);
    fetch("/api/road-route", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: ctrl.signal,
      body: JSON.stringify({
        points: coordSecondary.map((s) => ({
          lat: s.stop.lat!,
          lng: s.stop.lng!,
        })),
      }),
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((json: { encodedPolyline?: string | null } | null) => {
        if (!ctrl.signal.aborted && json?.encodedPolyline) {
          const decoded = decodePolyline(json.encodedPolyline);
          if (decoded.length >= 2) {
            setSecondaryRoadPath(decoded);
          }
        }
      })
      .catch(() => { });

    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondaryStopSignature]);

  useEffect(() => {
    if (!map || !mapsLib || !coreLib) return;

    let circle: google.maps.Circle | null = null;
    let polyline: google.maps.Polyline | null = null;
    let secondaryPolyline: google.maps.Polyline | null = null;
    let walkPolyline: google.maps.Polyline | null = null;

    if (showRadius) {
      circle = new mapsLib.Circle({
        map,
        center: { lat: centerLat, lng: centerLng },
        radius: radiusKm * 1000,
        strokeColor: "#2563eb",
        strokeOpacity: 0.7,
        strokeWeight: 1.5,
        fillColor: "#3b82f6",
        fillOpacity: 0.08,
        clickable: false,
      });
    }

    const coordStops = routeStops.filter(
      (s) => s.stop.lat != null && s.stop.lng != null
    );
    const coordSecondary = secondaryRouteStops.filter(
      (s) => s.stop.lat != null && s.stop.lng != null
    );
    const bounds = new coreLib.LatLngBounds();
    let hasBounds = false;

    if (coordStops.length >= 2) {
      const fallbackPath = coordStops.map((s) => ({
        lat: s.stop.lat!,
        lng: s.stop.lng!,
      }));
      const activePath = roadPath && roadPath.length >= 2 ? roadPath : fallbackPath;
      polyline = new mapsLib.Polyline({
        map,
        path: activePath,
        strokeColor: "#2563eb",
        strokeOpacity: roadPath ? 0.92 : 0.45,
        strokeWeight: 5,
      });

      // Fit focused bounds around user's boarding stop -> destination (plus bus position)
      // when viewing a single route, instead of zooming out to 20+ distant stops.
      const boardIdx = boardingStopId
        ? coordStops.findIndex((s) => s.stopId === boardingStopId)
        : -1;
      const destIdx = destinationStopId
        ? coordStops.findIndex((s) => s.stopId === destinationStopId)
        : coordStops.length - 1;

      if (coordSecondary.length === 0 && boardIdx >= 0 && destIdx >= boardIdx) {
        const segment = coordStops.slice(boardIdx, destIdx + 1);
        for (const s of segment) {
          bounds.extend({ lat: s.stop.lat!, lng: s.stop.lng! });
        }
        if (estimatedBusPosition) {
          bounds.extend({
            lat: estimatedBusPosition.lat,
            lng: estimatedBusPosition.lng,
          });
        }
      } else {
        for (const p of activePath) bounds.extend(p);
      }
      // Draw dashed walk path from user pin to boarding stop when within walkable distance
      const boardStop = boardIdx >= 0 ? coordStops[boardIdx] : coordStops[0];
      if (
        boardStop?.stop.lat != null &&
        boardStop?.stop.lng != null &&
        approxKmCoords(centerLat, centerLng, boardStop.stop.lat, boardStop.stop.lng) <= 3.5
      ) {
        walkPolyline = new mapsLib.Polyline({
          map,
          path: [
            { lat: centerLat, lng: centerLng },
            { lat: boardStop.stop.lat, lng: boardStop.stop.lng },
          ],
          strokeOpacity: 0,
          icons: [
            {
              icon: {
                path: "M 0,-1 0,1",
                strokeOpacity: 0.9,
                strokeColor: "#2563eb",
                scale: 3,
              },
              offset: "0",
              repeat: "12px",
            },
          ],
        });
        bounds.extend({ lat: centerLat, lng: centerLng });
      }
      hasBounds = true;
    }

    if (coordSecondary.length >= 2) {
      const fallbackSec = coordSecondary.map((s) => ({
        lat: s.stop.lat!,
        lng: s.stop.lng!,
      }));
      const activeSec =
        secondaryRoadPath && secondaryRoadPath.length >= 2
          ? secondaryRoadPath
          : fallbackSec;
      secondaryPolyline = new mapsLib.Polyline({
        map,
        path: activeSec,
        strokeColor: "#7c3aed",
        strokeOpacity: secondaryRoadPath ? 0.92 : 0.5,
        strokeWeight: 5,
      });
      for (const p of activeSec) bounds.extend(p);
      hasBounds = true;
    }

    if (hasBounds) {
      map.fitBounds(bounds, {
        top: isMobile ? 54 : 44,
        right: 36,
        bottom: 40,
        left: 36,
      });
    } else {
      map.panTo({ lat: centerLat, lng: centerLng });
      map.setZoom(radiusKm <= 5 ? 13 : radiusKm <= 12 ? 12 : 11);
    }

    return () => {
      circle?.setMap(null);
      polyline?.setMap(null);
      secondaryPolyline?.setMap(null);
      walkPolyline?.setMap(null);
    };
  }, [map, mapsLib, coreLib, centerLat, centerLng, radiusKm, showRadius, routeStops, secondaryRouteStops, roadPath, secondaryRoadPath, boardingStopId, destinationStopId, estimatedBusPosition, isMobile]);

  return null;
}

export function GoogleTransitMap({
  apiKey,
  centerLat,
  centerLng,
  radiusKm = 5,
  showRadius = true,
  nearbyStops = [],
  nearbyBuses = [],
  selectedStopId = null,
  routeStops = [],
  secondaryRouteStops = [],
  boardingStopId = null,
  transferStopId = null,
  destinationStopId = null,
  estimatedBusPosition = null,
  onMapClick,
  onStopSelect,
  onBusSelect,
  onRadiusChange,
  onLocateMe,
  heightClass = "h-64 sm:h-96",
  lang = "en",
  isMobile = false,
  boardingWalkMinutes = null,
  onFloatingBack,
  onFloatingShare,
  floatingCopied = false,
  backLabel,
  highlightedTripId = null,
  highlightedStopId = null,
}: GoogleTransitMapProps) {
  const trPlace = (txt: string) => (lang === "ta" ? toTamilPlaceText(txt) : txt);
  const [radiusMenuOpen, setRadiusMenuOpen] = useState(false);
  const [activeStopPopup, setActiveStopPopup] = useState<NearbyStopSummary | null>(
    null
  );
  const [activeBusCluster, setActiveBusCluster] = useState<BusMarkerCluster | null>(
    null
  );
  const coordRouteStops = [
    ...routeStops,
    ...secondaryRouteStops,
  ].filter((s) => s.stop.lat != null && s.stop.lng != null);
  const showingFocusedRoute = coordRouteStops.length > 0;
  const busClusters = showingFocusedRoute ? [] : clusterNearbyBuses(nearbyBuses);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-xs ${heightClass}`}
    >
      <APIProvider apiKey={apiKey} language="en" region="IN">
        <Map
          style={{ width: "100%", height: "100%" }}
          mapId="DEMO_MAP_ID"
          defaultCenter={{ lat: centerLat, lng: centerLng }}
          defaultZoom={13}
          gestureHandling="greedy"
          clickableIcons={false}
          disableDefaultUI={false}
          mapTypeControl={false}
          streetViewControl={false}
          fullscreenControl={false}
          zoomControl={false}
          internalUsageAttributionIds={["gmp_git_agentskills_v1"]}
          onClick={(e) => {
            if (e.detail.latLng) {
              onMapClick?.(e.detail.latLng.lat, e.detail.latLng.lng);
            }
          }}
        >
          <RouteAndRadiusOverlay
            centerLat={centerLat}
            centerLng={centerLng}
            radiusKm={radiusKm}
            showRadius={showRadius}
            routeStops={routeStops}
            secondaryRouteStops={secondaryRouteStops}
            boardingStopId={boardingStopId}
            destinationStopId={destinationStopId}
            estimatedBusPosition={estimatedBusPosition}
            isMobile={isMobile}
          />

          {/* User location pin ("You" dot, clearly separate from boarding stop) */}
          <AdvancedMarker
            position={{ lat: centerLat, lng: centerLng }}
            title={lang === "ta" ? "நீங்கள்" : "You"}
            zIndex={40}
          >
            <div className="relative flex flex-col items-center">
              <div className="h-3.5 w-3.5 rounded-full bg-blue-600 border-[2.5px] border-white shadow-md ring-4 ring-blue-500/25" />
              {showingFocusedRoute && (
                <span className="mt-1 rounded-full bg-blue-600 px-1.5 py-[1px] text-[9px] font-extrabold text-white shadow-xs">
                  {lang === "ta" ? "நீங்கள்" : "You"}
                </span>
              )}
            </div>
          </AdvancedMarker>

          {/* Nearby stops (label nearest or hovered stop clearly so pins aren't mysterious) */}
          {!showingFocusedRoute &&
            nearbyStops.map((item, idx) => {
              if (item.stop.lat == null || item.stop.lng == null) return null;
              const isSelected = item.stop.stopId === selectedStopId;
              const isHovered = item.stop.stopId === highlightedStopId;
              const showStopPill = isHovered || isSelected || idx === 0;
              const shortStop = trPlace(item.stop.name);
              const labelStop =
                shortStop.length > 16 ? `${shortStop.slice(0, 15)}…` : shortStop;
              return (
                <AdvancedMarker
                  key={item.stop.stopId}
                  position={{ lat: item.stop.lat, lng: item.stop.lng }}
                  title={item.stop.name}
                  zIndex={isHovered ? 60 : isSelected ? 45 : 10}
                  onClick={() => {
                    setActiveBusCluster(null);
                    setActiveStopPopup(item);
                    onStopSelect?.(item.stop.stopId);
                  }}
                >
                  <div className="flex flex-col items-center">
                    <div
                      className={`rounded-full border-2 border-white shadow-sm transition-transform ${
                        isHovered
                          ? "h-4.5 w-4.5 bg-blue-600 ring-4 ring-blue-400/40 scale-110"
                          : isSelected
                            ? "h-4 w-4 bg-blue-600"
                            : "h-3 w-3 bg-slate-800"
                      }`}
                    />
                    {showStopPill && (
                      <span
                        className={`mt-0.5 whitespace-nowrap rounded-full border px-1.5 py-[1px] text-[9px] font-bold shadow-xs ${
                          isHovered
                            ? "border-blue-500 bg-blue-600 text-white"
                            : "border-slate-200/90 bg-white/95 text-slate-800"
                        }`}
                      >
                        {labelStop} · {item.walkMinutes} {lang === "ta" ? "நி." : "min"}
                      </span>
                    )}
                  </div>
                </AdvancedMarker>
              );
            })}

          {!showingFocusedRoute &&
            activeStopPopup &&
            activeStopPopup.stop.lat != null &&
            activeStopPopup.stop.lng != null && (
              <InfoWindow
                position={{
                  lat: activeStopPopup.stop.lat,
                  lng: activeStopPopup.stop.lng,
                }}
                onCloseClick={() => setActiveStopPopup(null)}
              >
                <div className="text-xs text-slate-900">
                  <div className="font-bold">{trPlace(activeStopPopup.stop.name)}</div>
                  <div className="text-slate-600">
                    {trPlace(activeStopPopup.stop.district)} ·{" "}
                    {lang === "ta"
                      ? `${activeStopPopup.walkMinutes} நிமி. நடை`
                      : `${activeStopPopup.walkMinutes} min walk`}
                  </div>
                </div>
              </InfoWindow>
            )}

          {/* Clustered nearby estimated buses (hidden when focused on a route) */}
          {busClusters.map((cluster) => {
            const hasHighlightedBus = Boolean(
              highlightedTripId &&
                cluster.items.some((b) => b.tripId === highlightedTripId)
            );
            if (cluster.items.length === 1) {
              const bus = cluster.items[0];
              return (
                <AdvancedMarker
                  key={cluster.id}
                  position={{ lat: cluster.lat, lng: cluster.lng }}
                  title={`Bus ${bus.routeCode}`}
                  zIndex={hasHighlightedBus ? 70 : 20}
                  onClick={() =>
                    onBusSelect?.(bus.tripId, bus.nearestStop.stopId)
                  }
                >
                  <div
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold text-white border-2 border-white shadow-md cursor-pointer transition-transform ${
                      hasHighlightedBus
                        ? "bg-blue-600 ring-4 ring-blue-400/40 scale-110"
                        : "bg-slate-900 hover:bg-blue-700"
                    }`}
                  >
                    {bus.routeCode}
                  </div>
                </AdvancedMarker>
              );
            }
            return (
              <AdvancedMarker
                key={cluster.id}
                position={{ lat: cluster.lat, lng: cluster.lng }}
                zIndex={hasHighlightedBus ? 70 : 20}
                title={
                  lang === "ta"
                    ? `${cluster.items.length} பேருந்துகள்`
                    : `${cluster.items.length} buses near here`
                }
                onClick={() => {
                  setActiveStopPopup(null);
                  setActiveBusCluster(cluster);
                }}
              >
                <div
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold text-white border-2 border-white shadow-md cursor-pointer transition-transform ${
                    hasHighlightedBus
                      ? "bg-slate-900 ring-4 ring-blue-400/50 scale-110"
                      : "bg-blue-700"
                  }`}
                >
                  {lang === "ta"
                    ? `${cluster.items.length} பேருந்துகள்`
                    : `${cluster.items.length} buses`}
                </div>
              </AdvancedMarker>
            );
          })}

          {!showingFocusedRoute && activeBusCluster && (
            <InfoWindow
              position={{ lat: activeBusCluster.lat, lng: activeBusCluster.lng }}
              onCloseClick={() => setActiveBusCluster(null)}
            >
              <div className="min-w-[160px] max-w-[220px] space-y-1 text-xs text-slate-900">
                <div className="font-bold text-slate-700">
                  {lang === "ta"
                    ? `${activeBusCluster.items.length} பேருந்துகள்`
                    : `${activeBusCluster.items.length} buses near this stop`}
                </div>
                {activeBusCluster.items.slice(0, 6).map((b) => (
                  <button
                    key={`${b.tripId}-${b.nearestStop.stopId}`}
                    type="button"
                    onClick={() => {
                      setActiveBusCluster(null);
                      onBusSelect?.(b.tripId, b.nearestStop.stopId);
                    }}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-1.5 py-1 text-left hover:bg-blue-50 cursor-pointer"
                  >
                    <span className="font-extrabold text-blue-700">{b.routeCode}</span>
                    <span className="truncate text-[11px] text-slate-600">
                      {b.scheduledTimeAtStop}
                    </span>
                  </button>
                ))}
              </div>
            </InfoWindow>
          )}

          {/* Active route stops */}
          {coordRouteStops.map((s, idx) => {
            const isBoard = s.stopId === boardingStopId;
            const isTransfer = s.stopId === transferStopId;
            const isDest =
              s.stopId === destinationStopId ||
              (!destinationStopId && idx === coordRouteStops.length - 1);
            const rawName = trPlace(s.stop.name);
            const destLabel =
              rawName.length > 18
                ? `${rawName.slice(0, 17)}…`
                : rawName;
            return (
              <AdvancedMarker
                key={`${s.stopId}-${s.stopSequence}-${idx}`}
                position={{ lat: s.stop.lat!, lng: s.stop.lng! }}
                title={`${s.stopSequence}. ${rawName}${isTransfer ? " (Transfer)" : ""}`}
                zIndex={isBoard ? 55 : isDest ? 50 : isTransfer ? 45 : 15}
              >
                {isBoard ? (
                  <div className="-translate-y-2 flex items-center gap-1.5 rounded-full bg-white px-2.5 py-0.5 text-[10px] font-extrabold text-slate-900 border-2 border-slate-900 shadow-md whitespace-nowrap">
                    <span className="h-2 w-2 rounded-full bg-slate-900 ring-2 ring-white" />
                    <span>
                      {rawName.length > 16 ? `${rawName.slice(0, 15)}…` : rawName}
                      {boardingWalkMinutes != null
                        ? lang === "ta"
                          ? ` · ${boardingWalkMinutes} நிமி. நடை`
                          : ` · ${boardingWalkMinutes} min walk`
                        : ""}
                    </span>
                  </div>
                ) : isDest ? (
                  <div className="flex items-center gap-1 rounded-md bg-slate-900 px-2 py-0.5 text-[10px] font-extrabold text-white border-2 border-white shadow-md whitespace-nowrap">
                    <span className="h-1.5 w-1.5 rounded-xs bg-rose-400" />
                    <span>{destLabel}</span>
                  </div>
                ) : (
                  <div
                    className={`rounded-full border-2 border-white shadow-xs ${isTransfer
                        ? "h-4 w-4 bg-amber-500 ring-4 ring-amber-400/40"
                        : "h-2 w-2 bg-slate-600"
                      }`}
                  />
                )}
              </AdvancedMarker>
            );
          })}

          {estimatedBusPosition && (
            <AdvancedMarker
              position={{
                lat: estimatedBusPosition.lat,
                lng: estimatedBusPosition.lng,
              }}
              title={estimatedBusPosition.label}
              zIndex={65}
            >
              <div className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-extrabold text-slate-900 border-2 border-dashed border-slate-900 shadow-md whitespace-nowrap">
                {estimatedBusPosition.shortLabel || "Bus"}
              </div>
            </AdvancedMarker>
          )}
        </Map>
      </APIProvider>

      {showingFocusedRoute && estimatedBusPosition && (
        <div
          className={`pointer-events-none absolute ${
            isMobile ? "bottom-7 left-2.5" : "bottom-7 left-3"
          } z-10 inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-white/95 px-2.5 py-1 text-[10px] font-bold text-slate-700 shadow-xs backdrop-blur`}
        >
          <span className="h-2.5 w-3.5 rounded-full border border-dashed border-slate-900 bg-white" />
          <span>{lang === "ta" ? "அட்டவணை பேருந்து இடம்" : "Scheduled position"}</span>
        </div>
      )}

      {onFloatingBack && (
        <button
          type="button"
          onClick={onFloatingBack}
          aria-label={backLabel ?? "Back"}
          className="absolute top-3 left-3 z-10 inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-md backdrop-blur hover:bg-white cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{backLabel ?? (lang === "ta" ? "பின்னால்" : "Back")}</span>
        </button>
      )}

      {onFloatingShare && (
        <button
          type="button"
          onClick={onFloatingShare}
          aria-label={lang === "ta" ? "பகிர்" : "Share"}
          className="absolute top-3 right-3 z-10 inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-md backdrop-blur hover:bg-white cursor-pointer"
        >
          {floatingCopied ? (
            <>
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              <span>{lang === "ta" ? "நகலெடுக்கப்பட்டது" : "Copied"}</span>
            </>
          ) : (
            <>
              <Share2 className="h-3.5 w-3.5" />
              <span>{lang === "ta" ? "பகிர்" : "Share"}</span>
            </>
          )}
        </button>
      )}

      {showRadius && onRadiusChange && !showingFocusedRoute && (
        <div className={`absolute ${isMobile ? "top-2.5 left-2.5" : "bottom-7 left-3"} z-10`}>
          <div className="relative">
            <button
              type="button"
              onClick={() => setRadiusMenuOpen((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 px-2.5 py-1 text-[11px] font-bold text-slate-800 shadow-sm backdrop-blur hover:bg-white cursor-pointer"
            >
              <span>
                {lang === "ta" ? `${radiusKm} கி.மீ.க்குள்` : `Within ${radiusKm} km`}
              </span>
              <ChevronDown className="h-3 w-3 text-slate-500" />
            </button>
            {radiusMenuOpen && (
              <div className="mt-1 flex items-center gap-1 rounded-full border border-slate-200 bg-white p-0.5 shadow-md">
                {[2, 5, 10].map((km) => (
                  <button
                    key={km}
                    type="button"
                    onClick={() => {
                      onRadiusChange(km);
                      setRadiusMenuOpen(false);
                    }}
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${radiusKm === km
                        ? "bg-slate-900 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                      }`}
                  >
                    {km} {lang === "ta" ? "கி.மீ." : "km"}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {onLocateMe && (
        <button
          type="button"
          onClick={onLocateMe}
          title={lang === "ta" ? "என் இடத்திற்கு மையப்படுத்து" : "Center on my location"}
          className={`absolute ${isMobile ? "bottom-4 right-3 h-9 w-9" : "bottom-6 right-3 h-10 w-10"} z-10 flex items-center justify-center rounded-full bg-white text-blue-600 shadow-md border border-slate-200 hover:bg-blue-50 cursor-pointer`}
        >
          <LocateFixed className={isMobile ? "h-4.5 w-4.5" : "h-5 w-5"} />
        </button>
      )}
    </div>
  );
}
