// „Schritt n von m, noch rund …“: die Restzeit eines Baus. Grundlage sind die gemessenen Zeiten des letzten gleichartigen
// Laufs (~/.cache/vanillekipferl-film/zeiten.json), im laufenden Schritt das wirkliche Tempo. Jeder Lauf schreibt seinen
// Stand nach ~/.cache/vanillekipferl-film/stand/<Prozessnummer>.json (node film/stand.mjs zeigt ihn). Schläft der Rechner,
// zählt diese Zeit weder für die Restzeit noch für die gemerkten Zeiten.
import { mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { availableParallelism, homedir, loadavg } from "node:os";
import { basename, join } from "node:path";
import { fileURLToPath } from "node:url";

export const CACHE = join(homedir(), ".cache", "vanillekipferl-film");

// Sekunden auf ruhigem Rechner, solange noch nichts gemessen ist
export const VORGABEN = {
  voll: { sprache: 5, seiten: 360, ton: 60, buehne: 180, mp4: 130 },
  szene: { sprache: 5, seiten: 220, ton: 60, buehne: 30, mp4: 20 },
  "nur-film": { buehne: 180, mp4: 130 },
  skizze: { sprache: 5, seiten: 150, ton: 50, boegen: 20, vergleich: 20 },
  aktuell: { seiten: 120, vergleich: 20 },
};

// die Vorgaben zu einer Art: „voll+floete“ oder „szene-entwurf“ sind wie ihre Grundart, die Flöte braucht etwas länger
export function vorgaben(art) {
  const grund = VORGABEN[art.split(/[+-]entwurf|\+/)[0]] || VORGABEN.voll;
  if (!art.includes("+floete")) return grund;
  const mal = { seiten: 1.3, ton: 2, mp4: 2 };
  return Object.fromEntries(Object.entries(grund).map(([k, v]) => [k, v * (mal[k] || 1)]));
}

/* Restzeit des laufenden Schritts: `soll` s hat er zuletzt gebraucht, `seit` s läuft er, `anteil` (0…1) ist geschafft
 * (null: unbekannt). Ab einem Zehntel zählt das wirkliche Tempo. */
export function schrittRest({ soll, seit, anteil = null }) {
  if (anteil !== null && anteil >= 0.1) return (seit * (1 - Math.min(1, anteil))) / anteil;
  return Math.max(0, soll - seit);
}

// dazu die Schritte, die noch kommen
export const restGesamt = ({ schritte, i, seit, anteil, zeiten }) =>
  schrittRest({ soll: zeiten[schritte[i].id] ?? 0, seit, anteil }) + schritte.slice(i + 1).reduce((a, s) => a + (zeiten[s.id] ?? 0), 0);

export const dauerText = (s) => (s < 50 ? "unter 1 min" : s < 90 ? "rund 1 min" : `rund ${Math.round(s / 60)} min`);

// ein Satz, wenn der Rechner schon beim Start mehr zu tun hat, als er halb ausgelastet schafft
export const lastSatz = (last, kerne) => (last > kerne / 2
  ? `Der Rechner ist schon stark belastet (Last ${last.toFixed(1).replace(".", ",")} bei ${kerne} Kernen) – der Bau dauert dann ein Mehrfaches.`
  : null);

const lesen = (pfad) => { try { return JSON.parse(readFileSync(pfad, "utf8")); } catch { return null; } };
function schreiben(pfad, x) {   // ganz oder gar nicht: stand.mjs liest jederzeit
  const neu = `${pfad}.${process.pid}.neu`;   // zwei Bauten zugleich schreiben nie in dieselbe Datei
  writeFileSync(neu, JSON.stringify(x, null, 1) + "\n");
  renameSync(neu, pfad);
}

export const lebt = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === "EPERM"; } };

export const standOrdner = (cache = CACHE) => join(cache, "stand");
export const staende = (cache = CACHE) => {
  let namen = [];
  try { namen = readdirSync(standOrdner(cache)); } catch { return []; }
  return namen.filter((n) => /^\d+\.json$/.test(n)).map((n) => lesen(join(standOrdner(cache), n))).filter(Boolean);
};

// was ein abgestürzter Lauf unter tmp/ liegen lässt (Chrome-Profile, Zwischendateien), nach einem Tag weg
const RESTE = /^\.?(playwright|com\.google\.Chrome|vk-film-)/;
export function tmpAufraeumen(ordner, jetzt = Date.now()) {
  let namen = [];
  try { namen = readdirSync(ordner); } catch { return; }
  for (const n of namen.filter((x) => RESTE.test(x))) {
    try { if (jetzt - statSync(join(ordner, n)).mtimeMs > 24 * 3600 * 1000) rmSync(join(ordner, n), { recursive: true, force: true }); } catch { /* gehört uns nicht oder schon weg */ }
  }
}

