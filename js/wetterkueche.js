/* ==========================================================================
   wetterkueche.js – Der Wetter-Mixer für Kinder als „Wetter-Küche“
     • Zutaten (Sonne, Wasser, Kälte, Wind) in den Zauberkessel geben
       (antippen oder hineinziehen) → daraus entsteht echtes Wetter
     • Lebendige Landschaft: Baum, Teich, Haus, Blumen, Tiere reagieren
     • Wetter-Aufträge mit Sternen und ein Sammelalbum
     • Wetter-Geräusche, im Browser erzeugt (ohne Sounddateien), Ton aus/an
   Braucht: WS.kinder, WS.tiere, WS.visuell, WS.ui
   ========================================================================== */

window.WS = window.WS || {};

WS.wetterkueche = (() => {
  const esc = (t) => WS.ui.esc(t);

  // ========================================================================
  // ZUTATEN UND WETTER-ARTEN
  // ========================================================================
  const ZUTATEN = [
    { id: 'sonne', emoji: '☀️', name: 'Sonne', farbe: '#ffc93c' },
    { id: 'wasser', emoji: '💧', name: 'Wasser', farbe: '#4f9bd9' },
    { id: 'kaelte', emoji: '🧊', name: 'Kälte', farbe: '#bfe3ff' },
    { id: 'wind', emoji: '💨', name: 'Wind', farbe: '#a9c7a0' },
  ];
  const MAX = 3; // jede Zutat höchstens dreimal

  // Wetter-Arten: Himmel (WMO-Code), Temperatur-Spanne, Erklärung, Tipp fürs Album
  const ARTEN = {
    sonnenschein: { emoji: '☀️', name: 'Sonnenschein', code: 0, wolken: 5, temp: [5, 30],
      text: 'Die Sonne wärmt den Boden und der Boden wärmt die Luft. Ohne Wasser entstehen keine Wolken.',
      tipp: 'Nur Sonne – sonst nichts.' },
    hitzewelle: { emoji: '🔥', name: 'Hitzewelle', code: 0, wolken: 0, temp: [31, 38],
      text: 'Ganz viel Sonne und kein Wasser: Es wird richtig heiß. Viel trinken und ab in den Schatten!',
      tipp: 'So viel Sonne, wie in den Kessel passt.' },
    regenbogen: { emoji: '🌈', name: 'Regenbogen', code: 2, wolken: 50, temp: [12, 24],
      text: 'Die Sonne scheint durch die Regentropfen. Jeder Tropfen teilt das weiße Licht in alle Farben auf.',
      tipp: 'Sonne und ein bisschen Wasser – aber kaum Wind.' },
    schauer: { emoji: '🌦️', name: 'Regenschauer', code: 80, wolken: 70, temp: [10, 22],
      text: 'Sonne, etwas Wasser und Wind: Wolken türmen sich schnell auf, es regnet kurz – dann kommt die Sonne zurück.',
      tipp: 'Sonne, ein Tropfen Wasser und viel Wind.' },
    bewoelkt: { emoji: '☁️', name: 'Wolkig-grau', code: 3, wolken: 95, temp: [5, 18],
      text: 'Wasser verdunstet und wird zu Wolken. Für Regen reicht es aber noch nicht.',
      tipp: 'Ein bisschen Wasser und Wind, aber keine Sonne.' },
    regen: { emoji: '🌧️', name: 'Regen', code: 63, wolken: 100, temp: [5, 20],
      text: 'In der Wolke sammeln sich viele Tröpfchen. Werden sie zu schwer, fallen sie als Regen herunter.',
      tipp: 'Viel Wasser!' },
    gewitter: { emoji: '⛈️', name: 'Gewitter', code: 95, wolken: 100, temp: [20, 32],
      text: 'Warme, feuchte Luft steigt blitzschnell nach oben. In der riesigen Wolke reiben Eis und Tropfen aneinander – es blitzt und donnert.',
      tipp: 'Viel Sonne, viel Wasser und Wind.' },
    hagel: { emoji: '🧊', name: 'Hagel', code: 96, wolken: 100, temp: [8, 18],
      text: 'Oben in Gewitterwolken ist es eiskalt. Tropfen frieren zu Eiskugeln und werden immer wieder hochgewirbelt, bis sie schwer genug sind.',
      tipp: 'Sonne, viel Wasser, Wind – und ein bisschen Kälte.' },
    nebel: { emoji: '🌫️', name: 'Nebel', code: 45, wolken: 100, temp: [3, 12],
      text: 'Nebel ist eine Wolke, die auf dem Boden liegt. Ohne Wind und Sonne bleibt das Wasser in der Luft hängen.',
      tipp: 'Nur Wasser. Kein Wind, keine Sonne.' },
    raureif: { emoji: '✨', name: 'Raureif', code: 48, wolken: 100, temp: [-6, -2],
      text: 'Nebel bei Frost: Die winzigen Tröpfchen frieren an Ästen und Gräsern fest. Alles glitzert weiß.',
      tipp: 'Wasser und ein bisschen Kälte – ganz ohne Wind.' },
    schneeregen: { emoji: '🌨️', name: 'Schneeregen', code: 63, wolken: 100, temp: [0, 3],
      text: 'Nicht ganz kalt genug: Die Schneeflocken tauen beim Fallen halb auf. Matschig!',
      tipp: 'Wasser, Wind und nur ein bisschen Kälte.' },
    schnee: { emoji: '❄️', name: 'Schnee', code: 73, wolken: 100, temp: [-10, 0],
      text: 'Ist es kalt genug, frieren die Tröpfchen in der Wolke zu Eiskristallen. Jede Schneeflocke hat sechs Arme.',
      tipp: 'Viel Kälte und etwas Wasser.' },
    schneesturm: { emoji: '🌬️', name: 'Schneesturm', code: 75, wolken: 100, temp: [-12, -2],
      text: 'Schnee und starker Wind zusammen: Die Flocken fliegen waagerecht, man sieht kaum noch etwas.',
      tipp: 'Kälte, Wasser – und viel Wind.' },
    frost: { emoji: '⛸️', name: 'Klirrender Frost', code: 0, wolken: 0, temp: [-15, -3],
      text: 'Kalt und trocken: Der Himmel ist klar, Teiche frieren zu. Ideal zum Schlittschuhlaufen.',
      tipp: 'Viel Kälte, kein Wasser.' },
    sturm: { emoji: '🌪️', name: 'Sturm', code: 3, wolken: 80, temp: [-5, 25],
      text: 'Wind ist Luft, die sich bewegt. Bei Sturm rast sie so schnell, dass sich die Bäume biegen.',
      tipp: 'So viel Wind, wie in den Kessel passt.' },
    windig: { emoji: '🪁', name: 'Windiger Tag', code: 2, wolken: 50, temp: [5, 22],
      text: 'Ein bisschen Wind – genau richtig, um einen Drachen steigen zu lassen.',
      tipp: 'Nur etwas Wind.' },
    kuehl: { emoji: '🍂', name: 'Kühler Tag', code: 3, wolken: 80, temp: [2, 9],
      text: 'Etwas Kälte und keine Sonne: Die Luft ist frisch. Jacke an!',
      tipp: 'Nur ein bisschen Kälte.' },
  };
  const REIHENFOLGE = Object.keys(ARTEN);

  /** Welches Wetter entsteht aus diesen Zutaten? (Reihenfolge der Regeln ist wichtig) */
  function wetterArt({ sonne: s, wasser: w, kaelte: k, wind: l }) {
    if (s + w + k + l === 0) return null;
    if (w >= 2 && s >= 2 && l >= 1 && k === 0) return 'gewitter';
    if (w >= 2 && s >= 1 && k >= 1 && l >= 1) return 'hagel';
    if (k >= 2 && w >= 1 && l >= 2) return 'schneesturm';
    if (k >= 2 && w >= 1) return 'schnee';
    if (k === 1 && w >= 1 && s === 0 && l === 0) return 'raureif';
    if (w >= 1 && s === 0 && l === 0 && k === 0) return 'nebel';
    if (k === 1 && w >= 1) return 'schneeregen';
    if (s >= 1 && w >= 1 && l <= 1) return 'regenbogen';
    if (w >= 2) return 'regen';
    if (w === 1) return s >= 1 ? 'schauer' : 'bewoelkt';
    // ab hier: kein Wasser
    if (l === 3) return 'sturm';
    if (k >= 2) return 'frost';
    if (s === 3 && k === 0) return 'hitzewelle';
    if (s >= 1) return 'sonnenschein';
    if (l >= 1) return 'windig';
    return 'kuehl';
  }

  /** Aus Zutaten + Wetter-Art: Zahlen für Tiere, Koffer und Landschaft */
  function zustand(z) {
    const art = wetterArt(z);
    const a = art ? ARTEN[art] : null;
    let temp = 14 + 7 * z.sonne - 9 * z.kaelte - (z.wasser >= 2 ? 2 : 0);
    if (a) temp = Math.min(a.temp[1], Math.max(a.temp[0], temp));
    const regen = ['regen', 'schauer', 'gewitter', 'hagel', 'regenbogen', 'schneeregen'].includes(art);
    const schnee = ['schnee', 'schneesturm', 'schneeregen'].includes(art);
    return {
      art, temp: Math.round(temp),
      wind: [4, 18, 38, 70][z.wind],
      regen, schnee,
      sonne: ['sonnenschein', 'hitzewelle', 'regenbogen', 'frost', 'windig'].includes(art) && z.sonne + (art === 'frost' ? 1 : 0) >= 1,
      zutaten: { ...z },
    };
  }

  // ========================================================================
  // AUFTRÄGE
  // ========================================================================
  const hatTier = (t, name) => t.freut.some((x) => x.name === name);
  const AUFTRAEGE = [
    { id: 'regenbogen', text: 'Zaubere einen Regenbogen! 🌈', pruef: (s) => s.art === 'regenbogen' },
    { id: 'drachen', text: 'Lass den Drachen steigen! 🪁 Dafür braucht es Wind – aber keinen Regen.', pruef: (s) => s.zutaten.wind >= 1 && s.zutaten.wind <= 2 && !s.regen && !s.schnee },
    { id: 'frosch', text: 'Der Frosch 🐸 möchte im Regen hüpfen – aber bitte nicht zu kalt.', pruef: (s, t) => hatTier(t, 'Frosch') },
    { id: 'schneemann', text: 'Bau einen Schneemann! ⛄ Dafür brauchst du Schnee.', pruef: (s) => s.schnee && s.art !== 'schneeregen' },
    { id: 'teich', text: 'Der Teich soll zufrieren, damit man Schlittschuh laufen kann. ⛸️', pruef: (s) => s.temp < 0 },
    { id: 'salamander', text: 'Der Feuersalamander 🦎 möchte im Regen spazieren gehen.', pruef: (s, t) => hatTier(t, 'Feuersalamander') },
    { id: 'nebel', text: 'Mach Nebel – so dicht wie Milch! 🥛', pruef: (s) => s.art === 'nebel' },
    { id: 'gewitter', text: 'Lass es blitzen und donnern! ⚡', pruef: (s) => s.art === 'gewitter' },
    { id: 'pinguin', text: 'Mach Wetter, bei dem der Pinguin 🐧 jubelt.', pruef: (s, t) => hatTier(t, 'Pinguin') },
    { id: 'hagel', text: 'Lass Eiskugeln vom Himmel fallen! 🧊', pruef: (s) => s.art === 'hagel' },
    { id: 'raureif', text: 'Lass den Baum weiß glitzern – ganz ohne Schnee. ✨', pruef: (s) => s.art === 'raureif' },
    { id: 'verstecken', text: 'Mach so ein Wetter, dass sich mindestens 5 Tiere verstecken. 🏠', pruef: (s, t) => t.versteckt.length >= 5 },
  ];

  // ---- Speichern (nur im Browser, keine persönlichen Daten) ----
  const lesen = (k, ersatz) => { try { return JSON.parse(localStorage.getItem(k)) ?? ersatz; } catch { return ersatz; } };
  const schreiben = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* voll/gesperrt: egal */ } };

  // ========================================================================
  // WETTER-GERÄUSCHE (Web Audio, alles im Browser erzeugt)
  // ========================================================================
  const klang = {
    ctx: null, an: false, aktiv: false, art: null, wind: 0, timer: [],

    starten() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      const ctx = (this.ctx = new AC());
      this.haupt = ctx.createGain();
      this.haupt.gain.value = 0.7;
      this.haupt.connect(ctx.destination);
      // 2 Sekunden Rauschen als Grundstoff für Regen und Wind
      const puffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = puffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      this.rauschen = puffer;
      const schleife = () => { const q = ctx.createBufferSource(); q.buffer = puffer; q.loop = true; q.start(); return q; };
      // Regen: hohes Rauschen
      this.regen = ctx.createGain(); this.regen.gain.value = 0;
      const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 900;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7000;
      schleife().connect(hp); hp.connect(lp); lp.connect(this.regen); this.regen.connect(this.haupt);
      // Wind: Rauschen durch einen Filter, dessen Tonhöhe langsam schwankt (Heulen)
      this.windGain = ctx.createGain(); this.windGain.gain.value = 0;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 450; bp.Q.value = 1.4;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.17;
      const lfoTiefe = ctx.createGain(); lfoTiefe.gain.value = 220;
      lfo.connect(lfoTiefe); lfoTiefe.connect(bp.frequency); lfo.start();
      schleife().connect(bp); bp.connect(this.windGain); this.windGain.connect(this.haupt);
    },

    /** Ton an/aus (muss durch einen Klick ausgelöst werden – so wollen es die Browser) */
    umschalten() {
      this.an = !this.an;
      if (this.an) { this.starten(); this.ctx?.resume(); }
      this.anwenden();
      return this.an;
    },

    /** Sichtbar/unsichtbar: bei verstecktem Mixer stumm (spart Akku) */
    sichtbar(ja) { this.aktiv = ja; this.anwenden(); },

    setzen(art, wind) { this.art = art; this.wind = wind; this.anwenden(); },

    anwenden() {
      this.timer.forEach(clearTimeout);
      this.timer = [];
      if (!this.ctx) return;
      const laut = this.an && this.aktiv;
      if (!laut) { this.ctx.suspend(); return; }
      this.ctx.resume();
      const t = this.ctx.currentTime;
      const regen = { regen: 0.13, schauer: 0.08, gewitter: 0.17, hagel: 0.08, regenbogen: 0.03, schneeregen: 0.07 }[this.art] || 0;
      this.regen.gain.setTargetAtTime(regen, t, 0.4);
      const schneeLeise = ['schnee', 'schneesturm'].includes(this.art) ? 0.8 : 1;
      this.windGain.gain.setTargetAtTime([0, 0.03, 0.07, 0.13][this.wind] * schneeLeise, t, 0.5);
      if (['gewitter', 'hagel'].includes(this.art)) this.wiederholen(() => this.donner(), 3500, 8000);
      if (this.art === 'hagel') this.wiederholen(() => this.hagelkorn(), 50, 160);
      if (['sonnenschein', 'regenbogen', 'windig'].includes(this.art)) this.wiederholen(() => this.vogel(), 1800, 4500);
    },

    wiederholen(fn, min, max) {
      const los = () => { fn(); this.timer.push(setTimeout(los, min + Math.random() * (max - min))); };
      this.timer.push(setTimeout(los, min * Math.random()));
    },

    /** Kurzer Rausch-Stoß durch einen Filter (für Donner, Hagel) */
    stoss(dauer, filterArt, frequenz, lautstaerke, anstieg = 0.01) {
      const ctx = this.ctx;
      const q = ctx.createBufferSource(); q.buffer = this.rauschen;
      const f = ctx.createBiquadFilter(); f.type = filterArt; f.frequency.value = frequenz;
      const g = ctx.createGain(); const t = ctx.currentTime;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(lautstaerke, t + anstieg);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
      q.connect(f); f.connect(g); g.connect(this.haupt);
      q.start(t, Math.random()); q.stop(t + dauer + 0.05);
    },
    donner() { this.stoss(3.2, 'lowpass', 160, 0.9, 0.12); this.stoss(0.35, 'bandpass', 900, 0.12); },
    hagelkorn() { this.stoss(0.03, 'highpass', 3500, 0.06, 0.002); },

    /** Ton mit Tonhöhen-Verlauf (für Vogel, Blubb, Jubel) */
    ton(art, von, bis, start, dauer, lautstaerke) {
      if (!this.ctx || !this.an) return;
      const ctx = this.ctx;
      const o = ctx.createOscillator(); o.type = art;
      const g = ctx.createGain(); const t = ctx.currentTime + start;
      o.frequency.setValueAtTime(von, t);
      o.frequency.exponentialRampToValueAtTime(bis, t + dauer);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(lautstaerke, t + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dauer);
      o.connect(g); g.connect(this.haupt); o.start(t); o.stop(t + dauer + 0.02);
    },
    vogel() {
      const basis = 2600 + Math.random() * 900;
      for (let i = 0; i < 3; i++) this.ton('sine', basis, basis * 1.35, i * 0.13, 0.09, 0.035);
    },
    blubb() { this.ton('sine', 180, 520, 0, 0.14, 0.25); this.ton('sine', 260, 640, 0.11, 0.12, 0.18); },
    jubel() { [523, 659, 784, 1047].forEach((f, i) => this.ton('triangle', f, f, i * 0.11, 0.28, 0.18)); },
  };

  // ========================================================================
  // LANDSCHAFT (SVG, absolute Koordinaten in viewBox 0 0 400 140)
  // ========================================================================
  const LANDSCHAFT = `
    <svg class="landschaft" viewBox="0 0 400 140" preserveAspectRatio="xMidYMax slice" aria-hidden="false" role="group" aria-label="Landschaft">
      <path class="huegel hinten" d="M0 72 Q 90 46 180 64 T 400 56 V140 H0Z"/>
      <path class="huegel vorne" d="M0 98 Q 120 76 230 92 T 400 88 V140 H0Z"/>
      <g class="pfuetzen">
        <ellipse cx="148" cy="124" rx="20" ry="3.5"/><ellipse cx="362" cy="131" rx="15" ry="3"/><ellipse cx="40" cy="132" rx="12" ry="2.5"/>
      </g>
      <g class="teich">
        <ellipse class="wasser" cx="312" cy="110" rx="44" ry="9.5"/>
        <ellipse class="glanz" cx="300" cy="107.5" rx="18" ry="2"/>
        <g class="wellen">
          <ellipse cx="296" cy="110" rx="5" ry="1.4"/><ellipse cx="326" cy="112" rx="5" ry="1.4"/><ellipse cx="312" cy="107" rx="5" ry="1.4"/>
        </g>
      </g>
      <g class="baum">
        <path class="stamm" d="M58 104 L60 62 L66 62 L68 104 Z"/>
        <g class="krone">
          <path class="aeste" d="M63 66 L50 46 M63 70 L78 48 M63 60 L62 34 M56 54 L46 50 M72 56 L82 54"/>
          <g class="laub">
            <circle cx="63" cy="42" r="20"/><circle cx="48" cy="54" r="14"/><circle cx="78" cy="54" r="14"/><circle cx="63" cy="58" r="13"/>
          </g>
          <g class="raureif-glitzer"><circle cx="50" cy="46" r="1.6"/><circle cx="78" cy="49" r="1.6"/><circle cx="62" cy="35" r="1.6"/><circle cx="46" cy="51" r="1.2"/><circle cx="82" cy="54" r="1.2"/></g>
          <path class="schneehaube" d="M44 36 Q63 14 82 36 Q63 30 44 36Z"/>
        </g>
      </g>
      <g class="haus">
        <rect class="schornstein" x="216" y="50" width="7" height="16"/>
        <g class="rauch"><circle cx="219.5" cy="46" r="4"/><circle cx="219.5" cy="46" r="3.4"/><circle cx="219.5" cy="46" r="2.8"/></g>
        <rect class="wand" x="184" y="66" width="46" height="32"/>
        <path class="dach" d="M178 68 L207 46 L236 68 Z"/>
        <path class="schneedach" d="M180 66 L207 46.5 L234 66 L230 68 L207 51 L184 68Z"/>
        <rect class="fenster" x="190" y="73" width="16" height="13" rx="1.5"/>
        <rect class="tuer" x="213" y="78" width="11" height="20" rx="1.5"/>
      </g>
      <g class="blumen">
        <g><line x1="120" y1="104" x2="120" y2="94"/><circle class="bluete" cx="120" cy="92" r="3.2" style="--f:#e86a92"/></g>
        <g><line x1="130" y1="106" x2="130" y2="97"/><circle class="bluete" cx="130" cy="95" r="3.2" style="--f:#ffd23f"/></g>
        <g><line x1="141" y1="103" x2="141" y2="93"/><circle class="bluete" cx="141" cy="91" r="3.2" style="--f:#9b7be0"/></g>
        <g><line x1="262" y1="104" x2="262" y2="95"/><circle class="bluete" cx="262" cy="93" r="3" style="--f:#ff8a4c"/></g>
        <g><line x1="272" y1="102" x2="272" y2="93"/><circle class="bluete" cx="272" cy="91" r="3" style="--f:#e86a92"/></g>
      </g>
      <g class="schneemann">
        <circle cx="248" cy="117" r="11"/><circle cx="248" cy="100" r="8"/><circle cx="248" cy="87" r="6"/>
        <rect class="hut" x="242" y="76" width="12" height="7"/><rect class="hut" x="239" y="82" width="18" height="2"/>
        <path class="schal" d="M241 92 Q248 96 255 92 L256 95 Q248 99 240 95Z"/>
      </g>
      <g class="tiere-freut"></g>
      <g class="tiere-versteckt"></g>
    </svg>`;

  // Plätze für Tiere, die sich freuen (auf dem Boden) – x, y
  const PLAETZE = [[96, 118], [170, 120], [282, 124], [350, 120], [22, 122], [228, 128]];

  // ========================================================================
  // AUFBAU
  // ========================================================================
  function bauen(el, start) {
    if (!el || el.dataset.fertig) return;
    el.dataset.fertig = '1';

    // Startmischung = Wetter draußen, grob übersetzt
    const zutaten = start ? {
      sonne: start.sonne ? (start.temp > 25 ? 3 : 2) : 0,
      wasser: start.schnee ? 1 : start.regen ? 2 : 0,
      kaelte: start.temp < -2 ? 3 : start.temp < 3 ? 2 : start.temp < 8 ? 1 : 0,
      wind: start.wind >= 50 ? 3 : start.wind >= 30 ? 2 : start.wind >= 15 ? 1 : 0,
    } : { sonne: 1, wasser: 0, kaelte: 0, wind: 0 };

    let album = lesen('ws-kueche-album', []);
    let erledigt = lesen('ws-kueche-auftraege', []);
    let mitgemacht = false; // Aufträge erst nach der ersten eigenen Zutat prüfen
    let letzteArt = undefined;

    el.innerHTML = `
      <h3 class="spiel-titel">🧪 Wetter-Küche: Koch dir dein Wetter!</h3>
      <p class="kueche-anleitung">Tippe auf eine Zutat oder zieh sie in den Zauberkessel. Was für ein Wetter entsteht?</p>
      <div class="szene" id="wk-szene">
        <div class="himmel szene-himmel" id="wk-himmel" aria-hidden="true"></div>
        <span class="drachen" aria-hidden="true">🪁</span>
        <div class="flimmern" aria-hidden="true"></div>
        ${LANDSCHAFT}
        <p class="szene-werte" id="wk-werte" aria-live="polite"></p>
      </div>
      <div class="kueche">
        <div class="zutaten" role="group" aria-label="Zutaten">
          ${ZUTATEN.map((z) => `
            <div class="zutat" data-zutat="${z.id}" style="--zf:${z.farbe}">
              <button type="button" class="zutat-knopf" data-zutat="${z.id}" aria-label="${z.name} in den Kessel geben">
                <span class="zutat-emoji" aria-hidden="true">${z.emoji}</span><span>${z.name}</span>
              </button>
              <span class="zutat-menge" aria-hidden="true"><i></i><i></i><i></i></span>
              <button type="button" class="zutat-weg" data-zutat="${z.id}" aria-label="Eine Portion ${z.name} herausnehmen">−</button>
            </div>`).join('')}
        </div>
        <div class="kessel-bereich">
          <div class="kessel" id="wk-kessel">
            <div class="dampf" id="wk-dampf" aria-hidden="true"></div>
            <div class="blasen" aria-hidden="true">${'<i></i>'.repeat(7)}</div>
            <svg viewBox="0 0 160 118" aria-hidden="true">
              <path class="fuss" d="M38 100 L30 116 M122 100 L130 116"/>
              <path class="topf" d="M14 40 Q 12 108 80 108 Q 148 108 146 40 Z"/>
              <ellipse class="bruehe" cx="80" cy="40" rx="62" ry="11"/>
              <ellipse class="rand" cx="80" cy="40" rx="66" ry="12.5"/>
            </svg>
            <div class="kessel-inhalt" id="wk-inhalt" aria-live="polite"></div>
          </div>
          <div class="kessel-knoepfe">
            <button type="button" class="leise-knopf" id="wk-leeren">🔄 Ausschütten</button>
            <button type="button" class="leise-knopf" id="wk-ton" aria-pressed="false">🔇 Ton aus</button>
          </div>
        </div>
      </div>
      <div class="kueche-ergebnis" id="wk-ergebnis" aria-live="polite"></div>
      <div class="auftrag" id="wk-auftrag"></div>
      <details class="album" id="wk-album"><summary></summary><div class="album-raster"></div><p class="album-tipp" aria-live="polite"></p></details>
      <div class="kueche-koffer" id="wk-koffer"></div>`;

    const $ = (s) => el.querySelector(s);
    const szene = $('#wk-szene');
    const svg = szene.querySelector('.landschaft');
    const kessel = $('#wk-kessel');
    // Schmale Bildschirme: ganze Landschaft zeigen (sonst fehlt der Baum),
    // breite: Landschaft füllt die ganze Breite (oben wird etwas abgeschnitten)
    if ('ResizeObserver' in window) {
      new ResizeObserver(([e]) => {
        const r = e.contentRect;
        svg.setAttribute('preserveAspectRatio', r.width / r.height < 400 / 140 ? 'xMidYMax meet' : 'xMidYMax slice');
      }).observe(svg);
    }

    // ---------------------------------------------------------------- Anzeige
    function zeigen(neueZutat) {
      const s = zustand(zutaten);
      const a = s.art ? ARTEN[s.art] : null;
      const tiere = WS.kinder.passendeTiere({ temp: s.temp, wind: s.wind, regen: s.regen, schnee: s.schnee, sonne: s.sonne });

      // Zutaten-Mengen
      el.querySelectorAll('.zutat').forEach((d) => {
        const n = zutaten[d.dataset.zutat];
        d.querySelectorAll('.zutat-menge i').forEach((p, i) => p.classList.toggle('voll', i < n));
        d.querySelector('.zutat-weg').disabled = n === 0;
        d.querySelector('.zutat-knopf').classList.toggle('am-limit', n >= MAX);
      });

      // Kessel: Farbe der Brühe = Mischung der Zutaten, Blubbern nach Menge
      const summe = zutaten.sonne + zutaten.wasser + zutaten.kaelte + zutaten.wind;
      kessel.style.setProperty('--bruehe', mischfarbe());
      kessel.dataset.menge = Math.min(4, Math.ceil(summe / 3));
      $('#wk-inhalt').textContent = summe
        ? ZUTATEN.filter((z) => zutaten[z.id]).map((z) => z.emoji.repeat(zutaten[z.id])).join(' + ')
        : 'Der Kessel ist leer.';

      // Himmel + Landschaft
      landschaft(s, a, tiere);

      // Ergebnis
      const neu = s.art && !album.includes(s.art);
      if (neu && mitgemacht) { album.push(s.art); schreiben('ws-kueche-album', album); }
      $('#wk-ergebnis').innerHTML = a ? `
        <span class="ergebnis-emoji" aria-hidden="true">${a.emoji}</span>
        <div>
          <h4>${esc(a.name)}${neu && mitgemacht ? ' <span class="neu-marke">Neu entdeckt!</span>' : ''}</h4>
          <p>${esc(a.text)}</p>
        </div>` : '<p>Wirf eine Zutat in den Kessel, dann geht es los! 🪄</p>';
      if (s.art !== letzteArt && a && neueZutat) dampfPuff(a.emoji);
      letzteArt = s.art;

      $('#wk-werte').textContent = a ? `🌡️ ${s.temp} °C · 💨 ${s.wind} km/h` : '';
      klang.setzen(s.art, zutaten.wind);

      // Koffer
      const koffer = WS.kinder.koffer({ temp: s.temp, regen: s.regen, schnee: s.schnee, sonne: s.sonne });
      $('#wk-koffer').innerHTML = a && koffer.length
        ? `<h4>🧳 Das packst du ein</h4><ul>${koffer.map((d) => `<li>${d}</li>`).join('')}</ul>` : '';

      albumZeigen();
      auftragPruefen(s, tiere);
    }

    function mischfarbe() {
      const summe = zutaten.sonne + zutaten.wasser + zutaten.kaelte + zutaten.wind;
      if (!summe) return '#5b4a6b';
      const rgb = [0, 0, 0];
      ZUTATEN.forEach((z) => {
        const f = [1, 3, 5].map((i) => parseInt(z.farbe.slice(i, i + 2), 16));
        rgb.forEach((_, i) => (rgb[i] += (f[i] * zutaten[z.id]) / summe));
      });
      return `rgb(${rgb.map(Math.round).join(',')})`;
    }

    /** Himmel, Boden, Baum, Teich, Tiere … an das Wetter anpassen */
    function landschaft(s, a, tiere) {
      const himmelEl = $('#wk-himmel');
      WS.visuell.himmel(himmelEl, { weather_code: a ? a.code : 2, cloud_cover: a ? a.wolken : 30, is_day: 1 });
      // Extras, die es im normalen Himmel nicht gibt
      let extra = '';
      if (s.art === 'regenbogen') extra += '<div class="regenbogen"></div>' + regenTropfen(10, 'tropfen');
      if (s.art === 'schneeregen') extra += regenTropfen(14, 'flocke');
      if (s.art === 'hagel') extra += regenTropfen(26, 'hagelkorn');
      if (s.art === 'schneesturm') extra += regenTropfen(20, 'flocke quer');
      if (extra) himmelEl.insertAdjacentHTML('beforeend', `<div class="teilchen">${extra}</div>`);

      const k = szene.classList;
      [...k].filter((x) => /^(art-|wind-|boden-)/.test(x)).forEach((x) => k.remove(x));
      k.add('art-' + (s.art || 'leer'), 'wind-' + zutaten.wind);
      const boden = s.schnee && s.art !== 'schneeregen' ? 'schnee'
        : ['raureif', 'frost'].includes(s.art) ? 'frost'
        : s.art === 'hitzewelle' ? 'hitze'
        : s.regen || s.art === 'nebel' ? 'nass' : 'gruen';
      k.add('boden-' + boden);
      k.toggle('gefroren', s.temp < 0);
      k.toggle('kahl', zutaten.kaelte >= 2 || s.temp < 0);
      k.toggle('blueht', s.sonne && s.temp > 8 && !s.schnee);
      k.toggle('rauch', s.temp < 10);
      k.toggle('drachen-an', zutaten.wind >= 1 && zutaten.wind <= 2 && !s.regen && !s.schnee && !!s.art);
      k.toggle('schneemann-an', boden === 'schnee');
      szene.style.setProperty('--schwanken', [0.6, 2.5, 6, 11][zutaten.wind] + 'deg');
      szene.style.setProperty('--schwank-dauer', [5, 3.2, 1.8, 0.9][zutaten.wind] + 's');

      // Tiere: wer sich freut, steht in der Landschaft; wer sich versteckt, schaut aus dem Haus
      const tierKnopf = (t, x, y, klasse) => `
        <g class="tier ${klasse}" role="button" tabindex="0" data-name="${esc(t.name)}" aria-label="${esc(t.name)} – mehr erfahren">
          ${tierFigur(t, x, y, klasse === 'versteckt' ? 9 : 22)}
        </g>`;
      const freut = einmal(tiere.freut).slice(0, PLAETZE.length);
      svg.querySelector('.tiere-freut').innerHTML = freut.map((t, i) => tierKnopf(t, PLAETZE[i][0], PLAETZE[i][1], 'freut')).join('');
      const versteckt = einmal(tiere.versteckt).slice(0, 3);
      svg.querySelector('.tiere-versteckt').innerHTML = versteckt.map((t, i) => tierKnopf(t, 194 + i * 6, 84 - (i % 2) * 2, 'versteckt')).join('');
      svg.querySelector('.fenster').classList.toggle('besetzt', versteckt.length > 0);
    }

    /* Bewegte Figur aus js/tierbilder.js; x/y = Fußpunkt, g = Größe.
       Flieger sind oben am Himmel, die Möwe fliegt quer durchs Bild,
       die Spinne hängt an ihrem Faden von oben herab. */
    const FLUG = { Biene: 'flug-schwirren', Schmetterling: 'flug-gaukeln', Fledermaus: 'flug-zickzack', 'Möwe': 'flug-quer' };
    function tierFigur(t, x, y, g) {
      if (!WS.tierbilder || !WS.tierbilder.hat(t.name)) return `<text x="${x}" y="${y}" text-anchor="middle">${t.emoji}</text>`;
      if (g < 15) return `<g class="tier-figur">${WS.tierbilder.svg(t.name, { x: x - g / 2, y: y - g, breite: g })}</g>`;
      if (t.name === 'Spinne') return `<g class="tier-figur">${WS.tierbilder.svg(t.name, { x: x - g / 2, y: 2, breite: g })}</g>`;
      const flug = FLUG[t.name];
      if (flug === 'flug-quer') {
        const v = -Math.random() * 16;
        return `<g class="${flug}" style="animation-delay:${v.toFixed(2)}s"><g class="tier-figur">${WS.tierbilder.svg(t.name, { x: 200 - g / 2, y: 22, breite: g, v })}</g></g>`;
      }
      const hoehe = flug ? 46 : 0;
      const figur = `<g class="tier-figur">${WS.tierbilder.svg(t.name, { x: x - g / 2, y: y - hoehe - g * 0.94, breite: g })}</g>`;
      return flug ? `<g class="${flug}" style="animation-delay:${(-Math.random() * 8).toFixed(2)}s">${figur}</g>` : figur;
    }

    const einmal = (liste) => liste.filter((t, i) => liste.findIndex((x) => x.name === t.name) === i);
    function regenTropfen(n, klasse) {
      let html = '';
      for (let i = 0; i < n; i++) {
        const dauer = klasse.startsWith('flocke') ? 2 + Math.random() * 2.5 : klasse === 'hagelkorn' ? 0.45 + Math.random() * 0.3 : 0.7 + Math.random() * 0.4;
        html += `<i class="${klasse}" style="left:${Math.random() * 100}%;--y:${Math.round(20 + Math.random() * 140)}px;animation-duration:${dauer.toFixed(2)}s;animation-delay:${(-Math.random() * dauer).toFixed(2)}s"></i>`;
      }
      return html;
    }

    function dampfPuff(emoji) {
      const d = $('#wk-dampf');
      d.textContent = emoji;
      d.classList.remove('los');
      void d.offsetWidth; // Animation neu starten
      d.classList.add('los');
    }

    // ---------------------------------------------------------------- Album
    function albumZeigen() {
      const alb = $('#wk-album');
      alb.querySelector('summary').textContent = `📖 Sammelalbum: ${album.length} von ${REIHENFOLGE.length} Wetter entdeckt`;
      alb.querySelector('.album-raster').innerHTML = REIHENFOLGE.map((id) => {
        const a = ARTEN[id];
        return album.includes(id)
          ? `<button type="button" class="album-feld entdeckt" data-art="${id}"><span aria-hidden="true">${a.emoji}</span>${esc(a.name)}</button>`
          : `<button type="button" class="album-feld" data-art="${id}" aria-label="Noch nicht entdeckt – Tipp anzeigen"><span aria-hidden="true">❓</span>???</button>`;
      }).join('');
    }
    $('#wk-album').addEventListener('click', (e) => {
      const f = e.target.closest('.album-feld');
      if (!f) return;
      const a = ARTEN[f.dataset.art];
      $('#wk-album .album-tipp').textContent = album.includes(f.dataset.art)
        ? `${a.emoji} ${a.name}: ${a.tipp}`
        : `💡 Tipp: ${a.tipp}`;
    });

    // ---------------------------------------------------------------- Aufträge
    let feiern = false;
    function auftragZeigen() {
      const box = $('#wk-auftrag');
      const offen = AUFTRAEGE.filter((x) => !erledigt.includes(x.id));
      const sterne = `<span class="sterne-zahl" aria-label="${erledigt.length} von ${AUFTRAEGE.length} Sternen">${'⭐'.repeat(erledigt.length)}${'☆'.repeat(AUFTRAEGE.length - erledigt.length)}</span>`;
      if (!offen.length) {
        box.innerHTML = `<h4>🏆 Alle Aufträge geschafft!</h4><p>Du bist jetzt Wetter-Profi. ${sterne}</p>
          <button type="button" class="leise-knopf" id="wk-neustart">Nochmal von vorn</button>`;
        return;
      }
      box.innerHTML = `<h4>📜 Auftrag ${erledigt.length + 1} von ${AUFTRAEGE.length}</h4>
        <p class="auftrag-text">${offen[0].text}</p>
        <div class="auftrag-fuss">${sterne}<button type="button" class="leise-knopf" id="wk-weiter">Anderer Auftrag</button></div>`;
    }
    function auftragPruefen(s, tiere) {
      if (!mitgemacht || feiern) return;
      const offen = AUFTRAEGE.filter((x) => !erledigt.includes(x.id));
      if (!offen.length || !offen[0].pruef(s, tiere)) return;
      erledigt.push(offen[0].id);
      schreiben('ws-kueche-auftraege', erledigt);
      feiern = true;
      klang.jubel();
      const box = $('#wk-auftrag');
      box.classList.add('geschafft');
      box.innerHTML = `<h4>🎉 Geschafft! Du bekommst einen Stern ⭐</h4><p class="auftrag-text">${offen[0].text}</p>`;
      konfetti();
      setTimeout(() => { feiern = false; box.classList.remove('geschafft'); auftragZeigen(); }, 2600);
    }
    $('#wk-auftrag').addEventListener('click', (e) => {
      if (e.target.id === 'wk-weiter') {
        // Auftrag ans Ende der Liste schieben
        const offen = AUFTRAEGE.filter((x) => !erledigt.includes(x.id));
        const i = AUFTRAEGE.indexOf(offen[0]);
        AUFTRAEGE.push(AUFTRAEGE.splice(i, 1)[0]);
        auftragZeigen();
      }
      if (e.target.id === 'wk-neustart') {
        erledigt = [];
        schreiben('ws-kueche-auftraege', erledigt);
        auftragZeigen();
      }
    });
    function konfetti() {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      const box = $('#wk-auftrag');
      const farben = ['#ffd23f', '#e86a92', '#4f9bd9', '#7cbf6b', '#9b7be0'];
      for (let i = 0; i < 24; i++) {
        const t = document.createElement('i');
        t.className = 'konfetti';
        t.style.setProperty('--x', `${(Math.random() - 0.5) * 260}px`);
        t.style.setProperty('--y', `${-60 - Math.random() * 90}px`);
        t.style.setProperty('--d', `${Math.random() * 360}deg`);
        t.style.background = farben[i % farben.length];
        t.style.left = `${30 + Math.random() * 40}%`;
        box.appendChild(t);
        setTimeout(() => t.remove(), 1400);
      }
    }

    // ---------------------------------------------------------------- Zutaten
    function hinzufuegen(id, vonEl) {
      if (zutaten[id] >= MAX) {
        const z = el.querySelector(`.zutat[data-zutat="${id}"]`);
        z.classList.remove('wackeln'); void z.offsetWidth; z.classList.add('wackeln');
        return;
      }
      zutaten[id]++;
      mitgemacht = true;
      klang.blubb();
      if (vonEl) flug(ZUTATEN.find((z) => z.id === id).emoji, vonEl);
      kessel.classList.remove('platsch'); void kessel.offsetWidth; kessel.classList.add('platsch');
      zeigen(true);
    }
    /** Emoji fliegt vom Knopf in den Kessel */
    function flug(emoji, vonEl) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !vonEl.animate) return;
      const a = vonEl.getBoundingClientRect();
      const b = kessel.getBoundingClientRect();
      const f = document.createElement('span');
      f.className = 'flug-emoji';
      f.textContent = emoji;
      document.body.appendChild(f);
      const x0 = a.left + a.width / 2, y0 = a.top + a.height / 2;
      const x1 = b.left + b.width / 2, y1 = b.top + b.height * 0.32;
      f.animate([
        { transform: `translate(${x0}px, ${y0}px) scale(1)` },
        { transform: `translate(${(x0 + x1) / 2}px, ${Math.min(y0, y1) - 60}px) scale(1.3)`, offset: 0.5 },
        { transform: `translate(${x1}px, ${y1}px) scale(.4)`, opacity: 0.2 },
      ], { duration: 520, easing: 'ease-in' }).onfinish = () => f.remove();
    }

    // Antippen
    el.querySelectorAll('.zutat-knopf').forEach((b) => b.addEventListener('click', (e) => {
      if (ziehen.unterdruecken) { ziehen.unterdruecken = false; return; }
      hinzufuegen(b.dataset.zutat, b);
      e.preventDefault();
    }));
    el.querySelectorAll('.zutat-weg').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.zutat;
      if (zutaten[id] > 0) { zutaten[id]--; mitgemacht = true; zeigen(true); }
    }));
    $('#wk-leeren').addEventListener('click', () => {
      ZUTATEN.forEach((z) => (zutaten[z.id] = 0));
      mitgemacht = true;
      zeigen(false);
    });

    // Hineinziehen (Maus, Finger, Stift)
    const ziehen = { aktiv: null, geist: null, unterdruecken: false };
    el.querySelectorAll('.zutat-knopf').forEach((b) => {
      b.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        ziehen.aktiv = { id: b.dataset.zutat, x: e.clientX, y: e.clientY, b, los: false, pid: e.pointerId };
      });
    });
    document.addEventListener('pointermove', (e) => {
      const z = ziehen.aktiv;
      if (!z || e.pointerId !== z.pid) return;
      if (!z.los && Math.hypot(e.clientX - z.x, e.clientY - z.y) > 8) {
        z.los = true;
        ziehen.geist = document.createElement('span');
        ziehen.geist.className = 'flug-emoji zieh-geist';
        ziehen.geist.textContent = ZUTATEN.find((x) => x.id === z.id).emoji;
        document.body.appendChild(ziehen.geist);
      }
      if (z.los) {
        e.preventDefault();
        ziehen.geist.style.transform = `translate(${e.clientX}px, ${e.clientY}px) scale(1.4)`;
        const r = kessel.getBoundingClientRect();
        kessel.classList.toggle('ziel', e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom);
      }
    }, { passive: false });
    const ziehenEnde = (e) => {
      const z = ziehen.aktiv;
      if (!z || e.pointerId !== z.pid) return;
      ziehen.aktiv = null;
      if (!z.los) return; // war nur ein Tippen → click-Ereignis übernimmt
      ziehen.unterdruecken = true;
      setTimeout(() => (ziehen.unterdruecken = false), 50);
      ziehen.geist.remove();
      const imZiel = kessel.classList.contains('ziel');
      kessel.classList.remove('ziel');
      if (imZiel) hinzufuegen(z.id, null);
    };
    document.addEventListener('pointerup', ziehenEnde);
    document.addEventListener('pointercancel', ziehenEnde);

    // Tiere antippen → im Tier-Lexikon zeigen
    const tierWahl = (e) => {
      const t = e.target.closest('.tier');
      if (!t) return;
      if (e.type === 'keydown' && e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();
      document.dispatchEvent(new CustomEvent('ws-tier-zeigen', { detail: t.dataset.name }));
    };
    svg.addEventListener('click', tierWahl);
    svg.addEventListener('keydown', tierWahl);

    // Ton
    $('#wk-ton').addEventListener('click', (e) => {
      const an = klang.umschalten();
      e.currentTarget.setAttribute('aria-pressed', String(an));
      e.currentTarget.textContent = an ? '🔊 Ton an' : '🔇 Ton aus';
    });
    // Nur hörbar, solange die Küche im Bild ist und der Tab vorne liegt
    let imBild = false;
    const sichtbarSetzen = () => klang.sichtbar(imBild && !document.hidden);
    if ('IntersectionObserver' in window) new IntersectionObserver(([e]) => { imBild = e.isIntersecting; sichtbarSetzen(); }).observe(el);
    document.addEventListener('visibilitychange', sichtbarSetzen);

    auftragZeigen();
    zeigen(false);
  }

  return { bauen, wetterArt, zustand, ARTEN, AUFTRAEGE, ZUTATEN };
})();
