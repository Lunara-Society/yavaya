#!/bin/bash
# Opens every screen of the app on the Android that is plugged in or running, takes a picture of each, and says what broke.
#   run.sh <app.apk> <folder for the pictures> [module=its-test.apk …]
# SCREENS=only opens the screens and nothing more: for the file made for Google Play, which counts itself when it is left.
# A virtual phone sometimes stops altogether. PHONE is the command that starts it again, so the visit can go on.
set -u
APP=$1; OUT=$2; shift 2; PKG=${PKG:-yavaya.lat.next}
HERE="$(cd "$(dirname "$0")" && pwd)"
mkdir -p "$OUT"; : > "$OUT/problems.txt"; : > "$OUT/times.txt"; : > "$OUT/logcat.txt"
problem() { echo "$*" | tee -a "$OUT/problems.txt"; }
# How much of the machine's memory the virtual phone is using goes next to each step: one that grows says so.
weight() { ps -eo rss=,comm= | awk '/qemu/ { sum += $1 } END { if (sum) printf " (%d MB)", sum / 1024 }'; }
part() { echo "$(date +%T) $*$(weight)" | tee -a "$OUT/times.txt"; }
# A screen that keeps the whole phone busy must not stop the visit to the others.
ask() { timeout "${PATIENCE:-45}" adb "$@" < /dev/null; }
there() { timeout 15 adb get-state 2> /dev/null | grep -q '^device'; }
# Kept from the beginning and as it is written, so it is there even if the phone is not.
listen() { adb logcat -v time '*:W' ReactNativeJS:V AndroidRuntime:V DEBUG:V < /dev/null >> "$OUT/logcat.txt" 2> /dev/null & }

# The screen of a phone that costs little: as much fits on it, with half of the pixels. A virtual phone draws them all by hand.
SCREEN="720x1600 280"
# As much still, with a third of those: for what was too much for it. What is looked for is whether it opens, not how fine it is.
SMALLER="432x960 168"
screen() { SCREEN=$1; ask shell wm size "${1% *}"; ask shell wm density "${1#* }"; }

prepare() {
  adb shell pm path "$PKG" 2> /dev/null | grep -q package: || adb install -r "$APP" | tail -1
  screen "$SCREEN"
  for permission in CAMERA RECORD_AUDIO POST_NOTIFICATIONS; do adb shell pm grant "$PKG" "android.permission.$permission" 2> /dev/null; done
  adb shell settings put system screen_off_timeout 1800000
  # The virtual phone's own launcher gives up while everything starts, and its dialog would cover our screens.
  adb shell settings put global hide_error_dialogs 1
  adb push "$HERE/../reading/receta.jpg" /sdcard/Pictures/receta.jpg > /dev/null
  adb shell am broadcast -a android.intent.action.MEDIA_SCANNER_SCAN_FILE -d file:///sdcard/Pictures/receta.jpg > /dev/null
  sleep 15
  adb logcat -c; listen
}

# Puts the virtual phone out and starts it again, with some options more if they are given.
restart() {
  pkill -9 qemu-system 2> /dev/null; sleep 3
  # shellcheck disable=SC2086 # The command and its options, as they were given.
  nohup $PHONE "$@" >> "$OUT/phone.txt" 2>&1 < /dev/null &
  timeout 300 adb wait-for-device shell 'while [ "$(getprop sys.boot_completed)" != 1 ]; do sleep 2; done' < /dev/null
  there || { problem "the virtual phone does not start again"; exit 1; }
  sleep 20
  prepare; begin
}

# Two of our pages stop the whole virtual phone: the street, and the light that sweeps over a paper. It falls inside its own way of
# drawing (SwiftShader), at the same step of code it makes itself; without that light, or drawn the other way it has (ANGLE), it does
# not. Found part by part on 22 Dec 2026. A real phone draws with neither, so nothing of ours is changed for it.
other_way() { PHONE=${PHONE/swiftshader_indirect/swangle_indirect}; }

