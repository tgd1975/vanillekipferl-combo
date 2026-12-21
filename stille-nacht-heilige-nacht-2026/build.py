#!/usr/bin/env python3
"""Erzeugt die PDFs für „Stille Nacht“ aus den Notensatz-Quellen.

Quellen (in diesem Ordner):
  stille-nacht.ly       Notensatz: Partitur + alle Einzelstimmen (LilyPond)
  viewer.ly             dasselbe als SVG mit Zeitmarken für den Web-Viewer
  schuettelei.html      Bildkarte für die Schüttelei

Ausgabe (Ordner pdf/):
  stille-nacht-notensatz.pdf   Partitur, Stimmen und Schüttelei-Karte in einer Datei

Außerdem (für GitHub Pages, Ordner ../docs/):
  docs/songs/stille-nacht.json   Notenereignisse aller Stimmen für den Web-Trainer
                                 (aus trainer.ly + noten.ly)
  docs/noten/*.pdf               Kopie der PDFs
  docs/viewer/svg/*.svg          Notenseiten für den Web-Viewer (Zuordnung Seite -> Blatt im JSON)
  docs/viewer/<kennung>-schuettelei.html   Kopie der Schüttelei-Karte (je Stück, damit ein zweites Stück sie nicht ersetzt)

Voraussetzungen:
  - LilyPond >= 2.24 (im PATH oder per `pip install lilypond`)
  - Chrome/Chromium für die HTML-Bildkarte (headless)
  - pypdf (`pip install pypdf`)

Aufruf:  python3 build.py          (alles)
         python3 build.py --web    (nur docs/: SVG-Seiten und Trainer-JSON, ohne PDF und Chrome)
"""
import json
import os
import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
from fractions import Fraction

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "pdf"
DOCS = HERE.parent / "docs"
SONG_ID = "stille-nacht"

# Stimmen für den Trainer: id (= instrumentName in trainer.ly), Anzeigename, Art
PARTS = [
    ("sopran", "Sopran (Melodie)", "voice"),
    ("alt1", "Alt 1", "voice"),
    ("alt2", "Alt 2", "voice"),
    ("bass", "Bass (Gesang)", "voice"),
    ("gitarre", "Gitarre", "fretted"),
    ("uke-high", "Tenor-Ukulele (hohes g)", "fretted"),
    ("uke-low", "Tenor-Ukulele (low G)", "fretted"),
    ("e-bass", "E-Bass", "fretted"),
    ("klavier", "Klavier", "keys"),
    ("schuettelei", "Schüttelei", "shaker"),
]
# Saiten (Nummer -> MIDI der leeren Saite)
TUNINGS = {
    "gitarre": {1: 64, 2: 59, 3: 55, 4: 50, 5: 45, 6: 40},
    "uke-high": {1: 69, 2: 64, 3: 60, 4: 67},
    "uke-low": {1: 69, 2: 64, 3: 60, 4: 55},
    "e-bass": {1: 43, 2: 38, 3: 33, 4: 28},
}
STRING_NAMES = {
    "gitarre": {1: "e", 2: "H", 3: "G", 4: "D", 5: "A", 6: "E"},
    "uke-high": {1: "A", 2: "E", 3: "C", 4: "g"},
    "uke-low": {1: "A", 2: "E", 3: "C", 4: "G"},
    "e-bass": {1: "G", 2: "D", 3: "A", 4: "E"},
}
# Variable in noten.ly mit expliziten Saiten/Bünden (\N\fr "F")
FRET_VARS = {"gitarre": "gtr", "uke-high": "ukeHigh", "uke-low": "ukeLow"}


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


def notenlaenge(text: str) -> Fraction:
    """LilyPond-Dauer wie `4.` oder `8*3` -> Länge in ganzen Noten."""
    m = re.fullmatch(r"(\d+)(\.*)(?:\*(\d+)(?:/(\d+))?)?", text)
    if not m:
        raise ValueError(f"Dauer nicht lesbar: {text}")
    d = Fraction(1, int(m.group(1)))
    d = d * (2 - Fraction(1, 2 ** len(m.group(2))))
    if m.group(3):
        d = d * int(m.group(3)) / int(m.group(4) or 1)
    return d


