#!/bin/bash
# Opens every screen of the app on the Android that is plugged in or running, takes a picture of each, and says what broke.
#   run.sh <app.apk> <presenter-test.apk> <folder for the pictures>
set -u
APP=$1; TEST=$2; OUT=$3; PKG=${PKG:-yavaya.lat.next}
HERE="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT"; : > "$OUT/problems.txt"
problem() { echo "$*" | tee -a "$OUT/problems.txt"; }
picture() { adb exec-out screencap -p > "$OUT/$1.png"; }
alive() { adb shell pidof "$PKG" > /dev/null || { problem "closed itself: $1"; adb shell am start -W -n "$PKG/.MainActivity" > /dev/null; sleep 8; }; }

adb install -r "$APP" | tail -1
for permission in CAMERA RECORD_AUDIO POST_NOTIFICATIONS; do adb shell pm grant "$PKG" "android.permission.$permission" 2> /dev/null; done
adb shell settings put system screen_off_timeout 1800000
adb logcat -c

adb shell am start -W -n "$PKG/.MainActivity" | grep -E "TotalTime|Status"
for at in 04 10 18 30; do sleep $([ $at = 04 ] && echo 4 || echo 7); picture "00-opening-$at"; done
alive opening

number=10
while read -r address; do
  name="$number-$(echo "$address" | sed 's#^/app/##; s#?with=#-#; s#%20#-#g; s#[^A-Za-z0-9-]#-#g' | cut -c1-60)"
  adb shell am start -n "$PKG/.MainActivity" -a android.intent.action.VIEW -d "'https://yavaya.lat$address'" > /dev/null < /dev/null
  sleep "${STAY:-6}"
  picture "$name" < /dev/null
  alive "$address" < /dev/null
  number=$((number + 1))
done < <(node "$HERE/addresses.mjs" 2> /dev/null)

adb shell dumpsys meminfo "$PKG" | grep -E "TOTAL PSS|TOTAL RSS|Graphics:" | tee "$OUT/memory.txt"
adb logcat -d -v time > "$OUT/logcat.txt"
grep -E "FATAL EXCEPTION|AndroidRuntime: |ANR in|\[falla\]|ReactNativeJS.*([Ee]rror|TypeError)|Fatal signal" "$OUT/logcat.txt" | cut -c1-400 | sort | uniq -c | sort -rn | head -60 | tee -a "$OUT/problems.txt"

echo "--- the video"
adb install -r -t "$TEST" | tail -1
adb shell am instrument -w expo.modules.presenter.test/androidx.test.runner.AndroidJUnitRunner | tee "$OUT/video.txt"
adb pull /sdcard/Android/data/expo.modules.presenter.test/files "$OUT/video" > /dev/null 2>&1
grep -q "^OK (" "$OUT/video.txt" || problem "the video could not be made"
echo "--- problems"; cat "$OUT/problems.txt"
