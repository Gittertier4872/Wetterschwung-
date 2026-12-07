/* ==========================================================================
   visuell.js – Das Wetter als Bild statt nur als Zahl.
   Kinder-Ansicht:
     • himmel()    animierter Himmel (Sonne, Wolken, Regen, Schnee, Blitz, Nacht)
     • stimmung()  färbt die ganze Seite passend zum Wetter
     • messer()    Thermometer, Regenglas und Windrad
   Profi-Ansicht:
     • Wetterkarte  Raster rund um den Ort mit Ebenen Temperatur/Niederschlag/Wind
   Alles nur mit HTML, CSS und SVG – keine Bilder, nichts wird nachgeladen.
   Wer im Betriebssystem "Bewegung reduzieren" eingestellt hat, sieht alles still
   (siehe @media (prefers-reduced-motion) im CSS).
   ========================================================================== */

window.WS = window.WS || {};

WS.visuell = (() => {
  const esc = (t) => WS.ui.esc(t);

  // ---- Wetterlage in eine von 7 Bild-Kategorien übersetzen ----------------
  function kategorie(code, wolken = 0) {
    if (code >= 95) return 'gewitter';
    if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'schnee';
    if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'regen';
    if (code === 45 || code === 48) return 'nebel';
    if (code === 3 || wolken >= 85) return 'bedeckt';
    if (code === 2 || wolken >= 40) return 'wolkig';
    return 'sonne';
  }

  /** Wie stark? 1 = leicht, 2 = mittel, 3 = kräftig (für Anzahl Tropfen/Flocken) */
  function staerke(code) {
    const leicht = [51, 56, 61, 66, 71, 77, 80, 85];
    const kraeftig = [55, 57, 65, 67, 75, 82, 86, 96, 99];
    if (leicht.includes(code)) return 1;
    if (kraeftig.includes(code)) return 3;
    return 2;
  }

  // Zufall, der bei gleichem Startwert immer gleich ist → kein Flackern beim Neuzeichnen
  function zufall(start) {
    let s = start;
    return () => ((s = (s * 9301 + 49297) % 233280) / 233280);
  }

  // ========================================================================
  // KINDER: ANIMIERTER HIMMEL
  // ========================================================================
  function himmel(el, a) {
    if (!el) return;
    const art = kategorie(a.weather_code, a.cloud_cover);
    const nacht = a.is_day !== 1;
    const zz = zufall(7);
    const st = staerke(a.weather_code);

    // Wolken: Anzahl nach Bewölkung
    const anzahlWolken = art === 'sonne' ? 1 : art === 'wolkig' ? 3 : 5;
    const wolken = Array.from({ length: anzahlWolken }, (_, i) => {
      const oben = 6 + zz() * 38;
      const groesse = 0.7 + zz() * 0.7;
      const dauer = 40 + zz() * 50;
      const verz = -zz() * dauer;
      return `<div class="wolke${['regen', 'gewitter', 'bedeckt'].includes(art) ? ' dunkel' : ''}"
        style="top:${oben}%;--g:${groesse};animation-duration:${dauer}s;animation-delay:${verz}s"></div>`;
    }).join('');

    // Regen oder Schnee
    let teilchen = '';
    if (art === 'regen' || art === 'gewitter' || art === 'schnee') {
      const n = (art === 'schnee' ? 12 : 18) * st;
      const klasse = art === 'schnee' ? 'flocke' : 'tropfen';
      teilchen = `<div class="teilchen">${Array.from({ length: n }, () => {
        const links = zz() * 100;
        const dauer = art === 'schnee' ? 4 + zz() * 4 : 0.6 + zz() * 0.5;
        return `<i class="${klasse}" style="left:${links}%;--y:${Math.round(20 + zz() * 120)}px;animation-duration:${dauer}s;animation-delay:${-zz() * dauer}s"></i>`;
      }).join('')}</div>`;
    }

    // Sterne bei klarer Nacht
    const sterne = nacht && ['sonne', 'wolkig'].includes(art)
      ? `<div class="sterne">${Array.from({ length: 22 }, () =>
          `<i style="left:${zz() * 100}%;top:${zz() * 60}%;animation-delay:${-zz() * 3}s"></i>`).join('')}</div>`
      : '';

    const gestirn = nacht ? '<div class="mond"></div>' : '<div class="sonne"></div>';

    // nur die Wetter-Klassen tauschen – andere (z. B. "nur-kind") bleiben erhalten
    [...el.classList].filter((k) => k.startsWith('himmel--')).forEach((k) => el.classList.remove(k));
    el.classList.add('himmel', `himmel--${art}`);
    el.classList.toggle('nacht', nacht);
    pausierenWennUnsichtbar(el);
    el.innerHTML = `
      ${sterne}
      ${['sonne', 'wolkig'].includes(art) ? gestirn : ''}
      ${wolken}
      ${art === 'nebel' ? '<div class="nebel-band"></div><div class="nebel-band b2"></div>' : ''}
      ${art === 'gewitter' ? '<div class="blitz"></div>' : ''}
      ${teilchen}
      <div class="boden${art === 'schnee' ? ' verschneit' : ''}"></div>`;
  }

  /** Hält Animationen an, solange das Element nicht im Bild ist oder der Tab im Hintergrund liegt */
  const beobachtet = new WeakSet();
  function pausierenWennUnsichtbar(el) {
    if (beobachtet.has(el)) return;
    beobachtet.add(el);
    let imBild = true;
    const setzen = () => el.classList.toggle('pausiert', !imBild || document.hidden);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(([e]) => { imBild = e.isIntersecting; setzen(); }).observe(el);
    }
    document.addEventListener('visibilitychange', setzen);
  }

  // ---- ganze Seite einfärben (nur Kinder-Modus wirkt im CSS) ---------------
  const STIMMUNGEN = ['sonne', 'wolkig', 'bedeckt', 'nebel', 'regen', 'schnee', 'gewitter'];
  function stimmung(a) {
    const b = document.body.classList;
    STIMMUNGEN.forEach((s) => b.remove('wetter-' + s));
    b.remove('wetter-nacht');
    if (!a) return;
    b.add('wetter-' + kategorie(a.weather_code, a.cloud_cover));
    if (a.is_day !== 1) b.add('wetter-nacht');
  }

  // ========================================================================
  // KINDER: THERMOMETER, REGENGLAS, WINDRAD
  // ========================================================================
  function messer(el, j) {
    if (!el) return;
    const a = j.aktuell;
    const t = a.temperature_2m;

    // Thermometer von -20 bis +40 °C
    const anteil = Math.min(1, Math.max(0, (t + 20) / 60));
    const hoehe = 8 + anteil * 112; // Pixel im SVG
    const farbe = t < 0 ? '#3b8fc4' : t < 15 ? '#7cbf6b' : t < 25 ? '#f2a33a' : '#d9452b';

    // Regenglas: Summe der nächsten 24 h (bis 20 mm = voll)
    const regen24 = j.stunden.regen.reduce((s, x) => s + (x || 0), 0);
    const wkt = Math.max(0, ...j.stunden.regenWkt.map((x) => x || 0));
    const fuell = Math.min(1, regen24 / 20);
    const glasH = 4 + fuell * 96;

    // Windrad: je stärker der Wind, desto schneller
    const wind = a.wind_speed_10m;
    const dauer = wind < 2 ? 0 : Math.max(0.25, 6 - wind / 8); // Sekunden pro Umdrehung

    const windSatz = wind < 5 ? 'Fast kein Wind' : wind < 20 ? 'Ein leichter Wind' : wind < 40 ? 'Ganz schön windig' : 'Sturm! Festhalten!';
    const regenSatz = regen24 < 0.2 ? (wkt >= 30 ? 'Vielleicht ein paar Tropfen' : 'Bleibt trocken') : regen24 < 3 ? 'Ein bisschen Regen' : regen24 < 10 ? 'Ordentlich Regen' : 'Ganz viel Regen!';

    pausierenWennUnsichtbar(el);
    el.innerHTML = `
      <div class="messer">
        <figure class="messgeraet">
          <svg viewBox="0 0 60 160" class="thermometer" role="img" aria-label="Thermometer: ${WS.ui.r(t)} Grad">
            <rect x="22" y="8" width="16" height="120" rx="8" fill="#fff" stroke="#c9b79c" stroke-width="2"/>
            ${[-20, 0, 20, 40].map((g) => {
              const y = 128 - ((g + 20) / 60) * 112;
              return `<line x1="40" x2="46" y1="${y}" y2="${y}" stroke="#a89377"/><text x="48" y="${y + 3}" font-size="8" fill="#7a6650">${g}</text>`;
            }).join('')}
            <rect class="quecksilber" x="26" y="${128 - hoehe + 8}" width="8" height="${hoehe}" rx="4" fill="${farbe}"/>
            <circle cx="30" cy="138" r="14" fill="${farbe}" stroke="#c9b79c" stroke-width="2"/>
          </svg>
          <figcaption><strong>${Math.round(t)} °C</strong><br>${t < 0 ? 'Eisig' : t < 10 ? 'Kalt' : t < 18 ? 'Frisch' : t < 25 ? 'Schön warm' : 'Heiß!'}</figcaption>
        </figure>

        <figure class="messgeraet">
          <svg viewBox="0 0 80 120" class="regenglas" role="img" aria-label="Regenglas: ${WS.ui.r(regen24)} Millimeter in 24 Stunden">
            <defs><clipPath id="glas-innen"><path d="M14 10 L66 10 L60 110 L20 110 Z"/></clipPath></defs>
            <g clip-path="url(#glas-innen)">
              <rect class="wasser" x="0" y="${110 - glasH}" width="80" height="${glasH}" fill="#5aa9e0" opacity=".85"/>
              <path class="welle" d="M0 ${110 - glasH} q10 -4 20 0 t20 0 t20 0 t20 0 v6 h-80z" fill="#8cc6ee"/>
            </g>
            <path d="M14 10 L66 10 L60 110 L20 110 Z" fill="none" stroke="#9fb7c9" stroke-width="3" stroke-linejoin="round"/>
          </svg>
          <figcaption><strong>${WS.ui.r(regen24)} mm</strong><br>${regenSatz}</figcaption>
        </figure>

        <figure class="messgeraet">
          <svg viewBox="0 0 100 130" class="windrad" role="img" aria-label="Windrad: ${Math.round(wind)} Kilometer pro Stunde">
            <line x1="50" y1="50" x2="50" y2="128" stroke="#8a7a66" stroke-width="4" stroke-linecap="round"/>
            <g class="fluegel" style="${dauer ? `animation-duration:${dauer}s` : 'animation:none'}">
              <path d="M50 50 L50 8 Q66 22 50 50Z" fill="#e0701b"/>
              <path d="M50 50 L92 50 Q78 66 50 50Z" fill="#138a7a"/>
              <path d="M50 50 L50 92 Q34 78 50 50Z" fill="#f2c14e"/>
              <path d="M50 50 L8 50 Q22 34 50 50Z" fill="#3b8fc4"/>
            </g>
            <circle cx="50" cy="50" r="4" fill="#fff" stroke="#8a7a66" stroke-width="2"/>
          </svg>
          <figcaption><strong>${Math.round(wind)} km/h</strong><br>${windSatz}</figcaption>
        </figure>
      </div>`;
  }

  // ========================================================================
  // PROFI: WETTERKARTE – Isobänder + Strömung (2D), Säulen (3D)
  // Keine Zahlen auf der Karte: Farbe + Linien zeigen die Werte, feine Striche
  // fließen mit dem Wind. Genaue Werte gibt es beim Antippen und in der Legende.
  // ========================================================================

  // Feste Farbskalen: gleiche Farbe = gleicher Wert, an jedem Ort und Tag.
  // stopps: [Wert, Farbe] – gedämpfte Töne, damit die Karte darunter lesbar bleibt.
  const EBENEN = {
    temperatur: {
      name: 'Temperatur', feld: 'temperature_2m', einheit: '°C', abstand: 1, linienText: 'Linien alle 1 °C',
      stopps: [[-15, '#3d4f8f'], [-5, '#5d86bd'], [0, '#86b4d6'], [5, '#9fcdbf'], [10, '#cfd9a0'],
        [15, '#efd08a'], [20, '#eda96a'], [25, '#de7a4e'], [30, '#bf4639'], [35, '#86203a']],
    },
    niederschlag: {
      name: 'Niederschlag', feld: 'precipitation', einheit: 'mm/h', schwellen: [0.1, 0.3, 0.7, 1.5, 3, 6], linienText: 'Linien bei 0,1 · 0,3 · 0,7 · 1,5 · 3 · 6 mm',
      stopps: [[0, '#9cc3e0'], [0.2, '#7fb0d8'], [1, '#4f8fc6'], [3, '#2f64a8'], [8, '#4b3a8f']],
    },
    wind: {
      name: 'Wind', feld: 'wind_speed_10m', einheit: 'km/h', abstand: 5, linienText: 'Linien alle 5 km/h',
      stopps: [[0, '#e6efe0'], [10, '#bcd7b0'], [20, '#86b98a'], [35, '#4f8f6c'], [55, '#2c5f55'], [80, '#5a3b6e']],
    },
  };

  const hexZuRgb = (f) => [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16));
  /** Farbe [r,g,b] zu einem echten Messwert der Ebene */
  function farbeRgb(ebene, w) {
    const s = EBENEN[ebene].stopps;
    if (!(w > s[0][0])) return hexZuRgb(s[0][1]);
    for (let i = 1; i < s.length; i++) {
      if (w <= s[i][0]) {
        const t = (w - s[i - 1][0]) / (s[i][0] - s[i - 1][0]);
        const a = hexZuRgb(s[i - 1][1]);
        const b = hexZuRgb(s[i][1]);
        return a.map((x, n) => Math.round(x + (b[n] - x) * t));
      }
    }
    return hexZuRgb(s[s.length - 1][1]);
  }
  const farbe = (ebene, w) => `rgb(${farbeRgb(ebene, w).join(',')})`;
  /** Wo liegt ein Wert auf der Skala? 0 = unten, 1 = oben */
  function stelle(wert, [min, max]) {
    return Math.min(1, Math.max(0, (wert - min) / (max - min || 1)));
  }
  const glatt = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

  // ---- Stufen (Isobänder) ----
  function stufeVon(ebene, w) {
    const e = EBENEN[ebene];
    if (e.abstand) return Math.floor(w / e.abstand);
    let i = 0;
    while (i < e.schwellen.length && w >= e.schwellen[i]) i++;
    return i;
  }
  /** Untergrenze einer Stufe (für die Legende) */
  function stufenStart(ebene, s) {
    const e = EBENEN[ebene];
    return e.abstand ? s * e.abstand : s === 0 ? 0 : e.schwellen[s - 1];
  }
  /** Typischer Wert einer Stufe (für ihre Farbe) */
  function stufenMitte(ebene, s) {
    const e = EBENEN[ebene];
    if (e.abstand) return (s + 0.5) * e.abstand;
    if (s === 0) return 0;
    const unten = e.schwellen[s - 1];
    const oben = e.schwellen[s] ?? unten * 2;
    return (unten + oben) / 2;
  }
  /** Deckkraft: Regen erst ab spürbaren Mengen, schwacher Wind zarter */
  function deckkraft(ebene, w) {
    if (ebene === 'niederschlag') return glatt(0.05, 0.6, w);
    if (ebene === 'wind') return 0.35 + 0.65 * glatt(5, 40, w);
    return 1;
  }

  // ---- Weiche Interpolation zwischen den Rasterpunkten (Catmull-Rom) ----
  const cr = (p0, p1, p2, p3, t) =>
    0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t);
  /** Wert an einer Stelle im Gitter (x = Spalte West→Ost, y = Zeile Süd→Nord) */
  function wertBei(g, n, x, y) {
    const a = (i, j) => g[Math.min(n - 1, Math.max(0, i)) * n + Math.min(n - 1, Math.max(0, j))];
    const xi = Math.floor(x);
    const yi = Math.floor(y);
    const z = [-1, 0, 1, 2].map((d) => cr(a(yi + d, xi - 1), a(yi + d, xi), a(yi + d, xi + 1), a(yi + d, xi + 2), x - xi));
    return cr(z[0], z[1], z[2], z[3], y - yi);
  }
  /** Schnelle, lineare Variante für die vielen Strömungsteilchen */
  function linearBei(g, n, x, y) {
    const xi = Math.min(n - 2, Math.max(0, Math.floor(x)));
    const yi = Math.min(n - 2, Math.max(0, Math.floor(y)));
    const tx = x - xi;
    const ty = y - yi;
    const o = yi * n + xi;
    return (g[o] * (1 - tx) + g[o + 1] * tx) * (1 - ty) + (g[o + n] * (1 - tx) + g[o + n + 1] * tx) * ty;
  }

  // Grundkarte: OpenStreetMap (ohne API-Schlüssel). Damit sie nicht mit den
  // Wetterfarben konkurriert, wird sie per Filter grau und hell dargestellt
  // (2D: CSS-Filter in style.css, 3D: raster-saturation unten).
  const GRUNDKARTE = {
    kacheln: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
    quelle: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende',
  };
  // 3D-Bibliothek: wird erst geladen, wenn jemand die 3D-Ansicht einschaltet
  const MAPLIBRE = 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl';
  const SCHRAEG = { pitch: 55, bearing: -20 };

  function maplibreLaden() {
    if (window.maplibregl) return Promise.resolve();
    return new Promise((fertig, fehler) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = MAPLIBRE + '.css';
      document.head.appendChild(css);
      const js = document.createElement('script');
      js.src = MAPLIBRE + '.js';
      js.onload = fertig;
      js.onerror = () => fehler(new Error('Die 3D-Ansicht konnte nicht geladen werden (keine Verbindung zu unpkg.com).'));
      document.head.appendChild(js);
    });
  }

  /**
   * Erstellt die Wetterkarte einmalig; gibt ein Objekt zum Aktualisieren zurück.
   * bedienung: { el3d, farbenEl, stroemungEl, knopf3d, statusEl } – alles optional
   */
  function wetterkarte(elementId, legendeEl, ort, bedienung = {}) {
    const el2d = document.getElementById(elementId);
    const k = L.map(el2d, { scrollWheelZoom: false, zoomSnap: 0.25 }).setView([ort.lat, ort.lon], 9);
    L.tileLayer(GRUNDKARTE.kacheln[0], { maxZoom: 18, attribution: GRUNDKARTE.quelle }).addTo(k);
    // Eigene Ebenen: Farbflächen unter der Strömung, beide unter Ortspunkt und Infos
    k.createPane('baender').style.zIndex = 350;
    k.createPane('stroemung').style.zIndex = 380;
    k.getPane('stroemung').style.pointerEvents = 'none';
    const mitte = L.circleMarker([ort.lat, ort.lon], { radius: 6, color: '#1b1b1b', weight: 2, fillColor: '#fff', fillOpacity: 1, interactive: false }).addTo(k);

    let daten = null; // { n, schritt, zeit, punkte }
    let ebene = localStorage.getItem('ws-karten-ebene') || 'temperatur';
    if (!EBENEN[ebene]) ebene = 'temperatur';
    let zeitpunkt = null;
    let zeigeFarben = localStorage.getItem('ws-karte-farben') !== '0';
    let zeigeStroemung = localStorage.getItem('ws-karte-stroemung') !== '0';
    let mitteOrt = { lat: ort.lat, lon: ort.lon };
    let grenzen = null; // Rechteck von der ersten bis zur letzten Rasterreihe
    let skalen = {}; // Spanne je Ebene über alle Stunden (für die 3D-Säulenhöhe)
    let legendeSchluessel = '';
    const ruhig = window.matchMedia('(prefers-reduced-motion: reduce)');

    const index = () => Math.max(0, daten.zeit.indexOf(zeitpunkt));
    const richtungVon = (grad) => ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'][Math.round(((grad ?? 0) % 360 + 360) % 360 / 45) % 8];

    // ---- Werte-Gitter zur aktuellen Stunde (n × n, Zeile = Süd→Nord) ----
    let gitterCache = { i: -1 };
    function gitter() {
      const i = index();
      if (gitterCache.i === i) return gitterCache;
      const n = daten.n;
      const neu = { i, u: new Float32Array(n * n), v: new Float32Array(n * n) };
      for (const [name, e] of Object.entries(EBENEN)) neu[name] = new Float32Array(n * n);
      daten.punkte.forEach((p, nr) => {
        for (const [name, e] of Object.entries(EBENEN)) neu[name][nr] = p.h[e.feld][i] ?? 0;
        // u/v: Richtung, WOHIN der Wind weht (Meteorologen geben an, woher er kommt)
        const s = p.h.wind_speed_10m[i] ?? 0;
        const r = ((p.h.wind_direction_10m[i] ?? 0) * Math.PI) / 180;
        neu.u[nr] = -s * Math.sin(r);
        neu.v[nr] = -s * Math.cos(r);
      });
      gitterCache = neu;
      return neu;
    }
    /** Gitterkoordinaten (x, y) → Kartenpunkt und zurück */
    const zuGitter = (ll) => ({
      x: ((ll.lng - grenzen.getWest()) / (grenzen.getEast() - grenzen.getWest())) * (daten.n - 1),
      y: ((ll.lat - grenzen.getSouth()) / (grenzen.getNorth() - grenzen.getSouth())) * (daten.n - 1),
    });

    // Spanne je Ebene über alle Stunden – nur für die 3D-Säulen
    function skalenBerechnen() {
      skalen = {};
      for (const [name, e] of Object.entries(EBENEN)) {
        const werte = daten.punkte.flatMap((p) => p.h[e.feld]).filter((x) => x !== null && x !== undefined);
        let min = werte.length ? Math.min(...werte) : 0;
        let max = werte.length ? Math.max(...werte) : 1;
        if (name !== 'temperatur') min = 0;
        if (max - min < 1) max = min + 1;
        skalen[name] = [min, max];
      }
    }

    // =================== 2D: Isobänder als Bild ===================
    // Das Bild wird nur für den sichtbaren Ausschnitt und in Bildschirmauflösung
    // berechnet: so bleiben die Linien fein und scharf, egal wie weit man zoomt.
    const leinwand = document.createElement('canvas');
    const lctx = leinwand.getContext('2d');
    let baenderEbene = null;
    let bild = null;
    let feld = new Float32Array(0);
    let stufe = new Int16Array(0);
    let ausschnitt = null; // { b, h, x0, x1, y0, y1 } in Gitterkoordinaten

    /** Lage jedes Bildpixels im Gitter (Index + Anteil) */
    function lage(anzahl, von, bis, n) {
      const idx = new Int16Array(anzahl);
      const t = new Float32Array(anzahl);
      for (let p = 0; p < anzahl; p++) {
        const x = Math.min(n - 1, Math.max(0, von + ((bis - von) * (p + 0.5)) / anzahl));
        idx[p] = Math.min(n - 2, Math.floor(x));
        t[p] = x - idx[p];
      }
      return { idx, t };
    }

    /** Bildausschnitt neu festlegen: sichtbarer Kartenteil (etwas größer), begrenzt aufs Raster */
    function ausschnittSetzen() {
      if (!grenzen || !el2d.offsetWidth) return false;
      const sicht = k.getBounds().pad(0.08);
      const s = Math.max(sicht.getSouth(), grenzen.getSouth());
      const nn = Math.min(sicht.getNorth(), grenzen.getNorth());
      const w = Math.max(sicht.getWest(), grenzen.getWest());
      const o = Math.min(sicht.getEast(), grenzen.getEast());
      if (s >= nn || w >= o) return false;
      const sw = k.latLngToContainerPoint([s, w]);
      const no = k.latLngToContainerPoint([nn, o]);
      // Bildschirmpixel (höchstens ~640 je Seite, damit der Zeitschieber flüssig bleibt)
      const faktor = Math.min(1, 640 / Math.max(no.x - sw.x, sw.y - no.y));
      const b = Math.max(2, Math.round((no.x - sw.x) * faktor));
      const h = Math.max(2, Math.round((sw.y - no.y) * faktor));
      const n = daten.n;
      const zuX = (lon) => ((lon - grenzen.getWest()) / (grenzen.getEast() - grenzen.getWest())) * (n - 1);
      const zuY = (lat) => ((lat - grenzen.getSouth()) / (grenzen.getNorth() - grenzen.getSouth())) * (n - 1);
      ausschnitt = { b, h, sp: lage(b, zuX(w), zuX(o), n), ze: lage(h, zuY(nn), zuY(s), n) }; // Bild oben = Norden
      if (leinwand.width !== b || leinwand.height !== h) {
        leinwand.width = b;
        leinwand.height = h;
        bild = lctx.createImageData(b, h);
        feld = new Float32Array(b * h);
        stufe = new Int16Array(b * h);
      }
      const bereich = L.latLngBounds([s, w], [nn, o]);
      if (baenderEbene) baenderEbene.setBounds(bereich);
      else baenderEbene = L.svgOverlay(leinwand, bereich, { pane: 'baender', interactive: false }).addTo(k);
      return true;
    }

    /** Wertefeld: erst jede Gitterzeile waagerecht, dann senkrecht interpolieren (schnell) */
    let zeilen = new Float32Array(0);
    function feldBerechnen(g) {
      const n = daten.n;
      const { b, h, sp, ze } = ausschnitt;
      if (zeilen.length < n * b) zeilen = new Float32Array(n * b);
      const a = (i, j) => g[i * n + Math.min(n - 1, Math.max(0, j))];
      for (let i = 0; i < n; i++) {
        for (let p = 0; p < b; p++) {
          const j = sp.idx[p];
          zeilen[i * b + p] = cr(a(i, j - 1), a(i, j), a(i, j + 1), a(i, j + 2), sp.t[p]);
        }
      }
      const z = (i, p) => zeilen[Math.min(n - 1, Math.max(0, i)) * b + p];
      for (let y = 0; y < h; y++) {
        const i = ze.idx[y];
        const ty = ze.t[y];
        for (let p = 0; p < b; p++) feld[y * b + p] = cr(z(i - 1, p), z(i, p), z(i + 1, p), z(i + 2, p), ty);
      }
    }

    /** Malt die Isobänder; gibt die vorkommenden Stufen zurück (für die Legende) */
    function baenderMalen(g) {
      if (!ausschnitt) return [0, -1];
      feldBerechnen(g);
      const { b, h, sp, ze } = ausschnitt;
      const n1 = daten.n - 1;
      let sMin = Infinity;
      let sMax = -Infinity;
      for (let i = 0; i < b * h; i++) {
        const s = stufeVon(ebene, feld[i]);
        stufe[i] = s;
        if (s < sMin) sMin = s;
        if (s > sMax) sMax = s;
      }
      // Farbe und Deckkraft je Stufe einmal vorab (Index = Stufe - sMin)
      const regen = ebene === 'niederschlag';
      const stufenFarbe = [];
      for (let s2 = sMin; s2 <= sMax; s2++) {
        const m = stufenMitte(ebene, s2);
        const rgb = farbeRgb(ebene, m);
        stufenFarbe.push([rgb[0], rgb[1], rgb[2], 0.45 * (regen && s2 === 0 ? 0 : deckkraft(ebene, m))]);
      }
      // Rand-Ausblendung je Spalte und Zeile vorab
      const randX = new Float32Array(b);
      const randY = new Float32Array(h);
      for (let x = 0; x < b; x++) { const kx = sp.idx[x] + sp.t[x]; randX[x] = glatt(0, 0.35, Math.min(kx, n1 - kx)); }
      for (let y = 0; y < h; y++) { const ky = ze.idx[y] + ze.t[y]; randY[y] = glatt(0, 0.35, Math.min(ky, n1 - ky)); }
      const e = EBENEN[ebene];
      const abstand = e.abstand || 0;
      const schwellen = e.schwellen || [];
      const px = bild.data;
      for (let y = 0; y < h; y++) {
        const oben = y > 0 ? b : 0;
        const unten = y < h - 1 ? b : 0;
        const ky = randY[y];
        for (let x = 0; x < b; x++) {
          const i = y * b + x;
          const o = i * 4;
          const w = feld[i];
          const f = stufenFarbe[stufe[i] - sMin];
          // Feine, geglättete Linie: Abstand zur Linie (Werteinheiten) geteilt durch das Gefälle = Bildpixel
          let d;
          if (abstand) { const q = w / abstand; d = Math.abs(q - Math.round(q)) * abstand; }
          else { d = Infinity; for (let j = 0; j < schwellen.length; j++) { const z = Math.abs(w - schwellen[j]); if (z < d) d = z; } }
          const gx = (feld[i + (x < b - 1 ? 1 : 0)] - feld[i - (x > 0 ? 1 : 0)]) * 0.5;
          const gy = (feld[i + unten] - feld[i - oben]) * 0.5;
          const pixel = d / (Math.sqrt(gx * gx + gy * gy) + 1e-6);
          let linie = 0;
          if (pixel < 1.15 && !(regen && w < 0.05)) { const t = Math.max(0, (pixel - 0.35) / 0.8); linie = 1 - t * t * (3 - 2 * t); }
          const alpha = f[3] + (0.7 - f[3]) * linie; // Linie deckt etwas mehr
          const ton = 1 - 0.45 * linie; // Linie: dunklerer Ton derselben Farbe
          px[o] = f[0] * ton;
          px[o + 1] = f[1] * ton;
          px[o + 2] = f[2] * ton;
          px[o + 3] = alpha * 255 * Math.min(randX[x], ky);
        }
      }
      lctx.putImageData(bild, 0, 0);
      return [sMin, sMax];
    }

    // =================== 2D: Strömung (fließende Striche mit dem Wind) ===================
    const strom = {
      canvas: document.createElement('canvas'),
      teilchen: [],
      laeuft: false,
      sichtbar: true,
      ecke: null, // Bildschirmlage der Gitterecken
    };
    strom.canvas.className = 'stroemung-ebene';
    k.getPane('stroemung').appendChild(strom.canvas);
    strom.ctx = strom.canvas.getContext('2d');
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    /** Leinwand an Kartengröße und -lage anpassen; alte Spuren löschen */
    function stromAusrichten() {
      const groesse = k.getSize();
      if (strom.canvas.width !== groesse.x * dpr || strom.canvas.height !== groesse.y * dpr) {
        strom.canvas.width = groesse.x * dpr;
        strom.canvas.height = groesse.y * dpr;
        strom.canvas.style.width = groesse.x + 'px';
        strom.canvas.style.height = groesse.y + 'px';
        strom.anzahl = Math.min(1600, Math.round((groesse.x * groesse.y) / 110));
      }
      // Die Ebene liegt in der verschiebbaren Kartenfläche → Verschiebung ausgleichen
      L.DomUtil.setPosition(strom.canvas, k.containerPointToLayerPoint([0, 0]));
      strom.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      strom.ctx.clearRect(0, 0, groesse.x, groesse.y);
      if (grenzen) {
        const sw = k.latLngToContainerPoint(grenzen.getSouthWest());
        const no = k.latLngToContainerPoint(grenzen.getNorthEast());
        strom.ecke = { x0: sw.x, y0: sw.y, dx: no.x - sw.x, dy: no.y - sw.y };
      }
    }
    const neuesTeilchen = (n) => ({ x: Math.random() * (n - 1), y: Math.random() * (n - 1), alter: 0, leben: 60 + Math.random() * 70 });

    /** Ein Animationsschritt: Spuren verblassen, Teilchen ziehen weiter */
    function stromSchritt(verblassen = true) {
      if (!daten || !strom.ecke) return;
      const n = daten.n;
      const g = gitter();
      const werte = g[ebene];
      const ctx = strom.ctx;
      const b = strom.canvas.width / dpr;
      const h = strom.canvas.height / dpr;
      if (verblassen) {
        ctx.globalCompositeOperation = 'destination-in';
        ctx.fillStyle = 'rgba(0,0,0,0.94)';
        ctx.fillRect(0, 0, b, h);
        ctx.globalCompositeOperation = 'source-over';
      }
      while (strom.teilchen.length < strom.anzahl) {
        const t = neuesTeilchen(n);
        t.alter = Math.random() * t.leben;
        strom.teilchen.push(t);
      }
      const { x0, y0, dx, dy } = strom.ecke;
      const f = n - 1;
      ctx.lineWidth = 0.9;
      ctx.lineCap = 'round';
      // Farbe je Stufe: dunklerer Ton der Fläche darunter (ohne Fläche: zartes Grau)
      const pfade = new Map();
      for (const p of strom.teilchen) {
        if (p.x < 0 || p.y < 0 || p.x > f || p.y > f || p.alter > p.leben) { Object.assign(p, neuesTeilchen(n)); continue; }
        const u = linearBei(g.u, n, p.x, p.y);
        const v = linearBei(g.v, n, p.x, p.y);
        const st = Math.hypot(u, v) || 1;
        const tempo = 0.0035 + 0.0007 * st; // auch schwacher Wind bleibt sichtbar
        const ax = x0 + (p.x / f) * dx;
        const ay = y0 + (p.y / f) * dy;
        p.x += (u / st) * tempo;
        p.y += (v / st) * tempo;
        p.alter++;
        const w = linearBei(werte, n, p.x, p.y);
        const s = !zeigeFarben || (ebene === 'niederschlag' && w < 0.1) ? 'grau' : stufeVon(ebene, w);
        let ziel = pfade.get(s);
        if (!ziel) pfade.set(s, (ziel = new Path2D()));
        ziel.moveTo(ax, ay);
        ziel.lineTo(x0 + (p.x / f) * dx, y0 + (p.y / f) * dy);
      }
      for (const [s, pfad] of pfade) {
        if (s === 'grau') ctx.strokeStyle = 'rgba(60,64,70,0.45)';
        else {
          const [r, gg, bb] = farbeRgb(ebene, stufenMitte(ebene, s));
          ctx.strokeStyle = `rgba(${Math.round(r * 0.5)},${Math.round(gg * 0.5)},${Math.round(bb * 0.5)},0.7)`;
        }
        ctx.stroke(pfad);
      }
    }

    function stromSchleife() {
      if (!strom.laeuft) return;
      stromSchritt();
      requestAnimationFrame(stromSchleife);
    }
    /** Startet/stoppt die Animation je nach Sichtbarkeit und Einstellungen */
    function stromSteuern() {
      const aktiv = zeigeStroemung && daten && !dreiD.an && strom.sichtbar && !document.hidden;
      strom.canvas.hidden = !zeigeStroemung || dreiD.an;
      if (aktiv && ruhig.matches) {
        // Weniger Bewegung gewünscht: einmal stehende Windlinien zeichnen
        strom.laeuft = false;
        stromAusrichten();
        strom.teilchen = [];
        for (let s = 0; s < 18; s++) stromSchritt(false);
        return;
      }
      if (aktiv && !strom.laeuft) {
        strom.laeuft = true;
        requestAnimationFrame(stromSchleife);
      } else if (!aktiv) {
        strom.laeuft = false;
      }
    }
    k.on('move', stromAusrichten);
    k.on('zoomstart', () => (strom.canvas.style.visibility = 'hidden'));
    k.on('zoomend resize', () => {
      strom.canvas.style.visibility = '';
      strom.teilchen = [];
      stromAusrichten();
      if (ruhig.matches) stromSteuern();
    });
    new IntersectionObserver((e) => { strom.sichtbar = e[0].isIntersecting; stromSteuern(); }).observe(el2d);
    document.addEventListener('visibilitychange', stromSteuern);
    ruhig.addEventListener?.('change', stromSteuern);

    // =================== Antippen: Werte an genau dieser Stelle ===================
    function infoBei(x, y, abstandKm) {
      const n = daten.n;
      const g = gitter();
      const i = index();
      const temp = wertBei(g.temperatur, n, x, y);
      const regen = Math.max(0, wertBei(g.niederschlag, n, x, y));
      const u = wertBei(g.u, n, x, y);
      const v = wertBei(g.v, n, x, y);
      const wind = Math.max(0, wertBei(g.wind, n, x, y));
      const woher = ((Math.atan2(-u, -v) * 180) / Math.PI + 360) % 360;
      const lage = abstandKm < 2 ? 'gewählter Ort' : `${abstandKm} km vom gewählten Ort`;
      return `<div class="punkt-info">
        <strong>${WS.ui.uhrzeit(daten.zeit[i])} Uhr · ${lage}</strong>
        <dl>
          <dt>Temperatur</dt><dd>${WS.ui.r(temp)} °C</dd>
          <dt>Niederschlag</dt><dd>${WS.ui.r(regen)} mm/h</dd>
          <dt>Wind</dt><dd>${Math.round(wind)} km/h aus ${richtungVon(woher)}</dd>
        </dl>
        <small>Werte zwischen den Messpunkten weich verbunden</small>
      </div>`;
    }
    k.on('click', (ev) => {
      if (!daten || !grenzen || !grenzen.contains(ev.latlng)) return;
      const { x, y } = zuGitter(ev.latlng);
      const km = Math.round(k.distance([mitteOrt.lat, mitteOrt.lon], ev.latlng) / 1000);
      L.popup({ maxWidth: 240 }).setLatLng(ev.latlng).setContent(infoBei(x, y, km)).openOn(k);
    });

    // =================== Aufbau, Ausschnitt, Zeichnen ===================
    function aufbauen() {
      gitterCache = { i: -1 };
      legendeSchluessel = '';
      if (!daten) return;
      const lats = daten.punkte.map((p) => p.lat);
      const lons = daten.punkte.map((p) => p.lon);
      grenzen = L.latLngBounds([Math.min(...lats), Math.min(...lons)], [Math.max(...lats), Math.max(...lons)]);
      ausschnitt = null;
      strom.teilchen = [];
      skalenBerechnen();
      einpassen();
    }

    /** Ausschnitt: ganz innerhalb des Rasters, damit die Farbe die Karte füllt */
    function einpassen() {
      if (dreiD.an) return dreiD.einpassen();
      if (!el2d.offsetWidth) return; // versteckt → später
      k.invalidateSize({ pan: false });
      if (grenzen) k.setView(grenzen.getCenter(), k.getBoundsZoom(grenzen.pad(-0.04), true), { animate: false });
      stromAusrichten();
      if (daten && ausschnittSetzen()) zeichnen();
    }
    // Nach dem Verschieben/Zoomen den Bildausschnitt neu berechnen
    k.on('moveend', () => {
      if (!daten || dreiD.an) return;
      if (ausschnittSetzen()) zeichnen();
    });

    /** Neu malen – schnell genug für den Zeitschieber (ca. 5–10 ms) */
    function zeichnen() {
      if (!daten) return;
      const g = gitter();
      if (!ausschnitt) ausschnittSetzen();
      leinwand.style.display = zeigeFarben ? '' : 'none';
      if (ausschnitt) {
        const [sMin, sMax] = baenderMalen(g[ebene]);
        legendeZeichnen(sMin, sMax);
      }
      if (dreiD.an) dreiD.zeichnen();
      stromSteuern();
    }

    /** Legende: nur die Stufen, die gerade auf der Karte vorkommen */
    function legendeZeichnen(sMin, sMax) {
      const e = EBENEN[ebene];
      if (ebene === 'niederschlag') sMin = Math.max(1, sMin);
      const schluessel = `${ebene}|${sMin}|${sMax}|${dreiD.an}`;
      if (schluessel === legendeSchluessel) return;
      legendeSchluessel = schluessel;
      const hinweis = dreiD.an
        ? 'Säulenhöhe = Wert · Tippen zeigt genaue Werte'
        : `${e.linienText} · Striche fließen mit dem Wind · Tippen zeigt genaue Werte`;
      if (sMax < sMin) {
        legendeEl.innerHTML = `<span>Kein Niederschlag in der Umgebung zu dieser Stunde.</span><span class="leise">${esc(hinweis)}</span>`;
        return;
      }
      const anzahl = sMax - sMin + 1;
      const jede = Math.ceil(anzahl / 6); // höchstens ~6 Beschriftungen
      const fmt = (w) => (Number.isInteger(w) ? String(w) : WS.ui.r(w));
      let felder = '';
      for (let s = sMin; s <= sMax; s++) {
        const beschriftung = (s - sMin) % jede === 0 ? `<b>${fmt(stufenStart(ebene, s))}</b>` : '';
        felder += `<i style="background:${farbe(ebene, stufenMitte(ebene, s))}">${beschriftung}</i>`;
      }
      legendeEl.innerHTML = `
        <span class="stufen" role="img" aria-label="${esc(e.name)} auf der Karte: ${fmt(stufenStart(ebene, sMin))} bis ${fmt(stufenStart(ebene, sMax + 1))} ${esc(e.einheit)}">${felder}</span>
        <span>${esc(e.einheit)}</span>
        <span class="leise">${esc(hinweis)}</span>`;
    }

    // =================== 3D (MapLibre, schräge Säulen) ===================
    const dreiD = {
      an: false,
      karte: null,

      async einschalten() {
        if (!bedienung.el3d) return;
        await maplibreLaden();
        this.an = true;
        el2d.hidden = true;
        bedienung.el3d.hidden = false;
        if (!this.karte) await this.erstellen();
        this.karte.resize();
        this.einpassen();
        legendeSchluessel = '';
        zeichnen();
      },

      ausschalten() {
        this.an = false;
        if (bedienung.el3d) bedienung.el3d.hidden = true;
        el2d.hidden = false;
        legendeSchluessel = '';
        einpassen();
        zeichnen();
      },

      async erstellen() {
        const m = new maplibregl.Map({
          container: bedienung.el3d,
          style: {
            version: 8,
            sources: { grund: { type: 'raster', tiles: GRUNDKARTE.kacheln, tileSize: 256, attribution: GRUNDKARTE.quelle } },
            layers: [{
              id: 'grund', type: 'raster', source: 'grund',
              paint: { 'raster-saturation': -1, 'raster-brightness-min': 0.25, 'raster-contrast': -0.25, 'raster-opacity': 0.85 },
            }],
          },
          center: [mitteOrt.lon, mitteOrt.lat],
          zoom: 8,
          ...SCHRAEG,
          cooperativeGestures: true, // Seite scrollt normal weiter; Karte mit Strg/zwei Fingern bewegen
          attributionControl: { compact: true },
        });
        m.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-left');
        // Nur auf die Kartenbeschreibung warten – nicht auf alle Kacheln (das kann dauern)
        if (!m.isStyleLoaded()) await new Promise((fertig) => m.once('style.load', fertig));
        m.addSource('saeulen', { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
        m.addLayer({
          id: 'saeulen', type: 'fill-extrusion', source: 'saeulen',
          paint: {
            'fill-extrusion-color': ['get', 'farbe'],
            'fill-extrusion-height': ['get', 'hoehe'],
            'fill-extrusion-base': 0,
            'fill-extrusion-opacity': 0.88,
          },
        });
        m.on('click', 'saeulen', (e) => {
          const nr = e.features[0].properties.nr;
          if (!daten) return;
          const n = daten.n;
          const p = daten.punkte[nr];
          const km = Math.round(k.distance([mitteOrt.lat, mitteOrt.lon], [p.lat, p.lon]) / 1000);
          new maplibregl.Popup({ maxWidth: '240px' }).setLngLat(e.lngLat).setHTML(infoBei(nr % n, Math.floor(nr / n), km)).addTo(m);
        });
        m.on('mouseenter', 'saeulen', () => (m.getCanvas().style.cursor = 'pointer'));
        m.on('mouseleave', 'saeulen', () => (m.getCanvas().style.cursor = ''));
        this.karte = m;
      },

      einpassen() {
        if (!this.karte || !grenzen) return;
        const { lat: dLat, lon: dLon } = daten.schritt;
        this.karte.fitBounds(
          [[grenzen.getWest() - dLon / 2, grenzen.getSouth() - dLat / 2], [grenzen.getEast() + dLon / 2, grenzen.getNorth() + dLat / 2]],
          { padding: 10, duration: 0, ...SCHRAEG }
        );
        // In der Schrägansicht wirkt der Ausschnitt sonst zu klein → etwas näher heran
        this.karte.jumpTo({ zoom: this.karte.getZoom() + 0.3 });
      },

      /** Säulen: Grundfläche 70 % der Kachel, Höhe nach Wert (bis 20 km – gut sichtbar) */
      zeichnen() {
        if (!this.karte || !daten || !this.karte.getSource('saeulen')) return;
        const i = index();
        const e = EBENEN[ebene];
        const a = daten.schritt.lat * 0.35;
        const b = daten.schritt.lon * 0.35;
        const features = [];
        daten.punkte.forEach((p, nr) => {
          const wert = p.h[e.feld][i];
          if (wert === null || wert === undefined) return;
          features.push({
            type: 'Feature',
            properties: { nr, farbe: farbe(ebene, wert), hoehe: 500 + stelle(wert, skalen[ebene]) * 20000 },
            geometry: {
              type: 'Polygon',
              coordinates: [[[p.lon - b, p.lat - a], [p.lon + b, p.lat - a], [p.lon + b, p.lat + a], [p.lon - b, p.lat + a], [p.lon - b, p.lat - a]]],
            },
          });
        });
        this.karte.getSource('saeulen').setData({ type: 'FeatureCollection', features });
      },

      ortWechseln() {
        if (this.karte && this.karte.getSource('saeulen')) {
          this.karte.getSource('saeulen').setData({ type: 'FeatureCollection', features: [] });
          this.karte.jumpTo({ center: [mitteOrt.lon, mitteOrt.lat] });
        }
      },
    };

    // ---- Bedienelemente: Flächen / Windlinien / 3D ----
    const { farbenEl, stroemungEl, knopf3d, statusEl } = bedienung;
    if (farbenEl) {
      farbenEl.checked = zeigeFarben;
      farbenEl.addEventListener('change', () => {
        zeigeFarben = farbenEl.checked;
        localStorage.setItem('ws-karte-farben', zeigeFarben ? '1' : '0');
        zeichnen();
      });
    }
    if (stroemungEl) {
      stroemungEl.checked = zeigeStroemung;
      stroemungEl.addEventListener('change', () => {
        zeigeStroemung = stroemungEl.checked;
        localStorage.setItem('ws-karte-stroemung', zeigeStroemung ? '1' : '0');
        stromAusrichten();
        stromSteuern();
      });
    }
    if (knopf3d) {
      knopf3d.addEventListener('click', async () => {
        if (dreiD.an) {
          dreiD.ausschalten();
          knopf3d.setAttribute('aria-pressed', 'false');
          return;
        }
        knopf3d.disabled = true;
        try {
          await dreiD.einschalten();
          knopf3d.setAttribute('aria-pressed', 'true');
        } catch (e) {
          if (statusEl) statusEl.textContent = '⚠️ ' + e.message;
          dreiD.ausschalten();
        } finally {
          knopf3d.disabled = false;
        }
      });
    }

    return {
      karte: k,
      einpassen: () => einpassen(),
      ebenen: EBENEN,
      ebene: () => ebene,
      setzeDaten(d) {
        daten = d;
        aufbauen();
        if (dreiD.an) dreiD.einpassen();
        zeichnen();
      },
      setzeEbene(e) { ebene = e; localStorage.setItem('ws-karten-ebene', e); zeichnen(); },
      setzeZeit(t) { if (t !== zeitpunkt) { zeitpunkt = t; zeichnen(); } },
      setzeOrt(o) {
        daten = null;
        grenzen = null;
        strom.laeuft = false;
        strom.teilchen = [];
        if (baenderEbene) { baenderEbene.remove(); baenderEbene = null; }
        ausschnitt = null;
        legendeEl.innerHTML = '';
        mitteOrt = { lat: o.lat, lon: o.lon };
        mitte.setLatLng([o.lat, o.lon]);
        k.setView([o.lat, o.lon], 9);
        stromAusrichten();
        dreiD.ortWechseln();
      },
    };
  }

  return { kategorie, himmel, stimmung, messer, wetterkarte };
})();
