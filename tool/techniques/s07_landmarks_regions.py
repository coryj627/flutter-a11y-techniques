"""Evidence tool registration for S07 Landmarks and regions.

Read by tool/evidence_common.py, which says what each name means."""

ID = "S07"
TITLE = "S07 Landmarks and regions"
ANDROID_TEST = "S07LandmarksRegionsTest"
IOS_TEST = "S07LandmarksRegionsUITests"
WEB_VO_SPEC = "s07_landmarks_regions_vo.spec.js"

# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). On each example's page, every stop a landmark could be heard
# at: what comes first in each section, and each landmark's name, which is a
# node of its own on Android (FL-320).
#
# Every row is a whole-utterance row ("== A / B" in tool/talkback.py's
# said()): exactly these utterances, in this order, TalkBack's usage hint
# "Double-tap to activate" allowed once at the end. So a "main", a
# "navigation" or a "region" said anywhere (limitation FL-019), or a section's
# name said on the way into it (FL-320), is a wrong reading: the rows are
# written to fail when Flutter gives Android a landmark.


def _whole(*utterances):
    return ([f"== {' / '.join(utterances)}"], [])


_HEADING = "Heading"
_FIELD_HINT = "Double-tap to edit text. Actions available, use Tap with 3 fingers to view"


def _library(slug, rest=True):
    return {
        f"s07-{slug}-title": _whole("Fern Library", _HEADING),
        f"s07-{slug}-events": _whole("Events", "Button"),
        f"s07-{slug}-contact": _whole("Contact", "Button"),
        f"s07-{slug}-books": _whole("New books", _HEADING),
        f"s07-{slug}-reserve": _whole("Reserve a book", "Button"),
        **({f"s07-{slug}-hours": _whole("Opening hours", _HEADING),
            f"s07-{slug}-footer": _whole("Fern Library, founded in 1921.")} if rest else {}),
    }


def _visit(slug, hours, way):
    return {
        f"s07-{slug}-title": _whole("Visit us", _HEADING),
        f"s07-{slug}-hours-name": _whole(hours),
        f"s07-{slug}-hours": _whole("Opening hours", _HEADING),
        f"s07-{slug}-hours-text": _whole("Monday to Friday, 9 to 5."),
        f"s07-{slug}-way-name": _whole(way),
        f"s07-{slug}-way": _whole("Getting here", _HEADING),
        f"s07-{slug}-way-text": _whole("Bus 12 stops at the door."),
    }


def _suggestions(slug, name):
    return {
        f"s07-{slug}-title": _whole("Suggestions", _HEADING),
        **({f"s07-{slug}-form-name": _whole("Suggest a book")} if name else {}),
        f"s07-{slug}-form": _whole("Suggest a book", _HEADING),
        f"s07-{slug}-field": _whole("Title", "Edit box", _FIELD_HINT),
        f"s07-{slug}-send": _whole("Send", "Button"),
    }


TALKBACK_EXPECT = {
    **_library("good-page"),
    **_visit("good-named-regions", "Opening hours", "Getting here"),
    **_suggestions("good-form", name=True),
    # The same words as good-page: on Android the defect cannot be heard,
    # because landmarks cannot.
    **_library("bad-no-landmarks"),
    # Nor can this one. The page has no side section and no footer.
    **_library("bad-main-round-all", rest=False),
    # The defect: one name for both regions.
    **_visit("bad-same-name", "Details", "Details"),
    # The defect: no node has the form's name, so there is no row for it
    # (asserted by eachPageInTheTreesOrder).
    **_suggestions("bad-form-no-name", name=False),
}

# tool/talkback.py: how the speech was captured.
TALKBACK_METHOD = (
    "On each example's page, TalkBack focus moved by ACTION_ACCESSIBILITY_FOCUS, in the order of the tree, to "
    "the page's title, each button, each section's heading, and each node that has a landmark's name "
    "(`-hours-name`, `-way-name`, `-form-name`), five seconds each. Speech read from TalkBack's verbose log. "
    "Every row is judged as whole utterances, exactly those heard and in their order (\"== A / B\"), the usage "
    "hint allowed once at the end"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "On each example's page: the cursor moved back to Back, the first element, then "
    "`XCUIVoiceOverService.moveForward()` to the end of the page, where moving on gives the last "
    "utterance again. Every utterance is judged whole, in order",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "On each example's page, DOM focus on Back, then `voiceOver.next({ capture: false })` from stop to stop, "
    "one move a row, to the last line of the page. VoiceOver's last phrase is read over AppleScript every 50 ms "
    "from before the page opens to the end of the walk, whatever else the walk is doing. After the click that "
    "opens the page, each command waits for VoiceOver's hint on the stop before, or for a limit. A row closes "
    "three seconds after its move; what is said after that is still the row's (\"[late]\"). Every phrase is "
    "judged whole. A wrong phrase fails for good; only an attempt cut short, or one that heard only a hint, or "
    "nothing new after a hint that its own stop gives too, with nothing wrong so far is made again"
)
