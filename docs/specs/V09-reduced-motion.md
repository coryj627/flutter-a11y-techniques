# Spec: V09 Reduced motion and animation control

Status: Draft 1 (2026-12-04), written with the build. Wave 5, visual
preferences. Flutter pin: 3.47.5.

Motion that starts by itself, how a user stops it, how an app follows the
platform's request for less motion, and how fast anything may flash. Which
system setting sets which flag is V12's (its spec, section 7); this
technique measures what the framework's animations then do, and builds
examples that stop their own.

V09 is its own catalog entry by D28, and closes the reduced-motion part of
the VAL-10 gap (`docs/slice-review.md`, row VAL-10: "reduced motion [is]
not" checked; `docs/requirements.md`, VAL-10 as revised: "reduced motion
[is] verified in [its] own catalog [entry] (… V09), not in every
technique"). How it is met: on every layer that can set the request
(widget tests with each flag; the Android emulator with the animation
scales; the iOS simulator with Reduce Motion; Chromium with
`prefers-reduced-motion`), each example is measured from frames over time
with the request off, on before it opens, and turned on and off while it
is open, and what the framework's own animations do with the request is
measured in the probe (section 7). Other techniques are not re-run with
reduced motion: by D28 that is this entry's, and what a framework widget
does with the request is recorded here once (FL-590, FL-591, FL-502).

## 1. Rule

Content that moves, blinks, or scrolls by itself for more than five
seconds beside other content has a framework control that pauses it;
it also stops by itself when the platform asks for less motion, the
user's own choice winning; and nothing flashes more than three times in
any one second.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Limitation | Applies |

The principal decided these statuses (section 5, "Decisions").

- **Android, applies.** Remove animations, and the transition animation
  scale at 0 alone, set `disableAnimations` (V12; the probe). The good
  examples stop for it; a repeating animation does not stop by itself
  ([FL-590](../flutter-limitations.md#fl-590)), which the examples fill
  with `RepeatingAnimationBuilder.paused`. Android has no setting for
  flashing content.
- **iOS, limitation.** R6 cannot be met: Dim Flashing Lights has no
  Flutter flag and the engine listens for nothing of it
  ([FL-025](../flutter-limitations.md#fl-025), extended; source read), so
  an app cannot slow or stop a flash for a user who asked iOS to dim
  them, and no documented parameter does it. So iOS has no good example
  for R6. R1 to R5 are met: Reduce Motion sets only `reduceMotion`
  ([FL-502](../flutter-limitations.md#fl-502), extended: no framework
  animation changes for it), which the good examples read.
- **Web, applies.** `prefers-reduced-motion: reduce` sets both flags. As
  on Android, a repeating animation does not stop by itself (FL-590). The
  web has no media feature for flashing content.

Neither good example is a custom solution (section 5).

## 3. WCAG 2.2 success criteria

| Criterion | Level | How the examples meet or fail it |
| --- | --- | --- |
| [2.2.2 Pause, Stop, Hide](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html) | A | The van and the light start by themselves, go on as long as the screen is open (more than five seconds), and are shown beside a heading and text. Each good example has a button that pauses it; `bad-no-pause` has none |
| [2.3.1 Three Flashes or Below Threshold](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) | A | `good-blink` flashes once a second; `bad-fast-flash` four times a second (its defect), judged from its declared timing and from frames, and drawn under the area the criterion counts (below) |
| [2.3.3 Animation from Interactions](https://www.w3.org/WAI/WCAG22/Understanding/animation-from-interactions.html) | AAA | Context only: the good examples' stopping for the platform's request is what it asks of motion an interaction starts; no example is judged against it |

**How `bad-fast-flash` is built without a hazard.** 2.3.1 counts a flash
as a pair of opposing changes in relative luminance of 0.10 or more where
the darker is under 0.80, and fails content with more than three in any
one second over more than a quarter of a 10 degree visual field: 341 by
256 pixels at 1024 by 768, a quarter of it 21,824 square pixels
(Understanding 2.3.1). The light is a 24 by 24 circle, 576 square pixels,
under a fortieth of that, in light and dark themes, on every platform;
the widget test checks its size against the threshold. So the example
shows the defect, a rate of four, and is below the threshold on screen by
area. Its rate is judged in the widget test from its declared timing (a
`RepeatingAnimationBuilder` of 125 ms each way, reversing) and from its
relative luminance over the page at every frame for three seconds,
counted with the criterion's definition; the device and browser tests
only check that it moves and stops, and never draw anything larger or
faster. No example is drawn that flashes over the threshold.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | Content that moves or blinks by itself for more than five seconds, beside other content, has a control that pauses or stops it | [Understanding 2.2.2](https://www.w3.org/WAI/WCAG22/Understanding/pause-stop-hide.html), [Android View: Animation Control](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/dynamicbehaviors/AnimationControl.md) |
| R2 | The control is a framework button, named for what it will do, reached and worked by touch, keyboard, and screen reader | Android View: Animation Control (a pause button that becomes a play button), Understanding 2.2.2 |
| R3 | When the platform asks for less motion, the motion stops by itself; the user can still start it | [iOS SwiftUI: Reduce Motion](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/ReduceMotion.md), [`MediaQueryData.disableAnimations`](https://api.flutter.dev/flutter/widgets/MediaQueryData/disableAnimations.html) |
| R4 | The request is read on every platform: `disableAnimations` (Android, web) and `reduceMotion` (iOS, web) | [`AccessibilityFeatures.reduceMotion`](https://api.flutter.dev/flutter/dart-ui/AccessibilityFeatures/reduceMotion.html), V12's R4 |
| R5 | Nothing flashes more than three times in any one second | [Understanding 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html) |
| R6 | When the user asks the platform to dim flashing lights, flashing content slows or stops | [iOS SwiftUI: Dim Flashing Lights](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/DimFlashingLights.md) |

Flutter references for the mechanisms used:

- [`RepeatingAnimationBuilder`](https://api.flutter.dev/flutter/widgets/RepeatingAnimationBuilder-class.html)
  (`paused`: "Whether the animation is currently paused"; when it turns
  true the controller is stopped where it is, and when it turns false it
  repeats again from there: `widgets/repeating_animation_builder.dart`,
  read at the pin).
- `MediaQuery.disableAnimationsOf` and
  `View.of(context).platformDispatcher.accessibilityFeatures.reduceMotion`,
  read again in `WidgetsBindingObserver.didChangeAccessibilityFeatures`
  (V12's `good-motion`).
- [`AnimationBehavior`](https://api.flutter.dev/flutter/animation/AnimationBehavior.html):
  `normal` runs a forward or reverse at 5% of its duration with
  `disableAnimations` (`AnimationController._animateToInternal`, source
  read); `repeat()` reads neither (FL-590, FL-591).
- `TickerMode(enabled: false)` and `CupertinoActivityIndicator.animating`
  stop their animations as well (the probe); the examples use `paused`.

The framework widgets that follow `disableAnimations` by themselves are
those driven by an `AnimationController` with the default behaviour and a
`forward()` or `reverse()` (`AnimatedSwitcher`, the implicitly animated
widgets, page routes) and the ink ripples; measured in the probe
(section 7). Those that do not are the ones that repeat, the ones whose
controller is `preserve`, and scroll animations (`PageController`).

Radix comparison bar: none.

### Material, Cupertino, and the widgets layer

The animation and the reading of the request are the widgets layer's; the
button is Material's `OutlinedButton` in the good examples and in
`bad-ignores-setting` and `bad-fast-flash`. `bad-no-pause` is the widgets
layer: it has no control. A Cupertino variant is not built (section 5).

## 5. Examples

The van is an `Icons.local_shipping_outlined` icon labelled "Delivery
van", crossing a track 48 high and back, two seconds each way. The light
is a 24 by 24 circle in the theme's `onSurface` colour beside the text
"Live: the match has started.", fading out and in. Each button is an
`OutlinedButton` named for what it will do: "Pause animation" or "Play
animation", "Pause blinking" or "Play blinking".

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-pause` | Material | A van that moves until paused, and stops by itself when the platform asks for less motion | `RepeatingAnimationBuilder(paused: chosen ?? reduce)`, `OutlinedButton` | R1, R2, R3, R4 |
| `good-blink` | Material | A light that blinks once a second, with the same control and the same request | the same, 500 ms each way | R1, R2, R3, R4, R5 |

`chosen` is the user's last choice from the button, null until the first
press; `reduce` is `MediaQuery.disableAnimationsOf(context)` or the
platform's `reduceMotion`. So the request stops the motion until the user
plays it, and the user's choice then holds whether or not the request
changes.

No good example here is a custom solution. The register's rows are in
[custom-solutions.md](../custom-solutions.md#v09-reduced-motion-and-animation-control):
each stops a framework animation with its own documented parameter and
uses a framework button.

### Bad

| Slug | Defect | Violates |
| --- | --- | --- |
| `bad-no-pause` | The van moves with no control; it stops for the platform's request (`paused: reduce`), which is not a control | R1, R2 (2.2.2) |
| `bad-ignores-setting` | The same button as `good-pause`, but `paused` is only the user's choice: the request for less motion is left to the framework, which does not stop a repeating animation (FL-590) | R3, R4 |
| `bad-fast-flash` | `good-blink` at 125 ms each way: four flashes a second, drawn under the area threshold (section 3) | R5 (2.3.1) |

### Decisions

The principal's decisions, 2026-12-04, on the engineer's proposals:

1. iOS is `PlatformStatus.limitation`, citing FL-025 (Dim Flashing Lights,
   R6) and FL-502; Android and the web apply. The principal has reported
   the iOS limitation to the owner. FL-025 is extended rather than given a
   new entry (accepted): the mechanism is the same, a setting with no
   flag.
2. FL-590 (repeating animations ignore the request) and FL-591 (a
   status-driven loop runs at twenty times its rate) are new; FL-502 is
   extended with the measurement of framework animations on iOS.
3. Neither good example is a custom solution: each stops a framework
   animation with its own documented parameter.
4. The iOS VoiceOver walk judges the screen's description line by its
   first 64 characters, whether the service returns it whole or cut there
   (V06's rule): the good examples' line is 64 characters, the widgets
   layer's 68, and the first run heard the 68 whole (section 7).
5. The three things below not built (a carousel, a Cupertino variant, a
   drawn status-driven loop) are accepted as not built.

### Not built

- **A carousel on a timer** (`PageView` with `PageController.nextPage`):
  measured in the probe (its scroll is not shortened by the request,
  FL-590), not built. Its pause control is the same as `good-pause`'s,
  and a timer of the app's own is not a framework mechanism to show.
- **A Cupertino variant** (`CupertinoButton` as the control): it needs an
  `Actions` for Enter on the web ([FL-002](../flutter-limitations.md#fl-002)),
  a custom solution with nothing to add here.
- **A drawn status-driven loop** (FL-591): drawn under the request it
  would flash far over the threshold, so it is measured undrawn only.
- **A hide control**: 2.2.2 allows pause, stop, or hide; pause is the one
  the references show.

## 6. Assertions by layer

### The measures

Motion is judged from frames over time, never one sample.

- **Widget tests**: the van's place (its icon's rectangle) and the
  light's opacity at every frame (1/60 s). "Moves": at least ten
  different values over three seconds, spanning at least 150 pixels (the
  van) or 0.9 (the light). "Still": every value the same for five
  seconds, longer than the van's whole cycle (four seconds) and either
  light's.
- **Devices and browsers**: the pixels of the example's region (the
  van's track, or the light's status row, found by its identifier)
  fingerprinted in screenshots taken at irregular gaps (170, 230, 150,
  210, 190, 260, 140, 200, 180, 240 ms, in turn), so that no cycle lines
  up with the spacing. "Moves": ten screenshots over at least two
  seconds (on the web 30 of `bad-fast-flash`, see section 7), at least
  three different fingerprints, and at least half of the steps a change.
  "Still": every fingerprint the same over at least 5.5
  seconds and at least 20 screenshots, the first taken a second after the
  press or the change, so that the frame it asked for has been drawn.
  Each screenshot shows the light page (#FBF8FF) beside the region, read
  in its left eight columns, or the test fails; a region not wholly
  inside the screenshot is refused, never clipped. Each measure is tested
  on made-up pixels: one pixel changed in each corner of the region, one
  just outside, each edge past the screenshot, and motion told from
  stillness, two states, and a single jump.
- **Flashes (widget tests only)**: the light's relative luminance over the
  page at every frame, its colour the theme's `onSurface` laid over the
  page's `surface` at its opacity; a flash is a pair of opposing changes
  of 0.10 or more where the darker is under 0.80, counted in the busiest
  second. Controls on made-up levels: square waves of one, three and four
  flashes a second; changes under 0.10; both levels at 0.80 or over; a
  still level.

### Every state the tests claim, its witness, and its negative control

| Layer | State | Witness | Negative control |
| --- | --- | --- | --- |
| Widget | The platform asks for less motion (each flag, or both) | What the example screen is told (`MediaQuery.disableAnimationsOf`, the platform's `reduceMotion`) and what `AnimationController` reads (`SemanticsBinding.disableAnimations`), all three compared with what was set | The capture of the neighbouring state fails (`reduceMotion` set, `disableAnimations` and none claimed) |
| Widget, devices, web | Paused by the user | The button's own name, "Play …" | The name "Pause …" before the press and after the second press, with motion measured each time |
| Widget | Paused by the request | The button's name "Play …" with no press | `bad-ignores-setting` under the same request: "Pause animation", moving |
| Android | Remove animations | The three scales read back from `settings get global` as 0 after each `put`, and 1.0 at the baseline | The animator duration scale alone at 0: `good-pause` still moves (it sets no flag) |
| Android | The baseline | Each scale and night mode read first, set to 1.0 and "no", read back; put back and read back after, however the test ends | CI's emulator starts with the scales at 0: the tests set their own baseline (V12's lesson) |
| iOS | Reduce Motion | The switch's own value in the Settings app, read after each tap | Off at the baseline, read off, and every example moving there |
| Web | `prefers-reduced-motion` | The page's own `matchMedia('(prefers-reduced-motion: reduce)')` | The same query false with no preference, every example moving |
| Web | The page drawn | The light page beside the region in each screenshot | A region past the screenshot's edge refused |
| All | Still, not frozen | Moving again after the second press, or once the request is gone | — |

### By layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | The witness of the request, two-sided. Good, light and dark: the four guidelines. Every example at 200% text on 320 by 640: no overflow, no text past the screen or its line limit. Semantics after the "Example" heading: the region one node with its identifier and its words ("Delivery van", "Live: the match has started."), then the button with its name, a button, focusable, with a tap action; `bad-no-pause` its region only. 2.2.2: every example moves at the baseline; each button pauses (still for five seconds, "Play …") and plays (moving, "Pause …"), by tap and by Tab with Space and Enter; `bad-no-pause` has no button, switch, or icon button and moves after five seconds. The request: each flag alone and both, before the example opens and turned on and off while it is open: the four examples that follow it are still (the light shown whole) and named "Play …", and move again once it is gone; `bad-ignores-setting` moves and stays "Pause animation". `good-pause` under the request: Play moves it, and the choice holds when the request goes and when it comes back; Pause stops it. 2.3.1: `good-blink` declares 500 ms reversing and counts one flash in any second, light and dark; `bad-fast-flash` declares 125 ms and counts four; each light is 24 by 24, under the area threshold. The framework: FL-590 (a `RepeatingAnimationBuilder` and a `CircularProgressIndicator` move on with `disableAnimations`, while `paused` and `TickerMode(enabled: false)` are still), FL-591 (a status-driven loop of 500 ms ends 4 times in two seconds, over 40 with `disableAnimations`, 4 with `reduceMotion` alone), and a forward animation of 300 ms in one or two frames with `disableAnimations`, 18 or 19 with `reduceMotion` alone (FL-502) |
| L3 web | Chromium only. The region by its identifier and its words; the button by role and name; `bad-no-pause` with no button. Every example moves with no preference; each button pauses and plays by click, and good-pause's by Tab, Space and Enter; `bad-no-pause` moves after 5.5 s. `prefers-reduced-motion: reduce` before the page loads: the four that follow it open still and "Play …", `bad-ignores-setting` moves; turned on while the page runs: `good-pause` stops, and moves again when it is turned back, `bad-ignores-setting` moves on; the user's choice holds under it. Each screen shows the title and lines the VoiceOver judge expects; the examples marked for "end of group" are those whose last element is inside a group; the VoiceOver judge's regressions (V06's, whole) |
| L3 Android | Every test reads the three animation scales and night mode first, sets the baseline (1.0, "no") and checks it, and puts back and checks what it found, however it ends (`withV09Baseline`). Each example's region and button by identifier, with their words; every example moves at the baseline; each button pauses and plays; `bad-no-pause` moves after five seconds; Remove animations (the three scales at 0, each read back) before the example opens: the four that follow it still, `bad-ignores-setting` moving; turned on while `good-pause` is open, it stops, and moves again when the scales are put back to 1.0, while `bad-ignores-setting` moves on under it; the button plays `good-pause` under it; the animator duration scale alone leaves the van moving. Run once at CI's 320 by 640, 160 dpi, with the scales at 0 before the run |
| L3 iOS | Every test that opens an example reads Reduce Motion first, registers the teardown that puts it back and reads it back, then sets it off and reads it off (`savedThenOff`), the tree test included (Codex's review of 9355dca: with Reduce Motion left on, the good buttons rightly say "Play …"). Each example's elements; every example moves with Reduce Motion off; each button pauses and plays; `bad-no-pause` moves after five seconds; Reduce Motion (each switch read first, and put back by a teardown block registered before anything changes, then read back) on before the example opens: the four that follow it still, `bad-ignores-setting` moving; turned on while `good-pause` is open, it stops, and moves again once it is off, while `bad-ignores-setting`, turned on while it is open, moves on (and `good-pause`, opened in the same running app, says "Play animation"); the button plays `good-pause` under it |
| L4 TalkBack | TalkBack on before each example opens, the scales at the baseline; focus moved to the region, then the button, five seconds each; each row a whole utterance (`== A / B`), written from the first walk (`docs/evidence/probes/v09/talkback-first-walk.txt`); V09 is in `STRICT`, so each walk is judged whole. Mutation tests in `tool/test_talkback.py`: speech said twice, the name said twice, an added role, a wrong word, the usage hint twice, the button's other name, no role, each sibling's label in place of the row's own, before it and after it, each alone and in a whole walk; the committed transcript judged again walk by walk, and edited by hand it fails |
| L4 VoiceOver iOS | VoiceOver's state read first and put back after, from a checked off baseline, with Reduce Motion read and kept off; a walk from the top of each screen: the title as a heading, the description, a bad example's defect, the "Example" heading, then exactly the example's stops (the van or the status, then the button). A stop read twice fails; the end only with its witness; every expected utterance under 64 characters but the screen's description line (64 characters on the good examples' screens, 68 on the widgets layer's), judged by its first 64 whether the service returns it whole or cut there (V06's rule): made-up walks show it right whole and cut at 64, and wrong with another ending, cut at 63, or its last character changed, and the defect line cut wrong |
| L4 VoiceOver web | V06's collector, retry loop, judge, transcript judge, state fixture and regressions, copied into V09's files; the expected stops are the tree spec's (region, then button). Each page is opened with `prefers-reduced-motion: no-preference` set and read back from the page's own `matchMedia`. One change from V06 (Codex's review of 9355dca): the end witness's move back must read the stop before the last, or its help, at exactly that stop's recorded position, whatever the words, and every stop's position must be recorded and valid; V06 left the position out for words found only once, because one of its examples moves when VoiceOver scrolls its row, and no V09 element does. Controls in the collector's and the transcript judge's tests: the right unique words at 0, 0, 0, 0, at another earlier stop's position, at the last stop's, and with a position missing or malformed, each refused; every end row of the committed recording, read with its own walk's stops and positions rows (nothing copied from it), moved to 0, 0, 0, 0 or to another earlier stop's recorded position fails, on walks that end with "end of group" and on walks that do not; the same two moves fail on made-up walks of both kinds. Recorded by the principal |

What the tests skip or cannot see, and what each gives up:

- No device or browser test draws or counts a flash: the rate is judged in
  the widget tests only, from the declared timing and from frames. The
  devices check that the lights move and stop.
- The Android tests set the animation scales from the shell, not through
  the Settings app's Remove animations switch, which V12 measured sets
  all three to 0; the probe did not reach that switch on Android 17.
- Dim Flashing Lights is not measured: the iOS 27.2 simulator has no
  switch for it.
- The screen readers are walked with the motion running: what they read
  does not change with it, and a walk under the request is not made.

## 7. What the build found (Flutter 3.47.5)

### The probe

The probe ([evidence/probes/v09](../evidence/probes/v09/README.md)) put
every fixture on one screen and measured, from frames over time, what
each does at the baseline, with the request before the app started, and
with the request turned on and off while it ran, on the Android 17
emulator (the three animation scales from the shell), the iOS 27.2
simulator (Reduce Motion in the Settings app, driven by XCUITest), and
Chromium and WebKit (`emulateMedia`). Every setting was read first and
put back, and read back the same.

| Question | Android 17 | iOS 27.2 | Web |
| --- | --- | --- | --- |
| What sets `disableAnimations` | the transition scale at 0, alone or with the others; not the animator duration scale alone, not the window scale alone | nothing (FL-502) | `prefers-reduced-motion: reduce` |
| One-shot animations with the request | 1 to 3 frames | unchanged, 312 to 545 ms | a few frames |
| `preserve`, `PageController.nextPage` | unchanged | unchanged | unchanged |
| Repeating animations | move on (FL-590) | move on | move on |
| `paused`, `animating: false`, `TickerMode(enabled: false)` | still | still | still |
| Animated GIF | stops | plays on | stops |
| Status-driven loop, ends in 2 s | 3, and 59 with the request (FL-591) | 3 | 3, and 59 or 71 |

So on Android and the web the framework shortens what it starts and
leaves alone what repeats; on iOS it changes nothing. An app that wants
its motion to stop must stop it itself, and read both flags to do so on
every platform: what the good examples do.

### The examples

On every layer each example did what section 5 says, from frames or
screenshots over time:

- **2.2.2.** Every example moved at the baseline (on the devices, 9
  changes in 10 screenshots over about two seconds, the light's 6 to 9);
  each button stopped its motion (every one of 25 to 28 screenshots over
  5.5 s the same) and played it again; `bad-no-pause` had no button and
  still moved after five seconds.
- **The request.** Remove animations on the Android emulator, Reduce
  Motion on the iOS simulator, and `prefers-reduced-motion: reduce` in
  Chromium, before the example opened and turned on while it was open:
  `good-pause`, `good-blink`, `bad-no-pause` and `bad-fast-flash` were
  still and their buttons said "Play …"; `bad-ignores-setting` moved on,
  "Pause animation" (FL-590 shown on a device and a browser); `good-pause`
  moved again once the request was gone, and under the request its button
  played it.
- **2.3.1.** In the widget tests `good-blink` counted one flash in any
  second and `bad-fast-flash` four, light and dark, each matching its
  declared timing; both lights are 24 by 24, under the area threshold.

### The evidence runs

2026-12-04, Flutter 3.47.5, under the device lock:

- **Android** (`python3 tool/evidence.py V09 --only android,talkback`,
  Pixel_10a emulator, Android 17): the first run failed one stillness
  check in `eachButtonPausesAndPlaysItsMotion` ("good-pause is still:
  changes over 27 screenshots expected:<0> but was:<1>"): the first
  screenshot after the press was taken before the paused frame was drawn.
  Every "still" now starts a second after the press or the change (on
  every layer), and names the screenshots that changed if one does; the
  next run passed whole. TalkBack passed on its first walk, and every row
  is that walk's (`docs/evidence/probes/v09/talkback-first-walk.txt`).
- **Android at CI's size** (320 by 640 at 160 dpi, the three animation
  scales at 0 before the run, as CI's emulator starts;
  `docs/evidence/probes/v09/android_320x640.sh.txt` and
  `android_320x640.txt`): 11 tests, every one passed, the TalkBack walk
  skipped; each test read the scales at 0, set its own baseline of 1.0,
  and put back 0. The size, density, night mode and scales read the same
  after as before.
- **iOS** (`--only ios,voiceover-ios`, iPhone 17 simulator, iOS 27.2): the
  tree tests passed on their first run, 20 tests. The VoiceOver walk read
  every example as predicted after its "Example" heading, but failed
  `bad-no-pause`: the service returned its 68-character description line
  whole, where the judge (V12's rule) expected it cut at 64
  (`docs/evidence/probes/v09/voiceover-ios_first_run.md`). The judge now
  takes the line whole or cut at 64 (V06's rule, section 6); with it both
  layers passed (20 tree tests; every walk complete, read as predicted,
  `docs/evidence/V09/voiceover-ios.md`).
- **Web** (Chromium): the tree spec passed but for two tests on its first
  run: the measure's own test, whose made-up screenshot was narrower than
  the page band's eight columns (the band refused it, as it should; the
  screenshot is now wide enough, and a narrow one is a control that must
  be refused), and the test that judges the web VoiceOver recording again,
  which failed until the principal recorded it.
- **The whole evidence run** (`--only android,talkback,ios,voiceover-ios,web`):
  every layer passed but the web, where besides the recording test
  `bad-fast-flash` gave only three different prints in ten screenshots
  (eight changes): its cycle, 250 ms, is close to the screenshots'
  spacing. "Moves" asked for four; it now asks for three, on every layer,
  with half the steps a change as before, and the measure's tests have the
  aliased pattern as a case that moves and three prints with four changes
  as one that does not. Run again whole with it, every layer passed but
  the recording test (Android 224 s, TalkBack on its first walk, iOS 20
  tests, iOS VoiceOver every walk complete, web 50 of 51).
- **Web VoiceOver** (recorded by the principal, Chromium and WebKit): the
  first recording passed 9 walks of 10; in WebKit, `bad-fast-flash`'s end
  witness read "LogiPluginService has no windows" at 0, 0, 0, 0, another
  program on the Mac having taken VoiceOver's cursor, and the judge refused
  it (kept as `docs/evidence/probes/v09/voiceover-web-2026-12-04-fail.md.txt`).
  The second, with nothing changed, passed all 10
  (`docs/evidence/V09/voiceover-web.md`).
- **After Codex's review of 9355dca**: the end witness now requires the
  recorded position whatever the words (section 6); the committed
  recording, judged again by the changed transcript judge, still passed,
  and the web tree spec passed 52 of 52.
  The iOS tree test now sets its own Reduce Motion baseline; run alone
  twice under the lock, with Reduce Motion on before the run and with it
  off, it read the switch as found, set it off, passed, and put it back
  each time, and the setting read the same after
  (`docs/evidence/probes/v09/ios_tree_reduce_motion.txt`). The web
  VoiceOver spec now sets `prefers-reduced-motion: no-preference` itself
  and reads it back (Playwright's default).
- **Recorded again at 1745d6b** by the principal, since the method text
  and the walk's set-up had changed: PASS, 10 walks. Chromium's
  `good-pause` walk now ends with "end of group", as its `bad-fast-flash`
  walk already did. The test
  that moved the committed end witness had copied the old recording's
  `good-pause` row and failed on the new one; it now reads every end row
  from the recording itself, and nothing in the web spec or the tool tests
  is copied from a recording (the TalkBack test that edits a row by hand
  now reads that row from the transcript too).
- **The web measure of the fast light, 2026-12-30.** On `main`,
  `bad-fast-flash` twice failed "moves" in the web job with too few
  changes in ten screenshots: once in wave 6 (four different, three
  changes) and in run 52859626110 (five different, four changes). The
  same files had passed in the pull request's own run, and in the failed
  run the light's other measurement had eight changes. In 76 web jobs of
  2026-12-21 to 2026-12-30 its 227 measurements had 4 to 9 changes of 9
  (1, 10, 35, 56, 77 and 48 of them): 17% of the steps were no change,
  spread as independent chances would be. At that rate one measurement
  in about 110 fails, and one web run in about 38, with the light
  blinking as it should; that is the likely cause both times. The rule
  is as it was, but the web test now takes 30 screenshots of this light,
  which at the same rate fails one measurement in about 70,000. Nine
  such measurements on a Mac had 23 to 28 changes of 29. The phone tests
  still take ten: on the iOS simulator in CI 60 measurements had 6 to 9
  changes (11% of the steps no change; about one run in 230 would fail,
  and a failed iOS test is run once more, D33); on Android only the
  probe's three were read, each with eight changes.

## 8. What is handed on

- **C26 Progress indicator**: an indeterminate progress indicator keeps
  turning under the request for less motion (FL-590); whether it should
  stop is C26's question.
- **V12 Detecting accessibility settings**: the animated GIF follows
  `disableAnimations` on Android and the web and does not on iOS, where
  `autoPlayAnimatedImages` is the setting (the probe).
- **Wave 8, navigation**: page routes are shortened to a few frames by
  the request on Android and the web, and not on iOS (FL-502).
