"""Evidence tool registration for C17 Carousel.

Read by tool/evidence_common.py, which says what each name means."""

ID = "C17"
TITLE = "C17 Carousel"
ANDROID_TEST = "C17CarouselTest"
IOS_TEST = "C17CarouselUITests"
WEB_VO_SPEC = "c17_carousel_vo.spec.js"

_GOOD = ("good-widgets", "good-material")
_BUTTONS = (*_GOOD, "bad-dots-only", "bad-tappable-slides")

# tool/talkback.py: marker -> (phrases that must be spoken, phrases that must
# not be). Every row is a whole-utterance form ("== A / B" in said()): the
# row's utterances exactly, in order, with TalkBack's usage hint allowed once
# at the end. On what is no control the hint for one is forbidden.
_NO_ACTION = ["Double-tap to activate"]
TALKBACK_EXPECT = {
    # The carousel's own node: its visible label, with no role (FL-320).
    **{f"c17-{slug}-carousel": (["== Recipes of the week"], _NO_ACTION) for slug in _GOOD},
    **{f"c17-{slug}-next": (["== Next slide / Button"], []) for slug in _BUTTONS},
    # The click action on it, as a double tap does, with TalkBack's focus
    # left there: the live text says the new position.
    **{f"c17-{slug}-click": (["== Slide 2 of 5"], []) for slug in _GOOD},
    # The defect: nothing says that the slide changed. The row after it is
    # what shows that speech was still being captured.
    "c17-bad-dots-only-click": (["(must be silent)"], []),
    # The new slide: its name, its text and its button.
    **{f"c17-{slug}-slide": (["== Herb omelette"], _NO_ACTION) for slug in (*_GOOD, "bad-dots-only")},
    **{f"c17-{slug}-text": (["== Three eggs and chives. Ready in 10 minutes."], _NO_ACTION) for slug in _GOOD},
    **{f"c17-{slug}-save": (["== Save Herb omelette / Button"], []) for slug in _GOOD},
    # Nothing before the slide but its position.
    "c17-bad-swipe-only-position": (["== Slide 1 of 5"], _NO_ACTION),
    "c17-bad-swipe-only-slide": (["== Lentil soup"], _NO_ACTION),
    # The defect: the slide is offered as something to activate.
    "c17-bad-tappable-slides-slide": (
        ["== Lentil soup Red lentils and cumin. Ready in 30 minutes. / Double-tap to activate"], []),
}

TALKBACK_METHOD = (
    "Every step is a row, with a marker logged before it, and TalkBack is given six seconds after "
    "it. TalkBack's focus is put on the carousel's own node (`carousel`) and on Next slide "
    "(`next`); the click action is performed on that button, as a double tap does, with TalkBack's "
    "focus left there (`click`); then TalkBack's focus is put on the new slide's node (`slide`), "
    "its text (`text`) and its Save button (`save`). In `bad-swipe-only`, which has no button, it "
    "is put on the position and on the first slide. `bad-no-stop` is not walked: its defect is a "
    "change with nothing done, which the Android tree test reads. Speech is read from TalkBack's "
    "verbose log"
)

VOICEOVER_IOS_METHOD = (
    "with VoiceOver on, `tap()` moves its cursor to Next slide (`next`); `doubleTap()` presses it, "
    "and what VoiceOver says by itself over five seconds is read (`after the double tap`); then "
    "`moveForward()` goes from the button into the new slide, up to the line Saved, without the "
    "tree being read first (`forward`). In `bad-swipe-only` and `bad-tappable-slides` `tap()` "
    "moves the cursor to the position and `moveForward()` goes on from there. `bad-no-stop` is not "
    "walked: its defect is a change with nothing done, which the iOS tree test reads. In the two examples made of a `CarouselView` one "
    "move, before the slide, gives no speech, shown as `(no speech)`: the stop that C07's FL-855 "
    "describes. A second one, or one elsewhere, fails",
    "Spoken, in order",
)

# tool/voiceover_web.py: how the speech was captured.
VOICEOVER_WEB_METHOD = (
    "Next slide is given DOM focus, and VoiceOver's cursor follows (`next`); then it is activated "
    "with VoiceOver's own command (VO-Space) and VoiceOver's phrases over the next five seconds "
    "are read, with the position, the name of every slide in the page and the element with DOM "
    "focus, read in one browser call (`step`); then VO-Right goes to the end of the example "
    "(`walk`): in the good examples after one VO-Left, to Previous slide, so that the position is "
    "read anew; in `bad-swipe-only`, which has no button, from Back, through the page's head. In "
    "`bad-no-stop` nothing is done for five seconds, and the position and the slide are read "
    "before and after (`turn`), and nothing may be said: that is right only if no notification was "
    "read and less than 1.5 s could have gone unread, and the row gives that time; while the slide is then not its position's, as for a moment on a "
    "right page, they are read again, three times at most. After that one VO-Left, to Previous slide, "
    "must be heard (`walk`): it shows that speech was still being captured once the silence was over. The walk makes no further move once one "
    "has brought a notification, or nothing but a hint: unless its last stop was heard as well, or something "
    "in it is wrong, it is then incomplete, and made again. A walk is incomplete too if a stop was "
    "not heard after a hint alone that may be its own, or if nothing was heard on three moves in a "
    "row, or on the single move of `bad-no-stop`, which ends it. Each command waits until VoiceOver has given its hint for the stop before, or for a limit "
    "made from the length of what it said. VoiceOver's last phrase is read throughout, "
    "with a pause of 50 ms between two reads. The page speech of a row must be what the row expects, in order, each phrase once. "
    "What is said once the row has been listened to is marked `later`, and can make it worse but "
    "never better; a row of which only hints or notifications were heard, in time or late, is "
    "incomplete. A hint of VoiceOver's before the row's own words is only shown; after them, or "
    "late, it may not name a role that the stop does not have"
)
