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
  /** Mean share of the area without 4G over the main networks, in percent. Higher = more dead spots. */
  index: number;
  /** Share of the area where no network has 4G ("weiße Flecken"), in percent. */
  white: number;
  ops: Record<string, { g4: number; g5: number; no4g: number; none: number }>;
  /** Area without 4G when using both networks of a pair (second SIM). */
  pairs: { ops: [string, string]; no4g: number }[];
  /** 1 = most dead spots */
  rank: number;
}

export interface Atlas {
  stand: string;
  year: number;
  main: string[];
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

/** Best network first: least area without 4G. */
export function rankedNets(d: AtlasDistrict, ids: string[]) {
  return ids.filter((id) => d.ops[id]).sort((a, b) => d.ops[a].no4g - d.ops[b].no4g);
}
