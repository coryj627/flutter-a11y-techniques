"""F11's web VoiceOver moves through tool/voiceover_web.py, with every
attempt kept (Codex, F11 round 1, findings 1 and 2).

The spec judges the moves from the start thumb after each capture and holds
that verdict (holdMoves in web_tests/vo/f11_vo_walks.js) before it awaits the
next move, so that an attempt stopped by a failed capture still prints what
it heard. These tests run F11's own record functions and keepAttempts
(web_tests/vo/vo_attempts.js) with node, under a stand-in for Playwright's
`test`: a first attempt on good-material, then a retry in which every row
of every walk is right, and feed the lines to the tool. A wrong move must
fail the run whatever follows it, a failed capture, a move that heard only
VoiceOver's hint, or a notification; an attempt that is only incomplete is
rescued by the retry. No process is started for the tool, as in
tool/test_voiceover_web_attempt_records.py, whose helpers are used."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

# The walks file under test; F11_WALKS names another copy, for a mutation
# check (the default is the spec's own).
WALKS = os.environ.get("F11_WALKS") or os.path.join(VO, "f11_vo_walks.js")

SLUGS = ["good-material", "bad-merged", "bad-percent-value", "plain-flutter-shape",
         "plain-labelled-thumbs"]
TEXT_HINT = ("You are currently on a selectable text, inside of web content. To exit this web "
             "area, press Control-Option-Shift-Up Arrow.")


def run(first_attempt):
    """The lines of a first attempt on good-material, its start thumb read
    right, then the script `first_attempt`, with `w` (f11_vo_walks.js) and
    `log` from keepAttempts, then the attempt's end as a failed test; then a
    second attempt in which every row of every walk is right."""
    code = (f"import * as w from {json.dumps(WALKS)};\n"
            f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
            "let hook = null; let retry = 0;\n"
            "const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };\n"
            "const begin = keepAttempts(test, w.abortedRecord);\n"
            "const right = { verdict: 'right', reason: 'r' };\n"
            "let log = begin('chromium', 'good-material');\n"
            "log.print(w.record('chromium', 'good-material-start', ['$200 slider Price group'], right));\n"
            + first_attempt +
            "await hook({}, { status: 'failed', error: { message: 'the capture failed' } });\n"
            "retry = 1;\n"
            f"for (const slug of {json.dumps(SLUGS)}) {{\n"
            "  log = begin('chromium', slug);\n"
            "  log.print(w.record('chromium', `${slug}-start`, ['x slider'], right));\n"
            "  log.print(w.record('chromium', `${slug}-moves`, ['Changes: 0'], right), 'moves');\n"
            "  log.print(w.record('chromium', `${slug}-tab`, ['x slider'], right));\n"
            "  log.done();\n"
            "  await hook({}, { status: 'passed' });\n"
            "}\n")
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                         check=True)
    return out.stdout.splitlines()


def moves_then_failed_capture(moves):
    """The moves `moves`, each held as the spec holds it after its capture
    (holdMoves), then a capture that throws."""
    return ("const moves = [];\n"
            f"for (const m of {json.dumps(moves)}) {{\n"
            "  moves.push(m);\n"
            "  w.holdMoves({ browser: 'chromium', slug: 'good-material', moves, log });\n"
            "}\n")


def complete_walk(moves):
    """The moves `moves`, held after each capture, then the whole walk
    judged and printed in place of the held record, and the attempt ended,
    as the spec does before its assertions fail the test."""
    return (moves_then_failed_capture(moves)
            + "log.print(w.record('chromium', 'good-material-moves', moves.map((m) => m.join(' + ') || '(nothing)'), "
              "w.judgeMoves('good-material', moves)), 'moves');\n"
            + "log.done();\n")


def polling_fails_after(phrases, hold):
    """A capture through F11's capture (f11_vo_walks.js) that reads
    `phrases` one a poll, each held by the JavaScript `hold` (a function of
    the capture so far) as the spec holds it, and whose polling wait throws
    after the last of them: the capture never returns."""
    return ("let polls = 0;\n"
            f"const said = ['', ...{json.dumps(phrases)}];\n"
            "const readPhrase = async () => said[Math.min(polls, said.length - 1)];\n"
            "const wait = async () => { polls += 1; if (polls >= said.length) throw new Error('page.waitForTimeout: the page closed'); };\n"
            "try {\n"
            f"  await w.capture({{ readPhrase, wait, action: async () => {{}}, ms: 60000, onPhrase: {hold} }});\n"
            "} catch (e) {}\n")


def run_tool(script):
    return generate("F11", run(script), returncode=0, failed=["good-material"])


@unittest.skipUnless(NODE, "needs node")
class AWrongMoveSurvivesAFailedCapture(unittest.TestCase):
    def test_the_held_moves_are_printed_wrong_before_the_aborted_record(self):
        lines = run(moves_then_failed_capture([["Back button"]]))
        first = [l for l in lines if "[attempt 1]" in l]
        self.assertEqual(len(first), 3, first)
        self.assertTrue(first[1].startswith(
            "F11VO chromium good-material-moves [verdict wrong] [attempt 1] | Back button"), first[1])
        self.assertTrue(first[2].startswith("F11VO chromium good-material [aborted] [attempt 1] | "))

    def test_a_wrong_move_then_a_failed_capture_then_a_passing_retry_fails(self):
        text, status = run_tool(moves_then_failed_capture([["Back button"]]))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("### `good-material-moves` (chromium)", retried(text))
        self.assertIn("| 1 | wrong | Back button", retried(text))

    def test_a_wrong_move_after_a_right_one_then_a_failed_capture_fails(self):
        text, status = run_tool(moves_then_failed_capture([["$600 slider"], ["Back button"]]))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)

    def test_right_moves_then_a_failed_capture_are_incomplete_and_rescued(self):
        text, status = run_tool(moves_then_failed_capture([["$600 slider"], ["end of Price group"]]))
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete | $600 slider / end of Price group", retried(text))


@unittest.skipUnless(NODE, "needs node")
class AWrongMoveSurvivesAnUnknownMove(unittest.TestCase):
    def test_a_hint_only_move_then_a_wrong_move_then_a_passing_retry_fails(self):
        text, status = run_tool(complete_walk(
            [["$600 slider"], [TEXT_HINT], ["Back button"], ["Changes: 0"]]))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", retried(text))

    def test_a_notification_spoiled_move_then_a_wrong_move_then_a_passing_retry_fails(self):
        text, status = run_tool(complete_walk(
            [["$600 slider"], ["Claude, Done end of Price group"], ["Back button"], ["Changes: 0"]]))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)

    def test_a_hint_only_move_in_a_walk_otherwise_right_is_incomplete_and_rescued(self):
        text, status = run_tool(complete_walk(
            [["$600 slider"], ["end of Price group"], [TEXT_HINT], ["Changes: 0"]]))
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete |", retried(text))


@unittest.skipUnless(NODE, "needs node")
class AWrongPhraseSurvivesAPollingFailure(unittest.TestCase):
    """Codex, F11 round 2: a forbidden phrase is held as soon as it is
    captured, before the polling, which then throws."""

    MOVE = "(sofar) => w.holdMoves({ browser: 'chromium', slug: 'good-material', moves: [...moves, sofar], log })"

    def moves_capture(self, prior, phrases):
        return ("const moves = [];\n"
                f"for (const m of {json.dumps(prior)}) {{ moves.push(m); "
                "w.holdMoves({ browser: 'chromium', slug: 'good-material', moves, log }); }\n"
                + polling_fails_after(phrases, self.MOVE))

    def test_a_forbidden_phrase_then_a_polling_failure_then_a_passing_retry_fails(self):
        text, status = run_tool(self.moves_capture([["$600 slider"]], ["Back button"]))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong | $600 slider / Back button", retried(text))

    def test_the_held_record_names_the_phrase_before_the_aborted_record(self):
        lines = run(self.moves_capture([], ["Back button"]))
        first = [l for l in lines if "[attempt 1]" in l]
        self.assertTrue(first[1].startswith(
            "F11VO chromium good-material-moves [verdict wrong] [attempt 1] | Back button"), first)
        self.assertTrue(first[2].startswith("F11VO chromium good-material [aborted] [attempt 1] | "))

    def test_a_right_phrase_then_a_polling_failure_is_incomplete_and_rescued(self):
        text, status = run_tool(self.moves_capture([], ["$600 slider"]))
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| 1 | incomplete | $600 slider", retried(text))

    def test_a_forbidden_phrase_on_tab_then_a_polling_failure_fails(self):
        hold = "(phrases) => w.holdCapture({ browser: 'chromium', slug: 'good-material', key: 'tab', phrases, log })"
        text, status = run_tool(polling_fails_after(["$600 slider", "Back button"], hold))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("### `good-material-tab` (chromium)", retried(text))

    def test_a_missing_thumb_is_not_judged_before_the_capture_ends(self):
        # "Price group" alone is allowed so far: the thumb's reading may
        # still come, so the stopped capture is incomplete, not wrong.
        hold = "(phrases) => w.holdCapture({ browser: 'chromium', slug: 'good-material', key: 'tab', phrases, log })"
        text, status = run_tool(polling_fails_after(["Price group"], hold))
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)


def capture_script(baseline, phrases, hold, fail):
    """F11's capture with VoiceOver's phrase `baseline` before the action,
    then `phrases`, one a poll, each new one held by `hold`; with `fail`,
    the polling wait throws after the last, and otherwise the capture ends
    there (its clock runs out) and `result` is what it returned."""
    return ("let polls = 0; let result = null;\n"
            f"const said = [{json.dumps(baseline)}, ...{json.dumps(phrases)}];\n"
            "const readPhrase = async () => said[Math.min(polls, said.length - 1)];\n"
            "const wait = async () => { polls += 1; "
            + ("if (polls >= said.length) throw new Error('page.waitForTimeout: the page closed'); };\n" if fail
               else "};\n")
            # The clock is the number of polls: the first poll reads the
            # baseline again, then one phrase a poll.
            + "const now = () => polls;\n"
            "try {\n"
            f"  result = await w.capture({{ readPhrase, wait, action: async () => {{}}, ms: said.length, now, onPhrase: {hold} }});\n"
            "} catch (e) {}\n")


def node(script):
    code = f"import * as w from {json.dumps(WALKS)};\n" + script
    return subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                          check=True).stdout


@unittest.skipUnless(NODE, "needs node")
class AReturnToTheBaselineIsCaptured(unittest.TestCase):
    """Codex, F11 round 2: the phrase from before the action is left out
    only while it is unchanged; VoiceOver coming back to it later, the
    start thumb read again after Tab, is a phrase of the capture."""

    TAB = "(phrases) => w.holdCapture({ browser: 'chromium', slug: 'good-material', key: 'tab', phrases, log })"
    SEQUENCE = ("$200 slider", ["$600 slider", "$200 slider"])

    def test_the_capture_keeps_the_return_and_tab_is_judged_wrong(self):
        out = node("const log = { hold() {} };\n"
                   + capture_script(self.SEQUENCE[0], self.SEQUENCE[1], self.TAB, fail=False)
                   + "console.log(JSON.stringify(result.phrases));\n"
                   "console.log(w.judgeTab('good-material', result.phrases).verdict);\n")
        phrases, verdict = out.strip().splitlines()
        self.assertEqual(json.loads(phrases), ["$600 slider", "$200 slider"])
        self.assertEqual(verdict, "wrong")

    def test_the_unchanged_baseline_alone_is_left_out(self):
        out = node("const log = { hold() {} };\n"
                   + capture_script("$200 slider", ["$200 slider", "$600 slider", "$600 slider"], self.TAB,
                                    fail=False)
                   + "console.log(JSON.stringify(result.phrases));\n")
        self.assertEqual(json.loads(out), ["$600 slider"])

    def test_the_return_then_a_polling_failure_then_a_passing_retry_fails(self):
        text, status = run_tool(capture_script(self.SEQUENCE[0], self.SEQUENCE[1], self.TAB, fail=True))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong | $600 slider / $200 slider", retried(text))

    def test_a_move_back_to_the_start_thumb_then_a_polling_failure_fails(self):
        move = ("(sofar) => w.holdMoves({ browser: 'chromium', slug: 'good-material', "
                "moves: [sofar], log })")
        text, status = run_tool(capture_script("$200 slider Price group", ["$600 slider", "$200 slider Price group"],
                                               move, fail=True))
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)


# The spec's walk (walk() in f11_vo_walks.js) on good-material against a
# stand-in for the page and VoiceOver: each action (focusStart, next,
# pressTab) starts a scene, whose phrases VoiceOver says one a poll; every
# call the walk awaits (read, wait, focusStart, next, pressTab, settle) is
# traced, and the call numbered `failAt` throws instead.
SWEEP = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;

function stage(scn, failAt) {
  const trace = [];
  let spoken = 'Example heading level 2';
  let scene = []; let at = 0; let clock = 0;
  const queues = { focusStart: [...scn.focus], next: [...scn.moves], pressTab: [...scn.tab] };
  const call = (name, phrase) => {
    trace.push({ name, phrase });
    if (trace.length === failAt) throw new Error(`injected failure at call ${failAt} (${name})`);
  };
  const act = (name) => async () => { call(name); scene = queues[name].shift() ?? []; at = 0; };
  return { trace, env: {
    readPhrase: async () => { call('read', spoken); return spoken; },
    wait: async () => { call('wait'); clock += 50; if (at < scene.length) spoken = scene[at++]; },
    focusStart: act('focusStart'), next: act('next'), pressTab: act('pressTab'),
    // Waiting until VoiceOver is quiet: it finishes the scene.
    settle: async () => { call('settle'); if (at < scene.length) { spoken = scene[scene.length - 1]; at = scene.length; } },
    now: () => clock,
  } };
}

// The call after which the scenario's wrong observation is complete: the
// read in which VoiceOver's phrase became `bad` after the nth `after`
// action (a change from the read before, so not the phrase from before the
// action still unchanged), or, for silence (no `bad`), the last polling
// wait of that action's capture (a read after it is the next capture's
// phrase from before its action).
function observedAt(trace, { after, nth = 1, bad }) {
  let seen = 0; let i = 0;
  for (; i < trace.length; i++) if (trace[i].name === after && ++seen === nth) break;
  let prev = trace.slice(0, i).reverse().find((t) => t.name === 'read')?.phrase;
  let lastWait = null;
  for (let j = i + 1; j < trace.length; j++) {
    const t = trace[j];
    if (bad !== undefined && t.name === 'read' && t.phrase === bad && t.phrase !== prev) return j + 1;
    if (t.name === 'read') prev = t.phrase;
    if (t.name === 'wait') lastWait = j + 1;
    if (t.name !== 'read' && t.name !== 'wait') break;
  }
  return bad === undefined ? lastWait : null;
}

async function attempt(scn, failAt, retry, slug = 'good-material') {
  const lines = []; const out = console.log; console.log = (l) => lines.push(l);
  let hook = null;
  const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };
  const log0 = keepAttempts(test, w.abortedRecord)('chromium', slug);
  const { trace, env } = stage(scn, failAt);
  let firstWrong = null;
  const note = (l) => { if (firstWrong === null && l.includes('[verdict wrong]')) firstWrong = trace.length; };
  const log = { print(l, k) { note(l); log0.print(l, k); }, hold(k, l) { note(l); log0.hold(k, l); }, done() { log0.done(); } };
  let status = 'passed'; let error;
  try {
    const v = await w.walk({ browser: 'chromium', slug, log, ...env });
    if ([v.onStart, v.onMoves, v.onTab].some((x) => x && x.verdict !== 'right')) {
      status = 'failed'; error = { message: 'a verdict was not right' };
    }
  } catch (e) { status = 'failed'; error = { message: e.message }; }
  await hook({}, { status, error });
  console.log = out;
  return { lines, trace, firstWrong };
}

const RIGHT = { focus: [['$200 slider Price group'], ['$200 slider']],
                moves: [['$600 slider'], ['end of Price group'], ['Changes: 0']], tab: [['$600 slider']] };
const scn = { ...RIGHT, ...__SCENARIO__ };
const full = await attempt(scn, 0, 0);
const n = full.trace.length;
const seen = scn.observe ? observedAt(full.trace, scn.observe) : n + 1;
const missing = []; const early = [];
for (let k = 1; k <= n; k++) {
  const r = await attempt(scn, k, 0);
  const wrong = r.lines.some((l) => l.includes('[verdict wrong]'));
  if (k > seen && !wrong) missing.push(k);
  if (k <= seen && wrong) early.push(k);
}
// The next await after the observation fails; then a retry in which every
// walk is right.
const failNext = scn.failNext ?? Math.min(seen + 1, n + 1);
const lines = [...(await attempt(scn, failNext, 0)).lines];
for (const slug of __SLUGS__) {
  const thumbs = w.THUMBS[slug];
  const one = (i) => `${thumbs[i][0]}${thumbs[i][1] ? ` ${thumbs[i][1]}` : ''} slider`;
  const right = { focus: [[one(0)], [one(0)]],
                  moves: thumbs.length > 1 ? [[one(1)], ['end of Price group'], ['Changes: 0']] : [['end of Price group'], ['Changes: 0']],
                  tab: thumbs.length > 1 ? [[one(1)]] : [] };
  lines.push(...(await attempt(right, 0, 1, slug)).lines);
}
// The actions the walk captures speech after (a capture reads the phrase
// from before its action first), and those it does not.
const ACTIONS = ['focusStart', 'next', 'pressTab'];
const acts = full.trace.map((t, i) => [t, i]).filter(([t]) => ACTIONS.includes(t.name));
const captured = acts.filter(([, i]) => full.trace[i - 1]?.name === 'read').map(([t]) => t.name);
const uncaptured = acts.filter(([, i]) => full.trace[i - 1]?.name !== 'read').map(([t]) => t.name);
console.log(JSON.stringify({ n, seen, firstWrong: full.firstWrong, missing, early, failNext,
                             nextCall: full.trace[seen]?.name ?? null, lines, fullLines: full.lines,
                             captured, uncaptured }));
"""


