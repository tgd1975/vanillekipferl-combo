# Konzept: Kontrast der Seite

Stand: 2026-12-21 · Status: **in Umsetzung (Stufe 1 bis 3 am 2026-12-21)** · betrifft `docs/style.css`, `docs/viewer/viewer.css`, `docs/viewer/viewer.js`, `docs/gesang/gesang.css`,
`docs/handbuch/handbuch.css`, `docs/js/mikrocheck.js`, `tests/`, `GESTALTUNG.md`

## 1 Ziel

Alle Texte der Seite sind in hell und dunkel gut lesbar – auch kleine Beschriftungen, auf dem Handy und bei
schlechtem Licht. Maßstab ist WCAG 2.2 AA: Text mindestens 4,5:1, große Schrift (ab 24px oder ab 18,7px fett) und
Symbole mindestens 3:1. Das Aussehen bleibt erkennbar dasselbe: dieselben Farbtöne, im hellen Schema dunkler
gestellt; im dunklen Schema bekommen die Knöpfe auf Orange dunkle Schrift (E-1).

Die Noten selbst stehen immer in reinem Schwarz auf Weiß bzw. Weiß auf Schwarz (E-6) – das ist heute so (die
Notenblätter zeichnen mit `currentColor`, `--u-note`/`--u-page`) und bleibt unangetastet.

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
   `--st-*`) lesen sie. Für Text kommen neue Namen dazu: `--ok-t`, `--near-t`, `--bad-t`, `--stern` und
   `--auf-akzent` (Schrift auf Akzent-Fläche, E-1). Im Handbuch wird der heutige Text-Ton `--near` zu `--near-t`. Text
   liest nur die `-t`-Namen; Canvas liest sie nie. Feste Werte (`#fff` auf Akzent, `#d99a00`, die Farben in
   `viewer.js`) werden zu Variablen.
2. **Ein Wert für alle Bereiche.** Startseite, Handbuch, Übung, Gesang und Mikro-Check bekommen dieselben neuen
   Werte. Der dunkle Akzent von Startseite und Handbuch (`#c8752a`) bleibt, solange G-6 offen ist.
3. **Grafik und Notenblatt bleiben.** Rückmelde-Grafik behält ihre kräftigen Töne (E-4); Band und
   Wiedergabe-Strich bleiben auf der Notenzeile (E-6). Einzige bewusste Ausnahme: Der helle Akzent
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

**Dunkel (E-1):** Die Akzent-Flächen bleiben, wie sie sind; die Schrift darauf wird dunkel. Neue Variable
`--auf-akzent`: hell Weiß, dunkel `#1a120b`.

| Bereich | Fläche (bleibt) | Schrift darauf |
|---|---|---|
| Übung, Gesang, Mikro-Check | `#e39a52` | `#1a120b` (7,94) |
| Startseite, Handbuch | `#c8752a` | `#1a120b` (5,31) |
| Hover der Kacheln, dunkel | heute dunkler `#a95f1c` → heller `#d98a45` | `#1a120b` (6,76) |
| Hover der Kacheln, hell | `#9a5416` (bleibt) | Weiß (5,75) |

Akzent als Text (Links, große Zahlen) bleibt dunkel unverändert.

**Kacheln (G-4, E-5):** Der Zusatztext (`.tile small`) verliert die Durchsichtigkeit `opacity: .85` (mit `#a85b17`
sonst 4,10). Die Stand-Pille wird im hellen Schema dunkel unterlegt `rgba(0,0,0,.18)` (Weiß darauf 6,78; mit
Aufhellung 3,36); im dunklen Schema, mit dunkler Schrift, bleibt sie hell aufgehellt `rgba(255,255,255,.22)`
(`#1a120b` darauf 7,15 auf `#c8752a`).

### 4.2 Rückmeldetext (G-2)

Neue Text-Töne für das helle Schema, in allen Bereichen gleich; dunkel bekommen `--ok-t`/`--near-t`/`--bad-t`
die heutigen Werte (alle mindestens 6,54). Sie stehen nur auf hellen Flächen (`#fffdf8`, `#fff`, `#fbf7ef`), weil die Kästen im Gesangstrainer
hell werden (E-2).

