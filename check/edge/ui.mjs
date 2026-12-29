import { writeFileSync } from "node:fs";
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
