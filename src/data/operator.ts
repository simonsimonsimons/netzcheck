// Who runs the site. Imprint and privacy policy read from here.
// Every value starting with "TODO" is shown highlighted on the site until it is filled in.

export const OPERATOR = {
  /** full name of the responsible person (or company name incl. legal form) */
  name: "Simon Halbgewachs",
  street: "Sylvanerweg 6",
  postcode: "70329",
  city: "Stuttgart",
  country: { de: "Deutschland", en: "Germany" },
  email: "info@funkloch-check.de",
  /** optional; leave empty to hide */
  phone: "",
  /** VAT ID, only if one exists; leave empty to hide */
  vatId: "",
  /** date the privacy policy was last changed (ISO) */
  privacyUpdated: "2026-12-21",
};

export const isTodo = (v: string) => v.startsWith("TODO");
export const openTodos = () =>
  Object.entries(OPERATOR).filter(([, v]) => typeof v === "string" && isTodo(v)).map(([k]) => k);
