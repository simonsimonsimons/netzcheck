// Rows of the outage overview (/de-de/stoerung/): every network in every city of a country.
// Shared by the static page and the Pages Function that fills in live report numbers.
import { parseLocale, path, type Locale } from "./i18n";
import type { BoardRow, LiveView } from "./outage-live";

export function outageRows(locale: Locale, status: (carrier: string, city: string) => LiveView): BoardRow[] {
  const { market } = parseLocale(locale);
  return market.cities.flatMap((city) =>
    market.carriers.map((c) => ({
      href: path.outage(locale, c.id, city.slug),
      label: `${c.name} ${city.name}`,
      color: c.color,
      st: status(c.id, city.slug),
    })),
  );
}
