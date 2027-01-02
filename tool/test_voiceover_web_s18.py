"""S18's web VoiceOver walk and its judge, with no VoiceOver and no browser.

S18 has not been recorded: what these tests call right is what the walks file
forecasts, not what VoiceOver said. They hold the judge and the walk, whose
code is I16's (tool/test_voiceover_web_i16.py has every rule's own test), to
what S18 promises: whatever was wrong before a failure, silence included,
fails the run, and what was right is incomplete and rescued by the retry. The
walk (web_tests/vo/s18_vo_walks.js) is run with node on made-up speech, under
test_vo_listener.py's stand-in clock, through the attempt log the spec uses,
and its lines are fed to tool/voiceover_web.py."""
import json
import os
import pathlib
import re
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402
from test_vo_listener import STAND_IN  # noqa: E402

WALKS = os.environ.get("S18_WALKS", os.path.join(VO, "s18_vo_walks.js"))
LIB = pathlib.Path(__file__).resolve().parent.parent / "lib" / "techniques" / "s18_pronunciation"
NOTIFICATION = "Claude, Done, all finished group To open the notifications menu, press Control-Option-N."
MIXED = "Claude, Review complete, Bass workshop"
BUTTON = "You are currently on a button, inside of web content. To click this button, press Control-Option-Space."


def node(script):
    code = f"import * as w from {json.dumps(WALKS)};\n" + script
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, check=True)
    return out.stdout.strip()


EXPECTED = json.loads(node("console.log(JSON.stringify(w.EXPECTED));")) if NODE else {}
EVERY_ROW = [(slug, row) for slug, rows in EXPECTED.items() for row in rows]


def hint(row):
    """VoiceOver's help for the stop of `row`, as other recordings have it."""
    role = {"title": "heading level 1", "example": "heading level 2"}.get(row, "selectable text")
    return f"You are currently on a {role}, inside of web content."


