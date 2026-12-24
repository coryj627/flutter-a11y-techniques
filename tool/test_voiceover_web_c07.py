"""C07's web VoiceOver walk through tool/voiceover_web.py, with every
attempt kept.

`walk` in web_tests/vo/c07_vo_walks.js, which the spec runs with VoiceOver
and the page, judges each capture as each phrase arrives and holds what is
already wrong (keepAttempts' `log.hold`) before anything else is awaited.
These tests run that same walk with node, with a stand-in for each call it
awaits, first with none failing, then with each call failing in turn, each
followed by a second attempt in which every row of every example is right;
and feed the lines to the tool. Wrong speech followed by any failure must
fail the run although the retry passes; right speech followed by a failure
is incomplete, and the retry rescues it. No process is started for the
tool, as in tool/test_voiceover_web_attempt_records.py, whose helpers are
used.

The speech here is made up from the walk's own forms, which no recording
has measured yet (c07_vo_walks.js says so)."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.path.join(VO, "c07_vo_walks.js")
ALL = ["good-material", "good-scrollable-icons", "bad-no-selected-state", "bad-panel-merged",
       "bad-cupertino-tab-bar"]

# The real walk of one example with stand-ins. Each action says its phrases,
# one a poll. `replace` puts other phrases in place of an action's; `at`
# names the observation that makes a row wrong: [action, phrase], or
# [action, null] for a capture that ends with nothing said.
SWEEP = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
const sc = __SCENARIO__;
const slug = sc.slug;
const n = w.tabs(slug).length;
const has = (r) => w.rows(slug).includes(r);
const steps = [['start', [w.startForms(slug)[0]]]];
if (has('back')) steps.push(['back', [w.backForms(slug)[0]]]);
for (let i = 0; i < n; i++) steps.push([`tab${i}`, w.moveForms(slug, i)]);
steps.push(['change', w.changeForms(slug).slice(0, 1)], ['live', w.liveForms(slug)]);
if (has('panel')) w.panelParts(slug).forEach((p, i) => steps.push([`panel${i}`, [p]]));
for (const [k, said] of Object.entries(sc.replace ?? {})) steps.find(([name]) => name === k)[1] = said;

async function run(failAt) {
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };
  const begin = keepAttempts(test, w.abortedRecord);
  const real = begin('chromium', slug);
  let wrong = false;
  const noted = (l) => { if (l.includes('[verdict wrong]')) wrong = true; return l; };
  const log = { hold: (k, l) => real.hold(k, noted(l)), print: (l, k) => real.print(noted(l), k), done: () => real.done() };
  const calls = []; let heldBefore = null; let seen = null;
  let step = -1; let poll = 0; let clock = 0; let last = 'before';
  const call = (name, fn) => async () => {
    if (wrong && heldBefore === null) heldBefore = calls.length;
    calls.push(name);
    if (calls.length - 1 === failAt) throw new Error(`${name} failed`);
    return fn();
  };
  const at = (what) => sc.at && steps[step]?.[0] === sc.at[0] && sc.at[1] === what;
  const action = (name) => call(name, () => { step += 1; poll = 0; });
  let error = 'the test failed';
  let judged = null;
  try {
    judged = await w.walk({
      browser: 'chromium', slug, log, now: () => clock,
      readPhrase: call('read', () => {
        const said = step >= 0 ? (steps[step]?.[1] ?? []) : [];
        if (said.length > 0) last = said[Math.min(poll, said.length - 1)];
        if (seen === null && at(last)) seen = calls.length - 1;
        return last;
      }),
      wait: call('wait', () => {
        poll += 1; clock += 50;
        if (at(null)) seen = calls.length - 1;
      }),
      quiet: call('quiet', () => {}),
      focusFirst: action('focusFirst'), previous: action('previous'), next: action('next'), act: action('act'),
      readShowing: call('readShowing', () => sc.showing ?? `Showing: ${w.last(slug).name}`),
    });
  } catch (e) { error = e.message; }
  if (wrong && heldBefore === null) heldBefore = calls.length;
  await hook({}, { status: failAt === null && !wrong ? 'passed' : 'failed', error: { message: error } });
  retry = 1;
  for (const s of w.ALL) {
    const l = begin('chromium', s);
    for (const r of w.rows(s)) l.print(w.record('chromium', `${s}-${r}`, ['x'], { verdict: 'right', reason: 'r' }), r);
    l.done();
    await hook({}, { status: 'passed' });
  }
  console.log = log0;
  return { lines, calls, heldBefore, seen, judged };
}
const full = await run(null);
const stopped = (await run(full.calls.indexOf('readShowing') + 1)).lines;
const missing = []; const early = []; let after = null;
for (let i = 0; i < full.calls.length; i++) {
  const got = await run(i);
  const isWrong = got.lines.some((l) => l.includes('[attempt 1]') && l.includes('[verdict wrong]'));
  if (full.seen !== null && i > full.seen && !isWrong) missing.push([i, full.calls[i]]);
  if ((full.seen === null || i <= full.seen) && isWrong) early.push([i, full.calls[i]]);
  if (i === (full.seen ?? 0) + 1) after = got.lines;
}
console.log(JSON.stringify({ n: full.calls.length, calls: [...new Set(full.calls)], seen: full.seen, heldBefore: full.heldBefore,
  missing, early, stopped, full: full.lines, after: after ?? full.lines, judged: full.judged }));
"""


