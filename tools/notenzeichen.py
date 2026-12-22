#!/usr/bin/env python3
"""Notenzeichen für den Notenlesetrainer: LilyPond-Glyphen -> eingechecktes Modul docs/js/notenzeichen.js.

Der Trainer (docs/lesen/) zeichnet Violin- und Bassschlüssel, ganze Note, Kreuz und B als SVG-Pfade der Schrift Emmentaler – so
sehen sie aus wie auf den Notenblättern der Stücke, deren SVGs dieselben Pfade enthalten. Keine Webfonts, keine
Unicode-Notenzeichen (𝄞 und 𝄢 fehlen auf manchen Handys; Konzept konzept/erledigt/notenlesen.md, Abschnitt 9).

Das Werkzeug setzt die feste kleine Datei tools/lilypond/notenzeichen.ly (ein Violinschlüssel, cis'' und des'' als ganze
Noten, dahinter ein Bassschlüssel in voller Größe), ruft LilyPond auf demselben Weg wie tools/lied.py (im PATH, sonst das Paket `lilypond`), liest die Pfade der
sechs Zeichen aus dem SVG (nach der x-Lage sortiert: Violinschlüssel, Kreuz, Notenkopf, B, Notenkopf, Bassschlüssel) und schreibt sie samt
Außenmaßen, LilyPond-Version und Stempel der .ly-Datei in docs/js/notenzeichen.js. Das Modul wird eingecheckt (erzeugte
Datei, nie von Hand ändern); tests/notenzeichen.test.mjs gleicht es mit der Ausgabe dieses Werkzeugs ab.

  uv run --with lilypond python tools/notenzeichen.py            schreibt docs/js/notenzeichen.js
  uv run --with lilypond python tools/notenzeichen.py --pruefen  vergleicht das Modul mit der frischen Ausgabe
                                                                  (Exit 0 gleich, 1 verschieden, 3 kein LilyPond)
  ... --ausgabe <Datei>   schreibt statt nach docs/js/ in eine andere Datei (Wegwerf-Ordner)
"""
import argparse
import hashlib
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

WURZEL = pathlib.Path(__file__).resolve().parent.parent
QUELLE = WURZEL / "tools" / "lilypond" / "notenzeichen.ly"
ZIEL = WURZEL / "docs" / "js" / "notenzeichen.js"
EINHEIT = 0.004   # Linienabstand je Schrifteinheit: LilyPond zeichnet mit scale(0.0040, -0.0040), ein Linienabstand ist 1 im SVG
ZEICHEN = ["schluessel", "bassschluessel", "kreuz", "ganze", "be"]   # in der Reihenfolge ihrer Pfade (nach x)


def abbruch(text: str, code: int = 2):
    print(f"notenzeichen: {text}", file=sys.stderr)
    sys.exit(code)


def find_lilypond() -> str:
    exe = shutil.which("lilypond")
    if exe:
        return exe
    try:
        import lilypond  # pip-Paket mit mitgelieferten Binaries
        return str(lilypond.executable())
    except (ImportError, AttributeError):   # ohne das Paket findet Python den Ordner tools/lilypond/ als leeres Namensraum-Paket
        abbruch("LilyPond nicht gefunden – installieren oder mit `uv run --with lilypond` aufrufen.", 3)


