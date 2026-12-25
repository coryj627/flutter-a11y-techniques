"""C17's web VoiceOver rows through tool/voiceover_web.py, with every
attempt kept.

The real row (recordRow in web_tests/vo/c17_vo_walks.js) is run with node on
made-up phrases, with each of its awaited calls failing in turn, through
keepAttempts under a stand-in for Playwright's `test`, then a passing retry.
Once something wrong has been observed, a failure of any later call must
still fail the run; a row with nothing wrong, stopped by a failure, is
incomplete and is rescued by the retry. No process is started for the tool,
as in tool/test_voiceover_web_attempt_records.py, whose helpers are used.

And over every row of every example: a capture that ended with a wrong
verdict stays wrong whatever is heard after it."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

SLUG = "good-material"
NOTIFICATION = "Claude, Done, ZEBRA group To open the notifications menu, press Control-Option-N."
HINT = "You are currently on a button, inside of web content. To click this button, press Control-Option-Space."
SAID = "Slide 2 of 5"
AT = {"arrived": True, "position": SAID, "slide": "Herb omelette", "focus": "Next slide"}

_NEXT = (["Next slide button Recipes of the week group"], None)
_SOUP = ["Lentil soup group", "Red lentils and cumin. Ready in 30 minutes.", "Save Lentil soup button", "Saved: none"]
_WALK = [SAID, "Herb omelette group", "Three eggs and chives. Ready in 10 minutes.", "Save Herb omelette button", "Saved: none"]

# Every row of every example, with a right reading of it and the page's state.
RIGHT = {
    **{(slug, "next"): _NEXT for slug in (
        "good-widgets", "good-material", "bad-no-stop", "bad-dots-only", "bad-tappable-slides")},
    **{(slug, "step"): ([SAID], AT) for slug in ("good-widgets", "good-material")},
    **{(slug, "walk"): (_WALK, None) for slug in ("good-widgets", "good-material")},
    ("bad-no-stop", "turn"): ([""], {**AT, "from": "Slide 1 of 5"}),
    ("bad-swipe-only", "walk"): (["Recipes of the week group", "Slide 1 of 5", *_SOUP], None),
    ("bad-dots-only", "walk"): (_SOUP, None),
    ("bad-tappable-slides", "walk"): (
        ["Slide 1 of 5", "Lentil soup Red lentils and cumin. Ready in 30 minutes. button"], None),
}

# Runs the row once for each call that can fail, and once with none failing.
# `readings` is what VoiceOver last said at each read; the clock moves 500 ms
# a wait.
SWEEP = """
import * as w from %(walks)s;
import { keepAttempts } from %(attempts)s;
const { readings, state, slug, key, late, sweep, act } = %(scenario)s;
// One read for each phrase of a walk, in one move.
const ms = key === 'walk' ? 3000 : 2000;
const lines = [];
console.log = (l) => lines.push(l);
let hook = null; let retry = 0;
const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };
// Lets whatever else is due run first, as a real wait or read does.
const tick = () => new Promise((done) => { setImmediate(done); });
const begin = keepAttempts(test, w.abortedRecord);
async function attempt(failAt) {
  let calls = 0; let t = 0; let r = 0;
  const made = [];
  const call = (name, fn) => async () => {
    made.push(name);
    const fails = ++calls === failAt;
    if (name !== 'act') await tick();
    if (fails) throw new Error('Target page, context or browser has been closed');
    return fn();
  };
  lines.length = 0;
  const log = begin('chromium', slug);
  let error = null;
  let over = false;
  try {
    // `late` is said from the first read after the capture, which ends with
    // the state of a step or a turn, or after `ms`.
    let ended = false;
    const stated = state !== null;
    await w.recordRow({ browser: 'chromium', slug, key, before: 'a hint', log,
      // It runs beside the reads, for `act.ms`, and then may fail.
      act: call('act', async () => {
        for (; t < act.ms && !over; t += 1) await tick();
        if (act.fails) throw new Error('AppleScript failed');
      }),
      read: call('read', () => {
        if (late !== null && (stated ? ended : t >= ms)) return late;
        return readings[Math.min(r++, readings.length - 1)];
      }),
      wait: call('wait', () => { t += 500; }), readState: stated ? call('state', () => { ended = true; return state; }) : null,
      ms, now: () => t });
    log.done();
  } catch (e) { error = e; }
  over = true;
  await hook({}, { status: error ? 'failed' : 'passed', error });
  return { made, lines: [...lines] };
}
const whole = await attempt(0);
const out = { whole, stopped: [] };
for (let n = 1; sweep && n <= whole.made.length; n++) out.stopped.push((await attempt(n)).lines);
process.stdout.write(JSON.stringify(out));
"""


def sweep(readings, state=AT, slug=SLUG, key="step", late=None, every_await=True, act_ms=0, act_fails=False):
    code = SWEEP % {
        "walks": json.dumps(os.path.join(VO, "c17_vo_walks.js")),
        "attempts": json.dumps(os.path.join(VO, "vo_attempts.js")),
        "scenario": json.dumps({
            "readings": readings, "state": state, "slug": slug, "key": key, "late": late, "sweep": every_await,
            "act": {"ms": act_ms, "fails": act_fails}}),
    }
    run = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return json.loads(run.stdout)


def with_passing_retry(lines, slug=SLUG, key="step"):
    """`lines` of a first attempt, and a second with the row right."""
    readings, state = RIGHT[slug, key]
    good = [l.replace("[attempt 1]", "[attempt 2]") for l in sweep(readings, state, slug, key, every_await=False)["whole"]["lines"]]
    return generate("C17", lines + good, returncode=0, failed=[slug])


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheRowFails(unittest.TestCase):
    def check(self, readings, state, observed_at, slug=SLUG, key="step"):
        """A wrong observation made by the call `observed_at` (its name and
        which one of that name) is in every attempt stopped after it, and in
        none stopped at it or before. The command runs beside the reads: when
        it fails, the two reads made by then are held all the same."""
        got = sweep(readings, state, slug, key)
        made = got["whole"]["made"]
        name, nth = observed_at
        seen = [i for i, m in enumerate(made) if m == name][nth - 1]
        self.assertIn("[verdict wrong]", got["whole"]["lines"][0])
        for i, lines in enumerate(got["stopped"]):
            with self.subTest(stopped_at=f"call {i + 1}, {made[i]}"):
                wrong = any("[verdict wrong]" in l for l in lines)
                beside = made[i] == "act" and name == "read" and nth <= 2
                self.assertEqual(wrong, i > seen or beside, lines)
        text, status = with_passing_retry(got["stopped"][seen + 1], slug, key)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn(f"### `{slug}-{key}` (chromium)", retried(text))

    def test_a_wrong_phrase(self):
        self.check(["Back button", SAID], AT, ("read", 1))

    def test_a_wrong_phrase_later_in_the_capture(self):
        self.check([SAID, SAID, "Back button"], AT, ("read", 3))

    def test_a_wrong_phrase_after_the_capture_ended(self):
        # Four reads in the 2-second capture; the fifth is after it.
        self.check([SAID] * 4 + ["Back button"], AT, ("read", 5))

    def test_a_wrong_focus(self):
        self.check([SAID], {**AT, "focus": "outside"}, ("state", 1))

    def test_a_wrong_position(self):
        self.check([SAID], {**AT, "position": "Slide 3 of 5"}, ("state", 1))

    def test_two_slides_in_the_page(self):
        self.check([SAID], {**AT, "slide": "Lentil soup and Herb omelette"}, ("state", 1))

    def test_another_slide_read_in_a_walk(self):
        self.check([_WALK[0], "Lentil soup group", *_WALK[1:]], None, ("read", 2), key="walk")

    def test_a_slide_that_did_not_change_by_itself(self):
        self.check([""], {**AT, "from": SAID}, ("state", 1), "bad-no-stop", "turn")

    def test_a_wrong_phrase_replaced_before_the_command_fails(self):
        for heard, verdict, outcome in ((["Back button", SAID], "wrong", "FAIL"), ([SAID], "incomplete", "PASS")):
            with self.subTest(heard=heard):
                lines = sweep(heard, act_ms=1500, act_fails=True, every_await=False)["whole"]["lines"]
                self.assertIn(f"[verdict {verdict}]", lines[0])
                self.assertIn("[aborted]", lines[1])
                text, _ = with_passing_retry(lines)
                self.assertTrue(result(text).startswith(f"Result: {outcome}"), result(text))

    def test_a_right_row_stopped_anywhere_is_incomplete_and_rescued(self):
        got = sweep([SAID])
        self.assertIn("[verdict right]", got["whole"]["lines"][0])
        for lines in got["stopped"]:
            self.assertFalse(any("[verdict wrong]" in l or "[verdict right]" in l for l in lines), lines)
        text, status = with_passing_retry(got["stopped"][-1])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)


@unittest.skipUnless(NODE, "needs node")
class AFinishedWrongCaptureStaysWrong(unittest.TestCase):
    """Nothing heard after a capture that ended with a wrong verdict, silence
    included, weakens it: not a notification, alone or read together with
    page speech, nor a hint, nor the row's own words. Followed by a passing
    retry, the run must be FAIL."""

    def test_the_table_has_every_row(self):
        code = f"import {{ ROWS }} from {json.dumps(os.path.join(VO, 'c17_vo_walks.js'))};" \
            "process.stdout.write(JSON.stringify(Object.entries(ROWS).flatMap(([s, r]) => Object.keys(r).map((k) => [s, k]))));"
        run = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
        self.assertEqual(sorted(map(tuple, json.loads(run.stdout))), sorted(RIGHT))

    def test_every_right_reading_is_right(self):
        for (slug, key), (readings, state) in RIGHT.items():
            with self.subTest(row=f"{slug}-{key}"):
                got = sweep(readings, state, slug, key, every_await=False)
                self.assertIn("[verdict right]", got["whole"]["lines"][0])

    def test_whatever_is_heard_after_it(self):
        for (slug, key), (readings, state) in RIGHT.items():
            own = readings[-1] or "Next slide button"
            wrongs = {"silence": ([""], state)}
            if key == "walk":
                wrongs["a phrase not read"] = ([*readings[:-2], readings[-1]], state)
            # A turn needs no speech: its defect not being there is what is wrong.
            if key == "turn":
                wrongs = {"no change": ([""], {**state, "from": state["position"]})}
            for what, (heard, page) in wrongs.items():
                for late in (None, NOTIFICATION, f"{own} {NOTIFICATION}", HINT, own):
                    with self.subTest(row=f"{slug}-{key}", capture=what, late=late):
                        got = sweep(heard, page, slug, key, late=late, every_await=False)
                        lines = got["whole"]["lines"]
                        self.assertIn("[verdict wrong]", lines[0])
                        # The last phrase said again reads as nothing new.
                        self.assertEqual("later: " in lines[0], late not in (None, heard[-1]), lines[0])
                        self.assertNotIn("ZEBRA", "\n".join(lines))
                        text, status = with_passing_retry(lines, slug, key)
                        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
                        self.assertEqual(status, 1)

    def test_and_wherever_the_row_is_stopped_after_it(self):
        for late in (NOTIFICATION, f"{SAID} {NOTIFICATION}", HINT, SAID):
            got = sweep([""], late=late)
            made = got["whole"]["made"]
            ended = made.index("state")
            for i, lines in enumerate(got["stopped"]):
                with self.subTest(late=late, stopped_at=f"call {i + 1}, {made[i]}"):
                    self.assertEqual(any("[verdict wrong]" in l for l in lines), i > ended, lines)


@unittest.skipUnless(NODE, "needs node")
class ANotificationIsNeverWrittenDown(unittest.TestCase):
    def test_its_text_is_in_no_record(self):
        for phrase in (NOTIFICATION, f"{SAID} {NOTIFICATION}"):
            with self.subTest(phrase=phrase):
                got = sweep([phrase, SAID])
                for lines in [got["whole"]["lines"], *got["stopped"]]:
                    self.assertNotIn("ZEBRA", "\n".join(lines))
                self.assertIn("(a notification, left out)", got["whole"]["lines"][0])


if __name__ == "__main__":
    unittest.main()
