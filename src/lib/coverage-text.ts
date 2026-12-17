// Texts for real coverage data and its attribution. Kept apart from i18n.ts so the
// data source can change without touching the main dictionary.
import type { Lang } from "../data/markets";
import type { CoverageMeta } from "./coverage-real";

/** What an attribution line needs; per-operator and network-count datasets both have it. */
export type SourceInfo = Pick<CoverageMeta, "stand" | "source" | "sourceUrl" | "license" | "licenseUrl" | "estimated">;

const monthYear = (stand: string, lang: Lang) => {
  const [y, m] = stand.split("-").map(Number);
  return new Intl.DateTimeFormat(lang === "de" ? "de-DE" : "en-GB", { month: "long", year: "numeric" }).format(new Date(y, m - 1, 1));
};

export const COVERAGE_TEXT = {
  de: {
    tech: ["kein Netz", "nur 2G", "4G", "5G", "5G SA"],
    realNote: "Netzabdeckung aus amtlichen Daten der Bundesnetzagentur. Gerechnet wird für draußen, in Gebäuden kann der Empfang schwächer sein.",
    sampleCoverage: "Die Abdeckung hier ist ein Beispielwert, keine Messung.",
    pick: "Bitte eine Adresse aus der Vorschlagsliste wählen, damit wir sie genau finden.",
    outside: "Für diesen Ort haben wir keine Abdeckungsdaten.",
    loading: "Abdeckung wird geladen …",
    cityShare: (g5: number, g4: number) => `5G auf ${g5} %, 4G oder besser auf ${g4} % der Fläche`,
    cityNote: (km: number) => `Fläche im Umkreis von ${km} km um das Stadtzentrum, im Freien. Einzelne Straßen können abweichen.`,
    source: (m: SourceInfo) => `Abdeckungsdaten: ${m.source.de}, Datenstand ${monthYear(m.stand, "de")}. Eigene Aufbereitung.`,
    licenseLabel: "Lizenz",
    estimated: "geschätzt",
    estimatedLine: "Welches Netz wo funkt, ist geschätzt: Amtlich ist nur, wie viele Netze es an jedem Ort gibt.",
  },
  en: {
    tech: ["no signal", "2G only", "4G", "5G", "5G SA"],
    realNote: "Coverage comes from official Bundesnetzagentur data. It is calculated for outdoors; indoor reception can be weaker.",
    sampleCoverage: "Coverage shown here is a sample value, not real data.",
    pick: "Please choose an address from the suggestions so we can locate it exactly.",
    outside: "We have no coverage data for this place.",
    loading: "Loading coverage …",
    cityShare: (g5: number, g4: number) => `5G on ${g5}%, 4G or better on ${g4}% of the area`,
    cityNote: (km: number) => `Area within ${km} km of the city centre, outdoors. Individual streets can differ.`,
    source: (m: SourceInfo) => `Coverage data: ${m.source.en}, as of ${monthYear(m.stand, "en")}. Processed by Netzcheck.`,
    licenseLabel: "Licence",
    estimated: "estimated",
    estimatedLine: "Which network covers where is estimated: only the number of networks at each place is official.",
  },
} satisfies Record<Lang, unknown>;

/** Texts for the official network counts (coverage-networks.ts). */
export const NETWORKS_TEXT = {
  de: {
    heading: "Amtliche Daten: Netze vor Ort",
    of: (n: number, all: number) => `${n} von ${all}`,
    line: (g4: string, g5: string) => `4G bei ${g4} Netzen, 5G bei ${g5}`,
    dead: "kein Netz (Funkloch)",
    allGood: (all: number) => `An allen deinen Orten haben alle ${all} Netze 4G. Das Netz macht hier kaum einen Unterschied, entscheide nach Preis.`,
    deadAt: (places: string) => `Funkloch bei ${places}: Laut Bundesnetzagentur gibt es dort kein Netz.`,
    partial: (places: string) => `Bei ${places} haben nicht alle Netze 4G. Welche, zeigt die Karte der Bundesnetzagentur.`,
    mapLink: "Karte der Bundesnetzagentur",
    perNetSample: "Der Vergleich je Netz darunter ist noch ein Beispielwert: Die freien Daten nennen nur die Zahl der Netze, nicht welche.",
    city: (s: { g4: { all: number; some: number }; g5: { all: number; some: number }; none: number }, all: number) => {
      const f = (x: number) => x.toLocaleString("de-DE");
      return `4G: alle ${all} Netze auf ${f(s.g4.all)} % der Fläche, mindestens ein Netz auf ${f(s.g4.some)} %. 5G: alle ${all} Netze auf ${f(s.g5.all)} %, mindestens eins auf ${f(s.g5.some)} %. Kein Netz: ${f(s.none)} %.`;
    },
  },
  en: {
    heading: "Official data: networks on site",
    of: (n: number, all: number) => `${n} of ${all}`,
    line: (g4: string, g5: string) => `4G from ${g4} networks, 5G from ${g5}`,
    dead: "no network (dead zone)",
    allGood: (all: number) => `All ${all} networks have 4G at every one of your places. The network hardly matters here, so go by price.`,
    deadAt: (places: string) => `Dead zone at ${places}: according to the Bundesnetzagentur there is no network there.`,
    partial: (places: string) => `At ${places} not every network has 4G. The Bundesnetzagentur map shows which.`,
    mapLink: "Bundesnetzagentur map",
    perNetSample: "The per-network comparison below is still a sample value: the open data only give the number of networks, not which ones.",
    city: (s: { g4: { all: number; some: number }; g5: { all: number; some: number }; none: number }, all: number) =>
      `4G: all ${all} networks on ${s.g4.all}% of the area, at least one on ${s.g4.some}%. 5G: all ${all} on ${s.g5.all}%, at least one on ${s.g5.some}%. No network: ${s.none}%.`,
  },
} satisfies Record<Lang, unknown>;
