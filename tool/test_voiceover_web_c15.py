"""C15's web VoiceOver walk and its judge, with no VoiceOver and no browser.

C15 has not been recorded: what these tests call right is what the walks file
forecasts, not what VoiceOver said. They hold the judge and the walk, whose
code is I16's (tool/test_voiceover_web_i16.py has every rule's own test), to
what C15 has of its own: rows with more than one allowed list, lists of two
phrases, a row that must be silent, and a page state of two parts. Whatever
was wrong before a failure must fail the run; what was right is incomplete
and rescued by the retry. The walk (web_tests/vo/c15_vo_walks.js) is run with
node on made-up speech, under test_vo_listener.py's stand-in clock, through
the attempt log the spec uses, and its lines are fed to
tool/voiceover_web.py."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402
from test_vo_listener import STAND_IN  # noqa: E402

WALKS = os.path.join(VO, "c15_vo_walks.js")
CLICK = "To click this button, press Control-Option-Space."
HINT = "You are currently on a button, inside of web content. " + CLICK
NOTIFICATION = "Claude, Done, all finished group To open the notifications menu, press Control-Option-N."
MIXED = "Claude, Review complete, File expanded button"
GROUP = "Plan menus group"
GOOD = ["good-shortcut", "good-accelerators"]
BAD = ["bad-no-shortcut", "bad-accelerators-only"]
ROWS = ["f10", "new", "export", "escape", "file", "opened"]


def node(script):
    code = f"import * as w from {json.dumps(WALKS)};\n" + script
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, check=True)
    return out.stdout.strip()


EXPECTED = json.loads(node("console.log(JSON.stringify(w.EXPECTED));")) if NODE else {}


@unittest.skipUnless(NODE, "needs node")
class WhatEachRowMayHave(unittest.TestCase):
    def assert_verdicts(self, cases, call="w.judge(...c)"):
        """[slug, row, phrases, verdict]."""
        got = json.loads(node(f"console.log(JSON.stringify({json.dumps([c[:3] for c in cases])}.map((c) => {call}.verdict)));"))
        self.assertEqual([(c, v) for c, v in zip(cases, got) if v != c[3]], [])

    def assert_so_far(self, cases):
        self.assert_verdicts(cases, "w.judgeSoFar(...c)")

    def test_the_rows_of_each_example(self):
        self.assertEqual({slug: list(rows) for slug, rows in EXPECTED.items()},
                         {**{s: ROWS for s in GOOD}, **{s: ["f10", "file", "opened"] for s in BAD}})

    def test_its_own_phrases_and_nothing_else(self):
        cases = []
        for slug, rows in EXPECTED.items():
            for row, lists in rows.items():
                for own in lists:
                    cases += [[slug, row, own, "right"], [slug, row, own + [HINT], "right"],
                              [slug, row, own + [NOTIFICATION], "right"],
                              # A role that Flutter does not give (FL-023).
                              [slug, row, own + ["File menu item"], "wrong"]]
                    cases += [[slug, row, own[:i] + [own[i] + " menu"] + own[i + 1:], "wrong"] for i in range(len(own))]
                silent = lists == [[]]
                self.assertEqual(silent, slug in BAD and row == "f10")
                cases += [[slug, row, [], "right" if silent else "wrong"],
                          [slug, row, [HINT], "right" if silent else "incomplete"],
                          [slug, row, [NOTIFICATION], "right" if silent else "incomplete"]]
        self.assert_verdicts(cases)

    def test_a_row_with_lists_of_two_phrases(self):
        shut, opened = "Export collapsed button", "Export expanded button"
        file = "File expanded button"
        cases = [  # [row, phrases, so far, closed]
            ["export", [shut], "incomplete", "right"], ["export", [opened], "incomplete", "right"],
            ["export", [shut, opened], "incomplete", "right"], ["export", [opened, shut], "wrong", "wrong"],
            ["export", [shut, shut], "wrong", "wrong"], ["export", [shut, opened, opened], "wrong", "wrong"],
            # The beginning of a list is not wrong yet, and is once the row closed.
            ["f10", [GROUP], "incomplete", "wrong"], ["f10", [GROUP, file], "incomplete", "right"],
            ["f10", [file], "incomplete", "right"], ["f10", [f"{GROUP} {file}"], "incomplete", "right"],
            ["f10", [file, GROUP], "wrong", "wrong"], ["f10", [GROUP, GROUP], "wrong", "wrong"],
            ["f10", [GROUP, f"{GROUP} {file}"], "wrong", "wrong"], ["f10", [GROUP, "File collapsed button"], "wrong", "wrong"],
            ["f10", ["Share button"], "wrong", "wrong"]]
        self.assert_so_far([["good-shortcut", row, heard, so_far] for row, heard, so_far, _ in cases])
        self.assert_verdicts([["good-shortcut", row, heard, closed] for row, heard, _, closed in cases])

    def test_any_speech_after_f10_in_the_bad_examples_is_wrong_at_once(self):
        cases = [[slug, "f10", [phrase], "wrong"] for slug in BAD for phrase in
                 ("Share button", "File expanded button", GROUP, f"{GROUP} File expanded button", "Nonsense slider")]
        self.assert_so_far(cases)
        self.assert_verdicts(cases)
        # The defect, and nothing else, is what tells the examples apart.
        for bad in BAD:
            self.assertEqual({r: l for r, l in EXPECTED[bad].items() if r != "f10"},
                             {r: EXPECTED["good-shortcut"][r] for r in ("file", "opened")})

    def test_no_row_can_be_right_with_the_last_phrase_of_the_row_before_it(self):
        # A phrase said twice running is read once.
        for slug, rows in EXPECTED.items():
            said = [["Share button"]] + [[own[-1] if own else "Share button" for own in lists] for lists in rows.values()]
            for before, (row, lists) in zip(said, rows.items()):
                self.assertEqual([own for own in lists if own and own[0] in before], [], f"{slug} {row}")

    def test_a_notification_never_hides_wrong_speech(self):
        cases = []
        for slug, rows in EXPECTED.items():
            for row, lists in rows.items():
                for wrong in ("Nonsense slider", "File menu item"):
                    cases += [[slug, row, p, "wrong"] for p in ([wrong], [MIXED, wrong], [wrong, MIXED],
                                                                [wrong, NOTIFICATION], [NOTIFICATION, wrong])]
                # Nothing wrong beside it: recorded again.
                cases += [[slug, row, p, "incomplete-notification"] for own in lists for p in (own + [MIXED], [MIXED] + own)]
                cases += [[slug, row, [own[0], MIXED, own[0]], "wrong"] for own in lists if own]
        self.assert_verdicts(cases)
        self.assert_so_far([[*c[:3], "wrong" if c[3] == "wrong" else "incomplete"] for c in cases])

    def test_hints(self):
        # By hand: every stop is a button in a group that has no name, in the web page.
        true = ["You are currently on a button.", HINT, CLICK,
                "You are currently on a button, group, inside of web content. " + CLICK,
                "You are currently in a group. To exit this group, press Control-Option-Shift-Up Arrow.",
                HINT + " To exit this web area, press Control-Option-Shift-Up Arrow.",
                "Press Control-Option-Command-Slash to bring up the more content menu."]
        false = ["You are currently on a menu item.", "You are currently on a menu button, inside of web content.",
                 "You are currently on a pop up button. " + CLICK, "You are currently on a menu bar.",
                 "You are currently on a button, 1 of 4.", "You are currently on a selectable text.",
                 "You are currently on a button, inside of a dialog. " + CLICK,
                 "To choose this menu item, press Control-Option-Space.",
                 "To exit this list, press Control-Option-Shift-Up Arrow."]
        cases = []
        for slug, rows in EXPECTED.items():
            for row, lists in rows.items():
                for own in lists:
                    for hint in true + false:
                        after = "right" if hint in true else "wrong"
                        # Before the row's own words it can be the row before's:
                        # not where the row has none, since the stop is Share still.
                        cases += [[slug, row, own + [hint], after], [slug, row, [hint] + own, "right" if own else after]]
                        if own:
                            cases += [[slug, row, own[:-1] + [f"{own[-1]} {hint}"], after], [slug, row, [hint], "incomplete"]]
        self.assert_verdicts(cases)

    def test_each_part_of_what_the_page_shows(self):
        got = json.loads(node("""
