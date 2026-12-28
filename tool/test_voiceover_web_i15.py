"""I15's web VoiceOver walk and its judge, with no VoiceOver and no browser.

The walk (walkAll in web_tests/vo/i15_vo_walks.js) is run with node on the
clock of tool/test_vo_listener.py, on made-up phrases and readings, with each
call it awaits slow or failing in turn, through the attempt log the spec uses
(web_tests/vo/vo_attempts.js); the lines it prints, and those of a passing
retry, are fed to tool/voiceover_web.py. Whatever was wrong before a failure
must fail the run; what was right is incomplete and rescued by the retry.
That the listening itself has no gap is test_vo_listener.py's."""
import json
import math
import os
import random
import re
import subprocess
import sys
import unittest

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from test_vo_listener import STAND_IN  # noqa: E402
from test_voiceover_web_attempt_records import NODE, VO, generate, result, retried, voiceover_web  # noqa: E402

SPEECH_END = os.path.join(VO, "speech_end.js")
WALKS = os.environ.get("I15_WALKS", os.path.join(VO, "i15_vo_walks.js"))
WRONG = "Back button"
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
         # A selected radio button's, as F18's first recording heard it, and
         # the same forms for a tab, which no recording holds yet.
         "You are currently on a selected radio button, 4 of 5.",
         "You are currently on a tab, 2 of 3. To click this tab, press Control-Option-Space.",
         "You are currently on a tab, 2 of 3, inside of web content." + LEAVE,
         "You are currently on a selected tab, 2 of 3. To click this tab, press Control-Option-Space.",
         "You are currently on a selected tab, 2 of 3, inside of web content." + LEAVE,
         "You are currently on a tab, 2 of 3, inside of a tab group.",
         "You are currently in a tab panel, inside of web content." + LEAVE,
         # A list's hint names two key commands (S08's recording).
         "To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow.",
         "To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow",
         "You are currently on a list, inside of web content. To move between items in this list, press "
         "Control-Option-Right Arrow or Control-Option-Left Arrow." + LEAVE,
         "You are currently on a radio button, 3 of 5. To select this option, press Control-Option-Space. "
         "Press Control-Option-Command-Slash to bring up the more content menu."]
NOTIFICATION = "Claude, Done, all finished group To open the notifications menu, press Control-Option-N."
MIXED = "Claude, Review complete, Orders button"
SLUGS = ["good-navigation-bar", "bad-order-changes", "bad-no-current", "bad-no-bypass"]


def pairs(ones, others):
    """Each of `ones` with its own of `others`: as many of the one as of the other (zip's `strict` needs Python 3.10)."""
    ones, others = list(ones), list(others)
    if len(ones) != len(others):
        raise ValueError(f"{len(ones)} and {len(others)}")
    return list(zip(ones, others))


def node(script):
    code = f"import * as w from {json.dumps(WALKS)};\n" + script
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, check=True, timeout=300)
    return out.stdout.strip()


def judge(slug, row, phrases, before=None, unread=None):
    return judge_each([[slug, row, phrases, before, unread]])[0]


def judge_each(cases):
    """The verdict of judge() on each [slug, row, phrases, before, unread], in one run of node."""
    return json.loads(node(f"console.log(JSON.stringify({json.dumps(cases)}.map(([s, r, h, b = null, u = null]) => w.judge(s, r, h, w.kindBefore(s, r, b), u).verdict)));"))


def judge_so_far(slug, row, phrases):
    return node(f"console.log(w.judgeSoFar({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(phrases)}).verdict);")


EXPECTED = json.loads(node("console.log(JSON.stringify(w.EXPECTED));")) if NODE else {}

HERE = "You are currently on a %s, inside of web content." + LEAVE
SELECTABLE = ["selectable text"]
BUTTON = ["button"]
# A tab's, as all three recordings heard them, are in roles(). These are not, or
# are so of another tab.
TABS = [f"{state}tab, group, {place} of 3" for state in ("", "selected ") for place in (1, 2, 3)]
NO_TAB = ["tab", "tab, 2 of 3", "tab, group", "tab, 2 of 3, group", "tab group", "button, group", "group", "option", "selected tab", "selected tab, 1 of 3", "selected tab, group"]
ROLES = {*SELECTABLE, *BUTTON, *TABS, *NO_TAB, "heading level 1", "heading level 2", "navigation", "slider", "radio button, 3 of 5"}
# Roles of two words or more, which no stop here has but for "tab group": a
# pattern that takes the first word alone leaves the rest as speech.
# "selectable list item" (I16), "selected radio button, 1 of 4" (I13) and
# "empty group" are recorded.
WHOLE = ["selectable list item", "list item", "selected radio button, 1 of 4", "empty group", "clickable text", "clickable group",
         "selectable button", "text element", "text area", "tab group", "selected tab group", "tab panel", "tab button",
         "radio group", "navigation landmark", *TABS]
ROLES |= {*WHOLE}


# What VoiceOver's sentences on how to act name, by the role: recorded, but
# for "this tab" and a link's, which are in VoiceOver's own strings only ("this
# option" is the one for a radio button, F18, and for a tab that is not selected).
DO = "press Control-Option-Space."
ACTIONS = {f"To click this button, {DO}": "button", f"To click this link, {DO}": "link", f"To select this option, {DO}": "option",
           f"To select this tab, {DO}": "tab", f"To select or deselect this checkbox, {DO}": "checkbox",
           f"To toggle this switch, {DO}": "switch", f"To choose this menu item, {DO}": "menu item",
           "To start interacting with the slider, press Control-Option-Shift-Down Arrow.": "slider",
           "To move between items in this list, press Control-Option-Right Arrow or Control-Option-Left Arrow.": "list",
           f"To expand or collapse the contents of this item, {DO}": "item", f"To display a list of options, {DO}": "pop up button",
           "To exit this table, press Control-Option-Shift-Up Arrow.": "table",
           # What is round the stop.
           "To exit this web area, press Control-Option-Shift-Up Arrow.": None,
           "To exit this group, press Control-Option-Shift-Up Arrow.": None,
           "To interact with items in this group, press Control-Option-Shift-Down Arrow.": None}

NEUTRAL = "To exit this group, press Control-Option-Shift-Up Arrow."


def roles(slug, row):
    """The roles a hint may name after the row's own speech, or late."""
    if row == "title":
        return SELECTABLE if slug == "bad-no-bypass" else ["heading level 1"]
    if row in ("text", "count"):
        return SELECTABLE
    if row == "action":
        return BUTTON
    if row == "home" and slug != "bad-no-bypass":
        return ["navigation"]
    selected = row in ("home", "entered") or row in ("opened", "back") and slug in ("good-navigation-bar", "bad-no-bypass")
    place = 1 if row in ("home", "entered") else 3 if row in ("account", "after") else 2
    return BUTTON if slug == "bad-no-current" else [f"selected tab, group, {place} of 3"] if selected else [f"tab, group, {place} of 3", "option"]


def hint(slug, row):
    """The hint of the row's own stop."""
    return HERE % roles(slug, row)[0]


@unittest.skipUnless(NODE, "needs node")
class WholePhrasesOnly(unittest.TestCase):
    def test_every_row_is_right_as_listed_and_wrong_with_anything_else(self):
        for slug in SLUGS:
            for row, lists in EXPECTED[slug].items():
                for phrases in lists:
                    with self.subTest(slug=slug, row=row):
                        self.assertEqual(judge(slug, row, phrases, HINT, 200), "right")
                        # A hint is not speech; and alone it is no silence.
                        self.assertEqual(judge(slug, row, phrases + [hint(slug, row)], HINT, 200), "right" if phrases else "incomplete")
                        self.assertEqual(judge(slug, row, phrases + ["Back button"]), "wrong")
                        for i, phrase in enumerate(phrases):
                            longer = phrases[:i] + [phrase + " zebra"] + phrases[i + 1:]
                            self.assertEqual(judge(slug, row, longer), "wrong")
                        if [] not in lists:
                            self.assertEqual(judge(slug, row, []), "wrong")

    def test_each_defect_heard_as_right_is_wrong(self):
        # What the good example says, in the bad one's row, and the reverse.
        for slug, row in [("bad-order-changes", "opened"), ("bad-order-changes", "back"), ("bad-no-current", "entered"),
                          ("bad-no-current", "opened"), ("bad-no-current", "back"), ("bad-no-bypass", "title")]:
            with self.subTest(slug=slug, row=row):
                good, bad = EXPECTED["good-navigation-bar"][row][-1], EXPECTED[slug][row][-1]
                self.assertNotEqual(good, bad)
                self.assertEqual(judge(slug, row, good), "wrong")
                self.assertEqual(judge("good-navigation-bar", row, bad), "wrong")

    def test_the_order_of_the_stops(self):
        for slug in SLUGS:
            rows = list(EXPECTED[slug])
            before = rows.index("home") < rows.index("title")
            self.assertEqual(before, slug == "bad-no-bypass", slug)
            self.assertEqual(rows[-4:], ["focused", "opened", "after", "back"], slug)

    def test_what_the_page_must_show_after_each_row(self):
        states = json.loads(node(
            "console.log(JSON.stringify(Object.fromEntries(w.ALL.map((s) => [s, Object.fromEntries(Object.keys(w.EXPECTED[s]).map((r) => [r, w.stateOf(s, r)]))]))));"))
        home, orders = {"page": "Home", "title": "Home"}, {"page": "Orders", "title": "Orders"}
        for slug in SLUGS:
            expected = {row: home for row in EXPECTED[slug]}
            expected.update({"focused": {**home, "focus": "Orders"}, "after": orders, "back": orders,
                             "opened": {**orders, "focus": "Home" if slug == "bad-order-changes" else "Orders"}})
            self.assertEqual(states[slug], expected, slug)

    def test_the_state_of_what_was_opened_is_required_whole_after_it(self):
        # `opened` may be silent, or "selected" alone; `back` may not.
        self.assertEqual({s: EXPECTED[s]["back"] for s in SLUGS}, {
            "good-navigation-bar": [["Orders selected tab, 2 of 3"]], "bad-order-changes": [["Home tab, 2 of 3"]],
            "bad-no-current": [["Orders button"]], "bad-no-bypass": [["Orders selected tab, 2 of 3"]]})
        for slug, phrase in [("good-navigation-bar", "Orders tab, 2 of 3"), ("good-navigation-bar", "Orders selected"),
                             ("bad-order-changes", "Home selected tab, 2 of 3"), ("bad-order-changes", "Orders tab, 2 of 3"),
                             ("bad-no-current", "Orders current item button"), ("bad-no-bypass", "Orders tab, 2 of 3")]:
            with self.subTest(slug=slug, phrase=phrase):
                self.assertEqual(judge(slug, "back", [phrase]), "wrong")


# Home's words, both as heard at `entered` and as heard where no landmark is.
HOMES = {"good-navigation-bar": ["Home selected tab, group, 1 of 3", "Home selected tab, 1 of 3"], "bad-no-current": ["Home button"]}
HOMES["bad-order-changes"] = HOMES["good-navigation-bar"]
# The forms that were allowed as guesses until the first two recordings, and
# that neither heard: by row, in each example given.
PLAIN = "Home selected tab, 1 of 3"
ORDERS = "Orders tab, 2 of 3"
CUT = [(slug, "home", phrases) for slug, home in [("good-navigation-bar", PLAIN), ("bad-order-changes", PLAIN), ("bad-no-current", "Home button")]
       for phrases in (["navigation", home], [f"navigation {home}"], [f"{home} navigation"], [home])]
CUT += [(slug, "entered", [PLAIN]) for slug in ("good-navigation-bar", "bad-order-changes")]
CUT += [(slug, "opened", phrases) for slug in ("good-navigation-bar", "bad-no-bypass")
        for phrases in ([], ["selected Orders tab"], [f"selected {ORDERS}"], ["Orders"], ["Orders selected tab, 2 of 3"])]
CUT += [("bad-order-changes", "opened", []), ("bad-order-changes", "opened", ["Home tab, 2 of 3"]), ("bad-no-current", "opened", ["Orders button"])]
CUT += [("bad-no-bypass", "focused", phrases) for phrases in ([f"{ORDERS} tab group"], [f"{ORDERS} group"], ["tab group", ORDERS], ["group", ORDERS])]


