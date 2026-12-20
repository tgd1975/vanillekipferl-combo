#!/usr/bin/env python3
"""Erzeugt die PDFs für „Stille Nacht“ aus den Notensatz-Quellen.

Quellen (in diesem Ordner):
  stille-nacht.ly       Notensatz: Partitur + alle Einzelstimmen (LilyPond)
  e-bass-vergleich.ly   E-Bass: Original aus dem Klavierheft vs. angepasste Fassung
  schuettelei.html      Bildkarte für die Schüttelei

Ausgabe (Ordner pdf/):
  stille-nacht-notensatz.pdf   Partitur, Stimmen und Schüttelei-Karte in einer Datei
  e-bass-vergleich.pdf

Voraussetzungen:
  - LilyPond >= 2.24 (im PATH oder per `pip install lilypond`)
  - Chrome/Chromium für die HTML-Bildkarte (headless)
  - pypdf (`pip install pypdf`)

Aufruf:  python3 build.py
"""
import os
import pathlib
import shutil
import subprocess
import sys
import tempfile

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE / "pdf"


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


def merge(parts, dst: pathlib.Path) -> None:
    from pypdf import PdfWriter
    writer = PdfWriter()
    for p in parts:
        writer.append(str(p))
    with open(dst, "wb") as fh:
        writer.write(fh)


def main() -> None:
    lilypond = find_lilypond()
    chrome = find_chrome()
    OUT.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        tmp = pathlib.Path(tmp)
        noten = render_ly(lilypond, HERE / "stille-nacht.ly", tmp)
        karte = render_html(chrome, HERE / "schuettelei.html", tmp / "schuettelei.pdf")
        merge([noten, karte], OUT / "stille-nacht-notensatz.pdf")
        vergleich = render_ly(lilypond, HERE / "e-bass-vergleich.ly", tmp)
        shutil.copy(vergleich, OUT / "e-bass-vergleich.pdf")
    for f in sorted(OUT.glob("*.pdf")):
        print("erzeugt:", f.relative_to(HERE))


if __name__ == "__main__":
    main()
