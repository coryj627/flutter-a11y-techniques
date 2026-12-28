"""I13's web VoiceOver walk, run with node under a stand-in clock, with every
attempt kept and read by tool/voiceover_web.py.

The real walk (`walk` in web_tests/vo/i13_vo_walks.js) runs with VoiceOver
and the page as calls that take time, may be slow and may fail (STAND_IN in
tool/test_vo_listener.py), through keepAttempts under a stand-in for
Playwright's `test`, then a passing retry. What was once observed to be
wrong must fail the run, whatever fails or is said after it; a walk with
nothing wrong that is stopped is incomplete, and the retry rescues it. No
process is started for the tool, as in
tool/test_voiceover_web_attempt_records.py, whose helpers are used. That the
listener loses no phrase is tested in tool/test_vo_listener.py."""
import json
import os
import re
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_vo_listener import STAND_IN  # noqa: E402
from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.environ.get("I13_VO_WALKS", os.path.join(VO, "i13_vo_walks.js"))
SPEECH_END = os.path.join(VO, "speech_end.js")
NOTIFICATION = "Claude, Done, ZEBRA group To open the notifications menu, press Control-Option-N."
STRAY = "Back button"
_BUTTON_HINT = "You are currently on a button, inside of web content. To click this button, press Control-Option-Space."
_RADIO_HINT = ("You are currently on a radio button, 1 of 4. To select this option, press Control-Option-Space. "
               "Press Control-Option-Command-Slash to bring up the more content menu.")
_LIST_KEYS = "To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow"
_TEXT_HINT = "You are currently on a selectable text, inside of web content. To exit this web area, press Control-Option-Shift-Up Arrow."
_CHOSEN_HINT = "You are currently on a selected radio button, 1 of 4."
HINTS = [_BUTTON_HINT, _RADIO_HINT, _CHOSEN_HINT, _LIST_KEYS, f"{_LIST_KEYS}.",
         f"You are currently on a list, inside of web content. {_LIST_KEYS}."]

_TRAILS = ["Lake loop", "Mill path", "Fern walk", "Ridge way"]
_RADIO = ["Lake loop selected radio button, 1 of 4 Trail to move radio group", _RADIO_HINT]
_DOWN = ["Move Lake loop down button", _BUTTON_HINT]

# A right reading of every row of every example. In a walk one phrase is
# said after each move.
RIGHT = {
    **{slug: {"radio": _RADIO, "button": _DOWN, "step": ["Lake loop is now 2 of 4", _BUTTON_HINT]}
       for slug in ("good-material", "good-cupertino")},
    "good-widgets": {"radio": _RADIO, "button": ["Move Lake loop to Saturday button", _BUTTON_HINT],
                     "step": ["Lake loop is now in Saturday", _BUTTON_HINT]},
    "bad-actions-only": {"walk": [
        "heading level 1 Reorderable list as it comes", "heading level 2 Example", *_TRAILS, "Nothing moved yet"]},
    "bad-drag-only": {"walk": [
        "heading level 1 Two lists with a drag handle and nothing else", "heading level 3 Ideas", *_TRAILS[:3],
        "heading level 3 Saturday", _TRAILS[3], "Nothing moved yet"]},
    "bad-focus-lost": {
        "before": ["Move Lake loop down button Lake loop group", "Move Lake loop down", _BUTTON_HINT],
        "button": ["Move Fern walk up button Fern walk group", "Move Fern walk up", _BUTTON_HINT],
        "step": ["Fern walk is now 2 of 4", "Move Lake loop down", _BUTTON_HINT]},
}
# The walks with every phrase their pages can say, as recorded.
LONGEST = {
    "bad-actions-only": {"walk": [
        "heading level 1 Reorderable list as it comes",
        "Bad example for Drag and drop alternatives. Material.",
        "Defect: Someone who cannot drag finds no button and no key that moves a trail. On Android and iOS a screen "
        "reader is offered the list's own actions; on the web nothing is, so there this is the same as the two lists "
        "with a drag handle and nothing else.",
        "heading level 2 Example",
        "Put the trails in the order you will walk them. On a phone, hold a trail and then drag it; on a computer, "
        "drag it by its handle.", *_TRAILS, "Nothing moved yet"]},
    "bad-drag-only": {"walk": [
        "heading level 1 Two lists with a drag handle and nothing else",
        "Bad example for Drag and drop alternatives. Widgets layer.",
        "Defect: Nobody can move a trail to the other list without dragging it: there is no button, no key, and nothing "
        "for a screen reader. On the web the reorderable list as it comes is the same.",
        "heading level 2 Example", "Plan your Saturday. Drag a trail to the other list by its handle.",
        "heading level 3 Ideas", *_TRAILS[:3], "heading level 3 Saturday", _TRAILS[3], "Nothing moved yet"]},
}
with open(os.path.join(VO, "i13_vo_walks.js")) as _walks:
    TIME_LIMIT = int(re.search(r"^export const TIME_LIMIT = (\d+) \* 60 \* 1000;$", _walks.read(), re.M)[1]) * 60_000
    _walks.seek(0)
    MOST_MOVES = int(re.search(r"^const MOVES = \{ most: (\d+),", _walks.read(), re.M)[1])
ROWS = [(slug, key) for slug, rows in RIGHT.items() for key in rows]

