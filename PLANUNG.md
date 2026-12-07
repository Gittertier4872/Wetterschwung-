# Wetterschwung – Planung

Eine Wetter-App, die durch die Zeit reist: von 1940 über das Wetter von heute
und die nächsten Wochen bis zu den Klimaprojektionen für 2050.
Für Datenanalysten **und** ihre Kinder.

Stand der Planung: 07.12.2026 (wird laufend ergänzt)

---

## 1. Grundentscheidungen

| Thema | Entscheidung |
|---|---|
| Art der App | Web-App (HTML, CSS, JavaScript), läuft im Browser |
| Code-Aufbau | Getrennte Dateien: `index.html`, `vergleich.html`, `style.css`, `app.js` + gemeinsame JS-Module (z. B. API-Abrufe, Zwischenspeicher), die beide Seiten nutzen |
| Bibliotheken | Chart.js (Diagramme), Leaflet + OpenStreetMap (Karte), beide über CDN |
| Ortswahl | Suchfeld (Geocoding-API) **und** Klick auf die Karte |
| Startort | Zuletzt gewählter Ort (gespeichert im Browser, `localStorage`), beim ersten Start ein Standardort |
| Seitenaufbau | Eine lange Seite zum Scrollen („Scrollytelling“) |
| Vorgehen | Erst alle Bereiche grob anlegen, dann schrittweise verfeinern |
| Versionierung | Git lokal + öffentliches GitHub-Repository **Wetterschwung**, online über GitHub Pages |
| Geräte | **Mobile First & responsive:** Grundlayout fürs Handy, ab 600 px Tablet-, ab 1000 px Desktop-Layout; Tippflächen mind. 44 px; Tabellen seitlich wischbar; Diagramme passen sich der Breite an |
| Design Profi | **Ruhig & editorial:** Papierweiß, eine Akzentfarbe (Tintenblau), Serifen-Überschriften, feine Linien statt Kästen, nummerierte Kapitel |
| Design Kind | **Eigene Farbwelt:** Creme, Orange, Türkis, runde Formen, größere Schrift (nur CSS-Variablen werden getauscht) |
| Symbole | Keine Gesichts-Emojis; Wetter- und Tiersymbole bleiben |
| Laden | Abschnitte laden erst beim Hinscrollen; alle Antworten werden zwischengespeichert (IndexedDB) |

### Dateistruktur

```
index.html          Hauptseite (lange Seite)
vergleich.html      Standortvergleich
css/style.css       Aussehen (beide Seiten, beide Modi)
js/api.js           Abrufe + Zwischenspeicher          ┐
js/statistik.js     Mittelwert, Quantile, RMSE, Trend  │
js/orte.js          Suche, Startort, Karte             │ gemeinsam
js/daten.js         Datenschicht: holen + aufbereiten  │
js/ui.js            Modus, Diagramme, Formatierung     │
js/kinder.js        Tiere, Hinweise, Quiz, Koffer      ┘
js/daten/*.js       Wettercodes, Tiere, Hinweis-Regeln (reine Daten, leicht erweiterbar)
js/app.js           nur Hauptseite
js/vergleich.js     nur Vergleichsseite
```

## 2. Zwei Modi (Umschalter)

**Profi-Modus** (für Datenanalysten): Diagramme, Perzentile, Rohwerte,
Modellgewichte, frei wählbare Auswertungszeiträume.

**Kinder-Modus** (6–9 Jahre): einfache Sprache, große Icons, kaum Zahlen.
- **Alltags-Hinweise** aus den Daten, z. B.
  - „Besser die Wäsche jetzt nicht mehr raushängen.“ (Regenwahrscheinlichkeit der nächsten Stunden)
  - „Wenn es so heiß wird, muss das Freibad dichtmachen.“ (heiße Tage in den Klimaszenarien)
- **Alltags-Vergleiche**: „so warm wie Badewasser“, „Wind wie beim Fahrradfahren bergab“
- **Quiz & Schätzen**: „War es 1950 wärmer oder kälter als heute?“
- **Wetterfrosch-Wette**: Welches Modell („Wetterfrosch“) hat diese Woche am besten geraten?

