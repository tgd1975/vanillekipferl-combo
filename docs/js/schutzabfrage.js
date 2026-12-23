// Die Passwortabfrage für geschützte Stücke (Konzept konzept/erledigt/geschuetzte-stuecke.md, E-5): ein Dialog, der nach
// dem Passwort fragt, ein falsches meldet und nichts anzeigt, bis es stimmt. Die Entschlüsselung selbst steht in schutz.js.
// Farben wie der Mikro-Check (`.mc`), hell und dunkel; ohne feste Farben im Skript außerhalb dieses CSS.

import { ladeBytes, Abgebrochen, verstaendlich } from "./schutz.js?v=a3095af1";

const CSS = `
.sa { border: 0; border-radius: 16px; padding: 0; width: min(420px, 94vw); background: var(--sa-bg); color: var(--sa-ink);
  --sa-bg: #fffdf8; --sa-ink: #2b2118; --sa-muted: #6c5d4c; --sa-line: #e6dccb; --sa-acc: #a85b17; --sa-auf: #fff; --sa-bad: #9b2a21;
  box-shadow: 0 10px 40px rgba(0,0,0,.35); font: 1rem/1.4 system-ui, sans-serif; }
:root[data-thema="dunkel"] .sa { --sa-bg: #241d17; --sa-ink: #f1e8da; --sa-muted: #b4a48f; --sa-line: #3d3229; --sa-acc: #e39a52; --sa-auf: #1a120b; --sa-bad: #ff9a8f; }
.sa::backdrop { background: rgba(0,0,0,.55); }
.sa form { display: grid; gap: 12px; padding: 20px 22px 18px; margin: 0; }
.sa label { font-weight: 600; }
.sa input[type=password] { font: inherit; padding: 10px 12px; min-height: 44px; border-radius: 10px; border: 1px solid var(--sa-line);
  background: var(--sa-bg); color: var(--sa-ink); width: 100%; box-sizing: border-box; }
.sa input[type=password]:focus-visible, .sa button:focus-visible { outline: 3px solid var(--sa-acc); outline-offset: 2px; }
.sa .sa-fehler { margin: 0; color: var(--sa-bad); font-weight: 600; }
.sa .sa-hinweis { margin: 0; color: var(--sa-muted); font-size: .92rem; }
.sa .sa-knoepfe { display: flex; gap: 10px; justify-content: flex-end; flex-wrap: wrap; }
.sa button { font: inherit; font-weight: 600; min-height: 44px; padding: 8px 18px; border-radius: 10px; cursor: pointer;
  border: 1px solid var(--sa-line); background: var(--sa-bg); color: var(--sa-ink); }
.sa button.prim { background: var(--sa-acc); border-color: var(--sa-acc); color: var(--sa-auf); }
`;

function cssEinsetzen() {
  if (document.getElementById("sa-css")) return;
  const st = document.createElement("style"); st.id = "sa-css"; st.textContent = CSS; document.head.appendChild(st);
}

function dialog(html) {
  cssEinsetzen();
  const d = document.createElement("dialog"); d.className = "sa"; d.innerHTML = html;
  document.body.appendChild(d);
  return d;
}

/** Fragt nach dem Passwort. `fehler` (z. B. „Falsches Passwort.“) steht über dem Feld. Gibt das Passwort zurück, `null`,
 *  wenn die Person abbricht. */
export function abfrage(fehler = null) {
  return new Promise((fertig) => {
    const d = dialog(`<form method="dialog" autocomplete="off">
      <label for="sa-pw">Dieses Stück ist nur für die Combo. Passwort:</label>
      <input id="sa-pw" name="passwort" type="password" autocomplete="current-password" autocapitalize="none" spellcheck="false" required>
      <p class="sa-fehler" role="alert" ${fehler ? "" : "hidden"}></p>
      <div class="sa-knoepfe"><button type="button" data-a="nein">Abbrechen</button><button type="submit" class="prim">Öffnen</button></div>
    </form>`);
    const feld = d.querySelector("input");
    d.querySelector(".sa-fehler").textContent = fehler || "";
    let antwort = null;
    d.querySelector("form").addEventListener("submit", (e) => { e.preventDefault(); antwort = feld.value; d.close(); });
    d.querySelector('[data-a="nein"]').addEventListener("click", () => d.close());
    d.addEventListener("close", () => { d.remove(); fertig(antwort || null); });
    d.showModal();
    feld.focus();
  });
}

/** Eine kurze Meldung im selben Dialog (statt `alert`). */
export function meldung(text) {
  return new Promise((fertig) => {
    const d = dialog(`<form method="dialog"><p class="sa-fehler"></p><div class="sa-knoepfe"><button class="prim" value="ok">Schließen</button></div></form>`);
    d.querySelector(".sa-fehler").textContent = text;
    d.addEventListener("close", () => { d.remove(); fertig(); });
    d.showModal();
  });
}

/** Lädt eine geschützte Datei (z. B. das PDF), entschlüsselt sie und öffnet sie in einem neuen Tab – oder lädt sie herunter,
 *  wenn der Browser das Fenster nicht erlaubt. Ohne Passwort passiert nichts. */
export async function oeffneGeschuetzt(url, { typ = "application/pdf", name = "datei" } = {}) {
  let bytes;
  try {
    bytes = await ladeBytes(url, { abfrage });
  } catch (e) {
    if (e instanceof Abgebrochen) return;
    console.error(e);   // die Technik gehört in die Konsole, die Person liest einen Satz
    await meldung(verstaendlich(e));
    return;
  }
  const blobUrl = URL.createObjectURL(new Blob([bytes], { type: typ }));
  const fenster = window.open(blobUrl, "_blank");
  if (!fenster) {
    const a = document.createElement("a"); a.href = blobUrl; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  }
  setTimeout(() => URL.revokeObjectURL(blobUrl), 120_000);
}
