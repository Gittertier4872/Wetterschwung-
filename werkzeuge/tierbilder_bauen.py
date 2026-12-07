# Baut js/tierbilder.js (Figuren) und css/tiere.css (Bewegungen)
# Aufruf im Projektordner:  python werkzeuge/tierbilder_bauen.py .
# aus den Fluent-Emoji-Vorlagen (MIT) in bilder/tiere/vorlagen/
import re, json, sys, os, math

ROOT = sys.argv[1]
VORL = os.path.join(ROOT, 'bilder', 'tiere', 'vorlagen')

def pfade(datei):
    t = open(os.path.join(VORL, datei + '.svg'), encoding='utf-8').read()
    return re.findall(r'<path [^>]*?/>', t)

def P(datei, *idx):
    ps = pfade(datei)
    return ''.join(ps[i] for i in idx)

def G(k, o, *t, a=''):
    return {'k': k, 'o': o, 't': list(t), 'a': a}

def S(a, *t):
    """statische Gruppe ohne Bewegung, z. B. mit transform oder clip-path"""
    return G(None, None, *t, a=a)

BODEN = '<clipPath id="{{id}}b"><rect x="-10" y="-20" width="55" height="50.6"/></clipPath>'

# ---------- Zusatzteile im flachen Fluent-Stil ----------
ENTE_BEIN = lambda x: (
    f'<path d="M{x} 28.5V33.2" stroke="#FF822D" stroke-width="1.3" stroke-linecap="round"/>'
    f'<path d="M{x+0.6} 33.6L{x-3.4} 33.8Q{x-3.9} 33.2 {x-3} 32.6L{x} 32.4Z" fill="#FF822D"/>')

VOGEL_FLUEGEL = lambda farbe: f'<path d="M13 14.5C15.5 11.5 21.5 11.8 25.5 14.5L29 18C24 19.6 17 19.4 14 17.6C12.8 16.9 12.5 15.6 13 14.5Z" fill="{farbe}"/>'

MK_FLUEGEL = '<path d="M16 11C10 12 4 18 5 26C6 29 10 29 12 25C14 21 15.5 16 16 11Z" fill="#AEDDFF" opacity="0.75"/>'

# Schneckenhaus: echte Spirale
def spirale(cx, cy, r0, r1, windungen, start=-0.6):
    n = 90
    pts = []
    for i in range(n + 1):
        t = i / n
        w = start + t * windungen * 2 * math.pi
        r = r0 + (r1 - r0) * t
        pts.append((cx + r * math.cos(w), cy + r * math.sin(w)))
    return 'M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in pts)

SPIR = spirale(19.6, 17.2, 0.5, 8.3, 2.25)
SCHNECKENHAUS = (
    '<circle cx="19.6" cy="17.2" r="10.6" fill="#8C5543"/>'
    '<circle cx="19.1" cy="16.6" r="9.9" fill="#D3883E"/>'
    f'<path d="{SPIR}" stroke="#8C5543" stroke-width="1.5" stroke-linecap="round" fill="none"/>'
    f'<path d="{spirale(19.6, 17.2, 1.3, 9.1, 2.0, -0.1)}" stroke="#F3AD61" stroke-width="0.55" stroke-linecap="round" fill="none" opacity="0.8"/>'
    '<ellipse cx="14.3" cy="10.6" rx="1.6" ry="0.8" transform="rotate(-38 14.3 10.6)" fill="#FFDEA7" opacity="0.85"/>')

# Ameise: sechs Beine (3 vorne sichtbar, 3 dahinter dunkler)
def ameisenbein(d, farbe):
    return f'<path d="{d}" stroke="{farbe}" stroke-width="1.15" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
AB_NAH, AB_FERN = '#533566', '#321B41'
AMEISE_BEINE = {
    'fern1': ameisenbein('M15 17L11.5 21L9.8 29.6', AB_FERN),
    'fern2': ameisenbein('M16 17.5L17.2 23L17.6 29.6', AB_FERN),
    'fern3': ameisenbein('M16.6 17L22.5 21L25.6 29.6', AB_FERN),
    'nah1': ameisenbein('M15.5 17.8L10 20.8L7.4 29.6', AB_NAH),
    'nah2': ameisenbein('M16 18L14.4 23.2L14.4 29.6', AB_NAH),
    'nah3': ameisenbein('M16.6 17.8L20.3 22.3L22.2 29.6', AB_NAH),
}


