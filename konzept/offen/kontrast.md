# Konzept: Kontrast der Seite

Stand: 2026-12-21 · Status: **in Diskussion** (Zweitmeinung `konzept-pruefer` eingearbeitet, Entscheidungsrunde
steht aus) · betrifft `docs/style.css`, `docs/viewer/viewer.css`, `docs/viewer/viewer.js`, `docs/gesang/gesang.css`,
`docs/handbuch/handbuch.css`, `docs/js/mikrocheck.js`, `tests/`, `GESTALTUNG.md`

## 1 Ziel

Alle Texte der Seite sind in hell und dunkel gut lesbar – auch kleine Beschriftungen, auf dem Handy und bei
schlechtem Licht. Maßstab ist WCAG 2.2 AA: Text mindestens 4,5:1, große Schrift (ab 24px oder ab 18,7px fett) und
Symbole mindestens 3:1. Im hellen Schema bleibt das Aussehen erkennbar dasselbe (dieselben Farbtöne, dunkler
gestellt); im dunklen Schema ändern sich je nach E-1 die Hauptknöpfe sichtbar.

Nicht Ziel:
- Zusammenlegen der vier Farbsätze (`--accent`/`--u-acc`/`--acc`/`--mc-acc`) und der doppelten Kopfleiste –
  [`GESTALTUNG.md`](../../GESTALTUNG.md) G-6, G-7; eigenes Vorhaben. Bis dahin werden dieselben Werte in jeden
  Farbsatz eingetragen;
- Fokus-Rahmen und reduzierte Bewegung (G-9, G-10);
- Notenblatt und die gedruckte Schüttelei-Karte (schon reines Schwarz/Weiß) – nicht aber die Zeichen, die die
  Übungsseite über die Karte legt (Abschnitt 2, G-8);
- die Rückmelde-Grafik (Streifen, Tonkurve, Ampel, Blasen-Rahmen, Wiedergabe-Strich), siehe E-4;
- Seiten, die beim Review nicht systematisch durchsucht wurden (`docs/viewer/index.html` außerhalb der genannten
  Stellen, `docs/trainer/`): Funde dort kommen in Stufe 1 oder 2 dazu, wenn sie dieselbe Ursache haben.

## 2 Ausgangslage

Gemessen am 2026-12-21, nachgerechnet vom Agenten `konzept-pruefer`. Werte als Kontrastverhältnis.

