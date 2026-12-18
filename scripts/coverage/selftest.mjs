// Checks the converter and the browser decoding on small synthetic files in the
// layouts the Bundesnetzagentur CSV could have. Run: npm run coverage:test
import assert from "node:assert/strict";
import { gunzipSync, gzipSync } from "node:zlib";
import { TECH, TILE, locate, techAt, toLaea, toUtm32 } from "../../src/lib/grid.mjs";
import { cityCounts, cityStats, convert, detectSchema, estimateOperators, TileSet } from "./build-de.mjs";
import { buildAtlas, cellReader, eachCell, parseDistricts } from "./atlas-de.mjs";
import { buildPlaces } from "./orte-de.mjs";

// EPSG reference point (IOGP guidance note 7-2): 50°N 5°E.
const ref = toLaea(50, 5);
assert.ok(Math.abs(ref.e - 3962799.45) < 0.01 && Math.abs(ref.n - 2999718.85) < 0.01, "LAEA projection");

// EPSG:25832 reference values (pyproj): Berlin and Munich.
const ub = toUtm32(52.52, 13.405), um = toUtm32(48.1374, 11.5755);
assert.ok(Math.abs(ub.e - 798812.80) < 0.05 && Math.abs(ub.n - 5827999.90) < 0.05, "UTM32 Berlin");
assert.ok(Math.abs(um.e - 691603.03) < 0.05 && Math.abs(um.n - 5334780.03) < 0.05, "UTM32 Munich");

// The German grid is EPSG:25832 (sources.json DE.crs); cell ids and city stats use it.
const berlin = toUtm32(52.52, 13.405);
const c = { e: Math.floor(berlin.e / 100) * 100, n: Math.floor(berlin.n / 100) * 100 };
const id100 = (e, n) => `100mN${n / 100}E${e / 100}`;
const idCrs = (e, n) => `CRS3035RES100mN${n}E${e}`;

async function* lines(text) { for (const l of text.split("\n")) yield l; }

const cases = {
  "wide, grid id in 100 m units": [
    "GITTER_ID_100m;Telekom_2G;Telekom_4G;Telekom_5G;Vodafone_4G;Vodafone_5G;Telefonica_4G;Telefonica_5G",
    `${id100(c.e, c.n)};1;1;1;1;0;1;0`,
    `${id100(c.e + 100, c.n)};1;1;0;0;0;0;0`,
  ],
  "wide, CRS id, quoted, comma": [
    `"id","tdg_5g_sa","tdg_5g","vf_lte","tef_4g"`,
    `"${idCrs(c.e, c.n)}","0","1","1","1"`,
    `"${idCrs(c.e + 100, c.n)}","0","0","0","0"`,
  ],
  "long, x/y centre coordinates": [
    "x_mp_100m;y_mp_100m;Netzbetreiber;Technologie",
    `${c.e + 50};${c.n + 50};Telekom Deutschland GmbH;5G`,
    `${c.e + 50};${c.n + 50};Telekom Deutschland GmbH;2G`,
    `${c.e + 50};${c.n + 50};Vodafone GmbH;4G`,
    `${c.e + 50};${c.n + 50};Telefónica Germany GmbH & Co. OHG;LTE`,
    `${c.e + 150};${c.n + 50};Telekom Deutschland GmbH;4G`,
  ],
  "operator columns holding the technology": [
    "id;telekom;vodafone;o2;1und1",
    `${id100(c.e, c.n)};5G;4G;4G;`,
    `${id100(c.e + 100, c.n)};4G;;;`,
  ],
};

for (const [name, rows] of Object.entries(cases)) {
  const { set, schema } = await convert(lines(rows.join("\n")));
  const v = set.at(c.e + 10, c.n + 10);
  assert.equal(techAt(v, 0), TECH.g5, `${name}: Telekom 5G (${JSON.stringify(schema)})`);
  assert.equal(techAt(v, 1), TECH.g4, `${name}: Vodafone 4G`);
  assert.equal(techAt(v, 2), TECH.g4, `${name}: O2 4G`);
  assert.equal(techAt(v, 3), TECH.none, `${name}: 1&1 none`);
  const next = set.at(c.e + 110, c.n + 10);
  assert.ok(techAt(next, 0) <= TECH.g4 && techAt(next, 1) === TECH.none, `${name}: neighbour cell`);
  // Round trip through the tile file format the browser reads.
  const { tx, ty, i } = locate(c.e + 10, c.n + 10);
  const tile = set.tiles.get(`${tx},${ty}`);
  const buf = Buffer.alloc(tile.length * 2);
  tile.forEach((x, k) => buf.writeUInt16LE(x, k * 2));
  const back = new DataView(gunzipSync(gzipSync(buf)).buffer);
  assert.equal(back.getUint16(i * 2, true), v, `${name}: tile round trip`);
  console.log(`ok  ${name} (${schema.kind})`);
}

