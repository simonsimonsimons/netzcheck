// Echte Handytarife Deutschland (SIM-only, ohne Smartphone).
//
// Aktualisieren: Werte in TARIFFS_DE ändern, `checked` auf das Prüfdatum setzen
// und `source` auf die Seite, auf der der Preis steht. Ein Eintrag = ein Tarif.
// Preise inkl. MwSt. Bei Aktionspreisen steht in `price` der Preis, den Neukunden
// zu Beginn zahlen, und in `priceAfter` der Preis nach der Aktion.
// Prepaid-Tarife von Aldi Talk und Lidl Connect rechnen alle 4 Wochen ab
// (`billing: "4weeks"`); für Sortierung und Budget wird daraus ein Monatswert.
//
// Ohne Gewähr: Anbieter ändern Preise oft. Vor dem Livegang einer Seite die
// Quellen kurz prüfen, spätestens alle 4 Wochen.

import type { Plan } from "../markets";

export interface Tariff {
  carrier: "telekom" | "vodafone" | "o2"; // Trägernetz
  brand: string;
  name: string;
  /** Datenvolumen in GB, 0 = unbegrenzt (auch "Unlimited on Demand") */
  gb: number;
  /** Preis in Euro pro Abrechnungszeitraum */
  price: number;
  billing?: "month" | "4weeks";
  /** Preis nach Ablauf eines Aktionsrabatts, pro Monat */
  priceAfter?: number;
  /** 1 = monatlich kündbar bzw. Prepaid ohne Laufzeit */
  termMonths: number;
  fiveG: boolean;
  /** Einmaliger Anschlusspreis in Euro, falls bekannt */
  setupFee?: number;
  /** Kurzer Hinweis, z. B. Aktion oder Drossel */
  note?: string;
  /** Seite, auf der die Angaben geprüft wurden */
  source: string;
  /** Prüfdatum, ISO */
  checked: string;
  /** Tarifseite des Anbieters; Ziel von „Zum Angebot“, solange es keinen Partnerlink gibt */
  url: string;
  /** Partnerlink aus dem Affiliate-Netzwerk, sobald freigeschaltet; hat Vorrang vor `url` */
  affiliateUrl?: string;
}

/** Stand der Recherche, wird auf den Seiten angezeigt. */
export const TARIFFS_DE_CHECKED = "2026-12-17";

const TELEKOM = "https://www.telekom.com/de/newsroom/aktuelles/medieninformationen/2026/01/sorgenfrei-in-den-urlaub";
const FRAENK = "https://www.tariffuxx.de/handytarife/fraenk";
const CONGSTAR = "https://www.simdealz.de/congstar-tarife/";
const VODAFONE = "https://www.vodafone.de/featured/article/vodafone-mobil-mobilfunk-tarife-preis-datenvolumen-uebersicht-156672";
const OTELO = "https://www.tarifly.de/otelo/";
const LIDL = "https://www.lidl.de/c/lidl-connect/s10007727";
const O2 = "https://www.o2online.de/Tarife";
const BLAU = "https://www.handytarifeshop.de/anbieter/blau";
const ALDI = "https://www.simdealz.de/aldi-talk/";
const D = TARIFFS_DE_CHECKED;

// Tarifseiten der Anbieter (geprüft am 17.12.2026)
const LINK = {
  telekom: "https://www.telekom.de/mobilfunk/tarife",
  fraenk: "https://www.fraenk.de/",
  congstar: "https://www.congstar.de/handytarife/",
  // Mobil XL hat keine eigene Seite, sie steht auf der Seite von Mobil M
  vodafone: (t: string) => `https://www.vodafone.de/de/mobilfunk/tarife/vodafone-mobil-${t}`,
  otelo: "https://www.otelo.de/handytarife",
  lidl: "https://www.lidl.de/c/lidl-connect/s10007727",
  o2: "https://www.o2online.de/tarife/",
  blau: "https://www.blau.de/tarife/allnet-flats/",
  aldi: "https://www.alditalk.de/kombi-pakete",
};

