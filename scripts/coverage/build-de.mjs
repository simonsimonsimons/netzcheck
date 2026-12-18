#!/usr/bin/env node
// Turns the Bundesnetzagentur "Mobilfunk-Monitoring" grid data (Germany, 100 m cells,
// per operator and technology) into small static tiles the browser can query.
//
//   node scripts/coverage/build-de.mjs                 download (cached) and build
//   node scripts/coverage/build-de.mjs --input f.zip   use a local ZIP or CSV
//   node scripts/coverage/build-de.mjs --inspect       print the CSV header and sample rows
//   node scripts/coverage/build-de.mjs --auto          as used by `npm run build`, see below
//
// Run by the GitHub Action "Abdeckungsdaten aktualisieren" (.github/workflows/coverage-data.yml),
// which commits the output in a pull request. Cloudflare Pages only serves the committed files.
//
// Output:
//   public/coverage/de/<tx>-<ty>.bin     gzip, 10,000 uint16 cells per 10 km tile
//   src/data/generated/coverage-de.json  data release, source, license and city statistics
//   (the network-count format goes to public/coverage/de-netze and coverage-de-netze.json)
//
// --auto runs only with COVERAGE_BUILD=1 (set it in the Cloudflare Pages environment to
// build real data on deploy). It no longer runs on every Pages build: on 2026-12-17 the
// step never finished there, and Pages builds one deployment at a time, so every later
// deploy queued behind it. Local builds and CI stay fast either way. If the download fails on a production build (branch main),
// the build fails and the previous deployment stays live; elsewhere the site falls back
// to sample data and says so.
//
// The column layout of the CSV is detected (cell id or coordinates; operators and
// technologies as columns or as rows). If detection fails, run --inspect and add a
// mapping to scripts/coverage/schema-de.json (see README).

import { spawn, spawnSync } from "node:child_process";
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { buildAtlas, cellReader, loadDistricts } from "./atlas-de.mjs";
import { buildPlaces, municipalityFeatures } from "./orte-de.mjs";
import { BITS, CELL, TECH, TILE, TILE_CELLS, locate, techAt, techScore, tileName, project } from "../../src/lib/grid.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SOURCES = JSON.parse(readFileSync(join(ROOT, "scripts/coverage/sources.json"), "utf8")).DE;
const OPERATORS = SOURCES.operators; // index = bit position in the tile cells
const CITY_RADIUS_M = 3000;

// ---------- column detection ----------

const norm = (s) =>
  ` ${String(s).toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9&]+/g, " ").trim()} `;

const OP_PATTERNS = {
  telekom: / (telekom|tdg|dtag|dt|magenta)(?= |\d)|telekom/,
  vodafone: / (vodafone|vf|vdf)(?= |\d)|vodafone/,
  o2: / (telefonica|o2|tef|tlf|tde)(?= |\d)|telefonica/,
  "1und1": / (1&1|1und1|1u1|1 1|1n1|drillisch)(?= |\d)|1&1|1und1/,
};

/** Operator id named in a header or value, or undefined. */
export function opOf(s) {
  const t = norm(s);
  return OPERATORS.find((id) => OP_PATTERNS[id]?.test(t));
}

/** Best technology named in a header or value (e.g. "5G SA", "LTE", "2G/4G"), or 0. */
export function techOf(s) {
  const t = norm(s);
  if (/5g ?sa|sa ?5g|standalone|nr ?sa/.test(t)) return TECH.g5sa;
  if (/5g|5 g| nr /.test(t)) return TECH.g5;
  if (/4g|4 g|lte/.test(t)) return TECH.g4;
  if (/2g|2 g|gsm/.test(t)) return TECH.g2;
  return 0;
}

/** Technology from a bare number (2, 4, 5) as some files code it. */
const techOfNumber = (v) => ({ 2: TECH.g2, 3: TECH.g4, 4: TECH.g4, 5: TECH.g5 })[Number(v)] ?? 0;

