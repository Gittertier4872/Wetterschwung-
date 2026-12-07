/* ==========================================================================
   raster.js – "Grobe Aussage" ohne API-Abruf
   Eine GitHub Action rechnet jede Nacht Kennzahlen für ein Raster über
   Deutschland vor (alle 0,5°, siehe werkzeuge/raster_berechnen.py) und legt
   sie im Zweig "raster-daten" ab. Diese Datei lädt das Raster und schätzt
   daraus Werte für jeden beliebigen Ort:
     → gewichtetes Mittel der (bis zu) 4 nächsten Rasterpunkte,
       nähere Punkte zählen mehr ("inverse Distanzgewichtung").
   Kostet kein Open-Meteo-Kontingent.
   ========================================================================== */

window.WS = window.WS || {};

WS.raster = (() => {
  // Die Datei liegt im Zweig "raster-daten" des GitHub-Projekts.
  // raw.githubusercontent.com erlaubt Abrufe von anderen Seiten (CORS).
  // Zum Testen mit einer lokalen Datei: localStorage.setItem('ws-raster-adresse', '/pfad/datei.json')
  const ADRESSE = localStorage.getItem('ws-raster-adresse') ||
    'https://raw.githubusercontent.com/Gittertier4872/Wetterschwung-/raster-daten/deutschland.json';
  const MAX_KM = 80; // weiter entfernte Rasterpunkte zählen nicht (deckt auch das grobe 1°-Raster lückenlos ab)
  const GEBIET = { latMin: 46.8, latMax: 55.2, lonMin: 5.3, lonMax: 15.7 };

  let versprechen = null;
  function laden() {
    if (!versprechen) {
      versprechen = fetch(ADRESSE)
        .then((a) => (a.ok ? a.json() : null))
        .then((d) => (d && d.punkte ? vorbereiten(d) : null))
        .catch(() => null); // offline oder Zweig noch nicht da → einfach keine grobe Aussage
    }
    return versprechen;
  }

  function vorbereiten(d) {
    d.liste = Object.entries(d.punkte).map(([k, v]) => {
      const [lat, lon] = k.split(',').map(Number);
      return { lat, lon, ...v };
    });
    return d;
  }

  /** Entfernung in km (Näherung, reicht für kurze Strecken) */
  function km(a, b) {
    const x = (b.lon - a.lon) * Math.cos(((a.lat + b.lat) / 2) * Math.PI / 180) * 111.3;
    const y = (b.lat - a.lat) * 111.3;
    return Math.hypot(x, y);
  }

  /** Gewichtetes Mittel – für Zahlen und für Listen (elementweise) */
  function mischen(eintraege, feld) {
    const mit = eintraege.filter((e) => e.wert[feld] !== null && e.wert[feld] !== undefined);
    if (!mit.length) return null;
    const summeG = mit.reduce((s, e) => s + e.g, 0);
    const erstes = mit[0].wert[feld];
    if (Array.isArray(erstes)) {
      return erstes.map((_, i) => {
        const teil = mit.filter((e) => e.wert[feld][i] !== null && e.wert[feld][i] !== undefined);
        const g = teil.reduce((s, e) => s + e.g, 0);
        return g ? teil.reduce((s, e) => s + e.wert[feld][i] * e.g, 0) / g : null;
      });
    }
    return mit.reduce((s, e) => s + e.wert[feld] * e.g, 0) / summeG;
  }

  function schaetzen(liste, ort, teil, felder) {
    const naechste = liste
      .filter((p) => p[teil])
      .map((p) => ({ p, d: km(ort, p) }))
      .filter((x) => x.d <= MAX_KM)
      .sort((a, b) => a.d - b.d)
      .slice(0, 4);
    if (!naechste.length) return null;
    const eintraege = naechste.map((x) => ({ wert: x.p[teil], g: 1 / (x.d + 5) ** 2 }));
    const erg = {};
    felder.forEach((f) => (erg[f] = mischen(eintraege, f)));
    erg.punkte = naechste.length;
    erg.naechsterKm = Math.round(naechste[0].d);
    return erg;
  }

  /**
   * Grobe Aussage für einen Ort.
   * @returns {Promise<null|{f, k, info}>}
   *   f: Früher  { tf, th, tr, sf, sh, mt[12], mr[12], ms[12], mf[12] }
   *   k: 2050    { e[Modelle], hh, hz } – e als Liste je Modell
   */
  async function grob(ort) {
    if (ort.lat < GEBIET.latMin || ort.lat > GEBIET.latMax || ort.lon < GEBIET.lonMin || ort.lon > GEBIET.lonMax) return null;
    const d = await laden();
    if (!d) return null;
    const f = schaetzen(d.liste, ort, 'f', ['tf', 'th', 'tr', 'sf', 'sh', 'mt', 'mr', 'ms', 'mf']);
    let k = schaetzen(d.liste, ort, 'k', ['hh', 'hz']);
    if (k) {
      // Erwärmung: je Modell interpolieren, dann Mittel und Spannweite
      const kn = d.liste
        .filter((p) => p.k)
        .map((p) => ({ p, d: km(ort, p) }))
        .filter((x) => x.d <= MAX_KM)
        .sort((a, b) => a.d - b.d)
        .slice(0, 4);
      const e = mischen(kn.map((x) => ({ wert: x.p.k, g: 1 / (x.d + 5) ** 2 })), 'e') || [];
      const gueltig = e.filter((x) => x !== null);
      k = { ...k, mittel: gueltig.length ? gueltig.reduce((s, x) => s + x, 0) / gueltig.length : null, min: Math.min(...gueltig), max: Math.max(...gueltig), modelle: gueltig.length };
    }
    if (!f && !k) return null;
    return { f, k, info: d.info };
  }

  return { grob, laden };
})();
