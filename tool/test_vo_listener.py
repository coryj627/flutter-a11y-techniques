"""web_tests/vo/listener.js, the one poller that listens to VoiceOver for the
whole of a web VoiceOver walk, run with node under a stand-in clock.

The property: a phrase that stands for one wait and two reads is never lost,
at whatever moment of the walk it is said, and belongs to the row whose
action had begun when the read that heard it began. A small walk (three
rows, a pause for quiet, a reading of the page) is run with a phrase said at
each moment in turn, in steps shorter than a poll, and with each of its
awaits in turn slow, longer than a listening time, and in turn failing. Each
read looks at VoiceOver at its end, at its start, or at both in turn: that is
what takes the second read, since one may look early and the next one late.
Where each phrase should be is worked out from the times of the calls alone.

STAND_IN is also what tool/test_voiceover_web_i07.py uses."""
import json
import os
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO  # noqa: E402

LISTENER = os.environ.get("VO_LISTENER", os.path.join(VO, "listener.js"))

# A clock that moves only when everything else has come to rest, and
# VoiceOver and the page as calls that take time on it. `told` holds what
# VoiceOver says and when; `insert`, { at, phrase }, is said over that for
# `stands` ms and then cleared, and what it covers or cuts short is said
# after it (`phrase` may be a function of the calls so far). Each call is logged with the times it was made and answered (a
# read gives what stands when it `looks`: at its 'end', its 'start', or 'turns',
# the start and the end in turn; that time is its `looked`), the nth of all may fail, or, if it is
# neither a read nor a wait, be `slow` ms slower.
STAND_IN = r"""
const nextTurn = globalThis.setImmediate; let turnsAsked = 0;
globalThis.setImmediate = (then) => { turnsAsked++; return nextTurn(() => { turnsAsked--; then(); }); };
function standIn({ pollMs = 50, readMs = 0, looks = 'end', fail = null, failAll = null, slow = null, insert = null, error = null } = {}) {
  let clock = 0; let timers = []; let order = 0; let nRead = 0;
  const calls = []; const told = [];
  const sleep = (ms) => new Promise((resolve) => { timers.push({ at: clock + ms, n: order++, resolve }); });
  const say = (phrase, after = 0) => { told.push({ at: clock + after, phrase }); };
  const spoken = () => {
    const until = insert ? insert.at + insert.stands : 0;
    if (insert && clock >= insert.at && clock < until) return typeof insert.phrase === 'function' ? insert.phrase(calls) : insert.phrase;
    let phrase = 'before'; let at = -Infinity;
    for (const t of told) {
      if (t.at <= clock && t.at >= at) ({ phrase, at } = t);
    }
    return insert && clock >= until && at <= insert.at - insert.stands ? '' : phrase;
  };
  const call = (name, fn, ms = 0) => async (...args) => {
    const c = { name, began: clock, ended: null, failed: false };
    const n = calls.push(c) - 1;
    const poll = name === 'read' || name === 'wait';
    const took = ms + (!poll && slow?.call === n ? slow.ms : 0);
    const early = name === 'read' && (looks === 'start' || (looks === 'turns' && nRead++ % 2 === 0));
    const stood = early ? [fn()] : null;
    c.looked = clock;
    if (took > 0) await sleep(took);
    if (!early) c.looked = clock;
    try {
      if (fail === n || failAll === name) throw new Error(error ?? `${name} failed`);
      c.gave = stood ? stood[0] : await fn(...args);
      return c.gave;
    } catch (e) {
      c.failed = true;
      throw e;
    } finally {
      c.ended = clock;
    }
  };
  // Runs `promise` out, moving the clock to the next timer whenever nothing
  // else can go on: no microtask, and no turn of the event loop asked for.
  const run = async (promise) => {
    let settled = false;
    const end = () => { settled = true; };
    promise.then(end, end);
    for (let steps = 0; ; steps++) {
      do await new Promise((resolve) => { nextTurn(resolve); }); while (turnsAsked > 0);
      if (settled) return promise;
      if (timers.length === 0 || steps > 100000) throw new Error(`the walk never ends: ${JSON.stringify(calls.slice(-5))}`);
      const next = timers.reduce((a, b) => (b.at < a.at || (b.at === a.at && b.n < a.n) ? b : a));
      timers = timers.filter((t) => t !== next);
      clock = next.at;
      next.resolve();
    }
  };
  return {
    calls, sleep, say, call, run, now: () => clock,
    readPhrase: call('read', spoken, readMs), wait: call('wait', () => {}, pollMs),
  };
}
// The row, counted from 0, that a phrase inserted at a moment should be in:
// that of the last call with isAction(call) made before the read that first
// hears it. null: none hears it; -1: none had begun.
function rowOf(calls, isAction, insert) {
  const read = calls.findIndex((c) => c.name === 'read' && !c.failed && c.looked >= insert.at && c.looked < insert.at + insert.stands);
  if (read < 0) return null;
  return calls.slice(0, read).filter(isAction).length - 1;
}
"""

