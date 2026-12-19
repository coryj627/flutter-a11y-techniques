"""F17's web VoiceOver walk through tool/voiceover_web.py, with every attempt
kept (Codex, F17 round 1, finding 1).

The walk (`walk` in web_tests/vo/f17_vo_walks.js, which the spec runs with
VoiceOver and the page) judges each capture as each phrase arrives and holds
what is already wrong (keepAttempts' `log.hold`, web_tests/vo/vo_attempts.js)
before anything else is awaited: the next move, the polling inside a
capture, the read of the "Chosen:" line, the capture after the change that
shows capture was live. These tests run that same walk with node, on
good-material, with a stand-in for VoiceOver and the page that says chosen
phrases and throws at a chosen step, under a stand-in for Playwright's
`test`; then a retry in which every row of every example is right; and feed
the lines to the tool. Wrong speech followed by any failure must fail the
run although the retry passes; right speech followed by a failure is
incomplete, and the retry rescues it. No process is started for the tool,
as in tool/test_voiceover_web_attempt_records.py, whose helpers are used."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

SLUGS = ["good-material", "good-multi", "good-cupertino", "bad-icons-unnamed",
         "bad-group-unnamed", "bad-toggle-buttons"]
HINT = "You are currently on a button. To click this button, press Control-Option-Space."
WALKS = os.path.join(VO, "f17_vo_walks.js")

# good-material's walk, every step right, as F17's recordings heard it: what
# VoiceOver says after each action of the walk, in order: the first segment
# given focus, the move back, four moves, the first segment given focus
# again, the change (silent, FL-680), the move after it that shows capture
# was live.
RIGHT = [
    ["Day button Calendar view group", HINT],
    ["Calendar view group"],
    ["Day button", HINT],
    ["Week current item button"],
    ["Month button"],
    ["Year dimmed button", "You are currently on a button. This item is dimmed."],
    ["Day button Calendar view group"],
    [],
    ["Calendar view group"],
]
NAMES = ["START", "BACK", "MOVE1", "MOVE2", "MOVE3", "MOVE4", "REFOCUS", "CHANGE", "LIVE"]
START, BACK, MOVE1, MOVE2, MOVE3, MOVE4, REFOCUS, CHANGE, LIVE = range(9)


def node(code):
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.splitlines()


def run(steps, fail, chosen="Chosen: Day"):
    """The lines of a first attempt on good-material in which VoiceOver says
    `steps[i]` after the walk's action i, one phrase a poll, and which fails
    at `fail`: ("action", i), the action i throws; ("poll", i), the polling
    throws once step i's phrases have all been read; ("chosen",), the read
    of the "Chosen:" line throws; ("none",), nothing throws. Then the
    attempt's end as a failed test, and a second attempt in which every row
    of every example is right."""
    code = (f"import * as w from {json.dumps(WALKS)};\n"
            f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
            "let hook = null; let retry = 0;\n"
            "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
            "const begin = keepAttempts(test, w.abortedRecord);\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            f"const steps = {json.dumps(steps)};\n"
            f"const fail = {json.dumps(list(fail))};\n"
            "let step = -1; let poll = 0; let clock = 0; let last = '';\n"
            "const act = async () => {\n"
            "  step += 1; poll = 0;\n"
            "  if (fail[0] === 'action' && fail[1] === step) throw new Error(`action ${step} failed`);\n"
            "};\n"
            "const readPhrase = async () => {\n"
            "  const said = steps[step] ?? [];\n"
            "  if (step >= 0 && said.length > 0) last = said[Math.min(poll, said.length - 1)];\n"
            "  return last;\n"
            "};\n"
            "const wait = async () => {\n"
            "  poll += 1; clock += 50;\n"
            "  if (fail[0] === 'poll' && fail[1] === step && poll >= (steps[step] ?? []).length) {\n"
            "    throw new Error('page.waitForTimeout: the page closed');\n"
            "  }\n"
            "};\n"
            "const log = begin('chromium', 'good-material');\n"
            "try {\n"
            "  await w.walk({ browser: 'chromium', slug: 'good-material', log, readPhrase, wait,\n"
            "    now: () => clock, quiet: async () => {},\n"
            "    focusFirst: act, previous: act, next: act, act,\n"
            "    readChosen: async () => {\n"
            "      if (fail[0] === 'chosen') throw new Error('locator.textContent: the page closed');\n"
            f"      return {json.dumps(chosen)};\n"
            "    } });\n"
            "  await hook({}, { status: 'failed', error: { message: 'an expectation failed' } });\n"
            "} catch (e) {\n"
            "  await hook({}, { status: 'failed', error: { message: e.message } });\n"
            "}\n"
            "retry = 1;\n"
            f"for (const slug of {json.dumps(SLUGS)}) {{\n"
            "  const l = begin('chromium', slug);\n"
            "  for (const key of ['start', 'back', 'moves', 'change']) {\n"
            "    l.print(w.record('chromium', `${slug}-${key}`, ['x'], right), key);\n"
            "  }\n"
            "  l.done();\n"
            "  await hook({}, { status: 'passed' });\n"
            "}\n")
    return node(code)


def with_steps(**changes):
    """RIGHT with the steps named in `changes` (START, MOVE2, ...) replaced."""
    steps = [list(s) for s in RIGHT]
    for name, said in changes.items():
        steps[NAMES.index(name)] = said
    return steps


def run_tool(steps, fail, **kw):
    return generate("F17", run(steps, fail, **kw), returncode=0, failed=["good-material"])


def first_attempt(lines):
    return [l for l in lines if "[attempt 1]" in l]


def verdicts(lines):
    return [l.split(" [verdict ")[1].split("]")[0] for l in first_attempt(lines) if " [verdict " in l]


def section(text, key):
    """The Retried table of `key` (e.g. good-material-moves), or ''."""
    body = retried(text)
    head = f"### `{key}` (chromium)"
    if head not in body:
        return ""
    return body.split(head, 1)[1].split("\n### ", 1)[0]


@unittest.skipUnless(NODE, "needs node")
class TheWalkItselfIsRight(unittest.TestCase):
    def test_a_walk_with_every_step_right_ends_and_prints_four_right_records(self):
        lines = run(RIGHT, ("none",))
        self.assertEqual(verdicts(lines), ["right", "right", "right", "right"], lines)
        self.assertFalse(any("[aborted]" in l for l in first_attempt(lines)), lines)


@unittest.skipUnless(NODE, "needs node")
class WrongSpeechThenAFailureFailsTheRun(unittest.TestCase):
    """Wrong speech, then a failure before the row is printed whole, then a
    retry that passes: Result FAIL, with the wrong attempt in Retried."""

    def assert_fails(self, text, status, key):
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", section(text, key), retried(text))

    def test_a_wrong_move_then_the_next_move_fails(self):
        text, status = run_tool(with_steps(MOVE1=["Back button"]), ("action", MOVE2))
        self.assert_fails(text, status, "good-material-moves")

    def test_a_wrong_move_after_right_ones_then_the_next_move_fails(self):
        text, status = run_tool(with_steps(MOVE2=["Week button"]), ("action", MOVE3))
        self.assert_fails(text, status, "good-material-moves")

    def test_a_move_that_said_nothing_then_the_next_move_fails(self):
        text, status = run_tool(with_steps(MOVE2=[]), ("action", MOVE3))
        self.assert_fails(text, status, "good-material-moves")

    def test_a_wrong_phrase_in_a_move_then_the_polling_fails(self):
        text, status = run_tool(with_steps(MOVE2=["Week current item button", "Back button"]),
                                ("poll", MOVE2))
        self.assert_fails(text, status, "good-material-moves")

    def test_a_wrong_first_segment_then_the_polling_fails(self):
        text, status = run_tool(with_steps(START=["Day radio button Calendar view group"]),
                                ("poll", START))
        self.assert_fails(text, status, "good-material-start")

    def test_a_wrong_move_back_then_the_polling_fails(self):
        text, status = run_tool(with_steps(BACK=["Example heading level 2"]), ("poll", BACK))
        self.assert_fails(text, status, "good-material-back")

    def test_an_announced_change_then_the_polling_fails(self):
        text, status = run_tool(with_steps(CHANGE=["Day current item button"]), ("poll", CHANGE))
        self.assert_fails(text, status, "good-material-change")

    def test_an_announced_change_then_the_read_of_the_chosen_line_fails(self):
        text, status = run_tool(with_steps(CHANGE=["Day current item button"]), ("chosen",))
        self.assert_fails(text, status, "good-material-change")

    def test_an_announced_change_then_the_liveness_capture_fails(self):
        text, status = run_tool(with_steps(CHANGE=["Day current item button"]), ("action", LIVE))
        self.assert_fails(text, status, "good-material-change")

    def test_an_announced_change_then_the_liveness_polling_fails(self):
        text, status = run_tool(with_steps(CHANGE=["Day current item button"]), ("poll", LIVE))
        self.assert_fails(text, status, "good-material-change")

    def test_an_announced_change_of_a_segment_not_chosen_stays_wrong(self):
        # A wrong verdict is final: the "Chosen:" line read afterwards does
        # not turn it into incomplete.
        text, status = run_tool(with_steps(CHANGE=["Day current item button"]), ("none",),
                                chosen="Chosen: Week")
        self.assert_fails(text, status, "good-material-change")

    def test_the_held_record_comes_before_the_aborted_record(self):
        lines = first_attempt(run(with_steps(MOVE1=["Back button"]), ("action", MOVE2)))
        self.assertTrue(lines[-2].startswith(
            "F17VO chromium good-material-moves [verdict wrong] [attempt 1] | move 1: Back button"), lines)
        self.assertTrue(lines[-1].startswith("F17VO chromium good-material [aborted] [attempt 1] | "), lines)


@unittest.skipUnless(NODE, "needs node")
class RightSpeechThenAFailureIsRescued(unittest.TestCase):
    """Right speech, then a failure: incomplete, and the passing retry
    rescues the run."""

    def assert_rescued(self, text, status, key):
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete |", section(text, key), retried(text))
        self.assertNotIn("| wrong |", retried(text))

    def test_right_moves_then_the_next_move_fails(self):
        text, status = run_tool(RIGHT, ("action", MOVE3))
        self.assert_rescued(text, status, "good-material-moves")

    def test_a_right_phrase_in_a_move_then_the_polling_fails(self):
        text, status = run_tool(RIGHT, ("poll", MOVE2))
        self.assert_rescued(text, status, "good-material-moves")

    def test_only_a_hint_in_a_move_then_the_polling_fails(self):
        # Missing speech is judged only once the capture has ended.
        text, status = run_tool(with_steps(MOVE3=[HINT]), ("poll", MOVE3))
        self.assert_rescued(text, status, "good-material-moves")

    def test_a_right_first_segment_then_the_polling_fails(self):
        text, status = run_tool(RIGHT, ("poll", START))
        self.assert_rescued(text, status, "good-material-start")

    def test_a_silent_change_then_the_read_of_the_chosen_line_fails(self):
        text, status = run_tool(RIGHT, ("chosen",))
        self.assert_rescued(text, status, "good-material-change")

    def test_a_silent_change_then_the_liveness_capture_fails(self):
        text, status = run_tool(RIGHT, ("action", LIVE))
        self.assert_rescued(text, status, "good-material-change")


@unittest.skipUnless(NODE, "needs node")
class TheChosenLineIsHeldOnceRead(unittest.TestCase):
    """The walk's one observation that is not speech: the "Chosen:" line,
    read after the change. A line that does not read the first segment
    chosen is incomplete in judgeChange, never wrong (VoiceOver's press may
    not have reached the page), so it cannot fail the run; it is held as
    soon as it is read, so that an attempt stopped by the liveness capture
    shows it, and judged the same as on a walk that ends."""

    def test_a_line_not_chosen_then_the_liveness_capture_fails_is_held_with_it(self):
        lines = first_attempt(run(RIGHT, ("action", LIVE), chosen="Chosen: Week"))
        held = next(l for l in lines if "good-material-change" in l)
        self.assertIn("[verdict incomplete]", held)
        self.assertIn("; then Chosen: Week (incomplete:", held)
        self.assertIn('the segment was not chosen: "Chosen: Week"', held)

    def test_a_line_not_chosen_on_a_walk_that_ends_is_judged_the_same(self):
        lines = first_attempt(run(RIGHT, ("none",), chosen="Chosen: Week"))
        row = next(l for l in lines if "good-material-change" in l)
        self.assertIn("[verdict incomplete]", row)
        self.assertIn('the segment was not chosen: "Chosen: Week"', row)

    def test_a_chosen_line_then_the_liveness_capture_fails_is_incomplete_and_rescued(self):
        text, status = run_tool(RIGHT, ("poll", LIVE))
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertIn("then Chosen: Day", section(text, "good-material-change"))


@unittest.skipUnless(NODE, "needs node")
class SpeechThatReturnsToTheBaselineIsKept(unittest.TestCase):
    """Codex, F11 round 2, as an addendum to F17's round 1: only the
    unchanged phrase from before the action is left out; speech that moves
    on and then comes back to it is a new phrase, judged and held."""

    def test_capture_keeps_a_return_to_the_phrase_from_before(self):
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                "const said = ['A', 'A', 'B', 'B', 'A', ''];\n"
                "let i = 0; let clock = 0;\n"
                "const out = await w.capture({ readPhrase: async () => said[Math.min(i, said.length - 1)],\n"
                "  wait: async () => { i += 1; clock += 50; }, action: async () => { i = 1; },\n"
                "  ms: 300, now: () => clock });\n"
                "console.log(JSON.stringify(out));\n")
        self.assertEqual(json.loads(node(code)[0]), {"before": "A", "phrases": ["B", "A"]})

    # Move 1 ends on "Day button", the phrase from before move 2; move 2
    # reads Week, then Day again: the cursor went back.
    BACK_TO_DAY = {"MOVE1": ["Day button"], "MOVE2": ["Week current item button", "Day button"]}

    def test_a_move_that_returns_to_the_phrase_from_before_is_wrong(self):
        lines = run(with_steps(**self.BACK_TO_DAY), ("none",))
        moves = next(l for l in first_attempt(lines) if "good-material-moves" in l)
        self.assertIn("[verdict wrong]", moves)
        self.assertIn("move 2: Week current item button / Day button", moves)

    def test_a_return_to_the_phrase_from_before_then_the_polling_fails_fails_the_run(self):
        text, status = run_tool(with_steps(**self.BACK_TO_DAY), ("poll", MOVE2))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", section(text, "good-material-moves"), retried(text))


NOTIFICATION = "Claude, Done group, To open the notifications menu, press Control-Option-N."
GROUP_HINT = "You are currently on a group, inside of web content."


@unittest.skipUnless(NODE, "needs node")
class TheMoveAfterTheChangeIsJudged(unittest.TestCase):
    """Codex, F17 round 2, finding 2: the move after the change (VO-Left
    from the first segment) shows the change's capture was live only when
    it reads what the move back read there in F17's recordings (backForms:
    "Calendar view group"); a notification alone or VoiceOver's hint alone
    is not live, and anything else is wrong, held before the walk ends."""

    def change_row(self, lines):
        return next(l for l in first_attempt(lines) if "good-material-change" in l)

    def test_a_notification_alone_is_not_live(self):
        row = self.change_row(run(with_steps(LIVE=[NOTIFICATION]), ("none",)))
        self.assertIn("[verdict incomplete-notification]", row)

    def test_a_hint_alone_is_not_live(self):
        row = self.change_row(run(with_steps(LIVE=[GROUP_HINT]), ("none",)))
        self.assertIn("[verdict incomplete]", row)

    def test_nothing_is_not_live(self):
        row = self.change_row(run(with_steps(LIVE=[]), ("none",)))
        self.assertIn("[verdict incomplete]", row)

    def test_the_group_with_its_hint_is_live(self):
        row = self.change_row(run(with_steps(LIVE=["Calendar view group", GROUP_HINT]), ("none",)))
        self.assertIn("[verdict right]", row)

    def test_a_not_live_change_is_rescued_by_the_retry(self):
        for live in ([NOTIFICATION], [GROUP_HINT], []):
            text, status = run_tool(with_steps(LIVE=live), ("none",))
            self.assertTrue(result(text).startswith("Result: PASS"), (live, result(text)))

    def test_a_wrong_move_after_the_change_is_wrong(self):
        row = self.change_row(run(with_steps(LIVE=["Example heading level 2"]), ("none",)))
        self.assertIn("[verdict wrong]", row)

    def test_a_wrong_move_after_the_change_then_the_polling_fails_fails_the_run(self):
        text, status = run_tool(with_steps(LIVE=["Example heading level 2"]), ("poll", LIVE))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", section(text, "good-material-change"), retried(text))

    def test_a_wrong_move_after_the_change_stays_wrong_when_the_segment_was_not_chosen(self):
        row = self.change_row(run(with_steps(LIVE=["Example heading level 2"]), ("none",), chosen="Chosen: Week"))
        self.assertIn("[verdict wrong]", row)


# The walk with every call it awaits counted, failing at call `fail`
# (0: none), on good-material or `slug`, as `run` but in one node process for every
# `fail` in turn; each run's attempt lines, the calls by name, and the call
# at which the observation `observe` was made: the read that returned the
# phrase `bad`, or, for silence, the last call of step `step`'s capture
# (the wait that ends it).
SWEEP = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
const steps = __STEPS__;
const observe = __OBSERVE__;
async function once(failAt) {
  let hook = null;
  const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry: 0 }) };
  const begin = keepAttempts(test, w.abortedRecord);
  const out = [];
  const original = console.log; console.log = (l) => out.push(l);
  let n = 0; let step = -1; let poll = 0; let clock = 0; let last = ''; let seen = null;
  const calls = []; const actionAt = [];
  const call = (name) => { n += 1; calls.push(name); if (n === failAt) throw new Error(`call ${n} (${name}) failed`); };
  const act = (name) => async () => { call(name); step += 1; poll = 0; actionAt.push(n); };
  const readPhrase = async () => {
    call('read');
    const said = steps[step] ?? [];
    if (step >= 0 && said.length > 0) last = said[Math.min(poll, said.length - 1)];
    if (observe.bad !== undefined && last === observe.bad && step === observe.step && seen === null) seen = n;
    return last;
  };
  const wait = async () => { call('wait'); poll += 1; clock += 50; };
  const log = begin('chromium', __SLUG__);
  try {
    await w.walk({ browser: 'chromium', slug: __SLUG__, log, readPhrase, wait, now: () => clock,
      quiet: async () => call('quiet'), focusFirst: act('focus'), previous: act('previous'), next: act('next'),
      act: act('act'), readChosen: async () => { call('chosen'); return __CHOSEN__; } });
    await hook({}, { status: 'passed' });
  } catch (e) {
    await hook({}, { status: 'failed', error: { message: e.message } });
  }
  console.log = original;
  // The capture's end: the last wait before the next step's action.
  if (observe.bad === undefined) {
    const next = actionAt[observe.step + 1] ?? n + 1;
    seen = calls.lastIndexOf('wait', next - 2) + 1;
  }
  return { lines: out, calls, seen, n };
}
const full = await once(0);
const runs = [];
for (let k = 1; k <= full.n; k++) runs.push(await once(k));
console.log(JSON.stringify({ full, runs: runs.map((r, i) => ({ k: i + 1, lines: r.lines })) }));
"""


