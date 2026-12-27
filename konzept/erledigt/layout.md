# Konzept: Layout – Übersicht und Bedienung

Stand: 2026-12-28 · Status: **umgesetzt (Stufen 1 bis 4 am 2026-12-21)** · betrifft `docs/index.html`, `docs/style.css`, `docs/js/thema.js`, `docs/js/kurs.js`, `docs/viewer/`
(`index.html`, `viewer.css`, `viewer.js`, `streifen.js`), `docs/gesang/` (`index.html`, `gesang.css`, `gesang.js`),
`docs/handbuch/`, `tools/`, `GESTALTUNG.md`

## 1 Ziel

Jede Seite zeigt auf den ersten Blick, was man hier tut und wo man weitermacht; die Hauptsache (Stimmwahl,
Notenblatt, Tonkurve) steht oben, ohne Scrollen, am Handy hochkant und auf der Übungsseite auch quer. Alles, was man
antippt, lässt sich mit dem Daumen treffen. Vorgabe des Besitzers: „usability und übersicht sind hier extrem
wichtig“.

Nicht Ziel:
- Farben und Kontrast – [`kontrast.md`](../erledigt/kontrast.md) (umgesetzt); die Noten bleiben reines Schwarz/Weiß, Band
  und Wiedergabe-Strich bleiben (dort E-6);
- Ablauf des Lernpfads, Bewertung, Mikro-Check-Ablauf – [`../erledigt/trainer.md`](../erledigt/trainer.md);
- Reihenfolge und Einklappen mehrerer Stücke auf der Startseite – entschieden in [`neues-stueck.md`](neues-stueck.md)
  E-1 („je Stück ein Block, neuestes Jahr oben, frühere Jahre eingeklappt unter ‚Frühere Jahre‘“). Dieses Konzept
  legt fest, wie **ein** Block und der Rest der Startseite aussehen; `neues-stueck.md` erzeugt die Blöcke;
- Gesangstrainer im Querformat: Kurve (mindestens 260px) und Anzeige passen bei 390px Höhe nicht nebeneinander in
  den Bildschirm; man singt in der Regel hochkant oder am Rechner. Er bleibt scrollbar.

## 2 Ausgangslage

Angesehen und gemessen am 2026-12-21 mit Chromium: 1280×900, Handy hochkant 390×844, quer 844×390, hell und
dunkel; Messungen nachgeprüft vom Agenten `konzept-pruefer`. 44px ist die übliche Mindesthöhe für Fingerziele.

