// Long-tail catalogue pages built from the plan data: one page per provider (brand),
// one per plan, and editorial best-of lists ("Bestenlisten").
// Only for markets with real, checked plans (Germany today). Sample markets get none,
// so no thin or invented pages end up in the index.
import { MARKETS, planLabel, type CountryCode, type Lang, type Market, type Plan } from "../data/markets";
import { slugify } from "./slug";
import { LOCALES, parseLocale, type Locale } from "./i18n";

/** Markets whose plans were checked against real sources. */
export const catalogMarkets = (): Market[] => Object.values(MARKETS).filter((m) => Boolean(m.plansChecked));
export const hasCatalog = (country: CountryCode) => Boolean(MARKETS[country].plansChecked);
/** Locales that get catalogue pages (e.g. de-de, en-de). */
export const catalogLocales = (): Locale[] => LOCALES.filter((l) => hasCatalog(parseLocale(l).country));

export const SEG_CAT = {
  brand: { de: "anbieter", en: "providers" },
  best: { de: "bestenliste", en: "best" },
} as const;

export const brandSlug = (brand: string) => slugify(brand);
export const planSlug = (p: Plan) => slugify(planLabel(p).replace(new RegExp(`^${p.brand}\\s+`, "i"), "") || p.name);

export const catPath = {
  brands: (loc: Locale) => `/${loc}/${SEG_CAT.brand[parseLocale(loc).lang]}/`,
  brand: (loc: Locale, brand: string) => `/${loc}/${SEG_CAT.brand[parseLocale(loc).lang]}/${brandSlug(brand)}/`,
  plan: (loc: Locale, p: Plan) => `/${loc}/${SEG_CAT.brand[parseLocale(loc).lang]}/${brandSlug(p.brand)}/${planSlug(p)}/`,
  bests: (loc: Locale) => `/${loc}/${SEG_CAT.best[parseLocale(loc).lang]}/`,
  best: (loc: Locale, list: BestList) => `/${loc}/${SEG_CAT.best[parseLocale(loc).lang]}/${list.slug[parseLocale(loc).lang]}/`,
};

export interface Brand {
  name: string;
  slug: string;
  carrier: string;
  /** The network operator sells under its own name (Telekom, Vodafone, O2). */
  operator: boolean;
  plans: Plan[];
}

/** Brands of a market with their plans, cheapest first. */
export function brandsOf(market: Market): Brand[] {
  const by = new Map<string, Brand>();
  for (const p of market.plans) {
    const slug = brandSlug(p.brand);
    let b = by.get(slug);
    if (!b) {
      const op = market.carriers.find((c) => c.id === p.carrier);
      b = { name: p.brand, slug, carrier: p.carrier, operator: op?.name.toLowerCase() === p.brand.toLowerCase(), plans: [] };
      by.set(slug, b);
    }
    b.plans.push(p);
  }
  const list = [...by.values()];
  for (const b of list) b.plans.sort(byPrice);
  // Operators first, then the brands on their networks, as the networks are listed.
  const order = market.carriers.map((c) => c.id);
  return list.sort((a, b) => order.indexOf(a.carrier) - order.indexOf(b.carrier) || Number(b.operator) - Number(a.operator) || a.name.localeCompare(b.name, "de"));
}

export const byPrice = (a: Plan, b: Plan) => a.price - b.price || volume(b) - volume(a);
/** Sort key for data volume: unlimited counts as more than any number. */
export const volume = (p: Plan) => (p.gb === 0 ? 1e6 : p.gb);

/** Cheapest monthly price per GB, for plans with a fixed volume. */
export const perGb = (p: Plan) => (p.gb ? p.price / p.gb : undefined);

/**
 * Similar plans for one plan page: same or more data, other networks first
 * (the point of the site: the cheapest plan is useless without signal).
 */
export function alternatives(market: Market, plan: Plan, max = 4): Plan[] {
  const fits = market.plans.filter((p) => p !== plan && p.brand !== plan.brand && volume(p) >= Math.min(volume(plan), 200) * 0.8).sort(byPrice);
  const otherNets = market.carriers.filter((c) => c.id !== plan.carrier).map((c) => fits.find((p) => p.carrier === c.id)).filter((p): p is Plan => Boolean(p));
  const sameNet = fits.filter((p) => p.carrier === plan.carrier);
  return [...otherNets, ...sameNet].slice(0, max);
}

export interface BestList {
  id: string;
  slug: Record<Lang, string>;
  filter: (p: Plan) => boolean;
  sort?: (a: Plan, b: Plan) => number;
}

const isPrepaid = (p: Plan) => p.billing === "4weeks" || /prepaid/i.test(p.note ?? "");

/** The best-of lists. Each must hold at least MIN_LIST plans in a market, else it is not built there. */
export const BEST_LISTS: BestList[] = [
  { id: "cheap", slug: { de: "guenstige-handytarife", en: "cheap-mobile-plans" }, filter: () => true },
  { id: "monthly", slug: { de: "handytarife-ohne-laufzeit", en: "no-contract-mobile-plans" }, filter: (p) => p.termMonths === 1 },
  { id: "unlimited", slug: { de: "unbegrenztes-datenvolumen", en: "unlimited-data-plans" }, filter: (p) => p.gb === 0 },
  { id: "5g", slug: { de: "guenstige-5g-tarife", en: "cheap-5g-plans" }, filter: (p) => p.fiveG },
  { id: "prepaid", slug: { de: "prepaid-tarife", en: "prepaid-plans" }, filter: isPrepaid },
  { id: "under10", slug: { de: "handytarife-unter-10-euro", en: "mobile-plans-under-10" }, filter: (p) => p.price < 10 },
  { id: "gb20", slug: { de: "handytarif-20-gb", en: "20gb-mobile-plans" }, filter: (p) => volume(p) >= 20 },
  { id: "gb50", slug: { de: "handytarif-50-gb", en: "50gb-mobile-plans" }, filter: (p) => volume(p) >= 50 },
  { id: "gb100", slug: { de: "handytarif-100-gb", en: "100gb-mobile-plans" }, filter: (p) => volume(p) >= 100 },
  { id: "gbPrice", slug: { de: "preis-pro-gb", en: "price-per-gb" }, filter: (p) => p.gb > 0, sort: (a, b) => perGb(a)! - perGb(b)! },
];

export const MIN_LIST = 3;
export const LIST_MAX = 12;

export function listPlans(market: Market, list: BestList): Plan[] {
  return market.plans.filter(list.filter).sort(list.sort ?? byPrice).slice(0, LIST_MAX);
}

export const listsFor = (market: Market) => BEST_LISTS.filter((l) => market.plans.filter(l.filter).length >= MIN_LIST);

/** Cheapest plan of a list per network: "the cheapest on each network" box. */
export function cheapestPerNetwork(market: Market, plans: Plan[]): Plan[] {
  return market.carriers.map((c) => plans.filter((p) => p.carrier === c.id).sort(byPrice)[0]).filter((p): p is Plan => Boolean(p));
}