| Bedeutung | Fläche/Grafik (bleibt) | Text hell |
|---|---|---|
| gut | `#2e9d4f` | `#1f7a3d` (5,28 auf `#fffdf8`) |
| knapp, daran arbeiten | `#e08a1e` | `#a45d08` (4,98) |
| falsch, fehlt | `#d4453b` | `#b3332a` (6,03) |

**Kästen im Gesangstrainer (E-2):** `.anzeige > div` und `.kritik` bekommen im hellen Schema die Panel-Fläche
`--panel` und einen Rahmen 1px `--line` (`.anzeige > div` hat heute keinen). Im dunklen Schema bleiben sie, wie
sie sind.

Die großen Ist-Töne im Gesangstrainer (`.anzeige .ist b`, 2,2rem fett) sind große Schrift (3:1) und bekommen
trotzdem die Text-Töne – Orange käme sonst auf 2,09. Das Handbuch übernimmt dieselben Werte.

### 4.3 Sterne (G-3)

`--stern` hell `#8f6300` (4,97 auf `#fbf7ef`, dem dunkelsten hellen Grund mit Sternen; 5,2 auf `#fffdf8`), dunkel
bleibt `#d99a00` (6,79). In `style.css` (für das Handbuch) und `viewer.css`. `GESTALTUNG.md` nennt bisher
`#a87400` – das ersetzt dieser Wert.

### 4.4 Nebenschrift (G-5)

`--muted` hell in allen Bereichen `#6c5d4c` statt `#7a6a58` (4,93 auf `#e9e2d6`, 6,25 auf `#fffdf8`). Das erfasst
auch `details.leise` direkt auf dem Seitengrund. Dunkel bleibt. Die Tonkurve liest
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

**Ergebnis der Prüfung (Stufe 3):** Der Filter `invert(1) hue-rotate(180deg)` macht aus dem weißen Kartengrund Schwarz und
hellt die dunklen Töne der Zeichen auf – gemessen im Bildschirmfoto (Chrome), und der Test rechnet ihn nach
(`umgekehrt()`, stimmt mit den Pixeln überein):

| Zeichen | hell auf Weiß | dunkel nach dem Filter auf Schwarz |
|---|---|---|
| ok `#1f7a3d` | 5,37 | `#5ab578`, 8,32 |
| near `#a45d08` | 5,06 | `#d7903b`, 7,94 |
| bad `#b3332a` | 6,13 | `#ff978e`, 10,07 |

Die hellen Werte tragen also in beiden Schemata. Die dunklen Text-Töne (`--ok-t` …) wären falsch: nach dem Filter kämen
sie mit 3,00 / 3,10 / 4,94 an. Die alten Flächen-Töne waren dunkel schon ausreichend (6,05 / 4,66 / 8,54), hell nicht.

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
| Stufe 1 (Akzent) | G-1, G-4 nach E-1 und E-5: Akzent hell `#a85b17`, `--auf-akzent` in allen fünf Bereichen, Kacheln; Kontrast-Test mit den Akzent- und Kachel-Paaren | Test grün; Vorher/Nachher-Bildschirmfotos liegen dem Besitzer vor; `GESTALTUNG.md` G-1, G-4 behoben |
| Stufe 2 (Text) | G-2, G-3, G-5 nach E-2: `--ok-t`/`--near-t`/`--bad-t`, `--stern`, `--muted` hell; Kästen im Gesangstrainer (E-2); Test um diese Paare erweitert | Test grün, Leitlinie 1 eingehalten (kein Canvas liest einen `-t`-Namen); `GESTALTUNG.md` G-2, G-3, G-5 behoben |
| Stufe 3 (feste Farben) | Abschnitt 4.5 (E-3); Test um diese Paare erweitert | Test grün; `GESTALTUNG.md` G-8 behoben, soweit es Kontrast betrifft |