- **„Perfekt für …“ – Tiere zum Wetter**
  - Tiere, die sich freuen: „Perfekt für Schnecken und Frösche 🐌🐸“ (Regen), „Perfekt für Eidechsen 🦎“ (Sonne)
  - Tiere, denen das Wetter nicht gefällt: „Der Igel bleibt heute lieber im Laubhaufen 🦔“
  - Aufbau in drei Stufen:
    1. **Ein Satz**, warum: „Schnecken mögen Regen, weil ihre Haut dann nicht austrocknet.“
    2. **Sekundärbereich** in Kindersprache mit mehr Infos (z. B. Wo lebt das Tier? Was macht es bei diesem Wetter?)
    3. **„Mehr Infos“-Knopf**, der weitere Fakten aufklappt
  - Vorkommen: beim heutigen Wetter auf der Hauptseite (ein Tier freut sich, eines versteckt sich),
    im Wetter-Duell des Vergleichs („In München ist Pinguin-Wetter, auf Mallorca Eidechsen-Wetter“)
    und im Quiz („Welches Tier freut sich über dieses Wetter?“)
  - Die Tiere stehen in einer eigenen Datendatei (Tier, Emoji, Wetterbedingung, Satz, Infos), damit man leicht neue ergänzen kann

Die Hinweise kommen aus einem **Regel-Generator** („wenn Bedingung X, dann Spruch Y“), der leicht erweiterbar ist.

## 3. Abschnitte der Seite (Reihenfolge von oben nach unten)

### 3.1 Kopf: Ort wählen
Suchfeld mit Vorschlägen + Karte zum Anklicken. Umschalter Profi/Kind.

### 3.2 Jetzt
- Aktuell: Temperatur, gefühlte Temperatur, Wetterlage, Wind, Luftfeuchte
- Stündlich: Verlauf der nächsten 24 Stunden
- 7 Tage: Höchst-/Tiefstwerte, Regenwahrscheinlichkeit

### 3.3 Szenarien (bis ca. 35 Tage) – Ensemble-API
- **Multi-Modell-Topf**: alle Ensemble-Läufe mehrerer Modelle zusammen
- **Gewichtung nach Trefferquote**: Modelle, die am gewählten Ort zuletzt genauer waren, zählen mehr (Gewichte im Profi-Modus sichtbar)
- Variablen: Temperatur, Niederschlag, Wind & Böen, Bewölkung/Sonne
- Darstellungen:
  - Fächerdiagramm (Median + 50-%- und 80-%-Band)
  - Spaghetti-Plot (alle Läufe als Linien)
  - Wahrscheinlichkeiten („Regen am Samstag? 68 %“)
  - Szenario-Karten (bestes / wahrscheinlichstes / schlechtestes Szenario)
- Hinweis: Je weiter in der Zukunft, desto weniger Modelle sind im Topf (ICON-D2 nur 2 Tage, ECMWF/KI-Modelle 15 Tage, GFS 0.5° bis 35 Tage).

### 3.4 Prognose-Genauigkeit – Previous-Runs-API
- **Mehrere Auswertungszeiträume parallel**, frei festlegbar (z. B. „letzte 7 Tage“, „letzte 30 Tage“, „Sommer 2026“)
- Modell-Rangliste (mittlerer Fehler pro Modell)
- Fehler nach Vorlauf (1 bis 7 Tage vorher)
- „Vorhergesagt vs. eingetreten“ (Linien für 1, 3 und 7 Tage Vorlauf)
- Liefert die Gewichte für den Multi-Modell-Topf (3.3)

### 3.5 Früher (1940 bis heute) – Historical-API
- Gleicher Kalendertag in einem frei wählbaren Jahr
- Vergleich mit dem Klima-Normalwert (1961–1990 und 1991–2020)
- Langzeit-Trend (Jahresmittel, „Warming Stripes“)
- Extremwerte am Ort seit 1940 (heißester, kältester, nassester Tag)

### 3.6 Zukunft (bis 2050) – Climate-API
- 7 Klimamodelle (CMIP6 HighResMIP) im Vergleich, Streuung = Unsicherheit
- „Wovon hängt es ab?“: Erklärtexte zu Emissionen, Modellunterschieden und Zufall
- Ehrlicher Hinweis: nur **ein** Emissions-Szenario (nahe RCP8.5, hohe Emissionen);
  Klimamodelle zeigen Trends, keine Vorhersage für einen bestimmten Tag

### 3.7 Fußzeile: Quellen
- „Weather data by Open-Meteo.com“ mit Link, Lizenz CC BY 4.0 – zusätzlich neben jedem Datenbereich
- CMIP6-Programm als Quelle der Klimaprojektionen
- Kartendaten © OpenStreetMap-Mitwirkende

