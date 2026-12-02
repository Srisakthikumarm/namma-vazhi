import concurrent.futures
import json
import math
import os
import sqlite3
import time
import urllib.request
from collections import defaultdict

DB_PATH = os.path.join("data", "bus-platform.db")
OSRM_CACHE_PATH = os.path.join("data", "gtfs", "osrm-corridors.json")


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def time_to_mins(hhmm: str | None, day_offset: int = 0) -> int | None:
    if not hhmm or ":" not in hhmm:
        return None
    try:
        hh, mm = map(int, hhmm.split(":"))
        return hh * 60 + mm + day_offset * 1440
    except Exception:
        return None


def mins_to_hhmm(total_mins: int):
    day_off = total_mins // 1440
    rem = total_mins % 1440
    return f"{rem // 60:02d}:{rem % 60:02d}", day_off


def fetch_osrm_pair(pair):
    (lat1, lng1, lat2, lng2) = pair
    url = (
        f"https://router.project-osrm.org/route/v1/driving/"
        f"{lng1:.5f},{lat1:.5f};{lng2:.5f},{lat2:.5f}"
        "?overview=simplified&geometries=geojson"
    )
    req = urllib.request.Request(url, headers={"User-Agent": "TNBusPlatform/1.0"})
    try:
        with urllib.request.urlopen(req, timeout=6) as r:
            obj = json.loads(r.read().decode("utf-8", "ignore"))
        routes = obj.get("routes") or []
        if not routes:
            return None
        coords = routes[0]["geometry"]["coordinates"]  # [lng, lat]
        return [[round(c[1], 5), round(c[0], 5)] for c in coords]
    except Exception:
        return None


def point_to_segment_km(px: float, py: float, ax: float, ay: float, bx: float, by: float, cos_lat: float):
    # Planar projection in km around Tamil Nadu (~11 deg N)
    kx = 111.32
    ky = 111.32 * cos_lat
    abx = (bx - ax) * kx
    aby = (by - ay) * ky
    apx = (px - ax) * kx
    apy = (py - ay) * ky
    ab2 = abx * abx + aby * aby
    if ab2 <= 1e-9:
        return math.hypot(apx, apy), 0.0
    t = max(0.0, min(1.0, (apx * abx + apy * aby) / ab2))
    dx = apx - t * abx
    dy = apy - t * aby
    return math.hypot(dx, dy), t


def project_stop_onto_poly(lat: float, lng: float, poly, cum_km):
    cos_lat = math.cos(math.radians(lat))
    best_dist = 1e9
    best_along = 0.0
    for i in range(len(poly) - 1):
        ax, ay = poly[i]
        bx, by = poly[i + 1]
        d_km, t = point_to_segment_km(lat, lng, ax, ay, bx, by, cos_lat)
        if d_km < best_dist:
            best_dist = d_km
            seg_len = cum_km[i + 1] - cum_km[i]
            best_along = cum_km[i] + t * seg_len
    return best_dist, best_along


def stop_priority(stop_id: str, name: str, landmark: str):
    is_stand = "bus stand" in name.lower() or "bus stand" in landmark.lower() or "bus station" in landmark.lower()
    if stop_id.startswith(("TN-DIST-", "OS-HUB-")):
        return (0, 0 if is_stand else 1)
    if stop_id.startswith(("OSMAL-", "KOWAY-", "TNONE-", "MTC-", "OSMTN-")):
        return (1, 0 if is_stand else 1)
    if stop_id.startswith(("TN-LOC-", "MDUCSV-")):
        return (2, 0 if is_stand else 1)
    if stop_id.startswith("OSMPLC-"):
        return (3, 0 if "Town" in landmark or "Suburb" in landmark else 1)
    return (4, 1)


