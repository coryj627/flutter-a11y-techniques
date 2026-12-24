"""I07's web VoiceOver walk through tool/voiceover_web.py, with every attempt
kept.

The walk (`walk` in web_tests/vo/i07_vo_walks.js, which the spec runs with
VoiceOver and the page) judges each capture as each phrase arrives, and
each reading of the page (where DOM focus is, the "Changes:" line and the
slider's value) as it returns, and holds what is already wrong
(keepAttempts' `log.hold`, web_tests/vo/vo_attempts.js) before anything
else is awaited. These tests run that same walk with node, with a stand-in
for VoiceOver and the page that says chosen phrases, reads chosen values and
throws at a chosen call, under a stand-in for Playwright's `test`; then a
retry in which every row of every example is right; and feed the lines to
the tool. For each kind of observation, a wrong one followed by any failure
must fail the run although the retry passes; a right one followed by a
failure is incomplete, and the retry rescues it.

The phrases each step says and the state each reading returns are read
from the walks file's own FORMS and STATE, so the tests follow them as
recordings fix them. No process is started for the tool, as in
tool/test_voiceover_web_attempt_records.py, whose helpers are used."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

SLIDERS = ["good-material", "good-cupertino", "bad-stuck-step", "bad-next-value"]
SLUGS = [*SLIDERS, "bad-no-adjust"]
WALKS = os.environ.get("I07_WALKS", os.path.join(VO, "i07_vo_walks.js"))
ATTEMPTS = os.path.join(VO, "vo_attempts.js")
NOTIFICATION = ("Claude, Review complete, Your changes are ready group, "
                "To open the notifications menu, press Control-Option-N")
WRONG = "Back button"


def node(code):
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.splitlines()


_TABLES = {}


def tables(slug):
    """FORMS[slug] and STATE[slug] from the walks file."""
    if slug not in _TABLES:
        s = json.dumps(slug)
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                f"console.log(JSON.stringify({{ f: w.FORMS[{s}], s: w.STATE[{s}] ?? null }}));\n")
        _TABLES[slug] = json.loads(node(code)[0])
    return _TABLES[slug]


def names(slug):
    """The steps of the walk of `slug`, in order."""
    return ["START", *(["CHANGE"] if slug in SLIDERS else []), "BACK",
            *[f"MOVE{i + 1}" for i in range(len(tables(slug)["f"]["moves"]))]]


def row_of(slug, name):
    f = tables(slug)["f"]
    return f["moves"][int(name[4:]) - 1] if name.startswith("MOVE") else f[name.lower()]


def key_of(name):
    return "moves" if name.startswith("MOVE") else name.lower()


# Runs the walk of one example with stand-ins, once whole (`fail` null) or
# with one awaited call failing, then a retry in which everything is right.
# The scenario: `phrases`, what each step named says (default: its row's
# `needs`); `heard`, what a step's command returns as logged while it ran;
# `state` and `focus`, what those readings return; `fail`, the number of
# the call that throws; `error`, its message. `mode` "sweep" fails each call
# in turn.
RUNNER = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
const sc = __SCENARIO__;
const slug = sc.slug;
const f = w.FORMS[slug];
const names = ['START', ...(w.changes(slug) ? ['CHANGE'] : []), 'BACK', ...f.moves.map((_, i) => `MOVE${i + 1}`)];
const rowOf = (n) => (n.startsWith('MOVE') ? f.moves[Number(n.slice(4)) - 1] : f[n.toLowerCase()]);
const said = (n) => sc.phrases?.[n] ?? [rowOf(n).needs];
async function run(failAt) {
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };
  const begin = keepAttempts(test, w.abortedRecord);
  const log = begin('chromium', slug);
  let wrongHeld = false;
  const { hold, print } = log;
  const see = (l) => { if (l.includes('[verdict wrong]')) wrongHeld = true; };
  log.hold = (k, l) => { see(l); hold(k, l); };
  log.print = (l, k) => { see(l); print(l, k); };
  // `firstWrong`: the last call before a wrong record was held or printed;
  // `seen`: the call that returned the wrong observation.
  const calls = []; let firstWrong = null; let seen = null;
  let clock = 0; let step = -1; let reads = 0; let nFocus = 0; let last = 'before';
  const call = (name, fn) => async (...args) => {
    if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
    calls.push(name);
    if (calls.length - 1 === failAt) throw new Error(sc.error ?? `${name} failed`);
    return fn(...args);
  };
  const isBad = (kind, what) => sc.observe?.kind === kind && sc.observe.what === what;
  const act = (name) => call(name, () => {
    step += 1; reads = 0;
    const logged = sc.heard?.[names[step]];
    if (!logged) return undefined;
    last = logged[logged.length - 1];
    if (seen === null && isBad('heard', names[step])) seen = calls.length - 1;
    return { heard: logged };
  });
  const api = {
    quiet: call('quiet', () => {}),
    focusStart: act('focus'), pressKey: act('key'), previous: act('previous'), next: act('next'),
    readPhrase: call('read', () => {
      const s = step < 0 ? [] : said(names[step]);
      if (s.length === 0) return last;
      last = s[Math.min(reads, s.length - 1)];
      if (seen === null && isBad('phrase', `${names[step]}:${last}`)) seen = calls.length - 1;
      return last;
    }),
    wait: call('wait', () => { reads += 1; clock += 50; }),
    readState: call('readState', () => {
      if (isBad('state')) seen = calls.length - 1;
      return sc.state ?? w.STATE[slug];
    }),
    readFocus: call('readFocus', () => sc.focus?.[nFocus++] ?? true),
    refocus: call('refocus', () => {}),
  };
  let error = 'an expectation failed';
  try {
    await w.walk({ browser: 'chromium', slug, log, now: () => clock, ...api });
  } catch (e) { error = e.message; }
  if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
  await hook({}, { status: 'failed', error: { message: error } });
  retry = 1;
  for (const s of w.ALL) {
    const l = begin('chromium', s);
    for (const k of w.rowsOf(s)) l.print(w.record('chromium', `${s}-${k}`, ['x'], { verdict: 'right', reason: 'r' }), k);
    l.done();
    await hook({}, { status: 'passed' });
  }
  console.log = log0;
  return { lines, calls, firstWrong, seen };
}
const full = await run(null);
if (sc.mode !== 'sweep') {
  let failAt = null;
  if (sc.fail) {
    // The nth call of that name, counted from 0.
    let n = -1;
    failAt = full.calls.findIndex((c) => c === sc.fail[0] && ++n === sc.fail[1]);
    if (failAt < 0) throw new Error(`no call ${sc.fail}`);
  }
  console.log(JSON.stringify(failAt === null ? full : await run(failAt)));
} else {
  let { seen } = full;
  if (sc.observe?.kind === 'silence') {
    // A row in which nothing was said is wrong once its capture has ended:
    // its last wait; the change, once the move back's has.
    let s = -1;
    const at = names.indexOf(sc.observe.what) + (sc.observe.what === 'CHANGE' ? 1 : 0);
    full.calls.forEach((c, i) => {
      if (['focus', 'key', 'previous', 'next'].includes(c)) s += 1;
      if (s === at && c === 'wait') seen = i;
    });
  }
  const missing = []; const early = []; let after = null;
  for (let i = 0; i < full.calls.length; i++) {
    const got = await run(i);
    const wrong = got.lines.some((l) => l.includes('[attempt 1]') && l.includes('[verdict wrong]'));
    if (seen !== null && i > seen && !wrong) missing.push([i, full.calls[i]]);
    if ((seen === null || i <= seen) && wrong) early.push([i, full.calls[i]]);
    if (i === (seen ?? 0) + 1) after = got.lines;
  }
  console.log(JSON.stringify({ n: full.calls.length, seen, firstWrong: full.firstWrong,
    nextCall: full.calls[seen + 1] ?? null, missing, early, lines: after ?? full.lines }));
}
"""


