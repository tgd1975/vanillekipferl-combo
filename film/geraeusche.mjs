// Die Geräusche des Films, alle hier gerechnet (keine fremden Aufnahmen) und wiederholbar: Zufall nur aus festen
// Startwerten. Jede Funktion bekommt die Dauer in Sekunden und gibt [links, rechts] mit Spitze 1.
import { SR, klatscher } from "./ton.mjs";

const zufallVon = (saat) => { let s = saat >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };
const leer = (sek) => [new Float32Array(Math.ceil(sek * SR)), new Float32Array(Math.ceil(sek * SR))];
function eins(k) {
  let s = 0;
  for (const c of k) for (const v of c) if (Math.abs(v) > s) s = Math.abs(v);
  for (const c of k) for (let i = 0; i < c.length; i++) c[i] /= s || 1;
  return k;
}
// legt ein kurzes Stück ab `t` hinein, `lage` -1 (links) … 1 (rechts)
function setze(ziel, x, t, laut = 1, lage = 0) {
  const a = Math.round(t * SR), g = [Math.min(1, 1 - lage) * laut, Math.min(1, 1 + lage) * laut];
  for (let c = 0; c < 2; c++) for (let i = 0; i < x.length && a + i < ziel[c].length; i++) ziel[c][a + i] += x[i] * g[c];
}
// Zustandsvariables Filter (Bandpass, Tiefpass, Hochpass), Mitte darf sich mit der Zeit ändern
function filter(x, art, mitte, guete = 1) {
  const y = new Float32Array(x.length);
  let tief = 0, band = 0;
  for (let i = 0; i < x.length; i++) {
    const f = 2 * Math.sin(Math.PI * Math.min(SR / 7, typeof mitte === "function" ? mitte(i / SR) : mitte) / SR);
    tief += f * band;
    const hoch = x[i] - tief - band / guete;
    band += f * hoch;
    y[i] = art === "band" ? band : art === "tief" ? tief : hoch;
  }
  return y;
}
const rauschen = (sek, saat) => { const z = zufallVon(saat), x = new Float32Array(Math.ceil(sek * SR)); for (let i = 0; i < x.length; i++) x[i] = z() * 2 - 1; return x; };
// gedämpfte Sinusschwingung (Holz, Glas, Metall)
function schwingung(sek, hz, abkling, an = 0.001) {
  const x = new Float32Array(Math.ceil(sek * SR));
  let p = 0;
  for (let i = 0; i < x.length; i++) { const t = i / SR; p += 2 * Math.PI * (typeof hz === "function" ? hz(t) : hz) / SR; x[i] = Math.sin(p) * Math.exp(-t / abkling) * Math.min(1, t / an); }
  return x;
}
const huelle = (x, f) => { for (let i = 0; i < x.length; i++) x[i] *= f(i / SR); return x; };
const summe = (...x) => { const y = new Float32Array(Math.max(...x.map((v) => v.length))); for (const v of x) for (let i = 0; i < v.length; i++) y[i] += v[i]; return y; };

const ploppTon = (hoch) => schwingung(0.18, (t) => hoch * (0.35 + 0.65 * Math.exp(-t / 0.025)), 0.045, 0.002);
const holzTon = (hz, saat) => summe(schwingung(0.14, hz, 0.022), schwingung(0.14, hz * 1.52, 0.012).map((v) => v * 0.5),
  huelle(filter(rauschen(0.14, saat), "tief", 2500), (t) => Math.exp(-t / 0.004) * 0.4));

