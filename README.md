# Netzcheck

Web App, die für bis zu drei Standorte (Zuhause, Arbeit, Büro) die Netzabdeckung pro Mobilfunknetz bewertet und den passenden Handyvertrag empfiehlt, inklusive Discount-Marken wie fraenk, congstar oder Blau. Start in Deutschland, Österreich und der Schweiz, Deutsch und Englisch, auf weitere Länder und Sprachen ausgelegt.

> **Status:** Tarife für Deutschland sind echt (Stand und Quelle je Tarif in `src/data/tariffs/de.ts`). Abdeckung und Tarife für Österreich und die Schweiz sind **Beispieldaten**. Störungen kommen live aus den Meldungen der Nutzer (siehe „Störungen“). Die Adresssuche ist echt (Photon/OpenStreetMap).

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
| `src/data/outages.ts` | Schwellen für Störungen je Stadt und landesweit |
| `functions/index.ts` | Leitet die nackte Domain per 302 zur passenden Sprachversion (ohne Sprachangabe `/de-de/`) |
| `functions/[locale]/[section]/` | Setzt Live-Meldungen in die statischen Störungsseiten (Übersicht und Netz/Stadt) |
| `src/lib/coverage.ts` | Abdeckungsbewertung (Beispiel, Fallback) und Gesamtwert |
| `src/lib/coverage-real.ts`, `src/lib/grid.mjs` | Echte Abdeckung: Adresse → 100-m-Rasterzelle → Kachel |
| `scripts/coverage/` | Aufbereitung der Bundesnetzagentur-Daten zu Kacheln |
| `src/lib/i18n.ts` | Locales (`de-de`, `en-at` …), Texte, übersetzte URL-Segmente |
| `src/components/Checker.astro` | Standort-Check mit Adress-Autovervollständigung |
| `src/scripts/autocomplete.ts` | Adresssuche über Photon |
| `src/pages/` | Statisch erzeugte Seiten |

## Long-Tail-Seiten (SEO)

Viele kleine Seiten für sehr konkrete Suchen, alle aus vorhandenen Daten erzeugt, in der Sitemap und untereinander verlinkt (Footer, Brotkrumen, „Weitere …“-Listen):

| Seite | Adresse | Daten |
| --- | --- | --- |
| Anbieter (Netz, Tarife, FAQ „Welches Netz nutzt …?“) | `/de-de/anbieter/<marke>/`, `/en-de/providers/<marke>/` | `src/data/tariffs/de.ts` |
| Einzelner Tarif mit Alternativen in anderen Netzen | `/de-de/anbieter/<marke>/<tarif>/` | dito |
| Bestenlisten (günstig, ohne Laufzeit, 5G, Prepaid, unbegrenzt, ab 20/50/100 GB, unter 10 €, Preis pro GB) | `/de-de/bestenliste/<liste>/`, `/en-de/best/<liste>/` | dito, Regeln in `src/lib/catalog.ts` (`BEST_LISTS`) |
| Netzabdeckung je Stadt/Gemeinde | `/de-de/netzabdeckung/<ort>/`, Übersicht `/de-de/netzabdeckung/` | `src/data/generated/orte-de.json` |

Anbieter-, Tarif- und Bestenlisten-Seiten gibt es nur für Länder mit geprüften Tarifen (`plansChecked`, derzeit Deutschland), damit keine Seiten mit Beispieldaten in den Suchindex kommen. Neue Tarife in `de.ts` erzeugen automatisch neue Seiten.

**Ortsseiten:** `scripts/coverage/orte-de.mjs` läuft in der Action „Abdeckungsdaten aktualisieren“ mit. Es lädt die Gemeindegrenzen vom BKG (VG250-EW mit Einwohnerzahl, sonst VG250; dl-de/by-2-0), nimmt alle Gemeinden ab 5.000 Einwohnern (ohne Einwohnerzahl: alle Städte), höchstens 6.000, und rechnet je Gemeinde über die ganze Fläche die amtlichen Netz-Zahlen (wie im Funkloch-Atlas) und die Schätzung je Netz (wie auf den Stadtseiten). Orte, die schon eine Stadtseite haben (Berlin, München …), bekommen keine zweite. Nur Deutsch (`de-de`), wegen der Dateigrenze von Cloudflare Pages (20.000). Ohne `orte-de.json` gibt es keine Ortsseiten und keinen Link darauf.

## Umzugs-Check und Widget

