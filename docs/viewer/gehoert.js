// Übungsseite, nur Lagenübungen: der Schalter „👂 Gehörter Ton“ in der Zeile unter der Kopfleiste und daneben groß der zuletzt
// gehörte Ton (Glättung: ../js/tonanzeige.js). Er zeigt nur, was gehört wurde – kein richtig oder falsch. Die Seite gibt ihm die
// Messpunkte ihrer Erkennung (hoere), er läuft also, sobald das Mikrofon offen ist, mit und ohne Aufnahme.
import { noteName } from "../js/bewertung.js?v=5005bb68";
import { neueAnzeige } from "../js/tonanzeige.js?v=5005bb68";

const MERKER = "vk.gehoert";   // „an“ oder „aus“ (fehlt: aus) – ein Schalter für alle Lagen und Lagenübungen
const NACHHALL = 600;          // ms: so lange nach dem letzten Ton des Trainers aus dem Lautsprecher bleibt die Anzeige leer
const AUSBLEIBEN = 300;        // ms ohne Messpunkt: der Ton gilt als verklungen

const gemerkt = () => { try { return localStorage.getItem(MERKER) === "an"; } catch { return false; } };
const merken = (an) => { try { localStorage.setItem(MERKER, an ? "an" : "aus"); } catch {} };

/**
 * offen(): liefert das Mikrofon gerade Ton? oeffnen(): es öffnen (nur aus einem Fingertipp). klingt(): spielt der Trainer
 * gerade hörbar aus dem Lautsprecher? spaeter(): um so viel (s) kommt der Ton beim größeren Tonpuffer später heraus
 * (js/tonpuffer.js). → { stumm(), hoere(messpunkt, stumm) }: stumm() fragt die Seite, wenn sie den Ton der
 * Erkennung übergibt – der Messpunkt kommt erst später (js/erkenner.js)
 */
export function gehoerterTon(platz, { offen, oeffnen, klingt, spaeter = () => 0 }) {
  const box = document.createElement("div");
  box.className = "gehoert";
  box.innerHTML = `<button type="button" class="ge-schalter">👂 <span>Gehörter Ton</span></button>
    <span class="ge-ton" title="zuletzt gehörter Ton"></span>
    <button type="button" class="ge-mikro" aria-label="Mikrofon einschalten">🎙 <span class="lang">Mikrofon einschalten</span><span class="kurz">an</span></button>`;
  const [schalter, ton, mikro] = box.children;
  const anzeige = neueAnzeige();
  let an = gemerkt(), stand = anzeige.leere(), stummBis = 0, zuletzt = 0;

  // der Trainer selbst oder ein offener Dialog (Mikro-Check, Stimmgerät spielen Töne): nichts zeigen
  const still = () => {
    const jetzt = performance.now();
    if (klingt() || document.querySelector("dialog[open]")) stummBis = jetzt + NACHHALL + spaeter() * 1000;
    return jetzt < stummBis;
  };
  // 50-mal in der Sekunde gerufen: nur schreiben, was sich ändert
  let gezeigt = "";
  function zeigen() {
    const bereit = offen();
    if (!an || !bereit) stand = anzeige.leere();
    const text = stand.m === null ? "–" : noteName(stand.m);
    const neu = `${an} ${bereit} ${text} ${stand.klingt}`;
    if (neu === gezeigt) return;
    gezeigt = neu;
    schalter.setAttribute("aria-pressed", String(an));
    mikro.hidden = !an || bereit;
    ton.hidden = !an || !bereit;
    ton.textContent = text;
    ton.classList.toggle("leise", !stand.klingt);
  }

  schalter.addEventListener("click", () => {
    an = !an; merken(an); stand = anzeige.leere();
    if (an && !offen()) oeffnen();
    zeigen();
  });
  mikro.addEventListener("click", () => oeffnen());
  setInterval(() => {                                      // Mikrofon auf oder zu, Trainer spielt, Messpunkte bleiben aus
    if (an && still()) stand = anzeige.leere();
    else if (stand.klingt && performance.now() - zuletzt > AUSBLEIBEN) stand = anzeige.verklinge();
    zeigen();
  }, 250);
  platz.append(box);
  zeigen();

  return {
    stumm: () => an && still(),
    hoere(f, stumm) {
      if (!an) return;
      zuletzt = performance.now();
      stand = stumm ? anzeige.leere() : anzeige.hoere(f);
      zeigen();
    },
  };
}