// Published format: number of networks per technology, no operator names.
{
  const rows = ["id,gsm_out,lte,nr_sa,nr_gesamt", `${id100(c.e, c.n)},3,4,2,3`, `${id100(c.e + 100, c.n)},0,0,0,0`, `${id100(c.e + 200, c.n)},2.0,1.0,0.0,1.0`];
  const { set, schema } = await convert(lines(rows.join("\n")));
  assert.equal(schema.kind, "counts");
  const v = set.at(c.e + 10, c.n + 10);
  assert.deepEqual([0, 1, 2, 3].map((k) => techAt(v, k)), [3, 4, 3, 2], "counts: g2, g4, g5 (nr_gesamt), g5sa (nr_sa)");
  assert.equal(set.at(c.e + 110, c.n + 10), 0, "counts: dead cell reads 0, not missing");
  assert.deepEqual([0, 1, 2, 3].map((k) => techAt(set.at(c.e + 210, c.n + 10), k)), [2, 1, 1, 0], "counts: decimals");
  const st = cityCounts(set, 52.52, 13.405, 4, 150, "EPSG:25832");
  assert.ok(st.g4.all > 0 && st.g4.some >= st.g4.all && st.none > 0, `counts: city stats ${JSON.stringify(st)}`);
  console.log(`ok  network counts (${JSON.stringify(st)})`);
  // Estimate: g2 3, g4 4, g5 3 (nr_gesamt), g5sa 2 -> Telekom & O2 5G SA, Vodafone 5G, 1&1 4G.
  const order = { g2: ["telekom", "o2", "vodafone"], g4: ["telekom", "vodafone", "o2", "1und1"], g5: ["telekom", "o2", "vodafone", "1und1"], g5sa: ["telekom", "o2", "vodafone", "1und1"] };
  const est = estimateOperators(set, order);
  const ev = est.at(c.e + 10, c.n + 10);
  assert.deepEqual([0, 1, 2, 3].map((op) => techAt(ev, op)), [TECH.g5sa, TECH.g5, TECH.g5sa, TECH.g4], "estimate");
  // 2G 2, 4G 1, 5G 1 -> Telekom 5G, O2 2G, Vodafone none... Vodafone not in top-2 for 2G.
  const ew = est.at(c.e + 210, c.n + 10);
  assert.deepEqual([0, 1, 2, 3].map((op) => techAt(ew, op)), [TECH.g5, TECH.none, TECH.g2, TECH.none], "estimate sparse");
  assert.equal(est.at(c.e + 110, c.n + 10), 0, "estimate dead cell");
  console.log("ok  estimate per operator");
}

assert.throws(() => detectSchema(["a", "b"], [["1", "2"]]), /No grid cell column/);
const { set } = await convert(lines(cases["long, x/y centre coordinates"].join("\n")));
const stats = cityStats(set, 52.52, 13.405, 100, undefined, "EPSG:25832");
assert.ok(stats.telekom.any > 0 && stats["1und1"].any === 0, "city stats");
assert.equal(TILE, 10000);
console.log("ok  city stats", JSON.stringify(stats.telekom));

