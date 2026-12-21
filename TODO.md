# TODO – Vanillekipferl-Combo

Nächste Kennung: TD-46

Aufbau: jede Zeile `- [ ] TD-<n> - **Was:** Befehl oder Link – warum. *(Chat)*`. Kennungen werden hochgezählt und nie
wiederverwendet. Erledigtes wird mit Datum abgehakt und wandert nach „Erledigt“ (neueste zuerst), nie gelöscht.
Überschriften ohne offene Zeile entfallen.

## Für dich

- [ ] TD-45 - **Canon in D ausprobieren:** auf https://tgd1975.github.io/vanillekipferl-combo/docs/ beim Canon eine Gitarre öffnen, das Passwort eingeben und mit der echten Gitarre einen Teil aufnehmen – stimmt die Rückmeldung (Gitarre 2: Töne über dem klingenden Bass zählen nur nach dem Einsatz, Konzept E-10)? Dazu das PDF öffnen (Firefox, Handy) und die Annahmen der Regie prüfen: Fingersatz Gitarre 2 (README des Stücks im privaten Repo), E-10. *(Regie)*
- [ ] TD-43 - **Lagentrainer am Handy ausprobieren:** auf https://tgd1975.github.io/vanillekipferl-combo/docs/lagen/ ein paar Runden in der 0., 2., 5. und 7. Lage spielen – klingt der Zupfton, lässt sich mit dem Daumen gut tippen, passt das Tempo der Punkte (unter 2 s volle Punkte)? Was stört, einfach in den Chat. Bisher nur per Skript im Chrome ohne Fenster durchgespielt. *(Lagentrainer)*
- [ ] TD-40 - **Stimmlage messen ausprobieren:** auf https://tgd1975.github.io/vanillekipferl-combo/docs/ die Kachel „Welche Stimmlage habe ich?“ öffnen und die Messung mit deiner eigenen Stimme durchgehen, am Handy und am Laptop – sind die tiefen Vorspieltöne hörbar, passt der Umfang zu deinem Eindruck, stimmen die Texte? Bei Fehlern die Diagnosezeile aus dem Mikro-Check und, wenn du magst, die Probe (WAV) in den Chat. *(Regie)*
- [ ] TD-30 - **Taster D am Pedal reparieren:** Lötstellen, Kabel und Masse-Leitung zum Taster D (GPIO 14) prüfen – das Prüfprogramm zählt dort keinen Druck; bis dahin läuft `docs/pedal/vanillekipferl-combo-3-tasten.json` (ohne „weiter“ und „fertig“). Danach „D nochmal testen“ sagen, dann kommt die 4-Taster-Belegung wieder aufs Pedal. *(Pedal)*
- [ ] TD-25 - **Workflow „neues Stück“ einmal probelaufen lassen:** im Chat „neues Stück: <Titel>“ sagen und auf die Fragen „los“ – der Workflow `neues-stueck` legt das Stück in einem Zweig an, Notenlektor und Prüfer prüfen; bisher nur trocken geprüft (Abnahme aus Stufe 6, braucht dein Wort; am besten gleich mit einem echten neuen Stück). *(Regie)*
- [ ] TD-24 - **Fußpedal ausprobieren:** sobald TD-23 veröffentlicht ist, `docs/pedal/vanillekipferl-combo.json` (Download im Handbuch, Kapitel „Fußpedal“) mit der Pedal-App hochladen – Achtung, ersetzt alle Profile am Pedal – und am Rechner, Handy und Tablet auf der Übungsseite und im Gesangstrainer A–D durchdrücken. *(Regie)*
- [ ] TD-8 - **Mikro-Check in Firefox noch einmal durchgehen:** auf https://tgd1975.github.io/vanillekipferl-combo/docs/ (Stimme wählen, 🎙️ Mikro-Check), sobald der Zweig `mikrocheck` veröffentlicht ist – Schritt 3 (Gesang): zeigt die Nadel, ob du zu hoch oder zu tief bist; Schritt 4 „mit Kopfhörern“: schlägt der Pegelbalken beim Klatschen aus, blinkt „👏 Klatscher gehört“, werden die Punkte grün? Kommt wieder „Nur … von 8“, bitte die Diagnosezeile und den Text der roten Meldung (mit „Abstand zum nächsten Klick“) in den Chat. *(Mikro-Check)*
- [ ] TD-6 - **Am Handy und Tablet ausprobieren:** sobald der Zweig `handy-quer` veröffentlicht ist, auf https://tgd1975.github.io/vanillekipferl-combo/docs/ eine Stimme hochkant und quer öffnen, Mikro-Check samt Verzögerungsmessung (Schritt 4) durchlaufen, einen Schritt aufnehmen – erreichbar alle Knöpfe, bleibt der Bildschirm beim Abspielen an, stimmt die Bewertung (mit Bluetooth-Kopfhörern vor allem das Timing), am iPhone/iPad: bleibt die Begleitung bei laufendem Mikrofon laut genug? Bisher nur in Chrome am Rechner nachgebildet. *(Handy-Check)*
- [ ] TD-5 - **Mit echten Instrumenten ausprobieren:** nach TD-4 auf https://tgd1975.github.io/vanillekipferl-combo/docs/ eine Stimme wählen, Mikro-Check durchlaufen, einen Schritt aufnehmen; bei Fehlbewertung die Diagnosezeile aus dem Mikro-Check und „Probe aufnehmen“ (WAV) in den Chat – bisher nur mit künstlichen Tönen getestet. *(Trainer-Konzept)*