const truthy = (v) => {
  const s = String(v).trim().toLowerCase();
  if (/^(1|true|ja|yes|x|j|wahr|y)$/.test(s)) return true;
  const n = Number(s.replace(",", "."));
  return Number.isFinite(n) && n > 0;
};

const GRID_ID = /N(\d{4,7})E(\d{4,7})/i;

/**
 * Works out how to read cells, operators and technologies from the header and some rows.
 * @param {string[]} header
 * @param {string[][]} rows
 * @param {any} [override] contents of schema-de.json
 */
export function detectSchema(header, rows, override = {}) {
  const col = (name) => {
    const i = header.indexOf(name);
    if (i < 0) throw new Error(`schema-de.json names column "${name}", which is not in the file`);
    return i;
  };
  const sample = (i) => rows.map((r) => r[i] ?? "").filter((v) => v !== "");
  const h = header.map(norm);

  // Where is the cell?
  let cell;
  if (override.id) cell = { kind: "id", i: col(override.id) };
  else if (override.x && override.y) cell = { kind: "xy", x: col(override.x), y: col(override.y) };
  else {
    const idCol = header.findIndex((_, i) => sample(i).length && sample(i).every((v) => GRID_ID.test(v)));
    if (idCol >= 0) cell = { kind: "id", i: idCol };
    else {
      const find = (re) => h.findIndex((n) => re.test(n));
      const x = find(/^ (x|x mp|x mp 100m|x 3035|ost|rechtswert|easting|e) $/);
      const y = find(/^ (y|y mp|y mp 100m|y 3035|nord|hochwert|northing|n) $/);
      const lat = find(/^ (lat|latitude|breite|y wgs84) $/);
      const lon = find(/^ (lon|lng|longitude|laenge|x wgs84) $/);
      if (x >= 0 && y >= 0) cell = { kind: "xy", x, y };
      else if (lat >= 0 && lon >= 0) cell = { kind: "latlon", lat, lon };
    }
  }
  if (!cell) throw new Error("No grid cell column found (expected an id like 100mN26840E43341, or x/y columns in EPSG:3035).");

  // Operators and technologies.
  if (override.wide) {
    return { cell, kind: "wide", cols: Object.entries(override.wide).map(([name, [op, tech]]) => ({ i: col(name), op: OPERATORS.indexOf(op), tech: TECH[tech] })) };
  }
  if (override.operator) {
    return { cell, kind: "long", op: col(override.operator), tech: override.technology ? col(override.technology) : -1, flag: override.flag ? col(override.flag) : -1 };
  }
  const opCol = h.findIndex((n) => /betreiber|operator|anbieter|provider|mno|netz /.test(n));
  const techCol = h.findIndex((n) => /technolog|tech|standard|generation|funkstandard/.test(n));
  if (opCol >= 0 && sample(opCol).some((v) => opOf(v))) {
    const flag = h.findIndex((n, i) => i !== opCol && i !== techCol && /versorg|abdeck|coverage|verfueg/.test(n));
    return { cell, kind: "long", op: opCol, tech: techCol, flag };
  }
  const cols = [];
  header.forEach((name, i) => {
    const op = opOf(name);
    if (!op) return;
    cols.push({ i, op: OPERATORS.indexOf(op), tech: techOf(name) }); // tech 0: value carries the technology
  });
  if (cols.length) return { cell, kind: "wide", cols };
  // The published Bundesnetzagentur files (2026): per cell only how MANY networks offer each
  // technology, e.g. id,gsm_out,lte,nr_sa,nr_gesamt with values 0..4. No operator names.
  const counts = COUNT_SLOTS.map((re) => h.findIndex((n) => re.test(n)));
  if (counts.filter((i) => i >= 0).length >= 2) return { cell, kind: "counts", cols: counts.map((i, slot) => ({ i, slot })).filter((c) => c.i >= 0) };
  throw new Error("No operator columns found (expected e.g. telekom_5g … or a column 'betreiber').");
}