STOPPED=0
# Says what the machine knows about why the virtual phone stopped, and starts it again.
revive() {
  STOPPED=$((STOPPED + 1))
  problem "the virtual phone stopped by itself: $1"
  { echo "== $(date +%T) $1"; free -m; (sudo -n dmesg || dmesg) 2> /dev/null | tail -30; tail -20 "$OUT/phone.txt" 2> /dev/null; } >> "$OUT/stopped.txt" 2>&1
  find /tmp -name '*.dmp' -size -20M -newer "$OUT/problems.first" -exec cp -n {} "$OUT/" \; 2> /dev/null
  [ -n "${PHONE:-}" ] && [ $STOPPED -le 6 ] || { problem "there is no phone to go on with"; exit 1; }
  restart
}

STUCK=0
# The virtual phone's own launcher may give up while everything starts, before its boxes can be turned off (prepare). Then its box stays over
# every screen of ours until the launcher is put out.
LAUNCHER=com.google.android.apps.nexuslauncher
clear_the_way() {
  ask shell dumpsys window windows 2> /dev/null | grep -q "Not Responding: $LAUNCHER" || return 0
  part "its launcher is put out: its box was over the screen"
  ask shell am force-stop $LAUNCHER; sleep 2
}
picture() { clear_the_way; ask exec-out screencap -p > "$OUT/$1.png" && [ -s "$OUT/$1.png" ] || { STUCK=1; rm -f "$OUT/$1.png"; }; }
begin() { ask shell am start -W -n "$PKG/.MainActivity" | grep -E "TotalTime|Status"; sleep "${1:-10}"; }
again() { ask shell am force-stop "$PKG"; begin; }
# Something that breaks inside the app may close it, or leave it black and deaf: then it is begun again for the next screen.
DEAD=0
alive() {
  local dead
  there || { STUCK=0; revive "$1"; return; }
  dead=$(grep -c handleHostException "$OUT/logcat.txt")
  if [ $STUCK = 1 ]; then STUCK=0; problem "the phone was too busy to answer: $1"; again
  elif ! ask shell pidof "$PKG" > /dev/null; then problem "closed itself: $1"; begin
  elif [ "$dead" -gt "$DEAD" ]; then DEAD=$dead; problem "went black: $1"; again; fi
}
visit() { ask shell am start -n "$PKG/.MainActivity" -a android.intent.action.VIEW -d "'https://yavaya.lat$1'" > /dev/null 2>&1; sleep "${STAY:-6}"; }
# Presses what a screen reader would call by this name (or by one that starts like it).
touch_on() {
  local at
  ask shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
  at=$(ask shell cat /sdcard/ui.xml | tr '>' '\n' | grep -E "(content-desc|text)=\"$1" | tail -1 | sed -E 's/.*bounds="\[([0-9]+),([0-9]+)\]\[([0-9]+),([0-9]+)\]".*/\1 \2 \3 \4/')
  [ -n "$at" ] || { problem "not on the screen: $1"; picture "missing-$(echo "$1" | tr -c 'A-Za-z0-9\n' '-')"; return 1; }
  read -r left top right bottom <<< "$at"
  local x=$(((left + right) / 2)) y=$(((top + bottom) / 2))
  case "${2:-tap}" in
    press) part "$1 at $x,$y"; ask shell input swipe "$x" "$y" "$x" "$y" 110 ;;
    hold) ask shell input swipe "$x" "$y" "$x" "$y" 850 ;;
    rail) RAIL_Y=$y ;;
    *) ask shell input tap "$x" "$y" ;;
  esac
}

