// Puts live report numbers into the statically built outage pages (/de-de/stoerung/<netz>/<stadt>/),
// so visitors and search engines see current data without rebuilding the site.
// Matches every 4-segment path; anything that isn't an outage page is passed through unchanged.
import { LOCALES, SEG, parseLocale, t, type Locale } from "../../../../src/lib/i18n";
import { notifyText } from "../../../../src/lib/notify-text";
import { plotHtml } from "../../../../src/lib/outage-live";
import { liveStatus, place } from "../../../../src/server/notify";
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

  let live;
  try { live = await liveStatus(ctx.env, p); } catch (e) { console.error("live status", e); return res; }
  const d = t(locale);
  const n = notifyText(lang);

  const out = new HTMLRewriter()
    .on("[data-live=band]", {
      element(el) {
        const cls = (el.getAttribute("class") ?? "").split(/\s+/).filter((c) => c && c !== "alarm");
        if (live.active) cls.push("alarm");
        el.setAttribute("class", cls.join(" "));
      },
    })
    .on("[data-live=status]", {
      element(el) {
        el.setInnerContent(live.active ? d.statusActive : d.statusOk);
        const cls = (el.getAttribute("class") ?? "").split(/\s+/).filter((c) => c && c !== "down");
        if (live.active) cls.push("down");
        el.setAttribute("class", cls.join(" "));
      },
    })
    .on("[data-live=count]", { element(el) { el.setInnerContent(String(live.reports24h)); } })
    .on("[data-live=plot]", {
      element(el) {
        el.setAttribute("aria-label", `${d.chartLabel}: ${live.hourly.join(", ")}`);
        el.setInnerContent(plotHtml(live, d.normalLevel), { html: true });
      },
    })
    .on("[data-live=note]", { element(el) { el.setInnerContent(n.liveNote); } })
    .on("[data-live=root]", { element(el) { el.setAttribute("data-live-ok", "1"); } })
    .transform(res);
  const headers = new Headers(out.headers);
  headers.set("Cache-Control", "public, max-age=60");
  headers.delete("ETag");
  return new Response(out.body, { status: out.status, headers });
};
