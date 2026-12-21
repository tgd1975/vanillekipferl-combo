"""Erzeugt tests/schutz/probe.txt.enc neu (siehe README.md). Nur bei absichtlicher Formatänderung."""
import pathlib
import sys

HIER = pathlib.Path(__file__).resolve().parent
sys.path.insert(0, str(HIER.parent.parent / "tools"))
import schutz  # noqa: E402

KLARTEXT = "Vanille-Probe: Töne c' d' e' – ✓\n"
PASSWORT = "Probe-Passwort"
KENNUNG = "fixture"
NAME = "probe.txt"


def erzeugen() -> bytes:
    return schutz.Schloss(PASSWORT, KENNUNG).verschluesseln(NAME, KLARTEXT.encode("utf-8"))


if __name__ == "__main__":
    (HIER / "probe.txt.enc").write_bytes(erzeugen())
    print("geschrieben:", HIER / "probe.txt.enc")
