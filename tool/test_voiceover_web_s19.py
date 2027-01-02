"""S19's web VoiceOver walk and its judge, with no VoiceOver and no browser.

S19 has not been recorded: what these tests call right is what the walks file
guesses, not what VoiceOver said. They hold the judge and the walk, whose code
is I16's (tool/test_voiceover_web_i16.py has every rule's own test), to what
S19 has of its own: one phrase a row, and stops of which none can be acted on,
so that a hint naming a button is wrong. Whatever was wrong before a failure
must fail the run; what was right is incomplete and rescued by the retry. The
walk (web_tests/vo/s19_vo_walks.js) is run with node on made-up speech, under
test_vo_listener.py's stand-in clock, through the attempt log the spec uses,
and its lines are fed to tool/voiceover_web.py."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402
from test_vo_listener import STAND_IN  # noqa: E402

WALKS = os.environ.get("S19_WALKS", os.path.join(VO, "s19_vo_walks.js"))
IN_WEB = ", inside of web content."
TEXT_HINT = "You are currently on a selectable text" + IN_WEB
CLICK = "To click this button, press Control-Option-Space."
BUTTON_HINT = "You are currently on a button" + IN_WEB + " " + CLICK
NOTIFICATION = "Claude, Done, all finished group To open the notifications menu, press Control-Option-N."
OWN = "Was $20, now $15"
MIXED = "Claude, Done, Was $20, now $15"
BAD = "Nonsense slider"
# The last row of one example, and rows with each kind of stop before it.
STOPS = [("good-words", r) for r in ("title", "description", "example", "text")] + [
    ("good-allergens", "second"), ("bad-line-through", "defect"), ("bad-raised", "text")]


def node(script):
    code = f"import * as w from {json.dumps(WALKS)};\n" + script
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


EXPECTED = node("console.log(JSON.stringify(w.EXPECTED));") if NODE else {}


def before(slug, row):
    """The row before this one, or None for the first, which comes after Back."""
    rows = list(EXPECTED[slug])
    return rows[rows.index(row) - 1] if row != rows[0] else None


def hint_of(row):
    """The hint VoiceOver gives on this row's stop, written out by hand; None is Back."""
    if row is None:
        return BUTTON_HINT
    role = {"title": "a heading level 1", "example": "a heading level 2"}.get(row, "a selectable text")
    return f"You are currently on {role}{IN_WEB}"


