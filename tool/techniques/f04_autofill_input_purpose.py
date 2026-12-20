"""Evidence tool registration for F04 Autofill and input purpose.

Read by tool/evidence_common.py, which says what each name means."""

ID = "F04"
TITLE = "F04 Autofill and input purpose"
ANDROID_TEST = "F04AutofillInputPurposeTest"
IOS_TEST = "F04AutofillInputPurposeUITests"
WEB_VO_SPEC = "f04_autofill_input_purpose_vo.spec.js"

# The fields TalkBack is walked over, by marker, with their names.
_FIELDS = (
    ("f04-good-address-name", "Full name"),
    ("f04-good-address-street", "Street address"),
    ("f04-good-address-city", "City"),
    ("f04-good-address-region", "State or region"),
    ("f04-good-address-postal", "Postal code"),
    ("f04-good-one-time-code-code", "Verification code"),
    ("f04-good-cupertino-given", "Given name"),
    ("f04-good-cupertino-family", "Family name"),
    ("f04-good-new-account-email", "Email"),
    ("f04-bad-autofill-off-postal", "Postal code"),
    ("f04-bad-wrong-hint-family", "Family name"),
    ("f04-bad-no-group-email", "Email"),
)
_PASSWORDS = (
    ("f04-good-new-account-password", "New password"),
    ("f04-bad-no-group-password", "New password"),
)

# TalkBack's hint after a text field, an utterance of its own (F03's
# recording).
_EDIT_HINT = "Double-tap to edit text. Actions available, use Tap with 3 fingers to view"

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that
# must not be). Every row is a whole-utterance form ("== A / B / C" in
# tool/talkback.py's said()): the field's name, its role, and TalkBack's
# hint for a text field, exactly and in order, so a name said inside other
# speech cannot pass. A field's purpose is not spoken: a field with the
# wrong hint, or none, is read as a good one is.
TALKBACK_EXPECT = {
    **{ident: ([f"== {name} / Edit box / {_EDIT_HINT}"], []) for ident, name in _FIELDS},
    # The password flag is spoken as its own "password" before the role
    # (F03).
    **{ident: ([f"== {name} / password. Edit box / {_EDIT_HINT}"], []) for ident, name in _PASSWORDS},
}

TALKBACK_METHOD = (
    "TalkBack's focus is put on each field in turn; a marker is logged before each, and what "
    "TalkBack says in the next five seconds is credited to it. Nothing is typed. Speech is read "
    "from TalkBack's verbose log"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "`XCUIVoiceOverService.moveForward()` from the top of the screen to the change count, which "
    "is the last element of every example. What is shown is everything between the \"Example\" "
    "heading and the count. Nothing is typed",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "focus the Back button, wait until VoiceOver has been quiet for two seconds, then move with "
    "VO-Right to the end of the screen; after each move the phrase Guidepup logged for it is "
    "taken first (on a field VoiceOver follows its speech at once with help, which then becomes "
    "its last phrase), then VoiceOver's last phrase is read every 50 ms for a second and a half "
    "and every new phrase is kept (\" + \" between the phrases of one stop). VoiceOver's last "
    "phrase is also read before each move: a phrase new there came after the last window, and is "
    "kept with the stop VoiceOver is on, marked [late]. VoiceOver's help is shown, and left out of "
    "the judgement only on the kind of stop it was heard on. Every stop from the page's heading to "
    "the change count must be exactly its expected phrase, and a late phrase may only be its "
    "stop's help; after the count only the count again, its help, or one \"end of group\" may "
    "come. A walk is judged wrong as soon as a phrase or a completed stop makes it so, and stays "
    "wrong; a stop on text that caught only its help, or a notification, makes a walk otherwise "
    "right incomplete, to record again. VoiceOver's cursor moving onto a field also focuses it, so "
    "each field is read as it is while focused, when its autofill attributes are set"
)
