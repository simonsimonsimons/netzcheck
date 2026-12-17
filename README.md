# Netzcheck

Web App, die für bis zu drei Standorte (Zuhause, Arbeit, Büro) die Netzabdeckung pro Mobilfunknetz bewertet und den passenden Handyvertrag empfiehlt, inklusive Discount-Marken wie fraenk, congstar oder Blau. Start in Deutschland, Österreich und der Schweiz, Deutsch und Englisch, auf weitere Länder und Sprachen ausgelegt.

> **Status:** Abdeckung, Tarife, Preise und Störungen sind **Beispieldaten**. Die Adresssuche ist echt (Photon/OpenStreetMap).

## Starten

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # statische Seiten in dist/
npm run check    # Typprüfung
```

Die Live-Domain ist `https://funkloch-check.de` (Standard in `astro.config.mjs`, überschreibbar mit `SITE_URL`). Sie steht auch in `public/robots.txt` und `public/.htaccess`.

## Veröffentlichen (Hostinger)

Jeder Push auf `main` baut die Seite über GitHub Actions (`.github/workflows/deploy.yml`) und lädt `dist/` per FTP nach `public_html/` hoch. Einmalig nötig:

1. Domain `funkloch-check.de` bei Hostinger kaufen und eine Website dafür anlegen (SSL aktivieren).
2. In hPanel unter Dateien > FTP-Konten Server, Benutzer und Passwort ablesen.
3. Im GitHub-Repository unter Settings > Secrets and variables > Actions drei Secrets anlegen: `FTP_SERVER`, `FTP_USERNAME`, `FTP_PASSWORD`.
4. Unter Actions den Workflow „Deploy to Hostinger“ einmal von Hand starten.

`public/.htaccess` leitet auf https ohne www um, setzt die 404-Seite und Cache-Header.

## Aufbau

| Pfad | Inhalt |
| --- | --- |
| `src/data/markets.ts` | Länder, Netze, Städte, Tarife (Marke + Trägernetz) |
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

## Nächste Schritte

1. **Echte Abdeckungsdaten:** Adresse → Koordinaten (liegen schon im Autocomplete vor) → Abdeckung je Netz. Quellen prüfen: Mobilfunk-Monitoring der Bundesnetzagentur (DE), RTR (AT), BAKOM (CH), Netzkarten der Betreiber.
2. **Echte Tarife und Affiliate:** Erlösmodell ist Affiliate-Provision. Bei Partnerprogrammen anmelden (z. B. über AWIN oder financeAds, die viele Mobilfunkmarken führen, oder direkt bei Marken wie fraenk/congstar) und die Deeplinks in `affiliateUrl` je Tarif eintragen. `offerUrl()` hängt eine SubID an (Seite, Netz, Stadt, Position), damit sichtbar wird, welche Störungsseiten Umsatz bringen. Bis ein Link freigegeben ist, führt der Button zur Websuche nach dem Tarif. Links tragen `rel="sponsored"`, und neben jeder Tarifliste steht der Anzeigenhinweis (Kennzeichnungspflicht).
3. **Echte Störungen:** Nutzermeldungen speichern (anonym, rate-limitiert) plus Statusseiten der Netze. Seiten alle paar Minuten neu bauen oder auf On-Demand-Rendering mit Cache umstellen.
4. **Search Console:** Domain in der Google Search Console bestätigen und `sitemap-index.xml` einreichen.
5. **Datenschutz:** Schriften und Geocoder für den Live-Betrieb selbst hosten bzw. vertraglich absichern (DSGVO), Impressum und Datenschutzerklärung ergänzen.
