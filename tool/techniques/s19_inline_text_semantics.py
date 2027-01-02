"""Evidence tool registration for S19 Inline text semantics.

Read by tool/evidence_common.py, which says what each name means."""

ID = "S19"
TITLE = "S19 Inline text semantics"
ANDROID_TEST = "S19InlineTextSemanticsTest"
IOS_TEST = "S19InlineTextSemanticsUITests"
WEB_VO_SPEC = "s19_inline_text_semantics_vo.spec.js"

_INGREDIENTS = "Ingredients: wheat flour, sugar, milk, salt."

# Each example's texts, in order, as TalkBack is to say them.
_TEXTS = {
    "good-words": ["Was $20, now $15"],
    "good-label": ["Was $20, now $15"],
    "good-span-label": ["The sample held 10 to the power of 6 cells."],
    "good-allergens": [_INGREDIENTS, "Allergens: wheat and milk."],
    # The defects (FL-021): the letters, and nothing of the line, the bold or
    # the raised place.
    "bad-line-through": ["$20 $15"],
    "bad-bold": [_INGREDIENTS, "Allergens are in bold."],
    "bad-raised": ["The sample held 10 6 cells."],
}

# tool/talkback.py: identifier -> (phrases that must be spoken, phrases that
# must not be). "== ..." is the whole utterance (said() in tool/talkback.py),
# so that a word added for a style is a wrong reading. That form lets
# TalkBack's usage hint come after it, and nothing of S19 can be acted on, so
# the hint is forbidden.
TALKBACK_EXPECT = {
    f"s19-{slug}-{i}": ([f"== {text}"], ["Double-tap to activate"])
    for slug, texts in _TEXTS.items()
    for i, text in enumerate(texts, 1)
}

# tool/talkback.py: how the speech was captured.
TALKBACK_METHOD = (
    "ACTION_ACCESSIBILITY_FOCUS on each text of each example, in order, five seconds each; speech "
    "read from TalkBack's verbose log, which holds the words sent to the voice and not the sound: "
    "how \"$\" is said is not in it. TalkBack's settings are its defaults. Each row is a "
    "whole utterance, and each walk is judged whole: a wrong reading fails for good, and only a "
    "walk shown to be incomplete is walked again"
)

# tool/voiceover_ios.py: (how the speech was captured, heading of the
# transcript column).
VOICEOVER_IOS_METHOD = (
    "`XCUIVoiceOverService.moveForward()` from the top of the screen to its end (S16Walk.walk, "
    "which says when a walk is at its end); the walk must first read this example's own title and "
    "description, and what is shown is everything after the \"Example\" heading. The service gives "
    "the words, not the sound",
    "Spoken, in swipe order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "focus the Back button, then `voiceOver.next()` once for each row, to the example's last text. "
    "VoiceOver's last phrase is read over AppleScript all the time beside the walk "
    "(web_tests/vo/listener.js), and after each command the walk waits for VoiceOver's hint or for "
    "a limit (web_tests/vo/speech_end.js). A row is everything said from its move to the next one, "
    "judged whole, macOS notifications and VoiceOver's hints left out, but for a hint that is not "
    "true of the stop, which is wrong (judge, web_tests/vo/s19_vo_walks.js). Chromium only"
)