# ---------- Frosch von der Seite (neu, feiner) ----------
FG, FGD, FGM, FGB = '#00D26A', '#00A35A', '#00C462', '#00B85E'
FROSCH = {
    'fernfuss': f'<path d="M23.5 29.1L29.6 29.5L28.4 28.2Z" fill="{FGD}"/>',
    'koerper': f'<path d="M3.4 17.4C3.6 14.8 5.4 12.6 8.1 11.7C11 10.8 14.2 11.1 17.2 12.3C21.6 14.1 25.6 17.3 26.9 21.5C27.7 24.3 26.1 27 22.8 27.4L12 27.6C8.4 27.6 6.3 25.5 5.3 22.6C4.8 21 3.9 19.5 3.4 17.4Z" fill="{FG}"/>'
               f'<ellipse cx="17.6" cy="14.8" rx="1.5" ry="0.9" transform="rotate(20 17.6 14.8)" fill="{FGD}"/>'
               f'<ellipse cx="21.8" cy="17.6" rx="1.2" ry="0.75" transform="rotate(32 21.8 17.6)" fill="{FGD}"/>'
               f'<circle cx="14.8" cy="17.4" r="0.7" fill="{FGD}"/>'
               f'<circle cx="13.4" cy="14.6" r="1.35" fill="{FGB}"/><circle cx="13.4" cy="14.6" r="0.7" fill="{FGD}"/>',
    'bauch': '<path d="M3.9 18.6C4.9 22.6 7.5 25.8 11.4 26.6L17 26.9C11.6 25.3 7.2 22.4 3.9 18.6Z" fill="#C3EF3C"/>',
    'oberschenkel': f'<path d="M17.4 21.6C18.4 17.9 23.4 16.9 26.4 19.3C28.5 21.1 28.1 24.7 25.4 25.7C22.4 26.7 18.7 25.5 17.4 21.6Z" fill="{FGM}"/>'
                    f'<path d="M20.4 18.6L21.4 25.8M23.8 18.1L24.4 25.6" stroke="{FGD}" stroke-width="0.6" stroke-linecap="round" opacity="0.7"/>',
    'unterschenkel': f'<path d="M27.1 22.7C28.2 25.1 27.4 27.9 24.9 28.7L19.6 29.3C18.7 29.4 18.5 28.4 19.4 28.1L24.1 26.6C25.5 26.2 26.1 24.6 25.3 23.2Z" fill="{FGB}"/>',
    'fuss': f'<path d="M20.6 28.2L14.2 28.7C13.1 28.8 12.7 29.9 13.6 30.1L20.8 30.1Z" fill="{FGB}"/>',
    'arm': f'<path d="M9.8 22.8C9.7 25 9.2 27.4 8.5 28.7L6.4 29.4C5.6 29.7 5.8 30.2 6.6 30.2H10.2C10.6 30.2 10.6 29.6 10.2 29.4C10.9 27.6 11.4 25.3 11.5 23.2Z" fill="{FGM}"/>',
    'mund': '<path d="M3.6 17.8Q6.6 19.6 10.6 18.6" stroke="#1C1C1C" stroke-width="0.55" stroke-linecap="round" fill="none"/><circle cx="4.6" cy="15.6" r="0.35" fill="#1C1C1C"/>',
    'kehle': '<circle cx="6.6" cy="20.6" r="3" fill="#FFF478" opacity="0.9"/>',
    'zunge': '<path d="M4.2 18L-2.6 12.6" stroke="#FF8687" stroke-width="1.1" stroke-linecap="round"/><circle cx="-2.6" cy="12.6" r="0.95" fill="#FF8687"/>',
    'fliege': '<ellipse cx="-2.9" cy="11.6" rx="0.9" ry="0.55" fill="#AEDDFF" opacity="0.85"/><ellipse cx="-2.6" cy="12.6" rx="0.95" ry="0.7" fill="#1C1C1C"/>',
    'augenhuegel': f'<circle cx="9.6" cy="11.8" r="3.1" fill="{FG}"/>',
    'auge': '<circle cx="9.6" cy="11.6" r="2.25" fill="#F9C23C"/><ellipse cx="9.5" cy="11.6" rx="1.35" ry="0.8" fill="#1C1C1C"/><circle cx="8.9" cy="11" r="0.45" fill="#FFFFFF"/>',
}

# ---------- Feuersalamander von oben, quer liegend, Kopf links ----------
SB, SG = '#2B2730', '#FCD53F'
def sb(d):
    return f'<path d="{d}" stroke="{SB}" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
SALAMANDER = {
    'bein_vo': sb('M10.6 14.4L9.8 12L8.2 11.4M9.8 12L9 10.8M9.8 12L9.9 10.6M9.8 12L10.8 11') + f'<circle cx="10.2" cy="13.2" r="0.38" fill="{SG}"/>',
    'bein_vu': sb('M10.6 17.6L9.8 20L8.2 20.6M9.8 20L9 21.2M9.8 20L9.9 21.4M9.8 20L10.8 21') + f'<circle cx="10.2" cy="18.8" r="0.38" fill="{SG}"/>',
    'bein_ho': sb('M17.6 14.6L18.8 12.2L20.6 11.8M18.8 12.2L18.6 10.8M18.8 12.2L19.6 10.9M18.8 12.2L20.4 11') + f'<circle cx="18.2" cy="13.4" r="0.38" fill="{SG}"/>',
    'bein_hu': sb('M17.6 17.4L18.8 19.8L20.6 20.2M18.8 19.8L18.6 21.2M18.8 19.8L19.6 21.1M18.8 19.8L20.4 21') + f'<circle cx="18.2" cy="18.6" r="0.38" fill="{SG}"/>',
    'rumpf': f'<path d="M8.2 14.7C11 13.9 16 13.8 19.8 14.8V17.2C16 18.2 11 18.1 8.2 17.3Z" fill="{SB}"/>'
             f'<ellipse cx="10.8" cy="14.7" rx="0.95" ry="0.42" fill="{SG}"/><ellipse cx="13.6" cy="17.3" rx="0.85" ry="0.42" fill="{SG}"/>'
             f'<ellipse cx="15.9" cy="14.6" rx="0.95" ry="0.42" fill="{SG}"/><ellipse cx="18.4" cy="17.1" rx="0.7" ry="0.38" fill="{SG}"/>'
             f'<circle cx="12.3" cy="15.9" r="0.32" fill="{SG}"/><circle cx="17.1" cy="16.1" r="0.3" fill="{SG}"/>',
    'kopf': f'<path d="M2.6 16C2.6 14.4 4 13.3 5.9 13.3C7.6 13.3 8.6 14 9.2 14.8V17.2C8.6 18 7.6 18.7 5.9 18.7C4 18.7 2.6 17.6 2.6 16Z" fill="{SB}"/>'
            f'<ellipse cx="7.3" cy="14.2" rx="1.2" ry="0.5" fill="{SG}"/><ellipse cx="7.3" cy="17.8" rx="1.2" ry="0.5" fill="{SG}"/>',
    'augen': '<circle cx="4.9" cy="14.1" r="0.75" fill="#1C1C1C"/><circle cx="4.9" cy="17.9" r="0.75" fill="#1C1C1C"/>'
             '<circle cx="4.7" cy="13.85" r="0.22" fill="#FFFFFF"/><circle cx="4.7" cy="17.65" r="0.22" fill="#FFFFFF"/>',
    'schwanz1': f'<path d="M19.4 14.8C21.6 15.1 23.2 15.3 24.6 15.45V16.55C23.2 16.7 21.6 16.9 19.4 17.2Z" fill="{SB}"/><ellipse cx="22" cy="15.5" rx="0.65" ry="0.3" fill="{SG}"/>',
    'schwanz2': f'<path d="M24.4 15.45L28.6 15.8V16.2L24.4 16.55Z" fill="{SB}"/><circle cx="26.2" cy="16.15" r="0.28" fill="{SG}"/>',
    'schwanz3': f'<path d="M28.4 15.8L31.4 16L28.4 16.2Z" fill="{SB}"/>',
}

