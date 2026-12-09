"""Evidence tool registration for C16 Toolbar.

Read by tool/evidence_common.py, which says what each name means."""

ID = "C16"
TITLE = "C16 Toolbar"
ANDROID_TEST = "C16ToolbarTest"
IOS_TEST = "C16ToolbarUITests"
WEB_VO_SPEC = "c16_toolbar_vo.spec.js"

_ALL = ("good-material", "good-widgets", "bad-unnamed", "bad-no-keyboard")
_BUTTONS = (("copy", "Copy"), ("share", "Share"), ("print", "Print"))

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Every row is a whole-utterance form ("== A / B" in
# tool/talkback.py's said()): the row's utterances exactly, in order, with
# TalkBack's usage hint allowed once at the end, as C08's and C11's are. A
# word match would let extra speech pass: "Print" read with the next
# button's speech, or a name said twice, would still hold the word.
TALKBACK_EXPECT = {
    # The toolbar's name, a node of its own with no role: the AppBar's
    # title in good-material and bad-unnamed, the group's label in
    # good-widgets. bad-no-keyboard has none.
    "c16-good-material-name": (["== Note actions"], []),
    "c16-bad-unnamed-name": (["== Note actions"], []),
    "c16-good-widgets-toolbar": (["== Note actions"], []),
    # Each button: its name and its role. An IconButton's tooltip, its
    # name, is read in one utterance with its role ("Copy. Button"); the
    # hand-built buttons of bad-no-keyboard, named by Semantics(label:),
    # are read as two ("Copy / Button").
    **{f"c16-{slug}-{part}": ([f"== {name}. Button"], [])
       for slug in _ALL if slug != "bad-no-keyboard" for part, name in _BUTTONS},
    **{f"c16-bad-no-keyboard-{part}": ([f"== {name} / Button"], [])
       for part, name in _BUTTONS},
    # The defect of bad-unnamed: Print has no name, and TalkBack says only
    # its role.
    "c16-bad-unnamed-print": (["== Button"], []),
}

TALKBACK_METHOD = (
    "TalkBack's focus is put on the toolbar's name, where it has one (the AppBar's title, or the "
    "group's label in good-widgets), and on each of its three buttons in turn; a marker is logged "
    "before each, and what TalkBack says in the next four seconds is credited to it. Speech is "
    "read from TalkBack's verbose log"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` moves its cursor to Copy, which it reads; then `moveForward()` "
    "twice, to Share and Print, and once more, past the toolbar. Then `moveBackward()` from Copy, "
    "to what comes before the buttons",
    "Spoken: on Copy / moves forward / back from Copy",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "VoiceOver's cursor is put on Copy by giving the element focus (on Save in bad-no-keyboard, "
    "whose buttons take no focus); then three moves with VO-Right, each followed for a second and "
    "a half, and one move back from Copy with VO-Left (in bad-no-keyboard, VO-Left from Save until "
    "Copy is read, and once more). Each phrase, VoiceOver's own hint sentences taken out, must be "
    "one whole announcement the place permits, in the forms C16's first web recording measured in "
    "Chromium: a button \"<name> button\", with no comma, then its text \"<name>\" alone may "
    "follow as a phrase of its own; bad-unnamed's Print \"button\" alone; Copy given focus in "
    "good-widgets \"Copy button Note actions group\", the group VoiceOver enters; the move past "
    "the toolbar its text or its \"Pressed:\" line alone, and in good-widgets \"end of Note "
    "actions group\", then \"Copy\" alone, as measured; and the move back the toolbar's name "
    "alone, \"Note actions\" (\"Note actions group\" in good-widgets), or the note's title "
    "alone in bad-no-keyboard. No phrase may announce a toolbar, \"toolbar\" as the role word "
    "after a name: "
    "Flutter has no toolbar role (FL-790), and a phrase that does is a contradiction of what the "
    "page has. The start's record keeps the phrase VoiceOver said just before focus (\"before:\"): "
    "a start with no announcement of the control, whose before-focus phrase is exactly that "
    "announcement, is one the capture dropped as a repeat, and is incomplete"
)
