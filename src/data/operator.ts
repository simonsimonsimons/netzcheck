// Who runs the site. Imprint and privacy policy read from here.
// Every value starting with "TODO" is shown highlighted on the site until it is filled in.

export const OPERATOR = {
  /** full name of the responsible person (or company name incl. legal form) */
  name: "TODO: Vor- und Nachname",
  street: "TODO: Straße und Hausnummer",
  postcode: "TODO: PLZ",
  city: "TODO: Ort",
  country: { de: "Deutschland", en: "Germany" },
  email: "TODO: E-Mail-Adresse",
  /** optional; leave empty to hide */
  phone: "",
  /** VAT ID, only if one exists; leave empty to hide */
  vatId: "",
  /** date the privacy policy was last changed (ISO) */
  privacyUpdated: "2026-12-17",
};

export const isTodo = (v: string) => v.startsWith("TODO");
export const openTodos = () =>
  Object.entries(OPERATOR).filter(([, v]) => typeof v === "string" && isTodo(v)).map(([k]) => k);
