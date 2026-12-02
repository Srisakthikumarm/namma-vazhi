import { NextRequest, NextResponse } from "next/server";

interface LatLngPoint {
  lat: number;
  lng: number;
}

export async function POST(req: NextRequest) {
  const apiKey =
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  if (!apiKey || !apiKey.trim()) {
    return NextResponse.json({ configured: false, encodedPolyline: null });
  }

  let body: { points?: LatLngPoint[] };
  try {
    body = (await req.json()) as { points?: LatLngPoint[] };
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const pts = (body.points ?? []).filter(
    (p) =>
      p &&
      Number.isFinite(p.lat) &&
      Number.isFinite(p.lng) &&
      Math.abs(p.lat) <= 90 &&
      Math.abs(p.lng) <= 180
  );

  // Deduplicate consecutive near-identical coordinates (< ~50m)
  const deduped: LatLngPoint[] = [];
  for (const p of pts) {
    const prev = deduped[deduped.length - 1];
    if (
      prev &&
      Math.abs(prev.lat - p.lat) < 0.0004 &&
      Math.abs(prev.lng - p.lng) < 0.0004
    ) {
      continue;
    }
    deduped.push(p);
  }

  if (deduped.length < 2) {
    return NextResponse.json({ configured: true, encodedPolyline: null });
  }

  // Google Routes API v2 supports up to 25 intermediate waypoints
  let sampled = deduped;
  if (deduped.length > 25) {
    const step = (deduped.length - 1) / 24;
    sampled = Array.from({ length: 25 }, (_, i) =>
      deduped[Math.min(deduped.length - 1, Math.round(i * step))]
    );
  }

  const origin = sampled[0];
  const destination = sampled[sampled.length - 1];
  const intermediates = sampled.slice(1, -1).map((p) => ({
    via: true,
    location: { latLng: { latitude: p.lat, longitude: p.lng } },
  }));

  try {
    const res = await fetch(
      "https://routes.googleapis.com/directions/v2:computeRoutes",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey.trim(),
          "X-Goog-Maps-Solution-ID": "gmp_git_agentskills_v1",
          "X-Goog-FieldMask": "routes.polyline.encodedPolyline",
        },
        body: JSON.stringify({
          origin: {
            location: { latLng: { latitude: origin.lat, longitude: origin.lng } },
          },
          destination: {
            location: {
              latLng: { latitude: destination.lat, longitude: destination.lng },
            },
          },
          ...(intermediates.length > 0 ? { intermediates } : {}),
          travelMode: "DRIVE",
          polylineQuality: "OVERVIEW",
          languageCode: "en",
          regionCode: "IN",
        }),
      }
    );

    if (!res.ok) {
      return NextResponse.json({ configured: true, encodedPolyline: null });
    }

    const data = (await res.json()) as {
      routes?: Array<{ polyline?: { encodedPolyline?: string } }>;
    };
    const encodedPolyline = data.routes?.[0]?.polyline?.encodedPolyline ?? null;
    return NextResponse.json({ configured: true, encodedPolyline });
  } catch {
    return NextResponse.json({ configured: true, encodedPolyline: null });
  }
}
