// Texts of the outage pages (/de-de/stoerung/<netz>/<stadt>/): report box, what to do next, second SIM.
import type { Lang } from "../data/markets";

const de = {
  lede: "Sieh, ob andere gerade auch Probleme haben, melde deine Störung und bleib über ein anderes Netz erreichbar.",
  reportH: (net: string, city: string) => `Kein ${net}-Netz in ${city}?`,
  reportHint: "Ein Klick, ohne Anmeldung.",
  jump: "Zweit-SIM als Ausweg",
  jumpFrom: (price: string) => `Zweit-SIM als Ausweg, ab ${price}`,
  // Browser: number of reports in the last 24 hours, including the one just sent.
  countOne: "Bisher ist es hier die einzige in 24 Stunden.",
  countMany: "Mit deiner sind es {n} Meldungen in 24 Stunden.",
  nextH: "Was jetzt hilft",
  nextWifi: "Mit WLAN telefonierst du trotzdem: Schalte in den Handy-Einstellungen WLAN-Anrufe (WLAN-Call) ein, falls dein Tarif das kann.",
  nextSim: "Ohne WLAN hilft eine Zweit-SIM in einem anderen Netz.",
  nextSimLink: "Zweit-SIM ansehen",
  nextAlertLink: "Bei Störungen benachrichtigen",
  simH: (net: string) => `Zweit-SIM: erreichbar, auch wenn ${net} ausfällt`,
  simLede: (net: string) =>
    `Behalte deinen Vertrag bei ${net} und nimm eine zweite SIM in einem anderen Netz dazu. Fällt ${net} aus, telefonierst und surfst du darüber weiter, dort allerdings mit einer zweiten Nummer.`,
  simNeeds: "Dafür braucht dein Handy Dual-SIM oder eSIM, das können die meisten Geräte der letzten Jahre. Alle Vorschläge sind ohne lange Laufzeit.",
  netStatus: (net: string) => `${net} hier:`,
  brandsOn: (net: string) => `im Netz von ${net}`,
  search: "Anbieter suchen",
  switchH: (net: string, city: string) => `Lieber ganz wechseln? Alternativen zu ${net} in ${city}`,
};

type Dict = typeof de;

const en: Dict = {
  lede: "See whether others have problems right now, report your outage and stay reachable on another network.",
  reportH: (net, city) => `No ${net} signal in ${city}?`,
  reportHint: "One tap, no sign-up.",
  jump: "Second SIM as a way out",
  jumpFrom: (price) => `Second SIM as a way out, from ${price}`,
  countOne: "So far yours is the only report here in 24 hours.",
  countMany: "Including yours, there are {n} reports in 24 hours.",
  nextH: "What helps now",
  nextWifi: "You can still make calls over Wi-Fi: turn on Wi-Fi calling in your phone's settings, if your plan supports it.",
  nextSim: "Without Wi-Fi, a second SIM on another network helps.",
  nextSimLink: "See second SIMs",
  nextAlertLink: "Notify me about outages",
  simH: (net) => `Second SIM: stay reachable when ${net} is down`,
  simLede: (net) =>
    `Keep your ${net} contract and add a second SIM on another network. If ${net} goes down, you can still call and go online with it, though with a second number.`,
  simNeeds: "Your phone needs dual SIM or eSIM, which most phones from recent years have. None of these suggestions has a long minimum term.",
  netStatus: (net) => `${net} here:`,
  brandsOn: (net) => `on the ${net} network`,
  search: "Find provider",
  switchH: (net, city) => `Rather switch? Alternatives to ${net} in ${city}`,
};

export const outageText = (lang: Lang): Dict => (lang === "de" ? de : en);
