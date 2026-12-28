---
name: veroeffentlichen
description: Eine Änderung an der Website fertig machen und auf GitHub Pages bringen – Übernahme eines Zweigs oder direkter Commit, Versionsstempel, Tests, Blick in hell und dunkel, Commit, Push auf `main` und die Kontrolle, dass die neue Fassung wirklich ausgeliefert wird. Verwenden vor jedem Commit, der etwas unter `docs/` ändert, und für „veröffentlichen“, „online stellen“, „pushen“, „ist das schon live“, „die Seite zeigt noch den alten Stand“.
---

# Website veröffentlichen

GitHub Pages liefert `main` ab der Repo-Wurzel aus; die Seite liegt unter
https://tgd1975.github.io/vanillekipferl-combo/docs/ (`index.html` an der Wurzel leitet dorthin weiter). Es gibt
keinen Build-Schritt auf GitHub: was in `docs/` committet ist, ist die Seite.

Zwei Wege, beide im Haupt-Checkout auf `main`:

- **Ein Zweig** (Umsetzer, größerer Umbau): `python3 tools/uebernehmen.py <zweig>` – Merge, Versionsstempel, Prüfung,
  Push, Kontrolle der Auslieferung und Aufräumen in einem (Skill `regie`, Abschnitt 4). **Im Zweig wird nie gestempelt:**
  vorhandene `?v=` bleiben stehen, neue Verweise kommen ohne.
- **Ein Commit direkt auf `main`** (kleine Korrektur, TODO-Zeile): die Schritte unten, dann
  `python3 tools/uebernehmen.py --direkt` („Commit und Push“) – er committet, stempelt, prüft und pusht.

## Vor dem Commit

1. Sind Noten geändert worden, zuerst der Skill `noten-bauen` (`tools/lied.py <Stück-Ordner>` erzeugt `docs/songs/`,
   `docs/viewer/svg/`, PDFs; nach einem Umbau am Werkzeug selbst auch das Probestück und `--alle`). Gilt für jedes
   Stück; kommt ein neues dazu, steht es nach dem Push gleich auf der Startseite (kein Entwurf) – darum erst
   veröffentlichen, wenn Notenlektor und Prüfer freigegeben haben (Skill `neues-stueck`).
1a. **Geschütztes Stück** (E-9): Die Quellen liegen im privaten Repo und werden **dort** committet und nach `main` gepusht – das ist die Veröffentlichung. Die Action
   „Geschützte Stücke veröffentlichen“ (`.github/workflows/veroeffentlichen.yml` im privaten Repo) baut dann verschlüsselt, stempelt, testet mit Passwort und pusht
   die `.enc`-Dateien, Liste, Startseite und Stempel als Commit von `github-actions[bot]` ins öffentliche `main`. **Lokal schreibt niemand ein geschütztes Stück ins
   öffentliche `docs/`** (das Werkzeug bricht ab); geprüft wird an einer offenen Scratch-Fassung (`--docs <Scratchpad>/…`, Skill `seite-ansehen`). Vor dem Commit im
   öffentlichen Repo `node tools/tests.mjs tests/geschuetzt.test.mjs` – ohne Passwort darf in `docs/` von den Noten nichts lesbar sein, im Verlauf nie eine offene Datei. Das
   Passwort steht nie in einem Commit-Text, einer Datei oder einem Bild.
2. Versionsstempel (`?v=<8 Hex-Zeichen>` an allen Verweisen auf Skripte, Stylesheets und Daten): **nicht selbst setzen** –
   das macht die Übernahme bzw. `--direkt`. Ohne ihn mischt ein Browser bis zu 10 Minuten lang neue Seiten mit alten
   Skripten, und die Seite sieht kaputt aus.
3. Die Schranke (`tools/schranke.py`) prüft Stempel, `TODO.md`, Tests, bei Noten den Neubau-Vergleich und bei der Seite das
   Layout der berührten Seiten (Näheres im `README.md`, „Trainer prüfen“). Bei einem direkten Commit ruft `--direkt` sie
   selbst auf, an genau dem Stand, den er pusht; vorab nur die betroffenen Tests. Im Zweig lässt der Umsetzer die
   betroffenen Tests und `--einstufung` laufen (Agent `umsetzer`, Schritt 3); voll prüfen die Regie neben dem Prüfer
   (Skill `regie`, Abschnitt 3) und die Übernahme, die sie selbst aufruft.
4. Ansehen in hell und dunkel mit dem Skill `seite-ansehen` – Startseite und die Übungsseite des geänderten Stücks
   (bei einem neuen Stück: der Block auf der Startseite und je eine Stimme jeder Art).
4a. Ändert sich, was Spielende sehen oder bedienen (Knopf, Einstellung, Ablauf, Bewertung), das Handbuch unter
   `docs/handbuch/` im selben Commit nachziehen – die Seite zum Bereich und `einstellungen.html`. Der Einführungsfilm
   gehört nicht zum Veröffentlichen; ob er noch passt, wird erst vor einem Neubau geprüft (Skill `film-drehen`).
5. Kommt eine neue Datei unter `docs/` dazu, die andere Dateien laden (neuer Ordner, neue Endung, neue Art von
   Verweis): in `tools/stempel.py` prüfen, ob `INHALT`, `QUELLEN` und `MUSTER` sie erfassen. Probe: im Verweis muss
   nach dem Stempeln `?v=` stehen.

## Commit und Push

