/* ==========================================================================
   api.js – Alle Abrufe bei Open-Meteo laufen über diese Datei.
   Aufgaben:
   1. Die richtige Adresse (URL) für jede API zusammenbauen
   2. Ergebnisse zwischenspeichern, damit wir das Abruf-Kontingent schonen
   3. Das Kontingent einhalten: Open-Meteo erlaubt 600 "Kosten-Punkte" pro
      Minute und API. Große Abrufe kosten viel (Ensemble ~150, Archiv seit
      1940 ~1000). Jede Antwort sagt im Header X-RateLimit-Remaining, wie viel
      noch übrig ist. Ist das Kontingent leer, WARTET die App automatisch bis
      zur nächsten Minute, statt mit einem Fehler abzubrechen.
   4. Fehler verständlich melden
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

  // Wie lange ein Ergebnis gültig bleibt (in Minuten).
  // Vergangenheit und Klimaprojektionen ändern sich nicht → lange speichern.
  const MINUTE = 1;
  const TAG = 60 * 24;
  const GUELTIG_MIN = {
    forecast: 30 * MINUTE,
    geocoding: 7 * TAG,
    ensemble: 60 * MINUTE,
    previous: 6 * 60 * MINUTE,
    archive: 30 * TAG, // kann pro Abruf überschrieben werden (aktuelles Jahr: 1 Tag)
    climate: 365 * TAG,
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

  // ---- Kontingent pro API (aus den Antwort-Headern) -----------------------
  const kontingent = {}; // api → { rest, reset (ms) }
  const warteschlange = {}; // api → letzte Promise (Abrufe pro API nacheinander)
  const pause = (ms) => new Promise((r) => setTimeout(r, ms));

  /** Meldet der Oberfläche, dass gewartet wird (für den Hinweis unten) */
  function wartenMelden(api, sekunden) {
    document.dispatchEvent(new CustomEvent('ws-warten', { detail: { api, sekunden } }));
  }

  async function aufKontingentWarten(api) {
    const k = kontingent[api];
    // Weniger als 40 Punkte übrig → bis zum Zurücksetzen warten
    if (k && k.rest < 40 && k.reset > Date.now()) {
      const ms = k.reset - Date.now() + 500;
      // Liegt das Zurücksetzen weiter als 2 Minuten weg, ist nicht das
      // Minuten-, sondern das Stunden-/Tages-Kontingent leer → nicht ewig warten.
      if (ms > 120000) throw tagesFehler(ms);
      wartenMelden(api, Math.ceil(ms / 1000));
      await pause(ms);
      wartenMelden(api, 0);
    }
  }

  function tagesFehler(ms) {
    const stunden = Math.ceil(ms / 3600000);
    return new Error(`Das Abruf-Kontingent dieser Open-Meteo-API ist aufgebraucht. In etwa ${stunden} Stunde${stunden === 1 ? '' : 'n'} geht es wieder.`);
  }

  function kontingentMerken(api, antwort) {
    const rest = Number(antwort.headers.get('x-ratelimit-remaining'));
    const reset = Number(antwort.headers.get('x-ratelimit-reset')); // Sekunden seit 1970
    if (Number.isFinite(rest) && Number.isFinite(reset) && reset > 0) {
      kontingent[api] = { rest, reset: reset * 1000 };
    }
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

  /** Ein einzelner Netzwerk-Abruf mit Wiederholung bei Netzwerkfehler */
  async function abrufen(url) {
    let letzterFehler = null;
    for (let versuch = 1; versuch <= 2; versuch++) {
      try {
        return await fetch(url);
      } catch (e) {
        letzterFehler = e;
        if (versuch === 1) await pause(1500);
      }
    }
    // Der Browser hat die Anfrage gar nicht erst abgeschickt bzw. keine Antwort bekommen.
    const fehler = new Error(
      `Keine Verbindung zu Open-Meteo (${new URL(url).host}). ` +
      'Mögliche Ursachen: offline, ein Werbe- oder Tracking-Blocker, ein Firmen- oder Schulnetz.'
    );
    fehler.technisch = `${letzterFehler?.name || 'Fehler'}: ${letzterFehler?.message || 'unbekannt'} · ${navigator.onLine ? 'Browser meldet: online' : 'Browser meldet: OFFLINE'}`;
    fehler.url = url;
    throw fehler;
  }

  /**
   * Holt Daten von einer Open-Meteo-API.
   * @param {string} api        z. B. 'forecast', 'ensemble'
   * @param {object} parameter  Abfrage-Parameter
   * @param {object} optionen   { gueltigMin } überschreibt die Speicherdauer,
   *                            { nurSpeicher: true } holt NICHTS aus dem Netz:
   *                            liefert null, wenn die Daten noch nicht gespeichert sind
   * @returns {Promise<object>} die Antwort als JavaScript-Objekt
   */
  async function holen(api, parameter, optionen = {}) {
    const url = adresse(api, parameter);
    const jetzt = Date.now();
    const gueltigMs = (optionen.gueltigMin ?? GUELTIG_MIN[api] ?? 30) * 60 * 1000;

    // 1. Arbeitsspeicher
    const m = speicher.get(url);
    if (m && jetzt - m.zeit < gueltigMs) return m.daten;

    // 2. IndexedDB
    const gespeichert = await dbLesen(url);
    if (gespeichert && jetzt - gespeichert.zeit < gueltigMs) {
      speicher.set(url, gespeichert);
      return gespeichert.daten;
    }

    if (optionen.nurSpeicher) return null; // kostet nichts – nur nachgesehen

    // 3. Wirklich abrufen – pro API nacheinander (Warteschlange),
    //    damit das gemeldete Restkontingent immer aktuell ist.
    const vorher = warteschlange[api] || Promise.resolve();
    const auftrag = vorher.catch(() => {}).then(() => abrufMitKontingent(api, url));
    warteschlange[api] = auftrag;
    const daten = await auftrag;

    const eintrag = { zeit: Date.now(), daten };
    speicher.set(url, eintrag);
    dbSchreiben(url, eintrag);
    return daten;
  }

  async function abrufMitKontingent(api, url) {
    for (let versuch = 1; versuch <= 4; versuch++) {
      await aufKontingentWarten(api);
      const antwort = await abrufen(url);
      zaehlen();
      kontingentMerken(api, antwort);
      const daten = await antwort.json().catch(() => ({}));

      if (antwort.status === 429) {
        const grund = String(daten.reason || '');
        if (/daily/i.test(grund)) {
          throw new Error('Das Tages-Kontingent dieser Open-Meteo-API ist für heute aufgebraucht. Morgen geht es wieder.');
        }
        // Minuten-Limit: bis zur nächsten Minute warten und erneut versuchen
        const k = kontingent[api];
        const ms = k && k.reset > Date.now() ? k.reset - Date.now() + 500 : 60000;
        if (ms > 120000) throw tagesFehler(ms);
        wartenMelden(api, Math.ceil(ms / 1000));
        await pause(ms);
        wartenMelden(api, 0);
        continue;
      }
      if (!antwort.ok || daten.error) {
        throw new Error('Open-Meteo meldet: ' + (daten.reason || antwort.statusText));
      }
      return daten;
    }
    throw new Error('Open-Meteo ist gerade stark ausgelastet. Bitte später erneut versuchen.');
  }

  return { holen, adresse, URLS, abrufZahl: () => abrufe };
})();
