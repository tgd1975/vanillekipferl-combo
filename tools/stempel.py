"""Versionsstempel für die Website: hängt an jeden lokalen Verweis auf Skripte, Stylesheets und Daten `?v=<stempel>`.

Warum: GitHub Pages lässt Browser Dateien 10 Minuten zwischenspeichern. Nach einem Update kombiniert ein Browser sonst
die neue Seite mit alten Skripten oder Stylesheets – die Seite sieht kaputt aus (so passiert in Firefox, 2026-12-20).
Der Stempel ist ein Hash über die Inhalte; ändert sich eine Datei, ändern sich alle Verweise, und der Browser holt neu.

    python3 tools/stempel.py          # Stempel setzen (vor jedem Commit, der docs/ ändert)
    python3 tools/stempel.py --check  # nur prüfen; Exit 1, wenn der Stempel veraltet ist
"""
import hashlib
import re
import sys
from pathlib import Path

DOCS = Path(__file__).resolve().parent.parent / "docs"
STEMPEL = re.compile(r"\?v=[0-9a-f]{8}")

# Dateien, deren Inhalt in den Stempel eingeht
INHALT = ["js/*.js", "viewer/*.js", "viewer/*.css", "viewer/*.html", "viewer/svg/*.svg", "gesang/*.js", "gesang/*.css",
          "gesang/*.html", "lagen/*.js", "lagen/*.css", "lagen/*.html", "lesen/*.js", "lesen/*.css", "lesen/*.html", "abzeichen/*.js", "abzeichen/*.css", "abzeichen/*.html", "medaille.css",
          "stimmen/*.js", "stimmen/*.css", "stimmen/*.html", "einstellungen/*.js", "einstellungen/*.css", "einstellungen/*.html", "handbuch/*.css", "handbuch/*.js",
          "handbuch/*.html", "film/*.html", "film/*.css", "film/*.jpg", "style.css", "kopf.css", "pedal.css", "index.html", "songs/*.json",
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


def main():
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
