// Tries the finished setup file the way a person would: install, open, links, no internet, remove.
// It blocks the internet for a moment and removes the app at the end, so it is for the build machine, not for your own PC.
//   node check.mjs <setup.exe> <folder for pictures>
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

const [setup, out] = process.argv.slice(2).map(p => resolve(p)), PORT = 9333, PAGE = "https://jngor.github.io/plow-weather/";
const folder = join(process.env.LOCALAPPDATA, "Plow Weather"), app = join(folder, "plow-weather.exe");
const shortcut = join(process.env.APPDATA, "Microsoft", "Windows", "Start Menu", "Programs", "Plow Weather.lnk");
const lines = []; let bad = 0;
const check = (name, ok, extra = "") => { if (!ok) bad++; const line = `${ok ? "ok  " : "FAIL"} ${name}${extra === "" ? "" : ": " + extra}`; lines.push(line); console.log(line); };
const wait = ms => new Promise(done => setTimeout(done, ms));
const until = async (test, seconds = 30) => { for (const end = Date.now() + seconds * 1000; ;) { const v = await Promise.resolve().then(test).catch(() => null); if (v || Date.now() > end) return v; await wait(400); } };
const ps = code => execFileSync("pwsh", ["-NoProfile", "-NonInteractive", "-Command", "$ErrorActionPreference='Stop';" + code], { encoding: "utf8" }).trim();
const running = name => Number(ps(`@(Get-Process ${name} -ErrorAction SilentlyContinue).Count`));
const shown = (process.env.SHOW ?? "").split(/[ ,]+/);   // these pictures also go in the log, as text: Actions > Windows app > Run workflow
const picture = name => { snap(name); if (shown.includes(name)) for (const part of ps(`Add-Type -AssemblyName System.Drawing; $p=[System.Drawing.Image]::FromFile('${join(out, name + ".png")}'); $s=New-Object System.Drawing.Bitmap $p,([int]($p.Width*0.8)),([int]($p.Height*0.8)); $m=New-Object IO.MemoryStream; $s.Save($m,[System.Drawing.Imaging.ImageFormat]::Jpeg); [Convert]::ToBase64String($m.ToArray())`).match(/.{1,4000}/g)) console.log(`PICTURE ${name} ${part}`); };
const snap = name => ps(`Add-Type -AssemblyName System.Windows.Forms,System.Drawing; $b=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $p=New-Object System.Drawing.Bitmap $b.Width,$b.Height; [System.Drawing.Graphics]::FromImage($p).CopyFromScreen($b.Location,[System.Drawing.Point]::Empty,$b.Size); $p.Save('${join(out, name + ".png")}')`);
const internet = on => ps(on ? "Remove-NetFirewallRule -DisplayName 'plow check'" : "Get-ChildItem 'C:\\Program Files (x86)\\Microsoft\\EdgeWebView\\Application\\*\\msedgewebview2.exe' | ForEach-Object { New-NetFirewallRule -DisplayName 'plow check' -Direction Outbound -Action Block -Program $_.FullName | Out-Null }");

// A machine-wide Windows setting gives the app's window a test port, on this machine only. The app itself has none.
const POLICY = "HKLM:\\SOFTWARE\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments";
const testPort = on => ps(on ? `New-Item '${POLICY}' -Force | Out-Null; Set-ItemProperty '${POLICY}' 'plow-weather.exe' '--remote-debugging-port=${PORT} --remote-allow-origins=*'` : `Remove-Item '${POLICY}' -Recurse -Force`);
const open = () => spawn(app, { detached: true, stdio: "ignore" }).unref();
const tabs = async () => (await (await fetch(`http://127.0.0.1:${PORT}/json`)).json()).filter(t => t.type === "page");
async function run(code) {   // runs a line of script in the app's page
  const [tab] = await tabs(), ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((done, no) => { ws.onopen = done; ws.onerror = no; });
  const reply = await new Promise(done => { ws.onmessage = e => done(JSON.parse(e.data)); ws.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression: code, awaitPromise: true, returnByValue: true, userGesture: true } })); });
  ws.close();
  if (reply.result?.exceptionDetails) throw new Error(JSON.stringify(reply.result.exceptionDetails).slice(0, 300));
  return reply.result?.result?.value;
}
const close = async () => { ps("Get-Process plow-weather | ForEach-Object { $_.CloseMainWindow() | Out-Null }"); return until(() => running("plow-weather") === 0, 15); };
const has = text => run(`document.body.innerText.includes(${JSON.stringify(text)}) && !document.querySelector("#offline")?.hidden`);
const forecast = () => run("document.querySelectorAll('.town:not(.wait)').length === 2 && document.querySelector('h1').textContent");

