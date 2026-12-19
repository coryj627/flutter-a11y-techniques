"""F05's web VoiceOver walk through tool/voiceover_web.py, with every attempt
kept, and F05's judge scoped to the rows it was measured on.

The spec runs walkAll (web_tests/vo/f05_vo_walks.js), given every call it
awaits. These tests run that same walkAll and keepAttempts
(web_tests/vo/vo_attempts.js) with node, under a stand-in for Playwright's
`test`, with VoiceOver and the page replaced by counted functions that read
made-up phrases and values, and fail each awaited call in turn
(EveryAwaitOfTheWalkFails, as F13's tool/test_voiceover_web_f13.py). A
first attempt, then a retry in which every row of every example is right,
are fed to the tool: wrong speech or a wrong reading, then any failure,
must fail the run; a right walk stopped anywhere is incomplete and rescued
by the retry. No process is started for the tool: the helpers of
tool/test_voiceover_web_attempt_records.py are used."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import voiceover_web  # noqa: E402
from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.path.join(VO, "f05_vo_walks.js")
ATTEMPTS = os.path.join(VO, "vo_attempts.js")
FIELD_HELP = ("You are currently on a text field, inside of web content. To enter text in this field, type. "
              "To exit this web area, press Control-Option-Shift-Up Arrow.")
BUTTON_HELP = ("You are currently on a button, inside of web content. To click this button, press "
               "Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow.")
HEADING_HELP = "You are currently on a heading level 1."
MIXED = "Claude, Review complete, Cancel button"
NOTE = "Claude, Review complete, Your run finished group To open the notifications menu, press Control-Option-N."


def node(code):
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True)
    return out.stdout.strip()


def call(walks, expr):
    """The JSON of `expr`, evaluated with the walks module as `w`."""
    return json.loads(node(f"import * as w from {json.dumps(walks)};\nconsole.log(JSON.stringify({expr}));\n")
                      .splitlines()[-1])


def expected():
    return call(WALKS, "w.EXPECTED")


def want(slug, row, browser="chromium"):
    """The first right list of phrases at `row` of `slug` in `browser`."""
    return expected()[slug][row][browser][0]


def judge(slug, row, phrases, browser="chromium", walks=WALKS):
    return call(walks, f"w.judge({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)}, "
                       f"{json.dumps(browser)})")["verdict"]


def judge_so_far(slug, row, phrases, browser="chromium", walks=WALKS):
    return call(walks, f"w.judgeSoFar({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)}, "
                       f"{json.dumps(browser)})")["verdict"]


# The real walk (walkAll) of one example with counted stand-ins for every
# awaited call: prepare, the action, VoiceOver's reads, the polling waits,
# the phrase Guidepup logged for a move (`logged`, by row; '' if not
# given), and each reading of the page. VoiceOver's last phrase is `current`: an
# action queues the row's phrases (by default its first expected list), one
# of which arrives at each wait; after a row's last reading a late phrase
# may arrive (`late`). Run once to find the call whose answer makes the walk
# wrong (`seen`) and the first call before which a wrong record is held or
# printed; then once with each call failing in turn, each followed by the
# attempt's afterEach and a passing retry of every example.
SWEEP = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
const sc = __SCENARIO__;
const slug = sc.slug;
const browser = sc.browser ?? 'chromium';
const rows = w.rowsOf(slug);
function run(failAt) {
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const test = { afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) };
  const begin = keepAttempts(test, w.abortedRecord);
  const log = begin(browser, slug);
  let wrongHeld = false;
  const realHold = log.hold; const realPrint = log.print;
  log.hold = (k, l) => { if (l.includes('[verdict wrong]')) wrongHeld = true; realHold(k, l); };
  log.print = (l, k) => { if (l.includes('[verdict wrong]')) wrongHeld = true; realPrint(l, k); };
  const calls = []; let firstWrong = null; let seen = null;
  let clock = 0; let row = null; let current = 'before'; let queue = []; let acted = false;
  const count = (name, value) => async () => {
    if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
    calls.push(name);
    if (calls.length - 1 === failAt) throw new Error(`${name} failed`);
    return typeof value === 'function' ? value() : value;
  };
  const phrases = (r) => sc.phrases?.[r] ?? w.listsOf(slug, r, browser)[0];
  const values = (r) => ({ ...w.STATE[slug][r], ...(sc.seen?.[r] ?? {}) });
  const isBad = (r, kind, what) => sc.observe.row === r && sc.observe.kind === kind && (what === undefined || sc.observe.what === what);
  const api = {
    prepare: (r) => count('prepare', () => { row = r; acted = false; return count('action', () => { acted = true; queue = [...phrases(r)]; }); })(),
    readPhrase: () => count('read', () => {
      if (seen === null && acted && sc.observe.kind === 'phrase' && current === sc.observe.what && isBad(row, 'phrase')) seen = calls.length - 1;
      if (seen === null && sc.observe.kind === 'late' && current === sc.observe.what) seen = calls.length - 1;
      return current;
    })(),
    readLogged: () => count('logged', () => {
      if (seen === null && isBad(row, 'logged')) seen = calls.length - 1;
      const entry = sc.logged?.[row] ?? '';
      // VoiceOver's last phrase is then what Guidepup read (`vo`, or the
      // whole entry, one read), unless the entry was only the baseline.
      if (w.loggedPhrases(entry, current).length) current = sc.vo?.[row] ?? entry.replace(/\s+/g, ' ').trim();
      return entry;
    })(),
    wait: () => count('wait', () => { clock += 50; if (queue.length) current = queue.shift(); })(),
    observe: Object.fromEntries(w.OBSERVED.map((k, i) => [k, () => count(`observe:${k}`, () => {
      if (seen === null && isBad(row, 'reading', k)) seen = calls.length - 1;
      if (i === w.OBSERVED.length - 1 && sc.late?.[row] !== undefined) current = sc.late[row];
      return values(row)[k];
    })()])),
  };
  return (async () => {
    let error = 'the test failed';
    try {
      await w.walkAll({ browser, slug, log, now: () => clock, ...api });
      log.done();
    } catch (e) { error = e.message; }
    if (wrongHeld && firstWrong === null) firstWrong = calls.length - 1;
    await hook({}, { status: 'failed', error: { message: error } });
    retry = 1;
    for (const s of w.ALL) {
      const l = begin(browser, s);
      for (const r of w.rowsOf(s)) l.print(w.rowRecord(browser, s, r, ['x'], 'state', { verdict: 'right', reason: 'r' }), r);
      l.done();
      await hook({}, { status: 'passed' });
    }
    console.log = log0;
    return { lines, calls, firstWrong, seen };
  })();
}
const full = await run(-1);
let seen = full.seen;
if (sc.observe.kind === 'silence') {
  // A silent row is wrong once its capture ends: its last wait.
  let r = -1; let last = null;
  full.calls.forEach((c, i) => { if (c === 'prepare') r += 1; if (rows[r] === sc.observe.row && c === 'wait') last = i; });
  seen = last;
}
const missing = []; const early = []; let failRight = null;
for (let i = 0; i < full.calls.length; i++) {
  const got = await run(i);
  const first = got.lines.filter((l) => l.includes('[attempt 1]'));
  const wrong = first.some((l) => l.includes('[verdict wrong]'));
  if (seen !== null && i > seen && !wrong) missing.push([i, full.calls[i]]);
  if ((seen === null || i <= seen) && wrong) early.push([i, full.calls[i]]);
  if (i === (seen ?? 0) + 1) failRight = got.lines;
}
console.log(JSON.stringify({ n: full.calls.length, seen, firstWrong: full.firstWrong, nextCall: full.calls[seen + 1] ?? null,
  missing, early, lines: failRight ?? full.lines, full: full.lines }));
"""