const out = []; const right = { verdict: 'right', reason: 'r' };
for (const slug of w.ALL) for (const row of w.rowsOf(slug)) {
  const good = w.stateOf(slug, row); const say = (seen) => w.rowVerdict(slug, row, right, seen).verdict;
  out.push([slug, row, say(good), say({ ...good, focus: 'view' }), say({ ...good, menus: 'view' }), say({}), say({ focus: good.focus })]);
}
console.log(JSON.stringify(out));"""))
        self.assertEqual(got, [[s, r, "right", "wrong", "wrong", "incomplete", "incomplete"] for s, rows in EXPECTED.items() for r in rows])
        # F10 opened the menus in a bad example, and said nothing.
        self.assertEqual(node("console.log(w.rowVerdict('bad-no-shortcut', 'f10', { verdict: 'right' }, w.STOPS.f10).verdict);"), "wrong")

    def test_late_speech_makes_a_row_worse_and_never_better(self):
        shut, opened = "Export collapsed button", "Export expanded button"
        cases = [  # [slug, row, heard, late, verdict]
            ["good-shortcut", "new", ["New button"], [], "right"], ["good-shortcut", "new", ["New button"], [HINT], "right"],
            ["good-shortcut", "new", ["New button"], [NOTIFICATION], "right"],
            ["good-shortcut", "new", ["New button"], [MIXED], "incomplete-notification"],
            ["good-shortcut", "new", ["New button"], [MIXED, "Nonsense slider"], "wrong"],
            ["good-shortcut", "new", ["New button"], ["New button"], "wrong"],
            ["good-shortcut", "new", ["New button"], ["You are currently on a menu item."], "wrong"],
            # What the row missed, said after it.
            ["good-shortcut", "new", [], ["New button"], "wrong"], ["good-shortcut", "new", [HINT], ["New button"], "incomplete"],
            ["good-shortcut", "new", [], [HINT], "incomplete"],
            ["good-shortcut", "f10", [GROUP], ["File expanded button"], "wrong"],
            # Export's menu opens as focus comes to it: both are one list.
            ["good-shortcut", "export", [shut], [opened], "right"], ["good-shortcut", "export", [opened], [shut], "wrong"],
            ["bad-no-shortcut", "f10", [], ["File expanded button"], "wrong"], ["bad-no-shortcut", "f10", [], [HINT], "right"],
            ["bad-no-shortcut", "f10", [], ["You are currently on a menu item."], "wrong"],
            ["bad-no-shortcut", "f10", [], [MIXED], "incomplete-notification"]]
        got = json.loads(node(f"console.log(JSON.stringify({json.dumps(cases)}.map(([s, r, h, l]) => w.lateVerdict(s, r, h, w.judge(s, r, h), l).verdict)));"))
        self.assertEqual([(c, v) for c, v in zip(cases, got) if v != c[4]], [])


# The real walk under the stand-in clock, as tool/test_voiceover_web_i16.py
# has it. `rows` says what each row's action makes VoiceOver say, [[phrase, ms
# after it began], ...], the row's first list from 100 ms on if not given;
# `during` what is said while the page is read after it; `page` the parts of
# that reading that are not as they should be. A passing retry of every
# example follows.
WALK = r"""
import { keepAttempts } from __ATTEMPTS__;
__STAND_IN__
async function walkOf({ slug = 'good-shortcut', rows = {}, during = {}, page = {}, actionMs = 300, pageMs = 20, failRow = null, retry: again = true, ...o } = {}) {
  const vo = standIn(o);
  const lines = []; const log0 = console.log;
  console.log = (l) => { lines.push(String(l)); };
  let hook = null; let retry = 0; let row = null; let error = null; let verdicts = null;
  const begin = keepAttempts({ afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) }, w.abortedRecord);
  const log = begin('chromium', slug);
  const held = []; const { hold } = log;
  log.hold = (key, line) => { held.push(line); hold(key, line); };
  const sent = vo.call('action', async () => { if (failRow === row) throw new Error('the command failed'); }, actionMs);
  const actions = Object.fromEntries(w.rowsOf(slug).map((name) => [name, () => {
    row = name;
    for (const [phrase, at] of rows[name] ?? w.EXPECTED[slug][name][0].map((p, i) => [p, 100 + 900 * i])) vo.say(phrase, at);
    return sent();
  }]));
  const read = vo.call('page', async () => ({ ...w.stateOf(slug, row), ...page[row] }), pageMs);
  const observe = () => { for (const [phrase, at] of during[row] ?? []) vo.say(phrase, at); return read(); };
  const start = vo.call('start', () => { vo.say('Share button', 100); }, 50);
  try {
    verdicts = await vo.run(w.walk({ browser: 'chromium', slug, log, start, actions, observe, readPhrase: vo.readPhrase, wait: vo.wait, now: vo.now }));
    log.done();
  } catch (e) { error = e.message; }
  await hook({}, { status: error ? 'failed' : 'passed', error: { message: error } });
  const first = lines.length;
  if (again) {
    retry = 1;
    for (const s of w.ALL) {
      const l = begin('chromium', s);
      for (const r of w.rowsOf(s)) l.print(w.rowRecord('chromium', s, r, ['x'], {}, { verdict: 'right', reason: 'r' }), r);
      l.done(); await hook({}, { status: 'passed' });
    }
  }
  console.log = log0;
  return { lines, own: lines.slice(0, first), held, error, calls: vo.calls, end: vo.now(),
    verdicts: verdicts && Object.fromEntries(verdicts.map(([r, v]) => [r, v.verdict])) };
}
const wrongRows = (got, slug) => [...new Set(got.own.filter((l) => l.includes('[verdict wrong]')).map((l) => l.match(/chromium (\S+)/)[1].slice(slug.length + 1)))];
"""


def walk_node(script):
    return json.loads(node(WALK.replace("__ATTEMPTS__", json.dumps(os.path.join(VO, "vo_attempts.js")))
                           .replace("__STAND_IN__", STAND_IN) + script))


def walk(**options):
    return walk_node(f"console.log(JSON.stringify(await walkOf({json.dumps(options)})));")


def line_of(got, slug, row):
    """The first attempt's one record of a row."""
    own, = [l for l in got["own"] if f" {slug}-{row} [" in l]
    return own


