// SAMPLE outage data. In production this reads user reports and carrier status
// feeds from a store, and pages are rebuilt (or revalidated) every few minutes.

/** Reports per hour above this count mean an outage; below is normal background noise. */
export const OUTAGE_THRESHOLD = 10;

export interface OutageStatus {
  active: boolean;
  reports24h: number;
  /** hourly report counts for the last 24 hours, oldest first */
  hourly: number[];
}

function seed(s: string) {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

export function outageStatus(country: string, carrierId: string, citySlug: string): OutageStatus {
  let x = seed(`${country}|${carrierId}|${citySlug}`);
  const rnd = () => ((x = Math.imul(x ^ (x >>> 15), 2246822519) >>> 0), (x % 1000) / 1000);
  const active = rnd() < 0.25;
  // Quiet background of 0-3 reports per hour; an active outage spikes over the last hours.
  const start = 17 + Math.floor(rnd() * 4);
  const hourly = Array.from({ length: 24 }, (_, i) => {
    const base = Math.round(rnd() * 3);
    return active && i >= start ? base + Math.round(15 + rnd() * 50) : base;
  });
  return { active, reports24h: hourly.reduce((a, b) => a + b, 0), hourly };
}
