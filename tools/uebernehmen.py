#!/usr/bin/env python3
"""Einen fertigen Zweig nach `main` übernehmen und veröffentlichen – mit einem Befehl, im Haupt-Checkout auf `main`.

    python3 tools/uebernehmen.py <zweig>                             # übernehmen und veröffentlichen
    python3 tools/uebernehmen.py <zweig> --erledigt TD-7 '<Text>'    # dabei TD-7 in TODO.md abhaken (mehrfach möglich)
    python3 tools/uebernehmen.py <zweig> --trocken                   # Vorprüfung und Probe-Merge: was würde geschehen?
    python3 tools/uebernehmen.py <zweig> --trotz-nicht-pruefbar      # veröffentlichen, obwohl die Schranke etwas nicht prüfen konnte
    python3 tools/uebernehmen.py --direkt -m '<Text>' <Datei> …      # ohne Zweig: genau diese Dateien committen und veröffentlichen
    python3 tools/uebernehmen.py --direkt                            # ohne Zweig: was schon auf main committet liegt, veröffentlichen

Merge, TODO.md, Versionsstempel, Commit und Prüfung geschehen in einer **Wegwerf-Kopie** (`git worktree add --detach`),
nie im Haupt-Checkout: Bis zum Push bleibt das lokale `main`, wie es ist (nur auf origin/main vorgespult). Nach rot,
Konflikt, abgewiesenem Push oder Strg+C ist nichts zurückzunehmen – derselbe Aufruf fängt neu an (nur was die Schranke schon
grün hatte, läuft nicht noch einmal).

Ablauf in sieben Schritten: Vorprüfung (main wird auf origin/main vorgespult) – Merge (Konflikte löst er nur, wenn sie
allein von den `?v=`-Stempeln kommen; mit --erledigt wandert die TODO-Zeile nach „Erledigt“) – Versionsstempel als eigener
Commit – Prüfung (tools/schranke.py: Stempel streng, TODO.md, Tests, bei Noten der Neubau, bei der Seite das Layout; was
am selben Inhalt schon grün war, etwa im Zweig bei unbewegtem main, läuft nicht noch einmal. Berührt der Zweig die
Prüfung selbst (SELBST), dazu immer `stempel.py --check` in der Fassung von main und alle Testdateien; hat der Zweig in
stempel.py nur Einträge zu INHALT oder QUELLEN hinzugefügt, rechnet main's Code mit seinen Listen) – Push des geprüften Stands,
danach `main` im Haupt-Checkout
vorspulen – Kontrolle, dass Pages den neuen Stempel ausliefert – Worktree und Zweig entfernen. Fremde uncommittete
Änderungen werden weder gestasht noch mitcommittet oder überschrieben; berühren sie eine Datei des Zweigs, eine zu
stempelnde oder (mit --erledigt) TODO.md, bricht er vorher ab.

**Mehrere Chats** stimmen sich über das Werkzeug ab. Läuft schon eine Übernahme, stellt sich die nächste an (`flock`: eine
verwaiste Sperre hält niemanden auf) und holt origin/main erst, wenn sie dran ist; --trocken wartet nicht. Wird der Push
abgewiesen, weil sich origin/main bewegt hat, fängt der Lauf selbst neu an: Kam nur TODO.md dazu, ist das eine Sache von
Sekunden (Merge, Abhaken, Stempel, gemerktes Grün, Push; höchstens TODO_ANLAEUFE-mal), sonst wird der neue gemergte Stand
voll geprüft (höchstens ANLAEUFE Anläufe). Ein Fehler beim Push ohne Bewegung auf origin/main (Netz, Rechte) beginnt nichts neu.

**--direkt** ist der Weg für Commits ohne Zweig. Ändern sie nur TODO.md, wartet er auf niemanden, prüft die Form von
TODO.md und pusht. Sonst nimmt er dieselbe Sperre, setzt den Commit in einer Wegwerf-Kopie auf origin/main, stempelt,
prüft mit der Schranke und pusht. Den Commit macht er selbst, und zwar erst, wenn er dran ist, nur aus den genannten
Dateien (über einen eigenen Index): Solange er wartet, bleibt der Haupt-Checkout unberührt. Selbst stempeln ist nicht
nötig. Genannt wird jede Datei einzeln (kein Ordner, kein Muster); was darin uncommittet steht, geht ganz mit, auch Zeilen
anderer Chats. Liegen auf main schon ungepushte Commits, bricht er mit Dateiangabe ab; ohne Dateien veröffentlicht er sie.
Ist origin/main auseinandergelaufen, wird nichts umgeschrieben. Lässt sich main bei Konflikt oder nach dem Push nicht
nachziehen, nennt die Meldung die Befehle dazu (Kopien der eigenen Dateien legt er vorher unter .git/uebernehmen/ an).

Rückgabewerte:
    0    erledigt (oder --trocken: es ginge)
    1    Vorprüfung oder Aufruf: nichts veröffentlicht (höchstens origin/… neu geholt und main vorgespult)
    2    Konflikt, der nicht nur aus Stempeln besteht: nichts veröffentlicht, main unverändert
    3    Prüfung (oder Stempeln) rot oder nicht prüfbar: nichts veröffentlicht, main unverändert
    4    Push abgewiesen (ohne Bewegung auf origin/main, oder nach allen Anläufen): nichts veröffentlicht
    5    veröffentlicht und aufgeräumt, aber Pages zeigt den neuen Stempel noch nicht
    6    veröffentlicht, aber Worktree oder Zweig stehen noch
    7    veröffentlicht, aber main im Haupt-Checkout ließ sich nicht vorspulen
    130  abgebrochen (Strg+C, SIGTERM); die Meldung sagt, ob schon veröffentlicht war

Rotes wird nie aus dem Gemerkten genommen: War ein roter Lauf Zufall, genügt derselbe Aufruf noch einmal.

Für die Tests (tests/uebernehmen.test.mjs, tests/schranke.test.mjs): VK_PAGES (Adresse von docs/), VK_PAGES_FRIST,
VK_PAGES_PAUSE und VK_WARTE_PAUSE (Abstand der „wartet auf …“-Zeilen; alles in Sekunden), VK_SPERRE (Datei der Rechner-Sperre),
VK_DATEIGRENZE (Zeitgrenze je Testdatei in Millisekunden, wenn alle Testdateien laufen).
"""
import argparse
import ast
import contextlib
import datetime
import fcntl
import http.client
import json
import os
import re
import shlex
import shutil
import signal
import subprocess
import sys
import tempfile
import time
import urllib.request
from pathlib import Path

sys.dont_write_bytecode = True
import stempel  # noqa: E402  (liegt neben diesem Skript)

WURZEL = Path(__file__).resolve().parent.parent
ADRESSE = "https://tgd1975.github.io/vanillekipferl-combo/docs/"
SEITE = "viewer/index.html"   # an ihr wird der ausgelieferte Stempel abgelesen
SCHRITTE = ["Vorprüfung", "Merge", "Stempel", "Prüfung", "Push", "Auslieferung", "Aufräumen"]
SCHRITTE_DIREKT = ["Vorprüfung", "Stempel", "Prüfung", "Push", "Auslieferung"]
MAIN, ORIGIN = "refs/heads/main", "refs/remotes/origin/main"   # volle Namen: ein Tag kann heißen wie ein Zweig
KOPIE = "vk-uebernehmen-"     # so heißen die eigenen Wegwerf-Kopien
SIGNALE = (signal.SIGINT, signal.SIGTERM, signal.SIGHUP)
# womit geprüft wird: ändert ein Zweig davon etwas, verlässt sich die Übernahme nicht auf seine Fassung allein
SELBST = ("tools/schranke.py", "tools/tests.mjs", "tools/stempel.py", "tools/browser.cjs", "tools/layout-pruefen.cjs", "tools/uebernehmen.py", "tools/zeitgrenze.mjs")
SPERRE = "/tmp/vanillekipferl-schwerer-lauf.lock"   # wie tools/browser.cjs
LISTEN = ("INHALT", "QUELLEN")          # die Listen in tools/stempel.py, die ein Zweig ergänzen darf
ANLAEUFE, TODO_ANLAEUFE = 3, 10         # Anläufe mit voller Prüfung; dazu neue Anläufe nach reinen TODO.md-Pushes
DIREKT = "--direkt"                     # so heißt ein direkter Commit in der Sperrdatei
GEWARTET = 0.0                          # Sekunden an der Übernahme- und der Rechner-Sperre
HAUPT_GEHALTEN = False                  # haupt_sperre() ist offen


