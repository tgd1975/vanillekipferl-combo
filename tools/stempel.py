"""Versionsstempel für die Website: hängt an jeden lokalen Verweis auf Skripte, Stylesheets und Daten `?v=<stempel>`.

Warum: GitHub Pages lässt Browser Dateien 10 Minuten zwischenspeichern. Nach einem Update kombiniert ein Browser sonst
die neue Seite mit alten Skripten oder Stylesheets – die Seite sieht kaputt aus (so passiert in Firefox, 2026-12-20).
Der Stempel ist ein Hash über die Inhalte; ändert sich eine Datei, ändern sich alle Verweise, und der Browser holt neu.

Gestempelt wird nur auf `main`, und zwar von tools/uebernehmen.py: beim Übernehmen eines Zweigs und mit --direkt für
Commits ohne Zweig – von Hand stempelt niemand. Ein Zweig trägt keine Stempel-Änderung; neue Verweise stehen dort ohne `?v=`.

    python3 tools/stempel.py               # Stempel setzen (ruft tools/uebernehmen.py selbst auf)
    python3 tools/stempel.py --check       # nur prüfen; Exit 1, wenn der Stempel veraltet ist
    python3 tools/stempel.py --konsistent  # für Zweige: überall derselbe Wert, keiner entfernt; neue ohne Stempel zählen nicht
"""
import hashlib
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / "docs"
STEMPEL = re.compile(r"\?v=[0-9a-f]{8}")

# Dateien, deren Inhalt in den Stempel eingeht
INHALT = ["js/*.js", "viewer/*.js", "viewer/*.css", "viewer/*.html", "viewer/svg/*.svg", "gesang/*.js", "gesang/*.css",
          "gesang/*.html", "lagen/*.js", "lagen/*.css", "lagen/*.html", "lesen/*.js", "lesen/*.css", "lesen/*.html", "abzeichen/*.js", "abzeichen/*.css", "abzeichen/*.html", "medaille.css",
          "stimmen/*.js", "stimmen/*.css", "stimmen/*.html", "einstellungen/*.js", "einstellungen/*.css", "einstellungen/*.html", "handbuch/*.css", "handbuch/*.js",
          "handbuch/*.html", "film/*.html", "film/*.css", "film/*.jpg", "style.css", "kopf.css", "lage.css", "pedal.css", "index.html", "songs/*.json",
          # verschlüsselte Dateien geschützter Stücke (Binärdaten, Konzept geschuetzte-stuecke.md): nach Bytes
          "songs/*.enc", "viewer/svg/*.enc", "viewer/*.enc"]
# Dateien, in denen Verweise gestempelt werden
QUELLEN = ["index.html", "viewer/index.html", "gesang/index.html", "lagen/index.html", "lesen/index.html", "stimmen/index.html", "einstellungen/index.html", "abzeichen/index.html", "film/*.html", "handbuch/*.html", "js/*.js", "viewer/*.js",
           "gesang/*.js", "lagen/*.js", "lesen/*.js", "stimmen/*.js", "einstellungen/*.js", "abzeichen/*.js"]
# Verweise: import … from "x.js", new URL("x.js", …), href/src="x.css|x.js", poster="x.jpg"
MUSTER = [
    re.compile(r"""(from\s+["'])(\.{1,2}/[^"'?]+\.js)(\?v=[0-9a-f]{8})?(["'])"""),
    re.compile(r"""(new URL\(["'])(\.{1,2}/[^"'?]+\.js)(\?v=[0-9a-f]{8})?(["'])"""),
    re.compile(r"""((?:href|src)=")([^":?#]+\.(?:js|css|jpg))(\?v=[0-9a-f]{8})?(")"""),
    re.compile(r"""(poster=")([^":?#]+\.jpg)(\?v=[0-9a-f]{8})?(")"""),
]


def dateien(globs):
    return sorted({p for g in globs for p in DOCS.glob(g) if p.is_file()})


