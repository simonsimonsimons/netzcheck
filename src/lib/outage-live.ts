// Renders the live part of an outage page (status, count, hourly chart). Used on the server, where
// functions/_middleware.ts puts live numbers into the static page, and in the browser after a report.
import { OUTAGE_THRESHOLD } from "../data/outages";

export interface LiveView { active: boolean; reports24h: number; hourly: number[] }

/** Fixed scale with headroom, so a quiet day looks quiet and the threshold line sits in the same place on every page. */
export const chartMax = (hourly: number[]) => Math.max(60, ...hourly);

export function plotHtml(v: LiveView, normalLevel: string) {
  const yMax = chartMax(v.hourly);
  const threshold = `<span class="threshold" style="bottom:${(OUTAGE_THRESHOLD / yMax) * 100}%"><span>${normalLevel}</span></span>`;
  const cols = v.hourly
    .map((n) => `<span class="col${n > OUTAGE_THRESHOLD ? " hi" : ""}" style="height:${Math.max((n / yMax) * 100, 1)}%"></span>`)
    .join("");
  return threshold + cols;
}
