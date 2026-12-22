// Bildschirm wach halten (Wake Lock), solange mindestens ein Grund besteht und die Seite sichtbar ist.
// Gründe: „lauf“ (Übungsseite spielt oder nimmt auf), „mikro“ (ein Mikrofon ist offen). Ohne Wake-Lock-Unterstützung
// (Firefox vor 126, ältere Browser) oder bei Ablehnung (Energiesparmodus) läuft alles ohne Fehler weiter, nur ohne Sperre.
// Der Browser gibt die Sperre beim Wegwechseln selbst frei; beim Zurückkommen wird sie neu angefordert.
// nav und doc sind austauschbar, damit der Ablauf ohne Browser testbar ist (tests/wach.test.mjs). `log` schreibt ins Protokoll.
import { protokoll } from "./protokoll.js?v=fd760095";

// Soll die Sperre gehalten werden? (reine Funktion)
export function sollWach(gruende, sichtbar) { return sichtbar && gruende.size > 0; }

export function wachHalter(nav = globalThis.navigator, doc = globalThis.document, log = (t) => protokoll.schreibe("wake", t)) {
  const gruende = new Set();
  let sperre = null, anfrage = false, keinWakeLock = false;
  const gr = () => `Gründe: ${[...gruende].join(", ") || "keine"}`;
  const sichtbar = () => !doc || doc.visibilityState !== "hidden";

  async function abgleichen() {
    if (!nav || !nav.wakeLock) {
      if (!keinWakeLock && gruende.size) { keinWakeLock = true; log(`Wake Lock nicht unterstützt (${gr()})`); }
      return;
    }
    if (anfrage) return;
    if (sollWach(gruende, sichtbar())) {
      if (sperre) return;
      anfrage = true;
      log(`Wake Lock angefordert (${gr()})`);
      try {
        const w = await nav.wakeLock.request("screen");
        w.addEventListener("release", () => { log(`Wake Lock ${sperre === w ? "vom Browser freigegeben" : "freigegeben (von uns)"} (${gr()}, ${sichtbar() ? "sichtbar" : "versteckt"})`); if (sperre === w) sperre = null; });
        sperre = w;
        log(`Wake Lock erhalten (${gr()})`);
      } catch (e) { anfrage = false; log(`Wake Lock abgelehnt: ${e && e.name || e} (${gr()})`); return; }   // abgelehnt, z. B. im Energiesparmodus: dann eben ohne, beim nächsten Anlass nochmal
      anfrage = false;
      abgleichen();   // inzwischen anders entschieden oder die Seite versteckt?
    } else if (sperre) {
      const w = sperre; sperre = null;
      try { await w.release(); } catch { /* schon frei */ }
    }
  }

  if (doc && doc.addEventListener) doc.addEventListener("visibilitychange", () => abgleichen());
  return {
    setze(grund, an) { if (an) gruende.add(grund); else gruende.delete(grund); return abgleichen(); },
    get aktiv() { return !!sperre; },
    gruende: () => [...gruende],
  };
}