# The small walk. Rows 'one', 'two' and 'three'; what each command brings is
# said 100 ms after it.
WALK = r"""
import { withListener } from __LISTENER__;
__STAND_IN__
async function walkOf(o = {}) {
  const vo = standIn(o);
  const heard = [];
  let inRead = false; const beside = [];
  const readPhrase = async () => { inRead = true; try { return await vo.readPhrase(); } finally { inRead = false; } };
  const act = (name) => vo.call('act', async () => { vo.say(name, 100); return name; }, 20);
  const row = (ear, name, ms) => ear.row((phrase, late) => heard.push([name, phrase, late]), () => {
    if (inRead) beside.push(name);
    return act(name)();
  }, ms);
  let error = null; let gave = null; let body = null;
  try {
    gave = await vo.run(withListener({ readPhrase, wait: vo.wait, now: vo.now }, async (ear) => {
      try {
        const first = await row(ear, 'one', 2000);
        await ear.quiet(1200, 6000);
        await row(ear, 'two', 1500);
        await vo.call('page', () => {}, 30)();
        await row(ear, 'three', 2000);
        return first;
      } finally {
        body = vo.now();
      }
    }));
  } catch (e) { error = e.message; }
  const n = vo.calls.length;
  for (let i = 0; i < 20; i++) await new Promise((resolve) => { setImmediate(resolve); });
  return { heard, beside, error, gave, body, calls: vo.calls, after: vo.calls.length - n, end: vo.now() };
}
"""


def node(code):
    code = WALK.replace("__LISTENER__", json.dumps(LISTENER)).replace("__STAND_IN__", STAND_IN) + code
    out = subprocess.run([NODE, "--input-type=module", "-e", code], capture_output=True, text=True, check=False,
                         timeout=120)
    if out.returncode:
        raise AssertionError(out.stderr[-3000:] or f"node ended with {out.returncode}")
    return json.loads(out.stdout)


def walk(**options):
    return node(f"console.log(JSON.stringify(await walkOf({json.dumps(options)})));")


# Every moment, for every call of the walk slow and failing in turn: what is
# not as it should be. The phrase stands for one wait and one read, or two
# reads where they look in turn; and one of each more if a read fails.
SWEEP = r"""
const poll = { pollMs: 500, readMs: 100, looks: __LOOKS__ };
const plain = await walkOf(poll);
const once = poll.looks === 'turns' ? 700 : 600;
const own = ['one', 'two', 'three'];
const ways = [{}];
plain.calls.forEach((c, n) => {
  ways.push({ fail: n });
  if (c.name === 'act' || c.name === 'page') ways.push({ slow: { call: n, ms: 4000 } });
});
const bad = []; let ran = 0; let owned = 0; const by = {};
for (const way of ways) {
  const stands = way.fail !== undefined && plain.calls[way.fail].name === 'read' ? once + 600 : once;
  for (let at = 0, end = 0; at <= end; at += 170) {
    const insert = { at, phrase: 'X', stands };
    const got = await walkOf({ ...poll, ...way, insert });
    end = got.end;
    ran += 1;
    const say = (what) => bad.push([what, way, at, got.heard, got.error]);
    const xs = got.heard.filter(([, phrase]) => phrase === 'X');
    const row = rowOf(got.calls, (c) => c.name === 'act', insert);
    // The first read may be the one that fails: then nothing stood before.
    if (row === null && at <= got.body) say('no read heard it');
    // No failure cuts a row short, its own command's neither.
    const act = got.calls.filter((c) => c.name === 'act').at(-1);
    if (act && got.calls.at(-1).ended < act.ended + 1500) say('cut short');
    if (xs.length !== (row === null || row < 0 ? 0 : 1)) say('not heard once');
    if (xs.length && xs[0][0] !== own[row]) say('in the wrong row');
    if (xs.length) { owned += 1; by[`${xs[0][0]} ${xs[0][2]}`] = true; }
    if (got.beside.length) say('an action beside a read');
    if (got.after) say('still reading after the walk');
    if ((got.error !== null) !== (way.fail !== undefined)) say('the failure');
    // Each command whose own words came and whose row went on brought them.
    if (got.error === null && own.some((o) => got.heard.filter(([r, p, late]) => r === o && p === o && !late).length < 1)) say('own words');
  }
}
console.log(JSON.stringify({ ran, owned, ways: ways.length, by, bad: bad.slice(0, 5), nBad: bad.length }));
"""


