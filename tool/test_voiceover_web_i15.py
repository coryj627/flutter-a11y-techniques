"""I15's web VoiceOver walk and its judge, with no VoiceOver and no browser.

The walk (walkAll in web_tests/vo/i15_vo_walks.js) is run with node on
made-up phrases and readings, every call it awaits failing in turn, through
the attempt log the spec uses (web_tests/vo/vo_attempts.js); the lines it
prints, and those of a passing retry, are fed to tool/voiceover_web.py.
Whatever was wrong before a failure must fail the run; what was right is
incomplete and rescued by the retry. As tool/test_voiceover_web_f13.py."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.path.join(VO, "i15_vo_walks.js")
HINT = "You are currently on a button. To click this button, press Control-Option-Space."
# Hints that committed recordings hold, in both their forms.
LEAVE = " To exit this web area, press Control-Option-Shift-Up Arrow."
HINTS = [HINT,
         "You are currently on a button, inside of web content. To click this button, press Control-Option-Space." + LEAVE,
         "You are currently on a button, group, inside of web content. To click this button, press "
         "Control-Option-Space." + LEAVE,
         "You are currently on a selectable text.",
         "You are currently on a selectable text, inside of web content." + LEAVE,
         "You are currently on a heading level 1, inside of web content." + LEAVE,
         "You are currently on a group, inside of web content." + LEAVE,
         "You are currently on a radio button, 3 of 5. To select this option, press Control-Option-Space. "
         "Press Control-Option-Command-Slash to bring up the more content menu."]
NOTIFICATION = "Claude, Done, all finished group To open the notifications menu, press Control-Option-N."
MIXED = "Claude, Review complete, Orders button"
SLUGS = ["good-navigation-bar", "bad-order-changes", "bad-no-current", "bad-no-bypass"]


def node(script):
    code = f"import * as w from {json.dumps(WALKS)};\n" + script
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return out.stdout.strip()


def judge(slug, row, phrases, before=""):
    args = ", ".join(json.dumps(a) for a in (slug, row, phrases, before))
    return node(f"console.log(w.judge({args}).verdict);")


def judge_so_far(slug, row, phrases):
    return node(f"console.log(w.judgeSoFar({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)}).verdict);")


EXPECTED = json.loads(node("console.log(JSON.stringify(w.EXPECTED));")) if NODE else {}


@unittest.skipUnless(NODE, "needs node")
class WholePhrasesOnly(unittest.TestCase):
    def test_every_row_is_right_as_listed_and_wrong_with_anything_else(self):
        for slug in SLUGS:
            for row, lists in EXPECTED[slug].items():
                for phrases in lists:
                    with self.subTest(slug=slug, row=row):
                        self.assertEqual(judge(slug, row, phrases), "right")
                        self.assertEqual(judge(slug, row, phrases + [HINT]), "right", "a hint is not speech")
                        self.assertEqual(judge(slug, row, phrases + ["Back button"]), "wrong")
                        for i, phrase in enumerate(phrases):
                            longer = phrases[:i] + [phrase + " navigation"] + phrases[i + 1:]
                            self.assertEqual(judge(slug, row, longer), "wrong")
                        if [] not in lists:
                            self.assertEqual(judge(slug, row, []), "wrong")

    def test_each_defect_heard_as_right_is_wrong(self):
        # What the good example says, in the bad one's row, and the reverse.
        for slug, row in [("bad-order-changes", "opened"), ("bad-no-current", "home"),
                          ("bad-no-current", "opened"), ("bad-no-bypass", "title")]:
            with self.subTest(slug=slug, row=row):
                good, bad = EXPECTED["good-navigation-bar"][row][0], EXPECTED[slug][row][0]
                self.assertNotEqual(good, bad)
                self.assertEqual(judge(slug, row, good), "wrong")
                self.assertEqual(judge("good-navigation-bar", row, bad), "wrong")

    def test_the_order_of_the_stops(self):
        for slug in SLUGS:
            rows = list(EXPECTED[slug])
            before = rows.index("home") < rows.index("title")
            self.assertEqual(before, slug == "bad-no-bypass", slug)
            self.assertEqual(rows[-3:], ["focused", "opened", "after"], slug)

    def test_no_row_requires_the_phrase_of_the_row_before_it(self):
        # A phrase said twice running is read once (see the walks file).
        for slug in SLUGS:
            rows = list(EXPECTED[slug].items())
            for (_, before), (row, lists) in zip(rows, rows[1:]):
                with self.subTest(slug=slug, row=row):
                    if [] not in lists:
                        self.assertNotIn(lists[0][0], [p for one in before for p in one])

    def test_hints_are_taken_out_and_never_stand_in_for_speech(self):
        for hint in HINTS:
            with self.subTest(hint=hint):
                self.assertEqual(judge("good-navigation-bar", "text", ["Two parcels are on their way.", hint]), "right")
                self.assertEqual(judge("good-navigation-bar", "text", [hint]), "incomplete")
                self.assertEqual(judge("good-navigation-bar", "orders", ["Orders tab, 2 of 3 " + hint]), "right")
                self.assertEqual(judge("good-navigation-bar", "orders", ["Orders button " + hint]), "wrong")

    def test_silence_is_right_only_where_a_phrase_said_again_would_be_new(self):
        for before in ["", *HINTS]:
            with self.subTest(before=before):
                self.assertEqual(judge("bad-no-current", "opened", [], before), "right")
        self.assertEqual(judge("bad-no-current", "opened", [], "Orders button"), "incomplete")
        self.assertEqual(judge("bad-no-current", "opened", [HINT], "Orders button"), "incomplete")
        self.assertEqual(judge("bad-no-current", "opened", ["Orders button"], HINT), "right")
        # A wrong phrase is wrong whatever was read before.
        self.assertEqual(judge("bad-no-current", "opened", ["Back button"], "Orders button"), "wrong")

    def test_the_hint_of_the_row_before_is_not_this_rows_speech(self):
        # It can be the first thing heard on a row: shown, not judged, and
        # nothing in the place of the row's own speech.
        for slug in SLUGS:
            for row, lists in EXPECTED[slug].items():
                with self.subTest(slug=slug, row=row):
                    self.assertEqual(judge(slug, row, [HINT] + lists[0], HINT), "right")
                    if [] not in lists:
                        self.assertEqual(judge(slug, row, [HINT], HINTS[1]), "incomplete")

    def test_only_a_notification_is_incomplete(self):
        self.assertEqual(judge("good-navigation-bar", "orders", [NOTIFICATION]), "incomplete")

    def test_the_silent_row_is_followed_by_one_that_must_speak(self):
        silent = [(s, r) for s in SLUGS for r, lists in EXPECTED[s].items() if [] in lists]
        self.assertEqual(silent, [("bad-no-current", "opened")])
        self.assertNotIn([], EXPECTED["bad-no-current"]["after"])


@unittest.skipUnless(NODE, "needs node")
class WrongIsFinal(unittest.TestCase):
    def test_a_stray_phrase_is_wrong_so_far_whatever_follows(self):
        for later in ([], [HINT], [NOTIFICATION], [MIXED], ["Orders tab, 2 of 3"]):
            with self.subTest(later=later):
                self.assertEqual(judge_so_far("good-navigation-bar", "orders", ["Orders button"] + later), "wrong")
                self.assertEqual(judge("good-navigation-bar", "orders", ["Orders button"] + later), "wrong")

    def test_a_stray_phrase_after_a_mixed_one_is_wrong(self):
        self.assertEqual(judge("good-navigation-bar", "orders", [MIXED, "Back button"]), "wrong")
        self.assertEqual(judge_so_far("good-navigation-bar", "orders", [MIXED, "Back button"]), "wrong")

    def test_missing_speech_is_judged_only_when_the_capture_ends(self):
        self.assertEqual(judge_so_far("good-navigation-bar", "orders", []), "incomplete")
        self.assertEqual(judge("good-navigation-bar", "orders", []), "wrong")

    def test_notifications(self):
        right = ["Orders tab, 2 of 3"]
        self.assertEqual(judge("good-navigation-bar", "orders", right + [NOTIFICATION]), "right")
        self.assertEqual(judge("good-navigation-bar", "orders", right + [MIXED]), "incomplete-notification")
        self.assertEqual(judge("good-navigation-bar", "orders", [MIXED] + right), "incomplete-notification")

    def test_a_phrase_too_many_is_wrong_after_a_notification_too(self):
        right = ["Orders tab, 2 of 3"]
        for heard in (right + right, [MIXED] + right + right, right + [MIXED] + right, [NOTIFICATION] + right + right):
            with self.subTest(heard=heard):
                self.assertEqual(judge("good-navigation-bar", "orders", heard), "wrong")
                self.assertEqual(judge_so_far("good-navigation-bar", "orders", heard), "wrong")


@unittest.skipUnless(NODE, "needs node")
class NothingSaidVanishes(unittest.TestCase):
    def capture(self, before, reads):
        return json.loads(node(
            f"const reads = {json.dumps(reads)}; let i = 0; let t = 0;\n"
            f"const got = await w.capture({{ before: {json.dumps(before)}, ms: reads.length, now: () => t,\n"
            "  action: async () => {}, readPhrase: async () => reads[Math.min(i++, reads.length - 1)], wait: async () => { t += 1; } });\n"
            "console.log(JSON.stringify(got));"))

    def test_only_unchanged_reads_are_left_out(self):
        self.assertEqual(self.capture("A", ["A", "A", "B", "B", "A"]), {"heard": ["B", "A"], "last": "A"})
        self.assertEqual(self.capture("A", ["A", "", "A"]), {"heard": ["A"], "last": "A"})
        self.assertEqual(self.capture("A", ["B", "", "B"]), {"heard": ["B", "B"], "last": "B"})

    def row(self, said, fails=False, takes=1000):
        """The verdict and the phrases of good-navigation-bar's `orders` when
        its command takes `takes` ms, and VoiceOver says `said`, [time in ms,
        phrase], meanwhile; and the record left held if the command fails."""
        return json.loads(node(
            f"const said = {json.dumps(said)}; let t = 0; let held = null; let error = null; let line = null;\n"
            "const log = { hold: (k, l) => { held = l; }, print: (l) => { line = l; } };\n"
            "try {\n"
            "  const open = await w.walkRow({ browser: 'chromium', slug: 'good-navigation-bar', row: 'orders', log,\n"
            "    before: 'Home selected tab, 1 of 3', ms: 3000, now: () => t,\n"
            f"    action: async () => {{ for (let i = 0; t < {takes}; i++) {{ if (i > 100000) return; await null; }} if ({json.dumps(fails)}) throw new Error('command'); }},\n"
            "    readPhrase: async () => said.filter(([at]) => at <= t).at(-1)?.[1] ?? 'Home selected tab, 1 of 3',\n"
            "    wait: async () => { t += 50; }, observe: { page: () => 'Home', title: () => 'Home' } });\n"
            "  open.settle(said.at(-1)[1]);\n"
            "} catch (e) { error = e.message; }\n"
            "console.log(JSON.stringify({ line, held, error, t }));"))

    def test_speech_during_a_command_is_judged(self):
        right = "Orders tab, 2 of 3"
        # Wrong, then right, both before the command has ended.
        got = self.row([[100, "Back button"], [600, right]])
        self.assertIn("[verdict wrong]", got["line"])
        # Right, then the hint of the row before.
        got = self.row([[100, right], [600, HINT]])
        self.assertIn("[verdict right]", got["line"])
        self.assertIn(HINT, got["line"])
        # Said once the command has ended: the listening time starts there.
        got = self.row([[3900, right]])
        self.assertIn("[verdict right]", got["line"])
        self.assertGreaterEqual(got["t"], 4000)
        # Also when the command took longer than the listening time.
        got = self.row([[4500, right]], takes=5000)
        self.assertIn("[verdict right]", got["line"])
        self.assertGreaterEqual(got["t"], 8000)

    def test_a_wrong_phrase_during_a_command_that_fails_is_held(self):
        got = self.row([[100, "Back button"]], fails=True)
        self.assertEqual(got["error"], "command")
        self.assertIsNone(got["line"])
        self.assertIn("[verdict wrong]", got["held"])
        # The attempt's afterEach prints it, and a passing retry cannot hide it.
        lines = [got["held"].replace(" | ", " [attempt 1] | ", 1)]
        lines += [f"I15VO chromium {s}-{r} [verdict right] [attempt 2] | x (right: r)" for s in SLUGS for r in EXPECTED[s]]
        text, status = generate("I15", lines, returncode=0, failed=["good-navigation-bar"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)

    def test_every_command_returns_once_its_key_is_sent(self):
        self.assertEqual(json.loads(node(
            "const sent = []; const vo = { next: async (o) => sent.push(['next', o]), act: async (o) => sent.push(['act', o]) };\n"
            "for (const s of w.ALL) for (const r of w.rowsOf(s)) await w.commandOf(r, vo, async () => sent.push(['focus', null]))();\n"
            "console.log(JSON.stringify([...new Set(sent.map((x) => JSON.stringify(x)))].sort()));")),
            ['["act",{"capture":false}]', '["focus",null]', '["next",{"capture":false}]'])

    def test_focus_is_the_command_of_the_row_focused(self):
        self.assertEqual(node("const f = () => {}; console.log(w.commandOf('focused', {}, f) === f);"), "true")

    def test_the_spec_sends_no_command_of_its_own(self):
        with open(os.path.join(VO, "i15_navigation_structure_vo.spec.js"), encoding="utf-8") as f:
            self.assertNotRegex(f.read(), r"voiceOver\.\w+\(")

    def late(self, heard, late):
        return node("const h = %s; const l = %s; const [s, r] = ['good-navigation-bar', 'orders'];\n"
                    "console.log(w.lateVerdict(s, r, h, w.judge(s, r, h), l).verdict);" % (json.dumps(heard), json.dumps(late)))

    def test_late_speech_makes_a_row_worse_and_never_better(self):
        right = ["Orders tab, 2 of 3"]
        self.assertEqual(self.late(right, []), "right")
        self.assertEqual(self.late(right, [HINT]), "right")
        self.assertEqual(self.late(right, [NOTIFICATION]), "right")
        self.assertEqual(self.late(right, [MIXED]), "incomplete-notification")
        self.assertEqual(self.late(right, ["Orders button"]), "wrong")
        self.assertEqual(self.late(right, right), "wrong")
        self.assertEqual(self.late(right + [MIXED], ["Orders button"]), "wrong")
        # What the row missed, said after it.
        self.assertEqual(self.late([], right), "wrong")
        self.assertEqual(self.late([HINT], right), "incomplete")


@unittest.skipUnless(NODE, "needs node")
class AnAbortedRecordCarriesNoSpeech(unittest.TestCase):
    def test_no_error_is_quoted(self):
        for message in ['VoiceOver capture is not live: last phrase stayed "ZEBRA" after moving the cursor',
                        'VoiceOver did not go quiet within 10 seconds of focusing Back; it last said "ZEBRA"',
                        "AppleScript failed: ZEBRA", "ZEBRA\nZEBRA"]:
            with self.subTest(message=message):
                line = node(f"console.log(w.abortedRecord('chromium', 'x', new Error({json.dumps(message)})));")
                self.assertTrue(line.startswith("I15VO chromium x [aborted] | "), line)
                self.assertNotIn("ZEBRA", line)

    def test_a_timeout_is_named(self):
        self.assertIn("locator.focus: Timeout 30000ms exceeded",
                      node("console.log(w.abortedRecord('chromium', 'x', 'locator.focus: Timeout 30000ms exceeded.'));"))


# A stand-in for Playwright's page, which counts its calls.
@unittest.skipUnless(NODE, "needs node")
class EachReadingIsOneBrowserCall(unittest.TestCase):
    def test_one_call_each(self):
        out = json.loads(node(
            "const calls = {};\n"
            "for (const name of ['page', 'title', 'focus']) {\n"
            "  let n = 0; const call = async () => { n += 1; };\n"
            "  const page = new Proxy({}, { get: () => call });\n"
            "  await w.observeOf(page)[name](); calls[name] = n;\n"
            "}\n"
            "const read = new Set(w.ALL.flatMap((s) => w.rowsOf(s).flatMap((r) => Object.keys(w.stateOf(s, r)))));\n"
            "console.log(JSON.stringify({ calls, read: [...read].sort() }));\n"))
        self.assertEqual(out["calls"], {"page": 1, "title": 1, "focus": 1})
        self.assertEqual(out["read"], ["focus", "page", "title"])


# The real walk with a stand-in for every awaited call. It is run once to
# find the call whose answer makes a row wrong (`seen`) and the first call
# after which a wrong record is held or printed; then once with each call
# failing in turn, each followed by the attempt's afterEach and a passing
# retry of every example.
SWEEP = r"""
import { keepAttempts } from __ATTEMPTS__;
const sc = __SCENARIO__;
const slug = sc.slug;
const rows = w.rowsOf(slug);
async function run(failAt) {
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const begin = keepAttempts({ afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) }, w.abortedRecord);
  const log = begin('chromium', slug);
  let wrongHeld = false;
  const { hold, print } = log;
  log.hold = (k, l) => { if (l.includes('[verdict wrong]')) wrongHeld = true; hold(k, l); };
  log.print = (l, k) => { if (l.includes('[verdict wrong]')) wrongHeld = true; print(l, k); };
  const calls = []; let firstWrong = null; let seen = null; let clock = 0;
  // Where the walk is: in a row's capture, which says the phrases of `queue`,
  // or between two, where the last phrase is read again, or, in a `late`
  // scenario, what is said after its row.
  let row = null; let queue = []; let last = 'before'; let between = true;
  const call = async (name, value) => {
    if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
    calls.push([row, name]);
    if (calls.length - 1 === failAt) throw new Error(`${name} failed`);
    return value();
  };
  const bad = (kind, what) => { if (seen === null && sc.row === row && sc.kind === kind && sc.what === what) seen = calls.length - 1; };
  const observe = Object.fromEntries(['page', 'title', 'focus'].map((k) => [k, () => call(`observe:${k}`, () => {
    between = true;
    bad('reading', k);
    return sc.kind === 'reading' && sc.row === row && sc.what === k ? sc.value : w.stateOf(slug, row)[k];
  })]));
  let error = 'the test failed';
  try {
    await w.walkAll({ browser: 'chromium', slug, log, now: () => clock, observe,
      prepare: (r) => call('prepare', () => () => call('action', () => {
        row = r; between = false; queue = [...(sc.row === r && sc.phrases ? sc.phrases : w.EXPECTED[slug][r][0])];
        if (r === 'focused' && !sc.noHint) queue.push('You are currently on a button.');
      })),
      readPhrase: () => call('read', () => {
        if (between && sc.kind === 'late' && sc.row === row) last = sc.what;
        if (!between && queue.length) last = queue.shift();
        bad(between ? 'late' : 'phrase', last);
        return last;
      }),
      wait: () => call('wait', () => { clock += 500; }) });
    log.done();
  } catch (e) { error = e.message; }
  if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
  await hook({}, { status: 'failed', error: { message: error } });
  retry = 1;
  for (const s of w.ALL) {
    const l = begin('chromium', s);
    for (const r of w.rowsOf(s)) l.print(w.rowRecord('chromium', s, r, ['x'], 'state', { verdict: 'right', reason: 'r' }), r);
    l.done();
    await hook({}, { status: 'passed' });
  }
  console.log = log0;
  return { lines, calls, firstWrong, seen };
}
const full = await run(-1);
if (sc.once) { console.log(JSON.stringify({ whole: full.lines })); process.exit(0); }
let seen = full.seen;
// A row whose required speech is missing is wrong once its capture ends.
if (sc.kind === 'missing') full.calls.forEach(([r, c], i) => { if (r === sc.row && c === 'wait') seen = i; });
const missing = []; const early = []; let stopped = null;
for (let i = 0; i < full.calls.length; i++) {
  const got = await run(i);
  const wrong = got.lines.some((l) => l.includes('[attempt 1]') && l.includes('[verdict wrong]'));
  if (seen !== null && i > seen && !wrong) missing.push([i, ...full.calls[i]]);
  if ((seen === null || i <= seen) && wrong) early.push([i, ...full.calls[i]]);
  if (i === (seen ?? 0) + 1) stopped = got.lines;
}
console.log(JSON.stringify({ n: full.calls.length, seen, firstWrong: full.firstWrong, missing, early, lines: stopped ?? full.lines, whole: full.lines }));
"""


def sweep(scenario):
    script = (SWEEP.replace("__ATTEMPTS__", json.dumps(os.path.join(VO, "vo_attempts.js")))
              .replace("__SCENARIO__", json.dumps(scenario)))
    return json.loads(node(script).splitlines()[-1])


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(unittest.TestCase):
    """For each wrong observation, a failure at any later call still prints
    it wrong, a failure at or before it prints nothing wrong, and a failure
    right after it, then a passing retry, gives Result FAIL."""

    def check(self, scenario):
        got = sweep(scenario)
        self.assertIsNotNone(got["seen"])
        self.assertEqual(got["firstWrong"], got["seen"], "held before the next await")
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        text, status = generate("I15", got["lines"], returncode=0, failed=[scenario["slug"]])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn(f"### `{scenario['slug']}-{scenario['row']}` (chromium)", retried(text))

    def test_a_wrong_phrase_in_each_kind_of_row(self):
        for slug, row in [("good-navigation-bar", "title"), ("good-navigation-bar", "opened"),
                          ("bad-no-current", "opened"), ("bad-no-bypass", "home")]:
            with self.subTest(slug=slug, row=row):
                self.check({"slug": slug, "row": row, "kind": "phrase", "what": "Back button", "phrases": ["Back button"]})

    def test_a_wrong_phrase_said_after_the_capture(self):
        # Between two rows, and after the last.
        for slug, row in [("good-navigation-bar", "title"), ("good-navigation-bar", "focused"),
                          ("bad-no-current", "opened"), ("bad-no-bypass", "after")]:
            with self.subTest(slug=slug, row=row):
                self.check({"slug": slug, "row": row, "kind": "late", "what": "Back button"})

    def test_missing_speech(self):
        for row in ("title", "opened", "after"):
            with self.subTest(row=row):
                self.check({"slug": "good-navigation-bar", "row": row, "kind": "missing", "phrases": []})

    def test_each_wrong_reading(self):
        for row, what in [("home", "page"), ("home", "title"), ("opened", "page"), ("opened", "title"), ("opened", "focus")]:
            with self.subTest(row=row, what=what):
                self.check({"slug": "good-navigation-bar", "row": row, "kind": "reading", "what": what, "value": "elsewhere"})

    def test_a_right_walk_is_never_wrong_and_a_stopped_one_is_rescued(self):
        for slug in SLUGS:
            with self.subTest(slug=slug):
                got = sweep({"slug": slug, "row": None, "kind": "none"})
                self.assertIsNone(got["firstWrong"])
                self.assertEqual(got["early"], [])
                self.assertGreater(got["n"], 100)
                text, _ = generate("I15", got["lines"], returncode=0, failed=[slug])
                self.assertTrue(result(text).startswith("Result: PASS"), result(text))

    def test_what_ended_wrong_stays_wrong_whatever_is_said_later(self):
        # Every row, ended silent or with a wrong phrase; every kind of late
        # phrase; then a passing retry. The run must fail.
        for slug in SLUGS:
            for row, lists in EXPECTED[slug].items():
                own = lists[-1][0]
                for heard in ([], ["Back button"]):
                    if heard == [] and [] in lists:
                        continue
                    for late in ("", HINT, NOTIFICATION, MIXED, own):
                        with self.subTest(slug=slug, row=row, heard=heard, late=late):
                            got = sweep({"slug": slug, "row": row, "kind": "late", "what": late, "phrases": heard,
                                         "once": True, "noHint": True})
                            line = next(x for x in got["whole"] if f"{slug}-{row} " in x)
                            self.assertIn("[verdict wrong]", line)
                            text, status = generate("I15", got["whole"], returncode=0, failed=[slug])
                            self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
                            self.assertEqual(status, 1)

    def test_a_silent_row_after_no_hint_is_incomplete(self):
        for no_hint, verdict in [(True, "incomplete"), (False, "right")]:
            with self.subTest(no_hint=no_hint):
                got = sweep({"slug": "bad-no-current", "row": None, "kind": "none", "noHint": no_hint})
                line = next(x for x in got["whole"] if "bad-no-current-opened " in x)
                self.assertIn(f"[verdict {verdict}]", line)


if __name__ == "__main__":
    unittest.main()