# ---------------------------------------------------------------- Pfade lesen und vermessen
def pfad_punkte(d: str):
    """Alle Punkte eines SVG-Pfads (Kurven in 32 Schritten abgetastet) – für die Außenmaße. Nur die Befehle, die LilyPond schreibt."""
    teile = re.findall(r"[MmLlHhVvCcSsQqZz]|-?\d*\.?\d+(?:e-?\d+)?", d)
    punkte, i = [], 0
    x = y = sx = sy = 0.0
    befehl = None
    letzte_ctrl = None
    n = {"M": 2, "L": 2, "H": 1, "V": 1, "C": 6, "S": 4, "Q": 4}

    def zahl():
        nonlocal i
        w = float(teile[i]); i += 1
        return w

    def kubisch(p0, p1, p2, p3):
        for k in range(1, 33):
            t = k / 32
            u = 1 - t
            punkte.append((u**3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t**3 * p3[0],
                           u**3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t**3 * p3[1]))

    while i < len(teile):
        if re.fullmatch(r"[A-Za-z]", teile[i]):
            befehl = teile[i]; i += 1
            if befehl in "Zz":
                x, y = sx, sy; letzte_ctrl = None
                continue
        elif befehl is None:
            abbruch(f"Pfad beginnt ohne Befehl: {d[:40]}")
        rel = befehl.islower(); b = befehl.upper()
        if b not in n:
            abbruch(f"Pfadbefehl {befehl} nicht unterstützt")
        w = [zahl() for _ in range(n[b])]
        if b == "M":
            x, y = (x + w[0], y + w[1]) if rel else (w[0], w[1]); sx, sy = x, y; punkte.append((x, y)); befehl = "l" if rel else "L"; letzte_ctrl = None
        elif b == "L":
            x, y = (x + w[0], y + w[1]) if rel else (w[0], w[1]); punkte.append((x, y)); letzte_ctrl = None
        elif b == "H":
            x = x + w[0] if rel else w[0]; punkte.append((x, y)); letzte_ctrl = None
        elif b == "V":
            y = y + w[0] if rel else w[0]; punkte.append((x, y)); letzte_ctrl = None
        elif b == "C":
            ox, oy = (x, y) if rel else (0, 0)
            p1, p2, p3 = (ox + w[0], oy + w[1]), (ox + w[2], oy + w[3]), (ox + w[4], oy + w[5])
            kubisch((x, y), p1, p2, p3); x, y = p3; letzte_ctrl = p2
        elif b == "S":
            ox, oy = (x, y) if rel else (0, 0)
            p1 = (2 * x - letzte_ctrl[0], 2 * y - letzte_ctrl[1]) if letzte_ctrl else (x, y)
            p2, p3 = (ox + w[0], oy + w[1]), (ox + w[2], oy + w[3])
            kubisch((x, y), p1, p2, p3); x, y = p3; letzte_ctrl = p2
        elif b == "Q":
            ox, oy = (x, y) if rel else (0, 0)
            q1, q2 = (ox + w[0], oy + w[1]), (ox + w[2], oy + w[3])
            p1 = (x + 2 / 3 * (q1[0] - x), y + 2 / 3 * (q1[1] - y)); p2 = (q2[0] + 2 / 3 * (q1[0] - q2[0]), q2[1] + 2 / 3 * (q1[1] - q2[1]))
            kubisch((x, y), p1, p2, q2); x, y = q2; letzte_ctrl = None
    return punkte


def lies_svg(svg: str):
    """[(x im SVG, d)] aller Glyph-Pfade, nach x sortiert."""
    treffer = re.findall(r'<g transform="translate\(([-\d.]+), ([-\d.]+)\)">\s*<path transform="scale\(([-\d.]+), ([-\d.]+)\)" d="([^"]+)"', svg)
    glyphen = []
    for x, y, sx, sy, d in treffer:
        if abs(float(sx) - EINHEIT) > 1e-9 or abs(float(sy) + EINHEIT) > 1e-9:
            abbruch(f"unerwarteter Maßstab {sx}, {sy} (erwartet {EINHEIT}, -{EINHEIT}) – LilyPond hat das SVG anders geschrieben")
        glyphen.append((float(x), re.sub(r"\s+", " ", d.strip())))
    glyphen.sort(key=lambda g: g[0])
    return glyphen


def erzeuge() -> dict:
    lily = find_lilypond()
    version = subprocess.run([lily, "--version"], capture_output=True, text=True).stdout.splitlines()[0].strip()
    with tempfile.TemporaryDirectory(prefix="notenzeichen-") as tmp:
        tmp = pathlib.Path(tmp)
        r = subprocess.run([lily, "--svg", "-dno-point-and-click", "-o", str(tmp / "z"), str(QUELLE)], capture_output=True, text=True)
        if r.returncode != 0:
            abbruch("LilyPond ist mit Fehler beendet:\n" + "\n".join(r.stderr.strip().splitlines()[-15:]))
        svg = (tmp / "z.svg").read_text()
    glyphen = lies_svg(svg)
    if len(glyphen) != 6:
        abbruch(f"{len(glyphen)} Zeichen im SVG, erwartet 6 (Violinschlüssel, Kreuz, Notenkopf, B, Notenkopf, Bassschlüssel)")
    if glyphen[2][1] != glyphen[4][1]:
        abbruch("die beiden Notenköpfe sind nicht gleich – die Reihenfolge der Zeichen stimmt nicht")
    ds = {"schluessel": glyphen[0][1], "bassschluessel": glyphen[5][1], "kreuz": glyphen[1][1], "ganze": glyphen[2][1], "be": glyphen[3][1]}
    ergebnis = {"lilypond": version, "quelle": hashlib.sha256(QUELLE.read_bytes()).hexdigest()[:12], "zeichen": {}}
    for name in ZEICHEN:
        pts = pfad_punkte(ds[name])
        xs, ys = [p[0] for p in pts], [p[1] for p in pts]
        # Außenmaße in Schrifteinheiten, y nach oben (der Pfad ist so geschrieben und wird mit scale(.., -..) gespiegelt): links, unten, rechts, oben
        ergebnis["zeichen"][name] = {"d": ds[name], "box": [round(min(xs)), round(min(ys)), round(max(xs)), round(max(ys))]}
    # Plausibilität: der Violinschlüssel ist das höchste Zeichen, der Notenkopf breiter als hoch, das Kreuz höher als breit; der Bassschlüssel (Ursprung auf der F-Linie)
    # reicht deutlich tiefer unter seinen Ursprung als darüber und ist niedriger als der Violinschlüssel
    b = {k: v["box"] for k, v in ergebnis["zeichen"].items()}
    hoehe = {k: v[3] - v[1] for k, v in b.items()}; breite = {k: v[2] - v[0] for k, v in b.items()}
    bass = b["bassschluessel"]
    if not (hoehe["schluessel"] > hoehe["bassschluessel"] > hoehe["kreuz"] > breite["kreuz"] and breite["ganze"] > hoehe["ganze"] and hoehe["be"] > breite["be"] and -bass[1] > bass[3] > 0):
        abbruch(f"die Maße der Zeichen sind unplausibel ({b}) – stimmt die Reihenfolge?")
    return ergebnis


