// Texts for outage reports, alert sign-up and contract-end reminders.
// Kept apart from i18n.ts so these features can change without touching the shared dictionary.
import type { Lang } from "../data/markets";
import { parseLocale, type Locale } from "./i18n";

/** Status page after confirming or unsubscribing (noindex). */
export const NOTIFY_SEG = { de: "benachrichtigungen", en: "notifications" } as const;
export const notifyPath = (loc: Locale) => `/${loc}/${NOTIFY_SEG[parseLocale(loc).lang]}/`;

const de = {
  report: "Hier hab ich auch kein Netz",
  reportThanks: "Danke! Deine Meldung zählt jetzt mit.",
  reportDup: "Deine Meldung aus der letzten Stunde zählt schon mit.",
  reportFail: "Das hat nicht geklappt. Bitte versuch es gleich noch mal.",
  liveNote: "Meldungen von Nutzern auf Netzcheck, live.",
  quickH: "Kein Netz? Melde es hier, das hilft allen in deiner Stadt.",
  quickCity: "Stadt",
  sourceNote: (n: number) =>
    `Grundlage sind Meldungen von Nutzern auf Netzcheck („Hier hab ich auch kein Netz“), live und ohne Verzögerung. Eine Störung zeigen wir ab ${n} Meldungen pro Stunde in einer Stadt. Die Netzbetreiber veröffentlichen selbst keine offenen Störungsdaten.`,
  nationwide: (net: string) => `${net}: gehäufte Meldungen aus mehreren Städten in der letzten Stunde, möglicherweise eine landesweite Störung.`,
  waiting: "Noch keine Meldungen. Hast du kein Netz? Ein Klick auf die Stadt und „Hier hab ich auch kein Netz“ hilft allen.",

  alertH: "Benachrichtige mich bei Störungen in meinem Netz",
  alertLede: (net: string) => `Wir melden uns, sobald viele Nutzer eine Störung bei ${net} melden. Kein Newsletter, jederzeit abbestellbar.`,
  scopeCity: (city: string) => `nur in ${city}`,
  scopeAll: (country: string) => `überall in ${country}`,

  remH: "Wann endet deine Mindestlaufzeit?",
  remLede: "Wir erinnern dich sechs und zwei Wochen vorher, mit dem besten Tarif für deine Orte. So verlängert sich dein Vertrag nicht unbemerkt.",
  endLabel: "Ende der Mindestlaufzeit",
  remWithCheck: (net: string) => `Wir merken uns dazu nur das beste Netz an deinen Orten (${net}), Datenvolumen und Budget, nicht deine Adressen.`,
  remNoCheck: "Tipp: Prüfe oben zuerst deine Adressen, dann schicken wir dir den passenden Tarif mit.",

  channel: "Wie?",
  channelPush: "Push-Nachricht in diesem Browser",
  channelEmail: "E-Mail",
  emailLabel: "E-Mail-Adresse",
  emailPh: "name@beispiel.de",
  consent: "Ich möchte diese Nachrichten erhalten. Abmelden kann ich mich jederzeit über den Link in jeder Nachricht.",
  privacyLink: "Datenschutz",
  submitAlert: "Benachrichtigen",
  submitReminder: "Erinnere mich",
  pending: "Fast geschafft: Bitte klick auf den Link in der E-Mail, die wir dir gerade geschickt haben.",
  activeAlert: "Erledigt. Du bekommst eine Nachricht, sobald hier eine Störung gemeldet wird.",
  activeReminder: "Erledigt. Wir erinnern dich rechtzeitig.",
  already: "Das ist schon eingerichtet.",
  pushOff: "Push-Nachrichten in diesem Browser abbestellen",
  pushOffDone: "Abbestellt. Dieser Browser bekommt keine Nachrichten mehr von uns.",
  errors: {
    consent: "Bitte bestätige, dass du die Nachrichten erhalten möchtest.",
    email: "Bitte prüfe die E-Mail-Adresse.",
    date: "Bitte gib ein Datum in der Zukunft an.",
    denied: "Dein Browser blockiert Benachrichtigungen für diese Seite. Du kannst das in den Website-Einstellungen ändern oder E-Mail wählen.",
    unsupported: "Dieser Browser kann keine Push-Nachrichten empfangen. Auf dem iPhone geht das erst, wenn du die Seite zum Home-Bildschirm hinzufügst.",
    rate: "Zu viele Anfragen. Bitte versuch es später noch mal.",
    generic: "Das hat nicht geklappt. Bitte versuch es später noch mal.",
  },
  unavailable: "Benachrichtigungen sind gerade nicht verfügbar.",

  pageTitle: "Benachrichtigungen | Netzcheck",
  pageStates: {
    confirmed: ["Bestätigt", "Danke! Deine E-Mail-Adresse ist bestätigt. Du bekommst ab jetzt die bestellten Nachrichten."],
    unsubscribed: ["Abgemeldet", "Du bist abgemeldet und bekommst diese Nachrichten nicht mehr. Die Daten dazu haben wir gelöscht."],
    invalid: ["Link ungültig", "Dieser Link ist abgelaufen oder wurde schon benutzt. Unbestätigte Anmeldungen löschen wir nach 48 Stunden."],
  },
  back: "Zur Startseite",
};

