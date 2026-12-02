import json
import os
import time
import urllib.error
import urllib.request

OUT_PATH = os.path.join("data", "gtfs", "ttgl-tn-posts.json")
# TN-relevant categories on tickettogetlost.com:
# 26: TNSTC Bus Timings (~1415)
# 66495: TNSTC Town Bus Timings (~242)
# 66494: Coimbatore City Bus Timings (~185)
# 68337: Chennai MTC Bus Timings (~221)
# 14: Nilgiris Bus Timings (~463)
# 14914: SETC Bus Timings (~142)
# 71091: Madurai City Bus Timings (~22)
# 22252: PRTC Puducherry Bus Timings (~9)
TN_CATEGORY_IDS = [26, 66495, 66494, 68337, 14, 14914, 71091, 22252, 28750, 19, 75780, 5, 52402]


def fetch_json(url: str):
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) TNBusPlatform/1.0",
            "Accept": "application/json",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        total_pages = int(resp.headers.get("X-WP-TotalPages", "1"))
        data = json.loads(resp.read().decode("utf-8", "replace"))
        return data, total_pages


def main():
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    posts_by_id = {}
    if os.path.exists(OUT_PATH):
        try:
            with open(OUT_PATH, "r", encoding="utf-8") as f:
                existing = json.load(f)
            for p in existing:
                posts_by_id[p["id"]] = p
            print(f"Loaded {len(posts_by_id)} cached posts")
        except Exception:
            pass

    cats_param = ",".join(str(c) for c in TN_CATEGORY_IDS)
    page = 1
    total_pages = 1
    while page <= total_pages:
        url = (
            "https://www.tickettogetlost.com/wp-json/wp/v2/posts"
            f"?categories={cats_param}&per_page=100&page={page}"
            "&_fields=id,slug,link,title,content,categories,modified"
        )
        for attempt in range(3):
            try:
                batch, total_pages = fetch_json(url)
                for p in batch:
                    posts_by_id[p["id"]] = p
                print(
                    f"Page {page}/{total_pages}: +{len(batch)} posts (total unique {len(posts_by_id)})",
                    flush=True,
                )
                break
            except urllib.error.HTTPError as e:
                print(f"HTTP {e.code} on page {page}, attempt {attempt + 1}", flush=True)
                if e.code == 400:
                    total_pages = page - 1
                    break
                time.sleep(2)
            except Exception as e:
                print(f"Error on page {page}: {e}", flush=True)
                time.sleep(2)
        page += 1
        time.sleep(0.25)

    out_list = sorted(posts_by_id.values(), key=lambda x: x["id"])
    with open(OUT_PATH, "w", encoding="utf-8") as f:
        json.dump(out_list, f, ensure_ascii=False)
    print(f"Saved {len(out_list)} posts to {OUT_PATH}")


if __name__ == "__main__":
    main()
