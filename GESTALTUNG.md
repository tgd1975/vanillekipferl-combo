# Gestaltung – Vanillekipferl-Combo

Stand: 2026-12-27 (Hals im Lagentrainer über dem Griffbrett, 7.8; davor Lagenfarben und Gitarrenhals, 3.5 und 7.8; davor Filmkarte und Filmseite; Schüttelei-Karte am Handy, Tippfläche des Links in der Metazeile; davor Startseite in drei Gruppen mit Inhaltsangabe, Kopfleiste, Daumengröße, Gesangstrainer und Startseite: Konzept Layout, Stufe 1, 2 und 4) · gilt für alles unter `docs/` (Startseite, Übungsseite, Gesangstrainer, Mikro-Check, Handbuch)

Diese Richtlinie beschreibt, wie die Seite heute aussieht, und legt fest, wie neue Teile aussehen sollen. Grundlage
sind die vorhandenen Stylesheets; wo der Bestand von der Richtlinie abweicht, steht das in Abschnitt 13 – dort
wird nichts stillschweigend als Regel übernommen.

## 1 Grundsätze

1. **Das Notenblatt ist die Hauptsache.** Es steht ruhig, groß und ohne Verzierung da. Bedienung liegt am Rand
   (Kopfleiste, Schritt-Zeile, Randleiste) und überdeckt keine Notenzeile.
   Die Noten selbst stehen **immer** in reinem Schwarz auf Weiß (hell) bzw. Weiß auf Schwarz (dunkel) – keine
   Farbe, kein Grau, keine Tönung der Noten (Vorgabe des Besitzers, [`konzept/erledigt/kontrast.md`](konzept/erledigt/kontrast.md) E-6).
   Bedienhilfen wie das Band hinter dem geübten Abschnitt und der Wiedergabe-Strich dürfen auf der Notenzeile liegen.
2. **Hell und dunkel sind gleichwertig.** Jede Farbe gibt es in beiden Schemata; jede sichtbare Änderung wird in
   beiden angesehen (Skill `seite-ansehen`).
3. **Handy zuerst mitdenken.** Alles muss hochkant und quer auf einem Telefon bedienbar sein, mit einer Hand und
   ohne Zoomen.
4. **Warm, aber zurückhaltend.** Ein Farbton (Kipferl-Braun/Orange) trägt die Seite; Grün/Orange/Rot sind für
   Rückmeldung reserviert. Keine Verläufe, keine Bilder als Schmuck, keine Animation ohne Zweck.
   Der Einführungsfilm (`docs/film/`, gebaut aus `film/`) ist Inhalt, kein Schmuck; seine Figuren Kipferl und Kekserl
   kommen sonst nirgends auf die Seite.
5. **Ohne Fremdes.** Keine Webfonts, keine CSS- oder Icon-Bibliotheken, keine CDNs. Systemschrift, Emoji und
   Unicode-Zeichen genügen; die Seite läuft so offline und schnell.
   Notenzeichen (Violin- und Bassschlüssel, ganze Note, Kreuz, B) zeichnet der Notenlesetrainer als SVG-Pfade der Schrift Emmentaler aus
   LilyPond (`docs/js/notenzeichen.js`, erzeugt von `tools/notenzeichen.py`) – das sind dieselben Zeichen wie auf den Notenblättern,
   kein Icon-Satz und kein Webfont; Unicode-Notenzeichen (𝄞) fehlen auf manchen Handys und kommen nicht vor.

## 2 Dateien und Mechanik

| Datei | Inhalt |
|---|---|
| `docs/style.css` | Grundfarben (`--bg`, `--ink`, `--accent` …), Grundschrift, Startseite (Stück-Block, Karte „weiter üben“, Filmkarte, Kacheln), Knopf `.btn` |
| `docs/lage.css` | Lagenfarben (`--lage-*`) und der Gitarrenhals (`.hals`) für Startseite, Übungsseite und Lagentrainer (3.5, 7.8) |
| `docs/viewer/lagenhilfe.css` | Übungsseite einer Lagenübung: die Zeile unter der Kopfleiste (7.9) mit Griffhilfe und gehörtem Ton; lädt nach `lagen/merkhilfe.css` |
| `docs/js/hals.js` | zeichnet den Hals und färbt Kopfleiste und Kacheln einer Lage; die Bünde kommen aus `griffbrett.js` |
| `docs/film/film.css` | Filmseite: Film in 4:5 (nie höher als das Fenster), Zeile mit Dauer und Download, Text zum Nachlesen |
| `docs/kopf.css` | Kopfleiste für **alle** Seiten (`.kopf`, `.kopf-titel`, `.zur`, `.hilfe`, `.thema-kopf`, `.ampel`, `.fertig`), ihre Farben `--kopf-*` und die Höhe der Bedienflächen `--kz` (38px, auf Touch-Geräten 44px) |
| `docs/pedal.css` | Hinweis beim Fußpedal (`.pedal-hinweis`, unten in der Mitte) in den Farben der Kopfleiste, Ring der Kopfleisten-Knöpfe (`.pedal-an`); Übung und Gesang laden sie nach `kopf.css` |
| `docs/viewer/viewer.css` | Übungsseite: Farben `--u-*`, Rückmeldung `--st-*`, Kopf, Schritt-Zeile, Randleiste, Notenblatt, Popups |
| `docs/gesang/gesang.css` | Gesangstrainer: eigener Farbsatz (gleiche Werte wie die Übungsseite), eingeklappte Einstellungen mit Wahl-Zeile, Segmentwahl, Anzeige, Knöpfe, Tonfolge, Kurve, Kritik |
| `docs/lagen/lagen.css` | Lagentrainer: Farbsatz wie der Gesangstrainer, dazu die festen Töne `--ok-fest` … `--auf-fest` (wie `viewer.css`) und die Farben des Griffbretts `--saite`, `--bund`, `--nut`, `--einlage`; Einstellungen, Aufgabe, Griffbrett (SVG), Antwortknöpfe, Ergebnis der Runde |
| `docs/lesen/lesen.css` | Notenlesetrainer: Farbsatz wie der Lagentrainer, dazu die Farben der Notenbahn `--lesen-*` (3.4); Einstellungen, Merkhilfe, Bahn (SVG von `lesen/zeile.js`), Zeitbonus, Antworten, Ende der Runde, Karte „Meine Noten“ mit Marken und Legende |
| `docs/handbuch/handbuch.css` | Handbuch auf Grundlage von `style.css`: Text-Farben für Rückmeldung, Tabellen, Tipp-Kästen, Skizzen |
| `docs/js/mikrocheck.js` | Mikro-Check als `<dialog>` mit eigenem, eingebettetem CSS (`--mc-*`) |
| `docs/js/schutzabfrage.js` | Passwortabfrage für geschützte Stücke als `<dialog class="sa">` mit eigenem, eingebettetem CSS (`--sa-*`, dieselben Werte wie `--mc-*`); 🔒 an den Kacheln in `style.css` (`.tile .schloss`) |
| `docs/js/thema.js` | Hell/Dunkel: setzt `<html data-thema="hell|dunkel">` und `color-scheme`, merkt die Wahl in `localStorage` (`vk.thema`), meldet Wechsel als Ereignis `vk-thema`; beschriftet den Knopf in kurzer (Symbol) und langer Form (Symbol und Wort) |

Regeln:

- Farben stehen als CSS-Variablen in `:root` und `:root[data-thema="dunkel"]` – nie als feste Werte in Regeln
  oder im JavaScript. Wer im Canvas zeichnet, liest die Variablen mit `getComputedStyle` und liest sie bei
  `vk-thema` neu (Vorbild: `docs/viewer/streifen.js`, `leseFarben` in `docs/gesang/gesang.js`).
- `thema.js` wird als klassisches Skript im `<head>` vor dem Stylesheet geladen, damit nichts in der falschen Farbe
  aufblitzt. Jede Seite hat `<meta name="color-scheme" content="light dark">`.
- Jede Seite bietet den Hell/Dunkel-Knopf (`data-thema-knopf`) in der Kopfleiste; Beschriftung setzt `thema.js`: am Rechner „☾ Dunkel“ / „☀ Hell“
  (`.t-lang`), am Handy (unter 600px Breite oder unter 500px Höhe) nur das Symbol (`.t-kurz`); den Namen für Vorleser trägt `aria-label`.
- Verweise auf CSS und JS tragen den Versionsstempel (`tools/stempel.py`, gesetzt erst auf `main`; neue Verweise ohne `?v=`).
- Klassen- und Variablennamen sind deutsch und kurz: `kopf`, `randleiste`, `leise`, `prim`, `an`, `akt`, `nur-stimme`.

## 3 Farben

### 3.1 Grundfarben

| Rolle | Variable (Start/Handbuch · Übung · Gesang) | hell | dunkel |
|---|---|---|---|
| Seitengrund | `--bg` · `--u-bg` · `--bg` | `#fbf7ef` (Start) / `#e9e2d6` (Übung, Gesang) | `#15110d` (Übung, Gesang); Start: `#000` |
| Fläche (Karte, Panel) | `--card` · `--u-panel` · `--panel` | `#ffffff` / `#fffdf8` | `#241d17`; Start: `#15110d` |
| Kopfleiste | `--kopf-bg` (`kopf.css`, alle Seiten) | `#2b2118` | `#0d0a07` |
| Schrift auf Kopfleiste | `--kopf-ink` | `#ffffff` | `#f1e8da` |
| Schrift | `--ink` · `--u-ink` · `--ink` | `#2b2118` | `#f1e8da`; Start: `#ffffff` |
| Nebenschrift | `--muted` · `--u-muted` · `--muted` (Mikro-Check `--mc-muted`) | `#6c5d4c` (4,93:1 auf `#e9e2d6`, 6,25:1 auf `#fffdf8`) | `#b4a48f` (6,85:1 auf `#241d17`); Start: `#c4b6a3` |
| Linie, Rahmen | `--line` · `--u-line` · `--line` | `#e6dccb` | `#3d3229` |
| Akzent (Fläche) | `--accent` · `--u-acc` · `--acc` (Mikro-Check `--mc-acc`) | `#a85b17` (Weiß darauf 5,03:1; als Link auf `#fbf7ef` 4,71:1) | `#e39a52`; Start: `#c8752a` |
| Schrift auf Akzent-Fläche | `--auf-akzent` (in jedem Bereich, auch im Mikro-Check) | `#fff` (5,03:1) | `#1a120b` (7,94:1 auf `#e39a52`; 5,31:1 auf `#c8752a`) |
| Akzent hell (auf dunklem Grund) | `--accent2` · `--u-acc2` · `--acc2` | `#e8c07a` | `#e8c07a` |
| Notenblatt | – · `--u-page` / `--u-note` | `#fff` / `#000` | `#000` / `#fff` |