mkdirSync(out, { recursive: true });
check("the setup file is there", existsSync(setup), `${(statSync(setup).size / 1048576).toFixed(1)} MB`);
const scan = spawnSync(join(process.env.ProgramFiles, "Windows Defender", "MpCmdRun.exe"), ["-Scan", "-ScanType", "3", "-File", setup, "-DisableRemediation"], { encoding: "utf8" });
check("Microsoft Defender finds nothing in it", scan.status === 0, (scan.stdout || String(scan.error)).trim().split("\n").at(-1).trim());

execFileSync(setup, ["/S"]);
check("it installs without an administrator's password", await until(() => existsSync(app), 60), folder);
check("it is in the Start menu", existsSync(shortcut));
const entry = JSON.parse(ps("Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\Plow Weather' | Select-Object DisplayName,Publisher,DisplayVersion | ConvertTo-Json"));
check("it is in the list of installed apps", entry.DisplayName === "Plow Weather" && entry.Publisher === "Saber Construction", Object.values(entry).join(", "));

ps("(New-Object -ComObject Shell.Application).MinimizeAll()");
testPort(true); internet(false); open();
check("the first start without internet says so", await until(() => has("No connection"), 40)); picture("1-first-start-no-internet");
internet(true); await wait(1500); await run("document.querySelector('#again').click()");
const said = await until(forecast, 60);
check("then it shows the forecast", said, said); await wait(1500); picture("2-forecast");
check("it knows it is the Windows app", await run("window.PLOW_APP") === "windows" && !(await run("!!document.querySelector('#app')")));
const box = await run("({ left: screenX, top: screenY, right: screenX + outerWidth, bottom: screenY + outerHeight, width: screen.availWidth, height: screen.availHeight })");
check("the window fits on a small screen", box.right <= box.width + 8 && box.bottom <= box.height + 8 && box.top >= 0, JSON.stringify(box));
check("the page keeps a copy of itself", await until(() => run("navigator.serviceWorker.ready.then(() => caches.match('./')).then(r => !!r)"), 20));

open(); await wait(4000);
check("opening it twice gives one window", running("plow-weather") === 1);

const before = running("msedge") + running("chrome") + running("firefox");
await run("{ const a = document.querySelector('footer a'); a.href = 'https://example.com/'; a.click(); }"); await wait(5000);
check("a link opens in the normal browser", (await run("location.href")).startsWith(PAGE) && running("msedge") + running("chrome") + running("firefox") > before);
for (const name of ["msedge", "chrome", "firefox"]) spawnSync("taskkill", ["/F", "/T", "/IM", name + ".exe"]);

ps("Set-Clipboard 'nothing'"); await run("document.querySelector('#share').click()"); await wait(3000); picture("3-share");
check("Share works", ps("Get-Clipboard -Raw").includes(PAGE), `${await run("typeof navigator.share")}, says "${await run("document.querySelector('#note').textContent")}"`);

