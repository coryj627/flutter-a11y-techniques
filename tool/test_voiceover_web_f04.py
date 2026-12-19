"""F04's web VoiceOver walk through tool/voiceover_web.py, with every
attempt kept and failures injected (the principal's notes from Codex's
reviews of F11, F12 and F17, and Codex's F04 round 1).

The spec runs walk() (web_tests/vo/f04_vo_walks.js), which is given every
call it awaits. These tests run the real walk() with node against a
stand-in for VoiceOver and the page, under keepAttempts
(web_tests/vo/vo_attempts.js) and a stand-in for Playwright's `test`, and
feed the records to the tool, as F11's tool/test_voiceover_web_f11.py does.

EveryAwaitOfTheWalkFails is F11's model: for each wrong observation (a
stray phrase on a move, a completed stop with no speech or only help, a
phrase that came after its move's window), the walk is run failing at each
of its awaits in turn. A failure after the observation must still print it
wrong, and fail the run when a retry passes; a failure at or before it must
print nothing wrong. A right walk is never printed wrong wherever it fails,
and a retry rescues it. No process is started for the tool, as in
tool/test_voiceover_web_attempt_records.py, whose helpers are used.

The spec's other awaits (opening the page, focusing Back, waiting for
VoiceOver to go quiet) come before walk() and capture nothing."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.path.join(VO, "f04_vo_walks.js")
SLUGS = ["good-address", "good-new-account", "good-one-time-code", "good-cupertino",
         "bad-autofill-off", "bad-wrong-hint", "bad-no-group"]
FIELD_HELP = ("You are currently on a text field, inside of web content. To enter text in this "
              "field, type. To exit this web area, press Control-Option-Shift-Up Arrow.")
TEXT_HELP = ("You are currently on a selectable text, inside of web content. To exit this web area, "
             "press Control-Option-Shift-Up Arrow.")
GROUP_HELP = ("You are currently on a group, inside of web content. To exit this web area, press "
              "Control-Option-Shift-Up Arrow.")
NOTE = "Claude, Build finished group, To open the notifications menu, press Control-Option-N."

# good-address's walk from Back, as VoiceOver reads it, one scene a move.
OPENING = [["heading level 1 Address fields with their purposes, in one autofill group"],
           ["Good example for Autofill and input purpose. Material."],
           ["heading level 2 Example"]]
RIGHT = OPENING + [["Full name edit text", FIELD_HELP], ["Street address edit text", FIELD_HELP],
                   ["City edit text"], ["State or region edit text"], ["Postal code edit text"], ["Changes: 0"]]

# The walk against a stand-in. Each `next` starts the move's scene: Guidepup's
# record of the move is its first phrase, and VoiceOver's last phrase becomes
# each of its phrases in turn, one a polling wait. After the move's window,
# at its read of the cursor's position, VoiceOver's last phrase becomes the
# move's late phrase, if the scenario gives one (keyed by the move's number). Each scripted move moves the
# cursor one place; moves after the script say nothing and do not move it.
# Every call the walk awaits is traced, and the call numbered `failAt`
# throws instead.
SWEEP = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;

function stage(scn, failAt) {
  const trace = [];
  let spoken = 'Back button';
  let scene = []; let at = 0; let clock = 0; let moved = 0; let place = 0; let nexts = 0; let late;
  const moves = [...scn.moves];
  const call = (name, phrase) => {
    trace.push({ name, phrase });
    if (trace.length === failAt) throw new Error(`injected failure at call ${failAt} (${name})`);
  };
  return { trace, env: {
    readPhrase: async () => { call('read', spoken); return spoken; },
    readLogged: async () => { const p = scene[0] ?? spoken; call('logged', p); return p; },
    next: async () => {
      call('next'); nexts += 1; late = (scn.late ?? {})[String(nexts)];
      scene = moves.length ? moves.shift() : []; at = 0;
      if (moved < scn.moves.length) { moved += 1; place += 1; }
    },
    wait: async () => { call('wait'); clock += 50; if (at < scene.length) spoken = scene[at++]; },
    position: async () => {
      call('position', String(place));
      if (late !== undefined) { spoken = late; late = undefined; }
      return String(place);
    },
    now: () => clock,
  } };
}

// The call after which the scenario's wrong observation is complete.
// phrase: the call (Guidepup's record or a read) in which the phrase `bad`
// was first seen after the nth move began. stop: the read of the position
// after the nth move. late: the read before the move after the nth, which
// sees the late phrase.
function observedAt(trace, { kind, nth, bad }) {
  // The walk reads the position once before its first move.
  let seen = kind === 'late' ? -1 : 0; let i = 0;
  const target = kind === 'late' ? 'position' : 'next';
  for (; i < trace.length; i++) if (trace[i].name === target && ++seen === nth) break;
  for (let j = i + 1; j < trace.length; j++) {
    const t = trace[j];
    if (kind === 'phrase' && (t.name === 'read' || t.name === 'logged') && t.phrase === bad) return j + 1;
    if (kind === 'stop' && t.name === 'position') return j + 1;
    if (kind === 'late' && t.name === 'read') return j + 1;
  }
  return null;
}

async function attempt(scn, failAt, retry, slug = 'good-address') {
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
    const v = await w.walk({ browser: 'chromium', slug, log, listenMs: 250, ...env });
    if (v.verdict !== 'right') { status = 'failed'; error = { message: 'the verdict was not right' }; }
  } catch (e) { status = 'failed'; error = { message: e.message }; }
  await hook({}, { status, error });
  console.log = out;
  return { lines, trace, firstWrong };
}

const scn = __SCENARIO__;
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
  lines.push(...(await attempt({ moves: w.EXPECTED[slug].map((p) => [p]) }, 0, 1, slug)).lines);
}
console.log(JSON.stringify({ n, seen, firstWrong: full.firstWrong, missing, early, failNext,
                             nextCall: full.trace[seen]?.name ?? null, lines, fullLines: full.lines }));
"""


