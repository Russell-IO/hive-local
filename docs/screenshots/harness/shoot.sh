#!/usr/bin/env bash
# Retake every README screenshot and the social preview from the built panel.
#
#   CHROME=/path/to/chrome-headless-shell PYTHON=python3-with-pillow docs/screenshots/harness/shoot.sh
#
# Needs icons.json next to this script (node build_icons.mjs ../../../frontend/src icons.json,
# with @mdi/js installed). Uses a throwaway work folder and a local web server on $PORT.
set -euo pipefail
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/../../.." && pwd)"
CHROME="${CHROME:?set CHROME to a headless Chrome binary}"
PYTHON="${PYTHON:-python3}"
PORT="${PORT:-8791}"
WORK="$(mktemp -d)"
trap 'kill "$SERVER" 2>/dev/null || true; rm -rf "$WORK"' EXIT

cp "$HERE"/harness.html "$HERE"/harness.js "$HERE"/compose.html "$HERE"/icons.json "$WORK"/
cp "$REPO/custom_components/hive_local/frontend/hive-local-panel.js" "$REPO/custom_components/hive_local/frontend/hive-local-card.js" "$WORK"/
python3 -m http.server "$PORT" --bind 127.0.0.1 -d "$WORK" >/dev/null 2>&1 &
SERVER=$!
sleep 1

shot() { # name WxH query
  "$CHROME" --screenshot="$WORK/$1.png" --window-size="$2" --force-device-scale-factor=2 \
    --hide-scrollbars --virtual-time-budget=12000 "http://127.0.0.1:$PORT/harness.html?$3" >/dev/null 2>&1
}
compose() { # out WxH query
  "$CHROME" --screenshot="$WORK/$1.png" --window-size="$2" --force-device-scale-factor=2 \
    --hide-scrollbars --virtual-time-budget=4000 "http://127.0.0.1:$PORT/compose.html?$3" >/dev/null 2>&1
}