**Stufe 1 umgesetzt am 2026-12-21** (Zweig `kontrast-akzent`, noch nicht in `main`). Heller Akzent `#a85b17` in `style.css`,
`viewer.css`, `gesang.css` und im CSS des Mikro-Checks; `--auf-akzent` (hell `#fff`, dunkel `#1a120b`) in denselben vier
Farbsätzen – das Handbuch erbt es von `style.css` – und an allen Stellen mit Schrift auf Akzent-Fläche (Fundstellen aus
Abschnitt 2, G-1); Kachel-Hover dunkel `#d98a45`, `.tile small` ohne `opacity`, Stand-Pille hell `rgba(0,0,0,.18)`.
`tests/kontrast.test.mjs` mit Paarliste `PAARE` (Schrift auf Akzent in vier Farbsätzen und beiden Schemata, Link, Hover,
Stand-Pille; Messwerte wie in 4.1) und Wächtern (kein `color: #fff` auf Akzent-Fläche, kein `opacity` an `.tile small`).
`GESTALTUNG.md` Abschnitt 3, 7, 9, 11 und G-1, G-4 in Abschnitt 13 nachgezogen. Abweichungen: keine bei den Werten.
Technik: `--auf-akzent` heißt auch im Mikro-Check so (nicht `--mc-…`) und steht im Block `.mc`. Die Hover-Töne der Kacheln
bleiben feste Werte in `style.css` und stehen als feste Paare im Test (Wert muss dort in der Datei vorkommen).

**Stufe 2 umgesetzt am 2026-12-21** (Zweig `kontrast-text`, noch nicht in `main`). `--ok-t`/`--near-t`/`--bad-t` (hell
`#1f7a3d`/`#a45d08`/`#b3332a`, dunkel die bisherigen Werte) und `--stern` (hell `#8f6300`, dunkel `#d99a00`) in
`style.css`, `viewer.css` und `gesang.css`; das Handbuch erbt sie aus `style.css` (eigene Werte und der Text-Ton `--near`
in `handbuch.css` entfallen, `.near` liest `--near-t`). Jeder Rückmeldetext aus G-2 liest sie: Übung `.pop .warn`, `.leg.*`,
`.zusammenfassung.bad`; Gesang `.rat.*`, `.reihe button.ok/.aus`, `.k-best.neu`, `.kritik h3.*`, `.k-zeichen`,
`.chk small.warn`, `.anzeige .ist b`; Sterne `.sterne`, `.schrittliste button b`, `.stern`. `--muted` hell `#6c5d4c` in
allen vier Farbsätzen (auch `--u-muted`, `--mc-muted`). Kästen im Gesangstrainer nach E-2: `.anzeige > div` und `.kritik`
hell `--panel` mit Rahmen 1px `--line`, dunkel wie bisher auf `--bg`. Canvas (`gesang.js`, `streifen.js`) liest weiter nur
`--ok`/`--near`/`--bad`/`--st-*` – ein Wächter im Test prüft, dass kein Skript einen `-t`-Namen oder `--stern` liest.
`tests/kontrast.test.mjs`: Paare je Bereich und Schema (Text-Töne auf den Gründen, auf denen sie stehen, Sterne,
Nebenschrift) und Wächter für Werte, Flächen-Töne in Schrift, Leitlinie 1 und die Kästen. `GESTALTUNG.md` Abschnitt 3.1,
3.2 und G-2, G-3, G-5 in Abschnitt 13 nachgezogen. Abweichungen: keine bei den Werten. Technik: (1) `.reihe button.aus`
hatte `opacity: .8` – damit fiel das Rot auf 3,93:1; jetzt volle Schrift in `--bad-t`, der Rahmen ist über `color-mix`
gedämpft. (2) Im dunklen Schema behalten die Kästen die Fläche `--bg`; der neue Rahmen ist dort durchsichtig, die Kästen
sind dadurch 2px größer. (3) Keine Text-Farbe stand nur als JS-String in `viewer.js` oder `gesang.js` (`.vk-z` und `#c00`
in `viewer.js` sind Stufe 3).

