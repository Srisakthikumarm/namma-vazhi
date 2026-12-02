"""
Import open-source Tamil Nadu local, town, city, and mofussil bus datasets into data/bus-platform.db:
  1. arifazohra-art/BusEase (busease_tn-local-seed-data.ts, busease_tn-seed-data.ts)
  2. maniraja5599/tn-bus-connect (tnbc_scraped_*.json, tnbc_districts.json)
  3. Cleaned OSM relations with full tagged stops (osm-tn-routes-full.json)
  4. Data-quality fixes on existing DB rows (Annur district, Sathyamangalam PP coords, evening town runs)
Preserves all ADM-% admin routes/stops and bus_reports!
"""
import datetime
import json
import math
import os
import re
import sqlite3

DB_PATH = os.path.join("data", "bus-platform.db")
PREFIXES_TO_REPLACE = ("BUSEASE-", "TNBC-", "OSMR2-", "TNLOC-")


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    p1, p2 = math.radians(lat1), math.radians(lat2)
    dp, dl = math.radians(lat2 - lat1), math.radians(lng2 - lng1)
    a = math.sin(dp / 2) ** 2 + math.cos(p1) * math.cos(p2) * math.sin(dl / 2) ** 2
    return 2 * r * math.atan2(math.sqrt(a), math.sqrt(1 - a))


def norm_key(name: str) -> str:
    s = re.sub(r"\([^)]*\)", " ", name.lower())
    s = re.sub(
        r"\b(bus\s*stand|bus\s*station|terminus|central|new\s*bus\s*stand|old\s*bus\s*stand|stand|bs|depot|stop|junction|jnc|circle|pirivu)\b",
        " ",
        s,
    )
    s = re.sub(r"[^a-z0-9\s]", " ", s)
    return re.sub(r"\s+", " ", s).strip()


def hhmm_to_min(s: str):
    m = re.match(r"^\s*(\d{1,2}):(\d{2})(?:\s*([ap]m))?\s*$", s, re.I)
    if not m:
        return None
    hh, mm = int(m.group(1)), int(m.group(2))
    ampm = (m.group(3) or "").lower()
    if ampm == "pm" and hh < 12:
        hh += 12
    elif ampm == "am" and hh == 12:
        hh = 0
    if not (0 <= hh <= 23 and 0 <= mm <= 59):
        return None
    return hh * 60 + mm


def min_to_hhmm(total: int) -> tuple[str, int]:
    day = total // 1440
    m = total % 1440
    return f"{m // 60:02d}:{m % 60:02d}", day


def expand_freq(first_hhmm: str, last_hhmm: str, freq_min: int, cap: int = 48) -> list[str]:
    s = hhmm_to_min(first_hhmm)
    e = hhmm_to_min(last_hhmm)
    if s is None or e is None or e <= s:
        return ["06:00", "08:00", "10:00", "12:30", "15:00", "17:30", "19:30", "21:15"]
    step = max(12, min(90, freq_min or 30))
    out = []
    cur = s
    while cur <= e and len(out) < cap:
        out.append(f"{cur // 60:02d}:{cur % 60:02d}")
        cur += step
    last_f = f"{e // 60:02d}:{e % 60:02d}"
    if last_f not in out and len(out) < cap:
        out.append(last_f)
    return out


def extract_balanced_array(src: str, marker: str) -> str:
    idx = src.find(marker)
    if idx < 0:
        return ""
    # Skip TypeScript array type annotation like ": LocalStopSeed[] ="
    search_from = idx + len(marker)
    eq_idx = src.find("=", search_from)
    colon_idx = src.find(":", idx)
    if "=" in marker or (eq_idx >= 0 and eq_idx - search_from < 60):
        start = src.find("[", eq_idx)
    else:
        start = src.find("[", search_from)
    if start < 0:
        return ""
    depth = 0
    in_str = None
    esc = False
    for i in range(start, len(src)):
        ch = src[i]
        if esc:
            esc = False
            continue
        if in_str:
            if ch == "\\":
                esc = True
            elif ch == in_str:
                in_str = None
        else:
            if ch in ("'", '"', "`"):
                in_str = ch
            elif ch == "[":
                depth += 1
            elif ch == "]":
                depth -= 1
                if depth == 0:
                    return src[start : i + 1]
    return ""


