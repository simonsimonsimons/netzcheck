// Texts and URLs for the moving check (/de-de/umzug/) and the embeddable widget.
// Kept apart from i18n.ts so this feature can change without touching the main dictionary.
import type { Lang } from "../data/markets";
import { parseLocale, type Locale } from "./i18n";

export const MOVE_SEG = { de: "umzug", en: "moving" } as const;

export const movePath = {
  page: (loc: Locale) => `/${loc}/${MOVE_SEG[parseLocale(loc).lang]}/`,
  widget: (loc: Locale) => `/${loc}/${MOVE_SEG[parseLocale(loc).lang]}/widget/`,
};

/** Address-independent page the iframe loads; parameters come in the query string. */
export const EMBED_PATH = "/embed/";
export const EMBED_SCRIPT = "/embed.js";

export const MOVE_TEXT = {
  de: {
    nav: "Vor dem Umzug Netz prüfen",
    title: (c: string) => `Umzug: Netzabdeckung an der neuen Adresse prüfen (${c}) | Netzcheck`,
    desc: (c: string) =>
      `Vor dem Umzug prüfen, ob Telekom, Vodafone oder O2 an der neuen Wohnung Empfang haben. Kostenlos, adressgenau, mit passendem Tarif für ${c}.`,
    h1: "Vor dem Umzug Netz prüfen",
    lede: "Gib die neue Adresse ein und sieh sofort, welches Netz dort funkt. So merkst du vor dem Einzug, ob dein Handyvertrag mitkommen kann.",
    newAddr: "Neue Adresse",
    myNet: "Mein Netz bisher",
    unknownNet: "weiß nicht",
    go: "Netz prüfen",
    empty: "Gib die neue Adresse ein, um den Empfang aller Netze dort zu sehen.",
    verdictKeep: (n: string) => `Dein Netz ${n} ist an der neuen Adresse gut. Du kannst deinen Vertrag behalten.`,
    verdictSwitch: (n: string, best: string) => `${n} ist an der neuen Adresse schwach. ${best} ist dort deutlich besser.`,
    verdictBest: (best: string) => `An der neuen Adresse hat ${best} den besten Empfang.`,
    plansFor: (n: string) => `Günstige Tarife im ${n}-Netz`,
    allPlans: (n: string) => `Alle Tarife im ${n}-Netz`,
    fullCheck: "Zuhause und Arbeit zusammen prüfen",
    widgetCta: "Widget für Exposé oder Website",
    widgetTeaserH: "Für Makler, Vermieter und Coworking-Spaces",
    widgetTeaser: "Zeig Interessenten die Netzqualität direkt im Exposé, in der Ferienwohnungs-Anzeige oder auf deiner Website. Kostenlos, ohne Cookies, in zwei Minuten eingebunden.",
    checklistH: "Handy und Internet: Checkliste zum Umzug",
    checklist: [
      ["Netz an der neuen Adresse prüfen", "Am besten vor der Unterschrift unter den Mietvertrag. Ein Funkloch in der Wohnung merkst du sonst erst beim Einzug."],
      ["Empfang in der Wohnung testen", "Unsere Daten gelten für draußen. Bei der Besichtigung kurz telefonieren oder einen Speedtest machen, vor allem im Keller- oder Erdgeschoss."],
      ["Vertragslaufzeit nachsehen", "Ist dein Netz am neuen Ort schwach, lohnt der Wechsel. Monatlich kündbare Tarife machen das einfach."],
      ["Neue Adresse beim Anbieter melden", "Für Rechnung und SIM-Versand. Bei Festnetz und DSL gelten eigene Regeln zum Umzug."],
      ["WLAN-Call einschalten", "Bis alles läuft, hilft Telefonieren über WLAN in Räumen mit schwachem Empfang."],
    ] as [string, string][],
    faqH: "Häufige Fragen zum Umzug",
    faq: [
      ["Kann ich meinen Handyvertrag kündigen, wenn am neuen Wohnort kein Netz ist?", "Ein Umzug allein ist bei Mobilfunk meist kein Kündigungsgrund, anders als bei DSL. Ist die Versorgung aber dauerhaft erheblich schlechter als vereinbart, kann ein Sonderkündigungsrecht bestehen. Dokumentiere Ausfälle mit Datum und Ort."],
      ["Wie genau ist die Abdeckung an einer Adresse?", "Wir nutzen ein 100-Meter-Raster und rechnen das Umfeld von 500 Metern mit ein. Gebäude, Keller und dicke Wände können den Empfang drinnen schwächen."],
      ["Welches Netz ist das beste?", "Das hängt stark vom Ort ab. In Städten sind alle Netze meist gut, auf dem Land und in Neubaugebieten gibt es große Unterschiede zwischen den Straßen."],
    ] as [string, string][],
  },
  en: {
    nav: "Check signal before you move",
    title: (c: string) => `Moving: check mobile coverage at your new address (${c}) | Netzcheck`,
    desc: (c: string) =>
      `Before you move, check which mobile network has signal at your new home. Free, address-level, with the matching plan for ${c}.`,
    h1: "Check the signal before you move",
    lede: "Enter your new address and see right away which network works there. You will know before moving in whether your plan can come with you.",
    newAddr: "New address",
    myNet: "My current network",
    unknownNet: "not sure",
    go: "Check signal",
    empty: "Enter the new address to see the signal of every network there.",
    verdictKeep: (n: string) => `${n} works well at your new address. You can keep your plan.`,
    verdictSwitch: (n: string, best: string) => `${n} is weak at your new address. ${best} is clearly better there.`,
    verdictBest: (best: string) => `${best} has the best signal at your new address.`,
    plansFor: (n: string) => `Cheap plans on the ${n} network`,
    allPlans: (n: string) => `All plans on the ${n} network`,
    fullCheck: "Check home and work together",
    widgetCta: "Widget for listings or websites",
    widgetTeaserH: "For estate agents, landlords and coworking spaces",
    widgetTeaser: "Show prospects the mobile signal right in your listing, holiday rental ad or website. Free, no cookies, set up in two minutes.",
    checklistH: "Phone and internet: moving checklist",
    checklist: [
      ["Check the network at the new address", "Ideally before signing the lease. Otherwise you only notice a dead spot when you move in."],
      ["Test the signal indoors", "Our data is for outdoors. Make a call or run a speed test during the viewing, especially in basements and ground floors."],
      ["Look up your contract term", "If your network is weak at the new place, switching pays off. Monthly plans make that easy."],
      ["Tell your provider your new address", "For bills and SIM delivery. Home internet has its own moving rules."],
      ["Turn on Wi-Fi calling", "Until everything is set up, calling over Wi-Fi helps in rooms with weak signal."],
    ] as [string, string][],
    faqH: "Moving FAQ",
    faq: [
      ["Can I cancel my mobile contract if there is no signal at my new home?", "Moving alone is usually not a reason to cancel a mobile plan. If the service is permanently and significantly worse than agreed, you may have a special right to cancel. Keep a log of outages with date and place."],
      ["How accurate is coverage for one address?", "We use a 100 metre grid and include the surrounding 500 metres. Buildings, basements and thick walls can weaken the signal indoors."],
      ["Which network is best?", "It depends a lot on the place. In cities all networks are usually good; in the countryside and in new housing areas streets can differ a lot."],
    ] as [string, string][],
  },
} satisfies Record<Lang, unknown>;

