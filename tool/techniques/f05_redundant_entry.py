"""Evidence tool registration for F05 Redundant entry.

Read by tool/evidence_common.py, which says what each name means."""

ID = "F05"
TITLE = "F05 Redundant entry"
ANDROID_TEST = "F05RedundantEntryTest"
IOS_TEST = "F05RedundantEntryUITests"
WEB_VO_SPEC = "f05_redundant_entry_vo.spec.js"

# TalkBack's hint after a text field, an utterance of its own (F03's
# recording).
_EDIT_HINT = "Double-tap to edit text. Actions available, use Tap with 3 fingers to view"

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). F05 is in STRICT: the walk is judged whole, and every row is
# a whole-utterance form ("== A / B / C" in tool/talkback.py's said()), so
# a name said inside other speech cannot pass. From the probe
# (docs/evidence/probes/f05/android.txt) and the recordings.
#
# A filled field is read with its value and no label (FL-015): the rows of
# the copied billing street address and of the carried order number are
# written to fail when the label starts being spoken, and the bad example's
# empty field, read with its label, is the control. The unchecked box says
# no state (FL-045); the box and the switch both say "checked" when pressed.
_SAME = "Billing address same as shipping address"
TALKBACK_EXPECT = {
    "f05-good-same-as-shipping-same": ([f"== {_SAME} / Check box / Double-tap to toggle"], []),
    "f05-good-same-as-shipping-same-ticked": (["== checked"], []),
    "f05-good-same-as-shipping-bill-street": ([f"== 12 Test Lane / Edit box / {_EDIT_HINT}"], []),
    "f05-good-same-as-shipping-count": (["== Changes: 12"], []),
    "f05-good-cupertino-same": ([f"== off. / {_SAME} / Switch / Double-tap to toggle"], []),
    "f05-good-cupertino-same-ticked": (["== checked"], []),
    "f05-good-cupertino-bill-street": ([f"== 12 Test Lane / Edit box / {_EDIT_HINT}"], []),
    "f05-good-cupertino-count": (["== Changes: 12"], []),
    # Next is pressed before the marker, so whatever TalkBack says as the
    # second step opens is not credited here (the first recording heard no
    # title at the field).
    "f05-good-steps-confirm-order": ([f"== ORD-0042 / Edit box / {_EDIT_HINT}"], []),
    "f05-bad-asks-again-confirm-order": ([f"== Order number / Edit box / {_EDIT_HINT}"], []),
}

TALKBACK_METHOD = (
    "On each address example the shipping street address is typed (click, then keys) and the "
    "keyboard put away; TalkBack's focus is put on the box or the switch, which is then pressed "
    "with its click action, and TalkBack's focus is put on the billing street address it filled "
    "in, then on the change count. On each step example the order number is typed, the keyboard "
    "put away and Next pressed with its click action; TalkBack's focus is then put on the second "
    "step's order number. A marker is logged before each, and what TalkBack says until the next "
    "marker is credited to it. Speech is read from TalkBack's verbose log"
)

VOICEOVER_WEB_METHOD = (
    "On each address example the shipping address is typed with the keyboard and DOM focus put on "
    "the box or the switch, which VoiceOver's activation (VO-Space) then ticks; VO-Right onto the "
    "billing street address the tick filled in, VO-Left back onto the box, and VO-Right onto the "
    "field again. On each step example the order number is typed, focus put on Next, which "
    "VoiceOver's activation presses; VO-Right twice, to the second step's title and onto its order "
    "number, then VO-Left and VO-Right again. VoiceOver's last phrase is read every 50 ms for 3 s "
    "after each (6 s as the step opens), and the page read after each: whether the box is checked, "
    "the field's value in the page, what has focus, and the count. Guidepup's one read of VoiceOver's "
    "last phrase after each action (its \"initial\" capture) is read at once after it and judged as the "
    "row's first phrases, marked [logged], before the polling: left out only when it is exactly the "
    "phrase from before the action, never cut, and split at full stops only to take VoiceOver's help "
    "apart from page speech, every piece of which is judged"
)
