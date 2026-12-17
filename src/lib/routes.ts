// Commuter and long-distance routes (dead-zone pages such as /de-de/funkloecher/ice-hamburg-berlin/).
// Definitions: src/data/routes/de.json. Coverage along each route: computed on deploy by
// scripts/routes/build-routes.mjs from the Bundesnetzagentur tiles. Without that build
// (local, CI) the pages show sample values and say so.
import { LOCALES, parseLocale, type Locale } from "./i18n";
import type { CountryCode, Lang } from "../data/markets";
import routesDe from "../data/routes/de.json";

export type RouteKind = "rail" | "road";
/** [name, lat, lon, city slug in markets.ts or null] */
export type Stop = [string, number, number, string | null];

export interface RouteDef {
  slug: string;
  kind: RouteKind;
  /** "ICE", "A9" … */
  line: string;
  stops: Stop[];
}

export interface RouteGap {
  from: number;
  to: number;
  km: number;
  /** last stop before and first stop after the gap */
  after: string;
  before: string;
  /** stops inside the gap */
  through: string[];
  /** share of the gap with no network at all, in % */
  dead: number;
}

export interface RouteOpStats {
  score: number;
  /** share of the route in % with 5G, with 4G or better, with any network */
  g5: number;
  g4: number;
  any: number;
  /** km without 4G/5G in gaps of 500 m or more */
  gapKm: number;
  gapCount: number;
  longest: number;
  gaps: RouteGap[];
  /** one digit per stretch: best technology reached on 80 % of it (0 none … 4 5G SA) */
  strip: string;
}

export interface RouteStats {
  km: number;
  stops: { name: string; km: number }[];
  ops: Record<string, RouteOpStats>;
  /** "osm": routed course from OpenStreetMap; "stops": straight lines between stops */
  course: "osm" | "stops";
}

interface RoutesFile { stand: string; operators: string[]; step: number; routes: Record<string, RouteStats> }

const DEFS: Partial<Record<CountryCode, RouteDef[]>> = { DE: routesDe.routes as RouteDef[] };

const generated = import.meta.glob<RoutesFile>("../data/generated/routes-*.json", { eager: true, import: "default" });

export const routesOf = (country: CountryCode): RouteDef[] => DEFS[country] ?? [];

/** Real stats for a route, or undefined when the coverage build did not run. */
export function routeStats(country: CountryCode, slug: string): RouteStats | undefined {
  return generated[`../data/generated/routes-${country.toLowerCase()}.json`]?.routes[slug];
}

/** Locales that have route pages: countries with route definitions. */
export const ROUTE_LOCALES: Locale[] = LOCALES.filter((l) => routesOf(parseLocale(l).country).length);

export const ROUTE_SEG = { de: "funkloecher", en: "dead-zones" } as const satisfies Record<Lang, string>;

export const routePath = {
  index: (loc: Locale) => `/${loc}/${ROUTE_SEG[parseLocale(loc).lang]}/`,
  route: (loc: Locale, slug: string) => `/${loc}/${ROUTE_SEG[parseLocale(loc).lang]}/${slug}/`,
};

/** "Hamburg Hbf" -> "Hamburg" for headlines. */
export const place = (stop: string) => stop.replace(/ (Hbf|Hauptbahnhof)$/, "");

/** "Hamburg–Berlin" */
export const routeName = (r: RouteDef) => `${place(r.stops[0][0])}–${place(r.stops[r.stops.length - 1][0])}`;

/** "ICE Hamburg–Berlin", "A9 München–Nürnberg" */
export const routeTitle = (r: RouteDef) => `${r.line} ${routeName(r)}`;

/** Routes that start or end in a city, or pass through it. */
export const routesThrough = (country: CountryCode, citySlug: string) =>
  routesOf(country).filter((r) => r.stops.some((s) => s[3] === citySlug));

function hash(s: string): number {
  let h = 2166136261;
  for (const ch of s) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return h >>> 0;
}

/** SAMPLE share of the route with 4G or better, for builds without coverage data. */
export const sampleShare = (slug: string, carrier: string) => 55 + (hash(`${slug}|${carrier}`) % 44);

// ---------- texts ----------

const fmt = (lang: Lang, n: number) => n.toLocaleString(lang === "de" ? "de-DE" : "en-GB", { maximumFractionDigits: 1 });