def stempel():
    h = hashlib.sha1()
    for p in dateien(INHALT):
        h.update(str(p.relative_to(DOCS)).encode())
        if p.suffix in (".enc", ".jpg"):   # Binärdaten: nach Bytes
            h.update(p.read_bytes())
        else:
            h.update(STEMPEL.sub("", p.read_text(encoding="utf-8")).encode())
    return h.hexdigest()[:8]


def setzen(text, v):
    for m in MUSTER:
        text = m.sub(lambda x: f"{x.group(1)}{x.group(2)}?v={v}{x.group(4)}", text)
    return text


def verweise(text):
    """Alle Stellen, an denen setzen() stempelt, als (Ziel, Stempel oder None)."""
    return [(x.group(2), x.group(3) and x.group(3)[3:]) for m in MUSTER for x in m.finditer(text)]


def ohne(text):
    """Der Text ohne die Stempel an diesen Stellen (ein „?v=…“ anderswo, etwa in einem Kommentar, bleibt)."""
    for m in MUSTER:
        text = m.sub(lambda x: f"{x.group(1)}{x.group(2)}{x.group(4)}", text)
    return text


def git(*args):
    r = subprocess.run(["git", "-C", str(DOCS.parent), *args], capture_output=True, encoding="utf-8")
    return r.stdout if r.returncode == 0 else None


def konsistenz():
    """Passt der Stempel eines Zweigs in sich? Ob er zum Inhalt passt, ist dort egal – die Übernahme stempelt neu."""
    basis = git("merge-base", "HEAD", "refs/heads/main") if (DOCS.parent / ".git").exists() else None
    werte, entfernt, neu = {}, [], 0
    for p in dateien(QUELLEN):
        rel = p.relative_to(DOCS).as_posix()
        hier = verweise(p.read_text(encoding="utf-8"))
        for _, v in hier:
            if v:
                werte.setdefault(v, set()).add(rel)
        blank = Counter(ziel for ziel, v in hier if not v)
        neu += sum(blank.values())
        if blank and basis:   # ohne .git lässt sich „neu“ nicht von „Stempel entfernt“ unterscheiden
            vorher = verweise(git("show", f"{basis.strip()}:docs/{rel}") or "")
            mit_vorher = Counter(ziel for ziel, v in vorher if v)
            mit_hier = Counter(ziel for ziel, v in hier if v)
            entfernt += [f"{rel}: {ziel}" for ziel in blank if mit_hier[ziel] < mit_vorher[ziel]]
    if len(werte) > 1:
        print("Halb gestempelt – die Verweise tragen verschiedene Stempel:")
        for v, wo in sorted(werte.items(), key=lambda x: len(x[1])):
            print(f"  ?v={v}: {', '.join(sorted(wo)[:5])}{' …' if len(wo) > 5 else ''}")
        print("Im Zweig nicht stempeln; an neuen Verweisen das ?v= weglassen (oder wie in der Nachbarzeile).")
    if entfernt:
        print(f"Stempel entfernt (stand auf main dabei): {', '.join(entfernt)} – das ?v= wieder dazuschreiben.")
    if len(werte) > 1 or entfernt:
        sys.exit(1)
    rest = f", {neu} Verweise ohne Stempel (den setzt die Übernahme)" if neu else ""
    print(f"Stempel einheitlich{rest}")


def main():
    if "--konsistent" in sys.argv:
        return konsistenz()
    v = stempel()
    alt = []
    for p in dateien(QUELLEN):
        t = p.read_text(encoding="utf-8")
        n = setzen(t, v)
        if n != t:
            alt.append(p.relative_to(DOCS))
            if "--check" not in sys.argv:
                p.write_text(n, encoding="utf-8")
    if "--check" in sys.argv:
        if alt:
            print(f"Stempel veraltet in: {', '.join(map(str, alt))} – python3 tools/stempel.py ausführen")
            sys.exit(1)
        print(f"Stempel {v} aktuell")
    else:
        print(f"Stempel {v}: {len(alt)} Dateien angepasst")


if __name__ == "__main__":
    main()