export const TARIFFS_DE: Tariff[] = [
  // Telekom-Netz
  { carrier: "telekom", brand: "Telekom", name: "MagentaMobil S", gb: 30, price: 39.95, termMonths: 24, fiveG: true, url: LINK.telekom, source: TELEKOM, checked: D, note: "Tarife seit 4.2.2026, auch als Flex ohne Laufzeit" },
  { carrier: "telekom", brand: "Telekom", name: "MagentaMobil M", gb: 50, price: 49.95, termMonths: 24, fiveG: true, url: LINK.telekom, source: TELEKOM, checked: D },
  { carrier: "telekom", brand: "Telekom", name: "MagentaMobil L", gb: 100, price: 59.95, termMonths: 24, fiveG: true, url: LINK.telekom, source: TELEKOM, checked: D },
  { carrier: "telekom", brand: "Telekom", name: "MagentaMobil XL", gb: 0, price: 84.95, termMonths: 24, fiveG: true, url: LINK.telekom, source: TELEKOM, checked: D },
  { carrier: "telekom", brand: "fraenk", name: "fraenk 25 GB", gb: 25, price: 10.0, termMonths: 1, fiveG: true, url: LINK.fraenk, source: FRAENK, checked: D, note: "nur per App" },
  { carrier: "telekom", brand: "fraenk", name: "fraenk 50 GB", gb: 50, price: 15.0, termMonths: 1, fiveG: true, url: LINK.fraenk, source: FRAENK, checked: D, note: "nur per App" },
  { carrier: "telekom", brand: "congstar", name: "Allnet Flat XS", gb: 15, price: 15.0, termMonths: 1, fiveG: true, setupFee: 35, url: LINK.congstar, source: CONGSTAR, checked: D, note: "Aktionsvolumen bis 28.2.2027, max. 50 Mbit/s" },
  { carrier: "telekom", brand: "congstar", name: "Allnet Flat S", gb: 50, price: 20.0, termMonths: 1, fiveG: true, setupFee: 35, url: LINK.congstar, source: CONGSTAR, checked: D, note: "Aktionsvolumen bis 28.2.2027, max. 50 Mbit/s" },
  { carrier: "telekom", brand: "congstar", name: "Allnet Flat M", gb: 125, price: 25.0, termMonths: 1, fiveG: true, setupFee: 35, url: LINK.congstar, source: CONGSTAR, checked: D, note: "Aktionsvolumen bis 28.2.2027, max. 50 Mbit/s" },
  { carrier: "telekom", brand: "congstar", name: "Allnet Flat L", gb: 200, price: 30.0, termMonths: 1, fiveG: true, setupFee: 35, url: LINK.congstar, source: CONGSTAR, checked: D, note: "Aktionsvolumen bis 28.2.2027, max. 50 Mbit/s" },

  // Vodafone-Netz
  { carrier: "vodafone", brand: "Vodafone", name: "Mobil XS", gb: 15, price: 19.95, priceAfter: 29.95, termMonths: 24, fiveG: true, url: LINK.vodafone("xs"), source: VODAFONE, checked: D, note: "Neukundenrabatt für 24 Monate" },
  { carrier: "vodafone", brand: "Vodafone", name: "Mobil S", gb: 30, price: 29.95, priceAfter: 39.95, termMonths: 24, fiveG: true, url: LINK.vodafone("s"), source: VODAFONE, checked: D, note: "Neukundenrabatt für 24 Monate" },
  { carrier: "vodafone", brand: "Vodafone", name: "Mobil M", gb: 60, price: 34.95, priceAfter: 49.95, termMonths: 24, fiveG: true, url: LINK.vodafone("m"), source: VODAFONE, checked: D, note: "Neukundenrabatt für 24 Monate" },
  { carrier: "vodafone", brand: "Vodafone", name: "Mobil L", gb: 120, price: 41.95, priceAfter: 59.95, termMonths: 24, fiveG: true, url: LINK.vodafone("l"), source: VODAFONE, checked: D, note: "Neukundenrabatt für 24 Monate" },
  { carrier: "vodafone", brand: "Vodafone", name: "Mobil XL", gb: 0, price: 55.95, priceAfter: 79.95, termMonths: 24, fiveG: true, url: LINK.vodafone("m"), source: VODAFONE, checked: D, note: "Neukundenrabatt für 24 Monate" },
  { carrier: "vodafone", brand: "otelo", name: "Allnet-Flat Go", gb: 15, price: 14.99, termMonths: 24, fiveG: false, url: LINK.otelo, source: OTELO, checked: D, note: "nur LTE" },
  { carrier: "vodafone", brand: "otelo", name: "Allnet-Flat Classic", gb: 50, price: 19.99, termMonths: 24, fiveG: true, url: LINK.otelo, source: OTELO, checked: D },
  { carrier: "vodafone", brand: "otelo", name: "Allnet-Flat Classic Plus", gb: 100, price: 24.99, termMonths: 24, fiveG: true, url: LINK.otelo, source: OTELO, checked: D },
  { carrier: "vodafone", brand: "otelo", name: "Allnet-Flat Max", gb: 0, price: 29.99, termMonths: 24, fiveG: true, setupFee: 39.99, url: LINK.otelo, source: OTELO, checked: D, note: "Unlimited on Demand: nach dem Inklusivvolumen 1 GB kostenlos nachbuchen" },
  { carrier: "vodafone", brand: "otelo", name: "Unlimited Allnet-Flat Flex", gb: 0, price: 17.99, termMonths: 1, fiveG: true, url: LINK.otelo, source: OTELO, checked: D, note: "Unlimited on Demand: nach 30 GB 1 GB kostenlos nachbuchen" },
  { carrier: "vodafone", brand: "Lidl Connect", name: "Smart S", gb: 25, price: 8.99, billing: "4weeks", termMonths: 1, fiveG: true, url: LINK.lidl, source: LIDL, checked: D, note: "Prepaid" },
  { carrier: "vodafone", brand: "Lidl Connect", name: "Smart M", gb: 50, price: 13.99, billing: "4weeks", termMonths: 1, fiveG: true, url: LINK.lidl, source: LIDL, checked: D, note: "Prepaid" },
  { carrier: "vodafone", brand: "Lidl Connect", name: "Smart L", gb: 100, price: 18.99, billing: "4weeks", termMonths: 1, fiveG: true, url: LINK.lidl, source: LIDL, checked: D, note: "Prepaid" },

  // O2-Netz (Telefónica)
  { carrier: "o2", brand: "O2", name: "Mobile S", gb: 15, price: 19.99, termMonths: 1, fiveG: true, url: LINK.o2, source: O2, checked: D },
  { carrier: "o2", brand: "O2", name: "Mobile M", gb: 50, price: 20.99, priceAfter: 29.99, termMonths: 24, fiveG: true, url: LINK.o2, source: O2, checked: D, note: "Unlimited on Demand ab 50 GB" },
  { carrier: "o2", brand: "O2", name: "Mobile L", gb: 150, price: 24.49, priceAfter: 34.99, termMonths: 24, fiveG: true, url: LINK.o2, source: O2, checked: D },
  { carrier: "o2", brand: "O2", name: "Mobile Unlimited M", gb: 0, price: 27.99, priceAfter: 39.99, termMonths: 24, fiveG: true, url: LINK.o2, source: O2, checked: D, note: "max. 100 Mbit/s" },
  { carrier: "o2", brand: "O2", name: "Mobile Unlimited L", gb: 0, price: 41.99, priceAfter: 59.99, termMonths: 24, fiveG: true, url: LINK.o2, source: O2, checked: D },
  { carrier: "o2", brand: "Blau", name: "Allnet S", gb: 20, price: 6.99, termMonths: 24, fiveG: true, url: LINK.blau, source: BLAU, checked: D, note: "max. 50 Mbit/s" },
  { carrier: "o2", brand: "Blau", name: "Allnet M", gb: 40, price: 8.99, termMonths: 24, fiveG: true, url: LINK.blau, source: BLAU, checked: D, note: "max. 50 Mbit/s" },
  { carrier: "o2", brand: "Blau", name: "Allnet L", gb: 60, price: 9.99, termMonths: 24, fiveG: true, url: LINK.blau, source: BLAU, checked: D, note: "max. 50 Mbit/s" },
  { carrier: "o2", brand: "Blau", name: "Allnet XL", gb: 80, price: 14.99, termMonths: 24, fiveG: true, url: LINK.blau, source: BLAU, checked: D, note: "max. 50 Mbit/s" },
  { carrier: "o2", brand: "Aldi Talk", name: "Kombi-Paket S", gb: 25, price: 8.99, billing: "4weeks", termMonths: 1, fiveG: true, url: LINK.aldi, source: ALDI, checked: D, note: "Prepaid" },
  { carrier: "o2", brand: "Aldi Talk", name: "Kombi-Paket M", gb: 50, price: 13.99, billing: "4weeks", termMonths: 1, fiveG: true, url: LINK.aldi, source: ALDI, checked: D, note: "Prepaid" },
  { carrier: "o2", brand: "Aldi Talk", name: "Kombi-Paket L", gb: 100, price: 18.99, billing: "4weeks", termMonths: 1, fiveG: true, url: LINK.aldi, source: ALDI, checked: D, note: "Prepaid" },
];

/** 13 Abrechnungen à 4 Wochen pro Jahr, auf den Monat umgerechnet. */
const toMonthly = (t: Tariff) => (t.billing === "4weeks" ? Math.round(((t.price * 13) / 12) * 100) / 100 : t.price);

export const PLANS_DE: Plan[] = TARIFFS_DE.map((t) => ({
  carrier: t.carrier,
  brand: t.brand,
  name: t.name,
  gb: t.gb,
  price: toMonthly(t),
  listPrice: t.price,
  billing: t.billing ?? "month",
  priceAfter: t.priceAfter,
  termMonths: t.termMonths,
  fiveG: t.fiveG,
  note: t.note,
  checked: t.checked,
  url: t.url,
  affiliateUrl: t.affiliateUrl,
}));
