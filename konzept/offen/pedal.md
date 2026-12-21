# Konzept: Steuerung mit dem Fußpedal

Stand: 2026-12-21 · Status: **entschieden per Annahme (Abschnitt 7), noch nicht umgesetzt** · betrifft
`docs/viewer/` (`viewer.js`, `viewer.css`), `docs/gesang/` (`gesang.js`, `gesang.css`), neues Modul `docs/js/pedal.js`,
neue Konfiguration `docs/pedal/vanillekipferl-combo.json`, `docs/handbuch/`, `tests/`

## 1 Ziel

Wer übt, hat die Hände am Instrument. Mit dem 4-Tasten-Pedal (AwesomeStudioPedal, Projekt
`~/Projekte/AwesomeStudioPedal`) steuert man alles, was beim Üben direkt gebraucht wird – Start, Stopp, Neustart,
weiter, zurück –, ohne Bildschirm und Maus zu berühren. Jeder Pedaldruck zeigt kurz auf der Seite, was er ausgelöst
hat. Eine fertige Konfigurationsdatei fürs Pedal liegt bei und ist im Handbuch verlinkt.

Nicht Ziel:
- Mikro-Check, Startseite, Handbuch und Noten-Viewer ohne Stimme mit dem Pedal bedienen;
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
| B | Pos1 (`Home`) | Neustart: stoppt und startet den Abschnitt von vorn, im selben Modus (anhören oder aufnehmen); steht nichts, wie C | Neustart: die Übung (Zufall, Sequenz, Lied) von vorn |
| C | Leertaste | Start/Stopp der Hauptsache des Schritts – des Knopfs, der im Schritt hervorgehoben ist (anhören oder aufnehmen) | Start/Stopp |
| D | Bild ab (`PageDown`) | weiter: nächster Schritt | nächster Ton |
| D doppelt | Ende (`End`) | „fertig“ für den Schritt umschalten | – |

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

## 7 Entscheidungen

Der Besitzer war bei der Ausarbeitung nicht da („bei fragen mach annahmen und präsentiere mir am ende die annahmen“).
Alle Punkte sind Annahmen der Regie vom 2026-12-21 und werden ihm am Ende vorgelegt; Widerspruch ändert sie.

| Nr. | Frage | Annahme |
|---|---|---|
| E-1 (Seiten) | Welche Seiten hören aufs Pedal? | **Übungsseite mit Stimme und Gesangstrainer** – dort wird geübt; Mikro-Check und Startseite nicht. |
| E-2 (Tasten) | Welche Tasten sendet das Pedal? | **Bild auf, Pos1, Leertaste, Bild ab, Ende** (P-3) – statt Buchstaben, Medien- oder F-Tasten. |
| E-3 (Belegung) | Was tun A–D? | **zurück, Neustart, Start/Stopp, weiter** (Abschnitt 3) – Reihenfolge wie bei einem Player: links zurück, rechts weiter, dazwischen Neustart und Start/Stopp. |
| E-4 (Lang-/Doppeldruck) | Mehr Aktionen über Lang- oder Doppeldruck? | **Nur „fertig“ als Doppeldruck auf D**; kein Langdruck, weil er die Hauptaktion mit auslöst (P-2). |
| E-5 (Rückmeldung) | Wie zeigt die Seite einen Pedaldruck? | **Knopf leuchtet auf, dazu ca. 1 s ein kleiner Hinweis unten mittig** (Abschnitt 4). |
| E-6 (Datei) | Wo liegt die Konfiguration, was enthält sie? | **`docs/pedal/vanillekipferl-combo.json`, nur unser Profil, Download im Handbuch mit Warnung** (P-4) – kein Beitrag ins Pedal-Projekt in diesem Schritt. |
| E-7 (Übung „Hauptsache“) | Was startet C auf der Übungsseite? | **Den im Schritt hervorgehobenen Knopf** (anhören oder aufnehmen) – so gilt der Lernpfad, wie er ist; Aufnehmen bleibt zusätzlich auf `r`. |
