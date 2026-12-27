#!/usr/bin/env python3
"""Baut das Probestück (tests/probestueck/) mit tools/lied.py in einen Wegwerf-Ordner und prüft das Ergebnis.

Das Probestück ist 4/4 mit Viertel-Auftakt und hat Gesang, Gitarre und Schüttelei – ohne Klavier und E-Bass. Es
erscheint nie auf der Seite. Weil der Bau LilyPond braucht, läuft das nicht in `node --test`, sondern bei jedem Umbau
am Werkzeug und in jedem Lauf des Agenten `pruefer`:

  uv run --with lilypond --with pypdf python tests/probestueck.py 2>&1 | cat

Dazu ein zweites Probestück ohne Gesang (`tests/probestueck-instrumental/`: zwei Gitarren, Lage, Finger 0–4 und Halb-Barré
ohne \\N\\fr-Angaben, Teile „Takt a–b“; E-7 und E-8 des Konzepts geschuetzte-stuecke.md).

Geprüft wird: Taktart, Auftakt, Tempo und Tonart aus den Quellen, Rolle je Stimme, Blätter mit Kennung, die erzeugte
Schüttelei-Karte (Zellen, Eier, Ersatz, „…“, Auftakt, Warnung, Abbrüche; dazu die Node-Tests über alle Stücke gegen das
Probestück), PDF,
das Löschen nur genau passender Blätter, die Abbrüche des Baus (nach Konzept 4.1), die Bundangaben (Konzept 4.4: der Bau
ergänzt fehlende zeichengenau, lässt vorhandene in Ruhe, bricht bei einer falschen ab; --pruefen und --alle schreiben
nichts) und – mit Node – dass bei „im Tempo“ das Metronom für Sänger den Takt gibt und Einzählen und Taktgitter zum
Auftakt passen.

Dazu das geschützte Probestück (Konzept geschuetzte-stuecke.md, Stufe 1): dasselbe Stück mit `geschuetzt = true` und einem
Probe-Passwort (nicht das der Combo), gebaut in einen Wegwerf-Ordner: alles verschlüsselt (`.enc`), nichts offen daneben,
entschlüsselt gleich der offenen Fassung, ein zweiter Bau ändert keine Datei, ohne geheim.toml bricht der Bau ab (und gibt das
Passwort nie aus), `--alle` ohne privates Repo lässt geschützte Einträge stehen – und die Node-Tests (auch der Leck-Test
`tests/geschuetzt.test.mjs`) laufen gegen das Ergebnis.

Dazu ein drittes Probestück mit Mundharmonika (`tests/probestueck-mundharmonika/`: 4/4 mit Viertel-Auftakt, Gesang und Mundharmonika,
Lochangaben gegen die Belegung aus besetzung.toml, Haltebogen über den Taktstrich, Pause, `leichte_takte`): das Blatt ist die erzeugte
Lochzeile (SVG mit Zeitmarken, PDF-Seite), und der Bau bricht ab bei einem Ton ohne Bending, einer falschen oder fehlenden Lochangabe,
einem Akkord und fehlerhaften `leichte_takte`.

Aufruf mit dem Paket `cryptography`:
  uv run --with lilypond --with pypdf --with cryptography python tests/probestueck.py 2>&1 | cat
"""
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile

WURZEL = pathlib.Path(__file__).resolve().parent.parent
STUECK = WURZEL / "tests" / "probestueck"
OHNE_GESANG = WURZEL / "tests" / "probestueck-instrumental"   # zwei Gitarren, ohne Gesang, Lage und Finger (E-7, E-8)
HARFE = WURZEL / "tests" / "probestueck-mundharmonika"        # Gesang und Mundharmonika: Lochzeile, Haltebogen, Pause, leichte Takte
LIED = WURZEL / "tools" / "lied.py"
PROBE_PASSWORT = "Probe-Passwort-nur-fuer-Tests"     # nicht das der Combo (das steht im privaten Repo)
os.environ.pop("VK_NUR", None)                       # die Testläufe hier prüfen ihr eigenes Probestück, nie nur ein fremdes
fehler = []
sys.path.insert(0, str(WURZEL / "tools"))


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


ZELLE = re.compile(r'<div class="cell"><div class="top">(.*?)</div><div class="([^"]*)">([^<]*)</div></div>')


def karte_lesen(pfad):
    """Die erzeugte Karte: ([[(Text, hat_Ei)] je Zeile], Satz mit den Zahlen)."""
    html = pathlib.Path(pfad).read_text()
    zeilen = []
    for chunk in html.split('<div class="row">')[1:]:
        zeilen.append([(z[2], '<svg class="egg"' in z[0]) for z in ZELLE.findall(chunk) if "stop" not in z[1].split()])
    satz = re.search(r'<div class="end">(.*?)</div>', html, re.S)
    return zeilen, satz.group(1) if satz else ""


def bricht_ab(tmp, name, aenderung, meldung, *schalter):
    ordner = kopie(tmp, name, aenderung)
    r = bauen(ordner, tmp / f"docs-{name}", "--web", *schalter)
    pruefe(r.returncode != 0 and meldung in (r.stdout + r.stderr), f"Abbruch: {name} -> „{meldung}“")
    if r.returncode == 0 or meldung not in r.stdout + r.stderr:
        print("   stdout/stderr:", (r.stdout + r.stderr)[-600:])


def lesen_aller(ordner):
    """{relativer Pfad: Bytes} aller Dateien unter ordner."""
    return {str(p.relative_to(ordner)): p.read_bytes() for p in sorted(pathlib.Path(ordner).rglob("*")) if p.is_file()}