## 4. Verwendete Open-Meteo-APIs (kein API-Schlüssel nötig)

| API | Adresse | Wofür |
|---|---|---|
| Forecast | `https://api.open-meteo.com/v1/forecast` | Jetzt, Stündlich, 7 Tage |
| Geocoding | `https://geocoding-api.open-meteo.com/v1/search` | Ortssuche |
| Ensemble | `https://ensemble-api.open-meteo.com/v1/ensemble` | Szenarien |
| Previous Runs | `https://previous-runs-api.open-meteo.com/v1/forecast` | Prognose-Genauigkeit |
| Historical | `https://archive-api.open-meteo.com/v1/archive` | Früher (ab 1940, ca. 5 Tage Verzögerung) |
| Climate | `https://climate-api.open-meteo.com/v1/climate` | Zukunft bis 2050 |

**Ensemble-Modelle (Auswahl):**

| Modell | Läufe | Reichweite |
|---|---|---|
| ICON-D2-EPS (DWD) | 20 | 2 Tage |
| ICON-EU-EPS (DWD) | 40 | 5 Tage |
| ECMWF IFS 0.25° | 51 | 15 Tage |
| ECMWF AIFS 0.25° (KI) | 51 | 15 Tage |
| Google WeatherNext 2 (KI) | 64 | 15 Tage |
| GFS Ensemble 0.5° | 31 | 35 Tage |

**Grenzen und Regeln:**
- Kostenlos nur für nicht-kommerzielle Nutzung (keine Werbung, kein Abo)
- Max. 600 Abrufe/Minute, 5.000/Stunde, 10.000/Tag
- Previous-Runs-Daten für die meisten Modelle erst ab Januar 2024
- Historische „echte“ Werte (ERA5) erst mit ca. 5 Tagen Verzögerung

## 5. Auswertung der Prognose-Genauigkeit (Details)

| Thema | Entscheidung |
|---|---|
| Fehlermaß | **RMSE** (Wurzel des mittleren quadrierten Fehlers); bestraft große Ausreißer stärker |
| Modell-Gewicht im Topf | Gewicht ∝ 1 / RMSE², normiert auf Summe 1 (pro Variable) |
| Referenz „eingetreten“ | **Kombiniert:** ERA5-Reanalyse, wo verfügbar (älter als ca. 5 Tage); für die letzten Tage die aktuellste Modellanalyse (Previous Day 0), als *vorläufig* markiert |
| Auswertungszeiträume | **Liste + Zeitstrahl, miteinander verbunden:** Zeiträume mit Name, Start, Ende und Farbe; Vorlagen (letzte 7/30/90 Tage) per Klick; eigene per „+ Zeitraum“ oder durch Aufziehen auf dem Zeitstrahl; Ergebnisse nebeneinander; gespeichert im Browser |

## 6. Standortvergleich (eigene Seite `vergleich.html`)

Öffnet sich per Button in einem neuen Browser-Tab. Hauptseite und Vergleich
lassen sich nebeneinanderlegen.

| Thema | Entscheidung |
|---|---|
| Anzahl Orte | Beliebig viele, jeder Ort mit fester Farbe und optional eigenem Namen („Oma in München“) |
| Bereiche | Jetzt & 7 Tage, Szenarien, Prognose-Genauigkeit, Früher & 2050 |
| Hauptdarstellung | **Karte mit Werten:** alle Orte als Punkte, eingefärbt nach Wert oder Unterschied |
| Unterschiedsansicht | Vier Bezugsarten zur Auswahl: |
| | • **Bezugsort:** ein Ort ist die Basis („+2,3 °C wärmer als Zuhause“) |
| | • **Mittel aller Orte:** Abweichung vom Durchschnitt der gewählten Orte |
| | • **Paarweise:** zwei Orte auswählen, A minus B |
| | • **Eigenes Klima:** Abweichung vom eigenen Normalwert („Wo ist es heute am ungewöhnlichsten?“) |
| API-Grenze | Zwischenspeicher im Browser (z. B. 1 Stunde); vor großen Abfragen zeigt die App die Zahl der nötigen Abrufe und fragt nach |
| Kinder-Modus | **Wetter-Duell** (Gewinner-Pokal pro Kategorie: „Wärmer: Oma in München“) und **Koffer-Packen** („Was muss in den Koffer, wenn wir nach Hamburg fahren?“) |

