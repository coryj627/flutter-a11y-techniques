"""I16's web VoiceOver walk and its judge, with no VoiceOver and no browser.

The walk (walk in web_tests/vo/i16_vo_walks.js) is run with node on made-up
speech and readings, under test_vo_listener.py's stand-in clock, through the
attempt log the spec uses (web_tests/vo/vo_attempts.js); the lines it prints,
and those of a passing retry, are fed to tool/voiceover_web.py. Every call it
awaits fails in turn, and a wrong phrase is said at every moment: whatever
was wrong before a failure must fail the run; what was right is incomplete
and rescued by the retry. That the listener itself loses nothing is
test_vo_listener.py's."""
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried  # noqa: E402
from test_vo_listener import STAND_IN  # noqa: E402

WALKS = os.path.join(VO, "i16_vo_walks.js")
TRANSCRIPT = os.path.join(VO, "..", "..", "docs", "evidence", "I16", "voiceover-web.md")
FIRST = os.path.join(VO, "..", "..", "docs", "evidence", "probes", "i16", "web-voiceover-first-recording.md")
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
         "Press Control-Option-Command-Slash to bring up the more content menu.",
         # A list's has two commands (docs/evidence/probes/s08/voiceover-web-round4-fail.log.txt).
         "To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow",
         "You are currently on a list, inside of web content. To move between items in this list, press "
         "Control-Option-Right Arrow or Control-Option-Left Arrow."]
COMMAND = ", press Control-Option-Space."
CLICK = "To click this button" + COMMAND
ZEBRA = "To stroke this zebra" + COMMAND


def row_of(roles, place=None, inside=(), act=(), move=False, click=False):
    """What a hint may say on a row: its roles; its place; what it is inside
    of besides the web content; what it may be told to exit or to interact
    with, besides exiting the web area; "move between items in this list";
    and "click this button"."""
    return {"roles": roles, "place": place, "inside": inside, "act": act, "move": move, "click": click}


# Written by hand from the pages' trees as docs/specs/I16-breadcrumb.md
# (section 1 and 5) has them, and from no code: the walk works its own answer
# out from treeOf.
# All but the title is in the page's scroll view, a group with no name.
BUTTON = ["button", "button, group", "group"]
GOOD = {
    "title": row_of(["heading level 1"]),
    "landmark": row_of(["navigation"], inside=("group",), act=("group", "navigation")),
    "list": row_of(["list"], inside=("group", "navigation"), act=("group", "navigation", "list"), move=True),
    "home": row_of(BUTTON, "1 of 3", ("group", "navigation", "list"), ("group", "navigation", "list"), click=True),
    "garden": row_of(BUTTON, "2 of 3", ("group", "navigation", "list"), ("group", "navigation", "list"), click=True),
    "current": row_of(["selectable list item", "selectable text"], "3 of 3", ("group", "navigation", "list"),
                      ("group", "navigation", "list"), move=True),
    "list-end": row_of(["list"], inside=("group", "navigation"), act=("group", "navigation", "list"), move=True),
    "landmark-end": row_of(["navigation"], inside=("group",), act=("group", "navigation")),
    "text": row_of(["selectable text"], inside=("group",), act=("group",)),
}
MAY_SAY = {
    "good-material": GOOD,
    "good-cupertino": GOOD,
    # The current page is one more button.
    "bad-current-looks-only": {
        **GOOD,
        "current": row_of(BUTTON, "3 of 3", ("group", "navigation", "list"), ("group", "navigation", "list"), click=True),
    },
    # No landmark: nothing is in a navigation.
    "bad-no-landmark": {
        "title": row_of(["heading level 1"]),
        "list": row_of(["list"], inside=("group",), act=("group", "list"), move=True),
        "home": row_of(BUTTON, "1 of 3", ("group", "list"), ("group", "list"), click=True),
        "garden": row_of(BUTTON, "2 of 3", ("group", "list"), ("group", "list"), click=True),
        "current": row_of(["selectable list item", "selectable text"], "3 of 3", ("group", "list"), ("group", "list"), move=True),
        "list-end": row_of(["list"], inside=("group",), act=("group", "list"), move=True),
        "text": row_of(["selectable text"], inside=("group",), act=("group",)),
    },
}
# Every role the hint pattern names by itself, and some by its one-word rest.
ALL_ROLES = ["heading level 1", "heading level 2", "radio button", "pop up button", "menu button", "toggle button",
             "disclosure triangle button", "tab button", "text field", "secure text field", "search field",
             "search text field", "check box", "checkbox", "selectable text", "selectable list item", "combo box", "list box", "menu item",
             "menu bar", "tab group", "web area", "web content", "alert dialog", "button", "button, group", "group",
             "list", "navigation", "text", "list item", "link", "slider", "switch", "tab", "dialog", "zebra"]
PLACES = ["1 of 3", "2 of 3", "3 of 3", "3 of 5"]
AROUND = ["group", "list", "navigation", "dialog", "alert dialog", "button", "zebra"]
TARGETS = ["web area", "web content", "group", "list", "navigation", "tab group", "text", "selectable text", "button",
           "heading", "dialog", "zebra"]
# Said of no row: recorded on other controls, or made up.
NEVER = ["To select or deselect this checkbox" + COMMAND, "To toggle this switch" + COMMAND,
         "To choose this menu item" + COMMAND, "To select this option" + COMMAND,
         "To start interacting with the slider, press Control-Option-Shift-Down Arrow.",
         # Recorded, and no hint that the pattern takes out: speech.
         "To enter text in this field, type.", "To close this menu, press Escape.",
         ZEBRA, "To click" + COMMAND, "To click this button in this group" + COMMAND]
MORE = "Press Control-Option-Command-Slash to bring up the more content menu."


def claims_of(may):
    """Every claim a hint can make, as [sentence, whether it may be said]."""
    out = [[f"You are currently {on} a {role}{where}.", role in may["roles"]]
           for role in ALL_ROLES for on, where in (("on", ""), ("in", ", inside of web content"))]
    for role in may["roles"]:
        if role == "button, group":
            continue
        out += [[f"You are currently on a {role}, {place}.", place == may["place"]] for place in PLACES]
        out += [[f"You are currently on a {role}, inside of {where}.", True] for where in ("web content", "a web area")]
        out += [[f"You are currently on a {role}, inside of a {where}.", where in may["inside"]] for where in AROUND]
    for target in TARGETS:
        out += [[f"To exit this {target}, press Control-Option-Shift-Up Arrow.", target == "web area" or target in may["act"]],
                [f"To interact with items in this {target}, press Control-Option-Shift-Down Arrow.", target in may["act"]],
                [f"To move between items in this {target}, press Control-Option-Right Arrow or Control-Option-Left Arrow.",
                 may["move"] and target == "list"],
                [f"To click this {target}{COMMAND}", may["click"] and target == "button"]]
    return out + [[sentence, False] for sentence in NEVER] + [[MORE, True]]


