#!/bin/bash
# One page that stops the virtual phone, opened part by part: with which it stops, and where inside the virtual phone.
#   watch.sh <app.apk> <folder> street|paper
set -u
APP=$1; OUT=$2; WHAT=$3; PKG=yavaya.lat.next
HERE="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT"; : > "$OUT/logcat.txt"; : > "$OUT/told.txt"; : > "$OUT/where.txt"
CORES=/mnt/cores
sudo -n mkdir -p $CORES; sudo -n chmod 777 $CORES; sudo -n sysctl -w kernel.core_pattern="$CORES/core.%p" kernel.core_uses_pid=0; ulimit -c unlimited
command -v gdb > /dev/null || sudo -n apt-get install -y -qq gdb > /dev/null 2>&1
tell() { echo "$(date +%T) $*" | tee -a "$OUT/told.txt"; }
ask() { timeout "${PATIENCE:-30}" adb "$@" < /dev/null; }
there() { timeout 10 adb get-state 2> /dev/null | grep -q '^device'; }
QEMU=$(ls "$ANDROID_HOME"/emulator/qemu/linux-x86_64/qemu-system-x86_64-headless)

# Where inside it was when it fell: the last calls of the thread that did.
examine() {
  local core
  for _ in $(seq 60); do pgrep -f qemu-system > /dev/null || break; sleep 3; done
  core=$(ls -t $CORES/core.* 2> /dev/null | head -1)
  [ -n "$core" ] || { tell "  nothing was left of it"; return; }
  { echo "== $1 ($(du -h "$core" | cut -f1))"; timeout 240 gdb -batch -ex 'set pagination off' -ex 'bt 60' -ex 'info registers rip rsp rax rdi rsi' -ex 'x/6i $rip' "$QEMU" "$core" 2>&1 | grep -vE '^\[New LWP|^warning: (Missing|Can.t open)|^Download' | tail -90 | cut -c1-260; } >> "$OUT/where.txt"
  rm -f $CORES/core.*
}
begin_phone() {
  pkill -9 qemu-system 2> /dev/null; sleep 3; rm -f $CORES/core.*
  # shellcheck disable=SC2086 # The command and its options, as they were given.
  nohup $PHONE "$@" >> "$OUT/phone.txt" 2>&1 < /dev/null &
  timeout 300 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done' < /dev/null
  there || { tell "the virtual phone does not start"; exit 1; }
  sleep 15
  adb shell pm path $PKG 2> /dev/null | grep -q package: || adb install -r "$APP" | tail -1
  ask shell wm size 720x1600; ask shell wm density 280
  for permission in CAMERA RECORD_AUDIO POST_NOTIFICATIONS; do adb shell pm grant $PKG "android.permission.$permission" 2> /dev/null; done
  adb shell settings put global hide_error_dialogs 1
  adb shell settings put system screen_off_timeout 1800000
  adb push "$HERE/../reading/receta.jpg" /sdcard/Pictures/receta.jpg > /dev/null
  adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/receta.jpg > /dev/null
  adb logcat -c; adb logcat -v time ReactNativeJS:V AndroidRuntime:E '*:S' < /dev/null >> "$OUT/logcat.txt" 2> /dev/null &
}
touch_on() {
  local at
  ask shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  at=$(ask shell cat /sdcard/ui.xml | tr '>' '\n' | grep -E "(content-desc|text)=\"$1" | tail -1 | sed -E 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/')
  [ -n "$at" ] || { tell "  not on the screen: $1"; return 1; }
  read -r left top right bottom <<< "$at"
  ask shell input tap $(((left + right) / 2)) $(((top + bottom) / 2))
}
open_street() { :; }
open_paper() { sleep 3; touch_on "Elegir una foto" || return; sleep 5; touch_on "Photo taken"; }
try() {
  local name="$1" address="$2"
  echo "== $name" >> "$OUT/logcat.txt"
  ask shell am force-stop $PKG; ask shell am start -W -n $PKG/.MainActivity > /dev/null; sleep 9
  ask shell am start -n $PKG/.MainActivity -a android.intent.action.VIEW -d "'https://yavaya.lat$address'" > /dev/null 2>&1
  "open_$WHAT"
  sleep 12
  PATIENCE=25 ask exec-out screencap -p > "$OUT/$name.png"; [ -s "$OUT/$name.png" ] || rm -f "$OUT/$name.png"
  sleep 3
  if there && [ -s "$OUT/$name.png" ]; then tell "good      $name"; return; fi
  tell "STOPPED   $name"
  examine "$name"; begin_phone ${MORE:-}
}

[ "$WHAT" = paper ] && MORE="-camera-back none -camera-front none"
begin_phone ${MORE:-}
if [ "$WHAT" = street ]; then
  try whole /app/mercado/street
  for part in signs all stones walls tiles wood shutters cloth iron bulb fruit flags sky church pictures; do try "$part" "/app/mercado/street?with=$part"; done
else
  try whole /app/salud/read
  for part in noimage nobar noimage.nobar noblend nosvg nomarker nobar.noblend nobar.nosvg.nomarker; do try "$part" "/app/salud/read?with=$part"; done
fi
# The same, drawn by the other way the virtual phone has.
PHONE=${PHONE/swiftshader_indirect/swangle_indirect}; tell "--- drawn by swangle"
begin_phone ${MORE:-}
if [ "$WHAT" = street ]; then try swangle /app/mercado/street; else try swangle /app/salud/read; fi
cat "$OUT/told.txt"; head -c 6000 "$OUT/where.txt"
