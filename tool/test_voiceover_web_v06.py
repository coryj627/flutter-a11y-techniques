"""V06's web VoiceOver presses of good-scrolling-table's two buttons.

The walk only passes over "Scroll left" and "Scroll right"; its spec then
presses each with VoiceOver's own activation (Codex, 2026-12-25). These tests
run the spec's own code, runPresses in web_tests/vo/v06_vo_presses.js, with
node, on a made-up page and a made-up VoiceOver whose commands take time and
speak meanwhile, and feed what it logs to tool/voiceover_web.py. The page is
wrong, or a call fails, in the first try only, and every later try is right,
so a wrong first try that was lost would show as a pass.

The last class runs the walk and the presses together, voiceOverWalks in
web_tests/vo/v06_vo_walks.js with the shared wait of speech_end.js, on the
stand-in clock of tool/test_vo_listener.py: every command must be sent once
VoiceOver has finished with the one before."""
import itertools
import json
import os
import re
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_vo_listener import STAND_IN  # noqa: E402
from test_voiceover_web_attempt_records import NODE, VO, generate, result  # noqa: E402

# The made-up page and VoiceOver. A scenario's keys, each for the first try:
#   dead        buttons whose callback is empty: the click comes, nothing moves
#   backwards   buttons that move the table the wrong way
#   lands       button -> the control the press lands on instead
#   lost        buttons whose press never reaches the page
#   lostAlways  as `lost`, in every try
#   silent      moves nothing and leaves no click, the table moved by itself
#   short       buttons that move the table only half the way
#   slow        the table moves 100 ms after its click, not at once
#   start       where the table is before the first press
#   said        "<side> on" or "<side> pressed" -> the phrases heard there
#   outFails    "<side> on" or "<side> pressed": the first read of its hearing out fails
#   loud        "<side> pressed": something new at every read, so never quiet
# `failAt` makes the n-th awaited call throw (1 the first), once.
WORLD = r"""
const NAMES = { 'scroll-right': 'Scroll right', 'scroll-left': 'Scroll left' };
const HINT = 'You are currently on a button. To click this button, press Control-Option-Space.';
const WIDTH = 345.5; const VIEW = 288; const MAX = WIDTH - VIEW;
async function run(scenario, failAt = 0) {
  let t = 0; let calls = 0; let tries = 0; let from = 0; let clicks = null; let cursor = null;
  let phrase = ''; let queue = []; let seenAt = 0; let actionEnds = null; let moves = null;
  const names = []; let pressing = false; let outFails = false; let noise = 0;
  const defect = () => (tries === 1 ? scenario : {});
  const call = (name) => { calls += 1; names.push(name); if (calls === failAt) throw new Stopped(`secret words from ${name}`); };
  const say = (key, usual) => {
    const list = defect().said?.[key] ?? usual;
    list.forEach((p, i) => queue.push({ at: t + 200 + 300 * i, p, odd: scenario.watch === p && tries === 1 }));
  };
  // A command takes 400 ms: what fails, fails at its end, with speech before it.
  const takes = async (name, begin) => {
    calls += 1; names.push(name); const fails = calls === failAt;
    begin();
    await new Promise((resolve, reject) => { actionEnds = { at: t + 400, done: () => (fails ? reject(new Error('secret words')) : resolve()) }; });
  };
  const table = () => ({ from, to: from + VIEW, width: WIDTH });
  const press = () => {
    const d = defect();
    const has = (k) => (d[k] ?? []).includes(cursor);
    if (has('lost') || (scenario.lostAlways ?? []).includes(cursor)) return;
    const to = cursor === 'scroll-right' ? MAX : 0;
    if (has('silent')) { from = to; return; }
    if (d.lands?.[cursor]) { clicks.push(d.lands[cursor]); return; }
    clicks.push(cursor);
    if (has('dead')) return;
    if (has('backwards')) from += cursor === 'scroll-right' ? -10 : 10;
    else if (has('short')) from = MAX / 2;
    else if (scenario.slow) moves = { at: t + 100, to };
    else from = to;
  };
  const lines = [];
  const act = {
    open: async () => { tries += 1; call('open'); from = defect().start ?? 0; clicks = null; phrase = 'Back button'; queue = []; cursor = null; moves = null; },
    focusButton: (button) => takes('focus', () => { pressing = false; cursor = button; say('right on', ['Scroll right button group', HINT]); }),
    previous: () => takes('previous', () => { pressing = false; cursor = 'scroll-left'; say('left on', ['Scroll left button', HINT]); }),
    act: () => takes('act', () => { pressing = true; press(); say(cursor === 'scroll-right' ? 'right pressed' : 'left pressed', []); }),
    look: async (arm) => {
      call(arm ? 'look before' : 'look after');
      if (arm) clicks = [];
      else if (scenario.watch === 'page' && tries === 1 && cursor === scenario.watchOn && !seenAt) seenAt = calls;
      return { table: scenario.gone && !arm && tries === 1 ? null : table(), clicks: clicks && [...clicks] };
    },
    read: async () => {
      call('read');
      if (outFails) { outFails = false; throw new Error('secret words from read'); }
      if (pressing && defect().loud === cursor) { noise += 1; phrase = noise % 2 ? HINT : `${NAMES[cursor]} button`; return phrase; }
      while (queue.length && queue[0].at <= t) { const q = queue.shift(); phrase = q.p; if (q.odd && !seenAt) seenAt = calls; break; }
      return phrase;
    },
    wait: async (ms) => {
      call('wait'); t += ms;
      if (moves && moves.at <= t) { from = moves.to; moves = null; }
      if (actionEnds && actionEnds.at <= t) { const a = actionEnds; actionEnds = null; a.done(); }
      await null; await null; await null; await null;
    },
    // VoiceOver is heard for two more reads, as speech_end.js does at the least.
    hearOut: async (hear) => {
      const at = `${cursor === 'scroll-right' ? 'right' : 'left'} ${pressing ? 'pressed' : 'on'}`;
      outFails = defect().outFails === at;
      await hear(); await hear();
    },
    now: () => t,
    log: (n, row, judged) => lines.push([w.pressKey(n, row.side), w.pressText(row, judged)]),
  };
  // A capture that stopped waits for its command to end: time goes on for it.
  const clock = setInterval(() => { if (actionEnds) { const a = actionEnds; actionEnds = null; a.done(); } }, 0);
  let out;
  try { out = await w.runPresses(act); } catch (e) { out = { verdict: 'threw', reason: 'open or the first read' }; }
  clearInterval(clock);
  const text = lines.map(([k, l]) => `| \`${k}\` | ${l} |`);
  return { ...out, calls, names, seenAt, lines: lines.map(([k, l]) => `V06VO chromium ${k} | ${l}`), problems: w.pressProblems(text) };
}
"""


def node(script):
    code = (f"import * as w from {json.dumps(os.path.join(VO, 'v06_vo_presses.js'))};\n"
            f"import {{ Stopped }} from {json.dumps(os.path.join(VO, 'v06_vo_session.js'))};\n" + WORLD + script)
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, timeout=300)
    if out.returncode:
        raise AssertionError(out.stderr)
    return json.loads(out.stdout)


def run(**scenario):
    return node(f"console.log(JSON.stringify(await run({json.dumps(scenario)})));")


def tool(got):
    """The tool's transcript and exit status for a run that logged `got`'s
    rows: Playwright's own exit is the spec's last expectation."""
    ok = got["verdict"] == "right"
    return generate("V06", got["lines"], returncode=0 if ok else 1, failed=[] if ok else ["good-scrolling-table"])


@unittest.skipUnless(NODE, "needs node")
class ThePressesAreJudged(unittest.TestCase):
    def wrong(self, got, *said):
        self.assertEqual(got["verdict"], "wrong", got["reason"])
        self.assertEqual(got["tries"], 1, "a wrong try is never followed by another")
        for words in said:
            self.assertIn(words, got["reason"])
        self.assertTrue(got["problems"], "the transcript's judge passed it")
        text, status = tool(got)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertNotEqual(status, 0)
        self.assertIn("(wrong: ", text)

    def rescued(self, got, why):
        self.assertEqual((got["verdict"], got["tries"]), ("right", 2), got["reason"])
        self.assertIn(f"(incomplete: {why})", "\n".join(got["lines"]))
        self.assertEqual(got["problems"], [])

    def test_a_right_page_passes_at_once(self):
        got = run()
        self.assertEqual((got["verdict"], got["tries"]), ("right", 1), got["reason"])
        self.assertEqual(got["problems"], [])
        text, status = tool(got)
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertEqual(status, 0)
        self.assertIn("| `good-scrolling-table-press-1-right` | on it: Scroll right button group / You are", text)
        self.assertIn("pressed: (nothing new) [table 0 to 288 of 345.5, then 57.5 to 345.5 of 345.5; "
                      "read: 5100 ms after the press; clicks: scroll-right; failed: nothing] (right: ", text)
        self.assertIn("| `good-scrolling-table-press-1-left` |", text)

    def test_a_button_whose_callback_is_empty(self):
        for button in ("scroll-right", "scroll-left"):
            with self.subTest(button):
                self.wrong(run(dead=[button]), f"{button} was pressed and the table did not move")

    def test_a_press_that_moves_the_wrong_way(self):
        self.wrong(run(backwards=["scroll-right"]), "the wrong way")
        self.wrong(run(backwards=["scroll-left"]), "the wrong way")

    def test_a_press_that_lands_on_another_control(self):
        self.wrong(run(lands={"scroll-right": "other: button Back"}), 'landed on "other: button Back"')
        self.wrong(run(lands={"scroll-left": "scroll-right"}), 'landed on "scroll-right"')

    def test_a_press_that_stops_half_way_and_one_that_takes_the_table_away(self):
        self.wrong(run(short=["scroll-right"]), "did not reach its right end")
        self.wrong(run(gone=True), "the table was gone")

    def test_words_of_another_control(self):
        self.wrong(run(said={"right on": ["Scroll left button"]}), "on arriving", "Scroll left button")
        self.wrong(run(said={"right pressed": ["Back button"]}), "after the press", "Back button")
        self.wrong(run(said={"left pressed": ["Scroll left dimmed button"]}), "dimmed")
        self.wrong(run(said={"right pressed": ["You are currently on a heading level 2."]}), "not about a button")
        self.wrong(run(said={"right pressed": ["To choose this menu item, press Control-Option-Space."]}), "not about a button")

    def test_the_forms_recordings_have_are_let_pass(self):
        web = ("You are currently on a button, inside of web content. To click this button, press "
               "Control-Option-Space. To exit this web area, press Control-Option-Shift-Up Arrow.")
        for said in ({"right on": ["group", "Scroll right button", web]},
                     {"right pressed": ["Scroll right button", web], "left pressed": ["Scroll left button group"]},
                     {"right on": ["Scroll right button " + web]},
                     {"right on": ["Scroll right button", "You are currently on a button, group, inside of web content."]}):
            with self.subTest(said):
                got = run(said=said)
                self.assertEqual((got["verdict"], got["tries"]), ("right", 1), got["reason"])
                self.assertEqual(got["problems"], [])

    def test_help_and_the_buttons_words_in_one_phrase(self):
        # Codex, round 3: the full stop that joins the two is no word.
        web = "You are currently on a button, inside of web content."
        for side, name in (("right", "Scroll right"), ("left", "Scroll left")):
            for at in ("on", "pressed"):
                key = f"{side} {at}"
                for form in (f"{name} button. {web}", f"{name} button group. {web}", f"{web} {name} button", f"{name} button {web}"):
                    with self.subTest(key=key, form=form):
                        got = run(said={key: [form]})
                        self.assertEqual((got["verdict"], got["tries"]), ("right", 1), got["reason"])
                        self.assertEqual(got["problems"], [])
                got = run(said={key: [f"group. {web}", f"{name} button"]})
                self.assertEqual((got["verdict"], got["tries"]), ("right", 1), got["reason"])
                for form in (f"Back button. {web}", f"{name} button. {web} dialog", f"dialog. {web} {name} button", f"{name} button. dialog. {web}",
                             f"{name} button. You are currently on a slider.", f"{name} button.. {web}", f"{name} button.", f"{name} dimmed button. {web}"):
                    with self.subTest(key=key, form=form):
                        self.wrong(run(said={key: [form]}), "on arriving" if at == "on" else "after the press")

    def test_a_read_that_fails_late_hides_no_dead_button(self):
        # Codex, round 3: the table has had its five seconds.
        read = "failed: reading VoiceOver's last phrase failed]"
        for button, side in (("scroll-right", "right"), ("scroll-left", "left")):
            for late in ({"outFails": f"{side} pressed"}, {"loud": button}):
                for kind, said in (("dead", "did not move"), ("short", f"did not reach its {side} end")):
                    with self.subTest(button=button, late=late, kind=kind):
                        got = run(**late, **{kind: [button]})
                        self.wrong(got, said)
                        self.assertIn(read if "outFails" in late else "be quiet failed]", got["lines"][-1])
                        # The row alone judges the same: what fails is its last-try rule, not the row.
                        self.assertFalse([p for p in got["problems"] if "was recorded" in p], got["problems"])
                        # And it cannot be written down as one to try again.
                        again = [l.replace("V06VO chromium ", "| `").replace(" | on it", "` | on it").replace("(wrong:", "(incomplete:") + " |"
                                 for l in got["lines"]]
                        found = node(f"console.log(JSON.stringify(w.pressProblems({json.dumps(again)})));")
                        self.assertTrue([p for p in found if "was recorded incomplete and judges wrong" in p], found)
                # A button that works is only tried again.
                self.rescued(run(**late), "reading VoiceOver's last phrase failed" if "outFails" in late else "waiting for VoiceOver to be quiet failed")
            self.rescued(run(outFails=f"{side} on"), "reading VoiceOver's last phrase failed")

    def test_a_lost_press_is_incomplete_and_never_passes(self):
        self.rescued(run(lost=["scroll-right"]), "the press did not reach the page")
        self.rescued(run(lost=["scroll-left"]), "the press did not reach the page")
        got = run(lostAlways=["scroll-left"])
        self.assertEqual((got["verdict"], got["tries"]), ("incomplete", 3))
        self.assertTrue(got["problems"])
        text, status = tool(got)
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertNotEqual(status, 0)

    def test_what_proves_nothing_is_incomplete(self):
        self.rescued(run(silent=["scroll-right"]), "the table moved and no press reached the page")
        self.rescued(run(start=20), "the table was not at its other end before the press")
        self.rescued(run(said={"right on": []}), "the button was not read as VoiceOver came to it")
        self.rescued(run(said={"right on": ["You are currently on a button."]}), "the button was not read as VoiceOver came to it")
        note = "Claude, Done, text group To open the notifications menu, press Control-Option-N."
        self.rescued(run(said={"right pressed": [note]}), "a notification was read")

    def test_no_notification_is_written_in_a_press_row(self):
        hint = "To open the notifications menu, press Control-Option-N."
        for key in ("right on", "right pressed", "left on", "left pressed"):
            name = "Scroll right" if key.startswith("right") else "Scroll left"
            usual = [f"{name} button"] if key.endswith(" on") else []
            for note, verdict in ((f"Claude, Quincy plum group {hint}", "right"), ("Claude, Quincy pl", "right"), (f"Quincy plum {hint}", "right"),
                                  (f"{name} button Claude, Quincy plum {hint}", "right"), (f"{name} button Claude, Quincy plum", "right"),
                                  ("You are currently on a Claude, Quincy plum.", "right"),
                                  # Another control's words beside it are kept, and wrong.
                                  (f"{'Scroll left' if name == 'Scroll right' else 'Scroll right'} button Quincy plum {hint}", "wrong"),
                                  ("Back button Claude, Quincy plum", "wrong"),
                                  (f"Quincy plum. You are currently in a group. {hint}", "right")):
                for phrases in ([*usual, note], [note, *usual]):
                    with self.subTest(key=key, phrases=phrases):
                        got = run(said={key: phrases})
                        # Spoiled, the try is made again; other words with it are wrong for good.
                        self.assertEqual((got["verdict"], got["tries"]), (verdict, 2 if verdict == "right" else 1), got["lines"])
                        self.assertEqual(got["problems"] == [], verdict == "right", got["problems"])
                        text, _ = tool(got)
                        self.assertNotRegex(text + got["reason"] + "".join(got["problems"]), r"(?i)quincy|plum")
                        self.assertIn("withheld", text)

    def test_a_notification_does_not_hide_a_dead_button_or_wrong_words(self):
        note = "Claude, Done, text group To open the notifications menu, press Control-Option-N."
        self.wrong(run(said={"right pressed": [note]}, dead=["scroll-right"]), "did not move")
        self.wrong(run(said={"right pressed": [note, "Back button"]}), "Back button")
        self.wrong(run(said={"right pressed": ["Back button", note]}), "Back button")


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfThePressesFails(unittest.TestCase):
    """The real code with each awaited call of its first try failing in turn.
    Once the wrong thing has been seen, a failure at any later call leaves the
    result wrong, with no second try; a failure at or before it may be
    rescued, and never makes a wrong row of what was not seen."""

    def sweep(self, scenario):
        got = node(
            f"const s = {json.dumps(scenario)}; const whole = await run(s); const rows = [];\n"
            "for (let k = 1; k <= whole.calls; k++) {\n"
            "  const r = await run(s, k);\n"
            "  rows.push([k, whole.names[k - 1], r.verdict, r.tries ?? 0, r.lines.some((l) => l.includes('(wrong: ')), r.lines.join('\\n').includes('secret')]);\n"
            "}\nconsole.log(JSON.stringify({ whole, rows }));")
        self.assertGreater(len(got["rows"]), 100)
        self.assertEqual([r for r in got["rows"] if r[5]], [], "an error's own words in a row")
        return got

    def check(self, watch, **scenario):
        got = self.sweep({**scenario, **watch})
        whole = got["whole"]
        self.assertEqual((whole["verdict"], whole["tries"]), ("wrong", 1), whole["reason"])
        seen = whole["seenAt"]
        self.assertGreater(seen, 0)
        lost = [r for r in got["rows"] if r[0] > seen and (r[2], r[3], r[4]) != ("wrong", 1, True)]
        self.assertEqual(lost, [], "a failure hid what had been seen")
        early = [r for r in got["rows"] if r[0] <= seen and r[4]]
        return got, early

    def test_wrong_words(self):
        for key in ("right on", "right pressed", "left on", "left pressed"):
            with self.subTest(key):
                words = "Table that scrolls sideways heading level 1"
                _, early = self.check({"watch": words}, said={key: [words]})
                # A command fails at its end, with speech before it: the one
                # that was running when the words were heard is no exception.
                self.assertEqual([r for r in early if r[1] not in ("focus", "previous", "act")], [])
                self.assertLessEqual(len(early), 1)

    def test_a_wrong_page(self):
        for button in ("scroll-right", "scroll-left"):
            for kind in ("dead", "backwards"):
                with self.subTest(button=button, kind=kind):
                    self.check({"watch": "page", "watchOn": button}, **{kind: [button]})
            for kind in ("dead", "short"):
                with self.subTest(button=button, kind=kind):
                    # Whichever call fails: a click, and the page read five seconds after it, is wrong.
                    got = node(f"const s = {json.dumps({kind: [button]})}; const n = (await run(s)).calls; const out = [];\n"
                               "for (let k = 1; k <= n; k++) { const r = await run(s, k); out.push([r.verdict, r.tries, r.lines]); }\n"
                               "console.log(JSON.stringify(out));")
                    late = 0
                    for verdict, tries, lines in got:
                        for line in lines:
                            read = re.search(r"-press-1-.*read: (\d+) ms after the press; clicks: scroll-", line)
                            if read and int(read[1]) >= 5000 and f"clicks: {button};" in line:
                                late += "failed: nothing" not in line
                                self.assertEqual((verdict, tries), ("wrong", 1), line)
                    self.assertGreater(late, 3)

    def test_a_table_that_had_no_time_to_move_is_not_a_dead_button(self):
        # The page is read straight after a call that failed: the click has
        # come and the table is still where it was.
        got = self.sweep({"slow": True})
        self.assertEqual(got["whole"]["verdict"], "right")
        self.assertEqual([r for r in got["rows"] if r[4] or r[2] == "wrong"], [])

    def test_a_right_walk_is_never_wrong_and_is_rescued(self):
        got = self.sweep({})
        self.assertEqual(got["whole"]["verdict"], "right")
        self.assertEqual([r for r in got["rows"] if r[4] or r[2] == "wrong"], [])
        # Every failure is recorded, a page that does not open and VoiceOver
        # that cannot be read then included, and the second try is right.
        self.assertEqual([r for r in got["rows"] if (r[2], r[3]) != ("right", 2)], [])

    def test_a_row_says_which_call_failed(self):
        for name, words in {"focus": "moving VoiceOver's cursor to the button", "act": "VoiceOver's activation",
                            "look before": "reading the page before the press", "look after": "reading the page after the press",
                            "read": "reading VoiceOver's last phrase", "wait": "the wait between two reads"}.items():
            with self.subTest(name):
                got = node("const names = (await run({})).names;\n"
                           f"console.log(JSON.stringify(await run({{}}, 1 + names.indexOf({json.dumps(name)}, 2))));")
                self.assertIn(f"failed: {words} failed] (incomplete: {words} failed)", got["lines"][0])


@unittest.skipUnless(NODE, "needs node")
class TheTranscriptsRowsAreJudgedAgain(unittest.TestCase):
    """pressProblems, which web_tests/v06_reflow_adaptive_layout.spec.js runs
    on the committed transcript, from the rows alone."""

    def problems(self, *lines):
        return node(f"console.log(JSON.stringify(w.pressProblems({json.dumps(list(lines))})));")

    def test_each_change_to_a_right_recording_is_found(self):
        lines = [l.replace("V06VO chromium ", "| `").replace(" | on it", "` | on it") + " |" for l in run()["lines"]]
        right, left = lines
        self.assertEqual(self.problems(right, left), [])
        second = [l.replace("press-1", "press-2") for l in lines]
        lost = right.replace("then 57.5 to 345.5", "then 0 to 288").replace("clicks: scroll-right", "clicks: none").replace("(right:", "(incomplete:")
        self.assertNotEqual(lost, right)
        self.assertEqual(self.problems(lost, *second), [])
        for what, rows in {
            "no row": [],
            "one row of two": [right],
            "the rows the wrong way round": [left, right],
            "a row twice": [right, right, left],
            "a try after a right one": [right, left, *second],
            "a try that begins at 2": second,
            "the last try incomplete": [lost],
            "a dead button recorded right": [right.replace("then 57.5 to 345.5", "then 0 to 288"), left],
            "no press recorded right": [right.replace("clicks: scroll-right", "clicks: none"), left],
            "another control recorded right": [right.replace("clicks: scroll-right", "clicks: other: button Back"), left],
            "a dead button recorded incomplete, then right": [
                right.replace("then 57.5 to 345.5", "then 0 to 288").replace("(right:", "(incomplete:"), *second],
            "a dead button recorded wrong, then right": [
                right.replace("then 57.5 to 345.5", "then 0 to 288").replace("(right:", "(wrong:"), *second],
            "a right row recorded incomplete, then right": [right.replace("(right:", "(incomplete:"), *second],
            "a lost press recorded wrong, then right": [lost.replace("(incomplete:", "(wrong:"), *second],
            "other words recorded right": [right.replace("pressed: (nothing new)", "pressed: Back button"), left],
            "a page read too soon recorded right": [right.replace("read: 5100 ms", "read: 4999 ms"), left],
            "a row that does not say when": [right.replace("read: 5100 ms after the press", "read: not read"), left],
            "a malformed row": [right.replace("clicks:", "click:"), left],
            "four tries": [*(lost.replace("press-1", f"press-{n}") for n in (1, 2, 3)),
                           *(l.replace("press-1", "press-4") for l in lines)],
        }.items():
            with self.subTest(what):
                self.assertNotIn(rows, ([right, left],), "the case changes nothing")
                self.assertTrue(self.problems(*rows))


