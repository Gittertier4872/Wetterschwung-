/* ==========================================================================
   tier-steckbriefe.js – Mehr Wissen über die Tiere
   1. Steckbriefe zu jedem Tier (nach Name):
        wohnt   – Lebensraum
        frisst  – Nahrung
        groesse – typische Größe
        alter   – wie alt es werden kann (ungefähr)
        trick   – Wie kommt das Tier mit dem Wetter zurecht?
   2. Weitere Tiere für "Perfekt für …" (gleiches Muster wie tiere.js)

   Muss NACH tiere.js geladen werden.
   ========================================================================== */

window.WS = window.WS || {};

WS.tierSteckbriefe = {
  Schnecke: {
    wohnt: 'Gärten, Wiesen und Wälder', frisst: 'Blätter, Pilze und welke Pflanzen',
    groesse: 'Haus der Weinbergschnecke bis 5 cm', alter: 'meist einige Jahre',
    trick: 'Wenn es zu trocken ist, zieht sie sich ins Haus zurück und klebt den Eingang mit Schleim zu.',
  },
  Regenwurm: {
    wohnt: 'im Boden – fast überall', frisst: 'welke Blätter und Erde',
    groesse: 'bis etwa 30 cm', alter: 'einige Jahre',
    trick: 'Er atmet durch die Haut. Die muss feucht bleiben – deshalb ist Regen für ihn super.',
  },
  Ente: {
    wohnt: 'Seen, Flüsse und Parks', frisst: 'Pflanzen, Samen, Schnecken und kleine Tiere',
    groesse: 'etwa 60 cm', alter: 'bis etwa 10 Jahre',
    trick: 'Sie fettet ihre Federn mit einem eigenen Öl ein. Daran perlt das Wasser einfach ab.',
  },
  Frosch: {
    wohnt: 'Teiche und feuchte Wiesen', frisst: 'Insekten, Würmer und Schnecken',
    groesse: '7 bis 10 cm', alter: 'bis etwa 10 Jahre',
    trick: 'Ein Frosch trinkt nicht mit dem Mund – er nimmt Wasser über die Haut auf.',
  },
  Feuersalamander: {
    wohnt: 'feuchte Laubwälder mit kleinen Bächen', frisst: 'Schnecken, Würmer und Insekten',
    groesse: 'bis etwa 20 cm', alter: 'über 20 Jahre',
    trick: 'Er atmet auch über seine Haut. Darum ist er vor allem bei Regen und nachts unterwegs.',
  },
  Spinne: {
    wohnt: 'Gärten, Hecken und Hausecken', frisst: 'Fliegen und Mücken',
    groesse: 'Kreuzspinne: bis etwa 2 cm', alter: 'meist ein Jahr',
    trick: 'Ihr Faden ist dünner als ein Haar, aber sehr reißfest. Daran kann sie sich abseilen.',
  },
  Biene: {
    wohnt: 'im Bienenstock', frisst: 'Nektar und Blütenstaub',
    groesse: 'etwa 1,5 cm', alter: 'im Sommer nur ein paar Wochen, die Königin mehrere Jahre',
    trick: 'Unter etwa 10 °C fliegen Bienen nicht. Im Winter kuscheln sie sich zu einer warmen Kugel zusammen.',
  },
  Schmetterling: {
    wohnt: 'Wiesen und Gärten', frisst: 'Nektar aus Blüten',
    groesse: 'Flügel etwa 5 cm breit', alter: 'als Falter Wochen bis Monate',
    trick: 'Er klappt die Flügel in der Sonne auf, um seine Flugmuskeln aufzuwärmen.',
  },
  Igel: {
    wohnt: 'Gärten, Hecken und Waldränder', frisst: 'Käfer, Würmer und Schnecken',
    groesse: 'etwa 25 cm', alter: 'meist 2 bis 5 Jahre',
    trick: 'Im Winterschlaf schlägt sein Herz ganz langsam und sein Körper kühlt stark ab. So spart er Energie.',
  },
  Pinguin: {
    wohnt: 'Kaiserpinguine leben in der Antarktis', frisst: 'Fische, Tintenfische und Krill',
    groesse: 'Kaiserpinguin bis 1,20 m', alter: 'etwa 20 Jahre',
    trick: 'Bei Sturm stehen sie ganz eng zusammen und wechseln sich ab, wer außen in der Kälte steht.',
  },
  Eisbär: {
    wohnt: 'Arktis, auf dem Meereis', frisst: 'vor allem Robben',
    groesse: 'bis 2,50 m lang', alter: 'etwa 20 bis 25 Jahre',
    trick: 'Unter dem hellen Fell ist seine Haut schwarz – sie nimmt Sonnenwärme besonders gut auf.',
  },
  Möwe: {
    wohnt: 'Küsten, Seen und Städte', frisst: 'Fische, Muscheln und Essensreste',
    groesse: 'Flügel bis 1,50 m breit', alter: 'manche über 30 Jahre',
    trick: 'Sie lässt sich vom Wind tragen und segelt lange, fast ohne mit den Flügeln zu schlagen.',
  },
  Katze: {
    wohnt: 'bei Menschen, im Haus und Garten', frisst: 'Fleisch und Katzenfutter, draußen auch Mäuse',
    groesse: 'etwa 50 cm ohne Schwanz', alter: '12 bis 18 Jahre',
    trick: 'Ihr Fell saugt sich mit Wasser voll und trocknet langsam – deshalb meiden die meisten Katzen Regen.',
  },
  Hund: {
    wohnt: 'bei Menschen', frisst: 'Hundefutter und Fleisch',
    groesse: 'je nach Rasse winzig bis riesig', alter: '10 bis 15 Jahre',
    trick: 'Hunde schwitzen kaum. Sie kühlen sich durchs Hecheln und ein wenig über die Pfoten ab.',
  },
  Kamel: {
    wohnt: 'Wüsten in Afrika und Asien', frisst: 'Gräser und dornige Pflanzen',
    groesse: 'etwa 2 m hoch bis zur Schulter', alter: 'bis etwa 40 Jahre',
    trick: 'Ein durstiges Kamel kann in wenigen Minuten über 100 Liter Wasser trinken.',
  },

  // ---- die neuen Tiere ----
  Eichhörnchen: {
    wohnt: 'Wälder, Parks und Gärten', frisst: 'Nüsse, Samen, Knospen und Pilze',
    groesse: 'etwa 20 cm, der Schwanz noch einmal so lang', alter: 'meist 3 bis 6 Jahre',
    trick: 'Im Herbst versteckt es Vorräte an vielen Stellen. Nicht alle findet es wieder – daraus wachsen neue Bäume.',
  },
  Rotkehlchen: {
    wohnt: 'Gärten, Parks und Wälder', frisst: 'Insekten, Würmer und im Winter Beeren',
    groesse: 'etwa 14 cm', alter: 'meist nur 1 bis 2 Jahre',
    trick: 'Bei Kälte plustert es sein Gefieder auf. Die Luft zwischen den Federn hält warm wie eine Daunenjacke.',
  },
  Schneehase: {
    wohnt: 'Hochgebirge und hoher Norden', frisst: 'Gräser, Kräuter, im Winter Zweige und Rinde',
    groesse: 'etwa 55 cm', alter: 'einige Jahre',
    trick: 'Im Winter wird sein Fell weiß – so ist er im Schnee gut versteckt.',
  },
  Marienkäfer: {
    wohnt: 'Wiesen, Gärten und Felder', frisst: 'Blattläuse – manchmal Dutzende am Tag',
    groesse: 'etwa 7 mm', alter: 'etwa ein Jahr',
    trick: 'Er fliegt erst los, wenn die Sonne ihn aufgewärmt hat. Den Winter verbringen viele dicht gedrängt in Ritzen.',
  },
  Schildkröte: {
    wohnt: 'Europäische Sumpfschildkröten leben in Teichen und Sümpfen', frisst: 'Insekten, Würmer, Schnecken und Pflanzen',
    groesse: 'Panzer etwa 15 bis 20 cm', alter: 'oft über 50 Jahre',
    trick: 'Sie liegt gern in der Sonne, um sich aufzuwärmen. Den Winter verschläft sie im Schlamm am Grund des Teichs.',
  },
  Ameise: {
    wohnt: 'im Ameisenhaufen oder unter Steinen', frisst: 'Pflanzensaft, Samen und kleine Insekten',
    groesse: 'wenige Millimeter', alter: 'Arbeiterinnen Monate, die Königin viele Jahre',
    trick: 'Wenn es regnet, verschließen Ameisen die Eingänge zu ihrem Bau.',
  },
  Braunbär: {
    wohnt: 'große Wälder und Berge', frisst: 'Beeren, Wurzeln, Fische, Honig – fast alles',
    groesse: 'bis 2,50 m lang', alter: 'etwa 25 Jahre',
    trick: 'Im Winter hält er Winterruhe in einer Höhle und lebt von seinem Fettvorrat.',
  },
  Seehund: {
    wohnt: 'an Nordsee und Ostsee', frisst: 'Fische',
    groesse: 'etwa 1,50 m', alter: 'etwa 30 Jahre',
    trick: 'Unter der Haut hat er eine dicke Speckschicht – die hält ihn auch im kalten Meer warm.',
  },
  Fledermaus: {
    wohnt: 'Höhlen, Dachböden und Baumhöhlen', frisst: 'Mücken und Nachtfalter',
    groesse: 'Zwergfledermaus nur etwa 4 cm', alter: 'manche über 20 Jahre',
    trick: 'Sie jagt in milden, trockenen Nächten. Bei Regen und Kälte gibt es kaum Insekten – dann bleibt sie im Versteck.',
  },
  Kuh: {
    wohnt: 'auf der Weide und im Stall', frisst: 'Gras und Heu – bis zu 70 kg am Tag',
    groesse: 'etwa 1,40 m hoch', alter: 'bis etwa 20 Jahre',
    trick: 'Kühe mögen es eher kühl. Bei Hitze suchen sie Schatten und trinken sehr viel.',
  },
};