## 7. Startort

Beim allerersten Start fragt die App einmal nach dem Standort.
Wird das abgelehnt, zeigt sie **Berlin**. Danach gilt immer der zuletzt gewählte Ort.

**Datenschutz-Schalter „Standort nie verwenden“** (bei der Ortswahl, Profi-Ansicht):
- dauerhaft im Browser gespeichert; ist er an, fragt die App nie nach dem Standort
- beim Einschalten wird ein vom Gerät ermittelter Standort gelöscht (Hauptseite und Vergleichsliste) und durch Berlin ersetzt
- Orte lassen sich dann nur über Suche oder Kartenklick wählen

## 8. Erkenntnisse aus dem Gerüst (07.12.2026)

- **Abruf-Zählung:** Open-Meteo zählt große Abrufe mehrfach (> 2 Wochen oder > 10 Variablen;
  ein Ensemble-Abruf zählt laut Doku schon als 4). Ein Test mit allen Ensemble-Modellen +
  allen Klimamodellen hat das Minutenlimit sofort ausgeschöpft → Laden beim Hinscrollen + Zwischenspeicher.
- **Modellnamen in Antworten** weichen von den Abfrage-Namen ab (z. B. `gfs05` → `ncep_gefs05`).
- **Google WeatherNext 2** hat keine Daten in der Previous-Runs-API → bekommt das mittlere Gewicht.
- **ICON-D2 und ICON-EU** werden beide über `icon_seamless` bewertet (gleiches Gewicht).
- Erste Messung Berlin (letzte 14 Tage): KI-Modell **ECMWF AIFS** hatte den kleinsten Fehler (RMSE 1,3 °C).

## 9. Offene Punkte zum Verfeinern

- ICON-Familie zählt im Topf zurzeit doppelt (zwei Modelle, eine Bewertung) – aufteilen?
- Genauigkeit nur für Temperatur – auch für Niederschlag/Wind?
- Kartenklick zeigt nur Koordinaten (Open-Meteo hat keine Rückwärtssuche)
- Mehr Tiere für „normales“ Wetter (bei bewölktem, kühlem Wetter passt oft nur der Igel)
- Diagramm-Legende der Klimamodelle ist auf dem Handy groß
- GitHub-Repository anlegen und GitHub Pages einrichten

## 10. Ladezeiten & Kontingent (Dez. 2026)

- Gemessene Kosten (Header `X-RateLimit-Cost`): Vorhersage „Jetzt“ ≈ 1,5 · Ensemble ≈ 190 · Archiv seit 1940 ≈ 1150 · Klima 1950–2050 ≈ 3500 Punkte pro Ort.
- Grenzen pro API: 600/Minute, 5000/Stunde, 10000/Tag.
- Strategie: alle Bereiche parallel im Hintergrund, pro API eine Warteschlange; die App liest das Restkontingent aus den Headern und wartet nur auf das **Minuten**-Limit (Hinweis unten mit Countdown). Ist das Stunden- oder Tages-Limit erreicht, kommt sofort eine verständliche Meldung.
- Ensemble in zwei Abrufe geteilt (Modelle bis 15 Tage / Modelle bis 35 Tage); Archiv in 4 Teile (alte Jahrzehnte 30 Tage gespeichert, laufendes Jahr 1 Tag).
- Klima-API: nur bis 2050 verfügbar – **2100 bietet Open-Meteo nicht an**.

## 11. Schneedetektiv (Kinder)

- Unterschieden: Flocken (≥ 0,1 cm Neuschnee), richtiger Schnee (≥ 1 cm), Schneedecke (≥ 1 cm liegend).
- Zuletzt: ERA5-Archiv + letzte 7 Tage aus der Vorhersage.
- Nächstes Mal: 16 Tage Vorhersage → bis 35 Tage Szenario-Wahrscheinlichkeit → danach Schnee-Kalender (Mittel 1991–2020 je Monat) als Ausblick für ein Jahr; das ist **keine** Vorhersage.

## 12. Wetter als Bild & mehr Interaktion (Dez. 2026)