## In Umsetzung

Konzept [konzept/offen/lagentrainer.md](konzept/offen/lagentrainer.md).

- [ ] TD-38 - **Lagentrainer Stufe 4 (Blitzrunde und Abzeichen):** Blitzrunde mit Bestwert, Abzeichen – Zweig `lagen-blitz`. *(Regie)*
- [ ] TD-42 - **Lagentrainer Stufe 5 (E-Bass und Ukulele):** Stimmung als Parameter, vier Saiten, Knöpfe je Instrument auf der Startseite, Stand je Instrument, eine Ukulele (hohes g / low G) – Zweig `lagen-instrumente`. *(Regie)*

## Erledigt

- [x] TD-37 - **Lagentrainer Stufe 3 (Alle Töne, alle Lagen):** alle zwölf Töne mit Doppelnamen („Fis / Ges“), Lagen 1–12, „gemischt“, Übersicht mit allen Lagen, Karte „von 96“ – auf main und online (Zweig `lagen-toene`). [2026-12-21]
- [x] TD-44 - **Lagentrainer Stufe 6 (Merkhilfen):** aufklappbare Merkhilfe im Startbild („Runde starten“) und am Rundenende, Regeln für jede Lage, Anker für alle Lagen – auf main und online (Zweig `lagen-merkhilfe`). [2026-12-21]
- [x] TD-39 - **Geschützte Stücke Stufe 4 (CI):** Action des privaten Repos baut, testet (mit Passwort) und veröffentlicht verschlüsselt; erster echter Lauf mit Canon in D grün (549 Tests), Bot-Commit 13b92eb. [2026-12-21]
- [x] TD-34 - **Geschützte Stücke Stufe 3 (Canon in D):** zwei Gitarren, Fingersatz nach den Scans, Notenlektor und Prüfer frei, über die CI veröffentlicht; Konzept nach `erledigt/`. [2026-12-21]
- [x] TD-36 - **Lagentrainer Stufe 2 (Stand und Landkarte):** Stand je Stelle, Fragen nach Gewicht, Bestwerte je Lage, Ansichten „Lagen“ und „Mein Griffbrett“ (✓ ~ ✗), Zurücksetzen – auf main und online (Zweig `lagen-stand`). [2026-12-21]
- [x] TD-33 - **Stimmlage messen Stufe 2 (Meine Lage):** letzte Messung gemerkt und beim Öffnen gezeigt, Übungsbereich „Meine“ in Zufall und Sequenz (ab 14 Halbtönen bequem) – auf main und veröffentlicht; Konzept nach `erledigt/`. [2026-12-21]
- [x] TD-35 - **Lagentrainer Stufe 1 (Fragen):** Seite `docs/lagen/` mit beiden Aufgaben, Lagen 0, 2, 5, 7, Stammtönen, Punkten und Sternen, Block auf der Startseite und Handbuch-Kapitel auf main (Zweig `lagen-fragen`). [2026-12-21]
- [x] TD-41 - **Leise Töne am Pixel 9 ausprobiert:** laut Besitzer „fürs Erste gut“ (Chrome 159, Verzögerung 231 ms gemessen, Rauschen −52 dBFS); Aufnehmen am Handy gilt damit als stabil. Bei neuen strichlierten Stellen: ⋯ Mehr → „Protokoll kopieren“. [2026-12-21]
- [x] TD-31 - **Beleg vom Pixel 9 (leise Stellen strichliert):** Diagnosezeile (Rauschen −60 dBFS, Firefox) und Angaben des Besitzers (Bass, Stille Nacht, c in Takt 2, eingebautes Mikrofon) haben gereicht – Ursache mit künstlichem Gesang nachgewiesen und behoben (Schritt „Leise Töne“, 817c34f); Probe und Protokoll nicht mehr nötig, Bestätigung als TD-41. [2026-12-21]
- [x] TD-32 - **Stimmlage messen Stufe 1 (Messen):** Kachel „Welche Stimmlage habe ich?“, Übung „Stimmlage“ im Gesangstrainer, Ergebnis mit sechs Lagen und Vorschlag, Bariton in den Übungslagen – auf main und veröffentlicht; Probe mit echter Stimme offen (TD-40). [2026-12-21]
- [x] TD-27 - **Geschützte Stücke Stufe 2 (Instrumentalstück):** Melodie ohne Gesang, Teile „Takt a–b“, Lage und Finger 0–4 statt Bundangaben, Halb-Barré, `griff_nennen = false` – fertig im Zweig `geschuetzt` (mit `instrumental` zusammengeführt), noch nicht auf main. [2026-12-21]
- [x] TD-29 - **Mikrofon-Dauerbetrieb am Pixel 9 (Firefox) ausprobiert:** Aufnehmen am Handy läuft noch immer nicht stabil – geht als eigene Aufgabe an eine Fable-Sitzung. [2026-12-21]
- [x] TD-28 - **Scans der Arbeitsversion von Canon in D:** vom Besitzer geschickt, liegen im privaten Repo unter `quellen/canon-in-d/`. [2026-12-21]
- [x] TD-26 - **Geschützte Stücke Stufe 1 (Verschlüsselung):** Quellen im privaten Repo, Ausgabe verschlüsselt (`.enc`, AES-256-GCM), Passwortabfrage auf Übungsseite und Startseite, 🔒 an den Kacheln, Tests und Agenten/Workflows kennen das private Repo – fertig im Zweig `geschuetzt`, noch nicht auf main. [2026-12-21]
- [x] TD-22 - **Layout am eigenen Handy ausprobieren:** passt laut Besitzer; dabei aufgefallen: bei leisem Singen meldet die Seite das Mikrofon als aus, lauter geht es wieder – behoben: Rauschsperre gilt als „leise“ (gelb), rot erst nach 10 s Stille. [2026-12-21]
- [x] TD-18 - **Neues Stück Stufe 3 (Liederliste):** `docs/songs/index.json` aus `tools/lied.py`, Startseite und Gesangstrainer aus der Liste, Kurzname je Stimme am Handy – auf main und veröffentlicht. [2026-12-21]
- [x] TD-14 - **Layout Stufe 3 (Übung quer):** Kopf und Schritt-Zeile in einer Zeile, Streifen-Tippfläche – auf main und veröffentlicht; Konzept nach `erledigt/`. [2026-12-21]
- [x] TD-23 - **Pedal Stufe 1:** Tasten Bild auf/Pos1/Leertaste/Bild ab/Ende auf Übungsseite und Gesangstrainer, Hinweis je Druck, `docs/pedal/vanillekipferl-combo.json`, Handbuch-Kapitel „Fußpedal“ – auf main und veröffentlicht; echtes Pedal offen (TD-24). [2026-12-21]
- [x] TD-13 - **Layout Stufe 2 (Gesang):** Einstellungen eingeklappt als Zeile, Knöpfe über der Kurve, Kurve ganz im Bild – auf main und veröffentlicht. [2026-12-21]
- [x] TD-15 - **Layout Stufe 4 (Startseite):** Karte „weiter üben“ (`vk.zuletzt`), je Stück ein Block, Kacheln zweispaltig, „Was steht im PDF?“ – auf main und veröffentlicht. [2026-12-21]
- [x] TD-20 - **Neues Stück Stufe 5 (Karte und Prüfen):** Schüttelei-Karte aus den Noten erzeugt (`tools/karte.py`), Tests über alle Stücke, `probe.mjs --stueck` – auf main und veröffentlicht. [2026-12-21]
- [x] TD-12 - **Layout Stufe 1 (Kopf und Daumen):** dunkle Kopfleiste überall (`docs/kopf.css`) mit „?“ und Hell/Dunkel, 44px-Ziele am Handy, Messskript `tools/layout-pruefen.cjs` – auf main und veröffentlicht. [2026-12-21]
- [x] TD-21 - **Neues Stück Stufe 6 (Arbeitsweise):** `besetzung.toml`, Vorlage `tools/vorlage/`, Skill `neues-stueck`, Agent `notenlektor`, Workflows `neues-stueck` und `stueck-pruefen` – auf main; Probelauf offen (TD-25). [2026-12-21]
- [x] TD-19 - **Neues Stück Stufe 4 (Bundangaben):** `tools/lied.py` ergänzt fehlende Saite/Bund in `noten.ly`, prüft vorhandene – auf main. [2026-12-21]
- [x] TD-17 - **Neues Stück Stufe 2 (Werkzeug):** `tools/lied.py` statt `build.py`, `lied.toml`, Rollen je Stimme, Probestück `tests/probestueck/` – auf main und veröffentlicht. [2026-12-21]
- [x] TD-11 - **Kontrast Stufe 3 (feste Farben):** „fertig“, Aufnahme-Knopf, Zeichen über der Schüttelei-Karte, Fehlermeldung als Variablen; Konzept nach [konzept/erledigt/kontrast.md](konzept/erledigt/kontrast.md) – auf main und veröffentlicht. [2026-12-21]
- [x] TD-10 - **Kontrast Stufe 2 (Text):** Text-Töne `--ok-t`/`--near-t`/`--bad-t`, `--stern`, `--muted` hell, Kästen im Gesangstrainer – auf main und veröffentlicht. [2026-12-21]
- [x] TD-16 - **Neues Stück Stufe 1 (Fehler):** Karte und Einstellungen je Stück, Taktart, Tempo, Auftakt, Modul `docs/js/uebung.js` – auf main und veröffentlicht. [2026-12-21]
- [x] TD-9 - **Kontrast Stufe 1 (Akzent):** Akzent hell `#a85b17`, `--auf-akzent` in allen Bereichen, Kacheln, `tests/kontrast.test.mjs` – auf main und veröffentlicht. [2026-12-21]
- [x] TD-7 - **Gesangstrainer-Kritik mit echter Stimme ausprobieren:** vom Besitzer erledigt, ohne Befund gemeldet – Grenzwerte (`GRENZEN` in `docs/js/kritik.js`) bleiben vorerst bei den Startwerten. [2026-12-21]
- [x] TD-3 - **Mikrofon für Firefox wählen:** vom Besitzer erledigt, Mikro-Check läuft durch; dabei aufgefallen: „Ton anhören“ in Schritt 3 erkannte den eigenen Lautsprecherton – behoben. [2026-12-21]
- [x] TD-4 - **Neuen Trainer freigeben:** `trainer-neu` in `main` übernommen und gepusht (320fc85). [2026-12-20]
- [x] TD-2 - **Trainer-Konzept entscheiden:** E-1 (Eine Seite) bis E-6 (Lernpfad) per Fragebogen entschieden, eingetragen in [konzept/erledigt/trainer.md](konzept/erledigt/trainer.md) Abschnitt 8. [2026-12-20]
- [x] TD-1 - **Mikrofon-Fehlerbild nennen:** Firefox unter Linux, „kein Signal – stummgeschaltet oder falsches Mikrofon?“; Ursache gefunden: Standardgerät StreamCam im System stumm, Trainer ohne Gerätewahl (M-4 in [konzept/erledigt/trainer.md](konzept/erledigt/trainer.md) Abschnitt 2.2). [2026-12-20]