// ---- weitere Tiere für "Perfekt für …" ----
WS.tiere.push(
  {
    name: 'Eichhörnchen', emoji: '🐿️', stimmung: 'freut',
    wenn: { temp: [-5, 14], regen: false },
    satz: 'Kühles, trockenes Wetter – perfekt, um Nüsse zu sammeln und zu verstecken!',
    infos: ['Eichhörnchen halten keinen Winterschlaf.', 'Sie bauen sich runde Nester aus Zweigen, die Kobel heißen.'],
    mehr: ['Mit dem buschigen Schwanz halten sie beim Springen das Gleichgewicht.'],
  },
  {
    name: 'Rotkehlchen', emoji: '🐦', stimmung: 'freut',
    wenn: { temp: [-15, 6] },
    satz: 'Rotkehlchen bleiben auch im Winter hier und singen sogar bei Kälte.',
    infos: ['Man erkennt es an der orangeroten Brust.', 'Es folgt manchmal Gärtnern, um Würmer zu finden.'],
    mehr: ['Auch Rotkehlchen-Weibchen singen – das ist bei Vögeln eher selten.'],
  },
  {
    name: 'Schneehase', emoji: '🐇', stimmung: 'freut',
    wenn: { schnee: true },
    satz: 'Im Schnee ist der Schneehase mit seinem weißen Winterfell fast unsichtbar.',
    infos: ['Seine großen, behaarten Pfoten sind wie Schneeschuhe.', 'So sinkt er im Schnee nicht ein.'],
    mehr: ['Im Sommer ist sein Fell braungrau.'],
  },
  {
    name: 'Marienkäfer', emoji: '🐞', stimmung: 'freut',
    wenn: { sonne: true, temp: [15, 30] },
    satz: 'Sonne und Wärme – jetzt fliegt der Marienkäfer los und sucht Blattläuse.',
    infos: ['Die Punkte zeigen nicht das Alter an.', 'Die bunten Farben warnen Vögel: Ich schmecke nicht!'],
    mehr: ['Eine Larve frisst in ihrem Leben Hunderte Blattläuse – Gärtner freuen sich darüber.'],
  },
  {
    name: 'Schildkröte', emoji: '🐢', stimmung: 'freut',
    wenn: { sonne: true, temp: [20, 35] },
    satz: 'Sonnenschein und Wärme – Zeit für ein langes Sonnenbad auf einem Stein!',
    infos: ['Den Panzer kann eine Schildkröte nicht ablegen – er ist mit ihrem Skelett verwachsen.', 'Bei Gefahr zieht sie Kopf und Beine ein.'],
    mehr: ['Schildkröten gibt es schon viel länger als die meisten Dinosaurier.'],
  },
  {
    name: 'Ameise', emoji: '🐜', stimmung: 'versteckt',
    wenn: { regen: true },
    satz: 'Bei Regen bleiben Ameisen in ihrem Bau und machen die Türen zu.',
    infos: ['In einem Ameisenhaufen können Hunderttausende Ameisen leben.', 'Jede hat eine Aufgabe.'],
    mehr: ['Ameisen können ein Vielfaches ihres eigenen Gewichts tragen.'],
  },
  {
    name: 'Braunbär', emoji: '🐻', stimmung: 'versteckt',
    wenn: { temp: [-40, 0] },
    satz: 'Bei Frost hält der Braunbär Winterruhe in seiner Höhle.',
    infos: ['Vorher frisst er sich ein dickes Fettpolster an.', 'In dieser Zeit frisst und trinkt er kaum.'],
    mehr: ['Bärenmütter bekommen ihre Jungen mitten im Winter in der Höhle.'],
  },
  {
    name: 'Seehund', emoji: '🦭', stimmung: 'freut',
    wenn: { temp: [-20, 12] },
    satz: 'Kühles Wetter macht dem Seehund nichts aus – er hat ja seinen Speckmantel.',
    infos: ['Seehunde können lange tauchen.', 'An Land ruhen sie sich auf Sandbänken aus.'],
    mehr: ['Mit ihren Schnurrhaaren spüren sie Fische sogar im trüben Wasser.'],
  },
  {
    name: 'Fledermaus', emoji: '🦇', stimmung: 'freut',
    wenn: { temp: [12, 30], regen: false, wind: [0, 20] },
    satz: 'Mild, trocken und windstill – heute Abend gehen die Fledermäuse auf Mückenjagd.',
    infos: ['Fledermäuse „sehen“ mit den Ohren: Sie rufen und hören das Echo.', 'Tagsüber schlafen sie kopfüber.'],
    mehr: ['Eine kleine Fledermaus kann in einer Nacht Hunderte Mücken fangen.'],
  },
  {
    name: 'Spinne', emoji: '🕷️', stimmung: 'freut',
    wenn: { regen: false, temp: [6, 22], wind: [0, 25] },
    satz: 'Ruhiges, mildes Wetter: Jetzt baut die Spinne ihr Netz – bei Tau glitzert es wie eine Perlenkette.',
    infos: ['Spinnen haben acht Beine – Insekten nur sechs.', 'Im Netz fängt sie Fliegen und Mücken.'],
    mehr: ['Spinnen sind keine Insekten. Sie gehören zu den Spinnentieren, wie Zecken.'],
  },
  {
    name: 'Kuh', emoji: '🐄', stimmung: 'versteckt',
    wenn: { temp: [27, 50] },
    satz: 'Bei Hitze suchen Kühe Schatten unter Bäumen und trinken ganz viel.',
    infos: ['Eine Kuh trinkt an heißen Tagen über 100 Liter.', 'Sie mag eigentlich lieber 5 bis 15 °C.'],
    mehr: ['Kühe kauen ihr Futter zweimal – das nennt man Wiederkäuen.'],
  }
);
