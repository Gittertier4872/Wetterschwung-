/* ==========================================================================
   vergleich.js – Vergleichsseite (vergleich.html)
   Beliebig viele Orte, eine Kennzahl, vier Arten von Unterschied.
   Hauptdarstellung: Karte mit farbigen Punkten.
   ========================================================================== */

(() => {
  const ui = WS.ui;
  const S = WS.statistik;
  const D = WS.daten;
  const $ = (sel) => document.querySelector(sel);
  const SCHLUESSEL = 'ws-vergleich-orte';

  let karte = null;
  let ebene = null; // Leaflet-Gruppe für die Punkte
  const werte = new Map(); // Ort-ID → Wert der aktuellen Kennzahl
  const jetztDaten = new Map(); // Ort-ID → Jetzt-Daten (für Kinder-Duell)

  // ---- Kennzahlen, die verglichen werden können ---------------------------
  // bereich: für die Kostenschätzung · temp: true → "eigenes Klima" möglich
  const KENNZAHLEN = {
    temp_jetzt: {
      name: 'Temperatur jetzt', einheit: '°C', bereich: 'jetzt', temp: true, skala: [-20, 40], diff: 15,
      wert: async (o) => (await jetztVon(o)).aktuell.temperature_2m,
    },
    tmax_morgen: {
      name: 'Höchstwert morgen', einheit: '°C', bereich: 'jetzt', temp: true, skala: [-20, 40], diff: 15,
      wert: async (o) => (await jetztVon(o)).tage.temperature_2m_max[1],
    },
    regen_7: {
      name: 'Niederschlag nächste 7 Tage', einheit: 'mm', bereich: 'jetzt', skala: [0, 100], diff: 50,
      wert: async (o) => (await jetztVon(o)).tage.precipitation_sum.reduce((a, b) => a + (b || 0), 0),
    },
    regen_wkt_morgen: {
      name: 'Regenwahrscheinlichkeit morgen (Szenarien)', einheit: '%', bereich: 'szenarien', skala: [0, 100], diff: 100,
      wert: async (o) => {
        const s = D.szenarien(await D.ensembleRoh(o), 'precipitation');
        const t = s.tage[1];
        return t && t.werte.length ? S.anteil(t.werte, t.gw, (x) => x >= 1) * 100 : null;
      },
    },
    rmse_bestes: {
      name: 'Prognosefehler des besten Modells (14 Tage)', einheit: '°C', bereich: 'genauigkeit', skala: [0, 6], diff: 3,
      wert: async (o) => {
        const g = await D.genauigkeit(o, { start: D.vorTagen(14), ende: D.vorTagen(1) });
        return Math.min(...g.modelle.map((m) => m.rmseMittel ?? Infinity));
      },
    },
    trend: {
      name: 'Erwärmungstrend seit 1940 (pro Jahrzehnt)', einheit: '°C', bereich: 'frueher', skala: [0, 0.6], diff: 0.3,
      wert: async (o) => (await D.frueher(o)).trendProJahrzehnt,
    },
    erwaermung_2050: {
      name: 'Erwärmung 2041–2050 vs. 1991–2020', einheit: '°C', bereich: 'zukunft', skala: [0, 3], diff: 1.5,
      wert: async (o) => (await D.zukunft(o)).erwaermung.mittel,
    },
    heisse_tage_2050: {
      name: 'Heiße Tage pro Jahr 2041–2050', einheit: 'Tage', bereich: 'zukunft', skala: [0, 40], diff: 20,
      wert: async (o) => (await D.zukunft(o)).heisseTage.zukunft,
    },
  };

  async function jetztVon(o) {
    const j = await D.jetzt(o);
    jetztDaten.set(o.id, j);
    return j;
  }

  // ---- Orte verwalten ------------------------------------------------------
  function orte() {
    try {
      return JSON.parse(localStorage.getItem(SCHLUESSEL)) || [];
    } catch (e) {
      return [];
    }
  }
  function orteSpeichern(l) {
    localStorage.setItem(SCHLUESSEL, JSON.stringify(l));
    listeZeigen();
    punkteZeigen();
  }
  function ortHinzufuegen(o) {
    const l = orte();
    l.push({ ...o, id: 'o' + Date.now(), farbe: ui.FARBEN[l.length % ui.FARBEN.length] });
    orteSpeichern(l);
  }

  function listeZeigen() {
    const l = orte();
    const kz = KENNZAHLEN[$('#kennzahl').value];
    $('#orte-liste').innerHTML = l.length
      ? l.map((o) => `<li>
          <span class="punkt" style="width:14px;height:14px;border-radius:50%;background:${o.farbe}"></span>
          <input value="${ui.esc(o.name)}" data-umbenennen="${o.id}" aria-label="Name des Ortes">
          <span class="wert-anzeige">${werte.has(o.id) ? ui.r(werte.get(o.id)) + ' ' + kz.einheit : ''}</span>
          <button type="button" class="entfernen" data-entfernen="${o.id}" aria-label="Ort entfernen"
            style="border:0;background:none;font-size:1.2rem;min-width:44px;min-height:44px;cursor:pointer">✕</button>
        </li>`).join('')
      : '<li class="hinweis-klein">Noch keine Orte – füge mindestens zwei hinzu.</li>';

    // Auswahllisten für Bezugsort, Ort B und Koffer-Ziel
    const optionen = l.map((o) => `<option value="${o.id}">${ui.esc(o.name)}</option>`).join('');
    for (const id of ['#bezug-ort', '#bezug-b', '#koffer-ziel']) {
      const alt = $(id).value;
      $(id).innerHTML = optionen;
      if (l.some((o) => o.id === alt)) $(id).value = alt;
    }
    if (l.length > 1 && $('#bezug-b').value === $('#bezug-ort').value) $('#bezug-b').value = l[1].id;
  }

  // ---- Karte ---------------------------------------------------------------
  /** Farbe für einen Wert: Unterschiede blau↔rot um 0, absolute Werte blau→rot.
   *  Feste Skala je Kennzahl – gleiche Farbe bedeutet immer denselben Wert. */
  function farbskala(kz, divergierend) {
    if (divergierend) {
      const m = kz.diff;
      return {
        min: -m, max: m,
        farbe: (x) => {
          const a = Math.max(-1, Math.min(1, x / m));
          return a >= 0 ? `rgb(${220}, ${Math.round(230 - a * 180)}, ${Math.round(230 - a * 190)})`
            : `rgb(${Math.round(230 + a * 190)}, ${Math.round(230 + a * 130)}, 230)`;
        },
        verlauf: 'linear-gradient(90deg, rgb(40,100,230), rgb(230,230,230), rgb(220,50,40))',
      };
    }
    const [min, max] = kz.skala;
    return {
      min, max,
      farbe: (x) => {
        const a = Math.max(0, Math.min(1, (x - min) / (max - min)));
        return `hsl(${Math.round(220 - a * 220)}, 75%, ${Math.round(55 - a * 10)}%)`;
      },
      verlauf: 'linear-gradient(90deg, hsl(220,75%,55%), hsl(110,75%,50%), hsl(0,75%,45%))',
    };
  }

  function punkteZeigen(anzeige) {
    ebene.clearLayers();
    const l = orte();
    const skala = anzeige ? farbskala(anzeige.kennzahl, anzeige.divergierend) : null;
    for (const o of l) {
      const w = anzeige ? anzeige.get(o.id) : undefined;
      const hatWert = w !== undefined && w !== null && Number.isFinite(w);
      const punkt = L.circleMarker([o.lat, o.lon], {
        radius: 11, weight: 3, color: o.farbe,
        fillColor: hatWert ? skala.farbe(w) : '#fff', fillOpacity: 0.95,
      }).addTo(ebene);
      const text = hatWert ? `${anzeige.divergierend && w > 0 ? '+' : ''}${ui.r(w)} ${anzeige.einheit}` : '';
      punkt.bindTooltip(`${ui.esc(o.name)}${text ? ': ' + text : ''}`, {
        permanent: hatWert, direction: 'top', offset: [0, -10], className: hatWert ? 'karten-wert' : '',
      });
    }
    if (l.length) karte.fitBounds(L.latLngBounds(l.map((o) => [o.lat, o.lon])).pad(0.3), { maxZoom: 9 });

    $('#legende').innerHTML = skala && Number.isFinite(skala.min)
      ? `<span>${ui.r(skala.min)}</span><span class="verlauf" style="background:${skala.verlauf}"></span><span>${ui.r(skala.max)} ${anzeige.einheit}</span>`
      : '';
  }

  // ---- Vergleichen (Profi) -------------------------------------------------
  async function vergleichen() {
    const l = orte();
    if (l.length < 2) return ($('#status').textContent = 'Bitte mindestens zwei Orte hinzufügen.');
    const kzId = $('#kennzahl').value;
    const kz = KENNZAHLEN[kzId];
    const bezug = $('#bezug').value;
    if (bezug === 'klima' && !kz.temp) {
      return ($('#status').textContent = '„Eigenes Klima“ gibt es nur für Temperatur-Kennzahlen.');
    }

    // Warnung vor großen Abfragen (Schätzung – Zwischenspeicher wird nicht berücksichtigt)
    let kosten = D.kostenSchaetzung(kz.bereich, l.length);
    if (bezug === 'klima') kosten += D.kostenSchaetzung('frueher', l.length);
    if (kosten > 300 && !confirm(
      `Achtung: Dieser Vergleich braucht für ${l.length} Orte geschätzt ca. ${kosten} API-Abrufe ` +
      '(kostenlos: 600 pro Minute, 10.000 pro Tag; bereits geladene Daten werden wiederverwendet). Fortfahren?'
    )) return;

    const knopf = $('#laden');
    knopf.disabled = true;
    werte.clear();
    const normal = new Map();
    try {
      // nacheinander laden – schont das Minuten-Limit
      for (const [i, o] of l.entries()) {
        $('#status').textContent = `Lade ${i + 1} von ${l.length}: ${o.name} …`;
        werte.set(o.id, await kz.wert(o));
        if (bezug === 'klima') normal.set(o.id, (await D.frueher(o)).normal9120);
        listeZeigen();
      }
      $('#status').textContent = 'Fertig.';
    } catch (e) {
      $('#status').textContent = '⚠️ ' + e.message;
    } finally {
      knopf.disabled = false;
    }
    anzeigen(normal);
  }

  /** Rechnet die gewählte Unterschiedsart aus und zeichnet die Karte */
  function anzeigen(normal = new Map()) {
    const kz = KENNZAHLEN[$('#kennzahl').value];
    const bezug = $('#bezug').value;
    const l = orte();
    const anzeige = new Map();
    anzeige.einheit = kz.einheit;
    anzeige.kennzahl = kz;
    anzeige.divergierend = bezug !== 'keiner';
    $('#paar-ergebnis').textContent = '';

    const w = (id) => werte.get(id);
    if (bezug === 'keiner') l.forEach((o) => anzeige.set(o.id, w(o.id)));
    if (bezug === 'ort') {
      const b = w($('#bezug-ort').value);
      l.forEach((o) => anzeige.set(o.id, w(o.id) - b));
    }
    if (bezug === 'mittel') {
      const m = S.mittel(l.map((o) => w(o.id)));
      l.forEach((o) => anzeige.set(o.id, w(o.id) - m));
    }
    if (bezug === 'klima') {
      // Hinweis: verglichen wird mit dem Tagesmittel-Normalwert der Jahreszeit (grobe Näherung)
      l.forEach((o) => anzeige.set(o.id, normal.has(o.id) ? w(o.id) - normal.get(o.id) : null));
    }
    if (bezug === 'paar') {
      const a = l.find((o) => o.id === $('#bezug-ort').value);
      const b = l.find((o) => o.id === $('#bezug-b').value);
      if (a && b && w(a.id) !== undefined && w(b.id) !== undefined) {
        const d = w(a.id) - w(b.id);
        anzeige.set(a.id, d);
        anzeige.set(b.id, -d);
        $('#paar-ergebnis').textContent = `${a.name} minus ${b.name}: ${d > 0 ? '+' : ''}${ui.r(d)} ${kz.einheit}`;
      }
    }
    if (werte.size) punkteZeigen(anzeige);
  }

  // ---- Kinder: Wetter-Duell & Koffer ---------------------------------------
  async function duell() {
    const l = orte();
    if (l.length < 2) return ($('#duell').innerHTML = '<p class="kind-satz">Füge mindestens zwei Orte hinzu! 🗺️</p>');
    ui.laden($('#duell'), 'Die Orte machen sich bereit …');
    try {
      for (const o of l) await jetztVon(o);
    } catch (e) {
      return ui.fehler($('#duell'), e, duell);
    }
    const lagen = l.map((o) => ({ o, w: WS.kinder.wetterlage(jetztDaten.get(o.id)), j: jetztDaten.get(o.id) }));
    const sieger = (wert, groesster = true) => [...lagen].sort((a, b) => (groesster ? wert(b) - wert(a) : wert(a) - wert(b)))[0];

    const kategorien = [
      { titel: 'Am wärmsten', s: sieger((x) => x.w.temp), info: (x) => `${ui.r(x.w.temp)} Grad` },
      { titel: 'Am sonnigsten', s: sieger((x) => x.j.aktuell.cloud_cover, false), info: (x) => `nur ${x.j.aktuell.cloud_cover} % Wolken` },
      { titel: 'Am trockensten', s: sieger((x) => x.w.regenBald, false), info: (x) => `Regen-Chance ${x.w.regenBald} %` },
      { titel: 'Am windigsten', s: sieger((x) => x.w.wind), info: (x) => `Böen bis ${Math.round(x.w.wind)} km/h` },
    ];
    // Kein Sieger, wenn es überall gleich ungemütlich ist (z. B. überall dicht bewölkt)
    if (kategorien[1].s.j.aktuell.cloud_cover >= 80) {
      kategorien[1] = { titel: 'Am sonnigsten', keiner: 'Heute gewinnt keiner – überall sind dicke Wolken.' };
    }
    $('#duell').innerHTML = kategorien.map((k) => {
      if (k.keiner) return `<div class="duell-karte"><strong>${k.titel}:</strong> ${k.keiner}</div>`;
      const tier = WS.kinder.passendeTiere(k.s.w).freut[0];
      return `<div class="duell-karte"><span class="pokal">🏆</span>
        <strong>${k.titel}:</strong> ${ui.esc(k.s.o.name)} (${k.info(k.s)})
        ${tier ? `<br>${tier.emoji} Perfekt für: ${tier.name}` : ''}</div>`;
    }).join('');
    kofferZeigen();
  }

  function kofferZeigen() {
    const o = orte().find((x) => x.id === $('#koffer-ziel').value);
    const box = $('#koffer');
    if (!o || !jetztDaten.has(o.id)) {
      box.innerHTML = '<p>Starte zuerst das Wetter-Duell, dann packen wir den Koffer! 🧳</p>';
      return;
    }
    const dinge = WS.kinder.koffer(WS.kinder.wetterlage(jetztDaten.get(o.id)));
    box.innerHTML = `<p class="kind-satz">Für <strong>${ui.esc(o.name)}</strong> brauchst du:</p>
      <ul>${dinge.map((d) => `<li class="kind-satz">${d}</li>`).join('')}</ul>`;
  }

  // ---- Start ---------------------------------------------------------------
  async function start() {
    ui.modusVerbinden();
    ui.zaehlerVerbinden($('#abrufzaehler'));

    $('#kennzahl').innerHTML = Object.entries(KENNZAHLEN)
      .map(([id, k]) => `<option value="${id}">${k.name}</option>`).join('');

    // Beim ersten Besuch: den Ort der Hauptseite als ersten Ort übernehmen.
    // Wichtig: erst die Karte bauen, dann Orte hinzufügen (die Punkte brauchen die Karte).
    const ersterOrt = orte()[0] || WS.orte.startort();
    karte = WS.orte.karte('karte', ersterOrt, 5);
    ebene = L.layerGroup().addTo(karte);
    if (!orte().length) ortHinzufuegen(ersterOrt);
    karte.on('click', (e) => ortHinzufuegen(WS.orte.kartenpunkt(e.latlng.lat, e.latlng.lng)));
    WS.orte.sucheVerbinden($('#suche'), $('#treffer'), ortHinzufuegen);

    listeZeigen();
    punkteZeigen();

    $('#orte-liste').addEventListener('click', (e) => {
      const k = e.target.closest('[data-entfernen]');
      if (!k) return;
      werte.delete(k.dataset.entfernen);
      orteSpeichern(orte().filter((o) => o.id !== k.dataset.entfernen));
    });
    $('#orte-liste').addEventListener('change', (e) => {
      const id = e.target.dataset.umbenennen;
      if (!id) return;
      orteSpeichern(orte().map((o) => (o.id === id ? { ...o, name: e.target.value.trim() || o.name } : o)));
    });

    $('#bezug').addEventListener('change', () => {
      const b = $('#bezug').value;
      $('#bezug-ort-feld').hidden = !(b === 'ort' || b === 'paar');
      $('#bezug-b-feld').hidden = b !== 'paar';
      if (werte.size && b !== 'klima') anzeigen();
    });
    $('#bezug-ort').addEventListener('change', () => werte.size && anzeigen());
    $('#bezug-b').addEventListener('change', () => werte.size && anzeigen());
    $('#kennzahl').addEventListener('change', () => {
      werte.clear();
      listeZeigen();
      punkteZeigen();
    });
    $('#laden').addEventListener('click', vergleichen);
    $('#laden-kind').addEventListener('click', duell);
    $('#koffer-ziel').addEventListener('change', kofferZeigen);
  }

  start();
})();