- Standard: nach fertiger, getesteter Änderung committen und pushen, ohne zu fragen (der Besitzer sieht nur GitHub Pages; 2026-12-21). Commit-Texte auf Deutsch (österreichisch), im Stil des
  Verlaufs: Bereich voran, dann was sich für die Spielenden ändert („Trainer Stufe 4: Stimmgerät und Anfangston, …“).
- Größere Umbauten laufen auf einem eigenen Zweig, bis Tests und Prüfer grün sind – dann gleich übernehmen und damit
  veröffentlichen. **Kein „erst ausprobieren, dann veröffentlichen“:** der Besitzer kann nur testen, was online ist
  (2026-12-21). Ausnahme nur mit echtem Grund, etwa Noten, die nicht frei sind. Kleine Korrekturen gehen direkt auf `main`.
- Ein Push auf `main` **ist** die Veröffentlichung – die Familie übt mit dieser Seite. Deshalb nie mit roten Tests.
- Ein Commit ohne Zweig geht mit einem Befehl online, im Haupt-Checkout; er nennt genau die Dateien, auch Erzeugtes, neue
  und gelöschte:

  ```sh
  python3 tools/uebernehmen.py --direkt -m '<Bereich>: <was sich ändert>' -m '<Zuschreibungszeile>' <Datei> …
  ```

  Genannt wird jede Datei einzeln (kein Ordner, kein `.`), und sie geht ganz mit: vor `--direkt … TODO.md` darum kurz
  `git diff TODO.md` ansehen, dort können uncommittete Zeilen anderer Chats stehen. Liegen auf `main` schon ungepushte
  Commits, bricht er mit Dateiangabe ab und nennt sie: deine zuerst ohne Dateien veröffentlichen, fremde nicht anfassen.

  Er committet nur diese (Fremdes im Haupt-Checkout bleibt), holt origin/main, stempelt, prüft mit der Schranke, pusht,
  spult `main` vor und wartet auf Pages. Läuft gerade eine Übernahme, stellt er sich an und committet erst, wenn er dran
  ist; nur `TODO.md` geht sofort. Ohne Gemerktes dauert die Prüfung Minuten: dann als Hintergrundlauf. Ohne Dateien und
  ohne `-m` veröffentlicht er, was schon committet auf `main` liegt. **Nie von Hand `git push origin main`:** Das pusht an
  der Prüfung vorbei und kostet eine laufende Übernahme eine neue. Rückgabewerte im Kopf der Datei.

## Kontrolle nach dem Push

**Geschütztes Stück:** zuerst die Action: `gh run list -R tgd1975/vanillekipferl-combo-privat --limit 3`, dann `gh run watch <id> -R tgd1975/vanillekipferl-combo-privat --exit-status`
(Bau, Tests und Push dauern einige Minuten; bei Rot `gh run view <id> --log-failed`, nichts doppelt anstoßen). Hat sie einen Commit von `github-actions[bot]` auf das
öffentliche `main` gebracht, weiter wie unten; „nichts zu tun“ heißt, der öffentliche Stand war schon aktuell. Das Passwort steht im Log nur als `***`.

Hat die Übernahme das Werkzeug (`tools/`, `tools/lilypond/`), das Startseiten-Markup (`stueck_block`), das Datenformat oder `schutz.js` geändert und liegt schon ein
geschütztes Stück in `docs/`, danach sofort `gh workflow run veroeffentlichen.yml -R tgd1975/vanillekipferl-combo-privat` und mit `gh run watch <id> -R tgd1975/vanillekipferl-combo-privat --exit-status`
abwarten – sonst bleibt dessen verschlüsselte Fassung auf altem Stand. (Den Commit der Action holen Übernahme und `--direkt` selbst.)

`tools/uebernehmen.py` wartet selbst darauf, auch mit `--direkt`. Wenn er „NICHT bestätigt“ meldet:
Pages braucht meist ein bis zwei Minuten. Fertig ist es, wenn die ausgelieferte Seite den neuen Stempel trägt:

```sh
python3 tools/stempel.py --check                                             # nennt den aktuellen Stempel
curl -s https://tgd1975.github.io/vanillekipferl-combo/docs/viewer/ | grep -o '?v=[0-9a-f]\{8\}' | sort -u
```

Stimmen die beiden überein, ist die neue Fassung draußen. Wenn nicht: `gh run list --limit 3` zeigt den Lauf
„pages build and deployment“; nach spätestens fünf Minuten ohne neuen Stempel den Lauf ansehen
(`gh run view <id>`), nicht still weiterwarten.

Im Bericht die Adresse der geänderten Seite nennen – bei einem neuen Stück die Adresse zum Anhören:
`…/docs/viewer/?song=<kennung>&part=<stimme>`. Soll der Besitzer etwas mit echtem Instrument ausprobieren,
kommt das als Todo in `TODO.md` unter „Für dich“ (nächste Kennung steht im Kopf der Datei).

## „Bei mir ist es noch alt“

- Stempel der ausgelieferten Seite wie oben prüfen. Ist er neu, hat der Browser die HTML-Seite selbst noch im
  Zwischenspeicher: neu laden (Strg+F5) oder zehn Minuten warten – die Skripte kommen dann von selbst richtig.
- Ist er alt, wurde nicht gepusht oder der Pages-Lauf ist fehlgeschlagen.
- Gemerkter Stand (Lernpfad, Aufnahmen, gewähltes Mikrofon) liegt im `localStorage` und überlebt Updates. Ändert
  eine Fassung das Format dieser Daten, muss der Code alte Einträge vertragen – niemanden bitten, sie zu löschen.
