// What the browsers say about the download, click by click.
import { execFileSync, spawn, spawnSync } from "node:child_process"; import { mkdirSync, writeFileSync } from "node:fs"; import { join, resolve } from "node:path";
const out = resolve(process.argv[2]); mkdirSync(out, { recursive: true }); const wait = ms => new Promise(d => setTimeout(d, ms));
const ps = c => execFileSync("pwsh", ["-NoProfile", "-Command", c], { encoding: "utf8" });
writeFileSync("ui.ps1", `param($do,$a,$b,$file)
Add-Type -AssemblyName System.Windows.Forms,System.Drawing,UIAutomationClient,UIAutomationTypes
Add-Type 'using System.Runtime.InteropServices; public class M { [DllImport("user32.dll")] public static extern bool SetCursorPos(int x,int y); [DllImport("user32.dll")] public static extern void mouse_event(uint f,uint x,uint y,uint d,int e); }'
function shot { $r=[System.Windows.Forms.Screen]::PrimaryScreen.Bounds; $p=New-Object System.Drawing.Bitmap $r.Width,$r.Height; [System.Drawing.Graphics]::FromImage($p).CopyFromScreen($r.Location,[System.Drawing.Point]::Empty,$r.Size); $p.Save($file) }
function all { $root=[Windows.Automation.AutomationElement]::RootElement; $root.FindAll('Descendants',[Windows.Automation.Condition]::TrueCondition) | Where-Object { $_.Current.Name -and -not $_.Current.IsOffscreen -and $_.Current.BoundingRectangle.Width -gt 0 } }
if($do -eq 'hover'){ [M]::SetCursorPos([int]$a,[int]$b) | Out-Null; Start-Sleep 1 }
if($do -eq 'click'){ $e = all | Where-Object { $_.Current.Name -match $a -and $_.Current.ControlType.ProgrammaticName -match 'Button|MenuItem|Hyperlink' } | Select-Object -First 1; if($e){ $q=$e.Current.BoundingRectangle; "clicked '$($e.Current.Name)' $($e.Current.ControlType.ProgrammaticName) at $([int]$q.X),$([int]$q.Y)"; [M]::SetCursorPos([int]($q.X+$q.Width/2),[int]($q.Y+$q.Height/2)) | Out-Null; Start-Sleep -Milliseconds 400; [M]::mouse_event(2,0,0,0,0); [M]::mouse_event(4,0,0,0,0); Start-Sleep 2 } else { "nothing called $a" } }
if($do -eq 'at'){ [M]::SetCursorPos([int]$a,[int]$b) | Out-Null; Start-Sleep -Milliseconds 500; [M]::mouse_event(2,0,0,0,0); [M]::mouse_event(4,0,0,0,0); Start-Sleep 2 }
if($do -eq 'names'){ all | Where-Object { $_.Current.ControlType.ProgrammaticName -match 'Button|MenuItem|Text|Hyperlink' } | ForEach-Object { $_.Current.ControlType.ProgrammaticName.Replace('ControlType.','')+': '+$_.Current.Name } | Select-Object -Unique -First 60 }
if($file){ shot }`);
const ui = (...a) => { const r = spawnSync("pwsh", ["-NoProfile", "-File", "ui.ps1", ...a], { encoding: "utf8" }); return (r.stdout + r.stderr).trim(); };
for (const [name, exe] of [["edge", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"]]) {
  ps("(New-Object -ComObject Shell.Application).MinimizeAll()");
  spawn(exe, ["--no-first-run", "--no-default-browser-check", "--force-renderer-accessibility", `--user-data-dir=C:\\temp\\keep-${name}`, "--window-position=0,0", "--window-size=1024,720", "https://jngor.github.io/plow-weather/get/"], { detached: true, stdio: "ignore" }).unref();
  await wait(15000); let n = 0; const pic = () => join(out, `keep-${name}-${++n}.png`);
  console.log(name, ui("click", "^Download for Windows", "", pic())); await wait(9000);
  if (name === "edge") { console.log(ui("hover", "700", "180", pic())); console.log(ui("click", "^More actions", "", pic())); console.log(ui("click", "^Keep$", "", pic())); console.log(ui("names", "", "").split("\n").filter(l => /keep|delete|cancel|more|option/i.test(l)).join(" | ")); ui("at", "856", "507", pic()); console.log(ui("names", "", "").split("\n").filter(l => /keep|delete|cancel|more|option/i.test(l)).join(" | ")); console.log(ui("click", "^Keep anyway", "", pic())); }
  else { console.log(ui("names", "", "", pic())); console.log(ui("click", "^(Keep|Download suspicious file|Show downloads|More options)", "", pic())); console.log(ui("names", "", "", pic())); }
  spawnSync("taskkill", ["/F", "/T", "/IM", name === "edge" ? "msedge.exe" : "chrome.exe"]); await wait(1500);
}
