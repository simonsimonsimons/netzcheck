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
| `src/lib/coverage.ts` | Abdeckungsbewertung (Beispiel, Fallback) und Gesamtwert |
| `src/lib/coverage-real.ts`, `src/lib/grid.mjs` | Echte Abdeckung: Adresse → 100-m-Rasterzelle → Kachel |
| `scripts/coverage/` | Aufbereitung der Bundesnetzagentur-Daten zu Kacheln |
| `src/lib/i18n.ts` | Locales (`de-de`, `en-at` …), Texte, übersetzte URL-Segmente |
| `src/components/Checker.astro` | Standort-Check mit Adress-Autovervollständigung |
| `src/scripts/autocomplete.ts` | Adresssuche über Photon |
| `src/pages/` | Statisch erzeugte Seiten |

## Abdeckungsdaten (Deutschland)

Quelle ist das [Mobilfunk-Monitoring der Bundesnetzagentur](https://gigabitgrundbuch.bund.de/GIGA/DE/MobilfunkMonitoring/start.html) im Gigabit-Grundbuch: Außenversorgung je Netzbetreiber (Telekom, Vodafone, Telefónica/O2, 1&1) und Technologie (2G, 4G, 5G, 5G SA) im 100-m-Raster des BKG (EPSG:3035), halbjährlich aktualisiert. Lizenz: [Datenlizenz Deutschland – Namensnennung – Version 2.0](https://www.govdata.de/dl-de/by-2-0). Die Quellenangabe mit Datenstand, Lizenzlink und dem Hinweis „Eigene Aufbereitung“ steht neben jeder Abdeckungsanzeige (`CoverageSource.astro`).

**Wie die Adressabfrage funktioniert:** Beim Deploy lädt `scripts/coverage/build-de.mjs` die CSV (ca. 100 MB ZIP) und schneidet das Raster in 10 × 10 km große Kacheln (`public/coverage/de/<x>-<y>.bin`, je 10.000 Zellen, gzip, wenige KB). Im Browser wird die Adresse (Koordinaten kommen schon aus der Photon-Suche) ins Raster umgerechnet und nur die eine Kachel geladen. Vorteile: bleibt eine rein statische Seite ohne Server, Datenbank oder Kosten; die Adresse verlässt den Browser nicht (DSGVO); Antwort in Millisekunden vom Cloudflare-CDN. Eine Cloudflare-Function mit R2/D1 wäre erst nötig, wenn die Daten zu groß für statische Dateien werden (Grenze bei Pages: 20.000 Dateien, Deutschland braucht rund 4.000 Kacheln).

Bewertung je Adresse: 5G = 90, 4G = 70, nur 2G = 30, nichts = 0; 70 % zählt die Zelle der Adresse, 30 % das Umfeld von 500 × 500 m (gleicht Ungenauigkeit beim Geocoding aus). Stadtseiten zeigen Durchschnitt und 5G-/4G-Flächenanteil im Umkreis von 3 km um das Zentrum (`src/data/city-geo.json`).

| Befehl | Wirkung |
| --- | --- |
| `npm run build` | baut Daten nur auf Cloudflare Pages (`CF_PAGES=1`) oder mit `COVERAGE_BUILD=1`, sonst Beispieldaten |
| `npm run coverage` | lädt die Daten (Cache in `.cache/coverage/`) und erzeugt Kacheln |
| `npm run coverage -- --inspect` | zeigt Kopfzeile und erste Zeilen der CSV |
| `npm run coverage:test` | prüft Umrechnung und Einlesen mit Testdaten |

Schlägt der Download auf dem Produktions-Build (`main`) fehl, bricht der Build ab und die vorige Version bleibt online. Auf Vorschau-Builds läuft die Seite mit Beispieldaten weiter und sagt das.

**Neuer Datenstand (zweimal im Jahr):** Link „Mobilfunkdaten“ auf der [Download-Seite](https://gigabitgrundbuch.bund.de/GIGA/DE/MobilfunkMonitoring/Downloads/start.html) kopieren und `url` sowie `stand` in `scripts/coverage/sources.json` ändern.

**Spaltenaufbau:** Das Skript erkennt Zellen-ID (`100mN…E…` oder `CRS3035RES100mN…E…`) bzw. x/y-Koordinaten sowie Betreiber/Technologie als Spalten (`telekom_5g`) oder Zeilen (`betreiber`, `technologie`). Passt nichts, mit `--inspect` ansehen und `scripts/coverage/schema-de.json` anlegen, z. B. `{"id": "GITTER_ID", "wide": {"T_5G": ["telekom", "g5"]}}` oder `{"x": "X", "y": "Y", "operator": "Betreiber", "technology": "Technik"}`.

Österreich und die Schweiz nutzen weiterhin Beispieldaten.

## Netztest (eigene Messdaten)

`/de-de/netztest/` bzw. `/en-de/speed-test/` misst Download, Upload, Ping und Jitter im Browser mit [`@cloudflare/speedtest`](https://github.com/cloudflare/speedtest) (MIT-Lizenz, frei auch kommerziell nutzbar; Lizenzhinweis bleibt im Bundle). Die Übermittlung der Ergebnisse an Cloudflares eigene Statistik ist abgeschaltet (`logAimApiUrl: null`). Der Messplan ist sparsam: höchstens ca. 37 MB Download und 20 MB Upload, Abbruch nach 45 s.

Gespeichert wird nur nach Einwilligung (Kästchen + „Messung speichern“): Werte, Netz, Verbindungsart, Land, Stunde, ASN und höchstens das 1-km-Rasterfeld (EPSG:3035, z. B. `1kmN3273E4552`), das der Browser selbst berechnet. Keine IP-Adresse; gegen Spam ein Tages-Hash aus IP + Datum + `RL_SALT`, nach 24 h gelöscht, max. 20 Messungen pro Anschluss und Tag. Messungen älter als 24 Monate werden gelöscht. Details stehen in der Datenschutzerklärung (Abschnitt 11).

| Teil | Ort |
| --- | --- |
| Seite und Messung | `src/components/SpeedTest.astro`, `SpeedTestPage.astro`, Texte in `src/lib/netztest-text.ts` |
| Gemeinsame Logik (Raster, Prüfung, ASN → Netz) | `src/lib/netztest.ts` |
| API (Cloudflare Pages Functions) | `functions/api/netztest/index.ts` (POST speichern, GET `?tiles=455-327,…` Durchschnitt je Netz), `functions/api/netztest/kontext.ts` (Netz der Verbindung vorschlagen) |
| Datenbank | Cloudflare D1, Binding `DB`, Schema `migrations/0001_netztest.sql`. Produktion `netzcheck-netztest`, Vorschau `netzcheck-netztest-preview`, beide mit Datenstandort EU |

Lokal testen: `npm run build`, Schema mit `npx wrangler d1 execute` (Option `--local`) in eine lokale Datenbank einspielen und `npx wrangler pages dev dist --d1 DB=<name>` starten.

Die Kachel-IDs (`tile`) entsprechen den Abdeckungskacheln in `public/coverage/de/`. Damit lassen sich die Messungen später direkt in die Abdeckungsbewertung einrechnen (z. B. gemessener Durchschnitt je Netz und Kachel als Korrektur der amtlichen Werte, sobald genug Messungen vorliegen).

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

1. **Abdeckungsdaten AT/CH:** Deutschland nutzt amtliche Daten (siehe oben). Für Österreich Betreiber-Open-Data und RTR-Netztest (CC BY 4.0), für die Schweiz BAKOM prüfen.
2. **Echte Tarife und Affiliate:** Erlösmodell ist Affiliate-Provision. Bei Partnerprogrammen anmelden (z. B. über AWIN oder financeAds, die viele Mobilfunkmarken führen, oder direkt bei Marken wie fraenk/congstar) und die Deeplinks in `affiliateUrl` je Tarif eintragen. `offerUrl()` hängt eine SubID an (Seite, Netz, Stadt, Position), damit sichtbar wird, welche Störungsseiten Umsatz bringen. Bis ein Link freigegeben ist, führt der Button zur Websuche nach dem Tarif. Links tragen `rel="sponsored"`, und neben jeder Tarifliste steht der Anzeigenhinweis (Kennzeichnungspflicht).
3. **Echte Störungen:** Nutzermeldungen speichern (anonym, rate-limitiert) plus Statusseiten der Netze. Seiten alle paar Minuten neu bauen oder auf On-Demand-Rendering mit Cache umstellen.
4. **Search Console:** Domain in der Google Search Console bestätigen und `sitemap-index.xml` einreichen.
5. **Datenschutz:** Schriften und Geocoder für den Live-Betrieb selbst hosten bzw. vertraglich absichern (DSGVO), Impressum und Datenschutzerklärung ergänzen.