# ---------- Spinne (süß, von vorn) – seilt sich von oben ab ----------
SP, SPD = '#533566', '#321B41'
def spinnenbein(d):
    return f'<path d="{d}" stroke="{SPD}" stroke-width="0.95" stroke-linecap="round" fill="none"/>'
SP_LINKS = ['M13 14.6Q9 9.6 6.4 12.2', 'M12.5 16.2Q8 13.2 5 16.6', 'M12.5 17.8Q8 17.6 5.2 21.2', 'M13 19.2Q9.6 21.6 7.6 25.2']
def spiegeln(d):
    zahlen = re.findall(r'-?\d*\.?\d+', d)
    teile = re.split(r'(-?\d*\.?\d+)', d)
    out, i = '', 0
    for t in teile:
        if re.fullmatch(r'-?\d*\.?\d+', t):
            out += f'{32 - float(t):g}' if i % 2 == 0 else t
            i += 1
        else:
            out += t
    return out
SPINNE = {
    'beine_a': ''.join(spinnenbein(SP_LINKS[i]) for i in (0, 2)) + ''.join(spinnenbein(spiegeln(SP_LINKS[i])) for i in (1, 3)),
    'beine_b': ''.join(spinnenbein(SP_LINKS[i]) for i in (1, 3)) + ''.join(spinnenbein(spiegeln(SP_LINKS[i])) for i in (0, 2)),
    'koerper': f'<circle cx="16" cy="17.2" r="5.6" fill="{SP}"/><ellipse cx="14.2" cy="14.2" rx="1.6" ry="0.9" transform="rotate(-30 14.2 14.2)" fill="#8D65C5" opacity="0.6"/>',
    'augen': '<circle cx="14.1" cy="17" r="1.65" fill="#FFFFFF"/><circle cx="17.9" cy="17" r="1.65" fill="#FFFFFF"/>'
             '<circle cx="14.3" cy="17.4" r="0.95" fill="#1C1C1C"/><circle cx="17.7" cy="17.4" r="0.95" fill="#1C1C1C"/>'
             '<circle cx="14" cy="17" r="0.3" fill="#FFFFFF"/><circle cx="17.4" cy="17" r="0.3" fill="#FFFFFF"/>'
             '<circle cx="15" cy="14.6" r="0.42" fill="#1C1C1C"/><circle cx="17" cy="14.6" r="0.42" fill="#1C1C1C"/>',
    'wangen': '<circle cx="12.6" cy="19.4" r="0.9" fill="#FF8687" opacity="0.55"/><circle cx="19.4" cy="19.4" r="0.9" fill="#FF8687" opacity="0.55"/>',
    'faden': '<path d="M16 -6V12" stroke="#B4ACBC" stroke-width="0.35"/>',
}

# ---------- Regenwurm von der Seite: kriecht mit Ringen (Pfad-Morphing) ----------
def wurm_pfad(phase):
    pts = []
    for i in range(41):
        s_ = i / 40
        c = 1.15 - phase * 1.3            # Buckel läuft vom Schwanz zum Kopf
        buckel = math.exp(-((s_ - c) / 0.11) ** 2)
        zieh = math.sin(2 * math.pi * phase)
        x = 4.5 + 23 * s_ - 0.7 * zieh * (1 - s_) + 1.2 * buckel * 0.3
        y = 27.6 - 2.4 * buckel
        pts.append((x, y))
    return 'M' + ' L'.join(f'{x:.2f} {y:.2f}' for x, y in pts)
def wurm_svg():
    phasen = [wurm_pfad(i / 12) for i in range(12)] + [wurm_pfad(0)]
    werte = ';'.join(phasen)
    anim = f'<animate attributeName="d" dur="2.6s" begin="{{{{v}}}}s" repeatCount="indefinite" values="{werte}"/>'
    def pfad(attr):
        return f'<path d="{phasen[0]}" fill="none" stroke-linecap="round" {attr}>{anim}</path>'
    return (pfad('stroke="#E8857F" stroke-width="4"')
            + pfad('stroke="#FF9D9A" stroke-width="2.9"')
            + pfad('stroke="#D97370" stroke-width="4" stroke-dasharray="0.25 1.05" opacity="0.6"')
            + pfad('stroke="#F7B2A6" stroke-width="4.4" stroke-dasharray="0 6.5 2.6 200"'))