# Whole hints as committed recordings hold them, by the row they fit here.
EXIT = " To exit this web area, press Control-Option-Shift-Up Arrow."
RECORDED = {
    "landmark": ["You are currently on a navigation, inside of web content."],
    "list": ["You are currently in a list.", "You are currently on a list, inside of web content."],
    "landmark-end": ["You are currently on a navigation, inside of web content." + EXIT],
    "title": ["You are currently on a heading level 1.", "You are currently on a heading level 1, inside of web content." + EXIT],
    "garden": ["You are currently on a button.", "You are currently on a button, inside of web content.",
               "You are currently on a button. " + CLICK, "You are currently on a button, inside of web content. " + CLICK + EXIT,
               "You are currently on a button, group. " + CLICK,
               "You are currently on a button, group, inside of web content. " + CLICK + EXIT,
               "You are currently in a group. To exit this group, press Control-Option-Shift-Up Arrow."],
    "list-end": ["You are currently on a list, inside of web content. To move between items in this list, press "
                 "Control-Option-Right Arrow or Control-Option-Left Arrow." + EXIT],
    "text": ["You are currently on a selectable text.", "You are currently on a selectable text, inside of web content." + EXIT],
}


def own_hint(slug, row):
    """A hint that is true of the row."""
    may = MAY_SAY[slug][row]
    return HINT if may["click"] else f"You are currently on a {may['roles'][0]}, inside of web content." + LEAVE


NOTIFICATION = "Claude, Done, all finished group To open the notifications menu, press Control-Option-N."
MIXED = "Claude, Review complete, Garden button 2 of 3"
SLUGS = ["good-material", "good-cupertino", "bad-current-looks-only", "bad-no-landmark"]