Bedeutung:

- **Akzent** (Fläche) heißt „hier handeln“ oder „das ist das Aktuelle“: Hauptknopf (`.prim`, `.btn.primary`), Kacheln,
  aktive Segmentwahl, aktueller Ton in der Tonfolge, Handbuch-Seite in der Navigation, Links. Pro Bereich höchstens
  ein Hauptknopf. Schrift auf einer Akzent-Fläche ist immer `--auf-akzent`, nie ein fester Wert (E-1: dunkel dunkle
  Schrift auf dem Orange). Akzent als Text (Links, große Zahlen) bleibt `--accent`/`--u-acc`/`--acc`.
- **Akzent hell** (`--kopf-akz` auf der Kopfleiste, sonst `--accent2`/`--u-acc2`/`--acc2`) steht nur auf der dunklen Kopfleiste (Zurück-Pfeil, Fokusring) und für Hervorhebungen (Einzählen, Band).
- Das Notenblatt ist hell rein schwarz auf weiß, dunkel rein weiß auf schwarz – die SVG-Noten zeichnen mit
  `currentColor`. Die Schüttelei-Karte (fertiges HTML) wird dunkel per `filter: invert(1) hue-rotate(180deg)` umgekehrt.

**Gruppen der Startseite** (Wunsch des Besitzers, 2026-12-22): Stücke, Trainer und Werkzeuge sind farblich getrennt. Jede
Gruppe setzt in ihrem Bereich `--accent` und `--akzent-hover` um (`.gr-trainer`, `.gr-werkzeug` in `style.css`); Kacheln,
Hauptknöpfe, Gruppentitel und der Rand der Karten nehmen sie so von selbst. Die Stücke behalten das Kipferl-Braun.

| Gruppe | Variable | hell (Hover) | dunkel (Hover) | Schrift darauf |
|---|---|---|---|---|
| Stücke | `--accent`, `--akzent-hover` | `#a85b17` (`#9a5416`) | `#c8752a` (`#d98a45`) | `--auf-akzent` |
| Trainer (Nachtblau) | `--gr-trainer`, `--gr-trainer-hover` | `#2f6390` (`#26527a`), Weiß 6,35:1 | `#7fb0e0` (`#9dc4ea`), `#1a120b` 8,09:1 | `--auf-akzent` |
| Werkzeuge (Pflaume) | `--gr-werkzeug`, `--gr-werkzeug-hover` | `#7a4a86` (`#663d70`), Weiß 6,66:1 | `#c39ad0` (`#d3b2dd`), `#1a120b` 7,80:1 | `--auf-akzent` |

Blau und Violett sind keine Rückmeldefarben; sie stehen nur für die Gruppe, nie für eine Bewertung. Als Schrift (Gruppentitel)
haben beide auf `--bg` und `--card` mindestens 5,9:1 (Test `kontrast.test.mjs`).

**Ausnahme Lagenfarben** (3.5): Auch die II. Lage ist blau und die V. violett. Auf den Kacheln eines Lagenstücks und auf den
Leisten der Lagen meinen diese Farben die Lage, nicht die Gruppe; dort stehen immer Name der Lage oder Stück und der Hals dabei.

### 3.2 Rückmeldung

| Bedeutung | Variable | hell (Fläche/Grafik) | hell (Text) | dunkel |
|---|---|---|---|---|
| getroffen, gut | `--st-ok`, `--ok` | `#2e9d4f` | `#1f7a3d` (`--ok-t`; 5,28:1 auf `#fffdf8`, 5,03:1 auf `#fbf7ef`) | `#5fd38a` (`--ok-t` ebenso; 8,84:1 auf `#241d17`) |
| knapp, zu früh/spät, „daran arbeiten“ | `--st-near`, `--near` | `#e08a1e` | `#a45d08` (`--near-t`; 4,98:1 auf `#fffdf8`, 4,74:1 auf `#fbf7ef`) | `#f2a64b` (`--near-t` ebenso; 8,18:1) |
| falsch, fehlt, Aufnahme | `--st-bad`, `--bad` | `#d4453b` | `#b3332a` (`--bad-t`; 6,03:1 auf `#fffdf8`, 4,77:1 auf `#e9e2d6`) | `#ff7a6e` (`--bad-t` ebenso; 6,54:1) |
| noch nichts | `--st-leer` | `#c9bfb0` | – | `#5d5348` |
| Soll-Tonlinie im Streifen | `--st-linie` | `#1d2a6b` | – | `#9fc2ff` |
| Sterne | `--stern` (Text, nie im Canvas) | – | `#8f6300` (5,23:1 auf `#fffdf8`, 4,97:1 auf `#fbf7ef`) | `#d99a00` (6,79:1 auf `#241d17`) |
| feste Töne (viewer.css) | `--ok-fest`, `--near-fest`, `--bad-fest`, `--auf-fest` | – | `#1f7a3d` · `#a45d08` · `#b3332a`, Schrift darauf `#fff` – in **beiden** Schemata gleich: „fertig“ an (Weiß auf `--ok-fest`, 5,37:1), Aufnahme-Knopf an (Weiß auf `--bad-fest`, 6,13:1), Zeichen über der Schüttelei-Karte (Weiß als Grund: 5,37:1 · 5,06:1 · 6,13:1) | wie hell; Karte: nach dem Umkehr-Filter auf Schwarz 8,32:1 · 7,94:1 · 10,07:1 (gemessen im Bildschirmfoto) |
| Wiedergabe-Strich | `--cursor` | `rgba(230,120,0,.9)` | – | `rgba(255,170,60,.95)` |
| aktueller Abschnitt | `--band` | `rgba(232,192,122,.22)` | – | `rgba(232,192,122,.13)` |

Regeln:

- Grün/Orange/Rot nur für Rückmeldung und Mikrofon-Ampel, nie als Schmuck oder für Navigation.
- Die Flächen-Töne (`#2e9d4f`, `#e08a1e`, `#d4453b`; Variablen `--st-*`, `--ok`/`--near`/`--bad`) sind für Streifen,
  Punkte, Rahmen und die Tonkurve. **Schrift** – auch große Zahlen wie der Ist-Ton im Gesangstrainer – nimmt immer die
  Text-Töne `--ok-t`/`--near-t`/`--bad-t` und `--stern` (in jedem Bereich mit demselben Wert; das Handbuch erbt sie
  aus `style.css`). Ein Canvas liest diese Namen nie, Schrift nie die Flächen-Töne (Test).
- Text-Töne stehen nur auf hellen Flächen (`--panel`, `--card`, `--bg` der Startseite); darum haben `.anzeige > div`
  und `.kritik` im Gesangstrainer im hellen Schema die Panel-Fläche mit Rahmen 1px `--line`, im dunklen den
  Seitengrund wie bisher (E-2).
- Farbe nie allein: jede Bewertung hat zusätzlich ein Zeichen oder Wort (✓, ✗, „zu früh“, Sterne ★☆☆,
  Prozentzahl). Ein Teil der Familie sieht Rot und Grün womöglich schlecht.
- **Feste Töne** (`--*-fest`) haben dunkel denselben Wert wie hell, weil sie auf Flächen stehen, die in beiden Schemata
  gleich bleiben. Die Zeichen über der Schüttelei-Karte (`.vk-z`, 18px fett = normaler Text) stehen auf Weiß: die Karte ist
  eine eigene Seite im Rahmen, sie bekommt die Töne beim Verbinden (`karteCss()` in `viewer.js`) als `--vk-*`. Dunkel
  kehrt der Filter `invert(1) hue-rotate(180deg)` Grund **und** Zeichen um – aus Weiß wird Schwarz, aus den dunklen
  Tönen werden helle (Grün `#5ab578`, Orange `#d7903b`, Rot `#ff978e`). Die dunklen Text-Töne (`--ok-t` …) wären hier
  falsch: sie kämen nach dem Filter mit 3,0:1 bis 4,9:1 an. Der Test rechnet den Filter nach (`umgekehrt()`).
- Das Aufnahme-Zeichen ⏺ im Ruhezustand ist `--rec-symbol` `#d4453b` in beiden Schemata (Symbol, 3:1: 4,38 hell, 3,73 dunkel).
- Die Fehlermeldung beim Laden (`.ladefehler`) nimmt `--bad-t` auf `--u-bg` (4,77:1 hell, 7,39:1 dunkel).
- Die Mikrofon-Ampel hat eigene, kräftigere Töne (`#3fcf6e`, `#f0b429`, `#ff5c4d`, aus `#8a7d6d`), weil sie auf der
  dunklen Kopfleiste steht. Auf den farbigen Leisten der Lagen (3.5) liegt hinter ihr ein dunkler Grund (`--ampel-grund`).

### 3.3 Neue Farben

Erst prüfen, ob eine vorhandene Rolle passt. Wenn nicht: Wert für hell **und** dunkel festlegen, als Variable
anlegen, Kontrast messen (Abschnitt 11), in diese Tabelle eintragen.

### 3.4 Notenbahn (Notenlesetrainer)

Eigene Variablen in `docs/lesen/lesen.css` – die Namen heißen anders als `--band` und `--cursor` der Übungsseite (`--band` heißt im Gesangstrainer
etwas anderes). Das Notenblatt hat dieselben Werte wie `--u-page`/`--u-note`; Schlüssel, Noten, Vorzeichen, Linien und Taktstriche zeichnen nur mit
`currentColor` und sind nie gefärbt (Grundsatz 1; der Test prüft Regeln und Zeichnung). Rückmeldung geben Band, Ziellinie, ▲, ✓ ✗ und Namen.