| Nr. | Befund | Wo | Folge |
|---|---|---|---|
| L-1 (Gesang Handy) | Einstellungen (sechs Zeilen bis ca. 430px), Hinweis, Anzeige und Kurve stehen vor „Start“; „Start“ liegt bei ca. 1124–1170px. Übung und Stimmlage brechen am Handy um, die Segmente werden 55px hoch. | `docs/gesang/index.html`, `.wahl` | Wer üben will, scrollt jedes Mal; beim Singen ist die Kurve oft halb aus dem Bild. |
| L-2 (Kopfleiste Handy) | Titel bricht um („Sopran / (Melodie)“, „Töne treffen – / Zufall, / Sequenzen, Lied“); Hell/Dunkel mit Wort 84×33px. Kopf 79px (Gesang), Kopf plus Schritt-Zeile 125px (Übung). | Übung, Gesang | Titel schwer lesbar, Platz geht dem Blatt bzw. der Kurve ab. |
| L-3 (Übung quer) | Kopf plus Schritt-Zeile 83px, Leiste unten 55px: 138 von 390px (35 %); für das Blatt bleiben 252px, eine Notenzeile braucht ca. 160–170px. | `viewer.css`, Medienabfrage `max-height: 500px` | Beim Mitspielen quer – der Lage am Notenständer – sieht man kaum, was als Nächstes kommt. |
| L-4 (kleine Ziele) | Am Handy unter 44px: Zurück-Pfeil (33×26), Hell/Dunkel (33), Ampel (30), „fertig“ (29), Schritt-Name (23), „weiter ▶“ (33); Gesangstrainer: alle Segmente (33); Startseite: „📖 Handbuch“ (20), „GitHub“ (16). Aus dem CSS (nicht gemessen): Knöpfe in Popups (`.breit`, `button.klein`), Schrittliste, Kapitel-Navigation im Handbuch. | alle Seiten | Fehltipper, vor allem „fertig“ direkt neben der Ampel. |
| L-5 (Startseite lang) | Am Handy: Titel zweizeilig groß, zehn Kacheln in fünf Reihen (110–129px hoch, je nach Länge des Zusatztexts), ein Absatz Erklärung, PDF-Liste; der Gesangstrainer beginnt nach rund zwei Bildschirmhöhen. | `docs/index.html`, `style.css` | Wer seine Stimme sucht, scrollt; der Gesangstrainer wird übersehen. Mit jedem Stück länger. |
| L-6 (Wiedereinstieg) | Die Startseite zeigt den Stand je Kachel (`standText` aus `kurs.js`), aber keinen Weg „weiter, wo ich war“. `kurs.js` merkt je Stimme nur das Datum (Tag), nicht, welche Stimme zuletzt geübt wurde. | `docs/index.html`, `kurs.js` | Jedes Mal Stimme suchen, obwohl jeder fast immer dieselbe übt. |
| L-7 (leere Streifenplätze) | Über jeder Notenzeile liegt schon vor der ersten Aufnahme eine graue Leiste. Das ist Absicht („zeigt, dass hier ein Streifen hingehört“, `streifen.js`), auch auf Blättern, auf denen man gerade nur anhört. | `docs/viewer/streifen.js`, `--st-bg` | Das Blatt wirkt beim Anhören unruhiger, als es sein müsste. |
| L-8 (Kopf uneinheitlich) | Übung und Gesang: dunkle Kopfleiste mit „←“. Handbuch: helle Kopfzeile mit „← Startseite“. Startseite: Hell/Dunkel schwebt oben rechts. | alle Seiten | „Zurück“ und Hell/Dunkel stehen nicht überall an derselben Stelle. |
| L-9 (Hilfe versteckt) | Das Handbuch ist auf der Übungsseite nur über „⋯ Mehr“ erreichbar, im Gesangstrainer gar nicht (nur „So funktioniert's“ ganz unten). | `viewer.js` (Popup „Mehr“), `docs/gesang/index.html` | Wer nicht weiterweiß, findet die Erklärung nicht. |
| L-10 (nicht angesehen) | Popups und Schrittliste am Handy (Breite `min(340px, 100vw − 16px)`, über der Leiste unten, quer), Mikro-Check-Dialog, Noten-Viewer ohne Stimme, Schüttelei, Handbuch am Handy wurden nicht vermessen. | – | Stufe 1 misst sie mit; was dort auffällt, kommt als Befund dazu. |

Nachgetragen mit Stufe 1 (am 2026-12-21, Messskript `tools/layout-pruefen.cjs`): Beim Vermessen von Popups, Schrittliste,
Mikro-Check und Handbuch kamen vier weitere Befunde dazu (L-10 ist damit erledigt):

| Nr. | Befund | Wo | Folge |
|---|---|---|---|
| L-11 (Gesang breiter als der Bildschirm) | Bei „Sequenz“ und „Lied“ ist die Seite am Handy 425 bzw. 421px breit statt 390px: das Auswahlfeld lässt sich wegen der langen Namen nicht schmaler machen; mobiles Chrome zoomt heraus und alles wirkt kleiner. | `gesang.css`, `.feld select` | **Behoben in Stufe 1** (`min-width: 0`); ohne das ist „Start im Bild“ (Stufe 2) nicht messbar. |
| L-12 (Leiste unten ohne Abstand) | Die sieben Knöpfe der Leiste unten liegen mit 2px Abstand nebeneinander; Leitlinie 3 verlangt 8px. | `viewer.css`, Medienabfrage `max-width: 760px` | **Behoben in Stufe 1**: 8px Abstand; bei 390px ist ein Knopf nur noch 48px breit. Die Beschriftung behält Wortlaut und Größe (.72rem); lange Wörter brechen an weichen Trennstellen in zwei Zeilen um („Auf-nehmen“, „Ab-spielen“, „Anfangs-ton“, „Schlei-fe“, „Stim-men“, „Tempo / 50“), die Symbole stehen oben in einer Linie. Die Leiste wird dadurch am Handy hochkant rund 10px höher (62 → 72px). Das Messskript prüft jetzt auch, dass keine Beschriftung über ihre Fläche ragt. |
| L-13 (Streifen als Tippfläche) | Antippen eines Streifens über der Notenzeile zeigt den Hinweis; die Fläche ist hochkant 30px, quer 42px hoch. Das Messskript erfasst nur Knöpfe, Links und Eingabefelder und nennt die Streifenhöhe als Hinweis. | `streifen.js` | **Behoben in Stufe 3** (unsichtbares Polster am Canvas, die Zeichnung und die Notenzeilen bleiben, wie sie sind; Näheres im Absatz „Stufe 3 umgesetzt“). |
| L-14 (Namen am Handy abgeschnitten) | Mit 88px Platz für den Titel passt „Schüttelei“, aber „Tenor-Ukulele“ (Stimmen „hohes g“ und „low G“) wird am Handy zu „Tenor-Ukul…“; das Eingeklammerte steht nur im Tooltip. | Kopfleiste, `part.name` | **Offen**: Kurzname je Stimme („Ukulele“) im Lied-JSON wäre die saubere Lösung; das ist Sache des Werkzeugs (`neues-stueck.md`, Stufe 2). |

Nicht gemessen (braucht Ton oder Klicks): Mikro-Check ab Schritt 3, Stimmgerät-Dialog. Beide nutzen dieselben Klassen
(`.mc-btn`, `.mc-x`, `.sg-saiten`), die im Stil mit 44px gesetzt sind.

Was gut ist und bleibt: das ruhige Blatt mit Randleiste am Rechner, die Leiste unten am Handy, der Lernpfad in einer
Zeile, die Kacheln als großer erster Schritt, die Gruppierung im Gesangstrainer am Rechner.

## 3 Leitlinien

1. **Die Hauptsache oben.** Ohne Scrollen sichtbar: Startseite – „weiter üben“ bzw. die Kacheln des neuesten
   Stücks; Übung – das Blatt mit möglichst viel Höhe; Gesang (hochkant) – Anzeige, „Start“ und die ganze Kurve.
2. **Selten Benötigtes eine Ebene tiefer.** Was man einmal einstellt, steht nicht dauerhaft im Blick, bleibt aber mit
   einem Tipp erreichbar und zeigt seinen Wert.
3. **Daumengröße.** Auf Touch-Geräten (`pointer: coarse`) ist alles, was man antippt – Knöpfe, Links, Segmente,
   Einträge in Popups und Listen –, mindestens 44px hoch; nebeneinander liegende Knöpfe mit verschiedener Wirkung
   haben mindestens 8px Abstand. Fließtext-Links im Handbuch sind ausgenommen.
4. **Überall derselbe Kopf** (E-8): links zurück, dann Titel (eine Zeile), rechts Hilfe, Hell/Dunkel und was die
   Seite braucht (Ampel, „fertig“).
5. **Nichts Neues zu lernen.** Bedienung, Symbole und Wortlaut des Lernpfads bleiben; verschoben wird, nicht
   umgebaut. Das Handbuch (Texte und Skizzen) zieht in jeder Stufe nach.

## 4 Aufbau je Seite

### 4.1 Kopfleiste (alle Seiten; L-2, L-4, L-8, L-9)

- Dunkle Leiste wie heute auf Übung und Gesang, auch auf Startseite und Handbuch (E-8).
- **Titel eine Zeile.** Am Handy nur der Name: „Sopran“, „Gesangstrainer“, „Handbuch“; das Stück und der
  Untertitel stehen ab 600px Breite daneben bzw. darunter klein, am Handy im Tooltip und für Vorleser. Grund: neben
  ←, ?, ☾, Ampel und „fertig“ (je 44px) bleiben bei 390px rund 90px für den Titel.
- **Rechts, in dieser Reihenfolge:** „?“ (E-6: öffnet das passende Handbuch-Kapitel in neuem Tab – Übung →
  `ueben.html`, Gesang → `gesang.html`, Startseite → Überblick), Hell/Dunkel, Ampel und „fertig“, wo es sie gibt (nur
  mit Stimme).
- **Hell/Dunkel** am Handy nur als Symbol ☾/☀ (E-3), Beschriftung für Vorleser; am Rechner mit Wort wie heute. Die
  Beschriftung setzt `thema.js`; es bekommt dafür eine kurze und eine lange Form.
- Ehrliche Erwartung: Mit 44px-Flächen wird der Kopf am Handy nicht flacher als heute auf der Übungsseite (Kopf plus
  Schritt-Zeile ca. 108 statt 125px), im Gesangstrainer ca. 56 statt 79px. Der Gewinn ist Lesbarkeit und Treffsicherheit,
  nicht Platz.

### 4.2 Startseite (L-5, L-6)

Von oben nach unten:

1. **Kopfleiste** (4.1). Der große Titel „Die Vanillekipferl-Combo“ bleibt als Überschrift darunter, am Handy
   einzeilig kleiner.
2. **Weiter üben** (E-2): eine Karte mit Stimme, Stück und Stand („Sopran · Stille Nacht · Schritt 7 von 15“) und
   einem großen Knopf „weiter üben“. Grundlage ist ein neuer Schlüssel `vk.zuletzt` (Stück, Stimme, Zeit), gesetzt
   beim Öffnen der Übungsseite mit einer Stimme. Ohne ihn entfällt die Karte. Auf einem geteilten Gerät zeigt sie,
   wer zuletzt geübt hat; die Kacheln stehen direkt darunter.
3. **Je Stück ein Block** (Reihenfolge und „Frühere Jahre“ nach `neues-stueck.md` E-1): Titel, eine Metazeile, die
   Kacheln (E-10), darunter „Noten ansehen und anhören“ und „zum Ausdrucken“. Die Seitenliste des PDFs wandert in ein
   aufklappbares „Was steht im PDF?“. Der Absatz „Du übst am Notenblatt …“ entfällt (E-9).
4. **Gesangstrainer** als schmale Karte mit einem Satz und dem Knopf.
5. Fuß wie heute; „GitHub“ mit 44px Tippfläche.

### 4.3 Übungsseite (L-3, L-7)

- **Hochkant:** wie heute, mit dem Kopf nach 4.1.
- **Quer** (E-5): Kopfleiste und Schritt-Zeile werden eine Zeile („← Sopran · Schritt 3 von 17 · Teil 1 im
  Tempo ▾ … weiter ▶ ? ☾ 🎙 fertig“); die Leiste bleibt unten. Kopf und Leiste zusammen höchstens 100px statt 138px –
  rund 290 statt 252px für das Blatt. Die Variante „Leiste rechts senkrecht“ wurde geprüft: Sieben Knöpfe à 44px
  brauchen 344px Höhe und passen bei Geräten mit 360px Höhe nicht; sie wäre ein größerer Umbau (feste Werte in
  `viewer.css`, Nachführung in `viewer.js`, Notch links/rechts) und macht das Blatt schmaler.
- **Leere Streifenplätze** (E-4): Vor der ersten Aufnahme einer Zeile zeichnet `streifen.js` keine graue Grundlinie;
  der Platz über der Zeile bleibt reserviert. Der Hinweis „hier kommt die Rückmeldung“ steht weiter im Handbuch.

### 4.4 Gesangstrainer (L-1)

- **Einstellungen eingeklappt** (E-1): Eine Zusammenfassung zeigt die Wahl, daneben „ändern ▾“. Sie ist immer
  eingeklappt – kein Gedächtnis nötig; die Zeile zeigt ja, was gilt. Der Inhalt je Übung:

  | Übung | Zeile |
  |---|---|
  | Zufall | Zufall · Alt · ganzer Umfang · Sprünge klein |
  | Sequenz | Sequenz · Alt · <Name der Sequenz> |
  | Lied | Lied · Stille Nacht · Sopran · <Teil> |
  | Frei singen | Frei singen |

  Ist die Zeile zu lang, bricht sie in zwei Zeilen. Aufgeklappt sieht es aus wie heute; Genauigkeit und Kammerton
  stehen dort zuunterst. Kommt man von der Übungsseite (`?part=…`), gilt dasselbe.
- **Reihenfolge** (E-7): Anzeige Ziel/Ist, darunter „Start“, „Ton nochmal“, „nächster Ton“, darunter die Kurve und
  die Rückmeldung in Worten. Heute stehen die Knöpfe unter der Kurve.
- Kurve so hoch, dass Anzeige, Knöpfe und Kurve zusammen bei 390×844 in den Bildschirm passen.

### 4.5 Handbuch

Kopf nach 4.1 (E-8); Kapitel-Navigation bleibt, Einträge 44px hoch am Handy. Jede Stufe passt Skizzen und Texte an
(`ueben.html`-Skizze, `gesang.html`).

## 5 Prüfung

- **Messskript** `tools/layout-pruefen.cjs` (Playwright mit dem vorinstallierten Chromium, Aufruf mit
  `NODE_PATH` auf die globalen Node-Module; kein Teil von `node --test`, weil das Projekt kein `package.json` hat): Es
  öffnet alle Seiten bei 390×844 und 844×390 mit Touch, meldet jede antippbare Fläche unter 44px und misst die Werte
  aus den Stufen („Start“ im Bild, Höhe von Kopf und Leiste, Kacheln im Bild). Der Skill `seite-ansehen` nennt es.
- **Bildschirmfotos** aller Seiten in 1280×900, 390×844 und 844×390, hell und dunkel, vorher und nachher.
- **Besitzer** probiert jede Stufe am eigenen Handy (Zeile „Für dich“ in `TODO.md`, sobald die Umsetzung beginnt).

## 6 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert; Handbuch und `GESTALTUNG.md` ziehen in derselben
Stufe nach.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Kopf und Daumen) | 4.1 auf allen Seiten; Leitlinie 3 für alle Seiten samt Popups, Schrittliste, Mikro-Check, Handbuch; Messskript | Messskript meldet bei 390×844 keine antippbare Fläche unter 44px; Titel einzeilig |
| Stufe 2 (Gesang) | 4.4 | Bei 390×844 liegen Anzeige, „Start“ und die ganze Kurve ohne Scrollen im Bild, in allen vier Übungen |
| Stufe 3 (Übung quer) | 4.3 | Bei 844×390: Kopf und Leiste zusammen ≤ 100px; vor der ersten Aufnahme keine graue Grundlinie |
| Stufe 4 (Startseite) | 4.2 samt `vk.zuletzt` | Bei 390×844 ist „weiter üben“ bzw. die erste Kachelreihe ohne Scrollen sichtbar und alle Kacheln eines Stücks nach höchstens einer Bildschirmhöhe |

