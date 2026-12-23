// Der Dreh: was alle Läufe über die Seite zusammentragen (Film) und wie ein Lauf Bild für Bild aufnimmt (Sitzung).
// Bild f gehört zur Filmzeit f / fps. Was die Seite in einem Bild zeigt, steht an ihrer Ton-Uhr bei `tau`: folgen zwei
// Bilder auch auf der Seite um 1 / fps aufeinander, gehört ihr Ton dazwischen in den Film; springt die Seite
// (Zeitraffer, Schnitt), bleibt ihr Ton dort draußen.
import { mkdir, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { anfaenge, gesamtDauer } from "./drehbuch.mjs";
import { STELLEN, stellenImBild } from "./stellen.mjs";
import { SR, b64F32 } from "./ton.mjs";

const zwei = (nr) => String(nr).padStart(2, "0");

export class Film {
  /* d: Drehbuch (oder ein Ausschnitt); ordner: film/build/seite; aufnehmen(nr): sollen die Bilder dieser Szene
   * gespeichert werden (ohne ordner: nie); raster: nur jedes so vielte Bild der Szene wird ein Foto (Skizze) */
  constructor(d, { ordner = null, aufnehmen = () => true, faktor, guete, raster = 1, sag = () => {} } = {}) {
    Object.assign(this, { d, ordner, aufnehmen, faktor, guete, raster, sag, fps: d.fps, starts: anfaenge(d), dauer: gesamtDauer(d) });
    const je = () => d.szene.map(() => []);
    this.stellen = d.szene.map(() => ({}));
    this.tipps = je(); this.wische = je(); this.ansichten = je(); this.ereignisse = je();
    this.letzte = d.szene.map(() => ({}));
    this.bildzahl = d.szene.map(() => 0);
    this.seitenton = [];   // { t, l, r, vorher, nachher }: Ton der Seite, je ein zusammenhängendes Stück
    this.gesang = [];      // { t, noten, dauer, ab, bis }: was das Kekserl singt (noten ab `t - ab`), hörbar ist [ab, bis)
    this.summen = [];      // { t, m, d }: einzelne kurze Töne (Zeitraffer im Gesangstrainer)
    this.noten = {};       // je Szene mit „silben“: [{ t, d }] in Filmzeit
    this.ergebnis = {};
  }

  k(nr) { const k = this.d.szene.findIndex((s) => s.nr === nr); if (k < 0) throw new Error(`Szene ${nr} steht nicht im Drehbuch`); return k; }
  szene(nr) { return this.d.szene[this.k(nr)]; }
  szeneBei(f) { let k = this.starts.length - 1; while (k > 0 && f < Math.round(this.starts[k] * this.fps)) k--; return k; }
  anfang(nr) { return this.starts[this.k(nr)]; }
  // Bildnummer im ganzen Film zu t Sekunden in Szene nr
  bild(nr, t = 0) { return Math.round((this.anfang(nr) + t) * this.fps); }
  ende(nr) { return this.bild(nr, this.szene(nr).dauer); }

  handlungen(nr) { return this.szene(nr).handlung || []; }
  // Zeitpunkt (s in der Szene) der Handlung „tipp“ bzw. „marke“ – `nummer`, wenn es sie öfter gibt
  wann(nr, name, nummer = 0) {
    const h = this.handlungen(nr).filter((x) => x.tipp === name || x.marke === name)[nummer];
    if (!h) throw new Error(`Szene ${nr}: im Drehbuch fehlt die Handlung „${name}“`);
    return h.t;
  }
  zu(nr, name, nummer = 0) { return this.bild(nr, this.wann(nr, name, nummer)); }
  selektor(nr, name) { const h = this.handlungen(nr).find((x) => x.tipp === name); if (!h?.selektor) throw new Error(`Szene ${nr}: Selektor zu „${name}“ fehlt`); return h.selektor; }

  ereignis(nr, t, art, mehr = {}) { this.ereignisse[this.k(nr)].push({ t, art, ...mehr }); }
  ansicht(nr, t, id) { this.ansichten[this.k(nr)].push({ ab: t, id }); }

  ordnerVon(nr) { return join(this.ordner + "-neu", zwei(nr)); }
  // Die Bilder einer Szene kommen erst an ihren Platz, wenn alle da sind
  async fertig(nr) {
    const k = this.k(nr), soll = Math.round(this.d.szene[k].dauer * this.fps);
    if (!this.ordner || !this.aufnehmen(nr)) return;
    if (this.bildzahl[k] !== soll) throw new Error(`Szene ${nr}: ${this.bildzahl[k]} von ${soll} Bildern`);
    const ziel = join(this.ordner, zwei(nr));
    await rm(ziel, { recursive: true, force: true });
    await mkdir(this.ordner, { recursive: true });
    await rename(this.ordnerVon(nr), ziel);
    this.sag(`Szene ${nr}: ${soll} Bilder`);
  }
}

export class Sitzung {
  constructor(film, seite, { falschIndex = -1 } = {}) {
    Object.assign(this, { film, seite, falschIndex, tonKnopf: -1, f: null, bilder: [], gesungen: [] });
  }

  // das Bild f festhalten, so wie die Seite jetzt aussieht; stumm: ihr Ton gehört hier nicht in den Film
  async bild(f, { stumm = false } = {}) {
    const film = this.film, k = film.szeneBei(f), s = film.d.szene[k];
    this.f = f;
    this.seite.szene = s.nr;
    const tau = await this.seite.zeit();
    this.bilder.push({ f, tau, stumm });
    if (film.ordner && film.aufnehmen(s.nr)) {
      const ordner = film.ordnerVon(s.nr), nr = f - Math.round(film.starts[k] * film.fps);
      if (nr === 0 || film.bildzahl[k] === 0) await mkdir(ordner, { recursive: true });
      if (nr % film.raster === 0) await writeFile(join(ordner, `${String(nr).padStart(5, "0")}.jpg`), await this.seite.bild(film.guete));
    }
    film.bildzahl[k]++;
    const namen = STELLEN[s.nr];
    if (!namen) return {};
    const jetzt = await this.seite.page.evaluate(stellenImBild, { namen, falschIndex: this.falschIndex, tonKnopf: this.tonKnopf });
    const letzte = film.letzte[k];
    for (const [name, box] of Object.entries(jetzt)) {
      const text = JSON.stringify(box);
      if (letzte[name] === text) continue;
      const neu = letzte[name] === undefined;
      letzte[name] = text;
      if (!box && neu) continue;
      (film.stellen[k][name] ||= []).push(box ? { ab: f / film.fps, x: box[0], y: box[1], w: box[2], h: box[3] } : { ab: f / film.fps, x: 0, y: 0, w: 0, h: 0 });
    }
    return jetzt;
  }

  /* Alle Bilder bis vor `ende`: je Bild die Seite 1 / fps weiter, dann `vor(f)` (Handlungen), dann das Foto und
   * `nach(f, stellen)`. */
  async bis(ende, { vor, nach, stumm = false } = {}) {
    for (let f = this.f + 1; f < ende; f++) {
      await this.seite.schritt(1);
      if (vor) await vor(f);
      const s = await this.bild(f, { stumm });
      if (nach) await nach(f, s);
    }
  }

  // Das nächste Bild ohne Schritt: die Seite steht nach einem Sprung schon dort, wo sie sein soll
  async schnitt({ vor, nach, stumm = false } = {}) {
    const f = this.f + 1;
    if (vor) await vor(f);
    const s = await this.bild(f, { stumm });
    if (nach) await nach(f, s);
  }

  async tipp(f, selektor, ziel) {
    const k = this.film.szeneBei(f);
    this.seite.szene = this.film.d.szene[k].nr;
    const p = await this.seite.tippe(selektor, ziel);
    this.film.tipps[k].push({ t: f / this.film.fps, ziel, x: p.x, y: p.y });
    return p;
  }

  // Das Kekserl singt ab der Seitenzeit `tau` (noten in Sekunden ab dann): das Mikrofon hört es (um `latenz` später, wie
  // es die Seite gemessen hat), der Film auch. `dauer`: so lang ist die gesungene Spur `stimme`
  async singe(tau, noten, stimme, dauer, latenz = 0) {
    await this.seite.hoere(tau + latenz, stimme);
    this.gesungen.push({ tau, noten, dauer });
  }

  // zusammenhängende Stücke: [{ t (Film), tau (Seite), dauer }]
  stuecke() {
    const fps = this.film.fps, aus = [];
    let s = null;
    for (const b of this.bilder) {
      if (b.stumm) { s = null; continue; }
      if (s && b.f === s.fBis + 1 && Math.abs(b.tau - s.tauBis - 1 / fps) < 0.008) { s.fBis = b.f; s.tauBis = b.tau; continue; }
      s = { f: b.f, fBis: b.f, tau: b.tau, tauBis: b.tau };
      aus.push(s);
    }
    return aus.map((x) => ({ t: x.f / fps, tau: x.tau, dauer: (x.fBis - x.f + 1) / fps }));
  }

  // Filmzeit zu einer Seitenzeit; null, wenn sie nicht im Film ist
  filmZeit(tau) {
    const s = this.stuecke().find((x) => tau >= x.tau - 0.02 && tau < x.tau + x.dauer);
    return s ? s.t + (tau - s.tau) : null;
  }

  // Nach dem letzten Bild: den Ton der Seite holen und den Gesang auf die Filmzeit legen
  async schluss({ ton = true } = {}) {
    const stuecke = this.stuecke();
    let seitenton = null, ab0 = 0;
    if (ton && stuecke.length) {
      // die Seite rechnet ihren Ton nur einmal fertig: in einem Zug holen und hier zerschneiden
      ab0 = Math.min(...stuecke.map((s) => s.tau));
      const bis = Math.max(...stuecke.map((s) => s.tau + s.dauer));
      seitenton = (await this.seite.page.evaluate(([von, n]) => __film.ton(von, n), [ab0, bis - ab0])).map(b64F32);
    }
    for (const s of stuecke) {
      if (seitenton) {
        const a = Math.round((s.tau - ab0) * SR), n = Math.round(s.dauer * SR);
        this.film.seitenton.push({ t: s.t, l: seitenton[0].slice(a, a + n), r: seitenton[1].slice(a, a + n) });
      }
      for (const g of this.gesungen) {
        const ab = Math.max(0, s.tau - g.tau), bis = Math.min(g.dauer, s.tau + s.dauer - g.tau);
        if (bis - ab > 0.02) this.film.gesang.push({ t: s.t + (g.tau + ab - s.tau), noten: g.noten, dauer: g.dauer, ab, bis });
      }
    }
  }
}
