// Puts live report numbers into the statically built outage pages (/de-de/stoerung/<netz>/<stadt>/),
// so visitors and search engines see current data without rebuilding the site.
// Matches every 4-segment path; anything that isn't an outage page is passed through unchanged.
import { LOCALES, SEG, parseLocale, t, type Locale } from "../../../../src/lib/i18n";
import { notifyText } from "../../../../src/lib/notify-text";
import { nationwideHtml, plotHtml } from "../../../../src/lib/outage-live";
import { EMPTY_STATUS } from "../../../../src/data/outages";
import { countryStatus, now, place } from "../../../../src/server/notify";
import { clock, seoText, updatedLine } from "../../../../src/lib/outage-seo";
import type { Handler } from "../../../../src/server/types";

const OUTAGE_PAGE = new RegExp(`^/(${LOCALES.join("|")})/(${SEG.outage.de}|${SEG.outage.en})/([a-z0-9-]+)/([a-z0-9-]+)/$`);

export const onRequestGet: Handler = async (ctx) => {
  const res = await ctx.next();
  const m = new URL(ctx.request.url).pathname.match(OUTAGE_PAGE);
  if (!m || !ctx.env.NOTIFY_DB || res.status !== 200 || !res.headers.get("Content-Type")?.includes("text/html")) return res;
  const locale = m[1] as Locale;
  const { lang, market } = parseLocale(locale);
  const p = place(market.code, m[3], m[4]);
  if (!p) return res;

  let live, wide, lastAt: number | undefined;
  const down = new Set<string>(); // networks with an outage in this city
  try {
    const cs = await countryStatus(ctx.env, market);
    live = cs.places[`${p.carrier}|${p.city}`] ?? EMPTY_STATUS;
    wide = cs.nationwide.includes(p.carrier);
    for (const c of market.carriers) if (cs.places[`${c.id}|${p.city}`]?.active || cs.nationwide.includes(c.id)) down.add(c.id);
    lastAt = cs.lastAt[`${p.carrier}|${p.city}`];
  } catch (e) { console.error("live status", e); return res; }
  const netName = market.carriers.find((c) => c.id === p.carrier)!.name;
  const cityName = market.cities.find((c) => c.slug === p.city)!.name;
  const ts = now();
  const time = clock(ts, lang);
  const s = seoText(lang);
  // Live numbers in title and snippet while something is happening; the evergreen title otherwise.
  const title = live.active || wide ? s.placeTitle(netName, cityName, live.hourly[23], time) : null;
  const desc = live.reports24h > 0 ? s.placeDesc(netName, cityName, live.hourly[23], live.reports24h, time) : null;
  const d = t(locale);
  const n = notifyText(lang);

  let picked = false;
  const out = new HTMLRewriter()
    // Second SIM: recommend the first network that works itself, and show each network's status.
    .on("#zweit-sim li.offer[data-net]", {
      element(el) {
        const ok = !down.has(el.getAttribute("data-net") ?? "");
        el.setAttribute("class", ok && !picked ? "offer pick" : "offer");
        picked ||= ok;
      },
    })
    .on("[data-live-net]", { element(el) { if (down.has(el.getAttribute("data-live-net") ?? "")) el.setInnerContent(d.statusActive); } })
    .on("[data-live=chart]", { element(el) { if (live.reports24h > 0) el.setAttribute("class", (el.getAttribute("class") ?? "").replace(/\s*\bquiet\b/, "")); } })
    .on("[data-live=band]", {
      element(el) {
        const cls = (el.getAttribute("class") ?? "").split(/\s+/).filter((c) => c && c !== "alarm");
        if (live.active || wide) cls.push("alarm");
        el.setAttribute("class", cls.join(" "));
      },
    })
    .on("[data-live=status]", {
      element(el) {
        el.setInnerContent(live.active || wide ? d.statusActive : d.statusOk);
        const cls = (el.getAttribute("class") ?? "").split(/\s+/).filter((c) => c && c !== "down");
        if (live.active || wide) cls.push("down");
        el.setAttribute("class", cls.join(" "));
      },
    })
    .on("title", { element(el) { if (title) el.setInnerContent(title); } })
    .on('meta[property="og:title"]', { element(el) { if (title) el.setAttribute("content", title); } })
    .on('meta[name="description"]', { element(el) { if (desc) el.setAttribute("content", desc); } })
    .on('meta[property="og:description"]', { element(el) { if (desc) el.setAttribute("content", desc); } })
    .on("[data-live=updated]", { element(el) { el.setInnerContent(updatedLine(lang, ts, lastAt)); } })
    .on("[data-live=count]", { element(el) { el.setInnerContent(String(live.reports24h)); } })
    .on("[data-live=plot]", {
      element(el) {
        el.setAttribute("aria-label", `${d.chartLabel}: ${live.hourly.join(", ")}`);
        el.setInnerContent(plotHtml(live, d.normalLevel), { html: true });
      },
    })
    .on("[data-live=wide]", { element(el) { el.setInnerContent(wide ? nationwideHtml([netName], n.nationwide) : "", { html: true }); } })
    .on("[data-live=root]", { element(el) { el.setAttribute("data-live-ok", "1"); } })
    .transform(res);
  const headers = new Headers(out.headers);
  headers.set("Cache-Control", "public, max-age=60");
  headers.delete("ETag");
  return new Response(out.body, { status: out.status, headers });
};
