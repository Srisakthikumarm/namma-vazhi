# Namma Vazhi · Tamil Nadu Live Bus & Connecting Route Platform

Unified Tamil Nadu & interstate bus finder across all 38 districts, powered by **Next.js 15**, **Google Maps / Leaflet**, **SQLite (local dev)**, and **Supabase Postgres (production & cloud sync)**.

## Key Features
- **38-District Coverage**: Towns, villages, bus stands, and interstate corridors with road-aligned route polylines and live schedule progress estimates.
- **2-Leg Connecting Transfers & Feeder Bus Guidance**: Automatically links connecting routes (e.g., village stop -> feeder bus -> main highway bus to destination) on both search and Google Maps (`Leg 1` + `Transfer Hub` + `Leg 2`).
- **Commuter Feedback & Suggestions**: Report cancelled/wrong buses, route differences, timing issues, or suggest new bus routes.
- **Hidden Admin Control Center (`/admin-portal`)**: Cookie-authenticated Admin portal (`Namma Vazhi Ops`) to review reports, approve new buses with auto-geocoding in 1 click, toggle/delete routes, and monitor Supabase Postgres sync.

## Local Development
```bash
npm install
npm run dev
```

## Production Deployment (Vercel + Supabase)
1. Provision a Supabase project and run [`supabase/schema.sql`](supabase/schema.sql) and RPC helpers.
2. Upload schedules via:
   ```bash
   node scripts/sync-to-supabase.mjs
   ```
3. Configure these environment variables in Vercel Project Settings:
   - `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY`
   - `GOOGLE_MAPS_API_KEY`
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `ADMIN_LOGIN_ID`
   - `ADMIN_PASSWORD`
   - `ADMIN_SESSION_SECRET`