def run(slug, **scenario):
    code = (RUNNER.replace("__WALKS__", json.dumps(WALKS)).replace("__ATTEMPTS__", json.dumps(ATTEMPTS))
            .replace("__SCENARIO__", json.dumps({"slug": slug, **scenario})))
    return json.loads(node(code)[-1])


def first_attempt(got):
    return [l for l in got["lines"] if "[attempt 1]" in l]


def verdict_of(line):
    return line.split(" [verdict ")[1].split("]")[0]


def verdicts(got):
    """The first attempt's verdict per row, the last printed of each."""
    out = {}
    for line in first_attempt(got):
        if " [verdict " in line:
            out[line.split(" [verdict ")[0].split()[-1]] = verdict_of(line)
    return out


def right_walk(slug):
    keys = ["start", *(["change"] if slug in SLIDERS else []), "back", "moves"]
    return {f"{slug}-{k}": "right" for k in keys}


def section(text, key):
    """The Retried table of `key` (e.g. good-material-moves), or ''."""
    body = retried(text)
    head = f"### `{key}` (chromium)"
    return body.split(head, 1)[1].split("\n### ", 1)[0] if head in body else ""


class WalkCase(unittest.TestCase):
    def assert_fails(self, got, slug, key):
        """Wrong, then a failure, then a passing retry: Result FAIL."""
        text, status = generate("I07", got["lines"], returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", section(text, f"{slug}-{key}"), retried(text))

    def assert_rescued(self, got, slug, key):
        text, status = generate("I07", got["lines"], returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete |", section(text, f"{slug}-{key}"), retried(text))
        self.assertNotIn("| wrong |", retried(text))


@unittest.skipUnless(NODE, "needs node")
class TheWalkItself(WalkCase):
    def test_a_right_walk_of_every_example_prints_every_record_right(self):
        for slug in SLUGS:
            with self.subTest(slug):
                got = run(slug)
                self.assertEqual(verdicts(got), right_walk(slug), got["lines"])
                self.assertFalse(any("[aborted]" in l for l in first_attempt(got)))

    def test_a_required_announcement_heard_only_as_its_hint_is_incomplete(self):
        for slug in SLUGS:
            for name in names(slug):
                hints = row_of(slug, name)["hints"]
                with self.subTest(slug=slug, step=name):
                    self.assertTrue(hints)
                    got = run(slug, phrases={name: hints})
                    self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"], "incomplete", got["lines"])

    def test_a_hint_of_another_row_is_wrong(self):
        slug = "good-cupertino"
        got = run(slug, phrases={"MOVE3": [row_of(slug, "MOVE3")["needs"], row_of(slug, "MOVE1")["hints"][0]]})
        self.assertEqual(verdicts(got)[f"{slug}-moves"], "wrong")

    def test_a_percentage_in_place_of_the_words_is_wrong(self):
        for name, text in (("START", "33% slider Text size group"), ("CHANGE", "67% slider"),
                           ("MOVE1", "67% slider")):
            with self.subTest(name):
                got = run("good-cupertino", phrases={name: [text]})
                self.assertEqual(verdicts(got)[f"good-cupertino-{key_of(name)}"], "wrong")

    def test_a_role_heard_on_bad_no_adjust_is_wrong(self):
        got = run("bad-no-adjust", phrases={"BACK": ["Medium slider Text size group"]})
        self.assertEqual(verdicts(got)["bad-no-adjust-back"], "wrong")

    def test_a_wrong_move_beats_a_move_that_heard_only_its_hint(self):
        slug = "good-cupertino"
        got = run(slug, phrases={"MOVE1": row_of(slug, "MOVE1")["hints"], "MOVE3": [WRONG]})
        self.assertEqual(verdicts(got)[f"{slug}-moves"], "wrong")

    def test_a_phrase_that_returns_to_the_one_before_the_action_is_judged(self):
        slug = "good-material"
        one, two = row_of(slug, "MOVE1")["needs"], row_of(slug, "MOVE2")["needs"]
        got = run(slug, phrases={"MOVE2": [two, one]})
        self.assertEqual(verdicts(got)[f"{slug}-moves"], "wrong")

    def test_the_phrase_logged_for_a_command_is_judged(self):
        slug = "good-material"
        back = row_of(slug, "BACK")
        got = run(slug, phrases={"BACK": back["hints"]}, heard={"BACK": [back["needs"]]})
        self.assertEqual(verdicts(got), right_walk(slug), got["lines"])
        for name in ("BACK", "MOVE1"):
            with self.subTest(name):
                got = run(slug, heard={name: [WRONG]})
                self.assertEqual(verdicts(got)[f"{slug}-{key_of(name)}"], "wrong")


@unittest.skipUnless(NODE, "needs node")
class TheChange(WalkCase):
    """The key: where DOM focus was, the state after it, and the move back
    as its liveness."""

    def change(self, slug, **scenario):
        return verdicts(run(slug, **scenario))[f"{slug}-change"]

    def test_a_slider_whose_focus_had_left_is_given_it_again_and_says_so(self):
        for slug in SLIDERS:
            with self.subTest(slug):
                got = run(slug, focus=[False, True])
                line = [l for l in first_attempt(got) if f" {slug}-change [" in l][-1]
                self.assertEqual(verdict_of(line), "right", line)
                self.assertIn("DOM focus had left the slider (FL-127); given again: on the slider at the key", line)
                self.assertLess(got["calls"].index("refocus"), got["calls"].index("key"))

    def test_the_focus_reading_is_held_before_the_refocus(self):
        got = run("good-material", focus=[False], fail=("refocus", 0))
        held = [l for l in first_attempt(got) if " good-material-change [" in l]
        self.assertEqual(len(held), 1, got["lines"])
        self.assertIn("[verdict incomplete]", held[0])
        self.assertIn("DOM focus had left the slider (FL-127)", held[0])

    def test_a_slider_that_kept_focus_is_not_given_it_again(self):
        got = run("good-material", focus=[True])
        self.assertNotIn("refocus", got["calls"])

    def test_a_key_pressed_off_the_slider_is_never_right(self):
        # bad-stuck-step above all: "nothing changed" is its right state,
        # and is no evidence when the key did not reach the slider.
        for slug in SLIDERS:
            with self.subTest(slug):
                self.assertEqual(self.change(slug, focus=[False, False],
                                             state={"count": "Changes: 0", "value": "Medium"}), "incomplete")

    def test_wrong_speech_stays_wrong_when_the_key_was_pressed_off_the_slider(self):
        self.assertEqual(self.change("good-material", phrases={"CHANGE": [WRONG]}, focus=[False, False],
                                     state={"count": "Changes: 0", "value": "Medium"}), "wrong")

    def test_a_wrong_state_is_wrong_even_with_a_notification_in_the_speech(self):
        slug = "good-material"
        self.assertEqual(self.change(slug, phrases={"CHANGE": [row_of(slug, "CHANGE")["needs"], NOTIFICATION]},
                                     state={"count": "Changes: 2", "value": "Large"}), "wrong")

    def test_a_notification_in_the_speech_is_never_right(self):
        slug = "good-material"
        for said in ([row_of(slug, "CHANGE")["needs"], NOTIFICATION], [f"Large slider {NOTIFICATION}"]):
            with self.subTest(said):
                self.assertEqual(self.change(slug, phrases={"CHANGE": said}), "incomplete-notification")

    def test_a_move_back_that_did_not_read_the_page_leaves_the_change_incomplete(self):
        slug = "good-material"
        for back in ([], [NOTIFICATION], [WRONG], row_of(slug, "BACK")["hints"]):
            with self.subTest(back):
                self.assertEqual(self.change(slug, phrases={"BACK": back}), "incomplete")


@unittest.skipUnless(NODE, "needs node")
class RightThenAFailureIsRescued(WalkCase):
    def test_each_row(self):
        for slug, fail, key in (
                ("good-material", ("wait", 1), "start"),
                ("good-material", ("readState", 0), "change"),
                ("bad-stuck-step", ("previous", 0), "change"),
                ("bad-no-adjust", ("previous", 0), None),
                ("good-cupertino", ("next", 2), "moves"),
                ("bad-next-value", ("next", 4), "moves")):
            with self.subTest(slug=slug, fail=fail):
                got = run(slug, fail=fail)
                if key is None:
                    # Nothing held: only the aborted record.
                    self.assertTrue(any("[aborted]" in l for l in first_attempt(got)))
                    self.assertNotIn("wrong", verdicts(got).values())
                    continue
                self.assert_rescued(got, slug, key)


@unittest.skipUnless(NODE, "needs node")
class AnAbortedRecordCarriesNoSpeech(WalkCase):
    """An attempt that stops is recorded with one of two fixed reasons,
    never the error's text, which can quote what VoiceOver said."""

    def test_the_reason_is_fixed(self):
        for error, reason in (('expected "Large slider" got "Back button"', "a step failed"),
                              ("Timeout 30000ms exceeded", "a step timed out")):
            got = run("good-material", fail=("key", 0), error=error)
            aborted = [l for l in first_attempt(got) if "[aborted]" in l]
            self.assertEqual(len(aborted), 1)
            self.assertIn(f"| {reason} before the walk ended", aborted[0])
            self.assertFalse(any("Back button" in l or "30000" in l for l in got["lines"]))


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(WalkCase):
    """As F13's and F18's: the real walk is run with each awaited call
    failing in turn. For each wrong observation (a wrong phrase in each row
    of each example, a row in which nothing was said, a wrong state), it is
    held before the next await; a failure at any later call still prints it
    wrong; a failure at or before it prints nothing wrong; and a failure
    right after it, followed by a passing retry, gives Result FAIL."""

    def check(self, slug, key, next_call=None, **scenario):
        got = run(slug, mode="sweep", **scenario)
        self.assertIsNotNone(got["seen"], got)
        self.assertEqual(got["firstWrong"], got["seen"], "held before the next await")
        if next_call is not None:
            self.assertEqual(got["nextCall"], next_call)
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        self.assert_fails(got, slug, key)

    def test_a_wrong_phrase_in_every_row(self):
        for slug in SLUGS:
            for name in names(slug):
                with self.subTest(slug=slug, step=name):
                    self.check(slug, key_of(name), "wait", phrases={name: [WRONG]},
                               observe={"kind": "phrase", "what": f"{name}:{WRONG}"})

    def test_a_wrong_phrase_after_a_right_one(self):
        for slug, name in (("good-material", "CHANGE"), ("bad-no-adjust", "BACK"), ("good-cupertino", "MOVE4")):
            with self.subTest(slug=slug, step=name):
                self.check(slug, key_of(name), "wait", phrases={name: [row_of(slug, name)["needs"], WRONG]},
                           observe={"kind": "phrase", "what": f"{name}:{WRONG}"})

    def test_a_wrong_phrase_logged_for_a_command(self):
        slug = "good-material"
        for name in ("BACK", "MOVE1"):
            with self.subTest(name):
                self.check(slug, key_of(name), "read", heard={name: [WRONG]},
                           observe={"kind": "heard", "what": name})

    def test_a_row_in_which_nothing_was_said(self):
        for slug, name in (("good-material", "CHANGE"), ("bad-stuck-step", "CHANGE"),
                           ("bad-no-adjust", "BACK"), ("good-cupertino", "MOVE3")):
            with self.subTest(slug=slug, step=name):
                self.check(slug, key_of(name), phrases={name: []},
                           observe={"kind": "silence", "what": name})

    def test_each_wrong_state(self):
        for slug, state in (
                ("good-material", {"count": "Changes: 2", "value": "Large"}),
                ("good-material", {"count": "Changes: 0", "value": "Medium"}),
                ("good-material", {"count": "Changes: 0", "value": "Large"}),
                ("good-cupertino", {"count": "Changes: 1", "value": "67%"}),
                ("bad-next-value", {"count": "Changes: 1", "value": "Medium"}),
                ("bad-stuck-step", {"count": "Changes: 1", "value": "Large"}),
                ("bad-stuck-step", {"count": "Changes: 0", "value": "Large"}),
                ("good-material", {"count": "", "value": "Large"})):
            with self.subTest(slug=slug, state=state):
                self.check(slug, "change", "read", state=state, observe={"kind": "state"})

    def test_a_right_walk_is_never_wrong(self):
        for slug in SLUGS:
            for focus in ([True], [False, True]):
                with self.subTest(slug=slug, focus=focus):
                    got = run(slug, mode="sweep", focus=focus)
                    self.assertIsNone(got["firstWrong"])
                    self.assertEqual(got["early"], [])
                    text, _ = generate("I07", got["lines"], returncode=0, failed=[slug])
                    self.assertTrue(result(text).startswith("Result: PASS"), result(text))


if __name__ == "__main__":
    unittest.main()