const worktree = () => basename(fileURLToPath(new URL("..", import.meta.url)).replace(/\/$/, ""));

export class Fortschritt {
  /* art: Schlüssel in zeiten.json; was: in Worten; schritte: [{ id, name }]; jetzt: Wanduhr, mono: eine Uhr, die im
   * Ruhezustand steht (beide in ms) */
  constructor({ art, was, schritte, sag, cache = CACHE, jetzt = Date.now, mono = () => performance.now() }) {
    Object.assign(this, { art, was, schritte, sag, cache, jetzt, mono, i: -1, anteil: null, fertigGemeldet: false, geschlafen: 0 });
    this.zuletzt = [jetzt(), mono()];
    tmpAufraeumen(join(cache, "tmp"), jetzt());
    this.zeiten = { ...vorgaben(art), ...(lesen(join(cache, "zeiten.json"))?.[art] || {}) };
    this.beginn = jetzt();
    mkdirSync(standOrdner(cache), { recursive: true });
    this.aufraeumen();
    this.datei = join(standOrdner(cache), `${process.pid}.json`);
    this.ab = this.beginn;
    this.ende_ = () => this.ende(false);
    process.on("exit", this.ende_);
    const satz = lastSatz(loadavg()[0], availableParallelism());
    if (satz) sag(satz);
    // jede Minute eine Zeile, der Stand öfter
    let letzte = this.beginn;
    this.uhr = setInterval(() => {
      this.sprung();
      if (this.i < 0) return;
      this.stand();
      if (this.jetzt() - letzte >= 60000 && this.jetzt() - this.ab >= 30000) { letzte = this.jetzt(); this.zeile(); }
    }, 5000);
    this.uhr.unref();
  }

  /* Ist die Wanduhr seit dem letzten Blick über eine Minute weiter gelaufen als die monotone, hat der Rechner
   * geschlafen: diese Zeit zählt nicht zum laufenden Schritt. */
  sprung() {
    const [t, m] = [this.jetzt(), this.mono()], mehr = t - this.zuletzt[0] - (m - this.zuletzt[1]);
    this.zuletzt = [t, m];
    if (mehr <= 60000) return;
    this.ab += mehr;
    this.geschlafen += mehr;
    this.sag(`Der Rechner hat rund ${Math.round(mehr / 60000)} min geschlafen – das zählt nicht zur Bauzeit.`);
  }

  // von früheren Läufen bleibt nur der zuletzt beendete (oder abgestürzte) stehen
  aufraeumen() {
    const alte = staende(this.cache).filter((s) => s.ende || !lebt(s.pid)).sort((a, b) => b.stand - a.stand).slice(1);
    for (const s of alte) rmSync(join(standOrdner(this.cache), `${s.pid}.json`), { force: true });
  }

  rest() { return restGesamt({ schritte: this.schritte, i: this.i, seit: (this.jetzt() - this.ab) / 1000, anteil: this.anteil, zeiten: this.zeiten }); }

  zeile() {
    const s = this.schritte[this.i], p = this.anteil === null ? "" : `, ${Math.round(this.anteil * 100)} %`;
    this.sag(`Schritt ${this.i + 1} von ${this.schritte.length}: ${s.name}${p} – noch ${dauerText(this.rest())}`);
  }

  stand(ende = null) {
    if (this.i < 0 && !ende) return;
    const s = this.schritte[Math.max(0, this.i)];
    schreiben(this.datei, { pid: process.pid, worktree: worktree(), was: this.was, schritt: Math.max(0, this.i) + 1, von: this.schritte.length,
      name: s.name, beginn: this.beginn, rest: ende ? 0 : Math.round(this.rest()), stand: this.jetzt(), ende });
  }

  // den laufenden Schritt abschließen (seine Zeit merken) und den nächsten beginnen
  schritt(id) {
    this.sprung();
    this.merke();
    this.i = this.schritte.findIndex((s) => s.id === id);
    if (this.i < 0) throw new Error(`Schritt „${id}“ ist nicht vorgesehen`);
    this.ab = this.jetzt();
    this.anteil = null;
    this.stand();
    this.zeile();
  }

  melde(anteil) { this.anteil = anteil; }

  merke() {
    if (this.i < 0) return;
    const pfad = join(this.cache, "zeiten.json"), alle = lesen(pfad) || {};
    (alle[this.art] ||= {})[this.schritte[this.i].id] = Math.round((this.jetzt() - this.ab) / 100) / 10;
    schreiben(pfad, alle);
  }

  ende(ok) {
    if (this.fertigGemeldet) return;
    this.fertigGemeldet = true;
    clearInterval(this.uhr);
    process.off("exit", this.ende_);
    this.sprung();
    if (ok) this.merke();
    this.stand(ok ? "fertig" : "abgebrochen");
  }
}
