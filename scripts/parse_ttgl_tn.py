import html as htmllib
import json
import os
import re
from collections import defaultdict

POSTS_PATH = os.path.join("data", "gtfs", "ttgl-tn-posts.json")
OUT_PATH = os.path.join("data", "gtfs", "ttgl-tn-parsed.json")

TOWN_TO_DISTRICT = {
    "ariyalur": "Ariyalur", "jayankondam": "Ariyalur", "sendurai": "Ariyalur",
    "chengalpattu": "Chengalpattu", "tambaram": "Chengalpattu", "chromepet": "Chengalpattu",
    "pallavaram": "Chengalpattu", "guduvanchery": "Chengalpattu", "kelambakkam": "Chengalpattu",
    "thiruporur": "Chengalpattu", "mamallapuram": "Chengalpattu", "mahabalipuram": "Chengalpattu",
    "madurantakam": "Chengalpattu", "maraimalai nagar": "Chengalpattu", "kalpakkam": "Chengalpattu",
    "chennai": "Chennai", "koyambedu": "Chennai", "cmbt": "Chennai", "madhavaram": "Chennai",
    "guindy": "Chennai", "t nagar": "Chennai", "adyar": "Chennai", "thiruvanmiyur": "Chennai",
    "velachery": "Chennai", "anna nagar": "Chennai", "ambattur": "Chennai", "broadway": "Chennai",
    "kilambakkam": "Chengalpattu",
    "coimbatore": "Coimbatore", "gandhipuram": "Coimbatore", "ukkadam": "Coimbatore",
    "singanallur": "Coimbatore", "pollachi": "Coimbatore", "mettupalayam": "Coimbatore",
    "valparai": "Coimbatore", "annur": "Coimbatore", "sulur": "Coimbatore", "somanur": "Coimbatore",
    "kinathukadavu": "Coimbatore", "karumathampatti": "Coimbatore", "thondamuthur": "Coimbatore",
    "marudhamalai": "Coimbatore", "siruvani": "Coimbatore", "karamadai": "Coimbatore",
    "periyanaickenpalayam": "Coimbatore", "anaimalai": "Coimbatore",
    "cuddalore": "Cuddalore", "chidambaram": "Cuddalore", "neyveli": "Cuddalore",
    "panruti": "Cuddalore", "vriddhachalam": "Cuddalore", "virudhachalam": "Cuddalore",
    "kattumannarkoil": "Cuddalore", "tittakudi": "Cuddalore",
    "dharmapuri": "Dharmapuri", "harur": "Dharmapuri", "palacode": "Dharmapuri",
    "pennagaram": "Dharmapuri", "hogenakkal": "Dharmapuri", "pappireddipatti": "Dharmapuri",
    "dindigul": "Dindigul", "palani": "Dindigul", "kodaikanal": "Dindigul",
    "oddanchatram": "Dindigul", "batlagundu": "Dindigul", "natham": "Dindigul",
    "nilakottai": "Dindigul", "vedasandur": "Dindigul",
    "erode": "Erode", "gobichettipalayam": "Erode", "gobi": "Erode", "sathyamangalam": "Erode",
    "bhavani": "Erode", "perundurai": "Erode", "anthiyur": "Erode", "kodumudi": "Erode",
    "chennimalai": "Erode", "modakkurichi": "Erode", "bannari": "Erode", "thalavadi": "Erode",
    "kallakurichi": "Kallakurichi", "ulundurpet": "Kallakurichi", "ulundurpettai": "Kallakurichi",
    "sankarapuram": "Kallakurichi", "tirukkoyilur": "Kallakurichi", "chinnasalem": "Kallakurichi",
    "kalvarayan": "Kallakurichi",
    "kanchipuram": "Kancheepuram", "kancheepuram": "Kancheepuram", "sriperumbudur": "Kancheepuram",
    "uthiramerur": "Kancheepuram", "wallajabad": "Kancheepuram", "kundrathur": "Kancheepuram",
    "nagercoil": "Kanniyakumari", "kanyakumari": "Kanniyakumari", "kanniyakumari": "Kanniyakumari",
    "marthandam": "Kanniyakumari", "thuckalay": "Kanniyakumari", "colachel": "Kanniyakumari",
    "karungal": "Kanniyakumari", "kulasekharam": "Kanniyakumari", "aralvaimozhi": "Kanniyakumari",
    "karur": "Karur", "kulithalai": "Karur", "aravakurichi": "Karur", "krishnarayapuram": "Karur",
    "pallapatti": "Karur",
    "krishnagiri": "Krishnagiri", "hosur": "Krishnagiri", "denkanikottai": "Krishnagiri",
    "pochampalli": "Krishnagiri", "uthangarai": "Krishnagiri", "bargur": "Krishnagiri",
    "madurai": "Madurai", "melur": "Madurai", "thirumangalam": "Madurai", "usilampatti": "Madurai",
    "vadipatti": "Madurai", "peraiyur": "Madurai", "mattuthavani": "Madurai", "arappalayam": "Madurai",
    "periyar": "Madurai", "alagar kovil": "Madurai", "alanganallur": "Madurai",
    "mayiladuthurai": "Mayiladuthurai", "sirkazhi": "Mayiladuthurai", "tarangambadi": "Mayiladuthurai",
    "kuthalam": "Mayiladuthurai", "poompuhar": "Mayiladuthurai",
    "nagapattinam": "Nagapattinam", "velankanni": "Nagapattinam", "vedaranyam": "Nagapattinam",
    "kilvelur": "Nagapattinam", "kodiakkarai": "Nagapattinam",
    "namakkal": "Namakkal", "rasipuram": "Namakkal", "tiruchengode": "Namakkal",
    "paramathi velur": "Namakkal", "kolli hills": "Namakkal", "sendamangalam": "Namakkal",
    "ooty": "Nilgiris", "udhagamandalam": "Nilgiris", "nilgiris": "Nilgiris",
    "coonoor": "Nilgiris", "kotagiri": "Nilgiris", "gudalur": "Nilgiris", "pandalur": "Nilgiris",
    "masinagudi": "Nilgiris", "avalanche": "Nilgiris", "pykara": "Nilgiris", "hosahatty": "Nilgiris",
    "perambalur": "Perambalur", "veppanthattai": "Perambalur", "kunnam": "Perambalur",
    "pudukkottai": "Pudukkottai", "pudukottai": "Pudukkottai", "aranthangi": "Pudukkottai",
    "ponnamaravathi": "Pudukkottai", "illuppur": "Pudukkottai", "alangkudi": "Pudukkottai",
    "ramanathapuram": "Ramanathapuram", "rameswaram": "Ramanathapuram", "paramakudi": "Ramanathapuram",
    "mudukulathur": "Ramanathapuram", "keelakarai": "Ramanathapuram", "thondi": "Ramanathapuram",
    "ranipet": "Ranipet", "arcot": "Ranipet", "walajapet": "Ranipet", "arakkonam": "Ranipet",
    "sholinghur": "Ranipet",
    "salem": "Salem", "attur": "Salem", "mettur": "Salem", "yercaud": "Salem",
    "sankari": "Salem", "omalur": "Salem", "edappadi": "Salem", "vazhapadi": "Salem",
    "sivaganga": "Sivaganga", "sivagangai": "Sivaganga", "karaikudi": "Sivaganga",
    "devakottai": "Sivaganga", "manamadurai": "Sivaganga", "tiruppattur": "Sivaganga",
    "singampunari": "Sivaganga", "ilayangudi": "Sivaganga",
    "tenkasi": "Tenkasi", "sankarankovil": "Tenkasi", "sankarankoil": "Tenkasi",
    "shencottai": "Tenkasi", "sengottai": "Tenkasi", "courtallam": "Tenkasi", "kadayanallur": "Tenkasi",
    "alangulam": "Tenkasi",
    "thanjavur": "Thanjavur", "kumbakonam": "Thanjavur", "pattukkottai": "Thanjavur",
    "peravurani": "Thanjavur", "orathanadu": "Thanjavur", "thiruvaiyaru": "Thanjavur",
    "papanasam": "Thanjavur",
    "theni": "Theni", "bodinayakanur": "Theni", "bodi": "Theni", "cumbum": "Theni",
    "periyakulam": "Theni", "uthamapalayam": "Theni", "andipatti": "Theni", "chinnamanur": "Theni",
    "kumily": "Theni",
    "thoothukudi": "Thoothukudi", "tuticorin": "Thoothukudi", "tiruchendur": "Thoothukudi",
    "kovilpatti": "Thoothukudi", "srivaikuntam": "Thoothukudi", "ettayapuram": "Thoothukudi",
    "sathankulam": "Thoothukudi", "vilathikulam": "Thoothukudi", "kayalpattinam": "Thoothukudi",
    "trichy": "Tiruchirappalli", "tiruchirappalli": "Tiruchirappalli", "srirangam": "Tiruchirappalli",
    "manapparai": "Tiruchirappalli", "thuraiyur": "Tiruchirappalli", "lalgudi": "Tiruchirappalli",
    "musiri": "Tiruchirappalli", "samayapuram": "Tiruchirappalli", "chathiram": "Tiruchirappalli",
    "panjapur": "Tiruchirappalli",
    "tirunelveli": "Tirunelveli", "palayamkottai": "Tirunelveli", "ambasamudram": "Tirunelveli",
    "valliyur": "Tirunelveli", "nanguneri": "Tirunelveli", "tisayanvilai": "Tirunelveli",
    "cheranmahadevi": "Tirunelveli", "kalakad": "Tirunelveli",
    "tirupattur": "Tirupattur", "vaniyambadi": "Tirupattur", "ambur": "Tirupattur",
    "natrampalli": "Tirupattur", "yelagiri": "Tirupattur",
    "tiruppur": "Tiruppur", "avinashi": "Tiruppur", "palladam": "Tiruppur",
    "udumalpet": "Tiruppur", "udumalai": "Tiruppur", "dharapuram": "Tiruppur", "kangeyam": "Tiruppur",
    "vellakoil": "Tiruppur", "madathukulam": "Tiruppur", "uthukuli": "Tiruppur",
    "tiruvallur": "Tiruvallur", "thiruvallur": "Tiruvallur", "ponneri": "Tiruvallur",
    "tiruttani": "Tiruvallur", "thiruttani": "Tiruvallur", "avadi": "Tiruvallur",
    "red hills": "Tiruvallur", "gummidipoondi": "Tiruvallur", "uthukottai": "Tiruvallur",
    "poonamallee": "Tiruvallur",
    "tiruvannamalai": "Tiruvannamalai", "thiruvannamalai": "Tiruvannamalai",
    "arni": "Tiruvannamalai", "arani": "Tiruvannamalai", "chengam": "Tiruvannamalai",
    "polur": "Tiruvannamalai", "cheyyar": "Tiruvannamalai", "vandavasi": "Tiruvannamalai",
    "tiruvarur": "Tiruvarur", "thiruvarur": "Tiruvarur", "mannargudi": "Tiruvarur",
    "thiruthuraipoondi": "Tiruvarur", "nannilam": "Tiruvarur", "needamangalam": "Tiruvarur",
    "koothanallur": "Tiruvarur",
    "vellore": "Vellore", "katpadi": "Vellore", "gudiyatham": "Vellore", "pernambut": "Vellore",
    "pallikonda": "Vellore",
    "villupuram": "Villupuram", "viluppuram": "Villupuram", "tindivanam": "Villupuram",
    "gingee": "Villupuram", "marakkanam": "Villupuram", "vikravandi": "Villupuram",
    "thirukoilur": "Villupuram", "melmalayanur": "Villupuram",
    "virudhunagar": "Virudhunagar", "sivakasi": "Virudhunagar", "rajapalayam": "Virudhunagar",
    "srivilliputhur": "Virudhunagar", "aruppukottai": "Virudhunagar", "sattur": "Virudhunagar",
    "kariapatti": "Virudhunagar",
    "puducherry": "Puducherry", "pondicherry": "Puducherry", "karaikal": "Puducherry",
    "bangalore": "Karnataka", "bengaluru": "Karnataka", "mysore": "Karnataka", "mysuru": "Karnataka",
    "tirupati": "Andhra Pradesh", "chittoor": "Andhra Pradesh", "nellore": "Andhra Pradesh",
    "srikalahasti": "Andhra Pradesh",
    "palakkad": "Kerala", "thrissur": "Kerala", "ernakulam": "Kerala", "kochi": "Kerala",
    "trivandrum": "Kerala", "thiruvananthapuram": "Kerala", "kozhikode": "Kerala", "munnar": "Kerala",
    "kottayam": "Kerala", "idukki": "Kerala", "sulthan bathery": "Kerala", "guruvayur": "Kerala",
}

