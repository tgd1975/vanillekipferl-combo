#!/usr/bin/env python3
"""Einen fertigen Zweig nach `main` übernehmen und veröffentlichen – mit einem Befehl, im Haupt-Checkout auf `main`.

    python3 tools/uebernehmen.py <zweig>                             # übernehmen und veröffentlichen
    python3 tools/uebernehmen.py <zweig> --erledigt TD-7 '<Text>'    # dabei TD-7 in TODO.md abhaken (mehrfach möglich)
    python3 tools/uebernehmen.py <zweig> --trocken                   # Vorprüfung und Probe-Merge: was würde geschehen?
    python3 tools/uebernehmen.py <zweig> --trotz-nicht-pruefbar      # veröffentlichen, obwohl die Schranke etwas nicht prüfen konnte

Merge, TODO.md, Versionsstempel, Commit und Prüfung geschehen in einer **Wegwerf-Kopie** (`git worktree add --detach`),
nie im Haupt-Checkout: Bis zum Push bleibt das lokale `main`, wie es ist. Nach rot, Konflikt, abgewiesenem Push oder
Strg+C ist nichts zurückzunehmen – derselbe Aufruf fängt neu an (nur was die Schranke schon grün hatte, läuft nicht noch einmal).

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

Rückgabewerte:
    0    erledigt (oder --trocken: es ginge)
    1    Vorprüfung oder Aufruf: nichts veröffentlicht (höchstens origin/… neu geholt und main vorgespult)
    2    Konflikt, der nicht nur aus Stempeln besteht: nichts veröffentlicht, main unverändert
    3    Prüfung (oder Stempeln) rot oder nicht prüfbar: nichts veröffentlicht, main unverändert
    4    Push abgewiesen: nichts veröffentlicht, main unverändert
    5    veröffentlicht und aufgeräumt, aber Pages zeigt den neuen Stempel noch nicht
    6    veröffentlicht, aber Worktree oder Zweig stehen noch
    7    veröffentlicht, aber main im Haupt-Checkout ließ sich nicht vorspulen
    130  abgebrochen (Strg+C, SIGTERM); die Meldung sagt, ob schon veröffentlicht war

Rotes wird nie aus dem Gemerkten genommen: War ein roter Lauf Zufall, genügt derselbe Aufruf noch einmal.

Für die Tests (tests/uebernehmen.test.mjs, tests/schranke.test.mjs): VK_PAGES (Adresse von docs/), VK_PAGES_FRIST und
VK_PAGES_PAUSE (Sekunden), VK_SPERRE (Datei der Rechner-Sperre).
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
MAIN, ORIGIN = "refs/heads/main", "refs/remotes/origin/main"   # volle Namen: ein Tag kann heißen wie ein Zweig
KOPIE = "vk-uebernehmen-"     # so heißen die eigenen Wegwerf-Kopien
SIGNALE = (signal.SIGINT, signal.SIGTERM, signal.SIGHUP)
# womit geprüft wird: ändert ein Zweig davon etwas, verlässt sich die Übernahme nicht auf seine Fassung allein
SELBST = ("tools/schranke.py", "tools/tests.mjs", "tools/stempel.py", "tools/browser.cjs", "tools/layout-pruefen.cjs", "tools/uebernehmen.py")
SPERRE = "/tmp/vanillekipferl-schwerer-lauf.lock"   # wie tools/browser.cjs
LISTEN = ("INHALT", "QUELLEN")          # die Listen in tools/stempel.py, die ein Zweig ergänzen darf
NUR_IM_ZWEIG = ("konsistenz", "git")    # dort nur für --konsistent: am Setzen und an --check unbeteiligt


class Abbruch(Exception):
    def __init__(self, code, text):
        super().__init__(text)
        self.code = code


def sag(text=""):
    print(text, flush=True)


class Schritt:
    """Eine Zeile je Schritt: „Schritt n/m Name: Ergebnis (Sekunden)“."""

    def __init__(self, name):
        self.kopf = f"Schritt {SCHRITTE.index(name) + 1}/{len(SCHRITTE)} {name}"
        self.seit = time.monotonic()

    def dauer(self):
        return time.monotonic() - self.seit

    def zwischen(self, text):
        sag(f"{self.kopf} … {text}")

    def fertig(self, text):
        sag(f"{self.kopf}: {text} ({self.dauer():.1f} s)")


# ---------- git ----------

def lauf(*args, cwd=WURZEL, allein=False):
    """`allein`: in eigener Sitzung – ein Strg+C im Terminal erreicht git dann nicht."""
    return subprocess.run(["git", *args], cwd=cwd, capture_output=True, encoding="utf-8", errors="replace", start_new_session=allein)


def git(*args, cwd=WURZEL, code=1):
    r = lauf(*args, cwd=cwd)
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


def wird_gestempelt(pfad):
    return pfad.startswith("docs/") and any(
        re.fullmatch(re.escape(m).replace(r"\*", "[^/]*"), pfad[5:]) for m in stempel.QUELLEN)


# ---------- Sperre und Wegwerf-Kopie ----------

def ablage():
    o = WURZEL / ".git" / "uebernehmen"
    o.mkdir(exist_ok=True)
    return o


def sperren():
    """flock fällt mit dem Prozess weg: eine verwaiste Sperre (Absturz, abgeschossen) hält niemanden auf."""
    f = open(WURZEL / ".git" / "uebernehmen.lock", "a+", encoding="utf-8")
    try:
        fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except OSError:
        f.seek(0)
        raise Abbruch(1, f"Es läuft schon eine Übernahme (Prozess {f.read().strip() or '?'}). Warte, bis sie fertig ist.")
    f.truncate(0)
    f.write(str(os.getpid()))
    f.flush()
    return f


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
    with ungestoert():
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

def vorpruefung(zweig, erledigt, trocken):
    s = Schritt("Vorprüfung")
    if lauf("symbolic-ref", "-q", "HEAD").stdout.strip() != MAIN:
        jetzt = lauf("symbolic-ref", "--short", "-q", "HEAD").stdout.strip()
        raise Abbruch(1, f"Der Haupt-Checkout steht auf „{jetzt or 'keinem Zweig'}“, nicht auf main.")
    if any((WURZEL / ".git" / n).exists() for n in ("MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "rebase-merge", "rebase-apply")):
        raise Abbruch(1, "Im Haupt-Checkout ist ein Merge, Rebase oder Cherry-Pick offen – zuerst beenden.")
    ref = f"refs/heads/{zweig}"
    if ref == MAIN or not ja("show-ref", "--verify", "-q", ref):
        raise Abbruch(1, f"Es gibt keinen Zweig „{zweig}“ zum Übernehmen.")
    baum = next((w["ordner"] for w in worktrees() if w["zweig"] == ref and w["ordner"].is_dir()), None)
    if baum and git("status", "--porcelain", cwd=baum).strip():
        raise Abbruch(1, f"Der Worktree des Zweigs ist nicht sauber: {baum}\n" + git("status", "--short", cwd=baum).rstrip())
    r = lauf("fetch", "-q", "origin")
    if r.returncode != 0:
        raise Abbruch(1, f"git fetch ist gescheitert (Netz?):\n{r.stderr.strip()}")

    tip = sha(ref)
    if enthalten(tip, "HEAD") or enthalten(tip, ORIGIN):
        raise Abbruch(1, f"„{zweig}“ bringt nichts Neues (schon in main enthalten) – Worktree und Zweig bleiben.")
    vor, zurueck = anzahl(f"{ORIGIN}..HEAD"), anzahl(f"HEAD..{ORIGIN}")
    if vor and zurueck:
        raise Abbruch(1, f"main und origin/main sind auseinandergelaufen ({vor} nur hier, {zurueck} nur dort) – zuerst klären, was die "
                         "lokalen Commits sind (git log origin/main..main); sollen sie mit: git merge origin/main, dann noch einmal.")
    basis = sha(ORIGIN) if zurueck else sha("HEAD")   # main, wie es nach dem Vorspulen ist
    online = sha(ORIGIN)                              # was veröffentlicht ist: dagegen richtet sich, was geprüft wird

    dateien = geaendert(f"HEAD...{tip}")
    betroffen = dateien | (geaendert(f"HEAD..{ORIGIN}") if zurueck else set()) | ({"TODO.md"} if erledigt else set())
    im_weg = []
    for eintrag in namen("status", "--porcelain=v1", "-z", "--untracked-files=all", "--no-renames"):
        xy, pfad = eintrag[:2], eintrag[3:]
        if pfad in betroffen or (xy != "??" and wird_gestempelt(pfad)):
            im_weg.append(pfad)
    if im_weg:
        raise Abbruch(1, "Im Haupt-Checkout liegen uncommittete Änderungen an Dateien, die diese Übernahme ändern würde "
                         "(sie gehören wem anderen, nichts wurde angefasst):\n  " + "\n  ".join(sorted(im_weg)))
    if erledigt:   # jetzt schon sagen, wenn eine Kennung nicht passt
        abhaken(git("show", f"{basis}:TODO.md"), erledigt, "")

    neu = anzahl(f"HEAD..{tip}")
    mit = git("log", "--oneline", f"{ORIGIN}..HEAD").strip()
    if zurueck and not trocken:
        r = vorspulen(ORIGIN)
        if r.returncode != 0:
            raise Abbruch(1, f"main lässt sich nicht auf origin/main vorspulen:\n{r.stderr.strip()}")
    s.fertig("in Ordnung" + (f", main um {zurueck} Commits vorgespult" if zurueck and not trocken else ""))
    if mit:
        sag("  Mit gepusht werden auch diese Commits, die schon auf main liegen:\n    " + mit.replace("\n", "\n    "))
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


def stempeln(kopie, zweig):
    s = Schritt("Stempel")
    muss_sauber_sein(kopie)
    r = subprocess.run([sys.executable, "tools/stempel.py"], cwd=kopie, capture_output=True, encoding="utf-8")
    if r.returncode != 0:
        raise Abbruch(3, f"tools/stempel.py ist gescheitert, main ist unverändert:\n{r.stdout}{r.stderr}")
    dateien = namen("diff", "--name-only", "-z", "--", "docs", cwd=kopie)
    if dateien:
        v = re.search(r"Stempel ([0-9a-f]{8})", r.stdout).group(1)
        festschreiben(kopie, f"Seite: Versionsstempel {v} nach der Übernahme von {zweig}", dateien)
        s.fertig(f"{v}, {len(dateien)} Dateien, eigener Commit")
    else:
        s.fertig("schon aktuell")


def pruefbefehle(vor):
    """Womit geprüft wird: die Schranke der Wegwerf-Kopie, also in der Fassung, die veröffentlicht würde."""
    return [("Schranke", [sys.executable, "tools/schranke.py", "--uebernahme", "--basis", vor["online"], "--zweig", vor["tip"]])]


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
    with open(os.environ.get("VK_SPERRE", SPERRE), "a+", encoding="utf-8") as f:
        try:
            fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            s.zwischen("wartet auf einen anderen schweren Lauf")
            fcntl.flock(f, fcntl.LOCK_EX)
        yield


def stempel_teile(quelle):
    """tools/stempel.py als Daten gelesen (ast, nichts davon läuft): die beiden Listen und alles, womit sonst gerechnet wird,
    ohne Kommentare und Docstrings."""
    listen, rest = {}, []
    for k in ast.parse(quelle).body:
        if isinstance(k, ast.Expr) and isinstance(k.value, ast.Constant):
            continue
        if isinstance(k, ast.FunctionDef):
            if k.name in NUR_IM_ZWEIG:
                continue
            if ast.get_docstring(k) is not None:
                del k.body[0]
        name = getattr(k.targets[0], "id", None) if isinstance(k, ast.Assign) and len(k.targets) == 1 else None
        if name in LISTEN and name not in listen:
            listen[name] = ast.literal_eval(k.value)   # nur eine wörtliche Liste, sonst ValueError
            k.value = ast.Constant(None)
        rest.append(ast.dump(k))
    return listen, rest


def neue_listen(von_main, vom_zweig):
    """Womit main's stempel.py den Zweig prüfen darf: (Listen des Zweigs oder {} für seine eigenen, Grund für Rot oder None)."""
    alt, rechnung = stempel_teile(von_main)
    try:
        neu, andere = stempel_teile(vom_zweig)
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
    if andere != rechnung:
        return {}, "tools/stempel.py bringt neue Einträge und zugleich eine andere Rechnung – von Hand übernehmen"
    return neu, None


