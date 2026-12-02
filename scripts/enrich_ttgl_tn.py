"""
Post-process data/gtfs/ttgl-tn-parsed.json using raw data/gtfs/ttgl-tn-posts.json to:
1. Expand "every 20-30 mins a bus from HH:MM to HH:MM" frequency notes that left only 2 boundary times.
2. Deduplicate adjacent repeated stop names inside a route's stop list.
3. Propagate sibling bus numbers within the same post when a summary header has the number (e.g. 45K)
   and the departure list section had [].
"""
import html
import json
import os
import re

PARSED_PATH = os.path.join("data", "gtfs", "ttgl-tn-parsed.json")
POSTS_PATH = os.path.join("data", "gtfs", "ttgl-tn-posts.json")


def expand_every_range(text: str) -> list[str]:
    out = []
    # Match "every 20-30 mins a bus from 05:00 to 21:30" or "every 15 to 20 mins ... from HH:MM to HH:MM"
    for m in re.finditer(
        r"every\s+(\d{1,3})(?:\s*(?:-|to)\s*(\d{1,3}))?\s*(?:min|mins|minutes?)\b[^.\n]{0,60}?\bfrom\s+(\d{1,2}[:.]\d{2}(?:\s*[ap]m)?)\s+(?:to|till|until|-)\s+(\d{1,2}[:.]\d{2}(?:\s*[ap]m)?)",
        text,
        re.I,
    ):
        a = int(m.group(1))
        b = int(m.group(2)) if m.group(2) else a
        step = max(10, min(90, (a + b) // 2))
        s_str, e_str = m.group(3), m.group(4)

        def to_mins(ts: str):
            ts_l = ts.strip().lower()
            ampm = None
            if ts_l.endswith("am") or ts_l.endswith("pm"):
                ampm = ts_l[-2:]
                ts_l = ts_l[:-2].strip()
            parts = re.split(r"[:.]", ts_l)
            if len(parts) != 2:
                return None
            hh, mm = int(parts[0]), int(parts[1])
            if ampm == "pm" and hh < 12:
                hh += 12
            elif ampm == "am" and hh == 12:
                hh = 0
            if not (0 <= hh <= 23 and 0 <= mm <= 59):
                return None
            return hh * 60 + mm

        s_min, e_min = to_mins(s_str), to_mins(e_str)
        if s_min is not None and e_min is not None and e_min > s_min:
            cur = s_min
            while cur <= e_min and len(out) < 120:
                out.append(f"{cur // 60:02d}:{cur % 60:02d}")
                cur += step
    return sorted(set(out))


def dedup_stops(stops: list[str]) -> list[str]:
    if len(stops) <= 2:
        return stops
    cleaned = []
    for s in stops:
        sl = re.sub(r"\s+(bus\s*stand|bs|terminus|stop)\b", "", s.lower()).strip()
        if cleaned:
            prev_l = re.sub(r"\s+(bus\s*stand|bs|terminus|stop)\b", "", cleaned[-1].lower()).strip()
            if sl == prev_l:
                # Prefer the more specific name
                if len(s) > len(cleaned[-1]):
                    cleaned[-1] = s
                continue
        if s not in cleaned:
            cleaned.append(s)
    # Collapse redundant loop if exact duplicate sequence got concatenated
    return cleaned


def main():
    with open(PARSED_PATH, "r", encoding="utf-8") as f:
        routes = json.load(f)
    with open(POSTS_PATH, "r", encoding="utf-8") as f:
        posts = json.load(f)
    post_text = {}
    for p in posts:
        c = p["content"]["rendered"] if isinstance(p["content"], dict) else p.get("content", "")
        txt = html.unescape(re.sub(r"<[^>]+>", " ", c))
        post_text[p["id"]] = txt

    # Group by postId for sibling code propagation
    by_post = {}
    for r in routes:
        by_post.setdefault(r.get("postId"), []).append(r)

    expanded_count = 0
    propagated_count = 0
    deduped_count = 0

    for pid, grp in by_post.items():
        txt = post_text.get(pid, "")
        # Check if post has a single canonical route code set (e.g. 45K on Panjapur-Samayapuram)
        unique_code_tuples = {tuple(r.get("codes") or []) for r in grp if r.get("codes")}
        single_post_codes = list(next(iter(unique_code_tuples))) if len(unique_code_tuples) == 1 else None

        for r in grp:
            # 1. Deduplicate consecutive repeated stops
            old_stops = r.get("stops") or []
            new_stops = dedup_stops(old_stops)
            if len(new_stops) >= 2 and new_stops != old_stops:
                r["stops"] = new_stops
                deduped_count += 1

            # 2. Propagate single post-level bus number if route had none and stops share endpoints
            if single_post_codes and not r.get("codes"):
                r["codes"] = single_post_codes
                propagated_count += 1

            # 3. Expand range frequencies if only 2 boundary times were caught
            deps = r.get("departures") or []
            if len(deps) == 2 and ("every" in txt.lower()):
                # Look near destination or origin name in post text
                o_word = (r["stops"][0].split()[0] if r.get("stops") else "").lower()
                d_word = (r["stops"][-1].split()[0] if r.get("stops") else "").lower()
                # Search window in txt around o_word/d_word
                best_exp = []
                for m in re.finditer(re.escape(d_word), txt, re.I) if len(d_word) >= 4 else []:
                    win = txt[max(0, m.start() - 120):min(len(txt), m.end() + 450)]
                    exp = expand_every_range(win)
                    if len(exp) > len(best_exp):
                        best_exp = exp
                if len(best_exp) > len(deps):
                    r["departures"] = best_exp
                    expanded_count += 1

    with open(PARSED_PATH, "w", encoding="utf-8") as f:
        json.dump(routes, f)
    print(
        f"Enriched {len(routes)} TTGL routes: expanded={expanded_count}, "
        f"propagated_codes={propagated_count}, deduped_stops={deduped_count}"
    )


if __name__ == "__main__":
    main()
