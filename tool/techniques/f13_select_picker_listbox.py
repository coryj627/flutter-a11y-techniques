"""Evidence tool registration for F13 Select, picker, and listbox.

Read by tool/evidence_common.py, which says what each name means."""

ID = "F13"
TITLE = "F13 Select, picker, and listbox"
ANDROID_TEST = "F13SelectPickerListboxTest"
IOS_TEST = "F13SelectPickerListboxUITests"
WEB_VO_SPEC = "f13_select_picker_listbox_vo.spec.js"

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Every row is a whole-utterance form ("== A / B" in
# tool/talkback.py's said()): the row's utterances exactly, in order, with
# TalkBack's usage hint allowed once at the end. A word match would let
# extra speech pass: "Card" is both the value and a word of the status line.
TALKBACK_EXPECT = {
    # A DropdownButton: "collapsed", its name with the value in it, and
    # Button; nothing says drop-down list (FL-640). bad-no-label's name is
    # the value alone.
    "f13-good-form-field-control": (["== collapsed. / Payment type Card / Button"], []),
    "f13-bad-no-label-control": (["== collapsed. / Card / Button"], []),
    # Its menu, a route: TalkBack names it and goes to the chosen item, read
    # with its place and no state (FL-641).
    **{f"f13-{slug}-opened": (["== Popup menu / Card / 1 of 3. In list. 3 items"], [])
       for slug in ("good-form-field", "bad-no-label")},
    **{f"f13-{slug}-transfer": (["== Transfer / 2 of 3"], []) for slug in ("good-form-field", "bad-no-label")},
    # Transfer chosen: the menu closes; TalkBack is back on the control.
    "f13-good-form-field-chosen": (["== Out of list / collapsed. / Payment type Transfer / Button"], []),
    "f13-bad-no-label-chosen": (["== Out of list / collapsed. / Transfer / Button"], []),
    # A CupertinoPicker merged with its label: a slider whose name is the
    # value and the label; a swipe up says the new value.
    "f13-good-picker-picker": (["== Card, Payment type / Slider"], []),
    "f13-good-picker-changed": (["== Transfer, Payment type"], []),
    "f13-good-popup-picker-control": (["== Payment type Card / Button"], []),
    "f13-good-popup-picker-opened": (["== Card, Payment type / Slider"], []),
    "f13-good-popup-picker-picker": (["== Card, Payment type / Slider"], []),
    "f13-good-popup-picker-changed": (["== Transfer, Payment type"], []),
    # A DropdownMenu with selectOnly, off the web: its value, its role and
    # its label as a hint; the defect is on the web.
    "f13-bad-select-only-menu-control": (["== collapsed. / Card / Button / Payment type"], []),
}

TALKBACK_METHOD = (
    "Every step is a row, with a marker logged before it, and TalkBack is given six seconds after "
    "it. In a DropdownButton's example TalkBack's focus is put on the control (`control`), which is "
    "activated with the click action, as a double tap does (`opened`); TalkBack's focus is put on "
    "Transfer (`transfer`), which is activated (`chosen`). On a picker, TalkBack's focus is put on "
    "its slider (`picker`) and the scroll forward action is made, as a swipe up does (`changed`); "
    "the popup picker's button is focused and activated first. Speech is read from TalkBack's "
    "verbose log"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` moves its cursor to the control, which it reads (`control`); "
    "`doubleTap()` activates a DropdownButton or the popup's button, and what VoiceOver reads by "
    "itself next is `opened`, then `moveForward()` (`then`); on a picker's adjustable element "
    "`swipeUp()`, which VoiceOver takes as its increment gesture, and what it then says "
    "(`changed`)",
    "Spoken, in order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "DOM focus is put on Pay, the button after the control, and VoiceOver's cursor moved back one "
    "element onto the control (`control`), since a DropdownMenu with selectOnly has no element the "
    "browser can focus (FL-642); on the inline picker that move reaches only the end of the "
    "label's group, so its slider is given DOM focus, which the cursor follows. Then VoiceOver's "
    "own activation (VO-Space, `opened`); in a DropdownButton's menu Down and Enter, passed to the "
    "page (`moved`, `chosen`); in the popup, Tab, which the browser takes to the slider "
    "(`picker`); on a picker's slider Up, passed to the page (`adjusted`); Escape in the popup "
    "(`closed`). Each row is judged by whole utterances, VoiceOver's hints taken out; a row where "
    "nothing was heard is followed by a move of VoiceOver's cursor that must give fresh speech. "
    "Every speech capture reads VoiceOver's last phrase every 50 ms"
)