/** Columns of the network-count format, in slot order: 2G, 4G, 5G (any), 5G SA. */
export const COUNT_SLOTS = [/^ (gsm|gsm out|2g) $/, /^ (lte|4g) $/, /^ (nr gesamt|nr|5g|5g gesamt) $/, /^ (nr sa|5g sa) $/];
export const COUNT_NAMES = ["g2", "g4", "g5", "g5sa"];

// ---------- conversion ----------

/** Cell position in EPSG:3035 metres for one row. */
function cellOf(schema, r) {
  const c = schema.cell;
  if (c.kind === "id") {
    const m = GRID_ID.exec(r[c.i] ?? "");
    if (!m) return;
    // "100mN26840E43341" counts in 100 m units, "CRS3035RES100mN2684000E4334100" in metres.
    let n = Number(m[1]), e = Number(m[2]);
    if (n < 1e6) { n *= CELL; e *= CELL; }
    return { e, n };
  }
  if (c.kind === "xy") {
    const e = Number(String(r[c.x]).replace(",", ".")), n = Number(String(r[c.y]).replace(",", "."));
    return Number.isFinite(e) && Number.isFinite(n) ? { e, n } : undefined;
  }
  const lat = Number(String(r[c.lat]).replace(",", ".")), lon = Number(String(r[c.lon]).replace(",", "."));
  return Number.isFinite(lat) && Number.isFinite(lon) ? project(SOURCES.crs, lat, lon) : undefined;
}

/** [operator index, technology] pairs a row reports; for the count format [slot, networks]. */
function* coverageOf(schema, r) {
  if (schema.kind === "counts") {
    for (const c of schema.cols) {
      const n = Math.round(Number(String(r[c.i] ?? "").replace(",", ".")));
      if (n > 0) yield [c.slot, Math.min(n, 7)];
    }
    return;
  }
  if (schema.kind === "wide") {
    for (const c of schema.cols) {
      const v = r[c.i] ?? "";
      if (c.op < 0) continue;
      if (c.tech) { if (truthy(v)) yield [c.op, c.tech]; }
      else { const t = techOf(v) || techOfNumber(v); if (t) yield [c.op, t]; }
    }
    return;
  }
  const op = OPERATORS.indexOf(opOf(r[schema.op] ?? "") ?? "");
  if (op < 0) return;
  if (schema.flag >= 0 && !truthy(r[schema.flag])) return;
  const t = schema.tech >= 0 ? techOf(r[schema.tech]) || techOfNumber(r[schema.tech]) : 0;
  if (t) yield [op, t];
}

/** Collects cells into tiles; keeps the best technology per operator. */
export class TileSet {
  tiles = new Map();
  rows = 0;
  cells = 0;
  add(e, n, op, tech) {
    const { tx, ty, i } = locate(e, n);
    const key = `${tx},${ty}`;
    let t = this.tiles.get(key);
    if (!t) this.tiles.set(key, (t = new Uint16Array(TILE_CELLS * TILE_CELLS)));
    const cur = techAt(t[i], op);
    if (tech > cur) t[i] = (t[i] & ~(0b111 << (op * BITS))) | (tech << (op * BITS));
  }
  /** Makes sure the tile of a point exists, so cells reported with no network read as 0, not as "no data". */
  touch(e, n) {
    const { tx, ty } = locate(e, n);
    const key = `${tx},${ty}`;
    if (!this.tiles.has(key)) this.tiles.set(key, new Uint16Array(TILE_CELLS * TILE_CELLS));
  }
  /** Cell value at a point; undefined outside the data. */
  at(e, n) {
    const { tx, ty, i } = locate(e, n);
    return this.tiles.get(`${tx},${ty}`)?.[i];
  }
}

export function splitter(delim) {
  return (line) => {
    if (!line.includes('"')) return line.split(delim);
    const out = [];
    let cur = "", q = false;
    for (let k = 0; k < line.length; k++) {
      const ch = line[k];
      if (q) {
        if (ch === '"' && line[k + 1] === '"') { cur += '"'; k++; }
        else if (ch === '"') q = false;
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) { out.push(cur); cur = ""; }
      else cur += ch;
    }
    out.push(cur);
    return out;
  };
}

