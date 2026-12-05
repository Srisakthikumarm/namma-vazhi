"use client";

import { useEffect, useRef, useState } from "react";
import { ArrowLeft, Check, ChevronDown, LocateFixed, Share2 } from "lucide-react";
import type { NearbyBusItem, NearbyStopSummary, TripStopWithMeta } from "@/lib/types";
import { clusterNearbyBuses, GoogleTransitMap } from "./GoogleTransitMap";

interface TransitMapProps {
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

export function TransitMap(props: TransitMapProps) {
  const googleApiKey = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim();
  if (googleApiKey) {
    return <GoogleTransitMap apiKey={googleApiKey} {...props} />;
  }
  return <LeafletTransitMap {...props} />;
}

function LeafletTransitMap({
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
  onFloatingBack,
  onFloatingShare,
  floatingCopied = false,
  backLabel,
  highlightedTripId = null,
  highlightedStopId = null,
}: TransitMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerGroupRef = useRef<import("leaflet").LayerGroup | null>(null);
  const [radiusMenuOpen, setRadiusMenuOpen] = useState(false);

  const onMapClickRef = useRef(onMapClick);
  const onStopSelectRef = useRef(onStopSelect);
  const onBusSelectRef = useRef(onBusSelect);
  onMapClickRef.current = onMapClick;
  onStopSelectRef.current = onStopSelect;
  onBusSelectRef.current = onBusSelect;

  useEffect(() => {
    let active = true;

    async function init() {
      if (!containerRef.current || mapRef.current) return;
      const L = (await import("leaflet")).default;
      if (!active || !containerRef.current) return;

      const map = L.map(containerRef.current, {
        center: [centerLat, centerLng],
        zoom: 13,
        zoomControl: false,
      });

      // Clean Google-Maps-like Voyager light vector styling
      L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
        attribution: "&copy; OpenStreetMap &copy; CARTO",
        subdomains: "abcd",
        maxZoom: 19,
      }).addTo(map);

      const group = L.layerGroup().addTo(map);

      map.on("click", (e: import("leaflet").LeafletMouseEvent) => {
        onMapClickRef.current?.(e.latlng.lat, e.latlng.lng);
      });

      mapRef.current = map;
      layerGroupRef.current = group;
    }

    void init();

    return () => {
      active = false;
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
        layerGroupRef.current = null;
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function renderLayers() {
      const map = mapRef.current;
      const group = layerGroupRef.current;
      if (!map || !group) return;
      const L = (await import("leaflet")).default;
      if (cancelled) return;

      group.clearLayers();

      // 1. User GPS pin & radius ring
      const userIcon = L.divIcon({
        className: "",
        html: `<div style="width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #ffffff;box-shadow:0 0 0 5px rgba(37,99,235,0.25);"></div>`,
        iconSize: [16, 16],
        iconAnchor: [8, 8],
      });
      L.marker([centerLat, centerLng], { icon: userIcon })
        .bindPopup("<strong>Your Location</strong><br/><span style='font-size:11px;'>Tap anywhere on map to move pin</span>")
        .addTo(group);

      if (showRadius) {
        L.circle([centerLat, centerLng], {
          radius: radiusKm * 1000,
          color: "#2563eb",
          weight: 1.5,
          dashArray: "6 6",
          fillColor: "#3b82f6",
          fillOpacity: 0.06,
        }).addTo(group);
      }

      // Active route polyline(s)
      const coordStops = routeStops.filter(
        (s) => s.stop.lat != null && s.stop.lng != null
      );
      const coordSecondary = secondaryRouteStops.filter(
        (s) => s.stop.lat != null && s.stop.lng != null
      );
      const showingFocusedRoute = coordStops.length > 0 || coordSecondary.length > 0;

      // 2. Nearby bus stops & clustered buses (only when not focused on a selected route)
      if (!showingFocusedRoute) {
        for (const item of nearbyStops) {
          if (item.stop.lat == null || item.stop.lng == null) continue;
          const isSelected = item.stop.stopId === selectedStopId;
          const isHovered = item.stop.stopId === highlightedStopId;
          const stopIcon = L.divIcon({
            className: "",
            html: `<div style="width:${isHovered || isSelected ? 18 : 12}px;height:${isHovered || isSelected ? 18 : 12}px;border-radius:9999px;background:${isHovered || isSelected ? "#2563eb" : "#1e293b"};border:2px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.35);"></div>`,
            iconSize: [isHovered || isSelected ? 18 : 12, isHovered || isSelected ? 18 : 12],
            iconAnchor: [isHovered || isSelected ? 9 : 6, isHovered || isSelected ? 9 : 6],
          });
          const marker = L.marker([item.stop.lat, item.stop.lng], { icon: stopIcon });
          const routesHtml =
            item.routeCodes.length > 0
              ? `<div style="margin-top:4px;font-size:11px;color:#334155;">Buses: ${item.routeCodes.slice(0, 6).join(", ")}</div>`
              : "";
          marker.bindPopup(
            `<div style="min-width:150px;"><strong>${item.stop.name}</strong><div style="font-size:11px;color:#475569;">${item.stop.district} · ${item.walkMinutes} min walk</div>${routesHtml}</div>`
          );
          marker.on("click", () => {
            onStopSelectRef.current?.(item.stop.stopId);
          });
          marker.addTo(group);
        }

        for (const cluster of clusterNearbyBuses(nearbyBuses)) {
          const hasHl = Boolean(
            highlightedTripId && cluster.items.some((b) => b.tripId === highlightedTripId)
          );
          if (cluster.items.length === 1) {
            const bus = cluster.items[0];
            const busIcon = L.divIcon({
              className: "",
              html: `<div style="background:${hasHl ? "#2563eb" : "#0f172a"};color:#fff;font-weight:800;font-size:10px;padding:2px 7px;border-radius:9999px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);white-space:nowrap;">${bus.routeCode}</div>`,
              iconSize: [44, 20],
              iconAnchor: [22, 10],
            });
            const m = L.marker([cluster.lat, cluster.lng], { icon: busIcon });
            m.on("click", () => onBusSelectRef.current?.(bus.tripId, bus.nearestStop.stopId));
            m.addTo(group);
          } else {
            const cIcon = L.divIcon({
              className: "",
              html: `<div style="background:${hasHl ? "#0f172a" : "#1d4ed8"};color:#fff;font-weight:800;font-size:10px;padding:2px 8px;border-radius:9999px;border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,0.3);white-space:nowrap;">${cluster.items.length} buses</div>`,
              iconSize: [58, 22],
              iconAnchor: [29, 11],
            });
            const lines = cluster.items
              .slice(0, 5)
              .map((b) => `<div style="font-size:11px;"><strong>${b.routeCode}</strong> · ${b.scheduledTimeAtStop}</div>`)
              .join("");
            L.marker([cluster.lat, cluster.lng], { icon: cIcon })
              .bindPopup(`<div style="min-width:130px;">${lines}</div>`)
              .addTo(group);
          }
        }
      }

      const allBoundsPts: [number, number][] = [];

      if (coordStops.length >= 2) {
        const latLngs: [number, number][] = coordStops.map((s) => [
          s.stop.lat!,
          s.stop.lng!,
        ]);
        allBoundsPts.push(...latLngs);
        L.polyline(latLngs, {
          color: "#2563eb",
          weight: 5,
          opacity: 0.85,
        }).addTo(group);
      }

      if (coordSecondary.length >= 2) {
        const secLatLngs: [number, number][] = coordSecondary.map((s) => [
          s.stop.lat!,
          s.stop.lng!,
        ]);
        allBoundsPts.push(...secLatLngs);
        L.polyline(secLatLngs, {
          color: "#7c3aed",
          weight: 5,
          opacity: 0.85,
        }).addTo(group);
      }

      if (allBoundsPts.length >= 2) {
        for (const s of [...coordStops, ...coordSecondary]) {
          const isBoard = s.stopId === boardingStopId;
          const isTransfer = s.stopId === transferStopId;
          const isDest = s.stopId === destinationStopId;
          const color = isTransfer
            ? "#f59e0b"
            : isBoard
              ? "#059669"
              : isDest
                ? "#dc2626"
                : "#475569";
          const size = isTransfer ? 17 : isBoard || isDest ? 15 : 8;
          const rIcon = L.divIcon({
            className: "",
            html: `<div style="width:${size}px;height:${size}px;border-radius:9999px;background:${color};border:2px solid #fff;box-shadow:0 1px 3px rgba(0,0,0,0.3);"></div>`,
            iconSize: [size, size],
            iconAnchor: [size / 2, size / 2],
          });
          L.marker([s.stop.lat!, s.stop.lng!], { icon: rIcon })
            .bindPopup(
              `<strong>${s.stopSequence}. ${s.stop.name}${isTransfer ? " (Change Bus)" : ""}</strong><br/><span style="font-size:11px;">${s.stop.district} · ${s.scheduledArrival ?? s.scheduledDeparture ?? "—"}</span>`
            )
            .addTo(group);
        }

        if (estimatedBusPosition) {
          const busLabel = estimatedBusPosition.shortLabel || "Bus";
          const estIcon = L.divIcon({
            className: "",
            html: `<div style="background:#ffffff;color:#0f172a;font-weight:800;font-size:11px;padding:2px 8px;border-radius:9999px;border:2px dashed #0f172a;box-shadow:0 2px 8px rgba(0,0,0,0.22);white-space:nowrap;">${busLabel}</div>`,
            iconSize: [52, 22],
            iconAnchor: [26, 11],
          });
          L.marker([estimatedBusPosition.lat, estimatedBusPosition.lng], {
            icon: estIcon,
          })
            .bindPopup(
              `<strong>Scheduled Bus Position</strong><br/><span style='font-size:11px;'>${estimatedBusPosition.label}</span>`
            )
            .addTo(group);
        }

        map.fitBounds(L.latLngBounds(allBoundsPts), { padding: [30, 30], maxZoom: 14 });
      } else {
        const zoom = radiusKm <= 5 ? 13 : radiusKm <= 12 ? 12 : 11;
        map.setView([centerLat, centerLng], zoom);
      }
    }

    void renderLayers();
  }, [
    centerLat,
    centerLng,
    radiusKm,
    showRadius,
    nearbyStops,
    nearbyBuses,
    selectedStopId,
    routeStops,
    secondaryRouteStops,
    boardingStopId,
    transferStopId,
    destinationStopId,
    estimatedBusPosition,
    highlightedTripId,
    highlightedStopId,
  ]);

