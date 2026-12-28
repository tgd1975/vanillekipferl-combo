# Konzept: Steuerung mit dem Fußpedal

Stand: 2026-12-21 · Status: **umgesetzt am 2026-12-21; Annahmen (E-1 bis E-7, A-1 bis A-9) offen; Probe mit dem echten Pedal erledigt (TD-24) – bleibt bis dahin in `offen/`; E-9 (Einzählen beim Abspielen) und E-10 (Pedal C in „Ton für Ton“) umgesetzt am 2026-12-28** · betrifft
`docs/viewer/` (`viewer.js`, `viewer.css`), `docs/gesang/` (`gesang.js`, `gesang.css`), neues Modul `docs/js/pedal.js`,
neue Konfiguration `docs/pedal/vanillekipferl-combo.json`, `docs/handbuch/`, `tests/`

## 1 Ziel

Wer übt, hat die Hände am Instrument. Mit dem 4-Tasten-Pedal (AwesomeStudioPedal, Projekt
`~/Projekte/AwesomeStudioPedal`) steuert man alles, was beim Üben direkt gebraucht wird – Start, Stopp, Neustart,
weiter, zurück –, ohne Bildschirm und Maus zu berühren. Jeder Pedaldruck zeigt kurz auf der Seite, was er ausgelöst
hat. Eine fertige Konfigurationsdatei fürs Pedal liegt bei und ist im Handbuch verlinkt.

Nicht Ziel:
- Mikro-Check, Startseite und Handbuch mit dem Pedal bedienen (das Notenblatt ohne Stimme nur Abspielen, E-1);
- Einstellungen (Tempo, Spuren, Schleife) per Pedal ändern;
- Web Bluetooth oder MIDI – das Pedal ist eine gewöhnliche Bluetooth-Tastatur, die Seite hört nur auf Tasten;
- Änderungen am Pedal-Projekt selbst (die Datei kann später als Beitrag in dessen Galerie `profiles/4-button/`).

## 2 Ausgangslage

Gelesen am 2026-12-21 im Pedal-Projekt (Code, `docs/builders/KEY_REFERENCE.md`, `data/profiles.schema.json`):

| Nr. | Befund | Folge |
|---|---|---|
| P-1 (Tastatur) | Das Pedal meldet sich per Bluetooth LE als Tastatur; Tasten A–D senden je eine Taste (Drücken und sofort Loslassen). Kein Gedrückthalten, keine Tastenkombinationen. | Die Seite wertet nur `keydown` aus. |
| P-2 (Verzögerung) | Ein einfacher Druck kommt erst nach dem Doppeldruck-Fenster von 300 ms an. Langdruck (ab 500 ms) löst die Hauptaktion **zusätzlich** aus, Doppeldruck unterdrückt sie. | Langdruck ist unbrauchbar; Doppeldruck nur für Seltenes. Start einer Aufnahme kommt 300 ms später – unkritisch, der Trainer zählt ohnehin ein. |
| P-3 (Tastenbelegung) | Buchstaben hängen an der Tastaturbelegung des Geräts (deutsch: y/z vertauscht); Medientasten fängt oft das Betriebssystem ab; F13–F24 heißen je nach System anders. | Nur Tasten, die überall gleich ankommen: Bild auf/ab, Pos1, Ende, Leertaste. |
| P-4 (Hochladen) | Hochladen einer `profiles.json` ersetzt **alle** Profile auf dem Pedal (bis zu 7). | Die Datei enthält nur unser Profil; das Handbuch sagt deutlich, dass vorhandene Profile dabei verschwinden. |
| P-5 (heute) | Übungsseite: Leertaste = anhören/stopp, `r` = aufnehmen/stopp, Esc = Popup zu. Gesangstrainer: Leertaste = Start/Stopp, `n` = nächster Ton, `t` = Ton nochmal. | Die Leertaste bleibt, was sie ist; die anderen Tasten kommen dazu. |

## 3 Belegung

Ein Profil „01 Vanillekipferl“, gleich auf beiden Seiten – die Bedeutung folgt der Seite:

