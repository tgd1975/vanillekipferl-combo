// Das Drehbuch lesen (TOML über Pythons tomllib – das Projekt hat keine Abhängigkeiten) und prüfen, ob es in sich
// stimmt. `pruefen` ist eine reine Funktion (Test: tests/film.test.mjs).
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const DREHBUCH = fileURLToPath(new URL("./drehbuch.toml", import.meta.url));

export function laden(pfad = DREHBUCH) {
  const json = execFileSync("python3", ["-c", "import sys,json,tomllib; print(json.dumps(tomllib.load(open(sys.argv[1],'rb'))))", pfad], { encoding: "utf8" });
  return JSON.parse(json);
}

export const gesprochen = (z) => z.wer === "K" || z.wer === "KE";

// Kennung eines gesprochenen Satzes: Szene und Nummer der Zeile
export const satzId = (szene, i) => `s${String(szene.nr).padStart(2, "0")}-${i + 1}`;

// Anfang jeder Szene in Sekunden ab dem Anfang dessen, was gebaut wird (die Szenen folgen lückenlos aufeinander)
export function anfaenge(d) {
  let t = 0;
  return d.szene.map((s) => { const a = t; t += s.dauer; return a; });
}
export const gesamtDauer = (d) => d.szene.reduce((a, s) => a + s.dauer, 0);

// Nur die Szenen `nummern` (im Test der Übergabe: 5 und 6) – ihre Zeiten beginnen dann wieder bei 0
export const auswahl = (d, nummern) => ({ ...d, szene: d.szene.filter((s) => nummern.includes(s.nr)) });

// Klänge, die auch eine Bewegung tragen: Art im Drehbuch -> Art des Ereignisses für die Bühne (Musik ist keines)
const EREIGNIS = { glocke: "glocke", holz: "holz", plopp: "plopp", klappern: "klappern", pusten: "puste", rieseln: "rieseln",
  spritzen: "spritzen", trippeln: "trippeln", strassenbahn: "strassenbahn", bremse: "bremse", brumm: "brumm", klirr: "klirr" };
export const KLANG_ARTEN = [...Object.keys(EREIGNIS), "saite", "klavier", "gitarre"];

export const filmSekunden = (marke) => { const m = /^(\d+):(\d\d)$/.exec(marke || ""); return m ? +m[1] * 60 + +m[2] : NaN; };

/* Die Zeilen einer Szene mit ihrem Fenster: { z, i, von, bis } (Sekunden ab Szenenanfang) */
export function zeilenFenster(szene) {
  return szene.zeile.map((z, i) => ({ z, i, von: z.t, bis: i + 1 < szene.zeile.length ? szene.zeile[i + 1].t : szene.dauer }));
}

/* Stimmt das Drehbuch in sich? `laengen`: gemessene Längen { satzId: Sekunden }; fehlt ein Satz dort, gilt `laenge` aus
 * dem Drehbuch. → Liste der Fehler (leer: alles gut). */
export function pruefen(d, laengen = {}) {
  const f = [];
  const fps = d.fps;
  if (!Number.isInteger(fps) || fps <= 0) f.push("fps fehlt");
  if (!d.szene || !d.szene.length) return [...f, "keine Szene"];
  d.szene.forEach((s, k) => {
    const wo = `Szene ${s.nr}`;
    if (!(s.dauer > 0)) { f.push(`${wo}: dauer fehlt`); return; }
    if (Math.abs(s.dauer * fps - Math.round(s.dauer * fps)) > 1e-6) f.push(`${wo}: dauer ist kein ganzes Bild`);
    const vor = d.szene[k - 1];
    if (vor) {
      if (s.nr !== vor.nr + 1) f.push(`${wo}: folgt nicht auf Szene ${vor.nr}`);
      else if (Math.abs(filmSekunden(vor.film) + vor.dauer - filmSekunden(s.film)) > 1e-6) f.push(`${wo}: „film“ schließt nicht an Szene ${vor.nr} an`);
    }
    if (!s.zeile || !s.zeile.length) { f.push(`${wo}: keine Zeile`); return; }
    if (s.zeile[0].t !== 0) f.push(`${wo}: die erste Zeile beginnt nicht bei 0`);
    for (const { z, i, von, bis } of zeilenFenster(s)) {
      const zw = `${wo}, Zeile ${i + 1} (t = ${z.t})`;
      if (!(bis > von)) { f.push(`${zw}: die Zeiten steigen nicht`); continue; }
      if (bis > s.dauer + 1e-6) f.push(`${zw}: reicht über die Szene hinaus`);
      if (z.wer !== undefined && !gesprochen(z) && z.wer !== "silben") f.push(`${zw}: wer = „${z.wer}“ gibt es nicht`);
      if (z.wer && !z.text) f.push(`${zw}: Text fehlt`);
      if (gesprochen(z)) {
        if (!d.stimmen?.[z.wer]) f.push(`${zw}: keine Stimme für ${z.wer}`);
        const l = laengen[satzId(s, i)] ?? z.laenge;
        if (!(l > 0)) f.push(`${zw}: keine Länge (weder gemerkt noch eingetragen)`);
        else if (l > bis - von + 1e-6) f.push(`${zw}: der Satz dauert ${l.toFixed(2)} s, die Zeile nur ${(bis - von).toFixed(2)} s`);
      }
      if (z.wer === "silben") {
        if (!(z.dauer > 0) || z.dauer > bis - von + 0.02) f.push(`${zw}: dauer passt nicht ins Fenster`);
        if (!z.silben?.length) f.push(`${zw}: silben fehlen`);
        else if (z.silben.map((x) => x[0]).join("").trim() !== z.text) f.push(`${zw}: die Silben ergeben nicht den Text`);
      }
    }
    const aus = s.ausklingen;
    if (aus && !(aus.ab >= 0 && aus.dauer > 0 && aus.ab + aus.dauer <= s.dauer + 1e-6)) f.push(`${wo}: ausklingen reicht über die Szene hinaus`);
    for (const h of s.handlung || []) {
      const ganz = h.schiebe ? h.bis?.length && h.dauer > 0 && h.t + h.dauer <= s.dauer + 1e-6 : h.marke ? true : h.selektor && h.tipp;
      if (!(h.t >= 0 && h.t < s.dauer) || !ganz) f.push(`${wo}: Handlung unvollständig`);
    }
    for (const kl of s.klang || []) {
      if (!KLANG_ARTEN.includes(kl.art)) f.push(`${wo}: den Klang „${kl.art}“ gibt es nicht`);
      if (!(kl.t >= 0 && kl.dauer > 0 && kl.t + kl.dauer <= s.dauer + 1e-6)) f.push(`${wo}: Klang „${kl.art}“ reicht über die Szene hinaus`);
    }
  });
  return f;
}

