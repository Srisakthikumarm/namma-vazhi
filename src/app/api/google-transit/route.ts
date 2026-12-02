import { NextRequest, NextResponse } from "next/server";

interface GoogleTransitStep {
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
}

export async function GET(req: NextRequest) {
  const apiKey =
    process.env.GOOGLE_MAPS_API_KEY ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

  if (!apiKey || !apiKey.trim()) {
    return NextResponse.json({
      configured: false,
      routes: [],
    });
  }

  const sp = req.nextUrl.searchParams;
  const origin = sp.get("origin")?.trim();
  const destination = sp.get("destination")?.trim();
  const originLat = sp.get("originLat");
  const originLng = sp.get("originLng");
  const destLat = sp.get("destLat");
  const destLng = sp.get("destLng");

  if ((!origin && (!originLat || !originLng)) || (!destination && (!destLat || !destLng))) {
    return NextResponse.json(
      { error: "Origin and destination are required." },
      { status: 400 }
    );
  }

  const originPayload =
    originLat && originLng
      ? {
          location: {
            latLng: {
              latitude: Number(originLat),
              longitude: Number(originLng),
            },
          },
        }
      : { address: `${origin}, Tamil Nadu, India` };

  const destPayload =
    destLat && destLng
      ? {
          location: {
            latLng: {
              latitude: Number(destLat),
              longitude: Number(destLng),
            },
          },
        }
      : { address: `${destination}, India` };

  try {
    // Server-side proxy to Google Routes API v2 (avoids browser CORS per CF1)
    const res = await fetch(
      "https://routes.googleapis.com/directions/v2:computeRoutes",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": apiKey.trim(),
          "X-Goog-Maps-Solution-ID": "gmp_git_agentskills_v1",
          "X-Goog-FieldMask":
            "routes.duration,routes.distanceMeters,routes.legs.steps.travelMode,routes.legs.steps.staticDuration,routes.legs.steps.distanceMeters,routes.legs.steps.navigationInstruction,routes.legs.steps.transitDetails",
        },
        body: JSON.stringify({
          origin: originPayload,
          destination: destPayload,
          travelMode: "TRANSIT",
          computeAlternativeRoutes: true,
          transitPreferences: {
            allowedTravelModes: ["BUS"],
          },
          languageCode: "en",
          regionCode: "IN",
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        {
          configured: true,
          routes: [],
          error: `Google Routes API returned ${res.status}`,
          detail: errText.slice(0, 300),
        },
        { status: 200 }
      );
    }

    const data = (await res.json()) as {
      routes?: Array<{
        duration?: string;
        distanceMeters?: number;
        legs?: Array<{
          steps?: Array<{
            travelMode?: string;
            distanceMeters?: number;
            staticDuration?: string;
            navigationInstruction?: { instructions?: string };
            transitDetails?: {
              stopDetails?: {
                departureStop?: { name?: string };
                arrivalStop?: { name?: string };
                departureTime?: string;
                arrivalTime?: string;
              };
              headsign?: string;
              stopCount?: number;
              transitLine?: {
                name?: string;
                nameShort?: string;
              };
            };
          }>;
        }>;
      }>;
    };

    const straightKm =
      originLat && originLng && destLat && destLng
        ? (() => {
            const p1 = (Number(originLat) * Math.PI) / 180;
            const p2 = (Number(destLat) * Math.PI) / 180;
            const dp = p2 - p1;
            const dl = ((Number(destLng) - Number(originLng)) * Math.PI) / 180;
            const a =
              Math.sin(dp / 2) ** 2 +
              Math.cos(p1) * Math.cos(p2) * Math.sin(dl / 2) ** 2;
            return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
          })()
        : null;

    const parsedRoutes = (data.routes ?? [])
      .filter((r) => {
        if (straightKm == null || !r.distanceMeters) return true;
        const maxAllowedMeters = Math.max(25000, straightKm * 1000 * 3.5);
        return r.distanceMeters <= maxAllowedMeters;
      })
      .map((r, idx) => {
        const steps: GoogleTransitStep[] = [];
        for (const leg of r.legs ?? []) {
          for (const st of leg.steps ?? []) {
            const td = st.transitDetails;
            const mode = st.travelMode ?? (td ? "TRANSIT" : "WALK");
            const prev = steps[steps.length - 1];
            if (mode === "WALK" && prev && prev.travelMode === "WALK") {
              prev.distanceMeters =
                (prev.distanceMeters ?? 0) + (st.distanceMeters ?? 0);
              continue;
            }
            steps.push({
              travelMode: mode,
              distanceMeters: st.distanceMeters,
              staticDuration: st.staticDuration,
              instruction:
                mode === "WALK"
                  ? st.navigationInstruction?.instructions || "Walk to stop"
                  : st.navigationInstruction?.instructions,
              lineShortName: td?.transitLine?.nameShort,
              lineName: td?.transitLine?.name,
              headsign: td?.headsign,
              departureStop: td?.stopDetails?.departureStop?.name,
              arrivalStop: td?.stopDetails?.arrivalStop?.name,
              departureTime: td?.stopDetails?.departureTime,
              arrivalTime: td?.stopDetails?.arrivalTime,
              stopCount: td?.stopCount,
            });
          }
        }
        return {
          id: `google-transit-${idx}`,
          duration: r.duration ?? "",
          distanceMeters: r.distanceMeters ?? 0,
          steps,
          hasWalkingStep: steps.some((s) => s.travelMode === "WALK"),
        };
      });

    return NextResponse.json({
      configured: true,
      routes: parsedRoutes,
    });
  } catch (err) {
    return NextResponse.json(
      {
        configured: true,
        routes: [],
        error: (err as Error).message,
      },
      { status: 200 }
    );
  }
}
