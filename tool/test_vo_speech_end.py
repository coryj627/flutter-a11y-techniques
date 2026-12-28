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
import re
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
# after the command, a cleared phrase, the words not said again), more ({
# after, words, speaks }: more words that long after the help) }. `drops`:
# the words of a command sent while the stop before is being said stand 15 ms.
# `waits`: whether finished() comes before each command. `old`: no listener.
# `slow`: { at: [n, ...], ms }: the reads that take `ms`, by their number
# since the command, or since the limit ("last") for the one that ends it.
RUNNER = r"""
import { withListener } from __LISTENER__;
import * as s from __SPEECH_END__;
__STAND_IN__
async function run(sc) {
  const vo = standIn({ pollMs: 50, readMs: sc.readMs ?? 95, looks: sc.looks ?? 'end', fail: sc.fail ?? null, failAll: sc.failAll ?? null });
  const notes = []; const sent = []; const waited = []; const rows = sc.stops.map(() => ({ heard: [], late: [] }));
  let speaking = []; let pending = [];
  // What a new stop cuts short is not said: `said` gives the last that still holds.
  const said = () => pending.filter((p) => p.at <= vo.now()).at(-1)?.phrase ?? 'before';
  const go = (i) => {
    const { words, help = __HELP__, speaks = 50 * words.length, helpAfter = 1600, empty, more } = sc.stops[i];
    const t = vo.now(); sent.push(t); since = 0;
    const dropped = sc.drops && speaking.some(([from, to]) => from <= t && t < to);
    pending = pending.filter((p) => p.at <= t);
    pending.push({ at: t + 20, phrase: words });
    if (dropped) pending.push({ at: t + 35, phrase: '' });
    if (empty) pending.push({ at: t + empty, phrase: '' });
    if (help !== null) pending.push({ at: t + speaks + helpAfter, phrase: help });
    speaking = [[t, t + speaks]];
    if (more) {
      const from = t + 20 + speaks + helpAfter + more.after;
      pending.push({ at: from, phrase: more.words }, { at: from + more.speaks + helpAfter, phrase: help });
      speaking.push([from, from + more.speaks]);
    }
  };
  const read = vo.call('read', said, sc.readMs ?? 95);
  let since = 0;
  const raw = async () => {
    const n = since++;
    const due = sent.length > 0 && vo.now() >= sent.at(-1) + (sc.slow?.last ?? Infinity);
    if (sc.slow?.at?.includes(n) || due) await vo.sleep(sc.slow.ms - (sc.readMs ?? 95));
    return read();
  };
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
            self.assertLess(b - a, 4500 + 600)  # the read that hears it, one more, and row()'s own
        self.assertEqual([r["late"] for r in got["rows"]], [[HELP], [HELP], []])

    def test_help_within_the_row_costs_no_more_than_a_read(self):
        without, with_ = runs([{"stops": stops(["One", "Two", "Three"], helpAfter=1000), "waits": w} for w in (False, True)])
        self.assertLessEqual(with_["end"] - without["end"], 2 * 2 * 145)
        self.assertEqual([r["late"] for r in with_["rows"]], [[], [], []])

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
        self.assertEqual(got, ["a read failed", True, 11])
        # With the listener: a failed read anywhere fails the walk as it did, and
        # nothing hangs, also when every read fails and it gives up.
        full = self.one(stops=stops(WALK[:3]))
        got = runs([{"stops": stops(WALK[:3]), "waits": True, "fail": n} for n in range(0, 2 * full["reads"], 3)]
                   + [{"stops": stops(WALK[:3]), "waits": True, "failAll": "read"}])
        self.assertEqual({g["error"] for g in got} - {None}, {"read failed", "wait failed"})
        self.assertEqual(got[-1]["error"], "read failed")

    def test_after_a_silent_command_the_limit_is_the_words_before_not_the_help(self):
        got = node(self.by_hand("""