# Raw tabs (900 px wide CSS, captured at 2x).
shot overview 900,760 "tab=Overview"
shot schedule 900,860 "tab=Overview&open=1&click=Schedule"
shot controls 900,760 "tab=Overview&click=Boost"
shot rooms 900,760 "tab=Overview&room=Lounge"
# A room on Manual with a known valve schedule: "Everything back to schedule" covers it.
shot back-to-schedule 900,760 "tab=Overview&roomschedule=1"
# Back to schedule on the heating page (Manual) and a boosted room's page.
shot back-to-schedule-heating 900,660 "tab=Overview&mode=manual&open=1"
shot back-to-schedule-room 900,860 "tab=Overview&roomschedule=1&roomboost=1&room=Lounge"
# Open windows (#9): the room card and page with a window sensor open, a guess from a drop, and the editor.
shot window-card 900,760 "tab=Overview&window=sensor"
shot window-page 900,900 "tab=Overview&window=sensor&room=Lounge"
shot window-drop 900,900 "tab=Overview&window=drop&room=Lounge"
shot window-editor 900,1300 "tab=Overview&window=sensor&room=Lounge&click=Edit%20room"
shot window-editor-drop 900,1300 "tab=Overview&window=drop&room=Lounge&click=Edit%20room"
# Rooms call for heat (#4): the card, its sheet, the device page and the Settings rows.
shot demand 900,760 "tab=Overview&demand=1"
shot demand-sheet 900,760 "tab=Overview&demand=1&click=For%20rooms"
shot demand-page 900,660 "tab=Overview&demand=1&open=1"
shot demand-settings 900,760 "tab=Settings&demand=on&click=Receiver"
# A Sonoff TRVZB in a room (#62): its room page, editor (no room sensor toggle), Devices tab and schedule.
shot trvzb-room 900,860 "tab=Overview&trvzb=1&room=Bedroom"
shot trvzb-editor 900,1100 "tab=Overview&trvzb=1&room=Bedroom&click=Edit%20room"
shot trvzb-devices 900,900 "tab=Devices&trvzb=1"
shot trvzb-schedule 900,900 "tab=Overview&trvzb=1&room=Bedroom&click=Schedule"
# A room at its target gets the tick the heating has.
shot room-at-target 900,760 "tab=Overview"
shot stats 900,780 "tab=Stats"
# The dashboard card (#14): heating, hot water and a room on a mock dashboard, and its boost sheet.
shot card 1200,300 "card=1"
shot card-boost 1200,700 "card=1&cardclick=Boost"
shot card-dark 1200,300 "card=1&theme=dark"
# A view-only user (#130): the cards show state, without Boost.
shot card-readonly 1200,300 "card=1&readonly=1"
shot stats-cost 900,780 "tab=Stats&click=Estimated%20cost"
shot settings 900,640 "tab=Settings"
shot settings-rooms 900,640 "tab=Settings&click=Rooms"
shot settings-fixed-price 900,900 "tab=Settings&price=fixed&click=Heating%20cost"
shot holiday 900,640 "tab=Overview&holiday=1"
shot holiday-sheet 900,700 "tab=Overview&click=Away"
shot away-open 900,900 "tab=Overview&holiday=open"
shot holiday-page 900,560 "tab=Overview&holiday=1&open=1"
# A 390×844 phone screen, less the status bar (50) and home indicator (24) drawn by compose.html.
shot phone 390,770 "tab=Overview&narrow=1"
shot overview-dark 900,760 "tab=Overview&theme=dark"
shot devices 900,700 "tab=Devices"
# A user who may not change the heating (#130): state only, on the Overview, a heating page's schedule and a room.
shot readonly 900,760 "tab=Overview&readonly=1&holiday=1"
shot readonly-heating 900,760 "tab=Overview&readonly=1&holiday=1&open=1"
shot readonly-heating-manual 900,760 "tab=Overview&readonly=1&mode=manual&open=1"
shot readonly-schedule 900,560 "tab=Overview&readonly=1&open=1&click=Schedule"
shot readonly-room 900,760 "tab=Overview&readonly=1&room=Lounge"
shot readonly-roomboost 900,760 "tab=Overview&readonly=1&roomboost=1"
shot readonly-room-schedule 900,560 "tab=Overview&readonly=1&room=Lounge&click=Schedule"
shot readonly-devices 900,700 "tab=Devices&readonly=1"
shot heating 900,660 "tab=Overview&open=1"
shot phone-schedule 390,770 "tab=Overview&narrow=1&open=1&click=Schedule"
shot phone-room 390,770 "tab=Overview&narrow=1&room=Lounge"
shot phone-boost 390,770 "tab=Overview&narrow=1&click=Boost"
# The first-run walkthrough: rooms, rooms call for heat, tidy up, outside temperature, done; and on a phone.
shot onboarding-rooms 900,860 "tab=Overview&onboarding=1"
shot onboarding-demand 900,860 "tab=Overview&onboarding=1&click=Next"
shot onboarding-tidy 900,860 "tab=Overview&onboarding=1&click=Next&click=Next"
shot onboarding-outside 900,860 "tab=Overview&onboarding=1&click=Next&click=Next&click=Next"
shot onboarding-done 900,860 "tab=Overview&onboarding=1&click=Next&click=Next&click=Next&click=Next"
shot phone-onboarding 390,770 "tab=Overview&narrow=1&onboarding=1"
# A room's page, like heating's: Control, Schedule (on the valves) and History; and on a phone.
shot room-page 900,1100 "tab=Overview&room=Lounge"
shot room-page-schedule 900,1100 "tab=Overview&room=Lounge&click=Schedule"
shot room-page-schedule-old-off 900,1100 "tab=Overview&room=Lounge&click=Schedule&oldoff=1"
shot room-page-history 900,1100 "tab=Overview&room=Lounge&click=History"
# Room insights (#122) under the history: the Bedroom can't reach its target and cools fast.
shot room-insights 900,1500 "tab=Overview&room=Bedroom&click=History"
shot phone-room-page 390,770 "tab=Overview&narrow=1&room=Lounge"
# Room pre-heat: warming the Lounge up early for its valves' schedule, and planned.
# Weather-aware pre-heat and early stop (#121) on the heating page.
shot early-stop 900,1100 "tab=Overview&open=1&earlystop=1"
shot room-preheat 900,980 "tab=Overview&room=Lounge&roommode=schedule&roompreheat=1"
shot room-preheat-next 900,980 "tab=Overview&room=Lounge&roommode=schedule&roompreheat=next"
# Tidy up duplicate entities (Settings → Entities), before and after.
shot tidy 900,640 "tab=Settings&click=Entities"
shot tidy-done 900,640 "tab=Settings&tidy=done&click=Entities"
# Room boost: a boosted room card, and the boost sheet opened from a room card.
shot room-boost 900,640 "tab=Overview&roomboost=1"
shot room-boost-sheet 900,800 "tab=Overview&roomclick=Lounge"
shot phone-room-boost 390,770 "tab=Overview&narrow=1&roomboost=1&room=Lounge"
# Room sensor on the valves (#3): the room sheet, two other states and the editor's toggle.
shot room-sensor 900,760 "tab=Overview&room=Lounge"
shot room-sensor-partly 900,760 "tab=Overview&room=Lounge&valvesensor=partly"
shot room-sensor-lost 900,760 "tab=Overview&room=Lounge&valvesensor=lost"
shot room-editor-sensor 900,900 "tab=Overview&room=Lounge&click=Edit%20room"
# More than one room sensor (#23): first-time setup suggesting an area's sensors, averaged.
shot room-setup-sensors 900,760 "tab=Settings&click=Rooms&click=Add%20rooms%20from%20your%20areas"
# Schedule versions and profiles (#7): the icon buttons, Copy's menu, the two sheets, a restored version and on a phone.
shot schedule-tools 900,760 "tab=Overview&open=1&click=Schedule"
shot schedule-copy 900,760 "tab=Overview&open=1&click=Schedule&click=Copy%20Mon%20to%E2%80%A6"
shot phone-schedule-tools 390,770 "tab=Overview&narrow=1&open=1&click=Schedule"
shot schedule-versions 900,900 "tab=Overview&open=1&click=Schedule&click=Earlier%20versions"
shot schedule-profiles 900,900 "tab=Overview&open=1&click=Schedule&click=Profiles"
shot schedule-restored 900,860 "tab=Overview&open=1&click=Schedule&click=Earlier%20versions&click=Restore"
shot phone-schedule-profiles 390,770 "tab=Overview&narrow=1&open=1&click=Schedule&click=Profiles"