export const WIDGET_TEXT = {
  de: {
    title: (c: string) => `Netzqualität-Widget für Exposés und Websites (${c}) | Netzcheck`,
    desc: "Kostenloses Widget „Netzqualität an dieser Adresse“ für Makler-Exposés, Ferienwohnungen und Coworking-Spaces. Ohne Cookies, in zwei Minuten eingebunden.",
    h1: "Netzqualität an deiner Adresse zeigen",
    lede: "Ein kleines Widget für Exposés, Ferienwohnungen, Hotels und Coworking-Spaces: Es zeigt Interessenten, welches Handynetz an deiner Adresse gut funktioniert.",
    addr: "Adresse des Objekts",
    lang: "Sprache",
    theme: "Farbe",
    light: "Hell",
    dark: "Dunkel",
    preview: "Vorschau",
    previewEmpty: "Wähle eine Adresse aus der Vorschlagsliste, dann erscheint hier die Vorschau.",
    codeScript: "Einbettungscode (empfohlen)",
    codeScriptHint: "Passt seine Höhe automatisch an. Funktioniert in den meisten Website-Baukästen über ein HTML-Element.",
    codeIframe: "Nur iframe",
    codeIframeHint: "Für Portale, die keine Skripte erlauben.",
    copy: "Code kopieren",
    copied: "Kopiert",
    rulesH: "Gut zu wissen",
    rules: [
      "Kostenlos, auch gewerblich. Bitte lass den Link unter dem Widget stehen.",
      "Keine Cookies, kein Tracking. Das Widget lädt nur kleine Kartenkacheln von unserem Server.",
      "Die Daten aktualisieren sich von selbst, sobald neue amtliche Abdeckungsdaten erscheinen.",
      "Abdeckung im Freien. Drinnen kann der Empfang schwächer sein.",
    ],
    credit: "Netzabdeckung geprüft mit Netzcheck",
  },
  en: {
    title: (c: string) => `Mobile signal widget for listings and websites (${c}) | Netzcheck`,
    desc: "Free “signal at this address” widget for property listings, holiday rentals and coworking spaces. No cookies, set up in two minutes.",
    h1: "Show the mobile signal at your address",
    lede: "A small widget for property listings, holiday rentals, hotels and coworking spaces. It shows prospects which mobile network works well at your address.",
    addr: "Address of the property",
    lang: "Language",
    theme: "Colour",
    light: "Light",
    dark: "Dark",
    preview: "Preview",
    previewEmpty: "Pick an address from the suggestions and the preview appears here.",
    codeScript: "Embed code (recommended)",
    codeScriptHint: "Adjusts its height automatically. Works in most site builders through an HTML block.",
    codeIframe: "iframe only",
    codeIframeHint: "For portals that do not allow scripts.",
    copy: "Copy code",
    copied: "Copied",
    rulesH: "Good to know",
    rules: [
      "Free, also for commercial use. Please keep the link below the widget.",
      "No cookies, no tracking. The widget only loads small map tiles from our server.",
      "The data updates by itself when new official coverage data is published.",
      "Outdoor coverage. Indoor signal can be weaker.",
    ],
    credit: "Mobile coverage checked with Netzcheck",
  },
} satisfies Record<Lang, unknown>;

/** Texts the widget itself renders, in the language the embedder picked. */
export const EMBED_TEXT = {
  de: { h: "Netzqualität an dieser Adresse", details: "Tarife für diese Adresse", outside: "Für diesen Ort haben wir keine Abdeckungsdaten.", invalid: "Adresse fehlt im Einbettungscode.", sample: "Beispielwerte", outdoor: "im Freien" },
  en: { h: "Mobile signal at this address", details: "Plans for this address", outside: "We have no coverage data for this place.", invalid: "The embed code has no address.", sample: "Sample values", outdoor: "outdoors" },
} satisfies Record<Lang, unknown>;