const quiet = await end.finished(step); const at = clock;
await end.command(() => { said = HELP; })();
const old = await end.finished(step);
out = [quiet, at, old, clock - at, notes];"""))
        # `before`, 6 characters, is what stood at the first command: 3450 ms, in steps of 100 from 100.
        self.assertEqual(got, [False, 3600, False, 3500, ["no help 3500 ms after the command, no new words, the last 6 characters"] * 2])

    def test_words_and_help_in_one_phrase_end_the_wait(self):
        got = node(self.by_hand("said = `Q1. ${HELP}`; await step(); const at = clock; out = [await end.finished(step), clock - at];"))
        self.assertEqual(got, [True, 100])  # one read more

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
        self.assertEqual(got, [True, 6])  # the fifth reads the help, the sixth nothing new

    def test_a_command_forgets_the_stop_before(self):
        # Its help, and what a read under way at the command gave; of its words
        # the length alone counts, for the limit, since they may be said again.
        got = node(self.by_hand("""
said = 'Q1, a stop of many more words'; await step(); said = HELP; await step(); await end.command(() => {})();
const at = clock; out = [await end.finished(step), clock - at];
said = 'Q2, a stop of many more words'; await step(); await end.command(() => {})();
const then = clock; out.push(await end.finished(step), clock - then);"""))
        self.assertEqual(got, [False, 3000 + 75 * len('Q1, a stop of many more words') + 25] * 2)  # in steps of 100
        got = node(f"import * as s from {json.dumps(SPEECH_END)};\n" + """
let clock = 0; let give; const end = s.speechEnd({ now: () => clock, readPhrase: () => new Promise((r) => { give = r; }) });
const read = async (p) => { const r = end.readPhrase(); give(p); return r; };
await read('Q1'); const slow = end.readPhrase(); await end.command(() => {})(); give('Q1, more'); await slow;
let steps = 0; const says = ['You are currently on a link.', 'Q2', 'Q2', 'You are currently on a link.'];
const done = await end.finished(async () => { clock += 100; await read(says[Math.min(steps++, 3)]); });
console.log(JSON.stringify([done, steps]));""")
        self.assertEqual(got, [True, 5])

    def test_what_stood_before_the_first_command_is_no_stops(self):
        got = node(f"import * as s from {json.dumps(SPEECH_END)};\n" + """
let clock = 0; let said = 'Something long said before the walk.'; const end = s.speechEnd({ now: () => clock, readPhrase: async () => said });
await end.readPhrase(); said = 'You are currently on a link.';
const done = await end.finished(async () => { clock += 100; await end.readPhrase(); });
console.log(JSON.stringify([done, clock]));""")
        self.assertEqual(got, [False, 3000 + 75 * 36])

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

    def test_words_that_come_as_the_wait_ends_are_waited_out(self):
        # Codex, round 1: the help had been read, and a read was under way as
        # finished() was called, which brought more words. By hand, and at
        # every moment round the help with the listener.
        got = node(f"import * as s from {json.dumps(SPEECH_END)};\n" + """