@unittest.skipUnless(NODE, "needs node")
class EachFormIsRightInItsOwnRowsOnly(unittest.TestCase):
    def only_in(self, phrases, where, before=HINT):
        rows = [(slug, row) for slug in SLUGS for row in EXPECTED[slug]]
        for at, verdict in zip(rows, judge_each([[*at, phrases, before, 200] for at in rows])):
            with self.subTest(at=at, phrases=phrases):
                self.assertEqual(verdict, "right" if at in where else "wrong")

    def test_every_row_has_one_form(self):
        self.assertEqual({len(lists) for rows in EXPECTED.values() for lists in rows.values()}, {1})

    def test_each_form_that_was_not_heard_is_wrong(self):
        self.assertEqual(len(CUT), 31)
        # After a hint that none of these stops gives.
        for (slug, row, phrases), verdict in zip(CUT, judge_each([[*at, HERE % "slider"] for at in CUT])):
            with self.subTest(slug=slug, row=row, phrases=phrases):
                self.assertEqual(verdict, "wrong")

    def test_silence(self):
        # After a hint that no stop here gives.
        self.only_in([], [("bad-no-current", "opened")], before=HERE % "slider")

    def test_what_is_said_as_a_destination_is_selected(self):
        self.only_in(["selected"], [("good-navigation-bar", "opened"), ("bad-no-bypass", "opened")])
        self.only_in(["Home"], [("bad-order-changes", "opened"), ("bad-no-bypass", "title")])

    def test_the_navigation_landmark(self):
        self.only_in(["navigation"], [(s, "home") for s in SLUGS if s != "bad-no-bypass"])
        self.only_in([PLAIN], [("bad-no-bypass", "home")])
        self.only_in(["Home button"], [("bad-no-current", "entered")])
        for other in ("end of navigation", "navigation landmark", "Main navigation"):
            self.only_in([other], [])

    def test_the_group_in_homes_own_words(self):
        self.only_in(["Home selected tab, group, 1 of 3"], [("good-navigation-bar", "entered"), ("bad-order-changes", "entered")])
        for other in ("Orders tab, group, 2 of 3", "Home tab, group, 1 of 3", "Home selected tab, group, 2 of 3", "Home selected tab, group"):
            self.only_in([other], [])

    def test_the_whole_of_the_opened_destination(self):
        self.only_in(["Orders selected tab, 2 of 3"], [(s, "back") for s in ("good-navigation-bar", "bad-no-bypass")])
        self.only_in(["Home tab, 2 of 3"], [("bad-order-changes", "back")])
        self.only_in(["Orders button"], [("bad-no-current", r) for r in ("orders", "focused", "back")])

    def test_the_tab_as_it_was(self):
        self.only_in([ORDERS], [(s, r) for s in SLUGS if s != "bad-no-current" for r in ("orders", "focused")])

    def test_two_forms_together(self):
        for heard in (["selected", "Orders selected tab, 2 of 3"], ["selected", "selected"]):
            self.only_in(heard, [])


@unittest.skipUnless(NODE, "needs node")
class WhatIsNotThePagesSpeech(unittest.TestCase):

    def test_no_row_requires_the_phrase_of_the_row_before_it(self):
        # Words said again with nothing read between are not heard as new.
        for slug in SLUGS:
            rows = list(EXPECTED[slug].items())
            for (_, before), (row, lists) in zip(rows, rows[1:]):
                with self.subTest(slug=slug, row=row):
                    if [] not in lists:
                        self.assertFalse({p for one in lists for p in one} & {p for one in before for p in one})

    def test_hints_are_taken_out_and_never_stand_in_for_speech(self):
        # Before the row's own speech: there it may be the row before's.
        for hint_ in HINTS:
            with self.subTest(hint=hint_):
                self.assertEqual(judge("good-navigation-bar", "text", [hint_, "Two parcels are on their way."]), "right")
                self.assertEqual(judge("good-navigation-bar", "text", [hint_]), "incomplete")
                self.assertEqual(judge("good-navigation-bar", "orders", ["Orders button " + hint_]), "wrong")
                self.assertEqual(judge("good-navigation-bar", "orders", [hint_ + " Orders tab, 2 of 3"]), "right")
                self.assertEqual(judge("good-navigation-bar", "orders", [hint_ + " Orders button"]), "wrong")

    def test_a_hint_after_the_rows_speech_names_the_rows_own_role(self):
        cases, want = [], []
        for slug in SLUGS:
            for row, lists in EXPECTED[slug].items():
                hints = [(HERE % role, role in roles(slug, row)) for role in sorted(ROLES)]
                hints += [(text, role is None or role in roles(slug, row)) for text, role in ACTIONS.items()]
                for help_, ok in hints:
                    for heard in lists:
                        if not heard:
                            # Only a hint, whatever role it names.
                            cases.append([slug, row, [help_], [], HINT])
                            want.append("incomplete")
                            cases.append([slug, row, [], [help_], HINT])
                            want.append("incomplete")
                            continue
                        hinted = [f"{HINT} {heard[0]}", *heard[1:]]
                        for phrases, late in [([*heard, help_], []), ([*heard[:-1], f"{heard[-1]} {help_}"], []),
                                              ([*hinted[:-1], f"{hinted[-1]} {help_}"], []),
                                              ([HINT, *heard, NEUTRAL, help_], []), (heard, [help_]),
                                              ([*heard, NOTIFICATION, help_], [])]:
                            cases.append([slug, row, phrases, late, HINT])
                            want.append("right" if ok else "wrong")
                        # Before it, or so far.
                        cases.append([slug, row, [help_, *heard], [], HINT])
                        want.append("right")
        got = json.loads(node(f"console.log(JSON.stringify({json.dumps(cases)}.map(([s, r, h, l, b]) => "
                              "w.lateVerdict(s, r, h, w.judge(s, r, h, w.kindBefore(s, r, b ?? null)), l).verdict)));"))
        self.assertGreater(len(cases), 3000)
        self.assertEqual([], [(c, g) for c, g, w in zip(cases, got, want) if g != w][:3])

    def test_a_role_of_two_words_is_not_cut_in_two(self):
        said = [f"You are currently {at} {'an' if role[0] == 'e' else 'a'} {role}{place}{stop}" for at in ("on", "in") for role in WHOLE
                for place in ("", ", inside of web content", ", inside of a list item", ", inside of an empty group") for stop in (".", "")]
        got = json.loads(node(f"console.log(JSON.stringify({json.dumps(said)}.map((h) => [w.speech(h), w.speech(h + ' Orders button')])));"))
        self.assertEqual([], [(h, g) for h, g in zip(said, got) if g != ["", "Orders button"]][:3])

    def test_a_list_items_hint_names_the_wrong_role_at_every_stop(self):
        # As I16 heard it: on a text in a list item, which no stop here is.
        said = "You are currently on a selectable list item."
        for slug in SLUGS:
            for row, lists in EXPECTED[slug].items():
                with self.subTest(slug=slug, row=row):
                    got = json.loads(node(f"console.log(JSON.stringify(w.judge({json.dumps(slug)}, {json.dumps(row)}, "
                                          f"{json.dumps([*lists[-1], said])}, w.BEFORE.hint)));"))
                    if not lists[-1]:
                        self.assertEqual(got["verdict"], "incomplete")  # a hint alone
                        continue
                    self.assertEqual(got["verdict"], "wrong")
                    self.assertIn('a hint for "selectable list item" where the stop is', got["reason"])

    def test_a_sentence_on_how_to_act_names_a_role_too(self):
        click, option = f"To click this button, {DO}", f"To select this option, {DO}"
        text = "Two parcels are on their way."
        for slug, row, heard, verdict in [
                ("good-navigation-bar", "text", [text, click], "wrong"), ("good-navigation-bar", "text", [f"{text} {click}"], "wrong"),
                ("good-navigation-bar", "text", [text, f"{HERE % 'selectable text'} {click}"], "wrong"),
                ("good-navigation-bar", "text", [click, text], "right"), ("good-navigation-bar", "text", [click], "incomplete"),
                ("good-navigation-bar", "action", ["Track parcels button", click], "right"),
                ("good-navigation-bar", "orders", ["Orders tab, 2 of 3", click], "wrong"),
                ("good-navigation-bar", "orders", ["Orders tab, 2 of 3", option], "right"),
                ("good-navigation-bar", "back", ["Orders selected tab, 2 of 3", option], "wrong"),
                ("good-navigation-bar", "entered", ["Home selected tab, group, 1 of 3", option], "wrong"),
                ("bad-no-current", "orders", ["Orders button", option], "wrong"),
                ("bad-no-current", "orders", ["Orders button", click], "right")]:
            with self.subTest(slug=slug, row=row, heard=heard):
                self.assertEqual(judge(slug, row, heard), verdict)

    def test_a_hint_for_another_role_is_wrong_before_the_row_closes(self):
        for heard, verdict in [(["Orders tab, 2 of 3", HERE % "slider"], "wrong"), ([HERE % "slider"], "incomplete"),
                               (["Orders tab, 2 of 3", HERE % "tab, group, 2 of 3"], "incomplete"),
                               (["Orders tab, 2 of 3", HERE % "selected tab, group, 2 of 3"], "wrong")]:
            self.assertEqual(judge_so_far("good-navigation-bar", "orders", heard), verdict)

    def test_silence_is_right_only_where_a_phrase_said_again_would_be_new(self):
        for before in HINTS:
            with self.subTest(before=before):
                self.assertEqual(judge("bad-no-current", "opened", [], before, 200), "right")
        # An empty read: the same words after it are new.
        self.assertEqual(judge("bad-no-current", "opened", [], ""), "right")
        for before in [None, "Back button", "Orders button", "Orders tab, 2 of 3", "Orders button " + HERE % "button"]:
            self.assertEqual(judge("bad-no-current", "opened", [], before, 200), "incomplete")
        # After a hint, never without a measured time.
        got = json.loads(node("console.log(JSON.stringify([undefined, null, NaN, Infinity, -1, 0, 0.5, '200', [200], {}, true].map("
                              f"(ms) => w.judge('bad-no-current', 'opened', [], w.BEFORE.ownHint, ms))));"))
        self.assertEqual(len(got), 11)
        for one in got:
            self.assertEqual(one["verdict"], "incomplete")
            self.assertIn("how far apart the reads were was not measured", one["reason"])
        # A wrong phrase is wrong whatever was read before.
        self.assertEqual(judge("bad-no-current", "opened", ["Back button"], "Orders button"), "wrong")
        # Where something must be said, silence is wrong after all of these.
        for slug in ("good-navigation-bar", "bad-order-changes", "bad-no-bypass"):
            for before in [None, "", "Orders tab, 2 of 3", HERE % "button"]:
                self.assertEqual(judge(slug, "opened", [], before), "wrong")

    def test_the_hint_of_the_row_before_is_not_this_rows_speech(self):
        # It can be the first thing heard on a row: shown, not judged, and
        # nothing in the place of the row's own speech.
        for slug in SLUGS:
            for row, lists in EXPECTED[slug].items():
                with self.subTest(slug=slug, row=row):
                    self.assertEqual(judge(slug, row, [HINT] + lists[-1], HINT), "right" if lists[-1] else "incomplete")

    def test_silence_after_a_hint_that_the_stop_gives_too_is_incomplete(self):
        cases, want = [], []
        for slug in SLUGS:
            for row, lists in EXPECTED[slug].items():
                if [] in lists:
                    continue
                for role in sorted(ROLES):
                    cases.append([slug, row, [], HERE % role])
                    want.append("incomplete" if role in roles(slug, row) else "wrong")
                # No hint, no hint of a place, or one with words; and a phrase that is wrong whatever came before.
                for heard, before in ([], None), ([], ""), ([], own(slug, row)), ([], NOTIFICATION), \
                        ([], NEUTRAL), ([], f"{own(slug, 'title')} {hint(slug, row)}"), ([WRONG], hint(slug, row)):
                    cases.append([slug, row, heard, before])
                    want.append("wrong")
        self.assertEqual([], [(c, g) for c, g, w in zip(cases, judge_each(cases), want) if g != w][:3])

    def test_only_a_hint_or_a_notification_is_incomplete(self):
        # Also where nothing at all is right.
        cases = [[slug, row, heard, HINT] for slug in SLUGS for row in EXPECTED[slug]
                 for heard in ([HINTS[1]], [NOTIFICATION], [HINT, NOTIFICATION])]
        for case, verdict in zip(cases, judge_each(cases)):
            with self.subTest(case=case):
                self.assertEqual(verdict, "incomplete")

    def test_where_the_cursor_is_after_home(self):
        good, landmark, stop, lost = "good-navigation-bar", "landmark", "stop", "null"
        # At `home` all but the landmark alone is wrong, but the walk must know where it is.
        said = [(slug, "home", heard, stop) for slug, homes in HOMES.items() for home in homes for heard in (
            ["navigation", home], [home], [f"navigation {home}"], [f"{home} navigation"], ["navigation", f"Claude, Done, {home}"], [NOTIFICATION, home])]
        for slug, row, heard, where in said + [
                (good, "home", ["navigation"], landmark), (good, "home", [HINT, "navigation", HERE % "navigation"], landmark),
                (good, "home", ["navigation", MIXED], lost), (good, "home", ["navigation", NOTIFICATION], lost),
                (good, "home", [NOTIFICATION, "navigation"], lost), (good, "home", [NOTIFICATION], lost),
                (good, "home", ["Claude, Done, all finished navigation"], lost), (good, "home", [HERE % "navigation"], lost),
                (good, "home", [], lost), (good, "orders", [NOTIFICATION], stop), (good, "entered", ["navigation"], stop),
                ("bad-no-bypass", "home", ["navigation"], stop), ("bad-no-bypass", "home", [], stop)]:
            with self.subTest(slug=slug, row=row, heard=heard):
                self.assertEqual(node(f"console.log(w.placeAfter({json.dumps(slug)}, {json.dumps(row)}, {json.dumps(heard)}));"), where)

    def test_the_silent_row_is_followed_by_one_that_must_speak(self):
        silent = [(s, r) for s in SLUGS for r, lists in EXPECTED[s].items() if [] in lists]
        self.assertEqual(silent, [("bad-no-current", "opened")])


