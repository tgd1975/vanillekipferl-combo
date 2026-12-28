#!/usr/bin/env python3
"""Die Schranke: prüft in einem Aufruf, was sich am Stand dieses Worktrees rechnen lässt, merkt das Ergebnis je Stand und
stuft den Diff ein (Konzept konzept/erledigt/schneller-arbeiten.md, Abschnitt 3.3; Entscheidung E-2).

    python3 tools/schranke.py            # prüfen; was am selben Inhalt schon grün war, kommt aus dem Gemerkten
    python3 tools/schranke.py --neu      # auch Grünes neu prüfen (etwa nach einem Update von Chrome, Playwright oder LilyPond)
    python3 tools/schranke.py --einstufung   # nur Einstufung und die billigen Prüfungen, in Sekunden – KEINE Prüfung des Stands

--einstufung ist für den Bericht des Umsetzers: Stempel, TODO.md, Übernehmbarkeit und Einstufung, direkt am Worktree.
Tests, Neubau und Layout laufen dabei NICHT, nichts wird gemerkt, und die Ausgabe hat keine „Stand … Kennung“-Zeile, an der
tools/uebernehmen.py eine Prüfung erkennt.

Ein **committeter** Stand wird in einer sauberen Wegwerf-Kopie von HEAD geprüft (`git worktree add --detach`; die Schranke
ruft sich dort selbst auf): was nur im Worktree liegt, auch Ignoriertes aus .gitignore, zählt nicht mit. Mit
uncommitteten Änderungen prüft sie den Worktree selbst und merkt nichts.

Was läuft, richtet sich nach den geänderten Dateien seit dem gemeinsamen Stand mit `main` (auf `main` selbst: seit
`origin/main`). Eine Umbenennung zählt mit altem und neuem Pfad, Verweise, die sich nur im Versionsstempel unterscheiden,
zählen nicht:

  immer, immer frisch   Stempel (im Zweig nur in sich stimmig, auf `main` aktuell), Form von TODO.md und dass ein Zweig sie
                        nicht ändert, Übernehmbarkeit nach `main`, die Tests in FRISCH
  Tests                 die ganze Suite; die langsamen Dateien entfallen nur, wenn jede geänderte Datei auf der Liste
                        HARMLOS steht
  Neubau-Vergleich      nur bei Noten oder Notenwerkzeug, in einer Kopie: kein Unterschied zum Eingecheckten
  Layout-Prüfung        nur die Seiten, die der Diff unter docs/ berührt

Gemerkt wird nur **Grünes**, unter dem gemeinsamen `.git/schranke/` (alle Worktrees sehen es), höchstens GEMERKT_TAGE Tage.
Ein rotes Ergebnis wird nie wiederverwendet und löscht das gemerkte Grün desselben Teils: jeder Aufruf prüft Rotes neu.
Die Kennung geht über den ganzen Inhalt ohne die Versionsstempel und ohne TODO.md – so hat der Zweig nach Merge, Abhaken
und Stempeln dieselbe Kennung, solange `main` sich nicht bewegt hat, und tools/uebernehmen.py lässt die Suite nicht noch
einmal laufen. Was Stempel, TODO.md und Git-Verlauf liest, gehört deshalb zu den frischen Prüfungen.

Jeder Teil-Lauf hat eine Zeitgrenze (GRENZE; das Warten auf die Rechner-Sperre zählt nicht): abgelaufen heißt „nicht
prüfbar“, die Kindprozesse werden beendet. Wurde gewartet, steht das in der Zeile extra („1200.0 s“ wird zu „20 min, davon
19 min gewartet“).

Rückgabewert: 0 grün, 1 rot, 2 etwas ist nicht prüfbar (kein Browser, kein uv, Zeitgrenze …).

Für die Übernahme (tools/uebernehmen.py, in ihrer Wegwerf-Kopie): --uebernahme (strenger Stempel, schon gemergt),
--basis <veröffentlichter Stand> (danach richtet sich, was läuft) und --zweig <Spitze des Zweigs> (den stuft sie ein).
Für dessen --direkt: --direkt mit --basis (geprüft wie auf main: strenger Stempel, TODO.md darf sich ändern).
"""
import argparse
import contextlib
import difflib
import fcntl
import hashlib
import json
import os
import posixpath
import re
import shutil
import signal
import subprocess
import sys
import tempfile
import threading
import time
import tomllib
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

sys.dont_write_bytecode = True
import stempel      # noqa: E402  (liegen neben diesem Skript)
import uebernehmen  # noqa: E402

WURZEL = Path(__file__).resolve().parent.parent
MAIN = "refs/heads/main"

# ---------- Was wovon abhängt ----------

# Dateien, die kein langsamer Test (LANGSAM in tools/tests.mjs) liest – nur wenn alle geänderten hier stehen, entfallen die
# langsamen. Nachgesehen mit strace über alle langsamen Dateien (2026-12-26): sie öffnen docs/ ohne handbuch/, film/, den
# Ordner von Stille Nacht und tests/, aber keine Markdown-Datei und nichts unter konzept/ oder .claude/. Was diese Dateien
# liest (arbeitsweise, kontrast, kopf, pedal, abzeichen …), ist schnell und läuft immer mit. Im Zweifel nicht eintragen.
HARMLOS_ENDUNG = (".md",)                                    # Doku, auch TODO.md
HARMLOS_ORDNER = ("konzept/", ".claude/", "docs/handbuch/")  # Konzepte, Arbeitsweise, Handbuch-Seiten

# Tests, die auch dann laufen, wenn die Suite aus dem Gemerkten kommt: sie lesen mehr als den Inhalt, über den die Kennung
# geht – geschuetzt den Git-Verlauf; lagen und startseite, ob an bestimmten Verweisen ein Stempel steht (welcher, ist ihnen
# gleich). Nachgeprüft mit der ganzen Suite an Kopien mit fremden bzw. ohne Stempel und mit zerschriebener TODO.md: sonst
# ändert sich kein Ergebnis. Ob die Stempel aktuell sind, prüft die Zeile „Stempel“.
FRISCH = ["tests/geschuetzt.test.mjs", "tests/lagen.test.mjs", "tests/startseite.test.mjs"]

# Ändert sich davon etwas, sind alle Stücke, die Vorlage und das Probestück neu zu bauen
NOTENWERKZEUG = ("tools/lied.py", "tools/karte.py", "tools/lochzeile.py", "tools/schutz.py", "besetzung.toml")

# Einstufung (E-2): „klein“ nur innerhalb dieser Grenzen, nur in diesen Ordnern (dazu Markdown außerhalb von .claude/) und
# nicht im Kern – Erkennung, Bewertung, Mikrofon und Schutz samt allem, was sie einbinden
MAX_ZEILEN, MAX_DATEIEN, MAX_ZEICHEN = 40, 5, 4000
KLEIN_ORDNER = ("docs/", "tests/", "konzept/")
KERN = tuple(f"docs/js/{n}.js" for n in ("erkennung", "bewertung", "schutz", "schutzabfrage", "mikro", "mikro-worklet", "mikrocheck"))