await run("{ const s = document.querySelector('#plow'); s.value = '3'; s.dispatchEvent(new Event('change')); }"); await wait(500);
// The property list, the map and the totals
await run("{ document.querySelector('[data-page=work]').click(); document.querySelector('#add').click(); const [address, name] = document.querySelectorAll('dialog input'); name.value = 'Test lot'; document.querySelector('dialog [type=submit]').click(); }"); await wait(500);
await run("document.querySelector('.job .tick').click()"); await wait(500); picture("5-properties");
check("a property can be added and checked off", await run("document.querySelector('#work-plowed').textContent + ', ' + document.querySelector('.job .tick').ariaChecked") === "1 of 1, true");
await run("{ document.querySelector('#add').click(); const [address, name] = document.querySelectorAll('dialog input'); address.value = '1 Town Pl, Clarence'; name.value = 'Town Hall'; document.querySelector('dialog [type=submit]').click(); }");
const spot = await until(() => run("(p => p && p.lat && p.lat + ', ' + p.lon)(Object.values(JSON.parse(localStorage['plow-places'])).find(p => p.name === 'Town Hall'))"), 20); check("an address is found", /^42\.99\d*, -78\.64/.test(spot), spot);
await run("{ [...document.querySelectorAll('.who')].find(b => b.textContent.includes('Town Hall')).click(); [...document.querySelectorAll('dialog button')].find(b => b.textContent.includes('Show on the map')).click(); }");
const map = await until(() => run("document.querySelector('#map canvas') && document.querySelector('.pin') && document.querySelector('#map-off').hidden"), 40); await wait(9000); picture("6-map");
check("the map opens", map && await run("document.querySelector('#map-trouble').hidden"), await run("document.querySelector('#map-trouble').textContent"));
await run("document.querySelector('#map-photo').click()"); await wait(12000); picture("6-photo"); check("the photo comes", await run("document.querySelector('#map-trouble').hidden"), await run("document.querySelector('#map-trouble').textContent"));
await run("{ document.querySelector('#map-photo').click(); document.querySelector('#map-all').click(); }"); await wait(6000); picture("6-all");
await run("{ document.querySelector('[data-page=sky]').click(); document.querySelector('#where').click(); document.querySelector('dialog input').value = 'Ithaca'; document.querySelector('dialog [type=submit]').click(); }");
const town = await until(() => run("document.querySelector('dialog .pick').innerText"), 25); check("a town farther away is found", /^Ithaca\s/.test(town) && !/Street/.test(town), String(town).replace(/\s+/g, " ").slice(0, 160));
const STATE = "https://nysgeohub.ny.gov/arcgis/rest/services/Geocoder/NYS_Geocoder/GeocodeServer/", ask = q => run(`fetch('${STATE}${q}').then(r => r.text(), e => String(e))`), point = encodeURIComponent('{"x":-78.6418,"y":42.99473,"spatialReference":{"wkid":4326}}');
const near = await ask(`reverseGeocode?f=json&outSR=4326&location=${point}`); check("so is the address of a spot", /"(Match_addr|LongLabel|Address|Street)":"[^"]*Town/.test(near), String(near).slice(0, 500));
const same = JSON.parse(await ask(`findAddressCandidates?f=json&outSR=4326&maxLocations=40&location=${point}&SingleLine=5565%20Main%20St`)).candidates?.map(c => c.address); check("an address without a town finds the one nearby", same?.some(a => /Williamsville/i.test(a)), `${same?.length}: ${same?.slice(0, 6).join(" | ")}`); await run("document.querySelector('dialog').close()");
await run("document.querySelector('[data-page=sum]').click()"); await wait(700); picture("7-totals"); check("the totals count it", await run("document.querySelector('#sum-facts dd').textContent") === "1");
await run("document.querySelector('[data-page=sky]').click()");
check("it closes", await close()); internet(false); open();
const kept = await until(forecast, 40);
check("it opens without internet the next time", kept, kept);
check("and there really was no internet", await run("fetch('share.png?' + Date.now()).then(() => false, () => true)"), await run("document.querySelector('#from').textContent"));
check("the plow depth is still what was picked", await run("document.querySelector('#plow-now').textContent") === "3 in"); picture("4-no-internet");
check("and so is the property", await run("{ document.querySelector('[data-page=work]').click(); document.querySelector('#work-plowed').textContent }") === "1 of 2"); picture("8-list-no-internet");
internet(true); await close(); testPort(false);

execFileSync(join(folder, "uninstall.exe"), ["/S"]);
check("it can be removed", await until(() => !existsSync(app) && !existsSync(shortcut), 40));
writeFileSync(join(out, "results.txt"), lines.join("\n") + "\n");
console.log(bad ? `${bad} failed` : "all good"); process.exit(bad ? 1 : 0);
