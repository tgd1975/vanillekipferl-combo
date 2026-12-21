// Bildschirm wach halten (Wake Lock), solange mindestens ein Grund besteht und die Seite sichtbar ist.
// Gründe: „lauf“ (Übungsseite spielt oder nimmt auf), „mikro“ (ein Mikrofon ist offen). Ohne Wake-Lock-Unterstützung
// (Firefox vor 126, ältere Browser) oder bei Ablehnung (Energiesparmodus) läuft alles ohne Fehler weiter, nur ohne Sperre.
// Der Browser gibt die Sperre beim Wegwechseln selbst frei; beim Zurückkommen wird sie neu angefordert.
// nav und doc sind austauschbar, damit der Ablauf ohne Browser testbar ist (tests/wach.test.mjs).

// Soll die Sperre gehalten werden? (reine Funktion)
export function sollWach(gruende, sichtbar) { return sichtbar && gruende.size > 0; }

export function wachHalter(nav = globalThis.navigator, doc = globalThis.document) {
  const gruende = new Set();
  let sperre = null, anfrage = false;
  const sichtbar = () => !doc || doc.visibilityState !== "hidden";

  async function abgleichen() {
    if (!nav || !nav.wakeLock || anfrage) return;
    if (sollWach(gruende, sichtbar())) {
      if (sperre) return;
      anfrage = true;
      try {
        const w = await nav.wakeLock.request("screen");
        w.addEventListener("release", () => { if (sperre === w) sperre = null; });
        sperre = w;
      } catch { anfrage = false; return; }   // abgelehnt, z. B. im Energiesparmodus: dann eben ohne, beim nächsten Anlass nochmal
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