*Ausnahme zu Stufe 4 (2026-12-28):* Der Teil „Frühere Jahre“ der Inhaltsangabe (Zwischenüberschrift samt Einträgen, TD-121)
zählt bei der ersten Kachelreihe und bei den zwei Bildschirmhöhen des obersten Stücks nicht mit, höchstens 80px, gemessen am
tatsächlichen Zuwachs der Seite. Grund: Der Besitzer will frühere Jahre oben sehen und alle Stücke einzeln in der Liste; dafür
dürfen die Kacheln am Handy tiefer rücken. Ein weiteres Stück dieses Jahres fällt weiterhin auf.

**Stufe 1 (Kopf und Daumen) umgesetzt am 2026-12-21** (Zweig `layout-kopf`). Gemessen mit
`tools/layout-pruefen.cjs` bei 390×844 (vorher `main`, nachher Zweig):

| Seite | Kopf | Kopf plus Schritt-Zeile | Leiste unten | Meldungen |
|---|---|---|---|---|
| Übung sopran | 77,5 → **56** | 125,3 → **109** | 63,4 → 72,1 | – |
| Übung gitarre / Schüttelei | 59,1 → 56 | 107 → 109 | 63,4 → 72,1 | – |
| Übung ohne Stimme | 44,9 → 56 | 44,9 → 56 | 63,4 → 72,1 | – |
| Gesang | 79,3 → **56** | – | – | – |
| Startseite | – → 56 (neue Leiste) | – | – | – |
| alle Seiten und Zustände zusammen (je Zustand gezählt) | | | | 251 Flächen unter 44px und 95 Abstände unter 8px → **keine** |