| Rolle | Variable | hell | dunkel |
|---|---|---|---|
| Blatt (Grund der Bahn und der kleinen Zeilen) | `--lesen-blatt` | `#fff` | `#000` |
| Noten, Linien, Schlüssel, Namen unter den Noten | `--lesen-note` (nur als `currentColor` im SVG) | `#000` | `#fff` |
| Ziellinie und ▲ (Farbe des Wiedergabe-Strichs, voll gedeckt, damit 3:1 messbar ist) | `--lesen-ziel` | `#d96a00` (3,49:1 auf Weiß) | `#ffaa3c` (11,07:1 auf Schwarz) |
| Band der vordersten Note (Farbe des geübten Abschnitts) | `--lesen-band` | `rgba(232,192,122,.22)` | `rgba(232,192,122,.13)` |
| Band bei richtig / falsch | `--lesen-ok`, `--lesen-bad` | `rgba(31,122,61,.30)` · `rgba(179,51,42,.28)` | `rgba(95,211,138,.30)` · `rgba(255,122,110,.30)` |
| ✓, „+14“ und ✗ auf dem Band | `--lesen-ok-ink`, `--lesen-bad-ink` | `#14602f` · `#9a2a22` (≥ 4,5:1 auch auf dem getönten Band) | `#5fd38a` · `#ff7a6e` |

Die Marken der Karte „Meine Noten“ (Stufe 5) nehmen die festen Töne von Abschnitt 3 (`--ok-fest`, `--near-fest`, `--bad-fest`, Weiß `--auf-fest`) und `--muted` für den leeren Ring – nie auf den Noten selbst.

Gesperrte Bereiche sind blass (`--muted`, halb durchsichtig) mit Text darunter – kein 🔒 (das Schloss steht für geschützte Stücke, Abschnitt 8).

### 3.5 Lagenfarben

Die Lagenübungen und der Lagentrainer sehen sonst alle gleich aus. Darum hat jede der vier Lagen, die wir üben, ihre
Farbe (Wunsch des Besitzers, 2026-12-27). Die Werte stehen nur in `docs/lage.css`, sind in **beiden** Schemata gleich
und tragen weiße Schrift (`--auf-lage`).

| Lage | Variable | Farbe | Hover/Fokus der Kachel | Weiß darauf | Pfeil `#e8c07a` | Ampel rot / grau auf `--ampel-grund` |
|---|---|---|---|---|---|---|
| 0. | `--lage-0` (Petrol) | `#0f5257` | `#0b3f43` | 8,88:1 | 5,18:1 | 4,82:1 · 3,66:1 |
| II. | `--lage-2` (Blau) | `#1d4b8f` | `#173c73` | 8,55:1 | 4,99:1 | 4,74:1 · 3,61:1 |
| V. | `--lage-5` (Violett) | `#5a3791` | `#482c75` | 8,79:1 | 5,13:1 | 4,79:1 · 3,64:1 |
| VII. | `--lage-7` (Beere) | `#852456` | `#6a1d45` | 8,81:1 | 5,14:1 | 4,84:1 · 3,68:1 |

Dazu `--hals-linie` (Weiß 55 %: Bundstäbe und Sattel), `--hals-zahl` (Weiß 75 %, auf den vier Farben mindestens 5,5:1)
und `--ampel-grund` (Schwarz 45 %). Ohne den dunklen Grund käme das Rot der Ampel auf den Farben nur auf 2,8:1 und das
Grau auf 2,1:1.

Regeln:

- **Die Lage kommt aus der Kennung:** Heißt eine Stimme oder ein Notenblatt `lage<n>` (in den Lagenstücken `lage0`,
  `lage2`, `lage5`, `lage7`), bekommt die Seite Farbe und Hals der n. Lage. Ein neues Lagenstück muss seine Stimmen so
  nennen. Im Lagentrainer gilt für die Kopfleiste die gewählte Lage, für den Hals die des Griffbretts.
- **Lagenstück mit einem Lernpfad** (alle Stimmen `lage<n>`, 2026-12-28): Auf der Übungsseite bestimmt der gewählte Schritt
  die Lage; Kopfleiste, Hals, Blatt und Griffhilfe wechseln mit. In der Schrittliste steht der Name der Lage als Marke in
  ihrer Farbe (`.lage-marke`), beim freien Üben in der Zeile „Frei üben“ je Lage ein Knopf „0.“ „II.“ „V.“ „VII.“
  (`.frei-lagen`, die gewählte in ihrer Farbe, davor das Wort „Lage“, das quer am Handy entfällt; `aria-label` nennt die Lage).
  Quer am Handy entfällt dort auch „Frei üben ·“ vor dem Bereich, damit „Takt 5–6“ lesbar bleibt.
- **Zähler in „Ton für Ton“** (`.tonzaehler`, 2026-12-28): nur während des Zuhörens, im klebenden Kopf unter der Schrittzeile.
  Vom Spielplatz aus lesbar: die Zahl der falschen Töne groß (3.2rem, am Handy 2.2rem, ab dem ersten Fehler in `--bad-t`),
  daneben „falsche Töne“, rechts „Note n von m“. Am Rechner rechts neben der Randleiste, die sich dabei nicht verschiebt; die
  Notenzeile deckt er nie zu. Tempo und Schleife sind währenddessen ausgegraut (`.randleiste button:disabled`).
- Farbe nie allein: Der Name der Lage und der Hals stehen immer dabei.
- Die übrigen Lagen (I, III, IV, VI, VIII–XII) behalten die braune Leiste und Akzent-Kacheln und bekommen nur den Hals.
  Bei „gemischt“ bleibt die Leiste braun; der Hals im Lagentrainer zeigt die Lage der laufenden Frage.
- Die Noten bleiben schwarz-weiß, auf dem Notenblatt wird nichts gefärbt. Grün, Orange und Rot bleiben der Rückmeldung.

## 4 Schrift

- Familie: `system-ui, -apple-system, "Segoe UI", Roboto, sans-serif` – für alles, auch Knöpfe (`font: inherit`).
  Tasten im Handbuch: `ui-monospace, Menlo, monospace`.
- Grundgröße 1rem (Browser-Standard), Zeilenhöhe 1.45. Fließtext höchstens 74 Zeichen breit (`max-width: 74ch`).

| Stufe | Größe / Gewicht | Verwendung |
|---|---|---|
| Titel Startseite | 2.2rem / 700 (Handy 1.5rem) | `.hero h1` |
| Große Zahl | 2.2rem / 800 (Handy 1.7rem) | Ziel-/Ist-Ton, Punkte der Kritik |
| Seitentitel Handbuch | 1.9rem (Handy 1.55rem) | `.hb main h1` |
| Abschnitt | 1.35rem | `.hb main h2` |
| Unterabschnitt, Kopfleiste | 1.05–1.25rem / 700 | `h3`, `.kopf-titel` (1.1rem, am Handy 1rem) |
| Text | 1rem / 400 | Fließtext, Knöpfe der Tonfolge |
| Neben-/Knopftext | .9–.92rem / 600 | Knöpfe `.klein`, Segmentwahl, Metazeilen |
| Hinweis | .85rem / 400, `--muted` | Hinweise, Diagnose, Leiste |
| Kleine Überschrift | .75–.8rem / 600, GROSS, Sperrung .6px | Abschnitte in Popups, Schrittliste, Kritik |
| Beschriftung unter Symbol | .72rem, `--muted` | Randleiste, Tonfolge |

Regeln: Gewicht 600 für Knöpfe und Hervorhebung, 700 für Überschriften, 800 nur für große Zahlen und das
Einzählen. Keine Kursivschrift für Hervorhebung, kein Unterstreichen außer Links.

## 5 Abstände, Breiten, Raster

- Abstände in Pixeln aus der Reihe **2 · 4 · 6 · 8 · 10 · 12 · 14 · 16 · 18 · 22 · 34**. Innenabstand von
  Karten und Panels 12–14px (Startseite 20–22px, am Handy 14px), Lücke zwischen Knöpfen 8–10px.
- Inhaltsbreite: Startseite 860px, Gesangstrainer 880px, Handbuch 920px; Übungsseite volle Breite.
- Raster: Kacheln `repeat(auto-fill, minmax(140px, 1fr))`, Handbuch-Kapitel `minmax(250px, 1fr)`. Flex mit
  `flex-wrap: wrap` statt fester Spalten; ein leeres `<span class="sp">` schiebt Knöpfe nach rechts.

## 6 Formen und Tiefe

| Radius | Verwendung |
|---|---|
| 3px | Notenblatt-Seite |
| 8px | kleine Knöpfe (`.klein`, `.fertig`), Einträge in Listen, Tonfolge |
| 10px | normale Knöpfe, Eingaben, Segmentwahl, Tabellen, Blase |
| 12px | Kacheln, Randleiste, Kapitel-Kacheln, Kritik, Skizze |
| 14px | Karten (`.song`), Panels (`.wahl`, `.buehne`), Popups |
| 16–20px | Pillen: Hell/Dunkel, Ampel, Handbuch-Navigation |
| 50% | Punkte (Ampel, Nummern `.nr`) |

Schatten sparsam und nur für Ebenen:

- Notenblatt: `0 1px 6px rgba(0,0,0,.18)` (liegt auf dem Grund)
- Kachel: `0 2px 0 rgba(0,0,0,.15)` (drückbar)
- Popup: `0 8px 30px rgba(0,0,0,.25)`; Dialog: `0 10px 40px rgba(0,0,0,.35)`
- Blase: `0 3px 10px rgba(0,0,0,.2)`

Rahmen: 1px `--line`. Aktiv/ausgewählt: Rahmen in Akzent, bei Kacheln der Randleiste zusätzlich innen
`inset 0 0 0 1px`.

## 7 Bausteine

### 7.1 Knöpfe

