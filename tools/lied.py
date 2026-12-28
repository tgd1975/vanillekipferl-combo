#!/usr/bin/env python3
"""Baut ein Stück der Vanillekipferl-Combo: PDF-Notensatz, SVG-Notenblätter, Schüttelei-Karte und Trainer-Daten.

Ein Werkzeug für alle Stücke (Konzept konzept/erledigt/neues-stueck.md, Abschnitt 4). Ein Stück-Ordner enthält

  lied.toml          Stückbeschreibung (was nicht aus den Noten hervorgeht); Name, Kachel, Saiten und Rolle der
                     Stimmen kommen als Vorgabe aus besetzung.toml an der Repo-Wurzel
                     Dazu `abzeichen`: das Motiv des Stücks für die Abzeichen (ein Emoji, Pflicht; zwei Stücke desselben Jahres
                     dürfen nicht dasselbe haben, Konzept abzeichen.md 5.3) – es landet in songs/index.json
  noten.ly           die Noten aller Stimmen (LilyPond-Variablen), `global` mit Tonart, Taktart, Auftakt, Tempo
  notensatz.ly       Layout des Drucks (Partitur und Einzelstimmen); der \\header liefert Titel, Komponist, Dichter
  viewer.ly          derselbe Satz als SVG für den Browser samt Übungsblättern

Gemeinsam für alle Stücke liegen unter tools/lilypond/ die Zeitmarken für den Viewer (zeitmarken.ily) und der Export
der Notenereignisse (export.ily); `trainer.ly` entsteht beim Bauen aus der Stimmenliste. Die Schüttelei-Karte erzeugt
tools/karte.py aus der Schüttelei-Stimme, dem Liedtext der Melodie und `karte_inhalt` in lied.toml (Konzept 6.3); ein Stück ohne
Schüttelei-Stimme hat weder Karte noch Kachel.

Ausgabe (Ziel = docs/ oder der Ordner von --docs; bei einem geschützten Stück – `geschuetzt = true` in lied.toml – steht an
jeder Datei mit Noten ein `.enc` dahinter und ihr Inhalt ist verschlüsselt, siehe tools/schutz.py):
  <Ziel>/songs/<kennung>.json                Notenereignisse aller Stimmen für den Web-Trainer
  <Ziel>/songs/index.json                    Liederliste (Konzept 4.3): ein Eintrag je Stück, neuestes Jahr zuerst; ein
                                             Einzelbau ersetzt nur den Eintrag seines Stücks, --alle schreibt sie neu
  <Ziel>/index.html                          die Blöcke der Stücke zwischen den Markierungen „stuecke:anfang/ende“
  <Ziel>/viewer/svg/<kennung>-<n>.svg        Notenblätter für den Viewer (Zuordnung Seite -> Blatt im JSON)
  <Ziel>/viewer/<kennung>-schuettelei.html   die Schüttelei-Karte (erzeugt; auch Quelle der letzte Seite des PDFs)
  <Ziel>/noten/<kennung>-notensatz.pdf       fertiger Notensatz (nur beim vollen Bau)
  <Stück-Ordner>/pdf/<kennung>-notensatz.pdf dasselbe PDF (nur beim vollen Bau ohne --docs)

Die einzige Quelle, in die das Werkzeug schreibt, ist noten.ly: Fehlt einer Note von Gitarre oder Ukulele (`bund_in_noten`)
die Angabe von Saite und Bund, rechnet es den niedrigsten Bund aus, auf dem der Ton liegt, und schreibt sie zeichengenau
wie von Hand an die Note (g'8.\\3\\fr "0", direkt nach der Dauer, vor Bögen). Vorhandene Angaben bleiben; passt eine nicht zum
Ton, bricht der Bau mit Stimme und Takt ab. Mit --pruefen und --alle wird nicht geschrieben: fehlende Angaben sind ein Fehler.

Die Länge des Stücks (`length` im JSON) reicht bis zum Ende des letzten Tons oder der letzten Pause irgendeiner Stimme (r, R, s):
Endet das Stück auf einer Pause, zählt sie mit; aufgerundet wird nicht (ein verkürzter Schlusstakt bleibt kurz).

Ein Stück ohne Gesang ist erlaubt (Konzept geschuetzte-stuecke.md, E-7): `melodie` darf eine Instrumentalstimme sein, `text`
entfällt, die Teile des Lernpfads heißen dann „Takt a–b“. Eine Saitenstimme darf ohne \\N\\fr-Angaben auskommen (E-8): mit
`bund_in_noten = false` schreibt das Werkzeug nichts in noten.ly und rechnet Saite und Bund für den Trainer wie beim E-Bass
selbst; Fingersatz (-0 … -4), Lage (\\markup) und Halb-Barré (TextSpanner) stehen LilyPond-eigen in noten.ly und sind für den
Export keine Noten. `griff_nennen = false` in der Stimme: die Hinweise des Trainers nennen keine Saite und keinen Bund (JSON `noGrip`).

Griffhilfe der Lagenübungen: Stehen in notensatz.ly Zeilen `\\griffzeile \\score { … } \\griffLayout "c" "5" "3" "3" …` (klingender Ton,
dann Saite, Bund und Finger in der 0., II., V. und VII. Lage), bekommt jede Saitenstimme `lage0`, `lage2`, `lage5`, `lage7` ihre
Spalte als `grips` ins JSON (die Übungsseite zeigt sie aufklappbar). Der Bau bricht ab, wenn Saite und Bund nicht den Ton samt
Oktave ergeben oder die Töne nicht genau die der Stimme sind. Ohne Griffzeilen kommt kein Feld dazu.

Eine Mundharmonika-Stimme (`art = \"mundharmonika\"`, Belegung `blasen`/`ziehen` aus besetzung.toml) steht in noten.ly mit einer Lochangabe an
jeder Note (`g''8\\loch \"6\"`, `\\loch \"-6\"` = ziehen); der Bau prüft jede Angabe gegen die Belegung und bricht ab, wo ein Ton ohne
Bending nicht spielbar ist. Ihr Blatt ist die Lochzeile (tools/lochzeile.py, ohne LilyPond), im Viewer und als Seite des PDFs; die
Takte, die dort grau hinterlegt sind, nennt `leichte_takte` in lied.toml, die Takte, nach denen ein Atemzeichen steht, `atem_nach`, und
einen Satz für den Kopf des Blatts (z. B. zu weiteren Strophen) `lochzeile_hinweis`. Für das Handy erzeugt der Bau dieselbe Lochzeile mit einem Takt
je Zeile (`pagesNarrow` im Blatt des JSON).

Voraussetzungen: LilyPond >= 2.24 (im PATH oder `uv run --with lilypond`), für das PDF Chrome/Chromium und pypdf.

Aufruf, an der Repo-Wurzel:
  uv run --with lilypond --with pypdf python tools/lied.py <Stück-Ordner>            alles
  uv run --with lilypond python tools/lied.py <Stück-Ordner> --web                    nur docs/, ohne PDF und Chrome
  ... --docs <Ziel>      schreibt statt nach docs/ in einen anderen Ordner (Wegwerf-Ordner für Probestück und Tests)
  ... --ci-veroeffentlichen   nur die CI des privaten Repos: ein geschütztes Stück darf ins öffentliche docs/ (siehe unten)
  ... --pruefen          baut und prüft, schreibt nichts in die Quellen (fehlende Bundangaben sind dann ein Fehler)
  uv run --with lilypond --with pypdf python tools/lied.py --alle                     alle Stücke (schreibt wie
                                                                                      --pruefen nichts in die Quellen)

Geschützte Stücke (Konzept konzept/erledigt/geschuetzte-stuecke.md): ihre Quellen liegen im privaten Repo
(../vanillekipferl-combo-privat/<titel>-<jahr>/, mit --privat ein anderer Ort); das Passwort steht dort in geheim.toml (im
Stück-Ordner oder darüber gesucht, mit --geheim <Datei> ausdrücklich) und wird nie ausgegeben. Der Bau braucht dann das Paket
`cryptography` (`uv run --with cryptography …`). Ins öffentliche docs/ schreibt ein geschütztes Stück nur die GitHub Action des
privaten Repos (E-9): sie setzt `--ci-veroeffentlichen` (und GITHUB_ACTIONS=true); ohne den Schalter bricht der Bau ab. Zum
Ansehen und Prüfen mit `--docs <Scratch-Ordner>` bauen – dahin darf jedes Stück. `--alle` ohne den Schalter lässt die geschützten
Stücke im öffentlichen docs/ unverändert; mit `--docs` baut es die des privaten Repos mit, wenn es da ist.
"""
import argparse
import html
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import tomllib
import unicodedata
from fractions import Fraction

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))   # tools/karte.py, tools/schutz.py
import karte as kartenbau
import lochzeile
import schutz

WURZEL = pathlib.Path(__file__).resolve().parent.parent
GEMEINSAM = WURZEL / "tools" / "lilypond"
DOCS = WURZEL / "docs"
PRIVAT = WURZEL.parent / "vanillekipferl-combo-privat"   # das private Repo mit den geschützten Stücken, neben diesem
HINWEIS_CI = ("geschützte Stücke veröffentlicht die CI des privaten Repos – Quellen nach main des privaten Repos pushen; "
              "zum Ansehen mit --docs <Scratch-Ordner> bauen")

ARTEN = {"gesang": "voice", "saiten": "fretted", "tasten": "keys", "schuettler": "shaker", "mundharmonika": "harmonica"}
ROLLEN = ("begleitung", "bass", "uebrige")
NAME_TAKTE = 2   # Name eines Teils = Text der ersten NAME_TAKTE Takte, die im Teil beginnen


def abbruch(text: str):
    sys.exit(f"lied.py: {text}")


# ---------------------------------------------------------------- Stückbeschreibung

def gesperrte_kennungen() -> set:
    """`index` (Liederliste) und die Namen der gemerkten Einstellungen aus docs/js/uebung.js – sonst verwechselt
    `uebernehmeAlte` eine Stück-Kennung mit einem alten Schlüssel."""
    namen = {"index"}
    quelle = (DOCS / "js" / "uebung.js").read_text()
    for liste in ("JE_STIMME", "JE_STUECK", "FUER_ALLE"):
        m = re.search(r"export const " + liste + r"\s*=\s*\[([^\]]*)\]", quelle)
        if not m:
            abbruch(f"docs/js/uebung.js: {liste} nicht gefunden (die Sperrliste der Kennungen liest sie von dort)")
        namen |= set(re.findall(r'"([^"]+)"', m.group(1)))
    return namen


def besetzung_vorgaben(s: dict):
    """Vorgabe aus besetzung.toml (Repo-Wurzel) in jede Stimme von lied.toml einsetzen: was die Stimme selbst nennt,
    gilt; was sie nicht nennt, kommt aus `[gesang.<vorgabe>]` oder `[instrument.<vorgabe>]` – <vorgabe> ist ihre
    Kennung oder das Feld `vorgabe`. Stimmen ohne Eintrag (und ohne `vorgabe`) müssen alles selbst nennen."""
    pfad = WURZEL / "besetzung.toml"
    with open(pfad, "rb") as f:
        b = tomllib.load(f)
    alle = {**b.get("gesang", {}), **b.get("instrument", {})}
    for st in s.get("stimme", []):
        name = st.get("vorgabe", st.get("kennung"))
        if name not in alle:
            if "vorgabe" in st:
                abbruch(f"lied.toml, Stimme {st.get('kennung')}: Vorgabe „{name}“ steht nicht in besetzung.toml")
            continue
        for k, v in alle[name].items():
            st.setdefault(k, v)


BASIS_TON = {"c": 0, "d": 2, "e": 4, "f": 5, "g": 7, "a": 9, "h": 11}


def ton_midi(name: str, wo: str) -> int:
    """Ein Ton in LilyPond-Schreibweise mit deutschem h (besetzung.toml: \"c'\", \"h'\", \"fis\") -> MIDI-Nummer (c' = 60)."""
    m = re.fullmatch(r"([cdefgah])(is|es)?([',]*)", name) if isinstance(name, str) else None
    if not m or ("," in m.group(3) and "'" in m.group(3)):
        abbruch(f"{wo}: „{name}“ ist kein Ton (Schreibweise wie in LilyPond mit h: c', h', fis'', a,)")
    oktave = m.group(3).count("'") - m.group(3).count(",")
    return 48 + BASIS_TON[m.group(1)] + {"is": 1, "es": -1, None: 0}[m.group(2)] + 12 * oktave


