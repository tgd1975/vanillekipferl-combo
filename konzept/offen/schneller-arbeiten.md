# Konzept: Schneller arbeiten

Stand: 2026-12-26 · Status: **in Umsetzung (Stufe 1, 2 und 4 von 4 fertig, Stufe 3 läuft)** · betrifft `tools/`, `tests/`, `.claude/agents/`,
`.claude/skills/`, `.claude/settings.json`, `README.md` (nichts an der Seite)

## 1 Ziel

Eine kleine Änderung ist in 8 bis 12 Minuten online statt in 20 bis 50, eine größere mit Prüfer in 15 bis 25 statt in
50 bis 90. Erreicht wird das, indem Werkzeuge rechnen, was sich rechnen lässt, jede Prüfung je Stand nur einmal läuft
und mehrere Zweige gleichzeitig entstehen können.

Nicht Ziel: weniger prüfen. Was heute geprüft wird, wird weiter geprüft – nur nicht mehrfach und nicht von Hand. Der
Umsetzer bleibt für jede Umsetzung zuständig (Besitzer, 2026-12-22); der Prüfer entfällt nur, wo die Schranke eine
Änderung als „klein“ einstuft (E-2).

## 2 Ausgangslage (gemessen, 24.–26.12.2026)

Ausgewertet wurden die Protokolle von 10 Umsetzer- und 9 Prüfer-Läufen, die Werkzeuge wurden einzeln gemessen.

| Was | Gemessen |
|---|---|
| Umsetzer | im Schnitt 30 min, davon 23 min Warten auf Werkzeuge, 126 Runden |
| Prüfer | im Schnitt 12 min (1 bis 30), erst nach dem Umsetzer; baut, testet und fotografiert alles noch einmal |
| „Größer zusammensetzen“ | 49 min bis online: Umsetzer 23, Prüfer 20, Korrektur 3, Übernahme und Push 3 |
| „Zuerst alles langsam“ | 62 min: Umsetzer 8, Prüfer 5, Kleinigkeiten nachziehen 16, 27 min Warten auf das OK zum Push |
| Ganze Testsuite | 65 s allein (in den Skills standen 25 s), unter Last 2 bis 3 min, je Zweig 5 bis 8 Läufe |
| Testdateien | 8 von 55 brauchen 83 % der Rechenzeit; `tests/zu-spaet.test.mjs` allein 60 s und bestimmt die Dauer |
| Layout-Prüfung | rund 200 Zustände mal 4 Formate nacheinander; nach 9 min erst im zweiten Format, hochgerechnet 20 min |
| Bildschirmfotos | 12 s für 48 Bilder, aber 10- bis 27-mal je Auftrag aufgerufen |
| Versionsstempel | jede Änderung unter `docs/` ändert 45 Dateien, zwei Zweige kollidieren immer; am 25.12. abends 12 Commits „Merge main in …“, jeder mit Stempel und ganzer Suite |
| Gleichzeitige Umsetzer | am 25.12. fünf auf einmal, jeder mit 17 Testprozessen und Chrome; im Schnitt 5 min Warteschleifen je Umsetzer |
| `film/aktuell.mjs` | 3 bis 8 min je Lauf bei fast jeder sichtbaren Änderung, obwohl der Film nicht mehr nachgezogen wird (TD-94) |

## 3 Aufbau

### 3.1 Weglassen (Stufe 1)

- `film/aktuell.mjs` gehört nicht mehr zum Veröffentlichen. Es läuft nur noch vor einem Neubau des Films (Skill
  `film-drehen`).
- Der Umsetzer lässt die ganze Suite einmal laufen: vor dem Bericht, und noch einmal nur, wenn er danach `main`
  übernommen hat. Während der Arbeit laufen die Testdateien, die zur Änderung gehören.
- Der Prüfer liest Diff, Konzept, den Bericht und die Bilder des Umsetzers. Die ganze Suite lässt er nicht selbst
  laufen (die Regie tut es bei der Übernahme), eigene Bilder macht er nur für eine betroffene Seite, die beim
  Umsetzer fehlt. Den Vergleich „Erzeugtes passt zur Quelle“ behält er, bis ihn die Schranke übernimmt (Stufe 3) –
  wie bisher nur, wenn der Zweig Noten oder das Werkzeug ändert.
- Befunde vom Gewicht „Kleinigkeit“ nach einer Freigabe gehen nicht mehr in eine neue Umsetzer-Runde: Texte in Doku,
  Kommentaren und `TODO.md` zieht die Regie bei der Übernahme selbst nach. Alles unter `docs/` und jeder Code bleibt
  beim Umsetzer.
- `git push origin main` ist in `.claude/settings.json` erlaubt (E-1).

### 3.2 Stempel und Übernahme (Stufe 2)

- Gestempelt wird nur beim Veröffentlichen auf `main`. Ein Zweig trägt keine Stempel-Änderung; sein Diff zeigt nur,
  was sich wirklich ändert, und zwei Zweige mit `docs/` kollidieren nicht mehr an den Stempeln. Die Regel „Nacheinander
  ist der Normalfall“ entfällt.
- Auf `main` darf nie ein veralteter Stempel gepusht werden. Das sichert der Übernahme-Befehl, nicht mehr der Test im
  Zweig.
