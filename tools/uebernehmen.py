#!/usr/bin/env python3
"""Einen fertigen Zweig nach `main` übernehmen und veröffentlichen – mit einem Befehl, im Haupt-Checkout auf `main`.

    python3 tools/uebernehmen.py <zweig>            # übernehmen, stempeln, prüfen, pushen, Auslieferung, aufräumen
    python3 tools/uebernehmen.py <zweig> --trocken  # nur die Vorprüfung: was würde geschehen? Ändert nichts an main

Ablauf in sieben Schritten: Vorprüfung (vorher wird nichts geändert; main wird auf origin/main vorgespult) – Merge
(Konflikte löst er nur, wenn sie allein von den `?v=`-Stempeln kommen) – Versionsstempel als eigener Commit – Prüfung
(Stempel streng und die ganze Suite, in einer sauberen Kopie von HEAD: geprüft wird genau, was gepusht wird) – Push –
Kontrolle, dass Pages den neuen Stempel ausliefert – Worktree und Zweig entfernen. Fremde uncommittete Änderungen im
Haupt-Checkout werden weder gestasht noch mitcommittet; berühren sie den Zweig oder den Stempel, bricht er vorher ab.

Fortsetzen: nach roter Prüfung (im Zweig beheben, committen) oder abgewiesenem Push denselben Befehl noch einmal
aufrufen. Was begonnen ist, merkt er sich unter `.git/uebernehmen/`; dort liegt auch `pruefung.log`.

Rückgabewerte:
    0  erledigt (oder --trocken: es ginge)
    1  Vorprüfung oder Aufruf: nichts geändert (höchstens origin/… neu geholt und main vorgespult)
    2  Konflikt, der nicht nur aus Stempeln besteht: Merge abgebrochen
    3  Prüfung rot: Merge liegt lokal auf main, nichts gepusht
    4  Push abgewiesen: nichts auf origin
    5  gepusht und aufgeräumt, aber Pages zeigt den neuen Stempel noch nicht
    6  gepusht, aber Worktree oder Zweig ließen sich nicht entfernen

Für die Tests (tests/uebernehmen.test.mjs): VK_PAGES (Adresse von docs/), VK_PAGES_FRIST und VK_PAGES_PAUSE (Sekunden).
"""
import argparse
import fcntl
import glob
import http.client
import json
import os
import re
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

def lauf(*args, cwd=WURZEL):
    return subprocess.run(["git", *args], cwd=cwd, capture_output=True, encoding="utf-8", errors="replace")


def git(*args, cwd=WURZEL, code=1):
    r = lauf(*args, cwd=cwd)
    if r.returncode != 0:
        raise Abbruch(code, f"git {' '.join(args)} ist gescheitert:\n{(r.stdout + r.stderr).strip()}")
    return r.stdout


def ja(*args):
    return lauf(*args).returncode == 0


def enthalten(a, in_b):
    return ja("merge-base", "--is-ancestor", a, in_b)


def sha(ref):
    return git("rev-parse", "--verify", f"{ref}^{{commit}}").strip()


def namen(*args):
    return [n for n in git(*args).split("\0") if n]


def anzahl(bereich):
    return int(git("rev-list", "--count", bereich).strip())


def stempel_von(ref):
    """Der Stempel, den die Seite in diesem Stand trägt (None, wenn keiner oder mehrere)."""
    r = lauf("show", f"{ref}:docs/{SEITE}")
    werte = {v for _, v in stempel.verweise(r.stdout) if v}
    return werte.pop() if len(werte) == 1 else None


def worktree_von(zweig):
    ordner = None
    for zeile in git("worktree", "list", "--porcelain").splitlines():
        if zeile.startswith("worktree "):
            ordner = Path(zeile[9:])
        elif zeile == f"branch refs/heads/{zweig}":
            return ordner if ordner.is_dir() else None
    return None


def passt(pfad, muster):
    return re.fullmatch(re.escape(muster).replace(r"\*", "[^/]*"), pfad) is not None


