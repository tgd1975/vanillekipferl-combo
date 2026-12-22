# Konzept: Geschützte Stücke

Stand: 2026-12-21 · Status: **umgesetzt** (Stufen 1 bis 4 am 2026-12-21; Canon in D über die CI veröffentlicht) · betrifft `tools/lied.py`,
`docs/index.html`, `docs/viewer/`, `docs/js/`, `tests/`, `.claude/` (Skills, Agenten, Workflows), das private Repo
`vanillekipferl-combo-privat`

## 1 Ziel

Ein Stück, dessen Noten nicht öffentlich sein dürfen (ein fremdes Arrangement, nur für die Combo), läuft auf der
Seite wie jedes andere – Startseite, Übungsseite, Lernpfad, Notenblätter, PDF –, aber nur mit dem Passwort der Combo.
Im öffentlichen Repo und auf GitHub Pages liegt von seinen Noten nichts Lesbares.

Anlass: Canon in D (Pachelbel) im Satz von Ralf Behrens (free-scores.com, Version 2, ©2016): „not Public Domain …
Prohibited distribution on other website“. Das Repo und die Seite sind öffentlich.

Nicht Ziel:
- Schutz gegen jemanden, der das Passwort kennt oder es mit Aufwand errät – es geht darum, dass die Noten nicht
  öffentlich verbreitet werden;
- Benutzerkonten, je Person eigene Passwörter;
- Zugriffsschutz für Pages über GitHub (gibt es nur mit GitHub Enterprise; ein privates Repo mit Pro hat trotzdem
  eine öffentliche Seite).

## 2 Entscheidungen