# Check the visible destination as well as the tap. Do not send Android
# Back from the studio itself if the cinema did not open.
studio_has() {
  ask shell uiautomator dump /sdcard/studio.xml > /dev/null 2>&1 || return 1
  ask shell cat /sdcard/studio.xml | grep -E "(content-desc|text)=\"$1" > /dev/null
}
studio_swipe() {
  local direction="$1" expected="$2" frame="$3" w=${SCREEN%%x*}
  local from=$((w * 65 / 100)) to=$((w * 35 / 100))
  if [ "$direction" = swipe-right ]; then from=$((w * 35 / 100)); to=$((w * 65 / 100)); fi
  part "$direction from $from,$RAIL_Y to $to,$RAIL_Y"
  ask shell input swipe "$from" "$RAIL_Y" "$to" "$RAIL_Y" 320 || return 1
  sleep 3; picture "$frame"
  if ! studio_has "Ampliar video de $expected"; then
    problem "studio: $direction did not centre $expected"
    return 1
  fi
  studio_has "Activar sonido de la vista previa" || problem "studio: missing muted speaker on $expected"
  return 0
}
check_motion() {
  node "$HERE/motion.cjs" "$1" "$2" "$OUT/$3.png" "$OUT/$4.png" >> "$OUT/motion.txt" 2>&1 ||
    problem "motion $1 expected $2 between $3 and $4"
}
studio_cinema() {
  local label="$1" frame="$2" back="$3" district="$4"
  touch_on "$label" press || return
  sleep 2; picture "$frame"
  if ! studio_has "Volver a los distritos"; then
    problem "studio: $label did not reach cinema"
    return
  fi
  ask shell input keyevent KEYCODE_BACK
  sleep 2; picture "$back"
  studio_has "Ampliar video de $district" || problem "studio: selection not restored after $label"
}

check_empty_aprender() {
  local xml
  xml=$(ask exec-out uiautomator dump /dev/tty 2>/dev/null)
  if [[ "$xml" != *'<hierarchy'* ]]; then
    problem "Aprender: unavailable UI hierarchy"
  elif ! grep -Eq '(content-desc|text)="Aprender"' <<< "$xml" || ! grep -Eq '(content-desc|text)="Volver"' <<< "$xml"; then
    problem "Aprender: missing district title or Back"
  elif grep -Eq 'Aprendé a leer|Hablá inglés|Tarjetas para aprender|Leeme este papel|Cinco minutos al día|Abrir la página completa|Lo último de la gente|Tarjeta: ' <<< "$xml"; then
    problem "Aprender: old content is still visible"
  fi
}

touch "$OUT/problems.first"
part "installing"
prepare

