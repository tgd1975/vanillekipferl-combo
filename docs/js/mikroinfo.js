// Was die Seite über das Mikrofon sagt: Einstellungsseite, Stimmgerät und die Diagnosezeile im Mikro-Check. Reine Funktionen
// ohne Browser (Test tests/mikroinfo.test.mjs); Gerätenamen kommen von außen und werden nur mit textContent gezeigt.

/* Ab welchem Pegel (RMS) der Mikro-Check in Schritt 2 „✓ Ich höre dich.“ sagt: dreimal das gemessene Grundrauschen, mindestens
 * 0,0015 – passend zur Erkennung, die ab 1,6-fachem Rauschen nach einer Tonhöhe sucht (Analysator.tonGate). Wer nur wenige dB
 * über dem Rauschen singt (Handy-Mikrofon, aus der Nähe), soll hier nicht scheitern, während der Trainer ihn längst hört. */
export const hoerSchwelle = (noise) => Math.max(noise * 3, 0.0015);

export const KEINS_GEMERKT = "Noch keines gewählt – der Browser nimmt sein Standardmikrofon";
export const NICHT_GEMESSEN = "noch nicht gemessen";
export const MELDET_NICHT = "meldet der Browser nicht";
export const ERST_EINSCHALTEN = "Mikrofon einschalten, dann steht es hier";
export const VERBINDET_NEU = "Mikrofon verbindet sich neu …";

// ------------------------------------------------------------------ Welches Mikrofon
// Das Standardgerät heißt je nach Browser „Default - …“ oder „Standard – …“: für den Vergleich zählt der Name dahinter.
// Verglichen wird der Name und nicht die deviceId, weil der Browser die Kennung neu vergeben darf.
export const geraeteName = (label) => String(label || "").replace(/^\s*(default|standard)\s*[-–—:]\s*/i, "").trim();
export const gleichesMikro = (a, b) => geraeteName(a) === geraeteName(b);

// Die Zeile zum Mikrofon: läuft es, das wirklich laufende Gerät; sonst das gemerkte aus `vk.mikro`
export function mikroName({ an, laufend, gemerkt }) {
  if (an) return `Läuft: ${laufend}`;
  return gemerkt ? `Gemerkt: ${gemerkt}` : KEINS_GEMERKT;
}

// Darf ein Öffnen ohne ausdrückliche Wahl `vk.mikro` schreiben? Nur, wenn noch nie etwas gemerkt war oder das geöffnete
// (`offen`) das gemerkte ist – gleiche Kennung oder, vom Browser neu vergeben, gleicher Name. Ein Ersatzgerät nicht.
// „default“ (Chrome, Edge) ist kein bestimmtes Gerät, sondern der Standard des Systems: ist er gemerkt, darf sich der Name
// dahinter ändern; die gemerkte Kennung eines bestimmten Geräts ersetzt er nie.
export function darfMerken(gemerkt = {}, offen) {
  if (!gemerkt.deviceId && !gemerkt.label) return true;
  if (offen.deviceId === "default") return gemerkt.deviceId === "default";
  return (!!offen.deviceId && offen.deviceId === gemerkt.deviceId) || (!!gemerkt.label && gleichesMikro(gemerkt.label, offen.label));
}

// Läuft ein anderes als das gewählte? `gewaehlt` und `gewaehltId` = Name und Kennung aus `vk.mikro`, `laufend` und
// `laufendId` = das offene Gerät, `liste` = die Geräte jetzt. Leer, wenn alles passt – auch, wenn der Standard des Systems
// gemerkt ist und läuft: wie er heißt, hat niemand gewählt.
export function mikroHinweis({ gewaehlt, gewaehltId, laufend, laufendId, liste = [] }) {
  if (!gewaehlt || !laufend || gleichesMikro(gewaehlt, laufend)) return "";
  if (gewaehltId === "default" && laufendId === "default") return "";
  const da = liste.some((d) => gleichesMikro(d.label, gewaehlt));
  return da ? `Gewählt war „${gewaehlt}“ – es läuft „${laufend}“` : `„${gewaehlt}“ ist nicht da – es läuft „${laufend}“`;
}

