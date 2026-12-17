// Texts of confirmation mails, outage alerts and contract-end reminders (German and English).
import type { Lang } from "../data/markets";

export interface AlertFacts {
  carrier: string;
  city: string;
  reports: number;
  /** how many alerts this subscription has received, including this one */
  nth: number;
  /** cheapest working alternative, shown from the third alert on */
  alt?: { plan: string; carrier: string; price: string };
}

export interface ReminderFacts {
  endDate: string; // formatted
  daysLeft: number;
  /** best network at the person's places, if they ran the check */
  carrier?: string;
  plan?: { name: string; price: string; gb: string };
}

const de = {
  footer: ["Netzcheck · funkloch-check.de", "Du bekommst diese Nachricht, weil du sie auf funkloch-check.de bestellt hast."],
  unsubscribe: "Abmelden",
  confirmSubject: (what: string) => `Bitte bestätigen: ${what}`,
  confirmHeading: "Nur noch ein Klick",
  confirmBody: (what: string) => [
    `Du hast auf funkloch-check.de Folgendes bestellt: ${what}.`,
    "Bitte bestätige deine E-Mail-Adresse. Erst danach schicken wir dir Nachrichten.",
    "Warst du das nicht? Dann ignoriere diese Mail. Ohne Bestätigung löschen wir deine Adresse nach 48 Stunden.",
  ],
  confirmButton: "E-Mail-Adresse bestätigen",
  whatOutage: (carrier: string, city?: string) => `Störungsmeldungen für ${carrier}${city ? ` in ${city}` : ""}`,
  whatReminder: (date: string) => `Erinnerung zum Vertragsende am ${date}`,

  alertTitle: (f: AlertFacts) => `${f.carrier}: Störung in ${f.city}`,
  alertBody: (f: AlertFacts) =>
    f.alt
      ? `${f.reports} Meldungen in der letzten Stunde. Schon die ${f.nth}. Störung, seit du Meldungen bekommst. Ein anderes Netz wäre z. B. ${f.alt.plan} (${f.alt.carrier}) ab ${f.alt.price}.`
      : `${f.reports} Meldungen in der letzten Stunde. Aktueller Status und Tipps auf Netzcheck.`,
  alertButton: (f: AlertFacts): string => (f.alt ? "Status und Alternativen ansehen" : "Status ansehen"),

  reminderTitle: (f: ReminderFacts) => `Dein Vertrag endet in ${f.daysLeft} Tagen`,
  reminderBody: (f: ReminderFacts) =>
    [
      `Deine Mindestlaufzeit endet am ${f.endDate}. Kündige rechtzeitig, dann kannst du wechseln oder einen besseren Preis aushandeln.`,
      f.carrier && f.plan
        ? `An deinen Orten hat ${f.carrier} den besten Empfang. Passend dazu: ${f.plan.name}, ${f.plan.gb}, ${f.plan.price}.`
        : "Prüfe kurz deine Adressen, dann siehst du, welches Netz an deinen Orten am besten funkt.",
    ],
  reminderButton: "Bestes Netz für meine Orte prüfen",
};

type Dict = typeof de;

const en: Dict = {
  footer: ["Netzcheck · funkloch-check.de", "You get this message because you asked for it on funkloch-check.de."],
  unsubscribe: "Unsubscribe",
  confirmSubject: (what) => `Please confirm: ${what}`,
  confirmHeading: "Just one click",
  confirmBody: (what) => [
    `You asked for the following on funkloch-check.de: ${what}.`,
    "Please confirm your email address. We only send you messages after that.",
    "Wasn't you? Just ignore this email. Without confirmation we delete your address after 48 hours.",
  ],
  confirmButton: "Confirm email address",
  whatOutage: (carrier, city) => `outage alerts for ${carrier}${city ? ` in ${city}` : ""}`,
  whatReminder: (date) => `a reminder before your contract ends on ${date}`,

  alertTitle: (f) => `${f.carrier}: outage in ${f.city}`,
  alertBody: (f) =>
    f.alt
      ? `${f.reports} reports in the last hour. That's outage no. ${f.nth} since you subscribed. Another network: ${f.alt.plan} (${f.alt.carrier}) from ${f.alt.price}.`
      : `${f.reports} reports in the last hour. Current status and tips on Netzcheck.`,
  alertButton: (f) => (f.alt ? "See status and alternatives" : "See status"),

  reminderTitle: (f) => `Your contract ends in ${f.daysLeft} days`,
  reminderBody: (f) => [
    `Your minimum term ends on ${f.endDate}. Cancel in time so you can switch or negotiate a better price.`,
    f.carrier && f.plan
      ? `${f.carrier} has the best signal at your places. A matching plan: ${f.plan.name}, ${f.plan.gb}, ${f.plan.price}.`
      : "Check your addresses to see which network works best at your places.",
  ],
  reminderButton: "Check the best network for my places",
};

export const msg = (lang: Lang): Dict => (lang === "de" ? de : en);
