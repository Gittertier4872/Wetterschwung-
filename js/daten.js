/* ==========================================================================
   daten.js – Datenschicht: holt Daten über WS.api und bereitet sie auf.
   Hier wird nichts angezeigt, nur gerechnet. So können index.html und
   vergleich.html dieselben Funktionen nutzen.
   ========================================================================== */

window.WS = window.WS || {};

WS.daten = (() => {
  const S = WS.statistik;

  // ---- Hilfsfunktionen für Datumswerte ------------------------------------
  function isoDatum(d) {
    return d.toISOString().slice(0, 10);
  }
  function vorTagen(n) {
    const d = new Date();
    d.setDate(d.getDate() - n);
    return isoDatum(d);
  }

  // ========================================================================
  // 1. JETZT, STÜNDLICH, 7 TAGE  (Forecast-API)
  // ========================================================================
  async function jetzt(ort) {
    const d = await WS.api.holen('forecast', {
      latitude: ort.lat,
      longitude: ort.lon,
      timezone: 'auto',
      forecast_days: 7,
      current: [
        'temperature_2m', 'apparent_temperature', 'weather_code', 'is_day',
        'wind_speed_10m', 'wind_gusts_10m', 'wind_direction_10m',
        'relative_humidity_2m', 'precipitation', 'cloud_cover',
      ],
      hourly: [
        'temperature_2m', 'apparent_temperature', 'precipitation_probability', 'precipitation',
        'weather_code', 'uv_index', 'is_day', 'wind_speed_10m', 'wind_gusts_10m',
        'wind_direction_10m', 'relative_humidity_2m', 'cloud_cover',
      ],
      daily: [
        'weather_code', 'temperature_2m_max', 'temperature_2m_min',
        'precipitation_probability_max', 'precipitation_sum', 'wind_gusts_10m_max',
        'sunrise', 'sunset', 'uv_index_max',
      ],
    });

    // die nächsten 24 Stunden ab der aktuellen Stunde heraussuchen
    const start = Math.max(0, d.hourly.time.findIndex((t) => t >= d.current.time.slice(0, 13)));
    const naechste = (feld) => d.hourly[feld].slice(start, start + 24);

    return {
      aktuell: d.current,
      einheiten: d.current_units,
      stunden: {
        zeit: naechste('time'),
        temperatur: naechste('temperature_2m'),
        regenWkt: naechste('precipitation_probability'),
        regen: naechste('precipitation'),
        code: naechste('weather_code'),
        uv: naechste('uv_index'),
      },
      // alle Stunden ab jetzt bis Ende Tag 7 – für den Zeitschieber (Profi)
      alle: Object.fromEntries(Object.entries(d.hourly).map(([k, v]) => [k, v.slice(start)])),
      tage: d.daily,
    };
  }

  /** Die letzten 7 Tage Stunde für Stunde (nur auf Knopfdruck, kostet ≈ 1 Abruf) */
  async function vergangenheit(ort, bis) {
    const d = await WS.api.holen('forecast', {
      latitude: ort.lat,
      longitude: ort.lon,
      timezone: 'auto',
      past_days: 7,
      forecast_days: 1,
      hourly: [
        'temperature_2m', 'apparent_temperature', 'precipitation_probability', 'precipitation',
        'weather_code', 'uv_index', 'is_day', 'wind_speed_10m', 'wind_gusts_10m',
        'wind_direction_10m', 'relative_humidity_2m', 'cloud_cover',
      ],
    });
    // nur die Stunden VOR der ersten Stunde, die wir schon haben
    const ende = d.hourly.time.findIndex((t) => t >= bis);
    const n = ende < 0 ? d.hourly.time.length : ende;
    return Object.fromEntries(Object.entries(d.hourly).map(([k, v]) => [k, v.slice(0, n)]));
  }

  // ========================================================================
  // 1b. WETTERKARTE  (Raster rund um den Ort, drei Größen)
  // ========================================================================
  // Querformat (etwa 4 : 3) wie der Bildschirm. km = Breite von West nach Ost.
  // Abstand in Grad: in Mitteleuropa ist 1° Länge ≈ 0,66 × 1° Breite.
  const KARTEN_GROESSEN = {
    klein: { nx: 13, ny: 10, lat: 0.15, lon: 0.24, km: 200 },
    mittel: { nx: 15, ny: 11, lat: 0.165, lon: 0.26, km: 250 },
    gross: { nx: 17, ny: 13, lat: 0.2, lon: 0.31, km: 350 },
  };

  async function raster(ort, groesse = 'klein') {
    const g = KARTEN_GROESSEN[groesse] || KARTEN_GROESSEN.klein;
    const punkte = []; // Reihenfolge: Zeile für Zeile von Süd nach Nord, je West → Ost
    for (let i = 0; i < g.ny; i++) {
      for (let j = 0; j < g.nx; j++) {
        punkte.push({
          lat: +(ort.lat + (i - (g.ny - 1) / 2) * g.lat).toFixed(3),
          lon: +(ort.lon + (j - (g.nx - 1) / 2) * g.lon).toFixed(3),
        });
      }
    }
    // 7 Tage zurück + 7 Tage voraus = 14 Tage → kostet trotzdem nur 1 Abruf je Punkt
    const antwort = await WS.api.holen('forecast', {
      latitude: punkte.map((p) => p.lat),
      longitude: punkte.map((p) => p.lon),
      timezone: 'auto',
      past_days: 7,
      forecast_days: 7,
      hourly: ['temperature_2m', 'precipitation', 'wind_speed_10m', 'wind_direction_10m'],
    });
    const liste = Array.isArray(antwort) ? antwort : [antwort];
    return {
      nx: g.nx,
      ny: g.ny,
      groesse,
      km: g.km,
      schritt: { lat: g.lat, lon: g.lon },
      zeit: liste[0].hourly.time,
      punkte: punkte.map((p, k) => ({ ...p, h: liste[k].hourly })),
    };
  }

  // ========================================================================
  // 2. SZENARIEN  (Ensemble-API, mehrere Modelle in einem Topf)
  // ========================================================================

  // Ensemble-Modelle. "suffix" = so heißt das Modell in der API-Antwort.
  // "pruef" = deterministisches Geschwister-Modell, dessen Trefferquote wir
  // in der Previous-Runs-API messen können (für die Gewichtung).
  const ENSEMBLE = [
    { id: 'icon_d2_eps', suffix: 'icon_d2_eps', name: 'ICON-D2 (DWD)', art: 'Physik', tage: 2, pruef: 'icon_seamless' },
    { id: 'icon_eu_eps', suffix: 'icon_eu_eps', name: 'ICON-EU (DWD)', art: 'Physik', tage: 5, pruef: 'icon_seamless' },
    { id: 'ecmwf_ifs025', suffix: 'ecmwf_ifs025_ensemble', name: 'ECMWF IFS', art: 'Physik', tage: 15, pruef: 'ecmwf_ifs025' },
    { id: 'ecmwf_aifs025', suffix: 'ecmwf_aifs025_ensemble', name: 'ECMWF AIFS', art: 'KI', tage: 15, pruef: 'ecmwf_aifs025_single' },
    { id: 'google_weathernext2_ensemble', suffix: 'google_weathernext2_ensemble', name: 'Google WeatherNext 2', art: 'KI', tage: 15, pruef: null },
    { id: 'gfs05', suffix: 'ncep_gefs05', name: 'GFS (USA)', art: 'Physik', tage: 35, pruef: 'gfs_seamless' },
    { id: 'gem_global', suffix: 'gem_global_ensemble', name: 'GEM (Kanada)', art: 'Physik', tage: 35, pruef: 'gem_seamless' },
  ];

  const SZENARIO_VARIABLEN = {
    // skala: feste Achse im Diagramm (gleich für alle Orte und Zeiten, damit man vergleichen kann)
    temperature_2m: { name: 'Temperatur', einheit: '°C', tagesWert: 'mittel', skala: [-20, 40] },
    precipitation: { name: 'Niederschlag', einheit: 'mm', tagesWert: 'summe', skala: [0, 10] },
    wind_gusts_10m: { name: 'Windböen', einheit: 'km/h', tagesWert: 'max', skala: [0, 120] },
    cloud_cover: { name: 'Bewölkung', einheit: '%', tagesWert: 'mittel', skala: [0, 100] },
    snowfall: { name: 'Schneefall', einheit: 'cm', tagesWert: 'summe', skala: [0, 5] },
  };

  /**
   * Holt alle Ensemble-Läufe – aufgeteilt in ZWEI Abrufe, die parallel laufen:
   *  • kurz: Modelle mit bis zu 15 Tagen Reichweite, nur 15 Tage angefragt
   *  • lang: GFS und GEM, 35 Tage
   * Warum? Open-Meteo berechnet die Kosten nach den angefragten Tagen.
   * Fragt man alle Modelle für 35 Tage an, zahlt man für 20 Tage, in denen
   * die Kurzstrecken-Modelle gar keine Daten haben. So sind es etwa ein
   * Drittel weniger Kosten – bei exakt denselben Daten.
   */
  async function ensembleRoh(ort) {
    const basis = { latitude: ort.lat, longitude: ort.lon, timezone: 'auto', hourly: Object.keys(SZENARIO_VARIABLEN) };
    const kurzModelle = ENSEMBLE.filter((m) => m.tage <= 15).map((m) => m.id);
    const langModelle = ENSEMBLE.filter((m) => m.tage > 15).map((m) => m.id);
    const [kurz, lang] = await Promise.all([
      WS.api.holen('ensemble', { ...basis, forecast_days: 15, models: kurzModelle }),
      WS.api.holen('ensemble', { ...basis, forecast_days: 35, models: langModelle }),
    ]);
    // Zusammenführen: Zeitachse vom langen Abruf, kurze Reihen mit Lücken (null) auffüllen
    const zeit = lang.hourly.time;
    const index = new Map(kurz.hourly.time.map((t, i) => [t, i]));
    const hourly = { ...lang.hourly };
    for (const [schluessel, werte] of Object.entries(kurz.hourly)) {
      if (schluessel === 'time') continue;
      hourly[schluessel] = zeit.map((t) => (index.has(t) ? werte[index.get(t)] : null));
    }
    return { ...lang, hourly };
  }

  /**
   * Bereitet eine Variable aus der Ensemble-Antwort auf.
   * @param roh       Antwort der Ensemble-API
   * @param variable  z. B. 'temperature_2m'
   * @param gewichte  {modellId: Gewicht} – fehlt eins, zählt jedes Modell gleich
   */
  function szenarien(roh, variable, gewichte) {
    const zeit = roh.hourly.time;

    // 1. Alle Läufe (members) nach Modell sortieren
    const proModell = new Map(); // modellId → [ [Werte Lauf 0], [Werte Lauf 1], … ]
    for (const [schluessel, werte] of Object.entries(roh.hourly)) {
      if (!schluessel.startsWith(variable + '_')) continue;
      const suffix = schluessel.slice(variable.length + 1).replace(/^member\d+_/, '');
      const modell = ENSEMBLE.find((m) => m.suffix === suffix);
      if (!modell) continue;
      if (!proModell.has(modell.id)) proModell.set(modell.id, []);
      proModell.get(modell.id).push(werte);
    }

    // 2. Pro Stunde: alle Werte + Gewicht jedes Laufs
    //    Gewicht eines Laufs = Modellgewicht / Anzahl Läufe dieses Modells.
    //    So zählt jedes Modell insgesamt mit seinem Gewicht – egal ob es 20 oder 64 Läufe hat.
    const laeufe = []; // flache Liste: {modell, werte}
    for (const [id, liste] of proModell) liste.forEach((werte) => laeufe.push({ modell: id, werte }));

    const gewichtVon = (id) => (gewichte && gewichte[id] !== undefined ? gewichte[id] : 1);

    const stunden = zeit.map((_, h) => {
      const anzahl = {};
      for (const l of laeufe) if (l.werte[h] !== null) anzahl[l.modell] = (anzahl[l.modell] || 0) + 1;
      const werte = [];
      const gw = [];
      for (const l of laeufe) {
        const v = l.werte[h];
        if (v === null) continue;
        werte.push(v);
        gw.push(gewichtVon(l.modell) / anzahl[l.modell]);
      }
      return { werte, gw, modelle: Object.keys(anzahl) };
    });

    const quantile = {};
    for (const q of [0.1, 0.25, 0.5, 0.75, 0.9]) {
      quantile['p' + Math.round(q * 100)] = stunden.map((s) => S.quantil(s.werte, s.gw, q));
    }

    // 3. Tageswerte pro Lauf (für Wahrscheinlichkeiten und Szenario-Karten)
    const tage = [...new Set(zeit.map((t) => t.slice(0, 10)))];
    const art = SZENARIO_VARIABLEN[variable].tagesWert;
    const tagesLaeufe = tage.map((tag) => {
      const idx = zeit.map((t, i) => (t.startsWith(tag) ? i : -1)).filter((i) => i >= 0);
      const werte = [];
      const modelle = [];
      for (const l of laeufe) {
        const w = idx.map((i) => l.werte[i]).filter((x) => x !== null);
        if (w.length < Math.min(20, idx.length)) continue; // Tag nicht vollständig
        const wert =
          art === 'summe' ? w.reduce((a, b) => a + b, 0)
          : art === 'max' ? Math.max(...w)
          : w.reduce((a, b) => a + b, 0) / w.length;
        werte.push(wert);
        modelle.push(l.modell);
      }
      const anzahl = {};
      modelle.forEach((m) => (anzahl[m] = (anzahl[m] || 0) + 1));
      const gw = modelle.map((m) => gewichtVon(m) / anzahl[m]);
      return { tag, werte, gw, modelle: Object.keys(anzahl) };
    });

    return { variable, zeit, laeufe, stunden, quantile, tage: tagesLaeufe };
  }

  // ========================================================================
  // 3. PROGNOSE-GENAUIGKEIT  (Previous-Runs-API + ERA5 als Referenz)
  // ========================================================================
  const PRUEF_MODELLE = [
    { id: 'ecmwf_ifs025', name: 'ECMWF IFS', art: 'Physik' },
    { id: 'ecmwf_aifs025_single', name: 'ECMWF AIFS', art: 'KI' },
    { id: 'icon_seamless', name: 'ICON (DWD)', art: 'Physik' },
    { id: 'gfs_seamless', name: 'GFS (USA)', art: 'Physik' },
    { id: 'gem_seamless', name: 'GEM (Kanada)', art: 'Physik' },
  ];
  const VORLAEUFE = [1, 2, 3, 4, 5, 6, 7];

  /**
   * Misst, wie gut die Modelle in einem Zeitraum getroffen haben.
   * Referenz ("eingetreten"): ERA5, wo vorhanden; sonst die aktuellste
   * Analyse (Best Match, Vorlauf 0) – dieser Teil gilt als vorläufig.
   */
  async function genauigkeit(ort, zeitraum, variable = 'temperature_2m') {
    const gestern = vorTagen(1);
    const ende = zeitraum.ende > gestern ? gestern : zeitraum.ende;
    const start = zeitraum.start < '2024-01-01' ? '2024-01-01' : zeitraum.start;
    if (start > ende) throw new Error('Der Zeitraum liegt außerhalb der verfügbaren Daten (ab Januar 2024 bis gestern).');

    const basis = { latitude: ort.lat, longitude: ort.lon, timezone: 'auto', start_date: start, end_date: ende };

    const [vorhersagen, analyse, era5] = await Promise.all([
      WS.api.holen('previous', {
        ...basis,
        hourly: [variable, ...VORLAEUFE.map((v) => `${variable}_previous_day${v}`)],
        models: PRUEF_MODELLE.map((m) => m.id),
      }),
      WS.api.holen('previous', { ...basis, hourly: [variable] }),
      WS.api.holen('archive', { ...basis, hourly: [variable], models: 'era5' }).catch(() => null),
    ]);

    // Referenz zusammensetzen
    const zeit = vorhersagen.hourly.time;
    let vorlaeufig = 0;
    const echt = zeit.map((t, i) => {
      const e = era5 && era5.hourly ? era5.hourly[variable][i] : null;
      if (e !== null && e !== undefined) return e;
      const a = analyse.hourly[variable][i];
      if (a !== null && a !== undefined) vorlaeufig++;
      return a;
    });

    const modelle = PRUEF_MODELLE.map((m) => {
      const proVorlauf = VORLAEUFE.map((v) => {
        const reihe = vorhersagen.hourly[`${variable}_previous_day${v}_${m.id}`] || [];
        return S.rmse(reihe, echt);
      });
      const gueltig = proVorlauf.filter((r) => r.wert !== null);
      return {
        ...m,
        rmse: proVorlauf.map((r) => r.wert),
        rmseMittel: gueltig.length ? S.mittel(gueltig.map((r) => r.wert)) : null,
        reihen: Object.fromEntries(
          [1, 3, 7].map((v) => [v, vorhersagen.hourly[`${variable}_previous_day${v}_${m.id}`] || []])
        ),
      };
    });

    return { zeitraum: { ...zeitraum, start, ende }, zeit, echt, vorlaeufigAnteil: vorlaeufig / zeit.length, modelle };
  }

  /**
   * Aus der Trefferquote die Gewichte für den Szenario-Topf berechnen:
   * Gewicht ∝ 1 / RMSE²  (wer halb so weit danebenliegt, zählt 4-mal so viel)
   * Modelle ohne Messung bekommen das mittlere Gewicht.
   */
  function gewichteAusGenauigkeit(ergebnis) {
    const roh = {};
    for (const e of ENSEMBLE) {
      const p = ergebnis.modelle.find((m) => m.id === e.pruef);
      roh[e.id] = p && p.rmseMittel ? 1 / p.rmseMittel ** 2 : null;
    }
    const bekannt = Object.values(roh).filter((x) => x !== null);
    const mittel = bekannt.length ? S.mittel(bekannt) : 1;
    let summe = 0;
    for (const id in roh) {
      if (roh[id] === null) roh[id] = mittel;
      summe += roh[id];
    }
    for (const id in roh) roh[id] = roh[id] / summe;
    return roh;
  }

  // ========================================================================
  // 4. FRÜHER  (Historical-API, ERA5 ab 1940)
  // ========================================================================
  const FRUEHER_WERTE = ['temperature_2m_mean', 'temperature_2m_max', 'temperature_2m_min', 'precipitation_sum', 'snowfall_sum'];

  /**
   * Lädt die Tageswerte seit 1940 in vier Stücken statt in einem riesigen Abruf.
   * Warum? Ein Abruf über 85 Jahre kostet über 1000 Punkte – mehr als das
   * Minuten-Kontingent (600). In Stücken verteilt die Warteschlange (api.js)
   * die Abrufe auf mehrere Minuten. Die drei alten Stücke ändern sich nie und
   * bleiben 30 Tage gespeichert; nur das aktuelle Jahr wird täglich neu geholt.
   * @param fortschritt  wird mit (fertig, gesamt) aufgerufen
   */
  async function archivSeit1940(ort, fortschritt = () => {}, nurSpeicher = false) {
    const ende = vorTagen(6); // ERA5 hat ca. 5 Tage Verzögerung
    const jahr = Number(ende.slice(0, 4));
    const stuecke = [
      { start: '1940-01-01', ende: '1969-12-31', gueltigMin: 30 * 24 * 60 },
      { start: '1970-01-01', ende: '1999-12-31', gueltigMin: 30 * 24 * 60 },
      { start: '2000-01-01', ende: `${jahr - 1}-12-31`, gueltigMin: 30 * 24 * 60 },
      { start: `${jahr}-01-01`, ende, gueltigMin: 24 * 60 },
    ];
    const daily = { time: [] };
    FRUEHER_WERTE.forEach((w) => (daily[w] = []));
    let fertig = 0;
    fortschritt(fertig, stuecke.length);
    for (const s of stuecke) {
      const d = await WS.api.holen(
        'archive',
        { latitude: ort.lat, longitude: ort.lon, timezone: 'auto', start_date: s.start, end_date: s.ende, daily: FRUEHER_WERTE },
        { gueltigMin: s.gueltigMin, nurSpeicher }
      );
      if (!d) return null; // noch nicht gespeichert (nur bei nurSpeicher)
      daily.time.push(...d.daily.time);
      FRUEHER_WERTE.forEach((w) => daily[w].push(...d.daily[w]));
      fortschritt(++fertig, stuecke.length);
    }
    return { daily };
  }

  /** optionen.nurSpeicher: nur liefern, wenn schon gespeichert (sonst null) */
  async function frueher(ort, fortschritt, optionen = {}) {
    const d = await archivSeit1940(ort, fortschritt, optionen.nurSpeicher);
    if (!d) return null;
    const ende = d.daily.time[d.daily.time.length - 1];
    const t = d.daily.time;
    const mittel = d.daily.temperature_2m_mean;
    const max = d.daily.temperature_2m_max;
    const min = d.daily.temperature_2m_min;
    const regen = d.daily.precipitation_sum;

    // Jahresmittel (nur vollständige Jahre)
    const jahre = {};
    t.forEach((tag, i) => {
      const j = Number(tag.slice(0, 4));
      if (mittel[i] === null) return;
      (jahre[j] = jahre[j] || []).push(mittel[i]);
    });
    const jahresmittel = Object.entries(jahre)
      .filter(([, w]) => w.length >= 360)
      .map(([j, w]) => ({ jahr: Number(j), wert: S.mittel(w) }));

    // Klima-Normalwert für den heutigen Kalendertag (±7 Tage Fenster)
    const heute = new Date();
    const tagImJahr = (datum) => {
      const x = new Date(datum + 'T12:00:00');
      return Math.floor((x - new Date(x.getFullYear(), 0, 0)) / 864e5);
    };
    const heuteTag = tagImJahr(isoDatum(heute));
    function normal(vonJahr, bisJahr) {
      const w = [];
      t.forEach((tag, i) => {
        const j = Number(tag.slice(0, 4));
        if (j < vonJahr || j > bisJahr) return;
        const abstand = Math.abs(tagImJahr(tag) - heuteTag);
        if (Math.min(abstand, 365 - abstand) <= 7) w.push(mittel[i]);
      });
      return S.mittel(w);
    }

    // Extremwerte
    function extrem(reihe, vergleich) {
      let bestI = -1;
      reihe.forEach((v, i) => {
        if (v === null) return;
        if (bestI < 0 || vergleich(v, reihe[bestI])) bestI = i;
      });
      return bestI >= 0 ? { wert: reihe[bestI], datum: t[bestI] } : null;
    }

    /** Wert am gleichen Kalendertag in einem bestimmten Jahr */
    function gleicherTag(jahr) {
      const md = isoDatum(heute).slice(5);
      const i = t.indexOf(`${jahr}-${md}`);
      return i >= 0 ? { datum: t[i], mittel: mittel[i], max: max[i], min: min[i], regen: regen[i] } : null;
    }

    const trendProJahrzehnt = (S.trend(jahresmittel.map((j) => j.jahr), jahresmittel.map((j) => j.wert)) || 0) * 10;

    return {
      bis: ende,
      jahresmittel,
      trendProJahrzehnt,
      normal6190: normal(1961, 1990),
      normal9120: normal(1991, 2020),
      heissester: extrem(max, (a, b) => a > b),
      kaeltester: extrem(min, (a, b) => a < b),
      nassester: extrem(regen, (a, b) => a > b),
      gleicherTag,
      tage: t,
      schneefall: d.daily.snowfall_sum, // cm pro Tag – für die Schnee-Infos
    };
  }

  // ========================================================================
  // 4b. SCHNEE  (für den Kinder-Modus)
  // Drei Arten, weil sie sich deutlich unterscheiden:
  //   flocken:    es hat überhaupt geschneit (mehr als 0,1 cm – kleinere Werte
  //               sind oft nur Rechen-Rauschen des Modells)
  //   neuschnee:  mindestens 1 cm Neuschnee an einem Tag
  //   decke:      Schnee lag am Boden (Schneehöhe mindestens 1 cm)
  // ========================================================================
  const SCHNEE = { flocken: 0.1, neuschnee: 1, decke: 1 }; // cm

  /**
   * @param f    Ergebnis von frueher()   (Schneefall seit 1940)
   * @param roh  Ensemble-Rohdaten (für die Wahrscheinlichkeit bis 35 Tage), optional
   * @param gewichte Modellgewichte, optional
   */
  async function schnee(ort, f, roh, gewichte) {
    // Letzte und nächste Tage aus der Vorhersage (füllt die 5-Tage-Lücke von ERA5)
    const v = await WS.api.holen('forecast', {
      latitude: ort.lat, longitude: ort.lon, timezone: 'auto',
      past_days: 7, forecast_days: 16,
      daily: ['snowfall_sum'],
      hourly: ['snow_depth'],
    });
    // Schneehöhe der letzten 12 Monate aus dem Archiv (Stundenwerte, in Metern)
    const decke = await WS.api.holen('archive', {
      latitude: ort.lat, longitude: ort.lon, timezone: 'auto',
      start_date: vorTagen(365), end_date: vorTagen(6), hourly: ['snow_depth'],
    }, { gueltigMin: 24 * 60 }).catch(() => null);

    const heute = isoDatum(new Date());

    // ---- Wann zuletzt? ----
    const tageMitWert = new Map(); // Datum → Schneefall in cm
    f.tage.forEach((t, i) => tageMitWert.set(t, f.schneefall[i]));
    v.daily.time.forEach((t, i) => { if (t <= heute && v.daily.snowfall_sum[i] !== null) tageMitWert.set(t, v.daily.snowfall_sum[i]); });
    const letzterTag = (schwelle) => {
      const sortiert = [...tageMitWert.keys()].filter((t) => t <= heute).sort().reverse();
      return sortiert.find((t) => (tageMitWert.get(t) || 0) >= schwelle) || null;
    };
    // Schneedecke: Stundenwerte → Tage mit Schneehöhe ≥ 1 cm
    const deckeTage = new Set();
    const deckeAus = (h) => h && h.hourly && h.hourly.time.forEach((t, i) => {
      const m = h.hourly.snow_depth[i];
      if (m !== null && m * 100 >= SCHNEE.decke && t.slice(0, 10) <= heute) deckeTage.add(t.slice(0, 10));
    });
    deckeAus(decke);
    deckeAus(v);
    const letzteDecke = [...deckeTage].sort().pop() || null;

    // ---- Wann wieder? ----
    // 1) nächste 16 Tage: Vorhersage
    const naechsterVorhersage = (schwelle) => {
      const i = v.daily.time.findIndex((t, j) => t > heute && (v.daily.snowfall_sum[j] || 0) >= schwelle);
      return i >= 0 ? { datum: v.daily.time[i], cm: v.daily.snowfall_sum[i] } : null;
    };
    // 2) bis 35 Tage: Wahrscheinlichkeit aus den Szenarien (≥ 1 cm am Tag)
    let szenario = null;
    if (roh) {
      const s = szenarien(roh, 'snowfall', gewichte);
      const tage = s.tage
        .filter((t) => t.tag > heute && t.werte.length)
        .map((t) => ({ datum: t.tag, wkt: S.anteil(t.werte, t.gw, (x) => x >= SCHNEE.neuschnee) }));
      szenario = {
        erster: tage.find((t) => t.wkt >= 0.3) || null, // erster Tag mit mindestens 30 % Chance
        hoechster: tage.reduce((a, b) => (!a || b.wkt > a.wkt ? b : a), null),
        bis: tage.length ? tage[tage.length - 1].datum : null,
      };
    }
    // 3) restliches Jahr: Schneekalender aus 1991–2020 (keine Vorhersage!)
    const kalender = Array.from({ length: 12 }, () => ({ flocken: 0, neuschnee: 0 }));
    f.tage.forEach((t, i) => {
      const j = Number(t.slice(0, 4));
      if (j < 1991 || j > 2020) return;
      const m = Number(t.slice(5, 7)) - 1;
      const cm = f.schneefall[i] || 0;
      if (cm >= SCHNEE.flocken) kalender[m].flocken++;
      if (cm >= SCHNEE.neuschnee) kalender[m].neuschnee++;
    });
    kalender.forEach((k) => { k.flocken /= 30; k.neuschnee /= 30; }); // Durchschnitt pro Jahr

    return {
      zuletzt: { flocken: letzterTag(SCHNEE.flocken), neuschnee: letzterTag(SCHNEE.neuschnee), decke: letzteDecke },
      naechster: { flocken: naechsterVorhersage(SCHNEE.flocken), neuschnee: naechsterVorhersage(SCHNEE.neuschnee) },
      szenario,
      kalender,
    };
  }

  // ========================================================================
  // 5. ZUKUNFT BIS 2050  (Climate-API, 7 CMIP6-Modelle)
  // ========================================================================
  const KLIMA_MODELLE = [
    'CMCC_CM2_VHR4', 'FGOALS_f3_H', 'HiRAM_SIT_HR', 'MRI_AGCM3_2_S',
    'EC_Earth3P_HR', 'MPI_ESM1_2_XR', 'NICAM16_8S',
  ];

  // Sparsame Auswahl: 3 der 7 Modelle aus drei verschiedenen Modellfamilien
  // (Europa, Deutschland, Italien). Kosten ≈ Variablen × Tage × Modelle –
  // 3 Modelle ab 1991 kosten etwa ein Viertel von 7 Modellen ab 1950.
  const KLIMA_STANDARD = ['EC_Earth3P_HR', 'MPI_ESM1_2_XR', 'CMCC_CM2_VHR4'];

  /**
   * Klimaprojektion bis 2050.
   * optionen.alleModelle: alle 7 statt 3 Modelle (genauere Spannweite, teurer)
   * optionen.nurSpeicher: nur liefern, wenn schon gespeichert (sonst null)
   */
  async function zukunft(ort, optionen = {}) {
    const auswahl = optionen.alleModelle ? KLIMA_MODELLE : KLIMA_STANDARD;
    const d = await WS.api.holen('climate', {
      latitude: ort.lat,
      longitude: ort.lon,
      start_date: '1991-01-01', // Bezugszeitraum 1991–2020 – frühere Jahre zeigt "Früher" mit Messdaten
      end_date: '2050-12-31',
      models: auswahl,
      daily: ['temperature_2m_mean', 'temperature_2m_max'],
    }, { nurSpeicher: optionen.nurSpeicher });
    if (!d) return null;
    const t = d.daily.time;

    const modelle = auswahl.map((m) => {
      const mittel = d.daily[`temperature_2m_mean_${m}`] || [];
      const max = d.daily[`temperature_2m_max_${m}`] || [];
      const jahre = {};
      t.forEach((tag, i) => {
        const j = Number(tag.slice(0, 4));
        const e = (jahre[j] = jahre[j] || { summe: 0, n: 0, heiss: 0 });
        if (mittel[i] !== null && mittel[i] !== undefined) {
          e.summe += mittel[i];
          e.n++;
        }
        if (max[i] !== null && max[i] !== undefined && max[i] >= 30) e.heiss++;
      });
      const reihe = Object.entries(jahre)
        .filter(([, e]) => e.n >= 360)
        .map(([j, e]) => ({ jahr: Number(j), mittel: e.summe / e.n, heisseTage: e.heiss }));
      const zeitspanne = (a, b, feld) => S.mittel(reihe.filter((r) => r.jahr >= a && r.jahr <= b).map((r) => r[feld]));
      return {
        id: m,
        reihe,
        mittel9120: zeitspanne(1991, 2020, 'mittel'),
        mittel4150: zeitspanne(2041, 2050, 'mittel'),
        heiss9120: zeitspanne(1991, 2020, 'heisseTage'),
        heiss4150: zeitspanne(2041, 2050, 'heisseTage'),
      };
    }).filter((m) => m.reihe.length);

    const aenderungen = modelle.map((m) => m.mittel4150 - m.mittel9120);
    return {
      modelle,
      erwaermung: {
        mittel: S.mittel(aenderungen),
        min: Math.min(...aenderungen),
        max: Math.max(...aenderungen),
      },
      heisseTage: {
        heute: S.mittel(modelle.map((m) => m.heiss9120)),
        zukunft: S.mittel(modelle.map((m) => m.heiss4150)),
      },
    };
  }

  // ========================================================================
  // Grobe Schätzung der Abruf-Kosten (für Warnungen im Vergleich)
  // Open-Meteo zählt: > 2 Wochen oder > 10 Variablen = mehrere Abrufe.
  // Die genaue Formel ist nicht veröffentlicht – das hier ist nur eine Schätzung.
  // ========================================================================
  function kostenSchaetzung(bereich, anzahlOrte) {
    const proOrt = { jetzt: 1.5, szenarien: 190, genauigkeit: 40, frueher: 1150, zukunft: 950, zukunftAlle: 2200 }; // gemessen bzw. hochgerechnet (X-RateLimit-Cost)
    return Math.round((proOrt[bereich] || 1) * anzahlOrte);
  }

  return {
    jetzt,
    vergangenheit,
    raster,
    KARTEN_GROESSEN,
    ENSEMBLE,
    SZENARIO_VARIABLEN,
    ensembleRoh,
    szenarien,
    PRUEF_MODELLE,
    KLIMA_STANDARD,
    KLIMA_MODELLE,
    genauigkeit,
    gewichteAusGenauigkeit,
    frueher,
    schnee,
    KLIMA_MODELLE,
    zukunft,
    kostenSchaetzung,
    vorTagen,
  };
})();