Quer (844×390): Kopf 47 → 52, Kopf plus Schritt-Zeile 88,9 → 105, Leiste 55,4 → 53,6, Kopf plus Leiste 144 → **159px** – die
44px-Flächen machen die Übung quer vorübergehend 15px flacher im Blatt; Stufe 3 (E-5) holt das mit der einen Zeile wieder
herein. Auch dort meldet das Skript nichts. Titel: überall eine Zeile; Startseite erste Kachelreihe ab 430 statt 468px, im
Bild bleiben 6 von 10 Kacheln (Stufe 4). Gesang „Start“ liegt jetzt bei 1164–1209px statt 1126–1172px (die Einstellungen
haben 44px hohe Segmente; Stufe 2 holt es herein).

Abweichungen und Einzelheiten:

- Die Kopfleiste steht in einer **neuen Datei `docs/kopf.css`** (statt in `style.css`): der Gesangstrainer lädt `style.css`
  nicht. Sie ersetzt die kopierten Regeln in `viewer.css` und `gesang.css` (G-7) und die helle Kopfzeile des Handbuchs. Die
  Variablen `--u-bar`, `--u-bar-ink`, `--bar`, `--bar-ink` sind durch `--kopf-bg`, `--kopf-ink`, `--kopf-akz` ersetzt.
  `tools/stempel.py` kennt die Datei (Liste `INHALT`); der Stempel selbst ist in diesem Zweig noch nicht gesetzt.
