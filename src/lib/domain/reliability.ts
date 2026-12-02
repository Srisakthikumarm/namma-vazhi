import type { ReliabilityAssessment, SourceRecord } from "../types";

export function assessSourceReliability(
  source: SourceRecord,
  recordUpdatedAt: string,
  referenceNow: Date,
  conflictingSourceNote?: string | null
): ReliabilityAssessment {
  const updatedMs = Date.parse(recordUpdatedAt || source.updatedAt);
  const refMs = referenceNow.getTime();
  const ageHours = Number.isNaN(updatedMs)
    ? Infinity
    : Math.max(0, (refMs - updatedMs) / (1000 * 3600));

  const reasons: string[] = [];
  const isUnverified = source.verificationStatus === "unverified";
  const isOutdated =
    source.freshnessThresholdHours <= 0 ||
    ageHours > source.freshnessThresholdHours;

  if (isUnverified) {
    reasons.push(
      "Source is unverified and cannot be used for estimated bus progress."
    );
  } else if (isOutdated) {
    reasons.push(
      `Source data is ${Math.round(ageHours)}h old, exceeding the ${source.freshnessThresholdHours}h freshness threshold.`
    );
  } else {
    reasons.push(
      `Verified within freshness window (${Math.round(ageHours)}h / ${source.freshnessThresholdHours}h max).`
    );
  }

  if (conflictingSourceNote) {
    reasons.push(conflictingSourceNote);
  }

  const state = isUnverified
    ? "Unavailable"
    : isOutdated
      ? "Outdated"
      : "Scheduled";

  return {
    state,
    source,
    isOutdated,
    ageHours: Number.isFinite(ageHours) ? Math.round(ageHours * 10) / 10 : -1,
    thresholdHours: source.freshnessThresholdHours,
    reasons,
    conflictDisclosure: conflictingSourceNote ?? null,
  };
}
