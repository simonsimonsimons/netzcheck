// Live freshness for outage pages: "Stand"-time, time since the last report, and titles/descriptions
// that carry the current numbers. Used by the Pages Functions that fill in live data, so search results
// show fresh, specific snippets ("O2 Störung Berlin: 14 Meldungen, Stand 08:14").
import type { Lang } from "../data/markets";

/** DE, AT and CH share one time zone. */
const TZ = "Europe/Berlin";

export const clock = (unix: number, lang: Lang) =>
  new Intl.DateTimeFormat(lang === "de" ? "de-DE" : "en-GB", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).format(new Date(unix * 1000));

function ago(seconds: number, lang: Lang) {
  const m = Math.max(1, Math.round(seconds / 60));
  if (m < 60) return lang === "de" ? `${m} Min.` : `${m} min`;
  const h = Math.round(m / 60);
  return lang === "de" ? `${h} Std.` : `${h} h`;
}

const de = {
  updated: (time: string, since?: string) => `Stand: ${time} Uhr${since ? ` · letzte Meldung vor ${since}` : ""}`,
  placeTitle: (net: string, city: string, lastHour: number, time: string) =>
    `${net} Störung ${city}: ${lastHour} Meldungen, Stand ${time} | Netzcheck`,
  placeDesc: (net: string, city: string, lastHour: number, day: number, time: string) =>
    `${net} in ${city}: ${lastHour} Meldungen in der letzten Stunde, ${day} in 24 Stunden (Stand ${time} Uhr). Live-Status und Tarife in Netzen ohne Störung.`,
  countryTitle: (country: string, nets: string[], time: string) =>
    `Störung bei ${nets.join(", ")} in ${country}, Stand ${time} | Netzcheck`,
  countryDesc: (country: string, active: number, day: number, time: string) =>
    `${active === 0 ? "Gerade keine Störung" : active === 1 ? "Gerade eine gemeldete Störung" : `Gerade ${active} gemeldete Störungen`} in ${country}, ${day} Meldungen in 24 Stunden (Stand ${time} Uhr). Live nach Netz und Stadt, mit Tarifen in Netzen, die funktionieren.`,
};

type Dict = typeof de;

const en: Dict = {
  updated: (time, since) => `Updated ${time}${since ? ` · last report ${since} ago` : ""}`,
  placeTitle: (net, city, lastHour, time) => `${net} outage ${city}: ${lastHour} reports, ${time} | Netzcheck`,
  placeDesc: (net, city, lastHour, day, time) =>
    `${net} in ${city}: ${lastHour} reports in the last hour, ${day} in 24 hours (as of ${time}). Live status and plans on networks without an outage.`,
  countryTitle: (country, nets, time) => `${nets.join(", ")} down in ${country}, as of ${time} | Netzcheck`,
  countryDesc: (country, active, day, time) =>
    `${active === 0 ? "No outage" : active === 1 ? "One reported outage" : `${active} reported outages`} in ${country} right now, ${day} reports in 24 hours (as of ${time}). Live by network and city, with plans on networks that work.`,
};

export const seoText = (lang: Lang) => (lang === "de" ? de : en);

/** "Stand"-line: current time and, if there was a report in the last 24 hours, how long ago. */
export function updatedLine(lang: Lang, now: number, lastAt?: number) {
  return seoText(lang).updated(clock(now, lang), lastAt ? ago(now - lastAt, lang) : undefined);
}
