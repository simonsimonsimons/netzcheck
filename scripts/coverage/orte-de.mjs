// Ortsseiten: coverage per municipality (Gemeinde) for long-tail pages like
// "Netzabdeckung Bad Tölz" or "Funkloch Wolfratshausen".
//
// Boundaries: BKG VG250 municipalities (vg250_gem), the same service and licence as the
// district boundaries of the Funkloch-Atlas (dl-de/by-2-0). Population, where the service
// has it (VG250-EW, attribute EWZ), decides which places get a page; without it every
// town (Bezeichnung contains "Stadt") does. Runs in the action "Abdeckungsdaten aktualisieren".
//
// Per place: the official network counts over the whole municipal area (as in the atlas)
// and the per-operator estimate (as on the city pages), both from the 100 m grid.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BOUNDARY_SOURCE, districtStats, eachCell, slugify } from "./atlas-de.mjs";
import * as grid from "../../src/lib/grid.mjs";

const { TECH, TILE_CELLS, techAt, techScore } = grid;

/** Places with at least this many inhabitants get a page (when the data has EWZ). */
export const MIN_POPULATION = 5000;
/** Cloudflare Pages allows 20,000 files; tiles and other pages need about 9,000. */
export const MAX_PLACES = 6000;
const PAGE = 1000;

// VG250-EW has population per municipality; plain VG250 has the same geometry without it.
const SERVICES = [
  { url: "https://sgx.geodatenzentrum.de/wfs_vg250-ew", type: "vg250-ew:vg250_gem" },
  { url: "https://sgx.geodatenzentrum.de/wfs_vg250", type: "vg250:vg250_gem" },
];

const pageUrl = (svc, crs, start) =>
  `${svc.url}?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=${svc.type}&OUTPUTFORMAT=application/json&SRSNAME=${crs}&COUNT=${PAGE}&STARTINDEX=${start}`;

const lower = (o) => Object.fromEntries(Object.entries(o ?? {}).map(([k, v]) => [k.toLowerCase(), v]));

/**
 * Municipality features, page by page from the cache or the WFS.
 * @returns {AsyncGenerator<any>} GeoJSON features
 */
export async function* municipalityFeatures(cacheDir, crs) {
  mkdirSync(cacheDir, { recursive: true });
  let lastError;
  for (const svc of SERVICES) {
    const tag = svc.type.replace(/\W+/g, "_");
    try {
      let prevFirst;
      for (let start = 0, k = 0; ; start += PAGE, k++) {
        if (k >= 40) throw new Error("more than 40 pages, paging looks broken");
        const file = join(cacheDir, `${tag}_${crs.replace(/\D/g, "")}_${k}.json`);
        if (!existsSync(file)) {
          if (k === 0) console.log(`orte: downloading municipalities (${svc.type}, ${crs})`);
          const res = await fetch(pageUrl(svc, crs, start), { headers: { "user-agent": "netzcheck-coverage-build" }, signal: AbortSignal.timeout(180_000) });
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const text = await res.text();
          if (!text.trimStart().startsWith("{")) throw new Error(`no GeoJSON: ${text.slice(0, 120)}`);
          writeFileSync(file, text);
        }
        const features = JSON.parse(readFileSync(file, "utf8")).features ?? [];
        // A server that ignores STARTINDEX sends the first page again: stop instead of looping.
        const first = JSON.stringify(features[0]?.properties ?? null);
        if (k > 0 && first === prevFirst) throw new Error("server ignores STARTINDEX");
        prevFirst = first;
        for (const f of features) yield f;
        if (features.length < PAGE) return;
      }
    } catch (e) {
      lastError = e;
      console.warn(`orte: ${svc.type} failed (${e instanceof Error ? e.message : e}), trying the next service`);
    }
  }
  throw lastError ?? new Error("no municipality service");
}

/** Converter of one coordinate pair to grid metres (same rules as the atlas). */
function toMetres(crs) {
  return ([a, b]) => {
    if (Math.abs(a) < 180 && Math.abs(b) < 180) {
      const { e, n } = a < 30 ? grid.project(crs, b, a) : grid.project(crs, a, b);
      return [e, n];
    }
    if (crs === "EPSG:3035") return a > 3.8e6 ? [a, b] : [b, a];
    return a < b ? [a, b] : [b, a];
  };
}

/** Feature to { ags, gen, bez, ewz, rings } or undefined for water areas and odd records. */
export function parseMunicipality(f, crs) {
  const p = lower(f.properties);
  if (p.gf !== undefined && p.gf !== null && Number(p.gf) !== 4) return undefined;
  const ags = String(p.ags ?? "");
  if (!/^\d{8}$/.test(ags) || !f.geometry) return undefined;
  const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [];
  const m = toMetres(crs);
  const rings = [];
  for (const poly of polys) for (const ring of poly) rings.push(ring.map(m));
  const ewz = p.ewz === undefined || p.ewz === null || p.ewz === "" ? undefined : Number(p.ewz);
  return { ags, gen: String(p.gen ?? ags), bez: String(p.bez ?? ""), ewz: Number.isFinite(ewz) ? ewz : undefined, rings };
}