GEMERKT_HOECHSTENS, GEMERKT_TAGE = 40, 7
GRENZE = 20 * 60          # Sekunden je Teil-Lauf, ohne das Warten auf die Rechner-Sperre
KOPIE = "vk-schranke-kopie-"   # so heißen die Ordner der sauberen Kopien
SONSTIGE = ("vorlage", "probestueck")   # was außer den Stücken gebaut wird
# ändern an keinem Ergebnis etwas: den Stempel prüft die Schranke immer frisch, VK_SPERRE nennt nur die Sperrdatei
OHNE_EINFLUSS = ("VK_STEMPEL", "VK_SPERRE")

GRUEN, ROT, OFFEN, UNNOETIG = "grün", "rot", "nicht prüfbar", "nicht nötig"


@dataclass
class Aenderung:
    pfad: str
    art: str              # M geändert, A neu, D gelöscht, T Art gewechselt
    alt: bytes = b""
    neu: bytes = b""
    modus: bool = False   # Dateirechte geändert


@dataclass
class Ergebnis:
    name: str
    status: str
    text: str = ""
    dauer: float = 0.0
    zeilen: tuple = ()    # bei Rot die entscheidenden Zeilen
    log: str = ""
    gewartet: float = 0.0  # davon an der Rechner-Sperre


class Fehler(Exception):
    pass


# ---------- git und Prozesse ----------

def git(*args, roh=False):
    r = subprocess.run(["git", *args], cwd=WURZEL, capture_output=True)
    if r.returncode != 0:
        raise Fehler(f"git {' '.join(args)}: {r.stderr.decode('utf-8', 'replace').strip()}")
    return r.stdout if roh else r.stdout.decode("utf-8", "replace")


def git_ja(*args):
    return subprocess.run(["git", *args], cwd=WURZEL, capture_output=True).returncode == 0


def namen(*args):
    return [n for n in git(*args).split("\0") if n]


def sha(ref):
    return git("rev-parse", "--verify", f"{ref}^{{commit}}").strip()


KINDER = set()     # laufende Befehle
KOPIEN = set()     # die eigenen sauberen Kopien
IN_KOPIE = False   # True: dieser Prozess prüft in der Kopie, die sein Elternprozess angelegt hat
GEWARTET = 0.0     # Sekunden, die die Läufe auf die Rechner-Sperre gewartet haben


def nachkommen(pid):
    """Alle Prozesse unter `pid` (aus /proc), auch solche mit eigener Prozessgruppe wie Chrome."""
    kinder = {}
    for d in Path("/proc").glob("[0-9]*"):
        with contextlib.suppress(OSError, ValueError, IndexError):
            eltern = int((d / "stat").read_text().rsplit(")", 1)[1].split()[1])
            kinder.setdefault(eltern, []).append(int(d.name))
    alle, offen = [], [pid]
    while offen:
        neu = kinder.get(offen.pop(), [])
        alle += neu
        offen += neu
    return alle


def beenden(p):
    """Den Befehl samt allem, was er gestartet hat. Erst den Baum lesen: verwaiste Kinder hingen sonst nicht mehr daran."""
    for pid in [p.pid, *nachkommen(p.pid)] if p.poll() is None else []:
        with contextlib.suppress(OSError):
            os.kill(pid, signal.SIGKILL)


