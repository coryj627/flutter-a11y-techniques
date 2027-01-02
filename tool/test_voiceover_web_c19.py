"""C19's web VoiceOver walk and its judge, with no VoiceOver and no browser.

C19 has not been recorded: what these tests call right is what the walks file
predicts from V06's, S09's and F07's recordings, not what VoiceOver said of
C19. They hold the judge and the walk, whose code is I16's
(tool/test_voiceover_web_i16.py has every rule's own test): each row is right
with its phrase and nothing else, each defect is told from its good
counterpart, and a wrong phrase, a missing one or a wrong reading fails the
run, whatever call fails after it. The walk (web_tests/vo/c19_vo_walks.js) is
run with node on made-up speech, under test_vo_listener.py's stand-in clock,
through the attempt log the spec uses, and its lines are fed to
tool/voiceover_web.py."""
import json
import os
import re
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402
from test_vo_listener import STAND_IN  # noqa: E402

WALKS = os.path.join(VO, "c19_vo_walks.js")
V06 = os.path.join(VO, "..", "..", "docs", "evidence", "V06", "voiceover-web.md")
TECHNIQUE = os.path.join(VO, "..", "..", "lib", "techniques", "c19_data_table", "c19_data_table.dart")
TABLE_HELP = ("To navigate the cells within this table press @VOModifier(), and then Up Arrow, Down Arrow, "
              "Left Arrow, or Right Arrow.")
CLICK = "To click this button, press Control-Option-Space."
CHECK = "To select or deselect this checkbox, press Control-Option-Space."
NOTIFICATION = "Claude, Done, all finished group To open the notifications menu, press Control-Option-N."


def node(script):
    code = f"import * as w from {json.dumps(WALKS)};\n" + script
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, check=True)
    return out.stdout.strip()


def judge_all(calls):
    """The verdict on each [slug, row, phrases]."""
    return json.loads(node(f"console.log(JSON.stringify({json.dumps(calls)}.map((c) => w.judge(...c).verdict)));"))


EXPECTED = json.loads(node("console.log(JSON.stringify(w.EXPECTED));")) if NODE else {}
SLUGS = list(EXPECTED)


