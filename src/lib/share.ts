// Shareable results without storing anything on a server.
//
// A share link has two parts:
//  - query (?t=…&s=…&f=…): title and the overall score per network. Not personal,
//    so the link preview (functions/[locale]/r) can show "Telekom 92, O2 41".
//  - fragment (#…): the places with their scores. Browsers never send the fragment
//    to the server, so addresses stay between the people who share the link.

export interface ShareCarrier { id: string; name: string; color: string }
export interface SharePlace { label: string; addr?: string; s: number[] }
export interface ShareSnapshot {
  title: string;
  carriers: ShareCarrier[];
  /** overall score per carrier, same order as carriers */
  totals: number[];
  places: SharePlace[];
  /** number of people in family mode */
  family?: number;
  /** extra line for the card, e.g. the family price */
  extra?: string;
}

const b64url = {
  enc(s: string) {
    const bytes = new TextEncoder().encode(s);
    let bin = "";
    bytes.forEach((b) => (bin += String.fromCharCode(b)));
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  },
  dec(s: string) {
    const bin = atob(s.replace(/-/g, "+").replace(/_/g, "/"));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  },
};
export { b64url };

const clampScore = (v: unknown) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));

/** "Musterstraße 12a, 10405 Berlin" -> "Musterstraße, 10405 Berlin": the house number stays private. */
export function shortAddress(addr: string): string {
  const parts = addr.split(",").map((x) => x.trim()).filter(Boolean);
  if (parts.length > 1) parts[0] = parts[0].replace(/\s+\d+\s*[a-zA-Z]?(\s*[-/]\s*\d+\s*[a-zA-Z]?)?$/, "");
  return parts.join(", ");
}

export function shareUrl(origin: string, locale: string, snap: ShareSnapshot, withAddr: boolean): string {
  const u = new URL(`/${locale}/r/`, origin);
  u.searchParams.set("t", snap.title.slice(0, 60));
  u.searchParams.set("s", snap.carriers.map((c, i) => `${c.id}.${clampScore(snap.totals[i])}`).join(","));
  if (snap.family) u.searchParams.set("f", String(snap.family));
  const places = snap.places.map((p) => [p.label.slice(0, 40), withAddr && p.addr ? shortAddress(p.addr).slice(0, 80) : "", p.s.map(clampScore)]);
  u.hash = b64url.enc(JSON.stringify({ v: 1, p: places, x: snap.extra?.slice(0, 120) }));
  return u.href;
}

/** Reads a share link back. Unknown networks are dropped, everything is clamped. */
export function readShareUrl(url: URL, carriers: ShareCarrier[]): ShareSnapshot | undefined {
  const s = url.searchParams.get("s");
  if (!s) return undefined;
  const pairs = s.split(",").map((x) => x.split(".")).filter(([id]) => carriers.some((c) => c.id === id)).slice(0, 6);
  if (!pairs.length) return undefined;
  const cs = pairs.map(([id]) => carriers.find((c) => c.id === id)!);
  let places: SharePlace[] = [];
  let extra: string | undefined;
  try {
    const raw = JSON.parse(b64url.dec(url.hash.slice(1)));
    if (Array.isArray(raw?.p)) {
      places = raw.p.slice(0, 8).map((p: unknown[]) => ({
        label: String(p[0] ?? "").slice(0, 40),
        addr: String(p[1] ?? "").slice(0, 80) || undefined,
        s: Array.isArray(p[2]) ? (p[2] as unknown[]).slice(0, cs.length).map(clampScore) : [],
      }));
    }
    if (typeof raw?.x === "string") extra = raw.x.slice(0, 120);
  } catch {}
  const f = Number(url.searchParams.get("f"));
  return {
    title: (url.searchParams.get("t") ?? "").slice(0, 60),
    carriers: cs,
    totals: pairs.map(([, v]) => clampScore(v)),
    places,
    family: f >= 2 && f <= 12 ? f : undefined,
    extra,
  };
}

/** "Telekom 92, O2 41, Vodafone 70", best first. */
export function summary(snap: ShareSnapshot): string {
  return snap.carriers
    .map((c, i) => ({ c, v: snap.totals[i] }))
    .sort((a, b) => b.v - a.v)
    .map((x) => `${x.c.name} ${x.v}`)
    .join(", ");
}

// ---- The card image -------------------------------------------------------

const LEVEL_COLORS = ["#e5484d", "#f59e0b", "#2f9e6b", "#1f7a52"];
const levelOf = (s: number) => (s >= 80 ? 3 : s >= 60 ? 2 : s >= 40 ? 1 : 0);

export interface CardText {
  best: string;
  of100: string;
  footer: string;
  levels: string[];
}

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number, lines: number): string[] {
  const words = text.split(/\s+/);
  const out: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > max && line) { out.push(line); line = w; } else line = next;
  }
  if (line) out.push(line);
  if (out.length > lines) {
    out.length = lines;
    out[lines - 1] = out[lines - 1].replace(/\s*\S*$/, "") + " …";
  }
  return out;
}

