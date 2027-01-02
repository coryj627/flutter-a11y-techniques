#!/bin/bash
# Runs the Android instrumented tests on CI and watches them.
#
# The test classes run in batches of BATCH_CLASSES, one Gradle run each, so
# that each batch has a test process of its own. In one process that runs
# every test, each example a test opens leaves graphics memory behind in the
# emulator (about 55 MB each); near test 90 the runner ran out of memory and
# froze, and the job sat silent until GitHub's time limit. The memory is
# given back when the test process ends.
#
# Given back to the emulator, not to the runner: the emulator's own size on
# the runner stays near the largest any one test process has needed, and
# the next process reuses that room. With four classes a batch, the batch
# that held I04 and I08 took the emulator from about 7.4 GB to as much as
# 11.4 GB, and in 8 of 49 runs from 2026-11-21 to 23 the runner went below
# MIN_AVAILABLE_MB and the run was stopped: 7 in that batch, one in a later
# batch with the emulator still at 11.2 GB. Which batch a class falls in
# moves as classes are added. So each class runs in a test process of its
# own (BATCH_CLASSES=1). A Gradle run adds 8 to 22 seconds between one
# class's last test and the next one's first (run 45133024276).
#
# Gradle runs in the background, and every 10 seconds this script checks that
#   - a test has started or finished in the last STALL_SECONDS (from the
#     test runner's own log on the device, not Gradle's progress line),
#   - the run has not gone on longer than LIMIT_SECONDS,
#   - the runner has at least MIN_AVAILABLE_MB of memory available, and
#   - the emulator is still running.
# If a check fails it prints why, saves the state of the runner, the
# emulator and the test process to DIAG_DIR, stops Gradle, and fails. It
# also keeps a record of the runner's memory and the emulator's log for
# every run, so a passing run can be compared with a failing one.
#
# The classes to run are every Kotlin file in the test folder that has a
# @Test anywhere in it, a comment included: a file wrongly taken for a test
# fails the run, where a test file wrongly passed over would not be noticed.
#
# After the batches, one more Gradle run (the sweep) asks the test runner
# for every test that is in none of those classes, of any shard. It should
# find none. If it runs any, or never reaches the test runner, the script
# fails: the list above missed a class, and this is the test runner's own
# word for it, whatever the file looked like. The script fails if it finds
# no such file, if such a file does not declare a class of its own name, or
# if, at the end, the test runner's log does not show at least one finished
# test for every one of this shard's classes.
#
# The test runner's log comes from `adb logcat` readers in the background,
# and a reader can stop on its own: in one run both had stopped before
# writing a line, with the emulator still attached, and a run in which
# every test passed failed for want of their lines. So the script checks
# the readers every POLL_SECONDS and after every Gradle run, says when one
# has stopped, and starts it again from the time of the last line it wrote
# (logcat -T), leaving out the lines it already has. The device's log is
# cleared at the start, and the script fails before running anything
# unless it then holds no test runner line, so it holds only this run. The
# sweep's lines are told from the batches' by the device's own time: those
# from a line the script writes to the device's log as the sweep starts,
# wherever they end up in the reader's log. When a Gradle run ends and the
# reader has no test runner line for it, or the reader was restarted,
# before judging the sweep, and before calling a run stalled or a class not
# run, the script adds every test runner line the device still holds that
# the reader's log lacks (logcat -d). Lines are only ever added from the
# device's own log, so a line the reader lost can make a run fail, never
# pass. The device's log drops its oldest lines when it is full, so a read
# of it counts as whole only if it still has the line the script wrote to
# it at the start of the run, or at the sweep's start: a sweep or a missing
# class that only a whole read could clear fails without one, and says so.
#
# The classes are split into SHARDS shards, and this run takes shard SHARD
# (counted from 1; by default shard 1 of 1, every class). CI runs each
# shard as a job of its own on an emulator of its own, because one job no
# longer fits: with 46 classes the run of branch v03-dark-light-themes
# (run 47411711008, attempt 3) was stopped at the old limit of 90 minutes
# two classes from the end, though none had failed. The classes are dealt
# out in turn in name order: class i (from 0) goes to shard i mod SHARDS + 1.
# So the shards differ in size by at most one class, and a new class moves
# only the classes after it in name order to the next shard. Each class is
# in exactly one shard, and together the shards hold the whole list; the
# script's tests check that for several numbers of shards and classes. The
# sweep below uses the whole list, not this shard's, in every shard: so
# every shard shows that no test is outside the whole list, and the whole
# list is split with none left out and none twice.
#
# A class that fails because the app's window had no input focus is run
# once more on a restarted emulator. On CI's emulator a window sometimes
# never gets input focus: the system drops every key press and tap from
# then on, and the state lasts until the emulator restarts; every class
# after it that used the keyboard or a tap failed (run 47847660274, shard
# 2). TechniqueTest fails such a test at once with NO_WINDOW_FOCUS at the
# start of its message. When every failed test of a batch failed that way,
# the script first takes every test runner line the device still holds
# (the restart clears the device's log, so this must cover the whole run
# so far, or the emulator is not restarted), then restarts the emulator
# with `adb reboot`, waits for it to finish starting (its boot id has
# changed and it says it has finished booting), marks the run's start
# again in its new log, and runs the batch again. The batch passes if
# that second run passes. A batch that also failed in another way is not
# run again. At most MAX_RESTARTS restarts a run; a batch is run again at
# most once.
#
# Run from android/, as the emulator runner action does. Arguments are
# passed to Gradle. Every batch runs even if an earlier one failed; the
# script fails if any did. With --list as the only argument it prints the
# classes this shard would run, one per line, and runs nothing.
set -u