@unittest.skipUnless(NODE, "needs node")
class WhatEachRowMayHave(unittest.TestCase):
    def assert_verdicts(self, cases, call="w.judge(...c)"):
        """[slug, row, phrases, verdict]."""
        got = json.loads(node(f"console.log(JSON.stringify({json.dumps([c[:3] for c in cases])}.map((c) => {call}.verdict)));"))
        self.assertEqual([(c, v) for c, v in zip(cases, got) if v != c[3]], [])

    def test_the_expected_words_are_the_pages(self):
        code = "".join(f.read_text(encoding="utf-8") for f in sorted(LIB.glob("*.dart")))
        # Dart's split string literals and escapes, undone.
        flat = re.sub(r"'\s*\n\s*'", "", code).replace("\\'", "'")
        for slug, rows in EXPECTED.items():
            self.assertIn(f"slug: '{slug}'", flat)
            self.assertIn(f"title: '{rows['title'].removeprefix('heading level 1 ')}'", flat)
            self.assertEqual(list(rows), ["title", "about", *(["defect"] if slug.startswith("bad") else []), "example", "text"])
            # The same words said again are read once: no row may follow one that has its words.
            self.assertEqual(len(set(rows.values())), len(rows))
            if slug.startswith("bad"):
                self.assertIn(f"'{rows['defect'].removeprefix('Defect: ')}'", flat)
        self.assertEqual(flat.count("slug: '"), len(EXPECTED))

    def test_its_own_phrase_once_and_nothing_else(self):
        cases = []
        for slug, row in EVERY_ROW:
            own, help_ = EXPECTED[slug][row], hint(row)
            cases += [[slug, row, p, "right"] for p in
                      ([own], [own, help_], [f"{own} {help_}"], [f"{own}. {help_}"], [help_, own], [f"{help_} {own}"], [BUTTON, own],
                       [own, NOTIFICATION], [NOTIFICATION, own])]
            cases += [[slug, row, p, "wrong"] for p in
                      ([], ["Wrong words"], [own, "Wrong words"], ["Wrong words", own], [own, own], [f"{own}."],
                       [f"{own} button"], [own, BUTTON], [f"{own} {BUTTON}"], [f"{BUTTON} {own}"],
                       [f"{help_} {BUTTON} {own}"], [MIXED, "Wrong words"],
                       ["Wrong words", MIXED], [own, MIXED, own])]
            cases += [[slug, row, p, "incomplete"] for p in ([help_], [BUTTON], [NOTIFICATION])]
            cases += [[slug, row, p, "incomplete-notification"] for p in ([MIXED], [own, MIXED], [MIXED, own])]
        self.assert_verdicts(cases)
        # Before the row has closed, what is wrong is wrong at once, but for silence.
        self.assert_verdicts([[*c[:3], "wrong" if c[3] == "wrong" and c[2] else "incomplete"] for c in cases], "w.judgeSoFar(...c)")

    def test_hints(self):
        # By hand: the title is in the web page alone, the rest in the scroll view's group too.
        anywhere = ["Press Control-Option-Command-Slash to bring up the more content menu.",
                    "To exit this web area, press Control-Option-Shift-Up Arrow."]
        in_group = ["To exit this group, press Control-Option-Shift-Up Arrow."]
        cases = []
        for slug, row in EVERY_ROW:
            own = EXPECTED[slug][row]
            role = hint(row).removesuffix(", inside of web content.")
            others = {hint(r).removesuffix(", inside of web content.") for r in EXPECTED[slug]} - {role}
            true = [f"{role}.", hint(row), *anywhere] + ([] if row == "title" else in_group)
            false = [f"{o}." for o in others] + ["You are currently on a button.", "You are currently in a group.",
                                                 "To click this button, press Control-Option-Space.",
                                                 "To exit this list, press Control-Option-Shift-Up Arrow.",
                                                 f"{role}, inside of a dialog."] + (in_group if row == "title" else [])
            cases += [[slug, row, [own, h], "right"] for h in true] + [[slug, row, [own, h], "wrong"] for h in false]
        self.assert_verdicts(cases)

    def test_the_bad_examples_words_against_the_good_ones(self):
        text = {slug: rows["text"] for slug, rows in EXPECTED.items()}
        self.assert_verdicts([["good-pronunciation", "text", [text["bad-ambiguous"]], "wrong"],
                              ["bad-ambiguous", "text", [text["good-pronunciation"]], "wrong"],
                              ["bad-respelled", "text", ["The file is in JSON format."], "wrong"]])
        # What words cannot tell: the mark (FL-020).
        self.assertEqual(text["good-spelled-code"], text["bad-unmarked"])

    def test_late_speech_makes_a_row_worse_and_never_better(self):
        own, help_ = EXPECTED["bad-ambiguous"]["text"], hint("text")
        cases = [  # [heard, late, verdict]
            [[own], [], "right"], [[own], [help_], "right"], [[own], [NOTIFICATION], "right"],
            [[own], [MIXED], "incomplete-notification"], [[own], [own], "wrong"], [[own], [BUTTON], "wrong"],
            [[own], ["Wrong words"], "wrong"], [[own], [MIXED, "Wrong words"], "wrong"],
            [[], [own], "wrong"], [[], [help_], "incomplete"], [[], [NOTIFICATION], "wrong"],
            [[help_], [own], "incomplete"], [["Wrong words"], [own], "wrong"]]
        got = json.loads(node(f"console.log(JSON.stringify({json.dumps(cases)}.map(([h, l]) => "
                              "w.lateVerdict('bad-ambiguous', 'text', h, w.judge('bad-ambiguous', 'text', h), l).verdict)));"))
        self.assertEqual([(c, v) for c, v in zip(cases, got) if v != c[2]], [])