def geht_in_den_stempel(pfad):
    """Wird die Datei gestempelt oder zählt ihr Inhalt für den Stempel? Dann darf sie nicht uncommittet sein."""
    if pfad == "tools/stempel.py":
        return True
    return pfad.startswith("docs/") and any(passt(pfad[5:], m) for m in stempel.INHALT + stempel.QUELLEN)


# ---------- gemerkter Stand und Sperre ----------

def ablage():
    o = WURZEL / ".git" / "uebernehmen"
    o.mkdir(exist_ok=True)
    return o


def merkdatei(zweig):
    return ablage() / (zweig.replace("%", "%25").replace("/", "%2F") + ".json")


def gemerkt(zweig):
    try:
        return json.loads(merkdatei(zweig).read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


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


# ---------- 1 Vorprüfung ----------

def vorpruefung(zweig, trocken):
    s = Schritt("Vorprüfung")
    jetzt = lauf("symbolic-ref", "--short", "-q", "HEAD").stdout.strip()
    if jetzt != "main":
        raise Abbruch(1, f"Der Haupt-Checkout steht auf „{jetzt or 'keinem Zweig'}“, nicht auf main.")
    if any((WURZEL / ".git" / n).exists() for n in ("MERGE_HEAD", "CHERRY_PICK_HEAD", "REVERT_HEAD", "rebase-merge", "rebase-apply")):
        raise Abbruch(1, "Im Haupt-Checkout ist ein Merge, Rebase oder Cherry-Pick offen – zuerst beenden.")
    if zweig == "main" or not ja("show-ref", "--verify", "-q", f"refs/heads/{zweig}"):
        raise Abbruch(1, f"Es gibt keinen Zweig „{zweig}“ zum Übernehmen.")
    baum = worktree_von(zweig)
    if baum and git("status", "--porcelain", cwd=baum).strip():
        raise Abbruch(1, f"Der Worktree des Zweigs ist nicht sauber: {baum}\n" + git("status", "--short", cwd=baum).rstrip())
    r = lauf("fetch", "-q", "origin")
    if r.returncode != 0:
        raise Abbruch(1, f"git fetch ist gescheitert (Netz?):\n{r.stderr.strip()}")

    stand = gemerkt(zweig)
    if stand and not enthalten(stand["tip"], "HEAD"):
        stand = None   # der begonnene Merge ist nicht (mehr) da: von vorn
    if not stand and (enthalten(zweig, "HEAD") or enthalten(zweig, "origin/main")):
        raise Abbruch(1, f"„{zweig}“ bringt nichts Neues (schon in main enthalten) – Worktree und Zweig bleiben.\n"
                         "Liegt ein Merge von Hand noch ungepusht auf main: stempeln, prüfen und pushen wie bei einem Commit direkt dort.")

    vor, zurueck = anzahl("origin/main..HEAD"), anzahl("HEAD..origin/main")
    auseinander = bool(vor and zurueck)
    if auseinander and not stand:
        raise Abbruch(1, f"main und origin/main sind auseinandergelaufen ({vor} nur hier, {zurueck} nur dort) – zuerst klären, "
                         "was die lokalen Commits sind (git log origin/main..main); sollen sie mit: git merge origin/main, dann noch einmal.")

    dreck = {}
    for eintrag in namen("status", "--porcelain=v1", "-z", "--untracked-files=all", "--no-renames"):
        dreck[eintrag[3:]] = eintrag[:2]
    vorgemerkt = sorted(p for p, xy in dreck.items() if xy[0] not in " ?")
    if vorgemerkt:
        raise Abbruch(1, "Im Haupt-Checkout liegen vorgemerkte (git add) Änderungen, die nicht zu dieser Übernahme gehören:\n  "
                         + "\n  ".join(vorgemerkt))
    dateien = set(namen("diff", "--name-only", "--no-renames", "-z", f"HEAD...{zweig}"))
    kommt = set(dateien)
    if zurueck:
        kommt |= set(namen("diff", "--name-only", "--no-renames", "-z", "HEAD...origin/main"))
    im_weg = sorted(p for p in dreck if p in kommt or geht_in_den_stempel(p))
    if im_weg:
        raise Abbruch(1, "Im Haupt-Checkout liegen uncommittete Änderungen an Dateien, die der Zweig oder der Stempel betrifft "
                         "(sie gehören wem anderen, nichts wurde angefasst):\n  " + "\n  ".join(im_weg))

    neu = anzahl(f"HEAD..{zweig}")
    mit = git("log", "--oneline", "origin/main..HEAD").strip()
    if trocken:
        s.fertig("in Ordnung")
        sag("Es würde geschehen:")
        if zurueck and not vor:
            sag(f"  main um {zurueck} Commits auf origin/main vorspulen")
        elif zurueck:
            sag(f"  origin/main dazumergen ({zurueck} Commits)")
        sag(f"  „{zweig}“ mergen ({neu} Commits, {len(dateien)} Dateien)" if neu else f"  „{zweig}“ ist schon gemergt: fortsetzen")
        if mit:
            sag("  mit gepusht würden auch diese Commits, die schon auf main liegen:\n    " + mit.replace("\n", "\n    "))
        sag("  stempeln, prüfen (Stempel und ganze Suite), pushen, Auslieferung kontrollieren")
        sag(f"  Worktree {baum} und Zweig entfernen" if baum else "  Zweig entfernen")
        return None

    if zurueck and not vor:
        git("merge", "--ff-only", "-q", "origin/main")
    s.fertig(f"{neu} Commits, {len(dateien)} Dateien" + (f", main um {zurueck} Commits vorgespult" if zurueck and not vor else "")
             if neu else "der Zweig ist schon gemergt, weiter")
    if mit and not stand:
        sag("  Mit gepusht werden auch diese Commits, die schon auf main liegen:\n    " + mit.replace("\n", "\n    "))
    return {"baum": baum, "dreck": set(dreck), "stand": stand}


# ---------- 2 Merge ----------

def nur_stempel_konflikt(pfad, stufen, v):
    """Der Inhalt ohne Stempel zusammengeführt – oder None, wenn mehr als Stempel kollidiert."""
    if not (pfad.startswith("docs/") and any(passt(pfad[5:], m) for m in stempel.QUELLEN) and {"2", "3"} <= stufen.keys()):
        return None
    with tempfile.TemporaryDirectory() as tmp:
        teile = []
        for nr in ("2", "1", "3"):   # unsere Seite, gemeinsame Herkunft, die andere
            roh = subprocess.run(["git", "cat-file", "blob", stufen[nr]], cwd=WURZEL, capture_output=True, check=True).stdout if nr in stufen else b""
            teil = Path(tmp) / nr
            teil.write_bytes(stempel.ohne(roh.decode("utf-8")).encode("utf-8"))
            teile.append(str(teil))
        r = subprocess.run(["git", "merge-file", "-p", *teile], capture_output=True)
    if r.returncode != 0:
        return None
    text = r.stdout.decode("utf-8")
    return stempel.setzen(text, v) if v else text


def mergen(quelle):
    """`quelle` nach main; Konflikte nur aus Stempeln löst er, sonst bricht er den Merge ab. Gibt deren Zahl zurück."""
    v = stempel_von("HEAD")
    r = lauf("merge", "--no-edit", quelle)
    if r.returncode == 0:
        return 0
    offen = namen("diff", "--name-only", "--diff-filter=U", "-z")
    if not offen:
        if (WURZEL / ".git" / "MERGE_HEAD").exists():
            lauf("merge", "--abort")
        raise Abbruch(2, f"git merge {quelle} ist gescheitert, nichts geändert:\n{(r.stdout + r.stderr).strip()}")
    echt = []
    for pfad in offen:
        stufen = {}
        for eintrag in namen("ls-files", "-u", "-z", "--", pfad):
            _, blob, nr = eintrag.split("\t")[0].split()
            stufen[nr] = blob
        text = nur_stempel_konflikt(pfad, stufen, v)
        if text is None:
            echt.append(pfad)
        else:
            (WURZEL / pfad).write_bytes(text.encode("utf-8"))
            git("add", "--", pfad)
    if echt:
        git("merge", "--abort")
        raise Abbruch(2, f"Konflikt beim Merge von {quelle} – abgebrochen, main ist wie vorher:\n  " + "\n  ".join(echt)
                         + "\nIm Worktree des Zweigs lösen (git merge main), committen, dann noch einmal aufrufen.")
    git("commit", "--no-edit", "-q", code=2)
    return len(offen)


def merge(zweig, vor):
    s = Schritt("Merge")
    was = []
    stand = vor["stand"]
    kopf = stand["vorher"] if stand else sha("HEAD")
    # vor dem Merge merken: auch ein abgeschossener Lauf lässt sich fortsetzen
    neu = {"zweig": zweig, "tip": sha(zweig), "vorher": kopf}
    if not enthalten("origin/main", "HEAD"):
        n = mergen("origin/main")
        was.append("origin/main dazu" + (f" ({n} Stempel-Konflikte gelöst)" if n else ""))
    if not enthalten(zweig, "HEAD"):
        merkdatei(zweig).write_text(json.dumps(neu), encoding="utf-8")
        try:
            n = mergen(zweig)
        except Abbruch:
            if stand:
                merkdatei(zweig).write_text(json.dumps(stand), encoding="utf-8")
            else:
                merkdatei(zweig).unlink()
            raise
        was.append(f"„{zweig}“ gemergt" + (f", {n} Stempel-Konflikte gelöst" if n else ""))
    s.fertig(", ".join(was) or "schon gemergt, übersprungen")
    return kopf


# ---------- 3 Stempel ----------

def stempeln(zweig, dreck):
    s = Schritt("Stempel")
    r = subprocess.run([sys.executable, "tools/stempel.py"], cwd=WURZEL, capture_output=True, encoding="utf-8")
    if r.returncode != 0:
        raise Abbruch(3, f"tools/stempel.py ist gescheitert, nichts gepusht:\n{r.stdout}{r.stderr}")
    geaendert = [p for p in namen("diff", "--name-only", "-z", "--", "docs") if p not in dreck]
    if geaendert:
        v = re.search(r"Stempel ([0-9a-f]{8})", r.stdout).group(1)
        git("commit", "-q", "-m", f"Seite: Versionsstempel {v} nach der Übernahme von {zweig}", "--", *geaendert, code=3)
        s.fertig(f"{v}, {len(geaendert)} Dateien, eigener Commit")
    else:
        s.fertig("schon aktuell")


# ---------- 4 Prüfung ----------

def pruefbefehle(baum):
    """Womit geprüft wird – die eine Stelle zum Austauschen (Konzept schneller-arbeiten.md, Stufe 3: tools/schranke.py)."""
    tests = sorted(glob.glob("tests/*.test.mjs", root_dir=baum))
    return [("Stempel", [sys.executable, "tools/stempel.py", "--check"]), ("Tests", ["node", "--test", *tests])]


def pruefen(zweig, vorher):
    s = Schritt("Prüfung")
    stand = sha("HEAD")
    log = ablage() / "pruefung.log"
    s.zwischen(f"Stempel und ganze Suite an {stand[:7]} (1 bis 3 min)")
    # nichts aus der Umgebung darf den Lauf einschränken (VK_NUR …); NODE_TEST_CONTEXT ließe ein inneres node --test nichts tun
    env = {k: w for k, w in os.environ.items() if not k.startswith("VK_") and k != "NODE_TEST_CONTEXT"}
    env["VK_STEMPEL"] = "streng"
    rot = None
    with tempfile.TemporaryDirectory(prefix="vk-uebernehmen-") as tmp:
        baum = Path(tmp) / "stand"
        git("worktree", "add", "--detach", "-q", str(baum), stand, code=3)
        try:
            with open(log, "w", encoding="utf-8") as f:
                for name, befehl in pruefbefehle(baum):
                    if subprocess.run(befehl, cwd=baum, env=env, stdout=f, stderr=subprocess.STDOUT).returncode != 0:
                        rot = name
                        break
        finally:
            lauf("worktree", "remove", "--force", str(baum))   # nur die eigene Wegwerf-Kopie
    if rot:
        zeilen = log.read_text(encoding="utf-8", errors="replace").splitlines()
        befunde = [z for z in zeilen if re.search(r"✖|^not ok|veraltet", z)]
        s.fertig(f"ROT ({rot})")
        for z in list(dict.fromkeys(befunde))[:15] or zeilen[-15:]:
            sag("  " + z.strip().replace(str(baum), "."))
        raise Abbruch(3, f"Nichts gepusht. Der Merge liegt lokal auf main; ganze Ausgabe: {log}\n"
                         f"Weiter: im Zweig beheben und committen, dann python3 tools/uebernehmen.py {zweig} noch einmal.\n"
                         f"Zurücknehmen (uncommittete Änderungen bleiben): git reset --keep {vorher[:10]}")
    s.fertig("grün")
    return stand


# ---------- 5 bis 7 ----------

def pushen(zweig, stand):
    s = Schritt("Push")
    alt = stempel_von("origin/main")
    # genau der geprüfte Stand, auch wenn inzwischen ein anderer Chat auf main committet hat
    r = lauf("push", "-q", "origin", f"{stand}:refs/heads/main")
    if r.returncode != 0:
        s.fertig("abgewiesen")
        raise Abbruch(4, f"{r.stderr.strip()}\nNichts gepusht. Noch einmal aufrufen (python3 tools/uebernehmen.py {zweig}): "
                         "ist origin/main weiter, wird es dazugemergt, neu gestempelt und geprüft.")
    s.fertig(f"{stand[:7]} auf origin/main")
    return alt, stempel_von(stand)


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


def aufraeumen(zweig, baum):
    s = Schritt("Aufräumen")
    merk = merkdatei(zweig)
    if baum and (baum / "film" / "build").exists():   # ein Bau ginge mit dem Worktree verloren (Skill film-drehen)
        merk.unlink(missing_ok=True)
        s.fertig(f"Worktree und Zweig bleiben, dort liegt ein Film-Bau: {baum}")
        return True
    if baum:
        r = lauf("worktree", "remove", str(baum))
        if r.returncode != 0:
            s.fertig(f"Worktree bleibt: {r.stderr.strip()}")
            return False
    r = lauf("branch", "-d", zweig)
    if r.returncode != 0:
        s.fertig(f"Zweig bleibt: {r.stderr.strip()}")
        return False
    merk.unlink(missing_ok=True)
    s.fertig("Worktree und Zweig entfernt" if baum else "Zweig entfernt")
    return True


class Aufruf(argparse.ArgumentParser):
    def error(self, message):   # nicht 2: die steht für „Konflikt“
        self.print_usage(sys.stderr)
        self.exit(1, f"{message}\n")


def main():
    p = Aufruf(description="Einen Zweig nach main übernehmen und veröffentlichen.", epilog="Näheres im Kopf der Datei.")
    p.add_argument("zweig")
    p.add_argument("--trocken", action="store_true", help="nur die Vorprüfung, ändert nichts an main")
    a = p.parse_args()
    adresse = os.environ.get("VK_PAGES", ADRESSE)
    try:
        if not (WURZEL / ".git").is_dir():
            raise Abbruch(1, f"{WURZEL} ist nicht der Haupt-Checkout – dort aufrufen (python3 tools/uebernehmen.py {a.zweig}).")
        sperre = sperren()  # noqa: F841  (offen halten bis zum Ende)
        vor = vorpruefung(a.zweig, a.trocken)
        if a.trocken:
            return 0
        vorher = merge(a.zweig, vor)
        stempeln(a.zweig, vor["dreck"])
        stand = pruefen(a.zweig, vorher)
        alt, neu = pushen(a.zweig, stand)
        da = ausgeliefert(alt, neu, adresse)
        weg = aufraeumen(a.zweig, vor["baum"])
    except Abbruch as e:
        sag(f"Abbruch: {e}")
        return e.code
    sag(f"Fertig: {a.zweig} auf main, Stempel {neu}{'' if da else ' (Auslieferung noch nicht bestätigt)'} – {adresse}")
    return 0 if da and weg else 5 if not da else 6


if __name__ == "__main__":
    sys.exit(main())
