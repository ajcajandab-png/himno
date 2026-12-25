#!/bin/bash
# Installs Himno on an emulated phone without internet, uses it like a person would, and keeps pictures and the log in out/
P=com.ajcajandab.himno; mkdir -p out; n=0; : > out/steps.txt
say(){ echo "$*" | tee -a out/steps.txt; }
shot(){ n=$((n+1)); adb exec-out screencap -p > "out/$(printf %02d $n)-$1.png"; }
where(){ # middle of the button or text $1 on the screen
  adb shell uiautomator dump /sdcard/u.xml >/dev/null 2>&1; adb pull /sdcard/u.xml out/ui.xml >/dev/null 2>&1
  python3 - "$1" <<'PY'
import re,sys
s=open('out/ui.xml',encoding='utf8').read()
for m in re.finditer(r'<node [^>]*>',s):
    f=lambda k: re.search(' '+k+'="([^"]*)"',m[0])[1]
    if sys.argv[1].lower() in (f('text').strip().lower(),f('content-desc').strip().lower()):
        x=list(map(int,re.findall(r'\d+',f('bounds'))))
        if x[2]-x[0]<8 or x[3]-x[1]<8: continue        # below the visible part of the page
        print((x[0]+x[2])//2,(x[1]+x[3])//2); break
PY
}
press(){ xy=; for i in 1 2 3 4; do xy=$(where "$1"); [ -n "$xy" ] && break; sleep 2; done; if [ -n "$xy" ]; then adb shell input tap $xy; say "pressed $1 at $xy"; else say "NOT FOUND: $1"; fi; sleep "${2:-2}"; }
seek(){ for k in 1 2 3 4 5 6; do [ -n "$(where "$1")" ] && return; adb shell input swipe 540 1700 540 900 400; sleep 2; done; }
back(){ adb shell input keyevent KEYCODE_BACK; sleep 2; }
top(){ adb shell dumpsys activity activities | grep -E "mResumedActivity|topResumedActivity" | head -1 | grep -o "[a-zA-Z0-9_.]*/[a-zA-Z0-9_.]*" | head -1; }

adb shell svc wifi disable; adb shell svc data disable; sleep 3
say "Android $(adb shell getprop ro.build.version.release), WebView $(adb shell dumpsys webviewupdate | grep -m1 'Current WebView package' )"
say "install: $(adb install -r download/Himno.apk 2>&1 | tail -1)"
adb logcat -c
adb shell am start -W -n $P/.MainActivity | tee -a out/steps.txt; shot opening; sleep 1; shot opening2; sleep 10; shot start; say "in front: $(top)"
[ "$1" -lt 30 ] && press "Try anyway" 4
press "Open hymn" 3; shot hymn
press "Play tune" 7; shot playing; say "sound: $(adb shell dumpsys audio | grep -c "u/pid.*state:started") players started"
press "Stop" 1
press "Project" 3; press "Got it" 2; shot title      # Android explains full screen once per app
W=$(adb shell wm size | grep -o '[0-9]*x[0-9]*' | tail -1); adb shell input tap $((${W%x*}*3/4)) $((${W#*x}/3)); sleep 3; shot verse
press "Auto slides" 9; shot auto
adb shell settings put system accelerometer_rotation 0; adb shell settings put system user_rotation 1; sleep 4; shot sideways; adb shell settings put system user_rotation 0; sleep 3
back; shot back1; back; shot back2; say "after two Backs: $(top)"; back; say "after three Backs: $(top)"
adb shell am start -n $P/.MainActivity >/dev/null; sleep 3; shot again
if [ "$1" -ge 29 ]; then                                # Buy me a coffee: the code must land in the phone's photos, unchanged
  seek "About Himno"; press "About Himno" 4; shot about; seek "Save the code"; shot coffee; press "Save the code" 2; shot saved
  adb pull /sdcard/Pictures/Himno/Himno-coffee-GCash-100.jpg out/saved.jpg >/dev/null 2>&1; cmp -s out/saved.jpg app/gcash-100.jpg && say "saved picture is identical" || say "PICTURE NOT SAVED"
  back; say "Back from About: $(top)"; shot top
fi
press "My hymns" 2; press "Words" 2; shot form
[ "$1" -ge 29 ] && { adb shell cmd uimode night yes; sleep 5; shot dark; adb shell cmd uimode night no; sleep 3; }
adb logcat -d -b crash > out/crash.txt; adb logcat -d | grep -iE "himno|chromium|WebView|AndroidRuntime" | tail -400 > out/log.txt
if grep -q "$P" out/crash.txt; then say "CRASHED"; exit 1; fi; say "no crash"