  const showingFocusedRoute = routeStops.some((s) => s.stop.lat != null && s.stop.lng != null);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-xs ${heightClass}`}
    >
      <div ref={containerRef} className="h-full w-full" />
      {onFloatingBack && (
        <button
          type="button"
          onClick={onFloatingBack}
          aria-label={backLabel ?? "Back"}
          className="absolute top-3 left-3 z-[400] inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-md backdrop-blur hover:bg-white cursor-pointer"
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
          className="absolute top-3 right-3 z-[400] inline-flex items-center gap-1 rounded-full border border-slate-200/90 bg-white/95 px-3 py-1.5 text-xs font-bold text-slate-900 shadow-md backdrop-blur hover:bg-white cursor-pointer"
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
        <div className={`absolute ${isMobile ? "top-2.5 left-2.5" : "bottom-3 left-3"} z-[400]`}>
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
                    className={`rounded-full px-2 py-0.5 text-[11px] font-bold transition-colors cursor-pointer ${
                      radiusKm === km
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
          className="absolute bottom-4 right-3 z-[400] flex h-9 w-9 items-center justify-center rounded-full bg-white text-blue-600 shadow-md border border-slate-200 hover:bg-blue-50 cursor-pointer"
        >
          <LocateFixed className="h-4.5 w-4.5" />
        </button>
      )}
    </div>
  );
}