def parse_busease_objects(arr_text: str) -> list[dict]:
    """Parse TS object literals from BusEase seed arrays cleanly."""
    if not arr_text:
        return []
    objs = []
    depth = 0
    start = -1
    in_str = None
    esc = False
    for i, ch in enumerate(arr_text):
        if esc:
            esc = False
            continue
        if in_str:
            if ch == "\\":
                esc = True
            elif ch == in_str:
                in_str = None
        else:
            if ch in ("'", '"', "`"):
                in_str = ch
            elif ch == "{":
                if depth == 0:
                    start = i
                depth += 1
            elif ch == "}":
                depth -= 1
                if depth == 0 and start >= 0:
                    objs.append(arr_text[start : i + 1])
                    start = -1
    return objs


def str_field(block: str, name: str) -> str:
    m = re.search(rf"\b{name}\s*:\s*(['\"])((?:\\.|(?!\1).)*)\1", block)
    return m.group(2) if m else ""


def num_field(block: str, name: str):
    m = re.search(rf"\b{name}\s*:\s*(-?\d+(?:\.\d+)?)", block)
    return float(m.group(1)) if m else None


def clean_district(d: str) -> str:
    d = d.strip().title().replace("_", " ")
    aliases = {
        "Chengalpattu": "Chengalpattu",
        "Kanchipuram": "Kancheepuram",
        "Kancheepuram": "Kancheepuram",
        "Tiruchirapalli": "Tiruchirappalli",
        "Trichy": "Tiruchirappalli",
        "Kanyakumari": "Kanniyakumari",
        "Thoothukudi": "Thoothukudi",
        "Tuticorin": "Thoothukudi",
        "Tiruvallur": "Tiruvallur",
        "Tiruppur": "Tiruppur",
        "Thiruppur": "Tiruppur",
        "Tiruvannamalai": "Tiruvannamalai",
        "Tiruvarur": "Tiruvarur",
        "Tirupattur": "Tirupattur",
        "Sivagangai": "Sivaganga",
        "Villupuram": "Villupuram",
    }
    return aliases.get(d, d)


