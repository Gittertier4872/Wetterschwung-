/* ==========================================================================
   spielplatz.js – Zum Ausprobieren für Kinder
     • mixer()    Wetter-Mixer: eigenes Wetter einstellen → Himmel, Tiere
                  und Koffer reagieren sofort
     • lexikon()  Tier-Lexikon: alle Tiere zum Durchstöbern, mit Filtern
   Braucht: WS.kinder, WS.tiere, WS.visuell, WS.ui
   ========================================================================== */

window.WS = window.WS || {};

WS.spielplatz = (() => {
  const K = () => WS.kinder;

  // ========================================================================
  // WETTER-MIXER
  // ========================================================================
  function mixer(el, start) {
    if (!el || el.dataset.fertig) return; // nur einmal aufbauen
    el.dataset.fertig = '1';
    const w = {
      temp: Math.round(start?.temp ?? 15),
      wind: Math.round(Math.min(100, start?.wind ?? 10)),
      sonne: Boolean(start?.sonne),
      regen: Boolean(start?.regen),
      schnee: Boolean(start?.schnee),
    };

    el.innerHTML = `
      <h3 class="spiel-titel">🎛️ Wetter-Mixer: Mach dein eigenes Wetter!</h3>
      <div class="mixer">
        <div class="himmel klein" id="mixer-himmel" aria-hidden="true"></div>
        <div class="mixer-regler">
          <label>🌡️ Temperatur <strong id="mixer-temp-wert"></strong>
            <input type="range" id="mixer-temp" min="-20" max="40" step="1" value="${w.temp}">
          </label>
          <label>💨 Wind <strong id="mixer-wind-wert"></strong>
            <input type="range" id="mixer-wind" min="0" max="100" step="5" value="${w.wind}">
          </label>
          <div class="mixer-knoepfe" role="group" aria-label="Wetter an- und ausschalten">
            <button type="button" data-art="sonne">☀️ Sonne</button>
            <button type="button" data-art="regen">🌧️ Regen</button>
            <button type="button" data-art="schnee">❄️ Schnee</button>
          </div>
        </div>
      </div>
      <p class="mixer-hinweis" id="mixer-hinweis" aria-live="polite"></p>
      <div class="mixer-ergebnis" id="mixer-ergebnis" aria-live="polite"></div>`;

    const $ = (s) => el.querySelector(s);
    const knoepfe = el.querySelectorAll('[data-art]');

    function zeigen() {
      $('#mixer-temp-wert').textContent = `${w.temp} °C`;
      $('#mixer-wind-wert').textContent = `${w.wind} km/h`;
      knoepfe.forEach((b) => b.setAttribute('aria-pressed', String(w[b.dataset.art])));

      // Himmel: ein ausgedachtes "aktuelles Wetter" bauen
      const gewitter = w.regen && w.wind >= 60;
      WS.visuell.himmel($('#mixer-himmel'), {
        weather_code: w.schnee ? 73 : gewitter ? 95 : w.regen ? 63 : w.sonne ? 0 : 3,
        cloud_cover: w.sonne && !w.regen && !w.schnee ? 10 : 90,
        is_day: 1,
      });

      // kleine Wetterkunde, wenn etwas nicht zusammenpasst
      const hinweise = [];
      if (w.schnee && w.temp > 4) hinweise.push('Schnee bei so viel Wärme? Der würde sofort schmelzen. Schnee gibt es meist erst um 0 °C.');
      if (w.regen && w.temp < -3 && !w.schnee) hinweise.push('So kalt? Da würde aus dem Regen eher Schnee.');
      if (gewitter) hinweise.push('Regen und Sturm zusammen – das wird ein Gewitter! ⚡');
      if (w.sonne && (w.regen || w.schnee)) hinweise.push('Sonne und Regen gleichzeitig? Dann such mal einen Regenbogen! 🌈');
      $('#mixer-hinweis').textContent = hinweise.join(' ');

      // Tiere und Koffer
      const lage = { ...w, sonne: w.sonne && !w.regen && !w.schnee };
      const t = K().passendeTiere(lage);
      const chips = (liste) => liste.map((x) => `<button type="button" class="tier-chip" data-name="${x.name}">${x.emoji} ${x.name}</button>`).join('');
      const koffer = K().koffer(lage);
      $('#mixer-ergebnis').innerHTML = `
        <div><h4>💚 Freuen sich</h4>${t.freut.length ? chips(t.freut) : '<p class="leise">Niemand Besonderes.</p>'}</div>
        <div><h4>🏠 Verstecken sich</h4>${t.versteckt.length ? chips(t.versteckt) : '<p class="leise">Niemand.</p>'}</div>
        <div><h4>🧳 Einpacken</h4>${koffer.length ? `<ul>${koffer.map((d) => `<li>${d}</li>`).join('')}</ul>` : '<p class="leise">Nichts Besonderes.</p>'}</div>`;
    }

    $('#mixer-temp').addEventListener('input', (e) => { w.temp = Number(e.target.value); zeigen(); });
    $('#mixer-wind').addEventListener('input', (e) => { w.wind = Number(e.target.value); zeigen(); });
    knoepfe.forEach((b) => b.addEventListener('click', () => {
      w[b.dataset.art] = !w[b.dataset.art];
      zeigen();
    }));
    // Klick auf ein Tier → im Lexikon öffnen
    $('#mixer-ergebnis').addEventListener('click', (e) => {
      const chip = e.target.closest('.tier-chip');
      if (chip) document.dispatchEvent(new CustomEvent('ws-tier-zeigen', { detail: chip.dataset.name }));
    });
    zeigen();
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
            <span class="emoji" aria-hidden="true">${e.emoji}</span><span>${n}</span>${heute ? '<span class="heute-stern" title="Passt zum Wetter heute">⭐</span>' : ''}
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
    der: ['Regenwurm', 'Frosch', 'Schmetterling', 'Igel', 'Pinguin', 'Eisbär', 'Hund', 'Schneehase', 'Marienkäfer', 'Braunbär', 'Seehund'],
    das: ['Eichhörnchen', 'Kamel', 'Rotkehlchen'],
  };
  function artikel(name) {
    if (ARTIKEL.der.includes(name)) return 'der ' + name;
    if (ARTIKEL.das.includes(name)) return 'das ' + name;
    return 'die ' + name;
  }

  return { mixer, lexikon };
})();