| Art | Klasse | Aussehen | Wofür |
|---|---|---|---|
| Hauptknopf | `.prim`, `.btn.primary` | Akzent-Fläche, Schrift `--auf-akzent`, 600 | die eine nächste Handlung („Start“, „Noten ansehen“) |
| Knopf | `.btn`, `.knoepfe button` | Rahmen `--line`, Grund transparent/Fläche, 600, `10px 16px` | weitere Handlungen |
| Klein | `button.klein` | wie Knopf, `5px 12px`, .9rem | Schritt-Zeile („nochmal“, „weiter ▶“) |
| Breit | `.pop .breit` | volle Breite, linksbündig | Listen von Handlungen im Popup |
| Pille | `.thema-kopf`, `.hilfe`, `.ampel` | Radius 20px; auf der Kopfleiste transparent mit Rahmen `rgba(255,255,255,.25)` | Umschalter, Hilfe, Zustand |
| Leiste | `.randleiste button` | Symbol 1.35rem über Beschriftung .72rem, 78px breit | Wiedergabe, Aufnahme, Einstellungen |

**Daumengröße** (Leitlinie 3 des Konzepts Layout): Auf Touch-Geräten (`@media (pointer: coarse)`) ist jede antippbare Fläche –
Knöpfe, Links außerhalb von Fließtext, Segmente, Einträge in Popups und Listen, Auswahlfelder, Kästchen samt Beschriftung –
mindestens 44px hoch, und nebeneinanderliegende Knöpfe mit verschiedener Wirkung haben mindestens 8px Abstand (Segmente einer
Wahl, `.seg`, zählen als ein Bedienelement). Jedes Stylesheet hat dafür am Ende einen Block `@media (pointer: coarse)`; die
Kopfleiste nimmt `--kz`. Fließtext-Links im Handbuch sind ausgenommen. Gemessen mit `tools/layout-pruefen.cjs`. Ein Link mitten in
einer kurzen Zeile (Metazeile eines Stücks, „Satz: …“) bekommt nur senkrechten Innenabstand am inline-Element: die Tippfläche wird
44px hoch, keine Zeile verschiebt sich. Im Werkzeug zählt bei der ersten Kachelreihe der Startseite der Platz der Abzeichen-Reihe
mit höchstens 80px nicht mit (sie steht nach E-7 des Konzepts Abzeichen zwischen „Weiter üben“ und Inhaltsangabe). Ebenso
zählt seit 2026-12-28 der Teil „Frühere Jahre“ der Inhaltsangabe mit höchstens 80px nicht mit, bei der ersten Kachelreihe und
bei den zwei Bildschirmhöhen des obersten Stücks: alle Stücke stehen einzeln in der Liste (Entscheidung des Besitzers).

Auf der Startseite ist `.btn.primary` in beiden Schemata Akzent-Fläche mit `--auf-akzent`; die dunkle Regel für `.btn` gilt nur für
`.btn:not(.primary)` (sonst schlüge ihre höhere Spezifität die Fläche; geprüft in `tests/kontrast.test.mjs`).

Zustände: an/aktiv `.an`, aktuell `.akt`, gesperrt `:disabled` mit `opacity: .45`, Aufmerksamkeit `.blink`
(Ring `0 0 0 3px var(--acc2)`). Aufnahme ist der einzige Knopf in Rot (`.rec`); läuft sie, ist er mit `--bad-fest` gefüllt, die Schrift weiß (`--auf-fest`); „fertig“ an ebenso mit `--ok-fest`.

### 7.2 Flächen

- **Karte** (`.song`): Fläche, Rahmen, Radius 14px, Innenabstand 20/22px – ein Thema je Karte.
- **Panel** (`.wahl`, `.buehne`, `.schrittzeile`): wie Karte, kompakter (12–14px); Schritt-Zeile ohne Radius, nur
  Linie unten.
- **Kachel** (`.tile`): Akzent-Fläche, Emoji 1.9rem (Handy 1.5rem), Name fett, Zusatz klein (volle Deckkraft); Hover/Fokus 2px höher, hell dunkler
  (`#9a5416`, Weiß darauf 5,75:1), dunkel heller (`#d98a45`, `#1a120b` darauf 6,76:1); Fortschritt als Pille `.stand`
  darunter – hell dunkel unterlegt `rgba(0,0,0,.18)` (Weiß darauf 6,78:1), dunkel hell aufgehellt `rgba(255,255,255,.22)`
  (7,15:1).
  Kacheln der Lagenübungen (`.tile[data-lage]`) haben statt der Akzent-Fläche die Lagenfarbe (3.5) und statt des Emoji
  den kleinen Hals ohne Zahlen (7.8); die Stand-Pille ist dort in beiden Schemata `rgba(0,0,0,.18)`.
  Ein **Lagenstück** hat **eine** Kachel (`.tile[data-lagen="0 2 5 7"]`, drei Spalten breit, am Handy die ganze Zeile) in der
  Akzent-Fläche: statt des Emoji je Lage ein Feld (`.lagen-feld`) in der Lagenfarbe mit kleinem Hals und darunter dem Namen
  der Lage (Farbe nie allein), getrennt durch `--hals-linie`; darunter „Gitarre“ und „0., II., V. und VII. Lage“.
- **Stück-Block** der Startseite (`<section class="song" data-song data-kurztitel>`): Karte mit Titel `h2`, einer Metazeile
  `.meta`, den Kacheln `.tiles` und den Noten in zwei Bereichen mit kleiner grauer Zwischenzeile `h4.noten-art`: „Im Browser“
  (`.links.blaetter`, jedes Blatt ein gleichrangiger Knopf `.btn`, kein Hauptknopf – am Handy zwei Spalten, Text mittig und
  ausgewogen umbrochen) und „Zum Ausdrucken“ (`.links.druck`: Knopf „🖨️ PDF, n Seiten“, gleich daneben offen die Seitenliste
  `ul.pages`, jeder Eintrag beisammen, umgebrochen nur nach „·“; am Handy unter dem Knopf). Je Stück derselbe Aufbau,
  nur Kennung, Texte und Kacheln wechseln (`tests/startseite.test.mjs` nennt ihn; `tools/lied.py` schreibt die Blöcke aus `docs/songs/index.json`, frühere Jahre stehen in `details.pdf-liste.fruehere` unter „Frühere Jahre“). Die Kacheln stehen am Handy in zwei Spalten
  (E-10), Raster `repeat(2, 1fr)`, Lücke 8px, Höhe ca. 90px (mit Stand-Pille ca. 105px); die Knöpfe nehmen dort die volle Breite.
- **Film-Block** (`.filmkarte`, Startseite): eine Karte mit dem Vorschaubild `film/vorschau-quer.jpg` (16:9, Ecken 9px)
  links, rechts Titel „Drei Tipps genügen“, eine gedämpfte Zeile und die Checkbox „Nicht mehr anzeigen“ (Zeile 44px hoch,
  Häkchen 20px in Akzent). Über dem Bild ein Play-Zeichen als SVG (30 % der Bildbreite, dunkler Kreis, weißer Rand und
  weißes Dreieck – in beiden Schemata gleich, weil das Bild hell ist), zwischen den Figuren, kein Gesicht verdeckt. Ein
  einziger Link (Titel samt Zeile), seine Fläche deckt die ganze Karte, die Checkbox liegt darüber; Fokus mit Rahmen um die
  Karte. Kein Hauptknopf. Bild 240px breit, am Handy 42 % der Karte. Ohne Skript versteckt; weg nur durch die Checkbox
  (`vk.film` = `aus`, `docs/js/film.js`) und erst beim nächsten Laden bzw. Zurückkommen, solange sie angekreuzt ist, steht
  darunter „Ab dem nächsten Mal weg – der Film bleibt unter 🔧 Werkzeuge.“ Er darf die erste Kachelreihe am Handy aus dem
  ersten Bild schieben (Konzept Einführungsfilm, E-4, E-10, geändert 2026-12-23); `tools/layout-pruefen.cjs` rechnet dafür
  seine Höhe heraus, höchstens 135px.
- **Startseite, Aufbau**: Titel → „Weiter üben“ (nur nach dem ersten Üben) → Film-Block → Abzeichen-Reihe → Inhaltsangabe → Gruppen. Die Inhaltsangabe
  (`nav.inhalt`) hat drei Kästchen nebeneinander, auch am Handy: Rand oben 4px in der Farbe der Gruppe, Titel als kleine
  Großbuchstaben (keine Tippfläche), darunter die Einträge als Sprunglinks (auf Touch 44px hoch); die Stücke trägt das Skript
  aus den Stück-Blöcken ein (`docs/js/inhalt.js`): zuerst die dieses Jahres mit Kurztitel; gibt es frühere, darunter die
  kleine Zwischenüberschrift „Frühere Jahre“ (`.inh-unter`: gedämpft, feine Linie darüber, keine Tippfläche) und je Stück
  „Kurztitel (Jahr)“. Ein Sprungziel in „Frühere Jahre“ klappt den Aufklapper selbst auf. Unter „Werkzeuge“ stehen auch „Einführungsfilm“ und „Hilfe“ (Handbuch). Am Handy richten sich
  die Spalten nach dem Inhalt, lange Wörter haben weiche Trennstellen (`&shy;`). Jede Gruppe (`div.gruppe.gr-…` mit `h2.gruppe-titel`, Linie bis zum Rand) hält ihre Karten; jede
  Karte darin hat links 5px Rand in der Gruppenfarbe. Reihenfolge: Stücke, Trainer (Gesangstrainer, Lagentrainer, Notenlesetrainer), Werkzeuge
  (Stimmgerät, „Welche Stimmlage habe ich?“, Einstellungen). Ein kleines Werkzeug ohne Auswahl ist eine **kompakte Karte** (`.song.kompakt`):
  Titel 1.1rem und Metazeile links, rechts ein schlichter Knopf `.btn` mit Rahmen und Schrift in der Gruppenfarbe (kein Hauptknopf).
