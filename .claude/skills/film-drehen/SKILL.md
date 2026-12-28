---
name: film-drehen
description: Den Einführungsfilm der Vanillekipferl-Combo ändern, bauen, prüfen und veröffentlichen – vom Wunsch über den Vorschlag als Tabelle, Entwurf und Skizze, Filmkritiker und Prüfer und einen vollen Bau bis zum Film online; dazu der Stand eines Baus und ob der Film noch zur Seite passt. Verwenden bei „Film ändern“, „Video drehen“, „neue Szene“, „Drehbuch“, „im Film fehlt …“, „Film neu bauen“, „ist der Film noch aktuell“, „Film prüfen lassen“, „Kurzclip“, im Haupt-Chat (Regie).
---

# Film drehen

Für den Haupt-Chat (Regie): Er schlägt vor, steuert, veröffentlicht; Drehbuch, Läufe und Bühne ändern Agenten. Regeln für
Bild, Ton, Text: `film/GESTALTUNG.md`; Befehle: `film/README.md`. **Läufe** sind die echte Seite, Bild für Bild, die **Bühne**
ist die Zeichnung darum herum, **Bögen** sind viele beschriftete Einzelbilder auf einem Blatt.

## Vom Wunsch zum „umsetzen“

1. Zuerst ein Vorschlag im Chat als Tabelle (Zeit, Bild, Ton, Text), dazu die Folgen für die Länge und die Nachbarszenen
   und wie lange die Umsetzung dauert.
2. Gebaut wird erst nach „umsetzen“. Neuer gesprochener Wortlaut nur mit dem Ja des Besitzers.
3. Größeres als eine Szene: zuerst ein Konzept (Skill `konzept`).

## Der Weg

**Vor einem Neubau** `node film/aktuell.mjs` laufen lassen („Ist der Film noch aktuell?“, unten): Es nennt, wo die Seite seit
dem letzten Bau anders geworden ist.

1. Im Worktree des Zweigs Drehbuch, Läufe und Bühne ändern, Entwurf der Szene:
   `node film/bauen.mjs --szene n --entwurf` (knapp 3 min).
2. **Skizze des ganzen Films, bevor irgendwer einen vollen Bau startet:** `node film/bauen.mjs --skizze` (rund 3½ min). Sie
   vergleicht selbst die Seite mit dem letzten Bau und zeigt Nebenwirkungen in anderen Szenen (alt | neu) – beim letzten Mal
   kostete genau das einen zweiten Durchgang. Die Zeichnung der Bühne vergleicht sie nicht; die zeigen nur die Bögen unter
   `film/build/skizze/boegen/`.
3. Agenten `filmkritiker` und `pruefer`, gleichzeitig; ihre Befunde gesammelt beheben, nicht je Befund bauen.
4. **Ein** voller Bau, `node film/bauen.mjs` (rund 12 min). Währenddessen läuft nichts Schweres: keine Tests, keine
   Layout-Prüfung, kein zweiter Bau. Hat sich die Bühne geändert, danach `node film/bauen.mjs --vorschau` (schreibt nur, wenn
   sich etwas ändert). Gestempelt wird erst bei der Übernahme (Skill `veroeffentlichen`).
5. `node film/pruefen.mjs`, dann die Bögen unter `film/build/boegen/` ansehen.

**Ändert sich ausschließlich die Zeichnung der Bühne,** braucht es keinen vollen Bau: in einem frischen Worktree
`node film/bauen.mjs --holen` (holt den letzten Bau), ändern, `--nur-film`, prüfen; Entwurf und Skizze entfallen dabei. Auch
Befunde nach dem vollen Bau, die nur die Zeichnung betreffen, gehen mit `--nur-film`. Ebenso folgt `--nur-film` auf jedes
`--szene n` ohne `--entwurf`; nach jedem Bau wird neu geprüft (`film/README.md`, „Bauen“).

## Wer arbeitet

Der Workflow `film-aendern` geht den ganzen Weg bis zum geprüften Bau (höchstens acht Agenten), **nur auf das Wort des Besitzers**:

```json
{ "kurzname": "film-spuren", "auftrag": "Die bestätigte Tabelle samt Ziel", "szenen": [3], "entscheidungen": "Antworten, wörtlich" }
```

Hat er gehalten (Frage an den Besitzer) oder ist er abgebrochen (dann zuerst den Worktree ansehen): dieselben `args` plus
`"weiter": { "worktree": "../vanillekipferl-combo-<kurzname>", "antworten": "wörtlich" }`, nach Abbruch ist `antworten` der
Stand. Fehlt nur die Schlussprüfung, `filmkritiker` direkt starten. Der Workflow veröffentlicht nichts.

Ohne sein Wort, oder für eine Kleinigkeit, ein einzelner `umsetzer` (Skill `regie`), Kritik und Prüfung wie oben:

