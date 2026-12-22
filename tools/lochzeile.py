"""Die Lochzeile der Mundharmonika: das Blatt der Stimme als erzeugte Zeichnung (Konzept konzept/erledigt/mundharmonika-stimme.md,
Abschnitt 3), ohne LilyPond. Reine Funktionen – `tools/lied.py` ruft `seiten` mit den Notenereignissen der Stimme auf und
bekommt SVG-Seiten zurück; `druck_html` verpackt sie für Chrome (PDF-Seite), die Seite im Browser lädt dieselben SVGs.

Aussehen wie im Lehrbuch für Kinder: je Ton eine große Zahl (das Loch), ein Minus davor heißt ziehen, ohne Minus pusten
(Schwarzweiß-tauglich, keine Farbe); darunter ein Strich, dessen Länge die Länge des Tons ist (ein gemeinsamer Maßstab für alle
Töne, `U`), und darunter die Silbe des Liedtexts. Keine Notenlinien, keine Notenköpfe, keine Akkorde. Die Takte stehen
getrennt (Taktstrich) und nummeriert, „leichte Takte“ sind grau hinterlegt, Pausen sind ein gestrichelter Strich.

Für die Übungsseite trägt jedes Zeichen dieselben Zeitmarken wie ein LilyPond-Blatt (tools/lilypond/zeitmarken.ily):
`<g class="vk" data-t data-k data-sys>` um die Zahl (k = n), um jede Pause (k = r) und um jeden Taktstrich (k = bar); `data-sys`
ist der Anfang der Zeile. Damit laufen Strich, Streifen, Teile und Lernpfad wie auf jedem Blatt (docs/viewer/viewer.js,
`measure`). Tinte ist `currentColor` (hell und dunkel), Grau ist deren Transparenz.

Die Zahlen sind links über dem Strich ausgerichtet; eine Zelle (Platz eines Tons) ist so breit wie der Strich, bei kurzen Tönen
(Sechzehntel) so breit, dass Zahl und Silbe hineinpassen – der Strich bleibt dann kürzer als die Zelle, nie länger.
"""
import html
from fractions import Fraction

MINUS = "\u2212"                  # das echte Minuszeichen im Satz; in den Quellen (noten.ly) steht der Bindestrich „-“
U = 608.0                         # Breite einer ganzen Note in Einheiten (Sechzehntel 38, Achtel 76, punktierte Viertel 171)
ZAHL = 38                         # Schriftgröße der Lochzahl
SILBE = 18                        # Schriftgröße der Silbe
BREITE = 1060.0                   # Breite einer Zeile, in die Takte der Reihe nach gepackt werden
RAND = 20.0                       # Rand links und rechts der Seite
PAD_L, PAD_R = 16.0, 14.0         # Platz im Takt nach dem Taktstrich und vor dem nächsten
HOEHE = 124.0                     # Höhe einer Zeile (Taktstrich von oben bis unten)
LUECKE_WEB = 76.0                 # Abstand zwischen zwei Zeilen im Browser: dort liegt der Rückmelde-Streifen des Trainers
LUECKE_DRUCK = 28.0
KOPF_BASIS = 120.0                # Titelblock: Überschriften 120, dazu 24 je Zeile Legende (zwei Zeilen = 168)
ZEILE_KOPF = 24.0
SCHMAL_BREITE = 0.0               # schmale Fassung (Handy): jeder Takt eine eigene Zeile
PRO_SEITE = 9                     # Zeilen je Seite (nur in der breiten Fassung; die schmale steht auf einer Seite)
TOL = 1e-6
FONT = "Arial, 'Liberation Sans', 'Helvetica Neue', Helvetica, sans-serif"
LEICHT_DECKUNG = 0.13             # Deckkraft des grauen Grunds

# Breite einer Schrift in Vielfachen der Schriftgröße – bewusst großzügig (verschiedene Geräte, verschiedene Schriften)
_SCHMAL = set("iljtfIr.,;:!'|-–‐ ")
_BREIT = set("mwMW")


def schrift_breite(text: str, groesse: float, fett: bool = False) -> float:
    if not text:
        return 0.0
    summe = 0.0
    for c in text:
        if c in _SCHMAL:
            summe += 0.33
        elif c in _BREIT:
            summe += 0.90
        elif c.isupper():
            summe += 0.72
        elif c.isdigit():
            summe += 0.70 if fett else 0.60
        elif c == MINUS:
            summe += 0.70
        else:
            summe += 0.60
    return summe * groesse * (1.04 if fett else 1.0)


def loch_text(loch: int) -> str:
    """6 -> „6“ (pusten), -6 -> „−6“ (ziehen, echtes Minus)."""
    return (MINUS if loch < 0 else "") + str(abs(loch))