# ---------- Bären mit Körper; der Kopf ist das Emoji, verkleinert ----------
def baer(kopf_teile, koerper, fern, rand='', drehpunkt=(26, 30)):
    bein = lambda x, f: f'<rect x="{x - 2.1}" y="17.5" width="4.2" height="12.5" rx="2.1" fill="{f}"{rand}/>'
    return [S('clip-path="url(#{{id}}b)"',
        G('haltung', drehpunkt,
          G('fern1', (10, 19), bein(10, fern)), G('fern2', (23, 19), bein(23, fern)),
          G('rumpf', (18, 30),
            f'<circle cx="30.4" cy="14.6" r="1.3" fill="{koerper}"{rand}/>',
            f'<path d="M8 16C8 12 11 10 15 10H24C28 10 30.5 12.8 30.5 16.5C30.5 20.5 28 22.5 24.5 22.5H12.5C9.8 22.5 8 20 8 16Z" fill="{koerper}"{rand}/>'),
          G('nah1', (12.5, 19), bein(12.5, koerper)), G('nah2', (25.5, 19), bein(25.5, koerper)),
          G('kopf', (7, 15), G('gerade', (6.8, 9.8), S('transform="translate(-1.5 1) scale(0.52)"', *kopf_teile)))))]

EISBAER_KOPF = [P('polar_bear', 0, 1, 2, 3, 4), G('blinzeln', (16, 16.5), P('polar_bear', 5, 6)), P('polar_bear', 7, 8)]
BRAUNBAER_KOPF = [G('ohr1', (9, 12), P('bear', 0)), G('ohr2', (23, 12), P('bear', 1)), P('bear', 2),
                  G('ohr1', (9, 12), P('bear', 3)), G('ohr2', (23, 12), P('bear', 4)), P('bear', 5),
                  G('blinzeln', (16, 16.5), P('bear', 6, 7)), P('bear', 8, 9)]

# Hund: alter Schwanz wird weggeschnitten, neuer wedelt
HUND_RUMPF_CLIP = '<clipPath id="{{id}}s"><path d="M-5 -5H19V12.3H27.6V16H40V40H-5Z"/></clipPath>'
HUND_RUTE = '<path d="M26.4 14.6C28.6 12.8 30.3 9.6 29.3 6.2" stroke="#F3AD61" stroke-width="2.6" stroke-linecap="round" fill="none"/>'

KAMEL_KNIE = '<rect x="8.6" y="27.6" width="6" height="2.8" rx="1.4" fill="#D3883E"/><rect x="19.5" y="27.6" width="6.5" height="2.8" rx="1.4" fill="#D3883E"/>'
ZZZ = '<text x="3" y="5" font-size="4.2" font-weight="700" font-family="sans-serif" fill="#7D4533">z</text>'

KUH_GRAS = ('<path d="M-1.2 30C-1.6 27.5 -2.2 25.5 -2.8 23.6C-1.3 25.3 -0.2 27.4 0.2 30Z'
            'M3.2 30C3.4 27.6 4.4 25.6 5.9 24.2C5 26.2 4.5 28 4.4 30Z" fill="#44911B"/>')
KUH_HALM = '<path d="M0.6 30C0.9 27 2 24.2 3.6 22C3.2 25 2.6 27.5 2.2 30Z" fill="#00D26A"/><path d="M1.6 30C1.6 27.5 1.4 25.6 0.6 23.6C1.9 25.2 2.6 27.4 2.7 30Z" fill="#00D26A"/>'
KUH_HAPPEN = '<path d="M3.4 12.4L0.2 14.6L0.8 15.2L3.9 13.1Z" fill="#00D26A"/><path d="M3.7 12.8L1.2 16.4L1.9 16.7L4.3 13.3Z" fill="#00D26A"/>'


# ---------- Hund (neu gezeichnet, vier Beine, im Fluent-Stil) ----------
HG, HD, HH = '#F3AD61', '#D3883E', '#FFDEA7'
def hund_vorderbein(dx, f):
    return f'<path transform="translate({dx} 0)" d="M10.6 18H13.2V28.6C13.2 29.4 12.8 30 12 30H9.6C8.9 30 8.8 29.2 9.4 28.9L10.6 28.4Z" fill="{f}"/>'
def hund_hinterbein(dx, f):
    return (f'<path transform="translate({dx} 0)" d="M20.2 17.6C22.8 16.8 25.4 17.8 25.6 20.4C25.7 22 24.8 23 24 23.6L24.6 28.6C24.7 29.4 24.2 30 23.4 30H21C20.3 30 20.2 29.2 20.8 28.9L21.8 28.5L21.3 23.8C20 23 19.4 21.6 19.6 20Z" fill="{f}"/>')
HUND = {
    'rute': f'<path d="M25.4 15C27.8 13.8 29.3 11.4 29.4 8.4" stroke="{HG}" stroke-width="2.2" stroke-linecap="round" fill="none"/>',
    'rumpf': f'<path d="M8 15.6C8 13.4 9.8 12.3 12 12.3H22.8C25.4 12.3 27 14 27 16.6C27 19.2 25.4 20.8 22.8 20.8H12.2C9.8 20.8 8 18.6 8 15.6Z" fill="{HG}"/>'
             f'<path d="M8.3 16.5C8.8 19.2 10.4 20.8 12.6 20.8H15.4C12.2 20 9.8 18.6 8.3 16.5Z" fill="{HH}"/>',
    'hals': f'<path d="M8.2 15.4L5.8 8.8L10.4 7.2L12.8 13.4Z" fill="{HG}"/>',
    'kopf': f'<path d="M3.4 9.4C3.4 7.2 5 5.4 7.6 5.3C10 5.2 11.6 6.6 11.7 8.8C11.8 10.6 10.6 12 8.6 12.1L5.6 12.3C4.2 12.4 3.4 11.2 3.4 9.4Z" fill="{HG}"/>'
            f'<path d="M1.1 9.9C1.1 8.7 2.2 8 3.8 8H6.4V11.9H3.5C2.1 11.9 1.1 11.1 1.1 9.9Z" fill="{HH}"/>'
            f'<ellipse cx="1.5" cy="9.1" rx="0.95" ry="0.72" fill="#1C1C1C"/>'
            f'<path d="M1.9 11.1Q3.6 11.9 5.6 11.3" stroke="{HD}" stroke-width="0.45" stroke-linecap="round" fill="none"/>',
    'auge': '<circle cx="6.8" cy="8" r="0.68" fill="#1C1C1C"/><circle cx="6.6" cy="7.8" r="0.2" fill="#FFFFFF"/>',
    'ohr': f'<path d="M8.4 6.1C10.2 5.5 11.7 6.3 11.5 8.4L10.9 11.4C10.6 12.4 9.3 12.2 9.1 11.2L8.2 7.6Z" fill="{HD}"/>',
    'zunge': '<path d="M3.4 11.6C3.4 13 3.9 13.8 4.6 13.8C5.3 13.8 5.6 13 5.4 11.6Z" fill="#F8312F"/>',
}

