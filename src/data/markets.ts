// Markets, carriers, brands and plans.
// SAMPLE DATA: plan prices and data volumes are illustrative, not current offers.
// In production these come from affiliate/tariff feeds (see README).

export type CountryCode = "DE" | "AT" | "CH";
export type Lang = "de" | "en";

export interface Carrier {
  id: string; // url slug
  name: string;
  color: string;
}

export interface Plan {
  carrier: string; // carrier id the brand runs on
  brand: string; // e.g. "fraenk" on Telekom
  name: string;
  gb: number; // 0 = unlimited
  price: number; // per month, local currency
  termMonths: number; // 1 = monthly cancellable
  fiveG: boolean;
  /** Affiliate deep link from the partner network. Unset until the program is approved. */
  affiliateUrl?: string;
}

export interface City {
  slug: string;
  name: string;
}

export interface Market {
  code: CountryCode;
  currency: "EUR" | "CHF";
  name: Record<Lang, string>;
  carriers: Carrier[];
  cities: City[];
  plans: Plan[];
}

const p = (carrier: string, brand: string, name: string, gb: number, price: number, termMonths: number, fiveG = true): Plan => ({
  carrier, brand, name, gb, price, termMonths, fiveG,
});

export const MARKETS: Record<CountryCode, Market> = {
  DE: {
    code: "DE",
    currency: "EUR",
    name: { de: "Deutschland", en: "Germany" },
    carriers: [
      { id: "telekom", name: "Telekom", color: "#e20074" },
      { id: "vodafone", name: "Vodafone", color: "#e60000" },
      { id: "o2", name: "O2", color: "#0019a5" },
    ],
    cities: [
      { slug: "berlin", name: "Berlin" },
      { slug: "hamburg", name: "Hamburg" },
      { slug: "muenchen", name: "München" },
      { slug: "koeln", name: "Köln" },
      { slug: "frankfurt", name: "Frankfurt am Main" },
      { slug: "stuttgart", name: "Stuttgart" },
      { slug: "duesseldorf", name: "Düsseldorf" },
      { slug: "leipzig", name: "Leipzig" },
    ],
    plans: [
      p("telekom", "Telekom", "MagentaMobil S", 20, 39.95, 24),
      p("telekom", "Telekom", "MagentaMobil M", 40, 49.95, 24),
      p("telekom", "fraenk", "fraenk", 20, 10.0, 1),
      p("telekom", "congstar", "Allnet Flat M", 30, 20.0, 1),
      p("vodafone", "Vodafone", "GigaMobil M", 50, 44.99, 24),
      p("vodafone", "Vodafone", "Young Unlimited", 0, 59.99, 24),
      p("vodafone", "otelo", "Allnet-Flat Max", 40, 19.99, 1),
      p("vodafone", "Lidl Connect", "Smart XL", 25, 14.99, 1, false),
      p("o2", "O2", "Mobile M", 60, 24.99, 1),
      p("o2", "O2", "Mobile Unlimited", 0, 39.99, 24),
      p("o2", "Blau", "Allnet XL", 40, 12.99, 1),
      p("o2", "Aldi Talk", "Paket L", 30, 12.99, 1),
    ],
  },
  AT: {
    code: "AT",
    currency: "EUR",
    name: { de: "Österreich", en: "Austria" },
    carriers: [
      { id: "a1", name: "A1", color: "#da291c" },
      { id: "magenta", name: "Magenta", color: "#e20074" },
      { id: "drei", name: "Drei", color: "#1d1d1b" },
    ],
    cities: [
      { slug: "wien", name: "Wien" },
      { slug: "graz", name: "Graz" },
      { slug: "linz", name: "Linz" },
      { slug: "salzburg", name: "Salzburg" },
      { slug: "innsbruck", name: "Innsbruck" },
    ],
    plans: [
      p("a1", "A1", "Xcite L", 0, 44.9, 24),
      p("a1", "bob", "bigbob 60", 60, 12.0, 1),
      p("a1", "yesss!", "Max", 30, 14.9, 1, false),
      p("magenta", "Magenta", "Mobile M", 50, 25.0, 24),
      p("magenta", "HoT", "Fix 30", 30, 9.9, 1, false),
      p("drei", "Drei", "Unlimited S", 0, 30.0, 24),
      p("drei", "spusu", "spusu 40", 40, 9.9, 1),
    ],
  },
  CH: {
    code: "CH",
    currency: "CHF",
    name: { de: "Schweiz", en: "Switzerland" },
    carriers: [
      { id: "swisscom", name: "Swisscom", color: "#001155" },
      { id: "sunrise", name: "Sunrise", color: "#e30613" },
      { id: "salt", name: "Salt", color: "#3c3c3c" },
    ],
    cities: [
      { slug: "zuerich", name: "Zürich" },
      { slug: "bern", name: "Bern" },
      { slug: "basel", name: "Basel" },
      { slug: "genf", name: "Genf" },
      { slug: "luzern", name: "Luzern" },
    ],
    plans: [
      p("swisscom", "Swisscom", "blue Mobile L", 0, 75.0, 12),
      p("swisscom", "Wingo", "Wingo Swiss", 0, 29.95, 1),
      p("sunrise", "Sunrise", "Up L", 0, 65.0, 12),
      p("sunrise", "yallo", "Swiss Flat", 0, 25.0, 1),
      p("salt", "Salt", "Swiss", 0, 29.95, 1),
      p("salt", "GoMo", "GoMo", 0, 19.95, 1),
    ],
  },
};

export function carrier(market: Market, id: string): Carrier {
  const c = market.carriers.find((x) => x.id === id);
  if (!c) throw new Error(`Unknown carrier ${id} in ${market.code}`);
  return c;
}

/** Cheapest plan per carrier, used as "alternative" on outage pages. */
export function cheapestPlan(market: Market, carrierId: string): Plan | undefined {
  return market.plans.filter((x) => x.carrier === carrierId).sort((a, b) => a.price - b.price)[0];
}

/**
 * Outbound link for a plan with tracking: subId says which page and position
 * produced the click, so revenue can be attributed to SEO pages (e.g. outage pages).
 * Without an approved affiliate link it falls back to the brand search, so the button never dead-ends.
 */
export function offerUrl(plan: Plan, subId: string): string {
  const base = plan.affiliateUrl ?? `https://www.google.com/search?q=${encodeURIComponent(`${plan.brand} ${plan.name}`)}`;
  const u = new URL(base);
  if (plan.affiliateUrl) u.searchParams.set("subid", subId.slice(0, 100));
  return u.href;
}

/** "fraenk" instead of "fraenk fraenk", "O2 Mobile M" stays as is. */
export const planLabel = (p: Plan) => (p.name.toLowerCase().startsWith(p.brand.toLowerCase()) ? p.name : `${p.brand} ${p.name}`);

export function formatPrice(value: number, currency: Market["currency"], lang: Lang): string {
  const locale = lang === "de" ? "de-DE" : "en-GB";
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(value);
}
