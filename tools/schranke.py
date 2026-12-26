#!/usr/bin/env python3
"""Die Schranke: prüft in einem Aufruf, was sich am Stand dieses Worktrees rechnen lässt, merkt das Ergebnis je Stand und
stuft den Diff ein (Konzept konzept/offen/schneller-arbeiten.md, Abschnitt 3.3; Entscheidung E-2).

    python3 tools/schranke.py            # prüfen; was am selben Stand schon geprüft ist, kommt aus dem Gemerkten
    python3 tools/schranke.py --neu      # nichts aus dem Gemerkten nehmen (etwa nach einem roten Lauf, der Zufall war)

Was läuft, richtet sich nach den geänderten Dateien seit dem gemeinsamen Stand mit `main` (auf `main` selbst: seit
`origin/main`), Verweise, die sich nur im Versionsstempel unterscheiden, zählen nicht:

  immer, immer frisch   Stempel (im Zweig nur in sich stimmig, auf `main` aktuell), Form von TODO.md und dass ein Zweig sie
                        nicht ändert, Übernehmbarkeit nach `main`, der Test über den Git-Verlauf (FRISCH)
  Tests                 die ganze Suite; die langsamen Dateien entfallen nur, wenn jede geänderte Datei auf der Liste
                        HARMLOS steht
  Neubau-Vergleich      nur bei Noten oder Notenwerkzeug, in einer Kopie: kein Unterschied zum Eingecheckten
  Layout-Prüfung        nur die Seiten, die der Diff unter docs/ berührt

Gemerkt wird unter dem gemeinsamen `.git/schranke/` (alle Worktrees sehen es), nur für committete Stände. Die Kennung geht
über den ganzen Inhalt ohne die Versionsstempel und ohne TODO.md – so hat der Zweig nach Merge, Abhaken und Stempeln
dieselbe Kennung, solange `main` sich nicht bewegt hat, und tools/uebernehmen.py lässt die Suite nicht noch einmal laufen.
Was Stempel, TODO.md und Git-Verlauf liest, gehört deshalb zu den frischen Prüfungen.

Rückgabewert: 0 grün, 1 rot, 2 etwas ist nicht prüfbar (kein Browser, kein uv, Stand während des Laufs geändert …).

Für die Übernahme (tools/uebernehmen.py, in ihrer Wegwerf-Kopie): --uebernahme (strenger Stempel, schon gemergt),
--basis <veröffentlichter Stand> (danach richtet sich, was läuft) und --zweig <Spitze des Zweigs> (den stuft sie ein).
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

# Einstufung (E-2): „klein“ nur innerhalb dieser Grenzen
MAX_ZEILEN, MAX_DATEIEN = 40, 5
KERN = ("docs/js/erkennung.js", "docs/js/bewertung.js", "docs/js/schutz.js")

GEMERKT_HOECHSTENS, GEMERKT_TAGE = 40, 30

GRUEN, ROT, OFFEN, UNNOETIG = "grün", "rot", "nicht prüfbar", "nicht nötig"


@dataclass
class Aenderung:
    pfad: str
    art: str              # M geändert, A neu, D gelöscht, R umbenannt, T Art gewechselt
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


KINDER = set()


def lauf(befehl, cwd=WURZEL, env=None):
    """(Rückgabewert, Ausgabe). Immer über eine Pipe: uv (Snap) schreibt in Dateien unter /tmp nichts. In der eigenen
    Prozessgruppe, damit ein Abbruch der Übernahme die Kinder mitnimmt."""
    try:
        p = subprocess.Popen(befehl, cwd=cwd, env=env, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT)
    except OSError as e:
        return None, f"{befehl[0]} lässt sich nicht starten: {e.strerror}"
    KINDER.add(p)
    try:
        aus = p.communicate()[0].decode("utf-8", "replace")
    finally:
        KINDER.discard(p)
    return p.returncode, aus


def abbrechen(signum, _rahmen):
    for p in list(KINDER):
        with contextlib.suppress(OSError):
            p.terminate()
    print("Abgebrochen – nichts gemerkt.", flush=True)
    os._exit(130)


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
    teile = git("diff", "--raw", "-z", "--no-abbrev", "-M", basis, *([spitze] if spitze else [])).split("\0")
    liste, i = [], 0
    while i < len(teile) - 1:
        kopf = teile[i].lstrip(":").split()
        art = kopf[4][0]
        if art in "RC":
            quelle, pfad, i = teile[i + 1], teile[i + 2], i + 3
        else:
            quelle = pfad = teile[i + 1]
            i += 2
        alt = b"" if art == "A" else git("cat-file", "blob", kopf[2], roh=True)
        neu = b""
        if art != "D":
            if spitze:
                neu = git("cat-file", "blob", kopf[3], roh=True)
            else:
                datei = WURZEL / pfad
                neu = os.readlink(datei).encode() if datei.is_symlink() else datei.read_bytes() if datei.is_file() else b""
        a = Aenderung(pfad, art, alt, neu, modus=art == "M" and kopf[0] != kopf[1])
        if art in "DR" and quelle != pfad:
            a.art = "R"
        if not (a.art == "M" and not a.modus and uebernehmen.wird_gestempelt(pfad) and ohne_stempel(alt) == ohne_stempel(neu)):
            liste.append(a)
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
    seit = time.monotonic()
    e = f()
    e.dauer = time.monotonic() - seit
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
    """Dazu, was außer dem Inhalt ein Ergebnis bestimmt: Node, die VK_…-Variablen (VK_STEMPEL nicht: den Stempel prüft die
    Schranke immer frisch) und die Fassung dieses Werkzeugs."""
    code, node = lauf(["node", "--version"])
    teile = [inhalt, node.strip() if code == 0 else "ohne node", hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),
             sorted((k, w) for k, w in os.environ.items() if k.startswith("VK_") and k != "VK_STEMPEL")]
    return hashlib.sha256(json.dumps(teile).encode()).hexdigest()[:40]


def summe(eintrag):
    return hashlib.sha256(json.dumps(eintrag, sort_keys=True).encode()).hexdigest()


def gemerkt(key):
    """Die gemerkten Teilergebnisse. Fehlt die Datei oder ist sie beschädigt, gilt: nichts gemerkt."""
    try:
        e = json.loads((ablage() / f"{key}.json").read_text(encoding="utf-8"))
        pruefsumme = e.pop("summe")
        if pruefsumme != summe(e) or e["format"] != 1 or e["schluessel"] != key:
            return {}
        if not all(t["status"] in (GRUEN, ROT) and isinstance(t["zeit"], float) for t in e["teile"].values()):
            return {}
        return e["teile"]
    except (OSError, ValueError, KeyError, TypeError, AttributeError):
        return {}


def merken(key, neu, seit):
    """Teilergebnisse dazuschreiben. Ein Rot, das ein gleichzeitiger Lauf seit `seit` gemerkt hat, überschreibt kein Grün."""
    if not neu:
        return
    o = ablage()
    with open(o / "schloss", "a+", encoding="utf-8") as schloss:
        fcntl.flock(schloss, fcntl.LOCK_EX)
        teile = gemerkt(key)
        for name, teil in neu.items():
            da = teile.get(name)
            if not (da and da["status"] == ROT and da["zeit"] >= seit and teil["status"] == GRUEN):
                teile[name] = teil
        e = {"format": 1, "schluessel": key, "teile": teile}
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
        if block or re.search(r"✖|^not ok|Meldung\(en\)|veraltet", z):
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
        self.seit = time.time()

    def lauf(self, teil, befehl, cwd=WURZEL, env=None):
        """Einen Befehl laufen lassen, die ganze Ausgabe ablegen. Gibt (Status, Zeilen, Log) zurück; gemerkt werden nur
        eindeutige Ergebnisse (Rückgabe 0 oder 1)."""
        code, aus = lauf(befehl, cwd=cwd, env=env)
        datei = ablage() / "log" / f"{self.key[:12]}-{re.sub(r'[^A-Za-z0-9]+', '-', teil)}-{os.getpid()}.log"
        datei.write_text(aus, encoding="utf-8")
        status = GRUEN if code == 0 else OFFEN if code is None else ROT
        zeilen = () if status == GRUEN else entscheidend(aus)
        if code in (0, 1):
            self.vormerken(teil, status, zeilen, str(datei))
        return status, zeilen, str(datei), code

    def vormerken(self, teil, status, zeilen=(), log="", notiz=""):
        self.neu[teil] = {"status": status, "zeit": time.time(), "zeilen": list(zeilen), "log": log, "notiz": notiz}


def woher(teile):
    zeit = time.strftime("%d.%m. %H:%M", time.localtime(min(t["zeit"] for t in teile)))
    return f"gemerkt vom {zeit}"


def aus_gemerktem(name, teile, text):
    rot = [t for t in teile if t["status"] == ROT]
    erster = (rot or teile)[0]
    notizen = "".join(f"; {n}" for n in dict.fromkeys(t.get("notiz") for t in teile) if n)
    return Ergebnis(name, ROT if rot else GRUEN, f"{text}, {woher(teile)}{notizen}" + (" (--neu prüft noch einmal)" if rot else ""),
                    zeilen=tuple(erster["zeilen"]) if rot else (), log=erster["log"] if rot else "")


def pruefe_tests(stand, pfade, streng):
    umfang = "schnell" if harmlos(pfade) else "ganz"
    was = "ganze Suite" if umfang == "ganz" else "nur die schnellen Tests (alles Geänderte steht in HARMLOS)"
    ganz, schnell = stand.gemerkt.get("tests-ganz"), stand.gemerkt.get("tests-schnell")
    # die ganze Suite deckt die schnellen mit ab; ein gemerktes Rot der ganzen gilt immer
    da = ganz if ganz and (umfang == "ganz" or ganz["status"] == ROT or not schnell) else schnell if umfang == "schnell" else None
    if da:
        e = aus_gemerktem("Tests", [da], "ganze Suite" if da is ganz else was)
        frisch = [f for f in FRISCH if (WURZEL / f).is_file()]
        if e.status == GRUEN and frisch:
            code, aus = lauf(["node", "tools/tests.mjs", *frisch], env=umgebung(streng))
            if code != 0:
                return Ergebnis("Tests", ROT, f"{', '.join(frisch)} (frisch)", zeilen=entscheidend(aus))
        return e
    status, zeilen, log, _ = stand.lauf(f"tests-{umfang}", ["node", "tools/tests.mjs", *(["--schnell"] if umfang == "schnell" else [])],
                                        env=umgebung(streng))
    return Ergebnis("Tests", status, was, zeilen=zeilen, log=log)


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
        elif p.endswith("/lied.toml") and a.art in "DR" and p.count("/") == 1:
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


def bau_fehlt(mit_chrome):
    """Warum hier nicht gebaut werden kann (oder None)."""
    code, aus = lauf([*baubefehl("lilypond"), "-c", "import lilypond"], env=umgebung())
    if code != 0:
        return "uv oder LilyPond fehlt: " + (aus.strip().split("\n")[-1] if aus.strip() else f"Rückgabe {code}")
    if mit_chrome and not any(shutil.which(n) for n in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser")):
        return "Chrome/Chromium fehlt (das Probestück baut ein PDF)"
    return None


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
    da = {z: stand.gemerkt.get(f"bau:{z}") or (stand.gemerkt.get("bau:alle") if z not in ("vorlage", "probestueck") else None) for z in ziele}
    fehlen = [z for z in ziele if not da[z]]
    text = ", ".join("alle Stücke" if z == "alle" else z for z in ziele)
    ergebnisse = [aus_gemerktem("Neubau", [t for t in da.values() if t], text)] if len(fehlen) < len(ziele) else []
    grund = bau_fehlt("probestueck" in fehlen) if fehlen else None
    if grund:
        return Ergebnis("Neubau", OFFEN, grund), offen
    env = umgebung()
    ordner = [z for z in fehlen if z not in ("vorlage", "probestueck")]
    if ordner:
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
                    stand.vormerken(f"bau:{z}", status, zeilen, log)
            ergebnisse.append(Ergebnis("Neubau", status, "", zeilen=zeilen, log=log))
    for z in (z for z in fehlen if z in ("vorlage", "probestueck")):
        with tempfile.TemporaryDirectory(prefix="vk-schranke-") as tmp:
            ziel = Path(tmp) / "stand"
            kopieren(ziel)
            if z == "vorlage":
                befehl = [*baubefehl("lilypond"), "tools/lied.py", "tools/vorlage", "--pruefen", "--web", "--docs", str(Path(tmp) / "docs")]
            else:
                befehl = [*baubefehl("lilypond", "pypdf", "cryptography"), "tests/probestueck.py"]
            status, zeilen, log, _ = stand.lauf(f"bau:{z}", befehl, cwd=ziel, env=env)
            ergebnisse.append(Ergebnis("Neubau", status, "", zeilen=zeilen, log=log))
    if not fehlen:
        text += f", {woher(list(da.values()))}"
    # der schlechteste Teil zählt; ein nicht Baubares macht auch ein Grün zu „nicht prüfbar“
    if nicht:
        ergebnisse.append(Ergebnis("Neubau", OFFEN, "", zeilen=tuple(nicht)))
    schlimm = min(ergebnisse, key=lambda e: (ROT, OFFEN, GRUEN).index(e.status))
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
    da = [stand.gemerkt.get(f"layout:{s}") for s in seiten]
    fehlen = [s for s, t in zip(seiten, da) if not t]
    if not fehlen or any(t and t["status"] == ROT for t in da):
        return aus_gemerktem("Layout", [t for t in da if t], text)
    status, zeilen, log, code = stand.lauf("layout", [*werkzeug, "--html", ",".join(fehlen)], env=umgebung())
    stand.neu.pop("layout", None)
    if code == 2:
        return Ergebnis("Layout", OFFEN, "Browser oder Treiber fehlt", zeilen=zeilen, log=log)
    # eine Wartezeit lief ab und gelang erst allein: gilt, wird aber genannt
    notiz = "".join(z.strip() for z in Path(log).read_text(encoding="utf-8").split("\n") if z.startswith("erst im zweiten Anlauf"))
    if code in (0, 1):
        for s in fehlen:
            stand.vormerken(f"layout:{s}", status, zeilen, log, notiz)
    return Ergebnis("Layout", status, text + (f"; {notiz}" if notiz else ""), zeilen=zeilen, log=log)


# ---------- Einstufung (E-2) ----------

def eingebunden(start=KERN, lies=lambda p: (WURZEL / p).read_text(encoding="utf-8")):
    """Alles, was Erkennung, Bewertung und schutz.js einbinden, samt ihnen selbst."""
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
    gruende, zeilen = [], 0
    if not liste:
        gruende.append("keine Änderung gegen main zu sehen")
    if not alles_gruen:
        gruende.append("eine Prüfung ist nicht grün")
    for a in liste:
        p, name = a.pfad, posixpath.basename(a.pfad)
        if a.art != "M":
            gruende.append(f"{ {'A': 'neue', 'D': 'gelöschte', 'R': 'umbenannte'}.get(a.art, 'in der Art geänderte')} Datei {p}")
        if a.modus:
            gruende.append(f"Dateirechte geändert: {p}")
        if p.startswith(("tools/", ".claude/", "film/", ".github/")):
            gruende.append(f"{p.split('/')[0]}/ geändert")
        if p in gebunden:
            gruende.append(f"Erkennung, Bewertung oder Schutz: {p}")
        if (name.endswith((".ly", ".ily", ".enc")) or name in ("lied.toml", "besetzung.toml")
                or p.startswith(("docs/songs/", "docs/noten/", "docs/viewer/svg/")) or "/pdf/" in p
                or p.startswith("docs/viewer/") and name.endswith("-schuettelei.html")):
            gruende.append(f"Noten oder daraus Erzeugtes: {p}")
        alt, neu = als_text(a.alt), als_text(a.neu)
        if alt is None or neu is None:
            gruende.append(f"Binärdatei {p}")
            continue
        schritte = difflib.SequenceMatcher(None, alt.splitlines(), neu.splitlines(), autojunk=False).get_opcodes()
        zeilen += sum(max(i2 - i1, j2 - j1) for art, i1, i2, j1, j2 in schritte if art != "equal")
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
    if not gruende:
        return "klein", f"{len(liste)} Dateien, {zeilen} Zeilen"
    gruende = list(dict.fromkeys(gruende))
    return "größer", "; ".join(gruende[:3]) + (f"; und {len(gruende) - 3} weitere Gründe" if len(gruende) > 3 else "")


# ---------- Lauf ----------

def zeile(e):
    zeit = "" if e.status == UNNOETIG else f"{e.dauer:6.1f} s"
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


def pruefen(a):
    zweig_name = subprocess.run(["git", "symbolic-ref", "--short", "-q", "HEAD"], cwd=WURZEL, capture_output=True, encoding="utf-8").stdout.strip()
    auf_main = zweig_name == "main" and not a.uebernahme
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

    stand = Stand(a.neu)
    liste = aenderungen(basis)
    pfade = [x.pfad for x in liste]
    wo = "Übernahme" if a.uebernahme else zweig_name or "ohne Zweig"
    print(f"Schranke: {wo} bei {stand.sha[:7]}, gegen {basis[:7]}: {len(liste)} Dateien geändert")
    if stand.offen:
        print("  Es gibt uncommittete Änderungen: geprüft wird der Arbeitsbaum, gemerkt wird nichts.")
    ignoriert = sorted(k for k in os.environ if k.startswith("VK_") and k != "VK_STEMPEL")
    if ignoriert:
        print(f"  Für die Läufe der Schranke ignoriert: {', '.join(ignoriert)}")

    streng = a.uebernahme or auf_main
    frisch = [lambda: pruefe_stempel(streng), lambda: pruefe_todo(zweig_basis, spitze)]
    if not a.uebernahme and not auf_main:
        frisch.append(pruefe_uebernahme)
    with ThreadPoolExecutor(len(frisch)) as pool:
        ergebnisse = list(pool.map(gemessen, frisch))
    for e in ergebnisse:
        zeile(e)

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
            e = Ergebnis("Stand", OFFEN, "während der Prüfung hat sich der Worktree geändert – nichts gemerkt, noch einmal aufrufen")
            zeile(e)
            ergebnisse.append(e)
        else:
            merken(stand.key, stand.neu, stand.seit)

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
    p = argparse.ArgumentParser(description="Den Stand dieses Worktrees prüfen.", epilog="Näheres im Kopf der Datei.")
    p.add_argument("--neu", action="store_true", help="nichts aus dem Gemerkten nehmen")
    p.add_argument("--basis", metavar="REF", help="statt des gemeinsamen Stands mit main: dagegen richtet sich, was läuft")
    p.add_argument("--zweig", metavar="REF", help="diesen Zweig einstufen (in der Übernahme)")
    p.add_argument("--uebernahme", action="store_true", help="in der Wegwerf-Kopie der Übernahme: strenger Stempel")
    try:
        a = p.parse_args()
    except SystemExit as e:
        return 0 if e.code == 0 else 2
    for s in (signal.SIGINT, signal.SIGTERM, signal.SIGHUP):
        signal.signal(s, abbrechen)
    try:
        return pruefen(a)
    except Fehler as e:
        print(f"Schranke: {e}")
        return 2


if __name__ == "__main__":
    sys.exit(main())
