"""
raster_berechnen.py – Vorberechnung der "groben Aussage" für Deutschland

WOZU?
  "Früher" und "2050" sind die teuersten Abrufe bei Open-Meteo. Die Daten
  ändern sich aber (fast) nie. Dieses Skript holt sie EINMAL für ein Raster
  über Deutschland (alle 0,5°, also etwa alle 40–55 km) und speichert nur die
  fertigen Kennzahlen in einer kleinen JSON-Datei. Die App zeigt daraus sofort
  eine grobe Aussage für jeden Ort – ohne einen einzigen API-Abruf.

WIE?
  • Läuft jede Nacht als GitHub Action (.github/workflows/raster.yml).
  • Pro Lauf nur so viele Punkte, wie das Tageskontingent erlaubt (BUDGET).
  • Fortsetzbar: bereits berechnete Punkte werden übersprungen.
  • Erst das grobe 1°-Raster (schnell nutzbar), dann die Zwischenpunkte.

AUFRUF
  python werkzeuge/raster_berechnen.py ZIELDATEI.json
  Umgebungsvariablen (optional):
    BUDGET    Kostenpunkte pro API und Lauf (Standard 9000 von 10000)
    MAX_PUNKTE  höchstens so viele Punkte pro Lauf (zum Testen, z. B. 1)

Keine Zusatzpakete nötig – nur die Python-Standardbibliothek.
Quelle der Daten: Open-Meteo.com (CC BY 4.0), ERA5 und CMIP6/HighResMIP.
"""

import datetime
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

# ---------------------------------------------------------------------------
# Einstellungen
# ---------------------------------------------------------------------------
ZIEL = sys.argv[1] if len(sys.argv) > 1 else 'deutschland.json'
BUDGET = float(os.environ.get('BUDGET', 9000))
MAX_PUNKTE = int(os.environ.get('MAX_PUNKTE', 100000))

# Deutschland mit etwas Rand: 47,0–55,0° N und 5,5–15,5° O, alle 0,5°
BREITEN = [round(47.0 + 0.5 * i, 1) for i in range(17)]
LAENGEN = [round(5.5 + 0.5 * j, 1) for j in range(21)]

KLIMA_MODELLE = ['EC_Earth3P_HR', 'MPI_ESM1_2_XR', 'CMCC_CM2_VHR4']  # wie in der App
LETZTES_JAHR = datetime.date.today().year - 1                       # letztes volles Jahr
FRUEHER = (1951, 1980)
HEUTE = (LETZTES_JAHR - 29, LETZTES_JAHR)                            # die letzten 30 Jahre
NORMAL = (1991, 2020)                                                # Klima-Normalperiode
ZUKUNFT = (2041, 2050)

URL = {
    'archive': 'https://archive-api.open-meteo.com/v1/archive',
    'climate': 'https://climate-api.open-meteo.com/v1/climate',
}
KENNUNG = 'Wetterschwung-Raster/1.0 (Lernprojekt)'


class Erschoepft(Exception):
    """Kontingent für heute aufgebraucht – sauber aufhören, morgen weiter."""


# ---------------------------------------------------------------------------
# Abrufen mit Rücksicht auf das Kontingent
# ---------------------------------------------------------------------------
ausgegeben = {'archive': 0.0, 'climate': 0.0}
leer = set()  # APIs, deren Kontingent für heute aufgebraucht ist


def frei(api):
    return api not in leer and ausgegeben[api] < BUDGET


def holen(api, parameter):
    if not frei(api):
        leer.add(api)
        raise Erschoepft(f'{api}: Budget dieses Laufs ({BUDGET:.0f}) erreicht')
    adresse = URL[api] + '?' + urllib.parse.urlencode(parameter)
    for versuch in range(6):
        anfrage = urllib.request.Request(adresse, headers={'User-Agent': KENNUNG})
        try:
            with urllib.request.urlopen(anfrage, timeout=120) as antwort:
                kosten = float(antwort.headers.get('X-RateLimit-Cost') or 0)
                rest = float(antwort.headers.get('X-RateLimit-Remaining') or 9999)
                reset = float(antwort.headers.get('X-RateLimit-Reset') or 0)
                daten = json.load(antwort)
            ausgegeben[api] += kosten
            # Minuten-Kontingent fast leer? Dann bis zur nächsten Minute warten.
            if rest < 500 and reset:
                time.sleep(max(1, reset - time.time() + 1))
            return daten
        except urllib.error.HTTPError as fehler:
            text = fehler.read().decode('utf-8', 'replace')
            if fehler.code == 429:
                reset = float(fehler.headers.get('X-RateLimit-Reset') or 0)
                warten = reset - time.time() if reset else 60
                if 'daily' in text.lower() or 'hourly' in text.lower() or warten > 120:
                    leer.add(api)
                    raise Erschoepft(f'{api}: Kontingent erschöpft ({text[:120]})')
                time.sleep(max(1, warten + 1))
                continue
            if fehler.code >= 500:
                time.sleep(10 * (versuch + 1))
                continue
            raise RuntimeError(f'{api} {fehler.code}: {text[:200]}')
        except (urllib.error.URLError, TimeoutError):
            time.sleep(10 * (versuch + 1))
    raise RuntimeError(f'{api}: wiederholt keine Antwort')


