"""Evidence tool registration for V02 High contrast preference.

Read by tool/evidence_common.py, which says what each name means."""

ID = "V02"
TITLE = "V02 High contrast preference"
ANDROID_TEST = "V02HighContrastTest"
IOS_TEST = "V02HighContrastUITests"
WEB_VO_SPEC = "v02_high_contrast_vo.spec.js"

# A colour is drawn, not spoken: no defect of V02 is heard, and nothing a
# screen reader says changes with the request for more contrast. The rows
# record what each example's texts and controls say, at the standard
# contrast level, so that the transcripts show the bad examples read as the
# good ones.
#
# Every row is a whole-utterance row ("== A / B / C" in tool/talkback.py's
# said()): the row's utterances must be exactly these, in this order, and
# nothing else; TalkBack's usage hint "Double-tap to activate" is allowed
# once at the end. A field's own hint is not that one, so it is written into
# the row as heard. Predicted first from the semantics tree; the first walk
# (2026-12-03, docs/evidence/probes/v02/talkback-round1-fail.md.txt) heard
# every row as predicted but the field in error, which TalkBack reads as
# its name with the error, a comma, an utterance of white space, the error
# again, the role and the hint: that row is written from it. The error in
# the name is the catalog's TestId (its MergeSemantics merges the error
# Text into the field's label, FL-183); the second is InputDecorator's
# Semantics(hint: errorText). Without the wrapper the error Text is its own
# node (docs/evidence/probes/v02/error_node.txt), not read in this row.
_FIELD_HINT = "Double-tap to edit text. Actions available, use Tap with 3 fingers to view"


def _whole(*utterances):
    return ([f"== {' / '.join(utterances)}"], [])


def _field(name):
    return _whole(name, "Edit box", _FIELD_HINT)


def _form(slug, field):
    return {
        f"v02-{slug}-body": _whole("We reply within two days."),
        f"v02-{slug}-email": field,
        f"v02-{slug}-send": _whole("Send", "Button"),
    }


# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). The walk (V02HighContrastTest.talkBackWalk) moves TalkBack
# focus to each text and control of each example in turn. Each walk is judged
# whole (V02 is in tool/talkback.py's STRICT set).
TALKBACK_EXPECT = {
    **_form("good-material", _field("Email")),
    "v02-good-cupertino-email": _field("Email Required"),
    **_form("bad-ignores-preference", _field("Email")),
    **_form("bad-hovered-error", _whole("Email Not valid,", "", "Not valid", "Edit box", _FIELD_HINT)),
    "v02-bad-no-contrast-variant-email": _field("Email Required"),
}

