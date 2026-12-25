"""I14's web VoiceOver walk through tool/voiceover_web.py, with every attempt
kept, and I14's judge.

The spec runs walkAll (web_tests/vo/i14_vo_walks.js), given every call it
awaits. These tests run that same walkAll and keepAttempts
(web_tests/vo/vo_attempts.js) with node, under a stand-in for Playwright's
`test`, with VoiceOver and the page replaced by counted functions that read
made-up phrases and values, and fail each awaited call in turn
(EveryAwaitOfTheWalkFails, as F05's tool/test_voiceover_web_f05.py). A first
attempt, then a retry in which every row of every example is right, are fed
to the tool: wrong speech or a wrong reading, then any failure, must fail
the run; a right walk stopped anywhere is incomplete and rescued by the
retry. No process is started for the tool: the helpers of
tool/test_voiceover_web_attempt_records.py are used."""
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
import unittest

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.path.join(VO, "i14_vo_walks.js")
ATTEMPTS = os.path.join(VO, "vo_attempts.js")
EXAMPLES = os.path.join(ROOT, "lib", "techniques", "i14_scrolling_regions", "examples.dart")
BUTTON_HELP = ("You are currently on a button, inside of web content. To click this button, press "
               "Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow.")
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


def committed_openings():
    """What VoiceOver said in Chromium as a screen or a step opened, in every
    committed recording of S06 and F05: (file, line number, phrases)."""
    found = []
    for name in ("S06/voiceover-web.md", "F05/voiceover-web.md", "probes/f05/voiceover-web-opening.md",
                 "probes/s06/voiceover-web-round1-fail.md.txt", "probes/s06/voiceover-web-2026-12-14-fail.md.txt",
                 "probes/s06/voiceover-web-2026-12-15-fail.md.txt"):
        browser = None
        with open(os.path.join(ROOT, "docs", "evidence", name)) as f:
            for number, line in enumerate(f, 1):
                if line.startswith("## "):
                    browser = "chromium" if "chromium" in line else None
                row = re.match(r"\| (?:`[^`]*-open(?:ing|ed)`|\d+ \| \w+) \| (.*) \|$", line.rstrip())
                if browser and row:
                    said = re.sub(r" (?:\(recorded, not judged|\[checked: ).*$", "", row[1]).removeprefix("[logged] ")
                    found.append((name, number, said.split(" / ")))
    return found


def judge(slug, row, phrases, browser="chromium", walks=WALKS):
    return call(walks, f"w.judge({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)}, "
                       f"{json.dumps(browser)})")["verdict"]


def judge_so_far(slug, row, phrases, browser="chromium", walks=WALKS):
    return call(walks, f"w.judgeSoFar({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)}, "
                       f"{json.dumps(browser)})")["verdict"]