**Kinder**
- Animierter Himmel (Sonne/Mond, Wolken, Regen, Schnee, Blitz, Nebel, Sterne) und Seitenfarben passend zum Wetter.
- Thermometer, Regenglas (Regen der nächsten 24 h) und Windrad (dreht sich je nach Wind).
- Wetter-Mixer: Temperatur, Wind, Sonne/Regen/Schnee selbst einstellen → Himmel, Tiere und Koffer reagieren; Wetterkunde-Hinweise (z. B. Schnee bei 20 °C).
- Tier-Lexikon mit Filtern (Heute, Regen, Sonne, Kälte, Hitze, Wind); 25 Tiereinträge, Steckbriefe (wohnt, frisst, Größe, Alter, Wetter-Trick) in `js/daten/tier-steckbriefe.js`.

**Profi**
- Zeitschieber über 7 Tage (stündlich), klebt unter der Kopfzeile; Abspielen-Knopf; Klick ins Diagramm oder auf einen Tag springt dorthin.
- Wetterkarte der Umgebung: 5 × 5 Raster (ca. 20 km, 25 Kostenpunkte), Ebenen Temperatur/Niederschlag/Wind, Skala passt sich der Umgebung an, Klick auf eine Kachel zeigt alle Werte.

**Leistung**
- Animationen nur über transform/opacity, pausieren außerhalb des Bildes und im Hintergrund-Tab, still bei „Bewegung reduzieren“.
- Beim Schieben werden Karte, Liste und Diagramm nur aktualisiert, nicht neu gebaut: gemessen ~2 ms pro Schritt (Budget 16,7 ms).
- Versionsnummer (`?v=`) an Skripten/CSS, damit nach einem Update keine alten Dateien aus dem Browser-Speicher kommen. **Bei jeder Änderung hochzählen.**

## 13. Kontingent schonen & Wetterkarte überarbeitet (Dez. 2026)

**Problem:** Nach 1–2 neuen Orten pro Stunde war das Open-Meteo-Kontingent für Archiv/Klima leer (Limit pro Gerät: 600/Min., 5.000/Std., 10.000/Tag).
- **2050 ~4× billiger:** standardmäßig 3 von 7 Klimamodellen (EC-Earth3P-HR, MPI-ESM1-2-XR, CMCC-CM2-VHR4), Zeitraum 1991–2050 statt 1950–2050 (≈ 950 statt ≈ 3.700 Punkte). Alle 7 Modelle optional per Häkchen (≈ 2.200).
- **Früher und 2050 auf Knopfdruck:** automatisch nur, wenn schon gespeichert (`holen(..., {nurSpeicher: true})` kostet nichts). Der Knopf nennt die Kosten in % des Tageskontingents. Kinder: „Zeitreise starten“ und „Schneedetektiv starten“.
- Kostenloses Open-Meteo nur nicht-kommerziell; für kommerzielle Nutzung bräuchte es einen API-Schlüssel auf einem Server (in `.env`, nie im Code).

**Wetterkarte**
- Grundkarte: OpenStreetMap, grau und aufgehellt (CSS-Filter). CARTO wurde verworfen, weil es inzwischen einen API-Schlüssel verlangt.
- Werte als helle Schilder, halbtransparente Flächen mit Rasterlinien, Schalter „Farben“ und „Zahlen“.
- 3D-Säulenansicht (MapLibre GL, wird erst beim Einschalten geladen): Säulenhöhe = Wert, schräge Ansicht, Klick auf eine Säule zeigt alle Werte, läuft mit dem Zeitschieber mit.

## 14. Grobe Aussage ohne API-Abruf (vorberechnetes Raster)

**Ziel:** Für jeden Ort in Deutschland sofort eine grobe Aussage zu Früher, 2050, Schnee und typischem Monatswetter – unabhängig vom Open-Meteo-Kontingent. Genaue Daten weiter per Knopf.

- **Raster:** Deutschland 47–55° N, 5,5–15,5° O, alle 0,5° → 357 Punkte. Reihenfolge: erst das 1°-Raster (99 Punkte, nach ca. 1 Woche fertig), dann die Zwischenpunkte (komplett nach ca. 3–4 Wochen).
- **Kennzahlen je Punkt:** Erwärmung (letzte 30 Jahre vs. 1951–1980), Trend/Jahrzehnt, Schneetage früher/heute, Monatswerte 1991–2020 (Temperatur, Niederschlag, Schneetage ≥ 1 cm und Flockentage), 2050: Erwärmung je Modell + heiße Tage. Nur Zeitfenster werden abgerufen, keine ganzen Reihen.
- **Skript:** `werkzeuge/raster_berechnen.py` (nur Python-Standardbibliothek, fortsetzbar, beachtet Minuten- und Tageslimit, Budget je Lauf über `BUDGET`).
- **GitHub Action:** `.github/workflows/raster.yml`, täglich 02:17 UTC + Knopf „Run workflow“. Schreibt in den eigenen Zweig `raster-daten` (keine Konflikte mit `main`).
- **App:** `js/raster.js` lädt `deutschland.json` von raw.githubusercontent.com und mittelt die bis zu 4 nächsten Punkte (≤ 80 km) mit inverser Distanzgewichtung. Ohne Datei oder außerhalb Deutschlands: einfach keine grobe Aussage.
- **Test:** Rechenlogik mit erfundenen Daten geprüft (ohne Internet). Test-Schalter für eine lokale Datei: `localStorage.setItem('ws-raster-adresse', '/pfad.json')`.