/** Draws a 1080 × 1080 card that reads well as a WhatsApp or Instagram image. */
export async function renderCard(snap: ShareSnapshot, T: CardText): Promise<Blob> {
  const W = 1080, H = 1080, P = 72;
  const c = document.createElement("canvas");
  c.width = W; c.height = H;
  const ctx = c.getContext("2d")!;
  const display = '"Archivo Variable", "Arial Narrow", system-ui, sans-serif';
  const body = '"Atkinson Hyperlegible Next Variable", system-ui, sans-serif';
  try { await Promise.all([document.fonts.load(`800 64px ${display}`), document.fonts.load(`400 30px ${body}`)]); } catch {}

  ctx.fillStyle = "#1f3bd6";
  ctx.fillRect(0, 0, W, H);

  // Logo: four signal bars, the last one yellow.
  [14, 26, 38, 48].forEach((h, i) => {
    ctx.fillStyle = i === 3 ? "#ffcc1f" : "#fff";
    ctx.fillRect(P + i * 14, P + 48 - h, 10, h);
  });
  ctx.fillStyle = "#fff";
  ctx.font = `800 40px ${display}`;
  ctx.textBaseline = "alphabetic";
  ctx.fillText("Netzcheck", P + 70, P + 46);

  // Title
  ctx.font = `800 68px ${display}`;
  let y = P + 150;
  for (const l of wrap(ctx, snap.title, W - 2 * P, 2)) { ctx.fillText(l, P, y); y += 76; }

  // Places
  if (snap.places.length) {
    ctx.font = `400 30px ${body}`;
    ctx.fillStyle = "#dfe4ff";
    const pl = snap.places.map((p) => (p.addr ? `${p.label}: ${p.addr}` : p.label)).join(" · ");
    for (const l of wrap(ctx, pl, W - 2 * P, 2)) { ctx.fillText(l, P, y); y += 40; }
  }
  y += 24;

  // Network rows on a white panel
  const rows = snap.carriers.map((cr, i) => ({ cr, v: snap.totals[i] })).sort((a, b) => b.v - a.v);
  const footerH = snap.extra ? 150 : 110;
  const panelH = H - y - footerH;
  const rowH = Math.min(150, panelH / rows.length);
  ctx.fillStyle = "#fff";
  ctx.beginPath();
  ctx.roundRect(P - 24, y, W - 2 * P + 48, rowH * rows.length + 24, 20);
  ctx.fill();
  y += 12;
  rows.forEach((r, i) => {
    const top = y + i * rowH;
    if (i === 0) {
      ctx.fillStyle = "#ffcc1f";
      ctx.beginPath();
      ctx.roundRect(P - 12, top + 4, W - 2 * P + 24, rowH - 8, 14);
      ctx.fill();
    }
    ctx.fillStyle = r.cr.color;
    ctx.beginPath();
    ctx.roundRect(P + 8, top + rowH / 2 - 30, 18, 18, 4);
    ctx.fill();
    ctx.fillStyle = "#0d1430";
    ctx.font = `800 46px ${display}`;
    ctx.fillText(r.cr.name, P + 40, top + rowH / 2 - 8);
    ctx.font = `400 26px ${body}`;
    ctx.fillStyle = "#3a4366";
    ctx.fillText(i === 0 ? T.best : T.levels[levelOf(r.v)], P + 40, top + rowH / 2 + 30);
    // score
    ctx.textAlign = "right";
    ctx.fillStyle = "#0d1430";
    ctx.font = `800 72px ${display}`;
    ctx.fillText(String(r.v), W - P - 8, top + rowH / 2 + 12);
    ctx.font = `400 22px ${body}`;
    ctx.fillStyle = "#3a4366";
    ctx.fillText(T.of100, W - P - 8, top + rowH / 2 + 42);
    ctx.textAlign = "left";
    // bar
    const bx = P + 360, bw = W - 2 * P - 360 - 150, bh = 16, by = top + rowH / 2 - 8;
    ctx.fillStyle = i === 0 ? "rgba(13,20,48,0.15)" : "#d6dbe8";
    ctx.beginPath(); ctx.roundRect(bx, by, bw, bh, 8); ctx.fill();
    ctx.fillStyle = LEVEL_COLORS[levelOf(r.v)];
    ctx.beginPath(); ctx.roundRect(bx, by, Math.max(bh, (bw * r.v) / 100), bh, 8); ctx.fill();
  });

  // Footer
  ctx.fillStyle = "#fff";
  let fy = H - P + 10;
  ctx.font = `700 32px ${body}`;
  ctx.fillText(T.footer, P, fy);
  if (snap.extra) {
    ctx.font = `400 30px ${body}`;
    ctx.fillStyle = "#dfe4ff";
    fy -= 50;
    ctx.fillText(wrap(ctx, snap.extra, W - 2 * P, 1)[0], P, fy);
  }

  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("toBlob"))), "image/png"));
}