@unittest.skipUnless(NODE, "needs node")
class WrongIsFinal(unittest.TestCase):
    def test_a_stray_phrase_is_wrong_so_far_whatever_follows(self):
        for later in ([], [HINT], [NOTIFICATION], [MIXED], ["Orders tab, 2 of 3"]):
            with self.subTest(later=later):
                self.assertEqual(judge_so_far("good-navigation-bar", "orders", ["Orders button"] + later), "wrong")
                self.assertEqual(judge("good-navigation-bar", "orders", ["Orders button"] + later), "wrong")

    def test_a_stray_phrase_after_a_mixed_one_is_wrong(self):
        self.assertEqual(judge("good-navigation-bar", "orders", [MIXED, "Back button"]), "wrong")
        self.assertEqual(judge_so_far("good-navigation-bar", "orders", [MIXED, "Back button"]), "wrong")

    def test_missing_speech_is_judged_only_when_the_capture_ends(self):
        self.assertEqual(judge_so_far("good-navigation-bar", "orders", []), "incomplete")
        self.assertEqual(judge("good-navigation-bar", "orders", []), "wrong")

    def test_notifications(self):
        right = ["Orders tab, 2 of 3"]
        self.assertEqual(judge("good-navigation-bar", "orders", right + [NOTIFICATION]), "right")
        self.assertEqual(judge("good-navigation-bar", "orders", right + [MIXED]), "incomplete-notification")
        self.assertEqual(judge("good-navigation-bar", "orders", [MIXED] + right), "incomplete-notification")

    def test_a_phrase_too_many_is_wrong_after_a_notification_too(self):
        right = ["Orders tab, 2 of 3"]
        for heard in (right + right, [MIXED] + right + right, right + [MIXED] + right, [NOTIFICATION] + right + right):
            with self.subTest(heard=heard):
                self.assertEqual(judge("good-navigation-bar", "orders", heard), "wrong")
                self.assertEqual(judge_so_far("good-navigation-bar", "orders", heard), "wrong")


@unittest.skipUnless(NODE, "needs node")
class CommandsAndLateSpeech(unittest.TestCase):
    def test_every_command_returns_once_its_key_is_sent(self):
        self.assertEqual(json.loads(node(
            "const sent = []; let row; const say = (what) => async (o) => sent.push([row, what, o]);\n"
            "const vo = { next: say('next'), previous: say('previous'), act: say('act') };\n"
            "for (const s of w.ALL) for (row of w.rowsOf(s)) await w.commandOf(row, vo, () => say('focus')(null))();\n"
            "console.log(JSON.stringify([...new Set(sent.map(([r, ...x]) => JSON.stringify(['focused', 'opened', 'back'].includes(r) ? [r, ...x] : x)))].sort()));")),
            ['["back","previous",{"capture":false}]', '["focused","focus",null]', '["next",{"capture":false}]',
             '["opened","act",{"capture":false}]'])

    def test_focus_is_the_command_of_the_row_focused(self):
        self.assertEqual(node("const f = () => {}; console.log(w.commandOf('focused', {}, f) === f);"), "true")

    def test_the_spec_sends_no_command_of_its_own(self):
        with open(os.path.join(VO, "i15_navigation_structure_vo.spec.js"), encoding="utf-8") as f:
            spec = f.read()
        self.assertNotRegex(spec, r"voiceOver\.\w+\(")
        # Nor a lookup of its own that focuses a control: each is in the walks
        # file, with a limit of ten seconds (the web spec tries them with the
        # tooltips open).
        self.assertNotIn(".focus(", spec)
        self.assertEqual(spec.count("back: () => focusBack(page),"), 1)
        # The click that opens the app is the walk's too, and no wait of
        # another kind is left.
        self.assertRegex(spec, r"open: async \(\) => \{\n +await part\(page, slug, 'open'\)\.click\(")
        self.assertEqual(spec.count(".click("), 1)
        self.assertNotIn("waitUntilQuiet", spec)
        self.assertEqual(spec.count("() => focusOrders(page)"), 1)

    def test_a_control_is_looked_for_ten_seconds_at_most_and_back_with_the_pointer_away(self):
        self.assertEqual(json.loads(node(
            "const asked = [];\n"
            "const found = (names) => ({ or: (o) => found([...names, ...o.names]), names, focus: async (o) => { asked.push(['focus', names, o]); } });\n"
            "const page = { mouse: { move: async (...at) => { asked.push(['pointer', ...at]); } }, getByRole: (r, o) => found([[r, o]]) };\n"
            "await w.focusBack(page); await w.focusOrders(page);\n"
            "console.log(JSON.stringify(asked));")),
            [["pointer", 500, 600], ["focus", [["button", {"name": "Back"}]], {"timeout": 10000}],
             ["focus", [["tab", {"name": "Orders", "exact": True}], ["button", {"name": "Orders", "exact": True}]], {"timeout": 10000}]])

    def test_the_longest_walk_has_room_in_the_tests_time(self):
        with open(os.path.join(VO, "i15_navigation_structure_vo.spec.js"), encoding="utf-8") as f:
            spec = f.read()
        limit = math.prod(int(n) for n in re.search(r"^const LIMIT_MS = ([\d *]+);$", spec, re.M).group(1).split("*"))
        self.assertEqual(spec.count("test.setTimeout(LIMIT_MS);"), 1)
        # `entered` is a row of its own: 12 in the examples with a landmark.
        self.assertEqual(max(len(rows) for rows in EXPECTED.values()), 12)
        for slug, rows in EXPECTED.items():
            said = ["Back button", "Back button", *(max((" ".join(one) for one in lists), key=len) for lists in rows.values())]
            waits, listened = json.loads(node(
                f"const {{ longestWait }} = await import({json.dumps(SPEECH_END)});\n"
                f"console.log(JSON.stringify([longestWait({json.dumps(said)}), {json.dumps(list(rows))}.reduce((n, r) => n + w.listenMs(r), 0)]));"))
            # No hint at all; 30 s for the start of VoiceOver and the page, 35
            # for the click, what it opens and the two lookups, 5 more after
            # `focused`, and 2 s a row for its move and its readings. And room
            # for a notification of 200 characters.
            most = 30000 + 35000 + listened + waits + 5000 + 2000 * len(rows)
            with self.subTest(slug=slug, most=most):
                self.assertLessEqual(most, 252000)
                self.assertLessEqual(most + 3000 + 75 * 200, limit)

    def late(self, heard, late):
        return node("const h = %s; const l = %s; const [s, r] = ['good-navigation-bar', 'orders'];\n"
                    "console.log(w.lateVerdict(s, r, h, w.judge(s, r, h), l).verdict);" % (json.dumps(heard), json.dumps(late)))

    def test_late_speech_makes_a_row_worse_and_never_better(self):
        right = ["Orders tab, 2 of 3"]
        self.assertEqual(self.late(right, []), "right")
        self.assertEqual(self.late(right, [HERE % "tab, group, 2 of 3"]), "right")
        for other in ("tab, group, 3 of 3", "selected tab, group, 2 of 3"):
            self.assertEqual(self.late(right, [HERE % other]), "wrong")
        self.assertEqual(self.late(right, [HINT]), "wrong")
        self.assertEqual(self.late(right, [NOTIFICATION]), "right")
        self.assertEqual(self.late(right, [MIXED]), "incomplete-notification")
        self.assertEqual(self.late(right, ["Orders button"]), "wrong")
        self.assertEqual(self.late(right, right), "wrong")
        self.assertEqual(self.late(right + [MIXED], ["Orders button"]), "wrong")
        # A row that was right for its silence, and then a hint or a
        # notification, or words.
        for late, verdict in [(HERE % "button", "incomplete"), (HERE % "slider", "incomplete"), (NOTIFICATION, "incomplete"), (MIXED, "incomplete-notification"),
                              ("Orders button", "wrong"), ("Back button", "wrong")]:
            with self.subTest(late=late):
                self.assertEqual(node("console.log(w.lateVerdict('bad-no-current', 'opened', [], w.judge("
                                      f"'bad-no-current', 'opened', [], w.BEFORE.ownHint, 200), [{json.dumps(late)}]).verdict);"), verdict)
        # What the row missed, said after it.
        self.assertEqual(self.late([], right), "wrong")
        # Silence, and then only a hint, of whatever role, or a notification.
        for hints in ([HERE % "tab, group, 2 of 3"], [HINT], [HERE % "tab, group, 2 of 3", HINT], [NOTIFICATION], [NOTIFICATION, HINT]):
            self.assertEqual(self.late([], hints), "incomplete")
        for heard in (["Orders button"], [HINT, "Orders button"], ["Orders button", HINT]):
            self.assertEqual(self.late([], heard), "wrong")
        self.assertEqual(self.late([HINT], right), "incomplete")

    def test_hints_in_time_and_late_are_no_page_speech(self):
        # Of whatever role, in every row, `opened` too. With a false phrase
        # in time or late, or a hint for another role after the row's own
        # words, the row is wrong all the same.
        short, other = HERE % "button", HERE % "slider"
        cases = []
        for slug in SLUGS:
            for row in EXPECTED[slug]:
                words = own(slug, row) or "Orders button"
                spoken = [] not in EXPECTED[slug][row]
                for heard, late in (([short], [HINT]), ([NOTIFICATION], [HINT]), ([NOTIFICATION], [other]), ([HINT], [NOTIFICATION, other]),
                                    ([short, NOTIFICATION], [HINT])):
                    cases += [[slug, row, heard, late, "incomplete"], [slug, row, heard, [*late, words], "incomplete" if spoken else "wrong"],
                              [slug, row, heard, [*late, WRONG + "!"], "wrong"], [slug, row, heard, [WRONG + "!", *late], "wrong"],
                              [slug, row, [*heard, WRONG + "!"], late, "wrong"], [slug, row, heard, [words, other], "wrong"],
                              [slug, row, [*heard, words], [other], "wrong"]]
        got = json.loads(node("console.log(JSON.stringify(%s.map(([s, r, h, l]) => w.lateVerdict(s, r, h, w.judge(s, r, h), l).verdict)));"
                              % json.dumps([c[:4] for c in cases])))
        for case, verdict in pairs(cases, got):
            with self.subTest(case=case):
                self.assertEqual(verdict, case[4])


@unittest.skipUnless(NODE, "needs node")
class AnAbortedRecordCarriesNoSpeech(unittest.TestCase):
    def test_no_error_is_quoted(self):
        for message in ['VoiceOver capture is not live: last phrase stayed "ZEBRA" after moving the cursor',
                        'VoiceOver did not go quiet within 10 seconds of focusing Back; it last said "ZEBRA"',
                        "AppleScript failed: ZEBRA", "VoiceOver's place after home is not known ZEBRA", "ZEBRA\nZEBRA"]:
            with self.subTest(message=message):
                line = node(f"console.log(w.abortedRecord('chromium', 'x', new Error({json.dumps(message)})));")
                self.assertTrue(line.startswith("I15VO chromium x [aborted] | "), line)
                self.assertNotIn("ZEBRA", line)

    def test_a_timeout_is_named(self):
        self.assertIn("locator.focus: Timeout 30000ms exceeded",
                      node("console.log(w.abortedRecord('chromium', 'x', 'locator.focus: Timeout 30000ms exceeded.'));"))

    def test_a_row_that_was_not_right_is_named_and_not_quoted(self):
        for slug in SLUGS:
            for row in EXPECTED[slug]:
                with self.subTest(slug=slug, row=row):
                    message = f'Error: {slug} {row}: "ZEBRA" is in none of\n\nexpect(received)'
                    self.assertEqual(node(f"console.log(w.abortedRecord('chromium', 'x', new Error({json.dumps(message)})));"),
                                     f"I15VO chromium x [aborted] | the row {slug}-{row} was not right: it says why")
        # The spec gives its check that message.
        with open(os.path.join(VO, "i15_navigation_structure_vo.spec.js"), encoding="utf-8") as f:
            self.assertIn("`${slug} ${row}: ${judged.reason}`", f.read())
        for other in ("good-navigation-bar zebra: x", "good-navigation-bar: x", "good-navigation-bar home"):
            self.assertIn("not recorded here", node(f"console.log(w.abortedRecord('chromium', 'x', new Error({json.dumps(other)})));"))

    def test_the_name_of_an_error_is_looked_past(self):
        for message, words in [("TimeoutError: locator.focus: Timeout 10000ms exceeded.\nZEBRA", "| locator.focus: Timeout 10000ms exceeded"),
                               ("\x1b[31mTimeoutError: locator.focus: Timeout 10000ms exceeded.\x1b[39m", "| locator.focus: Timeout 10000ms exceeded"),
                               ("Error: AppleScript failed: ZEBRA", "| AppleScript failed (its output not recorded)"),
                               ("Error: ZEBRA", "| stopped on an error not recorded here")]:
            with self.subTest(message=message):
                line = node(f"console.log(w.abortedRecord('chromium', 'x', new Error({json.dumps(message)})));")
                self.assertIn(words, line)
                self.assertNotIn("ZEBRA", line)


