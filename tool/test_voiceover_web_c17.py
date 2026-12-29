"""C17's web VoiceOver walk through tool/voiceover_web.py, with every
attempt kept.

The walk itself (`walk` in web_tests/vo/c17_vo_walks.js, which the spec runs
with VoiceOver and the page) is run with node on the stand-in clock of
tool/test_vo_listener.py: a VoiceOver that says chosen phrases, a page that
gives chosen states, and any one call slow or failing. Then a retry in which
every row is right, under a stand-in for Playwright's `test`. Once something
wrong has been observed, the run must fail, whatever fails or is heard
after it; a row with nothing wrong, stopped by a failure, is incomplete,
and the retry rescues it. No process is started for the tool, as in
tool/test_voiceover_web_attempt_records.py, whose helpers are used."""
import json
import os
import random
import re
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_vo_listener import STAND_IN  # noqa: E402
from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402

WALKS = os.environ.get("C17_WALKS", os.path.join(VO, "c17_vo_walks.js"))
ATTEMPTS = os.path.join(VO, "vo_attempts.js")
NOTIFICATION = "Claude, Done, ZEBRA group To open the notifications menu, press Control-Option-N."
HINT = "You are currently on a button, inside of web content. To click this button, press Control-Option-Space."
# VoiceOver's hint for a list names two key commands
# (docs/evidence/probes/s08/voiceover-web-round4-fail.log.txt:34).
LIST = "To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow"
AREA = "To exit this web area, press Control-Option-Shift-Up Arrow."
# The hints of the stops of the walk, each recorded on such a stop.
ON = {
    "button": [HINT, f"You are currently on a button, group, inside of web content. {AREA}",
               "You are currently on a group."],
    "group": [f"You are currently on a group, inside of web content. {AREA}", "You are currently in a group."],
    "text": [f"You are currently on a selectable text, inside of web content. {AREA}"],
    "heading 1": [f"You are currently on a heading level 1, inside of web content. {AREA}"],
    "heading 2": [f"You are currently on a heading level 2, inside of web content. {AREA}"],
}
# None of the stops is any of these.
OTHER = [LIST, f"{LIST}.", f"You are currently on a list, inside of web content. {LIST}.",
         "You are currently on a slider. To start interacting with the slider, press Control-Option-Shift-Down Arrow.",
         "You are currently on a empty group, inside of web content.",
         # I16's and I13's: neither may be cut in two and read as speech.
         "You are currently on a selectable list item.", "You are currently on a selected radio button, 1 of 4."]
WRONG = "Back button"
COMMANDS = ("click", "startOnBack", "focusNext", "activate", "moveNext", "movePrevious")

NEXT = ["Next slide button Recipes of the week group"]
TWO = "Slide 2 of 5"
OMELETTE = ["Herb omelette group", "Three eggs and chives. Ready in 10 minutes.", "Save Herb omelette button", "Saved: none"]
SOUP = ["Lentil soup group", "Red lentils and cumin. Ready in 30 minutes.", "Save Lentil soup button", "Saved: none"]

# The page's head, which the walk with no button to start from reads first.
HEAD = ["heading level 1 Slides that only a swipe changes", "Bad example for Carousel. Widgets layer",
        "Defect: No key and no single tap changes the slide: only a swipe does.", "heading level 2 Example"]
# VO-Left, then VO-Right: the position is never the phrase said last before it.
BACK = ["Previous slide button", "Next slide button"]

# What VoiceOver says for each command of a right walk, by row: one list a
# command, `walk` one phrase a move.
RIGHT = {
    **{slug: {"next": NEXT, "step": [TWO, HINT], "walk": [*BACK, TWO, *OMELETTE]} for slug in ("good-widgets", "good-material")},
    # With the hint: a turn is right on silence only after a hint or nothing.
    # The walk after it, one move, shows that VoiceOver was still heard.
    "bad-no-stop": {"next": [*NEXT, HINT], "turn": [], "walk": BACK[:1]},
    "bad-swipe-only": {"walk": [*HEAD, "Recipes of the week group", "Slide 1 of 5", *SOUP]},
    "bad-dots-only": {"next": NEXT, "walk": SOUP},
    "bad-tappable-slides": {
        "next": NEXT, "walk": ["Slide 1 of 5", "Lentil soup Red lentils and cumin. Ready in 30 minutes. button"]},
}

