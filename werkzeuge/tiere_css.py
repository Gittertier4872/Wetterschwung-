# Teil von tierbilder_bauen.py: schreibt css/tiere.css
# Bewegungen als Keyframes; Wiederholungen (Schritte, Kauen …) werden hier ausgerechnet.

def wert(v):
    return v if ':' in v else f'transform: {v};'

def kf(name, punkte):
    """punkte: dict Prozent -> Transform (oder 'eigenschaft: wert;')"""
    gruppen = {}
    for p in sorted(punkte):
        gruppen.setdefault(punkte[p], []).append(p)
    zeilen = []
    for v, ps in sorted(gruppen.items(), key=lambda x: x[1][0]):
        zeilen.append(f'  {", ".join(f"{p:.2f}".rstrip("0").rstrip(".") + "%" for p in ps)} {{ {wert(v)} }}')
    return f'@keyframes {name} {{\n' + '\n'.join(zeilen) + '\n}\n'

def zyklen(punkte, dauer, von, bis, periode, muster):
    """trägt Wiederholungen eines Musters zwischen von% und bis% ein"""
    t = dauer * von / 100
    ende = dauer * bis / 100
    while t + periode <= ende + 1e-6:
        for a, v in muster:
            punkte[round((t + a * periode) / dauer * 100, 2)] = v
        t += periode
    return punkte

def versetzt(muster, ph):
    """Muster um einen Bruchteil der Periode verschieben (für das zweite Bein)"""
    if not ph:
        return muster
    out = sorted(((a + ph) % 1, v) for a, v in muster[:-1])
    if out[0][0] != 0:
        raise ValueError('Versatz braucht einen Punkt bei 0')
    return out + [(1, out[0][1])]

def einmal(muster):
    return {round(a * 100, 2): v for a, v in muster}

def schritt(w, hub=0.86):
    return [(0, f'rotate({w}deg)'), (0.25, f'rotate({w * 0.5:.1f}deg)'), (0.5, f'rotate({-w}deg)'),
            (0.62, f'rotate({-w * 0.4:.1f}deg) scaleY({(1 + hub) / 2:.2f})'), (0.75, f'rotate({w * 0.2:.1f}deg) scaleY({hub})'),
            (0.88, f'rotate({w * 0.8:.1f}deg) scaleY({(1 + hub) / 2:.2f})'), (1, f'rotate({w}deg)')]

def wippen(h=0.4):
    return [(0, 'none'), (0.15, f'translateY({-h * 0.6:.2f}px)'), (0.25, f'translateY({-h}px)'), (0.4, f'translateY({-h * 0.3:.2f}px)'),
            (0.5, 'none'), (0.65, f'translateY({-h * 0.6:.2f}px)'), (0.75, f'translateY({-h}px)'), (0.9, f'translateY({-h * 0.3:.2f}px)'), (1, 'none')]

def pendel(w):
    return [(0, f'rotate({-w}deg)'), (0.15, f'rotate({-w * 0.7:.1f}deg)'), (0.3, f'rotate({-w * 0.1:.1f}deg)'), (0.5, f'rotate({w}deg)'),
            (0.65, f'rotate({w * 0.7:.1f}deg)'), (0.8, f'rotate({w * 0.1:.1f}deg)'), (1, f'rotate({-w}deg)')]

K = []  # Keyframes
R = []  # Regeln

def regel(sel, name, dauer, extra=''):
    R.append(f'{sel} {{ animation-name: {name}; animation-duration: {dauer}s;{" " + extra if extra else ""} }}')

def versatz(s):
    return f'animation-delay: calc(var(--v, 0s) - {s}s);'

# ---- gemeinsame Bausteine ----
K.append(kf('tf-blinzeln', {0: 'none', 92: 'none', 93.5: 'scaleY(0.4)', 94.5: 'scaleY(0.1)', 95.5: 'scaleY(0.4)', 97: 'none', 100: 'none'}))
K.append(kf('tf-schnuppern', {0: 'none', 4: 'scale(1.08)', 7: 'scale(1.18) translateY(-0.3px)', 10: 'none', 14: 'scale(1.1)', 17: 'scale(1.18) translateY(-0.3px)', 20: 'none', 100: 'none'}))
regel('.tf .blinzeln', 'tf-blinzeln', 5.3, 'animation-timing-function: linear;')
regel('.tf .schnuppern', 'tf-schnuppern', 2.6)
for w in (3, 4, 6, 7, 8, 9, 10, 12, 14, 18, 20, 22):
    K.append(kf(f'tf-schritt{w}', einmal(schritt(w))))
    K.append(kf(f'tf-pendel{w}', einmal(pendel(w))))
K.append(kf('tf-wippen', einmal(wippen())))
K.append(kf('tf-schweben', einmal([(0, 'none'), (0.25, 'translateY(-0.6px)'), (0.5, 'translateY(-1px)'), (0.75, 'translateY(-0.4px)'), (1, 'none')])))

def beine(tier, dauer, w, paare=(('bein1', 0), ('bein2', 0.5))):
    for k, phase in paare:
        regel(f'.tf-{tier} .{k}', f'tf-schritt{w}', dauer, versatz(round(dauer * phase, 3)) if phase else '')

# ---- Schnecke ----
regel('.tf-schnecke .kriech', 'tf-kriech', 3.2)
regel('.tf-schnecke .haus', 'tf-haus', 3.2, versatz(0.5))
regel('.tf-schnecke .rein', 'tf-rein', 18)
regel('.tf-schnecke .fuehler', 'tf-fuehler-rein', 18)
K.append(kf('tf-kriech', einmal([(0, 'none'), (0.2, 'translateX(-0.3px) scaleX(1.01)'), (0.4, 'translateX(-0.7px) scaleX(1.03)'), (0.55, 'translateX(-0.8px) scaleX(1.035)'), (0.75, 'translateX(-0.4px) scaleX(1.015)'), (1, 'none')])))
K.append(kf('tf-haus', einmal([(0, 'none'), (0.25, 'translate(-0.2px, -0.1px)'), (0.5, 'translate(-0.55px, -0.25px)'), (0.65, 'translate(-0.6px, -0.2px)'), (0.85, 'translate(-0.2px, 0)'), (1, 'none')])))
K.append(kf('tf-rein', {0: 'none', 60: 'none', 63: 'scale(0.8, 0.9)', 66: 'scale(0.5, 0.66)', 68: 'scale(0.42, 0.6)', 84: 'scale(0.42, 0.6)', 88: 'scale(0.6, 0.72)', 92: 'scale(0.92, 0.96)', 94: 'scale(1.02, 1)', 96: 'none', 100: 'none'}))
K.append(kf('tf-fuehler-rein', {0: 'none', 55: 'none', 57: 'scaleY(0.6)', 59: 'scaleY(0.2)', 61: 'scaleY(0)', 90: 'scaleY(0)', 93: 'scaleY(0.4)', 95: 'scaleY(1.08)', 97: 'none', 100: 'none'}))