const HELP = 'You are currently on a link.';
let clock = 0; let give; const end = s.speechEnd({ now: () => clock, readPhrase: () => new Promise((r) => { give = r; }) });
const read = async (p) => { const r = end.readPhrase(); give(p); return r; };
await read('before'); await end.command(() => {})(); await read('Q1'); await read(HELP);
let pending = end.readPhrase(); let steps = 0; let over = null;
const done = end.finished(async () => {
  steps += 1; clock += 100;
  if (steps === 1) { give('and more'); await pending; }
  await read(steps < 9 ? 'and more' : HELP);
}).then(() => { over = steps; });
await done; console.log(JSON.stringify(over));""")
        self.assertEqual(got, 10)
        for looks in ("start", "end"):
            more = [runs([{"stops": [{"words": Q1, "more": {"after": d, "words": "and more", "speaks": 1500}}, {"words": "The end"}],
                           "drops": True, "waits": True, "looks": looks}])[0] for d in range(0, 800, 15)]
            # What came a read and a wait before the command, or earlier, was waited out.
            for d, g in zip(range(0, 800, 15), more):
                came = g["sent"][0] + 20 + 50 * len(Q1) + 1600 + d
                if came < g["sent"][1] - 2 * 145:
                    self.assertGreaterEqual(g["sent"][1], came + 1500, d)
                    self.assertEqual(lost(g, [Q1, "The end"]), [], d)
            self.assertGreater(sum(g["sent"][1] > 6000 for g in more), 10)

    def test_one_more_whole_read_ends_the_wait_and_nothing_less(self):
        # What the read brings: new words with their help in one phrase, the
        # words of the stop before, or a failure and then new words.
        for brings, steps in ((["`and more. ${HELP}`"], 2), (["'before'", "HELP"], 3), (["fail", "'and more'", "HELP"], 4),
                              (["fail", "fail", "HELP"], 3)):
            got = node(self.by_hand(f"""
said = 'Q1'; await step(); said = HELP; await step(); let n = 0;
const brings = [{", ".join("() => { fails = 1; }" if b == "fail" else f"() => {{ said = {b}; }}" for b in brings)}];
const done = await end.finished(async () => {{ brings[n]?.(); n += 1; await step(); }}); out = [done, n];"""))
            self.assertEqual(got, [True, steps], brings)
        # A read that began before the wait does not count, though another has begun since.
        got = node(f"import * as s from {json.dumps(SPEECH_END)};\n" + """
const HELP = 'You are currently on a link.'; const give = [];
const end = s.speechEnd({ now: () => 0, readPhrase: () => new Promise((r) => { give.push(r); }) });
const read = async (p) => { const r = end.readPhrase(); give.pop()(p); return r; };
await read('before'); await end.command(() => {})(); await read('Q1'); await read(HELP);
const before = end.readPhrase(); const answer = give.pop(); let during; let n = 0;
await end.finished(async () => {
  n += 1;
  if (n === 1) { during = end.readPhrase(); answer(HELP); await before; }
  else if (n === 2) { const late = read(HELP); give.pop()('and more'); await during; await late; }
  else await read(HELP);
});
console.log(JSON.stringify(n));""")
        self.assertEqual(got, 4)

    def test_help_read_at_the_limit_is_help(self):
        got = node(self.by_hand("""
said = 'Q1'; await step(); const due = clock + 3150;
const done = await end.finished(async () => { if (clock + 100 >= due) said = HELP; await step(); }); out = [done, notes];"""))
        self.assertEqual(got, [True, []])

    def test_what_a_read_under_way_at_the_command_gave_is_no_words(self):
        got = node(f"import * as s from {json.dumps(SPEECH_END)};\n" + """
let clock = 0; let give; const end = s.speechEnd({ now: () => clock, readPhrase: () => new Promise((r) => { give = r; }) });
const read = async (p) => { const r = end.readPhrase(); give(p); return r; };
await read('Q1'); const slow = end.readPhrase(); await end.command(() => {})(); give('Q0'); await slow;
const done = await end.finished(async () => { clock += 100; await read(clock < 500 ? 'Q1' : 'You are currently on a link.'); });
console.log(JSON.stringify(done));""")
        self.assertEqual(got, False)

    def test_old_words_with_their_help_after_the_limit_are_not_the_new_stops(self):
        # Codex, round 1.
        for late in ("`Old stop. ${HELP}`", "'Old stop'", "`Old stop ${HELP}`"):
            got = node(self.by_hand(f"""