@unittest.skipUnless(NODE, "needs node")
class WhatEachRowMayHave(unittest.TestCase):
    def assert_verdicts(self, cases):
        """[slug, row, phrases, verdict]."""
        got = judge_all([c[:3] for c in cases])
        self.assertEqual([(c, v) for c, v in zip(cases, got) if v != c[3]], [])

    def test_its_phrase_and_nothing_else(self):
        cases = []
        for slug, rows in EXPECTED.items():
            for row, [[phrase]] in rows.items():
                cases += [[slug, row, [phrase], "right"], [slug, row, [phrase, NOTIFICATION], "right"],
                          [slug, row, [phrase, "Back button"], "wrong"], [slug, row, [phrase + " button"], "wrong"],
                          [slug, row, [], "wrong"], [slug, row, [NOTIFICATION], "incomplete"]]
        self.assert_verdicts(cases)

    def test_no_row_requires_the_phrase_of_the_row_before_it(self):
        # A phrase said twice running is read once.
        for slug, rows in EXPECTED.items():
            phrases = [lists[0][0] for lists in rows.values()]
            self.assertEqual([p for p, q in zip(phrases, phrases[1:]) if p == q], [], slug)

    def test_each_defect_differs_from_its_good_example(self):
        # The rows in which each bad example is expected to differ: there and
        # nowhere else, and what the good one says is wrong in it.
        body = [f"r{r}c{c}" for r in (2, 3, 4) for c in (1, 2, 3)]
        for bad, good, rows in [
                ("bad-values-alone", "good-data-table", [r for r in body if not r.endswith("c1")]),
                ("bad-no-headings", "good-table", body),
                ("bad-sort-arrow-only", "good-sort-buttons", ["r1c1", "r2c1", "r3c1", "r4c1"]),
                ("bad-sort-not-a-button", "good-sort-buttons", ["r1c1", "r1c2"]),
                ("bad-checkboxes-no-name", "good-checkboxes", ["r2c3", "r3c3", "r4c3"])]:
            with self.subTest(bad):
                cells = [r for r in EXPECTED[bad] if re.match(r"r\dc\d", r)]
                self.assertEqual(cells, [r for r in EXPECTED[good] if re.match(r"r\dc\d", r)])
                self.assertEqual([r for r in cells if EXPECTED[bad][r] != EXPECTED[good][r]], rows)
                self.assert_verdicts([[bad, r, EXPECTED[good][r][0], "wrong"] for r in rows]
                                     + [[good, r, EXPECTED[bad][r][0], "wrong"] for r in rows])

    def test_hints(self):
        text = "You are currently on a selectable text, inside of web content."
        cases = []
        for slug, row, hint, fits in [
                ("good-data-table", "table", TABLE_HELP, True), ("good-data-table", "r2c2", TABLE_HELP, False),
                ("good-data-table", "about", text, True), ("good-data-table", "title", text, False),
                ("good-sort-buttons", "r1c1", CLICK, True), ("bad-sort-not-a-button", "r1c1", CLICK, False),
                ("good-checkboxes", "r2c3", CHECK, True), ("good-checkboxes", "r2c2", CHECK, False)]:
            own = EXPECTED[slug][row][0][0]
            cases += [[slug, row, [own, hint], "right" if fits else "wrong"],
                      # Before the row's words it can be the row before's.
                      [slug, row, [hint, own], "right"], [slug, row, [hint], "incomplete"]]
        self.assert_verdicts(cases)

    def test_the_forms_are_those_v06_recorded(self):
        # A table of the same shape, as Chromium's VoiceOver read it.
        with open(V06, encoding="utf-8") as f:
            text = f.read()
        for phrase in ("table 4 columns, 3 rows", "Item column 1 of 4", "row 2 of 3 Item Apples column 1 of 4",
                       "Price 0.50 column 3 of 4", "end of table"):
            self.assertIn(phrase, text)
        rows = EXPECTED["good-data-table"]
        self.assertEqual([rows[r][0][0] for r in ("table", "r1c1", "r2c1", "r2c2", "table-end")],
                         ["table 3 columns, 4 rows", "Fruit column 1 of 3", "row 2 of 4 Fruit Apples column 1 of 3",
                          "Price Apples, $2.00 column 2 of 3", "end of table"])

    def test_the_screens_words_are_the_techniques(self):
        # The walks file has the titles and the defects of its own.
        with open(TECHNIQUE, encoding="utf-8") as f:
            source = re.sub(r"'\s*\n\s*'", "", f.read()).replace("\\$", "$")
        for slug, rows in EXPECTED.items():
            with self.subTest(slug):
                self.assertIn(f"slug: '{slug}',\n      title: '{rows['title'][0][0].removeprefix('heading level 1 ')}'", source)
                flagged = source.split(f"slug: '{slug}',")[1].split("slug: '")[0].split("customSolution:")
                self.assertEqual("note" in rows, len(flagged) == 2)
                if "note" in rows:
                    self.assertIn(f"'{rows['note'][0][0].split('Why it is flagged: ')[1]}'", flagged[1])
                if "defect" in rows:
                    self.assertIn(f"'{rows['defect'][0][0].removeprefix('Defect: ')}'", source)


