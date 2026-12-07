/* ==========================================================================
   statistik.js – kleine Rechenhelfer für Mittelwerte, Perzentile und Fehler.
   ========================================================================== */

window.WS = window.WS || {};

WS.statistik = {
  /** Mittelwert, null-Werte werden ignoriert */
  mittel(werte) {
    const w = werte.filter((x) => x !== null && x !== undefined && !Number.isNaN(x));
    return w.length ? w.reduce((a, b) => a + b, 0) / w.length : null;
  },

  /**
   * Gewichtetes Quantil: z. B. q = 0.1 → 10 % der (gewichteten) Szenarien
   * liegen darunter. Ohne Gewichte zählt jeder Wert gleich.
   */
  quantil(werte, gewichte, q) {
    const paare = [];
    werte.forEach((w, i) => {
      if (w !== null && w !== undefined) paare.push([w, gewichte ? gewichte[i] : 1]);
    });
    if (!paare.length) return null;
    paare.sort((a, b) => a[0] - b[0]);
    const summe = paare.reduce((s, p) => s + p[1], 0);
    let kumuliert = 0;
    for (const [wert, gewicht] of paare) {
      kumuliert += gewicht;
      if (kumuliert / summe >= q) return wert;
    }
    return paare[paare.length - 1][0];
  },

  /** Gewichteter Anteil der Werte, die eine Bedingung erfüllen (0 … 1) */
  anteil(werte, gewichte, bedingung) {
    let ja = 0;
    let summe = 0;
    werte.forEach((w, i) => {
      if (w === null || w === undefined) return;
      const g = gewichte ? gewichte[i] : 1;
      summe += g;
      if (bedingung(w)) ja += g;
    });
    return summe ? ja / summe : null;
  },

  /**
   * RMSE = Wurzel aus dem mittleren quadrierten Fehler.
   * Große Ausreißer zählen dadurch stärker als kleine Abweichungen.
   */
  rmse(vorhersage, echt) {
    let summe = 0;
    let n = 0;
    vorhersage.forEach((v, i) => {
      const e = echt[i];
      if (v === null || v === undefined || e === null || e === undefined) return;
      summe += (v - e) ** 2;
      n++;
    });
    return n ? { wert: Math.sqrt(summe / n), n } : { wert: null, n: 0 };
  },

  /** Lineare Regression: Steigung pro Einheit von x */
  trend(x, y) {
    const paare = x.map((xi, i) => [xi, y[i]]).filter((p) => p[1] !== null);
    const n = paare.length;
    if (n < 2) return null;
    const mx = paare.reduce((s, p) => s + p[0], 0) / n;
    const my = paare.reduce((s, p) => s + p[1], 0) / n;
    let z = 0;
    let nn = 0;
    for (const [xi, yi] of paare) {
      z += (xi - mx) * (yi - my);
      nn += (xi - mx) ** 2;
    }
    return nn ? z / nn : null;
  },

  runden(x, stellen = 1) {
    if (x === null || x === undefined) return '–';
    return x.toLocaleString('de-DE', {
      minimumFractionDigits: stellen,
      maximumFractionDigits: stellen,
    });
  },
};