def sweep(scenario, walks=WALKS):
    code = (SWEEP.replace("__WALKS__", json.dumps(walks))
            .replace("__ATTEMPTS__", json.dumps(ATTEMPTS))
            .replace("__SCENARIO__", json.dumps(scenario)))
    return json.loads(node(code).splitlines()[-1])


def tool(lines, slug):
    return generate("F05", lines, returncode=0, failed=[slug])


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(unittest.TestCase):
    """The real walk (walkAll) is run with each awaited call failing in
    turn. For each wrong observation, a wrong phrase, a silent row, a wrong
    reading of the page, or late page speech, a failure at any later call
    still prints it wrong, a failure at or before it prints nothing wrong,
    and a failure right after it followed by a passing retry gives Result
    FAIL."""

    def check(self, scenario, next_call):
        got = sweep(scenario)
        self.assertIsNotNone(got["seen"])
        self.assertEqual(got["firstWrong"], got["seen"], "held before the next await")
        self.assertEqual(got["nextCall"], next_call)
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        text, status = tool(got["lines"], scenario["slug"])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        return got

    def test_a_wrong_phrase_on_each_row_of_each_example(self):
        for slug, rows in expected().items():
            for r in rows:
                with self.subTest(slug=slug, row=r):
                    self.check({"slug": slug, "phrases": {r: ["Back button, dimmed"]},
                                "observe": {"row": r, "kind": "phrase", "what": "Back button, dimmed"}}, "wait")

    def test_the_bad_examples_speech_on_the_good_one_is_wrong(self):
        # good-steps's order number read empty once it has had focus, as
        # bad-asks-again's is (on landing Chromium reads both empty, FL-632).
        self.check({"slug": "good-steps", "phrases": {"again": ["Order number edit text"]},
                    "observe": {"row": "again", "kind": "phrase", "what": "Order number edit text"}}, "wait")

    def test_a_silent_row(self):
        for slug, rows in expected().items():
            for r in rows:
                with self.subTest(slug=slug, row=r):
                    self.check({"slug": slug, "phrases": {r: []}, "observe": {"row": r, "kind": "silence"}},
                               "observe:checked")

    def test_a_row_with_only_help(self):
        self.check({"slug": "bad-asks-again", "phrases": {"order": [FIELD_HELP]},
                    "observe": {"row": "order", "kind": "silence"}}, "observe:checked")

    def test_wrong_logged_speech_then_right_polling(self):
        # Guidepup logged a wrong reading while the action was awaited, and
        # the polling then heard the right one: wrong, held before the first
        # poll, so a failure in the polling and a passing retry still FAIL.
        for browser, slug, r, logged in (("webkit", "good-steps", "order", "Order number edit text"),
                                         ("chromium", "good-steps", "again", "Order number edit text"),
                                         ("chromium", "bad-asks-again", "order", "ORD-0042 Order number edit text"),
                                         ("chromium", "good-same-as-shipping", "billing", "Back button"),
                                         ("chromium", "good-steps", "title", "Requests sent: 0"),
                                         ("chromium", "good-steps", "opened", "Next button"),
                                         ("chromium", "good-cupertino", "ticked", "off")):
            with self.subTest(browser=browser, slug=slug, row=r):
                self.check({"slug": slug, "browser": browser, "logged": {r: logged},
                            "observe": {"row": r, "kind": "logged"}}, "read")

    def test_a_return_to_the_baseline_after_the_log_is_kept(self):
        # Codex, round 2: the log moved on to the field, then the polling
        # heard the heading from before the action again: on its first
        # read (VoiceOver's last phrase already the heading), or later.
        title = want("good-steps", "title")[0]
        for vo, phrases in ((title, [FIELD_HELP]), (None, [title, FIELD_HELP])):
            with self.subTest(first_read=vo is not None):
                sc = {"slug": "good-steps", "logged": {"order": "Order number edit text"},
                      "phrases": {"order": phrases}, "observe": {"row": "order", "kind": "phrase", "what": title}}
                if vo:
                    sc["vo"] = {"order": vo}
                got = self.check(sc, "wait")
                line = next(l for l in got["full"] if "good-steps-order [verdict" in l)
                self.assertIn("[verdict wrong]", line)

    def test_speech_repeating_the_log_after_the_boundary_stays_wrong(self):
        # Codex, round 2: logged "group. Back button", then polled "group"
        # and "Back button" again: the second group is new speech, wrong,
        # and stays wrong after the second poll, whatever fails after it.
        got = self.check({"slug": "good-steps", "logged": {"opened": "group. Back button"},
                          "phrases": {"opened": ["group", "Back button"]},
                          "observe": {"row": "opened", "kind": "phrase", "what": "group"}}, "wait")
        line = next(l for l in got["full"] if "good-steps-opened [verdict" in l)
        self.assertIn("[verdict wrong]", line)
        self.assertIn("[logged] group / [logged] Back button / group", line)

    def test_a_first_poll_joining_logged_page_phrases_is_new_speech(self):
        # Codex, round 3: "group. Back button" and button help logged (one
        # read), then the first poll reads "group. Back button": not the
        # logged utterance, which went on to the help, so new, and wrong,
        # whatever fails after it.
        joined = "group. Back button"
        got = self.check({"slug": "good-steps", "logged": {"opened": joined + ". " + BUTTON_HELP},
                          "vo": {"opened": joined},
                          "phrases": {"opened": [BUTTON_HELP]},
                          "observe": {"row": "opened", "kind": "phrase", "what": joined}}, "wait")
        line = next(l for l in got["full"] if "good-steps-opened [verdict" in l)
        self.assertIn("[verdict wrong]", line)

    def test_a_first_poll_of_the_whole_logged_entry_is_not_new(self):
        # Guidepup's entry is one read of VoiceOver's last phrase; the first
        # poll reads the same phrase: the same utterance, not counted again.
        entry = "Order number edit text. " + FIELD_HELP
        got = sweep({"slug": "bad-asks-again", "browser": "webkit", "logged": {"order": entry},
                     "vo": {"order": entry}, "phrases": {"order": []}, "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        line = next(l for l in got["full"] if "bad-asks-again-order [verdict" in l)
        self.assertIn("[verdict right]", line)
        self.assertEqual(line.count("Order number edit text"), 1, line)

    def test_a_first_poll_of_one_logged_page_piece_is_new(self):
        # Codex, round 4: a piece of the logged utterance alone was not
        # logged; read first by the polling it is new speech, here a second
        # reading of the field, and wrong.
        got = self.check({"slug": "bad-asks-again", "browser": "webkit",
                          "logged": {"order": FIELD_HELP + ". Order number edit text"},
                          "vo": {"order": "Order number edit text"}, "phrases": {"order": []},
                          "observe": {"row": "order", "kind": "phrase", "what": "Order number edit text"}}, "wait")
        line = next(l for l in got["full"] if "bad-asks-again-order [verdict" in l)
        self.assertIn("[verdict wrong]", line)

    def test_a_first_poll_of_the_logged_help_whole_is_not_new(self):
        # The log ends in help, split into sentences; the first poll reads
        # the same help whole: the same utterance, not counted again.
        got = sweep({"slug": "good-steps", "logged": {"opened": "Back button. " + BUTTON_HELP},
                     "vo": {"opened": BUTTON_HELP}, "phrases": {"opened": []}, "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        line = next(l for l in got["full"] if "good-steps-opened [verdict" in l)
        self.assertIn("[verdict right]", line)
        self.assertEqual(line.count("You are currently on a button"), 1, line)

    def test_help_prefixed_logged_speech_is_still_judged(self):
        # Help first in Guidepup's entry, then the wrong empty-field reading;
        # the polling hears help and the right reading.
        carried = want("good-steps", "order", "webkit")
        for logged in ("You are currently on a text field. Order number edit text",
                       FIELD_HELP + ". Order number edit text"):
            with self.subTest(logged=logged):
                self.check({"slug": "good-steps", "browser": "webkit", "logged": {"order": logged},
                            "phrases": {"order": [FIELD_HELP, *carried]},
                            "observe": {"row": "order", "kind": "logged"}}, "read")

    def test_a_logged_phrase_that_only_looks_like_the_baseline_is_judged(self):
        # The stand-in's baseline for `order` is the title with no full stop.
        self.check({"slug": "good-steps", "logged": {"order": "heading level 1 Step 2 of 2: Confirm your return."},
                    "observe": {"row": "order", "kind": "logged"}}, "read")

    def test_a_phrase_logged_for_the_move_before_is_wrong(self):
        # (The stand-in's baseline for `billing` is the `ticked` row's last
        # phrase, so this is not the baseline.)
        self.check({"slug": "good-same-as-shipping", "phrases": {"billing": []},
                    "logged": {"billing": want("good-same-as-shipping", "back")[0]},
                    "observe": {"row": "billing", "kind": "logged"}}, "read")

    def test_each_wrong_reading_of_each_row(self):
        wrong_values = {"checked": "mixed", "value": "ORD-9", "focus": "nowhere", "count": "Changes: 99"}
        following = {"checked": "observe:value", "value": "observe:focus", "focus": "observe:count"}
        for slug, rows in expected().items():
            names = list(rows)
            for i, r in enumerate(names):
                for name, value in wrong_values.items():
                    with self.subTest(slug=slug, row=r, reading=name):
                        nxt = following.get(name) or ("prepare" if i + 1 < len(names) else "read")
                        self.check({"slug": slug, "seen": {r: {name: value}},
                                    "observe": {"row": r, "kind": "reading", "what": name}}, nxt)

    def test_late_page_speech_after_a_row(self):
        for slug, rows in expected().items():
            names = list(rows)
            for i, r in enumerate(names):
                with self.subTest(slug=slug, row=r):
                    nxt = "action" if i + 1 < len(names) else None
                    self.check({"slug": slug, "late": {r: "Changes: 0"},
                                "observe": {"kind": "late", "what": "Changes: 0"}}, nxt)

    def test_a_right_walk_is_never_wrong_and_a_stopped_one_is_rescued(self):
        for slug in expected():
            with self.subTest(slug=slug):
                got = sweep({"slug": slug, "observe": {"row": None, "kind": "none"}})
                self.assertIsNone(got["firstWrong"])
                self.assertEqual(got["early"], [])
                self.assertGreater(got["n"], 100)
                self.assertTrue(all("[verdict right]" in l for l in got["full"]
                                    if "[attempt 1]" in l and "[aborted]" not in l), got["full"])
                text, status = tool(got["lines"], slug)
                self.assertTrue(result(text).startswith("Result: PASS"), result(text))
                self.assertEqual(status, 0)
                self.assertIn("| 1 | incomplete", retried(text))
                self.assertNotIn("| 1 | wrong", retried(text))

    def test_right_logged_speech_then_help_is_right_and_rescued(self):
        # Each row's reading in Guidepup's log, then only help polled: right,
        # and a failure anywhere is rescued.
        for slug, rows in expected().items():
            fields = call(WALKS, "w.FIELD_HINT_ROWS")[slug]
            phrases = {r: [FIELD_HELP if r in fields else HEADING_HELP] for r in rows}
            logged = {r: rows[r]["chromium"][0][0] for r in rows}
            with self.subTest(slug=slug):
                got = sweep({"slug": slug, "phrases": phrases, "logged": logged,
                             "observe": {"row": None, "kind": "none"}})
                self.assertIsNone(got["firstWrong"])
                printed = [l for l in got["full"] if "[attempt 1]" in l and "[aborted]" not in l]
                self.assertEqual(len(printed), len(rows), printed)
                self.assertTrue(all("[verdict right]" in l and "[logged] " in l for l in printed), printed)
                text, status = tool(got["lines"], slug)
                self.assertTrue(result(text).startswith("Result: PASS"), result(text))
                self.assertNotIn("| 1 | wrong", retried(text))

    def test_logged_speech_repeated_by_the_polling_is_counted_once(self):
        for slug, rows in expected().items():
            logged = {r: rows[r]["chromium"][0][0] for r in rows}
            with self.subTest(slug=slug):
                got = sweep({"slug": slug, "logged": logged, "observe": {"row": None, "kind": "none"}})
                self.assertIsNone(got["firstWrong"])
                printed = [l for l in got["full"] if "[attempt 1]" in l and "[aborted]" not in l]
                self.assertTrue(all("[verdict right]" in l for l in printed), printed)

    def test_nothing_polled_then_the_right_logged_phrase_is_right(self):
        got = sweep({"slug": "good-cupertino", "phrases": {"again": []},
                     "logged": {"again": want("good-cupertino", "again")[0]}, "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        line = next(l for l in got["full"] if "good-cupertino-again [verdict" in l)
        self.assertIn("[verdict right]", line)
        self.assertIn("[logged] 12 Test Lane", line)

    def test_the_baseline_logged_is_not_the_actions_speech(self):
        # Guidepup's entry exactly the phrase from before the action (in the
        # stand-in, the `title` row's last phrase): VoiceOver had not spoken
        # yet at Guidepup's read.
        title = want("good-steps", "title")[0]
        got = sweep({"slug": "good-steps", "logged": {"order": title}, "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])

    def test_an_entry_that_starts_with_the_baseline_is_judged_whole(self):
        # Codex, round 4: one utterance, the heading from before the action
        # then the empty field, logged, and VoiceOver's help in its place
        # before the polling: extra page speech, wrong, held before the
        # first poll, so a later failure and a passing retry still FAIL.
        title = want("bad-asks-again", "title")[0]
        for browser in ("chromium", "webkit"):
            with self.subTest(browser=browser):
                got = self.check({"slug": "bad-asks-again", "browser": browser,
                                  "logged": {"order": title + ". Order number edit text"},
                                  "vo": {"order": FIELD_HELP}, "phrases": {"order": [FIELD_HELP]},
                                  "observe": {"row": "order", "kind": "logged"}}, "read")
                line = next(l for l in got["full"] if "bad-asks-again-order [verdict" in l)
                self.assertIn("[verdict wrong]", line)
                self.assertIn(f"[logged] {title} / [logged] Order number edit text", line)

    def test_a_logged_notification_alone_is_left_out_and_mixed_spoils(self):
        got = sweep({"slug": "good-steps", "logged": {"order": NOTE}, "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        got = sweep({"slug": "good-steps", "logged": {"order": MIXED}, "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        line = next(l for l in got["full"] if "good-steps-order [verdict" in l)
        self.assertIn("[verdict incomplete-notification]", line)

    def test_late_help_is_allowed_and_rescued(self):
        got = sweep({"slug": "good-steps", "late": {"order": FIELD_HELP}, "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        self.assertTrue(any("[late] " in l and "[verdict right]" in l for l in got["full"]), got["full"])


@unittest.skipUnless(NODE, "needs node")
class GuidepupsLogIsSplitAndMerged(unittest.TestCase):
    """Guidepup's entry, one read, is split at full stops to take help
    apart, left out only when it is exactly the baseline, kept whole with a
    notification in it, and a first poll equal to the whole entry, or to
    the help it ended on, is counted once."""

    def phrases(self, logged, before="B"):
        return call(WALKS, f"w.loggedPhrases({json.dumps(logged)}, {json.dumps(before)})")

    def test_split_at_the_joins(self):
        self.assertEqual(self.phrases("Order number edit text. " + FIELD_HELP),
                         ["Order number edit text", "You are currently on a text field, inside of web content",
                          "To enter text in this field, type",
                          "To exit this web area, press Control-Option-Shift-Up Arrow."])
        self.assertEqual(self.phrases("You are currently on a text field. Order number edit text"),
                         ["You are currently on a text field", "Order number edit text"])
        self.assertEqual(self.phrases(""), [])
        self.assertEqual(self.phrases(None), [])

    def test_the_baseline_is_left_out_only_whole(self):
        self.assertEqual(self.phrases("B", "B"), [])
        self.assertEqual(self.phrases(" B ", "B"), [])
        self.assertEqual(self.phrases("B. A", "B"), ["B", "A"])
        self.assertEqual(self.phrases("A. B", "B"), ["A", "B"])
        self.assertEqual(self.phrases("B.", "B"), ["B."])
        self.assertEqual(self.phrases(FIELD_HELP + ". A", FIELD_HELP),
                         [*self.phrases(FIELD_HELP, "x"), "A"])
        self.assertEqual(self.phrases(FIELD_HELP, FIELD_HELP), [])

    def test_a_notification_keeps_the_entry_whole(self):
        self.assertEqual(self.phrases(NOTE), [NOTE])
        self.assertEqual(self.phrases("Order number edit text. " + NOTE), ["Order number edit text. " + NOTE])

    def test_the_tails_of_the_log(self):
        # The whole entry, then runs of help only; no page piece alone and
        # page pieces never joined but as the whole entry.
        entry = "Back button. " + BUTTON_HELP
        pieces = call(WALKS, f"w.loggedPhrases({json.dumps(entry)}, 'x')")
        self.assertEqual(pieces[0], "Back button")
        mixed = "A. You are currently on a button. B"
        got = call(WALKS, f"[w.logTails([], ''), w.logTails(['A'], 'A'),"
                          f" w.logTails(['group', 'Back button'], 'group. Back button'),"
                          f" w.logTails({json.dumps(pieces)}, {json.dumps(entry)}),"
                          f" w.logTails(['A', 'You are currently on a button', 'B'], {json.dumps(mixed)})]")
        self.assertEqual(got[0], [])
        self.assertEqual(got[1], ["A"])
        self.assertEqual(got[2], ["group. Back button"])
        self.assertEqual(got[3][0], entry)
        self.assertEqual(got[3][-1], BUTTON_HELP)
        self.assertTrue(all("Back button" not in t for t in got[3][1:]), got[3])
        self.assertEqual(got[4], [mixed])

    def test_a_notification_is_never_joined_as_help(self):
        entry = NOTE + ". You are currently on a button"
        got = call(WALKS, f"w.logTails([{json.dumps(NOTE)}, 'You are currently on a button'], {json.dumps(entry)})")
        self.assertEqual(got, [entry, "You are currently on a button"])

    def capture(self, reads, before, tails):
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                f"const reads = {json.dumps(reads)}; let i = 0; let clock = 0;\n"
                f"const got = await w.capture({{ before: {json.dumps(before)}, tails: () => {json.dumps(tails)},\n"
                f"  action: async () => {{}}, ms: 50 * reads.length, now: () => clock,\n"
                "  readPhrase: async () => reads[Math.min(i, reads.length - 1)],\n"
                "  wait: async () => { i += 1; clock += 50; } });\n"
                "console.log(JSON.stringify(got.phrases));\n")
        return json.loads(node(code).splitlines()[-1])

    def test_the_boundary_is_resolved_on_the_first_read_only(self):
        # The log's tail first: not new. The baseline after it: new. The
        # tail again after a change: new.
        self.assertEqual(self.capture(["A", "B", "A"], "B", ["A"]), ["B", "A"])
        self.assertEqual(self.capture(["B", "H"], "B", ["A"]), ["B", "H"])
        self.assertEqual(self.capture(["", "A", "H"], "B", ["A"]), ["H"])
        # With nothing logged the baseline is the seed, as before.
        self.assertEqual(self.capture(["B", "H", "B"], "B", []), ["H", "B"])


# Guidepup's own client, as installed, with VoiceOver's reads stood in for:
# each action is run as the spec's are, under the "initial" capture, and
# the log entry printed. VoiceOver's last phrase changes at every read.
ONE_READ = r"""
import { createRequire } from 'node:module';
const require = createRequire(__GUIDEPUP__);
const dir = './lib/macOS/VoiceOver/';
const reads = __READS__;
let n = 0;
require(dir + 'lastSpokenPhrase.js').lastSpokenPhrase = async () => reads[Math.min(n++, reads.length - 1)];
require(dir + 'itemText.js').itemText = async () => 'item';
const { VoiceOverClient } = require(dir + 'VoiceOverClient.js');
const client = new VoiceOverClient({ capture: 'initial' });
const out = [];
for (let i = 0; i < __ACTIONS__; i++) {
  await client.enqueueAndTap(async () => {});
  out.push(await client.lastSpokenPhrase());
}
console.log(JSON.stringify({ out, reads: n }));
"""


@unittest.skipUnless(NODE, "needs node")
class GuidepupLogsOneRead(unittest.TestCase):
    """What the walk's boundary rests on (loggedPhrases): with the capture
    the spec's VoiceOver is started with, Guidepup reads VoiceOver's last
    phrase once after each action, so its entry is one phrase, never
    several joined, or empty when the read was its entry before."""

    GUIDEPUP = os.path.join(voiceover_web.WEB_TESTS, "node_modules", "@guidepup", "guidepup", "package.json")
    FIXTURE = os.path.join(voiceover_web.WEB_TESTS, "node_modules", "@guidepup", "playwright", "lib", "voiceOverTest.js")

    @classmethod
    def setUpClass(cls):
        # Guidepup is installed where the walk is recorded (npm ci in
        # web_tests); a job that installs no web dependencies has nothing
        # of it to read.
        if not (os.path.exists(cls.GUIDEPUP) and os.path.exists(cls.FIXTURE)):
            raise unittest.SkipTest("needs web_tests/node_modules/@guidepup")

    def run_client(self, reads, actions):
        code = (ONE_READ.replace("__GUIDEPUP__", json.dumps(self.GUIDEPUP))
                .replace("__READS__", json.dumps(reads)).replace("__ACTIONS__", str(actions)))
        return json.loads(node(code).splitlines()[-1])

    def test_each_entry_is_one_read(self):
        got = self.run_client(["A", "B", "C", "D"], 3)
        self.assertEqual(got, {"out": ["A", "B", "C"], "reads": 3})

    def test_a_read_equal_to_the_entry_before_logs_nothing(self):
        got = self.run_client(["A", "A", "B"], 3)
        self.assertEqual(got["out"], ["A", "", "B"])

    def test_the_spec_runs_under_the_initial_capture(self):
        with open(self.FIXTURE) as f:
            self.assertIn('voiceOverStartOptions: { capture: "initial" }', f.read())
        with open(os.path.join(VO, "f05_redundant_entry_vo.spec.js")) as f:
            spec = f.read()
        self.assertNotIn("voiceOverStartOptions", spec)
        self.assertNotIn("capture:", spec)


@unittest.skipUnless(NODE, "needs node")
class EachReadingIsJudged(unittest.TestCase):
    """With no failure at all, a right walk prints right on every row, and
    any wrong reading prints that row wrong, with the reading in it."""

    def test_right_walks_print_right(self):
        for slug, rows in expected().items():
            for browser in ("chromium", "webkit"):
                with self.subTest(slug=slug, browser=browser):
                    got = sweep({"slug": slug, "browser": browser, "observe": {"row": None, "kind": "none"}})
                    printed = [l for l in got["full"] if "[attempt 1]" in l and "[aborted]" not in l]
                    self.assertEqual(len(printed), len(rows), printed)
                    self.assertTrue(all("[verdict right]" in l for l in printed), printed)

    def test_the_value_reading_is_judged(self):
        # The carried value missing from the page after focus, and a value on
        # bad-asks-again's empty field, are both wrong: on `order`, where
        # Chromium's speech is the same for both, the reading tells them apart.
        for slug, value in (("good-steps", ""), ("bad-asks-again", "ORD-0042")):
            got = sweep({"slug": slug, "seen": {"order": {"value": value}},
                         "observe": {"row": "order", "kind": "reading", "what": "value"}})
            line = next(l for l in got["full"] if f"{slug}-order [verdict" in l)
            self.assertIn("[verdict wrong]", line)
            self.assertIn(f"value: {json.dumps(value)}, expected", line)

    def test_the_checked_reading_is_judged(self):
        got = sweep({"slug": "good-same-as-shipping", "seen": {"ticked": {"checked": "false"}},
                     "observe": {"row": "ticked", "kind": "reading", "what": "checked"}})
        line = next(l for l in got["full"] if "ticked [verdict" in l)
        self.assertIn("[verdict wrong]", line)

    def test_a_reading_with_no_expected_value_is_wrong(self):
        self.assertEqual(call(WALKS, "w.judgeState('good-steps', 'ticked', { checked: 'true' }).verdict"), "wrong")


@unittest.skipUnless(NODE, "needs node")
class TheCaptureKeepsEveryNewPhrase(unittest.TestCase):
    """capture leaves out only the leading unchanged baseline."""

    def capture(self, reads, before="before"):
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                f"const reads = {json.dumps(reads)}; let i = 0; let clock = 0;\n"
                f"const got = await w.capture({{ before: {json.dumps(before)}, action: async () => {{}}, ms: 50 * reads.length,\n"
                "  now: () => clock, readPhrase: async () => reads[Math.min(i, reads.length - 1)],\n"
                "  wait: async () => { i += 1; clock += 50; } });\n"
                "console.log(JSON.stringify(got));\n")
        return json.loads(node(code).splitlines()[-1])

    def test_a_return_to_the_baseline_is_kept(self):
        self.assertEqual(self.capture(["before", "A", "before"])["phrases"], ["A", "before"])

    def test_an_empty_read_is_skipped_and_the_last_phrase_kept(self):
        got = self.capture(["", "A", "", "A", "B"])
        self.assertEqual(got["phrases"], ["A", "B"])
        self.assertEqual(got["last"], "B")


@unittest.skipUnless(NODE, "needs node")
class EachAllowanceOnlyWhereItWasMeasured(unittest.TestCase):
    """VoiceOver's text field hint is taken out on the rows where the cursor
    lands on a field, and refused elsewhere; nothing stands in for speech."""

    def test_the_field_hint_is_taken_out_on_a_field_row(self):
        for slug, r in (("good-steps", "order"), ("bad-asks-again", "order"),
                        ("good-same-as-shipping", "billing"), ("good-cupertino", "billing")):
            for browser in ("chromium", "webkit"):
                self.assertEqual(judge(slug, r, [*want(slug, r, browser), FIELD_HELP], browser), "right", (slug, r))

    def test_the_field_hint_is_refused_elsewhere(self):
        for slug, r in (("good-steps", "title"), ("good-steps", "opened"), ("good-same-as-shipping", "ticked"),
                        ("good-cupertino", "ticked"), ("bad-asks-again", "title"), ("good-cupertino", "back"),
                        ("good-steps", "back")):
            self.assertEqual(judge(slug, r, [*want(slug, r), FIELD_HELP]), "wrong", (slug, r))

    def test_the_field_hint_alone_is_never_the_fields_speech(self):
        self.assertEqual(judge("bad-asks-again", "order", [FIELD_HELP]), "wrong")
        self.assertEqual(judge("good-same-as-shipping", "billing", [FIELD_HELP]), "wrong")

    def test_help_with_a_control_option_command_is_taken_out_anywhere(self):
        self.assertEqual(judge("good-steps", "opened", [*want("good-steps", "opened"), BUTTON_HELP]), "right")

    def test_whole_utterances_only(self):
        w = want("good-steps", "again")
        self.assertEqual(judge("good-steps", "again", [w[0] + ", dimmed"]), "wrong")
        self.assertEqual(judge("good-steps", "again", [*w, "ORD-0042"]), "wrong")
        self.assertEqual(judge("good-steps", "again", []), "wrong")
        # The bad example's empty field, and the good one's filled field,
        # are each other's wrong speech: on `again` in both browsers, and on
        # `order` in WebKit (Chromium reads both empty there, FL-632).
        for browser in ("chromium", "webkit"):
            self.assertEqual(judge("good-steps", "again", want("bad-asks-again", "again", browser), browser), "wrong")
            self.assertEqual(judge("bad-asks-again", "again", want("good-steps", "again", browser), browser), "wrong")
        self.assertEqual(judge("good-steps", "order", want("bad-asks-again", "order", "webkit"), "webkit"), "wrong")
        self.assertEqual(judge("bad-asks-again", "order", want("good-steps", "order", "webkit"), "webkit"), "wrong")

    def test_each_browsers_speech_only_in_that_browser(self):
        # Chromium's empty reading of a filled field is wrong in WebKit, and
        # WebKit's longer reading of the ticked box is wrong in Chromium.
        for slug, r in (("good-steps", "order"), ("good-same-as-shipping", "billing"), ("good-cupertino", "billing")):
            self.assertEqual(judge(slug, r, want(slug, r, "chromium"), "webkit"), "wrong", (slug, r))
        for slug in ("good-same-as-shipping", "good-cupertino"):
            self.assertEqual(judge(slug, "ticked", want(slug, "ticked", "webkit"), "chromium"), "wrong", slug)
        self.assertEqual(judge("good-steps", "order", want("good-steps", "order", "chromium"), "firefox"), "wrong")

    def test_the_opening_groups_only_where_they_were_heard(self):
        # Heard in Chromium as the step opened: "group" before "Back button"
        # on both step examples, "empty group / Back Back / Back" on
        # good-steps only.
        late = ["empty group", "Back Back", "Back"]
        self.assertEqual(judge("good-steps", "opened", ["group", "Back button"]), "right")
        self.assertEqual(judge("bad-asks-again", "opened", ["group", "Back button"]), "right")
        self.assertEqual(judge("good-steps", "opened", late), "right")
        self.assertEqual(judge("bad-asks-again", "opened", late), "wrong")
        for browser in ("webkit",):
            self.assertEqual(judge("good-steps", "opened", ["group", "Back button"], browser), "wrong")
            self.assertEqual(judge("good-steps", "opened", late, browser), "wrong")
        # Never alone, never in another order, never on another row.
        self.assertEqual(judge("good-steps", "opened", ["group"]), "wrong")
        self.assertEqual(judge("good-steps", "opened", ["Back button", "group"]), "wrong")
        self.assertEqual(judge("good-steps", "opened", ["empty group", "Back button"]), "wrong")
        self.assertEqual(judge("good-steps", "title", ["group", want("good-steps", "title")[0]]), "wrong")
        self.assertEqual(judge("good-same-as-shipping", "ticked", ["group", "checked"]), "wrong")

    def test_a_notification_alone_is_left_out_and_mixed_is_incomplete(self):
        w = want("good-steps", "title")
        self.assertEqual(judge("good-steps", "title", [*w, NOTE]), "right")
        self.assertEqual(judge("good-steps", "title", [*w, MIXED]), "incomplete-notification")
        self.assertEqual(judge("good-steps", "title", [NOTE]), "wrong")


@unittest.skipUnless(NODE, "needs node")
class WrongIsFinal(unittest.TestCase):
    def test_a_stray_phrase_is_wrong_so_far_whatever_follows(self):
        w = want("good-steps", "order")
        for tail in ([], [FIELD_HELP], [MIXED], w):
            self.assertEqual(judge_so_far("good-steps", "order", ["Back button", *tail]), "wrong", tail)
            self.assertEqual(judge("good-steps", "order", ["Back button", *tail]), "wrong", tail)

    def test_the_start_of_a_right_row_is_incomplete_so_far(self):
        self.assertEqual(judge_so_far("good-steps", "order", []), "incomplete")

    def test_late_page_speech_makes_a_right_row_wrong_and_help_does_not(self):
        code = (f"import * as w from {json.dumps(WALKS)};\n"
                "const lines = []; const log = { print: (l) => lines.push(l), hold() {} };\n"
                "const row = (late) => w.finishRow(log, { browser: 'chromium', slug: 'good-steps', row: 'order',\n"
                "  heard: w.listsOf('good-steps', 'order', 'chromium')[0], judged: { verdict: 'right', reason: 'r' },\n"
                "  seen: w.STATE['good-steps'].order, last: 'x' }, late).verdict;\n"
                f"console.log(JSON.stringify([row('x'), row({json.dumps(FIELD_HELP)}), row('Changes: 0'), row({json.dumps(MIXED)}), lines]));\n")
        got = json.loads(node(code).splitlines()[-1])
        self.assertEqual(got[:4], ["right", "right", "wrong", "wrong"])
        self.assertIn("[late] Changes: 0", got[4][2])


@unittest.skipUnless(NODE, "needs node")
class AbortedRecordsCarryNoSpeech(unittest.TestCase):
    def reason(self, message):
        return call(WALKS, f"w.abortedRecord('chromium', 'good-steps', new Error({json.dumps(message)}))")

    def test_fixed_words_for_known_errors(self):
        self.assertEqual(self.reason('VoiceOver capture is not live: last phrase stayed "ORD-0042"'),
                         "F05VO chromium good-steps [aborted] | VoiceOver capture is not live (speech not recorded)")
        self.assertEqual(self.reason("locator.click: Timeout 30000ms exceeded.\nCall log: Order number"),
                         "F05VO chromium good-steps [aborted] | locator.click: Timeout 30000ms exceeded")
        self.assertEqual(self.reason("Test timeout of 180000ms exceeded."),
                         "F05VO chromium good-steps [aborted] | Test timeout of 180000ms exceeded")

    def test_anything_else_is_not_quoted(self):
        got = self.reason("expect(received).toBe(expected) Order number edit text")
        self.assertNotIn("Order number", got)
        self.assertIn("not recorded here", got)


# A stand-in for Playwright's page: each `evaluate` is counted, and after
# `fail_after` calls every further one throws, as a page that closed would.
FAKE_PAGE = """
const fakePage = (failAfter) => {
  const page = { calls: 0 };
  page.evaluate = async (fn, arg) => { page.calls += 1; if (page.calls > failAfter) throw new Error('the page closed'); return String(arg); };
  page.locator = () => { throw new Error('a second kind of call'); };
  page.getByRole = () => { throw new Error('a second kind of call'); };
  return page;
};
"""


@unittest.skipUnless(NODE, "needs node")
class EachReadingIsOneBrowserCall(unittest.TestCase):
    def test_each_reading_makes_one_call(self):
        code = (f"import * as w from {json.dumps(WALKS)};\n" + FAKE_PAGE +
                "const out = {};\n"
                "for (const slug of w.ALL) for (const name of w.OBSERVED) {\n"
                "  const page = fakePage(Infinity);\n"
                "  const value = await w.observeOf(page, slug)[name]();\n"
                "  out[`${slug} ${name}`] = [page.calls, value];\n"
                "}\n"
                "console.log(JSON.stringify(out));\n")
        out = json.loads(node(code).splitlines()[-1])
        for name, (calls, _) in out.items():
            self.assertEqual(calls, 1, f"{name} made {calls} calls")
        # Each reads its own part of its own example.
        self.assertEqual(out["good-steps value"][1], "f05-good-steps-confirm-order")
        self.assertEqual(out["good-cupertino value"][1], "f05-good-cupertino-bill-street")
        self.assertEqual(out["good-same-as-shipping checked"][1], "f05-good-same-as-shipping-same")


def mutated(old, new, *more):
    """A copy of the walks file in a temporary folder beside it, with `old`
    replaced by `new` (which must be found), and each further (old, new)
    pair in `more` likewise."""
    with open(WALKS) as f:
        text = f.read()
    for o, n in ((old, new), *more):
        if o not in text:
            raise AssertionError(f"not in the walks file: {o!r}")
        text = text.replace(o, n)
    folder = tempfile.mkdtemp(dir=VO, prefix=".mutant-")
    path = os.path.join(folder, "f05_vo_walks.js")
    with open(path, "w") as f:
        f.write(text)
    return folder, path


@unittest.skipUnless(NODE, "needs node")
class TheTestsCatchABrokenWalk(unittest.TestCase):
    """Mutation checks on copies of the walks file: each break is one these
    tests catch."""

    def run_mutant(self, old, new, scenario, *more):
        folder, path = mutated(old, new, *more)
        try:
            return sweep(scenario, walks=path)
        finally:
            shutil.rmtree(folder)

    def test_holding_nothing_on_a_new_phrase_loses_it(self):
        got = self.run_mutant(
            "onPhrase: (sofar) => held(", "onPhrase: (sofar) => (() => {})(",
            {"slug": "good-steps", "phrases": {"order": ["Back button, dimmed"]},
             "observe": {"row": "order", "kind": "phrase", "what": "Back button, dimmed"}})
        self.assertNotEqual(got["missing"], [])

    def test_not_holding_after_a_reading_loses_it(self):
        got = self.run_mutant(
            "    seen[name] = await observe[name]();\n    hold(false);", "    seen[name] = await observe[name]();",
            {"slug": "good-steps", "seen": {"order": {"value": ""}},
             "observe": {"row": "order", "kind": "reading", "what": "value"}})
        self.assertNotEqual(got["missing"], [])

    def test_ignoring_late_speech_lets_it_pass(self):
        got = self.run_mutant(
            "const late = read && read !== last ? [read] : [];", "const late = [];",
            {"slug": "good-steps", "late": {"title": "Changes: 0"}, "observe": {"kind": "late", "what": "Changes: 0"}})
        self.assertIsNone(got["firstWrong"])

    def test_reading_the_log_after_the_polling_loses_a_wrong_logged_phrase(self):
        got = self.run_mutant(
            "      entry = tidy((await readLogged()) ?? '');\n      logged = loggedPhrases(entry, before);\n"
            "      if (logged.length) held(logged);\n",
            "",
            {"slug": "good-steps", "browser": "webkit", "logged": {"order": "Order number edit text"},
             "observe": {"row": "order", "kind": "logged"}})
        self.assertIsNone(got["seen"])

    def test_dropping_a_help_prefixed_entry_lets_its_wrong_speech_pass(self):
        got = self.run_mutant(
            "  if (!entry) return [];", "  if (!entry || /^You are currently/.test(entry)) return [];",
            {"slug": "good-steps", "browser": "webkit",
             "logged": {"order": "You are currently on a text field. Order number edit text"},
             "phrases": {"order": [FIELD_HELP, "ORD-0042 contents selected Order number edit text"]},
             "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])

    def test_not_holding_the_logged_phrases_loses_them(self):
        got = self.run_mutant(
            "      if (logged.length) held(logged);\n", "",
            {"slug": "good-steps", "browser": "webkit", "logged": {"order": "Order number edit text"},
             "observe": {"row": "order", "kind": "logged"}})
        self.assertNotEqual(got["missing"], [])

    def test_keeping_the_relogged_baseline_makes_a_right_row_wrong(self):
        got = self.run_mutant(
            "  if (before && entry === tidy(before)) return [];\n", "",
            {"slug": "good-steps", "logged": {"order": want("good-steps", "title")[0]},
             "observe": {"row": None, "kind": "none"}})
        self.assertIsNotNone(got["firstWrong"])

    def test_seeding_the_polling_with_the_baseline_loses_a_return_to_it(self):
        title = want("good-steps", "title")[0]
        got = self.run_mutant(
            "      if (seed.includes(phrase)) last = phrase;", "      if (seed.includes(phrase) || phrase === before) last = phrase;",
            {"slug": "good-steps", "logged": {"order": "Order number edit text"}, "vo": {"order": title},
             "phrases": {"order": [FIELD_HELP]}, "observe": {"row": "order", "kind": "phrase", "what": title}})
        self.assertIsNone(got["firstWrong"])

    def test_joining_page_phrases_into_a_tail_hides_new_speech(self):
        # Offering the logged page speech joined, not the whole entry, as a
        # tail discounts a first poll that reads it.
        joined = "group. Back button"
        got = self.run_mutant(
            "  const out = [tidy(entry)];", "  const out = [tidy(entry), logged.filter((p) => !helpOnly(p)).join('. ')];",
            {"slug": "good-steps", "logged": {"opened": joined + ". " + BUTTON_HELP}, "vo": {"opened": joined},
             "phrases": {"opened": [BUTTON_HELP]}, "observe": {"row": "opened", "kind": "phrase", "what": joined}})
        self.assertIsNone(got["firstWrong"])

    def test_offering_page_pieces_in_the_help_runs_hides_new_speech(self):
        # Without the help-only check the runs reach page pieces.
        got = self.run_mutant(
            "    if (!run.every(helpOnly)) break;\n", "",
            {"slug": "good-steps", "logged": {"opened": "group. Back button"}, "vo": {"opened": "Back button"},
             "phrases": {"opened": [BUTTON_HELP]}, "observe": {"row": "opened", "kind": "phrase", "what": "Back button"}})
        self.assertIsNone(got["firstWrong"])

    def test_a_loose_baseline_match_drops_speech(self):
        # Matching the baseline without its full stop would drop a logged
        # phrase that only looks like it.
        got = self.run_mutant(
            "  if (before && entry === tidy(before)) return [];",
            "  if (before && entry.replace(/\\.$/, '') === tidy(before).replace(/\\.$/, '')) return [];",
            {"slug": "good-steps", "logged": {"order": "heading level 1 Step 2 of 2: Confirm your return."},
             "observe": {"row": "order", "kind": "logged"}})
        self.assertIsNone(got["firstWrong"])

    def test_cutting_the_baseline_off_the_start_of_an_entry_hides_speech(self):
        # Codex, round 4: the round 3 rule, the baseline left out when the
        # entry starts with it, split at ". ", passes the combined heading
        # and empty field replaced by help before the polling.
        title = want("bad-asks-again", "title")[0]
        got = self.run_mutant(
            "  if (before && entry === tidy(before)) return [];\n  return split(entry);",
            "  const parts = split(entry);\n  const old = before ? split(tidy(before)) : [];\n"
            "  const same = old.length > 0 && old.every((p, i) => p === parts[i]);\n"
            "  return same ? parts.slice(old.length) : parts;",
            {"slug": "bad-asks-again", "logged": {"order": title + ". Order number edit text"},
             "vo": {"order": FIELD_HELP}, "phrases": {"order": [FIELD_HELP]},
             "observe": {"row": "order", "kind": "logged"}})
        self.assertIsNone(got["firstWrong"])
        line = next(l for l in got["full"] if "bad-asks-again-order [verdict" in l)
        self.assertIn("[verdict right]", line)

    def test_offering_a_page_piece_as_a_tail_hides_new_speech(self):
        # The round 3 tail, the entry's last piece whatever it is, discounts
        # a second reading of the field read first by the polling.
        got = self.run_mutant(
            "  const out = [tidy(entry)];", "  const out = [tidy(entry), logged[logged.length - 1]];",
            {"slug": "bad-asks-again", "browser": "webkit",
             "logged": {"order": FIELD_HELP + ". Order number edit text"},
             "vo": {"order": "Order number edit text"}, "phrases": {"order": []},
             "observe": {"row": "order", "kind": "phrase", "what": "Order number edit text"}})
        self.assertIsNone(got["firstWrong"])

    OVERLAP = ("function ov(l, p) { for (let k = Math.min(l.length, p.length); k > 0; k--) "
               "{ if (l.slice(-k).every((x, i) => x === p[i])) return [...l, ...p.slice(k)]; } return [...l, ...p]; }\n"
               "export function logTails(logged, entry) {")
    REPEAT = {"slug": "good-steps", "logged": {"opened": "group. Back button"},
              "phrases": {"opened": ["group", "Back button"]},
              "observe": {"row": "opened", "kind": "phrase", "what": "group"}}

    def overlap_mutant(self, *more):
        return self.run_mutant(
            "export function logTails(logged, entry) {", self.OVERLAP, self.REPEAT,
            ("onPhrase: (sofar) => held([...logged, ...sofar]),", "onPhrase: (sofar) => held(ov(logged, sofar)),"),
            ("  const heard = [...logged, ...polled];", "  const heard = ov(logged, polled);"), *more)

    def test_a_growing_overlap_without_the_wrong_guard_erases_a_held_wrong(self):
        got = self.overlap_mutant(
            ("    log.hold(row, wrongRecord ?? record);", "    log.hold(row, record);"),
            ("  const kept = wrongRecord?.() ?? null;", "  const kept = null;"))
        line = next(l for l in got["full"] if "good-steps-opened [verdict" in l)
        self.assertIn("[verdict right]", line)
        self.assertNotEqual(got["missing"], [])

    def test_the_wrong_guard_alone_keeps_a_held_wrong_under_a_growing_overlap(self):
        got = self.overlap_mutant()
        line = next(l for l in got["full"] if "good-steps-opened [verdict" in l)
        self.assertIn("[verdict wrong]", line)
        self.assertEqual(got["missing"], [])

    def test_dropping_every_return_to_the_baseline_loses_speech(self):
        folder, path = mutated("if (phrase && phrase !== last && phrase !== out[out.length - 1])",
                               "if (phrase && phrase !== before && phrase !== last && phrase !== out[out.length - 1])")
        try:
            code = (f"import * as w from {json.dumps(path)};\n"
                    "const reads = ['before', 'A', 'before']; let i = 0; let clock = 0;\n"
                    "const got = await w.capture({ before: 'before', action: async () => {}, ms: 150, now: () => clock,\n"
                    "  readPhrase: async () => reads[Math.min(i, 2)], wait: async () => { i += 1; clock += 50; } });\n"
                    "console.log(JSON.stringify(got.phrases));\n")
            self.assertEqual(json.loads(node(code).splitlines()[-1]), ["A"])
        finally:
            shutil.rmtree(folder)


if __name__ == "__main__":
    unittest.main()