| Nr. | Entscheidung | Begründung |
|---|---|---|
| E-1 (Privates Repo) | Die Quellen geschützter Stücke liegen im privaten Repo `tgd1975/vanillekipferl-combo-privat`, ausgecheckt neben diesem (`../vanillekipferl-combo-privat/<titel>-<jahr>/`), angelegt 2026-12-21. Gebaut wird mit dem Werkzeug dieses Repos (`tools/lied.py <pfad>`). | Die LilyPond-Quelle ist selbst die Partitur; sie darf nicht ins öffentliche Repo. |
| E-2 (Passwort) | Passwort der Combo: steht nur in `geheim.toml` im privaten Repo (Besitzer, 2026-12-21). Nie im öffentlichen Repo – nicht in Code, Tests, Commits, Doku, Bildern. | Wer das öffentliche Repo liest, kann sonst entschlüsseln. |
| E-3 (Verschlüsselt ausliefern) | Alles, was die Noten eines geschützten Stücks enthält – Trainer-Daten, Notenblätter (SVG), PDF, Schüttelei-Karte –, kommt nur verschlüsselt nach `docs/`. Schlüssel aus dem Passwort (langsame Ableitung), Entschlüsseln im Browser. | Ein Passwortfeld allein schützt nichts: die Dateien lägen lesbar unter ihrer Adresse. |
| E-4 (Sichtbar bleibt) | Titel, Komponist, Arrangeur mit Link, Jahr, Kacheln der Stimmen und Seitenliste bleiben lesbar; die Kacheln tragen ein 🔒. | Die Combo sieht, dass es das Stück gibt; Nennung und Link zum Arrangeur gehören dazu. **Nachtrag 2026-12-22 (Besitzer, bei Milonga):** die Nennung ist keine Pflicht – Arrangeur oder Heft können genannt werden, müssen aber nicht. |
| E-5 (Einmal eingeben) | Beim ersten Öffnen eines geschützten Stücks fragt die Seite nach dem Passwort und merkt es sich im Browser; ein falsches Passwort meldet sie, ohne etwas anzuzeigen. Vorschlag für den Wortlaut: „Dieses Stück ist nur für die Combo. Passwort:“ – Wortlaut ändert der Besitzer. | Üben soll nicht bei jedem Öffnen am Passwort hängen. |
| E-6 (Ohne Passwort bauen) | Wer das private Repo nicht hat, baut alle öffentlichen Stücke wie bisher; die verschlüsselten Dateien im öffentlichen Repo bleiben dann unverändert. Tests verwenden ein eigenes Probe-Passwort mit einem geschützten Probestück. | Das öffentliche Repo bleibt für sich baubar und prüfbar. |
| E-7 (Instrumentalstück) | Ein Stück ohne Gesang ist erlaubt: die Melodie darf eine Instrumentalstimme sein; ohne Liedtext heißen die Teile „Takt a–b“. | Canon in D: nur zwei Gitarren. |
| E-8 (Lage und Finger) | Je Stimme wählbar: Bundangabe relativ zur Lage – nur 0–4 (0 leer, 1–4 Bund innerhalb der Lage), Lagewechsel markiert, keine Saitenkreise (Besitzer, 2026-12-21, für Canon in D: „nur die Bünde 0–4 im Kontext zur Lage, auch wenn ein Lagewechsel ist, keine Saiten“). Bestätigt durch die Scans (2026-12-21, `../vanillekipferl-combo-privat/quellen/canon-in-d/`): römische Zahl über dem System = Lage (dort, wo sie wechselt), Ziffer 0–4 über der Note = Finger (0 = leere Saite). Der Finger muss nicht dem Bund innerhalb der Lage entsprechen – der Fingersatz des Besitzers gilt, wie er geschrieben ist, und wird nie nach der Bund-Rechnung „korrigiert“ (Besitzer, 2026-12-21: „es ist ja nicht sklavisch, dass der dritte Bund zwingend vom dritten Finger gegriffen werden muss – dafür kann es gute Gründe geben“). Ein Lagenwechsel per Slide (Canon T43→T44) steht als Glissando-Strich. Saitenkreise im Scan werden nicht übernommen. Barrés (im Scan meist Halb-Barrés, „C VII“, „C II“ mit Strich über die gehaltenen Noten) werden übernommen: als Halb-Barré „½C VII“ mit Klammerstrich über die Noten, wo es gilt (Besitzer, 2026-12-21: „es sind auch manchmal Barrees eingezeichnet (Halb-Barrees)“). | So steht es in der Arbeitsversion des Besitzers. |
| E-9 (Verschlüsseln in der CI) | Im privaten Repo steht nur Klartext. Die verschlüsselten Dateien im öffentlichen Repo erzeugt ausschließlich eine GitHub Action des privaten Repos (bei jedem Push auf `main`, täglich und auf Knopfdruck): Sie checkt das öffentliche Repo aus, baut alle geschützten Stücke, stempelt, lässt die Tests mit Passwort laufen (auch die echten Stücke und den Leck-Test) und pusht nach dem öffentlichen `main`. Zugang über einen Deploy-Key mit Schreibrecht nur auf das öffentliche Repo. Lokal bauen Chats geschützte Stücke nur zur Kontrolle in einen Scratch-Ordner, nie ins öffentliche Repo – ein geschütztes Stück veröffentlichen heißt: Quellen nach `main` des privaten Repos (Besitzer, 2026-12-21: „es ist architektonisch die saubere Variante. Wir machen im private Repo plain text, und via CI/CD erstellen wir verschlüsselte Artefakte, die im public Repo stehen“). | Niemand muss wissen, wie man lokal verschlüsselt baut; ein einziger Schreiber für die verschlüsselten Dateien. |
| E-10 (Überlappung) | Saitenstimmen: Töne über einem noch klingenden Ton derselben Stimme (Arpeggio über klingendem Bass, Canon Gitarre 2) werden nur nach dem Einsatz beurteilt, nicht nach der Tonhöhe (`klingtNoch` in `docs/js/bewertung.js`, aus den Notendaten); die Rauschschwelle wird für solche Stimmen gedeckelt (`rauschdeckel`, im Viewer gesetzt, Vierfaches des gemessenen Rauschens, mindestens 0,004). Einsätze, die nur am Tonwechsel erkannt wurden, zählen über einem klingenden Ton nicht (Annahme der Regie, 2026-12-21, Besitzer nicht erreichbar). | Die Tonerkennung hört einen Ton je Messpunkt: Gitarre 2 hatte ohne die Regel rund 25 % Fehlurteile (Bass als Oktave, „falsch“ oder „fehlt“), und ohne Deckel stieg die Rauschschwelle beim Spielen ohne Pause auf den eigenen Pegel, sodass neue Anschläge nicht mehr erkannt wurden. Einstimmige Stimmen ändern sich nicht. |

## 3 Stufen der Umsetzung

