/* ==========================================================================
   kinder.js – Logik für den Kinder-Modus (Tiere, Hinweise, Quiz, Duell).
   Nutzt die Datendateien in js/daten/.
   ========================================================================== */

window.WS = window.WS || {};

WS.kinder = (() => {
  /** Macht aus den Jetzt-Daten eine einfache Wetterlage "w" */
  function wetterlage(jetzt, extra = {}) {
    const a = jetzt.aktuell;
    const code = a.weather_code;
    const regenBald = Math.max(0, ...jetzt.stunden.regenWkt.slice(0, 3).map((x) => x || 0));
    return {
      temp: a.temperature_2m,
      gefuehlt: a.apparent_temperature,
      regenBald,
      regen: regenBald >= 50 || a.precipitation > 0 || (code >= 51 && code <= 67) || (code >= 80 && code <= 82),
      regenHeute: jetzt.tage.precipitation_sum[0],
      wind: a.wind_gusts_10m,
      uv: Math.max(0, ...jetzt.stunden.uv.slice(0, 6).map((x) => x || 0)),
      schnee: (code >= 71 && code <= 77) || code === 85 || code === 86,
      sonne: a.is_day === 1 && a.cloud_cover <= 40,
      ...extra,
    };
  }

  /** Prüft, ob ein Tier zu einer Wetterlage passt */
  function passt(tier, w) {
    const b = tier.wenn;
    if (b.temp && (w.temp < b.temp[0] || w.temp > b.temp[1])) return false;
    if (b.wind && (w.wind < b.wind[0] || w.wind > b.wind[1])) return false;
    for (const feld of ['regen', 'schnee', 'sonne']) {
      if (b[feld] !== undefined && Boolean(w[feld]) !== b[feld]) return false;
    }
    return true;
  }

  function passendeTiere(w) {
    const alle = WS.tiere.filter((t) => passt(t, w));
    return {
      freut: alle.filter((t) => t.stimmung === 'freut'),
      versteckt: alle.filter((t) => t.stimmung === 'versteckt'),
    };
  }

  /** Bewegte Tierfigur (js/tierbilder.js) – oder das Emoji, falls es keine Figur gibt */
  function tierBild(tier, klasse, start) {
    if (WS.tierbilder && WS.tierbilder.hat(tier.name)) return WS.tierbilder.svg(tier.name, { klasse, start });
    return `<span class="${klasse}" aria-hidden="true">${tier.emoji}</span>`;
  }

  /** HTML für eine Tierkarte in drei Stufen: Satz → Infos → "Mehr Infos" */
  function tierKarte(tier) {
    const titel = tier.stimmung === 'freut' ? `Perfekt für: ${tier.name}` : `${tier.name} versteckt sich`;
    return `
      <article class="tier-karte tier-${tier.stimmung}">
        <div class="tier-kopf">
          ${tierBild(tier, 'tier-emoji')}
          <h4>${titel}</h4>
        </div>
        <p class="tier-satz">${tier.satz}</p>
        <ul class="tier-infos">${tier.infos.map((i) => `<li>${i}</li>`).join('')}</ul>
        ${mehrInfos(tier)}
      </article>`;
  }

  /** Lieblingswetter in Worten, aus den Bedingungen erzeugt */
  function lieblingswetter(tier) {
    const b = tier.wenn;
    const teile = [];
    if (b.sonne) teile.push('Sonne');
    if (b.regen === true) teile.push('Regen');
    if (b.regen === false) teile.push('trocken');
    if (b.schnee) teile.push('Schnee');
    if (b.temp) {
      const [von, bis] = b.temp;
      teile.push(von <= -30 ? `bis ${bis} °C` : bis >= 45 ? `ab ${von} °C` : `${von} bis ${bis} °C`);
    }
    if (b.wind) teile.push(b.wind[0] >= 20 ? 'viel Wind' : 'wenig Wind');
    return teile.join(', ');
  }

  /** Stufe 3: Steckbrief, Wetter-Trick und weitere Fakten hinter "Mehr Infos" */
  function mehrInfos(tier) {
    const sb = (WS.tierSteckbriefe || {})[tier.name];
    const fakten = tier.mehr || [];
    if (!sb && !fakten.length) return '';
    return `<details class="tier-mehr"><summary>Mehr Infos</summary>
      ${sb ? `<dl class="steckbrief">
        <div><dt>🏠 Wohnt</dt><dd>${sb.wohnt}</dd></div>
        <div><dt>🍽️ Frisst</dt><dd>${sb.frisst}</dd></div>
        <div><dt>📏 Größe</dt><dd>${sb.groesse}</dd></div>
        <div><dt>⏳ Alter</dt><dd>${sb.alter}</dd></div>
      </dl>
      <p class="wetter-trick"><strong>Wetter-Trick:</strong> ${sb.trick}</p>` : ''}
      ${fakten.length ? `<ul>${fakten.map((i) => `<li>${i}</li>`).join('')}</ul>` : ''}
    </details>`;
  }

  /** Quizfrage: Welches Tier freut sich über dieses Wetter? (3 Antworten) */
  function tierQuiz(w) {
    const richtig = passendeTiere(w).freut;
    if (!richtig.length) return null;
    const loesung = richtig[Math.floor(Math.random() * richtig.length)];
    const falsch = WS.tiere
      .filter((t) => t.stimmung === 'freut' && !passt(t, w) && t.name !== loesung.name)
      .sort(() => Math.random() - 0.5)
      .slice(0, 2);
    if (falsch.length < 2) return null;
    return {
      frage: 'Welches Tier freut sich über dieses Wetter?',
      antworten: [loesung, ...falsch].sort(() => Math.random() - 0.5),
      loesung,
    };
  }

  /**
   * Baut ein klickbares Quiz in ein Element.
   * antworten: [{label, richtig}], erklaerung: Text nach der Auflösung
   */
  function quizAnzeigen(element, frage, antworten, erklaerung) {
    element.innerHTML = `
      <p class="quiz-frage">${frage}</p>
      <div class="quiz-antworten">${antworten
        .map((a, i) => `<button type="button" class="knopf quiz-knopf" data-i="${i}">${a.label}</button>`)
        .join('')}</div>
      <p class="quiz-aufloesung" hidden></p>`;
    element.querySelectorAll('.quiz-knopf').forEach((k) => {
      k.addEventListener('click', () => {
        const a = antworten[Number(k.dataset.i)];
        element.querySelectorAll('.quiz-knopf').forEach((x, i) => {
          x.disabled = true;
          if (antworten[i].richtig) x.classList.add('richtig');
        });
        if (!a.richtig) k.classList.add('falsch');
        const p = element.querySelector('.quiz-aufloesung');
        p.hidden = false;
        p.textContent = (a.richtig ? 'Richtig! ' : 'Knapp daneben! ') + erklaerung;
      });
    });
  }

  /** Koffer-Packliste aus einer Wetterlage */
  function koffer(w) {
    const dinge = [];
    if (w.temp <= 5) dinge.push('🧣 Mütze und Schal');
    if (w.temp <= 12) dinge.push('🧥 warme Jacke');
    if (w.temp > 12 && w.temp <= 20) dinge.push('🧶 Pulli');
    if (w.temp > 20) dinge.push('👕 T-Shirt und kurze Hose');
    if (w.regen) dinge.push('☔ Regenschirm und Gummistiefel');
    if (w.sonne && w.temp > 18) dinge.push('🧴 Sonnencreme und Sonnenhut');
    if (w.schnee) dinge.push('🧤 Handschuhe und Schneehose');
    return dinge;
  }

  return { wetterlage, passt, passendeTiere, tierKarte, tierBild, lieblingswetter, tierQuiz, quizAnzeigen, koffer };
})();
