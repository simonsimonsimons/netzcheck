// Funkloch-Atlas: coverage statistics per district (Landkreis / kreisfreie Stadt)
// from the same 100 m grid the address check uses.
//
// District boundaries: BKG Verwaltungsgebiete 1:250 000 (VG250), fetched once per
// build from the BKG web feature service as GeoJSON in EPSG:3035, the grid's own
// projection. Licence dl-de/by-2-0, attribution "© BKG (year) dl-de/by-2-0".
//
// Every 100 m cell whose centre lies inside a district's land area counts once.
// A cell without any entry in the coverage data counts as "no signal".

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { CELL, TECH, TILE_CELLS, techAt, toLaea } from "../../src/lib/grid.mjs";

export const BOUNDARY_SOURCE = {
  url: "https://sgx.geodatenzentrum.de/wfs_vg250?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=vg250:vg250_krs&OUTPUTFORMAT=application/json&SRSNAME=EPSG:3035",
  name: { de: "BKG, Verwaltungsgebiete 1:250 000 (VG250)", en: "BKG, administrative areas 1:250,000 (VG250)" },
  infoUrl: "https://gdk.gdi-de.org/geonetwork/srv/api/records/cfbe95dc-81b9-4704-a61c-d71070d15fd3",
  license: "dl-de/by-2-0",
  licenseUrl: "https://www.govdata.de/dl-de/by-2-0",
};

const LAENDER = {
  "01": "Schleswig-Holstein", "02": "Hamburg", "03": "Niedersachsen", "04": "Bremen",
  "05": "Nordrhein-Westfalen", "06": "Hessen", "07": "Rheinland-Pfalz", "08": "Baden-Württemberg",
  "09": "Bayern", "10": "Saarland", "11": "Berlin", "12": "Brandenburg", "13": "Mecklenburg-Vorpommern",
  "14": "Sachsen", "15": "Sachsen-Anhalt", "16": "Thüringen",
};

export const slugify = (s) =>
  s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const CITY_BEZ = /kreisfreie stadt|stadtkreis/i;

/**
 * Reads district features (GeoJSON) into plain rings in EPSG:3035 metres.
 * Accepts either axis order and WGS84 degrees, since WFS servers differ there.
 * @param {any} geojson
 */
export function parseDistricts(geojson) {
  const byAgs = new Map();
  for (const f of geojson.features ?? []) {
    const p = Object.fromEntries(Object.entries(f.properties ?? {}).map(([k, v]) => [k.toLowerCase(), v]));
    if (p.gf !== undefined && p.gf !== null && Number(p.gf) !== 4) continue; // 4 = land area with structure
    const ags = String(p.ags ?? "").slice(0, 5);
    if (!/^\d{5}$/.test(ags) || !f.geometry) continue;
    const polys = f.geometry.type === "Polygon" ? [f.geometry.coordinates] : f.geometry.type === "MultiPolygon" ? f.geometry.coordinates : [];
    let d = byAgs.get(ags);
    if (!d) {
      const bez = String(p.bez ?? "");
      const gen = String(p.gen ?? ags);
      const city = CITY_BEZ.test(bez);
      d = { ags, gen, bez, city, name: city ? gen : `${bez} ${gen}`.trim(), land: LAENDER[ags.slice(0, 2)] ?? "", rings: [] };
      byAgs.set(ags, d);
    }
    for (const poly of polys) for (const ring of poly) d.rings.push(ring.map(toMetres));
  }
  // Unique, readable slugs: "muenchen" for the city, "landkreis-muenchen" for the district.
  const list = [...byAgs.values()].sort((a, b) => a.ags.localeCompare(b.ags));
  const seen = new Set();
  for (const d of list) {
    let slug = slugify(d.city ? d.gen : d.name);
    if (seen.has(slug)) slug = `${slug}-${d.ags}`;
    seen.add(slug);
    d.slug = slug;
  }
  return list;
}

/** One coordinate pair to EPSG:3035 [e, n], whatever the server sent. */
function toMetres([a, b]) {
  if (Math.abs(a) < 180 && Math.abs(b) < 180) {
    // Degrees: Germany has lon 5..16, lat 47..56.
    const { e, n } = a < 30 ? toLaea(b, a) : toLaea(a, b);
    return [e, n];
  }
  // Metres: in Germany easting is 4.0..4.7 M and northing 2.6..3.6 M, so the order shows.
  return a > 3.8e6 ? [a, b] : [b, a];
}

/**
 * Visits every grid cell whose centre lies inside the rings (even-odd rule, so holes
 * and enclaves work). Scanline fill with edges bucketed per row.
 * @param {number[][][]} rings
 * @param {(col: number, row: number) => void} visit
 */
export function eachCell(rings, visit) {
  let minN = Infinity, maxN = -Infinity;
  for (const r of rings) for (const [, n] of r) { if (n < minN) minN = n; if (n > maxN) maxN = n; }
  if (!Number.isFinite(minN)) return;
  const row0 = Math.ceil((minN - CELL / 2) / CELL);
  const rows = Math.ceil((maxN - CELL / 2) / CELL) - row0;
  if (rows <= 0) return;
  const buckets = Array.from({ length: rows }, () => []);
  for (const r of rings) {
    for (let k = 0; k < r.length; k++) {
      const [x1, y1] = r[k], [x2, y2] = r[(k + 1) % r.length];
      if (y1 === y2) continue;
      const lo = Math.min(y1, y2), hi = Math.max(y1, y2);
      const from = Math.ceil((lo - CELL / 2) / CELL), to = Math.ceil((hi - CELL / 2) / CELL);
      for (let row = from; row < to; row++) buckets[row - row0]?.push(x1, y1, x2, y2);
    }
  }
  const xs = [];
  for (let k = 0; k < rows; k++) {
    const b = buckets[k];
    if (!b.length) continue;
    const row = row0 + k, y = row * CELL + CELL / 2;
    xs.length = 0;
    for (let j = 0; j < b.length; j += 4) {
      const [x1, y1, x2, y2] = [b[j], b[j + 1], b[j + 2], b[j + 3]];
      xs.push(x1 + ((y - y1) * (x2 - x1)) / (y2 - y1));
    }
    xs.sort((p, q) => p - q);
    for (let j = 0; j + 1 < xs.length; j += 2) {
      const c0 = Math.ceil((xs[j] - CELL / 2) / CELL), c1 = Math.ceil((xs[j + 1] - CELL / 2) / CELL);
      for (let col = c0; col < c1; col++) visit(col, row);
    }
  }
}

