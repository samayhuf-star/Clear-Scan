#!/usr/bin/env bash
# Keptly / Clear-Scan sim-qa (test-only): screenshot every onboarding screen, the
# full-screen paywall after "Get started", then the main app screens.
# Used by AI-Samay/sim-qa-runner. No EAS, signing, or ASC writes.
set -uo pipefail
: "${UDID:?}" "${BUNDLE_ID:?}" "${DERIVED_DATA:?}" "${OUT:?}"
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
mkdir -p "$OUT/maestro"
RES="$OUT/results.txt"; : > "$RES"; touch "$OUT/.start"
xcrun simctl boot "$UDID" 2>/dev/null || true
xcrun simctl bootstatus "$UDID" -b

APP="$(find "$DERIVED_DATA/Build/Products" -maxdepth 3 -path '*iphonesimulator/*.app' ! -name '*-Runner.app' ! -name '*Tests*.app' | head -n1)"
[ -n "$APP" ] || { echo "FAIL no .app" | tee -a "$RES"; exit 1; }
echo "app: $APP" | tee -a "$RES"
xcrun simctl install "$UDID" "$APP"
xcrun simctl privacy "$UDID" grant photos "$BUNDLE_ID" >/dev/null 2>&1 || true
xcrun simctl privacy "$UDID" grant camera "$BUNDLE_ID" >/dev/null 2>&1 || true

if ! command -v maestro >/dev/null 2>&1; then
  curl -Ls "https://get.maestro.mobile.dev" | bash
  export PATH="$HOME/.maestro/bin:$PATH"
fi

shot() { xcrun simctl io "$UDID" screenshot "$OUT/$1.png" >/dev/null && echo "screenshot $1" | tee -a "$RES"; }

step() {
  local name="$1" f="$OUT/maestro/$1.yaml"
  { echo "appId: $BUNDLE_ID"; echo "---"; cat; } > "$f"
  if maestro test --debug-output "$OUT/maestro/$name" "$f" > "$OUT/maestro/$name.log" 2>&1; then
    echo "PASS $name" | tee -a "$RES"
  else
    echo "FAIL $name" | tee -a "$RES"; tail -n 20 "$OUT/maestro/$name.log" || true
  fi
  sleep 1
}

step 00_launch <<'Y'
- launchApp:
    clearState: true
- extendedWaitUntil:
    visible: "Scan anything"
    timeout: 90000
Y
sleep 1; shot 01-onboarding-1

step 01_name <<'Y'
- tapOn: "What should Keptly call you?"
- inputText: "Alex"
- hideKeyboard
Y
sleep 1

# Advance 9 times with Continue, screenshot each new slide. Answer questions
# with No / a single choice so Face ID lock and notification prompts stay off.
advance() {
  local n="$1" expect="$2"
  step "0${n}_continue" <<Y
- tapOn: "Continue"
- extendedWaitUntil:
    visible: "$expect"
    timeout: 15000
Y
  sleep 1
  shot "0${n}-onboarding-$n"
}

advance 2 "Finds the dates"
advance 3 "Stays on"
advance 4 "Filed for you"

step 04b_scan_most <<'Y'
- tapOn: "Bills"
Y
advance 5 "Search inside"
advance 6 "Never miss"

step 06b_remind <<'Y'
- tapOn: "No"
Y
advance 7 "Deadlines in"
advance 8 "Totals without"
advance 9 "Share it"

step 09b_tips <<'Y'
- tapOn: "No"
Y
advance 10 "Locked with"

step 10b_lock <<'Y'
- tapOn: "No"
Y
sleep 1; shot 10-onboarding-10

# Last CTA is "Get started": marks onboarded, goes home, then pushes /paywall.
step 11_get_started <<'Y'
- tapOn: "Get started"
- extendedWaitUntil:
    visible: "Close"
    timeout: 30000
Y
sleep 2; shot paywall

step 12_close_paywall <<'Y'
- tapOn: "Close"
- extendedWaitUntil:
    visible: "Scans"
    timeout: 20000
Y
sleep 1
# Dismiss optional review promo if it appears.
step 12b_dismiss_promo <<'Y'
- runFlow:
    when:
      visible: "Dismiss"
    commands:
      - tapOn: "Dismiss"
- extendedWaitUntil:
    visible: "Scans"
    timeout: 10000
Y
sleep 1; shot main-home

step 13_totals <<'Y'
- tapOn: "Receipt totals"
- extendedWaitUntil:
    visible: "Back"
    timeout: 15000
Y
sleep 1; shot main-totals

step 14_deadlines <<'Y'
- tapOn: "Back"
- tapOn: "Deadlines"
- extendedWaitUntil:
    visible: "Deadlines"
    timeout: 15000
Y
sleep 1; shot main-deadlines

step 15_settings <<'Y'
- tapOn: "Back"
- tapOn: "Settings"
- extendedWaitUntil:
    visible: "Settings"
    timeout: 15000
Y
sleep 1; shot main-settings

{ echo "## Keptly / Clear-Scan sim-qa"; echo; echo '```'; cat "$RES"; echo '```'; } > "$OUT/summary.md"
grep -q "^FAIL 00_launch" "$RES" && exit 1
exit 0
