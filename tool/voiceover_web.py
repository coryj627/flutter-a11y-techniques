#!/usr/bin/env python3
"""L4 on web: capture and check what VoiceOver on macOS speaks for one technique.

Runs the technique's spec in web_tests/vo/ in headed Chromium and Playwright's
WebKit build against build/web (run `flutter build web` first). The spec
drives VoiceOver through Guidepup and asserts the phrases; this script writes
the transcript to docs/evidence/<ID>/voiceover-web.md.

The run takes over the screen and speaks aloud. It needs Guidepup's setup and
macOS automation permissions (docs/plan.md, finding K5).

Usage: python3 tool/voiceover_web.py <ID>
"""
import datetime
import json
import os
import re
import subprocess
import sys

import device_lock
from evidence_common import REGISTRATIONS, TECHNIQUES, flutter_version, technique_argument

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WEB_TESTS = os.path.join(ROOT, "web_tests")
# The VoiceOver specs refuse to load unless this is set (web_tests/vo/vo_helpers.js),
# so that no other command can start VoiceOver by accident.
VOICEOVER_RUN = "FLUTTER_A11Y_VOICEOVER_RUN"


DEFAULT_METHOD = "focus the Back button, then `voiceOver.next()` to the last element of the example"
# technique -> how the speech was captured, from the technique's file in
# tool/techniques/; DEFAULT_METHOD when it sets none.
METHODS = {tid: r.voiceover_web_method for tid, r in REGISTRATIONS.items()
           if r.voiceover_web_method}


# How a run with attempt-tagged records is judged, said in the transcript's
# method line.
ATTEMPTS_METHOD = (
    "Every attempt of a retried walk is kept, in the Retried section, and each is classed by its printed "
    "verdict: right, wrong, or incomplete. A capture with a macOS notification read together "
    "with page speech (\"record again\") is spoiled, and counts as incomplete. The run fails if "
    "any attempt is a complete capture judged wrong, even when a retry then passes; only an "
    "incomplete attempt may be rescued by a retry"
)

RECORD = r"^{}VO (\S+) (\S+)(?: \[attempt (\d+)\])? \| (.*)$"
VERDICT = re.compile(r"\((right|wrong|incomplete): (.*)\)\s*$")


class Attempt:
    """One printed record: its attempt number (None for a record in the
    older format, with no tag), what it says, and its class: right, wrong,
    incomplete, or None where the record prints no verdict."""

    def __init__(self, number, spoken):
        self.number = number
        self.spoken = spoken
        m = VERDICT.search(spoken)
        if not m:
            self.verdict = None
        elif m.group(1) == "wrong" and "record again" in m.group(2):
            # mixedVerdict in the judges: a notification read with page
            # speech spoils the capture; it is not a reading of the page.
            self.verdict = "incomplete"
        else:
            self.verdict = m.group(1)


def parse(technique, log):
    """(browser, key) -> the attempts of that record, in order, in the
    order the keys first appear. Records tagged with an attempt
    (withAttempt in web_tests/vo/vo_logic.js) are all kept, ordered by
    their number; a record with no tag replaces the one before it under its
    key, as before."""
    records = {}
    for browser, key, number, spoken in re.findall(RECORD.format(technique), log, re.M):
        attempts = records.setdefault((browser, key), [])
        if not number:
            attempts[:] = [a for a in attempts if a.number is not None]
            attempts.append(Attempt(None, spoken))
            continue
        attempts[:] = [a for a in attempts if a.number != int(number)]
        attempts.append(Attempt(int(number), spoken))
        attempts.sort(key=lambda a: (a.number is None, a.number or 0))
    return records


def wrong_attempts(records):
    """The (browser, key, attempt) of every tagged attempt judged wrong: a
    complete capture that read the page wrong, which no retry can undo."""
    return [(browser, key, a) for (browser, key), attempts in records.items()
            for a in attempts if a.number is not None and a.verdict == "wrong"]