@unittest.skipUnless(NODE, "needs node")
class WhatEachRowMayHave(unittest.TestCase):
    def assert_verdicts(self, cases, call="w.judge(...c)"):
        """[slug, row, phrases, verdict]."""
        got = node(f"console.log(JSON.stringify({json.dumps([c[:3] for c in cases])}.map((c) => {call}.verdict)));")
        self.assertEqual([(c, v) for c, v in zip(cases, got) if v != c[3]], [])

    def each(self):
        return [(slug, row, phrase) for slug, rows in EXPECTED.items() for row, phrase in rows.items()]

    def test_its_own_phrase_once_and_nothing_else(self):
        cases = []
        for slug, row, own in self.each():
            cases += [[slug, row, p, "right"] for p in ([own], [own, hint_of(row)], [f"{own} {hint_of(row)}"],
                                                        [own, NOTIFICATION], [hint_of(before(slug, row)), own],
                                                        [hint_of(row), own])]
            cases += [[slug, row, p, "wrong"] for p in ([], [own, own], [own + " button"], [own, "Back button"], [BAD, own])]
            cases += [[slug, row, p, "incomplete"] for p in ([hint_of(row)], [NOTIFICATION])]
        self.assert_verdicts(cases)
        # Before it has closed a row is never right, and wrong where no more speech can mend it.
        self.assert_verdicts([[*c[:3], "wrong" if c[3] == "wrong" and c[2] else "incomplete"] for c in cases], "w.judgeSoFar(...c)")

    def test_no_stop_is_a_button_or_has_a_place(self):
        false = [BUTTON_HINT, CLICK, "You are currently on a button.", "You are currently on a link" + IN_WEB,
                 "You are currently on a selectable text, 1 of 3.", "You are currently on a heading level 3.",
                 "You are currently on a selectable text, inside of a dialog.",
                 "To choose this menu item, press Control-Option-Space.",
                 "To exit this list, press Control-Option-Shift-Up Arrow."]
        cases = []
        for slug, row, own in self.each():
            others = {hint_of(r) for _, r, _ in self.each()} - {hint_of(row)}
            for hint in [*false, *others]:
                cases += [[slug, row, [own, hint], "wrong"], [slug, row, [f"{own} {hint}"], "wrong"],
                          [slug, row, [f"{hint} {own}"], "wrong"],
                          [slug, row, [own, hint_of(row), hint], "wrong"]]
                # Before the row's own words it can be the stop before's, and no other's.
                late = hint == hint_of(before(slug, row)) or before(slug, row) is None and hint in (
                    CLICK, "You are currently on a button.")
                cases += [[slug, row, [hint, own], "right" if late else "wrong"],
                          [slug, row, [hint], "incomplete" if late else "wrong"]]
            for hint in ("To exit this web area, press Control-Option-Shift-Up Arrow.",
                         "Press Control-Option-Command-Slash to bring up the more content menu."):
                cases.append([slug, row, [own, hint], "right"])
            # Only what is below the title is in the group.
            for hint in ("To exit this group, press Control-Option-Shift-Up Arrow.", hint_of(row).replace("web content", "a group")):
                cases.append([slug, row, [own, hint], "wrong" if row == "title" else "right"])
        self.assert_verdicts(cases)

    def test_a_notification_never_hides_wrong_speech(self):
        cases = []
        for slug, row, own in self.each():
            cases += [[slug, row, p, "wrong"] for p in ([MIXED, BAD], [BAD, MIXED], [NOTIFICATION, BAD], [own, MIXED, own],
                                                        [MIXED, own, BUTTON_HINT])]
            cases += [[slug, row, p, "incomplete-notification"] for p in ([MIXED], [own, MIXED], [MIXED, own])]
        self.assert_verdicts(cases)

    def test_late_speech_makes_a_row_worse_and_never_better(self):
        own = OWN
        cases = [  # [heard, late, verdict]
            [[own], [], "right"], [[own], [TEXT_HINT], "right"], [[own], [NOTIFICATION], "right"],
            [[own], [MIXED], "incomplete-notification"], [[own], [MIXED, BAD], "wrong"], [[own], [own], "wrong"],
            [[own], [BUTTON_HINT], "wrong"], [[own], [BAD], "wrong"],
            [[], [own], "wrong"], [[], [TEXT_HINT], "incomplete"], [[TEXT_HINT], [own], "incomplete"],
            [[BAD], [TEXT_HINT], "wrong"], [[BAD], [MIXED], "wrong"]]
        got = node(f"console.log(JSON.stringify({json.dumps(cases)}.map(([h, l]) => "
                   "w.lateVerdict('good-words', 'text', h, w.judge('good-words', 'text', h), l).verdict)));")
        self.assertEqual([(c, v) for c, v in zip(cases, got) if v != c[2]], [])

    def test_no_row_has_the_words_of_the_one_before(self):
        # A phrase said twice running is read once: a cursor that did not move
        # would otherwise read as right.
        for slug, rows in EXPECTED.items():
            words = ["Back button", *rows.values()]
            self.assertFalse([a for a, b in zip(words, words[1:]) if a == b], slug)