# The real walk under the stand-in clock, as tool/test_voiceover_web_i16.py
# has it. `rows` says what each row's stop says, [[phrase, ms after the move
# began], ...], its own words 100 ms after it if not given; `during` what is
# said while its page is read; `page` what that reading gives. A passing retry
# of every example follows.
WALK = r"""
import { keepAttempts } from __ATTEMPTS__;
__STAND_IN__
async function walkOf({ slug = 'good-data-table', rows = {}, during = {}, page = {}, moveMs = 300, pageMs = 20, failRow = null, retry: again = true, ...o } = {}) {
  const vo = standIn(o);
  const lines = []; const events = []; const log0 = console.log;
  console.log = (l) => { lines.push(String(l)); };
  let hook = null; let retry = 0; let n = -1; let error = null; let verdicts = null;
  const begin = keepAttempts({ afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) }, w.abortedRecord);
  const log = begin('chromium', slug);
  const held = [];
  const { hold, print } = log;
  log.hold = (k, l) => { held.push([k, l, vo.calls.length]); hold(k, l); };
  log.print = (l, k) => { events.push(['print', k]); print(l, k); };
  const names = w.rowsOf(slug);
  const moved = vo.call('move', async () => { if (failRow === names[n]) throw new Error('the command failed'); }, moveMs);
  const move = () => {
    n += 1;
    events.push(['move', names[n]]);
    for (const [phrase, at] of rows[names[n]] ?? w.EXPECTED[slug][names[n]][0].map((p) => [p, 100])) vo.say(phrase, at);
    return moved();
  };
  const read = vo.call('page', async () => page[names[n]] ?? w.stateOf(slug).rows, pageMs);
  const start = [['focus', 'on Back']].map(([name, phrase]) => (command) =>
    command(vo.call(name, () => { vo.say(phrase, 100); }, 50))());
  const notes = [];
  const observe = { rows: () => { for (const [phrase, at] of during[names[n]] ?? []) vo.say(phrase, at); return read(); } };
  try {
    verdicts = await vo.run(w.walk({ browser: 'chromium', slug, log, start, readPhrase: vo.readPhrase, wait: vo.wait, now: vo.now, note: (n) => { notes.push(n); }, move, observe }));
    log.done();
  } catch (e) { error = e.message; }
  await hook({}, { status: error ? 'failed' : 'passed', error: { message: error } });
  const first = lines.length;
  if (again) {
    retry = 1;
    for (const s of w.ALL) {
      const l = begin('chromium', s);
      for (const r of w.rowsOf(s)) l.print(w.rowRecord('chromium', s, r, ['x'], 'state', { verdict: 'right', reason: 'r' }), r);
      l.done(); await hook({}, { status: 'passed' });
    }
  }
  console.log = log0;
  return { lines, own: lines.slice(0, first), events, held, notes, error, calls: vo.calls, end: vo.now(), rows: n + 1,
    verdicts: verdicts && Object.fromEntries(verdicts.map(([r, v]) => [r, v.verdict])) };
}
const wrongRows = (got, slug) => [...new Set(got.own.filter((l) => l.includes('[verdict wrong]')).map((l) => l.match(/chromium (\S+)/)[1].slice(slug.length + 1)))];
"""


def walk_node(script):
    return json.loads(node(WALK.replace("__ATTEMPTS__", json.dumps(os.path.join(VO, "vo_attempts.js")))
                           .replace("__STAND_IN__", STAND_IN) + script))


def walk(**options):
    return walk_node(f"console.log(JSON.stringify(await walkOf({json.dumps(options)})));")


@unittest.skipUnless(NODE, "needs node")
class TheWalkItself(unittest.TestCase):
    def test_a_right_walk_passes(self):
        for slug in SLUGS:
            with self.subTest(slug):
                got = walk(slug=slug)
                self.assertIsNone(got["error"])
                self.assertEqual(got["verdicts"], {r: "right" for r in EXPECTED[slug]})
                text, status = generate("C19", got["lines"], returncode=0, failed=[])
                self.assertTrue(result(text).startswith("Result: PASS"), result(text))
                self.assertEqual(status, 0)

    def test_the_help_for_the_table_is_no_speech_of_the_row_after_it(self):
        own = EXPECTED["good-data-table"]["table"][0][0]
        got = walk(rows={"table": [[own, 100], [TABLE_HELP, 2000]]})
        self.assertEqual(set(got["verdicts"].values()), {"right"})

    def test_an_aborted_record_quotes_no_error(self):
        line = node("console.log(w.abortedRecord('chromium', 'x', new Error('AppleScript failed: ZEBRA')));")
        self.assertTrue(line.startswith("C19VO chromium x [aborted] | "), line)
        self.assertNotIn("ZEBRA", line)


