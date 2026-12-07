/* ==========================================================================
   orte.js – Orte suchen, speichern und die Karte bedienen.
   Wird von index.html UND vergleich.html genutzt.
   ========================================================================== */

window.WS = window.WS || {};

WS.orte = (() => {
  const STANDARD = { name: 'Berlin', land: 'Deutschland', lat: 52.52, lon: 13.41 };
  const SPEICHER_SCHLUESSEL = 'ws-letzter-ort';

  /** Sucht Orte über die Geocoding-API, liefert eine Liste von Treffern */
  async function suchen(text) {
    if (!text || text.trim().length < 2) return [];
    const d = await WS.api.holen('geocoding', {
      name: text.trim(),
      count: 6,
      language: 'de',
      format: 'json',
    });
    return (d.results || []).map((r) => ({
      name: r.name,
      land: r.country || '',
      region: r.admin1 || '',
      lat: r.latitude,
      lon: r.longitude,
    }));
  }

  /** Für Klicks auf die Karte: Open-Meteo kennt keine Rückwärtssuche, also Koordinaten */
  function kartenpunkt(lat, lon) {
    const ns = lat >= 0 ? 'N' : 'S';
    const ow = lon >= 0 ? 'O' : 'W';
    return {
      name: `Kartenpunkt ${Math.abs(lat).toFixed(2)}° ${ns}, ${Math.abs(lon).toFixed(2)}° ${ow}`,
      land: '',
      lat: Number(lat.toFixed(4)),
      lon: Number(lon.toFixed(4)),
    };
  }

  function speichern(ort) {
    localStorage.setItem(SPEICHER_SCHLUESSEL, JSON.stringify(ort));
  }

  // ---- Datenschutz-Schalter: "Standort nie verwenden" ---------------------
  const DATENSCHUTZ_SCHLUESSEL = 'ws-standort-aus';

  function standortAus() {
    return localStorage.getItem(DATENSCHUTZ_SCHLUESSEL) === '1';
  }

  /**
   * Schaltet die Standort-Nutzung dauerhaft aus (oder wieder ein).
   * Beim Ausschalten wird ein vom Gerät ermittelter Standort gelöscht.
   * @returns {object|null} neuer Ort, falls der gespeicherte ersetzt wurde
   */
  function standortAusSetzen(aus) {
    if (!aus) {
      localStorage.removeItem(DATENSCHUTZ_SCHLUESSEL);
      return null;
    }
    localStorage.setItem(DATENSCHUTZ_SCHLUESSEL, '1');
    // auch aus der Orte-Liste der Vergleichsseite entfernen
    try {
      const liste = JSON.parse(localStorage.getItem('ws-vergleich-orte')) || [];
      localStorage.setItem('ws-vergleich-orte', JSON.stringify(liste.filter((o) => !o.vomGeraet)));
    } catch (e) { /* egal */ }
    let gespeichert = null;
    try {
      gespeichert = JSON.parse(localStorage.getItem(SPEICHER_SCHLUESSEL));
    } catch (e) { /* egal */ }
    if (gespeichert && gespeichert.vomGeraet) {
      speichern(STANDARD);
      return STANDARD;
    }
    return null;
  }

  /**
   * Startort ermitteln – antwortet SOFORT, wartet nie auf den Browser:
   * - zuletzt gewählter Ort, falls vorhanden
   * - sonst Berlin; beim ersten Besuch wird nebenher nach dem Standort gefragt
   *   (außer der Datenschutz-Schalter ist an). Wird er erlaubt, ruft die App
   *   beiStandort(ort) auf und wechselt dorthin.
   * Wichtig: Früher hat die App auf die Antwort gewartet. Wurde die Browser-Frage
   * übersehen, lud die Seite nie Wetterdaten.
   */
  function startort(beiStandort) {
    const gespeichert = localStorage.getItem(SPEICHER_SCHLUESSEL);
    if (gespeichert) {
      try {
        return JSON.parse(gespeichert);
      } catch (e) {
        /* kaputter Eintrag → neu bestimmen */
      }
    }
    speichern(STANDARD);
    if (!standortAus() && navigator.geolocation && beiStandort) {
      navigator.geolocation.getCurrentPosition(
        (p) => {
          if (standortAus()) return; // inzwischen abgeschaltet
          const ort = { ...kartenpunkt(p.coords.latitude, p.coords.longitude), name: 'Mein Standort', vomGeraet: true };
          speichern(ort);
          beiStandort(ort);
        },
        () => { /* abgelehnt → bleibt Berlin */ },
        { timeout: 10000 }
      );
    }
    return STANDARD;
  }

  /** Beschriftung, z. B. "Köln, Nordrhein-Westfalen, Deutschland" */
  function beschriftung(ort) {
    return [ort.name, ort.region, ort.land].filter(Boolean).join(', ');
  }

  /**
   * Verbindet ein Suchfeld mit einer Trefferliste.
   * Bei Auswahl wird beiAuswahl(ort) aufgerufen.
   */
  function sucheVerbinden(eingabe, liste, beiAuswahl) {
    let zeitgeber = null;
    eingabe.addEventListener('input', () => {
      clearTimeout(zeitgeber);
      // kurz warten, bis fertig getippt ist – spart Abrufe
      zeitgeber = setTimeout(async () => {
        liste.innerHTML = '';
        try {
          const treffer = await suchen(eingabe.value);
          for (const ort of treffer) {
            const li = document.createElement('li');
            const knopf = document.createElement('button');
            knopf.type = 'button';
            knopf.textContent = beschriftung(ort);
            knopf.addEventListener('click', () => {
              liste.innerHTML = '';
              eingabe.value = '';
              beiAuswahl(ort);
            });
            li.appendChild(knopf);
            liste.appendChild(li);
          }
        } catch (e) {
          liste.innerHTML = `<li class="fehler">${e.message}</li>`;
        }
      }, 350);
    });
  }

  /** Erzeugt eine Leaflet-Karte mit OpenStreetMap-Kacheln */
  function karte(elementId, ort, zoom = 6) {
    const k = L.map(elementId, { scrollWheelZoom: false }).setView([ort.lat, ort.lon], zoom);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende',
    }).addTo(k);
    return k;
  }

  return {
    suchen, kartenpunkt, speichern, startort, beschriftung, sucheVerbinden, karte, STANDARD,
    standortAus, standortAusSetzen,
  };
})();
