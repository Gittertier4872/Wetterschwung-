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
  // PROFI: WETTERKARTE MIT EBENEN (2D) UND SÄULEN-ANSICHT (3D)
  // ========================================================================
  const EBENEN = {
    temperatur: { name: 'Temperatur', feld: 'temperature_2m', einheit: '°C', skala: [-15, 35] },
    niederschlag: { name: 'Niederschlag', feld: 'precipitation', einheit: 'mm/h', skala: [0, 5] },
    wind: { name: 'Wind', feld: 'wind_speed_10m', einheit: 'km/h', skala: [0, 60] },
  };

  // ruhige, gut unterscheidbare Farbverläufe (passend zum editorialen Design)
  const VERLAEUFE = {
    temperatur: ['#2c5d8a', '#7fa8c9', '#e9e4d8', '#e3a272', '#b3261e'],
    niederschlag: ['#f3f1ec', '#c6dbea', '#6fa3cb', '#1f4e79', '#14304d'],
    wind: ['#f3f1ec', '#d9dcc4', '#a6b88a', '#5f8a5a', '#2e4f33'],
  };

  function mischen(f1, f2, t) {
    const h = (f) => [1, 3, 5].map((i) => parseInt(f.slice(i, i + 2), 16));
    const a = h(f1);
    const b = h(f2);
    return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * t)).join(',')})`;
  }
  /** Wo liegt ein Wert auf der Skala? 0 = unten, 1 = oben */
  function stelle(wert, [min, max]) {
    return Math.min(1, Math.max(0, (wert - min) / (max - min || 1)));
  }
  function farbe(ebene, wert, skala = EBENEN[ebene].skala) {
    const v = VERLAEUFE[ebene];
    const t = stelle(wert, skala) * (v.length - 1);
    const i = Math.min(v.length - 2, Math.floor(t));
    return mischen(v[i], v[i + 1], t - i);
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
   * bedienung: { el3d, farbenEl, zahlenEl, knopf3d, statusEl } – alles optional
   */
  function wetterkarte(elementId, legendeEl, ort, bedienung = {}) {
    const el2d = document.getElementById(elementId);
    const k = L.map(el2d, { scrollWheelZoom: false, zoomSnap: 0.25 }).setView([ort.lat, ort.lon], 9);
    L.tileLayer(GRUNDKARTE.kacheln[0], { maxZoom: 18, attribution: GRUNDKARTE.quelle }).addTo(k);
    const schicht = L.layerGroup().addTo(k);
    const mitte = L.circleMarker([ort.lat, ort.lon], { radius: 6, color: '#1b1b1b', weight: 2, fillColor: '#fff', fillOpacity: 1 }).addTo(k);

    let daten = null;
    let ebene = localStorage.getItem('ws-karten-ebene') || 'temperatur';
    let zeitpunkt = null;
    let kacheln = []; // je Rasterpunkt: { rechteck, marke, punkt }
    let skalen = {};
    let legendeFuer = null;
    let zeigeFarben = localStorage.getItem('ws-karte-farben') !== '0';
    let zeigeZahlen = localStorage.getItem('ws-karte-zahlen') !== '0';
    let mitteOrt = { lat: ort.lat, lon: ort.lon };

    // ---- Farbskala passend zu den Werten der Umgebung (alle 7 Tage) ----
    // So werden auch 1–2 Grad Unterschied sichtbar. Sie bleibt beim Schieben
    // gleich, damit Farben über die Zeit vergleichbar sind.
    function skalenBerechnen() {
      skalen = {};
      for (const [name, e] of Object.entries(EBENEN)) {
        const werte = daten.punkte.flatMap((p) => p.h[e.feld]).filter((x) => x !== null && x !== undefined);
        if (!werte.length) { skalen[name] = e.skala; continue; }
        let min = Math.floor(Math.min(...werte));
        let max = Math.ceil(Math.max(...werte));
        if (name === 'temperatur') {
          if (max - min < 6) { const m = (min + max) / 2; min = Math.floor(m - 3); max = Math.ceil(m + 3); }
        } else {
          min = 0;
          max = Math.max(name === 'wind' ? 20 : 1, max);
        }
        skalen[name] = [min, max];
      }
    }

    const index = () => Math.max(0, daten.zeit.indexOf(zeitpunkt));
    const richtungVon = (grad) => ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'][Math.round(((grad ?? 0) % 360) / 45) % 8];

    /** Schild-Text eines Punkts für die aktuelle Ebene */
    function schild(p, i) {
      const e = EBENEN[ebene];
      const wert = p.h[e.feld][i];
      if (wert === null || wert === undefined) return '';
      // Wind: Pfeil zeigt, WOHIN der Wind weht (Richtung + 180°)
      const pfeil = ebene === 'wind'
        ? `<span class="pfeil" style="transform:rotate(${(p.h.wind_direction_10m[i] + 180) % 360}deg)">↑</span>`
        : '';
      const text = ebene === 'temperatur' ? Math.round(wert) + '°' : ebene === 'niederschlag' ? WS.ui.r(wert) : Math.round(wert);
      return `<span class="schild">${pfeil}${text}</span>`;
    }

    /** Alle Werte eines Rasterpunkts zur gewählten Stunde (für Popups) */
    function punktInfo(p) {
      const i = index();
      const h = p.h;
      const entfernung = Math.round(k.distance([mitteOrt.lat, mitteOrt.lon], [p.lat, p.lon]) / 1000);
      const lage = entfernung < 2 ? 'gewählter Ort' : `${entfernung} km vom gewählten Ort`;
      return `<div class="punkt-info">
        <strong>${WS.ui.uhrzeit(daten.zeit[i])} Uhr · ${lage}</strong>
        <dl>
          <dt>Temperatur</dt><dd>${WS.ui.r(h.temperature_2m[i])} °C</dd>
          <dt>Niederschlag</dt><dd>${WS.ui.r(h.precipitation[i])} mm/h</dd>
          <dt>Wind</dt><dd>${Math.round(h.wind_speed_10m[i])} km/h aus ${richtungVon(h.wind_direction_10m[i])}</dd>
        </dl>
        <small>${p.lat.toFixed(2)}° N, ${p.lon.toFixed(2)}° O</small>
      </div>`;
    }

    // =================== 2D (Leaflet) ===================
    /** Legt die 25 Kacheln und Schilder EINMAL an (bei neuen Daten) */
    function aufbauen() {
      schicht.clearLayers();
      kacheln = [];
      if (!daten) return;
      const { lat: dLat, lon: dLon } = daten.schritt;
      daten.punkte.forEach((p) => {
        const rechteck = L.rectangle(
          [[p.lat - dLat / 2, p.lon - dLon / 2], [p.lat + dLat / 2, p.lon + dLon / 2]],
          { color: '#ffffff', weight: 1, opacity: 0.8, fillOpacity: 0.45 }
        ).addTo(schicht);
        rechteck.on('click', (ev) => L.popup({ maxWidth: 240 }).setLatLng(ev.latlng).setContent(punktInfo(p)).openOn(k));
        const marke = L.marker([p.lat, p.lon], {
          interactive: false, keyboard: false,
          icon: L.divIcon({ className: 'raster-wert', html: '', iconSize: [56, 22], iconAnchor: [28, 11] }),
        }).addTo(schicht);
        kacheln.push({ rechteck, marke, punkt: p });
      });
      mitte.bringToFront();
      skalenBerechnen();
      legendeFuer = null;
      einpassen();
    }

    /** Ausschnitt so wählen, dass das ganze Raster zu sehen ist (nur wenn sichtbar) */
    function einpassen() {
      if (dreiD.an) return dreiD.einpassen();
      if (!el2d.offsetWidth) return; // versteckt → später
      k.invalidateSize({ pan: false });
      if (kacheln.length) k.fitBounds(L.featureGroup(kacheln.map((x) => x.rechteck)).getBounds(), { padding: [8, 8], animate: false });
    }

    /** Aktualisiert nur Farben und Zahlen – schnell genug für den Zeitschieber */
    function zeichnen() {
      if (!daten || !kacheln.length) return;
      const i = index();
      const e = EBENEN[ebene];
      kacheln.forEach(({ rechteck, marke, punkt: p }) => {
        const wert = p.h[e.feld][i];
        const leer = wert === null || wert === undefined;
        rechteck.setStyle({
          fillColor: leer ? '#fff' : farbe(ebene, wert, skalen[ebene]),
          fillOpacity: zeigeFarben && !leer ? 0.45 : 0,
          opacity: zeigeFarben ? 0.8 : 0,
        });
        const el = marke.getElement();
        if (el) el.innerHTML = zeigeZahlen ? schild(p, i) : '';
      });
      legendeZeichnen();
      if (dreiD.an) dreiD.zeichnen();
    }

    function legendeZeichnen() {
      if (legendeFuer === ebene) return; // Legende ändert sich nur mit der Ebene
      legendeFuer = ebene;
      const e = EBENEN[ebene];
      const [min, max] = skalen[ebene] || e.skala;
      legendeEl.innerHTML = `
        <span>${min} ${esc(e.einheit)}</span>
        <span class="verlauf" style="background:linear-gradient(90deg,${VERLAEUFE[ebene].join(',')})"></span>
        <span>${max} ${esc(e.einheit)}</span>
        <span class="leise">· Skala passt sich der Umgebung an${dreiD.an ? ' · Säulenhöhe = Wert' : ''}</span>`;
    }

    // =================== 3D (MapLibre, schräge Säulen) ===================
    const dreiD = {
      an: false,
      karte: null,
      marken: [],

      async einschalten() {
        if (!bedienung.el3d) return;
        await maplibreLaden();
        this.an = true;
        el2d.hidden = true;
        bedienung.el3d.hidden = false;
        if (!this.karte) await this.erstellen();
        this.karte.resize();
        this.markenBauen();
        this.einpassen();
        legendeFuer = null;
        zeichnen();
      },

      ausschalten() {
        this.an = false;
        if (bedienung.el3d) bedienung.el3d.hidden = true;
        el2d.hidden = false;
        legendeFuer = null;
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
          const p = daten && daten.punkte[e.features[0].properties.nr];
          if (p) new maplibregl.Popup({ maxWidth: '240px' }).setLngLat(e.lngLat).setHTML(punktInfo(p)).addTo(m);
        });
        m.on('mouseenter', 'saeulen', () => (m.getCanvas().style.cursor = 'pointer'));
        m.on('mouseleave', 'saeulen', () => (m.getCanvas().style.cursor = ''));
        this.karte = m;
      },

      /** Zahlen-Schilder als HTML über der Karte (bleiben auch schräg gut lesbar) */
      markenBauen() {
        this.marken.forEach((x) => x.remove());
        this.marken = [];
        if (!daten || !this.karte) return;
        this.marken = daten.punkte.map((p) => {
          const el = document.createElement('div');
          el.className = 'raster-wert';
          return new maplibregl.Marker({ element: el, anchor: 'top' }).setLngLat([p.lon, p.lat]).addTo(this.karte);
        });
      },

      einpassen() {
        if (!this.karte || !daten) return;
        const { lat: dLat, lon: dLon } = daten.schritt;
        const lats = daten.punkte.map((p) => p.lat);
        const lons = daten.punkte.map((p) => p.lon);
        this.karte.fitBounds(
          [[Math.min(...lons) - dLon / 2, Math.min(...lats) - dLat / 2], [Math.max(...lons) + dLon / 2, Math.max(...lats) + dLat / 2]],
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
        const { lat: dLat, lon: dLon } = daten.schritt;
        const features = [];
        daten.punkte.forEach((p, nr) => {
          const wert = p.h[e.feld][i];
          if (wert === null || wert === undefined) return;
          const a = dLat * 0.35;
          const b = dLon * 0.35;
          features.push({
            type: 'Feature',
            properties: {
              nr,
              farbe: farbe(ebene, wert, skalen[ebene]),
              hoehe: 500 + stelle(wert, skalen[ebene] || e.skala) * 20000,
            },
            geometry: {
              type: 'Polygon',
              coordinates: [[[p.lon - b, p.lat - a], [p.lon + b, p.lat - a], [p.lon + b, p.lat + a], [p.lon - b, p.lat + a], [p.lon - b, p.lat - a]]],
            },
          });
        });
        this.karte.getSource('saeulen').setData({ type: 'FeatureCollection', features });
        this.marken.forEach((mk, nr) => {
          mk.getElement().innerHTML = zeigeZahlen ? schild(daten.punkte[nr], i) : '';
        });
      },

      ortWechseln() {
        this.marken.forEach((x) => x.remove());
        this.marken = [];
        if (this.karte && this.karte.getSource('saeulen')) {
          this.karte.getSource('saeulen').setData({ type: 'FeatureCollection', features: [] });
          this.karte.jumpTo({ center: [mitteOrt.lon, mitteOrt.lat] });
        }
      },
    };

    // ---- Bedienelemente: Farben / Zahlen / 3D ----
    const { farbenEl, zahlenEl, knopf3d, statusEl } = bedienung;
    if (farbenEl) {
      farbenEl.checked = zeigeFarben;
      farbenEl.addEventListener('change', () => {
        zeigeFarben = farbenEl.checked;
        localStorage.setItem('ws-karte-farben', zeigeFarben ? '1' : '0');
        zeichnen();
      });
    }
    if (zahlenEl) {
      zahlenEl.checked = zeigeZahlen;
      zahlenEl.addEventListener('change', () => {
        zeigeZahlen = zahlenEl.checked;
        localStorage.setItem('ws-karte-zahlen', zeigeZahlen ? '1' : '0');
        zeichnen();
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
        if (dreiD.an) { dreiD.markenBauen(); dreiD.einpassen(); }
        zeichnen();
      },
      setzeEbene(e) { ebene = e; localStorage.setItem('ws-karten-ebene', e); zeichnen(); },
      setzeZeit(t) { if (t !== zeitpunkt) { zeitpunkt = t; zeichnen(); } },
      setzeOrt(o) {
        daten = null;
        kacheln = [];
        mitteOrt = { lat: o.lat, lon: o.lon };
        schicht.clearLayers();
        mitte.setLatLng([o.lat, o.lon]);
        k.setView([o.lat, o.lon], 9);
        dreiD.ortWechseln();
      },
    };
  }

  return { kategorie, himmel, stimmung, messer, wetterkarte };
})();