part "opening"
adb shell am start -W -n "$PKG/.MainActivity" | grep -E "TotalTime|Status"
for at in 04 10 18 30 45 60; do sleep $([ $at = 04 ] && echo 4 || echo 7); picture "00-opening-$at"; done
alive opening
# A second cold launch separates problems in a fresh installation from
# problems returning to the saved app. Keep the original result either way.
if [ -n "${PHONE:-}" ]; then
  part "opening again"
  # Compare both cold starts during the 10 s film. By 17 s even an unwanted
  # replay on the second start would have already returned to the studio.
  ask shell am force-stop "$PKG"
  begin 4
  picture "00-reopened-04"
  sleep 13
  picture "00-reopened"
  alive reopened
  # Sample two different frames, a settled rail drag, and the portrait
  # master on the same glass. Keep the user's real phone out of this tour.
  part "studio"
  sleep 2; picture "01-studio"
  studio_has "Opciones de Mercadito" || problem "studio: missing home shortcuts"
  studio_cinema "Ampliar video de Mercadito" "01-studio-cinema" "01-studio-back" Mercadito
  # Let the 29 s preview reach the wireframe and assembled motorcycle.
  sleep 5
  if touch_on "Ver película de Mercadito" press; then
    sleep 2; picture "01-studio-actions"
    studio_has "(Buscar un producto|Buscar una moto|Buscar zapatos)" || problem "studio: missing film actions"
    sleep 1; picture "01-studio-actions-next"
    check_motion cinema moving 01-studio-actions 01-studio-actions-next
    if touch_on 'Pausar"' press; then
      sleep 1; picture "01-sheet-paused"
      sleep 1; picture "01-sheet-still"
      check_motion cinema paused 01-sheet-paused 01-sheet-still
      touch_on 'Continuar"' press
      sleep 1; picture "01-sheet-running"
      check_motion cinema moving 01-sheet-still 01-sheet-running
    fi
    ask shell input keyevent KEYCODE_BACK
    sleep 2
    studio_has "Ampliar video de Mercadito" || problem "studio: film actions did not return to Mercadito"
  fi
  if touch_on "Pausar vista previa" press; then
    sleep 1; picture "01-studio-paused"
    touch_on "Continuar vista previa" press
    sleep 1
  fi
  if touch_on "Activar sonido de la vista previa" press; then
    sleep 1
    studio_has "Silenciar vista previa" || problem "studio: speaker did not switch on"
  fi
  # Measure the row once. A selected district name also appears in Mirador,
  # lower on the screen. Swiping there would open a different player.
  if touch_on "Salud y Bienestar" rail &&
     studio_swipe swipe-left YavayaGo "02-studio-drag" &&
     studio_swipe swipe-right Mercadito "02-studio-reverse"; then
    # YavayaGo is back in the right-hand third of the same three-cell row.
    right_x=$(( ${SCREEN%%x*} * 5 / 6 ))
    part "hold YavayaGo at $right_x,$RAIL_Y"
    ask shell input swipe "$right_x" "$RAIL_Y" "$right_x" "$RAIL_Y" 850
    sleep 2; picture "02-studio-held"
    studio_has "Ampliar video de YavayaGo" || problem "studio: a long press must preview YavayaGo without opening it"
  fi
  # The same opening, expanded list, close and return as in the recording.
  if touch_on "Ver todos los distritos"; then
    sleep 2
    if touch_on "Comunidad" hold; then
      sleep 2; picture "02-comunidad-wall"
      if touch_on "Opciones de Comunidad" press; then
        sleep 3; picture "02-comunidad-film"
        sleep 2; picture "02-comunidad-film-next"
        check_motion cinema moving 02-comunidad-film 02-comunidad-film-next
        # The original clip lasts 15 s. Both samples must be past its end.
        sleep 11; picture "02-comunidad-repeat"
        sleep 2; picture "02-comunidad-repeat-next"
        check_motion cinema moving 02-comunidad-repeat 02-comunidad-repeat-next
        if touch_on "Cerrar opciones" press; then
          sleep 2; picture "02-comunidad-close"
          sleep 2; picture "02-comunidad-close-next"
          check_motion cinema moving 02-comunidad-close 02-comunidad-close-next
        fi
        ask shell input keyevent KEYCODE_BACK
        sleep 2
        studio_has "Ampliar video de Comunidad" || problem "studio: expected Comunidad on return"
      fi
    else
      ask shell input keyevent KEYCODE_BACK
    fi
  fi
  if touch_on "Ver todos los distritos"; then
    sleep 2
    if touch_on "Santuario" hold; then
      sleep 3; picture "03-studio-portrait"
      studio_has "Activar sonido de la vista previa" || problem "studio: missing muted speaker on Santuario"
      sleep 2; picture "04-studio-portrait"
      studio_cinema "Ampliar video de Santuario" "05-studio-cinema" "06-studio-back" Santuario
      studio_cinema "Ver película de Santuario" "07-studio-glass" "08-studio-return" Santuario
    else
      ask shell input keyevent KEYCODE_BACK
    fi
  fi
  alive studio
fi