/**
 * Per-operator coverage over an area: score 0..100 and percent of the area with 5G, 4G, any signal.
 * @param {{ tiles: Map<string, Uint16Array> }} set per-operator tiles
 */
export function operatorStats(set, rings, operators) {
  const out = operators.map(() => ({ sum: 0, g5: 0, g4: 0, any: 0 }));
  let cells = 0, tileKey = "", tile;
  eachCell(rings, (col, row) => {
    const tx = Math.floor(col / TILE_CELLS), ty = Math.floor(row / TILE_CELLS);
    const key = `${tx},${ty}`;
    if (key !== tileKey) { tileKey = key; tile = set.tiles.get(key); }
    const v = tile ? tile[(row - ty * TILE_CELLS) * TILE_CELLS + (col - tx * TILE_CELLS)] : 0;
    cells++;
    for (let op = 0; op < operators.length; op++) {
      const t = techAt(v, op);
      out[op].sum += techScore(t);
      if (t >= TECH.g5) out[op].g5++;
      if (t >= TECH.g4) out[op].g4++;
      if (t >= TECH.g2) out[op].any++;
    }
  });
  const pct = (x) => (cells ? Math.round((100 * x) / cells) : 0);
  return Object.fromEntries(operators.map((id, op) => [id, { score: cells ? Math.round(out[op].sum / cells) : 0, g5: pct(out[op].g5), g4: pct(out[op].g4), any: pct(out[op].any) }]));
}

/**
 * Builds the places JSON.
 * @param {AsyncIterable<any> | Iterable<any>} features municipality GeoJSON features
 * @param {{ counts: any, perOperator: any, read: Function, operators: string[], districts: any[], crs: string, stand: string, year: number, skipNames?: string[] }} o
 */
export async function buildPlaces(features, o) {
  const kreis = new Map(o.districts.map((d) => [d.ags, d]));
  const byAgs = new Map();
  for await (const f of features) {
    const m = parseMunicipality(f, o.crs);
    if (!m) continue;
    const cur = byAgs.get(m.ags);
    if (cur) { cur.rings.push(...m.rings); cur.ewz ??= m.ewz; }
    else byAgs.set(m.ags, m);
  }
  const all = [...byAgs.values()];
  const withPop = all.some((m) => m.ewz !== undefined);
  const skip = new Set((o.skipNames ?? []).map((s) => s.toLowerCase()));
  let chosen = all.filter((m) => (withPop ? (m.ewz ?? 0) >= MIN_POPULATION : /stadt/i.test(m.bez)) && !skip.has(m.gen.toLowerCase()));
  chosen.sort((a, b) => (b.ewz ?? 0) - (a.ewz ?? 0) || a.ags.localeCompare(b.ags));
  chosen = chosen.slice(0, MAX_PLACES);
  console.log(`orte: ${all.length} municipalities, ${chosen.length} get a page (${withPop ? `population >= ${MIN_POPULATION}` : "towns, no population in the data"})`);

  // Readable unique slugs: "bad-toelz", for duplicates "neustadt-landkreis-coburg".
  const base = new Map();
  for (const m of chosen) { const s = slugify(m.gen); base.set(s, (base.get(s) ?? 0) + 1); }
  const seen = new Set();
  const places = chosen.map((m) => {
    const k = kreis.get(m.ags.slice(0, 5));
    let slug = slugify(m.gen);
    if (base.get(slug) > 1 && k) slug = `${slug}-${k.slug}`;
    if (seen.has(slug)) slug = `${slug}-${m.ags}`;
    seen.add(slug);
    const counts = districtStats(o.counts, m.rings, o.read);
    return {
      ags: m.ags, slug, name: m.gen, bez: m.bez, ewz: m.ewz,
      kreis: k ? { ags: k.ags, slug: k.slug, name: k.name } : undefined,
      land: k?.land ?? "",
      km2: counts.km2,
      counts: { index: counts.index, white: counts.white, dead: counts.dead, single: counts.single, multi: counts.multi, g5: counts.g5, avg: counts.avg },
      nets: operatorStats(o.perOperator, m.rings, o.operators),
    };
  }).filter((p) => p.km2 > 0);
  return {
    stand: o.stand, year: o.year,
    boundary: { name: BOUNDARY_SOURCE.name, infoUrl: BOUNDARY_SOURCE.infoUrl, license: BOUNDARY_SOURCE.license, licenseUrl: BOUNDARY_SOURCE.licenseUrl, attribution: `© BKG (${o.year}) dl-de/by-2-0` },
    minPopulation: withPop ? MIN_POPULATION : undefined,
    places: places.sort((a, b) => a.name.localeCompare(b.name, "de")),
  };
}