export const ROUTE_TEXT = {
  de: {
    nav: "Funklöcher auf Strecken",
    indexTitle: "Funklöcher auf Bahn- und Pendlerstrecken: Telekom, Vodafone, O2 | Netzcheck",
    indexH1: "Funklöcher auf Bahn- und Pendlerstrecken",
    indexDesc: "Welches Netz hält im ICE und auf der Autobahn durch? Empfang von Telekom, Vodafone und O2 alle 100 m entlang wichtiger Strecken in Deutschland, mit den längsten Funklöchern.",
    rail: "Bahnstrecken",
    road: "Autobahn-Pendlerstrecken",
    title: (r: string) => `Funklöcher ${r}: Welches Netz hält durch? | Netzcheck`,
    h1: (r: string) => `Funklöcher ${r}: Welches Netz hält durch?`,
    desc: (r: string, kind: RouteKind) =>
      `Telekom, Vodafone oder O2: Empfang alle 100 m entlang der ${kind === "rail" ? "Bahnstrecke" : "Autobahn"} ${r}, die längsten Funklöcher und der passende Tarif für Pendler.`,
    lede: (km: number, a: string, b: string, best: string, bestG4: number, worst: string, worstG4: number, lang: Lang = "de") =>
      `Auf den ${fmt(lang, km)} km zwischen ${a} und ${b} hat ${best} auf ${bestG4} % der Strecke mobiles Internet mit 4G oder 5G, ${worst} nur auf ${worstG4} %.`,
    longestLede: (km: number, net: string, where: string) => `Das längste Funkloch: ${fmt("de", km)} km bei ${net} ${where}.`,
    where: (g: RouteGap) => (g.through.length ? `rund um ${g.through.join(", ")}` : g.after === g.before ? `bei ${g.after}` : `zwischen ${g.after} und ${g.before}`),
    g4Share: (p: number) => `4G/5G auf ${p} % der Strecke`,
    g5Share: (p: number) => `5G auf ${p} %`,
    longest: (km: number) => (km ? `längstes Funkloch ${fmt("de", km)} km` : "kein Funkloch über 500 m"),
    stripH: "Empfang entlang der Strecke",
    stripNote: "Jeder Balken zeigt die Technik, die auf 80 % des Abschnitts mindestens verfügbar ist, im Freien.",
    tech: ["kein Netz", "nur 2G", "4G", "5G", "5G SA"],
    gapsH: "Die längsten Funklöcher",
    gapsLede: "Abschnitte ab 500 m ohne 4G oder 5G. Dort gibt es höchstens 2G (Telefonie, kein brauchbares Internet) oder gar kein Netz.",
    gap: (g: RouteGap) => `km ${fmt("de", g.from)} bis ${fmt("de", g.to)}: ${fmt("de", g.km)} km`,
    deadShare: (p: number) => (p >= 50 ? `davon ${p} % ganz ohne Netz` : ""),
    noGaps: "Kein Funkloch über 500 m.",
    pickH: (net: string) => `Für Pendler auf dieser Strecke: Tarife im ${net}-Netz`,
    pickLede: "Das Netz mit dem meisten 4G und 5G entlang der Strecke. Für deinen Vertrag zählt aber auch der Empfang zu Hause und bei der Arbeit.",
    checkCta: "Zuhause und Arbeit prüfen",
    alsoH: "Weitere Strecken",
    citiesH: "Netzabdeckung an den Endpunkten",
    outagesH: "Aktuelle Störungen",
    method: (step: number) => `Ausgewertet alle ${step} m entlang des Streckenverlaufs. Gerechnet wird die Versorgung im Freien.`,
    inTrain: "Im Zug ist der Empfang meist schwächer als draußen, weil Wagenwände und beschichtete Scheiben das Signal dämpfen.",
    courseOsm: "Streckenverlauf: © OpenStreetMap-Mitwirkende (ODbL), berechnet mit BRouter.",
    courseStops: "Streckenverlauf vereinfacht als Linie zwischen den Halten, Funklöcher können daher etwas verschoben sein.",
    sample: "Die Werte hier sind Beispielwerte, keine Messung. Echte Werte entstehen beim Veröffentlichen aus den Daten der Bundesnetzagentur.",
    km: "km",
    stops: "Halte",
    colRoute: "Strecke",
    faq: "Häufige Fragen",
    faqItems: (r: string, kind: RouteKind, best: string, worst: string, longest: string): [string, string][] => [
      [`Welches Netz ist ${kind === "rail" ? "im Zug" : "auf der Autobahn"} ${r} am besten?`, `Laut den Daten der Bundesnetzagentur hat ${best} entlang der Strecke den größten Anteil mit 4G oder 5G, ${worst} den kleinsten. ${longest}`],
      [kind === "rail" ? "Warum habe ich im ICE trotz guter Abdeckung schlechten Empfang?" : "Warum bricht der Empfang im Auto ab, obwohl die Karte gut aussieht?",
        kind === "rail"
          ? "Die Daten beschreiben den Empfang im Freien. Metallische Wagenkästen und beschichtete Scheiben dämpfen das Signal, und bei hoher Geschwindigkeit wechselt das Handy ständig die Funkzelle. Das WLAN im Zug nutzt selbst die Mobilfunknetze und hilft in Funklöchern deshalb kaum."
          : "Die Daten beschreiben den Empfang im Freien. Im Auto dämpft die Karosserie das Signal etwas, und bei hoher Geschwindigkeit wechselt das Handy ständig die Funkzelle."],
      [`Lohnt sich ein Netzwechsel nur wegen der Strecke ${r}?`, "Wenn du die Strecke täglich fährst, ja. Prüfe vorher, ob das bessere Netz auch zu Hause und bei der Arbeit gut ist. Discounter wie fraenk, congstar oder Blau nutzen dieselben Netze, oft deutlich günstiger."],
    ],
  },
  en: {
    nav: "Dead zones on routes",
    indexTitle: "Dead zones on train and commuter routes in Germany | Netzcheck",
    indexH1: "Dead zones on train and commuter routes",
    indexDesc: "Which network holds up on the ICE and the Autobahn? Telekom, Vodafone and O2 signal every 100 m along major routes in Germany, with the longest dead zones.",
    rail: "Train routes",
    road: "Autobahn commuter routes",
    title: (r: string) => `Dead zones ${r}: which network holds up? | Netzcheck`,
    h1: (r: string) => `Dead zones ${r}: which network holds up?`,
    desc: (r: string, kind: RouteKind) =>
      `Telekom, Vodafone or O2: signal every 100 m along the ${kind === "rail" ? "train route" : "Autobahn"} ${r}, the longest dead zones and the right plan for commuters.`,
    lede: (km: number, a: string, b: string, best: string, bestG4: number, worst: string, worstG4: number, lang: Lang = "en") =>
      `Over the ${fmt(lang, km)} km between ${a} and ${b}, ${best} offers mobile internet with 4G or 5G on ${bestG4}% of the route, ${worst} on only ${worstG4}%.`,
    longestLede: (km: number, net: string, where: string) => `The longest dead zone: ${fmt("en", km)} km on ${net} ${where}.`,
    where: (g: RouteGap) => (g.through.length ? `around ${g.through.join(", ")}` : g.after === g.before ? `near ${g.after}` : `between ${g.after} and ${g.before}`),
    g4Share: (p: number) => `4G/5G on ${p}% of the route`,
    g5Share: (p: number) => `5G on ${p}%`,
    longest: (km: number) => (km ? `longest dead zone ${fmt("en", km)} km` : "no dead zone over 500 m"),
    stripH: "Signal along the route",
    stripNote: "Each bar shows the technology available on at least 80% of that stretch, outdoors.",
    tech: ["no signal", "2G only", "4G", "5G", "5G SA"],
    gapsH: "The longest dead zones",
    gapsLede: "Stretches of 500 m or more without 4G or 5G. There is at most 2G (calls, no usable internet) or no signal at all.",
    gap: (g: RouteGap) => `km ${fmt("en", g.from)} to ${fmt("en", g.to)}: ${fmt("en", g.km)} km`,
    deadShare: (p: number) => (p >= 50 ? `${p}% of it with no signal at all` : ""),
    noGaps: "No dead zone over 500 m.",
    pickH: (net: string) => `For commuters on this route: plans on the ${net} network`,
    pickLede: "The network with the most 4G and 5G along the route. For your plan, signal at home and at work matters too.",
    checkCta: "Check home and work",
    alsoH: "More routes",
    citiesH: "Coverage at the end points",
    outagesH: "Current outages",
    method: (step: number) => `Evaluated every ${step} m along the route. Coverage is calculated for outdoors.`,
    inTrain: "Inside a train, signal is usually weaker than outdoors because carriage walls and coated windows dampen it.",
    courseOsm: "Route course: © OpenStreetMap contributors (ODbL), routed with BRouter.",
    courseStops: "Route course simplified as lines between stops, so dead zones may be slightly shifted.",
    sample: "Values shown here are samples, not real data. Real values are computed from Bundesnetzagentur data when the site is published.",
    km: "km",
    stops: "Stops",
    colRoute: "Route",
    faq: "FAQ",
    faqItems: (r: string, kind: RouteKind, best: string, worst: string, longest: string): [string, string][] => [
      [`Which network is best ${kind === "rail" ? "on the train" : "on the Autobahn"} ${r}?`, `According to Bundesnetzagentur data, ${best} has the largest share of 4G or 5G along the route, ${worst} the smallest. ${longest}`],
      [kind === "rail" ? "Why is my signal bad on the ICE even where coverage is good?" : "Why does my signal drop in the car when the map looks fine?",
        kind === "rail"
          ? "The data describe outdoor coverage. Metal carriages and coated windows dampen the signal, and at high speed the phone keeps switching cells. On-board Wi-Fi itself runs over mobile networks, so it hardly helps in dead zones."
          : "The data describe outdoor coverage. The car body dampens the signal a little, and at high speed the phone keeps switching cells."],
      [`Is switching networks worth it just for the ${r} route?`, "If you travel it every day, yes. Check first that the better network also works at home and at work. Discount brands such as fraenk, congstar or Blau use the same networks, often for much less."],
    ],
  },
} satisfies Record<Lang, unknown>;
