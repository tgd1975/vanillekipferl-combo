#!/usr/bin/env python3
"""Nur die Trainer-Daten eines geschützten Stücks bauen, für tools/trainer-vergleich.mjs.

  vergleich-daten.py <Stück-Ordner> <Ziel-Ordner> <geheim.toml mit dem Probe-Passwort>

Schreibt <Ziel>/<kennung>.json.enc: die Stimmen mit ihren Noten, wie tools/lied.py sie exportiert, aber ohne Notenblätter,
Karte, PDF und Liste (die brauchen ein Vielfaches der Zeit und sagen dem Trainer nichts). Verschlüsselt wird mit der Datei,
die hier genannt ist, und mit keiner anderen; in die Quellen schreibt das Werkzeug nichts.
"""
import json
import pathlib
import sys
import tempfile

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import lied


def main():
    ordner, ziel, geheim = (pathlib.Path(a).resolve() for a in sys.argv[1:4])
    s = lied.lade_stueck(ordner)
    if not s.get("geschuetzt"):
        lied.abbruch(f"{s['kennung']}: kein geschütztes Stück, seine Daten stehen in docs/songs/")
    schloss = lied.schloss_fuer(s, geheim)
    with tempfile.TemporaryDirectory() as tmp:
        parts, takt = lied.export_trainer(lied.find_lilypond(), s, pathlib.Path(tmp), False)
    song = {"id": s["kennung"], "barLength": float(takt["barLength"]), "beatLength": float(takt["beatLength"]),
            "pickup": float(takt["pickup"]), "tempo": takt["tempo"], "length": lied.stuecklaenge(parts, takt["pausen_ende"]),
            "parts": parts}
    lied.Ausgabe(ziel, schloss).schreibe(f"{s['kennung']}.json", json.dumps(song, ensure_ascii=False))


if __name__ == "__main__":
    main()