DOCS = os.path.join(os.path.dirname(VO), "..", "docs", "evidence")


def transcript(name):
    with open(os.path.join(DOCS, *name), encoding="utf-8") as f:
        return f.read()


# The mode of again() for the two recordings made before the walk measured how
# long nothing was read. Nothing else may use it.
BEFORE_READS_WERE_TIMED = "recorded before the reads were timed"
AGAIN = """
const same = (c, v) => v.verdict === c.was && v.reason === c.reason;
console.log(JSON.stringify(__CASES__.map((c) => {
  const told = w.readBack(c.reason);
  const ended = w.verdictOf({ ...c, ...told });
  if (__OLD__ && c.heard.length === 0 && c.reason === 'as expected'
    && w.verdictOf({ ...c, before: w.BEFORE.hint, unread: 1 }).verdict === 'right') {
    return { verdict: 'not measured', reason: 'as expected, but how far apart the reads were was not measured' };
  }
  // What the silence rests on is not in the record: it is as good as no reason.
  if (c.heard.length === 0 && told === null) return { verdict: 'incomplete', reason: null };
  if (!c.cut || same(c, ended)) return ended;
  // The row in which its attempt stopped: as it was judged before its wait was
  // over, or its capture. Never right so, and wrong only if it stays wrong.
  const open = [{ over: false }, { over: false, closed: false }].map((state) => w.verdictOf({ ...c, ...told, ...state }));
  return open.find((v) => same(c, v) && (v.verdict.startsWith('incomplete') || (v.verdict === 'wrong' && ended.verdict === 'wrong'))) ?? ended;
})));
"""


def recorded(text):
    """Every row of a transcript: what verdictOf takes, `was`, its status then, `reason`, `attempt` ("last" in the
    main tables), and `cut`, whether its attempt stopped in it. From the row alone, never from another."""
    shown, _, again = text.partition("## Retried")
    rows = [(slug, row, "last", None, None, spoken)
            for slug, row, spoken in re.findall(r"^\| `(%s)-(\w+)` \| (.*) \|$" % "|".join(SLUGS), shown, re.M)]
    stopped = set()
    for slug, row, table in re.findall(r"^### `(%s)(?:-(\w+))?` \(chromium\)\n(.*?)(?=^### |\Z)" % "|".join(SLUGS), again, re.M | re.S):
        for line in re.findall(r"^\| \d.*$", table, re.M):
            attempt, class_, raw, spoken = re.fullmatch(r"\| (\d+) \| (\w+)(?: \(([\w-]+)\))? \| (.*) \|", line).groups()
            if row:
                rows.append((slug, row, attempt, class_, raw or class_, spoken))
            else:
                assert (class_, raw) == ("incomplete", "aborted"), line
                stopped.add((slug, attempt))
    out = []
    for slug, row, attempt, class_, status, spoken in rows:
        said, state, was, reason = re.fullmatch(r"(.*?)(?: \[(page: [^\]]*)\])? \(([\w-]+): (.*)\)", spoken).groups()
        if attempt != "last":
            assert was == status and voiceover_web.CLASSES[was] == class_, (slug, row, attempt, class_, status, was)
        phrases = [] if said == "(nothing new)" else said.removeprefix("(nothing new) / ").split(" / ")
        out.append({"slug": slug, "row": row, "attempt": attempt, "was": was, "reason": reason,
                    "heard": [p for p in phrases if not p.startswith("[late] ")],
                    "late": [p.removeprefix("[late] ") for p in phrases if p.startswith("[late] ")],
                    "seen": dict(part.split(": ") for part in state.split("; ")) if state else {}})
    walks = {}
    for one in out:
        walks.setdefault((one["slug"], one["attempt"]), []).append(one)
    for (slug, attempt), walk in walks.items():
        # In the walk's order, `entered` left out where Home was heard already,
        # up to where the attempt stopped; and what a later attempt alone came
        # to is in the main tables only.
        names = [one["row"] for one in walk]
        if attempt != "last":
            whole = [row for row in EXPECTED[slug] if row != "entered" or row in names]
            assert names == whole[:len(names)] and (len(names) == len(whole) or slug in {s for s, _ in stopped}), (slug, attempt, names)
        for one in walk:
            one["cut"] = (slug, attempt) in stopped and one is walk[-1]
    return out


def again(rows, mode=None):
    """The verdict and reason of each of the rows, judged again."""
    assert mode in (None, BEFORE_READS_WERE_TIMED), mode
    return json.loads(node(AGAIN.replace("__CASES__", json.dumps(rows)).replace("__OLD__", json.dumps(mode is not None))))


def unlike(rows):
    """Those of the rows whose verdict and reason, judged again, are not the ones recorded."""
    return [(one, got) for one, got in pairs(rows, again(rows)) if [one["was"], one["reason"]] != [got["verdict"], got["reason"]]]


@unittest.skipUnless(NODE, "needs node")
class TheRecordings(unittest.TestCase):
    """The recordings, judged by the walk as it is now, from what they say."""

    FIRST = ("probes", "i15", "web-voiceover-first-recording.md")
    SECOND = ("probes", "i15", "web-voiceover-second-recording.md")
    PASSED = ("I15", "voiceover-web.md")

    def test_the_committed_transcript(self):
        text = transcript(self.PASSED)
        self.assertTrue(result(text).startswith("Result: PASS"))
        rows = recorded(text)
        self.assertEqual([(one["slug"], one["row"], one["was"]) for one in rows if one["attempt"] == "last"],
                         [(slug, row, "right") for slug in SLUGS for row in EXPECTED[slug]])
        self.assertEqual([], unlike(rows))

    def test_the_recordings_from_before_the_reads_were_timed(self):
        for name in (self.FIRST, self.SECOND):
            rows = recorded(transcript(name))
            self.assertEqual({one["slug"] for one in rows}, set(SLUGS))
            for mode, verdict in ((None, "incomplete"), (BEFORE_READS_WERE_TIMED, "not measured")):
                with self.subTest(name=name, mode=mode):
                    got = {(one["slug"], one["row"], one["attempt"]): v["verdict"] for one, v in pairs(rows, again(rows, mode))}
                    self.assertEqual({at: v for at, v in got.items() if v != "right"}, {("bad-no-current", "opened", "last"): verdict})

    def test_the_old_mode_is_asked_for_by_name_and_only_here(self):
        for mode in (True, "old", "", 0):
            with self.subTest(mode=mode), self.assertRaises(AssertionError):
                again([], mode)
        tool = os.path.dirname(os.path.abspath(__file__))
        for file in (WALKS, os.path.join(VO, "i15_navigation_structure_vo.spec.js"), os.path.join(VO, "vo_attempts.js"), os.path.join(tool, "voiceover_web.py"),
                     os.path.join(tool, "evidence.py"), os.path.join(tool, "techniques", "i15_navigation_structure.py")):
            with open(file, encoding="utf-8") as f:
                held = f.read()
            self.assertNotIn("BEFORE_READS_WERE_TIMED", held)
            self.assertNotIn(BEFORE_READS_WERE_TIMED, held)
        # It is for what was not measured, and lets nothing else pass.
        silent = next(one for one in recorded(transcript(self.SECOND)) if one["heard"] == [])
        self.assertEqual((silent["slug"], silent["row"]), ("bad-no-current", "opened"))
        for change in ({"heard": ["Orders button"]}, {"late": ["Orders button"]}, {"seen": {**silent["seen"], "page": "Home"}}, {"slug": "good-navigation-bar"},
                       {"reason": "as expected, with at most x ms unread"}):
            with self.subTest(change=change):
                self.assertIn(again([{**silent, **change}], BEFORE_READS_WERE_TIMED)[0]["verdict"], ("wrong", "incomplete"))

    def test_the_method_gives_the_limit(self):
        path = os.path.join(os.path.dirname(os.path.abspath(__file__)), "techniques", "i15_navigation_structure.py")
        with open(path, encoding="utf-8") as f:
            method = re.sub(r'"\n\s*"', "", f.read())
        self.assertNotIn("On `-opened` nothing new is right too", method)
        self.assertIn("Nothing new is right only on `bad-no-current-opened`", method)
        self.assertIn("less than %g s at a time" % (json.loads(node("console.log(w.WORDS_STAND_MS);")) / 1000), method)

    def test_what_was_wrong_in_the_first(self):
        rows = recorded(transcript(self.FIRST))
        old = [one["was"] for one in rows]
        self.assertEqual((len(rows), old.count("wrong"), old.count("right")), (152, 72, 80))
        # Every wrong row was one of a tab.
        self.assertEqual({one["row"] for one in rows if one["was"] != "right"}, {"home", "entered", "orders", "account", "focused", "after", "back"})

    def test_every_form_was_heard_in_each(self):
        for name in (self.FIRST, self.SECOND, self.PASSED):
            cases = [one for one in recorded(transcript(name)) if one["was"] in ("right", "wrong")]
            said = json.loads(node(f"console.log(JSON.stringify({json.dumps(cases)}.map((c) => w.heardOf([...c.heard, ...c.late]))));"))
            for slug in SLUGS:
                for row, lists in EXPECTED[slug].items():
                    with self.subTest(name=name, slug=slug, row=row):
                        self.assertEqual({json.dumps(p) for c, p in pairs(cases, said) if (c["slug"], c["row"]) == (slug, row)}, {json.dumps(one) for one in lists})


# A stand-in for Playwright's page, which counts its calls.
@unittest.skipUnless(NODE, "needs node")
class EachReadingIsOneBrowserCall(unittest.TestCase):
    def test_one_call_each(self):
        out = json.loads(node(
            "const calls = {};\n"
            "for (const name of ['page', 'title', 'focus']) {\n"
            "  let n = 0; const call = async () => { n += 1; };\n"
            "  const page = new Proxy({}, { get: () => call });\n"
            "  await w.observeOf(page)[name](); calls[name] = n;\n"
            "}\n"
            "const read = new Set(w.ALL.flatMap((s) => w.rowsOf(s).flatMap((r) => Object.keys(w.stateOf(s, r)))));\n"
            "console.log(JSON.stringify({ calls, read: [...read].sort() }));\n"))
        self.assertEqual(out["calls"], {"page": 1, "title": 1, "focus": 1})
        self.assertEqual(out["read"], ["focus", "page", "title"])