@unittest.skipUnless(NODE, "needs node")
class NothingSaidIsLost(unittest.TestCase):
    def test_at_any_moment_with_any_call_slow_or_failing(self):
        for looks in ("end", "start", "turns"):
            with self.subTest(looks=looks):
                got = node(SWEEP.replace("__LOOKS__", json.dumps(looks)))
                self.assertEqual(got["nBad"], 0, got["bad"])
                # It looked: at every row, in its time and late.
                self.assertGreater(got["ran"], 1500)
                self.assertGreater(got["owned"], 1000)
                self.assertEqual(set(got["by"]), {f"{r} {l}" for r in ("one", "two", "three") for l in ("true", "false")})

    def test_one_wait_and_one_read_would_not_do_where_reads_look_in_turn(self):
        # So the sweep above can lose a phrase, and the promise is no wider than it need be.
        got = node(SWEEP.replace("__LOOKS__", '"turns"').replace("'turns' ? 700 : 600", "'turns' ? 600 : 600"))
        self.assertGreater(got["nBad"], 0)


@unittest.skipUnless(NODE, "needs node")
class TheRules(unittest.TestCase):
    def reads(self, got):
        return [c for c in got["calls"] if c["name"] == "read"]

    def test_a_plain_walk(self):
        got = walk()
        self.assertEqual(got["heard"], [[r, r, False] for r in ("one", "two", "three")])
        self.assertIsNone(got["error"])
        self.assertEqual(got["gave"], "one", "what the action and the walk returned")

    def test_a_row_ends_with_a_read_begun_after_its_listening_time(self):
        # From the end of its command, however slow: said in the last wait,
        # a phrase is the row's; said after its last read, it is late.
        for slow in (None, {"call": 2, "ms": 3000}):
            got = walk()
            n = [i for i, c in enumerate(got["calls"]) if c["name"] == "act"][0]
            options = {} if slow is None else {"slow": {**slow, "call": n}}
            ended = walk(**options)["calls"][n]["ended"]
            # The first read at or after the end of the listening time.
            closing = next(c["began"] for c in self.reads(walk(**options)) if c["began"] >= ended + 2000)
            self.assertLess(closing, ended + 2000 + 50)
            for at, late in ((closing - 49, False), (closing, False), (closing + 1, True)):
                with self.subTest(slow=slow, at=at):
                    got = walk(**options, insert={"at": at, "phrase": "X", "stands": 50})
                    self.assertIn(["one", "X", late], got["heard"])

    def test_the_same_words_are_new_after_an_empty_read_only(self):
        # `insert` clears the phrase that stood before it.
        got = walk(insert={"at": 1000, "phrase": "", "stands": 50})
        self.assertEqual([p for r, p, _ in got["heard"] if r == "one"], ["one"], "an empty read is no phrase")
        got = walk(insert={"at": 1000, "phrase": "one", "stands": 50})
        self.assertEqual([p for r, p, _ in got["heard"] if r == "one"], ["one"], "the same words, nothing between")
        got = node("""
const said = ['base', 'base', 'a', 'a', '', 'a', '  b\\n c ', null, 'base'];
const heard = [];
let n = 0;
await withListener({ readPhrase: async () => said[Math.min(n++, 8)], wait: async () => {}, now: () => n }, async (ear) => {
  await ear.row((p) => heard.push(p), () => {}, 10);
});
console.log(JSON.stringify(heard));""")
        self.assertEqual(got, ["a", "a", "b c", "base"])

    def test_the_first_read_is_nobodys(self):
        got = walk(insert={"at": 0, "phrase": "X", "stands": 200})
        self.assertNotIn("X", [p for _, p, _ in got["heard"]])

    def test_quiet_waits_for_the_last_change_and_no_longer_than_its_limit(self):
        def times(**o):
            acts = [c for c in walk(**o)["calls"] if c["name"] == "act"]
            return acts[0]["ended"] + 2000, acts[1]["began"]
        closed, then = times()
        self.assertTrue(1200 <= then - closed <= 1400, then - closed)
        closed, then = times(insert={"at": 3000, "phrase": "X", "stands": 100})
        self.assertTrue(3000 + 100 + 1200 <= then <= 3000 + 100 + 1200 + 200, then)
        got = node("""
let n = 0;
let took;
await withListener({ readPhrase: async () => String(n), wait: async () => { n += 50; }, now: () => n }, async (ear) => {
  const from = n; await ear.quiet(1200, 6000); took = n - from;
});
console.log(JSON.stringify(took));""")
        self.assertTrue(6000 <= got <= 6100, got)

    def test_the_first_failure_is_thrown_after_the_row_and_one_more_read(self):
        plain = walk()["calls"]
        acts = [i for i, c in enumerate(plain) if c["name"] == "act"]
        for name in ("read", "wait"):
            with self.subTest(name):
                n = next(i for i, c in enumerate(plain) if i > acts[1] and c["name"] == name)
                got = walk(fail=n)
                self.assertEqual(got["error"], f"{name} failed")
                self.assertEqual(len([c for c in got["calls"] if c["name"] == "act"]), 2, "the next row does not begin")
                self.assertIn(["two", "two", False], got["heard"])
        # One that failed once a row had closed: the next does not begin.
        closed = max(i for i, c in enumerate(plain) if i < acts[1] and c["name"] == "read") - 1
        for n in (closed, closed + 1):
            got = walk(fail=n)
            self.assertIsNotNone(got["error"])
            self.assertEqual(len([c for c in got["calls"] if c["name"] == "act"]), 1)
        # One that failed within a row: that row throws, not a later one.
        got = node("""
let n = 0; let said = null;
await withListener({ readPhrase: async () => { n += 1; if (n === 4) throw new Error('read'); return ''; }, wait: async () => {}, now: () => n },
  async (ear) => { try { await ear.row(() => {}, () => {}, 5); } catch (e) { said = e.message; } }).catch(() => {});
console.log(JSON.stringify(said));""")
        self.assertEqual(got, "read")
        for n, name in ((acts[1], "act"), (next(i for i, c in enumerate(plain) if c["name"] == "page"), "page")):
            with self.subTest(name):
                got = walk(fail=n)
                self.assertEqual(got["error"], f"{name} failed")
                self.assertGreaterEqual(self.reads(got)[-1]["began"], got["calls"][n]["ended"])
        got = node("""
const at = [];
let n = 0;
const turn = () => new Promise((resolve) => { setImmediate(resolve); });
try {
  await withListener({ readPhrase: async () => { n += 1; if (n === 3) throw new Error('first'); return ''; }, wait: turn, now: () => n },
    async (ear) => { await ear.row(() => {}, async () => { while (n < 6) await turn(); throw new Error('second'); }, 5); });
} catch (e) { at.push(e.message); }
console.log(JSON.stringify(at));""")
        self.assertEqual(got, ["first"])

    def test_an_actions_failure_is_the_first_wherever_a_read_fails_after_it(self):
        # Thrown at once, or by a promise; the next read, or the next wait, fails too.
        got = node("""
const got = [];
for (const action of [() => { throw new Error('action'); }, async () => { throw new Error('action'); }]) {
  for (const next of ['read', 'wait']) {
    let acted = false; let error = null;
    const failing = (name) => async () => { if (acted && name === next) throw new Error(name); return ''; };
    try {
      await withListener({ readPhrase: failing('read'), wait: failing('wait') },
        (ear) => ear.row(() => {}, () => { acted = true; return action(); }, 0));
    } catch (e) { error = e.message; }
    got.push(error);
  }
}
console.log(JSON.stringify(got));""")
        self.assertEqual(got, ["action"] * 4)

    def test_an_action_and_the_next_read_or_wait_that_both_fail_at_once(self):
        # Which of the two is reported is not promised (Codex, rounds 8 and
        # 10). That the walk fails, that the row goes on, and that neither is
        # left over is.
        got = node("""
const got = []; const left = [];
process.on('unhandledRejection', (e) => left.push(e.message));
const fails = async () => { throw new Error('action'); };
const within = async () => fails();
const actions = { 'thrown at once': () => { throw new Error('action'); }, rejected: fails, 'rejected through two': async () => within(),
  'rejected through thirty': Array.from({ length: 30 }).reduce((inner) => async () => inner(), fails) };
for (const [kind, action] of Object.entries(actions)) {
  for (const next of ['read', 'wait']) {
    for (const atOnce of [false, true]) {
      const vo = standIn(); const heard = []; let threw = null; let error = null; let due = false; let took = 0;
      const once = (name, call) => () => {
        if (!due || name !== next) return call();
        due = false;
        if (atOnce) throw new Error(name);
        return Promise.reject(new Error(name));
      };
      try {
        await vo.run(withListener({ readPhrase: once('read', vo.readPhrase), wait: once('wait', vo.wait), now: vo.now }, async (ear) => {
          const from = vo.now();
          await ear.row((p, late) => heard.push([p, late]), () => {
            due = true; vo.say('in the row', 480); vo.say('after', 700);
            return action();
          }, 500).catch((e) => { threw = e.message; });
          took = vo.now() - from;
          await vo.sleep(400);
        }));
      } catch (e) { error = e.message; }
      got.push([kind, next, atOnce, heard, [threw, error].every((e) => e === 'action' || e === next) && threw === error, took >= 500 && took < 600]);
    }
  }
}
for (let i = 0; i < 5; i++) await new Promise((resolve) => { setImmediate(resolve); });
console.log(JSON.stringify([got, left]));""")
        self.assertEqual(got[1], [])
        self.assertEqual(len(got[0]), 16)
        for *case, heard, one_of_the_two, whole in got[0]:
            with self.subTest(case):
                self.assertEqual(heard, [["in the row", False], ["after", True]])
                self.assertEqual([one_of_the_two, whole], [True, True])

    def test_nothing_is_lost_while_the_event_loop_is_blocked(self):
        # Codex, round 9, on the real clock: the stand-in's stands still in a
        # turn. Each read brings a new phrase, and work that blocks the loop
        # before any turn asked for later. Each phrase stands for two reads
        # and the wait between, as measured (and 40 ms for this machine).
        got = node("""
const now = () => performance.now();
const said = []; const lost = []; const heard = []; let acted = false; let waited = 0; let reading = 0;
const readPhrase = async () => {
  const began = now();
  const last = said.at(-1);
  const stands = last && began - last.at <= reading + waited + 40;
  if (last && !stands) lost.push(last);
  said.push({ phrase: `phrase ${said.length}`, at: now(), acted });
  setImmediate(() => { const end = now() + 120; while (now() < end); });
  reading = now() - began;
  return stands ? last.phrase : 'something else';
};
const wait = async () => { const began = now(); await new Promise((resolve) => { setTimeout(resolve, 20); }); waited = now() - began; };
await withListener({ readPhrase, wait, now }, async (ear) => {
  for (const ms of [0, 800]) await ear.row((phrase) => heard.push(phrase), () => { acted = true; }, ms);
});
console.log(JSON.stringify([said.filter((s) => s.acted).slice(0, -1).map((s) => s.phrase), heard, lost]));""")
        said, heard, lost = got
        self.assertGreater(len(said), 4)
        self.assertEqual(lost, [])
        self.assertEqual([p for p in heard if p in said], said)

    def test_the_wait_begins_as_the_read_ends(self):
        # In the same turn of the event loop, whatever the read let go on.
        got = node("""
let turns = 0; let going = true;
const count = () => { turns += 1; if (going) nextTurn(count); };
count();
const vo = standIn({ readMs: 100 }); let ended = null; const between = []; let released = 0;
const readPhrase = async () => { const phrase = await vo.readPhrase(); ended = [turns, vo.now()]; return phrase; };
const wait = () => { between.push([turns - ended[0], vo.now() - ended[1]]); return vo.wait(); };
await vo.run(withListener({ readPhrase, wait, now: vo.now }, async (ear) => {
  for (const ms of [0, 300]) { await ear.row(() => {}, vo.call('act', () => {}, 30), ms); released += 1; }
  await ear.quiet(200, 400);
}));
going = false;
console.log(JSON.stringify([released, between]));""")
        self.assertEqual(got[0], 2)
        self.assertGreater(len(got[1]), 6)
        self.assertEqual([b for b in got[1] if b != [0, 0]], [])

    def test_nothing_is_lost_when_work_is_due_with_the_end_of_the_wait(self):
        # Codex, round 10, on the real clock. The read ends in the event
        # loop's check phase. Then come 80 ms of work queued there, the wait's
        # own timer (50 ms), 160 ms of work due just after it, and only then
        # the next check phase: whatever the listener left to that would come
        # after the wait, and nobody would read meanwhile.
        got = node("""
const now = () => performance.now();
const block = (ms) => { const end = now() + ms; while (now() < end); };
const lost = []; let n = 0; let last = null; let waited = 0; let reading = 0;
const readPhrase = async () => {
  const began = now();
  const stands = last && began - last.at <= reading + waited + 40;
  if (last && !stands) lost.push([last.phrase, Math.round(began - last.at), Math.round(reading + waited)]);
  const gave = stands ? last.phrase : 'something else';
  await new Promise((resolve) => { setImmediate(resolve); setImmediate(() => block(80)); });
  last = { phrase: `phrase ${n += 1}`, at: now() };
  reading = now() - began;
  return gave;
};
const wait = () => {
  const began = now();
  setTimeout(() => block(160), 52);
  return new Promise((resolve) => { setTimeout(() => { waited = now() - began; resolve(); }, 50); });
};
await withListener({ readPhrase, wait, now }, async (ear) => { for (const ms of [0, 0, 600]) await ear.row(() => {}, () => {}, ms); });
console.log(JSON.stringify([n, lost]));""")
        self.assertGreater(got[0], 5)
        self.assertEqual(got[1], [], "[phrase, ms it stood, ms promised]")

    def test_a_waits_failure_is_not_replaced_by_a_later_one(self):
        # Codex, round 10: the wait fails at once, and the action, still
        # running, after 20 ms, with 80 ms of work before the next read.
        got = node("""
let acted = false; let once = false; let error = null;
const block = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };
const readPhrase = () => new Promise((resolve) => { setImmediate(() => resolve('')); setImmediate(() => block(80)); });
const wait = () => {
  if (acted && !once) { once = true; return Promise.reject(new Error('wait')); }
  return new Promise((resolve) => { setTimeout(resolve, 50); });
};
try {
  await withListener({ readPhrase, wait }, (ear) => ear.row(() => {}, () => {
    acted = true;
    return new Promise((_, reject) => { setTimeout(() => reject(new Error('action')), 20); });
  }, 200));
} catch (e) { error = e.message; }
console.log(JSON.stringify(error));""")
        self.assertEqual(got, "wait")

    def test_a_read_already_under_way_does_not_count(self):
        # A row() called, or an action that ends, while a read is under way:
        # the read that lets the action run, or closes the row, begins after.
        got = node("""
const vo = standIn({ readMs: 100 }); let called = 0; let ended = 0; let closed = 0;
await vo.run(withListener({ readPhrase: vo.readPhrase, wait: vo.wait, now: vo.now }, async (ear) => {
  await vo.sleep(30);
  called = vo.now();
  await ear.row(() => {}, async () => { await vo.call('act', () => {}, 120)(); ended = vo.now(); }, 0);
  closed = vo.now();
}));
const act = vo.calls.find((c) => c.name === 'act');
const reads = vo.calls.filter((c) => c.name === 'read');
const underWay = (at) => reads.some((c) => c.began < at && c.ended > at);
const whole = (from, to) => reads.some((c) => c.began >= from && c.ended <= to);
console.log(JSON.stringify([underWay(called), whole(called, act.began), underWay(ended), whole(ended, closed)]));""")
        self.assertEqual(got, [True] * 4)

    def test_an_action_still_running_is_not_waited_for(self):
        # The poller goes on reading; a wait's failure is then the first.
        got = node("""
const vo = standIn(); let error = null; let first = true; const heard = [];
const wait = () => { if (vo.calls.some((c) => c.name === 'act') && first) { first = false; throw new Error('wait'); } return vo.wait(); };
try {
  await vo.run(withListener({ readPhrase: vo.readPhrase, wait, now: vo.now }, (ear) => ear.row((p) => heard.push(p),
    vo.call('act', async () => { throw new Error('action'); }, 700), 100).catch(() => {})));
} catch (e) { error = e.message; }
const act = vo.calls.find((c) => c.name === 'act');
console.log(JSON.stringify([error, vo.calls.filter((c) => c.name === 'read' && c.began > act.began && c.ended < act.ended).length]));""")
        self.assertEqual(got[0], "wait")
        self.assertGreater(got[1], 10)

    def test_a_row_whose_action_fails_listens_and_closes_as_any_other(self):
        # Codex, round 7. The command may have been sent, so what is said in
        # the listening time is the row's; what is said once it has closed,
        # while the caller recovers, is late.
        got = node("""
const got = [];
for (const kind of ['none', 'thrown at once', 'rejected at once', 'rejected later']) {
  const vo = standIn(); const heard = []; let threw = null; let from = 0; let took = null;
  const action = {
    none: () => { from = vo.now(); },
    'thrown at once': () => { from = vo.now(); throw new Error(kind); },
    'rejected at once': async () => { from = vo.now(); throw new Error(kind); },
    'rejected later': async () => { await vo.sleep(120); from = vo.now(); throw new Error(kind); },
  }[kind];
  let error = null;
  try {
    await vo.run(withListener({ readPhrase: vo.readPhrase, wait: vo.wait, now: vo.now }, async (ear) => {
      await ear.row((p, late) => heard.push([p, late]), () => {
        const start = kind === 'rejected later' ? 120 : 0;
        vo.say('early', start + 60); vo.say('last wait', start + 1975); vo.say('after', start + 2075 + (start ? 30 : 0));
        return action();
      }, 2000).catch((e) => { threw = e.message; });
      took = vo.now() - from;
      await vo.sleep(300);
    }));
  } catch (e) { error = e.message; }
  got.push([kind, heard, threw, error, took >= 2000 && took < 2100]);
}
console.log(JSON.stringify(got));""")
        for kind, heard, threw, error, took in got:
            with self.subTest(kind):
                self.assertEqual(heard, [["early", False], ["last wait", False], ["after", True]])
                self.assertEqual([threw, error], [None if kind == "none" else kind] * 2)
                self.assertTrue(took, "from the moment it failed")

    def test_a_walk_that_does_not_await_a_row_fails(self):
        # Else that row's closing read, or its whole listening time, is lost.
        for body in ("ear.row(() => {}, () => {}, 500);",
                     "ear.row(() => {}, () => {}, 500).catch(() => {}); await ear.quiet(100, 200); "
                     "await ear.row(() => {}, () => { ran = true; }, 500).catch(() => {});"):
            with self.subTest(body):
                got = node("""
const vo = standIn(); let error = null; let ran = false;
try {
  await vo.run(withListener({ readPhrase: vo.readPhrase, wait: vo.wait, now: vo.now }, async (ear) => { __BODY__ }));
} catch (e) { error = e.message; }
console.log(JSON.stringify([error, ran]));""".replace("__BODY__", body))
                self.assertEqual(got, ["a row had not closed: await each row() before the next, and before the walk ends", False])

    def test_a_walk_that_catches_a_failure_does_not_end_well(self):
        got = node("""
const got = [];
for (const action of [() => { throw new Error('action'); }, async () => { throw new Error('action'); }]) {
  const seen = []; let ran = false;
  let n = 0;
  try {
    await withListener({ readPhrase: async () => '', wait: async () => { n += 1; }, now: () => n }, async (ear) => {
      await ear.row(() => {}, action, 5).catch((e) => seen.push(e.message));
      await ear.row(() => {}, () => { ran = true; }, 5).catch((e) => seen.push(e.message));
    });
    seen.push('ended well');
  } catch (e) { seen.push(e.message); }
  got.push([...seen, ran]);
}
console.log(JSON.stringify(got));""")
        self.assertEqual(got, [["action", "action", "action", False]] * 2)

    def test_speech_after_a_row_that_failed_has_closed_is_late(self):
        for more in ({}, {"fail": True}):
            with self.subTest(more):
                plain = walk()["calls"]
                acts = [i for i, c in enumerate(plain) if c["name"] == "act"]
                options = {"fail": next(i for i in range(acts[1] + 9, len(plain)) if plain[i]["name"] == "read")} if more else {}
                closing = next(c["began"] for c in self.reads({"calls": plain}) if c["began"] >= plain[acts[1]]["ended"] + 1500)
                got = walk(**options, insert={"at": closing + 1, "phrase": "X", "stands": 50})
                self.assertEqual(got["error"], "read failed" if more else None)
                self.assertIn(["two", "X", True], got["heard"])

    def test_a_handler_that_is_async_fails_the_walk(self):
        # It is not waited for, and its own failure is not left over.
        for body in ("throw new Error('late');", ""):
            with self.subTest(body):
                got = node("""
const left = [];
process.on('unhandledRejection', (e) => left.push(e.message));
let n = 0; let error = null;
try {
  await withListener({ readPhrase: async () => (n > 2 ? 'a' : ''), wait: async () => { n += 1; }, now: () => n },
    (ear) => ear.row(async () => { __BODY__ }, () => {}, 5));
} catch (e) { error = e.message; }
await new Promise((resolve) => { setTimeout(resolve, 20); });
console.log(JSON.stringify([error, left]));""".replace("__BODY__", body))
                self.assertEqual(got, ["onPhrase returned a promise: it must do its work before it returns", []])

    def test_a_handler_that_throws_fails_the_walk(self):
        got = node("""
let n = 0; let said = null; const heard = [];
try {
  await withListener({ readPhrase: async () => String(n), wait: async () => { n += 1; }, now: () => n },
    (ear) => ear.row((p) => { heard.push(p); if (heard.length === 1) throw new Error('handler'); }, () => {}, 5));
} catch (e) { said = e.message; }
console.log(JSON.stringify([said, heard.length > 3]));""")
        self.assertEqual(got, ["handler", True])

    def test_it_gives_up_when_every_read_or_every_wait_fails(self):
        for name in ("read", "wait"):
            with self.subTest(name):
                got = walk(failAll=name)
                self.assertEqual(got["error"], f"{name} failed")
                self.assertLessEqual(len([c for c in got["calls"] if c["name"] == name]), 3)
                self.assertEqual(got["after"], 0)
        # While a command still runs: that is awaited, and then thrown.
        got = node("""
const got = [];
for (const name of ['readPhrase', 'wait']) {
  const vo = standIn();
  let broken = false; let ended = false; let error = null; let tries = 0;
  const failing = async () => {
    if (!broken) return vo[name]();
    if (++tries > 50) await vo.sleep(1000);
    throw new Error('gone');
  };
  try {
    await vo.run(withListener({ readPhrase: vo.readPhrase, wait: vo.wait, now: vo.now, [name]: failing },
      (ear) => ear.row(() => {}, async () => { broken = true; await vo.sleep(5000); ended = true; }, 2000)));
  } catch (e) { error = e.message; }
  got.push([tries, ended, error, vo.now() < 5200]);
}
console.log(JSON.stringify(got));""")
        self.assertEqual(got, [[3, True, "gone", True]] * 2)


if __name__ == "__main__":
    unittest.main()
