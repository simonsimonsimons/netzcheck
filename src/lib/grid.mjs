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

// ETRS89 / UTM zone 32N (EPSG:25832), used by the Bundesnetzagentur grid for all of Germany
// (cell ids like 100mN58121E7812 = northing 5,812,100 m, easting 781,200 m).
// Krüger series, accurate to well under a metre across Germany.
const UTM_K0 = 0.9996;
const UTM32_LON0 = (9 * Math.PI) / 180;
const N_ = F / (2 - F);
const A_ = (A / (1 + N_)) * (1 + N_ ** 2 / 4 + N_ ** 4 / 64);
const ALPHA = [N_ / 2 - (2 / 3) * N_ ** 2 + (5 / 16) * N_ ** 3, (13 / 48) * N_ ** 2 - (3 / 5) * N_ ** 3, (61 / 240) * N_ ** 3];
const C_ = (2 * Math.sqrt(N_)) / (1 + N_);

/**
 * WGS84 (lat, lon in degrees) to EPSG:25832 easting/northing in metres.
 * @param {number} lat
 * @param {number} lon
 * @returns {{ e: number, n: number }}
 */
export function toUtm32(lat, lon) {
  const phi = (lat * Math.PI) / 180;
  const dl = (lon * Math.PI) / 180 - UTM32_LON0;
  const s = Math.sin(phi);
  const t = Math.sinh(Math.atanh(s) - C_ * Math.atanh(C_ * s));
  const xi = Math.atan2(t, Math.cos(dl));
  const eta = Math.atanh(Math.sin(dl) / Math.sqrt(1 + t * t));
  let x = eta, y = xi;
  ALPHA.forEach((al, j) => {
    const k = 2 * (j + 1);
    x += al * Math.cos(k * xi) * Math.sinh(k * eta);
    y += al * Math.sin(k * xi) * Math.cosh(k * eta);
  });
  return { e: 500000 + UTM_K0 * A_ * x, n: UTM_K0 * A_ * y };
}

/** Grid systems of the datasets; a dataset's meta names its own (default EPSG:3035). */
export const PROJECTIONS = { "EPSG:3035": toLaea, "EPSG:25832": toUtm32 };

/**
 * Lat/lon to the grid system of a dataset.
 * @param {string | undefined} crs
 * @param {number} lat
 * @param {number} lon
 */
export function project(crs, lat, lon) {
  const f = PROJECTIONS[crs ?? "EPSG:3035"];
  if (!f) throw new Error(`Unknown grid system ${crs}`);
  return f(lat, lon);
}