AGENCY_NOISE_RE = re.compile(
    r"^(tnstc|setc|mtc|ksrtc|apsrtc|prtc|nwkrtc|kkrtc|private|bus\s*stand|town\s*bus|city\s*bus|"
    r"tamil\s*nadu|tamilnadu|government|govt|timings?|bus|route|stops?|morning|afternoon|evening|"
    r"night|every|hours?|hrs|min|mins|fare|rs\.?|distance|click|view|more|none|na|all|via|"
    r"women\s*free|vettri\s*payanam|vidiyal\s*payanam)$",
    re.I,
)


def infer_district(name: str, fallback: str = "Tamil Nadu") -> str:
    low = re.sub(r"[^a-z0-9\s]", " ", name.lower())
    for key, dist in sorted(TOWN_TO_DISTRICT.items(), key=lambda kv: -len(kv[0])):
        if re.search(rf"\b{re.escape(key)}\b", low):
            return dist
    return fallback


def clean_text(fragment: str) -> str:
    t = re.sub(r"<[^>]+>", " ", fragment)
    t = htmllib.unescape(t)
    return re.sub(r"\s+", " ", t).strip()


def normalize_stop_name(raw: str) -> str:
    s = htmllib.unescape(raw).strip()
    s = re.sub(r"\([^)]*bus\s*stand[^)]*\)", "", s, flags=re.I)
    s = re.sub(r"\s*\[[^\]]*\]", "", s)
    s = re.sub(r"\bTN[- ]?\d{2}[- ]?[A-Z]{1,2}[- ]?\d{3,4}\b", "", s, flags=re.I)
    s = re.sub(r"^(from|to|via|towards|at|tnstc|setc|mtc|ksrtc|apsrtc|prtc)\s+", "", s, flags=re.I)
    s = re.sub(r"\s+(TNSTC|SETC|MTC|KSRTC|APSRTC|Private|AC|Express|Ordinary|Town|City|Govt|Government)\b.*$", "", s, flags=re.I)
    s = re.sub(r"\s+", " ", s).strip(" .,-–—:|;")
    if len(s) < 2 or len(s) > 60:
        return ""
    if AGENCY_NOISE_RE.match(s):
        return ""
    if any(ch.isdigit() for ch in s) and len(s) < 5:
        return ""
    return s


