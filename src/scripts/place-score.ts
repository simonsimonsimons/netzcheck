// Coverage of every carrier at one address, used by the moving check and the
// embeddable widget. Real data (lat/lon -> grid tile) where the data build ran,
// the sample model otherwise. Runs in the browser; the address never leaves it.
import { scoreFor } from "../lib/coverage";
import { coverageAt, type CoverageMeta } from "../lib/coverage-real";
import type { Carrier } from "../data/markets";

export interface CarrierAt {
  carrier: Carrier;
  /** 0..100 */
  score: number;
  /** Best technology: 0 none, 1 2G, 2 4G, 3 5G, 4 5G SA. Undefined with sample data. */
  tech?: number;
}

export type PlaceResult = { ok: true; nets: CarrierAt[] } | { ok: false; reason: "pick" | "outside" };

export async function scorePlace(opts: {
  country: string;
  carriers: Carrier[];
  /** operator ids of the real dataset, null when only sample data exists */
  operators: string[] | null;
  address: string;
  lat?: number;
  lon?: number;
}): Promise<PlaceResult> {
  const { country, carriers, operators, address, lat, lon } = opts;
  let nets: CarrierAt[];
  if (!operators) {
    nets = carriers.map((c) => ({ carrier: c, score: scoreFor(address, c.id) }));
  } else {
    if (lat === undefined || lon === undefined || Number.isNaN(lat) || Number.isNaN(lon)) return { ok: false, reason: "pick" };
    const cov = await coverageAt(country, { operators } as CoverageMeta, lat, lon);
    if (!cov) return { ok: false, reason: "outside" };
    nets = carriers.map((c) => {
      const o = cov[operators.indexOf(c.id)];
      return { carrier: c, score: o?.score ?? 0, tech: o?.tech ?? 0 };
    });
  }
  return { ok: true, nets: nets.sort((a, b) => b.score - a.score) };
}
