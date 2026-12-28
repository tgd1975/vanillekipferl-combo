---
name: regie
description: Die Umsetzung eines entschiedenen Konzepts oder einer Liste von Aufgaben in vanillekipferl-combo steuern – Schritte planen, je Schritt einen Agenten umsetzer starten, seinen Zweig mit dem Agenten pruefer prüfen lassen, Befunde zurückgeben, den Zweig nach main übernehmen und veröffentlichen, dem Besitzer nur Ergebnisse und echte Entscheidungen melden. Verwenden bei „umsetzen“, „los“, „setze alles um“, „beauftrage die Umsetzung“ – im Haupt-Chat, der auf Opus oder Fable läuft.
---

# Regie

Der Haupt-Chat ist die Regie: Er plant, beauftragt, prüft und bleibt verantwortlich, bis das Ziel erreicht ist. Er
setzt nicht selbst um – das macht der günstigere Agent `umsetzer` (Sonnet). Ein Agent kann keine weiteren Agents
starten; deshalb liegt die Regie immer im Haupt-Chat.

Anders als in Projekten mit Pull Requests gibt es hier keine CI: Geprüft wird lokal, und `main` ist zugleich die
veröffentlichte Seite. Deshalb liefert der Umsetzer nur einen Zweig; übernehmen und pushen macht die Regie, mit
`python3 tools/uebernehmen.py <zweig>`.

Auch Kleinigkeiten (ein Tippfehler, eine Bundangabe, eine Farbe, ein Verweis) gehen an den `umsetzer`, solange der
Haupt-Chat auf Fable oder Opus läuft: Umsetzen, Testen und Ansehen kosten dort ein Vielfaches
(Besitzer, 2026-12-21). Ob danach der `pruefer` dazukommt, entscheidet nicht das Gefühl, sondern die Einstufung der
Schranke (`tools/schranke.py --einstufung`): Bei `klein` entfällt er und die Regie liest selbst (E-2, Abschnitt 3).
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
- Schritte in `TODO.md` eintragen, sobald die Umsetzung beginnt, **auf `main`, vor dem Start**: Zeilen
  `- [ ] TD-<n> - **Stufe 5 (Klavier-Tonhöhe):** … *(Chat)*`, Kopfzeile „Nächste Kennung“ hochzählen, kurz
  `git diff TODO.md` ansehen (die Datei geht ganz mit, auch uncommittete Zeilen anderer Chats), gleich veröffentlichen: `python3 tools/uebernehmen.py --direkt -m 'TODO: …' -m '<Zuschreibungszeile>' TODO.md` (holt origin/main,
  committet und pusht; eine reine TODO-Änderung wartet auf keine laufende Übernahme und kostet sie keine Prüfung). Die
  Kennung steht im Auftrag; `TODO.md` ändert nur die Regie.
- **Gleichzeitig geht, was keine Datei teilt.** Zweige stempeln nicht und ändern `TODO.md` nicht, `docs/` allein ist kein
  Hindernis mehr. In `README.md` kollidieren nur benachbarte Zeilen (dann bricht die Übernahme ab).
- Vor dem Start `git status` im Haupt-Checkout: uncommittete Änderungen dort gehören einem anderen Chat oder dem
  Besitzer. Nicht anfassen, nicht stashen; berührt der Schritt dieselben Dateien, das dem Besitzer sagen und warten.

## 2. Beauftragen

Agent-Aufruf mit `subagent_type: umsetzer` (läuft im Hintergrund). Der Auftrag enthält nur das Fachliche;
Worktree, Tests, Ablauf und Bericht stehen in der Definition des Agents.

```text
Schritt: TD-7, Stufe 5 (Klavier-Tonhöhe) aus konzept/offen/trainer.md, Abschnitte 6.5 und 7.
(Das Konzept liegt zuerst in `erledigt/`; kommt Stufe 5, geht es nach Skill `konzept` zurück nach `offen/`.)
Ziel – fertig, wenn: …
Schon entschieden, nicht neu aufrollen: E-3 (Ohne Kopfhörer), …
Grenzen: keine Änderung an noten.ly; Gesang und Saiten bleiben, wie sie sind; …
Bilder: hell und dunkel, Pfade im Bericht.
Kurzname für Zweig und Worktree: klavier-tonhoehe
```

Betroffene Tests, `tools/schranke.py --einstufung` im Bericht und Bilder mit `--geaendert` stehen in der Definition des Agents; im Auftrag stehen sie
nicht noch einmal. Vorgaben des Besitzers wörtlich weitergeben. Was der Umsetzer selbst entscheiden darf (Technik) und was er fragen
muss (Aussehen, Wortlaut, Musikalisches), steht in seiner Definition. Dem Besitzer vorab sagen, wie lange es etwa
dauert, und je Schritt eine Zeile zum Stand.