| Pedal | Taste | Übungsseite (mit Stimme) | Gesangstrainer |
|---|---|---|---|
| A | Bild auf (`PageUp`) | zurück: voriger Schritt im Lernpfad | Ton nochmal |
| B | Bild ab (`PageDown`) | weiter: nächster Schritt | nächster Ton |
| C | Pos1 (`Home`) | Aufnehmen; läuft die Aufnahme, sofort von vorn mit Einzählen (nie Stopp); im Schritt „Anhören“ (ohne Aufnahme) Abspielen bzw. von vorn, ebenfalls mit Einzählen (E-9); in „Ton für Ton“ (Lagenstücke) zuhören ohne Einzählen, beim Zuhören zurück zur ersten Note (E-10) | Start; läuft die Übung, von vorn |
| D | Ende (`End`) | „fertig“ für das Stück umschalten | – |
| – | Leertaste (nur Tastatur) | Start/Stopp der Aufnahme (E-7) | Start/Stopp |

Belegung nach E-8 (2026-12-21); bis dahin A zurück, B Neustart, C Leertaste, D weiter, D doppelt „fertig“.

- **Notenblatt ohne Stimme** (`?song=…&sheet=…`, E-1): C spielt ab, läuft es, von vorn (bzw. ab Beginn der Schleife), mit
  Einzählen (E-9); die
  Leertaste ist Abspielen/Pause; A, B und D bleiben dem Browser und blättern das Notenblatt.
- Läuft gerade etwas, beendet „zurück“ und „weiter“ es zuerst.
- Die Tasten wirken nicht, solange ein Eingabefeld oder eine Auswahlliste den Fokus hat und solange ein Popup oder der
  Mikro-Check offen ist (dort schließt Esc wie heute). Sie scrollen die Seite nicht.
- Mit einer normalen Tastatur funktioniert dasselbe – die Tasten sind kein Geheimnis des Pedals.

## 4 Auf der Seite

- **Rückmeldung je Druck:** Der ausgelöste Knopf leuchtet kurz auf (wie beim Antippen), dazu erscheint unten in der
  Mitte für etwa 1 s ein kleiner Hinweis mit Symbol und Wort („⏮ zurück“, „↻ Neustart“, „▶ Start“, „■ Stopp“,
  „⏭ weiter“, „✓ fertig“). Wer auf die Noten schaut, sieht so, dass der Fuß angekommen ist.
- **Geht gerade nicht:** Gibt es nichts zu tun (erster Schritt und „zurück“), zeigt der Hinweis das kurz durchgestrichen
  bzw. mit „–“, statt still nichts zu tun.
- Farben und Größen nach `GESTALTUNG.md` und `../erledigt/kontrast.md`; der Hinweis verdeckt weder Notenzeile noch Leiste unten.
- **Handbuch:** neues Kapitel „Fußpedal“ (`docs/handbuch/pedal.html`) mit der Tabelle aus Abschnitt 3, dem Download
  der Datei, den Schritten zum Hochladen (App „Import“ und „Upload Profiles“ oder Web-Profile-Builder) und der Warnung
  aus P-4. Übung und Gesang verweisen in ihren Kapiteln mit einem Satz darauf.

## 5 Konfigurationsdatei

`docs/pedal/vanillekipferl-combo.json` – liegt unter `docs/`, damit das Handbuch sie zum Herunterladen anbietet.
Format nach `data/profiles.schema.json` des Pedal-Projekts (`_meta` mit `id`, `author`, `tags`, `tested`; ein Profil
mit `name`, `description`, Tasten A–D; Aktionen `SendCharAction` mit `KEY_PAGE_UP`, `KEY_HOME`, `" "`,
`KEY_PAGE_DOWN`, Doppeldruck an D `KEY_END`; jede Aktion mit `name`). Namen und Beschreibung auf Deutsch – die Combo
liest sie in der App. Ein Test prüft die Datei gegen eine Kopie des Schemas und, dass ihre Tasten genau die sind, die
`docs/js/pedal.js` kennt.