# ---------- Ameise von vorn (nur beim Umdrehen zu sehen) ----------
def av(d, w=1):
    return f'<path d="{d}" stroke="#533566" stroke-width="{w}" stroke-linecap="round" fill="none"/>'
AMEISE_VORN = (
    av('M12.6 22Q8.6 20 6.6 24') + av('M12.3 23.5Q8.6 24 7 29.6') + av('M13 25Q11 27 10.6 29.6')
    + av('M19.4 22Q23.4 20 25.4 24') + av('M19.7 23.5Q23.4 24 25 29.6') + av('M19 25Q21 27 21.4 29.6')
    + '<circle cx="16" cy="17.4" r="5.2" fill="#533566"/>'
    + av('M14.6 17Q12.6 12.6 10.4 11.6', 0.9) + av('M17.4 17Q19.4 12.6 21.6 11.6', 0.9)
    + '<circle cx="16" cy="21" r="4.3" fill="#635994"/>'
    + '<ellipse cx="14.2" cy="20.4" rx="0.75" ry="1.1" fill="#1C1C1C"/><ellipse cx="17.8" cy="20.4" rx="0.75" ry="1.1" fill="#1C1C1C"/>'
    + '<path d="M15 24.6L15.6 25.6M17 24.6L16.4 25.6" stroke="#321B41" stroke-width="0.6" stroke-linecap="round"/>')

