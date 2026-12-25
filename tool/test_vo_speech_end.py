"""web_tests/vo/speech_end.js, the wait before each command of a web VoiceOver
walk until VoiceOver has finished with the stop before, run with node on the
stand-in clock of tool/test_vo_listener.py.

A made-up VoiceOver says each stop's words, 50 ms a character, and its help
1.6 s after them. It takes the words of a stop back at once when the command
came while it was still saying the stop before: a stand-in for what the probe
saw at I07's start, not a claim about how VoiceOver works. The same walk is
run with the fixed waits the walks had, and with this one, by the listener
(web_tests/vo/listener.js) and by a walk that reads for itself."""
import json
import os
import shutil
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_vo_listener import LISTENER, STAND_IN  # noqa: E402
from test_voiceover_web_attempt_records import NODE, VO  # noqa: E402

SPEECH_END = os.environ.get("VO_SPEECH_END", os.path.join(VO, "speech_end.js"))
HELP = "You are currently on a selectable text, inside of web content."
Q1 = "Q1, this year 20, last year 45 orders"
LONG = "Defect: " + "a long text of made-up words, " * 8 + "and its end."
WALK = ["Example heading level 2", Q1, "Q2, this year 35, last year 15 orders", LONG, "The end"]

# One run. `stops`: { words, help (default HELP; null for none), speaks (ms,
# default 50 a character), helpAfter (ms after that, default 1600), empty (ms
# after the command, a cleared phrase, the words not said again) }. `drops`:
# the words of a command sent while the stop before is being said stand 15 ms.
# `waits`: whether finished() comes before each command. `old`: no listener.
RUNNER = r"""
import { withListener } from __LISTENER__;
import * as s from __SPEECH_END__;
__STAND_IN__
async function run(sc) {
  const vo = standIn({ pollMs: 50, readMs: sc.readMs ?? 95, looks: sc.looks ?? 'end', fail: sc.fail ?? null, failAll: sc.failAll ?? null });
  const notes = []; const sent = []; const waited = []; const rows = sc.stops.map(() => ({ heard: [], late: [] }));
  let speaking = 0; let pending = [];
  // What a new stop cuts short is not said: `said` gives the last that still holds.
  const said = () => pending.filter((p) => p.at <= vo.now()).at(-1)?.phrase ?? 'before';
  const go = (i) => {
    const { words, help = __HELP__, speaks = 50 * words.length, helpAfter = 1600, empty } = sc.stops[i];
    const t = vo.now(); sent.push(t);
    const dropped = sc.drops && t < speaking;
    pending = pending.filter((p) => p.at <= t);
    pending.push({ at: t + 20, phrase: words });
    if (dropped) pending.push({ at: t + 35, phrase: '' });
    if (empty) pending.push({ at: t + empty, phrase: '' });
    if (help !== null) pending.push({ at: t + speaks + helpAfter, phrase: help });
    speaking = t + speaks;
  };
  const raw = vo.call('read', said, sc.readMs ?? 95);
  const end = s.speechEnd({ readPhrase: raw, now: vo.now, note: (n) => { notes.push(n); } });
  const wait = async (step) => { if (sc.waits) waited.push(await end.finished(step)); };
  const listen = sc.listen ?? 3000;
  let error = null;
  const walk = sc.old
    ? async () => {
      let last = null;
      for (let i = 0; i < sc.stops.length; i++) {
        const step = async () => {
          await vo.wait();
          const p = await end.readPhrase();
          if (p !== last && p !== '' && row >= 0) rows[row].heard.push(p);
          last = p;
        };
        let row = i - 1; // whose speech is heard
        if (i > 0) await wait(step);
        await end.command(async () => go(i))();
        row = i;
        const until = vo.now() + listen;
        while (vo.now() < until) await step();
      }
    }
    : () => withListener({ readPhrase: end.readPhrase, wait: vo.wait, now: vo.now }, async (ear) => {
      for (let i = 0; i < sc.stops.length; i++) {
        if (i > 0) await wait(() => ear.quiet(1, 1));
        await ear.row((p, late) => { rows[i][late ? 'late' : 'heard'].push(p); }, end.command(async () => go(i)), listen);
      }
    });
  try { await vo.run(walk()); } catch (e) { error = e.message; }
  return { rows, notes, sent, waited, error, end: vo.now(), reads: vo.calls.filter((c) => c.name === 'read').length };
}
const out = [];
for (const sc of __SCENARIOS__) out.push(await run(sc));
console.log(JSON.stringify(out));
"""


