# SUMMARY – Wetterschwung (Wetter-App)

Stand: 18.12.2026 · Pausiert (Abo-Ende).

## Worum es geht
Web-App (HTML/CSS/JS, Chart.js, Leaflet/OpenStreetMap), die durch die Zeit reist: 1940 → heute → nächste Wochen → Klimaprojektionen 2050.
Für Datenanalysten **und** Kinder (Kinderseite mit bewegten Tierfiguren, „Wetter-Küche“ mit Zauberkessel, Sammelalbum, Geräuschen).
Wetterkarte mit Isobändern/Strömung, Zeitreise (Tempo, Schrittweite, rückwärts, 7 Tage Vergangenheit), Satellitenansicht.
Grobe Aussage ohne API-Abruf über ein vorberechnetes Deutschland-Raster (GitHub Action in `.github/`).

## Wo was liegt
- Lokal: `C:\Users\Felix\Desktop\Data Smart Point\Claude\wetter`
- GitHub: https://github.com/Gittertier4872/Wetterschwung- (GitHub Pages)
- Planung/Entscheidungen: `PLANUNG.md` (ausführlich, Mobile First, Scrollytelling)
- Dateien: `index.html`, `vergleich.html`, `css/`, `js/`, `bilder/`, `werkzeuge/`

## Starten
Lokal z. B. `python -m http.server 8080 --bind 127.0.0.1`, dann http://127.0.0.1:8080 öffnen. Keine eigenen API-Keys (freie Wetter-APIs).

## Letzter Stand
Arbeitsverzeichnis war sauber; letzter Commit „Bewegte Tierfiguren statt Emojis auf der Kinderseite“.

## Memory-Daten
- GitHub-Benutzer gittertier4872; lokale Dienste über 127.0.0.1.

## Nächste Schritte (offen)
- Prüfen, ob alle Commits auf GitHub gepusht sind (`git status` zeigt „ahead“?). Weitere Ideen in `PLANUNG.md`.
