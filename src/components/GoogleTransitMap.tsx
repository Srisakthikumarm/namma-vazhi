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
import { LocateFixed } from "lucide-react";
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
  const GRID = 0.004;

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
      map.fitBounds(bounds, 48);
    } else {
      map.panTo({ lat: centerLat, lng: centerLng });
      map.setZoom(radiusKm <= 5 ? 13 : radiusKm <= 12 ? 12 : 11);
    }

    return () => {
      circle?.setMap(null);
      polyline?.setMap(null);
      secondaryPolyline?.setMap(null);
    };
  }, [map, mapsLib, coreLib, centerLat, centerLng, radiusKm, showRadius, routeStops, secondaryRouteStops, roadPath, secondaryRoadPath, boardingStopId, destinationStopId, estimatedBusPosition]);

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
}: GoogleTransitMapProps) {
  const trPlace = (txt: string) => (lang === "ta" ? toTamilPlaceText(txt) : txt);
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
          />

          {/* User location pin */}
          <AdvancedMarker
            position={{ lat: centerLat, lng: centerLng }}
            title="Your Location"
          >
            <div className="h-4 w-4 rounded-full bg-blue-600 border-[3px] border-white shadow-md ring-4 ring-blue-500/25" />
          </AdvancedMarker>

          {/* Nearby stops (hidden when focused on a selected route) */}
          {!showingFocusedRoute &&
            nearbyStops.map((item) => {
              if (item.stop.lat == null || item.stop.lng == null) return null;
              const isSelected = item.stop.stopId === selectedStopId;
              return (
                <AdvancedMarker
                  key={item.stop.stopId}
                  position={{ lat: item.stop.lat, lng: item.stop.lng }}
                  title={item.stop.name}
                  onClick={() => {
                    setActiveBusCluster(null);
                    setActiveStopPopup(item);
                    onStopSelect?.(item.stop.stopId);
                  }}
                >
                  <div
                    className={`rounded-full border-2 border-white shadow-sm ${isSelected
                        ? "h-4 w-4 bg-blue-600"
                        : "h-3 w-3 bg-slate-800"
                      }`}
                  />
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
            if (cluster.items.length === 1) {
              const bus = cluster.items[0];
              return (
                <AdvancedMarker
                  key={cluster.id}
                  position={{ lat: cluster.lat, lng: cluster.lng }}
                  title={`Bus ${bus.routeCode}`}
                  onClick={() =>
                    onBusSelect?.(bus.tripId, bus.nearestStop.stopId)
                  }
                >
                  <div className="rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-extrabold text-white border-2 border-white shadow-md hover:bg-blue-700 cursor-pointer">
                    {bus.routeCode}
                  </div>
                </AdvancedMarker>
              );
            }
            return (
              <AdvancedMarker
                key={cluster.id}
                position={{ lat: cluster.lat, lng: cluster.lng }}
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
                <div className="rounded-full bg-blue-700 px-2.5 py-0.5 text-[10px] font-extrabold text-white border-2 border-white shadow-md cursor-pointer">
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
              >
                {isBoard ? (
                  <div className="flex items-center gap-1 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-extrabold text-white border-2 border-white shadow-md whitespace-nowrap">
                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                    <span>{lang === "ta" ? "உங்கள் நிறுத்தம்" : "Your stop"}</span>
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
            >
              <div className="rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-extrabold text-white border-2 border-white shadow-md whitespace-nowrap">
                {estimatedBusPosition.shortLabel || "Bus"}
              </div>
            </AdvancedMarker>
          )}
        </Map>
      </APIProvider>

      {showRadius && onRadiusChange ? (
        <div className="absolute bottom-7 left-3 z-10 flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 p-0.5 shadow-sm backdrop-blur">
          {[2, 5, 10].map((km) => (
            <button
              key={km}
              type="button"
              onClick={() => onRadiusChange(km)}
              className={`rounded-full px-2 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${radiusKm === km
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:bg-slate-100"
                }`}
            >
              {km} {lang === "ta" ? "கி.மீ." : "km"}
            </button>
          ))}
        </div>
      ) : (
        <div className="pointer-events-none absolute bottom-7 left-3 z-10 rounded-full border border-slate-200/80 bg-white/95 px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-sm backdrop-blur">
          {showRadius
            ? lang === "ta"
              ? `${radiusKm} கி.மீ.`
              : `Within ${radiusKm} km`
            : lang === "ta"
              ? "வழி வரைபடம்"
              : "Route Map"}
        </div>
      )}

      {onLocateMe && (
        <button
          type="button"
          onClick={onLocateMe}
          title="Center on my location"
          className="absolute bottom-6 right-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white text-blue-600 shadow-md border border-slate-200 hover:bg-blue-50 cursor-pointer"
        >
          <LocateFixed className="h-5 w-5" />
        </button>
      )}
    </div>
  );
}
