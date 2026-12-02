import fs from "node:fs";

const ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

async function overpass(query, outPath) {
  for (const url of ENDPOINTS) {
    try {
      console.log("Fetching Overpass from", url, "->", outPath);
      const res = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "Accept": "application/json",
          "User-Agent": "TNBusGuideMVP/1.0",
        },
        body: "data=" + encodeURIComponent(query),
      });
      if (!res.ok) {
        console.warn(url, "returned", res.status);
        continue;
      }
      const text = await res.text();
      const json = JSON.parse(text);
      fs.writeFileSync(outPath, text, "utf-8");
      console.log(`Saved ${outPath}: ${(json.elements || []).length} elements`);
      return;
    } catch (e) {
      console.warn(url, "error:", e.message);
    }
  }
  console.warn("Could not fetch", outPath, "- continuing without it");
}

async function main() {
  fs.mkdirSync("data/gtfs", { recursive: true });

  // Download full tn-one constants/bus-data.ts (Tiruppur town buses)
  const t1 = await fetch("https://raw.githubusercontent.com/kaviarasuns/tn-one/master/constants/bus-data.ts");
  if (t1.ok) {
    fs.writeFileSync("data/gtfs/tn-one-bus-data.ts", await t1.text(), "utf-8");
    console.log("Saved data/gtfs/tn-one-bus-data.ts");
  }

  // Lightweight Overpass: relations + ONLY their node members (no ways/geometry bloat!)
  await overpass(
    `[out:json][timeout:45];area["ISO3166-2"="IN-TN"]->.tn;relation["route"="bus"](area.tn)->.rels;.rels out body;node(r.rels);out body qt;`,
    "data/gtfs/osm-tn-routes.json"
  );
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