## 15. Wetterkarte neu: Isobänder + Strömung (Dez. 2026)

**Wunsch:** keine Zahlen und keine Blöcke auf der Karte, subtiler, Daten besser vermitteln.

- **Vergleich:** Prototyp `werkzeuge/kartenvergleich.html` mit Farbschleier, Isobändern, Strömung, Punktraster, Relief und Schraffur. An Ostsee (Sturm), Alpen, Schwarzwald, Bremen und Leipzig (Regen) getestet. Entscheidung: **Isobänder + Strömung**, Punktraster auf keinen Fall.
- **Feste Farbskalen:** gleiche Farbe = gleicher Wert (Temperatur −15 bis 35 °C, Regen 0,1–8 mm/h, Wind 0–80 km/h). Linien alle 1 °C bzw. 5 km/h bzw. bei 0,1/0,3/0,7/1,5/3/6 mm.
- **Raster 9 × 9** (81 Punkte, ca. 13 km Abstand) statt 5 × 5 → kostet 81 statt 25 Abrufe pro Ort (wird zwischengespeichert).
- **Technik:** Farbbild nur für den sichtbaren Ausschnitt in Bildschirmauflösung (max. 640 px), Interpolation Catmull-Rom in zwei Schritten, Linien geglättet über das Gefälle. Strömung: bis 1.600 Teilchen in eigener Kartenebene, Farbe = dunklerer Ton der Fläche, pausiert unsichtbar; bei „Bewegung reduzieren“ stehende Linien. Ca. 15 ms pro Zeitschieber-Schritt.
- **Werte:** beim Antippen (an genau dieser Stelle, weich interpoliert) und in der Stufen-Legende (nur Stufen, die gerade vorkommen).
- **Schalter:** Flächen, Windlinien, 3D (Säulen bleiben, ohne Zahlen).

## 16. Wetter-Küche statt Wetter-Mixer (Kinder, Dez. 2026)

**Wunsch:** Der Mixer war langweilig (zwei Regler, drei Knöpfe). Gewählt: alle vier Ideen.

- **Zauberkessel:** Zutaten Sonne, Wasser, Kälte, Wind (je 0–3) antippen oder hineinziehen. Regeln nach echter Wetterkunde ergeben 17 Wetter-Arten (z. B. Sonne + Wasser = Regenbogen, Kälte + Wasser = Schnee, Sonne + viel Wasser + Wind = Gewitter), jeweils mit kindgerechter Erklärung.
- **Lebendige Landschaft (SVG):** Baum schwankt im Wind und wird bei Kälte kahl, Teich friert zu, Pfützen und Wellen bei Regen, Rauch aus dem Schornstein, Blumen öffnen sich bei Sonne, Schneemann, Drachen, Regenbogen, Hagel, Hitzeflimmern. Tiere, die sich freuen, hüpfen herum; die sich verstecken, schauen aus dem Fenster. Antippen öffnet das Tier-Lexikon.
- **12 Aufträge mit Sternen + Sammelalbum** (im Browser gespeichert, keine persönlichen Daten). Alle Wetter-Arten und Aufträge sind erreichbar (alle 256 Mischungen geprüft).
- **Geräusche:** Regen, Wind, Donner, Hagel, Vögel, Blubbern, Jubel – mit Web Audio im Browser erzeugt, keine Dateien. Standard: aus; stumm, wenn weggescrollt.
- **Barrierearm:** alles auch per Tastatur; bei „Bewegung reduzieren“ keine Animationen.
- Code: `js/wetterkueche.js`

## 17. Zeitreise, feste Skalen, große Karte, Satellit (Dez. 2026)

