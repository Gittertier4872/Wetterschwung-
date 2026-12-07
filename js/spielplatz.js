/* ==========================================================================
   spielplatz.js – Zum Ausprobieren für Kinder
     • mixer()    Wetter-Mixer → Wetter-Küche (siehe wetterkueche.js)
     • lexikon()  Tier-Lexikon: alle Tiere zum Durchstöbern, mit Filtern
   Braucht: WS.kinder, WS.tiere, WS.visuell, WS.ui
   ========================================================================== */

window.WS = window.WS || {};

WS.spielplatz = (() => {
  const K = () => WS.kinder;

  // ========================================================================
  // WETTER-MIXER → jetzt die Wetter-Küche (eigene Datei: wetterkueche.js)
  // ========================================================================
  function mixer(el, start) {
    WS.wetterkueche.bauen(el, start);
  }

  // ========================================================================
  // TIER-LEXIKON
  // ========================================================================
  const FILTER = {
    alle: { name: 'Alle', test: () => true },
    heute: { name: '⭐ Heute', test: (t, w) => w && K().passt(t, w) },
    regen: { name: '🌧️ Regen', test: (t) => t.wenn.regen === true },
    sonne: { name: '☀️ Sonne', test: (t) => t.wenn.sonne },
    kalt: { name: '❄️ Kälte', test: (t) => t.wenn.schnee || (t.wenn.temp && t.wenn.temp[1] <= 6) },
    hitze: { name: '🔥 Hitze', test: (t) => t.wenn.temp && t.wenn.temp[0] >= 25 },
    wind: { name: '💨 Wind', test: (t) => t.wenn.wind && t.wenn.wind[0] >= 20 },
  };

  let lexikonZustand = { filter: 'alle', tier: null, w: null };

  /** Ein Tier kann mehrere Einträge haben (z. B. Biene freut sich / versteckt sich) */
  function eintraegeVon(name) {
    return WS.tiere.filter((t) => t.name === name);
  }

  function lexikon(el, w) {
    if (!el) return;
    lexikonZustand.w = w;
    if (!el.dataset.fertig) {
      el.dataset.fertig = '1';
      el.innerHTML = `
        <h3 class="spiel-titel">📖 Tier-Lexikon</h3>
        <p class="leise">Tippe auf ein Tier! Mit den Knöpfen findest du Tiere für jedes Wetter.</p>
        <div class="lexikon-filter" role="group" aria-label="Tiere filtern">
          ${Object.entries(FILTER).map(([id, f]) => `<button type="button" data-filter="${id}">${f.name}</button>`).join('')}
        </div>
        <div class="lexikon-raster" id="lexikon-raster"></div>
        <div class="lexikon-detail" id="lexikon-detail" aria-live="polite"></div>`;
      el.querySelector('.lexikon-filter').addEventListener('click', (e) => {
        const b = e.target.closest('[data-filter]');
        if (!b) return;
        lexikonZustand.filter = b.dataset.filter;
        zeichnen(el);
      });
      el.querySelector('#lexikon-raster').addEventListener('click', (e) => {
        const b = e.target.closest('[data-name]');
        if (!b) return;
        lexikonZustand.tier = b.dataset.name;
        zeichnen(el);
      });
      // Aus dem Wetter-Mixer: Tier öffnen und hinscrollen
      document.addEventListener('ws-tier-zeigen', (e) => {
        lexikonZustand.tier = e.detail;
        lexikonZustand.filter = 'alle';
        zeichnen(el);
        el.querySelector('#lexikon-detail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    }
    zeichnen(el);
  }

  function zeichnen(el) {
    const { filter, tier, w } = lexikonZustand;
    el.querySelectorAll('[data-filter]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.filter === filter)));

    // eindeutige Namen, gefiltert
    const namen = [...new Set(WS.tiere.filter((t) => FILTER[filter].test(t, w)).map((t) => t.name))];
    el.querySelector('#lexikon-raster').innerHTML = namen.length
      ? namen.map((n) => {
          const e = eintraegeVon(n)[0];
          const heute = w && eintraegeVon(n).some((t) => K().passt(t, w));
          return `<button type="button" class="lexikon-tier${n === tier ? ' gewaehlt' : ''}" data-name="${n}" aria-pressed="${n === tier}">
            ${K().tierBild(e, 'emoji', n === 'Spinne' ? 3 : 0)}<span>${n}</span>${heute ? '<span class="heute-stern" title="Passt zum Wetter heute">⭐</span>' : ''}
          </button>`;
        }).join('')
      : '<p class="leise">Heute passt kein Tier aus dem Lexikon besonders gut.</p>';

    const detail = el.querySelector('#lexikon-detail');
    if (!tier) { detail.innerHTML = ''; return; }
    const eintraege = eintraegeVon(tier);
    const heute = w ? eintraege.find((t) => K().passt(t, w)) : null;
    const status = !w ? '' : heute
      ? (heute.stimmung === 'freut' ? `<p class="heute-status gut">⭐ Heute freut sich ${artikel(tier)}!</p>` : `<p class="heute-status versteckt">🏠 Heute versteckt sich ${artikel(tier)}.</p>`)
      : '<p class="heute-status">Heute ist für dieses Tier ein ganz normaler Tag.</p>';
    detail.innerHTML = `
      ${status}
      ${eintraege.map((t) => `
        ${K().tierKarte(t)}
        <p class="lieblingswetter">${t.stimmung === 'freut' ? 'Mag besonders' : 'Versteckt sich bei'}: <strong>${K().lieblingswetter(t)}</strong></p>`).join('')}`;
    // im Lexikon die Zusatzinfos gleich aufklappen
    detail.querySelectorAll('details.tier-mehr').forEach((d, i) => { if (i === 0) d.open = true; });
  }

  // "die Biene", "der Igel", "das Eichhörnchen" – einfache Zuordnung
  const ARTIKEL = {
    der: ['Regenwurm', 'Frosch', 'Feuersalamander', 'Schmetterling', 'Igel', 'Pinguin', 'Eisbär', 'Hund', 'Schneehase', 'Marienkäfer', 'Braunbär', 'Seehund'],
    das: ['Eichhörnchen', 'Kamel', 'Rotkehlchen'],
  };
  function artikel(name) {
    if (ARTIKEL.der.includes(name)) return 'der ' + name;
    if (ARTIKEL.das.includes(name)) return 'das ' + name;
    return 'die ' + name;
  }

  return { mixer, lexikon };
})();
