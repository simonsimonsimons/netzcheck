// Texts for real coverage data and its attribution. Kept apart from i18n.ts so the
// data source can change without touching the main dictionary.
import type { Lang } from "../data/markets";
import type { CoverageMeta } from "./coverage-real";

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
    source: (m: CoverageMeta) => `Abdeckungsdaten: ${m.source.de}, Datenstand ${monthYear(m.stand, "de")}. Eigene Aufbereitung.`,
    licenseLabel: "Lizenz",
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
    source: (m: CoverageMeta) => `Coverage data: ${m.source.en}, as of ${monthYear(m.stand, "en")}. Processed by Netzcheck.`,
    licenseLabel: "Licence",
  },
} satisfies Record<Lang, unknown>;
