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

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export interface BoardRow { href: string; label: string; color: string; st: LiveView }
export interface BoardText { reports24: string; active: string; ok: string }

/** Overview list of every network and city, outages first. Rendered at build time (all zero) and live on the server. */
export function boardHtml(rows: BoardRow[], tx: BoardText) {
  const sorted = [...rows].sort((a, b) => Number(b.st.active) - Number(a.st.active) || b.st.reports24h - a.st.reports24h);
  const max = Math.max(...rows.map((r) => r.st.reports24h), 1);
  return sorted
    .map(({ href, label, color, st }) => {
      const down = st.active ? " down" : "";
      return `<li><a href="${esc(href)}"><span class="carrier"><span class="swatch" style="background:${esc(color)}"></span>${esc(label)}</span>` +
        `<span class="load" aria-hidden="true"><span class="${down.trim()}" style="width:${(st.reports24h / max) * 100}%"></span></span>` +
        `<span class="small mute">${st.reports24h} ${esc(tx.reports24)}</span>` +
        `<span class="status${down}">${esc(st.active ? tx.active : tx.ok)}</span></a></li>`;
    })
    .join("");
}

/** Banner for networks with a country-wide outage; empty string when there is none. */
export function nationwideHtml(names: string[], text: (net: string) => string) {
  return names.map((n) => `<p class="wide">${esc(text(n))}</p>`).join("");
}
