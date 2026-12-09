# C11 probe: what Flutter gives a popover, for the keyboard and for screen readers

Run on 2026-12-09, Flutter 3.47.5, before the C11 examples were written.
The fixture is `probe.dart.txt`, a second entry point and not part of the
app: eleven fixtures, `p01` to `p11`, one per route (`/p01` …). Each is a
screen with a button "Before pNN", the popover's button "pNN About", room
for the popover, a button "After pNN", and three lines the tests read:
"pNN open: …" (from the widget's own open and close callbacks), "pNN
focus: …" (what has Flutter's keyboard focus) and "pNN guide: N" (presses
of the button in the popover). The popover holds a heading "pNN
Difficulty" (`Semantics(header: true)`), a line "pNN Moderate, 300 m of
climbing." and a button "pNN Trail guide".

| # | Fixture |
| --- | --- |
| p01 | `MenuAnchor` with the content as its one menu child, the button given as `childFocusNode` |
| p02 | p01 with `autofocus: true` on Trail guide |
| p03 | `RawMenuAnchor` with the content in its overlay builder, Trail guide with `autofocus` |
| p04 | `CupertinoMenuAnchor` with the content, Trail guide with `autofocus` |
| p05 | `OverlayPortal` as its documentation's sample, Trail guide with `autofocus` |
| p06 | `Tooltip(triggerMode: tap, richMessage:)` holding the content (no button can be in it) |
| p07 | `PopupMenuButton` with one entry that holds the content |
| p08 | `showDialog` with a `Dialog` placed by the button |
| p09 | p02 with `MergeSemantics(Semantics(expanded:))` round the button |
| p10 | `RawMenuAnchor` as its documentation's sample: `Semantics(scopesRoute: true, explicitChildNodes: true)` round the panel, a `FocusScope`, Trail guide with `autofocus` |
| p11 | p10 with `namesRoute: true` and a label |

How each platform was looked at, and the raw output:

- Widget tests: `probe_test.dart.txt` under `flutter test`, as Android
  and as iOS (`flutter_test.txt`): each fixture's nodes closed and open,
  the semantics order from the button on, where keyboard focus is and
  whether the popover is open after Enter, Tab, Shift+Tab, and Escape,
  `popRoute`, and a tap outside.
- Web: Chromium, Playwright, `c11_probe.spec.js.txt` with
  `c11probe.config.js.txt`, against `flutter build web -t lib/probe.dart`:
  each fixture's elements and Chromium's accessibility tree, closed and
  open by a click; DOM focus after Enter, Tab, Shift+Tab, Escape; the
  browser's Back (`page.goBack()`) with the popover open (`web.txt`).
- Android: Pixel 10a emulator, Android 17, 1080 by 2424 at 420 dpi.
  `ProbeC11Test.kt.txt`, run by `probe_android.py.txt` with `am
  instrument`: each fixture's nodes closed and open (`android-tree.txt`);
  the keys; and, with TalkBack on through the project's
  `tool/talkback.py`, TalkBack's focus on the button, the click action,
  each part of the popover, the button again, and the global Back action
  (`android-talkback.md`, markers in `android-talkback-markers.txt`).
- iOS: iPhone 17 simulator, iOS 27.0. `ProbeC11UITests.swift.txt`, run by
  `ios_probe.sh.txt`: each fixture's elements closed and open; and, with
  VoiceOver on (`XCUIVoiceOverService`), the cursor on the button, a
  double tap, what VoiceOver said for five seconds, and its moves forward
  from there (`ios.txt`).

## What was found

| | p01, p02 `MenuAnchor` | p03, p10, p11 `RawMenuAnchor` | p04 `CupertinoMenuAnchor` | p05 `OverlayPortal` | p07 `PopupMenuButton` | p08 `showDialog` |
| --- | --- | --- | --- | --- | --- | --- |
| Placed next to the button | ✓ | ✓ (by the app's builder) | ✓ | ✓ (by the app) | ✓ | ✗ (by the app, in a dialog) |
| Read next to the button by screen readers | ✓ all three platforms | ✓ | ✓ | ✓ | ✓ (a route) | ✓ (a route) |
| Button's expanded state | ✗ none (p09: by hand, Android "collapsed" / "fully expanded"; iOS none, FL-260) | ✗ | ✗ | ✗ | Android "collapsed" closed, the button gone when open | ✗ |
| Keyboard focus moves in | p02 only (`autofocus`); p01 stays on the button, and Tab goes past the popover | p03 ✗ (`autofocus` with no focus scope of its own: focus stays on the button, Tab goes in next); p10, p11 ✓ | ✓ | after a tap ✓, after Enter ✗ (widget test) | ✓ (the route's scope) | ✓ |
| TalkBack follows it in | p02 ✓ ("p02 Trail guide / Button"); p01 said nothing | p03 said nothing; p10, p11 ✓ | said nothing | ✓ | ✓ | ✓ |
| VoiceOver (iOS) follows it in | ✗ stays on the button | ✗ | ✗ | ✗ | ✓ | ✓ |
| Escape closes, focus back on the button | ✓ while focus is on the button or in it | ✓ the same | ✓ | ✗ (FL-481) | ✓ | ✓ |
| A tap outside closes | ✓ | ✓ (its own `TapRegion`) | ✓ | ✗ | ✓ | ✓ |
| Android Back, browser Back, `popRoute` | ✗ pops the screen (FL-481) | ✗ | ✗ | ✗ | ✓ closes | ✓ closes |
| A dismiss action on a node of it (Android) | ✗ | ✗ | ✗ | ✗ | ✓ ("Dismiss menu") | ✓ ("Dismiss", the barrier) |

- p06 (`Tooltip` with the content): every platform merged the content
  into the button's label (iOS: "p06 About\np06 Difficulty\np06
  Moderate…"); nothing in it can be a control. Not a popover.
- p07 and p08 are routes: everything a route gives, but p07 is a menu
  (C14) whose one entry holds the content, read as a popup menu, and p08
  is a dialog (C08), modal and with a barrier over the screen.
- p10 and p11, `RawMenuAnchor` as its sample: its `scopesRoute` panel
  merged the heading and the line into one item for TalkBack ("p10
  Difficulty p10 Moderate, 300 m of climbing.") and for VoiceOver; the
  sample calls it a dialog, but on the web neither fixture had a dialog
  role. With `namesRoute` and a label (p11) TalkBack read the heading when
  it opened. The C11 examples use neither flag.
- Headings: `header: true` alone was read as no heading by TalkBack and
  VoiceOver (FL-003, FL-005); the examples use `headingLevel`.
- VoiceOver stayed on the button in p01 to p05, p09 to p11, though
  keyboard focus was in the popover in all but p01 and p03 (FL-184). The
  C14 probe found the same for `MenuAnchor` and `CupertinoMenuAnchor`
  menus (C14's probe, `docs/evidence/probes/c14/README.md` on its
  branch).
- Back: on Android (the Back key, the global Back action), the web
  (the browser's Back), and in the widget test (`popRoute`), every
  fixture that is not a route left the screen with the popover open
  (FL-481).

Decision, from this table: Flutter has no popover widget; a route
(p07, p08) is a menu or a dialog, and the tooltip cannot hold a control.
The anchors `MenuAnchor` (Material) and `RawMenuAnchor` (widgets) give the
placing, Escape, a tap outside, and focus back on the button; what none
gives is added by hand, so both good examples are custom solutions:
the button's expanded state, a `PopScope` for Back, the dismiss action,
and on iOS a `FocusSemanticEvent` that sends VoiceOver into the popover.
`CupertinoMenuAnchor` is C14's menu, and is not used.
