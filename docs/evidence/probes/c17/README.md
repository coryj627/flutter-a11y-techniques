# C17 probe: PageView, CarouselView and TabPageSelector

Flutter 3.47.5, 2026-12-24 and 25. Widget tests, Playwright's Chromium, the
Pixel_10a emulator on Android 17 (1080 by 2424 at 420: 411.4 wide, the view
379.4) and the iPhone 17 simulator on iOS 27.2 (402 wide, the view 370).

`probe.dart.txt` was built as `lib/probe.dart`, never committed: one
fixture a route. `c01` to `c23` are `CarouselView`, `PageView` and lists in
their forms, with a button before and after; `e01` to `e06` are the
technique's examples (`e01` good-material, `e02` good-widgets, `e03`
bad-no-stop, `e04` bad-swipe-only, `e05` bad-dots-only, `e06`
bad-tappable-slides).

| Question | Run with | Output |
| --- | --- | --- |
| What is in the tree, where Tab stops, what keys and a screen reader's scroll do, as Android and as iOS | `probe_test.dart.txt` | `flutter_test.txt` |
| The same for the examples, in a round of Tab a slide | `probe_examples_test.dart.txt` | `flutter_examples.txt` |
| Does the slide shown agree with the one said, at 12 widths, by the buttons and by swipes | `probe_widths_test.dart.txt` | `flutter_widths.txt` |
| The same after the window's width changes | `probe_resize_test.dart.txt` | `flutter_resize.txt` |
| Which forms of `CarouselView` have the unseen stop (FL-864) and the wrong end (FL-865), with `PageView` as the control | `probe_forms_test.dart.txt` | `flutter_forms.txt` |
| The page's elements, Tab, keys, clicks and every write to the live region; the role descriptions of plain HTML (FL-860) | `c17_probe.spec.js.txt` | `web.txt` |
| Tab after Save, then Enter, with and without `ExcludeFocus` (FL-864) | the last tests of the same file | `web_enter.txt` |
| Page Down, Page Up, Home, End and the arrows at 200%, 300% and 400% text, 320 by 640 | `c17_probe_keys.spec.js.txt` | `web_keys.txt`, `web_keys400.txt` |
| Is the wrong end (FL-865) there at a real frame rate: `animateToItem`, single steps, `jumpTo` and swipes with frames of 8 to 100 ms, and with one late frame | `probe_frames_test.dart.txt` | `flutter_frames.txt` |
| The forms and the widths again with frames of 16 ms | the same two tests, `pumpAndSettle(16 ms)` | `flutter_forms_16ms.txt`, `flutter_widths_16ms.txt` |
| Swipes of a finger that moves, at 505 widths, lifted at once or after a rest | `probe_slow_swipe_test.dart.txt` | `flutter_slow_swipe.txt` |
| `itemExtent: double.infinity` and the Tab stop of FL-864 with frames of 16 ms, at 566 widths | `probe_extent_test.dart.txt` | `flutter_extent.txt` |
| `animateToItem(4)` in Chromium at five widths, with `animateToPage(4)` as the control | `c17_probe_end.spec.js.txt` | `web_end.txt` |
| Android: tree and Tab (its swipe lines found no view: see the next row) | `ProbeC17Test.kt.txt`, `probe_android.py.txt` | `android-tree.txt` |
| Android: swipes and a screen reader's scroll action, by hand and by TalkBack | the same, a second run | `android-swipes.txt`, `android-talkback.md`, `android-talkback-markers.txt` |
| Is a control that Tab or Shift+Tab goes to in view, at 320 by 640 and text at 100% to 300% | `probe_focus_view_test.dart.txt` | `flutter_focus_view.txt`; with the page's correction of 2026-12-27, `flutter_focus_view_corrected.txt` |
| `bad-no-stop` as the app has it, for 45 seconds: do the position and the slide in the page change at once | `c17_probe_turn.spec.js.txt` | `web_turn.txt` |
| The technique's Android tests as on CI's emulator: 320 by 640, the animation scales 0.0 | `android_320x640.sh.txt` | `android_320x640.txt` |
| Which slide do those tests find as an example opens, and after how long | the log of the same tests | `android_start.txt` |
| Does a slide's text fit at Android's font size 200%, with its height put through the text scaler and with it by the body text's size | `android_text_size.sh.txt`, `probe_text_size.dart.txt` | `android_text_size.txt` |
| iOS: elements, swipes, VoiceOver into the new slide; which views have the silent stop | `ProbeC17UITests.swift.txt`, `ios_probe.sh.txt` | `ios.txt` |

