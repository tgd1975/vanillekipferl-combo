#!/usr/bin/env python3
"""Baut das Probestück (tests/probestueck/) mit tools/lied.py in einen Wegwerf-Ordner und prüft das Ergebnis.

Das Probestück ist 4/4 mit Viertel-Auftakt und hat Gesang, Gitarre und Schüttelei – ohne Klavier und E-Bass. Es
erscheint nie auf der Seite. Weil der Bau LilyPond braucht, läuft das nicht in `node --test`, sondern bei jedem Umbau
am Werkzeug und in jedem Lauf des Agenten `pruefer`:

  uv run --with lilypond --with pypdf python tests/probestueck.py 2>&1 | cat

Geprüft wird: Taktart, Auftakt, Tempo und Tonart aus den Quellen, Rolle je Stimme, Blätter mit Kennung, Karte, PDF,
das Löschen nur genau passender Blätter, die Abbrüche des Baus (nach Konzept 4.1), die Bundangaben (Konzept 4.4: der Bau
ergänzt fehlende zeichengenau, lässt vorhandene in Ruhe, bricht bei einer falschen ab; --pruefen und --alle schreiben
nichts) und – mit Node – dass bei „im Tempo“ das Metronom für Sänger den Takt gibt und Einzählen und Taktgitter zum
Auftakt passen.
"""
import json
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

WURZEL = pathlib.Path(__file__).resolve().parent.parent
STUECK = WURZEL / "tests" / "probestueck"
LIED = WURZEL / "tools" / "lied.py"
fehler = []


def pruefe(bedingung, text):
    print(("  ok  " if bedingung else "  FEHLT  ") + text)
    if not bedingung:
        fehler.append(text)


def bauen(ordner, docs, *schalter):
    return subprocess.run([sys.executable, str(LIED), str(ordner), "--pruefen", "--docs", str(docs), *schalter],
                          capture_output=True, text=True)


def kopie(tmp, name, aenderung):
    """Das Probestück mit einer Änderung als eigener Ordner: aenderung(datei -> text) liefert neue Texte je Datei."""
    ziel = tmp / name
    shutil.copytree(STUECK, ziel)
    for datei, (alt, neu) in aenderung.items():
        text = (ziel / datei).read_text()
        assert alt in text, f"{datei}: „{alt}“ nicht gefunden"
        (ziel / datei).write_text(text.replace(alt, neu, 1))
    return ziel


def bauen_schreibend(ordner, docs, *schalter):
    """Wie der Alltag: ohne --pruefen, der Bau darf noten.ly ergänzen."""
    return subprocess.run([sys.executable, str(LIED), str(ordner), "--docs", str(docs), "--web", *schalter],
                          capture_output=True, text=True)


ANGABE = re.compile(r'\\\d\\fr "\d+"')


def ohne_angaben(text):
    """noten.ly ohne alle Bundangaben (Kommentarzeilen bleiben)."""
    return "".join(z if z.startswith("%") else ANGABE.sub("", z) for z in text.splitlines(True))


def bricht_ab(tmp, name, aenderung, meldung, *schalter):
    ordner = kopie(tmp, name, aenderung)
    r = bauen(ordner, tmp / f"docs-{name}", "--web", *schalter)
    pruefe(r.returncode != 0 and meldung in (r.stdout + r.stderr), f"Abbruch: {name} -> „{meldung}“")
    if r.returncode == 0 or meldung not in r.stdout + r.stderr:
        print("   stdout/stderr:", (r.stdout + r.stderr)[-600:])


