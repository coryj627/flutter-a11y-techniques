#!/bin/bash
# Runs one CI shard's iOS UI tests on the simulator, and runs a failed test
# once more.
#
# The classes are those of $UI/classes.txt, one a line, as
# `ci_ios_tests.py classes` lists them for shard SHARD of SHARDS. The app
# and the tests are built already, in $UI/derived, and $UI/tests.json is
# xcodebuild's list of the tests. After the run `ci_ios_tests.py check`
# reads its results: every test of the shard's classes must have run and no
# other test, and every class must have executed at least one test rather
# than skipping them all.
#
# CI's simulator now and then loses a tap
# (docs/evidence/probes/ios-lost-input/README.md) or a modifier key
# (docs/evidence/probes/ios-modifiers/README.md): XCUITest sends it and the
# app never acts on it. A full run makes about 1,000 taps, and in each of the
# eight shards that ended failed from 2026-12-20 to 29 exactly one test had
# failed. So when one test of the shard failed, and nothing else is wrong with
# the run, that test is run once more on its own, and the shard passes if it
# passes then (D33 in docs/requirements.md). An app fault as rare as the lost
# taps can pass this way, so
#   - at most one test is run again, and once: with two failed tests the
#     shard fails, and
#   - a test that passed the second time is named in a warning on the run's
#     page, with its first failure.
# xcodebuild's own -retry-tests-on-failure is not used: it runs every failed
# test again. A shard takes up to about 115 of its job's 140 minutes, so a
# real breakage could take it past them, and the number of failed tests would
# be known only afterwards.
#
# tool/ci_ios_tests.py decides whether a test is run again and whether it
# passed, and says why. Both must show in the results: xcodebuild ends with 0
# also when no test has the name it was given, and when the test was skipped.
#
# The second run has files of its own (retry.xcresult, retry.log and
# retry.json beside tests.xcresult, xcodebuild.log and results.json), as the
# first run's hold the screen recording of the failure. The step's output
# retried is set to true before the second run starts, so that the workflow
# keeps the files when the shard then passes too.
#
# Run from ios/, with UI, DESTINATION (xcodebuild's -destination), SHARD and
# SHARDS set.
set -u

: "${UI:?}" "${DESTINATION:?}" "${SHARD:?}" "${SHARDS:?}"
CHECKS=$(dirname "${BASH_SOURCE[0]}")/ci_ios_tests.py

# What xcodebuild writes holds text of the tests and the app, such as a
# failure's message with its line breaks, so a line of it could be a workflow
# command. ::stop-commands:: would make GitHub ignore the warning below, and
# ::add-mask:: could blank the test's name in it. So GitHub is told to read no
# command while xcodebuild writes, until it sees this token, which no test
# knows.
resume=$(python3 -c 'import secrets; print("ci-ios-tests-" + secrets.token_hex(16))') || exit 1

# run_tests BUNDLE LOG ARGUMENT...: runs the tests that the -only-testing
# arguments name, and returns xcodebuild's exit code, or 1 if its log could
# not be written.
run_tests() {
  local bundle=$1 log=$2 codes
  shift 2
  echo "::stop-commands::$resume"
  xcodebuild test-without-building -workspace Runner.xcworkspace -scheme Runner \
    -configuration Debug -destination "$DESTINATION" -derivedDataPath "$UI/derived" \
    -resultBundlePath "$UI/$bundle" "$@" 2>&1 | tee "$UI/$log"
  codes=("${PIPESTATUS[@]}")
  # GitHub reads a workflow command only at the start of a line, and
  # xcodebuild's last line may have no end.
  echo
  echo "::$resume::"
  if [ "${codes[1]}" -ne 0 ]; then
    echo "::error::could not write $UI/$log"
    return 1
  fi
  return "${codes[0]}"
}

# read_results BUNDLE FILE: writes the result bundle's test results as JSON.
read_results() {
  xcrun xcresulttool get test-results tests --path "$UI/$1" > "$UI/$2"
}

only=()
if [ -r "$UI/classes.txt" ]; then
  while IFS= read -r class || [ -n "$class" ]; do
    [ -z "$class" ] || only+=("-only-testing:RunnerUITests/$class")
  done < "$UI/classes.txt"
fi
# With no -only-testing xcodebuild would run every test.
if [ "${#only[@]}" -eq 0 ]; then
  echo "::error::$UI/classes.txt lists no test class, so there is nothing to run"
  exit 1
fi

run_tests tests.xcresult xcodebuild.log "${only[@]}"
ended=$?
if ! read_results tests.xcresult results.json; then
  echo "::error::could not read the test results, so nothing shows every test of this shard ran, and no test is run again"
  exit 1
fi
checked=0
python3 "$CHECKS" check "$UI/tests.json" "$UI/results.json" \
  --shard "$SHARD" --shards "$SHARDS" || checked=1
if [ "$ended" -eq 0 ] && [ "$checked" -eq 0 ]; then
  exit 0
fi

failed=$(python3 "$CHECKS" retry "$UI/tests.json" "$UI/results.json" --ended "$ended" \
  --shard "$SHARD" --shards "$SHARDS") || exit 1

if [ -n "${GITHUB_OUTPUT:-}" ] && ! echo "retried=true" >> "$GITHUB_OUTPUT"; then
  echo "::error::could not set the step's output, so $failed is not run again: its recording would be lost"
  exit 1
fi
echo "Running $failed once more, the only test of this shard that failed."
run_tests retry.xcresult retry.log "-only-testing:RunnerUITests/$failed"
ended=$?
if ! read_results retry.xcresult retry.json; then
  echo "::error::could not read the results of the second run of $failed, so nothing shows that it passed"
  exit 1
fi
python3 "$CHECKS" retried "$UI/results.json" "$UI/retry.json" "$failed" --ended "$ended"