# For each scenario of a list, prints one line: runs the walk of one example
# on the clock of tool/test_vo_listener.py, then a retry in which everything
# is right. The scenario, by row: `phrases`, what the row says, one a poll
# from the end of its command (default: its form, and VoiceOver's hint on
# `focused`);
# `during`, what is said while its command still runs, which then
# takes one poll for each; `late`, what is said after its closing read;
# `failsAfter`, the row whose command fails once it has run so long, and
# `then`, what is said from then on; `delay`, for how long nothing is said;
# `state`, readings that are not as expected; `fail`, the number of the call
# that throws; `insert` and `slow` as the stand-in's; `at`, by row, [phrase, ms from the end of its
# command] pairs in place of `phrases`; `ticks`, whether the walk's clock moves
# on by 1 ms each time it is read; `slowReads`, by row, [ms from the end of its
# command, how long the first read that begins then takes, how many such];
# `deafAfter`, the row after whose
# page readings every read of VoiceOver fails. And `landmark`: VoiceOver's
# cursor goes from stop to stop, one a move, whatever row the walk takes it
# for, until Orders is given focus; "a stop": the navigation landmark is one
# before Home; "with Home": its word is said there, then Home's. `there` is
# what is said at the stop in Home's place (as `at`), if it is not that.
#
# `mode` "sweep" fails each call in turn. `seen` is the call that made the
# wrong observation `observe` names: the first read of a phrase from a row's
# command on, a reading, or the read that closed a row in which nothing was
# said. In each run it is looked for again, since a read or a wait that
# fails does not end a row.
#
# `mode` "moments" says `x` at every moment of the walk, with each command
# and reading slow and failing, and each read and wait failing (`polls`),
# and checks that it is in the record of one row, the right one, and that
# row wrong; or, with a button's hint as `x`, that a row is wrong only where
# it came late, or after the speech of a stop that is none (not in `fits`).
RUNNER = r"""
import * as w from __WALKS__;
import { keepAttempts } from __ATTEMPTS__;
import { speechEnd } from __SPEECH_END__;
__STAND_IN__
const HINT = __HINT__;
const OWN = __OWN__;
for (const sc of __SCENARIOS__) {
const slug = sc.slug;
const rows = Object.keys(w.EXPECTED[slug]);
const usual = (r) => w.EXPECTED[slug][r][0];
const HOME = __HOMES__[slug];
const AFTER = ['focused', 'opened', 'after', 'back'];
const stopsOf = () => {
  const own = (r) => [[w.EXPECTED[slug][r].at(-1)[0], 300]];
  const stops = { title: own('title'), text: own('text'), action: own('action'), count: own('count'),
    landmark: [['navigation', 300]], home: [[HOME?.[0], 300]], orders: own('orders'), account: own('account') };
  if (sc.landmark === 'with Home') { stops.home = [['navigation', 300], [HOME[0], 900]]; delete stops.landmark; }
  if (sc.there) stops[sc.landmark === 'with Home' ? 'home' : 'landmark'] = sc.there;
  return Object.values(stops);
};
const msOf = (r) => (r === 'opened' || r === 'focused' ? 5000 : 3000);
async function run(fail, more = {}) {
  const lines = []; const notes = [];
  const log0 = console.log;
  console.log = (l) => lines.push(String(l));
  let hook = null; let retry = 0;
  const begin = keepAttempts({ afterEach: (fn) => { hook = fn; }, info: () => ({ retry }) }, w.abortedRecord);
  const log = begin('chromium', slug);
  const opts = { fail, insert: sc.insert, slow: sc.slow, pollMs: sc.pollMs, readMs: sc.readMs, ...more };
  const vo = standIn(opts);
  let ticks = 0;
  const now_ = () => vo.now() + (sc.ticks ? ticks++ : 0);
  const poll = (opts.pollMs ?? 50) + (opts.readMs ?? 0);
  // `firstWrong`: the last call before a wrong record was first held or printed.
  let firstWrong = null;
  const see = (l) => { if (firstWrong === null && l.includes('[verdict wrong]')) firstWrong = vo.calls.length - 1; };
  const { hold, print } = log;
  log.hold = (k, l) => { see(l); hold(k, l); };
  log.print = (l, k) => { see(l); print(l, k); };
  // Each phrase halfway between two reads.
  const saidAt = [];
  const sayAll = (phrases, from = 0) => phrases.forEach((p, i) => {
    saidAt.push(vo.now() + from + (i + 0.5) * poll);
    vo.say(p, from + (i + 0.5) * poll);
  });
  let now = null; let moves = 0; let deaf = false;
  const command = (row) => vo.call('command', async () => {
    const done = now;
    now = row;
    if (done && !lines.some((l) => l.includes(`-${done} [verdict `))) throw new Error('the row before was not printed first');
    const slow = sc.slowReads?.[row];
    if (slow) slowed = { from: vo.now() + slow[0], ms: slow[1], left: slow[2] ?? 1 };
    const during = sc.during?.[row] ?? [];
    sayAll(during);
    if (during.length) await vo.sleep(during.length * poll);
    if (sc.late?.[row] !== undefined) sayAll([sc.late[row]], msOf(row));
    if (sc.failsAfter === row) {
      sayAll(sc.then ?? []);
      throw new Error('the command failed');
    }
    const timed = sc.landmark && !AFTER.includes(row) ? stopsOf()[moves++] : sc.at?.[row];
    if (timed) {
      for (const [p, ms] of timed) vo.say(p, ms);
      return;
    }
    sayAll(sc.phrases?.[row] ?? [...usual(row), ...(row === 'focused' ? [OWN[slug][row]] : [])], sc.delay ?? 0);
  });
  // The app opened, and focus on Back: before any row.
  const open = vo.call('open', async () => { for (const [p, ms] of sc.start ?? [['Back button', 300], [HINT, 1500]]) vo.say(p, ms); });
  const back = vo.call('back', async () => {});
  const observe = Object.fromEntries(['page', 'title', 'focus'].map((k) =>
    [k, vo.call(`read ${k}`, () => {
      deaf ||= sc.deafAfter === now && k === 'focus';
      return sc.state?.[now]?.[k] ?? w.stateOf(slug, now)[k];
    })]));
  let slowed = null; // { from, ms, left } for the row that is walked
  const readPhrase = async () => {
    if (slowed && slowed.left > 0 && vo.now() >= slowed.from) {
      slowed.left -= 1;
      await vo.sleep(slowed.ms);
    }
    const phrase = await vo.readPhrase();
    if (deaf) throw new Error('VoiceOver cannot be read');
    return phrase;
  };
  let error = 'an expectation failed'; let verdicts = null;
  // Where each wait of the walk ended: the last call but one begun by then.
  const ends = []; const own = {};
  if (sc.observe?.silence) {
    own.end = speechEnd({ readPhrase, now: vo.now });
    const { finished } = own.end;
    own.end.finished = async (step) => {
      await finished(step);
      ends.push(vo.calls.length - 2);
    };
  }
  try {
    verdicts = await vo.run(w.walkAll({ ...own, browser: 'chromium', slug, log, now: now_, open, back, readPhrase, wait: vo.wait, command, observe, note: (n) => { notes.push(n); } }));
    log.done();
  } catch (e) { error = e.message; }
  await hook({}, { status: 'failed', error: { message: error } });
  retry = 1;
  for (const s of w.ALL) {
    const l = begin('chromium', s);
    for (const r of Object.keys(w.EXPECTED[s])) l.print(w.rowRecord('chromium', s, r, ['x'], 'state', { verdict: 'right', reason: 'r' }), r);
    l.done();
    await hook({}, { status: 'passed' });
  }
  console.log = log0;
  return { lines, notes, ends, vo, firstWrong, verdicts, saidAt, end: vo.now() };
}
const out = (r) => ({ lines: r.lines, notes: r.notes, calls: r.vo.calls.map((c) => c.name), ...(sc.gave ? { gave: r.vo.calls.map((c) => c.gave ?? null) } : {}), verdicts: r.verdicts, firstWrong: r.firstWrong });
const isWrong = (r) => r.lines.some((l) => l.includes('[attempt 1]') && l.includes('[verdict wrong]'));
const isAction = (c) => c.name === 'command';
const seenIn = (got) => {
  const { calls } = got.vo;
  const { phrase, reading, silence, in: row } = sc.observe ?? {};
  const from = calls.findIndex((c) => c === calls.filter(isAction)[rows.indexOf(row)]);
  if (from < 0) return -1;
  if (reading) return calls.findIndex((c, i) => i > from && c.name === `read ${reading}` && !c.failed);
  if (phrase !== undefined) return calls.findIndex((c, i) => i > from && c.name === 'read' && !c.failed && c.gave === phrase);
  // Silence is final once the wait after the row is over.
  if (!silence) return -1;
  return got.ends[rows.indexOf(row) + 2] ?? -1;
};
if (sc.mode === 'too early') {
  // A VoiceOver that says each stop's words late and slowly, clears its last
  // phrase while it does, and gives its help after them. A command sent while
  // it is still speaking costs the next stop its words. (What was seen of the
  // real one is no more than this; why it does so is not known.)
  const tried = async (skip) => {
    const vo = standIn({ pollMs: 50, readMs: 20 });
    const lines = []; const sent = []; const waited = []; const noted = [];
    let speaking = 0; let asCommand = false;
    const says = (name, words, help) => async () => {
      const lost = vo.now() < speaking;
      sent.push([name, lost, asCommand]);
      if (words === '') return;
      if (!lost) { vo.say(words, 2300); vo.say('', 4500); }
      speaking = vo.now() + 5400;
      vo.say(help, 5500);
    };
    const end = speechEnd({ readPhrase: vo.readPhrase, now: vo.now, note: (n) => { noted.push(n); } });
    const command = (send) => end.command(() => {
      asCommand = true;
      try { return send(); } finally { asCommand = false; }
    });
    const finished = async (step) => {
      waited.push(sent.length);
      if (skip !== 'all' && waited.length - 1 !== skip) await end.finished(step);
    };
    let now = null; let error = null; let verdicts = [];
    const log = { hold: () => {}, print: (l) => lines.push(l) };
    try {
      verdicts = await vo.run(w.walkAll({
        browser: 'chromium', slug, log, now: vo.now, readPhrase: vo.readPhrase, wait: vo.wait, end: { ...end, command, finished },
        open: says('open', 'Back button', HINT), back: says('back', 'Back button again', HINT),
        command: (row) => { now = row; return says(row, usual(row).join(' '), OWN[slug][row]); },
        observe: Object.fromEntries(['page', 'title', 'focus'].map((k) => [k, async () => w.stateOf(slug, now)[k]])),
      }));
    } catch (e) { error = e.message; }
    return { sent, waited, noted, error, lines, verdicts: verdicts.map(([r, v]) => [r, v.verdict]) };
  };
  const all = [await tried(null), await tried('all')];
  for (let n = 0; n < all[0].waited.length; n++) all.push(await tried(n));
  console.log(JSON.stringify(all));
} else if (sc.mode === 'sweep') {
  const full = await run(null);
  const seen = seenIn(full);
  const missing = []; const early = []; let after = null;
  for (let i = 0; i < full.vo.calls.length; i++) {
    const got = await run(i);
    const saw = seenIn(got) >= 0;
    if (saw && !isWrong(got)) missing.push([i, full.vo.calls[i].name]);
    if (!saw && isWrong(got)) early.push([i, full.vo.calls[i].name]);
    if (i === seen + 1) after = got.lines;
  }
  console.log(JSON.stringify({ n: full.vo.calls.length, seen, firstWrong: full.firstWrong, missing, early, lines: after ?? full.lines }));
} else if (sc.mode === 'moments') {
  // As in the listener's own sweep: one wait and two reads.
  const time = { pollMs: 500, readMs: 100, looks: 'turns' };
  const plain = (await run(null, time)).vo.calls;
  const ways = [{}];
  plain.forEach((c, n) => {
    if (c.name !== 'read' && c.name !== 'wait') ways.push({ fail: n }, { slow: { call: n, ms: 4000 } });
    else if (sc.polls) ways.push({ fail: n });
  });
  const bad = []; let ran = 0; let hinted = 0; let misfits = 0; const kept = {};
  for (const way of ways) {
    const name = way.fail !== undefined ? plain[way.fail].name : null;
    for (let at = 0, end = 0; at <= end; at += sc.every) {
      const insert = { at, phrase: sc.x, stands: name === 'read' ? 1300 : 700 };
      const got = await run(way.fail ?? null, { ...time, slow: way.slow, insert });
      end = got.end; ran += 1;
      const say = (what) => bad.push([what, way, name, at, got.lines.filter((l) => l.includes('[attempt 1]'))]);
      const verdict = {}; const found = []; const misfit = [];
      for (const l of got.lines.filter((line) => line.includes('[attempt 1]') && line.includes(' [verdict '))) {
        const key = l.split(' [verdict ')[0].split('-').at(-1);
        const parts = l.slice(l.indexOf(' | ') + 3).split(/ \[page: | \((?:right|wrong|incomplete)[^:]*: /)[0].split(' / ');
        const from = parts.findIndex((p) => p !== '(nothing new)' && !p.includes('You are currently'));
        const heardAt = parts.findIndex((p) => p.includes(sc.x));
        // A hint for a button after the row's own speech, late or not.
        if (sc.hint && heardAt >= 0 && !sc.fits.includes(key) && from >= 0 && from < heardAt) misfit.push(key);
        verdict[key] = l.split(' [verdict ')[1].split(']')[0];
        const shown = l.slice(l.indexOf(' | ') + 3).split(/ \((?:right|wrong|incomplete): /)[0];
        for (let i = shown.split(sc.x).length - 1; i > 0; i--) found.push(key);
      }
      if (sc.hint) {
        // The stand-in says again what the hint cut short: a phrase too many.
        if (got.saidAt.some((t) => t <= at && t > at - insert.stands)) continue;
        if (Object.entries(verdict).some(([r, v]) => (v === 'wrong') !== misfit.includes(r))) say(`wrong only at ${misfit}`);
        misfits += misfit.length;
        // On `focused` it can cover all that is said before the row's own
        // hint; and a row right for its silence is so no more.
        const hidden = (r, v) => r === 'focused' && v === 'incomplete';
        const asItShould = (r, v) => (misfit.includes(r) ? v === 'wrong' : usual(r).length === 0 && found.includes(r) ? v === 'incomplete' : v === 'right' || hidden(r, v));
        if (name === null && (Object.keys(verdict).length !== rows.length || Object.entries(verdict).some(([r, v]) => !asItShould(r, v)))) say('not as it should be');
        hinted += found.filter((r) => usual(r).length === 0).length;
        continue;
      }
      const row = rowOf(got.vo.calls, isAction, insert);
      const last = got.vo.calls.filter((c) => c.name !== 'read' && c.name !== 'wait').at(-1);
      // Every row, its command failed or not, is listened to for 3 s or more.
      if (row === null && last && at <= last.ended + (isAction(last) ? 3000 : 0)) say('no read heard it');
      const want = row === null || row < 0 ? [] : [rows[row]];
      if (found.join() !== want.join()) say(`in ${found}, not ${want}`);
      if (want.length && verdict[want[0]] !== 'wrong') say('not wrong');
      if (!want.length && isWrong(got)) say('wrong, and not heard');
      if (want.length) kept[`${want[0]} ${name}`] ??= { row: want[0], lines: got.lines };
    }
  }
  console.log(JSON.stringify({ ran, hinted, misfits, nBad: bad.length, bad: bad.slice(0, 3), kept: Object.values(kept) }));
} else {
  console.log(JSON.stringify(out(await run(sc.fail ?? null))));
}
}
"""


