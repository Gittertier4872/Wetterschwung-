/* ==========================================================================
   wettercodes.js – Übersetzung der WMO-Wettercodes, die Open-Meteo liefert.
   Jede Zahl steht für eine Wetterlage (0 = klar, 61 = leichter Regen, …).
   ========================================================================== */

window.WS = window.WS || {};

WS.wettercodes = {
  0: { text: 'Klarer Himmel', emoji: '☀️', nacht: '🌙', kind: 'Die Sonne scheint!' },
  1: { text: 'Überwiegend klar', emoji: '🌤️', nacht: '🌙', kind: 'Fast nur Sonne' },
  2: { text: 'Teilweise bewölkt', emoji: '⛅', nacht: '☁️', kind: 'Sonne und Wolken' },
  3: { text: 'Bedeckt', emoji: '☁️', kind: 'Lauter Wolken' },
  45: { text: 'Nebel', emoji: '🌫️', kind: 'Nebel – man sieht nicht weit' },
  48: { text: 'Gefrierender Nebel', emoji: '🌫️', kind: 'Eisiger Nebel' },
  51: { text: 'Leichter Nieselregen', emoji: '🌦️', kind: 'Es nieselt ein bisschen' },
  53: { text: 'Nieselregen', emoji: '🌦️', kind: 'Es nieselt' },
  55: { text: 'Starker Nieselregen', emoji: '🌧️', kind: 'Es nieselt stark' },
  56: { text: 'Gefrierender Niesel', emoji: '🌧️', kind: 'Vorsicht, glatt!' },
  57: { text: 'Starker gefrierender Niesel', emoji: '🌧️', kind: 'Vorsicht, sehr glatt!' },
  61: { text: 'Leichter Regen', emoji: '🌦️', kind: 'Ein bisschen Regen' },
  63: { text: 'Regen', emoji: '🌧️', kind: 'Es regnet' },
  65: { text: 'Starker Regen', emoji: '🌧️', kind: 'Es schüttet!' },
  66: { text: 'Gefrierender Regen', emoji: '🌧️', kind: 'Eisregen – Vorsicht, glatt!' },
  67: { text: 'Starker gefrierender Regen', emoji: '🌧️', kind: 'Starker Eisregen' },
  71: { text: 'Leichter Schneefall', emoji: '🌨️', kind: 'Ein paar Schneeflocken' },
  73: { text: 'Schneefall', emoji: '🌨️', kind: 'Es schneit!' },
  75: { text: 'Starker Schneefall', emoji: '❄️', kind: 'Ganz viel Schnee!' },
  77: { text: 'Schneegriesel', emoji: '🌨️', kind: 'Winzige Schneekörner' },
  80: { text: 'Leichte Regenschauer', emoji: '🌦️', kind: 'Kurze Regenschauer' },
  81: { text: 'Regenschauer', emoji: '🌧️', kind: 'Regenschauer' },
  82: { text: 'Heftige Regenschauer', emoji: '⛈️', kind: 'Heftige Schauer' },
  85: { text: 'Leichte Schneeschauer', emoji: '🌨️', kind: 'Schneeschauer' },
  86: { text: 'Schneeschauer', emoji: '❄️', kind: 'Dicke Schneeschauer' },
  95: { text: 'Gewitter', emoji: '⛈️', kind: 'Gewitter – lieber drinnen bleiben!' },
  96: { text: 'Gewitter mit Hagel', emoji: '⛈️', kind: 'Gewitter mit Hagel!' },
  99: { text: 'Schweres Gewitter mit Hagel', emoji: '⛈️', kind: 'Starkes Gewitter mit Hagel!' },

  /** Sicherer Zugriff, auch bei unbekannten Codes */
  von(code, istTag = true) {
    const c = this[code] || { text: 'Unbekannt', emoji: '❔', kind: '?' };
    return { ...c, emoji: !istTag && c.nacht ? c.nacht : c.emoji };
  },
};
