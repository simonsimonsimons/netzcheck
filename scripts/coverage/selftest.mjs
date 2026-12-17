// Checks the converter and the browser decoding on small synthetic files in the
// layouts the Bundesnetzagentur CSV could have. Run: npm run coverage:test
import assert from "node:assert/strict";
import { gunzipSync, gzipSync } from "node:zlib";
import { TECH, TILE, locate, techAt, toLaea } from "../../src/lib/grid.mjs";
import { cityStats, convert, detectSchema, TileSet } from "./build-de.mjs";
import { buildAtlas, eachCell, parseDistricts } from "./atlas-de.mjs";

// EPSG reference point (IOGP guidance note 7-2): 50°N 5°E.
const ref = toLaea(50, 5);
assert.ok(Math.abs(ref.e - 3962799.45) < 0.01 && Math.abs(ref.n - 2999718.85) < 0.01, "LAEA projection");

const berlin = toLaea(52.52, 13.405);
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

assert.throws(() => detectSchema(["a", "b"], [["1", "2"]]), /No grid cell column/);
const { set } = await convert(lines(cases["long, x/y centre coordinates"].join("\n")));
const stats = cityStats(set, 52.52, 13.405, 100);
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
  const deg = parseDistricts({ features: [feature("11000", "Berlin", "Kreisfreie Stadt", [[13.3, 52.5], [13.5, 52.5], [13.5, 52.6], [13.3, 52.5]])] });
  assert.ok(Math.abs(deg[0].rings[0][0][0] - toLaea(52.5, 13.3).e) < 0.01, "degrees projected");

  // Coverage: Telekom 4G on the left half of the city, Vodafone 5G on the top row, O2 nothing.
  const set = new TileSet();
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
    const e = x0 + i * 100 + 50, nn = y0 + j * 100 + 50;
    if (i < 5) set.add(e, nn, 0, TECH.g4);
    if (j === 9) set.add(e, nn, 1, TECH.g5);
  }
  const { json, csv } = buildAtlas(set, ds, { operators: ["telekom", "vodafone", "o2", "1und1"], main: ["telekom", "vodafone", "o2"], stand: "2026-06", year: 2026 });
  const city = json.districts.find((d) => d.slug === "muenchen");
  const land = json.districts.find((d) => d.slug === "landkreis-muenchen");
  assert.equal(city.km2, 1);
  assert.equal(city.ops.telekom.g4, 50);
  assert.equal(city.ops.vodafone.g5, 10);
  assert.equal(city.ops.o2.no4g, 100);
  assert.equal(city.white, 45, "no 4G from anyone: right half minus top row");
  assert.equal(city.index, Math.round(10 * (50 + 90 + 100) / 3) / 10);
  assert.equal(city.pairs.find((p) => p.ops.join() === "telekom,vodafone").no4g, 45);
  assert.equal(land.index, 100);
  assert.deepEqual(json.districts.map((d) => d.rank), [1, 2]);
  assert.equal(json.districts[0].slug, "landkreis-muenchen", "most dead spots ranks first");
  assert.match(csv.split("\n")[1], /^1;09184;Landkreis München;Bayern;1;100;100;/);
  console.log("ok  funkloch-atlas", JSON.stringify({ index: city.index, white: city.white }));
}

console.log("all coverage checks passed");