# The real walk (walkAll) of one example with counted stand-ins for every
# awaited call: prepare, the action, VoiceOver's reads, the polling waits,
# and each reading of the page. VoiceOver's last phrase is `current`: what is
# said while an action is awaited (`during`, by row) is there when it
# returns. An action may also take time (`slow`, by row: phrases said one at
# each wait before it ends) and then fail (`slowFails`, a row). Then an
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
  let speaking = null;
  const slowly = (r) => (sc.slow?.[r] === undefined ? undefined : new Promise((resolve, reject) => {
    const then = queue;
    queue = [...sc.slow[r]];
    speaking = () => { queue = then; if (sc.slowFails === r) reject(new Error('the command failed')); else resolve(); };
  }));
  const isBad = (r, kind, what) => sc.observe.row === r && sc.observe.kind === kind && (what === undefined || sc.observe.what === what);
  const api = {
    prepare: (r) => count('prepare', () => { row = r; acted = false; return count('action', () => { acted = true; queue = [...phrases(r)]; if (sc.during?.[r] !== undefined) current = sc.during[r]; return slowly(r); }); })(),
    readPhrase: () => count('read', () => {
      if (seen === null && acted && sc.observe.kind === 'phrase' && current === sc.observe.what && isBad(row, 'phrase')) seen = calls.length - 1;
      if (seen === null && sc.observe.kind === 'late' && current === sc.observe.what) seen = calls.length - 1;
      return current;
    })(),
    wait: () => count('wait', () => { clock += 50; if (queue.length) current = queue.shift(); else if (speaking) { const end = speaking; speaking = null; end(); } })(),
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
if (sc.once) {
  console.log(JSON.stringify({ firstWrong: full.firstWrong, full: full.lines }));
  process.exit(0);
}
let seen = full.seen;
if (sc.observe.kind === 'silence') {
  // A silent row is wrong once its capture ends: the read before the row's
  // first reading of the page.
  let r = -1; let last = null;
  full.calls.forEach((c, i) => { if (c === 'prepare') r += 1; if (rows[r] === sc.observe.row && c === 'observe:focus') last = i - 1; });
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
    return generate("I14", lines, returncode=0, failed=[slug])


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(unittest.TestCase):
    """The real walk (walkAll) is run with each awaited call failing in
    turn. For each wrong observation, a wrong phrase, a silent row, a wrong
    reading of the page, or late page speech, a failure at any later call
    still prints it wrong, a failure at or before it prints nothing wrong,
    and a failure right after it followed by a passing retry gives Result
    FAIL. Every row of every example is broken in turn."""

    def rows(self):
        for slug, rows in expected().items():
            for r in rows:
                yield slug, r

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

    def test_a_wrong_phrase_on_each_row(self):
        for slug, r in self.rows():
            with self.subTest(slug=slug, row=r):
                self.check({"slug": slug, "phrases": {r: ["Back button, dimmed"]},
                            "observe": {"row": r, "kind": "phrase", "what": "Back button, dimmed"}}, "wait")

    def test_an_extra_phrase_after_the_right_one(self):
        # Neither a group's name nor its end is allowed anywhere: no
        # recording of I14 has heard one.
        for extra in ("group", "end of group", "Changes: 0"):
            with self.subTest(extra=extra):
                self.check({"slug": "good-sideways-cards", "phrases": {"elm": ["Elm button", extra]},
                            "observe": {"row": "elm", "kind": "phrase", "what": extra}}, "wait")

    def test_a_silent_row(self):
        for slug, r in self.rows():
            with self.subTest(slug=slug, row=r):
                self.check({"slug": slug, "phrases": {r: []}, "observe": {"row": r, "kind": "silence"}},
                           "observe:focus")

    def test_a_row_with_only_help_is_incomplete_and_a_wrong_reading_makes_it_wrong(self):
        for slug, r in self.rows():
            with self.subTest(slug=slug, row=r):
                got = sweep({"slug": slug, "phrases": {r: [BUTTON_HELP]}, "observe": {"row": None, "kind": "none"}})
                self.assertIsNone(got["firstWrong"])
                line = next(l for l in got["full"] if f"{slug}-{r} [verdict" in l)
                self.assertIn("[verdict incomplete]", line)
        self.check({"slug": "good-sideways-cards", "phrases": {"elm": [BUTTON_HELP]}, "seen": {"elm": {"focus": "nowhere"}},
                    "observe": {"row": "elm", "kind": "reading", "what": "focus"}}, "observe:inView")

    def test_a_wrong_phrase_said_while_the_action_is_awaited(self):
        for slug, r in self.rows():
            with self.subTest(slug=slug, row=r):
                self.check({"slug": slug, "during": {r: "Changes: 0"},
                            "observe": {"row": r, "kind": "phrase", "what": "Changes: 0"}}, "wait")

    def slow_row(self, slug, r, **scenario):
        got = sweep({"slug": slug, "once": True, **scenario, "observe": {"row": None, "kind": "none"}})
        line = next((l for l in got["full"] if f"{slug}-{r} [verdict" in l and "[attempt 1]" in l), "")
        return line, got["full"]

    def test_what_is_said_and_replaced_while_a_command_runs_is_heard(self):
        for slug, r in self.rows():
            right = want(slug, r)
            with self.subTest(slug=slug, row=r):
                # Wrong, then right.
                line, lines = self.slow_row(slug, r, slow={r: ["Changes: 0", *right]}, phrases={r: []})
                self.assertIn("[verdict wrong]", line)
                self.assertIn(f"| Changes: 0 / {right[0]} [", line)
                self.assertTrue(result(tool(lines, slug)[0]).startswith("Result: FAIL"))
                # Right, then the hint of the row before or of this one.
                line, _ = self.slow_row(slug, r, slow={r: [*right, BUTTON_HELP]}, phrases={r: []})
                self.assertIn("[verdict right]", line)
                line, _ = self.slow_row(slug, r, slow={r: [BUTTON_HELP, *right]}, phrases={r: []})
                self.assertIn("[verdict right]", line)
                # Wrong, and then the command fails; a passing retry follows.
                line, lines = self.slow_row(slug, r, slow={r: ["Changes: 0"]}, slowFails=r)
                self.assertIn("[verdict wrong]", line)
                self.assertTrue(result(tool(lines, slug)[0]).startswith("Result: FAIL"))
                # Right, and then the command fails: rescued.
                line, lines = self.slow_row(slug, r, slow={r: right}, slowFails=r)
                self.assertIn("[verdict incomplete]", line)
                self.assertTrue(result(tool(lines, slug)[0]).startswith("Result: PASS"))

    def test_a_return_to_the_phrase_before_is_new_speech(self):
        # "Cedar button" is what was last said before the row's action.
        got = sweep({"slug": "good-sideways-cards", "phrases": {"elm": ["Elm button", "Cedar button"]},
                     "observe": {"row": None, "kind": "none"}})
        line = next(l for l in got["full"] if "good-sideways-cards-elm [verdict" in l)
        self.assertIn("[verdict wrong] [attempt 1] | Elm button / Cedar button", line)

    def test_each_wrong_reading_of_each_row(self):
        for slug, r in self.rows():
            names = list(expected()[slug])
            for name, value in (("focus", "nowhere"), ("inView", "no")):
                with self.subTest(slug=slug, row=r, reading=name):
                    after = "observe:inView" if name == "focus" else ("read" if r == names[-1] else "prepare")
                    self.check({"slug": slug, "seen": {r: {name: value}},
                                "observe": {"row": r, "kind": "reading", "what": name}}, after)

    def test_late_page_speech_after_a_row(self):
        for slug, r in self.rows():
            with self.subTest(slug=slug, row=r):
                after = None if r == list(expected()[slug])[-1] else "action"
                self.check({"slug": slug, "late": {r: "Changes: 0"},
                            "observe": {"kind": "late", "what": "Changes: 0"}}, after)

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

    def test_right_speech_said_while_the_action_is_awaited_or_with_its_help_is_right(self):
        for slug in expected():
            rows = expected()[slug]
            said = {r: rows[r]["chromium"][0][0] for r in rows}
            for name, scenario in (
                    ("during", {"during": said}),
                    ("during, then help", {"during": said, "phrases": {r: [BUTTON_HELP] for r in rows}}),
                    ("help first", {"phrases": {r: [BUTTON_HELP, s] for r, s in said.items()}}),
                    ("whole", {"phrases": {r: [f"{s} {BUTTON_HELP}"] for r, s in said.items()}})):
                with self.subTest(slug=slug, case=name):
                    got = sweep({"slug": slug, **scenario, "observe": {"row": None, "kind": "none"}})
                    self.assertIsNone(got["firstWrong"], got["full"])
                    printed = [l for l in got["full"] if "[attempt 1]" in l and "[aborted]" not in l]
                    self.assertEqual(len(printed), len(rows))
                    self.assertTrue(all("[verdict right]" in l for l in printed), printed)

    def test_a_finished_wrong_row_stays_wrong_whatever_is_said_late(self):
        """Every row, right or wrong in each way there is when its capture
        ended, and then each kind of late phrase, with a passing retry after
        it. Wrong stays wrong and the run fails. A right row is still right
        after a notification or a hint, incomplete, and so rescued, after a
        notification read with page speech, and wrong after page speech."""
        clean = {"nothing", "a notification", "a hint"}
        for slug, rows in expected().items():
            names = list(rows)
            for i, r in enumerate(names):
                right = want(slug, r)
                late = {"nothing": None, "a notification": NOTE, "one with page speech": MIXED, "a hint": BUTTON_HELP,
                        "the row's own words": right[-1], "the next row's": want(slug, names[(i + 1) % len(names)])[0]}
                for how, phrases in (("right", right), ("silent", []), ("a wrong phrase", ["Back button, dimmed"]),
                                     # Back said twice is one opening's form in Chromium.
                                     ("said twice", [*right, BUTTON_HELP, *(["Fern button"] if r == "opened" else right)])):
                    for kind, phrase in late.items():
                        with self.subTest(slug=slug, row=r, wrong=how, late=kind):
                            got = sweep({"slug": slug, "phrases": {r: phrases}, "once": True,
                                         **({} if phrase is None else {"late": {r: phrase}}),
                                         "observe": {"row": None, "kind": "none"}})
                            line = next(l for l in got["full"] if f"{slug}-{r} [verdict" in l and "[attempt 1]" in l)
                            # The row's own words, again, are no new phrase.
                            verdict = ("wrong" if how != "right"
                                       else "right" if kind in clean or phrase == right[-1]
                                       else "incomplete-notification" if kind == "one with page speech" else "wrong")
                            self.assertIn(f"[verdict {verdict}]", line)
                            text, status = tool(got["full"], slug)
                            outcome = "FAIL" if verdict == "wrong" else "PASS"
                            self.assertTrue(result(text).startswith(f"Result: {outcome}"), result(text))
                            self.assertEqual(status, int(verdict == "wrong"))

    def test_late_page_speech_beside_a_notification_is_wrong(self):
        late = call(WALKS, f"w.lateFault('good-sideways-cards', 'elm', {json.dumps([MIXED, 'Fern button'])})")
        self.assertEqual(late["verdict"], "wrong")

    def test_words_said_again_after_an_empty_read_are_kept(self):
        # Before the row the last phrase is "Cedar button".
        for phrases, shown in ((["", "Cedar button", "Elm button"], "Cedar button / Elm button"),
                               (["Elm button", "", "Elm button"], "Elm button / Elm button")):
            with self.subTest(phrases=phrases):
                line, _ = self.slow_row("good-sideways-cards", "elm", phrases={"elm": phrases})
                self.assertIn("[verdict wrong]", line)
                self.assertIn(f"| {shown} [", line)

    def test_a_notification_alone_is_left_out_and_mixed_is_incomplete(self):
        got = sweep({"slug": "good-sideways-cards", "during": {"elm": NOTE}, "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        got = sweep({"slug": "good-sideways-cards", "during": {"elm": MIXED}, "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        line = next(l for l in got["full"] if "good-sideways-cards-elm [verdict" in l)
        self.assertIn("[verdict incomplete-notification]", line)


@unittest.skipUnless(NODE, "needs node")
class TheJudge(unittest.TestCase):
    def test_whole_utterances_only(self):
        for slug, rows in expected().items():
            for r in rows:
                right = want(slug, r)
                self.assertEqual(judge(slug, r, right), "right")
                self.assertEqual(judge(slug, r, right, "webkit"), "right")
                # An opening may have "group" before Back.
                group = [] if r == "opened" else [["group", *right]]
                for bad in ([right[0] + " again"], [right[0][:-1]], *group, [*right, "end of group"], []):
                    self.assertEqual(judge(slug, r, bad), "wrong", (slug, r, bad))

    def test_every_committed_opening_is_right_in_chromium(self):
        found = committed_openings()
        self.assertEqual(len(found), 30)
        self.assertEqual(sum(phrases[0] != "Back button" for _, _, phrases in found), 15)
        for slug in ("good-material", "good-cupertino", "bad-own-controller"):
            for name, number, phrases in found:
                with self.subTest(slug=slug, file=name, line=number, phrases=phrases):
                    self.assertEqual(judge(slug, "opened", phrases), "right")

    def test_an_opening_holds_back_its_role_and_unnamed_groups_only(self):
        slug = "good-material"
        for bad in (["Open ferry terms button"], ["Open ferry terms button", "Back button"], ["Back button", "Open ferry terms button"],
                    ["Booking Book at least one hour", "Back button"], ["Back Booking button"], ["Back button Ferry terms"],
                    ["heading level 1 Ferry terms"], ["group"], ["button"], ["and 2 more items group"], ["Back button", "group"],
                    ["Feedback button"], ["Backbutton"], ["Back edit text"], ["Back button dimmed"], ["Ferry terms group", "Back button"],
                    ["Back and more items group"], ["end of group", "Back button"], []):
            with self.subTest(bad=bad):
                self.assertEqual(judge(slug, "opened", bad), "wrong")
        # While the capture goes on, only a word that may not be there is wrong.
        self.assertEqual(judge_so_far(slug, "opened", ["group"]), "incomplete")
        self.assertEqual(judge_so_far(slug, "opened", ["Back button", "group"]), "incomplete")
        self.assertEqual(judge_so_far(slug, "opened", ["group", "Fern button"]), "wrong")
        # On no other row, and not in WebKit, which has one exact list.
        self.assertEqual(judge(slug, "title", ["group", "heading level 1 Ferry terms"]), "wrong")
        for form in (["group", "Back button"], ["Back button, group"], ["empty group", "Back Back", "Back"], ["Back"]):
            self.assertEqual(judge(slug, "opened", form, "webkit"), "wrong")
        self.assertEqual(judge(slug, "opened", ["Back button"], "webkit"), "right")
        # Its help as S06 recorded it, and as a hint only.
        help_ = BUTTON_HELP.replace("a button,", "a button, group,")
        self.assertEqual(judge("good-cupertino", "opened", ["Back button, group", help_]), "right")
        self.assertEqual(judge("good-cupertino", "opened", [help_]), "incomplete")

    def test_both_forms_of_the_hints_are_hints_only(self):
        more = "Press Control-Option-Command-Slash to bring up the more content menu."
        for role in ("button", "selectable text", "text", "group", "heading level 1"):
            for inside in ("", ", inside of web content", ", 3 of 5", f". {more}"):
                hint = f"You are currently on a {role}{inside}".removesuffix(".") + "."
                with self.subTest(hint=hint):
                    self.assertEqual(judge("good-material", "booking", [*want("good-material", "booking"), hint]), "right")
                    self.assertEqual(judge("good-material", "booking", [hint]), "incomplete")

    def test_a_row_is_not_the_next_ones(self):
        for slug, rows in expected().items():
            names = list(rows)
            for a, b in zip(names, names[1:]):
                self.assertEqual(judge(slug, a, want(slug, b)), "wrong", (slug, a, b))

    def test_after_a_notification_the_words_still_count(self):
        elm = "Elm button"
        for heard, verdict in (([MIXED, elm], "incomplete-notification"), ([MIXED], "incomplete-notification"),
                               ([MIXED, elm, elm], "wrong"), ([elm, MIXED, elm], "wrong"), ([MIXED, "Fern button"], "wrong")):
            with self.subTest(heard=heard):
                self.assertEqual(judge("good-sideways-cards", "elm", heard), verdict)
        self.assertEqual(judge("good-material", "opened", [MIXED, "group", "Back button"]), "incomplete-notification")
        self.assertEqual(judge("good-material", "opened", [MIXED, "Fern button"]), "wrong")

    def test_so_far_a_stray_phrase_is_wrong_and_silence_incomplete(self):
        self.assertEqual(judge_so_far("good-sideways-cards", "elm", ["Fern button"]), "wrong")
        self.assertEqual(judge_so_far("good-sideways-cards", "elm", []), "incomplete")

    def test_the_terms_are_the_examples_own(self):
        # Each part's speech is its name and its text, as the example has it.
        with open(EXAMPLES) as f:
            source = f.read().split("/// One part of the terms")[0]
        parts = [" ".join(re.findall(r"'([^']*)'", entry)).replace("  ", " ") for entry in source.split("\n  (\n")[1:]]
        self.assertEqual(len(parts), 12)
        for i, r in enumerate(("booking", "boarding")):
            for slug in ("good-material", "good-cupertino", "bad-own-controller", "bad-text-box"):
                self.assertEqual(want(slug, r), [parts[i]])
        self.assertEqual(want("good-controls-inside", "boarding"), [parts[1]])
        self.assertEqual(want("good-controls-inside", "luggage"), [parts[2]])


@unittest.skipUnless(NODE, "needs node")
class AbortedRecordsCarryNoSpeech(unittest.TestCase):
    def reason(self, message):
        return call(WALKS, f"w.abortedRecord('chromium', 'good-material', new Error({json.dumps(message)}))")

    def test_fixed_words_for_known_errors(self):
        self.assertEqual(self.reason("locator.focus: Timeout 30000ms exceeded.\nCall log: Booking"),
                         "I14VO chromium good-material [aborted] | locator.focus: Timeout 30000ms exceeded")
        self.assertEqual(self.reason("Test timeout of 180000ms exceeded."),
                         "I14VO chromium good-material [aborted] | Test timeout of 180000ms exceeded")

    def test_anything_else_is_not_quoted(self):
        got = self.reason("expect(received).toBe(expected) Dogs travel free")
        self.assertNotIn("Dogs", got)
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
    def test_each_reading_makes_one_call_at_most(self):
        code = (f"import * as w from {json.dumps(WALKS)};\n" + FAKE_PAGE +
                "const out = [];\n"
                "for (const slug of w.ALL) for (const row of w.rowsOf(slug)) for (const name of w.OBSERVED) {\n"
                "  const page = fakePage(Infinity);\n"
                "  const value = await w.observeOf(page, slug)[name](row);\n"
                "  out.push([slug, row, name, page.calls, value, w.STATE[slug][row][name]]);\n"
                "}\n"
                "console.log(JSON.stringify(out));\n")
        for slug, row, name, calls, value, state in json.loads(node(code).splitlines()[-1]):
            with self.subTest(slug=slug, row=row, reading=name):
                if name == "inView" and state == "(none)":
                    self.assertEqual((calls, value), (0, "(none)"))
                else:
                    self.assertEqual(calls, 1)
                    self.assertEqual(value, f"i14-{slug}-" + ("" if name == "focus" else row))


# The real prepareOf with a stand-in VoiceOver that records its commands.
COMMANDS = """
import * as w from __WALKS__;
const out = {};
for (const slug of w.ALL) {
  const steps = [];
  const command = (name) => async (options) => { steps.push([name, options ?? null]); };
  const locator = { focus: async () => { steps.push(['focus', null]); } };
  const page = { getByRole: () => locator, locator: () => locator };
  const prepare = w.prepareOf(page, { next: command('next'), act: command('act') }, slug, async () => { steps.push(['quiet', null]); });
  for (const row of w.rowsOf(slug)) await (await prepare(row))();
  out[slug] = { steps, rows: w.rowsOf(slug) };
}
console.log(JSON.stringify(out));
"""


@unittest.skipUnless(NODE, "needs node")
class EveryCommandIsSentWithGuidepupsCaptureOff(unittest.TestCase):
    def test_the_commands_of_each_walk(self):
        off = {"capture": False}
        for slug, got in json.loads(node(COMMANDS.replace("__WALKS__", json.dumps(WALKS))).splitlines()[-1]).items():
            with self.subTest(slug=slug):
                self.assertEqual(got["steps"], [["focus", None], ["quiet", None],
                                                *[["act" if r == "opened" else "next", off] for r in got["rows"]]])

    def test_the_spec_sends_no_command_of_its_own(self):
        with open(os.path.join(VO, "i14_scrolling_regions_vo.spec.js")) as f:
            self.assertNotIn("voiceOver.", re.sub(r"//.*", "", f.read()))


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
    path = os.path.join(folder, "i14_vo_walks.js")
    with open(path, "w") as f:
        f.write(text)
    return folder, path


@unittest.skipUnless(NODE, "needs node")
class TheTestsCatchABrokenWalk(unittest.TestCase):
    """Mutation checks on copies of the walks file: each break is one these
    tests catch."""

    def run_mutant(self, old, new, scenario):
        folder, path = mutated(old, new)
        try:
            return sweep({"slug": "good-sideways-cards", **scenario}, walks=path)
        finally:
            shutil.rmtree(folder)

    def test_holding_nothing_on_a_new_phrase_loses_it(self):
        got = self.run_mutant("keep(rowRecord(browser, slug, row, sofar, '', verdict), verdict);", "",
                              {"phrases": {"elm": ["Back button"]},
                               "observe": {"row": "elm", "kind": "phrase", "what": "Back button"}})
        self.assertNotEqual(got["missing"], [])

    def test_not_holding_after_a_reading_loses_it(self):
        got = self.run_mutant("    seen[name] = await observe[name](row);\n    hold(false);",
                              "    seen[name] = await observe[name](row);",
                              {"seen": {"elm": {"focus": "nowhere"}},
                               "observe": {"row": "elm", "kind": "reading", "what": "focus"}})
        self.assertNotEqual(got["missing"], [])

    def test_ignoring_late_speech_lets_it_pass(self):
        got = self.run_mutant("const late = read && read !== last ? [read] : [];", "const late = [];",
                              {"late": {"elm": "Changes: 0"}, "observe": {"kind": "late", "what": "Changes: 0"}})
        self.assertIsNone(got["firstWrong"])

    def test_reading_only_after_the_command_loses_what_it_said(self):
        got = self.run_mutant("  const out = [];\n  let last = before;\n  try {", "  await acting;\n  const out = [];\n  let last = before;\n  try {",
                              {"during": {"elm": "Elm button"}, "phrases": {"elm": []}, "once": True,
                               "observe": {"row": None, "kind": "none"}})
        self.assertIsNone(got["firstWrong"])
        # A command that speaks twice while it runs, in real time.
        code = """
import * as w from __WALKS__;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
let current = 'before';
const action = async () => { await pause(60); current = 'first'; await pause(120); current = 'second'; await pause(60); };
const got = await w.capture({ action, before: 'before', ms: 100, readPhrase: async () => current, wait: () => pause(10) });
console.log(JSON.stringify(got.phrases));
"""
        folder, path = mutated("  const out = [];\n  let last = before;\n  try {", "  await acting;\n  const out = [];\n  let last = before;\n  try {")
        try:
            self.assertEqual(json.loads(node(code.replace("__WALKS__", json.dumps(path)))), ["second"])
        finally:
            shutil.rmtree(folder)
        self.assertEqual(json.loads(node(code.replace("__WALKS__", json.dumps(WALKS)))), ["first", "second"])

    def test_a_record_held_wrong_survives_a_finish_that_would_weaken_it(self):
        got = self.run_mutant("const final = verdict.verdict === 'wrong' ? verdict : (lateFault(slug, row, late) ?? verdict);",
                              "const final = late.length ? { verdict: 'incomplete', reason: 'late' } : verdict;",
                              {"phrases": {"elm": []}, "late": {"elm": NOTE}, "once": True,
                               "observe": {"row": None, "kind": "none"}})
        line = next(l for l in got["full"] if "good-sideways-cards-elm [verdict" in l and "[attempt 1]" in l)
        # finishRow judges the finished capture first; were that lost, the
        # record held wrong at the capture's end is still the one printed.
        self.assertIn("[verdict wrong]", line)

    def test_not_judging_the_order_after_a_notification_lets_a_repeat_pass(self):
        folder, path = mutated("if (!lists.some((l) => isWithin(clean, l)))", "if (false)")
        try:
            self.assertEqual(judge("good-sideways-cards", "elm", [MIXED, "Elm button", "Elm button"], walks=path),
                             "incomplete-notification")
        finally:
            shutil.rmtree(folder)

    def test_a_judge_that_ignores_missing_speech_lets_a_silent_row_pass(self):
        folder, path = mutated("a.length === b.length && a.every((x, i) => x === b[i]);\n",
                               "a.every((x, i) => !(i in b) || x === b[i]);\n")
        try:
            self.assertEqual(judge("good-sideways-cards", "elm", [], walks=path), "right")
        finally:
            shutil.rmtree(folder)
        self.assertEqual(judge("good-sideways-cards", "elm", []), "wrong")

    def test_a_judge_that_ignores_extra_speech_lets_it_pass(self):
        # Three checks refuse it, each enough alone: a phrase in none of the
        # row's lists, phrases out of a list's order, and phrases that start
        # none of them.
        folder, path = mutated("a.length <= b.length && a.every((x, i) => x === b[i]);\n",
                               "a.every((x, i) => !(i in b) || x === b[i]);\n",
                               ("clean.find((p) => !lists.some((l) => l.includes(p)))", "undefined"),
                               ("if (!lists.some((l) => isWithin(clean, l)))", "if (false)"))
        try:
            self.assertEqual(judge_so_far("good-sideways-cards", "elm", ["Elm button", "group"], walks=path),
                             "incomplete")
        finally:
            shutil.rmtree(folder)
        self.assertEqual(judge_so_far("good-sideways-cards", "elm", ["Elm button", "group"]), "wrong")


if __name__ == "__main__":
    unittest.main()