# ---------------------------------------------------------------------------
# Kleine Statistik-Helfer
# ---------------------------------------------------------------------------
def mittel(werte):
    w = [x for x in werte if x is not None]
    return sum(w) / len(w) if w else None


def r1(x):
    return None if x is None else round(x, 1)


def nach_jahr(zeiten, werte):
    """{jahr: [werte]}"""
    erg = {}
    for t, w in zip(zeiten, werte):
        erg.setdefault(int(t[:4]), []).append(w)
    return erg


# ---------------------------------------------------------------------------
# "Früher": ERA5-Archiv
# ---------------------------------------------------------------------------
def frueher_fuer(lat, lon):
    gemeinsam = {
        'latitude': lat, 'longitude': lon, 'timezone': 'GMT',
        'daily': 'temperature_2m_mean,precipitation_sum,snowfall_sum',
    }
    a = holen('archive', {**gemeinsam, 'start_date': f'{FRUEHER[0]}-01-01', 'end_date': f'{FRUEHER[1]}-12-31'})['daily']
    b = holen('archive', {**gemeinsam, 'start_date': f'{NORMAL[0]}-01-01', 'end_date': f'{LETZTES_JAHR}-12-31'})['daily']

    def jahresmittel(d, von, bis):
        j = nach_jahr(d['time'], d['temperature_2m_mean'])
        return mittel([mittel(j[y]) for y in range(von, bis + 1) if y in j])

    def schneetage(d, von, bis, schwelle=1.0):
        j = nach_jahr(d['time'], d['snowfall_sum'])
        return mittel([sum(1 for x in j[y] if x is not None and x >= schwelle) for y in range(von, bis + 1) if y in j])

    t_frueher = jahresmittel(a, *FRUEHER)
    t_heute = jahresmittel(b, *HEUTE)
    jahrzehnte = ((HEUTE[0] + HEUTE[1]) / 2 - (FRUEHER[0] + FRUEHER[1]) / 2) / 10

    # Monatswerte der Normalperiode 1991–2020
    monate = {m: {'t': [], 'r': {}, 's': {}, 'sf': {}} for m in range(1, 13)}
    for t, temp, regen, schnee in zip(b['time'], b['temperature_2m_mean'], b['precipitation_sum'], b['snowfall_sum']):
        jahr, monat = int(t[:4]), int(t[5:7])
        if not NORMAL[0] <= jahr <= NORMAL[1]:
            continue
        m = monate[monat]
        if temp is not None:
            m['t'].append(temp)
        if regen is not None:
            m['r'][jahr] = m['r'].get(jahr, 0) + regen
        if schnee is not None:
            m['s'][jahr] = m['s'].get(jahr, 0) + (1 if schnee >= 1.0 else 0)
            m['sf'][jahr] = m['sf'].get(jahr, 0) + (1 if schnee >= 0.1 else 0)

    return {
        'tf': r1(t_frueher),                       # Jahresmittel 1951–1980
        'th': r1(t_heute),                         # Jahresmittel der letzten 30 Jahre
        'tr': r1((t_heute - t_frueher) / jahrzehnte) if t_heute is not None and t_frueher is not None else None,
        'sf': r1(schneetage(a, *FRUEHER)),         # Tage mit ≥ 1 cm Neuschnee pro Jahr, früher
        'sh': r1(schneetage(b, *HEUTE)),           # … heute
        'mt': [r1(mittel(monate[m]['t'])) for m in range(1, 13)],                 # Monatsmittel °C
        'mr': [r1(mittel(list(monate[m]['r'].values()))) for m in range(1, 13)],  # Monatsregen mm
        'ms': [r1(mittel(list(monate[m]['s'].values()))) for m in range(1, 13)],  # Tage ≥ 1 cm
        'mf': [r1(mittel(list(monate[m]['sf'].values()))) for m in range(1, 13)], # Tage mit Flocken
    }


