"""Verschlüsselung geschützter Stücke (Konzept konzept/erledigt/geschuetzte-stuecke.md, E-2 und E-3).

Ein Stück mit `geschuetzt = true` in lied.toml kommt nur verschlüsselt nach docs/: Trainer-Daten, Notenblätter (SVG),
Schüttelei-Karte und PDF. Die Seite entschlüsselt im Browser mit WebCrypto (docs/js/schutz.js – dasselbe Format).

Format einer Datei (`<name>.enc`), alles Bytes:

  "VKE1"            4   Kennung und Version
  Iterationen       4   PBKDF2-Runden, vorzeichenlos, big-endian
  Salz              16  je Stück gleich (aus der Kennung des Stücks gerechnet, nicht geheim)
  IV                12  je Datei (siehe unten)
  Chiffre + Tag     AES-256-GCM; die ersten 36 Bytes (Kopf) sind die zusätzlich beglaubigten Daten

Schlüssel: PBKDF2-HMAC-SHA256(Passwort, Salz, Iterationen) → 32 Bytes. Der IV ist kein Zufall, sondern
HMAC-SHA256(Schlüssel „vk-iv“, Dateiname + 0 + Klartext)[:12] (synthetischer IV): dieselbe Datei mit demselben Inhalt
ergibt dieselben Bytes – ein Neubau ohne Notenänderung ändert nichts im Git –, und zwei verschiedene Klartexte
bekommen nie denselben IV (kein Nonce-Wiederverwenden bei GCM).

Das Passwort steht nur in geheim.toml im privaten Repo (`passwort = "…"`); es wird nie ausgegeben.

Braucht das Paket `cryptography` (nur beim Bau geschützter Stücke): `uv run --with cryptography …`.
"""
import hashlib
import hmac
import pathlib
import struct
import tomllib

MAGIE = b"VKE1"
KOPF_LAENGE = 36
ITERATIONEN = 600_000      # OWASP-Empfehlung für PBKDF2-HMAC-SHA256 (2023)
GEHEIM_DATEI = "geheim.toml"


class SchutzFehler(Exception):
    """Etwas an Passwort, Paket oder Datei stimmt nicht – die Meldung ist für die Person am Werkzeug gedacht."""


def _aesgcm():
    try:
        from cryptography.hazmat.primitives.ciphers.aead import AESGCM
    except ImportError:
        raise SchutzFehler("das Paket `cryptography` fehlt (nötig für geschützte Stücke) – "
                           "mit `uv run --with cryptography --with lilypond --with pypdf python tools/lied.py …` aufrufen")
    return AESGCM


def salz_fuer(kennung: str) -> bytes:
    """Das Salz je Stück: aus der Kennung gerechnet, damit derselbe Bau immer dasselbe ergibt (es ist nicht geheim)."""
    return hashlib.sha256(b"vk-salz:" + kennung.encode("utf-8")).digest()[:16]


def passwort_finden(ordner: pathlib.Path, datei: pathlib.Path | None = None) -> str:
    """Das Passwort aus geheim.toml: `datei`, sonst im Stück-Ordner und seinen Eltern nach oben gesucht (im privaten
    Repo liegt sie an der Wurzel neben den Stück-Ordnern)."""
    if datei is None:
        for d in [ordner.resolve(), *ordner.resolve().parents]:
            if (d / GEHEIM_DATEI).is_file():
                datei = d / GEHEIM_DATEI
                break
    if datei is None or not datei.is_file():
        raise SchutzFehler(f"{GEHEIM_DATEI} nicht gefunden (im Stück-Ordner {ordner} und darüber) – das Stück liegt im privaten "
                           "Repo, dort steht sie an der Wurzel; sonst mit --geheim <Datei> angeben")
    with open(datei, "rb") as f:
        t = tomllib.load(f)
    pw = t.get("passwort")
    if not isinstance(pw, str) or not pw:
        raise SchutzFehler(f"{datei}: `passwort` fehlt oder ist leer")
    return pw


class Schloss:
    """Verschlüsselt die Dateien eines Stücks mit einem aus dem Passwort abgeleiteten Schlüssel."""

    def __init__(self, passwort: str, kennung: str, iterationen: int = ITERATIONEN):
        self.AESGCM = _aesgcm()
        self.iterationen = iterationen
        self.salz = salz_fuer(kennung)
        self.schluessel = hashlib.pbkdf2_hmac("sha256", passwort.encode("utf-8"), self.salz, iterationen, 32)
        self.iv_schluessel = hmac.new(self.schluessel, b"vk-iv", hashlib.sha256).digest()
        self.aes = self.AESGCM(self.schluessel)

    def verschluesseln(self, name: str, klartext: bytes) -> bytes:
        iv = hmac.new(self.iv_schluessel, name.encode("utf-8") + b"\0" + klartext, hashlib.sha256).digest()[:12]
        kopf = MAGIE + struct.pack(">I", self.iterationen) + self.salz + iv
        assert len(kopf) == KOPF_LAENGE
        return kopf + self.aes.encrypt(iv, klartext, kopf)


def entschluesseln(daten: bytes, passwort: str) -> bytes:
    """Gegenstück zu `Schloss.verschluesseln` (für Tests und zum Prüfen vorhandener Dateien). Falsches Passwort oder
    veränderte Datei: SchutzFehler."""
    if len(daten) < KOPF_LAENGE + 16 or daten[:4] != MAGIE:
        raise SchutzFehler("keine verschlüsselte Datei dieses Formats")
    iterationen = struct.unpack(">I", daten[4:8])[0]
    salz, iv, kopf = daten[8:24], daten[24:36], daten[:KOPF_LAENGE]
    schluessel = hashlib.pbkdf2_hmac("sha256", passwort.encode("utf-8"), salz, iterationen, 32)
    try:
        return _aesgcm()(schluessel).decrypt(iv, daten[KOPF_LAENGE:], kopf)
    except Exception:
        raise SchutzFehler("falsches Passwort oder beschädigte Datei")
