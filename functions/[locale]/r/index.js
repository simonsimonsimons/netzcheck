// Cloudflare Pages Function for shared results (/de-de/r/?t=…&s=…).
// The page itself is static. This only rewrites the title and link-preview tags,
// so WhatsApp & Co. show "Unsere WG: Telekom 92, O2 41". It reads the query
// (title and one score per network), never the #fragment with the places,
// and stores nothing.

const LOCALES = ["de-de", "de-at", "de-ch", "en-de", "en-at", "en-ch"];
const CARRIERS = {
  telekom: "Telekom", vodafone: "Vodafone", o2: "O2",
  a1: "A1", magenta: "Magenta", drei: "Drei",
  swisscom: "Swisscom", sunrise: "Sunrise", salt: "Salt",
};
const TEXT = {
  de: {
    fallback: "Unser Netzcheck",
    desc: (sum, f) => `${f ? `Familie mit ${f} Personen. ` : ""}Netzabdeckung von 100: ${sum}. Prüf kostenlos deine eigenen Adressen.`,
  },
  en: {
    fallback: "Our network check",
    desc: (sum, f) => `${f ? `Family of ${f}. ` : ""}Coverage out of 100: ${sum}. Check your own addresses for free.`,
  },
};

/** Keeps printable text only and caps the length. */
const clean = (s, max) => String(s ?? "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, max);

export async function onRequestGet(context) {
  const { request, params, next } = context;
  const res = await next();
  const locale = String(params.locale ?? "");
  const url = new URL(request.url);
  const s = url.searchParams.get("s");
  if (!LOCALES.includes(locale) || !s || !(res.headers.get("content-type") ?? "").includes("text/html")) return res;

  const scores = s.split(",").slice(0, 6)
    .map((x) => x.split("."))
    .filter(([id]) => id in CARRIERS)
    .map(([id, v]) => ({ name: CARRIERS[id], v: Math.max(0, Math.min(100, Math.round(Number(v) || 0))) }))
    .sort((a, b) => b.v - a.v);
  if (!scores.length) return res;

  const tx = TEXT[locale.slice(0, 2)];
  const f = Number(url.searchParams.get("f"));
  const title = clean(url.searchParams.get("t"), 60) || tx.fallback;
  const sum = scores.map((x) => `${x.name} ${x.v}`).join(", ");
  const ogTitle = `${title}: ${sum}`;
  const desc = tx.desc(sum, f >= 2 && f <= 12 ? f : 0);

  const set = (value) => ({ element: (el) => el.setAttribute("content", value) });
  const out = new HTMLRewriter()
    .on("title", { element: (el) => el.setInnerContent(`${ogTitle} | Netzcheck`) })
    .on('meta[property="og:title"]', set(ogTitle))
    .on('meta[property="og:description"]', set(desc))
    .on('meta[name="description"]', set(desc))
    .on('meta[property="og:url"]', set(url.href))
    .transform(res);
  // Each link has its own preview; don't let one be cached for another.
  const headers = new Headers(out.headers);
  headers.set("Cache-Control", "no-store");
  return new Response(out.body, { status: out.status, headers });
}