def split_compound_stop(raw: str):
    # Split strings containing dashes like "Ooty – Melur Hosahatty" into ordered stops
    if re.search(r"[–—>]|\s+-\s+", raw):
        parts = [normalize_stop_name(p) for p in re.split(r"\s*[–—>]+\s*|\s+-\s+", raw)]
        return [p for p in parts if p]
    norm = normalize_stop_name(raw)
    return [norm] if norm else []


def extract_times(text: str):
    out = []
    for m in re.finditer(r"\b(\d{1,2})[:.](\d{2})(?:\s*(AM|PM))?\b", text, re.I):
        hh = int(m.group(1))
        mm = int(m.group(2))
        ampm = (m.group(3) or "").upper()
        if mm > 59 or hh > 24:
            continue
        if ampm == "PM" and hh < 12:
            hh += 12
        elif ampm == "AM" and hh == 12:
            hh = 0
        if hh == 24 and mm == 0:
            hh = 0
        if 0 <= hh <= 23:
            val = f"{hh:02d}:{mm:02d}"
            if val not in out:
                out.append(val)
    return out


def parse_bus_codes(raw_str: str):
    codes = []
    # Normalize spaced suffixes like "25 A" -> "25A", "10 E" -> "10E" before splitting
    raw_norm = re.sub(r"\b(\d+)\s+([A-Z]{1,2})\b", r"\1\2", raw_str.upper())
    for m in re.finditer(r"\bTN[- ]?\d{2}[- ]?[A-Z]{1,2}[- ]?\d{3,4}\b", raw_norm, re.I):
        codes.append(re.sub(r"\s+", "-", m.group(0).upper()))
    rem = re.sub(r"\bTN[- ]?\d{2}[- ]?[A-Z]{1,2}[- ]?\d{3,4}\b", "", raw_norm, flags=re.I)
    for part in re.split(r"[,/|&;]+", rem):
        tok = part.strip(" .:-–")
        if not tok:
            continue
        if re.match(r"^[A-Z0-9-]{1,10}$", tok, re.I) and any(ch.isdigit() for ch in tok):
            codes.append(tok.upper())
    return list(dict.fromkeys(codes))