# tool/talkback.py: how the speech was captured.
TALKBACK_METHOD = (
    "TalkBack focus moved by ACTION_ACCESSIBILITY_FOCUS to each text and control of each "
    "example in turn, five seconds each, at the standard contrast level and in light mode, "
    "both set and checked, and witnessed on the rendered page before TalkBack starts "
    "(good-material drawn on the #FBF8FF page with its label in the standard #46464F; the same "
    "witness refuses the high level's drawing); speech read from TalkBack's verbose log. Each "
    "walk is judged whole: "
    "a wrong reading fails for good, and only a walk shown to be incomplete is walked again, up "
    "to three walks. Every row is judged as whole utterances, exactly those heard and in their "
    "order (\"== A / B\"), the usage hint allowed once at the end. A colour is not spoken: the "
    "rows record what each part is to TalkBack, and the contrast is measured from the Android "
    "tree test's screenshots"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "`XCUIVoiceOverService.moveForward()` from the top of the screen to its "
    "end (V02Walk, a copy of S16's S16Walk), in light mode with Increase Contrast off, "
    "witnessed on the rendered page before the walk (the appearance set light and read back, "
    "the page drawn #FBF8FF, good-material's label drawn #46464F, which Increase Contrast draws "
    "#000000; the test does not set Increase Contrast: the examples' words are the same with "
    "it), the appearance put back after, checked, and "
    "VoiceOver's state read first and put back after: a stop read twice in a "
    "row in the middle of the walk fails, and the last utterance read again "
    "twice is the end only when one move back then reads the stop before it "
    "and one move forward the last again; the walk must first read this "
    "example's own title, description and, for a bad example, its defect, "
    "then the \"Example\" heading, and after it exactly the expected stops, "
    "each compared with its runs of white space made one space. A move that "
    "gives no speech is checked by a move back and one forward again; unless "
    "the move back reads the stop before it, the stop is recorded as not "
    "known, which fails. A walk that does not reach the end fails, and every "
    "expected utterance is under 64 characters (a test refuses a longer one). "
    "A colour is not spoken: these rows record what each example's texts and "
    "controls say, not its defect",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "focus the Back button and capture VoiceOver's last phrase and its cursor's position there "
    "(the walk's start row), then `voiceOver.next()` to the end of the screen, capturing both "
    "over AppleScript after every move (collectWalk, web_tests/vo/v02_vo_walks.js, V01's copy of "
    "S16's walk with the S08 to S12 judge update and V01's text-field rules). Every phrase is "
    "recorded with its white space, a line break included, made single spaces. A move that "
    "changes the position, or that speaks a non-empty phrase other than the stop before it (or "
    "than the start, before the first stop), is a stop, and the position at each stop is the "
    "walk's positions row. A move that does neither is kept: one followed by a move on is an "
    "unresolved read, a gap after the stop before it, and is listed on the walk's unresolved row; "
    "two in a row are the end only when a move back then reads the stop before the last, not "
    "empty, at another position, and a move forward the last again at its position, both on the "
    "walk's end row; the move back may instead read VoiceOver's help about the stop before the "
    "last, naming its spoken role, at exactly that stop's recorded position; a failed witness is "
    "wrong for good. Every walk is judged whole (judgeWalk): the title, the description, a bad "
    "example's defect, the \"Example\" heading, and the expected list after it, each in its "
    "place; a stop past the last expected one, empty or not, is wrong; a wrong stop always wins, "
    "across a gap the next stop must be the next expected one or the one after it, and a walk "
    "that ran out of moves is wrong. Only a walk with no wrong stop and a gap, or a stop read as "
    "an empty phrase, is walked again, up to three walks, each its own row (`-walk-<n>`, a \"/\" "
    "in a stop written \"\\/\"), and it never passes. VoiceOver's own help message (\"You are "
    "currently on ...\" or \"in ...\") is left out only at the position of the stop before it, "
    "whose reading speaks the role the help names; it stays in the walk's row, and the web tree "
    "spec judges the transcript again from its rows by the same rule, from the positions row. "
    "Relaxed for the text fields only, by V01's rules: a field gets its hint or placeholder in "
    "its aria-label and a placeholder attribute when VoiceOver's cursor gives it focus "
    "(docs/evidence/probes/v02/fields_web.txt), so each field is one stop judged by a pattern: "
    "`^Email( Required){0,2} edit text$` for the four fields with a hint or a placeholder "
    "(bad-ignores-preference's alone also \"Email Required\", its name with focus and no role, "
    "FL-142's Chromium form, first heard in the fifth recording, "
    "docs/evidence/probes/v02/voiceover-web-round5-fail.md.txt), and "
    "`^Email( Required)? Not valid( Not valid( Required)?| Required( Not valid)?)? edit text$` "
    "for bad-hovered-error's field in error, whose aria-label holds the error (merged there by "
    "the catalog's TestId, FL-183) and whose aria-description is the error again, "
    "InputDecorator's hint (docs/evidence/probes/v02/error_field_web.txt); how "
    "many times \"Required\" and \"Not valid\" are read is recorded, not judged; such a field "
    "read again in a form of a field pattern at exactly its position is that stop read again, not "
    "a second stop: it stays in the walk's row and its position is written \"re-read <bounds>\" "
    "on the positions row, and the transcript judge takes a re-read only from that mark; when "
    "the last stop is a field, the end witness's move forward may read an empty phrase or "
    "another form of that stop, at exactly its recorded position; the move back must still "
    "freshly read the stop before the last, not empty, at another position, and may read it in "
    "its other field form only when that stop is a field, at exactly its recorded position. "
    "Every other stop is judged exactly, with no such leniency. By the principal's decision of "
    "2026-12-03 (S17's rule), one final \"end of group\" after the last expected stop, on an example "
    "whose last element the tree spec measures to be inside a group (all five), is recorded and not "
    "judged, with its own end witness: the move back reads the last expected stop (or, for a "
    "field, another of its forms) at exactly its recorded position and the move forward \"end of "
    "group\"; it anywhere else, twice, or with the "
    "last expected stop missing is wrong. The transcript must have exactly one "
    "result line, a pass counting one passed test for every browser and example. No runner retries. The browser's "
    "colour scheme, its forced colours and its contrast preference are set to light, none and "
    "no preference before each walk, so the request for more contrast is off, and witnessed: "
    "good-material, opened from a fresh load with forced colours active, draws its field with "
    "the darkest pixel in and round it #000000 (the witness's control in that browser), and "
    "opened again with those settings, #46464F, the request off (the page's "
    "#FBF8FF is the same either way); then the walked example, opened from a fresh load, has "
    "its media queries matching and its page drawn #FBF8FF; they are put back after, checked. A "
    "re-read and either end witness on a field are matched against the one field expected "
    "there, never by any field pattern. VoiceOver's last phrase is text: a colour is not in it, "
    "so what is judged is the words and the stops, not the contrast"
)
