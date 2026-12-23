// Kleiner Dateiserver für Kontaktbögen und Probedaten (ohne Fremdes).
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

export const WURZEL = fileURLToPath(new URL("../../", import.meta.url));
const TYP = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8", ".css": "text/css",
  ".json": "application/json", ".jpg": "image/jpeg", ".png": "image/png", ".svg": "image/svg+xml", ".pdf": "application/pdf" };

export function server(port = 0, wurzel = WURZEL) {
  const s = createServer(async (rq, rs) => {
    let p = decodeURIComponent(new URL(rq.url, "http://x").pathname);
    if (p.endsWith("/")) p += "index.html";
    try {
      const daten = await readFile(join(wurzel, normalize(p)));
      rs.writeHead(200, { "content-type": TYP[extname(p)] || "application/octet-stream", "cache-control": "no-store" });
      rs.end(daten);
    } catch { rs.writeHead(404); rs.end(); }
  });
  return new Promise((ok) => s.listen(port, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${s.address().port}/`, zu: () => s.close() })));
}
