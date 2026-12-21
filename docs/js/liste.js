// Die Liederliste (docs/songs/index.json, geschrieben von tools/lied.py; Konzept neues-stueck.md 4.3, 5.5, 6.2).
// Reine Funktionen ohne Browser; `ladeListe` holt die Datei. Die Reihenfolge der Liste gilt: neuestes Jahr zuerst,
// innerhalb eines Jahrs die Reihenfolge aus lied.toml.

/** Liste holen. `ver` ist der Versionsstempel der aufrufenden Seite (`?v=…` oder leer), `basis` der Weg zu docs/. */
export async function ladeListe(basis, ver = "") {
  const antwort = await fetch(`${basis}songs/index.json${ver}`);
  if (!antwort.ok) throw new Error(`Liederliste nicht geladen (${antwort.status})`);
  return antwort.json();
}

const stuecke = (liste) => (liste && Array.isArray(liste.stuecke) ? liste.stuecke : []);

/** Kennung des ersten Stücks – die Vorgabe der Übungsseite und des Gesangstrainers, wenn kein Stück genannt ist (B-11). */
export function erstesStueck(liste) {
  const s = stuecke(liste)[0];
  return s ? s.id : null;
}

/** Stücke mit mindestens einer Gesangsstimme, in der Reihenfolge der Liste (Gesangstrainer, 6.2). */
export function gesangsStuecke(liste) {
  return stuecke(liste).filter((s) => (s.parts || []).some((p) => p.kind === "voice"));
}

/** Name eines Lieds in der Auswahl: der Titel; kommt derselbe Titel in zwei Jahren vor, steht das Jahr dahinter. */
export function liedTitel(stueck, liste) {
  const doppelt = stuecke(liste).filter((s) => s.title === stueck.title).length > 1;
  return doppelt ? `${stueck.title} (${stueck.year})` : stueck.title;
}

/** Einträge der Lied-Auswahl im Gesangstrainer: eine je Gesangsstimme jedes Stücks mit Gesang, `wert` = "<Stück>:<Stimme>".
 *  Ein geschütztes Stück steht mit 🔒 davor drin, auch wenn seine Daten (verschlüsselt) noch nicht geladen sind – beim
 *  Auswählen fragt die Seite nach dem Passwort. `geladen(kennung)` sagt, ob die Daten eines Stücks da sind; ein offenes
 *  Stück ohne Daten (Ladefehler) fehlt in der Auswahl. */
export function liedOptionen(liste, geladen = () => true) {
  const aus = [];
  for (const s of gesangsStuecke(liste)) {
    if (!s.protected && !geladen(s.id)) continue;
    for (const p of s.parts || []) {
      if (p.kind !== "voice") continue;
      aus.push({ wert: `${s.id}:${p.id}`, text: `${s.protected ? "🔒 " : ""}${liedTitel(s, liste)} – ${p.name}`, geschuetzt: !!s.protected, stueck: s.id });
    }
  }
  return aus;
}

/** Titel der Kopfleiste: am Handy der Kurzname der Stimme („Ukulele“), sonst der Name ohne die Klammer („Sopran“).
 *  Gibt { gross: ganzer Name, kurz: Name fürs Handy, klammer: das Eingeklammerte oder null } zurück. */
export function kopfName(part) {
  const voll = part ? part.name : "Noten";
  const m = voll.match(/^(.*?)\s*\((.*)\)\s*$/);
  const name = m ? m[1] : voll;
  return { voll, name, klammer: m ? m[2] : null, kurz: (part && part.short) || name };
}