def main():
    conn = sqlite3.connect(DB_PATH)
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA synchronous=NORMAL")

    print("Scanning routes needing intermediate along-road bus stops...")
    sparse_routes = [
        r[0]
        for r in conn.execute(
            """
            SELECT r.route_id
            FROM routes r
            JOIN trips t ON t.route_id = r.route_id
            JOIN trip_stops ts ON ts.trip_id = t.trip_id
            WHERE r.route_id NOT LIKE 'MTC-%'
            GROUP BY r.route_id
            HAVING MAX(ts.stop_sequence) <= 4
            """
        ).fetchall()
    ]
    print(f"  Found {len(sparse_routes)} routes with <= 4 stops")
    if not sparse_routes:
        conn.close()
        return

    # Load stop coordinates
    stops_info = {}
    spatial_grid = defaultdict(list)
    grid_step = 0.04  # ~4.4 km

    for row in conn.execute(
        """
        SELECT stop_id, name, district, landmark, lat, lng
        FROM stops
        WHERE is_active = 1 AND lat IS NOT NULL AND lng IS NOT NULL
        """
    ):
        sid, name, dist, lmark, lat, lng = row
        stops_info[sid] = (name, dist or "", lmark or "", float(lat), float(lng))
        if (
            "Area Stop" in (lmark or "")
            or sid.startswith(("KLKSRTC-", "KAKSRTC-", "APSRTC-"))
        ):
            continue
        gx = int(math.floor(float(lat) / grid_step))
        gy = int(math.floor(float(lng) / grid_step))
        prio = stop_priority(sid, name, lmark or "")
        spatial_grid[(gx, gy)].append((sid, name, float(lat), float(lng), prio))

    print(f"  Indexed {sum(len(v) for v in spatial_grid.values())} verified road-eligible stops into spatial grid")

    # Gather representative trip per route & all trips per route
    trips_by_route = defaultdict(list)
    ph_chunk = 500
    for i in range(0, len(sparse_routes), ph_chunk):
        chunk = sparse_routes[i : i + ph_chunk]
        ph = ",".join("?" * len(chunk))
        for tid, rid in conn.execute(
            f"SELECT trip_id, route_id FROM trips WHERE route_id IN ({ph}) AND is_active = 1",
            chunk,
        ):
            trips_by_route[rid].append(tid)

    # Load all trip_stops for those routes cleanly
    route_base_stops = {}
    unique_pairs = set()

    for rid in sparse_routes:
        tids = trips_by_route.get(rid)
        if not tids:
            continue
        sample_tid = tids[0]
        rows = conn.execute(
            """
            SELECT ts.stop_id, ts.scheduled_arrival, ts.scheduled_departure, ts.day_offset
            FROM trip_stops ts
            WHERE ts.trip_id = ?
            ORDER BY ts.stop_sequence ASC
            """,
            (sample_tid,),
        ).fetchall()
        if len(rows) < 2:
            continue
        route_base_stops[rid] = rows
        for idx in range(len(rows) - 1):
            s1, s2 = rows[idx][0], rows[idx + 1][0]
            if s1 not in stops_info or s2 not in stops_info:
                continue
            lat1, lng1 = stops_info[s1][3], stops_info[s1][4]
            lat2, lng2 = stops_info[s2][3], stops_info[s2][4]
            d = haversine_km(lat1, lng1, lat2, lng2)
            if 1.5 <= d <= 180.0:
                key = (round(lat1, 3), round(lng1, 3), round(lat2, 3), round(lng2, 3))
                unique_pairs.add(key)

    print(f"  Unique highway segments (1.5-180 km): {len(unique_pairs)}")

    osrm_cache = {}
    if os.path.exists(OSRM_CACHE_PATH):
        try:
            with open(OSRM_CACHE_PATH, "r", encoding="utf-8") as f:
                osrm_cache = json.load(f)
            print(f"  Loaded {len(osrm_cache)} cached OSRM road polylines")
        except Exception:
            osrm_cache = {}

    missing = [p for p in unique_pairs if f"{p[0]},{p[1]}->{p[2]},{p[3]}" not in osrm_cache]
    missing.sort(key=lambda p: haversine_km(p[0], p[1], p[2], p[3]))
    if missing:
        to_fetch = missing[:4600]
        print(f"  Fetching OSRM road paths for {len(to_fetch)} remaining corridors...", flush=True)
        done_cnt = 0
        with concurrent.futures.ThreadPoolExecutor(max_workers=24) as ex:
            future_map = {ex.submit(fetch_osrm_pair, p): p for p in to_fetch}
            for fut in concurrent.futures.as_completed(future_map):
                p = future_map[fut]
                k = f"{p[0]},{p[1]}->{p[2]},{p[3]}"
                poly = fut.result()
                if poly:
                    osrm_cache[k] = poly
                done_cnt += 1
                if done_cnt % 500 == 0:
                    print(f"    OSRM progress: {done_cnt}/{len(to_fetch)}", flush=True)
                    with open(OSRM_CACHE_PATH, "w", encoding="utf-8") as f:
                        json.dump(osrm_cache, f)
        with open(OSRM_CACHE_PATH, "w", encoding="utf-8") as f:
            json.dump(osrm_cache, f)
        print(f"  Saved {len(osrm_cache)} total OSRM road polylines")

    # Precompute ordered intermediate stop list per unique segment key
    segment_mid_cache = {}

    def get_intermediate_stops(lat1: float, lng1: float, lat2: float, lng2: float, endpoint_names_lower):
        seg_key = f"{round(lat1, 3)},{round(lng1, 3)}->{round(lat2, 3)},{round(lng2, 3)}"
        if seg_key in segment_mid_cache:
            return segment_mid_cache[seg_key]

        poly = osrm_cache.get(seg_key)
        if not poly or len(poly) < 2:
            poly = [[lat1, lng1], [lat2, lng2]]

        cum_km = [0.0]
        for i in range(len(poly) - 1):
            cum_km.append(cum_km[-1] + haversine_km(poly[i][0], poly[i][1], poly[i + 1][0], poly[i + 1][1]))
        total_km = cum_km[-1]
        if total_km < 1.5:
            segment_mid_cache[seg_key] = []
            return []

        min_lat = min(p[0] for p in poly) - 0.015
        max_lat = max(p[0] for p in poly) + 0.015
        min_lng = min(p[1] for p in poly) - 0.015
        max_lng = max(p[1] for p in poly) + 0.015

        gx0, gx1 = int(math.floor(min_lat / grid_step)), int(math.floor(max_lat / grid_step))
        gy0, gy1 = int(math.floor(min_lng / grid_step)), int(math.floor(max_lng / grid_step))

        candidates = []
        seen_ids = set()
        max_perp = 0.65 if total_km <= 50 else 0.85

        for gx in range(gx0, gx1 + 1):
            for gy in range(gy0, gy1 + 1):
                for sid, sname, slat, slng, prio in spatial_grid.get((gx, gy), ()):
                    if sid in seen_ids:
                        continue
                    seen_ids.add(sid)
                    if not (min_lat <= slat <= max_lat and min_lng <= slng <= max_lng):
                        continue
                    nl = sname.strip().lower()
                    if nl in endpoint_names_lower:
                        continue
                    perp_km, along_km = project_stop_onto_poly(slat, slng, poly, cum_km)
                    frac = along_km / total_km
                    if perp_km <= max_perp and 0.03 <= frac <= 0.97:
                        candidates.append((along_km, prio, perp_km, sid, nl, frac))

        candidates.sort(key=lambda x: (x[0], x[1], x[2]))

        min_gap_km = 0.70 if total_km <= 45 else (1.8 if total_km <= 110 else 4.5)
        selected = []
        used_names = set(endpoint_names_lower)

        for along_km, prio, perp_km, sid, nl, frac in candidates:
            if nl in used_names:
                continue
            if selected and (along_km - selected[-1][0]) < min_gap_km:
                # Replace previous if new one has strictly higher priority (e.g. OSM Bus Stop vs village label)
                if prio < selected[-1][1]:
                    used_names.discard(selected[-1][4])
                    selected[-1] = (along_km, prio, perp_km, sid, nl, frac)
                    used_names.add(nl)
                continue
            selected.append((along_km, prio, perp_km, sid, nl, frac))
            used_names.add(nl)
            if len(selected) >= 18:
                break

        res = [(s[3], s[5]) for s in selected]
        segment_mid_cache[seg_key] = res
        return res

    print("Expanding sparse routes with real along-road bus stops...")
    enriched_routes = 0
    enriched_trips = 0
    del_tids = []
    ins_rows = []

    for rid in sparse_routes:
        tids = trips_by_route.get(rid)
        if not tids:
            continue
        # Fetch full trip_stops per trip only once for timing offsets
        sample_tid = tids[0]
        base_rows = route_base_stops.get(rid)
        if not base_rows:
            continue

        endpoint_names = {
            stops_info[r[0]][0].strip().lower()
            for r in base_rows
            if r[0] in stops_info
        }

        # Build expanded sequence template: list of (stop_id, seg_idx, frac_within_seg)
        expanded_template = []
        added_mid = 0
        for seg_idx in range(len(base_rows) - 1):
            s1, s2 = base_rows[seg_idx][0], base_rows[seg_idx + 1][0]
            expanded_template.append((s1, seg_idx, 0.0))
            if s1 in stops_info and s2 in stops_info:
                lat1, lng1 = stops_info[s1][3], stops_info[s1][4]
                lat2, lng2 = stops_info[s2][3], stops_info[s2][4]
                if 1.5 <= haversine_km(lat1, lng1, lat2, lng2) <= 180.0:
                    mids = get_intermediate_stops(lat1, lng1, lat2, lng2, endpoint_names)
                    for mid_sid, frac in mids:
                        expanded_template.append((mid_sid, seg_idx, frac))
                        added_mid += 1
        expanded_template.append((base_rows[-1][0], len(base_rows) - 1, 0.0))

        if added_mid == 0:
            continue

        enriched_routes += 1
        # Update every trip belonging to this route cleanly
        ph_t = ",".join("?" * len(tids))
        all_ts = conn.execute(
            f"""
            SELECT trip_id, stop_sequence, scheduled_arrival, scheduled_departure, day_offset
            FROM trip_stops
            WHERE trip_id IN ({ph_t})
            ORDER BY trip_id, stop_sequence ASC
            """,
            tids,
        ).fetchall()

        per_trip_times = defaultdict(list)
        for tid, _seq, arr_s, dep_s, day_off in all_ts:
            per_trip_times[tid].append((arr_s, dep_s, day_off))

        for tid in tids:
            t_list = per_trip_times.get(tid)
            if not t_list or len(t_list) != len(base_rows):
                continue
            del_tids.append((tid,))
            enriched_trips += 1
            for seq_num, (sid, seg_idx, frac) in enumerate(expanded_template, start=1):
                if frac == 0.0:
                    arr_s, dep_s, day_off = t_list[seg_idx]
                    ins_rows.append((tid, sid, seq_num, arr_s, dep_s, day_off, 1))
                else:
                    a_arr, a_dep, a_day = t_list[seg_idx]
                    b_arr, b_dep, b_day = t_list[seg_idx + 1]
                    m_start = time_to_mins(a_dep or a_arr, a_day)
                    m_end = time_to_mins(b_arr or b_dep, b_day)
                    if m_start is not None and m_end is not None and m_end >= m_start:
                        m_mid = round(m_start + frac * (m_end - m_start))
                        hhmm, doff = mins_to_hhmm(m_mid)
                        ins_rows.append((tid, sid, seq_num, hhmm, hhmm, doff, 1))
                    else:
                        ins_rows.append((tid, sid, seq_num, a_dep, a_dep, a_day, 1))

    if del_tids:
        print(f"  Writing {len(ins_rows)} enriched stop_times across {enriched_routes} routes ({enriched_trips} trips)...", flush=True)
        for i in range(0, len(del_tids), 5000):
            conn.executemany("DELETE FROM trip_stops WHERE trip_id = ?", del_tids[i : i + 5000])
        for i in range(0, len(ins_rows), 20000):
            conn.executemany("INSERT INTO trip_stops VALUES (?, ?, ?, ?, ?, ?, ?)", ins_rows[i : i + 20000])
        conn.commit()
    conn.close()
    print(f"Done! Enriched {enriched_routes} routes / {enriched_trips} trips with intermediate road bus stops.")


if __name__ == "__main__":
    main()
