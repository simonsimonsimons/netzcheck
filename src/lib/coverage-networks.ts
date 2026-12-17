// Official network counts per 100 m cell (Bundesnetzagentur, Germany): how many of the
// networks offer 2G, 4G, 5G and 5G SA at a place, without saying which ones.
// Built by scripts/coverage/build-de.mjs into public/coverage/de-netze/ when the published
// file has this format. Kept apart from coverage-real.ts, which holds per-operator data.
import type { CoverageMeta } from "./coverage-real";
import { TILE_CELLS, locate, project, techAt, tileName } from "./grid.mjs";

export interface NetworksMeta extends Omit<CoverageMeta, "operators" | "cities"> {
  kind: "counts";
  slots: ["g2", "g4", "g5", "g5sa"];
  /** networks in the country, e.g. 4 in Germany */
  networks: number;
  cities: Record<string, { g2: Share; g4: Share; g5: Share; g5sa: Share; none: number }>;
}
/** Percent of the area with at least one network / with every network. */
export interface Share { some: number; all: number }
export interface NetworkCounts { g2: number; g4: number; g5: number; g5sa: number }

const generated = import.meta.glob<NetworksMeta>("../data/generated/coverage-*-netze.json", { eager: true, import: "default" });

export function networksMeta(country: string): NetworksMeta | undefined {
  return generated[`../data/generated/coverage-${country.toLowerCase()}-netze.json`];
}

const tiles = new Map<string, Promise<DataView | null>>();
function loadTile(url: string): Promise<DataView | null> {
  let p = tiles.get(url);
  if (!p) {
    p = (async () => {
      const res = await fetch(url);
      if (!res.ok) return null;
      return new DataView(await new Response(res.body!.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
    })().catch(() => { tiles.delete(url); return null; });
    tiles.set(url, p);
  }
  return p;
}

/** Network counts at a point, or undefined outside the data. */
export async function networksAt(country: string, lat: number, lon: number): Promise<NetworkCounts | undefined> {
  const { e, n } = project(networksMeta(country)?.crs, lat, lon);
  const p = locate(e, n);
  const view = await loadTile(`/coverage/${country.toLowerCase()}-netze/${tileName(p.tx, p.ty)}`);
  if (!view || view.byteLength < TILE_CELLS * TILE_CELLS * 2) return undefined;
  const v = view.getUint16(p.i * 2, true);
  return { g2: techAt(v, 0), g4: techAt(v, 1), g5: techAt(v, 2), g5sa: techAt(v, 3) };
}
