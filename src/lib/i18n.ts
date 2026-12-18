import { MARKETS, type CountryCode, type Lang, type Market } from "../data/markets";

// A locale is language + country, e.g. "de-de", "de-at", "en-ch".
// Adding a country = add a market in markets.ts + its locales here.
export const LOCALES = ["de-de", "de-at", "de-ch", "en-de", "en-at", "en-ch"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "de-de";

export function parseLocale(locale: string): { lang: Lang; country: CountryCode; market: Market } {
  const [lang, cc] = locale.split("-");
  const country = cc.toUpperCase() as CountryCode;
  return { lang: lang as Lang, country, market: MARKETS[country] };
}

/** hreflang value, e.g. "de-AT" */
export const hreflang = (locale: Locale) => {
  const [l, c] = locale.split("-");
  return `${l}-${c.toUpperCase()}`;
};

// Translated URL segments, so English pages get English keywords in the path.
export const SEG = {
  outage: { de: "stoerung", en: "outage" },
  coverage: { de: "netzabdeckung", en: "coverage" },
  plans: { de: "tarife", en: "plans" },
  imprint: { de: "impressum", en: "imprint" },
  privacy: { de: "datenschutz", en: "privacy" },
  atlas: { de: "funkloch-atlas", en: "dead-zone-atlas" },
  speedtest: { de: "netztest", en: "speed-test" },
} as const;

export const path = {
  home: (loc: Locale) => `/${loc}/`,
  outages: (loc: Locale) => `/${loc}/${SEG.outage[parseLocale(loc).lang]}/`,
  outage: (loc: Locale, carrier: string, city: string) =>
    `/${loc}/${SEG.outage[parseLocale(loc).lang]}/${carrier}/${city}/`,
  coverage: (loc: Locale, city: string) => `/${loc}/${SEG.coverage[parseLocale(loc).lang]}/${city}/`,
  plans: (loc: Locale, carrier: string) => `/${loc}/${SEG.plans[parseLocale(loc).lang]}/${carrier}/`,
  imprint: (loc: Locale) => `/${loc}/${SEG.imprint[parseLocale(loc).lang]}/`,
  privacy: (loc: Locale) => `/${loc}/${SEG.privacy[parseLocale(loc).lang]}/`,
  atlas: (loc: Locale) => `/${loc}/${SEG.atlas[parseLocale(loc).lang]}/`,
  atlasDistrict: (loc: Locale, slug: string) => `/${loc}/${SEG.atlas[parseLocale(loc).lang]}/${slug}/`,
  speedtest: (loc: Locale) => `/${loc}/${SEG.speedtest[parseLocale(loc).lang]}/`,
};

/** Locales of one language, e.g. all German ones. Legal pages exist per language. */
export const sameLang = (lang: Lang) => LOCALES.filter((l) => l.startsWith(lang));

/** Locales of the same country, used for hreflang alternates. */
export const sameCountry = (loc: Locale) => LOCALES.filter((l) => l.endsWith(loc.slice(-2)));

const de = {
  siteName: "Netzcheck",
  navCheck: "Standorte prüfen",
  navOutages: "Störungen",
  navAtlas: "Funkloch-Atlas",
  sample: "Beispieldaten",
  homeTitle: (c: string) => `Bester Handyvertrag für deine Orte in ${c} | Netzcheck`,
  homeDesc: (c: string) =>
    `Prüfe Netzabdeckung von Telekom, Vodafone, O2 und Discountern an Zuhause, Arbeit und Büro und finde den Handyvertrag, der in ${c} überall Empfang hat.`,
  h1: "Das Netz, das an allen deinen Orten funkt",
  lede: "Gib bis zu drei Adressen ein. Wir bewerten jedes Netz an jedem Ort und empfehlen den Vertrag, der dort wirklich Empfang hat.",
  home: "Zuhause",
  work: "Arbeit",
  office: "Büro",
  dataVol: "Datenvolumen",
  budget: "Budget pro Monat",
  go: "Abdeckung prüfen",
  addrPh: "Straße, Hausnummer, Ort",
  sampleNote: "Abdeckung und Tarife in Österreich und der Schweiz sind derzeit Beispieldaten. Die Adresssuche und die Störungsmeldungen sind echt.",
  net: "Netz",
  overall: "Gesamt",
  plan: "Passender Vertrag",
  bestNet: "Bestes Netz für deine Orte",
  weakAt: "schwach bei",
  noWeak: "überall mindestens gut",
  empty: "Gib eine Adresse ein, um den Empfang aller Netze dort zu sehen.",
  levels: ["schwach", "mäßig", "gut", "sehr gut"],
  perMonth: "/ Monat",
  per4Weeks: "/ 4 Wochen",
  then: "danach",
  pricesChecked: (date: string) => `Preise geprüft am ${date}, ohne Gewähr. Aktionspreise können sich ändern.`,
  unlimited: "unbegrenzt",
  noPlan: "kein Tarif mit genug Volumen",
  overBudget: "über Budget",
  onNet: "im Netz von",
  term: "Mindestlaufzeit",
  months: "Monate",
  none: "keine",
  outagesTitle: (c: string) => `Handy-Störungen ${c} aktuell: Telekom, Vodafone, O2 | Netzcheck`,
  outagesH1: (c: string) => `Aktuelle Netzstörungen in ${c}`,
  outagesDesc: (c: string) =>
    `Aktuelle Mobilfunk-Störungen in ${c} nach Netz und Stadt, mit Tarifen in Netzen, die gerade funktionieren.`,
  outageTitle: (n: string, c: string) => `${n} Störung ${c} heute: aktueller Status & Alternative | Netzcheck`,
  outageH1: (n: string, c: string) => `${n} Störung in ${c}`,
  outageDesc: (n: string, c: string) =>
    `Hat ${n} in ${c} gerade Probleme? Aktueller Status, Meldungen der letzten 24 Stunden und Tarife in Netzen ohne Störung.`,
  statusActive: "Störung gemeldet",
  statusOk: "Keine bekannte Störung",
  reports24: "Meldungen in den letzten 24 Stunden",
  report: "Problem melden",
  reportThanks: "Danke, deine Meldung ist eingegangen.",
  alternatives: (c: string) => `Alternativen ohne Störung in ${c}`,
  otherCities: "Andere Städte",
  otherNets: "Andere Netze in dieser Stadt",
  faq: "Häufige Fragen",
  faqItems: (n: string, c: string): [string, string][] => [
    [`Was tun bei einer ${n} Störung in ${c}?`, `Starte dein Handy neu, prüfe den Flugmodus und ob die Störung hier gemeldet ist. Bei längeren Ausfällen hilft WLAN-Call oder ein Zweit-Tarif in einem anderen Netz.`],
    [`Kann ich wegen häufiger Funklöcher meinen Vertrag kündigen?`, `In Deutschland gibt es bei erheblichen, dauerhaften Abweichungen der Leistung unter Umständen ein Sonderkündigungsrecht. Dokumentiere die Ausfälle mit Datum und Ort.`],
    [`Welches Netz ist in ${c} am besten?`, `Das hängt von der Straße ab. Prüfe deine Adressen mit unserem Standort-Check.`],
  ],
  coverageTitle: (c: string) => `Netzabdeckung ${c}: Telekom, Vodafone & O2 im Vergleich | Netzcheck`,
  coverageH1: (c: string) => `Netzabdeckung in ${c} im Vergleich`,
  coverageDesc: (c: string) => `Welches Handynetz ist in ${c} am besten? Abdeckung pro Netz und passende Tarife, inklusive Discounter.`,
  plansTitle: (n: string) => `Tarife im ${n}-Netz inkl. Discounter | Netzcheck`,
  plansH1: (n: string) => `Handytarife im ${n}-Netz`,
  plansDesc: (n: string) => `Alle Tarife im ${n}-Netz, von ${n} selbst und von Discount-Marken, sortiert nach Preis.`,
  checkCta: "Deine Adressen prüfen",
  coverageNav: "Netzabdeckung nach Stadt",
  plansNav: "Tarife nach Netz",
  allOutagesNav: "Störungen nach Netz und Stadt",
  footer: "Netzcheck ist unabhängig und nicht mit den genannten Netzbetreibern verbunden.",
  imprint: "Impressum",
  privacy: "Datenschutz",
  langName: "Deutsch",
  toOffer: "Zum Angebot",
  recommended: "Unsere Empfehlung für deine Orte",
  monthlyCancel: "monatlich kündbar",
  plansForYou: "Verträge für deine Orte",
  plansForYouLede: "Zuerst die Netze mit dem besten Empfang an deinen Orten, dann nach Preis.",
  normalLevel: "Normales Niveau",
  now: "jetzt",
  hoursAgo: "vor 24 Std.",
  chartLabel: "Meldungen pro Stunde",
  cityScoreNote: "Durchschnitt für die Stadt. Einzelne Straßen können deutlich abweichen.",
  currentNet: "Dein Netz heute",
  currentUnknown: "weiß ich nicht",
  secondSimTitle: "Tipp: Zweit-SIM statt Wechsel",
  // Placeholders {base} {other} {price} {at} {from} {to}, filled in the browser.
  secondSimBody: "Behalte {base} und nimm für {price} eine zweite SIM im {other}-Netz dazu. Dann hast du Empfang auch hier: {at}. Gesamtwert {to} statt {from}.",
  secondSimNote: "Dafür braucht dein Handy Dual-SIM oder eSIM, das können die meisten Geräte der letzten Jahre. Die Zweit-SIM ist monatlich kündbar.",
  secondSimNoteTerm: "Dafür braucht dein Handy Dual-SIM oder eSIM, das können die meisten Geräte der letzten Jahre.",
  adNote: "Anzeige: Wir erhalten eine Provision, wenn du über diese Links einen Vertrag abschließt. Für dich ändert sich der Preis nicht. Die Reihenfolge richtet sich nach Netzqualität und Preis, nicht nach Provision.",
};

type Dict = typeof de;

const en: Dict = {
  siteName: "Netzcheck",
  navCheck: "Check places",
  navOutages: "Outages",
  navAtlas: "Dead zone atlas",
  sample: "Sample data",
  homeTitle: (c) => `Best mobile plan for your places in ${c} | Netzcheck`,
  homeDesc: (c) =>
    `Check network coverage at home, work and office and find the mobile plan that has signal everywhere you go in ${c}.`,
  h1: "The network that works at all your places",
  lede: "Enter up to three addresses. We rate every network at every place and recommend the plan that actually has signal there.",
  home: "Home",
  work: "Work",
  office: "Office",
  dataVol: "Data volume",
  budget: "Monthly budget",
  go: "Check coverage",
  addrPh: "Street, number, city",
  sampleNote: "Coverage and plans in Austria and Switzerland are sample data for now. The address search and outage reports are real.",
  net: "Network",
  overall: "Overall",
  plan: "Matching plan",
  bestNet: "Best network for your places",
  weakAt: "weak at",
  noWeak: "at least good everywhere",
  empty: "Enter an address to see the signal of every network there.",
  levels: ["weak", "fair", "good", "very good"],
  perMonth: "/ month",
  per4Weeks: "/ 4 weeks",
  then: "then",
  pricesChecked: (date) => `Prices checked on ${date}, subject to change. Promotional prices may end.`,
  unlimited: "unlimited",
  noPlan: "no plan with enough data",
  overBudget: "over budget",
  onNet: "on the network of",
  term: "Minimum term",
  months: "months",
  none: "none",
  outagesTitle: (c) => `Mobile network outages in ${c} right now | Netzcheck`,
  outagesH1: (c) => `Current network outages in ${c}`,
  outagesDesc: (c) => `Current mobile outages in ${c} by network and city, with plans on networks that work right now.`,
  outageTitle: (n, c) => `${n} outage ${c} today: live status & alternative | Netzcheck`,
  outageH1: (n, c) => `${n} outage in ${c}`,
  outageDesc: (n, c) =>
    `Is ${n} down in ${c}? Current status, reports from the last 24 hours and plans on networks without an outage.`,
  statusActive: "Outage reported",
  statusOk: "No known outage",
  reports24: "reports in the last 24 hours",
  report: "Report a problem",
  reportThanks: "Thanks, your report was received.",
  alternatives: (c) => `Alternatives without outage in ${c}`,
  otherCities: "Other cities",
  otherNets: "Other networks in this city",
  faq: "FAQ",
  faqItems: (n, c) => [
    [`What to do during a ${n} outage in ${c}?`, `Restart your phone, check airplane mode and whether the outage is reported here. For longer outages, Wi-Fi calling or a second plan on another network helps.`],
    [`Can I cancel my contract because of frequent dead spots?`, `In some countries, significant and lasting performance gaps can give you a special right to cancel. Keep a log of outages with date and place.`],
    [`Which network is best in ${c}?`, `It depends on the street. Check your addresses with our location check.`],
  ],
  coverageTitle: (c) => `Network coverage in ${c} compared | Netzcheck`,
  coverageH1: (c) => `Network coverage in ${c} compared`,
  coverageDesc: (c) => `Which mobile network is best in ${c}? Coverage per network and matching plans, including discount brands.`,
  plansTitle: (n) => `Plans on the ${n} network incl. discount brands | Netzcheck`,
  plansH1: (n) => `Mobile plans on the ${n} network`,
  plansDesc: (n) => `All plans on the ${n} network, from ${n} itself and discount brands, sorted by price.`,
  checkCta: "Check your addresses",
  coverageNav: "Coverage by city",
  plansNav: "Plans by network",
  allOutagesNav: "Outages by network and city",
  footer: "Netzcheck is independent and not affiliated with the carriers named.",
  imprint: "Imprint",
  privacy: "Privacy",
  langName: "English",
  toOffer: "View offer",
  recommended: "Our pick for your places",
  monthlyCancel: "cancel monthly",
  plansForYou: "Plans for your places",
  plansForYouLede: "Networks with the best signal at your places first, then by price.",
  normalLevel: "Normal level",
  now: "now",
  hoursAgo: "24 h ago",
  chartLabel: "Reports per hour",
  cityScoreNote: "City average. Individual streets can differ a lot.",
  currentNet: "Your network today",
  currentUnknown: "not sure",
  secondSimTitle: "Tip: add a second SIM instead of switching",
  secondSimBody: "Keep {base} and add a second SIM on {other} for {price}. You'll have signal here too: {at}. Overall {to} instead of {from}.",
  secondSimNote: "Your phone needs dual SIM or eSIM, which most phones from recent years have. The second SIM can be cancelled monthly.",
  secondSimNoteTerm: "Your phone needs dual SIM or eSIM, which most phones from recent years have.",
  adNote: "Advertising: we earn a commission if you sign up through these links. Your price stays the same. The order is based on network quality and price, not commission.",
};

export const DICT: Record<Lang, Dict> = { de, en };
export const t = (locale: Locale) => DICT[parseLocale(locale).lang];