# For each scenario of a list, one line: what one run gave, or, in `mode`
# "moments", what was wrong with the runs in which `x` was said at every
# moment of the walk, `every` ms apart, with each call other than a read or
# a wait slow and failing in turn (`polls`: those failing too). `harmless`:
# what `x` is when it may make nothing wrong; 'role', a hint of
# another stop, only what it comes after.
#
# A scenario: `say`, by row, what is said for its command (default: right),
# `walk` one entry a move, a list for more phrases; `during`, the same, said
# while the command still runs; `after`, how many ms later than usual each
# move's phrases come; `late`, by row, what is said once the row
# has closed, `lateBy` ms after its time; `state`, laid over what the page
# gives; `again`, the same for each reading after that, the last of them for
# all that follow; `deaf`, whether no read of VoiceOver's phrase works from
# the turn's first reading on; `dead`, from which of the turn's readings on
# every read gives the phrase that the last one before it gave; `readMs`, how long each reading of the page takes; `fail`, [name, n], the
# nth call of that name; `slow`, how many ms that call takes first;
# `failsAfter`, a row whose command says its phrases
# and then fails; `turnAt`, [phrase, ms after the turn begins] for each thing
# said in it; `slowReads`, by row, [ms after its command, how long the first
# read that begins then takes, how many such].
RUNNER = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
__STAND_IN__
const RIGHT = __RIGHT__;
const ON = __ON__;
// VoiceOver's hint for the stop that `p` is read on; null for a hint.
const hintOf = (p) => {
  if (/^(To|You are currently) |^$/.test(p)) return null;
  const level = /^heading level (.)/.exec(p);
  return ON[level ? `heading ${level[1]}` : /button( Recipes of the week group)?$/.test(p) ? 'button' : p.endsWith('group') ? 'group' : 'text'][0];
};
const MS = { next: 3000, step: 5000, walk: 1200, turn: 5000 };
async function run(sc, more = {}) {
  const { slug } = sc;
  const lines = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const begin = keepAttempts({ afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) }, w.abortedRecord);
  const vo = standIn({ error: 'Target page, context or browser has been closed', ...more });
  const poll = (more.pollMs ?? 50) + (more.readMs ?? 0);
  // When each phrase was said. `beside` is said once, over whatever stands.
  const told = [];
  const sayAt = (p, after) => { told.push(vo.now() + after); vo.say(p, after); };
  if (more.beside) vo.say(more.beside.phrase, more.beside.at);
  const said = (key) => sc.say?.[key] ?? RIGHT[slug][key];
  let slowed = null; // { from, ms, left } for the row whose command came last
  const slowIn = (key) => {
    const slow = sc.slowReads?.[key];
    if (slow) slowed = { from: vo.now() + slow[0], ms: slow[1], left: slow[2] ?? 1 };
  };
  let slide = 1; let moves = 0; let states = 0; let looks = 0; let stuck;
  // With `drops`, a VoiceOver that says each stop's words, 75 ms a character
  // and 1.3 s, and its hint 1.5 s later, as late as speech_end.js waits for
  // it; and that takes back the words of a command sent while it was still
  // saying the stop before. A stand-in for what a probe saw
  // (docs/evidence/probes/c27), no claim about how VoiceOver works.
  // `early`: the commands sent before that hint, by number and name.
  const early = []; let sent = 0; let pending = []; let busy = { words: 0, all: 0 };
  const stop = (name, words, { from = 300, hint = hintOf(words) } = {}) => {
    const t = vo.now();
    if (t < busy.all) early.push([sent, name]);
    sent += 1;
    pending = pending.filter((p) => p.at <= t);
    pending.push({ at: t + from, phrase: t < busy.words ? '' : words });
    const ends = t + from + 75 * words.length + 1300;
    if (hint) pending.push({ at: ends + 1500, phrase: hint });
    busy = { words: ends, all: hint ? ends + 1500 : ends };
  };
  const dropping = () => pending.filter((p) => p.at <= vo.now()).at(-1)?.phrase ?? 'before';
  // In a sweep each stop's hint comes too, once its row has closed: else
  // every wait would last to its limit.
  const speak = (phrases, from = 0) => {
    phrases.forEach((p, i) => sayAt(p, from + (i + 0.5) * poll));
    if (more.hints && phrases.length === 1 && hintOf(phrases[0])) sayAt(hintOf(phrases[0]), from + 1500);
  };
  // What the commands before the first row say: of no row.
  const notes = [];
  const begun = (p, name) => {
    if (sc.drops) { stop(name, p); return; }
    vo.say(p, 0.5 * poll);
    if (!sc.noHints) vo.say(hintOf(p), 0.5 * poll + 1000);
  };
  // One command of `key`: what it says, and then the row's late speech.
  const command = async (key, phrases, last, after = 0) => {
    slowIn(key);
    // The step is announced four seconds after it, with the button's hint.
    if (sc.drops) { stop(key, phrases[0], key === 'step' ? { from: 4000, hint: ON.button[0] } : {}); return; }
    const beside = sc.during?.[key] ?? [];
    speak(beside);
    if (beside.length) await vo.sleep(beside.length * poll);
    speak(phrases, after);
    if (last && sc.late?.[key] !== undefined) [].concat(sc.late[key]).forEach((p, i) => sayAt(p, MS[key] + (sc.lateBy ?? 2.5 * poll) + 2 * i * poll));
    if (sc.failsAfter === key) {
      await vo.sleep(phrases.length * poll);
      throw new Error('AppleScript failed');
    }
  };
  const page = () => ({ arrived: true, position: `Slide ${slide} of 5`, slide: slide === 1 ? 'Lentil soup' : 'Herb omelette', focus: 'Next slide' });
  // From Next slide VO-Left goes to Previous slide, and VO-Right to the position.
  const move = () => {
    const all = said('walk');
    const now = all[moves++] ?? [];
    return command('walk', [].concat(now), moves === all.length, sc.after);
  };
  const hears = vo.call('read', dropping, more.readMs ?? 0);
  const attempt = async () => {
    try {
      await vo.run(w.walk({
        browser: 'chromium', slug, log: begin('chromium', slug), wait: vo.wait,
        // With `ticks`, the clock goes on by 1 ms each time it is looked at.
        now: () => vo.now() + (sc.ticks ? (looks += 1) : 0),
        readPhrase: async () => {
          if (slowed && slowed.left > 0 && vo.now() >= slowed.from) {
            slowed.left -= 1;
            await vo.sleep(slowed.ms);
          }
          const phrase = await (sc.drops ? hears() : vo.readPhrase());
          if (sc.deaf && states > 1) throw new Error('AppleScript failed');
          if (!sc.dead || states < sc.dead) stuck = phrase;
          return stuck;
        },
        note: (n) => { notes.push([n, vo.now() - vo.calls.findLast((c) => __COMMANDS__.includes(c.name)).began]); },
        click: vo.call('click', () => begun('heading level 2 Example', 'click'), 20),
        startOnBack: vo.call('startOnBack', () => begun('Back button', 'startOnBack'), 20),
        focusNext: vo.call('focusNext', () => command('next', said('next'), true)),
        arm: vo.call('arm', () => {}, 20),
        activate: vo.call('activate', () => { slide = 2; return command('step', said('step'), true); }, 20),
        moveNext: vo.call('moveNext', move, 20),
        movePrevious: vo.call('movePrevious', move, 20),
        readState: vo.call('readState', () => {
          if (slug !== 'bad-no-stop') return { ...page(), ...sc.state };
          // The slide changes by itself between the two readings.
          states += 1;
          const turned = { ...page(), position: 'Slide 2 of 5', slide: 'Herb omelette' };
          if (states === 2) return { ...turned, ...sc.state };
          if (states > 2) return { ...turned, ...[sc.again ?? {}].flat().slice(0, states - 2).at(-1) };
          slowIn('turn');
          speak(said('turn'));
          (sc.turnAt ?? []).forEach(([p, ms]) => sayAt(p, ms));
          if (sc.late?.turn !== undefined) sayAt(sc.late.turn, MS.turn + 2.5 * poll);
          return page();
        }, sc.readMs ?? 30),
      }));
      return null;
    } catch (e) { return e; }
  };
  const error = await attempt();
  const verdicts = lines.filter((l) => l.includes(' [verdict '));
  const good = !error && verdicts.every((l) => l.includes('[verdict right]'));
  await hook({}, good ? { status: 'passed' } : { status: 'failed', error: error ?? { message: 'an expectation failed' } });
  console.log = log0;
  return { lines, told, notes, early, sent, calls: vo.calls, error: error?.message ?? null, end: vo.now() };
}
const rowsOf = (l) => l.split(' [verdict ')[0].split('-').at(-1);
const verdictOf = (l) => l.split(' [verdict ')[1].split(']')[0];
for (const sc of __SCENARIOS__) {
  const keys = Object.keys(w.ROWS[sc.slug]);
  // The calls that begin a row, or go on with a walk, and the row each is of.
  const rowsBegun = (calls) => {
    let state = false;
    return calls.flatMap((c) => {
      if (c.name === 'focusNext') return ['next'];
      if (c.name === 'arm') return ['step'];
      if (c.name === 'moveNext' || c.name === 'movePrevious') return ['walk'];
      if (c.name === 'readState' && sc.slug === 'bad-no-stop' && !state) { state = true; return ['turn']; }
      return [];
    });
  };
  if (sc.mode !== 'moments') {
    let fail = null;
    if (sc.fail) {
      let n = -1;
      fail = (await run(sc)).calls.findIndex((c) => c.name === sc.fail[0] && ++n === sc.fail[1]);
      if (fail < 0) throw new Error(`no call ${sc.fail}`);
    }
    const at = sc.failAt ?? fail;
    const got = await run(sc, { fail: at, slow: sc.slow ? { call: sc.slowAt ?? at, ms: sc.slow } : null, readMs: sc.hearMs ?? 0 });
    console.log(JSON.stringify({ lines: got.lines, error: got.error, calls: got.calls, notes: got.notes, end: got.end, early: got.early, sent: got.sent }));
    continue;
  }
  // One wait and two reads, as in the listener's own sweep.
  const time = { pollMs: 500, readMs: 100, looks: 'turns', hints: true };
  const plain = (await run(sc, time)).calls;
  const ways = [{}];
  plain.forEach((c, n) => {
    if (c.name !== 'read' && c.name !== 'wait') ways.push({ fail: n }, { slow: { call: n, ms: 4000 } });
    else if (sc.polls) ways.push({ fail: n });
  });
  const bad = []; let ran = 0; let heardIn = 0;
  for (const way of ways) {
    for (let at = 0, end = 0; at <= end; at += sc.every) {
      const name = way.fail === undefined ? null : plain[way.fail].name;
      const insert = { at, phrase: sc.x, stands: name === 'read' ? 1300 : 700 };
      const got = await run(sc, { ...time, ...way, ...(sc.harmless ? { beside: insert } : { insert }) });
      end = got.end; ran += 1;
      const say = (what) => bad.push([what, way, name, at, got.lines]);
      const rows = got.lines.filter((l) => l.includes(' [verdict '));
      const anyWrong = rows.some((l) => verdictOf(l) === 'wrong');
      if (got.lines.some((l) => l.includes('ZEBRA'))) say('a notification written down');
      if (sc.harmless) {
        // Said so soon after the page's speech that no read need have heard that.
        if (got.told.some((t) => t <= at && at < t + insert.stands)) continue;
        heardIn += 1;
        if (sc.harmless === 'role') {
          // Wrong where it came after page speech of its row, nowhere else.
          for (const l of rows) {
            const parts = l.slice(l.indexOf(' | ') + 3).replace(/later: /g, '').split(' / ');
            const at = parts.findIndex((p) => p.startsWith(sc.x));
            const after = at > 0 && parts.slice(0, at).some((p) => !/^(To|You are currently) /.test(p));
            if ((verdictOf(l) === 'wrong') !== after) say(`${rowsOf(l)} is ${verdictOf(l)}`);
          }
          continue;
        }
        if (anyWrong) say('wrong');
        if (sc.harmless === 'hint' && name === null && (rows.length !== keys.length || rows.some((l) => verdictOf(l) !== 'right'))) say('not right');
        continue;
      }
      const read = got.calls.findIndex((c) => c.name === 'read' && !c.failed && c.looked >= at && c.looked < at + insert.stands);
      const last = got.calls.filter((c) => c.name !== 'read' && c.name !== 'wait').at(-1);
      // A failure before the first row ends the attempt at once.
      if (read < 0 && last && rowsBegun(got.calls).length > 0 && at <= last.ended + (last.name === 'readState' ? 0 : 1200)) say('no read heard it');
      const want = read < 0 ? null : rowsBegun(got.calls.slice(0, read)).at(-1) ?? null;
      const shown = (l) => l.slice(l.indexOf(' | ') + 3).split(/ \((?:right|wrong|incomplete): /)[0];
      const found = rows.flatMap((l) => Array(shown(l).split(sc.x).length - 1).fill(rowsOf(l)));
      if (found.join() !== (want ?? '')) say(`in ${found}, not ${want}`);
      if (want && verdictOf(rows.find((l) => rowsOf(l) === want)) !== 'wrong') say('not wrong');
      if (!want && anyWrong) say('wrong, and not heard');
      if (want) heardIn += 1;
    }
  }
  console.log(JSON.stringify({ ran, ways: ways.length, heardIn, nBad: bad.length, bad: bad.slice(0, 3) }));
}
"""


def pairs(ones, others):
    """Each of `ones` with its own of `others`: as many of the one as of the other (zip's `strict` needs Python 3.10)."""
    ones, others = list(ones), list(others)
    if len(ones) != len(others):
        raise ValueError(f"{len(ones)} and {len(others)}")
    return list(zip(ones, others))


def stop_of(phrase):
    """The kind of stop that `phrase` of a right walk is read on."""
    if phrase.startswith("heading level "):
        return f"heading {phrase.split()[2]}"
    if phrase.endswith("button"):
        return "button"
    return "group" if phrase.endswith("group") else "text"


def run_all(scenarios, limit=600, walks=None):
    """What each of `scenarios` gave, all run by one node process."""
    code = (RUNNER.replace("__WALKS__", json.dumps(walks or WALKS)).replace("__ATTEMPTS__", json.dumps(ATTEMPTS))
            .replace("__STAND_IN__", STAND_IN).replace("__RIGHT__", json.dumps(RIGHT)).replace("__ON__", json.dumps(ON)).replace("__COMMANDS__", json.dumps(COMMANDS))
            .replace("__SCENARIOS__", json.dumps(scenarios)))
    # On stdin: Linux allows one argument 128 KiB.
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True,
                         check=True, timeout=limit)
    return [json.loads(line) for line in out.stdout.splitlines()]


def run(slug, **scenario):
    return run_all([{"slug": slug, **scenario}])[0]


def judged(slug, key, phrases):
    """The attempt's record of one row, by the judge alone."""
    code = (f"import {{ judge, record }} from {json.dumps(WALKS)}; const p = {json.dumps(phrases)};"
            f"console.log(record('chromium', '{slug}', '{key}', p, judge('{slug}', '{key}', p)) + ' [attempt 1]');")
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, check=True, timeout=60)
    head, _, rest = out.stdout.strip().removesuffix(" [attempt 1]").partition("] | ")
    return {"lines": [f"{head}] [attempt 1] | {rest}"], "error": None, "calls": []}


def verdicts(got):
    """The attempt's verdict per row."""
    return {line.split(" [verdict ")[0].split("-")[-1]: line.split(" [verdict ")[1].split("]")[0]
            for line in got["lines"] if " [verdict " in line}


def line_of(got, key):
    """The attempt's record of the row `key`."""
    return next(line for line in got["lines"] if f"-{key} [" in line)


def with_passing_retry(got, slug):
    """`got`, a first attempt, and a second with every row right."""
    again = [line.replace("[attempt 1]", "[attempt 2]") for line in run(slug)["lines"]]
    return generate("C17", got["lines"] + again, returncode=0, failed=[slug])


def every_row():
    return [(slug, key) for slug, rows in RIGHT.items() for key in rows]


class WalkCase(unittest.TestCase):
    def assert_fails(self, got, slug, key):
        """Wrong, then a passing retry: the run fails, and shows the row."""
        self.assertEqual(verdicts(got).get(key), "wrong", got["lines"])
        text, status = with_passing_retry(got, slug)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn(f"### `{slug}-{key}` (chromium)", retried(text))

    def assert_rescued(self, got, slug):
        """Nothing wrong, then a passing retry: the run passes."""
        self.assertNotIn("wrong", verdicts(got).values(), got["lines"])
        text, status = with_passing_retry(got, slug)
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)

    def assert_never_passes(self, got, slug):
        """Rescued by a right attempt, and a failure if it is so three times:
        the spec expects "right" of every row, so Playwright fails the last
        attempt as well, and ends with 1."""
        self.assert_rescued(got, slug)
        lines = [line.replace("[attempt 1]", f"[attempt {n}]") for n in (1, 2, 3) for line in got["lines"]]
        text, status = generate("C17", lines, returncode=1, failed=[slug] * 3)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)