# ---- Regenwurm: kriecht per Pfad-Morphing (SMIL im SVG) ----

# ---- Ente ----
beine('ente', 0.9, 20)
regel('.tf-ente .rumpf', 'tf-watscheln', 0.9)
regel('.tf-ente .kopf', 'tf-nicken', 0.9)
K.append(kf('tf-watscheln', einmal([(0, 'rotate(-4deg)'), (0.12, 'rotate(-3deg) translateY(-0.3px)'), (0.25, 'rotate(0deg) translateY(-0.5px)'), (0.38, 'rotate(3deg) translateY(-0.3px)'), (0.5, 'rotate(4deg)'), (0.62, 'rotate(3deg) translateY(-0.3px)'), (0.75, 'rotate(0deg) translateY(-0.5px)'), (0.88, 'rotate(-3deg) translateY(-0.3px)'), (1, 'rotate(-4deg)')])))
K.append(kf('tf-nicken', einmal([(0, 'none'), (0.2, 'rotate(-2deg)'), (0.45, 'rotate(-4deg) translateX(-0.3px)'), (0.6, 'rotate(-3deg) translateX(-0.2px)'), (0.8, 'rotate(-1deg)'), (1, 'none')])))

# ---- Frosch: atmet mit der Kehle, fängt eine Fliege, quakt, springt ----
D = 8
R.append('.tf-frosch .zunge { transform: scale(0); }')
R.append('.tf-frosch .fliege { opacity: 0; }')
pk = {}
zyklen(pk, D, 0, 43.75, 0.5, [(0, 'scale(0.22)'), (0.5, 'scale(0.36)'), (1, 'scale(0.22)')])
pk.update({45: 'scale(0.4)', 46.5: 'scale(0.85)', 48: 'scale(1)', 49.5: 'scale(0.55)', 51: 'scale(1)', 52.5: 'scale(0.6)', 54: 'scale(1.02)', 56: 'scale(0.22)'})
zyklen(pk, D, 56.25, 100, 0.5, [(0, 'scale(0.22)'), (0.5, 'scale(0.36)'), (1, 'scale(0.22)')])
pk[100] = 'scale(0.22)'
K.append(kf('tf-frosch-kehle', pk)); regel('.tf-frosch .kehle', 'tf-frosch-kehle', D, 'animation-timing-function: linear;')
K.append(kf('tf-frosch-fliege', {0: 'opacity: 0; transform: translate(-7px, -7px);', 11: 'opacity: 0; transform: translate(-7px, -7px);',
    12: 'opacity: 1; transform: translate(-6px, -6px);', 14: 'opacity: 1; transform: translate(-3px, -7px);', 16: 'opacity: 1; transform: translate(-1px, -4px);',
    18: 'opacity: 1; transform: translate(-4px, -2px);', 20: 'opacity: 1; transform: translate(-2px, -5px);', 22: 'opacity: 1; transform: translate(1px, -2px);',
    24: 'opacity: 1; transform: translate(-1px, 0.5px);', 26: 'opacity: 1; transform: translate(0, 0);', 26.9: 'opacity: 1; transform: translate(0, 0);',
    27: 'opacity: 0; transform: translate(0, 0);', 100: 'opacity: 0; transform: translate(-7px, -7px);'}))
regel('.tf-frosch .fliege', 'tf-frosch-fliege', D, 'animation-timing-function: linear;')
K.append(kf('tf-frosch-zunge', {0: 'scale(0)', 25.9: 'scale(0)', 26.4: 'scale(0.6)', 26.9: 'scale(1)', 27.4: 'scale(0.95)', 28.2: 'scale(0.5)', 29: 'scale(0)', 100: 'scale(0)'}))
regel('.tf-frosch .zunge', 'tf-frosch-zunge', D, 'animation-timing-function: linear;')
K.append(kf('tf-frosch-lid', {0: 'none', 30: 'none', 31: 'scaleY(0.12)', 32.5: 'scaleY(0.12)', 33.5: 'none', 34.5: 'scaleY(0.12)', 36: 'none',
                              88: 'none', 89: 'scaleY(0.12)', 90: 'none', 100: 'none'}))
regel('.tf-frosch .lid', 'tf-frosch-lid', D, 'animation-timing-function: linear;')
K.append(kf('tf-frosch-sprung', {0: 'none', 22: 'none', 25: 'rotate(-3deg)', 27: 'rotate(-4deg) translateX(-0.4px)', 30: 'none',
    62: 'none', 65: 'scale(1.03, 0.96)', 68: 'scale(1.07, 0.88)', 70.5: 'translateY(-4px) rotate(-16deg) scale(0.96, 1.06)', 73: 'translateY(-8.5px) rotate(-14deg)',
    75.5: 'translateY(-10.5px) rotate(-9deg)', 78: 'translateY(-9.5px) rotate(-3deg)', 80.5: 'translateY(-4px) rotate(2deg)', 82.5: 'scale(1.06, 0.9)', 85: 'scale(0.98, 1.03)', 87.5: 'none', 100: 'none'}))
regel('.tf-frosch .sprung', 'tf-frosch-sprung', D)
K.append(kf('tf-frosch-bein', {0: 'none', 67: 'none', 68: 'rotate(6deg)', 70.5: 'rotate(-45deg)', 73: 'rotate(-62deg)', 75.5: 'rotate(-54deg)', 78: 'rotate(-30deg)', 80.5: 'rotate(-8deg)', 83: 'none', 100: 'none'}))
regel('.tf-frosch .hinterbein', 'tf-frosch-bein', D)