def node(script):
    code = f"import * as w from {json.dumps(WALKS)};\n" + script
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, check=True)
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
                        self.assertEqual(judge(slug, row, phrases + [own_hint(slug, row)]), "right", "a hint is not speech")
                        self.assertEqual(judge(slug, row, phrases + ["Back button"]), "wrong")
                        for i, phrase in enumerate(phrases):
                            longer = phrases[:i] + [phrase + " navigation"] + phrases[i + 1:]
                            self.assertEqual(judge(slug, row, longer), "wrong")
                        self.assertEqual(judge(slug, row, []), "wrong")

    def test_each_defect_heard_as_right_is_wrong(self):
        # What the good example says, in the bad one's row, and the reverse.
        bad = ["Watering cans button 3 of 3"]
        self.assertEqual(EXPECTED["bad-current-looks-only"]["current"], [bad])
        good = ["Watering cans 3 of 3"]
        self.assertEqual(EXPECTED["good-material"]["current"], [good])
        self.assertEqual(judge("bad-current-looks-only", "current", good), "wrong")
        # FL-315 back: the item's text as its own label.
        for phrase in (bad[0], "Watering cans group (3 of 3) 3 of 3", "Watering cans empty group (3 of 3) 3 of 3"):
            for slug in ("good-material", "good-cupertino", "bad-no-landmark"):
                self.assertEqual(judge(slug, "current", [phrase]), "wrong", phrase)
        # The landmark, heard where bad-no-landmark has the next stop.
        for row, phrase in [("list", "Breadcrumb navigation"), ("list", "navigation Breadcrumb"),
                            ("text", "end of Breadcrumb navigation"), ("text", "end of navigation")]:
            self.assertEqual(judge("bad-no-landmark", row, [phrase]), "wrong")
            self.assertEqual(judge("bad-no-landmark", row, [phrase] + EXPECTED["bad-no-landmark"][row][0]), "wrong")

    def test_the_name_is_never_left_out(self):
        for row, short in [("landmark", "navigation"), ("landmark", "Breadcrumb"), ("landmark", "group"),
                           ("landmark-end", "end of navigation"),
                           ("landmark-end", "end of navigation Breadcrumb"), ("landmark-end", "end of group")]:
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
                    for one in lists:
                        self.assertNotIn(one[0], [p for other in before for p in other])

    def test_hints_are_taken_out_and_never_stand_in_for_speech(self):
        for hint in HINTS:
            with self.subTest(hint=hint):
                # Before the row's own words it may be the row before's.
                self.assertEqual(judge("good-material", "text", [hint, "Three cans are in stock."]), "right")
                self.assertEqual(judge("good-material", "text", [hint]), "incomplete")
                # After them it has to name the row's own role.
                m = re.match(r"You are currently on a ([a-z ]+?(?: level 1)?)(?=[.,])", hint)
                role = m and m[1]
                self.assertEqual(judge("good-material", "text", ["Three cans are in stock.", hint]),
                                 "right" if role == "selectable text" else "wrong")
                self.assertEqual(judge("good-material", "garden", ["Garden button 2 of 3 " + hint]),
                                 "right" if role in ("button", "group") else "wrong")
                self.assertEqual(judge("good-material", "garden", ["Garden button " + hint]), "wrong")
                self.assertEqual(judge("good-material", "garden", [hint + " Garden button 2 of 3"]), "right")
                self.assertEqual(judge("good-material", "garden", [hint + " Back button"]), "wrong")

    def test_every_claim_on_every_row_of_every_example(self):
        self.assertEqual({s: list(rows) for s, rows in MAY_SAY.items()}, {s: list(rows) for s, rows in EXPECTED.items()})
        self.assert_each([[slug, row, own, sentence, ok] for slug, rows in MAY_SAY.items() for row, may in rows.items()
                          for sentence, ok in claims_of(may) for own, in EXPECTED[slug][row]])

    def test_the_recorded_hints_pass_and_not_those_of_a_dialog(self):
        calls = [[slug, row, own, hint, True] for slug in SLUGS for row, hints in RECORDED.items() if row in EXPECTED[slug]
                 for hint in hints for own, in EXPECTED[slug][row]]
        calls.append(["good-material", "garden", "Garden button 2 of 3", "You are currently on a button, inside of a dialog. "
                      + CLICK + " To exit this group, press Control-Option-Shift-Up Arrow.", False])
        self.assert_each(calls)

    def test_the_forms_that_were_only_guessed_are_wrong(self):
        for row, phrase in [("landmark", "navigation Breadcrumb"), ("current", "Watering cans"), ("landmark-end", "end of navigation")]:
            self.assertEqual(judge("good-material", row, [phrase]), "wrong", phrase)

    def test_the_hint_of_a_text_in_a_list(self):
        # Heard in the first recording, on the current page that is text.
        hint = "You are currently on a selectable list item."
        calls = [[slug, row, own, hint, row == "current" and slug != "bad-current-looks-only"]
                 for slug in SLUGS for row, lists in EXPECTED[slug].items() for own, in lists]
        self.assertEqual(sum(ok for *_, ok in calls), 3)
        self.assert_each(calls)
        for words in ("selectable list item", "Watering cans selectable list item 3 of 3", "list item."):
            self.assertEqual(judge("good-material", "current", [words]), "wrong", words)
            self.assertEqual(judge("good-material", "current", ["Watering cans 3 of 3", words]), "wrong", words)

    def test_the_first_recording_judged_again(self):
        # It failed for the hint alone: every row that was made is right now.
        with open(FIRST, encoding="utf-8") as f:
            rows = re.findall(r"^\| (?:`([a-z-]+)`|\d) \| (?:(?:right|wrong) \| )?(.+?) \[page: Watering cans\] \((right|wrong): |^### `([a-z-]+)`", f.read(), re.M)
        keys = {f"{slug}-{row}": (slug, row) for slug in SLUGS for row in EXPECTED[slug]}
        calls, was, key = [], [], None
        for final, spoken, verdict, heading in rows:
            key = final or heading or key
            if spoken:
                calls.append([*keys[key], spoken.split(" / ")])
                was.append(verdict)
        # The last attempt of each row, and both walks of the two good examples.
        self.assertEqual((len(calls), was.count("wrong")), (9 * 3 + 7 + 2 * 2 * 9, 3 + 2 * 2))
        got = json.loads(node(f"console.log(JSON.stringify({json.dumps(calls)}.map((c) => w.judge(...c).verdict)));"))
        self.assertEqual([(c, v) for c, v in zip(calls, got) if v != "right"], [])

    def test_the_committed_transcript_judged_again(self):
        with open(TRANSCRIPT, encoding="utf-8") as f:
            text = f.read()
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        rows = re.findall(r"^\| `([a-z-]+)` \| (.+) \[page: Watering cans\] \(right: as expected\) \|$", text, re.M)
        keys = {f"{slug}-{row}": (slug, row) for slug in SLUGS for row in EXPECTED[slug]}
        self.assertEqual([key for key, _ in rows], list(keys))
        self.assertEqual(len(re.findall(r"^\| `", text, re.M)), len(rows))
        for key, spoken in rows:
            with self.subTest(key):
                self.assertNotIn("[", spoken)
                self.assertEqual(judge(*keys[key], spoken.split(" / ")), "right")

    def test_a_notifications_own_sentence_is_never_right(self):
        menu = "To open the notifications menu, press Control-Option-N."
        self.assertEqual(judge("good-material", "current", ["Watering cans 3 of 3", menu]), "incomplete-notification")

    def assert_each(self, calls):
        """[slug, row, own words, sentence, whether it may follow them], in every way it can be heard."""
        got = json.loads(node("""
const out = [];
for (const [s, r, own, hint, ok] of %s) {
  const want = ok ? 'right' : 'wrong';
  const got = { after: w.judge(s, r, [own, hint]).verdict, same: w.judge(s, r, [`${own} ${hint}`]).verdict,
    late: w.lateVerdict(s, r, [own], w.judge(s, r, [own]), [hint]).verdict,
    'after a notification': w.judge(s, r, [own, %s, hint]).verdict };
  for (const [how, v] of Object.entries(got)) if (v !== want) out.push([s, r, hint, how, v]);
  if (w.judgeSoFar(s, r, [own, hint]).verdict !== (ok ? 'incomplete' : 'wrong')) out.push([s, r, hint, 'so far']);
  if (w.speech(hint) !== '') continue; // not a hint: the row's speech wherever it is
  // Before the row's words it is the row before's; alone, or late to a row with none, it says nothing.
  if (w.judge(s, r, [hint, own]).verdict !== 'right') out.push([s, r, hint, 'before']);
  if (w.judge(s, r, [hint]).verdict !== 'incomplete') out.push([s, r, hint, 'alone']);
}
console.log(JSON.stringify(out));""" % (json.dumps(calls), json.dumps(NOTIFICATION))))
        self.assertEqual(got, [])

    def test_the_roles_in_the_table_are_all_the_pattern_names(self):
        # A role added to the hint pattern has to be added to ALL_ROLES as well.
        with open(WALKS) as f:
            self.assertIn(r"(?:a|an) (?:heading level \d|(?:radio|pop up|menu|toggle|disclosure triangle|tab) button|"
                          r"(?:secure )?text field|search (?:field|text field)|check ?box|selectable (?:text|list item)|combo box|"
                          r"list box|menu (?:item|bar)|tab group|web (?:area|content)|alert dialog|[a-z]+)", f.read())

    def test_the_reason_quotes_the_sentence(self):
        for hint in ("You are currently on a combo box.", "You are currently on a zebra.", CLICK):
            reason = node(f"console.log(w.judge('good-material', 'current', ['Watering cans 3 of 3', {json.dumps(hint)}]).reason);")
            self.assertIn(f'"{hint}"', reason)

    def test_an_empty_group_is_wrong_on_the_current_page(self):
        # FL-315's stop. The pattern does not know the role, so its "group." is speech.
        for own, in EXPECTED["good-material"]["current"]:
            for hint in ("You are currently in a empty group.", "You are currently on a empty group, inside of web content."):
                self.assertEqual(judge("good-material", "current", [own, hint]), "wrong")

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