@unittest.skipUnless(NODE, "needs node")
class TheWalk(WalkCase):
    def test_the_table_has_every_row(self):
        code = f"import {{ ROWS }} from {json.dumps(WALKS)}; console.log(JSON.stringify(ROWS));"
        out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=True, timeout=60)
        self.assertEqual({s: list(r) for s, r in json.loads(out.stdout).items()}, {s: list(r) for s, r in RIGHT.items()})

    def test_a_right_walk_of_every_example_is_right(self):
        for slug, got in zip(RIGHT, run_all([{"slug": s} for s in RIGHT])):
            with self.subTest(slug):
                self.assertEqual(verdicts(got), {k: "right" for k in RIGHT[slug]}, got["lines"])
                self.assertEqual(len(got["lines"]), len(RIGHT[slug]))

    def test_the_commands_come_in_order_and_the_walk_stops_at_its_end(self):
        for slug, got in zip(RIGHT, run_all([{"slug": s} for s in RIGHT])):
            made = [c["name"] for c in got["calls"] if c["name"] not in ("read", "wait")]
            want = [name for key, said in RIGHT[slug].items() for name in {
                "next": ["focusNext"], "step": ["arm", "activate", "readState"], "turn": ["readState", "readState"],
                "walk": ["movePrevious" if said[:1] == BACK[:1] else "moveNext"] + ["moveNext"] * (len(said) - 1)}[key]]
            self.assertEqual(made, ["click", *([] if "next" in RIGHT[slug] else ["startOnBack"]), *want])

    def test_an_end_heard_late_stops_the_walk(self):
        # In the read before what would be the next move: that is not made.
        slug = "bad-dots-only"
        got = run(slug, say={"walk": [*SOUP[:-1], [""] * 23 + ["Saved: none"], "Page 2 of 3"]})
        self.assertEqual(verdicts(got), {"next": "right", "walk": "right"}, got["lines"])

    def test_a_phrase_between_two_moves_is_the_walks(self):
        # Said as a move's time ends: heard in its last read, in the one
        # before the next move, or after that. Never too late to count.
        for slug in ("good-material", "bad-dots-only"):
            scenarios = [{"slug": slug, "after": ms} for ms in range(1100, 1300, 10)]
            for sc, got in zip(scenarios, run_all(scenarios)):
                with self.subTest(slug=slug, after=sc["after"]):
                    self.assertEqual(verdicts(got)["walk"], "right", got["lines"])
                    self.assertNotIn("later: ", got["lines"][-1])
                    # Once the end has been heard, no move is made.
                    end = next(i for i, c in enumerate(got["calls"]) if c["name"] == "read" and c["gave"] == "Saved: none")
                    self.assertNotIn("moveNext", [c["name"] for c in got["calls"][end:]])

    def test_a_walk_that_never_ends_is_stopped(self):
        got = run("good-material", say={"walk": [f"Item {i}" for i in range(40)]})
        self.assertEqual(sum(c["name"] in ("moveNext", "movePrevious") for c in got["calls"]), 15)
        self.assert_fails(got, "good-material", "walk")

    def test_a_position_that_is_not_read_is_missed(self):
        # The step ends on "Slide 2 of 5", heard or taken away again.
        slug = "good-material"
        for step in ([TWO], [TWO, ""], [TWO, HINT]):
            for walk in ([*BACK, "", *OMELETTE], [*BACK, *OMELETTE], [BACK[0], "", TWO, *OMELETTE], ["", *BACK[1:], TWO, *OMELETTE]):
                with self.subTest(step=step, walk=walk):
                    got = run(slug, say={"step": step, "walk": walk})
                    if step[-1] == HINT and walk[0] == "":
                        # Previous slide may have given that hint and no more.
                        self.assertEqual(verdicts(got)["walk"], "incomplete", got["lines"])
                    else:
                        self.assert_fails(got, slug, "walk")
            got = run(slug, say={"step": step})
            self.assertEqual(set(verdicts(got).values()), {"right"}, got["lines"])

    def test_the_stops_own_hints_are_shown_and_change_nothing(self):
        for i in range(3):
            for slug, key in every_row():
                if key == "walk":
                    said = [[p, ON[stop_of(p)][min(i, len(ON[stop_of(p)]) - 1)]] for p in RIGHT[slug][key]]
                else:
                    said = [ON["button"][i], *RIGHT[slug][key], ON["button"][(i + 1) % 3]]
                with self.subTest(i=i, row=f"{slug}-{key}"):
                    got = run(slug, say={key: said})
                    self.assertEqual(set(verdicts(got).values()), {"right"}, got["lines"])
                    self.assertIn("You are currently", "".join(got["lines"]))
                    # Late, it is still that of the stop read last.
                    if key == "walk":
                        got = run(slug, late={key: ON[stop_of(RIGHT[slug][key][-1])][0]})
                        self.assertEqual(set(verdicts(got).values()), {"right"}, got["lines"])
                        self.assertIn("later: ", got["lines"][-1])

    def test_a_hint_that_names_another_role(self):
        """Before the row's own words it may be the row before's. After
        them, or late, it is this row's, and wrong."""
        for hint in OTHER:
            for slug, key in every_row():
                if key == "turn":
                    continue
                own = RIGHT[slug][key]
                first = [[hint, own[0]], *own[1:]] if key == "walk" else [hint, *own]
                with self.subTest(hint=hint, row=f"{slug}-{key}"):
                    got = run(slug, say={key: first})
                    self.assertEqual(verdicts(got)[key], "right", got["lines"])
                    self.assertIn(hint, "".join(got["lines"]))
                    for i in range(len(own)):
                        after = [*own[:i], [own[i], hint], *own[i + 1:]] if key == "walk" else [*own[:i + 1], hint, *own[i + 1:]]
                        if own[i] != HINT:
                            self.assert_fails(run(slug, say={key: after}), slug, key)
                    self.assert_fails(run(slug, say={key: [*own[:-1], f"{own[-1]} {hint}"]}), slug, key)
                    self.assert_fails(run(slug, late={key: hint}), slug, key)

    def test_a_notification_between_changes_nothing_of_that(self):
        for between in (NOTIFICATION, f"Next slide button {NOTIFICATION}"):
            with self.subTest(between):
                self.assert_fails(run("good-material", say={"next": [*NEXT, between, LIST]}), "good-material", "next")
                got = run("good-material", say={"next": [*NEXT, between]})
                self.assertNotIn("wrong", verdicts(got).values(), got["lines"])

    def test_a_row_with_only_a_hint_is_incomplete(self):
        for hint in (HINT, *OTHER):
            for slug, key in (("good-material", "next"), ("good-material", "step"), ("bad-no-stop", "next")):
                with self.subTest(hint=hint, row=f"{slug}-{key}"):
                    for late in ({}, {"late": {key: hint}}):
                        got = run(slug, say={key: [hint]}, **late)
                        self.assertEqual(verdicts(got)[key], "incomplete", got["lines"])
        # A turn requires no speech: another of the button's own hints is right.
        other = ON["button"][1]
        self.assertEqual(verdicts(run("bad-no-stop", say={"turn": [other]}))["turn"], "right")
        for hint in OTHER:
            for more in ({"say": {"turn": [hint]}}, {"late": {"turn": hint}}):
                got = run("bad-no-stop", **more)
                self.assertEqual(verdicts(got)["turn"], "incomplete", got["lines"])
                self.assert_rescued(got, "bad-no-stop")
        self.assertEqual(verdicts(run("bad-no-stop", late={"turn": other}))["turn"], "right")