# ---- Feuersalamander: läuft gemächlich, schaut sich um, dreht um ----
D = 14
K.append(kf('tf-salamander-um', {0: 'none', 30: 'translateX(-7px)', 36: 'translateX(-7px)', 42: 'translateX(-7.6px) translateY(-1.5px) rotate(90deg)', 48: 'translateX(-7px) rotate(180deg)', 80: 'translateX(0px) rotate(180deg)', 86: 'translateX(0px) rotate(180deg)', 92: 'translateX(0.6px) translateY(1.5px) rotate(270deg)', 98: 'rotate(360deg)', 100: 'rotate(360deg)'}))
regel('.tf-feuersalamander .umher', 'tf-salamander-um', D, 'animation-timing-function: linear;')
for k, w in (('beinA', 24), ('beinB', -24)):
    pk = {0: 'none', 100: 'none'}
    mus = [(0, 'none'), (0.25, f'rotate({w}deg)'), (0.5, 'none'), (0.75, f'rotate({-w}deg)'), (1, 'none')]
    zyklen(pk, D, 0, 30, 1.2, mus); zyklen(pk, D, 36, 80, 1.2, mus); zyklen(pk, D, 86, 97, 1.2, mus)
    K.append(kf(f'tf-salamander-{k}', pk)); regel(f'.tf-feuersalamander .{k}', f'tf-salamander-{k}', D)
for k, w in (('biegen', 4), ('schwanz', -8), ('schwanz2', -10), ('schwanz3', -12)):
    pk = {0: 'none', 100: 'none'}
    mus = [(0, 'none'), (0.25, f'rotate({w}deg)'), (0.5, 'none'), (0.75, f'rotate({-w}deg)'), (1, 'none')]
    zyklen(pk, D, 0, 30, 1.2, mus); zyklen(pk, D, 36, 80, 1.2, mus); zyklen(pk, D, 86, 97, 1.2, mus)
    K.append(kf(f'tf-salamander-{k}', pk)); regel(f'.tf-feuersalamander .{k}', f'tf-salamander-{k}', D)
K.append(kf('tf-salamander-kopf', {0: 'none', 30: 'none', 31.5: 'rotate(-8deg)', 33: 'rotate(-12deg)', 34.5: 'rotate(6deg)', 36: 'rotate(10deg)', 40: 'rotate(18deg)', 46: 'none', 80: 'none', 82: 'rotate(10deg)', 84: 'rotate(-6deg)', 86: 'none', 90: 'rotate(18deg)', 96: 'none', 100: 'none'}))
regel('.tf-feuersalamander .kopf', 'tf-salamander-kopf', D)

# ---- Biene ----
regel('.tf-biene .schweben', 'tf-schweben', 1.2)
regel('.tf-biene .fluegel', 'tf-sirren', 0.14, 'animation-timing-function: linear;')
regel('.tf-biene .beine', 'tf-pendel6', 1.2)
regel('.tf-biene .fuehler', 'tf-pendel10', 2)
K.append(kf('tf-sirren', {0: 'none', 25: 'scaleY(0.7)', 50: 'scaleY(0.3)', 75: 'scaleY(0.7)', 100: 'none'}))

# ---- Schmetterling ----
regel('.tf-schmetterling .flattern', 'tf-falter', 1.6)
regel('.tf-schmetterling .fuehler', 'tf-pendel4', 1.6)
K.append(kf('tf-falter', {0: 'none', 6: 'scaleX(0.75)', 13: 'scaleX(0.3)', 19: 'scaleX(0.7)', 26: 'none', 32: 'scaleX(0.75)', 39: 'scaleX(0.3)', 45: 'scaleX(0.7)', 52: 'none', 76: 'scaleX(0.95)', 100: 'none'}))

# ---- Igel ----
beine('igel', 0.4, 22)
regel('.tf-igel .rumpf', 'tf-wippen', 0.4)
regel('.tf-igel .stacheln', 'tf-straeuben', 7)
K.append(kf('tf-straeuben', {0: 'none', 80: 'none', 82: 'scale(1.04)', 84: 'scale(1.07)', 88: 'scale(1.07)', 90: 'scale(1.03)', 92: 'none', 100: 'none'}))

# ---- Pinguin ----
regel('.tf-pinguin .rumpf', 'tf-pinguin', 1)
K.append(kf('tf-pinguin', einmal([(0, 'rotate(-6deg)'), (0.12, 'rotate(-4deg) translateY(-0.4px)'), (0.25, 'translateY(-0.7px)'), (0.38, 'rotate(4deg) translateY(-0.4px)'), (0.5, 'rotate(6deg)'),
                                  (0.62, 'rotate(4deg) translateY(-0.4px)'), (0.75, 'translateY(-0.7px)'), (0.88, 'rotate(-4deg) translateY(-0.4px)'), (1, 'rotate(-6deg)')])))

# ---- Bären: laufen, dann jeder etwas anderes ----
# Braunbär: richtet sich auf den Hinterbeinen auf und schnuppert
# Eisbär: setzt sich hin und winkt mit der Tatze
D = 12
def baer_laufen(tier, ende, posen):
    """posen: dict klasse -> Zusatzpunkte (Prozent -> Transform) nach dem Laufen"""
    for k, ph in (('nah1', 0), ('fern2', 0), ('nah2', 0.5), ('fern1', 0.5)):
        pk = zyklen({}, D, 0, ende, 1.3, versetzt(schritt(14), ph))
        pk.update(posen.get(k, {}))
        pk.setdefault(100, pk[0])
        K.append(kf(f'tf-{tier}-{k}', pk)); regel(f'.tf-{tier} .{k}', f'tf-{tier}-{k}', D)
    pk = zyklen({}, D, 0, ende, 1.3, wippen()); pk.update(posen.get('rumpf', {})); pk.setdefault(100, 'none')
    K.append(kf(f'tf-{tier}-rumpf', pk)); regel(f'.tf-{tier} .rumpf', f'tf-{tier}-rumpf', D)
    pk = zyklen({}, D, 0, ende, 1.3, [(0, 'none'), (0.25, 'rotate(-2deg) translateY(0.3px)'), (0.5, 'none'), (0.75, 'rotate(2deg) translateY(0.3px)'), (1, 'none')])
    pk.update(posen.get('kopf', {})); pk.setdefault(100, 'none')
    K.append(kf(f'tf-{tier}-kopf', pk)); regel(f'.tf-{tier} .kopf', f'tf-{tier}-kopf', D)
    for k in ('haltung', 'gerade'):
        K.append(kf(f'tf-{tier}-{k}', posen[k])); regel(f'.tf-{tier} .{k}', f'tf-{tier}-{k}', D)

W = 58  # Braunbär: so weit richtet er sich auf
hoch = {0: 'none', 34: 'none', 38: 'translateX(-6px) rotate(20deg)', 42: f'translateX(-16px) rotate({W}deg)', 44: f'translateX(-16px) rotate({W - 3}deg)', 46: f'translateX(-16px) rotate({W}deg)',
        80: f'translateX(-16px) rotate({W}deg)', 84: 'translateX(-9px) rotate(30deg)', 87: 'rotate(-2deg)', 89: 'none', 100: 'none'}