# The real walk under the stand-in clock. `rows` says what each row's stop
# says, [[phrase, ms after the move began], ...], its own words 100 ms after
# it if not given; `during` what is said while its page is read; `page` what
# that reading gives. The start's two commands say 'the shop' and 'on Back',
# which are no row's. The rest is standIn's. A passing retry of every example
# follows. `saw` is whether the walk was given what the scenario calls wrong.
WALK = r"""
import { keepAttempts } from __ATTEMPTS__;
__STAND_IN__
async function walkOf({ slug = 'good-material', rows = {}, during = {}, page = {}, moveMs = 300, pageMs = 20, failRow = null, retry: again = true, ...o } = {}) {
  const vo = standIn(o);
  const lines = []; const events = []; const log0 = console.log;
  console.log = (l) => { lines.push(String(l)); };
  let hook = null; let retry = 0; let n = -1; let error = null; let verdicts = null;
  const begin = keepAttempts({ afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) }, w.abortedRecord);
  const log = begin('chromium', slug);
  const held = [];
  const { hold, print } = log;
  log.hold = (k, l) => { held.push([k, l, vo.calls.length]); hold(k, l); };
  log.print = (l, k) => { events.push(['print', k]); print(l, k); };
  const names = w.rowsOf(slug);
  const moved = vo.call('move', async () => { if (failRow === names[n]) throw new Error('the command failed'); }, moveMs);
  const move = () => {
    n += 1;
    events.push(['move', names[n]]);
    for (const [phrase, at] of rows[names[n]] ?? w.EXPECTED[slug][names[n]][0].map((p) => [p, 100])) vo.say(phrase, at);
    return moved();
  };
  const read = vo.call('page', async () => page[names[n]] ?? w.stateOf(slug, names[n]).page, pageMs);
  const start = [['click', 'the shop'], ['focus', 'on Back']].map(([name, phrase]) => (command) =>
    command(vo.call(name, () => { vo.say(phrase, 100); }, 50))());
  const notes = [];
  const observe = { page: () => { for (const [phrase, at] of during[names[n]] ?? []) vo.say(phrase, at); return read(); } };
  try {
    verdicts = await vo.run(w.walk({ browser: 'chromium', slug, log, start, readPhrase: vo.readPhrase, wait: vo.wait, now: vo.now, note: (n) => { notes.push(n); }, move, observe }));
    log.done();
  } catch (e) { error = e.message; }
  await hook({}, { status: error ? 'failed' : 'passed', error: { message: error } });
  const first = lines.length;
  if (again) {
    retry = 1;
    for (const s of w.ALL) {
      const l = begin('chromium', s);
      for (const r of w.rowsOf(s)) l.print(w.rowRecord('chromium', s, r, ['x'], 'state', { verdict: 'right', reason: 'r' }), r);
      l.done(); await hook({}, { status: 'passed' });
    }
  }
  console.log = log0;
  return { lines, own: lines.slice(0, first), events, held, notes, error, calls: vo.calls, end: vo.now(), rows: n + 1,
    verdicts: verdicts && Object.fromEntries(verdicts.map(([r, v]) => [r, v.verdict])) };
}
const wrongRows = (got, slug) => [...new Set(got.own.filter((l) => l.includes('[verdict wrong]')).map((l) => l.match(/chromium (\S+)/)[1].slice(slug.length + 1)))];
"""


def walk_node(script):
    return json.loads(node(WALK.replace("__ATTEMPTS__", json.dumps(os.path.join(VO, "vo_attempts.js")))
                           .replace("__STAND_IN__", STAND_IN) + script))


def walk(**options):
    return walk_node(f"console.log(JSON.stringify(await walkOf({json.dumps(options)})));")


def first_line(got, slug, row):
    """The first attempt's one record of a row, or None."""
    own = [l for l in got["own"] if f" {slug}-{row} [" in l]
    assert len(own) < 2, own
    return own[0] if own else None


class WalkCase(unittest.TestCase):
    def run_result(self, got, slug):
        text, status = generate("I16", got["lines"], returncode=0, failed=[slug])
        return result(text), status, text

    def assert_fails(self, got, slug, row):
        self.assertIn("[verdict wrong]", first_line(got, slug, row) or "")
        line, status, text = self.run_result(got, slug)
        self.assertTrue(line.startswith("Result: FAIL"), line)
        self.assertEqual(status, 1)
        self.assertIn(f"### `{slug}-{row}` (chromium)", retried(text))

    def assert_rescued(self, got, slug):
        self.assertFalse([l for l in got["own"] if "[verdict wrong]" in l])
        self.assertTrue(self.run_result(got, slug)[0].startswith("Result: PASS"))


