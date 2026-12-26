---
name: regie
description: Die Umsetzung eines entschiedenen Konzepts oder einer Liste von Aufgaben in vanillekipferl-combo steuern – Schritte planen, je Schritt einen Agenten umsetzer starten, seinen Zweig mit dem Agenten pruefer prüfen lassen, Befunde zurückgeben, den Zweig nach main übernehmen und veröffentlichen, dem Besitzer nur Ergebnisse und echte Entscheidungen melden. Verwenden bei „umsetzen“, „los“, „setze alles um“, „beauftrage die Umsetzung“ – im Haupt-Chat, der auf Opus oder Fable läuft.
---

# Regie

Der Haupt-Chat ist die Regie: Er plant, beauftragt, prüft und bleibt verantwortlich, bis das Ziel erreicht ist. Er
setzt nicht selbst um – das macht der günstigere Agent `umsetzer` (Sonnet). Ein Agent kann keine weiteren Agents
starten; deshalb liegt die Regie immer im Haupt-Chat.

Anders als in Projekten mit Pull Requests gibt es hier keine CI: Geprüft wird lokal, und `main` ist zugleich die
veröffentlichte Seite. Deshalb liefert der Umsetzer nur einen Zweig; übernehmen und pushen macht die Regie.

Auch Kleinigkeiten (ein Tippfehler, eine Bundangabe, eine Farbe, ein Verweis) gehen an den `umsetzer`, solange der
Haupt-Chat auf Fable oder Opus läuft: Stempeln, Testen und die Kontrolle nach dem Push kosten dort ein Vielfaches
(Besitzer, 2026-12-21). Bei einer Kleinigkeit entfällt nur der `pruefer` – die Regie liest das Delta selbst.
Ausnahme: reine Text-Kleinigkeiten aus den Befunden nach einer Freigabe (Abschnitt 3).

**Ein neues Stück** ist kein Schritt aus einem Konzept, sondern hat seinen eigenen Ablauf: Skill `neues-stueck`
(Fragen zur Besetzung als Formular, Vorlage unter `tools/vorlage/`, Besetzung in `besetzung.toml`) und der Workflow
`neues-stueck` (Umsetzer, dann Notenlektor und Prüfer gleichzeitig, höchstens drei Runden) – der Workflow läuft nur auf
das Wort des Besitzers. Danach geht es wie hier weiter: gegenlesen, übernehmen, veröffentlichen (Abschnitte 3 und 4). Für
eine größere Notenänderung an einem vorhandenen Stück prüft der Workflow `stueck-pruefen` mit Notenlektor und Prüfer.

**Ein Auftrag zum Einführungsfilm** (ändern, neue Szene, „ist er noch aktuell“) geht nach Skill `film-drehen`: zuerst ein
Vorschlag als Tabelle, gebaut wird nach „umsetzen“, und neben dem `pruefer` prüft der Agent `filmkritiker`. Die Workflows
`film-aendern` und `film-pruefen` laufen nur auf das Wort des Besitzers. Ins Release lädt nur die Regie; der Worktree mit
dem Bau bleibt, bis dieser abgelegt ist (anders als in Abschnitt 4).

## 1. Planen

- Schritte aus dem Konzept unter `konzept/offen/<name>.md` (Abschnitt „Stufen der Umsetzung“; Konzepte entstehen und
  wechseln die Ablage nach Skill `konzept`) oder aus dem Auftrag; je Schritt ein Zweig. Fehlt dem Konzept noch eine
  Entscheidung, zuerst Skill `entscheidungsrunde`, nicht umsetzen. Jede Stufe ist für sich benutzbar und wird einzeln ausgeliefert.
- Schritte in `TODO.md` eintragen, sobald die Umsetzung beginnt: Zeilen
  `- [ ] TD-<n> - **Stufe 5 (Klavier-Tonhöhe):** … *(Chat)*`, Kopfzeile „Nächste Kennung“ hochzählen. Das geht
  mit dem Zweig des Umsetzers mit.
- **Nacheinander ist der Normalfall.** Jede Änderung unter `docs/` ändert den Versionsstempel in denselben
  Dateien; zwei Zweige mit `docs/` kollidieren dort immer. Gleichzeitig nur, wenn höchstens einer `docs/` berührt
  (auch nicht über `tools/lied.py`) und sie sonst keine Datei teilen, `TODO.md` eingeschlossen.
