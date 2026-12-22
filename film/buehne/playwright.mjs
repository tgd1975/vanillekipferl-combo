// playwright-core liegt wie bei tools/layout-pruefen.cjs außerhalb des Repos; Pfad über PLAYWRIGHT_CORE überschreibbar.
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const orte = [process.env.PLAYWRIGHT_CORE, "playwright-core", `${process.env.HOME}/.npm/_npx/705bc6b22212b352/node_modules/playwright-core`].filter(Boolean);
let pw;
for (const o of orte) { try { pw = require(o); break; } catch { /* nächster Ort */ } }
if (!pw) throw new Error("playwright-core fehlt – PLAYWRIGHT_CORE=/pfad/zu/playwright-core setzen");
export const starte = (args = []) => pw.chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: true, args });