export const GERAEUSCHE = {
  plopp: () => { const k = leer(0.3); setze(k, ploppTon(620), 0.005); return eins(k); },
  holz: () => { const k = leer(0.2); setze(k, holzTon(820, 3), 0.002); return eins(k); },
  // Kacheln, Medaillen und Knöpfe quellen heraus: erst wenige, dann viele, dann liegt alles
  klappern: (sek) => {
    const k = leer(sek), z = zufallVon(21), n = Math.round(sek * 26);
    for (let i = 0; i < n; i++) {
      const u = (i + z()) / n, t = sek * 0.9 * u, laut = (0.35 + 0.65 * Math.sin(Math.PI * Math.min(1, u * 1.15))) * (0.5 + 0.5 * z());
      setze(k, z() < 0.3 ? ploppTon(300 + 500 * z()) : holzTon(350 + 900 * z(), i), t, laut, z() * 1.4 - 0.7);
    }
    return eins(k);
  },
  pusten: (sek) => {
    const x = huelle(filter(rauschen(sek, 31), "band", (t) => 500 + 1100 * Math.sin(Math.PI * Math.min(1, t / sek)), 1.4),
      (t) => Math.sin(Math.PI * Math.min(1, t / sek)) ** 1.5);
    const k = leer(sek); setze(k, x, 0); return eins(k);
  },
  // Zucker rieselt: viele winzige, helle Körnchen
  rieseln: (sek) => {
    const k = leer(sek), z = zufallVon(41), n = Math.round(sek * 180);
    for (let i = 0; i < n; i++) {
      const u = z(), korn = huelle(filter(rauschen(0.006, i + 5), "hoch", 5000), (t) => Math.exp(-t / 0.0015));
      setze(k, korn, u * (sek - 0.01), (0.2 + 0.8 * z()) * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.08)), z() * 1.6 - 0.8);
    }
    return eins(k);
  },
  spritzen: (sek) => {
    const zischen = huelle(filter(rauschen(sek, 51), "band", (t) => 900 + 3200 * (t / sek), 2.2), (t) => Math.min(1, t / 0.02) * Math.min(1, (sek - t) / 0.25));
    const quietsch = huelle(schwingung(sek, (t) => 500 + 900 * (t / sek) ** 2, 10, 0.05), (t) => 0.18 * Math.sin(Math.PI * t / sek));
    const k = leer(sek); setze(k, summe(zischen, quietsch), 0); return eins(k);
  },
  // Ameisenschritte
  trippeln: (sek) => {
    const k = leer(sek), z = zufallVon(61);
    for (let t = 0.02, i = 0; t < sek - 0.08; t += 0.055 + 0.03 * z(), i++)
      setze(k, holzTon(1500 + 700 * z(), i + 7).subarray(0, 0.04 * SR), t, (0.4 + 0.6 * z()) * Math.min(1, (sek - t) / 0.5), i % 2 ? 0.5 : -0.5);
    return eins(k);
  },
  // Rumpeln, Schienenstöße und am Anfang die Klingel (c''' und e''', passt zum Lied)
  strassenbahn: (sek) => {
    const rumpeln = huelle(filter(filter(rauschen(sek, 71), "tief", 180), "tief", 260), (t) => Math.min(1, t / 0.6) * Math.min(1, (sek - t) / 1.2) * (1 + 0.25 * Math.sin(2 * Math.PI * 0.7 * t)));
    let s = 0; for (const v of rumpeln) s = Math.max(s, Math.abs(v));
    const k = leer(sek); setze(k, rumpeln, 0, 0.8 / (s || 1));
    for (let t = 1.1, i = 0; t < sek - 0.6; t += 1.45, i++) for (const [ab, laut] of [[0, 0.22], [0.16, 0.17]]) setze(k, holzTon(230, 80 + i), t + ab, laut, i % 2 ? 0.3 : -0.3);
    for (const ab of [0.05, 0.32]) setze(k, summe(schwingung(0.9, 1046.5, 0.18), schwingung(0.9, 1318.5, 0.14), schwingung(0.9, 2793, 0.05).map((v) => v * 0.3)), ab, 0.28);
    return eins(k);
  },
  bremse: (sek) => {
    const quietsch = huelle(summe(schwingung(sek, (t) => 2093 - 260 * (t / sek) + 14 * Math.sin(2 * Math.PI * 11 * t), 10, 0.2), filter(rauschen(sek, 81), "band", 2100, 7).map((v) => v * 0.35)),
      (t) => Math.sin(Math.PI * Math.min(1, t / sek)) ** 2);
    const k = leer(sek); setze(k, quietsch, 0); return eins(k);
  },
  klirr: (sek) => {
    const k = leer(sek), z = zufallVon(91);
    for (let i = 0; i < 14; i++) {
      const hz = 2400 + 2800 * z();
      setze(k, summe(schwingung(0.5, hz, 0.07), schwingung(0.5, hz * 2.41, 0.03).map((v) => v * 0.4)), (i / 14) * (sek - 0.5) + 0.03 * z(), (0.4 + 0.6 * z()) * (1 - 0.5 * i / 14), z() * 1.6 - 0.8);
    }
    return eins(k);
  },
  klatschen: () => { const k = leer(0.1); setze(k, klatscher(), 0); return eins(k); },
};
