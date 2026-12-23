---
name: film-drehen
description: Den Einführungsfilm der Vanillekipferl-Combo ändern, bauen, prüfen und veröffentlichen – vom Wunsch über den Vorschlag als Tabelle, Entwurf und Skizze, Filmkritiker und Prüfer und einen vollen Bau bis zum Film online; dazu der Stand eines Baus und ob der Film noch zur Seite passt. Verwenden bei „Film ändern“, „Video drehen“, „neue Szene“, „Drehbuch“, „im Film fehlt …“, „Film neu bauen“, „ist der Film noch aktuell“, „Film prüfen lassen“, „Kurzclip“, im Haupt-Chat (Regie).
---

# Film drehen

Für den Haupt-Chat (Regie): Er schlägt vor, steuert und veröffentlicht; Drehbuch, Läufe und Bühne ändern Agenten. Die
Regeln für Bild, Ton und Text stehen in `film/GESTALTUNG.md`, alle Befehle im Einzelnen in `film/README.md`.

## Vom Wunsch zum „umsetzen“

1. Zuerst ein Vorschlag im Chat als Tabelle (Zeit, Bild, Ton, Text), dazu die Folgen für die Länge und die Nachbarszenen
   und wie lange die Umsetzung dauert.
2. Gebaut wird erst nach „umsetzen“. Neuer gesprochener Wortlaut nur mit dem Ja des Besitzers.
3. Größeres als eine Szene: zuerst ein Konzept (Skill `konzept`).

## Der Weg

Im Worktree des Zweigs, in dieser Reihenfolge:

1. `node film/bauen.mjs --holen` – der letzte Bau kommt nach `film/build`.
2. Drehbuch, Läufe und Bühne ändern, Entwurf der Szene: `node film/bauen.mjs --szene n --entwurf` (rund 3 min).
3. **Skizze des ganzen Films, bevor irgendwer einen vollen Bau startet:** `node film/bauen.mjs --skizze` (rund 3 min). Sie
   zeigt Nebenwirkungen in anderen Szenen – beim letzten Mal kostete genau das einen zweiten Durchgang.
4. Agenten `filmkritiker` und `pruefer`, gleichzeitig.
5. Befunde gesammelt beheben, nicht je Befund bauen.
6. **Ein** voller Bau, `node film/bauen.mjs` (rund 12 min). Währenddessen läuft nichts Schweres: keine Tests, keine
   Layout-Prüfung, kein zweiter Bau.
7. `node film/pruefen.mjs`, dann die Bögen unter `film/build/boegen/` ansehen.

Befunde, die nur die Zeichnung betreffen, brauchen danach keinen vollen Bau (`--nur-film`, dann wieder prüfen).

## Wer arbeitet

Der Workflow `film-aendern` geht den ganzen Weg bis zum geprüften Bau (höchstens acht Agenten) und läuft **nur auf das Wort
des Besitzers**:

```json
{ "kurzname": "film-spuren", "auftrag": "Die bestätigte Tabelle samt Ziel", "szenen": [3], "entscheidungen": "Antworten, wörtlich" }
```

Hat er gehalten, weil eine Frage an den Besitzer offen ist: dieselben `args` plus
`"weiter": { "worktree": "../vanillekipferl-combo-<kurzname>", "antworten": "wörtlich" }`. Er veröffentlicht nichts.

Ohne sein Wort, oder für eine Kleinigkeit, ein einzelner `umsetzer` (Skill `regie`), Kritik und Prüfung wie oben:

```text
Schritt: Film – <Wunsch in einem Satz>.
Szenen: <n, …>. Vorschlag, vom Besitzer am <Datum> mit „umsetzen“ bestätigt: <die Tabelle>
Schon entschieden, nicht neu aufrollen: <Wortlaut, Aussehen, …>
Grenzen: zuerst nur Entwurf und Skizze, dann Halt – den vollen Bau erst, wenn die Regie nach der Kritik schreibt.
Kurzname für Zweig und Worktree: film-<kurz>
```

Einen vorhandenen Film nur ansehen lassen: Workflow `film-pruefen` (auf das Wort des Besitzers) oder die Agenten
`filmkritiker` und `pruefer` direkt; beide ändern nichts.

## Stand

Fragt der Besitzer „stats“, „eta“ oder „wie weit“: `node film/stand.mjs`. Einen langen Bau im Hintergrund starten, die
Ausgabe in eine Datei, und darauf einen Monitor setzen, der jeden Schritt meldet.

## Veröffentlichen – nur die Regie

Nach der Freigabe, im Worktree des Zweigs, in dieser Reihenfolge:

1. `node film/veroeffentlichen.mjs --hoch --bau <Worktree>/film/build --probe` – zeigt, was geschähe; dann ohne `--probe`.
2. `film/online.json` committen, gleich danach den Zweig nach `main` übernehmen (Skill `regie`, Abschnitt 4, **ohne** den
   Worktree zu entfernen) und pushen: Film und Filmseite gehören zusammen.
3. Pages abwarten (Skill `veroeffentlichen`), dann `node film/veroeffentlichen.mjs --live`.
4. Erst jetzt `node film/bauen.mjs --ablegen` (er ist dann der letzte Bau) und den Worktree entfernen.

Geht etwas schief: `node film/veroeffentlichen.mjs --zurueck` holt den vorigen Film zurück; sind Filmseite und
`film/online.json` schon gepusht, auch diese Commits zurücknehmen.

## Ist der Film noch aktuell?

`node film/aktuell.mjs` – 1 s, wenn sich an nichts Gezeigtem etwas geändert hat, sonst rund 2 min. Die Rückgabe: 0 aktuell;
1 anders, mit Szene, Filmzeit und Bogen alt | neu – den Bogen ansehen; 2 nicht feststellbar, den Grund lesen.

Einen neuen Film ist es wert, wenn ein Text anders lautet, ein Knopf an anderer Stelle sitzt oder der Ablauf ein anderer
ist. Abstände und Schattierungen sind es nicht. Im Zweifel dem Besitzer den Bogen zeigen.

## Ein weiterer Film oder Kurzclip

Das Werkzeug kann nur diesen einen Film (Läufe und Bühne sind nach Szenennummern gebaut): zuerst ein Konzept (Skill
`konzept`). Wiederverwenden lassen sich Figuren, Bühne, Sprache, Mischung und Filmuhr; je Film neu sind Drehbuch, Läufe und
Szenen.

## Nie

- die Schlüsseldatei der Stimmen lesen oder ausgeben (`film/README.md`, „Die Stimmen“);
- das Passwort der Combo lesen oder nennen;
- geschützte Stücke im Film zeigen oder singen lassen;
- Stimmen von Familienmitgliedern ohne Ja des Besitzers ins Repo nehmen.