def node(code):
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True)
    if out.returncode:
        raise AssertionError(out.stderr[-3000:])
    return json.loads(out.stdout.splitlines()[-1])


def runs(scenarios):
    return node(RUNNER.replace("__LISTENER__", json.dumps(LISTENER)).replace("__SPEECH_END__", json.dumps(SPEECH_END))
                .replace("__STAND_IN__", STAND_IN).replace("__HELP__", json.dumps(HELP))
                .replace("__SCENARIOS__", json.dumps(scenarios)))


def stops(texts, **more):
    return [{"words": t, **more} for t in texts]


def lost(got, texts):
    """The stops whose words were not heard in their own row."""
    return [i for i, t in enumerate(texts) if t not in got["rows"][i]["heard"]]


@unittest.skipUnless(NODE, "needs node")
class SpeechEnd(unittest.TestCase):
    def one(self, **scenario):
        [got] = runs([{"waits": True, **scenario}])
        return got

    def test_a_voiceover_that_drops_words_loses_them_with_the_old_waits_and_not_with_this(self):
        texts = [Q1.replace("Q1", f"Q{n}") + ", and as many words again as that" for n in (1, 2, 3)] + [LONG, "The end"]
        for old in (False, True):
            for looks in ("start", "end"):
                with self.subTest(old=old, looks=looks):
                    before, after = runs([{"stops": stops(texts), "drops": True, "old": old, "looks": looks, "waits": w}
                                          for w in (False, True)])
                    # Every stop whose command came while the one before was said.
                    self.assertEqual(lost(before, texts), [1, 2, 3, 4])
                    self.assertEqual(before["rows"][-1]["heard"], [HELP])
                    self.assertEqual(lost(after, texts), [])
                    self.assertEqual(after["waited"], [True] * 4)
                    self.assertEqual(after["notes"], [])

    def test_words_of_three_and_a_half_seconds_and_help_a_second_later(self):
        got = self.one(stops=stops(WALK[:3], speaks=3500, helpAfter=1000))
        for a, b in zip(got["sent"], got["sent"][1:]):
            self.assertGreaterEqual(b - a, 4500)
            self.assertLess(b - a, 4500 + 400)
        self.assertEqual([r["late"] for r in got["rows"]], [[HELP], [HELP], []])

    def test_help_within_the_row_costs_no_more_than_a_read(self):
        without, with_ = runs([{"stops": stops(["One", "Two", "Three"], helpAfter=1000), "waits": w} for w in (False, True)])
        self.assertLessEqual(with_["end"] - without["end"], 2 * 2 * 145)

    def test_no_help_at_all_ends_at_the_limit_with_a_note_and_fails_nothing(self):
        got = self.one(stops=stops(WALK, help=None))
        self.assertIsNone(got["error"])
        self.assertEqual(got["waited"], [False] * 4)
        self.assertEqual(lost(got, WALK), [])
        self.assertEqual(len(got["notes"]), 4)
        for text, a, b, note in zip(WALK, got["sent"], got["sent"][1:], got["notes"]):
            limit = 3000 + 75 * len(text)
            self.assertGreaterEqual(b - a, limit)
            self.assertLess(b - a, limit + 500)
            self.assertRegex(note, rf"^no help \d+ ms after the command, the last words {len(text)} characters$")

    def test_a_long_text_is_waited_out(self):
        self.assertGreater(len(LONG), 240)
        for per_letter in (37, 51, 70):
            got = self.one(stops=[{"words": LONG, "speaks": per_letter * len(LONG)}, {"words": "The end"}], drops=True)
            self.assertEqual((got["waited"], lost(got, [LONG, "The end"])), ([True], []), per_letter)

    def test_help_at_the_moment_of_the_limit(self):
        # Over a whole read and wait either way: before it the wait is ended by
        # the help, after it by the limit, and the walk is right in both.
        limit = 3000 + 75 * len(Q1)
        got = runs([{"stops": stops(WALK[1:3], speaks=limit + d, helpAfter=0), "waits": True} for d in range(-300, 500, 20)])
        ended = [g["waited"][0] for g in got]
        self.assertIn(True, ended)
        self.assertIn(False, ended)
        self.assertEqual(ended, sorted(ended, reverse=True))
        for g in got:
            self.assertIsNone(g["error"])
            self.assertEqual(lost(g, WALK[1:3]), [])
            self.assertEqual(len(g["notes"]), g["waited"].count(False))

    def test_help_that_comes_after_the_limit_is_not_the_next_stops(self):
        # It is first in the next row; that row's own help is waited for.
        limit = 3000 + 75 * len(Q1)
        got = node(self.by_hand("""
said = 'Q1'; await step(); const first = await end.finished(step);
await end.command(() => { said = HELP; })(); await step();
said = 'Q2'; await step(); said = HELP; later = clock + 900; hide = true;
const second = await end.finished(step);
out = [first, second, clock >= later];"""))
        self.assertEqual(got, [False, True, True], limit)

    @staticmethod
    def by_hand(body):
        """speech_end.js alone: `said` is the last phrase, or '' with `hide` until `later`; a step is 100 ms."""
        return (f"import * as s from {json.dumps(SPEECH_END)};\nconst HELP = {json.dumps(HELP)};\n"
                "let clock = 0; let said = 'before'; let later = 0; let hide = false; let out; let fails = 0; const notes = [];\n"
                "const end = s.speechEnd({ now: () => clock, note: (n) => { notes.push(n); }, readPhrase: async () => {\n"
                "  if (fails > 0) { fails -= 1; throw new Error('a read failed'); }\n"
                "  return hide && clock < later ? '' : said; } });\n"
                "const step = async () => { clock += 100; await end.readPhrase().catch(() => {}); };\n"
                "await step(); await end.command(() => {})();\n" + body + "\nconsole.log(JSON.stringify(out));")

    def test_an_empty_read_in_the_middle_of_a_phrase_does_not_end_the_wait(self):
        texts = [LONG, Q1, "The end"]
        for empty in (200, 2000, 3100):
            got = self.one(stops=stops(texts, empty=empty), drops=True)
            self.assertEqual((got["waited"], lost(got, texts)), ([True, True], []), empty)

    def test_a_read_that_fails_is_thrown_as_it_is_and_does_not_end_the_wait(self):
        got = node(self.by_hand("""
said = 'Q1'; await step(); fails = 3;
const failed = await end.readPhrase().then(() => null, (e) => e.message);
const at = clock; setTimeout(() => {}, 0); said = 'Q1';
let n = 0; const done = await end.finished(async () => { if (++n === 10) said = HELP; await step(); });
out = [failed, done, n];"""))
        self.assertEqual(got, ["a read failed", True, 10])
        # With the listener: a failed read anywhere fails the walk as it did, and
        # nothing hangs, also when every read fails and it gives up.
        full = self.one(stops=stops(WALK[:3]))
        got = runs([{"stops": stops(WALK[:3]), "waits": True, "fail": n} for n in range(0, 2 * full["reads"], 3)]
                   + [{"stops": stops(WALK[:3]), "waits": True, "failAll": "read"}])
        self.assertEqual({g["error"] for g in got} - {None}, {"read failed", "wait failed"})
        self.assertEqual(got[-1]["error"], "read failed")

    def test_nothing_said_is_waited_for_three_seconds_and_old_help_does_not_count(self):
        got = node(self.by_hand("""
const quiet = await end.finished(step); const at = clock;
await end.command(() => { said = HELP; })();
const old = await end.finished(step);
out = [quiet, at, old, clock - at, notes];"""))
        self.assertEqual(got, [False, 3100, False, 3000, ["no help 3000 ms after the command, no words"] * 2])

    def test_words_and_help_in_one_phrase_end_the_wait(self):
        got = node(self.by_hand("said = `Q1. ${HELP}`; await step(); const at = clock; out = [await end.finished(step), clock - at];"))
        self.assertEqual(got, [True, 0])

    def test_words_after_the_help_are_waited_out_too(self):
        got = node(self.by_hand("""
said = 'Q1'; await step(); said = HELP; await step(); said = 'Changes: 1'; await step();
const at = clock; const done = await end.finished(step); out = [done, clock - at]; // 3750, in steps of 100"""))
        self.assertEqual(got, [False, 3800])

    def test_a_read_that_a_command_was_sent_in_is_left_to_the_next(self):
        got = node(f"import * as s from {json.dumps(SPEECH_END)};\n" + """
let clock = 0; let give; const end = s.speechEnd({ now: () => clock, readPhrase: () => new Promise((r) => { give = r; }) });
const read = async (p) => { const r = end.readPhrase(); give(p); return r; };
await read('Q1'); const slow = end.readPhrase(); await end.command(() => {})(); give('You are currently on a link.'); await slow;
await read('Q2'); let steps = 0;
const done = await end.finished(async () => { clock += 100; steps += 1; await read(steps < 5 ? 'Q2' : 'You are currently on a link.'); });
console.log(JSON.stringify([done, steps]));""")
        self.assertEqual(got, [True, 5])

    def test_a_command_forgets_the_stop_before(self):
        # Its words, its help, and what a read under way at the command gave.
        got = node(self.by_hand("""
said = 'Q1, a stop of many more words'; await step(); said = HELP; await step(); await end.command(() => {})();
const at = clock; out = [await end.finished(step), clock - at];
said = 'Q2, a stop of many more words'; await step(); await end.command(() => {})();
const then = clock; out.push(await end.finished(step), clock - then);"""))
        self.assertEqual(got, [False, 3000, False, 3000])
        got = node(f"import * as s from {json.dumps(SPEECH_END)};\n" + """
let clock = 0; let give; const end = s.speechEnd({ now: () => clock, readPhrase: () => new Promise((r) => { give = r; }) });
const read = async (p) => { const r = end.readPhrase(); give(p); return r; };
await read('Q1'); const slow = end.readPhrase(); await end.command(() => {})(); give('Q1, more'); await slow;
let steps = 0; const says = ['You are currently on a link.', 'Q2', 'Q2', 'You are currently on a link.'];
const done = await end.finished(async () => { clock += 100; await read(says[steps++]); });
console.log(JSON.stringify([done, steps]));""")
        self.assertEqual(got, [True, 4])

    def test_what_stood_before_the_first_command_is_no_stops(self):
        got = node(f"import * as s from {json.dumps(SPEECH_END)};\n" + """
let clock = 0; let said = 'Something long said before the walk'; const end = s.speechEnd({ now: () => clock, readPhrase: async () => said });
await end.readPhrase(); said = 'You are currently on a link.';
const done = await end.finished(async () => { clock += 100; await end.readPhrase(); });
console.log(JSON.stringify([done, clock]));""")
        self.assertEqual(got, [False, 3000])

    def test_reads_and_commands_give_what_they_gave(self):
        got = node(self.by_hand("said = ' Q1,\\n 20 orders '; out = [await end.readPhrase(), await end.command(async (x) => x + 1)(2)];"))
        self.assertEqual(got, [" Q1,\n 20 orders ", 3])
        # Its spaces alone make a phrase no longer and not new.
        got = node(self.by_hand("said = 'Q1, 20'; await step(); said = 'Q1,\\n      20 '; await step(); const at = clock;\n"
                                "out = [await end.finished(step), clock - at, notes];"))
        self.assertEqual(got, [False, 3400, ["no help 3600 ms after the command, the last words 6 characters"]])

    def test_a_step_that_reads_nothing_is_refused(self):
        got = node(self.by_hand("out = await end.finished(async () => { clock += 100; }).then(() => null, (e) => e.message);"))
        self.assertIn("reads nothing", got)

    def test_what_is_heard_is_unchanged_but_for_what_comes_during_the_wait(self):
        # A VoiceOver that drops nothing: the same words in the same rows, and
        # what is said during the wait is late in the row before.
        texts = WALK
        a, b = runs([{"stops": stops(texts), "waits": w} for w in (False, True)])
        for before, after in zip(a["rows"], b["rows"]):
            self.assertEqual(after["heard"], before["heard"])
        self.assertEqual([r["late"] for r in b["rows"][:-1]], [[] if HELP in r["heard"] else [HELP] for r in b["rows"][:-1]])

    def test_the_longest_wait_of_a_walk(self):
        self.assertEqual(node(f"import * as s from {json.dumps(SPEECH_END)};\n"
                              f"console.log(JSON.stringify([s.longestWait({json.dumps(WALK)}), s.limitFor(253)]));"),
                         [sum(3000 + 75 * len(t) for t in WALK), 21975])

    def test_the_note_is_written_beside_the_runs_log(self):
        with tempfile.TemporaryDirectory() as root:
            copy = os.path.join(root, "web_tests", "vo", "speech_end.mjs")
            os.makedirs(os.path.dirname(copy))
            shutil.copy(SPEECH_END, copy)
            node(f"import {{ waitLog }} from {json.dumps(copy)};\nconst note = waitLog('X01', 'chromium good-one');\n"
                 "await note('no help'); await note('no words'); console.log('1');")
            with open(os.path.join(root, "build", "evidence", "X01", "voiceover-web-waits.log")) as f:
                lines = f.read().splitlines()
        self.assertEqual([l.split(" ", 1)[1] for l in lines], ["chromium good-one: no help", "chromium good-one: no words"])

    def test_nothing_in_it_blocks_the_program(self):
        with open(SPEECH_END) as f:
            self.assertNotRegex(f.read(), r"\w+Sync\(")


if __name__ == "__main__":
    unittest.main()
