# Supabase Backend Connection Guide (Namma Vazhi · Tamil Nadu Transit)

The platform works out-of-the-box with local SQLite (`data/bus-platform.db`), and automatically mirrors reports, new bus routes, updates, and deletions to **Supabase Postgres** as soon as your project keys are added to `.env.local`.

## 1. Create a Free Supabase Project
1. Go to https://supabase.com and sign in.
2. Click **New Project**, choose **South Asia (Mumbai - ap-south-1)** for lowest latency in Tamil Nadu, and create the project.

## 2. Create All Tables & Security Policies
1. In your Supabase Dashboard, open **SQL Editor → New Query**.
2. Copy the entire contents of `supabase/schema.sql` from this repository and click **Run**.
3. Confirm the tables appear under **Table Editor**: `sources`, `stops`, `calendars`, `routes`, `trips`, `trip_stops`, `bus_reports`, `admin_users`, `audit_log`.

## 3. Add Keys to `.env.local`
In Supabase Dashboard → **Project Settings → API**, copy your URL and keys into `.env.local`:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-service-role-secret-key

# Admin Portal Login Credentials (change in production!)
ADMIN_LOGIN_ID=tnadmin
ADMIN_PASSWORD=your-strong-admin-password
ADMIN_SESSION_SECRET=random-32-char-secret
```

## 4. Upload Existing 38-District Schedules to Supabase
Run the bundled upload script once from the project root:

```bash
node scripts/sync-to-supabase.mjs
```

This pushes all Tamil Nadu stops, bus stands, routes, trips, stop timings, and passenger reports from `data/bus-platform.db` into Supabase Postgres.

## 5. Verify in Admin Portal
1. Open the hidden Admin Control Portal at **`http://localhost:3000/admin-portal`** (or press `Ctrl + Shift + A` / tap the **Namma Vazhi** logo 5 times on the home page).
2. Sign in with your `ADMIN_LOGIN_ID` & `ADMIN_PASSWORD`.
3. Open the **Backend & Supabase** tab and click **Test Supabase Connection** to confirm live Postgres table counts.
