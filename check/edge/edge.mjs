import { execFileSync, spawn } from "node:child_process"; import { mkdirSync } from "node:fs"; import { join, resolve } from "node:path";
const out = resolve(process.argv[2]); mkdirSync(out, { recursive: true }); const wait = ms => new Promise(d => setTimeout(d, ms));
const ps = c => execFileSync("pwsh", ["-NoProfile", "-Command", c], { encoding: "utf8" });
const picture = n => ps(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $p=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($p).CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $p.Save('${join(out, n + ".png")}')`);
ps("(New-Object -ComObject Shell.Application).MinimizeAll()");
spawn("C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe", ["--no-first-run", "--remote-debugging-port=9444", "--remote-allow-origins=*", "--user-data-dir=C:\\temp\\edge", "--window-position=0,0", "--window-size=1024,720", "https://jngor.github.io/plow-weather/get/"], { detached: true, stdio: "ignore" }).unref();
await wait(15000);
const tab = (await (await fetch("http://127.0.0.1:9444/json")).json()).find(t => t.type === "page" && t.url.includes("plow-weather")), ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(d => ws.onopen = d);
let id = 0; const open = new Map(); ws.onmessage = e => { const m = JSON.parse(e.data); open.get(m.id)?.(m.result ?? m.error); };
const send = (method, params = {}) => new Promise(d => { open.set(++id, d); ws.send(JSON.stringify({ id, method, params })); }), run = async c => (await send("Runtime.evaluate", { expression: c, returnByValue: true, awaitPromise: true, userGesture: true })).result?.value;
await send("Page.enable"); console.log("STEP edge", (await send("Browser.getVersion")).product, "can install:", JSON.stringify(await send("Page.getInstallabilityErrors")));
console.log("STEP install button shows:", await run("!document.querySelector('[data-device=windows] .install').closest('[hidden]')"), "| chosen:", await run("document.querySelector(':checked').value")); picture("edge-1-page");
const click = async sel => { const b = JSON.parse(await run(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect();return JSON.stringify([r.x+r.width/2,r.y+r.height/2])})()`)); for (const type of ["mousePressed", "mouseReleased"]) await send("Input.dispatchMouseEvent", { type, x: b[0], y: b[1], button: "left", clickCount: 1 }); };
await click("[data-device=windows] .go"); await wait(4000); picture("edge-2-download"); await wait(12000); picture("edge-3-download");
console.log("STEP downloads", ps("Get-ChildItem $env:USERPROFILE\\Downloads | Select-Object Name,Length | Out-String"));
await click("[data-device=windows] .install"); await wait(5000); picture("edge-4-install"); process.exit(0);
// 2
// 3