def sweep(scenario):
    code = (SWEEP.replace("__WALKS__", json.dumps(WALKS))
            .replace("__ATTEMPTS__", json.dumps(os.path.join(VO, "vo_attempts.js")))
            .replace("__SCENARIO__", json.dumps(scenario)).replace("__SLUGS__", json.dumps(SLUGS)))
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def tool(lines):
    return generate("F04", lines, returncode=0, failed=["good-address"])


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(unittest.TestCase):
    """F11's model, on F04's walk: each wrong observation is held before the
    next call the walk awaits, so a failure at any later await prints it
    wrong and fails the run when a retry passes; a failure at or before it
    prints nothing wrong."""

    def check(self, scenario, next_call):
        got = sweep(scenario)
        self.assertIsNotNone(got["seen"], "the observation was made")
        self.assertEqual(got["firstWrong"], got["seen"], "held before the next await")
        self.assertEqual(got["nextCall"], next_call)
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        # Not weakened later: the walk run to its end prints it wrong too.
        printed = [l for l in got["fullLines"] if "[verdict" in l]
        self.assertTrue(printed and "[verdict wrong]" in printed[-1], printed)
        text, status = tool(got["lines"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn("| 1 | wrong |", retried(text))
        return got

    def test_a_stray_phrase_in_guidepups_record_of_a_move(self):
        moves = RIGHT[:4] + [["Street address"]] + RIGHT[5:]
        self.check({"moves": moves, "observe": {"kind": "phrase", "nth": 5, "bad": "Street address"}}, "read")

    def test_a_stray_phrase_read_later_in_a_move(self):
        moves = RIGHT[:4] + [["Street address edit text", "Back button"]] + RIGHT[5:]
        self.check({"moves": moves, "observe": {"kind": "phrase", "nth": 5, "bad": "Back button"}}, "wait")

    def test_a_stray_phrase_on_the_opening(self):
        moves = [["heading level 1 Something else"]] + RIGHT[1:]
        self.check({"moves": moves, "observe": {"kind": "phrase", "nth": 1, "bad": "heading level 1 Something else"}},
                   "read")

    def test_a_completed_stop_with_no_speech(self):
        # Codex, F04 round 2: the cursor moved, so Street address's stop is
        # done, with nothing heard.
        moves = RIGHT[:4] + [[]] + RIGHT[5:]
        self.check({"moves": moves, "observe": {"kind": "stop", "nth": 5}}, "read")

    def test_a_completed_stop_with_only_a_fields_help(self):
        moves = RIGHT[:4] + [[FIELD_HELP]] + RIGHT[5:]
        self.check({"moves": moves, "observe": {"kind": "stop", "nth": 5}}, "read")

    def test_a_completed_last_stop_with_no_speech(self):
        # The count's stop done with nothing heard: held before the next
        # move's first read.
        self.check({"moves": RIGHT[:-1] + [[]], "observe": {"kind": "stop", "nth": len(RIGHT)}}, "read")

    def test_a_late_wrong_phrase(self):
        # Codex, F04 round 1: a phrase that came after City's window is read
        # before the next move, kept with City and judged.
        self.check({"moves": RIGHT, "late": {"6": "Back button"},
                    "observe": {"kind": "late", "nth": 6}}, "next")

    def test_a_late_wrong_phrase_after_the_count(self):
        self.check({"moves": RIGHT, "late": {str(len(RIGHT)): "Back button"},
                    "observe": {"kind": "late", "nth": len(RIGHT)}}, "next")

    def test_a_late_phrase_after_a_move_that_made_no_stop(self):
        # The first move past the count neither moves nor speaks; the phrase
        # read before the next is still judged, with the count's stop.
        self.check({"moves": RIGHT, "late": {str(len(RIGHT) + 1): "Back button"},
                    "observe": {"kind": "late", "nth": len(RIGHT) + 1}}, "next")

    def test_a_group_help_alone_when_its_stop_completes(self):
        # Codex, F04 round 2: a group's help may wait for "end of group" while
        # its stop grows; when the stop is done without it, it is wrong.
        n = len(RIGHT) + 1
        self.check({"moves": RIGHT + [[GROUP_HELP]], "observe": {"kind": "stop", "nth": n}}, "read")


@unittest.skipUnless(NODE, "needs node")
class ARightWalkIsNeverWrong(unittest.TestCase):
    """The positive control through the same path."""

    def test_a_right_walk_is_never_wrong_and_a_stopped_one_is_rescued(self):
        got = sweep({"moves": RIGHT, "failNext": 40})
        self.assertIsNone(got["firstWrong"])
        self.assertEqual(got["early"], [], "a right walk printed wrong when an await failed")
        self.assertGreater(got["n"], 100)
        text, status = tool(got["lines"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("[aborted]", "\n".join(got["lines"]))

    def test_a_late_help_is_right(self):
        got = sweep({"moves": RIGHT, "late": {"6": FIELD_HELP, str(len(RIGHT)): TEXT_HELP}})
        self.assertIsNone(got["firstWrong"])
        self.assertEqual(got["early"], [])
        self.assertIn("[verdict right]", "\n".join(got["fullLines"]))
        self.assertIn("[late] " + FIELD_HELP, "\n".join(got["fullLines"]))

    def test_a_group_help_before_end_of_group_is_never_wrong_and_rescued(self):
        # Codex, F04 round 2: the group's help first, then "end of group" in
        # the same stop. No failure at any await prints it wrong, and a
        # failure at the await between the two is rescued by the retry.
        n = len(RIGHT) + 1
        got = sweep({"moves": RIGHT + [[GROUP_HELP, "end of group"]],
                     "observe": {"kind": "phrase", "nth": n, "bad": GROUP_HELP}})
        self.assertIsNotNone(got["seen"])
        self.assertIsNone(got["firstWrong"])
        self.assertIn("[verdict right]", "\n".join(got["fullLines"]))
        self.assertEqual(got["early"], [], "printed wrong when an await failed")
        self.assertEqual(got["missing"], list(range(got["seen"] + 1, got["n"] + 1)),
                         "printed wrong when an await failed")
        self.assertEqual(got["failNext"], got["seen"] + 1)
        text, status = tool(got["lines"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("[aborted]", "\n".join(got["lines"]))

    def test_the_measured_endings_are_right(self):
        for ending in ([[TEXT_HELP], ["Changes: 0"]], [["end of group", GROUP_HELP]]):
            got = sweep({"moves": RIGHT + ending})
            self.assertIsNone(got["firstWrong"], ending)
            self.assertIn("[verdict right]", "\n".join(got["fullLines"]))


@unittest.skipUnless(NODE, "needs node")
class AWrongWalkStaysWrong(unittest.TestCase):
    """Whatever follows a wrong stop, the printed verdict is wrong."""

    def verdict_line(self, moves, **extra):
        got = sweep({"moves": moves, **extra})
        return got, [l for l in got["fullLines"] if "[verdict" in l][-1]

    def test_then_a_notification(self):
        got, line = self.verdict_line(RIGHT[:4] + [["Street address"], [NOTE]] + RIGHT[5:])
        self.assertIn("[verdict wrong]", line)
        text, status = tool(got["lines"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))

    def test_then_a_text_stop_that_caught_only_help(self):
        _, line = self.verdict_line(RIGHT[:4] + [["Street address"]] + RIGHT[5:-1] + [[TEXT_HELP], ["Changes: 0"]])
        self.assertIn("[verdict wrong]", line)

    def test_a_text_stop_that_caught_only_help_in_a_walk_otherwise_right_is_incomplete_and_rescued(self):
        got, line = self.verdict_line(RIGHT[:-1] + [[TEXT_HELP], ["Changes: 0"]])
        self.assertIn("[verdict incomplete]", line)
        text, status = tool(got["lines"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)

    def test_a_notification_in_a_walk_otherwise_right_is_incomplete_and_rescued(self):
        got, line = self.verdict_line(RIGHT[:4] + [["Street address edit text", NOTE]] + RIGHT[5:])
        self.assertIn("[verdict incomplete-notification]", line)
        text, status = tool(got["lines"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))

    def test_mixed_help_after_the_count_is_wrong(self):
        # Codex, F04 round 1, through the walk.
        for tail in ([GROUP_HELP, TEXT_HELP], [NOTE, GROUP_HELP], [TEXT_HELP, GROUP_HELP]):
            _, line = self.verdict_line(RIGHT + [tail])
            self.assertIn("[verdict wrong]", line, tail)


if __name__ == "__main__":
    unittest.main()
