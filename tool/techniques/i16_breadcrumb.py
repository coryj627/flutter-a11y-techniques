"""Evidence tool registration for I16 Breadcrumb.

Read by tool/evidence_common.py, which says what each name means."""

ID = "I16"
TITLE = "I16 Breadcrumb"
ANDROID_TEST = "I16BreadcrumbTest"
IOS_TEST = "I16BreadcrumbUITests"
WEB_VO_SPEC = "i16_breadcrumb_vo.spec.js"

# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). On the deepest page of each example's shop: "-title" is
# TalkBack focus on the page's title, "-landmark" on the node that carries
# the landmark's name, "-home" and "-garden" on the crumbs, "-current" on the
# current page at the end of the trail, "-text" on the page's own text.
#
# Every row is a whole-utterance row ("== A / B" in tool/talkback.py's
# said()): exactly these utterances, in this order, TalkBack's usage hint
# "Double-tap to activate" allowed once at the end. So a "Button" said of the
# current page in a good example, a "navigation" said of the landmark
# (limitation FL-019: written to fail when Flutter gives Android one) and a
# list's size (FL-311) are each a wrong reading.
#
# Written before the first run, from S08's committed transcript of the same
# roles ("Milk / Button. In list", "Chosen: none / Out of list") and I15's
# probe of a named landmark (the name, and nothing else).


def _whole(*utterances):
    return ([f"== {' / '.join(utterances)}"], [])


def _rows(slug, landmark=True, current=("Watering cans",)):
    return {
        f"i16-{slug}-title": _whole("Watering cans", "Heading"),
        **({f"i16-{slug}-landmark": _whole("Breadcrumb")} if landmark else {}),
        f"i16-{slug}-home": _whole("Home", "Button. In list"),
        f"i16-{slug}-garden": _whole("Garden", "Button"),
        # Where it is text it takes no action. A "==" row allows the usage
        # hint, so that row forbids it by itself.
        f"i16-{slug}-current": (_whole(*current)[0], [] if "Button" in current else ["Double-tap to activate"]),
        f"i16-{slug}-text": _whole("Three cans are in stock.", "Out of list"),
    }


TALKBACK_EXPECT = {
    **_rows("good-material"),
    **_rows("good-cupertino"),
    # The defect: the current page is one more button.
    **_rows("bad-current-looks-only", current=("Watering cans", "Button")),
    # The defect: nothing says that this is a breadcrumb trail. There is no
    # row for the name, because no node has it (asserted by the walk).
    **_rows("bad-no-landmark", landmark=False),
}

# tool/talkback.py: how the speech was captured.
TALKBACK_METHOD = (
    "On the deepest page of each example's shop, TalkBack focus moved by ACTION_ACCESSIBILITY_FOCUS, in "
    "the order of the tree, to the page's title (`-title`), the node with the landmark's name "
    "(`-landmark`), each crumb (`-home`, `-garden`), the current page at the end of the trail "
    "(`-current`) and the page's text (`-text`), five seconds each. Speech read from TalkBack's verbose "
    "log. Every row is judged as whole utterances, exactly those heard and in their order (\"== A / B\"), "
    "the usage hint allowed once at the end, but not on a current page that is text (`-current`). Each walk is judged whole: a wrong reading fails for good, "
    "and only a walk shown to be incomplete is walked again"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "On the deepest page of each example's shop: the cursor moved back to Back, the first element, then "
    "`XCUIVoiceOverService.moveForward()` to the end of the page, where moving on gives the last "
    "utterance again. Every utterance is judged whole, in order",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "On the deepest page of each example's shop, DOM focus on Back, then `voiceOver.next({ capture: false })` "
    "from stop to stop, one move a row, to the page's line of text. VoiceOver's last phrase is read over "
    "AppleScript every 50 ms from before the shop opens to the end of the walk, whatever else the walk is "
    "doing. After the click that opens the shop, each command waits for VoiceOver's hint on the stop before, "
    "or for a limit. "
    "A row closes three seconds after its move; what is said after that is still the row's (\"[late]\"). "
    "Every phrase is judged whole, and with it the page the shop shows once the row has closed. A wrong "
    "phrase or reading fails for good; only an attempt cut short, or one that heard only a hint, or nothing new "
    "after a hint that its own stop gives too, with nothing wrong so far is made again"
)