gerade = {p: ('rotate(-' + v.split('rotate(')[1]).replace('--', '') if 'rotate' in v else 'none' for p, v in hoch.items()}
schnuppern = {36: 'none', 47: 'none', 50: 'translateY(-0.6px) rotate(-6deg)', 52: 'rotate(-3deg)', 54: 'translateY(-0.6px) rotate(-7deg)', 56: 'rotate(-2deg)',
              62: 'rotate(4deg)', 66: 'rotate(6deg)', 70: 'translateY(-0.5px) rotate(-5deg)', 72: 'rotate(-2deg)', 76: 'none', 100: 'none'}
arme = {36: 'none', 40: 'rotate(-20deg)', 44: 'rotate(-45deg) scaleY(0.8)', 60: 'rotate(-55deg) scaleY(0.8)', 70: 'rotate(-40deg) scaleY(0.8)', 80: 'rotate(-45deg) scaleY(0.8)', 86: 'rotate(-10deg)', 89: 'none'}
hinten = {36: 'none', 42: f'rotate(-{W}deg)', 80: f'rotate(-{W}deg)', 84: 'rotate(-30deg)', 87: 'rotate(2deg)', 89: 'none'}
baer_laufen('braunbaer', 32.5, {'haltung': hoch, 'gerade': gerade, 'kopf': schnuppern, 'nah1': arme, 'fern1': arme, 'nah2': hinten, 'fern2': hinten})

S_ = 20  # Eisbär: Hinterteil sinkt beim Hinsetzen
sitz = {0: 'none', 34: 'none', 38: 'rotate(10deg)', 41: f'rotate({S_ + 2}deg)', 43: f'rotate({S_}deg)', 84: f'rotate({S_}deg)', 87: 'rotate(8deg)', 89: 'none', 100: 'none'}
gerade = {p: (v.replace('rotate(', 'rotate(-') if 'rotate' in v else 'none') for p, v in sitz.items()}
winken = {36: 'none', 44: 'none', 47: 'rotate(50deg) scaleY(0.85)', 50: 'rotate(70deg) scaleY(0.85)'}
zyklen(winken, D, 50, 76, 0.5, [(0, 'rotate(70deg) scaleY(0.85)'), (0.5, 'rotate(95deg) scaleY(0.85)'), (1, 'rotate(70deg) scaleY(0.85)')])
winken.update({80: 'rotate(30deg)', 84: 'none'})
sitzbeine = {36: 'none', 41: 'rotate(50deg) scaleY(0.7)', 43: 'rotate(72deg) scaleY(0.55)', 84: 'rotate(72deg) scaleY(0.55)', 87: 'rotate(20deg)', 89: 'none'}
vorn = {36: 'none', 41: f'rotate(-{S_}deg)', 84: f'rotate(-{S_}deg)', 87: 'none'}
kopf = {36: 'none', 50: 'rotate(-5deg)', 58: 'rotate(5deg)', 66: 'rotate(-5deg)', 74: 'rotate(4deg)', 80: 'none', 100: 'none'}
baer_laufen('eisbaer', 32.5, {'haltung': sitz, 'gerade': gerade, 'kopf': kopf, 'nah1': winken, 'fern1': vorn, 'nah2': sitzbeine, 'fern2': sitzbeine})
regel('.tf .ohr1', 'tf-ohr1', 6)
regel('.tf .ohr2', 'tf-ohr2', 6, versatz(2))
K.append(kf('tf-ohr1', {0: 'none', 70: 'none', 72: 'rotate(-10deg)', 74: 'rotate(-14deg)', 76: 'rotate(-4deg)', 78: 'rotate(-8deg)', 80: 'none', 100: 'none'}))
K.append(kf('tf-ohr2', {0: 'none', 70: 'none', 72: 'rotate(10deg)', 74: 'rotate(14deg)', 76: 'rotate(4deg)', 78: 'rotate(8deg)', 80: 'none', 100: 'none'}))

# ---- Möwe ----
regel('.tf-moewe .gleiten', 'tf-gleiten', 3.4)
regel('.tf-moewe .fluegel', 'tf-moewenschlag', 3.4)
regel('.tf-moewe .fluegel2', 'tf-moewenschlag', 3.4, versatz(0.08))
K.append(kf('tf-gleiten', {0: 'none', 25: 'translateY(-0.7px) rotate(-1.5deg)', 50: 'translateY(-1.2px) rotate(-3deg)', 75: 'translateY(-0.5px) rotate(-1deg)', 100: 'none'}))
K.append(kf('tf-moewenschlag', {0: 'scaleY(0.75)', 5: 'scaleY(0.95)', 10: 'scaleY(1.05)', 15: 'scaleY(0.3)', 20: 'scaleY(-0.55)', 25: 'scaleY(0.3)', 30: 'scaleY(1.05)', 35: 'scaleY(0.3)', 40: 'scaleY(-0.55)', 45: 'scaleY(0.2)', 50: 'scaleY(0.75)', 75: 'scaleY(0.82)', 100: 'scaleY(0.75)'}))

# Klecks: nur in der Landschaft. Dauer 16 s wie der Flug quer durchs Bild (style.css .flug-quer).
# Nach dem Aufprall wandert der Klecks gegen die Flugrichtung mit, damit er am Boden liegen bleibt.
R.append('.tf-moewe .klecks { display: none; }')
R.append('.landschaft .tf-moewe .klecks { display: inline; }')
R.append('.tf-moewe .platsch { transform: scale(0); }')
SA = lambda o, t: f'opacity: {o}; transform: {t};'
TEMPO = 7.52  # Figureneinheiten je Prozent (520 Landschaftseinheiten / 16 s, Figur 22 breit)
kl = {0: SA(0, 'none'), 39.9: SA(0, 'none'), 40: SA(1, 'none'), 42: SA(1, 'translate(3px, 15px)'), 44: SA(1, 'translate(8px, 56px)'), 46: SA(1, 'translate(14px, 123px)'),
      76: SA(1, f'translate({14 + TEMPO * 30:.1f}px, 123px)'), 78: SA(0, f'translate({14 + TEMPO * 32:.1f}px, 123px)'), 100: SA(0, 'none')}
