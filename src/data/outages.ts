// Outage rules. There is no free, licensable live outage feed for German, Austrian or Swiss mobile
// networks (carriers publish none, Downdetector and Cloudflare Radar data are paid or non-commercial),
// so outages are derived from the "Hier hab ich auch kein Netz" reports of our own visitors (D1 table
// `reports`, see src/server/notify.ts). Statically built pages start from an empty status; the Pages
// Functions in functions/[locale]/[section]/ put the live numbers in on every request.

/** Reports in the last hour from one city at or above this count mean an outage in that city. */
export const OUTAGE_THRESHOLD = 10;

/** A network counts as down across the country when, in the last hour, reports reach this total… */
export const NATIONWIDE_THRESHOLD = 25;
/** …or this many cities each have at least NATIONWIDE_CITY_MIN reports. */
export const NATIONWIDE_CITIES = 3;
export const NATIONWIDE_CITY_MIN = 3;

export interface OutageStatus {
  active: boolean;
  reports24h: number;
  /** hourly report counts for the last 24 hours, oldest first */
  hourly: number[];
}

/** What a page shows before (or without) live numbers: no reports. */
export const EMPTY_STATUS: OutageStatus = { active: false, reports24h: 0, hourly: Array(24).fill(0) };

/** Whether the last hour's reports per city add up to a country-wide outage of one network. */
export function isNationwide(lastHourByCity: number[]) {
  const total = lastHourByCity.reduce((a, b) => a + b, 0);
  const cities = lastHourByCity.filter((n) => n >= NATIONWIDE_CITY_MIN).length;
  return total >= NATIONWIDE_THRESHOLD || cities >= NATIONWIDE_CITIES;
}