# A made-up screen, page and VoiceOver on the stand-in clock. VoiceOver says a
# stop's words 50 ms a character and its help 1.6 s after them, and takes back
# the words of a stop whose command came while it was still at the one before,
# as the stand-in of tool/test_vo_speech_end.py does. A scenario's keys:
#   slug      the example; its stops are the screen, with "end of group"
#   old       the walk before the shared wait: a phrase that has not changed
#             for 1.2 s is taken, and the next command is sent
#   skip      the n-th wait (0 the first) returns at once
#   presses   the presses follow the walk
#   lone      stops whose words are never said, their help alone
#   noHelp    no help at all
#   slowHelp  help this many ms after the words; a pressed button is read
#             again, with its group, 4 s after the press
#   says      stop -> the words said there instead
#   late      stop -> words said over it 1 s after its own
#   exact     stop -> all that is read there, [ms after its command, phrase]
#   once      stop -> the same, the first time that stop is reached
#   past      the same, a list for each move on that has nowhere to go, null for silence
#   stays     stop, or "Back" -> the same, for each move on that leaves the cursor there before one goes on
#   placed    number of a stop -> the number of the stop at whose place it is
#   pressed   button -> the same, after its press
#   starts    the same, after the focus on Back; clicked: after the click; backs: after a move back to a stop
#   again     the same, when the stop is reached once more by a move on
#   after     how many ms the clock goes on after the walk
#   note      the wait's note: "hangs" or "fails"; letGo: it is given an end
#   silent    stops of which nothing at all is said, nor any help
#   silentBack  on a move back only the help before it still stands
#   loses     how many moves back from the last stop lose the cursor: it is on
#             Back again, and `lost` is what is read there, at `lostAt` where given
#   noGroup   no "end of group"; without: stops the screen lacks; endAt: the
#             place of "end of group", where it is another stop's
#   pages     the page's snapshot at each walk that is not the expected one: [walk, snapshot]
#   pagesEnd  the same, after the walk
#   tips      Back's tooltip, open: a list of [walk, "open" or "end", how many ms after the pointer has gone it closes, null for never]
#   pressPage, pressWidth  another page, or width, on the first load before the presses
#   notShown  the walks whose page's "Example" heading does not come; width: the page's
#   browser   whose walk it is, chromium where not given
#   loop      the walks of one example, as the spec makes them
#   hangs     the n-th call of all never returns (0 the first)
#   fails     the n-th call fails, once
#   dead      from the n-th call on, every call that is `deadCalls`, or each, fails
#   talks     from this stop on, VoiceOver says something new every second
#   watch     a phrase: `seen` is the number of the call that first read it
#   failRead  the n-th read fails
#   slowSend  each move takes this many ms to send
#   lags      VoiceOver takes up a stop this many ms after its command
HEARD = r"""
import { speechEnd, limitFor, longestWait } from __SPEECH_END__;
import * as k from __WALKS__;
import { bounds, letGo } from __SESSION__;
import { pressLine } from __PRESSES__;
__STAND_IN__
const BUTTONS = { 'Scroll left button': 'scroll-left', 'Scroll right button': 'scroll-right' };
async function heard(sc) {
  const vo = standIn({ readMs: sc.readMs ?? 95 });
  const screen = [...k.screenStops(sc.slug), k.EXAMPLE_HEADING, ...k.EXPECTED_STOPS[sc.slug], ...(sc.noGroup ? [] : [k.END_OF_GROUP])]
    .filter((stop) => !sc.without?.includes(stop));
  const at = (i) => `10, ${100 + 20 * i}, 300, ${118 + 20 * i}`;
  let cursor = -1; let pending = []; let speaking = 0; let done = 0; let from = 0; let clicks = [];
  const sent = []; const notes = []; let spoke = '';
  const said = () => pending.filter((p) => p.at <= vo.now()).at(-1)?.phrase ?? 'Playwright window';
  const say = (words, { after = sc.lags ?? 20, lone = false, late } = {}) => {
    const t = vo.now(); const dropped = t < speaking;
    pending = pending.filter((p) => p.at <= t);
    if (words === null) { done = t + limitFor(spoke.length); return; }
    const before = spoke; if (!lone) spoke = late ?? words;
    if (!lone) {
      pending.push({ at: t + after, phrase: words });
      if (dropped) pending.push({ at: t + after + 15, phrase: '' });
    } else pending.push({ at: t + after, phrase: '' });
    if (late) pending.push({ at: t + after + 1000, phrase: late });
    speaking = t + after + 50 * words.length;
    const help = speaking + (sc.slowHelp ?? 1600);
    if (!sc.noHelp) pending.push({ at: help, phrase: 'You are currently on a button, inside of web content.' });
    done = Math.min(sc.noHelp ? Infinity : help, lone ? t + limitFor(before.length) : t + after + limitFor(spoke.length));
  };
  const command = (name, act) => vo.call(name, async () => { sent.push({ name, early: vo.now() < done }); act(); if (sc.slowSend) await vo.sleep(sc.slowSend); });
  const exactly = (list) => {
    pending = pending.filter((p) => p.at <= vo.now()).concat(list.map(([ms, phrase]) => ({ at: vo.now() + ms, phrase })));
    done = vo.now() + list.at(-1)[0]; speaking = 0; spoke = list.at(-1)[1];
  };
  const reached = {};
  const once = { ...sc.once }; let past = 0;
  const firstTime = (words) => { const list = once[words]; delete once[words]; return list; };
  const stop = (i) => (once[screen[i]] ? exactly(firstTime(screen[i])) : (reached[i] = (reached[i] ?? 0) + 1) > 1 && sc.again?.[screen[i]] ? exactly(sc.again[screen[i]]) : sc.silent?.includes(screen[i]) ? say(null) : sc.exact?.[screen[i]] ? exactly(sc.exact[screen[i]]) : say(sc.says?.[screen[i]] ?? screen[i], { lone: (sc.lone ?? []).includes(screen[i]), late: sc.late?.[screen[i]] }));
  let loses = sc.loses ?? 0; let isLost = false;
  const move = (by) => () => {
    isLost = false;
    if (by < 0 && loses > 0 && cursor === screen.length - 1) { loses -= 1; isLost = true; cursor = -1; exactly(sc.lost); return; }
    const stays = by > 0 ? sc.stays?.[screen[cursor] ?? 'Back'] : null;
    if (stays?.length > 0) { const said = stays.shift(); if (said) exactly(said); else say(null); return; }
    const to = Math.min(Math.max(cursor + by, -1), screen.length - 1);
    if (to === cursor) { const said = by > 0 ? sc.past?.[past++] : null; if (said) exactly(said); else say(null); return; }
    cursor = to;
    if (to < 0) say('Back button'); else if (by < 0 && sc.backs?.[screen[to]]) exactly(sc.backs[screen[to]]); else if (by < 0 && sc.silentBack) say(null); else stop(to);
  };
  let reads = 0;
  let told = null; // what `talks` has VoiceOver say now
  const readPhrase = vo.call('read', () => { if (told !== null) return told; if (reads++ === sc.failRead) throw new Error('read failed'); return said(); }, 95);
  const alarm = (ms, ring) => { let on = true; vo.sleep(ms).then(() => { if (on) ring(); }); return () => { on = false; }; };
  const written = (n) => {
    notes.push(n);
    if (sc.note === 'hangs') return new Promise(() => {});
    if (sc.note === 'fails') return Promise.reject(new Error('secret words from the note'));
    return null;
  };
  const real = speechEnd({ readPhrase, now: vo.now, note: sc.letGo ? letGo(written, { alarm }) : written });
  let waits = 0; let commands = 0;
  const end = { ...real, command: (send) => { commands += 1; return real.command(send); }, finished: async (step) => (waits++ === sc.skip ? null : real.finished(step)) };
  const calls = {
    front: vo.call('front', () => {}, 200),
    click: command('click', () => { if (sc.clicked) exactly(sc.clicked); else say('heading level 2 Example'); }),
    focusBack: command('focus Back', () => { cursor = -1; if (sc.starts) exactly(sc.starts); else say('Playwright window Back button has keyboard focus'); }),
    next: command('next', move(1)), previous: command('previous', move(-1)),
    position: vo.call('position', () => (isLost && sc.lostAt ? sc.lostAt : sc.endAt && screen[cursor] === k.END_OF_GROUP ? at(sc.endAt + cursor) : at(sc.placed?.[cursor] ?? cursor)), 95),
  };
  // Each call the walk awaits, counted, and the clock's own alarm.
  let nth = 0; const awaited = []; let seen = null;
  const goes = (name, call) => (...args) => {
    const n = nth++; awaited.push({ name, at: vo.now() });
    if (n === sc.hangs) return new Promise(() => {});
    if (n === sc.fails || (sc.dead !== undefined && n >= sc.dead && (sc.deadCalls ?? name) === name)) return Promise.reject(new Error(`secret words from ${name}`));
    return call(...args);
  };
  const stopped = [];
  const clock = { now: vo.now, alarm, onStop: (what) => stopped.push({ what, at: vo.now() }) };
  const over = (f) => Object.fromEntries(Object.entries(f).map(([name, call]) => [name, goes(name, call)]));
  const browser = sc.browser ?? 'chromium';
  const walks = k.voiceOverWalks({ title: k.EXAMPLE_SCREENS[sc.slug][0], end: { ...end, readPhrase: goes('read', async () => {
    const n = nth - 1; const p = sc.talks && screen[cursor] === sc.talks ? `word ${Math.floor(vo.now() / 1000)}` : null;
    if (p) told = p;
    const gave = await end.readPhrase();
    if (gave === sc.watch) seen ??= n;
    return gave;
  }) }, ...over({ wait: vo.wait, ...calls }), ...clock });
  // The walk as it was: it starts, and takes a phrase, once none is new.
  const quiet = async (ms) => {
    let phrase = await readPhrase(); let since = vo.now();
    while (vo.now() - since < ms) { await vo.wait(); const p = await readPhrase(); if (p !== phrase) { phrase = p; since = vo.now(); } }
    return phrase;
  };
  const before = async () => {
    await calls.front(); await calls.click(); await calls.focusBack(); await quiet(2000);
    const capture = async () => ({ phrase: await quiet(1200), position: await calls.position() });
    return k.collectWalk({ next: calls.next, previous: calls.previous, capture, start: await capture() });
  };
  const rows = []; const pressLines = []; let loads = 0; const others = [];
  const page = {
    reload: () => k.openedPage({ slug: sc.slug, open: vo.call('reload', () => { from = 0; loads += 1; }, 500), shown: async () => {},
      snapshot: async () => (loads === 1 && sc.pressPage !== undefined ? sc.pressPage : k.EXPECTED_PAGES[sc.slug]), width: async () => (loads === 1 ? sc.pressWidth ?? 320 : 320),
      log: (seen) => others.push(seen) })(),
    focusButton: (button) => command(`focus ${button}`, () => { cursor = screen.findIndex((s) => BUTTONS[s] === button); stop(cursor); })(),
    act: command('act', () => {
      clicks.push(BUTTONS[screen[cursor]]); from = clicks.at(-1) === 'scroll-right' ? 57.5 : 0;
      if (sc.pressed?.[screen[cursor]]) exactly(sc.pressed[screen[cursor]]);
      else if (sc.slowHelp) say(`${screen[cursor]} group`, { after: 4000 }); else say(null);
    }),
    look: vo.call('look', (arm) => { if (arm) clicks = []; return { table: { from, to: from + 288, width: 345.5 }, clicks: [...clicks] }; }, 50),
    wait: vo.wait, now: vo.now, log: (n, row, judged) => { rows.push([n, row.side, judged.verdict, row.arrived, row.said]); pressLines.push(pressLine(n, row, judged)); },
  };
  // The page of each walk, opened as the spec does it, each call counted.
  let opened = 0;
  let asked = 0; let gone = 0;
  const tipped = (page) => {
    const tip = (sc.tips ?? []).find(([n, which]) => n === opened && which === (asked === 1 ? 'open' : 'end'));
    return tip && (tip[2] === null || vo.now() - gone < tip[2]) ? page.replace('- button "Back"', '- button "Back Back"') : page;
  };
  const opens = over({ open: vo.call('open', () => { opened += 1; asked = 0; }, 500), away: vo.call('away', () => { asked += 1; gone = vo.now(); }, 5),
    shown: vo.call('shown', () => { if (sc.notShown?.includes(opened)) throw new Error('no heading'); }, 600), width: vo.call('width', () => sc.width ?? 320, 20),
    snapshot: vo.call('snapshot', () => tipped(((asked === 1 ? sc.pages : sc.pagesEnd) ?? []).find(([n]) => n === opened)?.[1] ?? k.EXPECTED_PAGES[sc.slug]), 50) });
  const bound = bounds(clock);
  // The page, as Playwright has it.
  const shownPage = { mouse: { move: opens.away }, locator: () => ({ ariaSnapshot: opens.snapshot }), evaluate: opens.width, waitForTimeout: vo.sleep };
  const { snapshot, width } = k.pageReads({ slug: sc.slug, page: () => shownPage, bound });
  const open = k.openedPage({ slug: sc.slug, open: bound('opening the page', opens.open), snapshot,
    shown: bound('waiting for the screen', opens.shown), width,
    log: (seen) => others.push(`| \`${sc.slug}-walk-${tries.length + 1}-page\` | ${seen} |`) });
  let walk = null; let judged = null; let pressed = null; let error = null; let loop = null; let tries = null;
  const rowsOf = (n, w, j) => [k.transcriptRow(sc.slug, n, w.stops, j.verdict, j.reason), ...['page', 'page-end'].map((which, i) => k.pageRow(sc.slug, n, sc.loop ? [w.page, w.pageEnd][i] : k.EXPECTED_PAGES[sc.slug], which)), k.startRow(sc.slug, n, w.start), k.positionsRow(sc.slug, n, w.positions),
    ...(w.witness || w.cut ? [k.endRow(sc.slug, n, w.witness, w.cut)] : []), k.unresolvedRow(sc.slug, n, w.unresolved)];
  try {
    await vo.run((async () => {
      if (sc.loop) {
        tries = [];
        loop = await k.runWalks(async () => { walk = await walks.walk(40, open, snapshot); return walk; }, () => k.judgeExample(sc.slug, walk, browser), { log: (n, _, j) => tries.push(rowsOf(n, walk, j)) });
        judged = loop;
        return;
      }
      walk = await (sc.old ? before() : walks.walk(40));
      if (sc.after) await vo.sleep(sc.after);
      judged = k.judgeCollectedWalk(walk, k.EXPECTED_STOPS[sc.slug], k.screenStops(sc.slug), k.judgeOptions(sc.slug, browser));
      if (sc.presses) pressed = await walks.press({ ...page, ...over({ focusButton: page.focusButton, act: page.act, look: page.look, wait: vo.wait }) });
    })());
  } catch (e) { error = e.message; }
  // The walk's rows, and the verdict they give when the transcript is judged again.
  let row = null; let again = null; let text = null;
  if (judged) {
    tries ??= [rowsOf(1, walk, judged)];
    row = tries.at(-1)[0];
    text = [`## ${browser}`, ...tries.flat()].join('\n');
    const found = k.judgeTranscript(text).filter((p) => p.startsWith(`${browser} ${sc.slug}: `) && !p.endsWith('no press'));
    again = found.length === 0 ? 'complete' : found.map((p) => /recorded \w+ and judges (\w+)$/.exec(p)?.[1]).find(Boolean) ?? found.join('; ');
  }
  return { walk, loop, tries, others, row, text, again, judged, pressed, rows, pressLines, sent, commands, awaited, stopped, seen, waits, notes, error, ms: vo.now(), texts: k.waitedTexts(sc.slug).length, most: longestWait(k.waitedTexts(sc.slug)) };
}
"""


def heard(*scenarios):
    code = (HEARD.replace("__SPEECH_END__", json.dumps(os.path.join(VO, "speech_end.js")))
            .replace("__WALKS__", json.dumps(os.path.join(VO, "v06_vo_walks.js"))).replace("__STAND_IN__", STAND_IN)
            .replace("__PRESSES__", json.dumps(os.path.join(VO, "v06_vo_presses.js")))
            .replace("__SESSION__", json.dumps(os.path.join(VO, "v06_vo_session.js")))
            + f"\nconst out = [];\nfor (const sc of {json.dumps(scenarios)}) out.push(await heard(sc));\nconsole.log(JSON.stringify(out));")
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, timeout=300)
    if out.returncode:
        raise AssertionError(out.stderr[-3000:])
    got = json.loads(out.stdout)
    # Whatever the walk, its rows alone are judged as it was.
    for one in got:
        if one["judged"] and one["again"] != one["judged"]["verdict"]:
            raise AssertionError((one["again"], one["judged"], one["row"]))
    return got


SLUGS = ["good-wrap", "good-expanded", "good-scrolling-table", "good-navigation-by-width", "good-text-spacing",
         "bad-scroll-row", "bad-fixed-width", "bad-extended-rail", "bad-fixed-height"]
BAR = "good-navigation-by-width"
TABLE = "good-scrolling-table"


def early(got):
    return [i for i, c in enumerate(got["sent"]) if c["early"]]


