/* ==========================================================================
   ui.js – gemeinsame Bausteine für die Oberfläche beider Seiten:
   Modus-Umschalter (Profi/Kind), Diagramm-Grundeinstellungen, Ladeanzeige,
   Abrufzähler, verzögertes Laden beim Scrollen.
   ========================================================================== */

window.WS = window.WS || {};

WS.ui = (() => {
  // ---- Profi-/Kinder-Modus -----------------------------------------------
  function modus() {
    return localStorage.getItem('ws-modus') || 'profi';
  }
  function modusSetzen(m) {
    localStorage.setItem('ws-modus', m);
    document.body.classList.toggle('modus-kind', m === 'kind');
    document.body.classList.toggle('modus-profi', m === 'profi');
    document.querySelectorAll('[data-modus-knopf]').forEach((k) => {
      k.setAttribute('aria-pressed', String(k.dataset.modusKnopf === m));
    });
    document.dispatchEvent(new CustomEvent('ws-modus', { detail: m }));
  }
  function modusVerbinden() {
    document.querySelectorAll('[data-modus-knopf]').forEach((k) => {
      k.addEventListener('click', () => modusSetzen(k.dataset.modusKnopf));
    });
    modusSetzen(modus());
  }

  // ---- Abrufzähler in der Fußzeile ---------------------------------------
  /** Zeigt unten einen Hinweis, solange auf das Open-Meteo-Kontingent gewartet wird */
  function warteHinweisVerbinden() {
    const box = document.createElement('div');
    box.className = 'warte-hinweis';
    box.setAttribute('role', 'status');
    box.hidden = true;
    document.body.appendChild(box);
    const wartend = new Map(); // api → Ende des Wartens (ms)
    let takt = null;
    const zeigen = () => {
      const rest = Math.max(0, ...[...wartend.values()].map((e) => Math.ceil((e - Date.now()) / 1000)));
      box.hidden = rest <= 0;
      box.textContent = `Open-Meteo-Kontingent für diese Minute verbraucht – es geht in ${rest} s automatisch weiter.`;
      if (rest <= 0) { clearInterval(takt); takt = null; }
    };
    document.addEventListener('ws-warten', (e) => {
      const { api, sekunden } = e.detail;
      if (sekunden > 0) wartend.set(api, Date.now() + sekunden * 1000);
      else wartend.delete(api);
      if (!takt) takt = setInterval(zeigen, 1000);
      zeigen();
    });
  }

  function zaehlerVerbinden(element) {
    warteHinweisVerbinden();
    if (!element) return;
    const zeigen = (n) => (element.textContent = `${n} Abrufe in dieser Sitzung (Zwischenspeicher spart weitere)`);
    zeigen(WS.api.abrufZahl());
    document.addEventListener('ws-abruf', (e) => zeigen(e.detail));
  }

  // ---- Laden & Fehler ----------------------------------------------------
  function laden(element, text = 'Lade Daten …') {
    element.innerHTML = `<p class="laden" role="status"><span class="kreisel" aria-hidden="true"></span>${text}</p>`;
  }
  function fehler(element, err, nochmal) {
    element.innerHTML = `<div class="fehlerbox" role="alert"><p>⚠️ ${esc(err.message || err)}</p>
      ${err.technisch ? `<p class="hinweis-klein">Technisch: ${esc(err.technisch)}</p>` : ''}
      ${err.url ? `<p class="hinweis-klein"><a href="${esc(err.url)}" target="_blank" rel="noopener">Diesen Abruf direkt im Browser öffnen</a>
        – erscheint dort Text mit Zahlen, ist Open-Meteo erreichbar und etwas im Browser blockiert nur die Seite.</p>` : ''}
      ${nochmal ? '<button type="button" class="knopf">Erneut versuchen</button>' : ''}</div>`;
    if (nochmal) element.querySelector('button.knopf').addEventListener('click', nochmal);
  }

  /**
   * Führt "funktion" erst aus, wenn "element" in Sichtweite gescrollt wird.
   * So laden große Datenmengen nur, wenn man sie wirklich ansieht –
   * das schont das Abruf-Kontingent und macht den Start schnell.
   */
  function beiSichtbarkeit(element, funktion) {
    if (!('IntersectionObserver' in window)) return funktion();
    const beobachter = new IntersectionObserver(
      (eintraege) => {
        if (eintraege.some((e) => e.isIntersecting)) {
          beobachter.disconnect();
          funktion();
        }
      },
      { rootMargin: '200px' }
    );
    beobachter.observe(element);
    return beobachter;
  }

  // ---- Diagramme (Chart.js) ----------------------------------------------
  const FARBEN = ['#1f4e79', '#b3261e', '#2e6b3a', '#b7791f', '#6b4c9a', '#2a7f8f', '#a63d6b', '#6b6b2e'];

  function diagrammGrundeinstellungen() {
    if (!window.Chart) return;
    Chart.defaults.font.family = getComputedStyle(document.body).fontFamily;
    Chart.defaults.color = getComputedStyle(document.body).getPropertyValue('--text-leise').trim() || '#555';
    Chart.defaults.maintainAspectRatio = false; // Höhe kommt aus dem CSS → passt auf Handy und Desktop
    Chart.defaults.plugins.legend.labels.boxWidth = 12;
  }

  /** Erstellt ein Diagramm und ersetzt ein evtl. vorhandenes */
  const diagramme = new Map();
  function diagramm(canvas, konfiguration) {
    if (diagramme.has(canvas)) diagramme.get(canvas).destroy();
    const d = new Chart(canvas, konfiguration);
    diagramme.set(canvas, d);
    return d;
  }

  // ---- Formatierung ------------------------------------------------------
  const r = (x, s = 1) => WS.statistik.runden(x, s);
  const wochentag = (iso) => new Date(iso + 'T12:00').toLocaleDateString('de-DE', { weekday: 'short' });
  const datum = (iso) => new Date(iso.slice(0, 10) + 'T12:00').toLocaleDateString('de-DE');
  const tagMonat = (iso) => `${Number(iso.slice(8, 10))}.${Number(iso.slice(5, 7))}.`;
  /** Wie viele Achsenbeschriftungen passen? Auf dem Handy weniger. */
  const achsenTicks = () => (window.innerWidth < 600 ? 4 : 8);
  const uhrzeit = (iso) => iso.slice(11, 16);
  const prozent = (x) => (x === null || x === undefined ? '–' : Math.round(x * 100) + ' %');

  /** Schutz: Text, den Nutzer eingeben, darf nie als HTML-Code ausgeführt werden */
  const esc = (text) =>
    String(text ?? '').replace(/[&<>"']/g, (z) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[z]);

  return {
    modus, modusSetzen, modusVerbinden, zaehlerVerbinden, laden, fehler,
    beiSichtbarkeit, FARBEN, diagrammGrundeinstellungen, diagramm,
    r, wochentag, datum, tagMonat, achsenTicks, uhrzeit, prozent, esc,
  };
})();