- `/de-de/umzug/` (`/en-de/moving/`): eine neue Adresse, alle Netze, Urteil zum bisherigen Netz und günstige Tarife im passenden Netz. Nimmt `?a=…&lat=…&lon=…` entgegen (Link aus dem Widget).
- `/de-de/umzug/widget/`: Embed-Generator mit Vorschau. Erzeugt ein Script-Snippet (`public/embed.js`, passt die Höhe an) und eine reine iframe-Variante. Beide enthalten einen normalen Link im Host-HTML als Backlink.
- `/embed/?l=de-de&a=…&lat=…&lon=…&t=light|dark`: die Widget-Seite im iframe. `noindex`, nicht in der Sitemap, ohne Webfonts, Cookies oder Drittanfragen; darf laut `_headers` von jeder Seite eingebettet werden.
- Texte in `src/lib/move-text.ts`, Bewertung einer Adresse in `src/scripts/place-score.ts`.

## Abdeckungsdaten (Deutschland)

Quelle ist das [Mobilfunk-Monitoring der Bundesnetzagentur](https://gigabitgrundbuch.bund.de/GIGA/DE/MobilfunkMonitoring/start.html) im Gigabit-Grundbuch: Außenversorgung je Netzbetreiber (Telekom, Vodafone, Telefónica/O2, 1&1) und Technologie (2G, 4G, 5G, 5G SA) im 100-m-Raster des BKG (EPSG:3035), halbjährlich aktualisiert. Lizenz: [Datenlizenz Deutschland – Namensnennung – Version 2.0](https://www.govdata.de/dl-de/by-2-0). Die Quellenangabe mit Datenstand, Lizenzlink und dem Hinweis „Eigene Aufbereitung“ steht neben jeder Abdeckungsanzeige (`CoverageSource.astro`).

**Wie die Adressabfrage funktioniert:** Die GitHub Action „Abdeckungsdaten aktualisieren“ (`.github/workflows/coverage-data.yml`, von Hand starten) lädt die CSV (ca. 100 MB ZIP), schneidet das Raster mit `scripts/coverage/build-de.mjs` in 10 × 10 km große Kacheln (`public/coverage/de/<x>-<y>.bin`, je 10.000 Zellen, gzip, wenige KB), berechnet Stadt- und Streckenwerte (`src/data/generated/`) und schlägt alles als Pull Request vor. Cloudflare Pages liefert die eingecheckten Dateien nur noch aus und lädt beim Deploy nichts herunter. Im Browser wird die Adresse (Koordinaten kommen schon aus der Photon-Suche) ins Raster umgerechnet und nur die eine Kachel geladen. Vorteile: bleibt eine rein statische Seite ohne Server, Datenbank oder Kosten; die Adresse verlässt den Browser nicht (DSGVO); Antwort in Millisekunden vom Cloudflare-CDN. Eine Cloudflare-Function mit R2/D1 wäre erst nötig, wenn die Daten zu groß für statische Dateien werden (Grenze bei Pages: 20.000 Dateien, Deutschland braucht rund 4.000 Kacheln).

Bewertung je Adresse: 5G = 90, 4G = 70, nur 2G = 30, nichts = 0; 70 % zählt die Zelle der Adresse, 30 % das Umfeld von 500 × 500 m (gleicht Ungenauigkeit beim Geocoding aus). Stadtseiten zeigen Durchschnitt und 5G-/4G-Flächenanteil im Umkreis von 3 km um das Zentrum (`src/data/city-geo.json`).

### Funkloch-Atlas

Aus denselben Rasterdaten rechnet `scripts/coverage/atlas-de.mjs` im Lauf der Action „Abdeckungsdaten aktualisieren“ eine Rangliste aller Landkreise und kreisfreien Städte. Genutzt werden nur die amtlichen Netz-Zahlen je Zelle, nicht die Schätzung je Betreiber: Funkloch-Anteil (auf wie viel Fläche eines der drei großen Netze im Schnitt kein 4G hat), Fläche ohne jedes 4G („weiße Flecken“), ganz ohne Empfang, mit nur einem oder mit mehreren 4G-Netzen, mit 5G. Kreisgrenzen kommen als GeoJSON in EPSG:3035 vom [BKG-Dienst VG250](https://gdk.gdi-de.org/geonetwork/srv/api/records/cfbe95dc-81b9-4704-a61c-d71070d15fd3) (dl-de/by-2-0, Quellenangabe „© BKG (Jahr) dl-de/by-2-0“ auf den Seiten). Jede 100-m-Zelle zählt zu dem Kreis, in dem ihr Mittelpunkt liegt.

Ausgabe (von der Action mit committet): `src/data/generated/atlas-de.json` für `/de-de/funkloch-atlas/` und `/de-de/funkloch-atlas/<kreis>/` (englisch `/en-de/dead-zone-atlas/`) sowie `public/atlas/funkloch-atlas-de.csv` als Download für Redaktionen. Ist der BKG-Dienst nicht erreichbar, bleibt der zuletzt committete Atlas stehen; ohne Atlas-Datei gibt es weder Atlas-Seiten noch Menüpunkt.

| Befehl | Wirkung |
| --- | --- |
| `npm run coverage` | lädt die Daten (Cache in `.cache/coverage/`) und erzeugt Kacheln lokal |
| `npm run coverage -- --inspect` | zeigt Kopfzeile und erste Zeilen der CSV |
| `npm run coverage:test` | prüft Umrechnung und Einlesen mit Testdaten |

Ohne eingecheckte Daten zeigt die Seite Beispielwerte und sagt das. Der Daten-Schritt lief bis zum 17.12.2026 im Pages-Build, wurde dort aber nicht fertig und blockierte alle folgenden Deploys; deshalb läuft er jetzt nur noch in der Action (mit Zeitlimits und Abbruch bei stehendem Download).

**Neuer Datenstand (zweimal im Jahr):** Link „Mobilfunkdaten“ auf der [Download-Seite](https://gigabitgrundbuch.bund.de/GIGA/DE/MobilfunkMonitoring/Downloads/start.html) kopieren, `url` sowie `stand` in `scripts/coverage/sources.json` ändern und die Action starten. Sie öffnet einen PR mit den neuen Daten. Falls GitHub das Anlegen von PRs durch Actions nicht erlaubt (Repo › Settings › Actions › General › „Allow GitHub Actions to create and approve pull requests“), steht im Log ein Link zum Öffnen.

**Spaltenaufbau:** Das Skript erkennt Zellen-ID (`100mN…E…` oder `CRS3035RES100mN…E…`) bzw. x/y-Koordinaten sowie Betreiber/Technologie als Spalten (`telekom_5g`) oder Zeilen (`betreiber`, `technologie`). Passt nichts, mit `--inspect` ansehen und `scripts/coverage/schema-de.json` anlegen, z. B. `{"id": "GITTER_ID", "wide": {"T_5G": ["telekom", "g5"]}}` oder `{"x": "X", "y": "Y", "operator": "Betreiber", "technology": "Technik"}`.

**Format der Bundesnetzagentur (Stand 2026):** Die freien Dateien nennen je 100-m-Zelle nur, **wie viele** Netze 2G, 4G, 5G und 5G SA anbieten (`id,gsm_out,lte,nr_sa,nr_gesamt`, Werte 0–4), nicht welche. Daraus entstehen zwei Datensätze:

- `public/coverage/de-netze/` + `coverage-de-netze.json`: die amtliche Anzahl, exakt (Stadtseiten: „Amtliche Daten: Netze vor Ort“).
- `public/coverage/de/` + `coverage-de.json`: **geschätzte** Zuordnung je Netz (Entscheidung Simon, 17.12.2026). Eine Zelle mit k Netzen bekommt die k Betreiber mit der größten bundesweiten Flächenabdeckung für diese Technik (Reihenfolge und Quelle in `sources.json` unter `estimate`). Überall, wo Werte je Netz erscheinen, steht „geschätzt“ (`meta.estimated`).

Österreich und die Schweiz: siehe eigene Abschnitte bzw. `docs/abdeckungsdaten.md`.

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

## Funklöcher auf Strecken (Pendler, Bahn, Autobahn)

Seiten wie `/de-de/funkloecher/ice-hamburg-berlin/` (englisch `/en-de/dead-zones/…`) zeigen je Netz, wie viel der Strecke 4G/5G hat, ein Empfangsband entlang der Strecke, die längsten Funklöcher (ab 500 m ohne 4G/5G) und Tarife im besten Netz. Übersicht: `/de-de/funkloecher/`.

- **Strecken festlegen:** `src/data/routes/de.json`, je Strecke Halte in Fahrtrichtung `[Name, lat, lon, Stadt-Slug oder null]`, `kind` `rail` oder `road`. Eine neue Strecke dort eintragen genügt.
- **Auswertung:** `scripts/routes/build-routes.mjs` läuft im Build direkt nach den Abdeckungskacheln, tastet die Strecke alle 100 m ab und schreibt `src/data/generated/routes-de.json`. Ohne Kacheln (lokal, CI) zeigen die Seiten Beispielwerte und sagen das. Der Schritt bricht den Build nie ab.
- **Streckenverlauf:** über [BRouter](https://brouter.de) aus OpenStreetMap-Daten geroutet (Profil `rail` bzw. `car-fast`), Namensnennung „© OpenStreetMap-Mitwirkende (ODbL)“ steht auf jeder Seite. Vorrang hat `scripts/routes/geometry-de.json`, falls eingecheckt: einmal `npm run routes:fetch` auf einem Rechner mit Internet ausführen und die Datei committen, dann fragt der Deploy BRouter nicht mehr ab. Schlägt alles fehl, nimmt das Skript gerade Linien zwischen den Halten und die Seite nennt den Verlauf vereinfacht.

| Befehl | Wirkung |
| --- | --- |
| `npm run routes` | Auswertung aus vorhandenen Kacheln (`--no-fetch`: offline) |
| `npm run routes:fetch` | Streckenverläufe holen und in `scripts/routes/geometry-de.json` speichern |
| `npm run routes:test` | prüft Abtastung und Funkloch-Erkennung |

## SEO

Alle Seiten werden statisch vorgerendert (175 Seiten im Moment):

- `/de-de/` Startseite mit Standort-Check, je Land und Sprache
- `/de-de/stoerung/` Störungsübersicht je Land
- `/de-de/stoerung/vodafone/muenchen/` Störungsseite je Netz und Stadt mit Meldekasten, Zweit-SIM-Vorschlägen, Meldungsverlauf, Alternativtarifen, FAQ und interner Verlinkung
- `/de-de/netzabdeckung/berlin/` Netzvergleich je Stadt
- `/de-de/tarife/o2/` alle Tarife je Netz inklusive Discounter

Jede Seite hat Canonical, hreflang-Alternativen (inkl. `x-default`), Open Graph und strukturierte Daten (FAQPage, BreadcrumbList, ItemList/Offer, WebApplication). Sitemap über `@astrojs/sitemap`. Englische Seiten haben englische URL-Segmente (`/en-de/outage/…`).

Neues Land: Markt in `markets.ts` ergänzen und Locales in `i18n.ts` eintragen. Neue Sprache: Wörterbuch in `i18n.ts` ergänzen.

## Störungsmeldungen und Benachrichtigungen

Läuft als Cloudflare Pages Functions (`functions/`) mit der D1-Datenbank `funkloch-check` (Binding `NOTIFY_DB`, Preview nutzt `funkloch-check-preview`). Logik in `src/server/`, Texte in `src/lib/notify-text.ts` und `src/server/messages.ts`, Schema in `migrations/notify/`.

| Teil | Wo |
| --- | --- |
| „Störung melden“ | Störungsseite → `POST /api/report`. Eine Meldung pro Person, Ort und Stunde (gesalzener, täglich wechselnder IP-Hash). Ab `OUTAGE_THRESHOLD` Meldungen in der letzten Stunde (`src/data/outages.ts`) gilt eine Störung. |
| Zweit-SIM als Ausweg | `SecondSim.astro` direkt unter dem Meldekasten: günstigster monatlich kündbarer Tarif je anderem Netz, mit dessen Live-Status. Die Empfehlung überspringt Netze, die in der Stadt selbst gestört sind. Länder ohne geprüfte Tarife (AT, CH) zeigen nur Marke und Netz, keine Preise. Texte in `src/lib/outage-text.ts`, SubID `…-outage-zweitsim-<netz>-<stadt>-<ziel>`. |
| Live-Zahlen | `functions/[locale]/[section]/[carrier]/[city].ts` schreibt Status, Zähler und Verlauf der letzten 24 Stunden per HTMLRewriter in die statische Störungsseite (Cache 60 s). Ohne Datenbank bleibt die Seite wie gebaut. |
| Störungs-Abo | `Notify.astro` auf jeder Störungsseite, Netz + Stadt oder ganzes Land. Ab der dritten Benachrichtigung nennt die Nachricht den günstigsten Tarif in einem anderen Netz. |
| Vertragsende-Erinnerung | `Notify.astro` auf der Startseite. Erinnert 42 und 14 Tage vor Ende der Mindestlaufzeit, mit dem passenden Tarif im besten Netz aus dem Standort-Check (Adressen werden nicht gespeichert). |
| Kanäle | Web-Push ohne Fremddienst (VAPID + Verschlüsselung in `src/server/webpush.ts`, Service Worker `public/sw.js`) und E-Mail mit Double-Opt-in über Cloudflare Email Service. Abmeldelink und `List-Unsubscribe` in jeder Mail. |
| Zeitplan | `.github/workflows/notify-cron.yml` ruft alle 3 Stunden `POST /api/cron` auf: Erinnerungen, liegengebliebene Störungs-Benachrichtigungen, Löschen alter Daten (unbestätigt 48 h, Meldungen 30 Tage). |

**Variablen im Pages-Projekt:** `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `IP_SALT`, `CRON_SECRET` (gleicher Wert als GitHub-Secret `CRON_SECRET`). Für E-Mail zusätzlich `EMAIL_ACCOUNT_ID`, `EMAIL_API_TOKEN` (Cloudflare-API-Token mit „Email Sending: Edit“) und `MAIL_FROM` (z. B. `Netzcheck <hinweis@funkloch-check.de>`). Ohne diese drei bietet die Seite nur Push an. E-Mail an beliebige Empfänger braucht bei Cloudflare den Workers-Paid-Plan und eine eingerichtete Absender-Domain (Email Service → Onboard Domain).

**Bindings per API ändern:** Ein PATCH auf `deployment_configs.*.d1_databases` ersetzt die ganze Liste. Immer alle Bindings mitschicken (`DB` gehört zum Netztest, `NOTIFY_DB` zu den Benachrichtigungen). Keine `wrangler.toml` einchecken, sie würde die Dashboard-Bindings ersetzen.

**Lokal testen:** temporäre `wrangler.toml` (nicht einchecken) mit `pages_build_output_dir = "dist"` und einem `[[d1_databases]]`-Eintrag (`binding = "NOTIFY_DB"`, `database_id = "local"`, `migrations_dir = "migrations/notify"`), Variablen in `.dev.vars`, dann `npx wrangler d1 migrations apply funkloch-check --local`, `npm run build` und `npx wrangler pages dev dist`.

## Tarife aktualisieren

Deutschland: in `src/data/tariffs/de.ts` Preis, GB oder Laufzeit ändern, `source` auf die geprüfte Seite setzen und `TARIFFS_DE_CHECKED` auf das Prüfdatum. Das Datum steht als „Preise geprüft am …“ unter jeder Tarifliste. Aktionspreise: `price` ist der Startpreis, `priceAfter` der Preis danach. Prepaid mit 4-Wochen-Abrechnung bekommt `billing: "4weeks"`, Sortierung und Budget rechnen dann mit 13/12 des Preises. „Zum Angebot“ führt auf `url` (Tarifseite des Anbieters). Partnerlinks kommen in `affiliateUrl`, haben Vorrang und bekommen über `offerUrl()` die SubID. Mindestens alle 4 Wochen prüfen, Aktionen enden oft zum Monatswechsel.

Familientarife (Zusatz-, Plus- und Partnerkarten): `src/data/tariffs/family-de.ts`, gleiche Regeln mit Quelle und Prüfdatum. Der Hauptvertrag kommt aus `de.ts`, `mains` nennt die erlaubten Tarifnamen. Für Österreich und die Schweiz gibt es noch keine Familienangebote; dort rechnet der Familienmodus mit einem Einzelvertrag pro Person.

## Teilen und Familienmodus

- **Ergebnis teilen:** Unter jedem Ergebnis erzeugt `ShareBox.astro` im Browser ein Bild (1080 × 1080) und einen Link `/<locale>/r/?t=…&s=…#…`. Im Query stehen nur Überschrift und ein Wert pro Netz, die Orte stehen im `#`-Teil, den Browser nie an den Server schicken. Gespeichert wird nichts. Hausnummern werden weggelassen, Straßen nur auf Wunsch mitgesendet.
- **Link-Vorschau:** `functions/[locale]/r/index.js` ist eine Cloudflare Pages Function, die für geteilte Links Titel und Beschreibung umschreibt („Unsere WG: Telekom 92, O2 41“). Pages erkennt den Ordner `functions/` automatisch. Lokal testen: `npm run build && npx wrangler pages dev dist`.
- **Vorschaubilder:** `public/og/*.png`, erzeugt mit `node scripts/og/render.mjs` (braucht Playwright mit Chromium).
- **Familienmodus:** `/de-de/familie/`, `/en-de/family/`. Gemeinsames Zuhause plus Arbeits- oder Schulort je Person, Kinderkarten, Datenvolumen pro Person. „Familie einladen“ teilt einen Link, der den Stand im `#`-Teil trägt; jede Person ergänzt ihren Ort und schickt den Link zurück.

## Nächste Schritte

1. **Abdeckungsdaten AT/CH:** Deutschland nutzt amtliche Daten (siehe oben). Für Österreich Betreiber-Open-Data und RTR-Netztest (CC BY 4.0), für die Schweiz BAKOM prüfen.
2. **Echte Tarife und Affiliate:** Erlösmodell ist Affiliate-Provision. Bei Partnerprogrammen anmelden (z. B. über AWIN oder financeAds, die viele Mobilfunkmarken führen, oder direkt bei Marken wie fraenk/congstar) und die Deeplinks in `affiliateUrl` je Tarif eintragen. `offerUrl()` hängt eine SubID an (Seite, Netz, Stadt, Position), damit sichtbar wird, welche Störungsseiten Umsatz bringen. Bis ein Link freigegeben ist, führt der Button zur Websuche nach dem Tarif. Links tragen `rel="sponsored"`, und neben jeder Tarifliste steht der Anzeigenhinweis (Kennzeichnungspflicht).
3. **Echte Störungen:** Nutzermeldungen und Live-Zahlen auf den Störungsseiten laufen (siehe oben). Offen: Störungsübersicht und Startseiten-Links zeigen noch Beispielstatus, Statusseiten der Netze als zweite Quelle.
4. **Search Console:** Domain in der Google Search Console bestätigen und `sitemap-index.xml` einreichen.
5. **Datenschutz:** Schriften und Geocoder für den Live-Betrieb selbst hosten bzw. vertraglich absichern (DSGVO), Impressum und Datenschutzerklärung ergänzen.

## Störungen

Es gibt für Deutschland, Österreich und die Schweiz keine freie, kommerziell nutzbare Live-Quelle für Mobilfunkstörungen (Stand Dezember 2026): Die Netzbetreiber bieten nur Adressabfragen ohne API, Downdetector ist kostenpflichtig, die Daten von Cloudflare Radar (CC BY-NC 4.0) und IODA (nur Forschung und Lehre) sind nicht für kommerzielle Seiten freigegeben, und die Bundesnetzagentur veröffentlicht keine Störungen. Scraping der Betreiberseiten ist ausgeschlossen.

Deshalb kommen Störungen aus den Meldungen der Besucher („Störung melden“, Tabelle `reports` in D1 `NOTIFY_DB`):

- **Stadt:** ab `OUTAGE_THRESHOLD` (10) Meldungen in der letzten Stunde gilt ein Netz in einer Stadt als gestört.
- **Landesweit:** ab `NATIONWIDE_THRESHOLD` (25) Meldungen in der letzten Stunde über alle Städte, oder wenn mindestens `NATIONWIDE_CITIES` (3) Städte je `NATIONWIDE_CITY_MIN` (3) Meldungen haben. Dann zeigen Übersicht und alle Stadtseiten des Netzes einen Hinweis.
- Die Seiten werden statisch ohne Meldungen gebaut. Die Pages Functions unter `functions/[locale]/[section]/` lesen bei jedem Aufruf eine Abfrage pro Land aus D1 und setzen Zahlen, Diagramm und Status per `HTMLRewriter` ein (Cache 60 s), damit auch Suchmaschinen die aktuellen Werte sehen.
- **SEO-Aktualität:** Bei Meldungen tragen `<title>` und `meta description` (auch `og:`) die Live-Zahlen und die Uhrzeit, etwa „O2 Störung Berlin: 14 Meldungen, Stand 08:14“ (`src/lib/outage-seo.ts`). Ohne Störung bleibt der normale Titel. Jede Störungsseite zeigt „Stand: … Uhr · letzte Meldung vor …“.
- **Schnellmeldung:** Auf der Übersicht kann man Netz und Stadt wählen und direkt melden, ohne erst die Stadtseite zu öffnen.
