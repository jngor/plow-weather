"""Installs the app in Chrome on an Android emulator the way a person would, then opens it with and without signal."""
import pathlib, re, subprocess, sys, time, xml.etree.ElementTree as ET
OUT=pathlib.Path(sys.argv[1]); OUT.mkdir(exist_ok=True); n=0
def adb(*a,**k): return subprocess.run(["adb",*a],capture_output=True,timeout=90,**k).stdout
def sh(c): return adb("shell",c).decode(errors="replace")
def shot(name):
    global n; n+=1; (OUT/f"{n:02d}-{name}.png").write_bytes(adb("exec-out","screencap","-p"))
def nodes():
    for _ in range(4):
        sh("uiautomator dump /sdcard/u.xml >/dev/null 2>&1"); x=adb("exec-out","cat","/sdcard/u.xml")
        try: return [e.attrib for e in ET.fromstring(x).iter("node")]
        except ET.ParseError: time.sleep(1)
    return []
def words(name): t=[(a["text"] or a["content-desc"]) for a in nodes() if a["text"] or a["content-desc"]]; (OUT/f"{n:02d}-{name}.txt").write_text("\n".join(t)); return t
def tap(*texts,seconds=20,last=False):
    end=time.time()+seconds
    while time.time()<end:
        hits=[a for t in texts for a in nodes() if re.fullmatch(t,a["text"] or "",re.I) or re.fullmatch(t,a["content-desc"] or "",re.I)]
        if hits:
            a=hits[-1 if last else 0]; x1,y1,x2,y2=map(int,re.findall(r"\d+",a["bounds"])); sh(f"input tap {(x1+x2)//2} {(y1+y2)//2}"); print("STEP tapped",a["text"] or a["content-desc"],flush=True); return True
        time.sleep(1)
    print("STEP none of",texts,flush=True); return False
print("chrome",re.search(r"versionName=(\S+)",sh("dumpsys package com.android.chrome")).group(1),"android",sh("getprop ro.build.version.release").strip())
sh("pm grant com.android.chrome android.permission.POST_NOTIFICATIONS"); sh("am set-debug-app --persistent com.android.chrome"); sh("echo 'chrome --disable-fre --no-default-browser-check --no-first-run' > /data/local/tmp/chrome-command-line")
before=set(sh("pm list packages").split())
sh("am start -a android.intent.action.VIEW -d 'https://jngor.github.io/plow-weather/get/#plow=4\\&salt=0' com.android.chrome"); time.sleep(20); tap("No thanks",seconds=8); time.sleep(2); shot("get-page"); words("get-page")
if not tap("Install the app",seconds=15):
    tap("More options|Customize and control Google Chrome|Update available. More options"); time.sleep(2); shot("menu"); words("menu"); tap("Add to Home screen|Install app|Add to home screen")
time.sleep(3); shot("dialog"); words("dialog"); tap("Install",last=True); time.sleep(3); shot("after"); words("after"); tap("Add to home screen|Add automatically|Add|Install",seconds=6)
for _ in range(30):
    new=set(sh("pm list packages").split())-before
    if new: break
    time.sleep(3)
print("STEP new packages",new); shot("installed"); words("installed")
def launch():
    if new: sh(f"monkey -p {next(iter(new)).split(':')[1]} -c android.intent.category.LAUNCHER 1")
    else:
        sh("input keyevent KEYCODE_HOME"); time.sleep(3); sh("input swipe 950 1000 150 1000 250"); time.sleep(2); shot("home-2"); tap("Plow Weather",seconds=8)
sh("input keyevent KEYCODE_HOME"); time.sleep(2); shot("home"); launch(); time.sleep(1); shot("opening"); time.sleep(14); shot("app"); t=words("app")
print("STEP app shows",t[:12]); sh("input swipe 500 1600 500 300 200; input swipe 500 1600 500 300 200; input swipe 500 1600 500 300 200"); time.sleep(1); shot("app-lower")
sh("cmd connectivity airplane-mode enable"); time.sleep(4)
for p in ("com.android.chrome",*(x.split(":")[1] for x in new)): sh(f"am force-stop {p}")
launch(); time.sleep(1); shot("no-signal-0"); time.sleep(2); shot("no-signal-1"); time.sleep(18); shot("no-signal-2"); print("STEP without signal",words("no-signal")[:12]); sh("cmd connectivity airplane-mode disable")
sh("input keyevent KEYCODE_HOME"); time.sleep(1); sh("input swipe 500 2000 500 500 300"); time.sleep(3); shot("all-apps"); words("all-apps")