class WalkCase(unittest.TestCase):
    def assert_fails(self, lines, slug, row):
        text, status = generate("C15", lines, returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn(f"### `{slug}-{row}` (chromium)", retried(text))

    def assert_passes(self, lines, failed=()):
        text, status = generate("C15", lines, returncode=0, failed=failed)
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)


@unittest.skipUnless(NODE, "needs node")
class TheWalkItself(WalkCase):
    def test_a_right_walk_passes_with_each_of_its_lists(self):
        for slug, rows in EXPECTED.items():
            for form in range(3):
                with self.subTest(slug=slug, form=form):
                    says = {r: [[p, 100 + 900 * i] for i, p in enumerate(lists[form % len(lists)])] + [[HINT, 2500]]
                            for r, lists in rows.items()}
                    got = walk(slug=slug, rows=says)
                    self.assertIsNone(got["error"])
                    self.assertEqual(got["verdicts"], {r: "right" for r in rows})
                    self.assert_passes(got["lines"])

    def test_a_notification_beside_wrong_speech_fails_the_run(self):
        for slug, row in (("good-shortcut", "f10"), ("good-shortcut", "export"), ("bad-no-shortcut", "f10"), ("bad-no-shortcut", "opened")):
            for says in ([MIXED, "Nonsense slider"], ["Nonsense slider", MIXED]):
                for fails in (None, row):
                    with self.subTest(slug=slug, row=row, says=says, fails=fails):
                        got = walk(slug=slug, rows={row: [[p, 100 + 400 * i] for i, p in enumerate(says)]}, failRow=fails)
                        self.assertIn("[verdict wrong]", line_of(got, slug, row))
                        self.assert_fails(got["lines"], slug, row)

    def test_words_lost_before_a_hint_equal_to_the_last_are_incomplete(self):
        new = [["New button", 100], [HINT, 900]]
        got = walk(rows={"new": new, "export": []})
        line = line_of(got, "good-shortcut", "export")
        self.assertIn("[verdict incomplete]", line)
        self.assertIn(f" | [before] {HINT} / (nothing new) [focus: export; menus: file, export]", line)
        self.assert_passes(got["lines"], ["good-shortcut"])
        # With no such hint before it, silence is wrong.
        got = walk(rows={"export": []})
        self.assertIn("[verdict wrong]", line_of(got, "good-shortcut", "export"))
        self.assert_fails(got["lines"], "good-shortcut", "export")

    def test_a_silent_row_shows_what_was_read_before_it(self):
        line = line_of(walk(slug="bad-no-shortcut"), "bad-no-shortcut", "f10")
        self.assertIn(" | [before] Share button / (nothing new) [focus: next; menus: none] (right: ", line)

    def test_what_is_held_is_never_called_right(self):
        # More can be heard of the row until it is printed.
        for slug, rows in EXPECTED.items():
            held = walk(slug=slug)["held"]
            self.assertGreater(len(held), 2 * len(rows))
            self.assertEqual([l for l in held if "[verdict right]" in l], [])

    def test_wrong_menus_beside_a_mixed_notification_fail_the_run(self):
        got = walk(rows={"new": [[MIXED, 100]]}, page={"new": {"menus": "view"}}, failRow="export")
        self.assertIn("[verdict wrong]", line_of(got, "good-shortcut", "new"))
        self.assert_fails(got["lines"], "good-shortcut", "new")

    def test_an_aborted_record_quotes_no_error(self):
        line = node("console.log(w.abortedRecord('chromium', 'x', new Error('AppleScript failed: ZEBRA')));")
        self.assertTrue(line.startswith("C15VO chromium x [aborted] | "), line)
        self.assertNotIn("ZEBRA", line)