@unittest.skipUnless(NODE, "needs node")
class EveryCommandWaitsForVoiceOver(unittest.TestCase):
    def test_a_voiceover_that_drops_words_costs_the_old_walk_stops_and_this_one_none(self):
        for slug, old, new in zip(SLUGS, heard(*({"slug": s, "old": True} for s in SLUGS)), heard(*({"slug": s} for s in SLUGS))):
            with self.subTest(slug=slug):
                self.assertIn("", old["walk"]["stops"])
                self.assertNotEqual(old["judged"]["verdict"], "complete")
                self.assertTrue(early(old))
                self.assertIsNone(new["error"])
                self.assertEqual(new["judged"]["verdict"], "complete", new["judged"])
                self.assertEqual(new["walk"]["unresolved"], [])
                self.assertEqual(new["walk"]["start"]["phrase"], "Playwright window Back button has keyboard focus")
                self.assertEqual(early(new), [])

    def test_each_wait_left_out_is_seen(self):
        # Help late enough that the presses' own listening is over before it.
        base = {"slug": TABLE, "presses": True, "slowHelp": 2600}
        [whole] = heard(base)
        self.assertEqual((whole["judged"]["verdict"], whole["pressed"]["verdict"], early(whole)), ("complete", "right", []))
        names = [c["name"] for c in whole["sent"]]
        self.assertEqual(names[:3] + names[-6:],
                         ["click", "focus Back", "next", "click", "focus Back", "focus scroll-right", "act", "previous", "act"])
        # A wait after every command; no command follows the last.
        self.assertEqual(whole["waits"], len(names))
        # And each is sent as one, for the wait after it to be its own.
        self.assertEqual(whole["commands"], len(names))
        for n, got in enumerate(heard(*({**base, "skip": n} for n in range(whole["waits"] - 1)))):
            with self.subTest(wait=n, before=names[n + 1]):
                self.assertEqual(early(got)[:1], [n + 1])

    def test_no_help_at_all_costs_time_and_nothing_else(self):
        got = heard(*({"slug": s, "noHelp": True} for s in SLUGS))
        for slug, one in zip(SLUGS, got):
            with self.subTest(slug=slug):
                self.assertEqual((one["judged"]["verdict"], early(one)), ("complete", []))
                self.assertEqual(len(one["notes"]), len(one["sent"]))
                # What the spec's time limit takes for a walk: the longest waits and half a second a command.
                # A third silent move, and the table's help, which this VoiceOver does not give.
                self.assertEqual(one["texts"], len(one["sent"]) + 1 + (slug == TABLE))
                self.assertLess(one["ms"], one["most"] + 500 * one["texts"])

    def test_a_stop_of_which_only_help_is_heard_is_incomplete_and_never_wrong(self):
        for stop in ("heading level 1 Navigation chosen by width", "Home selected tab, 1 of 3", "Search tab, 2 of 3"):
            # VoiceOver at once or late to leave the stop before, whose words
            # (no help came for it) or help still stand when the command is sent.
            for more in ({}, {"noHelp": True}, {"lags": 400}, {"noHelp": True, "lags": 400}):
                [got] = heard({"slug": BAR, "lone": [stop], **more})
                self.assertEqual(got["judged"]["verdict"], "incomplete", (stop, more, got["judged"]))
                self.assertIn("", got["walk"]["stops"])

    def test_a_move_that_is_slow_to_send_or_to_be_said_is_read_all_the_same(self):
        for more in ({"slowSend": 3500}, {"lags": 1500}):
            [got] = heard({"slug": BAR, "noHelp": True, **more})
            self.assertEqual((got["error"], got["judged"]["verdict"]), (None, "complete"), more)

    # A walk of three stops, its end witness's two captures given.
    WITNESS = '''
const S = [['heading level 2 Example', 1], ['B button', 2], ['Search button', 3], ['Last button', 4], ['', 4], ['', 4], BACK, FORWARD];
let n = 0; const got = await k.collectWalk({ next: async () => {}, previous: async () => {}, start: { phrase: 'Back', position: '0, 0, 0, 0' },
  capture: async () => { const [phrase, position, hint = null, still = null] = S[n++]; return { phrase, position: `${position}, 0, 0, 0`, hint, still }; } });
const judged = k.judgeCollectedWalk(got, ['B button', 'Search button', 'Last button'], []);
out.push([judged.verdict, k.endRow('x', 1, got.witness)]);'''

    def test_a_side_of_the_witness_with_no_words_is_a_lost_capture_in_its_place_only(self):
        [got] = heard({"slug": BAR})
        self.assertEqual([got["walk"]["witness"][k]["phrase"] for k in ("back", "forward")], ["Profile tab, 3 of 3", "end of group"])
        back, last = "['Search button', 3]", "['Last button', 4]"
        button, text, slider = ("'You are currently on a %s.'" % w for w in ("button", "selectable text", "slider"))
        cases = [
            (back, last, "complete"),
            # The help of the stop before the last, by its role, holds on the move back.
            (f"['', 3, {button}]", last, "complete"),
            # Help of another role, help that still stood, and nothing: at the stop's own place.
            (f"['', 3, {text}]", last, "incomplete"), (f"['', 3, null, {button}]", last, "incomplete"),
            (f"['', 3, null, {slider}]", last, "incomplete"), ("['', 3]", last, "incomplete"),
            (back, f"['', 4, {button}]", "incomplete"), (back, f"['', 4, null, {button}]", "incomplete"), (back, "['', 4]", "incomplete"),
            ("['', 3]", "['', 4]", "incomplete"),
            # At another place, or with other words, wrong.
            (f"['', 4, {button}]", last, "wrong"), (f"['', 2, {button}]", last, "wrong"), ("['', 4]", last, "wrong"), (f"['', 4, null, {button}]", last, "wrong"),
            (back, f"['', 3, {button}]", "wrong"), (back, "['', 3]", "wrong"), ("['', 3]", "['Other button', 4]", "wrong"),
            ("['', 2]", last, "wrong"), (f"['', 2, {text}]", last, "wrong"), (f"['', 2, null, {button}]", last, "wrong"),
            ("['dialog', 3]", last, "wrong"), (back, "['dialog', 4]", "wrong"),
            (back, "['Last button', 3]", "wrong"), (back, "['Last button', 5]", "wrong"),
        ]
        out = node_walk(self.WITNESS, [c[:2] for c in cases])
        self.assertEqual([(c[:2], verdict) for c, (verdict, _) in zip(cases, out)], [(c[:2], c[2]) for c in cases])
        # And the row has what was heard.
        self.assertIn('back "You are currently on a selectable text." at 3, 0, 0, 0', out[2][1])
        self.assertIn('back "[nothing new, still:] You are currently on a button." at 3, 0, 0, 0', out[3][1])
        self.assertIn('forward "You are currently on a button." at 4, 0, 0, 0', out[6][1])

    def test_a_witness_that_heard_help_alone_is_incomplete_through_the_whole_of_it(self):
        lone = lambda role: [[20, ""], [1500, f"You are currently on a {role}, inside of web content."]]
        cases = [
            {"slug": WRAP, "backs": {"Low fat": lone("selectable text")}}, {"slug": WRAP, "noGroup": True, "backs": {"Low salt": lone("selectable text")}},
            {"slug": WRAP, "noGroup": True, "again": {"Low fat": lone("selectable text")}}, {"slug": BAR, "backs": {self.PROFILE: lone("tab")}},
            {"slug": BAR, "noGroup": True, "again": {self.PROFILE: lone("tab")}}, {"slug": TABLE, "noGroup": True, "again": {"Scroll right button": lone("button")}},
            {"slug": BAR, "again": {"end of group": [[20, ""]]}},
        ]
        for case, got in zip(cases, heard(*cases)):
            with self.subTest(case):
                self.assertEqual((got["error"], got["judged"]["verdict"]), (None, "incomplete"), got["judged"])
                self.assertIn("the end witness did not hear a stop's words in its place", got["judged"]["reason"])
        # Every time, it never passes.
        [got] = heard({**cases[0], "loop": True})
        self.assertEqual((got["loop"]["verdict"], got["loop"]["walks"]), ("incomplete", 3))

    def test_the_last_stop_lost_and_read_by_the_move_forward(self):
        last = self.PROFILE
        for heard_there, verdict in ((last, "incomplete"), ("", "incomplete"), ("dialog", "wrong"), (self.HOME, "wrong")):
            [got] = heard({"slug": BAR, "noGroup": True, "exact": {last: [[20, ""]]}, "again": {last: [[20, heard_there]]}})
            with self.subTest(heard_there):
                self.assertEqual((got["error"], got["judged"]["verdict"]), (None, verdict), got["judged"])
        # And before "end of group", by the move back, in its place.
        for heard_there, verdict in ((last, "incomplete"), ("", "incomplete"), ("dialog", "wrong")):
            [got] = heard({"slug": BAR, "exact": {last: [[20, ""]]}, "backs": {last: [[20, heard_there]]}})
            with self.subTest(heard_there, group=True):
                self.assertEqual((got["error"], got["judged"]["verdict"]), (None, verdict), got["judged"])

    def test_a_walk_with_a_notification_is_made_again(self):
        search, end, note = self.SEARCH, "end of group", self.NOTES["whole"]
        for once in ({search: [[20, note]]}, {search: [[20, search], [1000, note]]}, {search: [[20, note], [1000, self.TAB]]}, {end: [[20, note]]},
                     {end: [[20, end], [1000, note]]}, {self.TITLE: [[20, note], [1000, self.TITLE]]}):
            [got] = heard({"slug": BAR, "loop": True, "once": once})
            with self.subTest(once):
                self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "complete", 2), got["loop"])
                self.withheld(got["text"])
        # Other words beside it stay wrong, and so does a stop it hides nothing of.
        for exact in ({search: [[20, "dialog"], [1000, note]]}, {search: [[20, note], [1000, "dialog"]]}, {search: [[20, f"{self.PROFILE} {self.NOTES['begun']}"]]},
                      {search: [[20, note], [1000, self.PROFILE]]}, {end: [[20, "dialog"], [1000, note]]}):
            [got] = heard({"slug": BAR, "loop": True, "exact": exact})
            with self.subTest(exact):
                self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "wrong", 1), got["loop"])
        # Heard alone at the last stop, with nothing after it, it is that stop's lost capture.
        [lost] = heard({"slug": BAR, "noGroup": True, "exact": {self.PROFILE: [[20, note]]}})
        self.assertEqual(lost["judged"]["verdict"], "incomplete", lost["judged"])
        # Only a stop's own words are written beside one: others before the name are not.
        [other] = heard({"slug": BAR, "exact": {search: [[20, "Dinner, plum, Claude, Quincy"]]}})
        self.assertNotRegex(other["text"] + other["judged"]["reason"], r"(?i)quincy|plum|dinner")
        # Joined to a control's words, those are kept and judged, and the rest is withheld with it (Codex on 44142dfe).
        for tail in (self.NOTES["whole"], self.NOTES["of another app"], self.NOTES["begun"], self.NOTES["told by its help alone"]):
            for browser in ("chromium", "webkit"):
                for joined in (f"Scroll right button {tail}", f"dialog Scroll right button. {tail}"):
                    [bad] = heard({"slug": TABLE, "browser": browser, "loop": True, "once": {"Scroll left button": [[20, joined]]}})
                    with self.subTest(joined, browser=browser):
                        self.assertEqual((bad["error"], bad["loop"]["verdict"], bad["loop"]["walks"]), (None, "wrong", 1), bad["loop"])
                        self.assertIn("/ end of table / Scroll right button + a notification, its words withheld / ", bad["text"])
                        self.assertNotRegex(bad["text"], r"(?i)quincy|plum|dialog")
            # The right one, or words that are no control's: made again.
            for joined in (f"Scroll left button {tail}", f"dialog {tail}", f"end of table Scroll left button {tail}"):
                [good] = heard({"slug": TABLE, "loop": True, "once": {"Scroll left button": [[20, joined]]}})
                with self.subTest(joined):
                    self.assertEqual((good["error"], good["loop"]["verdict"], good["loop"]["walks"]), (None, "complete", 2), good["loop"])
                    self.assertNotRegex(good["text"], r"(?i)quincy|plum|dialog")
        # A stop past the last one, on which only it was heard, is no "end of group" where that is not the next.
        [got] = heard({"slug": BAR, "exact": {self.PROFILE: [[20, note]]}, "without": [end, search]})
        self.assertEqual(got["judged"]["verdict"], "wrong")

    def test_a_stop_at_the_place_and_with_the_words_of_an_earlier_one_is_wrong(self):
        total = "Total 1.50 column 4 of 4"
        [right] = heard({"slug": TABLE})
        first, second = [i for i, stop in enumerate(right["walk"]["stops"]) if stop == total]
        [got] = heard({"slug": TABLE, "loop": True, "placed": {second: first}})
        self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "wrong", 1), got["loop"])
        self.assertIn(f'stop {second + 1}, "{total}", was read again at the place it was read at before', got["loop"]["reason"])
        # Two stops with other words at one place are no such thing.
        [other] = heard({"slug": TABLE, "placed": {second: first - 1}})
        self.assertEqual(other["judged"]["verdict"], "complete")
        # And a walk with a lost capture, or one that a call stopped, does not hide it.
        for more in ({"silent": ["Item column 1 of 4"]}, {"fails": len(right["awaited"]) - 30}):
            [got] = heard({"slug": TABLE, "placed": {second: first}, **more})
            self.assertEqual(got["judged"]["verdict"], "wrong", (more, got["judged"]))

    def test_backs_words_come_late_with_the_walks_own_title_only(self):
        window = "Playwright 🎭 Playwright: {} - Flutter A11Y Techniques window Back button has keyboard focus"
        for title, verdict in (("Navigation chosen by width", "complete"), ("Tags that wrap", "wrong"), ("Paragraph of fixed height", "wrong")):
            [got] = heard({"slug": BAR, "exact": {self.TITLE: [[20, window.format(title)], [1000, self.TITLE]]}})
            with self.subTest(title):
                self.assertEqual((got["error"], got["judged"]["verdict"]), (None, verdict), got["judged"])

    def test_other_words_said_in_the_wait_are_the_stops_they_come_at(self):
        [got] = heard({"slug": BAR, "late": {"Search tab, 2 of 3": "dialog"}})
        self.assertEqual(got["judged"]["verdict"], "wrong")
        self.assertIn('stop 6 was "Search tab, 2 of 3 + dialog"', got["judged"]["reason"])

    HOME, SEARCH, PROFILE = "Home selected tab, 1 of 3", "Search tab, 2 of 3", "Profile tab, 3 of 3"
    TAB = "You are currently on a tab, inside of web content."
    TITLE = "heading level 1 Navigation chosen by width"

    def test_every_phrase_of_a_stop_is_kept_and_judged(self):
        home, search, tab = self.HOME, self.SEARCH, self.TAB
        old = "[the stop before:] "
        cases = [
            # Codex, round 2: words that are not the stop's, before its own or after.
            ([[20, "dialog"], [1020, search], [3000, tab]], "wrong", f"dialog + {search}"),
            ([[20, search], [1020, "dialog"], [3000, tab]], "wrong", f"{search} + dialog"),
            ([[20, search], [1020, "dialog"], [2020, search], [4000, tab]], "wrong", f"{search} + dialog + {search}"),
            # The words of the stop before, late: first, after the right ones, and alone.
            ([[20, home], [1020, search], [3000, tab]], "complete", f"{old}{home} + {search}"),
            ([[20, search], [1020, home], [3000, tab]], "complete", f"{search} + {old}{home}"),
            ([[20, home], [3000, tab]], "incomplete", f"{old}{home}"),
            ([[20, home], [1020, "dialog"], [3000, tab]], "wrong", f"{old}{home} + dialog"),
            # Not of the stop before: two stops back, and the next one's.
            ([[20, "Home: your recent orders and the items you saved."], [1020, search], [3000, tab]], "wrong", f"saved. + {search}"),
            ([[20, search], [1020, self.PROFILE], [3000, tab]], "wrong", f"{search} + {self.PROFILE}"),
            # The same words again; a notification, as before.
            ([[20, search], [1000, ""], [1500, search], [3500, tab]], "complete", f"{search} + {search}"),
            ([[20, search], [1020, "Claude, a made-up notification"], [3000, tab]], "incomplete", f"/ {search} + a notification, its words withheld /"),
            # Codex, round 2: help and words in one phrase, wherever each stands.
            ([[20, f"{search}. {tab}"]], "complete", f"/ {search} /"),
            ([[20, search], [2000, f"{search}. {tab}"]], "complete", f"/ {search} /"),
            ([[20, f"{tab} dialog"]], "wrong", "/ dialog /"),
            ([[20, search], [2000, f"{tab} dialog"]], "wrong", f"{search} + dialog"),
            ([[20, f"{tab} {search}"], [2000, tab]], "complete", f"/ {search} /"),
        ]
        for (phrases, verdict, shown), got in zip(cases, heard(*({"slug": BAR, "exact": {search: c[0]}} for c in cases))):
            with self.subTest(phrases=phrases):
                self.assertEqual((got["error"], got["judged"]["verdict"]), (None, verdict), got["judged"])
                self.assertIn(shown, got["row"])

    def test_more_phrases_at_the_first_stop_and_at_the_last(self):
        first, end = "heading level 1 Navigation chosen by width", "end of group"
        text = "Good example for Reflow and adaptive layout. Material."
        window = "Playwright 🎭 Playwright: Navigation chosen by width - Flutter A11Y Techniques window"
        cases = [
            # Back's words, as WebKit has them after the window's title, late.
            ({first: [[20, f"{window} Back button has keyboard focus"], [1020, first]]}, "complete"),
            ({first: [[20, f"{window} Back button has keyboard focus. {self.TAB}"], [200, first]]}, "complete"),
            ({first: [[20, f"{window} Search button has keyboard focus"], [1020, first]]}, "wrong"),
            ({first: [[20, "dialog"], [1020, first]]}, "wrong"),
            # A text's own full stop stays, with help after it in the phrase.
            ({text: [[20, f"{text} You are currently on a selectable text."]]}, "complete"),
            # Nothing follows "end of group" in any recording.
            ({end: [[20, end], [1020, "dialog"]]}, "wrong"),
            ({end: [[20, "dialog"], [1020, end]]}, "wrong"),
            ({end: [[20, end], [1020, self.PROFILE], [3000, self.TAB]]}, "complete"),
            ({self.PROFILE: [[20, self.PROFILE], [1020, end]]}, "wrong"),
        ]
        for (exact, verdict), got in zip(cases, heard(*({"slug": BAR, "exact": c[0]} for c in cases))):
            with self.subTest(exact=exact):
                self.assertEqual((got["error"], got["judged"]["verdict"]), (None, verdict), got["judged"])

    def test_late_speech_after_a_press_is_in_the_row_of_that_press(self):
        # Codex, round 2: the right button read twice, late.
        late = [[4000, "Scroll right button group"], [6500, "Scroll right button"]]
        other = [[4000, "Scroll right button group"], [6500, "dialog"]]
        right, wrong = heard(*({"slug": TABLE, "presses": True, "pressed": {"Scroll right button": p}} for p in (late, other)))
        self.assertEqual(right["pressed"]["verdict"], "right", right["rows"])
        self.assertEqual([r[:3] for r in right["rows"]], [[1, "right", "right"], [1, "left", "right"]])
        self.assertEqual(right["rows"][0][4], ["Scroll right button group", "Scroll right button"])
        self.assertEqual([p for p in right["rows"][1][3] if "currently" not in p], ["Scroll left button"])
        self.assertEqual([r[:3] for r in wrong["rows"]], [[1, "right", "wrong"]])
        # Said after the row's own listening, before the limit of the words before it, no help given.
        for button, row in (("Scroll right button", 0), ("Scroll left button", 1)):
            [got] = heard({"slug": TABLE, "presses": True, "noHelp": True, "pressed": {button: [[4000, f"{button} group"], [8500, button]]}})
            self.assertEqual(got["pressed"]["verdict"], "right", got["rows"])
            self.assertEqual(got["rows"][row][4], [f"{button} group", button])
        [got] = heard({"slug": TABLE, "presses": True, "exact": {"Scroll left button": [[4000, "Scroll left button group"], [8500, "Scroll left button"]]}})
        self.assertEqual(got["rows"][-1][3][-2:], ["Scroll left button group", "Scroll left button"])

    def test_what_comes_after_the_last_stop_and_the_last_press_is_judged(self):
        left, slider = "Scroll left button", "You are currently on a slider."
        # The press's own listening is over 6 s after it, the arrival's 3 s.
        got = heard(*({"slug": TABLE, "presses": True, **more} for more in (
            {"pressed": {left: [[4000, left], [7500, slider]]}},
            {"pressed": {left: [[4000, left], [7500, self.TAB.replace("tab", "button")]]}},
            {"exact": {left: [[20, left], [3900, slider]]}})))
        self.assertEqual([g["pressed"]["verdict"] for g in got], ["wrong", "right", "wrong"])
        self.assertIn('after the press, the hint "You are currently on a slider."', got[0]["pressed"]["reason"])
        self.assertIn('on arriving, the hint "You are currently on a slider."', got[2]["pressed"]["reason"])
        [walk] = heard({"slug": BAR, "exact": {"end of group": [[20, "end of group"], [3500, "dialog"]]}})
        self.assertEqual(walk["judged"]["verdict"], "wrong")

    def test_a_silent_witness_after_the_same_help_is_incomplete(self):
        # The whole of it, its rows judged again: the words and the empty phrase
        # between two reads, the same help before and after.
        help_ = "You are currently on a button, inside of web content."
        [got] = heard({"slug": TABLE, "exact": {"Scroll left button": [[20, "Scroll left button"], [2000, help_]]}, "silentBack": True})
        self.assertEqual(got["judged"]["verdict"], "incomplete", got["judged"])
        self.assertIn("the end witness did not hear a stop's words in its place", got["judged"]["reason"])

    def test_three_silent_moves_end_the_walk(self):
        cells = ["Qty column 2 of 4", "Price column 3 of 4", "Total column 4 of 4", "row 2 of 3 Item Apples column 1 of 4"]
        two, three, four, wrong = heard(*({"slug": TABLE, **more} for more in (
            {"silent": cells[:2]}, {"silent": cells[:3]}, {"silent": cells},
            {"silent": cells[:3], "says": {"Item column 1 of 4": "dialog"}})))
        self.assertEqual([g["judged"]["verdict"] for g in (two, three, four, wrong)], ["incomplete", "incomplete", "incomplete", "wrong"])
        self.assertEqual([bool(g["walk"]["cut"]) for g in (two, three, four, wrong)], [False, True, True, True])
        for got in (three, four, wrong):
            self.assertEqual(got["walk"]["stops"][-4:], [got["walk"]["stops"][-4], "", "", ""])
            self.assertNotEqual(got["walk"]["stops"][-4], "")
        # Help alone is something heard, so it ends no walk.
        [helped] = heard({"slug": TABLE, "lone": cells[:3]})
        self.assertIsNone(helped["walk"]["cut"])
        self.assertIsNotNone(helped["walk"]["witness"])

    def test_a_cut_walk_is_judged_so_across_a_gap_and_from_its_rows_only(self):
        [across, wrong, no_moves, no_walk, right] = node_walk('''
const screen = k.screenStops('good-navigation-by-width');
const want = k.EXPECTED_STOPS['good-navigation-by-width'];
const whole = [...screen, 'heading level 1 Example', ...want];
out.push(k.judgeWalk(['', '', ''], false, want, screen, undefined, [0], true).verdict);
out.push(k.judgeWalk(['dialog', '', '', ''], false, want, screen, undefined, [0], true).verdict);
const rows = (stops, n) => ['## chromium', k.transcriptRow('good-navigation-by-width', 1, stops, 'incomplete', 'x'),
  ...['page', 'page-end'].map((which) => k.pageRow('good-navigation-by-width', 1, k.EXPECTED_PAGES['good-navigation-by-width'], which)), k.startRow('good-navigation-by-width', 1, { phrase: '', position: '0, 0, 1, 1' }),
  k.positionsRow('good-navigation-by-width', 1, stops.map((_, i) => `${i + 1}, 0, 9, 9`)),
  k.endRow('good-navigation-by-width', n, null, { why: 'nothing was heard on three moves in a row' }), k.unresolvedRow('good-navigation-by-width', 1, [])].join('\\n');
const of = (stops, n) => k.judgeTranscript(rows(stops, n)).filter((p) => p.startsWith('chromium good-navigation-by-width'));
out.push(of([screen[0] ?? whole[0], '', ''], 1), of(['', '', ''], 2), of(['', '', ''], 1));''', [("", "")])
        self.assertEqual([across, wrong], ["incomplete", "wrong"])
        self.assertTrue(any("ended by three silent moves, and its rows do not" in p for p in no_moves), no_moves)
        self.assertTrue(any("an end row for a walk that does not exist" in p for p in no_walk), no_walk)
        self.assertFalse(any("rows do not have them" in p or "does not exist" in p for p in right), right)

    def test_a_stopped_walks_end_row_is_read_strictly(self):
        slug = "good-navigation-by-width"
        out = node_walk('''
const rows = (end, stops = [], position = 'not read') => ['## chromium', k.transcriptRow(SLUG, 1, stops, 'incomplete', 'x'),
  ...['page', 'page-end'].map((which) => k.pageRow(SLUG, 1, k.EXPECTED_PAGES[SLUG], which)), k.startRow(SLUG, 1, { phrase: '', position }), k.positionsRow(SLUG, 1, stops.map((_, i) => `${i + 1}, 0, 9, 9`)),
  `| \\`${SLUG}-walk-1-end\\` | ${end} |`, k.unresolvedRow(SLUG, 1, [])].join('\\n');
const of = (...a) => k.judgeTranscript(rows(...a)).filter((p) => p.startsWith(`chromium ${SLUG}`));
const at = '1, 2, 3, 4'; const title = k.screenStops(SLUG)[0];
out.push(of('ended: opening the page did not end in 60 s'), of('ended: reading VoiceOver\\'s last phrase failed', [title], at),
  of('ended: the weather was bad'), of('ended: opening the page failed', [title]),
  of('ended: opening the page failed ; heard on the move on: "dialog"', [], at), of('ended: opening the page failed ; heard on the sofa: "x"', [], at));'''.replace("SLUG", json.dumps(slug)), [("", "")])
        only = [f"chromium {slug}: the last walk, 1, was recorded incomplete and judges incomplete"]
        self.assertEqual(out[:2], [only, only])
        self.assertTrue(any("ended for no known reason" in p for p in out[2]), out[2])
        self.assertTrue(any("begins at no position and goes on" in p for p in out[3]), out[3])
        self.assertTrue(any("judges wrong" in p for p in out[4]), out[4])
        self.assertTrue(any("end row is malformed" in p for p in out[5]), out[5])

    def test_the_rows_hold_every_phrase_as_it_was(self):
        out = node_walk(r'''
for (const stop of ['A + B', '\tA\nB [x] \\ / +', '\vhelp', '', 'a\nb\n\tc']) out.push(k.phrasesRead(k.phrasesText(stop)) === stop);
out.push(k.stopsOf(k.stopsText(['A / B\nC', '', '\tD'])));
// A phrase marked as the stop before's that is not is judged.
out.push(k.ownWalk(['A', '\tdialog\nB', '\tB\nC'], { phrase: '' }).stops);''', [("", "")])
        self.assertEqual(out, [True] * 5 + [["A / B\nC", "", "\tD"], ["A", "[the stop before:] dialog + B", "C"]])

    def test_a_stop_that_says_only_the_words_before_it_is_never_right(self):
        for more in ({}, {"noHelp": True}):
            [got] = heard({"slug": BAR, "says": {self.SEARCH: self.HOME}, **more})
            self.assertEqual(got["judged"]["verdict"], "incomplete")

    def test_a_call_that_hangs_or_fails_stops_the_walk_in_fixed_words(self):
        # The recording of 2026-12-25, 13:20: one read of VoiceOver failed, and
        # what came after it had no end.
        [whole] = heard({"slug": BAR})
        names = [c["name"] for c in whole["awaited"]]
        self.assertEqual(set(names), {"front", "click", "focusBack", "next", "previous", "wait", "read", "position"})
        # Every call that is no read or wait, and of those some at each place.
        some = [n for n, name in enumerate(names) if name not in ("read", "wait") or n % 9 < 2]
        for how in ("hangs", "fails"):
            for n, got in zip(some, heard(*({"slug": BAR, how: n} for n in some))):
                with self.subTest(how=how, n=n, call=names[n]):
                    self.assertIsNone(got["error"])
                    self.assertEqual(got["judged"]["verdict"], "incomplete", got["judged"])
                    [stop] = got["stopped"]
                    self.assertEqual(got["walk"]["cut"]["why"], stop["what"])
                    self.assertRegex(stop["what"], r" did not end in 20 s$" if how == "hangs" else r" failed$")
                    # Given up 20 s after it was made, and nothing awaited after it.
                    self.assertLessEqual(got["ms"] - got["awaited"][n]["at"], 20000 if how == "hangs" else 0)
                    self.assertEqual(len(got["awaited"]), n + 1)
                    self.assertNotIn("secret", json.dumps([got["row"], got["walk"], got["judged"]]))

    def test_a_call_that_hangs_or_fails_hides_nothing_that_was_heard(self):
        search, end = self.SEARCH, "end of group"
        for exact in ({search: [[20, "dialog"], [1020, search], [3000, self.TAB]]}, {search: [[20, search], [1020, "dialog"], [3000, self.TAB]]},
                      {end: [[20, end], [1020, "dialog"]]}, {"heading level 1 Navigation chosen by width": [[20, "dialog"]]}):
            [whole] = heard({"slug": BAR, "exact": exact, "watch": "dialog"})
            self.assertEqual(whole["judged"]["verdict"], "wrong")
            seen = whole["seen"]
            later = list(range(seen + 1, len(whole["awaited"])))
            later = [n for n in later if n - seen < 12 or n % 11 == 0 or whole["awaited"][n]["name"] not in ("read", "wait")]
            for how in ("hangs", "fails"):
                for n, got in zip(later, heard(*({"slug": BAR, "exact": exact, how: n} for n in later))):
                    with self.subTest(exact=exact, how=how, n=n, call=whole["awaited"][n]["name"]):
                        self.assertEqual(got["judged"]["verdict"], "wrong", got["walk"])

    def test_a_move_back_read_whole_is_judged_though_the_move_after_it_stops(self):
        out = node_walk('''
const { Stopped } = await import(SESSION);
const slug = 'good-navigation-by-width'; const all = [...k.screenStops(slug), k.EXAMPLE_HEADING, ...k.EXPECTED_STOPS[slug]];
const at = (i) => `1, ${i}, 9, 9`; const n = all.length;
for (const [phrase, position] of [[all[n - 2], at(n - 2)], [all[n - 1], at(n - 1)], [all[n - 2], at(n - 1)], ['', at(n - 1)], ['', at(n - 2)], ['dialog', at(n - 2)]]) {
  for (const stops of [true, false]) {
    let i = -1; let back = false; let moves = 0;
    const walk = await k.collectWalk({
      next: async () => { if (back && stops) throw new Stopped('reading the page failed'); back = false; i = Math.min(n - 1, i + 1); moves++; },
      previous: async () => { back = true; },
      capture: async () => (back ? { phrase, position } : { phrase: moves > n && !back && i === n - 1 && moves < n + 3 ? '' : all[i], position: at(i) }),
      start: { phrase: 'Back button', position: '1, 99, 9, 9' },
    });
    const live = k.judgeCollectedWalk(walk, k.EXPECTED_STOPS[slug], k.screenStops(slug), k.judgeOptions(slug)).verdict;
    const rows = ['## chromium', k.transcriptRow(slug, 1, walk.stops, live, 'x'), ...['page', 'page-end'].map((which) => k.pageRow(slug, 1, k.EXPECTED_PAGES[slug], which)), k.startRow(slug, 1, walk.start), k.positionsRow(slug, 1, walk.positions),
      k.endRow(slug, 1, walk.witness, walk.cut), k.unresolvedRow(slug, 1, walk.unresolved)].join('\\n');
    out.push([stops, live, k.judgeTranscript(rows).filter((p) => p.startsWith(`chromium ${slug}`))]);
  }
}'''.replace("SESSION", json.dumps(os.path.join(VO, "v06_vo_session.js"))), [("", "")])
        stopped, whole = out[::2], out[1::2]
        self.assertEqual([r[1] for r in stopped], ["incomplete", "wrong", "wrong", "wrong", "incomplete", "wrong"])
        self.assertEqual([r[1] for r in whole], ["complete", "wrong", "wrong", "wrong", "incomplete", "wrong"])
        # The rows judge as the walk did.
        for _, live, problems in stopped:
            self.assertTrue(any(f"recorded {live} and judges {live}" in p for p in problems), problems)
            self.assertFalse(any("malformed" in p or "no known reason" in p for p in problems), problems)

    def test_other_words_on_the_way_to_a_stopped_witness_are_wrong(self):
        walk = node_walk('''
const S = ['A', 'B', 'C']; const stops = (rest, more = {}) => k.judgeCut({ stops: ['heading level 2 Example', ...(more.stops ?? S)], start: { phrase: '' },
  positions: undefined, unresolved: (more.gaps ?? []).map((after) => ({ after, phrase: '', position: '' })), why: 'x failed', rest }, S, [], { endOfGroup: true }).verdict;
const on = (phrase) => [{ move: 'the move on', phrase }]; const back = (phrase) => ({ move: 'the move back', phrase });
const again = (phrase) => ({ move: 'the move on again', phrase }); const G = 'end of group';
out.push([
  stops([]), stops([back('B')]), stops([back('B'), again('C')]), stops([back('C\\nB')]), stops(on(G)), stops([back('C')], { stops: [...S, G] }),
  stops([back('C'), again(G)], { stops: [...S, G] }), stops([], { stops: [...S, G], gaps: [5] }), stops([back('C')], { stops: ['A', 'B', '', G] }),
  stops([back('B')], { stops: ['A', '', 'C'] }), stops(on('B'), { stops: ['A'] }), stops(on('\\tA'), { stops: ['A'] }), stops(on('C'), { stops: ['A'], gaps: [2] }), stops(on('\\tC')),
], [
  stops([back('dialog')]), stops([back('B'), again('dialog')]), stops([back('dialog'), again('C')]), stops([back('B\\ndialog')]), stops(on('dialog')),
  stops(on('A')), stops(on('dialog'), { stops: [...S, G] }), stops([back('dialog')], { stops: ['A', 'B', '', G] }), stops([back('dialog')], { stops: ['A', '', 'C'] }),
  stops(on('C'), { stops: ['A'] }), stops(on(`${G}\\ndialog`)), stops([], { stops: ['A', 'C'] }), stops([], { stops: [...S, 'dialog'] }), stops([], { stops: ['A', 'B', G] }),
]);
// On its way to the walk's start: the start's words on the move back only, and only after the whole screen.
const way = (rest, s = [...S, G]) => k.judgeCut({ stops: ['heading level 2 Example', ...s], start: { phrase: 'Back button', position: '0, 0, 9, 9' },
  positions: ['heading level 2 Example', ...s].map((_, i) => `1, ${i}, 9, 9`), unresolved: [], why: 'x failed', rest }, S, [], { endOfGroup: true }).verdict;
const atBack = { ...back('Back button'), position: '0, 0, 9, 9' };
out.push([way([back('Back button')]), way([atBack]), way([atBack, again('heading level 2 Example')]),
  // What the move back had read may come late on the move on again.
  way([atBack, again('Back button\\nheading level 2 Example')]), way([atBack, again('Back button')]), way([{ ...atBack, phrase: '' }, again('heading level 2 Example')]),
  way([atBack], ['A', '', 'C', G]), way([atBack, again('heading level 2 Example')], ['', 'B', 'C', G])], [
  way([again('Back button')]), way([back('B'), again('Back button')]), way([back('Back button')], ['A', 'B']), way([atBack], ['A', 'B']),
  way([atBack, again('dialog')]), way([atBack, again('Back button\\ndialog')]), way([{ ...atBack, phrase: 'dialog' }]), way([atBack], ['A', '', 'dialog', G]), way([back('C'), again('heading level 2 Example')]), way([{ ...atBack, position: '0, 0, 9, 8' }])]);
// The stop before the last was lost, and the move back read what stands there.
const lost = (phrase) => k.judgeCut({ stops: ['heading level 2 Example', 'A', '', 'C'], start: { phrase: '' }, positions: ['1', '2', '3', '4'], unresolved: [], why: 'x failed',
  rest: [{ move: 'the move back', phrase, position: '3' }] }, S, []).verdict;
out.push([lost('B'), lost('dialog')]);
// One unchanged read, and the move after it stops, or has a fault of ours.
const fakes = (error) => { let i = 0; return k.collectWalk({ next: async () => { i += 1; if (i === 4) throw error; }, previous: async () => {},
  capture: async () => ({ phrase: ['A', 'B', ''][i - 1], position: ['1', '2', '2'][i - 1] }), start: { phrase: '', position: '0' } }); };
const { Stopped } = await import(SESSION);
out.push((await fakes(new Stopped('x failed'))).unresolved);
out.push(await fakes(new TypeError('a fault of ours')).catch((e) => e.message));
'''.replace("SESSION", json.dumps(os.path.join(VO, "v06_vo_session.js"))), [("", "")])
        self.assertEqual(set(walk[0]), {"incomplete"}, walk[0])
        self.assertEqual(set(walk[1]), {"wrong"}, walk[1])
        self.assertEqual(set(walk[2]), {"incomplete"}, walk[2])
        self.assertEqual(set(walk[3]), {"wrong"}, walk[3])
        self.assertEqual(walk[4], ["incomplete", "wrong"])
        self.assertEqual(walk[5], [{"after": 2, "phrase": "", "position": "2"}])
        self.assertEqual(walk[6], "a fault of ours")

    def test_voiceover_gone_or_never_silent_ends_the_walk(self):
        [whole] = heard({"slug": BAR})
        for n, got in zip(range(0, len(whole["awaited"]), 40), heard(*({"slug": BAR, "dead": n} for n in range(0, len(whole["awaited"]), 40)))):
            self.assertEqual((got["error"], got["judged"]["verdict"]), (None, "incomplete"), n)
            self.assertEqual(len(got["awaited"]), n + 1)
        # New words every second: the wait has no end, and what was said is judged.
        [got] = heard({"slug": BAR, "talks": self.SEARCH})
        self.assertEqual(got["walk"]["cut"]["why"], "waiting for VoiceOver to finish did not end in 60 s")
        self.assertEqual(got["judged"]["verdict"], "wrong")
        began = [c["at"] for c in got["awaited"] if c["name"] == "next"][-1]
        self.assertLess(got["ms"] - began, 61000)

    def test_a_note_that_hangs_or_fails_ends_nothing_or_ends_in_fixed_words(self):
        # Codex on 03ac30d2: speech_end.js awaits its note. No help at all, so every wait is noted.
        base = {"slug": "good-expanded", "noHelp": True}
        [plain] = heard(base)
        self.assertGreater(len(plain["notes"]), 5)
        for how in ("hangs", "fails"):
            [got], [alone] = heard({**base, "note": how, "letGo": True}), heard({**base, "note": how})
            self.assertEqual((got["error"], got["text"], len(got["notes"])), (None, plain["text"], len(plain["notes"])))
            self.assertLessEqual(got["ms"] - plain["ms"], 2100 * len(got["notes"]) if how == "hangs" else 100)
            # Without its own end the whole wait's ends it.
            self.assertEqual((alone["error"], alone["judged"]["verdict"], len(alone["notes"])), (None, "incomplete", 1))
            self.assertEqual(alone["walk"]["cut"]["why"], "waiting for VoiceOver to finish "
                             + ("did not end in 60 s" if how == "hangs" else "failed"))
            self.assertLess(alone["ms"], 70000)
            self.assertNotIn("secret", json.dumps(alone))
        # A wait that was given up reads no more: nothing is awaited after it.
        [talks] = heard({"slug": BAR, "talks": self.SEARCH, "after": 60000})
        self.assertLessEqual(talks["awaited"][-1]["at"], talks["stopped"][0]["at"])

    # Made-up private words, in every way a notification can be read here.
    NOTES = {
        "whole": "Claude, Quincy plum, done group, To open the notifications menu, press Control-Option-N.",
        "of another app": "Mail, Quincy plum, group To open the notifications menu, press Control-Option-N.",
        "begun": "Claude, Quincy pl",
        "after other words": "Search tab, 2 of 3 Claude, Quincy plum",
        "with help after it": "Claude, Quincy plum. You are currently on a button, inside of web content.",
        "told by its help alone": "Quincy plum. You are currently in a group. To open the notifications menu, press Control-Option-N.",
    }

    def withheld(self, *texts):
        for text in texts:
            self.assertNotRegex(text, r"(?i)quincy|plum|\bpl\b")

    def test_no_notification_is_written_in_any_row_of_a_walk(self):
        search, tab, end = self.SEARCH, self.TAB, "end of group"
        for name, note in self.NOTES.items():
            other = note.replace("Quincy", "Quincy the second")
            scenarios = {
                "alone": ({"exact": {search: [[20, note]]}}, "incomplete"),
                "before": ({"exact": {search: [[20, note], [1020, search], [3000, tab]]}}, "incomplete"),
                "after": ({"exact": {search: [[20, search], [1020, note], [3000, tab]]}}, "incomplete"),
                "growing": ({"exact": {search: [[20, search], [1020, "Claude, Quincy"], [1500, note]]}}, "incomplete"),
                "the last stop": ({"exact": {end: [[20, end], [1020, note]]}}, "incomplete"),
                # Said on Back, it is not the walk's; again at the first stop, it is.
                "on Back": ({"starts": [[20, note], [1000, "Back button"], [3000, tab]]}, "complete"),
                "on Back and late": ({"starts": [[20, note], [1000, "Back button"], [3000, tab]],
                                      "exact": {self.TITLE: [[20, note], [500, self.TITLE], [3000, tab]]}}, "incomplete"),
                "on Back and another": ({"starts": [[20, note], [1000, "Back button"], [3000, tab]],
                                         "exact": {self.TITLE: [[20, other], [500, self.TITLE], [3000, tab]]}}, "incomplete"),
                # On the two moves that find the end, where the cursor stands still.
                "past the end": ({"past": [[[20, note]]]}, "incomplete"),
                "past the end, later": ({"past": [None, [[20, note]]]}, "incomplete"),
                "the move back": ({"backs": {self.PROFILE: [[20, note]]}}, "incomplete"),
                "the stop before the last": ({"exact": {self.PROFILE: [[20, note]]}, "backs": {self.PROFILE: [[20, "dialog"]]}}, "wrong"),
                "the last, read again": ({"exact": {end: [[20, note]]}, "again": {end: [[20, "dialog"]]}}, "wrong"),
                "the move back, more": ({"backs": {self.PROFILE: [[20, self.PROFILE], [1000, note]]}}, "incomplete"),
            }
            if name == "after other words":
                # Another stop's words, but at that stop and where Back had said them.
                scenarios.update({w: (scenarios[w][0], "wrong") for w in ("the last stop", "the move back", "the move back, more", "past the end", "past the end, later")})
            if "You are currently" in note:
                # Its help ended the wait on Back, so it still stands there, and is not heard again.
                scenarios["on Back and late"] = (scenarios["on Back and late"][0], "complete")
            for (what, (scenario, verdict)), got in zip(scenarios.items(), heard(*({"slug": BAR, **s} for s, _ in scenarios.values()))):
                with self.subTest(note=name, where=what):
                    self.assertEqual((got["error"], got["judged"]["verdict"]), (None, verdict), got["judged"])
                    self.withheld(got["text"], got["judged"]["reason"])
                    self.assertIn("withheld", got["text"])

    def test_a_notification_told_only_by_the_help_is_marked_at_any_stop(self):
        # The help that tells of it comes with words that were heard before it, with them at once, or alone.
        title, search, last, end = self.TITLE, self.SEARCH, self.PROFILE, "end of group"
        told = "You are currently in a group. To open the notifications menu, press Control-Option-N."
        forms = lambda words: {"after its words": [[20, words], [1000, f"{words}. {told}"]], "with its words at once": [[20, f"{words}. {told}"]], "alone": [[20, words], [1000, told]]}
        for slug, plain in ((BAR, search), (WRAP, "Organic"), (TABLE, "Scroll left button"), ("bad-fixed-width", "Your order ships on Monday and arrives in three days.")):
            places = {(plain, how): {"once": {plain: reads}} for how, reads in forms(plain).items()}
            if slug == BAR:
                places.update({(words, how): {"once": {words: reads}} for words in (title, last, end) for how, reads in forms(words).items()})
                places.update({("the move back", how): {"backs": {last: reads}, "loop": False} for how, reads in forms(last).items()})
                places.update({("the move forward again", how): {"again": {end: reads}, "loop": False} for how, reads in forms(end).items()})
                places.update({("past the end", how): {"past": [reads]} for how, reads in forms(end).items()})
            for (where, how), got in zip(places, heard(*({"slug": slug, "loop": True, **place} for place in places.values()))):
                with self.subTest(slug, where=where, how=how):
                    first = got["tries"][0]
                    self.assertEqual((got["error"], got["judged"]["verdict"], len(got["tries"])), (None, *(("complete", 2) if got["loop"] else ("incomplete", 1))), got["judged"])
                    self.assertIn("(incomplete: ", first[0])
                    self.assertIn("a notification, its words withheld", "\n".join(first))
                    # The page's own words beside it are kept.
                    if where in (plain, title, last, end):
                        self.assertRegex(first[0], rf"(?:\| |/ ){re.escape(where)} \+ a notification, its words withheld (?:/|\()")
        # On Back it is not the walk's, and a wrong stop stays wrong beside it.
        [back, wrong] = heard({"slug": BAR, "starts": forms("Back button")["after its words"]}, {"slug": BAR, "exact": {search: forms("dialog")["after its words"]}})
        self.assertEqual([one["judged"]["verdict"] for one in (back, wrong)], ["complete", "wrong"])

    def test_help_that_joins_a_notifications_words_from_before_the_walk_is_marked(self):
        # The words are heard on Back, or after the click and not again on Back: they are not the walk's. The help that joins them on the first move is.
        title, told = self.TITLE, "You are currently in a group. To open the notifications menu, press Control-Option-N."
        whole = "a notification, its words withheld"
        for words in ("Claude, Done.", "Done."):
            for before, start in (({"starts": [[20, "Back button"], [600, words]]}, "Back button + "), ({"clicked": [[20, "heading level 2 Example"], [600, words]], "starts": [[20, words]]}, None)):
                for reads in ([[20, f"{words} {told}"], [900, title]], [[20, f"{words} {told}"], [900, title], [2000, self.TAB]]):
                    [got] = heard({"slug": BAR, "loop": True, **before, "once": {title: reads}})
                    with self.subTest(words, before=before, reads=reads):
                        self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "complete", 2), got["tries"][0])
                        self.assertIn(f"| {title} + {whole} / ", got["tries"][0][0])
                        self.assertIn("(incomplete: ", got["tries"][0][0])
                        self.withheld(got["text"])
                        if start is None:
                            self.assertIn('-start` | "" at ', "\n".join(got["tries"][0]))

    def test_a_notification_told_only_by_the_help_makes_no_wrong_walk_better(self):
        # On moves that go nowhere: two of them are the end, whatever help was heard, and one is a gap. The mark is there all the same.
        search, told, whole = self.SEARCH, [[20, "You are currently in a group. To open the notifications menu, press Control-Option-N."]], "a notification, its words withheld"
        joined, note = [[20, f"{search}. {told[0][1]}"]], [[20, self.NOTES["begun"]]]
        plain = [[20, "You are currently on a tab."]]
        for slug, place in ((BAR, search), (BAR, "Back"), (WRAP, "Organic"), (TABLE, "Scroll left button")):
            for moves, verdict in (
                ([None, None], "wrong"), ([plain, None], "wrong"), ([None], "incomplete"),
                ([None, told], "wrong"), ([told, None], "wrong"), ([told, told], "wrong"), ([told], "incomplete"),
                # One told by its own words is no sign of the end, as before.
                ([None, note], "incomplete"), ([note, note], "incomplete"),
            ):
                [got] = heard({"slug": slug, "noGroup": True, "stays": {place: moves}})
                with self.subTest(slug, place=place, moves=moves):
                    self.assertEqual((got["error"], got["judged"]["verdict"]), (None, verdict), got["judged"])
                    self.assertEqual(whole in got["text"], told in moves or note in moves, got["text"])
        # Joined to the words that stand, and past the end of a screen whose last stop is missing.
        for more in ({"stays": {search: [None, joined]}}, {"stays": {search: [joined, None]}}, {"stays": {search: [joined, None]}, "noHelp": True}, {"without": [self.PROFILE], "past": [told]}, {"without": [self.PROFILE], "past": [None, told]}):
            [got] = heard({"slug": BAR, "noGroup": True, **more})
            with self.subTest(more):
                self.assertEqual((got["error"], got["judged"]["verdict"]), (None, "wrong"), got["judged"])
                self.assertIn(f"/ {search} + {whole} (wrong: ", got["row"])

    def test_a_notification_told_only_by_the_help_is_marked_where_the_walk_stops(self):
        search, told = self.SEARCH, "You are currently in a group. To open the notifications menu, press Control-Option-N."
        for reads in ([[20, search], [1000, f"{search}. {told}"]], [[20, search], [1000, told]]):
            scenario = {"slug": BAR, "exact": {search: reads}}
            [whole] = heard({**scenario, "watch": reads[-1][1]})
            [got] = heard({**scenario, "fails": whole["seen"] + 1})
            self.assertIsNotNone(got["walk"]["cut"])
            self.assertEqual(got["judged"]["verdict"], "incomplete")
            self.assertIn(f'heard on the move on: "{search} + a notification, its words withheld"', got["text"])

    def test_no_notification_is_written_when_the_walk_stops_on_it(self):
        search = self.SEARCH
        for name, note in self.NOTES.items():
            other = note.replace("Quincy", "Quincy the second")
            stories = {
                "on": {"exact": {search: [[20, note], [1500, self.TAB]]}},
                "back": {"backs": {self.PROFILE: [[20, note], [1500, self.TAB]]}},
                "first": {"starts": [[20, note], [1000, "Back button"], [3000, self.TAB]],
                          "exact": {self.TITLE: [[20, other], [1500, self.TAB]]}},
            }
            for what, story in stories.items():
                watch = other if what == "first" else note
                [whole] = heard({"slug": BAR, **story, "watch": watch})
                stops = [whole["seen"] + i for i in (1, 2, 9)]
                for how in ("hangs", "fails"):
                    for n, got in zip(stops, heard(*({"slug": BAR, **story, how: n} for n in stops))):
                        with self.subTest(note=name, where=what, how=how, n=n):
                            self.assertIsNotNone(got["walk"]["cut"])
                            self.assertEqual(got["judged"]["verdict"], "wrong" if (name, what) == ("after other words", "back") else "incomplete", got["text"])
                            self.withheld(got["text"], got["judged"]["reason"])
            # On Back itself: only the start's row has it.
            [whole] = heard({"slug": BAR, **stories["first"], "watch": note})
            [got] = heard({"slug": BAR, **stories["first"], "fails": whole["seen"] + 1})
            self.assertEqual((got["judged"]["verdict"], got["walk"]["stops"]), ("incomplete", []))
            self.withheld(got["text"])
            self.assertIn("withheld", got["text"])

    def test_what_is_kept_of_a_phrase_joined_to_a_notification(self):
        whole, hint = "a notification, its words withheld", "To open the notifications menu, press Control-Option-N."
        controls = ["Back button", "Search tab, 2 of 3", "Go Back button"]
        cases = {
            "Back button": ["Back button"],
            f"Quincy plum {hint}": [f"Quincy plum {hint}"],
            f"Back button Quincy {hint}": ["Back button", whole],
            f"Quincy Search tab, 2 of 3 and Back button, plum {hint}": ["Search tab, 2 of 3", "Back button", whole],
            f"Back button Search tab, 2 of 3 Back button {hint}": ["Back button", "Search tab, 2 of 3", whole],
            # The longest name, and whole words only.
            "Go Back button Claude, Quincy": ["Go Back button", whole],
            "PlayBack button Claude, Quincy": ["PlayBack button Claude, Quincy"],
            "Back buttons Claude, Quincy": ["Back buttons Claude, Quincy"],
            # A stop's text, straight before the sender alone.
            "Organic Claude, Quincy": ["Organic", whole],
            f"Organic Quincy {hint}": [f"Organic Quincy {hint}"],
            "dialog Claude, Organic": ["dialog Claude, Organic"],
        }
        out = node_walk(f"const {{ parted }} = await import({json.dumps(os.path.join(VO, 'v06_vo_notifications.js'))}); "
                        f"out.push(...{json.dumps(list(cases))}.map((t) => parted(t, new Set(['Organic']), {json.dumps(controls)})));", [("", "")])
        self.assertEqual(out, list(cases.values()))

    def test_another_stops_text_joined_to_a_notification_is_wrong(self):
        for words, verdict, kept in (("Low fat", ("wrong", 1), "Low fat + "), ("Organic", ("complete", 2), "Organic + "), ("dialog", ("complete", 2), "")):
            [got] = heard({"slug": WRAP, "loop": True, "once": {"Organic": [[20, f"{words} Claude, Quincy pl"]]}})
            with self.subTest(words):
                self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, *verdict), got["loop"])
                self.assertIn(f" / No nuts / {kept}a notification, its words withheld / ", got["text"])
                self.assertNotRegex(got["text"], r"(?i)quincy|dialog")

    def test_what_is_told_as_a_notification(self):
        texts = [*self.NOTES.values(), "You are currently in a group. To open the notifications menu, press Control-Option-N.",
                 "Claude", "Search tab, 2 of 3", "", "a notification, its words withheld"]
        out = node_walk(f"const {{ withheld }} = await import({json.dumps(os.path.join(VO, 'v06_vo_notifications.js'))}); "
                        f"out.push(...{json.dumps(texts)}.map((t) => withheld(t)));", [("", "")])
        whole = "a notification, its words withheld"
        # VoiceOver's help alone has no one's words, and stays help.
        self.assertEqual(out, [*[whole] * 6, *texts[6:]])

    def test_a_notification_of_the_stop_before_is_no_fault_where_the_walk_stops(self):
        out = node_walk('''
const { Stopped } = await import(SESSION);
for (const said of [NOTE, OTHER]) {
  const walk = await k.collectWalk({ next: async () => { throw new Stopped('x failed'); }, start: { phrase: NOTE, position: '1, 2, 3, 4' }, heardYet: () => said });
  out.push([k.judgeCollectedWalk(walk, ['A'], ['B']).verdict, k.witnessText(null, walk.cut)]);
}'''.replace("SESSION", json.dumps(os.path.join(VO, "v06_vo_session.js"))).replace("NOTE", json.dumps(self.NOTES["whole"]))
                        .replace("OTHER", json.dumps(self.NOTES["begun"])), [("", "")])
        self.assertEqual(out, [["incomplete", 'ended: x failed ; heard on the move on: "[the stop before:] a notification, its words withheld"'],
                               ["incomplete", 'ended: x failed ; heard on the move on: "a notification, its words withheld"']])

    def test_no_notification_is_written_in_an_unresolved_read(self):
        out = node_walk('''
const slug = 'good-navigation-by-width'; const note = NOTE; const all = [...k.screenStops(slug), k.EXAMPLE_HEADING, ...k.EXPECTED_STOPS[slug]];
const heard = [[all[0], '1, 0, 9, 9'], [note, '1, 1, 9, 9'], [note, '1, 1, 9, 9'], ...all.slice(2).map((s, i) => [s, `1, ${i + 2}, 9, 9`])];
let i = -1;
const walk = await k.collectWalk({ next: async () => { i = Math.min(i + 1, heard.length - 1); }, previous: async () => { i -= 1; },
  capture: async () => ({ phrase: heard[i][0], position: heard[i][1] }), start: { phrase: 'Back button', position: '1, 99, 9, 9' } });
const judged = k.judgeCollectedWalk(walk, k.EXPECTED_STOPS[slug], k.screenStops(slug), k.judgeOptions(slug));
const text = ['## chromium', k.transcriptRow(slug, 1, walk.stops, judged.verdict, judged.reason), ...['page', 'page-end'].map((which) => k.pageRow(slug, 1, k.EXPECTED_PAGES[slug], which)), k.startRow(slug, 1, walk.start), k.positionsRow(slug, 1, walk.positions),
  k.endRow(slug, 1, walk.witness, walk.cut), k.unresolvedRow(slug, 1, walk.unresolved)].join('\\n');
out.push([walk.unresolved.length, judged.verdict, text, k.judgeTranscript(text).filter((p) => p.startsWith(`chromium ${slug}`))]);
'''.replace("NOTE", json.dumps(self.NOTES["whole"])), [("", "")])
        [[count, verdict, text, problems]] = out
        self.assertEqual((count, verdict), (1, "incomplete"))
        self.withheld(text, *problems)
        self.assertEqual(problems, [f"chromium {BAR}: the last walk, 1, was recorded incomplete and judges incomplete"])

    def test_no_notification_is_in_the_generated_transcript(self):
        note = self.NOTES["whole"]
        got = heard({"slug": BAR, "exact": {self.SEARCH: [[20, note]]}}, {"slug": TABLE, "presses": True, "pressed": {"Scroll right button": [[20, note]]}})
        lines = [f"V06VO chromium {row[3:].replace('` |', ' |', 1)[:-2]}" for one in got for row in one["text"].splitlines()[1:] + one["pressLines"]]
        text, _ = generate("V06", lines, returncode=1, failed=[BAR])
        self.assertIn(f"`{TABLE}-press-1-right`", text)
        self.assertGreaterEqual(text.count("a notification, its words withheld"), 2)
        self.withheld(text)

    def test_a_press_that_hangs_is_a_row_and_is_made_again(self):
        base = {"slug": TABLE, "presses": True}
        [walk], [whole] = heard({"slug": TABLE}), heard(base)
        first = len(walk["awaited"])
        calls = whole["awaited"]
        some = [n for n in range(first, len(calls)) if calls[n]["name"] not in ("read", "wait") or n % 37 < 2]
        self.assertGreater(len(some), 20)
        self.assertEqual({calls[n]["name"] for n in some}, {"front", "click", "focusBack", "focusButton", "previous", "act", "look", "wait", "read"})
        for how in ("hangs", "fails"):
            for n, got in zip(some, heard(*({**base, how: n} for n in some))):
                with self.subTest(how=how, n=n, call=calls[n]["name"]):
                    self.assertEqual((got["error"], got["pressed"]["verdict"], got["pressed"]["tries"]), (None, "right", 2), got["rows"])
                    self.assertEqual(len(got["stopped"]), 1)
                    self.assertLess(got["ms"] - whole["ms"], (21000 if how == "hangs" else 0) + whole["ms"] - walk["ms"] + 5000)
        [never] = heard({**base, "dead": first + 5})
        self.assertEqual((never["error"], never["pressed"]["verdict"], never["pressed"]["tries"]), (None, "incomplete", 3))

    def test_a_walks_page_that_does_not_open_is_an_attempt_too(self):
        out = node_walk('''
const { Stopped } = await import(SESSION);
const nothing = async () => {};
const walks = k.voiceOverWalks({ end: { readPhrase: async () => 'x', command: (f) => f, finished: nothing }, wait: nothing, front: nothing,
  click: nothing, focusBack: nothing, next: nothing, previous: nothing, position: nothing });
const walk = await walks.walk(4, async () => { throw new Stopped('opening the page did not end in 60 s'); });
out.push(walk, k.judgeCollectedWalk(walk, ['A'], []), k.endRow('x', 1, null, walk.cut));
try { await walks.walk(4, async () => { throw new TypeError('a fault of ours'); }); } catch (e) { out.push(e.message); }'''
                        .replace("SESSION", json.dumps(os.path.join(VO, "v06_vo_session.js"))), [("", "")])
        self.assertEqual(out[0]["cut"], {"why": "opening the page did not end in 60 s", "rest": []})
        self.assertEqual(out[1]["verdict"], "incomplete")
        self.assertEqual(out[2], "| `x-walk-1-end` | ended: opening the page did not end in 60 s |")
        self.assertEqual(out[3], "a fault of ours")

    def test_the_spec_sends_and_reads_only_so(self):
        with open(os.path.join(VO, "v06_reflow_adaptive_layout_vo.spec.js")) as f:
            spec = f.read()
        code = "\n".join(line for line in spec.splitlines() if not line.lstrip().startswith(("//", "*", "/*")))
        self.assertEqual(code.count("lastPhrase"), 2)  # its import, and speechEnd's
        self.assertNotRegex(code, r"lastSpokenPhrase|walkToEnd|untilQuiet|waitUntilQuiet")
        moves = [part.split(")")[0] for part in code.split("voiceOver.")[1:]]
        # The wait's note is a log, and has an end.
        self.assertIn("note: letGo(waitLog(", code)
        self.assertEqual(code.count("waitLog("), 1)
        self.assertNotIn("error.message", code)
        # The page's snapshot before each walk and after it.
        self.assertIn("...pageReads({ slug, page: () => session.page, bound }),", code)
        # The presses' page is opened as a walk's is.
        self.assertRegex(code, r"pressButtons\(screen, \(\) => \{\s+loads \+= 1;\s+return open\(\);\s+\}, made, browserName\)")
        self.assertIn("reload: open,", code)
        # What asks VoiceOver is refused once the test is over.
        for what in ("lastPhrase)", "() => voiceOver.next(SENT))", "() => voiceOver.previous(SENT))", "cursorBounds)", "() => voiceOver.act(SENT))", "async () => {\n    await activateBrowser(browserName);"):
            self.assertRegex(code, r"session\.asks\('[^\n]*', " + re.escape(what))
        self.assertEqual((code.count("session.asks("), code.count("cursorBounds"), code.count("activateBrowser")), (6, 2, 2))
        self.assertRegex(code, r"openedPage\(\{\s+\.\.\.page,\s+slug,\s+open: page\.load,\s+log:")
        self.assertIn("latest = await screen.walk(40, open, page.snapshot);", code)
        self.assertIn("() => judgeExample(slug, latest, browserName),", code)
        self.assertIn("title: EXAMPLE_SCREENS[slug][0],", code)
        for which, value in (("page", "page"), ("page-end", "pageEnd")):
            self.assertIn(f"-{which} | ${{pageText(latest.{value})}}`);", code)
        # The fixture's own time, and a body that is over starts nothing more.
        self.assertRegex(code, r"session: \[async [^\0]*\}, \{ timeout: SESSION_MS \}\],")
        self.assertRegex(code, r"await use\(\{[^}]*\}\);\s+\} finally \{\s+await session\.finish\(\);")
        # VoiceOver is started by the first attempt, inside the test's body.
        self.assertRegex(code, r"withVoiceOverState\(\{\s+isRunning: [^\n]+\s+use: async")
        self.assertEqual(moves, ["stop, STOP_MS", "next(SENT", "previous(SENT", "act(SENT"])