said = 'Old stop'; await step(); const first = await end.finished(step);
await end.command(() => {{ said = {late}; }})(); let n = 0;
const second = await end.finished(async () => {{ n += 1; if (n === 5) said = 'Q2'; if (n === 9) said = HELP; await step(); }});
out = [first, second, n];"""))
            self.assertEqual(got, [False, True, 10], late)

    def test_the_same_long_words_twice_are_waited_out(self):
        # Codex, round 1: the second is not heard, as ever, and the stop after it is.
        texts = [LONG, LONG, "The end"]
        got = self.one(stops=stops(texts, help=None), drops=True)
        self.assertEqual(lost(got, texts), [1])
        self.assertGreaterEqual(got["sent"][2] - got["sent"][1], 3000 + 75 * len(LONG))
        self.assertEqual(got["notes"][1].split(", ")[1:], ["no new words", f"the last {len(LONG)} characters"])

    def longest(self, texts):
        return node(f"import * as s from {json.dumps(SPEECH_END)};\nconsole.log(s.longestWait({json.dumps(texts)}));")

    def test_the_longest_wait_is_the_most_a_walk_waits(self):
        # Without any help, and with a silent press after each text.
        texts = [t for text in WALK for t in (text, text)]
        got = self.one(stops=[{"words": t, "help": None} for t in texts] + [{"words": "x", "help": None}])
        took = got["sent"][-1] - got["sent"][0]
        self.assertGreater(took, sum(3000 + 75 * len(t) for t in texts))
        self.assertLessEqual(took, self.longest(texts))
        self.assertEqual(self.longest(WALK), sum(3000 + 75 * len(t) + 4050 for t in WALK))

    def test_the_longest_wait_covers_the_probes_slowest_reads(self):
        # Codex, round 2: one read of 1.3 s after the focus on Back, and no
        # help; then two such reads, and a third that ends the wait.
        for slow in ({"at": [0]}, {"at": [1]}, {"at": [0, 1]}, {"at": [0, 1], "last": 3000 + 75 * 4 + 1000}):
            for looks in ("start", "end"):
                got = self.one(stops=[{"words": "Back", "help": None}, {"words": "x", "help": None}],
                               slow={"ms": 1300, **slow}, looks=looks)
                took = got["sent"][1] - got["sent"][0]
                self.assertGreater(took, 3300 + 95, slow)
                self.assertLessEqual(took, self.longest(["Back"]), slow)

    def test_words_after_the_help_in_one_phrase_are_waited_out(self):
        # Codex, round 2: the words that follow the help were cut with it.
        for joined in ("`${HELP} Q2, four more words`", "`Q1. ${HELP} Q2, four more words`", "`${HELP} To do: four more words.`"):
            got = node(self.by_hand(f"""
said = 'Q1'; await step(); said = HELP; await step(); said = {joined}; await step(); let n = 0;
const done = await end.finished(async () => {{ n += 1; if (n === 9) said = HELP; await step(); }}); out = [done, n];"""))
            self.assertEqual(got, [True, 10], joined)
        # Without help of their own they are timed to the limit.
        got = node(self.by_hand("""
said = 'Q1'; await step(); said = HELP; await step(); said = `${HELP} Q2, four more words`; await step(); const at = clock;
out = [await end.finished(step), clock - at];"""))
        self.assertEqual(got, [False, 3000 + 75 * 19 + 75])  # in steps of 100

    def test_old_words_after_the_new_stops_help_are_waited_out(self):
        # Codex, round 3: Q2, its help, and then the long text of the stop
        # before once more, whose help comes long after Q2's limit.
        got = node(self.by_hand(f"""
const LONG = {json.dumps(LONG)};
said = LONG; await step(); said = HELP; await step(); await end.finished(step);
await end.command(() => {{ said = 'Q2'; }})(); await step(); said = HELP; await step(); said = LONG; await step(); const at = clock;
const first = [await end.finished(step), clock - at];
await end.command(() => {{ said = 'Q3'; }})(); await step(); said = HELP; await step(); said = 'Q2'; await step(); let n = 0;
out = [first, await end.finished(async () => {{ n += 1; if (n === 9) said = HELP; await step(); }}), n];"""))
        self.assertEqual(got, [[False, 3000 + 75 * len(LONG)], True, 10])
        # With the listener: no command while the text is said again, and the stop after it is heard.
        for help_ in (HELP, None):
            one = self.one(stops=[{"words": LONG}, {"words": "Q2", "help": help_, "helpAfter": 1000,
                                                   "more": {"after": 500, "words": LONG, "speaks": 50 * len(LONG)}},
                                  {"words": "The end"}], drops=True)
            self.assertGreater(one["sent"][2] - one["sent"][1], 50 * len(LONG))
            self.assertIn("The end", one["rows"][2]["heard"])

    def test_old_words_never_bring_the_limit_nearer(self):
        got = node(self.by_hand("""
