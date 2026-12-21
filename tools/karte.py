"""Die Schüttelei-Karte eines Stücks aus der Schüttelei-Stimme und dem Liedtext der Melodie (Konzept
konzept/erledigt/neues-stueck.md, Abschnitt 6.3). Reine Funktionen ohne LilyPond und ohne Dateien – `tools/lied.py` ruft
`karte_html` mit den Notenereignissen auf. Geprüft wird die Karte von Stille Nacht (`tests/stille-nacht.test.mjs`, alle
Stücke in `tests/stuecke.test.mjs`) und die des Probestücks (`tests/probestueck.py`).

Aussehen wie die handgeschriebene Karte vorher: eine nummerierte Zeile je Kartenzeile, eine Zelle je Silbe, ein Ei über
jeder Silbe, auf die ein Schüttler fällt (die Silbe dann groß), eine Zelle „…“ mit Ei, wenn ein Schüttler in eine
gehaltene Silbe fällt, vier Farben im Wechsel, am Schluss die Hand mit „still!“.
"""
import html
import re

# Eine Farbe je Kartenzeile, im Wechsel: rot, orange, blau, grün
FARBEN = ("#ff6b6b", "#ffb347", "#4fc3f7", "#81c784")
RAND_ZELLEN = 10          # mehr Zellen in einer Zeile: Warnung (die Zeile bricht nicht um)
TOLERANZ = 1e-6


class KarteFehler(Exception):
    pass


def ei(farbe: str) -> str:
    return ('<svg class="egg" viewBox="0 0 40 52"><ellipse cx="20" cy="28" rx="16" ry="21" fill="' + farbe +
            '" stroke="#333" stroke-width="2"/><ellipse cx="13" cy="19" rx="4" ry="6" fill="white" opacity=".6"/></svg>')


def takt_nr(t: float, pickup: float, bar: float) -> int:
    """Nummer des Takts zu t (Takt 1 = erster voller Takt); ein Schüttler im Auftakt gehört zu Takt 1, also Zeile 1."""
    return 1 if t < pickup - TOLERANZ else int((t - pickup) / bar + TOLERANZ) + 1


def zeile_von(nr: int, zeilen: list):
    """Index (ab 0) der Kartenzeile, die Takt `nr` enthält; None, wenn keine."""
    for i, (a, b) in enumerate(zeilen):
        if a <= nr <= b:
            return i
    return None


def zellen(melodie: list, schuettler: list, takt: dict, zeilen: list, ersatz: dict) -> list:
    """[[{text, ei}, …] je Kartenzeile]. `melodie`: Noten der Melodie-Stimme (mit `syl`), `schuettler`: Noten der
    Schüttelei-Stimme; `ersatz`: {Zeilennummer (Text): {Silbe: Ersatz}}."""
    pickup, bar = float(takt["pickup"]), float(takt["barLength"])
    je_zeile = [[] for _ in zeilen]          # je Zeile [(t, Reihenfolge, Zelle)]
    silben_zellen = {}                        # t -> Zelle der Silbe, die dort beginnt
    for n in melodie:
        if "syl" not in n:
            continue
        i = zeile_von(takt_nr(n["t"], pickup, bar), zeilen)
        if i is None:
            continue
        text = n["syl"][:-1] if n["syl"].endswith("-") else n["syl"]
        zelle = {"text": text, "ei": False}
        je_zeile[i].append((n["t"], 0, zelle))
        silben_zellen[round(n["t"], 5)] = zelle
    for n in schuettler:
        if n.get("x"):                        # zweiter Ton eines Zweiklangs: ein Schüttler zählt einmal
            continue
        nr = takt_nr(n["t"], pickup, bar)
        i = zeile_von(nr, zeilen)
        if i is None:
            raise KarteFehler(f"der Schüttler in Takt {nr} liegt in keiner Kartenzeile (lied.toml, karte_inhalt)")
        zelle = silben_zellen.get(round(n["t"], 5))
        if zelle and any(z is zelle for _, _, z in je_zeile[i]):
            zelle["ei"] = True
        else:                                 # in eine gehaltene Silbe (oder in eine Pause) fällt ein Schüttler
            je_zeile[i].append((n["t"], 1, {"text": "…", "ei": True}))
    ergebnis = []
    for i, eintraege in enumerate(je_zeile):
        zeile = [z for _, _, z in sorted(eintraege, key=lambda e: (e[0], e[1]))]
        if not zeile:
            raise KarteFehler(f"Kartenzeile {i + 1} (Takt {zeilen[i][0]}–{zeilen[i][1]}) hat keine Silbe und keinen Schüttler")
        ergebnis.append(zeile)
    for schluessel, tausch in ersatz.items():
        try:
            nr = int(schluessel)
        except ValueError:
            raise KarteFehler(f"karte_inhalt.ersatz: „{schluessel}“ ist keine Zeilennummer")
        if not 1 <= nr <= len(ergebnis):
            raise KarteFehler(f"karte_inhalt.ersatz: Zeile {nr} gibt es nicht (die Karte hat {len(ergebnis)} Zeilen)")
        for alt, neu in tausch.items():
            treffer = [z for z in ergebnis[nr - 1] if z["text"] == alt]
            if not treffer:
                raise KarteFehler(f"karte_inhalt.ersatz: die Silbe „{alt}“ kommt in Zeile {nr} nicht vor "
                                  f"(Silben dort: {' '.join(z['text'] for z in ergebnis[nr - 1])})")
            for z in treffer:
                z["text"] = neu
    return ergebnis