const guessDelim = (line) => [";", ",", "\t", "|"].map((d) => [d, line.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];

/**
 * Reads CSV lines into a TileSet.
 * @param {AsyncIterable<string>} lines
 * @param {any} [override]
 */
export async function convert(lines, override = {}) {
  const set = new TileSet();
  let header, split, schema;
  const buffer = [];
  const t0 = Date.now();
  const take = (r) => {
    if (++set.rows % 2_000_000 === 0) console.log(`coverage: ${(set.rows / 1e6).toFixed(0)} M rows, ${set.tiles.size} tiles, ${Math.round((Date.now() - t0) / 1000)} s`);
    const pos = cellOf(schema, r);
    if (!pos) return;
    let any = false;
    if (schema.kind === "counts") set.touch(pos.e, pos.n);
    for (const [op, tech] of coverageOf(schema, r)) { set.add(pos.e, pos.n, op, tech); any = true; }
    if (any) set.cells++;
  };
  for await (let line of lines) {
    if (!line.trim()) continue;
    if (!header) {
      line = line.replace(/^\uFEFF/, "");
      split = splitter(override.delimiter ?? guessDelim(line));
      header = split(line).map((s) => s.trim());
      continue;
    }
    const r = split(line);
    if (!schema) {
      buffer.push(r);
      if (buffer.length < 200) continue;
      schema = detectSchema(header, buffer, override);
      buffer.forEach(take);
      continue;
    }
    take(r);
  }
  if (!header) throw new Error("The CSV is empty.");
  if (!schema) { schema = detectSchema(header, buffer, override); buffer.forEach(take); }
  return { set, header, schema };
}

/** Area statistics of the count format: share with at least one / all networks, per technology. */
export function cityCounts(set, lat, lon, networks, radius = CITY_RADIUS_M, crs = "EPSG:3035") {
  const c = project(crs, lat, lon);
  const out = COUNT_NAMES.map(() => ({ some: 0, all: 0 }));
  let cells = 0, dead = 0;
  for (let n = c.n - radius; n <= c.n + radius; n += CELL) {
    for (let e = c.e - radius; e <= c.e + radius; e += CELL) {
      if ((e - c.e) ** 2 + (n - c.n) ** 2 > radius ** 2) continue;
      const v = set.at(e, n) ?? 0;
      cells++;
      if (!techAt(v, 0) && !techAt(v, 1)) dead++;
      COUNT_NAMES.forEach((_, k) => {
        const x = techAt(v, k);
        if (x > 0) out[k].some++;
        if (x >= networks) out[k].all++;
      });
    }
  }
  const pct = (x) => Math.round((1000 * x) / cells) / 10;
  return { ...Object.fromEntries(COUNT_NAMES.map((name, k) => [name, { some: pct(out[k].some), all: pct(out[k].all) }])), none: pct(dead) };
}

/**
 * Estimated per-operator tiles from a count TileSet: a cell where k networks offer a
 * technology is given to the k operators with the largest national share for it
 * (order in sources.json, estimate.order). An estimate, labelled as such on the site.
 */
export function estimateOperators(counts, order) {
  const est = new TileSet();
  const rank = COUNT_NAMES.map((name) => OPERATORS.map((op) => {
    const r = (order[name] ?? []).indexOf(op);
    return r < 0 ? Infinity : r;
  }));
  // Best technology code per slot: 2G=1, 4G=2, 5G=3, 5G SA=4.
  const code = [TECH.g2, TECH.g4, TECH.g5, TECH.g5sa];
  for (const [key, cells] of counts.tiles) {
    const out = new Uint16Array(cells.length);
    for (let i = 0; i < cells.length; i++) {
      const v = cells[i];
      if (!v) continue;
      let w = 0;
      for (let op = 0; op < OPERATORS.length; op++) {
        let best = 0;
        for (let k = 0; k < COUNT_NAMES.length; k++) if (techAt(v, k) > rank[k][op] && code[k] > best) best = code[k];
        w |= best << (op * BITS);
      }
      out[i] = w;
    }
    est.tiles.set(key, out);
  }
  est.rows = counts.rows;
  est.cells = counts.cells;
  return est;
}

/** Area statistics for a circle around a city centre. */
export function cityStats(set, lat, lon, radius = CITY_RADIUS_M, operators = OPERATORS, crs = "EPSG:3035") {
  const c = project(crs, lat, lon);
  const out = operators.map(() => ({ sum: 0, g5: 0, g4: 0, any: 0 }));
  let cells = 0;
  for (let n = c.n - radius; n <= c.n + radius; n += CELL) {
    for (let e = c.e - radius; e <= c.e + radius; e += CELL) {
      if ((e - c.e) ** 2 + (n - c.n) ** 2 > radius ** 2) continue;
      const v = set.at(e, n) ?? 0;
      cells++;
      operators.forEach((_, op) => {
        const t = techAt(v, op);
        out[op].sum += techScore(t);
        if (t >= TECH.g5) out[op].g5++;
        if (t >= TECH.g4) out[op].g4++;
        if (t >= TECH.g2) out[op].any++;
      });
    }
  }
  const pct = (x) => Math.round((100 * x) / cells);
  return Object.fromEntries(operators.map((id, op) => [id, {
    score: Math.round(out[op].sum / cells), g5: pct(out[op].g5), g4: pct(out[op].g4), any: pct(out[op].any),
  }]));
}

// ---------- I/O ----------

export async function download(url, dir) {
  mkdirSync(dir, { recursive: true });
  const file = join(dir, basename(new URL(url).pathname));
  if (existsSync(file)) { console.log(`coverage: using cached ${file}`); return file; }
  console.log(`coverage: downloading ${url}`);
  // Abort when no bytes arrive for a minute, so a stalled server fails the job instead of hanging it.
  const ctrl = new AbortController();
  let stall = setTimeout(() => ctrl.abort(), 60_000);
  const res = await fetch(url, { headers: { "user-agent": "netzcheck-coverage-build" }, signal: ctrl.signal });
  if (!res.ok || !res.body) throw new Error(`Download failed: HTTP ${res.status}`);
  let bytes = 0, logged = 0;
  const body = Readable.fromWeb(res.body);
  body.on("data", (chunk) => {
    bytes += chunk.length;
    clearTimeout(stall);
    stall = setTimeout(() => ctrl.abort(), 60_000);
    if (bytes - logged > 20e6) { logged = bytes; console.log(`coverage: ${Math.round(bytes / 1e6)} MB`); }
  });
  try { await pipeline(body, createWriteStream(`${file}.part`)); }
  finally { clearTimeout(stall); }
  console.log(`coverage: downloaded ${Math.round(bytes / 1e6)} MB`);
  const { renameSync } = await import("node:fs");
  renameSync(`${file}.part`, file);
  return file;
}

/** Line stream of the (first) CSV in a ZIP, or of a plain CSV. */
export function csvLines(file) {
  let input;
  if (/\.zip$/i.test(file)) {
    // unzip where installed, else Python's zipfile (both exist on Cloudflare's and GitHub's build images).
    const hasUnzip = !process.env.COVERAGE_NO_UNZIP && spawnSync("unzip", ["-v"], { stdio: "ignore" }).status === 0;
    const py = "import sys,zipfile,shutil\nz=zipfile.ZipFile(sys.argv[1])\nfor n in z.namelist():\n if n.lower().endswith('.csv'):\n  shutil.copyfileobj(z.open(n),sys.stdout.buffer)";
    const child = hasUnzip
      ? spawn("unzip", ["-C", "-p", file, "*.csv"], { stdio: ["ignore", "pipe", "inherit"] })
      : spawn("python3", ["-I", "-c", py, file], { stdio: ["ignore", "pipe", "inherit"] });
    child.on("error", (e) => console.error(`coverage: cannot unpack ${file}: ${e.message}`));
    input = child.stdout;
  } else input = createReadStream(file);
  return createInterface({ input, crlfDelay: Infinity });
}

/**
 * Funkloch-Atlas per district, from the official counts (no per-operator estimate).
 * Optional: if the boundaries cannot be loaded the site simply has no atlas pages.
 */
async function writeAtlas(set, schema) {
  const outJson = join(ROOT, "src/data/generated/atlas-de.json");
  const outCsv = join(ROOT, "public/atlas/funkloch-atlas-de.csv");
  try {
    // Same grid system as the tiles (sources.json "crs"; EPSG:3035 when unset).
    const districts = await loadDistricts(join(ROOT, ".cache/coverage"), SOURCES.crs ?? "EPSG:3035");
    if (districts.length < 300) throw new Error(`only ${districts.length} districts in the boundary data`);
    const { json, csv } = buildAtlas(set, districts, {
      read: cellReader(schema.kind === "counts" ? "counts" : "operators", OPERATORS.length),
      stand: SOURCES.stand, year: Number(SOURCES.stand.slice(0, 4)),
    });
    mkdirSync(dirname(outJson), { recursive: true });
    writeFileSync(outJson, JSON.stringify(json));
    mkdirSync(dirname(outCsv), { recursive: true });
    writeFileSync(outCsv, csv);
    console.log(`atlas: ${json.districts.length} districts, most dead spots: ${json.districts[0].name} (${json.districts[0].index} %)`);
  } catch (e) {
    // Keep the last committed atlas rather than deleting it.
    console.warn(`atlas: skipped (${e instanceof Error ? e.message : e})`);
  }
}

/**
 * Ortsseiten: official counts and per-operator estimate per municipality.
 * Optional like the atlas: without boundaries the last committed file stays.
 */
async function writePlaces(counts, perOperator, schema) {
  const out = join(ROOT, "src/data/generated/orte-de.json");
  try {
    const crs = SOURCES.crs ?? "EPSG:3035";
    const cache = join(ROOT, ".cache/coverage");
    const districts = await loadDistricts(cache, crs);
    const json = await buildPlaces(municipalityFeatures(cache, crs), {
      counts, perOperator, read: cellReader(schema.kind === "counts" ? "counts" : "operators", OPERATORS.length),
      operators: OPERATORS, districts, crs, stand: SOURCES.stand, year: Number(SOURCES.stand.slice(0, 4)),
    });
    if (json.places.length < 500) throw new Error(`only ${json.places.length} places`);
    writeFileSync(out, JSON.stringify(json));
    console.log(`orte: ${json.places.length} places written`);
  } catch (e) {
    console.warn(`orte: skipped (${e instanceof Error ? e.message : e})`);
  }
}

function writeOutput(set, header, schema, extra = {}) {
  // The count format is a different dataset: per-operator readers must not mistake it for theirs.
  const counts = schema.kind === "counts";
  const name = counts ? "de-netze" : "de";
  const tileDir = join(ROOT, `public/coverage/${name}`);
  rmSync(tileDir, { recursive: true, force: true });
  mkdirSync(tileDir, { recursive: true });
  for (const [key, cells] of set.tiles) {
    const [tx, ty] = key.split(",").map(Number);
    const buf = Buffer.alloc(cells.length * 2);
    cells.forEach((v, i) => buf.writeUInt16LE(v, i * 2));
    writeFileSync(join(tileDir, tileName(tx, ty)), gzipSync(buf, { level: 9 }));
  }
  const geo = JSON.parse(readFileSync(join(ROOT, "src/data/city-geo.json"), "utf8")).DE;
  const networks = SOURCES.networks ?? OPERATORS.length;
  const cities = Object.fromEntries(Object.entries(geo).map(([slug, [lat, lon]]) =>
    [slug, counts ? cityCounts(set, lat, lon, networks, CITY_RADIUS_M, SOURCES.crs) : cityStats(set, lat, lon, CITY_RADIUS_M, OPERATORS, SOURCES.crs)]));
  const meta = {
    stand: SOURCES.stand, source: SOURCES.source, sourceUrl: SOURCES.sourceUrl,
    license: SOURCES.license, licenseUrl: SOURCES.licenseUrl,
    ...(counts ? { kind: "counts", slots: COUNT_NAMES, networks } : { operators: OPERATORS }),
    ...extra,
    crs: SOURCES.crs ?? "EPSG:3035", tile: TILE, cell: CELL, tiles: set.tiles.size, cityRadius: CITY_RADIUS_M, cities,
  };
  mkdirSync(join(ROOT, "src/data/generated"), { recursive: true });
  writeFileSync(join(ROOT, `src/data/generated/coverage-${name}.json`), JSON.stringify(meta, null, 1));
  console.log(`coverage: ${set.rows.toLocaleString("en")} rows, ${set.cells.toLocaleString("en")} covered cells, ${set.tiles.size} tiles (${schema.kind}, columns: ${header.join(" | ")})`);
}

async function main() {
  const args = process.argv.slice(2);
  const arg = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
  const auto = args.includes("--auto");
  if (auto && !process.env.COVERAGE_BUILD) {
    console.log("coverage: skipped (set COVERAGE_BUILD=1 to build real coverage data locally)");
    return;
  }
  const overrideFile = join(ROOT, "scripts/coverage/schema-de.json");
  const override = existsSync(overrideFile) ? JSON.parse(readFileSync(overrideFile, "utf8")) : {};
  try {
    const file = arg("--input") ?? (await download(SOURCES.url, join(ROOT, ".cache/coverage")));
    if (args.includes("--inspect")) {
      // First lines, then how often each value occurs per column over the whole file,
      // so the meaning of numeric codes (e.g. operator count or bit mask) can be read off.
      let k = 0, header, split;
      const hist = [];
      for await (const line of csvLines(file)) {
        if (k < 13) console.log(line);
        if (!header) { split = splitter(guessDelim(line)); header = split(line); header.forEach(() => hist.push(new Map())); k++; continue; }
        split(line).forEach((v, i) => { const m = hist[i]; if (m && (m.size < 64 || m.has(v))) m.set(v, (m.get(v) ?? 0) + 1); });
        k++;
      }
      console.log(`coverage: ${(k - 1).toLocaleString("en")} rows`);
      header.forEach((h, i) => {
        if (hist[i].size >= 64) { console.log(`coverage: column ${h}: 64+ distinct values`); return; }
        const vals = [...hist[i]].sort((x, y) => (Number(x[0]) - Number(y[0])) || x[0].localeCompare(y[0]));
        console.log(`coverage: column ${h}: ${vals.map(([v, n]) => `${v}=${n.toLocaleString("en")}`).join(", ")}`);
      });
      process.exit(0);
    }
    const { set, header, schema } = await convert(csvLines(file), override);
    if (!set.cells) throw new Error(`No covered cells found. Columns: ${header.join(" | ")}. Run with --inspect and add scripts/coverage/schema-de.json.`);
    writeOutput(set, header, schema);
    await writeAtlas(set, schema);
    if (schema.kind === "counts" && SOURCES.estimate) {
      // Per-operator estimate for the network comparison (see estimateOperators).
      const est = estimateOperators(set, SOURCES.estimate.order);
      writeOutput(est, header, { kind: "estimated" }, {
        estimated: true,
        note: {
          de: "Wie viele Netze an einem Ort 2G, 4G oder 5G haben, stammt aus amtlichen Daten der Bundesnetzagentur. Welches Netz das jeweils ist, schätzen wir nach der bundesweiten Abdeckung der Betreiber. Gerechnet wird für draußen.",
          en: "How many networks offer 2G, 4G or 5G at a place comes from official Bundesnetzagentur data. Which network that is, we estimate from each operator's nationwide coverage. Calculated for outdoors.",
        },
      });
      await writePlaces(set, est, schema);
    } else if (schema.kind !== "counts") {
      await writePlaces(set, set, schema);
    }
  } catch (e) {
    const production = process.env.CF_PAGES_BRANCH === "main";
    console.error(`coverage: ${e instanceof Error ? e.message : e}`);
    if (!auto || production) process.exit(1);
    console.warn("coverage: continuing without real coverage data; the site shows sample data and says so.");
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