## 6 Stufen der Umsetzung

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Pedal) | Modul `docs/js/pedal.js` (Taste → Aktion, ohne Browser, mit Test), Anbindung in Übungsseite und Gesangstrainer, Rückmeldung je Druck, Konfigurationsdatei samt Test, Handbuch-Kapitel | `node --test` prüft Belegung und Datei; mit der Tastatur nachgestellt löst jede Taste auf beiden Seiten die Aktion aus Abschnitt 3 aus, mit sichtbarer Rückmeldung, hell und dunkel; in Eingabefeldern und Popups passiert nichts |

Reihenfolge: nach Layout Stufe 1 (Kopf und Daumen), vor Layout Stufe 2 – beide ändern Knöpfe in Kopf und Leiste.

Was nur der Besitzer prüfen kann: das echte Pedal am Rechner, Handy und Tablet (Zeile „Für dich“ in `TODO.md`).

**Stufe 1 umgesetzt am 2026-12-21** (Zweig `pedal`, aufbauend auf `layout-kopf`). `docs/js/pedal.js`: die fünf Tasten
(`TASTEN`), Gesichter des Hinweises (`ANZEIGE`), `tasteVon` (ohne Strg/Alt/Meta/Umschalt, ohne Gedrückthalten), `gesperrt`
(Eingabefeld, Auswahlliste, Text, offenes Popup, offener Dialog) und `verarbeite` (die Seite antwortet je Aktion `false` oder mit
Knopf und Gesicht). `docs/js/pedalanzeige.js` hängt `keydown` an, fängt die Tasten ab (`preventDefault`; die Leertaste auch beim
Loslassen, damit ein fokussierter Knopf nicht zusätzlich klickt), zeigt den Hinweis (1 s) und lässt den Knopf aufleuchten (450 ms);
Stil in `docs/pedal.css` (Farben der Kopfleiste, nichts Neues) und `.pedal-an` in `viewer.css`/`gesang.css`. Übungsseite und
Gesangstrainer geben ihre Handgriffe in `pedalSeite()` an (nur Übung mit Stimme; `r`, Esc, `n`, `t` und beim Noten-Ansehen
ohne Stimme die Leertaste bleiben wie sie sind). `docs/pedal/vanillekipferl-combo.json` nach Abschnitt 5, geprüft in
`tests/pedal.test.mjs` gegen `tests/profiles.schema.json` (Kopie des Schemas) mit einem kleinen eigenen Prüfer
(`tests/jsonschema.mjs`) und gegen die Tasten von `pedal.js`; Kontrast-Paare des Hinweises und der Ringe in
`tests/kontrast.test.mjs`. Handbuch `docs/handbuch/pedal.html` samt Navigation in allen Kapiteln, Kachel im Überblick, Verweis in
`ueben.html` (Abschnitt „Tasten und Fußpedal“) und `gesang.html`; `GESTALTUNG.md` Abschnitt 2, 7.6, 8; `README.md`.
`tools/stempel.py` stempelt `pedal.css` mit; `tools/layout-pruefen.cjs` kennt das neue Kapitel. Mit Playwright (Chrome, hell und
dunkel, 1280×900 und 390×844) jede Taste auf beiden Seiten gedrückt: Aktion, Hinweis, Knopf, kein Scrollen, kein Klick auf den
Knopf mit Fokus (auch `?`-Link), nichts bei offenem Popup, Mikro-Check und in der Auswahlliste, keine Konsolenfehler.

Abweichungen und Annahmen der Umsetzung (die Regie nennt sie dem Besitzer; Widerspruch ändert sie):