def run_all(slug, scenarios):
    """What each of `scenarios` gave, all run by one node process."""
    code = RUNNER
    for name, value in (("WALKS", json.dumps(WALKS)), ("ATTEMPTS", json.dumps(os.path.join(VO, "vo_attempts.js"))),
                        ("SPEECH_END", json.dumps(SPEECH_END)), ("STAND_IN", STAND_IN), ("HINT", json.dumps(HINT)), ("HOMES", json.dumps(HOMES)),
                        ("OWN", json.dumps({s: {r: hint(s, r) for r in EXPECTED[s]} for s in SLUGS})),
                        ("SCENARIOS", json.dumps([{"slug": slug, **s} for s in scenarios]))):
        code = code.replace(f"__{name}__", value)
    # On stdin: Linux allows one argument 128 KiB.
    out = subprocess.run([NODE, "--input-type=module", "-"], input=code, capture_output=True, text=True, check=False, timeout=300)
    if out.returncode:
        raise AssertionError(out.stderr[-3000:])
    return [json.loads(line) for line in out.stdout.splitlines()]


def run(slug, **scenario):
    return run_all(slug, [scenario])[0]


def verdicts(got):
    """The first attempt's verdict per row, as printed."""
    return {line.split(" [verdict ")[0].split("-")[-1]: line.split(" [verdict ")[1].split("]")[0]
            for line in got["lines"] if "[attempt 1]" in line and " [verdict " in line}


def line_of(got, slug, row):
    return next(x for x in got["lines"] if f" {slug}-{row} [" in x and "[attempt 1]" in x)


def all_right(slug):
    return {row: "right" for row in EXPECTED[slug]}


# What may be said at a stop in the made-up walks below, beside its own words
# and its own hint.
OTHERS = ["", "", HINT, HINTS[1], HERE % "slider", HERE % "tab, group, 2 of 3", NOTIFICATION, MIXED, WRONG, "Orders button", "selected"]


def made_up(slug, rng):
    """A scenario of run_all: a walk in which much is late, missing, said again, spoiled, slow or cut short."""
    out = {"readMs": rng.choice([20, 95, 95, 300]), "at": {}, "slowReads": {}, "state": {}}
    rows = list(EXPECTED[slug])
    odd = rng.choice([0.1, 0.3, 0.6])
    for row in rows:
        said = [[own(slug, row), rng.choice([300, 300, 300, 2500])]] if own(slug, row) else []
        said.append([hint(slug, row), rng.choice([1500, 2000, 4000, 6000])])
        if rng.random() < odd:
            said = [one for one in said if rng.random() < 0.6]
            said += [[rng.choice([*OTHERS, own(slug, row), hint(slug, row)]), rng.randrange(100, 9000, 50)] for _ in range(rng.randrange(3))]
        elif not own(slug, row):
            said = []
        out["at"][row] = sorted(said, key=lambda one: one[1])
        if rng.random() < odd / 3:
            out["slowReads"][row] = [rng.randrange(0, 7000, 100), rng.choice([700, 1200, 1500, 2500]), rng.choice([1, 1, 2])]
    if rng.random() < 0.1:
        out["state"][rng.choice(rows)] = {rng.choice(["page", "title"]): "Account"}
    if rng.random() < 0.1:
        # VoiceOver cannot be read any more from the end of this row on.
        out["deafAfter"] = rng.choice(["focused", "opened"])
        if rng.random() < 0.5:
            out["at"][out["deafAfter"]] = []
    elif rng.random() < 0.4:
        out["fail"] = rng.randrange(20, 700)
    elif rng.random() < 0.2:
        out |= {"failsAfter": rng.choice(rows), "then": [rng.choice([*OTHERS, HINT]) for _ in range(rng.randrange(3))]}
    return out


@unittest.skipUnless(NODE, "needs node")
class JudgedAgain(unittest.TestCase):
    """What the walk prints, written by tool/voiceover_web.py and judged again from its own words, gives the same."""

    EACH = 600

    @classmethod
    def setUpClass(cls):
        # By example, the rows of all its transcripts. Each has a made-up
        # attempt and then one in which everything is right.
        cls.rows = {}
        for slug in SLUGS:
            rng = random.Random(f"I15 {slug}")
            clean = {"at": {row: [[own(slug, row), 300], [hint(slug, row), 1500]] for row in EXPECTED[slug] if own(slug, row)}, "phrases": {"opened": []}}
            *tried, last = run_all(slug, [*(made_up(slug, rng) for _ in range(cls.EACH)), clean])
            retry = [x.replace("[attempt 1]", "[attempt 2]") for x in last["lines"] if "[attempt 1]" in x]
            cls.rows[slug] = []
            for got in tried:
                first = [x for x in got["lines"] if "[attempt 1]" in x]
                text, _ = generate("I15", [*first, *retry], failed=[slug])
                rows = recorded(text)
                printed = [x for x in first if "[aborted]" not in x]
                assert len([one for one in rows if one["attempt"] == "1"]) == len(printed), text
                cls.rows[slug] += [one for one in rows if one["attempt"] != "last"]

    def test_the_same_verdict_and_reason(self):
        for slug, rows in self.rows.items():
            with self.subTest(slug=slug):
                self.assertEqual([], unlike(rows)[:3])
                self.assertEqual({one["was"] for one in rows if one["attempt"] == "2"}, {"right"})

    def test_the_made_up_walks_have_all_there_is(self):
        rows = [one for some in self.rows.values() for one in some if one["attempt"] == "1"]
        counts = {
            **{was: sum(one["was"] == was and not one["cut"] for one in rows) for was in voiceover_web.CLASSES},
            **{f"cut, {was}": sum(one["was"] == was and one["cut"] for one in rows) for was in ("right", "wrong", "incomplete")},
            **{f"silent after {kind}": sum(kind in one["reason"] for one in rows) for kind in json.loads(node("console.log(JSON.stringify(Object.values(w.BEFORE)));"))},
            **{words: sum(words in one["reason"] for one in rows) for words in (
                "so far apart", "may have been said again", "may have come again", "said after the capture", "only a hint", "the row did not end: 0",
                "the row did not end: 1", "the wait after the row was not over")},
            "right in silence": sum(one["was"] == "right" and one["heard"] == [] for one in rows),
            "wrong in silence": sum(one["was"] == "wrong" and one["heard"] == [] for one in rows),
            "late": sum(one["late"] != [] for one in rows)}
        self.assertEqual({}, {what: n for what, n in counts.items() if n < 3}, counts)

    def test_a_change_to_one_record_is_caught(self):
        ends = re.compile(r"(; nothing new in time after .*, with at most )(\d+)( ms unread)$")
        limit = json.loads(node("console.log(w.WORDS_STAND_MS);"))
        for slug, rows in self.rows.items():
            rows = [one for one in rows if one["attempt"] == "1"]
            bodies = sorted({ends.sub("", one["reason"]) for one in rows})
            rng = random.Random(slug)
            changed = []
            for one in rows:
                told = ends.search(one["reason"])
                body, end = (one["reason"][:told.start()], told[0]) if told else (one["reason"], "")
                changed += [{**one, "was": was} for was in (*voiceover_web.CLASSES, "not measured") if was != one["was"]]
                changed += [{**one, "reason": other + end} for other in rng.sample(bodies, min(6, len(bodies))) if other != body]
                if not told:
                    changed.append({**one, "reason": body + f"; nothing new in time after a read that gave nothing, with at most {limit - 1} ms unread"})
                    continue
                times = ["", "x", "NaN", "0" + told[2], "-" + told[2], told[2] + ".5"]
                if body == "as expected" and " hint" in end:
                    times += ["0", str(limit), str(limit + 1), "9" * 400]
                elif "so far apart" in body:
                    times += ["1", str(limit - 1)]
                changed += [{**one, "reason": body + told[1] + ms + told[3]} for ms in times]
                changed.append({**one, "reason": body})
            with self.subTest(slug=slug):
                self.assertGreater(len(changed), 5000)
                caught = {id(one) for one, _ in unlike(changed)}
                self.assertEqual([], [one for one in changed if id(one) not in caught][:3])

    def test_an_attempt_spoiled_by_a_notification_and_one_that_passes(self):
        slug = "bad-no-current"
        got = run(slug, at={"opened": [[MIXED, 300]]})
        first = [x for x in got["lines"] if "[attempt 1]" in x]
        good = [x.replace("[attempt 1]", "[attempt 2]") for x in run(slug)["lines"] if "[attempt 1]" in x]
        text, status = generate("I15", [*first, *good])
        self.assertTrue(result(text).startswith("Result: PASS"))
        self.assertIn("| 1 | incomplete (incomplete-notification) | ", text)
        rows = recorded(text)
        self.assertEqual([one["was"] for one in rows if one["row"] == "opened"], ["right", "incomplete-notification", "right"])
        self.assertEqual([], unlike(rows))
        for a, b in (("incomplete (incomplete-notification)", "right (incomplete-notification)"), ("incomplete (incomplete-notification)", "incomplete"),
                     ("incomplete (incomplete-notification)", "right")):
            with self.subTest(b=b), self.assertRaises(AssertionError):
                recorded(text.replace(f"| 1 | {a} |", f"| 1 | {b} |"))

    def test_what_codex_found(self):
        # Round 9: a hint said late, and an empty read after one, on the stop before.
        for slug, at, row, verdict in [("bad-no-current", {"focused": [["Orders button", 300], [hint("bad-no-current", "focused"), 6000]]}, "opened", "right"),
                                       ("bad-no-bypass", {"title": [["Home", 300], [hint("bad-no-bypass", "title"), 1500], ["", 2500]], "text": []}, "text", "wrong")]:
            with self.subTest(slug=slug):
                got = run(slug, readMs=95, at=at)
                self.assertEqual(verdicts(got)[row], verdict, got["lines"])
                text, _ = generate("I15", [x for x in got["lines"] if "[attempt 1]" in x])
                self.assertEqual([], unlike(recorded(text)))
        # A row said to be right is judged whole, whatever its reason says.
        one = next(one for one in recorded(transcript(TheRecordings.SECOND)) if one["heard"] == [])
        for reason in ("the capture did not end: with at most NaN ms unread", "the capture did not end: (nothing new)", "the row did not end", "as expected"):
            for cut in (False, True):
                self.assertEqual(len(unlike([{**one, "reason": reason, "cut": cut}])), 1)