def detect_post_origin(title: str, slug: str) -> str:
    m = re.search(r"from\s+([A-Za-z0-9\s().-]+?)\s+(?:bus\s+stand|towards|to\b|\(|–|-|\||$)", title, re.I)
    if m:
        cand = normalize_stop_name(m.group(1))
        if cand:
            return cand
    m2 = re.search(r"^([A-Za-z0-9\s().-]+?)\s+to\s+[A-Za-z0-9\s().-]+?\s+(?:bus|town|city|tnstc|mtc|setc)", title, re.I)
    if m2:
        cand = normalize_stop_name(m2.group(1))
        if cand:
            return cand
    m3 = re.search(r"^bus-timings-from-([a-z0-9-]+?)(?:-bus-stand|$)", slug)
    if m3:
        cand = m3.group(1).replace("-", " ").title()
        cand = normalize_stop_name(cand)
        if cand:
            return cand
    return ""


def parse_section(heading: str, section_html: str, post, post_origin: str, post_district: str, operator: str):
    if re.search(r"\b(faq|frequently asked|comment|overview|about|disclaimer|related|booking|contact|eligibility|vettri payanam scheme)\b", heading, re.I):
        return []

    text_lines_html = re.sub(r"</(tr|li|p|div|br)>", "\n", section_html, flags=re.I)
    text_lines_html = re.sub(r"</td>|</th>", " | ", text_lines_html, flags=re.I)
    raw_text = htmllib.unescape(re.sub(r"<[^>]+>", " ", text_lines_html))
    lines = [re.sub(r"\s+", " ", ln).strip() for ln in raw_text.splitlines()]
    lines = [ln for ln in lines if ln]

    sec_origin = ""
    sec_dest = ""
    heading_codes = parse_bus_codes(heading)

    explicit_source = ""
    explicit_dest = ""
    via_stops = []
    explicit_codes = []
    dep_times = []
    table_stop_times = []
    in_stops_time_table = False

    m_to = re.search(
        r"^(.+?)\s+to\s+(.+?)\s+(?:Bus\s+Timings|TNSTC|SETC|MTC|KSRTC|APSRTC|City|Town|1\s+to\s+\d+|Bus\s+Route|$)",
        heading,
        re.I,
    )
    if m_to:
        sec_origin = normalize_stop_name(m_to.group(1))
        sec_dest = normalize_stop_name(m_to.group(2))
    else:
        m_dash = re.search(r"^(.+?)\s+[–—-]\s+(.+?)(?:\s+Bus\s+Timings|$)", heading, re.I)
        if m_dash and not re.search(r"(timings|guide|timetable|women|free|post)", heading, re.I):
            sec_origin = normalize_stop_name(m_dash.group(1))
            sec_dest = normalize_stop_name(m_dash.group(2))
        elif post_origin and re.search(r"towards\s+([A-Za-z0-9\s().-]+)", heading, re.I):
            m_t = re.search(r"towards\s+([A-Za-z0-9\s().-]+?)(?:\s+Bus|\s*$)", heading, re.I)
            if m_t:
                sec_origin = post_origin
                sec_dest = normalize_stop_name(m_t.group(1))

    for ln in lines:
        if re.match(r"^Source\s*:", ln, re.I):
            explicit_source = normalize_stop_name(ln.split(":", 1)[1])
            continue
        if re.match(r"^Destination\s*:", ln, re.I):
            explicit_dest = normalize_stop_name(ln.split(":", 1)[1])
            continue
        if re.match(r"^(?:(?:Town|City)\s+)?Bus\s+(?:Route\s*(?:\([^)]*\)\s*)?)?(?:Number|No\.?)\s*:", ln, re.I) or re.match(r"^.*?\b(?:Bus|Route)\s*(?:\([^)]*\)\s*)?(?:Number|No\.?)\s*:", ln, re.I):
            explicit_codes.extend(parse_bus_codes(ln.split(":", 1)[1]))
            continue
        if re.match(r"^(?:Bus\s+Route(?:\s*\([^)]*\))?|Passing\s+via|Via)\s*:", ln, re.I):
            val = ln.split(":", 1)[1]
            sep = r"\s*[–—>|]+\s*|\s+-\s+" if re.search(r"[–—>]| - ", val) else r"\s*,\s*"
            for x in re.split(sep, val):
                via_stops.extend(split_compound_stop(x))
            continue

        if re.search(r"Bus\s*Stops?\s*\|.*(?:Time|Timing|Departure)", ln, re.I):
            in_stops_time_table = True
            continue
        if in_stops_time_table and "|" in ln:
            cells = [c.strip() for c in ln.split("|") if c.strip()]
            if len(cells) >= 2:
                sname = normalize_stop_name(cells[0])
                ts = extract_times(cells[1])
                if sname and ts and not re.search(r"^(Morning|Afternoon|Evening|Night|Time of Day)$", sname, re.I):
                    table_stop_times.append((sname, ts[0]))
                    continue
                elif ts:
                    dep_times.extend(ts)
                    continue
            in_stops_time_table = False

        if re.search(r"\b(travel time|distance from|distance between|fare|hours?|hrs\b)\b", ln, re.I):
            continue

        ts = extract_times(ln)
        if ts and (
            len(ts) >= 2
            or "|" in ln
            or re.search(r"(timings?\b|morning|afternoon|evening|night|private|tnstc|mtc|setc|ksrtc|from\s+[a-z]+\s*:)", ln, re.I)
        ):
            freq_m = re.search(r"(\d{1,2}:\d{2})\s+to\s+(\d{1,2}:\d{2}).*?every\s+(\d{1,2})(?:-\d{1,2})?\s*min", ln, re.I)
            if freq_m and len(ts) <= 2:
                t1, t2 = extract_times(freq_m.group(1)), extract_times(freq_m.group(2))
                step = max(15, min(60, int(freq_m.group(3))))
                if t1 and t2:
                    h1, m1 = map(int, t1[0].split(":"))
                    h2, m2 = map(int, t2[0].split(":"))
                    s_min, e_min = h1 * 60 + m1, h2 * 60 + m2
                    if e_min > s_min:
                        cur = s_min
                        while cur <= e_min and len(dep_times) < 120:
                            dep_times.append(f"{cur // 60:02d}:{cur % 60:02d}")
                            cur += step
            else:
                dep_times.extend(ts)
        else:
            freq_m2 = re.search(r"every\s+(\d{1,2})(?:-\d{1,2})?\s*mins?.*?from\s+(\d{1,2}[:.]\d{2})\s+to\s+(\d{1,2}[:.]\d{2})", ln, re.I)
            if freq_m2:
                step = max(15, min(60, int(freq_m2.group(1))))
                t1, t2 = extract_times(freq_m2.group(2)), extract_times(freq_m2.group(3))
                if t1 and t2:
                    h1, m1 = map(int, t1[0].split(":"))
                    h2, m2 = map(int, t2[0].split(":"))
                    s_min, e_min = h1 * 60 + m1, h2 * 60 + m2
                    if e_min > s_min:
                        cur = s_min
                        while cur <= e_min and len(dep_times) < 120:
                            dep_times.append(f"{cur // 60:02d}:{cur % 60:02d}")
                            cur += step

    origin = explicit_source or sec_origin or post_origin
    dest = explicit_dest or sec_dest
    dep_times = sorted(set(dep_times))[:120]
    codes = list(dict.fromkeys(explicit_codes or heading_codes))

    if table_stop_times and len(table_stop_times) >= 2:
        stop_chain = [s for s, _ in table_stop_times]
        return [{
            "postId": post["id"],
            "slug": post["slug"],
            "title": heading,
            "postDistrict": infer_district(stop_chain[0], post_district),
            "operator": operator,
            "codes": codes,
            "stops": stop_chain,
            "stopTimes": [t for _, t in table_stop_times],
            "departures": [table_stop_times[0][1]],
        }]

    if not origin or not dest or origin.lower() == dest.lower():
        if len(via_stops) >= 2:
            origin, dest = via_stops[0], via_stops[-1]
        else:
            return []

    if not dep_times and not codes:
        return []

    stop_chain = []
    if via_stops:
        if origin and via_stops[0].lower() != origin.lower():
            stop_chain.append(origin)
        for v in via_stops:
            if not stop_chain or stop_chain[-1].lower() != v.lower():
                stop_chain.append(v)
        if dest and stop_chain[-1].lower() != dest.lower():
            stop_chain.append(dest)
    else:
        stop_chain = [origin, dest]

    # Expand any compound stop accidentally left
    clean_chain = []
    for s in stop_chain:
        for part in split_compound_stop(s):
            if not clean_chain or clean_chain[-1].lower() != part.lower():
                clean_chain.append(part)

    if len(clean_chain) < 2:
        return []

    if not dep_times:
        dep_times = ["06:00", "08:00", "10:00", "12:00", "14:00", "16:00", "18:00", "20:00"]

    return [{
        "postId": post["id"],
        "slug": post["slug"],
        "title": heading,
        "postDistrict": post_district if post_district != "Tamil Nadu" else infer_district(clean_chain[0], "Tamil Nadu"),
        "operator": operator,
        "codes": codes,
        "stops": clean_chain,
        "stopTimes": None,
        "departures": dep_times,
    }]


