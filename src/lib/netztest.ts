// Shared by the speed test page (browser) and the Pages Function that stores results.
// Kept free of DOM and Workers APIs so both sides can import it.

import { TILE, toLaea } from "./grid.mjs";

export const COUNTRIES = ["DE", "AT", "CH"] as const;
export type Country = (typeof COUNTRIES)[number];

/** Carrier ids per country, same ids as in markets.ts. "other" covers MVNO cores, fixed lines, roaming. */
export const CARRIERS: Record<Country, string[]> = {
  DE: ["telekom", "vodafone", "o2", "1und1"],
  AT: ["a1", "magenta", "drei"],
  CH: ["swisscom", "sunrise", "salt"],
};

export const CONNECTIONS = ["cellular", "wifi", "other"] as const;
export type Connection = (typeof CONNECTIONS)[number];

/**
 * Autonomous systems of the network operators, to guess the carrier from the
 * connection. Only a suggestion: the visitor confirms it, and the same AS also
 * carries the operator's fixed-line customers.
 */
export const ASN_CARRIER: Record<number, { country: Country; carrier: string }> = {
  3320: { country: "DE", carrier: "telekom" },
  3209: { country: "DE", carrier: "vodafone" },
  6805: { country: "DE", carrier: "o2" },
  8881: { country: "DE", carrier: "1und1" },
  8447: { country: "AT", carrier: "a1" },
  8412: { country: "AT", carrier: "magenta" },
  25255: { country: "AT", carrier: "drei" },
  3303: { country: "CH", carrier: "swisscom" },
  6730: { country: "CH", carrier: "sunrise" },
  15796: { country: "CH", carrier: "salt" },
};

/** Grid cell we store: 1 km, never finer. */
export const CELL_KM = 1;
const KM_PER_TILE = TILE / 1000;

/**
 * Coarse location for a point: the 1 km cell (EEA reference grid naming,
 * EPSG:3035) and the 10 km coverage tile it lies in. The browser computes this,
 * so exact coordinates never leave the device.
 */
export function coarseCell(lat: number, lon: number): { cell: string; tile: string } {
  const { e, n } = toLaea(lat, lon);
  const ek = Math.floor(e / 1000);
  const nk = Math.floor(n / 1000);
  return { cell: `1kmN${nk}E${ek}`, tile: tileOfCell(nk, ek) };
}

const tileOfCell = (nk: number, ek: number) => `${Math.floor(ek / KM_PER_TILE)}-${Math.floor(nk / KM_PER_TILE)}`;

/** Checks a cell/tile pair sent by a browser: right format, inside the DACH area, consistent. */
export function validCell(cell: unknown, tile: unknown): boolean {
  if (typeof cell !== "string" || typeof tile !== "string") return false;
  const m = /^1kmN(\d{4})E(\d{4})$/.exec(cell);
  if (!m) return false;
  const nk = Number(m[1]), ek = Number(m[2]);
  // Rough EPSG:3035 bounds around Germany, Austria and Switzerland (km).
  if (nk < 2500 || nk > 3650 || ek < 3900 || ek > 5000) return false;
  return tile === tileOfCell(nk, ek);
}

export const TILE_RE = /^\d{3}-\d{3}$/;

/** What the browser sends when the visitor agrees to share a result. */
export interface Submission {
  consent: true;
  country: Country;
  carrier: string;
  connection: Connection;
  cell?: string;
  tile?: string;
  locSource: "gps" | "address" | "none";
  down: number | null;
  up: number | null;
  latency: number | null;
  jitter: number | null;
}

const num = (v: unknown, max: number) =>
  v === null || v === undefined ? null : typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= max ? Math.round(v * 100) / 100 : undefined;

/** Validates and normalises a submission. Returns an error code string when invalid. */
export function parseSubmission(body: any): Submission | string {
  if (!body || typeof body !== "object") return "body";
  if (body.consent !== true) return "consent";
  if (!COUNTRIES.includes(body.country)) return "country";
  if (!(CARRIERS[body.country as Country].includes(body.carrier) || body.carrier === "other")) return "carrier";
  if (!CONNECTIONS.includes(body.connection)) return "connection";
  if (!["gps", "address", "none"].includes(body.locSource)) return "locSource";
  const hasLoc = body.locSource !== "none";
  if (hasLoc && !validCell(body.cell, body.tile)) return "cell";
  const down = num(body.down, 10000), up = num(body.up, 10000), latency = num(body.latency, 10000), jitter = num(body.jitter, 10000);
  if ([down, up, latency, jitter].includes(undefined)) return "values";
  if (down === null && latency === null) return "values";
  return {
    consent: true,
    country: body.country,
    carrier: body.carrier,
    connection: body.connection,
    cell: hasLoc ? body.cell : undefined,
    tile: hasLoc ? body.tile : undefined,
    locSource: body.locSource,
    down: down!, up: up!, latency: latency!, jitter: jitter!,
  };
}

/** One carrier's results in an area, as returned by GET /api/netztest. */
export interface AreaStats {
  carrier: string;
  n: number;
  down: number | null;
  up: number | null;
  latency: number | null;
}