/* Was in der Auswahlliste steht. `liste` aus geraete(); ohne Erlaubnis gibt der Browser keine Namen her – solche Einträge
 * zählen nicht. Läuft das Mikrofon, ist das laufende gewählt; sonst das gemerkte ({ deviceId, label }). Liefert null, wenn es
 * nichts zu wählen gibt, sonst { optionen: [{ wert, text, gesperrt }], gewaehlt }. */
export function geraeteAuswahl({ liste = [], an, deviceId, label, gemerkt = {} }) {
  const namen = liste.filter((d) => d.benannt);
  const optionen = namen.map((d) => ({ wert: d.deviceId, text: d.label }));
  if (an) {
    if (!namen.some((d) => d.deviceId === deviceId)) optionen.unshift({ wert: deviceId || "", text: label });
    return { optionen, gewaehlt: deviceId || "" };
  }
  if (!namen.length) return null;
  const treffer = (gemerkt.deviceId === "default" && namen.find((d) => d.deviceId === "default"))   // der Standard, wie er auch heißt
    || namen.find((d) => d.deviceId === gemerkt.deviceId && (!gemerkt.label || gleichesMikro(d.label, gemerkt.label)))
    || (gemerkt.label && (namen.find((d) => d.label === gemerkt.label) || namen.find((d) => gleichesMikro(d.label, gemerkt.label))));
  if (treffer) return { optionen, gewaehlt: treffer.deviceId };
  optionen.unshift({ wert: "", text: gemerkt.label ? `„${gemerkt.label}“ – gerade nicht da` : "Standardmikrofon des Browsers", gesperrt: true });
  return { optionen, gewaehlt: "" };
}

// Mit welcher Kennung „Mikrofon an“ öffnet: der Treffer aus der Auswahlliste – hat der Browser die gemerkte Kennung neu
// vergeben, also die des namensgleichen Geräts. Ohne Treffer (oder ohne Namen) die gemerkte, wie sie ist.
export function oeffnenKennung(liste, gemerkt = {}) {
  const a = geraeteAuswahl({ liste, an: false, gemerkt });
  return (a && a.gewaehlt) || gemerkt.deviceId;
}

// ------------------------------------------------------------------ Zustand, Werte
const ZUSTAND = {
  aus: ["aus", ""],
  hoert: ["hört", "gerade kommt Ton an"],
  leise: ["leise", "gerade ist nichts zu hören"],
  stumm: ["stumm", "es kommt nur Stille – stummgeschaltet oder abgedreht?"],
  weg: ["getrennt", "das Mikrofon ist nicht mehr da"],
  verbindet: ["getrennt", "es verbindet sich gerade neu"],
};
// z = Mikro.zustand() oder „verbindet“
export function zustandText(z) {
  const [wort, was] = ZUSTAND[z] || ZUSTAND.aus;
  return { wort, was };
}

export const dbText = (x) => (x ? `${Math.round(20 * Math.log10(x))} dBFS` : "–");

const MONATE = ["Jänner", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
// „2026-12-25“ → „25. Dezember 2026“; was kein Datum ist, gilt als nicht gemessen
export function datumText(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(iso || ""));
  return m && MONATE[m[2] - 1] ? `${+m[3]}. ${MONATE[m[2] - 1]} ${m[1]}` : "";
}

// Die Werte aus dem Mikro-Check (`vk.mikro`). Nichts wird ersetzt: fehlt ein Wert, steht „noch nicht gemessen“.
export function messZeilen(e) {
  const zahl = (x) => typeof x === "number" && Number.isFinite(x);
  const rauschen = zahl(e.noise) && e.noise > 0;
  return [
    { name: "Grundrauschen", wert: rauschen ? dbText(e.noise) : NICHT_GEMESSEN,
      erklaerung: "So laut ist es, wenn niemand singt oder spielt. Was nicht deutlich darüber liegt, gilt als Stille." },
    { name: "„Ich höre dich“ ab", wert: rauschen ? dbText(hoerSchwelle(e.noise)) : NICHT_GEMESSEN,
      erklaerung: "So laut muss es sein, damit der Mikro-Check „Ich höre dich“ sagt." },
    { name: "Verzögerung", wert: zahl(e.latency) ? `${Math.round(e.latency * 1000)} ms (${e.latencyGemessen ? "gemessen" : "geschätzt"})` : NICHT_GEMESSEN,
      erklaerung: "So viel später kommt dein Ton bei der Seite an. Das wird beim Bewerten des Timings abgezogen." },
    { name: "Zuletzt geprüft", wert: datumText(e.geprueft) || NICHT_GEMESSEN,
      erklaerung: "Der letzte Mikro-Check, den du bis zum Ende gemacht hast." },
  ];
}

