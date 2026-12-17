# Abdeckungsdaten: Quellen, Lizenzen, Stand

Stand der Recherche: 17.12.2026. Gesucht waren Daten zur Mobilfunkabdeckung, die wir **kommerziell** (Affiliate-Seite) nutzen dürfen, möglichst **pro Netzbetreiber** und **pro Ort**. Lizenzen bitte vor einer Veröffentlichung noch einmal auf der Quellseite prüfen.

## Eingebaut

| Land | Quelle | Inhalt | Lizenz | Wo im Code |
| --- | --- | --- | --- | --- |
| DE | [Bundesnetzagentur, Mobilfunk-Monitoring](https://gigabitgrundbuch.bund.de/GIGA/DE/MobilfunkMonitoring/start.html) | je Betreiber (Telekom, Vodafone, O2, 1&1) und Technik (2G/4G/5G/5G SA), 100-m-Raster, halbjährlich | [dl-de/by-2-0](https://www.govdata.de/dl-de/by-2-0) | `scripts/coverage/build-de.mjs` |
| AT | Versorgungsdaten von [A1, Magenta, Drei](https://www.rtr.at/TKP/was_wir_tun/telekommunikation/spectrum/framework/Open_Data.de.html) nach der [RTR-Schnittstelle](https://www.rtr.at/TKP/was_wir_tun/telekommunikation/spectrum/bands/3600MHz/Spectrum3600MHz_OpenData.de.html) | je Betreiber, typische und maximale Datenrate (Down/Up) je 100-m-Zelle, getrennt nach Auktion: F 7/16 (3,6 GHz = 5G) und F 1/16 (700/1500/2100 MHz), etwa quartalsweise | CC BY 4.0 (steht in jeder Zeile) | `scripts/coverage/build-at.mjs` |

Österreich nutzt **dasselbe 100-m-Raster (ETRS-LAEA)** wie Deutschland. Kacheln, Abfrage im Browser und Stadtwerte sind deshalb gemeinsam. Umrechnung: 3,6 GHz versorgt → 5G; 700/1500/2100 MHz mit typisch ≥ 2 Mbit/s → 4G; darunter → schwach (wie „nur 2G“). Die Dateien enthalten nur die Auktionsbänder. Die RTR baut ihre eigene [Abdeckungskarte](https://frq.rtr.at/de) aus denselben Daten.

Bekannte Dateien (die Action sucht auf den Seiten nach neueren `.csv`-Links und nimmt diese bevorzugt):

- Magenta: [SPEED_26Q3.csv](https://www.magenta.at/content/dam/magenta_at/csv/versorgungsdaten/SPEED_26Q3.csv) (F 1/16), [SPEED_5G_26Q3.csv](https://www.magenta.at/content/dam/magenta_at/csv/versorgungsdaten/SPEED_5G_26Q3.csv) (F 7/16)
- Drei: [700/1500/2100 MHz](https://www.drei.at/media/common/info/netzabdeckung/h3a-versorgung-rohdaten-700-1500-2100.csv) (579 MB), [3,5 GHz](https://www.drei.at/media/common/info/netzabdeckung/h3a-versorgung-rohdaten.csv) (225 MB)
- **A1: direkter Link noch nicht gefunden.** Die RTR-Seite nennt nur die Veröffentlichungsseite von A1. Die Action sucht auf der RTR-Seite danach. Findet sie nichts, bleibt Österreich bei Beispieldaten (sonst stünde A1 überall als „kein Netz“ da). Dann den Link von A1 in `scripts/coverage/sources.json` unter `AT.files` eintragen.

Nicht verwendet, aber in denselben Dateien: LIWEST, Salzburg AG, Holding Graz (Graz New Radio), MASS Response (regionale 5G-Netze ohne Endkundentarife).

## Schweiz: nur gesamt, nicht pro Betreiber

| Quelle | Inhalt | Lizenz | Stand |
| --- | --- | --- | --- |
| BAKOM [4G-Verfügbarkeit](https://opendata.swiss/de/dataset/4g-lte-lte-a-verfugbarkeit), [5G-Verfügbarkeit](https://opendata.swiss/de/dataset/5g-nr-verfugbarkeit) (geo.admin.ch `ch.bakom.mobilnetz-4g/-5g`) | Anzahl der Betreiber (0–3), die eine 100-m-Zelle draußen mit 4G bzw. 5G versorgen. Welcher Betreiber, steht nicht drin. | opendata.swiss „Open use, must provide the source“ (kommerziell erlaubt). Die STAC-Sammlung nennt „proprietary“ mit Verweis auf disclaimer.admin.ch, bitte vor Einbau bestätigen. | Daten April 2026, aktualisiert Okt. 2026 |
| BAKOM [Antennenstandorte](https://opendata.swiss/de/dataset/mobilfunkanlagen) und [5G-Antennen](https://opendata.swiss/de/dataset/5g-mobilfunknetze-nr-antennenstandorte) | Standorte mit Technik und Leistungsklasse, ohne Betreiber | wie oben | laufend |

Es gibt nur WMS/WMTS, keine Datei. Die Action schreibt deshalb vorerst nur ins Log, was die Ebenen hergeben (`scripts/coverage/inspect-ch.sh`). Danach lässt sich entscheiden: Karte im 100-m-Raster abtasten und als „x von 3 Netzen mit 5G“ zeigen, oder pro Adresse live bei geo.admin.ch nachfragen. Pro Betreiber bleibt für die Schweiz nur: Betreiberkarten (nicht scrapen), eigene Messungen (Netztest) oder kommerzielle Daten.

## Weitere Länder (für später)

| Land | Quelle | Inhalt | Lizenz | Eignung |
| --- | --- | --- | --- | --- |
| FR | ARCEP [Mon Réseau Mobile](https://www.data.gouv.fr/datasets/mon-reseau-mobile/), Rohdateien unter `data.arcep.fr/mobile/` | theoretische Abdeckung je Betreiber und Technik (4G quartalsweise, 2G/3G halbjährlich), dazu Messkampagnen, Crowdsourcing, Standorte | Licence Ouverte (Etalab), kommerziell erlaubt | sehr gut, pro Betreiber. Polygone statt Raster, also auf unser Raster umrechnen |
| UK | Ofcom [Connected Nations, Data downloads](https://www.ofcom.org.uk/phones-and-broadband/coverage-and-speeds/connected-nations-2025/data-downloads-2025) | Mobilabdeckung je Betreiber (EE, Three, Virgin Media O2, Vodafone), nach Postleitzahl und Gebiet | Ofcom-Weiterverwendungsbedingungen, Lizenz vor Einbau prüfen | gut, pro Betreiber, aber nicht als Raster |
| US | FCC [National Broadband Map, Mobile](https://help.bdc.fcc.gov/hc/en-us/articles/43909220634651-How-to-Download-Mobile-Broadband-Coverage-Data-from-the-FCC-s-National-Broadband-Map) | je Anbieter und Technik (4G, 5G 7/1, 5G 35/3), H3-Sechsecke (Auflösung 9) und Rohabdeckung, Shapefile/GeoPackage | US-Behördendaten, Nutzungsbedingungen der FCC prüfen | gut, pro Betreiber |
| BE | BIPT [Open Data](https://www.bipt.be/operators/publication/open-data) | Abdeckung aller drei Netze zusammen je Gemeinde | nicht angegeben | schwach |
| weltweit | [OpenCelliD](https://opencellid.org) (auch als [PMTiles](https://source.coop/smartmaps/opencellid)) | Funkzellen-Standorte je Netz (MCC/MNC) aus Crowdsourcing, keine Abdeckung | CC BY-SA 4.0: kommerziell erlaubt, abgeleitete Datenbank muss gleich lizenziert werden | nur als Hinweis „Masten in der Nähe“, Share-alike beachten |

## Bewusst nicht verwendet

- **Ookla Open Data** (Speedtest-Kacheln): CC BY-NC-SA, nicht kommerziell.
- **Betreiberkarten** (Telekom, Vodafone, Swisscom …): kein Scraping, Nutzungsbedingungen verbieten es meist.
- **nPerf, Opensignal, GSMA/Collins Bartholomew**: nur mit kostenpflichtiger Lizenz.
- **Mozilla Location Service**: 2024 eingestellt. Nachfolger beaconDB bietet keine Datenexporte mit klarer Lizenz an.

## Störungen

Weiterhin keine freie Quelle. Eigene Nutzermeldungen sind eingebaut, Downdetector Enterprise wäre kostenpflichtig.
