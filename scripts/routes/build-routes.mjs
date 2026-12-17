#!/usr/bin/env node
// Coverage along commuter and long-distance routes (src/data/routes/de.json), for the
// dead-zone route pages such as /de-de/funkloecher/ice-hamburg-berlin/.
//
//   node scripts/routes/build-routes.mjs              compute stats from the coverage tiles
//   node scripts/routes/build-routes.mjs --auto       skips quietly without tiles (no longer part of npm run build; the coverage-data workflow runs this script)
//   node scripts/routes/build-routes.mjs --fetch-only fetch route courses into scripts/routes/geometry-de.json
//   node scripts/routes/build-routes.mjs --no-fetch   never go online, use stored courses or straight lines
//
// Needs the tiles from scripts/coverage/build-de.mjs (public/coverage/de), so it runs after it.
//
// Route course: the track or motorway is routed between the stops with BRouter on
// OpenStreetMap data (© OpenStreetMap contributors, ODbL). Courses are taken from
// scripts/routes/geometry-de.json when committed there (run --fetch-only once and commit,
// so deploys do not query BRouter), else fetched and cached in .cache/routes. If that fails,
// the route falls back to straight lines between the stops and the page says the course
// is approximate. This script never fails the build.
//
// Output: src/data/generated/routes-de.json

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { TECH, TILE_CELLS, locate, techAt, techScore, tileName, project } from "../../src/lib/grid.mjs";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const SOURCES = JSON.parse(readFileSync(join(ROOT, "scripts/coverage/sources.json"), "utf8")).DE;
const OPERATORS = SOURCES.operators;
// Points in the grid system of the German tiles (EPSG:25832, metric like LAEA).
const toGrid = (lat, lon) => project(SOURCES.crs, lat, lon);
const ROUTES = JSON.parse(readFileSync(join(ROOT, "src/data/routes/de.json"), "utf8")).routes;
const TILE_DIR = join(ROOT, "public/coverage/de");
const STORED = join(ROOT, "scripts/routes/geometry-de.json");
const CACHE = join(ROOT, ".cache/routes");

/** Sample spacing along the route in metres (one grid cell). */
export const STEP = 100;
/** Strip resolution: buckets per route for the coverage band on the page. */
export const BUCKETS = 120;
/** Gaps shorter than this are noise (tunnel mouths, geocoding of the track). */
export const MIN_GAP = 500;
/** Covered stretches shorter than this do not split a gap. */
export const BRIDGE = 300;

const BROUTER = "https://brouter.de/brouter";
const PROFILE = { rail: "rail", road: "car-fast" };

// ---------- geometry ----------

const stopsKey = (route) => `${route.kind}:${route.stops.map(([, lat, lon]) => `${lat},${lon}`).join("|")}`;

const dist = (a, b) => Math.hypot(a.e - b.e, a.n - b.n);

/** Length of a polyline of [lat, lon] in metres (in the tile grid system, metric and close to true at this scale). */
export function lineLength(coords) {
  let len = 0;
  for (let i = 1; i < coords.length; i++) len += dist(toGrid(...coords[i - 1]), toGrid(...coords[i]));
  return len;
}

/** Points every `step` metres along a polyline of [lat, lon], in grid metres. */
export function sampleLine(coords, step = STEP) {
  const pts = coords.map(([lat, lon]) => toGrid(lat, lon));
  const out = [pts[0]];
  let carry = 0; // distance walked since the last sample
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    const seg = dist(a, b);
    let at = step - carry;
    while (at <= seg) {
      const f = at / seg;
      out.push({ e: a.e + f * (b.e - a.e), n: a.n + f * (b.n - a.n) });
      at += step;
    }
    carry = seg - (at - step);
  }
  return out;
}

/** Checks a routed course against the stops: it must pass near each and not wander off. */
export function plausible(route, coords) {
  if (!Array.isArray(coords) || coords.length < 2) return false;
  const direct = lineLength(route.stops.map(([, lat, lon]) => [lat, lon]));
  const len = lineLength(coords);
  if (len < direct * 0.95 || len > direct * 1.8) return false;
  const pts = coords.map(([lat, lon]) => toGrid(lat, lon));
  return route.stops.every(([, lat, lon]) => {
    const s = toGrid(lat, lon);
    return pts.some((p) => dist(p, s) < 3000);
  });
}