@unittest.skipUnless(NODE, "needs node")
class TheWalkItself(WalkCase):
    def test_a_right_walk_with_its_speech_and_hints_delayed(self):
        for slug in SLUGS:
            for at, form in ((0, 0), (100, 1), (1500, 0), (2700, 1), (3200, 0)):
                with self.subTest(slug=slug, at=at, form=form):
                    # The hint 400 ms after the words: for the last of these
                    # it is late, or comes in the next row.
                    rows = {r: [[lists[form % len(lists)][0], at], [own_hint(slug, r), at + 400]] for r, lists in EXPECTED[slug].items()}
                    got = walk(slug=slug, rows=rows)
                    self.assertIsNone(got["error"])
                    self.assertEqual(got["verdicts"], {r: "right" for r in EXPECTED[slug]})
                    self.assertEqual(len(got["own"]), len(EXPECTED[slug]))
                    self.assert_rescued(got, slug)

    def test_a_row_is_printed_in_the_next_rows_action_before_the_move(self):
        got = walk()
        rows = list(EXPECTED["good-material"])
        want = [["move", rows[0]]]
        for before, row in zip(rows, rows[1:]):
            want += [["print", before], ["move", row]]
        self.assertEqual(got["events"], want + [["print", rows[-1]]])

    def test_a_row_is_held_before_its_move(self):
        got = walk(failRow="garden", rows={"garden": []}, retry=False)
        self.assertIn("[verdict incomplete]", first_line(got, "good-material", "garden"))

    def test_what_was_held_and_not_printed_is_never_called_right(self):
        got = walk()
        self.assertGreater(len(got["held"]), 3 * 9)
        self.assertFalse([l for _, l, _ in got["held"] if "[verdict right]" in l])

    def test_the_listening_time_counts_from_the_end_of_the_move(self):
        for ms in (0, 300, 4000):
            with self.subTest(ms=ms):
                got = walk(moveMs=ms)
                for i, call in enumerate(got["calls"]):
                    if call["name"] == "move":
                        page = next(c for c in got["calls"][i:] if c["name"] == "page")
                        self.assertGreaterEqual(page["began"] - call["ended"], 3000)

    def test_missing_speech_is_wrong_and_a_failed_move_with_none_is_not(self):
        for row in ("title", "landmark", "current", "landmark-end", "text"):
            with self.subTest(row=row):
                self.assert_fails(walk(rows={row: []}), "good-material", row)
                got = walk(rows={row: []}, failRow=row)
                self.assertEqual(got["error"], "the command failed")
                self.assertIn("[verdict incomplete]", first_line(got, "good-material", row))
                self.assert_rescued(got, "good-material")

    def test_a_hint_that_says_the_current_page_is_a_button(self):
        self.assert_fails(walk(rows={"current": [["Watering cans 3 of 3", 100], [HINT, 900]]}), "good-material", "current")
        got = walk(during={"current": [[HINT, 50]]}, pageMs=400)
        self.assert_fails(got, "good-material", "current")
        self.assertIn("[late] You are currently on a button", first_line(got, "good-material", "current"))

    def test_a_contradicting_hint_and_then_a_failed_move(self):
        combo = "You are currently on a combo box, inside of web content."
        cases = [("good-material", row, hint) for row in ("landmark", "list", "current", "list-end", "landmark-end")
                 for hint in (combo, CLICK, ZEBRA)]
        # Codex, round 5.
        cases += [("bad-no-landmark", "home", "You are currently on a button, inside of a navigation."),
                  ("bad-no-landmark", "current", "To exit this navigation, press Control-Option-Shift-Up Arrow.")]
        for slug, row, hint in cases:
            rows = list(EXPECTED[slug])
            following = rows[rows.index(row) + 1]
            for own, in EXPECTED[slug][row]:
                for says, during, fails in [([[own, 60], [hint, 160]], {}, row), ([[f"{own} {hint}", 60]], {}, row),
                                            ([[own, 60], [hint, 160]], {}, following),
                                            ([[own, 60]], {row: [[hint, 50]]}, following)]:
                    with self.subTest(slug=slug, own=own, hint=hint, during=bool(during), fails=fails):
                        got = walk(slug=slug, rows={row: says}, during=during, pageMs=400, failRow=fails)
                        self.assertEqual(got["error"], "the command failed")
                        self.assert_fails(got, slug, row)

    def test_a_wrong_reading(self):
        for row in ("title", "garden", "text"):
            with self.subTest(row=row):
                self.assert_fails(walk(page={row: "Garden"}), "good-material", row)

    def test_what_is_said_while_a_move_runs_is_judged(self):
        right, old = "Garden button 2 of 3", "You are currently on a button, inside of web content."
        for says, verdict in [(["Back button", right], "wrong"), ([right, old], "right"), ([old, right], "right"),
                              ([right, "", right], "wrong")]:
            for fails in (False, True):
                with self.subTest(says=says, fails=fails):
                    got = walk(rows={"garden": [[p, 60 * i] for i, p in enumerate(says)]}, failRow="garden" if fails else None)
                    if verdict == "wrong":
                        self.assert_fails(got, "good-material", "garden")
                    else:
                        self.assertIn("incomplete" if fails else "right", first_line(got, "good-material", "garden"))
                        self.assert_rescued(got, "good-material")

    def test_said_while_the_page_is_read_it_is_late_and_the_rows_and_a_failing_reading_does_not_lose_it(self):
        for row in ("title", "current", "text"):
            for at, o in ((50, {}), (50, {"failAll": "page"})):
                with self.subTest(row=row, o=o):
                    if o and row != "title":
                        continue  # The first reading is the title's.
                    got = walk(during={row: [["Back button", at]]}, pageMs=400, **o)
                    self.assert_fails(got, "good-material", row)
                    self.assertIn("[late] Back button", first_line(got, "good-material", row))

    def test_a_move_turns_guidepups_own_capture_off(self):
        got = json.loads(node("const asked = []; await w.moveNext({ next: async (o) => { asked.push(o); } });\n"
                              "console.log(JSON.stringify(asked));"))
        self.assertEqual(got, [{"capture": False}])

    def test_the_start_moves_the_pointer_off_back_and_does_not_wait_for_long(self):
        got = json.loads(node("""
const asked = [];
await w.focusBack({ mouse: { move: async (...at) => { asked.push(['pointer', ...at]); } },
  getByRole: (role, o) => ({ waitFor: async (f) => { asked.push(['found', role, o, f]); }, focus: async (f) => { asked.push(['focus', f]); } }) },
  (send) => () => { asked.push('command'); return send(); });
console.log(JSON.stringify(asked));"""))
        # Not `exact`: with its tooltip open the button is named "Back" twice.
        # Found before the command, which is then sent when it is noted.
        limit = {"timeout": 10000}
        self.assertEqual(got, [["pointer", 500, 600], ["found", "button", {"name": "Back"}, limit], "command", ["focus", limit]])

    def test_the_shop_opens_with_a_click_that_is_a_command(self):
        got = json.loads(node("""
const asked = [];
await w.openShop({ locator: (l) => ({ click: async (f) => { asked.push(['click', l, f]); } }),
  getByText: (text) => ({ waitFor: async (f) => { asked.push(['shown', text, f]); } }) }, 'good-material',
  (send) => () => { asked.push('command'); return send(); });
console.log(JSON.stringify(asked));"""))
        limit = {"timeout": 10000}
        self.assertEqual(got, ["command", ["click", '[flt-semantics-identifier="i16-good-material-open"]', limit],
                               ["shown", "Three cans are in stock.", limit]])

    def test_the_spec_sends_and_reads_nothing_past_the_walk(self):
        with open(os.path.join(VO, "i16_breadcrumb_vo.spec.js")) as f:
            spec = f.read()
        self.assertIn("start: [(command) => openShop(page, slug, command), (command) => focusBack(page, command)],", spec)
        self.assertIn("move: () => moveNext(voiceOver),", spec)
        self.assertIn("readPhrase: lastPhrase,", spec)
        self.assertEqual(spec.count("lastPhrase"), 2, "imported, and given to the walk")
        self.assertNotRegex(spec, r"voiceOver\.\w+\(|\.focus\(|\.click\(|\.press\(|waitUntilQuiet")

    def test_the_time_limit_holds_every_wait_at_its_longest(self):
        waits = json.loads(node(f"""const s = await import({json.dumps(os.path.join(VO, "speech_end.js"))});
console.log(JSON.stringify(w.ALL.map((x) => [w.rowsOf(x).length,
  s.longestWait([...w.rowsOf(x).map((r) => w.EXPECTED[x][r][0][0]), 'Back button', 'Back button'])])));"""))
        # The sum in the spec's comment, and the limit it sets.
        self.assertEqual(max(wait for _, wait in waits), 93450)
        self.assertEqual(max(wait + 3000 * rows + 4 * 10000 for rows, wait in waits), 160450)
        with open(os.path.join(VO, "i16_breadcrumb_vo.spec.js")) as f:
            spec = f.read()
        self.assertIn("const LIMIT_MS = 4 * 60 * 1000;", spec)
        self.assertEqual(spec.count("test.setTimeout(LIMIT_MS);"), 1)

    def test_what_is_said_before_the_first_move_is_no_rows(self):
        got = walk()
        self.assertTrue(any(c.get("gave") == "on Back" for c in got["calls"]))
        self.assertFalse([l for l in got["lines"] if "on Back" in l or "the shop" in l])

    def test_a_wait_that_ends_at_its_limit_is_noted_without_speech_and_fails_nothing(self):
        got = walk()  # No hint in it at all: a wait after each of its commands.
        self.assertEqual(set(got["verdicts"].values()), {"right"})
        self.assertEqual(len(got["notes"]), 2 + len(EXPECTED["good-material"]))
        for note in got["notes"]:
            self.assertRegex(note, r"^no help \d+ ms after the command, the last words \d+ characters$")

    def test_the_move_after_a_silent_one_waits_for_the_limit(self):
        # The hint of the row before does not stand for the silent one's.
        for row, before in (("garden", "home"), ("list-end", "current")):
            with self.subTest(row=row):
                rows = {r: [[lists[0][0], 100], [own_hint("good-material", r), 1500]] for r, lists in EXPECTED["good-material"].items()}
                got = walk(rows={**rows, row: []})
                moves = [c["began"] for c in got["calls"] if c["name"] == "move"]
                at = list(EXPECTED["good-material"]).index(row)
                limit = 3000 + 75 * len(rows[before][0][0])
                self.assertGreaterEqual(moves[at + 1] - moves[at], limit)
                self.assertLess(moves[at + 1] - moves[at], limit + 500)

    def test_a_lone_hint_said_after_a_silent_row_closed_is_incomplete(self):
        for row in ("title", "garden", "current", "text"):
            for hint in (HINT, own_hint("good-material", row)):
                with self.subTest(row=row, hint=hint):
                    got = walk(rows={row: []}, during={row: [[hint, 50]]}, pageMs=400)
                    line = first_line(got, "good-material", row)
                    self.assertIn("[verdict incomplete]", line)
                    self.assertIn("[late] You are currently on", line)
                    self.assert_rescued(got, "good-material")

    def test_words_lost_before_a_hint_equal_to_the_last_are_incomplete(self):
        # Codex, round 9: the words and the empty phrase between two reads.
        for slug, row, before in [(s, "garden", "home") for s in SLUGS] + [("bad-current-looks-only", "current", "garden")]:
            own = EXPECTED[slug][row][0][0]
            for says in ([[own, 125], ["", 135], [HINT, 145]], []):
                with self.subTest(slug=slug, row=row, says=says):
                    got = walk(slug=slug, rows={before: [[EXPECTED[slug][before][0][0], 100], [HINT, 900]], row: says})
                    self.assertIsNone(got["error"])
                    line = first_line(got, slug, row)
                    self.assertIn("[verdict incomplete]", line)
                    self.assertIn(f" | [before] {HINT} / (nothing new) [page: Watering cans]", line)
                    self.assert_rescued(got, slug)
                    self.assertEqual({r: v for r, v in got["verdicts"].items() if v != "right"}, {row: "incomplete"})

    def test_a_silent_row_after_another_stops_hint_is_wrong(self):
        for slug in SLUGS:
            rows = list(EXPECTED[slug])
            for before, row in zip(rows, rows[1:]):
                if (row == "garden") or (slug, row) == ("bad-current-looks-only", "current"):
                    continue  # After a button's hint, a button: the test above.
                with self.subTest(slug=slug, row=row):
                    hint = own_hint(slug, before)
                    got = walk(slug=slug, rows={before: [[EXPECTED[slug][before][0][0], 100], [hint, 900]], row: []})
                    self.assert_fails(got, slug, row)
                    self.assertIn(f"[before] {hint} / (nothing new)", first_line(got, slug, row))

    def test_a_hint_read_together_with_words_does_not_excuse_silence(self):
        # A hint alone would differ from it, and be heard.
        got = walk(rows={"home": [[f"Home button 1 of 3 {HINT}", 100]], "garden": []})
        self.assert_fails(got, "good-material", "garden")

    def test_what_was_heard_after_an_equal_hint_is_judged_as_ever(self):
        home = [["Home button 1 of 3", 100], [HINT, 900]]
        for says in ([["Garden button", 100]], [["Garden", 100], ["", 200], [HINT, 300]]):
            with self.subTest(says=says):
                self.assert_fails(walk(rows={"home": home, "garden": says}), "good-material", "garden")
        got = walk(rows={"home": home, "garden": []}, during={"garden": [["Back button", 50]]}, pageMs=400)
        self.assert_fails(got, "good-material", "garden")
        self.assertIn(f"[before] {HINT} / [late] Back button", first_line(got, "good-material", "garden"))
        # Its own words, late: not the silence of a lost stop any more, and still not right.
        got = walk(rows={"home": home, "garden": []}, during={"garden": [["Garden button 2 of 3", 50]]}, pageMs=400)
        self.assertIn("[verdict incomplete]", first_line(got, "good-material", "garden"))

    def test_a_record_judged_again_gives_its_verdict(self):
        home = [["Home button 1 of 3", 100], [HINT, 900]]
        for rows, during in [({"home": home, "garden": []}, {}), ({"garden": [], "current": []}, {}), ({"title": []}, {}),
                             ({"garden": [[HINT, 100]]}, {}), ({"garden": []}, {"garden": [[HINT, 50]]}),
                             ({"home": home, "garden": []}, {"garden": [["Back button", 50]]}),
                             ({"list-end": [["end of list", 100], [CLICK, 900]]}, {})]:
            got = walk(rows=rows, during=during, pageMs=400)
            self.assertEqual(len(got["own"]), 9)
            for line in got["own"]:
                row, verdict, spoken = re.search(r"good-material-(\S+) \[verdict (\S+)\] \[attempt 1\] \| (.*) \[page: Watering cans\]", line).groups()
                parts = [p for p in spoken.split(" / ") if p != "(nothing new)"]
                before = "".join(p.removeprefix("[before] ") for p in parts if p.startswith("[before] "))
                late = [p.removeprefix("[late] ") for p in parts if p.startswith("[late] ")]
                heard = [p for p in parts if not p.startswith("[")]
                with self.subTest(line=line):
                    again = node("const [r, h, l, b] = %s; const s = 'good-material';\n"
                                 "console.log(w.lateVerdict(s, r, h, w.judge(s, r, h, b), l).verdict);" % json.dumps([row, heard, late, before]))
                    self.assertEqual(again, verdict)

    def test_the_last_rows_hint_is_waited_for(self):
        got = walk(rows={"text": [["Three cans are in stock.", 100], [HINT, 4200]]})
        self.assert_fails(got, "good-material", "text")