- Startseite: Kopfleiste ohne „←“ (es gibt kein Davor), Titel „Vanillekipferl-Combo“ mit „Familien-Weihnachtsband“ klein daneben;
  der große Titel darunter bleibt und ist am Handy einzeilig (1,5rem). Der Link „📖 Handbuch“ im Untertitel bleibt (Tippfläche
  44px über Innenabstand, ohne die Zeile höher zu machen), zusätzlich öffnet „?“ den Überblick.
- Handbuch: dunkle Leiste mit „←“, „Handbuch“ und Hell/Dunkel; **„?“ entfällt** dort (das Handbuch ist die Hilfe). Der Titel am
  Handy ist nur der Name, bei Stimmen mit Klammer („Sopran (Melodie)“) steht das Eingeklammerte mit dem Stück klein daneben.
- Hell/Dunkel: kurze Form (nur Symbol) bei Breite unter 600px oder Höhe unter 500px, sonst Symbol und Wort; `aria-label`
  trägt den Namen für Vorleser. Die Ampel im Gesangstrainer zeigt am Handy nur Punkt und 🎙, das Wort nur bei „stumm?“ und
  „Mikrofon weg“. Die Leiste klebt auf Übung und Gesang, auf Startseite und Handbuch nicht.
- Die Segmente einer Wahl (`.seg`) zählen als ein Bedienelement und liegen weiter Rand an Rand; die Tonfolge im
  Gesangstrainer und die Leiste unten haben 8px Abstand. Das Messskript startet seinen Server selbst und zählt Fließtext-Links
  im Handbuch nicht.
- Technik: `tests/kopf.test.mjs` prüft Aufbau und „?“-Ziel jeder Seite, die kurze und lange Form und die Touch-Blöcke der
  Stylesheets; `tests/kontrast.test.mjs` hat Paare für die Kopfleiste. Handbuch (Übersicht „Die Kopfleiste“, `ueben.html`-Skizze und
  Legende, `gesang.html`, `einstellungen.html`), `GESTALTUNG.md` (2, 3.1, 7.1, 7.3, 10, 11, G-7, 14) und der Skill `seite-ansehen`
  sind nachgezogen.

**Stufe 3 (Übung quer) umgesetzt am 2026-12-21** (Zweig `layout-quer`). Gemessen mit
`tools/layout-pruefen.cjs` bei 844×390 (vorher `main`, nachher Zweig):

| Seite | Kopf plus Schritt-Zeile | Leiste unten | Kopf plus Leiste | Blatt (von 390px) | Meldungen |
|---|---|---|---|---|---|
| Übung sopran / gitarre / Schüttelei | 105 → **50** | 53 → 49 | 158 → **99** | 232 → **291** | – |
| Übung ohne Stimme | 52 → 50 | 53 → 49 | 105 → 99 | 285 → 291 | – |

Alle Seiten und Zustände zusammen (390×844 und 844×390): keine Fläche unter 44px, kein Abstand unter 8px, kein Überlauf. Hochkant
ist unverändert (Kopf 56, mit Schritt-Zeile 109, Leiste 72px). Streifen-Tippfläche: quer 45–46px, hochkant 44–45px (vorher 42 bzw. 30).

Abweichungen und Einzelheiten:

- **Eine Zeile (E-5)** ab Breite 600px und unter 500px Höhe: `.kopfbereich` wird ein Raster, `.kopf`, `.schrittzeile` und die Lernpfad-Zeilen
  lösen ihre Kästen auf (`display: contents`), ihre Bedienelemente stehen nebeneinander (`viewer.css`, kein Eingriff in HTML oder
  `viewer.js`). Der Name des Schritts schrumpft mit „…“, alles Antippbare behält seine Größe; geprüft bei 600, 640, 667, 844 und 915px
  Breite. Schmaler als 600px bleibt es bei den zwei Zeilen von Stufe 1. Die Leiste schmäler (2 statt 4px Innenabstand oben und unten), der
  Titel zeigt quer nur den Namen („Sopran“, das Stück steht nicht mehr daneben), die Schritt-Zeile ist dunkel wie die Kopfleiste; die
  Schrittliste und die Ergebniszeile stehen darunter über die ganze Breite. Beim freien Üben steht „Sopran · Frei üben · …“ und
  „zum Lernpfad“ an der Stelle von „weiter ▶“.
- **Leere Streifenplätze (E-4):** `streifen.js` zeichnet vor der ersten Aufnahme einer Zeile nichts; der Platz bleibt frei. Weil der unsichtbare
  Streifen sonst Tipps verschluckt hätte, gilt ein Tipp auf einen Streifen ohne Urteil an dieser Stelle dem Blatt (setzt den Strich), nicht
  mehr „nichts“ (`tippStreifen` in `viewer.js`, nur diese Zeile).
- **Tippfläche der Streifen (L-13):** Der Canvas bekommt oben und unten ein unsichtbares Polster (`tippPolster`), bis die Fläche 44px hoch
  ist; es nimmt zuerst die freie Lücke über der Zeile. Wo die nicht reicht (hochkant, erste Zeilen: bis zu 15px), geht der Rest nach unten
  über die Notenzeile: dort gilt ein Tipp auf eine bewertete Note als Hinweis statt als „Strich setzen“. Die Zeichnung und der Platz der
  Notenzeilen ändern sich nicht. Das Messskript zählt die Streifen jetzt als antippbare Fläche.
- Technik: `tests/quer.test.mjs` (keine Grundlinie ohne Aufnahme mit künstlichem Zeichenkontext, `tippPolster`, Aufbau des
  Querformat-Blocks); Handbuch (`ueben.html`: Abschnitt „Am Handy quer“ mit Skizze, Skizze hochkant ohne graue Grundlinie;
  `rueckmeldung.html`: Streifen und Tippfläche), `GESTALTUNG.md` (7.3, 7.4, 10) und der Skill `seite-ansehen` sind nachgezogen.

