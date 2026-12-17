// Checks the Austrian conversion with rows in the RTR interface format.
import assert from "node:assert/strict";
import { TECH, techAt, toLaea } from "../../src/lib/grid.mjs";
import { TileSet, cityStats } from "./build-de.mjs";
import { addFile, cellOfId, csvLinks, techOfRow } from "./build-at.mjs";

assert.equal(techOfRow("F7/16", "55000000"), TECH.g5);
assert.equal(techOfRow("F1/16", "30000000"), TECH.g4);
assert.equal(techOfRow("F1/16", "1000000"), TECH.g2);
assert.equal(techOfRow("F7/16", "0"), TECH.none);
assert.deepEqual(cellOfId("100mN28140E47410"), { e: 4741000, n: 2814000 });

// Vienna, Stephansplatz, as a grid id.
const { e, n } = toLaea(48.2085, 16.3731);
const id = `100mN${Math.floor(n / 100)}E${Math.floor(e / 100)}`;
const lines = async function* (rows) { yield* rows; };
const set = new TileSet();
const a = await addFile(lines([
  "\uFEFFoperator;reference;license;rfc_date;raster;dl_normal;ul_normal;dl_max;ul_max",
  `H3A;F7/16;CCBY4.0;2026-09-30;${id};55000000;22000000;250000000;49000000`,
  `H3A;F1/16;CCBY4.0;2026-09-30;${id};30000000;10000000;90000000;20000000`,
  `TMA;F1/16;CCBY4.0;2026-06-30;${id};1500000;500000;3000000;1000000`,
  `A1TA;F1/16;CCBY4.0;2026-06-30;${id};0;0;0;0`,
  `LIWEST;F7/16;CCBY4.0;2026-06-30;${id};90000000;1;1;1`,
]), set);
const v = set.at(e, n);
assert.equal(techAt(v, 2), TECH.g5, "Drei keeps the best technology");
assert.equal(techAt(v, 1), TECH.g2, "Magenta below 2 Mbit/s counts as weak");
assert.equal(techAt(v, 0), TECH.none, "A1 0 bit/s is no coverage");
assert.equal(a.newest, "2026-09-30");
assert.deepEqual(Object.keys(a.seen).sort(), ["drei F1/16", "drei F7/16", "magenta F1/16"]);
const s = cityStats(set, 48.2085, 16.3731, 0, ["a1", "magenta", "drei"]);
assert.ok(s.drei.g5 > 0 && s.a1.any === 0);

await assert.rejects(addFile(lines(["a,b,c", "1,2,3"]), new TileSet()), /RTR coverage interface/);

assert.deepEqual(
  csvLinks('<a href="/content/dam/x/SPEED_26Q3.csv">x</a> <a href="https://drei.at/a.csv?v=2">y</a> <a href="b.pdf">', "https://www.magenta.at/unternehmen/"),
  ["https://www.magenta.at/content/dam/x/SPEED_26Q3.csv", "https://drei.at/a.csv?v=2"],
);
console.log("coverage AT selftest ok");