@unittest.skipUnless(NODE, "needs node")
class LateSpeech(unittest.TestCase):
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
        # The hint without the words is incomplete, late or not; what else
        # comes after silence does not better it.
        self.assertEqual(self.late([], [HINT]), "incomplete")
        self.assertEqual(self.late([], [NOTIFICATION, HINT]), "incomplete")
        for late in ([NOTIFICATION], [MIXED], [HINT] + right, [HINT, "Back button"], [HINT, MIXED]):
            self.assertEqual(self.late([], late), "wrong", late)


# Every row of every example closing wrong in each way, then each kind of
# late phrase, said while the page is read. A hint after silence is left out:
# the row is then one of a lone hint (TheWalkItself, LateSpeech).
CLOSED_WRONG = r"""
const [HINT, NOTIFICATION, MIXED] = __PHRASES__;
const weak = []; const lines = {}; let n = 0;
for (const slug of w.ALL) for (const row of w.rowsOf(slug)) {
  const own = w.EXPECTED[slug][row][0][0];
  const kinds = { silence: [], stray: [['Back button', 100]], twice: [[own, 100], ['', 300], [own, 500]],
    'after a notification': [[MIXED, 100], [own, 300], ['', 500], [own, 700]] };
  for (const [kind, says] of Object.entries(kinds)) for (const late of [HINT, NOTIFICATION, MIXED, own, '']) {
    if (kind === 'silence' && late === HINT) continue;
    const got = await walkOf({ slug, rows: { [row]: says }, during: { [row]: [[late, 50]] }, pageMs: 400, retry: late === MIXED && kind === 'silence' });
    n += 1;
    if (got.verdicts?.[row] !== 'wrong' || !wrongRows(got, slug).includes(row)) weak.push([slug, row, kind, late]);
    if (late === MIXED && kind === 'silence') lines[`${slug} ${row}`] = got.lines;
  }
}
console.log(JSON.stringify({ n, weak, lines }));
"""