# The real walk under the stand-in clock. `says` is what each row's move makes
# VoiceOver say, [[phrase, ms after it began], ...], the row's own phrase at
# 100 ms if not given; `during` what is said while the title is read after it;
# `titles` the titles that are not as they should be; `help` whether each stop
# has VoiceOver's help after its words, without which every wait ends at its
# limit and is noted. A passing retry of every example follows.
WALK = r"""
import { keepAttempts } from __ATTEMPTS__;
__STAND_IN__
const roles = { title: 'heading level 1', example: 'heading level 2' };
const hintOf = (row) => `You are currently on a ${roles[row] ?? 'selectable text'}, inside of web content.`;
async function walkOf({ slug = 'bad-ambiguous', says = {}, during = {}, titles = {}, help = false, failRow = null, ...o } = {}) {
  const vo = standIn(o);
  const lines = []; const log0 = console.log;
  console.log = (l) => { lines.push(String(l)); };
  let hook = null; let retry = 0; let n = -1; let error = null; let verdicts = null;
  const rows = w.rowsOf(slug);
  const begin = keepAttempts({ afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) }, w.abortedRecord);
  const log = begin('chromium', slug);
  const held = []; const { hold } = log;
  log.hold = (key, line) => { held.push(line); hold(key, line); };
  const sent = vo.call('move', async () => { if (failRow === rows[n]) throw new Error('the command failed'); }, 300);
  const move = () => {
    n += 1;
    for (const [phrase, at] of says[rows[n]] ?? [[w.EXPECTED[slug][rows[n]], 100], ...(help ? [[hintOf(rows[n]), 2500]] : [])]) vo.say(phrase, at);
    return sent();
  };
  const read = vo.call('title', async () => titles[rows[n]] ?? w.titleOf(slug), o.titleMs ?? 20);
  const readTitle = () => { for (const [phrase, at] of during[rows[n]] ?? []) vo.say(phrase, at); return read(); };
  const start = ['Example', 'Back button'].map((phrase) => (command) => command(vo.call('start', () => { vo.say(phrase, 100); }, 50))());
  try {
    verdicts = await vo.run(w.walk({ browser: 'chromium', slug, log, start, move, readTitle, readPhrase: vo.readPhrase,
      wait: vo.wait, now: vo.now, note: vo.call('note', () => {}, 10) }));
    log.done();
  } catch (e) { error = e.message; }
  await hook({}, { status: error ? 'failed' : 'passed', error: { message: error } });
  const first = lines.length;
  retry = 1;
  for (const s of w.ALL) {
    const l = begin('chromium', s);
    for (const r of w.rowsOf(s)) l.print(w.rowRecord('chromium', s, r, ['x'], 'x', { verdict: 'right', reason: 'r' }), r);
    l.done(); await hook({}, { status: 'passed' });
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


def walks(cases):
    return walk_node(f"const out = []; for (const o of {json.dumps(cases)}) out.push(await walkOf(o)); console.log(JSON.stringify(out));")


def line_of(got, slug, row):
    """The first attempt's one record of a row."""
    own, = [l for l in got["own"] if f" {slug}-{row} [" in l]
    return own


class WalkCase(unittest.TestCase):
    def assert_fails(self, lines, slug, row):
        text, status = generate("S18", lines, returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn(f"### `{slug}-{row}` (chromium)", retried(text))

    def assert_passes(self, lines, failed=()):
        text, status = generate("S18", lines, returncode=0, failed=failed)
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)


@unittest.skipUnless(NODE, "needs node")
class TheWalkItself(WalkCase):
    def test_a_right_walk_passes_with_and_without_help(self):
        cases = [{"slug": slug, "help": help_} for slug in EXPECTED for help_ in (True, False)]
        for case, got in zip(cases, walks(cases)):
            with self.subTest(case):
                self.assertIsNone(got["error"])
                self.assertEqual(got["verdicts"], {r: "right" for r in EXPECTED[case["slug"]]})
                self.assert_passes(got["lines"])
                # Without help every wait ends at its limit, and is noted.
                self.assertEqual(sum(c["name"] == "note" for c in got["calls"]), 2 + (0 if case["help"] else len(EXPECTED[case["slug"]])))
                # More can be heard of a row until it is printed.
                self.assertGreater(len(got["held"]), 3 * len(got["verdicts"]))
                self.assertEqual([l for l in got["held"] if "[verdict right]" in l], [])

    def test_silence_after_a_hint_that_the_stop_gives_too_is_incomplete(self):
        # about and defect are both plain texts: the same hint, which looks like no change.
        slug = "bad-ambiguous"
        [same, other, none] = walks([{"slug": slug, "help": True, "says": {"defect": []}},
                                     {"slug": slug, "help": True, "says": {"example": []}},
                                     {"slug": slug, "says": {"defect": []}}])
        line = line_of(same, slug, "defect")
        self.assertIn("[verdict incomplete]", line)
        self.assertIn(f" | [before] {hint('about')} / (nothing new) [title: Pronunciation not given]", line)
        self.assert_passes(same["lines"], [slug])
        # A text's hint is not a heading's, and words are no hint: silence is wrong.
        for got, row in ((other, "example"), (none, "defect")):
            self.assertIn("[verdict wrong]", line_of(got, slug, row))
            self.assert_fails(got["lines"], slug, row)

    def test_a_notification_beside_wrong_words_fails_the_run(self):
        cases = [{"slug": slug, "says": {row: [[p, 100 + 400 * i] for i, p in enumerate(says)]}, "failRow": fails}
                 for slug, row in EVERY_ROW for says in ([MIXED, "Wrong words"], ["Wrong words", MIXED]) for fails in (None, row)]
        for case, got in zip(cases, walks(cases)):
            row, = case["says"]
            with self.subTest(case):
                self.assertIn("[verdict wrong]", line_of(got, case["slug"], row))
                self.assert_fails(got["lines"], case["slug"], row)

    def test_an_aborted_record_quotes_no_error(self):
        line = node("console.log(w.abortedRecord('chromium', 'x', new Error('AppleScript failed: ZEBRA')));")
        self.assertTrue(line.startswith("S18VO chromium x [aborted] | "), line)
        self.assertNotIn("ZEBRA", line)