# One scenario: `says`, the rows whose reading is not RIGHT's; `after`, ms
# from the command to the first phrase, and `gap` between two; `late`, by
# row, a phrase said 300 ms after its listening has ended; `state`, what
# differs in the page after the step. `mode` "sweep" runs it once more for
# each call, failing; "moments" says `phrase` at every moment, with every
# command and reading of the page in turn slow and failing.
RUNNER = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
import { speechEnd } from __SPEECH_END__;
__STAND_IN__
const sc = __SCENARIO__;
const { slug } = sc;
const keys = Object.keys(w.ROWS[slug]);
const MS = { step: 5000, walk: 1200 };
const isAction = (c) => ['focus', 'activate', 'next'].includes(c.name); // the rows' own: not the click, nor Back's focus
async function run(more = {}, retry = 0, says = { ...sc.right, ...sc.says }, late = sc.late ?? {}) {
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null;
  const log = keepAttempts({ afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) }, w.abortedRecord)('chromium', slug);
  const vo = standIn({ fail: sc.fail ?? null, error: 'Target page, context or browser has been closed', ...more });
  // The last call before something wrong was first held or printed.
  let firstWrong = null;
  for (const f of ['hold', 'print']) {
    const real = log[f];
    log[f] = (a, b) => {
      if (firstWrong === null && `${a}${b}`.includes('[verdict wrong]')) firstWrong = vo.calls.length - 1;
      real(a, b);
    };
  }
  let moved = -1;
  // The click and Back, before the first row, and each move of a walk have
  // their hint too: without one each wait lasts until its limit.
  const start = (name, words) => vo.call(name, async () => {
    [words, __TEXT_HINT__].forEach((p, i) => vo.say(p, (sc.after ?? 150) + i * (sc.gap ?? 900)));
  }, 100);
  const back = start('back', 'Back button');
  const command = (name, keyOf) => vo.call(name, async (arg) => {
    const key = keyOf(arg);
    // In a walk null is a move that says nothing new, and '' an empty phrase and no hint.
    const phrases = (key === 'walk' ? says.walk.slice(++moved, moved + 1) : says[key]).filter((p) => p !== null);
    phrases.forEach((p, i) => vo.say(p, (sc.after ?? 150) + i * (sc.gap ?? 900)));
    const last = key !== 'walk' || moved === says.walk.length - 1;
    if (key === 'walk' && phrases[0]) vo.say(__TEXT_HINT__, (sc.after ?? 150) + (sc.gap ?? 900));
    if (late[key] !== undefined && last) vo.say(late[key], sc.lateAt ?? (MS[key] ?? 3000) + 300);
    if (sc.failsAfter === key && retry === 0) throw new Error('AppleScript failed');
  }, 100);
  let error = null; let results = null;
  try {
    results = await vo.run(w.walk({
      browser: 'chromium', slug, log, now: vo.now, end: speechEnd({ readPhrase: vo.readPhrase, now: vo.now }), wait: vo.wait,
      click: start('click', 'heading level 2 Example'),
      focus: (key) => (key === 'back' ? back() : command('focus', (k) => k)(key)), activate: command('activate', () => 'step'), next: command('next', () => 'walk'),
      readState: vo.call('readState', () => ({ arrived: true, ...w.ROWS[slug].step.state, ...(retry === 0 ? sc.state : {}) }), 30),
    }));
    if (Object.values(results).some(({ verdict }) => verdict !== 'right')) error = new Error('an expectation failed');
    else log.done();
  } catch (e) { error = e; }
  await hook({}, { status: error ? 'failed' : 'passed', error });
  console.log = log0;
  return { lines, firstWrong, error: error?.message ?? null, calls: vo.calls, end: vo.now() };
}
const good = (await run({ fail: null }, 1, sc.right, {})).lines;
const wrongIn = (got) => got.lines.some((l) => l.includes('[verdict wrong]'));
let out;
if (sc.mode === 'sweep') {
  const whole = await run();
  out = { whole: whole.lines, n: whole.calls.length, firstWrong: whole.firstWrong, bad: [], seenIn: 0 };
  for (let i = 0; i < whole.calls.length; i++) {
    const got = await run({ fail: i });
    if (got.error === null) out.bad.push([i, whole.calls[i].name, 'no error']);
    const began = got.calls.findIndex(isAction);
    const heard = sc.phrase !== undefined && began >= 0 && got.calls.some((c, k) => k > began && c.name === 'read' && !c.failed && c.gave === sc.phrase);
    if (heard) out.seenIn += 1;
    const must = heard || (whole.firstWrong !== null && i > whole.firstWrong);
    if (must && !wrongIn(got)) out.bad.push([i, whole.calls[i].name, 'not wrong', got.lines]);
    if (sc.phrase !== undefined && !heard && wrongIn(got)) out.bad.push([i, whole.calls[i].name, 'wrong, and nothing heard', got.lines]);
    if (whole.firstWrong === null && (wrongIn(got) || got.lines.length < 1)) out.bad.push([i, whole.calls[i].name, 'wrong', got.lines]);
    // The row that was still listened to is not whole, however right so far.
    const lastRow = got.lines.filter((l) => l.includes('[verdict ')).at(-1) ?? '';
    if (whole.firstWrong === null && lastRow.includes('[verdict right]')) out.bad.push([i, whole.calls[i].name, 'right, and not at its end', got.lines]);
    if (i === whole.firstWrong + 1 || (whole.firstWrong === null && i === whole.calls.length - 1)) out.stopped = got.lines;
  }
} else if (sc.mode === 'moments') {
  // One wait and two reads take 700 ms; a phrase stands for as long.
  const time = { pollMs: 500, readMs: 100, looks: 'turns' };
  const ways = [{}];
  (await run(time)).calls.forEach((c, n) => {
    if (c.name !== 'read' && c.name !== 'wait') ways.push({ fail: n }, { slow: { call: n, ms: 4000 } });
  });
  out = { ran: 0, ways: ways.length, rows: {}, bad: [] };
  for (const way of ways) {
    for (let at = 0, end = 0; at <= end; at += sc.every) {
      const insert = { at, phrase: sc.phrase, stands: 700 };
      const got = await run({ ...time, ...way, insert });
      end = got.end;
      out.ran += 1;
      const n = rowOf(got.calls, isAction, insert);
      const want = n === null || n < 0 ? null : keys[Math.min(n, keys.length - 1)];
      const say = (what) => out.bad.push([what, way, at, got.lines]);
      const holding = got.lines.filter((l) => l.includes(sc.phrase)).map((l) => l.split(' [verdict ')[0].split('-').at(-1));
      if (holding.join() !== (want ?? '')) say(`in ${holding}, not ${want}`);
      if (wrongIn(got) !== (want !== null)) say(want ? 'not wrong' : 'wrong, and not heard');
      // From the first action until the last row has been listened to.
      const last = got.calls.filter((c) => c.name !== 'read' && c.name !== 'wait').at(-1);
      if (n === null && at <= last.ended) say('no read heard it');
      if (want) out.rows[want] = (out.rows[want] ?? 0) + 1;
    }
  }
} else {
  const got = await run();
  const end = got.calls.findIndex((c) => c.name === 'read' && c.gave === 'Nothing moved yet');
  out = { whole: got.lines, error: got.error, calls: got.calls.map((c) => c.name),
    pastTheEnd: end < 0 ? null : got.calls.slice(end).filter((c) => c.name === 'next').length };
}
process.stdout.write(JSON.stringify({ ...out, bad: out.bad?.slice(0, 3), nBad: out.bad?.length, good }));
"""


def node(code):
    """The script goes in on stdin: Linux refuses an argument of 128 KiB."""
    run = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True)
    if run.returncode:
        raise AssertionError(run.stderr[-3000:])
    return json.loads(run.stdout)


def walk(slug, **scenario):
    return node(RUNNER.replace("__WALKS__", json.dumps(WALKS))
                .replace("__ATTEMPTS__", json.dumps(os.path.join(VO, "vo_attempts.js")))
                .replace("__SPEECH_END__", json.dumps(SPEECH_END)).replace("__TEXT_HINT__", json.dumps(_TEXT_HINT))
                .replace("__STAND_IN__", STAND_IN)
                .replace("__SCENARIO__", json.dumps({"slug": slug, "right": RIGHT[slug], **scenario})))


def with_retry(slug, lines, good):
    """The transcript and exit code of `lines`, a first attempt, and a right second."""
    return generate("I13", lines + good, returncode=0, failed=[slug])


def verdicts(lines):
    return {l.split(" [verdict ")[0].rsplit("-", 1)[1]: l.split(" [verdict ")[1].split("]")[0]
            for l in lines if " [verdict " in l}


# The real walk under a VoiceOver that takes a stop's words back at once when
# the command came before it had given the hint of the stop before: a
# stand-in for what was recorded, not a claim about how VoiceOver works. A
# stop's words come `after` ms after its command, 60 ms a character, and its
# hint `HINT_MS` after the last. `skip`: the wait that is left out, by its
# number from 0, or "all". `early`: the commands sent before that hint.
DROPS = r"""
import * as w from __WALKS__;
import { limitFor, speechEnd } from __SPEECH_END__;
__STAND_IN__
const HINT_MS = 1600;
const TEXT = __TEXT_HINT__;
async function run({ slug, right, after = 2600, skip = null, hints = true, silent = {} }) {
  const vo = standIn();
  const early = []; const sent = []; const waits = []; const notes = [];
  let pending = []; let until = 0; let waited = 0; let moved = -1; let noted = false;
  const said = () => pending.filter((p) => p.at <= vo.now()).at(-1)?.phrase ?? 'before';
  const command = (name, phrasesOf) => vo.call(name, async (key) => {
    const phrases = phrasesOf(key); const t = vo.now(); const id = [name, key].filter(Boolean).join(' ');
    sent.push({ id, waited, noted }); waited = 0;
    const words = phrases.filter((p) => !p.startsWith('You are currently')); const hint = phrases.find((p) => p.startsWith('You are currently'));
    const dropped = t < until;
    if (dropped) early.push(id);
    pending = pending.filter((p) => p.at <= t);
    let at = t + (dropped ? 20 : after);
    for (const p of words) {
      pending.push({ at, phrase: p });
      if (dropped) { pending.push({ at: at + 15, phrase: '' }); break; }
      at += 60 * p.length;
    }
    until = 0;
    if (hint && hints) { until = at + HINT_MS; pending.push({ at: until, phrase: hint }); }
  });
  const real = speechEnd({ readPhrase: vo.call('read', said), now: vo.now, note: (n) => { notes.push(n); } });
  // `noted`: whether a command goes through end.command, as speech_end.js needs.
  const through = (send) => real.command(async (...args) => { noted = true; try { return await send(...args); } finally { noted = false; } });
  const end = { ...real, command: through, finished: async (step) => {
    const n = waits.push(vo.now()) - 1;
    if (skip === 'all' || skip === n) return false;
    const got = await real.finished(step); waited += 1; return got;
  } };
  const lines = [];
  const focus = command('focus', (key) => (key === 'back' ? ['Back button', TEXT] : right[key]));
  const results = await vo.run(w.walk({
    browser: 'chromium', slug, log: { hold: () => {}, print: (l) => lines.push(l) }, now: vo.now, wait: vo.wait, end, focus,
    click: command('click', () => ['heading level 2 Example, and a long name after it for a long wait', TEXT]),
    activate: command('activate', () => right.step),
    // `silent`: how many moves say nothing after the phrase of that number.
    next: command('next', () => {
      const at = String(moved);
      if (silent[at] > 0) { silent[at] -= 1; return []; }
      return [...right.walk.slice(++moved, moved + 1), TEXT];
    }),
    readState: vo.call('readState', () => ({ arrived: true, ...w.ROWS[slug].step.state }), 30),
  }));
  return { verdicts: Object.fromEntries(Object.entries(results).map(([k, v]) => [k, v.verdict])), early, sent, waits: waits.length, notes, end: vo.now(), lines };
}
const out = [];
for (const sc of __SCENARIOS__) out.push(await run(sc));
console.log(JSON.stringify(out));
"""


def drops(slug, *scenarios, right=None):
    return node(DROPS.replace("__WALKS__", json.dumps(WALKS)).replace("__SPEECH_END__", json.dumps(SPEECH_END))
                .replace("__STAND_IN__", STAND_IN).replace("__TEXT_HINT__", json.dumps(_TEXT_HINT))
                .replace("__SCENARIOS__", json.dumps([{"slug": slug, "right": right or RIGHT[slug], **s} for s in scenarios])))


@unittest.skipUnless(NODE, "needs node")
class I13Waits(unittest.TestCase):
    """The wait before each command but the click (web_tests/vo/speech_end.js)."""

    def commands(self, slug):
        first = ["click"]
        if "walk" in RIGHT[slug]:
            return first + ["focus back"] + ["next"] * len(RIGHT[slug]["walk"])
        return first + [f"focus {key}" for key in RIGHT[slug] if key != "step"] + ["activate"]

    def test_every_command_is_sent_after_its_wait_and_no_words_are_lost(self):
        for slug in RIGHT:
            with self.subTest(slug=slug):
                [got] = drops(slug, {})
                self.assertEqual([s["id"] for s in got["sent"]], self.commands(slug))
                self.assertEqual([s["waited"] > 0 for s in got["sent"]], [False] + [True] * (len(got["sent"]) - 1))
                self.assertEqual({s["noted"] for s in got["sent"]}, {True})
                self.assertEqual(got["early"], [])
                self.assertEqual(got["notes"], [])
                self.assertEqual(set(got["verdicts"].values()), {"right"}, got["lines"])

    def test_without_the_waits_words_are_lost(self):
        for slug in RIGHT:
            with self.subTest(slug=slug):
                [got] = drops(slug, {"skip": "all"})
                self.assertNotEqual(got["early"], [])
                self.assertNotEqual(set(got["verdicts"].values()), {"right"}, got["lines"])

    def test_each_wait_left_out_is_caught(self):
        for slug in RIGHT:
            names = self.commands(slug)
            caught = drops(slug, *[{"skip": n} for n in range(len(names) - 1)])
            for n, got in enumerate(caught):
                with self.subTest(slug=slug, wait=n, before=names[n + 1]):
                    # Its command, and no other, was sent without a wait and too early.
                    self.assertEqual([i for i, s in enumerate(got["sent"]) if not s["waited"]], [0, n + 1])
                    self.assertEqual(got["early"][:1], [names[n + 1]])

    def test_no_hint_at_all_ends_each_wait_at_its_limit_and_the_walk_in_time(self):
        for slug in RIGHT:
            with self.subTest(slug=slug):
                [got] = drops(slug, {"hints": False}, right=LONGEST.get(slug))
                # One after each command, the last too. A walk's end is first
                # heard in the wait for one more move, which is then not made.
                self.assertEqual(len(got["notes"]), len(got["sent"]) + ("walk" in RIGHT[slug]))
                self.assertEqual(set(got["verdicts"].values()), {"right"}, got["lines"])
                self.assertLess(got["end"], TIME_LIMIT - 60_000)

    def test_a_walk_ends_after_three_moves_in_a_row_with_nothing_heard(self):
        reason = "nothing was heard on 3 moves in a row"
        for slug in LONGEST:
            texts = LONGEST[slug]["walk"]
            for at in range(-1, len(texts) - 1):  # before the first, and after each but the last
                with self.subTest(slug=slug, after=at):
                    two, three, more, no_hints = drops(
                        slug, {"silent": {at: 2}}, {"silent": {at: 3}}, {"silent": {at: 99}}, {"silent": {at: 99}, "hints": False},
                        right=LONGEST[slug])
                    self.assertEqual(two["verdicts"], {"walk": "right"}, two["lines"])
                    self.assertEqual([s["id"] for s in two["sent"]].count("next"), len(texts) + 2)
                    for got in (three, more, no_hints):
                        self.assertEqual(got["verdicts"], {"walk": "incomplete"}, got["lines"])
                        self.assertIn(f"(incomplete: {reason})", got["lines"][-1])
                        self.assertEqual([s["id"] for s in got["sent"]].count("next"), at + 1 + 3)
                        self.assertLess(got["end"], TIME_LIMIT - 60_000)

    def test_silent_moves_that_are_not_in_a_row_do_not_end_it(self):
        for slug in LONGEST:
            [got] = drops(slug, {"silent": {0: 2, 1: 2, 5: 1}}, right=LONGEST[slug])
            self.assertEqual(got["verdicts"], {"walk": "right"}, got["lines"])

    def test_speech_after_the_last_move_that_is_allowed_is_the_captures(self):
        # Every phrase is heard, and the status after the last move's 1.2 s, or
        # within them.
        for slug, silent in (("bad-drag-only", {0: 2, 1: 2, 5: 2}), ("bad-actions-only", {0: 2, 1: 2, 4: 2, 6: 2})):
            texts = LONGEST[slug]["walk"]
            self.assertEqual(len(texts) + sum(silent.values()), MOST_MOVES)
            for more in ({}, {"after": 300}, {"after": 2900}, {"hints": False}):
                with self.subTest(slug=slug, **more):
                    [got] = drops(slug, {"silent": silent, **more}, right=LONGEST[slug])
                    self.assertEqual(got["verdicts"], {"walk": "right"}, got["lines"])
                    self.assertEqual([s["id"] for s in got["sent"]].count("next"), MOST_MOVES)
                    # Its hint may come after the end.
                    self.assertIn("Nothing moved yet", got["lines"][-1].split("later: ")[0])
                    self.assertLess(got["end"], TIME_LIMIT - 60_000)

    def test_a_walk_that_uses_up_its_moves_before_the_end_is_incomplete(self):
        reason = f"the end was not reached in {MOST_MOVES} moves"
        spread = {"bad-drag-only": {0: 2, 1: 2, 5: 2}, "bad-actions-only": {0: 2, 1: 2, 4: 2, 6: 2}}
        for slug, silent in spread.items():
            texts = LONGEST[slug]["walk"]
            for hints in (True, False):
                with self.subTest(slug=slug, hints=hints):
                    # One silent move more: the status would be the nineteenth's.
                    [got] = drops(slug, {"silent": {**silent, 3: 1}, "hints": hints}, right=LONGEST[slug])
                    self.assertEqual(got["verdicts"], {"walk": "incomplete"}, got["lines"])
                    self.assertIn(f"(incomplete: {reason})", got["lines"][-1])
                    self.assertEqual([s["id"] for s in got["sent"]].count("next"), MOST_MOVES)
                    self.assertLess(got["end"], TIME_LIMIT - 60_000)
            with self.subTest(slug=slug, wrong=True):
                stray = [*texts[:3], "Move Lake loop down button", *texts[3:]]
                [got] = drops(slug, {"silent": silent}, right={"walk": stray})
                self.assertEqual([s["id"] for s in got["sent"]].count("next"), MOST_MOVES)
                self.assertEqual(got["verdicts"], {"walk": "wrong"}, got["lines"])

    def test_a_walk_that_ends_so_is_still_wrong_for_what_was_wrong(self):
        texts = LONGEST["bad-actions-only"]["walk"]
        stray = [*texts[:6], "Move Lake loop down button", *texts[6:]]
        [got] = drops("bad-actions-only", {"silent": {6: 3}}, right={"walk": stray})
        self.assertEqual(got["verdicts"], {"walk": "wrong"}, got["lines"])

    def test_the_time_limit_covers_the_longest_walk(self):
        # Every text with no hint, and the silent moves that cost most: three
        # after the longest text, which end the walk, or two after each of the
        # longest until no move is left. Then the rows' own listening, the two
        # seconds it listens on, 10 at most, what the click and Back may take,
        # and a minute for VoiceOver's start.
        for slug, rows in LONGEST.items():
            walked = rows["walk"]
            longest = sorted(walked[:-1], key=len, reverse=True)
            spread = [text for text in longest for _ in range(2)][:MOST_MOVES - len(walked)]
            for silent in (3 * longest[:1], spread):
                texts = ["heading level 2 Example", "Back button", *walked, *silent]
                [waits] = node(f"import * as s from {json.dumps(SPEECH_END)};\nconsole.log(JSON.stringify([s.longestWait({json.dumps(texts)})]));")
                with self.subTest(slug=slug, silent=len(silent)):
                    self.assertLess(waits + 1200 * (len(texts) - 1) + 10_000 + 25_000 + 60_000, TIME_LIMIT)


@unittest.skipUnless(NODE, "needs node")
class I13Walk(unittest.TestCase):
    def fails(self, slug, lines, good):
        text, status = with_retry(slug, lines, good)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        return text

    def is_rescued(self, slug, lines, good):
        text, status = with_retry(slug, lines, good)
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)

    def test_the_table_has_every_row(self):
        got = node(f"import {{ ROWS }} from {json.dumps(WALKS)};"
                   "process.stdout.write(JSON.stringify(Object.entries(ROWS).flatMap(([s, r]) => Object.keys(r).map((k) => [s, k]))));")
        self.assertEqual(sorted(map(tuple, got)), sorted(ROWS))

    def test_right_however_late_the_speech_and_the_hints(self):
        for slug, rows in RIGHT.items():
            for after, gap in ((0, 60), (150, 900), (700, 200), (1100, 1100)):
                with self.subTest(slug=slug, after=after, gap=gap):
                    got = walk(slug, after=after, gap=gap)
                    self.assertIsNone(got["error"], got["whole"])
                    self.assertEqual(verdicts(got["whole"]), {key: "right" for key in rows})
                    self.assertEqual([k for k in got["calls"] if k == "next"],
                                     ["next"] * len(rows.get("walk", [])))

    def test_no_move_once_the_end_was_heard_between_two_moves(self):
        # A move is listened to for 1200 ms; the end may be said round its close.
        for slug in ("bad-actions-only", "bad-drag-only"):
            for after in range(1000, 2400, 50):
                with self.subTest(slug=slug, after=after):
                    got = walk(slug, after=after)
                    self.assertEqual(got["pastTheEnd"], 0, got["calls"])

    def test_a_trail_passed_over_fails_the_run_wherever_the_walk_is_stopped(self):
        # `phrase`: once "Fern walk" was read, whatever fails, it is wrong.
        for slug in ("bad-actions-only", "bad-drag-only"):
            with self.subTest(slug=slug):
                got = walk(slug, mode="sweep", says={"walk": [p for p in RIGHT[slug]["walk"] if p != "Mill path"]}, phrase="Fern walk")
                self.assertEqual(verdicts(got["whole"])["walk"], "wrong")
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.assertGreater(got["seenIn"], 100)
                self.fails(slug, got["stopped"], got["good"])

    def test_a_notification_excuses_only_what_it_can_have_replaced(self):
        for slug in ("bad-actions-only", "bad-drag-only"):
            right = RIGHT[slug]["walk"]
            for before, rescued in ((right[0], False), ("Lake loop", False), ("Ridge way", False), ("Nothing moved yet", False),
                                    ("Fern walk", True)):
                with self.subTest(slug=slug, before=before):
                    said = [p for p in right if p != "Mill path"]
                    said.insert(said.index(before), NOTIFICATION)
                    got = walk(slug, says={"walk": said})
                    self.assertEqual(verdicts(got["whole"])["walk"], "incomplete-notification" if rescued else "wrong", got["whole"])
                    self.assertNotIn("ZEBRA", "\n".join(got["whole"]))
                    (self.is_rescued if rescued else self.fails)(slug, got["whole"], got["good"])

    def test_every_hint_is_no_speech_of_the_page(self):
        # First, as the hint of the row before; the row's own, late too.
        for hint in HINTS:
            with self.subTest(hint=hint):
                got = walk("good-material", says={"button": [hint, _DOWN[0], _BUTTON_HINT]}, late={"radio": _RADIO_HINT, "button": _BUTTON_HINT})
                self.assertIsNone(got["error"], got["whole"])

    def test_a_hint_with_another_role_after_the_rows_own_words(self):
        for slug, key in ROWS:
            hint = "You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow."
            for how in ({"says": {key: [*RIGHT[slug][key], hint]}}, {"late": {key: hint}}):
                # After the end of a walk it can only be late.
                if key == "walk" and "says" in how:
                    how = {"says": {key: [*RIGHT[slug][key][:-1], hint, RIGHT[slug][key][-1]]}}
                with self.subTest(row=f"{slug}-{key}", how=[*how]):
                    got = walk(slug, **how)
                    self.assertEqual(verdicts(got["whole"])[key], "wrong", got["whole"])
                    self.fails(slug, got["whole"], got["good"])

    def test_what_the_recordings_heard(self):
        # docs/evidence/probes/i13/web-voiceover-first-recording.md and
        # web-voiceover-second-recording.md, as heard.
        title = "Back Move buttons in the rows that move"
        down = ["Move Lake loop down button Lake loop group", "Move Lake loop down"]
        for slug in ("good-material", "good-cupertino", "good-widgets"):
            with self.subTest(slug=slug):
                radio = {"radio": ["Lake loop selected radio button, 1 of 4 Trail to move radio group"]}
                got = walk(slug, says=radio, late={"radio": _CHOSEN_HINT})
                self.assertIsNone(got["error"], got["whole"])
                self.assertIn(f"later: {_CHOSEN_HINT}", got["whole"][0])
        for step in (["Back", _BUTTON_HINT], [title, down[0], "Back", down[1], _BUTTON_HINT],
                     ["group", down[0], "Back", down[1], _BUTTON_HINT],
                     [down[0], "Fern walk is now 2 of 4", down[1], _BUTTON_HINT],
                     ["group", "Fern walk is now 2 of 4", down[1], _BUTTON_HINT],
                     ["Back and 1 more item and 1 more item group", "Fern walk is now 2 of 4", down[1], _BUTTON_HINT]):
            with self.subTest(step=step):
                got = walk("bad-focus-lost", says={"step": step})
                self.assertEqual(verdicts(got["whole"]), {
                    "before": "right", "button": "right",
                    "step": "right" if "Fern walk is now 2 of 4" in step else "incomplete"})
                if got["error"]:
                    self.is_rescued("bad-focus-lost", got["whole"], got["good"])

    def test_only_a_late_hint_is_incomplete_wherever_the_walk_is_stopped(self):
        # The second recording's good-material-radio.
        for slug, key in ROWS:
            if key == "walk":
                continue
            # Not the words of the row before's last hint: VoiceOver's last
            # phrase would be the same, and the listener could not tell.
            hint = _CHOSEN_HINT if key == "radio" else "You are currently on a button."
            with self.subTest(row=f"{slug}-{key}"):
                got = walk(slug, mode="sweep", says={key: []}, late={key: hint})
                self.assertEqual(verdicts(got["whole"])[key], "incomplete", got["whole"])
                self.assertIn(f"later: {hint}", "".join(got["whole"]))
                self.assertIsNone(got["firstWrong"])
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.is_rescued(slug, got["whole"], got["good"])

    def test_focus_that_stayed_fails_the_run_at_the_top_of_the_page_too(self):
        for more in ({"state": {"focus": "Move Fern walk up"}}, {"says": {"step": ["Back", "Move Fern walk up button Fern walk group"]}}):
            with self.subTest(more=more):
                got = walk("bad-focus-lost", **{"says": {"step": ["Back", _BUTTON_HINT]}, **more})
                self.assertEqual(verdicts(got["whole"])["step"], "wrong")
                self.fails("bad-focus-lost", got["whole"], got["good"])

    def test_a_false_hint_after_the_last_rows_listening_makes_the_walk_wrong(self):
        # The last words come late, and the hint after the two seconds that
        # the walk listens on, but before the limit made from those words.
        slider = "You are currently on a slider, inside of web content."
        for slug, rows in RIGHT.items():
            key = list(rows)[-1]
            said = [p for p in rows[key] if not p.startswith("You are currently")]
            hint = _TEXT_HINT if key == "walk" else "You are currently on a button."
            for late, verdict in ((slider, "wrong"), (hint, "right")):
                with self.subTest(slug=slug, late=late):
                    if key == "walk":
                        got = walk(slug, says={key: said}, late={key: late}, lateAt=3900, gap=99_000)
                    else:
                        got = walk(slug, says={key: said}, late={key: late}, lateAt=7450, after=2900)
                    self.assertIn(f"later: {late}", "".join(got["whole"]))
                    self.assertEqual(verdicts(got["whole"])[key], verdict, got["whole"])

    def test_the_record_shows_the_order_and_where_a_walk_began(self):
        self.assertIn("[Lake loop is now 2 of 4; order Mill path, Lake loop, Fern walk, Ridge way; focus on Move Lake loop down]",
                      walk("good-material")["whole"][2])
        self.assertIn("| from Back, which has DOM focus: heading level 1 ", walk("bad-actions-only")["whole"][0])

    def test_each_await_fails_after_a_wrong_phrase(self):
        for slug, key in ROWS:
            with self.subTest(row=f"{slug}-{key}"):
                # The top of the page may be read in bad-focus-lost's step, the pressed button may not.
                stray = "Move Fern walk up button" if (slug, key) == ("bad-focus-lost", "step") else STRAY
                got = walk(slug, mode="sweep", says={key: [stray, *RIGHT[slug][key]]}, phrase=stray)
                self.assertEqual(verdicts(got["whole"])[key], "wrong")
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.assertGreater(got["seenIn"], 10)
                self.assertIn(f"### `{slug}-{key}` (chromium)", retried(self.fails(slug, got["stopped"], got["good"])))

    def test_each_await_fails_in_a_walk_with_nothing_wrong(self):
        for slug in RIGHT:
            with self.subTest(slug=slug):
                got = walk(slug, mode="sweep")
                self.assertIsNone(got["firstWrong"])
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.is_rescued(slug, got["stopped"], got["good"])

    def test_each_await_fails_after_the_page_was_seen_to_be_wrong(self):
        order = "Lake loop, Mill path, Fern walk, Ridge way"
        for state in ({"focus": "outside"}, {"status": "Lake loop is now 3 of 4"}, {"order": order}):
            with self.subTest(state=state):
                got = walk("good-material", mode="sweep", state=state)
                self.assertEqual(verdicts(got["whole"]), {"radio": "right", "button": "right", "step": "wrong"})
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.fails("good-material", got["stopped"], got["good"])

    def test_a_wrong_phrase_at_every_moment(self):
        for slug in RIGHT:
            with self.subTest(slug=slug):
                # Far enough apart that what the phrase covers is still heard after it.
                got = walk(slug, mode="moments", phrase="ZEBRA button", every=230, gap=1500)
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.assertEqual(sorted(got["rows"]), sorted(RIGHT[slug]))
                self.assertGreater(got["ran"], 500)

    def test_a_command_that_fails_with_nothing_heard_is_no_silence(self):
        for slug, key in ROWS:
            with self.subTest(row=f"{slug}-{key}"):
                got = walk(slug, says={key: []}, failsAfter=key)
                self.assertEqual(verdicts(got["whole"])[key], "incomplete")
                self.assertIn("[aborted]", got["whole"][-1])
                self.is_rescued(slug, got["whole"], got["good"])

    def test_a_wrong_phrase_after_a_command_that_failed(self):
        got = walk("good-material", says={"step": [STRAY]}, failsAfter="step", after=2000)
        self.assertEqual(verdicts(got["whole"])["step"], "wrong")
        self.fails("good-material", got["whole"], got["good"])

    def test_nothing_heard_later_weakens_a_silent_row(self):
        for slug, key in ROWS:
            own = RIGHT[slug][key][0]
            for late in (None, NOTIFICATION, f"{own} {NOTIFICATION}", own):
                with self.subTest(row=f"{slug}-{key}", late=late):
                    # A walk's rows say nothing at all, or leave out a trail.
                    said = [p for p in RIGHT[slug][key] if p != "Mill path"] if key == "walk" else []
                    got = walk(slug, says={key: said}, late={} if late is None else {key: late})
                    lines = got["whole"]
                    # The button's hint was the last phrase before, and the
                    # same would be this row's: it cannot be told from silence.
                    equal = slug == "bad-focus-lost" and key != "before" and late in (None, NOTIFICATION)
                    self.assertEqual(verdicts(lines)[key], "incomplete" if equal else "wrong", lines)
                    self.assertEqual("later: " in "".join(lines), late is not None, lines)
                    self.assertNotIn("ZEBRA", "\n".join(lines))
                    (self.is_rescued if equal else self.fails)(slug, lines, got["good"])

    def test_a_silent_row_after_an_equal_hint_is_incomplete(self):
        for slug, key in (("bad-focus-lost", "button"), ("bad-focus-lost", "step")):
            before = list(RIGHT[slug])[list(RIGHT[slug]).index(key) - 1]
            words = [p for p in RIGHT[slug][before] if not p.startswith("You are currently")]
            for hint, verdict in ((_BUTTON_HINT, "incomplete"), ("You are currently on a group.", "incomplete"), (None, "wrong")):
                for silent in ([], [hint]) if hint else ([],):
                    with self.subTest(row=f"{slug}-{key}", hint=hint, silent=silent):
                        got = walk(slug, says={before: [*words, *([hint] if hint else [])], key: silent})
                        self.assertEqual(verdicts(got["whole"])[before], "right", got["whole"])
                        self.assertEqual(verdicts(got["whole"])[key], verdict, got["whole"])
        # An empty phrase was read, so the hint would have been heard again.
        got = walk("bad-focus-lost", says={"button": [""]})
        self.assertEqual(verdicts(got["whole"])["button"], "wrong", got["whole"])
        # A good step has no hint of its own, and the chosen radio button's is no button's.
        for slug in ("good-material", "good-cupertino", "good-widgets"):
            for key in ("button", "step"):
                with self.subTest(row=f"{slug}-{key}"):
                    got = walk(slug, says={"radio": [_RADIO[0], _CHOSEN_HINT], key: []})
                    self.assertEqual(verdicts(got["whole"])[key], "wrong", got["whole"])

    def test_a_button_heard_only_by_its_tooltip_and_its_hint_is_incomplete(self):
        slider = "You are currently on a slider, inside of web content."
        for key in ("before", "button"):
            tip = RIGHT["bad-focus-lost"][key][1]
            for says, late, verdict in (([tip, _BUTTON_HINT], None, "incomplete"), ([tip], _BUTTON_HINT, "incomplete"),
                                        ([tip], None, "wrong"), ([tip, slider], None, "wrong"), ([tip], slider, "wrong")):
                with self.subTest(key=key, says=says, late=late):
                    got = walk("bad-focus-lost", says={key: says}, late={} if late is None else {key: late})
                    self.assertEqual(verdicts(got["whole"])[key], verdict, got["whole"])
                    (self.is_rescued if verdict == "incomplete" else self.fails)("bad-focus-lost", got["whole"], got["good"])

    def test_a_trail_whose_move_gave_no_words_is_not_passed_over(self):
        # Its words lost, and its hint equal to the one before, or heard.
        for slug, hints in (("bad-actions-only", [None, "You are currently on a selectable text."]), ("bad-drag-only", [None])):
            for hint in hints:
                with self.subTest(slug=slug, hint=hint):
                    says = [hint if p == "Mill path" else p for p in RIGHT[slug]["walk"]]
                    got = walk(slug, says={"walk": says})
                    self.assertEqual(verdicts(got["whole"])["walk"], "incomplete", got["whole"])
                    self.assertIn("(a stop with no words heard)", got["whole"][0])
                    self.assertIn("words may be lost", got["whole"][0])
                    self.is_rescued(slug, got["whole"], got["good"])
        # Only there: a second trail that is not read is passed over, and so
        # is one after a stop whose own hint did not come.
        for say in ([None if p == "Mill path" else p for p in RIGHT["bad-actions-only"]["walk"] if p != "Ridge way"],):
            got = walk("bad-actions-only", says={"walk": say})
            self.assertEqual(verdicts(got["whole"])["walk"], "wrong", got["whole"])
        got = walk("bad-actions-only", says={"walk": ["" if p == "Mill path" else p for p in RIGHT["bad-actions-only"]["walk"]]})
        self.assertEqual(verdicts(got["whole"])["walk"], "wrong", got["whole"])

    def test_and_wherever_the_walk_is_stopped_after_it(self):
        for late in (NOTIFICATION, _DOWN[0]):
            with self.subTest(late=late):
                got = walk("good-material", mode="sweep", says={"button": []}, late={"button": late})
                self.assertIsNotNone(got["firstWrong"])
                self.assertEqual(got["nBad"], 0, got["bad"])

    def test_a_notification_is_never_written_down(self):
        for phrase in (NOTIFICATION, f"{_DOWN[0]} {NOTIFICATION}"):
            with self.subTest(phrase=phrase):
                got = walk("good-material", says={"button": [phrase, _DOWN[0]]})
                self.assertNotIn("ZEBRA", "\n".join(got["whole"]))
                self.assertIn("(a notification, left out)", got["whole"][1])


if __name__ == "__main__":
    unittest.main()