def lauf(befehl, cwd=WURZEL, env=None, grenze=GRENZE):
    """(Rückgabewert, Ausgabe); ohne Rückgabewert (None), wenn er sich nicht starten ließ oder die Zeitgrenze ablief. Immer
    über eine Pipe: uv (Snap) schreibt in Dateien unter /tmp nichts. In der eigenen Prozessgruppe, damit ein Abbruch der
    Übernahme die Kinder mitnimmt."""
    try:
        p = subprocess.Popen(befehl, cwd=cwd, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    except OSError as e:
        return None, f"{befehl[0]} lässt sich nicht starten: {e.strerror}"
    global GEWARTET
    KINDER.add(p)
    teile = []
    leser = threading.Thread(target=lambda: teile.extend(iter(p.stdout.readline, b"")), daemon=True)
    leser.start()
    verbraucht, zuletzt, abgelaufen = 0.0, time.monotonic(), False
    try:
        while leser.is_alive() and p.poll() is None:
            leser.join(0.1)
            jetzt = time.monotonic()
            # solange tests.mjs oder layout-pruefen.cjs auf die Rechner-Sperre warten, ist „wartet auf …“ ihre letzte Zeile
            if teile and teile[-1].startswith("wartet auf".encode()):
                GEWARTET += jetzt - zuletzt
            else:
                verbraucht += jetzt - zuletzt
            zuletzt = jetzt
            if verbraucht > grenze:
                abgelaufen = True
                beenden(p)
        p.wait()
        leser.join(10)   # ein verwaister Enkel hielte die Pipe sonst ewig offen
    finally:
        KINDER.discard(p)
    aus = b"".join(teile).decode("utf-8", "replace")
    if abgelaufen:
        return None, aus + f"\nZeitgrenze von {grenze / 60:.0f} min abgelaufen, Lauf beendet"
    return p.returncode, aus


def entfernen(tmp):
    subprocess.run(["git", "worktree", "remove", "--force", "--force", str(tmp / "stand")], cwd=WURZEL, capture_output=True)
    shutil.rmtree(tmp, ignore_errors=True)
    KOPIEN.discard(tmp)


def abbrechen(signum, _rahmen):
    for p in list(KINDER):
        beenden(p)
    for p in list(KINDER):
        with contextlib.suppress(subprocess.TimeoutExpired):
            p.wait(5)
    for tmp in list(KOPIEN):
        entfernen(tmp)
    if not IN_KOPIE:   # in der Kopie sagt es der Elternprozess
        print("Abgebrochen – nichts gemerkt.", flush=True)
    os._exit(130)


# ---------- Saubere Kopie ----------

def reste_wegraeumen():
    """Was ein abgestürzter oder abgeschossener Aufruf liegen ließ. Jeder Aufruf hält, solange er läuft, die Sperre in
    seinem Ordner – wessen Sperre frei ist, der läuft nicht mehr."""
    for w in uebernehmen.worktrees():
        o = w["ordner"]
        if not (w["lose"] and o.name == "stand" and o.parent.name.startswith(KOPIE)):
            continue
        try:
            with open(o.parent / "laeuft", "r+") as f:
                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
                entfernen(o.parent)
        except FileNotFoundError:
            entfernen(o.parent)
        except OSError:
            continue   # läuft noch
        print(f"Wegwerf-Kopie eines abgebrochenen Aufrufs entfernt: {o}", flush=True)


def in_sauberer_kopie(angaben):
    """Den committeten Stand in einer frischen Kopie von HEAD prüfen: die Schranke dieses Stands ruft sich dort selbst auf."""
    zweig = subprocess.run(["git", "symbolic-ref", "--short", "-q", "HEAD"], cwd=WURZEL, capture_output=True, encoding="utf-8").stdout.strip()
    tmp = Path(tempfile.mkdtemp(prefix=KOPIE))
    KOPIEN.add(tmp)
    with open(tmp / "laeuft", "w") as schloss:
        fcntl.flock(schloss, fcntl.LOCK_EX)
        try:
            git("worktree", "add", "--detach", "-q", str(tmp / "stand"), "HEAD")
            # die Sperre geht mit: wird dieser Prozess abgeschossen, hält der Lauf in der Kopie sie weiter
            p = subprocess.Popen([sys.executable, str(tmp / "stand" / "tools" / "schranke.py"), *angaben, f"--kopie={zweig}"],
                                 cwd=tmp / "stand", pass_fds=[schloss.fileno()])
            KINDER.add(p)
            code = p.wait()
            KINDER.discard(p)
        finally:
            with uebernehmen.ungestoert():
                entfernen(tmp)
    return code if code >= 0 else 2


def umgebung(streng=False):
    """Ohne VK_…: nichts darf einen Lauf einschränken oder umlenken (VK_NUR, VK_DOCS …). NODE_TEST_CONTEXT ließe ein
    inneres node --test nichts tun."""
    env = {k: w for k, w in os.environ.items() if not k.startswith("VK_") and k != "NODE_TEST_CONTEXT"}
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    if streng:
        env["VK_STEMPEL"] = "streng"
    return env


# ---------- Was hat sich geändert? ----------

def aenderungen(basis, spitze=None):
    """Die Änderungen von `basis` bis `spitze` (ohne: bis zum Arbeitsbaum, samt neuer, noch nicht committeter Dateien),
    ohne die, an denen sich nur Versionsstempel unterscheiden."""
    # --no-renames: eine Umbenennung ist eine Löschung und eine neue Datei – so zählen alter und neuer Pfad
    teile = git("diff", "--raw", "-z", "--no-abbrev", "--no-renames", basis, *([spitze] if spitze else [])).split("\0")
    liste = []
    for i in range(0, len(teile) - 1, 2):
        kopf, pfad = teile[i].lstrip(":").split(), teile[i + 1]
        art = kopf[4][0]
        alt = b"" if art == "A" else git("cat-file", "blob", kopf[2], roh=True)
        neu = b""
        if art != "D":
            if spitze:
                neu = git("cat-file", "blob", kopf[3], roh=True)
            else:
                datei = WURZEL / pfad
                neu = os.readlink(datei).encode() if datei.is_symlink() else datei.read_bytes() if datei.is_file() else b""
        modus = art == "M" and kopf[0] != kopf[1]
        if not (art == "M" and not modus and uebernehmen.wird_gestempelt(pfad) and ohne_stempel(alt) == ohne_stempel(neu)):
            liste.append(Aenderung(pfad, art, alt, neu, modus))
    if not spitze:
        for pfad in namen("ls-files", "-z", "--others", "--exclude-standard"):
            datei = WURZEL / pfad
            liste.append(Aenderung(pfad, "A", neu=datei.read_bytes() if datei.is_file() else b""))
    return liste


def ohne_stempel(inhalt):
    return stempel.ohne(inhalt.decode("utf-8", "surrogateescape")).encode("utf-8", "surrogateescape")


def harmlos(pfade):
    """Dürfen die langsamen Tests entfallen? Ohne geänderte Datei: nein (dann ist nichts zu schließen)."""
    return bool(pfade) and all(p.endswith(HARMLOS_ENDUNG) or p.startswith(HARMLOS_ORDNER) for p in pfade)


# ---------- TODO.md ----------

def todo_fehler(text):
    """Form von TODO.md: jede Zeile der Listen mit Kästchen und eindeutiger Kennung TD-<n>, Erledigtes mit Datum, die
    Kopfzeile „Nächste Kennung“ größer als jede vergebene."""
    eintraege, fehler = [], []
    for nr, zeile in enumerate(text.split("\n"), 1):
        if re.match(r"\s*([-*+]|\d+\.) ", zeile) and not re.match(r"\s", zeile):
            eintraege.append([nr, zeile])
        elif eintraege and re.match(r"\s+\S", zeile):
            eintraege[-1][1] += " " + zeile.strip()
    vergeben = {}
    for nr, zeile in eintraege:
        m = re.match(r"- \[([ x])\] TD-(\d+) - \S", zeile)
        if not m:
            fehler.append(f"Zeile {nr}: nicht „- [ ] TD-<n> - …“: {zeile[:60]}")
            continue
        kennung = int(m.group(2))
        if kennung in vergeben:
            fehler.append(f"Zeile {nr}: TD-{kennung} steht schon in Zeile {vergeben[kennung]}")
        vergeben[kennung] = nr
        if m.group(1) == "x" and not re.search(r"\[\d{4}-\d{2}-\d{2}\](\s*\*\([^)]*\)\*)?\s*$", zeile):
            fehler.append(f"Zeile {nr}: TD-{kennung} ist abgehakt, aber ohne Datum [JJJJ-MM-TT] am Ende")
    kopf = re.search(r"^Nächste Kennung: TD-(\d+)\s*$", text, re.M)
    if not kopf:
        fehler.append("die Kopfzeile „Nächste Kennung: TD-<n>“ fehlt")
    elif vergeben and int(kopf.group(1)) <= max(vergeben):
        fehler.append(f"„Nächste Kennung: TD-{kopf.group(1)}“, aber TD-{max(vergeben)} ist schon vergeben")
    return fehler


# ---------- Frische Prüfungen ----------

def gemessen(f):
    seit, vorher = time.monotonic(), GEWARTET
    e = f()
    e.dauer = time.monotonic() - seit
    e.gewartet = GEWARTET - vorher
    return e


def pruefe_stempel(streng):
    code, aus = lauf([sys.executable, "tools/stempel.py", "--check" if streng else "--konsistent"], env=umgebung())
    zeilen = aus.strip().split("\n")
    if code == 0:
        return Ergebnis("Stempel", GRUEN, zeilen[-1])
    return Ergebnis("Stempel", ROT if code == 1 else OFFEN, zeilen[0], zeilen=tuple(zeilen[-8:]))


def pruefe_todo(zweig_basis, zweig):
    """`zweig_basis`: gemeinsamer Stand mit main, gegen den ein Zweig TODO.md nicht ändern darf (auf main: None)."""
    datei = WURZEL / "TODO.md"
    geaendert = zweig_basis and not git_ja("diff", "--quiet", zweig_basis, *([zweig] if zweig else []), "--", "TODO.md")
    if not datei.is_file() and not geaendert:
        return Ergebnis("TODO.md", UNNOETIG, "keine TODO.md")
    fehler = todo_fehler(datei.read_text(encoding="utf-8")) if datei.is_file() else []
    if geaendert:
        fehler.append("der Zweig ändert TODO.md – die Zeile gehört in den Bericht, abgehakt wird bei der Übernahme")
    if fehler:
        return Ergebnis("TODO.md", ROT, fehler[0], zeilen=tuple(fehler[:10]))
    return Ergebnis("TODO.md", GRUEN, "Form in Ordnung" + (", im Zweig unverändert" if zweig_basis else ""))


def pruefe_uebernahme():
    """Ließe sich HEAD nach main mergen? Konflikte, die nur von den Stempeln kommen, löst tools/uebernehmen.py selbst."""
    r = subprocess.run(["git", "merge-tree", "--write-tree", "-z", MAIN, "HEAD"], cwd=WURZEL, capture_output=True)
    if r.returncode == 0:
        return Ergebnis("Übernahme", GRUEN, "nach main ohne Konflikt")
    if r.returncode != 1:
        return Ergebnis("Übernahme", OFFEN, "git merge-tree: " + r.stderr.decode("utf-8", "replace").strip())
    stufen = {}
    for eintrag in r.stdout.decode("utf-8", "replace").split("\0")[1:]:
        if not eintrag:
            break
        kopf, pfad = eintrag.split("\t", 1)
        _, blob, nr = kopf.split()
        stufen.setdefault(pfad, {})[nr] = blob
    v = uebernehmen.stempel_von(MAIN)
    echt = [p for p, s in stufen.items() if uebernehmen.nur_stempel_konflikt(WURZEL, p, s, v) is None]
    if echt or not stufen:
        return Ergebnis("Übernahme", ROT, "Konflikt mit main – git merge main und lösen", zeilen=tuple(echt))
    return Ergebnis("Übernahme", GRUEN, f"nach main, {len(stufen)} Konflikte nur aus Stempeln")


# ---------- Gemerktes ----------

def ablage():
    o = (WURZEL / git("rev-parse", "--git-common-dir").strip()).resolve() / "schranke"
    (o / "log").mkdir(parents=True, exist_ok=True)
    return o


def inhalt_kennung():
    """Über den ganzen Inhalt von HEAD, ohne Versionsstempel und ohne TODO.md."""
    h = hashlib.sha256()
    for eintrag in namen("ls-tree", "-r", "-z", "--full-tree", "HEAD"):
        kopf, pfad = eintrag.split("\t", 1)
        modus, _, blob = kopf.split()
        if pfad == "TODO.md":
            continue
        if uebernehmen.wird_gestempelt(pfad):
            blob = hashlib.sha1(ohne_stempel(git("cat-file", "blob", blob, roh=True))).hexdigest()
        h.update(f"{modus} {blob} {pfad}\0".encode("utf-8", "surrogateescape"))
    return h.hexdigest()


def schluessel(inhalt):
    """Dazu, was außer dem Inhalt ein Ergebnis bestimmt: Node, die VK_…-Variablen (außer OHNE_EINFLUSS) und die Fassung
    dieses Werkzeugs."""
    code, node = lauf(["node", "--version"])
    teile = [inhalt, node.strip() if code == 0 else "ohne node", hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
             sorted((k, w) for k, w in os.environ.items() if k.startswith("VK_") and k not in OHNE_EINFLUSS)]
    return hashlib.sha256(json.dumps(teile).encode()).hexdigest()[:40]


def summe(eintrag):
    return hashlib.sha256(json.dumps(eintrag, sort_keys=True).encode()).hexdigest()


def gemerkt(key):
    """Die gemerkten grünen Teile, die noch nicht zu alt sind. Fehlt die Datei oder ist sie beschädigt, gilt: nichts."""
    try:
        e = json.loads((ablage() / f"{key}.json").read_text(encoding="utf-8"))
        pruefsumme = e.pop("summe")
        if pruefsumme != summe(e) or e["format"] != 2 or e["schluessel"] != key:
            return {}
        if not all(isinstance(t["zeit"], float) and isinstance(t["notiz"], str) for t in e["teile"].values()):
            return {}
        jung = time.time() - GEMERKT_TAGE * 86400
        return {name: t for name, t in e["teile"].items() if t["zeit"] >= jung}
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return {}


def merken(key, neu):
    """Grünes dazuschreiben. Rotes wird nicht gemerkt und nimmt das gemerkte Grün desselben Teils mit (bei den Tests
    das der ganzen Suite und das der schnellen)."""
    if not neu:
        return
    o = ablage()
    with open(o / "schloss", "a+", encoding="utf-8") as schloss:
        fcntl.flock(schloss, fcntl.LOCK_EX)
        teile = gemerkt(key)
        for name, teil in neu.items():
            if teil["status"] == GRUEN:
                teile[name] = {"zeit": teil["zeit"], "notiz": teil["notiz"]}
            else:
                for weg in ("tests-ganz", "tests-schnell") if name.startswith("tests-") else (name,):
                    teile.pop(weg, None)
        e = {"format": 2, "schluessel": key, "teile": teile}
        halb = o / f"{key}.{os.getpid()}.neu"
        halb.write_text(json.dumps({**e, "summe": summe(e)}, ensure_ascii=False), encoding="utf-8")
        os.replace(halb, o / f"{key}.json")
        ausduennen(o)


def ausduennen(o):
    grenze = time.time() - GEMERKT_TAGE * 86400
    for muster, hoechstens in (("*.json", GEMERKT_HOECHSTENS), ("log/*.log", 3 * GEMERKT_HOECHSTENS), ("*.neu", 0)):
        alle = sorted(o.glob(muster), key=lambda p: p.stat().st_mtime, reverse=True)
        for i, p in enumerate(alle):
            if i >= hoechstens or p.stat().st_mtime < grenze:
                p.unlink(missing_ok=True)


# ---------- Schwere Prüfungen ----------

def entscheidend(aus):
    zeilen = aus.strip().split("\n")
    befunde, block = [], False
    for z in zeilen:
        # die Layout-Prüfung: „MELDUNG <Seite>“ oder „FEHLER <Seite>“, darunter eingerückt, was
        block = z.startswith(("MELDUNG", "FEHLER")) or block and z.startswith("   ")
        if block or re.search(r"✖|^not ok|Meldung\(en\)|veraltet|^Zeitgrenze", z):
            befunde.append(z)
    return tuple(z.strip() for z in (list(dict.fromkeys(befunde))[:15] or zeilen[-15:]))


class Stand:
    """Was ein Lauf über den geprüften Stand weiß: Kennung, Gemerktes und was er selbst dazu merkt."""

    def __init__(self, neu_erzwingen):
        self.sha = sha("HEAD")
        self.offen = bool(git("status", "--porcelain", "--untracked-files=all").strip())
        self.inhalt = inhalt_kennung()
        self.key = schluessel(self.inhalt)
        self.gemerkt = {} if self.offen or neu_erzwingen else gemerkt(self.key)
        self.neu = {}

    def lauf(self, teil, befehl, cwd=WURZEL, env=None):
        """Einen Befehl laufen lassen, die ganze Ausgabe ablegen. Gibt (Status, Zeilen, Log, Rückgabewert) zurück."""
        code, aus = lauf(befehl, cwd=cwd, env=env)
        datei = ablage() / "log" / f"{self.key[:12]}-{re.sub(r'[^A-Za-z0-9]+', '-', teil)}-{os.getpid()}.log"
        datei.write_text(aus, encoding="utf-8")
        status = GRUEN if code == 0 else OFFEN if code is None else ROT
        zeilen = () if status == GRUEN else entscheidend(aus)
        if status != OFFEN:
            self.vormerken(teil, status)
        return status, zeilen, str(datei), code

    def vormerken(self, teil, status, notiz=""):
        self.neu[teil] = {"status": status, "zeit": time.time(), "notiz": notiz}


def woher(teile):
    zeit = time.strftime("%d.%m. %H:%M", time.localtime(min(t["zeit"] for t in teile)))
    return f"gemerkt vom {zeit}"


def aus_gemerktem(name, teile, text):
    notizen = "".join(f"; {n}" for n in dict.fromkeys(t["notiz"] for t in teile) if n)
    return Ergebnis(name, GRUEN, f"{text}, {woher(teile)}{notizen}")


OHNE_ENDE = "lief nicht zu Ende (Zeitgrenze oder nicht startbar)"


def pruefe_tests(stand, pfade, streng):
    umfang = "schnell" if harmlos(pfade) else "ganz"
    was = "ganze Suite" if umfang == "ganz" else "nur die schnellen Tests (alles Geänderte steht in HARMLOS)"
    ganz = stand.gemerkt.get("tests-ganz")   # die ganze Suite deckt die schnellen mit ab
    da = ganz or (stand.gemerkt.get("tests-schnell") if umfang == "schnell" else None)
    if da:
        frisch = [f for f in FRISCH if (WURZEL / f).is_file()]
        if frisch:
            code, aus = lauf(["node", "tools/tests.mjs", *frisch], env=umgebung(streng))
            if code != 0:
                status = OFFEN if code is None else ROT
                if status == ROT:
                    stand.vormerken("tests-ganz", ROT)
                return Ergebnis("Tests", status, f"{', '.join(frisch)} (frisch)", zeilen=entscheidend(aus))
        return aus_gemerktem("Tests", [da], "ganze Suite" if ganz else was)
    status, zeilen, log, _ = stand.lauf(f"tests-{umfang}", ["node", "tools/tests.mjs", *(["--schnell"] if umfang == "schnell" else [])],
                                        env=umgebung(streng))
    return Ergebnis("Tests", status, f"{was}; {OHNE_ENDE}" if status == OFFEN else was, zeilen=zeilen, log=log)


def stuecke_ordner():
    """{Ordner: Kennung} der offenen Stücke an der Wurzel."""
    ordner = {}
    for datei in sorted(WURZEL.glob("*/lied.toml")):
        try:
            ordner[datei.parent.name] = tomllib.loads(datei.read_text(encoding="utf-8")).get("kennung")
        except (OSError, ValueError):
            ordner[datei.parent.name] = None   # der Bau sagt, was daran nicht stimmt
    return ordner


def bloecke(inhalt):
    m = re.search(rb"stuecke:anfang.*?stuecke:ende", ohne_stempel(inhalt), re.S)
    return m.group(0) if m else b""


def bau_ziele(liste):
    """Was neu zu bauen ist: (Stück-Ordner oder {"alle"}, {"vorlage", "probestueck"}, nicht Baubares)."""
    ordner = stuecke_ordner()
    nach_kennung = {k: o for o, k in ordner.items() if k}
    stuecke, sonst, nicht = set(), set(), []
    for a in liste:
        p, oben = a.pfad, a.pfad.split("/")[0]
        if p.endswith(".md"):
            continue
        erzeugt = re.match(r"docs/(?:songs/([^/]+?)\.json|viewer/svg/(.+)-\d+\.svg|viewer/(.+)-schuettelei\.html|noten/(.+)-notensatz\.pdf)(\.enc)?$", p)
        if oben in ordner:
            stuecke.add(oben)
        elif p.endswith("/lied.toml") and a.art == "D" and p.count("/") == 1:
            stuecke.add("alle")
        elif p in NOTENWERKZEUG or p.startswith("tools/lilypond/"):
            stuecke.add("alle")
            sonst |= {"vorlage", "probestueck"}
        elif p.startswith("tools/vorlage/"):
            sonst.add("vorlage")
        elif p.startswith("tests/probestueck"):
            sonst.add("probestueck")
        elif p == "docs/songs/index.json" or (p == "docs/index.html" and bloecke(a.alt) != bloecke(a.neu)):
            stuecke.add("alle")
        elif erzeugt:
            kennung = next(g for g in erzeugt.groups()[:4] if g)
            if kennung in nach_kennung and not erzeugt.group(5):
                stuecke.add(nach_kennung[kennung])
            else:
                nicht.append(f"{p}: gehört zu keinem offenen Stück (geschützte baut die Action des privaten Repos)")
    return ({"alle"} if "alle" in stuecke else stuecke), sonst, nicht


def kopieren(ziel):
    dateien = [p for p in namen("ls-files", "-z", "--cached", "--others", "--exclude-standard") if os.path.lexists(WURZEL / p)]
    for p in dateien:
        (ziel / p).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(WURZEL / p, ziel / p, follow_symlinks=False)
    return dateien


def unterschiede(ziel, dateien):
    """Was der Bau in der Kopie anders gemacht hat als eingecheckt."""
    da = {(Path(w) / f).relative_to(ziel).as_posix() for w, ordner, dat in os.walk(ziel) for f in dat
          if "__pycache__" not in Path(w).parts}
    anders = [f"neu: {p}" for p in sorted(da - set(dateien))] + [f"fehlt: {p}" for p in sorted(set(dateien) - da)]
    for p in sorted(da & set(dateien)):
        a, b = (WURZEL / p).read_bytes(), (ziel / p).read_bytes()
        if a != b and not (uebernehmen.wird_gestempelt(p) and ohne_stempel(a) == ohne_stempel(b)):
            anders.append(f"anders: {p}")
    return anders


def baubefehl(*pakete):
    return ["uv", "run", *(x for p in pakete for x in ("--with", p)), "python"]


def uv_fehlt():
    """Warum hier gar nicht gebaut werden kann (oder None)."""
    code, aus = lauf([*baubefehl("lilypond"), "-c", "import lilypond"], env=umgebung())
    if code == 0:
        return None
    return "uv oder LilyPond fehlt: " + (aus.strip().split("\n")[-1] if aus.strip() else f"Rückgabe {code}")


def chrome_da():
    return any(shutil.which(n) for n in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser"))


def baue(stand, z, env):
    """Vorlage oder Probestück in einer eigenen Kopie."""
    with tempfile.TemporaryDirectory(prefix="vk-schranke-") as tmp:
        ziel = Path(tmp) / "stand"
        kopieren(ziel)
        if z == "vorlage":
            befehl = [*baubefehl("lilypond"), "tools/lied.py", "tools/vorlage", "--pruefen", "--web", "--docs", str(Path(tmp) / "docs")]
        else:
            befehl = [*baubefehl("lilypond", "pypdf", "cryptography"), "tests/probestueck.py"]
        status, zeilen, log, _ = stand.lauf(f"bau:{z}", befehl, cwd=ziel, env=env)
        return Ergebnis("Neubau", status, "", zeilen=zeilen, log=log)


def baue_stuecke(stand, ordner, env):
    """Stücke in einer Kopie neu bauen: kein Unterschied zum Eingecheckten."""
    with tempfile.TemporaryDirectory(prefix="vk-schranke-") as tmp:
        ziel = Path(tmp) / "stand"
        dateien = kopieren(ziel)
        pakete = ("lilypond", "pypdf", "cryptography") if ordner == ["alle"] else ("lilypond",)
        was = ["--alle"] if ordner == ["alle"] else [*ordner, "--pruefen"]
        name = "bau:" + ordner[0]
        status, zeilen, log, _ = stand.lauf(name, [*baubefehl(*pakete), "tools/lied.py", *was, "--web"], cwd=ziel, env=env)
        anders = unterschiede(ziel, dateien) if status == GRUEN else []
        if anders:
            status, zeilen = ROT, tuple(["Erzeugtes passt nicht zur Quelle – neu bauen, nie von Hand ändern:", *anders[:12]])
        stand.neu.pop(name, None)
        if status != OFFEN:
            for z in ordner:
                stand.vormerken(f"bau:{z}", status)
        return Ergebnis("Neubau", status, "", zeilen=zeilen, log=log)


def pruefe_bau(stand, liste):
    stuecke, sonst, nicht = bau_ziele(liste)
    geschuetzt = []
    if "alle" in stuecke:
        with contextlib.suppress(OSError, ValueError, KeyError):
            eintraege = json.loads((WURZEL / "docs" / "songs" / "index.json").read_text(encoding="utf-8"))["stuecke"]
            geschuetzt = [e["id"] for e in eintraege if e.get("protected")]
    offen = nicht + ([f"geschützte Stücke nicht neu gebaut ({', '.join(geschuetzt)}): das macht die Action des privaten Repos"] if geschuetzt else [])
    ziele = sorted(stuecke) + sorted(sonst)
    if not ziele:
        return Ergebnis("Neubau", OFFEN if nicht else UNNOETIG, nicht[0] if nicht else "keine Noten, kein Notenwerkzeug geändert"), offen
    name = lambda z: "alle Stücke" if z == "alle" else z
    da = {z: stand.gemerkt.get(f"bau:{z}") or (stand.gemerkt.get("bau:alle") if z not in SONSTIGE else None) for z in ziele}
    fehlen = [z for z in ziele if not da[z]]
    nicht_hier = {}   # Teil -> warum er hier nicht gebaut werden kann; der Rest wird trotzdem gebaut
    if fehlen and (grund := uv_fehlt()):
        nicht_hier = dict.fromkeys(fehlen, grund)
    elif "probestueck" in fehlen and not chrome_da():
        nicht_hier["probestueck"] = "Chrome/Chromium fehlt (das Probestück baut ein PDF)"
    baubar = [z for z in fehlen if z not in nicht_hier]
    env = umgebung()
    ordner = [z for z in baubar if z not in SONSTIGE]
    ergebnisse = [baue_stuecke(stand, ordner, env)] if ordner else []
    ergebnisse += [baue(stand, z, env) for z in baubar if z in SONSTIGE]
    text = ", ".join(map(name, ziele))
    gemerkt_ = [z for z in ziele if da[z]]
    if gemerkt_:
        ergebnisse.append(Ergebnis("Neubau", GRUEN))
        davon = "" if len(gemerkt_) == len(ziele) else f"; {', '.join(map(name, gemerkt_))} grün"
        text += f"{davon}, {woher([da[z] for z in gemerkt_])}"
    for grund in dict.fromkeys(nicht_hier.values()):
        text += f"; {grund} – offen: {', '.join(name(z) for z, g in nicht_hier.items() if g == grund)}"
    if any(e.status == OFFEN for e in ergebnisse):
        text += f"; {OHNE_ENDE}"
    if nicht_hier or nicht:   # ein nicht Baubares macht auch ein Grün zu „nicht prüfbar“
        ergebnisse.append(Ergebnis("Neubau", OFFEN, zeilen=tuple(nicht)))
    schlimm = min(ergebnisse, key=lambda e: (ROT, OFFEN, GRUEN).index(e.status))   # der schlechteste Teil zählt
    return Ergebnis("Neubau", schlimm.status, text, zeilen=schlimm.zeilen, log=schlimm.log), offen


def pruefe_layout(stand, liste, basis):
    if not any(a.pfad.startswith("docs/") for a in liste):
        return Ergebnis("Layout", UNNOETIG, "unter docs/ nichts geändert")
    werkzeug = ["node", "tools/layout-pruefen.cjs"]
    code, aus = lauf([*werkzeug, "--geaendert", basis, "--liste"], env=umgebung())
    if code != 0:
        return Ergebnis("Layout", OFFEN, "die berührten Seiten lassen sich nicht bestimmen", zeilen=entscheidend(aus))
    seiten = sorted(z.strip() for z in aus.split("\n") if z.strip().endswith(".html") and not z.startswith("#"))
    ohne = "".join(f"; {z[2:]}" for z in aus.split("\n") if z.startswith("# ohne Messung"))
    if not seiten:
        return Ergebnis("Layout", UNNOETIG, "keine gemessene Seite berührt" + ohne)
    text = f"{len(seiten)} Seiten: {', '.join(seiten[:4])}{' …' if len(seiten) > 4 else ''}{ohne}"
    da = {s: stand.gemerkt.get(f"layout:{s}") for s in seiten}
    fehlen = [s for s, t in da.items() if not t]
    gruen = [t for t in da.values() if t]
    if not fehlen:
        return aus_gemerktem("Layout", gruen, text)
    status, zeilen, log, code = stand.lauf("layout", [*werkzeug, "--html", ",".join(fehlen)], env=umgebung())
    stand.neu.pop("layout", None)
    if code is None or code == 2:
        warum = OHNE_ENDE if code is None else "Browser oder Treiber fehlt"
        if gruen:
            warum += f"; {len(gruen)} von {len(seiten)} Seiten grün, {woher(gruen)}"
        return Ergebnis("Layout", OFFEN, f"{warum} – offen: {', '.join(fehlen)}", zeilen=zeilen, log=log)
    # eine Wartezeit lief ab und gelang erst allein: gilt, wird aber genannt
    notiz = "".join(z.strip() for z in Path(log).read_text(encoding="utf-8").split("\n") if z.startswith("erst im zweiten Anlauf"))
    for s in fehlen:
        stand.vormerken(f"layout:{s}", status, notiz)
    return Ergebnis("Layout", status, text + (f"; {notiz}" if notiz else ""), zeilen=zeilen, log=log)


# ---------- Einstufung (E-2) ----------

def eingebunden(start=KERN, lies=lambda p: (WURZEL / p).read_text(encoding="utf-8")):
    """Alles, was der Kern einbindet, samt ihm selbst."""
    gesehen, offen = set(start), list(start)
    while offen:
        datei = offen.pop()
        try:
            text = lies(datei)
        except OSError:
            continue
        for ziel in re.findall(r"""(?:\bfrom\s+|\bimport\s*\(?\s*|new URL\(\s*)["'](\.{1,2}/[^"'?#]+\.m?js)""", text):
            pfad = posixpath.normpath(posixpath.join(posixpath.dirname(datei), ziel))
            if pfad not in gesehen:
                gesehen.add(pfad)
                offen.append(pfad)
    return gesehen


def als_text(inhalt):
    """Der Text ohne Versionsstempel – oder None bei einer Binärdatei."""
    if b"\0" in inhalt:
        return None
    try:
        return stempel.ohne(inhalt.decode("utf-8"))
    except UnicodeDecodeError:
        return None


def einstufen(liste, gebunden, alles_gruen):
    """Reine Funktion: („klein“ oder „größer“, Grund). „klein“ nur, wenn alles dafür spricht."""
    gruende, zeilen, zeichen = [], 0, 0
    if not liste:
        gruende.append("keine Änderung gegen main zu sehen")
    if not alles_gruen:
        gruende.append("eine Prüfung ist nicht grün")
    for a in liste:
        p, name = a.pfad, posixpath.basename(a.pfad)
        if a.art != "M":
            gruende.append(f"{ {'A': 'neue', 'D': 'gelöschte'}.get(a.art, 'in der Art geänderte')} Datei {p}")
        if a.modus:
            gruende.append(f"Dateirechte geändert: {p}")
        if not (p.startswith(KLEIN_ORDNER) or p.endswith(".md") and not p.startswith(".claude/")):
            gruende.append(f"außerhalb von docs/, tests/, konzept/ und der Doku: {p}")
        if p in gebunden:
            gruende.append(f"Erkennung, Bewertung, Mikrofon oder Schutz: {p}")
        if (name.endswith((".ly", ".ily", ".enc")) or name == "lied.toml"
                or p.startswith(("docs/songs/", "docs/noten/", "docs/viewer/svg/"))
                or p.startswith("docs/viewer/") and name.endswith("-schuettelei.html")):
            gruende.append(f"Noten oder daraus Erzeugtes: {p}")
        alt, neu = als_text(a.alt), als_text(a.neu)
        if alt is None or neu is None:
            gruende.append(f"Binärdatei {p}")
            continue
        vorher, nachher = alt.splitlines(), neu.splitlines()
        schritte = difflib.SequenceMatcher(None, vorher, nachher, autojunk=False).get_opcodes()
        anders = [s for s in schritte if s[0] != "equal"]
        zeilen += sum(max(i2 - i1, j2 - j1) for _, i1, i2, j1, j2 in anders)
        zeichen += sum(max(sum(map(len, vorher[i1:i2])), sum(map(len, nachher[j1:j2]))) for _, i1, i2, j1, j2 in anders)
        if p.startswith("tests/"):
            if any(art in ("replace", "delete") for art, *_ in schritte):
                gruende.append(f"in Tests etwas entfernt oder geändert: {p}")
            dazu = [z for art, _, _, j1, j2 in schritte if art == "insert" for z in neu.splitlines()[j1:j2]]
            if any(re.search(r"\b(skip|todo|only)\b", z) for z in dazu):
                gruende.append(f"in Tests ein skip, todo oder only dazu: {p}")
    if len(liste) > MAX_DATEIEN:
        gruende.append(f"{len(liste)} Dateien (klein höchstens {MAX_DATEIEN})")
    if zeilen > MAX_ZEILEN:
        gruende.append(f"{zeilen} Zeilen (klein höchstens {MAX_ZEILEN})")
    if zeichen > MAX_ZEICHEN:
        gruende.append(f"{zeichen} Zeichen (klein höchstens {MAX_ZEICHEN})")
    if not gruende:
        return "klein", f"{len(liste)} Dateien, {zeilen} Zeilen"
    gruende = list(dict.fromkeys(gruende))
    return "größer", "; ".join(gruende[:3]) + (f"; und {len(gruende) - 3} weitere Gründe" if len(gruende) > 3 else "")


# ---------- Lauf ----------

def zeile(e):
    zeit = "" if e.status == UNNOETIG else f"{e.dauer:6.1f} s"
    if e.gewartet >= 1:
        zeit = uebernehmen.mit_wartezeit(e.dauer, e.gewartet)   # tools/uebernehmen.py liest das Warten hier ab
    print(f"  {e.name:<10} {'ROT' if e.status == ROT else e.status:<14}{zeit:<9} {e.text}", flush=True)
    if e.status != GRUEN and e.zeilen:
        for z in e.zeilen:
            print(f"      {z.replace(str(WURZEL), '.')}")
    if e.status in (ROT, OFFEN) and e.log:
        print(f"      ganze Ausgabe: {e.log}", flush=True)


def druckbild_hinweis(liste):
    geaendert = {a.pfad for a in liste}
    for ordner, kennung in stuecke_ordner().items():
        if geaendert & {f"{ordner}/noten.ly", f"{ordner}/notensatz.ly"} and not any(p.startswith(f"{ordner}/pdf/") for p in geaendert):
            return f"{ordner}: Noten geändert, aber kein PDF – ändert sich das Druckbild, fehlen pdf/ und docs/noten/ ({kennung})"
    return None


@dataclass
class Bezug:
    zweig: str            # Name des Zweigs ("" ohne Zweig)
    auf_main: bool
    basis: str            # danach richtet sich, was läuft
    spitze: str           # der einzustufende Zweig (--zweig), sonst None
    zweig_basis: str      # gemeinsamer Stand mit main (auf main: None)


def bezug(a):
    """Wo wir stehen und wogegen verglichen wird."""
    zweig_name = a.kopie if IN_KOPIE else subprocess.run(["git", "symbolic-ref", "--short", "-q", "HEAD"], cwd=WURZEL,
                                                        capture_output=True, encoding="utf-8").stdout.strip()
    auf_main = a.direkt or zweig_name == "main" and not a.uebernahme
    main_da = git_ja("show-ref", "--verify", "-q", MAIN)
    if not main_da and not a.basis:
        raise Fehler("es gibt keinen Zweig main, gegen den sich vergleichen ließe (--basis angeben)")
    if a.basis:
        basis = sha(a.basis)
    elif auf_main:
        basis = git("merge-base", "refs/remotes/origin/main", "HEAD").strip() if git_ja("show-ref", "--verify", "-q", "refs/remotes/origin/main") else sha("HEAD")
    else:
        basis = git("merge-base", MAIN, "HEAD").strip()
    spitze = sha(a.zweig) if a.zweig else None
    zweig_basis = None if auf_main or not main_da else git("merge-base", MAIN, spitze or "HEAD").strip()
    return Bezug(zweig_name, auf_main, basis, spitze, zweig_basis)


def frische_pruefungen(a, b):
    """Die billigen Prüfungen, gleichzeitig; gibt sie aus und zurück."""
    streng = a.uebernahme or b.auf_main
    frisch = [lambda: pruefe_stempel(streng), lambda: pruefe_todo(b.zweig_basis, b.spitze)]
    if not a.uebernahme and not b.auf_main:
        frisch.append(pruefe_uebernahme)
    with ThreadPoolExecutor(len(frisch)) as pool:
        ergebnisse = list(pool.map(gemessen, frisch))
    for e in ergebnisse:
        zeile(e)
    return ergebnisse


def nur_einstufen(a):
    """--einstufung: die billigen Prüfungen und die Einstufung am Worktree. Keine Tests, kein Neubau, kein Layout, nichts
    gemerkt – und bewusst ohne die Zeile „Stand … Kennung“, an der tools/uebernehmen.py eine Prüfung erkennt."""
    b = bezug(a)
    kopf = sha("HEAD")[:7]
    offen = bool(git("status", "--porcelain", "--untracked-files=all").strip())
    liste = aenderungen(b.basis)
    print(f"Schranke, NUR EINSTUFUNG: {b.zweig or 'ohne Zweig'} bei {kopf}, gegen {b.basis[:7]}: {len(liste)} Dateien geändert")
    if offen:
        print("  Es gibt uncommittete Änderungen: eingestuft ist der Arbeitsbaum.")
    ergebnisse = frische_pruefungen(a, b)
    for name in ("Tests", "Neubau", "Layout"):
        print(f"  {name:<10} NICHT GELAUFEN")
    rot = any(e.status == ROT for e in ergebnisse)
    offene = any(e.status == OFFEN for e in ergebnisse)
    klasse, grund = einstufen(aenderungen(b.zweig_basis or b.basis, b.spitze), eingebunden(), not rot and not offene)
    print("Für den Bericht:")
    print(f"  Nur eingestuft, Kopf {kopf}{' mit uncommitteten Änderungen' if offen else ''}: "
          + "; ".join(f"{e.name} {'ROT – ' + e.text if e.status == ROT else e.status}" for e in ergebnisse))
    print("  TESTS, NEUBAU UND LAYOUT SIND NICHT GELAUFEN – geprüft ist damit nichts davon (voll: python3 tools/schranke.py).")
    hinweis = druckbild_hinweis(liste)
    if hinweis:
        print(f"  Hinweis: {hinweis}")
    print(f"  Einstufung: {klasse} – {grund}")
    return 1 if rot else 2 if offene else 0


def pruefen(a):
    b = bezug(a)
    zweig_name, basis, spitze, zweig_basis = b.zweig, b.basis, b.spitze, b.zweig_basis

    stand = Stand(a.neu)
    liste = aenderungen(basis)
    pfade = [x.pfad for x in liste]
    wo = "Übernahme" if a.uebernahme else "direkter Commit" if a.direkt else zweig_name or "ohne Zweig"
    print(f"Schranke: {wo} bei {stand.sha[:7]}, gegen {basis[:7]}: {len(liste)} Dateien geändert")
    if stand.offen:
        print("  Es gibt uncommittete Änderungen: geprüft wird der Arbeitsbaum, gemerkt wird nichts.")
    ignoriert = sorted(k for k in os.environ if k.startswith("VK_") and k not in OHNE_EINFLUSS)
    if ignoriert:
        print(f"  Für die Läufe der Schranke ignoriert: {', '.join(ignoriert)}")

    streng = a.uebernahme or b.auf_main
    ergebnisse = frische_pruefungen(a, b)

    offen = []

    def bau():
        e, nicht = pruefe_bau(stand, liste)
        offen.extend(nicht)
        return e

    # nacheinander: höchstens ein schwerer Lauf gleichzeitig. Die Rechner-Sperre nehmen tests.mjs und layout-pruefen.cjs
    # selbst – nähme die Schranke sie auch, warteten sie auf sich selbst.
    for f in (lambda: pruefe_tests(stand, pfade, streng), bau, lambda: pruefe_layout(stand, liste, basis)):
        e = gemessen(f)
        zeile(e)
        ergebnisse.append(e)

    if not stand.offen:
        if sha("HEAD") != stand.sha or git("status", "--porcelain", "--untracked-files=all").strip():
            e = Ergebnis("Stand", OFFEN, "ein Lauf hat Dateien im geprüften Stand verändert – nichts gemerkt")
            zeile(e)
            ergebnisse.append(e)
        else:
            merken(stand.key, stand.neu)

    rot = [e.name for e in ergebnisse if e.status == ROT]
    ungeprueft = [f"{e.name}: {e.text}" for e in ergebnisse if e.status == OFFEN] + offen
    urteil = f"ROT ({', '.join(rot)})" if rot else "nicht vollständig prüfbar" if any(e.status == OFFEN for e in ergebnisse) else "grün"
    klasse, grund = einstufen(aenderungen(zweig_basis or basis, spitze), eingebunden(), urteil == "grün")

    print("Für den Bericht:")
    print(f"  Stand {stand.sha[:7]}{' mit uncommitteten Änderungen' if stand.offen else ''}, Kennung {stand.inhalt[:12]}: {urteil}")
    print("  " + "; ".join(f"{e.name} {'ROT' if e.status == ROT else e.status}" + (f" ({e.text})" if e.name in ("Tests", "Neubau", "Layout") and (e.status != UNNOETIG or ";" in e.text) else "")
                           for e in ergebnisse))
    print(f"  Nicht geprüft: {'; '.join(ungeprueft) if ungeprueft else 'nichts von dem, was die Schranke prüft'}")
    hinweis = druckbild_hinweis(liste)
    if hinweis:
        print(f"  Hinweis: {hinweis}")
    print(f"  Einstufung: {klasse} – {grund}")
    return 1 if rot else 2 if any(e.status == OFFEN for e in ergebnisse) else 0


def main():
    global IN_KOPIE
    p = argparse.ArgumentParser(description="Den Stand dieses Worktrees prüfen.", epilog="Näheres im Kopf der Datei.")
    p.add_argument("--neu", action="store_true", help="auch Grünes neu prüfen")
    p.add_argument("--einstufung", action="store_true", help="nur Einstufung und die billigen Prüfungen – keine Tests, kein Neubau, kein Layout")
    p.add_argument("--basis", metavar="REF", help="statt des gemeinsamen Stands mit main: dagegen richtet sich, was läuft")
    p.add_argument("--zweig", metavar="REF", help="diesen Zweig einstufen (in der Übernahme)")
    p.add_argument("--uebernahme", action="store_true", help="in der Wegwerf-Kopie der Übernahme: strenger Stempel")
    p.add_argument("--direkt", action="store_true", help="in der Wegwerf-Kopie von uebernehmen.py --direkt: wie auf main")
    p.add_argument("--kopie", help=argparse.SUPPRESS)   # Aufruf in der eigenen sauberen Kopie; der Wert: Name des Zweigs
    try:
        a = p.parse_args()
        if a.einstufung and (a.neu or a.uebernahme or a.direkt):
            p.error("--einstufung prüft nichts – nicht zusammen mit --neu, --uebernahme oder --direkt")
    except SystemExit as e:
        return 0 if e.code == 0 else 2
    IN_KOPIE = a.kopie is not None
    for s in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        signal.signal(s, abbrechen)
    try:
        if a.einstufung:
            return nur_einstufen(a)
        if not IN_KOPIE:
            reste_wegraeumen()
            if not git("status", "--porcelain", "--untracked-files=all").strip():
                return in_sauberer_kopie(sys.argv[1:])
        return pruefen(a)
    except (Fehler, uebernehmen.Abbruch) as e:
        print(f"Schranke: {e}")
        return 2


if __name__ == "__main__":
    sys.exit(main())