def taktart(ly_text: str) -> dict:
    """Taktart, Schlag, Auftakt und Tempo (Schläge pro Minute) aus `global` in noten.ly. Bricht ab, wo etwas fehlt
    oder wechselt, statt still einen Ersatzwert zu nehmen."""
    g = ly_variable(ly_text, "global")
    zeiten = re.findall(r"\\time\s+(\d+)/(\d+)", g)
    if len(zeiten) != 1:
        sys.exit(f"noten.ly: `global` braucht genau eine Taktart (\\time), gefunden: {len(zeiten)}")
    zaehler, nenner = int(zeiten[0][0]), int(zeiten[0][1])
    regel = schlag_regel(zaehler, nenner)
    if not regel:
        sys.exit(f"noten.ly: Taktart {zaehler}/{nenner} hat keine Schlagregel (erlaubt: 2/4, 3/4, 4/4, 2/2, 3/8, 6/8, 9/8, 12/8)")
    schlag, unterteilung = regel
    tempi = re.findall(r"\\tempo\s+(?:\"[^\"]*\"\s+)?([0-9.*/]+)\s*=\s*(\d+)", g)
    if len(tempi) != 1:
        sys.exit(f"noten.ly: `global` braucht genau ein Tempo (\\tempo … = …), gefunden: {len(tempi)}")
    bpm = int(tempi[0][1]) * notenlaenge(tempi[0][0]) / schlag      # auf den Schlag der Taktart umgerechnet
    partial = re.findall(r"\\partial\s+([0-9.*/]+)", g)
    if len(partial) > 1 or len(re.findall(r"\\partial", g)) != len(partial):
        sys.exit("noten.ly: `global` hat mehr als einen oder einen unlesbaren \\partial (Auftakt)")
    auftakt = notenlaenge(partial[0]) if partial else Fraction(0)
    if auftakt >= Fraction(zaehler, nenner):
        sys.exit("noten.ly: der Auftakt (\\partial) ist nicht kürzer als ein Takt")
    return {"time": [zaehler, nenner], "barLength": Fraction(zaehler, nenner), "beatLength": schlag,
            "subdivision": unterteilung, "pickup": auftakt, "tempo": int(round(bpm))}


def find_lilypond() -> str:
    exe = shutil.which("lilypond")
    if exe:
        return exe
    try:
        import lilypond  # pip-Paket mit mitgelieferten Binaries
        return str(lilypond.executable())
    except ImportError:
        sys.exit("LilyPond nicht gefunden – installieren oder `pip install lilypond`.")


def find_chrome() -> str:
    for name in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser"):
        exe = shutil.which(name)
        if exe:
            return exe
    sys.exit("Chrome/Chromium nicht gefunden (wird für schuettelei.html gebraucht).")


def render_ly(lilypond: str, src: pathlib.Path, outdir: pathlib.Path) -> pathlib.Path:
    base = outdir / src.stem
    subprocess.run([lilypond, "-dno-point-and-click", "-o", str(base), str(src)],
                   check=True, cwd=HERE)
    return base.with_suffix(".pdf")


