// Texts for the Ortsseiten (src/lib/places.ts). German only for now: people search
// "Netzabdeckung <Ort>" in German, and Pages has a file limit.
const n1 = (v: number) => new Intl.NumberFormat("de-DE", { maximumFractionDigits: 1 }).format(v);

export const PLACE_TEXT = {
  pct: (v: number) => `${n1(v)} %`,
  title: (o: string, best: string) => `Netzabdeckung ${o}: Funklöcher & bestes Netz (${best}) | Netzcheck`,
  h1: (o: string) => `Netzabdeckung in ${o}`,
  desc: (o: string, kreis: string, best: string, white: string) =>
    `Welches Handynetz ist in ${o} (${kreis}) am besten? ${best} liegt vorn, auf ${white} der Fläche hat kein Netz 4G. Telekom, Vodafone und O2 im Vergleich, mit passenden Tarifen.`,
  lede: (o: string, bez: string, land: string, km2: number, ewz?: string) =>
    `${bez} ${o}, ${land}: ${km2.toLocaleString("de-DE")} km²${ewz ? `, ${ewz} Einwohner` : ""}. Wir haben jede 100-m-Zelle der Gemeindefläche ausgewertet.`,
  rankLine: (rank: number, of: number, land: string) => `Platz ${rank} von ${of} Orten in ${land} (Platz 1 = wenigste Funklöcher)`,
  nets: "Netze im Vergleich",
  share: (g4: number, g5: number) => `4G auf ${g4} %, 5G auf ${g5} % der Fläche`,
  estimate: "Welches Netz welche Zelle versorgt, ist geschätzt (siehe Hinweis unten).",
  official: "Amtliche Zahlen für die Fläche",
  fIndex: "Ein Netz hat im Schnitt kein 4G",
  fWhite: "Kein einziges Netz mit 4G",
  fDead: "Gar kein Empfang",
  fMulti: "Zwei oder mehr Netze mit 4G",
  fG5: "Mindestens ein Netz mit 5G",
  kreisCompare: (kreis: string, index: string) => `Zum Vergleich ${kreis}: ein Netz hat im Schnitt auf ${index} der Fläche kein 4G.`,
  street: "Einzelne Straßen können deutlich abweichen, vor allem in Gebäuden. Prüf deine genaue Adresse.",
  plansTitle: (net: string, o: string) => `Günstige Tarife im ${net}-Netz für ${o}`,
  plansLede: (net: string) => `${net} hat hier laut unserer Auswertung die beste Abdeckung. Diese Tarife nutzen das ${net}-Netz, auch von Discountern.`,
  secondTitle: "Zweit-SIM als Absicherung",
  secondText: (multi: string) => `Auf ${multi} der Fläche haben mindestens zwei Netze 4G. Eine günstige Zweit-SIM im zweitbesten Netz hilft bei Funklöchern und Störungen.`,
  faq: (o: string, best: string, bestG4: number, second: string, white: string, dead: string, index: string, plan: string, price: string, stand: string): [string, string][] => [
    [`Welches Handynetz ist in ${o} am besten?`, `Nach unserer Auswertung der Daten der Bundesnetzagentur hat ${best} in ${o} die beste Abdeckung (4G auf ${bestG4} % der Fläche), gefolgt von ${second}. Welches Netz welche Zelle versorgt, ist geschätzt; prüfe deine Adresse im Standort-Check.`],
    [`Gibt es in ${o} Funklöcher?`, `Auf ${white} der Gemeindefläche hat kein Netz 4G, auf ${dead} gibt es gar keinen Empfang. Ein einzelnes der drei großen Netze hat im Schnitt auf ${index} der Fläche kein 4G.`],
    [`Welcher günstige Tarif funktioniert in ${o}?`, `Im ${best}-Netz ist ${plan} für ${price} im Monat derzeit am günstigsten. Discounter nutzen dasselbe Netz wie der Netzbetreiber.`],
    [`Wie aktuell sind die Werte für ${o}?`, `Datenstand ${stand}, gemessen im Freien im 100-m-Raster. Die Bundesnetzagentur aktualisiert die Daten zweimal im Jahr.`],
  ],
  sameKreis: (k: string) => `Weitere Orte in ${k}`,
  toKreis: (k: string) => `Funklöcher in ${k} (Funkloch-Atlas)`,
  outageLink: (net: string) => `Aktuelle ${net}-Störungen`,
  boundary: (name: string, attribution: string) => `Gemeindegrenzen: ${name}, ${attribution}.`,
  indexTitle: "Netzabdeckung nach Ort: alle Städte und Gemeinden | Netzcheck",
  indexH1: "Netzabdeckung in deinem Ort",
  indexDesc: (n: number) => `Netzabdeckung und Funklöcher für ${n.toLocaleString("de-DE")} Städte und Gemeinden in Deutschland: bestes Netz, Fläche ohne 4G und passende Tarife je Ort.`,
  indexLede: (n: number, min?: number) =>
    `${n.toLocaleString("de-DE")} Orte${min ? ` ab ${min.toLocaleString("de-DE")} Einwohnern` : ""}, nach Bundesland. Für deine genaue Adresse nutze den Standort-Check.`,
  bigCities: "Große Städte",
};
