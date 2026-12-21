// Kleiner Prüfer für JSON-Schema (Entwurf 07), nur die Teile, die tests/profiles.schema.json braucht – das Projekt hat keine
// Abhängigkeiten und keinen Paketverwalter. Unterstützt: type (object, array, string, integer, number, boolean), required,
// properties, additionalProperties (true, false oder Schema), items, minItems, maxItems, minimum, maximum, const, enum,
// oneOf (genau eines) und „$ref“ auf „#/…“ in derselben Datei. Alles andere (z. B. ein Verweis auf eine andere Datei) wirft
// einen Fehler, damit nichts stillschweigend ungeprüft durchgeht. Rückgabe: Liste der Fehler mit Pfad, leer = gültig.

const TYPEN = {
  object: (v) => v !== null && typeof v === "object" && !Array.isArray(v),
  array: Array.isArray,
  string: (v) => typeof v === "string",
  integer: Number.isInteger,
  number: (v) => typeof v === "number",
  boolean: (v) => typeof v === "boolean",
};
const BEKANNT = new Set(["$schema", "$id", "$defs", "$ref", "title", "description", "type", "required", "properties",
  "additionalProperties", "items", "minItems", "maxItems", "minimum", "maximum", "const", "enum", "oneOf"]);

export function pruefe(wert, schema, wurzel = schema, pfad = "") {
  if (typeof schema === "boolean") return schema ? [] : [`${pfad || "/"}: nicht erlaubt`];
  for (const k of Object.keys(schema)) if (!BEKANNT.has(k)) throw new Error(`jsonschema.mjs: Schlüsselwort „${k}“ wird nicht unterstützt`);
  if (schema.$ref !== undefined) {
    if (!schema.$ref.startsWith("#/")) throw new Error(`jsonschema.mjs: Verweis „${schema.$ref}“ auf eine andere Datei wird nicht unterstützt`);
    const ziel = schema.$ref.slice(2).split("/").reduce((o, k) => o && o[k], wurzel);
    if (!ziel) throw new Error(`jsonschema.mjs: Verweis „${schema.$ref}“ nicht gefunden`);
    return pruefe(wert, ziel, wurzel, pfad);
  }
  const f = [], hier = pfad || "/";
  if (schema.type !== undefined && !TYPEN[schema.type](wert)) return [`${hier}: muss ${schema.type} sein`];
  if ("const" in schema && wert !== schema.const) return [`${hier}: muss ${JSON.stringify(schema.const)} sein`];
  if (schema.enum && !schema.enum.includes(wert)) f.push(`${hier}: muss einer von ${JSON.stringify(schema.enum)} sein`);
  if (typeof wert === "number") {
    if (schema.minimum !== undefined && wert < schema.minimum) f.push(`${hier}: unter ${schema.minimum}`);
    if (schema.maximum !== undefined && wert > schema.maximum) f.push(`${hier}: über ${schema.maximum}`);
  }
  if (Array.isArray(wert)) {
    if (schema.minItems !== undefined && wert.length < schema.minItems) f.push(`${hier}: weniger als ${schema.minItems} Einträge`);
    if (schema.maxItems !== undefined && wert.length > schema.maxItems) f.push(`${hier}: mehr als ${schema.maxItems} Einträge`);
    if (schema.items) wert.forEach((x, i) => f.push(...pruefe(x, schema.items, wurzel, `${pfad}/${i}`)));
  }
  if (TYPEN.object(wert)) {
    for (const k of schema.required || []) if (!(k in wert)) f.push(`${hier}: „${k}“ fehlt`);
    const eigene = schema.properties || {};
    for (const [k, v] of Object.entries(wert)) {
      if (k in eigene) f.push(...pruefe(v, eigene[k], wurzel, `${pfad}/${k}`));
      else if (schema.additionalProperties === false) f.push(`${pfad}/${k}: nicht erlaubt`);
      else if (schema.additionalProperties && schema.additionalProperties !== true) f.push(...pruefe(v, schema.additionalProperties, wurzel, `${pfad}/${k}`));
    }
  }
  if (schema.oneOf) {
    const treffer = schema.oneOf.filter((s) => pruefe(wert, s, wurzel, pfad).length === 0).length;
    if (treffer !== 1) f.push(`${hier}: passt auf ${treffer} statt genau eine der Möglichkeiten`);
  }
  return f;
}