def modul_text(e: dict) -> str:
    z = e["zeichen"]
    zeilen = [
        "// Notenzeichen für den Notenlesetrainer (docs/lesen/): Violin- und Bassschlüssel, ganze Note, Kreuz und B als Pfade der Schrift Emmentaler,",
        "// gelesen aus dem SVG von LilyPond. ERZEUGT von tools/notenzeichen.py aus tools/lilypond/notenzeichen.ly – nicht von Hand ändern;",
        "// tests/notenzeichen.test.mjs gleicht diese Datei mit der Ausgabe des Werkzeugs ab.",
        "//",
        "// Koordinaten wie in der Schrift: y nach oben, Ursprung des Zeichens bei (0, 0); `d` ist der Pfad, `box` das Außenmaß [links, unten, rechts, oben].",
        f"// Gezeichnet wird mit scale({EINHEIT}, -{EINHEIT}) je Linienabstand (EINHEIT = Linienabstand je Schrifteinheit), der Ursprung liegt",
        "// beim Violinschlüssel auf der G-Linie, beim Bassschlüssel auf der F-Linie (zwischen seinen zwei Punkten), beim Notenkopf links in der Mitte seiner Linie bzw. seines Zwischenraums, beim Kreuz und B links, das Kreuz",
        "// in der Mitte seiner Höhe auf der Linie der Note und das B mit dem Bauch auf der Linie der Note.",
        f'export const LILYPOND = "{e["lilypond"]}";',
        f'export const QUELLE = "{e["quelle"]}";   // Anfang von SHA-256 über tools/lilypond/notenzeichen.ly',
        f"export const EINHEIT = {EINHEIT};",
        "export const NOTENZEICHEN = {",
    ]
    for name in ZEICHEN:
        zeilen.append(f'  {name}: {{ box: {z[name]["box"]}, d: "{z[name]["d"]}" }},')
    zeilen.append("};")
    return "\n".join(zeilen) + "\n"


def vergleichsform(text: str) -> str:
    """Ohne die Versionszeile: ein anderes LilyPond mit denselben Pfaden ist kein Unterschied."""
    return re.sub(r'export const LILYPOND = "[^"]*";\n', "", text)


def main():
    ap = argparse.ArgumentParser(description="Notenzeichen aus LilyPond -> docs/js/notenzeichen.js")
    ap.add_argument("--pruefen", action="store_true", help="Modul mit der frischen Ausgabe vergleichen, nichts schreiben")
    ap.add_argument("--ausgabe", help="andere Zieldatei")
    a = ap.parse_args()
    text = modul_text(erzeuge())
    ziel = pathlib.Path(a.ausgabe) if a.ausgabe else ZIEL
    if a.pruefen:
        if not ziel.exists():
            abbruch(f"{ziel} fehlt", 1)
        if vergleichsform(ziel.read_text(encoding="utf-8")) != vergleichsform(text):
            abbruch(f"{ziel} stimmt nicht mit der Ausgabe von LilyPond überein – `python tools/notenzeichen.py` ausführen", 1)
        print(f"notenzeichen: {ziel.name} stimmt mit LilyPond überein")
        return
    ziel.write_text(text, encoding="utf-8")
    print(f"notenzeichen: {ziel} geschrieben")


if __name__ == "__main__":
    main()