| Nr. | Was | Warum |
|---|---|---|
| A-1 (Leertaste mit Aufnahme) | ~~Die Leertaste startet im Lernpfad bei einem Schritt mit Aufnahme **Aufnehmen** …~~ Überholt durch E-7 (2026-12-21): mit Stimme startet die Leertaste immer **Aufnehmen**, ohne Stimme Abspielen/Pause. | Pedal C und die Leertaste der Tastatur sind nicht zu trennen. |
| A-2 (Leertaste bei offenem Popup) | Bei offenem Popup, Dialog oder Feld mit Fokus wirkt die Leertaste nicht mehr als „Start“ (früher: startete das Abspielen und schloss das Popup), sondern wie gewohnt auf das Element mit dem Fokus. | Abschnitt 3: bei offenem Popup tun die Pedaltasten nichts. |
| A-3 (zurück/weiter am Rand) | „zurück“ im ersten Schritt, „weiter“ im **letzten** Schritt und beide beim freien Üben gehen nicht („– geht gerade nicht“) und stoppen dabei nichts. Der Knopf „weiter ▶“ finge im letzten Schritt von vorn an. *(Geändert am 2026-12-25, „zuerst alles langsam“: solange ein langsamer Schritt offen ist, führt „weiter“ auch vom letzten Schritt dorthin; im einzigen noch offenen langsamen geht es nicht, mit dem Hinweis „Zuerst langsam: …“.)* | Abschnitt 4 nennt „erster Schritt und zurück“; die Entsprechung beim letzten Schritt und im freien Üben ist die zurückhaltende Wahl. |
| A-4 (Neustart) | Neustart verwirft eine angefangene Aufnahme (wird nicht ausgewertet, kein Eintrag im Lernpfad); läuft nichts, zeigt der Hinweis „▶ Start“. Im Gesangstrainer startet er die Übung von vorn (Zufall: derselbe Zielton noch einmal, Sequenz und Lied ab dem ersten Ton). | „stoppt und startet … von vorn“ – ein Neustart soll nicht die halbe Aufnahme werten. |
| A-5 (Gesangstrainer „läuft etwas“) | „zurück“ und „weiter“ beenden dort nichts: Ton nochmal und nächster Ton wirken innerhalb der laufenden Übung, wie die Knöpfe. „Ton nochmal“ geht auch, wenn gerade nichts läuft, solange ein Zielton da ist (nicht bei „Frei singen“); „nächster Ton“ nur während geübt wird. | So sind sie auf der Seite schon belegt (`t`, `n`). |
| A-6 (Wortlaut) | Hinweis im Gesangstrainer für A: „🔊 Ton nochmal“ (nicht „⏮ zurück“); „fertig“ wieder aufgehoben: „☐ nicht fertig“; Geht-nicht: Wort durchgestrichen und „– geht gerade nicht“; „Ende“ im Gesangstrainer wird abgefangen (kein Scrollen) und als „✓ fertig – geht gerade nicht“ gezeigt. | Das Konzept nennt sechs Wörter; diese vier Fälle kamen dazu. Zurückhaltend: Wörter der Seite, die es schon gibt. |
| A-7 (Lage des Hinweises) | Fest unten in der Mitte, am Handy über der festen Leiste der Übungsseite (`--pedal-unten`), ohne Klicks abzufangen. Er liegt eine Sekunde über dem unteren Teil des Blatts – die Zeile, die gerade dran ist, steht beim Mitscrollen oben. Im Gesangstrainer deckt er bei 900px Höhe die Knopfreihe (Start …) an; die Knöpfe wandern mit Layout Stufe 2 über die Kurve. | Eine feste Stelle ist ablesbar; ein Platz, der nie etwas deckt, ist bei einer scrollenden Seite nicht zu haben. |
| A-8 (Datei) | `_meta.tested` sagt ehrlich „Tasten im Browser nachgestellt; am echten Pedal noch nicht geprüft“; Profilname „01 Vanillekipferl“; Namen der Tasten auf Deutsch, ohne „— KEY_…“ wie in den Beispielen. | Abschnitt 5; die Namen liest die Combo in der App. |
| A-9 (Handbuch) | Die Schritte der Pedal-App („Connect to pedal“, „↑ Import“, „Upload“, „Upload Profiles“, „Share“) stammen aus `docs/builders/APP.md` und `docs/musicians/PROFILES.md` des Pedal-Projekts, nicht aus dem Ausprobieren. | Pedal-Projekt nur gelesen. |

## 7 Entscheidungen

Der Besitzer war bei der Ausarbeitung nicht da („bei fragen mach annahmen und präsentiere mir am ende die annahmen“).
Alle Punkte sind Annahmen der Regie vom 2026-12-21 und werden ihm am Ende vorgelegt; Widerspruch ändert sie.

