// Checks the converter and the browser decoding on small synthetic files in the
// layouts the Bundesnetzagentur CSV could have. Run: npm run coverage:test
import assert from "node:assert/strict";
import { gunzipSync, gzipSync } from "node:zlib";
import { TECH, TILE, locate, techAt, toLaea } from "../../src/lib/grid.mjs";
import { cityStats, convert, detectSchema } from "./build-de.mjs";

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
console.log("all coverage checks passed");
