// Ortsseiten data (/de-de/netzabdeckung/<ort>/), written by scripts/coverage/orte-de.mjs in the
// action "Abdeckungsdaten aktualisieren". Without the file there are no place pages.
import { MARKETS } from "../data/markets";

export interface PlaceCounts { index: number; white: number; dead: number; single: number; multi: number; g5: number; avg: number }
export interface PlaceNet { score: number; g5: number; g4: number; any: number }
export interface Place {
  ags: string;
  slug: string;
  name: string;
  bez: string;
  ewz?: number;
  kreis?: { ags: string; slug: string; name: string };
  land: string;
  km2: number;
  counts: PlaceCounts;
  /** Per-operator estimate over the municipal area (see coverage-de.json "note"). */
  nets: Record<string, PlaceNet>;
}
export interface Places {
  stand: string;
  year: number;
  boundary: { name: { de: string; en: string }; infoUrl: string; license: string; licenseUrl: string; attribution: string };
  minPopulation?: number;
  places: Place[];
}

const generated = import.meta.glob<Places>("../data/generated/orte-*.json", { eager: true, import: "default" });

/**
 * Places of a country, without those that already have a city page of their own
 * (Berlin, München …), so no two pages compete for the same search.
 */
export function placesFor(country: string): Places | undefined {
  const data = generated[`../data/generated/orte-${country.toLowerCase()}.json`];
  const market = MARKETS[country.toUpperCase() as keyof typeof MARKETS];
  if (!data || !market) return undefined;
  const cityNames = new Set(market.cities.map((c) => c.name.toLowerCase()));
  const citySlugs = new Set(market.cities.map((c) => c.slug));
  return { ...data, places: data.places.filter((p) => !cityNames.has(p.name.toLowerCase()) && !citySlugs.has(p.slug)) };
}

/** Rank within the state, 1 = fewest dead spots. */
export function landRank(all: Place[], place: Place): { rank: number; of: number } {
  const same = all.filter((p) => p.land === place.land).sort((a, b) => a.counts.index - b.counts.index || b.counts.multi - a.counts.multi);
  return { rank: same.indexOf(place) + 1, of: same.length };
}

/** Other places in the same district, for internal links. */
export const sameDistrict = (all: Place[], place: Place) =>
  all.filter((p) => p.kreis?.ags === place.kreis?.ags && p.ags !== place.ags);

/** Population with thousands separator. */
export const formatPop = (n: number, lang: "de" | "en") => new Intl.NumberFormat(lang === "de" ? "de-DE" : "en-GB").format(n);