@unittest.skipUnless(NODE, "needs node")
class WhatIsWrongStaysWrong(WalkCase):
    def test_a_wrong_phrase_at_every_moment(self):
        """From the first action to the last read, with every call slow, and
        failing: it is in the record of the row it belongs to, once, and
        that row is wrong."""
        scenarios = [{"slug": s, "mode": "moments", "x": WRONG, "every": 350} for s in RIGHT]
        scenarios.append({"slug": "bad-dots-only", "mode": "moments", "x": WRONG, "every": 1150, "polls": True})
        for sc, got in zip(scenarios, run_all(scenarios)):
            with self.subTest(slug=sc["slug"], polls=sc.get("polls", False)):
                self.assertEqual(got["nBad"], 0, json.dumps(got["bad"], indent=1))
                self.assertGreater(got["heardIn"], 100)

    def test_a_hint_or_a_notification_at_every_moment(self):
        scenarios = [{"slug": s, "mode": "moments", "x": x, "every": 700, "harmless": kind}
                     for s in RIGHT for x, kind in (
                         (AREA, "hint"), (LIST, "role"), (NOTIFICATION, "notification"), (f"Slide 2 of 5 {NOTIFICATION}", "notification"))]
        for sc, got in zip(scenarios, run_all(scenarios)):
            with self.subTest(slug=sc["slug"], x=sc["harmless"]):
                self.assertEqual(got["nBad"], 0, json.dumps(got["bad"], indent=1))
                self.assertGreater(got["heardIn"], 50)

    def test_whatever_is_heard_after_a_wrong_row(self):
        for slug, key in every_row():
            state = {"position": "Slide 1 of 5"} if key == "turn" else {}
            silent = [""] * len(RIGHT[slug][key])
            own = "Slide 2 of 5" if key in ("step", "turn") else "Next slide button"
            for late in (None, NOTIFICATION, f"{own} {NOTIFICATION}", ON["button"][1], own):
                with self.subTest(row=f"{slug}-{key}", late=late):
                    more = {} if late is None else {"late": {key: late}}
                    if key == "walk":
                        # Not silent to its end, which the walk goes on to look for.
                        said = [*RIGHT[slug][key][:-2], WRONG, RIGHT[slug][key][-1]]
                    else:
                        said = silent
                    got = run(slug, say={key: said}, state=state, **more)
                    line = next(l for l in got["lines"] if f"{slug}-{key} [" in l)
                    self.assertEqual("later: " in line, late is not None, line)
                    self.assertNotIn("ZEBRA", "".join(got["lines"]))
                    if late not in (None, own) and key in ("next", "step"):
                        # Only hints or notifications: no proof of silence.
                        self.assertEqual(verdicts(got)[key].split("-")[0], "incomplete", got["lines"])
                        self.assert_rescued(got, slug)
                    else:
                        self.assert_fails(got, slug, key)

    def test_late_speech_never_supplies_what_is_missing(self):
        got = run("good-material", say={"step": []}, late={"step": TWO})
        self.assert_fails(got, "good-material", "step")

    def test_a_wrong_state_before_every_call_that_can_fail(self):
        for slug, key, state in (
                ("good-material", "step", {"focus": "outside"}), ("good-material", "step", {"position": "Slide 3 of 5"}),
                ("good-material", "step", {"slide": "Lentil soup and Herb omelette"}),
                ("bad-no-stop", "turn", {"position": "Slide 1 of 5"}), ("bad-no-stop", "turn", {"slide": "Lentil soup"}),
                ("bad-no-stop", "turn", {"slide": ""}), ("bad-no-stop", "turn", {"focus": "outside"})):
            whole = run(slug, state=state)
            self.assert_fails(whole, slug, key)
            made = whole["calls"]
            # The reading that showed it: a turn's second. A third may follow.
            reads = 1 if key == "step" else 2
            seen = [i for i, c in enumerate(made) if c["name"] == "readState"][reads - 1]
            # Every tenth poll, and every other call.
            at = [i for i, c in enumerate(made) if c["name"] not in ("read", "wait") or i % 10 == 0]
            # The walk goes on to read the page after a poll has failed: what
            # counts is whether the state was read, not which call failed.
            for i, got in zip(at, run_all([{"slug": slug, "state": state, "failAt": i} for i in at])):
                with self.subTest(slug=slug, state=state, fails=f"call {i}, {made[i]['name']}"):
                    read = [c for c in got["calls"] if c["name"] == "readState" and not c["failed"]]
                    self.assertEqual(verdicts(got).get(key) == "wrong", len(read) >= reads, got["lines"])
                    if i > seen:
                        self.assertGreaterEqual(len(read), reads)

    def test_a_required_phrase_that_is_passed_over(self):
        """Wrong from the phrase that passes it over on: the walk then fails
        at its next wait or read, and the retry hides nothing."""
        for slug, rows in RIGHT.items():
            if "walk" not in rows:
                continue
            own = rows["walk"]
            head = len(HEAD) if slug == "bad-swipe-only" else 0

            def stopped_after(said, phrase, **more):
                """The walk that says `said`, failing right after the read that gave `phrase`."""
                calls = run(slug, say={"walk": said}, **more)["calls"]
                begun = next(i for i, c in enumerate(calls) if c["name"] in ("movePrevious", "moveNext"))
                read = next(i for i, c in enumerate(calls) if i > begun and c["name"] == "read" and c["gave"] == phrase)
                got = run(slug, say={"walk": said}, failAt=read + 1, **more)
                self.assertIn(calls[read + 1]["name"], ("read", "wait"))
                self.assertIsNotNone(got["error"])
                return got

            for i in range(head, len(own) - 1):
                then = own[i + 1]
                # Previous slide comes after the step's hint, which could be
                # its own: only missing. (Below, a lost stop with that hint.)
                hinted = i == 0 and "step" in rows
                with self.subTest(slug=slug, left_out=own[i]):
                    got = stopped_after([*own[:i], *own[i + 1:]], then)
                    if hinted:
                        self.assertEqual(verdicts(got)["walk"], "incomplete", got["lines"])
                    else:
                        self.assert_fails(got, slug, "walk")
                    # What a notification took the place of proves nothing.
                    for note in (NOTIFICATION, f"{own[i]} {NOTIFICATION}"):
                        got = stopped_after([*own[:i], [note, then], *own[i + 2:]], then)
                        self.assertEqual(verdicts(got)["walk"].split("-")[0], "incomplete", got["lines"])
                        self.assert_rescued(got, slug)
                    # One after it changes nothing.
                    got = run(slug, say={"walk": [*own[:i], [then, NOTIFICATION], *own[i + 2:]]})
                    if hinted:
                        self.assertEqual(verdicts(got)["walk"], "incomplete-notification", got["lines"])
                    else:
                        self.assert_fails(got, slug, "walk")
            for i, phrase in enumerate(own[:-1]):
                with self.subTest(slug=slug, right_up_to=phrase):
                    got = stopped_after(own, phrase)
                    self.assertEqual(verdicts(got)["walk"], "incomplete", got["lines"])
                    self.assert_rescued(got, slug)

    def test_an_early_notification_excuses_nothing_later(self):
        """The judge alone: the walk ends at the notification. It excuses only
        what is missing between the phrases on either side of it."""
        walk = RIGHT["good-material"]["walk"]
        for note in (NOTIFICATION, f"{walk[0]} {NOTIFICATION}"):
            for out in walk[2:-1]:
                left = [p for p in walk if p != out]
                at = walk.index(out)
                with self.subTest(note=note, left_out=out):
                    self.assert_fails(judged("good-material", "walk", [walk[0], note, *left[1:]]), "good-material", "walk")
                    self.assert_fails(judged("good-material", "walk", [note, *left]), "good-material", "walk")
                    self.assert_rescued(judged("good-material", "walk", [*left[:at], note, *left[at:]]), "good-material")

    def test_a_slide_that_is_not_the_positions(self):
        """A right page shows that for a moment as a turn begins; twice, half
        a second or more apart, it is wrong."""
        slug = "bad-no-stop"
        gap = {"position": "Slide 3 of 5"}  # with "Herb omelette"
        fits = {"position": "Slide 3 of 5", "slide": "Bean chilli"}
        got = run(slug, state=gap, again=fits)
        self.assertEqual(verdicts(got)["turn"], "right", got["lines"])
        self.assertIn("[Slide 1 of 5: Lentil soup, then Slide 3 of 5: Herb omelette; focus on Next slide; "
                      "read again, Slide 3 of 5: Bean chilli]", line_of(got, "turn"))
        reads = [c for c in got["calls"] if c["name"] == "readState"]
        self.assertEqual(len(reads), 3)
        self.assertGreaterEqual(reads[2]["began"] - reads[1]["ended"], 500)
        # The same position still, whatever its slide: no further reading.
        for again in (gap, {**gap, "slide": "Apple crumble"}, {**gap, "slide": "Fish pie"}):
            with self.subTest(again=again):
                got = run(slug, state=gap, again=again)
                self.assertEqual(sum(c["name"] == "readState" for c in got["calls"]), 3)
                self.assert_fails(got, slug, "turn")
        for again in ("Herb omelette and Bean chilli", ""):
            with self.subTest(again=again):
                got = run(slug, state=gap, again={**gap, "slide": again})
                self.assertEqual(verdicts(got)["turn"], "incomplete", got["lines"])
                self.assert_rescued(got, slug)
        got = run(slug, state=gap, again=fits, fail=["readState", 2])
        self.assertEqual(verdicts(got)["turn"], "incomplete", got["lines"])
        self.assertIsNotNone(got["error"])
        # What the first of the two shows to be wrong stays so.
        for fault in ({"focus": "outside"}, {"slide": "Lentil soup"}):
            for more in ({}, {"fail": ["readState", 2]}):
                with self.subTest(fault=fault, more=more):
                    self.assert_fails(run(slug, state={**gap, **fault}, again=fits, **more), slug, "turn")
        # A later turn's first moment, one turn or two on: read again.
        later = {"position": "Slide 4 of 5", "slide": "Bean chilli"}
        last = {"position": "Slide 5 of 5", "slide": "Tomato pasta"}
        fits = {"position": "Slide 5 of 5", "slide": "Apple crumble"}
        for again, reads in (([later, fits], 4), ([later, last, fits], 5)):
            for ms in (30, 3500):
                with self.subTest(again=again, ms=ms):
                    got = run(slug, state=gap, again=again, readMs=ms)
                    self.assertEqual(verdicts(got)["turn"], "right", got["lines"])
                    self.assertEqual(sum(c["name"] == "readState" for c in got["calls"]), reads)
        self.assertIn("read again, Slide 4 of 5: Bean chilli; read again, Slide 5 of 5: Tomato pasta; read again, "
                      "Slide 5 of 5: Apple crumble]", line_of(got, "turn"))
        # A new one at every reading proves nothing: three more, and no end.
        got = run(slug, state=gap, again=[later, last, {"position": "Slide 2 of 5", "slide": "Lentil soup"}, fits])
        self.assertEqual(verdicts(got)["turn"], "incomplete", got["lines"])
        self.assertEqual(sum(c["name"] == "readState" for c in got["calls"]), 5)
        self.assert_rescued(got, slug)
        # A slide that is stuck is wrong, in a slow browser and later too.
        for again in ({"position": "Slide 3 of 5"}, {"position": "Slide 4 of 5"}, [later, {**last, "slide": "Bean chilli"}],
                      [later, {**later, "slide": "Fish pie"}]):
            for ms in (30, 3500):
                with self.subTest(stuck=again, ms=ms):
                    self.assert_fails(run(slug, state=gap, again=again, readMs=ms), slug, "turn")
        # The slide stays while the position goes on.
        got = run(slug, state=gap, again=[{"position": f"Slide {n} of 5"} for n in (4, 5, 1)])
        self.assertEqual(sum(c["name"] == "readState" for c in got["calls"]), 3)
        self.assert_fails(got, slug, "turn")
        # Wrong is final, whatever else fails from the first reading on.
        calls = run(slug, state=gap, again=gap)["calls"]
        reads = [i for i, c in enumerate(calls) if c["name"] == "readState"]
        for i in range(reads[1] + 1, len(calls)):
            if i == reads[2]:
                continue
            got = run(slug, state=gap, again=gap, failAt=i)
            with self.subTest(fails=calls[i]["name"], at=i):
                self.assertIsNotNone(got["error"])
                self.assert_fails(got, slug, "turn")
        # But a listener that has given up does not wait. A reading made at
        # once, in the same moment of a right page, would prove nothing.
        got = run(slug, state=gap, again=gap, deaf=True)
        self.assertIsNotNone(got["error"])
        self.assertEqual(verdicts(got)["turn"], "incomplete", got["lines"])
        self.assert_rescued(got, slug)
        # A move under way is not judged on it, and needs no third reading.
        got = run(slug, state={**gap, "slide": "Herb omelette and Bean chilli"})
        self.assertEqual(verdicts(got)["turn"], "right", got["lines"])
        self.assertEqual(sum(c["name"] == "readState" for c in got["calls"]), 2)

    def test_a_silent_row_before_every_call_that_can_fail(self):
        slug = "good-material"
        whole = run(slug, say={"next": []})
        self.assert_fails(whole, slug, "next")
        made = whole["calls"]
        arm = next(i for i, c in enumerate(made) if c["name"] == "arm")
        for name in ("focusNext", "arm", "activate", "readState", "movePrevious", "moveNext"):
            with self.subTest(fails=name):
                got = run(slug, say={"next": []}, fail=[name, 0])
                # Its own command failed: nothing heard proves nothing.
                self.assertEqual(verdicts(got).get("next"), "incomplete" if name == "focusNext" else "wrong", got["lines"])
        # Up to the last read before the next row, a hint could still come.
        for i in range(arm - 6, arm):
            with self.subTest(fails=f"call {i}, {made[i]['name']}"):
                got = run(slug, say={"next": []}, failAt=i)
                self.assertEqual(verdicts(got).get("next"), "incomplete", got["lines"])
                self.assert_rescued(got, slug)

    def test_said_and_replaced_while_the_command_runs(self):
        for slug, key in every_row():
            if key == "turn":
                continue
            with self.subTest(row=f"{slug}-{key}"):
                self.assert_fails(run(slug, during={key: [WRONG, HINT]}), slug, key)
                self.assert_fails(run(slug, during={key: [WRONG, HINT]}, failsAfter=key), slug, key)

    def test_said_after_a_command_failed(self):
        for key in ("next", "step"):
            with self.subTest(key):
                got = run("good-material", say={key: [*RIGHT["good-material"][key], WRONG]}, failsAfter=key)
                self.assertEqual(got["error"], "AppleScript failed")
                self.assert_fails(got, "good-material", key)