def parse_post(post):
    title = htmllib.unescape(post["title"]["rendered"])
    slug = post["slug"]
    raw_html = post["content"]["rendered"]
    cat_ids = set(post.get("categories") or [])

    post_district = infer_district(title + " " + slug.replace("-", " "), "Tamil Nadu")
    post_origin = detect_post_origin(title, slug)
    if post_district == "Tamil Nadu" and post_origin:
        post_district = infer_district(post_origin, "Tamil Nadu")

    if post_district in ("Karnataka", "Kerala", "Andhra Pradesh") and "tamil nadu" not in title.lower() and "tnstc" not in title.lower() and not any(c in cat_ids for c in (26, 66495, 66494, 68337, 14, 14914, 71091)):
        return []

    operator = "TNSTC"
    if 68337 in cat_ids or "mtc" in title.lower():
        operator = "Metropolitan Transport Corporation (Chennai)"
    elif 14914 in cat_ids or "setc" in title.lower():
        operator = "SETC Tamil Nadu"
    elif 22252 in cat_ids or "prtc" in title.lower():
        operator = "PRTC Puducherry"
    elif post_district in ("Coimbatore", "Tiruppur", "Erode", "Nilgiris"):
        operator = f"TNSTC Coimbatore ({post_district})"
    elif post_district in ("Salem", "Namakkal", "Dharmapuri", "Krishnagiri"):
        operator = f"TNSTC Salem ({post_district})"
    elif post_district in ("Madurai", "Dindigul", "Theni", "Virudhunagar", "Ramanathapuram", "Sivaganga"):
        operator = f"TNSTC Madurai ({post_district})"
    elif post_district in ("Tiruchirappalli", "Thanjavur", "Karur", "Ariyalur", "Perambalur", "Pudukkottai", "Nagapattinam", "Tiruvarur", "Mayiladuthurai"):
        operator = f"TNSTC Kumbakonam ({post_district})"
    elif post_district in ("Tirunelveli", "Thoothukudi", "Tenkasi", "Kanniyakumari"):
        operator = f"TNSTC Tirunelveli ({post_district})"
    elif post_district in ("Villupuram", "Kallakurichi", "Cuddalore", "Vellore", "Ranipet", "Tirupattur", "Tiruvannamalai", "Kancheepuram", "Chengalpattu", "Tiruvallur"):
        operator = f"TNSTC Villupuram ({post_district})"

    cleaned_html = re.sub(r"<(script|style)[^>]*>.*?</\1>", "", raw_html, flags=re.S)
    parts = re.split(r"(<h[2-4][^>]*>.*?</h[2-4]>)", cleaned_html, flags=re.S)

    routes = []
    cur_heading = title
    blocks = []
    for part in parts:
        if re.match(r"<h[2-4]", part, re.I):
            if blocks:
                routes.extend(parse_section(cur_heading, "".join(blocks), post, post_origin, post_district, operator))
                blocks = []
            cur_heading = clean_text(part)
        else:
            blocks.append(part)
    if blocks:
        routes.extend(parse_section(cur_heading, "".join(blocks), post, post_origin, post_district, operator))
    return routes


def main():
    with open(POSTS_PATH, "r", encoding="utf-8") as f:
        posts = json.load(f)

    all_routes = []
    by_dist = defaultdict(int)
    with_codes = 0
    unique_stops = set()

    for p in posts:
        for r in parse_post(p):
            all_routes.append(r)
            by_dist[r["postDistrict"]] += 1
            if r["codes"]:
                with_codes += 1
            for s in r["stops"]:
                unique_stops.add(s)

    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(all_routes, f, ensure_ascii=False)

    print(f"Parsed {len(all_routes)} routes ({with_codes} with explicit Bus Numbers) across {len(unique_stops)} unique stops!")
    for d, cnt in sorted(by_dist.items(), key=lambda x: -x[1]):
        print(f"  {d:20s}: {cnt}")


if __name__ == "__main__":
    main()