| Nr. | Frage | Annahme |
|---|---|---|
| E-1 (Seiten) | Welche Seiten hören aufs Pedal? | **Übungsseite mit Stimme, Gesangstrainer und – nur zum Abspielen (B, C) – das Notenblatt ohne Stimme**; Mikro-Check und Startseite nicht. *Besitzer 2026-12-21: „abspielen bei …?song=stille-nacht&sheet=gitarre … also kontextabhängige Belegung“.* |
| E-2 (Tasten) | Welche Tasten sendet das Pedal? | **Bild auf, Pos1, Leertaste, Bild ab, Ende** (P-3) – statt Buchstaben, Medien- oder F-Tasten. |
| E-3 (Belegung) | Was tun A–D? | **zurück, Neustart, Start/Stopp, weiter** (Abschnitt 3) – Reihenfolge wie bei einem Player: links zurück, rechts weiter, dazwischen Neustart und Start/Stopp. |
| E-4 (Lang-/Doppeldruck) | Mehr Aktionen über Lang- oder Doppeldruck? | **Nur „fertig“ als Doppeldruck auf D**; kein Langdruck, weil er die Hauptaktion mit auslöst (P-2). |
| E-5 (Rückmeldung) | Wie zeigt die Seite einen Pedaldruck? | **Knopf leuchtet auf, dazu ca. 1 s ein kleiner Hinweis unten mittig** (Abschnitt 4). |
| E-6 (Datei) | Wo liegt die Konfiguration, was enthält sie? | **`docs/pedal/vanillekipferl-combo.json`, nur unser Profil, Download im Handbuch mit Warnung** (P-4) – kein Beitrag ins Pedal-Projekt in diesem Schritt. |
| E-8 (neue Belegung) | Welche Taste tut was, wie schnell? | **Entschieden vom Besitzer 2026-12-21:** „pedal a … prev, pedal b … next, pedal c … record / restart (wenn gerade aufgenommen wird neustart mit einzählen) – bzw. play bei schritt 1 und bei den notenansichten“ und „restart / record soll sofort sein … ich hab da öfters mehrfach klicken müssen“. Umgesetzt: A Bild auf, B Bild ab, C Pos1 (stoppt nie), D Ende „fertig“ (Annahme der Regie: D war nicht genannt, „fertig“ bleibt am Pedal, ohne Doppeldruck). „Sofort“: ein Start wartet auf ein Mikrofon, das sich gerade neu verbindet (bisher Ablehnung „gleich nochmal“), und startet bei mehreren Tritten genau einmal. Nicht änderbar hier: das Pedal schickt jeden Tritt erst nach 300 ms und schluckt zwei Tritte innerhalb dieser Zeit (Firmware, `src/esp32/src/button.cpp`). |
| E-9 (Einzählen beim Abspielen) | Zählt ein Abspielen per Pedal ein? | **Entschieden vom Besitzer am 2026-12-28:** „warum kann ich das pedal hier nicht so verwenden wie bei canon in d? ... zurücksetzen macht kein einzählen ... das ist eher ... doof“. Jedes Abspielen, das Pedal C (Pos1) auslöst – Start wie Neustart, auf allen Stücken und auf dem Notenblatt ohne Stimme –, zählt wie beim Aufnehmen einen Takt ein (Klicks und große Zahl, auch bei ausgeschaltetem Metronom). Der Knopf ▶ und die Leertaste beginnen weiter sofort; bei einer Schleife wird beim Abspielen nur vor der ersten Runde eingezählt. |
| E-10 (Pedal C in „Ton für Ton“) | Was tut C in der Übungsart ohne Tempo? | **Aus dem Auftrag zu „Ton für Ton“, 2026-12-28:** C startet das Zuhören ohne Einzählen (es gibt kein Tempo); während des Zuhörens sofort zurück zur ersten Note, alle Zähler auf 0 (nie Stopp, wie beim Aufnehmen). A und B wechseln den Schritt, D schaltet „fertig“ um, wie sonst. |
| E-7 (Übung „Hauptsache“) | Was startet C auf der Übungsseite? | **Entschieden vom Besitzer 2026-12-21: mit Stimme immer Aufnehmen** – „das wichtigere von aufnehmen und abspielen ist aufnehmen, weil es ja darum hier geht“; Abspielen gibt es am Knopf. Ohne Stimme (Notenblatt) Abspielen. ~~Annahme vorher: der im Schritt hervorgehobene Knopf.~~ |