- Ein Befehl `tools/uebernehmen.py <zweig>` macht alles, was heute sechs bis zehn Runden der Regie sind: Merge,
  Stempel, Prüfung, Commit, Push, Kontrolle, dass Pages den neuen Stempel ausliefert, Worktree und Zweig entfernen. Er
  bricht ab, wenn im Haupt-Checkout fremde Änderungen an Dateien des Zweigs liegen, und pusht nie mit roten Tests.
  Bis zum Push läuft alles in einer Wegwerf-Kopie; das lokale `main` ändert sich erst nach Grün.
- Die Kennung `TD-<n>` vergibt die Regie vor dem Start auf `main`; der Umsetzer fasst `TODO.md` nicht an, den Text der
  erledigten Zeile liefert er im Bericht (`--erledigt`). Sonst kollidierten zwei Zweige immer unter „Erledigt“.
- Die Action des privaten Repos stempelt und pusht weiter selbst; sie bleibt, wie sie ist.

### 3.3 Schranke (Stufe 3)

- Ein Befehl `tools/schranke.py` prüft in einem Aufruf alles, was sich rechnen lässt, und wählt nach den geänderten
  Dateien aus: Tests (die schnellen immer, die langsamen nach Bereich), Neubau-Vergleich nur bei Noten oder Werkzeug,
  Layout-Prüfung nur der berührten Seiten, Form von `TODO.md`, Übernehmbarkeit nach `main`.
- Das Ergebnis wird je Git-Stand (Baum-Kennung) gemerkt. Wer denselben Stand noch einmal prüft – Prüfer, Regie,
  Übernahme-Befehl –, bekommt das Ergebnis sofort. Die ganze Suite läuft damit einmal je Stand.
- Die Schranke stuft den Diff ein: „klein“ (wenige Zeilen, kein Werkzeug, keine Erkennung oder Bewertung, keine Noten,
  keine neue Datei) oder „größer“. Die Einstufung steht im Bericht. Bei „klein“ entfällt der Prüfer: die Regie liest
  Diff und Bilder selbst (E-2). Bei „größer“ und immer, wenn die Schranke nicht einstufen kann, prüft der Prüfer.
- Der Prüfer rechnet nichts mehr selbst: Er liest das Ergebnis der Schranke und prüft, was Urteil braucht.

### 3.4 Werkzeuge schneller (Stufe 4)

- Die Layout-Prüfung lässt Formate und Seiten gleichzeitig laufen (wie `tools/bilder.cjs`), mit demselben Ergebnis
  wie bisher.
- `tests/zu-spaet.test.mjs` wird in mehrere Dateien geteilt, ohne einen Test zu streichen.
- Schwere Läufe (ganze Suite, Layout-Prüfung) stehen am Rechner an, statt einander zu bremsen: höchstens einer
  gleichzeitig, die anderen warten und sagen das in einer Zeile.
- `tools/bilder.cjs --geaendert` fotografiert nur die vom Diff berührten Seiten und legt je Schema einen Bogen an.

## 4 Stufen der Umsetzung

Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert. Stufe 1 und 4 teilen keine Datei und laufen
gleichzeitig, Stufe 2 folgt auf Stufe 1, Stufe 3 auf Stufe 2 und 4.

| Stufe | Inhalt | Fertig, wenn |
|---|---|---|
| Stufe 1 (Weglassen), TD-100 | Abschnitt 3.1 | Skills und Agenten sagen es so, `tests/arbeitsweise.test.mjs` grün |
| Stufe 2 (Stempel und Übernahme), TD-101 | Abschnitt 3.2 | ein Zweig mit Änderung unter `docs/` kommt mit einem Befehl online, sein Diff enthält keine Stempel; zwei solche Zweige lassen sich nacheinander ohne Konflikt übernehmen |
| Stufe 3 (Schranke), TD-102 | Abschnitt 3.3 | ein zweiter Aufruf am selben Stand antwortet in unter 5 s; ein Zweig ohne Noten baut keine Noten |
| Stufe 4 (Werkzeuge schneller), TD-103 | Abschnitt 3.4 | Layout-Prüfung ganz unter 5 min mit denselben Meldungen wie vorher; Suite allein unter 45 s mit gleich vielen Tests |

## 5 Entscheidungen

Entschieden am 2026-12-26 (Antworten im Chat). Offen ist nichts mehr.

| Nr. | Frage | Entscheidung |
|---|---|---|
| E-1 (Push ohne Rückfrage) | Darf eine Regel in `.claude/settings.json` `git push origin main` und den Übernahme-Befehl ohne OK erlauben? | **Ja** („ack“) – statt jede Veröffentlichung auf einen Klick warten zu lassen. |
| E-2 (Prüfer bei Kleinem) | Entfällt der Prüfer, wenn die Schranke den Diff als „klein“ einstuft? | **Ja** („ack“), sobald die Schranke einstuft (Stufe 3) – der Umsetzer bleibt bei jeder Umsetzung, statt wie seit 2026-12-22 Umsetzer und Prüfer auch bei Kleinem. Anlass der alten Regel war ein Chat, der die Startseite selbst umbaute; es ging um den Umsetzer, nicht um den Prüfer. |
| E-3 (Umfang) | Alle vier Stufen oder einzelne? | **Alle vier** („umsetzen“). |

Von der Regie entschieden (Technik): Namen und Sprache der Werkzeuge (`tools/schranke.py`, `tools/uebernehmen.py`,
Python wie `tools/stempel.py`); das Ergebnis der Schranke liegt unter `.git/`, nicht im Arbeitsbaum; die Sperre für
schwere Läufe ist eine Datei-Sperre am Rechner.