@unittest.skipUnless(NODE, "needs node")
class AWalkThatLostItsPlace(WalkCase):
    """A notification, or a lone hint, may have taken the place of a stop's
    words: no further move, and nothing wrong for good."""

    def moves(self, got):
        return sum(c["name"] in ("moveNext", "movePrevious") for c in got["calls"])

    def test_a_notification_on_the_last_stop(self):
        # What S06's and V06's recordings have after it. Where the walk goes
        # on past the slides, it is the carousel's end.
        for slug, rows in RIGHT.items():
            if "walk" not in rows:
                continue
            *own, end = rows["walk"]
            after = [WRONG]  # No move is made to it.
            if end == "Saved: none":
                own.append("end of Recipes of the week group")
            for note in (NOTIFICATION, f"{end} {NOTIFICATION}"):
                with self.subTest(slug=slug, note=note):
                    got = run(slug, say={"walk": [*own, note, *after]})
                    self.assertEqual(verdicts(got)["walk"], "incomplete-notification", got["lines"])
                    self.assertEqual(self.moves(got), len(own) + 1)
                    self.assert_rescued(got, slug)

    def test_a_notification_anywhere_ends_the_moves(self):
        for slug, rows in RIGHT.items():
            for i, phrase in enumerate(rows.get("walk", [])):
                said = [*rows["walk"][:i], [phrase, NOTIFICATION], *rows["walk"][i + 1:]]
                with self.subTest(slug=slug, at=phrase):
                    got = run(slug, say={"walk": said})
                    self.assertEqual(self.moves(got), i + 1)
                    self.assert_rescued(got, slug)

    def test_a_move_that_brings_only_a_hint(self):
        """F04's (docs/evidence/probes/f04/voiceover_web_button_help.log.txt:44)
        and F11's (probes/f11/voiceover-web-full-run-fail.md.txt:46, 60): the
        words are lost and the stop's hint alone is heard."""
        for slug, rows in RIGHT.items():
            own = rows.get("walk", [])
            for i, phrase in enumerate(own):
                hint = ON[stop_of(phrase)][0]
                ways = [([], hint)]
                if i > 0:  # The hint of the stop before it, late.
                    ways.append(([], ON[stop_of(own[i - 1])][0]))
                if phrase == "Saved: none":
                    ways.append((["end of Recipes of the week group"], hint))
                for before, hint in ways:
                    said = [*own[:i], *before, hint, *own[i + 1:]]
                    with self.subTest(slug=slug, lost=phrase, before=before, hint=hint):
                        got = run(slug, say={"walk": said})
                        self.assertEqual(verdicts(got)["walk"], "incomplete", got["lines"])
                        # The step ends on the button's hint: the same one
                        # again is not heard as new, and the walk goes on.
                        if i > 0 or "step" not in rows or hint != HINT:
                            self.assertEqual(self.moves(got), i + len(before) + 1)
                        self.assert_rescued(got, slug)

    def test_a_lost_stop_whose_hint_is_the_phrase_before_it(self):
        """The listener hands on only what differs, so nothing is heard of
        the stop: it is missing, and not passed over."""
        for slug in ("good-widgets", "good-material"):
            own = RIGHT[slug]["walk"]
            for name, said in {
                "Previous slide, after the step's hint": [HINT, *own[1:]],
                "Next slide, after Previous slide's": [[own[0], HINT], HINT, *own[2:]],
                "both buttons": [HINT, HINT, *own[2:]],
            }.items():
                with self.subTest(slug=slug, lost=name):
                    got = run(slug, say={"walk": said})
                    self.assertEqual(verdicts(got), {"next": "right", "step": "right", "walk": "incomplete"}, got["lines"])
                    self.assertIn("not heard, after a hint that may be its own", got["lines"][-1])
                    self.assert_rescued(got, slug)
        # The hint names another role, or was not the last phrase, or was read
        # together with the stop's words, which differs from a hint alone.
        own = RIGHT["good-widgets"]["walk"]
        for said in ([*own[:2], ["Slide 2 of 5", ON["text"][0]], *own[4:]], [[own[0], HINT], [own[1], HINT], *own[3:]],
                     [[HINT, own[0]], *own[2:]], [f"{own[0]} {HINT}", *own[2:]]):
            with self.subTest(said=said):
                self.assert_fails(run("good-widgets", say={"walk": said}), "good-widgets", "walk")

    def test_a_control_that_is_really_silent_cannot_pass(self):
        slug = "good-widgets"
        own = RIGHT[slug]["walk"]
        got = run(slug, say={"walk": ["", *own[1:]]})
        self.assertEqual(verdicts(got)["walk"], "incomplete", got["lines"])
        self.assert_never_passes(got, slug)

    def test_a_silent_step_after_the_buttons_own_hint(self):
        """The button's hint again would not be heard as new."""
        for slug in ("good-widgets", "good-material"):
            with self.subTest(slug):
                got = run(slug, say={"next": [*NEXT, HINT], "step": []})
                self.assertEqual(verdicts(got), {"next": "right", "step": "incomplete", "walk": "right"}, got["lines"])
                self.assert_never_passes(got, slug)
                # After words, or a hint that no button gives, it is wrong.
                self.assert_fails(run(slug, say={"next": NEXT, "step": []}), slug, "step")
                got = run(slug, say={"next": [ON["text"][0], *NEXT], "step": []})
                self.assert_fails(got, slug, "step")

    def test_a_silent_row_whose_hint_comes_late(self):
        """Incomplete, as with the hint in time. Words that come late are
        too late, and wrong ones wrong."""
        for slug, key in every_row():
            if key not in ("next", "step"):
                continue
            for hint in (HINT, OTHER[0], OTHER[-1]):
                with self.subTest(row=f"{slug}-{key}", hint=hint):
                    got = run(slug, say={key: []}, late={key: hint})
                    self.assertIn("later: ", "".join(got["lines"]))
                    self.assertEqual(verdicts(got)[key], "incomplete", got["lines"])
                    self.assert_never_passes(got, slug)
            for late in ({}, {"late": {key: RIGHT[slug][key][0]}}, {"late": {key: WRONG}}, {"late": {key: f"{WRONG} {HINT}"}}):
                with self.subTest(row=f"{slug}-{key}", late=late):
                    self.assert_fails(run(slug, say={key: []}, **late), slug, key)

    def test_hints_and_notifications_alone_on_both_sides_of_the_closing_read(self):
        """A silent close, then a notification, with a hint before it or
        after it, or a part of that in time: incomplete, and a right retry
        passes. A page that is wrong beside it fails the run."""
        mixed = f"Next slide button {NOTIFICATION}"
        for slug, key in every_row():
            if key == "turn":
                continue
            for said in ([NOTIFICATION], [HINT, NOTIFICATION], [NOTIFICATION, HINT], [mixed], [HINT, mixed]):
                for k in range(len(said) + 1):
                    # A walk closes silent after three silent moves, bad-no-stop's
                    # after one; late is then what comes in the wait after the
                    # last, or after it.
                    in_time = [*([] if slug == "bad-no-stop" else ["", ""]), said[:k]] if key == "walk" else said[:k]
                    for by in (125, 2400, 6000) if key == "walk" else (125,):
                        way = {"say": {key: in_time}, "lateBy": by, **({"late": {key: said[k:]}} if said[k:] else {})}
                        with self.subTest(row=f"{slug}-{key}", way=way):
                            got = run(slug, **way)
                            self.assertEqual(verdicts(got)[key].split("-")[0], "incomplete", got["lines"])
                            self.assertNotIn("ZEBRA", "".join(got["lines"]))
                            self.assert_rescued(got, slug)
                            if key == "step":
                                self.assert_fails(run(slug, state={"position": "Slide 3 of 5"}, **way), slug, key)

    def test_silence_is_not_final_before_the_wait_after_it_is_over(self):
        for slug, key, then in (("good-material", "step", "movePrevious"), ("good-material", "next", "arm"), ("bad-no-stop", "next", "readState")):
            calls = run(slug, say={key: []})["calls"]
            command = next(i for i, c in enumerate(calls) if c["name"] == {"next": "focusNext", "step": "activate"}[key])
            after = next(i for i, c in enumerate(calls) if i > command and c["name"] == then)
            for i in (after - 3, after):
                with self.subTest(row=f"{slug}-{key}", fails=i):
                    got = run(slug, say={key: []}, failAt=i)
                    self.assertIsNotNone(got["error"])
                    if i == after:  # The next row had begun: the wait was over.
                        self.assert_fails(got, slug, key)
                    else:
                        self.assertEqual(verdicts(got)[key], "incomplete", got["lines"])
                        self.assert_rescued(got, slug)

    def test_a_walk_ends_after_three_silent_moves(self):
        for slug, rows in RIGHT.items():
            own = rows.get("walk", [])
            for i in range(1, len(own)):
                with self.subTest(slug=slug, silent_from=own[i]):
                    got = run(slug, say={"walk": own[:i]})
                    self.assertEqual(self.moves(got), i + 3)
                    self.assertEqual(verdicts(got)["walk"], "incomplete", got["lines"])
                    self.assert_never_passes(got, slug)
                    # Two do not end it, and a stop passed over is wrong.
                    got = run(slug, say={"walk": [*own[:i], "", "", *own[i:]]})
                    self.assertEqual(verdicts(got)["walk"], "right", got["lines"])
        own = RIGHT["good-material"]["walk"]
        self.assert_fails(run("good-material", say={"walk": [own[0], own[2]]}), "good-material", "walk")

    def test_a_lone_hint_that_names_what_is_not_there(self):
        for slug, rows in RIGHT.items():
            own = rows.get("walk", [])
            # Before the first words a hint can be the row before's.
            for i in range(1, len(own)):
                for hint in OTHER:
                    with self.subTest(slug=slug, lost=own[i], hint=hint):
                        self.assert_fails(run(slug, say={"walk": [*own[:i], hint, *own[i + 1:]]}), slug, "walk")

    def test_only_the_stops_to_the_next_required_one_lend_their_roles(self):
        # Of the position and the text after it no button is near.
        slug = "good-material"
        own = RIGHT[slug]["walk"]
        for i, hint in ((own.index(OMELETTE[0]) + 1, ON["button"][0]), (len(own) - 1, ON["heading 2"][0])):
            with self.subTest(hint):
                self.assert_fails(run(slug, say={"walk": [*own[:i], hint]}), slug, "walk")

    def test_words_that_come_after_a_hint_in_the_same_move(self):
        # The hint of the stop before, late: the move is not lost.
        slug = "good-material"
        own = RIGHT[slug]["walk"]
        said = [own[0]] + [[ON[stop_of(a)][0], b] for a, b in zip(own, own[1:])]
        got = run(slug, say={"walk": said})
        self.assertEqual(verdicts(got)["walk"], "right", got["lines"])