async function fetchCourse(route) {
  const lonlats = route.stops.map(([, lat, lon]) => `${lon},${lat}`).join("|");
  const url = `${BROUTER}?lonlats=${encodeURIComponent(lonlats)}&profile=${PROFILE[route.kind]}&alternativeidx=0&format=geojson`;
  const res = await fetch(url, { headers: { "user-agent": "funkloch-check.de route build (twice a year)" }, signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  const line = json.features?.[0]?.geometry?.coordinates;
  if (!Array.isArray(line)) throw new Error("no line in the BRouter answer");
  // GeoJSON is [lon, lat, ele]; keep [lat, lon] at ~1 m precision.
  return line.map(([lon, lat]) => [Math.round(lat * 1e5) / 1e5, Math.round(lon * 1e5) / 1e5]);
}

const readJson = (file) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {});

/** Course of a route: stored, cached, fetched, or straight lines between the stops. */
async function course(route, { online, stored }) {
  const key = stopsKey(route);
  const hit = stored[route.slug];
  if (hit?.key === key && plausible(route, hit.coords)) return { coords: hit.coords, source: "osm" };
  const cacheFile = join(CACHE, `${route.slug}.json`);
  const cached = readJson(cacheFile);
  if (cached.key === key && plausible(route, cached.coords)) return { coords: cached.coords, source: "osm" };
  if (online) {
    try {
      const coords = await fetchCourse(route);
      if (!plausible(route, coords)) throw new Error("course does not fit the stops");
      mkdirSync(CACHE, { recursive: true });
      writeFileSync(cacheFile, JSON.stringify({ key, coords }));
      await new Promise((r) => setTimeout(r, 1500)); // be gentle with the public BRouter server
      return { coords, source: "osm" };
    } catch (e) {
      console.warn(`routes: ${route.slug}: could not fetch the course (${e instanceof Error ? e.message : e}), using straight lines between stops`);
    }
  }
  return { coords: route.stops.map(([, lat, lon]) => [lat, lon]), source: "stops" };
}

// ---------- coverage ----------

function tileReader(dir) {
  const tiles = new Map();
  return (p) => {
    const { tx, ty, i } = locate(p.e, p.n);
    const name = tileName(tx, ty);
    if (!tiles.has(name)) {
      const file = join(dir, name);
      tiles.set(name, existsSync(file) ? new Uint16Array(new Uint8Array(gunzipSync(readFileSync(file))).buffer) : null);
    }
    const t = tiles.get(name);
    return t && t.length >= TILE_CELLS * TILE_CELLS ? t[i] : 0; // no tile: no covered cell in 10 km
  };
}

/** Runs of samples where `bad(i)` holds, merged across short good stretches. */
export function gapsOf(n, bad, step = STEP) {
  const runs = [];
  let start = -1;
  for (let i = 0; i <= n; i++) {
    const b = i < n && bad(i);
    if (b && start < 0) start = i;
    if (!b && start >= 0) { runs.push([start, i]); start = -1; }
  }
  const merged = [];
  for (const r of runs) {
    const last = merged[merged.length - 1];
    if (last && (r[0] - last[1]) * step < BRIDGE) last[1] = r[1];
    else merged.push([...r]);
  }
  return merged.filter(([a, b]) => (b - a) * step >= MIN_GAP);
}

const km = (m) => Math.round(m / 100) / 10;

/**
 * Coverage statistics along sampled points.
 * @param {{e:number,n:number}[]} samples
 * @param {(p:{e:number,n:number}) => number} cellAt cell value (operator bits) at a point
 * @param {{name:string, e:number, n:number}[]} stops
 */
export function analyse(samples, cellAt, stops) {
  const cells = samples.map(cellAt);
  const n = cells.length;
  // Each stop sits at the nearest sample after the previous stop.
  let from = 0;
  const stopAt = stops.map((s) => {
    let best = from, bd = Infinity;
    for (let i = from; i < n; i++) { const d = dist(samples[i], s); if (d < bd) { bd = d; best = i; } }
    from = best;
    return { name: s.name, km: km(best * STEP), i: best };
  });
  const near = (i) => {
    let a = stopAt[0], b = stopAt[stopAt.length - 1];
    for (const s of stopAt) { if (s.i <= i) a = s; }
    for (const s of [...stopAt].reverse()) { if (s.i >= i) b = s; }
    return [a.name, b.name];
  };
  const ops = Object.fromEntries(OPERATORS.map((id, op) => {
    const tech = cells.map((c) => techAt(c, op));
    const share = (min) => Math.round((100 * tech.filter((t) => t >= min).length) / n);
    const gaps = gapsOf(n, (i) => tech[i] < TECH.g4).map(([a, b]) => {
      // Named by the stops around it: last one before the gap, first one after.
      const dead = tech.slice(a, b).filter((t) => t === TECH.none).length;
      return { from: km(a * STEP), to: km(b * STEP), km: km((b - a) * STEP), after: near(a)[0], before: near(b - 1)[1],
        through: stopAt.filter((s) => s.i > a && s.i < b - 1).map((s) => s.name), dead: Math.round((100 * dead) / (b - a)) };
    });
    const strip = Array.from({ length: BUCKETS }, (_, k) => {
      const part = tech.slice(Math.floor((k * n) / BUCKETS), Math.max(Math.floor(((k + 1) * n) / BUCKETS), Math.floor((k * n) / BUCKETS) + 1)).sort((x, y) => x - y);
      return part[Math.floor(part.length * 0.2)] ?? 0; // level reached on 80 % of the bucket
    }).join("");
    return [id, {
      score: Math.round(tech.reduce((s, t) => s + techScore(t), 0) / n),
      g5: share(TECH.g5), g4: share(TECH.g4), any: share(TECH.g2),
      gapKm: km(gaps.reduce((s, g) => s + g.km * 1000, 0)),
      gapCount: gaps.filter((g) => g.km >= 1).length,
      longest: gaps.reduce((m, g) => Math.max(m, g.km), 0),
      gaps: [...gaps].sort((x, y) => y.km - x.km).slice(0, 5),
      strip,
    }];
  }));
  return { km: km((n - 1) * STEP), stops: stopAt.map(({ name, km }) => ({ name, km })), ops };
}

// ---------- main ----------

async function main() {
  const args = process.argv.slice(2);
  const auto = args.includes("--auto");
  const online = !args.includes("--no-fetch");
  const stored = readJson(STORED);

  if (args.includes("--fetch-only")) {
    const out = {};
    for (const route of ROUTES) {
      const c = await course(route, { online: true, stored });
      if (c.source === "osm") out[route.slug] = { key: stopsKey(route), coords: c.coords };
      console.log(`routes: ${route.slug}: ${c.source === "osm" ? `${c.coords.length} points` : "FAILED"}`);
    }
    writeFileSync(STORED, JSON.stringify(out));
    console.log(`routes: wrote ${STORED}, commit it so deploys need no online lookup`);
    return;
  }

  if (!existsSync(TILE_DIR)) {
    console.log("routes: skipped (no coverage tiles; run the coverage build first)");
    if (!auto) process.exit(1);
    return;
  }
  try {
    const cellAt = tileReader(TILE_DIR);
    const routes = {};
    for (const route of ROUTES) {
      const c = await course(route, { online, stored });
      const stops = route.stops.map(([name, lat, lon]) => ({ name, ...toGrid(lat, lon) }));
      routes[route.slug] = { ...analyse(sampleLine(c.coords), cellAt, stops), course: c.source };
      console.log(`routes: ${route.slug}: ${routes[route.slug].km} km (${c.source})`);
    }
    mkdirSync(join(ROOT, "src/data/generated"), { recursive: true });
    writeFileSync(join(ROOT, "src/data/generated/routes-de.json"), JSON.stringify({ stand: SOURCES.stand, operators: OPERATORS, step: STEP, routes }));
  } catch (e) {
    // Route pages fall back to sample values; never block a deploy over them.
    console.error(`routes: ${e instanceof Error ? e.stack : e}`);
    if (!auto) process.exit(1);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
