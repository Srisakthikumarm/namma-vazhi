/**
 * Geocode Tamil Nadu villages, towns, bus stops, and bus stands so newly added
 * stops immediately appear at accurate coordinates on Google Maps & Near Me search.
 */

export async function geocodeStopLocation(
  stopName: string,
  district: string
): Promise<{ lat: number; lng: number } | null> {
  const cleanName = stopName.trim();
  const cleanDistrict = district.trim();
  if (!cleanName) return null;

  const query = cleanDistrict && !cleanName.toLowerCase().includes(cleanDistrict.toLowerCase())
    ? `${cleanName}, ${cleanDistrict}, Tamil Nadu, India`
    : `${cleanName}, Tamil Nadu, India`;

  // 1. Prefer Google Maps Geocoding API if configured
  const apiKey = (
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY ||
    ""
  ).trim();

  if (apiKey) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
        query
      )}&region=in&key=${encodeURIComponent(apiKey)}`;
      const res = await fetch(url, { signal: AbortSignal.timeout(4500) });
      if (res.ok) {
        const data = (await res.json()) as {
          status?: string;
          results?: Array<{ geometry?: { location?: { lat: number; lng: number } } }>;
        };
        const loc = data.results?.[0]?.geometry?.location;
        if (
          data.status === "OK" &&
          loc &&
          Number.isFinite(loc.lat) &&
          Number.isFinite(loc.lng) &&
          loc.lat >= 7.5 &&
          loc.lat <= 14.5 &&
          loc.lng >= 76.0 &&
          loc.lng <= 81.0
        ) {
          return {
            lat: Number(loc.lat.toFixed(6)),
            lng: Number(loc.lng.toFixed(6)),
          };
        }
      }
    } catch {
      // Fall back to OpenStreetMap Nominatim below
    }
  }

  // 2. Fallback: OpenStreetMap Nominatim (no API key required)
  try {
    const osmUrl = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(
      query
    )}`;
    const res = await fetch(osmUrl, {
      headers: { "User-Agent": "NammaVazhiTransit/2.0 (tamilnadu-bus-tracker)" },
      signal: AbortSignal.timeout(4500),
    });
    if (res.ok) {
      const rows = (await res.json()) as Array<{ lat?: string; lon?: string }>;
      const lat = Number(rows[0]?.lat);
      const lng = Number(rows[0]?.lon);
      if (
        Number.isFinite(lat) &&
        Number.isFinite(lng) &&
        lat >= 7.5 &&
        lat <= 14.5 &&
        lng >= 76.0 &&
        lng <= 81.0
      ) {
        return {
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
        };
      }
    }
  } catch {
    // Non-fatal fallback: quick-bus uses nearest district anchor
  }

  return null;
}