# ---------------------------------------------------------------------------
# "2050": Klimamodelle
# ---------------------------------------------------------------------------
def klima_fuer(lat, lon):
    gemeinsam = {
        'latitude': lat, 'longitude': lon,
        'models': ','.join(KLIMA_MODELLE),
        'daily': 'temperature_2m_mean,temperature_2m_max',
    }
    heute = holen('climate', {**gemeinsam, 'start_date': f'{NORMAL[0]}-01-01', 'end_date': f'{NORMAL[1]}-12-31'})['daily']
    spaeter = holen('climate', {**gemeinsam, 'start_date': f'{ZUKUNFT[0]}-01-01', 'end_date': f'{ZUKUNFT[1]}-12-31'})['daily']

    def kennzahlen(d, modell):
        mitte = d.get(f'temperature_2m_mean_{modell}') or []
        maxi = d.get(f'temperature_2m_max_{modell}') or []
        jahre = nach_jahr(d['time'], maxi)
        heiss = mittel([sum(1 for x in w if x is not None and x >= 30) for w in jahre.values()])
        return mittel(mitte), heiss

    erwaermung, heiss_heute, heiss_spaeter = [], [], []
    for m in KLIMA_MODELLE:
        t1, h1 = kennzahlen(heute, m)
        t2, h2 = kennzahlen(spaeter, m)
        if t1 is None or t2 is None:
            continue
        erwaermung.append(r1(t2 - t1))
        heiss_heute.append(h1)
        heiss_spaeter.append(h2)
    if not erwaermung:
        return None
    return {
        'e': erwaermung,                     # Erwärmung je Modell (°C)
        'hh': r1(mittel(heiss_heute)),       # heiße Tage (≥ 30 °C) pro Jahr 1991–2020
        'hz': r1(mittel(heiss_spaeter)),     # … 2041–2050
    }


# ---------------------------------------------------------------------------
# Hauptprogramm
# ---------------------------------------------------------------------------
def reihenfolge():
    """Erst das 1°-Raster (schnell flächendeckend), dann die Zwischenpunkte."""
    alle = [(la, lo) for la in BREITEN for lo in LAENGEN]
    grob = [(la, lo) for la, lo in alle if la % 1 == 0 and (lo - 0.5) % 1 == 0]
    return grob + [p for p in alle if p not in grob]


def schluessel(lat, lon):
    return f'{lat:.1f},{lon:.1f}'


def speichern(stand):
    stand['info']['stand'] = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='minutes')
    os.makedirs(os.path.dirname(os.path.abspath(ZIEL)), exist_ok=True)
    tmp = ZIEL + '.tmp'
    with open(tmp, 'w', encoding='utf-8') as f:
        json.dump(stand, f, ensure_ascii=False, separators=(',', ':'))
    os.replace(tmp, ZIEL)


def main():
    if os.path.exists(ZIEL):
        with open(ZIEL, encoding='utf-8') as f:
            stand = json.load(f)
    else:
        stand = {'punkte': {}}
    stand['info'] = {
        'quelle': 'Open-Meteo.com (CC BY 4.0): ERA5-Reanalyse und CMIP6-HighResMIP-Klimamodelle',
        'raster_grad': 0.5,
        'frueher': FRUEHER, 'heute': HEUTE, 'normal': NORMAL, 'zukunft': ZUKUNFT,
        'klima_modelle': KLIMA_MODELLE,
        'gesamt': len(BREITEN) * len(LAENGEN),
    }
    punkte = stand['punkte']

    neu = 0
    try:
        for lat, lon in reihenfolge():
            if neu >= MAX_PUNKTE:
                break
            p = punkte.setdefault(schluessel(lat, lon), {})
            fehlt_f = 'f' not in p and frei('archive')
            fehlt_k = 'k' not in p and frei('climate')
            if not fehlt_f and not fehlt_k:
                if not p:
                    del punkte[schluessel(lat, lon)]
                continue
            # Archiv und Klima unabhängig: ist eins erschöpft, läuft das andere weiter
            if fehlt_f:
                try:
                    p['f'] = frueher_fuer(lat, lon)
                except Erschoepft as e:
                    print('  ', e)
            if fehlt_k:
                try:
                    k = klima_fuer(lat, lon)
                    if k:
                        p['k'] = k
                except Erschoepft as e:
                    print('  ', e)
            if not p:
                del punkte[schluessel(lat, lon)]
            else:
                neu += 1
                speichern(stand)  # nach jedem Punkt sichern
                print(f'{schluessel(lat, lon)}: {"F" if "f" in p else "-"}{"K" if "k" in p else "-"}  '
                      f'(Archiv {ausgegeben["archive"]:.0f}, Klima {ausgegeben["climate"]:.0f} Punkte)')
            if not frei('archive') and not frei('climate'):
                break
    finally:
        speichern(stand)
        fertig_f = sum(1 for p in punkte.values() if 'f' in p)
        fertig_k = sum(1 for p in punkte.values() if 'k' in p)
        print(f'Fertig: Früher {fertig_f}/{stand["info"]["gesamt"]}, 2050 {fertig_k}/{stand["info"]["gesamt"]} Punkte.')


if __name__ == '__main__':
    main()