class WalkCase(unittest.TestCase):
    def assert_fails(self, got, slug, row):
        """Wrong, then a failure, then a passing retry: Result FAIL."""
        text, status = generate("I15", got["lines"], returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: FAIL"), result(text))
        self.assertEqual(status, 1)
        self.assertIn(f"### `{slug}-{row}` (chromium)", retried(text))

    def assert_rescued(self, got, slug):
        text, _ = generate("I15", got["lines"], returncode=0, failed=[slug])
        self.assertTrue(result(text).startswith("Result: PASS"), result(text))
        self.assertNotIn("| wrong |", retried(text))

    def each(self, scenario, check):
        """check(slug, row, what it gave) for scenario(slug, row) in every row of every example."""
        for slug in SLUGS:
            rows = list(EXPECTED[slug])
            for row, got in zip(rows, run_all(slug, [scenario(slug, r) for r in rows])):
                with self.subTest(slug=slug, row=row):
                    check(slug, row, got)


def own(slug, row):
    """What the row says, or "" where that is nothing."""
    return (EXPECTED[slug][row][0] or [""])[0]


# The rows that follow a hint which their own stop would give too: silent, they
# are incomplete. Opening Orders says nothing in the first example, and puts a
# tab of the same place and state there in the second.
AFTER_ITS_OWN_HINT = [("bad-no-current", "after"), ("bad-order-changes", "opened")]


def with_home(slug):
    """The verdicts of a walk that heard Home itself at `home`: it is there already."""
    return {**{row: "right" for row in EXPECTED[slug] if row != "entered"}, "home": "wrong"}


@unittest.skipUnless(NODE, "needs node")
class TheWalkItself(WalkCase):
    def test_a_right_walk_is_right_with_speech_and_hints_delayed(self):
        for slug in SLUGS:
            for got in run_all(slug, [{"delay": ms} for ms in (0, 700, 2500)]):
                self.assertEqual(verdicts(got), all_right(slug), got["lines"])
                self.assertEqual({r: v["verdict"] for r, v in got["verdicts"]}, all_right(slug))
                self.assertEqual([r for r, _ in got["verdicts"]], list(EXPECTED[slug]))

    def test_home_is_one_move_on_from_the_landmark(self):
        for slug in SLUGS[:3]:
            for got in run_all(slug, [{"late": {"home": HERE % "navigation"}}, {"during": {"entered": [HERE % "navigation"]}}]):
                self.assertEqual(verdicts(got), all_right(slug), got["lines"])
            # Home must then be heard, itself.
            home = own(slug, "entered")
            for heard in ([], ["navigation"], [home.replace("Home", "Account")], [f"{home} navigation"]):
                got = run(slug, phrases={"entered": heard})
                self.assertEqual(verdicts(got), {**all_right(slug), "entered": "wrong"}, got["lines"])
                self.assert_fails(got, slug, "entered")
        got = run("bad-no-bypass", phrases={"home": ["navigation"]})
        self.assertEqual(verdicts(got), {**all_right("bad-no-bypass"), "home": "wrong"}, got["lines"])

    # Three examples have a landmark. What is heard where Home is expected
    # decides which move is next, and VoiceOver's cursor is where it is.
    def test_the_landmark_as_a_stop_and_with_home(self):
        for slug in SLUGS[:3]:
            self.assertEqual(verdicts(run(slug, landmark="a stop")), all_right(slug))
            # Not heard so, and wrong; but the rows after it are not one move off.
            for home in HOMES[slug]:
                for there in ([["navigation", 300], [home, 900]], [[f"navigation {home}", 300]], [[f"{home} navigation", 300]], [[home, 300]]):
                    with self.subTest(slug=slug, there=there):
                        got = run(slug, landmark="with Home", there=there)
                        self.assertEqual(verdicts(got), with_home(slug), got["lines"])
                        self.assert_fails(got, slug, "home")

    def test_home_said_late_is_not_asked_for_again(self):
        for slug in SLUGS[:3]:
            times = [(ms, *poll) for ms in range(2900, 3551, 50) for poll in ((50, 10), (50, 60), (50, 150))]
            said = [{"landmark": "with Home", "there": [["navigation", 300], [HOMES[slug][0], ms]], "pollMs": wait, "readMs": read}
                    for ms, wait, read in times]
            for at, got in zip(times, run_all(slug, said)):
                with self.subTest(slug=slug, at=at):
                    self.assertEqual(verdicts(got), with_home(slug), got["lines"])

    def test_home_heard_in_the_last_read_before_the_next_command_counts(self):
        # The listener reads once more after the wait: what comes next is
        # decided after that read, inside the next command.
        for slug in SLUGS[:3]:
            home, last_reads = HOMES[slug][0], 0
            said = [{"landmark": "with Home", "there": [["navigation", 300], [home, ms]], "gave": True} for ms in range(3900, 4700, 10)]
            for got in run_all(slug, said):
                following = [i for i, name in enumerate(got["calls"]) if name == "command"][5]
                reads = [phrase for name, phrase in zip(got["calls"][:following], got["gave"]) if name == "read"]
                if home in reads:
                    last_reads += home not in reads[:-1]
                    self.assertEqual(verdicts(got), with_home(slug), got["lines"])
            self.assertGreater(last_reads, 0)

    def test_the_walk_stops_where_the_cursors_place_is_not_known(self):
        whole = "Messages, Sam, On my way group To open the notifications menu, press Control-Option-N."
        for slug in SLUGS[:3]:
            home = HOMES[slug][0]
            cases = [("a stop", [[NOTIFICATION, 300]]), ("a stop", [["Claude, Claude Code, Waiting for your input navigation", 300]]),
                     ("a stop", [[whole, 300]]), ("a stop", [[HERE % "navigation", 300]]),
                     ("a stop", [["navigation", 300], [NOTIFICATION, 900]]), ("with Home", [["navigation", 300], [NOTIFICATION, 900]]),
                     ("with Home", [["navigation", 300], [NOTIFICATION, 3100]]), ("with Home", [[NOTIFICATION, 300]]),
                     # Said while the walk stops: no row's any more.
                     ("with Home", [[HERE % "navigation", 300], [home, 6500]])]
            for case, got in zip(cases, run_all(slug, [{"landmark": where, "there": there} for where, there in cases])):
                with self.subTest(slug=slug, case=case):
                    said = verdicts(got)
                    self.assertNotIn("wrong", said.values(), got["lines"])
                    self.assertEqual(list(said), [*EXPECTED[slug]][:5], got["lines"])
                    self.assertIn("incomplete" if case[1][0][0] != "navigation" else said["home"], said["home"])
                    self.assertTrue(any("[aborted]" in x and "cursor was not known" in x for x in got["lines"]), got["lines"])
                    self.assert_rescued(got, slug)

    def test_the_walk_goes_on_where_home_was_wrong(self):
        for there in ([], [[WRONG, 300]], [[HERE % "navigation", 300], [WRONG, 900]]):
            with self.subTest(there=there):
                got = run("good-navigation-bar", landmark="with Home", there=there)
                self.assertEqual(verdicts(got), with_home("good-navigation-bar"), got["lines"])
                self.assert_fails(got, "good-navigation-bar", "home")

    def test_what_opening_says_does_not_hide_that_the_state_is_wrong(self):
        for slug, says in [("good-navigation-bar", "Orders tab, 2 of 3"), ("bad-no-bypass", "Orders tab, 2 of 3"),
                           ("bad-order-changes", "Home selected tab, 2 of 3"), ("bad-no-current", "Orders current item button")]:
            with self.subTest(slug=slug):
                # In bad-no-current opening Orders says nothing.
                got = run(slug, phrases={"back": [says]})
                self.assertEqual(verdicts(got), {**all_right(slug), "back": "wrong"}, got["lines"])
                self.assert_fails(got, slug, "back")

    def test_the_time_counts_from_the_end_of_the_command(self):
        # The row's words in the last wait of its listening time; one poll
        # later they are late, and the row was silent.
        def said(slug, row, more):
            return {"during": {row: [""] * 100}, "phrases": {row: [""] * (polls(row) + more) + [own(slug, row)]}}

        def polls(row):
            return 100 if row in ("focused", "opened") else 60
        self.each(lambda s, r: said(s, r, -1), lambda s, r, got: self.assertEqual(verdicts(got)[r], "right", got["lines"]))

        def late(slug, row, got):
            if own(slug, row) == "":
                self.assertEqual(verdicts(got)[row], "right", got["lines"])
                return
            self.assertIn(f"[late] {own(slug, row)}", line_of(got, slug, row))
            self.assertEqual(verdicts(got)[row], "incomplete" if (slug, row) in AFTER_ITS_OWN_HINT else "wrong", got["lines"])
        self.each(lambda s, r: said(s, r, 0), late)

    def test_the_hint_of_the_row_before_is_shown_and_not_judged(self):
        def check(slug, row, got):
            self.assertIn(HINTS[1], line_of(got, slug, row))
            # Where nothing else is said, it is no silence any more.
            silent = (slug, row) == ("bad-no-current", "opened")
            self.assertEqual(verdicts(got)[row], "incomplete" if silent else "right", got["lines"])
        self.each(lambda s, r: {"during": {r: [HINTS[1]]}}, check)

    def test_a_silent_row_is_right_only_where_the_words_again_would_be_new(self):
        for slug in SLUGS:
            words, help_ = own(slug, "focused"), hint(slug, "focused")
            # A hint or an empty read that the walk waits for, and one that comes too late.
            cases = [([[words, 300]], False), ([[words, 300], ["", 900]], True), ([[words, 300], [help_, 900]], True),
                     ([[words, 300], [help_, 6000]], True), ([[words, 300], [help_, 8000]], True), ([[words, 300], ["", 8000]], True),
                     ([[words, 300], ["", 12000]], False), ([[HINT, 300], [words, 900]], False)]
            said = [{"at": {"focused": focused, "opened": []}} for focused, _ in cases]
            for (focused, new), got in zip(cases, run_all(slug, said)):
                with self.subTest(slug=slug, focused=focused):
                    if slug == "bad-no-current":
                        verdict = "right" if new else "incomplete"
                    else:
                        # Something must be said there: silence is wrong, but after the hint that the stop would give too.
                        verdict = "incomplete" if (slug, "opened") in AFTER_ITS_OWN_HINT and focused[-1][0] == help_ else "wrong"
                    self.assertEqual(verdicts(got), {**all_right(slug), "opened": verdict}, got["lines"])
        # The control: with its state said there, the row needs no hint before it.
        got = run("good-navigation-bar", at={"focused": [["Orders tab, 2 of 3", 300]], "opened": [["selected", 300]]})
        self.assertEqual(verdicts(got), all_right("good-navigation-bar"), got["lines"])

    # In bad-no-current VoiceOver gives the same hint before and after Orders is
    # opened, and nothing else was heard there. Codex, round 7.
    def test_words_that_the_reads_may_have_missed_are_no_silence(self):
        slug, words = "bad-no-current", "Orders button"
        # The reads of 2.5 s, and the words at each moment between two of them.
        times = range(0, 2600, 100)
        said = [{"readMs": 2500, "at": {"opened": [[words, 300 + ms], [hint(slug, "focused"), 2000 + ms]]}} for ms in times]
        missed = 0
        for ms, got in zip(times, run_all(slug, said)):
            with self.subTest(ms=ms):
                line = line_of(got, slug, "opened")
                missed += words not in line
                verdict = "wrong" if words in line else "incomplete"
                self.assertEqual(verdicts(got), {**all_right(slug), "opened": verdict}, got["lines"])
                if verdict == "incomplete":
                    self.assertIn("the reads were so far apart", line)
                    self.assert_rescued(got, slug)
        self.assertGreater(missed, 5)
        # The same with reads as they were in the probe: the words are heard.
        said = [{"readMs": 95, "at": {"opened": [[words, 300 + ms], [hint(slug, "focused"), 2000 + ms]]}} for ms in range(0, 200, 20)]
        for got in run_all(slug, said):
            self.assertEqual(verdicts(got), {**all_right(slug), "opened": "wrong"}, got["lines"])

    def test_silence_is_right_only_where_the_reads_were_close_together(self):
        slug = "bad-no-current"
        empty = {"focused": [[own(slug, "focused"), 300], ["", 1500]]}
        for said, verdict in [
                ({}, "right"),
                # One read as slow as the probe's slowest; one slower; two on end.
                ({"slowReads": {"opened": [2000, 1200]}}, "right"), ({"slowReads": {"opened": [2000, 1500]}}, "incomplete"),
                ({"slowReads": {"opened": [2000, 700, 2]}}, "incomplete"), ({"slowReads": {"opened": [2000, 2500]}}, "incomplete"),
                # As the command is given, as the row closes, and in the wait after it.
                ({"slowReads": {"opened": [0, 2500]}}, "incomplete"), ({"slowReads": {"opened": [4900, 2500]}}, "incomplete"),
                ({"slowReads": {"opened": [5300, 2500]}}, "incomplete"),
                ({"slowReads": {"opened": [5400, 2500]}}, "incomplete"),
                # In the row before, over by then: no matter.
                ({"slowReads": {"focused": [500, 2500]}}, "right"),
                # After an empty read the words again would have been new.
                ({"at": empty, "slowReads": {"opened": [2000, 2500]}}, "right")]:
            with self.subTest(said=said):
                got = run(slug, readMs=95, **said)
                self.assertEqual(verdicts(got), {**all_right(slug), "opened": verdict}, got["lines"])
        # A read under way when the command is given counts from its beginning.
        for at, got in zip(range(0, 4000, 200), run_all(slug, [
                {"readMs": 95, "at": {"focused": [["Orders button", 300], [hint(slug, "focused"), 900]]}, "slowReads": {"focused": [5000 + at, 2500]}}
                for at in range(0, 4000, 200)])):
            with self.subTest(at=at):
                self.assertNotIn("wrong", verdicts(got).values(), got["lines"])

    def test_only_one_row_can_be_right_with_nothing_heard(self):
        # Nor any on a hint alone, however the reads were.
        cases = [[slug, row, heard, before, unread] for slug in SLUGS for row in EXPECTED[slug]
                 for heard, before in (([], hint(slug, row)), ([], HINT), ([], ""), ([hint(slug, row)], HINT), ([hint(slug, row)], ""), ([NOTIFICATION], ""))
                 for unread in (None, 200, 1499, 1500)]
        right = [c for c, verdict in pairs(cases, judge_each(cases)) if verdict == "right"]
        self.assertEqual({(c[0], c[1], len(c[2])) for c in right}, {("bad-no-current", "opened", 0)})
        self.assertEqual({(c[3] == "", c[4]) for c in right}, {(True, None), (True, 200), (True, 1499), (True, 1500), (False, 200), (False, 1499)})

    def test_the_wait_for_the_hint_ends_with_it(self):
        words = [own("good-navigation-bar", "focused"), 300]
        late, none = (run("good-navigation-bar", at={"focused": focused, "opened": [["selected", 300]]})["calls"].count("read")
                      for focused in ([words, [HINT, 5500]], [words]))
        # The five seconds more are a hundred reads.
        self.assertLess(late, none - 50)

    def test_each_wait_reads_though_the_clock_ticks_as_it_begins(self):
        # The empty read, which makes the silent row right, comes only in the
        # wait for the hint after `focused`.
        for slug in SLUGS:
            with self.subTest(slug=slug):
                got = run(slug, ticks=True, at={"focused": [[own(slug, "focused"), 300], ["", 7000]]})
                self.assertEqual(verdicts(got), all_right(slug), got["lines"])

    def test_the_wait_for_the_hint_ends_when_voiceover_cannot_be_read(self):
        got = run("good-navigation-bar", at={"focused": [["Orders tab, 2 of 3", 300]]}, deafAfter="focused")
        self.assertNotIn("wrong", verdicts(got).values(), got["lines"])
        self.assertNotIn("opened", verdicts(got))
        self.assert_rescued(got, "good-navigation-bar")


@unittest.skipUnless(NODE, "needs node")
class NoCommandIsSentTooEarly(unittest.TestCase):
    """speech_end.js in the walk: a VoiceOver that drops a stop's words when
    its command came while the stop before was still being said."""

    def test_every_command_waits_and_one_wait_left_out_is_caught(self):
        for slug in SLUGS:
            whole, none, *others = run(slug, mode="too early")
            commands = ["open", "back", *EXPECTED[slug]]
            with self.subTest(slug=slug):
                self.assertIsNone(whole["error"])
                self.assertEqual(whole["sent"], [[name, False, True] for name in commands])
                self.assertEqual(whole["verdicts"], [[row, "right"] for row in EXPECTED[slug]], whole["lines"])
                # One wait before each command but the first, and each for its
                # hint, but where opening Orders says nothing.
                # The last is for the last row, before it is settled.
                self.assertEqual(whole["waited"], list(range(1, len(commands) + 1)))
                self.assertEqual(len(whole["noted"]), int(slug == "bad-no-current"), whole["noted"])
                self.assertEqual(len(others), len(commands))
                # The walk as it was, with no such wait, loses every stop.
                self.assertEqual(none["sent"][1:], [
                    [name, (slug, name) != ("bad-no-current", "after"), True] for name in commands[1:len(none["sent"])]])
                self.assertNotIn("right", dict(none["verdicts"]).values(), none["lines"])
            for name, got in zip(commands[1:], others):
                if (slug, name) == ("bad-no-current", "after"):
                    continue  # Opening Orders says nothing there, so nothing can be cut short.
                with self.subTest(slug=slug, left_out=name):
                    self.assertIn([name, True, True], got["sent"])
                    if name != "back":
                        self.assertNotEqual(dict(got["verdicts"]).get(name), "right", got["lines"])


    def test_the_last_row_is_waited_for_before_it_is_settled(self):
        # A false hint, or a wrong phrase, after the three seconds it is listened to.
        for slug in SLUGS:
            words = [own(slug, "back"), 300]
            for late, verdict in [(HERE % "slider", "wrong"), (WRONG, "wrong"), (hint(slug, "back"), "right")]:
                with self.subTest(slug=slug, late=late):
                    got = run(slug, at={"back": [words, [late, 3900]]})
                    self.assertIn(f"[late] {late}", line_of(got, slug, "back"))
                    self.assertEqual(verdicts(got), {**all_right(slug), "back": verdict}, got["lines"])

    def test_a_hint_in_time_and_one_after_the_row_closed_are_a_row_to_record_again(self):
        # Codex, round 4. The false phrase, or the page's wrong state, is
        # what makes the row wrong where there is one.
        for slug, row in [("good-navigation-bar", "title"), ("good-navigation-bar", "orders"), ("good-navigation-bar", "opened"),
                          ("bad-no-bypass", "text"), ("bad-no-bypass", "opened"), ("bad-no-current", "opened"), ("bad-order-changes", "back")]:
            # The wait after `title` lasts; the others' may end with the first hint.
            late = 3900 if row == "title" else 5100 if row == "opened" else 3100
            forms = [HERE % "button", HINT]
            if slug == "bad-no-current":
                forms.reverse()  # The row before ends with the short form.
            cases = []
            for first in (forms[0], NOTIFICATION):
                hints = [[first, 300], [forms[1], late]]
                cases += [({"at": {row: hints}}, "incomplete"), ({"at": {row: [hints[0], [WRONG + "!", 1500], hints[1]]}}, "wrong"),
                          ({"at": {row: hints}, "state": {row: {"title": "elsewhere"}}}, "wrong")]
            for (said, verdict), got in zip(cases, run_all(slug, [said for said, _ in cases])):
                with self.subTest(slug=slug, said=said):
                    self.assertIn(f"[late] {forms[1]}", line_of(got, slug, row))
                    self.assertEqual(verdicts(got), {**all_right(slug), row: verdict}, got["lines"])

    def test_a_wait_that_ends_at_its_limit_is_noted_and_changes_no_verdict(self):
        for slug in SLUGS:
            with self.subTest(slug=slug):
                got = run(slug)
                self.assertEqual(verdicts(got), all_right(slug), got["lines"])
                # The app opened and `focused` have their hint here. Focus on
                # Back says nothing, no more than `opened` in bad-no-current.
                self.assertEqual(len(got["notes"]), 1 + len(EXPECTED[slug]) - 1, got["notes"])
                for note in got["notes"]:
                    self.assertRegex(note, r"^no help \d+ ms after the command, (no new words, the last \d+ characters|the last words \d+ characters)$")


@unittest.skipUnless(NODE, "needs node")
class SpeechWhileACommandRuns(WalkCase):
    """VoiceOver speaks, and replaces what it said, before the command that
    made it speak has returned."""

    def test_wrong_then_right_is_wrong(self):
        for after in (lambda s, r: [own(s, r)], lambda s, r: [HINT], lambda s, r: [""]):
            self.each(lambda s, r, after=after: {"during": {r: [WRONG, *after(s, r)]}}, lambda s, r, got: (
                self.assertEqual(verdicts(got)[r], "wrong"), self.assert_fails(got, s, r)))

    def test_right_then_cleared_or_replaced_by_the_hint_is_right(self):
        def check(slug, row, got):
            # A hint alone, where nothing is said: that is no silence.
            silent = {} if own(slug, row) else {row: "incomplete"}
            self.assertEqual(verdicts(got), {**all_right(slug), **silent}, got["lines"])
        for after in (lambda s, r: [], lambda s, r: [""], lambda s, r: [hint(s, r)]):
            self.each(lambda s, r, after=after: {"during": {r: [own(s, r), *after(s, r)]}, "phrases": {r: [hint(s, r)]}}, check)

    def test_wrong_before_a_command_fails_or_after_it_is_wrong(self):
        for scenario in (lambda s, r: {"during": {r: [WRONG, own(s, r)]}}, lambda s, r: {"then": [own(s, r), WRONG]},
                         lambda s, r: {"then": [own(s, r)], "late": {r: WRONG}}):
            self.each(lambda s, r, scenario=scenario: {"failsAfter": r, **scenario(s, r)},
                      lambda s, r, got: self.assert_fails(got, s, r))

    def test_a_command_that_fails_is_never_right_nor_a_silent_wrong(self):
        for then in (lambda s, r: [], lambda s, r: [own(s, r)], lambda s, r: [HINT]):
            def check(slug, row, got):
                self.assertNotIn("wrong", verdicts(got).values(), got["lines"])
                self.assertNotEqual(verdicts(got).get(row), "right")
                self.assertTrue(any("[aborted]" in x for x in got["lines"]))
                self.assert_rescued(got, slug)
            self.each(lambda s, r, then=then: {"failsAfter": r, "then": then(s, r)}, check)


@unittest.skipUnless(NODE, "needs node")
class APhraseSaidAtAnyMoment(WalkCase):
    def test_a_wrong_phrase_is_in_the_right_row_and_fails_the_run(self):
        for slug in SLUGS:
            with self.subTest(slug):
                got = run(slug, mode="moments", x="Zebra button", every=730, polls=slug == "bad-no-current")
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.assertGreater(got["ran"], 1000)
                self.assertGreater(len(got["kept"]), len(EXPECTED[slug]))
                for one in got["kept"]:
                    self.assert_fails(one, slug, one["row"])

    def test_a_hint_is_a_fault_only_after_the_speech_of_a_stop_with_another_role(self):
        for slug in ("good-navigation-bar", "bad-no-current"):
            with self.subTest(slug):
                fits = [row for row in EXPECTED[slug] if "button" in roles(slug, row)]
                got = run(slug, mode="moments", x=HINTS[1], hint=True, every=730, fits=fits)
                self.assertEqual(got["nBad"], 0, got["bad"])
                self.assertEqual(got["hinted"] > 0, slug == "bad-no-current")
                self.assertGreater(got["misfits"], 100)
                self.assertGreater(got["ran"], 1000)


@unittest.skipUnless(NODE, "needs node")
class EveryAwaitOfTheWalkFails(WalkCase):
    """The walk is run with each awaited call failing in turn. A wrong
    observation is held at once; whichever call fails, the attempt is wrong
    if it was still made, and not wrong if it was not; and a failure right
    after it, then a passing retry, gives Result FAIL."""

    def check(self, slug, row, observe, **scenario):
        got = run(slug, mode="sweep", pollMs=250, observe={"in": row, **observe}, **scenario)
        self.assertGreater(got["seen"], 0, got)
        # A row found silent is judged when the wait after it is over, just
        # after the listener has called its next wait: before the next read.
        self.assertEqual(got["firstWrong"], got["seen"] + ("silence" in observe), "held at once")
        self.assertEqual(got["missing"], [], "an await whose failure lost the wrong record")
        self.assertEqual(got["early"], [], "a wrong record before its observation")
        self.assert_fails(got, slug, row)

    def test_a_wrong_phrase(self):
        for slug, row in [("good-navigation-bar", "title"), ("good-navigation-bar", "opened"),
                          ("bad-no-current", "opened"), ("bad-no-bypass", "after"), ("bad-order-changes", "back")]:
            for how in ("phrases", "during", "late"):
                with self.subTest(slug=slug, row=row, how=how):
                    self.check(slug, row, {"phrase": WRONG}, **{how: {row: WRONG if how == "late" else [WRONG]}})

    def test_missing_speech(self):
        for row in ("title", "after", "back"):
            with self.subTest(row=row):
                self.check("good-navigation-bar", row, {"silence": True}, phrases={row: []})

    def test_each_wrong_reading(self):
        for row, what in [("title", "page"), ("home", "title"), ("opened", "page"), ("opened", "title"), ("opened", "focus")]:
            with self.subTest(row=row, what=what):
                self.check("good-navigation-bar", row, {"reading": what}, state={row: {what: "elsewhere"}})

    def test_a_row_whose_reading_failed_is_not_right(self):
        calls = run("good-navigation-bar")["calls"]
        fails = [i for i, name in enumerate(calls) if name.startswith("read ")]
        self.assertEqual(len(fails), 26)  # two on each of twelve rows, a third on two of them
        for got in run_all("good-navigation-bar", [{"fail": i} for i in fails]):
            stopped = list(verdicts(got).items())
            self.assertEqual([v for _, v in stopped], ["right"] * (len(stopped) - 1) + ["incomplete"], got["lines"])

    def test_a_right_walk_is_never_wrong_and_a_stopped_one_is_rescued(self):
        for slug in SLUGS:
            with self.subTest(slug=slug):
                got = run(slug, mode="sweep", pollMs=250)
                self.assertIsNone(got["firstWrong"])
                self.assertEqual(got["early"], [])
                self.assertGreater(got["n"], 100)
                self.assert_rescued(got, slug)

    def test_what_ended_wrong_stays_wrong_whatever_is_said_later(self):
        # Every row, ended silent or with a wrong phrase; every kind of late
        # phrase; then a passing retry. The run must fail.
        for heard in ([], [WRONG]):
            for late in ("", HINT, NOTIFICATION, MIXED, None):
                def scenario(slug, row):
                    # Nothing before the first row that is said again here: it would not be new.
                    return {"phrases": {row: heard}, "late": {row: own(slug, row) if late is None else late}, "start": [["Example", 300]]}

                def check(slug, row, got):
                    if heard == [] and own(slug, row) == "":
                        self.assertNotIn("wrong", [v for r, v in verdicts(got).items() if r != row], got["lines"])
                        return
                    if heard == [] and (slug, row) in AFTER_ITS_OWN_HINT:
                        self.assertEqual(verdicts(got)[row], "incomplete", got["lines"])
                        return
                    if heard == [] and late in (HINT, NOTIFICATION):
                        # As if it had come in time: silence was not final.
                        self.assertIn("[verdict incomplete]", line_of(got, slug, row))
                        self.assertNotIn("wrong", verdicts(got).values(), got["lines"])
                        self.assertEqual(got["verdicts"] is None, any("[aborted]" in x for x in got["lines"][:len(verdicts(got)) + 1]))
                        return
                    self.assertIn("[verdict wrong]", line_of(got, slug, row))
                    self.assert_fails(got, slug, row)
                self.each(scenario, check)


if __name__ == "__main__":
    unittest.main()