# ---------- Bauplan je Tier ----------
TIERE = {
  'Schnecke': dict(datei='snail', box='0 0 32 32', weg=[4, 6], t=[
      G('kriech', (16, 30), G('rein', (22, 28), G('fuehler', (6.5, 9.5), 0, 1, 2, 3))),
      G('kriech', (16, 30), G('rein', (22, 28), 5)),
      G('haus', (20, 29), SCHNECKENHAUS)]),
  'Regenwurm': dict(datei=None, box='0 0 32 32', t=[wurm_svg()]),
  'Ente': dict(datei='duck', box='0 0 32 34.5', t=[
      G('bein1', (14, 28.5), ENTE_BEIN(14)),
      G('bein2', (19, 28.5), ENTE_BEIN(19)),
      G('rumpf', (16, 30),
        G('kopf', (10, 13), 0, 1, G('blinzeln', (10.5, 6.5), 2)), 3, 4, 5)]),
  'Frosch': dict(datei=None, box='-4 0 36 32', t=[
      G('fliege', (-2.6, 12.4), FROSCH['fliege']),
      G('sprung', (16, 30),
        FROSCH['fernfuss'], FROSCH['koerper'], FROSCH['bauch'],
        G('hinterbein', (19.5, 21.5), FROSCH['unterschenkel'], FROSCH['fuss'], FROSCH['oberschenkel']),
        G('kehle', (6.6, 18.2), FROSCH['kehle']), FROSCH['arm'], FROSCH['mund'],
        G('zunge', (4.2, 18), FROSCH['zunge']),
        FROSCH['augenhuegel'], G('lid', (9.6, 11.8), FROSCH['auge']))]),
  'Feuersalamander': dict(datei=None, box='0 0 32 32', t=[
      G('umher', (16, 16),
        G('beinA', (10.6, 14.4), SALAMANDER['bein_vo']), G('beinB', (10.6, 17.6), SALAMANDER['bein_vu']),
        G('beinB', (17.6, 14.6), SALAMANDER['bein_ho']), G('beinA', (17.6, 17.4), SALAMANDER['bein_hu']),
        G('schwanz', (19.4, 16), SALAMANDER['schwanz1'],
          G('schwanz2', (24.5, 16), SALAMANDER['schwanz2'], G('schwanz3', (28.5, 16), SALAMANDER['schwanz3']))),
        G('biegen', (14, 16), SALAMANDER['rumpf'],
          G('kopf', (9, 16), SALAMANDER['kopf'], G('blinzeln', (4.9, 16), SALAMANDER['augen']))))]),
  'Biene': dict(datei='honeybee', box='0 0 32 32',
      wrap={i: 'matrix(1 0 0 0.8 0 3.5)' for i in [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 12]}, t=[
      G('schweben', (16, 16),
        G('fuehler', (5.5, 13), 0), G('beine', (15, 22), 1, 2, 3), 4, 5, 6, 7, 8, 9, 10,
        G('fluegel', (16.5, 12.5), 11), 12)]),
  'Schmetterling': dict(datei='butterfly', box='0 0 32 32', t=[
      G('flattern', (16, 16), 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10), G('fuehler', (16, 9), 11), 12]),
  'Igel': dict(datei='hedgehog', box='0 0 32 32', t=[
      G('bein1', (16, 26), 0), G('bein2', (22, 26), 1),
      G('rumpf', (16, 30), 2, 3, G('stacheln', (18, 25), 4), G('schnuppern', (3, 23), 5), G('blinzeln', (7.7, 22.7), 6), 7, 8, 9)]),
  'Pinguin': dict(datei='penguin', box='0 0 32 32', t=[
      G('rumpf', (16, 28), 0, 1, 2, G('blinzeln', (16, 7.8), 4, 5)), 3]),
  'Eisbär': dict(datei=None, box='-1.5 0 33 32', defs=BODEN,
      t=baer(EISBAER_KOPF, '#F4F4F4', '#D3D3D3', ' stroke="#9B9B9B" stroke-width="0.8"', (11, 30))),
  'Braunbär': dict(datei=None, box='-1.5 0 33 32', defs=BODEN, t=baer(BRAUNBAER_KOPF, '#A56953', '#8C5543', '', (26, 30))),
  'Möwe': dict(datei=None, box='0 0 32 32', t=[
      G('klecks', (24, 20),
        G('tropfen', (24, 20), '<g transform="translate(24 20) scale(1.5) translate(-24 -20)"><path d="M24 18.4C24.7 19.5 25 20.3 25 20.9C25 21.5 24.6 21.9 24 21.9C23.4 21.9 23 21.5 23 20.9C23 20.3 23.3 19.5 24 18.4Z" fill="#FFFFFF" stroke="#9B9B9B" stroke-width="0.35"/></g>'),
        G('platsch', (24, 21.6), '<g transform="translate(24 21.4) scale(1.9) translate(-24 -21.4)"><path d="M20.4 21.4C21.5 20.5 22.3 21.1 23 20.4C23.6 19.9 24.5 20.5 25.1 20.1C26 19.7 27.4 20.6 27.8 21.4C26.2 22.2 22 22.2 20.4 21.4Z" fill="#FFFFFF" stroke="#9B9B9B" stroke-width="0.35"/>'
          '<circle cx="19.6" cy="20.2" r="0.45" fill="#FFFFFF" stroke="#9B9B9B" stroke-width="0.25"/><circle cx="28.6" cy="20" r="0.4" fill="#FFFFFF" stroke="#9B9B9B" stroke-width="0.25"/></g>')),
      G('gleiten', (16, 16),
        G('fluegel2', (17, 16), '<path d="M15 16C16 12 18 8.5 20.5 6.5L22.5 7.2C21 10 19.8 13 19.5 16.5Z" fill="#B4ACBC"/>'),
        '<path d="M27 15.3L31 13.6L30.4 17.6L27 17.3Z" fill="#D3D3D3"/>',
        '<path d="M17.6 18.4L21.6 20.6M19.4 18.4L23.2 20.3" stroke="#F9C23C" stroke-width="0.85" stroke-linecap="round"/>',
        '<path d="M6 16.2C6 13.6 8 12.3 10.5 12.8L22 14.3C24.8 14.7 27.6 15.3 29 16.4C27.6 17.6 24.6 18.6 21.8 18.8L11 19.4C7.8 19.5 6 18.2 6 16.2Z" fill="#F4F4F4"/>',
        '<path d="M7 17.6C9 19.2 16 19.3 22 18.6C25 18.2 27.4 17.4 29 16.4C27.6 17.6 24.6 18.6 21.8 18.8L11 19.4C9.2 19.4 7.8 18.8 7 17.6Z" fill="#D3D3D3"/>',
        '<circle cx="8.6" cy="14.6" r="3.3" fill="#F4F4F4"/>',
        '<path d="M5.6 14.4L1.6 15.3L5.5 16.2Z" fill="#F9C23C"/>',
        G('blinzeln', (7.8, 13.9), '<circle cx="7.8" cy="13.9" r="0.75" fill="#1C1C1C"/>'),
        G('fluegel', (15, 16.5),
          '<path d="M12.5 16.5C14 12.5 18 8.5 24.5 4.5L27 5.4C23.5 9.5 21 13.6 20 17.4Z" fill="#9B9B9B"/>',
          '<path d="M24.5 4.5L27 5.4L25.3 7.4L23 6.4Z" fill="#1C1C1C"/>'))]),
  'Rotkehlchen': dict(datei='bird', box='0 0 32 32', farbe={2: '#A56953'}, t=[
      G('hopsen', (14, 30), 1,
        G('picken', (13, 24), 0, 2,
          '<path clip-path="url(#{{id}}k)" d="M2 9C2 18 7 24 14 25C17 22 16 17 13 14C10 11.5 8 11 6 10.5Z" fill="#FF822D"/>',
          G('blinzeln', (10, 9), 3), G('fluegel', (14, 15), VOGEL_FLUEGEL('#6D4534'))))],
      defs='<clipPath id="{{id}}k"><path d="%PFAD2%"/></clipPath>'),
  'Katze': dict(datei='cat', box='0 0 32 32', t=[
      G('bein1', (15, 23), 0), G('bein2', (20.7, 23), 1),
      G('rumpf', (16, 30), 2, 3, 4, 5, 6, 7, 8, 9, G('blinzeln', (6.5, 12), 10), 11)]),
  'Hund': dict(datei=None, box='0 0 32 32', defs=BODEN, t=[
      S('clip-path="url(#{{id}}b)"',
        G('haltung', (23, 20),
          G('fernvorn', (11.9 - 2.2, 18.5), hund_vorderbein(-2.2, HD)), G('fernhinten', (22.5 - 2, 18.8), hund_hinterbein(-2, HD)),
          G('rute', (25.4, 15), HUND['rute']),
          G('rumpf', (16, 20), HUND['rumpf'],
            G('kopf', (9.5, 13.5), HUND['hals'], G('hecheln', (4.4, 11.6), HUND['zunge']), HUND['kopf'],
              G('blinzeln', (6.8, 8), HUND['auge']), G('ohr', (9.6, 6.4), HUND['ohr']))),
          G('nahvorn', (11.9, 18.5), hund_vorderbein(0, HG)), G('nahhinten', (22.5, 18.8), hund_hinterbein(0, HG))))]),
  'Kamel': dict(datei='two_hump_camel', box='0 0 32 32', defs=BODEN, t=[
      G('zzz', (5, 4), ZZZ, '<text x="7.5" y="1.6" font-size="3" font-weight="700" font-family="sans-serif" fill="#7D4533">z</text>'),
      S('clip-path="url(#{{id}}b)"',
        G('liegen', (16, 30),
          G('bein1', (16, 19.5), 0), G('bein2', (22.7, 20.5), 1),
          G('rumpf', (16, 30), 2, 3, 4, G('auge', (7.5, 6.9), 5), 6)),
        G('knie', (17, 30.5), KAMEL_KNIE))]),
  'Eichhörnchen': dict(datei='chipmunk', box='0 0 32 32', t=[
      G('hopsen', (14, 30), G('schwanz', (23, 28), 0),
        G('knabbern', (8, 20), 2, G('nuss', (5.9, 19), 1), 3, 4, 5, 6, G('blinzeln', (6.7, 10.7), 7), 8))]),
  'Schneehase': dict(datei='rabbit', box='0 0 32 32', t=[
      G('hoppeln', (16, 31), 0, 1, 2, G('schnuppern', (2.7, 16), 3), G('blinzeln', (6.8, 13.8), 4))]),
  'Marienkäfer': dict(datei='lady_beetle', box='0 0 32 32', t=[
      G('krabbeln', (16, 16),
        G('beine', (16, 16), 1, 2, 3, 4), 0,
        G('hautfluegel1', (13, 11), MK_FLUEGEL),
        G('hautfluegel2', (19, 11), f'<g transform="matrix(-1 0 0 1 32 0)">{MK_FLUEGEL}</g>'),
        G('deckel1', (15, 10.5), 5, 8, 9), G('deckel2', (17, 10.5), 6, 10, 11), 7, 12)]),
  'Schildkröte': dict(datei='turtle', box='0 0 32 32', t=[
      G('kopf', (12, 24), G('bein1', (9, 24), 0), 3), G('bein2', (22, 25), 1), 2, 4]),
  'Ameise': dict(datei='ant', box='0 0 32 32', weg=[1], t=[
      G('umher', (16, 30), G('vorn', (16, 30), AMEISE_VORN), G('seite', (16, 30),
        G('beinB', (15, 17), AMEISE_BEINE['fern1']), G('beinA', (16, 17.5), AMEISE_BEINE['fern2']), G('beinB', (16.6, 17), AMEISE_BEINE['fern3']),
        G('fuehler2', (10, 9.4), '<g transform="translate(1.7 0.5)">' + P('ant', 0).replace('#533566', '#321B41') + '</g>'),
        G('fuehler', (8.5, 9), 0),
        G('rumpf', (16, 30), 2, 3),
        G('beinA', (15.5, 17.8), AMEISE_BEINE['nah1']), G('beinB', (16, 18), AMEISE_BEINE['nah2']), G('beinA', (16.6, 17.8), AMEISE_BEINE['nah3'])))]),
  'Spinne': dict(datei=None, box='0 0 32 32', t=[
      G('pendeln', (16, -6),
        G('faden', (16, -6), SPINNE['faden']),
        G('seil', (16, 17),
          G('beine_a', (16, 17), SPINNE['beine_a']), G('beine_b', (16, 17), SPINNE['beine_b']),
          SPINNE['koerper'], G('blinzeln', (16, 17), SPINNE['augen']), SPINNE['wangen']))]),
  'Seehund': dict(datei='seal', box='0 0 32 32', t=[
      G('rollen', (16, 29), G('flosse', (7.5, 24), 0), 1, 2, 3, 4, 5, G('blinzeln', (8.5, 13.2), 6, 7), G('schnuppern', (8.5, 15), 8), 9, 10)]),
  'Fledermaus': dict(datei='bat', box='0 0 32 32', t=[
      G('schweben', (16, 16), G('fluegel1', (20.5, 18.5), 0), G('fluegel2', (17, 22), 1), 2, 3, 4, 5)]),
  'Kuh': dict(datei='cow', box='-3.5 0 35.5 32', attr={3: 'clip-path="url(#{{id}}h)"'},
      defs='<clipPath id="{{id}}h"><path d="M12 -5H40V40H-5V14H12Z"/></clipPath>', t=[
      S('transform="translate(1.5 0)"', KUH_GRAS, G('halm', (1.8, 30), KUH_HALM)),
      G('bein1', (16, 21), 0), G('bein2', (22, 24), 1), 2, 3, 7, 8, 9, 10, 11, 12,
      G('grasen', (14, 13), '<path d="M6.5 8.5L13 7.5L16.5 15.5L9.5 16.5Z" fill="#D3D3D3"/>', G('happen', (3.6, 12.8), KUH_HAPPEN), 4, 5, 6, 13, G('blinzeln', (7.5, 9.6), 14), 15)]),
}