K.append(kf('tf-moewe-klecks', kl)); regel('.tf-moewe .klecks', 'tf-moewe-klecks', 16, 'animation-timing-function: linear;')
K.append(kf('tf-moewe-tropfen', {0: 'none', 41: 'scale(0.9, 1.1)', 45.9: 'scale(0.85, 1.25)', 46: 'scale(0)', 100: 'scale(0)'}))
regel('.tf-moewe .tropfen', 'tf-moewe-tropfen', 16, 'animation-timing-function: linear;')
K.append(kf('tf-moewe-platsch', {0: 'scale(0)', 45.9: 'scale(0)', 46.6: 'scale(1.35, 0.8)', 47.6: 'scale(0.95, 1.05)', 48.4: 'none', 100: 'none'}))
regel('.tf-moewe .platsch', 'tf-moewe-platsch', 16, 'animation-timing-function: linear;')

# ---- Rotkehlchen ----
regel('.tf-rotkehlchen .hopsen', 'tf-hopsen-rk', 7)
regel('.tf-rotkehlchen .picken', 'tf-picken', 7)
regel('.tf-rotkehlchen .fluegel', 'tf-flattern-kurz', 7)
K.append(kf('tf-hopsen-rk', {0: 'none', 7: 'none', 8: 'scale(1.04, 0.94)', 9.5: 'translateY(-2.5px)', 11: 'translateY(-3.5px)', 12.5: 'translateY(-1.5px)', 14: 'scale(1.04, 0.95)', 15: 'none',
                             16: 'scale(1.04, 0.94)', 17.5: 'translateY(-2.5px)', 19: 'translateY(-3.5px)', 20.5: 'translateY(-1.5px)', 22: 'scale(1.04, 0.95)', 23: 'none', 100: 'none'}))
K.append(kf('tf-picken', {0: 'none', 33: 'none', 35: 'rotate(-12deg)', 37: 'rotate(-30deg)', 38.5: 'rotate(-26deg)', 40: 'rotate(-6deg)', 42: 'none', 44: 'rotate(-14deg)', 46: 'rotate(-30deg)', 47.5: 'rotate(-26deg)', 49: 'rotate(-6deg)', 51: 'none', 100: 'none'}))
K.append(kf('tf-flattern-kurz', {0: 'none', 68: 'none', 69: 'rotate(-35deg)', 70: 'rotate(-65deg)', 71: 'rotate(-30deg)', 72: 'rotate(5deg)', 73: 'rotate(-35deg)', 74: 'rotate(-65deg)', 75: 'rotate(-30deg)',
                                 76: 'rotate(5deg)', 77: 'rotate(-35deg)', 78: 'rotate(-60deg)', 79: 'rotate(-30deg)', 80: 'rotate(3deg)', 82: 'none', 100: 'none'}))

# ---- Katze ----
beine('katze', 1.4, 12)
regel('.tf-katze .rumpf', 'tf-wippen', 1.4)

# ---- Hund: trabt (diagonale Beinpaare), setzt sich richtig hin, wedelt ----
D = 10
SITZ = 'translateY(5.4px) rotate(30deg)'
K.append(kf('tf-hund-haltung', {0: 'none', 44: 'none', 47: 'translateY(1.5px) rotate(10deg)', 50: 'translateY(4px) rotate(24deg)', 52: 'translateY(5.8px) rotate(31deg)',
                                54: SITZ, 88: SITZ, 90: 'translateY(4.5px) rotate(24deg)', 93: 'translateY(1.5px) rotate(8deg)', 95: 'translateY(-0.3px) rotate(-1deg)', 96.5: 'none', 100: 'none'}))
regel('.tf-hund .haltung', 'tf-hund-haltung', D)
vorn_sitz = {45: 'none', 47: 'rotate(-10deg)', 50: 'rotate(-24deg)', 52: 'rotate(-31deg)', 54: 'rotate(-30deg)', 88: 'rotate(-30deg)', 90: 'rotate(-24deg)', 93: 'rotate(-8deg)', 96.5: 'none'}
hinten_sitz = {45: 'none', 48: 'rotate(20deg) scaleY(0.9)', 51: 'rotate(60deg) scaleY(0.75)', 54: 'rotate(78deg) scaleY(0.62)', 88: 'rotate(78deg) scaleY(0.62)',
               91: 'rotate(40deg) scaleY(0.8)', 94: 'rotate(8deg)', 96.5: 'none'}
for k, ph, sitz in (('nahvorn', 0, vorn_sitz), ('fernhinten', 0, hinten_sitz), ('fernvorn', 0.5, vorn_sitz), ('nahhinten', 0.5, hinten_sitz)):
    pk = zyklen({}, D, 0, 43.2, 0.6, versetzt(schritt(20), ph))
    pk.update(sitz); pk[100] = pk[0]
    K.append(kf(f'tf-hund-{k}', pk)); regel(f'.tf-hund .{k}', f'tf-hund-{k}', D)
pk = zyklen({}, D, 0, 43.2, 0.6, wippen(0.5)); pk[100] = 'none'
K.append(kf('tf-hund-rumpf', pk)); regel('.tf-hund .rumpf', 'tf-hund-rumpf', D)
pk = zyklen({}, D, 0, 43.2, 0.6, [(0, 'none'), (0.25, 'rotate(-3deg)'), (0.5, 'none'), (0.75, 'rotate(2deg)'), (1, 'none')])
pk.update({46: 'none', 52: 'rotate(-24deg)', 56: 'rotate(-22deg)', 62: 'rotate(-26deg)', 70: 'rotate(-20deg)', 78: 'rotate(-25deg)', 88: 'rotate(-24deg)', 93: 'rotate(-6deg)', 96.5: 'none', 100: 'none'})
K.append(kf('tf-hund-kopf', pk)); regel('.tf-hund .kopf', 'tf-hund-kopf', D)
pk = zyklen({}, D, 0, 43.2, 0.6, pendel(12))
pk.update({45: 'none', 54: 'rotate(40deg)'})
zyklen(pk, D, 54, 88, 0.3, [(0, 'rotate(40deg)'), (0.5, 'rotate(75deg)'), (1, 'rotate(40deg)')])
pk.update({92: 'none', 100: pk[0]})
K.append(kf('tf-hund-rute', pk)); regel('.tf-hund .rute', 'tf-hund-rute', D)
regel('.tf-hund .hecheln', 'tf-hecheln', 0.4)
regel('.tf-hund .ohr', 'tf-pendel9', 0.6)
K.append(kf('tf-hecheln', einmal([(0, 'none'), (0.25, 'scaleY(1.2)'), (0.5, 'scaleY(1.38)'), (0.75, 'scaleY(1.15)'), (1, 'none')])))