/* Die Übergabe an die Bühne (film/build/film.json): alle Zeiten in Sekunden ab dem Anfang dessen, was gebaut wird.
 *   lauf     was die Läufe über die Seite ergeben haben: { noten (gesungen, für alle „silben“-Zeilen der Reihe nach, ab T0),
 *            T0, stellen, tipps, wische, ansichten, ereignisse (alle vier je Szene; Zeiten ab dem Anfang) }
 *   laengen  gemessene Längen der Sätze { satzId: Sekunden }
 *   mund     { K, KE, gesang, brumm?, combo? }: Mundöffnung je Bild */
export function filmDaten(d, lauf, laengen, mund) {
  const rund = (x) => Math.round(x * 1000) / 1000;
  const starts = anfaenge(d), dauer = gesamtDauer(d);
  const T0 = lauf.T0 || 0;
  let note = 0;   // die Silben aller Zeilen verbrauchen die gesungenen Töne der Reihe nach
  const szenen = d.szene.map((s, k) => {
    const start = starts[k];
    const zeilen = [];
    s.zeile.forEach((z, i) => {
      if (gesprochen(z)) zeilen.push({ t: rund(start + z.t), dauer: rund(laengen[satzId(s, i)] ?? z.laenge), wer: z.wer, text: z.text });
      if (z.wer !== "silben") return;
      const silben = z.silben.map(([text, anzahl]) => {
        const erste = lauf.noten[note], letzte = lauf.noten[note + anzahl - 1];
        note += anzahl;
        return { von: T0 + erste.t, bis: T0 + letzte.t + letzte.d, text };
      });
      // eine Silbe leuchtet, bis die nächste beginnt
      const aus = silben.map((x, j) => ({ t: rund(x.von), dauer: rund((j + 1 < silben.length ? silben[j + 1].von : x.bis) - x.von), text: x.text }));
      zeilen.push({ t: aus[0].t, dauer: rund(silben[silben.length - 1].bis - silben[0].von), wer: "silben", text: z.text, silben: aus });
    });
    const klaenge = (s.klang || []).filter((kl) => EREIGNIS[kl.art]).map((kl) => {
      const e = { t: start + kl.t, art: EREIGNIS[kl.art], dauer: kl.dauer };
      if (kl.zeichen) e.zeichen = kl.zeichen;
      return e;
    });
    const ereignisse = [...klaenge, ...(lauf.ereignisse?.[k] || [])].map((e) => ({ ...e, t: rund(e.t) })).sort((a, b) => a.t - b.t);
    return { nr: s.nr, name: s.name, start: rund(start), ende: rund(start + s.dauer), bilder: Math.round(s.dauer * d.fps), zeilen,
      ansichten: (lauf.ansichten?.[k] || []).map((a) => ({ ...a, ab: rund(a.ab) })), ereignisse,
      tipps: (lauf.tipps?.[k] || []).map((t) => ({ ...t, t: rund(t.t) })),
      // der Finger schiebt: von (x0, y) nach (x1, y), ab t, dauer Sekunden
      wische: (lauf.wische?.[k] || []).map((w) => ({ ...w, t: rund(w.t) })),
      stellen: Object.fromEntries(Object.entries(lauf.stellen?.[k] || {}).map(([n, l]) => [n, l.map((x) => ({ ...x, ab: rund(x.ab) }))])) };
  });
  return { fps: d.fps, dauer: rund(dauer), szenen, mund };
}
