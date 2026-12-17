// SAMPLE coverage model. Replace with real coverage data (carrier maps /
// regulator datasets) by implementing scoreFor() on top of the geocoded lat/lon.
//
// A place's score is its city's base score plus a small street-level deviation,
// so the city pages and the address check tell the same story.

function hash(s: string): number {
  let h = 2166136261;
  for (const ch of s.trim().toLowerCase()) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

const clamp = (v: number) => Math.max(5, Math.min(99, Math.round(v)));

/** City-wide score per carrier, 30..95 */
export function cityScore(city: string, carrierId: string): number {
  return 30 + (hash(`${city}|${carrierId}`) % 66);
}

/** Pulls the city out of "Street 1, 10405 Berlin" or "Street 1, Berlin". */
export function cityOf(address: string): string {
  const last = address.split(",").pop() ?? address;
  return last.replace(/\b\d{4,5}\b/g, "").trim() || address.trim();
}

/** Score for one address: city base ± up to 20 points for the exact street. */
export function scoreFor(address: string, carrierId: string): number {
  const delta = (hash(`${address}|${carrierId}|street`) % 41) - 20;
  return clamp(cityScore(cityOf(address), carrierId) + delta);
}

/** 0 weak, 1 fair, 2 good, 3 very good */
export const level = (s: number) => (s >= 80 ? 3 : s >= 60 ? 2 : s >= 40 ? 1 : 0);

/** Weighs the weakest place: a dead spot at home matters more than a high average. */
export function overall(scores: number[]): number {
  if (!scores.length) return 0;
  const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
  return Math.round(0.6 * avg + 0.4 * Math.min(...scores));
}
