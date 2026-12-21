// Geschützte Stücke (Konzept konzept/erledigt/geschuetzte-stuecke.md, E-3 und E-5): Entschlüsseln im Browser mit WebCrypto.
// Das Gegenstück zum Bau ist tools/schutz.py – dort steht das Format. Reine Funktionen ohne DOM; die Passwortabfrage
// (Dialog) liegt in schutzabfrage.js und kommt als Funktion `abfrage` herein, damit die Tests ohne Browser laufen.
//
// Eine Datei `<name>.enc`: "VKE1" · Iterationen (4 Bytes, big-endian) · Salz (16) · IV (12) · AES-256-GCM-Chiffre samt Tag;
// die ersten 36 Bytes sind die zusätzlich beglaubigten Daten. Schlüssel: PBKDF2-HMAC-SHA256 aus dem Passwort.

export const KOPF_LAENGE = 36;
const MAGIE = [0x56, 0x4b, 0x45, 0x31];   // "VKE1"
const MAX_ITERATIONEN = 5_000_000;        // Obergrenze, damit eine verfälschte Datei den Browser nicht festhält
export const PASSWORT_SCHLUESSEL = "vk.passwort";

/** Das Passwort stimmt nicht (oder die Datei ist verändert). */
export class FalschesPasswort extends Error { constructor() { super("Falsches Passwort"); this.name = "FalschesPasswort"; } }
/** Die Person hat die Abfrage geschlossen, ohne ein Passwort einzugeben. */
export class Abgebrochen extends Error { constructor() { super("Ohne Passwort bleibt das Stück zu"); this.name = "Abgebrochen"; } }

/** Der Browser hat kein WebCrypto: das gibt es nur auf einer sicheren Adresse (https oder localhost), nicht über http im LAN. */
export class KeinKrypto extends Error {
  constructor() { super("Zum Entschlüsseln braucht die Seite eine sichere Adresse (https)."); this.name = "KeinKrypto"; }
}

/** Ein Satz für die Person zu einem Fehler beim Laden eines geschützten Stücks – nie die rohe Meldung des Browsers. */
export function verstaendlich(fehler) {
  if (fehler instanceof KeinKrypto) return fehler.message;
  if (fehler instanceof FalschesPasswort) return "Falsches Passwort.";
  if (fehler instanceof Abgebrochen) return "Ohne Passwort bleiben die Noten zu.";
  if (fehler instanceof TypeError || /nicht geladen \(/.test(String(fehler && fehler.message))) return "Die Datei konnte nicht geladen werden. Bitte die Verbindung prüfen und die Seite neu laden.";
  return "Das Stück konnte nicht geöffnet werden. Bitte die Seite neu laden; hilft das nicht, melde dich beim Besitzer der Seite.";
}

/** Trägt die Datei die Kennung eines geschützten Stücks? */
export function istVerschluesselt(bytes) {
  return bytes.length >= KOPF_LAENGE + 16 && MAGIE.every((b, i) => bytes[i] === b);
}

const schluesselCache = new Map();   // Salz, Iterationen und Passwort → CryptoKey (eine Ableitung je Stück, nicht je Datei)
const hex = (u8) => [...u8].map((b) => b.toString(16).padStart(2, "0")).join("");

async function schluessel(salz, iterationen, passwort) {
  if (!globalThis.crypto || !globalThis.crypto.subtle) throw new KeinKrypto();
  const k = `${hex(salz)}:${iterationen}:${passwort}`;
  if (!schluesselCache.has(k)) {   // das Versprechen wird gemerkt, nicht der Schlüssel: gleichzeitige Dateien leiten nur einmal ab
    const sub = globalThis.crypto.subtle;
    const ableiten = sub.importKey("raw", new TextEncoder().encode(passwort), "PBKDF2", false, ["deriveKey"])
      .then((roh) => sub.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: salz.slice(), iterations: iterationen },
        roh, { name: "AES-GCM", length: 256 }, false, ["decrypt"]));
    schluesselCache.set(k, ableiten);
    ableiten.catch(() => schluesselCache.delete(k));
  }
  return schluesselCache.get(k);
}

/** Entschlüsselt eine Datei (Uint8Array) mit dem Passwort; `FalschesPasswort`, wenn es nicht passt, `Error` bei einer Datei
 *  anderen Formats. */