```text
Schritt: Film – <Wunsch in einem Satz>.
Szenen: <n, …>. Vorschlag, vom Besitzer am <Datum> mit „umsetzen“ bestätigt: <die Tabelle>
Schon entschieden, nicht neu aufrollen: <Wortlaut, Aussehen, …>
Grenzen: zuerst nur Entwurf und Skizze, dann Halt – den vollen Bau erst, wenn die Regie nach der Kritik schreibt.
Kurzname für Zweig und Worktree: film-<kurz>
```

Nur ansehen lassen: Workflow `film-pruefen` (auf sein Wort) oder `filmkritiker` und `pruefer` direkt; beide ändern nichts.

## Stand

Fragt der Besitzer „stats“, „eta“ oder „wie weit“: `node film/stand.mjs`. Einen langen Bau im Hintergrund starten, die Ausgabe
in eine Datei, darauf einen Monitor, der jeden Schritt meldet. Bei zugeklapptem Deckel steht der Bau und läuft danach weiter.

## Veröffentlichen – nur die Regie

**Freigabe** heißt: Filmkritiker (Schlussprüfung) und Prüfer geben frei, und die Regie hat das Delta seit der letzten Prüfung
und die Bögen selbst gelesen. „Umsetzen“ schließt das Veröffentlichen ein (Skill `regie`, Abschnitt 4); danach eine Zeile
„Für dich“: den neuen Film mit Ton ansehen. Nach der Freigabe, im Worktree des Zweigs, in dieser Reihenfolge:

1. `git merge main` (nicht stempeln), committen, `python3 tools/schranke.py`. Haben sich dabei Drehbuch, Bühne oder Werkzeug des Films geändert,
   neu bauen.
2. `node film/veroeffentlichen.mjs --hoch --probe` – prüft alles und sagt, was geschähe, ohne zu schreiben oder zu laden;
   dann ohne `--probe`. Weigert es sich (wann: `film/README.md`), tun, was die Meldung sagt, nie von Hand an ihm vorbei laden.
3. `film/online.json` committen, gleich danach im Haupt-Checkout `python3 tools/uebernehmen.py <zweig>` (übernimmt,
   stempelt, pusht und wartet auf Pages; Worktree und Zweig lässt er stehen, solange dort der Bau liegt): Film und
   Filmseite gehören zusammen.
4. `node film/veroeffentlichen.mjs --live`. Erledigt ist es nur mit
   Rückgabe 0 – dann ist auch das Release verglichen.
5. Erst jetzt `node film/bauen.mjs --ablegen` (vorher weigert es sich; er ist dann der letzte Bau), dann Worktree und
   Zweig entfernen (`git worktree remove`, `git branch -d`).

**Geht etwas schief:** `--live` ungleich 0 kann auch Netz oder Pages sein – zuerst die Meldung lesen und wiederholen. Zurück:
`node film/veroeffentlichen.mjs --zurueck` (was es holt: `film/README.md`) im Haupt-Checkout oder Worktree mit der aktuellen
`film/online.json` (nach gescheitertem Hochladen noch der bisherige Stand). Holt es den vorigen Film, Drehbuch und Filmseite
auf dessen Stand zurücksetzen, direkt auf `main` veröffentlichen (`python3 tools/uebernehmen.py --direkt -m '…' <Dateien>`), `--live`. War der neue Bau vor dem Zurücknehmen schon abgelegt,
meldet `aktuell.mjs` 2 (letzter Bau passt nicht zum Film online), bis wieder einer veröffentlicht und abgelegt ist.

## Ist der Film noch aktuell?

Gehört nicht zum Veröffentlichen der Seite: Geprüft wird vor einem Neubau des Films und wenn der Besitzer fragt.

`node film/aktuell.mjs` (Dauer, Rückgabe, Grenzen: `film/README.md`). Meldet es „anders“, den Bogen alt | neu unter
`film/build/aktuell/boegen/` ansehen. Ob der Unterschied klein genug ist, entscheidet die Regie: Abstände und Schattierungen
sind es, ein anderer Text, Knopf oder Ablauf auf der Seite ist nie klein. Klein: `node film/aktuell.mjs --passt` im selben
Worktree. Sonst, und im Zweifel, dem Besitzer mit dem Bogen melden.

## Ein weiterer Film oder Kurzclip

Das Werkzeug kann nur diesen einen Film (Läufe und Bühne sind nach Szenennummern gebaut): zuerst ein Konzept (Skill
`konzept`). Wiederverwenden lassen sich Figuren, Bühne, Sprache, Mischung und Filmuhr; neu sind Drehbuch, Läufe und Szenen.

## Nie

Die Schlüsseldatei der Stimmen lesen oder ausgeben (`film/README.md`, „Die Stimmen“), das Passwort der Combo lesen oder
nennen, geschützte Stücke im Film zeigen oder singen lassen, Familienstimmen ohne Ja des Besitzers ins Repo nehmen.