def render_html(chrome: str, src: pathlib.Path, dst: pathlib.Path) -> pathlib.Path:
    args = [chrome, "--headless=new", "--disable-gpu", "--no-pdf-header-footer",
            f"--print-to-pdf={dst}", src.as_uri()]
    if hasattr(os, "geteuid") and os.geteuid() == 0:
        args.insert(1, "--no-sandbox")  # Chrome verweigert sonst als root
    subprocess.run(args,
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return dst


# ---------------------------------------------------------------- Trainer-Export

def ly_variable(text: str, name: str) -> str:
    """Rohtext einer Variable aus noten.ly (bis zur schließenden Klammer)."""
    m = re.search(r"^" + re.escape(name) + r"\s*=", text, re.M)
    if not m:
        raise KeyError(name)
    i = text.index("{", m.end())
    depth = 0
    for j in range(i, len(text)):
        depth += {"{": 1, "}": -1}.get(text[j], 0)
        if depth == 0:
            return text[i + 1:j]
    raise ValueError(name)


def parse_notes_file(path: pathlib.Path):
    """event-listener-Ausgabe -> Liste von Noten {t, d, m, slurStart, slurEnd, tie}."""
    notes, by_t = [], {}
    for line in path.read_text().splitlines():
        f = line.split("\t")
        t = round(float(f[0]), 6)
        kind = f[1]
        if kind == "note":
            n = {"t": t, "d": round(float(f[4]), 6), "m": int(f[2])}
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
    return merged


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
    k, in_slur = 0, False
    for n in notes:
        if not in_slur and k < len(syllables):
            n["syl"] = syllables[k]
            k += 1
        if n.get("slurStart"):
            in_slur = True
        if n.get("slurEnd"):
            in_slur = False
    if k != len(syllables):
        raise ValueError(f"Silbenzahl passt nicht: {k} von {len(syllables)} verteilt")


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


def assign_frets(part_id, notes, ly_text):
    tuning = TUNINGS[part_id]
    if part_id in FRET_VARS:
        pairs = re.findall(r'\\(\d)\\fr "(\d+)"', ly_variable(ly_text, FRET_VARS[part_id]))
        if len(pairs) != len(notes):
            raise ValueError(f"{part_id}: {len(pairs)} Bundangaben für {len(notes)} Noten")
        for n, (st, fr) in zip(notes, pairs):
            n["s"], n["f"] = int(st), int(fr)
            assert tuning[n["s"]] + n["f"] == n["m"], (part_id, n)
    else:  # E-Bass: wie LilyPond-Tab – höchste freie Saite mit Bund >= 0 (Zweiklänge: oberer Ton zuerst)
        used = {}
        for n in sorted(notes, key=lambda n: (n["t"], -n["m"])):
            taken = used.setdefault(n["t"], set())
            for st in sorted(tuning):
                if st not in taken and n["m"] - tuning[st] >= 0:
                    n["s"], n["f"] = st, n["m"] - tuning[st]
                    taken.add(st)
                    break


CHORD_NAMES = {"c": "C", "cis": "Cis", "d": "D", "dis": "Dis", "e": "E", "f": "F", "fis": "Fis",
               "g": "G", "gis": "Gis", "a": "A", "ais": "Ais", "b": "H", "bes": "B"}


def parse_chords(text: str):
    body = ly_variable(text, "chordNames") if "chordNames" in text else ""
    body = body.split("{", 1)[1] if "{" in body else body
    t, out = 0.0, []
    for tok in body.split():
        m = re.fullmatch(r"([a-g](?:is|es)?)(\d+)(\.?)(?::(\w+))?", tok)
        if not m:
            continue
        d = 1 / int(m.group(2)) * (1.5 if m.group(3) else 1)
        out.append({"t": round(t, 6), "name": CHORD_NAMES[m.group(1)] + (m.group(4) or "")})
        t += d
    return out


# Teile des Lieds für den Lernpfad (Takt von, Takt bis): je drei Takte, der letzte Takt gehört schon zum nächsten Teil
# (Überlappung); der letzte Teil endet mit dem Stück. Der Name kommt aus dem Liedtext der Zeile, die dort beginnt
# (die ersten zwei Takte, siehe NAME_TAKTE).
PHRASES = [(1, 3), (3, 5), (5, 7), (7, 9), (9, 11), (11, 12)]
NAME_TAKTE = 2

# Blätter im Viewer: Untertitel im Notensatz -> Kennung, Kurzname, Stimmen für „nur dieses Blatt“
# (Übungsblätter zuerst: „Männerstimme“ enthält sonst kein anderes Stichwort, „Alt 1“ nicht „Gesang“)
SHEETS = [
    ("Übungsblatt Sopran", "ueb-sopran", "Sopran (Übungsblatt)", ["sopran"]),
    ("Übungsblatt Alt 1", "ueb-alt1", "Alt 1 (Übungsblatt)", ["alt1"]),
    ("Übungsblatt Alt 2", "ueb-alt2", "Alt 2 (Übungsblatt)", ["alt2"]),
    ("Übungsblatt Männerstimme", "ueb-bass", "Bass (Übungsblatt)", ["bass"]),
    ("Übungsblatt Gitarre", "ueb-gitarre", "Gitarre (Übungsblatt)", ["gitarre"]),
    ("Übungsblatt Klavier", "ueb-klavier", "Klavier (Übungsblatt)", ["klavier"]),
    ("Partitur", "partitur", "Partitur", None),
    ("Gitarre", "gitarre", "Gitarre", ["gitarre", "bass"]),   # vor „Gesang“: Untertitel enthält „Bass-Gesang“
    ("Gesang", "gesang", "Gesang", ["sopran", "alt1", "alt2", "bass"]),
    ("hohes g", "uke-high", "Ukulele (hohes g)", ["uke-high"]),
    ("low G", "uke-low", "Ukulele (low G)", ["uke-low"]),
    ("E-Bass", "e-bass", "E-Bass", ["e-bass"]),
    ("Klavier", "klavier", "Klavier", ["klavier", "alt2"]),
]


def export_viewer(lilypond: str, tmp: pathlib.Path):
    """viewer.ly -> SVG-Seiten nach docs/viewer/svg/, liefert die Blatt-Liste für das JSON."""
    work = tmp / "viewer"
    work.mkdir()
    for f in ("noten.ly", "stille-nacht.ly", "viewer.ly"):
        shutil.copy(HERE / f, work / f)
    subprocess.run([lilypond, "--svg", "-dno-point-and-click", "viewer.ly"],
                   check=True, cwd=work, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    pages = sorted(work.glob("viewer-*.svg"), key=lambda f: int(f.stem.rsplit("-", 1)[1]))
    out = DOCS / "viewer" / "svg"
    out.mkdir(parents=True, exist_ok=True)
    for old in out.glob(f"{SONG_ID}-*.svg"):
        old.unlink()
    subtitles = re.findall(r'subtitle = "([^"]+)"', (HERE / "stille-nacht.ly").read_text() + (HERE / "viewer.ly").read_text())
    sheets, cur = [], None
    for i, page in enumerate(pages, 1):
        svg = page.read_text()
        name = f"{SONG_ID}-{i}.svg"
        (out / name).write_text(svg)
        for sub in subtitles:
            if f"<tspan>{sub}</tspan>" in svg:
                key, sid, title, parts = next(x for x in SHEETS if x[0] in sub)
                cur = {"id": sid, "title": title, "subtitle": sub, "pages": []}
                if parts:
                    cur["parts"] = parts
                sheets.append(cur)
        if cur is None:
            raise ValueError(f"Seite {i}: kein Blatt-Untertitel gefunden")
        cur["pages"].append(f"svg/{name}")
    karte = f"{SONG_ID}-schuettelei.html"      # je Stück, damit ein zweites Stück die Karte nicht ersetzt
    sheets.append({"id": "schuettelei", "title": "Schüttelei-Karte", "html": karte,
                   "parts": ["schuettelei"]})
    shutil.copy(HERE / "schuettelei.html", DOCS / "viewer" / karte)
    return sheets


def export_trainer(lilypond: str, tmp: pathlib.Path, sheets=None) -> pathlib.Path:
    work = tmp / "trainer"
    work.mkdir()
    for f in ("noten.ly", "trainer.ly"):
        shutil.copy(HERE / f, work / f)
    subprocess.run([lilypond, "-dno-point-and-click", str(work / "trainer.ly")],
                   check=True, cwd=work, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    ly_text = (HERE / "noten.ly").read_text()
    syllables = lyric_syllables(ly_variable(ly_text, "verseOne"))
    takt = taktart(ly_text)
    parts = []
    for pid, name, kind in PARTS:
        if pid == "klavier":
            notes = []
            for hand in ("piano-rh", "piano-lh"):
                for n in parse_notes_file(work / f"trainer-{hand}.notes"):
                    n["hand"] = hand[-2:]
                    notes.append(n)
            notes.sort(key=lambda n: (n["t"], -n["m"]))
        else:
            notes = parse_notes_file(work / f"trainer-{pid}.notes")
        if kind == "voice":
            assign_lyrics(notes, syllables)
        if kind == "fretted":
            assign_frets(pid, notes, ly_text)
        if kind != "keys":
            mark_chord_tones(notes)
        for n in notes:
            for k in ("slurStart", "slurEnd", "tie"):
                n.pop(k, None)
        part = {"id": pid, "name": name, "kind": kind, "notes": notes}
        if pid in TUNINGS:
            part["strings"] = [{"n": st, "name": STRING_NAMES[pid][st], "m": m}
                               for st, m in sorted(TUNINGS[pid].items())]
        parts.append(part)
    melody = next(p for p in parts if p["id"] == "sopran")
    song = {
        "id": SONG_ID,
        "title": "Stille Nacht, heilige Nacht",
        "credits": "Melodie: Franz Xaver Gruber (1818) · Text: Joseph Mohr (1816)",
        "key": "C-Dur",
        "time": takt["time"],
        "barLength": float(takt["barLength"]),
        "beatLength": float(takt["beatLength"]),
        "subdivision": takt["subdivision"],
        "pickup": float(takt["pickup"]),
        "tempo": takt["tempo"],
        "length": max(n["t"] + n["d"] for n in melody["notes"]),
        "chords": parse_chords(ly_text),
        "lyrics": [{"t": n["t"], "syl": n["syl"]} for n in melody["notes"] if "syl" in n],
        "phrases": phrases(melody["notes"], float(takt["barLength"]), float(takt["pickup"])),
        "parts": parts,
    }
    if sheets:
        song["sheets"] = sheets
    dst = DOCS / "songs" / f"{SONG_ID}.json"
    dst.parent.mkdir(parents=True, exist_ok=True)
    dst.write_text(json.dumps(song, ensure_ascii=False, indent=1))
    return dst


def phrases(melody, bar_len, pickup=0.0):
    """Teile mit Namen aus den Silben der Melodie, z. B. „Stille Nacht, heilige Nacht“ – nur die Zeile, die im Teil
    beginnt (die ersten NAME_TAKTE Takte), nicht der Text des überlappenden Takts. Takt 1 ist der erste volle Takt;
    ein Auftakt gehört zu Teil 1 (Teil 1 beginnt bei 0)."""
    out = []
    for a, b in PHRASES:
        ende = min(b, a + NAME_TAKTE - 1)
        lo = 0.0 if a == 1 else pickup + (a - 1) * bar_len
        syl = [n["syl"] for n in melody if "syl" in n and lo - 1e-6 <= n["t"] < pickup + ende * bar_len - 1e-6]
        text = "".join(s[:-1] if s.endswith("-") else s + " " for s in syl).strip().rstrip(",.!")
        out.append({"from": a, "to": b, "name": text[:1].upper() + text[1:]})
    return out


def merge(parts, dst: pathlib.Path) -> None:
    from pypdf import PdfWriter
    writer = PdfWriter()
    for p in parts:
        writer.append(str(p))
    with open(dst, "wb") as fh:
        writer.write(fh)


def main() -> None:
    lilypond = find_lilypond()
    if "--web" in sys.argv:
        with tempfile.TemporaryDirectory() as tmp:
            tmp = pathlib.Path(tmp)
            song = export_trainer(lilypond, tmp, export_viewer(lilypond, tmp))
        print("erzeugt:", song.relative_to(HERE.parent), "und docs/viewer/svg/")
        return
    chrome = find_chrome()
    OUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        noten = render_ly(lilypond, HERE / "stille-nacht.ly", tmp)
        karte = render_html(chrome, HERE / "schuettelei.html", tmp / "schuettelei.pdf")
        merge([noten, karte], OUT / "stille-nacht-notensatz.pdf")
        sheets = export_viewer(lilypond, tmp)
        song = export_trainer(lilypond, tmp, sheets)
    noten_dir = DOCS / "noten"
    noten_dir.mkdir(parents=True, exist_ok=True)
    for f in sorted(OUT.glob("*.pdf")):
        shutil.copy(f, noten_dir / f.name)
        print("erzeugt:", f.relative_to(HERE.parent), "(+ Kopie in docs/noten/)")
    print("erzeugt:", song.relative_to(HERE.parent))


if __name__ == "__main__":
    main()