class Abbruch(Exception):
    def __init__(self, code, text):
        super().__init__(text)
        self.code = code


class Ueberholt(Exception):
    """Der Push wurde abgewiesen, weil sich origin/main inzwischen bewegt hat; `dazu` sind die dort geänderten Dateien."""

    def __init__(self, meldung, dazu):
        super().__init__(meldung)
        self.dazu = dazu


def sag(text=""):
    print(text, flush=True)


def dauer_text(sekunden):
    return f"{sekunden:.1f} s" if sekunden < 120 else f"{sekunden / 60:.0f} min"


def mit_wartezeit(gesamt, gewartet):
    """„12 min, davon 7 min gewartet“ – das Warten auf eine Sperre steht extra (auch in der Tabelle der Schranke)."""
    return dauer_text(gesamt) + (f", davon {dauer_text(gewartet)} gewartet" if gewartet >= 1 else "")


class Schritt:
    """Eine Zeile je Schritt: „Schritt n/m Name: Ergebnis (Dauer)“."""

    liste = SCHRITTE

    def __init__(self, name):
        self.kopf = f"Schritt {self.liste.index(name) + 1}/{len(self.liste)} {name}"
        self.seit = time.monotonic()
        self.gewartet = GEWARTET

    def dauer(self):
        return time.monotonic() - self.seit

    def zwischen(self, text):
        sag(f"{self.kopf} … {text}")

    def fertig(self, text):
        sag(f"{self.kopf}: {text} ({mit_wartezeit(self.dauer(), GEWARTET - self.gewartet)})")


# ---------- git ----------

def lauf(*args, cwd=WURZEL, allein=False, env=None, eingabe=None):
    """`allein`: in eigener Sitzung – ein Strg+C im Terminal erreicht git dann nicht."""
    return subprocess.run(["git", *args], cwd=cwd, capture_output=True, encoding="utf-8", errors="replace", start_new_session=allein,
                          env=env, input=eingabe)


def git(*args, cwd=WURZEL, code=1, env=None, eingabe=None):
    r = lauf(*args, cwd=cwd, env=env, eingabe=eingabe)
    if r.returncode != 0:
        raise Abbruch(code, f"git {' '.join(args)} ist gescheitert:\n{(r.stdout + r.stderr).strip()}")
    return r.stdout


def ja(*args):
    return lauf(*args).returncode == 0


def enthalten(a, in_b):
    return ja("merge-base", "--is-ancestor", a, in_b)


def sha(ref, cwd=WURZEL):
    return git("rev-parse", "--verify", f"{ref}^{{commit}}", cwd=cwd).strip()


def namen(*args, cwd=WURZEL):
    return [n for n in git(*args, cwd=cwd).split("\0") if n]


def geaendert(bereich):
    return set(namen("diff", "--name-only", "--no-renames", "-z", bereich))


def angefasst(bereich):
    """Was irgendein Commit darin anfasst – der Unterschied zwischen Anfang und Ende verschwiege, was hin und zurück ging."""
    return set(namen("log", "-m", "--format=", "--name-only", "--no-renames", "-z", bereich))


def woertlich():
    """Für git-Befehle mit genannten Dateien: ein Pfad ist ein Pfad, nie ein Muster."""
    return {**os.environ, "GIT_LITERAL_PATHSPECS": "1"}


def anzahl(bereich):
    return int(git("rev-list", "--count", bereich).strip())


def stempel_von(ref):
    """Der Stempel, den die Seite in diesem Stand trägt (None, wenn keiner oder mehrere)."""
    r = lauf("show", f"{ref}:docs/{SEITE}")
    werte = {v for _, v in stempel.verweise(r.stdout) if v}
    return werte.pop() if len(werte) == 1 else None


def worktrees():
    alle = []
    for zeile in git("worktree", "list", "--porcelain").splitlines():
        if zeile.startswith("worktree "):
            alle.append({"ordner": Path(zeile[9:]), "zweig": None, "lose": False})
        elif zeile.startswith("branch "):
            alle[-1]["zweig"] = zeile[7:]
        elif zeile == "detached":
            alle[-1]["lose"] = True
    return alle


def holen():
    """git fetch; ein zweiter Versuch, weil ein --direkt nebenher dieselbe Referenz holen kann."""
    r = lauf("fetch", "-q", "origin")
    if r.returncode != 0:
        time.sleep(1)
        r = lauf("fetch", "-q", "origin")
    return r


def wird_gestempelt(pfad):
    return pfad.startswith("docs/") and any(
        re.fullmatch(re.escape(m).replace(r"\*", "[^/]*"), pfad[5:]) for m in stempel.QUELLEN)


# ---------- Sperre und Wegwerf-Kopie ----------

def ablage():
    o = WURZEL / ".git" / "uebernehmen"
    o.mkdir(exist_ok=True)
    return o


def inhaber(f):
    """Wer die Sperre hält: aus der Sperrdatei (Prozess, Zweig, Beginn)."""
    f.seek(0)
    try:
        _, wer, seit = f.read().split("\n")[:3]
        minuten = max(0, time.time() - int(seit)) // 60
    except ValueError:
        return "eine andere Übernahme"
    was = "die Veröffentlichung eines direkten Commits" if wer == DIREKT else f"die Übernahme von {wer}"
    return f"{was}, seit {minuten:.0f} min"


def sperren(wer, warten=True):
    """Nur eine Übernahme zugleich; die nächste stellt sich an. flock fällt mit dem Prozess weg: eine verwaiste Sperre
    (Absturz, abgeschossen) hält niemanden auf. Gewartet wird in kurzen Schritten, damit Strg+C sofort wirkt."""
    global GEWARTET
    f = open(WURZEL / ".git" / "uebernehmen.lock", "a+", encoding="utf-8")
    seit, gemeldet = time.monotonic(), None
    pause = float(os.environ.get("VK_WARTE_PAUSE", 60))
    try:
        while True:
            try:
                fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
                break
            except BlockingIOError:
                if not warten:
                    raise Abbruch(1, f"Gerade läuft {inhaber(f)}. --trocken wartet nicht – danach noch einmal.")
                if gemeldet is None or time.monotonic() - gemeldet >= pause:
                    gemeldet = time.monotonic()
                    sag(f"wartet auf {inhaber(f)}")
                time.sleep(0.2)
    finally:
        if gemeldet is not None:
            GEWARTET += time.monotonic() - seit
    if gemeldet is not None:
        sag(f"frei – jetzt dran, nach {dauer_text(time.monotonic() - seit)}")
    f.truncate(0)
    f.write(f"{os.getpid()}\n{wer}\n{int(time.time())}\n")
    f.flush()
    return f


@contextlib.contextmanager
def haupt_sperre():
    """Nur für Augenblicke, eine zweite Sperre für den Haupt-Checkout: Ein --direkt mit TODO.md wartet auf keine Übernahme,
    trotzdem dürfen nicht zwei zugleich `main` nachziehen – und niemand darf ihn ansehen, solange ein --direkt zwischen
    Push und Nachziehen steckt (seine Dateien lägen dann „im Weg“, obwohl sie gleich committet sind)."""
    global HAUPT_GEHALTEN
    if HAUPT_GEHALTEN:
        yield
        return
    with open(WURZEL / ".git" / "uebernehmen.haupt.lock", "a", encoding="utf-8") as f:
        fcntl.flock(f, fcntl.LOCK_EX)
        HAUPT_GEHALTEN = True
        try:
            yield
        finally:
            HAUPT_GEHALTEN = False


@contextlib.contextmanager
def ungestoert():
    """Ein zweites Strg+C darf das Aufräumen nicht abschneiden."""
    vorher = {s: signal.signal(s, signal.SIG_IGN) for s in SIGNALE}
    try:
        yield
    finally:
        for s, h in vorher.items():
            signal.signal(s, h)


def vorspulen(ref):
    """`main` im Haupt-Checkout nachziehen – ein Signal mittendrin ließe ihn halb ausgecheckt."""
    with haupt_sperre(), ungestoert():
        return lauf("merge", "--ff-only", "-q", ref, allein=True)


def kopie_entfernen(ordner):
    lauf("worktree", "remove", "--force", "--force", str(ordner))   # doppelt: auch eine beim Anlegen abgebrochene
    if ordner.parent.name.startswith(KOPIE):
        shutil.rmtree(ordner.parent, ignore_errors=True)


def reste_wegraeumen():
    """Was ein abgestürzter Lauf liegen ließ. Die Sperre ist unser, also läuft keiner mehr, dem es gehört."""
    for w in worktrees():
        o = w["ordner"]
        if w["lose"] and o.name == "stand" and o.parent.name.startswith(KOPIE):
            kopie_entfernen(o)
            sag(f"Wegwerf-Kopie einer abgebrochenen Übernahme entfernt: {o}")


