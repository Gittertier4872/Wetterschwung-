/* ==========================================================================
   api.js – Alle Abrufe bei Open-Meteo laufen über diese Datei.
   Aufgaben:
   1. Die richtige Adresse (URL) für jede API zusammenbauen
   2. Ergebnisse zwischenspeichern, damit wir das Abruf-Kontingent schonen
      (kostenlos: 600 pro Minute, 10.000 pro Tag – große Abrufe zählen mehrfach!)
   3. Fehler verständlich melden
   Wird von index.html UND vergleich.html genutzt.
   ========================================================================== */

window.WS = window.WS || {};

WS.api = (() => {
  // Adressen der Open-Meteo-APIs (kein API-Schlüssel nötig)
  const URLS = {
    forecast: 'https://api.open-meteo.com/v1/forecast',
    geocoding: 'https://geocoding-api.open-meteo.com/v1/search',
    ensemble: 'https://ensemble-api.open-meteo.com/v1/ensemble',
    previous: 'https://previous-runs-api.open-meteo.com/v1/forecast',
    archive: 'https://archive-api.open-meteo.com/v1/archive',
    climate: 'https://climate-api.open-meteo.com/v1/climate',
  };

  // Wie lange ein Ergebnis gültig bleibt (in Minuten)
  const GUELTIG_MIN = {
    forecast: 30,
    geocoding: 60 * 24 * 7,
    ensemble: 60,
    previous: 60 * 6,
    archive: 60 * 24,
    climate: 60 * 24 * 7,
  };

  // ---- Zwischenspeicher --------------------------------------------------
  // Stufe 1: im Arbeitsspeicher (weg nach dem Neuladen)
  // Stufe 2: IndexedDB im Browser (bleibt erhalten, fasst auch große Daten)
  const speicher = new Map();
  let dbVersprechen = null;

  function db() {
    if (!dbVersprechen) {
      dbVersprechen = new Promise((resolve) => {
        try {
          const anfrage = indexedDB.open('wetterschwung', 1);
          anfrage.onupgradeneeded = () => anfrage.result.createObjectStore('cache');
          anfrage.onsuccess = () => resolve(anfrage.result);
          anfrage.onerror = () => resolve(null); // ohne IndexedDB geht es auch
        } catch (e) {
          resolve(null);
        }
      });
    }
    return dbVersprechen;
  }

  async function dbLesen(schluessel) {
    const d = await db();
    if (!d) return null;
    return new Promise((resolve) => {
      const a = d.transaction('cache').objectStore('cache').get(schluessel);
      a.onsuccess = () => resolve(a.result || null);
      a.onerror = () => resolve(null);
    });
  }

  async function dbSchreiben(schluessel, wert) {
    const d = await db();
    if (!d) return;
    try {
      d.transaction('cache', 'readwrite').objectStore('cache').put(wert, schluessel);
    } catch (e) {
      /* Speicher voll o. Ä. – dann eben ohne */
    }
  }

  // ---- Zähler: wie viele echte Abrufe hat diese Sitzung gemacht? ----------
  let abrufe = Number(sessionStorage.getItem('ws-abrufe') || 0);
  function zaehlen() {
    abrufe++;
    sessionStorage.setItem('ws-abrufe', abrufe);
    document.dispatchEvent(new CustomEvent('ws-abruf', { detail: abrufe }));
  }

  // Baut aus einem Objekt die Adresse, z. B. {latitude: 52.5} → "?latitude=52.5"
  function adresse(api, parameter) {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(parameter)) {
      if (v === undefined || v === null || v === '') continue;
      p.set(k, Array.isArray(v) ? v.join(',') : v);
    }
    return `${URLS[api]}?${p.toString()}`;
  }

  /**
   * Holt Daten von einer Open-Meteo-API.
   * @param {string} api        z. B. 'forecast', 'ensemble'
   * @param {object} parameter  Abfrage-Parameter
   * @returns {Promise<object>} die Antwort als JavaScript-Objekt
   */
  async function holen(api, parameter) {
    const url = adresse(api, parameter);
    const jetzt = Date.now();
    const gueltigMs = (GUELTIG_MIN[api] || 30) * 60 * 1000;

    // 1. Arbeitsspeicher
    const m = speicher.get(url);
    if (m && jetzt - m.zeit < gueltigMs) return m.daten;

    // 2. IndexedDB
    const gespeichert = await dbLesen(url);
    if (gespeichert && jetzt - gespeichert.zeit < gueltigMs) {
      speicher.set(url, gespeichert);
      return gespeichert.daten;
    }

    // 3. Wirklich abrufen – bei einem Netzwerkfehler einmal kurz warten und erneut versuchen
    let antwort;
    let letzterFehler = null;
    for (let versuch = 1; versuch <= 2 && !antwort; versuch++) {
      try {
        antwort = await fetch(url);
      } catch (e) {
        letzterFehler = e;
        if (versuch === 1) await new Promise((r) => setTimeout(r, 1500));
      }
    }
    if (!antwort) {
      // Der Browser hat die Anfrage gar nicht erst abgeschickt bzw. keine Antwort bekommen.
      // Häufige Ursachen: offline, Werbe-/Tracking-Blocker, Firmen-/Schulnetz, Firewall.
      const fehler = new Error(
        `Keine Verbindung zu Open-Meteo (${new URL(url).host}). ` +
        'Mögliche Ursachen: offline, ein Werbe- oder Tracking-Blocker, ein Firmen- oder Schulnetz.'
      );
      fehler.technisch = `${letzterFehler?.name || 'Fehler'}: ${letzterFehler?.message || 'unbekannt'} · ${navigator.onLine ? 'Browser meldet: online' : 'Browser meldet: OFFLINE'}`;
      fehler.url = url;
      throw fehler;
    }
    zaehlen();
    const daten = await antwort.json().catch(() => ({}));

    if (antwort.status === 429) {
      throw new Error(
        'Das Abruf-Limit von Open-Meteo ist gerade erreicht. Bitte in einer Minute erneut versuchen.'
      );
    }
    if (!antwort.ok || daten.error) {
      throw new Error('Open-Meteo meldet: ' + (daten.reason || antwort.statusText));
    }

    const eintrag = { zeit: jetzt, daten };
    speicher.set(url, eintrag);
    dbSchreiben(url, eintrag);
    return daten;
  }

  return { holen, adresse, URLS, abrufZahl: () => abrufe };
})();