# A made-up Guidepup and Mac on the stand-in clock: a start or a stop takes
# as long as a scenario says, and goes on after it was given up. `found` is
# whether VoiceOver was on before; `start`, `stop`, `restart` the ms each takes, null
# for one that never settles; `startFails` / `stopFails` whether it fails then,
# VoiceOver as it is. A start turns it on after `onAt` of its time (0.5), and
# a stop leaves it as found, or as `stopTo` says. `body` is when a test's body
# that makes new attempts is over: it goes on. `launch`: a browser's ms. `noBody`:
# a body that ends before it opens a page. `reads`: when a body that reads VoiceOver
# is told to stop: it goes on.
LATE = r"""
import { bounds, browserSession, heldCalls } from __SESSION__;
import { withVoiceOverState } from __STATE__;
__STAND_IN__
const never = () => new Promise(() => {});
async function late(sc) {
  const vo = standIn({ readMs: 95 });
  const alarm = (ms, ring) => { let on = true; vo.sleep(ms).then(() => { if (on) ring(); }); return () => { on = false; }; };
  const m = { on: sc.found, started: false, starts: 0, most: 0, stops: 0, mostStops: 0 }; const log = []; const stopped = [];
  const takes = async (ms) => { if (ms === null || ms === undefined) await never(); if (ms > 0) await vo.sleep(ms); };
  const nth = (list, n) => (Array.isArray(list) ? list[Math.min(n, list.length - 1)] : list);
  let startN = 0; let stopN = 0;
  const guidepup = {
    start: async () => {
      if (m.started || m.starts) throw new Error('already running');
      m.starts += 1; m.most = Math.max(m.most, m.starts); const ms = nth(sc.start, startN++);
      try {
        const onAt = sc.onAt ?? 0.5;
        await takes(ms === null ? null : ms * onAt);
        m.on = true;
        await takes(ms * (1 - onAt));
        if (sc.startFails) throw new Error('start failed');
        m.started = true;
      } finally { m.starts -= 1; }
    },
    stop: async () => {
      if (!m.started) throw new Error('not running');
      m.stops += 1; m.mostStops = Math.max(m.mostStops, m.stops);
      try {
        await takes(nth(sc.stop, stopN++) ?? 100);
        if (sc.stopFails) throw new Error('stop failed');
        m.on = sc.stopTo ?? sc.found; m.started = false;
      } finally { m.stops -= 1; }
    },
  };
  const bound = bounds({ alarm, onStop: (what) => { stopped.push(what); session.stopped(); } });
  const held = heldCalls({ alarm, ms: 30_000 });
  const voiceOver = { start: held.hold('starting VoiceOver', guidepup.start), stop: held.hold('stopping VoiceOver', guidepup.stop), settle: held.settle };
  const browser = () => ({ close: async () => {}, newContext: async () => ({ newPage: async () => ({ url: () => 'x' }) }) });
  const session = browserSession({ browserType: { launch: async () => { await takes(sc.launch ?? 0); return browser(); } }, voiceOver, bound });
  const readies = []; let error = null; let left = null; let took = null;
  try {
    await vo.run((async () => {
      try {
        await withVoiceOverState({
          isRunning: () => m.on,
          use: async () => {
            // As a test's body does it: the first page starts VoiceOver.
            if (!sc.noBody) await session.ready(async () => {});
            for (let n = 0; n < (sc.readies ?? 0); n++) {
              if (n === 0) session.stopped();
              try { await session.ready(async () => {}); readies.push(`on ${m.on}, page ${session.page !== null}`); } catch (e) { readies.push(e.message); }
            }
            if (sc.reads !== undefined) {
              // A body in the middle of a walk: a read that finds VoiceOver off starts it.
              const read = session.asks('reading', async () => { await vo.sleep(95); m.on = true; });
              (async () => { for (let n = 0; n < 200; n++) { await read().catch(() => {}); await vo.sleep(50); } })();
              await vo.sleep(sc.reads);
            }
            if (sc.body !== undefined) {
              (async () => {
                for (let n = 0; n < 6; n++) {
                  session.stopped();
                  await session.ready(async () => {}).catch(() => {});
                  await vo.sleep(200);
                }
              })();
              await vo.sleep(sc.body);
            }
            await session.finish();
          },
          stop: async () => (session.asked ? bound('stopping VoiceOver', voiceOver.stop, 90_000)() : undefined),
          restart: bound('starting VoiceOver again', held.hold('starting VoiceOver again', async () => { await takes(sc.restart ?? 100); m.on = true; }), 60_000),
          quit: () => { m.on = false; },
          wait: async (want) => { for (let i = 0; i < 60 && m.on !== want; i++) await vo.sleep(250); return m.on; },
          settle: held.settle, log: (line) => log.push(line),
        });
      } catch (e) { error = e.message; }
      left = m.on; took = vo.now();
      await vo.sleep(3_600_000);
    })());
  } catch (e) { error = `${error}; ${e.message}`; }
  return { error, left, ends: m.on, most: m.most, mostStops: m.mostStops, log, readies, stopped, took };
}
"""