look() { part "$2"; visit "$2"; picture "$1"; alive "$2"; }
number=10; : > "$OUT/missed.txt"
# The addresses come by a way of their own (3): what asks the phone things inside would swallow the rest of them.
while read -r address <&3; do
  name="$number-$(echo "$address" | sed 's#^/app/##; s#?with=#-#; s#%20#-#g; s#[^A-Za-z0-9-]#-#g' | cut -c1-60)"
  look "$name" "$address"
  [ -s "$OUT/$name.png" ] || echo "$name $address" >> "$OUT/missed.txt"
  if [ "$address" = /app/trabajo ] && [ -n "${PHONE:-}" ] && [ -s "$OUT/$name.png" ]; then
    sleep 1.4; picture "trabajo-orbit"
    check_motion model moving "$name" trabajo-orbit
    # UIAutomator waits for an idle accessibility tree. The moving surface
    # can keep it busy for the full 10 seconds. Exercise the actual gesture
    # on the fixed Pixel 6 fixture instead. Verify pixels after every input.
    w=${SCREEN%%x*}
    h=${SCREEN% *}; h=${h#*x}
    model_y=$((h*38/100)); button_x=$((w*89/100)); button_y=$((h*51/100))
    ask shell input swipe "$((w*3/8))" "$model_y" "$((w*5/8))" "$model_y" 520
    sleep .8; picture "trabajo-release"
    sleep 1.4; picture "trabajo-release-next"
    check_motion model moving trabajo-release trabajo-release-next
    ask shell input tap "$button_x" "$button_y"
    sleep 1; picture "trabajo-paused"
    sleep 1.3; picture "trabajo-still"
    check_motion model paused trabajo-paused trabajo-still
    # Prove the model actually accepts drags rather than just spinning.
    ask shell input swipe "$((w*3/8))" "$model_y" "$((w*5/8))" "$model_y" 520
    sleep 1; picture "trabajo-turned"
    check_motion model moving trabajo-still trabajo-turned
    sleep 1; picture "trabajo-held"
    check_motion model paused trabajo-turned trabajo-held
    ask shell input tap "$button_x" "$button_y"
    sleep 1.7; picture "trabajo-resumed"
    check_motion model moving trabajo-held trabajo-resumed
  fi
  if [ "$address" = /app/santuario ] && [ -n "${PHONE:-}" ] && [ -s "$OUT/$name.png" ]; then
    part "--- Santuario: end of film and explicit replay"
    sleep 5
    picture "santuario-end"
    if touch_on "Repetir"; then
      sleep 1.5; picture "santuario-drone"
      sleep 3; picture "santuario-roxi"
    fi
    alive "Santuario: replay"
  fi
  if [[ "$address" = /app/mercado/ask?with=Se%20me%20llueve* ]] && [ -n "${PHONE:-}" ] && [ -s "$OUT/$name.png" ]; then
    studio_has "Pedir cotizaciones para mi techo" || problem "studio: missing repair plan"
  fi
  if [[ "$address" = /app/mercado/ask?with=Busco%20una%20moto* ]] && [ -n "${PHONE:-}" ] && [ -s "$OUT/$name.png" ]; then
    studio_has "Buscar una moto" || problem "studio: missing motorcycle plan"
  fi
  if [ "$address" = /app/aprender ] && [ -n "${PHONE:-}" ] && [ -s "$OUT/$name.png" ]; then
    check_empty_aprender
    alive "Aprender: empty district"
  fi
  number=$((number + 1))
done 3< <(node "$HERE/addresses.mjs" 2> /dev/null)
# A phone that stopped took some screens with it. Those get a second chance, on a smaller screen: one that fails twice is really broken.
[ -s "$OUT/missed.txt" ] && { screen "$SMALLER"; again; }
while read -r name address <&3; do
  look "$name" "$address"
  [ -s "$OUT/$name.png" ] || problem "not seen, twice: $address"
done 3< "$OUT/missed.txt"

[ -s "$OUT/missed.txt" ] && screen "720x1600 280"

# What the machine is doing while the virtual phone does not answer: which of its threads work, and in what.
examine() {
  local pid; pid=$(pgrep -f qemu-system | head -1)
  [ -n "$pid" ] || { echo "== $(date +%T) $1: there is no virtual phone" >> "$OUT/stuck.txt"; return; }
  { echo "== $(date +%T) $1"; top -H -b -n 1 -p "$pid" | sed -n '7,20p'
    command -v gdb > /dev/null && sudo -n timeout 60 gdb -p "$pid" -batch -ex 'set pagination off' -ex 'thread apply all bt 14' 2> /dev/null | grep -E '^(Thread|#)' | cut -c1-220
  } >> "$OUT/stuck.txt" 2>&1
}
# A screen that has stopped the whole phone is opened by itself, on a phone that has just begun, and watched.
watch_alone() {
  local name=$1 address=$2 at
  part "--- by itself: $address"
  again
  ask shell am start -n "$PKG/.MainActivity" -a android.intent.action.VIEW -d "'https://yavaya.lat$address'" > /dev/null 2>&1
  for at in 04 09 16 30 50; do
    sleep $([ $at = 04 ] && echo 4 || echo 6)
    PATIENCE=12 picture "$name-$at"
    [ -s "$OUT/$name-$at.png" ] || examine "$address, after $at s"
  done
  [ -s "$OUT/$name-50.png" ] || problem "not seen by itself either: $address"
  alive "$address"
}
# What broke, in few words, for whoever reads only one file.
finish() {
  ask shell dumpsys meminfo "$PKG" | grep -E "TOTAL PSS|TOTAL RSS|Graphics:" | tee "$OUT/memory.txt"
  grep -E "FATAL EXCEPTION|AndroidRuntime: |ANR in yavaya|\[falla\]|ReactNativeJS.*([Ee]rror|TypeError)|Fatal signal|handleHostException|E/unknown:FabricUIManager.*(Exception|Error)" "$OUT/logcat.txt" | cut -c1-400 | sort | uniq -c | sort -rn | head -60 | tee -a "$OUT/problems.txt"
  rm -f "$OUT/problems.first" "$OUT/missed.txt"
  part "--- problems"; cat "$OUT/problems.txt"
}
[ "${SCREENS:-}" = only ] && { finish; exit 0; }

command -v gdb > /dev/null || sudo -n apt-get install -y -qq gdb > /dev/null 2>&1

part "--- tipped in the hand, and spoken to"
visit "/app/mercado/ask?with=me%20duele%20la%20rodilla"
adb emu sensor set acceleration 0:8.6:4.7 > /dev/null; sleep 4; picture "90-held-straight"
adb emu sensor set acceleration 4.6:7.3:4.7 > /dev/null; sleep 1.5; picture "91-held-tipped"
adb emu sensor set acceleration 0:8.6:4.7 > /dev/null
visit "/app/mercado/ask"
touch_on "Decirlo con tu voz" && { sleep 1.5; picture "92-listening"; sleep 9; picture "93-nothing-said"; }
alive "tipped and spoken to"

part "--- our native parts, on their own"
for pair in "$@"; do
  module=${pair%%=*}
  adb install -r -t "${pair#*=}" < /dev/null | tail -1
  timeout 900 adb shell am instrument -w "expo.modules.$module.test/androidx.test.runner.AndroidJUnitRunner" < /dev/null | tee "$OUT/test-$module.txt"
  adb pull "/sdcard/Android/data/expo.modules.$module.test/files" "$OUT/$module" > /dev/null 2>&1
  grep -q "^OK (" "$OUT/test-$module.txt" || problem "its test failed: $module"
  there || revive "the test of $module"
done

# Last of all, the camera. A virtual phone only pretends to have one, and closing it has stopped the whole phone every time.
part "--- the camera"
visit "/app/mercado/film"; picture "80-camera"; STUCK=0
visit "/app/campo"; picture "81-camera-closed"; STUCK=0
there || problem "its pretend camera stopped the virtual phone when it was closed (expected)"

part "--- the street, and a paper from the gallery: drawn the other way, on a phone without a camera"
[ -n "${PHONE:-}" ] && { other_way; restart -camera-back none -camera-front none; }
watch_alone "s-street" "/app/mercado/street"
paper() {
  visit "/app/salud/read"
  touch_on "Elegir una foto" || return
  sleep 6; picture "94-gallery"
  touch_on "Photo taken" || return
  sleep 4; picture "95-reading"; sleep 4; picture "96-reading-on"
  [ -s "$OUT/96-reading-on.png" ] || examine "reading a paper"
  sleep 8; picture "97-reading-later"
  # Drawn the other way everything takes this phone longer. What matters is that it ends, and what it says then.
  for _ in 1 2 3 4 5 6 7 8; do
    ask shell uiautomator dump /sdcard/ui.xml > /dev/null 2>&1
    ask shell cat /sdcard/ui.xml | grep -q "Buscando las letras" || break
    sleep 8
  done
  picture "98-read"
  ask shell cat /sdcard/ui.xml | grep -q "Buscando las letras" && problem "the paper was still being read after a minute and a half"
}
paper
[ -s "$OUT/97-reading-later.png" ] || { STUCK=0; part "--- the paper, once more"; SCREEN=$SMALLER; [ -n "${PHONE:-}" ] && restart -camera-back none -camera-front none; paper; }
[ -s "$OUT/97-reading-later.png" ] || problem "the paper was not read, twice"
STUCK=0; alive "a paper"

finish