def sweep(steps, observe, chosen="Chosen: Day", slug="good-material"):
    code = (SWEEP.replace("__WALKS__", json.dumps(WALKS))
            .replace("__ATTEMPTS__", json.dumps(os.path.join(VO, "vo_attempts.js")))
            .replace("__STEPS__", json.dumps(steps)).replace("__OBSERVE__", json.dumps(observe))
            .replace("__CHOSEN__", json.dumps(chosen)).replace("__SLUG__", json.dumps(slug)))
    return json.loads(node(code)[0])


def is_wrong(lines):
    return any("[verdict wrong]" in l for l in lines)


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(unittest.TestCase):
    """The sweep, proved rather than listed (Codex, F17 round 2, after
    F11's test of the same name): the real walk() is run failing at each of
    the calls it awaits in turn. For each observation that is wrong, a
    failure at any call after it prints it wrong, and fails the run when a
    retry passes; a failure at or before it prints nothing wrong; and the
    walk that ends prints the row wrong too, never weaker than what was
    held (Codex, F12 round 4)."""

    def check(self, steps, observe, key, slug="good-material", **kw):
        got = sweep(steps, observe, slug=slug, **kw)
        seen = got["full"]["seen"]
        self.assertIsNotNone(seen)
        early = [r["k"] for r in got["runs"] if r["k"] <= seen and is_wrong(r["lines"])]
        missing = [r["k"] for r in got["runs"] if r["k"] > seen and not is_wrong(r["lines"])]
        self.assertEqual(early, [], "a wrong record before its observation")
        self.assertEqual(missing, [], "an await whose failure lost the wrong record")
        row = next(l for l in got["full"]["lines"] if f"{slug}-{key} " in l)
        self.assertIn("[verdict wrong]", row, "the walk that ends printed it weaker than held")
        after = next(r for r in got["runs"] if r["k"] == seen + 1)
        lines = [l.replace("] | ", "] [attempt 1] | ", 1) for l in after["lines"]]
        text, status = generate("F17", lines + retry_lines(), returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)

    def test_a_wrong_first_segment(self):
        self.check(with_steps(START=["Day radio button Calendar view group"]),
                   {"step": START, "bad": "Day radio button Calendar view group"}, "start")

    def test_a_wrong_move_back(self):
        self.check(with_steps(BACK=["Example heading level 2"]),
                   {"step": BACK, "bad": "Example heading level 2"}, "back")

    def test_a_wrong_phrase_in_a_move(self):
        self.check(with_steps(MOVE2=["Week current item button", "Back button"]),
                   {"step": MOVE2, "bad": "Back button"}, "moves")

    def test_a_silent_move(self):
        self.check(with_steps(MOVE3=[]), {"step": MOVE3}, "moves")

    def test_a_move_back_to_the_phrase_from_before(self):
        self.check(with_steps(MOVE1=["Day button"], MOVE2=["Week current item button", "Day button"]),
                   {"step": MOVE2, "bad": "Day button"}, "moves")

    def test_the_dimmed_hint_on_an_enabled_segment(self):
        dimmed = "You are currently on a button. This item is dimmed."
        self.check(with_steps(MOVE3=["Month button", dimmed]), {"step": MOVE3, "bad": dimmed}, "moves")

    def test_an_announced_change(self):
        self.check(with_steps(CHANGE=["Day current item button"]),
                   {"step": CHANGE, "bad": "Day current item button"}, "change")

    def test_an_announced_change_of_a_segment_not_chosen(self):
        self.check(with_steps(CHANGE=["Day current item button"]),
                   {"step": CHANGE, "bad": "Day current item button"}, "change", chosen="Chosen: Week")

    def test_a_wrong_move_after_the_change(self):
        self.check(with_steps(LIVE=["Example heading level 2"]),
                   {"step": LIVE, "bad": "Example heading level 2"}, "change")

    # good-multi, whose segments are named by their tooltips: VoiceOver
    # reads the first segment given focus with the group it enters, then
    # the tooltip's text, and each move as the name twice, then once.
    # Codex, F17 round 3: the tooltip's phrases are allowed only besides
    # the announcement, never in its place.
    MULTI = [
        ["Bold button Text style group", "Bold", HINT],
        ["Text style group"],
        ["Bold Bold", "Bold", HINT],
        ["Italic Italic", "Italic"],
        ["Underline Underline", "Underline"],
        ["Bold button Text style group"],
        [],
        ["Text style group"],
    ]

    def multi(self, **changes):
        steps = [list(x) for x in self.MULTI]
        for i, said in changes.items():
            steps[int(i[1:])] = said
        return steps

    def test_good_multi_right_is_never_wrong(self):
        got = sweep(self.MULTI, {"step": 7, "bad": "never said"}, chosen="Chosen: Bold, Italic", slug="good-multi")
        self.assertEqual([r["k"] for r in got["runs"] if is_wrong(r["lines"])], [])
        self.assertEqual(verdicts([l.replace("] | ", "] [attempt 1] | ", 1) for l in got["full"]["lines"]]),
                         ["right", "right", "right", "right"])

    def test_good_multi_a_first_segment_heard_only_as_its_tooltip(self):
        self.check(self.multi(s0=["Bold", HINT]), {"step": 0}, "start", slug="good-multi",
                   chosen="Chosen: Bold, Italic")

    def test_good_multi_a_first_segment_heard_only_as_its_name_twice(self):
        self.check(self.multi(s0=["Bold Bold", "Bold"]), {"step": 0}, "start", slug="good-multi",
                   chosen="Chosen: Bold, Italic")

    def test_good_multi_a_move_heard_only_as_its_tooltip(self):
        self.check(self.multi(s3=["Italic"]), {"step": 3}, "moves", slug="good-multi",
                   chosen="Chosen: Bold, Italic")

    def test_a_dimmed_year_heard_only_as_the_hint(self):
        self.check(with_steps(MOVE4=["You are currently on a button. This item is dimmed."]), {"step": MOVE4}, "moves")

    def test_a_right_walk_is_never_wrong_and_a_stopped_one_is_rescued(self):
        got = sweep(RIGHT, {"step": LIVE, "bad": "never said"})
        self.assertEqual([r["k"] for r in got["runs"] if is_wrong(r["lines"])], [])
        self.assertEqual(verdicts([l.replace("] | ", "] [attempt 1] | ", 1) for l in got["full"]["lines"]]),
                         ["right", "right", "right", "right"])
        self.assertGreater(got["full"]["n"], 300)
        mid = got["runs"][len(got["runs"]) // 2]
        lines = [l.replace("] | ", "] [attempt 1] | ", 1) for l in mid["lines"]]
        self.assertTrue(any("[aborted]" in l for l in lines), lines)
        text, status = generate("F17", lines + retry_lines(), returncode=0, failed=["good-material"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))

    def test_the_first_segment_given_focus_again_is_not_captured(self):
        # Codex, F17 round 2, finding 1: no committed recording has what
        # VoiceOver says there, so it is not captured or judged. Between
        # that focus and VO-Space the walk only waits for quiet and reads
        # the phrase from before the change's capture.
        calls = sweep(RIGHT, {"step": LIVE, "bad": "never said"})["full"]["calls"]
        second_focus = [i for i, c in enumerate(calls) if c == "focus"][1]
        act = calls.index("act")
        self.assertEqual(calls[second_focus + 1:act], ["quiet", "read"])


def retry_lines():
    """A second attempt in which every row of every example is right."""
    code = (f"import * as w from {json.dumps(WALKS)};\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            f"for (const slug of {json.dumps(SLUGS)}) {{\n"
            "  for (const key of ['start', 'back', 'moves', 'change']) {\n"
            "    console.log(w.record('chromium', `${slug}-${key}`, ['x'], right).replace('] | ', '] [attempt 2] | '));\n"
            "  }\n"
            "}\n")
    return node(code)


if __name__ == "__main__":
    unittest.main()
