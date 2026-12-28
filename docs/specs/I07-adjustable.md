# Spec: I07 Adjustable (increase / decrease)

Status: Draft 1 (2026-12-25), written with the build; every layer has passed.
Flutter pin: 3.47.5. The web was measured in Chromium only.

A control that a screen reader moves a step up or down in place: which
Flutter widgets are one, how big a step is, and what is spoken after it.
Neighbours, none of them rebuilt here: the name, keys and pointer of a
slider in general ([F10](F10-slider.md)), two thumbs (F11), a stepper
(F12, which Flutter does not have), wheels
([F13](F13-select-picker-listbox.md), F16), a rating's wording
([F18](F18-rating-control.md)), a value that exists and is kept up to date
([S14](S14-values-and-state-descriptions.md)).

## 1. Rule

A control whose value goes up and down in steps says its name, its value in
words, and that it can be adjusted. One adjust gesture moves it exactly one
step, every value can be reached that way, and what is spoken afterwards is
the value it now has. Use a Flutter widget that already sends the actions;
do not build one.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Applies | Limitation ([FL-028](../flutter-limitations.md#fl-028)) |

On the web Flutter makes every node with an increase or decrease action an
`<input type="range" role="slider">` and leaves its label on the element
around it, so no adjustable control has a name (R1), and no parameter
changes that. VoiceOver in Chromium says the label as a group round the
slider, "Text size group", and the slider itself is only "Large slider".
This alone decides the status.

The good examples meet other limitations there, with which the other
requirements are still met: the numbers of the range in the page are
stand-ins ([FL-125](../flutter-limitations.md#fl-125)), and the words are
right (R2); a `CupertinoSlider` takes no keyboard focus
([FL-120](../flutter-limitations.md#fl-120)), and its step buttons are the
keyboard's way (R7), by Space only, since Enter does not press a
`CupertinoButton` ([FL-002](../flutter-limitations.md#fl-002)); and a
`CupertinoButton` disabled at a limit is not reported as disabled
([FL-001](../flutter-limitations.md#fl-001)) and loses focus
([FL-633](../flutter-limitations.md#fl-633)). All but FL-125 and FL-002 are
so on Android and iOS too. On Android `good-material`'s keyboard focus is
also reported on Back, while the arrow keys move the slider
([FL-692](../flutter-limitations.md#fl-692)).

F10 has the same status for the same reason. F18 applies on the web through a radio group,
which is not an adjustable control.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | An adjustable control's name and role must be determinable, a value the user can set must be settable by assistive technology, and changes to it available to assistive technology. |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) | The same change must be possible from a keyboard. The inventory names 4.1.2 only; 2.1.1 is added, as in F18, since Flutter's arrow keys move by the same step as the adjust actions. |

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | It has a name | [iOS SwiftUI: Adjustable Action](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/AdjustableAction.md) (a label is needed with the action); 4.1.2 |
| R2 | It has a value apart from its name, in words where a number means little | Adjustable Action (a value is needed too); [MDN: aria-valuetext](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-valuetext) |
| R3 | It is exposed as adjustable | [Apple: adjustable trait](https://developer.apple.com/documentation/uikit/uiaccessibilitytraits/adjustable); 4.1.2 (role) |
| R4 | Increase and decrease each move it one suitable step, and reach every value the user can set | [Apple: accessibilityIncrement()](https://developer.apple.com/documentation/objectivec/nsobject-swift.class/accessibilityincrement()) (by an appropriate amount); 4.1.2 |
| R5 | The value reported after a step is the value it has | 4.1.2 (notification of changes) |
| R6 | It stops at its ends | The guards in the source's [AdjustableActionView.swift](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/iOSswiftUIa11yTechniques/AdjustableActionView.swift) |
| R7 | The keyboard can make the same change | [APG: Slider](https://www.w3.org/WAI/ARIA/apg/patterns/slider/) (the arrow keys); 2.1.1 |

The iOS source also says that native controls need no extra code, which is
this technique's rule. Its sample's named actions are I05's subject. Its bad
example, a row of star buttons, has several defects, which is why F18
dropped the same thing.

The APG's Home and End are not required: the sources of the adjust action
do not ask for them, `Slider` has none
([FL-122](../flutter-limitations.md#fl-122)), and F10 shows them.

Flutter references for the mechanisms used:

- [`Slider.divisions`](https://api.flutter.dev/flutter/material/Slider/divisions.html) and [`Slider.semanticFormatterCallback`](https://api.flutter.dev/flutter/material/Slider/semanticFormatterCallback.html)
- [`CupertinoSlider`](https://api.flutter.dev/flutter/cupertino/CupertinoSlider-class.html)
- [`SemanticsProperties.increasedValue`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/increasedValue.html) and `decreasedValue`
- [`MergeSemantics`](https://api.flutter.dev/flutter/widgets/MergeSemantics-class.html) (through `TestId`) and [`ExcludeSemantics`](https://api.flutter.dev/flutter/widgets/ExcludeSemantics-class.html)

### The widgets that send the actions

The only ones in the SDK (3.47.5, source read for `onIncrease`):

| Widget | One step | Words of the value | At the ends | Keyboard |
| --- | --- | --- | --- | --- |
| `Slider` | One division; without `divisions` 5% of the range, 10% on iOS and macOS ([FL-800](../flutter-limitations.md#fl-800)) | `semanticFormatterCallback`, which also words the next values | The action stays, the value repeats | The arrow keys, the same step |
| `RangeSlider` | As `Slider`, but 5% on macOS | `semanticFormatterCallback` | F11 | [FL-621](../flutter-limitations.md#fl-621) |
| `CupertinoSlider` | One division, or 10% | No parameter: a percentage ([FL-691](../flutter-limitations.md#fl-691)) | As `Slider` | None ([FL-120](../flutter-limitations.md#fl-120)) |
| `CupertinoPicker`, and so the date and timer pickers | One item | The items' own labels | The action is removed | None ([FL-644](../flutter-limitations.md#fl-644)) |
| The time picker's hour and minute | One, wrapping round | "Select hours 9" | Wraps | [FL-672](../flutter-limitations.md#fl-672) |

## 5. Examples

One setting in every example: "Text size", with the values Small, Medium,
Large and Extra large, starting at Medium. "Changes: N", plain text, counts
the changes.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | A slider that moves one text size a step and says each in words | `Slider(max: 3, divisions: 3, semanticFormatterCallback:)`, merged with the text "Text size" by `TestId`; the visible value in `ExcludeSemantics` | R1 to R7 (R1 not on the web, FL-028) |
| `good-cupertino` | Cupertino | The same on a `CupertinoSlider`, with two step buttons | `CupertinoSlider(max: 3, divisions: 3)` merged with its text; `Semantics(value:, increasedValue:, decreasedValue:)` round it for the words; `CupertinoButton.tinted` "Smaller" and "Larger", each disabled where there is no step left | R1 to R6 by the slider (R1 not on the web, FL-028); R7 by the buttons only |

`good-cupertino` meets R7 by its buttons, not by its slider: a
`CupertinoSlider` takes no keyboard focus (FL-120) and no tap away from its
thumb ([FL-121](../flutter-limitations.md#fl-121)). On the web the
buttons take Space and not Enter
([FL-002](../flutter-limitations.md#fl-002)); C01's `Actions` round the
button is a fill outside the widget and is not added. It is not a custom
solution: only words are added, and the slider keeps its own role and its
own actions (`docs/custom-solutions.md`). The documentation of
`increasedValue` and `decreasedValue` asks for `onIncrease` and `onDecrease`
with them: here they are the slider's own, on the same node after the merge,
as measured on each platform (section 7).

### Bad

| Slug | Defect | Cause | Violates | Fails |
| --- | --- | --- | --- | --- |
| `bad-stuck-step` | A screen reader's swipe up or down and an arrow key do nothing: the size stays Medium. Only a tap or a drag changes it | `good-material` without `divisions`: a step is 0.15 or 0.3, and `onChanged` rounds it back | R4 (and R7, the same cause) | 4.1.2, 2.1.1 |
| `bad-no-adjust` | It is read as text, only its name and its value: nothing says it can be adjusted, and a swipe does nothing | `good-cupertino`'s slider replaced in the semantics by `Semantics(label:, value:, excludeSemantics: true)`. The buttons still work | R3 (and R4, the same cause) | 4.1.2 |
| `bad-next-value` | On Android, after the adjust action TalkBack's swipe up sends, from Medium, the screen says "Large" and TalkBack says "67%" | `good-cupertino` with `value:` given, `increasedValue:` and `decreasedValue:` left out, so TalkBack speaks the slider's percentages ([FL-038](../flutter-limitations.md#fl-038)) | R5, R2 | 4.1.2 |

Each is one of the good examples with one thing changed. On Android each
has exactly one defect of its own. On iOS and the web so have the first two,
and `bad-next-value` has none: VoiceOver on iOS says the value the slider
then has, and the web never gets the next values, so VoiceOver in Chromium
reads it as it reads `good-cupertino`. On the web `bad-stuck-step` and
`bad-next-value` also have the widget's missing name (FL-028), which cannot
be separated from them. The defect texts say this.

`bad-no-adjust` and `bad-next-value` also carry what their step buttons have
in `good-cupertino`: at a limit the disabled button is not reported as
disabled ([FL-001](../flutter-limitations.md#fl-001); their defect texts name
it), focus leaves it ([FL-633](../flutter-limitations.md#fl-633)), and on the
web Enter does not press them
([FL-002](../flutter-limitations.md#fl-002)). These are limitations of the
widget, not part of the defect.

`bad-stuck-step`'s formatter rounds as its `onChanged` does, so that no
value it does not have is spoken: with an unrounded one TalkBack said "1.15"
while the value stayed 1.00 (probe p06), a second defect.

Not repeated here: a missing name, a missing value (F10, F18) and a stale
value (S14).

**No widgets-layer example.** The widgets layer has no adjustable widget.
`Semantics(onIncrease:, onDecrease:)` on a drawn control is a control built
by hand, which S14 `good-rating` and F10 `good-custom` already show and flag
as custom solutions.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | As Android and as iOS. The example list and that none is a custom solution; the guidelines in light and dark, and at 200% text on a 320 by 640 screen, for the good examples. Each slider: one slider named "Text size", its value in words, both actions, no node for the visible value. The three that move: every size by the actions, a step at a time, and nothing past the ends; at every size, the next values are the sizes a step gives (`bad-next-value`: they are percentages, its defect). `good-material`: Tab and the arrow keys. The Cupertino examples: Tab goes past the slider to the buttons, Space moves the size. FL-633 and FL-001 at Extra large; Smaller disabled at Small. `bad-stuck-step`: neither the actions nor the arrow keys change it, a tap does. `bad-no-adjust`: no slider role and no action, the buttons work. FL-121 and FL-800, each with its positive control. |
| L3 web | Each slider is one `<input type="range">` with no accessible name (FL-028), `aria-valuetext` in words, stand-in numbers ([FL-125](../flutter-limitations.md#fl-125)). A step is made as an adjust command makes it, through the input's change event: one size each, and nothing past either end. The keyboard as in L1, but Enter does nothing on a step button (FL-002) and Space presses it; FL-001 at Extra large. The two page readings of the VoiceOver walk, whether the key arrived at the slider and the state after it. `bad-stuck-step`: no step and no arrow key changes it, a click on the track does. `bad-no-adjust`: plain text, no slider. `bad-next-value`: no percentage anywhere in the page before or after a step. |
| L3 Android | Each slider a `SeekBar` described "Medium, Text size" with the scroll forward and backward actions, which TalkBack's swipes send, and no RangeInfo. The three that move: each action one size, and nothing past each end. Keys sent with `input keyevent`: two Tabs and the arrow keys on `good-material` (its focus still reported on Back, [FL-692](../flutter-limitations.md#fl-692)); on the Cupertino examples the second Tab is on Smaller, Space moves the size; FL-633 and FL-001. `bad-stuck-step`: the actions are taken and nothing changes, no arrow key changes it, and then Tab (to Back), Down (back to the slider), Tab and Space close the example by Back, which without the Down would stay open, so an arrow key arrives by the same path; a tap on the track does change it. `bad-no-adjust`: a plain view that refuses both actions; Larger works. The count of changes is waited for before the description, which the bridge changes ahead of the app (FL-038). `bad-next-value`'s wrong value after a step is not asserted here, as it is in the tree for some 30 ms; past each end, where the app sends no update, its "100%" and "0%" stay, which is asserted. |
| L3 iOS | Each slider an element of type Other, label "Text size", value "Medium"; `bad-no-adjust` static text. The buttons named, and a tap on each moves the size. Keys sent with `app.typeKey`: what a key does after n Tabs shows Tab's reach: on `good-material` Right first moves the size after two, then every arrow key is one size; on the Cupertino examples Space after one closes the example (Back), after two makes it Small and after three Large; and FL-633 and FL-001. `bad-stuck-step`: no arrow key changes it, and then Tab (to Back), Down (back to the slider), Tab and Space close the example by Back, which without the Down would stay open, so an arrow key arrives by the same path; a tap on the track does change it. |
| L4 TalkBack | Whole utterances ("=="): each setting on arriving; then, with TalkBack's focus kept on it, after the adjust action its swipe sends, up and then down; `bad-no-adjust`'s two refused actions, silent; Larger, and nothing said when it is pressed; the setting read again after that; the count. |
| L4 VoiceOver iOS | The cursor moved forward to the setting; `app.swipeUp()` and then `app.swipeDown()`, VoiceOver's adjust gestures with its cursor on an adjustable element, with what it says after each (`bad-next-value`: the real sizes, its defect being Android's only); then the setting read again, and the count. The good examples go on to both ends and one step past each, every size heard. Before a swipe that is to be answered with the word said last (past each end, and `bad-stuck-step`'s down) the setting is read again, so that a lost swipe cannot pass. `bad-no-adjust` read without "adjustable"; unchanged by both swipes, and after the swipe down VoiceOver says "T Tango", a move by character: the swipe arrived and was not an adjust. |
| L4 VoiceOver web | Chromium only (FL-029, below). The slider given DOM focus (in `bad-no-adjust`, which has nothing to focus, the button after it); where focus is read before the key (lost focus is [FL-127](../flutter-limitations.md#fl-127), recorded, and focus given again); the Right arrow; the "Changes:" line, `aria-valuetext` and whether the key arrived at the slider, by a listener in the page, read in one call; one move back; VO-Right moves to the count. Every phrase judged whole against its row's forms, every observation held as it is made. Tests with stand-ins in `tool/test_voiceover_web_i07.py` and `tool/test_vo_listener.py`: a phrase said at every moment of the walk, with every await in turn slow and failing. |

### The web walk: what is required and what is allowed

The rows of `FORMS` in `web_tests/vo/i07_vo_walks.js`. In every row the
required phrase must be heard; the hint of the same row is allowed and never
stands in for it; anything else is wrong. Three kinds of phrase are kept apart
in a record:

- "[row before]": a hint of the row before, heard before anything else. It
  belongs to that row, so it is shown and not judged: the rest of what was
  heard makes the row right or wrong, and with nothing else heard the row is
  wrong, as in silence.
- "[focus given again]": where DOM focus had left the slider (FL-127), it is
  given again and the key pressed with no pause, in which it could leave
  again. VoiceOver may read the slider for that, with its value from before
  the key: "Medium slider", or "Medium slider Text size group". Allowed
  before the change's own phrase, wrong after it, and never the change's
  speech: alone it is wrong once the key is known to have arrived. With
  focus kept it is not allowed. While the key is not known to have arrived,
  the same words are no fault, marked or not, since the slider has not
  changed; the row is then incomplete.
- "[late]": a phrase that came after a row's capture had ended. It is judged
  with that row, which it can make worse; it never supplies what the row
  requires. Only the row's own hint, where nothing had been heard when the
  capture ended, counts as if it had come in time: the row is incomplete. So
  silence is final once the wait after the row is over. A capture that heard
  something wrong stays wrong whatever is said later, a notification too.

`web_tests/vo/listener.js` reads VoiceOver's last phrase, with a pause of 50 ms,
from before the first step until after the last, whatever the walk is
awaiting. A phrase belongs to the row whose focus, key or move had begun when
the read that heard it began. A row's listening time counts from the end of
that call, also of one that failed, and ends with one more read. After a
failure the attempt cannot be right, and what was heard still counts.

Each command waits for VoiceOver's hint for the stop before, or a limit
(`web_tests/vo/speech_end.js`), and the walk waits so once more after its last
move. Without that wait the start lost its words in four attempts of the
second recording
(`docs/evidence/probes/i07/web-voiceover-second-recording.md`). The one
exception is the key where focus had been given again: it follows at once.
Focus is read after the wait. In all three recordings it had left the slider
before every key, so a wait between giving it again and the key could lose it
once more. In all three the new value was heard after every key that changed
it.

A row in which nothing was heard is wrong, but incomplete where the last
phrase before it was a hint that it gives too (the change, after the start;
"Larger" after "Smaller"): if its words and the empty phrase after them fall
between two reads, its hint looks like no change.

The change is judged in this order: wrong speech; a count, or a value for
that count, that the slider cannot have; too few changes after a key that
arrived (wrong); focus off the slider at the key, or a key that did not
arrive (incomplete).

`bad-stuck-step`'s change where focus was given again is judged by its state
alone, since its own phrase and the reading for the focus are the same
words: the key arrived, "Changes: 0", "Medium", and a move back that read the
page. The old reading and the hint are allowed, silence is no fault, any
other phrase is wrong, and the record says that speech after the key was not
shown. That VoiceOver reads the unchanged value after the key is then shown
by the first move.

**What was heard** (2026-12-25, Chromium; `docs/evidence/I07/voiceover-web.md`),
the hints in their short form:

| Stop | Heard |
| --- | --- |
| start | "Medium slider Text size group"; in `bad-no-adjust` "Smaller button group" |
| change | "Large slider"; in `bad-stuck-step` only "Medium slider", for giving focus again |
| back | "Text size group"; in `bad-no-adjust` "Text size Medium" |
| moves | "Large slider" ("Medium slider" in `bad-stuck-step`) and "end of Text size group", but neither in `bad-no-adjust`; on the Cupertino ones "Smaller button" and "Larger button"; then "Changes: 1", or in `bad-stuck-step` and `bad-no-adjust` "Changes: 0" |

`bad-next-value` was read as `good-cupertino` is, word for word.

DOM focus had left the slider before every key (FL-127), and every key then
arrived.

**The new value alone, "Large", is allowed in the change**, of the three
examples the key changes, and nowhere else. It was heard once in each of the
two failed recordings (`docs/evidence/probes/i07/`), in `good-cupertino` and
in `bad-next-value`; the first failed on it. VoiceOver may announce a change
so while its cursor stays on the slider: the person hears what this row is
about, and the start and the first move are judged for the role. The state
must show the change as well. The old value alone, "Medium", is wrong after
the key in all four.

**Allowed, and not heard in that recording:**

- "Smaller button" at `bad-no-adjust`'s start. F12 and F16 were each recorded
  once with their first control read so, and once with "group" after it (the
  screen's own unnamed group).
- "dimmed slider" wherever "slider" is required or allowed, as in F11, and
  printed as heard. F10's web recording read every Flutter slider in Chromium
  so ("40% dimmed slider"); F18's and I07's read none so. It is a real fault, an
  enabled slider called unavailable, and it is
  [FL-127](../flutter-limitations.md#fl-127)'s: the input is disabled for half a
  second after any pointer event, and VoiceOver's moves send some. It is not
  something this technique's page does. In `bad-no-adjust`, which has no slider,
  it is wrong.
- "Medium slider" as `bad-stuck-step`'s change with focus kept, since focus was
  never kept. The first move read the same words after the key.
- "Medium slider Text size group" for giving focus again: heard at the start,
  for the same action.
- The hints of a button, a text and a group with ", inside of web content":
  other committed recordings hold them, and the form changes between attempts
  of one row. The slider's has one form: no recording has the other.
- A group's three other hints, recorded at other stops: with "To interact with
  items in this group, press Control-Option-Shift-Down Arrow.", in both forms
  (I03, I08, C09), and "You are currently in a group." (the F13 probe).

"You are currently on a button, group" is not allowed: "X button, group" was
recorded in S13 `bad-role-on-standard`, a button inside a button, and F09
`bad-tile-not-merged`, as well as S06 `good-cupertino`, so it can mark a real
fault.

**Chromium only.** In Playwright's WebKit build VoiceOver's cursor leaves the
page on a screen with a Material `Slider`
([FL-029](../flutter-limitations.md#fl-029)), as `good-material` and
`bad-stuck-step` have, so nothing would be read of them. The other three have
none and were not tried there. The transcript therefore has one section.

| Row | Required | Allowed |
| --- | --- | --- |
| start, a slider | "Medium slider Text size group" | the slider hint |
| start, `bad-no-adjust` | "Smaller button group" or "Smaller button"; at no later stop the first | the button hint, either form |
| change, `good-material`, `good-cupertino`, `bad-next-value` | "Large slider" or, here only, "Large"; the count 1 and "Large", the key having arrived at the slider | the slider hint; with focus given again, first "Medium slider" or "Medium slider Text size group" |
| change, `bad-stuck-step`, focus kept | "Medium slider"; the count 0 and "Medium", the key having arrived at the slider | the slider hint |
| change, `bad-stuck-step`, focus given again | no speech; the count 0 and "Medium", the key having arrived at the slider | the slider hint, "Medium slider", "Medium slider Text size group" |
| back, a slider | "Text size group" | a group hint, any of the five |
| back, `bad-no-adjust` | "Text size Medium" | the text hint, either form |
| moves, a slider | the slider with its value (in `bad-stuck-step`, "Medium slider": where the unchanged value is heard after the key), "end of Text size group", on the Cupertino ones "Smaller button" and "Larger button", then the count | each stop's own hint; of a button and of text, either form; of a group, any of the five |
| moves, `bad-no-adjust` | "Smaller button", "Larger button", "Changes: 0" | each stop's own hint, either form |

## 7. What the build found (Flutter 3.47.5)

Probe: `docs/evidence/probes/i07/` (README there). Transcripts:
`docs/evidence/I07/`.

### Requirement by platform

Each cell names the test that drove it, on both good examples unless it
says otherwise. The web is Chromium, its VoiceOver the walk of section 6
(`docs/evidence/I07/voiceover-web.md`).

| Req | Android | iOS | Web |
| --- | --- | --- | --- |
| R1 name | "Medium, Text size" (`everySliderIsASeekBar…`); TalkBack "Text size" (`talkBackWalk`) | label "Text size" (`testEverySettingHas…`); VoiceOver "Text size Medium adjustable" | **Not met**: the input has no name (web spec, "the sliders"; FL-028); VoiceOver "Text size group" round it, and at the slider "Large slider" |
| R2 value in words | the same description; TalkBack "Medium" | value "Medium"; VoiceOver the same | `aria-valuetext` "Medium"; VoiceOver "Medium slider Text size group" |
| R3 adjustable | `SeekBar` with both actions; TalkBack "Slider" and its adjust hint | VoiceOver "adjustable" (`testVoiceOverSpeech`) | `role="slider"`; VoiceOver "slider" |
| R4 a step, every value | `eachAdjustActionMovesItOneSize…` | VoiceOver's adjust gestures, through every size (`testVoiceOverSpeech`) | web spec, "each step through the input is one size" |
| R5 the value after it | TalkBack "Large" and then "Medium", with focus kept (`talkBackWalk`, `-up`, `-down`) | VoiceOver "Large", "Medium" | `aria-valuetext` "Large" after the change; VoiceOver "Large slider" after the Right arrow |
| R6 the ends | `eachAdjustActionMovesItOneSize…`, past each end | one swipe past each end: "Extra large" and "Small" again, no change counted (`testVoiceOverSpeech`) | web spec, the same test |
| R7 keyboard, `good-material` | two Tabs, then the arrow keys (`goodMaterial_tabReaches…`) | the same (`testGoodMaterialTab…`) | web spec, "the keyboard" |
| R7 keyboard, `good-cupertino` | not the slider; Tab to the buttons, Space (`cupertino_tabGoesPast…`) | the same (`testCupertinoTab…`) | web spec, "the keyboard" (Space; Enter does nothing, FL-002) |

### Findings

- **The words of a `CupertinoSlider` can be given.** `Semantics(value:,
  increasedValue:, decreasedValue:)` round it, inside the merge with its
  text, replaces the percentages on every platform, and the slider keeps its
  role and its actions. FL-691 said there was no workaround; it is
  corrected.
- **On Android `increasedValue` and `decreasedValue` are what is spoken
  after a step**, not the app's own update (FL-038). Left out, TalkBack said
  "67%" and "33%" in three of three steps each way. VoiceOver on iOS said
  the real sizes, three of three each way. The scoping brief expected iOS to
  do as Android does, from the engine's source.
- **`divisions` is the size of a step**, for a screen reader and for the
  arrow keys, and there is no other parameter for it (FL-800). Four sizes
  with no `divisions` could not be stepped at all.
- At the last value a slider keeps its increase action and says the value
  again; a `CupertinoPicker` drops the action, and TalkBack says nothing
  (probe p08 to p10).
- The step buttons say nothing of the size: after a press on Larger TalkBack
  was silent (`-larger-pressed`), and the new size is heard by going back
  to the slider. A screen reader user has the adjust gesture; the buttons
  are for the keyboard and for a single tap. A live value beside step
  buttons is F12's `good-live-value`.
- At Extra large, Larger is disabled (the owner's choice for F12), focus
  goes to Smaller, and the next Space takes the size back
  ([FL-633](../flutter-limitations.md#fl-633)). A disabled
  `CupertinoButton` reports no disabled state
  ([FL-001](../flutter-limitations.md#fl-001)). Setting that state by hand
  would make the example a custom solution, as C01 `good-cupertino` is.
- On the web an increase the app does not answer, at the last value, leaves
  the input a step up with the value unchanged; the next step down works
  (probe). No harm was found, and no entry was written.
- Dropped: none of the planned examples. Not built: a widgets-layer example
  (section 5).
- Limitation statuses: the web, for R1 (FL-028).