def main():
    with tempfile.TemporaryDirectory() as t:
        tmp = pathlib.Path(t)
        docs = tmp / "docs"
        # alte Dateien im Zielordner: nur genau <kennung>-<n>.svg darf verschwinden
        (docs / "viewer" / "svg").mkdir(parents=True)
        for name in ("probestueck-9.svg", "probestueck-2027-1.svg", "probestueck-x.svg", "probestueck-1.svg.bak", "anders-1.svg"):
            (docs / "viewer" / "svg" / name).write_text("alt")
        print("Bau des Probestücks (voll, mit PDF) in einen Wegwerf-Ordner")
        r = bauen(STUECK, docs)
        if r.returncode != 0:
            print(r.stdout, r.stderr)
            sys.exit("Bau des Probestücks ist fehlgeschlagen")
        song = json.loads((docs / "songs" / "probestueck.json").read_text())
        parts = {p["id"]: p for p in song["parts"]}

        pruefe(song["time"] == [4, 4] and song["barLength"] == 1.0, "Takt 4/4")
        pruefe(song["pickup"] == 0.25, "Auftakt: ein Viertel (0,25)")
        pruefe(song["beatLength"] == 0.25 and song["subdivision"] == 2, "Schlag: Viertel, in zwei unterteilt")
        pruefe(song["tempo"] == 96, "Tempo 96 (aus \\tempo 4 = 96, über LilyPond)")
        pruefe(song["key"] == "G-Dur", "Tonart G-Dur aus noten.ly")
        pruefe(song["title"] == "Probestück" and song["credits"] == "Melodie: Testfall (2026) · Text: Testfall (2026)",
               "Titel, Komponist und Dichter aus dem \\header")
        pruefe(song["year"] == 2026, "Jahr")
        pruefe("chords" not in song and "lyrics" not in song, "ohne chords und lyrics")
        pruefe(list(parts) == ["gesang", "gitarre", "schuettelei"], "Stimmen: Gesang, Gitarre, Schüttelei – ohne Klavier und E-Bass")
        pruefe(all(p["role"] == "uebrige" for p in song["parts"]) and not any(p["role"] in ("begleitung", "bass") for p in song["parts"]),
               "keine Begleitung und kein Bass")
        pruefe(parts["gitarre"].get("alone") is True and "alone" not in parts["gesang"], "Gitarre übt für sich")
        g = parts["gesang"]["notes"]
        pruefe(g[0]["t"] == 0 and g[0]["syl"] == "Ein" and abs(g[1]["t"] - 0.25) < 1e-9,
               "Auftakt bei t = 0, Takt 1 beginnt bei 0,25")
        pruefe(all("s" in n and "f" in n for n in parts["gitarre"]["notes"]), "Saite und Bund an jeder Gitarrennote")
        pruefe([s["id"] for s in song["sheets"]] == ["partitur", "gitarre", "ueb-gesang", "schuettelei"],
               "Blätter in Seitenreihenfolge, Karte zuletzt")
        pruefe(song["sheets"][0].get("parts") is None and song["sheets"][1]["parts"] == ["gitarre"],
               "Blatt-Stimmen aus lied.toml (Partitur ohne)")
        svgs = sorted(p.name for p in (docs / "viewer" / "svg").iterdir())
        pruefe(svgs == ["anders-1.svg", "probestueck-1.svg", "probestueck-1.svg.bak", "probestueck-2.svg", "probestueck-2027-1.svg",
                        "probestueck-3.svg", "probestueck-x.svg"],
               "Löschen nur genau <kennung>-<n>.svg (probestueck-9.svg weg, andere Namen bleiben)")
        pruefe(not any("vkblatt" in (docs / "viewer" / "svg" / n).read_text() for n in ("probestueck-1.svg", "probestueck-2.svg", "probestueck-3.svg")),
               "die Blatt-Marke steht nicht in den SVG-Seiten")
        pruefe('data-t="0.25"' in (docs / "viewer" / "svg" / "probestueck-3.svg").read_text(), "Zeitmarken im SVG (data-t)")
        pruefe((docs / "viewer" / "probestueck-schuettelei.html").is_file(), "Karte unter dem Namen des Stücks")
        pruefe((docs / "noten" / "probestueck-notensatz.pdf").is_file(), "PDF in docs/noten/")
        pruefe(not (STUECK / "pdf").exists(), "mit --docs kein pdf/ im Stück-Ordner")

        print("Node: Einzählen, Taktgitter und Metronom mit dem gebauten JSON")
        js = f"""
import {{ readFileSync }} from "node:fs";
import * as U from "{(WURZEL / 'docs/js/uebung.js').as_uri()}";
import {{ spurenFuer }} from "{(WURZEL / 'docs/js/kurs.js').as_uri()}";
const song = JSON.parse(readFileSync({json.dumps(str(docs / 'songs' / 'probestueck.json'))}, "utf8"));
const sing = song.parts.find((p) => p.id === "gesang");
const out = {{
  einzaehl: U.einzaehlSchlaege(song, 0).map((c) => [Math.round(c.t * 1000) / 1000, c.betont]),
  takt1: U.taktNr(song, 0.25), auftakt: U.taktNr(song, 0), takt2: U.taktNr(song, 1.25),
  metro: U.metronomSchlaege(song, 0.25, 1.5).map((c) => [c.t, c.betont]),
  imTempo: spurenFuer(sing, "imTempo", song).metro, zusammen: spurenFuer(sing, "zusammen", song).metro,
  langsam: spurenFuer(sing, "langsam", song).metro, gitarreImTempo: spurenFuer(song.parts[1], "imTempo", song).metro,
}};
console.log(JSON.stringify(out));
"""
        r = subprocess.run(["node", "--input-type=module", "-e", js], capture_output=True, text=True)
        if r.returncode != 0:
            print(r.stderr)
            sys.exit("Node-Prüfung fehlgeschlagen")
        n = json.loads(r.stdout)
        ein = n["einzaehl"]
        pruefe([c[0] for c in ein if c[1]] == [-0.75, -0.5, -0.25] and len(ein) == 6,
               f"Einzählen: ein Takt, der Auftakt ist sein Ende („1 2 3“, Auftakt auf 4), Schläge betont, unterteilt – {ein}")
        pruefe(n["takt1"] == 1 and n["auftakt"] == 0 and n["takt2"] == 2, "Takt 1 = erster voller Takt, davor „Auftakt“ (0)")
        pruefe(n["metro"][:3] == [[0.25, True], [0.375, False], [0.5, True]],
               f"Metronom-Gitter beginnt am Ende des Auftakts, Schläge betont (4/4 in zwei unterteilt) – {n['metro'][:3]}")
        pruefe(n["imTempo"] and n["zusammen"] and not n["langsam"] and n["gitarreImTempo"],
               "bei „im Tempo“ und „Zusammensetzen“ gibt das Metronom den Takt (Sänger ohne Begleitung und Bass; Gitarre)")

        print("Bundangaben (Konzept 4.4)")
        original = (STUECK / "noten.ly").read_bytes()
        pruefe(len(ANGABE.findall(original.decode())) == 13, "Ausgangslage: das Probestück hat 13 Bundangaben (ohne Kommentare)")
        pruefe(ohne_angaben(original.decode()) != original.decode() and not ANGABE.search(ohne_angaben(original.decode()).split("gtr =")[1]),
               "Ausgangslage: die Kopie ohne Angaben hat keine mehr")
        # a) ohne Angaben: der Bau schreibt eine Datei, die Zeichen für Zeichen dem Original gleicht
        ordner = kopie(tmp, "bund-ohne", {})
        (ordner / "noten.ly").write_text(ohne_angaben(original.decode()))
        r = bauen_schreibend(ordner, tmp / "docs-bund-ohne")
        pruefe(r.returncode == 0 and (ordner / "noten.ly").read_bytes() == original,
               "ohne Angaben: der Bau schreibt noten.ly zeichengenau wie das Original")
        pruefe("Bundangaben: 13 ergänzt" in r.stdout, "ohne Angaben: der Bau meldet die Zahl der ergänzten Angaben (13)")
        if r.returncode != 0:
            print("   stdout/stderr:", (r.stdout + r.stderr)[-600:])
        # b) der Bau mit dem ergänzten Stand ist derselbe wie mit dem Original (Daten und Blätter)
        alle = kopie(tmp, "bund-alle", {})
        r2 = bauen_schreibend(alle, tmp / "docs-bund-alle")
        pruefe(r2.returncode == 0 and (alle / "noten.ly").read_bytes() == original and "nichts zu ergänzen" in r2.stdout,
               "mit allen Angaben: noten.ly bleibt unverändert, nichts zu ergänzen")
        pruefe((tmp / "docs-bund-ohne" / "songs" / "probestueck.json").read_bytes() == (tmp / "docs-bund-alle" / "songs" / "probestueck.json").read_bytes(),
               "mit und ohne Angaben im Quelltext: dasselbe JSON")
        # c) eine einzelne fehlende Angabe wird ergänzt, die übrigen bleiben, wie sie sind (auch eine ungewöhnlich gesetzte)
        ordner = kopie(tmp, "bund-eine", {"noten.ly": ('b\'4\\1\\fr "7" |\n  d\'\'2', "b'4 |\n  d''2")})
        r = bauen_schreibend(ordner, tmp / "docs-bund-eine")
        pruefe(r.returncode == 0 and (ordner / "noten.ly").read_bytes() == original and "Bundangaben: 1 ergänzt" in r.stdout,
               "eine fehlende Angabe: nur sie wird ergänzt")
        ordner = kopie(tmp, "bund-eigene", {"noten.ly": ('g\'4\\1\\fr "3" g\'4\\1\\fr "3" a\'4', 'g\'4\\2\\fr "8" g\'4\\1\\fr "3" a\'4')})
        (ordner / "noten.ly").write_bytes((ordner / "noten.ly").read_bytes().replace(b'a\'4\\1\\fr "5" b\'4', b"a'4 b'4", 1))
        r = bauen_schreibend(ordner, tmp / "docs-bund-eigene")
        text = (ordner / "noten.ly").read_text()
        pruefe(r.returncode == 0 and 'g\'4\\2\\fr "8" g\'4\\1\\fr "3" a\'4\\1\\fr "5" b\'4' in text,
               "eine andere Griffweise (Saite 2 Bund 8) bleibt, die fehlende daneben wird ergänzt")
        # d) ein Haltebogen: nur der erste Ton trägt die Angabe
        halte = {"noten.ly": ('g\'1\\1\\fr "3" \\bar', 'g\'2\\1\\fr "3"~ g\'2 \\bar')}
        mit = kopie(tmp, "bund-halte-mit", halte)
        ohne = kopie(tmp, "bund-halte-ohne", halte)
        (ohne / "noten.ly").write_text(ohne_angaben((ohne / "noten.ly").read_text()))
        r = bauen_schreibend(ohne, tmp / "docs-bund-halte")
        pruefe(r.returncode == 0 and (ohne / "noten.ly").read_bytes() == (mit / "noten.ly").read_bytes(),
               "Haltebogen: nur der erste Ton bekommt die Angabe, vor dem Bogenzeichen")
        # e) eine falsche Angabe bricht ab – mit Stimme und Takt –, auch beim schreibenden Bau, und nichts wird geschrieben
        ordner = kopie(tmp, "bund-falsch", {"noten.ly": ('g\'4\\1\\fr "3" g\'4\\1\\fr "3" a\'4\\1\\fr "5"', 'g\'4\\1\\fr "3" g\'4\\1\\fr "4" a\'4')})
        vorher = (ordner / "noten.ly").read_bytes()
        r = bauen_schreibend(ordner, tmp / "docs-bund-falsch")
        pruefe(r.returncode != 0 and "Gitarre, Takt 1: Saite 1 Bund 4 passt nicht zum Ton" in r.stdout + r.stderr
               and (ordner / "noten.ly").read_bytes() == vorher,
               "falsche Angabe: Abbruch mit Stimme und Takt, noten.ly bleibt unverändert (auch die fehlende daneben)")
        # f) Angabe an einem Haltebogen-Ton oder sonst nicht unmittelbar am Ton: Abbruch statt stilles Überspringen
        ordner = kopie(tmp, "bund-stelle", {"noten.ly": ('g\'1\\1\\fr "3" \\bar', 'g\'2\\1\\fr "3"~ g\'2\\1\\fr "3" \\bar')})
        r = bauen_schreibend(ordner, tmp / "docs-bund-stelle")
        pruefe(r.returncode != 0 and "stehen unmittelbar hinter einem Ton" in r.stdout + r.stderr,
               "Angabe an der Fortsetzung eines Haltebogens: Abbruch")
        # g) --pruefen schreibt nichts und meldet fehlende Angaben als Fehler
        ordner = kopie(tmp, "bund-pruefen", {})
        ohne_text = ohne_angaben(original.decode()).encode()
        (ordner / "noten.ly").write_bytes(ohne_text)
        r = bauen(ordner, tmp / "docs-bund-pruefen", "--web")
        pruefe(r.returncode != 0 and "Bundangaben fehlen" in r.stdout + r.stderr and "Gitarre: 13 Noten ohne Bundangabe" in r.stdout + r.stderr
               and (ordner / "noten.ly").read_bytes() == ohne_text,
               "--pruefen: fehlende Angaben sind ein Fehler, noten.ly bleibt unverändert")
        # h) --alle schreibt nichts: eine Kopie des Werkzeugs mit eigener Wurzel, in der nur ein Stück ohne Angaben liegt
        wurzel = tmp / "wurzel-alle"
        shutil.copytree(WURZEL / "tools", wurzel / "tools", ignore=shutil.ignore_patterns("__pycache__"))
        (wurzel / "docs" / "js").mkdir(parents=True)
        shutil.copy(WURZEL / "docs" / "js" / "uebung.js", wurzel / "docs" / "js" / "uebung.js")
        shutil.copy(WURZEL / "besetzung.toml", wurzel / "besetzung.toml")
        shutil.copytree(STUECK, wurzel / "stueck-alle")
        (wurzel / "stueck-alle" / "noten.ly").write_bytes(ohne_text)
        r = subprocess.run([sys.executable, str(wurzel / "tools" / "lied.py"), "--alle", "--web", "--docs", str(tmp / "docs-bund-alle2")],
                           capture_output=True, text=True)
        pruefe(r.returncode != 0 and "Bundangaben fehlen" in r.stdout + r.stderr and (wurzel / "stueck-alle" / "noten.ly").read_bytes() == ohne_text,
               "--alle: fehlende Angaben sind ein Fehler, noten.ly bleibt unverändert")
        (wurzel / "stueck-alle" / "noten.ly").write_bytes(original)
        r = subprocess.run([sys.executable, str(wurzel / "tools" / "lied.py"), "--alle", "--web", "--docs", str(tmp / "docs-bund-alle2")],
                           capture_output=True, text=True)
        pruefe(r.returncode == 0 and (wurzel / "stueck-alle" / "noten.ly").read_bytes() == original and "geprüft: probestueck" in r.stdout,
               "--alle mit allen Angaben: baut, noten.ly bleibt unverändert")
        pruefe([e["id"] for e in json.loads((tmp / "docs-bund-alle2" / "songs" / "index.json").read_text())["stuecke"]] == ["probestueck"],
               "--alle schreibt die Liederliste aus den gebauten Stücken")

        print("Liederliste und Startseite (Konzept 4.3, 6.1)")
        pruefe([e["id"] for e in json.loads((docs / "songs" / "index.json").read_text())["stuecke"]] == ["probestueck"],
               "Liederliste im leeren Wegwerf-Ordner: nur das Probestück; ohne index.html dort keine Startseite")
        eintrag = json.loads((docs / "songs" / "index.json").read_text())["stuecke"][0]
        pruefe(eintrag["pdf"] == {"file": "noten/probestueck-notensatz.pdf", "pages": 3} and eintrag["year"] == 2026 and eintrag["order"] == 99
               and eintrag["key"] == "G-Dur" and eintrag["time"] == [4, 4] and eintrag["kurztitel"] == "Probestück"
               and [p["id"] for p in eintrag["parts"]] == ["gesang", "gitarre", "schuettelei"]
               and eintrag["parts"][0]["tile"] == {"icon": "🎤", "title": "Gesang", "sub": "Melodie"},
               "Eintrag: Titel, Jahr, Tonart, Taktart, Stimmen mit Kachel, PDF mit Seitenzahl")

        def mit_seite(name):
            """Wegwerf-Ordner mit der echten Startseite und der Liste von Stille Nacht – dort kommt das Probestück dazu."""
            z = tmp / name
            (z / "songs").mkdir(parents=True)
            for datei in ("index.html", "songs/index.json", "songs/stille-nacht.json"):
                shutil.copy(WURZEL / "docs" / datei, z / datei)
            return z

        def bloecke(z):
            return re.findall(r'<section class="song" id="([^"]+)"', (z / "index.html").read_text())

        z = mit_seite("docs-liste")
        r = bauen_schreibend(STUECK, z)
        pruefe(r.returncode == 0, "Probestück in den Ordner mit Startseite und Liste von Stille Nacht")
        liste = json.loads((z / "songs" / "index.json").read_text())["stuecke"]
        pruefe([e["id"] for e in liste] == ["stille-nacht", "probestueck"], "Liederliste: Stille Nacht (Reihenfolge 1), dann Probestück (99)")
        seite = (z / "index.html").read_text()
        pruefe(bloecke(z) == ["stille-nacht", "probestueck"], "Startseite: zwei Blöcke in der Reihenfolge der Liste")
        pruefe('data-kurztitel="Probestück"' in seite and "<h2>Probestück</h2>" in seite and "zum Ausdrucken (PDF, 3 Seiten)" in seite
               and "<li>1 Partitur · 2 Gitarre · 3 Schüttelei-Bildkarte</li>" in seite and "<b>Gesang</b><small>Melodie</small>" in seite,
               "Block des Probestücks: Kurztitel, Titel ohne Jahr (gleiches Jahr), PDF mit Seitenzahl, Seitenliste, Kachel")
        pruefe("Frühere Jahre" not in seite, "gleiches Jahr: kein Aufklapper „Frühere Jahre“")
        pruefe(seite.count("<!-- stuecke:anfang") == 1 and seite.count("<!-- stuecke:ende -->") == 1 and "Gesangstrainer öffnen" in seite,
               "Markierungen einmal, der Rest der Seite bleibt")
        r = bauen_schreibend(STUECK, z)
        pruefe(r.returncode == 0 and (z / "index.html").read_text() == seite, "ein zweiter Bau ändert die Startseite nicht")

        ordner = kopie(tmp, "alt-2025", {"lied.toml": ('jahr = 2026', 'jahr = 2025')})
        z = mit_seite("docs-liste-alt")
        r = bauen_schreibend(ordner, z)
        seite = (z / "index.html").read_text()
        pruefe(r.returncode == 0 and bloecke(z) == ["stille-nacht", "probestueck"]
               and re.search(r'<details class="pdf-liste fruehere">\s*<summary>Frühere Jahre</summary>\s*<section class="song" id="probestueck"', seite)
               and "<h2>Probestück (2025)</h2>" in seite and "<h2>Stille Nacht, heilige Nacht</h2>" in seite,
               "älteres Jahr: eingeklappt unter „Frühere Jahre“, Jahr hinter dem Titel, das neueste Jahr offen und ohne Jahr")
        pruefe([e["id"] for e in json.loads((z / "songs" / "index.json").read_text())["stuecke"]] == ["stille-nacht", "probestueck"],
               "Liederliste: neuestes Jahr zuerst, auch wenn die Reihenfolge-Zahl größer ist")

        ordner2 = kopie(tmp, "zweites-jahr", {"lied.toml": ('kennung = "probestueck"', 'kennung = "probestueck-2025"')})
        (ordner2 / "lied.toml").write_text((ordner2 / "lied.toml").read_text().replace("jahr = 2026", "jahr = 2025"))
        r = bauen_schreibend(ordner2, z)
        seite = (z / "index.html").read_text()
        pruefe(r.returncode == 0 and bloecke(z) == ["stille-nacht", "probestueck", "probestueck-2025"], "zwei Stücke desselben Titels in einem Jahr: beide Blöcke")
        r = bauen_schreibend(STUECK, z)   # jetzt zweimal „Probestück“, 2026 und 2025
        seite = (z / "index.html").read_text()
        pruefe(r.returncode == 0 and "<h2>Probestück (2026)</h2>" in seite and "<h2>Probestück (2025)</h2>" in seite,
               "derselbe Titel in zwei Jahren: das Jahr steht in beiden Überschriften")

        z = mit_seite("docs-ohne-marke")
        text = (z / "index.html").read_text().replace("<!-- stuecke:ende -->", "")
        (z / "index.html").write_text(text)
        r = bauen_schreibend(STUECK, z)
        pruefe(r.returncode != 0 and "Markierungen" in r.stdout + r.stderr and (z / "index.html").read_text() == text,
               "Abbruch ohne Markierungen in index.html, die Seite bleibt unverändert")

        ohne_kachel = kopie(tmp, "ohne-kachel", {"lied.toml": ('symbol = "🎤"\n', "")})
        r = bauen(ohne_kachel, tmp / "docs-ohne-kachel", "--web")
        pruefe(r.returncode != 0 and "`symbol` fehlt" in r.stdout + r.stderr, "Abbruch: eine Stimme ohne Kachel")
        ohne_seiten = kopie(tmp, "ohne-seiten", {"lied.toml": ('seiten = ["1 Partitur · 2 Gitarre · 3 Schüttelei-Bildkarte"]\n', "")})
        r = bauen(ohne_seiten, tmp / "docs-ohne-seiten", "--web")
        pruefe(r.returncode != 0 and "`seiten` fehlt" in r.stdout + r.stderr, "Abbruch: Seitenliste fehlt")

        print("Abbrüche (Konzept 4.1)")
        bricht_ab(tmp, "ohne-tempo", {"noten.ly": ('\\tempo "Munter" 4 = 96', '\\tempo "Munter"')}, "kein Tempo gefunden")
        bricht_ab(tmp, "tempowechsel", {"noten.ly": ("g'4 g'4 a'4 b'4 |", "g'4 \\tempo 4 = 80 g'4 a'4 b'4 |")}, "Tempo wechselt")
        bricht_ab(tmp, "taktwechsel", {"noten.ly": ("g'4 g'4 a'4 b'4 |", "\\time 3/4 g'4 g'4 a'4 |")}, "Taktartwechsel")
        bricht_ab(tmp, "taktart", {"noten.ly": ("\\time 4/4", "\\time 5/4")}, "keine Schlagregel")
        bricht_ab(tmp, "wiederholung", {"noten.ly": ('g\'1 \\bar "|." }', 'g\'1 \\bar ":|." }')}, "Wiederholungszeichen")
        bricht_ab(tmp, "silben", {"noten.ly": ("zu -- sam -- men", "zu -- sam")}, "Silbenzahl passt nicht")
        bricht_ab(tmp, "bund", {"noten.ly": ('g\'4\\1\\fr "3" g\'4\\1\\fr "3" a\'4\\1\\fr "5"', 'g\'4\\1\\fr "3" g\'4\\1\\fr "4" a\'4\\1\\fr "5"')},
                  "Gitarre, Takt 1: Saite 1 Bund 4 passt nicht")
        bricht_ab(tmp, "blatt-ohne-kennung", {"notensatz.ly": (' vkblatt = "gitarre"', "")}, "ein Blatt hat keine Kennung")
        bricht_ab(tmp, "blatt-doppelt", {"viewer.ly": ('vkblatt = "ueb-gesang"', 'vkblatt = "gitarre"')}, "kommt zweimal vor")
        bricht_ab(tmp, "blatt-unbekannt", {"viewer.ly": ('vkblatt = "ueb-gesang"', 'vkblatt = "ueb-neu"')}, "steht nicht in lied.toml")
        bricht_ab(tmp, "karte-luecke", {"lied.toml": ("zeilen = [[1, 2], [3, 4]]", "zeilen = [[1, 2]]")}, "liegt in keiner Kartenzeile")
        for name in ("index", "tempo", "spuren2", "aufnMetro", "anfangston", "frei", "bereich", "sheet", "zoom", "folgen"):
            ordner = kopie(tmp, f"kennung-{name}", {"lied.toml": ('kennung = "probestueck"', f'kennung = "{name}"')})
            r = bauen(ordner, tmp / f"docs-k-{name}", "--web")
            # „aufnMetro“ scheitert schon an der Schreibweise (nur Kleinbuchstaben), die übrigen an der Sperrliste
            pruefe(r.returncode != 0 and ("vergeben" in r.stderr + r.stdout or "klein geschrieben" in r.stderr + r.stdout),
                   f"gesperrte Kennung „{name}“")
        # Seitenliste gegen die Seitenzahl des PDFs (nur beim vollen Bau)
        ordner = kopie(tmp, "seitenliste", {"lied.toml": ("1 Partitur · 2 Gitarre · 3 Schüttelei-Bildkarte", "1 Partitur · 2 Gitarre")})
        r = bauen(ordner, tmp / "docs-seitenliste")
        pruefe(r.returncode != 0 and "das PDF hat 3 Seiten" in r.stderr + r.stdout, "Abbruch: Seitenliste passt nicht zur Seitenzahl des PDFs")

    if fehler:
        sys.exit(f"{len(fehler)} Prüfung(en) fehlgeschlagen")
    print("Probestück: alles ok")


if __name__ == "__main__":
    main()