def late(*scenarios):
    code = (LATE.replace("__SESSION__", json.dumps(os.path.join(VO, "v06_vo_session.js")))
            .replace("__STATE__", json.dumps(os.path.join(VO, "v06_vo_state.js"))).replace("__STAND_IN__", STAND_IN)
            + f"\nconst out = [];\nfor (const sc of {json.dumps(scenarios)}) out.push(await late(sc));\nconsole.log(JSON.stringify(out));")
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, timeout=300)
    if out.returncode:
        raise AssertionError(out.stderr[-3000:])
    return json.loads(out.stdout)


@unittest.skipUnless(NODE, "needs node")
class AStartThatWasGivenUpIsWaitedFor(unittest.TestCase):
    """Codex on 03ac30d2: a VoiceOver start that comes after its 150 seconds
    turned VoiceOver on after its state had been read as put back."""

    MAY = "and may still change it"

    def test_nothing_late(self):
        for found in (False, True):
            [got] = late({"found": found, "start": 4000})
            self.assertEqual((got["error"], got["left"], got["ends"]), (None, found, found))
            self.assertEqual(got["log"], [f"found {'on' if found else 'off'}", f"left {'on' if found else 'off'}"])
            self.assertLess(got["took"], 5000)

    def test_a_body_that_opened_no_page_has_nothing_to_stop(self):
        for found in (False, True):
            [got] = late({"found": found, "noBody": True})
            self.assertEqual((got["error"], got["left"], got["ends"], got["stopped"]), (None, found, found, []))

    def test_a_first_start_that_fails_is_an_attempt(self):
        # The next one stops what may have started, and starts it anew.
        [got] = late({"found": False, "start": [170_000, 1000], "stop": 100, "noBody": True, "readies": 2})
        self.assertEqual((got["readies"], got["error"], got["most"]), (["starting VoiceOver did not end in 150 s", "on true, page true"], None, 1))

    def test_a_late_start_at_every_moment_of_the_clean_up(self):
        # Given up at 150 s; the clean-up may take minutes after it.
        moments = [150_001, *range(151_000, 420_000, 1500)]
        for found, fails, on_at in itertools.product((False, True), (False, True), (0.5, 1)):
            got = late(*({"found": found, "start": ms, "startFails": fails, "onAt": on_at} for ms in moments))
            for ms, one in zip(moments, got):
                with self.subTest(found=found, fails=fails, on_at=on_at, ms=ms):
                    self.assertIn("starting VoiceOver did not end in 150 s", one["error"])
                    self.assertEqual((one["most"], one["left"]), (1, found))
                    # As it was found for good, or it says that it may not be.
                    if self.MAY not in one["error"]:
                        self.assertEqual(one["ends"], found, one["error"])
                    # A start that ends within the first waits is never the reason to say so.
                    if ms < 180_000:
                        self.assertNotIn(self.MAY, one["error"])
                    self.assertLess(one["took"], 150_000 + 690_000)

    def test_a_start_a_stop_or_a_restart_that_never_ends(self):
        for scenario, name in (({"found": False, "start": None}, "starting VoiceOver"), ({"found": True, "start": None}, "starting VoiceOver"),
                               ({"found": False, "start": 1000, "stop": 10**9}, "stopping VoiceOver"),
                               ({"found": True, "start": 1000, "stop": 10**9}, "stopping VoiceOver")):
            with self.subTest(scenario=scenario):
                [got] = late(scenario)
                self.assertIn(f"{name} had not ended when VoiceOver was left {'on' if scenario['found'] else 'off'}, {self.MAY}", got["error"])
                self.assertEqual((got["left"], got["most"], got["mostStops"] <= 1), (scenario["found"], 1, True))

    def test_a_late_stop_leaves_it_as_found(self):
        for found, to in ((False, False), (True, True), (True, False)):
            moments = range(90_001, 330_000, 7000)
            for ms, got in zip(moments, late(*({"found": found, "start": 1000, "stop": ms, "stopTo": to} for ms in moments))):
                with self.subTest(found=found, to=to, ms=ms):
                    self.assertIn("stopping VoiceOver did not end in 90 s", got["error"])
                    self.assertEqual((got["left"], got["mostStops"]), (found, 1))
                    if self.MAY not in got["error"]:
                        self.assertEqual(got["ends"], found)

    def test_a_browser_that_comes_after_its_end_or_the_sessions_is_closed(self):
        # Without a process here; the tree spec has real ones.
        [out] = node_walk('''
const { bounds, browserSession } = await import(SESSION);
const made = async (how) => {
  let release; const gate = new Promise((r) => { release = r; }); let n = 0; const closed = [];
  const browser = (i) => ({ close: async () => { closed.push(i); }, newContext: async () => ({ newPage: async () => ({ i }) }) });
  const session = browserSession({ browserType: { launch: async () => { const i = ++n; if (i === 1) await gate; return browser(i); } },
    launchMs: how === 'given up' ? 20 : 60000, bound: bounds({ onStop: () => session.stopped() }),
    voiceOver: { start: async () => {}, stop: async () => {}, settle: async () => [] } });
  const first = session.launch().then(() => 'started', (e) => e.message);
  if (how === 'given up') { await first; await session.ready(async () => {}); } else await session.close();
  const page = session.page?.i ?? null;
  release(); await new Promise((r) => setTimeout(r, 200));
  return [page, session.page?.i ?? null, closed];
};
out.push([await made('given up'), await made('closed')]);
'''.replace("SESSION", json.dumps(os.path.join(VO, "v06_vo_session.js"))), [("", "")])
        self.assertEqual(out, [[2, 2, [1]], [None, None, [1]]])

    def test_the_log_has_the_kind_of_an_error_and_not_its_words(self):
        texts = ["AppleScript failed: Command failed: osascript -e secret", "AppleScript failed: secret", "locator.click: Timeout 10000ms exceeded. secret",
                 "Target page has been closed secret", "VoiceOver not running secret", "secret"]
        [kinds] = node_walk(f"const {{ kindOf }} = await import({json.dumps(os.path.join(VO, 'v06_vo_session.js'))}); "
                            f"out.push([...{json.dumps(texts)}.map((t) => new Error(t)), new TypeError('secret'), null].map(kindOf));", [("", "")])
        self.assertNotIn("secret", json.dumps(kinds))
        self.assertEqual(len(set(kinds)), 7)

    def test_a_body_that_goes_on_after_its_limit_starts_nothing(self):
        for found, start, moments in ((False, 4000, range(0, 22_000, 500)), (True, 4000, range(0, 22_000, 1500)), (False, 160_000, range(3000, 200_000, 24_000))):
            # VoiceOver is off, or back, only at its stop's end; starts, stops and launches take their time.
            for ms, got in zip(moments, late(*({"found": found, "start": [1000, start], "stop": 3000, "launch": 2000, "body": ms} for ms in moments))):
                with self.subTest(found=found, start=start, ms=ms):
                    self.assertEqual((got["left"], got["most"], got["mostStops"]), (found, 1, 1))
                    if self.MAY not in (got["error"] or ""):
                        self.assertEqual(got["ends"], found, got)

    def test_a_body_that_goes_on_reading_does_not_start_it_again(self):
        for found in (False, True):
            moments = range(100, 1500, 37)
            for ms, got in zip(moments, late(*({"found": found, "start": 1000, "stop": 300, "reads": ms} for ms in moments))):
                with self.subTest(found=found, ms=ms):
                    self.assertEqual((got["error"], got["left"], got["ends"], got["log"][-1]), (None, found, found, f"left {'on' if found else 'off'}"))

    def test_a_body_that_goes_on_asks_voiceover_nothing_once_the_test_is_over(self):
        """The second look at 44142dfe: a read after VoiceOver had quit may start it again."""
        for takes, waited in ((300, 300), (8000, 8000), (60_000, 10_000)):
            [got] = node_walk('''
const { ASKS_MS, Stopped, bounds, browserSession } = await import(SESSION);
const t0 = Date.now(); let asked = 0; const logged = [];
const scale = 0.02;
const session = browserSession({ browserType: {}, voiceOver: {}, bound: bounds(), asksMs: ASKS_MS * scale, log: (l) => logged.push(l) });
const read = session.asks('reading VoiceOver', async () => { asked += 1; await new Promise((r) => setTimeout(r, TAKES * scale)); return 'x'; });
const going = read(); await new Promise((r) => setTimeout(r, 5));
const from = Date.now(); await session.finish(); const waited = (Date.now() - from) / scale;
const refused = await Promise.all([read(), session.ready(async () => { asked += 1; })].map((p) => p.then(() => null, (e) => [e instanceof Stopped, e.message])));
out.push([asked, waited, refused, logged, await going]);
'''.replace("SESSION", json.dumps(os.path.join(VO, "v06_vo_session.js"))).replace("TAKES", str(takes)), [("", "")])
            with self.subTest(takes=takes):
                self.assertEqual((got[0], got[2], got[4]), (1, [[True, "the test is over"]] * 2, "x"))
                self.assertTrue(waited - 400 <= got[1] <= waited + 4000, got[1])
                self.assertEqual(got[3], ["still going: reading VoiceOver"] if takes > 10_000 else [])

    def test_a_new_attempt_waits_for_the_stop_it_gave_up(self):
        [got] = late({"found": False, "start": 1000, "stop": [100_000, 100], "readies": 1})
        self.assertEqual((got["readies"], got["stopped"]), (["on true, page true"], ["stopping VoiceOver did not end in 90 s"]))
        self.assertEqual((got["error"], got["ends"], got["mostStops"]), (None, False, 1))
        [got] = late({"found": False, "start": 1000, "stop": [130_000, 100], "readies": 2})
        self.assertEqual(got["readies"], ["waiting for VoiceOver's earlier start or stop failed", "on true, page true"])

    def test_a_new_attempt_waits_for_the_start_before_it(self):
        # The first attempt's start takes long, the next ones 2 s. The first
        # `ready` is after a start that ended well.
        moments = [150_001, 160_000, 179_000, 181_000, 200_000, 215_000, 250_000, 10**9]
        for ms in moments:
            [got] = late({"found": False, "start": [1000, ms, 2000], "readies": 3})
            with self.subTest(ms=ms):
                self.assertEqual(got["most"], 1, "two starts at once")
                self.assertEqual(got["readies"][0], "starting VoiceOver did not end in 150 s")
                self.assertNotIn("starting VoiceOver failed", got["stopped"])
                waited = "waiting for VoiceOver's earlier start or stop failed"
                want = {ms < 180_000: ["on true, page true"] * 2, 180_000 <= ms < 210_000: [waited, "on true, page true"], ms >= 210_000: [waited] * 2}[True]
                self.assertEqual(got["readies"][1:], want)
                if self.MAY not in (got["error"] or ""):
                    self.assertFalse(got["ends"])


def node_walk(body, cases):
    code = f"import * as k from {json.dumps(os.path.join(VO, 'v06_vo_walks.js'))};\nconst out = [];\n"
    code += "\n".join("{" + body.replace("BACK", b).replace("FORWARD", f) + "}" for b, f in cases)
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code + "\nconsole.log(JSON.stringify(out));",
                         capture_output=True, text=True, timeout=60)
    if out.returncode:
        raise AssertionError(out.stderr[-3000:])
    return json.loads(out.stdout)


# The recording of 2026-12-25 that failed on the two things below.
FAILED = os.path.join(os.path.dirname(VO), "..", "docs", "evidence", "probes", "v06", "voiceover-web-2026-12-25-fail.md.txt")
# The trial of that evening, of two examples.
TRIAL = FAILED.replace("-fail.md.txt", "-trial.md.txt")
ROW = "bad-scroll-row"
WRAP = "good-wrap"
HELP = ("To navigate the cells within this table press @VOModifier(), and then Up Arrow, Down Arrow, Left Arrow, "
        "or Right Arrow.")
WORDS = "table 4 columns, 3 rows"
SHOWN = "[VoiceOver's help:] "


def recorded(browser, slug, n=1, path=FAILED):
    """The rows of `slug`'s walk `n` in `browser`, as a recording has them."""
    with open(path) as f:
        section = f.read().split(f"\n## {browser}\n")[1].split("\n## ")[0]
    return [line for line in section.splitlines() if line.startswith(f"| `{slug}-walk-{n}")]


def verdicts(browser, slug, *texts):
    """Of each list of rows, the problems that the transcript's judge finds in
    them. Their walks are given the page rows that the recordings lack."""
    code = (f"import * as k from {json.dumps(os.path.join(VO, 'v06_vo_walks.js'))};\n"
            f"console.log(JSON.stringify({json.dumps(texts)}.map((rows) => k.judgeTranscript(['## {browser}', ...rows,\n"
            f"  ...[...new Set(rows.map((r) => /-walk-(\\d+)` /.exec(r)?.[1]).filter(Boolean))].flatMap((n) => ['page', 'page-end'].map((which) => k.pageRow('{slug}', n, k.EXPECTED_PAGES['{slug}'], which)))].join('\\n'))\n"
            f"  .filter((p) => p.startsWith('{browser} {slug}: ') && !p.endsWith('no press')))));")
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, timeout=60)
    if out.returncode:
        raise AssertionError(out.stderr[-3000:])
    return json.loads(out.stdout)


def judged_rows(*texts, slug=WRAP):
    """Of each list of `slug`'s rows in Chromium, as they are, the problems that the transcript's judge finds in them."""
    return node_walk(f"for (const rows of {json.dumps(texts)}) out.push(k.judgeTranscript(['## chromium', ...rows].join('\\n'))"
                     f".filter((p) => /^chromium {slug}(?: \\d+(?: page|-end)*)?: /.test(p)));", [("", "")])


@unittest.skipUnless(NODE, "needs node")
class TheTablesHelpIsVoiceOversOwn(unittest.TestCase):
    ITEM = "Item column 1 of 4"
    # Some 2.9 s after the move, as in the recording's log of its waits.
    LATER = [[20, WORDS], [2900, HELP]]

    def test_the_help_after_the_tables_words_is_shown_as_help_and_not_judged(self):
        for more in ({}, {"noHelp": True}):
            [got] = heard({"slug": TABLE, "exact": {WORDS: self.LATER}, **more})
            self.assertEqual((got["error"], got["judged"]["verdict"]), (None, "complete"), got["judged"])
            self.assertIn(f"/ {WORDS} + {SHOWN}{HELP} / {self.ITEM} /", got["row"])
            self.assertLess(got["ms"], got["most"] + 500 * got["texts"])

    def test_any_other_wording_or_place_is_wrong(self):
        item, last = self.ITEM, "Scroll right button"
        cases = [
            {WORDS: [[20, WORDS], [2900, HELP.replace("@VOModifier()", "Control-Option")]]},
            {WORDS: [[20, WORDS], [2900, HELP[:-1]]]},
            {WORDS: [[20, WORDS], [2900, HELP + " dialog"]]},
            {WORDS: [[20, f"{WORDS} {HELP}"]]},
            {WORDS: [[20, HELP], [2900, WORDS]]},
            {WORDS: [[20, HELP]]},
            {WORDS: [[20, WORDS], [1000, "dialog"], [2900, HELP]]},
            {WORDS: [[20, WORDS], [1000, HELP], [2900, "dialog"]]},
            {WORDS: [[20, "table 4 columns, 4 rows"], [2900, HELP]]},
            {item: [[20, item], [2900, HELP]]},
            {item: [[20, HELP], [2900, item]]},
            {"end of table": [[20, "end of table"], [2900, HELP]]},
            {last: [[20, last], [2900, HELP]]},
            {"end of group": [[20, "end of group"], [2900, HELP]]},
        ]
        for exact, got in zip(cases, heard(*({"slug": TABLE, "exact": e} for e in cases))):
            with self.subTest(exact=exact):
                self.assertEqual((got["error"], got["judged"]["verdict"]), (None, "wrong"), got["judged"])
                # Only the table's help is shown as help: here once, with "dialog" after it.
                self.assertEqual(got["row"].count(SHOWN), int(exact.get(WORDS, [])[1:2] == [[1000, HELP]]))
        [bar] = heard({"slug": BAR, "exact": {"Search tab, 2 of 3": [[20, "Search tab, 2 of 3"], [2900, HELP]]}})
        self.assertEqual(bar["judged"]["verdict"], "wrong")

    def test_a_notification_between_the_words_and_the_help_leaves_the_help_the_tables(self):
        note = EveryCommandWaitsForVoiceOver.NOTES["whole"]
        [got] = heard({"slug": TABLE, "exact": {WORDS: [[20, WORDS], [1000, note], [2900, HELP]]}})
        self.assertEqual((got["error"], got["judged"]["verdict"]), (None, "incomplete"), got["judged"])

    def test_help_said_again_at_the_next_stop_is_the_tables(self):
        again = {WORDS: self.LATER, self.ITEM: [[20, self.ITEM], [1000, HELP]]}
        twice = {WORDS: [[20, WORDS], [2000, HELP], [3000, WORDS], [4000, HELP]]}
        late, both = heard({"slug": TABLE, "exact": again}, {"slug": TABLE, "exact": twice})
        self.assertEqual(late["judged"]["verdict"], "complete", late["judged"])
        self.assertIn(f"/ {self.ITEM} + [the stop before:] {HELP} /", late["row"])
        self.assertEqual(both["judged"]["verdict"], "complete", both["judged"])

    def test_a_walk_that_stops_after_the_help_is_incomplete(self):
        [whole] = heard({"slug": TABLE, "exact": {WORDS: self.LATER}, "watch": HELP})
        for n in (1, 2, 5, 9):
            [got] = heard({"slug": TABLE, "exact": {WORDS: self.LATER}, "hangs": whole["seen"] + n})
            self.assertEqual(got["judged"]["verdict"], "incomplete", (n, got["judged"]))

    def test_the_recorded_rows(self):
        for browser in ("chromium", "webkit"):
            rows = recorded(browser, TABLE)
            self.assertEqual(rows[0].count(f"/ {WORDS} + {HELP} / {self.ITEM} /"), 1)
            shown = [re.sub(r" \((?:wrong|complete): .*\) \|$", " (complete: made up) |", rows[0].replace(f"+ {HELP} /", f"+ {SHOWN}{HELP} /", 1)), *rows[1:]]
            changed = lambda a, b: [shown[0].replace(a, b, 1), *shown[1:]]
            right, *wrong = verdicts(
                browser, TABLE, shown,
                changed(SHOWN, ""), changed(SHOWN, "\\" + SHOWN), changed("@VOModifier()", "Control-Option"),
                changed(f"{WORDS} + {SHOWN}{HELP}", f"{SHOWN}{HELP} + {WORDS}"), changed(f"{WORDS} + ", ""),
                changed(f" + {SHOWN}{HELP} / {self.ITEM}", f" / {self.ITEM} + {SHOWN}{HELP}"))
            self.assertEqual(right, [])
            for n, found in enumerate(wrong):
                with self.subTest(browser=browser, change=n):
                    self.assertTrue([p for p in found if p.endswith("was recorded complete and judges wrong")], found)