def ton_name(midi: int) -> str:
    """MIDI-Nummer -> Ton wie in noten.ly (nederlands: b = h), nur für Meldungen."""
    namen = ["c", "cis", "d", "dis", "e", "f", "fis", "g", "gis", "a", "ais", "b"]
    oktave = midi // 12 - 4
    return namen[midi % 12] + ("'" * oktave if oktave > 0 else "," * -oktave)


def loch_text(loch: int) -> str:
    return lochzeile.loch_text(loch)


def belegung_lesen(st: dict, wo: str) -> list:
    """Die Belegung einer Mundharmonika aus `blasen` und `ziehen` (je Kanal ein Ton): [{n, blow, draw}] mit MIDI-Nummern."""
    ergebnis = {}
    for k in ("blasen", "ziehen"):
        liste = st.get(k)
        if not (isinstance(liste, list) and liste and all(isinstance(x, str) for x in liste)):
            abbruch(f"{wo}: `{k}` fehlt oder ist keine Liste von Tönen (ein Ton je Kanal, aus besetzung.toml)")
        ergebnis[k] = [ton_midi(x, f"{wo}, {k}") for x in liste]
    if len(ergebnis["blasen"]) != len(ergebnis["ziehen"]):
        abbruch(f"{wo}: `blasen` und `ziehen` haben nicht gleich viele Töne (je Kanal einer)")
    for k in ("blasen", "ziehen"):
        if ergebnis[k] != sorted(ergebnis[k]):
            abbruch(f"{wo}: `{k}` steigt nicht von Kanal zu Kanal")
    return [{"n": i + 1, "blow": b, "draw": z} for i, (b, z) in enumerate(zip(ergebnis["blasen"], ergebnis["ziehen"]))]


def ist_emoji(text: str) -> bool:
    """Genau ein Emoji (auch mit Variantenwähler, Hautton, ZWJ-Folge oder Flagge) – nichts sonst, keine Leerzeichen."""
    if not text or len(text) > 12:
        return False
    basis, davor_zwj, flagge = 0, False, 0
    for c in text:
        if c in "\ufe0f\u20e3":                                    # Variantenwähler und Schlüsselkappe gehören dazu
            continue
        if c == "\u200d":                                           # ZWJ verbindet zu einem Zeichen
            davor_zwj = True
            continue
        if "\U0001f3fb" <= c <= "\U0001f3ff":                        # Hautton
            continue
        if "\U0001f1e6" <= c <= "\U0001f1ff":                        # Flagge: zwei Regionalzeichen
            flagge += 1
            if flagge % 2 == 1:
                basis += 1
            continue
        if c in "0123456789#*" and "\u20e3" in text:                  # Schlüsselkappe (1️⃣)
            basis += 1
            continue
        if unicodedata.category(c) != "So":
            return False
        if not davor_zwj:
            basis += 1
        davor_zwj = False
    return basis == 1 and flagge % 2 == 0 and any(not c.isascii() for c in text)


def pruefe_motive(eintraege: list):
    """Zwei Stücke desselben Jahres dürfen nicht dasselbe Motiv haben (Konzept abzeichen.md 5.3). Einträge ohne Motiv
    (ein geschütztes Stück, dessen Eintrag noch von vor dem Feld stammt, bis die Action des privaten Repos läuft) zählen nicht."""
    gesehen = {}
    for e in eintraege:
        m = e.get("abzeichen")
        if not m:
            continue
        if (e["year"], m) in gesehen:
            abbruch(f"Zwei Stücke desselben Jahres tragen dasselbe Motiv der Abzeichen: „{m}“ bei {gesehen[(e['year'], m)]} und {e['id']} ({e['year']}) – "
                    "jedes Stück braucht ein eigenes `abzeichen` in lied.toml")
        gesehen[(e["year"], m)] = e["id"]


def lade_stueck(ordner: pathlib.Path) -> dict:
    """lied.toml lesen und prüfen. Gibt die Beschreibung mit `ordner` zurück."""
    pfad = ordner / "lied.toml"
    if not pfad.is_file():
        abbruch(f"{pfad} fehlt")
    with open(pfad, "rb") as f:
        s = tomllib.load(f)
    s["ordner"] = ordner
    besetzung_vorgaben(s)

    def pflicht(d, schluessel, art, wo):
        if schluessel not in d:
            abbruch(f"{wo}: `{schluessel}` fehlt")
        if not isinstance(d[schluessel], art):
            abbruch(f"{wo}: `{schluessel}` hat den falschen Typ")
        return d[schluessel]

    wo = "lied.toml"
    kennung = pflicht(s, "kennung", str, wo)
    if not re.fullmatch(r"[a-z0-9]+(-[a-z0-9]+)*", kennung):
        abbruch(f"{wo}: Kennung „{kennung}“ ist nicht kurz und klein geschrieben (a–z, 0–9, Bindestriche)")
    if kennung in gesperrte_kennungen():
        abbruch(f"{wo}: Kennung „{kennung}“ ist vergeben (Liederliste oder Name einer gemerkten Einstellung)")
    for k, art in (("jahr", int), ("reihenfolge", int), ("kurztitel", str), ("notensatz", str), ("viewer", str),
                   ("melodie", str), ("teile", list), ("seiten", list), ("stimme", list), ("blatt", list)):
        pflicht(s, k, art, wo)
    pflicht(s, "abzeichen", str, wo)
    if not ist_emoji(s["abzeichen"]):
        abbruch(f"{wo}: `abzeichen` = „{s['abzeichen']}“ ist kein einzelnes Emoji – das Motiv der Abzeichen dieses Stücks (Konzept abzeichen.md 5.3), etwa \"⭐\"")
    for k in ("notensatz", "viewer"):
        if not (ordner / s[k]).is_file():
            abbruch(f"{wo}: `{k}` = {s[k]} – Datei fehlt im Stück-Ordner")
    if not (ordner / "noten.ly").is_file():
        abbruch(f"{ordner}/noten.ly fehlt")
    ids = []
    for i, st in enumerate(s["stimme"], 1):
        w = f"{wo}, Stimme {i}"
        sid = pflicht(st, "kennung", str, w)
        w = f"{wo}, Stimme {sid}"
        pflicht(st, "name", str, w)
        for k in ("symbol", "kachel", "unterzeile"):      # die Kachel auf der Startseite
            pflicht(st, k, str, w)
        if "kurzname" in st:                              # Titel der Kopfleiste am Handy
            pflicht(st, "kurzname", str, w)
        if pflicht(st, "art", str, w) not in ARTEN:
            abbruch(f"{w}: `art` muss eine von {', '.join(ARTEN)} sein")
        var = pflicht(st, "variable", (str, list), w)
        if st["art"] == "tasten":
            if not (isinstance(var, list) and len(var) == 2):
                abbruch(f"{w}: Tasten brauchen zwei Variablen (rechte und linke Hand)")
        elif not isinstance(var, str):
            abbruch(f"{w}: `variable` muss ein Name sein")
        if st.get("rolle", "uebrige") not in ROLLEN:
            abbruch(f"{w}: `rolle` muss eine von {', '.join(ROLLEN)} sein")
        if st["art"] == "saiten":
            pflicht(st, "saiten", list, w)
            pflicht(st, "saitennamen", list, w)
            pflicht(st, "bund_in_noten", bool, w)
            if "griff_nennen" in st:                      # Trainer nennt Saite und Bund im Hinweis (Standard) oder nicht
                pflicht(st, "griff_nennen", bool, w)
            if len(st["saiten"]) != len(st["saitennamen"]):
                abbruch(f"{w}: `saiten` und `saitennamen` haben nicht gleich viele Einträge")
        elif "griff_nennen" in st:
            print(f"Hinweis: {w}: `griff_nennen` wirkt nur bei Saitenstimmen (`art = \"saiten\"`) und wird hier ignoriert")
        if st["art"] == "mundharmonika":
            st["belegung"] = belegung_lesen(st, w)         # blasen und ziehen: ein Ton je Kanal (besetzung.toml)
            if "silben" in st:
                pflicht(st, "silben", bool, w)
        ids.append(sid)
    if len(set(ids)) != len(ids):
        abbruch(f"{wo}: Stimmen-Kennungen kommen doppelt vor")
    # Die Melodie ist eine Gesangsstimme oder – bei einem Stück ohne Gesang – eine Instrumentalstimme (E-7); die
    # Schüttelei kann sie nicht sein. Der Liedtext (`text`) gehört zum Gesang: ohne Gesangsstimme darf er fehlen, mit
    # Gesangsstimme ist er Pflicht.
    if s["melodie"] not in ids:
        abbruch(f"{wo}: `melodie` = {s['melodie']} ist keine Stimme dieses Stücks")
    if next(x for x in s["stimme"] if x["kennung"] == s["melodie"])["art"] == "schuettler":
        abbruch(f"{wo}: `melodie` = {s['melodie']} ist die Schüttelei – die Melodie ist eine Gesangs- oder Instrumentalstimme")
    if "text" in s or any(st["art"] == "gesang" for st in s["stimme"]):
        pflicht(s, "text", str, wo)
    blaetter = []
    for b in s["blatt"]:
        bid = pflicht(b, "kennung", str, f"{wo}, Blatt")
        pflicht(b, "name", str, f"{wo}, Blatt {bid}")
        for sid in b.get("stimmen", []):
            if sid not in ids:
                abbruch(f"{wo}, Blatt {bid}: Stimme „{sid}“ gibt es nicht")
        blaetter.append(bid)
    if len(set(blaetter)) != len(blaetter):
        abbruch(f"{wo}: Blatt-Kennungen kommen doppelt vor")
    if any(b == "schuettelei" for b in blaetter):
        abbruch(f"{wo}: das Blatt `schuettelei` ist die Karte und kommt nicht aus dem Notensatz")
    harfen = [st["kennung"] for st in s["stimme"] if st["art"] == "mundharmonika"]
    for b in blaetter:
        if b in harfen:
            abbruch(f"{wo}: das Blatt `{b}` ist die Lochzeile der Mundharmonika – sie entsteht aus den Noten (tools/lochzeile.py), nicht aus dem Notensatz")
    for schluessel, was in (("leichte_takte", "die Takte, die das Blatt der Mundharmonika grau hinterlegt"),
                            ("atem_nach", "die Takte, nach denen auf dem Blatt der Mundharmonika ein Atemzeichen steht")):
        nummern = s.get(schluessel, [])
        if not (isinstance(nummern, list) and all(isinstance(x, int) and not isinstance(x, bool) and x >= 1 for x in nummern)):
            abbruch(f"{wo}: `{schluessel}` besteht aus ganzen Taktnummern ab 1 ({was})")
        if nummern and not harfen:
            abbruch(f"{wo}: `{schluessel}` gibt es nur mit einer Mundharmonika-Stimme (`art = \"mundharmonika\"`)")
    if "lochzeile_hinweis" in s:
        if not (isinstance(s["lochzeile_hinweis"], str) and s["lochzeile_hinweis"].strip()):
            abbruch(f"{wo}: `lochzeile_hinweis` ist ein Satz (Text) für den Kopf des Blatts der Mundharmonika")
        if not harfen:
            abbruch(f"{wo}: `lochzeile_hinweis` gibt es nur mit einer Mundharmonika-Stimme (`art = \"mundharmonika\"`)")
    for a in s["teile"]:
        if not (isinstance(a, list) and len(a) == 2 and all(isinstance(x, int) for x in a) and 1 <= a[0] <= a[1]):
            abbruch(f"{wo}: `teile` besteht aus Paaren [von, bis] ganzer Taktnummern")
    if not isinstance(s.get("geschuetzt", False), bool):
        abbruch(f"{wo}: `geschuetzt` muss true oder false sein")
    if not isinstance(s.get("gegenstimme", False), bool):
        abbruch(f"{wo}: `gegenstimme` muss true oder false sein")
    if s.get("geschuetzt") and pathlib.Path(s["ordner"]).resolve().is_relative_to(WURZEL):
        abbruch(f"{wo}: ein geschütztes Stück gehört ins private Repo ({PRIVAT.name}), nicht unter {WURZEL} – dieses Repo ist öffentlich, "
                "seine Quellen (.ly, lied.toml) wären für alle lesbar. Den Ordner dorthin verschieben und von dort bauen.")
    for k in ("arrangeur", "arrangeur_link"):
        if k in s and not (isinstance(s[k], str) and s[k].strip()):
            abbruch(f"{wo}: `{k}` muss ein Text sein")
    if "arrangeur_link" in s:
        if "arrangeur" not in s:
            abbruch(f"{wo}: `arrangeur_link` ohne `arrangeur`")
        if not re.fullmatch(r"https?://\S+", s["arrangeur_link"]):
            abbruch(f"{wo}: `arrangeur_link` muss eine Adresse mit http:// oder https:// sein")
    if "karte" in s:
        abbruch(f"{wo}: `karte` entfällt – die Schüttelei-Karte entsteht aus den Noten (Zeilen und Texte unter [karte_inhalt])")
    schuettler = [st for st in s["stimme"] if st["art"] == "schuettler"]
    if len(schuettler) > 1:
        abbruch(f"{wo}: mehr als eine Schüttelei-Stimme ({', '.join(st['kennung'] for st in schuettler)})")
    if schuettler:
        inhalt = pflicht(s, "karte_inhalt", dict, wo)
        pflicht(inhalt, "zeilen", list, f"{wo}, karte_inhalt")
        for k, art in (("hinweis", str), ("erwachsene", str), ("ersatz", dict)):
            if k in inhalt and not isinstance(inhalt[k], art):
                abbruch(f"{wo}, karte_inhalt: `{k}` hat den falschen Typ")
    return s


