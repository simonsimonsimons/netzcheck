/** URL slug with German transliteration: "Lidl Connect" -> "lidl-connect", "Köln" -> "koeln". Same rule as scripts/coverage/atlas-de.mjs. */
export const slugify = (s: string) =>
  s.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
