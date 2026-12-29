// Installs the app from Edge with the button on the page, and looks at the window that it gives.
import { execFileSync, spawn, spawnSync } from "node:child_process"; import { mkdirSync } from "node:fs"; import { join, resolve } from "node:path";
const out = resolve(process.argv[2]); mkdirSync(out, { recursive: true }); const wait = ms => new Promise(d => setTimeout(d, ms));
const ui = (...a) => { const r = spawnSync("pwsh", ["-NoProfile", "-File", "ui.ps1", ...a], { encoding: "utf8" }); return (r.stdout + r.stderr).trim(); }; let n = 0; const pic = () => join(out, `pwa-${++n}.png`);
execFileSync("pwsh", ["-NoProfile", "-Command", "(New-Object -ComObject Shell.Application).MinimizeAll()"]);
spawn("C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", ["--no-first-run", "--no-default-browser-check", "--force-renderer-accessibility", "--window-position=0,0", "--window-size=1024,720", "https://jngor.github.io/plow-weather/get/#plow=4&salt=0"], { detached: true, stdio: "ignore" }).unref();
await wait(16000); console.log(ui("click", "^Install the app", "", pic())); await wait(2500); ui("names", "", "", pic()); console.log(ui("click", "^Install$", "", pic())); await wait(12000); console.log(ui("names", "", "", pic()).split("\n").filter(l => /plow|allow|pin|start|salt/i.test(l)).join(" | "));
console.log(ui("click", "^(Allow|Don't allow|Got it|Done)$", "", pic())); await wait(4000); ui("names", "", "", pic()); console.log("WINDOW", ui("names", "", "").split("\n").filter(l => /Text: (No |Plow |Salt|Clarence|South|It's|Get)/.test(l)).join(" | ")); process.exit(0);
