// playwright-core kommt von außerhalb des Repos und wird gesucht wie bei tools/bilder.cjs (NODE_PATH, sonst npx-Zwischenspeicher).
import { createRequire } from "node:module";
const { lade } = createRequire(import.meta.url)("../../tools/browser.cjs");
const { chromium } = lade("playwright-core");
export const starte = (args = []) => chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", headless: true, args });
