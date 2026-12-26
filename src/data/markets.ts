// Markets, carriers, brands and plans.
// Germany: real plans with sources and check date in tariffs/de.ts.
// Austria and Switzerland: SAMPLE DATA, prices and data volumes are illustrative.

import { PLANS_DE, TARIFFS_DE_CHECKED } from "./tariffs/de";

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
  price: number; // per month, local currency (4-week prepaid converted to a monthly value)
  /** Price as the provider lists it, per billing period. Defaults to `price`. */
  listPrice?: number;
  billing?: "month" | "4weeks";
  /** Monthly price once an introductory discount ends */
  priceAfter?: number;
  note?: string;
  /** ISO date the plan was last checked against its source */
  checked?: string;
  termMonths: number; // 1 = monthly cancellable
  fiveG: boolean;
  /** Provider's own plan page, used until an affiliate link exists */
  url?: string;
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
  /** ISO date the plans were last checked; unset while plans are sample data */
  plansChecked?: string;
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
    plans: PLANS_DE,
    plansChecked: TARIFFS_DE_CHECKED,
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

/** Cheapest plan for a second SIM: monthly cancellable first, data volume does not matter. */
export function secondSimPlan(plans: Plan[], carrierId: string): Plan | undefined {
  const on = plans.filter((x) => x.carrier === carrierId).sort((a, b) => a.price - b.price);
  return on.find((x) => x.termMonths === 1) ?? on[0];
}

/**
 * Outbound link for a plan. Order: affiliate link with subId (which page and position
 * produced the click, so revenue can be attributed to SEO pages such as outage pages),
 * else the provider's own plan page, else a brand search so the button never dead-ends.
 */
export function offerUrl(plan: Plan, subId: string): string {
  if (plan.affiliateUrl) {
    const u = new URL(plan.affiliateUrl);
    u.searchParams.set("subid", subId.slice(0, 100));
    return u.href;
  }
  return plan.url ?? `https://www.google.com/search?q=${encodeURIComponent(`${plan.brand} ${plan.name}`)}`;
}

/** "fraenk" instead of "fraenk fraenk", "O2 Mobile M" stays as is. */
export const planLabel = (p: Plan) => (p.name.toLowerCase().startsWith(p.brand.toLowerCase()) ? p.name : `${p.brand} ${p.name}`);

export function formatPrice(value: number, currency: Market["currency"], lang: Lang): string {
  const locale = lang === "de" ? "de-DE" : "en-GB";
  return new Intl.NumberFormat(locale, { style: "currency", currency }).format(value);
}

/** Price as the provider lists it (per month or per 4 weeks) plus what it becomes after a discount. */
export function priceParts(plan: Plan, currency: Market["currency"], lang: Lang) {
  return {
    amount: formatPrice(plan.listPrice ?? plan.price, currency, lang),
    fourWeekly: plan.billing === "4weeks",
    after: plan.priceAfter ? formatPrice(plan.priceAfter, currency, lang) : undefined,
  };
}

/** "17.12.2026" / "17 Dec 2026" */
export const formatDate = (iso: string, lang: Lang) =>
  new Intl.DateTimeFormat(lang === "de" ? "de-DE" : "en-GB", { dateStyle: "medium" }).format(new Date(iso));