- **Schüttelei-Karte** (Übungsseite, `.page.html iframe`): die erzeugte Bildkarte im Rahmen. Der Rahmen hat A4-Verhältnis als
  Untergrenze und wird so hoch wie die Karte (`karteEinpassen` in `viewer.js`): in ihm wird nie gescrollt, nur die Seite. Am Handy
  (unter 700px Fensterbreite) heißt die Vorgabe-Größe „ganze Breite“, + vergrößert von dort (dann darf man seitlich wischen);
  schmaler als der Bildschirm wird die Karte nie, auch nicht mit einer kleiner gemerkten Größe (sie gilt für alle Blätter, die
  Lochzeile folgt ihr). Ist der Rahmen schmaler als 590px, gilt
  darin ein eigener Stil (`KARTE_SCHMAL_CSS`, Größen in Anteilen der Rahmenbreite): jede Liedzeile bleibt eine Zeile; bei 360px
  Handybreite sind betonte Silben 16,7px, unbetonte 12,8px, Fuß- und Hinweistext 12,4px groß (Untergrenzen 16/12/12px). Die Eier
  werden kleiner (21×28px). **Bewusste Ausnahme von der Daumengröße (7.1):** die Ei-Zellen sind am Handy 21–23px breit mit rund
  3px Abstand statt 8px, weil jede Liedzeile eine Zeile bleibt; dafür ist die ganze Zelle samt Silbe Tippfläche und mindestens
  44px hoch. Die Karte selbst und ihr PDF bleiben, wie sie sind.
- **Weiter üben** (`.weiter`): Karte über den Stücken mit 2px Rahmen in Akzent, Text „Stimme · Stück · Stand“ (600) und dem
  großen Hauptknopf `.btn.primary.gross` (52px hoch; am Handy volle Breite). Sie ist ohne Skript versteckt (`hidden`) und erscheint
  nur, wenn `vk.zuletzt` ein Stück und eine Stimme nennt, die es auf der Seite gibt.
- **Popup** (`.pop`): fest positioniert, höchstens 340px breit, Überschriften als kleine Großbuchstaben; Einträge, Kästchen,
  Schieber und Auswahl auf Touch-Geräten 44px hoch.
- **Dialog** (Mikro-Check): `<dialog>` mit abgedunkeltem Hintergrund; Knöpfe auf Touch-Geräten 44px hoch.
- **Tipp** (`.tipp`): Fläche mit 4px-Akzentrand links; Warnung (`.tipp.warn`) mit Rot.

**Gesangstrainer, Aufbau** (Konzept Layout 4.4, E-1, E-7): von oben `.wahl` (ein `<details>`, **immer** eingeklappt; die
Kopfzeile `summary` zeigt die Wahl – „Zufall · Alt · ganzer Umfang · Sprünge klein“, „Sequenz · Alt · Name der Sequenz“,
„Lied · Stille Nacht · Sopran · Teil“, „Frei singen“ – und rechts „ändern ▾“/„▴“ in Akzent; höchstens zwei Zeilen, der
ganze Text im Tooltip), dann `.buehne`: Anzeige Ziel/Ist, Knöpfe (Start, Ton nochmal, nächster Ton), Tonfolge (Sequenz, Lied),
Kurve, Haltebalken, Rückmeldung in Worten, Kritik. Aufgeklappt stehen Genauigkeit und Kammerton zuunterst. Am Handy
hochkant (`max-width: 760px`) füllt `main` den Bildschirm unter der Kopfleiste, die Kurve nimmt die Resthöhe (260–440px) –
Anzeige, Knöpfe und ganze Kurve stehen ohne Scrollen im Bild; „So funktioniert's“ liegt im Fuß darunter und zählt nicht
mit. „Start“ steht dort über die volle Breite, die beiden anderen Knöpfe nebeneinander darunter.

**Griffbrett** (Lagentrainer, `docs/lagen/`, Baustein `.griffbrett`): SVG, hohes e oben, Sattel links (dick, in `--nut`), Saiten in `--saite` (1 bis 3,2px), Bundstäbchen in `--bund`, blasse Punkteinlagen in `--einlage`; Saiten links als „3 · G“, die Bundnummer vom Sattel unter jedem Bund. Jede Stelle ist eine Tippfläche von 44 bis 56px Höhe (`tabindex`, `role="button"`); die Stellen eines Griffbretts zählen für die Messung als ein Bedienelement wie `.seg`. Markierungen sind Kreise mit dem Tonnamen und weißem Ring: Frage „?“ in Akzent, richtig `--ok-fest` mit ✓, falsch `--bad-fest` mit ✗, Antwort bei „Benennen“ `--near-fest`, „Zeig’s mir“ gestrichelter Ring in `--ok-fest` – nie nur Farbe. Die Farben stehen nur als Variablen in `lagen.css` (auf der Übungsseite mit denselben Werten in `viewer/lagenhilfe.css`, `tests/griffhilfe.test.mjs`); das SVG liest sie nicht im Skript, Hell/Dunkel wechselt ohne Neuzeichnen.

**Lagen-Kacheln** (Lagentrainer, Ansicht „Lagen“): Die Kacheln der 0., II., V. und VII. Lage haben oben ein Band in der
Lagenfarbe (`.k-farbe`) mit Name, Bünden und einem schmalen Hals bis Bund 15; Stand, Balken und Sterne stehen darunter
auf der Fläche der Kachel und bleiben lesbar.

**Notenbahn** (Notenlesetrainer, `docs/lesen/`, Baustein `.bahn`): ein SVG, das `lesen/zeile.js` als Text zeichnet – dieselbe Funktion für die Bahn, die kleinen Zeilen der
Merkhilfe und des Ergebnisses. Blatt `--lesen-blatt` mit 1px Rand `--line`, fünf Linien und links der gewählte Schlüssel (Violinschlüssel auf der G-Linie, Bassschlüssel auf der f-Linie), die **Ziellinie** (`--lesen-ziel`) gleich dahinter, die
Noten als ganze Noten im Abstand eines Takts, die Bahn überall **vier Takte** lang (am Rechner größer gezeichnet, nicht länger); ihre Höhe richtet sich nach dem Bereich
(Platz für Hilfslinien) und bleibt in der Runde gleich. Die vorderste Note trägt das **Band** und ein ▲ darunter; richtig: Band blitzt grün mit ✓ und „+14“, die Note hüpft
und verschwindet; falsch: Band rot mit ✗, ihr Name unter der Note, der richtige Antwortknopf grün mit ✓ (nie nur Farbe). Die Antworten sind ein Raster aus 7 Spalten, Knöpfe
mindestens 40px breit und 44px hoch, 8px Luft, in **drei Reihen** (Kreuz oben, Stammtöne Mitte, B unten; jede Spalte ein Stammton, leere Plätze bleiben leer – so liegt jeder Knopf in jedem Set an derselben Stelle);
ein Set zeigt nur seine Reihen. Die Zeichen ♯ und ♭ stehen nur auf den Knöpfen der Einstellung „Vorzeichen“ (Text, keine Notenzeichen); quer liegt die Bahn links, Leiste, Zeitbonus und Antworten rechts. Bewegung nur als `transform`; bei „Bewegung reduzieren“
rücken die Noten in Viertel-Takt-Schritten und hüpfen nicht. **Challenge:** Die Bahn ist um eine Reihe höher, in der links die **Tempoangabe** steht („Adagio · 20/min“, fett und kursiv in `currentColor`, wie im Notenblatt; beim
Wechsel kurz „accel.“ dahinter, am Ende größer „Fine.“) – ✓ und ✗ der Noten sitzen darunter und stoßen nie daran; in der **Pause** deckt ein Knopf in der Farbe des Blatts die ganze Bahn zu („Pause – weiter mit ▶“); am Ende steht darunter
die Zahl der Noten statt der Antworten. Keine neue Farbe.

