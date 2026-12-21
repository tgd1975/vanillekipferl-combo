# Probe der Verschlüsselung

`probe.txt.enc` ist ein Klartext (`probe.txt`, siehe `tests/schutz.test.mjs`), den `tools/schutz.py` mit dem Probe-Passwort
`Probe-Passwort` und der Kennung `fixture` verschlüsselt hat – so prüft `tests/schutz.test.mjs`, dass der Browser-Code
(`docs/js/schutz.js`) lesen kann, was der Bau schreibt, und `tests/probestueck.py`, dass der Bau dieselben Bytes wieder
erzeugt (das Format ist festgelegt). Das Passwort ist nur für die Tests; das der Combo steht im privaten Repo.

Neu erzeugen, nur wenn sich das Format absichtlich ändert (dann auch die Kennung „VKE1“ hochzählen):

```sh
uv run --with cryptography python tests/schutz/erzeugen.py
```
