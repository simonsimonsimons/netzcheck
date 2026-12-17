// Shared by the data build (scripts/coverage) and the browser lookup.
// Plain JS so Node can run the build script without a TypeScript step.
//
// The Bundesnetzagentur publishes coverage on the BKG 100 m grid, which sits in
// ETRS89-LAEA (EPSG:3035). We project WGS84 lat/lon into that system and cut the
// grid into square tiles that the browser can fetch one at a time.

const A = 6378137; // GRS80
const F = 1 / 298.257222101;
const E2 = 2 * F - F * F;
const E = Math.sqrt(E2);
const LAT0 = (52 * Math.PI) / 180;
const LON0 = (10 * Math.PI) / 180;
const FE = 4321000;
const FN = 3210000;

const q = (phi) => {
  const s = Math.sin(phi);
  return (1 - E2) * (s / (1 - E2 * s * s) - (1 / (2 * E)) * Math.log((1 - E * s) / (1 + E * s)));
};
const QP = q(Math.PI / 2);
const RQ = A * Math.sqrt(QP / 2);
const BETA0 = Math.asin(q(LAT0) / QP);
const D = (A * Math.cos(LAT0)) / Math.sqrt(1 - E2 * Math.sin(LAT0) ** 2) / (RQ * Math.cos(BETA0));

/**
 * WGS84 (lat, lon in degrees) to EPSG:3035 easting/northing in metres.
 * @param {number} lat
 * @param {number} lon
 * @returns {{ e: number, n: number }}
 */
export function toLaea(lat, lon) {
  const phi = (lat * Math.PI) / 180;
  const dl = (lon * Math.PI) / 180 - LON0;
  const beta = Math.asin(q(phi) / QP);
  const b = RQ * Math.sqrt(2 / (1 + Math.sin(BETA0) * Math.sin(beta) + Math.cos(BETA0) * Math.cos(beta) * Math.cos(dl)));
  return {
    e: FE + b * D * Math.cos(beta) * Math.sin(dl),
    n: FN + (b / D) * (Math.cos(BETA0) * Math.sin(beta) - Math.sin(BETA0) * Math.cos(beta) * Math.cos(dl)),
  };
}

/** Grid cell edge in metres. */
export const CELL = 100;
/** Cells per tile edge: a tile covers 10 km x 10 km = 10,000 cells. */
export const TILE_CELLS = 100;
export const TILE = CELL * TILE_CELLS;

/**
 * Tile and cell index for a point given in EPSG:3035 metres.
 * Cell index runs west to east, then south to north inside the tile.
 * @param {number} e
 * @param {number} n
 */
export function locate(e, n) {
  const tx = Math.floor(e / TILE);
  const ty = Math.floor(n / TILE);
  const cx = Math.floor((e - tx * TILE) / CELL);
  const cy = Math.floor((n - ty * TILE) / CELL);
  return { tx, ty, cx, cy, i: cy * TILE_CELLS + cx };
}

/** File name of a tile, relative to the dataset folder. */
export const tileName = (tx, ty) => `${tx}-${ty}.bin`;

// Each cell is a uint16: 3 bits per operator, operator k at bits 3k..3k+2.
/** Technology codes, best last. */
export const TECH = { none: 0, g2: 1, g4: 2, g5: 3, g5sa: 4 };
export const BITS = 3;
/**
 * @param {number} cell
 * @param {number} op operator index
 */
export const techAt = (cell, op) => (cell >> (op * BITS)) & 0b111;

/**
 * Outdoor coverage score 0..100 for one technology code.
 * 5G counts as very good, 4G as good, 2G only (calls, no usable data) as weak.
 * @param {number} tech
 */
export const techScore = (tech) => [0, 30, 70, 90, 95][tech] ?? 0;
