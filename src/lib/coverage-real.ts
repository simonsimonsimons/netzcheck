// Real coverage lookup in the browser: projects the geocoded address onto the
// regulator's 100 m grid and reads one precomputed tile (see scripts/coverage).
// The address never leaves the visitor's browser: only the 10 km tile is fetched.
import { TILE_CELLS, locate, project, techAt, techScore, tileName } from "./grid.mjs";

export interface CoverageMeta {
  stand: string;
  source: { de: string; en: string };
  sourceUrl: string;
  license: string;
  licenseUrl: string;
  operators: string[];
  /** True when the per-operator split is estimated from official network counts (scripts/coverage). */
  estimated?: boolean;
  /** Grid system of the tiles, e.g. "EPSG:25832"; EPSG:3035 when missing. */
  crs?: string;
  /** Replaces the default note under the checker (who measured, outdoors only). */
  note?: { de: string; en: string };
  cityRadius: number;
  cities: Record<string, Record<string, { score: number; g5: number; g4: number; any: number }>>;
}

export interface PointCoverage {
  /** 0..100: the cell itself, softened by the 500 m around it. */
  score: number;
  /** Best technology at the address: 0 none, 1 2G, 2 4G, 3 5G, 4 5G SA. */
  tech: number;
}

// Build output, present only after `scripts/coverage/build-de.mjs` ran (on deploy).
const generated = import.meta.glob<CoverageMeta>("../data/generated/coverage-*.json", { eager: true, import: "default" });

/** Coverage dataset for a country, or undefined when only sample data exists. */
export function coverageMeta(country: string): CoverageMeta | undefined {
  return generated[`../data/generated/coverage-${country.toLowerCase()}.json`];
}

const tiles = new Map<string, Promise<DataView | null>>();

function loadTile(country: string, tx: number, ty: number): Promise<DataView | null> {
  const url = `/coverage/${country.toLowerCase()}/${tileName(tx, ty)}`;
  let p = tiles.get(url);
  if (!p) {
    p = (async () => {
      const res = await fetch(url);
      if (!res.ok) return null; // outside the data (abroad, at sea)
      const raw = res.body!.pipeThrough(new DecompressionStream("gzip"));
      return new DataView(await new Response(raw).arrayBuffer());
    })().catch(() => {
      tiles.delete(url);
      return null;
    });
    tiles.set(url, p);
  }
  return p;
}

const NEAR = 2; // cells around the address: 5 x 5 = 500 m x 500 m

/**
 * Coverage per operator at a point, in the order of meta.operators.
 * Returns undefined when the point lies outside the dataset.
 */
export async function coverageAt(country: string, meta: CoverageMeta, lat: number, lon: number): Promise<PointCoverage[] | undefined> {
  // Each dataset names its grid system (Germany: EPSG:25832, Austria: EPSG:3035).
  const { e, n } = project(coverageMeta(country)?.crs ?? meta.crs, lat, lon);
  const cellAt = async (de: number, dn: number) => {
    const p = locate(e + de * 100, n + dn * 100);
    const view = await loadTile(country, p.tx, p.ty);
    return view && view.byteLength >= TILE_CELLS * TILE_CELLS * 2 ? view.getUint16(p.i * 2, true) : undefined;
  };
  const center = await cellAt(0, 0);
  if (center === undefined) return undefined;
  const around: number[] = [];
  for (let dy = -NEAR; dy <= NEAR; dy++)
    for (let dx = -NEAR; dx <= NEAR; dx++) {
      const v = await cellAt(dx, dy);
      if (v !== undefined) around.push(v);
    }
  return meta.operators.map((_, op) => {
    const tech = techAt(center, op);
    const near = around.reduce((s, v) => s + techScore(techAt(v, op)), 0) / around.length;
    return { tech, score: Math.round(0.7 * techScore(tech) + 0.3 * near) };
  });
}