@unittest.skipUnless(NODE, "needs node")
class ARowThatClosedWrongStaysWrong(unittest.TestCase):
    def test_no_late_phrase_weakens_it_and_a_passing_retry_does_not_hide_it(self):
        got = walk_node(CLOSED_WRONG.replace("__PHRASES__", json.dumps([HINT, NOTIFICATION, MIXED])))
        rows = sum(len(EXPECTED[s]) for s in SLUGS)
        self.assertEqual(got["n"], rows * (4 * 5 - 1))
        self.assertEqual(got["weak"], [])
        self.assertEqual(len(got["lines"]), rows)
        for key, lines in got["lines"].items():
            with self.subTest(key):
                text, status = generate("I16", lines, returncode=0, failed=[key.split()[0]])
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


# A made-up VoiceOver that says nothing of a stop whose command came before the
# hint of the stop before, only its hint: a stand-in for what the recordings of
# 2026-12-25 lost, not a claim about how VoiceOver works. The hint comes 3.6 s
# after the words: later than the walk's own three seconds, sooner than any
# limit of speech_end.js.
DROPPING = r"""
__STAND_IN__
const HINTS = __HINTS__; const log0 = console.log; const out = [];
for (const [path, slug] of __RUNS__) {
  const w = await import(path);
  const vo = standIn();
  const names = ['click', 'focus', ...w.rowsOf(slug)]; const sent = []; const lost = [];
  let told = []; let hintAt = 0;
  const send = async () => {
    const name = names[sent.length]; const t = vo.now();
    sent.push(t);
    told = told.filter((p) => p.at <= t);
    if (t < hintAt) lost.push(name);
    told.push({ at: t + 20, phrase: t < hintAt ? '' : w.EXPECTED[slug][name]?.[0][0] ?? `${name}, before the rows` });
    hintAt = t + 3620;
    told.push({ at: hintAt, phrase: HINTS[slug][name] ?? HINTS[slug].home });
    await vo.sleep(300);
  };
  const lines = []; const log = { hold() {}, print: (l) => { lines.push(l); } };
  const verdicts = await vo.run(w.walk({ browser: 'chromium', slug, log, start: [(c) => c(send)(), (c) => c(send)()],
    readPhrase: vo.call('read', () => told.findLast((p) => p.at <= vo.now())?.phrase ?? 'before'), wait: vo.wait, now: vo.now,
    move: send, observe: { page: async () => w.stateOf(slug, names[sent.length - 1]).page } }));
  out.push({ names, lost, sent, end: vo.now(), verdicts: Object.fromEntries(verdicts.map(([r, v]) => [r, v.verdict])) });
}
log0(JSON.stringify(out));
"""


@unittest.skipUnless(NODE, "needs node")
class EachCommandWaitsForTheHint(unittest.TestCase):
    WAIT = "const finished = () => end.finished(() => ear.quiet(1, 1));"

    def runs(self, runs):
        """One walk for each (waits left out, slug): the walks file, with those waits taken out of it."""
        with open(WALKS) as f:
            source = f.read()
        self.assertEqual(source.count(self.WAIT), 1)
        source = source.replace("from './", f"from '{os.path.realpath(VO)}/")
        with tempfile.TemporaryDirectory() as folder:
            paths = []
            for i, (skip, slug) in enumerate(runs):
                paths.append([os.path.join(folder, f"walks{i}.mjs"), slug])
                with open(paths[-1][0], "w") as f:
                    f.write(source.replace(self.WAIT, f"let nth = 0; const finished = () => ({json.dumps(skip)}.includes(nth++) "
                                                      "? undefined : end.finished(() => ear.quiet(1, 1)));"))
            hints = {s: {r: own_hint(s, r) for r in EXPECTED[s]} for s in SLUGS}
            return json.loads(node(DROPPING.replace("__STAND_IN__", STAND_IN).replace("__HINTS__", json.dumps(hints))
                                   .replace("__RUNS__", json.dumps(paths))))

    def test_with_the_waits_no_stop_loses_its_words_and_without_them_each_does(self):
        for slug, (new, old) in zip(SLUGS, zip(*[iter(self.runs([(skip, s) for s in SLUGS for skip in ([], list(range(20)))]))] * 2)):
            with self.subTest(slug=slug):
                self.assertEqual(new["lost"], [])
                self.assertEqual(set(new["verdicts"].values()), {"right"})
                for a, b in zip(new["sent"], new["sent"][1:]):
                    self.assertGreaterEqual(b - a, 3620)
                    self.assertLess(b - a, 3620 + 200)
                self.assertGreaterEqual(new["end"] - new["sent"][-1], 3620)
                self.assertEqual(old["lost"], old["names"][1:])
                self.assertNotIn("right", old["verdicts"].values())

    def test_one_wait_left_out_is_caught_for_each_command(self):
        for slug in SLUGS:
            names = ["click", "focus", *EXPECTED[slug]]
            for n, got in enumerate(self.runs([([n], slug) for n in range(len(names) - 1)])):
                with self.subTest(slug=slug, before=names[n + 1]):
                    self.assertEqual(got["lost"][:1], [names[n + 1]])
                    if n > 0:
                        self.assertNotEqual(got["verdicts"][names[n + 1]], "right")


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


