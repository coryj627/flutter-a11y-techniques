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
  a fixed height that cuts content, which V06's R4 rules out, not
  orientation's. V06's `bad-fixed-height` shows that defect cut by
  1.4.12's text spacing on the web, not by a turn.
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
  for them, and only then puts the settings, and holds each at the value
  put (`v07Hold`, below: "After the late write"); and once an example is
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
  and the slowest took 70 ms (`wm density 160`) in six local runs; 5
  seconds is about seventy times that, for a slower runner, and half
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
- **After review: one release for every exit, interrupts included.** An
  interrupt of the caller while it waited skipped the kill, and one while
  `sh` was starting skipped abandoning and registering the start; and the
  find of a shell's processes dropped `pgrep`'s status, so a failed find
  read as a short list. `v07Shell` is now one lifecycle: acquire (start
  `sh` on a thread of its own), run (the pid, then the command, the
  readers and the writer on threads of their own, the caller waiting
  until the deadline), and one `finally` that releases everything,
  whatever ended the run. Its steps, in order, each guarded so that a
  failure or an interrupt in one cannot skip the next: (1) the pipes
  taken, or the start marked abandoned, so a start that returns later
  closes its own; (2) the three descriptors closed, which ends a blocked
  read; (3) every thread interrupted and waited for, up to 2 seconds in
  all (the start too, unless it has not returned); (4) a start that has
  not returned registered against the transport; (5) on any end that is
  not a success, the shell and what it started ended and checked gone
  (`v07End`). An interrupt of the caller at any wait, in the run or in
  the release, is noted and its flag cleared, so the release's own waits
  and the kill's own commands still run; an interrupt during the kill
  tries the kill again (up to 3 tries). Every problem goes into one
  failure, named, the others kept with it; if the caller was interrupted,
  its flag is set again and an InterruptedException carrying that failure
  is thrown, after the release, never before. The find (`v07TreeScript`)
  keeps each `pgrep` status: 0 (found) and 1 (none) go on, any other
  fails the call, says on stderr which find failed with what status, and
  is passed up through every call above it.

  Every exit, against that one `finally`, and the control that covers it
  (made-up streams are `V07FakeTransport`; "device" is the real shell on
  the emulator):

  | Exit | What the release does | Control |
  |---|---|---|
  | The command ends, status 0 | Descriptors closed, threads waited for; nothing to end; the output returned | `theShellEndsWithinItsDeadlineWhateverItsStreamsDo` (a command that ends: every descriptor closed, no shell ended, no thread left); every device test's own commands |
  | The command ends with another status, or with stderr | The same: `sh` printed the status and ended at the end of its stdin, so nothing is ended; the caller's check (status 0 and nothing on stderr) fails its step | `theRealShellReportsStderrAndTheStatus` (device: a failing command's stderr and status read; `wm size abc` refused, the override unchanged); `theCleanUpTriesEveryRestoreWhateverFailsBeforeIt` (refused on stdout, on stderr only, by status alone) |
  | The deadline passes, a stream not ended | Descriptors closed, threads interrupted and waited for, the shell ended by its pid; "timed out" | Made-up stdout that never ends and stderr that never ends, alone and in a clean-up step (later restores still run); device: `theRealShellEndsACommandThatStalls` (`sleep 37`, 2 seconds) |
  | The deadline passes, starting `sh` not returned | Start marked abandoned, not waited for, registered; no pid, so nothing to end; later commands on that transport refused at once while it is blocked; a late return closes its own descriptors | Made-up start that waits on a gate: named, the next command refused at once, then released: its descriptors closed, the transport working again |
  | A read throws | Its failure ends the wait at once; descriptors closed, threads waited for, the shell ended; "failed", the read's failure kept | Made-up read that throws, alone and in a clean-up step; device: `theRealShellEndsACommandWhoseReadFails` (stdout fails a second after the pid, `sleep 39` running) |
  | A write throws | The same; a write that fails before the pid is read never writes the command, and is named "no pid from sh" | Made-up write of the command that throws, alone and in a clean-up step |
  | A close throws | Step 2 keeps the failure; steps 3 to 5 still run, and the shell is ended since the end is not a success | `theShellReleasesEverythingOnEveryExit`: a close that throws, the command failed, the close's failure kept, the shell ended |
  | The caller interrupted while `sh` starts | Noted; start abandoned and registered, as for a start that has not returned; no pid, nothing to end; then the flag set and an InterruptedException | `theShellReleasesEverythingOnEveryExit`: interrupted at 100 ms of a start held on a gate: InterruptedException, named, flag set, the next command refused; once released, its descriptors closed and the transport working again |
  | The caller interrupted while the command runs | Noted; descriptors closed, threads waited for, the shell ended; then the flag and the exception | `theShellReleasesEverythingOnEveryExit` (stdout that never ends, interrupted at 300 ms: the shell ended, everything closed, no thread left, flag set); device: `theRealShellEndsAnInterruptedCommand` (`sleep 41`, interrupted at 1 second: the shell and its `sleep` gone, flag set) |
  | The caller interrupted during the release's waits | Noted; the wait kept up to its bound; then the kill; then the flag and the exception | `theShellReleasesEverythingOnEveryExit`: stderr's read ends 800 ms after its close, interrupted at 500 ms: it returns only after the read ended, the shell ended, flag set |
  | The caller interrupted during the kill | Noted; the kill tried again, up to 3 tries; then the flag and the exception | `theShellReleasesEverythingOnEveryExit`: a kill that takes 600 ms, interrupted at 300 ms: tried twice, completed once, the interrupted try kept, flag set |
  | The kill fails | Its failure kept, not retried; the shell named "NOT ended" | `theShellEndsWithinItsDeadlineWhateverItsStreamsDo`: a kill that fails; `v07End` on scripted replies (a kill that did not end one, a find that fails or misses the pid, a read after the kill that fails) |
  | The find fails (`pgrep` other than 0 or 1) | The find's command fails, so `v07End` fails and the kill is the step's failure | Device: `theTreeFindPassesUpEveryPgrepFailure` runs the generated function itself, with the real `pgrep` (the shell and its `sleep 43` listed, status 0) and with a stand-in `pgrep` shell function that returns 2 at the root and then at the `sleep` (status 1, and stderr names the pid and the status) |
  | The caller interrupted during a clean-up step (a restore, a read back, a hold), or before the clean-up began | The shell's own exit, as above, throws InterruptedException with the flag set again; the clean-up (`v07Cleanup`) owns it: it notes and clears the flag on entry and after every step, tries a stopped step again (up to 3 tries; every restore can be repeated), and runs every later restore, read back and hold; the interruption comes first among the failures, and the flag is set again only as `v07ThrowAfterCleanup` reports it (thrown, or added to the test's own failure) | `theCleanUpOwnsAnInterrupt`: made-up device interrupted during the first restore of the screen (`wm size reset`), a middle one (auto-rotate), the user rotation's hold, and before the clean-up began: every restore run, every setting as found, the flag clear until reported, then set and the InterruptedException thrown or added |
  | Interrupts that keep coming on one clean-up step | That step fails by name after its 3 tries ("interrupted on each of its 3 tries"); every other step still runs and holds; the interruption is reported as above | `theCleanUpOwnsAnInterrupt`: the density's reset interrupted on every call: tried 3 times, the density's put back and read back fail by name, every other restore run and the rotation settings as found, the flag set as it is reported |
  | The caller interrupted after the clean-up's last step, the test passing | No shell command follows the clean-up (the log is made from what its read backs found); `v07WithCleanup` notes and clears the flag once the log is written, adds an InterruptedException to the failures, and `v07ThrowAfterCleanup` sets the flag again and throws it, so the test fails with the interruption | `theTestFailsWithAnInterruptAfterItsPutBack`, on the frame every turning test runs in: an interrupt while the log is written after a passing test, and one in the last hold, each fail the test with an InterruptedException, the flag set, the device as found; a failing test interrupted in the clean-up throws its own failure with the interruption added; with no interrupt, no failure, the flag clear, and no command after the last read back |
  | The test stopped by an assumption (TalkBack found off by the shared walk's second check, inside `turnable`) and the clean-up failed or was interrupted | JUnit reports an assumption as a skip whatever is added to it, so `v07ThrowAfterCleanup` throws the clean-up's first failure (the interruption, if there was one, the flag set) with the assumption added to it; with a clean clean-up the assumption is thrown and stays a skip | `anAssumptionWithAFailedCleanUpIsAFailure`: in `v07WithCleanup` on a made-up device, a skipped body then a failed restore (the restore's failure thrown, the assumption added), an interruption (the InterruptedException thrown, the flag set) and a clean clean-up (the assumption itself), both JUnit assumption classes; and JUnit's own classification of each through `ParentRunner.runLeaf` under a `JUnitCore` of its own: failed, failed, skipped |

  The first run of the suite with these changes, while the host was busy
  with other builds, failed twice. A made-up command, which takes a few
  milliseconds, missed the control's 300 ms deadline once; the controls'
  deadline is now 1 second. The other failure is the next bullet.
- **After the late write (2026-12-05).** In that run `bad-rotated`'s
  clean-up put auto-rotate back to 1, status 0 and nothing printed, after
  the size and density reset and a fixed 2-second pause, and it then read
  0 for the next 10 seconds: the window manager's own write of the
  rotation settings after a change of size or density (seen on
  2026-12-04, above, where it wrote the user rotation too) landed after
  the put. The clean-up failed by name, but the later tests then read 0
  as the emulator's auto-rotate and put that back; the run's own put-back
  restored 1. The old clean-up's reads bound when it landed: after the
  put, made about 2.1 seconds after the reset, and before the read 2
  seconds after the first one, so between about 2 and 4.3 seconds after
  the reset, under load. A fixed pause was the defect. Each rotation
  setting, auto-rotate and the user rotation, in the clean-up and in the
  set-up, is now put once and then held (`v07Hold`): read every 250 ms,
  it must read the value put on every read for 6 seconds from its last
  put; a read of another value is a late write, so the value is put
  again, the re-put logged with its time since the size or density
  changed, and the 6 seconds start again; a read that fails counts as not
  held and starts them again too. The step fails by name, with the last
  read and every re-put's time, only if the value is not held by 20
  seconds. The fixed pause is gone. 6 seconds from a put made just after
  the reset covers the 4.3 seconds measured, with room; 20 seconds allows
  two late writes and a hold. The late write could not be brought about
  again to time it more closely: a probe of five resets with no app in
  front, with and without four busy loops on the device, saw none in the
  2.4 to 8 seconds read after each; and two runs of the suite, one with four busy loops
  on the device and one with all 18 host cores busy, logged no re-put.
  Its control (`theRotationSettingsAreHeldPastALateWrite`) runs the
  clean-up on a made-up device whose clock moves only by its pauses: a
  late write over auto-rotate, and over the user rotation, once after the
  first put, is put again once, noted with its time, held for the whole
  window after the re-put, and the device ends as found with no failure;
  a late write after every put fails that read back by name, with the
  last read and the re-puts, within the bound, and the other setting is
  still put back and held; a read that always fails fails by name and is
  not put again. The clean-up's other controls run unchanged, a repeated
  re-put of a failing write counted once in the restores' order. Runs:
  the suite passed with the device loaded and with the host loaded (17
  tests, 1 skipped, the TalkBack walk), the baseline read back as found
  after each, in the same command.
- **After review: the clean-up owns interruption.** An interrupt during
  a restore's shell command left the flag set (as `v07Shell` sets it
  again before throwing), and `v07Cleanup` caught the exception without
  clearing it, so the next restore's shell failed at once and set it
  again: the rest of the clean-up cascaded, leaving the shared emulator
  changed. The single-shell controls did not reach this. `v07Cleanup` now
  notes and clears the flag on entry and after every step (an interrupt
  thrown by a step, or left in the flag), tries a step an interrupt
  stopped again, up to 3 tries (the restores and holds can be repeated),
  and runs every remaining restore, read back and 6-second hold; only
  then, as `v07ThrowAfterCleanup` reports the failures, is the flag set
  again and the interruption, which comes first among them, thrown (or
  added to the test's own failure). The set-up has no undo path of its
  own: whatever stops it, `turnable`'s `finally` runs this clean-up. The
  exit table above has its two rows and their control.
- **After review: nothing after the clean-up swallows an interrupt.**
  `turnable` read the size, density and rotation settings again after
  the clean-up, for its log, inside a `runCatching`: an interrupt during
  one of those reads became a log line, the flag stayed set, and a test
  whose clean-up had passed passed. The log now uses what the clean-up's
  own read backs found (`v07PutBack` keeps them), so no shell command
  follows the clean-up. The frame every turning test runs in is now
  `v07WithCleanup`: the set-up and the test, then the clean-up, the log,
  and a last look at the flag, so an interrupt that arrives after the
  clean-up's last step fails the test as an interruption too. Every other
  `runCatching` or `catch` in the file was checked: in `v07Shell`,
  `v07Cleanup` and `v07Hold` interrupts are owned as described above, and
  `v07Hold` and `waitFor` catch only AssertionError; `open` retries an
  example once on AssertionError only; the descriptors' close keeps
  close failures, not interrupts; `interruptedRun` catches on a caller
  thread of its own, by design. The controls that took a failure with
  `runCatching` around a shell command or a check (16 of them, on the
  device and on made-up streams) now use `v07Thrown`, which throws an
  InterruptedException on with the flag as left; only the two controls
  that expect the interruption itself still take it. The TalkBack walk
  runs inside `turnable`, and the shared `TechniqueTest` has no catch.
  The exit table above has the row and its control.
- **After review: an assumption does not hide a failed clean-up.** The
  shared TalkBack walk checks TalkBack again once it runs, inside
  `turnable`, after the screen has been set. Should that assumption not
  hold, `v07ThrowAfterCleanup` added the clean-up's failures or
  interruption to it and threw it, and JUnit reports an assumption as a
  skip whatever is added to it, so a restore that failed could leave the
  shared emulator changed with nothing failing. Where the test's own
  failure is an assumption (`org.junit.AssumptionViolatedException` or
  `org.junit.internal.AssumptionViolatedException`) and the clean-up
  failed or was interrupted, the clean-up's first failure is now thrown,
  the assumption added to it (an interruption still sets the flag); with
  a clean clean-up the assumption is thrown and stays a skip. V07's own
  TalkBack walk already checks TalkBack before `turnable` changes any
  setting, so this is reached only if TalkBack is turned off between the
  two checks. The exit table above has the row and its control, which
  also runs each case through JUnit itself.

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
  it is asserted on the web here, and V06 leaves landscape to V07 (its
  opening and section 7). A fixed height that cuts content in landscape
  (probe h1) is the defect V06's R4 rules out; V06's `bad-fixed-height`
  shows it with 1.4.12's text spacing on the web, not with a turn.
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
