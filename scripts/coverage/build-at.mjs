#!/usr/bin/env node
// Turns the Austrian operators' open coverage data into the same 10 km tiles as Germany.
//
//   node scripts/coverage/build-at.mjs                  find current files, download (cached), build
//   node scripts/coverage/build-at.mjs --input a.csv --input b.csv   use local files
//   node scripts/coverage/build-at.mjs --inspect        list the files found and print their first lines
//
// Source: A1, Magenta (T-Mobile Austria) and Drei must publish modelled outdoor coverage as
// open data (CC BY 4.0) under the 2019/2020 spectrum decisions F 7/16 (3.4-3.8 GHz) and
// F 1/16 (700/1500/2100 MHz). RTR defines one CSV interface for all of them:
//
//   operator;reference;license;rfc_date;raster;dl_normal;ul_normal;dl_max;ul_max
//   H3A;F7/16;CCBY4.0;2026-09-30;100mN28140E47410;55000000;22000000;250000000;49000000
//
// raster is a cell of the same 100 m ETRS-LAEA grid the Bundesnetzagentur uses, so the
// tiles, the browser lookup and the city statistics are shared with Germany. Rates are
// bit/s, 0 means no coverage. How a row becomes a technology code (src/lib/grid.mjs):
//   F 7/16 (3.6 GHz, only used for 5G NR)        -> 5G
//   F 1/16 with a typical rate of 2 Mbit/s or more -> 4G (the bands carry 4G and 5G)
//   F 1/16 below 2 Mbit/s                        -> weak (shown like "2G only": calls, little data)
// The files only cover the auctioned bands. RTR's own coverage map is built from the same data.
//
// Output (committed by the coverage-data workflow):
//   public/coverage/at/<tx>-<ty>.bin     gzip, 10,000 uint16 cells per 10 km tile
//   src/data/generated/coverage-at.json  data release, source, license and city statistics
//
// If an operator's file cannot be found or read, nothing is written and the site keeps
// showing sample data for Austria: a missing operator would otherwise show as "no signal".

import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";
import { CELL, TECH, TILE, tileName } from "../../src/lib/grid.mjs";
import { TileSet, cityStats, csvLines, download, splitter } from "./build-de.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SOURCES = JSON.parse(readFileSync(join(ROOT, "scripts/coverage/sources.json"), "utf8")).AT;
const OPERATORS = SOURCES.operators; // index = bit position in the tile cells
const CITY_RADIUS_M = 3000;
const WEAK_BPS = 2_000_000;
const HEADER = ["operator", "reference", "license", "rfc_date", "raster", "dl_normal"];
const GRID_ID = /N(\d{4,7})E(\d{4,7})/i;

/** Technology code for one row of the RTR interface, 0 for no coverage. */
export function techOfRow(reference, dlNormal) {
  const dl = Number(dlNormal);
  if (!(dl > 0)) return TECH.none;
  if (/7\s*\/\s*16/.test(reference)) return TECH.g5;
  return dl >= WEAK_BPS ? TECH.g4 : TECH.g2;
}

/** Cell position in EPSG:3035 metres from an id like 100mN28140E47410. */
export function cellOfId(id) {
  const m = GRID_ID.exec(id);
  if (!m) return;
  let n = Number(m[1]), e = Number(m[2]);
  if (n < 1e6) { n *= CELL; e *= CELL; }
  return { e, n };
}

/**
 * Adds the rows of one CSV to a TileSet.
 * @param {AsyncIterable<string>} lines
 * @param {TileSet} set
 * @param {Record<string, string>} codes operator code in the file -> operator id
 */
export async function addFile(lines, set, codes = SOURCES.codes) {
  let col, split;
  const seen = {};
  let newest = "";
  for await (let line of lines) {
    if (!line.trim()) continue;
    if (!col) {
      line = line.replace(/^\uFEFF/, "");
      split = splitter(line.includes(";") ? ";" : ",");
      const header = split(line).map((s) => s.trim().toLowerCase());
      const missing = HEADER.filter((h) => !header.includes(h));
      if (missing.length) throw new Error(`not the RTR coverage interface (missing ${missing.join(", ")}; header: ${header.join(" | ")})`);
      col = Object.fromEntries(HEADER.map((h) => [h, header.indexOf(h)]));
      continue;
    }
    const r = split(line);
    set.rows++;
    const code = (r[col.operator] ?? "").trim().toUpperCase();
    const op = OPERATORS.indexOf(codes[code]);
    if (op < 0) continue;
    const tech = techOfRow(r[col.reference] ?? "", r[col.dl_normal]);
    if (!tech) continue;
    const pos = cellOfId(r[col.raster] ?? "");
    if (!pos) continue;
    set.add(pos.e, pos.n, op, tech);
    set.cells++;
    const key = `${codes[code]} ${(r[col.reference] ?? "").trim()}`;
    seen[key] = (seen[key] ?? 0) + 1;
    const d = (r[col.rfc_date] ?? "").trim();
    if (d > newest) newest = d;
  }
  if (!col) throw new Error("the file is empty");
  return { seen, newest };
}

