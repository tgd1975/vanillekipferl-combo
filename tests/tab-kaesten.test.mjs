// Tab-Zahlen im dunklen Schema: LilyPond legt hinter jede Zahl ein Weiß-Kästchen (<g color="rgba(100%, …)"> mit currentColor-Rechteck).
// Das Notenblatt färbt per `color` um; ohne eigene Regel bliebe das Kästchen im dunklen Schema weiß und verdeckte die Zahl.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const docs = new URL("../docs/", import.meta.url);
const css = readFileSync(new URL("viewer/viewer.css", docs), "utf8");

test("viewer.css: Weiß-Kästchen der Tab-Zahlen nehmen die Seitenfarbe an", () => {
  const regel = css.match(/\.page svg g\[color\^="([^"]+)"\]\s*\{([^}]*)\}/);
  assert.ok(regel, "Regel für g[color^=…] im Notenblatt fehlt");
  assert.match(regel[2], /color:\s*var\(--u-page\)/);
});

test("offene SVG-Blätter: jede gesetzte Farbe ist Weiß im Format, das die Regel trifft", () => {
  const regel = css.match(/\.page svg g\[color\^="([^"]+)"\]/)[1];
  const dir = new URL("viewer/svg/", docs);
  let gesehen = 0;
  for (const f of readdirSync(dir).filter((n) => n.endsWith(".svg"))) {
    for (const m of readFileSync(new URL(f, dir), "utf8").matchAll(/<g color="([^"]*)"/g)) {
      gesehen++;
      assert.ok(m[1].startsWith(regel), `${f}: <g color="${m[1]}"> trifft die Regel nicht`);
    }
  }
  assert.ok(gesehen > 0, "kein Tab-Kästchen in den offenen Blättern gefunden (Test prüft nichts)");
});
