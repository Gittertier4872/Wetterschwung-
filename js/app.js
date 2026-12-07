/* ==========================================================================
   app.js – Hauptseite (index.html)
   Verbindet Datenschicht (WS.daten) und Anzeige.
   Aufbau:  Start → Ort wählen → Abschnitte laden (erst beim Hinscrollen)
   ========================================================================== */

(() => {
  const ui = WS.ui;
  const S = WS.statistik;
  const $ = (sel) => document.querySelector(sel);

  // ---- Zustand der Seite --------------------------------------------------
  let ort = null;
  let karte = null;
  let markierung = null;
  let beobachter = [];
  const z = {
    jetzt: null,
    ensemble: null, // Rohdaten der Ensemble-API
    szenVariable: 'temperature_2m',
    gewichte: null, // {modellId: Gewicht}
    gewichteQuelle: null, // Name des Zeitraums
    genauigkeit: new Map(), // Zeitraum-ID → Ergebnis
    frueher: null,
    zukunft: null,
  };

  // ========================================================================
  // START
  // ========================================================================
  async function start() {
    ui.diagrammGrundeinstellungen();
    // Höhe der Kopfzeile merken, damit der Zeitschieber direkt darunter klebt
    const kopfHoehe = () => document.documentElement.style.setProperty('--kopf-hoehe', document.querySelector('.kopf').offsetHeight + 'px');
    kopfHoehe();
    window.addEventListener('resize', kopfHoehe, { passive: true });
    ui.modusVerbinden();
    ui.zaehlerVerbinden($('#abrufzaehler'));

    // sofort mit gespeichertem Ort oder Berlin starten; erlaubter Standort kommt später dazu
    ort = WS.orte.startort((standort) => ortWaehlen(standort, true));
    karte = WS.orte.karte('karte', ort, 8);
    markierung = L.marker([ort.lat, ort.lon]).addTo(karte);
    karte.on('click', (e) => ortWaehlen(WS.orte.kartenpunkt(e.latlng.lat, e.latlng.lng), false));
    WS.orte.sucheVerbinden($('#suche'), $('#treffer'), (o) => ortWaehlen(o, true));

    // Datenschutz-Schalter: Standort nie verwenden
    const schalter = $('#standort-aus');
    schalter.checked = WS.orte.standortAus();
    schalter.addEventListener('change', () => {
      const ersatz = WS.orte.standortAusSetzen(schalter.checked);
      if (ersatz) ortWaehlen(ersatz, true); // gespeicherten Gerätestandort durch Berlin ersetzen
    });

    szenarioBedienungBauen();
    zeitraumBedienungBauen();
    zeitschieberVerbinden();
    wetterkarteEinrichten();
    // Kinder-Inhalte hängen vom Modus ab → beim Umschalten neu zeichnen
    document.addEventListener('ws-modus', () => {
      if (z.jetzt) {
        jetztZeigen(); // Profi zeigt die gewählte Stunde, Kinder immer "jetzt"
        kinderJetztZeigen();
      }
      if (ui.modus() === 'profi') {
        // Karte war versteckt → Größe neu berechnen, Raster bei Bedarf laden
        setTimeout(() => wetterKarte && wetterKarte.einpassen(), 50);
        ladeRaster();
      }
    });

    allesLaden();
  }

  function ortWaehlen(neu, zentrieren) {
    ort = neu;
    WS.orte.speichern(ort);
    markierung.setLatLng([ort.lat, ort.lon]);
    if (zentrieren) karte.setView([ort.lat, ort.lon], 9);
    if (wetterKarte) wetterKarte.setzeOrt(ort);
    abspielenStopp();
    Object.assign(z, { jetzt: null, stunde: 0, null: 0, reihe: null, raster: null, ensemble: null, gewichte: null, gewichteQuelle: null, frueher: null, zukunft: null, schnee: null });
    z.genauigkeit = new Map();
    allesLaden();
    document.querySelector('#jetzt').scrollIntoView({ behavior: 'smooth' });
  }

  function allesLaden() {
    $('#ort-name').textContent = WS.orte.beschriftung(ort);
    document.title = `${ort.name} – Wetterschwung`;
    beobachter.forEach((b) => b && b.disconnect());

    // Alle Abschnitte laden sofort im Hintergrund – und zwar GLEICHZEITIG:
    // Jede Open-Meteo-API (Ensemble, Archiv, Klima …) hat ihr eigenes Kontingent,
    // sie bremsen sich also nicht gegenseitig. Innerhalb einer API sorgt die
    // Warteschlange in api.js dafür, dass das Minuten-Limit eingehalten wird.
    for (const id of ['#szen-inhalt', '#gen-inhalt', '#frueher-inhalt', '#zukunft-inhalt']) {
      ui.laden($(id), 'Wird im Hintergrund geladen …');
    }
    $('#kind-schnee').innerHTML = '';
    // Grobe Aussage aus dem vorberechneten Raster (kostet kein Kontingent)
    const o = ort;
    z.grob = null;
    grobVersprechen = WS.raster.grob(o).then((g) => {
      if (veraltet(o)) return null;
      z.grob = g;
      if (z.jetzt) kinderJetztZeigen(); // Freibad-Hinweis kennt nun die heißen Tage
      return g;
    });
    ladeJetzt();
    ladeSzenarien();
    ladeGenauigkeit();
    ladeFrueher();
    ladeZukunft();
  }

  let grobVersprechen = Promise.resolve(null);

  /** Prüft nach einem Abruf, ob inzwischen ein anderer Ort gewählt wurde */
  const veraltet = (o) => o !== ort;

  // ========================================================================
  // 1. JETZT
  // ========================================================================
  async function ladeJetzt() {
    const o = ort;
    const box = $('#jetzt-aktuell');
    ui.laden(box);
    try {
      const j = await WS.daten.jetzt(o);
      if (veraltet(o)) return;
      z.jetzt = j;
      z.reihe = j.alle; // Stunden für den Zeitschieber (später evtl. mit Vergangenheit davor)
      z.null = 0; // Position von "jetzt" in z.reihe
      z.stunde = 0;
      delete $('#tage').dataset.fertig;
      zeitschieberEinrichten();
      jetztZeigen();
      kinderJetztZeigen();
      if (ui.modus() === 'profi') ladeRaster();
    } catch (e) {
      ui.fehler(box, e, ladeJetzt);
    }
  }

  // ---- Werte zu einer bestimmten Stunde (z.null = jetzt) -------------------
  function werteZurStunde(i) {
    const a = z.jetzt.aktuell;
    const h = z.reihe;
    if (i === z.null) return { ...a, zeit: a.time };
    const w = (feld) => h[feld][i];
    return {
      zeit: h.time[i],
      temperature_2m: w('temperature_2m'),
      apparent_temperature: w('apparent_temperature'),
      weather_code: w('weather_code'),
      is_day: w('is_day'),
      wind_speed_10m: w('wind_speed_10m'),
      wind_gusts_10m: w('wind_gusts_10m'),
      wind_direction_10m: w('wind_direction_10m'),
      relative_humidity_2m: w('relative_humidity_2m'),
      precipitation: w('precipitation'),
      cloud_cover: w('cloud_cover'),
      regenWkt: w('precipitation_probability'),
    };
  }

  function jetztZeigen() {
    const { tage: t } = z.jetzt;
    const i = ui.modus() === 'profi' ? z.stunde : z.null;
    const a = werteZurStunde(i);
    const c = WS.wettercodes.von(a.weather_code, a.is_day === 1);
    const tagIndex = Math.max(0, t.time.indexOf(a.zeit.slice(0, 10)));
    const richtung = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'][Math.round(((a.wind_direction_10m ?? 0) % 360) / 45) % 8];

    $('#jetzt-aktuell').innerHTML = `
      <div class="aktuell">
        <div class="aktuell-emoji" aria-hidden="true">${c.emoji}</div>
        <div class="aktuell-temp">${ui.r(a.temperature_2m)} °C</div>
        <div class="aktuell-text">
          <span class="nur-profi">${c.text} · gefühlt ${ui.r(a.apparent_temperature)} °C</span>
          <span class="nur-kind">${c.kind}</span>
        </div>
        <div class="werte-raster nur-profi">
          <div class="wert"><small>Wind / Böen</small><strong>${Math.round(a.wind_speed_10m)} / ${Math.round(a.wind_gusts_10m)} km/h <span class="leise">aus ${richtung}</span></strong></div>
          <div class="wert"><small>Luftfeuchte</small><strong>${a.relative_humidity_2m} %</strong></div>
          <div class="wert"><small>Bewölkung</small><strong>${a.cloud_cover} %</strong></div>
          <div class="wert"><small>Niederschlag${i === z.null ? '' : ' / Std.'}</small><strong>${ui.r(a.precipitation)} mm${a.regenWkt !== undefined ? ` <span class="leise">· ${a.regenWkt ?? '–'} %</span>` : ''}</strong></div>
          <div class="wert"><small>UV-Index max.</small><strong>${ui.r(t.uv_index_max[tagIndex])}</strong></div>
          <div class="wert"><small>Sonne</small><strong>${ui.uhrzeit(t.sunrise[tagIndex])} – ${ui.uhrzeit(t.sunset[tagIndex])}</strong></div>
        </div>
      </div>`;

    stundenDiagramm();

    // 7 Tage: nur bei neuen Daten aufbauen, danach nur die Markierung verschieben
    if (!$('#tage').dataset.fertig) tageZeigen();
    const gewaehlt = i !== z.null ? a.zeit.slice(0, 10) : null;
    document.querySelectorAll('#tage li').forEach((li) => li.classList.toggle('gewaehlt', li.dataset.tag === gewaehlt));

    if (wetterKarte) wetterKarte.setzeZeit(z.reihe.time[i]);
  }

  /** 7-Tage-Liste – in der Profi-Ansicht anklickbar (springt mit dem Zeitschieber dorthin) */
  function tageZeigen() {
    const t = z.jetzt.tage;
    $('#tage').dataset.fertig = '1';
    $('#tage').innerHTML = t.time
      .map((tag, k) => {
        const cc = WS.wettercodes.von(t.weather_code[k]);
        return `<li data-tag="${tag}">
          <span class="tag-name">${k === 0 ? 'Heute' : ui.wochentag(tag)}</span>
          <span class="tag-emoji" title="${cc.text}">${cc.emoji}</span>
          <span class="tag-regen">💧 ${t.precipitation_probability_max[k] ?? '–'} %<span class="nur-profi"> · ${ui.r(t.precipitation_sum[k])} mm</span></span>
          <span class="tag-temp"><span class="min">${Math.round(t.temperature_2m_min[k])}°</span> / <strong>${Math.round(t.temperature_2m_max[k])}°</strong></span>
        </li>`;
      })
      .join('');
  }

  // ---- Stundendiagramm -----------------------------------------------------
  // Kinder: die nächsten 24 Stunden. Profi: 24 Stunden um den gewählten
  // Zeitpunkt, mit gestrichelter Linie an der gewählten Stunde.
  let stundenChart = null;
  const markierungsLinie = {
    id: 'markierung',
    afterDatasetsDraw(chart, _args, opt) {
      if (opt.index === null || opt.index === undefined) return;
      const x = chart.scales.x.getPixelForValue(opt.index);
      const { top, bottom } = chart.chartArea;
      const c = chart.ctx;
      c.save();
      c.strokeStyle = '#1b1b1b';
      c.lineWidth = 1.5;
      c.setLineDash([4, 3]);
      c.beginPath();
      c.moveTo(x, top);
      c.lineTo(x, bottom);
      c.stroke();
      c.restore();
    },
  };

  function stundenFenster() {
    const h = z.reihe;
    const profi = ui.modus() === 'profi';
    const i = profi ? z.stunde : z.null;
    const start = profi ? Math.max(0, Math.min(i - 6, h.time.length - 24)) : z.null;
    const bereich = (feld) => h[feld].slice(start, start + 24);
    return {
      start,
      labels: bereich('time').map((x) => (x.slice(11, 13) === '00' ? ui.wochentag(x.slice(0, 10)) : ui.uhrzeit(x))),
      temperatur: bereich('temperature_2m'),
      regenWkt: bereich('precipitation_probability'),
      markierung: profi ? i - start : null,
    };
  }

  function stundenDiagramm() {
    const f = stundenFenster();
    // Schon vorhanden? Dann nur die Daten tauschen – beim Schieben viel flüssiger.
    if (stundenChart && stundenChart.ctx) {
      stundenChart.data.labels = f.labels;
      stundenChart.data.datasets[0].data = f.temperatur;
      stundenChart.data.datasets[1].data = f.regenWkt;
      stundenChart.options.plugins.markierung.index = f.markierung;
      stundenChart.update('none');
      return;
    }
    stundenChart = ui.diagramm($('#diagramm-stunden'), {
      plugins: [markierungsLinie],
      data: {
        labels: f.labels,
        datasets: [
          {
            type: 'line', label: 'Temperatur (°C)', data: f.temperatur, yAxisID: 'y',
            borderColor: '#b3261e', backgroundColor: '#b3261e', tension: 0.3, pointRadius: 0,
          },
          {
            type: 'bar', label: 'Regenwahrscheinlichkeit (%)', data: f.regenWkt, yAxisID: 'y2',
            backgroundColor: 'rgba(31,78,121,.32)',
          },
        ],
      },
      options: {
        interaction: { mode: 'index', intersect: false },
        // Profi: Klick ins Diagramm setzt den Zeitschieber auf diese Stunde
        onClick: (e, _el, chart) => {
          if (ui.modus() !== 'profi') return;
          const idx = Math.round(chart.scales.x.getValueForPixel(e.x));
          stundeSetzen(stundenFenster().start + idx);
        },
        plugins: { markierung: { index: f.markierung } },
        scales: {
          x: { ticks: { maxTicksLimit: ui.achsenTicks() } },
          y: { title: { display: false }, ...SKALA.temperatur },
          y2: { position: 'right', min: 0, max: 100, grid: { display: false } },
        },
      },
    });
  }

  // ---- Feste Achsen: gleiche Höhe = gleicher Wert, an jedem Ort und zu jeder Zeit ----
  const SKALA = {
    temperatur: { min: -20, max: 40 }, // wie das Thermometer der Kinder
    rmse: { min: 0, max: 6 },
    jahresmittel: { min: -5, max: 20 }, // Jahresmittel von der Zugspitze bis Südeuropa
  };

  // ========================================================================
  // ZEITSCHIEBER (Profi)
  // ========================================================================
  function zeitschieberEinrichten() {
    const h = z.reihe;
    const regler = $('#zs-regler');
    regler.max = h.time.length - 1;
    regler.value = z.stunde;
    $('#zeitschieber').hidden = false;
    $('#zs-vergangenheit').hidden = z.null > 0;
    // Tagesmarken unter dem Regler (jeweils Mitternacht) + Marke für "jetzt"
    const n = h.time.length - 1;
    const marken = h.time
      .map((t, k) => (k > 0 && t.slice(11, 13) === '00' && (z.null === 0 || Math.abs(k - z.null) > 14)
        ? `<span style="left:${(k / n) * 100}%">${ui.wochentag(t.slice(0, 10))}</span>` : ''))
      .join('');
    $('#zs-tage').innerHTML = marken
      + (z.null > 0 ? `<span class="zs-jetzt-marke" style="left:${(z.null / n) * 100}%">jetzt</span>` : '');
    zeitschieberText();
  }

  function zeitschieberText() {
    const h = z.reihe;
    const t = h.time[z.stunde];
    const d = z.stunde - z.null; // Abstand zu jetzt in Stunden
    const heute = z.jetzt.aktuell.time.slice(0, 10);
    const tag = t.slice(0, 10) === heute
      ? 'Heute'
      : new Date(t).toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'numeric' });
    const abstand = (x) => (x >= 48 ? `${Math.floor(x / 24)} Tg. ${x % 24} Std.` : `${x} Std.`);
    $('#zs-zeit').innerHTML = d === 0
      ? `<strong>Jetzt</strong> <span class="leise">· Regler ziehen: ${z.null > 0 ? '7 Tage zurück und ' : ''}7 Tage voraus</span>`
      : `<strong>${tag}, ${ui.uhrzeit(t)} Uhr</strong> <span class="leise">· ${d > 0 ? `in ${abstand(d)}` : `vor ${abstand(-d)}`}</span>`;
    $('#zs-jetzt').hidden = d === 0;
  }

  // ---- Abspielen: vorwärts oder rückwärts, Schrittweite und Tempo wählbar ----
  const zsEinstellung = {
    schritt: Number(localStorage.getItem('ws-zs-schritt')) || 1, // Stunden pro Schritt
    tempo: Number(localStorage.getItem('ws-zs-tempo')) || 700, // Millisekunden pro Schritt
  };
  let abspielTakt = null;
  let abspielRichtung = 1;
  function abspielenStart(richtung) {
    if (!z.jetzt) return;
    abspielenStopp();
    const max = z.reihe.time.length - 1;
    // am Rand angekommen? Dann am anderen Ende neu anfangen
    if (richtung > 0 && z.stunde + zsEinstellung.schritt > max) stundeSetzen(0);
    if (richtung < 0 && z.stunde - zsEinstellung.schritt < 0) stundeSetzen(max);
    abspielRichtung = richtung;
    const knopf = richtung > 0 ? $('#zs-abspielen') : $('#zs-rueckwaerts');
    knopf.textContent = '❚❚';
    knopf.setAttribute('aria-pressed', 'true');
    abspielTakt = setInterval(() => {
      const ziel = z.stunde + abspielRichtung * zsEinstellung.schritt;
      if (ziel < 0 || ziel > z.reihe.time.length - 1) return abspielenStopp();
      stundeSetzen(ziel);
    }, zsEinstellung.tempo);
  }
  function abspielenStopp() {
    if (!abspielTakt) return;
    clearInterval(abspielTakt);
    abspielTakt = null;
    $('#zs-abspielen').innerHTML = '<span class="breit">Vor </span>▶';
    $('#zs-rueckwaerts').innerHTML = '◀<span class="breit"> Zurück</span>';
    $('#zs-abspielen').setAttribute('aria-pressed', 'false');
    $('#zs-rueckwaerts').setAttribute('aria-pressed', 'false');
  }

  let schiebeRahmen = 0;
  function stundeSetzen(i) {
    if (!z.jetzt) return;
    const max = z.reihe.time.length - 1;
    z.stunde = Math.max(0, Math.min(max, Math.round(i)));
    $('#zs-regler').value = z.stunde;
    zeitschieberText();
    // höchstens einmal pro Bildschirm-Bild neu zeichnen → flüssig auch auf dem Handy
    cancelAnimationFrame(schiebeRahmen);
    schiebeRahmen = requestAnimationFrame(jetztZeigen);
  }

  /** Lädt die letzten 7 Tage und hängt sie VOR die Vorhersage */
  const VERGANGENHEIT_TEXT = '⟲ <span class="breit">Letzte </span>7 Tage<span class="breit"> laden</span><span class="schmal"> zurück</span>';
  async function vergangenheitLaden() {
    const o = ort;
    const knopf = $('#zs-vergangenheit');
    if (!z.jetzt || z.null > 0) return;
    knopf.disabled = true;
    knopf.textContent = 'Lade …';
    try {
      const v = await WS.daten.vergangenheit(o, z.reihe.time[0]);
      if (veraltet(o) || !z.jetzt) return;
      const n = v.time.length;
      if (!n) throw new Error('Keine Daten aus der Vergangenheit erhalten.');
      const leer = new Array(n).fill(null);
      z.reihe = Object.fromEntries(Object.keys(z.jetzt.alle).map((k) => [k, (v[k] || leer).concat(z.jetzt.alle[k])]));
      z.null = n;
      z.stunde += n;
      knopf.innerHTML = VERGANGENHEIT_TEXT;
      zeitschieberEinrichten();
      stundeSetzen(z.stunde);
    } catch (e) {
      knopf.textContent = '⚠️ ' + e.message;
      setTimeout(() => { knopf.innerHTML = VERGANGENHEIT_TEXT; }, 5000);
    } finally {
      knopf.disabled = false;
    }
  }

  function zeitschieberVerbinden() {
    const schrittWahl = $('#zs-schritt');
    const tempoWahl = $('#zs-tempo');
    schrittWahl.value = String(zsEinstellung.schritt);
    tempoWahl.value = String(zsEinstellung.tempo);
    if (!schrittWahl.value) { schrittWahl.value = '1'; zsEinstellung.schritt = 1; }
    if (!tempoWahl.value) { tempoWahl.value = '700'; zsEinstellung.tempo = 700; }
    schrittWahl.addEventListener('change', () => {
      zsEinstellung.schritt = Number(schrittWahl.value);
      localStorage.setItem('ws-zs-schritt', schrittWahl.value);
    });
    tempoWahl.addEventListener('change', () => {
      zsEinstellung.tempo = Number(tempoWahl.value);
      localStorage.setItem('ws-zs-tempo', tempoWahl.value);
      if (abspielTakt) abspielenStart(abspielRichtung); // neues Tempo sofort
    });
    $('#zs-regler').addEventListener('input', (e) => stundeSetzen(Number(e.target.value)));
    $('#zs-zurueck').addEventListener('click', () => stundeSetzen(z.stunde - zsEinstellung.schritt));
    $('#zs-vor').addEventListener('click', () => stundeSetzen(z.stunde + zsEinstellung.schritt));
    $('#zs-jetzt').addEventListener('click', () => { abspielenStopp(); stundeSetzen(z.null); });
    $('#zs-abspielen').addEventListener('click', () => (abspielTakt && abspielRichtung > 0 ? abspielenStopp() : abspielenStart(1)));
    $('#zs-rueckwaerts').addEventListener('click', () => (abspielTakt && abspielRichtung < 0 ? abspielenStopp() : abspielenStart(-1)));
    $('#zs-vergangenheit').addEventListener('click', vergangenheitLaden);
    // Wer selbst schiebt, übernimmt – das Abspielen stoppt
    ['#zs-regler', '#zs-zurueck', '#zs-vor'].forEach((id) => $(id).addEventListener('pointerdown', abspielenStopp));
    // Klick auf einen Tag der 7-Tage-Liste → 13 Uhr an diesem Tag (heute: jetzt)
    $('#tage').addEventListener('click', (e) => {
      const li = e.target.closest('li[data-tag]');
      if (!li || ui.modus() !== 'profi' || !z.jetzt) return;
      const k = z.reihe.time.indexOf(`${li.dataset.tag}T13:00`);
      stundeSetzen(li.dataset.tag === z.jetzt.aktuell.time.slice(0, 10) || k < 0 ? z.null : k);
    });
  }

  // ========================================================================
  // WETTERKARTE (Profi)
  // ========================================================================
  let wetterKarte = null;
  let kartenGroesse = localStorage.getItem('ws-karte-groesse') || 'klein';
  if (!WS.daten.KARTEN_GROESSEN[kartenGroesse]) kartenGroesse = 'klein';

  function wetterkarteEinrichten() {
    wetterKarte = WS.visuell.wetterkarte('karte-wetter', $('#karte-legende'), ort, {
      farbenEl: $('#karte-farben'),
      stroemungEl: $('#karte-stroemung'),
      grundEl: $('#karte-grund'),
      statusEl: $('#karte-status'),
    });
    const knoepfe = document.querySelectorAll('.ebenen [data-ebene]');
    const markieren = () => knoepfe.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.ebene === wetterKarte.ebene())));
    knoepfe.forEach((b) => b.addEventListener('click', () => { wetterKarte.setzeEbene(b.dataset.ebene); markieren(); }));
    markieren();

    // Größe des Ausschnitts: jede Größe wird erst beim Antippen geladen
    const groessen = document.querySelectorAll('#karte-groesse [data-groesse]');
    groessen.forEach((b) => {
      const g = WS.daten.KARTEN_GROESSEN[b.dataset.groesse];
      b.title = `${g.nx} × ${g.ny} = ${g.nx * g.ny} Messpunkte, kostet etwa ${g.nx * g.ny} Abrufe`;
      b.addEventListener('click', () => {
        if (b.dataset.groesse === kartenGroesse && z.raster) return;
        kartenGroesse = b.dataset.groesse;
        localStorage.setItem('ws-karte-groesse', kartenGroesse);
        z.raster = null;
        ladeRaster();
      });
    });
    groesseMarkieren();
  }
  function groesseMarkieren() {
    document.querySelectorAll('#karte-groesse [data-groesse]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.groesse === kartenGroesse)));
  }

  let rasterLaeuft = null;
  async function ladeRaster() {
    const o = ort;
    const groesse = kartenGroesse;
    if (z.raster || !wetterKarte) return;
    if (rasterLaeuft === `${o.lat},${o.lon},${groesse}`) return; // läuft schon
    rasterLaeuft = `${o.lat},${o.lon},${groesse}`;
    groesseMarkieren();
    const g = WS.daten.KARTEN_GROESSEN[groesse];
    const knoepfe = document.querySelectorAll('#karte-groesse button');
    knoepfe.forEach((b) => (b.disabled = true));
    $('#karte-status').textContent = `Karte wird geladen: ${g.nx * g.ny} Messpunkte (etwa ${g.nx * g.ny} Abrufe) …`;
    try {
      const r = await WS.daten.raster(o, groesse);
      if (veraltet(o) || groesse !== kartenGroesse) return;
      z.raster = r;
      wetterKarte.setzeDaten(r);
      if (z.jetzt) wetterKarte.setzeZeit(z.reihe.time[z.stunde]);
      const abstand = Math.round(g.lat * 111);
      $('#karte-status').textContent = `${g.nx} × ${g.ny} = ${g.nx * g.ny} Messpunkte im Abstand von etwa ${abstand} km auf rund ${g.km} km, dazwischen weich verbunden. 7 Tage zurück und 7 Tage voraus.`;
    } catch (e) {
      $('#karte-status').textContent = '⚠️ ' + e.message;
    } finally {
      if (rasterLaeuft === `${o.lat},${o.lon},${groesse}`) rasterLaeuft = null;
      knoepfe.forEach((b) => (b.disabled = false));
      // inzwischen eine andere Größe gewählt? Dann die jetzt laden
      if (!z.raster && !veraltet(o) && groesse !== kartenGroesse) ladeRaster();
    }
  }

  // ---- Kinder-Teil von "Jetzt": Hinweise, Tiere, Quiz ----
  function kinderJetztZeigen() {
    const heiss2050 = z.zukunft ? z.zukunft.heisseTage.zukunft : z.grob && z.grob.k ? z.grob.k.hz : null;
    const w = WS.kinder.wetterlage(z.jetzt, heiss2050 !== null ? { heisseTage2050: heiss2050 } : {});
    const H = WS.hinweise;
    const hinweise = H.fuer(w);

    WS.visuell.himmel($('#himmel'), z.jetzt.aktuell);
    WS.visuell.stimmung(z.jetzt.aktuell);
    WS.visuell.messer($('#kind-messer'), z.jetzt);
    WS.spielplatz.mixer($('#kind-mixer'), w);
    WS.spielplatz.lexikon($('#kind-lexikon'), w);

    $('#kind-hinweise').innerHTML = `
      <p class="kind-satz">🌡️ Draußen ist es ${H.vergleich(H.temperaturVergleiche, w.temp)}.</p>
      <p class="kind-satz">💨 ${H.vergleich(H.windVergleiche, w.wind)}.</p>
      ${hinweise.map((h) => `<p class="kind-hinweis">${h}</p>`).join('')}`;

    const tiere = WS.kinder.passendeTiere(w);
    const auswahl = [...tiere.freut.slice(0, 2), ...tiere.versteckt.slice(0, 1)];
    $('#kind-tiere').innerHTML = auswahl.length
      ? auswahl.map(WS.kinder.tierKarte).join('')
      : '<p class="karte-box">Heute ist ein ganz normales Wetter – die Tiere machen, was sie immer machen. 🐾</p>';

    const quiz = WS.kinder.tierQuiz(w);
    const quizBox = $('#kind-quiz-tier');
    if (quiz) {
      WS.kinder.quizAnzeigen(
        quizBox,
        `❓ ${quiz.frage}`,
        quiz.antworten.map((t) => ({ label: `${t.emoji} ${t.name}`, richtig: t === quiz.loesung })),
        quiz.loesung.satz
      );
    } else {
      quizBox.innerHTML = '';
    }
  }

  // ========================================================================
  // 2. SZENARIEN
  // ========================================================================
  function szenarioBedienungBauen() {
    const box = $('#szen-variable');
    box.innerHTML = Object.entries(WS.daten.SZENARIO_VARIABLEN)
      .map(([id, v]) => `<button type="button" data-var="${id}" aria-pressed="${id === z.szenVariable}">${v.name}</button>`)
      .join('');
    box.addEventListener('click', (e) => {
      const k = e.target.closest('button');
      if (!k) return;
      z.szenVariable = k.dataset.var;
      box.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b === k)));
      szenarienZeigen();
    });
    $('#szen-spaghetti').addEventListener('change', szenarienZeigen);
  }

  async function ladeSzenarien() {
    const o = ort;
    const box = $('#szen-inhalt');
    ui.laden(box, 'Lade über 250 Modell-Läufe … (das ist ein großer Abruf)');
    try {
      const roh = await WS.daten.ensembleRoh(o);
      if (veraltet(o)) return;
      z.ensemble = roh;
      szenarienZeigen();
      ladeSchnee(); // Schnee-Wahrscheinlichkeit bis 35 Tage ergänzen
      // Gewichte aus der Trefferquote im Hintergrund nachladen
      gewichteAktualisieren();
    } catch (e) {
      ui.fehler(box, e, ladeSzenarien);
    }
  }

  function szenarienZeigen() {
    if (!z.ensemble) return;
    const box = $('#szen-inhalt');
    const V = WS.daten.SZENARIO_VARIABLEN;
    const info = V[z.szenVariable];
    const s = WS.daten.szenarien(z.ensemble, z.szenVariable, z.gewichte);

    // Für Wahrscheinlichkeiten brauchen wir alle vier Variablen
    const alle = {};
    for (const v of Object.keys(V)) alle[v] = v === z.szenVariable ? s : WS.daten.szenarien(z.ensemble, v, z.gewichte);

    const anteil = (tag, bed) => (tag && tag.werte.length ? S.anteil(tag.werte, tag.gw, bed) : null);
    const tage = alle.precipitation.tage.map((t, i) => ({
      tag: t.tag,
      regen: anteil(t, (x) => x >= 1),
      frost: anteil(alle.temperature_2m.tage[i], (x) => x <= 0), // Tagesmittel ≤ 0 °C
      sturm: anteil(alle.wind_gusts_10m.tage[i], (x) => x >= 60),
      sonne: anteil(alle.cloud_cover.tage[i], (x) => x <= 30),
      temp: alle.temperature_2m.tage[i].werte.length
        ? S.quantil(alle.temperature_2m.tage[i].werte, alle.temperature_2m.tage[i].gw, 0.5) : null,
      modelle: t.modelle.length,
    })).filter((t) => t.regen !== null);

    // Szenario-Karten für "morgen" (Index 1)
    const morgen = s.tage[1];
    const q = (p) => (morgen && morgen.werte.length ? S.quantil(morgen.werte, morgen.gw, p) : null);
    const tempArt = z.szenVariable === 'temperature_2m';
    const karten = [
      { klasse: 'guenstig', titel: tempArt ? 'Kühles Szenario (10 %)' : 'Günstiges Szenario (10 %)', wert: q(0.1) },
      { klasse: 'mitte', titel: 'Wahrscheinlichstes (Median)', wert: q(0.5) },
      { klasse: 'unguenstig', titel: tempArt ? 'Warmes Szenario (90 %)' : 'Ungünstiges Szenario (90 %)', wert: q(0.9) },
    ];

    const gewichteText = WS.daten.ENSEMBLE.map((m) => {
      const g = z.gewichte ? z.gewichte[m.id] : 1 / WS.daten.ENSEMBLE.length;
      return `<tr><td>${m.name}</td><td>${m.art}</td><td>${m.tage} Tage</td>
        <td><span class="balken" style="width:${Math.round(g * 200)}px"></span>${ui.prozent(g)}</td></tr>`;
    }).join('');

    box.innerHTML = `
      <div class="nur-profi">
        <div class="diagramm-box hoch"><canvas id="diagramm-szen"></canvas></div>
        <p class="hinweis-klein">Band hell: 80 % der Szenarien · Band dunkel: 50 % · Linie: Median.
          Je weiter in der Zukunft, desto weniger Modelle sind im Topf (ICON-D2 nur 2 Tage, ab Tag 16 nur noch GFS und GEM).</p>

        <h3>Szenarien für morgen: ${info.name}</h3>
        <div class="karten-reihe">${karten.map((k) => `
          <div class="szenario-karte ${k.klasse}"><h4>${k.titel}</h4>
            <div class="gross">${ui.r(k.wert)} ${info.einheit}</div></div>`).join('')}
        </div>

        <h3>Wahrscheinlichkeiten pro Tag</h3>
        <div class="tabelle-wrap"><table>
          <thead><tr><th>Tag</th><th>Temp. (Median)</th><th>Regen ≥ 1 mm</th><th>Frost (Tagesmittel ≤ 0 °C)</th><th>Böen ≥ 60 km/h</th><th>Sonnig (≤ 30 % Wolken)</th><th>Modelle</th></tr></thead>
          <tbody>${tage.map((t, i) => `<tr>
            <td>${i === 0 ? 'Heute' : ui.wochentag(t.tag) + ' ' + ui.tagMonat(t.tag)}</td>
            <td>${ui.r(t.temp)} °C</td><td>${ui.prozent(t.regen)}</td><td>${ui.prozent(t.frost)}</td>
            <td>${ui.prozent(t.sturm)}</td><td>${ui.prozent(t.sonne)}</td><td>${t.modelle}</td></tr>`).join('')}
          </tbody></table></div>

        <h3>Gewichte im Topf</h3>
        <p class="hinweis-klein">${z.gewichte
          ? `Nach Trefferquote (RMSE) im Zeitraum „${ui.esc(z.gewichteQuelle)}“. Google WeatherNext 2 hat keine Vergleichsdaten und bekommt das mittlere Gewicht.`
          : 'Noch alle gleich – die Trefferquote wird gerade berechnet …'}</p>
        <div class="tabelle-wrap"><table>
          <thead><tr><th>Modell</th><th>Art</th><th>Reichweite</th><th>Gewicht</th></tr></thead>
          <tbody>${gewichteText}</tbody></table></div>
      </div>

      <div class="nur-kind">
        ${tage.slice(1, 4).map((t) => `
          <p class="kind-hinweis">${t.regen >= 0.6 ? '☔' : t.regen >= 0.3 ? '🌦️' : '☀️'}
            <strong>${ui.wochentag(t.tag)}:</strong> Die Regen-Chance ist ${ui.prozent(t.regen)}.
            ${t.regen >= 0.6 ? 'Gummistiefel bereitstellen!' : t.regen < 0.2 ? 'Wahrscheinlich bleibt es trocken.' : 'Das wissen die Computer noch nicht so genau.'}</p>`).join('')}
      </div>`;

    szenarioDiagramm(s, info);
  }

  function szenarioDiagramm(s, info) {
    const canvas = $('#diagramm-szen');
    if (!canvas) return;
    const labels = s.zeit.map((t) => `${ui.wochentag(t.slice(0, 10))} ${ui.tagMonat(t)}`);
    const spaghetti = $('#szen-spaghetti').checked;
    const linie = (data, extra) => ({ type: 'line', data, pointRadius: 0, borderWidth: 0, ...extra });

    let datasets;
    if (spaghetti) {
      // Alle Läufe einzeln, eingefärbt nach Modell (jede 3. Stunde, damit es flüssig bleibt)
      const ids = WS.daten.ENSEMBLE.map((m) => m.id);
      datasets = s.laeufe.map((l) => linie(
        l.werte.map((v, i) => (i % 3 === 0 ? v : null)),
        { borderWidth: 1, borderColor: ui.FARBEN[ids.indexOf(l.modell)] + '40', spanGaps: true, label: l.modell }
      ));
      datasets.push(linie(s.quantile.p50, { borderWidth: 2.5, borderColor: '#000', label: 'Median' }));
    } else {
      datasets = [
        linie(s.quantile.p10, { label: '10 %', borderColor: 'transparent' }),
        linie(s.quantile.p90, { label: '10–90 %', fill: '-1', backgroundColor: 'rgba(31,78,121,.14)', borderColor: 'transparent' }),
        linie(s.quantile.p25, { label: '25 %', borderColor: 'transparent' }),
        linie(s.quantile.p75, { label: '25–75 %', fill: '-1', backgroundColor: 'rgba(31,78,121,.32)', borderColor: 'transparent' }),
        linie(s.quantile.p50, { label: 'Median', borderWidth: 2, borderColor: '#1f4e79' }),
      ];
    }

    ui.diagramm(canvas, {
      data: { labels, datasets },
      options: {
        animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: !spaghetti, labels: { filter: (l) => l.text.includes('–') || l.text === 'Median' } },
          tooltip: { enabled: !spaghetti },
        },
        scales: {
          x: { ticks: { maxTicksLimit: ui.achsenTicks(), maxRotation: 0 } },
          y: { title: { display: true, text: `${info.name} (${info.einheit})` }, min: info.skala[0], max: info.skala[1] },
        },
      },
    });
  }

  // ========================================================================
  // 3. PROGNOSE-GENAUIGKEIT
  // ========================================================================
  const ZR_SCHLUESSEL = 'ws-zeitraeume';
  const ZR_AKTIV = 'ws-zeitraum-aktiv';

  function zeitraeume() {
    try {
      const l = JSON.parse(localStorage.getItem(ZR_SCHLUESSEL));
      if (Array.isArray(l) && l.length) return l;
    } catch (e) { /* neu anlegen */ }
    return [{ id: 'z14', name: 'Letzte 14 Tage', relativ: 14, farbe: ui.FARBEN[0] }];
  }
  function zeitraeumeSpeichern(liste) {
    localStorage.setItem(ZR_SCHLUESSEL, JSON.stringify(liste));
  }
  function aktiverZeitraum() {
    const l = zeitraeume();
    return l.find((x) => x.id === localStorage.getItem(ZR_AKTIV)) || l[0];
  }
  /** "Letzte 14 Tage" wird jeden Tag neu berechnet, feste Zeiträume nicht */
  function datenVon(zr) {
    if (zr.relativ) return { start: WS.daten.vorTagen(zr.relativ), ende: WS.daten.vorTagen(1) };
    return { start: zr.start, ende: zr.ende };
  }

  function zeitraumHinzufuegen(zr) {
    const l = zeitraeume();
    zr.id = 'z' + Date.now();
    zr.farbe = ui.FARBEN[l.length % ui.FARBEN.length];
    l.push(zr);
    zeitraeumeSpeichern(l);
    zeitraumListeZeigen();
    if (z.genauigkeit.size || $('#gen-inhalt').dataset.geladen) ladeGenauigkeit();
  }

  function zeitraumBedienungBauen() {
    const vorlagen = [7, 30, 90];
    $('#zr-vorlagen').innerHTML = vorlagen
      .map((n) => `<button type="button" class="knopf leise" data-tage="${n}">+ Letzte ${n} Tage</button>`)
      .join('');
    $('#zr-vorlagen').addEventListener('click', (e) => {
      const k = e.target.closest('button');
      if (k) zeitraumHinzufuegen({ name: `Letzte ${k.dataset.tage} Tage`, relativ: Number(k.dataset.tage) });
    });

    $('#zr-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const start = f.get('start');
      const ende = f.get('ende');
      if (start > ende) return alert('Das Ende muss nach dem Start liegen.');
      zeitraumHinzufuegen({ name: f.get('name'), start, ende });
      e.target.reset();
    });

    $('#zr-liste').addEventListener('click', (e) => {
      const k = e.target.closest('[data-entfernen]');
      if (!k) return;
      const l = zeitraeume().filter((x) => x.id !== k.dataset.entfernen);
      zeitraeumeSpeichern(l);
      z.genauigkeit.delete(k.dataset.entfernen);
      zeitraumListeZeigen();
      genauigkeitZeigen();
    });
    $('#zr-liste').addEventListener('change', (e) => {
      if (e.target.name !== 'zr-aktiv') return;
      localStorage.setItem(ZR_AKTIV, e.target.value);
      genauigkeitZeigen();
      gewichteAktualisieren();
    });

    zeitstrahlVerbinden();
    zeitraumListeZeigen();
  }

  function zeitraumListeZeigen() {
    const aktiv = aktiverZeitraum();
    $('#zr-liste').innerHTML = zeitraeume().map((zr) => {
      const d = datenVon(zr);
      return `<li>
        <span class="punkt" style="background:${zr.farbe}"></span>
        <span class="zr-name">${ui.esc(zr.name)}</span>
        <span class="zr-daten">${ui.datum(d.start)} – ${ui.datum(d.ende)}</span>
        <label><input type="radio" name="zr-aktiv" value="${zr.id}" ${zr.id === aktiv.id ? 'checked' : ''}> für Gewichte</label>
        <button type="button" class="entfernen" data-entfernen="${zr.id}" aria-label="${ui.esc(zr.name)} entfernen">✕</button>
      </li>`;
    }).join('');
    zeitstrahlZeichnen();
  }

  // ---- Zeitstrahl: Zeiträume anzeigen und mit Maus/Finger aufziehen ----
  const STRAHL_START = new Date('2024-01-01T00:00');
  const strahlEnde = () => new Date(WS.daten.vorTagen(1) + 'T00:00');
  const anteilVon = (datum) => (new Date(datum + 'T00:00') - STRAHL_START) / (strahlEnde() - STRAHL_START);
  const datumBei = (anteil) => {
    const ms = STRAHL_START.getTime() + Math.min(1, Math.max(0, anteil)) * (strahlEnde() - STRAHL_START);
    return new Date(ms).toISOString().slice(0, 10);
  };

  function zeitstrahlZeichnen() {
    const strahl = $('#zr-strahl');
    const jahre = [];
    for (let j = 2024; j <= strahlEnde().getFullYear(); j++) {
      jahre.push(`<span class="zr-jahr" style="left:${anteilVon(j + '-01-01') * 100}%">${j}</span>`);
    }
    strahl.innerHTML = jahre.join('') + zeitraeume().map((zr, i) => {
      const d = datenVon(zr);
      const links = Math.max(0, anteilVon(d.start));
      const breite = Math.max(0.005, anteilVon(d.ende) - links);
      return `<span class="zr-balken" title="${ui.esc(zr.name)}" style="left:${links * 100}%;width:${breite * 100}%;top:${4 + (i % 3) * 13}px;background:${zr.farbe}"></span>`;
    }).join('');
  }

  function zeitstrahlVerbinden() {
    const strahl = $('#zr-strahl');
    let startX = null;
    let auswahl = null;
    const anteil = (e) => {
      const r = strahl.getBoundingClientRect();
      return (e.clientX - r.left) / r.width;
    };
    // Pointer-Events funktionieren mit Maus UND Finger
    strahl.addEventListener('pointerdown', (e) => {
      startX = anteil(e);
      strahl.setPointerCapture(e.pointerId);
      auswahl = document.createElement('span');
      auswahl.className = 'zr-auswahl';
      strahl.appendChild(auswahl);
    });
    strahl.addEventListener('pointermove', (e) => {
      if (startX === null) return;
      const a = anteil(e);
      auswahl.style.left = Math.min(a, startX) * 100 + '%';
      auswahl.style.width = Math.abs(a - startX) * 100 + '%';
    });
    strahl.addEventListener('pointerup', (e) => {
      if (startX === null) return;
      const a = anteil(e);
      const [von, bis] = [Math.min(a, startX), Math.max(a, startX)];
      startX = null;
      auswahl.remove();
      if (bis - von < 0.01) return; // nur geklickt, nicht gezogen
      const start = datumBei(von);
      const ende = datumBei(bis);
      const name = prompt(`Name für den Zeitraum ${ui.datum(start)} – ${ui.datum(ende)}:`, 'Eigener Zeitraum');
      if (name) zeitraumHinzufuegen({ name, start, ende });
    });
  }

  /** Berechnet (falls nötig) die Genauigkeit für einen Zeitraum */
  async function genauigkeitFuer(zr) {
    if (z.genauigkeit.has(zr.id)) return z.genauigkeit.get(zr.id);
    const ergebnis = await WS.daten.genauigkeit(ort, datenVon(zr));
    z.genauigkeit.set(zr.id, ergebnis);
    return ergebnis;
  }

  async function gewichteAktualisieren() {
    const o = ort;
    const zr = aktiverZeitraum();
    try {
      const erg = await genauigkeitFuer(zr);
      if (veraltet(o)) return;
      z.gewichte = WS.daten.gewichteAusGenauigkeit(erg);
      z.gewichteQuelle = zr.name;
      szenarienZeigen();
    } catch (e) {
      console.warn('Gewichte konnten nicht berechnet werden:', e);
    }
  }

  async function ladeGenauigkeit() {
    const o = ort;
    const box = $('#gen-inhalt');
    box.dataset.geladen = '1';
    ui.laden(box, 'Vergleiche alte Vorhersagen mit dem echten Wetter …');
    try {
      // nacheinander statt gleichzeitig – schont das Minuten-Limit
      for (const zr of zeitraeume()) await genauigkeitFuer(zr);
      if (veraltet(o)) return;
      genauigkeitZeigen();
    } catch (e) {
      ui.fehler(box, e, ladeGenauigkeit);
    }
  }

  function genauigkeitZeigen() {
    const box = $('#gen-inhalt');
    const liste = zeitraeume().filter((zr) => z.genauigkeit.has(zr.id));
    if (!liste.length) return;
    const aktiv = z.genauigkeit.get(aktiverZeitraum().id) || z.genauigkeit.get(liste[0].id);
    const modelle = WS.daten.PRUEF_MODELLE;

    // Rangliste: Zeilen = Modelle, Spalten = Zeiträume
    const kopf = liste.map((zr) => `<th><span class="punkt" style="display:inline-block;width:10px;height:10px;border-radius:50%;background:${zr.farbe}"></span> ${ui.esc(zr.name)}</th>`).join('');
    const besteJeSpalte = liste.map((zr) => Math.min(...z.genauigkeit.get(zr.id).modelle.map((m) => m.rmseMittel ?? Infinity)));
    const zeilen = modelle.map((m) => `<tr><td>${m.name} <small>(${m.art})</small></td>${liste.map((zr, i) => {
      const w = z.genauigkeit.get(zr.id).modelle.find((x) => x.id === m.id).rmseMittel;
      return `<td class="${w === besteJeSpalte[i] ? 'bester' : ''}">${ui.r(w, 2)} °C</td>`;
    }).join('')}</tr>`).join('');

    // Wetterfrosch-Wette (Kinder): Rangliste des aktiven Zeitraums
    const rang = [...aktiv.modelle].filter((m) => m.rmseMittel !== null).sort((a, b) => a.rmseMittel - b.rmseMittel);
    const medaillen = ['🥇', '🥈', '🥉', '🐸', '🐸'];

    box.innerHTML = `
      <div class="nur-profi">
        <h3>Modell-Rangliste (mittlerer RMSE über 1–7 Tage Vorlauf)</h3>
        <div class="tabelle-wrap"><table><thead><tr><th>Modell</th>${kopf}</tr></thead><tbody>${zeilen}</tbody></table></div>
        <p class="hinweis-klein">Grün = bestes Modell im Zeitraum. ${ui.prozent(aktiv.vorlaeufigAnteil)} der Referenzwerte im gewählten Zeitraum sind vorläufig (ERA5 noch nicht verfügbar → aktuellste Analyse).</p>

        <h3>Fehler nach Vorlauf – ${ui.esc(aktiverZeitraum().name)}</h3>
        <div class="diagramm-box"><canvas id="diagramm-vorlauf"></canvas></div>

        <h3>Vorhergesagt vs. eingetreten</h3>
        <label class="auswahl-zeile" style="grid-template-columns:auto 1fr;align-items:center">Modell:
          <select id="gen-modell">${modelle.map((m) => `<option value="${m.id}">${m.name}</option>`).join('')}</select></label>
        <div class="diagramm-box hoch"><canvas id="diagramm-vergleich"></canvas></div>
      </div>
      <div class="nur-kind">
        <p class="kind-satz">Jeder Wetter-Computer ist ein Wetterfrosch. Wer lag am wenigsten daneben?</p>
        <ul class="frosch-liste">${rang.map((m, i) => `
          <li><span class="medaille">${medaillen[i] || '🐸'}</span>
            <span><strong>${m.name}</strong>: im Schnitt nur ${ui.r(m.rmseMittel)} Grad daneben</span></li>`).join('')}
        </ul>
      </div>`;

    ui.diagramm($('#diagramm-vorlauf'), {
      type: 'line',
      data: {
        labels: [1, 2, 3, 4, 5, 6, 7].map((v) => `${v} Tag${v > 1 ? 'e' : ''} vorher`),
        datasets: aktiv.modelle.map((m, i) => ({
          label: m.name, data: m.rmse, borderColor: ui.FARBEN[i], backgroundColor: ui.FARBEN[i], tension: 0.2,
        })),
      },
      options: { scales: { y: { title: { display: true, text: 'RMSE (°C)' }, ...SKALA.rmse } } },
    });

    const vergleichZeichnen = () => {
      const m = aktiv.modelle.find((x) => x.id === $('#gen-modell').value);
      ui.diagramm($('#diagramm-vergleich'), {
        type: 'line',
        data: {
          labels: aktiv.zeit.map((t) => ui.tagMonat(t)),
          datasets: [
            { label: 'Eingetreten', data: aktiv.echt, borderColor: '#000', borderWidth: 2 },
            { label: '1 Tag vorher', data: m.reihen[1], borderColor: ui.FARBEN[2] },
            { label: '3 Tage vorher', data: m.reihen[3], borderColor: ui.FARBEN[3] },
            { label: '7 Tage vorher', data: m.reihen[7], borderColor: ui.FARBEN[1] },
          ].map((d) => ({ ...d, pointRadius: 0, borderWidth: d.borderWidth || 1.2 })),
        },
        options: {
          animation: false,
          interaction: { mode: 'index', intersect: false },
          scales: { x: { ticks: { maxTicksLimit: ui.achsenTicks(), maxRotation: 0 } }, y: { title: { display: true, text: '°C' }, ...SKALA.temperatur } },
        },
      });
    };
    $('#gen-modell').addEventListener('change', vergleichZeichnen);
    vergleichZeichnen();
  }

  // ========================================================================
  // 4. FRÜHER
  // ========================================================================
  // ---- Teure Bereiche: erst auf Knopfdruck -------------------------------
  // Open-Meteo erlaubt pro Gerät 10.000 Abrufpunkte am Tag. "Früher" und
  // "2050" sind die teuersten Bereiche. Darum laden sie nur automatisch, wenn
  // die Daten schon gespeichert sind (kostet nichts) – sonst erst nach Klick.
  const TAGESKONTINGENT = 10000;
  function anteil(punkte) {
    return Math.max(1, Math.round((punkte / TAGESKONTINGENT) * 100));
  }
  function knopfZeigen(box, { titel, kindTitel, text, punkte, extra = '', vorher = '', beiKlick }) {
    box.innerHTML = `
      ${vorher}
      <div class="lade-knopf-box">
        <button type="button" class="knopf lade-knopf">
          <span class="nur-profi">${titel}</span><span class="nur-kind">${kindTitel}</span>
        </button>
        <p class="hinweis-klein nur-profi">${text} Kostet etwa ${punkte.toLocaleString('de-DE')} Abrufpunkte
          (≈ ${anteil(punkte)} % des Tageskontingents bei Open-Meteo). Danach ist dieser Ort gespeichert und lädt sofort.</p>
        ${extra}
      </div>`;
    box.querySelector('.lade-knopf').addEventListener('click', beiKlick);
  }

  // ---- Grobe Aussage (vorberechnetes Raster) ------------------------------
  const MONATE_LANG = ['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'];
  const vz = (x) => (x === null || x === undefined || Number.isNaN(x) ? '–' : (x > 0 ? '+' : x < 0 ? '−' : '±') + ui.r(Math.abs(x)));

  function grobKopf(teil) {
    return `<p class="grob-label">≈ Grobe Aussage – sofort, ohne Abruf.
      <span class="nur-profi">Aus einem vorberechneten Raster über Deutschland (alle 0,5°), gemittelt aus den ${teil.punkte} nächsten Punkten
      (nächster ${teil.naechsterKm} km entfernt). Für genaue Werte an genau diesem Punkt unten laden.</span></p>`;
  }

  function grobFrueherHtml(g) {
    if (!g || !g.f) return '';
    const f = g.f;
    const [hv, hb] = g.info.heute;
    const m = new Date().getMonth();
    const monat = MONATE_LANG[m];
    const erw = f.th !== null && f.tf !== null ? f.th - f.tf : null;
    const heuteMittel = z.jetzt ? (z.jetzt.tage.temperature_2m_max[0] + z.jetzt.tage.temperature_2m_min[0]) / 2 : null;
    const abw = heuteMittel !== null && f.mt[m] !== null ? heuteMittel - f.mt[m] : null;
    return `<div class="grob-box">
      ${grobKopf(f)}
      <div class="kennzahlen nur-profi">
        <div class="kennzahl"><small>Erwärmung ${hv}–${hb} vs. 1951–1980</small><strong>${vz(erw)} °C</strong></div>
        <div class="kennzahl"><small>Trend</small><strong>${vz(f.tr)} °C pro Jahrzehnt</strong></div>
        <div class="kennzahl"><small>Tage mit ≥ 1 cm Neuschnee pro Jahr</small><strong>${ui.r(f.sf)} → ${ui.r(f.sh)}</strong></div>
        <div class="kennzahl"><small>Normaler ${monat} (1991–2020)</small><strong>${ui.r(f.mt[m])} °C · ${Math.round(f.mr[m])} mm</strong></div>
        ${abw !== null ? `<div class="kennzahl"><small>Heute vs. normaler ${monat}tag</small><strong>${vz(abw)} °C</strong></div>` : ''}
      </div>
      <details class="erklaerung nur-profi">
        <summary>Typisches Wetter je Monat (1991–2020)</summary>
        <div class="tabelle-scroll"><table class="monats-tabelle">
          <thead><tr><th>Monat</th>${MONATE_LANG.map((x, i) => `<th${i === m ? ' class="jetzt"' : ''}>${x.slice(0, 3)}</th>`).join('')}</tr></thead>
          <tbody>
            <tr><td>Temperatur °C</td>${f.mt.map((x, i) => `<td${i === m ? ' class="jetzt"' : ''}>${ui.r(x)}</td>`).join('')}</tr>
            <tr><td>Niederschlag mm</td>${f.mr.map((x, i) => `<td${i === m ? ' class="jetzt"' : ''}>${Math.round(x)}</td>`).join('')}</tr>
            <tr><td>Schneetage (≥ 1 cm)</td>${f.ms.map((x, i) => `<td${i === m ? ' class="jetzt"' : ''}>${ui.r(x)}</td>`).join('')}</tr>
          </tbody>
        </table></div>
      </details>
      <div class="nur-kind">
        ${erw !== null ? `<p class="kind-satz">🕰️ Als deine Großeltern Kinder waren, war es hier im Jahr durchschnittlich etwa <strong>${ui.r(Math.abs(erw))} Grad ${erw >= 0 ? 'kälter' : 'wärmer'}</strong> als heute.</p>` : ''}
        <p class="kind-satz">❄️ Damals gab es etwa ${Math.round(f.sf)} richtige Schneetage im Jahr – heute sind es ungefähr ${Math.round(f.sh)}.</p>
        ${abw !== null ? `<p class="kind-satz">🌡️ Heute ist es ${Math.abs(abw) < 1 ? `ungefähr so warm wie an einem normalen ${monat}tag` : `<strong>${ui.r(Math.abs(abw))} Grad ${abw > 0 ? 'wärmer' : 'kälter'}</strong> als an einem normalen ${monat}tag`}.</p>` : ''}
      </div>
    </div>`;
  }

  function grobZukunftHtml(g) {
    if (!g || !g.k || g.k.mittel === null) return '';
    const k = g.k;
    return `<div class="grob-box">
      ${grobKopf(k)}
      <div class="kennzahlen nur-profi">
        <div class="kennzahl"><small>Erwärmung 2041–2050 vs. 1991–2020</small><strong>${vz(k.mittel)} °C</strong></div>
        <div class="kennzahl"><small>Spannweite der ${k.modelle} Modelle</small><strong>${vz(k.min)} bis ${vz(k.max)} °C</strong></div>
        <div class="kennzahl"><small>Heiße Tage (≥ 30 °C) pro Jahr</small><strong>${ui.r(k.hh)} → ${ui.r(k.hz)}</strong></div>
      </div>
      <div class="nur-kind">
        <p class="kind-satz">🔮 Wenn du groß bist (um 2050), ist es hier wahrscheinlich etwa <strong>${ui.r(k.mittel)} Grad wärmer</strong> als zu der Zeit, als deine Eltern Kinder waren.</p>
        <p class="kind-satz">☀️ Richtig heiße Tage gibt es hier heute etwa ${Math.round(k.hh)} im Jahr – 2050 vielleicht ${Math.round(k.hz)}.</p>
      </div>
      <p class="hinweis-klein nur-profi">Szenario mit hohen Emissionen (nahe RCP8.5), ${k.modelle} Klimamodelle.</p>
    </div>`;
  }

  async function ladeFrueher(sofort = false) {
    const o = ort;
    const box = $('#frueher-inhalt');
    if (!sofort) {
      // schon gespeichert? Dann ohne Kosten sofort anzeigen.
      const f = await WS.daten.frueher(o, () => {}, { nurSpeicher: true }).catch(() => null);
      if (veraltet(o)) return;
      if (f) {
        z.frueher = f;
        frueherZeigen();
        ladeSchnee();
        return;
      }
      await grobVersprechen;
      if (veraltet(o)) return;
      knopfZeigen(box, {
        titel: 'Genaue Daten seit 1940 laden',
        kindTitel: '🕰️ Zeitreise in die Vergangenheit starten',
        vorher: grobFrueherHtml(await grobVersprechen),
        text: 'Tageswerte seit 1940 (ERA5) für diesen Ort.',
        punkte: WS.daten.kostenSchaetzung('frueher', 1),
        beiKlick: () => ladeFrueher(true),
      });
      schneeKnopfZeigen(await grobVersprechen);
      return;
    }
    ui.laden(box, 'Lade Wetterdaten seit 1940 …');
    try {
      const f = await WS.daten.frueher(o, (fertig, gesamt) => {
        if (!veraltet(o) && fertig < gesamt) {
          ui.laden(box, `Lade Wetterdaten seit 1940 … (Teil ${fertig + 1} von ${gesamt}). Beim ersten Besuch eines Ortes kann das 1–2 Minuten dauern, danach ist es gespeichert.`);
        }
      });
      if (veraltet(o)) return;
      z.frueher = f;
      frueherZeigen();
      ladeSchnee();
    } catch (e) {
      ui.fehler(box, e, () => ladeFrueher(true));
    }
  }

  function schneeKnopfZeigen(g) {
    const box = $('#kind-schnee');
    if (z.schnee) return; // genaue Daten sind schon da
    const f = g && g.f;
    const grobTeil = f ? `
      <p class="kind-satz">Hier gibt es im Durchschnitt an etwa <strong>${Math.round(f.sh)} Tagen im Jahr</strong> richtig Schnee (mindestens 1 cm).
        Früher, als deine Großeltern Kinder waren, waren es etwa ${Math.round(f.sf)} Tage.</p>
      <p class="kind-satz"><strong>Der Schnee-Kalender</strong> – so oft schneit es hier normalerweise:</p>
      ${schneeKalenderHtml(f.mf.map((x, i) => ({ flocken: x || 0, neuschnee: f.ms[i] || 0 })))}
      <p class="hinweis-klein">≈ Grobe Werte aus einem vorberechneten Raster · Hell: Tage mit Flocken · Dunkel: Tage mit mindestens 1 cm</p>` : '';
    box.innerHTML = `
      <h3 class="spiel-titel">❄️ Der Schneedetektiv</h3>
      ${grobTeil}
      <p>${f ? 'Willst du wissen, wann es <strong>zuletzt</strong> geschneit hat und wann es <strong>wieder</strong> schneit?' : 'Wann hat es hier zuletzt geschneit – und wann schneit es wieder? Dafür schauen wir in die Wetter-Geschichte.'}</p>
      <button type="button" class="knopf lade-knopf">❄️ Schneedetektiv starten</button>`;
    box.querySelector('button').addEventListener('click', () => {
      box.innerHTML = '<p>❄️ Der Schneedetektiv sucht … das dauert beim ersten Mal ein bisschen.</p>';
      ladeFrueher(true);
    });
  }

  // ---- Schnee (Kinder): braucht die Daten seit 1940, Szenarien optional ----
  async function ladeSchnee() {
    const o = ort;
    if (!z.frueher) return;
    try {
      const s = await WS.daten.schnee(o, z.frueher, z.ensemble, z.gewichte);
      if (veraltet(o)) return;
      z.schnee = s;
      schneeZeigen();
    } catch (e) {
      console.warn('Schnee-Infos nicht verfügbar:', e);
    }
  }

  /** Schnee-Kalender: 12 Säulen (hell = Flocken, dunkel = mindestens 1 cm) */
  function schneeKalenderHtml(kalender) {
    const monate = ['Jan', 'Feb', 'Mär', 'Apr', 'Mai', 'Jun', 'Jul', 'Aug', 'Sep', 'Okt', 'Nov', 'Dez'];
    const maxTage = Math.max(1, ...kalender.map((k) => k.flocken));
    const jetzt = new Date().getMonth();
    return `<div class="schnee-kalender" role="img" aria-label="Schneetage pro Monat">
      ${kalender.map((k, i) => `
        <div class="schnee-monat${i === jetzt ? ' jetzt' : ''}" title="${monate[i]}: ${ui.r(k.flocken)} Tage mit Flocken, ${ui.r(k.neuschnee)} Tage mit ≥ 1 cm">
          <span class="saeule" style="height:${Math.round((k.flocken / maxTage) * 100)}%"><span class="kern" style="height:${k.flocken ? Math.round((k.neuschnee / k.flocken) * 100) : 0}%"></span></span>
          <small>${monate[i]}</small>
        </div>`).join('')}
    </div>`;
  }

  function schneeZeigen() {
    const s = z.schnee;
    const box = $('#kind-schnee');
    if (!s || !box) return;
    const heute = new Date(new Date().toDateString());
    const vorTagen = (d) => Math.round((heute - new Date(d + 'T00:00')) / 864e5);
    const wann = (d) => {
      if (!d) return 'seit über einem Jahr nicht';
      const n = vorTagen(d);
      return n === 0 ? 'heute' : n === 1 ? 'gestern' : `am ${ui.datum(d)} (vor ${n} Tagen)`;
    };
    const wannSeit1940 = (d) => (d ? wann(d) : 'seit 1940 noch nie');
    const besterMonat = s.kalender.reduce((b, k, i) => (k.neuschnee > s.kalender[b].neuschnee ? i : b), 0);

    // Nächster Schnee: erst Vorhersage (16 Tage), dann Szenarien (35 Tage), sonst Kalender
    let naechster;
    if (s.naechster.neuschnee) {
      naechster = `Die Wetter-Vorhersage sagt: <strong>${ui.wochentag(s.naechster.neuschnee.datum)}, ${ui.datum(s.naechster.neuschnee.datum)}</strong> könnte es richtig schneien (etwa ${ui.r(s.naechster.neuschnee.cm)} cm).`;
    } else if (s.szenario && s.szenario.erster) {
      const zehn = Math.round(s.szenario.erster.wkt * 10);
      naechster = `Am <strong>${ui.datum(s.szenario.erster.datum)}</strong> rechnen ${zehn} von 10 Wetter-Computern mit mindestens 1 cm Schnee.`;
    } else if (s.naechster.flocken) {
      naechster = `Ein paar Flocken könnte es am <strong>${ui.datum(s.naechster.flocken.datum)}</strong> geben – richtig viel Schnee ist aber nicht in Sicht.`;
    } else {
      naechster = `In den nächsten ${s.szenario && s.szenario.bis ? '5 Wochen' : '2 Wochen'} sieht es nicht nach Schnee aus.`;
    }

    box.innerHTML = `
      <h3>❄️ Der Schneedetektiv</h3>
      <p class="kind-satz"><strong>Wann hat es zuletzt geschneit?</strong></p>
      <ul class="schnee-liste">
        <li>Ein paar Flocken: ${wannSeit1940(s.zuletzt.flocken)}</li>
        <li>Richtig Schnee (mindestens 1 cm neu): ${wannSeit1940(s.zuletzt.neuschnee)}</li>
        <li>Schnee lag auf dem Boden: ${wann(s.zuletzt.decke)}</li>
      </ul>
      <p class="kind-satz"><strong>Wann schneit es wieder?</strong></p>
      <p class="kind-hinweis">${naechster}</p>
      <p class="kind-satz"><strong>Der Schnee-Kalender</strong> – so oft schneit es hier normalerweise
        (Durchschnitt 1991–2020, <em>keine</em> Vorhersage, denn so weit kann niemand das Wetter vorhersagen):</p>
      ${schneeKalenderHtml(s.kalender)}
      <p class="hinweis-klein">Hell: Tage mit Flocken · Dunkel: Tage mit mindestens 1 cm Neuschnee</p>
      ${s.kalender[besterMonat].neuschnee >= 0.5
        ? `<p class="kind-satz">Die besten Chancen auf richtigen Schnee gibt es hier im <strong>${['Januar', 'Februar', 'März', 'April', 'Mai', 'Juni', 'Juli', 'August', 'September', 'Oktober', 'November', 'Dezember'][besterMonat]}</strong> – an etwa ${Math.round(s.kalender[besterMonat].neuschnee)} Tagen.</p>`
        : '<p class="kind-satz">Hier schneit es nur ganz selten richtig.</p>'}`;
  }

  function frueherZeigen() {
    const f = z.frueher;
    const box = $('#frueher-inhalt');
    const heuteMittel = z.jetzt ? (z.jetzt.tage.temperature_2m_max[0] + z.jetzt.tage.temperature_2m_min[0]) / 2 : null;
    const abw = (n) => (heuteMittel !== null && n !== null ? heuteMittel - n : null);
    const vorzeichen = (x) => (x === null ? '–' : (x > 0 ? '+' : '') + ui.r(x));

    // Farben für Warming Stripes: Abweichung vom Mittel 1961–1990
    const basis = S.mittel(f.jahresmittel.filter((j) => j.jahr >= 1961 && j.jahr <= 1990).map((j) => j.wert));
    const farbe = (x) => {
      const a = Math.max(-1, Math.min(1, (x - basis) / 1.5));
      return a >= 0
        ? `rgb(${255}, ${Math.round(255 - a * 200)}, ${Math.round(255 - a * 220)})`
        : `rgb(${Math.round(255 + a * 220)}, ${Math.round(255 + a * 150)}, 255)`;
    };

    box.innerHTML = `
      <div class="kennzahlen nur-profi">
        <div class="kennzahl"><small>Heute (erwartetes Tagesmittel) vs. Normal 1961–1990</small><strong>${vorzeichen(abw(f.normal6190))} °C</strong></div>
        <div class="kennzahl"><small>Heute vs. Normal 1991–2020</small><strong>${vorzeichen(abw(f.normal9120))} °C</strong></div>
        <div class="kennzahl"><small>Trend seit 1940</small><strong>${vorzeichen(f.trendProJahrzehnt)} °C</strong> pro Jahrzehnt</div>
        <div class="kennzahl"><small>Normalwert heute (1991–2020)</small><strong>${ui.r(f.normal9120)} °C</strong></div>
      </div>

      <h3 class="nur-profi">Gleicher Tag in einem anderen Jahr</h3>
      <h3 class="nur-kind">Zeitreise: Wie war es an diesem Tag früher?</h3>
      <div class="zahl-eingabe">
        <label for="frueher-jahr">Jahr:</label>
        <input id="frueher-jahr" type="number" min="1940" max="${new Date().getFullYear() - 1}" value="1980">
      </div>
      <div id="frueher-tag" class="karte-box"></div>

      <h3>Jahresmitteltemperatur seit 1940</h3>
      <div class="streifen" role="img" aria-label="Warming Stripes: jedes Jahr ein Farbstreifen, blau = kühler, rot = wärmer">
        ${f.jahresmittel.map((j) => `<span title="${j.jahr}: ${ui.r(j.wert)} °C" style="background:${farbe(j.wert)}"></span>`).join('')}
      </div>
      <p class="hinweis-klein">Jeder Streifen ist ein Jahr (${f.jahresmittel[0]?.jahr}–${f.jahresmittel.at(-1)?.jahr}). Blau = kühler, Rot = wärmer als 1961–1990.</p>
      <div class="diagramm-box nur-profi"><canvas id="diagramm-jahre"></canvas></div>

      <h3>Rekorde seit 1940</h3>
      <div class="kennzahlen">
        <div class="kennzahl"><small>🔥 Heißester Tag</small><strong>${ui.r(f.heissester?.wert)} °C</strong><br>${f.heissester ? ui.datum(f.heissester.datum) : ''}</div>
        <div class="kennzahl"><small>❄️ Kältester Tag</small><strong>${ui.r(f.kaeltester?.wert)} °C</strong><br>${f.kaeltester ? ui.datum(f.kaeltester.datum) : ''}</div>
        <div class="kennzahl"><small>🌧️ Nassester Tag</small><strong>${ui.r(f.nassester?.wert)} mm</strong><br>${f.nassester ? ui.datum(f.nassester.datum) : ''}</div>
      </div>
      <div id="frueher-quiz" class="karte-box quiz nur-kind"></div>`;

    const jahrZeigen = () => {
      const jahr = Number($('#frueher-jahr').value);
      const t = f.gleicherTag(jahr);
      const ziel = $('#frueher-tag');
      if (!t) return (ziel.textContent = 'Für dieses Jahr gibt es keine Daten.');
      const diff = heuteMittel !== null ? heuteMittel - t.mittel : null;
      ziel.innerHTML = `
        <p class="nur-profi">${ui.datum(t.datum)}: Mittel <strong>${ui.r(t.mittel)} °C</strong>
          (${ui.r(t.min)} bis ${ui.r(t.max)} °C), Niederschlag ${ui.r(t.regen)} mm.
          ${diff !== null ? `Heute ist es voraussichtlich <strong>${vorzeichen(diff)} °C</strong> ${diff >= 0 ? 'wärmer' : 'kälter'}.` : ''}</p>
        <p class="nur-kind kind-satz">Am ${ui.datum(t.datum)} war es ${H(t.mittel)}.
          ${diff !== null ? (Math.abs(diff) < 1 ? 'Fast genauso wie heute!' : diff > 0 ? 'Heute ist es wärmer.' : 'Heute ist es kälter.') : ''}</p>`;
    };
    const H = (x) => WS.hinweise.vergleich(WS.hinweise.temperaturVergleiche, x);
    $('#frueher-jahr').addEventListener('input', jahrZeigen);
    jahrZeigen();

    ui.diagramm($('#diagramm-jahre'), {
      type: 'bar',
      data: {
        labels: f.jahresmittel.map((j) => j.jahr),
        datasets: [{ label: 'Jahresmittel (°C)', data: f.jahresmittel.map((j) => j.wert), backgroundColor: f.jahresmittel.map((j) => farbe(j.wert)) }],
      },
      options: { plugins: { legend: { display: false } }, scales: { y: { title: { display: true, text: '°C' }, ...SKALA.jahresmittel } } },
    });

    // Quiz: War es früher wärmer oder kälter?
    const quizJahr = 1950 + Math.floor(Math.random() * 40);
    const qt = f.gleicherTag(quizJahr);
    if (qt && heuteMittel !== null) {
      const waermer = qt.mittel > heuteMittel;
      WS.kinder.quizAnzeigen(
        $('#frueher-quiz'),
        `❓ Schätz mal: War es an diesem Tag im Jahr ${quizJahr} wärmer oder kälter als heute?`,
        [{ label: '🔥 Wärmer', richtig: waermer }, { label: '❄️ Kälter', richtig: !waermer }],
        `${quizJahr} waren es im Schnitt ${ui.r(qt.mittel)} Grad, heute sind es etwa ${ui.r(heuteMittel)} Grad.`
      );
    }
  }

  // ========================================================================
  // 5. ZUKUNFT 2050
  // ========================================================================
  const alleKlimamodelle = () => localStorage.getItem('ws-klima-alle') === '1';

  async function ladeZukunft(sofort = false) {
    const o = ort;
    const box = $('#zukunft-inhalt');
    const alle = alleKlimamodelle();
    if (!sofort) {
      const zk = await WS.daten.zukunft(o, { nurSpeicher: true, alleModelle: alle }).catch(() => null);
      if (veraltet(o)) return;
      if (zk) {
        z.zukunft = zk;
        zukunftZeigen();
        if (z.jetzt) kinderJetztZeigen();
        return;
      }
      await grobVersprechen;
      if (veraltet(o)) return;
      knopfZeigen(box, {
        titel: 'Genaue Klimaprojektion bis 2050 laden',
        kindTitel: '🔮 Zeitreise in die Zukunft starten',
        vorher: grobZukunftHtml(await grobVersprechen),
        text: `${alle ? 'Alle 7' : '3'} Klimamodelle, 1991–2050.`,
        punkte: WS.daten.kostenSchaetzung(alle ? 'zukunftAlle' : 'zukunft', 1),
        extra: `<label class="schalter-zeile nur-profi"><input type="checkbox" id="klima-alle" ${alle ? 'checked' : ''}>
          Alle 7 Klimamodelle verwenden (breitere Spannweite, etwa doppelt so teuer)</label>`,
        beiKlick: () => ladeZukunft(true),
      });
      $('#klima-alle').addEventListener('change', (e) => {
        localStorage.setItem('ws-klima-alle', e.target.checked ? '1' : '0');
        ladeZukunft(); // Text und Kosten aktualisieren (oder Gespeichertes zeigen)
      });
      return;
    }
    ui.laden(box, `Lade ${alle ? '7' : '3'} Klimamodelle bis 2050 …`);
    try {
      const zk = await WS.daten.zukunft(o, { alleModelle: alle });
      if (veraltet(o)) return;
      z.zukunft = zk;
      zukunftZeigen();
      if (z.jetzt) kinderJetztZeigen(); // Freibad-Hinweis kennt jetzt die heißen Tage
    } catch (e) {
      ui.fehler(box, e, () => ladeZukunft(true));
    }
  }

  function zukunftZeigen() {
    const zk = z.zukunft;
    const box = $('#zukunft-inhalt');
    const e = zk.erwaermung;
    const h = zk.heisseTage;

    box.innerHTML = `
      <div class="kennzahlen nur-profi">
        <div class="kennzahl"><small>Erwärmung 2041–2050 vs. 1991–2020 (Mittel der Modelle)</small><strong>+${ui.r(e.mittel)} °C</strong></div>
        <div class="kennzahl"><small>Spannweite der ${zk.modelle.length} Modelle</small><strong>+${ui.r(e.min)} bis +${ui.r(e.max)} °C</strong></div>
        <div class="kennzahl"><small>Heiße Tage (≥ 30 °C) pro Jahr, 1991–2020</small><strong>${ui.r(h.heute)}</strong></div>
        <div class="kennzahl"><small>Heiße Tage pro Jahr, 2041–2050</small><strong>${ui.r(h.zukunft)}</strong></div>
      </div>
      <div class="diagramm-box hoch nur-profi"><canvas id="diagramm-klima"></canvas></div>

      <div class="nur-kind">
        <p class="kind-satz">🔮 Wenn du groß bist (um 2050), ist es hier im Durchschnitt etwa <strong>${ui.r(e.mittel)} Grad wärmer</strong> als zu der Zeit, als deine Eltern Kinder waren.</p>
        <p class="kind-satz">☀️ Heute gibt es hier etwa ${Math.round(h.heute)} richtig heiße Tage im Jahr – 2050 vielleicht ${Math.round(h.zukunft)}.</p>
        ${h.zukunft >= 10 ? `<p class="kind-hinweis">Wenn es so heiß wird, muss das Freibad vielleicht dichtmachen, weil es viel zu voll wird! 🏊</p>` : ''}
      </div>

      <details class="erklaerung">
        <summary><span class="nur-profi">Wovon hängt die Zukunft ab?</span><span class="nur-kind">Warum weiß das keiner ganz genau?</span></summary>
        <div class="nur-profi">
          <p><strong>1. Emissionen:</strong> Wie viel CO₂ die Menschheit noch ausstößt, ist der wichtigste Faktor.
            Diese Daten zeigen <strong>nur ein Szenario mit hohen Emissionen</strong> (nahe RCP8.5).
            Mit weniger Emissionen fiele die Erwärmung geringer aus – das kann die API aber nicht berechnen.</p>
          <p><strong>2. Modellunterschiede:</strong> Jedes Klimamodell bildet Wolken, Ozeane und Böden etwas anders ab.
            Die Spannweite der ${zk.modelle.length} Linien zeigt diese Unsicherheit.
            ${zk.modelle.length < 7 ? 'Standardmäßig werden 3 der 7 verfügbaren Modelle geladen, um das Abrufkontingent zu schonen.' : ''}</p>
          <p><strong>3. Natürliche Schwankungen:</strong> Auch ohne Klimawandel gibt es warme und kalte Jahre.
            Darum sind die Linien zackig – sie sagen <em>Trends</em> voraus, nicht das Wetter an einem bestimmten Tag.</p>
          <p><strong>Warum nicht bis 2100?</strong> Die Klima-API von Open-Meteo reicht nur bis 2050.
            Projektionen bis 2100 gibt es z. B. beim Copernicus-Klimadienst der EU, der aber eine Registrierung erfordert.</p>
        </div>
        <div class="nur-kind">
          <p>Das hängt vor allem davon ab, wie viele Abgase wir Menschen in die Luft pusten – zum Beispiel aus Autos, Fabriken und Heizungen.
            Je weniger, desto weniger warm wird es. Darum ist Energiesparen so wichtig! 🌍</p>
        </div>
      </details>`;

    // Diagramm: jede Modelllinie dünn, dazu das Mittel aller Modelle
    const jahre = zk.modelle[0].reihe.map((r) => r.jahr);
    const mittel = jahre.map((j) => S.mittel(zk.modelle.map((m) => (m.reihe.find((r) => r.jahr === j) || {}).mittel)));
    ui.diagramm($('#diagramm-klima'), {
      type: 'line',
      data: {
        labels: jahre,
        datasets: [
          ...zk.modelle.map((m, i) => ({
            label: m.id, data: m.reihe.map((r) => r.mittel), borderColor: ui.FARBEN[i] + '80', borderWidth: 1, pointRadius: 0,
          })),
          { label: 'Mittel aller Modelle', data: mittel, borderColor: '#000', borderWidth: 2.5, pointRadius: 0 },
        ],
      },
      options: {
        animation: false,
        interaction: { mode: 'index', intersect: false },
        scales: { x: { ticks: { maxTicksLimit: 11 } }, y: { title: { display: true, text: 'Jahresmittel (°C)' }, ...SKALA.jahresmittel } },
      },
    });
  }

  start();
})();