def zahl(x: float) -> str:
    return f"{x:.2f}".rstrip("0").rstrip(".")


def zeit(t: float) -> str:
    """Zeitpunkt in ganzen Noten, wie im Lied-JSON (sechs Stellen)."""
    return f"{round(t, 6):.6f}".rstrip("0").rstrip(".")


def takte_von(takt: dict, laenge: float) -> list:
    """[(Nummer oder None, Anfang, Ende)] – ein Auftakt ist Takt 0 ohne Nummer, Takt 1 der erste volle Takt."""
    bar, pickup = float(takt["barLength"]), float(takt["pickup"])
    out = []
    if pickup > TOL:
        out.append((None, 0.0, pickup))
    k = 1
    while True:
        a = pickup + (k - 1) * bar
        if a >= laenge - TOL:
            break
        out.append((k, a, a + bar))
        k += 1
    return out


def zellen(noten: list, anfang: float, ende: float) -> list:
    """Die Zellen eines Takts in Reihenfolge: ('note', t, d, Note, fortsetzung) und ('pause', t, d, None, False).
    Ein Ton über den Taktstrich wird geteilt, sein zweiter Teil ist eine Fortsetzung (Strich ohne Zahl und Silbe)."""
    out, ende_vorher = [], anfang
    for n in noten:
        a, b = max(n["t"], anfang), min(n["t"] + n["d"], ende)
        if b <= a + TOL:
            continue
        if a > ende_vorher + TOL:
            out.append(("pause", ende_vorher, a - ende_vorher, None, False))
        out.append(("note", a, b - a, n, n["t"] < anfang - TOL))
        ende_vorher = b
    if ende_vorher < ende - TOL:
        out.append(("pause", ende_vorher, ende - ende_vorher, None, False))
    return out


def zelle_breite(art: str, d: float, n, fortsetzung: bool) -> float:
    """Breite einer Zelle: der Strich (Maßstab U), mindestens so viel, wie Zahl und Silbe brauchen."""
    breit = d * U
    if art == "note" and not fortsetzung:
        breit = max(breit, schrift_breite(loch_text(n["hole"]), ZAHL, True) + 8)
        if n.get("syl"):
            breit = max(breit, schrift_breite(n["syl"], SILBE) + 8)
    return breit


def takt_layout(nr, anfang: float, ende: float, noten: list) -> dict:
    zs, x = [], PAD_L
    for art, t, d, n, fort in zellen(noten, anfang, ende):
        w = zelle_breite(art, d, n, fort)
        zs.append({"art": art, "t": t, "d": d, "n": n, "fort": fort, "x": x, "w": w})
        x += w
    return {"nr": nr, "t0": anfang, "t1": ende, "zellen": zs, "breite": x + PAD_R}


def zeilen_packen(takte: list, breite: float = BREITE) -> list:
    """Die Takte der Reihe nach in Zeilen packen: so viele, wie in `breite` passen (mindestens einer; mit 0 genau einer je Zeile)."""
    zeilen, cur, w = [], [], 0.0
    for t in takte:
        if cur and w + t["breite"] > breite:
            zeilen.append(cur)
            cur, w = [], 0.0
        cur.append(t)
        w += t["breite"]
    if cur:
        zeilen.append(cur)
    return zeilen


def attr(t: float, art: str, sys: float) -> str:
    return f'class="vk" data-t="{zeit(t)}" data-k="{art}" data-sys="{zeit(sys)}"'


STUMMEL = 8.0       # Der Taktstrich trägt die Zeitmarke erst ab hier: Zahl und Nummer ragen darüber, so findet die Übungsseite (docs/viewer/streifen.js,
                    # `lanes`) die freie Lücke über der Zeile für den Rückmelde-Streifen – der oberste Rand der markierten Zeichen
                    # darf nicht der oberste der Zeile sein


def taktstrich(x: float, y: float, t: float, sys: float, extra: str = "") -> str:
    """Ein Taktstrich: oben ein unmarkierter Stummel, darunter der Strich mit Zeitmarke."""
    return (f'<rect x="{zahl(x)}" y="{zahl(y)}" width="2" height="{zahl(STUMMEL)}" fill="currentColor"/>'
            f'<g {attr(t, "bar", sys)}><rect x="{zahl(x)}" y="{zahl(y + STUMMEL)}" width="2" height="{zahl(HOEHE - STUMMEL)}" fill="currentColor"/>{extra}</g>')


ATEM = ","