def farbe_setzen(p, i, spec):
    if i in spec.get('farbe', {}):
        p = re.sub(r'fill="[^"]*"', f'fill="{spec["farbe"][i]}"', p)
    if i in spec.get('attr', {}):
        p = p.replace('<path ', f'<path {spec["attr"][i]} ', 1)
    if i in spec.get('wrap', {}):
        p = f'<g transform="{spec["wrap"][i]}">{p}</g>'
    return p

def ausgeben(teile, ps, spec, benutzt):
    out = ''
    for t in teile:
        if isinstance(t, int):
            benutzt.append(t)
            out += farbe_setzen(ps[t], t, spec)
        elif isinstance(t, str):
            out += t
        elif isinstance(t, list):
            out += ausgeben(t, ps, spec, benutzt)
        else:
            innen = ausgeben(t['t'], ps, spec, benutzt)
            if t['k']:
                ox, oy = t['o']
                out += f'<g class="{t["k"]}" style="transform-origin:{ox}px {oy}px"{" " + t["a"] if t["a"] else ""}>{innen}</g>'
            else:
                out += f'<g {t["a"]}>{innen}</g>'
    return out

def bbox_mitte(p):
    zahlen = [float(z) for z in re.findall(r'-?\d*\.?\d+', re.search(r'd="([^"]*)"', p).group(1))]
    xs, ys = zahlen[0::2], zahlen[1::2]
    return (sum(xs) / len(xs), sum(ys) / len(ys))