def nachpruefen(kopie, vor, env, s):
    """Der Zweig ändert die Prüfung selbst: dazu der Stempel-Test in der Fassung von main und alle Testdateien, ohne
    Gemerktes und ohne seine tests.mjs. Neue Einträge in INHALT und QUELLEN nimmt main's Code dabei vom Zweig. Gibt zurück,
    was rot ist (oder None)."""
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
    dateien = sorted(p.relative_to(kopie).as_posix() for p in kopie.glob("tests/*.test.mjs"))
    if not dateien:
        return "keine Testdateien"
    log = ablage() / "nachpruefung.log"
    with rechner_sperre(s), open(log, "w", encoding="utf-8") as f:
        code = ausfuehren(["node", "--test", *dateien], kopie, env, f)
    if code != 0:
        rot = [z for z in log.read_text(encoding="utf-8", errors="replace").split("\n") if "✖" in z]
        for z in list(dict.fromkeys(rot))[:10]:
            sag("  " + z.strip())
        sag(f"  ganze Ausgabe: {log}")
        return "Tests, alle Dateien"
    sag(f"  alle {len(dateien)} Testdateien grün, Stempel nach der Fassung von main aktuell")
    return None


def pruefen(kopie, vor, trotz):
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
        for _, befehl in pruefbefehle(vor):
            code = ausfuehren(befehl, kopie, env, f)
            if code != 0:
                break
    aus = log.read_text(encoding="utf-8", errors="replace").replace(str(kopie), ".")
    for z in aus.rstrip().split("\n"):
        sag("  " + z)
    if not re.search(r"^  Stand \w+.*Kennung ", aus, re.M):   # ohne ihren Schlussblock hat die Schranke nichts geprüft
        code = code or 1
        s.fertig(f"ROT (die Schranke lief nicht durch, Rückgabe {code})")
        raise Abbruch(3, f"Nichts veröffentlicht, main ist unverändert; ganze Ausgabe: {log}")
    nochmal = "im Zweig beheben und committen, dann denselben Befehl noch einmal (war es Zufall, genügt der Befehl: Rotes wird neu geprüft)."
    if code == 0 or code == 2 and trotz:
        rot = nachpruefen(kopie, vor, env, s)
        if rot:
            s.fertig(f"ROT ({rot})")
            raise Abbruch(3, f"Nichts veröffentlicht, main ist unverändert.\nWeiter: {nochmal}")
        m = re.search(r"^  Einstufung: (.*)$", aus, re.M)
        s.fertig("grün" + (f", Einstufung des Zweigs: {m.group(1)}" if m else "") if code == 0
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

def pushen(stand, stand_der_dinge):
    """Den geprüften Stand pushen, dann main im Haupt-Checkout nachziehen. Gibt (alter, neuer Stempel, Hindernis) zurück."""
    s = Schritt("Push")
    alt = stempel_von(ORIGIN)
    stand_der_dinge["push"] = stand
    r = lauf("push", "-q", "origin", f"{stand}:{MAIN}")   # genau der geprüfte Stand, was immer main inzwischen ist
    if r.returncode != 0:
        stand_der_dinge["push"] = None
        s.fertig("abgewiesen")
        raise Abbruch(4, f"{r.stderr.strip()}\nNichts veröffentlicht, main ist unverändert. Denselben Befehl noch einmal aufrufen: "
                         "er holt origin/main und fängt neu an.")
    stand_der_dinge["veroeffentlicht"] = stand
    if lauf("symbolic-ref", "-q", "HEAD").stdout.strip() != MAIN:
        hindernis = "Der Haupt-Checkout steht nicht mehr auf main."
    else:
        r = vorspulen(stand)
        hindernis = None if r.returncode == 0 else r.stderr.strip()
    s.fertig(f"{stand[:7]} auf origin/main" + (", main NICHT vorgespult" if hindernis else ", main vorgespult"))
    return alt, stempel_von(stand), hindernis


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


def uebernehmen(a, adresse, stand_der_dinge):
    erledigt = [(k, t.strip()) for k, t in a.erledigt or []]
    if any(not re.fullmatch(r"TD-\d+", k) or not t or "\n" in t for k, t in erledigt) or len({k for k, _ in erledigt}) < len(erledigt):
        raise Abbruch(1, "--erledigt braucht je eine Kennung TD-<n> (keine doppelt) und eine Zeile Text.")
    if not (WURZEL / ".git").is_dir():
        raise Abbruch(1, f"{WURZEL} ist nicht der Haupt-Checkout – dort aufrufen (python3 tools/uebernehmen.py {a.zweig}).")
    sperre = sperren()  # noqa: F841  (offen halten bis zum Ende)
    reste_wegraeumen()
    vor = vorpruefung(a.zweig, erledigt, a.trocken)

    with wegwerf_kopie(vor["basis"]) as kopie:
        if a.trocken:
            n = mergen(kopie, a.zweig, vor["tip"], "origin/main" if vor["vorspulen"] else "main")
            sag("Es würde geschehen:")
            if vor["vorspulen"]:
                sag(f"  main um {vor['vorspulen']} Commits auf origin/main vorspulen")
            sag(f"  „{a.zweig}“ mergen ({vor['umfang']}) – probiert: " + (f"{n} Stempel-Konflikte, lösbar" if n else "ohne Konflikt"))
            if erledigt:
                sag(f"  in TODO.md abhaken: {', '.join(k for k, _ in erledigt)}")
            sag("  stempeln, prüfen (tools/schranke.py), pushen, main vorspulen, Auslieferung kontrollieren")
            sag(f"  Worktree {vor['baum']} und Zweig entfernen" if vor["baum"] else "  Zweig entfernen")
            return 0
        merge(kopie, a.zweig, vor["tip"], erledigt)
        stempeln(kopie, a.zweig)
        stand = pruefen(kopie, vor, a.trotz_nicht_pruefbar)

    stand_der_dinge["von_hand"] = von_hand(a.zweig, vor["baum"])
    alt, neu, hindernis = pushen(stand, stand_der_dinge)
    da = ausgeliefert(alt, neu, adresse)
    if hindernis:
        sag(f"Abbruch: Die Seite ist veröffentlicht ({stand[:7]} auf origin/main), aber main im Haupt-Checkout ist nicht nachgezogen:\n"
            f"  {hindernis}\nNichts wurde erzwungen. Dort, sobald nichts mehr im Weg ist: git merge origin/main\n"
            f"{stand_der_dinge['von_hand']}")
        return 7
    ganz = aufraeumen(a.zweig, vor["baum"], stand)
    sag(f"Fertig: {a.zweig} auf main, Stempel {neu}{'' if da else ' (Auslieferung noch nicht bestätigt)'} – {adresse}")
    return 6 if not ganz else 0 if da else 5


def main():
    p = Aufruf(description="Einen Zweig nach main übernehmen und veröffentlichen.", epilog="Näheres im Kopf der Datei.")
    p.add_argument("zweig")
    p.add_argument("--erledigt", nargs=2, action="append", metavar=("TD-<n>", "TEXT"), help="diese Zeile in TODO.md abhaken (mehrfach möglich)")
    p.add_argument("--trocken", action="store_true", help="nur Vorprüfung und Probe-Merge, ändert nichts an main")
    p.add_argument("--trotz-nicht-pruefbar", action="store_true", help="veröffentlichen, obwohl etwas nicht prüfbar war (Rotes nie)")
    a = p.parse_args()
    for s in SIGNALE:
        signal.signal(s, unterbrechen)
    stand_der_dinge = {"push": None, "veroeffentlicht": None}
    try:
        return uebernehmen(a, os.environ.get("VK_PAGES", ADRESSE), stand_der_dinge)
    except Abbruch as e:
        sag(f"Abbruch: {e}")
        return e.code
    except KeyboardInterrupt:
        fertig, unterwegs = stand_der_dinge["veroeffentlicht"], stand_der_dinge["push"]
        if fertig:
            sag(f"Abgebrochen – die Seite ist schon veröffentlicht ({fertig[:7]}). Im Haupt-Checkout: git merge origin/main\n"
                f"{stand_der_dinge['von_hand']}")
        elif unterwegs:
            sag(f"Abgebrochen während des Pushs: git fetch, dann nachsehen, ob origin/main auf {unterwegs[:7]} steht.")
        else:
            sag("Abgebrochen – nichts veröffentlicht, main ist unverändert. Derselbe Befehl fängt neu an.")
        return 130


if __name__ == "__main__":
    sys.exit(main())