@unittest.skipUnless(NODE, "needs node")
class ALostCursorWitnessesNoEnd(unittest.TestCase):
    """On every example but bad-scroll-row (ARowThatGoesBackToItsStart)."""
    BACK = [[20, "Back button group"], [500, "Back Back"], [900, "Back"]]
    AGAIN = [[20, "Back button"], [500, "Back Back"], [900, "Back"]]
    BASE = {"slug": WRAP, "starts": BACK, "lost": AGAIN, "loop": True}
    LOST = "VoiceOver's cursor was lost, and the end is not witnessed"

    def test_once_lost_the_walk_is_made_again(self):
        [got] = heard({**self.BASE, "loses": 1})
        self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "complete", 2), got["loop"])
        first, second = got["tries"]
        self.assertIn(f"(incomplete: every stop was read in its place, and the move back from the last went to the walk's start, at 10, 80, 300, 98: {self.LOST})", first[0])
        self.assertIn('back "Back button + Back Back + Back" at 10, 80, 300, 98 / forward "heading level 1 Tags that wrap" at 10, 100, 300, 118', first[5])
        self.assertIn('(complete: the whole screen, every stop in its place; then "end of group", recorded, not judged)', second[0])
        self.assertIn('back "Low fat"', second[5])
        # The same walk again, its two moves past "end of group" included.
        [whole] = heard(self.BASE)
        moves = lambda g: [c["name"] for c in g["sent"]].count("next")
        self.assertEqual(moves(got), 2 * moves(whole))

    def test_lost_every_time_it_never_passes(self):
        for slug, got in zip(SLUGS, heard(*({**self.BASE, "slug": s, "loses": 3} for s in SLUGS))):
            with self.subTest(slug):
                self.assertEqual((got["loop"]["verdict"], got["loop"]["walks"]), ("complete", 1) if slug == ROW else ("incomplete", 3))
                if slug != ROW:
                    self.assertIn(self.LOST, got["loop"]["reason"])

    def test_nothing_beside_it_is_a_lost_cursor(self):
        other = [[20, "Back button"], [500, "dialog"]]
        for slug, title in ((WRAP, "Tags that wrap"), (ROW, "Tags in a sideways scroll")):
            for more in ({"lost": other}, {"lost": [[20, "Low salt"]]}, {"lost": [[20, "Back dimmed button"]]}, {"lostAt": "10, 81, 300, 98"},
                         {"exact": {"Organic": [[20, "Organic chip"]]}}, {"silent": ["Organic"], "exact": {"Vegan": [[20, "Vegan chip"]]}}, {"without": ["Organic"]}, {"without": ["Low fat"]},
                         {"again": {f"heading level 1 {title}": [[20, "Vegan"]]}}):
                with self.subTest(more, slug=slug):
                    [got] = heard({**self.BASE, "slug": slug, "loses": 1, **more})
                    self.assertEqual((got["loop"]["verdict"], got["loop"]["walks"]), ("wrong", 1), got["loop"])

    def test_the_first_stop_not_heard_on_the_way_from_the_start_never_closes_the_walk(self):
        # From "end of group" to Back, and then nothing new at the title.
        title = "heading level 1 Tags in a sideways scroll"
        [right] = heard({**self.BASE, "slug": ROW, "loses": 1})
        self.assertIn(title, right["row"])
        self.assertEqual((right["loop"]["verdict"], right["loop"]["walks"]), ("complete", 1), right["loop"])
        [got] = heard({**self.BASE, "slug": ROW, "loses": 1, "loop": False, "again": {title: [[20, ""]]}})
        self.assertEqual((got["error"], got["judged"]["verdict"]), (None, "incomplete"), got["judged"])

    def test_the_start_is_not_judged_and_vouches_for_nothing(self):
        note = EveryCommandWaitsForVoiceOver.NOTES["whole"]
        lost = [[[20, ""]], [[20, ""], [1500, "You are currently on a button, inside of web content."]], [[20, note]], [[20, "Back button group"], [900, note]],
                self.BACK[1:], self.BACK[:2], [self.BACK[0], self.BACK[2]], [[20, "Back Back button"]], [[20, "Undo button"]]]
        for starts in lost:
            for slug, verdict in ((ROW, ("complete", 1)), (WRAP, ("complete", 2))):
                [got] = heard({**self.BASE, "slug": slug, "loses": 1, "starts": starts})
                with self.subTest(starts, slug=slug):
                    self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, *verdict), got["loop"])
            # And cut on the way to the start.
            [whole] = heard({**self.BASE, "slug": ROW, "loses": 1, "starts": starts})
            last = [n for n, c in enumerate(whole["awaited"]) if c["name"] == "position"][-1]
            [got] = heard({**self.BASE, "slug": ROW, "loses": 1, "starts": starts, "fails": last})
            self.assertEqual((got["loop"]["verdict"], got["loop"]["walks"]), ("complete", 2), got["loop"])
            # Back's words late, at the first stop, are the start's.
            title = "heading level 1 Tags in a sideways scroll"
            [got] = heard({**self.BASE, "slug": ROW, "starts": starts, "exact": {title: [[20, "Back button"], [700, title]]}})
            self.assertEqual((got["loop"]["verdict"], got["loop"]["walks"]), ("complete", 1), got["loop"])
        # Another control read there again is no walk's start.
        other = [[20, "Undo button"]]
        for starts in (other, self.BACK):
            [got] = heard({**self.BASE, "slug": ROW, "loses": 3, "starts": starts, "lost": other})
            self.assertEqual((got["loop"]["verdict"], got["loop"]["walks"]), ("wrong", 1), got["loop"])

    def test_a_lost_end_of_group_is_incomplete_and_never_said_to_be_heard(self):
        help_, note = "You are currently on a group, inside of web content.", EveryCommandWaitsForVoiceOver.NOTES["whole"]
        for slug in (WRAP, BAR, TABLE, ROW):
            for gone, said in (([[20, ""]], "a stop of which no words were heard"), ([[20, ""], [1500, help_]], "a stop of which no words were heard"),
                               ([[20, note]], "a stop of which only a notification was heard")):
                for loses in (0, 1):
                    base = {**self.BASE, "slug": slug, "loses": loses}
                    once, never = heard({**base, "once": {"end of group": gone}},
                                        {**base, "loses": 3 * loses, "exact": {"end of group": gone}, "again": {"end of group": gone}})
                    with self.subTest(slug=slug, gone=gone, loses=loses):
                        walks = 2
                        self.assertEqual((once["error"], once["loop"]["verdict"], once["loop"]["walks"]), (None, "complete", walks), once["loop"])
                        self.assertEqual((never["loop"]["verdict"], never["loop"]["walks"]), ("incomplete", 3), never["loop"])
                        reason = never["loop"]["reason"]
                        self.assertIn(said, reason)
                        for claim in ('then "end of group"', "two snapshots", "read the walk's start", "every stop was read"):
                            self.assertNotIn(claim, reason)
                        # Nor does the replay take such a walk for a right one, whatever its row says.
                        for first in (never["tries"][0], once["tries"][0]):
                            [as_it_is, forged] = judged_rows(first, [re.sub(r" \(incomplete: .*\) \|$", " (complete: made up) |", first[0]), *first[1:]], slug=slug)
                            self.assertEqual([p for p in as_it_is if "judges" in p], [f"chromium {slug}: the last walk, 1, was recorded incomplete and judges incomplete"], as_it_is)
                            self.assertIn(f"chromium {slug}: the last walk, 1, was recorded complete and judges incomplete", forged)
                    # Other words there, on the move or on the way back to it, are wrong, and so is a second such stop.
                    for more in ({"exact": {"end of group": [[20, "dialog"]]}}, {"exact": {"end of group": gone}, "again": {"end of group": [[20, "dialog"]]}}):
                        if loses == 0:
                            [got] = heard({**base, **more})
                            with self.subTest(slug=slug, gone=gone, more=more):
                                self.assertEqual((got["loop"]["verdict"], got["loop"]["walks"]), ("wrong", 1), got["loop"])
        # The last expected stop lost as well; and lost, with nothing after it, it is no "end of group".
        both, last = heard({**self.BASE, "once": {"Low fat": [[20, ""]], "end of group": [[20, ""]]}}, {**self.BASE, "noGroup": True, "once": {"Low fat": [[20, ""]]}})
        for got in (both, last):
            self.assertEqual((got["loop"]["verdict"], got["loop"]["walks"]), ("complete", 2), got["loop"])
        self.assertNotIn("then a stop", last["tries"][0][0])

    def test_two_lost_stops_after_the_last_are_wrong(self):
        [out] = node_walk('''
const all = [...k.screenStops('good-wrap'), k.EXAMPLE_HEADING, ...k.EXPECTED_STOPS['good-wrap']];
const verdict = (stops) => { const at = stops.map((_, i) => `${i}, 0, 0, 0`); const last = stops.length - 1;
  return k.judgeCollectedWalk({ stops, positions: at, reachedEnd: true, problem: null, unresolved: [], cut: null, start: { phrase: 'Back button', position: '9, 9, 9, 9' },
    witness: { back: { phrase: stops[last - 1], position: at[last - 1] }, forward: { phrase: stops[last], position: at[last] } } }, k.EXPECTED_STOPS['good-wrap'], k.screenStops('good-wrap'), k.judgeOptions('good-wrap', 'chromium')).verdict; };
out.push([verdict([...all, '']), verdict([...all.slice(0, -1), '', '']), verdict([...all, '', '']), verdict([...all.slice(0, -1), '', '', '']), verdict([...all.slice(0, -2), '', '']), verdict([...all, 'end of group', ''])]);''', [("", "")])
        self.assertEqual(out, ["incomplete", "incomplete", "wrong", "wrong", "incomplete", "wrong"])

    def test_a_capture_lost_as_well_is_incomplete_and_never_wrong(self):
        lone = [[20, ""], [1500, "You are currently on a button, inside of web content."]]
        note = [[20, EveryCommandWaitsForVoiceOver.NOTES["whole"]]]
        for slug in (WRAP, ROW):
            for more in ({"once": {"Organic": [[20, ""]]}}, {"once": {"Organic": lone}}, {"once": {"Low fat": lone}}, {"once": {"Organic": note}},
                         {"once": {"end of group": note}}, {"once": {"end of group": lone}}, {"once": {"end of group": [[20, ""]]}}, {"lost": lone}, {"lost": [[20, ""]]}, {"lost": [*self.AGAIN, [1500, note[0][1]]]}, {"past": [note]}):
                with self.subTest(more, slug=slug):
                    [got] = heard({**self.BASE, "slug": slug, "loses": 1, **more})
                    self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "complete", 2), got["loop"])
                    # One that is lost every time never passes.
                    if "past" not in more and "lost" in more:
                        [never] = heard({**self.BASE, "slug": slug, "loses": 3, **more})
                        self.assertEqual((never["loop"]["verdict"], never["loop"]["walks"]), ("incomplete", 3), never["loop"])
            # And one that a call stopped on its way to the start.
            base = {**self.BASE, "slug": slug, "loses": 1, "once": {"Organic": lone}}
            [whole] = heard(base)
            calls = [c["name"] for c in whole["awaited"]]
            back = calls.index("previous")
            some = [back + 5, *(n for n in range(back, len(calls)) if calls[n] == "position")][:3]
            for n, got in zip(some, heard(*({**base, "fails": n} for n in some))):
                with self.subTest(slug=slug, n=n):
                    self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "complete", 2), got["loop"])

    def test_backs_words_again_on_the_move_on_do_not_make_a_stopped_walk_wrong(self):
        for slug, title in ((WRAP, "Tags that wrap"), (ROW, "Tags in a sideways scroll")):
            first = f"heading level 1 {title}"
            base = {**self.BASE, "slug": slug, "loses": 1, "again": {first: [[20, "Back Back"], [900, first]]}}
            [whole] = heard(base)
            calls = [c["name"] for c in whole["awaited"]]
            end = [n for n, name in enumerate(calls) if name == "snapshot"][1]
            [last] = [n for n in range(end) if calls[n] == "position"][-1:]
            [got] = heard({**base, "fails": last})
            self.assertEqual((got["loop"]["verdict"], got["loop"]["walks"]), ("complete", 2), got["loop"])
            self.assertIn(f'heard on the move on again: "Back Back + {first}"', "".join(got["tries"][0]))

    def test_a_walk_that_stops_on_its_way_to_the_start_is_not_wrong(self):
        for slug, walks in ((WRAP, 2), (ROW, 2)):
            base = {**self.BASE, "slug": slug}
            [whole] = heard({**base, "loses": 1})
            calls = [c["name"] for c in whole["awaited"]]
            back = calls.index("previous")
            # To the end of the first walk, its page read again.
            end = [n for n, name in enumerate(calls) if name == "snapshot"][1]
            some = [n for n in range(back + 1, end) if (n - back) % 9 == 0 or calls[n] in ("next", "position")]
            self.assertGreater(len(some), 3)
            for n, got in zip(some, heard(*({**base, "loses": 1, "fails": n} for n in some))):
                with self.subTest(slug=slug, call=calls[n], n=n):
                    self.assertEqual((got["loop"]["verdict"], got["loop"]["walks"]), ("complete", walks), got["loop"])
            # Other words on the way are.
            for more in ({"lost": [[20, "dialog"]]}, {"lost": self.AGAIN, "again": {f"heading level 1 {'Tags that wrap' if slug == WRAP else 'Tags in a sideways scroll'}": [[20, "dialog"]]}}):
                [said] = heard({**base, "loses": 1, "watch": "dialog", **more})
                [got] = heard({**base, "loses": 1, **more, "fails": said["seen"] + 1})
                with self.subTest(slug=slug, more=more):
                    self.assertEqual((got["loop"]["verdict"], got["loop"]["walks"]), ("wrong", 1), got["loop"])

    def test_the_recorded_rows(self):
        rows = recorded("chromium", ROW)
        start, title = "30, 147, 70, 187", "94, 153, 326, 181"
        self.assertEqual(rows[3], f'| `bad-scroll-row-walk-1-end` | back "Back button + Back Back + Back" at {start} / forward "heading level 1 Tags in a sideways scroll" at {title} |')
        self.assertIn("/ 253, 391, 326, 423 / 22, 139, 342, 779 |", rows[2])
        # On this example the move back to the start closes the walk (ARowThatGoesBackToItsStart).
        first = [re.sub(r" \(wrong: .*\) \|$", f" (complete: x; {ARowThatGoesBackToItsStart.SAYS}) |", rows[0]), *rows[1:]]
        def changed(i, a, b):
            self.assertIn(a, first[i])
            return [*first[:i], first[i].replace(a, b, 1), *first[i + 1:]]
        right, *wrong = verdicts(
            "chromium", ROW, first,
            changed(3, f'Back" at {start}', 'Back" at 30, 147, 70, 188'), changed(3, "Back button +", "Close button +"),
            changed(3, "Back button + Back Back + Back", ""), changed(3, title, "38, 215, 327, 263"),
            changed(3, "Tags in a sideways scroll", "Tags"), changed(1, start, "30, 147, 70, 188"),
            changed(1, "Back button group", "Close button group"), changed(0, "/ Organic /", "/ Organic chip /"),
            changed(0, "/ Organic /", "/ (empty) /"), changed(0, "/ Low fat /", "/ (empty) /"),
            changed(4, "none", 'after stop 3: "" at 38, 271, 327, 319'))
        self.assertEqual(right, [])
        for n, found in enumerate(wrong):
            with self.subTest(change=n):
                # Nothing heard on the move back, a stop that was lost, or a read: incomplete.
                judges = "incomplete" if n in (2, 8, 9, 10) else "wrong"
                if n == 6:
                    # The start's words are not judged.
                    self.assertEqual(found, [])
                    continue
                self.assertTrue([p for p in found if f"the last walk, 1, was recorded complete and judges {judges}" in p], found)


@unittest.skipUnless(NODE, "needs node")
class ThePageIsComparedWhole(unittest.TestCase):
    """Codex on 3e38dcec: a page with more on it passed where its last words
    were the same, and one that was seen to be wrong was forgotten when the
    next call failed and the walk was made again."""

    BASE = {**ALostCursorWitnessesNoEnd.BASE, "loses": 1}

    @classmethod
    def setUpClass(cls):
        [cls.page] = node_walk(f"out.push(k.EXPECTED_PAGES['{WRAP}']);", [("", "")])
        cls.others = {
            "the last two again": cls.page + '\n- button "Low salt"\n- button "Low fat"',
            "a labelled parent": '- group "Undo":\n' + "\n".join("  " + line for line in cls.page.splitlines()),
            "a node less": "\n".join(cls.page.splitlines()[:-1]),
            "a group with nothing in it": cls.page + "\n- group",
            "nothing": "",
        }

    def differs(self, got, walk, other):
        """The test ended at the page of `walk`: no later call, no later walk."""
        self.assertIsNone(got["loop"])
        self.assertIn(f"the page of {WRAP} is not the expected one:", got["error"])
        self.assertEqual((len(got["tries"]), got["awaited"][-1]["name"]), (walk - 1, "snapshot"))
        self.assertEqual(got["others"], [f"| `{WRAP}-walk-{walk}-page` | {other.replace(chr(10), ' ¶ ')} |"])

    def test_another_page_ends_the_test_at_once(self):
        for what, other in self.others.items():
            for walk in (1, 2):
                with self.subTest(what=what, walk=walk):
                    [got] = heard({**self.BASE, "pages": [[walk, other]]})
                    self.differs(got, walk, other)
                    # Whatever would fail or hang after it, and a clean page after that.
                    after = len(got["awaited"])
                    for how in ("fails", "hangs"):
                        for one in heard(*({**self.BASE, "pages": [[walk, other]], how: after + n} for n in range(3))):
                            self.differs(one, walk, other)

    def test_and_its_transcript_never_passes(self):
        for other in self.others.values():
            [bad] = heard({**self.BASE, "pages": [[2, other]]})
            [clean] = heard({**self.BASE})
            third = [r.replace("-walk-2", "-walk-3") for r in clean["tries"][1]]
            # As it is logged, and with a clean walk after it.
            for rows in ([*bad["tries"][0], *bad["others"]], [*bad["tries"][0], *bad["others"], *third],
                         [*clean["tries"][0], *(bad["others"][0] if "-page`" in r else r for r in clean["tries"][1]), *third],
                         [*clean["tries"][0], *(bad["others"][0] if "-page`" in r else r for r in clean["tries"][1])]):
                [found] = judged_rows(rows)
                self.assertTrue([p for p in found if "page" in p], found)

    def test_a_page_that_could_not_be_read_is_an_attempt(self):
        for call, why in (("open", "opening the page"), ("snapshot", "reading the page")):
            for how, said in (("fails", "failed"), ("hangs", "did not end in 20 s")):
                [whole] = heard({**self.BASE, "loses": 0})
                n = [c["name"] for c in whole["awaited"]].index(call)
                [got] = heard({**self.BASE, "loses": 0, how: n})
                with self.subTest(call=call, how=how):
                    self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "complete", 2), got["loop"])
                    self.assertEqual(got["tries"][0][1:3], [f"| `{WRAP}-walk-1-{which}` | not read |" for which in ("page", "page-end")])
                    self.assertIn(f"ended: {why} {said}", "".join(got["tries"][0]))

    def test_a_page_whose_screen_does_not_come_is_read_all_the_same(self):
        base = {**self.BASE, "loses": 0, "notShown": [1]}
        for other in ('- button "Back"\n- text: Something went wrong', self.others["a node less"], '- button "Enable accessibility"\n- text: Undo'):
            [got] = heard({**base, "pages": [[1, other]]})
            self.differs(got, 1, other)
        # Still loading, the example's after all, or not to be read: an attempt.
        [plain] = heard(base)
        snapshot = [c["name"] for c in plain["awaited"]].index("snapshot")
        for more in ({"pages": [[1, ""]]}, {"pages": [[1, '- button "Enable accessibility"']]}, {}, {"fails": snapshot}, {"hangs": snapshot}):
            [got] = heard({**base, **more})
            with self.subTest(more):
                self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"], got["others"]), (None, "complete", 2, []), got["loop"])
                self.assertEqual(got["tries"][0][1], f"| `{WRAP}-walk-1-page` | not read |")

    def test_backs_tooltip_is_waited_for_before_each_snapshot(self):
        for slug in (WRAP, ROW):
            base = {**self.BASE, "slug": slug, "loses": 0}
            [plain] = heard(base)
            self.assertEqual([c["name"] for c in plain["awaited"]].count("away"), 2)
            for which, call in (("open", "previous"), ("end", "previous")):
                [slow] = heard({**base, "tips": [[1, which, 900]]})
                self.assertEqual((slow["error"], slow["loop"]["verdict"], slow["loop"]["walks"]), (None, "complete", 1), slow["loop"])
                # One that never closes: the page was not read, an attempt, and never another page.
                [once] = heard({**base, "tips": [[1, which, None]]})
                self.assertEqual((once["error"], once["loop"]["verdict"], once["loop"]["walks"], once["others"]), (None, "complete", 2, []), once["loop"])
                self.assertIn(f"| `{slug}-walk-1-{'page' if which == 'open' else 'page-end'}` | not read |", once["tries"][0])
                self.assertIn("waiting for Back's tooltip to close did not end in 10 s", [s["what"] for s in once["stopped"]])
                [never] = heard({**base, "tips": [[n, which, None] for n in (1, 2, 3)]})
                self.assertEqual((never["error"], never["loop"]["verdict"], never["loop"]["walks"]), (None, "incomplete", 3), never["loop"])
            # A walk that a call stopped on Back is made again, whatever is open there.
            n = [c["name"] for c in plain["awaited"]].index("position")
            for closes in (900, None):
                [got] = heard({**base, "fails": n, "tips": [[1, "end", closes]]})
                self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "complete", 2), got["loop"])
        # Another page with the tooltip open is another page.
        other = self.page.replace("- button \"Back\"", "- button \"Back Back\"") + "\n- group"
        [got] = heard({**self.BASE, "pages": [[1, other]]})
        self.differs(got, 1, other)

    def test_a_tooltip_is_told_by_its_measured_forms_only(self):
        forms = ['- button "Back Back"', '- button "Back": Back Back', '- text: Back\n- button "Back"', '- text: Back\n- button "Back Back"']
        odd = ['- button "Back Undo"', '- button "Undo"', '- button "Back" [disabled]', '- text: Back\n- text: Back\n- button "Back"', '- text: Undo\n- button "Back"', '- button "Back"\n- button "Back"']
        back = '- button "Back"'
        [out] = node_walk(f"out.push({json.dumps(forms + odd + [back])}.map((f) => k.tooltipOpen('{WRAP}', k.EXPECTED_PAGES['{WRAP}'].replace({json.dumps(back)}, f))));", [("", "")])
        self.assertEqual(out, [True] * len(forms) + [False] * (len(odd) + 1))

    def test_another_page_before_the_presses_ends_the_test(self):
        base = {"slug": TABLE, "presses": True}
        [page] = node_walk(f"out.push(k.EXPECTED_PAGES['{TABLE}']);", [("", "")])
        for other in (page + "\n- group", '- button "Back"\n- text: Something went wrong', ""):
            [got] = heard({**base, "pressPage": other})
            self.assertIn(f"the page of {TABLE} is not the expected one:", got["error"])
            self.assertEqual((got["pressed"], got["pressLines"], got["others"]), (None, [], [other.replace("\n", " ¶ ")]))
        [got] = heard({**base, "pressWidth": 1280})
        self.assertEqual((got["error"], got["pressLines"]), (f"the page of {TABLE} is 1280 CSS pixels wide, where 320 was expected", []))
        [got] = heard(base)
        self.assertEqual((got["error"], got["pressed"]["verdict"]), (None, "right"))

    def test_another_width_ends_the_test_too(self):
        [got] = heard({**self.BASE, "loses": 0, "width": 1280})
        self.assertIsNone(got["loop"])
        self.assertEqual(got["error"], f"the page of {WRAP} is 1280 CSS pixels wide, where 320 was expected")
        self.assertEqual((got["awaited"][-1]["name"], got["others"]), ("width", [f"| `{WRAP}-walk-1-page` | the example's page, 1280 CSS pixels wide |"]))

    def test_another_page_after_the_walk_is_wrong_whatever_it_read(self):
        for slug in (WRAP, ROW):
            base = {**self.BASE, "slug": slug}
            [whole] = heard({**base, "loses": 0})
            calls = [c["name"] for c in whole["awaited"]]
            last = len(calls) - 1
            self.assertEqual(calls[last], "snapshot")
            expected = whole["tries"][0][1].split(" | ")[1].removesuffix(" |").replace(" ¶ ", "\n")
            for what, other in {"more": expected + "\n- group", "less": "\n".join(expected.splitlines()[:-1]), "nothing": ""}.items():
                # A walk that was right, one that lost the cursor, one that a call stopped on its way.
                for more in ({"loses": 0}, {"loses": 1}, {"loses": 0, "fails": calls.index("previous")}, {"loses": 0, "hangs": calls.index("next") + 3}):
                    with self.subTest(slug=slug, what=what, more=more):
                        [got] = heard({**base, "pagesEnd": [[1, other]], **more})
                        self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "wrong", 1), got["loop"])
                        self.assertIn("the page was not the example's any more after the walk", got["loop"]["reason"])
                        self.assertEqual(got["awaited"][-1]["name"], "snapshot")
                        self.assertEqual(got["tries"][0][2], f"| `{slug}-walk-1-page-end` | {other.replace(chr(10), ' ¶ ')} |")
                        # And with a clean walk after it, however it is recorded.
                        clean = [r.replace("-walk-1", "-walk-2") for r in whole["tries"][0]]
                        rows = got["tries"][0]
                        for first in (rows, [rows[0].replace("(wrong: ", "(incomplete: "), *rows[1:]], [rows[0].replace("(wrong: ", "(complete: "), *rows[1:]]):
                            for found in judged_rows([*first, *clean], first, slug=slug):
                                self.assertTrue([p for p in found if "page was not the example's after it" in p], found)
            # Not read: the walk is made again.
            for more in ({"fails": last}, {"hangs": last}):
                [got] = heard({**base, "loses": 0, **more})
                self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "complete", 2), got["loop"])
                self.assertIn("(incomplete: the whole screen, every stop in its place; then", got["tries"][0][0])
                self.assertEqual(got["tries"][0][2], f"| `{slug}-walk-1-page-end` | not read |")

    def test_every_walks_page_row_is_needed_whole(self):
        [got] = heard({**self.BASE, "loses": 0})
        [rows] = got["tries"]
        page, end = rows[1:3]
        self.assertEqual(page, f"| `{WRAP}-walk-1-page` | {self.page.replace(chr(10), ' ¶ ')} |")
        cases = {"has no page row": rows[:1] + rows[2:], "the page row of walk 1 appears twice": [*rows, page], "a page row for a walk that does not exist": [*rows, page.replace("-1-", "-2-")],
                 "has no page-end row": rows[:2] + rows[3:], "the page-end row of walk 1 appears twice": [*rows, end],
                 "walk 1's page is not the example's: not read": [rows[0], f"| `{WRAP}-walk-1-page` | not read |", *rows[2:]],
                 "walk 1's page is not the example's": [rows[0], page.replace("Low fat", "Low Fat"), *rows[2:]]}
        right, *wrong = judged_rows(rows, *cases.values())
        self.assertEqual(right, [])
        for said, found in zip(cases, wrong):
            # A walk with no such row after it judges incomplete too.
            self.assertEqual(len(found), 2 if "no page-end" in said else 1, found)
            self.assertIn(said, found[0])