// ---------- finding the current files ----------

/** Absolute .csv links in an HTML page. */
export function csvLinks(html, base) {
  const out = new Set();
  for (const m of html.matchAll(/href\s*=\s*["']([^"']+?\.csv(?:\?[^"']*)?)["']/gi)) {
    try { out.add(new URL(m[1].replace(/&amp;/g, "&"), base).href); } catch {}
  }
  return [...out];
}

async function fetchText(url) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 30_000);
  try {
    const res = await fetch(url, { headers: { "user-agent": "netzcheck-coverage-build" }, signal: ctrl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally { clearTimeout(t); }
}

/** Current file links from the publication pages, plus the configured fallbacks. */
async function findFiles() {
  const found = new Set();
  for (const page of SOURCES.pages) {
    try {
      const links = csvLinks(await fetchText(page), page);
      console.log(`coverage-at: ${page} -> ${links.length ? links.join(", ") : "no .csv links"}`);
      links.forEach((l) => found.add(l));
    } catch (e) {
      console.warn(`coverage-at: cannot read ${page}: ${e instanceof Error ? e.message : e}`);
    }
  }
  // Fallbacks only where the pages did not offer a file with the same name pattern.
  for (const f of SOURCES.files) {
    const stem = basename(new URL(f).pathname).replace(/\d{2}Q\d/i, "");
    if (![...found].some((l) => basename(new URL(l).pathname).replace(/\d{2}Q\d/i, "") === stem)) found.add(f);
  }
  return [...found];
}

// ---------- output ----------

function writeOutput(set, stand) {
  const tileDir = join(ROOT, "public/coverage/at");
  rmSync(tileDir, { recursive: true, force: true });
  mkdirSync(tileDir, { recursive: true });
  for (const [key, cells] of set.tiles) {
    const [tx, ty] = key.split(",").map(Number);
    const buf = Buffer.alloc(cells.length * 2);
    cells.forEach((v, i) => buf.writeUInt16LE(v, i * 2));
    writeFileSync(join(tileDir, tileName(tx, ty)), gzipSync(buf, { level: 9 }));
  }
  const geo = JSON.parse(readFileSync(join(ROOT, "src/data/city-geo.json"), "utf8")).AT;
  const cities = Object.fromEntries(Object.entries(geo).map(([slug, [lat, lon]]) => [slug, cityStats(set, lat, lon, CITY_RADIUS_M, OPERATORS)]));
  const meta = {
    stand, source: SOURCES.source, sourceUrl: SOURCES.sourceUrl, note: SOURCES.note,
    license: SOURCES.license, licenseUrl: SOURCES.licenseUrl,
    operators: OPERATORS, tile: TILE, cell: CELL, tiles: set.tiles.size, cityRadius: CITY_RADIUS_M, cities,
  };
  mkdirSync(join(ROOT, "src/data/generated"), { recursive: true });
  writeFileSync(join(ROOT, "src/data/generated/coverage-at.json"), JSON.stringify(meta, null, 1));
}

async function main() {
  const args = process.argv.slice(2);
  const inputs = args.flatMap((a, i) => (args[i - 1] === "--input" ? [a] : []));
  const files = inputs.length ? inputs : await findFiles();
  const local = [];
  for (const f of files) {
    if (!/^https?:/.test(f)) { local.push(f); continue; }
    try { local.push(await download(f, join(ROOT, ".cache/coverage/at"))); }
    catch (e) { console.warn(`coverage-at: download failed for ${f}: ${e instanceof Error ? e.message : e}`); }
  }
  if (args.includes("--inspect")) {
    for (const f of local) {
      console.log(`--- ${f}`);
      let k = 0;
      for await (const line of csvLines(f)) { console.log(line); if (++k > 5) break; }
    }
    return;
  }
  const set = new TileSet();
  const covered = {};
  let newest = "";
  for (const f of local) {
    try {
      const { seen, newest: d } = await addFile(csvLines(f), set);
      console.log(`coverage-at: ${basename(f)}: ${Object.entries(seen).map(([k, v]) => `${k} ${v.toLocaleString("en")}`).join(", ") || "no rows for A1, Magenta or Drei"}${d ? `, data as of ${d}` : ""}`);
      for (const k of Object.keys(seen)) covered[k.split(" ")[0]] = true;
      if (d > newest) newest = d;
    } catch (e) {
      console.warn(`coverage-at: skipped ${basename(f)}: ${e instanceof Error ? e.message : e}`);
    }
  }
  const missing = OPERATORS.filter((id) => !covered[id]);
  if (missing.length) {
    console.error(`coverage-at: no data for ${missing.join(", ")}. Nothing written; Austria keeps sample data. Add the operator's current CSV link to scripts/coverage/sources.json (AT.files).`);
    process.exit(1);
  }
  const stand = newest ? newest.slice(0, 7) : SOURCES.stand;
  writeOutput(set, stand);
  console.log(`coverage-at: ${set.rows.toLocaleString("en")} rows, ${set.cells.toLocaleString("en")} covered cell entries, ${set.tiles.size} tiles, data as of ${stand}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
