// Deterministic risk engine. All thresholds live here; no AI involved.
export const THRESHOLDS = { onTrack: 75, behind: 60, atRisk: 35 } as const;
export type Status = "On Track" | "Behind" | "At Risk" | "Critical";

export function classify(pct: number): Status {
  if (pct >= THRESHOLDS.onTrack) return "On Track";
  if (pct >= THRESHOLDS.behind) return "Behind";
  if (pct >= THRESHOLDS.atRisk) return "At Risk";
  return "Critical";
}

const NEXT: Record<Status, [number, Status] | null> = {
  "On Track": null,
  Behind: [THRESHOLDS.onTrack, "On Track"],
  "At Risk": [THRESHOLDS.behind, "Behind"],
  Critical: [THRESHOLDS.atRisk, "At Risk"],
};

/** Plain-English reason for a classification. */
export function explain(indicator: string, pct: number): string {
  const s = classify(pct);
  const n = NEXT[s];
  return n
    ? `${indicator} is ${pct.toFixed(1)}%, which is ${s}. It needs ${(n[0] - pct).toFixed(1)} more points to reach ${n[1]} (${n[0]}%).`
    : `${indicator} is ${pct.toFixed(1)}%, which is On Track (75% or higher).`;
}
export const slug = (s: Status) => s.toLowerCase().replace(" ", "-");