def sweep(slug, **scenario):
    code = (SWEEP.replace("__WALKS__", json.dumps(WALKS))
            .replace("__ATTEMPTS__", json.dumps(os.path.join(VO, "vo_attempts.js")))
            .replace("__SCENARIO__", json.dumps({"slug": slug, **scenario})))
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return json.loads(out.stdout.strip().splitlines()[-1])


def node(code):
    out = subprocess.run([NODE, "--input-type=module", "-e", f"import * as w from {json.dumps(WALKS)};\n{code}"],
                         capture_output=True, text=True, check=True)
    return out.stdout.strip()


@unittest.skipUnless(NODE, "needs node")
class ARightWalk(unittest.TestCase):
    def test_every_example_ends_with_each_row_right(self):
        for slug in ALL:
            with self.subTest(slug):
                got = sweep(slug)
                self.assertEqual({j["verdict"] for j in got["judged"].values()}, {"right"}, got["judged"])
                self.assertEqual(got["early"], [])
                self.assertGreater(got["n"], 200)
                rows = 3 if slug == "bad-cupertino-tab-bar" else 5
                self.assertEqual(len([l for l in got["full"] if "[attempt 1]" in l]), rows)
                self.assertEqual(sorted(got["calls"]), sorted(
                    ["act", "focusFirst", "next", "previous", "quiet", "read", "readShowing", "wait"]))

    def test_a_stopped_one_is_rescued_by_the_retry(self):
        text, status = generate("C07", sweep("good-material")["after"], returncode=0, failed=["good-material"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(unittest.TestCase):
    """For each wrong observation: it is held before the next await; a
    failure at any later call still prints it wrong; a failure at or before
    it prints nothing wrong; and a failure right after it, followed by a
    passing retry, gives Result FAIL."""

    def check(self, slug, action, said, what):
        got = sweep(slug, replace={action: said}, at=[action, what])
        self.assertIsNotNone(got["seen"], "the wrong observation was not made")
        self.assertEqual(got["heldBefore"], got["seen"] + 1, "held before the next await")
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        text, status = generate("C07", got["after"], returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", retried(text))

    def test_a_wrong_phrase_in_each_capture(self):
        for action in ("start", "back", "tab0", "tab2", "change", "live", "panel0", "panel1", "panel3"):
            with self.subTest(action):
                self.check("good-material", action, ["Back button"], "Back button")

    def test_a_wrong_phrase_after_a_right_one(self):
        self.check("good-material", "tab1", ["Activity tab 2 of 3", "Back button"], "Back button")

    def test_each_capture_that_says_nothing(self):
        # The change is judged for silence only once it is known to have
        # been live (TheChange); the move after it is never wrong for it.
        for action in ("start", "back", "tab1", "panel1"):
            with self.subTest(action):
                self.check("good-material", action, [], None)

    def test_an_announced_state_where_there_is_none(self):
        self.check("bad-no-selected-state", "tab0", ["Overview selected button"], "Overview selected button")
        self.check("bad-no-selected-state", "change", ["selected"], "selected")
        self.check("bad-cupertino-tab-bar", "tab0", ["Overview tab 1 of 3"], "Overview tab 1 of 3")

    def test_a_panel_whose_parts_are_apart_where_they_are_merged(self):
        self.check("bad-panel-merged", "panel1", ["Files tab panel"], "Files tab panel")


@unittest.skipUnless(NODE, "needs node")
class TheChange(unittest.TestCase):
    def verdict(self, **scenario):
        return sweep("good-material", **scenario)["judged"]["change"]["verdict"]

    def test_a_silent_change_is_wrong_only_when_the_capture_was_live(self):
        self.assertEqual(self.verdict(replace={"change": []}), "wrong")
        self.assertEqual(self.verdict(replace={"change": [], "live": []}), "incomplete")

    def test_a_tab_that_did_not_open_is_incomplete_unless_the_speech_is_wrong(self):
        self.assertEqual(self.verdict(showing="Showing: Overview"), "incomplete")
        self.assertEqual(self.verdict(showing="Showing: Overview", replace={"change": ["Back button"]}), "wrong")

    def test_the_line_is_held_as_soon_as_it_is_read(self):
        # The walk stops at the call right after the read of the line.
        got = sweep("good-material", showing="Showing: Overview")
        held = [l for l in got["stopped"] if "good-material-change" in l and "[attempt 1]" in l]
        self.assertEqual(len(held), 1, got["stopped"])
        self.assertIn('the tab was not opened: "Showing: Overview"', held[0])


@unittest.skipUnless(NODE, "needs node")
class AnAbortedRecordHoldsNoSpeech(unittest.TestCase):
    def test_an_error_that_quotes_speech_is_not_copied(self):
        for message in ('VoiceOver did not go quiet within 10 seconds; it last said "secret words"',
                        "AppleScript failed: secret words", "secret words"):
            line = node(f"console.log(w.abortedRecord('chromium', 'good-material', new Error({json.dumps(message)})));")
            self.assertTrue(line.startswith("C07VO chromium good-material [aborted] | "), line)
            self.assertNotIn("secret", line)


if __name__ == "__main__":
    unittest.main()