def eier_satz(je_zeile: list) -> str:
    """Der Satz mit den Zahlen: gleich viele Eier je Zeile, nur die letzte weicht ab, oder die Zahl je Zeile."""
    zahlen = [sum(1 for z in zeile if z["ei"]) for zeile in je_zeile]

    def eier(n):
        return f"{n} Ei" if n == 1 else f"{n} Eier"
    if len(set(zahlen)) == 1:
        satz = f"Jede Zeile hat <b>{eier(zahlen[0])}</b>"
    elif len(set(zahlen[:-1])) == 1:
        satz = f"Jede Zeile hat <b>{eier(zahlen[0])}</b> – nur die letzte hat {zahlen[-1]}"
    else:
        satz = f"Die Zeilen haben <b>{', '.join(str(n) for n in zahlen)} Eier</b>"
    return satz + ", dann <b>Ei ganz still halten</b>."


def frei(text: str) -> str:
    """Freier Text aus lied.toml: `**fett**`, Zeilenumbrüche als <br>."""
    t = html.escape(text.strip(), quote=False)
    t = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", t)
    return t.replace("\n", "<br>\n")


CSS = """@page { size: A4; margin: 12mm; }
body { font-family: 'DejaVu Sans', sans-serif; color:#222; zoom:0.9; }
h1 { text-align:center; font-size:30pt; margin:0 0 2mm; }
.sub { text-align:center; font-size:14pt; margin-bottom:6mm; color:#555; }
.rule { display:flex; align-items:center; justify-content:center; gap:5mm; font-size:17pt;
         border:3px dashed #ffb347; border-radius:12px; padding:4mm; margin-bottom:4mm; }
.rule .egg { width:34px; height:44px; }
.row { display:flex; align-items:flex-end; gap:5mm; margin:0 0 3mm; padding-bottom:2mm;
        border-bottom:2px solid #eee; }
.num { font-size:14pt; color:#aaa; width:8mm; align-self:center; }
.cell { display:flex; flex-direction:column; align-items:center; }
.top { height:50px; display:flex; align-items:flex-end; }
.egg { width:38px; height:50px; }
.syl { font-size:17pt; color:#999; margin-top:2mm; }
.syl.big { font-size:23pt; font-weight:bold; color:#111; }
.stop { font-size:18pt; font-weight:bold; color:#c62828; }
.psst { font-size:34pt; }
.end { font-size:15pt; text-align:center; margin-top:4mm; }
.adult { font-size:10pt; color:#555; border-top:1px solid #ccc; margin-top:4mm; padding-top:2mm; }"""


def karte_html(kurztitel: str, ordner_name: str, melodie: list, schuettler: list, takt: dict, inhalt: dict):
    """(HTML der Karte, [Warnungen]). `inhalt` ist `karte_inhalt` aus lied.toml (zeilen, ersatz, hinweis, erwachsene)."""
    zeilen = inhalt.get("zeilen")
    if not (isinstance(zeilen, list) and zeilen and all(isinstance(z, list) and len(z) == 2 and all(isinstance(x, int) for x in z)
                                                        and 1 <= z[0] <= z[1] for z in zeilen)):
        raise KarteFehler("karte_inhalt.zeilen besteht aus Paaren [von, bis] ganzer Taktnummern")
    je_zeile = zellen(melodie, schuettler, takt, zeilen, inhalt.get("ersatz", {}))
    warnungen = []
    out = [f"""<!DOCTYPE html>
<!-- Schüttelei-Bildkarte ({html.escape(kurztitel, quote=False)}) – erzeugt von tools/lied.py aus den Noten und lied.toml, nicht von Hand ändern.
     Jede .cell = eine Silbe; ein <svg class="egg"> darüber = einmal schütteln.
     PDF erzeugen: python3 tools/lied.py {ordner_name} (an der Repo-Wurzel) --><html lang="de"><head><meta charset="utf-8">
<style>
{CSS}
</style></head><body>
<h1>{html.escape(kurztitel, quote=False)} – Schüttelei</h1>
<div class="sub">Die Vanillekipferl-Combo · Bildkarte für den Ei-Chef</div>
<div class="rule">{ei(FARBEN[1])} <span>Wenn über einem Wort ein <b>Ei</b> ist:<br><b>einmal schütteln!</b></span></div>

"""]
    for i, zeile in enumerate(je_zeile):
        farbe = FARBEN[i % len(FARBEN)]
        zeilen_html = []
        for z in zeile:
            oben = ei(farbe) if z["ei"] else ""
            klasse = "syl big" if z["ei"] else "syl"
            zeilen_html.append(f'  <div class="cell"><div class="top">{oben}</div>'
                               f'<div class="{klasse}">{html.escape(z["text"], quote=False)}</div></div>')
        if i == len(je_zeile) - 1:
            zeilen_html.append('  <div class="cell"><div class="top"><span class="psst">✋</span></div>'
                               '<div class="syl stop">still!</div></div>')
        if len(zeilen_html) > RAND_ZELLEN:
            warnungen.append(f"Schüttelei-Karte: Zeile {i + 1} hat {len(zeilen_html)} Zellen (mehr als {RAND_ZELLEN}) – "
                             "die Zeile bricht nicht um und läuft vielleicht über den Rand")
        out.append(f'<div class="row"><div class="num">{i + 1}</div>\n' + "\n".join(zeilen_html) + "</div>\n")
    hinweis = inhalt.get("hinweis")
    out.append(f'\n<div class="end">{eier_satz(je_zeile)}' + (f" {frei(hinweis)}" if hinweis else "") + "</div>\n")
    if inhalt.get("erwachsene"):
        out.append(f'\n<div class="adult"><b>Für Erwachsene:</b> {html.escape(inhalt["erwachsene"].strip(), quote=False)}</div>\n')
    out.append("</body></html>")
    return "".join(out), warnungen