- **Zeitschieber:** Schrittweite wählbar (1 Std., 3 Std., 6 Std., 1 Tag), Tempo wählbar (gemütlich 1,5 s, mittel 0,7 s, schnell 0,3 s pro Schritt). Beides gilt auch für die Pfeile ‹ ›. Gespeichert in `ws-zs-schritt` und `ws-zs-tempo`.
- **Rückwärts abspielen:** eigener Knopf ◀ neben Vor ▶.
- **Vergangenheit:** Knopf „Letzte 7 Tage laden“ holt die Stunden der letzten 7 Tage (Forecast-API mit `past_days`, kostet etwa 1 Abruf) und hängt sie vor die Vorhersage. `z.reihe` ist die Stundenreihe des Zeitschiebers, `z.null` die Stelle von „jetzt“. `z.jetzt.alle` bleibt unverändert (Kinder-Ansicht).
- **Feste Skalen überall:** Temperatur −20 bis 40 °C (Stundenverlauf, Szenarien, Vorhersage-Vergleich, wie das Thermometer), Niederschlag 0–10 mm, Böen 0–120 km/h, Bewölkung 0–100 %, Schneefall 0–5 cm, Prognosefehler 0–6 °C, Jahresmittel −5 bis 20 °C (Früher und 2050). Ortsvergleich: feste Farbskala je Kennzahl (Unterschiede mit festem ±-Bereich). Die Klimastreifen bleiben bewusst Abweichungen vom eigenen Mittel.
- **3D-Säulenansicht entfernt** (Rückmeldung: nicht hilfreich). MapLibre wird nicht mehr geladen.
- **Größere Karte:** drei Ausschnitte im Querformat, jeder wird erst beim Antippen geladen: 200 km (13 × 10 = 130 Punkte), 250 km (15 × 11 = 165), 350 km (17 × 13 = 221). Das Raster enthält immer 7 Tage zurück und 7 voraus (kostet nicht mehr als nur die Vorhersage). Karte höher (Handy 400 px, sonst bis 680 px).
- **Schärfer:** beim Schieben eine schnelle Vorschau, nach kurzer Ruhe neu in voller Bildschirmauflösung (auch Retina).
- **Satellit:** Hintergrund umschaltbar: Karte (OSM, grau) · Satellit (Sentinel-2 cloudless von EOX, CC BY-NC-SA, nur nicht kommerziell) · Satellit mit Wolken (NASA GIBS, VIIRS NOAA-20, Tagesbild des gewählten Tages, für die Zukunft das neueste Bild). Auf dem dunklen Satellitenbild werden die Windlinien hell gezeichnet.

## 18. Bewegte Tierfiguren statt Emojis (Kinder, Dez. 2026)
- Grundlage: Fluent Emoji (flat) von Microsoft, MIT-Lizenz (`bilder/tiere/vorlagen/`, Lizenztext liegt daneben, Hinweis in der Fußzeile).
- Die Vorlagen werden in Teile zerlegt (Beine, Flügel, Kopf …) und ergänzt: Entenbeine, sechs Ameisenbeine, Vogelflügel, Bärenkörper.
  Neu gezeichnet im gleichen flachen Stil: Frosch (seitlich), Feuersalamander, Regenwurm, Hund, Möwe, Spinne.
- Erzeugt werden `js/tierbilder.js` (Figuren) und `css/tiere.css` (Bewegungen) mit `python werkzeuge/tierbilder_bauen.py .`
  – Änderungen nur dort vornehmen, nicht in den erzeugten Dateien. Vorschau: `werkzeuge/tierbilder.html`.
- Jedes Tier hat einen eigenen Ablauf: Kuh rupft Gras und kaut, Kamel legt sich schlafen, Hund setzt sich und wedelt,
  Eichhörnchen fängt eine Nuss, Braunbär richtet sich auf, Eisbär winkt, Frosch fängt eine Fliege, Spinne seilt sich ab,
  Möwe fliegt quer durch die Landschaft und lässt ab und zu einen Klecks fallen.
- Umdrehen wirkt räumlich statt flach: Ameise über eine Vorderansicht, Salamander läuft (von oben) eine Kurve.
- Eidechse → Feuersalamander (freut sich bei Regen, 5–20 °C); neu: Spinne (trocken, 6–22 °C, wenig Wind).
- Lexikon: Figuren stehen still, nur das gezeigte/ausgewählte Tier bewegt sich. „Weniger Bewegung“ im System schaltet alles ab.
