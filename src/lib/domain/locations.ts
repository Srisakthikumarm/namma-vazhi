import type { LocationMatchResult, StopLocation } from "../types";

function normalize(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

function loosePhonetic(text: string): string {
  return normalize(text)
    .replace(/th/g, "t")
    .replace(/([a-z])\1+/g, "$1");
}

function isOutOfState(district: string): boolean {
  const d = normalize(district);
  return d === "kerala" || d === "karnataka" || d === "andhra pradesh" || d === "telangana";
}

/**
 * Resolves a passenger location query against active stops.
 * - Unknown queries never silently match a fallback.
 * - Exact stopId or unique exact name/alias resolves unambiguously.
 * - Multiple stops sharing an alias/prefix (e.g. "Gandhi Chowk" or "Kavali")
 *   are marked ambiguous so the UI can ask the passenger to choose.
 */
export function resolveLocationQuery(
  query: string,
  stops: StopLocation[]
): LocationMatchResult {
  const activeStops = stops.filter((s) => s.isActive);
  const q = normalize(query);

  if (!q) {
    return {
      query,
      matches: [],
      ambiguous: false,
      exactMatch: null,
    };
  }

  // 1. Exact stopId match is always unique
  const byId = activeStops.find((s) => normalize(s.stopId) === q);
  if (byId) {
    return {
      query,
      matches: [byId],
      ambiguous: false,
      exactMatch: byId,
    };
  }

  // 1b. District-qualified "Name · District" match
  if (query.includes("·")) {
    const [rawName, rawDist] = query.split("·").map((p) => normalize(p));
    if (rawName && rawDist) {
      const distMatches = activeStops.filter(
        (s) =>
          normalize(s.name) === rawName &&
          (normalize(s.district).includes(rawDist) ||
            normalize(s.town).includes(rawDist))
      );
      if (distMatches.length >= 1) {
        return {
          query,
          matches: distMatches,
          ambiguous: false,
          exactMatch: distMatches[0],
        };
      }
    }
  }

  // 2. Exact name match (prefer Tamil Nadu stops over out-of-state homonyms; unify same-locality feeds)
  const rawExactMatches = activeStops.filter((s) => normalize(s.name) === q);
  const tnExactMatches = rawExactMatches.filter((s) => !isOutOfState(s.district));
  const exactNameMatches = tnExactMatches.length > 0 ? tnExactMatches : rawExactMatches;
  if (exactNameMatches.length >= 1) {
    const first = exactNameMatches[0];
    const allSamePlace = exactNameMatches.every(
      (s) =>
        normalize(s.town) === normalize(first.town) ||
        (first.lat != null &&
          first.lng != null &&
          s.lat != null &&
          s.lng != null &&
          Math.abs(s.lat - first.lat) < 0.045 &&
          Math.abs(s.lng - first.lng) < 0.045)
    );
    if (exactNameMatches.length === 1 || allSamePlace) {
      return {
        query,
        matches: exactNameMatches,
        ambiguous: false,
        exactMatch: first,
      };
    }
  }

  // 3. Exact alias match (may match multiple stops like "Gandhi Chowk" or "Kavali")
  const exactAliasMatches = activeStops.filter((s) =>
    s.aliases.some((alias) => normalize(alias) === q)
  );
  if (exactAliasMatches.length === 1 && exactNameMatches.length === 0) {
    return {
      query,
      matches: exactAliasMatches,
      ambiguous: false,
      exactMatch: exactAliasMatches[0],
    };
  }
  if (exactAliasMatches.length > 1) {
    return {
      query,
      matches: exactAliasMatches,
      ambiguous: true,
      exactMatch: null,
    };
  }

  // 4. Partial / town / alias / phonetic substring matches
  const qLoose = loosePhonetic(q);
  const scored: Array<{ stop: StopLocation; score: number }> = [];
  for (const stop of activeStops) {
    const nameNorm = normalize(stop.name);
    const nameLoose = loosePhonetic(stop.name);
    const townNorm = normalize(stop.town);
    const aliasNorms = stop.aliases.map(normalize);

    let score = 0;
    if (nameNorm.startsWith(q)) score = Math.max(score, 90);
    else if (nameLoose === qLoose && qLoose.length >= 5) score = Math.max(score, 88);
    else if (nameNorm.includes(q)) score = Math.max(score, 70);
    else if (nameLoose.includes(qLoose) && qLoose.length >= 6) score = Math.max(score, 66);

    if (aliasNorms.some((a) => a.startsWith(q))) score = Math.max(score, 85);
    else if (aliasNorms.some((a) => a.includes(q))) score = Math.max(score, 65);

    if (townNorm === q) score = Math.max(score, 80);
    else if (townNorm.startsWith(q)) score = Math.max(score, 60);

    if (score > 0) {
      scored.push({ stop, score });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.stop.name.localeCompare(b.stop.name));
  const matches = scored.map((item) => item.stop);

  if (matches.length >= 1) {
    const first = matches[0];
    const allSameLocality =
      matches.length === 1 ||
      (first.lat != null &&
        first.lng != null &&
        matches.every(
          (s) =>
            s.lat != null &&
            s.lng != null &&
            Math.abs(s.lat - first.lat!) < 0.045 &&
            Math.abs(s.lng - first.lng!) < 0.045
        ));
    if (allSameLocality) {
      return {
        query,
        matches,
        ambiguous: false,
        exactMatch: first,
      };
    }
  }

  return {
    query,
    matches,
    ambiguous: matches.length > 1,
    exactMatch: null,
  };
}

export function suggestLocations(
  query: string,
  stops: StopLocation[],
  limit = 10
): StopLocation[] {
  const activeStops = stops.filter((s) => s.isActive);
  const q = normalize(query);
  if (!q) {
    return activeStops.slice(0, limit);
  }
  return resolveLocationQuery(query, activeStops).matches.slice(0, limit);
}