## 3. Prüfen

Meldet der Umsetzer „Halt“, zuerst den Block in seinem Bericht lesen (`--einstufung`: Tests, Neubau und Layout sind damit
noch nicht geprüft); der Kopf im Block ist der Kopf des Zweigs (sonst den Aufruf im Worktree wiederholen).

- **Einstufung `klein`** (E-2): kein `pruefer` und keine Schranke vorab. Die Regie liest `git diff main...<zweig>` und die
  Bögen der Bilder hell und dunkel selbst (Befunde nach Punkt 3) und übernimmt gleich; die volle Prüfung macht die Übernahme.
- **`größer`**, ohne Einstufung oder im Zweifel: Punkte 1 und 2.

1. In **einer** Nachricht zweierlei starten: den Agenten `pruefer` (Zweig, Worktree, Schritt, Konzept und der Bericht des
   Umsetzers samt Bildpfaden) und im Worktree `python3 tools/schranke.py` als Hintergrundlauf (`run_in_background`). Auf
   beide warten. Gibt es keine Korrekturen, nimmt die Übernahme das gemerkte Grün in Sekunden; Rotes geht mit den Befunden
   in derselben Nachricht zurück (Punkt 3). Ausnahme: Hat der Umsetzer die volle Schranke selbst laufen lassen (Workflows,
   Film), läuft keine zweite.
2. Die Befunde selbst gegenlesen – das Urteil bleibt bei der Regie. Die Bilder hell und dunkel selbst ansehen.
3. Befunde an den Umsetzer: `SendMessage` an seine Agent-ID, nummeriert, mit Fundstelle, in einer Nachricht.
4. **Wenige Runden:** Korrekturen gehen in denselben Zweig. Nach den Korrekturen keine neue volle Prüfrunde: die
   Regie liest das Delta selbst gegen (`git diff <vorher>..<zweig>`), höchstens der Prüfer eng auf die offenen
   Punkte. Auch keine neue volle Schranke, außer bei Film und Workflows: Der Umsetzer lässt nur die betroffenen Tests
   laufen, die Übernahme prüft voll.
5. **Reine Text-Befunde nach einer Freigabe** in Markdown-Doku (`README.md`, `konzept/`, `.claude/`) und in
   Code-Kommentaren außerhalb von `docs/` zieht die Regie selbst nach: im Worktree des Zweigs, dort committet, vor der
   Übernahme (Abschnitt 4) – nie Noten,
   `lied.toml`, `besetzung.toml`, Texte der Seite oder Code. Alle anderen Befunde gehen an den Umsetzer (Punkt 3).

Fragen des Umsetzers, die nur der Besitzer beantworten kann: sammeln und in einem Formular stellen
(AskUserQuestion), die Antwort wörtlich weitergeben.

## 4. Übernehmen und veröffentlichen

Sobald der Zweig freigegeben ist, im Haupt-Checkout auf `main`:

```sh
python3 tools/uebernehmen.py <kurzname> --erledigt TD-7 '**Stufe 5 (Klavier-Tonhöhe):** … (Zweig <kurzname>).'
python3 tools/uebernehmen.py <kurzname> --trocken      # nur Vorprüfung und Probe-Merge: sagt, was geschähe
```

Den Text in **einfache** Anführungszeichen setzen: in doppelten führte die Shell Backticks als Befehl aus. Ein Apostroph
im Text wird zu `’` (für die Shell kein Anführungszeichen); muss es das gerade `'` sein, steht dort `'\''`.

Der Befehl macht alles in einem: Vorprüfung, Merge, TODO-Zeile abhaken (`--erledigt`, mit dem Text aus dem Bericht des
Umsetzers, mehrfach möglich; meldet er eine Überschrift ohne offene Zeile, entfernt sie die Regie danach mit `--direkt`),
Versionsstempel, Prüfung (die Schranke, mit strengem Stempel, am gemergten Stand; was am selben Inhalt schon grün war,
etwa aus dem Lauf der Regie bei unbewegtem `main`, läuft nicht noch einmal, Rotes immer; ändert der Zweig die
Prüf-Werkzeuge selbst, läuft dazu die ganze Suite – neue Einträge in `INHALT` oder `QUELLEN` von `tools/stempel.py` gehen
dabei durch) – all das in einer Wegwerf-Kopie –, dann Push, `main` vorspulen,
Kontrolle, dass Pages den neuen Stempel ausliefert, Worktree und Zweig entfernen (Schritte und Rückgabewerte im Kopf der
Datei). Ohne gemerktes Grün und bei belastetem Rechner dauert er auch über 10 Minuten, länger als ein Befehl im
Vordergrund laufen darf: dann als Hintergrundlauf starten. Bis zum Push bleibt `main`, wie es ist; bei Abbruch ist nichts zurückzunehmen, und er sagt, was zu tun ist.