daten = {}
for name, spec in TIERE.items():
    ps = pfade(spec['datei']) if spec['datei'] else []
    benutzt = []
    if spec.get('wurm'):
        mitten = [bbox_mitte(ps[i]) for i in range(13)]
        gruppen = {i: [i] for i in range(13)}
        for s in range(13, 25):
            m = bbox_mitte(ps[s])
            n = min(range(13), key=lambda i: (mitten[i][0] - m[0]) ** 2 + (mitten[i][1] - m[1]) ** 2)
            gruppen[n].append(s)
        gruppen[12].append(25)
        teile = [G(f'ring r{i}', tuple(round(v, 1) for v in mitten[i]), *gruppen[i]) for i in range(13)]
        inhalt = '<g class="winden" style="transform-origin:24px 30px">' + ausgeben(teile, ps, spec, benutzt) + '</g>'
    else:
        inhalt = ausgeben(spec['t'], ps, spec, benutzt)
    erwartet = set(range(len(ps))) - set(spec.get('weg', []))
    assert sorted(benutzt) == sorted(erwartet), (name, sorted(benutzt), len(ps))
    if spec.get('defs'):
        d = spec['defs']
        if '%PFAD2%' in d:
            d = d.replace('%PFAD2%', re.search(r'd="([^"]*)"', ps[2]).group(1))
        inhalt = '<defs>' + d + '</defs>' + inhalt
    daten[name] = {'box': spec['box'], 'svg': inhalt}

KOPF = '''/* ==========================================================================
   tierbilder.js – bewegliche Tierfiguren (AUTOMATISCH ERZEUGT, nicht von Hand ändern)

   Grundlage: Fluent Emoji (flat) von Microsoft, MIT-Lizenz,
   siehe bilder/tiere/vorlagen/LICENSE-fluent-emoji.txt.
   Die Tiere sind in Teile zerlegt (Beine, Flügel, Kopf …) und ergänzt
   (Entenbeine, Ameisenbeine, Vogelflügel, Bärenkörper; Frosch, Feuersalamander,
   Regenwurm und Spinne neu gezeichnet).
   Die Bewegungen stehen in css/tiere.css.

   WS.tierbilder.hat(name)            → gibt es eine Figur?
   WS.tierbilder.svg(name, optionen)  → SVG-Text der Figur
     optionen: { klasse, x, y, breite, hoehe, v (Versatz in s, negativ), start (Startzeit in s) }
   ========================================================================== */
'''

ID = {'ä': 'ae', 'ö': 'oe', 'ü': 'ue', 'ß': 'ss'}
def kennung(n):
    return ''.join(ID.get(c, c) for c in n.lower())

js = KOPF + '''
window.WS = window.WS || {};

WS.tierbilder = (() => {
  const FIGUREN = ''' + json.dumps({k: {'id': kennung(k), **v} for k, v in daten.items()}, ensure_ascii=False, indent=1) + ''';
  let zaehler = 0;
  const hat = (name) => Boolean(FIGUREN[name]);
  function svg(name, o = {}) {
    const f = FIGUREN[name];
    if (!f) return '';
    const id = `tf${++zaehler}`;
    const lage = o.breite ? ` x="${o.x || 0}" y="${o.y || 0}" width="${o.breite}" height="${o.hoehe || o.breite}"` : '';
    // jede Figur beginnt an einer anderen Stelle ihrer Bewegung (o.v = fester Versatz, o.start = Startzeit)
    const v = (o.v !== undefined ? o.v : o.start !== undefined ? -o.start : -Math.random() * 12).toFixed(2);
    let inhalt = f.svg.replaceAll('{{id}}', id).replaceAll('{{v}}', v);
    // weniger Bewegung gewünscht: auch die Pfad-Animationen (Regenwurm) weglassen
    if (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches) inhalt = inhalt.replace(/<animate[^>]*>/g, '');
    return `<svg class="tf tf-${f.id} ${o.klasse || ''}" viewBox="${f.box}"${lage} style="--v:${v}s" aria-hidden="true" overflow="visible">${inhalt}</svg>`;
  }
  return { hat, svg, namen: Object.keys(FIGUREN) };
})();
'''
open(os.path.join(ROOT, 'js', 'tierbilder.js'), 'w', encoding='utf-8', newline='\n').write(js)
print('js ok', len(js), 'Zeichen,', len(daten), 'Tiere')

exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tiere_css.py'), encoding='utf-8').read())
