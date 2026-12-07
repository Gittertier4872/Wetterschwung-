/* ==========================================================================
   tiere.js – "Perfekt für …": Tiere, die sich über das Wetter freuen
   oder sich lieber verstecken.

   SO ERGÄNZT DU EIN NEUES TIER: einfach einen Eintrag nach dem Muster
   unten hinzufügen. Am Programmcode musst du nichts ändern.

   Felder:
     name, emoji
     stimmung: 'freut' oder 'versteckt'
     wenn: Bedingungen – alle angegebenen müssen zutreffen
        temp: [von, bis]   Temperatur in °C
        regen: true/false  regnet es (oder wird es gleich)?
        schnee: true/false
        sonne: true/false  wenig Wolken und Tag
        wind: [von, bis]   Windböen in km/h
     satz:  ein Satz, warum (Stufe 1)
     infos: mehr in Kindersprache (Stufe 2)
     mehr:  noch mehr Fakten hinter dem "Mehr Infos"-Knopf (Stufe 3)
   ========================================================================== */

window.WS = window.WS || {};

WS.tiere = [
  {
    name: 'Schnecke', emoji: '🐌', stimmung: 'freut',
    wenn: { regen: true, temp: [5, 25] },
    satz: 'Schnecken lieben Regen, weil ihre Haut dann nicht austrocknet.',
    infos: [
      'Schnecken bestehen zum größten Teil aus Wasser.',
      'Bei Regen können sie gut auf ihrem Schleim rutschen.',
    ],
    mehr: [
      'Mit dem Schleim schützt sich die Schnecke sogar vor spitzen Steinen.',
      'Im Winter verschließt die Weinbergschnecke ihr Haus mit einem Kalkdeckel und hält Winterstarre.',
    ],
  },
  {
    name: 'Regenwurm', emoji: '🪱', stimmung: 'freut',
    wenn: { regen: true, temp: [3, 25] },
    satz: 'Bei Regen kommen Regenwürmer an die Oberfläche.',
    infos: [
      'Auf nasser Erde können sie gut kriechen, ohne auszutrocknen.',
      'Regenwürmer atmen durch ihre Haut.',
    ],
    mehr: [
      'Forscher sind sich nicht ganz einig, warum Würmer bei Regen herauskommen. Vielleicht, weil sie auf nassem Boden schneller zu neuen Orten wandern können.',
      'Regenwürmer machen die Erde locker und fruchtbar – sie sind richtige Gärtner!',
    ],
  },
  {
    name: 'Ente', emoji: '🦆', stimmung: 'freut',
    wenn: { regen: true },
    satz: 'Enten macht Regen nichts aus – ihr Gefieder ist wasserdicht.',
    infos: [
      'Enten fetten ihre Federn mit einem Öl ein, das sie selbst herstellen.',
      'Das Wasser perlt einfach ab, wie bei einer Regenjacke.',
    ],
    mehr: ['Das Öl kommt aus einer Drüse am Schwanz, der Bürzeldrüse. Die Ente verteilt es mit dem Schnabel.'],
  },
  {
    name: 'Frosch', emoji: '🐸', stimmung: 'freut',
    wenn: { regen: true, temp: [8, 28] },
    satz: 'Frösche mögen es feucht, weil sie auch durch die Haut atmen.',
    infos: ['Die Haut eines Frosches muss immer feucht bleiben.', 'Bei Regen gehen viele Frösche auf Wanderschaft.'],
    mehr: ['Im Winter verstecken sich Frösche im Schlamm oder unter Laub und bewegen sich kaum.'],
  },
  {
    name: 'Feuersalamander', emoji: '🦎', stimmung: 'freut',
    wenn: { regen: true, temp: [5, 20] },
    satz: 'Bei Regen kommt der Feuersalamander aus seinem Versteck – Feuchtigkeit liebt er.',
    infos: [
      'Seine Haut muss immer feucht bleiben.',
      'Die gelben Flecken warnen andere Tiere: Vorsicht, ich bin giftig!',
    ],
    mehr: ['Feuersalamander sind Amphibien wie Frösche – keine Eidechsen.'],
  },
  {
    name: 'Biene', emoji: '🐝', stimmung: 'freut',
    wenn: { sonne: true, temp: [14, 32], regen: false },
    satz: 'Bei Sonne und Wärme fliegen Bienen los und sammeln Blütennektar.',
    infos: ['Bienen fliegen erst, wenn es warm genug ist.', 'Aus dem Nektar machen sie Honig.'],
    mehr: ['Eine Biene besucht an einem Tag Hunderte Blüten.'],
  },
  {
    name: 'Biene', emoji: '🐝', stimmung: 'versteckt',
    wenn: { regen: true },
    satz: 'Bei Regen bleiben Bienen lieber zu Hause im Bienenstock.',
    infos: ['Nasse Flügel sind schwer – damit kann man schlecht fliegen.'],
    mehr: ['Im Stock gibt es trotzdem viel zu tun: putzen, Babys füttern, Honig machen.'],
  },
  {
    name: 'Schmetterling', emoji: '🦋', stimmung: 'freut',
    wenn: { sonne: true, temp: [18, 32], wind: [0, 25] },
    satz: 'Schmetterlinge brauchen Sonne, um ihre Flügel aufzuwärmen.',
    infos: ['Erst mit warmen Muskeln können sie fliegen.', 'Bei starkem Wind halten sie sich lieber fest.'],
    mehr: ['Manche Schmetterlinge breiten die Flügel aus wie kleine Sonnenkollektoren.'],
  },
  {
    name: 'Igel', emoji: '🦔', stimmung: 'versteckt',
    wenn: { temp: [-30, 6] },
    satz: 'Der Igel bleibt heute lieber im Laubhaufen.',
    infos: [
      'Wenn es kalt wird, hält der Igel Winterschlaf.',
      'Er hat sich vorher eine dicke Fettschicht angefressen.',
    ],
    mehr: [
      'Im Winterschlaf wird der Igel ganz kühl und atmet nur noch ganz selten.',
      'Darum sollte man einen Laubhaufen im Garten im Winter nicht wegräumen.',
    ],
  },
  {
    name: 'Pinguin', emoji: '🐧', stimmung: 'freut',
    wenn: { temp: [-40, 0] },
    satz: 'Pinguine würden dieses Wetter lieben – ihnen macht Kälte nichts aus.',
    infos: ['Pinguine haben dichte Federn und eine Fettschicht.', 'Wenn es sehr kalt ist, kuscheln sie sich eng zusammen.'],
    mehr: ['Pinguine leben vor allem auf der Südhalbkugel, die meisten nicht im ewigen Eis, sondern an kühlen Küsten.'],
  },
  {
    name: 'Eisbär', emoji: '🐻‍❄️', stimmung: 'freut',
    wenn: { schnee: true, temp: [-40, 1] },
    satz: 'Schnee und Kälte – perfektes Eisbärwetter!',
    infos: ['Eisbären haben ein dickes Fell und darunter eine dicke Fettschicht.'],
    mehr: ['Unter dem weißen Fell ist die Haut des Eisbären schwarz.'],
  },
  {
    name: 'Möwe', emoji: '🐦', stimmung: 'freut',
    wenn: { wind: [30, 200] },
    satz: 'Möwen lassen sich vom Wind tragen und segeln fast ohne Flügelschlag.',
    infos: ['Möwen sind richtige Segelflieger.', 'Sie nutzen den Wind, um Kraft zu sparen.'],
    mehr: ['An der Küste steigen Möwen mit dem Aufwind an Klippen und Dünen hoch.'],
  },
  {
    name: 'Katze', emoji: '🐈', stimmung: 'versteckt',
    wenn: { regen: true },
    satz: 'Die meisten Katzen bleiben bei Regen lieber drinnen.',
    infos: ['Nasses Fell trocknet bei Katzen nur langsam.', 'Darum suchen sie sich ein trockenes Plätzchen.'],
    mehr: ['Es gibt aber Ausnahmen: Manche Katzenrassen schwimmen sogar gern.'],
  },
  {
    name: 'Hund', emoji: '🐕', stimmung: 'versteckt',
    wenn: { temp: [28, 50] },
    satz: 'Bei Hitze legt sich der Hund lieber in den Schatten.',
    infos: ['Hunde können nicht schwitzen wie wir.', 'Sie hecheln mit der Zunge, um sich abzukühlen.'],
    mehr: ['Asphalt wird in der Sonne sehr heiß – das ist schlecht für Hundepfoten.'],
  },
  {
    name: 'Kamel', emoji: '🐫', stimmung: 'freut',
    wenn: { temp: [30, 50], regen: false },
    satz: 'So heiß wie in der Wüste – da fühlt sich ein Kamel wohl!',
    infos: ['Kamele können lange ohne Wasser auskommen.', 'Wenn sie trinken, dann sehr viel auf einmal.'],
    mehr: ['Im Höcker ist kein Wasser, sondern Fett – ein Vorrat für schlechte Zeiten.'],
  },
];