# The real walk under the stand-in clock. `says` gives what each row's move
# makes VoiceOver say, [[phrase, ms after it began], ...], the row's own words
# at 100 ms if not given. `fail` is standIn's: the nth call fails. A passing
# retry of every example follows.
WALK = r"""
import { keepAttempts } from __ATTEMPTS__;
__STAND_IN__
async function walkOf({ slug = 'good-words', says = {}, moveMs = 300, failRow = null, retry: again = true, ...o } = {}) {
  const vo = standIn(o);
  const lines = []; const log0 = console.log;
  console.log = (l) => { lines.push(String(l)); };
  let hook = null; let retry = 0; let n = -1; let error = null; let verdicts = null;
  const begin = keepAttempts({ afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) }, w.abortedRecord);
  const log = begin('chromium', slug);
  const held = []; const { hold } = log;
  log.hold = (key, line) => { held.push(line); hold(key, line); };
  const rows = w.rowsOf(slug);
  const moved = vo.call('move', async () => { if (failRow === rows[n]) throw new Error('the command failed'); }, moveMs);
  const move = () => {
    n += 1;
    for (const [phrase, at] of says[rows[n]] ?? [[w.EXPECTED[slug][rows[n]], 100]]) vo.say(phrase, at);
    return moved();
  };
  const start = (command) => command(vo.call('start', () => { vo.say('Back button', 100); }, 50))();
  // What speech_end.js notes of a wait that reached its limit.
  const note = vo.call('note', () => {});
  try {
    verdicts = await vo.run(w.walk({ browser: 'chromium', slug, log, start, move, readPhrase: vo.readPhrase, wait: vo.wait, now: vo.now, note }));
    log.done();
  } catch (e) { error = e.message; }
  await hook({}, { status: error ? 'failed' : 'passed', error: { message: error } });
  const first = lines.length;
  if (again) {
    retry = 1;
    for (const s of w.ALL) {
      const l = begin('chromium', s);
      for (const r of w.rowsOf(s)) l.print(w.rowRecord('chromium', s, r, ['x'], { verdict: 'right', reason: 'r' }), r);
      l.done(); await hook({}, { status: 'passed' });
    }
  }
  console.log = log0;
  return { lines, own: lines.slice(0, first), held, error, moves: n + 1, calls: vo.calls, end: vo.now(),
    verdicts: verdicts && Object.fromEntries(verdicts.map(([r, v]) => [r, v.verdict])) };
}
const wrongRows = (got, slug) => [...new Set(got.own.filter((l) => l.includes('[verdict wrong]')).map((l) => l.match(/chromium (\S+)/)[1].slice(slug.length + 1)))];
"""


def walk_node(script):
    return node(WALK.replace("__ATTEMPTS__", json.dumps(os.path.join(VO, "vo_attempts.js")))
                .replace("__STAND_IN__", STAND_IN) + script)


def walk(**options):
    return walk_node(f"console.log(JSON.stringify(await walkOf({json.dumps(options)})));")


def line_of(got, slug, row):
    """The first attempt's one record of a row."""
    own, = [line for line in got["own"] if f" {slug}-{row} [" in line]
    return own


class WalkCase(unittest.TestCase):
    def assert_fails(self, lines, slug, row):
        text, status = generate("S19", lines, returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn(f"### `{slug}-{row}` (chromium)", retried(text))

    def assert_passes(self, lines, failed=()):
        text, status = generate("S19", lines, returncode=0, failed=failed)
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)


