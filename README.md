# Die Vanillekipferl-Combo

Notensätze der Familien-Weihnachtsband.

**Website mit Noten und Übungs-Trainer:** https://tgd1975.github.io/vanillekipferl-combo/docs/

| Stück | Ordner |
|---|---|
| Stille Nacht, heilige Nacht | [`stille-nacht-heilige-nacht-2026/`](stille-nacht-heilige-nacht-2026/) |
| Canon in D (Pachelbel, Satz Ralf Behrens; nur für die Combo) | [`canon-in-d-2026/`](https://github.com/tgd1975/vanillekipferl-combo-privat/tree/main/canon-in-d-2026) im privaten Repo (nur mit Zugriff) |
| Milonga (Gitarre solo, ausgeschrieben mit D.C. al Segno e poi Coda; nur für die Combo) | `milonga-2026/` im privaten Repo (kein Link) |
| Morgengruß (Gitarre solo, Lagenübung in der 0., II., V. und VII. Lage, Komponist Ali; nur für die Combo) | `morgengruss-2026/` im privaten Repo (kein Link) |
| Kleiner Walzer (Gitarre solo, Lagenübung in der 0., II., V. und VII. Lage, Komponist Ali; nur für die Combo) | `kleiner-walzer-2026/` im privaten Repo (kein Link) |
| Die Spieluhr (Gitarre solo, Lagenübung in der 0., II., V. und VII. Lage, Komponist Ali; nur für die Combo) | `spieluhr-2026/` im privaten Repo (kein Link) |
| Abendlied (Gitarre solo, Lagenübung in der 0., II., V. und VII. Lage, Komponist Ali; nur für die Combo) | `abendlied-2026/` im privaten Repo (kein Link) |
| Über die Brücke (Gitarre solo, Lagenübung in der 0., II., V. und VII. Lage, Komponist Ali; nur für die Combo) | `ueber-die-bruecke-2026/` im privaten Repo (kein Link) |
| Süßer die Glocken nie klingen (Gitarre solo; nur für die Combo) | `suesser-die-glocken-2025/` im privaten Repo (kein Link) |

Jeder Ordner enthält die Notensatz-Quelle (LilyPond, `.ly`), die Stückbeschreibung `lied.toml` und die fertigen PDFs
unter `pdf/`. Die Besetzung der Combo steht einmal in [`besetzung.toml`](besetzung.toml) (Lagen je Gesangsstimme,
Instrumente mit Stimmung und Kachel): sie ist die Vorgabe für jede `lied.toml`, die nur nennt, wer mitspielt und was
abweicht. Ein Stück darf ohne Gesang sein (`melodie` ist dann eine Instrumentalstimme, die Teile heißen „Takt a–b“), und eine Saitenstimme
darf statt Bundangaben Lage und Fingersatz tragen (Schreibweise im Skill `noten-bauen`). Die **Mundharmonika** (C-Dur-Harmonika, Belegung in `besetzung.toml`) ist eine
gleichberechtigte Stimme: ihre Noten tragen je ein `\loch "6"` / `\loch "-6"` (Minus = ziehen), der Bau prüft es gegen die Belegung, und ihr Blatt ist die **Lochzeile** –
große Zahlen mit Strichen für die Tondauer und der Silbe darunter, ohne Notenlinien, leichte Takte (`leichte_takte` in `lied.toml`) grau –, die `tools/lochzeile.py` beim Bau als
SVG für den Viewer und als PDF-Seite erzeugt; der Trainer hört ihren Ton wie den einer Gesangsstimme (ohne Oktavfreiheit). Ein neues Stück beginnt aus der Vorlage [`tools/vorlage/`](tools/vorlage/) (Skill `neues-stueck`). Gebaut wird mit **einem** Werkzeug für alle Stücke, `tools/lied.py <Stück-Ordner>` (PDF, Notenblätter,
Trainer-Daten und die Schüttelei-Karte, die `tools/karte.py` aus der Schüttelei-Stimme und dem Liedtext erzeugt; `--web`, `--docs <Ziel>`, `--pruefen`, `--alle`, Näheres im Kopf der Datei und im Skill
`noten-bauen`). Das gemeinsame LilyPond (Zeitmarken für den Viewer, Export der Notenereignisse) liegt unter
`tools/lilypond/`. `docs/` ist die GitHub-Pages-Seite (Startseite, Trainer, Noten-Viewer, PDFs,
Trainer-Daten unter `docs/songs/`) samt Gesangstrainer `docs/gesang/` (Töne treffen: Zufall, Sequenzen vom Anfänger bis zum Hobbychor, die Töne
einer Liedstimme der Reihe nach; Logik in `docs/js/tonziel.js`; dazu die Messung „Welche Stimmlage habe ich?“ – Karte unter „Werkzeuge“ auf der Startseite, Übung „Stimmlage“ im Trainer: Sprechlage, tiefster und höchster Ton in Halbtonschritten, Vorschlag unter den sechs Chorlagen, Ablauf und Rechnung in `docs/js/stimmlage.js`; die letzte Messung wird gemerkt (`vk.gesang.stimmlage`) und gibt Zufall und Sequenz den Übungsbereich „Meine“ (ab 14 Halbtönen bequemer Breite), Konzept [`konzept/erledigt/stimmlage-messen.md`](konzept/erledigt/stimmlage-messen.md); die Einstellungen sind
immer eingeklappt und zeigen ihre Wahl in einer Zeile, Anzeige, Knöpfe und ganze Kurve stehen am Handy hochkant ohne Scrollen im Bild). Welche Lieder es gibt, steht in der Liederliste `docs/songs/index.json`
(Kennung, Titel, Jahr, Stimmen mit Kachel, PDF mit Seitenzahl, Seitenliste; neuestes Jahr zuerst): `tools/lied.py` schreibt sie und die Blöcke
der Stücke auf der Startseite (zwischen den Markierungen `stuecke:anfang` und `stuecke:ende` in `docs/index.html`, ohne JavaScript); der
Gesangstrainer und – ohne Angabe eines Stücks – die Übungsseite lesen sie über `docs/js/liste.js` (erstes Stück der Liste als Vorgabe).
Nach einer Sequenz oder einem Lied gibt es Punkte (0–100) und eine Manöverkritik aus den Messpunkten; Berechnung,
Grenzwerte und Texte in `docs/js/kritik.js`, Konzept [`konzept/erledigt/gesang-kritik.md`](konzept/erledigt/gesang-kritik.md). Der Kammerton (a' = 440 oder 443 Hz) gilt für alle Seiten und steht in `docs/js/erkennung.js`.

Das **Stimmgerät** gibt es als Dialog auf der Übungsseite (Knopf „🎚 Stimmen“, Saiten der gewählten Stimme) und als eigene Seite
`docs/stimmen/` (Block „🎚 Stimmgerät“ auf der Startseite, je Instrument eine Kachel `stimmen/?instrument=gitarre|uke-high|uke-low|e-bass`):
Instrument und Kammerton unter „ändern“, Saitenknöpfe wie am Instrument (oberste Saite zuerst, Ukulele g C E A), Antippen spielt den Ton
vor und legt die Saite fest, sonst wird die nächste Saite erkannt; grün ab ±6 Cent, gehalten. Instrumente (Stimmung wie `besetzung.toml`),
Saitenwahl, Urteil und Rat stehen ohne Browser in `docs/js/stimmgeraet.js` (Test `tests/stimmen.test.mjs`, auch mit künstlich gezupften
Saiten bei 440 und 443 Hz); die Wahl liegt unter `vk.stimmen`, Handbuch `docs/handbuch/mikrofon.html#stimmgeraet`.

Die Seite **Einstellungen** (`docs/einstellungen/`, Handbuch `docs/handbuch/einstellungen.html#seite`; Links von der
Startseite unter „Werkzeuge“, der Übungsseite, dem Gesangstrainer und dem Stimmgerät) zeigt, welches Mikrofon gemerkt ist
und welches wirklich läuft, die Werte aus dem Mikro-Check, Kopfhörer und Kammerton und unter „Technik“ die
Track-Einstellungen des Browsers (samt Warnung, wenn ein Filter trotz Bitte an ist). Texte und Werte-Aufbereitung, die auch
das Stimmgerät und die Diagnosezeile im Mikro-Check benutzen, stehen ohne Browser in `docs/js/mikroinfo.js` (Test
`tests/mikroinfo.test.mjs`). Die Seite schreibt nichts Neues: alles liegt wie bisher unter `vk.mikro` und `vk.kammerton`.

**Welches Mikrofon gemerkt wird** (`vk.mikro`, `Mikro.open` in `docs/js/mikro.js`): Ein Öffnen von selbst schreibt Gerät und
Name nur, wenn noch keines gemerkt ist oder das gemerkte läuft (`darfMerken` in `mikroinfo.js`: gleiche Kennung oder gleicher
Name). Fehlt das gewählte und läuft das Standardgerät, bleibt die Wahl stehen; „Mikrofon an“ verlangt es beim nächsten Mal
wieder (`gemerkteKennung`, auch über den Namen bei neuer Kennung). Nennt der Browser die Namen erst mit offenem Mikrofon
(Firefox, Safari), sucht `open` nach dem Ausweichen einmal danach und nimmt es im selben Einschalten. Die Wahl aus einer Liste
und „nehmen“ im Mikro-Check werden sofort beim Tippen gemerkt (`merkeWahl`), ein bis zum Ende gemachter Check merkt das
laufende Gerät – außer beim Einstieg nur zur Verzögerung (Schritt 4), solange man nicht zu Schritt 2 zurückgeht. Chromes „default“ ist der Standard des Systems: ist er gemerkt, folgt die Seite ihm; die Kennung eines
bestimmten Geräts ersetzt er nie. Test `tests/mikro-merken.test.mjs`.

Das **Mikrofon läuft im Dauerbetrieb** (`docs/js/mikro.js`, `docs/js/wach.js`; Übungsseite und Gesangstrainer): solange es offen und die Seite
sichtbar ist, bleibt der Bildschirm an (Wake Lock), und endet der Track (`ended`), bleibt er länger als eine Sekunde stumm (`mute`, in Firefox
beim Sperren üblich) oder kommen keine Blöcke mehr, öffnet `Mikro` dasselbe Gerät von selbst neu (3 Versuche mit wachsender Pause, die Abnehmer
bleiben angemeldet, der eigene Kontext fürs Mikrofon wird neu angelegt); beim Zurückkommen werden die AudioContexts fortgesetzt (ohne Fingertipp
beim nächsten Tipp). Die Entscheidungen sind reine Funktionen (`mikroDefekt`, `wiederPlan`; Test `tests/mikro-dauer.test.mjs`, dort auch der Wake
Lock); das Wiederverbinden von `Mikro` prüfen `tests/mikro-wiederverbinden.test.mjs` und `tests/mikro-abbruch.test.mjs` mit nachgestelltem Browser
(`tests/mikro-attrappe.mjs`) – sie warten in echter Zeit und laufen deshalb als zwei Dateien nebeneinander. Der Ablauf mit
gefälschtem Mikrofon im Browser (Chrome und Firefox) steht in `tools/mikro-pruefen.cjs` (dort auch: gemerktes Gerät fehlt und bleibt
gemerkt, Gerätewechsel auf Einstellungsseite und Stimmgerät). Eine Aufnahme auf der Übungsseite endet beim Ausfall wie „Stopp“. Hat der Eingang keine Kanäle (Firefox, wenn das Gerät Stille liefert), reicht der Worklet (`docs/js/mikro-worklet.js`) Stille
weiter statt nichts – sonst hielte die Wache das für ein totes Mikrofon –, und beim Schließen sagt `Mikro` ihm, dass er aufhören soll.

Das **Protokoll** (`docs/js/protokoll.js`, Test `tests/protokoll.test.mjs`) schreibt auf allen Seiten mit, was geschieht: Seite (sichtbar/versteckt,
pagehide, Fehler, Geräteliste), Mikrofon (jedes `open()` mit allen Track-Einstellungen, Track-Ereignisse, „verloren“ mit Grund und Zustand, Neuöffnen,
Kontexte), Blockstatistik alle 10 s (Lücken, Sprünge, stille Blöcke, Pegel, Uhren), Wake Lock, Hauptthread-Aussetzer, Mikro-Check (Rauschmessung,
Proben) und je Aufnahme auf der Übungsseite alles zum Nachrechnen samt Pegel-, Ton-, Soll- und Schwellenspur und den fehlenden Noten. Es liegt als
Ringpuffer (höchstens 600 Zeilen, rund 40 kB) im `localStorage` (`vk.protokoll`), enthält keine Abtastwerte und ändert nie das Verhalten (das Worklet
zählt Schritte ohne Eingangskanäle nur mit, höchstens eine Zeile je Sekunde). Der Besitzer kopiert es mit „Protokoll kopieren“ (Übungsseite: ⋯ Mehr; Gesangstrainer: ganz unten; Mikro-Check: letzter
Schritt) in den Chat; „Aufnahme speichern (WAV)“ speichert die letzte Aufnahme. `tools/mikro-pruefen.cjs` prüft die Zeilen im Browser, dazu den stillen Eingang
(`--nur-stille`, `--protokoll <Datei>` schreibt das Protokoll). Handbuch: `docs/handbuch/mikrofon.html#protokoll`.

Die **Tonerkennung der Übungsseite und des Gesangstrainers** rechnet in einem Modul-Worker (`docs/js/erkenner.js`, `erkenner-worker.js`,
gemeinsame Arbeit in `erkenner-kern.js`; Konzept [`konzept/erledigt/auslastung.md`](konzept/erledigt/auslastung.md)), damit die Seite auch am
ausgelasteten Rechner flüssig zeichnet. Die Messpunkte sind dieselben wie bei `Analysator.feed` und kommen nur etwas später: jeder trägt, was
beim Übergeben seines Blocks dazugehört hat (Lauf, Zielton), und vor jeder Wertung wird der Rückstand abgewartet – so lange, wie der Worker
antwortet, gewertet wird nie ohne den Rest (dauert es länger als eine halbe Sekunde, steht dort, wo das Ergebnis erscheint, „wird
ausgewertet …“; wer die Seite dabei verlässt, für den rechnet sie den Rest sofort). Kann der Browser keinen Modul-Worker, lädt er nicht,
stirbt er oder antwortet 3 s lang nicht mehr, rechnet die Seite ohne Lücke weiter wie früher (im Protokoll: Zeile „erkennung“; nach einem
Rückfall mitten im Lauf können bei lauterem Raumrauschen als beim Mikro-Check einzelne Messpunkte abweichen). Der größte Rückstand steht
am Ende jeder Aufnahme. Stimmgerät und Mikro-Check rechnen auf der Seite. Test `tests/erkenner.test.mjs`.

Der **Lastwächter** (`docs/js/lastwaechter.js`, gleiches Konzept, Stufe 2) merkt auf der Übungsseite und im Gesangstrainer an den eigenen
Symptomen – Abstand zwischen zwei Bildern, Rückstand der Erkennung –, dass es eng wird, und schaltet zwischen „Voll“, „Sparsam“ (während
der Aufnahme höchstens einmal je Sekunde ausgewertet, das Blatt springt, die Kurve im Gesangstrainer seltener) und „Nur das Nötigste“
(Rückmeldung am Zeilenende, Hinweis „Rechner ausgelastet“ in der Kopfleiste); nach rund 1 s Rucklern eine Stufe hinunter, nach rund 10
ruhigen Sekunden eine hinauf. Gespart wird nur bei Anzeige und Zeitpunkt: Urteile und Ergebnis sind in jeder Stufe gleich. Jeder Wechsel
steht im Protokoll (Zeile „last“), am Ende jedes Laufs die Zeit je Stufe; `?laststufe=1|2` in der Adresse hält eine Stufe fest. Den
Nachlauf der Übungsseite entscheidet `docs/js/nachlauf.js`, was eine Auswertung in den gemerkten Stand der Aufnahme schreibt, steht in
`docs/js/aufnahme.js`. Test `tests/lastwaechter.test.mjs`.

**Abspielen im Viewer** (`docs/js/wiedergabe.js`, Test `tests/wiedergabe.test.mjs`): Töne und Klicks werden gesammelt und nur zwei Sekunden voraus angelegt; Töne
einer Gruppe, die gerade stumm ist (Lautstärke 0, auch Aufnehmen ohne Kopfhörer), legt `anlegen` gar nicht an – Alt 1 „frei“ rechnet nur noch Alt 1, Klavier und E-Bass
statt aller elf Stimmen (am Handy stotterte es). Wird eine Spur während des Laufs lauter gedreht, setzt sie bis zu zwei Sekunden später ein; Einzählklicks und der Anfangston
gehen immer durch. Der Strich (`drawCursor`) liest nur bei Zeilenwechsel und Sprung (Seitenbreite aus
`ResizeObserver`/`neuMessen`, nichts mehr je Bild) und schreibt erst bei mehr als 0,5 px Änderung. Das Blatt rollt `VORBLAETTERN` (0,7 s Echtzeit, tempounabhängig) vor dem
Zeilenende zur nächsten Zeile – diese steht samt Akkorden und Rückmelde-Streifen oben unter dem Kopfbereich (`zeilenOben`), unten hängt `platzUnten` Platz an, damit auch die
letzte Zeile ganz hinaufrücken kann. Beim Start jedes Laufs und beim Zurücksetzen der
Stelle (Schrittwechsel, Schleife über das Menü oder „üben“; nicht beim Antippen im Blatt, solange nichts läuft) rückt `zurZeile` die Zeile der Stelle sofort dorthin – auch
wenn sie noch zu sehen ist; ein noch laufendes Vorblättern endet damit. Am Rechner steht die Knopfleiste links fest am Bildschirm
(`--leiste-oben`, `leisteSetzen`): unter Kopfleiste, Hals und Schrittzeile, die dort eine Zeile bleibt (Kürzung mit „…“, voller Text im
`title`). Griffhilfe, „Gehörter Ton“, die Abzeichen-Meldung (`#abzZeile`) und die Zusammenfassung stehen rechts daneben, der
Kopfbereich nimmt links davon keine Tipps an; nur die aufgeklappte Schrittliste überdeckt die Leiste. Am Ende jedes Laufs schreibt das Protokoll eine Zeile „Wiedergabe: …“ (Ausgabe-Verzögerungen, Abtastrate, höchste Zahl gleichzeitig klingender Töne,
lange Bilder über 50 ms, Unterläufe aus `AudioContext.playbackStats`, wo der Browser sie kennt).

**Größerer Tonpuffer nach Aussetzern** (`docs/js/tonpuffer.js`, nur Übungsseite; Konzept `konzept/erledigt/auslastung.md`, Stufe 3):
Normal läuft der Ton mit `latencyHint` „interactive“. Hatte ein Durchgang Unterläufe, bekommt der nächste 0,1 s; nach drei ruhigen
Durchgängen geht es zurück, nach jedem Rückfall erst nach doppelt so vielen (höchstens zwölf). Umgestellt wird nur beim Start eines
Durchgangs, nie mitten darin und nicht innerhalb einer Schleife: ein `latencyHint` gilt je AudioContext, also wird ein neuer gebaut, und
das Mikrofon hängt seinen laufenden Strom um (`Mikro.umziehen`, keine neue Rückfrage). Die gemerkte oder geschätzte Verzögerung gilt für
den normalen Puffer und bleibt unberührt; der Unterschied der Ausgabe-Verzögerung (`outputLatency` + `baseLatency`, Median) wird je
Durchgang dazugerechnet, für Strich, Wertung, „eigene Aufnahme mitspielen“ und „Gehörter Ton“ (in Chrome gemessen rund 0,36 s). Der
Mikro-Check stellt vorher auf normal zurück (geht das nicht, bittet die Seite ums Neuladen). Das Umstellen dauert bis knapp eine
Sekunde: der Knopf zeigt dabei schon „Stopp“ bzw. „Pause“, und was einen laufenden Durchgang beendet, verwirft auch den wartenden
Start. Nur wo der Browser Unterläufe zählt (neues Chrome und Edge), passiert etwas – Firefox zählt sie nicht und
lässt `latencyHint` ohne Wirkung. Der Stand wird nicht gespeichert, nach dem Neuladen gilt wieder der normale Puffer; jede Umstellung
steht im Protokoll. Test `tests/tonpuffer.test.mjs`.

Das **Fußpedal** (AwesomeStudioPedal, ein Bluetooth-Pedal mit vier Tasten, das sich als Tastatur meldet) steuert Übungsseite und
Gesangstrainer: A Bild auf (zurück), B Bild ab (weiter), C Pos1 (Aufnehmen, läuft die Aufnahme: sofort von vorn mit Einzählen; im
Schritt „Anhören“ und auf dem Notenblatt ohne Stimme Abspielen, ebenfalls mit Einzählen; der Knopf ▶ beginnt sofort), D Ende („fertig“). Die Leertaste bleibt an der Tastatur Start/Stopp. Die Zuordnung Taste → Aktion steht ohne Browser in
`docs/js/pedal.js` (Test `tests/pedal.test.mjs`), die Ereignisse und der Hinweis „▶ Start“ in `docs/js/pedalanzeige.js` und `docs/pedal.css`.
Die fertige Konfiguration fürs Pedal liegt unter [`docs/pedal/vanillekipferl-combo.json`](docs/pedal/vanillekipferl-combo.json), geprüft gegen
eine Kopie des Schemas des Pedal-Projekts (`tests/profiles.schema.json`, kleiner Prüfer in `tests/jsonschema.mjs`); Handbuch-Kapitel
`docs/handbuch/pedal.html`. Konzept [`konzept/offen/pedal.md`](konzept/offen/pedal.md).

Der **Lagentrainer** (`docs/lagen/`, Konzept [`konzept/erledigt/lagentrainer.md`](konzept/erledigt/lagentrainer.md), Stufen 1 „Fragen“, 2 „Stand und Landkarte“, 3 „Alle Töne, alle Lagen“, 4 „Blitzrunde und Abzeichen“, 5 „E-Bass und Ukulele“, 6 „Merkhilfen“ und 7 „Tempo-Balken und Notenkreis“) übt am Bildschirm
die Töne am Griffbrett von Gitarre, E-Bass und Ukulele, ohne Mikrofon und ohne Stück: „Wo ist überall ein A?“ (alle Stellen antippen, Kästchen zeigen die Zahl) und
„Welcher Ton ist das?“ (Stelle in „VII. Lage · 3. Saite · Bund 10“, Knöpfe C D E F G A H), in allen 13 Lagen (0. bis 12., die 12. bis Bund 15) mit den sieben Stammtönen oder allen zwölf Tönen, in Runden
von 10 Fragen mit Punkten, Serie und Sternen am Ende. Bünde zählen vom Sattel, das Griffbrett steht wie die Tabulatur (hohes e oben,
Sattel links). Die Logik für Bund 0–15, Lage 0–12 und alle zwölf Töne steht ohne Browser in
`docs/js/griffbrett.js` (Test `tests/lagen.test.mjs`: Ton jeder Stelle, Fragen, Punkte, Sterne, Stand, Speicher); `docs/lagen/lagen.js` zeichnet das SVG und führt
die Runde. **Stand (Stufe 2):** je Stelle die letzten drei Antworten (richtig, Zeit) – daraus *sitzt* (drei richtig, im Schnitt unter 3 s), *geht* (die letzten zwei richtig),
*unsicher*, *neu* –, und die Fragen werden nach Gewicht gezogen (neu 3, unsicher 4, geht 2, sitzt 1; „Finden“ nimmt das höchste der Stellen eines Tons), das
Unsichere kommt also öfter. Je Lage, Aufgabe und Tonvorrat wird das beste Ergebnis (Sterne, Punkte) gemerkt. Neben der Runde zwei Ansichten, erreichbar über die Leiste oben:
**Lagen** (Kacheln mit „n von m sitzen“, Balken und Sternen) und **Mein Griffbrett** (Bund 0–15, jede Stelle nach Stand, nur zum Ansehen, gezählt je Tonvorrat: „47 von 59“);
„Stand zurücksetzen“ in den Einstellungen mit Rückfrage im Seitentext. Alles liegt unter **einem** Schlüssel `vk.lagen`
(`{v: 1, instrument, uke, lage, aufgabe, toene, klang, instrumente: {gitarre: {stellen: {"3.10": [[1, 1.8], …]}, beste: {"5.beides.stamm": {sterne, punkte}}}}}`), der Stand je Instrument
(seit Stufe 5 daneben `e-bass` und `ukulele`; ein Eintrag der Stufen 2–4 ohne `instrument` und `uke` bleibt lesbar und ist die Gitarre mit hohem g); kaputte oder gesperrte Speicher werden still ersetzt. Handbuch `docs/handbuch/lagen.html`, Block „🎸 Lagentrainer“ auf der Startseite.
`tools/layout-pruefen.cjs` prüft die Seite auch beim kleinen iPhone (375×667, ohne Scrollen), in allen drei Ansichten.
Dazu die **Merkhilfe** (Stufe 6, Entscheidungen E-16 bis E-18, E-22, E-23): ein aufklappbarer Kasten „💡 Merkhilfe“ unter den Einstellungen mit dem Anker der gewählten Lage (0. Lage: die leeren Saiten mit
„Eine Alte Dame Geht Heute Einkaufen“; II., V., VII. Lage nach der Tabelle in Abschnitt 5a des Konzepts, die übrigen Lagen nach der Anker-Regel) und den Regeln für jede Lage
(Oktave, 1. und 6. Saite gleich, Halbtöne E–F und H–C). Er ist zugeklappt, wenn er erscheint, und nur im **Startbild** (beim Öffnen der Seite und nach jedem Lagenwechsel: Griffbrett der Lage, Merkhilfe,
großer Knopf „Runde starten“, erst der startet Frage 1 und die Uhr) und am Rundenende erreichbar, nie während einer Frage. Alle Töne rechnet
`docs/js/merkhilfe.js` aus der Stimmung (kein Tonname von Hand im Seitentext; Test `tests/merkhilfe.test.mjs`: jede Zeile gegen die Stelle am Griffbrett, die Oktav-Regel an jeder Stelle der Lagen 0–12);
`docs/lagen/merkhilfe-kasten.js` und `merkhilfe.css` zeichnen ihn.
**Alle Töne, alle Lagen (Stufe 3, E-3, E-4, E-5, E-11):** Die Einstellung „Töne“ (`stamm` · `alle`, Vorgabe Stammtöne, gemerkt unter `toene` in `vk.lagen`) schaltet die fünf Töne mit Vorzeichen zu, jeder mit zwei
Namen (Cis = Des … Ais = B, `NAMEN` in `griffbrett.js`): „Finden“ fragt im Wechsel mit einem der beiden Namen (`frage.name`, nach Zufall; „Fis“ und „Ges“ verlangen dieselben Stellen),
„Benennen“ hat 12 Knöpfe in zwei Reihen wie ein Klavier (je Ton ein Knopf „Fis / Ges“, beide Schreibweisen sind richtig; das Griffbrett macht dabei Platz, weil dort nichts getippt wird), am Rechner gelten
C D E F G A H, B und Umschalt + C D F G A (Cis Dis Fis Gis Ais; `tonVonTaste`). Alle 13 Lagen sind frei wählbar: 0 · 2 · 5 · 7 groß, „weitere Lagen“ klappt 1, 3, 4, 6, 8–12 auf, „gemischt“ fragt in allen Lagen, in denen
irgendwo (irgendeine Aufgabe, irgendein Tonvorrat) schon ein Stern erreicht ist (`lagenMitStern`; Lage nach dem mittleren Gewicht, ohne Stern erklärt das Startbild statt einer leeren Runde; Bestwerte unter dem Schlüssel
`gemischt.<Aufgabe>.<Tonvorrat>`). „Nächste Lage“ geht 0 → 2 → 5 → 7, dann I., III., IV., VI., VIII. … XII. und von dort wieder zur 0. Lage (E-24; `LAGEN_FOLGE`). Die Lagen-Übersicht hat vier große Kacheln, neun kleine („Weitere Lagen“) und die Kachel „gemischt“, ohne Scrollen auch beim kleinen iPhone;
Karte und Kacheln zählen je Tonvorrat („von 59“ bzw. „von 96“). Die Merkhilfe gilt für alle Lagen (bei „gemischt“ nur „In jeder Lage“) und nennt mit allen zwölf Tönen beide Namen („Fis/Ges“).
**Blitzrunde und Abzeichen (Stufe 4, E-4, E-7, E-8):** Im Startbild steht neben „Runde starten“ der Knopf „⚡ Blitzrunde“ (nicht bei „gemischt“) und darunter eine Zeile mit der Regel und dem Bestwert: 60 Sekunden, so viele
„Benennen“-Fragen wie möglich in der gewählten Lage und im gewählten Tonvorrat, ein Fehler kostet 3 Sekunden (`BLITZ`, `blitzRest` in `griffbrett.js`). Die Restzeit steht groß in der Leiste samt Balken (die letzten 10 s rot); die Uhr steht, wenn die Seite
nicht sichtbar ist oder eine andere Ansicht offen ist und während der Rückmeldung nach einem Fehler (1,2 s, danach geht es von selbst weiter); eine richtige Antwort geht nach 0,25 s weiter. Gezählt werden die richtigen Antworten, der Bestwert gilt je Lage und Tonvorrat
(`blitz: {"5.stamm": 23}` im Stand des Instruments, `merkeBlitz`); die Antworten gehen wie in jeder Runde in den Stand je Stelle (nach Gewicht gefragt), geben aber keine Sterne. Die **Abzeichen** (`ABZEICHEN`, `pruefeAbzeichen` in `griffbrett.js`, Test
`tests/lagen-blitz.test.mjs`) sind nur Meilensteine: „0. Lage sitzt“ und „Vier Lagen“ (0., 2., 5., 7.) je Tonvorrat – Stammtöne bzw. alle zwölf –, „Mit Vorzeichen“ (eine Lage mit allen zwölf Tönen auf ★★★, irgendeine Aufgabe) und „Ganzes Griffbrett“
(alle 96 Stellen sitzen). Geprüft wird nach jeder Antwort und am Rundenende; ein neues Abzeichen steht am Ende der Runde hervorgehoben, jedes mit Datum (`abzeichen: {"lage0.stamm": "2026-12-21"}`), und bleibt, auch wenn eine Stelle später wieder unsicher wird;
„Stand zurücksetzen“ löscht es mit dem Stand. Zu sehen unter „Lagen“ → „🏅 Abzeichen“ (Ansicht mit erreichten und offenen Abzeichen samt Fortschritt). Der Stand aus Stufe 2 und 3 bleibt lesbar (beide Felder sind neu und fehlen dort).

**Tempo-Balken und Notenkreis (Stufe 7, E-29 bis E-33):** Während einer Frage („Benennen“, „Finden“; nicht in der Blitzrunde) zeigt ein kleiner Balken „Zeitbonus“ die Kurve von `tempoPunkte()`
(`tempoAnteil` in `griffbrett.js`: voll bis 2 s, leer ab 6 s; kein Zeitlimit; bei „Finden“ je Stelle neu); am Rundenende steht „Antworten 100 von 100 · Tempo 25 von 50“ (`punkteAufgeteilt`, `rundeAuswerten`: `antwortPunkte` + `tempoPunkte` = `punkte`),
dazu die Regel und ein Link zum Handbuch (`#runde`). Die Antwortknöpfe bei „Benennen“ stehen als **Notenkreis** (Vorgabe, `kreisPlatz`: C oben, im Uhrzeigersinn Halbton für Halbton, 44-px-Knöpfe, die Rückmeldung in der Mitte) oder als Klaviertasten:
Einstellung „Antworten“ (`antworten`: `kreis` | `tasten` in `vk.lagen`, alte Stände ohne das Feld sind Kreis). `neueFrage({ schon })` lässt keine identische Frage zweimal kommen (Benennen dieselbe Stelle, Finden derselbe Ton in derselben Lage; reicht der Vorrat nicht, erst
alle einmal, dann alle zweimal, auch in der Blitzrunde). Das Griffbrett zeichnet `docs/lagen/brett.js` für das Spielbrett und für das beschriftete Brett in der Merkhilfe (alle Töne, Stammtöne kräftig). Test `tests/lagen-kreis.test.mjs`.
**E-Bass und Ukulele (Stufe 5, E-13 bis E-15, Konzept Abschnitt 6a):** `griffbrett.js` kennt die Stimmung als Parameter (`GITARRE`, `E_BASS`, `UKE_HOCH`, `UKE_TIEF` mit `saiten` als MIDI und `namen`, wie
`besetzung.toml`; Vorgabe überall die Gitarre, `stimmungVon(instrument, uke)`): Ton, Stellen, Fragen, Zählung („von 96“ Gitarre, „von 64“ E-Bass und Ukulele, Stammtöne 59, 39, 38) und Abzeichen
richten sich nach der Saitenzahl, Bund 0–15 und Lage 0–12 gelten für alle. Der Block „🎸 Lagentrainer“ auf der Startseite hat je Instrument einen Knopf (`lagen/?instrument=gitarre|e-bass|ukulele`; die Adresse wählt das Instrument und wird
wie jede Wahl gemerkt), die Einstellungen ein Feld „Instrument“ und bei der Ukulele „4. Saite: hohes g · low G“ (`uke`: `hoch` | `tief`): Das ändert nur Klang und Beschriftung der 4. Saite („4 · g“, „4 · G“),
der Stand der Ukulele ist ein einziger. Stand, Sterne, Bestwerte, Blitz-Bestwerte und Abzeichen liegen je Instrument unter `instrumente.<gitarre|e-bass|ukulele>`; „Stand zurücksetzen“ löscht nur das gewählte.
Das Griffbrett hat vier Zeilen (höher, bis 72 px) mit der dünnsten Saite oben; der E-Bass klingt (MIDI aus der Stimmung, Klang „bass“ in `synth.js`) eine Oktave unter der Gitarre. Die Merkhilfe rechnet aus
der Stimmung und zeigt nur, was stimmt: beim Bass „Bund 5 = nächste leere Saite“ ohne Ausnahme, bei der Ukulele Bund 4 zwischen C- und E-Saite als Ausnahme, die Oktav-Regel bei hohem g nur von der C-Saite aus,
„1. und 6. Saite“ und je Instrument sein Merksatz der leeren Saiten („Eine Alte Dame …“ Gitarre, „Eddie Ate Dynamite, Good-Bye“ E-Bass, „My Dog Has Fleas“ Ukulele, E-28). Tests `tests/lagen-instrumente.test.mjs` (jede Stelle gegen `besetzung.toml`, hohes g und low G, Gitarrenstand aus Stufe 2–4, Merkhilfe).

Die **Abzeichen** (Seite `docs/abzeichen/`, Konzept [`konzept/erledigt/abzeichen.md`](konzept/erledigt/abzeichen.md), Stufe 1 „Liste, Gesang, Lagen“ und Stufe 2 „Stücke“) sind Medaillen mit Rang Bronze, Silber, Gold (höher schließt niedriger ein, E-3): „Sequenzen“ und „Stimmlage“ im Gesangstrainer, je Instrument drei Medaillen aus den Abzeichen des Lagentrainers, je Instrument „Gestimmt“ im Stimmgerät (E-14, E-15) und – Stufe 2 – je **Stück und Stimme** eine Medaille je Tempo des Lernpfads (unten, „Tempi je Stück“), in der Vorgabe zwei – **langsam** (`langsam.<stück>.<stimme>`, 🐢: Bronze „Alle Teile“ = jeder Teil langsam, Silber „Ganzes Stück“ ab 80 %, Gold „Sitzt sicher“ ab 95 % bei „Das ganze Stück – langsam“ mit Mikrofon; unabhängig von der im Tempo und in der Liste direkt davor) und im Tempo (`stueck.<stück>.<stimme>`: Bronze „Alle Teile“ = jeder Teil im Tempo, ohne Mikrofon zählt „geübt“ nur hier (E-2); Silber „Ganzes Stück“ ab 80 %, Gold „Auftrittsreif“ ab 95 % bei „Das ganze Stück – im Tempo“ mit Mikrofon), „Lied gesungen“ je Gesangsstimme (`lied.<stück>.<stimme>`: 60, 80, 95 Punkte, ganzes Lied, Genauigkeit normal oder streng) und „Zweite Stimme“ je Stück (`stueck.<stück>.zweite`: zwei Stimmen verschiedener Art im Tempo auf Silber, E-9) – dazu seit dem Notenlesetrainer (Stufe 4) je **Set** eine Medaille 👀 (`lesen.<schlüssel>.<vorzeichen>.<bereich>`, etwa `lesen.violin.kreuz.kern`, die erste Kennung mit **vier** Teilen: `stimmeZu` verlangt für Stücke und Lieder genau drei, `rangDef` kennt die vier über `medailleSatz`; Bronze 60 %, Silber 80 %, Gold 95 % und Tempo 75 einer Lernrunde, die Challenge gibt keine; das Zeichen unten rechts aus Vorzeichen und Bereich, ♯ ♭ ♯♭ und ↑ ↓ ↕, E-17; die Liste zeigt als Raster nur offene Sets, `lesenMedaillen`/`lesenAlle`/`lesenUebersicht`; Meldung „🏅 Neues Abzeichen: Notenlesen · Kreuz · Kernoktave – Silber“; Ränge aus `vk.lesen` werden mit ihrem Datum nachgetragen, `lesenOeffnen`, `lesenGespielt`; Test `tests/abzeichen-lesen.test.mjs`). Titel, Stimmen und Motive kommen aus `docs/songs/index.json`; das **Motiv** je Stück (ein Emoji) steht als `abzeichen` in `lied.toml` (Pflicht: `lied.py --pruefen` meldet ein fehlendes oder in einem Jahr doppeltes; Stille Nacht ⭐, Canon in D 🔁; fehlt es in der Liste bei einem geschützten Stück, bis die Action des privaten Repos es nachträgt, gilt 🎵). Die Übungsseite trägt neben `n` die Zahl der Teile als `nTeile` in `vk.kurs.<stück>.<stimme>` ein (0, wenn ein einziger Teil das ganze Stück wäre: der Lernpfad hat dann keine Teil-Schritte, und für „Alle Teile“ zählt „Das ganze Stück“; ein Lagenstück hat stattdessen je Tempo **eine** Medaille für alle Lagen, `…<stück>.lagen`: Bronze „Alle Lagen“ = jede Lage geschafft, Silber „Jede Lage sitzt“ = jede mit Mikrofon ab 80 %, Gold „Auftrittsreif“ bzw. „Sitzt sicher“ ab 95 %), prüft nach jeder bewerteten Aufnahme und nach einem Durchgang ohne Mikrofon und meldet in der Schrittzeile (am Rechner als eigene Zeile darunter; „🏅 Sopran · Stille Nacht ist jetzt Silber: Ganzes Stück“, bleibt bis zum nächsten Schritt oder Lauf), nach einer Aufnahme dazu mit Link; der Gesangstrainer meldet „Lied gesungen“ in der Manöverkritik. Stimmen ohne `vk.kurs`-Stand erscheinen nicht (Leitlinie 6); Silber, Gold und Lied gibt es nachträglich aus dem vorhandenen Stand, Bronze erst mit `nTeile`. Auf der Seite stehen die Stücke des aktuellen Jahres zuerst (je Stück ein Block), die früheren Jahre eingeklappt am Ende. `docs/js/abzeichen.js` ist rein (Katalog, Rang, Fortschritt, Lesen und Schreiben; Tests `tests/abzeichen.test.mjs`, `tests/abzeichen-stuecke.test.mjs`), `docs/js/medaille.js` und `docs/medaille.css` zeichnen Medaille und Sprechblase, die Startseite zeigt eine Reihe darüber („alle ›“), der Gesangstrainer, das Stimmgerät und die Übungsseite melden einen neuen Rang. Gemerkt wird je Gerät unter `vk.abzeichen` (`{v:1, erreicht:{<kennung>:{<rang>: "JJJJ-MM-TTThh:mm:ss"}}, gesehen, sequenzen, lieder, stimmen}`; die Ränge des Notenlesetrainers stehen dort in `erreicht`, ihren Fortschritt liest die Seite aus `vk.lesen`; `lieder` = bester zählender Wert je Lied, kaputter Speicher wird still ersetzt); die Lagen-Ränge liest die Seite aus `vk.lagen`, sie schreibt dort nichts. Handbuch `docs/handbuch/abzeichen.html`.

Der **Notenlesetrainer** (`docs/lesen/`, Konzept [`konzept/erledigt/notenlesen.md`](konzept/erledigt/notenlesen.md), **Stufe 1 „Lernrunde“, Stufe 2 „Vorzeichen“, Stufe 3 „Challenge“, Stufe 4 „Medaillen“, Stufe 5 „Stand und Karte“ und Stufe 6 „Bassschlüssel“** – umgesetzt: je Schlüssel 16 Sets aus Vorzeichen (ohne, Kreuz, B, gemischt) und Bereich (Kern, + darüber, + darunter, alle drei), Lernrunde mit 20 Noten, Challenge in jedem offenen Set, je Set eine Medaille, je Note ein Stand mit der Karte „Meine Noten“, alles im Violin- und im Bassschlüssel) lässt Noten über eine Bahn von vier Takten wandern; die Spielenden nennen die vorderste (Antwortknöpfe in drei Reihen – Kreuz Cis Dis Fis Gis Ais oben, Stammtöne C D E F G A H in der Mitte, B Des Es Ges As B unten, jede Spalte ein Stammton, ein Set zeigt nur seine Reihen; am Rechner der Buchstabe, bei „gemischt“ davor „#“, „+“ oder Umschalt für Kreuz und „-“ für B; P = Pause, ✕ bricht ohne Wertung ab). Noten stehen je in ihrem Takt und tragen ihr Vorzeichen selbst, Cis und Des sind zwei Antworten; „Kreuz“ und „B“ ziehen nur Noten mit dem Zeichen, „gemischt“ in 20 Noten 7 ohne, 7 mit Kreuz, 6 mit B (die kleine Gruppe wechselt von Runde zu Runde, `anteile`). Die **Challenge** (⚡ im Startbild, in jedem Set mit offener Lernrunde) zieht zufällig, gleich verteilt über den Tonvorrat (bei „gemischt“ erst die Gruppe, dann die Note; nie dieselbe zweimal hintereinander), und wird **nach je 10 richtig benannten Noten schneller** – benannte Tempi Adagio 20/min, Andante 30, Moderato 40, Allegro 50, Vivace 60, Presto 75, Prestissimo 90, danach alle 10 Noten 15 mehr (`TEMPI`, `tempoNach`); Name über der Notenzeile, beim Wechsel kurz „accel.“. Dieselbe Schrittfunktion wie die Lernrunde (`art: "challenge"`, Vorsprung zwei Takte): kommt die vorderste Note an der Ziellinie an, ist aus („Fine.“ über der Bahn); ein Fehler (`challengeFalsch`) rückt den Strom einen halben Takt vor, die Note bleibt und zählt nicht, und steht die Note einen halben Takt oder weniger vor der Ziellinie, ist aus; die Pause deckt die Bahn zu, eine unsichtbare Seite pausiert von selbst (`uhrSchritt`, rein: kein Zeitsprung beim Zurückkommen). Wert = Zahl der richtig benannten Noten, kein Zeitbonus, keine Medaille (nur der Bestwert); der **Bestwert je Set** (Noten, Noten je Minute am Ende, Datum) steht als `challenge` im Satz von `vk.lesen`, der Eintrag trägt seit Stufe 3 `v: 2` und seit Stufe 5 `v: 3` mit `noten` (Version 1 und 2 werden weiter gelesen, fehlende Felder gelten als leer). Die Logik steht ohne Browser in `docs/js/notenlesen.js` (Plätze und Hilfslinien jeder Note, Bereiche Kern · + darüber · + darunter · alle drei, Ziehen wie ein Kartenstapel je Gruppe (in der Lernrunde nach dem Stand je Note gewichtet, siehe unten), Punkte 10 + bis 5 fürs Tempo, Ränge Bronze 60 % · Silber 80 % · Gold 95 % mit Tempo, **der Strom als reine Schrittfunktion** mit simulierter Uhr, Freischalten – Bronze öffnet den nächsten Bereich, je Vorzeichen für sich –, Fortschrittstexte, Speicher, Merkhilfe mit den Namensregeln Es, As, B; Test `tests/lesen.test.mjs`). Gezeichnet wird alles als SVG-Text von `docs/lesen/zeile.js` (Bahn, kleine Zeilen der Merkhilfe und des Ergebnisses; Test `tests/zeile.test.mjs`: jede Note auf ihrem Platz, keine Farben im SVG), die Seite in `docs/lesen/lesen.js` und `lesen.css`. Die Notenzeichen (Violin- und Bassschlüssel, ganze Note, Kreuz, B) sind Pfade der Schrift Emmentaler aus LilyPond in `docs/js/notenzeichen.js` – **erzeugt**, nie von Hand: `uv run --with lilypond python tools/notenzeichen.py 2>&1 | cat` (aus der festen Datei `tools/lilypond/notenzeichen.ly`; `--pruefen` vergleicht das Modul mit der frischen Ausgabe, so tut es `tests/notenzeichen.test.mjs`, wo LilyPond zur Verfügung steht). Die Noten sind hell rein schwarz auf Weiß, dunkel weiß auf Schwarz und nie gefärbt; die Rückmeldung geben Band, Ziellinie, ▲, ✓ ✗ und Namen (Farben `--lesen-*`, `GESTALTUNG.md` 3.4). Gemerkt wird unter **einem** Schlüssel `vk.lesen` (`{v:4, schluessel?, vorzeichen, bereich, klang, saetze: {"ohne.kern": {beste, tempo, runden, raenge: {bronze: "JJJJ-MM-TTThh:mm:ss", …}, challenge?: {noten, npm, datum}}}, noten: {…}, bass?: {saetze, noten}}`; kaputte oder gesperrte Speicher werden still ersetzt, der Stand gilt dann bis zum Neuladen), seit Stufe 4 gehören die Ränge den **Medaillen**: `vk.abzeichen` führt (je Set `lesen.violin.<vorzeichen>.<bereich>`, im Bass `lesen.bass.<vorzeichen>.<bereich>`), die Ränge aus Stufe 1 bis 3 trägt die Seite beim Öffnen mit ihrem Datum nach (`lesenOeffnen`, nie überschrieben, nie entfernt), und aus ihnen öffnen sich die Bereiche (`mitMedaillen`/`leseStand(speicher, erreicht)` legt die Ränge beider Seiten in den Stand; ein Rang geht auch nicht verloren, wenn `vk.lesen` fehlt (auch ein „Stand zurücksetzen“ lässt sie stehen)). Eine Lernrunde trägt ihren Rang am Ende über `lesenGespielt` in die Medaille ein (höher schließt niedriger ein) und meldet ihn; im Startbild steht die Medaille des Sets (Sprechblase mit dem Fortschritt) und die **Übersicht der Sets** (zugeklappt: 4 × 4 Felder, je Medaille und Bestwert der Challenge, ein Tipp wählt ein offenes Set, gesperrte sind blass und leer; `docs/lesen/lesen.js`, `table.ue-tab`). **Stand und Karte (Stufe 5):** je Note (Schlüssel = die Note-ID, `c'`, `cis'`, `des'`; gemeinsam für alle Sets) merkt `vk.lesen` unter `noten` die **letzten drei Antworten** `[richtig 0|1, Sekunden|null]` aus Lernrunde und Challenge; `standVon` macht daraus **sitzt** (drei richtig, Schnitt unter `SITZT_SCHNITT` = 2 s), **geht** (die letzten zwei richtig), **unsicher** (alles andere) und **neu** (nie gefragt). Die Lernrunde zieht danach gewichtet (`GEWICHT`: neu 3, unsicher 4, geht 2, sitzt 1; `ziehen({gewicht})` statt Kartenstapel, die Anteile 7/7/6 und „nie dieselbe zweimal hintereinander“ bleiben; ohne Stand ist alles gleich schwer, also gleich verteilt); die Challenge bleibt reiner Zufall, schreibt aber mit (je Note eine Antwort: richtig nur bei richtigem erstem Tipp, `antwortEintrag`); eine abgebrochene Runde (✕) schreibt nichts. Die Karte **„Meine Noten“** (Knopf neben der Challenge im Startbild, eigene Ansicht, `zeile.js` `karteGruppenSvg`) zeigt alle 52 Noten nach Bereich auf je einem Blatt, die Noten wie auf der Bahn rein schwarz auf Weiß (nie gefärbt), den Stand in **Marken darunter** (✓ sitzt grün, ~ geht orange, ! unsicher rot, leerer Ring neu; Farben `--ok-fest`, `--near-fest`, `--bad-fest`, Weiß als `--auf-fest`) und darüber „n von 52 Noten sitzen“. **Stand zurücksetzen** (am Ende der Einstellungen, mit Rückfrage; `setzeZurueck`) löscht den Stand je Note und die Bestwerte der Challenge – Ränge, Medaillen, Freigeschaltetes, beste Runden, Wahl und Klang bleiben. **Bassschlüssel (Stufe 6):** die Wahl „Schlüssel: Violine/Bass“ in den Einstellungen (Vorgabe Violine; auf der Startseite zwei Knöpfe mit `lesen/?schluessel=violin|bass`, `adresseSchluessel`); ein Set oder eine Note ohne `schluessel` ist Violinschlüssel, mit `schluessel: "bass"` Bass (`platz` 0 = großes G). Bereiche wie im Violinschlüssel, alles eine Oktave tiefer (Kern c–c', bis c'', ab C; gleich viele Noten). **Jeder Schlüssel hat seinen eigenen Stand** – Freischalten, Ränge, Bestwerte, Stand je Note (im Speicher unter `bass`, Satz-Schlüssel im Speicher der Seite mit `bass.`, Noten mit `bass:`), Medaillen (eigenes Raster „Bassschlüssel“, erst nach einer Lernrunde im Bass; die Medaille trägt einen kleinen Bassschlüssel); „Stand zurücksetzen“ gilt für den gewählten Schlüssel. Klang im Bass mit dem Bass-Klang der Synthese (`bass`, wie beim E-Bass). Merkhilfe mit „Geh Heim Du Fauler Affe“ (G H D F A) und „Alle Cowboys Essen Gras“ (A C E G). Test `tests/lesen-bass.test.mjs` und `tests/zeile.test.mjs`. Tests `tests/lesen-stand.test.mjs` (Standregeln, Gewichte, „nach zwei Runden mit Fehlern kommt die Note öfter“ mit festem Zufall, Speicher v1 bis v4, Zurücksetzen, gesperrter Speicher, Karte) und `tests/zeile.test.mjs`. Der Block „👀 Notenlesetrainer“ steht auf der Startseite in der Gruppe „Trainer“ nach dem Lagentrainer, das Kapitel im Handbuch ist `docs/handbuch/lesen.html`. `tools/layout-pruefen.cjs` misst die Seite hochkant (390×844, 375×667) ohne Scrollen und quer (844×390) mit Bahn und Antworten im Bild, auch mit dem größten Set („gemischt · alle drei“, 17 Antwortknöpfe in drei Reihen; Kreuz und B haben fünf in einer Reihe)), ebenso den Challenge-Lauf, „accel.“, den Fehler-Satz, die Pause (Bahn zugedeckt) und das Ende „Fine.“ (auch 375×667 und 667×375) sowie die Karte „Meine Noten“ (alle 52 Marken, ganz im Bild und ohne Scrollen in allen vier Formaten, Noten ungefärbt).

## Geschützte Stücke

Ein fremdes Arrangement, dessen Noten nicht öffentlich sein dürfen, liegt **nicht** hier, sondern im privaten Repo
[tgd1975/vanillekipferl-combo-privat](https://github.com/tgd1975/vanillekipferl-combo-privat) (Zugriff haben nur Berechtigte, für andere ist der Link ein 404).
Es muss neben diesem Repo ausgecheckt sein: `git clone git@github.com:tgd1975/vanillekipferl-combo-privat.git ../vanillekipferl-combo-privat`
(dort auch `geheim.toml` mit dem Passwort der Combo – es steht nirgends in
diesem Repo). Gebaut wird mit demselben Werkzeug: `lied.toml` trägt `geschuetzt = true` (auf Wunsch `arrangeur`, `arrangeur_link`),
`tools/lied.py <Pfad im privaten Repo>` schreibt nur **verschlüsselte** Dateien (`.enc`: Trainer-Daten, Notenblätter,
Schüttelei-Karte, PDF; AES-256-GCM, Schlüssel per PBKDF2 aus dem Passwort, Format und Bau in `tools/schutz.py`, Entschlüsseln im Browser in
`docs/js/schutz.js`, Passwortabfrage in `docs/js/schutzabfrage.js`). Titel, Arrangeur mit Link, Kacheln (🔒) und Seitenliste bleiben auf der
Startseite sichtbar; die Seite fragt beim ersten Öffnen nach dem Passwort und merkt es im Browser (`vk.passwort`). Ein Neubau ohne Notenänderung
ändert keine Datei; wer das private Repo nicht hat, baut die öffentlichen Stücke wie bisher (`--alle` lässt geschützte Einträge stehen).
**Veröffentlicht wird nur über die CI:** im privaten Repo steht ausschließlich Klartext; ein Push auf dessen `main` startet die GitHub Action
„Geschützte Stücke veröffentlichen“ (`.github/workflows/veroeffentlichen.yml` dort; auch täglich 03:00 UTC und auf Knopfdruck), die das öffentliche Repo
per Deploy-Key (Secret `OEFFENTLICH_DEPLOY_KEY`) auscheckt, die geschützten Stücke mit dem Werkzeug dieses Repos baut (`tools/lied.py --ci-veroeffentlichen`),
stempelt, die Tests mit dem Passwort laufen lässt (auch die echten Stücke und der Leck-Test) und die `.enc`-Dateien samt Liste und Startseite als Commit
von `github-actions[bot]` nach `main` pusht (bei gleichzeitigem Push dahin: holen, zurücksetzen, neu bauen, höchstens dreimal; ohne Änderung kein Commit). Lokal
schreibt `tools/lied.py` ein geschütztes Stück **nicht** nach `docs/` – es bricht ab; zum Ansehen mit `--docs <Scratch-Ordner>` bauen. Ob der Stand draußen ist:
`gh run list -R tgd1975/vanillekipferl-combo-privat`, `gh run watch <id> -R … --exit-status`.
`tests/geschuetzt.test.mjs` prüft, dass in `docs/` und im Verlauf nichts Lesbares liegt und dass im öffentlichen Repo keine `lied.toml` mit
`geschuetzt = true` steht; das Werkzeug selbst bricht ab, wenn ein geschützter Stück-Ordner unter der Wurzel dieses Repos liegt. Der
Gesangstrainer führt geschützte Lieder mit 🔒 in der Auswahl und fragt beim Auswählen nach dem Passwort. **Wird ein geschütztes Stück gelöscht oder
umbenannt, räumt `--alle` nicht auf:** seine `.enc`-Dateien in `docs/` (Daten, Blätter, Karte, PDF) und sein Eintrag in `docs/songs/index.json` (samt
Block auf der Startseite) müssen von Hand entfernt werden, danach `tools/lied.py --alle`. Konzept
[`konzept/erledigt/geschuetzte-stuecke.md`](konzept/erledigt/geschuetzte-stuecke.md), Handbuch `docs/handbuch/index.html#geschuetzt`.

## Trainer prüfen

Erkennung und Bewertung des Mikrofon-Trainers (`docs/js/erkennung.js`, `docs/js/bewertung.js`) laufen ohne Browser
und werden mit künstlichen Aufnahmen aller Stimmen **jedes Stücks** unter `docs/songs/` geprüft; dieselben Tests prüfen
den Aufbau jedes Stücks (Stimmen, Blätter, Teile) und seine Schüttelei-Karte (ein Ei je Schüttler, Text je Zelle =
Silbe oder Ersatz). Was nur für Stille Nacht gilt (Namen der Teile, Zweiklänge im E-Bass, „Ruuuh“), steht in
`tests/stille-nacht.test.mjs`; die Hilfen über alle Stücke in `tests/stuecke.mjs`:

```sh
node tools/tests.mjs              # die ganze Suite
node tools/tests.mjs --schnell    # alles außer den langsamen Dateien, rund 15 s
node tools/tests.mjs tests/trainer.test.mjs tests/leise.test.mjs     # nur diese Dateien
```

`tools/tests.mjs` ruft `node --test` auf (Umgebungsvariablen wie `VK_NUR` und Angaben wie `--test-name-pattern=…` gehen durch).
Welche Dateien „langsam“ sind, steht dort in `LANGSAM`. **Schwere Läufe stehen am Rechner an:** Die ganze Suite und eine ganze
Layout-Prüfung laufen höchstens eine zur selben Zeit, über alle Worktrees und Chats (Datei-Sperre
`/tmp/vanillekipferl-schwerer-lauf.lock`, `flock`); wer warten muss, sagt das in einer Zeile. Einzelne Dateien, `--schnell`,
`tools/bilder.cjs` und ein `node --test` von Hand warten nicht. Lange Testdateien sind geteilt, damit sie gleichzeitig laufen
(`tests/zu-spaet*.test.mjs`, `tests/rhythmus*.test.mjs`, Gemeinsames in `tests/zu-spaet-helfer.mjs` und
`tests/rhythmus-helfer.mjs`).

Nur ein Stück prüfen (`VK_NUR=<kennung>`, etwa während man es anlegt): Die Tests über alle Stücke nehmen dann nur dieses,
die Ausgabe nennt „nur Stück <kennung>“. Ist genau dieses Stück nicht geladen (falsche Kennung, Passwort fehlt, `VK_DOCS`
vergessen), bricht der Lauf ab – grün, ohne das Stück geprüft zu haben, gibt es nicht. Fremde Stücke werden nicht
entschlüsselt; dass nirgends eine offene Fassung liegt, prüft `geschuetzt` weiter für alle, und `leise` lädt Stille Nacht
in jedem Fall. Bei einem geschützten Stück gegen eine Kopie von `docs/`, die mit einem Probe-Passwort gebaut ist
(`--docs`, `--geheim`), mit `VK_DOCS`, `VK_PASSWORT` und – für die Schüttelei-Karte – `VK_STUECKE` (Stück-Ordner):

```sh
VK_NUR=<kennung> node tools/tests.mjs tests/{stuecke,trainer,kurs,ueberlappung,schnelle-noten,liste,geschuetzt}.test.mjs
```

Während der Arbeit laufen nur die Testdateien, die zur Änderung gehören (bei einem Stück mit `VK_NUR`). Voll geprüft wird mit
der **Schranke**, am committeten Stand: auf einem Zweig von der Regie (bei `größer` neben dem Prüfer) und von der Übernahme am
gemergten Stand, direkt auf `main` von `tools/uebernehmen.py --direkt` vor dem Push. Nichts kommt auf `main`, ohne dass sie grün
war (bloße TODO-Zeilen ausgenommen: an ihnen wird nur die Form von `TODO.md` geprüft). Der Umsetzer stuft seinen
Stand nur ein (`--einstufung`; Ausnahmen: die Workflows `neues-stueck` und `film-aendern` und der Film).

```sh
python3 tools/schranke.py                # --neu: auch Grünes neu prüfen (nach einem Update von Chrome, Playwright oder LilyPond)
python3 tools/schranke.py --einstufung   # Sekunden: Stempel, TODO.md, Übernehmbarkeit, Einstufung – keine Tests, kein Neubau, kein Layout
```

Sie prüft in einem Aufruf Stempel, Form von `TODO.md`, Übernehmbarkeit nach `main`, die Tests (ganze Suite; nur die schnellen, wenn
ausschließlich Markdown, `konzept/`, `.claude/` oder `docs/handbuch/` geändert sind), bei Noten oder Notenwerkzeug den
Neubau-Vergleich (samt Vorlage und Probestück), bei der Seite das Layout der berührten Seiten – und stuft den Diff als `klein`
(kein Prüfer nötig) oder `größer` ein. Rückgabe 0 grün, 1 rot, 2 etwas nicht prüfbar (kein Browser, kein `uv`, ein Teil-Lauf
über 20 min); geschützte Stücke kann sie nicht bauen und nennt sie unter „Nicht geprüft“.

Einen committeten Stand prüft sie in einer **sauberen Wegwerf-Kopie** von HEAD: was nur im Worktree liegt, auch Ignoriertes, zählt
nicht mit. Mit uncommitteten Änderungen prüft sie den Worktree selbst und merkt nichts. **Grünes** aus der Kopie merkt sie unter
`.git/schranke/` je Inhalt (Stempel und `TODO.md` zählen nicht), für alle Worktrees und höchstens 7 Tage: ein zweiter Aufruf
antwortet in Sekunden, und die Übernahme wiederholt nichts, was `main` nicht verändert hat. Rotes wird nie gemerkt – jeder Aufruf
prüft es neu. `VK_NUR` und die anderen `VK_`-Variablen reicht sie an die Läufe nicht weiter. Die Action des privaten Repos setzt
`VK_NUR` nie.

**Vorher/nachher** – ändert sich Erkennung, Bewertung oder Zuordnung, zeigt ein Befehl, was das für jede Stimme jedes Stücks heißt:

```sh
node tools/trainer-vergleich.mjs                                   # Merge-Basis mit main gegen den Arbeitsstand
node tools/trainer-vergleich.mjs --von <Commit> --bis <Commit>     # beliebige Fassungen
node tools/trainer-vergleich.mjs --nur milonga --stimme gitarre --tempo 0.7,1 --faelle rein,klingend --seeds 1,2,3 --alle-noten
```

Jede Stimme geht mit künstlichen Aufnahmen (`tests/klang.mjs`) durch beide Fassungen, eingestellt wie auf der Übungsseite, und
wird Note für Note verglichen. Voreinstellung: Tempo 0,5× bis 1,6× (die Enden des Reglers), abgedämpft und liegende Saiten,
mehrere Zufallsreihen (mehr für Stimmen mit Zweiklängen oder dichten Anschlägen), falsche, ausgelassene und verspätete Töne, die
ganze Aufnahme verschoben, falscher Zweiklang; bei Stücken über 45 Sekunden nimmt jede Aufnahme reihum nur einen Abschnitt von
rund 20 Sekunden – richtig gespielt wird im Originaltempo jeder Abschnitt, die anderen Fälle hört jeweils nur ein Teil des
Stücks. `--gruendlich` nimmt ein Vielfaches davon, immer das ganze Stück – über alle Stücke dauert das rund zehnmal so lang,
also besser mit `--nur`. „Schlechter“ heißt: weiter weg vom richtigen Urteil – auch ein falscher Ton, der auf einmal grün ist.
Rückgabe 0 nichts schlechter (Besseres und anders Benanntes steht dabei), 1 etwas schlechter, 2 nicht prüfbar (ein Stück oder
eine Stimme ging nicht; sie werden genannt, ebenso Stimmen, für die `--faelle` keinen Fall lässt). Geschützte Stücke baut es aus
den Quellen des privaten Repos (`--privat`, Vorgabe `../vanillekipferl-combo-privat`) mit einem Probe-Passwort und merkt sie
verschlüsselt unter `~/.cache/vanillekipferl-combo/trainer-vergleich/`; das echte Passwort braucht es nicht. Die Noten sind für
beide Fassungen dieselben (die von heute). Es rechnet auf allen Kernen bis auf zwei, mit `nice`, und steht bei großen Läufen wie
die schweren an der Sperre an. Sind Erkennung und Bewertung in beiden Fassungen gleich, ist es sofort fertig (`--trotzdem`
rechnet dennoch).

Schwellen aus dem laufend nachgeführten Grundrauschen (`Analysator`): die Tonhöhensuche beginnt ab dem 1,6-fachen (`tonGate`, mindestens 0,0005),
Einsätze brauchen das 2,5-fache (`gate`); Ampel und Pegelbalken nehmen `hoerGate`, der Mikro-Check „Ich höre dich“ das Dreifache (`hoerSchwelle`).
Die Rauschschätzung steigt nur, wenn es lange nirgends leiser war (ohne Tonhöhe 5 s, mit Tonhöhe 20 s; digitale Stille zählt nie); Tests für leisen
Gesang, Brummen, Rauschsprünge und Stille: `tests/leise.test.mjs`.

Schnelle Noten (Sechzehntel-Arpeggien über klingendem Bass, ♩ = 70 bis 130): Der Pegelsprung allein sieht dort nur gut die Hälfte der
Anschläge, deshalb nimmt der `Analysator` für Saitenstimmen mit solchen Noten (`flussFuer` in `docs/js/bewertung.js`, im Viewer gesetzt)
zusätzlich den spektralen Fluss (`fluss`), und „im Takt“ gilt für genau diese Stimmen höchstens bis 0,4 × Abstand (`TAKT_ANTEIL`; alle anderen unverändert); Tests mit einem
erfundenen Stück in `tests/schnelle-noten.test.mjs`, Konzept [`konzept/erledigt/trainer.md`](konzept/erledigt/trainer.md) (Nachschärfung 2026-12-22).

Richtig, aber zu spät gespielte Töne heißen „zu spät“, nicht „falsch“: `docs/js/zuordnung.js` findet den Versatz einer ganzen Aufnahme und
einzelne verspätete Töne (Tests in `tests/zu-spaet*.test.mjs`), die Verzögerung misst `verzoegerungMessen` in `docs/js/erkennung.js`
(`tests/mikrocheck.test.mjs`); Regeln im Konzept, Abschnitte 5.2 und 6.3.

Jede Note bekommt zwei Urteile (Zeit und Ton), jede Pause eines; unter dem Ergebnis steht „Rhythmus … · Töne …“, für die
Sterne zählt der Rhythmus doppelt, ab einem halben Schlag daneben ist rot und der Abstand steht in Notenwerten (Konzept,
Abschnitt 6.3; Tests in `tests/rhythmus*.test.mjs`).

Im **Lernpfad** (`docs/js/kurs.js`, Konzept [`konzept/erledigt/trainer.md`](konzept/erledigt/trainer.md), Abschnitt 4.5) ist
jeder Teil und jede Zusammensetz-Gruppe ein eigener Schritt an seiner Stelle, auch wenn dieselben Noten schon vorkamen (dann
sagt das eine Zeile: „Dieselben Noten wie Teil 2 (T5–9)“). Nur bei Stimmen, in denen mehr als die Hälfte der Teile notengleich
mit einem früheren ist (Gitarre 2 im Canon, die Schüttelei), werden sie zusammengelegt; die Takte dahinter sind im Blatt und
auf der Schüttelei-Karte als „wie Teil 1 (T1–5)“ gekennzeichnet. Die Bedingung wird aus den Noten berechnet, `lied.toml` hat
dafür kein Feld. Tests in `tests/kurs.test.mjs`.

**Tempi je Stück** (2026-12-27, `docs/js/tempi.js`, Popup „🐢 Tempo“ in `docs/viewer/tempowahl.js`, Tests in
`tests/tempi.test.mjs`): Der Lernpfad geht 1 bis 5 Tempi durch, vom langsamsten zum schnellsten; je Stück für alle Stimmen
auf dem Gerät gemerkt (`vk.tempi.<stück>`), ohne Eintrag 70 % und Original. Noten und PDF bleiben beim gedruckten Tempo.
Kennungen der Schritte: das langsamste `-langsam`, das schnellste `-tempo`, dazwischen `-mittel1` bis `-mittel3`.

- **E-1 (2026-12-27), Medaillen:** eine Medaille je Tempo (`langsam.`, `mittel1.` bis `mittel3.`, `stueck.`). Sie gelten für die
  eingestellten Tempi, egal wie schnell diese sind; Ränge eines nicht mehr eingestellten Tempos bleiben sichtbar.
- **E-2 (2026-12-27), Sterne:** Sterne bleiben, wenn ein Tempo verstellt wird; der Schritt bleibt geschafft.

Die Rechnungen um Takt und Zeit der Übungsseite (Takt 1 = erster voller Takt, „Auftakt“, Einzählen, Metronom-Betonung,
Einrasten, Tempo-Bereich) und die Schlüssel der gemerkten Einstellungen je Stück und Stimme samt einmaliger Übernahme
der alten stehen in `docs/js/uebung.js` (ohne Browser, Tests in `tests/uebung.test.mjs`).

Das Werkzeug selbst prüft ein kleines Probestück (`tests/probestueck/`: 4/4 mit Viertel-Auftakt, Gesang, Gitarre,
Schüttelei, ohne Klavier und E-Bass; erscheint nie auf der Seite) samt seiner erzeugten Karte – auch als **geschützte** Fassung mit einem
Probe-Passwort (verschlüsselt, bestimmt, nichts Lesbares in `docs/`, `--alle` ohne privates Repo) – ein zweites **ohne Gesang**
(`tests/probestueck-instrumental/`: zwei Gitarren, Melodie-Gitarre mit Lage, Finger 0–4 und Halb-Barré ohne `\N\fr`-Angaben,
Teile „Takt a–b“) und ein drittes **mit Mundharmonika** (`tests/probestueck-mundharmonika/`: Gesang und Mundharmonika, Lochangaben,
Haltebogen über den Taktstrich, Pause, leichte Takte; die erzeugte Lochzeile, die Abbrüche bei falscher Lochangabe); dazu lässt es die Node-Tests über alle Stücke gegen die gebauten Probestücke laufen. Weil es LilyPond braucht, läuft das nicht in
`node --test`, sondern nach jedem Umbau an `tools/lied.py`, `tools/karte.py` und `tools/lilypond/` (die Schranke macht beides selbst):

```sh
uv run --with lilypond --with pypdf --with cryptography python tests/probestueck.py 2>&1 | cat    # baut in einen Wegwerf-Ordner, ca. 2 min
uv run --with lilypond --with pypdf --with cryptography python tools/lied.py --alle 2>&1 | cat     # danach alle Stücke neu bauen
```

Echte Proben (im Mikro-Check „Probe aufnehmen“, Datei `probe-<stimme>-<ton>.wav`) unter `tests/proben/` ablegen –
sie werden dann mitgeprüft. Konzept: [`konzept/erledigt/trainer.md`](konzept/erledigt/trainer.md).

## Einführungsfilm

`film/` baut den Film „Drei Tipps genügen“ aus einem Drehbuch und der echten Übungsseite ([`film/README.md`](film/README.md));
die Regeln für Bild, Ton und Text stehen in [`film/GESTALTUNG.md`](film/GESTALTUNG.md).
Gezeigt wird er auf `docs/film/`: Film aus dem GitHub-Release `film`, darunter der Text zum Nachlesen aus dem Drehbuch.
Verlinkt ist sie auf der Startseite (ein Block mit Vorschaubild unter „weiter üben“, weg nur mit „Nicht mehr anzeigen“,
und immer in der Inhaltsangabe unter „Werkzeuge“) und im Handbuch.

## Stempeln und veröffentlichen

`main` ist die veröffentlichte Seite. `tools/stempel.py` hängt an alle Verweise auf Skripte, Stylesheets und Daten einen
Versionsstempel (`?v=…`), damit Browser nach einem Update nicht alte und neue Dateien mischen (GitHub Pages lässt sie
10 Minuten zwischenspeichern). **Gestempelt wird nur auf `main`;** ein Zweig trägt keine Stempel-Änderung (neue
Verweise ohne `?v=`), so kollidieren zwei Zweige mit `docs/` nicht. `tests/stempel.test.mjs` verlangt den aktuellen
Stempel auf `main` und mit `VK_STEMPEL=streng`, sonst nur, dass er in sich stimmt (`tools/stempel.py --konsistent`).

Ein Zweig kommt mit einem Befehl online, im Haupt-Checkout auf `main`, ein Commit ohne Zweig ebenso:

```sh
python3 tools/uebernehmen.py <zweig> [--erledigt TD-<n> '<Text>']     # --trocken: nur Vorprüfung und Probe-Merge
python3 tools/uebernehmen.py --direkt -m '<Text>' <Datei> …           # genau diese Dateien; ohne Dateien: was schon auf main liegt
```

Er mergt, hakt die genannten Zeilen in `TODO.md` ab, stempelt und prüft mit der Schranke (strenger Stempel; gemerktes Grün wird
nicht wiederholt; „nicht prüfbar“ hält an, außer mit `--trotz-nicht-pruefbar`). Ändert der Zweig die Prüfung selbst
(`tools/schranke.py`, `tests.mjs`, `stempel.py`, `browser.cjs`, `layout-pruefen.cjs`, `uebernehmen.py`, `zeitgrenze.mjs`), laufen dazu immer
die Stempel-Prüfung in der Fassung von `main` und alle Testdateien. Fügt der Zweig in `stempel.py` nur Einträge zu den
Listen `INHALT` oder `QUELLEN` hinzu, rechnet der Code von `main` mit diesen Listen; fehlt ein Eintrag von `main` oder ist
zugleich sonst Code anders (Kommentare zählen nicht), bleibt es rot (von Hand übernehmen). Alles geschieht in einer
Wegwerf-Kopie, bis zum Push bleibt das lokale `main` unverändert –, pusht den geprüften Stand, spult `main` vor, wartet,
bis Pages den neuen Stempel ausliefert, und entfernt Worktree und Zweig. Nach rot oder Konflikt ist
nichts zurückzunehmen: derselbe Aufruf fängt neu an – Merge und Stempel von vorn, Rotes wird neu geprüft, nur schon Grünes kommt
aus dem Gemerkten (Näheres im Kopf der Datei, Test `tests/uebernehmen.test.mjs`).

**Mehrere Chats** arbeiten im selben Haupt-Checkout, abgestimmt wird im Werkzeug: Eine zweite Übernahme stellt sich an und holt
`origin/main` erst, wenn sie dran ist. Wird der Push abgewiesen, weil sich `origin/main` bewegt hat, fängt der Lauf selbst neu
an – kamen nur TODO-Zeilen dazu, in Sekunden, sonst mit voller Prüfung am neuen Stand (höchstens drei Anläufe). `--direkt`
committet erst, wenn er dran ist, nur die genannten Dateien, stempelt, prüft und pusht; ändert er nur `TODO.md`, wartet er auf
niemanden. Liegen auf `main` schon ungepushte Commits, bricht `--direkt` mit Dateiangabe ab (ohne Dateien veröffentlicht er
sie). Fremdes im Haupt-Checkout bleibt unberührt, und nirgends wird erzwungen. Die Dauer am Schluss nennt das Warten extra.
Geschützte Stücke stempelt und pusht die Action des privaten Repos (oben).

## Gestaltung

Farben, Schrift, Bausteine, Hell/Dunkel, Handy-Layout und Textregeln der Seite: [`GESTALTUNG.md`](GESTALTUNG.md) –
samt Abweichungen im Bestand (G-1 bis G-10; G-1 bis G-5, G-7 und G-8 behoben, Letzteres soweit es Kontrast betrifft) und einer Prüfliste für jede sichtbare Änderung.
**Lagenfarben und Hals:** Die Lagenübungen und der Lagentrainer zeigen je Lage eine Farbe (0. petrol, II. blau, V. violett,
VII. beere) und einen schmalen Gitarrenhals, auf dem die Bünde der Lage hell sind – auf den Kacheln der Startseite, unter der
Kopfleiste der Übungsseite und im Lagentrainer direkt über dem Griffbrett, so breit wie dieses und mit zwei feinen Linien von den
hellen Bünden zu seinen Rändern; wo kein Griffbrett steht, ist auch kein Hals (`docs/lage.css`, `docs/js/hals.js`, GESTALTUNG.md 3.5 und 7.8). Die Lage kommt aus
der Kennung: Stimme und Notenblatt eines Lagenstücks heißen `lage<n>` (`lage0`, `lage2`, `lage5`, `lage7`); ein neues muss seine
Stimmen so nennen.

**Ein Lernpfad über alle Lagen:** Heißen **alle** Stimmen eines Stücks `lage<n>` (mindestens zwei), hat es auf der Startseite
**eine** Kachel (Gitarre, je Lage ein Farbfeld mit Name und Hals) und auf der Übungsseite **einen** Lernpfad (`part=lagen`):
Anhören in der 0. Lage, dann „Ton für Ton“ in jeder Lage, dann je Tempo (Vorgabe: langsam, im Tempo) das ganze Stück in jeder
Lage – 13 Schritte, ohne Teile. Der
gewählte Schritt bestimmt Stimme, Farbe, Hals, Notenblatt, Griffhilfe und Bewertung, ohne neu zu laden; beim freien Üben wählt
man die Lage selbst. Die Stimmen bleiben in den Trainer-Daten, wie sie sind; die Schrittliste nennt je Schritt ihre Stimme
(`lagenSchritte` in `docs/js/kurs.js`, Kennungen `lage<n>-<tempo>`, unabhängig von der Stelle in der Liste). Gemerkt wird unter
`vk.kurs.<stück>.lagen`; die früheren Stände je Lage (`vk.kurs.<stück>.lage<n>`) werden beim ersten Öffnen übernommen (je Schritt das
bessere Ergebnis, einmal) und bleiben liegen. Alte Adressen `part=lage<n>` öffnen den Pfad bei dieser Lage. Test
`tests/lagenweg.test.mjs`.

**Ton für Ton** (nur Lagenstücke, Schritte `lage<n>-tonfuerton`): Üben ohne Einzählen und ohne Tempo. Der Strich steht auf der
erwarteten Note und springt erst beim richtigen Ton (mit Oktave) weiter; darüber steht, wie viele falsche Töne es bei dieser Note
waren; nach der letzten Note folgt eine Zusammenfassung, und der Schritt ist geschafft (ohne Sterne, ohne Einfluss auf Abzeichen;
die Schritte sperren nichts, zählen aber bei „n von 13 Schritten“ mit). Fällt das Mikrofon aus, bleiben Stelle und Zähler stehen;
gibt die Seite auf, endet das Zuhören mit einem Hinweis. `docs/js/tonfuerton.js` ist der Kern ohne Browser (Messpunkte der Erkennung hinein,
Stelle und Zähler heraus, im Zweifel wird nicht gezählt; die eigenen Einstellungen der Erkennung stehen dort in `erkennerOptionen`
und gelten nur in diesen Schritten), `docs/viewer/tonfuerton-seite.js` hängt ihn an die Übungsseite. „Protokoll kopieren“ nennt je
Note den erwarteten Ton, die gehörten falschen und die Wartezeit. Welche Lage gegriffen wird, ist nicht zu hören. Tests
`tests/tonfuerton.test.mjs` (künstliche Aufnahmen) und `tests/tonfuerton-seite.test.mjs`.

**Griffhilfe** (Übungsseite einer Lagenübung): ein aufklappbarer Kasten „💡 Griffhilfe“ mit dem Griffbrett der Lage und der Tabelle
Ton / Saite / Bund / Finger, nur für die Töne des Lieds (`docs/viewer/griffhilfe.js`). Einzige Quelle sind die Griffzeilen der
Griffhilfe in `notensatz.ly` des Stücks (`\griffzeile … "c" "5" "3" "3" …`: klingender Ton, dann Saite, Bund, Finger in der 0., II., V.
und VII. Lage). `tools/lied.py` schreibt sie je Stimme als `grips` in die Trainer-Daten (`[{"m": 48, "s": 5, "f": 3, "finger": 3}, …]`)
und bricht ab, wenn Saite und Bund nicht den Ton samt Oktave ergeben oder die Töne nicht genau die der Stimme sind; ein Stück ohne
Griffzeilen bekommt das Feld nicht, die Seite dann keinen Kasten. Aus diesen Griffen kommen auch Saite und Bund jeder Note in den
Trainer-Daten (ohne `bund_in_noten`). Außer in der 0. Lage wird jeder Ton gegriffen: Ergäbe sich in einer Stimme `lage<n>` mit
n > 0 Bund 0, in der Griffhilfe oder in den Noten, bricht der Bau ab. Test `tests/griffhilfe.test.mjs`.

**Gehörter Ton** (ebenda, `docs/viewer/gehoert.js`): der Schalter „👂 Gehörter Ton“, beim ersten Mal aus, gemerkt für alle
Lagenübungen (`vk.gehoert`: `an`/`aus`), zeigt groß den zuletzt erkannten Ton (a, a', c …), sobald das Mikrofon offen ist, mit und
ohne Aufnahme; öffnen lässt er es nur auf einen Fingertipp. Die Glättung ist eine reine Funktion (`docs/js/tonanzeige.js`, Test
`tests/tonanzeige.test.mjs`): ein Ton erscheint nach 100 ms, ohne neuen Anschlag nach 200 ms, ein Sprung um eine Oktave oder
Duodezime ohne Anschlag erst nach 500 ms; verklungen bleibt er blasser stehen. Spielt der Trainer ohne Kopfhörer hörbar oder ist
ein Dialog offen, bleibt die Anzeige leer. Erkennung und Bewertung sind unverändert, daher ihre Grenzen: Töne mehr als gut eine
Oktave über dem höchsten Ton des Lieds liest sie eine Oktave tiefer, und klingen zwei Saiten kräftig zusammen, hört sie
manchmal einen dritten Ton.
Die Kopfleiste aller Seiten steht in `docs/kopf.css`; Layout und Daumengröße (44px, auch die Tippfläche der Streifen über den Notenzeilen) misst `tools/layout-pruefen.cjs`, auch dass auf der Startseite „weiter üben“ bzw. die erste Kachelreihe im ersten Bild liegt (`--geaendert`: nur die vom Diff berührten Seiten; eine abgelaufene Wartezeit wird einmal allein wiederholt). Die Layout-Prüfung misst mehrere Zustände gleichzeitig, jeden in einem eigenen Kontext, und gibt sie in fester Reihenfolge aus. Bildschirmfotos macht `node tools/bilder.cjs <kennung>`: Startseite, Block des Stücks und je eine Stimme jeder Art, hell und dunkel, groß und am Handy (Skill `seite-ansehen`); `node tools/bilder.cjs --geaendert` fotografiert stattdessen nur die Seiten, die der Diff gegen `main` unter `docs/` berührt; `--nur quer` bzw. `--nur flach` macht sie dazu am Handy quer (844×390 bzw. 800×360). `breit` (2080×1100), `klein` (375×667), `querklein` (667×375) und `laptop` (1280×800) sind weitere Größen für `--nur`. Jeder Aufruf legt je Schema einen Bogen mit allen Bildern an (`bogen-hell.png`, `bogen-dunkel.png`). Wie die beiden Prüfskripte sucht es Playwright und Chrome selbst (`tools/browser.cjs`; Playwright über `NODE_PATH`, sonst im Zwischenspeicher von `npx`); fehlt Playwright: `npx --yes playwright-core --version`. Die Übungsseite quer (eine Zeile Kopf plus Lernpfad, `viewer.css`) und die Streifen (`streifen.js`) prüft `tests/quer.test.mjs`. Die Startseite zeigt je Stück einen Block (vom Werkzeug erzeugt, neuestes Jahr offen, frühere Jahre unter „Frühere Jahre“) und, nach dem letzten Üben, die Karte „weiter üben“ (Schlüssel `vk.zuletzt`, `docs/js/kurs.js`). Konzept [`konzept/erledigt/layout.md`](konzept/erledigt/layout.md), Skill `seite-ansehen`.
`tests/kontrast.test.mjs` prüft Kontrastpaare der Stylesheets (Konzept [`konzept/erledigt/kontrast.md`](konzept/erledigt/kontrast.md)).

## Konzepte

Größere Vorhaben werden erst als Konzept beschrieben, bevor sie gebaut werden. Die Dateien liegen unter `konzept/`
(nicht unter `docs/`, das ist die Seite) und wechseln mit ihrer Phase den Ordner:

- [`konzept/offen/`](konzept/offen/): in Diskussion oder in Umsetzung – derzeit [`pedal.md`](konzept/offen/pedal.md);
- [`konzept/erledigt/`](konzept/erledigt/): umgesetzt, samt „Umgesetzt am …“ und Abweichungen – derzeit [`auslastung.md`](konzept/erledigt/auslastung.md), [`filmwerkstatt.md`](konzept/erledigt/filmwerkstatt.md), [`einfuehrungsfilm.md`](konzept/erledigt/einfuehrungsfilm.md), [`mundharmonika-stimme.md`](konzept/erledigt/mundharmonika-stimme.md), [`neues-stueck.md`](konzept/erledigt/neues-stueck.md), [`geschuetzte-stuecke.md`](konzept/erledigt/geschuetzte-stuecke.md), [`trainer.md`](konzept/erledigt/trainer.md), [`gesang-kritik.md`](konzept/erledigt/gesang-kritik.md), [`kontrast.md`](konzept/erledigt/kontrast.md), [`layout.md`](konzept/erledigt/layout.md), [`stimmlage-messen.md`](konzept/erledigt/stimmlage-messen.md), [`lagentrainer.md`](konzept/erledigt/lagentrainer.md), [`notenlesen.md`](konzept/erledigt/notenlesen.md), [`abzeichen.md`](konzept/erledigt/abzeichen.md), [`neues-stueck-schneller.md`](konzept/erledigt/neues-stueck-schneller.md), [`schneller-arbeiten.md`](konzept/erledigt/schneller-arbeiten.md);
- [`konzept/verworfen/`](konzept/verworfen/): vom Besitzer verworfen, mit seinem Grund.

Arbeitsweise für Claude (`.claude/`): Skill `konzept` (anlegen, führen, Ablage wechseln), Skill `entscheidungsrunde`
(offene Fragen als nummerierte Befunde, Entscheidungen E-n ins Konzept), Agent `konzept-pruefer` (liest ein Konzept
unvoreingenommen gegen Code und Regeln), danach Skill `regie` mit den Agenten `umsetzer` und `pruefer` für die
Umsetzung.

Ein neues Stück: Skill `neues-stueck` (Ablauf, Fragen zur Besetzung als Formular, Vorlage) und der gespeicherte
Workflow `neues-stueck` unter `.claude/workflows/` – der Umsetzer legt Ordner und Noten an, der Agent `notenlektor`
(Musik: Lage, Silben, Takte, Akkorde, Griffe, Schüttler, Quelle) und der Agent `pruefer` (Technik) lesen gleichzeitig,
höchstens drei Runden, höchstens zehn Agenten. `stueck-pruefen` macht dasselbe über ein vorhandenes Stück, ohne etwas
zu ändern. Workflows laufen nur auf das Wort des Besitzers; `tests/arbeitsweise.test.mjs` prüft ihre Gestalt und
die Verweise der Skills und Agenten statisch.

Der Einführungsfilm: Skill `film-drehen` (Vorschlag als Tabelle, Entwurf und Skizze, ein voller Bau, Prüfung,
Veröffentlichen nur durch die Regie) und der Workflow `film-aendern` – der Umsetzer macht Entwurf und Skizze, der Agent
`filmkritiker` (Bild, Lesbarkeit, Zusammenhang) und der Agent `pruefer` (Technik) sehen sie gleichzeitig an, höchstens
zwei Runden, dann ein Bau und die Schlussprüfung, höchstens acht Agenten. `film-pruefen` sieht einen fertigen Film an,
ohne etwas zu ändern.