def retried_section(records, retried):
    """The "## Retried" section: every attempt of each record that has more
    than one, and the walks Playwright retried whose records carry no
    attempt, so only their last is kept."""
    lines = []
    for (browser, key), attempts in records.items():
        if len(attempts) < 2:
            continue
        lines += ["", f"### `{key}` ({browser})", "", "| Attempt | Verdict | Spoken |",
                  "| --- | --- | --- |"]
        lines += [f"| {a.number} | {a.verdict or '(none)'} | {a.spoken} |" for a in attempts]
    keys = {(browser, key) for (browser, key), attempts in records.items()
            if any(a.number is not None for a in attempts)}
    untagged = [(browser, slug) for browser, slug in retried
                if not any(b == browser and (k == slug or k.startswith(slug + "-")) for b, k in keys)]
    if untagged:
        lines += ["", "Retried, with only the last attempt kept (this spec's records carry no "
                  "attempt): " + ", ".join(f"{slug} ({browser})" for browser, slug in untagged) + "."]
    return ["", "## Retried", *lines] if lines else []


def version(package):
    with open(os.path.join(WEB_TESTS, "node_modules", package, "package.json")) as f:
        return json.load(f)["version"]


def main():
    technique = technique_argument(sys.argv, "Usage: python3 tool/voiceover_web.py <ID>")
    title, _, _, spec = TECHNIQUES[technique]
    # VoiceOver on this Mac is shared with every other run (tool/device_lock.py).
    device_lock.hold_for_process(f"voiceover_web {technique}")
    # Holds the device lock too, and is seen through to its end if this tool
    # is stopped: it is Playwright that switches VoiceOver off again.
    run = device_lock.run_to_the_end(
        ["npx", "playwright", "test", spec], cwd=os.path.join(WEB_TESTS, "vo"),
        stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True,
        env={**os.environ, VOICEOVER_RUN: "1"})
    log = run.stdout + run.stderr
    records = parse(technique, log)
    if not records:
        print(log[-3000:])
        sys.exit("No VoiceOver transcript captured.")
    retried = sorted(set(re.findall(r"^\s+✘\s+\d+ \[(\w+)\] › .*? › voiceover reads (\S+)", log, re.M)))
    summary = re.findall(r"^\s+\d+ (?:passed|failed|flaky).*$", log, re.M)
    wrong = wrong_attempts(records)
    passed = run.returncode == 0 and not wrong
    tagged = any(a.number is not None for attempts in records.values() for a in attempts)
    method = METHODS.get(technique, DEFAULT_METHOD)
    if tagged:
        method += ". " + ATTEMPTS_METHOD
    macos = subprocess.run(["sw_vers", "-productVersion"], capture_output=True, text=True).stdout.strip()
    result = f"Result: {'PASS' if passed else 'FAIL'} ({'; '.join(s.strip() for s in summary)})"
    if wrong and run.returncode == 0:
        result += (". FAIL although Playwright passed: a complete capture was judged wrong on an "
                   "attempt a retry then passed (see Retried)")
    out = [f"# {title}: VoiceOver transcript (web, macOS)", "",
           f"Generated by `python3 tool/voiceover_web.py {technique}`. Do not edit by hand.", "",
           f"- Date: {datetime.date.today().isoformat()}",
           f"- macOS: {macos}",
           f"- Browsers: Playwright {version('@playwright/test')} Chromium and WebKit builds "
           "(WebKit is not Safari itself)",
           f"- Guidepup: {version('@guidepup/guidepup')}",
           f"- Flutter: {flutter_version()}",
           f"- Method: {method}",
           "", result]
    for browser in sorted({b for b, _ in records}):
        out += ["", f"## {browser}", "", "| Example | Spoken, in order |", "| --- | --- |"]
        out += [f"| `{key}` | {attempts[-1].spoken} |"
                for (b, key), attempts in records.items() if b == browser]
    out += retried_section(records, retried)
    os.makedirs(os.path.join(ROOT, "docs", "evidence", technique), exist_ok=True)
    with open(os.path.join(ROOT, "docs", "evidence", technique, "voiceover-web.md"), "w") as f:
        f.write("\n".join(out) + "\n")
    print("\n".join(out))
    sys.exit(0 if passed else 1)


if __name__ == "__main__":
    main()