def zeichne_zeile(zeile: list, y: float, leichte: set, letzte_zeile_ende: bool, atem: set = frozenset()) -> list:
    """SVG-Teile einer Zeile (hinten der Grund, dann Striche und Zahlen, Silben, Taktstriche) mit Oberkante y."""
    grund, vorn = [], []
    sys = zeile[0]["t0"]
    x0 = RAND
    zahl_y, strich_y, silbe_y = y + 70.0, y + 80.0, y + 108.0
    for takt in zeile:
        bx = x0
        if takt["nr"] in leichte:
            grund.append(f'<rect x="{zahl(bx)}" y="{zahl(y)}" width="{zahl(takt["breite"])}" height="{zahl(HOEHE)}" '
                         f'fill="currentColor" fill-opacity="{LEICHT_DECKUNG}"/>')
        vorn.append(taktstrich(bx, y, takt["t0"], sys))
        if takt["nr"] is not None:
            vorn.append(f'<text x="{zahl(bx + 7)}" y="{zahl(y + 17)}" font-family="{FONT}" font-size="15" font-weight="bold" '
                        f'fill="currentColor" fill-opacity="0.62">{takt["nr"]}</text>')
        for z in takt["zellen"]:
            cx = bx + z["x"]
            if z["art"] == "pause":
                vorn.append(f'<g {attr(z["t"], "r", sys)}><line x1="{zahl(cx + 3)}" y1="{zahl(strich_y + 3)}" x2="{zahl(cx + z["w"] - 3)}" '
                            f'y2="{zahl(strich_y + 3)}" stroke="currentColor" stroke-opacity="0.5" stroke-width="3" stroke-dasharray="3 7"/></g>')
                continue
            n = z["n"]
            laenge = max(6.0, z["d"] * U - 6)
            strich = (f'<rect x="{zahl(cx + 2)}" y="{zahl(strich_y)}" width="{zahl(laenge)}" height="7" rx="3.5" fill="currentColor"/>')
            if z["fort"]:
                vorn.append(strich)       # der Ton klingt über den Taktstrich weiter: nur der Strich
                continue
            text = loch_text(n["hole"])
            vorn.append(f'<g {attr(z["t"], "n", sys)}><text x="{zahl(cx + 3)}" y="{zahl(zahl_y)}" font-family="{FONT}" font-size="{ZAHL}" '
                        f'font-weight="bold" fill="currentColor">{text}</text></g>')
            vorn.append(strich)
            if n.get("syl"):
                vorn.append(f'<text x="{zahl(cx + 3)}" y="{zahl(silbe_y)}" font-family="{FONT}" font-size="{SILBE}" '
                            f'fill="currentColor">{html.escape(n["syl"], quote=False)}</text>')
        x0 += takt["breite"]
        if takt["nr"] in atem:        # Atemzeichen: ein Komma links oben am Taktstrich nach diesem Takt (nicht über der Zeile: dort liegt der Streifen)
            vorn.append(f'<text x="{zahl(x0 - 6)}" y="{zahl(y + 30)}" text-anchor="end" font-family="{FONT}" font-size="40" '
                        f'font-weight="bold" fill="currentColor">{ATEM}</text>')
    schluss = zeile[-1]["t1"]
    if letzte_zeile_ende:        # Schlussstrich: dünn und dick
        vorn.append(taktstrich(x0 - 5, y, schluss, sys, extra=f'<rect x="{zahl(x0)}" y="{zahl(y + STUMMEL)}" width="5" height="{zahl(HOEHE - STUMMEL)}" fill="currentColor"/>'))
        vorn.append(f'<rect x="{zahl(x0)}" y="{zahl(y)}" width="5" height="{zahl(STUMMEL)}" fill="currentColor"/>')
    else:
        vorn.append(taktstrich(x0, y, schluss, sys))
    return grund + vorn


def umbrechen(text: str, groesse: float, breite: float) -> list:
    """Ein Absatz auf Zeilen verteilt, nach Wörtern; die Breite wird mit `schrift_breite` geschätzt (die ist großzügig, daher Faktor 0,85)."""
    zeilen, cur = [], ""
    for wort in text.split(" "):
        probe = f"{cur} {wort}" if cur else wort
        if cur and schrift_breite(probe, groesse) * 0.85 > breite:
            zeilen.append(cur)
            cur = wort
        else:
            cur = probe
    if cur:
        zeilen.append(cur)
    return zeilen


