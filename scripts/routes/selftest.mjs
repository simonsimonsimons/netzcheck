#!/usr/bin/env node
// Checks the route sampling and dead-zone detection with synthetic coverage.
import assert from "node:assert/strict";
import { toUtm32 } from "../../src/lib/grid.mjs";
import { analyse, gapsOf, lineLength, plausible, sampleLine } from "./build-routes.mjs";

// Sampling: ~100 m apart along a 10 km line, first point at the start.
const line = [[52.0, 10.0], [52.09, 10.0]];
const len = lineLength(line);
const pts = sampleLine(line);
assert.ok(Math.abs(len - 10000) < 100, `length ${len}`);
assert.equal(pts.length, Math.floor(len / 100) + 1);
const p0 = toUtm32(52.0, 10.0);
assert.ok(Math.hypot(pts[0].e - p0.e, pts[0].n - p0.n) < 1);
assert.ok(Math.abs(Math.hypot(pts[5].e - pts[4].e, pts[5].n - pts[4].n) - 100) < 0.5);

// Gaps: short holes bridged, short gaps dropped.
const bad = (set) => (i) => set.has(i);
const range = (a, b) => Array.from({ length: b - a }, (_, k) => a + k);
assert.deepEqual(gapsOf(100, bad(new Set([...range(10, 20), ...range(22, 30)]))), [[10, 30]]); // 200 m hole bridged
assert.deepEqual(gapsOf(100, bad(new Set([...range(10, 20), ...range(25, 30)]))), [[10, 20], [25, 30]]);
assert.deepEqual(gapsOf(100, bad(new Set(range(40, 43)))), []); // 300 m: noise

// Analysis: operator 0 has 5G everywhere, operator 1 loses 4G in the middle third.
const third = len / 3;
const cellAt = (p) => {
  const d = p.n - p0.n;
  const op1 = d > third && d < 2 * third ? 1 : 2; // 2G in the middle, else 4G
  return 3 | (op1 << 3);
};
const stops = [["A", 52.0, 10.0], ["B", 52.045, 10.0], ["C", 52.09, 10.0]].map(([name, lat, lon]) => ({ name, ...toUtm32(lat, lon) }));
const r = analyse(pts, cellAt, stops);
assert.equal(r.stops[1].name, "B");
assert.ok(Math.abs(r.stops[1].km - 5) < 0.2);
assert.equal(r.ops.telekom.g5, 100);
assert.equal(r.ops.telekom.gaps.length, 0);
assert.equal(r.ops.vodafone.gaps.length, 1);
const g = r.ops.vodafone.gaps[0];
assert.ok(Math.abs(g.km - 3.3) < 0.2, `gap ${g.km}`);
assert.deepEqual(g.through, ["B"]);
assert.equal(g.dead, 0);
assert.ok(Math.abs(r.ops.vodafone.g4 - 67) <= 1);
assert.equal(r.ops.vodafone.strip.length, 120);

// Plausibility: a course that misses a stop is rejected.
const route = { stops: [["A", 52.0, 10.0], ["B", 52.09, 10.0]] };
assert.ok(plausible(route, line));
assert.ok(!plausible({ stops: [["A", 52.0, 10.0], ["X", 52.045, 10.3], ["B", 52.09, 10.0]] }, line));

console.log("routes selftest: ok");