@contextlib.contextmanager
def wegwerf_kopie(stand):
    tmp = Path(tempfile.mkdtemp(prefix=KOPIE))
    try:
        git("worktree", "add", "--detach", "-q", str(tmp / "stand"), stand)
        yield tmp / "stand"
    finally:
        with ungestoert():
            kopie_entfernen(tmp / "stand")


# ---------- TODO.md ----------

def abhaken(text, erledigt, heute):
    """Die offenen Zeilen nach „## Erledigt“ (neueste zuerst). Gibt den neuen Text und die Überschriften zurück, unter denen
    nun nichts Offenes mehr steht."""
    zeilen, neu, herkunft = text.split("\n"), [], []
    for kennung, inhalt in erledigt:
        i = next((i for i, z in enumerate(zeilen) if z.startswith(f"- [ ] {kennung} - ")), None)
        if i is None:
            raise Abbruch(1, f"{kennung} steht in TODO.md nicht offen („- [ ] {kennung} - …“) – nichts geändert.")
        j = i + 1
        while j < len(zeilen) and zeilen[j].startswith((" ", "\t")) and zeilen[j].strip():
            j += 1
        herkunft.append(next((z for z in reversed(zeilen[:i]) if z.startswith("##")), None))
        del zeilen[i:j]
        neu.append(f"- [x] {kennung} - {inhalt} [{heute}]")
    if "## Erledigt" not in zeilen:
        while zeilen and not zeilen[-1]:
            zeilen.pop()
        zeilen += ["", "## Erledigt", "", ""]
    k = zeilen.index("## Erledigt") + 1
    while k < len(zeilen) and not zeilen[k]:
        k += 1
    zeilen[k:k] = neu
    leer = []
    for kopf in dict.fromkeys(h for h in herkunft if h):
        stufe = len(kopf) - len(kopf.lstrip("#"))
        for z in zeilen[zeilen.index(kopf) + 1:]:
            if re.match(rf"#{{1,{stufe}}} ", z):
                leer.append(kopf)
                break
            if z.startswith("- [ ] "):
                break
        else:
            leer.append(kopf)
    return "\n".join(zeilen), leer


# ---------- 1 Vorprüfung ----------