# ---- Kamel: geht, legt sich hin, schläft ----
D = 16
for k, ph in (('bein1', 0), ('bein2', 0.5)):
    pk = zyklen({}, D, 0, 33.75, 1.8, versetzt(schritt(13), ph))
    pk.update({36: 'none', 100: pk[0]})
    K.append(kf(f'tf-kamel-{k}', pk)); regel(f'.tf-kamel .{k}', f'tf-kamel-{k}', D)
pk = zyklen({}, D, 0, 33.75, 1.8, pendel(1.5)); pk.update({36: 'none', 100: pk[0]})
K.append(kf('tf-kamel-rumpf', pk)); regel('.tf-kamel .rumpf', 'tf-kamel-rumpf', D)
pk = {0: 'none', 38: 'none', 41: 'translateY(2.5px) rotate(-4deg)', 44: 'translateY(4.5px) rotate(-5deg)', 47: 'translateY(6px) rotate(2deg)', 49: 'translateY(7.2px)', 50.5: 'translateY(6.8px)'}
zyklen(pk, D, 51, 87, 3, [(0, 'translateY(6.8px)'), (0.4, 'translateY(6.4px) scaleY(1.015)'), (0.55, 'translateY(6.4px) scaleY(1.015)'), (1, 'translateY(6.8px)')])
pk.update({89: 'translateY(5px) rotate(4deg)', 92: 'translateY(2px) rotate(3deg)', 95: 'translateY(0.5px)', 97: 'none', 100: 'none'})
K.append(kf('tf-kamel-liegen', pk)); regel('.tf-kamel .liegen', 'tf-kamel-liegen', D)
R.append('.tf-kamel .knie { transform: scale(0); }')
K.append(kf('tf-kamel-knie', {0: 'scale(0)', 46: 'scale(0)', 49: 'scale(1, 0.6)', 50: 'none', 88: 'none', 90: 'scale(0)', 100: 'scale(0)'}))
regel('.tf-kamel .knie', 'tf-kamel-knie', D)
pk = {0: 'opacity: 0; transform: none;', 54: 'opacity: 0; transform: none;'}
zyklen(pk, D, 54, 86, 2.5, [(0, 'opacity: 0; transform: translate(4px, 8px) scale(0.6);'), (0.2, 'opacity: 1; transform: translate(3px, 5px) scale(0.8);'),
                            (0.7, 'opacity: 1; transform: translate(1px, 1px) scale(1);'), (0.99, 'opacity: 0; transform: translate(0, -1px) scale(1.1);')])
pk.update({87: 'opacity: 0; transform: none;', 100: 'opacity: 0; transform: none;'})
K.append(kf('tf-kamel-zzz', pk)); regel('.tf-kamel .zzz', 'tf-kamel-zzz', D)
R.append('.tf-kamel .zzz { opacity: 0; }')
K.append(kf('tf-kamel-auge', {0: 'none', 20: 'none', 21: 'scaleY(0.1)', 22: 'none', 44: 'none', 47: 'scaleY(0.5)', 49: 'scaleY(0.12)', 88: 'scaleY(0.12)', 90: 'scaleY(0.6)', 91: 'none', 100: 'none'}))
regel('.tf-kamel .auge', 'tf-kamel-auge', D)

# ---- Eichhörnchen: fängt eine Nuss, hüpft vor Freude, futtert sie ----
D = 10
NB = 'opacity: 1; transform: none;'
K.append(kf('tf-eh-nuss', {0: 'opacity: 0; transform: translate(-3px, -24px) rotate(-260deg);', 3: 'opacity: 0; transform: translate(-3px, -24px) rotate(-260deg);',
    4: 'opacity: 1; transform: translate(-3px, -24px) rotate(-260deg);', 8: 'opacity: 1; transform: translate(-2.6px, -20px) rotate(-210deg);',
    11: 'opacity: 1; transform: translate(-2px, -14px) rotate(-150deg);', 13.5: 'opacity: 1; transform: translate(-1.2px, -7px) rotate(-80deg);',
    15.5: 'opacity: 1; transform: translate(-0.4px, -1.5px) rotate(-20deg);', 16.5: NB, 42: NB, 52: 'opacity: 1; transform: scale(0.85);', 62: 'opacity: 1; transform: scale(0.68);',
    72: 'opacity: 1; transform: scale(0.5);', 82: 'opacity: 1; transform: scale(0.32);', 86: 'opacity: 1; transform: scale(0.15);', 87: 'opacity: 0; transform: scale(0.1);',
    100: 'opacity: 0; transform: translate(-3px, -24px) rotate(-260deg);'}))
regel('.tf-eichhoernchen .nuss', 'tf-eh-nuss', D)
R.append('.tf-eichhoernchen .nuss { opacity: 0; }')
pk = {0: 'none', 4: 'none', 8: 'rotate(6deg)', 12: 'rotate(10deg)', 15.5: 'rotate(5deg)', 16.5: 'rotate(-4deg)', 18: 'none', 40: 'none'}
zyklen(pk, D, 42, 86, 0.32, [(0, 'none'), (0.3, 'rotate(-3deg)'), (0.5, 'rotate(-5deg) translateY(0.2px)'), (0.75, 'rotate(-2deg)'), (1, 'none')])
pk[100] = 'none'
K.append(kf('tf-eh-knabbern', pk)); regel('.tf-eichhoernchen .knabbern', 'tf-eh-knabbern', D)
pk = {0: 'none', 16: 'none', 17: 'scale(1.05, 0.92)', 18.5: 'none'}
hops = [(0, 'none'), (0.12, 'scale(1.06, 0.9)'), (0.3, 'translateY(-3.5px) scale(0.96, 1.06)'), (0.5, 'translateY(-5.5px) rotate(-4deg)'),
        (0.7, 'translateY(-3px) rotate(2deg)'), (0.86, 'scale(1.06, 0.92)'), (1, 'none')]
zyklen(pk, D, 20, 38, 0.6, hops)
pk[100] = 'none'
K.append(kf('tf-eh-hopsen', pk)); regel('.tf-eichhoernchen .hopsen', 'tf-eh-hopsen', D)
pk = zyklen({}, D, 0, 19.2, 2.4, pendel(6))
zyklen(pk, D, 19.2, 38.4, 0.4, pendel(16))
zyklen(pk, D, 38.4, 100, 2.4, pendel(6))
K.append(kf('tf-eh-schwanz', pk)); regel('.tf-eichhoernchen .schwanz', 'tf-eh-schwanz', D)

