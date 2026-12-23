// Welche Filmbauten laufen gerade, aus allen Worktrees: je eine Zeile, dazu der zuletzt fertige oder abgebrochene.
//
//     node film/stand.mjs
import { pathToFileURL } from "node:url";
import { CACHE, dauerText, lebt, staende } from "./fortschritt.mjs";

const uhrzeit = (ms) => new Date(ms).toLocaleTimeString("de-AT", { hour: "2-digit", minute: "2-digit" });
const lang = (s) => (s < 90 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`);

// `laeuft(pid)`: gibt es den Prozess noch? Ein Stand ohne Ende und ohne Prozess ist ein abgestürzter Lauf.
export function standZeilen(liste, { jetzt = Date.now(), laeuft = lebt } = {}) {
  const offen = liste.filter((s) => !s.ende && laeuft(s.pid)).sort((a, b) => a.beginn - b.beginn);
  const vorbei = liste.filter((s) => !offen.includes(s)).sort((a, b) => b.stand - a.stand)[0];
  const zeilen = offen.map((s) => {
    const rest = Math.max(0, s.rest - (jetzt - s.stand) / 1000);
    return `${s.worktree}: ${s.was}, Schritt ${s.schritt} von ${s.von} (${s.name}), seit ${uhrzeit(s.beginn)} (${lang((jetzt - s.beginn) / 1000)}), noch ${dauerText(rest)}`;
  });
  if (!offen.length) zeilen.push("Kein Bau läuft.");
  if (vorbei) {
    const wie = vorbei.ende === "fertig" ? "fertig" : `abgebrochen bei Schritt ${vorbei.schritt} von ${vorbei.von} (${vorbei.name})${vorbei.ende ? "" : ", der Prozess fehlt"}`;
    zeilen.push(`Zuletzt – ${vorbei.worktree}: ${vorbei.was}, ${wie}, ${uhrzeit(vorbei.stand)} nach ${lang((vorbei.stand - vorbei.beginn) / 1000)}`);
  }
  return zeilen;
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) console.log(standZeilen(staende(CACHE)).join("\n"));