@unittest.skipUnless(NODE, "needs node")
class ARowThatGoesBackToItsStart(unittest.TestCase):
    """bad-scroll-row, in Chromium: the move back from "end of group" went to
    Back in all four walks of the 16:30 recording and the trial of 2026-12-25. Its walk is closed by it."""
    BASE = {**ALostCursorWitnessesNoEnd.BASE, "slug": ROW}
    SAYS = "the move back went to the walk's start, and the end is shown by \"end of group\" and by the page's two snapshots"

    def ends(self, got, verdict, walks):
        self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, verdict, walks), got["loop"])

    def test_it_closes_the_walk_and_the_reason_says_so(self):
        lost, right = heard({**self.BASE, "loses": 1}, self.BASE)
        self.ends(lost, "complete", 1)
        [rows] = lost["tries"]
        self.assertIn(f'(complete: the whole screen, every stop in its place; then "end of group"; {self.SAYS})', rows[0])
        self.assertIn('back "Back button + Back Back + Back" at 10, 80, 300, 98 / forward "heading level 1 Tags in a sideways scroll" at 10, 100, 300, 118', rows[5])
        # The last stop in its place closes it as ever.
        self.ends(right, "complete", 1)
        self.assertIn('then "end of group", recorded, not judged)', right["row"])
        self.assertNotIn(self.SAYS, right["row"])

    def test_not_without_end_of_group_at_a_place_of_its_own(self):
        for more in ({"noGroup": True}, {"endAt": -1}, {"endAt": -3}, {"starts": [[20, ""]], "lost": [[20, ""]]}):
            with self.subTest(more):
                [got] = heard({**self.BASE, "loses": 3, **more})
                self.ends(got, "incomplete", 3)

    def test_not_in_webkit(self):
        [got] = heard({**self.BASE, "loses": 3, "browser": "webkit"})
        self.ends(got, "incomplete", 3)
        # The trial's rows under the other browser's name.
        rows = [re.sub(r" \(incomplete: .*\) \|$", f" (complete: x; {self.SAYS}) |", recorded("chromium", ROW, 1, TRIAL)[0]), *recorded("chromium", ROW, 1, TRIAL)[1:]]
        [here], [there] = verdicts("chromium", ROW, rows), verdicts("webkit", ROW, rows)
        self.assertEqual(here, [])
        self.assertIn("webkit bad-scroll-row: the last walk, 1, was recorded complete and judges incomplete", there)

    def test_not_where_the_page_could_not_be_read_again(self):
        [whole] = heard({**self.BASE, "loses": 1})
        for how in ("fails", "hangs"):
            [got] = heard({**self.BASE, "loses": 2, how: len(whole["awaited"]) - 1})
            self.ends(got, "complete", 2)
            self.assertIn("(incomplete: the whole screen", got["tries"][0][0])
            self.assertIn("the move back went to the walk's start, and the page was not read again after the walk, so the end is not shown)", got["tries"][0][0])
            self.assertNotIn("two snapshots", got["tries"][0][0])
            # Nor where a notification had made the walk incomplete before that.
            note = {"Organic": [[20, "Organic"], [1000, EveryCommandWaitsForVoiceOver.NOTES["whole"]]]}
            [whole2] = heard({**self.BASE, "loses": 1, "once": note})
            n = [i for i, c in enumerate(whole2["awaited"]) if c["name"] == "snapshot"][1]
            [got] = heard({**self.BASE, "loses": 2, "once": note, how: n})
            self.ends(got, "complete", 2)
            self.assertNotIn("two snapshots", got["tries"][0][0])
            self.assertIn("so the end is not shown, but a notification was read)", got["tries"][0][0])

    def test_the_trials_rows(self):
        said = lambda rows, verdict: [re.sub(r" \(incomplete: .*\) \|$", f" ({verdict}) |", rows[0]), *rows[1:]]
        alone = [[r.replace(f"-walk-{n}", "-walk-1") for r in said(recorded("chromium", ROW, n, TRIAL), f"complete: x; {self.SAYS}")] for n in (1, 2, 3)]
        for rows in alone:
            self.assertEqual(rows[3], '| `bad-scroll-row-walk-1-end` | back "Back button + Back Back + Back" at 30, 147, 70, 187 / forward "heading level 1 Tags in a sideways scroll" at 94, 153, 326, 181 |')
        self.assertEqual(verdicts("chromium", ROW, *alone), [[], [], []])
        [row, start, places, end, unresolved] = alone[0]
        changed = [
            [row.replace("/ Organic ", ""), start, places.replace("192, 391, 268, 423 / ", ""), end, unresolved], [row.replace("Organic", "Vegan"), start, places, end, unresolved],
            [row, start, places, end.replace("70, 187", "70, 188"), unresolved], [row, start, places, end.replace("326, 181", "326, 182"), unresolved],
            [row, start, places, end.replace("Back button", "Close button"), unresolved], [row, start, places, end.replace("Tags in", "Tags at"), unresolved],
            [row, start, places.replace("22, 139, 342, 779", "253, 391, 326, 423"), end, unresolved],
            # A stop where the walk's start was.
            [row, start, places.replace("110, 391, 186, 423", "30, 147, 70, 187"), end, unresolved],
            [row.replace(" / end of group", ""), start, places.replace(" / 22, 139, 342, 779", ""), end, unresolved],
            [row, start, places, end, unresolved.replace("none", 'after stop 3: "" at 38, 271, 327, 319')], [row, start, places, unresolved],
            [row.replace(self.SAYS, "x"), start, places, end, unresolved], said(recorded("chromium", ROW, 1, TRIAL), "incomplete: x"),
        ]
        for n, found in enumerate(verdicts("chromium", ROW, *changed)):
            with self.subTest(n):
                self.assertTrue(found)
        # Right in WebKit as it was read; and there that reason would be untrue.
        rows = recorded("webkit", ROW, 1, TRIAL)
        right, untrue = verdicts("webkit", ROW, rows, [rows[0].replace("in its place)", f"in its place; {self.SAYS})"), *rows[1:]])
        self.assertEqual(right, [])
        self.assertEqual(len(untrue), 1, untrue)
        # The table and its presses, in both, as they were read.
        with open(TRIAL) as f:
            text = f.read()
        for browser in ("chromium", "webkit"):
            self.assertEqual(verdicts(browser, TABLE, recorded(browser, TABLE, 1, TRIAL)), [[]])
            presses = [line for line in text.split(f"\n## {browser}\n")[1].split("\n## ")[0].splitlines() if line.startswith(f"| `{TABLE}-press")]
            self.assertEqual(len(presses), 2)
            self.assertEqual(node(f"console.log(JSON.stringify(w.pressProblems({json.dumps(presses)})));"), [])


# The recording of 2026-12-28, 13:58, in which one walk of 18 was judged wrong.
AGAIN = FAILED.replace("2026-12-25-fail", "2026-12-28-fail")


