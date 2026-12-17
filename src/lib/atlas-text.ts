// Texts for the Funkloch-Atlas. Kept apart from i18n.ts like the coverage texts.
import type { Lang } from "../data/markets";

const n1 = (v: number, lang: Lang) => new Intl.NumberFormat(lang === "de" ? "de-DE" : "en-GB", { maximumFractionDigits: 1 }).format(v);

export const ATLAS_TEXT = {
  de: {
    pct: (v: number) => `${n1(v, "de")} %`,
    indexTitle: (y: number) => `Funkloch-Atlas ${y}: Die Landkreise mit den meisten Funklöchern | Netzcheck`,
    indexH1: (y: number) => `Funkloch-Atlas Deutschland ${y}`,
    indexDesc: (n: number) =>
      `Wo ist das Handynetz am schlechtesten? Alle ${n} Landkreise und kreisfreien Städte im Ranking: Fläche ohne 4G bei Telekom, Vodafone und O2.`,
    indexLede: "Wie viel Fläche hat in deinem Kreis kein 4G? Wir haben die amtlichen Abdeckungsdaten für jeden der rund 400 Kreise ausgewertet, Netz für Netz.",
    worst: "Meiste Funklöcher",
    best: "Wenigste Funklöcher",
    nationwide: "Im Schnitt ohne 4G",
    thRank: "Platz",
    thDistrict: "Kreis",
    thLand: "Bundesland",
    thIndex: "Funkloch-Anteil",
    thWhite: "Kein Netz mit 4G",
    noFourG: (net: string) => `${net} ohne 4G`,
    filterLand: "Bundesland",
    allLaender: "Alle Bundesländer",
    method: "So rechnen wir",
    methodText: (km: number) =>
      `Grundlage sind die 100-m-Rasterdaten des Mobilfunk-Monitorings der Bundesnetzagentur (im Freien). Jede Rasterzelle zählt zu dem Kreis, in dem ihr Mittelpunkt liegt, insgesamt ${km.toLocaleString("de-DE")} km² Landfläche. Funkloch-Anteil heißt: Anteil der Fläche ohne 4G oder 5G, gemittelt über Telekom, Vodafone und O2. Platz 1 hat die meisten Funklöcher. „Kein Netz mit 4G“ sind Flächen, auf denen kein einziges Netz 4G hat.`,
    press: "Für Redaktionen",
    pressText: "Die Tabelle steht als CSV zum Download bereit. Bei Verwendung bitte nennen: Netzcheck (funkloch-check.de) auf Basis von Daten der Bundesnetzagentur und des BKG.",
    csv: "Tabelle als CSV herunterladen",
    boundary: (name: string, attribution: string) => `Kreisgrenzen: ${name}, ${attribution}.`,
    districtTitle: (name: string) => `Funklöcher ${name}: Welches Handynetz ist am besten? | Netzcheck`,
    districtH1: (name: string) => `Funklöcher in ${name}`,
    districtDesc: (name: string, best: string, bestPct: string) =>
      `Wie gut ist das Handynetz in ${name}? ${best} hat 4G auf ${bestPct} der Fläche. Alle Netze im Vergleich, mit Platz im Funkloch-Atlas.`,
    rankLine: (rank: number, of: number) => `Platz ${rank} von ${of} im Funkloch-Atlas (Platz 1 = meiste Funklöcher)`,
    areaLine: (land: string, km2: number) => `${land}, ${km2.toLocaleString("de-DE")} km²`,
    netShare: (g4: string, g5: string) => `4G oder besser auf ${g4} der Fläche, 5G auf ${g5}`,
    bestHere: (net: string) => `Bestes Netz hier: ${net}`,
    dualTitle: "Mit Zweit-SIM fast lückenlos",
    dualText: (a: string, b: string, pct: string, single: string) =>
      `Wer ${a} und ${b} kombiniert, zum Beispiel mit einer günstigen Zweit-SIM, hat nur noch auf ${pct} der Fläche kein 4G. Mit ${a} allein sind es ${single}.`,
    plansOn: (net: string) => `Tarife im ${net}-Netz`,
    sameLand: (land: string) => `Weitere Kreise in ${land}`,
    toAtlas: "Zum ganzen Funkloch-Atlas",
    streetNote: "Werte gelten für die Fläche des Kreises. An deiner Straße kann es anders aussehen, prüf deshalb deine Adressen.",
    faq: (name: string, best: string, bestPct: string, worst: string, worstPct: string): [string, string][] => [
      [`Welches Handynetz ist in ${name} am besten?`, `Nach den Daten der Bundesnetzagentur hat ${best} in ${name} die größte 4G-Abdeckung, auf ${bestPct} der Fläche. Für einzelne Adressen lohnt sich der Standort-Check.`],
      [`Wo gibt es in ${name} die meisten Funklöcher?`, `Am meisten Fläche ohne 4G hat ${worst}, nämlich ${worstPct}. Funklöcher liegen meist in Wäldern, Tälern und dünn besiedelten Randlagen.`],
      [`Was hilft gegen Funklöcher?`, `Ein Netz wählen, das an deinen Orten gut ist, WLAN-Call zu Hause aktivieren oder eine Zweit-SIM in einem anderen Netz nutzen. Die meisten Handys können Dual-SIM oder eSIM.`],
    ],
  },
  en: {
    pct: (v: number) => `${n1(v, "en")}%`,
    indexTitle: (y: number) => `Dead zone atlas ${y}: German districts with the most dead zones | Netzcheck`,
    indexH1: (y: number) => `Dead zone atlas Germany ${y}`,
    indexDesc: (n: number) =>
      `Where is mobile coverage worst in Germany? All ${n} districts ranked by area without 4G on Telekom, Vodafone and O2.`,
    indexLede: "How much of your district has no 4G? We analysed the official coverage data for each of Germany's roughly 400 districts, network by network.",
    worst: "Most dead zones",
    best: "Fewest dead zones",
    nationwide: "Average without 4G",
    thRank: "Rank",
    thDistrict: "District",
    thLand: "State",
    thIndex: "Dead zone share",
    thWhite: "No 4G on any network",
    noFourG: (net: string) => `${net} no 4G`,
    filterLand: "State",
    allLaender: "All states",
    method: "How we calculate",
    methodText: (km: number) =>
      `We use the Bundesnetzagentur's 100 m grid coverage data (outdoors). Each grid cell counts for the district its centre lies in, ${km.toLocaleString("en-GB")} km² of land in total. Dead zone share is the share of the area without 4G or 5G, averaged over Telekom, Vodafone and O2. Rank 1 has the most dead zones. "No 4G on any network" is the area where not a single network has 4G.`,
    press: "For journalists",
    pressText: "The table is available as a CSV download. Please credit: Netzcheck (funkloch-check.de), based on data from the Bundesnetzagentur and BKG.",
    csv: "Download the table as CSV",
    boundary: (name: string, attribution: string) => `District boundaries: ${name}, ${attribution}.`,
    districtTitle: (name: string) => `Dead zones in ${name}: which mobile network is best? | Netzcheck`,
    districtH1: (name: string) => `Dead zones in ${name}`,
    districtDesc: (name: string, best: string, bestPct: string) =>
      `How good is mobile coverage in ${name}? ${best} has 4G on ${bestPct} of the area. All networks compared, with the district's rank in the dead zone atlas.`,
    rankLine: (rank: number, of: number) => `Rank ${rank} of ${of} in the dead zone atlas (rank 1 = most dead zones)`,
    areaLine: (land: string, km2: number) => `${land}, ${km2.toLocaleString("en-GB")} km²`,
    netShare: (g4: string, g5: string) => `4G or better on ${g4} of the area, 5G on ${g5}`,
    bestHere: (net: string) => `Best network here: ${net}`,
    dualTitle: "Almost no gaps with a second SIM",
    dualText: (a: string, b: string, pct: string, single: string) =>
      `Combining ${a} and ${b}, for example with a cheap second SIM, leaves only ${pct} of the area without 4G. With ${a} alone it is ${single}.`,
    plansOn: (net: string) => `Plans on the ${net} network`,
    sameLand: (land: string) => `More districts in ${land}`,
    toAtlas: "See the full dead zone atlas",
    streetNote: "Figures are for the whole district. Your street can differ, so check your addresses.",
    faq: (name: string, best: string, bestPct: string, worst: string, worstPct: string): [string, string][] => [
      [`Which mobile network is best in ${name}?`, `According to Bundesnetzagentur data, ${best} has the widest 4G coverage in ${name}, on ${bestPct} of the area. For specific addresses, use the location check.`],
      [`Where are the most dead zones in ${name}?`, `${worst} has the most area without 4G, ${worstPct}. Dead zones are mostly in forests, valleys and sparsely populated outskirts.`],
      [`What helps against dead zones?`, `Pick a network that works at your places, turn on Wi-Fi calling at home, or add a second SIM on another network. Most phones support dual SIM or eSIM.`],
    ],
  },
} satisfies Record<Lang, unknown>;