# Each call of the walk failing in turn, in a walk with one wrong thing in
# it. The run is held to what it was given itself: a read that gave the wrong
# phrase, a reading of the page that gave the wrong page, or, for a row that
# stayed silent, its closing, which only the reading of the page comes after.
FAILING = r"""
const sc = __SCENARIO__;
const { kind, row, slug } = sc;
const bad = 'Back button';
const o = { slug, pollMs: 500, readMs: 100, pageMs: 700, retry: false };
if (kind === 'phrase') o.rows = { [row]: [[bad, 100]] };
if (kind === 'late') o.during = { [row]: [[bad, 50]] };
if (kind === 'missing') o.rows = { [row]: [] };
if (kind === 'reading') o.page = { [row]: 'Garden' };
const at = w.rowsOf(slug).indexOf(row);
const given = (got) => {
  const pages = got.calls.filter((c) => c.name === 'page');
  if (kind === 'missing') return pages.length > at;
  if (kind === 'reading') return pages.length > at && !pages[at].failed;
  return got.calls.some((c) => c.name === 'read' && !c.failed && c.gave === bad);
};
const full = await walkOf(o);
const lost = []; const early = []; const unheld = []; let saw = 0; let stopped = null;
for (let i = 0; i < full.calls.length; i++) {
  const got = await walkOf({ ...o, fail: i });
  const wrong = wrongRows(got, slug);
  if (got.error === null) lost.push([i, 'no error']);
  if (kind !== 'none' && given(got)) {
    saw += 1;
    if (!wrong.includes(row)) lost.push([i, got.calls[i].name]);
    stopped ??= i;
  } else if (wrong.length) early.push([i, got.calls[i].name, wrong]);
  if (wrong.some((r) => r !== row)) early.push([i, got.calls[i].name, wrong]);
}
const again = await walkOf({ ...o, retry: true, fail: stopped ?? full.calls.length - 2 });
console.log(JSON.stringify({ n: full.calls.length, given: kind === 'none' ? null : given(full), full: wrongRows(full, slug), lost, early, saw, lines: again.lines }));
"""


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(unittest.TestCase):
    """For each wrong observation, a failure of any call at which it had been
    made still prints it wrong, one before prints nothing wrong, and a
    passing retry after it gives Result FAIL."""

    def check(self, kind, slug, row):
        got = walk_node(FAILING.replace("__SCENARIO__", json.dumps({"kind": kind, "slug": slug, "row": row})))
        self.assertTrue(got["given"])
        self.assertEqual(got["full"], [row])
        self.assertEqual(got["lost"], [], "a failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record of what was not given")
        self.assertGreater(got["saw"], 0)
        text, status = generate("I16", got["lines"], returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn(f"### `{slug}-{row}` (chromium)", retried(text))

    def test_a_wrong_phrase_in_each_kind_of_row(self):
        for slug, row in [("good-material", "title"), ("good-material", "landmark"), ("good-cupertino", "current"),
                          ("bad-current-looks-only", "current"), ("bad-no-landmark", "text")]:
            with self.subTest(slug=slug, row=row):
                self.check("phrase", slug, row)

    def test_a_wrong_phrase_said_after_the_row_closed(self):
        for slug, row in [("good-material", "title"), ("good-cupertino", "landmark-end"),
                          ("bad-current-looks-only", "current"), ("bad-no-landmark", "text")]:
            with self.subTest(slug=slug, row=row):
                self.check("late", slug, row)

    def test_missing_speech(self):
        for row in ("title", "landmark", "current", "landmark-end", "text"):
            with self.subTest(row=row):
                self.check("missing", "good-material", row)

    def test_a_wrong_reading(self):
        for row in ("title", "garden", "text"):
            with self.subTest(row=row):
                self.check("reading", "good-material", row)

    def test_a_right_walk_is_never_wrong_and_a_stopped_one_is_rescued(self):
        for slug in SLUGS:
            with self.subTest(slug=slug):
                got = walk_node(FAILING.replace("__SCENARIO__", json.dumps({"kind": "none", "slug": slug, "row": None})))
                self.assertEqual([got["full"], got["lost"], got["early"]], [[], [], []])
                self.assertGreater(got["n"], 100)
                text, _ = generate("I16", got["lines"], returncode=0, failed=[slug])
                self.assertTrue(result(text).startswith("Result: PASS"), result(text))


# A wrong phrase at every moment, from the first move to the last read,
# standing for one wait and two reads.
ANY_MOMENT = r"""
const bad = []; const rows = new Set(); let ran = 0; let late = 0;
const slug = __SLUG__;
const o = { slug, pollMs: 500, readMs: 100, pageMs: 700, looks: 'turns', retry: false };
const names = w.rowsOf(slug);
for (let at = 0, end = 0; at <= end; at += 170) {
  const insert = { at, phrase: 'Back button', stands: 700 };
  const got = await walkOf({ ...o, insert });
  end = got.end;
  ran += 1;
  const n = rowOf(got.calls, (c) => c.name === 'move', insert);
  if (n === null && at + insert.stands <= got.end) bad.push([at, 'no read heard it']);
  if (n === null || n < 0) continue;
  rows.add(names[n]);
  const wrong = wrongRows(got, slug);
  // What it covered or cut short can make its own row or the next wrong too.
  if (!wrong.includes(names[n])) bad.push([at, names[n], wrong]);
  const line = got.own.find((l) => l.includes(` ${slug}-${names[n]} [`));
  if (!line.includes('Back button')) bad.push([at, 'not shown in its row', line]);
  if (line.includes('[late] Back button')) late += 1;
}
console.log(JSON.stringify({ ran, late, rows: [...rows], bad: bad.slice(0, 5), nBad: bad.length }));
"""


@unittest.skipUnless(NODE, "needs node")
class AWrongPhraseAtAnyMoment(unittest.TestCase):
    def test_it_is_wrong_in_the_row_it_was_heard_in(self):
        for slug in SLUGS:
            with self.subTest(slug=slug):
                got = walk_node(ANY_MOMENT.replace("__SLUG__", json.dumps(slug)))
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.assertEqual(got["rows"], list(EXPECTED[slug]))
                self.assertGreater(got["ran"], 100)
                self.assertGreater(got["late"], 5)


if __name__ == "__main__":
    unittest.main()