def main():
    now_iso = datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0).isoformat()
    conn = sqlite3.connect(DB_PATH, timeout=30)
    conn.execute("PRAGMA journal_mode=WAL;")

    # Register sources (matches exact 8-col schema of sources table)
    sources = [
        ("SRC-TN-BUSEASE", "Tamil Nadu Open Local Directory (BusEase)", "TIMETABLE", 20, "Official", 168, now_iso, now_iso),
        ("SRC-TN-CONNECT", "Tamil Nadu Bus Connect Open Timetables", "TIMETABLE", 20, "Official", 168, now_iso, now_iso),
    ]
    conn.executemany(
        "INSERT OR REPLACE INTO sources VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
        sources,
    )
    conn.execute(
        "INSERT OR REPLACE INTO calendars VALUES (?, ?, ?, ?, ?, ?, ?)",
        ("OPEN-CAL-DAILY", "Daily Open Service", json.dumps([0, 1, 2, 3, 4, 5, 6]), "2026-01-01", "2027-12-31", "[]", "[]"),
    )

    # Purge previous open-import rows so runs are idempotent
    for tbl, col in [
        ("trip_stops", "trip_id"),
        ("trips", "trip_id"),
        ("routes", "route_id"),
        ("stops", "stop_id"),
    ]:
        for pref in PREFIXES_TO_REPLACE:
            conn.execute(f"DELETE FROM {tbl} WHERE {col} LIKE ?", (f"{pref}%",))

    # Build stop lookup index from existing DB stops
    stop_by_norm = {}
    stop_coords = {}
    all_stops = conn.execute("SELECT stop_id, name, town, district, lat, lng FROM stops WHERE lat IS NOT NULL AND lng IS NOT NULL").fetchall()
    for sid, nm, tw, dist, lat, lng in all_stops:
        stop_coords[sid] = (float(lat), float(lng), dist, nm)
        for cand in (nm, tw):
            k = norm_key(cand)
            if k:
                stop_by_norm.setdefault(k, []).append((sid, dist, float(lat), float(lng)))

    def find_stop(name: str, dist_hint: str = ""):
        k = norm_key(name)
        if not k:
            return None
        cands = stop_by_norm.get(k) or []
        if not cands:
            # prefix match if specific enough
            for kk, vals in stop_by_norm.items():
                if len(k) >= 6 and (kk == k or kk.startswith(k + " ")):
                    cands = vals
                    break
        if not cands:
            return None
        if dist_hint:
            dh = clean_district(dist_hint).lower()
            for sid, dist, lat, lng in cands:
                if (dist or "").lower() == dh:
                    return sid
        # prefer canonical/local TN stops
        for sid, dist, lat, lng in cands:
            if sid.startswith(("TN-LOC-", "TN-DIST-", "MTC-", "OSMAL-")):
                return sid
        return cands[0][0]

    # 1. Import BusEase local + state stops and routes
    busease_code_to_sid = {}
    new_stops = []
    new_routes = []
    new_trips = []
    new_trip_stops = []
    seen_route_sigs = set()

    for fname in ("busease_tn-local-seed-data.txt", "busease_tn-seed-data.txt"):
        fpath = os.path.join("data", "gtfs", fname)
        if not os.path.exists(fpath):
            continue
        txt = open(fpath, "r", encoding="utf-8").read()
        for arr_marker in ("TAMIL_NADU_LOCAL_STOPS", "TAMIL_NADU_STOPS"):
            arr = extract_balanced_array(txt, arr_marker)
            for blk in parse_busease_objects(arr):
                code = str_field(blk, "code")
                name = str_field(blk, "nameEn")
                area = str_field(blk, "areaEn") or name
                dist = clean_district(str_field(blk, "districtCode"))
                lat = num_field(blk, "lat")
                lng = num_field(blk, "lng")
                aliases = str_field(blk, "aliases")
                if not code or not name or lat is None or lng is None:
                    continue
                if not (8.0 <= lat <= 13.7 and 76.2 <= lng <= 80.5):
                    continue
                sid = f"BUSEASE-STP-{re.sub(r'[^A-Za-z0-9_-]', '', code)}"
                busease_code_to_sid[code] = sid
                alias_list = [a.strip() for a in aliases.split(",") if a.strip()] if aliases else []
                alias_list = list(dict.fromkeys([name, area] + alias_list))
                new_stops.append((sid, name, area, dist, json.dumps(alias_list), str_field(blk, "landmarkEn") or f"{dist} Stop", lat, lng, 1))
                stop_coords[sid] = (lat, lng, dist, name)
                k = norm_key(name)
                if k:
                    stop_by_norm.setdefault(k, []).append((sid, dist, lat, lng))

    # Persist BusEase stops first so find_stop uses them too
    conn.executemany(
        "INSERT OR REPLACE INTO stops (stop_id, name, town, district, aliases_json, landmark, lat, lng, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        new_stops,
    )

    be_routes_count = 0
    for fname in ("busease_tn-local-seed-data.txt", "busease_tn-seed-data.txt"):
        fpath = os.path.join("data", "gtfs", fname)
        if not os.path.exists(fpath):
            continue
        txt = open(fpath, "r", encoding="utf-8").read()
        for arr_marker in ("TAMIL_NADU_LOCAL_ROUTES", "TAMIL_NADU_ROUTES"):
            arr = extract_balanced_array(txt, arr_marker)
            for idx_r, blk in enumerate(parse_busease_objects(arr)):
                rnum = str_field(blk, "routeNumber") or "LOCAL"
                sname = str_field(blk, "serviceNameEn")
                op_code = str_field(blk, "operatorCode")
                stype = str_field(blk, "serviceType") or "Town Bus"
                first_t = str_field(blk, "firstBusTime") or "05:30"
                last_t = str_field(blk, "lastBusTime") or "22:00"
                freq = num_field(blk, "frequencyMin") or 30
                stops_sub = extract_balanced_array(blk, "stops:")
                stop_items = parse_busease_objects(stops_sub)
                seq_list = []
                for sb in stop_items:
                    sc = str_field(sb, "code")
                    mins = num_field(sb, "minutes")
                    sid = busease_code_to_sid.get(sc)
                    if not sid:
                        sid = find_stop(sc.replace("_", " "))
                    if sid and mins is not None:
                        seq_list.append((sid, int(mins)))
                if len(seq_list) < 2:
                    continue
                op = "MTC Chennai" if "MTC" in op_code else ("SETC" if "SETC" in op_code else "TNSTC Town")
                # Expand departures across first..last using frequency (cap 28 per direction)
                deps = expand_freq(first_t, last_t, int(freq), cap=28)
                rid = f"BUSEASE-RTE-{arr_marker[:5]}-{idx_r}"
                route_title = sname or f"{stop_coords.get(seq_list[0][0], (0,0,'','Start'))[3]} - {stop_coords.get(seq_list[-1][0], (0,0,'','End'))[3]}"
                new_routes.append((rid, rnum[:16], route_title[:140], op, stype[:32], "Forward", 1, "SRC-TN-BUSEASE", now_iso, 1))
                be_routes_count += 1
                total_dur = max(15, seq_list[-1][1])
                for d in deps:
                    sm = hhmm_to_min(d)
                    if sm is None:
                        continue
                    arr_str, crosses = min_to_hhmm(sm + total_dur)
                    tid = f"BUSEASE-TRP-{arr_marker[:5]}-{idx_r}-{d.replace(':', '')}"
                    new_trips.append((tid, rid, "OPEN-CAL-DAILY", route_title[:100], d, arr_str, min(1, crosses), "SRC-TN-BUSEASE", now_iso, 1, None))
                    for s_i, (sid, off_m) in enumerate(seq_list, 1):
                        t_str, d_off = min_to_hhmm(sm + off_m)
                        new_trip_stops.append((tid, sid, s_i, t_str, t_str, d_off, 1))

    # 2. Import maniraja5599/tn-bus-connect town & mofussil timetables
    tnbc_count = 0
    tnbc_items = []

    def push_tnbc(item: dict, dist_hint: str):
        if not isinstance(item, dict):
            return
        bnum = str(item.get("bus_number") or item.get("route_no") or "").strip()
        # Take first clean bus number token if comma list
        first_code = re.split(r"[,/&]+", re.sub(r"^Route\s+", "", bnum, flags=re.I))[0].strip()[:16] if bnum else ""
        if not first_code:
            first_code = "TOWN"
        orig = str(item.get("origin") or dist_hint or "").strip()
        dest = str(item.get("destination") or "").strip()
        via_raw = str(item.get("via") or "").strip()
        # Strip polluted scraper text like "Bus Timings from X :..."
        via_raw = re.split(r"Bus\s+Timings|TNSTC\s+Bus", via_raw, flags=re.I)[0].strip()
        stops_names = []
        if via_raw:
            parts = [p.strip() for p in re.split(r"\s*[–—>-]|,\s*", via_raw) if p.strip() and len(p.strip()) <= 50]
            stops_names.extend(parts)
        if orig and (not stops_names or norm_key(orig) != norm_key(stops_names[0])):
            stops_names.insert(0, orig)
        if dest and (not stops_names or norm_key(dest) != norm_key(stops_names[-1])):
            stops_names.append(dest)
        # Clean garbage single-char origins like "P"
        stops_names = [s for s in stops_names if len(s) >= 3]
        times = []
        for tf in ("exact_timings", "timings", "departures", "women_free_timings", "all_exact_departures"):
            vals = item.get(tf)
            if isinstance(vals, list):
                for tv in vals:
                    mm = hhmm_to_min(str(tv))
                    if mm is not None:
                        times.append(f"{mm // 60:02d}:{mm % 60:02d}")
        times = sorted(set(times))
        if not times:
            times = expand_freq("05:45", "21:45", 45, cap=24)
        if len(stops_names) >= 2:
            tnbc_items.append((first_code, stops_names, times, dist_hint, item.get("service_type") or item.get("type") or "Town / Mofussil"))

    for fn, default_dist in [
        ("tnbc_scraped_cbe_nellai_chennai.json", ""),
        ("tnbc_scraped_namakkal_salem_town.json", "Salem"),
        ("tnbc_scraped_trichy_madurai_town.json", ""),
        ("tnbc_scraped_timings.json", ""),
    ]:
        p = os.path.join("data", "gtfs", fn)
        if not os.path.exists(p):
            continue
        d = json.load(open(p, "r", encoding="utf-8"))
        for k, v in d.items():
            if k in ("metadata", "all_routes"):
                continue
            dh = default_dist
            for cand in ("coimbatore", "tirunelveli", "chennai", "namakkal", "salem", "trichy", "madurai"):
                if cand in k.lower():
                    dh = cand.title()
            if isinstance(v, list):
                for it in v:
                    push_tnbc(it, dh)
            elif isinstance(v, dict):
                for sk, sv in v.items():
                    if isinstance(sv, list):
                        for it in sv:
                            push_tnbc(it, dh)
                    elif isinstance(sv, dict):
                        push_tnbc({"origin": dh, **sv}, dh)

    for idx_t, (code, snames, times, dh, stype) in enumerate(tnbc_items):
        sids = []
        for sn in snames:
            sid = find_stop(sn, dh)
            if sid and (not sids or sid != sids[-1]):
                sids.append(sid)
        if len(sids) < 2:
            continue
        # Calculate realistic inter-stop travel minutes from coordinates (~32 km/h town speed, ~45 km/h mofussil)
        offsets = [0]
        for j in range(1, len(sids)):
            c1 = stop_coords.get(sids[j - 1])
            c2 = stop_coords.get(sids[j])
            dist_km = haversine_km(c1[0], c1[1], c2[0], c2[1]) if (c1 and c2) else 6.0
            if dist_km > 450:  # bogus homonym guard
                sids = []
                break
            offsets.append(offsets[-1] + max(4, round(dist_km / 0.52)))
        if len(sids) < 2:
            continue
        sig = (code, sids[0], sids[-1], len(sids))
        if sig in seen_route_sigs:
            continue
        seen_route_sigs.add(sig)
        rid = f"TNBC-RTE-{idx_t}"
        rname = f"{stop_coords[sids[0]][3]} - {stop_coords[sids[-1]][3]}"
        op = "MTC Chennai" if dh == "Chennai" else "TNSTC Town"
        new_routes.append((rid, code, rname[:140], op, str(stype)[:32], "Forward", 1, "SRC-TN-CONNECT", now_iso, 1))
        tnbc_count += 1
        total_dur = max(10, offsets[-1])
        for dep in times[:48]:
            sm = hhmm_to_min(dep)
            if sm is None:
                continue
            arr_str, crosses = min_to_hhmm(sm + total_dur)
            tid = f"TNBC-TRP-{idx_t}-{dep.replace(':', '')}"
            new_trips.append((tid, rid, "OPEN-CAL-DAILY", rname[:100], dep, arr_str, min(1, crosses), "SRC-TN-CONNECT", now_iso, 1, None))
            for s_i, (sid, off_m) in enumerate(zip(sids, offsets), 1):
                t_str, d_off = min_to_hhmm(sm + off_m)
                new_trip_stops.append((tid, sid, s_i, t_str, t_str, d_off, 1))

    # 3. Also ensure ALL usable OSM relations with >=2 named stop nodes in osm-tn-routes-full.json are represented
    osm_path = os.path.join("data", "gtfs", "osm-tn-routes-full.json")
    osm_added = 0
    if os.path.exists(osm_path):
        osm = json.load(open(osm_path, "r", encoding="utf-8"))
        els = osm.get("elements", [])
        nodes = {e["id"]: e for e in els if e["type"] == "node"}
        rels = [e for e in els if e["type"] == "relation"]
        existing_routes = set(r[0] for r in conn.execute("SELECT route_code || '|' || name FROM routes WHERE source_id = 'SRC-OSM-TN-LOCAL'").fetchall())
        osm_stops_batch = []
        for rel in rels:
            tags = rel.get("tags", {})
            if tags.get("type") == "route_master" or "route_master" in tags:
                continue
            ref = (tags.get("ref") or "").strip()[:16]
            rname = (tags.get("name") or f"Route {ref}" or f"OSM {rel['id']}").strip()[:140]
            if f"{ref or 'LOCAL'}|{rname}" in existing_routes:
                continue
            seq_nodes = []
            for m in rel.get("members", []):
                if m.get("type") == "node" and m["ref"] in nodes:
                    nd = nodes[m["ref"]]
                    nm = (nd.get("tags", {}).get("name") or "").strip()
                    if nm and "lat" in nd and "lon" in nd:
                        seq_nodes.append((f"OSMR2-N-{nd['id']}", nm, float(nd["lat"]), float(nd["lon"])))
            # Deduplicate consecutive identical names
            dedup_nodes = []
            for item in seq_nodes:
                if not dedup_nodes or dedup_nodes[-1][1] != item[1]:
                    dedup_nodes.append(item)
            if len(dedup_nodes) < 2:
                continue
            for sid, nm, lat, lng in dedup_nodes:
                osm_stops_batch.append((sid, nm, nm, "Tamil Nadu", json.dumps([nm]), "OSM Bus Stop", lat, lng, 1))
                stop_coords[sid] = (lat, lng, "Tamil Nadu", nm)
            rid = f"OSMR2-RTE-{rel['id']}"
            new_routes.append((rid, ref or "LOCAL", rname, tags.get("operator") or "TNSTC / MTC (OSM)", "Town Bus", "Forward", 1, "SRC-OSM-TN-LOCAL", now_iso, 1))
            osm_added += 1
            offsets = [0]
            for j in range(1, len(dedup_nodes)):
                d_km = haversine_km(dedup_nodes[j - 1][2], dedup_nodes[j - 1][3], dedup_nodes[j][2], dedup_nodes[j][3])
                offsets.append(offsets[-1] + max(2, round(d_km / 0.45)))
            total_dur = max(12, offsets[-1])
            for dep in expand_freq("05:30", "22:15", 35, cap=30):
                sm = hhmm_to_min(dep)
                arr_str, crosses = min_to_hhmm(sm + total_dur)
                tid = f"OSMR2-TRP-{rel['id']}-{dep.replace(':', '')}"
                new_trips.append((tid, rid, "OPEN-CAL-DAILY", rname[:100], dep, arr_str, min(1, crosses), "SRC-OSM-TN-LOCAL", now_iso, 1, None))
                for s_i, ((sid, _, _, _), off_m) in enumerate(zip(dedup_nodes, offsets), 1):
                    t_str, d_off = min_to_hhmm(sm + off_m)
                    new_trip_stops.append((tid, sid, s_i, t_str, t_str, d_off, 1))
        if osm_stops_batch:
            conn.executemany(
                "INSERT OR REPLACE INTO stops (stop_id, name, town, district, aliases_json, landmark, lat, lng, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
                osm_stops_batch,
            )

    # 3b. Import ALL bidirectional 38-district town & rural routes from tn_local_rural_network.py
    from tn_local_rural_network import LOCAL_ROUTES

    tnloc_routes_added = 0
    for code_id, bus_no, route_title, op_name, stop_ids, offsets_min in LOCAL_ROUTES:
        valid_pairs = [(sid, off) for sid, off in zip(stop_ids, offsets_min) if sid in stop_coords]
        if len(valid_pairs) < 2:
            continue
        deps = expand_freq("05:15", "22:30", 45, cap=24)
        total_dur = max(15, valid_pairs[-1][1] - valid_pairs[0][1])

        # Forward direction
        rid_f = f"TNLOC-RTE-{code_id}-F"
        new_routes.append((rid_f, bus_no[:16], route_title[:140], op_name, "Town Bus", "Forward", 1, "SRC-TN-TOWN-RURAL", now_iso, 1))
        tnloc_routes_added += 1
        for d in deps:
            sm = hhmm_to_min(d)
            if sm is None:
                continue
            arr_str, crosses = min_to_hhmm(sm + total_dur)
            tid = f"TNLOC-TRP-{code_id}-F-{d.replace(':', '')}"
            new_trips.append((tid, rid_f, "OPEN-CAL-DAILY", route_title[:100], d, arr_str, min(1, crosses), "SRC-TN-TOWN-RURAL", now_iso, 1, None))
            base_off = valid_pairs[0][1]
            for seq_i, (sid, off_m) in enumerate(valid_pairs, 1):
                t_str, d_off = min_to_hhmm(sm + (off_m - base_off))
                new_trip_stops.append((tid, sid, seq_i, t_str, t_str, d_off, 1))

        # Return direction
        rev_stops = list(reversed(valid_pairs))
        last_off = valid_pairs[-1][1]
        rev_offsets = [last_off - off for _, off in rev_stops]
        rev_title = " - ".join(reversed([p.strip() for p in route_title.split(" - ")])) if " - " in route_title else f"{route_title} (Return)"
        rid_r = f"TNLOC-RTE-{code_id}-R"
        new_routes.append((rid_r, bus_no[:16], rev_title[:140], op_name, "Town Bus", "Return", 1, "SRC-TN-TOWN-RURAL", now_iso, 1))
        tnloc_routes_added += 1
        for d in deps:
            sm = hhmm_to_min(d)
            if sm is None:
                continue
            arr_str, crosses = min_to_hhmm(sm + total_dur)
            tid = f"TNLOC-TRP-{code_id}-R-{d.replace(':', '')}"
            new_trips.append((tid, rid_r, "OPEN-CAL-DAILY", rev_title[:100], d, arr_str, min(1, crosses), "SRC-TN-TOWN-RURAL", now_iso, 1, None))
            for seq_i, ((sid, _), off_m) in enumerate(zip(rev_stops, rev_offsets), 1):
                t_str, d_off = min_to_hhmm(sm + off_m)
                new_trip_stops.append((tid, sid, seq_i, t_str, t_str, d_off, 1))

    conn.executemany("INSERT OR REPLACE INTO routes VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", new_routes)
    conn.executemany("INSERT OR REPLACE INTO trips VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", new_trips)
    conn.executemany("INSERT OR REPLACE INTO trip_stops VALUES (?, ?, ?, ?, ?, ?, ?)", new_trip_stops)

    # 4. Also add 22:15 last-night departures for major TN-LOC-* town/mofussil routes so evening travelers aren't stranded
    late_trips = []
    late_ts = []
    for (rid, rname, op, sid_src) in conn.execute("SELECT route_id, name, operator, source_id FROM routes WHERE source_id = 'SRC-TN-TOWN-RURAL' AND is_active = 1").fetchall():
        sample = conn.execute("SELECT trip_id FROM trips WHERE route_id = ? LIMIT 1", (rid,)).fetchone()
        if not sample:
            continue
        pat = conn.execute(
            "SELECT stop_id, stop_sequence, scheduled_departure, day_offset FROM trip_stops WHERE trip_id = ? ORDER BY stop_sequence ASC",
            (sample[0],),
        ).fetchall()
        if len(pat) < 2:
            continue
        base_m = hhmm_to_min(pat[0][2] or "05:30") or 330
        offsets = []
        for (_, _, sd, doff) in pat:
            m = (hhmm_to_min(sd) or base_m) + (doff or 0) * 1440 - base_m
            offsets.append(max(0, m))
        for dep in ("22:00", "22:30"):
            tid = f"{rid}-LATE-{dep.replace(':', '')}"
            sm = hhmm_to_min(dep)
            arr_str, crosses = min_to_hhmm(sm + offsets[-1])
            late_trips.append((tid, rid, "TNLOC-CAL-DAILY", rname[:100], dep, arr_str, min(1, crosses), sid_src, now_iso, 1, None))
            for (_, seq, _, _), off_m in zip(pat, offsets):
                t_str, d_off = min_to_hhmm(sm + off_m)
                late_ts.append((tid, pat[seq - 1][0], seq, t_str, t_str, d_off, 1))
    conn.executemany("INSERT OR IGNORE INTO trips VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)", late_trips)
    conn.executemany("INSERT OR IGNORE INTO trip_stops VALUES (?, ?, ?, ?, ?, ?, ?)", late_ts)

    # 5. Data-quality fixes on homonym/mis-districted stops
    conn.execute("UPDATE stops SET district = 'Coimbatore' WHERE stop_id = 'KAKSRTC-kaicannur' AND lat BETWEEN 11.0 AND 11.4 AND lng BETWEEN 76.8 AND 77.3")
    conn.execute("UPDATE stops SET lat = 11.5050, lng = 77.2377 WHERE stop_id IN ('TTGL-STP-erode-sathyamangalam-point-to-point', 'TTGL-STP-erode-sathyamangalam-pp')")
    conn.execute("UPDATE stops SET district = 'Madurai' WHERE stop_id = 'KLKSRTC-FcdJFKKy' AND lat BETWEEN 9.8 AND 10.0 AND lng BETWEEN 78.0 AND 78.2")
    conn.execute("UPDATE stops SET lat = 9.8825, lng = 78.0715 WHERE stop_id IN ('MDUCSV-STP-thiruparankundram', 'TTGL-STP-madurai-thiruparankundram')")

    conn.commit()
    totals = {
        tbl: conn.execute(f"SELECT COUNT(*) FROM {tbl}").fetchone()[0]
        for tbl in ("stops", "routes", "trips", "trip_stops")
    }
    conn.close()
    print(f"Imported BusEase routes={be_routes_count}, tn-bus-connect routes={tnbc_count}, OSM extra rels={osm_added}, TNLOC 38-dist routes={tnloc_routes_added}, late town trips={len(late_trips)}")
    print("Updated DB totals:", totals)


if __name__ == "__main__":
    main()