export async function entschluessle(bytes, passwort) {
  if (!istVerschluesselt(bytes)) throw new Error("Keine verschlüsselte Datei dieses Formats");
  const iterationen = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(4);
  if (iterationen < 1 || iterationen > MAX_ITERATIONEN) throw new Error("Verschlüsselte Datei ist beschädigt");
  const salz = bytes.subarray(8, 24), iv = bytes.subarray(24, 36), kopf = bytes.subarray(0, KOPF_LAENGE);
  const key = await schluessel(salz, iterationen, passwort);
  try {
    return new Uint8Array(await globalThis.crypto.subtle.decrypt({ name: "AES-GCM", iv, additionalData: kopf }, key, bytes.subarray(KOPF_LAENGE)));
  } catch {
    throw new FalschesPasswort();
  }
}

// ------------------------------------------------------------------ gemerktes Passwort (localStorage, Schlüssel `vk.passwort`)
const speicherNeu = () => { try { return globalThis.localStorage || null; } catch { return null; } };

export function gemerkt(speicher = speicherNeu()) {
  try { return (speicher && speicher.getItem(PASSWORT_SCHLUESSEL)) || null; } catch { return null; }
}
export function merke(passwort, speicher = speicherNeu()) {
  try { if (speicher) speicher.setItem(PASSWORT_SCHLUESSEL, passwort); } catch { /* kein Speicher: dann fragt die Seite beim nächsten Mal wieder */ }
}
export function vergiss(speicher = speicherNeu()) {
  try { if (speicher) speicher.removeItem(PASSWORT_SCHLUESSEL); } catch { /* egal */ }
}

// Eine Abfrage zur Zeit: laden mehrere Dateien gleichzeitig (Blätter, Daten mehrerer Stücke), fragt die Seite einmal
let offeneFrage = null;
function frageEinmal(abfrage, fehler) {
  if (!offeneFrage) offeneFrage = Promise.resolve(abfrage(fehler)).finally(() => { offeneFrage = null; });
  return offeneFrage;
}

/** Holt eine Datei und entschlüsselt sie, wenn ihr Name auf `.enc` endet (sonst kommen die Bytes unverändert zurück).
 *  Das gemerkte Passwort wird zuerst versucht; passt es nicht oder gibt es keines, ruft die Funktion `abfrage(fehler)` auf
 *  (`fehler` = Text für die Person oder null; Rückgabe das Passwort oder null zum Abbrechen). Ein richtiges Passwort wird
 *  gemerkt. Ohne `abfrage` gibt es nur den stillen Versuch mit dem gemerkten Passwort: sonst `Abgebrochen`.
 *  `optionen`: { abfrage, speicher, holen } – `holen(url)` liefert die Bytes (Vorgabe: fetch). */
export async function ladeBytes(url, { abfrage = null, speicher = speicherNeu(), holen = holeMitFetch } = {}) {
  const verschluesselt = /\.enc(\?|#|$)/.test(url);
  if (verschluesselt && (!globalThis.crypto || !globalThis.crypto.subtle)) throw new KeinKrypto();   // vor Laden und Abfrage: ein Passwort hülfe hier nicht
  const bytes = await holen(url);
  if (!verschluesselt) return bytes;
  let pw = gemerkt(speicher), fehler = null, getippt = false;
  for (;;) {
    if (pw) {
      try {
        const klar = await entschluessle(bytes, pw);
        merke(pw, speicher);
        return klar;
      } catch (e) {
        if (!(e instanceof FalschesPasswort)) throw e;
        vergiss(speicher);
        if (getippt) fehler = "Falsches Passwort.";   // ein veraltetes, gemerktes Passwort wird nicht angemahnt
      }
    }
    if (!abfrage) throw new Abgebrochen();
    pw = await frageEinmal(abfrage, fehler);
    if (pw == null) throw new Abgebrochen();
    getippt = true; fehler = null;
  }
}

async function holeMitFetch(url) {
  const antwort = await fetch(url);
  if (!antwort.ok) throw new Error(`${url} nicht geladen (${antwort.status})`);
  return new Uint8Array(await antwort.arrayBuffer());
}

export async function ladeText(url, optionen) { return new TextDecoder().decode(await ladeBytes(url, optionen)); }
export async function ladeJson(url, optionen) { return JSON.parse(await ladeText(url, optionen)); }

/** Name der Daten eines Stücks aus der Liederliste: `songs/<kennung>.json`, bei einem geschützten mit `.enc`. */
export function songUrl(basis, eintrag, kennung, ver = "") {
  const geschuetzt = !!(eintrag && eintrag.protected);
  return `${basis}songs/${kennung}.json${geschuetzt ? ".enc" : ""}${ver}`;
}