def kopf(titel: str, name: str, hat_leichte: bool, breite: float, hat_atem: bool = False, hinweis: str = "") -> tuple:
    """(SVG-Teile, Höhe des Titelblocks): Überschrift und Legende; die Legende bricht an der Breite um."""
    t = []
    t.append(f'<text x="{zahl(RAND)}" y="40" font-family="{FONT}" font-size="30" font-weight="bold" fill="currentColor">{html.escape(titel, quote=False)}</text>')
    t.append(f'<text x="{zahl(RAND)}" y="72" font-family="{FONT}" font-size="21" fill="currentColor">{html.escape(name, quote=False)} – Lochzeile</text>')
    absaetze = [f"Die Zahl ist das Loch. Mit Minus davor ({MINUS}6) ziehen, ohne Minus (6) pusten. Der Strich zeigt, wie lange der Ton klingt.",
                "Gestrichelt = Pause." + (" Komma über dem Taktstrich = hier atmen." if hat_atem else "")
                + (" Grau hinterlegt = leichte Takte: die zuerst üben, bei den anderen mitsingen." if hat_leichte else "")]
    if hinweis:
        absaetze.append(hinweis)
    zeilen = [z for a in absaetze for z in umbrechen(a, 16, breite - 2 * RAND)]
    for i, z in enumerate(zeilen):
        t.append(f'<text x="{zahl(RAND)}" y="{zahl(104 + ZEILE_KOPF * i)}" font-family="{FONT}" font-size="16" fill="currentColor" fill-opacity="0.85">{html.escape(z, quote=False)}</text>')
    return t, KOPF_BASIS + ZEILE_KOPF * len(zeilen)


def zeilen_zeiten(noten: list, takt: dict, laenge: float) -> list:
    """[(Anfang, Ende)] der Zeilen der breiten Fassung – danach richten sich die Schritte „Zeile n“ des Lernpfads, auch wenn
    das Handy die schmale Fassung mit einem Takt je Zeile zeigt."""
    noten = sorted(noten, key=lambda n: n["t"])
    zeilen = zeilen_packen([takt_layout(nr, a, b, noten) for nr, a, b in takte_von(takt, laenge)])
    return [(z[0]["t0"], min(z[-1]["t1"], laenge)) for z in zeilen]


def seiten(titel: str, name: str, noten: list, takt: dict, laenge: float, leichte=(), fuer_druck: bool = False,
           atem=(), hinweis: str = "", schmal: bool = False) -> list:
    """Die Lochzeile als SVG-Seiten (Texte). `noten`: Töne der Stimme mit t, d (ganze Noten), hole (ganze Zahl, minus = ziehen)
    und optional syl; `takt`: barLength und pickup; `laenge`: Länge des Stücks; `leichte`: Nummern der leichten Takte; `atem`:
    Nummern der Takte, nach denen ein Atemzeichen steht; `hinweis`: ein Satz im Kopf; `schmal`: ein Takt je Zeile (Handy)."""
    noten = sorted(noten, key=lambda n: n["t"])
    leichte, atem = set(leichte), set(atem)
    takte = [takt_layout(nr, a, b, noten) for nr, a, b in takte_von(takt, laenge)]
    zeilen = zeilen_packen(takte, SCHMAL_BREITE if schmal else BREITE)
    luecke = LUECKE_DRUCK if fuer_druck else LUECKE_WEB
    zeilen_breite = max(t["breite"] for t in takte) if schmal else BREITE
    breite = zeilen_breite + 2 * RAND
    pro_seite = len(zeilen) if schmal else PRO_SEITE
    out = []
    for s0 in range(0, len(zeilen), pro_seite):
        teil = zeilen[s0:s0 + pro_seite]
        hat_kopf = s0 == 0
        teile, kopf_hoehe = kopf(titel, name, bool(leichte), breite, bool(atem), hinweis) if hat_kopf else ([], 20.0)
        y = kopf_hoehe + luecke
        for i, zeile in enumerate(teil):
            teile += zeichne_zeile(zeile, y, leichte, s0 + i == len(zeilen) - 1, atem)
            y += HOEHE + luecke
        hoehe = y - luecke + 20
        out.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {zahl(breite)} {zahl(hoehe)}" width="{zahl(breite)}" height="{zahl(hoehe)}">\n'
                   + "\n".join(teile) + "\n</svg>\n")
    return out


def druck_html(titel: str, svgs: list) -> str:
    """Die Seiten für Chrome (PDF): jede SVG-Seite auf eine A4-Seite, volle Breite."""
    seiten_html = "\n".join(f'<div class="seite">\n{s}</div>' for s in svgs)
    return f"""<!DOCTYPE html>
<!-- Lochzeile der Mundharmonika ({html.escape(titel, quote=False)}) – erzeugt von tools/lied.py (tools/lochzeile.py) aus den Noten, nicht von Hand ändern. -->
<html lang="de"><head><meta charset="utf-8">
<style>
@page {{ size: A4; margin: 12mm; }}
body {{ margin: 0; color: #000; background: #fff; }}
.seite {{ break-after: page; }}
.seite:last-child {{ break-after: auto; }}
.seite svg {{ display: block; width: 100%; height: auto; }}
</style></head><body>
{seiten_html}
</body></html>
"""