| Stufe | Inhalt | fertig, wenn |
|---|---|---|
| 1 (Verschlüsselung) | E-1 bis E-6: `lied.py` baut ein Stück aus einem Pfad außerhalb des Repos; `geschuetzt = true` in `lied.toml` verschlüsselt seine Ausgabe; Startseite, Übungsseite, Noten-Viewer und PDF-Link entschlüsseln nach Passworteingabe; Workflows `neues-stueck` und `stueck-pruefen` und die Agenten kennen Stück-Ordner im privaten Repo. | Ein geschütztes Probestück läuft mit dem Probe-Passwort auf allen Seiten; ohne Passwort ist in `docs/` und im Git-Verlauf keine Note lesbar (Test); Stille Nacht unverändert. |
| 2 (Instrumentalstück) | E-7, E-8 in `tools/lied.py`, Vorlage und Skill `noten-bauen`. | Ein Probestück ohne Gesang mit Lagen-Bundangabe baut, Teile „Takt a–b“, Trainer bewertet die Töne richtig. |
| 3 (Canon in D) | Stück im privaten Repo nach Skill `neues-stueck` (Workflow auf das Wort des Besitzers), Gitarre 1 nach den Scans des Besitzers, Gitarre 2 selbst gesetzt. | Freigabe von Notenlektor und Prüfer, auf der Seite mit Passwort spielbar. |
| 4 (CI) | E-9: Action im privaten Repo, Deploy-Key, lokale Bauten schreiben geschützte Stücke nicht mehr ins öffentliche Repo, Skills/Agenten/Workflows auf „Quellen nach privatem `main` = veröffentlichen“. Canon in D wird als erstes Stück über die CI veröffentlicht. | Ein Push auf privates `main` bringt das Stück verschlüsselt auf die Seite, Tests mit Passwort grün in der CI; ein gleichzeitiger Push ins öffentliche Repo wird aufgefangen. |

## 4 Umgesetzt – Stufe 1 (Verschlüsselung), 2026-12-21, Zweig `geschuetzt`

- **Format** (`tools/schutz.py`, Gegenstück `docs/js/schutz.js`): Datei `<name>.enc` = „VKE1“ · Iterationen (600 000) · Salz (aus der Kennung des Stücks
  gerechnet) · IV · AES-256-GCM, Schlüssel PBKDF2-HMAC-SHA256 aus dem Passwort. Der IV ist ein synthetischer (HMAC über Dateiname und Klartext): derselbe Inhalt
  ergibt dieselben Bytes, ein Neubau ohne Notenänderung ändert nichts im Git; zwei Klartexte teilen nie einen IV. Das Format ist durch eine Probedatei
  (`tests/schutz/probe.txt.enc`) festgelegt – Python schreibt, der Browser-Code liest, beide Tests prüfen es.
- **Dateien:** `docs/songs/<kennung>.json.enc`, `docs/viewer/svg/<kennung>-<n>.svg.enc`, `docs/viewer/<kennung>-schuettelei.html.enc`,
  `docs/noten/<kennung>-notensatz.pdf.enc`. Wechselt ein Stück zwischen offen und geschützt, räumt der Bau die andere Fassung weg.
- **lied.toml:** `geschuetzt = true`; `arrangeur`, `arrangeur_link` (Nennung mit Link, auch für offene Stücke nutzbar). Liste `docs/songs/index.json`: `protected: true`,
  `arranger {name, url}`, `pdf.file` mit `.enc`. Startseite: 🔒 an jeder Kachel, „Satz: <Name>“ mit Link in der Metazeile, PDF-Knopf entschlüsselt beim Klicken.
- **Passwort finden:** `geheim.toml` (`passwort = "…"`) im Stück-Ordner oder nach oben gesucht – im privaten Repo liegt sie an der Wurzel –, oder `--geheim <Datei>`.
  `--privat <Ordner>` nennt das private Repo für `--alle` (Vorgabe: `../vanillekipferl-combo-privat`); fehlt es, bleiben geschützte Einträge und Dateien in `docs/` stehen (E-6).
  Der Bau braucht das Paket `cryptography` (`uv run --with cryptography …`).