# ---------------------------------------------------------------- LilyPond-Quellen lesen

def ohne_kommentare(text: str, behalte_stellen: bool = False) -> str:
    """LilyPond-Text ohne `% …` und `%{ … %}` (Zeichenketten bleiben unberührt). Mit `behalte_stellen` werden die
    Kommentare durch Leerzeichen ersetzt (Zeilenumbrüche bleiben): Zeilen und Spalten stimmen dann mit der Quelle."""
    out, i, n, in_str = [], 0, len(text), False
    while i < n:
        c = text[i]
        if in_str:
            out.append(c)
            if c == "\\" and i + 1 < n:
                out.append(text[i + 1])
                i += 1
            elif c == '"':
                in_str = False
        elif c == '"':
            in_str = True
            out.append(c)
        elif text.startswith("%{", i):
            j = text.find("%}", i + 2)
            ende = n if j < 0 else j + 2
            if behalte_stellen:
                out.append(re.sub(r"[^\n]", " ", text[i:ende]))
            i = ende - 1
        elif c == "%":
            j = text.find("\n", i)
            ende = n if j < 0 else j
            if behalte_stellen:
                out.append(" " * (ende - i))
            i = ende - 1
        else:
            out.append(c)
        i += 1
    return "".join(out)


def klammer_bereich(text: str, anfang: int):
    """(Anfang, Ende) des Inhalts der Klammer `{ … }`, die ab `anfang` zuerst aufgeht."""
    i = text.index("{", anfang)
    tiefe, in_str = 0, False
    for j in range(i, len(text)):
        c = text[j]
        if c == '"' and text[j - 1] != "\\":
            in_str = not in_str
        elif not in_str:
            tiefe += {"{": 1, "}": -1}.get(c, 0)
            if tiefe == 0:
                return i + 1, j
    raise ValueError("Klammer nicht geschlossen")


def klammer_inhalt(text: str, anfang: int) -> str:
    a, b = klammer_bereich(text, anfang)
    return text[a:b]


def ly_variable_bereich(text: str, name: str):
    """(Anfang, Ende) des Inhalts einer Variable aus noten.ly (bis zur schließenden Klammer)."""
    m = re.search(r"^" + re.escape(name) + r"\s*=", text, re.M)
    if not m:
        abbruch(f"noten.ly: Variable `{name}` fehlt")
    return klammer_bereich(text, m.end())


def ly_variable(text: str, name: str) -> str:
    """Rohtext einer Variable aus noten.ly (bis zur schließenden Klammer)."""
    a, b = ly_variable_bereich(text, name)
    return text[a:b]


def notenlaenge(text: str) -> Fraction:
    """LilyPond-Dauer wie `4.` oder `8*3` -> Länge in ganzen Noten."""
    m = re.fullmatch(r"(\d+)(\.*)(?:\*(\d+)(?:/(\d+))?)?", text)
    if not m:
        abbruch(f"noten.ly: Dauer „{text}“ nicht lesbar")
    d = Fraction(1, int(m.group(1)))
    d = d * (2 - Fraction(1, 2 ** len(m.group(2))))
    if m.group(3):
        d = d * int(m.group(3)) / int(m.group(4) or 1)
    return d


def schlag_regel(zaehler: int, nenner: int):
    """Schlag und Unterteilung aus \\time (Konzept 5.2) – dieselbe Regel wie `schlagRegel` in docs/js/uebung.js:
    6/8, 9/8, 12/8 zählen in punktierten Vierteln (in drei unterteilt); 2/4, 3/4, 4/4, 2/2, 3/8 … in der Note des
    Nenners (in zwei unterteilt). Andere Taktarten (5/4, 7/8 …) haben keine Regel: None."""
    if nenner not in (1, 2, 4, 8, 16):
        return None
    if zaehler in (6, 9, 12) and nenner >= 8:
        return Fraction(3, nenner), 3
    if zaehler in (2, 3, 4):
        return Fraction(1, nenner), 2
    return None


TONNAMEN = {"c": "C", "cis": "Cis", "des": "Des", "d": "D", "dis": "Dis", "es": "Es", "e": "E", "f": "F",
            "fis": "Fis", "ges": "Ges", "g": "G", "gis": "Gis", "as": "As", "a": "A", "ais": "Ais",
            "bes": "B", "b": "H"}


def pruefe_noten_text(ly_text: str):
    """Was LilyPond nicht meldet, was der Trainer aber nicht kann: Taktartwechsel und Wiederholungen."""
    if len(re.findall(r"\\time\b", ly_text)) != 1:
        abbruch("noten.ly: genau eine Taktart (\\time) in `global` erlaubt – Taktartwechsel gibt es nicht")
    if re.search(r"\\repeat\b|\\alternative\b|\\bar\s*\"[^\"]*:[^\"]*\"", ly_text):
        abbruch("noten.ly: Wiederholungszeichen (\\repeat, \\alternative, \\bar \"…:…\") werden nicht unterstützt – "
                "die Takte ausschreiben")


def taktart(ly_text: str) -> dict:
    """Tonart, Taktart, Schlag und Auftakt (\\partial) aus `global` in noten.ly. Bricht ab, wo etwas fehlt oder
    wechselt, statt still einen Ersatzwert zu nehmen. Das Tempo kommt aus dem Export (`tempo_aus_export`)."""
    g = ly_variable(ly_text, "global")
    zeiten = re.findall(r"\\time\s+(\d+)/(\d+)", g)
    if len(zeiten) != 1:
        abbruch(f"noten.ly: `global` braucht genau eine Taktart (\\time), gefunden: {len(zeiten)}")
    zaehler, nenner = int(zeiten[0][0]), int(zeiten[0][1])
    regel = schlag_regel(zaehler, nenner)
    if not regel:
        abbruch(f"noten.ly: Taktart {zaehler}/{nenner} hat keine Schlagregel "
                "(erlaubt: 2/4, 3/4, 4/4, 2/2, 3/8, 6/8, 9/8, 12/8)")
    schlag, unterteilung = regel
    partial = re.findall(r"\\partial\s+([0-9.*/]+)", g)
    if len(partial) > 1 or len(re.findall(r"\\partial", g)) != len(partial):
        abbruch("noten.ly: `global` hat mehr als einen oder einen unlesbaren \\partial (Auftakt)")
    auftakt = notenlaenge(partial[0]) if partial else Fraction(0)
    if auftakt >= Fraction(zaehler, nenner):
        abbruch("noten.ly: der Auftakt (\\partial) ist nicht kürzer als ein Takt")
    tonart = re.search(r"\\key\s+([a-z]+)\s*\\(major|minor)", g)
    if not tonart or tonart.group(1) not in TONNAMEN:
        abbruch("noten.ly: `global` braucht eine Tonart (\\key c \\major, Notennamen nederlands)")
    name = TONNAMEN[tonart.group(1)]
    key = f"{name}-Dur" if tonart.group(2) == "major" else f"{name[0].lower()}{name[1:]}-Moll"
    return {"key": key, "time": [zaehler, nenner], "barLength": Fraction(zaehler, nenner), "beatLength": schlag,
            "subdivision": unterteilung, "pickup": auftakt}


def druckblaetter(notensatz_text: str) -> list:
    """Kennungen der Blätter im Druck (vkblatt im \\header jedes \\bookpart von notensatz.ly), in ihrer Reihenfolge."""
    return re.findall(r'vkblatt\s*=\s*"([^"]+)"', ohne_kommentare(notensatz_text))


def kopfdaten(notensatz_text: str) -> dict:
    """Titel, Komponist und Dichter aus dem ersten \\header von notensatz.ly."""
    t = ohne_kommentare(notensatz_text)
    m = re.search(r"\\header\s*\{", t)
    if not m:
        abbruch("notensatz.ly: der \\header fehlt")
    kopf = klammer_inhalt(t, m.start())
    out = {}
    for feld in ("title", "composer", "poet"):
        f = re.search(r"^\s*" + feld + r'\s*=\s*"((?:[^"\\]|\\.)*)"', kopf, re.M)
        if f:
            out[feld] = f.group(1)
    if "title" not in out:
        abbruch("notensatz.ly: im \\header fehlt `title`")
    return out


# ---------------------------------------------------------------- LilyPond und Chrome

def find_lilypond() -> str:
    exe = shutil.which("lilypond")
    if exe:
        return exe
    try:
        import lilypond  # pip-Paket mit mitgelieferten Binaries
        return str(lilypond.executable())
    except ImportError:
        abbruch("LilyPond nicht gefunden – installieren oder mit `uv run --with lilypond` aufrufen.")


def find_chrome() -> str:
    for name in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser"):
        exe = shutil.which(name)
        if exe:
            return exe
    abbruch("Chrome/Chromium nicht gefunden (wird für die Schüttelei-Karte im PDF gebraucht).")


def lilypond_lauf(lilypond: str, args: list, ordner: pathlib.Path, cwd: pathlib.Path, was: str):
    cmd = [lilypond, "-dno-point-and-click", "-I", str(ordner), "-I", str(GEMEINSAM)] + args
    r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True)
    if r.returncode != 0:
        abbruch(f"LilyPond ({was}) ist mit Fehler beendet:\n" + "\n".join(r.stderr.strip().splitlines()[-25:]))