@unittest.skipUnless(NODE, "needs node")
class TheLastTabSaidAgain(unittest.TestCase):
    """good-navigation-by-width in Chromium on 2026-12-28: one more move after
    the last tab read "Profile tab, group, 3 of 3" at the same place, and the
    end witness read the tab before it and the last tab. Each case here is
    collected (collectWalk), judged (judgeExample), and written as rows that are
    judged again (judgeTranscript): one verdict, for one reason."""
    HOME, SEARCH, PROFILE = "Home selected tab, 1 of 3", "Search tab, 2 of 3", "Profile tab, 3 of 3"
    GROUP = "Profile tab, group, 3 of 3"
    AT = "230, 383, 326, 463"
    BEFORE = "134, 383, 230, 463"
    PAGE = "22, 139, 342, 779"
    SAYS = f'then the last tab said again as "{GROUP}", recorded, not judged'
    WHOLE = f"the whole screen, every stop in its place; {SAYS}"

    # A walk from what is read on each move: its `stops` at their `positions`,
    # nothing new on the move before each stop whose number is in `lost`, two
    # such moves at the end, then the end witness, `back` and `forward`, each
    # [phrase, position, help]. `later` are more unresolved reads; the move after
    # `stopsAt` of them stops the walk; `pageEnd` is the page after it.
    PLAY = '''
const { Stopped } = await import(SESSION);
const wholeOf = (slug) => [...k.screenStops(slug), k.EXAMPLE_HEADING, ...k.EXPECTED_STOPS[slug]];
const play = async ({ slug = 'good-navigation-by-width', browser = 'chromium', stops, positions, back, forward, lost = [], later = [], stopsAt = 99, pageEnd = '' }) => {
  const start = { phrase: 'Back Back button', position: '30, 147, 70, 187', title: k.EXAMPLE_SCREENS[slug][0] };
  const read = ([phrase, position, hint = null]) => ({ phrase, position, hint });
  const reads = [...stops.flatMap((phrase, i) => [...(lost.includes(i) ? [['', positions[i - 1]]] : []), [phrase, positions[i]]]),
    ['', positions.at(-1)], ['', positions.at(-1)], back, forward].map(read);
  let n = 0; let moves = 0;
  const move = async () => { moves += 1; if (moves > stopsAt) throw new Stopped('reading the page failed'); };
  const got = await k.collectWalk({ next: move, previous: move, capture: async () => reads[n++], start });
  const walk = { ...got, unresolved: [...got.unresolved, ...later], page: k.EXPECTED_PAGES[slug], pageEnd: k.EXPECTED_PAGES[slug] + pageEnd };
  const { verdict, reason } = k.judgeExample(slug, walk, browser);
  const rows = [k.transcriptRow(slug, 1, walk.stops, verdict, reason), k.pageRow(slug, 1, walk.page), k.pageRow(slug, 1, walk.pageEnd, 'page-end'), k.startRow(slug, 1, walk.start),
    k.positionsRow(slug, 1, walk.positions), k.endRow(slug, 1, walk.witness, walk.cut), k.unresolvedRow(slug, 1, walk.unresolved)];
  const problems = k.judgeTranscript([`## ${browser}`, ...rows].join('\\n')).filter((p) => p.startsWith(`${browser} ${slug}: `) && !p.endsWith('no press'));
  const again = problems.length === 0 ? 'complete' : problems.map((p) => /recorded \\w+ and judges (\\w+)$/.exec(p)?.[1]).find(Boolean);
  return { verdict, reason, rows, problems, again, reachedEnd: walk.reachedEnd, problem: walk.problem };
};
'''.replace("SESSION", json.dumps(os.path.join(VO, "v06_vo_session.js")))

    def play(self, *walks):
        out = node_walk(self.PLAY + f"for (const walk of {json.dumps(walks)}) out.push(await play(walk));", [("", "")])
        for walk, got in zip(walks, out):
            # The rows alone are judged as the walk was.
            self.assertEqual(got["again"], got["verdict"], (walk, got))
            self.assertFalse([p for p in got["problems"] if "reason" in p or "malformed" in p], got)
        return out

    def walk(self, browser="chromium", **changes):
        """The walk of `browser` as it was recorded, with `changes`."""
        rows = recorded(browser, BAR, 1, AGAIN)
        self.assertEqual(len(rows), 7)
        side = r'"(.*)" at ([-\d, ]+\d)'
        end = re.search(f"back {side} / forward {side} \\|$", rows[5]).groups()
        return {"browser": browser, "stops": re.match(r"\| `[^`]+` \| (.*) \((?:wrong|complete): ", rows[0]).group(1).split(" / "),
                "positions": rows[4].split(" | ")[1][:-2].split(" / "), "back": end[:2], "forward": end[2:], **changes}

    def expect(self, verdict, said, **cases):
        """Each of `cases`, the changes to the recorded walk, has `verdict`, and its reason tells of the last tab said again or not (`said`)."""
        cases = {what.replace("_", " "): changes for what, changes in cases.items()}
        for (what, changes), got in zip(cases.items(), self.play(*(self.walk(**c) for c in cases.values()))):
            with self.subTest(what):
                self.assertNotEqual(self.walk(**changes), self.walk(), "the case changes nothing")
                self.assertEqual((got["verdict"], "said again" in got["reason"]), (verdict, said), got)

    def test_the_recorded_walk_is_complete_and_its_reason_says_so(self):
        walk = self.walk()
        self.assertEqual(walk["stops"][-3:], [self.SEARCH, self.PROFILE, self.GROUP])
        self.assertEqual(walk["positions"][-3:], [self.BEFORE, self.AT, self.AT])
        self.assertEqual((walk["back"], walk["forward"]), ((self.SEARCH, self.BEFORE), (self.PROFILE, self.AT)))
        [got] = self.play(walk)
        self.assertEqual((got["verdict"], got["reason"]), ("complete", self.WHOLE))
        self.assertEqual((got["reachedEnd"], got["problem"], got["problems"]), (True, None, []))
        # The rows are the recorded ones, the stop among them; only the verdict is another.
        rows = recorded("chromium", BAR, 1, AGAIN)
        self.assertEqual(got["rows"][1:], [rows[1], rows[2], rows[3], rows[4], rows[5], rows[6]])
        self.assertEqual(got["rows"][0], re.sub(r" \(wrong: .*\) \|$", f" (complete: {self.WHOLE}) |", rows[0]))
        # And as they were written that day.
        self.assertEqual(judged_rows(rows, slug=BAR), [[f"chromium {BAR}: the last walk, 1, was recorded wrong and judges complete"]])

    def test_the_move_forward_may_read_it_in_either_wording(self):
        for forward in (self.PROFILE, self.GROUP):
            [got] = self.play(self.walk(forward=(forward, self.AT)))
            self.assertEqual((got["verdict"], got["reason"]), ("complete", self.WHOLE))

    def test_webkit_too(self):
        plain = self.walk("webkit")
        at = plain["positions"][-1]
        self.assertEqual(plain["stops"][-1], self.PROFILE)
        before, after, off = self.play(plain, {**plain, "stops": [*plain["stops"], self.GROUP], "positions": [*plain["positions"], at]},
                                       {**plain, "stops": [*plain["stops"], self.GROUP], "positions": [*plain["positions"], self.AT]})
        self.assertEqual((before["verdict"], before["reason"]), ("complete", "the whole screen, every stop in its place"))
        self.assertEqual((after["verdict"], after["reason"]), ("complete", self.WHOLE))
        self.assertEqual(off["verdict"], "wrong")

    # Condition 1: the example's last expected stop is a tab, read just before.
    def test_only_straight_after_the_last_tab(self):
        walk = self.walk()
        stops, at = walk["stops"], walk["positions"]
        put = lambda i, words, where: {"stops": [*stops[:i], words, *stops[i:-1]], "positions": [*at[:i], where, *at[i:-1]]}
        self.expect(
            "wrong", False,
            without_the_plain_stop={"stops": [*stops[:-2], self.GROUP], "positions": at[:-1]},
            in_place_of_it_with_the_wording_forward={"stops": [*stops[:-2], self.GROUP], "positions": at[:-1], "forward": (self.GROUP, self.AT)},
            before_the_plain_stop={"stops": [*stops[:-2], self.GROUP, self.PROFILE], "back": (self.GROUP, self.AT)},
            after_the_last_tab_was_lost={"stops": [*stops[:-2], "", self.GROUP]},
            after_the_first_tab=put(5, "Home selected tab, group, 1 of 3", at[4]),
            after_the_second_tab=put(6, "Search tab, group, 2 of 3", at[5]),
            after_the_second_tab_the_last_never_read={"stops": [*stops[:-2], "Search tab, group, 2 of 3"], "positions": [*at[:-2], at[5]],
                                                      "back": (self.HOME, at[4]), "forward": (self.SEARCH, at[5])},
            the_same_with_a_read_lost_where_the_last_may_have_been={"stops": [*stops[:-2], "Search tab, group, 2 of 3"], "positions": [*at[:-2], at[5]], "lost": [6],
                                                                    "back": (self.HOME, at[4]), "forward": (self.SEARCH, at[5])},
            the_last_ones_words_in_the_middle=put(5, self.GROUP, at[4]),
        )

    def test_not_on_an_example_whose_last_stop_is_no_tab(self):
        [lists] = node_walk("const wholeOf = (slug) => [...k.screenStops(slug), k.EXAMPLE_HEADING, ...k.EXPECTED_STOPS[slug]];"
                            "out.push(Object.fromEntries(Object.keys(k.EXPECTED_STOPS).map((slug) => [slug, wholeOf(slug)])));", [("", "")])
        walks = []
        for slug, stops in lists.items():
            if slug == BAR:
                continue
            at = [f"10, {100 + 20 * i}, 300, {118 + 20 * i}" for i in range(len(stops) + 2)]
            # The stop said again with ", group" after it, or the bar's words at its place; and a whole tab more, said again.
            for words in (f"{stops[-1]}, group", self.GROUP):
                walks.append({"slug": slug, "stops": [*stops, words], "positions": [*at[:len(stops)], at[len(stops) - 1]],
                              "back": (stops[-2], at[len(stops) - 2]), "forward": (stops[-1], at[len(stops) - 1])})
            walks.append({"slug": slug, "stops": [*stops, self.PROFILE, self.GROUP], "positions": [*at[:len(stops) + 1], at[len(stops)]],
                          "back": (stops[-1], at[len(stops) - 1]), "forward": (self.PROFILE, at[len(stops)])})
        for walk, got in zip(walks, self.play(*walks)):
            with self.subTest(walk["slug"], last=walk["stops"][-2:]):
                self.assertEqual((got["verdict"], "said again" in got["reason"]), ("wrong", False), got)

    # Condition 2: that wording, and no other.
    def test_no_other_wording(self):
        stops = self.walk()["stops"]
        words = ["Search tab, group, 2 of 3", "Search tab, group, 3 of 3", "Profile tab, group, 2 of 3", "Profile tab, group, 3 of 4", "Profile selected tab, group, 3 of 3",
                 "Profile tab, 3 of 3, group", "Profile tab, group", "Profile tab group, 3 of 3", "Profile tab,group, 3 of 3", "Profile tab, Group, 3 of 3", "Profile tab, group, group, 3 of 3",
                 "Profile tab, list, 3 of 3", "Profile, group, 3 of 3", "tab, group, 3 of 3", "group", "end of list", f"{self.GROUP}.", f"{self.GROUP} button", f"dialog {self.GROUP}",
                 f"{self.GROUP}\ndialog", f"dialog\n{self.GROUP}", f"{self.GROUP}\n{self.SEARCH}"]
        for heard_, got in zip(words, self.play(*(self.walk(stops=[*stops[:-1], w]) for w in words))):
            with self.subTest(heard_):
                self.assertEqual((got["verdict"], self.SAYS in got["reason"]), ("wrong", False), got)

    # Condition 3: the same recorded bounds, and real ones.
    def test_only_at_the_last_tabs_own_place(self):
        at, none = self.walk()["positions"], "0, 0, 0, 0"
        self.expect(
            "wrong", False,
            another_place={"positions": [*at[:-1], "230, 383, 326, 464"]},
            another_place_and_the_move_forward_there={"positions": [*at[:-1], "230, 383, 326, 464"], "forward": (self.PROFILE, "230, 383, 326, 464")},
            the_place_of_the_tab_before={"positions": [*at[:-1], self.BEFORE]},
            the_pages_own_place={"positions": [*at[:-1], self.PAGE]},
            # What VoiceOver's cursor had in another program that day.
            no_place_at_all={"positions": [*at[:-2], none, none], "forward": (self.PROFILE, none)},
            a_place_with_no_width={"positions": [*at[:-2], "230, 383, 230, 463", "230, 383, 230, 463"], "forward": (self.PROFILE, "230, 383, 230, 463")},
            a_place_with_no_height={"positions": [*at[:-2], "230, 383, 326, 383", "230, 383, 326, 383"], "forward": (self.PROFILE, "230, 383, 326, 383")},
        )

    # Condition 4: the end witness.
    def test_the_move_back_must_read_the_tab_before_the_last_in_its_place(self):
        help_ = "You are currently on a {}, inside of web content."
        self.expect(
            "wrong", False,
            another_stop={"back": (self.HOME, self.BEFORE)},
            other_words={"back": ("dialog", self.BEFORE)},
            the_last_tab_in_its_place={"back": (self.PROFILE, self.BEFORE)},
            the_last_tab_where_it_is={"back": (self.PROFILE, self.AT)},
            its_words_where_the_last_tab_is={"back": (self.SEARCH, self.AT)},
            its_words_at_another_place={"back": (self.SEARCH, "134, 383, 230, 464")},
            its_words_at_an_earlier_place={"back": (self.SEARCH, "38, 383, 134, 463")},
            its_group_wording={"back": ("Search tab, group, 2 of 3", self.BEFORE)},
            nothing_where_the_last_tab_is={"back": ("", self.AT)},
            help_at_another_place={"back": ("", "38, 383, 134, 463", help_.format("tab"))},
            the_walks_start={"back": ("Back button", "30, 147, 70, 187"), "forward": ("heading level 1 Navigation chosen by width", "94, 153, 326, 181")},
        )

    def test_the_move_forward_must_read_the_last_tab_in_its_place(self):
        self.expect(
            "wrong", False,
            another_place={"forward": (self.PROFILE, "230, 383, 326, 464")},
            its_group_wording_at_another_place={"forward": (self.GROUP, "230, 383, 326, 464")},
            another_stop={"forward": (self.HOME, self.AT)},
            other_words={"forward": ("dialog", self.AT)},
            another_wording={"forward": ("Profile selected tab, group, 3 of 3", self.AT)},
            end_of_group={"forward": ("end of group", self.PAGE)},
            nothing_at_another_place={"forward": ("", self.BEFORE)},
        )

    def test_a_side_on_which_no_words_were_heard_leaves_it_incomplete(self):
        tab, text = ("You are currently on a %s, inside of web content." % w for w in ("tab", "selectable text"))
        cases = [{"back": ("", self.BEFORE)}, {"back": ("", self.BEFORE, tab)}, {"back": ("", self.BEFORE, text)}, {"forward": ("", self.AT)}, {"forward": ("", self.AT, tab)},
                 {"back": ("", self.BEFORE), "forward": ("", self.AT)}]
        for changes, got in zip(cases, self.play(*(self.walk(**c) for c in cases))):
            with self.subTest(changes):
                self.assertEqual((got["verdict"], got["reason"]),
                                 ("incomplete", f"the whole screen, every stop in its place, but the end witness did not hear a stop's words in its place; {self.SAYS}"))

    def test_not_without_an_end_witness(self):
        # Stopped by a call on each move after it.
        for got in self.play(*(self.walk(stopsAt=n) for n in (8, 9, 10, 11))):
            self.assertEqual(got["verdict"], "wrong", got)
        [got] = self.play(self.walk())
        rows = got["rows"]
        right, *wrong = judged_rows(rows, [*rows[:5], rows[6]], [*rows[:4], *rows[5:]], slug=BAR)
        self.assertEqual(right, [])
        for found in wrong:
            self.assertIn(f"chromium {BAR}: the last walk, 1, was recorded complete and judges wrong", found)

    # Condition 5: no lost read after it. One before it is a lost capture.
    def test_a_lost_read(self):
        after = lambda n, where: {"later": [{"after": n, "phrase": "", "position": where}]}
        self.expect("wrong", False, after_it=after(8, self.AT))
        self.expect("incomplete", True, between_the_last_tab_and_it={"lost": [7]}, in_the_middle={"lost": [4]})

    def test_a_stop_lost_as_well_is_incomplete_and_other_words_there_are_wrong(self):
        stops = self.walk()["stops"]
        gone = lambda i: [*stops[:i], "", *stops[i + 1:]]
        self.expect("incomplete", True, the_first={"stops": gone(0)}, one_in_the_middle={"stops": gone(4)}, the_tab_before_the_last={"stops": gone(5)},
                    that_one_twice={"stops": gone(5), "back": ("", self.BEFORE)})
        self.expect("wrong", False, the_tab_before_the_last={"stops": gone(5), "back": ("dialog", self.BEFORE)}, at_another_place={"stops": gone(5), "back": (self.SEARCH, self.PAGE)})

    def test_what_is_written_of_it_says_that_a_lost_capture_or_a_notification_leaves_it_incomplete(self):
        # So the judge does: the two tests above, and here a notification as a phrase of its own.
        stops = self.walk()["stops"]
        self.expect("incomplete", True, with_the_words={"stops": [*stops[:-1], f"{self.GROUP}\nClaude, Quincy plum"]}, at_an_earlier_stop={"stops": [stops[0], f"{stops[1]}\nClaude, Quincy plum", *stops[2:]]})
        # The probe's account of the change, and the method in each transcript that is made.
        with open(os.path.join(os.path.dirname(AGAIN), "README.md")) as f:
            readme = " ".join(f.read().split("What changed in the judge (`tabAgain`)")[1].split("\n  - ")[0].split())
        row = recorded("chromium", BAR, 1, AGAIN)[0]
        method = generate("V06", [f"V06VO chromium {row[3:].replace('` |', ' |', 1)[:-2]}"], returncode=1, failed=[BAR])[0].split("(docs/evidence/probes/v06). Anything else there ")[1].split(". ")[0]
        self.assertNotIn("Anything else there is wrong", readme)
        for text in (readme, method):
            self.assertRegex(text, r"\blost\b.*\bnotification\b.*\bincomplete\b")

    def test_what_is_written_of_it_says_what_may_come_with_it(self):
        # Help may follow the words on their own move, and no other words may come there; on a later move nothing may. The tests below have the judge do so.
        row = recorded("chromium", BAR, 1, AGAIN)[0]
        method = generate("V06", [f"V06VO chromium {row[3:].replace('` |', ' |', 1)[:-2]}"], returncode=1, failed=[BAR])[0]
        with open(os.path.join(os.path.dirname(VO), "..", "docs", "specs", "V06-reflow-adaptive-layout.md")) as f:
            spec = f.read()
        for text in (method, spec):
            self.assertRegex(text, r"heard once, with no other words on its move\b[^.:;]*\bVoiceOver's help may follow it there\b[^.:;]*\bnothing new on the moves after it")

    # Condition 6: nothing after it.
    def test_nothing_may_follow_it(self):
        walk = self.walk()
        more = lambda words, where, back=(self.GROUP, self.AT): {"stops": [*walk["stops"], words], "positions": [*walk["positions"], where], "back": back, "forward": (words, where)}
        first = {"stops": [*walk["stops"][:-1], "end of group", self.GROUP]}
        self.expect(
            "wrong", False,
            end_of_group=more("end of group", self.PAGE),
            end_of_group_the_plain_tab_read_back=more("end of group", self.PAGE, (self.PROFILE, self.AT)),
            end_of_group_at_its_own_place=more("end of group", self.AT, (self.SEARCH, self.BEFORE)),
            end_of_group_before_it={**first, "positions": [*walk["positions"][:-1], self.PAGE, self.AT], "back": ("end of group", self.PAGE), "forward": (self.GROUP, self.AT)},
            end_of_group_before_it_at_its_place={**first, "positions": [*walk["positions"], self.AT]},
            twice=more(self.GROUP, self.PAGE),
            the_plain_tab_again=more(self.PROFILE, self.AT, (self.SEARCH, self.BEFORE)),
            a_lost_stop=more("", self.PAGE),
            another_stop=more("dialog", self.PAGE),
        )
        # Twice at one place, as no walk is collected: from the rows alone.
        [got] = self.play(walk)
        row, places = got["rows"][0].replace(f"/ {self.GROUP} (", f"/ {self.GROUP} / {self.GROUP} ("), got["rows"][4][:-2] + f" / {self.AT} |"
        self.assertEqual((row.count(f"/ {self.GROUP}"), places.count(self.AT)), (2, 3))
        [found] = judged_rows([row, *got["rows"][1:4], places, *got["rows"][5:]], slug=BAR)
        self.assertIn(f"chromium {BAR}: the last walk, 1, was recorded complete and judges wrong", found)

    def test_a_wrong_walk_stays_wrong(self):
        stops, at = self.walk()["stops"], self.walk()["positions"]
        said = lambda i, words: {"stops": [*stops[:i], words, *stops[i + 1:]]}
        self.expect(
            "wrong", True,
            another_title=said(0, "heading level 1 Tags that wrap"), home_not_selected=said(4, "Home tab, 1 of 3"), search_selected={**said(5, "Search selected tab, 2 of 3"), "back": ("Search selected tab, 2 of 3", self.BEFORE)},
            a_stop_missing={"stops": [*stops[:4], *stops[5:]], "positions": [*at[:4], *at[5:]]}, a_stop_more={"stops": [*stops[:4], "dialog", *stops[4:]], "positions": [*at[:4], self.PAGE, *at[4:]]},
        )
        self.expect("wrong", False, another_page_after_it={"pageEnd": "\n- group"})

    def test_of_every_wording_at_every_place_one_is_let_pass(self):
        # On each example, in each browser: after each stop, at its place, each
        # tab's words with ", group"; and each stop's own, so made. The end
        # witness reads what it would if the cursor had not left that stop.
        out = node_walk(self.PLAY + '''
const passed = []; let made = 0; const others = new Set();
for (const slug of Object.keys(k.EXPECTED_STOPS)) for (const browser of k.BROWSERS) {
  const all = wholeOf(slug); const at = all.map((_, i) => `10, ${100 + 20 * i}, 300, ${118 + 20 * i}`); const last = all.length - 1;
  for (let i = 0; i <= last; i += 1) {
    const own = [`${all[i]}, group`, all[i].replace(' tab,', ' tab, group,'), all[i].replace(' tab,', ' selected tab, group,'), all[i].replace(' selected tab,', ' tab, group,')];
    const tabs = ['Home', 'Search', 'Profile'].flatMap((name, t) => ['', ' selected'].map((s) => `${name}${s} tab, group, ${t + 1} of 3`));
    for (const words of new Set([...own, ...tabs])) {
      if (words === all[i]) continue;
      const got = await play({ slug, browser, stops: [...all.slice(0, i + 1), words, ...all.slice(i + 1)], positions: [...at.slice(0, i + 1), at[i], ...at.slice(i + 1)], back: [all[last - 1], at[last - 1]], forward: [all[last], at[last]] });
      made += 1;
      if (got.verdict !== got.again) throw new Error(JSON.stringify(got));
      if (got.verdict === 'wrong') continue;
      passed.push([browser, slug, i === last, words, got.verdict]);
    }
  }
}
out.push([made, passed]);''', [("", "")])
        [[made, passed]] = out
        self.assertGreater(made, 900)
        self.assertEqual(sorted(passed), [[browser, BAR, True, self.GROUP, "complete"] for browser in ("chromium", "webkit")])

    def test_the_reason_and_the_rows_must_agree(self):
        [got], [plain] = self.play(self.walk()), self.play(self.walk("chromium", stops=self.walk()["stops"][:-1], positions=self.walk()["positions"][:-1]))
        self.assertEqual((plain["verdict"], plain["reason"]), ("complete", "the whole screen, every stop in its place"))
        told = lambda rows, reason: [re.sub(r" \(complete: .*\) \|$", lambda _: f" (complete: {reason}) |", rows[0]), *rows[1:]]
        differ = f"chromium {BAR}: walk 1's reason and its rows do not agree on whether the last tab was said again"
        self.assertEqual(
            judged_rows(told(got["rows"], "the whole screen, every stop in its place"), told(got["rows"], self.WHOLE.replace("Profile", "Search")), told(plain["rows"], self.WHOLE), slug=BAR),
            [[differ]] * 3)

    def test_the_whole_recording_judged_again(self):
        with open(AGAIN) as f:
            text = f.read().split("\n## Retried\n")[0]
        self.assertEqual((text.count("(complete: "), text.count("(wrong: ")), (17, 1))
        text = re.sub(r"(?m)^Result: FAIL \(1 failed; 17 passed \(17\.7m\)\)$", "Result: PASS (18 passed (17.7m))", text)
        as_it_was, again = node_walk(f"for (const text of {json.dumps([text, re.sub(r'[(]wrong: .*[)] [|]', lambda _: f'(complete: {self.WHOLE}) |', text)])}) out.push(k.judgeTranscript(text));", [("", "")])
        self.assertEqual(as_it_was, [f"chromium {BAR}: the last walk, 1, was recorded wrong and judges complete"])
        self.assertEqual(again, [])

    # The walk with its waits, on the made-up VoiceOver.
    def test_a_voiceover_that_says_the_last_tab_again(self):
        base, tab = {"slug": BAR, "noGroup": True, "loop": True}, EveryCommandWaitsForVoiceOver.TAB
        said = [[20, self.GROUP]]
        for more in ({"past": [said]}, {"past": [said], "browser": "webkit"}, {"past": [said], "noHelp": True}, {"past": [[[20, self.GROUP], [2000, tab]]]},
                     # Its help in one phrase with it, as at any stop.
                     {"past": [[[20, f"{self.GROUP}. {tab}"]]]}, {"past": [[[20, self.GROUP], [2000, f"{self.GROUP}. {tab}"]]]},
                     {"past": [said], "again": {self.PROFILE: said}}):
            [got] = heard({**base, **more})
            with self.subTest(more):
                self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"], got["loop"]["reason"]), (None, "complete", 1, self.WHOLE))
                self.assertEqual(got["walk"]["stops"][-2:], [self.PROFILE, self.GROUP])
                self.assertEqual(got["walk"]["positions"][-2], got["walk"]["positions"][-1])
                self.assertEqual(got["walk"]["witness"]["back"]["phrase"], self.SEARCH)
                self.assertIn(f"/ {self.PROFILE} / {self.GROUP} (complete: {self.WHOLE}) |", got["row"])
                self.assertLess(got["ms"], got["most"] + 500 * got["texts"])

    def test_a_voiceover_that_says_more_or_loses_something(self):
        base, said, note = {"slug": BAR, "noGroup": True, "loop": True}, [[20, self.GROUP]], EveryCommandWaitsForVoiceOver.NOTES["whole"]
        for more, ends in (
            ({"past": [[[20, self.GROUP], [1000, "dialog"]]]}, ("wrong", 1)), ({"past": [said, [[20, "dialog"]]]}, ("wrong", 1)), ({"past": [said, [[20, "end of group"]]]}, ("wrong", 1)),
            ({"past": [said, [[20, self.PROFILE]]]}, ("wrong", 1)), ({"past": [[[20, "Search tab, group, 2 of 3"]]]}, ("wrong", 1)), ({"past": [said], "backs": {self.SEARCH: [[20, "dialog"]]}}, ("wrong", 1)),
            ({"past": [said], "without": [self.SEARCH]}, ("wrong", 1)), ({"past": [said], "noGroup": False}, ("wrong", 1)), ({"past": [said], "slug": "bad-extended-rail"}, ("wrong", 1)),
            # Made again: a move on which nothing was heard before it, no words on the move back, a notification with it or after it.
            ({"past": [None, said]}, ("complete", 2)), ({"past": [said], "backs": {self.SEARCH: [[20, ""]]}, "loop": False}, ("incomplete", 1)),
            ({"past": [[[20, self.GROUP], [1000, note]]]}, ("complete", 2)), ({"past": [said, [[20, note]]]}, ("complete", 2)),
        ):
            [got] = heard({**base, **more})
            with self.subTest(more):
                self.assertEqual((got["error"], got["judged"]["verdict"], len(got["tries"])), (None, *ends), got["judged"])
        # A stop that is lost every time never passes.
        [got] = heard({**base, "past": [None, said, None, None] * 3})
        self.assertEqual((got["loop"]["verdict"], got["loop"]["walks"]), ("incomplete", 3), got["loop"])

    def test_heard_again_on_a_later_move_it_is_a_stop_of_its_own(self):
        base, tab = {"slug": BAR, "noGroup": True, "loop": True}, EveryCommandWaitsForVoiceOver.TAB
        said, helped = [[20, self.GROUP]], [[20, self.GROUP], [2000, tab]]
        joined = f"{self.GROUP}. {tab}"
        for past in (
            # Help, or an empty phrase, between the two.
            [helped, said], [helped, helped], [said, [[20, ""], [600, self.GROUP]]], [[[20, joined]], said], [helped, [[20, joined]]], [helped, [[20, ""], [600, joined]]],
            # After a silent move, and three times.
            [helped, None, said], [said, None, [[20, ""], [600, self.GROUP]]], [helped, helped, helped],
            # Joined to help, the words that stand cannot be told from the words said again.
            [said, [[20, joined]]], [[[20, joined]], [[20, f"{self.GROUP}. You are currently on a tab."]]],
        ):
            [got] = heard({**base, "past": past})
            with self.subTest(past):
                self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "wrong", 1), got["loop"])
                # Each time it was heard is in the rows, at that place, as its words and no other's.
                times = 3 if past == [helped] * 3 else 2
                self.assertEqual(got["walk"]["stops"][-times - 1:], [self.PROFILE, *[self.GROUP] * times])
                self.assertEqual(len(set(got["walk"]["positions"][-times - 1:])), 1)
                self.assertIn(f"/ {self.PROFILE}{f' / {self.GROUP}' * times} (wrong: ", got["row"])
                self.assertNotIn("said again as", got["row"])

    def test_heard_twice_on_one_move_with_the_plain_words_after_it_or_on_the_move_back_it_is_not_let_pass(self):
        base, tab = {"slug": BAR, "noGroup": True, "loop": True}, EveryCommandWaitsForVoiceOver.TAB
        helped = [[20, self.GROUP], [2000, tab]]
        first, other = f"{self.GROUP}. {tab}", f"{self.GROUP}. You are currently on a tab."
        for more, shown in (
            ({"past": [[[20, self.GROUP], [600, ""], [900, self.GROUP]]]}, f"/ {self.GROUP} + {self.GROUP} (wrong: "),
            ({"past": [[[20, self.GROUP], [600, ""], [900, f"{self.GROUP}. {tab}"]]]}, f"/ {self.GROUP} + {self.GROUP} (wrong: "),
            # Each time with help: other help after them, or help before them, is no help that joined the words that stood.
            # (The wait ends with the first help and one more read, so what is to be heard after it comes soon.)
            ({"past": [[[20, first], [200, other]]]}, f"/ {self.GROUP} + {self.GROUP} (wrong: "),
            ({"past": [[[20, other], [200, first]]]}, f"/ {self.GROUP} + {self.GROUP} (wrong: "),
            ({"past": [[[20, self.GROUP], [1000, first], [1120, other]]]}, f"/ {self.GROUP} + {self.GROUP} (wrong: "),
            ({"past": [[[20, self.GROUP], [2000, f"{tab} {self.GROUP}"]]]}, f"/ {self.GROUP} + {self.GROUP} (wrong: "),
            ({"past": [[[20, f"{tab} {self.GROUP}"], [2000, first]]]}, f"/ {self.GROUP} + {self.GROUP} (wrong: "),
            ({"past": [helped], "again": {self.PROFILE: [[20, first], [200, other]]}}, f'forward "{self.GROUP} + {self.GROUP}"'),
            # The tab's plain words after them, on the same move: they did not come late.
            ({"past": [[[20, self.GROUP], [900, self.PROFILE]]]}, f"/ {self.GROUP} + [the stop before:] {self.PROFILE} (wrong: "),
            ({"past": [helped], "backs": {self.SEARCH: [[20, self.GROUP], [900, self.SEARCH]]}}, f'back "{self.GROUP} + {self.SEARCH}"'),
            ({"past": [helped], "again": {self.PROFILE: [[20, self.GROUP], [600, ""], [900, self.GROUP]]}}, f'forward "{self.GROUP} + {self.GROUP}"'),
        ):
            [got] = heard({**base, **more})
            with self.subTest(more):
                self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "wrong", 1), got["loop"])
                self.assertIn(shown, got["text"])

    def test_with_the_words_of_the_stop_before_it_on_its_move_it_is_not_let_pass(self):
        # Anywhere else such words are taken as come late; no recording has them with these.
        base, tab = {"slug": BAR, "noGroup": True, "loop": True}, EveryCommandWaitsForVoiceOver.TAB
        helped = [[20, self.GROUP], [2000, tab]]
        for more, shown in (
            ({"past": [[[20, self.PROFILE], [900, self.GROUP]]]}, f"/ [the stop before:] {self.PROFILE} + {self.GROUP} (wrong: "),
            ({"past": [[[20, self.PROFILE], [900, self.GROUP], [2600, tab]]], "browser": "webkit"}, f"/ [the stop before:] {self.PROFILE} + {self.GROUP} (wrong: "),
            ({"past": [helped], "again": {self.PROFILE: [[20, self.SEARCH], [900, self.GROUP]]}}, f'forward "[the stop before:] {self.SEARCH} + {self.GROUP}"'),
        ):
            [got] = heard({**base, **more})
            with self.subTest(more):
                self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "wrong", 1), got["loop"])
                self.assertIn(shown, got["text"])
        # The plain words late on the move forward are the walk's end, as before.
        [plain] = heard({**base, "past": [helped], "again": {self.PROFILE: [[20, self.SEARCH], [900, self.PROFILE]]}})
        self.assertEqual((plain["loop"]["verdict"], plain["loop"]["walks"]), ("complete", 1), plain["loop"])

    def test_only_moves_on_which_nothing_new_is_heard_may_come_after_it(self):
        base, tab = {"slug": BAR, "noGroup": True, "loop": True}, EveryCommandWaitsForVoiceOver.TAB
        said, helped = [[20, self.GROUP]], [[20, self.GROUP], [2000, tab]]
        told = "You are currently in a group. To open the notifications menu, press Control-Option-N."
        # The phrase still stands, its words or its help, as on the two moves of the recording; an empty phrase is not said either.
        for past in ([said, None, None], [said, said, said], [helped, None, None], [helped, [[20, tab]]], [said, [[20, ""]]], [helped, [[20, ""]], [[20, ""]]]):
            [got] = heard({**base, "past": past})
            with self.subTest(past):
                self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"], got["loop"]["reason"]), (None, "complete", 1, self.WHOLE))
                self.assertEqual(got["walk"]["unresolved"], [])
        # Help alone may be that of the words said again and not heard: a lost read.
        for past in ([said, [[20, tab]]], [helped, [[20, ""], [600, tab]]], [helped, None, [[20, ""], [600, tab]]], [helped, [[20, "You are currently on a tab."]]],
                     # Beside help that tells of a notification too.
                     [said, [[20, tab], [600, told]]], [said, [[20, told], [600, tab]]]):
            [got] = heard({**base, "past": past})
            with self.subTest(past):
                self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "wrong", 1), got["loop"])
                self.assertEqual([(u["after"], u["phrase"]) for u in got["walk"]["unresolved"]], [(8, "")])
        # After any other last stop such help is no words, as before.
        [plain] = heard({**base, "past": [[[20, ""], [600, tab]]]})
        self.assertEqual((plain["loop"]["verdict"], plain["loop"]["walks"], plain["walk"]["unresolved"]), ("complete", 1, []))
        # It is in the rows once, whatever comes after it.
        [more] = heard({**base, "past": [helped, [[20, ""], [600, tab]], [[20, "dialog"]]]})
        self.assertEqual((more["loop"]["verdict"], more["walk"]["stops"][-1], [u["after"] for u in more["walk"]["unresolved"]]), ("wrong", "dialog", [8]))

    def test_a_notification_told_only_by_the_help_after_it_leaves_the_walk_incomplete(self):
        told, whole = "You are currently in a group. To open the notifications menu, press Control-Option-N.", "a notification, its words withheld"
        said, joined = [20, self.GROUP], f"{self.GROUP}. {told}"
        for past, shown in (
            ([[said, [1000, joined]]], f"/ {self.GROUP} + {whole} (incomplete: "), ([[said, [1000, told]]], f"/ {self.GROUP} + {whole} (incomplete: "),
            ([[said], [[20, told]]], f"/ {self.GROUP} + {whole} (incomplete: "), ([[said], [[20, joined]]], f'| after stop 8: "{whole}" at '),
        ):
            [got] = heard({"slug": BAR, "noGroup": True, "past": past})
            with self.subTest(past):
                self.assertEqual((got["error"], got["judged"]["verdict"]), (None, "incomplete"), got["judged"])
                self.assertIn(shown, got["text"])
                self.assertIn(self.SAYS, got["judged"]["reason"])

    def test_joined_to_a_notification_it_is_withheld_and_the_walk_made_again(self):
        # Of such a phrase nothing is kept but the page's own texts and controls, and these words are none: any walk with it is incomplete.
        begun, helped = EveryCommandWaitsForVoiceOver.NOTES["begun"], "You are currently in a group. To open the notifications menu, press Control-Option-N."
        for joined in (f"{self.GROUP} {begun}", f"{self.GROUP}. {helped}"):
            for slug, more in (
                (BAR, {"past": [[[20, joined]]]}), (WRAP, {"past": [[[20, joined]]]}), (WRAP, {"past": [[[20, joined]]], "noGroup": False}),
                (BAR, {"once": {self.HOME: [[20, self.HOME], [1000, joined]]}}), (BAR, {"once": {self.PROFILE: [[20, self.PROFILE], [1000, joined]]}}),
                (WRAP, {"once": {"Organic": [[20, "Organic"], [1000, joined]]}}),
            ):
                [got] = heard({"slug": slug, "noGroup": True, "loop": True, **more})
                with self.subTest(joined, slug=slug, more=more):
                    self.assertEqual((got["error"], got["loop"]["verdict"], got["loop"]["walks"]), (None, "complete", 2), got["tries"][0][0])
                    self.assertNotRegex(got["text"], r"tab, group|(?i:quincy)")
            # On the end witness's move forward, with the words read before it and without.
            for more in ({}, {"past": [[[20, self.GROUP]]]}):
                [got] = heard({"slug": BAR, "noGroup": True, "again": {self.PROFILE: [[20, joined]]}, **more})
                with self.subTest(joined, forward=True, more=more):
                    self.assertEqual((got["error"], got["judged"]["verdict"]), (None, "incomplete"), got["judged"])

    def test_anywhere_else_its_words_are_judged_as_any_other_words(self):
        # Each walk is made with these words, and with others that are nowhere in the judge, alone and joined to help or to a notification: one verdict.
        tab = EveryCommandWaitsForVoiceOver.TAB
        forms = {"alone": "{}", "with its help": "{}. " + tab, "with a notification": "{} Claude, Quincy pl",
                 "with one told by its help": "{}. You are currently in a group. To open the notifications menu, press Control-Option-N."}

        def places(first, middle, last, words, said):
            return {
                "on Back, and late at the first stop": {"starts": [[20, words], [500, "Back button"], [3000, tab]], "exact": {first: [[20, said], [500, first], [3000, tab]]}},
                "before a stop": {"exact": {middle: [[20, said], [1000, middle], [3000, tab]]}}, "after a stop": {"exact": {middle: [[20, middle], [1000, said]]}},
                "for a stop": {"exact": {middle: [[20, said]]}}, "after the last": {"exact": {last: [[20, last], [1000, said]]}}, "for the last": {"exact": {last: [[20, said]]}},
                "one move past the end": {"past": [[[20, said]]]}, "two moves past it": {"past": [None, [[20, said]]]}, "past \"end of group\"": {"past": [[[20, said]]], "noGroup": False},
                "on the move forward again": {"again": {last: [[20, said]]}},
            }

        cases = {}
        for slug, middle, last in ((BAR, self.HOME, self.PROFILE), (WRAP, "Organic", "Low fat")):
            [first] = node_walk(f"out.push(k.screenStops({json.dumps(slug)})[0]);", [("", "")])
            for form, text in forms.items():
                these, others = (places(first, middle, last, words, text.format(words)) for words in (self.GROUP, "Profile tab, crowd, 3 of 3"))
                cases.update({(slug, form, place): [{"slug": slug, "noGroup": True, **walks[place]} for walks in (these, others)] for place in these})
        got = iter(heard(*(walk for pair in cases.values() for walk in pair)))
        differ = {}
        for case in cases:
            pair = [next(got), next(got)]
            self.assertEqual([one["error"] for one in pair], [None, None], case)
            these, others = (one["judged"]["verdict"] for one in pair)
            if these != others:
                differ[case] = (these, others)
        # The rule's own walk, and that walk with a read lost before the words; no other.
        self.assertEqual(differ, {(BAR, form, place): (verdict, "wrong") for form in ("alone", "with its help")
                                  for place, verdict in (("one move past the end", "complete"), ("two moves past it", "incomplete"))})


if __name__ == "__main__":
    unittest.main()