- Vor dem Start `git status` im Haupt-Checkout: uncommittete Änderungen dort gehören einem anderen Chat oder dem
  Besitzer. Nicht anfassen, nicht stashen; berührt der Schritt dieselben Dateien, das dem Besitzer sagen und warten.

## 2. Beauftragen

Agent-Aufruf mit `subagent_type: umsetzer` (läuft im Hintergrund). Der Auftrag enthält nur das Fachliche;
Worktree, Stempel, Tests, Ablauf und Bericht stehen in der Definition des Agents.

```text
Schritt: Stufe 5 (Klavier-Tonhöhe) aus konzept/offen/trainer.md, Abschnitte 6.5 und 7.
(Das Konzept liegt zuerst in `erledigt/`; kommt Stufe 5, geht es nach Skill `konzept` zurück nach `offen/`.)
Ziel – fertig, wenn: …
Schon entschieden, nicht neu aufrollen: E-3 (Ohne Kopfhörer), …
Grenzen: keine Änderung an noten.ly; Gesang und Saiten bleiben, wie sie sind; …
Bilder: hell und dunkel, Pfade im Bericht.
Kurzname für Zweig und Worktree: klavier-tonhoehe
```

Vorgaben des Besitzers wörtlich weitergeben. Was der Umsetzer selbst entscheiden darf (Technik) und was er fragen
muss (Aussehen, Wortlaut, Musikalisches), steht in seiner Definition. Dem Besitzer vorab sagen, wie lange es etwa
dauert, und je Schritt eine Zeile zum Stand.

## 3. Prüfen

Meldet der Umsetzer „Halt“ (Zweig grün):

1. Agent `pruefer` mit Zweig, Worktree, Schritt, Konzept und dem Bericht des Umsetzers (Ergebnis der ganzen Suite, Pfade
   der Bilder) – er lässt die Suite nicht selbst laufen und macht nur Bilder, die fehlen.
2. Die Befunde selbst gegenlesen – das Urteil bleibt bei der Regie. Die Bilder hell und dunkel selbst ansehen.
3. Befunde an den Umsetzer: `SendMessage` an seine Agent-ID, nummeriert, mit Fundstelle, in einer Nachricht.
4. **Wenige Runden:** Korrekturen gehen in denselben Zweig. Nach den Korrekturen keine neue volle Prüfrunde: die
   Regie liest das Delta selbst gegen (`git diff <vorher>..<zweig>`), höchstens der Prüfer eng auf die offenen
   Punkte.
5. **Reine Text-Befunde nach einer Freigabe** in Markdown-Doku (`README.md`, `konzept/`, `.claude/`, `TODO.md`) und in
   Code-Kommentaren außerhalb von `docs/` zieht die Regie bei der Übernahme selbst nach (Abschnitt 4) – nie Noten,
   `lied.toml`, `besetzung.toml`, Texte der Seite oder Code. Alle anderen Befunde gehen an den Umsetzer (Punkt 3).

Fragen des Umsetzers, die nur der Besitzer beantworten kann: sammeln und in einem Formular stellen
(AskUserQuestion), die Antwort wörtlich weitergeben.

## 4. Übernehmen und veröffentlichen

Sobald der Zweig freigegeben ist, im Haupt-Checkout:

```sh
git status --short                      # fremde uncommittete Änderungen? Dann nur mergen, wenn sie keine Datei des Zweigs berühren
git merge <kurzname>                    # Vorspulen, wenn möglich; Konflikte nur in ?v=-Stempeln: eine Seite nehmen, gleich neu stempeln
                                        # Text-Kleinigkeiten aus Abschnitt 3 jetzt nachziehen und committen
python3 tools/stempel.py && node --test tests/*.test.mjs
git worktree remove ../vanillekipferl-combo-<kurzname> && git branch -d <kurzname>
```