**Stufe 2 (Gesang) umgesetzt am 2026-12-21** (Zweig `layout-gesang`). Gemessen mit
`tools/layout-pruefen.cjs` bei 390×844, Übung wie die Spielenden sie wählen (vorher `main`, nachher Zweig):

| Übung | „Start“ vorher → nachher | Kurve bis vorher → nachher | Kurvenhöhe | Rückmeldung im Bild |
|---|---|---|---|---|
| Zufall | 1164–1209 → **bis 281px** | 1073 → **735px** | 393px | ja |
| Sequenz | 1232–1277 → **bis 281px** | 1114 → **735px** | 339px | ja |
| Lied | 1230–1275 → **bis 281px** | 1112 → **735px** | 339px | ja |
| Frei singen | 892–937 → **bis 270px** | 821 → **718px** | 440px | ja |

Anzeige, Knöpfe und die ganze Kurve stehen in allen vier Übungen ohne Scrollen im Bild (auch bei `?part=…&von=…&bis=…`);
die Zeile der Wahl ist höchstens zwei Zeilen hoch (38,3px; der längste Fall „Lied · Stille Nacht · Alt 1 · T7–9 · Holder Knabe im
lockigen Haar“ bei 390 und 360px Breite). Das Messskript meldet nichts (hochkant und quer, alle Seiten und Zustände). Aufgeklappt
(„ändern ▾“) beginnt „Start“ bei ca. 726px und die Kurve (260px) liegt unter dem Bildschirmrand – gewollt, man klappt zum Ändern
auf und wieder zu.

Abweichungen und Einzelheiten:

- **Tonfolge** (Sequenz, Lied) steht zwischen den Knöpfen und der Kurve, nicht zwischen Anzeige und Knöpfen: E-7 nennt sie
  nicht, sie gehört zur Kurve. Der Platz (44px) bleibt auch vor „Start“ reserviert.
- **Aufgeklappt** steht „Zielton beim Singen leise mitklingen lassen“ jetzt vor „Genauigkeit“ (bisher danach), damit Genauigkeit
  und Kammerton wie verlangt zuunterst stehen; sonst ist es wie heute.
- **Zeile der Wahl:** Titel bis zum ersten Beistrich („Stille Nacht“), Stimme ohne Klammerzusatz („Sopran“ statt „Sopran
  (Melodie)“), Teil so wie im Auswahlfeld („ganzes Lied“, „T7–9 · Holder Knabe im lockigen Haar“); „Sequenz“ nennt Stimmlage und Namen
  der Sequenz ohne „Stufe n“; „Frei singen“ ohne Stimmlage, wie in der Tabelle 4.4. Der Text entsteht in `wahlZeile()` in
  `docs/js/tonziel.js` (Test `tests/gesang-aufbau.test.mjs`). Zu lang: höchstens zwei Zeilen (`line-clamp`, ganzer Text im Tooltip);
  unter 380px Breite .86rem, damit auch dort die längsten Teile in zwei Zeilen bleiben. Aufgeklappt wechselt „ändern ▾“ zu „ändern ▴“.
- **Technik:** Die Einstellungen sind ein `<details>` (kein neuer Zustand im `localStorage`, immer eingeklappt beim Laden); nach einem
  Tipp mit Maus oder Finger gibt die Zeile den Fokus ab (wie die Segmente), damit die Leertaste weiter Start/Stopp bleibt. Am Handy
  (`max-width: 760px`) füllt `main` den Bildschirm unter der Kopfleiste und die Kurve nimmt die Resthöhe (260 bis 440px); „So
  funktioniert's“ steht dafür in einem Fuß (`<footer>`) und zählt nicht mit. „Start“ hat dort die volle Breite, „Ton nochmal“ und
  „nächster Ton“ teilen sich die Zeile darunter (Wortlaut unverändert); die Rückmeldung in Worten ist 1,05rem und reserviert zwei
  Zeilen, damit die Kurve nicht springt. Am Rechner (über 760px) bleibt das Layout wie bisher, nur mit der neuen Reihenfolge.
- **Messskript:** Die Gesang-Seiten beginnen mit leerem `vk.gesang` (vorher steckten spätere Zustände im Gedächtnis des Kontexts); die
  Übung wird über die aufgeklappte Wahl gewählt und wieder zugeklappt; neue Zustände „Lied von der Übungsseite mit Teil“ und „Zufall bzw.
  Lied, Einstellungen offen“; gemeldet werden jetzt auch „Start nicht im Bild“, „Kurve nicht ganz im Bild“, Zeile länger als zwei Zeilen und eine
  falsche Reihenfolge Anzeige – Knöpfe – Kurve – Rückmeldung.
- **Handbuch** `gesang.html`: neues Kapitel „Aufbau“ mit Skizze (fünf Nummern), „So geht's“, Manöverkritik („unter der Kurve“) und
  Einstellungen nachgezogen; `einstellungen.html` und die anderen Kapitel blieben unberührt (Stufe-Grenze). `GESTALTUNG.md`: 2, 7.2
  (Aufbau Gesangstrainer), 10.

Reihenfolge zu den anderen Konzepten:
- Stufe 1 kommt **nach** Stufe 1 von `kontrast.md` – beide ändern dieselben Regeln (Kopfleiste, `.thema-kopf`,
  `.fertig.an`, `button.prim`).
- Stufe 4 kommt **vor** Stufe 3 von `neues-stueck.md` (Startseite aus der Liederliste) – sonst wird die alte Seite
  erst als Vorlage gebaut und dann umgebaut.