def geschuetzt(tmp, docs, mit_seite, bauen_schreibend):
    """Das geschützte Probestück (Konzept geschuetzte-stuecke.md, Stufe 1)."""
    import importlib.util
    import schutz
    print("Geschütztes Probestück (Konzept geschuetzte-stuecke.md, Stufe 1)")
    aend = {"lied.toml": ("jahr = 2026", 'jahr = 2026\ngeschuetzt = true\narrangeur = "Erika Beispiel"\n'
                                       'arrangeur_link = "https://example.org/beispiel"')}
    ordner = kopie(tmp, "geschuetzt", aend)
    (tmp / "geheim.toml").write_text(f'passwort = "{PROBE_PASSWORT}"\n')        # im Elternordner gesucht, wie im privaten Repo
    g = tmp / "docs-g"
    r = bauen(ordner, g)
    pruefe(r.returncode == 0, "Bau des geschützten Probestücks (voll, mit PDF) gelingt")
    if r.returncode != 0:
        print(r.stdout[-800:], r.stderr[-800:])
        return
    pruefe(PROBE_PASSWORT not in r.stdout + r.stderr, "das Passwort steht nirgends in der Ausgabe des Baus")
    dateien = sorted(lesen_aller(g))
    pruefe(dateien == ["noten/probestueck-notensatz.pdf.enc", "songs/index.json", "songs/probestueck.json.enc",
                       "viewer/probestueck-schuettelei.html.enc", "viewer/svg/probestueck-1.svg.enc",
                       "viewer/svg/probestueck-2.svg.enc", "viewer/svg/probestueck-3.svg.enc"],
           f"nur verschlüsselte Dateien (und die Liederliste) in docs: {dateien}")
    alle = lesen_aller(g)
    pruefe(all(b[:4] == b"VKE1" for k, b in alle.items() if k.endswith(".enc")), "jede Datei beginnt mit der Kennung VKE1")
    # entschlüsselt (Python) = die offene Fassung desselben Baus; PDF und SVG sind also gleich, nur verpackt
    entschl = {k[:-4]: schutz.entschluesseln(b, PROBE_PASSWORT) for k, b in alle.items() if k.endswith(".enc")}
    ref = tmp / "ref" / "geschuetzt"                  # offene Fassung desselben Stücks, im Ordner gleichen Namens (steht in der Karte)
    shutil.copytree(STUECK, ref)
    pruefe(bauen(ref, tmp / "docs-ref").returncode == 0, "Vergleich: dasselbe Stück offen gebaut")
    offen = lesen_aller(tmp / "docs-ref")
    gleich = all(entschl[k] == offen[k] for k in entschl if k != "songs/probestueck.json")
    pruefe(gleich, "entschlüsselt sind Blätter, Karte und PDF gleich der offenen Fassung")
    sg = json.loads(entschl["songs/probestueck.json"])
    so = json.loads(offen["songs/probestueck.json"])
    for b in sg["sheets"]:
        b.update({k: v[:-4] if isinstance(v, str) else [x[:-4] for x in v] for k, v in b.items() if k in ("html", "pages")})
    pruefe(sg == so, "entschlüsselt ist das JSON gleich der offenen Fassung (Blattnamen ohne .enc)")
    pruefe(all(n.endswith(".enc") for b in json.loads(entschl["songs/probestueck.json"])["sheets"] for n in (b.get("pages") or [b["html"]])),
           "im JSON heißen Blätter und Karte .enc")
    e = json.loads(alle["songs/index.json"])["stuecke"][0]
    pruefe(e["protected"] is True and e["pdf"]["file"] == "noten/probestueck-notensatz.pdf.enc" and e["pdf"]["pages"] == 3
           and e["arranger"] == {"name": "Erika Beispiel", "url": "https://example.org/beispiel"},
           f"Eintrag der Liste: protected, PDF .enc, Arrangeur mit Link – {e}")
    pruefe(b"Gesang" in alle["songs/index.json"] and b"notes" not in alle["songs/index.json"], "die Liste nennt die Kacheln, keine Noten")

    # Ein zweiter Bau ändert nichts (keine neuen Bytes, keine neue Änderungszeit); ein Bau in einen frischen Ordner ergibt dieselben Bytes
    verschluesselt = [k for k in alle if k.endswith(".enc")]
    vorher = {k: (g / k).stat().st_mtime_ns for k in verschluesselt}
    r2 = bauen(ordner, g)
    pruefe(r2.returncode == 0 and lesen_aller(g) == alle and {k: (g / k).stat().st_mtime_ns for k in verschluesselt} == vorher,
           "zweiter Bau ohne Änderung: alle Dateien unverändert (auch die Änderungszeit)")
    r3 = bauen(ordner, tmp / "docs-g2")
    pruefe(r3.returncode == 0 and lesen_aller(tmp / "docs-g2") == alle, "Bau in einen frischen Ordner: dieselben Bytes (bestimmt, kein Zufall)")

    # Wechsel offen <-> geschützt räumt die jeweils andere Fassung weg
    wechsel = tmp / "docs-wechsel"
    shutil.copytree(g, wechsel)
    r4 = bauen(kopie(tmp, "offen-wieder", {}), wechsel)
    nun = sorted(lesen_aller(wechsel))
    pruefe(r4.returncode == 0 and not any(k.endswith(".enc") for k in nun) and "noten/probestueck-notensatz.pdf" in nun,
           f"wird das Stück wieder offen gebaut, verschwinden die .enc-Dateien – {nun}")
    r5 = bauen(ordner, wechsel)
    pruefe(r5.returncode == 0 and sorted(lesen_aller(wechsel)) == sorted(alle), "und umgekehrt: geschützt gebaut, verschwindet die offene Fassung")

    # Passwort: nicht gefunden / leer / ausdrücklich angegeben
    with tempfile.TemporaryDirectory() as t2:
        solo = pathlib.Path(t2)
        shutil.copytree(ordner, solo / "stueck")
        r = bauen(solo / "stueck", solo / "docs", "--web")
        pruefe(r.returncode != 0 and "geheim.toml nicht gefunden" in r.stdout + r.stderr, "ohne geheim.toml: Abbruch mit klarer Meldung")
        (solo / "leer.toml").write_text('passwort = ""\n')
        r = bauen(solo / "stueck", solo / "docs", "--web", "--geheim", str(solo / "leer.toml"))
        pruefe(r.returncode != 0 and "`passwort` fehlt oder ist leer" in r.stdout + r.stderr, "leeres Passwort: Abbruch")
        r = bauen(solo / "stueck", solo / "docs", "--web", "--geheim", str(tmp / "geheim.toml"))
        pruefe(r.returncode == 0 and (solo / "docs" / "songs" / "probestueck.json.enc").is_file(), "--geheim <Datei> gibt das Passwort ausdrücklich an")
        pruefe(not (solo / "docs" / "songs" / "probestueck.json").exists(), "ohne Passwort entsteht keine offene Notiz des Stücks")

    # Startseite: 🔒 auf den Kacheln, Satz mit Link, PDF verschlüsselt
    z = mit_seite("docs-geschuetzt-liste")
    r = bauen_schreibend(ordner, z)
    seite = (z / "index.html").read_text()
    block = seite[seite.index('id="probestueck"'):]
    pruefe(r.returncode == 0 and block.count("🔒") == 3 and " data-geschuetzt>" in block and 'id="stille-nacht"' in seite
           and seite[seite.index('id="stille-nacht"'):seite.index('id="probestueck"')].count("🔒") == 0,
           "Startseite: 🔒 auf den drei Kacheln des geschützten Stücks, keines bei Stille Nacht")
    pruefe('Satz: <a href="https://example.org/beispiel" target="_blank" rel="noopener">Erika Beispiel</a>' in block,
           "Startseite: Arrangeur mit Link in der Metazeile")
    pruefe('href="noten/probestueck-notensatz.pdf.enc" data-geschuetzt data-name="probestueck-notensatz.pdf"' in block,
           "Startseite: PDF-Link auf die verschlüsselte Datei, vom Skript zu öffnen")
    r = bauen_schreibend(ordner, z)
    pruefe(r.returncode == 0 and (z / "index.html").read_text() == seite, "ein zweiter Bau ändert die Startseite nicht")

    # --alle: ohne privates Repo bleiben geschützte Einträge und Dateien stehen; mit ihm werden sie mitgebaut
    wurzel = tmp / "wurzel-g"
    shutil.copytree(WURZEL / "tools", wurzel / "tools", ignore=shutil.ignore_patterns("__pycache__"))
    (wurzel / "docs" / "js").mkdir(parents=True)
    shutil.copy(WURZEL / "docs" / "js" / "uebung.js", wurzel / "docs" / "js" / "uebung.js")
    shutil.copy(WURZEL / "besetzung.toml", wurzel / "besetzung.toml")
    o_alle = kopie(tmp, "offen-alle", {"lied.toml": ('kennung = "probestueck"', 'kennung = "probe-offen"')})
    (o_alle / "lied.toml").write_text((o_alle / "lied.toml").read_text().replace('abzeichen = "🧪"', 'abzeichen = "🍀"'))   # ein anderes Motiv als das geschützte Probestück
    shutil.copytree(o_alle, wurzel / "stueck-offen")
    ziel = tmp / "docs-alle"
    shutil.copytree(g, ziel)
    vorher = {k: v for k, v in lesen_aller(ziel).items() if k != "songs/index.json"}
    alle_cmd = [sys.executable, str(wurzel / "tools" / "lied.py"), "--alle", "--web", "--docs", str(ziel)]
    r = subprocess.run(alle_cmd, capture_output=True, text=True)
    nach = lesen_aller(ziel)
    liste = json.loads(nach["songs/index.json"])["stuecke"]
    pruefe(r.returncode == 0 and "privates Repo nicht gefunden" in r.stdout and all(nach.get(k) == v for k, v in vorher.items())
           and sorted(e["id"] for e in liste) == ["probe-offen", "probestueck"] and [e for e in liste if e["id"] == "probestueck"][0]["protected"],
           "--alle ohne privates Repo: geschütztes Stück bleibt mit Eintrag und Dateien unverändert, das offene wird gebaut")
    privat = tmp / "vanillekipferl-combo-privat"           # neben der Wurzel (tmp/wurzel-g): so findet das Werkzeug es von selbst
    shutil.copytree(kopie(tmp, "privat-stueck", {"lied.toml": aend["lied.toml"], }), privat / "geschuetzt")        # derselbe Ordnername, er steht in der Karte
    (privat / "geheim.toml").write_text(f'passwort = "{PROBE_PASSWORT}"\n')
    ziel2 = tmp / "docs-alle2"
    r = subprocess.run([*alle_cmd[:-1], str(ziel2)], capture_output=True, text=True)
    nach2 = lesen_aller(ziel2)
    liste2 = json.loads(nach2["songs/index.json"])["stuecke"]
    pruefe(r.returncode == 0 and sorted(e["id"] for e in liste2) == ["probe-offen", "probestueck"]
           and {k: v for k, v in nach2.items() if k.endswith(".enc")} == {k: v for k, v in alle.items() if k.endswith(".enc") and not k.endswith("pdf.enc")},
           "--alle mit privatem Repo neben der Wurzel: das geschützte Stück wird mitgebaut, dieselben Bytes")
    pruefe(PROBE_PASSWORT not in r.stdout + r.stderr, "--alle gibt das Passwort nicht aus")

    # Versehen: ein geschütztes Stück unter der Wurzel des öffentlichen Repos – seine Quellen wären öffentlich; der Bau bricht ab
    shutil.copytree(ordner, wurzel / "versehentlich")
    r = subprocess.run([sys.executable, str(wurzel / "tools" / "lied.py"), str(wurzel / "versehentlich"), "--web", "--docs",
                        str(tmp / "docs-versehen"), "--geheim", str(tmp / "geheim.toml")], capture_output=True, text=True)
    pruefe(r.returncode != 0 and "gehört ins private Repo" in r.stdout + r.stderr and not (tmp / "docs-versehen").exists(),
           "ein geschütztes Stück unter der Wurzel des öffentlichen Repos: Abbruch, nichts geschrieben")
    shutil.rmtree(wurzel / "versehentlich")

    # E-9: ins öffentliche docs/ schreibt ein geschütztes Stück nur die CI des privaten Repos (Schalter --ci-veroeffentlichen)
    lied_w = str(wurzel / "tools" / "lied.py")
    ohne_ci = {k: v for k, v in os.environ.items() if k != "GITHUB_ACTIONS"}
    echte_docs = wurzel / "docs"
    shutil.copy(WURZEL / "docs" / "index.html", echte_docs / "index.html")      # die Startseite, in die der Bau die Blöcke schreibt
    r = subprocess.run([sys.executable, lied_w, str(ordner), "--pruefen", "--web", "--geheim", str(tmp / "geheim.toml")],
                       capture_output=True, text=True, env=ohne_ci)
    pruefe(r.returncode != 0 and "geschützte Stücke veröffentlicht die CI des privaten Repos" in r.stdout + r.stderr
           and "--docs <Scratch-Ordner>" in r.stdout + r.stderr and not (echte_docs / "songs").exists(),
           "geschütztes Stück ohne --docs und ohne Schalter: Abbruch mit klarer Meldung, nichts nach docs/ geschrieben")
    r = subprocess.run([sys.executable, lied_w, str(ordner), "--pruefen", "--web", "--ci-veroeffentlichen", "--geheim", str(tmp / "geheim.toml")],
                       capture_output=True, text=True, env=ohne_ci)
    pruefe(r.returncode != 0 and "GITHUB_ACTIONS" in r.stdout + r.stderr and not (echte_docs / "songs").exists(),
           "der Schalter gilt nur in der CI (GITHUB_ACTIONS=true), sonst Abbruch")
    r = subprocess.run([sys.executable, lied_w, "--alle", "--web"], capture_output=True, text=True, env=ohne_ci)
    liste_ohne = json.loads((echte_docs / "songs" / "index.json").read_text())["stuecke"] if (echte_docs / "songs" / "index.json").is_file() else []
    pruefe(r.returncode == 0 and "veröffentlicht die CI des privaten Repos" in r.stdout and [e["id"] for e in liste_ohne] == ["probe-offen"]
           and not list(echte_docs.rglob("*.enc")),
           "--alle ohne --docs und ohne Schalter: geschützte Stücke bleiben außen vor, das offene wird gebaut, nichts Verschlüsseltes entsteht")
    shutil.rmtree(echte_docs / "songs"); shutil.rmtree(echte_docs / "viewer", ignore_errors=True)
    in_ci = {**os.environ, "GITHUB_ACTIONS": "true"}
    r = subprocess.run([sys.executable, lied_w, str(ordner), "--pruefen", "--web", "--ci-veroeffentlichen", "--geheim", str(tmp / "geheim.toml")],
                       capture_output=True, text=True, env=in_ci)
    bytes_ci = {k: v for k, v in lesen_aller(echte_docs).items() if k.endswith(".enc")}
    pruefe(r.returncode == 0 and bytes_ci and bytes_ci == {k: v for k, v in alle.items() if k.endswith(".enc") and not k.endswith("pdf.enc")},
           "mit dem Schalter (in der CI) geht das geschützte Stück verschlüsselt ins docs/ der Wurzel – dieselben Bytes wie im Scratch-Ordner")
    pruefe(PROBE_PASSWORT not in r.stdout + r.stderr, "auch hier steht das Passwort nirgends in der Ausgabe")
    r = subprocess.run([sys.executable, lied_w, str(wurzel / "stueck-offen"), "--pruefen", "--web", "--ci-veroeffentlichen"],
                       capture_output=True, text=True, env=in_ci)
    pruefe(r.returncode != 0 and "nur für geschützte Stücke" in r.stdout + r.stderr, "der Schalter für ein offenes Stück: Abbruch")
    shutil.rmtree(echte_docs / "songs"); shutil.rmtree(echte_docs / "viewer", ignore_errors=True)
    (echte_docs / "index.html").unlink(missing_ok=True)

    # Das Format ist festgelegt: derselbe Klartext, dasselbe Passwort, dieselben Bytes wie die Probedatei des Browser-Tests
    spec = importlib.util.spec_from_file_location("erzeugen", WURZEL / "tests" / "schutz" / "erzeugen.py")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    pruefe(mod.erzeugen() == (WURZEL / "tests" / "schutz" / "probe.txt.enc").read_bytes(),
           "Format: tests/schutz/probe.txt.enc ist genau das, was tools/schutz.py heute schreibt")
    try:
        schutz.entschluesseln(alle["songs/probestueck.json.enc"], "falsch")
        pruefe(False, "falsches Passwort wird abgelehnt")
    except schutz.SchutzFehler:
        pruefe(True, "falsches Passwort wird abgelehnt")

    print("Node: Aufbau, Karte, künstliche Aufnahmen und der Leck-Test gegen das geschützte Probestück (mit Probe-Passwort)")
    umgebung = {**os.environ, "VK_DOCS": str(g), "VK_STUECKE": str(ordner), "VK_PASSWORT": PROBE_PASSWORT}
    r = subprocess.run(["node", "--test", "tests/stuecke.test.mjs", "tests/trainer.test.mjs", "tests/geschuetzt.test.mjs"], cwd=WURZEL,
                       capture_output=True, text=True, env=umgebung)
    pruefe(r.returncode == 0 and "✔ probestueck: mit dem Probe-Passwort lesbar" in r.stdout and "✔ probestueck: Tonhöhe: jeder Ton von Gesang" in r.stdout,
           "node --test (stuecke, trainer, geschuetzt) mit dem geschützten Probestück besteht – auch die Tests über den entschlüsselten Inhalt laufen")
    if r.returncode != 0:
        print((r.stdout + r.stderr)[-2500:])
    r = subprocess.run(["node", "--test", "tests/startseite.test.mjs", "tests/liste.test.mjs"], cwd=WURZEL, capture_output=True, text=True,
                       env={**umgebung, "VK_DOCS": str(z)})
    pruefe(r.returncode == 0, "node --test (startseite, liste) mit Startseite und Liste samt geschütztem Probestück besteht")
    if r.returncode != 0:
        print((r.stdout + r.stderr)[-2500:])
    # Der Leck-Test hat Zähne: eine offene Fassung neben der verschlüsselten, oder Klartext unter .enc, lässt ihn scheitern
    for name, aenderung in (("offene Karte daneben", lambda d: (d / "viewer" / "probestueck-schuettelei.html").write_bytes(entschl["viewer/probestueck-schuettelei.html"])),
                            ("Klartext statt Verschlüsselung", lambda d: (d / "viewer" / "svg" / "probestueck-1.svg.enc").write_bytes(entschl["viewer/svg/probestueck-1.svg"])),
                            ("Quelle in docs", lambda d: (d / "noten.ly").write_text("\\version \"2.24.0\"\n"))):
        leck = tmp / f"docs-leck-{len(name)}"
        shutil.copytree(g, leck)
        aenderung(leck)
        r = subprocess.run(["node", "--test", "tests/geschuetzt.test.mjs"], cwd=WURZEL, capture_output=True, text=True,
                           env={**umgebung, "VK_DOCS": str(leck)})
        pruefe(r.returncode != 0, f"Leck-Test schlägt an: {name}")

    # Die Proben aus den Noten: eine fremde offene Datei (das offene Blatt von Stille Nacht) ist sauber, solange kein Stück der
    # geschützten Noten darin steht – mit einem Stück aus der Mitte eines Blatts oder der ganzen Datendatei, so wie das Werkzeug
    # sie schreibt (als .json und in einer .js), wird der Test rot, und zwar über genau diese Meldung
    blatt = entschl["viewer/svg/probestueck-1.svg"].decode()
    noten = [m.start() for m in re.finditer(r'<g class="vk" [^>]*data-k="n"[^>]*>', blatt)]
    stueck_noten = blatt[noten[len(noten) // 2]:noten[len(noten) // 2 + 7]]
    fremd = (WURZEL / "docs" / "viewer" / "svg" / "stille-nacht-1.svg").read_text()
    daten = entschl["songs/probestueck.json"].decode()      # Byte für Byte, wie das Werkzeug sie schreibt
    for i, (name, datei, inhalt, rot) in enumerate((("fremdes Blatt ohne Noten des Stücks", "viewer/svg/stille-nacht-1.svg", fremd, False),
                                     ("nur Kopf und Stil des Blatts", "viewer/svg/anderes-1.svg", blatt[:400], False),
                                     ("Stück Noten im fremden Blatt", "viewer/svg/stille-nacht-1.svg", fremd + stueck_noten, True),
                                     ("ganze Datendatei unter fremdem Namen", "songs/anderes.json", daten, True),
                                     ("ganze Datendatei in einer .js", "viewer/anderes.js", f"export const daten = {daten};\n", True))):
        leck = tmp / f"docs-probe-{i}"
        shutil.copytree(g, leck)
        (leck / datei).parent.mkdir(parents=True, exist_ok=True)
        (leck / datei).write_text(inhalt)
        r = subprocess.run(["node", "--test", "tests/geschuetzt.test.mjs"], cwd=WURZEL, capture_output=True, text=True,
                           env={**umgebung, "VK_DOCS": str(leck)})
        meldet = "enthält Klartext aus probestueck" in r.stdout + r.stderr
        pruefe((r.returncode != 0 and meldet) if rot else (r.returncode == 0 and not meldet),
               f"Leck-Test {'schlägt mit „Klartext aus“ an' if rot else 'bleibt grün'}: {name}")


def schluss(tmp):
    """Die Länge des Stücks: bis zum Ende des letzten Tons oder der letzten Pause irgendeiner Stimme – nicht auf ganze
    Takte aufgerundet (ein verkürzter Schlusstakt bleibt kurz). Varianten des Probestücks (4/4, Viertel-Auftakt, vier
    Takte: voll endet es bei 4,25) und des Probestücks ohne Gesang (acht Takte)."""
    print("Länge des Stücks: Pause am Schluss, verkürzter Schlusstakt")
    gesang, gitarre, ei = "g'1 \\bar", 'g\'1\\1\\fr "3" \\bar', "c4-> r r2 \\bar"

    def variante(name, *aenderungen):
        """aenderungen: (alt, neu) in noten.ly. Liefert (Ergebnis, Song oder None, Ordner, Ziel)."""
        ordner = kopie(tmp, name, {})
        text = (ordner / "noten.ly").read_text()
        for alt, neu in aenderungen:
            assert alt in text, f"noten.ly: „{alt}“ nicht gefunden"
            text = text.replace(alt, neu, 1)
        (ordner / "noten.ly").write_text(text)
        docs = tmp / f"docs-{name}"
        r = bauen(ordner, docs, "--web")
        if r.returncode != 0:
            print("   stdout/stderr:", (r.stdout + r.stderr)[-600:])
        pfad = docs / "songs" / "probestueck.json"
        return r, json.loads(pfad.read_text()) if r.returncode == 0 else None, ordner, docs

    def ende(song, stimme):
        return max(n["t"] + n["d"] for n in next(p for p in song["parts"] if p["id"] == stimme)["notes"])

    r, song, ordner, docs = variante("schluss-pause", (gesang, "g'2. r4 \\bar"), (gitarre, 'g\'2.\\1\\fr "3" r4 \\bar'))
    pruefe(song is not None and song["length"] == 4.25 and ende(song, "gesang") == ende(song, "gitarre") == 4.0,
           f"Schlusspause: die Länge reicht bis zum Ende des letzten Takts (4,25), nicht nur bis zum letzten Ton (4,0) – {song and song['length']}")
    if song:
        r = subprocess.run(["node", "--test", "tests/stuecke.test.mjs", "tests/kurs.test.mjs", "tests/trainer.test.mjs"], cwd=WURZEL,
                           capture_output=True, text=True, env={**os.environ, "VK_DOCS": str(docs), "VK_STUECKE": str(ordner)})
        pruefe(r.returncode == 0, "node --test (stuecke, kurs, trainer) mit Schlusspause besteht: Teile liegen im Stück")
        if r.returncode != 0:
            print((r.stdout + r.stderr)[-2500:])
    _, song, _, _ = variante("schluss-kurz", (gesang, "g'2. \\bar"), (gitarre, 'g\'2.\\1\\fr "3" \\bar'), (ei, "c4-> r r \\bar"))
    pruefe(song is not None and song["length"] == 4.0, f"verkürzter Schlusstakt (Gegenstück zum Auftakt): bleibt kurz – {song and song['length']}")
    _, song, _, _ = variante("schluss-kurz-pause", (gesang, "g'2 r4 \\bar"), (gitarre, 'g\'2\\1\\fr "3" r4 \\bar'), (ei, "c4-> r r4 \\bar"))
    pruefe(song is not None and song["length"] == 4.0 and ende(song, "gesang") == 3.75,
           f"verkürzter Schlusstakt mit Pause: bis zum Ende der Pause, nicht auf den ganzen Takt aufgerundet – {song and song['length']}")
    _, song, _, _ = variante("schluss-eine-stimme", (gesang, "g'2. \\bar"), (gitarre, 'g\'2.\\1\\fr "3" s4 \\bar'), (ei, "c4-> r r \\bar"))
    pruefe(song is not None and song["length"] == 4.25, f"unsichtbare Pause (s) in nur einer Stimme zählt auch – {song and song['length']}")

    # ein ganzer Takt Pause am Schluss (R1): er gehört zum Stück, also muss ein Teil ihn nennen
    ordner = tmp / "schluss-takt"
    shutil.copytree(OHNE_GESANG, ordner)
    text = (ordner / "noten.ly").read_text()
    for alt, neu in (("d'1-2 \\bar", "d'1-2 | R1 \\bar"), ("d1 \\bar", "d1 | R1 \\bar")):
        assert alt in text, f"noten.ly (ohne Gesang): „{alt}“ nicht gefunden"
        text = text.replace(alt, neu, 1)
    (ordner / "noten.ly").write_text(text)
    r = bauen(ordner, tmp / "docs-schluss-takt-a", "--web")
    pruefe(r.returncode != 0 and "lässt Takt 9 aus" in r.stdout + r.stderr, "ganztaktige Pause am Schluss: `teile` muss den Takt nennen")
    lied = (ordner / "lied.toml").read_text()
    assert "[5, 8]" in lied
    (ordner / "lied.toml").write_text(lied.replace("[5, 8]", "[5, 9]"))
    docs = tmp / "docs-schluss-takt"
    r = bauen(ordner, docs, "--web")
    pfad = docs / "songs" / "probestueck-ohne-gesang.json"
    laenge = json.loads(pfad.read_text())["length"] if r.returncode == 0 else None
    pruefe(laenge == 9.0, f"ganztaktige Pause am Schluss (R1): die Länge zählt sie mit – {laenge}")


def mundharmonika(tmp):
    """Stück mit Mundharmonika (Konzept mundharmonika-stimme.md): die Lochzeile als Blatt, Lochangaben gegen die Belegung."""
    print("Stück mit Mundharmonika: Lochzeile, Lochangaben, leichte Takte")
    docs = tmp / "docs-mundharmonika"
    original = {d: (HARFE / d).read_bytes() for d in ("noten.ly", "lied.toml")}
    r = subprocess.run([sys.executable, str(LIED), str(HARFE), "--docs", str(docs)], capture_output=True, text=True)
    pruefe(r.returncode == 0, "Bau mit Mundharmonika (schreibend, mit PDF) gelingt")
    if r.returncode != 0:
        print(r.stdout, r.stderr)
        sys.exit("Bau des Probestücks mit Mundharmonika ist fehlgeschlagen")
    pruefe(all((HARFE / d).read_bytes() == t for d, t in original.items()) and "Bundangaben" not in r.stdout,
           "der Bau schreibt nichts in noten.ly und lied.toml (die Lochangaben stehen von Hand in den Noten)")
    song = json.loads((docs / "songs" / "probe-mundharmonika.json").read_text())
    parts = {p["id"]: p for p in song["parts"]}
    pruefe(list(parts) == ["gesang", "mundharmonika"] and parts["mundharmonika"]["kind"] == "harmonica", "Stimmen: Gesang und Mundharmonika")
    harfe = parts["mundharmonika"]
    pruefe([n["hole"] for n in harfe["notes"]] == [5, 6, 6, -6, 6, 7, 8, 7, -8, 7, -7, 7],
           "Löcher je Ton (negativ = ziehen), der Haltebogen über den Taktstrich ist ein Ton")
    pruefe([round(n["d"], 3) for n in harfe["notes"]] == [0.25, 0.25, 0.25, 0.25, 0.25, 0.5, 0.25, 0.5, 0.25, 0.25, 0.25, 0.5],
           "Dauern: Auftakt, Haltebogen zusammengezogen (Viertel + Viertel = 0,5), die Schlusspause ist kein Ton")
    pruefe([n["m"] for n in harfe["notes"]] == [76, 79, 79, 81, 79, 84, 88, 84, 86, 84, 83, 84]
           and harfe["range"] == [60, 96] and [h["n"] for h in harfe["holes"]] == list(range(1, 11)),
           "Töne in Klanghöhe, Suchbereich c' bis c'''' und die Belegung (zehn Löcher) im JSON")
    pruefe([n["syl"] for n in harfe["notes"]][:3] == ["Wir", "sin-", "gen"] and len(harfe["notes"]) == len(parts["gesang"]["notes"]),
           "die Silben des Liedtexts stehen auch an den Tönen der Mundharmonika")
    pruefe(song["pickup"] == 0.25 and song["length"] == 4.25, "Auftakt und Länge aus den Noten, die halbe Pause am Schluss zählt mit")
    blatt = [b for b in song["sheets"] if b.get("parts") == ["mundharmonika"]]
    pruefe(len(blatt) == 1 and blatt[0].get("print") is True and [b["id"] for b in song["sheets"]] == ["partitur", "ueb-gesang", "mundharmonika"],
           "Blätter: Partitur, Übungsblatt Gesang und die erzeugte Lochzeile (ohne [[blatt]] in lied.toml)")
    svg = (docs / "viewer" / blatt[0]["pages"][0]).read_text()
    zahlen = re.findall(r'<g class="vk" data-t="([\d.]+)"[^>]*data-k="n"[^>]*><text[^>]*>([^<]*)</text>', svg)
    pruefe([z[1] for z in zahlen] == ["5", "6", "6", "\u22126", "6", "7", "8", "7", "\u22128", "7", "\u22127", "7"]
           and float(zahlen[0][0]) == 0.0, f"Lochzeile: zwölf Zahlen mit echtem Minuszeichen, die erste zur Zeit 0 (Auftakt) – {[z[1] for z in zahlen]}")
    pruefe('data-k="r"' in svg and svg.count('fill-opacity="0.13"') == 2 and not re.search(r'(fill|stroke)="(?!currentColor|none)', svg),
           "Lochzeile: die Pause eigens markiert, genau zwei Takte grau (2 und 4), keine Farben (schwarz-weiß druckbar)")
    pruefe(len(re.findall(r'text-anchor="end"[^>]*>,</text>', svg)) == 1 and "Komma über dem Taktstrich" in svg and "Probehinweis im Kopf." in svg,
           "Lochzeile: ein Atemzeichen (nach Takt 2), Legende dazu und der Satz aus `lochzeile_hinweis` im Kopf")
    schmal = (docs / "viewer" / blatt[0]["pagesNarrow"][0]).read_text()
    pruefe(len(blatt[0]["pagesNarrow"]) == 1 and len(set(re.findall(r'data-sys="([\d.]+)"', schmal))) == 5
           and len(set(re.findall(r'data-sys="([\d.]+)"', svg))) == 4
           and blatt[0]["lines"] == [[0.0, 1.25], [1.25, 2.25], [2.25, 3.25], [3.25, 4.25]],
           "schmale Fassung fürs Handy: ein Takt je Zeile (auch der Auftakt), `lines` aus der breiten Fassung, die letzte endet mit dem Stück")
    from pypdf import PdfReader
    pdf = PdfReader(str(docs / "noten" / "probe-mundharmonika-notensatz.pdf"))
    seite2 = pdf.pages[1].extract_text() if len(pdf.pages) > 1 else ""
    pruefe(len(pdf.pages) == 2 and "Lochzeile" in seite2 and "\u22126" in seite2, "PDF: zwei Seiten, die zweite ist die Lochzeile")
    eintrag = json.loads((docs / "songs" / "index.json").read_text())["stuecke"][0]
    pruefe([p["id"] for p in eintrag["parts"]] == ["gesang", "mundharmonika"]
           and eintrag["parts"][1]["tile"]["title"] == "Mundharmonika" and eintrag["parts"][1]["tile"]["sub"] == "Lochzeile"
           and eintrag["pdf"]["pages"] == 2, "Liederliste: Kachel „Mundharmonika“ (Lochzeile), PDF mit 2 Seiten")

    print("Node: die Tests über alle Stücke gegen das Stück mit Mundharmonika (Aufbau, künstliche Aufnahmen)")
    r = subprocess.run(["node", "--test", "tests/stuecke.test.mjs", "tests/trainer.test.mjs"], cwd=WURZEL, capture_output=True, text=True,
                       env={**os.environ, "VK_DOCS": str(docs), "VK_STUECKE": str(HARFE)})
    pruefe(r.returncode == 0, "node --test (stuecke, trainer) mit dem Stück mit Mundharmonika besteht")
    if r.returncode != 0:
        print((r.stdout + r.stderr)[-2500:])

    def meldet(name, aenderung, meldung):
        ziel = tmp / name
        shutil.copytree(HARFE, ziel)
        for datei, (alt, neu) in aenderung.items():
            text = (ziel / datei).read_text()
            assert alt in text, f"{datei}: „{alt}“ nicht gefunden"
            (ziel / datei).write_text(text.replace(alt, neu, 1))
        r = bauen(ziel, tmp / f"docs-{name}", "--web")
        pruefe(r.returncode != 0 and meldung in r.stdout + r.stderr, f"Abbruch: {name} -> „{meldung}“")
        if r.returncode == 0 or meldung not in r.stdout + r.stderr:
            print("   stdout/stderr:", (r.stdout + r.stderr)[-600:])

    meldet("mh-ohne-bending", {"noten.ly": ('e\'\'4\\loch "5"', 'es\'\'4\\loch "5"')}, "ohne Bending nicht spielbar")
    meldet("mh-loch-falsch", {"noten.ly": ('e\'\'4\\loch "5"', 'e\'\'4\\loch "6"')}, "ergibt nicht den Ton")
    meldet("mh-loch-fehlt", {"noten.ly": ('b\'\'4\\loch "-7"', "b''4")}, "die Lochangabe fehlt")
    meldet("mh-akkord", {"noten.ly": ('a\'\'4\\loch "-6"', '<a\'\' c\'\'\'>4\\loch "-6"'),
                         "lied.toml": ('variable = "harp"', 'variable = "harp"\nsilben = false')}, "zwei Töne zugleich")
    meldet("mh-leichte-zu-gross", {"lied.toml": ("leichte_takte = [2, 4]", "leichte_takte = [2, 9]")}, "nennt Takt 9")
    meldet("mh-leichte-null", {"lied.toml": ("leichte_takte = [2, 4]", "leichte_takte = [0, 4]")}, "ganzen Taktnummern ab 1")
    meldet("mh-atem-zu-gross", {"lied.toml": ("atem_nach = [2]", "atem_nach = [2, 9]")}, "`atem_nach` nennt Takt 9")
    meldet("mh-atem-null", {"lied.toml": ("atem_nach = [2]", "atem_nach = [0]")}, "`atem_nach` besteht aus ganzen Taktnummern ab 1")
    meldet("mh-hinweis-leer", {"lied.toml": ('lochzeile_hinweis = "Probehinweis im Kopf."', 'lochzeile_hinweis = ""')}, "`lochzeile_hinweis` ist ein Satz")
    meldet("mh-blatt-kennung", {"lied.toml": ('[[blatt]]\nkennung = "partitur"',
                                              '[[blatt]]\nkennung = "mundharmonika"\nname = "Lochzeile"\n\n[[blatt]]\nkennung = "partitur"')},
           "ist die Lochzeile der Mundharmonika")
    # leichte_takte ohne Mundharmonika-Stimme: das Probestück mit Gesang
    ordner = kopie(tmp, "mh-leichte-ohne", {"lied.toml": ('melodie = "gesang"', 'melodie = "gesang"\nleichte_takte = [1]')})
    r = bauen(ordner, tmp / "docs-mh-leichte-ohne", "--web")
    pruefe(r.returncode != 0 and "nur mit einer Mundharmonika-Stimme" in r.stdout + r.stderr,
           "Abbruch: leichte_takte ohne Mundharmonika-Stimme -> „nur mit einer Mundharmonika-Stimme“")
    for schluessel, wert in (("atem_nach", "[1]"), ("lochzeile_hinweis", '"Ein Satz."')):
        ordner = kopie(tmp, f"mh-{schluessel}-ohne", {"lied.toml": ('melodie = "gesang"', f'melodie = "gesang"\n{schluessel} = {wert}')})
        r = bauen(ordner, tmp / f"docs-mh-{schluessel}-ohne", "--web")
        pruefe(r.returncode != 0 and f"`{schluessel}` gibt es nur mit einer Mundharmonika-Stimme" in r.stdout + r.stderr,
               f"Abbruch: {schluessel} ohne Mundharmonika-Stimme")


def block_von(seite, kennung):
    """Der Block eines Stücks auf der Startseite (zwischen <section … id="kennung"> und </section>)."""
    m = re.search(rf'<section class="song" id="{re.escape(kennung)}".*?</section>', seite, re.S)
    return m.group(0) if m else ""


def startseite_ohne_gesang(tmp):
    """Die Überschrift über den Noten auf der Startseite: ohne Gesangsstimme kein „durchsingen“."""
    z = tmp / "docs-ohne-gesang-seite"
    (z / "songs").mkdir(parents=True)
    for datei in ("index.html", "songs/index.json", "songs/stille-nacht.json"):
        shutil.copy(WURZEL / "docs" / datei, z / datei)
    r = subprocess.run([sys.executable, str(LIED), str(OHNE_GESANG), "--web", "--docs", str(z)], capture_output=True, text=True)
    pruefe(r.returncode == 0, "Stück ohne Gesang in einen Ordner mit Startseite gebaut")
    seite = (z / "index.html").read_text()
    og = block_von(seite, "probestueck-ohne-gesang")
    pruefe("Noten – ansehen und anhören:" in og and "durchsingen" not in og, "Startseite, Stück ohne Gesang: „Noten – ansehen und anhören:“")
    sn = block_von(seite, "stille-nacht")
    pruefe("Noten – ansehen, anhören, durchsingen:" in sn, "Startseite, Stück mit Gesang (Stille Nacht): „Noten – ansehen, anhören, durchsingen:“")


def ohne_gesang(tmp):
    """Stück ohne Gesang (Konzept geschuetzte-stuecke.md, E-7 und E-8): zwei Gitarren, `melodie` ist eine Gitarre, kein
    Liedtext, keine Bundangaben in den Noten; Fingersatz, Lage und Halb-Barré stehen LilyPond-eigen in noten.ly."""
    print("Stück ohne Gesang: zwei Gitarren, Lage, Finger 0–4 und Halb-Barré (E-7, E-8)")
    docs = tmp / "docs-ohne-gesang"
    original = (OHNE_GESANG / "noten.ly").read_bytes()
    # Der Alltagsbau (schreibend, voll mit PDF): er darf nichts in noten.ly eintragen, auch keine \N\fr-Angaben
    r = subprocess.run([sys.executable, str(LIED), str(OHNE_GESANG), "--docs", str(docs)], capture_output=True, text=True)
    pruefe(r.returncode == 0, "Bau ohne Gesang (schreibend, mit PDF) gelingt")
    if r.returncode != 0:
        print(r.stdout, r.stderr)
        sys.exit("Bau des Probestücks ohne Gesang ist fehlgeschlagen")
    pruefe((OHNE_GESANG / "noten.ly").read_bytes() == original and not ANGABE.search(original.decode())
           and "Bundangaben" not in r.stdout, "der Bau schreibt nichts in noten.ly (keine Bundangaben ergänzt, keine gemeldet)")
    pruefe(not (OHNE_GESANG / "pdf").exists(), "mit --docs kein pdf/ im Stück-Ordner")
    song = json.loads((docs / "songs" / "probestueck-ohne-gesang.json").read_text())
    parts = {p["id"]: p for p in song["parts"]}
    pruefe(list(parts) == ["gitarre1", "gitarre2"] and all(p["kind"] == "fretted" for p in song["parts"]),
           "Stimmen: zwei Gitarren, kein Gesang")
    pruefe(song["phrases"] == [{"from": 1, "to": 3, "name": "Takt 1–3"}, {"from": 3, "to": 5, "name": "Takt 3–5"},
                               {"from": 5, "to": 8, "name": "Takt 5–8"}],
           f"Teile ohne Liedtext heißen „Takt a–b“ – {song['phrases']}")
    startseite_ohne_gesang(tmp)
    pruefe(song["length"] == 8.0 and song["pickup"] == 0 and song["tempo"] == 72 and song["key"] == "D-Dur",
           "Länge der Melodie-Gitarre, Tempo und Tonart aus den Noten")
    g1, g2 = parts["gitarre1"]["notes"], parts["gitarre2"]["notes"]
    pruefe(len(g1) == 26 and len(g2) == 15,
           f"Fingersatz, Lage und Halb-Barré erscheinen nicht als Noten (26 und 15 Töne) – {len(g1)}, {len(g2)}")
    pruefe([n["m"] for n in g1[:6]] == [66, 67, 69, 67, 66, 64] and not any("syl" in n for n in g1 + g2),
           "Töne in Klanghöhe, keine Silben")
    pruefe(all(n["f"] == n["m"] - {1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40}[n["s"]] and n["f"] >= 0 for n in g1 + g2),
           "Saite und Bund rechnet das Werkzeug wie beim E-Bass selbst (ohne \\fr in den Noten)")
    pruefe(parts["gitarre1"].get("noGrip") is True and "noGrip" not in parts["gitarre2"],
           "griff_nennen = false: nur Gitarre 1 trägt noGrip (der Trainer nennt dort keine Saite)")
    pruefe(parts["gitarre1"].get("alone") is True and parts["gitarre2"].get("alone") is True
           and all(p["role"] == "uebrige" for p in song["parts"]), "beide Gitarren üben für sich (Vorgabe `gitarre`)")
    pruefe([s["id"] for s in song["sheets"]] == ["partitur", "gitarre1", "gitarre2", "ueb-gitarre1"]
           and not any(b.get("html") for b in song["sheets"]), "Blätter in Seitenreihenfolge, keine Schüttelei-Karte")
    pruefe(song["sheets"][1]["parts"] == ["gitarre1"] and song["sheets"][2]["parts"] == ["gitarre2"],
           "Blatt-Stimmen aus lied.toml")
    eintrag = json.loads((docs / "songs" / "index.json").read_text())["stuecke"][0]
    pruefe([p["id"] for p in eintrag["parts"]] == ["gitarre1", "gitarre2"]
           and eintrag["parts"][0]["tile"] == {"icon": "🎸", "title": "Gitarre 1", "sub": "Melodie, mit Lage"}
           and eintrag["parts"][1]["tile"] == {"icon": "🎸", "title": "Gitarre 2", "sub": "Begleitung"}
           and eintrag["pdf"]["pages"] == 3, "Liederliste: zwei Kacheln (Gitarre 1, Gitarre 2), PDF mit 3 Seiten")
    from pypdf import PdfReader
    seite = PdfReader(str(docs / "noten" / "probestueck-ohne-gesang-notensatz.pdf")).pages[1].extract_text()
    pruefe("½C VII" in seite and "VII" in seite and "II" in seite,
           "im PDF stehen Lage (römische Zahlen) und Halb-Barré „½C VII“")
    svg = (docs / "viewer" / "svg" / "probestueck-ohne-gesang-2.svg").read_text()
    pruefe(svg.count("½C") >= 1 and 'data-t="' in svg, "im Notenblatt für den Browser: Halb-Barré und Zeitmarken")

    print("Node: die Tests über alle Stücke gegen das Stück ohne Gesang (Aufbau, künstliche Aufnahmen beider Gitarren)")
    r = subprocess.run(["node", "--test", "tests/stuecke.test.mjs", "tests/trainer.test.mjs"], cwd=WURZEL, capture_output=True, text=True,
                       env={**os.environ, "VK_DOCS": str(docs), "VK_STUECKE": str(OHNE_GESANG)})
    pruefe(r.returncode == 0, "node --test (stuecke, trainer) mit dem Stück ohne Gesang besteht")
    if r.returncode != 0:
        print((r.stdout + r.stderr)[-2500:])

    def kopie_og(name, aenderung):
        ziel = tmp / name
        shutil.copytree(OHNE_GESANG, ziel)
        for datei, (alt, neu) in aenderung.items():
            text = (ziel / datei).read_text()
            assert alt in text, f"{datei}: „{alt}“ nicht gefunden"
            (ziel / datei).write_text(text.replace(alt, neu, 1))
        return ziel

    def meldet(name, aenderung, meldung):
        ordner = kopie_og(name, aenderung)
        r = bauen(ordner, tmp / f"docs-{name}", "--web")
        pruefe(r.returncode != 0 and meldung in r.stdout + r.stderr, f"Abbruch: {name} -> „{meldung}“")
        if r.returncode == 0 or meldung not in r.stdout + r.stderr:
            print("   stdout/stderr:", (r.stdout + r.stderr)[-600:])

    # mit `bund_in_noten = true` ergänzt der Bau Bundangaben wie bisher – so ist es wählbar je Stimme
    ordner = kopie_og("og-mit-bund", {"noten.ly": ("global = {", 'fr = #(define-event-function (n) (string?) #{ ^\\markup \\bold #n #})\n\nglobal = {'),
                                      "lied.toml": ('variable = "gtrZwei"\nname = "Gitarre 2 (Begleitung)"\nkachel = "Gitarre 2"\nunterzeile = "Begleitung"\nbund_in_noten = false',
                                                    'variable = "gtrZwei"\nname = "Gitarre 2 (Begleitung)"\nkachel = "Gitarre 2"\nunterzeile = "Begleitung"\nbund_in_noten = true')})
    r = bauen_schreibend(ordner, tmp / "docs-og-mit-bund")
    text = (ordner / "noten.ly").read_text()
    if r.returncode != 0:
        print("   stdout/stderr:", (r.stdout + r.stderr)[-600:])
    pruefe(r.returncode == 0 and "Bundangaben: 15 ergänzt in noten.ly (Gitarre 2 (Begleitung) 15)" in r.stdout
           and ANGABE.search(text.split("gtrZwei =")[1]) and not ANGABE.search(text.split("gtrZwei =")[0]),
           "bund_in_noten = true bleibt je Stimme wählbar: Gitarre 2 bekommt ihre 15 Angaben, Gitarre 1 keine")
    meldet("og-melodie-fremd", {"lied.toml": ('melodie = "gitarre1"', 'melodie = "gitarre3"')}, "keine Stimme dieses Stücks")
    meldet("og-ohne-text-mit-gesang", {"lied.toml": ('[[stimme]]\nkennung = "gitarre2"',
                                                     '[[stimme]]\nkennung = "sopran"\nvariable = "gtrZwei"\n\n[[stimme]]\nkennung = "gitarre2"')},
           "`text` fehlt")
    meldet("og-mit-schuettelei", {"lied.toml": ('[[blatt]]\nkennung = "partitur"',
                                                '[[stimme]]\nkennung = "schuettelei"\nvariable = "gtrZwei"\n\n[karte_inhalt]\nzeilen = [[1, 8]]\n\n[[blatt]]\nkennung = "partitur"'),
                                  },
           "ein Stück ohne Gesang hat keine")
    meldet("og-griff-typ", {"lied.toml": ("griff_nennen = false", 'griff_nennen = "nein"')}, "`griff_nennen` hat den falschen Typ")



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
        pruefe([x["name"] for x in song["phrases"]] == ["Ein Lied, das klingt so schön, wir sin", "Schön, wir singen es zusam"],
               f"Teile mit Gesang heißen weiter nach den Silben (nicht „Takt a–b“) – {song['phrases']}")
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

        print("Schüttelei-Karte (Konzept 6.3)")
        zeilen, satz = karte_lesen(docs / "viewer" / "probestueck-schuettelei.html")
        texte = [[t for t, _ in z] for z in zeilen]
        eier = [[t for t, e in z if e] for z in zeilen]
        pruefe(texte == [["Ein", "Lied,", "das", "klingt", "so", "schöön", "wir", "sin"], ["gen", "es", "zu", "sam", "men"]],
               f"Karte: zwei Zeilen, eine Zelle je Silbe, Ersatz „schöön“ statt „schön,“ – {texte}")
        pruefe(eier == [["Lied,", "klingt", "schöön", "wir"], ["gen", "zu", "men"]], f"Karte: Ei auf den Silben der Schüttler – {eier}")
        pruefe(sum(len(e) for e in eier) == len(parts["schuettelei"]["notes"]), "Karte: Zahl der Eier = Zahl der Schüttler")
        pruefe(satz.startswith("Jede Zeile hat <b>4 Eier</b> – nur die letzte hat 3, dann <b>Ei ganz still halten</b>. Probe."),
               f"Karte: Satz mit gerechneter Eierzahl, danach der freie Text – {satz}")
        html = (docs / "viewer" / "probestueck-schuettelei.html").read_text()
        pruefe("<h1>Probestück – Schüttelei</h1>" in html and "Bildkarte für den Ei-Chef" in html and "✋" in html
               and "Für Erwachsene:</b> Probe." in html, "Karte: Überschrift aus dem Kurztitel, gleiche Unterzeile, Hand, Absatz für Erwachsene")

        def karte_von(name, aenderung, *schalter):
            ordner = kopie(tmp, name, aenderung)
            r = bauen(ordner, tmp / f"docs-{name}", "--web", *schalter)
            return r, tmp / f"docs-{name}" / "viewer" / "probestueck-schuettelei.html"

        r, k = karte_von("karte-gehalten", {"noten.ly": ("r4 | c4-> r c r | c4-> r c r |", "r4 | c4-> r c r | c4-> c r r |")})
        z, _ = karte_lesen(k) if r.returncode == 0 else ([[]], "")
        pruefe(r.returncode == 0 and z[0][6:8] == [("…", True), ("wir", False)] and z[0][5] == ("schöön", True),
               f"Karte: ein Schüttler in der gehaltenen Silbe gibt eine Zelle „…“ mit Ei – {z[0]}")
        r, k = karte_von("karte-auftakt", {"noten.ly": ("shaker = { r4 |", "shaker = { c4 |")})
        z, satz2 = karte_lesen(k) if r.returncode == 0 else ([[]], "")
        pruefe(r.returncode == 0 and z[0][0] == ("Ein", True) and "nur die letzte hat 3" in satz2 and "<b>5 Eier</b>" in satz2,
               f"Karte: ein Schüttler im Auftakt gehört zu Zeile 1 – {z[0][:2]}")
        r, k = karte_von("karte-lang", {"lied.toml": ("zeilen = [[1, 2], [3, 4]]", "zeilen = [[1, 4]]")})
        pruefe(r.returncode == 0 and "Warnung: Schüttelei-Karte: Zeile 1 hat 14 Zellen" in r.stdout and k.is_file(),
               "Karte: mehr als zehn Zellen in einer Zeile warnen, der Bau läuft weiter")
        r, k = karte_von("karte-ohne", {"lied.toml": ('[[stimme]]\nkennung = "schuettelei"\nname = "Schüttelei"\nart = "schuettler"\nvariable = "shaker"\nsymbol = "🥚"\nkachel = "Schüttelei"\nunterzeile = "für den Ei-Chef"\n', "")})
        sj = json.loads((tmp / "docs-karte-ohne" / "songs" / "probestueck.json").read_text()) if r.returncode == 0 else {"sheets": [1], "parts": [1]}
        pruefe(r.returncode == 0 and not k.exists() and not any(b.get("id") == "schuettelei" for b in sj["sheets"])
               and not any(p.get("kind") == "shaker" for p in sj["parts"]), "ohne Schüttelei-Stimme: weder Karte noch Blatt")
        bricht_ab(tmp, "karte-ersatz", {"lied.toml": ('1 = { "schön," = "schöön" }', '1 = { "nix" = "x" }')}, "„nix“ kommt in Zeile 1 nicht vor")
        bricht_ab(tmp, "karte-alt", {"lied.toml": ('melodie = "gesang"', 'karte = "schuettelei.html"\nmelodie = "gesang"')}, "`karte` entfällt")
        bricht_ab(tmp, "karte-fehlt", {"lied.toml": ("[karte_inhalt]\nzeilen = [[1, 2], [3, 4]]\n", "[karte_inhalt]\n")}, "karte_inhalt: `zeilen` fehlt")

        print("Node: die Tests über alle Stücke gegen das Probestück (Aufbau, Karte, künstliche Aufnahmen)")
        r = subprocess.run(["node", "--test", "tests/stuecke.test.mjs", "tests/trainer.test.mjs"], cwd=WURZEL, capture_output=True, text=True,
                           env={**os.environ, "VK_DOCS": str(docs), "VK_STUECKE": str(STUECK)})
        pruefe(r.returncode == 0, "node --test (stuecke, trainer) mit dem Probestück besteht")
        if r.returncode != 0:
            print((r.stdout + r.stderr)[-2500:])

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
               and eintrag["parts"][0]["tile"] == {"icon": "🎤", "title": "Gesang", "sub": "Melodie"} and eintrag["abzeichen"] == "🧪",
               "Eintrag: Titel, Jahr, Tonart, Taktart, Stimmen mit Kachel, PDF mit Seitenzahl, Motiv der Abzeichen")

        def mit_seite(name):
            """Wegwerf-Ordner mit der echten Startseite und der Liste von Stille Nacht – dort kommt das Probestück dazu."""
            z = tmp / name
            (z / "songs").mkdir(parents=True)
            # tests/startseite.test.mjs liest auch die Seiten, auf die die Startseite führt
            for datei in ("index.html", "songs/index.json", "songs/stille-nacht.json", "lesen/index.html",
                          "film/index.html", "film/vorschau-quer.jpg", "handbuch/index.html", "handbuch/einstellungen.html"):
                (z / datei).parent.mkdir(exist_ok=True)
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
        pruefe('data-kurztitel="Probestück"' in seite and "<h2>Probestück</h2>" in seite and "🖨️ PDF, 3 Seiten</a>" in seite
               and "<li><span>1 Partitur</span>&nbsp;· <span>2 Gitarre</span>&nbsp;· <span>3 Schüttelei-Bildkarte</span></li>" in seite and "<b>Gesang</b><small>Melodie</small>" in seite,
               "Block des Probestücks: Kurztitel, Titel ohne Jahr (gleiches Jahr), PDF mit Seitenzahl, Seitenliste, Kachel")
        pruefe("Frühere Jahre" not in seite, "gleiches Jahr: kein Aufklapper „Frühere Jahre“")
        pruefe("Noten – ansehen, anhören, durchsingen:" in block_von(seite, "probestueck"),
               "Startseite, Probestück mit Gesang: „Noten – ansehen, anhören, durchsingen:“")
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
        (ordner2 / "lied.toml").write_text((ordner2 / "lied.toml").read_text().replace("jahr = 2026", "jahr = 2025").replace('abzeichen = "🧪"', 'abzeichen = "🍪"'))
        r = bauen_schreibend(ordner2, z)
        seite = (z / "index.html").read_text()
        pruefe(r.returncode == 0 and bloecke(z) == ["stille-nacht", "probestueck", "probestueck-2025"], "zwei Stücke desselben Titels in einem Jahr: beide Blöcke")
        r = bauen_schreibend(STUECK, z)   # jetzt zweimal „Probestück“, 2026 und 2025
        seite = (z / "index.html").read_text()
        pruefe(r.returncode == 0 and "<h2>Probestück (2026)</h2>" in seite and "<h2>Probestück (2025)</h2>" in seite,
               "derselbe Titel in zwei Jahren: das Jahr steht in beiden Überschriften")

        # Motiv der Abzeichen (Konzept abzeichen.md 5.3): Pflicht, ein einzelnes Emoji, in einem Jahr nicht doppelt
        for name, aend in (("ohne-motiv", ('abzeichen = "🧪"\n', "")), ("kein-emoji", ('abzeichen = "🧪"', 'abzeichen = "Stern"'))):
            o = kopie(tmp, name, {"lied.toml": aend})
            r = bauen(o, tmp / f"docs-{name}", "--web")
            pruefe(r.returncode != 0 and ("`abzeichen` fehlt" if name == "ohne-motiv" else "`abzeichen` =") in r.stdout + r.stderr, f"Abbruch: Motiv der Abzeichen – {name}")
        import lied as lied_py
        pruefe(all(lied_py.ist_emoji(e) for e in ("⭐", "🔁", "❄️", "👨\u200d👩\u200d👧", "🇦🇹", "🎅🏽", "1️⃣", "🎵")), "Motiv der Abzeichen: Emoji aller Arten (auch mit Variantenwähler, ZWJ, Flagge, Hautton)")
        pruefe(not any(lied_py.ist_emoji(e) for e in ("", " ", "Stern", "a", "1", "⭐ ", "🧪🎵", "⭐⭐", "🇦", "⭐A", "🧪\n")), "Motiv der Abzeichen: kein Emoji, Text, leer, zwei Emoji, Leerzeichen")
        z = mit_seite("docs-motiv-doppelt")
        o = kopie(tmp, "motiv-doppelt", {"lied.toml": ('abzeichen = "🧪"', 'abzeichen = "⭐"')})   # wie Stille Nacht, gleiches Jahr
        vorher = lesen_aller(z)
        r = bauen_schreibend(o, z)
        pruefe(r.returncode != 0 and "dasselbe Motiv" in r.stdout + r.stderr and lesen_aller(z) == vorher,
               "Abbruch: zwei Stücke desselben Jahres mit demselben Motiv (gegen die Liste), die Liste bleibt unverändert")
        o = kopie(tmp, "motiv-anderes-jahr", {"lied.toml": ('abzeichen = "🧪"', 'abzeichen = "⭐"')})
        (o / "lied.toml").write_text((o / "lied.toml").read_text().replace("jahr = 2026", "jahr = 2025"))
        pruefe(bauen_schreibend(o, z).returncode == 0, "dasselbe Motiv in einem anderen Jahr ist erlaubt")
        # ein Eintrag ohne Motiv in der Liste (ein geschütztes Stück, bis die Action läuft) bricht nichts
        z = mit_seite("docs-eintrag-ohne-motiv")
        liste = json.loads((z / "songs" / "index.json").read_text())
        for e in liste["stuecke"]:
            e.pop("abzeichen", None)
        (z / "songs" / "index.json").write_text(json.dumps(liste, ensure_ascii=False))
        pruefe(bauen_schreibend(STUECK, z).returncode == 0, "ein Eintrag der Liste ohne Motiv: der Bau läuft")

        z = mit_seite("docs-ohne-marke")
        text = (z / "index.html").read_text().replace("<!-- stuecke:ende -->", "")
        (z / "index.html").write_text(text)
        r = bauen_schreibend(STUECK, z)
        pruefe(r.returncode != 0 and "Markierungen" in r.stdout + r.stderr and (z / "index.html").read_text() == text,
               "Abbruch ohne Markierungen in index.html, die Seite bleibt unverändert")

        ohne_kachel = kopie(tmp, "ohne-kachel", {"lied.toml": ('symbol = "🎤"\n', "")})
        r = bauen(ohne_kachel, tmp / "docs-ohne-kachel", "--web")
        pruefe(r.returncode != 0 and "`symbol` fehlt" in r.stdout + r.stderr, "Abbruch: eine Stimme ohne Kachel")
        # `griff_nennen` gehört zu Saitenstimmen: bei einer Gesangsstimme ein Hinweis (kein Abbruch), der Bau läuft weiter
        griff_gesang = kopie(tmp, "griff-gesang", {"lied.toml": ('variable = "melody"\n', 'variable = "melody"\ngriff_nennen = false\n')})
        r = bauen(griff_gesang, tmp / "docs-griff-gesang", "--web")
        pruefe(r.returncode == 0 and "Hinweis: " in r.stdout and "Stimme gesang: `griff_nennen` wirkt nur bei Saitenstimmen" in r.stdout
               and "noGrip" not in (tmp / "docs-griff-gesang" / "songs" / "probestueck.json").read_text(),
               "griff_nennen bei einer Gesangsstimme: Hinweis, Bau läuft, kein noGrip im JSON")
        ohne_seiten = kopie(tmp, "ohne-seiten", {"lied.toml": ('seiten = ["1 Partitur · 2 Gitarre · 3 Schüttelei-Bildkarte"]\n', "")})
        r = bauen(ohne_seiten, tmp / "docs-ohne-seiten", "--web")
        pruefe(r.returncode != 0 and "`seiten` fehlt" in r.stdout + r.stderr, "Abbruch: Seitenliste fehlt")

        geschuetzt(tmp, docs, mit_seite, bauen_schreibend)

        print("Abbrüche (Konzept 4.1)")
        bricht_ab(tmp, "teile-luecke", {"lied.toml": ("teile = [[1, 2], [2, 4]]", "teile = [[1, 1], [4, 4]]")}, "`teile` lässt Takt 2–3 aus")
        bricht_ab(tmp, "teile-ende-fehlt", {"lied.toml": ("teile = [[1, 2], [2, 4]]", "teile = [[1, 2]]")}, "`teile` lässt Takt 3–4 aus")
        bricht_ab(tmp, "teile-verkehrt", {"lied.toml": ("teile = [[1, 2], [2, 4]]", "teile = [[2, 4], [1, 2]]")}, "nicht in der Reihenfolge des Stücks")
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

        ohne_gesang(tmp)
        mundharmonika(tmp)
        schluss(tmp)

    if fehler:
        sys.exit(f"{len(fehler)} Prüfung(en) fehlgeschlagen")
    print("Probestück: alles ok")


if __name__ == "__main__":
    main()