| Nr. | Befund | Wo | Messwert |
|---|---|---|---|
| G-1 (Schrift auf Akzent, dunkel) | Weiße Schrift auf dem dunklen Akzent. Übung, Gesang, Mikro-Check: `#e39a52`; Startseite und Handbuch: `#c8752a`. | Übung: `button.prim`, `.klein.prim`; Gesang: `.knoepfe .prim`, `.seg .an`, `.reihe .akt`; Mikro-Check: `.mc-btn.prim`; Start/Handbuch: Kacheln, `.btn.primary`, `.hb-nav a[aria-current]`, `.k.voll`, `.nr` | 2,33 (Übung, Gesang, Mikro-Check), 3,48 (Start, Handbuch) |
| G-2 (Rückmeldetext, hell) | Die Flächen-Töne Grün/Orange/Rot werden auch für Text verwendet. | Übung: `.pop .warn`, `.leg.*`, `.zusammenfassung.bad`; Gesang: `.rat.*`, `.reihe .ok/.aus`, `.k-best.neu`, `.kritik h3.*`, `.k-zeichen`, `.chk small.warn`, `.anzeige .ist b` | Orange 2,64, Grün 3,41, Rot 4,38 auf `#fffdf8`; auf `#e9e2d6` 2,09 / 2,70 / 3,46 |
| G-3 (Sterne, hell) | Sterne in festem `#d99a00`, auf Panel (Übung) und im Fließtext auf `#fbf7ef` (Handbuch). | Übung: `.sterne`, `.schrittliste button b`; Handbuch: `.stern` | 2,41 (Panel), 2,29 (`#fbf7ef`) |
| G-4 (Schrift auf Akzent, hell) | Weiß auf `#b5651d`; derselbe Ton als Link. Auf den Kacheln dazu halb durchsichtiger Zusatztext und die Stand-Pille. | wie G-1, helles Schema; Links; `.tile small` (`opacity: .85`), `.tile .stand` (Grund `rgba(255,255,255,.22)`) | 4,34 (Weiß), 4,06 (Link), 3,60 (Zusatztext), 3,02 (Pille) |
| G-5 (Nebenschrift auf Grund, hell) | `--muted` `#7a6a58` auf dem Grund `#e9e2d6`. `GESTALTUNG.md` schreibt das der Übungsseite zu; dort steht die Nebenschrift aber auf der Panel-Fläche (5,13). Betroffen ist der Gesangstrainer. | Gesang: `.anzeige small`, `#istCent`, `#zielInfo`, `.k-einheit`, `.k-best`, `.kritik h2.k-ueber`; `details.leise` („So funktioniert's“) direkt auf dem Seitengrund | 4,05 |
| aus G-8 | Feste Farben mit zu wenig Kontrast. | Übung: `.fertig.an` (Weiß auf `#2e9d4f`); `.randleiste button.rec.an` (Weiß auf `#d4453b`, .72rem); Zeichen über der Schüttelei-Karte `.vk-z.*` (`viewer.js`, 18px fett auf Weiß); Fehlermeldung `color:#c00` (`viewer.js`) | 3,47; 4,45; Orange 2,68; dunkel 2,82 |

Gemeinsame Ursache: Ein Farbton erfüllt zwei Aufgaben – Fläche **und** Text (G-1, G-2, G-4) –, oder er steht auf
einem dunkleren Grund als vorgesehen (G-2, G-5). Das Handbuch hat für G-2 schon Text-Töne (`--ok-t`, `--bad-t`,
`--near`), Orange dort mit 4,11 ebenfalls zu schwach.

## 3 Leitlinien

1. **Fläche und Text trennen – mit neuen Namen.** Die vorhandenen Variablen `--accent`/`--u-acc`/`--acc`/
   `--mc-acc`, `--ok`/`--near`/`--bad` und `--st-*` behalten ihre Rolle als Flächen- und Grafikfarbe; die
   Tonkurve (`gesang.js`, liest `--acc`, `--ok`, `--near`, `--bad`, `--muted`) und der Streifen (`streifen.js`, liest
   `--st-*`) lesen sie. Für Text kommen neue Namen dazu: `--ok-t`, `--near-t`, `--bad-t`, `--stern`, und je nach
   E-1 `--auf-akzent` oder `--akzent-flaeche`. Im Handbuch wird der heutige Text-Ton `--near` zu `--near-t`. Text
   liest nur die `-t`-Namen; Canvas liest sie nie. Feste Werte (`#fff` auf Akzent, `#d99a00`, die Farben in
   `viewer.js`) werden zu Variablen.
2. **Ein Wert für alle Bereiche.** Startseite, Handbuch, Übung, Gesang und Mikro-Check bekommen dieselben neuen
   Werte – Ausnahme der dunkle Akzent der Startseite und des Handbuchs, solange G-6 offen ist (Abschnitt 4.1).
3. **Grafik bleibt.** Rückmelde-Grafik behält ihre kräftigen Töne (E-4). Einzige bewusste Ausnahme: Der helle Akzent
   wird überall eine Stufe dunkler, auch dort, wo die Tonkurve ihn liest – die Ziel-Linie im Gesangstrainer wird
   damit im hellen Schema einen Ton dunkler.
4. **Messen statt schätzen.** Jeder Wert wird gegen die dunkelste helle bzw. hellste dunkle Fläche gemessen, auf der
   er steht, und steht mit Messwert in `GESTALTUNG.md`. Ein Test prüft die Paare (Abschnitt 5).

## 4 Neue Werte

Startwerte; die Umsetzung darf um eine Stufe abweichen, wenn ein Wert auf der Seite sichtbar falsch wirkt, und
trägt das als Abweichung ein.

### 4.1 Schrift auf Akzent (G-1, G-4)

**Hell, beide Wege gleich:** Akzent eine Stufe dunkler, `#b5651d` → `#a85b17` (Weiß darauf 5,03; als Link 4,71
auf `#fbf7ef`).

**Dunkel, zwei Wege (E-1):**

| | Weg A: dunkle Schrift auf hellem Akzent | Weg B: Weiß bleibt, Akzent-Fläche gedeckt |
|---|---|---|
| Übung, Gesang, Mikro-Check: Fläche / Schrift | `#e39a52` (bleibt) / `#1a120b` (7,94) | `#a85b17` / Weiß (5,03) |
| Startseite, Handbuch: Fläche / Schrift | `#c8752a` (bleibt) / `#1a120b` (5,31) | `#a85b17` / Weiß (5,03); Kacheln heute `#c8752a`, also deutlich dunkler |
| Akzent als Text (Links, große Zahlen) | unverändert: `#e39a52` bzw. auf der Startseite `#c8752a` | unverändert, ebenso |
| neue Variable | `--auf-akzent`: hell Weiß, dunkel `#1a120b` | `--akzent-flaeche`: hell und dunkel `#a85b17`; der bisherige Akzent bleibt für Text |
| Hover der Kacheln | hell `#9a5416`, dunkel heller `#f0ad6a` | `#8f4f14` in beiden Schemata (nur 1,27 gegen die Fläche – der Hub um 2px trägt den Hover mit) |
| Wirkung im dunklen Schema | Knöpfe leuchten orange, Schrift dunkel | Knöpfe gedecktes Kipferl-Braun, weiße Schrift; ruhiger, aber deutlich anders als heute |

**Kacheln (G-4, E-5):** Der Zusatztext (`.tile small`) verliert die Durchsichtigkeit `opacity: .85` (mit `#a85b17`
sonst 4,10), die Stand-Pille bekommt statt der weißen Aufhellung eine dunkle Unterlegung `rgba(0,0,0,.18)` (Weiß
darauf 6,78; mit Aufhellung 3,36). Bei Weg A im dunklen Schema entsprechend mit `--auf-akzent`.

### 4.2 Rückmeldetext (G-2)

Neue Text-Töne für das helle Schema, in allen Bereichen gleich; dunkel bekommen `--ok-t`/`--near-t`/`--bad-t`
die heutigen Werte (alle mindestens 6,54). Welche Spalte gilt, hängt an E-2.

| Bedeutung | Fläche/Grafik (bleibt) | Text, wenn die Kästen hell werden (E-2 Weg A) | Text, wenn die Kästen bleiben (E-2 Weg B) |
|---|---|---|---|
| gut | `#2e9d4f` | `#1f7a3d` (5,28 auf `#fffdf8`) | `#1b6e36` (4,90 auf `#e9e2d6`) |
| knapp, daran arbeiten | `#e08a1e` | `#a45d08` (4,98) | `#8f5000` (4,92 auf `#e9e2d6`) |
| falsch, fehlt | `#d4453b` | `#b3332a` (6,03) | `#a8302a` (5,23 auf `#e9e2d6`) |

Die großen Ist-Töne im Gesangstrainer (`.anzeige .ist b`, 2,2rem fett) sind große Schrift (3:1) und bekommen
trotzdem die Text-Töne – Orange käme sonst auf 2,09. Das Handbuch übernimmt dieselben Werte.

### 4.3 Sterne (G-3)

`--stern` hell `#8f6300` (4,97 auf `#fbf7ef`, dem dunkelsten hellen Grund mit Sternen; 5,2 auf `#fffdf8`), dunkel
bleibt `#d99a00` (6,79). In `style.css` (für das Handbuch) und `viewer.css`. `GESTALTUNG.md` nennt bisher
`#a87400` – das ersetzt dieser Wert.

### 4.4 Nebenschrift (G-5)

`--muted` hell in allen Bereichen `#6c5d4c` statt `#7a6a58` (4,93 auf `#e9e2d6`, 6,25 auf `#fffdf8`). Das greift
unabhängig von E-2 und erfasst auch `details.leise` direkt auf dem Seitengrund. Dunkel bleibt. Die Tonkurve liest
`--muted` für die Notennamen am Rand; sie werden damit ebenfalls eine Spur dunkler.

### 4.5 Feste Farben aus G-8 (E-3)

| Stelle | heute | neu |
|---|---|---|
| `.fertig.an` | Weiß auf `#2e9d4f` (3,47) | Weiß auf `#1f7a3d` (5,37), dunkel ebenso |
| `.randleiste button.rec.an` | Weiß auf `#d4453b` (4,45) | Weiß auf `#b3332a` (6,13), dunkel ebenso |
| `.vk-z.ok/.near/.bad` (Zeichen über der Karte) | `#2e9d4f`/`#e08a1e`/`#d4453b` auf Weiß | `--ok-t`/`--near-t`/`--bad-t` in den hellen Werten – die Karte ist auch im dunklen Schema weiß (sie wird per Filter umgekehrt, die Zeichen mit) |
| Fehlermeldung in `viewer.js` | `#c00` (dunkel 2,82) | `--bad-t` |

Zu `.vk-z` prüft die Umsetzung im dunklen Schema, wie der Umkehr-Filter der Karte auf die Zeichen wirkt, und trägt
das Ergebnis ein.

## 5 Prüfung

- **Test** `tests/kontrast.test.mjs`, ohne Browser (`node --test tests/*.test.mjs`): ein kleiner Auszug liest
  `--name: #hex` je Block `:root` und `:root[data-thema="dunkel"]` aus den vier Stylesheets und aus dem CSS-Text in
  `docs/js/mikrocheck.js`. Eine feste Liste im Test nennt je Paar Datei, Schema, Schrift- und Grundvariable und die
  Grenze (4,5 oder 3). Fälle mit Deckkraft oder `color-mix` (Kachel-Zusatz, Stand-Pille, `.hb th`) stehen als feste
  Hex-Paare mit Kommentar in der Liste.
- **Ansehen:** Bildschirmfotos hell und dunkel von Startseite, Übungsseite (`sopran`, `gitarre`, `schuettelei`),
  Gesangstrainer mit offener Kritik, Mikro-Check und einer Handbuch-Seite (Skill `seite-ansehen`), vorher und
  nachher nebeneinander – für den Besitzer, ob es „noch nach uns aussieht“.

## 6 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar, wird einzeln ausgeliefert und trägt ihre Werte selbst in `GESTALTUNG.md` ein
(Abschnitt 3 und den Befund in Abschnitt 13 als behoben mit Datum) – dazwischen stimmt die Richtlinie also immer.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Akzent) | G-1, G-4 nach E-1 und E-5: Akzent hell `#a85b17`, `--auf-akzent` bzw. `--akzent-flaeche` in allen fünf Bereichen, Kacheln; Kontrast-Test mit den Akzent- und Kachel-Paaren | Test grün; Vorher/Nachher-Bildschirmfotos liegen dem Besitzer vor; `GESTALTUNG.md` G-1, G-4 behoben |
| Stufe 2 (Text) | G-2, G-3, G-5 nach E-2: `--ok-t`/`--near-t`/`--bad-t`, `--stern`, `--muted` hell; bei E-2 Weg A die Kästen im Gesangstrainer; Test um diese Paare erweitert | Test grün, Leitlinie 1 eingehalten (kein Canvas liest einen `-t`-Namen); `GESTALTUNG.md` G-2, G-3, G-5 behoben |
| Stufe 3 (feste Farben) | nach E-3: Abschnitt 4.5; Test um diese Paare erweitert | Test grün; `GESTALTUNG.md` G-8 behoben, soweit es Kontrast betrifft |