// ---------- Funkloch-Atlas ----------
{
  // A 1 km x 1 km square district with a 200 m x 200 m hole, on a grid boundary.
  const x0 = 4500000, y0 = 3000000;
  const sq = (x, y, w) => [[x, y], [x + w, y], [x + w, y + w], [x, y + w], [x, y]];
  let n = 0;
  eachCell([sq(x0, y0, 1000), sq(x0 + 400, y0 + 400, 200)], () => n++);
  assert.equal(n, 100 - 4, "scanline fill with hole");

  // Same district as WFS GeoJSON, once northing-first (EPSG:3035 axis order), once in WGS84.
  const feature = (ags, gen, bez, coords) => ({ type: "Feature", properties: { AGS: ags, GEN: gen, BEZ: bez, GF: 4 }, geometry: { type: "MultiPolygon", coordinates: [[coords]] } });
  const neFirst = sq(x0, y0, 1000).map(([e, nn]) => [nn, e]);
  const ds = parseDistricts({ features: [
    feature("09162", "München", "Kreisfreie Stadt", neFirst),
    feature("09184", "München", "Landkreis", sq(x0 + 1000, y0, 1000)),
    { type: "Feature", properties: { AGS: "09184", GF: 2 }, geometry: { type: "Polygon", coordinates: [sq(0, 0, 1)] } },
  ] });
  assert.deepEqual(ds.map((d) => [d.slug, d.name, d.land]), [["muenchen", "München", "Bayern"], ["landkreis-muenchen", "Landkreis München", "Bayern"]], "district names");
  assert.deepEqual(ds[0].rings[0][1], [x0 + 1000, y0], "axis order detected");
  // UTM32 metres (Bundesnetzagentur grid), northing first.
  const utm = parseDistricts({ features: [feature("11000", "Berlin", "Kreisfreie Stadt", [[5820000, 390000], [5820000, 391000], [5821000, 391000], [5820000, 390000]])] }, "EPSG:25832");
  assert.deepEqual(utm[0].rings[0][1], [391000, 5820000], "UTM axis order detected");
  const deg = parseDistricts({ features: [feature("11000", "Berlin", "Kreisfreie Stadt", [[13.3, 52.5], [13.5, 52.5], [13.5, 52.6], [13.3, 52.5]])] });
  assert.ok(Math.abs(deg[0].rings[0][0][0] - toLaea(52.5, 13.3).e) < 0.01, "degrees projected");

  // Official counts: 4G slot (bits 3..5) and 5G slot (bits 6..8). Left half: 2 networks with 4G,
  // top row of the right half 1 network with 5G, right half below the top row: only 2G from one network.
  const counts = new TileSet();
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
    const e = x0 + i * 100 + 50, nn = y0 + j * 100 + 50;
    counts.touch(e, nn);
    if (i < 5) counts.add(e, nn, 1, 2);
    if (i >= 5 && j === 9) counts.add(e, nn, 2, 1);
    if (i >= 5 && j < 9) counts.add(e, nn, 0, 1);
  }
  const { json, csv } = buildAtlas(counts, ds, { read: cellReader("counts"), stand: "2026-06", year: 2026 });
  const city = json.districts.find((d) => d.slug === "muenchen");
  const land = json.districts.find((d) => d.slug === "landkreis-muenchen");
  assert.equal(city.km2, 1);
  assert.equal(city.white, 45, "no 4G anywhere: right half minus top row");
  assert.equal(city.dead, 0, "every cell has some signal");
  assert.equal(city.multi, 50);
  assert.equal(city.single, 5, "top row right half: one 5G network");
  assert.equal(city.g5, 5);
  // Per cell (3 - networks with 4G) / 3, averaged: 50 cells at 1/3, 5 at 2/3, 45 at 1.
  assert.equal(city.index, Math.round(1000 * (50 / 3 + 5 * 2 / 3 + 45) / 100) / 10);
  assert.equal(land.index, 100);
  assert.equal(land.dead, 100);
  assert.deepEqual(json.districts.map((d) => d.rank), [1, 2]);
  assert.equal(json.districts[0].slug, "landkreis-muenchen", "most dead spots ranks first");
  assert.match(csv.split("\n")[1], /^1;09184;Landkreis München;Bayern;1;100;100;100;0;0;0;0$/);

  // Per-operator tiles give the same figures.
  const ops = new TileSet();
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
    const e = x0 + i * 100 + 50, nn = y0 + j * 100 + 50;
    if (i < 5) { ops.add(e, nn, 0, TECH.g4); ops.add(e, nn, 1, TECH.g4); }
    if (i >= 5 && j === 9) ops.add(e, nn, 2, TECH.g5);
    if (i >= 5 && j < 9) ops.add(e, nn, 0, TECH.g2);
  }
  const viaOps = buildAtlas(ops, ds, { read: cellReader("operators", 4), stand: "2026-06", year: 2026 }).json.districts.find((d) => d.slug === "muenchen");
  assert.deepEqual({ ...viaOps, rank: 0 }, { ...city, rank: 0 }, "operator tiles count the same");
  console.log("ok  funkloch-atlas", JSON.stringify({ index: city.index, white: city.white }));

  // Ortsseiten: two towns of the same name get unique slugs, villages without population are dropped,
  // water parts (GF 2) are ignored, and the figures match the atlas for the same area.
  const gem = (ags, gen, bez, ewz, coords, gf = 4) => ({ type: "Feature", properties: { AGS: ags, GEN: gen, BEZ: bez, EWZ: ewz, GF: gf }, geometry: { type: "Polygon", coordinates: [coords] } });
  const places = await buildPlaces([
    gem("09162000", "München", "Stadt", 1500000, neFirst),
    gem("09184001", "München", "Stadt", 6000, sq(x0 + 1000, y0, 1000)),
    gem("09184002", "Kleindorf", "Gemeinde", 300, sq(x0 + 1000, y0, 500)),
    gem("09184001", "München", "Stadt", 6000, sq(0, 0, 1), 2),
  ], { counts, perOperator: ops, read: cellReader("counts"), operators: ["telekom", "vodafone", "o2", "1und1"], districts: ds, crs: "EPSG:3035", stand: "2026-06", year: 2026 });
  assert.deepEqual(places.places.map((p) => p.slug).sort(), ["muenchen-landkreis-muenchen", "muenchen-muenchen"], "unique slugs, small village dropped");
  const pm = places.places.find((p) => p.ags === "09162000");
  assert.equal(pm.counts.index, city.index, "same figures as the atlas");
  assert.equal(pm.kreis.slug, "muenchen");
  assert.equal(pm.land, "Bayern");
  assert.equal(pm.nets.telekom.g4, 50, "operator estimate: left half with 4G");
  assert.equal(pm.nets.o2.g5, 5);
  assert.equal(places.minPopulation, 5000);
  // Without population every town counts.
  const noPop = await buildPlaces([gem("09184002", "Kleinstadt", "Stadt", undefined, sq(x0 + 1000, y0, 1000))], { counts, perOperator: ops, read: cellReader("counts"), operators: ["telekom"], districts: ds, crs: "EPSG:3035", stand: "2026-06", year: 2026 });
  assert.equal(noPop.places.length, 1);
  assert.equal(noPop.minPopulation, undefined);
  console.log("ok  ortsseiten", JSON.stringify(pm.nets.telekom));
}

console.log("all coverage checks passed");
