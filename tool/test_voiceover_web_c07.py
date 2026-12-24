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

# VoiceOver's hint on a tab, by which the walk knows that the tab's words are
# no longer the last phrase.
HINT = "You are currently on a tab, inside of web content."

# The real walk of one example with stand-ins. Each action says its phrases,
# one a poll ('' is an empty read), and the last tab's its hint after them.
# `replace` puts other phrases in place of an action's; `late` gives what an
# action says once its capture has ended; `at` names the observation that
# makes a row wrong: [action, phrase], [action, null] for a capture that
# ends with nothing said, or ["showing"] for the line read after the change.
SWEEP = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
const sc = __SCENARIO__;
const slug = sc.slug;
const n = w.tabMoves(slug);
const HINT = __HINT__;
const has = (r) => w.rows(slug).includes(r);
const steps = [['start', [w.startForms(slug)[0]]]];
if (has('back')) steps.push(['back', [w.backForms(slug)[0]]]);
for (let i = 0; i < n; i++) steps.push([`tab${i}`, w.moveForms(slug, i)]);
steps.at(-1)[1] = [...steps.at(-1)[1], HINT];
steps.push(['change', w.changeForms(slug).slice(0, 1)], ['live', w.liveForms(slug)]);
if (has('panel')) w.panelParts(slug).forEach((p, i) => steps.push([`panel${i}`, [p]]));
for (const [k, said] of Object.entries(sc.replace ?? {})) steps.find(([name]) => name === k)[1] = said;
// A capture polls every 50 ms, for 2 seconds, or 3 after focus and VO-Space.
const polls = (name) => (['start', 'change'].includes(name) ? 60 : 40);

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
  const call = (name, fn) => async (arg) => {
    if (wrong && heldBefore === null) heldBefore = calls.length;
    calls.push(name);
    if (calls.length - 1 === failAt) throw new Error(`${name} failed`);
    return fn(arg);
  };
  const speak = () => {
    const [name, said] = steps[step] ?? ['', []];
    const after = poll >= polls(name) ? sc.late?.[name] : undefined;
    if (after) last = after[Math.min(poll - polls(name), after.length - 1)];
    else if (said.length > 0) last = said[Math.min(poll, said.length - 1)];
    if (seen === null && at(last)) seen = calls.length - 1;
    return last;
  };
  const at = (what) => sc.at && steps[step]?.[0] === sc.at[0] && sc.at[1] === what;
  const action = (name) => call(name, () => { step += 1; poll = 0; });
  let error = 'the test failed';
  let judged = null;
  try {
    judged = await w.walk({
      browser: 'chromium', slug, log, now: () => clock,
      readPhrase: call('read', speak),
      wait: call('wait', () => {
        poll += 1; clock += 50;
        if (at(null)) seen = calls.length - 1;
      }),
      quiet: call('quiet', (onPhrase) => onPhrase(speak())),
      focusFirst: action('focusFirst'), previous: action('previous'), next: action('next'), act: action('act'),
      readShowing: call('readShowing', () => {
        if (sc.at?.[0] === 'showing') seen = calls.length - 1;
        return sc.showing ?? `Showing: ${w.last(slug).name}`;
      }),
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
            .replace("__HINT__", json.dumps(HINT))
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

    def check(self, slug, action, said, what, **scenario):
        got = sweep(slug, **{"replace": {action: said}, "at": [action, what], **scenario})
        self.assertIsNotNone(got["seen"], "the wrong observation was not made")
        self.assertEqual(got["heldBefore"], got["seen"] + 1, "held before the next await")
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        text, status = generate("C07", got["after"], returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", retried(text))

    def test_a_wrong_phrase_in_each_capture(self):
        for action in ("start", "back", "tab0", "tab2", "change", "live", "panel0", "panel1", "panel2", "panel4"):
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
        self.check("bad-cupertino-tab-bar", "tab1", ["Overview tab 1 of 3"], "Overview tab 1 of 3")

    def test_a_panel_whose_parts_are_apart_where_they_are_merged(self):
        self.check("bad-panel-merged", "panel2", ["Files tab panel"], "Files tab panel")

    def test_a_wrong_phrase_after_each_capture_ended(self):
        # Read by quiet() after the start, while the walk waits for the
        # hint after the last tab, by the read before the next action, and
        # by the one more read after the last move.
        for action in ("start", "back", "tab0", "tab2", "change", "live", "panel0", "panel4"):
            with self.subTest(action):
                self.check("good-material", action, None, "Back button", replace={},
                           late={action: ["Back button"]})
        for action in ("start", "tab0", "tab3", "change", "live"):
            with self.subTest(f"bad-cupertino-tab-bar {action}"):
                self.check("bad-cupertino-tab-bar", action, None, "Back button", replace={},
                           late={action: ["Back button"]})

    def test_a_state_announced_late_where_there_is_none(self):
        self.check("bad-no-selected-state", "change", None, "selected", replace={}, late={"change": ["selected"]})

    def test_the_tab_said_again_for_a_change_that_must_be_silent(self):
        # After the hint, and with no hint but an empty read between.
        self.check("bad-no-selected-state", "change", ["Files button"], "Files button")
        self.check("bad-no-selected-state", "change", None, "Files button",
                   replace={"tab2": ["Files button"], "change": ["", "Files button"]})

    def test_a_line_that_names_a_tab_the_walk_was_not_on(self):
        for slug, line in (("good-material", "Showing: Activity"), ("bad-no-selected-state", "Showing: Activity"),
                           ("good-scrollable-icons", "Showing: Files")):
            with self.subTest(slug):
                self.check(slug, None, None, None, replace={}, at=["showing"], showing=line)

    def test_a_state_announced_for_a_tab_that_did_not_open(self):
        self.check("good-material", None, None, None, replace={}, at=["showing"], showing="Showing: Overview")


@unittest.skipUnless(NODE, "needs node")
class ACaptureThatMissedSomething(unittest.TestCase):
    """A row that is neither right nor wrong: incomplete, which a retry
    rescues."""

    def incomplete(self, row, slug, **scenario):
        got = sweep(slug, **scenario)
        self.assertEqual(got["judged"][row]["verdict"], "incomplete", got["judged"][row])
        others = {k: j["verdict"] for k, j in got["judged"].items() if k != row}
        self.assertEqual(set(others.values()), {"right"}, others)
        text, status = generate("C07", got["full"], returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete |", retried(text))
        return got["judged"][row]["reason"]

    def test_a_move_that_heard_only_the_hint(self):
        for row, action in (("start", "start"), ("back", "back"), ("tabs", "tab1"), ("panel", "panel1"),
                            ("panel", "panel4")):
            with self.subTest(action):
                self.assertIn("only VoiceOver's hint", self.incomplete(row, "good-material", replace={action: [HINT]}))

    def test_the_words_said_after_its_capture_do_not_supply_it(self):
        self.incomplete("tabs", "good-material", replace={"tab1": [HINT]}, late={"tab1": ["Activity tab 2 of 3"]})
        self.incomplete("panel", "good-material", replace={"panel1": [HINT]}, late={"panel1": ["end of Project Fern group"]})
        judged = sweep("good-material", replace={"tab1": []}, late={"tab1": ["Activity tab 2 of 3"]})["judged"]
        self.assertEqual(judged["tabs"]["verdict"], "wrong")

    def test_silence_that_cannot_be_told_from_a_repeat(self):
        # No hint came on the last tab, so its own words are the last phrase:
        # said again for the change, they read as nothing new.
        for slug, tab, words in (("bad-no-selected-state", "tab2", "Files button"),
                                 ("bad-cupertino-tab-bar", "tab3", "Files Tab 3 of 3 button")):
            for said in ([], [words]):
                with self.subTest(f"{slug} {said}"):
                    reason = self.incomplete("change", slug, replace={tab: [words], "change": said})
                    self.assertIn("a repeat could not be told from silence", reason)

    def test_the_hint_is_waited_for(self):
        judged = sweep("bad-no-selected-state", replace={"tab2": ["Files button"]}, late={"tab2": ["", "", HINT]})["judged"]
        self.assertEqual({j["verdict"] for j in judged.values()}, {"right"}, judged)

    def test_a_press_that_opened_nothing_and_said_nothing(self):
        reason = self.incomplete("change", "good-material", replace={"change": []}, showing="Showing: Overview")
        self.assertIn('the tab was not opened: "Showing: Overview"', reason)


@unittest.skipUnless(NODE, "needs node")
class TheChange(unittest.TestCase):
    def verdict(self, **scenario):
        return sweep("good-material", **scenario)["judged"]["change"]["verdict"]

    def test_a_silent_change_is_wrong_only_when_the_capture_was_live(self):
        self.assertEqual(self.verdict(replace={"change": []}), "wrong")
        self.assertEqual(self.verdict(replace={"change": [], "live": []}), "incomplete")

    def test_the_line_is_held_as_soon_as_it_is_read(self):
        # The walk stops at the call right after the read of the line.
        got = sweep("good-material", replace={"change": []}, showing="Showing: Overview")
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
