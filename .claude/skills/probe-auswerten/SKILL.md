---
name: probe-auswerten
description: Eine Fehlbewertung des Mikrofon-Trainers mit echten Aufnahmen aufklären – WAV-Proben aus dem Mikro-Check („Probe aufnehmen“, `probe-<stimme>-<ton>.wav`) und die Diagnosezeile lesen, zeigen, was die Erkennung hört, die Ursache in Erkennung oder Bewertung beheben und die Probe als Test behalten. Verwenden, wenn der Besitzer eine Probe oder Diagnosezeile schickt oder meldet, dass der Trainer einen richtig gespielten oder gesungenen Ton falsch, zu spät, als fehlend oder gar nicht erkennt („der E-Bass wird nicht erkannt“, „zeigt immer eine Oktave daneben“, „kein Signal“).
---

# Probe auswerten

Bisher ist die Erkennung nur mit künstlichen Tönen geprüft (`tests/klang.mjs`). Jede echte Probe ist deshalb
wertvoll: sie zeigt, was Mikrofon, Raum und Instrument wirklich liefern.

**Das Stück ist eine Angabe:** Eine Probe gehört zu einer Stimme und einem Ton, die Bewertung aber läuft gegen die
Noten eines Stücks (`docs/songs/<kennung>.json`). Der Besitzer nennt das Stück, in dem es falsch war („im neuen Lied
…“); fehlt es, danach fragen – ohne Angabe gilt das erste Stück der Liederliste, nicht automatisch Stille Nacht.
Probe-Dateien selbst tragen kein Stück im Namen (`probe-<stimme>-<ton>.wav`), sie prüfen die Erkennung eines Tons.
`probe.mjs` nimmt das Stück als Angabe (`--stueck <kennung>`); es sucht die Stimme der Probe in diesem Stück. Gibt es nur
ein Stück, darf die Angabe fehlen.

## Was der Besitzer schickt

- **Diagnosezeile** (Ende des Mikro-Checks), z. B.
  `Firefox 146 · Linux · Gerät: Jabra … · Mikro 48000 Hz, Ausgabe 48000 Hz · Verzögerung 85 ms (geschätzt) · Rauschen -62 dBFS · Kopfhörer: ja`
- **Probe:** 5 Sekunden ein gehaltener Ton, 16 Bit Mono, Name `probe-<stimme>-<midi>.wav` – Stimme und Soll-Ton
  stehen im Namen. Die Datei landet im Download-Ordner des Besitzers; den Pfad nennen lassen oder dort nachsehen.

Fehlt eines von beiden, danach fragen und inzwischen mit dem anderen weiterarbeiten.

## Erst die Diagnosezeile

Viele Meldungen sind kein Fehler der Erkennung:

| In der Zeile | Bedeutung |
|---|---|
| „kein Signal“, Probe ist digitale Stille | Gerät im System stumm oder das falsche gewählt (so bei TD-1/TD-3: StreamCam stumm). Mikrofon im Mikro-Check wählen; `wpctl status` zeigt die Geräte |
| Mikro-Rate ≠ Ausgabe-Rate, „(eigener Kontext)“ | erlaubt, aber die Zeitachsen sind getrennt – bei „zu spät“ hier zuerst suchen |
| Verzögerung „geschätzt“ | nicht gemessen; durchgehend „zu früh“ oder „zu spät“ kommt dann von dort, nicht vom Spielen |
| Rauschen über etwa −45 dBFS | lauter Raum oder Verstärkung am Anschlag; leise Töne fallen unter die Schwelle |
| Kopfhörer: nein, Begleitung eingeschaltet | der Trainer hört sich selbst |

## Dann die Probe

An der Repo-Wurzel (die Datei bleibt, wo sie ist, bis klar ist, was mit ihr geschieht):

```sh
node .claude/skills/probe-auswerten/probe.mjs --stueck stille-nacht <pfad>/probe-e-bass-36.wav
```

Das Skript füttert die Datei in denselben `Analysator` wie der Trainer und zeigt Pegel, Anteil der Messpunkte mit
Tonhöhe, Median gegen den Soll-Ton, die häufigsten erkannten Töne und den Verlauf je Zehntelsekunde. Exit 1, wenn
eine Probe daneben liegt. Lesen:

- **digitale Stille / fast keine Messpunkte mit Tonhöhe** – Pegel oder Schwelle (`gate`, `setNoise`), nicht die
  Periodensuche.
- **eine Oktave daneben** (`O`/`o` im Verlauf) – Oberton statt Grundton oder umgekehrt. Bei E-Bass und tiefen
  Saiten liefert ein kleines Mikrofon den Grundton kaum (M-7 im Konzept); bei Gesang ist die Oktave frei.
- **Quint/Duodezime** – der dritte Teilton gewinnt; gleiche Baustelle.
- **Verlauf springt** zwischen `=` und anderem – Anschlag oder Ausklang; prüfen, ob `bewertung.js` den Anfang
  überspringt (`attack` in `REGELN`).
- **Ton liegt außerhalb des Suchbereichs** – `rangeFor` in `docs/js/erkennung.js`.
- **Probe passt, im Trainer trotzdem falsch** – dann liegt es an der Bewertung im Ablauf: Zeitfenster und Toleranz
  in `REGELN` (`docs/js/bewertung.js`), Verzögerung, oder das Lied lief über Lautsprecher mit.

## Beheben

1. Probe als Test ablegen: `tests/proben/probe-<stimme>-<midi>.wav`. Der Test in `tests/trainer.test.mjs` nimmt nur
   Namen, die genau so aussehen – `probe-sopran-67(1).wav` (zweiter Download) oder ein Zusatz im Namen wird **still
   übersprungen**. Je Stimme und Ton gibt es also eine Datei; eine zweite Aufnahme desselben Tons braucht erst eine
   Erweiterung des Musters im Test.
2. `node tools/tests.mjs tests/trainer.test.mjs` – die neue Probe muss jetzt rot sein (die volle Schranke erst vor
   dem Push; im Zweig machen sie Regie und Übernahme). Ist sie grün, steckt der Fehler nicht in der Tonhöhe eines gehaltenen Tons (siehe oben, letzter Punkt).
3. Ursache in `docs/js/erkennung.js` bzw. `docs/js/bewertung.js` beheben. Beide laufen ohne Browser und sind reine
   Funktionen – so lassen. Nicht die Toleranz im Test aufweichen, damit die Probe durchgeht.
4. Alle Tests müssen grün bleiben, auch die künstlichen Durchläufe der anderen Stimmen: eine Schwelle, die dem
   E-Bass hilft, darf den Sopran nicht verschlechtern. Das zeigt `node tools/trainer-vergleich.mjs`: jede Stimme jedes
   Stücks vorher/nachher, Note für Note (kein eigenes Skript dafür; README, „Trainer prüfen“).
5. Grenzen der Regeln stammen aus dem Konzept (`konzept/erledigt/trainer.md`, Abschnitte 6.2 und 6.3). Wird eine geändert,
   dort nachziehen.
6. Weiter mit dem Skill `veroeffentlichen` und den Besitzer bitten, denselben Ton auf der
   Seite noch einmal zu probieren – als Zeile in `TODO.md` (ein Umsetzer nennt sie im Bericht).

## Aufnahmen und das öffentliche Repo

Das Repository ist öffentlich. Eine Probe mit Instrument ist unbedenklich; eine mit der **Stimme** eines
Familienmitglieds erst nach einem Ja des Besitzers committen – sonst lokal unter `tests/proben/` lassen und sagen,
dass sie nicht eingecheckt ist.
