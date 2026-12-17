// Familien- und Zusatzkarten in Deutschland (Stand 17.12.2026).
//
// Ein Eintrag = ein Angebot, mit dem mehrere Personen unter einem Hauptvertrag
// telefonieren. Der Hauptvertrag kommt aus TARIFFS_DE (gleiche Marke, Name in `mains`),
// jede weitere Person bekommt eine Zusatzkarte.
//
// Zwei Arten von Zusatzkarten:
//  - "same": Karte bekommt das Datenvolumen des Hauptvertrags (Telekom, Vodafone).
//    Preis für die erste Karte (`first`) und für jede weitere (`further`).
//  - "own": Karte ist ein eigener Tarif zum Partnerpreis (congstar, O2).
//
// Aktualisieren: Preise auf der Quelle prüfen, `checked` setzen. Nur belegte
// Angaben eintragen. Ohne Gewähr, Anbieter ändern Familienpreise oft.

import { TARIFFS_DE_CHECKED } from "./de";

export interface FamilyCardOption {
  name: string;
  /** Datenvolumen in GB, 0 = unbegrenzt */
  gb: number;
  price: number;
}

export interface FamilyOffer {
  carrier: "telekom" | "vodafone" | "o2";
  brand: string;
  /** Name des Angebots, z. B. "PlusKarten" */
  cardName: string;
  /** Tarifnamen aus TARIFFS_DE (gleiche Marke), die als Hauptvertrag zählen */
  mains: string[];
  cards:
    | { kind: "same"; first: number; further: number }
    | { kind: "own"; options: FamilyCardOption[] };
  /** Preis einer Kinderkarte (6 bis 17 Jahre), falls es eine gibt */
  kids?: { price: number; gb?: number };
  /** Wie viele Zusatzkarten höchstens an einem Hauptvertrag hängen */
  maxCards: number;
  /** Ab diesem Hauptvertrag (Name) haben alle Karten unbegrenztes Datenvolumen */
  unlimitedFrom?: string[];
  setupFeePerCard?: number;
  note: string;
  source: string;
  checked: string;
  affiliateUrl?: string;
}

const D = TARIFFS_DE_CHECKED;

export const FAMILY_DE: FamilyOffer[] = [
  {
    carrier: "telekom",
    brand: "Telekom",
    cardName: "PlusKarten",
    mains: ["MagentaMobil S", "MagentaMobil M", "MagentaMobil L", "MagentaMobil XL"],
    cards: { kind: "same", first: 19.95, further: 14.95 },
    kids: { price: 9.95 },
    maxCards: 10,
    unlimitedFrom: ["MagentaMobil M", "MagentaMobil L", "MagentaMobil XL"],
    setupFeePerCard: 39.95,
    note: "PlusKarte 19,95 €, jede weitere PlusKarte+ 14,95 €, Kids & Teens 9,95 €. Ab MagentaMobil M mit einer PlusKarte unbegrenztes Datenvolumen für alle Karten.",
    source: "https://www.telekom.com/de/newsroom/aktuelles/erklaerstuecke/2026/03/unsere-angebote-fuer-zusatzkarten",
    checked: D,
  },
  {
    carrier: "vodafone",
    brand: "Vodafone",
    cardName: "Zusatzkarten",
    mains: ["Mobil XS", "Mobil S", "Mobil M", "Mobil L"],
    cards: { kind: "same", first: 19.95, further: 14.95 },
    kids: { price: 9.95 },
    maxCards: 10,
    note: "Seit 9.12.2026: Zusatzkarte 19,95 €, jede weitere Zusatzkarte Plus 14,95 €, Kids 9,95 €. Jede Karte bekommt das volle Datenvolumen des Hauptvertrags. Anschlusspreis online erstattet.",
    source: "https://www.vodafone.de/featured/article/mobilfunk-tarife-fuer-familien-das-sind-die-besten-angebote-fuer-dich-und-deine-liebsten-178036",
    checked: D,
  },
  {
    carrier: "telekom",
    brand: "congstar",
    cardName: "Partnerkarten",
    mains: ["Allnet Flat XS", "Allnet Flat S", "Allnet Flat M", "Allnet Flat L"],
    cards: {
      kind: "own",
      options: [
        { name: "Allnet Flat XS", gb: 15, price: 12 },
        { name: "Allnet Flat S", gb: 50, price: 13 },
        { name: "Allnet Flat M", gb: 125, price: 15 },
        { name: "Allnet Flat L", gb: 200, price: 19 },
      ],
    },
    maxCards: 4,
    note: "Partnerkarten mit eigenem Tarif zum Partnerpreis, bis zu 4 Karten pro Kundennummer.",
    source: "https://www.congstar.de/meincongstar/angebote/partnerkarte/",
    checked: D,
  },
  {
    carrier: "o2",
    brand: "O2",
    cardName: "Partnerkarten",
    mains: ["Mobile S", "Mobile M", "Mobile L", "Mobile Unlimited M", "Mobile Unlimited L"],
    cards: {
      kind: "own",
      options: [
        { name: "Mobile S", gb: 15, price: 9.99 },
        { name: "Mobile L", gb: 150, price: 19.99 },
        { name: "Mobile Unlimited L", gb: 0, price: 34.99 },
      ],
    },
    maxCards: 4,
    note: "Partnerkarten mit Kombi-Vorteil, bis zu 4 Karten. Preise laut Vergleichsportal, vor dem Bewerben auf o2online.de prüfen.",
    source: "https://www.simdealz.de/partnerkarten-infos-und-angebote/",
    checked: D,
  },
];