# ---- Schneehase ----
regel('.tf-schneehase .hoppeln', 'tf-hoppeln', 4.5)
K.append(kf('tf-hoppeln', {0: 'none', 56: 'none', 59: 'scale(1.03, 0.96)', 62: 'scale(1.06, 0.9)', 65: 'translateY(-2.5px) rotate(-5deg) scale(0.96, 1.06)', 68: 'translateY(-5px) rotate(-6deg) scale(0.97, 1.05)',
                           71: 'translateY(-5.5px) rotate(-2deg)', 74: 'translateY(-2.5px) rotate(2deg)', 77: 'scale(1.06, 0.92)', 80: 'scale(0.99, 1.02)', 83: 'none', 100: 'none'}))

# ---- Marienkäfer ----
regel('.tf-marienkaefer .krabbeln', 'tf-pendel3', 1.3)
regel('.tf-marienkaefer .beine', 'tf-pendel4', 0.3)
regel('.tf-marienkaefer .deckel1', 'tf-deckel1', 11)
regel('.tf-marienkaefer .deckel2', 'tf-deckel2', 11)
R.append('.tf-marienkaefer .hautfluegel1, .tf-marienkaefer .hautfluegel2 { transform: scale(0); }')
regel('.tf-marienkaefer .hautfluegel1, .tf-marienkaefer .hautfluegel2', 'tf-hautfluegel', 11)
K.append(kf('tf-deckel1', {0: 'none', 70: 'none', 72: 'rotate(10deg)', 74: 'rotate(26deg)', 75: 'rotate(30deg)', 76: 'rotate(28deg)', 87: 'rotate(28deg)', 89: 'rotate(18deg)', 91: 'rotate(4deg)', 92: 'none', 100: 'none'}))
K.append(kf('tf-deckel2', {0: 'none', 70: 'none', 72: 'rotate(-10deg)', 74: 'rotate(-26deg)', 75: 'rotate(-30deg)', 76: 'rotate(-28deg)', 87: 'rotate(-28deg)', 89: 'rotate(-18deg)', 91: 'rotate(-4deg)', 92: 'none', 100: 'none'}))
pk = {0: 'scale(0)', 71: 'scale(0)', 74: 'scale(0.7)'}
zyklen(pk, 11, 75, 87, 0.22, [(0, 'none'), (0.5, 'scale(0.82, 1)'), (1, 'none')])
pk.update({89: 'scale(0.5)', 91: 'scale(0)', 100: 'scale(0)'})
K.append(kf('tf-hautfluegel', pk))

# ---- Schildkröte ----
beine('schildkroete', 2.6, 8)
regel('.tf-schildkroete .kopf', 'tf-einziehen', 15)
K.append(kf('tf-einziehen', {0: 'none', 68: 'none', 70: 'translateX(0.5px)', 72: 'translateX(2.5px)', 74: 'translateX(4px)', 86: 'translateX(4px)', 88: 'translateX(3.4px)', 90: 'translateX(2px)', 92: 'translateX(0.4px)', 94: 'translateX(-0.3px)', 96: 'none', 100: 'none'}))

# ---- Ameise: sechs Beine im Dreifuß-Gang, läuft hin und her ----
A = [(0, 'rotate(12deg)'), (0.2, 'rotate(5deg)'), (0.4, 'rotate(-6deg)'), (0.5, 'rotate(-12deg)'), (0.62, 'rotate(-5deg) scaleY(0.88)'), (0.75, 'rotate(3deg) scaleY(0.84)'), (0.88, 'rotate(10deg) scaleY(0.94)'), (1, 'rotate(12deg)')]
K.append(kf('tf-ameisenbein', einmal(A)))
regel('.tf-ameise .beinA', 'tf-ameisenbein', 0.34)
regel('.tf-ameise .beinB', 'tf-ameisenbein', 0.34, versatz(0.17))
regel('.tf-ameise .rumpf', 'tf-wippen', 0.34)
regel('.tf-ameise .fuehler', 'tf-pendel12', 1.1)
regel('.tf-ameise .fuehler2', 'tf-pendel12', 1.1, versatz(0.4))
regel('.tf-ameise .umher', 'tf-ameise-umher', 12, 'animation-timing-function: linear;')
K.append(kf('tf-ameise-umher', {0: 'none', 44: 'translateX(-9px)', 48.5: 'translateX(-9px)', 94: 'none', 100: 'none'}))
# Umdrehen: Seitenansicht wird schmal und blendet aus, Vorderansicht blendet ein (schaut dich an), dann andersherum weiter
SA = lambda o, t: f'opacity: {o}; transform: {t};'
K.append(kf('tf-ameise-seite', {0: SA(1, 'none'), 44: SA(1, 'none'), 45.2: SA(0, 'scaleX(0.45)'), 47.3: SA(0, 'scaleX(-0.45)'), 48.5: SA(1, 'scaleX(-1)'),
                                94: SA(1, 'scaleX(-1)'), 95.2: SA(0, 'scaleX(-0.45)'), 97.3: SA(0, 'scaleX(0.45)'), 98.5: SA(1, 'none'), 100: SA(1, 'none')}))
K.append(kf('tf-ameise-vorn', {0: SA(0, 'scaleX(0.5)'), 44.4: SA(0, 'scaleX(0.5)'), 45.4: SA(1, 'none'), 46: SA(1, 'translateY(-0.4px)'), 46.6: SA(1, 'none'), 47.6: SA(0, 'scaleX(0.5)'),
                               94.4: SA(0, 'scaleX(0.5)'), 95.4: SA(1, 'none'), 96: SA(1, 'translateY(-0.4px)'), 96.6: SA(1, 'none'), 97.6: SA(0, 'scaleX(0.5)'), 100: SA(0, 'scaleX(0.5)')}))
R.append('.tf-ameise .vorn { opacity: 0; }')
regel('.tf-ameise .seite', 'tf-ameise-seite', 12, 'animation-timing-function: linear;')
regel('.tf-ameise .vorn', 'tf-ameise-vorn', 12, 'animation-timing-function: linear;')

# ---- Spinne: seilt sich ab, baumelt, klettert wieder hoch ----
D = 11
lage = {0: -16, 8: -16, 12: -12, 16: -6, 20: 0.8, 22: -0.8, 24: 0.4, 26: 0}
for i, p in enumerate(range(28, 70, 6)):
    lage[p] = -0.5 if i % 2 else 0