**Karte „Meine Noten“** (Notenlesetrainer, Baustein `.karte`, eigene Ansicht mit Knopf im Startbild neben der Challenge): alle 52 Noten des gewählten Schlüssels in drei Zeilen (ohne Vorzeichen 22, mit Kreuz 15, mit B 15, je von c bis c''' bzw. im Bass von C bis c''), je Zeile ein Blatt `--lesen-blatt` mit Rand `--line` und ihrem Namen darüber; die Noten sind dieselben Zeichen wie auf der Bahn, **nur `currentColor`, nie gefärbt**, der Stand steht ausschließlich in den **Marken darunter**: eine Scheibe mit Zeichen, nie nur Farbe – ✓ sitzt (`--ok-fest`), ~ geht (`--near-fest`, etwas kleiner), ! unsicher (`--bad-fest`), jeweils Weiß (`--auf-fest`) darauf, in beiden Schemata gleich; „noch nie gefragt“ ein leerer Ring (`--muted`). Darunter die Legende (ein Zeichen, ein Wort). Hochkant bricht eine Zeile in zwei um (c bis h', c'' bis c''' bzw. C bis h, c' bis c''), wenn eine Note schmaler als 20px würde; bleibt Höhe übrig, stehen alle drei Gruppen in zwei Zeilen im selben Maßstab (Entscheidung nach der freien Höhe: die Fassung mit der größeren kleinsten Note gewinnt); quer nicht (die Höhe ist knapp): links eine schmale Spalte mit „← Zurück“, Titel, Zahl und Legende, rechts die drei Zeilen mit der Beschriftung in Kurzform davor; die Marken sind mindestens 14px groß. Die Noten haben dieselben Abstände wie auf den kleinen Zeilen (`zeilenMitten`: Luft vor Kreuz und B, getrennte Hilfslinien); ihr Titel nennt die Note ausgeschrieben („Cis eingestrichen: sitzt“). Die Größe setzt die Seite so, dass alles ohne Scrollen ins Bild passt. Keine neue Farbe.

### 7.3 Kopfleiste

Dunkle Leiste (`--kopf-bg`, `kopf.css`) auf **jeder** Seite – Startseite, Übung, Gesangstrainer, Handbuch (E-8); die
Startseite behält ihren großen Titel als Überschrift darunter. Übung und Gesang kleben oben, Startseite und Handbuch nicht.
Reihenfolge links nach rechts:

1. **← zurück** (Akzent hell, `.zur`) – auf der Startseite entfällt er;
2. **Titel in einer Zeile** (`.kopf-titel`): der Name („Sopran“, „Gesangstrainer“, „Handbuch“), ab 600px Breite daneben klein
   (`<small>`, .8rem, 75 % Deckkraft) das Stück bzw. der Untertitel; am Handy steht es nur im Tooltip (`title`) und für Vorleser.
   Ein zu langer Name wird mit „…“ gekürzt, nie umgebrochen;
   Ist der Rechner ausgelastet (Übung und Gesang, `.last-hinweis`), steht dort klein in Akzent hell „Rechner ausgelastet“ – ab 600px
   anstelle des Untertitels, am Handy und quer unter dem Namen (bei Bedarf zweizeilig); die Leiste bleibt gleich hoch;
3. **?** (`.hilfe`): öffnet das passende Handbuch-Kapitel in neuem Tab – Übung `ueben.html`, Gesang `gesang.html`, Startseite
   der Überblick; im Handbuch selbst entfällt es;
4. **Hell/Dunkel** (`.thema-kopf`): am Rechner mit Wort, am Handy nur ☾/☀;
5. **Mikrofon-Ampel** (`.ampel`): Punkt und 🎙; im Gesangstrainer ab 600px mit Wort, am Handy nur bei „stumm?“/„Mikrofon weg“;
6. **fertig** (`.fertig`, nur Übung mit Stimme).

Alle Flächen sind auf Touch-Geräten 44px hoch (`--kz`), Abstand 8px, Leiste 56px hoch. Fokus: 2px Ring in `--kopf-akz`.
Auf der Übungsseite quer (Höhe unter 500px, Breite ab 600px) steht der Lernpfad in derselben Zeile: `← Name · Schritt n von m ▾ ★★☆ … weiter ▶ ? ☾ 🎙 fertig`,
50px hoch (3px Rand um die 44px-Flächen); „weiter“ und „nochmal“ in der Leiste sind Umriss-Knöpfe in `--kopf-ink`, „weiter ▶“ bleibt der Akzent-Knopf.

**In einer Lage** (Übungsseite einer Stimme oder eines Blatts `lage<n>`, Lagentrainer) ist die ganze Kopfleiste samt
Schritt-Zeile bzw. Umrandung in der Lagenfarbe (`data-lage`, 3.5). Auf der Übungsseite liegt direkt darunter über die volle
Breite der Hals (7.8) und klebt mit der Leiste oben; beim Notenblatt ohne Stimme steht der Name der Lage als Titel. Im
Lagentrainer steht der Hals dagegen in der Karte direkt über dem Griffbrett (7.8).

### 7.4 Rückmeldung am Notenblatt

- **Streifen** über jeder Notenzeile (Canvas, `streifen.js`): je Note gefärbt, Zeichen darunter. Vor der ersten Aufnahme einer
  Zeile zeichnet er nichts (keine graue Grundlinie), der Platz darüber bleibt frei. Seine Tippfläche ist mindestens 44px hoch
  (unsichtbares Polster am Canvas, `tippPolster`), die Zeichnung bleibt gleich.
- **Blase** (`.blase`): Hinweis an der Stelle, Rahmen 2px in der Stufenfarbe, Spitze nach unten.
- **Wiedergabe-Strich** (`.cursor`): 3px orange mit weichem Ring.
- **Band** (`.band`): der geübte Abschnitt, hinterlegt.
- **Einzählen**: Zahl 7rem/800 in Akzent hell mitten über dem Blatt.

### 7.5 Text-Bausteine im Handbuch

`.k` (Knopf im Text, `.k.voll` für Hauptknopf), `kbd` (Taste), `.nr` (runde Nummer zur Skizze), `.stern`,
`.ok`/`.near`/`.bad` (Text-Farben), Tabellen in `.tab` (auf dem Handy als Karten, Spaltennamen aus `data-l`).

### 7.6 Hinweis beim Fußpedal

Jeder Pedaldruck (Konzept [`konzept/offen/pedal.md`](konzept/offen/pedal.md), Belegung in `docs/js/pedal.js`) zeigt zweierlei:

- **Knopf leuchtet** (`.pedal-an`, 450 ms): Ring 3px in Akzent (`--u-acc` bzw. `--acc`, Grafik 3:1 auf den Flächen der Knöpfe, im Kontrast-Test), in der Kopfleiste in `--kopf-akz`; der Gesangstrainer legt einen Ring in der Fläche (`--panel`) davor, weil „Start“ selbst Akzent-Fläche ist.
- **Hinweis** (`.pedal-hinweis`, 1 s): kleine Pille unten in der Mitte, Fläche, Schrift und Rand wie die Kopfleiste (`--kopf-bg`, `--kopf-ink`, Rand 2px `--kopf-akz`), Symbol aus der Tabelle in Abschnitt 8 und das Wort („⏮ zurück“, „↻ Neustart“, „▶ Start“, „■ Stopp“, „⏭ weiter“, „✓ fertig“, „☐ nicht fertig“, im Gesangstrainer „🔊 Ton nochmal“), 1.15rem fett. Geht eine Aktion gerade nicht, ist das Wort durchgestrichen und „– geht gerade nicht“ steht dabei – nie nur Farbe. Der Hinweis fängt keine Klicks (`pointer-events: none`), liegt über der festen Leiste unten der Übungsseite (`--pedal-unten`) und verdeckt dort nicht die Leiste; er ist ein Element mit `role="status"`, damit Vorleser ihn lesen.

### 7.7 Medaille und Sprechblase

Abzeichen (Konzept [`konzept/erledigt/abzeichen.md`](konzept/erledigt/abzeichen.md), Abschnitt 5; Stylesheet `docs/medaille.css`, gezeichnet von `docs/js/medaille.js`):

- **Medaille** (`.medaille`): rund, 44px, Motiv als Emoji in der Mitte, Ring 4px in der Farbe des Rangs und 1 bis 3 Punkte oben im Ring (Bronze 1, Silber 2, Gold 3; der Rang steht nie nur in der Farbe), ein Zeichen unten rechts, offen grau und gestrichelt (2px), „neu“ als Pille und Akzent-Umriss. Zeichen, Punkte und „neu“ sind Geschwister des Knopfs im `span.mw`, nicht seine Kinder.
- **Rangfarben** (Grafik, 3:1 auf den Flächen, in `tests/abzeichen.test.mjs`): hell Bronze `#b0703a`, Silber `#6f7b88`, Gold `#94741a`; dunkel `#d08a4e`, `#b6c0cb`, `#e6c24a` (Variablen `--rang-bronze|silber|gold`, offen `--medaille-offen`).
- **Sprechblase** (`.blase`): gehört zur Medaille (Kind von `.mw`), öffnet mit Maus, Antippen und Tastaturfokus, immer nur eine; Rand in Rangfarbe, Spitze zur Medaille, kippt nach oben und weicht dem Rand aus (`--dx`); der Link darin hat auf Touch 44px.
- Reihe und Raster: `.abz-reihe` (Startseite), `.abz-raster`/`.abz-feld` (Seite „Abzeichen“, Ansicht im Lagentrainer): unter der Medaille Name und Rang mit Datum bzw. Fortschritt.
- Stücke (Stufe 2): je Stück ein Block (`.abz-unter-gruppe` mit `h3` und „n von m“) in der Gruppe „Stücke <Jahr>“; „Frühere Jahre“ ist ein `<details class="abz-gruppe abz-frueher">`, eingeklappt, Pfeil ▸/▾ vor der Überschrift. Meldung auf der Übungsseite: die Schrittzeile, nach einer Aufnahme `p.abz-meldung` in der Zusammenfassung mit dem Link „alle Abzeichen ›“.
- Notenlesetrainer (Stufe 4): je Set eine Medaille 👀, das Zeichen unten rechts aus Vorzeichen und Bereich (♯ ♭ ♯♭ oder nichts, dazu nichts ↑ ↓ ↕); die Medaillen im Bassschlüssel tragen davor im selben Schildchen einen kleinen Bassschlüssel (`.m-bass`, SVG-Pfad aus `notenzeichen.js`, 12px hoch, schwarz bzw. weiß), Violin-Medaillen nichts Zusätzliches. Auf der Seite „Abzeichen“ je Schlüssel ein Raster mit Beschriftung (`table.abz-lesen`, Zeilen Vorzeichen, Spalten Bereich; gesperrte Sets sind leere Felder, E-4). Im Trainer: die **Übersicht der Sets** (`details.uebersicht`, `table.ue-tab`) im Startbild – je Feld ein Knopf (`.ue-feld`, mindestens 44px hoch, 8px Luft) mit der Medaille nur als Bild (`medailleEl(m, { bild: true })`: ein Knopf darf keinen Knopf enthalten) und dem Bestwert der Challenge darunter; das gewählte Feld ist in Akzent umrandet, gesperrte sind blass mit gestrichelter leerer Scheibe (nie 🔒). Die Medaille des Sets steht im Startbild und am Ende der Runde links neben dem Text (`.medaille-platz`, Platz für das Zeichen, das aus ihr ragt), mit Sprechblase. Hochkant stehen Übersicht und Merkhilfe zugeklappt nebeneinander in einer Zeile (nur der Pfeil), quer Einstellungen, Übersicht und Merkhilfe in drei Spalten; aufgeklappt nimmt die Übersicht die ganze Breite (die Seite darf dann scrollen).

### 7.8 Hals

Ein liegender Gitarrenhals als schmaler Streifen (`.hals`, `docs/lage.css`, gezeichnet von `docs/js/hals.js`): links Bund 0
(die leere Saite), dann der dicke Sattel und die Bundstäbe. Die Bünde der Lage sind hell gefüllt (0. Lage: 0–4, sonst n
bis n+3, wie in `griffbrett.js`). Er ist Beiwerk (`aria-hidden`): Die Lage steht immer auch als Text da.

| Wo | Höhe | Bünde | Zahlen |
|---|---|---|---|
| Unter der Kopfleiste der Übungsseite | 18px (quer 12px) | 0–12 | die der Lage, sonst 3, 5, 7, 9, 12 |
| Lagentrainer, direkt über dem Griffbrett | 18px (Rechner ab 1000px Höhe 22px, kleines iPhone 14px, quer 12px) | 0–15 (reicht bis zur XII. Lage) | ebenso |
| Kachel der Startseite | 12px, 100px breit | 0–12 | keine |
| Kachel in der Ansicht „Lagen“ | 8px (kleines iPhone 6px) | 0–15 | keine |

**Im Lagentrainer** (`.brett-hals`) ist der Hals so breit wie die Saiten des Griffbretts darunter (ohne die Spalte der
Saitennamen) und steht in ihrer Flucht. Darunter die **Lupe** (`.lupe`): zwei 2px-Linien und eine zarte Fläche in der
Lagenfarbe (ohne Farbe: das Braun der Leiste; dunkel aufgehellt) vom linken und rechten Rand der hellen Bünde zu den Rändern
des Griffbretts. Der Hals zeigt immer die Lage des Griffbretts, auch bei „gemischt“, und nie die gefragte Stelle; ohne
Griffbrett („gemischt“ vor und nach der Runde) gibt es ihn nicht. Er lässt sich nicht antippen.

**Höhen:** Die Seite darf durch Hals und Lupe nicht länger werden. Die Lupe ragt 6px in den freien Rand über dem Brett und ist
im Grundfall genau 6px hoch – beide kosten dann so viel wie der Hals allein. Höher nur, wo Platz ist:

| Bild | Hals | Lupe |
|---|---|---|
| Grundfall, auch am Handy hochkant | 18px (kleines iPhone 14px, quer 12px) | 6px |
| Rechner ab 701px Höhe (ab 761px Breite) | 18px | 14px; die 8px kommen aus den Abständen über der Bühne (`.wrap` oben 10px, Bühne 6px; mit Merkhilfe darüber: Merkhilfe und Bühne je 4px) |
| Rechner ab 1000px Höhe (ab 761px Breite) | 22px | 22px |

**Quer am Handy** (Höhe unter 500px, Breite ab 600px) hat die Kopfleiste hier und auf der Übungsseite keinen Innenabstand oben
und unten, die 44px-Flächen bleiben. Im Lagentrainer sind die 12px der Platz für den Hals über dem Griffbrett – Kreis und
Antworten behalten ihren Platz auch bei 800×360. Auf der Übungsseite sind Leiste und Hals 56px statt 50px; zusammen mit der
Leiste unten gemessen **105px**. Das ist die bewusste Ausnahme von der 100px-Regel (Abschnitt 10): Der Hals bleibt auch quer im Bild.

### 7.9 Zeile der Lagenübungen

Nur auf der Übungsseite einer Stimme `lage<n>` (auch im Lernpfad über alle Lagen, dort für die Lage des Schritts; beim
Wechsel wird nur die Griffhilfe ersetzt, aufgeklappt bleibt aufgeklappt): eine schmale Zeile (`.lagenhilfe`) unter der Schritt-Zeile, sie klebt mit dem
Kopfbereich oben. Zugeklappt kostet sie eine Zeile (44px-Flächen).

- **Griffhilfe** (`.merkhilfe.griffhilfe`): Aussehen und Bedienung wie die Merkhilfe im Lagentrainer (`lagen/merkhilfe.css`),
  zugeklappt beim Öffnen. Inhalt: „Das Griffbrett der II. Lage“, das Griffbrett (7.2, nur die Töne des Lieds als kräftige
  Markierungen; eine Streckung über die Lage hinaus bekommt eine Spalte mehr), darunter bzw. daneben die Tabelle mit den Zeilen Ton,
  Saite, Bund, Finger und der Satz zu Saiten und Fingern wie im PDF. Die Höhe ist begrenzt (innen scrollen), damit die aktuelle
  Notenzeile darunter zu sehen bleibt; quer am Handy ohne Überschrift, die Saiten enger (22px).
- **Gehörter Ton** (`.gehoert`): Schalter „👂 Gehörter Ton“ (`aria-pressed`; an: Rahmen in Akzent), daneben der Ton groß und fett
  (2,75rem, quer 2,3rem), verklungen mit 55 % Deckkraft, vor dem ersten Ton „–“. Ohne offenes Mikrofon steht statt des Tons der
  Knopf „🎙 Mikrofon einschalten“. Nie richtig/falsch-Farben. Schmal und zugeklappt steht alles in einer Zeile (ohne das Wort
  „zeigen“); quer mit offener Griffhilfe steht der Ton unter dem Schalter, der Knopf heißt dort kurz „🎙 an“ (voller Text als
  `aria-label`).

## 8 Symbole

Emoji und Unicode-Zeichen, kein Icon-Font, kein SVG-Satz. Symbole sind `aria-hidden` oder stehen neben einem Wort.
Feste Zuordnung – nicht umdeuten:

| Zeichen | Bedeutung |
|---|---|
| ⏺ | Aufnehmen |
| ▶ | Abspielen; „weiter ▶“ |
| ■ | Stopp (Aufnahme-Knopf, Hinweis beim Fußpedal) |
| ⏮ / ⏭ | zurück / weiter (nur im Hinweis beim Fußpedal) |
| 🔊 | Ton anhören („Ton nochmal“) |
| ☐ | nicht fertig (Hinweis beim Fußpedal) |
| 🐢 | Tempo |
| ↻ | Schleife |
| ♫ | Spuren |
| 🎚 | Stimmen/Lautstärke |
| ⋯ | Mehr |
| 🎙 | Mikrofon (Ampel) |
| 👂 | Gehörter Ton (Lagenübungen, 7.9) |
| 💡 | Merkhilfe (Lagentrainer), Griffhilfe (Lagenübungen) |
| ← | zurück |
| ☾ / ☀ | Dunkel / Hell |
| ★ ☆ | Sterne (0–3) |
| ✓ / ✗ | getroffen / falsch |
| 🎤 🎸 🪕 🎹 🥚 | Gesang, Gitarre/E-Bass, Ukulele, Klavier, Schüttelei (bei den Lagenübungen steht statt 🎸 der Hals, 7.8) |
| 🎵 📄 📖 | Üben, Noten, Handbuch |
| 👀 | Notenlesetrainer (Block auf der Startseite; Motiv seiner Medaillen) |
| 🏅 | Abzeichen; Meldung „Neues Abzeichen“; „Übersicht der Sets“ im Notenlesetrainer |
| 🎼 📏 🎚 | Motive der Medaillen „Sequenzen“, „Stimmlage“, „Gestimmt“ (Gitarre, E-Bass 🎸 und Ukulele 🪕 in den Lagen-Medaillen); die Stücke tragen ihr eigenes Motiv (⭐ Stille Nacht, 🔁 Canon in D; `abzeichen` in `lied.toml`), dazu 🎶 für „Lied gesungen“ |

## 9 Hell und dunkel

- Dunkel ist **nicht** einfach umgekehrt: Flächen werden dunkelbraun (`#15110d`, `#241d17`), nicht grau; Schrift
  warmweiß `#f1e8da`; Akzent und Rückmeldefarben heller und gesättigter, damit sie auf dunklem Grund tragen.
- Notenblatt dunkel rein weiß auf rein schwarz (bester Kontrast beim Lesen auf Abstand).
- Feste Weiß-Werte (`#fff`, `background: #fff`) nur dort, wo das Schema es verlangt (Blatt hell); Schrift auf Akzent
  ist `--auf-akzent`, sonst die Variable. Bei `.btn` setzt `style.css` dunkel eigens `background: var(--card)`, aber nur für `.btn:not(.primary)`.
- Prüfen: Bildschirmfotos hell und dunkel (`--force-dark-mode`), Handy 390×844 – nach Skill `seite-ansehen`.

## 10 Bildschirmgrößen

| Grenze | Wirkung |
|---|---|
| `max-width: 760px` oder `max-height: 500px` | Übungsseite: Randleiste wird Leiste unten (`env(safe-area-inset-bottom)` beachten), Hinweis in der Schritt-Zeile entfällt |
| `max-height: 500px` | Handy quer: Kopf und Schritt-Zeile schmaler; Hell/Dunkel nur als Symbol |
| `max-height: 500px` und `min-width: 600px` | Übungsseite quer: Kopfleiste und Schritt-Zeile sind **eine** Zeile (Raster auf `.kopfbereich`, `display: contents` für Kopf, Schrittzeile, Lernpfad; Name des Schritts schrumpft mit „…“), Leiste unten; Kopf und Leiste zusammen unter 100px (Konzept Layout, Stufe 3). **Ausnahme Lagenübungen:** Dort bleibt der Hals samt Bundnummern im Bild, Kopf (44px), Hals (12px) und Leiste (49px) sind gemessen 105px (7.8) |
| `max-width: 699px` | Übungsseite: Lochzeile in der schmalen Fassung, Schüttelei-Karte auf ganze Breite |
| `max-width: 590px` im Rahmen der Schüttelei-Karte | schmaler Stil der Karte (7.2) |
| `max-width: 599px` | Kopfleiste: Titel nur der Name, Hell/Dunkel nur Symbol, Ampel ohne Wort |
| `pointer: coarse` | Touch: Bedienflächen 44px, Abstände 8px (Konzept Layout, Leitlinie 3) |
| `max-width: 600px` | Handbuch: Tabellen als Karten, kleinere Titel |
| `max-width: 760px` | Gesangstrainer: Seite füllt den Bildschirm, Kurve nimmt die Resthöhe, „Start“ volle Breite |
| `max-width: 560px` | Gesangstrainer: große Zahlen 1.7rem, Felder volle Breite |
| `max-width: 380px` | Gesangstrainer: Wahl-Zeile .86rem, damit sie in zwei Zeilen bleibt |

Regeln: Bedienflächen auf Touch-Geräten mindestens 44px hoch, am Rechner mindestens 38px (Kopfleiste) bzw. 40px (Randleiste, Knöpfe 10px Innenabstand);
die Leiste unten hat sieben Knöpfe mit 8px Abstand (je 48px breit bei 390px); lange Beschriftungen brechen an weichen Trennstellen (`&shy;`) in zwei Zeilen um, die Symbole stehen oben in einer Linie, unten genug Platz unter dem
Blatt für die feste Leiste (`padding-bottom: 90px`). Tabellen und Tonfolgen scrollen waagrecht, statt zu quetschen.
Neue Grenzen nur, wenn keine vorhandene passt.

## 11 Zugänglichkeit

- Kontrast nach WCAG 2.2 AA: Fließtext ≥ 4,5:1, große/fette Schrift ab 18,7px fett und Grafik ≥ 3:1.
  Messwerte des Bestands in Abschnitt 13. `tests/kontrast.test.mjs` prüft die Paare aus den Stylesheets (Liste `PAARE`
  im Test; neue Farbpaare dort eintragen).
- Jeder Knopf ohne Text hat `title` und `aria-label`; versteckter Text mit `.sr`. Was am Handy nur als Symbol erscheint
  („?“, ☾/☀, 🎙), behält seinen Namen für Vorleser; der Titel der Kopfleiste trägt Stück und Untertitel im `title`.
- Touch: jede antippbare Fläche 44px hoch (Abschnitt 7.1), gemessen mit `tools/layout-pruefen.cjs`.
- Fokus sichtbar lassen: kein `outline: none` ohne Ersatz; eigene Hover-Wirkung gilt auch für `:focus-visible`.
- Zustand nie nur über Farbe (Abschnitt 3.2).
- `[hidden]` blendet aus (`display: none !important`), auch gegen Flex-Regeln.
- `<html lang="de">`, echte Überschriften-Reihenfolge, Knöpfe sind `<button type="button">`, Wege sind `<a>`.

## 12 Sprache und Text

- Deutsch, Anrede **du**, kurze Sätze, Verben vorne: „Ton anhören, nachsingen“, „wähle deine Stimme“.
- Deutsche Anführungszeichen „…“, Halbgeviertstrich – für Einschübe und Bereiche („Takt 5–6“, „Seiten 1–3“),
  Mittelpunkt · als Trenner in Meta- und Statuszeilen.
- Zahlen ausgeschrieben im Zusammenhang: „7 von 15 Schritten“, „9 von 14 Tönen getroffen (64 %)“ – Leerzeichen vor %.
- Musikbegriffe wie im Notensatz: Sopran, Alt 1, Alt 2, Bass, E-Bass, Ukulele (hohes g / low G), Takt, Teil, Schritt.
- Rückmeldung konkret und ohne Wertung der Person: „zu früh“, „schwierigste Stelle: Takt 3“, nicht „schlecht“.
- Ein Emoji am Anfang einer Überschrift ist erlaubt (🎵, 📄, 🎤), sonst sparsam.

## 13 Abweichungen im Bestand

Gemessen am 2026-12-21. Reihenfolge nach Gewicht; was nicht als behoben markiert ist, ist offen und vor einer Änderung
als Konzept oder Auftrag zu klären.

| Nr. | Befund | Ort | Vorschlag |
|---|---|---|---|
| G-1 (Hauptknopf dunkel) | Weiß auf dunklem Akzent `#e39a52` hat 2,33:1 – Hauptknöpfe, aktive Segmentwahl und aktueller Ton der Tonfolge im dunklen Schema schlecht lesbar. | `viewer.css`, `gesang.css`, `mikrocheck.js` | **Behoben 2026-12-21** (Konzept Kontrast, Stufe 1): `--auf-akzent` dunkel `#1a120b` (7,94:1 auf `#e39a52`, 5,31:1 auf `#c8752a`) in allen Bereichen. |
| G-2 (Rückmeldetext hell) | Flächen-Töne als Text im hellen Schema: Orange `#e08a1e` 2,64:1, Grün `#2e9d4f` 3,41:1 auf `#fffdf8` – etwa `.rat.ok`, `.reihe button.ok`, `.kritik h3.arbeiten`, `.pop .warn`. | `gesang.css`, `viewer.css` | **Behoben 2026-12-21** (Konzept Kontrast, Stufe 2): Text-Töne `--ok-t` `#1f7a3d` (5,28:1), `--near-t` `#a45d08` (4,98:1), `--bad-t` `#b3332a` (6,03:1) auf `#fffdf8`, dunkel die bisherigen Werte (≥ 6,54:1), in allen Bereichen; im Handbuch wird `--near` zu `--near-t`. Kästen im Gesangstrainer hell auf `--panel` mit Rahmen. |
| G-3 (Sterne hell) | `#d99a00` auf hellem Grund 2,41:1. | `viewer.css`, `handbuch.css` | **Behoben 2026-12-21** (Stufe 2): `--stern` hell `#8f6300` (5,23:1 auf `#fffdf8`, 4,97:1 auf `#fbf7ef`), dunkel `#d99a00`; statt des zuerst genannten `#a87400`, das im Handbuch-Fließtext unter 4,5:1 blieb. |
| G-4 (Akzent hell knapp) | Weiß auf `#b5651d` 4,34:1, Akzent-Link auf `#fbf7ef` 4,06:1 – knapp unter 4,5 für normalen Text (Kacheln: „Melodie“, „Gesang“ in .8rem). | `style.css` | **Behoben 2026-12-21** (Konzept Kontrast, Stufe 1): Akzent hell `#a85b17` in allen Farbsätzen (Weiß darauf 5,03:1, als Link 4,71:1); Kachel-Zusatz ohne Durchsichtigkeit; Stand-Pille hell `rgba(0,0,0,.18)` (6,78:1). |
| G-5 (Nebenschrift auf Grund) | `--muted` `#7a6a58` auf dem Grund `#e9e2d6` 4,05:1 – betroffen war der Gesangstrainer (Kästen, Ist-Zeile, „So funktioniert's“); auf der Übungsseite steht die Nebenschrift auf der Panel-Fläche. | `gesang.css`, alle Farbsätze | **Behoben 2026-12-21** (Stufe 2): `--muted` hell `#6c5d4c` in allen Bereichen (4,93:1 auf `#e9e2d6`, 6,25:1 auf `#fffdf8`); dunkel unverändert. |
| G-6 (drei Farbsätze) | Dieselben Rollen heißen `--accent`/`--u-acc`/`--acc`/`--mc-acc`; Werte doppelt gepflegt. Die Startseite weicht dunkel ab (Grund `#000`, Akzent `#c8752a`, Schrift `#fff`, Nebenschrift `#c4b6a3`). | alle CSS, `mikrocheck.js` | ein Satz in `style.css`, Bereiche nur mit Ergänzungen; Startseite dunkel angleichen. |
| G-7 (Kopf doppelt) | Kopfleiste, Ampel, Hell/Dunkel-Knopf in `viewer.css` und `gesang.css` kopiert; Ampel einmal 1rem, einmal .9rem. | `viewer.css`, `gesang.css` | **Behoben 2026-12-21** (Konzept Layout, Stufe 1): eine Kopfleiste für alle Seiten in `docs/kopf.css`, Ampel überall 1rem. Statt nach `style.css` in eine eigene Datei, weil der Gesangstrainer `style.css` nicht lädt. |
| G-8 (feste Farben) | Feste Werte statt Variablen: Aufnahme `#d4453b`, „fertig an“ `#2e9d4f` (Weiß darauf 3,47:1), Zeichen der Schüttelei (`viewer.js`), Fehlermeldung `#c00` (`viewer.js`). | `viewer.css`, `viewer.js` | **Behoben 2026-12-21, soweit es Kontrast betrifft** (Konzept Kontrast, Stufe 3): „fertig“ an Weiß auf `--ok-fest` `#1f7a3d` (5,37:1), Aufnahme-Knopf an Weiß auf `--bad-fest` `#b3332a` (6,13:1), beide hell und dunkel; Zeichen über der Karte `--*-fest` (hell 5,37 / 5,06 / 6,13:1 auf Weiß, dunkel nach dem Filter 8,32 / 7,94 / 10,07:1); Fehlermeldung `--bad-t` über die Klasse `.ladefehler`; Aufnahme-Zeichen ⏺ im Ruhezustand `--rec-symbol` `#d4453b` (unverändert; 4,38:1 hell, 3,73:1 dunkel, Symbol ≥ 3:1). Es gibt keine festen Farbwerte mehr in `viewer.css`/`viewer.js` für Schrift und Knöpfe. |
| G-9 (Fokus) | Nur die Kacheln haben eine eigene `:focus-visible`-Wirkung; andere Knöpfe verlassen sich auf den Browser-Rahmen, der auf der dunklen Kopfleiste kaum sichtbar ist. | alle CSS | einheitlich `outline: 2px solid var(--accent); outline-offset: 2px`, auf der Kopfleiste `var(--u-acc2)` (9,2:1). |
| G-10 (Bewegung) | Kein `prefers-reduced-motion`; die rote Ampel blinkt dauerhaft. | `viewer.css`, `gesang.css` | Blinken und Kachel-Hub bei reduzierter Bewegung abschalten. |

## 14 Vor jeder sichtbaren Änderung

- [ ] Farben nur über Variablen, mit Wert für hell und dunkel; Canvas liest bei `vk-thema` neu.
- [ ] Kontrast gemessen (Text ≥ 4,5:1, Grafik und große Schrift ≥ 3:1).
- [ ] Bewertung mit Zeichen oder Wort, nicht nur Farbe.
- [ ] Vorhandenen Baustein verwendet (Abschnitt 7) statt neuen zu erfinden; neue Bausteine hier eintragen.
- [ ] Bildschirmfotos hell, dunkel und Handy hochkant/quer angesehen (Skill `seite-ansehen`).
- [ ] Touch: `tools/layout-pruefen.cjs` meldet nichts (Fläche ≥ 44px, Abstand ≥ 8px).
- [ ] Texte: du, „…“, –, ·.
- [ ] `node --test tests/*.test.mjs` im Zweig; nicht selbst stempeln – das macht die Übernahme bzw. `tools/uebernehmen.py --direkt`.