**Stufe 4 (Startseite) umgesetzt am 2026-12-21** (Zweig `layout-start`). Gemessen mit `tools/layout-pruefen.cjs`
bei 390×844 (vorher `main`, nachher Zweig):

| Startseite | vorher | nachher ohne `vk.zuletzt` | nachher mit `vk.zuletzt` |
|---|---|---|---|
| Kacheln im ersten Bild | 6 von 10 | **10 von 10** | 8 von 10 |
| „weiter üben“ | – | – | 167–282px, im Bild |
| erste Kachelreihe | ab 430px | ab 322px, unten bei 406px | ab 450px, unten bei 557px |
| Höhe einer Kachel | 110px | 85px (Klavier mit Zusatz in zwei Zeilen 100px) | bis 107px (mit Stand-Pille) |
| letzte Kachel unten bei | rund 1040px (1,2 Bildschirmhöhen) | **791px (0,94)** | **943px (1,12)** |

Alle Seiten und Zustände zusammen: **keine Meldung** (die Messung der Startseite meldet jetzt auch, wenn „weiter üben“ bzw. die erste
Kachelreihe nicht im ersten Bild liegt oder die Kacheln eines Stücks nach mehr als einer Bildschirmhöhe enden). Quer (844×390) ändert
sich nichts am Aufbau; die Kacheln stehen dort ab 352px, wie bisher außerhalb des ersten Bilds (kein Ziel der Stufe).

Abweichungen und Einzelheiten:

- **Stand auf der Karte** nennt `standText` unverändert („Sopran · Stille Nacht · 7 von 15 Schritten“ statt „Schritt 7 von 15“): das
  ist dieselbe Zahl wie auf der Kachel (erledigte Schritte), der Besitzer sieht sie so an beiden Orten gleich. Ohne Stand nur „Sopran ·
  Stille Nacht“, fertig: „✓ fertig“.
- **`vk.zuletzt`** ist `{ "song": "<Kennung>", "part": "<Stimme>", "t": <ms> }`, geschrieben von `merkeZuletzt` (`kurs.js`) in der
  Init von `viewer.js` (eine Zeile, nur mit Stimme); gelesen von `zuletzt`, das einen beschädigten oder unvollständigen Eintrag als
  „keiner“ behandelt. `weiterKarte` baut Text und Adresse; gibt es das Stück oder die Stimme auf der Startseite nicht, entfällt die Karte.
- **Block je Stück** (für `neues-stueck.md`, Stufe 3): `<section class="song" id="<Kennung>" data-song="<Kennung>" data-kurztitel="<Kurztitel>">`
  mit `h2`, `p.meta`, `.tiles`, `.links` und `details.pdf-liste`; der Kurztitel (`kurztitel` aus `lied.toml`) steht auf der Karte „weiter
  üben“. Der Aufbau ist in `tests/startseite.test.mjs` festgehalten. Stimmen, die im Block doppelt heißen (zwei Ukulelen), erhalten
  auf der Karte den Zusatz in Klammern („Ukulele (low G)“).
- Die Zwischenüberschrift „📄 Noten“ entfällt (der Absatz nach E-9 ist weg, „Noten ansehen und anhören“ steht direkt unter den
  Kacheln); „🎵 Üben mit dem Trainer – wähle deine Stimme:“ bleibt, am Handy kleiner. Der Satz beim Gesangstrainer bleibt wie heute (E-11 kommt mit
  `neues-stueck.md`, Stufe 3); die Karte ist schmaler (weniger Innenabstand, Überschrift 1,3rem).
- Am Handy nehmen die beiden Knöpfe der Noten die volle Breite (44px hoch, Abstand 8px), „weiter üben“ ist 52px hoch.
- **Fehler aus früherer Prüfung behoben:** `.btn.primary` bekam im dunklen Schema keine Akzent-Fläche, weil
  `:root[data-thema="dunkel"] .btn` (0,3,0) die Regel `.btn.primary` (0,2,0) schlug; die dunkle Regel gilt jetzt nur für
  `.btn:not(.primary)`. `tests/kontrast.test.mjs` prüft das (schlägt mit der alten Regel fehl) und hat ein Paar für den Akzent-Link
  „Was steht im PDF?“ auf `--card` dunkel.
- Technik: `tests/kurs.test.mjs` (gemerkt, gelesen, beschädigt, Text der Karte), `tests/startseite.test.mjs` (Aufbau). Handbuch (Überblick,
  „Weiter üben“, Kacheln, PDF-Liste) und `GESTALTUNG.md` (2, 5, 7.1, 7.2, 9) nachgezogen. Der Versionsstempel ist in diesem Zweig
  noch nicht gesetzt.

### Nachtrag 2026-12-23: Messskript auf null, Schüttelei-Karte am Handy

`tools/layout-pruefen.cjs` meldete auf `main` 155 Stellen (hochkant und hochkant-klein 148, quer 6, quer-klein 1) und endete
mit Exit 1; eine neue Verschlechterung wäre nicht aufgefallen. Grenzwerte (44px, 8px, eine Bildschirmhöhe) sind unverändert.

