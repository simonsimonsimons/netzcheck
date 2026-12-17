# Netzcheck

Web App, die für bis zu drei Standorte (Zuhause, Arbeit, Büro) die Netzabdeckung pro Mobilfunknetz bewertet und den passenden Handyvertrag empfiehlt, inklusive Discount-Marken wie fraenk, congstar oder Blau. Start in Deutschland, Österreich und der Schweiz, Deutsch und Englisch, auf weitere Länder und Sprachen ausgelegt.

> **Status:** Tarife für Deutschland sind echt (Stand und Quelle je Tarif in `src/data/tariffs/de.ts`). Abdeckung, Störungen und Tarife für Österreich und die Schweiz sind **Beispieldaten**. Die Adresssuche ist echt (Photon/OpenStreetMap).

## Starten

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # statische Seiten in dist/
npm run check    # Typprüfung
```

Die Live-Domain ist `https://funkloch-check.de` (Standard in `astro.config.mjs`, überschreibbar mit `SITE_URL`). Sie steht auch in `public/robots.txt` und `public/.htaccess`.

## Veröffentlichen (Cloudflare Pages)

Cloudflare Pages baut die Seite bei jedem Push auf `main` selbst und stellt sie unter https://funkloch-check.de bereit. Pull Requests bekommen automatisch eine Vorschau-Adresse. GitHub Actions (`.github/workflows/ci.yml`) prüft Typen und Build bei jedem PR.

Einstellungen im Pages-Projekt:

| Feld | Wert |
| --- | --- |
| Framework preset | Astro |
| Build command | `npm run build` |
| Build output directory | `dist` |
| Umgebungsvariable | `NODE_VERSION` = `22` |

`public/_headers` setzt Cache- und Sicherheits-Header, `public/_redirects` Kurzadressen. Die Domain liegt bei Hostinger, die Nameserver zeigen auf Cloudflare.

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `src/data/markets.ts` | Länder, Netze, Städte, Tarife (Marke + Trägernetz) |
| `src/data/tariffs/de.ts` | Echte Tarife Deutschland mit Quelle und Prüfdatum je Tarif |
| `src/data/outages.ts` | Störungsstatus je Netz und Stadt (Beispiel) |
| `src/lib/coverage.ts` | Abdeckungsbewertung (Beispiel) und Gesamtwert |
| `src/lib/i18n.ts` | Locales (`de-de`, `en-at` …), Texte, übersetzte URL-Segmente |
| `src/components/Checker.astro` | Standort-Check mit Adress-Autovervollständigung |
| `src/scripts/autocomplete.ts` | Adresssuche über Photon |
| `src/pages/` | Statisch erzeugte Seiten |

## SEO

Alle Seiten werden statisch vorgerendert (175 Seiten im Moment):

- `/de-de/` Startseite mit Standort-Check, je Land und Sprache
- `/de-de/stoerung/` Störungsübersicht je Land
- `/de-de/stoerung/vodafone/muenchen/` Störungsseite je Netz und Stadt mit Meldungsverlauf, Alternativtarifen ohne Störung, FAQ und interner Verlinkung
- `/de-de/netzabdeckung/berlin/` Netzvergleich je Stadt
- `/de-de/tarife/o2/` alle Tarife je Netz inklusive Discounter

Jede Seite hat Canonical, hreflang-Alternativen (inkl. `x-default`), Open Graph und strukturierte Daten (FAQPage, BreadcrumbList, ItemList/Offer, WebApplication). Sitemap über `@astrojs/sitemap`. Englische Seiten haben englische URL-Segmente (`/en-de/outage/…`).

Neues Land: Markt in `markets.ts` ergänzen und Locales in `i18n.ts` eintragen. Neue Sprache: Wörterbuch in `i18n.ts` ergänzen.

## Tarife aktualisieren

Deutschland: in `src/data/tariffs/de.ts` Preis, GB oder Laufzeit ändern, `source` auf die geprüfte Seite setzen und `TARIFFS_DE_CHECKED` auf das Prüfdatum. Das Datum steht als „Preise geprüft am …“ unter jeder Tarifliste. Aktionspreise: `price` ist der Startpreis, `priceAfter` der Preis danach. Prepaid mit 4-Wochen-Abrechnung bekommt `billing: "4weeks"`, Sortierung und Budget rechnen dann mit 13/12 des Preises. Partnerlinks kommen in `affiliateUrl`, die SubID hängt `offerUrl()` an. Mindestens alle 4 Wochen prüfen, Aktionen enden oft zum Monatswechsel.

## Nächste Schritte

1. **Echte Abdeckungsdaten:** Adresse → Koordinaten (liegen schon im Autocomplete vor) → Abdeckung je Netz. Quellen prüfen: Mobilfunk-Monitoring der Bundesnetzagentur (DE), RTR (AT), BAKOM (CH), Netzkarten der Betreiber.
2. **Echte Tarife und Affiliate:** Erlösmodell ist Affiliate-Provision. Bei Partnerprogrammen anmelden (z. B. über AWIN oder financeAds, die viele Mobilfunkmarken führen, oder direkt bei Marken wie fraenk/congstar) und die Deeplinks in `affiliateUrl` je Tarif eintragen. `offerUrl()` hängt eine SubID an (Seite, Netz, Stadt, Position), damit sichtbar wird, welche Störungsseiten Umsatz bringen. Bis ein Link freigegeben ist, führt der Button zur Websuche nach dem Tarif. Links tragen `rel="sponsored"`, und neben jeder Tarifliste steht der Anzeigenhinweis (Kennzeichnungspflicht).
3. **Echte Störungen:** Nutzermeldungen speichern (anonym, rate-limitiert) plus Statusseiten der Netze. Seiten alle paar Minuten neu bauen oder auf On-Demand-Rendering mit Cache umstellen.
4. **Search Console:** Domain in der Google Search Console bestätigen und `sitemap-index.xml` einreichen.
5. **Datenschutz:** Schriften und Geocoder für den Live-Betrieb selbst hosten bzw. vertraglich absichern (DSGVO), Impressum und Datenschutzerklärung ergänzen.