- **Seiten:** Übungsseite und Noten-Viewer fragen beim Laden der Daten nach dem Passwort (Dialog, „Dieses Stück ist nur für die Combo. Passwort:“), melden ein falsches, merken ein
  richtiges im `localStorage` (`vk.passwort`); bei „Abbrechen“ bleibt die Seite leer mit „Passwort eingeben“ und „Zur Startseite“. Der Gesangstrainer führt geschützte Lieder mit 🔒 in der Auswahl und **fragt beim
  Auswählen** (Besitzer, 2026-12-21: „Nachfragen“); ist das Passwort schon gemerkt, sind sie gleich da, bei „Abbrechen“ bleibt das bisherige Lied.
- **Tests:** `tests/schutz.test.mjs` (Entschlüsseln, falsches Passwort, verfälschte Dateien, gemerktes Passwort, eine Abfrage für mehrere Dateien),
  `tests/geschuetzt.test.mjs` (in `docs/` keine Quelle, keine offene Fassung, keine Tonhöhen, kein SVG, kein PDF, nichts im Verlauf; mit Probe-Passwort zusätzlich, dass die
  verschlüsselten Dateien wirklich die Noten enthalten), `tests/probestueck.py` (geschützte Fassung des Probestücks mit Probe-Passwort: bestimmt, entschlüsselt gleich der offenen Fassung,
  `--alle` mit und ohne privates Repo, Node-Tests über das Ergebnis, der Leck-Test schlägt bei absichtlichem Leck an).
- **Arbeitsweise:** Workflows `neues-stueck` (Felder `geschuetzt`, `privat`) und `stueck-pruefen`, Agenten `umsetzer`, `notenlektor`, `pruefer`, Skills `neues-stueck`, `noten-bauen`,
  `seite-ansehen`, `veroeffentlichen`, `regie`: Quellen-Commits im privaten Repo (eigener Zweig und Worktree dort), verschlüsselte Ausgabe im Zweig des öffentlichen; das Passwort liest kein Agent.
- **Abweichungen** von E-1 bis E-6: keine. Wortlaut der Abfrage und der Meldungen („Falsches Passwort.“ u. a.) und das Merken des Passworts im
  Klartext im `localStorage` hat der Besitzer freigegeben (2026-12-21). Nicht prüfbar ohne den Besitzer: PDF öffnen in Firefox und am Handy, die Abfrage in Safari.
- **Nachgezogen nach der Prüfung (2026-12-21):**
  - Das Werkzeug bricht ab, wenn ein Stück mit `geschuetzt = true` unter der Wurzel des öffentlichen Repos liegt; ein Test prüft, dass keine
    getrackte `lied.toml` dort `geschuetzt = true` trägt und keine `geheim*.toml` im Repo liegt.
  - Ohne `crypto.subtle` (Seite über http im LAN) meldet die Seite „Zum Entschlüsseln braucht die Seite eine sichere Adresse (https).“, ohne
    vorher nach dem Passwort zu fragen; sonstige Fehler beim Laden zeigen einen Satz, die Technik steht in der Konsole (`verstaendlich` in `docs/js/schutz.js`).
  - Abbruch-Seite des Noten-Viewers: der Hinweis ist kein Fehler (normale Schriftfarbe), beide Knöpfe gleich groß, die leeren Werkzeugknöpfe sind ausgeblendet.
  - Ein gelöschtes oder umbenanntes geschütztes Stück räumt der Bau nicht weg (steht im README): `.enc`-Dateien und Listeneintrag von Hand entfernen.

## 5 Umgesetzt – Stufe 2 (Instrumentalstück), 2026-12-21, Zweig `instrumental`

- **E-7:** `melodie` in `lied.toml` darf jede Stimme außer der Schüttelei sein; `text` ist nur mit Gesangsstimme Pflicht;
  ohne Liedtext heißen die Teile „Takt a–b“ (ein einzelner Takt: „Takt a“); eine Schüttelei-Stimme ohne Silben bricht ab
  (die Karte zeigt die Silben). Stille Nacht und das Probestück mit Gesang bauen byte-gleich wie vorher.
- **E-8:** Fingersatz, Lage und Halb-Barré stehen LilyPond-eigen in `noten.ly` (Schreibweise im Skill `noten-bauen`, Hilfsfunktionen
  `lage` und `halbBarre` im Probestück); `bund_in_noten = false` genügt – das Werkzeug rechnet Saite und Bund für den Trainer wie
  beim E-Bass selbst und schreibt nichts in die Quelle; Fingersatz, Lage und Spanner erscheinen nicht in den Trainer-Daten.
