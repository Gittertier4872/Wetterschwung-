/* ==========================================================================
   hinweise.js – Regeln für Alltags-Hinweise und Vergleiche im Kinder-Modus.
   Jede Regel: "wenn" (eine Prüfung) → "text".
   Neue Regel = neuer Eintrag in der Liste.

   "w" ist die Wetterlage mit diesen Feldern:
     temp, gefuehlt, regenBald (Regenwahrscheinlichkeit nächste 3 h in %),
     regenHeute (mm), wind (Böen km/h), uv, schnee (true/false),
     sonne (true/false), heisseTage2050, heisseTageHeute
   ========================================================================== */

window.WS = window.WS || {};

WS.hinweise = {
  regeln: [
    { wenn: (w) => w.regenBald >= 50, text: 'Besser die Wäsche jetzt nicht mehr raushängen. 🧺' },
    { wenn: (w) => w.regenBald >= 30 && w.regenBald < 50, text: 'Vielleicht regnet es gleich – Regenjacke einpacken! 🧥' },
    { wenn: (w) => w.regenBald < 10 && w.sonne && w.temp >= 15, text: 'Super Wetter, um draußen zu spielen! ⚽' },
    { wenn: (w) => w.wind >= 40, text: 'Heute ist Drachenwetter – aber gut festhalten! 🪁' },
    { wenn: (w) => w.uv >= 6, text: 'Die Sonne ist heute sehr stark: Sonnencreme und Mütze! 🧴' },
    { wenn: (w) => w.temp <= 0, text: 'Mütze, Schal und Handschuhe nicht vergessen! 🧣' },
    { wenn: (w) => w.schnee, text: 'Schnee! Zeit für einen Schneemann. ⛄' },
    { wenn: (w) => w.temp >= 28, text: 'Viel trinken! Bei Hitze braucht dein Körper mehr Wasser. 💧' },
    {
      wenn: (w) => w.heisseTage2050 !== undefined && w.heisseTage2050 >= 10,
      text: (w) =>
        `Im Jahr 2050 gibt es hier vielleicht ${Math.round(w.heisseTage2050)} heiße Tage im Jahr. ` +
        'Wenn es so heiß wird, muss das Freibad vielleicht dichtmachen, weil es viel zu voll wird! 🏊',
    },
  ],

  // Alltags-Vergleiche für Temperaturen (von kalt nach warm)
  temperaturVergleiche: [
    { bis: -10, text: 'so kalt wie in einer Tiefkühltruhe 🧊' },
    { bis: 0, text: 'so kalt, dass Wasser zu Eis wird 🧊' },
    { bis: 8, text: 'so kühl wie im Kühlschrank 🥛' },
    { bis: 15, text: 'frisch – ein Pulli ist gut 🧶' },
    { bis: 22, text: 'angenehm wie im Klassenzimmer 🏫' },
    { bis: 28, text: 'warm wie im Sommerurlaub 🏖️' },
    { bis: 35, text: 'so warm wie Badewasser 🛁' },
    { bis: 99, text: 'heißer als dein Körper! 🔥' },
  ],

  windVergleiche: [
    { bis: 10, text: 'kaum Wind – die Blätter bewegen sich fast nicht 🍃' },
    { bis: 25, text: 'Wind wie beim Fahrradfahren 🚲' },
    { bis: 40, text: 'Wind wie beim Fahrradfahren bergab 🚴' },
    { bis: 60, text: 'Wind so schnell wie ein Auto in der Stadt 🚗' },
    { bis: 999, text: 'Sturm! So schnell wie ein Auto auf der Landstraße 🌪️' },
  ],

  /** Liefert alle passenden Hinweise als Texte */
  fuer(w) {
    return this.regeln
      .filter((r) => {
        try {
          return r.wenn(w);
        } catch (e) {
          return false;
        }
      })
      .map((r) => (typeof r.text === 'function' ? r.text(w) : r.text));
  },

  vergleich(liste, wert) {
    return (liste.find((v) => wert <= v.bis) || liste[liste.length - 1]).text;
  },
};
