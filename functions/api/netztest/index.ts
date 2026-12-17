// POST /api/netztest   stores one speed test the visitor chose to share
// GET  /api/netztest?tiles=432-321,433-321   aggregated results per carrier for 10 km tiles
//
// Storage is D1 (binding DB, schema in migrations/0001_netztest.sql). We keep no IP
// address. For abuse protection a hash of IP + day + secret is kept for 24 hours,
// then wiped. Location is at most a 1 km grid cell computed in the browser.
import { ASN_CARRIER, TILE_RE, parseSubmission, type AreaStats } from "../../../src/lib/netztest";
import { json, type Handler } from "../../_types";

const PER_DAY = 20;

const hourUtc = () => new Date().toISOString().slice(0, 13) + ":00:00Z";

async function rateKey(ip: string, salt: string) {
  const day = new Date().toISOString().slice(0, 10);
  const data = new TextEncoder().encode(`${ip}|${day}|${salt}`);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return Array.from(hash.slice(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const onRequestPost: Handler = async ({ request, env }) => {
  if (!env.DB) return json({ error: "storage" }, 503);
  if (!(request.headers.get("content-type") ?? "").includes("application/json")) return json({ error: "type" }, 415);
  const raw = await request.text();
  if (raw.length > 2000) return json({ error: "size" }, 413);
  let body: unknown;
  try { body = JSON.parse(raw); } catch { return json({ error: "json" }, 400); }
  const s = parseSubmission(body);
  if (typeof s === "string") return json({ error: s }, 400);

  const ip = request.headers.get("cf-connecting-ip") ?? "unknown";
  const rl = await rateKey(ip, env.RL_SALT ?? "netzcheck");
  const db = env.DB;
  // Housekeeping first: forget rate-limit keys after a day, results after 24 months
  // (both promised in the privacy policy). Then count today's submissions.
  const ago = (ms: number) => new Date(Date.now() - ms).toISOString().slice(0, 13) + ":00:00Z";
  await db.batch([
    db.prepare("UPDATE measurements SET rl = NULL WHERE rl IS NOT NULL AND created_at < ?").bind(ago(24 * 3600e3)),
    db.prepare("DELETE FROM measurements WHERE created_at < ?").bind(ago(730 * 86400e3)),
  ]);
  const used = await db.prepare("SELECT COUNT(*) AS n FROM measurements WHERE rl = ?").bind(rl).first<{ n: number }>();
  if ((used?.n ?? 0) >= PER_DAY) return json({ error: "limit" }, 429);

  const asn = typeof request.cf?.asn === "number" ? request.cf.asn : null;
  await db.prepare(
    `INSERT INTO measurements (created_at, country, carrier, asn, connection, cell, tile, loc_source, down_mbps, up_mbps, latency_ms, jitter_ms, rl)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(hourUtc(), s.country, s.carrier, asn, s.connection, s.cell ?? null, s.tile ?? null, s.locSource,
    s.down, s.up, s.latency, s.jitter, rl).run();

  // Flag a mismatch between the carrier picked and the network used, for later cleaning.
  const net = asn !== null ? ASN_CARRIER[asn]?.carrier ?? null : null;
  return json({ ok: true, networkMatches: net === null ? null : net === s.carrier }, 201);
};

export const onRequestGet: Handler = async ({ request, env }) => {
  if (!env.DB) return json({ error: "storage" }, 503);
  const tiles = (new URL(request.url).searchParams.get("tiles") ?? "").split(",").filter((t) => TILE_RE.test(t)).slice(0, 9);
  if (!tiles.length) return json({ error: "tiles" }, 400);
  const marks = tiles.map(() => "?").join(",");
  // Mobile measurements of the last 12 months only; Wi-Fi says nothing about the carrier.
  const since = new Date(Date.now() - 365 * 86400e3).toISOString();
  const { results } = await env.DB.prepare(
    `SELECT carrier, COUNT(*) AS n, AVG(down_mbps) AS down, AVG(up_mbps) AS up, AVG(latency_ms) AS latency
       FROM measurements
      WHERE tile IN (${marks}) AND connection = 'cellular' AND created_at >= ?
      GROUP BY carrier ORDER BY n DESC`,
  ).bind(...tiles, since).all<AreaStats>();
  const round = (v: number | null) => (v === null ? null : Math.round(v * 10) / 10);
  return json(
    { tiles, carriers: results.map((r) => ({ ...r, down: round(r.down), up: round(r.up), latency: round(r.latency) })) },
    200,
    { "cache-control": "public, max-age=300" },
  );
};
