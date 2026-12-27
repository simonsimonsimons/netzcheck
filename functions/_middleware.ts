// Sends www and pages.dev to the main domain, then counts page views on the server, without cookies, scripts or anything stored in the browser.
//
// For each page a real browser opens (not bots, prefetches or assets), it writes one data point
// to Workers Analytics Engine (binding STATS). Stored: path, referring site, country, device type,
// and a visitor key that is a hash of IP address, browser and a secret that changes every day.
// The IP address itself is never stored, and the key cannot link visits across days.
// Without the STATS binding (local dev, preview) the middleware just passes the request on.
//
// Query: POST /accounts/{id}/analytics_engine/sql, dataset funkloch_check_pageviews
//   blob1 path, blob2 referrer host, blob3 country, blob4 device, blob5 utm_source, index1 visitor key
import { mainHostUrl } from "../src/server/entry-redirect";
import type { Ctx } from "../src/server/types";

interface AnalyticsEngine {
  writeDataPoint(p: { blobs?: string[]; doubles?: number[]; indexes?: string[] }): void;
}
type StatsCtx = Ctx & { env: Ctx["env"] & { STATS?: AnalyticsEngine } };

const BOT_UA = /bot|crawl|spider|slurp|scrape|fetch|headless|phantom|lighthouse|pagespeed|preview|monitor|python|curl|wget|httpclient|java\/|go-http|axios|node|okhttp|facebookexternalhit|whatsapp|telegram|discord|skype/i;

/** True only for a top-level page load by a real browser. Modern browsers send Sec-Fetch-*; most bots do not. */
export function isHumanPageView(req: Request): boolean {
  if (req.method !== "GET") return false;
  const h = req.headers;
  if (h.get("sec-fetch-dest") !== "document" || h.get("sec-fetch-mode") !== "navigate") return false;
  if (/prefetch|prerender/i.test(h.get("sec-purpose") ?? h.get("purpose") ?? "")) return false;
  const ua = h.get("user-agent") ?? "";
  return ua.length > 20 && !BOT_UA.test(ua);
}

export function device(ua: string): string {
  if (/ipad|tablet|(android(?!.*mobile))/i.test(ua)) return "tablet";
  if (/mobi|iphone|android/i.test(ua)) return "mobile";
  return "desktop";
}

/** Host of the referring site, or "" for direct visits and clicks within this site. */
export function refHost(referer: string | null, ownHost: string): string {
  if (!referer) return "";
  try {
    const host = new URL(referer).hostname.replace(/^www\./, "");
    return host === ownHost.replace(/^www\./, "") ? "" : host.slice(0, 100);
  } catch {
    return "";
  }
}

async function visitorKey(salt: string, ip: string, ua: string): Promise<string> {
  const day = new Date().toISOString().slice(0, 10);
  const data = new TextEncoder().encode(`${salt}|${day}|${ip}|${ua}`);
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", data));
  return Array.from(hash.slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const onRequest = async (ctx: StatsCtx): Promise<Response> => {
  const main = mainHostUrl(new URL(ctx.request.url));
  if (main && (ctx.request.method === "GET" || ctx.request.method === "HEAD")) return Response.redirect(main, 301);

  const res = await ctx.next();
  const stats = ctx.env.STATS;
  const req = ctx.request;
  if (!stats || res.status !== 200 || !(res.headers.get("content-type") ?? "").includes("text/html") || !isHumanPageView(req)) {
    return res;
  }
  const url = new URL(req.url);
  const ua = req.headers.get("user-agent") ?? "";
  const country = (req as Request & { cf?: { country?: string } }).cf?.country ?? "";
  ctx.waitUntil(
    visitorKey(ctx.env.IP_SALT ?? "", req.headers.get("cf-connecting-ip") ?? "", ua)
      .then((key) =>
        stats.writeDataPoint({
          blobs: [
            url.pathname.slice(0, 200),
            refHost(req.headers.get("referer"), url.hostname),
            country,
            device(ua),
            (url.searchParams.get("utm_source") ?? "").slice(0, 50),
          ],
          doubles: [1],
          indexes: [key],
        }),
      )
      .catch(() => {}),
  );
  return res;
};