# Each call of the walk failing in turn, in a walk with one wrong thing in it,
# as in tool/test_voiceover_web_i16.py. A failure of a call after the wrong
# thing had been given must still print it; one before must print nothing
# wrong. `runs` has the lines, a passing retry's among them, of the walk that
# failed at the first call after it and of the one that failed at the last.
FAILING = r"""
const [kind, slug, row] = __SCENARIO__;
const bad = 'Nonsense slider';
const o = { slug, pollMs: 500, readMs: 100, pageMs: 700 };
if (kind === 'phrase') o.rows = { [row]: [[bad, 100]] };
if (kind === 'late') o.during = { [row]: [[bad, 50]] };
if (kind === 'missing') o.rows = { [row]: [] };
if (kind === 'focus' || kind === 'menus') o.page = { [row]: { [kind]: 'view' } };
const at = w.rowsOf(slug).indexOf(row);
const given = (got) => {
  const pages = got.calls.filter((c) => c.name === 'page');
  if (kind === 'none') return false;
  if (kind === 'missing') return pages.length > at;
  if (kind === 'focus' || kind === 'menus') return pages.length > at && pages[at].ended !== null && !pages[at].failed;
  return got.calls.some((c) => c.name === 'read' && !c.failed && c.gave === bad);
};
const full = await walkOf(o);
const lost = []; const early = []; const names = new Set(); const runs = []; let saw = 0;
for (let i = 0; i < full.calls.length; i++) {
  const got = await walkOf({ ...o, fail: i });
  const wrong = wrongRows(got, slug);
  if (got.error === null) lost.push([i, 'no error']);
  if (given(got)) {
    saw += 1;
    names.add(got.calls[i].name);
    if (!wrong.includes(row)) lost.push([i, got.calls[i].name]);
  } else if (wrong.length) early.push([i, got.calls[i].name, wrong]);
  if (wrong.some((r) => r !== row)) early.push([i, got.calls[i].name, wrong]);
  if (kind === 'none' || given(got)) { if (runs.length < 2) runs.push(got.lines); else runs[1] = got.lines; }
}
console.log(JSON.stringify({ n: full.calls.length, given: given(full), full: wrongRows(full, slug), lost, early, saw, names: [...names].sort(), runs }));
"""


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(WalkCase):
    def check(self, kind, slug, row):
        got = walk_node(FAILING.replace("__SCENARIO__", json.dumps([kind, slug, row])))
        self.assertTrue(got["given"])
        self.assertEqual(got["full"], [row])
        self.assertEqual(got["lost"], [], "a failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record of what was not given")
        self.assertGreater(got["saw"], 2)
        for lines in got["runs"]:
            self.assert_fails(lines, slug, row)
        return got["names"]

    def check_each(self, kind, rows):
        for slug, row in rows:
            with self.subTest(kind=kind, slug=slug, row=row):
                self.check(kind, slug, row)

    def test_after_a_wrong_phrase(self):
        self.check_each("phrase", [("good-shortcut", r) for r in ROWS] + [(s, "f10") for s in BAD])
        # Every kind of call comes after the first row's.
        self.assertEqual(self.check("phrase", "good-shortcut", "f10"), ["action", "page", "read", "wait"])

    def test_after_a_wrong_phrase_said_once_the_row_had_closed(self):
        self.check_each("late", [("good-shortcut", r) for r in ROWS] + [("bad-no-shortcut", "f10")])

    def test_after_a_silent_row(self):
        self.check_each("missing", [("good-shortcut", r) for r in ROWS])

    def test_after_a_wrong_focus_or_wrong_menus(self):
        for kind in ("focus", "menus"):
            self.check_each(kind, [("good-shortcut", r) for r in ROWS] + [("bad-accelerators-only", "f10")])

    def test_in_a_right_walk_a_retry_rescues_it(self):
        for slug in EXPECTED:
            with self.subTest(slug):
                got = walk_node(FAILING.replace("__SCENARIO__", json.dumps(["none", slug, None])))
                self.assertEqual([got["full"], got["lost"], got["early"]], [[], [], []])
                for lines in got["runs"]:
                    self.assert_passes(lines, [slug])


# A wrong phrase at every moment, from the first action to the last read.
ANY_MOMENT = r"""
const slug = __SLUG__; const bad = []; const rows = new Set(); let late = 0;
const o = { slug, pollMs: 500, readMs: 100, pageMs: 700, looks: 'turns', retry: false };
const names = w.rowsOf(slug);
for (let at = 0, end = 0; at <= end; at += 170) {
  const insert = { at, phrase: 'Nonsense slider', stands: 700 };
  const got = await walkOf({ ...o, insert });
  end = got.end;
  const n = rowOf(got.calls, (c) => c.name === 'action', insert);
  if (n === null && at + insert.stands <= got.end) bad.push([at, 'no read heard it']);
  if (n === null || n < 0) continue;
  rows.add(names[n]);
  // What it covered or cut short can make the next row wrong too.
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
        for slug in ("good-shortcut", "bad-no-shortcut"):
            with self.subTest(slug):
                got = walk_node(ANY_MOMENT.replace("__SLUG__", json.dumps(slug)))
                self.assertEqual(got["bad"], [])
                self.assertEqual(got["rows"], list(EXPECTED[slug]))
                self.assertGreater(got["late"], 5)


if __name__ == "__main__":
    unittest.main()
