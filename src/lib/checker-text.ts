// Copy for the location check (Checker.astro). Kept apart from i18n.ts so the
// checker can change without touching the shared dictionary.
import type { Lang } from "../data/markets";

export const CHECKER_TEXT: Record<Lang, {
  lede: string;
  placesLegend: string;
  namePh: string;
  nameLabel: (n: number) => string;
  addrLabel: (name: string) => string;
  addPlace: string;
  removePlace: (name: string) => string;
  maxPlaces: (n: number) => string;
  defaults: string[];
  suggestions: string[];
  needs: string;
  toPlan: string;
  allPlansOn: (net: string) => string;
  morePlans: (n: number) => string;
}> = {
  de: {
    lede: "Füge die Orte hinzu, an denen du dein Handy brauchst. Wir bewerten jedes Netz an jedem Ort und zeigen dir den Vertrag, der dort Empfang hat.",
    placesLegend: "Deine Orte",
    namePh: "Name des Orts",
    nameLabel: (n) => `Name von Ort ${n}`,
    addrLabel: (name) => `Adresse für ${name}`,
    addPlace: "Ort hinzufügen",
    removePlace: (name) => `${name} entfernen`,
    maxPlaces: (n) => `Bis zu ${n} Orte möglich.`,
    defaults: ["Zuhause", "Arbeit"],
    suggestions: ["Zuhause", "Arbeit", "Büro", "Homeoffice", "Uni", "Schule", "Eltern", "Partner", "Fitnessstudio", "Wochenendhaus", "Pendelstrecke"],
    needs: "Was du brauchst",
    toPlan: "Zum Angebot",
    allPlansOn: (net) => `Alle Tarife im ${net}-Netz`,
    morePlans: (n) => (n === 1 ? "1 weiterer passender Tarif" : `${n} weitere passende Tarife`),
  },
  en: {
    lede: "Add the places where you need your phone. We rate every network at every place and show you the plan that has signal there.",
    placesLegend: "Your places",
    namePh: "Place name",
    nameLabel: (n) => `Name of place ${n}`,
    addrLabel: (name) => `Address for ${name}`,
    addPlace: "Add a place",
    removePlace: (name) => `Remove ${name}`,
    maxPlaces: (n) => `Up to ${n} places.`,
    defaults: ["Home", "Work"],
    suggestions: ["Home", "Work", "Office", "Home office", "University", "School", "Parents", "Partner", "Gym", "Holiday home", "Commute"],
    needs: "What you need",
    toPlan: "View offer",
    allPlansOn: (net) => `All plans on ${net}`,
    morePlans: (n) => (n === 1 ? "1 more matching plan" : `${n} more matching plans`),
  },
};