# Each call of the walk failing in turn, in a walk with one wrong thing in it.
# A failure of a call after the wrong thing had been given must still print
# it; one before must print nothing wrong. `runs` has the lines, a passing
# retry's among them, of the walk that failed at the first call after it and
# of the one that failed at the last.
FAILING = r"""
const [kind, slug, row, help] = __SCENARIO__;
const bad = 'Wrong words';
const o = { slug, help, pollMs: 500, readMs: 100, titleMs: 700 };
if (kind === 'phrase') o.says = { [row]: [[bad, 100], ...(help ? [[hintOf(row), 2500]] : [])] };
if (kind === 'late') o.during = { [row]: [[bad, 50]] };
if (kind === 'silent') o.says = { [row]: [] };
if (kind === 'title') o.titles = { [row]: 'Flutter A11Y Techniques' };
const at = w.rowsOf(slug).indexOf(row);
const given = (got) => {
  const titles = got.calls.filter((c) => c.name === 'title');
  if (kind === 'none') return false;
  // The title is read once the row has closed with no failure in it.
  if (kind === 'silent') return titles.length > at;
  if (kind === 'title') return titles.length > at && titles[at].ended !== null && !titles[at].failed;
  return got.calls.some((c) => c.name === 'read' && !c.failed && c.gave === bad);
};
const full = await walkOf(o);
const lost = {}; const early = []; const names = new Set(); const runs = []; let saw = 0;
for (let i = 0; i < full.calls.length; i++) {
  const got = await walkOf({ ...o, fail: i });
  const wrong = wrongRows(got, slug);
  const { name } = got.calls[i];
  if (got.error === null) lost[`${name}, no error`] = i;
  if (given(got)) {
    saw += 1;
    names.add(name);
    if (!wrong.includes(row)) lost[name] = (lost[name] ?? 0) + 1;
  } else if (wrong.length) early.push([i, name, wrong]);
  if (wrong.some((r) => r !== row)) early.push([i, name, wrong]);
  if (kind === 'none' || given(got)) { if (runs.length < 2) runs.push(got.lines); else runs[1] = got.lines; }
}
console.log(JSON.stringify({ n: full.calls.length, given: given(full), full: wrongRows(full, slug), lost, early, saw, names: [...names].sort(), runs }));
"""


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(WalkCase):
    def sweep(self, *scenario):
        return walk_node(FAILING.replace("__SCENARIO__", json.dumps(scenario)))

    def check_each(self, kind, rows=None, help_=False):
        names = set()
        for slug, row in rows or EVERY_ROW:
            with self.subTest(kind=kind, slug=slug, row=row, help=help_):
                got = self.sweep(kind, slug, row, help_)
                self.assertTrue(got["given"])
                self.assertEqual(got["full"], [row])
                self.assertEqual(got["lost"], {}, "a failure lost the wrong record")
                self.assertEqual(got["early"], [], "a wrong record of what was not given")
                self.assertGreater(got["saw"], 2)
                names.update(got["names"])
                for lines in got["runs"]:
                    self.assert_fails(lines, slug, row)
        # Every kind of call comes after some row, the note of a wait that
        # ended at its limit among them.
        self.assertEqual(names, {"move", "title", "read", "wait"} | (set() if help_ else {"note"}))

    def test_after_a_wrong_phrase(self):
        self.check_each("phrase")
        self.check_each("phrase", [("bad-respelled", r) for r in EXPECTED["bad-respelled"]], True)

    def test_after_a_wrong_phrase_said_once_the_row_had_closed(self):
        self.check_each("late")

    def test_after_a_silent_row(self):
        self.check_each("silent")

    def test_after_a_wrong_title(self):
        self.check_each("title")

    def test_in_a_right_walk_a_retry_rescues_it(self):
        for slug in EXPECTED:
            for help_ in (False, True):
                with self.subTest(slug=slug, help=help_):
                    got = self.sweep("none", slug, None, help_)
                    self.assertEqual([got["full"], got["lost"], got["early"]], [[], {}, []])
                    for lines in got["runs"]:
                        self.assert_passes(lines, [slug])


if __name__ == "__main__":
    unittest.main()