@unittest.skipUnless(NODE, "needs node")
class TheWalk(WalkCase):
    def test_every_example_walked_right_one_move_a_row(self):
        for slug, rows in EXPECTED.items():
            with self.subTest(slug=slug):
                says = {row: [[phrase, 100], [hint_of(row), 2000]] for row, phrase in rows.items()}
                got = walk(slug=slug, says=says)
                self.assertIsNone(got["error"])
                self.assertEqual(got["verdicts"], {row: "right" for row in rows})
                self.assertEqual(got["moves"], len(rows))
                self.assertEqual(len(got["own"]), len(rows))
                self.assert_passes(got["lines"])

    def test_the_hint_of_the_stop_before_can_come_first(self):
        for row, late in (("title", BUTTON_HINT), ("text", hint_of("example"))):
            with self.subTest(row=row):
                got = walk(says={row: [[late, 100], [EXPECTED["good-words"][row], 600]]})
                self.assertEqual(set(got["verdicts"].values()), {"right"})
                self.assert_passes(got["lines"])

    def test_a_row_with_other_words_or_none_is_wrong_and_the_rest_right(self):
        for says in ([["$20 $15", 100]], [[OWN, 100], ["Back button", 2900]], [],
                     [[OWN, 100], [BUTTON_HINT, 1500]], [[OWN, 100], ["Back button", 3500]],
                     [[OWN, 100], [BUTTON_HINT, 3500]],
                     # Neither this text nor the heading before it is a button.
                     [[BUTTON_HINT, 100], [OWN, 600]]):
            with self.subTest(says=says):
                got = walk(says={"text": says})
                self.assertEqual({r: v for r, v in got["verdicts"].items() if v != "right"}, {"text": "wrong"})
                self.assert_fails(got["lines"], "good-words", "text")

    def test_wrong_speech_and_then_a_failed_move(self):
        own = EXPECTED["good-allergens"]["text"]
        for says in ([[BAD, 100]], [[OWN, 100], [BUTTON_HINT, 1500]], [[MIXED, 100], [BAD, 900]], []):
            with self.subTest(says=says):
                says = [[own if phrase == OWN else phrase, at] for phrase, at in says]
                got = walk(slug="good-allergens", says={"text": says}, failRow="second")
                self.assertEqual(got["error"], "the command failed")
                self.assertIn("[verdict wrong]", line_of(got, "good-allergens", "text"))
                self.assertFalse([line for line in got["own"] if "-text [verdict right]" in line])
                self.assert_fails(got["lines"], "good-allergens", "text")

    def test_words_lost_before_a_hint_equal_to_the_last_are_incomplete(self):
        hint = hint_of("defect")
        says = {"description": [[EXPECTED["bad-line-through"]["description"], 100], [hint, 5000]], "defect": []}
        got = walk(slug="bad-line-through", says=says)
        line = line_of(got, "bad-line-through", "defect")
        self.assertIn("[verdict incomplete]", line)
        self.assertIn(f" | [before] {hint} / (nothing new) (", line)
        self.assert_passes(got["lines"], ["bad-line-through"])

    def test_what_is_held_is_never_called_right(self):
        # More can be heard of the row until it is printed.
        for slug, rows in EXPECTED.items():
            held = walk(slug=slug)["held"]
            self.assertGreater(len(held), 2 * len(rows))
            self.assertEqual([line for line in held if "[verdict right]" in line], [])

    def test_an_aborted_record_quotes_no_error(self):
        line = node("console.log(JSON.stringify(w.abortedRecord('chromium', 'x', new Error('AppleScript failed: ZEBRA'))));")
        self.assertTrue(line.startswith("S19VO chromium x [aborted] | "), line)
        self.assertNotIn("ZEBRA", line)