export const kopfhoererText = (h) => (h ? "ja" : h === false ? "nein" : "?");

// ------------------------------------------------------------------ Technik
const FILTER = [["echoCancellation", "Echounterdrückung"], ["noiseSuppression", "Rauschunterdrückung"], ["autoGainControl", "Automatische Verstärkung"]];
const hz = (x) => (x ? `${x} Hz` : MELDET_NICHT);

// Was der Browser wirklich eingestellt hat: `settings` = track.getSettings(). `warnung`: eine Zeile, wenn ein Filter trotz
// Bitte an ist (er stört die Tonerkennung). Meldet der Browser einen Wert nicht, steht das da – nicht „aus“.
export function technikZeilen({ settings = {}, ausgabeRate, eigenerKontext }) {
  const zeilen = [
    { name: "Abtastrate des Mikrofons", wert: hz(settings.sampleRate) },
    { name: "Abtastrate der Ausgabe", wert: hz(ausgabeRate) },
    { name: "Eigener Audio-Kontext fürs Mikrofon", wert: eigenerKontext ? "ja" : "nein" },
    { name: "Kanäle", wert: settings.channelCount ? String(settings.channelCount) : MELDET_NICHT },
    ...FILTER.map(([k, name]) => {
      const v = settings[k];
      return v === undefined ? { name, wert: MELDET_NICHT } : { name, wert: v ? "an" : "aus", warnen: !!v };
    }),
  ];
  const an = zeilen.filter((z) => z.warnen).map((z) => z.name);
  const warnung = an.length
    ? `${an.join(" und ")} ${an.length > 1 ? "sind" : "ist"} an, obwohl die Seite darum bittet, ${an.length > 1 ? "sie" : "das"} auszulassen. Das stört die Tonerkennung.`
    : "";
  return { zeilen, warnung };
}

export function browserText(ua) {
  return (String(ua).match(/(Firefox|Edg|OPR|Chrome|Safari)\/(\d+)/) || [, "Browser", ""]).slice(1).join(" ").replace("Edg", "Edge").trim();
}
export function systemText(ua) {
  return /Android/.test(ua) ? "Android" : /iPhone|iPad/.test(ua) ? "iOS" : /Mac OS/.test(ua) ? "macOS" : /Windows/.test(ua) ? "Windows" : /Linux|CrOS/.test(ua) ? "Linux" : "?";
}

// ------------------------------------------------------------------ Eine Textzeile zum Kopieren
// Die Diagnosezeile am Ende des Mikro-Checks (Skill probe-auswerten liest sie). `latenzS` null: noch nicht gemessen.
export function diagnoseZeile({ ua, geraet, micRate, ausgabeRate, eigenerKontext, latenzS, latenzGemessen, noise, headphones, klicks }) {
  return `${browserText(ua)} · ${systemText(ua)} · Gerät: ${geraet} · Mikro ${micRate || "?"} Hz, Ausgabe ${ausgabeRate || "?"} Hz${eigenerKontext ? " (eigener Kontext)" : ""} · ` +
    `Verzögerung ${latenzS === null || latenzS === undefined ? NICHT_GEMESSEN : `${Math.round(latenzS * 1000)} ms (${latenzGemessen ? "gemessen" : "geschätzt"})`} · Rauschen ${dbText(noise)} · Kopfhörer: ${kopfhoererText(headphones)}` +
    (klicks !== undefined ? ` · Klicks gehört ${klicks}/8` : "");
}

// „Kopieren“ auf der Einstellungsseite: die Diagnosezeile und dazu alles, was die Seite sonst noch zeigt
export function alleZeile({ diagnose, e, technik, kammerton, stempel }) {
  const mess = messZeilen(e);
  const teile = [diagnose, `„Ich höre dich“ ab ${mess[1].wert}`, `geprüft ${e.geprueft || "nie"}`, `Kammerton ${kammerton} Hz`];
  if (technik) teile.push(...technik.zeilen.slice(3).map((z) => `${z.name} ${z.wert}`));   // Raten und Kontext stehen schon vorn
  teile.push(`Stand ${stempel || "?"}`);
  return teile.join(" · ");
}