- Probestück ohne Gesang `tests/probestueck-instrumental/` (zwei Gitarren), geprüft in `tests/probestueck.py`; Vorlage und Skill
  nennen die Möglichkeit.
- **Abweichung (Technik, nicht im Konzept):** neues Feld `griff_nennen = false` je Stimme in `lied.toml` (JSON `noGrip`,
  `docs/js/bewertung.js`): die Hinweise des Trainers nennen dann nur den Ton, keine (gerechnete, für die Lage falsche)
  Saite und keinen Bund – so setzt es „keine Saiten“ des Besitzers auch für die Rückmeldung um. Test `tests/instrumental.test.mjs`.
- **Nachgezogen nach der Prüfung (2026-12-21):** `griff_nennen` bei einer Stimme, die keine Saitenstimme ist, meldet der Bau mit „Hinweis: …“ und
  ignoriert es (Test in `tests/probestueck.py`); ein dritter Testfall in `tests/instrumental.test.mjs` hält fest, dass bei `noGrip` der Tipp
  „etwas zu hoch – Saite nachstimmen?“ bei einem knappen Ton bleibt (ein Rat zum Instrument, keine Saitenangabe).

## 6 Umgesetzt – Stufe 4 (CI), 2026-12-21, Zweig `ci` (öffentlich) und `ci` (privat)

- **Action im privaten Repo** (`.github/workflows/veroeffentlichen.yml`, Logik in `.github/skripte/veroeffentlichen.sh`, Passwort in `.github/skripte/passwort.py`):
  Auslöser Push auf `main`, täglich 03:00 UTC (Werkzeug-Änderungen im öffentlichen Repo nachziehen) und `workflow_dispatch` (Eingabe „trocken“: alles außer dem Push);
  `concurrency` ohne paralleles Laufen, ein laufender Lauf wird nicht abgebrochen. Ablauf: privates Repo nach `privat/`, öffentliches Repo per SSH und Deploy-Key
  (Secret `OEFFENTLICH_DEPLOY_KEY`) nach `oeffentlich/` (ganze Historie, der Leck-Test liest sie); uv und Node 24; `LANG=C.UTF-8` (LilyPond setzt „½“ sonst als „?“); das
  Passwort liest `passwort.py` aus `geheim.toml` des privaten Repos, schreibt zuerst `::add-mask::` und dann `VK_PASSWORT` nach `$GITHUB_ENV` (im Log nur `***`; kein eigenes Secret).
  Gebaut werden **nur die Stücke des privaten Repos**, nicht noch einmal die öffentlichen (kein Rauschen, falls LilyPond dort eine andere Fassung hat):
  `tools/lied.py --pruefen --ci-veroeffentlichen privat/*/` (ein Einzelbau ersetzt nur die Einträge dieser Stücke in Liste und Startseite), dann `tools/stempel.py`. Ohne Änderung im
  öffentlichen Repo: „nichts zu tun“, kein Commit, kein Test. Sonst `node --test tests/*.test.mjs` mit `VK_PASSWORT` und `VK_STUECKE` (öffentliche und private Stück-Ordner; die echten
  geschützten Stücke und der Leck-Test laufen mit), Commit als `github-actions[bot]` („… aus dem privaten Repo (Stand <Commit>, <Auslöser>)“) und Push nach `main`. Wird der Push abgelehnt:
  `fetch`, `reset --hard origin/main`, neu bauen und stempeln, höchstens dreimal; kein Rebase. Fehler in Bau oder Tests: nichts gepusht, der Lauf wird rot. Ohne geschütztes Stück
  im privaten Repo: „nichts zu tun“, grün. Gepusht wird nur von `main` aus und ohne „trocken“ (andere Zweige laufen immer trocken).
- **Werkzeug** (`tools/lied.py`): Ein geschütztes Stück darf nur mit `--ci-veroeffentlichen` (und `GITHUB_ACTIONS=true`) ins öffentliche `docs/`; ohne bricht der Bau ab: „geschützte Stücke veröffentlicht
  die CI des privaten Repos – Quellen nach main des privaten Repos pushen; zum Ansehen mit --docs <Scratch-Ordner> bauen“. Mit `--docs` bleibt jedes Stück erlaubt; `--alle` ohne `--docs` und ohne
  Schalter überspringt die geschützten Stücke (docs/ für sie unverändert, wie E-6). Der Schalter gilt nur für geschützte Stücke (ein offenes Stück bricht ab). Mehrere Stück-Ordner in einem Aufruf sind erlaubt.
  `tests/probestueck.py` prüft das alles (Abbruch mit Meldung, Schalter nur in der CI, `--alle` überspringt, mit Schalter dieselben Bytes wie im Scratch-Ordner, nichts ins `docs/` ohne Schalter).