| Ursache | Art | Geändert |
|---|---|---|
| Link „Ralf Behrens“ in der Metazeile 19–20px hoch | Fehler | Auf Touch 13px senkrechter Innenabstand am inline-Link: 45–46px, Zeilen und Kacheln unverändert |
| „erste Kachelreihe“ je Stück gemeldet | Messfehler | „weiter üben“ bzw. erste Kachelreihe zählt nur beim obersten Stück |
| „Kacheln … nach mehr als einer Bildschirmhöhe“ ab Seitenanfang gemessen (8 Stücke) | Messfehler | Oberstes Stück wie bisher (vor 2 × Bildschirmhöhe), jedes weitere: vom Anfang seines Blocks höchstens eine Bildschirmhöhe |
| Mit Abzeichen-Reihe ohne „weiter üben“ endet die erste Kachelreihe bei 924 statt 844px | gewollt ([`abzeichen.md`](abzeichen.md), E-7) | Im Werkzeug wird der gemessene Platz der Reihe abgezogen, höchstens 80px (ihr heutiger Platz), damit eine wachsende Reihe auffällt; das Layout bleibt |

Die Kachel-Regeln der Startseite gelten im Werkzeug nur bei 390×844, wie in der Tabelle oben festgelegt; „weiter üben“ im
ersten Bild wird in beiden Hochformaten geprüft (390×844 und 375×667).

**Schüttelei-Karte** (vorher bei 390 / 375 / 360px Breite: 227 / 218 / 209px seitlich, dazu Scrollen im Rahmen, 173px bei 390):
`applyZoom` rechnete die Handy-Vorgabe 160 % nur bei der Lochzeile auf „ganze Breite“, der Rahmen war niedriger als die Karte, und
die Karte braucht rund 580px. Jetzt gilt „ganze Breite“ auch für die Karte, der Rahmen folgt ihrer Höhe, und unter 590px Rahmenbreite
gibt der Viewer einen schmalen Stil hinein (`GESTALTUNG.md`, 7.2). Kleiner als ganze Breite wird die
Karte am Handy nie: mit gemerkten 100 % wäre sie sonst 224px breit gewesen (unbetonte Silben 8,7px). Die Ei-Zellen sind am Handy
schmaler als 44px und enger als 8px (bewusste Ausnahme, `GESTALTUNG.md`, 7.2). Nachher bei allen drei Breiten: nichts seitlich, nichts im Rahmen;
Rahmen 355×827 / 341×787 / 327×763px; bei 360px betonte Silben 16,7px, unbetonte 12,8px. Am Rechner (1280×900) und quer (844×390)
unverändert; ein schmales Fenster (800×900) zeigt die Karte jetzt ohne Scrollen im Rahmen, und am kleinen iPhone quer (667×375)
steht sie in voller Breite statt 393px breiter als der Bildschirm. Geprüft in Chrome ohne Fenster, nicht am echten Gerät.

## 7 Entscheidungen

Entschieden am 2026-12-21 (Formular im Chat, drei Runden). Offen ist nichts mehr. Anlass: Vorgabe des Besitzers
„usability und übersicht sind hier extrem wichtig“.

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Gesang-Einstellungen) | Einstellungen im Gesangstrainer immer eingeklappt als Zeile mit der Wahl, „ändern ▾“ klappt auf? | **Ja, immer eingeklappt** (Tabelle in 4.4) – statt offen und nur kompakter. |
| E-2 (Weiter üben) | Oben auf der Startseite eine Karte „weiter üben“ mit der zuletzt geübten Stimme? | **Ja** – statt mit den Kacheln zu beginnen. |
| E-3 (Hell/Dunkel) | Am Handy nur Symbol ☾/☀ in der Kopfleiste – oder ins „Mehr“-Menü? | **Nur Symbol** an derselben Stelle; am Rechner mit Wort – statt im „Mehr“-Menü. |
| E-4 (leere Streifenplätze) | Die graue Leiste über jeder Notenzeile vor der ersten Aufnahme weglassen? | **Weglassen**, der Platz bleibt frei – statt des Hinweises „hier kommt die Rückmeldung“ (bisher Absicht nach `trainer.md`). |
| E-5 (Übung quer) | Im Querformat Kopf und Schritt-Zeile zu einer Zeile, Leiste unten – oder Leiste rechts senkrecht? | **Eine Zeile, Leiste bleibt unten** – statt Leiste rechts (passt nicht auf Geräte mit 360px Höhe, größerer Umbau). |
| E-6 (Hilfe) | „?“ in jeder Kopfleiste zum passenden Handbuch-Kapitel? | **Ja**; „So funktioniert's“ im Gesangstrainer bleibt zusätzlich – statt Hilfe nur im „Mehr“-Menü. |
| E-7 (Gesang-Reihenfolge) | „Start“ und die anderen Knöpfe über die Kurve, direkt unter die Anzeige? | **Ja, über die Kurve** – statt darunter wie heute. |
| E-8 (Kopf überall) | Dunkle Kopfleiste auch auf Startseite und Handbuch? | **Ja, überall**; die Startseite behält ihren Titel als Überschrift darunter – statt hellem Kopf auf diesen beiden Seiten. |
| E-9 (Erklärtext Startseite) | Den Absatz „Du übst am Notenblatt …“ unter den Kacheln weglassen? | **Weglassen** – statt ihn zu behalten oder auf einen Satz zu kürzen. |
| E-10 (Kacheln) | Kacheln am Handy: zwei Spalten, niedriger – oder drei Spalten? | **Zwei Spalten, niedriger** (ca. 90px) – statt drei Spalten mit gebrochenem Text und einer einzelnen Kachel. |

Von Claude entschieden (Technik, Widerspruch möglich): neuer Schlüssel `vk.zuletzt` für „weiter üben“; die
Einstellungen im Gesangstrainer brauchen kein Gedächtnis, weil sie immer eingeklappt sind; Titel am Handy nur mit dem
Namen (4.1); Messskript unter `tools/` statt Test in `node --test`; Reihenfolge der Stufen zu `kontrast.md` und
`neues-stueck.md` (Abschnitt 6).