The web build of these runs was made before fixture `c23` was added: `c23`
was read in the widget tests and in the device probes (`android-tree.txt`,
`ios.txt`), and not in a browser. `c17probe.config.js.txt` is the
Playwright configuration.

## Why some of the old runs are wrong

`flutter_test.txt`, `flutter_examples.txt`, `flutter_widths.txt`,
`flutter_resize.txt` and `flutter_forms.txt` were made with
`pumpAndSettle()`, which goes on by 100 ms a frame, and with `dragFrom`,
which moves the finger all the way in one step. Neither is what a phone
does. What they say of trees, of Tab and of a view at rest holds. What they
say of where `animateToItem` or a swipe ends does not hold at a real frame
rate: read `flutter_frames.txt`, `flutter_slow_swipe.txt`,
`flutter_extent.txt` and the two files ending in `_16ms.txt` for that.

The examples `e01` and `e06` had `infinite: true` in every run here, the
Android and iOS ones too. It was taken out on 2026-12-25, when these
measurements showed no need for it. The finite form was run on the devices
as `c03` and `c19`; the examples as they are now were run in the evidence
run (`docs/evidence/C17/`).

## What was found

- `PageView` has no fault here: only the shown page is built, its end is
  right at every width, and Tab reaches only its button.
- `CarouselView` as it comes makes each slide a control that does nothing
  (`c01`), and off the web its ink well takes the taps meant for a button
  in the slide (`c02`): FL-862.
- `CarouselView.weighted(flexWeights: [1])` has an unseen Tab stop
  (`c03`; FL-864), with frames of 16 ms as well, and works out too small an
  end (`c19`; FL-865). `itemExtent: double.infinity` (`c21`, `c22`) has
  neither fault. At 43 of 566 widths it keeps the slide before in the tree
  while it stands exactly on slide 4: not "between two slides", as first
  read.
- Focus can be out of view at 320 by 640: from 130% text on, Shift+Tab from
  the app bar's Back goes to Save and scrolls nothing, in both good
  examples; from 200% on, so do Tab and Shift+Tab between controls after
  the page has been scrolled away. Flutter scrolls to a control only if it
  is past the edge that the key moves towards. I14 found the same.
  `flutter_focus_view.txt` was made with the test font, whose letters are
  wider than Roboto's: its 130%, and its 200% cases between controls, come
  earlier than on a device. That was before the app's page brought focus
  into view after every Tab (FL-826). With it, on 2026-12-27, all of the
  control with focus was seen in all 60 cases, against 40 before
  (`flutter_focus_view_corrected.txt`).
- In `bad-no-stop` the new position is in the page about 11 ms before the
  new slide, at 8 of 11 turns (`web_turn.txt`): for that long the page says
  "Slide 3 of 5" and holds slide 2 alone. A test that reads both has to read
  again before it calls that wrong.
- The Android tests pass on the whole screen and as on CI's emulator
  (`android_320x640.txt`). In the two runs before that one test had failed in
  each, a different one: `good-widgets` was one slide further than the test
  had asked for. The cause is not proven. Read from the code, it is likely that
  `openExample` had scrolled the carousel: it scrolls the first view that
  scrolls when an example takes more than a second to come up. The tests now
  go back to the first slide after opening, and log it, but for
  `bad-no-stop`, whose slides move: it is not in the log. Of the 64 openings
  logged in four runs one, `good-widgets` after 3.7 seconds, was on slide 2
  with nothing done yet, and was put back (`android_start.txt`). So the
  example can open one slide further in the test, as in the two failures.