- **Arbeitsweise:** README, Skills `veroeffentlichen`, `neues-stueck`, `noten-bauen`, `regie`, `seite-ansehen`, Agenten `umsetzer`, `pruefer`, `notenlektor` und die Workflows `neues-stueck`, `stueck-pruefen`: ein
  geschütztes Stück ist veröffentlicht, wenn seine Quellen auf `main` des privaten Repos liegen und die Action grün durchlief (`gh run list/watch -R tgd1975/vanillekipferl-combo-privat`, danach Pages wie
  bisher kontrollieren); geprüft wird an einer offenen Scratch-Fassung; in den öffentlichen Zweig eines Stücks kommen keine `.enc`-Dateien mehr. `tests/arbeitsweise.test.mjs` hält das fest.
- **Probelauf (2026-12-21):** Push der Action auf `main` des privaten Repos (dort noch kein Stück): grün, „nichts zu tun“, das Passwort nur als `***` im Log, im öffentlichen Repo nichts geändert;
  ebenso per `workflow_dispatch` auf `main`. Wegwerf-Zweig `ci-probe` im privaten Repo (inzwischen gelöscht) mit dem geschützten Probestück, Probe-Passwort und dem Werkzeug aus dem Zweig `ci`
  (das öffentliche `main` kennt `--ci-veroeffentlichen` noch nicht): Lauf „trocken“ auf GitHub grün – Bau auf dem Runner, Stempel, 450 Tests mit Passwort (auch das Probestück und der Leck-Test),
  Commit lokal, „Trocken: nichts gepusht“. Die Push-Logik (Erfolg, abgelehnter Push mit neuem Bau, fehlschlagende Tests ohne Push, kein Stück, kein Schalter im Werkzeug) wurde lokal gegen ein
  Bare-Repo als „öffentliches Repo“ durchgespielt, auch mit einem Commit, der zwischen Bau und Push dazukam.
- **Nachgezogen nach der Prüfung (2026-12-21):** Tests in der Action mit `--test-concurrency=1`; `VK_PASSWORT` nur für den Testschritt (nicht über `$GITHUB_ENV`, `passwort.py --maskieren` zuerst, `--wert` im
  Testschritt); Warnung (`::warning::`), wenn ein geschütztes Stück in `docs/songs/index.json` keinen Ordner im privaten Repo hat (gelöscht oder umbenannt); Bausteine der Action auf volle SHA, Dependabot
  (wöchentlich) im privaten Repo; LilyPond in der Action festgelegt (`LILYPOND` in `veroeffentlichen.sh`); `paths-ignore` für `README.md` und `quellen/**`; nach einem abgelehnten Push `git clean -fdq docs`;
  Hinweise in Skill `regie`, `veroeffentlichen` (nach einer Werkzeug-, Markup-, Format- oder `schutz.js`-Änderung die Action anstoßen, vor eigenem Push `git pull`) und Agent `pruefer` (Code auf `main` läuft
  mit Passwort und Deploy-Key). Der Rechenzeit-Test ist auf `main` schon umgebaut (Vergleich mit der Bass-Übung).
- **Reihenfolge der Übernahme:** zuerst `ci` ins öffentliche `main` (das Werkzeug kennt den Schalter), dann Quellen ins private `main`; bis dahin endet ein Lauf mit einem Stück rot („kennt --ci-veroeffentlichen noch nicht“), gepusht wird nichts.
- **Nicht prüfbar vom Umsetzer:** der echte Push ins öffentliche `main` (nur lokal gegen ein Bare-Repo und „trocken“ auf GitHub geprüft, um dort nichts Unerwünschtes zu veröffentlichen); der tägliche Lauf (Zeitplan);
  das erste echte Stück (Canon in D) über die CI; Schüttelei-Karte im PDF auf dem Runner mit anderen Schriften als hier (nur bei einem Stück mit Schüttelei, Canon hat keine).
