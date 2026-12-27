// Redirects that must happen on the server so search engines see one address per page.
import { LOCALES, type Locale } from "../lib/i18n";

const MAIN_HOST = "funkloch-check.de";
// Exact hosts only: preview deployments (<hash>.funkloch-check.pages.dev) must stay reachable.
const ALIAS_HOSTS = ["www.funkloch-check.de", "funkloch-check.pages.dev"];

/** The same page on the main domain when the request came in on an alias host, otherwise null. */
export function mainHostUrl(url: URL): string | null {
  if (!ALIAS_HOSTS.includes(url.hostname)) return null;
  return `https://${MAIN_HOST}${url.pathname}${url.search}`;
}

/** Best locale for an Accept-Language header. Without one (Googlebot sends none) it is German for Germany. */
export function pickLocale(header: string | null): Locale {
  const wanted = (header ?? "")
    .split(",")
    .map((part) => {
      const [tag, ...params] = part.trim().toLowerCase().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      return { tag: tag.trim(), q: q ? Number(q.slice(2)) || 0 : 1 };
    })
    .filter((w) => w.tag && w.q > 0)
    .sort((a, b) => b.q - a.q);
  for (const { tag } of wanted) {
    const exact = LOCALES.find((l) => l === tag);
    if (exact) return exact;
    if (tag === "de" || tag.startsWith("de-")) return "de-de";
    if (tag === "en" || tag.startsWith("en-")) return "en-de";
  }
  return "de-de";
}