def haupt_bereit():
    if lauf("symbolic-ref", "-q", "HEAD").stdout.strip() != MAIN:
        jetzt = lauf("symbolic-ref", "--short", "-q", "HEAD").stdout.strip()
        raise Abbruch(1, f"Der Haupt-Checkout steht auf „{jetzt or 'keinem Zweig'}“, nicht auf main.")
    if any((WURZEL / ".git" / n).exists() for n in ("MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "rebase-merge", "rebase-apply")):
        raise Abbruch(1, "Im Haupt-Checkout ist ein Merge, Rebase oder Cherry-Pick offen – zuerst beenden.")


def origin_holen():
    r = holen()
    if r.returncode != 0:
        raise Abbruch(1, f"git fetch ist gescheitert (Netz?):\n{r.stderr.strip()}")


def auseinander(vor, zurueck):
    return Abbruch(1, f"main und origin/main sind auseinandergelaufen ({vor} nur hier, {zurueck} nur dort) – zuerst klären, was die "
                      "lokalen Commits sind (git log origin/main..main); sollen sie mit: git merge origin/main, dann noch einmal.")


def fremde_im_weg(betroffen, gestempelte=True, eigene=()):
    """Bricht ab, wenn im Haupt-Checkout Uncommittetes liegt, das dem Nachziehen von main im Weg wäre: in `betroffen` oder
    (`gestempelte`) in einer Datei, die gestempelt wird. `eigene` sind die Dateien eines --direkt."""
    im_weg = []
    for eintrag in namen("status", "--porcelain=v1", "-z", "--untracked-files=all", "--no-renames"):
        xy, pfad = eintrag[:2], eintrag[3:]
        if pfad not in eigene and (pfad in betroffen or (gestempelte and xy != "??" and wird_gestempelt(pfad))):
            im_weg.append(pfad)
    if im_weg and all(nur_stempel(p) for p in im_weg):
        raise Abbruch(1, "Im Haupt-Checkout wurde von Hand gestempelt: Diese Dateien weichen nur in den ?v=-Stempeln ab (selbst stempeln ist "
                         "nicht nötig, das macht das Werkzeug). Nichts wurde angefasst.\n  " + "\n  ".join(sorted(im_weg))
                         + f"\nStammen die Stempel von dir: git checkout HEAD -- {shlex.join(sorted(im_weg))} – dann denselben Befehl noch einmal.")
    if im_weg:
        raise Abbruch(1, "Im Haupt-Checkout liegen uncommittete Änderungen an Dateien, die diese Übernahme ändern würde "
                         "(sie gehören wem anderen, nichts wurde angefasst):\n  " + "\n  ".join(sorted(im_weg)))


def nur_stempel(pfad):
    """Weicht die Datei im Haupt-Checkout nur in den Stempeln von HEAD ab (jemand hat selbst gestempelt)?"""
    datei = WURZEL / pfad
    if not (wird_gestempelt(pfad) and datei.is_file() and inhalt_in("HEAD", pfad)):
        return False
    hier, dort = datei.read_text(encoding="utf-8", errors="replace"), git("show", f"HEAD:{pfad}")
    return hier != dort and stempel.ohne(hier) == stempel.ohne(dort)


def mitgehende(bereich):
    mit = git("log", "--oneline", bereich).strip()
    if mit:
        sag("  Mit gepusht werden auch diese Commits, die schon auf main liegen:\n    " + mit.replace("\n", "\n    "))


def vorpruefung(zweig, erledigt, trocken, tip=None):
    """`tip`: beim neuen Anlauf bleibt es bei dem Stand des Zweigs, mit dem der erste begonnen hat."""
    s = Schritt("Vorprüfung")
    haupt_bereit()
    ref = f"refs/heads/{zweig}"
    if ref == MAIN or not ja("show-ref", "--verify", "-q", ref):
        raise Abbruch(1, f"Es gibt keinen Zweig „{zweig}“ zum Übernehmen.")
    baum = next((w["ordner"] for w in worktrees() if w["zweig"] == ref and w["ordner"].is_dir()), None)
    if not tip and baum and git("status", "--porcelain", cwd=baum).strip():
        raise Abbruch(1, f"Der Worktree des Zweigs ist nicht sauber: {baum}\n" + git("status", "--short", cwd=baum).rstrip())
    with haupt_sperre():
        origin_holen()
        tip = tip or sha(ref)
        kopf, online = sha("HEAD"), sha(ORIGIN)   # einmal gelesen: ein --direkt kann beides nebenher bewegen
        if enthalten(tip, kopf) or enthalten(tip, online):
            raise Abbruch(1, f"„{zweig}“ bringt nichts Neues (schon in main enthalten) – Worktree und Zweig bleiben.")
        vor, zurueck = anzahl(f"{online}..{kopf}"), anzahl(f"{kopf}..{online}")
        if vor and zurueck:
            raise auseinander(vor, zurueck)
        basis = online if zurueck else kopf   # main, wie es nach dem Vorspulen ist; `online` ist, was veröffentlicht ist

        dateien = geaendert(f"{kopf}...{tip}")
        fremde_im_weg(dateien | (geaendert(f"{kopf}..{online}") if zurueck else set()) | ({"TODO.md"} if erledigt else set()))
        if erledigt:   # jetzt schon sagen, wenn eine Kennung nicht passt
            abhaken(git("show", f"{basis}:TODO.md"), erledigt, "")

        neu = anzahl(f"{kopf}..{tip}")
        mit = f"{online}..{kopf}"
        if zurueck and not trocken:
            r = vorspulen(online)
            if r.returncode != 0:
                raise Abbruch(1, f"main lässt sich nicht auf origin/main vorspulen:\n{r.stderr.strip()}")
    s.fertig("in Ordnung" + (f", main um {zurueck} Commits vorgespult" if zurueck and not trocken else ""))
    mitgehende(mit)
    return {"baum": baum, "tip": tip, "basis": basis, "online": online, "vorspulen": zurueck, "umfang": f"{neu} Commits, {len(dateien)} Dateien"}


# ---------- 2 Merge (in der Wegwerf-Kopie) ----------

def nur_stempel_konflikt(kopie, pfad, stufen, v):
    """Der Inhalt ohne Stempel zusammengeführt – oder None, wenn mehr als Stempel kollidiert."""
    if not (wird_gestempelt(pfad) and {"2", "3"} <= stufen.keys()):
        return None
    with tempfile.TemporaryDirectory() as tmp:
        teile = []
        for nr in ("2", "1", "3"):   # unsere Seite, gemeinsame Herkunft, die andere
            roh = subprocess.run(["git", "cat-file", "blob", stufen[nr]], cwd=kopie, capture_output=True, check=True).stdout if nr in stufen else b""
            teil = Path(tmp) / nr
            teil.write_bytes(stempel.ohne(roh.decode("utf-8")).encode("utf-8"))
            teile.append(str(teil))
        r = subprocess.run(["git", "merge-file", "-p", *teile], capture_output=True)
    if r.returncode != 0:
        return None
    text = r.stdout.decode("utf-8")
    return stempel.setzen(text, v) if v else text


def mergen(kopie, zweig, tip, rat):
    """Den Zweig in die Kopie mergen; Konflikte nur aus Stempeln löst er. Gibt deren Zahl zurück."""
    v = stempel_von(sha("HEAD", cwd=kopie))
    r = lauf("merge", "-m", f"Merge branch '{zweig}'", tip, cwd=kopie)
    if r.returncode == 0:
        return 0
    offen = namen("diff", "--name-only", "--diff-filter=U", "-z", cwd=kopie)
    if not offen:
        raise Abbruch(2, f"git merge ist gescheitert, main ist unverändert:\n{(r.stdout + r.stderr).strip()}")
    echt = []
    for pfad in offen:
        stufen = {}
        for eintrag in namen("ls-files", "-u", "-z", "--", pfad, cwd=kopie):
            _, blob, nr = eintrag.split("\t")[0].split()
            stufen[nr] = blob
        text = nur_stempel_konflikt(kopie, pfad, stufen, v)
        if text is None:
            echt.append(pfad)
        else:
            (kopie / pfad).write_bytes(text.encode("utf-8"))
            git("add", "--", pfad, cwd=kopie)
    if echt:
        raise Abbruch(2, f"Konflikt beim Merge von „{zweig}“, main ist unverändert:\n  " + "\n  ".join(echt)
                         + f"\nIm Worktree des Zweigs: git merge {rat}, lösen, committen, dann denselben Befehl noch einmal.")
    git("commit", "--no-edit", "-q", cwd=kopie, code=2)
    return len(offen)


def merge(kopie, zweig, tip, erledigt):
    s = Schritt("Merge")
    n = mergen(kopie, zweig, tip, "main")
    was = [f"„{zweig}“ gemergt" + (f", {n} Stempel-Konflikte gelöst" if n else "")]
    leer = []
    if erledigt:
        liste = kopie / "TODO.md"
        text, leer = abhaken(liste.read_bytes().decode("utf-8"), erledigt, datetime.date.today().isoformat())
        liste.write_bytes(text.encode("utf-8"))
        kennungen = ", ".join(k for k, _ in erledigt)
        festschreiben(kopie, f"TODO: {kennungen} erledigt (Zweig {zweig})", ["TODO.md"])
        was.append(f"{kennungen} in TODO.md abgehakt")
    s.fertig(", ".join(was))
    for kopf in leer:
        sag(f"  Hinweis: Unter „{kopf.lstrip('# ')}“ steht in TODO.md nichts Offenes mehr – Überschrift samt Text gehört weg.")


# ---------- 3 Stempel und 4 Prüfung (in der Wegwerf-Kopie) ----------

def muss_sauber_sein(kopie):
    """In die Kopie schreibt nur dieser Lauf; liegt dort sonst etwas (ein Hook?), geht nichts davon mit."""
    offen = git("status", "--porcelain", cwd=kopie, code=3).rstrip()
    if offen:
        raise Abbruch(3, "Die Wegwerf-Kopie ist nicht sauber, nichts veröffentlicht, main ist unverändert:\n" + offen)


def festschreiben(kopie, betreff, dateien):
    r = lauf("commit", "-q", "-m", betreff, "--", *dateien, cwd=kopie)
    if r.returncode != 0:
        raise Abbruch(3, f"Der Commit „{betreff}“ ist gescheitert, main ist unverändert:\n{(r.stdout + r.stderr).strip()}")


def stempeln(kopie, wonach):
    s = Schritt("Stempel")
    muss_sauber_sein(kopie)
    r = subprocess.run([sys.executable, "tools/stempel.py"], cwd=kopie, capture_output=True, encoding="utf-8")
    if r.returncode != 0:
        raise Abbruch(3, f"tools/stempel.py ist gescheitert, main ist unverändert:\n{r.stdout}{r.stderr}")
    dateien = namen("diff", "--name-only", "-z", "--", "docs", cwd=kopie)
    if dateien:
        v = re.search(r"Stempel ([0-9a-f]{8})", r.stdout).group(1)
        festschreiben(kopie, f"Seite: Versionsstempel {v} nach {wonach}", dateien)
        s.fertig(f"{v}, {len(dateien)} Dateien, eigener Commit")
    else:
        s.fertig("schon aktuell")


def pruefbefehle(vor, direkt=False):
    """Womit geprüft wird: die Schranke der Wegwerf-Kopie, also in der Fassung, die veröffentlicht würde."""
    wie = ["--direkt"] if direkt else ["--uebernahme", "--zweig", vor["tip"]]
    return [("Schranke", [sys.executable, "tools/schranke.py", *wie, "--basis", vor["online"]])]


def ausfuehren(befehl, cwd, env, ausgabe):
    """Eigene Prozessgruppe, damit ein Abbruch auch die Kinder der Testläufe mitnimmt."""
    p = subprocess.Popen(befehl, cwd=cwd, env=env, stdout=ausgabe, stderr=subprocess.STDOUT, start_new_session=True)
    try:
        return p.wait()
    except BaseException:
        with contextlib.suppress(ProcessLookupError):
            os.killpg(p.pid, signal.SIGKILL)
        p.wait()
        raise


@contextlib.contextmanager
def rechner_sperre(s):
    """Höchstens ein schwerer Lauf gleichzeitig. Selbst genommen: die Fassung des Zweigs soll hier nichts entscheiden."""
    global GEWARTET
    with open(os.environ.get("VK_SPERRE", SPERRE), "a+", encoding="utf-8") as f:
        try:
            fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            s.zwischen("wartet auf einen anderen schweren Lauf")
            seit = time.monotonic()
            fcntl.flock(f, fcntl.LOCK_EX)
            GEWARTET += time.monotonic() - seit
        yield


def stempel_teile(quelle):
    """tools/stempel.py als Daten gelesen (ast, nichts davon läuft): die beiden Listen und aller übrige Code, ohne
    Kommentare und Docstrings."""
    listen, rest = {}, []
    for k in ast.parse(quelle).body:
        if isinstance(k, ast.Expr) and isinstance(k.value, ast.Constant):
            continue
        if isinstance(k, ast.FunctionDef) and ast.get_docstring(k) is not None:
            del k.body[0]
        name = getattr(k.targets[0], "id", None) if isinstance(k, ast.Assign) and len(k.targets) == 1 else None
        if name in LISTEN and name not in listen:
            listen[name] = ast.literal_eval(k.value)   # nur eine wörtliche Liste, sonst ValueError
            k.value = ast.Constant(None)
        rest.append(ast.dump(k))
    return listen, rest


def neue_listen(von_main, vom_zweig):
    """Womit main's stempel.py den Zweig prüfen darf: (Listen des Zweigs oder {} für seine eigenen, Grund für Rot oder None)."""
    alt, rest_von_main = stempel_teile(von_main)
    try:
        neu, rest_vom_zweig = stempel_teile(vom_zweig)
        lesbar = all(isinstance(neu[n], list) and all(isinstance(e, str) for e in neu[n]) for n in LISTEN)
    except (SyntaxError, ValueError, TypeError, KeyError):
        lesbar = False
    if not lesbar:
        return {}, "INHALT und QUELLEN in tools/stempel.py sind nicht als Listen von Texten lesbar"
    fehlt = [f"{n}: {e}" for n in LISTEN for e in alt[n] if e not in neu[n]]
    if fehlt:
        return {}, "in tools/stempel.py fehlt gegenüber main – " + ", ".join(fehlt)
    if neu == alt:   # an den Listen nichts: main's Code entscheidet an dem, was herauskommt
        return {}, None
    if rest_vom_zweig != rest_von_main:
        return {}, "tools/stempel.py bringt neue Einträge und zugleich andere Änderungen am Code – von Hand übernehmen"
    return neu, None


def ohne_todo(kopie):
    """Der committete Inhalt der Kopie ohne TODO.md."""
    eintraege = namen("ls-tree", "-r", "-z", "--full-tree", "HEAD", cwd=kopie)
    return "\0".join(e for e in eintraege if e.split("\t", 1)[1] != "TODO.md")


def nachpruefen(kopie, vor, env, s, geprueft):
    """Der Zweig ändert die Prüfung selbst: dazu der Stempel-Test in der Fassung von main und alle Testdateien, ohne
    Gemerktes und ohne seine tests.mjs. Neue Einträge in INHALT und QUELLEN nimmt main's Code dabei vom Zweig. Gibt zurück,
    was rot ist (oder None). `geprueft`: Inhalte, an denen in diesem Lauf schon alle Testdateien grün waren – nach einem
    Push, der nur an TODO.md scheiterte, laufen sie nicht noch einmal."""
    beruehrt = sorted(set(SELBST) & set(namen("diff", "--name-only", "--no-renames", "-z", f"{vor['basis']}...{vor['tip']}")))
    if not beruehrt:
        return None
    s.zwischen(f"der Zweig ändert die Prüfung ({', '.join(beruehrt)}): dazu Stempel-Prüfung von main und alle Testdateien")
    pfad = str(kopie / "tools" / "stempel.py")   # als stünde die Fassung von main dort – geschrieben wird nichts
    von_main = git("show", f"{vor['basis']}:tools/stempel.py", code=3)
    listen, grund = neue_listen(von_main, Path(pfad).read_text(encoding="utf-8"))
    if grund:
        sag("  " + grund)
        return "Stempel nach der Fassung von main"
    if listen:
        sag("  tools/stempel.py hat nur neue Einträge: gerechnet wie auf main, mit den Listen des Zweigs")
    ausfuehrbar = ("import json, sys; p, listen = sys.argv[1], json.loads(sys.argv[2]); sys.argv = [p, '--check']; "
                   "g = {'__name__': 'stempel_von_main', '__file__': p}; exec(compile(sys.stdin.read(), p, 'exec'), g); "
                   "g.update(listen); g['main']()")
    r = subprocess.run([sys.executable, "-c", ausfuehrbar, pfad, json.dumps(listen)], input=von_main,
                       cwd=kopie, env=env, capture_output=True, encoding="utf-8")
    if r.returncode != 0:
        sag("  " + (r.stdout + r.stderr).strip().replace("\n", "\n  "))
        return "Stempel nach der Fassung von main"
    inhalt = ohne_todo(kopie)
    if inhalt in geprueft:
        sag("  alle Testdateien in diesem Lauf am selben Inhalt schon grün (neu ist nur TODO.md), Stempel nach der Fassung von main aktuell")
        return None
    dateien = sorted(p.relative_to(kopie).as_posix() for p in kopie.glob("tests/*.test.mjs"))
    if not dateien:
        return "keine Testdateien"
    log = ablage() / "nachpruefung.log"
    waechter = (WURZEL / "tools" / "zeitgrenze.mjs").as_uri()   # die Fassung von main: eine Datei, die nicht endet, ist rot
    if os.environ.get("VK_DATEIGRENZE"):
        waechter += "?ms=" + os.environ["VK_DATEIGRENZE"]
    with rechner_sperre(s), open(log, "w", encoding="utf-8") as f:
        code = ausfuehren(["node", f"--import={waechter}", "--test", *dateien], kopie, env, f)
    if code != 0:
        rot = [z for z in log.read_text(encoding="utf-8", errors="replace").split("\n") if "✖" in z or z.startswith("Zeitgrenze")]
        for z in list(dict.fromkeys(rot))[:10]:
            sag("  " + z.strip())
        sag(f"  ganze Ausgabe: {log}")
        return "Tests, alle Dateien"
    geprueft.add(inhalt)
    sag(f"  alle {len(dateien)} Testdateien grün, Stempel nach der Fassung von main aktuell")
    return None


def pruefen(kopie, vor, trotz, geprueft, direkt=False):
    global GEWARTET
    s = Schritt("Prüfung")
    muss_sauber_sein(kopie)
    stand = sha("HEAD", cwd=kopie)
    log = ablage() / "pruefung.log"
    s.zwischen(f"Schranke an {stand[:7]} (Gemerktes in Sekunden, sonst einige Minuten)")
    # nichts aus der Umgebung darf den Lauf einschränken (VK_NUR …); NODE_TEST_CONTEXT ließe ein inneres node --test nichts tun
    env = {k: w for k, w in os.environ.items() if not k.startswith("VK_") and k != "NODE_TEST_CONTEXT"}
    env["VK_STEMPEL"] = "streng"
    code = 0
    with open(log, "w", encoding="utf-8") as f:
        for _, befehl in pruefbefehle(vor, direkt):
            code = ausfuehren(befehl, kopie, env, f)
            if code != 0:
                break
    aus = log.read_text(encoding="utf-8", errors="replace").replace(str(kopie), ".")
    for z in aus.rstrip().split("\n"):
        sag("  " + z)
    for zahl, einheit in re.findall(r"^  \S.*?, davon ([\d.]+) (s|min) gewartet", aus, re.M):   # ihr Warten an der Rechner-Sperre
        GEWARTET += float(zahl) * (60 if einheit == "min" else 1)
    if not re.search(r"^  Stand \w+.*Kennung ", aus, re.M):   # ohne ihren Schlussblock hat die Schranke nichts geprüft
        code = code or 1
        s.fertig(f"ROT (die Schranke lief nicht durch, Rückgabe {code})")
        raise Abbruch(3, f"Nichts veröffentlicht, main ist unverändert; ganze Ausgabe: {log}")
    nochmal = (("beheben" if direkt else "im Zweig beheben und committen")
               + ", dann denselben Befehl noch einmal (war es Zufall, genügt der Befehl: Rotes wird neu geprüft).")
    if code == 0 or code == 2 and trotz:
        rot = nachpruefen(kopie, vor, env, s, geprueft)
        if rot:
            s.fertig(f"ROT ({rot})")
            raise Abbruch(3, f"Nichts veröffentlicht, main ist unverändert.\nWeiter: {nochmal}")
        m = re.search(r"^  Einstufung: (.*)$", aus, re.M)
        s.fertig("grün" + (f", Einstufung{'' if direkt else ' des Zweigs'}: {m.group(1)}" if m else "") if code == 0
                 else "NICHT VOLLSTÄNDIG geprüft, wegen --trotz-nicht-pruefbar trotzdem weiter")
        return stand
    if code == 2:
        s.fertig("nicht prüfbar")
        raise Abbruch(3, f"Nichts veröffentlicht, main ist unverändert; ganze Ausgabe: {log}\n"
                         "Was fehlt, steht oben unter „Nicht geprüft“. Behebbar (Browser, uv …): beheben und noch einmal. Bewusst "
                         "ohne diese Prüfung: derselbe Befehl mit --trotz-nicht-pruefbar.")
    m = re.search(r"^  Stand .*: ROT \((.*)\)$", aus, re.M)
    s.fertig(f"ROT ({m.group(1) if m else f'Schranke, Rückgabe {code}'})")
    raise Abbruch(3, f"Nichts veröffentlicht, main ist unverändert; ganze Ausgabe: {log}\nWeiter: {nochmal}")


# ---------- 5 bis 7 ----------

def pushen(stand, online, stand_der_dinge, nachziehen):
    """Den geprüften Stand pushen, dann main im Haupt-Checkout nachziehen (`nachziehen`). `online` ist der Stand von
    origin/main, auf dem geprüft wurde. Gibt (alter, neuer Stempel, Hindernis) zurück."""
    s = Schritt("Push")
    alt = stempel_von(online)
    stand_der_dinge["push"] = stand
    r = lauf("push", "-q", "origin", f"{stand}:{MAIN}")   # genau der geprüfte Stand, was immer main inzwischen ist
    if r.returncode != 0:
        f = holen()
        if f.returncode != 0 or not enthalten(stand, ORIGIN):   # sonst: angekommen, nur die Antwort ging verloren
            stand_der_dinge["push"] = None
            s.fertig("abgewiesen")
            meldung = f"{r.stderr.strip()}\nNichts veröffentlicht, main ist unverändert."
            if f.returncode != 0:
                raise Abbruch(4, f"{meldung} origin ließ sich nicht abfragen (Netz?) – danach denselben Befehl noch einmal.")
            if sha(ORIGIN) == online:
                raise Abbruch(4, f"{meldung} origin/main hat sich nicht bewegt (Rechte, Hook?) – das oben beheben, dann "
                                 "denselben Befehl noch einmal.")
            raise Ueberholt(r.stderr.strip(), geaendert(f"{online}..{ORIGIN}"))
    stand_der_dinge["veroeffentlicht"] = stand
    if lauf("symbolic-ref", "-q", "HEAD").stdout.strip() != MAIN:
        hindernis = "Der Haupt-Checkout steht nicht mehr auf main."
    else:
        try:
            r = nachziehen(stand)
            hindernis = None if r.returncode == 0 else r.stderr.strip()
        except (Abbruch, OSError) as e:   # veröffentlicht ist schon: dann soll die Meldung das auch sagen
            hindernis = str(e)
    s.fertig(f"{stand[:7]} auf origin/main" + (", main NICHT vorgespult" if hindernis else ", main vorgespult"))
    return alt, stempel_von(stand), hindernis


class Anlaeufe:
    """Wie oft nach einem überholten Push neu begonnen wird."""

    def __init__(self):
        self.voll, self.todo = 1, 0

    def naechster(self, e):
        nur_todo = e.dazu <= {"TODO.md"}
        if nur_todo:
            self.todo += 1
        else:
            self.voll += 1
        if self.todo > TODO_ANLAEUFE or self.voll > ANLAEUFE:
            raise Abbruch(4, f"{e}\nNichts veröffentlicht: origin/main wurde bei jedem Anlauf überholt (main ist höchstens auf "
                             "origin/main vorgespult). Später denselben Befehl noch einmal.")
        sag("origin/main hat sich inzwischen bewegt, " + ("neu ist nur TODO.md – gleich noch einmal" if nur_todo else
            f"{len(e.dazu)} Dateien neu – Anlauf {self.voll} von {ANLAEUFE}, geprüft wird am neuen Stand"))


def ausgeliefert(alt, neu, adresse):
    s = Schritt("Auslieferung")
    if neu == alt or not neu:
        s.fertig("übersprungen, der Stempel ist unverändert")
        return True
    frist = float(os.environ.get("VK_PAGES_FRIST", 300))
    pause = float(os.environ.get("VK_PAGES_PAUSE", 10))
    gemeldet = 0.0
    while True:
        url = adresse + SEITE + (f"?t={int(time.time())}" if adresse.startswith("http") else "")
        try:
            with urllib.request.urlopen(url, timeout=15) as r:
                text = r.read().decode("utf-8", "replace")
            da = ", ".join(sorted({v for _, v in stempel.verweise(text) if v})) or "keinen Stempel"
        except (OSError, http.client.HTTPException) as e:
            da = f"nichts ({e})"
        if da == neu:
            s.fertig(f"Pages zeigt {neu}")
            return True
        if s.dauer() >= frist:
            s.fertig(f"NICHT bestätigt: Pages zeigt {da} statt {neu} – gh run list --limit 3 ansehen "
                     f"(curl -s {adresse}{SEITE} | grep -o '?v=[0-9a-f]*' | sort -u)")
            return False
        if s.dauer() - gemeldet >= 20:
            gemeldet = s.dauer()
            s.zwischen(f"warte auf {neu}, {gemeldet:.0f} von {frist:.0f} s, noch {da}")
        time.sleep(pause)


def film_bau(baum):
    """Warum der Worktree bleiben muss (oder None): ein Bau ginge mit ihm verloren (Skill film-drehen)."""
    if baum and (baum / "film" / "build").exists():
        return f"Worktree und Zweig bleiben, dort liegt ein Film-Bau: {baum}"
    return None


def von_hand(zweig, baum):
    """Was nach einer Veröffentlichung noch zu tun bleibt, wenn das Werkzeug nicht selbst aufräumt."""
    weg = f"git worktree remove {baum} && " if baum else ""
    return film_bau(baum) or f"Danach: {weg}git branch -d {zweig}"


def aufraeumen(zweig, baum, stand):
    s = Schritt("Aufräumen")
    if not enthalten(f"refs/heads/{zweig}", stand):
        s.fertig(f"Worktree und Zweig bleiben: „{zweig}“ hat Commits, die nicht in der Veröffentlichung sind (während des Laufs dazugekommen)")
        return False
    if film_bau(baum):
        s.fertig(film_bau(baum))
        return True
    if baum:
        r = lauf("worktree", "remove", str(baum))
        if r.returncode != 0:
            s.fertig(f"Worktree und Zweig bleiben: {r.stderr.strip()}")
            return False
    r = lauf("branch", "-d", zweig)
    if r.returncode != 0:
        s.fertig(f"Zweig bleibt: {r.stderr.strip()}")
        return False
    s.fertig("Worktree und Zweig entfernt" if baum else "Zweig entfernt")
    return True


class Aufruf(argparse.ArgumentParser):
    def error(self, message):   # nicht 2: die steht für „Konflikt“
        self.print_usage(sys.stderr)
        self.exit(1, f"{message}\n")


def unterbrechen(*_):
    for s in SIGNALE:   # nur das erste zählt: ein zweites Strg+C schnitte Aufräumen und Meldung ab
        signal.signal(s, signal.SIG_IGN)
    raise KeyboardInterrupt


def trockenlauf(zweig, erledigt):
    vor = vorpruefung(zweig, erledigt, True)
    with wegwerf_kopie(vor["basis"]) as kopie:
        n = mergen(kopie, zweig, vor["tip"], "origin/main" if vor["vorspulen"] else "main")
        sag("Es würde geschehen:")
        if vor["vorspulen"]:
            sag(f"  main um {vor['vorspulen']} Commits auf origin/main vorspulen")
        sag(f"  „{zweig}“ mergen ({vor['umfang']}) – probiert: " + (f"{n} Stempel-Konflikte, lösbar" if n else "ohne Konflikt"))
        if erledigt:
            sag(f"  in TODO.md abhaken: {', '.join(k for k, _ in erledigt)}")
        sag("  stempeln, prüfen (tools/schranke.py), pushen, main vorspulen, Auslieferung kontrollieren")
        sag(f"  Worktree {vor['baum']} und Zweig entfernen" if vor["baum"] else "  Zweig entfernen")
    return 0


def uebernehmen(a, adresse, stand_der_dinge):
    zweig = a.zweig[0]
    erledigt = [(k, t.strip()) for k, t in a.erledigt or []]
    if any(not re.fullmatch(r"TD-\d+", k) or not t or "\n" in t for k, t in erledigt) or len({k for k, _ in erledigt}) < len(erledigt):
        raise Abbruch(1, "--erledigt braucht je eine Kennung TD-<n> (keine doppelt) und eine Zeile Text.")
    sperre = sperren(zweig, warten=not a.trocken)  # noqa: F841  (offen halten bis zum Ende)
    reste_wegraeumen()
    if a.trocken:
        return trockenlauf(zweig, erledigt)

    anlaeufe, geprueft, tip = Anlaeufe(), set(), None
    while True:
        vor = vorpruefung(zweig, erledigt, False, tip)
        tip = vor["tip"]
        with wegwerf_kopie(vor["basis"]) as kopie:
            merge(kopie, zweig, tip, erledigt)
            stempeln(kopie, f"der Übernahme von {zweig}")
            stand = pruefen(kopie, vor, a.trotz_nicht_pruefbar, geprueft)
        stand_der_dinge["von_hand"] = von_hand(zweig, vor["baum"])
        try:
            alt, neu, hindernis = pushen(stand, vor["online"], stand_der_dinge, vorspulen)
            break
        except Ueberholt as e:
            anlaeufe.naechster(e)

    da = ausgeliefert(alt, neu, adresse)
    if hindernis:
        sag(f"Abbruch: Die Seite ist veröffentlicht ({stand[:7]} auf origin/main), aber main im Haupt-Checkout ist nicht nachgezogen:\n"
            f"  {hindernis}\nNichts wurde erzwungen. Dort, sobald nichts mehr im Weg ist: git merge origin/main\n"
            f"{stand_der_dinge['von_hand']}")
        return 7
    ganz = aufraeumen(zweig, vor["baum"], stand)
    sag(f"Fertig: {zweig} auf main, Stempel {neu}{'' if da else ' (Auslieferung noch nicht bestätigt)'} – {adresse}")
    return 6 if not ganz else 0 if da else 5


# ---------- --direkt: Commits ohne Zweig ----------

@contextlib.contextmanager
def eigener_index(baum):
    """Ein Index neben dem des Haupt-Checkouts: was dort vorgemerkt ist, geht nicht mit und bleibt."""
    with tempfile.TemporaryDirectory(prefix="vk-index-") as tmp:
        env = {**woertlich(), "GIT_INDEX_FILE": str(Path(tmp) / "index")}
        git("read-tree", baum, env=env)
        yield env


def im_repo(pfad):
    """Der genannte Pfad, wie git ihn führt: relativ zu WURZEL."""
    voll = os.path.abspath(pfad)
    rel = os.path.relpath(os.path.join(os.path.realpath(os.path.dirname(voll)), os.path.basename(voll)), WURZEL)
    if rel == os.pardir or rel.startswith(os.pardir + os.sep):
        raise Abbruch(1, f"„{pfad}“ liegt nicht im Repo ({WURZEL}).")
    return rel


def aufnehmen(pfade, botschaft):
    """Die genannten Dateien (`pfade` aus im_repo), wie sie jetzt sind, als Commit auf HEAD (nirgends eingehängt). Gibt (Commit, Dateien) zurück;
    ohne Pfade: (HEAD, keine)."""
    kopf = sha("HEAD")
    if not pfade:
        return kopf, []
    with eigener_index(kopf) as env:
        git("add", "-A", "--", *pfade, env=env)
        baum = git("write-tree", env=env).strip()
    dateien = namen("diff", "--name-only", "--no-renames", "-z", kopf, baum)
    if not dateien:
        raise Abbruch(1, "An den genannten Dateien ist nichts geändert (vielleicht hat sie ein anderer Aufruf mitgenommen: git log).")
    mehr = sorted(set(dateien) - set(pfade))   # ein Ordner oder „.“ nähme mit, was anderen Chats gehört
    if mehr:
        raise Abbruch(1, "--direkt nimmt nur einzeln genannte Dateien, keine Ordner. Mitgegangen wären auch:\n  " + "\n  ".join(mehr[:10])
                         + (f"\n  … und {len(mehr) - 10} weitere" if len(mehr) > 10 else ""))
    return git("commit-tree", baum, "-p", kopf, "-F", "-", eingabe=botschaft).strip(), dateien


def uebertragen(von, commit, auf):
    """`commit` (Änderung gegenüber `von`) auf den Stand `auf` setzen, ohne Arbeitsbaum. Konflikte, die nur von den Stempeln
    kommen, werden gelöst."""
    r = lauf("merge-tree", "--write-tree", "-z", f"--merge-base={von}", auf, commit)
    baum, *eintraege = r.stdout.split("\0")
    if r.returncode not in (0, 1) or not baum:
        raise Abbruch(2, f"git merge-tree ist gescheitert, nichts veröffentlicht:\n{r.stderr.strip()}")
    if r.returncode == 1:
        stufen, modus = {}, {}
        for eintrag in eintraege:
            if not eintrag:
                break
            kopf, pfad = eintrag.split("\t", 1)
            modus[pfad], blob, nr = kopf.split()
            stufen.setdefault(pfad, {})[nr] = blob
        v = stempel_von(auf)
        texte = {p: nur_stempel_konflikt(WURZEL, p, s, v) for p, s in stufen.items()}
        echt = [p for p, text in texte.items() if text is None]
        if echt or not texte:
            raise Abbruch(2, "Konflikt: origin/main hat dieselben Stellen geändert, nichts veröffentlicht, im Haupt-Checkout ist nichts "
                             "angefasst:\n  " + "\n  ".join(echt) + "\n" + weg_zum_nachziehen(geaendert(f"{von}..{commit}"), von)
                             + "\nDanach denselben --direkt-Befehl noch einmal.")
        with eigener_index(baum) as env:
            for pfad, text in texte.items():
                blob = git("hash-object", "-w", "--stdin", eingabe=text).strip()
                git("update-index", "--add", "--cacheinfo", f"{modus[pfad]},{blob},{pfad}", env=env)
            baum = git("write-tree", env=env).strip()
    if baum == git("rev-parse", f"{auf}^{{tree}}").strip():
        return auf
    botschaft = git("log", "-1", "--format=%B", commit)
    return git("commit-tree", baum, "-p", auf, "-F", "-", eingabe=botschaft).strip()


def inhalt_in(ref, pfad):
    """Der Blob von `pfad` in diesem Stand ("" wenn es ihn dort nicht gibt)."""
    r = lauf("rev-parse", "-q", "--verify", f"{ref}:{pfad}")
    return r.stdout.strip() if r.returncode == 0 else ""


def wie_dort(pfad, ref):
    """Steht die Datei im Haupt-Checkout so da wie in diesem Stand, samt Rechten (oder fehlt sie dort wie hier)?"""
    if not inhalt_in(ref, pfad) and not os.path.lexists(WURZEL / pfad):
        return True
    with eigener_index(ref) as env:
        git("add", "-A", "-f", "--", pfad, env=env)
        return git("write-tree", env=env).strip() == git("rev-parse", f"{ref}^{{tree}}").strip()


def weg_zum_nachziehen(eigene, basis):
    """Für die Meldung, wenn main nicht nachgezogen ist: die Befehle dazu. Was von den genannten Dateien dabei im Weg ist,
    wird zuerst kopiert (samt dem, was andere Chats darin uncommittet stehen haben); `basis` ist der Stand, auf dem die
    Änderungen darin aufbauen und den origin/main schon enthält oder ersetzt. Am Haupt-Checkout ändert sich hier nichts."""
    if enthalten(ORIGIN, "HEAD"):
        return "main im Haupt-Checkout ist schon nachgezogen."
    im_weg = sorted(p for p in set(eigene) & geaendert(f"HEAD..{ORIGIN}") if not wie_dort(p, "HEAD"))
    vorher, nachher, hinweise, ziel = [], [], [], None
    if im_weg:
        ziel = Path(tempfile.mkdtemp(prefix=time.strftime("sicherung-%Y%m%d-%H%M%S-"), dir=ablage()))
    for p in im_weg:
        q = shlex.quote(p)
        vorher.append(f"git checkout HEAD -- {q}" if inhalt_in("HEAD", p) else f"rm {q}")
        if not (WURZEL / p).is_file():
            if inhalt_in(basis, p):
                hinweise.append(f"{p} hattest du gelöscht: danach wieder löschen.")
            continue
        kopie = ziel / p
        kopie.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(WURZEL / p, kopie)
        alt = subprocess.run(["git", "show", f"{basis}:{p}"], cwd=WURZEL, capture_output=True).stdout if inhalt_in(basis, p) else b""
        Path(f"{kopie}.basis").write_bytes(alt)
        if inhalt_in(ORIGIN, p):
            nachher.append(shlex.join(["git", "merge-file", p, f"{kopie}.basis", str(kopie)]))
        else:
            hinweise.append(f"{p} gibt es auf origin/main nicht mehr; deine Fassung: {kopie}")
    text = ""
    if ziel:
        text = f"Im Weg sind deine uncommitteten Dateien; Kopien davon (samt fremden Zeilen darin) liegen unter {ziel}.\n"
    text += f"So geht es, im Haupt-Checkout ({WURZEL}), der Reihe nach:"
    text += "".join(f"\n  {z}" for z in [*vorher, "git merge --no-edit origin/main", *nachher])
    if nachher:
        text += "\nKonfliktmarken (<<<<<<<) danach auflösen: beide Seiten behalten, soweit beides gewollt ist."
    text += "".join(f"\n{h}" for h in hinweise)
    return text + "\nSteht dabei eine andere Datei im Weg, gehört sie wem anderen: nicht anfassen."


def eigene_nachziehen(stand, commit, eigene):
    """main im Haupt-Checkout auf den veröffentlichten Stand vorspulen. Die eigenen Dateien liegen dort noch uncommittet: Was
    noch genau so dasteht wie veröffentlicht, geht dafür kurz auf HEAD zurück (sonst verweigert git das Vorspulen); scheitert
    es trotzdem, kommt es wieder. Was seither weiter geändert wurde, bleibt, wie es ist."""
    with haupt_sperre(), ungestoert():
        zurueck, r = [], None
        try:
            if enthalten("HEAD", stand):
                for pfad in eigene:
                    if wie_dort(pfad, commit) and not wie_dort(pfad, "HEAD"):
                        zurueck.append(pfad)
                        if inhalt_in("HEAD", pfad):
                            git("checkout", "-q", "HEAD", "--", pfad, code=7, env=woertlich())
                        else:
                            git("rm", "-q", "--cached", "--ignore-unmatch", "--", pfad, code=7, env=woertlich())
                            (WURZEL / pfad).unlink(missing_ok=True)
            r = lauf("merge", "--ff-only", "-q", stand, allein=True)
        finally:
            if r is None or r.returncode != 0:
                for pfad in zurueck:
                    if inhalt_in(commit, pfad):
                        lauf("restore", "-q", f"--source={commit}", "--worktree", "--", pfad, env=woertlich())
                    else:
                        (WURZEL / pfad).unlink(missing_ok=True)
        return r


def todo_in_form(stand):
    import schranke   # erst hier: die Schranke bindet dieses Modul ein
    fehler = schranke.todo_fehler(git("show", f"{stand}:TODO.md", code=3))
    if fehler:
        raise Abbruch(3, "TODO.md hat nicht die richtige Form, nichts veröffentlicht, main ist unverändert:\n  " + "\n  ".join(fehler[:10]))


def direkt(a, adresse, stand_der_dinge):
    Schritt.liste = SCHRITTE_DIREKT
    pfade = [im_repo(p) for p in a.zweig]
    botschaft = "\n\n".join(a.botschaft or [])
    sperre, schnapp = None, None
    anlaeufe, geprueft = Anlaeufe(), set()
    while True:
        s = Schritt("Vorprüfung")
        haupt_bereit()
        with haupt_sperre():   # ein anderes --direkt zwischen Push und Nachziehen ist dann fertig
            origin_holen()
            online = sha(ORIGIN)
            commit, eigene = schnapp = schnapp or aufnehmen(pfade, botschaft)
            von = sha(f"{commit}^") if eigene else commit   # main, wie es beim Aufnehmen war
            liegt = git("log", "--oneline", f"{online}..{von}").strip() if eigene else ""
            if liegt:
                raise Abbruch(1, "Auf main liegen schon ungepushte Commits, die mitgingen – nichts veröffentlicht:\n  "
                                 + liegt.replace("\n", "\n  ") + "\nSind es deine: zuerst python3 tools/uebernehmen.py --direkt ohne "
                                 "Dateien. Sonst gehören sie einem anderen Chat: nicht anfassen.")
            if enthalten(online, von):                      # main ist gleich oder voraus
                basis, neu = von, commit
            elif enthalten(von, online):
                basis = online
                neu = uebertragen(von, commit, online) if eigene else online
            else:
                raise auseinander(anzahl(f"{online}..{von}"), anzahl(f"{von}..{online}"))
            if neu == online and not eigene:
                raise Abbruch(1, "Nichts zu veröffentlichen: main hat nichts, was nicht schon auf origin/main ist.")
            nur_todo = angefasst(f"{online}..{neu}") <= {"TODO.md"}   # je Commit: auch der Verlauf geht online
            bereit = nur_todo or sperre is not None
            if bereit:
                if neu == online:
                    r = eigene_nachziehen(neu, commit, eigene)
                    if r.returncode != 0:
                        raise Abbruch(1, f"Die Änderung steht schon auf origin/main, main lässt sich aber nicht vorspulen:\n{r.stderr.strip()}")
                    s.fertig("die Änderung steht schon auf origin/main, main vorgespult")
                    return 0
                fremde_im_weg(geaendert(f"HEAD..{neu}"), gestempelte=not nur_todo, eigene=eigene)
        if not bereit:   # außerhalb der Haupt-Sperre: wer sie hält, darf nie auf eine Übernahme warten
            sperre = sperren(DIREKT)  # noqa: F841  (offen halten bis zum Ende)
            reste_wegraeumen()
            schnapp = None             # aufgenommen wird, was jetzt dasteht
            continue
        s.fertig((f"{len(eigene)} {'Datei' if len(eigene) == 1 else 'Dateien'} als Commit {neu[:7]}" if eigene else f"Commits bis {neu[:7]}")
                 + (", nur TODO.md" if nur_todo else ""))
        mitgehende(f"{online}..{basis}")
        if nur_todo:
            if "TODO.md" in geaendert(f"{online}..{neu}"):
                todo_in_form(neu)
            stand = neu
        else:
            with wegwerf_kopie(neu) as kopie:
                stempeln(kopie, "dem direkten Commit")
                stand = pruefen(kopie, {"basis": online, "online": online, "tip": neu}, a.trotz_nicht_pruefbar, geprueft, direkt=True)
        stand_der_dinge["nachziehen"] = lambda: weg_zum_nachziehen(eigene, commit)
        try:
            with haupt_sperre():   # Push und Nachziehen in einem: dazwischen sieht keine Übernahme den Haupt-Checkout an
                alt, stempel_neu, hindernis = pushen(stand, online, stand_der_dinge,
                                                     lambda ref: eigene_nachziehen(ref, commit, eigene))
            break
        except Ueberholt as e:
            anlaeufe.naechster(e)
            if sperre is None:
                schnapp = None   # nur TODO.md, nichts geprüft: neu aufnehmen – main kann inzwischen nachgezogen sein

    da = ausgeliefert(alt, stempel_neu, adresse)
    if hindernis:
        sag(f"Abbruch: Veröffentlicht ({stand[:7]} auf origin/main), aber main im Haupt-Checkout ist nicht nachgezogen:\n"
            f"  {hindernis}\nNichts wurde erzwungen; --direkt nicht wiederholen.\n{weg_zum_nachziehen(eigene, commit)}")
        return 7
    sag(f"Fertig: {stand[:7]} auf main und origin/main{'' if da else ' (Auslieferung noch nicht bestätigt)'}")
    return 0 if da else 5


def main():
    p = Aufruf(description="Einen Zweig (oder mit --direkt Commits ohne Zweig) nach main veröffentlichen.", epilog="Näheres im Kopf der Datei.")
    p.add_argument("zweig", nargs="*", metavar="zweig|Datei", help="der Zweig; mit --direkt die zu committenden Dateien")
    p.add_argument("--erledigt", nargs=2, action="append", metavar=("TD-<n>", "TEXT"), help="diese Zeile in TODO.md abhaken (mehrfach möglich)")
    p.add_argument("--trocken", action="store_true", help="nur Vorprüfung und Probe-Merge, ändert nichts an main")
    p.add_argument("--direkt", action="store_true", help="ohne Zweig: die genannten Dateien committen (oder was auf main liegt) und pushen")
    p.add_argument("-m", dest="botschaft", action="append", metavar="TEXT", help="Commit-Text zu --direkt (mehrfach: Absätze)")
    p.add_argument("--trotz-nicht-pruefbar", action="store_true", help="veröffentlichen, obwohl etwas nicht prüfbar war (Rotes nie)")
    a = p.parse_args()
    if a.direkt:
        if a.erledigt or a.trocken:
            p.error("--direkt kennt weder --erledigt noch --trocken")
        if bool(a.zweig) != bool(a.botschaft) or any(not t.strip() for t in a.botschaft or []):
            p.error("--direkt: mit Dateien braucht es -m '<Text>', ohne Dateien keines")
    elif len(a.zweig) != 1 or a.botschaft:
        p.error("genau ein Zweig (ohne Zweig: --direkt; -m gehört dazu)")
    for s in SIGNALE:
        signal.signal(s, unterbrechen)
    stand_der_dinge = {"push": None, "veroeffentlicht": None, "nachziehen": None}
    seit = time.monotonic()
    try:
        if not (WURZEL / ".git").is_dir():
            raise Abbruch(1, f"{WURZEL} ist nicht der Haupt-Checkout – dort aufrufen (python3 tools/uebernehmen.py …).")
        code = (direkt if a.direkt else uebernehmen)(a, os.environ.get("VK_PAGES", ADRESSE), stand_der_dinge)
    except Abbruch as e:
        sag(f"Abbruch: {e}")
        code = e.code
    except KeyboardInterrupt:
        code = 130
        fertig, unterwegs = stand_der_dinge["veroeffentlicht"], stand_der_dinge["push"]
        if fertig:
            weg = stand_der_dinge["nachziehen"]   # nur --direkt: dort können eigene Dateien im Weg sein
            sag(f"Abgebrochen – die Seite ist schon veröffentlicht ({fertig[:7]}). "
                + (weg() if weg else f"Im Haupt-Checkout: git merge origin/main\n{stand_der_dinge['von_hand']}"))
        elif unterwegs:
            sag(f"Abgebrochen während des Pushs: git fetch, dann nachsehen, ob origin/main auf {unterwegs[:7]} steht.")
        else:
            sag("Abgebrochen – nichts veröffentlicht, main ist unverändert. Derselbe Befehl fängt neu an.")
    if not a.trocken:
        sag(f"Dauer: {mit_wartezeit(time.monotonic() - seit, GEWARTET)}")
    return code


if __name__ == "__main__":
    sys.exit(main())