# Each call of the walk failing in turn, in a walk with one wrong thing in it,
# as in tool/test_voiceover_web_i16.py.
FAILING = r"""
const sc = __SCENARIO__;
const { kind, row, slug } = sc;
const bad = 'Back button';
const o = { slug, pollMs: 500, readMs: 100, pageMs: 700, retry: false };
if (kind === 'phrase') o.rows = { [row]: [[bad, 100]] };
if (kind === 'late') o.during = { [row]: [[bad, 50]] };
if (kind === 'missing') o.rows = { [row]: [] };
if (kind === 'reading') o.page = { [row]: 'Pears, Apples, Plums' };
const at = w.rowsOf(slug).indexOf(row);
const given = (got) => {
  const pages = got.calls.filter((c) => c.name === 'page');
  if (kind === 'missing') return pages.length > at;
  if (kind === 'reading') return pages.length > at && !pages[at].failed;
  return got.calls.some((c) => c.name === 'read' && !c.failed && c.gave === bad);
};
const full = await walkOf(o);
const lost = []; const early = []; const unheld = []; let saw = 0; let stopped = null;
for (let i = 0; i < full.calls.length; i++) {
  const got = await walkOf({ ...o, fail: i });
  const wrong = wrongRows(got, slug);
  if (got.error === null) lost.push([i, 'no error']);
  if (kind !== 'none' && given(got)) {
    saw += 1;
    if (!wrong.includes(row)) lost.push([i, got.calls[i].name]);
    stopped ??= i;
  } else if (wrong.length) early.push([i, got.calls[i].name, wrong]);
  if (wrong.some((r) => r !== row)) early.push([i, got.calls[i].name, wrong]);
}
const again = await walkOf({ ...o, retry: true, fail: stopped ?? full.calls.length - 2 });
console.log(JSON.stringify({ n: full.calls.length, given: kind === 'none' ? null : given(full), full: wrongRows(full, slug), lost, early, saw, lines: again.lines }));
"""


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(unittest.TestCase):
    def test_what_was_wrong_before_a_failure_fails_the_run(self):
        for kind, slug, row in [("phrase", "good-sort-buttons", "r1c1"), ("phrase", "bad-sort-arrow-only", "group-end"),
                                ("late", "good-sort-buttons", "table"), ("missing", "good-sort-buttons", "r2c2"),
                                ("reading", "good-sort-buttons", "table-end")]:
            with self.subTest(kind=kind, row=row):
                got = walk_node(FAILING.replace("__SCENARIO__", json.dumps({"kind": kind, "slug": slug, "row": row})))
                self.assertTrue(got["given"])
                self.assertEqual(got["full"], [row])
                self.assertEqual(got["lost"], [], "a failure lost the wrong record")
                self.assertEqual(got["early"], [], "a wrong record of what was not given")
                self.assertGreater(got["saw"], 0)
                text, status = generate("C19", got["lines"], returncode=0, failed=[slug])
                self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
                self.assertEqual(status, 1)
                self.assertIn(f"### `{slug}-{row}` (chromium)", retried(text))

    def test_a_stopped_walk_with_nothing_wrong_is_rescued_by_its_retry(self):
        got = walk_node(FAILING.replace("__SCENARIO__", json.dumps({"kind": "none", "slug": "good-sort-buttons", "row": None})))
        self.assertEqual([got["full"], got["lost"], got["early"]], [[], [], []])
        text, _ = generate("C19", got["lines"], returncode=0, failed=["good-sort-buttons"])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))


# A wrong phrase at every moment, from the first move to the last read.
ANY_MOMENT = r"""
const bad = []; const rows = new Set(); let ran = 0; let late = 0;
const slug = __SLUG__;
const o = { slug, pollMs: 500, readMs: 100, pageMs: 700, looks: 'turns', retry: false };
const names = w.rowsOf(slug);
for (let at = 0, end = 0; at <= end; at += 170) {
  const insert = { at, phrase: 'Back button', stands: 700 };
  const got = await walkOf({ ...o, insert });
  end = got.end;
  ran += 1;
  const n = rowOf(got.calls, (c) => c.name === 'move', insert);
  if (n === null && at + insert.stands <= got.end) bad.push([at, 'no read heard it']);
  if (n === null || n < 0) continue;
  rows.add(names[n]);
  const wrong = wrongRows(got, slug);
  // What it covered or cut short can make its own row or the next wrong too.
  if (!wrong.includes(names[n])) bad.push([at, names[n], wrong]);
  const line = got.own.find((l) => l.includes(` ${slug}-${names[n]} [`));
  if (!line.includes('Back button')) bad.push([at, 'not shown in its row', line]);
  if (line.includes('[late] Back button')) late += 1;
}
console.log(JSON.stringify({ ran, late, rows: [...rows], bad: bad.slice(0, 5), nBad: bad.length }));
"""


@unittest.skipUnless(NODE, "needs node")
class AWrongPhraseAtAnyMoment(unittest.TestCase):
    def test_it_is_wrong_in_the_row_it_was_heard_in(self):
        got = walk_node(ANY_MOMENT.replace("__SLUG__", '"good-sort-buttons"'))
        self.assertEqual(got["nBad"], 0, got["bad"])
        self.assertEqual(got["rows"], list(EXPECTED["good-sort-buttons"]))
        self.assertGreater(got["late"], 5)


if __name__ == "__main__":
    unittest.main()