# Framed versions, the hero and the social preview.
frame_h() { echo $((34 + $1 + 56 + 72)); }
compose frame-schedule "1028,$(frame_h 860)" "kind=frame&img=schedule.png&w=900"
compose frame-controls "1028,$(frame_h 760)" "kind=frame&img=controls.png&w=900"
compose frame-rooms "1028,$(frame_h 760)" "kind=frame&img=rooms.png&w=900"
compose frame-stats "1028,$(frame_h 780)" "kind=frame&img=stats.png&w=900"
compose frame-stats-cost "1028,$(frame_h 780)" "kind=frame&img=stats-cost.png&w=900"
compose frame-settings "1028,$(frame_h 640)" "kind=frame&img=settings.png&w=900"
compose frame-overview-dark "1028,$(frame_h 760)" "kind=frame&img=overview-dark.png&w=900&theme=night"
compose frame-devices "1028,$(frame_h 700)" "kind=frame&img=devices.png&w=900"
compose frame-heating "1028,$(frame_h 660)" "kind=frame&img=heating.png&w=900"
compose frame-holiday "1028,$(frame_h 700)" "kind=frame&img=holiday-sheet.png&w=900"
compose hero 1400,860 "kind=hero"
compose phones 1400,900 "kind=phones&imgs=phone-schedule.png,phone-room.png,phone-boost.png"
cp "$REPO/docs/logo/logo.svg" "$WORK/"
compose social 1280,640 "kind=social&logo=logo.svg"

"$PYTHON" - "$WORK" "$REPO/docs" <<'EOF'
import sys
from PIL import Image
work, docs = sys.argv[1], sys.argv[2]
def dithered(src, dst):
    img = Image.open(f"{work}/{src}.png").convert("RGB")
    pal = img.quantize(colors=256, method=Image.Quantize.FASTOCTREE)
    img.quantize(palette=pal, dither=Image.Dither.FLOYDSTEINBERG).save(dst, optimize=True)
for raw in ("overview", "schedule", "controls", "rooms", "stats", "stats-cost", "settings", "phone", "overview-dark",
            "devices", "heating", "phone-schedule", "phone-room", "phone-boost"):
    Image.open(f"{work}/{raw}.png").convert("RGB").quantize(colors=256, method=Image.Quantize.FASTOCTREE).save(
        f"{docs}/screenshots/raw/{raw}.png", optimize=True)
for src, dst in (("hero", "hero"), ("frame-schedule", "schedule"), ("frame-controls", "controls"),
                 ("frame-rooms", "rooms"), ("frame-stats", "stats"), ("frame-stats-cost", "stats-cost"),
                 ("frame-settings", "settings"), ("frame-overview-dark", "overview-dark"),
                 ("frame-devices", "devices"), ("frame-heating", "heating"), ("frame-holiday", "holiday"),
                 ("phones", "phones")):
    dithered(src, f"{docs}/screenshots/{dst}.png")
# Only for a PR, unquantized: 256 colours lose the light grey boxes.
for pr in ("settings-rooms", "settings-fixed-price", "holiday", "holiday-sheet", "holiday-page",
           "room-sensor", "room-sensor-partly", "room-sensor-lost", "room-editor-sensor", "room-setup-sensors",
           "demand", "demand-sheet", "demand-page", "demand-settings",
           "room-boost", "room-boost-sheet", "phone-room-boost", "tidy", "tidy-done", "room-page", "room-page-schedule", "room-page-schedule-old-off", "room-page-history", "phone-room-page", "away-open",
           "onboarding-rooms", "onboarding-demand", "onboarding-tidy", "onboarding-outside", "onboarding-done", "phone-onboarding",
           "schedule-tools", "schedule-copy", "phone-schedule-tools", "schedule-versions", "schedule-profiles", "schedule-restored", "phone-schedule-profiles",
           "window-card", "window-page", "window-drop", "window-editor", "window-editor-drop",
           "trvzb-room", "trvzb-editor", "trvzb-devices", "trvzb-schedule",
           "room-at-target", "card", "card-boost", "card-dark"):
    Image.open(f"{work}/{pr}.png").convert("RGB").save(f"{docs}/screenshots/raw/{pr}.png", optimize=True)
Image.open(f"{work}/social.png").convert("RGB").resize((1280, 640), Image.LANCZOS).save(
    f"{docs}/logo/social-preview.png", optimize=True)
print("screenshots updated")
EOF