def render_html(chrome: str, src: pathlib.Path, dst: pathlib.Path) -> pathlib.Path:
    import os
    args = [chrome, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
            f"--print-to-pdf={dst}", src.as_uri()]
    if hasattr(os, "geteuid") and os.geteuid() == 0:
        args.insert(1, "--no-sandbox")  # Chrome verweigert sonst als root
    subprocess.run(args, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return dst


# ---------------------------------------------------------------- Trainer-Export

def trainer_ly(s: dict) -> str:
    """Die Stimmenliste für den Export der Notenereignisse (tools/lilypond/export.ily)."""
    zeilen = []
    for st in s["stimme"]:
        for name, var in staves(st):
            zeilen.append(f'    \\new Staff \\with {{ instrumentName = "{name}" }} {{ \\global \\{var} }}')
    return ('% erzeugt von tools/lied.py – nicht von Hand ändern\n\\version "2.24.0"\n'
            '\\include "export.ily"\n\\include "noten.ly"\n\n\\score {\n  <<\n' + "\n".join(zeilen)
            + "\n  >>\n  \\layout { }\n}\n")


def staves(st: dict):
    """[(Notenzeilen-Name, Variable)] einer Stimme; Tasten: rechte und linke Hand."""
    if st["art"] == "tasten":
        return [(f"{st['kennung']}-rh", st["variable"][0]), (f"{st['kennung']}-lh", st["variable"][1])]
    return [(st["kennung"], st["variable"])]


def parse_notes_file(path: pathlib.Path):
    """Export -> (Noten {t, d, m, pos, slurStart, slurEnd, tie}, Tempi [(t, Ganze Noten pro Minute)], Ende der letzten
    Pause in ganzen Noten, 0 ohne Pause); pos = (Zeile, Spalte, Datei) des Tons in der Quelle."""
    notes, by_t, tempi, pausen_ende = [], {}, [], 0.0
    for line in path.read_text().splitlines():
        f = line.split("\t")
        t = round(float(f[0]), 6)
        kind = f[1]
        if kind == "note":
            n = {"t": t, "d": round(float(f[4]), 6), "m": int(f[2]), "pos": (int(f[5]), int(f[6]), f[7])}
            notes.append(n)
            by_t.setdefault(t, []).append(n)
        elif kind in ("slur", "tie"):
            for n in by_t.get(t, []):
                if kind == "tie":
                    n["tie"] = True
                elif f[2] == "-1":
                    n["slurStart"] = True
                else:
                    n["slurEnd"] = True
        elif kind == "rest":
            pausen_ende = max(pausen_ende, round(t + float(f[2]), 6))
        elif kind == "tempo":
            tempi.append((t, float(f[2])))
        elif kind == "grace":
            abbruch(f"{path.name}: Vorschlagnoten werden nicht unterstützt (bei t = {t})")
    # Haltebögen zusammenführen
    merged = []
    for n in notes:
        prev = next((p for p in reversed(merged)
                     if p.get("tie") and p["m"] == n["m"] and abs(p["t"] + p["d"] - n["t"]) < 1e-6), None)
        if prev:
            prev["d"] = round(prev["d"] + n["d"], 6)
            prev.pop("tie")
            prev["slurEnd"] = prev.get("slurEnd") or n.get("slurEnd")
            continue
        merged.append(n)
    return merged, tempi, pausen_ende


def tempo_aus_export(alle_tempi: list, schlag: Fraction) -> int:
    """Tempo in Schlägen pro Minute aus den `tempo`-Zeilen des Exports (je Notenzeile eine). Bricht ab, wenn es
    fehlt oder wechselt."""
    verschieden = {(t, round(v, 4)) for t, v in alle_tempi}
    if not verschieden:
        abbruch("noten.ly: kein Tempo gefunden – `global` braucht \\tempo mit Metronomangabe (\\tempo 4 = 96)")
    if len(verschieden) > 1:
        abbruch("noten.ly: das Tempo wechselt (mehr als ein \\tempo) – Tempowechsel werden nicht unterstützt")
    t, ganze_pro_minute = next(iter(verschieden))
    if t > 1e-6:
        abbruch("noten.ly: das \\tempo steht nicht am Anfang des Stücks")
    return int(round(ganze_pro_minute / float(schlag)))


def lyric_syllables(text: str):
    """\\lyricmode-Text -> Silben; Silbe vor „--“ bekommt einen Bindestrich."""
    toks = text.split()
    out = []
    for i, tok in enumerate(toks):
        if tok in ("--", "__", "_"):
            continue
        nxt = toks[i + 1] if i + 1 < len(toks) else ""
        out.append(tok + ("-" if nxt == "--" else ""))
    return out


def assign_lyrics(notes, syllables):
    """Wie \\lyricsto: neue Silbe pro Note, außer innerhalb eines Bindebogens."""
    k, plaetze, in_slur = 0, 0, False
    for n in notes:
        if not in_slur:
            plaetze += 1
            if k < len(syllables):
                n["syl"] = syllables[k]
                k += 1
        if n.get("slurStart"):
            in_slur = True
        if n.get("slurEnd"):
            in_slur = False
    if k != len(syllables) or plaetze != len(syllables):
        abbruch(f"Silbenzahl passt nicht: {plaetze} Noten außerhalb von Bindebögen, aber {len(syllables)} Silben "
                "(meist fehlt ein Bindebogen ( ) oder ein --)")


def mark_chord_tones(notes):
    """Zweiklänge (z. B. E-Bass Takt 11): tiefster Ton wird gewertet, die anderen
    stehen als "alt" daran (zählen ebenfalls als richtig) und bekommen "x" (nicht einzeln gewertet)."""
    by_t = {}
    for n in notes:
        by_t.setdefault(n["t"], []).append(n)
    for group in by_t.values():
        if len(group) < 2:
            continue
        group.sort(key=lambda n: n["m"])
        group[0]["alt"] = [n["m"] for n in group[1:]]
        for n in group[1:]:
            n["x"] = 1
    notes.sort(key=lambda n: (n["t"], n["m"]))


def takt_text(t: float, takt: dict) -> str:
    pickup, bar = float(takt["pickup"]), float(takt["barLength"])
    if t < pickup - 1e-6:
        return "Auftakt"
    return f"Takt {int((t - pickup) / bar + 1e-6) + 1}"


# Ein Ton in der Quelle: Tonname mit Vorzeichen und Oktave, dann (nur außerhalb eines Akkords) die Dauer – dahinter
# steht die Bundangabe, vor Bögen und Haltebögen.
TON = re.compile(r"[a-g](?:is|es|s|ih|eh)*[,']*[!?]?")
DAUER = re.compile(r"(?:\d+\.*(?:\*\d+(?:/\d+)?)*)?")
BUNDANGABE = re.compile(r'\\(\d)\\fr "(\d+)"')


def niedrigster_bund(saiten: list, midi: int):
    """(Saite, Bund) mit dem niedrigsten Bund, auf dem der Ton liegt (bei Gleichstand die höhere Saite, also die mit
    der kleineren Nummer); None, wenn der Ton unter allen leeren Saiten liegt."""
    kandidaten = [(midi - m, i + 1) for i, m in enumerate(saiten) if midi >= m]
    if not kandidaten:
        return None
    bund, saite = min(kandidaten)
    return saite, bund


def assign_frets(st: dict, notes, quelle: str, takt: dict, griffe: list = None):
    """Saite und Bund jeder Note. Bei `bund_in_noten` stehen sie an den Noten in noten.ly; was dort fehlt, wird
    berechnet (niedrigster Bund) und als Ergänzung zurückgegeben: [(Stelle in `quelle`, Text, Stimme, Takt)]. Eine
    vorhandene Angabe, die nicht zum Ton passt, bricht ab; vorhandene Angaben bleiben, wie sie sind. Ohne
    `bund_in_noten` gelten bei einer Lagen-Stimme die Griffe ihrer Lage (`griffe`, aus der Griffhilfe), sonst die höchste
    mögliche Saite. Eine Stimme `lage<n>` mit n > 0 greift jeden Ton: Bund 0 (leere Saite) bricht ab."""
    saiten = {i + 1: m for i, m in enumerate(st["saiten"])}
    name = st["name"]
    ergaenzungen = []
    if st["bund_in_noten"]:
        ohne = ohne_kommentare(quelle, behalte_stellen=True)
        von, bis = ly_variable_bereich(ohne, st["variable"])
        zeilenanfang = [0] + [m.end() for m in re.finditer("\n", quelle)]
        vorhanden, gesehen = 0, set()
        for n in notes:
            zeile, spalte, datei = n["pos"]
            wo = f"{name}, {takt_text(n['t'], takt)}"
            if datei != "noten.ly":
                abbruch(f"{wo}: der Ton steht in {datei}, nicht in noten.ly – Bundangaben brauchen die Noten dort")
            stelle = zeilenanfang[zeile - 1] + spalte
            if not von <= stelle < bis:
                abbruch(f"{wo}: der Ton steht nicht unmittelbar in `{st['variable']}` (Zeile {zeile}) – die Noten einer "
                        "Stimme müssen in ihrer Variable selbst stehen, nicht über andere Variablen oder Wiederholungen")
            if stelle in gesehen:
                abbruch(f"{wo}: zwei Töne an derselben Stelle der Quelle (Zeile {zeile}) – Wiederholungen und "
                        "wiederverwendete Variablen sind bei Saiteninstrumenten mit Bundangaben nicht möglich")
            gesehen.add(stelle)
            ton = TON.match(ohne, stelle)
            if not ton:
                abbruch(f"{wo}: an der Stelle des Tons (Zeile {zeile}, Spalte {spalte}) steht kein Tonname")
            ende = DAUER.match(ohne, ton.end()).end()
            angabe = BUNDANGABE.match(ohne, ende)
            if angabe:
                vorhanden += 1
                sa, fr = int(angabe.group(1)), int(angabe.group(2))
                if sa not in saiten or saiten[sa] + fr != n["m"]:
                    abbruch(f"{wo}: Saite {sa} Bund {fr} passt nicht zum Ton (MIDI {n['m']})")
            else:
                gefunden = niedrigster_bund(st["saiten"], n["m"])
                if not gefunden:
                    abbruch(f"{wo}: der Ton (MIDI {n['m']}) liegt unter den Saiten")
                sa, fr = gefunden
                ergaenzungen.append((ende, f'\\{sa}\\fr "{fr}"', name, takt_text(n["t"], takt)))
            n["s"], n["f"] = sa, fr
        insgesamt = len(BUNDANGABE.findall(ohne[von:bis]))
        if insgesamt != vorhanden:
            abbruch(f"{name}: {insgesamt} Bundangaben in `{st['variable']}`, aber nur {vorhanden} stehen unmittelbar "
                    'hinter einem Ton (nach der Dauer, vor Bögen: g\'8\\3\\fr "0"( …) – eine Angabe an einem Haltebogen-'
                    "Ton, am Akkord oder an anderer Stelle gehört nicht dazu")
    elif griffe:
        je_ton = {g["m"]: g for g in griffe}
        for n in notes:
            g = je_ton[n["m"]]
            n["s"], n["f"] = g["s"], g["f"]
    else:  # wie LilyPond-Tab – höchste freie Saite mit Bund >= 0 (Zweiklänge: oberer Ton zuerst)
        used = {}
        for n in sorted(notes, key=lambda n: (n["t"], -n["m"])):
            taken = used.setdefault(n["t"], set())
            for sa in sorted(saiten):
                if sa not in taken and n["m"] - saiten[sa] >= 0:
                    n["s"], n["f"] = sa, n["m"] - saiten[sa]
                    taken.add(sa)
                    break
            else:
                abbruch(f"{name}, {takt_text(n['t'], takt)}: Ton (MIDI {n['m']}) liegt unter den Saiten")
    if lage_aus(st.get("kennung", "")):
        for n in notes:
            if n["f"] == 0:
                abbruch(f"{name}, {takt_text(n['t'], takt)}: {klang_name(n['m'])} wäre eine leere Saite ({n['s']}. Saite, Bund 0) – "
                        "außer in der 0. Lage wird jeder Ton gegriffen (bei `bund_in_noten` die Angabe in noten.ly ändern, sonst die "
                        "Griffhilfe in notensatz.ly ergänzen)")
    return ergaenzungen


LOCH = re.compile(r'\\loch "(-?\d+)"')


def assign_holes(st: dict, notes, quelle: str, takt: dict):
    """Die Lochangabe jeder Note der Mundharmonika (`\\loch \"-6\"`, gleich hinter der Dauer, vor Bögen) gegen die Belegung prüfen
    und als `hole` an die Note schreiben (positiv = pusten, negativ = ziehen). Bricht ab mit Stimme und Takt, wenn ein Ton ohne
    Bending nicht spielbar ist, die Angabe fehlt oder nicht zum Ton passt – die Meldung nennt, wo der Ton liegt."""
    name = st["name"]
    wo_ton = {}                                                   # MIDI -> [Loch, …] (pusten positiv, ziehen negativ)
    for k in st["belegung"]:
        wo_ton.setdefault(k["blow"], []).append(k["n"])
        wo_ton.setdefault(k["draw"], []).append(-k["n"])
    unten = min(min(k["blow"], k["draw"]) for k in st["belegung"])
    oben = max(max(k["blow"], k["draw"]) for k in st["belegung"])
    ohne = ohne_kommentare(quelle, behalte_stellen=True)
    von, bis = ly_variable_bereich(ohne, st["variable"])
    zeilenanfang = [0] + [m.end() for m in re.finditer("\n", quelle)]
    vorhanden, gesehen, zeiten = 0, set(), set()
    for n in notes:                                              # Akkorde zuerst: sonst meldet schon der erste Akkordton eine fehlende Lochangabe
        if round(n["t"], 5) in zeiten:
            abbruch(f"{name}, {takt_text(n['t'], takt)}: zwei Töne zugleich – die Mundharmonika spielt in der Lochzeile einen Ton nach dem anderen (kein Akkord)")
        zeiten.add(round(n["t"], 5))
    for n in notes:
        zeile, spalte, datei = n["pos"]
        wo = f"{name}, {takt_text(n['t'], takt)}"
        if datei != "noten.ly":
            abbruch(f"{wo}: der Ton steht in {datei}, nicht in noten.ly – Lochangaben brauchen die Noten dort")
        stelle = zeilenanfang[zeile - 1] + spalte
        if not von <= stelle < bis:
            abbruch(f"{wo}: der Ton steht nicht unmittelbar in `{st['variable']}` (Zeile {zeile}) – die Noten einer Stimme müssen in ihrer "
                    "Variable selbst stehen, nicht über andere Variablen oder Wiederholungen")
        if stelle in gesehen:
            abbruch(f"{wo}: zwei Töne an derselben Stelle der Quelle (Zeile {zeile}) – Wiederholungen und wiederverwendete Variablen "
                    "gibt es bei der Mundharmonika nicht (jede Note braucht ihre Lochangabe)")
        gesehen.add(stelle)
        moeglich = wo_ton.get(n["m"])
        if not moeglich:
            abbruch(f"{wo}: der Ton {ton_name(n['m'])} ist auf der Mundharmonika ohne Bending nicht spielbar "
                    f"(sie reicht von {ton_name(unten)} bis {ton_name(oben)}, und nicht jeder Ton dazwischen hat ein Loch)")
        ton = TON.match(ohne, stelle)
        if not ton:
            abbruch(f"{wo}: an der Stelle des Tons (Zeile {zeile}, Spalte {spalte}) steht kein Tonname")
        ende = DAUER.match(ohne, ton.end()).end()
        angabe = LOCH.match(ohne, ende)
        vorschlag = " oder ".join(f'\\loch "{x}"' for x in moeglich)
        if not angabe:
            abbruch(f"{wo}: die Lochangabe fehlt am Ton {ton_name(n['m'])} – gleich hinter die Dauer, vor Bögen: {vorschlag}")
        vorhanden += 1
        loch = int(angabe.group(1))
        if loch not in moeglich:
            abbruch(f"{wo}: Loch {loch_text(loch)} ergibt nicht den Ton {ton_name(n['m'])} – der Ton liegt auf Loch "
                    + " oder ".join(loch_text(x) for x in moeglich) + f" (\\loch \"{moeglich[0]}\")")
        n["hole"] = loch
    insgesamt = len(LOCH.findall(ohne[von:bis]))
    if insgesamt != vorhanden:
        abbruch(f"{name}: {insgesamt} Lochangaben in `{st['variable']}`, aber nur {vorhanden} stehen unmittelbar hinter einem Ton "
                "(nach der Dauer, vor Bögen: g''8.\\loch \"6\"( …) – eine Angabe an einem Haltebogen-Ton oder an anderer Stelle gehört nicht dazu)")


def bundangaben_schreiben(pfad: pathlib.Path, quelle: str, ergaenzungen: list, schreiben: bool):
    """Die fehlenden Bundangaben in noten.ly eintragen – oder, ohne `schreiben` (--pruefen, --alle), als Fehler melden."""
    if not ergaenzungen:
        print("Bundangaben: nichts zu ergänzen")
        return
    je_stimme = {}
    for _, _, stimme, takt in ergaenzungen:
        je_stimme.setdefault(stimme, []).append(takt)
    if not schreiben:
        zeilen = [f"  {stimme}: {len(takte)} Noten ohne Bundangabe (erste in {takte[0]})" for stimme, takte in je_stimme.items()]
        abbruch(f"{pfad.name}: Bundangaben fehlen – ein Bau ohne --pruefen und --alle ergänzt sie:\n" + "\n".join(zeilen))
    text = quelle
    for stelle, angabe, _, _ in sorted(ergaenzungen, key=lambda e: -e[0]):
        text = text[:stelle] + angabe + text[stelle:]
    with open(pfad, "w", encoding="utf-8", newline="") as fh:
        fh.write(text)
    print(f"Bundangaben: {len(ergaenzungen)} ergänzt in {pfad.name} (" +
          ", ".join(f"{stimme} {len(takte)}" for stimme, takte in je_stimme.items()) + ")")


# ---------------------------------------------------------------- Griffhilfe der Lagenübungen

GRIFF_STIMMEN = ("lage0", "lage2", "lage5", "lage7")   # die Spalten einer Griffzeile: 0., II., V., VII. Lage
GRIFFZEILE = re.compile(r"\\griffzeile\b")
GRIFF_TON = re.compile(r"([CDEFGAHBcdefgahb])(is|es|s)?([′']*)")


def griff_midi(name: str, wo: str) -> int:
    """Ein klingender Ton wie in der Griffhilfe (deutsch, c = MIDI 48, c′ = 60, E = 40; b = B, h = H)."""
    m = GRIFF_TON.fullmatch(name)
    if not m or (m.group(2) == "s" and m.group(1).lower() not in "ea") or (m.group(1).isupper() and m.group(3)):
        abbruch(f"{wo}: „{name}“ ist kein Ton (klingend wie in der Griffhilfe: E, c, fis, b, h, c′)")
    ton = m.group(1).lower()
    halb = 10 if ton == "b" else BASIS_TON[ton]
    vorzeichen = {"is": 1, "es": -1, "s": -1, None: 0}[m.group(2)]
    return (36 if m.group(1).isupper() else 48) + halb + vorzeichen + 12 * len(m.group(3))


def klang_name(midi: int) -> str:
    """MIDI-Nummer -> klingender Ton wie in der Griffhilfe, nur für Meldungen."""
    name = ["c", "cis", "d", "es", "e", "f", "fis", "g", "as", "a", "b", "h"][midi % 12]
    return name.capitalize() if midi < 48 else name + "′" * (midi // 12 - 4)


def griffzeilen(notensatz_text: str) -> list:
    """Die Zeilen der Griffhilfe aus notensatz.ly: `\\griffzeile \\score { … } \\griffLayout "c" "5" "3" "3" …` – der Ton und
    je Lage (0., II., V., VII.) Saite, Bund, Finger. -> [{"name", "m", "griffe": [(Saite, Bund, Finger)] * 4}]; ohne
    Griffzeilen leer."""
    t = ohne_kommentare(notensatz_text)
    zeilen = []
    for nr, treffer in enumerate(GRIFFZEILE.finditer(t), 1):
        wo = f"notensatz.ly, Griffzeile {nr}"
        unlesbar = (f"{wo}: nicht lesbar – erwartet wird `\\griffzeile \\score {{ … }} \\griffLayout`, der Ton und zwölf Zahlen "
                    "(Saite, Bund, Finger in der 0., II., V. und VII. Lage), je in Anführungszeichen")
        kopf = re.compile(r"\s*\\score\s*(?=\{)").match(t, treffer.end())
        if not kopf:
            abbruch(unlesbar)
        _, ende = klammer_bereich(t, kopf.end())
        werte = re.compile(r'\s*(?:\\[A-Za-z]+\s*)?((?:"[^"]*"\s*){13})(?!\s*")').match(t, ende + 1)
        if not werte:
            abbruch(unlesbar)
        name, *zahlen = re.findall(r'"([^"]*)"', werte.group(1))
        if not all(re.fullmatch(r"\d+", z) for z in zahlen):
            abbruch(unlesbar)
        griffe = [tuple(int(z) for z in zahlen[i:i + 3]) for i in range(0, 12, 3)]
        zeilen.append({"name": name, "m": griff_midi(name, wo), "griffe": griffe})
    return zeilen


def griffe_fuer(zeilen: list, st: dict, notes: list) -> list:
    """Die Griffhilfe einer Lagen-Stimme fürs JSON: [{"m", "s", "f", "finger"}], tiefster Ton zuerst. Bricht ab, wenn Saite
    und Bund nicht den Ton samt Oktave ergeben oder die Töne nicht genau die der Stimme sind."""
    spalte = GRIFF_STIMMEN.index(st["kennung"])
    wo = f"Griffhilfe (notensatz.ly), {st['name']}"
    saiten = st["saiten"]
    griffe = []
    for z in zeilen:
        saite, bund, finger = z["griffe"][spalte]
        if not 1 <= saite <= len(saiten):
            abbruch(f"{wo}, Ton {z['name']}: Saite {saite} gibt es nicht (1–{len(saiten)})")
        if saiten[saite - 1] + bund != z["m"]:
            abbruch(f"{wo}, Ton {z['name']}: Saite {saite} Bund {bund} ergibt {klang_name(saiten[saite - 1] + bund)}, "
                    f"nicht {klang_name(z['m'])}")
        if not 0 <= finger <= 4:
            abbruch(f"{wo}, Ton {z['name']}: Finger {finger} gibt es nicht (0–4)")
        if bund == 0 and lage_aus(st["kennung"]):
            abbruch(f"{wo}, Ton {z['name']}: Saite {saite} Bund 0 ist eine leere Saite – außer in der 0. Lage wird jeder Ton gegriffen")
        griffe.append({"m": z["m"], "s": saite, "f": bund, "finger": finger})
    genannt = sorted(g["m"] for g in griffe)
    gespielt = sorted({m for n in notes for m in [n["m"], *n.get("alt", [])]})
    if genannt != gespielt:
        fehlt = [klang_name(m) for m in gespielt if m not in genannt]
        zuviel = [klang_name(m) for m in sorted(set(genannt)) if m not in gespielt]
        doppelt = [klang_name(m) for m in sorted(set(genannt)) if genannt.count(m) > 1]
        teile = [f"{was} {', '.join(liste)}" for was, liste in (("es fehlt:", fehlt), ("nicht in den Noten:", zuviel), ("doppelt:", doppelt)) if liste]
        abbruch(f"{wo}: die Töne sind nicht genau die der Stimme – " + "; ".join(teile))
    return sorted(griffe, key=lambda g: g["m"])


def teile_mit_namen(melody, teile, bar_len, pickup=0.0):
    """Teile mit Namen aus den Silben der Melodie, z. B. „Stille Nacht, heilige Nacht“ – nur die Zeile, die im Teil
    beginnt (die ersten NAME_TAKTE Takte), nicht der Text des überlappenden Takts. Takt 1 ist der erste volle Takt;
    ein Auftakt gehört zu Teil 1 (Teil 1 beginnt bei 0)."""
    out = []
    if not any("syl" in n for n in melody):     # ohne Liedtext (Stück ohne Gesang, E-7): „Takt a–b“
        return [{"from": a, "to": b, "name": f"Takt {a}" if a == b else f"Takt {a}–{b}"} for a, b in teile]
    for a, b in teile:
        ende = min(b, a + NAME_TAKTE - 1)
        lo = 0.0 if a == 1 else pickup + (a - 1) * bar_len
        syl = [n["syl"] for n in melody if "syl" in n and lo - 1e-6 <= n["t"] < pickup + ende * bar_len - 1e-6]
        text = "".join(x[:-1] if x.endswith("-") else x + " " for x in syl).strip().rstrip(",.!")
        out.append({"from": a, "to": b, "name": text[:1].upper() + text[1:]})
    return out


def takte_text(nummern: list) -> str:
    """[5, 6, 7, 12] -> „Takt 5–7, 12“."""
    reihen = []
    for n in nummern:
        if reihen and n == reihen[-1][1] + 1:
            reihen[-1][1] = n
        else:
            reihen.append([n, n])
    return "Takt " + ", ".join(str(a) if a == b else f"{a}–{b}" for a, b in reihen)


def pruefe_teile(teile: list, takte: int):
    """Die Teile des Lernpfads lassen keinen Takt aus und stehen in der Reihenfolge des Stücks (sonst fehlte beim Üben
    eine Stelle)."""
    fehlt = sorted(set(range(1, takte + 1)) - {t for a, b in teile for t in range(a, b + 1)})
    if fehlt:
        abbruch(f"lied.toml: `teile` lässt {takte_text(fehlt)} aus – das Stück hat Takt 1–{takte}, jeder Takt muss in "
                "einem Teil liegen")
    for (a, b), (c, d) in zip(teile, teile[1:]):
        if c <= a:
            abbruch(f"lied.toml: `teile` steht nicht in der Reihenfolge des Stücks – [{c}, {d}] kommt nach [{a}, {b}]")


def export_trainer(lilypond: str, s: dict, tmp: pathlib.Path, schreiben: bool):
    """Notenereignisse aller Stimmen -> (Stimmen fürs JSON, Taktdaten samt Tempo und `pausen_ende`, dem Ende der
    letzten Pause in irgendeiner Stimme). Fehlende Bundangaben trägt der
    Bau in noten.ly ein (`schreiben`) oder meldet sie als Fehler."""
    pfad = s["ordner"] / "noten.ly"
    quelle = pfad.read_bytes().decode("utf-8")
    ly_text = ohne_kommentare(quelle)
    pruefe_noten_text(ly_text)
    takt = taktart(ly_text)
    griff = griffzeilen((s["ordner"] / s["notensatz"]).read_text(encoding="utf-8"))   # Griffhilfe der Lagenübungen, sonst leer
    work = tmp / "trainer"
    work.mkdir()
    (work / "trainer.ly").write_text(trainer_ly(s))
    lilypond_lauf(lilypond, ["trainer.ly"], s["ordner"], work, "Export der Notenereignisse")
    syllables = lyric_syllables(ly_variable(ly_text, s["text"])) if "text" in s else []
    parts, alle_tempi, ergaenzungen, pausen_ende = [], [], [], 0.0
    for st in s["stimme"]:
        kind = ARTEN[st["art"]]
        if kind == "keys":
            notes = []
            for name, _ in staves(st):
                gruppe, tempi, pause = parse_notes_file(work / f"trainer-{name}.notes")
                alle_tempi += tempi
                pausen_ende = max(pausen_ende, pause)
                for n in gruppe:
                    n["hand"] = name[-2:]
                    notes.append(n)
            notes.sort(key=lambda n: (n["t"], -n["m"]))
        else:
            notes, tempi, pause = parse_notes_file(work / f"trainer-{st['kennung']}.notes")
            alle_tempi += tempi
            pausen_ende = max(pausen_ende, pause)
        if not notes:
            abbruch(f"{st['name']}: keine Noten in `{st['variable']}`")
        if kind == "voice" or (kind == "harmonica" and syllables and st.get("silben", True)):
            assign_lyrics(notes, syllables)
        griffe = None
        if kind == "fretted":
            if griff and st["kennung"] in GRIFF_STIMMEN:
                griffe = griffe_fuer(griff, st, notes)
            ergaenzungen += assign_frets(st, notes, quelle, takt, griffe)
        if kind == "harmonica":
            assign_holes(st, notes, quelle, takt)
        elif kind != "keys":
            mark_chord_tones(notes)
        for n in notes:
            for k in ("slurStart", "slurEnd", "tie", "pos"):
                n.pop(k, None)
        part = {"id": st["kennung"], "name": st["name"], "kind": kind, "role": st.get("rolle", "uebrige")}
        if st.get("kurzname"):
            part["short"] = st["kurzname"]
        if st.get("allein"):
            part["alone"] = True
        part["notes"] = notes
        if griffe:
            part["grips"] = griffe   # Griffhilfe auf der Übungsseite (docs/viewer/griffhilfe.js)
        if kind == "fretted" and st.get("griff_nennen") is False:
            part["noGrip"] = True     # die Hinweise des Trainers nennen keine Saite und keinen Bund (E-8)
        if kind == "fretted":
            part["strings"] = [{"n": i + 1, "name": nm, "m": m}
                               for i, (nm, m) in enumerate(zip(st["saitennamen"], st["saiten"]))]
        if kind == "harmonica":
            part["holes"] = st["belegung"]      # Belegung: je Kanal der Ton beim Pusten (blow) und Ziehen (draw), MIDI
            toene = [m for k in st["belegung"] for m in (k["blow"], k["draw"])]
            part["range"] = [min(toene), max(toene)]    # Suchbereich der Tonerkennung: das Instrument, nicht nur das Stück
        parts.append(part)
    takt["tempo"] = tempo_aus_export(alle_tempi, takt["beatLength"])
    takt["pausen_ende"] = pausen_ende
    if any(st["art"] == "saiten" and st["bund_in_noten"] for st in s["stimme"]):
        bundangaben_schreiben(pfad, quelle, ergaenzungen, schreiben)
    return parts, takt


def stuecklaenge(parts: list, pausen_ende: float) -> float:
    """Länge des Stücks in ganzen Noten: bis zum Ende des letzten Tons oder der letzten Pause irgendeiner Stimme. Endet
    das Stück auf einer Pause, zählt sie also mit; ein verkürzter Schlusstakt (Stück mit Auftakt) bleibt kurz, weil
    nicht auf ganze Takte aufgerundet wird."""
    toene = max(n["t"] + n["d"] for p in parts for n in p["notes"])
    return pausen_ende if pausen_ende > toene + 1e-6 else toene


# ---------------------------------------------------------------- Ausgabe (offen oder verschlüsselt)

class Ausgabe:
    """Schreibt die Dateien eines Stücks nach <docs>/<rel>. Bei einem geschützten Stück (`schloss`) wird jede Datei
    verschlüsselt und heißt <rel>.enc; die unverschlüsselte Fassung unter <rel> – etwa von einem früheren, offenen Bau –
    wird dabei gelöscht (und umgekehrt), damit nie Klartext neben dem Schloss liegen bleibt. Eine Datei, deren Bytes sich
    nicht ändern, wird nicht neu geschrieben."""

    def __init__(self, docs: pathlib.Path, schloss=None):
        self.docs = docs
        self.schloss = schloss

    @property
    def geschuetzt(self) -> bool:
        return self.schloss is not None

    def name(self, rel: str) -> str:
        """Der Name der Datei, wie sie in docs/ heißt (mit .enc, wenn geschützt)."""
        return rel + ".enc" if self.schloss else rel

    def schreibe(self, rel: str, inhalt) -> pathlib.Path:
        daten = inhalt.encode("utf-8") if isinstance(inhalt, str) else inhalt
        ziel, zwilling = self.docs / self.name(rel), self.docs / (rel if self.schloss else rel + ".enc")
        ziel.parent.mkdir(parents=True, exist_ok=True)
        if zwilling.is_file():
            zwilling.unlink()
        if self.schloss:
            daten = self.schloss.verschluesseln(rel, daten)
        if not ziel.is_file() or ziel.read_bytes() != daten:
            ziel.write_bytes(daten)
        return ziel


# ---------------------------------------------------------------- Viewer-Blätter

MARKE = re.compile(r'<g transform="[^"]*">\s*<a xlink:href="vkblatt:([^"]*)">.*?</a>\s*</g>\n', re.S)


def lochzeilen_bauen(s: dict, parts: list, takt: dict, laenge: float, kopf: dict, fuer_druck: bool) -> list:
    """[{"stimme", "seiten", "schmal", "zeilen"}] – das Blatt jeder Mundharmonika-Stimme (tools/lochzeile.py) aus ihren Notenereignissen:
    die breite Fassung (zwei Takte je Zeile; Browser und Druck), die schmale für das Handy (ein Takt je Zeile; nur ohne `fuer_druck`)
    und die Zeilen der breiten Fassung (Anfang, Ende)."""
    out = []
    for st in s["stimme"]:
        if st["art"] != "mundharmonika":
            continue
        part = next(p for p in parts if p["id"] == st["kennung"])
        gebraucht = max((n["t"] for n in part["notes"]), default=0) + 1e-6
        takte = lochzeile.takte_von(takt, laenge)
        for schluessel in ("leichte_takte", "atem_nach"):
            for nr in s.get(schluessel, []):
                if not any(t[0] == nr for t in takte):
                    abbruch(f"lied.toml: `{schluessel}` nennt Takt {nr}, das Stück hat nur {len([t for t in takte if t[0] is not None])} Takte")
        if gebraucht - 1e-6 > laenge:
            abbruch(f"{st['name']}: Töne nach dem Ende des Stücks")
        arg = (kopf["title"], st["name"], part["notes"], takt, laenge, s.get("leichte_takte", []))
        opt = {"atem": s.get("atem_nach", []), "hinweis": s.get("lochzeile_hinweis", "").strip()}
        out.append({"stimme": st, "seiten": lochzeile.seiten(*arg, fuer_druck, **opt),
                    "schmal": [] if fuer_druck else lochzeile.seiten(*arg, False, schmal=True, **opt),
                    "zeilen": [list(z) for z in lochzeile.zeilen_zeiten(part["notes"], takt, laenge)]})
    return out


def export_viewer(lilypond: str, s: dict, tmp: pathlib.Path, aus: Ausgabe, loch_seiten: list = ()):
    """viewer.ly -> SVG-Seiten nach <docs>/viewer/svg/, liefert die Blatt-Liste für das JSON. `loch_seiten`: die Lochzeilen der
    Mundharmonika-Stimmen (`lochzeilen_bauen`), als weitere Blätter hinter den Seiten aus LilyPond."""
    kennung = s["kennung"]
    work = tmp / "viewer"
    work.mkdir()
    lilypond_lauf(lilypond, ["--svg", "-o", str(work / "viewer"), str(s["ordner"] / s["viewer"])],
                  s["ordner"], work, "Notenblätter")
    seiten = sorted(work.glob("viewer*.svg"), key=lambda f: int(m.group(1)) if (m := re.search(r"-(\d+)$", f.stem)) else 1)
    if not seiten:
        abbruch("LilyPond hat keine SVG-Seiten erzeugt")
    out = aus.docs / "viewer" / "svg"
    out.mkdir(parents=True, exist_ok=True)
    alt = re.compile(re.escape(kennung) + r"-\d+\.svg(?:\.enc)?")
    geschrieben = set()
    soll = {b["kennung"]: b for b in s["blatt"]}
    gesehen, sheets, cur = set(), [], None
    for i, seite in enumerate(seiten, 1):
        svg = seite.read_text()
        marken = MARKE.findall(svg)
        svg = MARKE.sub("", svg)
        if len(marken) > 1:
            abbruch(f"Seite {i} der Notenblätter: mehr als ein Blatt beginnt auf einer Seite ({', '.join(marken)})")
        if marken:
            bid = marken[0]
            if not bid:
                abbruch(f"Seite {i} der Notenblätter: ein Blatt hat keine Kennung (vkblatt im \\header des \\bookpart)")
            if bid in gesehen:
                abbruch(f"Blatt „{bid}“ kommt zweimal vor")
            if bid not in soll:
                abbruch(f"Blatt „{bid}“ (Seite {i}) steht nicht in lied.toml")
            gesehen.add(bid)
            b = soll[bid]
            cur = {"id": bid, "title": b["name"], "pages": []}
            if "stimmen" in b:
                cur["parts"] = b["stimmen"]
            sheets.append(cur)
        if cur is None:
            abbruch(f"Seite {i} der Notenblätter gehört zu keinem Blatt (das erste \\bookpart braucht vkblatt)")
        name = f"{kennung}-{i}.svg"
        aus.schreibe(f"viewer/svg/{name}", svg)
        geschrieben.add(aus.name(name))
        cur["pages"].append(f"svg/{aus.name(name)}")
    nummer = len(seiten)
    for lz in loch_seiten:              # die Lochzeile je Mundharmonika-Stimme: ein eigenes Blatt, nur diese Stimme übt darauf
        st = lz["stimme"]
        if st["kennung"] in soll:
            abbruch(f"Blatt „{st['kennung']}“ ist die Lochzeile und kommt nicht aus dem Notensatz")
        # pagesNarrow: dieselbe Lochzeile mit einem Takt je Zeile für schmale Bildschirme; lines: die Zeilen der breiten Fassung
        # (die Seite liest sie seit 2026-12-25 nicht mehr: der Lernpfad hängt nicht mehr an den Notenzeilen)
        blatt = {"id": st["kennung"], "title": st["name"], "pages": [], "pagesNarrow": [], "lines": lz["zeilen"],
                 "parts": [st["kennung"]], "print": True}
        for schluessel, svgs in (("pages", lz["seiten"]), ("pagesNarrow", lz["schmal"])):
            for svg in svgs:
                nummer += 1
                name = f"{kennung}-{nummer}.svg"
                aus.schreibe(f"viewer/svg/{name}", svg)
                geschrieben.add(aus.name(name))
                blatt[schluessel].append(f"svg/{aus.name(name)}")
        sheets.append(blatt)
    for f in out.iterdir():           # was von früheren Bauten übrig ist: nur genau <kennung>-<n>.svg (und .svg.enc)
        if alt.fullmatch(f.name) and f.name not in geschrieben:
            f.unlink()
    fehlt = [b for b in soll if b not in gesehen]
    if fehlt:
        abbruch(f"lied.toml nennt Blätter, die im Notensatz nicht vorkommen: {', '.join(fehlt)}")
    return sheets


def karte_schreiben(s: dict, melodie: dict, schuettler: dict, takt: dict, aus: Ausgabe, rel: str, klartext: pathlib.Path):
    """Die Schüttelei-Karte aus den Noten erzeugen (tools/karte.py) und nach `rel` schreiben (offen oder verschlüsselt);
    `klartext` ist die Datei, die Chrome fürs PDF liest – bei einem geschützten Stück im Wegwerf-Ordner."""
    try:
        text, warnungen = kartenbau.karte_html(s["kurztitel"], s["ordner"].name, melodie["notes"], schuettler["notes"], takt,
                                               s["karte_inhalt"])
    except kartenbau.KarteFehler as e:
        abbruch(f"Schüttelei-Karte: {e}")
    for w in warnungen:
        print("Warnung:", w)
    klartext.parent.mkdir(parents=True, exist_ok=True)
    klartext.write_text(text, encoding="utf-8")
    print("erzeugt:", aus.schreibe(rel, text))


def gelistete_seiten(s: dict) -> list:
    """Die Seiten des PDFs, die die Seitenliste für die Startseite nennt, in der Reihenfolge der Liste."""
    gelistet = []
    for zeile in s.get("seiten", []):
        for stueck in zeile.split(" · "):
            m = re.match(r"(?:Seiten?\s+)?(\d+)(?:–(\d+))?\b", stueck.strip())
            if not m:
                abbruch(f"lied.toml, seiten: „{stueck}“ beginnt nicht mit einer Seitenzahl")
            a, b = int(m.group(1)), int(m.group(2) or m.group(1))
            gelistet += list(range(a, b + 1))
    return gelistet


def seitenliste_pruefen(s: dict, seitenzahl: int):
    """Die Seitenliste für die Startseite nennt jede Seite des PDFs genau einmal, in Ordnung und lückenlos."""
    gelistet = gelistete_seiten(s)
    if gelistet != list(range(1, seitenzahl + 1)):
        abbruch(f"lied.toml, seiten: nennt {len(gelistet)} Seiten (bis Seite {max(gelistet, default=0)}) – "
                f"das PDF hat {seitenzahl} Seiten; die Liste muss jede Seite einmal, in Reihenfolge und lückenlos nennen")


# ---------------------------------------------------------------- Liederliste und Startseite (Konzept 4.3, 6.1)

START_ANFANG = "<!-- stuecke:anfang – erzeugt von tools/lied.py aus songs/index.json (Konzept neues-stueck.md 6.1), nicht von Hand ändern -->"
START_ENDE = "<!-- stuecke:ende -->"


def listeneintrag(s: dict, song: dict, aus: Ausgabe) -> dict:
    """Ein Eintrag der Liederliste (docs/songs/index.json): was die Startseite und die Seiten ohne Stückangabe
    (Übungsseite, Gesangstrainer) über das Stück wissen müssen."""
    kennung = s["kennung"]
    seiten = gelistete_seiten(s)
    if not seiten:
        abbruch("lied.toml: `seiten` ist leer – die Seitenliste des PDFs für die Startseite fehlt")
    eintrag = {
        "id": kennung,
        "title": song["title"],
        "kurztitel": s["kurztitel"],
        "year": s["jahr"],
        "order": s["reihenfolge"],
        "abzeichen": s["abzeichen"],
        "credits": song["credits"],
        "key": song["key"],
        "time": song["time"],
        "parts": [{"id": st["kennung"], "name": st["name"], "kind": ARTEN[st["art"]],
                   "tile": {"icon": st["symbol"], "title": st["kachel"], "sub": st["unterzeile"]}}
                  for st in s["stimme"]],
        "pdf": {"file": aus.name(f"noten/{kennung}-notensatz.pdf"), "pages": max(seiten)},
        "pages": s["seiten"],
        "sheets": [{"id": b["id"], "title": b["title"]} for b in song["sheets"] if b.get("print")],
    }
    if "arrangeur" in s:                                  # Satz von …, mit Link, wenn es einen gibt (bleibt sichtbar, E-4)
        eintrag["arranger"] = {"name": s["arrangeur"], **({"url": s["arrangeur_link"]} if "arrangeur_link" in s else {})}
    if aus.geschuetzt:
        eintrag["protected"] = True                       # Daten, Blätter und PDF nur verschlüsselt (Endung .enc)
    return eintrag


def reihenfolge(eintraege: list) -> list:
    """Neuestes Jahr zuerst, innerhalb des Jahrs die Reihenfolge aus lied.toml."""
    return sorted(eintraege, key=lambda e: (-e["year"], e["order"], e["id"]))


def song_datei(docs: pathlib.Path, e: dict) -> pathlib.Path:
    """Die Datei mit den Daten eines Stücks der Liste (verschlüsselt, wenn der Eintrag `protected` trägt)."""
    return docs / "songs" / (f"{e['id']}.json.enc" if e.get("protected") else f"{e['id']}.json")


def liederliste_schreiben(docs: pathlib.Path, neue: list, frisch: bool) -> list:
    """docs/songs/index.json schreiben. Ein Einzelbau ersetzt nur die Einträge seiner Stücke und lässt die anderen stehen
    (soweit ihre Daten noch da sind); `frisch` (--alle) schreibt die Liste aus den gebauten Stücken neu – geschützte
    Stücke, die nicht mitgebaut wurden (das private Repo fehlt), bleiben mit ihrem Eintrag stehen (E-6)."""
    pfad = docs / "songs" / "index.json"
    alt = []
    if pfad.is_file():
        alt = [e for e in json.loads(pfad.read_text())["stuecke"]
               if e["id"] not in {n["id"] for n in neue} and song_datei(docs, e).is_file() and (e.get("protected") or not frisch)]
    liste = reihenfolge(alt + neue)
    pfad.parent.mkdir(parents=True, exist_ok=True)
    pfad.write_text(json.dumps({"stuecke": liste}, ensure_ascii=False, indent=1) + "\n")
    print("erzeugt:", pfad, f"({len(liste)} {'Stück' if len(liste) == 1 else 'Stücke'})")
    return liste


def titel_mit_jahr(e: dict, liste: list, neuestes: int) -> str:
    """Überschrift eines Blocks: der Titel; das Jahr steht dahinter, wenn das Stück nicht aus dem neuesten Jahr ist oder
    derselbe Titel in zwei Jahren vorkommt (wie im Gesangstrainer, Konzept 6.2)."""
    mehrfach = sum(1 for x in liste if x["title"] == e["title"]) > 1
    return f"{e['title']} ({e['year']})" if mehrfach or e["year"] != neuestes else e["title"]


def lage_aus(kennung: str):
    """Die Lage aus der Kennung `lage<n>` einer Stimme (0–12, wie docs/js/hals.js), sonst None."""
    m = re.fullmatch(r"lage(\d|1[0-2])", kennung)
    return int(m[1]) if m else None


def lagen_von(parts: list):
    """Ein Lagenstück (alle Stimmen `lage<n>`, mindestens zwei): seine Lagen aufsteigend, sonst None."""
    lagen = [lage_aus(p["id"]) for p in parts]
    return sorted(lagen) if len(lagen) >= 2 and None not in lagen else None


ROEMISCH = ("0.", "I.", "II.", "III.", "IV.", "V.", "VI.", "VII.", "VIII.", "IX.", "X.", "XI.", "XII.")


def lagen_text(lagen: list) -> str:
    """„0., II., V. und VII. Lage“"""
    namen = [ROEMISCH[n] for n in lagen]
    return f"{', '.join(namen[:-1])} und {namen[-1]} Lage"


def stueck_block(e: dict, liste: list, neuestes: int, einzug: str) -> str:
    """Der Block eines Stücks – genau das Markup, das tests/startseite.test.mjs festlegt."""
    esc = lambda x: html.escape(x, quote=True)   # noqa: E731
    k = e["id"]
    schloss = ('<span class="schloss" role="img" aria-label="geschützt – nur mit Passwort" title="Nur für die Combo – mit Passwort">🔒</span>'
               if e.get("protected") else "")
    # Eine Stimme mit der Kennung `lage<n>` (Lagenübung) trägt ihre Lage an der Kachel: Lagenfarbe und statt des Emoji der
    # kleine Hals, beides im Browser (docs/lage.css, docs/js/hals.js; GESTALTUNG.md 3.5)
    def kachel(p):
        lage = lage_aus(p["id"])
        wahl, bild = (f' data-lage="{lage}"', "") if lage is not None else ("", esc(p["tile"]["icon"]))
        return (f'      <a class="tile"{wahl} href="viewer/?song={esc(k)}&amp;part={esc(p["id"])}"><span class="ico">{bild}</span>'
                f'<b>{esc(p["tile"]["title"])}</b><small>{esc(p["tile"]["sub"])}</small>{schloss}</a>')
    # Lagenstück: eine Kachel für den gemeinsamen Lernpfad aller Lagen (docs/js/kurs.js); Name aus der Stimme („Gitarre, 0. Lage“),
    # die Lagen mit ihrer Farbe und dem Hals setzt der Browser dazu (js/hals.js)
    lagen = lagen_von(e["parts"])
    if lagen:
        name = e["parts"][0]["name"].split(",")[0]
        kacheln = (f'      <a class="tile" data-lagen="{" ".join(map(str, lagen))}" href="viewer/?song={esc(k)}&amp;part=lagen"><span class="ico"></span>'
                   f'<b>{esc(name)}</b><small>{lagen_text(lagen)}</small>{schloss}</a>')
    else:
        kacheln = "\n".join(kachel(p) for p in e["parts"])
    arr = e.get("arranger")
    satz = ""
    if arr:
        name = esc(arr["name"])
        satz = " · Satz: " + (f'<a href="{esc(arr["url"])}" target="_blank" rel="noopener">{name}</a>' if arr.get("url") else name)
    # ein geschütztes PDF liegt verschlüsselt: die Startseite entschlüsselt es beim Anklicken (docs/js/schutzabfrage.js)
    pdf_attr = f' data-geschuetzt data-name="{esc(k)}-notensatz.pdf"' if e.get("protected") else ""
    # Seitenliste neben dem PDF: jeder Eintrag („5 Gitarre“) bleibt beisammen, umgebrochen wird nur nach einem „·“
    seiten = "\n".join("        <li>" + "&nbsp;· ".join(f"<span>{esc(t)}</span>" for t in z.split(" · ")) + "</li>" for z in e["pages"])
    # Noten (unter den Kacheln) in zwei Bereichen: „Im Browser“ jedes Blatt wie im PDF im Web-Viewer ohne Stimme – zum
    # Ansehen, Anhören und Durchsingen, ohne Lernpfad –, alle Knöpfe gleich gewichtet; „Zum Ausdrucken“ das PDF mit
    # seiner Seitenliste gleich daneben
    blaetter = "\n".join(f'      <a class="btn" href="viewer/?song={esc(k)}&amp;sheet={esc(b["id"])}">{esc(b["title"])}</a>'
                         for b in e["sheets"])
    # ohne Gesangsstimme kann man nichts „durchsingen“
    noten_titel = "Noten – ansehen, anhören, durchsingen" if any(p["kind"] == "voice" for p in e["parts"]) else "Noten – ansehen und anhören"
    # ohne Komponist und Dichter (Heft ohne Angabe) steht nur Tonart und Taktart, kein führendes „·“
    herkunft = (esc(e["credits"]) + satz).removeprefix(" · ")
    meta = " · ".join(t for t in (herkunft, f"{esc(e['key'])}, {e['time'][0]}/{e['time'][1]}") if t)
    block = f"""  <section class="song" id="{esc(k)}" data-song="{esc(k)}" data-kurztitel="{esc(e['kurztitel'])}"{" data-geschuetzt" if e.get("protected") else ""}>
    <h2>{esc(titel_mit_jahr(e, liste, neuestes))}</h2>
    <p class="meta">{meta}</p>

    <h3 class="cta">🎵 Üben mit dem Trainer – wähle deine Stimme:</h3>
    <div class="tiles">
{kacheln}
    </div>

    <h3 class="cta">📄 {noten_titel}:</h3>
    <h4 class="noten-art">Im Browser</h4>
    <div class="links blaetter">
{blaetter}
    </div>
    <h4 class="noten-art">Zum Ausdrucken</h4>
    <div class="links druck">
      <a class="btn" href="{esc(e['pdf']['file'])}"{pdf_attr}>🖨️ PDF, {e['pdf']['pages']} {'Seite' if e['pdf']['pages'] == 1 else 'Seiten'}</a>
      <ul class="pages">
{seiten}
      </ul>
    </div>
  </section>"""
    return "\n".join(einzug + z if z else z for z in block.split("\n"))


def startseite_bloecke(liste: list) -> str:
    """Alle Blöcke: das neueste Jahr offen, frühere Jahre eingeklappt unter „Frühere Jahre“ (Konzept 6.1)."""
    neuestes = max(e["year"] for e in liste)
    neu = [stueck_block(e, liste, neuestes, "") for e in liste if e["year"] == neuestes]
    alt = [stueck_block(e, liste, neuestes, "  ") for e in liste if e["year"] != neuestes]
    teile = ["\n\n".join(neu)]
    if alt:
        # Aufklapper der Klasse pdf-liste (die Gestalt steht im Stylesheet; der Name stammt vom früheren „Was steht im PDF?“)
        teile.append('  <details class="pdf-liste fruehere">\n    <summary>Frühere Jahre</summary>\n'
                     + "\n\n".join(alt) + "\n  </details>")
    return "\n\n".join(teile)


def startseite_schreiben(docs: pathlib.Path, liste: list):
    """Die Blöcke in <docs>/index.html zwischen die beiden Markierungen schreiben. Fehlt die Seite in einem anderen Ziel
    als docs/ (Wegwerf-Ordner ohne Seite), wird sie übergangen; in docs/ ist das ein Fehler."""
    pfad = docs / "index.html"
    if not pfad.is_file():
        if docs == DOCS:
            abbruch(f"{pfad} fehlt")
        print(f"übergangen: {pfad} gibt es nicht (Startseite nicht geschrieben)")
        return
    text = pfad.read_text()
    a, b = text.find(START_ANFANG.split(" – ")[0]), text.find(START_ENDE)
    if a < 0 or b < a:
        abbruch(f"{pfad}: die Markierungen „<!-- stuecke:anfang … -->“ und „{START_ENDE}“ fehlen oder stehen verkehrt")
    neu = text[:a] + START_ANFANG + "\n" + startseite_bloecke(liste) + "\n  " + text[b:]
    if neu != text:
        pfad.write_text(neu)
    print("erzeugt:", pfad, f"({len(liste)} Blöcke zwischen den Markierungen)")


# ---------------------------------------------------------------- Bauen

def schloss_fuer(s: dict, geheim: pathlib.Path | None):
    """Das Schloss eines geschützten Stücks (Passwort aus geheim.toml), sonst None."""
    if not s.get("geschuetzt"):
        return None
    try:
        return schutz.Schloss(schutz.passwort_finden(s["ordner"], geheim), s["kennung"])
    except schutz.SchutzFehler as e:
        abbruch(f"{s['kennung']} ist geschützt: {e}")


def bauen(s: dict, docs: pathlib.Path, nur_web: bool, in_stueck_pdf: bool, schreiben: bool, geheim=None) -> dict:
    """Baut ein Stück und gibt seinen Eintrag für die Liederliste zurück (geschrieben wird sie in `main`, wenn alle
    Stücke gebaut sind). Ein geschütztes Stück schreibt nach <docs> nur verschlüsselt (`Ausgabe`)."""
    ordner, kennung = s["ordner"], s["kennung"]
    aus = Ausgabe(docs, schloss_fuer(s, geheim))
    lilypond = find_lilypond()
    notensatz_text = (ordner / s["notensatz"]).read_text()
    kopf = kopfdaten(notensatz_text)
    druck = set(druckblaetter(notensatz_text))
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        parts, takt = export_trainer(lilypond, s, tmp, schreiben)
        melodie = next(p for p in parts if p["id"] == s["melodie"])
        laenge = stuecklaenge(parts, takt["pausen_ende"])
        pruefe_teile(s["teile"], sum(1 for nr, _, _ in lochzeile.takte_von(takt, laenge) if nr))
        sheets = export_viewer(lilypond, s, tmp, aus, lochzeilen_bauen(s, parts, takt, laenge, kopf, False))
        karte = f"{kennung}-schuettelei.html"        # je Stück, damit ein zweites Stück die Karte nicht ersetzt
        schuettler = next((p for p in parts if p["kind"] == "shaker"), None)
        karte_klartext = None
        if schuettler:
            if not any("syl" in n for n in melodie["notes"]):
                abbruch("Schüttelei-Karte: die Karte zeigt die Silben des Liedtexts – ein Stück ohne Gesang hat keine "
                        "(Schüttelei-Stimme streichen)")
            sheets.append({"id": "schuettelei", "title": "Schüttelei-Karte", "html": aus.name(karte), "parts": [schuettler["id"]]})
            karte_klartext = tmp / "karte" / karte      # Chrome liest den Klartext, auch bei einem geschützten Stück
            karte_schreiben(s, melodie, schuettler, takt, aus, f"viewer/{karte}", karte_klartext)
        # Blätter wie im PDF (Notensatz und Schüttelei-Karte) – die Startseite verlinkt sie unter „Noten“; die
        # Übungsblätter aus viewer.ly stehen nur auf der Übungsseite
        for b in sheets:
            if b["id"] in druck or b.get("html"):
                b["print"] = True
        credits = " · ".join(kopf[k] for k in ("composer", "poet") if k in kopf)
        bar, pickup = float(takt["barLength"]), float(takt["pickup"])
        song = {
            "id": kennung,
            "title": kopf["title"],
            "credits": credits,
            "year": s["jahr"],
            "key": takt["key"],
            "time": takt["time"],
            "barLength": bar,
            "beatLength": float(takt["beatLength"]),
            "subdivision": takt["subdivision"],
            "pickup": pickup,
            "tempo": takt["tempo"],
            "length": laenge,
            "phrases": teile_mit_namen(melodie["notes"], s["teile"], bar, pickup),
            "parts": parts,
            "sheets": sheets,
        }
        if s.get("gegenstimme"):
            song["duet"] = True     # Üben mit der Gegenstimme statt der eigenen (kurs.js, spurenFuer)
        print("erzeugt:", aus.schreibe(f"songs/{kennung}.json", json.dumps(song, ensure_ascii=False, indent=1)))
        print(f"erzeugt: {len(sheets)} Blätter in {docs / 'viewer' / 'svg'}" + (" (verschlüsselt)" if aus.geschuetzt else ""))
        eintrag = listeneintrag(s, song, aus)
        if not nur_web:
            loch_html = []              # die Lochzeilen fürs PDF: je Mundharmonika-Stimme eine HTML-Datei (Chrome druckt sie)
            for lz in lochzeilen_bauen(s, parts, takt, laenge, kopf, True):
                pfad = tmp / "lochzeile" / f"{kennung}-{lz['stimme']['kennung']}.html"
                pfad.parent.mkdir(exist_ok=True)
                pfad.write_text(lochzeile.druck_html(kopf["title"], lz["seiten"]), encoding="utf-8")
                loch_html.append(pfad)
            pdf_bauen(lilypond, s, tmp, aus, in_stueck_pdf, karte_klartext, loch_html)
        return eintrag


def pdf_bauen(lilypond: str, s: dict, tmp: pathlib.Path, aus: Ausgabe, in_stueck_pdf: bool, karte, lochzeilen=()):
    from pypdf import PdfReader, PdfWriter
    ordner, kennung = s["ordner"], s["kennung"]
    chrome = find_chrome() if karte or lochzeilen else None
    druck = tmp / "druck"
    druck.mkdir()
    lilypond_lauf(lilypond, ["-o", str(druck / "notensatz"), str(ordner / s["notensatz"])], ordner, druck, "Notensatz")
    teile = [druck / "notensatz.pdf"]
    for h in lochzeilen:                 # Reihenfolge im PDF: Notensatz, Lochzeilen, Schüttelei-Karte
        teile.append(render_html(chrome, h, tmp / f"{h.stem}.pdf"))
    if karte:
        teile.append(render_html(chrome, karte, tmp / "schuettelei.pdf"))
    writer = PdfWriter()
    for p in teile:
        writer.append(str(p))
    fertig = tmp / f"{kennung}-notensatz.pdf"
    with open(fertig, "wb") as fh:
        writer.write(fh)
    seitenzahl = len(PdfReader(str(fertig)).pages)
    seitenliste_pruefen(s, seitenzahl)
    print("erzeugt:", aus.schreibe(f"noten/{fertig.name}", fertig.read_bytes()), f"({seitenzahl} Seiten)")
    if in_stueck_pdf:      # die Quelle behält das PDF im Klartext (bei einem geschützten Stück liegt sie im privaten Repo)
        (ordner / "pdf").mkdir(parents=True, exist_ok=True)
        shutil.copy(fertig, ordner / "pdf" / fertig.name)
        print("erzeugt:", ordner / "pdf" / fertig.name, f"({seitenzahl} Seiten)")


def main():
    ap = argparse.ArgumentParser(description="Baut ein Stück (PDF, Notenblätter, Karte, Trainer-Daten).")
    ap.add_argument("ordner", nargs="*", help="Stück-Ordner mit lied.toml (fehlt bei --alle; mehrere sind erlaubt)")
    ap.add_argument("--web", action="store_true", help="nur die Seite (Blätter, Daten, Karte), ohne PDF und Chrome")
    ap.add_argument("--docs", metavar="ZIEL", help="statt nach docs/ in diesen Ordner schreiben")
    ap.add_argument("--pruefen", action="store_true", help="bauen und prüfen, nichts in die Quellen schreiben")
    ap.add_argument("--alle", action="store_true", help="alle Stücke neu bauen (schreibt nichts in die Quellen)")
    ap.add_argument("--privat", metavar="ORDNER", help=f"das private Repo mit den geschützten Stücken (Vorgabe: {PRIVAT.name} neben diesem Repo)")
    ap.add_argument("--ci-veroeffentlichen", action="store_true", dest="ci",
                    help="nur für die GitHub Action des privaten Repos: geschützte Stücke dürfen (verschlüsselt) ins öffentliche docs/")
    ap.add_argument("--geheim", metavar="DATEI", help="geheim.toml mit dem Passwort geschützter Stücke (Vorgabe: im Stück-Ordner oder darüber gesucht)")
    a = ap.parse_args()
    if a.alle == bool(a.ordner):
        ap.error("entweder einen Stück-Ordner angeben oder --alle")
    docs = pathlib.Path(a.docs).resolve() if a.docs else DOCS
    geheim = pathlib.Path(a.geheim).resolve() if a.geheim else None
    if a.ci and os.environ.get("GITHUB_ACTIONS") != "true":
        abbruch("--ci-veroeffentlichen setzt nur die GitHub Action des privaten Repos (GITHUB_ACTIONS=true). " + HINWEIS_CI)
    ins_oeffentliche = docs == DOCS
    if a.alle:
        ordner = sorted(p.parent for p in WURZEL.glob("*/lied.toml"))
        privat = pathlib.Path(a.privat).resolve() if a.privat else PRIVAT
        if ins_oeffentliche and not a.ci:       # E-9: geschützte Stücke schreibt nur die CI ins öffentliche docs/
            print("geschützte Stücke übersprungen – sie veröffentlicht die CI des privaten Repos; docs/ bleibt für sie unverändert")
        elif privat.is_dir():
            ordner += sorted(p.parent for p in privat.glob("*/lied.toml"))
        else:
            print(f"privates Repo nicht gefunden ({privat}) – geschützte Stücke bleiben in docs/ unverändert")
        if not ordner:
            abbruch("kein Stück mit lied.toml gefunden")
    else:
        ordner = [pathlib.Path(o).resolve() for o in a.ordner]
    stuecke = [lade_stueck(o) for o in ordner]
    geschuetzte = [s["kennung"] for s in stuecke if s.get("geschuetzt")]
    if geschuetzte and ins_oeffentliche and not a.ci:
        abbruch(f"{', '.join(geschuetzte)}: " + HINWEIS_CI)
    if a.ci and (offene := [s["kennung"] for s in stuecke if not s.get("geschuetzt")]):
        abbruch(f"--ci-veroeffentlichen gilt nur für geschützte Stücke; {', '.join(offene)} {'ist' if len(offene) == 1 else 'sind'} nicht geschützt "
                "(offene Stücke gehören ins öffentliche Repo)")
    kennungen = [s["kennung"] for s in stuecke]
    if len(set(kennungen)) != len(kennungen):
        abbruch("Stück-Kennungen kommen doppelt vor")
    # Motive der Abzeichen: dieser Lauf gegen sich und gegen die Einträge der Liste, die er stehen lässt
    liste_pfad = docs / "songs" / "index.json"
    stehen = [e for e in json.loads(liste_pfad.read_text())["stuecke"] if e["id"] not in kennungen] if liste_pfad.is_file() else []
    pruefe_motive(stehen + [{"id": s["kennung"], "year": s["jahr"], "abzeichen": s["abzeichen"]} for s in stuecke])
    eintraege = []
    for s in stuecke:
        print(f"== {s['kennung']} ({s['ordner'].name})")
        eintraege.append(bauen(s, docs, a.web, in_stueck_pdf=not a.docs, schreiben=not (a.pruefen or a.alle), geheim=geheim))
    startseite_schreiben(docs, liederliste_schreiben(docs, eintraege, frisch=a.alle))
    if a.pruefen or a.alle:
        print("geprüft:", ", ".join(kennungen))


if __name__ == "__main__":
    main()
