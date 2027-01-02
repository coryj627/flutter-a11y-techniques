"""I06's web VoiceOver walk and its judge, with no VoiceOver and no browser.

The walk (walk in web_tests/vo/i06_vo_walks.js) is run with node on made-up
speech under test_vo_listener.py's stand-in clock, through the attempt log
the spec uses (web_tests/vo/vo_attempts.js); the lines it prints, and those
of a passing retry, are fed to tool/voiceover_web.py. Nothing here was heard:
the walk has not been recorded (2027-01-02)."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result  # noqa: E402
from test_vo_listener import STAND_IN  # noqa: E402

WALKS = os.path.join(VO, "i06_vo_walks.js")
BUTTON_HINT = "You are currently on a button. To click this button, press Control-Option-Space."
TEXT_HINT = "You are currently on a selectable text."

# Written by hand from the examples, and from no code.
ROWS = {
    "good-button": ["Order 1042 button", "Last action: none", "Actions: 0"],
    "good-long-press": ["Ana Ruiz Lunch on Friday? button", "Pin message button", "Last action: none", "Actions: 0"],
    "good-state": ["Downloads Paused button", "Last action: none", "Actions: 0"],
    "good-cupertino": ["Visa ending 4242 button", "Last action: none", "Actions: 0"],
    "bad-label-lost": ["Order 1042 button", "Last action: none", "Actions: 0"],
    "bad-gesture-in-label": ["Order 1042 button", "Last action: none", "Actions: 0"],
    "bad-sentence-label": ["Order 1042 button", "Last action: none", "Actions: 0"],
    "bad-stale-label": ["Downloads button", "Last action: none", "Actions: 0"],
    "bad-long-press-unlabelled": ["Ana Ruiz Lunch on Friday? button", "Pin message button", "Last action: none",
                                  "Actions: 0"],
}


def names(slug):
    return ["control", "last", "count"] if len(ROWS[slug]) == 3 else ["control", "pin", "last", "count"]


def node(script):
    done = subprocess.run([NODE, "--input-type=module", "-e", f"import * as w from {json.dumps(WALKS)};\n{script}"],
                          capture_output=True, text=True, timeout=120)
    assert done.returncode == 0, done.stderr
    return json.loads(done.stdout)


def judge(slug, row, heard, late=(), closed=True):
    return node(f"console.log(JSON.stringify(w.judge(...{json.dumps([slug, row, list(heard), list(late), closed])})));")["verdict"]


# The real walk. `rows` is what each stop says, [[phrase, ms after the command
# began], ...]; if not given, its own words and then VoiceOver's hint. A
# passing retry of every example follows.
WALK = r"""
import { keepAttempts } from __ATTEMPTS__;
__STAND_IN__
async function walkOf({ slug, script, rows = {}, failRow = null, ...o }) {
  const vo = standIn(o);
  const lines = []; const log0 = console.log; console.log = (l) => { lines.push(String(l)); };
  let hook = null; let retry = 0; let n = -1; let error = null; let verdicts = null;
  const begin = keepAttempts({ afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) }, w.abortedRecord);
  const names = w.rowsOf(slug);
  const command = (name) => {
    const sent = vo.call(name, async () => { if (failRow === names[n]) throw new Error('the command failed'); }, 200);
    return () => {
      n += 1;
      for (const [phrase, at] of rows[names[n]] ?? script[n]) vo.say(phrase, at);
      return sent();
    };
  };
  const log = begin('chromium', slug);
  try {
    verdicts = await vo.run(w.walk({ browser: 'chromium', slug, log, readPhrase: vo.readPhrase, wait: vo.wait, now: vo.now,
      note: () => {}, focusStart: command('focus'), next: command('next') }));
    if (verdicts.every(([, v]) => v.verdict === 'right')) log.done();
  } catch (e) { error = e.message; }
  await hook({}, { status: error ? 'failed' : 'passed', error: { message: error } });
  const own = [...lines];
  retry = 1;
  for (const s of w.ALL) {
    const l = begin('chromium', s);
    for (const r of w.rowsOf(s)) l.print(w.rowRecord('chromium', s, r, ['x'], [], { verdict: 'right', reason: 'r' }), r);
    l.done(); await hook({}, { status: 'passed' });
  }
  console.log = log0;
  return { lines, own, error, calls: vo.calls.map((c) => c.name), verdicts: verdicts && Object.fromEntries(verdicts.map(([r, v]) => [r, v.verdict])) };
}
"""


def walk(slug, **options):
    script = [[[words, 100], [BUTTON_HINT if words.endswith("button") else TEXT_HINT, 1800]] for words in ROWS[slug]]
    options = {"slug": slug, "script": script, **options}
    return node(WALK.replace("__ATTEMPTS__", json.dumps(os.path.join(VO, "vo_attempts.js"))).replace("__STAND_IN__", STAND_IN)
                + f"console.log(JSON.stringify(await walkOf({json.dumps(options)})));")


def outcome(got, slug):
    return result(generate("I06", got["lines"], returncode=0, failed=[slug])[0])


@unittest.skipUnless(NODE, "needs node")
class TheJudge(unittest.TestCase):
    def test_every_row_is_right_as_written_and_wrong_with_anything_else(self):
        cases = [(slug, row, words) for slug, all_words in ROWS.items() for row, words in zip(names(slug), all_words)]
        got = node("const out = []; for (const [s, r, p] of " + json.dumps(cases) + ") out.push([w.judge(s, r, [p]), "
                   "w.judge(s, r, [p + ' show order details']), w.judge(s, r, ['show order details', p]), w.judge(s, r, []), "
                   "w.judge(s, r, [p, 'x', p])].map((v) => v.verdict)); "
                   "console.log(JSON.stringify([out, w.ALL.map((s) => [s, w.rowsOf(s)])]));")
        self.assertEqual(got[0], [["right"] + ["wrong"] * 4] * len(cases))
        self.assertEqual(got[1], [[slug, names(slug)] for slug in ROWS])

    def test_a_label_said_with_the_control_is_wrong(self):
        for said in ("Order 1042 button show order details", "show order details Order 1042 button",
                     "Order 1042, show order details, button"):
            self.assertEqual(judge("good-button", "control", [said]), "wrong", said)

    def test_hints_are_taken_out_and_must_be_the_rows_own(self):
        self.assertEqual(judge("good-button", "control", ["Order 1042 button", f"Order 1042 button {BUTTON_HINT}"]), "wrong",
                         "the same words twice")
        self.assertEqual(judge("good-button", "control", ["Order 1042 button", BUTTON_HINT]), "right")
        self.assertEqual(judge("good-button", "control", ["Order 1042 button", TEXT_HINT]), "wrong")
        # A hint of the stop before, heard first, is no words of this one.
        self.assertEqual(judge("good-button", "last", [BUTTON_HINT, "Last action: none"]), "right")
        self.assertEqual(judge("good-button", "last", [BUTTON_HINT]), "incomplete")

    def test_late_speech_makes_a_row_worse_and_never_supplies_its_words(self):
        self.assertEqual(judge("good-button", "control", ["Order 1042 button"], ["show order details"]), "wrong")
        self.assertEqual(judge("good-button", "control", [], ["Order 1042 button"]), "wrong")

    def test_an_open_row_is_never_right(self):
        self.assertEqual(judge("good-button", "control", ["Order 1042 button"], closed=False), "incomplete")
        self.assertEqual(judge("good-button", "control", ["Order"], closed=False), "wrong")


@unittest.skipUnless(NODE, "needs node")
class TheWalk(unittest.TestCase):
    def test_a_right_walk_of_each_example(self):
        for slug in ROWS:
            got = walk(slug)
            self.assertIsNone(got["error"], slug)
            self.assertEqual(got["verdicts"], {row: "right" for row in names(slug)})
            self.assertEqual([l for l in got["own"] if "[verdict right]" not in l], [])
            self.assertEqual(len(got["own"]), len(names(slug)))
            self.assertEqual([c for c in got["calls"] if c in ("focus", "next")], ["focus"] + ["next"] * (len(names(slug)) - 1))

    def test_a_label_heard_at_any_row_fails_the_run_though_a_retry_passes(self):
        slug = "good-long-press"
        for row in names(slug):
            got = walk(slug, rows={row: [["show order details", 100]]})
            self.assertEqual(got["verdicts"], {r: "wrong" if r == row else "right" for r in names(slug)})
            self.assertTrue(outcome(got, slug).startswith("Result: FAIL"), row)

    def test_wrong_speech_before_a_command_that_fails_is_kept(self):
        slug = "good-button"
        got = walk(slug, rows={"control": [["show order details", 100]]}, failRow="last")
        self.assertIsNotNone(got["error"])
        self.assertTrue(any("-control [" in l and "[verdict wrong]" in l for l in got["own"]))
        self.assertTrue(outcome(got, slug).startswith("Result: FAIL"))

    def test_a_right_walk_that_stops_is_rescued_by_its_retry(self):
        slug = "good-button"
        got = walk(slug, failRow="count")
        self.assertIsNotNone(got["error"])
        self.assertFalse([l for l in got["own"] if "[verdict wrong]" in l])
        self.assertTrue(any("[aborted]" in l for l in got["own"]))
        self.assertTrue(outcome(got, slug).startswith("Result: PASS"))


if __name__ == "__main__":
    unittest.main()
