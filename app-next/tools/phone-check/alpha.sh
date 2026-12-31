#!/usr/bin/env bash
# CI-only fresh emulator: confirm the signed Alpha binary will not mount its
# district screens before authorization, even when launched by a deep link.
set -euo pipefail
APK=$1
OUT=$2
PKG=yavaya.lat
mkdir -p "$OUT"
adb install -r "$APK"
adb shell am force-stop "$PKG"
adb shell am start -W -n "$PKG/.MainActivity"
gate() {
  local name=$1
  for attempt in $(seq 1 20); do
    adb shell uiautomator dump /sdcard/alpha-ui.xml >/dev/null 2>&1 || true
    adb shell cat /sdcard/alpha-ui.xml > "$OUT/$name.xml" || true
    if grep -Fq 'Entrá con la cuenta autorizada' "$OUT/$name.xml" &&
       grep -Fq 'YAVAYA · Alpha' "$OUT/$name.xml"; then
      adb exec-out screencap -p > "$OUT/$name.png"
      return 0
    fi
    sleep 2
  done
  adb exec-out screencap -p > "$OUT/$name.png"
  adb logcat -d -s AndroidRuntime ReactNativeJS > "$OUT/logcat.txt"
  echo "Alpha gate not visible: $name" >&2
  return 1
}
gate startup
adb shell am start -W -n "$PKG/.MainActivity" -a android.intent.action.VIEW -d 'https://yavaya.lat/work'
gate deep-link
adb shell input keyevent KEYCODE_HOME
adb shell am start -W -n "$PKG/.MainActivity"
gate foreground
adb shell am force-stop "$PKG"
adb shell am start -W -n "$PKG/.MainActivity"
gate restart
echo 'Alpha gate displayed in all four guest entry paths.'
