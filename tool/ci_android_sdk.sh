#!/bin/bash
# Installs Android SDK packages on CI, and tries again when that fails.
#
#   bash tool/ci_android_sdk.sh emulator 'system-images;android-35;google_apis;x86_64'
#
# android-emulator-runner installs the emulator and the system image itself,
# with one call of sdkmanager for each. When the image's file arrived broken,
# that call ended with "Error reading Zip content from a SeekableByteChannel"
# and the job failed before a test had run: in runs 52612369824 and
# 52776715341, 2 of the 258 shard jobs that passed or failed from 2026-12-25
# to 30. So CI runs this first. The action's own calls then find both
# packages installed and download nothing.
#
# The packages are installed in one call. A later try downloads only what
# the earlier ones did not install. In 24 passing jobs both together took 32
# to 125 seconds, so a try that has not ended after TRY_SECONDS is stopped
# and counts as failed.
#
# It ends with 0 when the packages are installed, with a warning on the run's
# page if that took more than one try, and with 1 when every try failed.
set -u

TRIES="${TRIES:-3}"
TRY_SECONDS="${TRY_SECONDS:-240}"
PAUSE_SECONDS="${PAUSE_SECONDS:-15}"

if [ $# -eq 0 ]; then
  echo "usage: ci_android_sdk.sh PACKAGE..." >&2
  exit 2
fi
if [ -z "${SDKMANAGER:-}" ]; then
  SDKMANAGER="${ANDROID_HOME:?is not set}/cmdline-tools/latest/bin/sdkmanager"
fi

for ((try = 1; try <= TRIES; try++)); do
  if [ "$try" -gt 1 ]; then
    sleep "$PAUSE_SECONDS"
  fi
  echo "Installing $* (try $try of $TRIES)"
  # yes answers the questions about licenses. Standard output is only a
  # progress bar; the reason for a failure is on standard error.
  yes 2>/dev/null |
    timeout -k 10 "$TRY_SECONDS" "$SDKMANAGER" --install "$@" --channel=0 > /dev/null
  ended=${PIPESTATUS[1]}
  if [ "$ended" -eq 0 ]; then
    if [ "$try" -gt 1 ]; then
      echo "::warning title=Android SDK download::Installing $* took $try tries. This step's log has the errors."
    fi
    exit 0
  fi
  if [ "$ended" -eq 124 ] || [ "$ended" -eq 137 ]; then
    echo "Try $try was stopped after $TRY_SECONDS seconds."
  else
    echo "Try $try failed: sdkmanager ended with $ended."
  fi
done
echo "::error title=Android SDK download::Installing $* failed $TRIES times. No test has run."
exit 1