type Dict = typeof de;

const en: Dict = {
  report: "No signal here either",
  reportThanks: "Thanks! Your report now counts.",
  reportDup: "Your report from the last hour already counts.",
  reportFail: "That didn't work. Please try again in a moment.",
  liveNote: "Reports from Netzcheck users, live.",
  quickH: "No signal? Report it here, it helps everyone in your city.",
  quickCity: "City",
  sourceNote: (n: number) =>
    `Based on reports from Netzcheck users ("No signal here either"), live and without delay. We show an outage from ${n} reports per hour in one city. The carriers themselves publish no open outage data.`,
  nationwide: (net: string) => `${net}: many reports from several cities in the last hour, possibly a country-wide outage.`,
  waiting: "No reports yet. No signal? Open your city and tap \"No signal here either\" to help everyone.",

  alertH: "Notify me about outages on my network",
  alertLede: (net) => `We'll let you know as soon as many users report an outage on ${net}. No newsletter, unsubscribe any time.`,
  scopeCity: (city) => `only in ${city}`,
  scopeAll: (country) => `anywhere in ${country}`,

  remH: "When does your minimum term end?",
  remLede: "We'll remind you six and two weeks before, with the best plan for your places, so your contract doesn't renew unnoticed.",
  endLabel: "End of minimum term",
  remWithCheck: (net) => `We only keep the best network at your places (${net}), data volume and budget, not your addresses.`,
  remNoCheck: "Tip: check your addresses above first, then we'll include the matching plan.",

  channel: "How?",
  channelPush: "Push notification in this browser",
  channelEmail: "Email",
  emailLabel: "Email address",
  emailPh: "name@example.com",
  consent: "I want to receive these messages. I can unsubscribe at any time with the link in every message.",
  privacyLink: "Privacy",
  submitAlert: "Notify me",
  submitReminder: "Remind me",
  pending: "Almost done: please click the link in the email we just sent you.",
  activeAlert: "Done. You'll get a message as soon as an outage is reported here.",
  activeReminder: "Done. We'll remind you in time.",
  already: "That's already set up.",
  pushOff: "Stop push notifications in this browser",
  pushOffDone: "Done. This browser won't get messages from us any more.",
  errors: {
    consent: "Please confirm that you want to receive these messages.",
    email: "Please check the email address.",
    date: "Please enter a date in the future.",
    denied: "Your browser blocks notifications for this site. Change that in the site settings or choose email.",
    unsupported: "This browser can't receive push notifications. On iPhone, add the page to your home screen first.",
    rate: "Too many requests. Please try again later.",
    generic: "That didn't work. Please try again later.",
  },
  unavailable: "Notifications are not available right now.",

  pageTitle: "Notifications | Netzcheck",
  pageStates: {
    confirmed: ["Confirmed", "Thanks! Your email address is confirmed. From now on you'll get the messages you asked for."],
    unsubscribed: ["Unsubscribed", "You're unsubscribed and won't get these messages any more. We deleted the data."],
    invalid: ["Invalid link", "This link has expired or was already used. We delete unconfirmed sign-ups after 48 hours."],
  },
  back: "Back to the start page",
};

export const notifyText = (lang: Lang): Dict => (lang === "de" ? de : en);
