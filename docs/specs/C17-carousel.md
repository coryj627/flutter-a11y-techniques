# Spec: C17 Carousel

Status: Draft 1 (2026-12-24), written with the build. Wave 8, navigation
and complex components. Flutter pin: 3.47.5. GitHub issue 124.

A carousel shows one slide of a set at a time. Left to others:

| Left out | Owner |
| --- | --- |
| Slides picked by name from a row of tabs (`TabBar` with `TabBarView`) | C07 Tabs |
| Scrolling regions in general, and their keys | I14 Scrolling regions |
| A value moved by increase and decrease | I07 Adjustable |
| Reduced motion in general | [V09 Reduced motion](V09-reduced-motion.md) |

## 1. Rule

A named button before the slides goes to the previous one and another to
the next, by a single tap and from the keyboard, and focus stays on it.
Which slide is shown, and of how many, is visible text, and is announced
when it changes. The carousel and each slide are groups named by their
visible titles. A slide out of view is neither read nor reached. No slide
moves by itself, or something before the slides stops it.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Applies | Limitation ([FL-860](../flutter-limitations.md#fl-860)) |

- **Web**: nothing says "carousel" or "slide" (R6, R7): Flutter has no role
  description, so each is a plain named group
  ([FL-860](../flutter-limitations.md#fl-860)).
- **Every platform**: The good examples also meet these, and none leaves a
  requirement unmet. The views do not give the number of slides
  ([FL-861](../flutter-limitations.md#fl-861)): a text does. A `PageView`
  has no keys ([FL-463](../flutter-limitations.md#fl-463)): the buttons do
  it. From a slide's button Page Down is used up by the slide's own scroll
  view ([FL-821](../flutter-limitations.md#fl-821)). A live text is also said when the screen opens
  ([FL-010](../flutter-limitations.md#fl-010)). A `TextButton` shows focus
  with a faint tint ([FL-430](../flutter-limitations.md#fl-430)): Save has an
  outline. An animated change of page does not follow the request for less
  motion ([FL-590](../flutter-limitations.md#fl-590)): `jumpToPage` is used
  then. `CarouselView` alone has two more
  ([FL-862](../flutter-limitations.md#fl-862),
  [FL-864](../flutter-limitations.md#fl-864)), met with a parameter and an
  exclusion.
- **Android and the web**, but not iOS: `CarouselView`'s `animateToItem` can
  stop short ([FL-865](../flutter-limitations.md#fl-865)); `jumpTo` is used.
  On the web it depends on the system: not on a Mac or an iPhone.
- **Web**: the first End from a slide of a `CarouselView` can move its
  element and not the page ([FL-866](../flutter-limitations.md#fl-866)). A
  mouse button held on a Material button lowers the contrast of its text
  ([FL-515](../flutter-limitations.md#fl-515)).
- **Android and iOS**: nothing says "carousel" or "slide" there either
  ([FL-860](../flutter-limitations.md#fl-860)). The named group and the role
  descriptions are asked for by a web document (APG) only, so there they are
  recorded and not counted in the status, as in F17. A group's name is read as text of its
  own ([FL-320](../flutter-limitations.md#fl-320)). What the iOS document
  asks for (R1, R3, R11) is counted on iOS.
- **iOS**: in `good-material` VoiceOver makes one stop that says nothing,
  before the slide ([FL-855](../flutter-limitations.md#fl-855)). It costs one swipe, the slide is read
  whole after it, and no status rests on it. `PageView` has no such stop.

The owner confirmed these statuses on 2026-12-25. The iOS status rests on
its tests and VoiceOver walk, and the Android status on its TalkBack walk and
tests.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [2.2.2 Pause, Stop, Hide](https://www.w3.org/TR/WCAG22/#pause-stop-hide) | Slides that change by themselves, beside other content, can be paused, stopped or hidden, or how often they change can be set. This is auto-updating content, which has no five-second allowance. `bad-no-stop` fails it |
| [2.5.1 Pointer Gestures](https://www.w3.org/TR/WCAG22/#pointer-gestures) | A swipe is a path-based gesture: a single tap does the same. `bad-swipe-only` fails it |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) | The slides can be changed from a keyboard. `bad-swipe-only` fails it |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | The buttons' names and roles. `bad-tappable-slides` offers a control that is none, on iOS to a keyboard user only |

The inventory maps 2.2.2 and 4.1.2. As context: 1.4.4 Resize Text (R11),
4.1.3 Status Messages (R9), 1.1.1 (`bad-dots-only`), and 2.5.7 Dragging
Movements, which the buttons meet for the slides; nothing is claimed for
the scrolling of a slide's own text.

## 4. Source requirements

| # | Requirement | Source | Met by |
| --- | --- | --- | --- |
| R1 | A single tap does what the swipe does: buttons for the previous and the next slide | [iOS SwiftUI: Carousels](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Carousels.md), [APG Carousel](https://www.w3.org/WAI/ARIA/apg/patterns/carousel/), 2.5.1 | the two buttons |
| R2 | The buttons work from the keyboard, and pressing one does not move focus | APG Carousel, 2.1.1 | the two buttons |
| R3 | No slide changes or loops by itself, unless a control pauses it | iOS SwiftUI: Carousels, APG Carousel, 2.2.2 | not rotating |
| R4 | Rotation stops while keyboard focus or the pointer is on the carousel | APG Carousel | not rotating |
| R5 | The control that stops the rotation comes before the slides | APG Carousel | not rotating |
| R6 | The carousel is a region or group with a name and the role description "carousel" | APG Carousel | the name; the role description is unmet (FL-860) |
| R7 | Each slide is a group named by its title or its place, with the role description "slide" | APG Carousel | the name; the role description is unmet (FL-860) |
| R8 | Which slide is shown, and of how many, is told in words | APG Carousel (a slide's label may be "3 of 10") | "Slide 2 of 5" |
| R9 | A new slide is announced politely when the carousel does not rotate | APG Carousel (`aria-live="polite"`), 4.1.3 | the live text |
| R10 | A slide out of view is not in the accessibility tree or the Tab order | APG Carousel (its examples hide them), 2.4.3 | `PageView`; `ExcludeFocus` in `good-material` |
| R11 | A slide scrolls when its text is large, and nothing is cut off | iOS SwiftUI: Carousels (a `ScrollView` in each slide), 1.4.4 | the slide's scroll view |
| R12 | A slide that is no control is not offered as one | 4.1.2 | `enableSplash: false` |

APG makes the slides the live region. Here the position alone is, so that
a long slide is not read out whole on every press; its name is the next
thing after the position.

Flutter references for the mechanisms used:
[`PageView`](https://api.flutter.dev/flutter/widgets/PageView-class.html),
[`PageController`](https://api.flutter.dev/flutter/widgets/PageController-class.html),
[`CarouselView`](https://api.flutter.dev/flutter/material/CarouselView-class.html),
[`CarouselController`](https://api.flutter.dev/flutter/material/CarouselController-class.html),
[`ExcludeFocus`](https://api.flutter.dev/flutter/widgets/ExcludeFocus-class.html),
[`liveRegion`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/liveRegion.html).

## 5. Examples

| Slug | What it is | Requirements |
| --- | --- | --- |
| `good-widgets` | A `PageView`; the one to use | R1 to R12, but the role descriptions |
| `good-material` | A `CarouselView`, with what it needs | the same |
| `bad-no-stop` | A timer changes the slide every four seconds | fails R3, R4, R5 |
| `bad-swipe-only` | No buttons | fails R1, R2 |
| `bad-dots-only` | `TabPageSelectorIndicator`s in place of the text | fails R8, R9 |
| `bad-tappable-slides` | `CarouselView` with `enableSplash` left at true | fails R12, and R10 for the Tab order |

Decisions:

- No good example rotates. No Flutter widget rotates slides, so a timer
  that stops on focus and hover would be a mechanism of the project's own.
- After the last slide Next goes to the first. That is not the looping the
  iOS document warns of: it happens only when the user presses the button, so
  there is nothing to pause. The other choice, a button disabled at the end,
  loses focus ([FL-633](../flutter-limitations.md#fl-633)).
- No Cupertino example: Cupertino has no carousel.
- `good-widgets` comes first and is the one recommended, because it needs
  no workaround and has no silent stop on iOS.
- `bad-tappable-slides` has one cause, `enableSplash`, and its text names
  both things it does: the slide shown is a control that does nothing, and
  so is the next one, out of view. It has no button in its slides, since
  the ink well would cover that too (FL-862). Nor have its slides a scroll
  view (R11): the ink well takes the drag too (FL-862). At 200% text on 320
  by 640 their text fits, on the Android emulator too
  (`docs/evidence/probes/c17/android_text_size.txt`): it needs 155 of the
  286.9 it has. The height of a slide grows as the body text does. Put
  through the text scaler itself it stayed at 176 on Android, whose font
  size 200% makes 14 into 26 and leaves 176 as it is, and the text was cut.
- `bad-no-stop` stops for a request for less motion, so that its one defect
  is that nothing on the screen stops it.

## 6. Assertions

| Layer | Asserts |
| --- | --- |
| Widget | names, roles and groups; the buttons with Enter, Space and taps, round both ends; the position changed once a press; two quick presses; less motion; swipes at five widths, with a finger that moves and frames of 16 ms, and past both ends; a screen reader's scroll; a change of width on every slide; 200% text at 320 by 640, and that no slide cuts its text there at Android's sizes; one round of Tab on every slide; each defect; FL-861 to FL-865, each written to fail when Flutter fixes it |
| Web | the page's groups; all that Chromium's tree has in the carousel, with the browser reporting a Mac and Linux (FL-304); no role description, with plain HTML as the control (FL-860); every write to the live region; the browser's focus after each key, each key shown to have arrived; Page Down and End at 200% text, and the element of the `CarouselView` that End moves (FL-866); each defect with a control |
| Android, iOS | the same names, buttons, swipes, Tab and defects on the device |
| VoiceOver on the web | Chromium only: Next slide with the carousel's name; the new position said on a turn; one slide read, as a named group; each bad example's defect; that nothing of the page's is heard when `bad-no-stop` turns, and that Previous slide is heard on the move after that (below) |

iOS and Android: all passed, on Android also as on CI's emulator, 320 by 640
with its animations off. Two runs before that had one failure each, with
`good-widgets` one slide further than the test had asked for. The likely
cause, not proven, is that the shared test helper scrolls the carousel while
it waits for the example. The tests now go back to the first slide after
opening an example, but for `bad-no-stop`, whose slides move. They have had
to once in 64 openings
([probes](../evidence/probes/c17/README.md#what-was-found)).

Transcripts: [TalkBack](../evidence/C17/talkback-android.md),
[VoiceOver on iOS](../evidence/C17/voiceover-ios.md),
[VoiceOver on the web](../evidence/C17/voiceover-web.md) (Chromium only).

### Web VoiceOver

The rows and the walk are in `web_tests/vo/c17_vo_walks.js`. The shared
`web_tests/vo/listener.js` reads VoiceOver's last phrase throughout, with a
pause of 50 ms, and gives each phrase to the row whose action had begun. Each
phrase is judged whole, in order and once, as it comes. A hint before the
row's own words is only shown, since it can be the row before's; after them,
or late, it is wrong if it names a role that the stop does not have. A row in
which only a hint was heard is incomplete. What is said once a row has been
listened to can make it wrong and never right. Silence is final only once the
wait after the row is over. A row that requires speech, and of which only
hints or notifications were heard, in time or late, is incomplete. A required
phrase that a later one of the row has passed over is wrong from then on,
unless a notification was heard between the last phrase met and the one that
passed it over.

Each command, the click that starts the page included, waits until VoiceOver
has given its hint for the stop before, or for a limit made from the length of
what it said (`web_tests/vo/speech_end.js`). What is said in that wait belongs
to the row before. After the last row the walk waits once more.

A walk makes no further move once one has brought a notification, or nothing
but a hint: that may have taken the place of a stop's words, the last stop's
too. Such a walk is incomplete, unless its last stop was heard as well or
something heard in it is wrong. A hint alone may be of any stop from there to
the next required one, or late from the stop before; one that names a role
none of them has is wrong.

A hint that is the same as the phrase before it is not heard as new, so a stop
of which only that came looks silent. In a walk a required stop is therefore
missing, and not passed over, where the last phrase before the gap is a hint
alone, the row before's included, that names its role. The walk is then
incomplete. So is a step of which nothing at all was heard after the button's
hint, and a walk that ends after three moves in a row on which nothing was
heard, or in `bad-no-stop` after its one. A control that is really silent
there is so in all three attempts, and fails the recording.

The step ends on "Slide 2 of 5", which VoiceOver's last phrase would not show
again if the walk read it first. So the walk of the good examples goes back
to Previous slide and on from there. After a click on the page's heading the
place of VoiceOver's cursor is not known, so the walk of `bad-swipe-only`,
which has no button to begin on, starts from Back with focus given to it. A
step whose activation never reached the page ends the attempt.

`tool/test_voiceover_web_c17.py` runs the walk with stand-ins: a wrong phrase
at every moment, with every call in turn slow and failing; and a VoiceOver
that loses the words of a command sent too early, with each wait left out in
turn.

| Row | Required | Allowed besides |
| --- | --- | --- |
| `next` | "Next slide button Recipes of the week group", in one phrase | nothing |
| `step` | "Slide 2 of 5"; in the page slide 2 alone, the position, and DOM focus on Next slide | nothing |
| `walk`: one VO-Left, then VO-Right | "Previous slide button", "Next slide button", the position, the slide's name as a group, its text, its Save button, "Saved: none", and no other slide | "end of" the slide's and the carousel's group |
| `turn` (`bad-no-stop`) | in the page, after five seconds in which nothing was done: a new position and a new slide, and focus still on Next slide. A slide that is not its position's is read again, half a second later or more, three times at most: a right page has that for some 11 ms as a turn begins. It is wrong if two readings in a row have it at the same position, or with the same slide; incomplete if no reading settles it | nothing: any page speech is wrong |
| `walk` of `bad-no-stop`, after the `turn`: one VO-Left | "Previous slide button" | nothing |
| `walk` of `bad-swipe-only` | the carousel's name, "Slide 1 of 5" and the slide, with no button before it | as `walk`, and before it the page's head: its title, the line and the defect under it, and the heading Example |
| `walk` of `bad-dots-only` | the slide, with no position before it | as `walk` |
| `walk` of `bad-tappable-slides` | "Slide 1 of 5", then the slide's text as one button | nothing |

These are 14 rows in all.
[The transcript](../evidence/C17/voiceover-web.md) (2026-12-28, Chromium only)
passed, each of the six examples at its first attempt. It is the third
recording. The first two, on 2026-12-25, passed too and heard the same in every
row they had. Neither had the `walk` of `bad-no-stop`, and the first did not yet
measure the time unread (both below). Heard:

- **Next slide given focus** (`next`, five examples): "Next slide button
  Recipes of the week group", in one phrase, and then the button's hint.
- **A turn by the button** (`step`, both good examples): only "Slide 2 of 5",
  with focus still on Next slide. No hint had come after it when the walk went
  on, 7.5 s after the press.
- **A slide** (`walk`, four examples): its name as a group ("Herb omelette
  group"), its text and its button, then "end of Herb omelette group" and "end
  of Recipes of the week group". In `bad-tappable-slides` it is one button
  with the slide's name and text.
- **A turn by itself** (`turn`, `bad-no-stop`): nothing of the page's, while
  the slide went from 2 to 4, with at most 279 ms unread.
- **The move after it** (`walk`, `bad-no-stop`): "Previous slide button", and
  the button's hint late.

The forms were written before the first two, from recordings of the nearest stops (F17's
and F18's named groups, C18's text, buttons and tappable card). They are now
cut to what was heard, one for each stop. Any other is wrong until a recording
shows it: an unnamed "group" or "end of group", the button and its group in two
phrases, and "Next slide button" said again in `step` or `turn`. The recording,
judged again so, is right in every row. `web_tests/c17_carousel.spec.js` holds
this, and reads the whole transcript for it, line for line: a row missing,
doubled or unknown, another browser or section, or a result other than six
passed fails it. So does a Retried section, whatever it holds, since this
recording has none.

`turn` is the one row that is right on silence. The last phrase before it was
the button's hint. If words and that same hint were said between two reads,
nothing would look new. So the walk measures how long at most something could
have been said unread, from the read before the row until the row is settled.
Silence is right only below 1.5 s: a stop's words stood for 1.7 s at least
before their hint in C27's probe (`UNREAD_MS`). A hint of the button's may
therefore come late. Nor may words have been the last thing read before the
row, since the same words again are not seen as new. And no notification may
have been read from then on: one can take the place of words at any moment, 40
ms after them too. In each of these cases the row is incomplete.

None of this shows that the reading still worked: if VoiceOver's last phrase
had stopped being handed on, it would look the same as silence. So after the
turn one VO-Left goes to Previous slide (`walk`), and "Previous slide button"
must be heard. If nothing is heard the row is incomplete, and the attempt is
made again. No second move is made: after a stop that was not heard, VO-Right
could read Next slide or a position, which the row does not allow, and what is
wrong stays wrong. What is said late in the turn is still the turn's, and wrong,
and the page, which goes on changing, is not read for this row.

A record says all that its verdict rests on beside what was heard: for `turn`
what the last read before it gave, and the time unread ("before it a hint, and
then at most 279 ms unread"); for a row that is not right, how its last moves
went and where the attempt stopped. A transcript is judged again from that and
nothing else (`judgeAgain`), and must give the same verdict in the same words.
A finished `step` or `turn` with no page state, or a `turn` with no reading of
the page from before it, or with a position or a slide missing from any
reading, is never right.
`tool/test_voiceover_web_c17.py` holds this for 3000 made-up walks, and that a
change to one record is caught, as is any part taken out of it that the row
rests on.

Apart from VoiceOver, the web test finds nothing written to the live region
while the slides of `bad-no-stop` change.

## 7. What the build found (Flutter 3.47.5)

What each platform did, in the words of the
[TalkBack](../evidence/C17/talkback-android.md),
[VoiceOver on iOS](../evidence/C17/voiceover-ios.md) and
[VoiceOver on the web](../evidence/C17/voiceover-web.md) transcripts:

- **Android**: TalkBack said "Recipes of the week" on the carousel, "Next
  slide / Button" and its hint on the button, only "Slide 2 of 5" after the
  button's click action, and on the new slide "Herb omelette", its text and
  "Save Herb omelette / Button" and its hint. After the click action in
  `bad-dots-only` it said nothing, and after the text of the slide in
  `bad-tappable-slides` it said "Double-tap to activate".
- **iOS**: VoiceOver said "Next slide Button", "Slide 2 of 5" when it was
  pressed, and going on from the button "Slide 2 of 5", "Herb omelette", its
  text and "Save Herb omelette Button". In `good-material` and
  `bad-tappable-slides` one move before the slide gave no speech (FL-855).
  When Next was pressed in `bad-dots-only` nothing new was heard, and the
  slide of `bad-tappable-slides` was read as plain text.
- **Web** (Chromium): VoiceOver said "Next slide button Recipes of the week
  group", "Slide 2 of 5" when it was pressed, and on the slide "Herb omelette
  group", its text, "Save Herb omelette button" and "end of Herb omelette
  group". It said "button" after the text of the slide in
  `bad-tappable-slides`. While the slide of `bad-no-stop` changed by itself
  nothing of the page's was heard.

The questions, the runs and their output are in
[docs/evidence/probes/c17](../evidence/probes/c17/README.md). What was
settled there:

- `CarouselView.weighted(flexWeights: [1])` leaves an unseen Tab stop and
  ends too early; its other forms are compared under FL-864 and FL-865.
- `animateToItem` over several slides stops short with frames of 25 ms or
  more, and gets there with 8 to 20 ms; on iOS and macOS it gets there with
  50 ms too (FL-865). `jumpTo` and swipes were
  right with every frame length tried. The first runs had frames of 100 ms
  and a swipe made in one step, and said more than is so.
- On iOS the silent stop of [FL-855](../flutter-limitations.md#fl-855) is in a plain sideways scroll view and in
  every `CarouselView` tried, and not in `PageView`. After Next, VoiceOver
  went on from the button into the whole new slide in both passes of six
  launches of each good example.
- A text set from an index callback says every slide passed on the way
  round.

What differed from the plan, which is the first version of this spec and of
the examples (2026-12-24):

- `good-material` was an endless `CarouselView` (`infinite: true`), against a
  fault that only the runs with frames of 100 ms and a swipe made in one step
  had shown. With `jumpTo` it is not needed, and was taken out.
- A slide's height was 176 put through the text scaler. On Android that cut
  the text of `bad-tappable-slides` at font size 200%, so the height now
  grows as the body text does.
- The silent stop on iOS (FL-855) and what End does on the web (FL-866) were
  not foreseen. Of C17's examples only those made of a `CarouselView` meet
  them.

No example was dropped: the six are those of the plan.

Limitations found:

- [FL-860](../flutter-limitations.md#fl-860): nothing can say "carousel" or
  "slide".
- [FL-861](../flutter-limitations.md#fl-861): the views do not say how many
  slides there are, nor which one is shown.
- [FL-862](../flutter-limitations.md#fl-862): `CarouselView` makes every slide
  a control that does nothing, unless told not to.
- [FL-863](../flutter-limitations.md#fl-863): `TabPageSelector` says "Tab 2 of
  5", and its dots say nothing.
- [FL-864](../flutter-limitations.md#fl-864): Tab stops on the button of a
  slide that is not shown, in `CarouselView.weighted(flexWeights: [1])`.
- [FL-865](../flutter-limitations.md#fl-865): in the same view `animateToItem`
  over several slides can stop short.
- [FL-866](../flutter-limitations.md#fl-866): on the web the first End from a
  slide can move the element of a `CarouselView` and not the page.

## 8. Not yet covered

VoiceOver on the web in Safari; Switch Access; right-to-left text; slides
picked by name; a carousel that shows parts of two slides at once.

Corrected in the page round the examples, not in them: at 320 by 640 and
200% text, focus went to a control out of view (2.4.7), first of all with
Shift+Tab from the app bar's Back button to Save. It is Flutter's default for
every page that scrolls, found by I14:
[FL-826](../flutter-limitations.md#fl-826)
(`docs/evidence/probes/c17/flutter_focus_view.txt`, and with the page's
correction `flutter_focus_view_corrected.txt`). While a slide is moving the
page keeps the default.
