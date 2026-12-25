#!/bin/bash
# Builds Himno for iPhone and iPad, then uses it on simulated ones. Pictures and notes go to out/.
set -o pipefail; mkdir -p out; O=$PWD/out; : > $O/steps.txt
say(){ echo "$*" | tee -a $O/steps.txt; }
python3 source/build.py ios || exit 1
export HIMNO_VERSION=$(python3 -c "import json;print(json.load(open('source/version.json'))['version'])") HIMNO_CODE=$(python3 -c "import json;print(json.load(open('source/version.json'))['code'])")
command -v xcodegen >/dev/null || brew install xcodegen >/dev/null 2>&1
cd source/ios && xcodegen >/dev/null || exit 1
say "$(xcodebuild -version | tr '\n' ' ')"
[ $1 = iphone ] && { xcodebuild -project Himno.xcodeproj -scheme Himno -configuration Release -destination 'generic/platform=iOS' -derivedDataPath /tmp/dev CODE_SIGNING_ALLOWED=NO build > $O/device.log 2>&1; say "build for a real iPhone: $([ $? = 0 ] && echo done || echo FAILED)"
grep -E "warning:|error:" $O/device.log | sort -u | head -30 > $O/notes.txt
say "size: $(du -sh /tmp/dev/Build/Products/Release-iphoneos/Himno.app | cut -f1)"; }
xcrun simctl list devices available > $O/devices.txt
pick(){ python3 - "$1" <<'PY'
import json,subprocess,sys,re
d=json.loads(subprocess.check_output(['xcrun','simctl','list','devices','available','-j']))['devices']
r=sorted((tuple(map(int,re.findall(r'\d+',k.split('iOS')[-1]))),v) for k,v in d.items() if 'iOS' in k and v)
for _,v in reversed(r):
    m=[x for x in v if re.search(sys.argv[1],x['name'])]
    if m: print(m[-1]['udid']); break
PY
}
bad=0
fresh(){ # removes Himno and installs it again three times on the phone that is already running, then lists when each file was asked for
  A=$(find /tmp/sim/Build/Products -name Himno.app | head -1); [ $2 = safari ] && return
  for k in 1 2 3; do xcrun simctl terminate $1 com.ajcajandab.himno 2>/dev/null; xcrun simctl uninstall $1 com.ajcajandab.himno; xcrun simctl install $1 "$A"; sleep 5; xcrun simctl launch $1 com.ajcajandab.himno >/dev/null; sleep 40; done
  xcrun simctl spawn $1 log show --last 15m --style compact --predicate 'process == "Himno" AND (eventMessage BEGINSWITH "himno-file" OR eventMessage BEGINSWITH "himno-ready" OR eventMessage BEGINSWITH "himno-start")' 2>/dev/null | cut -c12-200 > $O/$2/files.txt
}
run(){ # name of the device, folder, tests
  id=$(pick "$1"); mkdir -p $O/$2; say "== $(xcrun simctl list devices | grep $id | xargs)"; xcrun simctl boot $id 2>/dev/null; xcrun simctl bootstatus $id -b >/dev/null 2>&1; sleep 20
  TEST_RUNNER_OUT=$O/$2 xcodebuild -project Himno.xcodeproj -scheme Himno -destination "id=$id" -derivedDataPath /tmp/sim $3 test > $O/$2/log.txt 2>&1 || bad=1
  grep -E "error:|passed|failed" $O/$2/log.txt | sort -u | head -20 >> $O/$2/steps.txt; tail -200 $O/$2/log.txt > $O/$2/l && mv $O/$2/l $O/$2/log.txt; fresh $id $2; xcrun simctl shutdown $id
}
[ $1 = iphone ] && run 'iPhone.*Pro Max' iphone "-only-testing:HimnoTests/HimnoTests/testApp"
[ $1 = safari ] && run 'iPhone \d+$' safari "-only-testing:HimnoTests/HimnoTests/testSafari"
[ $1 = ipad ] && run 'iPad Pro 13' ipad "-only-testing:HimnoTests/HimnoTests/testApp"
exit $bad