said = 'Q1'; await step(); said = HELP; await step(); await end.finished(step);
await end.command(() => { said = 'Q2, a stop of many more words'; })(); await step(); const at = clock; said = 'Q1'; await step();
out = [await end.finished(step), clock - at];"""))
        self.assertEqual(got, [False, 3000 + 75 * 29 + 25])  # in steps of 100

    def test_a_short_stop_after_a_long_one_has_a_limit_of_its_own(self):
        got = node(self.by_hand(f"""
const LONG = {json.dumps(LONG)};
said = 'Q1'; await step(); await end.command(() => {{ said = LONG; }})(); await step(); said = 'Q1'; await step(); let at = clock;
await end.command(() => {{}})(); out = [await end.finished(step), clock - at];
said = LONG; await step(); await end.command(() => {{ said = 'Q2'; }})(); await step(); at = clock;
out.push(await end.finished(step), clock - at);"""))
        self.assertEqual(got, [False, 3200, False, 3200])

    def test_a_command_that_takes_long_is_waited_for_from_its_end(self):
        # I13: a click that returns after 4 s, whose words come 2 s after that.
        for ends in ("", "throw new Error('no');"):
            got = node(self.by_hand(f"""
said = 'Q1'; await step(); said = HELP; await step(); await end.finished(step);
await end.command(async () => {{ for (let i = 0; i < 40; i++) await step(); {ends} }})().catch(() => {{}});
let n = 0; out = [await end.finished(async () => {{ n += 1; if (n === 20) said = 'Q2'; if (n === 40) said = HELP; await step(); }}), n];"""))
            self.assertEqual(got, [True, 41], ends)
        # With nothing new it ends at the limit of the words before, from the end of the command.
        got = node(self.by_hand("""
said = 'Q1, words'; await step(); await end.finished(step);
await end.command(async () => { for (let i = 0; i < 40; i++) await step(); })(); const at = clock;
out = [await end.finished(step), clock - at];"""))
        self.assertEqual(got, [False, 3000 + 75 * 9 + 25])  # in steps of 100
        # Words that came while it was still under way are timed from when they came.
        got = node(self.by_hand("""
said = 'Q1'; await step(); await end.finished(step); let at;
await end.command(async () => { said = 'Q2'; await step(); at = clock; for (let i = 0; i < 40; i++) await step(); })();
out = [await end.finished(step), clock - at];"""))
        self.assertEqual(got, [False, 4100])
        # The end of a command that another has followed moves nothing.
        got = node(self.by_hand("""
said = 'Q1'; await step(); await end.finished(step); let over;
const slow = end.command(() => new Promise((r) => { over = r; }))();
await end.command(() => {})(); const at = clock; for (let i = 0; i < 20; i++) await step();
over(); await slow; out = [await end.finished(step), clock - at];"""))
        self.assertEqual(got, [False, 3200])

    def test_a_command_gives_what_it_gave_promise_or_not(self):
        got = node(self.by_hand("""