DIAG_DIR=${DIAG_DIR:-$PWD/../build/android-diagnostics}
STALL_SECONDS=${STALL_SECONDS:-300}
# Before a batch's first test starts Gradle compiles and installs; allow longer.
FIRST_TEST_SECONDS=${FIRST_TEST_SECONDS:-600}
# With 22 test classes a run with no failure took 23 minutes on the hosted
# runner (run 44599240554). With 23, and two batches that failed, a run was
# stopped at the old limit of 30 minutes with two batches still to go
# (run 44578213569, attempt 3). Every technique adds a class. With 29
# classes a run with no failure took 46 minutes with the build and the
# emulator's start (run 44963677359), and with 30, and one batch that
# failed, a run was stopped at the limit of 50 minutes (run 44974865777,
# attempt 2). The limit was then raised to 90 minutes. With 46 classes a
# run with no failure took 87 minutes (run 47450710055), and on branch
# v03-dark-light-themes (run 47411711008, attempt 3) a run with 46 classes,
# none of them failing, took 90 minutes for its first 44 (123 seconds a
# class; I08 alone took 7 minutes) and was stopped there. So the classes
# are now split into shards (above). Dealt into three shards, the 46
# classes of the first run add up to 35, 28 and 24 minutes, and the 44 of
# the second to 37, 30 and 24. So with more than one shard the limit is 60
# minutes: room in the slowest shard for about ten more classes at the
# slower run's rate. When a shard comes near it, add a shard in the
# workflow rather than raising it: with 67 classes shard 1 of 3 took 59
# minutes (run 51123373043) and was stopped at the limit in two other runs,
# so there were four, in which that run's classes add up to 34, 36, 44 and
# 36 minutes. The workflow sets the number of shards now, and says why it was
# raised since. With one shard, which runs every class, the limit stays 90
# minutes. The default is chosen once SHARDS is known, below;
# a LIMIT_SECONDS that is set is used as it is.
LIMIT_SECONDS=${LIMIT_SECONDS:-}
MIN_AVAILABLE_MB=${MIN_AVAILABLE_MB:-600}
BATCH_CLASSES=${BATCH_CLASSES:-1}
MAX_RESTARTS=${MAX_RESTARTS:-2}
BOOT_SECONDS=${BOOT_SECONDS:-300}
POLL_SECONDS=${POLL_SECONDS:-10}
SETTLE_SECONDS=${SETTLE_SECONDS:-5}
PKG=dev.fluttera11y.flutter_a11y_techniques
TEST_DIR=${TEST_DIR:-app/src/androidTest/kotlin/dev/fluttera11y/flutter_a11y_techniques}
REPORTS=$PWD/../build/app/reports/androidTests