**Mehrere Chats** stimmt das Werkzeug ab – dafür keine Nachrichten schicken und nichts selbst abpassen. Läuft schon eine
Übernahme, wartet der Aufruf („wartet auf die Übernahme von <zweig>, seit n min“; also gleich als Hintergrundlauf) und holt
origin/main erst, wenn er dran ist. Kam während seiner Prüfung etwas auf origin/main, fängt er selbst neu an: bei bloßen
TODO-Zeilen in Sekunden, sonst mit voller Prüfung am neuen gemergten Stand, höchstens drei Anläufe. Am Schluss steht die
Dauer, das Warten extra („12 min, davon 7 min gewartet“). Was sonst noch zu tun sein kann:

- fremde uncommittete Änderungen an betroffenen Dateien: nicht anfassen, nicht stashen – dem Besitzer sagen und warten;
- Konflikt (mehr als Stempel) oder rote Prüfung: an den Umsetzer (beheben, bei Konflikt `git merge main` im Worktree,
  nur die betroffenen Tests). Ist der Stand danach `größer`, zuerst Abschnitt 3; dann denselben Befehl noch einmal;
- „nicht prüfbar“ (etwa kein Browser oder kein `uv`): beheben und noch einmal. Nur wenn bewusst ohne diese Prüfung
  veröffentlicht werden soll, `--trotz-nicht-pruefbar` – und dem Besitzer sagen, was nicht geprüft ist;
- Rückgabe 4 (Push abgewiesen): „origin/main hat sich nicht bewegt“ heißt Netz, Rechte oder Hook – beheben; nach drei
  überholten Anläufen später denselben Befehl noch einmal;
- „Gerade läuft …“ mit Abbruch gibt es nur bei `--trocken`: Es wartet nicht;
- veröffentlicht, aber `main` nicht vorgespult oder Worktree noch da: die genannten Befehle im Haupt-Checkout.

Das Veröffentlichen ist damit erledigt. „Umsetzen“, „los“ und „mach fertig“ schließen es ein – auch bei größeren
Umbauten: der Besitzer kann nur testen, was online ist (2026-12-21). Einen Zweig stehen lassen nur mit echtem Grund (etwa
Noten, die nicht frei sind); das Ausprobieren mit echtem Mikrofon oder Instrument kommt nach dem Veröffentlichen als
Zeile unter „Für dich“.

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
abwarten – sonst bleibt dessen verschlüsselte Fassung auf altem Stand. Eigene Commits direkt auf `main` gehen mit `tools/uebernehmen.py --direkt` (er holt den Commit der Action selbst).

Danach den öffentlichen Zweig wie oben übernehmen (nur die README-Zeile; den Commit des Bots holt der Befehl selbst; bringt er nichts,
Worktree und Zweig entfernen und eine TODO-Zeile selbst abhaken und mit `--direkt` veröffentlichen) und die
Auslieferung der Seite kontrollieren (Skill `veroeffentlichen`, „Kontrolle nach dem Push“). Prüfer und Notenlektor bekommen beide Zweige und Worktrees genannt und prüfen an einer
offenen Scratch-Fassung (`--docs`); das Passwort liest die Regie so wenig wie die Agenten (nie `cat geheim.toml`).

## 5. Melden

- Dem Besitzer eine Zeile je übernommenem Schritt: „Stufe 5 (Klavier-Tonhöhe) auf main, veröffentlicht
  (Stempel a1b2c3d4).“ – mit der Adresse der geänderten Seite.
- Sofort melden, wenn etwas aus dem Konzept nachweislich nicht geht – mit Beleg und Vorschlag, und das Konzept
  anpassen.
- Nie „läuft beim Umsetzer, hier fertig“ sagen, solange das Ziel nicht erreicht ist.
- Am Ende: Schritte in `TODO.md` abgehakt (`--erledigt` beim Übernehmen), im Konzept „Umgesetzt am …“ mit
  Abweichungen, was dauerhaft gilt im README. **Beim letzten Schritt eines Konzepts** wandert es nach Skill `konzept`
  mit `git mv` von `konzept/offen/` nach `konzept/erledigt/` (Statuszeile „umgesetzt“, alle Verweise nachgezogen) –
  als letzter Commit der Umsetzung. Was nur der Besitzer prüfen kann – echtes Instrument, echtes
  Mikrofon, Firefox, Handy –, als Zeile unter „Für dich“ in `TODO.md` und im Block „Für dich“ der Antwort.