**Stufe 3 umgesetzt am 2026-12-21** (Zweig `kontrast-farben`, aufbauend auf `kontrast-text`, noch nicht in `main`). Neue
feste Töne in `viewer.css` (nur im Block `:root`, dunkel gleich): `--ok-fest` `#1f7a3d`, `--near-fest` `#a45d08`,
`--bad-fest` `#b3332a`, `--auf-fest` `#fff`. `.fertig.an` Weiß auf `--ok-fest` (5,37), `.randleiste button.rec.an` Weiß
auf `--bad-fest` (6,13), jeweils hell und dunkel. `.vk-z.ok/.near/.bad` lesen `--vk-ok/-near/-bad`; weil die Karte eine
eigene Seite im Rahmen ist, reicht `karteCss()` in `viewer.js` die Werte beim Verbinden aus den `--*-fest` der
Übungsseite hinein (eine Quelle statt dreier Hex-Werte im Skript). Die Fehlermeldung beim Laden ist die Klasse
`.ladefehler` (`color: var(--bad-t)`, Rest `padding` wie vorher) statt Inline-Stil. Ergebnis zum Umkehr-Filter in
Abschnitt 4.5. `tests/kontrast.test.mjs`: Paare für „fertig“, Aufnahme-Knopf, Zeichen auf Weiß (dunkel mit nachgerechnetem
Filter) und Fehlermeldung auf `--u-bg`; Wächter, dass die festen Töne den hellen Text-Tönen gleichen, der Filter im
Stylesheet so steht, wie der Test ihn rechnet, und weder `viewer.css` noch `viewer.js` die alten Hex-Werte tragen.
`GESTALTUNG.md` Abschnitt 3.2, 7.1 und G-8 in Abschnitt 13 nachgezogen. Abweichungen: keine bei den Werten. Technik:
(1) Die Fehlermeldung liest `--bad-t` über eine Klasse in `viewer.css`, nicht im JS, weil der Wächter von Leitlinie 1 in
`viewer.js` keinen `-t`-Namen duldet. (2) Auf Wunsch der Regie (aus der Prüfung von Stufe 2) steht auch das Aufnahme-Zeichen ⏺ im Ruhezustand
(`.randleiste button.rec b`) auf einer Variable: `--rec-symbol` `#d4453b`, Wert und Aussehen unverändert (4,38 hell, 3,73
dunkel; Symbol, 3:1) – als Symbol-Paar im Test. Damit ist G-8 vollständig behoben, soweit es Kontrast betrifft.

## 7 Entscheidungen

Entschieden am 2026-12-21 (Formular im Chat, zwei Runden und eine Nachfrage). Offen ist nichts mehr.

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Schrift auf Akzent) | Im dunklen Schema: dunkle Schrift auf dem heutigen Akzent (A) oder Weiß auf gedecktem Braun `#a85b17` (B)? | **A: dunkle Schrift `#1a120b` auf dem heutigen Orange**, auch auf der Startseite – statt Weiß auf Braun, das das dunkle Bild stärker verändert hätte. |
| E-2 (Kästen im Gesangstrainer) | Kästen `.anzeige` und `.kritik` hell mit Rahmen (A) oder Text-Töne dunkler (B)? | **A: im hellen Schema Panel-Fläche mit Rahmen `--line`, dunkel unverändert** – statt brauner Text-Töne für den dunkleren Grund. |
| E-3 (Umfang) | Die festen Farben aus G-8 mitnehmen („fertig“, Aufnahme-Knopf, Zeichen über der Schüttelei-Karte, Fehlermeldung)? | **Ja, als Stufe 3** – statt sie in G-8 offen zu lassen. |
| E-4 (Grafik) | Rückmelde-Streifen und Tonkurve behalten das kräftige Orange `#e08a1e`? | **Ja, in beiden** – statt die Kurve im hellen Schema mit `#a45d08` zu zeichnen. |
| E-5 (Kacheln) | Kachel-Zusatz ohne Durchsichtigkeit, Stand-Pille anders unterlegt? | **Ja** (Abschnitt 4.1) – statt größerer oder fetter Schrift. |
| E-6 (Noten) | Vorgabe des Besitzers: „es ist wichtig, dass die noten maximalen kontrast haben – also noten immer nur s/w oder w/s“. Nachgefragt: Was gilt für das Band hinter dem geübten Abschnitt (Grund unter den Noten 18,8:1 hell, 17,5:1 dunkel) und den orangen Wiedergabe-Strich durch die Notenzeile? | **Noten immer reines Schwarz auf Weiß bzw. Weiß auf Schwarz** (harte Anforderung, gilt über dieses Konzept hinaus). **Band und Strich bleiben** als Bedienhilfen – statt das Band aus der Notenzeile zu nehmen oder auch den Strich. |

Von Claude entschieden (Technik oder Folge der obigen, Widerspruch möglich): Namen der neuen Variablen und
Trennung von Flächen- und Text-Namen (Leitlinie 1); Sterne hell `#8f6300` statt des in `GESTALTUNG.md` genannten
`#a87400`, weil dieser im Handbuch-Fließtext unter 4,5 bleibt; `--muted` hell `#6c5d4c` in allen Bereichen, weil nur
so auch „So funktioniert's“ im Gesangstrainer reicht; Kontrast-Test als Datei-Test mit fester Paarliste (Abschnitt 5).