## 7 Offene Fragen

| Nr. | Frage | Vorschlag |
|---|---|---|
| E-1 (Schrift auf Akzent) | Im dunklen Schema: dunkle Schrift auf dem heutigen hellen Akzent (Weg A) oder Weiß auf einem gedeckten Braun `#a85b17` (Weg B)? Auf der Startseite heißt Weg B: Kacheln deutlich dunkler als heute. | **Weg A** – das dunkle Schema behält sein Orange, auch auf der Startseite; nur die Schrift auf den Knöpfen wird dunkel. Weg B ändert mehr am heutigen Bild. |
| E-2 (Kästen im Gesangstrainer) | Die Kästen `.anzeige` (Ziel/Ist) und `.kritik` haben heute den dunkleren Seitengrund. Bekommen sie im hellen Schema die Panel-Fläche mit Rahmen `--line` (Weg A; dunkel bleibt, wie es ist) – oder bleiben sie, und die Text-Töne werden dafür dunkler (Weg B)? | **Weg A, nur hell, mit Rahmen** – die Text-Töne bleiben näher an den Farben, die man kennt; im dunklen Schema sind die Kästen heute schon richtig. |
| E-3 (Umfang) | Die festen Farben aus Abschnitt 4.5 mitnehmen: „fertig“, Aufnahme-Knopf, Zeichen über der Schüttelei-Karte, Fehlermeldung? | **Ja**, als Stufe 3 – gleiche Art Fehler, wenige Zeilen. |
| E-4 (Grafik) | Rückmelde-Grafik behält das kräftige Orange `#e08a1e` (2,64–2,68 auf Weiß, unter 3:1 für Grafik). Im Streifen der Übungsseite tragen zusätzlich die Zeichen je Note die Bedeutung. Die Tonkurve im Gesangstrainer hat keine Zeichen: Dort tragen sie nur das grüne Band, die Zahl in der Ist-Anzeige (mit Text-Ton) und die Cent-Angabe. Reicht das, oder soll die Kurve im hellen Schema mit dem Text-Orange `#a45d08` gezeichnet werden? | **Orange bleibt in beiden** – ein dunkleres Orange ist vom Rot schlechter zu unterscheiden; die Kurve liest man zusammen mit der Anzeige darüber. |
| E-5 (Kacheln) | Kachel-Zusatz („Melodie“, „Gesang“) ohne Durchsichtigkeit, Stand-Pille („7 von 15“) dunkel statt hell unterlegt (Abschnitt 4.1)? | **Ja** – die Kacheln sehen fast gleich aus; die Alternative wäre größere oder fette Schrift. |

## 8 Entscheidungen

Noch keine. Die Fragen in Abschnitt 7 gehen über den Skill `entscheidungsrunde` an den Besitzer.