# Every class with a test in it, in name order, in CLASSES. Fails if the
# folder cannot be read, has no tests, or has a file with a @Test that does
# not declare a class named after the file.
find_classes() {
  local files file name
  CLASSES=()
  if [ ! -d "$TEST_DIR" ]; then
    echo "ci_android_tests: no test folder at $TEST_DIR" >&2
    return 1
  fi
  files=$(grep -lE '@Test\b' "$TEST_DIR"/*.kt 2>/dev/null | sort)
  if [ -z "$files" ]; then
    echo "ci_android_tests: no file in $TEST_DIR has a @Test" >&2
    return 1
  fi
  while IFS= read -r file; do
    name=$(basename "$file" .kt)
    if ! grep -qE "^[[:space:]]*([a-z]+[[:space:]]+)*class[[:space:]]+$name\b" "$file"; then
      echo "ci_android_tests: $file has a @Test but no class named $name" >&2
      return 1
    fi
    CLASSES+=("$name")
  done <<EOF_FILES
$files
EOF_FILES
}

# This run's shard. An empty value is refused, not taken for the default.
SHARD=${SHARD-1}
SHARDS=${SHARDS-1}
if ! [[ "$SHARD" =~ ^[1-9][0-9]{0,2}$ && "$SHARDS" =~ ^[1-9][0-9]{0,2}$ ]] \
  || [ "$SHARD" -gt "$SHARDS" ]; then
  echo "ci_android_tests: SHARD and SHARDS must be whole numbers from 1 to 999, with SHARD at most SHARDS (SHARD='$SHARD', SHARDS='$SHARDS')" >&2
  exit 1
fi
# The time limit (see LIMIT_SECONDS above): 90 minutes for every class in
# one run, 60 for a shard of several.
if [ -z "$LIMIT_SECONDS" ]; then
  if [ "$SHARDS" -eq 1 ]; then LIMIT_SECONDS=5400; else LIMIT_SECONDS=3600; fi
fi

# The classes of this shard, in CLASSES, from every class, in ALL_CLASSES:
# class i (from 0) of the name-ordered list is in shard i mod SHARDS + 1.
# Fails if this shard has no class.
pick_shard() {
  local i
  ALL_CLASSES=("${CLASSES[@]}")
  CLASSES=()
  for ((i = SHARD - 1; i < ${#ALL_CLASSES[@]}; i += SHARDS)); do
    CLASSES+=("${ALL_CLASSES[i]}")
  done
  if [ "${#CLASSES[@]}" -eq 0 ]; then
    echo "ci_android_tests: shard $SHARD of $SHARDS has no class: there are only ${#ALL_CLASSES[@]} test classes" >&2
    return 1
  fi
}

find_classes || exit 1
pick_shard || exit 1
# CI names each shard's artifacts after it: android-diagnostics-2.
ARTIFACT_SUFFIX=""
[ "$SHARDS" -gt 1 ] && ARTIFACT_SUFFIX="-$SHARD"
if [ "${1:-}" = --list ]; then
  printf '%s\n' "${CLASSES[@]}"
  exit 0
fi

mkdir -p "$DIAG_DIR"
HOST_LOG=$DIAG_DIR/host-memory.log
TESTS_LOG=$DIAG_DIR/test-runner.log

say() { echo "WATCHDOG $(date -u +%H:%M:%S) $*"; }

# One line about the runner: memory available, swap used, memory pressure,
# load, the emulator's and all Java processes' resident size, disk.
host_line() {
  local avail swap_total swap_free psi load qemu java disk
  avail=$(awk '/^MemAvailable:/ {print int($2/1024)}' /proc/meminfo)
  swap_total=$(awk '/^SwapTotal:/ {print int($2/1024)}' /proc/meminfo)
  swap_free=$(awk '/^SwapFree:/ {print int($2/1024)}' /proc/meminfo)
  psi=$(awk '/^some/ {print $2}' /proc/pressure/memory 2>/dev/null)
  load=$(cut -d' ' -f1 /proc/loadavg)
  qemu=$(ps -eo rss=,comm= | awk '$2 ~ /^qemu-system/ {s+=$1} END {print int(s/1024)}')
  java=$(ps -eo rss=,comm= | awk '$2 == "java" {s+=$1} END {print int(s/1024)}')
  disk=$(df -m --output=avail / | tail -1 | tr -d ' ')
  echo "avail=${avail}MB swap_used=$((swap_total - swap_free))/${swap_total}MB mem_pressure_${psi:-none} load=$load emulator_rss=${qemu}MB java_rss=${java}MB disk_free=${disk}MB"
}

available_mb() { awk '/^MemAvailable:/ {print int($2/1024)}' /proc/meminfo; }

# The state of the runner and the emulator, in DIAG_DIR/<name>. Each command
# has its own time limit, since adb itself may be what is stuck. With
# "full", also the test process's thread stacks and a bugreport, which
# restart adb as root and take a few minutes; only for a run that is stuck.
dump_state() {
  local d=$DIAG_DIR/$1 depth=${2:-light}
  mkdir -p "$d"
  say "saving the state of the runner and the emulator to $d"
  {
    date -u; uptime; free -m; swapon --show; cat /proc/pressure/memory /proc/pressure/cpu /proc/pressure/io
    echo; df -h; echo; cat /proc/meminfo
  } > "$d/host.txt" 2>&1
  ps aux --sort=-rss > "$d/host-ps.txt" 2>&1
  timeout 20 sudo dmesg -T > "$d/host-dmesg.txt" 2>&1
  for avd in ~/.android/avd/*.avd; do
    [ -f "$avd/config.ini" ] && cp "$avd/config.ini" "$d/emulator-config-$(basename "$avd" .avd).ini"
  done
  find /tmp ~/.android -name '*.dmp' -newer "$DIAG_DIR/host-info.txt" -exec ls -l {} + > "$d/emulator-crash-dumps.txt" 2>&1
  timeout 20 adb devices -l > "$d/adb-devices.txt" 2>&1
  if ! timeout 20 adb shell true > /dev/null 2>&1; then
    say "the emulator does not answer; saved the runner's state only"
    return
  fi
  local t=40
  timeout $t adb shell uptime > "$d/device-uptime.txt" 2>&1
  timeout $t adb shell dumpsys activity activities > "$d/device-activities.txt" 2>&1
  timeout $t adb shell dumpsys window windows > "$d/device-windows.txt" 2>&1
  timeout $t adb shell dumpsys meminfo > "$d/device-meminfo.txt" 2>&1
  timeout $t adb exec-out screencap -p > "$d/device-screen.png" 2>/dev/null
  timeout $t adb logcat -d -b crash > "$d/device-crash-log.txt" 2>&1
  if [ "$depth" = full ]; then
    for pid in $(pgrep -x java); do
      timeout 30 "${JAVA_HOME:+$JAVA_HOME/bin/}jcmd" "$pid" Thread.print > "$d/host-java-$pid.txt" 2>&1
    done
    timeout $t adb shell dumpsys activity processes > "$d/device-processes.txt" 2>&1
    timeout $t adb shell dumpsys meminfo $PKG > "$d/device-meminfo-app.txt" 2>&1
    timeout $t adb shell ps -A -T > "$d/device-threads.txt" 2>&1
    timeout $t adb shell top -b -n 1 > "$d/device-top.txt" 2>&1
    # Thread stacks of the app, which is also the test process. Taking them
    # needs root, and restarting adb as root ends the test run's connection,
    # so this comes after everything that does not.
    timeout $t adb root > "$d/device-app-stacks.txt" 2>&1
    sleep 3
    timeout $t adb wait-for-device
    local pid
    pid=$(timeout $t adb shell pidof $PKG | tr -d '\r')
    echo "app pid: ${pid:-none}" >> "$d/device-app-stacks.txt"
    for p in $pid; do
      timeout $t adb shell debuggerd -j "$p" >> "$d/device-app-stacks.txt" 2>&1
      timeout $t adb shell debuggerd "$p" > "$d/device-app-native-stacks-$p.txt" 2>&1
    done
    timeout $t adb shell 'ls -l /data/anr /data/tombstones' > "$d/device-anr-list.txt" 2>&1
    timeout 300 adb bugreport "$d/device-bugreport.zip" > "$d/device-bugreport.txt" 2>&1
  fi
  say "state saved"
}

stop_gradle() {
  pkill -TERM -P "$GRADLE_PID" 2>/dev/null
  kill -TERM "$GRADLE_PID" 2>/dev/null
  sleep 5
  # The test run itself is in Gradle's daemon and its test platform
  # processes; stop them so the step ends.
  timeout 30 ./gradlew --stop > /dev/null 2>&1
  pkill -KILL -f 'com.android.tools.utp' 2>/dev/null
}

# The two readers of the device's log: "full", the whole log, kept for
# diagnosis, and "tests", the test runner's lines, which every check is
# made from. Each has a file it appends to, the logcat filter, what to call
# it, the file adb's own messages go to, and, once started, its process,
# the time it last started from and its restart count.
full_file=$DIAG_DIR/logcat.txt full_filter="" full_what="the device's log"
full_err=$DIAG_DIR/logcat-adb.txt full_pid="" full_since="" full_errpos=0 full_restarts=0
tests_file=$TESTS_LOG tests_filter="-s TestRunner:I" tests_what="the test runner's log"
tests_err=$DIAG_DIR/test-runner-adb.txt tests_pid="" tests_since="" tests_errpos=0 tests_restarts=0
# The tests reader's restart count when its log was last checked against
# the device's; how many such checks, the lines they added, and how many
# could not read the device's log.
TESTS_SYNCED=0 RESYNCS=0 RECOVERED=0 RESYNC_FAILED=0
# How many reads of the device's log no longer went back to the line they
# had to cover, and what tells this run's marker lines from any other's.
TRUNCATED=0
RUN_ID="$$_$(date +%s)"

# Prints the lines of standard input, except that each line of file $1
# leaves out one line equal to it.
drop_held() {
  awk -v f="$1" 'BEGIN { while ((getline l < f) > 0) held[l]++ }
    held[$0] > 0 { held[$0]--; next } { print }'
}

# The latest logcat time near the end of file $1, as -T takes it, or nothing.
last_time() {
  tail -n 2000 "$1" 2>/dev/null | awk '
    /^[0-9][0-9]-[0-9][0-9] [0-9][0-9]:[0-9][0-9]:[0-9][0-9][.][0-9][0-9][0-9]/ {
      t = substr($0, 1, 18); if (t > max) max = t }
    END { print max }'
}

# Copies standard input, a log logcat gives from time $2 on, to standard
# output as it comes, except that each line of file $1, the lines of time
# $2 already written, leaves out one line equal to it, and a line of an
# earlier time, which logcat should not give, is left out. Only lines of
# time $2 can be held, so once a later line comes the rest is copied as it
# is. (Line by line in the shell: awk would hold lines back until its
# buffer filled.)
skip_repeated() {
  local since=$2 line i n=0 found
  local held=()
  while IFS= read -r line; do held[n]=$line; n=$((n + 1)); done < "$1"
  while [ "$n" -gt 0 ] && IFS= read -r line; do
    case $line in
      [0-9][0-9]-[0-9][0-9]\ *) [[ "${line:0:18}" < "$since" ]] && continue ;;
    esac
    found=""
    for i in "${!held[@]}"; do
      if [ "${held[i]}" = "$line" ]; then
        unset "held[i]"
        n=$((n - 1))
        found=1
        break
      fi
    done
    [ -n "$found" ] || printf '%s\n' "$line"
    [[ "${line:0:18}" > "$since" ]] && break
  done
  exec cat
}

# Starts reader $1. With lines in its file it starts from the time of the
# latest, which logcat gives again, and leaves out the lines of that time
# the file already has; otherwise from the start of the device's log.
start_reader() {
  local name=$1 file filter err since pos
  eval "file=\$${name}_file filter=\$${name}_filter err=\$${name}_err"
  : >> "$err"
  pos=$(wc -l < "$err")
  since=$(last_time "$file")
  if [ -z "$since" ]; then
    adb logcat -v threadtime $filter >> "$file" 2>> "$err" &
  else
    tail -n 2000 "$file" | awk -v s="$since" 'substr($0, 1, 18) == s' > "$file.seam"
    ( adb logcat -v threadtime -T "$since" $filter \
      | skip_repeated "$file.seam" "$since" >> "$file" ) 2>> "$err" &
  fi
  eval "${name}_pid=\$! ${name}_since=\$since ${name}_errpos=\$((\${pos:-0} + 0))"
}

stop_reader() {
  local pid
  eval "pid=\$${1}_pid"
  [ -n "$pid" ] || return 0
  pkill -TERM -P "$pid" 2>/dev/null
  kill -TERM "$pid" 2>/dev/null
  wait "$pid" 2>/dev/null
  eval "${1}_pid=\"\""
}

# If reader $1 has stopped, says so and starts it again.
check_reader() {
  local name=$1 pid err what pos code=unknown said since count from
  eval "pid=\$${name}_pid err=\$${name}_err what=\$${name}_what pos=\$${name}_errpos"
  if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null; then return 0; fi
  if [ -n "$pid" ]; then wait "$pid" 2>/dev/null; code=$?; fi
  said=$(tail -n "+$((pos + 1))" "$err" 2>/dev/null | tr -s '\r\n' '  ' | cut -c 1-300)
  eval "${name}_restarts=\$((${name}_restarts + 1)) count=\$${name}_restarts"
  start_reader "$name"
  eval "since=\$${name}_since"
  from="the start of the device's log"
  [ -n "$since" ] && from="$since, leaving out the lines it already has"
  say "the reader of $what stopped (exit code $code${said:+; adb said: $said}); restart $count, from $from"
}

check_readers() { check_reader full; check_reader tests; }

# The text of this run's marker line $1 (run_start or sweep), and what to
# call the point it marks.
marker_text() { echo "ci_android_tests_$1_$RUN_ID"; }
marker_what() {
  case $1 in
    run_start) echo "the start of the run" ;;
    *) echo "the sweep's start" ;;
  esac
}

# Adds to the test runner's log every test runner line the device still
# holds that the log lacks. The reader is stopped meanwhile, so that no
# line is written twice, and started again after. The device's log held no
# test runner line at the start, so all of them are this run's.
#
# A device's log that can be read need not be whole: its oldest lines are
# dropped when it is full. So the marker lines go in the same read, and
# the read covers the run from marker $1 on (run_start if not given) only
# if it still has that marker. Marker lines never go into the test
# runner's log. Returns 0 if the read covers it, 2 if the device's log was
# read but no longer goes back that far (the lines it has are still
# added), and 1 if it could not be read.
resync_tests_log() {
  local mark=${1:-run_start} dump=$DIAG_DIR/test-runner-device.txt added status=1
  RESYNCS=$((RESYNCS + 1))
  # A reader that has stopped is reported, not just started again below.
  check_reader tests
  stop_reader tests
  timeout 30 adb wait-for-device > /dev/null 2>&1
  if timeout 60 adb logcat -d -v threadtime -s TestRunner:I CiBoundary:I > "$dump" 2>> "$tests_err"; then
    grep -vF " CiBoundary: " "$dump" | drop_held "$TESTS_LOG" > "$dump.new"
    added=$(grep -cF "TestRunner: " "$dump.new")
    cat "$dump.new" >> "$TESTS_LOG"
    RECOVERED=$((RECOVERED + added))
    # Only a read can stand for the restarts before it: one that failed
    # leaves them to be checked again.
    TESTS_SYNCED=$tests_restarts
    say "took from the device's log $added test runner lines the reader had not written"
    if grep -qF "CiBoundary: $(marker_text "$mark")" "$dump"; then
      status=0
    else
      status=2
      TRUNCATED=$((TRUNCATED + 1))
      say "the device's log no longer goes back to $(marker_what "$mark"): its oldest lines have been dropped, so a line the reader missed may be gone from it too"
    fi
  else
    RESYNC_FAILED=$((RESYNC_FAILED + 1))
    say "could not read the device's log, so any test runner line the reader missed is still missing"
  fi
  start_reader tests
  return "$status"
}

# The lines of the test runner's log from device time $1 on, in the order
# the log has them. A line taken from the device's log late is still
# classed by the time the device gave it, not by where it was written.
lines_from() { awk -v s="$1" 'substr($0, 1, 18) >= s' "$TESTS_LOG"; }

# Whether the test runner's log has a test runner line for a run: one
# after its line $1, or, with a device time $2, one from that time on.
run_has_line() {
  if [ -n "${2:-}" ]; then
    lines_from "$2" | grep -qF "TestRunner: "
  else
    tail -n "+$(($1 + 1))" "$TESTS_LOG" | grep -qF "TestRunner: "
  fi
}

# Writes a line that no other run has to the device's log and prints the
# time the device gave it, as logcat shows it, or prints nothing and fails
# if it cannot be done or seen. The device's own time marks where a run
# begins, wherever a line ends up in the reader's log.
mark_device() {
  local text try line
  text=$(marker_text "$1")
  for try in 1 2 3; do
    if timeout 30 adb shell log -t CiBoundary -p i "$text" > /dev/null 2>&1; then
      line=$(timeout 60 adb logcat -d -v threadtime -s CiBoundary:I 2>> "$tests_err" \
        | grep -F "CiBoundary: $text" | head -n 1)
      case $line in
        [0-9][0-9]-[0-9][0-9]\ [0-9][0-9]:[0-9][0-9]:[0-9][0-9].[0-9][0-9][0-9]*)
          echo "${line:0:18}"
          return 0 ;;
      esac
    fi
    say "could not mark $(marker_what "$1") in the device's log (try $try of 3)" >&2
    sleep "$POLL_SECONDS"
  done
  return 1
}

# After the Gradle run $1, which exited with $2 and began when the test
# runner's log had $3 lines, or, with $4, at that device time: makes sure
# the log holds the run's lines before the run is judged.
after_run() {
  local label=$1 rc=$2 before=$3 from=${4:-} tries
  # Up to SETTLE_SECONDS for the reader to write the run's first line.
  tries=$(awk -v s="$SETTLE_SECONDS" 'BEGIN { print int(s * 5) }')
  check_readers
  while ! run_has_line "$before" "$from" && [ "$tries" -gt 0 ]; do
    sleep 0.2
    tries=$((tries - 1))
    check_readers
  done
  if ! run_has_line "$before" "$from"; then
    if [ "$rc" -eq 0 ]; then
      say "reader fault: Gradle passed $label, but the reader wrote no test runner line for it; taking them from the device's log"
    else
      say "the reader wrote no test runner line for $label (Gradle exit code $rc); looking for them in the device's log"
    fi
    resync_tests_log
  elif [ "$tests_restarts" -ne "$TESTS_SYNCED" ]; then
    say "the reader of the test runner's log was restarted; taking any line it missed from the device's log"
    resync_tests_log
  fi
}

# How the readers did, for the failure messages: nothing if all was well.
reader_note() {
  [ "$tests_restarts" -eq 0 ] && [ "$RESYNC_FAILED" -eq 0 ] && [ "$TRUNCATED" -eq 0 ] && return
  echo " (restarts of the test runner's log reader: $tests_restarts; checks that could not use the device's log: $RESYNC_FAILED; reads of it that no longer went back far enough: $TRUNCATED; so lines may be missing)"
}

cleanup() {
  stop_reader full
  stop_reader tests
  rm -f "$full_file.seam" "$tests_file.seam"
  gzip -f "$full_file" 2>/dev/null
  say "lowest memory available during the run: ${MIN_SEEN}MB"
  [ "${RESTARTS:-0}" -gt 0 ] && say "the emulator was restarted $RESTARTS times for a window with no input focus"
  say "log readers: restarts of the test runner's log reader: $tests_restarts, of the whole log's: $full_restarts; checks against the device's log: $RESYNCS, which added $RECOVERED test runner lines; checks that could not use it: $RESYNC_FAILED; reads that no longer went back far enough: $TRUNCATED"
}

progress_lines() {
  local n
  n=$(grep -cE 'TestRunner: (started|finished):' "$TESTS_LOG" 2>/dev/null)
  echo "${n:-0}"
}

# Called by run_batch, whose last_lines, last_progress and now it uses,
# when no test has started or finished in the reader's log for too long: a
# reader that runs but writes nothing looks like that too. Whether the
# device's log shows progress the reader did not write.
reader_missed_progress() {
  local lines
  say "no test has started or finished in the reader's log for $((now - last_progress)) seconds; checking the device's log"
  resync_tests_log
  lines=$(progress_lines)
  [ "$lines" -ne "$last_lines" ] || return 1
  say "reader fault: the device's log has tests the reader did not write; carrying on"
  last_lines=$lines
  last_progress=$now
}

# Runs Gradle with one test runner argument, such as class=A,B, and watches
# it. Returns Gradle's exit code; if a check fails, saves the state and ends
# the script.
run_batch() {
  local filter=$1 reason="" now line avail lines window base last_lines last_progress
  ./gradlew app:connectedDebugAndroidTest \
    "-Pandroid.testInstrumentationRunnerArguments.$filter" "${GRADLE_ARGS[@]}" &
  GRADLE_PID=$!
  base=$(progress_lines)
  last_lines=$base
  last_progress=$(date +%s)
  while kill -0 "$GRADLE_PID" 2>/dev/null; do
    sleep "$POLL_SECONDS"
    # Gradle may have finished during the sleep: then its own result
    # stands, and no check below may fail a batch that is already over.
    kill -0 "$GRADLE_PID" 2>/dev/null || break
    now=$(date +%s)
    line=$(host_line)
    echo "$(date -u +%H:%M:%S) $line" >> "$HOST_LOG"
    avail=$(available_mb)
    [ "$avail" -lt "$MIN_SEEN" ] && MIN_SEEN=$avail
    if [ $((now - LAST_PRINT)) -ge 60 ]; then
      say "$line"
      LAST_PRINT=$now
    fi

    check_readers
    lines=$(progress_lines)
    if [ "$lines" -ne "$last_lines" ]; then
      last_lines=$lines
      last_progress=$now
    fi
    window=$STALL_SECONDS
    [ "$lines" -eq "$base" ] && window=$FIRST_TEST_SECONDS

    if ! pgrep -f qemu-system > /dev/null; then
      reason="the emulator has exited"
    elif [ "$avail" -lt "$MIN_AVAILABLE_MB" ]; then
      reason="the runner has only ${avail}MB of memory available (limit ${MIN_AVAILABLE_MB}MB)"
    elif [ $((now - last_progress)) -ge "$window" ] && ! reader_missed_progress; then
      reason="no test has started or finished for $((now - last_progress)) seconds"
    elif [ $((now - START)) -ge "$LIMIT_SECONDS" ]; then
      reason="the tests have run for $((now - START)) seconds (limit $LIMIT_SECONDS)"
    fi
    if [ -n "$reason" ] && kill -0 "$GRADLE_PID" 2>/dev/null; then
      say "STOPPING THE TESTS: $reason"
      say "the last lines of the test runner's log:"
      tail -6 "$TESTS_LOG"
      say "$(host_line)"
      dump_state stuck full
      stop_gradle
      cleanup
      say "failed: $reason. The state is in the android-diagnostics$ARTIFACT_SUFFIX artifact."
      exit 1
    fi
  done
  wait "$GRADLE_PID"
}

{
  echo "runner: $(nproc) processors, kernel $(uname -r)"
  free -m; swapon --show; df -h /
} > "$DIAG_DIR/host-info.txt" 2>&1
say "runner: $(nproc) processors, $(awk '/^MemTotal:/ {print int($2/1024)}' /proc/meminfo)MB memory, $(awk '/^SwapTotal:/ {print int($2/1024)}' /proc/meminfo)MB swap"
say "$(host_line)"

# Wait for the device first: a reader started while it is away stops.
timeout 120 adb wait-for-device || say "the emulator is not attached to adb after 120 seconds"
# No "isn't responding" or "has stopped" dialogs. On a slow runner a system
# app can stop answering while the emulator starts ("Pixel Launcher isn't
# responding"), and its dialog stays over the app, so no example opens and
# every test after it fails. A test still fails if the app itself stops.
timeout 30 adb shell settings put global hide_error_dialogs 1 > /dev/null 2>&1 \
  || say "could not turn off the system's error dialogs; one can cover the app"
# The setting stops later dialogs and leaves one that is already up, so
# that one is closed here: the system's error dialogs close themselves
# when told to close system dialogs. Its window is titled "Application Not
# Responding: <package>" or "Application Error: <package>".
error_dialog() {
  timeout 30 adb shell dumpsys window windows 2> /dev/null \
    | grep -m 1 -oE 'Application (Not Responding|Error): [A-Za-z0-9._]+'
}
close_error_dialogs() {
  local try dialog
  for try in 1 2 3; do
    dialog=$(error_dialog) || break
    say "closing a system dialog that is over the screen: $dialog (try $try of 3)"
    timeout 30 adb shell am broadcast -a android.intent.action.CLOSE_SYSTEM_DIALOGS > /dev/null 2>&1
    sleep "$POLL_SECONDS"
  done
  if dialog=$(error_dialog); then
    say "a system dialog is still over the screen and the examples may not open: $dialog"
  fi
}
close_error_dialogs
# A larger log on the device, so that it still holds the whole run when a
# reader is restarted or a line is missing. Not every image allows it.
timeout 30 adb logcat -G 16M > /dev/null 2>&1 || say "could not enlarge the device's log; it keeps its own size"
# The device's log must hold no test runner line from before this run:
# one from an earlier run could pass a class this run never ran. logcat -c
# can report a failure for a log it cannot clear and still clear this one,
# so the log itself is looked at.
cleared=0
for try in 1 2 3; do
  timeout 30 adb logcat -c || say "adb logcat -c failed (try $try of 3)"
  if timeout 60 adb logcat -d -v threadtime -s TestRunner:I > "$DIAG_DIR/test-runner-at-start.txt" 2>> "$tests_err"; then
    if ! grep -qF "TestRunner: " "$DIAG_DIR/test-runner-at-start.txt"; then
      cleared=1
      break
    fi
    say "the device's log still holds test runner lines from before this run (try $try of 3)"
  else
    say "could not read the device's log to see that it was cleared (try $try of 3)"
  fi
  [ "$try" -lt 3 ] && sleep "$POLL_SECONDS"
done
if [ "$cleared" -ne 1 ]; then
  say "failed: the device's log could not be cleared of test runner lines from before this run, which could pass a class this run did not run. No test was run; the lines are in test-runner-at-start.txt in the android-diagnostics$ARTIFACT_SUFFIX artifact."
  exit 1
fi
# The line every later read of the device's log must still have to count
# as whole.
if ! mark_device run_start > /dev/null; then
  say "failed: could not mark the start of the run in the device's log, so no read of it could show that it still holds the whole run. No test was run."
  exit 1
fi
: > "$full_file"
: > "$TESTS_LOG"
start_reader full
start_reader tests

# Whether the test runner's lines on standard input, those of one Gradle
# run in the order the device logged them, show that it failed only
# because the app's window had no input focus: at least one failed test,
# every failed test's exception starts with NO_WINDOW_FOCUS (see
# TechniqueTest), and the run's own count of failed tests is that number,
# so no failure is left out. A run that failed in any other way as well,
# or that never logged its finish, is not run again: a second run that
# passed would hide that failure.
only_focus_failures() {
  awk '
    / TestRunner: failed: / { failed++; next }
    / TestRunner: ----- begin exception -----/ { first = 1; next }
    first && / TestRunner: / { if (index($0, "NO_WINDOW_FOCUS")) focus++; first = 0; next }
    / TestRunner: run finished: / {
      runs++
      if (match($0, /, [0-9]+ failed/)) counted += substr($0, RSTART + 2, RLENGTH - 9) + 0
    }
    END { exit !(failed > 0 && focus == failed && runs == 1 && counted == failed) }'
}

# Whether the Gradle run whose lines start after line $1 of the test
# runner's log, and which ran the classes after it, failed only because
# the app's window had no input focus. The reader's log is looked at first.
# A reader can leave a line out, and a line taken from the device's log
# later is added at the end, out of order, after lines of other runs it
# also missed; so if that log does not show it, the run's lines are read
# from the device's log itself, in the device's order: those of the test
# process that last logged a test of one of the run's classes. Each class
# is in one batch, so that process is this run's. A run that cannot be
# shown to qualify is not run again.
lost_window_focus() {
  local from=$1 dump pid c
  shift
  tail -n "+$((from + 1))" "$TESTS_LOG" | only_focus_failures && return 0
  dump=$(timeout 60 adb logcat -d -v threadtime -s TestRunner:I 2>> "$tests_err") || return 1
  for c in "$@"; do
    pid=$(echo "$dump" | grep -F "($PKG.$c)" | awk '{ p = $3 } END { print p }')
    [ -n "$pid" ] && break
  done
  [ -n "$pid" ] || return 1
  echo "$dump" | awk -v p="$pid" '$3 == p' | only_focus_failures
}

# Whether the Gradle run whose lines start after line $1 of the test
# runner's log ran each of the classes after it and passed, by the test
# runner's own word: one run that finished with at least one test and none
# failed, and a finished test of each class. Gradle's exit code alone does
# not show it: Gradle has passed runs with no test in them, and the lines
# of an earlier run of the same classes are in the log too.
ran_clean() {
  local from=$1 lines c
  shift
  lines=$(tail -n "+$((from + 1))" "$TESTS_LOG")
  [ "$(echo "$lines" | grep -cF "TestRunner: run finished: ")" -eq 1 ] || return 1
  echo "$lines" | grep -qE "TestRunner: run finished: [1-9][0-9]* tests, 0 failed," || return 1
  for c in "$@"; do
    echo "$lines" | grep -F "TestRunner: finished: " | grep -qF "($PKG.$c)" || return 1
  done
}

# The emulator's boot id, or nothing if it cannot be read.
boot_id() {
  timeout 30 adb shell cat /proc/sys/kernel/random/boot_id 2> /dev/null | tr -d '\r\n '
}

restart_emulator() {
  local deadline booted old_boot boot
  # The kernel's boot id changes with each start. Without it a restart
  # that never happened, or has not happened yet, looks like one that has
  # finished: sys.boot_completed is 1 on the emulator that is still up.
  old_boot=$(boot_id)
  if [ -z "$old_boot" ]; then
    say "not restarting the emulator: its boot id could not be read, so its restart could not be told from the emulator still running"
    return 1
  fi
  if ! resync_tests_log; then
    say "not restarting the emulator: the test runner's log could not be shown to hold every line of the run so far, and a restart would clear the device's log"
    return 1
  fi
  RESTARTS=$((RESTARTS + 1))
  say "restarting the emulator (restart $RESTARTS of at most $MAX_RESTARTS)"
  stop_reader full
  stop_reader tests
  if ! timeout 60 adb reboot > /dev/null 2>&1; then
    start_reader full
    start_reader tests
    say "adb reboot failed, so the emulator was not restarted"
    return 1
  fi
  deadline=$(($(date +%s) + BOOT_SECONDS))
  while :; do
    boot=$(boot_id)
    if [ -n "$boot" ] && [ "$boot" != "$old_boot" ]; then
      booted=$(timeout 30 adb shell getprop sys.boot_completed 2> /dev/null | tr -d '\r')
      [ "$booted" = 1 ] && break
    fi
    if [ "$(date +%s)" -ge "$deadline" ]; then
      start_reader full
      start_reader tests
      if [ -n "$boot" ] && [ "$boot" != "$old_boot" ]; then
        say "the emulator did not finish starting within $BOOT_SECONDS seconds of its restart"
      else
        say "the emulator did not restart within $BOOT_SECONDS seconds: its boot id has not changed"
      fi
      return 1
    fi
    sleep "$POLL_SECONDS"
  done
  # The emulator runner action unlocks the screen after the first start
  # with the menu key; the same here.
  timeout 30 adb shell input keyevent 82 > /dev/null 2>&1
  timeout 30 adb shell wm dismiss-keyguard > /dev/null 2>&1
  close_error_dialogs
  start_reader full
  start_reader tests
  if ! mark_device run_start > /dev/null; then
    say "could not mark the start of the run again in the restarted emulator's log"
    return 1
  fi
  say "the emulator has started again"
}

# Moves the report of the Gradle run just ended to $1: each run replaces
# the last one's.
keep_report() {
  if [ -d "$REPORTS/connected" ]; then
    rm -rf "$REPORTS/$1"
    mv "$REPORTS/connected" "$REPORTS/$1"
  fi
}

GRADLE_ARGS=("$@")
START=$(date +%s)
RESTARTS=0
LAST_PRINT=0
MIN_SEEN=$(available_mb)
FAILED=0

if [ "$SHARDS" -gt 1 ]; then
  say "shard $SHARD of $SHARDS: ${#CLASSES[@]} of the ${#ALL_CLASSES[@]} test classes, class $SHARD in name order and every ${SHARDS} classes after it"
fi
say "${#CLASSES[@]} test classes, in batches of $BATCH_CLASSES; the tests are stopped after $LIMIT_SECONDS seconds"
batch=0
for ((i = 0; i < ${#CLASSES[@]}; i += BATCH_CLASSES)); do
  batch=$((batch + 1))
  names=""
  for c in "${CLASSES[@]:i:BATCH_CLASSES}"; do names="$names${names:+,}$PKG.$c"; done
  say "batch $batch: ${CLASSES[*]:i:BATCH_CLASSES}"
  before=$(wc -l < "$TESTS_LOG")
  run_batch "class=$names"
  rc=$?
  after_run "batch $batch" "$rc" "$before"
  keep_report "batch-$batch"
  if [ "$rc" -ne 0 ]; then
    say "batch $batch failed: Gradle exit code $rc"
    say "$(host_line)"
    pgrep -f qemu-system > /dev/null || say "the emulator has exited"
    dump_state "batch-$batch-failed"
    if lost_window_focus "$before" "${CLASSES[@]:i:BATCH_CLASSES}"; then
      if [ "$RESTARTS" -ge "$MAX_RESTARTS" ]; then
        say "batch $batch failed because the app's window had no input focus; the emulator has been restarted $RESTARTS times already, so the batch is not run again"
      elif restart_emulator; then
        say "batch $batch failed because the app's window had no input focus; running it again on the restarted emulator"
        before=$(wc -l < "$TESTS_LOG")
        run_batch "class=$names"
        rc=$?
        after_run "batch $batch, run again" "$rc" "$before"
        keep_report "batch-$batch-again"
        if [ "$rc" -eq 0 ] && ! ran_clean "$before" "${CLASSES[@]:i:BATCH_CLASSES}"; then
          # The reader may have left out a line of the run; the device's
          # log may still have it.
          say "batch $batch: the reader's log does not show the second run finishing every class with no failure; checking the device's log"
          resync_tests_log
          if ! ran_clean "$before" "${CLASSES[@]:i:BATCH_CLASSES}"; then
            say "batch $batch: Gradle passed its second run, but the test runner's log does not show that run finishing every class with no failure$(reader_note)"
            rc=1
          fi
        fi
        if [ "$rc" -eq 0 ]; then
          say "batch $batch passed when run again on the restarted emulator"
        else
          say "batch $batch failed again on the restarted emulator: Gradle exit code $rc"
          dump_state "batch-$batch-failed-again"
        fi
      else
        say "batch $batch failed because the app's window had no input focus, and the emulator could not be restarted"
      fi
    fi
    [ "$rc" -ne 0 ] && FAILED=1
  fi
done

# The sweep: every test that is in none of the classes of any shard. There
# should be none. With shards it leaves out every shard's classes, not only
# this one's, which the other shards run. Gradle's own result is not used,
# since it may count a run with no tests as a failure; the test runner's
# log is.
all=""
for c in "${ALL_CLASSES[@]}"; do all="$all${all:+,}$PKG.$c"; done
sweep_what="those ${#ALL_CLASSES[@]} classes"
[ "$SHARDS" -gt 1 ] && sweep_what="the ${#ALL_CLASSES[@]} classes of all $SHARDS shards"

# The only sweep that passes is one the test runner itself reports as empty
# from start to end: one start, a finish with 0 tests, 0 failed and 0
# ignored, and nothing else logged: no test, failure or second run. The
# count at the start is not used: the test runner gives 1 for a run with
# no tests in it. A class that fails before its first test starts logs the
# failure and finishes with 1 failed. Sets swept to the sweep's lines.
judge_sweep() {
  swept=$(lines_from "$sweep_from")
  other=$(echo "$swept" | grep -F "TestRunner: " \
    | grep -vE "TestRunner: (run started: [0-9]+ tests|run finished: 0 tests, 0 failed, 0 ignored)[[:space:]]*$")
  [ -z "$other" ] \
    && [ "$(echo "$swept" | grep -cF "TestRunner: run started:")" -eq 1 ] \
    && echo "$swept" | grep -qE "TestRunner: run finished: 0 tests, 0 failed, 0 ignored[[:space:]]*$"
}

# Checks the test runner's log against the device's from the sweep's start
# on, reading it up to three times. Returns as resync_tests_log does: 2 if
# the device's log no longer goes back to the sweep's start, which reading
# it again cannot mend.
confirm_from_device() {
  local try status
  for try in 1 2 3; do
    resync_tests_log sweep
    status=$?
    [ "$status" -eq 1 ] || return "$status"
    [ "$try" -lt 3 ] && sleep "$POLL_SECONDS"
  done
  return 1
}

SWEEP_PASSED=0
sleep "$SETTLE_SECONDS"
# The batches' lines go into the log before the sweep starts, as far as the
# device still has them. The sweep's lines are then those the device logged
# from a line the script writes to it now: a batch's line that only comes
# later still has the device's earlier time, so it is not taken for the
# sweep's.
resync_tests_log \
  || say "the batches' lines could not all be checked against the device's log before the sweep; the sweep is told from them by the device's time, and the classes are checked again at the end"
if ! sweep_from=$(mark_device sweep); then
  FAILED=1
  say "failed: could not mark the sweep's start in the device's log, so its lines cannot be told from the batches'. The sweep was not run, so nothing shows that every test class was in the list."
else
  say "sweep: any test outside $sweep_what (the device's lines from $sweep_from on)"
  run_batch "notClass=$all"
  rc=$?
  sleep "$SETTLE_SECONDS"
  after_run "the sweep" "$rc" "" "$sweep_from"
  # A reader that is still running can leave out any line, so a sweep that
  # looks empty in its log may not be: every sweep is checked against the
  # device's log before it is judged, and fails if that cannot be done.
  say "sweep: checking its lines against the device's log before judging it"
  confirm_from_device
  confirmed=$?
  if [ "$confirmed" -eq 2 ]; then
    FAILED=1
    say "failed: the sweep could not be confirmed against the device's log: it no longer goes back to the sweep's start, so a run or test the reader left out may be gone from it (Gradle exit code $rc)$(reader_note)"
    dump_state sweep-failed
  elif [ "$confirmed" -ne 0 ]; then
    FAILED=1
    say "failed: the sweep could not be confirmed against the device's log, so a line the reader left out could hide a test outside the list (Gradle exit code $rc)$(reader_note)"
    dump_state sweep-failed
  elif ! judge_sweep && ! echo "$swept" | grep -qF "TestRunner: run started:"; then
    FAILED=1
    say "failed: the sweep never reached the test runner (Gradle exit code $rc), so nothing shows that every test class was in the list$(reader_note)"
    dump_state sweep-failed
  elif ! judge_sweep; then
    FAILED=1
    say "failed: the sweep was not an empty run from start to end (Gradle exit code $rc). A test class is missing from the list, or the sweep did not finish$(reader_note). The test runner logged:"
    echo "$swept" | grep -F "TestRunner: " | sed -E 's/.*TestRunner: //'
    dump_state sweep-failed
  else
    SWEEP_PASSED=1
    say "sweep: no test outside the list"
  fi
  [ -d "$REPORTS/connected" ] && { rm -rf "$REPORTS/sweep"; mv "$REPORTS/connected" "$REPORTS/sweep"; }
fi

# Every class must have run: the test runner's own log has to show a
# finished test for each one. Before a class is failed for it, the device's
# log is checked for lines the reader did not write; the lines that check
# adds are the sweep's too, so a sweep that passed is judged again.
ran_all() {
  local c finished
  finished=$(grep -F "TestRunner: finished: " "$TESTS_LOG" 2>/dev/null)
  for c in "${CLASSES[@]}"; do
    echo "$finished" | grep -qF "($PKG.$c)" || return 1
  done
}
class_note=""
if ! ran_all; then
  say "a class has no finished test in the reader's log; checking the device's log"
  resync_tests_log
  case $? in
    1) class_note="; the device's log could not be read, so its lines may be there" ;;
    2) class_note="; the device's log no longer goes back to the start of the run, so its lines may have been dropped from it" ;;
  esac
  if [ "$SWEEP_PASSED" -eq 1 ] && ! judge_sweep; then
    FAILED=1
    say "failed: with the lines the device's log has just given, the sweep is not an empty run from start to end. A test class is missing from the list. The test runner logged:"
    echo "$swept" | grep -F "TestRunner: " | sed -E 's/.*TestRunner: //'
  fi
fi
finished=$(grep -F "TestRunner: finished: " "$TESTS_LOG" 2>/dev/null)
n=$(grep -cF "TestRunner: finished: " "$TESTS_LOG" 2>/dev/null)
for c in "${CLASSES[@]}"; do
  if ! echo "$finished" | grep -qF "($PKG.$c)"; then
    FAILED=1
    say "failed: no test of $c finished (the log shows ${n:-0} finished tests in all$class_note)$(reader_note)"
  fi
done
say "$(grep -cF 'TestRunner: finished: ' "$TESTS_LOG" 2>/dev/null) tests finished in ${#CLASSES[@]} classes"

cleanup
[ "$FAILED" -ne 0 ] && say "failed: a batch failed or a class did not run; the reports are in the android-test-report$ARTIFACT_SUFFIX artifact"
exit $FAILED