- At font size 200% Android makes 14 into 26 and leaves 176 as it is
  (`android_text_size.txt`). With a slide's height put through the text
  scaler the text of `bad-tappable-slides` needed 155 and had 136 at 320 by
  640, on all five slides. By the body text's size the slide is 326.9 high
  and the text has 286.9. At 100% the height is 176 both ways.
- With CI's animation scales the app is told to reduce motion, and
  `bad-no-stop` stands still. Its test puts the scale to 1.0 for itself, and
  back.
- An index callback says every slide that is passed: with `c12` and `c13`,
  a move from slide 5 to 1 wrote "Slide 4 of 5", "Slide 3 of 5", "Slide 2
  of 5" and "Slide 1 of 5" to the live region. A text set once from the
  button's target is written once (`e01`, `e02`).
- A `ListView` and a `CustomScrollView` that stop at whole slides have a
  count of their children (`c23`; FL-861), and Tab goes to every slide's
  button in them.
- At 200% and 300% text, with focus on a slide's Save, Page Down and Down
  do nothing though the page has more to scroll: the slide's own scroll
  view uses them up. End and Home, the browser's own keys, move the page.
  At 400% the third slide has something to scroll, and the keys scroll it.
- Android: the unseen Tab stop is there too (`c03`: Flutter's focus on
  `c03-save1`, on no node), and not in `e01`, `e02` or `c13`. `c23` has a
  collection of 1 by 5; the other views have none.
- iOS, VoiceOver through `XCUIVoiceOverService`: after Next, moving forward
  from the button read the whole new slide in both passes of six launches
  of each good example, with nothing read from the tree in between. The new
  position was said after each press, past both ends; a repeat of the same
  words could not be heard by this probe. In the endless
  `CarouselView` (`e01`, `e06`) one move before the slide gave no speech.
- iOS swipes at 370 wide: `c03`, `e01` and `e02` went on by one slide each
  time, to the fifth. Those of `c13` and `c19` were made on the row of
  buttons above the view and show nothing.
- **The wrong end of FL-865 needs frames of 25 ms or more.** With frames of
  8, 16 or 20 ms `animateToItem(4)` reaches slide 5 at all 12 widths, and so
  it did in Chromium at five; with 25, 33 and 50 ms it stops at slide 4, and
  one late frame among frames of 16 ms can do it too. The widget tests ran
  as Android. As iOS slide 5 is reached with 50 ms too (C17's own test),
  and the Chromium run was on a Mac, where the physics is the same as on
  iOS: it could not show the fault.
  Single steps and `jumpTo` were right with frames of 8 to 50 ms.
- A swipe that stops at slide 3 was seen only where the test moved the
  finger all the way in one step, in views exactly 379.4 and 411.4 wide.
  With a finger that moves, none of 505 widths had it, nor had the Android
  emulator (`c03`, `c19`, a view of 379.4: slide 5 by swipes and by the
  scroll action).
- Android, TalkBack: after its scroll action in `e01` and `e02` it said
  "Slide 2 of 5". The first slide of the list `c23` was read "Soup / In
  list. 5 items".
- Web VoiceOver was not probed: both its recordings passed (2026-12-25,
  Chromium only). The second is `docs/evidence/C17/voiceover-web.md`, and the
  spec says what it heard. Of its waits for a hint two ended at their limit,
  7483 and 7519 ms after the press: those after "Slide 2 of 5" was said, in
  `good-widgets` and `good-material`.
- iOS, the silent stop: a plain sideways scroll view (`c10`), the finite
  `CarouselView` (`c03`, `c18`) and the endless one (`c11`, `e01`) have
  it, each before the slide, and one move back and one forward found it in
  the same place. `PageView` (`c13`, `e02`) has none.