@unittest.skipUnless(NODE, "needs node")
class TheWaitBeforeEachCommand(WalkCase):
    """speech_end.js's, on a VoiceOver that takes a stop's words back if the
    command came too early."""

    def without_the_wait(self, folder, n):
        """A copy of the walk in which the wait number `n` is left out, all with None."""
        with open(WALKS, encoding="utf-8") as f:
            source = f.read()
        wait = "const ready = () => end.finished(() => ear.quiet(20, 20));"
        self.assertEqual(source.count(wait), 1)
        self.assertEqual(source.count("await ready();"), 3)
        left_out = "true" if n is None else f"waits++ === {n}"
        source = source.replace(wait, f"let waits = 0; const ready = async () => {{ if (!({left_out})) await end.finished(() => ear.quiet(20, 20)); }};")
        path = os.path.join(folder, f"without_{n}.mjs")
        with open(path, "w", encoding="utf-8") as f:
            f.write(source.replace("from './", f"from '{os.path.dirname(WALKS)}/"))
        return path

    def test_every_command_comes_after_the_hint_of_the_stop_before(self):
        for slug, got in zip(RIGHT, run_all([{"slug": s, "drops": True} for s in RIGHT])):
            with self.subTest(slug):
                self.assertEqual(got["early"], [])
                self.assertEqual(set(verdicts(got).values()), {"right"}, got["lines"])
                # Every command waited: a click, focus on Back, and the rows'.
                self.assertEqual(got["sent"], sum(c["name"] in COMMANDS for c in got["calls"]))
                self.assertEqual(got["notes"], [])

    def test_a_walk_with_no_wait_loses_the_words(self):
        with tempfile.TemporaryDirectory() as folder:
            for slug, got in zip(RIGHT, run_all([{"slug": s, "drops": True} for s in RIGHT],
                                                walks=self.without_the_wait(folder, None))):
                with self.subTest(slug):
                    self.assertGreater(len(got["early"]), 0)
                    self.assertNotEqual(set(verdicts(got).values()), {"right"}, got["lines"])

    def test_each_wait_left_out_is_seen(self):
        with tempfile.TemporaryDirectory() as folder:
            seen = {slug: set() for slug in RIGHT}
            for n in range(20):
                for slug, got in zip(RIGHT, run_all([{"slug": s, "drops": True} for s in RIGHT],
                                                    walks=self.without_the_wait(folder, n))):
                    seen[slug] |= {tuple(e) for e in got["early"]}
            for slug, got in zip(RIGHT, run_all([{"slug": s, "drops": True} for s in RIGHT])):
                with self.subTest(slug):
                    # All but the first command, by number, and the move after
                    # the turn, whose five seconds are longer than any hint takes.
                    self.assertEqual(sorted(n for n, _ in seen[slug]), list(range(1, got["sent"] - ("turn" in RIGHT[slug]))))

    def test_a_wait_with_no_hint_ends_at_its_limit_and_is_noted(self):
        for slug, got in zip(RIGHT, run_all([{"slug": s, "noHints": True, "say": {"next": NEXT, "step": [TWO]}} for s in RIGHT])):
            with self.subTest(slug):
                # With no hint the last words before the turn could be said again unheard.
                self.assertEqual(verdicts(got), {k: "incomplete" if k == "turn" else "right" for k in RIGHT[slug]}, got["lines"])
                # One for each command, counted from when it was sent: so every
                # command is noted. In bad-no-stop one more, after the turn.
                sent = sum(c["name"] in COMMANDS for c in got["calls"])
                self.assertEqual(len(got["notes"]), sent + (slug == "bad-no-stop"), got["notes"])
                for note, since in got["notes"]:
                    self.assertIn(f"no help {since} ms after the command", note)

    def test_a_false_hint_after_the_last_row_has_closed(self):
        """2.4 s after it: the walk still listens, for the last stop's hint."""
        for slug, rows in RIGHT.items():
            if "walk" in rows:
                for hint in OTHER:
                    with self.subTest(slug=slug, hint=hint):
                        got = run(slug, late={"walk": hint}, lateBy=2400)
                        self.assertIn("later: ", got["lines"][-1])
                        self.assert_fails(got, slug, "walk")

    def test_a_clock_that_ticks_between_any_two_looks_at_it(self):
        """The listener's `quiet` then makes no read if it is given 1 ms, and
        the wait stops the attempt."""
        for slug, got in zip(RIGHT, run_all([{"slug": s, "ticks": True} for s in RIGHT])):
            with self.subTest(slug):
                self.assertIsNone(got["error"], got["lines"])
                self.assertEqual(verdicts(got), {k: "right" for k in RIGHT[slug]}, got["lines"])

    def test_a_slow_start_does_not_use_the_wait_up(self):
        for slug, call in (("good-material", "click"), ("bad-swipe-only", "click"), ("bad-swipe-only", "startOnBack")):
            with self.subTest(slug=slug, call=call):
                names = [c["name"] for c in run(slug, drops=True)["calls"]]
                got = run(slug, drops=True, slowAt=names.index(call), slow=4000)
                self.assertEqual(got["early"], [])
                self.assertEqual(set(verdicts(got).values()), {"right"}, got["lines"])

    def test_the_time_limit_holds_the_longest_walk(self):
        """Every stop that is allowed, more up to the limit of the moves, and
        no hint anywhere, so that every wait lasts to its limit."""
        code = f"import {{ TIME_LIMIT, MOVES }} from {json.dumps(WALKS)}; console.log(JSON.stringify([TIME_LIMIT, MOVES]));"
        limit, moves = json.loads(subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True,
                                                 check=True, timeout=60).stdout)
        for slug, first, (name, text, save, saved) in (
                ("bad-swipe-only", [*HEAD, "Recipes of the week group", "Slide 1 of 5"], SOUP), ("good-material", [*BACK, TWO], OMELETTE)):
            with self.subTest(slug):
                stops = [*first, name, text, save, f"end of {name}", "end of Recipes of the week group"]
                spare = moves - len(stops) - 1
                said = [p for i, stop in enumerate(stops) for p in ([stop, ""] if 2 <= i < 2 + spare else [stop])] + [saved]
                # "": nothing new, which costs the limit of the words before.
                said = [p or [] for p in said]
                got = run(slug, say={"walk": said, "step": [TWO]}, hearMs=1300, noHints=True)
                self.assertEqual(sum(c["name"] in ("moveNext", "movePrevious") for c in got["calls"]), moves)
                # The rest is for the page, VoiceOver's start and the lookup of Back.
                self.assertLess(got["end"], limit - 60000)
                self.assertLess(limit, 6 * 60 * 1000)


