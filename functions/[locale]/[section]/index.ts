// Puts live report numbers into the statically built outage overview (/de-de/stoerung/, /en-de/outage/),
// so visitors and search engines see current data without rebuilding the site.
// Matches every 2-segment path; anything that isn't an outage overview is passed through unchanged.
import { LOCALES, SEG, parseLocale, t, type Locale } from "../../../src/lib/i18n";
import { notifyText } from "../../../src/lib/notify-text";
import { outageRows } from "../../../src/lib/outage-board";
import { boardHtml, nationwideHtml } from "../../../src/lib/outage-live";
import { EMPTY_STATUS } from "../../../src/data/outages";
import { countryStatus, now } from "../../../src/server/notify";
import { clock, seoText, updatedLine } from "../../../src/lib/outage-seo";
import type { Handler } from "../../../src/server/types";

const OVERVIEW = new RegExp(`^/(${LOCALES.join("|")})/(${SEG.outage.de}|${SEG.outage.en})/$`);

export const onRequestGet: Handler = async (ctx) => {
  const res = await ctx.next();
  const m = new URL(ctx.request.url).pathname.match(OVERVIEW);
  if (!m || !ctx.env.NOTIFY_DB || res.status !== 200 || !res.headers.get("Content-Type")?.includes("text/html")) return res;
  const locale = m[1] as Locale;
  const { lang, market } = parseLocale(locale);

  let live;
  try { live = await countryStatus(ctx.env, market); } catch (e) { console.error("country status", e); return res; }
  const d = t(locale);
  const n = notifyText(lang);
  const rows = outageRows(locale, (carrier, city) => live.places[`${carrier}|${city}`] ?? EMPTY_STATUS);
  const anyReports = rows.some((r) => r.st.reports24h > 0);
  const wide = market.carriers.filter((c) => live.nationwide.includes(c.id)).map((c) => c.name);
  const ts = now();
  const time = clock(ts, lang);
  const s = seoText(lang);
  const country = market.name[lang];
  const activeRows = rows.filter((r) => r.st.active);
  const downNets = market.carriers
    .filter((c) => live.nationwide.includes(c.id) || market.cities.some((city) => live.places[`${c.id}|${city.slug}`]?.active))
    .map((c) => c.name);
  const day = rows.reduce((a, r) => a + r.st.reports24h, 0);
  const lastAt = Math.max(0, ...Object.values(live.lastAt)) || undefined;
  const title = downNets.length ? s.countryTitle(country, downNets, time) : null;
  const desc = day > 0 ? s.countryDesc(country, activeRows.length, day, time) : null;

  const out = new HTMLRewriter()
    .on("title", { element(el) { if (title) el.setInnerContent(title); } })
    .on('meta[property="og:title"]', { element(el) { if (title) el.setAttribute("content", title); } })
    .on('meta[name="description"]', { element(el) { if (desc) el.setAttribute("content", desc); } })
    .on('meta[property="og:description"]', { element(el) { if (desc) el.setAttribute("content", desc); } })
    .on("[data-live=updated]", { element(el) { el.setInnerContent(updatedLine(lang, ts, lastAt)); } })
    .on("[data-live=board]", { element(el) { el.setInnerContent(boardHtml(rows, { reports24: d.reports24, active: d.statusActive, ok: d.statusOk }), { html: true }); } })
    .on("[data-live=wide]", { element(el) { el.setInnerContent(nationwideHtml(wide, n.nationwide), { html: true }); } })
    .on("[data-live=empty]", { element(el) { if (anyReports) el.setInnerContent(""); } })
    .transform(res);
  const headers = new Headers(out.headers);
  headers.set("Cache-Control", "public, max-age=60");
  headers.delete("ETag");
  return new Response(out.body, { status: out.status, headers });
};