const pct = (x, n) => (n ? Math.round((1000 * x) / n) / 10 : 0);

/**
 * Coverage shares for one district.
 * @param {import("./build-de.mjs").TileSet} set
 * @param {number[][][]} rings
 * @param {string[]} operators all operators in the cells, by bit index
 * @param {string[]} main operators that count for the index and the pairs
 */
export function districtStats(set, rings, operators, main) {
  const mainIdx = main.map((id) => operators.indexOf(id));
  const ops = operators.map(() => ({ no4g: 0, g4: 0, g5: 0, none: 0 }));
  const pairs = [];
  for (let a = 0; a < mainIdx.length; a++) for (let b = a + 1; b < mainIdx.length; b++) pairs.push({ a, b, no4g: 0 });
  let cells = 0, white = 0;
  let tileKey = "", tile;
  eachCell(rings, (col, row) => {
    const tx = Math.floor(col / TILE_CELLS), ty = Math.floor(row / TILE_CELLS);
    const key = `${tx},${ty}`;
    if (key !== tileKey) { tileKey = key; tile = set.tiles.get(key); }
    const v = tile ? tile[(row - ty * TILE_CELLS) * TILE_CELLS + (col - tx * TILE_CELLS)] : 0;
    cells++;
    let any4g = false;
    const has4g = [];
    operators.forEach((_, op) => {
      const t = techAt(v, op);
      const o = ops[op];
      if (t >= TECH.g4) { o.g4++; any4g = true; } else o.no4g++;
      if (t >= TECH.g5) o.g5++;
      if (t === TECH.none) o.none++;
      has4g[op] = t >= TECH.g4;
    });
    if (!any4g) white++;
    for (const p of pairs) if (!has4g[mainIdx[p.a]] && !has4g[mainIdx[p.b]]) p.no4g++;
  });
  const perOp = Object.fromEntries(operators.map((id, op) => [id, {
    g4: pct(ops[op].g4, cells), g5: pct(ops[op].g5, cells), no4g: pct(ops[op].no4g, cells), none: pct(ops[op].none, cells),
  }]));
  const index = mainIdx.length ? Math.round(10 * mainIdx.reduce((s, op) => s + perOp[operators[op]].no4g, 0) / mainIdx.length) / 10 : 0;
  return {
    km2: Math.round((cells * CELL * CELL) / 1e6),
    index, white: pct(white, cells), ops: perOp,
    pairs: pairs.map((p) => ({ ops: [main[p.a], main[p.b]], no4g: pct(p.no4g, cells) })),
  };
}

/** Downloads (or reuses) the district boundaries. */
export async function loadDistricts(cacheDir) {
  mkdirSync(cacheDir, { recursive: true });
  const file = join(cacheDir, "vg250_krs_3035.json");
  if (!existsSync(file)) {
    console.log("atlas: downloading district boundaries (BKG VG250)");
    const res = await fetch(BOUNDARY_SOURCE.url, { headers: { "user-agent": "netzcheck-coverage-build" } });
    if (!res.ok) throw new Error(`District boundaries: HTTP ${res.status}`);
    writeFileSync(file, await res.text());
  }
  return parseDistricts(JSON.parse(readFileSync(file, "utf8")));
}

/**
 * Builds the atlas JSON (for the pages) and a CSV (for journalists).
 * @param {import("./build-de.mjs").TileSet} set
 * @param {{ operators: string[], main: string[], stand: string, year: number }} opts
 * @param {any[]} districts from parseDistricts
 */
export function buildAtlas(set, districts, opts) {
  const rows = districts.map((d) => ({
    ags: d.ags, slug: d.slug, name: d.name, gen: d.gen, bez: d.bez, city: d.city, land: d.land,
    ...districtStats(set, d.rings, opts.operators, opts.main),
  })).filter((d) => d.km2 > 0);
  // Rank 1 = most dead spots. Ties: more area without any 4G first.
  rows.sort((a, b) => b.index - a.index || b.white - a.white || a.ags.localeCompare(b.ags));
  rows.forEach((r, i) => (r.rank = i + 1));
  const csv = [
    ["rang", "ags", "kreis", "bundesland", "flaeche_km2", "funkloch_index", "weisse_flecken", ...opts.main.flatMap((id) => [`${id}_ohne_4g`, `${id}_5g`])].join(";"),
    ...rows.map((r) => [r.rank, r.ags, r.name, r.land, r.km2, r.index, r.white, ...opts.main.flatMap((id) => [r.ops[id].no4g, r.ops[id].g5])].join(";")),
  ].join("\n");
  return {
    json: {
      stand: opts.stand, year: opts.year, main: opts.main,
      boundary: { ...BOUNDARY_SOURCE, url: undefined, attribution: `© BKG (${opts.year}) dl-de/by-2-0` },
      districts: rows,
    },
    csv: `\uFEFF${csv}\n`,
  };
}
