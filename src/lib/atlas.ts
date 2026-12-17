// Funkloch-Atlas data, present only after scripts/coverage/build-de.mjs ran (on deploy).
// Without it the atlas pages are not built and no link points to them.

export interface AtlasDistrict {
  ags: string;
  slug: string;
  name: string;
  gen: string;
  bez: string;
  city: boolean;
  land: string;
  km2: number;
  /** Share of the area where a network (Telekom, Vodafone, O2) on average has no 4G, in percent. Higher = more dead spots. */
  index: number;
  /** Share of the area where no network has 4G ("weiße Flecken"), in percent. */
  white: number;
  /** No signal at all, not even 2G. */
  dead: number;
  /** Exactly one network with 4G. */
  single: number;
  /** Two or more networks with 4G: where a second SIM on another network helps. */
  multi: number;
  /** At least one network with 5G. */
  g5: number;
  /** Average number of networks with 4G. */
  avg: number;
  /** 1 = most dead spots */
  rank: number;
}

export interface Atlas {
  stand: string;
  year: number;
  boundary: { name: { de: string; en: string }; infoUrl: string; license: string; licenseUrl: string; attribution: string };
  districts: AtlasDistrict[];
}

const generated = import.meta.glob<Atlas>("../data/generated/atlas-*.json", { eager: true, import: "default" });

/** Atlas for a country, or undefined when the data build did not produce one. */
export function atlasFor(country: string): Atlas | undefined {
  return generated[`../data/generated/atlas-${country.toLowerCase()}.json`];
}

/** Public CSV for journalists, written by the data build. */
export const atlasCsv = (country: string) => `/atlas/funkloch-atlas-${country.toLowerCase()}.csv`;
