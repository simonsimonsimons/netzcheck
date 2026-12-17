// SAMPLE coverage model: a deterministic pseudo score per address and carrier.
// Replace with real coverage data (carrier maps / regulator datasets) by
// implementing the same signature on top of a geocoded lat/lon lookup.

export function sampleScore(place: string, carrierId: string): number {
  let h = 2166136261;
  for (const ch of `${place.trim().toLowerCase()}|${carrierId}`) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return 15 + ((h >>> 0) % 84);
}

/** 0 weak, 1 fair, 2 good, 3 very good */
export const level = (s: number) => (s >= 80 ? 3 : s >= 60 ? 2 : s >= 40 ? 1 : 0);

/** Weighs the weakest place: a dead spot at home matters more than a high average. */
export function overall(scores: number[]): number {
  if (!scores.length) return 0;
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return Math.round(0.6 * avg + 0.4 * Math.min(...scores));
}