lage.update({70: 0, 72: -2.5, 73.5: -3, 75: -5.5, 76.5: -6, 78: -8.5, 79.5: -9, 81: -11.5, 82.5: -12, 84: -14.5, 86: -16, 100: -16})
K.append(kf('tf-spinne-seil', {p: f'translateY({v}px)' for p, v in lage.items()}))
K.append(kf('tf-spinne-faden', {p: f'scaleY({max(0.05, (18 + v) / 18):.3f})' for p, v in lage.items()}))
regel('.tf-spinne .seil', 'tf-spinne-seil', D)
regel('.tf-spinne .faden', 'tf-spinne-faden', D)
regel('.tf-spinne .pendeln', 'tf-pendel3', 3.6)
pk = {0: 'none'}
zyklen(pk, D, 0, 30, 0.44, pendel(10)); pk[30] = 'none'
zyklen(pk, D, 30, 70, 2.2, pendel(4))
zyklen(pk, D, 70, 86, 0.66, pendel(16)); pk[86] = 'none'
zyklen(pk, D, 86, 100, 2.2, pendel(4)); pk[100] = 'none'
K.append(kf('tf-spinne-beine', pk))
regel('.tf-spinne .beine_a', 'tf-spinne-beine', D)
regel('.tf-spinne .beine_b', 'tf-spinne-beine', D, versatz(0.22))

# ---- Seehund ----
regel('.tf-seehund .rollen', 'tf-pendel3', 5)
regel('.tf-seehund .flosse', 'tf-klatschen', 5)
K.append(kf('tf-klatschen', {0: 'none', 50: 'none', 52: 'rotate(-15deg)', 54: 'rotate(-28deg)', 56: 'rotate(-10deg)', 58: 'none', 60: 'rotate(-15deg)', 62: 'rotate(-28deg)', 64: 'rotate(-10deg)', 66: 'none', 100: 'none'}))

# ---- Fledermaus ----
regel('.tf-fledermaus .schweben', 'tf-schweben', 0.9)
regel('.tf-fledermaus .fluegel1', 'tf-fm1', 0.45)
regel('.tf-fledermaus .fluegel2', 'tf-fm2', 0.45)
K.append(kf('tf-fm1', {0: 'none', 25: 'rotate(15deg) scale(0.96)', 50: 'rotate(28deg) scale(0.9)', 75: 'rotate(12deg) scale(0.96)', 100: 'none'}))
K.append(kf('tf-fm2', {0: 'none', 25: 'rotate(-15deg) scale(0.96)', 50: 'rotate(-28deg) scale(0.9)', 75: 'rotate(-12deg) scale(0.96)', 100: 'none'}))

# ---- Kuh: Kopf runter, Gras abreißen, kauen ----
D = 12
pk = {0: 'none', 8: 'none', 11: 'translateY(0.6px) rotate(-14deg)', 14: 'translateY(2px) rotate(-36deg)', 17: 'translateY(3px) rotate(-50deg)', 19: 'translateY(3.2px) rotate(-52deg)',
      21: 'translateY(3px) rotate(-48deg)', 23: 'translateY(3.3px) rotate(-53deg)', 25: 'translateY(2.8px) rotate(-46deg)', 27: 'translateY(3.3px) rotate(-53deg)',
      29: 'translateY(2.4px) rotate(-38deg)', 32: 'translateY(1px) rotate(-18deg)', 35: 'rotate(-4deg)', 37: 'none'}
zyklen(pk, D, 38, 78, 0.8, [(0, 'none'), (0.25, 'rotate(-2deg) translateY(0.2px)'), (0.5, 'rotate(-3.5deg) translateY(0.35px)'), (0.75, 'rotate(-1.5deg) translateY(0.15px)'), (1, 'none')])
pk[100] = 'none'
K.append(kf('tf-kuh-grasen', pk)); regel('.tf-kuh .grasen', 'tf-kuh-grasen', D)
R.append('.tf-kuh .happen { transform: scale(0); }')
K.append(kf('tf-kuh-happen', {0: 'scale(0)', 28.9: 'scale(0)', 29: 'none', 38: 'none', 48: 'scale(0.8)', 58: 'scale(0.6)', 68: 'scale(0.35)', 76: 'scale(0.1)', 78: 'scale(0)', 100: 'scale(0)'}))
regel('.tf-kuh .happen', 'tf-kuh-happen', D)
K.append(kf('tf-kuh-halm', {0: 'none', 23: 'rotate(-6deg)', 25: 'rotate(4deg) scaleY(1.05)', 27: 'rotate(-8deg) scaleY(1.08)', 28.9: 'rotate(-10deg) scaleY(1.1)', 29: 'scaleY(0)', 88: 'scaleY(0)', 92: 'scaleY(0.3)', 96: 'scaleY(0.75)', 100: 'none'}))
regel('.tf-kuh .halm', 'tf-kuh-halm', D)
for k, ph in (('bein1', 0), ('bein2', 0.6)):
    K.append(kf(f'tf-kuh-{k}', {0: 'none', 82 + ph * 5: 'none', 84 + ph * 5: 'rotate(6deg) scaleY(0.92)', 86 + ph * 5: 'rotate(12deg) scaleY(0.95)', 88 + ph * 5: 'rotate(4deg)', 90 + ph * 5: 'none', 100: 'none'}))
    regel(f'.tf-kuh .{k}', f'tf-kuh-{k}', D)

css = '''/* ==========================================================================
   tiere.css – Bewegungen der Tierfiguren aus js/tierbilder.js
   (AUTOMATISCH ERZEUGT von werkzeuge/tierbilder_bauen.py – dort ändern)

   Jede Figur ist ein kleines SVG (Fluent Emoji, MIT) mit beweglichen Teilen.
   Die Teile haben Klassen wie .bein1, .fluegel, .kopf; ihr Drehpunkt steht
   direkt am Teil (transform-origin). --v verschiebt den Start je Figur,
   damit nicht alle Tiere im Gleichtakt zappeln.
   ========================================================================== */

.tf { display: inline-block; overflow: visible; }
.tf g { transform-box: view-box; animation-delay: var(--v, 0s); animation-iteration-count: infinite; animation-timing-function: ease-in-out; }

''' + '\n'.join(R) + '\n\n' + '\n'.join(K) + '''
/* Wer weniger Bewegung möchte, bekommt ruhige Figuren */
@media (prefers-reduced-motion: reduce) {
  .tf g { animation: none !important; }
}
.tf.ruhig g { animation-play-state: paused; }
'''
open(os.path.join(ROOT, 'css', 'tiere.css'), 'w', encoding='utf-8', newline='\n').write(css)
print('css ok', len(css), 'Zeichen,', len(K), 'Bewegungen')