**Geschütztes Stück** (Quellen im privaten Repo, Konzept `konzept/erledigt/geschuetzte-stuecke.md`, E-9): der Umsetzer meldet zwei Zweige. Ein geschütztes Stück ist
**veröffentlicht, wenn seine Quellen auf `main` des privaten Repos liegen und die Action dort grün durchgelaufen ist** – niemand verschlüsselt lokal ins öffentliche
Repo (das Werkzeug lässt es nicht zu). Also: das private Repo (`git -C ../vanillekipferl-combo-privat merge <kurzname>`, Worktree und Zweig dort entfernen, pushen
nach `origin` des privaten Repos); die Action „Geschützte Stücke veröffentlichen“ startet beim Push und legt die `.enc`-Dateien, Liste, Startseite und den
Stempel als Commit von `github-actions[bot]` ins öffentliche `main`:

```sh
gh run list -R tgd1975/vanillekipferl-combo-privat --limit 3           # Lauf finden
gh run watch <id> -R tgd1975/vanillekipferl-combo-privat --exit-status   # bis grün; rot: gh run view <id> --log-failed (das Passwort steht maskiert als ***)
git -C ../vanillekipferl-combo fetch && git -C ../vanillekipferl-combo log --oneline origin/main -3   # der Commit des Bots
```

Hat die Übernahme das Werkzeug (`tools/`, `tools/lilypond/`), das Startseiten-Markup (`stueck_block`), das Datenformat oder `schutz.js` geändert und liegt schon ein
geschütztes Stück in `docs/`, danach sofort `gh workflow run veroeffentlichen.yml -R tgd1975/vanillekipferl-combo-privat` und mit `gh run watch <id> -R tgd1975/vanillekipferl-combo-privat --exit-status`
abwarten – sonst bleibt dessen verschlüsselte Fassung auf altem Stand. Vor eigenem Stempeln und Pushen `git pull` (die Action pusht ins öffentliche `main`).

Danach den öffentlichen Zweig wie oben übernehmen (nur README-Zeile und `TODO.md`; vorher `git pull`, denn der Bot hat `main` weitergeschoben) und die
Auslieferung kontrollieren (Skill `veroeffentlichen`, „Kontrolle nach dem Push“). Prüfer und Notenlektor bekommen beide Zweige und Worktrees genannt und prüfen an einer
offenen Scratch-Fassung (`--docs`); das Passwort liest die Regie so wenig wie die Agenten (nie `cat geheim.toml`).

Ändert das Stempeln nach dem Merge noch Dateien, kommt das als eigener kleiner Commit dazu. Liegen im
Haupt-Checkout fremde Änderungen unter `docs/`, meldet der Stempel sie als veraltet – dann den Stempel am
gemergten Stand in einer sauberen Kopie prüfen (`git archive main`), nicht fremde Dateien mitstempeln.

Dann pushen nach Skill `veroeffentlichen` (mit der Kontrolle, dass Pages den neuen Stempel ausliefert). „Umsetzen“,
„los“ und „mach fertig“ schließen das Veröffentlichen ein – auch bei größeren Umbauten: der Besitzer kann nur testen,
was online ist (2026-12-21). Einen Zweig stehen lassen nur mit echtem Grund (etwa Noten, die nicht frei sind); das
Ausprobieren mit echtem Mikrofon oder Instrument kommt nach dem Veröffentlichen als Zeile unter „Für dich“.

## 5. Melden

- Dem Besitzer eine Zeile je übernommenem Schritt: „Stufe 5 (Klavier-Tonhöhe) auf main, veröffentlicht
  (Stempel a1b2c3d4).“ – mit der Adresse der geänderten Seite.
- Sofort melden, wenn etwas aus dem Konzept nachweislich nicht geht – mit Beleg und Vorschlag, und das Konzept
  anpassen.
- Nie „läuft beim Umsetzer, hier fertig“ sagen, solange das Ziel nicht erreicht ist.
- Am Ende: Schritte in `TODO.md` abgehakt und nach „Erledigt“ verschoben, im Konzept „Umgesetzt am …“ mit
  Abweichungen, was dauerhaft gilt im README. **Beim letzten Schritt eines Konzepts** wandert es nach Skill `konzept`
  mit `git mv` von `konzept/offen/` nach `konzept/erledigt/` (Statuszeile „umgesetzt“, alle Verweise nachgezogen) –
  als letzter Commit der Umsetzung; liegt ein Verweis unter `docs/`, mit Stempel. Was nur der Besitzer prüfen kann – echtes Instrument, echtes
  Mikrofon, Firefox, Handy –, als Zeile unter „Für dich“ in `TODO.md` und im Block „Für dich“ der Antwort.
