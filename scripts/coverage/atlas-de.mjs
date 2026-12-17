// Funkloch-Atlas: coverage statistics per district (Landkreis / kreisfreie Stadt)
// from the same 100 m grid the address check uses.
//
// District boundaries: BKG Verwaltungsgebiete 1:250 000 (VG250), fetched once per
// build from the BKG web feature service as GeoJSON in the grid's own projection
// (sources.json "crs": EPSG:25832 for the Bundesnetzagentur grid, EPSG:3035 before).
// Licence dl-de/by-2-0, attribution "© BKG (year) dl-de/by-2-0".
//
// Every 100 m cell whose centre lies inside a district's land area counts once.
// A cell without any entry in the coverage data counts as "no signal".

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import * as grid from "../../src/lib/grid.mjs";

const { CELL, TECH, TILE_CELLS, techAt } = grid;

export const BOUNDARY_SOURCE = {
  url: (crs) => `https://sgx.geodatenzentrum.de/wfs_vg250?SERVICE=WFS&VERSION=2.0.0&REQUEST=GetFeature&TYPENAMES=vg250:vg250_krs&OUTPUTFORMAT=application/json&SRSNAME=${crs}`,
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

/** Lat/lon to the grid system; grid.mjs gains `project` with the UTM grid, toLaea before. */
function projector(crs) {
  if (typeof grid.project === "function") return (lat, lon) => grid.project(crs, lat, lon);
  if (crs === "EPSG:3035") return grid.toLaea;
  throw new Error(`No projection for ${crs}`);
}

/**
 * Reads district features (GeoJSON) into plain rings in the grid's metres.
 * Accepts either axis order and WGS84 degrees, since WFS servers differ there.
 * @param {any} geojson
 * @param {string} [crs] grid system, "EPSG:25832" or "EPSG:3035"
 */
export function parseDistricts(geojson, crs = "EPSG:3035") {
  const toMetres = metresIn(crs);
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

/** Converter of one coordinate pair to [e, n] in the grid system, whatever the server sent. */
function metresIn(crs) {
  let proj; // only needed for degrees
  return ([a, b]) => {
    if (Math.abs(a) < 180 && Math.abs(b) < 180) {
      // Degrees: Germany has lon 5..16, lat 47..56.
      proj ??= projector(crs);
      const { e, n } = a < 30 ? proj(b, a) : proj(a, b);
      return [e, n];
    }
    // Metres: the ranges in Germany do not overlap, so the axis order shows.
    // EPSG:3035 easting 4.0..4.7 M, northing 2.6..3.6 M; EPSG:25832 easting 0.2..1.0 M, northing 5.2..6.2 M.
    if (crs === "EPSG:3035") return a > 3.8e6 ? [a, b] : [b, a];
    return a < b ? [a, b] : [b, a];
  };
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
 * How many networks offer 4G (or better), 5G, or anything at all in one cell.
 * The published Bundesnetzagentur files give these counts directly ("counts" tiles:
 * 3 bits per technology slot 2G, 4G, 5G, 5G SA). Per-operator tiles are counted.
 * Nothing here depends on which operator covers a cell, so the atlas needs no estimate.
 * @param {"counts" | "operators"} kind
 * @param {number} operators number of operators in per-operator tiles
 * @returns {(v: number) => { k4: number, k5: number, any: boolean }}
 */
export function cellReader(kind, operators = 4) {
  if (kind === "counts") {
    return (v) => {
      const k5 = Math.max(techAt(v, 2), techAt(v, 3));
      return { k4: Math.max(techAt(v, 1), k5), k5, any: v !== 0 };
    };
  }
  return (v) => {
    let k4 = 0, k5 = 0;
    for (let op = 0; op < operators; op++) {
      const t = techAt(v, op);
      if (t >= TECH.g4) k4++;
      if (t >= TECH.g5) k5++;
    }
    return { k4, k5, any: v !== 0 };
  };
}

/** Networks the dead-spot share is averaged over (Telekom, Vodafone, O2; 1&1 is still small). */
export const MAIN_NETWORKS = 3;

/**
 * Coverage shares for one district, all in percent of its land area.
 * @param {{ tiles: Map<string, Uint16Array> }} set
 * @param {number[][][]} rings
 * @param {(v: number) => { k4: number, k5: number, any: boolean }} read
 */
export function districtStats(set, rings, read) {
  let cells = 0, white = 0, dead = 0, single = 0, multi = 0, g5 = 0, sum4 = 0, gap = 0;
  let tileKey = "", tile;
  eachCell(rings, (col, row) => {
    const tx = Math.floor(col / TILE_CELLS), ty = Math.floor(row / TILE_CELLS);
    const key = `${tx},${ty}`;
    if (key !== tileKey) { tileKey = key; tile = set.tiles.get(key); }
    const v = tile ? tile[(row - ty * TILE_CELLS) * TILE_CELLS + (col - tx * TILE_CELLS)] : 0;
    const { k4, k5, any } = read(v);
    cells++;
    if (!any) dead++;
    if (k4 === 0) white++;
    else if (k4 === 1) single++;
    else multi++;
    if (k5 > 0) g5++;
    sum4 += k4;
    gap += (MAIN_NETWORKS - Math.min(k4, MAIN_NETWORKS)) / MAIN_NETWORKS;
  });
  return {
    km2: Math.round((cells * CELL * CELL) / 1e6),
    // Share of the area where a network, on average, has no 4G. Higher = more dead spots.
    index: pct(gap, cells),
    white: pct(white, cells), dead: pct(dead, cells), single: pct(single, cells), multi: pct(multi, cells),
    g5: pct(g5, cells),
    avg: cells ? Math.round((100 * sum4) / cells) / 100 : 0,
  };
}

/** Downloads (or reuses) the district boundaries. */
export async function loadDistricts(cacheDir, crs = "EPSG:3035") {
  mkdirSync(cacheDir, { recursive: true });
  const file = join(cacheDir, `vg250_krs_${crs.replace(/\D/g, "")}.json`);
  if (!existsSync(file)) {
    console.log(`atlas: downloading district boundaries (BKG VG250, ${crs})`);
    const res = await fetch(BOUNDARY_SOURCE.url(crs), { headers: { "user-agent": "netzcheck-coverage-build" } });
    if (!res.ok) throw new Error(`District boundaries: HTTP ${res.status}`);
    writeFileSync(file, await res.text());
  }
  return parseDistricts(JSON.parse(readFileSync(file, "utf8")), crs);
}

/**
 * Builds the atlas JSON (for the pages) and a CSV (for journalists).
 * @param {{ tiles: Map<string, Uint16Array> }} set
 * @param {any[]} districts from parseDistricts
 * @param {{ read: (v: number) => { k4: number, k5: number, any: boolean }, stand: string, year: number }} opts
 */
export function buildAtlas(set, districts, opts) {
  const rows = districts.map((d) => ({
    ags: d.ags, slug: d.slug, name: d.name, gen: d.gen, bez: d.bez, city: d.city, land: d.land,
    ...districtStats(set, d.rings, opts.read),
  })).filter((d) => d.km2 > 0);
  // Rank 1 = most dead spots. Ties: more area without any 4G first.
  rows.sort((a, b) => b.index - a.index || b.white - a.white || a.ags.localeCompare(b.ags));
  rows.forEach((r, i) => (r.rank = i + 1));
  const num = (v) => String(v).replace(".", ","); // German spreadsheet apps
  const csv = [
    ["rang", "ags", "kreis", "bundesland", "flaeche_km2", "funkloch_anteil_prozent", "kein_netz_mit_4g_prozent", "kein_empfang_prozent", "nur_ein_netz_4g_prozent", "mind_zwei_netze_4g_prozent", "5g_prozent", "netze_mit_4g_schnitt"].join(";"),
    ...rows.map((r) => [r.rank, r.ags, r.name, r.land, r.km2, r.index, r.white, r.dead, r.single, r.multi, r.g5, r.avg].map(num).join(";")),
  ].join("\n");
  return {
    json: {
      stand: opts.stand, year: opts.year,
      boundary: { name: BOUNDARY_SOURCE.name, infoUrl: BOUNDARY_SOURCE.infoUrl, license: BOUNDARY_SOURCE.license, licenseUrl: BOUNDARY_SOURCE.licenseUrl, attribution: `© BKG (${opts.year}) dl-de/by-2-0` },
      districts: rows,
    },
    csv: `\uFEFF${csv}\n`,
  };
}