@unittest.skipUnless(NODE, "needs node")
class ASilentTurn(WalkCase):
    """The one row that is right with nothing heard. VoiceOver's last phrase
    before it is the button's hint, so if words and that hint were said between
    two reads, nothing would look new."""

    slug = "bad-no-stop"

    def test_words_that_the_reads_may_have_missed_are_no_silence(self):
        words = "Slide 3 of 5"
        # The reads of 2.5 s, and the words at each moment between two of them.
        said = [{"slug": self.slug, "hearMs": 2500, "turnAt": [[words, 300 + ms], [HINT, 2000 + ms]]} for ms in range(0, 2600, 100)]
        missed = 0
        for sc, got in zip(said, run_all(said)):
            with self.subTest(at=sc["turnAt"][0][1]):
                line = line_of(got, "turn")
                missed += words not in line
                self.assertEqual(verdicts(got), {"next": "right", "turn": "wrong" if words in line else "incomplete", "walk": "right"}, got["lines"])
                if words not in line:
                    self.assertIn("the reads were so far apart", line)
                    self.assert_rescued(got, self.slug)
        self.assertGreater(missed, 5)
        # With reads as in the probe of the lost words, the words are heard.
        said = [{**sc, "hearMs": 95} for sc in said]
        for got in run_all(said):
            self.assertEqual(verdicts(got), {"next": "right", "turn": "wrong", "walk": "right"}, got["lines"])

    def test_silence_is_right_only_where_the_reads_were_close_together(self):
        for slow, verdict in [
                ({}, "right"),
                # One read as slow as the probe's slowest; one slower; two on end.
                ({"turn": [2000, 1200]}, "right"), ({"turn": [2000, 1500]}, "incomplete"),
                ({"turn": [2000, 700, 2]}, "incomplete"), ({"turn": [2000, 2500]}, "incomplete"),
                # As the turn begins, as it closes, and in the wait after it.
                ({"turn": [0, 2500]}, "incomplete"), ({"turn": [4900, 2500]}, "incomplete"),
                ({"turn": [5300, 2500]}, "incomplete"), ({"turn": [6500, 2500]}, "incomplete"),
                # In the row before, over by then: no matter.
                ({"next": [500, 2500]}, "right")]:
            with self.subTest(slow=slow):
                got = run(self.slug, hearMs=95, slowReads=slow)
                self.assertEqual(verdicts(got), {"next": "right", "turn": verdict, "walk": "right"}, got["lines"])
        # A read under way when the turn begins counts from its beginning.
        said = [{"slug": self.slug, "hearMs": 95, "slowReads": {"next": [at, 2500]}} for at in range(3000, 7000, 100)]
        seen = {verdicts(got)["turn"] for got in run_all(said)}
        self.assertEqual(seen, {"right", "incomplete"})

    def test_silence_with_a_dead_capture_is_no_pass(self):
        """From the turn on, or from its end, every read gives the phrase that
        the last one gave: the hint, nothing, or words. The turn cannot tell
        that from silence. The move after it can: nothing is heard, and the
        attempt is made again."""
        for before, turn in (([*NEXT, HINT], "right"), ([*NEXT, ""], "right"), (NEXT, "incomplete")):
            for dead in (1, 2):
                with self.subTest(before=before, dead=dead):
                    got = run(self.slug, say={"next": before}, dead=dead)
                    self.assertEqual(verdicts(got), {"next": "right", "turn": turn, "walk": "incomplete"}, got["lines"])
                    self.assertIn("(nothing new) (incomplete: nothing was heard on its one move;", line_of(got, "walk"))
                    self.assert_never_passes(got, self.slug)
        # The same with a capture that works.
        got = run(self.slug)
        self.assertEqual(verdicts(got), {"next": "right", "turn": "right", "walk": "right"}, got["lines"])
        self.assertIn("| Previous slide button (right: as expected)", line_of(got, "walk"))

    def test_one_move_follows_the_turn(self):
        """Where that move is not heard, a second would read Next slide, or
        the position if the key was lost, and neither is in the list: wrong
        for good, and nothing on the page is."""
        for then in ("Next slide button", "Slide 3 of 5"):
            for lost in ("", HINT, ON["button"][1], NOTIFICATION):
                with self.subTest(lost=lost, then=then):
                    got = run(self.slug, say={"walk": [lost, then]})
                    self.assertEqual([c["name"] for c in got["calls"] if c["name"].startswith("move")], ["movePrevious"])
                    self.assertEqual(verdicts(got)["walk"].split("-")[0], "incomplete", got["lines"])
                    self.assert_never_passes(got, self.slug)
            # Heard on that move, they are wrong.
            self.assert_fails(run(self.slug, say={"walk": [then]}), self.slug, "walk")
        # Heard at any time until the wait after the move is over, it counts.
        for ms in range(0, 6000, 250):
            with self.subTest(after=ms):
                got = run(self.slug, after=ms)
                self.assertEqual(verdicts(got), {"next": "right", "turn": "right", "walk": "right"}, got["lines"])

    def test_the_move_after_it_mends_nothing_of_the_turn(self):
        """What the turn has late is the turn's, and wrong; and the page,
        which goes on changing, is not read for the move."""
        for late in ("Slide 3 of 5", "Bean chilli group", "Next slide button"):
            with self.subTest(late):
                got = run(self.slug, late={"turn": late})
                self.assertIn(f"later: {late} [", line_of(got, "turn"))
                self.assertEqual(verdicts(got)["walk"], "right", got["lines"])
                self.assert_fails(got, self.slug, "turn")
        got = run(self.slug, state={"position": "Slide 1 of 5"})
        self.assertEqual(verdicts(got)["walk"], "right", got["lines"])
        self.assert_fails(got, self.slug, "turn")
        names = [c["name"] for c in got["calls"]]
        self.assertNotIn("readState", names[names.index("movePrevious"):])

    def test_what_the_last_read_before_it_gave(self):
        for before, verdict in (([*NEXT, HINT], "right"), ([*NEXT, ""], "right"), (NEXT, "incomplete"), ([f"{NEXT[0]} {HINT}"], "incomplete")):
            with self.subTest(before=before):
                got = run(self.slug, say={"next": before})
                self.assertEqual(verdicts(got), {"next": "right", "turn": verdict, "walk": "right"}, got["lines"])
                self.assert_rescued(got, self.slug)

    def test_the_transcript_says_how_far_apart_the_reads_were(self):
        self.assertRegex(line_of(run(self.slug), "turn"), r"nothing done; before it a hint, and then at most \d+ ms unread\)$")

    def test_a_notification_may_have_taken_the_place_of_words(self):
        """Codex: words, and 40 ms later a notification, between two reads
        that are close together, at any time until the turn is settled."""
        words, mixed = "Slide 3 of 5", f"Slide 3 of 5 {NOTIFICATION}"
        for note in (NOTIFICATION, mixed):
            said = [{"slug": self.slug, "hearMs": 95, "turnAt": [[words, at], [note, at + 40]]} for at in range(20, 7000, 110)]
            hidden = 0
            for sc, got in zip(said, run_all(said)):
                with self.subTest(at=sc["turnAt"][0][1], note=note):
                    line = line_of(got, "turn")
                    if words in line:
                        self.assert_fails(got, self.slug, "turn")
                    elif "(a notification" in line:
                        hidden += 1
                        self.assertEqual(verdicts(got)["turn"], "incomplete-notification", got["lines"])
                        self.assert_rescued(got, self.slug)
            self.assertGreater(hidden, 10)
            # One that stands before the turn, and one beside what is wrong.
            got = run(self.slug, say={"next": [*NEXT, NOTIFICATION]})
            self.assertEqual(verdicts(got)["turn"], "incomplete", got["lines"])
            self.assertIn("a notification stood before the row", line_of(got, "turn"))
            self.assert_fails(run(self.slug, late={"turn": note}, state={"position": "Slide 1 of 5"}), self.slug, "turn")
            self.assert_fails(run(self.slug, turnAt=[[words, 1000], [note, 3000]]), self.slug, "turn")


SAID_ANYWHERE = ["", HINT, ON["button"][1], ON["group"][1], ON["text"][0], *OTHER[:4], NOTIFICATION, f"Next slide button {NOTIFICATION}",
                 WRONG, "group", "Slide 2 of 5", "Next slide button"]


def made_up(slug, rng):
    """A scenario in which much is lost, said again, late, spoiled, slow or cut short."""
    odd = rng.choice([0, 0.1, 0.3])
    hinted = rng.random() < 0.8
    out = {"slug": slug, "hearMs": rng.choice([20, 95, 95, 300]), "say": {}, "late": {}, "slowReads": {}}

    def stop(phrase):
        said = [phrase, *([ON[stop_of(phrase)][0]] if hinted else [])]
        if rng.random() < odd:
            said = [p for p in said if rng.random() < 0.5]
            said[rng.randrange(len(said) + 1):0] = [rng.choice(SAID_ANYWHERE) for _ in range(rng.randrange(3))]
        return said

    for key, own in RIGHT[slug].items():
        if key == "walk":
            out["say"][key] = [stop(p) for p in own][:rng.choice([99, 99, 99, rng.randrange(1, len(own) + 1)])]
        else:
            out["say"][key] = stop(own[0]) if own else [rng.choice(SAID_ANYWHERE)] * (rng.random() < odd)
        if rng.random() < odd:
            some = [rng.choice(SAID_ANYWHERE) for _ in range(rng.choice([1, 1, 2]))]
            out["late"][key] = some[0] if key == "turn" else some
        if rng.random() < odd / 2:
            out["slowReads"][key] = [rng.randrange(0, 7000, 100), rng.choice([700, 1200, 1500, 2500]), rng.choice([1, 1, 2])]
    page = [{"position": "Slide 3 of 5"}, {"focus": "Back"}, {"slide": "Herb omelette and Bean chilli"}, {"slide": ""}]
    if "step" in RIGHT[slug] and rng.random() < odd:
        out["state"] = rng.choice([*page, {"arrived": False, "position": "Slide 1 of 5", "slide": "Lentil soup"}])
    if "turn" in RIGHT[slug]:
        if rng.random() < 0.5:
            out["state"] = rng.choice([page[0], *page])
            out["again"] = [rng.choice([{"position": f"Slide {n} of 5", "slide": name}, {"position": f"Slide {n} of 5"}])
                            for n, name in ((3, "Bean chilli"), (4, rng.choice(["Bean chilli", "Tomato pasta"])), (5, "Apple crumble"))][rng.randrange(3):]
        if rng.random() < odd:
            at = rng.randrange(0, 8000, 20)
            out["turnAt"] = [[rng.choice(["Slide 3 of 5", HINT]), at], [rng.choice(SAID_ANYWHERE), at + rng.choice([40, 2000])]]
    if rng.random() < 0.25:
        out["failAt"] = rng.randrange(20, 900)
    elif "next" in RIGHT[slug] and rng.random() < 0.05:
        out["failsAfter"] = "next"
    elif "next" in RIGHT[slug] and rng.random() < 0.05:
        out["say"]["next"] = [*NEXT, rng.choice([HINT, NOTIFICATION, ""])]
        if "step" in RIGHT[slug]:
            out["say"]["step"] = []
            out["late"].pop("step", None)
    return out


def recorded(text):
    """Every row of a transcript, those of the Retried section with their status: (slug, key, status, shown)."""
    shown, _, again = text.partition("## Retried")
    rows = [(slug, key, "right" if "(right: " in body else None, body)
            for slug, key, body in re.findall(r"^\| `([\w-]+)-(next|step|walk|turn)` \| (.*) \|$", shown, re.M)]
    for slug, key, table in re.findall(r"^### `([\w-]+)-(next|step|walk|turn)` \(chromium\)\n(.*?)(?=^### |\Z)", again, re.M | re.S):
        for verdict, status, body in re.findall(r"^\| \d+ \| (\w+)(?: \(([\w-]+)\))? \| (.*) \|$", table, re.M):
            rows.append((slug, key, status or verdict, body))
    return rows


def unlike(rows):
    """Those of `rows` that are not the same, status and all, when judged again from their own words."""
    code = (f"import {{ judgeAgain }} from {json.dumps(WALKS)};"
            f"console.log(JSON.stringify({json.dumps([[r[0], r[1], r[3]] for r in rows])}.map(([slug, key, shown]) => {{ const a = judgeAgain(slug, key, shown); return [a.status, a.shown]; }})));")
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, check=True, timeout=60)
    return [(row, again) for row, again in pairs(rows, json.loads(out.stdout)) if [row[2], row[3]] != again]


