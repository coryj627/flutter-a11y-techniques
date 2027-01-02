"""S07's web VoiceOver walk and its judge, with no VoiceOver and no browser.

NOT RECORDED YET: the walk has never been run with VoiceOver, so nothing here
says that VoiceOver speaks as EXPECTED has it. This only shows that the walk
and its judge work: the walk (walk in web_tests/vo/s07_vo_walks.js) is run
with node on made-up speech, under test_vo_listener.py's stand-in clock,
through the attempt log the spec uses (web_tests/vo/vo_attempts.js), and the
lines it prints, with those of a passing retry, are fed to
tool/voiceover_web.py. The machinery is I16's, and test_voiceover_web_i16.py
tests it in more ways."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402
from test_vo_listener import STAND_IN  # noqa: E402

WALKS = os.path.join(VO, "s07_vo_walks.js")
SPEC = os.path.join(VO, "s07_landmarks_regions_vo.spec.js")
BUTTON = "You are currently on a button, inside of web content. To click this button, press Control-Option-Space."
TEXT = "You are currently on a selectable text, inside of web content."
FIELD = ("You are currently on a text field, inside of web content. To enter text in this field, type. "
         "To exit this web area, press Control-Option-Shift-Up Arrow.")


def node(script):
    code = f"const w = await import({json.dumps(WALKS)});\n{script}"
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, check=True)
    return out.stdout.strip()


def judge(slug, row, phrases):
    return node(f"console.log(w.judge({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)}).verdict);")


def judge_all(calls):
    return json.loads(node(f"console.log(JSON.stringify({json.dumps(calls)}.map((c) => w.judge(...c).verdict)));"))


EXPECTED = json.loads(node("console.log(JSON.stringify(w.EXPECTED));")) if NODE else {}
SLUGS = list(EXPECTED)


def phrase(slug, row):
    return EXPECTED[slug][row][0][0]


# The real walk under the stand-in clock. `rows` says what each row's stop
# says, [[phrase, ms after the move began], ...], its own words 100 ms after
# it if not given; `during` what is said while its page is read; `page` what
# that reading gives. The start's two commands say 'the page' and 'on Back',
# which are no row's. The rest is standIn's. A passing retry of every example
# follows. `saw` is whether the walk was given what the scenario calls wrong.
WALK = r"""
import { keepAttempts } from __ATTEMPTS__;
__STAND_IN__
async function walkOf({ slug = 'good-page', rows = {}, during = {}, page = {}, moveMs = 300, pageMs = 20, failRow = null, retry: again = true, ...o } = {}) {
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
  const read = vo.call('page', async () => page[names[n]] ?? w.stateOf(slug, names[n]).page, pageMs);
  const start = [['click', 'the page'], ['focus', 'on Back']].map(([name, phrase]) => (command) =>
    command(vo.call(name, () => { vo.say(phrase, 100); }, 50))());
  const notes = [];
  const observe = { page: () => { for (const [phrase, at] of during[names[n]] ?? []) vo.say(phrase, at); return read(); } };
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


def first_line(got, slug, row):
    """The first attempt's one record of a row, or None."""
    own = [l for l in got["own"] if f" {slug}-{row} [" in l]
    assert len(own) < 2, own
    return own[0] if own else None


@unittest.skipUnless(NODE, "needs node")
class TheRows(unittest.TestCase):
    def test_every_row_is_right_as_listed_and_wrong_with_anything_else(self):
        calls, want = [], []
        for slug in SLUGS:
            for row, [own] in EXPECTED[slug].items():
                calls += [[slug, row, own], [slug, row, []], [slug, row, ["zebra"]], [slug, row, own + ["zebra"]], [slug, row, own + own]]
                want += ["right", "wrong", "wrong", "wrong", "wrong"]
        self.assertEqual(judge_all(calls), want)

    def test_no_row_requires_the_phrase_of_the_row_before_it(self):
        for slug in SLUGS:
            said = [phrase(slug, row) for row in EXPECTED[slug]]
            for before, now in zip(said, said[1:]):
                self.assertNotEqual(before, now, slug)

    def test_each_defect_is_in_the_rows(self):
        def said(slug):
            return [phrase(slug, row) for row in EXPECTED[slug]]
        landmarks = ["end of banner", "navigation", "end of navigation", "main", "end of main", "complementary", "end of complementary",
                     "content information"]
        good = said("good-page")
        self.assertEqual([p for p in good if p in landmarks], landmarks)
        # No landmark is heard; all else is the same.
        self.assertEqual(said("bad-no-landmarks"), [p for p in good if p not in landmarks])
        # Nothing says where the main content begins, after the navigation.
        self.assertNotIn("main", said("bad-main-round-all"))
        self.assertEqual(said("bad-main-round-all"), [p for p in good[:11] if p not in ("main", "end of banner")])
        # Both regions have one name.
        self.assertEqual(said("bad-same-name"),
                         [p if "region" not in p else p.replace("Opening hours", "Details").replace("Getting here", "Details")
                          for p in said("good-named-regions")])
        # No form.
        self.assertEqual(said("bad-form-no-name"), [p for p in said("good-form") if p != "Suggest a book form"])

    def test_the_guesses_are_listed(self):
        """Every phrase of a landmark but "navigation", which I15 recorded, is listed as not heard."""
        guesses = set(json.loads(node("console.log(JSON.stringify(w.NOT_HEARD));")))
        said = {phrase(slug, row) for slug in SLUGS for row in EXPECTED[slug]}
        self.assertEqual(guesses, {p for p in said if p.split(" ")[-1] in ("main", "complementary", "information", "region", "form", "navigation", "banner")}
                         - {"navigation"})

    def test_a_hint_that_is_not_true_of_its_stop_is_wrong(self):
        for slug, row, hint, verdict in [
            ("good-page", "events", BUTTON, "right"), ("good-page", "news", TEXT, "right"), ("good-form", "title", FIELD, "right"),
            ("good-page", "nav", "You are currently on a navigation, inside of web content.", "right"),
            ("good-page", "news", "You are currently on a selectable text, inside of a main.", "right"),
            ("good-page", "books", "You are currently on a heading level 2, inside of web content.", "right"),
            ("good-page", "books", "You are currently on a heading level 1, inside of web content.", "wrong"),
            ("good-page", "news", BUTTON, "wrong"), ("good-page", "events", FIELD, "wrong"),
            ("good-page", "page-title", "You are currently on a heading level 1, inside of a banner.", "right"),
            # The defects, heard in a hint.
            ("bad-no-landmarks", "page-title", "You are currently on a heading level 1, inside of a banner.", "wrong"),
            ("bad-no-landmarks", "news", "You are currently on a selectable text, inside of a main.", "wrong"),
            ("bad-no-landmarks", "events", "You are currently on a button, inside of a navigation.", "wrong"),
        ]:
            with self.subTest(slug=slug, row=row, hint=hint):
                self.assertEqual(judge(slug, row, [phrase(slug, row), hint]), verdict)

    def test_a_hint_alone_is_incomplete(self):
        self.assertEqual(judge("good-form", "title", [FIELD]), "incomplete")


@unittest.skipUnless(NODE, "needs node")
class TheWalkItself(unittest.TestCase):
    def outcome(self, got, slug):
        text, status = generate("S07", got["lines"], returncode=0, failed=[slug])
        return result(text), status, text

    def assert_fails(self, got, slug, row):
        self.assertIn("[verdict wrong]", first_line(got, slug, row) or "")
        line, status, text = self.outcome(got, slug)
        self.assertTrue(line.startswith("Result: FAIL"), line)
        self.assertEqual(status, 1)
        self.assertIn(f"### `{slug}-{row}` (chromium)", retried(text))

    def test_a_right_walk_passes(self):
        for slug in SLUGS:
            for at in (0, 100, 2700):
                with self.subTest(slug=slug, at=at):
                    got = walk(slug=slug, rows={r: [[phrase(slug, r), at]] for r in EXPECTED[slug]})
                    self.assertIsNone(got["error"])
                    self.assertEqual(got["verdicts"], {r: "right" for r in EXPECTED[slug]})
                    self.assertTrue(self.outcome(got, slug)[0].startswith("Result: PASS"))

    def test_silence_or_a_wrong_phrase_fails_though_a_retry_passes(self):
        for row in ("page-title", "banner-end", "main", "main-end", "aside", "footer-text"):
            with self.subTest(row=row):
                self.assert_fails(walk(rows={row: []}), "good-page", row)
                self.assert_fails(walk(rows={row: [["zebra", 100]]}), "good-page", row)

    def test_late_speech_is_the_rows(self):
        got = walk(during={"main": [["zebra", 50]]}, pageMs=400)
        self.assert_fails(got, "good-page", "main")
        self.assertIn("[late] zebra", first_line(got, "good-page", "main"))

    def test_another_page_on_the_screen_is_wrong(self):
        self.assert_fails(walk(page={"events": "(none)"}), "good-page", "events")

    def test_a_failed_move_is_incomplete_and_rescued(self):
        got = walk(rows={"main": []}, failRow="main")
        self.assertEqual(got["error"], "the command failed")
        self.assertIn("[verdict incomplete]", first_line(got, "good-page", "main"))
        self.assertTrue(self.outcome(got, "good-page")[0].startswith("Result: PASS"))

    def test_the_spec_sends_and_reads_nothing_past_the_walk(self):
        with open(SPEC) as f:
            spec = f.read()
        self.assertIn("start: [(command) => openPage(page, slug, command), (command) => focusBack(page, command)],", spec)
        self.assertEqual(spec.count("lastPhrase"), 2, "imported, and given to the walk")
        self.assertNotRegex(spec, r"voiceOver\.\w+\(|\.focus\(|\.click\(|\.press\(|waitUntilQuiet")

    def test_the_time_limit_holds_every_wait_at_its_longest(self):
        waits = json.loads(node(f"""const s = await import({json.dumps(os.path.join(VO, "speech_end.js"))});
console.log(JSON.stringify(w.ALL.map((x) => [w.rowsOf(x).length,
  s.longestWait([...w.rowsOf(x).map((r) => w.EXPECTED[x][r][0][0]), 'Back button', 'Back button'])])));"""))
        # The sum in the spec's comment, and the limit it sets.
        self.assertEqual(max(wait + 3000 * rows + 4 * 10000 for rows, wait in waits), 261925)
        with open(SPEC) as f:
            spec = f.read()
        self.assertIn("const LIMIT_MS = 6 * 60 * 1000;", spec)
        self.assertEqual(spec.count("test.setTimeout(LIMIT_MS);"), 1)


if __name__ == "__main__":
    unittest.main()
