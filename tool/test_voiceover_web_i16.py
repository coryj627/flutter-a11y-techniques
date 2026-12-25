"""I16's web VoiceOver walk and its judge, with no VoiceOver and no browser.

The walk (walkAll in web_tests/vo/i16_vo_walks.js) is run with node on
made-up phrases and readings, every call it awaits failing in turn, through
the attempt log the spec uses (web_tests/vo/vo_attempts.js); the lines it
prints, and those of a passing retry, are fed to tool/voiceover_web.py.
Whatever was wrong before a failure must fail the run; what was right is
incomplete and rescued by the retry. As tool/test_voiceover_web_f13.py and
tool/test_voiceover_web_i15.py."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.path.join(VO, "i16_vo_walks.js")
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
MIXED = "Claude, Review complete, Garden button 2 of 3"
SLUGS = ["good-material", "good-cupertino", "bad-current-looks-only", "bad-no-landmark"]


def node(script):
    code = f"import * as w from {json.dumps(WALKS)};\n" + script
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return out.stdout.strip()


def judge(slug, row, phrases):
    args = ", ".join(json.dumps(a) for a in (slug, row, phrases))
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
                        self.assertEqual(judge(slug, row, []), "wrong")

    def test_each_defect_heard_as_right_is_wrong(self):
        # What the good example says, in the bad one's row, and the reverse.
        good = EXPECTED["good-material"]["current"][0]
        bad = EXPECTED["bad-current-looks-only"]["current"][0]
        self.assertNotEqual(good, bad)
        self.assertEqual(judge("bad-current-looks-only", "current", good), "wrong")
        self.assertEqual(judge("good-material", "current", bad), "wrong")
        # The landmark, heard where bad-no-landmark has the next stop.
        for row, phrase in [("list", "Breadcrumb navigation"), ("text", "end of Breadcrumb navigation")]:
            self.assertEqual(judge("bad-no-landmark", row, [phrase]), "wrong")
            self.assertEqual(judge("bad-no-landmark", row, [phrase] + EXPECTED["bad-no-landmark"][row][0]), "wrong")

    def test_the_name_is_never_left_out(self):
        for row, short in [("landmark", "navigation"), ("landmark", "Breadcrumb"), ("landmark", "group"),
                           ("landmark-end", "end of navigation"), ("landmark-end", "end of group")]:
            with self.subTest(row=row, short=short):
                self.assertEqual(judge("good-material", row, [short]), "wrong")

    def test_the_rows_of_each_example(self):
        whole = ["title", "landmark", "list", "home", "garden", "current", "list-end", "landmark-end", "text"]
        for slug in SLUGS:
            rows = [r for r in whole if slug != "bad-no-landmark" or "landmark" not in r]
            self.assertEqual(list(EXPECTED[slug]), rows, slug)

    def test_no_row_requires_the_phrase_of_the_row_before_it(self):
        # A phrase said twice running is read once (see the walks file).
        for slug in SLUGS:
            rows = list(EXPECTED[slug].items())
            for (_, before), (row, lists) in zip(rows, rows[1:]):
                with self.subTest(slug=slug, row=row):
                    self.assertNotIn([], lists)
                    self.assertNotIn(lists[0][0], [p for one in before for p in one])

    def test_hints_are_taken_out_and_never_stand_in_for_speech(self):
        for hint in HINTS:
            with self.subTest(hint=hint):
                self.assertEqual(judge("good-material", "text", ["Three cans are in stock.", hint]), "right")
                self.assertEqual(judge("good-material", "text", [hint]), "incomplete")
                self.assertEqual(judge("good-material", "garden", ["Garden button 2 of 3 " + hint]), "right")
                self.assertEqual(judge("good-material", "garden", ["Garden button " + hint]), "wrong")

    def test_only_a_notification_is_incomplete(self):
        self.assertEqual(judge("good-material", "garden", [NOTIFICATION]), "incomplete")


@unittest.skipUnless(NODE, "needs node")
class WrongIsFinal(unittest.TestCase):
    def test_a_stray_phrase_is_wrong_so_far_whatever_follows(self):
        for later in ([], [HINT], [NOTIFICATION], [MIXED], ["Garden button 2 of 3"]):
            with self.subTest(later=later):
                self.assertEqual(judge_so_far("good-material", "garden", ["Garden button"] + later), "wrong")
                self.assertEqual(judge("good-material", "garden", ["Garden button"] + later), "wrong")

    def test_a_stray_phrase_after_a_mixed_one_is_wrong(self):
        self.assertEqual(judge("good-material", "garden", [MIXED, "Back button"]), "wrong")
        self.assertEqual(judge_so_far("good-material", "garden", [MIXED, "Back button"]), "wrong")

    def test_speech_said_twice_is_wrong_after_a_mixed_phrase_too(self):
        right = "Garden button 2 of 3"
        for phrases in ([MIXED, right, right], [right, MIXED, right], [NOTIFICATION, right, right]):
            with self.subTest(phrases=phrases):
                self.assertEqual(judge("good-material", "garden", phrases), "wrong")
                self.assertEqual(judge_so_far("good-material", "garden", phrases), "wrong")

    def test_missing_speech_is_judged_only_when_the_capture_ends(self):
        self.assertEqual(judge_so_far("good-material", "garden", []), "incomplete")
        self.assertEqual(judge("good-material", "garden", []), "wrong")

    def test_notifications(self):
        right = ["Garden button 2 of 3"]
        self.assertEqual(judge("good-material", "garden", right + [NOTIFICATION]), "right")
        self.assertEqual(judge("good-material", "garden", right + [MIXED]), "incomplete-notification")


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

    def move(self, action, says):
        # A stand-in for VoiceOver on a clock of 50 ms steps, which says a
        # phrase of `says` every 100 ms from the key on. slow() is a command
        # that returns 300 ms after its key, fails() one that then fails. The
        # walk's own waits move the clock; slow() moves it itself when nobody
        # reads beside it, so that such a walk fails here and does not hang.
        # Judged, held and printed as the walk does, then a passing retry.
        return json.loads(node(
            f"import {{ keepAttempts }} from {json.dumps(os.path.join(VO, 'vo_attempts.js'))};\n"
            f"const says = {json.dumps(says)}; let t = 0; let sent = null; const [slug, row] = ['good-material', 'garden'];\n"
            "const slow = async () => { sent = t; for (let n = 0; t < sent + 300; n++) { await null; if (n > 9999) t += 50; } };\n"
            "const fails = async () => { await slow(); throw new Error('the command failed'); };\n"
            "const asked = []; const voiceOver = { next: async (o) => { asked.push(o); await slow(); } };\n"
            "const last = () => (sent === null ? 'before' : says[Math.min(Math.floor((t - sent) / 100), says.length - 1)]);\n"
            "const lines = []; const log0 = console.log; console.log = (l) => lines.push(String(l));\n"
            "let hook = null; let retry = 0; let error = null; let ended = null;\n"
            "const begin = keepAttempts({ afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) }, w.abortedRecord);\n"
            "const log = begin('chromium', slug);\n"
            "try {\n"
            "  const { settle } = await w.walkRow({ browser: 'chromium', slug, row, log, before: 'before', ms: 3000, now: () => t,\n"
            f"    action: {action}, readPhrase: async () => last(), wait: async () => {{ t += 50; }},\n"
            "    observe: { page: async () => 'Watering cans' } });\n"
            "  ended = t - sent; settle(last());\n"
            "} catch (e) { error = e.message; }\n"
            "await hook({}, { status: 'failed', error: { message: error ?? 'the test failed' } });\n"
            "retry = 1;\n"
            "for (const s of w.ALL) {\n"
            "  const l = begin('chromium', s);\n"
            "  for (const r of w.rowsOf(s)) l.print(w.rowRecord('chromium', s, r, ['x'], 'state', { verdict: 'right', reason: 'r' }), r);\n"
            "  l.done(); await hook({}, { status: 'passed' });\n"
            "}\n"
            "console.log = log0;\n"
            "console.log(JSON.stringify({ lines, error, ended, asked }));"))

    def test_what_is_said_while_a_command_runs_is_judged(self):
        right, old_hint = "Garden button 2 of 3", "You are currently on a button, inside of web content."
        for action, says, verdict, passes in [
                ("slow", ["Back button", right], "wrong", False),
                ("slow", [right, old_hint], "right", True),
                ("slow", [old_hint, right], "right", True),
                ("slow", [right, "", right], "wrong", False),
                ("fails", ["Back button", right], "wrong", False),
                ("fails", [right], "incomplete", True)]:
            with self.subTest(action=action, says=says):
                got = self.move(action, says)
                first = [l for l in got["lines"] if "[attempt 1]" in l and "good-material-garden" in l]
                self.assertEqual(len(first), 1, got["lines"])
                self.assertIn(f"[verdict {verdict}]", first[0])
                self.assertEqual(got["error"], "the command failed" if action == "fails" else None)
                text, _ = generate("I16", got["lines"], returncode=0, failed=["good-material"])
                self.assertTrue(result(text).startswith("Result: PASS" if passes else "Result: FAIL"), result(text))

    def test_the_listening_time_counts_from_the_end_of_the_command(self):
        self.assertGreaterEqual(self.move("slow", ["Garden button 2 of 3"])["ended"], 3300)

    def test_a_move_turns_guidepups_own_capture_off(self):
        got = self.move("() => w.moveNext(voiceOver)", ["Garden button 2 of 3"])
        self.assertEqual(got["asked"], [{"capture": False}])

    def test_the_spec_sends_no_command_but_moveNext(self):
        with open(os.path.join(VO, "i16_breadcrumb_vo.spec.js")) as f:
            spec = f.read()
        self.assertIn("moveNext(voiceOver)", spec)
        self.assertNotRegex(spec, r"voiceOver\.\w+\(")

    def late(self, heard, late):
        return node("const h = %s; const l = %s; const [s, r] = ['good-material', 'garden'];\n"
                    "console.log(w.lateVerdict(s, r, h, w.judge(s, r, h), l).verdict);" % (json.dumps(heard), json.dumps(late)))

    def test_late_speech_makes_a_row_worse_and_never_better(self):
        right = ["Garden button 2 of 3"]
        self.assertEqual(self.late(right, []), "right")
        self.assertEqual(self.late(right, [HINT]), "right")
        self.assertEqual(self.late(right, [NOTIFICATION]), "right")
        self.assertEqual(self.late(right, [MIXED]), "incomplete-notification")
        self.assertEqual(self.late(right, ["Garden button"]), "wrong")
        self.assertEqual(self.late(right, right), "wrong")
        self.assertEqual(self.late(right + [MIXED], ["Garden button"]), "wrong")
        # What the row missed, said after it.
        self.assertEqual(self.late([], right), "wrong")
        self.assertEqual(self.late([HINT], right), "incomplete")


# Every row of every example through walkRow and settle, with each capture
# that ends wrong followed by each kind of late phrase.
ENDED_WRONG = r"""
import { withAttempt } from __LOGIC__;
const [HINT, NOTIFICATION, MIXED] = __PHRASES__;
const lines = []; const weak = []; let n = 0;
for (const slug of w.ALL) for (const row of w.rowsOf(slug)) {
  const own = w.EXPECTED[slug][row][0][0];
  const captures = { silence: [], stray: ['Back button'], twice: [own, '', own], 'after a notification': [MIXED, own, '', own] };
  for (const [kind, reads] of Object.entries(captures)) for (const late of [HINT, NOTIFICATION, MIXED, own, '']) {
    let i = 0; let t = 0; let line = null;
    const log = { hold: () => {}, print: (l) => { line = l; } };
    const { settle } = await w.walkRow({ browser: 'chromium', slug, row, log, before: 'before', ms: reads.length + 1,
      now: () => t, wait: async () => { t += 1; }, action: async () => {},
      readPhrase: async () => (i < reads.length ? reads[i++] : reads.at(-1) ?? 'before'),
      observe: { page: async () => w.stateOf(slug, row).page } });
    n += 1;
    if (settle(late).verdict !== 'wrong' || !line.includes('[verdict wrong]')) weak.push([slug, row, kind, late]);
    if (late === MIXED && kind === 'silence') lines.push([slug, row, withAttempt(line, 0)]);
  }
}
console.log(JSON.stringify({ n, weak, lines }));
"""


@unittest.skipUnless(NODE, "needs node")
class ACaptureThatEndedWrongStaysWrong(unittest.TestCase):
    def test_no_late_phrase_weakens_it_and_a_passing_retry_does_not_hide_it(self):
        got = json.loads(node(
            ENDED_WRONG.replace("__PHRASES__", json.dumps([HINT, NOTIFICATION, MIXED]))
            .replace("__LOGIC__", json.dumps(os.path.join(VO, "vo_logic.js")))))
        rows = sum(len(EXPECTED[s]) for s in SLUGS)
        self.assertEqual(got["n"], rows * 4 * 5)
        self.assertEqual(got["weak"], [])
        for slug, row, line in got["lines"]:
            with self.subTest(slug=slug, row=row):
                again = [f"I16VO chromium {s}-{r} [verdict right] [attempt 2] | x (right: r)" for s in SLUGS for r in EXPECTED[s]]
                text, status = generate("I16", [line] + again, returncode=0, failed=[slug])
                self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
                self.assertEqual(status, 1)


@unittest.skipUnless(NODE, "needs node")
class AnAbortedRecordCarriesNoSpeech(unittest.TestCase):
    def test_no_error_is_quoted(self):
        for message in ['VoiceOver capture is not live: last phrase stayed "ZEBRA" after moving the cursor',
                        'VoiceOver did not go quiet within 10 seconds of focusing Back; it last said "ZEBRA"',
                        "AppleScript failed: ZEBRA", "ZEBRA\nZEBRA"]:
            with self.subTest(message=message):
                line = node(f"console.log(w.abortedRecord('chromium', 'x', new Error({json.dumps(message)})));")
                self.assertTrue(line.startswith("I16VO chromium x [aborted] | "), line)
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
            "for (const name of ['page']) {\n"
            "  let n = 0; const call = async () => { n += 1; };\n"
            "  const page = new Proxy({}, { get: () => call });\n"
            "  await w.observeOf(page)[name](); calls[name] = n;\n"
            "}\n"
            "const read = new Set(w.ALL.flatMap((s) => w.rowsOf(s).flatMap((r) => Object.keys(w.stateOf(s, r)))));\n"
            "console.log(JSON.stringify({ calls, read: [...read].sort() }));\n"))
        self.assertEqual(out["calls"], {"page": 1})
        self.assertEqual(out["read"], ["page"])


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
  const observe = Object.fromEntries(['page'].map((k) => [k, () => call(`observe:${k}`, () => {
    between = true;
    bad('reading', k);
    return sc.kind === 'reading' && sc.row === row && sc.what === k ? sc.value : w.stateOf(slug, row)[k];
  })]));
  let error = 'the test failed';
  try {
    await w.walkAll({ browser: 'chromium', slug, log, now: () => clock, observe,
      prepare: (r) => call('prepare', () => () => call('action', () => {
        row = r; between = false; queue = [...(sc.row === r && sc.phrases ? sc.phrases : w.EXPECTED[slug][r][0])];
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
let seen = full.seen;
// A row whose required speech is missing is wrong once its capture ends.
if (sc.kind === 'missing') full.calls.forEach(([r, c], i) => { if (r === sc.row && c === 'wait') seen = i; });
const missing = []; const early = []; let stopped = null;
for (let i = 0; i < full.calls.length; i++) {
  const got = await run(i);
  const wrong = got.lines.some((l) => l.includes('[attempt 1]') && l.includes('[verdict wrong]'));
  // The walk reads beside its command: with a failing command the read that
  // was under way is still made, so each run is held to what it saw itself.
  const saw = sc.kind === 'missing' ? i > seen : got.seen !== null;
  if (saw && !wrong) missing.push([i, ...full.calls[i]]);
  if (!saw && wrong) early.push([i, ...full.calls[i]]);
  if (i === (seen ?? 0) + 1) stopped = got.lines;
}
console.log(JSON.stringify({ n: full.calls.length, seen, firstWrong: full.firstWrong, missing, early, lines: stopped ?? full.lines }));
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
        text, status = generate("I16", got["lines"], returncode=0, failed=[scenario["slug"]])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn(f"### `{scenario['slug']}-{scenario['row']}` (chromium)", retried(text))

    def test_a_wrong_phrase_in_each_kind_of_row(self):
        for slug, row in [("good-material", "title"), ("good-material", "landmark"), ("good-cupertino", "current"),
                          ("bad-current-looks-only", "current"), ("bad-no-landmark", "text")]:
            with self.subTest(slug=slug, row=row):
                self.check({"slug": slug, "row": row, "kind": "phrase", "what": "Back button", "phrases": ["Back button"]})

    def test_a_wrong_phrase_said_after_the_capture(self):
        # Between two rows, and after the last.
        for slug, row in [("good-material", "title"), ("good-cupertino", "landmark-end"),
                          ("bad-current-looks-only", "current"), ("bad-no-landmark", "text")]:
            with self.subTest(slug=slug, row=row):
                self.check({"slug": slug, "row": row, "kind": "late", "what": "Back button"})

    def test_missing_speech(self):
        for row in ("title", "landmark", "current", "landmark-end", "text"):
            with self.subTest(row=row):
                self.check({"slug": "good-material", "row": row, "kind": "missing", "phrases": []})

    def test_a_wrong_reading(self):
        for row in ("title", "garden", "text"):
            with self.subTest(row=row):
                self.check({"slug": "good-material", "row": row, "kind": "reading", "what": "page", "value": "Garden"})

    def test_a_right_walk_is_never_wrong_and_a_stopped_one_is_rescued(self):
        for slug in SLUGS:
            with self.subTest(slug=slug):
                got = sweep({"slug": slug, "row": None, "kind": "none"})
                self.assertIsNone(got["firstWrong"])
                self.assertEqual(got["early"], [])
                self.assertGreater(got["n"], 100)
                text, _ = generate("I16", got["lines"], returncode=0, failed=[slug])
                self.assertTrue(result(text).startswith("Result: PASS"), result(text))


if __name__ == "__main__":
    unittest.main()
