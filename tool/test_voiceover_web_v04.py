"""V04's web VoiceOver walk and its judge, with no VoiceOver and no browser.

The walk (walk in web_tests/vo/v04_vo_walks.js) is run with node on made-up
speech, under test_vo_listener.py's stand-in clock. That the listener loses
nothing is test_vo_listener.py's, and how hints and notifications are taken
out is test_voiceover_web_i16.py's: V04 uses I16's. The phrases themselves are
guesses until the first recording (v04_vo_walks.js)."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO  # noqa: E402
from test_vo_listener import STAND_IN  # noqa: E402

HINT = "You are currently on a selectable text, inside of web content."
NOTIFICATION = "Claude, Done, all finished group To open the notifications menu, press Control-Option-N."
MIXED = "Claude, Done, Uploaded"

WALK = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
__STAND_IN__
// `says` gives a row's phrases, [[phrase, ms after the move began], ...], its
// own 100 ms after it if not given; the move to `failRow` fails.
async function walkOf({ slug = 'good-one-colour', says = {}, failRow = null } = {}) {
  const vo = standIn();
  const lines = []; const log0 = console.log; console.log = (l) => { lines.push(String(l)); };
  let hook = null; let n = -1; let error = null; let verdicts = null;
  const log = keepAttempts({ afterEach: (fn) => { hook = fn; }, info: () => ({ retry: 0 }) }, w.abortedRecord)('chromium', slug);
  const rows = w.rowsOf(slug);
  const moved = vo.call('move', async () => { if (failRow === rows[n]) throw new Error('the command failed'); }, 300);
  const move = () => {
    n += 1;
    for (const [phrase, at] of says[rows[n]] ?? [[w.EXPECTED[slug][rows[n]], 100]]) vo.say(phrase, at);
    return moved();
  };
  const start = (command) => command(vo.call('focus', () => { vo.say('on Back', 100); }, 50))();
  try {
    verdicts = await vo.run(w.walk({ browser: 'chromium', slug, log, start, move, readPhrase: vo.readPhrase, wait: vo.wait, now: vo.now, note: () => {} }));
    log.done();
  } catch (e) { error = e.message; }
  await hook({}, { status: error ? 'failed' : 'passed', error: { message: error } });
  console.log = log0;
  return { lines, error, moves: n + 1, verdicts: verdicts && Object.fromEntries(verdicts.map(([r, v]) => [r, v.verdict])) };
}
"""


def node(script):
    code = (WALK.replace("__WALKS__", json.dumps(os.path.join(VO, "v04_vo_walks.js")))
            .replace("__ATTEMPTS__", json.dumps(os.path.join(VO, "vo_attempts.js")))
            .replace("__STAND_IN__", STAND_IN)) + f"\nconsole.log(JSON.stringify({script}));"
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def walk(**options):
    return node(f"await walkOf({json.dumps(options)})")


def judge(row, phrases, slug="good-one-colour", **options):
    return node(f"w.judge({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)}, {json.dumps(options)})")["verdict"]


@unittest.skipUnless(NODE, "needs node")
class TheWalk(unittest.TestCase):
    def test_every_example_walked_right_one_move_a_row(self):
        for slug, rows in node("w.EXPECTED").items():
            with self.subTest(slug=slug):
                got = walk(slug=slug)
                self.assertIsNone(got["error"])
                self.assertEqual(got["verdicts"], {row: "right" for row in rows})
                self.assertEqual(got["moves"], len(rows))
                self.assertEqual(len(got["lines"]), len(rows))

    def test_a_row_with_other_words_or_none_is_wrong_and_the_rest_right(self):
        for phrases in ([["Uploaded image", 100]], [["Uploaded", 100], ["Back button", 2900]], []):
            with self.subTest(phrases=phrases):
                got = walk(says={"picture": phrases})
                self.assertEqual({r for r, v in got["verdicts"].items() if v != "right"}, {"picture"})
                self.assertEqual(got["verdicts"]["picture"], "wrong")

    def test_what_is_said_after_the_row_closed_still_counts(self):
        self.assertEqual(walk(says={"picture": [["Uploaded", 100], ["Back button", 3500]]})["verdicts"]["picture"], "wrong")

    def test_a_wrong_row_is_printed_when_a_later_move_fails(self):
        got = walk(says={"picture": [["Uploaded image", 100]]}, failRow="text")
        self.assertEqual(got["error"], "the command failed")
        self.assertEqual(sum("good-one-colour-picture [verdict wrong]" in line for line in got["lines"]), 1)
        self.assertFalse([line for line in got["lines"] if "-text [verdict right]" in line])


@unittest.skipUnless(NODE, "needs node")
class TheJudge(unittest.TestCase):
    def test_hints_and_notifications(self):
        self.assertEqual(judge("picture", ["Uploaded", HINT]), "right")
        self.assertEqual(judge("picture", ["Uploaded", NOTIFICATION]), "right")
        self.assertEqual(judge("picture", [HINT]), "incomplete")
        self.assertEqual(judge("picture", [MIXED]), "incomplete-notification")
        self.assertEqual(judge("picture", [MIXED, "Back button"]), "wrong")

    def test_an_open_row_is_never_right_and_said_twice_is_wrong(self):
        self.assertEqual(judge("picture", ["Uploaded"], open=True), "incomplete")
        self.assertEqual(judge("picture", ["Back button"], open=True), "wrong")
        self.assertEqual(judge("picture", ["Uploaded", "Uploaded"]), "wrong")

    def test_no_row_has_the_words_of_the_one_before(self):
        # A cursor that did not move would otherwise read as right.
        for slug, rows in node("w.EXPECTED").items():
            words = list(rows.values())
            self.assertFalse([a for a, b in zip(words, words[1:]) if a == b], slug)


if __name__ == "__main__":
    unittest.main()
