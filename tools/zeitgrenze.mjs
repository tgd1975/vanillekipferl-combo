/* Zeitgrenze je Testdatei: `node --import=<URL dieser Datei>[?ms=…] --test …` (tools/tests.mjs, tools/uebernehmen.py).
 * Node 24 wendet --test-timeout nur auf den einzelnen Test an. Eine Datei, deren Prozess nicht endet (eine Uhr bleibt übrig,
 * eine Endlosschleife), hielte die Suite sonst auf, bis jemand abbricht. Der Wächter sitzt im Prozess jeder Testdatei in einem
 * eigenen Thread – er greift auch, wenn der Haupt-Thread rechnet – und beendet nach Ablauf den Prozess samt Nachfahren (die
 * sonst die Ausgabe offen hielten): Die Datei ist dann rot und steht mit Namen in der Ausgabe. Großzügig bemessen: Die
 * langsamste Datei braucht unter starker Last rund 2 min. */
import { Worker, isMainThread } from "node:worker_threads";

const GRENZE = 360_000;   // ms

// NODE_TEST_CONTEXT: nur in den Prozessen der Testdateien, nicht im Testläufer selbst
if (isMainThread && process.env.NODE_TEST_CONTEXT && process.argv[1]) {
  const ms = Number(new URL(import.meta.url).searchParams.get("ms") ?? GRENZE);
  if (Number.isFinite(ms) && ms > 0) {
    new Worker(`
      const { workerData: w } = require("node:worker_threads");
      const { execFileSync } = require("node:child_process");
      setTimeout(() => {
        require("node:fs").writeSync(2, "Zeitgrenze " + w.ms / 1000 + " s überschritten: " + w.datei + "\\n");
        const kinder = new Map();
        try {
          for (const zeile of execFileSync("ps", ["-A", "-o", "pid=,ppid="], { encoding: "utf8" }).trim().split("\\n")) {
            const [pid, von] = zeile.trim().split(/\\s+/).map(Number);
            kinder.set(von, [...(kinder.get(von) || []), pid]);
          }
        } catch {}
        const alle = [...(kinder.get(process.pid) || [])];
        for (let i = 0; i < alle.length; i++) alle.push(...(kinder.get(alle[i]) || []));
        for (const pid of alle) { try { process.kill(pid, "SIGKILL"); } catch {} }
        process.kill(process.pid, "SIGKILL");
      }, w.ms);
    `, { eval: true, execArgv: [], workerData: { ms, datei: process.argv[1] } }).unref();
  }
}