const p = Promise.resolve(5); const no = new Error('no'); const lazy = { asked: 0, then() { this.asked += 1; } };
let thrown; try { end.command(() => { throw no; })(); } catch (e) { thrown = e; }
const refused = Promise.reject(no); let caught; const same = end.command(() => refused)() === refused;
await refused.catch((e) => { caught = e; });
out = [end.command(() => p)() === p, end.command((a, b) => a + b)(2, 3), end.command(() => {})() === undefined,
  end.command(() => lazy)() === lazy && lazy.asked === 0, thrown === no, same, caught === no];"""))
        self.assertEqual(got, [True, 5, True, True, True, True, True])

    def test_help_and_words_in_one_phrase_are_parted(self):
        phrases = ["Q1", HELP, f"Q1. {HELP}", f"{HELP} Q2", f"Q1. {HELP} Q2", ""]
        self.assertEqual(node(f"import * as s from {json.dumps(SPEECH_END)};\n"
                              f"console.log(JSON.stringify({json.dumps(phrases)}.map(s.wordsIn)));"),
                         ["Q1", "", "Q1.", "Q2", "Q1. Q2", ""])

    def test_no_text_of_the_app_begins_as_help_does(self):
        root = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "lib")
        pattern = re.compile(r"you\s+are\s+currently\s+(?:on|in)\b", re.I)
        joined = re.compile(r"""['"]\s*['"]""")  # two literals that Dart puts together
        self.assertTrue(pattern.search(joined.sub("", "'You are ' \n  'currently on a waiting list.'")))
        files = [os.path.join(d, f) for d, _, names in os.walk(root) for f in names]
        self.assertGreater(len(files), 50)
        found = []
        for name in files:
            with open(name, encoding="utf-8", errors="replace") as f:
                if pattern.search(joined.sub("", f.read())):
                    found.append(os.path.relpath(name, root))
        self.assertEqual(found, [], "these have \"You are currently on\" or \"… in\". VoiceOver's own help begins so, and "
                                    "web_tests/vo/speech_end.js would take such a text for it and send the next command "
                                    "while VoiceOver may still be speaking. Word the text in another way.")

    # Every form of help in the web transcripts and probes of this repository
    # on 2026-12-25, and two that I16's and I13's recordings of that day had.
    HELPS = [f"You are currently {h}" for h in (
        "in a empty group.", "in a group.", "in a group. To exit this group, press Control-Option-Shift-Up Arrow.",
        "on a alert dialog, inside of web content. {area}", "on a button, group, inside of web content. {click} {area}",
        "on a button, group. {click}", "on a button, inside of a dialog. {click} To exit this group, press Control-Option-Shift-Up Arrow.",
        "on a button, inside of web content. {click} {area}", "on a button. This item is dimmed.", "on a button. {click}",
        "on a checkbox, inside of web content. To select or deselect this checkbox, press Control-Option-Space. {area}",
        "on a checkbox. To select or deselect this checkbox, press Control-Option-Space.",
        "on a group, inside of web content. {area}",
        "on a group, inside of web content. To interact with items in this group, press Control-Option-Shift-Down Arrow. {area}",
        "on a group.", "on a group. To interact with items in this group, press Control-Option-Shift-Down Arrow.",
        "on a heading level 1, inside of web content. {area}", "on a heading level 1.",
        "on a heading level 2, inside of a dialog. To exit this group, press Control-Option-Shift-Up Arrow.",
        "on a list, inside of web content. To move between items in this list, press Control-Option-Right Arrow or "
        "Control-Option-Left Arrow. {area}",
        "on a menu item. To choose this menu item, press Control-Option-Space. To close this menu, press Escape.",
        "on a radio button, 3 of 5. To select this option, press Control-Option-Space. {more}",
        "on a selectable text, inside of web content. {area}", "on a selectable text.",
        "on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.",
        "on a switch, inside of web content. To toggle this switch, press Control-Option-Space. {area}",
        "on a switch. To toggle this switch, press Control-Option-Space.",
        "on a text field, inside of web content. To enter text in this field, type. {more} {area}",
        "on a text field, inside of web content. To enter text in this field, type. This is a secure text field. Text typed "
        "into this field will not be displayed and will not be spoken by VoiceOver. {area}",
        "on a text field, inside of web content. To enter text in this field, type. {area}",
        "on a text field. To enter text in this field, type.",
        "on a selectable list item.", "on a selected radio button, 1 of 4.",
    )]

    def test_every_recorded_form_of_help_ends_a_wait(self):
        parts = {"area": "To exit this web area, press Control-Option-Shift-Up Arrow.",
                 "click": "To click this button, press Control-Option-Space.",
                 "more": "Press Control-Option-Command-Slash to bring up the more content menu."}
        helps = [h.format(**parts) for h in self.HELPS]
        got = node(self.by_hand(f"""
out = [];
for (const help of {json.dumps(helps)}) {{
  for (const phrases of [['Q1', help], [`Q1. ${{help}}`], [`Q1 ${{help}}`]]) {{
    said = 'before'; await step(); await end.command(() => {{}})();
    for (const p of phrases) {{ said = p; await step(); }}
    let n = 0; out.push([await end.finished(async () => {{ n += 1; await step(); }}), n]);
    await end.command(() => {{}})();
  }}
}}"""))
        self.assertEqual(got, [[True, 1]] * 3 * len(helps))

    def test_help_in_an_unknown_form_is_waited_for_to_the_limit(self):
        for unknown in ("You are currently on a link", "You are currently on a link, Q2 and more.", "You are currently on Q2.", "You are currently on a link. Use the arrow keys.",
                        "You are currently on a link. To go on, wait."):
            got = node(self.by_hand(f"""
said = 'Q1'; await step(); said = {json.dumps(unknown)}; await step(); out = await end.finished(step);"""))
            self.assertIs(got, False, unknown)

    def test_old_words_with_help_after_the_new_words_do_not_end_the_wait(self):
        # Codex, round 2: the old stop's words and help, read again after the
        # new stop's words. `n`: the read at which the new stop's help comes.
        for late in ("`Old stop. ${HELP}`", "'Old stop'"):
            for old in ("'Old stop'", "'Old stop', 'and its value'", "'Old stop.', 'and its value'"):
                got = node(self.by_hand(f"""
for (const p of [{old}]) {{ said = p; await step(); }}
const first = await end.finished(step); await end.command(() => {{ said = 'Q2, words of the new stop'; }})(); await step();
said = {late}; await step(); let n = 0;
const second = await end.finished(async () => {{ n += 1; if (n === 9) said = HELP; await step(); }}); out = [first, second, n];"""))
                self.assertEqual(got, [False, True, 10], (late, old))
            # The old stop's, though a command that said nothing came between.
            got = node(self.by_hand(f"""
said = 'Old stop'; await step(); await end.finished(step); await end.command(() => {{}})(); await end.finished(step);
await end.command(() => {{ said = {late}; }})(); let n = 0;
const done = await end.finished(async () => {{ n += 1; if (n === 5) said = 'Q2'; if (n === 9) said = HELP; await step(); }}); out = [done, n];"""))
            self.assertEqual(got, [True, 10], late)
        # And with no help of its own, to the limit of its own words, from when they came.
        got = node(self.by_hand("""
said = 'Old stop'; await step(); await end.finished(step); await end.command(() => { said = 'Q2, words of the new stop'; })();
await step(); const at = clock; said = `Old stop. ${HELP}`; await step(); out = [await end.finished(step), clock - at, notes.at(-1)];"""))
        self.assertEqual(got[:2], [False, 3000 + 75 * 25 + 25])  # in steps of 100
        self.assertIn("the last words 25 characters", got[2])

    def test_a_new_stop_that_says_old_words_again_after_its_help_is_waited_for(self):
        got = node(self.by_hand("""
said = 'Old stop'; await step(); await end.finished(step); await end.command(() => { said = 'Q2'; })(); await step();
said = HELP; await step(); said = 'Old stop'; await step(); let n = 0;
const done = await end.finished(async () => { n += 1; if (n === 9) said = HELP; await step(); }); out = [done, n];"""))
        self.assertEqual(got, [True, 10])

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