def sweep(scenario):
    code = (SWEEP.replace("__WALKS__", json.dumps(WALKS))
            .replace("__ATTEMPTS__", json.dumps(os.path.join(VO, "vo_attempts.js")))
            .replace("__SCENARIO__", json.dumps(scenario)).replace("__SLUGS__", json.dumps(SLUGS)))
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(unittest.TestCase):
    """Codex, F11 round 3 (from F12's): every observation the web
    VoiceOver walk makes is VoiceOver's speech, read in three captures (the
    start thumb, each move, Tab). For each, a wrong one, a stray phrase or
    silence, is held or printed before the next call the walk awaits, so
    that a failure at any later await still prints it wrong and fails the
    run when a retry passes; a failure at or before it prints nothing
    wrong. The real walk() is run, failing at each of its awaits in turn."""

    def check(self, scenario, next_call):
        got = sweep(scenario)
        self.assertIsNotNone(got["seen"])
        self.assertEqual(got["firstWrong"], got["seen"], "held before the next await")
        self.assertEqual(got["nextCall"], next_call)
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        text, status = generate("F11", got["lines"], returncode=0, failed=["good-material"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        return got

    def test_a_stray_phrase_on_the_start_thumb(self):
        self.check({"focus": [["Back button"], ["$200 slider"]], "observe": {"after": "focusStart", "bad": "Back button"}},
                   "wait")

    def test_silence_on_the_start_thumb(self):
        self.check({"focus": [[], ["$200 slider"]], "observe": {"after": "focusStart"}}, "settle")

    def test_a_stray_phrase_on_a_move(self):
        self.check({"moves": [["$600 slider"], ["Back button"], ["Changes: 0"]],
                    "observe": {"after": "next", "nth": 2, "bad": "Back button"}}, "wait")

    def test_a_silent_move(self):
        self.check({"moves": [["$600 slider"], [], ["end of Price group"], ["Changes: 0"]],
                    "observe": {"after": "next", "nth": 2}}, "read")

    def test_a_silent_last_move(self):
        # The walk's whole record is printed before the start thumb is
        # given focus again for Tab.
        # Moves 2 to 4 are unknown (VoiceOver's hint alone, a notification),
        # so the walk is wrong only when move 5 ends silent.
        self.check({"moves": [["$600 slider"], [TEXT_HINT], ["Claude, Done end of Price group"], [TEXT_HINT], []],
                    "observe": {"after": "next", "nth": 5}}, "focusStart")

    def test_the_start_thumb_again_after_tab(self):
        # VoiceOver reads the start thumb when it is given focus again, so
        # that is the phrase from before Tab; reading it again after the
        # end thumb is the return Codex's F11 round 2 found dropped.
        got = self.check({"tab": [["$600 slider", "$200 slider"]], "observe": {"after": "pressTab", "bad": "$200 slider"}},
                   "wait")
        self.assertIn("F11VO chromium good-material-tab [verdict wrong] [attempt 1] | $600 slider / $200 slider",
                      "\n".join(got["lines"]))

    def test_silence_after_tab(self):
        got = sweep({"tab": [[]], "observe": {"after": "pressTab"}})
        self.assertEqual(got["firstWrong"], got["seen"])
        self.assertEqual(got["seen"], got["n"], "nothing is awaited after Tab's record")
        text, _ = generate("F11", got["lines"], returncode=0, failed=["good-material"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))

    def test_a_right_walk_is_never_wrong_and_a_stopped_one_is_rescued(self):
        got = sweep({"failNext": 200})
        self.assertIsNone(got["firstWrong"])
        self.assertEqual(got["early"], [], "a right walk printed wrong when an await failed")
        self.assertGreater(got["n"], 300)
        text, status = generate("F11", got["lines"], returncode=0, failed=["good-material"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("[aborted]", "\n".join(got["lines"]))


# VoiceOver's hint on a slider, as the judge tests have it.
SLIDER_HINT = "You are currently on a slider, inside of web content."
NOTIFICATION = "Claude, Done group, To open the notifications menu, press Control-Option-N."


@unittest.skipUnless(NODE, "needs node")
class EveryCaptureIsJudgedOnPageSpeech(unittest.TestCase):
    """Codex, F17 round 2, for F11. (a) Every capture the walk makes is
    judged: a wrong role in any of them is a wrong record under its key;
    the start thumb given focus again before Tab is not captured, and its
    speech is in no record. (b) A capture is live only on page speech: one
    that heard only VoiceOver's hint or a notification is incomplete, so a
    retry rescues it, and never right."""

    def test_the_walk_captures_after_each_action_but_the_refocus(self):
        got = sweep({})
        self.assertEqual(got["captured"], ["focusStart", "next", "next", "next", "pressTab"])
        self.assertEqual(got["uncaptured"], ["focusStart"])

    def test_a_wrong_role_in_every_capture_is_judged_wrong(self):
        right_moves = [["$600 slider"], ["end of Price group"], ["Changes: 0"]]
        cases = [("start", {"focus": [["$200 button"], ["$200 slider"]]})]
        for i in range(3):
            moves = [list(m) for m in right_moves]
            moves[i] = ["$600 button" if i == 0 else moves[i][0].replace("Price group", "Price button")
                        if i == 1 else "Changes: 0 button"]
            cases.append(("moves", {"moves": moves}))
        cases.append(("tab", {"tab": [["$600 button"]]}))
        for key, scenario in cases:
            with self.subTest(key=key, scenario=scenario):
                got = sweep(scenario)
                wrong = [l for l in got["fullLines"] if "[verdict wrong]" in l]
                self.assertEqual(len(wrong), 1, got["fullLines"])
                self.assertIn(f"good-material-{key} [verdict wrong]", wrong[0])

    def test_the_refocus_speech_is_in_no_record(self):
        got = sweep({"focus": [["$200 slider Price group"], ["$200 button"]]})
        self.assertFalse([l for l in got["fullLines"] if "$200 button" in l], got["fullLines"])

    def check_incomplete(self, scenario, key, verdict):
        got = sweep(scenario)
        self.assertIsNone(got["firstWrong"], got["fullLines"])
        self.assertTrue(any(f"good-material-{key} [verdict {verdict}]" in l for l in got["fullLines"]),
                        got["fullLines"])
        text, status = generate("F11", got["lines"], returncode=0, failed=["good-material"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)

    def test_only_a_hint_on_the_start_thumb_is_incomplete(self):
        self.check_incomplete({"focus": [[SLIDER_HINT], ["$200 slider"]]}, "start", "incomplete")

    def test_only_a_notification_on_the_start_thumb_is_incomplete(self):
        self.check_incomplete({"focus": [[NOTIFICATION], ["$200 slider"]]}, "start", "incomplete-notification")

    def test_only_a_hint_on_a_move_is_incomplete(self):
        self.check_incomplete({"moves": [["$600 slider"], [SLIDER_HINT], ["Changes: 0"]]}, "moves", "incomplete")

    def test_only_a_notification_on_a_move_is_incomplete(self):
        self.check_incomplete({"moves": [["$600 slider"], [NOTIFICATION], ["Changes: 0"]]}, "moves",
                              "incomplete-notification")

    def test_only_a_hint_after_tab_is_incomplete(self):
        self.check_incomplete({"tab": [[SLIDER_HINT]]}, "tab", "incomplete")

    def test_only_a_notification_after_tab_is_incomplete(self):
        self.check_incomplete({"tab": [[NOTIFICATION]]}, "tab", "incomplete-notification")


if __name__ == "__main__":
    unittest.main()
