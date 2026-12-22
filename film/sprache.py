#!/usr/bin/env python3
"""Die gesprochenen Sätze des Drehbuchs: je Satz eine WAV von Microsoft Azure, gemerkt unter ~/.cache/vanillekipferl-film/.

    python3 film/sprache.py            fehlende Sätze holen; gibt JSON aus: {satzId: {"datei": …, "dauer": …}}
    python3 film/sprache.py --cache    nur, was schon gemerkt ist (ohne Netz, ohne Schlüssel – für den Test)

Der Schlüssel steht in ~/.config/vanillekipferl-film/azure.toml (Felder `schluessel`, `region`) und wird nie ausgegeben,
auch nicht in Fehlermeldungen. An Microsoft gehen nur die Sätze selbst.
"""
import hashlib
import json
import os
import re
import subprocess
import sys
import time
import tomllib
import urllib.error
import urllib.request
import wave
from pathlib import Path
from xml.sax.saxutils import escape

DREHBUCH = Path(__file__).with_name("drehbuch.toml")
CACHE = Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache") / "vanillekipferl-film"
SCHLUESSEL = Path.home() / ".config" / "vanillekipferl-film" / "azure.toml"
FORMAT = "riff-48khz-16bit-mono-pcm"
# Stille am Anfang und Ende abschneiden, damit der Satz auf seine Zeit gelegt werden kann
BESCHNITT = ("silenceremove=start_periods=1:start_threshold=-50dB,areverse,"
             "silenceremove=start_periods=1:start_threshold=-50dB,areverse")
ABSTAND = 3.1  # Sekunden zwischen zwei Anfragen: die freie Stufe erlaubt rund 20 je Minute


def saetze(d):
    for szene in d["szene"]:
        for i, z in enumerate(szene["zeile"]):
            if z.get("wer") in ("K", "KE"):
                yield f"s{szene['nr']:02}-{i + 1}", z["text"], d["stimmen"][z["wer"]]


def merkname(text, stimme):
    kern = json.dumps([text, stimme["name"], stimme["pitch"], FORMAT, BESCHNITT], ensure_ascii=False)
    return CACHE / (hashlib.sha256(kern.encode()).hexdigest()[:32] + ".wav")


def dauer(datei):
    with wave.open(str(datei)) as w:
        return w.getnframes() / w.getframerate()


def zugang():
    try:
        with open(SCHLUESSEL, "rb") as f:
            c = tomllib.load(f)
        region, key = str(c["region"]).strip(), str(c["schluessel"]).strip()
    except FileNotFoundError:
        sys.exit(f"Schlüsseldatei fehlt: {SCHLUESSEL} (Felder schluessel, region)")
    except Exception:   # absichtlich ohne die Meldung: sie könnte Teile der Datei zitieren
        sys.exit(f"Schlüsseldatei nicht lesbar: {SCHLUESSEL} (Felder schluessel, region)")
    if not re.fullmatch(r"[a-z0-9]+", region) or not re.fullmatch(r"[\x21-\x7e]+", key):
        sys.exit(f"Schlüsseldatei: Region oder Schlüssel haben unerlaubte Zeichen ({SCHLUESSEL})")
    return region, key


def anfrage(region, key, text, stimme):
    ssml = ('<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="de-AT">'
            f'<voice name="{escape(stimme["name"])}"><prosody pitch="{escape(stimme["pitch"])}">{escape(text)}</prosody></voice></speak>')
    q = urllib.request.Request(f"https://{region}.tts.speech.microsoft.com/cognitiveservices/v1", data=ssml.encode(),
                               headers={"Ocp-Apim-Subscription-Key": key, "Content-Type": "application/ssml+xml",
                                        "X-Microsoft-OutputFormat": FORMAT, "User-Agent": "tts-client"})
    for versuch in range(4):
        try:
            with urllib.request.urlopen(q, timeout=40) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            if e.code == 429 and versuch < 3:
                print("Azure: zu viele Anfragen, warte …", file=sys.stderr)
                time.sleep(20)
                continue
            sys.exit(f"Azure: HTTP {e.code}")
        except Exception as e:   # nur die Art des Fehlers, nie die Anfrage
            sys.exit(f"Azure nicht erreichbar ({type(e).__name__})")


def main():
    nur_cache = "--cache" in sys.argv[1:]
    with open(DREHBUCH, "rb") as f:
        d = tomllib.load(f)
    CACHE.mkdir(parents=True, exist_ok=True)
    aus, zugang_, letzte = {}, None, 0.0
    for kennung, text, stimme in saetze(d):
        ziel = merkname(text, stimme)
        if not ziel.exists():
            if nur_cache:
                continue
            zugang_ = zugang_ or zugang()
            time.sleep(max(0.0, ABSTAND - (time.monotonic() - letzte)))
            letzte = time.monotonic()
            print(f"Azure: {kennung} {text}", file=sys.stderr)
            roh = ziel.with_suffix(".roh.wav")
            roh.write_bytes(anfrage(*zugang_, text, stimme))
            fertig = ziel.with_suffix(".neu.wav")
            subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(roh), "-af", BESCHNITT, str(fertig)], check=True)
            fertig.replace(ziel)
            roh.unlink()
        aus[kennung] = {"datei": str(ziel), "dauer": round(dauer(ziel), 3)}
    json.dump(aus, sys.stdout, ensure_ascii=False)
    print()


if __name__ == "__main__":
    main()
