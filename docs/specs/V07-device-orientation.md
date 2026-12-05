# Spec: V07 Device orientation

Status: Draft 1 (2026-12-04), written with the build. Wave 5, visual
preferences. Flutter pin: 3.47.5.

Content turns with the device and can be seen and used in portrait and in
landscape. Width is V06's (Reflow and adaptive layout); text size is
V05's; how a setting reaches the app is V12's.

## 1. Rule

No screen restricts itself to one orientation: none is locked to portrait
or landscape, none is drawn on its side, and none is replaced in the
other orientation by a message asking the user to turn the device. A
layout chosen by orientation is chosen by the screen's, and keeps its
state, its scroll position and its keyboard focus through the turn.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Applies | Applies |

The good example is Flutter's own widgets through their documented
parameters; it is not a custom solution (section 5).

- **Android, applies.** Measured on the Android 17 emulator (Pixel_10a) at
  320 by 640 dp (the screen set to 320 by 640 pixels at 160 dpi by the
  tests, CI's size), turned by the shell: auto-rotate off
  (`accelerometer_rotation` 0) and the user rotation set, 0 for portrait
  and 1 for landscape, each read first and put back after. A lock from
  `SystemChrome.setPreferredOrientations` is honoured: the display stays
  as the lock says while the screen is open, and follows the user
  rotation once it has closed (section 7).
- **iOS, applies.** Measured on the shared iPhone 17 simulator (iOS
  27.2), turned with `XCUIDevice.shared.orientation`, read first and put
  back after. A lock is honoured as on Android: with the device turned to
  landscape the app's window stays 402 by 874 points while the screen is
  open, and turns to 874 by 402 once it has closed (section 7).
- **Web, applies.** Measured in Playwright's Chromium (the tree spec) and
  in Chromium and WebKit (the probe) as a viewport of 320 by 640 CSS
  pixels turned to 640 by 320: a browser on a desktop does not turn, and
  a page sees a phone's turn as a change of its viewport, which is what
  is set. Flutter's web engine passes
  `SystemChrome.setPreferredOrientations` on to the browser's
  `screen.orientation.lock()` with the first orientation's type, and the
  empty list to `screen.orientation.unlock()` (engine source read,
  measured in the probe and asserted by the tree spec). On a desktop
  browser the lock call is made and has no effect on the viewport:
  Chromium resolves it and the viewport still turns; WebKit leaves its
  promise pending (neither resolved nor failed in 20 seconds). A phone's
  browser was not measured. So on the web `bad-locked-portrait` is not
  shown to fail: the page asks the browser for the lock, and on a
  desktop the view still turns. Its F97 failure is Android's and iOS's,
  where it was measured.
  The web stays "applies" (the principal's decision, section 8).

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [1.3.4 Orientation](https://www.w3.org/TR/WCAG22/#orientation) | Every example is content that can be shown in both orientations; three restrict it to one on Android and iOS, and two on the web, where `bad-locked-portrait` only asks the browser for a lock |

As written: content does not restrict its view and operation to a single
display orientation, such as portrait or landscape, unless a specific
display orientation is essential. [Understanding
1.3.4](https://www.w3.org/WAI/WCAG22/Understanding/orientation.html) gives
the failures used here: [F97](https://www.w3.org/WAI/WCAG22/Techniques/failures/F97),
locking the orientation (`bad-locked-portrait`), and
[F100](https://www.w3.org/WAI/WCAG22/Techniques/failures/F100), showing a
message asking the user to reorient the device (`bad-portrait-message`).
The [ACT rule b33eff](https://www.w3.org/WAI/standards-guidelines/act/rules/b33eff/)
fails a page turned on its side by a CSS transform in one orientation;
`bad-rotated` is the same defect drawn by a `RotatedBox`.

**Essential.** Understanding 1.3.4's examples of an essential orientation
are a bank cheque, a piano application, slides for a projector or
television, and virtual reality. No example here is one of them, and the
framework's documentation gives no essential case. Its
`setPreferredOrientations` page has one example, which locks every
screen narrower than 600 logical pixels to portrait, read from the
display in `didChangeMetrics`: on a phone that is F97's failure, with no
essential reason given. So no example claims the exception, and none
follows that example.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | Support both orientations: do not lock the app or a screen to one | [iOS SwiftUI: Device Orientation](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/DeviceOrientation.md), [Android View: Device Orientation](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/basics/DeviceOrientation.md) (no fixed `screenOrientation`), Understanding 1.3.4, F97 |
| R2 | Do not ask the user to turn the device in place of the content | F100 |
| R3 | Do not draw the content on its side in one orientation | ACT rule b33eff |
| R4 | A layout that changes with the orientation keeps what the user did: state, position, keyboard focus | Android View: Device Orientation (save the state across the configuration change), Understanding 1.3.4 |
| R5 | Every part can be seen and used in landscape, where the screen is short | Understanding 1.3.4; the 320-high landscape screen is V06's 320 turned |

Flutter references for the mechanisms used:

- [`SystemChrome.setPreferredOrientations`](https://api.flutter.dev/flutter/services/SystemChrome/setPreferredOrientations.html) (the lock; the empty list is the platform's default)
- [`MediaQuery.orientationOf`](https://api.flutter.dev/flutter/widgets/MediaQuery/orientationOf.html) (the screen's orientation: landscape when it is wider than tall)
- [`OrientationBuilder`](https://api.flutter.dev/flutter/widgets/OrientationBuilder-class.html) (the orientation of its parent's constraints, not the screen's)
- [`Flex`](https://api.flutter.dev/flutter/widgets/Flex-class.html) with a `direction`, and [`Flexible`](https://api.flutter.dev/flutter/widgets/Flexible-class.html)
- [`RotatedBox`](https://api.flutter.dev/flutter/widgets/RotatedBox-class.html) (the bad example's quarter turn)
- [`Semantics.container`](https://api.flutter.dev/flutter/widgets/Semantics/container.html) and `explicitChildNodes` ([FL-420](../flutter-limitations.md#fl-420))

The full set in the pinned framework for this subject (source read):
`SystemChrome.setPreferredOrientations` and `DeviceOrientation`;
`MediaQuery.orientationOf`, `MediaQueryData.orientation`,
`MediaQuery.sizeOf`; `OrientationBuilder`, `LayoutBuilder`; `Flex`,
`Row`, `Column`, `Wrap` for a layout that changes direction; `RotatedBox`
and `Transform.rotate` for a turned drawing; `WidgetsBindingObserver.
didChangeMetrics`, called on every turn. Android's
`android:screenOrientation` in the manifest and iOS's
`UISupportedInterfaceOrientations` in Info.plist lock an app outside
Dart; the app's own are Flutter's templates' (no `screenOrientation`;
portrait and both landscapes for the iPhone, all four for the iPad), read
and not changed.

Radix comparison bar: none; the bar is a native app or page that turns.

### Material, Cupertino, and the widgets layer

The mechanisms are the services and widgets layers' (`SystemChrome`,
`MediaQuery`, `Flex`, `RotatedBox`, `Semantics`). The card's button is
Material's `FilledButton`, the catalog's own; Cupertino has nothing for
orientation of its own, and a Cupertino button in the card would add a
button, not a mechanism.

## 5. Examples

The card: a picture ("Map of the route", a 96-point map icon with a
`semanticLabel`), a line ("Your route has four stops and takes twelve
minutes."), a count ("Stops added: 0") and a button ("Add a stop") that
adds one. The message is "Turn your device to portrait to see your
route."

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-follows-device` | Material | The card, the picture above the text in portrait and beside it in landscape | No lock; a `Flex` whose direction is chosen by `MediaQuery.orientationOf`, the text column in `Semantics(container: true, explicitChildNodes: true)` | R1, R2, R3, R4, R5 |

Not a custom solution. The register's row is in
[custom-solutions.md](../custom-solutions.md#v07-device-orientation). The
semantics container is FL-420's documented workaround, the framework's
widget through its documented parameter: without it, beside the taller
picture the framework read the count and the button before the line
(section 7).

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-locked-portrait` | `good-follows-device`'s card with `SystemChrome.setPreferredOrientations([DeviceOrientation.portraitUp])` while it is open, and the empty list when it closes: on Android and iOS, when the device turns, the screen does not | R1 | 1.3.4 (F97): Android, iOS. On the web the page asks the browser for the lock (the call is asserted), and on a desktop, in Chromium and WebKit, the view still turns, so no failure was measured; a phone's browser was not measured |
| `bad-rotated` | The landscape layout, 480 wide, turned a quarter with a `RotatedBox` in portrait: the content is drawn on its side | R3 | 1.3.4 (ACT b33eff): Android, iOS, the web |
| `bad-portrait-message` | In landscape the message replaces the card; the button's keyboard focus is lost on the way, and back in portrait it is not given back | R2, R4 | 1.3.4 (F100): Android, iOS, the web |

### Not built

- **A layout chosen by `OrientationBuilder`** (probe m2, m3). Inside a
  page that scrolls down, as every example screen is, its height is
  unbounded, and it said portrait in landscape on every platform
  measured; given a height of 200 (m3), it said landscape in portrait,
  the box being wider than tall. It decides by its parent's constraints,
  as its documentation says, not by the screen; an example of it would be
  a good example that is wrong, or a bad one whose defect is the app's
  layout, not orientation.
- **An app locked in `main()`** (probe a1), before `runApp`: on Android
  and iOS the whole app stayed portrait, every screen, the same defect as `bad-locked-portrait`
  for every screen. It cannot be an example in a catalog whose other
  screens must turn.
- **A landscape lock** (probe l2): on Android and iOS it turned the
  screen to landscape when it opened, with the device in portrait. The same defect
  as `bad-locked-portrait` the other way round.
- **A content cut in landscape** (probe h1): the card in a box a third of
  the screen's height clipped the line and the button in landscape. It is
  a fixed height, V06's `bad-fixed-height` defect, not orientation's.
- **A lock in the manifest or Info.plist**: outside Dart, and the app's
  own files are shared; not changed (section 4).

## 6. Assertions by layer

### Every state a test claims, its witness, and its control

| State | Layer | Set by | Witness, other than what is measured | Control that shows the witness can fail |
| --- | --- | --- | --- | --- |
| Portrait 320 by 640, landscape 640 by 320 | Widget tests | `tester.view.physicalSize`, a pixel ratio of 1 | The example screen's `MediaQuery` size exactly the size set and its orientation the one claimed (`_screenIs`) | The witness refuses landscape for portrait's size, portrait for landscape's, and a square |
| Portrait and landscape at 320 by 640 dp | Android | `wm size 320x640`, `wm density 160`, `accelerometer_rotation` 0 and `user_rotation` 0 or 1 from the test's shell; each read first, put back and checked after (`turnable`) | The size and density in effect read 320x640 and 160 (`wm`'s override, or the physical value where `wm` reports none, as on a screen that is 320x640 at 160 already: `v07Effective`), and the display as UI Automator reads it: its rotation 0 or 1, and its size 320 by 640 or 640 by 320 pixels (`v07ScreenIs`) | The predicate refuses the other orientation's rotation and size, the emulator's own size, nothing read, another size, another density, upside down (rotation 2), and a rotation reported before the size has turned |
| Portrait and landscape on the iPhone 17 | iOS | `XCUIDevice.shared.orientation`, read first and put back and checked after (`turnable`) | The app's window frame, 402 by 874 or 874 by 402 points (`v07WindowIs`) | The predicate refuses the other orientation's frame, an iPhone SE's and a Pro Max's, a square and no window |
| Portrait 320 by 640, landscape 640 by 320 | Web | Playwright's viewport | `window.innerWidth` and `innerHeight` exactly the size, and the `(orientation: landscape)` media query true exactly when it is wider (`turnedTo`) | The predicate refuses the other orientation, a size turned with the media query not, a square and the default viewport |
| A lock asked for | Widget tests | the example | The platform channel's `SystemChrome.setPreferredOrientations` messages, recorded by a mock handler | `good-follows-device` sends none |
| A lock asked for | Web | the example | Calls to `screen.orientation.lock` and `unlock`, recorded by wrapping them before the app's script runs | `good-follows-device` makes none |
| The display locked | Android | the example | The display's rotation stays 0 for five seconds after the user rotation is set to 1 | Pressing Back: the display turns to 1 |
| The window locked | iOS | the example | The window's frame stays 402 by 874 for five seconds after the device is turned to landscape, the device's orientation read back as landscape | Pressing Back: the window turns to 874 by 402 |
| Keyboard focus on the button | Widget tests, Android, web | Tab | `FocusManager.primaryFocus` (widget tests), the node's `focused` (Android), `document.activeElement`'s identifier (web) | Before Tab, and on `bad-portrait-message` after the turns, not the button |
| VoiceOver on and off | iOS VoiceOver | `XCUIVoiceOverService`, read first and put back (V07VoiceOverState, V06's copied) | The service's own state, read back | Doubles of the service, each failure asserted by its message |
| VoiceOver on the Mac | Web VoiceOver | Guidepup, in V07's state fixture (V06's copied) | `pgrep -x VoiceOver` before and after | Doubles of the Mac and of `killall`, in the web tree spec |
| TalkBack on | TalkBack | `tool/talkback.py` (shared) | TalkBack in the enabled services | The walk skips unless it is |

No test sets an appearance or an animation scale but the Android suite's
run, which is done once at 320 by 640 at 160 dpi with the three
animation scales at 0, as CI's emulator starts, put back and read back
after.

### By layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | The technique's metadata. Good, light and dark, portrait and landscape: the four guidelines. The good example at 200% text in both orientations: no overflow, nothing cut. Each example's nodes after the "Example" heading, in order, with identifiers and labels, in portrait and in landscape (`bad-portrait-message` in landscape the message alone, after two turns too). FL-420 on the SDK alone, two-sided: a column beside a taller picture read out of order without a semantics container, in order with one. The turn: `good-follows-device` laid out below in portrait and beside in landscape, its count, its keyboard focus and its scroll position kept (at 200% text, where the page scrolls), Space still pressing the button; `bad-locked-portrait` sends `[DeviceOrientation.portraitUp]` when it opens and `[]` when it closes, `good-follows-device` nothing; `bad-rotated` on its side in portrait and upright in landscape; `bad-portrait-message` the message in landscape, the focus lost. Keyboard: Tab reaches the button and Space presses it in both orientations, and on `bad-portrait-message` in landscape a whole Tab cycle finds no button of the example, with Back reached as the positive control |
| L3 web | At 320 by 640: each example's identified parts in order with their texts, the button a button. The turn, witnessed: `good-follows-device` below, beside, below, beside, with its count and focus kept and Space pressing it after; `bad-locked-portrait` calls `lock(portrait-primary)` when it opens and `unlock()` when it closes, `good-follows-device` neither, and the viewport turned is laid out as landscape's; `bad-rotated` on its side in portrait and upright in landscape, `good-follows-device` upright as the control; `bad-portrait-message` the message in landscape, no card and no button, the card back in portrait with its count and without its focus. In landscape at 320 high every part of every card but the message's can be scrolled to and is then wholly in the viewport. Keyboard as in L1. The examples marked for "end of group" are those whose last element is inside a group. The texts the VoiceOver spec expects above each example. The VoiceOver judge, collector, retry loop, transcript judge and state fixture on made-up walks and doubles (V06's cases, copied, on V07's screens) |
| L3 Android | At 320 by 640 dp (`turnable`): the turn witness's controls; each example's parts in portrait; `good-follows-device` turned to landscape, portrait and landscape again, below and beside, its count and the button's focus kept, Space pressing it; `bad-locked-portrait` the display not turning while it is open and turning once Back closes it; `bad-rotated` on its side in portrait; `bad-portrait-message` the message in landscape and the focus lost. TalkBack walked at 320 by 640 dp in portrait for every example, and in landscape for `good-follows-device` and `bad-portrait-message` |
| L3 iOS | On the iPhone 17 (`turnable`): the witness's controls; each example's elements in portrait; `good-follows-device` turned to landscape left, portrait and landscape right, below and beside, its count kept and its button pressed after; `bad-locked-portrait` the window staying portrait's with the device in landscape, its layout portrait's and its count kept, and turning once Back closes it; `bad-rotated` on its side in portrait, upright in landscape; `bad-portrait-message` the message in landscape, no button, the card back with its count. Keyboard focus is not read on iOS (XCUITest has no reading of it) |
| L4 TalkBack | TalkBack focus on each part in turn, every row a whole utterance (`== A / B`), each walk judged whole (`walk_strictly`; V07 is in STRICT); mutation tests in `tool/test_talkback.py` (`V07WholeUtterances`), which also judges the committed transcript walk by walk |
| L4 VoiceOver iOS | VoiceOver's state read first and put back after, checked (V07VoiceOverState); every utterance from the top of the screen to its end (V07Walk, V06's copied): the title, description and defect, then the "Example" heading, then exactly the card's stops, each judged whole; every expected utterance under 64 characters (a test); made-up walks for the judge and the collector |
| L4 VoiceOver web | V06's walk, judge, collector, retry loop and state fixture, copied (`web_tests/vo/v07_vo_walks.js`, `v07_vo_state.js`), with V07's screens and stops, at a viewport of 320 by 640 read in the page before each walk. Recorded by the principal (docs/evidence/V07/voiceover-web.md: 8 walks, Chromium and WebKit, all passed), and the committed recording judged again by the web tree spec. `bad-locked-portrait`'s defect line changed after review, and the principal recorded the walks again with it (8 walks, all passed) |

A turn is not spoken: the screen-reader layers walk each example in
portrait, and `good-follows-device` and `bad-portrait-message` also in
landscape on TalkBack.

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/v07](../evidence/probes/v07/README.md), with its
fixtures, its raw output, and the analyser; its table is built from the
raw files.

- **A layout chosen by `MediaQuery.orientationOf` follows the turn and
  keeps its state** (probe m1: widget tests; Chromium and WebKit; the
  Android 17 emulator at 320 by 640 dp; the iPhone 17 simulator). The
  text went beside the picture in landscape and below it in portrait;
  the count, the button's keyboard focus and the page's scroll offset
  were the same after each turn (iOS: the count and focus; the page did
  not scroll there in portrait). The children of a `Flex` are the same
  widgets in both directions, so nothing is rebuilt from scratch.
- **`OrientationBuilder` is the box's orientation, not the screen's**
  (probe m2, m3). Inside the page's scroll view it said portrait in
  landscape on every platform measured, and the content stayed stacked;
  in a box 200 high it said landscape on a portrait screen. As its
  documentation says, it depends on "the parent widget's orientation
  (distinct from the device orientation)", read from its constraints. Not used by an example (section 5, "Not built").
- **A lock is honoured on Android and iOS** (probe l1, l2, a1; the
  Android and iOS tests). With `[portraitUp]` set while the screen is
  open, turning the device left the Android display at rotation 0 (the
  window manager's requested orientation 1, portrait) and the iPhone's
  window at 402 by 874; closing the screen, which sets the empty list,
  let it turn. `[landscapeLeft, landscapeRight]` turned the screen to
  landscape with the device in portrait. A lock set in `main()` kept every
  screen portrait. No lock was needed in the manifest or Info.plist for
  this: the Dart call alone did it. The method's documentation says where
  it is not honoured, neither measured here: on Android 16 and later, on
  a display 600 dp or wider; on an iPad unless the app opts out of
  multitasking ("Requires full screen"). On those a lock does not hold
  whatever the app asks, so `bad-locked-portrait`'s defect is shown on a
  phone-sized screen only, which is what the tests use.
- **On the web a lock is the browser's.** The engine calls
  `screen.orientation.lock()` with the first orientation's type
  (`portrait-primary`, `landscape-primary`) and `unlock()` for the empty
  list (engine source read; probe). In Chromium on a desktop the lock
  resolved and changed nothing the page could see; in WebKit its promise
  stayed pending. `screen.orientation.type` was `landscape-primary`
  throughout in both, whatever the viewport; the `orientation` media
  query followed the viewport. The brief this work began from said the
  engine does not expose a lock on the web; it does, as above.
- **A turned drawing is read by its nodes** (probe r1). The `RotatedBox`
  turned the line to 20 wide and over 300 high, and the semantics
  rectangles turned with it; the nodes and their labels were the same as
  upright. In Chromium the button's keyboard focus was lost on the turn
  back to portrait (WebKit, Android, iOS and the widget tests kept it);
  no test relies on either.
- **A message in landscape loses the content and the focus** (probe t1,
  every platform): the card's nodes were gone, the button's focus with
  them, and back in portrait the card came back with its count (held
  above it) but not its focus.
- **The screen reader's order beside a taller picture** ([FL-420](../flutter-limitations.md#fl-420)).
  In landscape the card's text column stands beside the 96-point picture,
  and the column is shorter than the picture. With no semantics container
  the framework read the picture, then the count and the button, then
  the line, out of the column's order (widget tests, the card in the real
  app, before the container was added; and the SDK-only two-sided test).
  `Semantics(container: true, explicitChildNodes: true)` round the
  column, FL-420's documented workaround, read it in order; asserted in
  landscape at every layer that reads an order. FL-420 is extended with
  this measurement, not a new entry.
- **Android's test setup.** After `wm size` and `wm density` changed,
  the launcher came to the front over the app for up to three minutes in
  the probe's first two runs (not in its rerun), and while it was in front the display turned
  with the launcher's own request (NOSENSOR), not the app's; the Android
  test waits 15 seconds and starts from the home screen, and every turn
  is witnessed by the display's rotation and size, so a turn that did
  not happen fails. In the probe's rerun the user rotation read back
  after the run was not what was read before it, and was put back (the
  probe folder says so).
- **Android's rotation settings and `wm`.** The test first put the
  rotation settings and then changed the size and density at once, and
  at the end put the settings back and then reset the size and density.
  In the evidence runs of 2026-12-04 that order went wrong: once the
  settings were put back, auto-rotate read 0 and the user rotation 1,
  the values the test had used, where 1 and 0 had been put, so the put
  back failed its own check; and the display turned to rotation 1 as the
  app opened, the user rotation reading 0, after a test whose app had
  last been in landscape, so the app's window was 640 by 320 in
  "portrait". The test now changes the size and density first, waits
  for them, and only then puts the settings, and waits until they read
  back as put and still do two seconds later; and once an example is
  open it witnesses the display again, turns it back to rotation 0 if it
  is not there, and waits for the app's window to be portrait's.
- **After review (Codex, PR 231).** The Android clean-up tried the
  rotation settings only once the size and density were back, so a size
  or density that would not go back left the shared emulator with
  auto-rotate off. Each restore and each read back is now its own step,
  tried whatever the others did: the home key, the size, the density,
  auto-rotate and the user rotation, and each read back (`v07PutBack`,
  on `v07Cleanup`); every failure is kept, and the test's own failure
  stays the one thrown (`v07ThrowAfterCleanup`). Its control runs the
  real `v07PutBack` on a made-up device whose shell fails on each
  operation in turn, and shows every other restore still runs, in order,
  with each failure kept and named. Failures reported by a return value
  or a reply rather than by throwing are checked too, in the set-up and
  the clean-up: `pressHome()` must return true. Every shell command's
  stdout, stderr and exit status are read apart: `UiDevice`'s
  `executeShellCommand` returns stdout only, and Android 17 reports a
  refused `wm size abc`, `settings put` or `input keyevent` on stderr
  with status 255 and nothing on stdout (the probe of 2026-12-05), so a
  refused write read as done. The test's shell (`v07Shell` on
  `V07RealTransport`) starts
  `sh` with `UiAutomation.executeShellCommandRwe` (API 31 and later; CI
  runs API 35), writes the command and `echo v07-status=$?` to its stdin
  (that call splits its argument at spaces, so a quoted `sh -c` cannot
  be passed), and reads stdout and stderr apart. Every command must end
  with status 0 and nothing on stderr; `wm size`, `wm density`,
  `settings put` and `input keyevent` must print nothing, and
  `settings delete` "Deleted N rows"; a `wm` read must carry its
  "Physical" line and a setting read one word. The control covers the
  home key returning false (kept beside the test's own failure); each
  write and read failing on stdout, on stderr only, or by its status
  alone; and a write refused on stderr or by its status where the value
  already is the one to put back, which is still its step's failure
  though the read back holds. A test on the device runs the real shell:
  a failing command's stderr and status are read, and `wm size abc` is
  refused by the write check, the size override unchanged. iOS already put the orientation back in its own teardown block
  and VoiceOver in another, each run whatever else failed, and the web
  VoiceOver fixture already tries its stop and its restore apart, with
  controls. The web VoiceOver end witness accepted the stop before the
  last by its words at any position; it now holds, words or help, only
  at exactly that stop's recorded position, with a positions row as long
  as the stops, in the collector and the transcript judge, with controls
  at another stop's position and at 0, 0, 0, 0. The committed recording,
  replayed through the stricter judge, holds at every recorded position.
- **After CI's first Android run (2026-12-05).** The set-up waited for
  `wm` to report the overrides 320x640 and 160. CI's emulator's screen
  is 320 by 640 pixels already (its job's log reads
  `androidboot.qemu.skin=320x640`), and `wm` asked for a screen's own
  size or density keeps no override and prints no "Override" line (probed on the local emulator by
  asking for its own 1080x2424 and 420: status 0, no "Override" line), so
  the wait could never end and every test that turns the screen failed.
  The screen is now witnessed by the size and density in effect
  (`v07Effective`: the override, or the physical value where there is
  none; a read with no "Physical" line, anything on stderr or another
  status still fails). The put-back is unchanged: what was found was no
  override, and `wm size reset` and `wm density reset` put that back.
  Its control (`theSetUpWitnessesTheScreenInEffect`) runs the set-up and
  the clean-up on a made-up device that is 320 by 640 at 160 already, one
  that is not, and one that is in size only, and shows the set-up fails
  on a refused write, a refused read, or a size that did not take.
- **After review: the shell's deadline and its abnormal ends.** The shell
  read stdout to its end before it began to time stderr, so a stalled
  command held the test with no deadline able to stop it, and in the
  clean-up kept the later settings from being put back; and a failed
  write to stdin left both reads open. `v07Shell` now holds one deadline,
  5 seconds, over the whole command: starting `sh`, writing to its stdin,
  and reading stdout and stderr, each on a thread of its own. `sh` is
  first asked for its pid (`echo v07-pid=$$`), and the command is written
  only once that line has been read, so the shell running it is known
  whatever happens to stdout afterwards; with no pid the command is never
  written. Whatever happens, all three descriptors are closed, which ends
  a blocked read, and the threads are waited for before it returns or
  throws. On every end that is not a success (the deadline passed, a read
  or the write threw, a descriptor would not close, a thread still
  running) the shell and what it started are ended, since closing the
  descriptors does not stop a running command, and the command fails,
  named, with every problem kept; in the clean-up it is its step's
  failure, and the later steps still run. Ending (`v07End`) finds the
  shell and every process under it (`pgrep -P`, each process's children;
  `pkill -9 -P` ended nothing on the local emulator, though `pgrep -P`
  found the child), sends them `kill -9`, and then reads them again with
  `ps` until none is running (a zombie counts as gone). So a process that
  had already exited passes, and one the kill did not end fails, with what
  `kill` said; a find or a read that fails fails too. The deadline is
  reasoned from measurement: every shell command of the suite was timed,
  and the slowest took 56 ms (`wm density reset`) in four local runs; 5
  seconds is about a hundred times that, for a slower runner, and half
  the 10 seconds the test's waits allow.

  One thing the test cannot do: cancel a platform call that blocks.
  Starting `sh` is a call into the system (`executeShellCommandRwe`); if
  it does not return by the deadline, the command fails, saying that
  starting `sh` did not return and that its thread is still blocked in the
  platform call and cannot be cancelled or reclaimed, and the thread is
  listed among those still running. Should the call return later, its
  descriptors are closed as they arrive, and that `sh`, given no command,
  ends at the end of its stdin. Later commands on the same transport (that
  is, in the same test) fail at once with the same cause rather than each
  leaving one more blocked thread; the choice is to report one stuck call
  once, plainly, rather than pile up threads that can never be reclaimed.

  Controls. `theShellEndsWithinItsDeadlineWhateverItsStreamsDo` runs the
  shell on made-up streams (`V07FakeTransport`): stdout that never ends,
  stderr that never ends, a read that throws and a write to stdin that
  throws each fail within the bound, with every descriptor closed, no
  thread left, and the shell ended; the same four on a command of the
  clean-up are its step's failure, every later restore still running; a
  kill that fails is the command's failure, the shell named as not ended;
  a start of `sh` that does not return is named and refuses the next
  command at once without starting another, and once it returns, late,
  its descriptors are closed and the transport works again; and `v07End`
  is checked on scripted replies (gone, a zombie, already exited, a kill
  that did not end one, a find that fails or misses the pid, a read after
  the kill that fails). On the device, `theRealShellEndsACommandThatStalls`
  runs `sleep 37` with a 2-second deadline, and
  `theRealShellEndsACommandWhoseReadFails` makes stdout fail a second
  after sh's pid while `sleep 39` runs; in both the command fails, named,
  and the shell and its `sleep` are gone.

The device runs (`python3 tool/evidence.py V07 --only
android,talkback,ios,voiceover-ios,web`) all passed, and the principal's
web VoiceOver recording passed every walk in both browsers. After review
`bad-locked-portrait`'s defect line changed, which the web VoiceOver walk
reads, so the principal recorded the web walks again: all 8 passed.

**Not done yet.** A real phone of either kind; the web in a phone's browser, where a lock
may hold; Android's sensor turning the screen (the tests turn it with the
user rotation, auto-rotate off); landscape upside down and portrait
upside down.

## 8. What is handed on, and the principal's decisions

- **V06 Reflow and adaptive layout**: the landscape screen here is 640 by
  320, V06's 320 turned; that every part can be reached and is whole in
  it is asserted on the web here. A fixed height that cuts content in
  landscape (probe h1) is V06's `bad-fixed-height` defect.
- **V05 Text scaling**: the good example at 200% text in both
  orientations has no overflow and nothing cut (widget tests).
- **FL-420** is extended with the measurement here (section 7): no new
  entry, and no limitation for V07.
- **The principal's decisions** (2026-12-04), on the three questions
  this build asked.
  1. `Semantics(container: true, explicitChildNodes: true)` round the
     good example's text column, FL-420's documented fix, is not a
     custom solution; the register says so.
  2. The framework's own documented example for
     `setPreferredOrientations`, which locks a phone to portrait
     (section 3), is recorded in this spec, and that is enough: nothing
     more is done with it.
  3. The web stays "applies". On a desktop browser the lock call is made
     and has no effect on the viewport (Chromium resolves it; WebKit
     leaves it pending), and a phone's browser was not measured
     (section 2).
  4. After review (Codex, PR 231): the web stays "applies", because
     nothing 1.3.4 requires is unmet there (the good example follows the
     viewport, and `bad-rotated` and `bad-portrait-message` fail as
     measured). `bad-locked-portrait`'s F97 failure is scoped to Android
     and iOS, where it was measured, in its defect line ("On Android and
     iOS, the screen stays in portrait.", as V12 scopes a defect to iOS),
     the technique doc, this spec and the tests; on the web they say what
     was measured: the page asks for the lock, the view still turns, and
     a phone's browser was not measured. The brief this work began from assumed the engine does
     not expose a lock on the web; what was measured corrects it
     (section 7).