# Each call of the walk failing in turn, in a walk with one wrong thing in it,
# as in tool/test_voiceover_web_i16.py. A failure of a call after the wrong
# thing had been given must still print it; one before must print nothing
# wrong. A silent row has been given once it closed: at the first wait or read
# that began 3 s after its move. `runs` has the lines, a passing retry's among
# them, of the walk that failed at the first call after it and at the last.
FAILING = r"""
const [kind, slug, row] = __SCENARIO__;
const o = { slug, pollMs: 500, readMs: 100 };
const own = w.EXPECTED[slug][row];
const bad = { phrase: 'Nonsense slider', late: 'Nonsense slider', hint: 'You are currently on a button, inside of web content.' }[kind];
if (kind === 'phrase') o.says = { [row]: [[bad, 100]] };
if (kind === 'late') o.says = { [row]: [[own, 100], [bad, 4300]] };
if (kind === 'hint') o.says = { [row]: [[own, 100], [bad, 1500]] };
if (kind === 'silent') o.says = { [row]: [] };
const at = w.rowsOf(slug).indexOf(row);
const given = (got, i) => {
  if (kind === 'none') return false;
  if (kind !== 'silent') return got.calls.some((c) => c.name === 'read' && !c.failed && c.gave === bad);
  // The closing read is the first that began once the row's three seconds were over.
  const move = got.calls.filter((c) => c.name === 'move')[at];
  if (!move || move.failed || move.ended === null) return false;
  const closing = got.calls.findIndex((c) => c.name === 'read' && c.began >= move.ended + 3000);
  return closing >= 0 && !got.calls[closing].failed && i > closing;
};
const full = await walkOf(o);
const lost = []; const early = []; const names = new Set(); const runs = []; let saw = 0;
for (let i = 0; i < full.calls.length; i++) {
  const got = await walkOf({ ...o, fail: i });
  const wrong = wrongRows(got, slug);
  if (got.error === null) lost.push([i, 'no error']);
  if (given(got, i)) {
    saw += 1;
    names.add(got.calls[i].name);
    if (!wrong.includes(row)) lost.push([i, got.calls[i].name]);
  } else if (wrong.length) early.push([i, got.calls[i].name, wrong]);
  if (wrong.some((r) => r !== row)) early.push([i, got.calls[i].name, wrong]);
  if (kind === 'none' || given(got, i)) { if (runs.length < 2) runs.push(got.lines); else runs[1] = got.lines; }
}
console.log(JSON.stringify({ n: full.calls.length, full: wrongRows(full, slug), late: full.own.some((l) => l.includes('[late] Nonsense slider')), lost, early, saw, names: [...names].sort(), runs }));
"""


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(WalkCase):
    def check(self, kind, slug, row):
        got = walk_node(FAILING.replace("__SCENARIO__", json.dumps([kind, slug, row])))
        self.assertEqual(got["full"], [row])
        self.assertEqual(got["lost"], [], "a failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record of what was not given")
        self.assertGreater(got["saw"], 2)
        for lines in got["runs"]:
            self.assert_fails(lines, slug, row)
        return got

    def check_each(self, kind):
        for slug, row in STOPS:
            with self.subTest(kind=kind, slug=slug, row=row):
                got = self.check(kind, slug, row)
                if kind == "late":
                    self.assertTrue(got["late"])
                if row == "title":
                    # Every kind of call comes after the first row's.
                    self.assertEqual(got["names"], ["move", "note", "read", "wait"])

    def test_after_a_wrong_phrase(self):
        self.check_each("phrase")

    def test_after_a_silent_row(self):
        self.check_each("silent")

    def test_after_a_wrong_phrase_said_once_the_row_had_closed(self):
        self.check_each("late")

    def test_after_a_hint_that_is_not_true_of_the_stop(self):
        self.check_each("hint")

    def test_in_a_right_walk_a_retry_rescues_it(self):
        for slug in EXPECTED:
            with self.subTest(slug):
                got = walk_node(FAILING.replace("__SCENARIO__", json.dumps(["none", slug, None])))
                self.assertEqual([got["full"], got["lost"], got["early"]], [[], [], []])
                for lines in got["runs"]:
                    self.assert_passes(lines, [slug])


# A wrong phrase at every moment, from the first move to the last read.
ANY_MOMENT = r"""
const slug = 'good-words'; const bad = []; const rows = new Set(); let late = 0;
const o = { slug, pollMs: 500, readMs: 100, looks: 'turns', retry: false };
const names = w.rowsOf(slug);
for (let at = 0, end = 0; at <= end; at += 170) {
  const insert = { at, phrase: 'Nonsense slider', stands: 700 };
  const got = await walkOf({ ...o, insert });
  end = got.end;
  const n = rowOf(got.calls, (c) => c.name === 'move', insert);
  if (n === null && at + insert.stands <= got.end) bad.push([at, 'no read heard it']);
  if (n === null || n < 0) continue;
  rows.add(names[n]);
  if (!wrongRows(got, slug).includes(names[n])) bad.push([at, names[n], 'not wrong']);
  const line = got.own.find((l) => l.includes(` ${slug}-${names[n]} [`));
  if (!line.includes('Nonsense slider')) bad.push([at, 'not shown in its row', line]);
  if (line.includes('[late] Nonsense slider')) late += 1;
}
console.log(JSON.stringify({ late, rows: [...rows], bad }));
"""


@unittest.skipUnless(NODE, "needs node")
class AWrongPhraseAtAnyMoment(unittest.TestCase):
    def test_it_is_wrong_in_the_row_it_was_heard_in(self):
        got = walk_node(ANY_MOMENT)
        self.assertEqual(got["bad"], [])
        self.assertEqual(got["rows"], list(EXPECTED["good-words"]))
        self.assertGreater(got["late"], 5)


if __name__ == "__main__":
    unittest.main()