@unittest.skipUnless(NODE, "needs node")
class JudgedAgain(WalkCase):
    """What the walk records, written by tool/voiceover_web.py, gives the same
    verdict and reason when it is judged again from its own words alone."""

    EACH = 500
    RESTS = re.compile(r"; before it (?:a read that gave nothing|a hint|words|a notification), and then at most (\d+) ms unread")

    @classmethod
    def setUpClass(cls):
        rng = random.Random("C17")
        tried = [made_up(slug, rng) for slug in RIGHT for _ in range(cls.EACH)]
        clean = {slug: [x.replace("[attempt 1]", "[attempt 2]") for x in run(slug)["lines"]] for slug in RIGHT}
        cls.rows = []
        for sc, got in pairs(tried, run_all(tried)):
            printed = [x for x in got["lines"] if " [verdict " in x]
            text, _ = generate("C17", got["lines"] + clean[sc["slug"]], returncode=0, failed=[sc["slug"]])
            rows = recorded(text)
            missed = [x for x in printed if not any(x.endswith(f"| {shown}") and f"[verdict {status}]" in x for _, _, status, shown in rows)]
            assert not missed, (missed, text)
            cls.rows += rows
        cls.rows = sorted(set(cls.rows), key=str)

    def test_the_same_verdict_and_reason(self):
        self.assertEqual(unlike(self.rows)[:3], [])

    def test_the_made_up_walks_have_all_there_is(self):
        counts = {what: sum(what in f"{status} | {shown}" for _, _, status, shown in self.rows) for what in (
            "right | ", "wrong | ", "incomplete | ", "incomplete-notification | ", "later: ", "(a notification, left out)", "(a notification read together",
            "read again", "no click came", "before it a read that gave nothing", "before it a hint, ", "before it words", "before it a notification",
            "before it a hint of ", "brought no words", "moves brought nothing", "its last move brought nothing", "stopped before its end", "stopped in the wait after it", "so far apart",
            "may have been said again", "may have hidden words", "passed over", "may not be heard here", "after the row", "names a role that is not here",
            "after a hint that may be its own", "after a hint that this stop would give too", "not the button's", "not its position's")}
        counts["right turns read again"] = sum(key == "turn" and status == "right" and "read again" in shown for _, key, status, shown in self.rows)
        self.assertEqual({}, {what: n for what, n in counts.items() if n < 3}, counts)

    def test_a_change_to_one_record_is_caught(self):
        ends = [(row, re.search(r" \((right|wrong|incomplete): (.*?)((?:; (?:before it|its last|stopped) .*)?)\)$", row[3])) for row in self.rows]
        reasons = sorted({end[1] + ": " + end[2] for _, end in ends})
        rng = random.Random("C17, changed")
        changed = []
        for (slug, key, status, shown), end in ends:
            head = shown[:end.start()]
            for other in ("right", "wrong", "incomplete", "incomplete-notification"):
                if other != status:
                    changed.append((slug, key, other, shown))
            for other in rng.sample(reasons, 4):
                if other != f"{end[1]}: {end[2]}":
                    changed.append((slug, key, status, f"{head} ({other}{end[3]})"))

            def change(old, new, of=shown):
                self.assertIn(old, of)
                changed.append((slug, key, status, of.replace(old, new, 1)))

            # What the verdict is said to rest on.
            for reason, rest in (("after a hint that this stop would give too", r"; before it a hint of \"[^\"]*\""), ("moves in a row", r"; its last \d moves brought nothing"),
                                 ("on its one move", r"; its last move brought nothing"),
                                 ("the last move brought nothing but a hint", r"; its last move brought no words, only the last \d+ here"),
                                 ("the row did not end", r"; stopped [a-z ]+")):
                if end[1] == "incomplete" and reason in end[2]:
                    change(re.search(rest, end[3])[0], "")
            told = self.RESTS.search(end[3])
            if told and status == "right":
                for ms in ("0", "1500", "99999", "0" + told[1]):
                    change(f"at most {told[1]} ms", f"at most {ms} ms")
                for kind in ("words", "a notification", "a hint of \"button\""):
                    change(told[0], re.sub("before it [a-z ]+,", f"before it {kind},", told[0]))
                change(told[0], "")
            if status != "right":
                continue
            # What was heard, and what was in the page.
            said, _, page = head.partition(" [")
            phrases = [] if said == "(nothing new)" else said.split(" / ")
            for i, phrase in enumerate(phrases):
                if not phrase.startswith(("later: ", "end of ", "heading ", "Bad example", "Defect", "You are ", "To ", "(")):
                    changed.append((slug, key, status, shown.replace(said, " / ".join(phrases[:i] + phrases[i + 1:]) or "(nothing new)", 1)))
            for i in range(len(phrases) + 1):
                late = "later: " if any(p.startswith("later: ") for p in phrases[:i]) or i == len(phrases) else ""
                changed.append((slug, key, status, shown.replace(said, " / ".join([*phrases[:i], late + WRONG, *phrases[i:]]), 1)))
            if page:
                change("focus on Next slide", "focus on Back")
                # Of a turn the readings: the first whose slide or position did not change.
                now = page.split(", then ")[-1].split(";")[0]
                change(f"{now}; focus", f"{'Slide 1 of 5: Lentil soup' if key == 'turn' else 'Slide 3 of 5: Bean chilli'}; focus")
        self.assertGreater(len(changed), 5000)
        caught = {id(row) for row, _ in unlike(changed)}
        self.assertEqual([row for row in changed if id(row) not in caught][:3], [])

    def test_a_part_taken_out_of_a_record_is_caught(self):
        """Each part in turn. Of a right record only what the row does not
        require may go: a hint or a notification, the page's head, the end of
        a group. Of any other, what leaves the same verdict and reason."""
        body = re.compile(r"(.*?)( \[[^\]]*\])?( \((right|wrong|incomplete): (.*?)((?:; (?:before it|its last|stopped) .*)?)\))", re.S)
        spare = re.compile(r"(later: )?(You are currently |To |heading level |Bad example |Defect: |end of |\(a notification, left out\)$)")
        without, kinds = [], {}

        def out(kind, row, shown):
            without.append((kind, row, (*row[:3], shown)))

        for row in self.rows:
            shown = row[3]
            said, page, end, verdict, reason, rests = body.fullmatch(shown).groups()
            phrases = [] if said == "(nothing new)" else said.split(" / ")
            for i, phrase in enumerate(phrases):
                left = " / ".join(phrases[:i] + phrases[i + 1:]) or "(nothing new)"
                out("a hint or what may be left out" if spare.match(phrase) else "a phrase", row, shown.replace(said, left, 1))
            if page:
                out("the page", row, said + end)
                for kind, part in (("before", r"(?<=\[).*?, then "), ("after", r"(?<=, then ).*?(?=; focus)"), ("focus", r"; focus on [^;\]]*"),
                                   ("position", r"Slide \d of 5(?=: )"), ("slide", r"(?<=\d of 5: )[^;\]]*?(?=, then |;|\])"),
                                   ("read again", r"; read again, [^;\]]*"), ("no click", r"; no click came")):
                    for found in re.finditer(part, page):
                        # The last reading settles a turn; one before it is only shown.
                        spared = kind == "read again" and "; read again" in page[found.end():]
                        out("a hint or what may be left out" if spared else kind, row, said + page[:found.start()] + page[found.end():] + end)
            for found in re.finditer(r"; (?:before it|its last|stopped) [^;]*", rests):
                out("what it rests on", row, f"{said}{page or ''} ({verdict}: {reason}{rests[:found.start()]}{rests[found.end():]})")
            for kind, left in (("verdict", f" ({reason}{rests})"), ("reason", f" ({verdict}: {rests})"), ("verdict and reason", "")):
                out(kind, row, f"{said}{page or ''}{left}")
        caught = {id(new) for new, _ in unlike([new for _, _, new in without])}
        for kind, row, new in without:
            kinds.setdefault(kind, [0, 0])[id(new) in caught] += 1
        self.assertEqual({k: n for k, n in kinds.items() if sum(n) < 3} | {"kinds": len(kinds)}, {"kinds": 14}, kinds)
        for kind, row, new in without:
            if id(new) not in caught and row[2] == "right":
                self.assertEqual(kind, "a hint or what may be left out", (row, new))
        # A record without its verdict or its reason is caught, whatever they were.
        self.assertEqual([k for k in ("verdict", "reason", "verdict and reason") if kinds[k][0]], [], kinds)


@unittest.skipUnless(NODE, "needs node")
class ARightRowStoppedByAFailure(WalkCase):
    def test_is_incomplete_and_rescued(self):
        for slug in RIGHT:
            made = run(slug)["calls"]
            at = [i for i, c in enumerate(made) if c["name"] not in ("read", "wait") or i % 25 == 0]
            for i, got in zip(at, run_all([{"slug": slug, "failAt": i} for i in at])):
                with self.subTest(slug=slug, fails=f"call {i}, {made[i]['name']}"):
                    self.assertIsNotNone(got["error"])
                    self.assertIn("[aborted]", got["lines"][-1])
                    # The row it stopped is not right, though all was heard.
                    if len(got["lines"]) > 1:
                        self.assertIn("[verdict incomplete]", got["lines"][-2])
                    self.assert_rescued(got, slug)

    def test_a_failed_command_with_nothing_heard_is_incomplete(self):
        for key in ("next", "step", "walk"):
            with self.subTest(key):
                got = run("good-material", say={key: []}, failsAfter=key)
                self.assertEqual(verdicts(got)[key], "incomplete", got["lines"])
                self.assert_rescued(got, "good-material")

    def test_a_silent_step_is_not_wrong_until_the_page_is_read(self):
        # The page could still show that the activation was lost. A hint is
        # heard while it is read, and the reading fails.
        got = run("good-material", say={"step": []}, late={"step": HINT}, fail=["readState", 0], slow=1000)
        self.assertIn("later: ", "".join(got["lines"]))
        self.assertEqual(verdicts(got)["step"], "incomplete", got["lines"])

    def test_a_lost_activation_is_incomplete(self):
        """It ends the attempt: a walk of slide 1 would be wrong for good."""
        got = run("good-material", say={"step": [], "walk": [*BACK, "Slide 1 of 5", *SOUP]},
                  state={"arrived": False, "position": "Slide 1 of 5", "slide": "Lentil soup"})
        self.assertEqual(verdicts(got), {"next": "right", "step": "incomplete"}, got["lines"])
        self.assertNotIn("movePrevious", [c["name"] for c in got["calls"]])
        self.assert_rescued(got, "good-material")


if __name__ == "__main__":
    unittest.main()
