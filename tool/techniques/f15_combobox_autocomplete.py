"""Evidence tool registration for F15 Combobox and autocomplete.

Read by tool/evidence_common.py, which says what each name means."""

ID = "F15"
TITLE = "F15 Combobox and autocomplete"
ANDROID_TEST = "F15ComboboxAutocompleteTest"
IOS_TEST = "F15ComboboxAutocompleteUITests"
WEB_VO_SPEC = "f15_combobox_autocomplete_vo.spec.js"

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Every row is a whole-utterance form ("== A / B" in
# tool/talkback.py's said()): the row's utterances exactly, in order, with
# TalkBack's usage hint allowed once at the end.
TALKBACK_EXPECT = {
    f"f15-{slug}-{row}": (["== (not recorded yet)"], [])
    for slug in ("good-autocomplete", "good-dropdown-menu", "bad-no-label")
    for row in ("field", "editing", "typed", "narrowed", "emptied", "refilled", "option", "chosen")
}

TALKBACK_METHOD = (
    "Every step is a row, with a marker logged before it, and TalkBack is given six seconds after "
    "it. TalkBack's focus is put on the field (`field`), which is clicked, as a double tap does "
    "(`editing`), and the screen scrolled to its end, so that the list's room is in view above the "
    "soft keyboard; \"l\", \"o\" and \"x\" are typed and the x deleted (`typed`, `narrowed`, "
    "`emptied`, `refilled`): the list opens, narrows to London, empties and comes back. TalkBack's "
    "focus is put on London (`option`), which is clicked (`chosen`); then the test checks where "
    "TalkBack's focus went. Speech is read from TalkBack's verbose log"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "with VoiceOver off, the field is tapped and the screen dragged up from the status line, so that "
    "the list's room is in view above the soft keyboard; then with VoiceOver on, `tap()` moves its cursor to the field (`field`) and `doubleTap()` activates "
    "it (`editing`); \"l\", \"o\" and \"x\" are typed with `typeText` and the x deleted "
    "(`typed`, `narrowed`, `emptied`, `refilled`); `tap()` moves the cursor to London (`option`) "
    "and `doubleTap()` chooses it (`chosen`). Each row is every distinct utterance read every "
    "150 ms for five seconds (four after `field` and `editing`, three after `option`), without the "
    "first when it is the one the row before ended with, \"(nothing new)\" when there is no other; "
    "rows are separated by \" // \"",
    "Spoken, row by row",
)

VOICEOVER_WEB_METHOD = (
    "DOM focus on Search, then on the field, which VoiceOver follows; \"l\", \"o\" and \"x\" typed with "
    "VoiceOver's keyboard (voiceOver.type), then Backspace, Down and Enter (voiceOver.press). Each row's "
    "new phrases, read every 50 ms for four seconds, are judged as whole utterances, with the page's "
    "status line, suggestions, field value, aria-expanded and DOM focus read after it; speech heard "
    "after a row's capture, before the next action, is judged with that row"
)
