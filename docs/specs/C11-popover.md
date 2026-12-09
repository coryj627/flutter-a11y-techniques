# Spec: C11 Popover

Status: Draft 1 (2026-12-09), written with the build. Wave 7, dialogs and
overlays. Flutter pin: 3.47.5.

A popover is a small panel of content shown next to the button that opens
it, over the rest of the screen but not modal: a heading, a line or two,
and perhaps a control. It is opened by activating the button, and closes on
Escape, on a tap outside it, on the platform's own way back, and from a
control in it. Left to others:

| Left out | Owner |
| --- | --- |
| A menu of commands or choices, and the menu button | C14 Menu and menu button |
| Content shown on hover or focus (1.4.13) | [C12 Tooltip](C12-tooltip.md) |
| A modal dialog, with a barrier over the screen | C08 Modal dialog |
| What closes something shown over the screen, in general | [I08 Dismiss and escape](I08-dismiss-and-escape.md) |
| Where focus goes when something opens or closes, in general | [I03 Focus management](I03-focus-management.md) |
| Headings | [S05 Headings](S05-headings.md) |
| How focus looks | V14 Focus indicators |

## 1. Rule

A popover is shown next to its button, which says whether it is shown.
When it opens, keyboard focus and the screen reader go into it, and its
title is a heading; when it closes, they go back to the button. Escape, a
tap outside it, Android's Back, the browser's Back, and a screen reader's
dismiss command close it, and leave the screen where it was.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation: no anchor gives its button an expanded state (C14's probe), and the state added by hand reaches TalkBack on Android 16 (API 36) and later only ([FL-261](../flutter-limitations.md#fl-261)); Back pops the screen with the popover open ([FL-481](../flutter-limitations.md#fl-481)) | Limitation: no anchor gives its button an expanded state (C14's probe), and `expanded` has no effect ([FL-260](../flutter-limitations.md#fl-260)); the value the examples put the state in is the project's own fill, not documented; VoiceOver's escape gesture closes nothing ([FL-481](../flutter-limitations.md#fl-481)), and VoiceOver does not follow keyboard focus into the popover ([FL-184](../flutter-limitations.md#fl-184)) | Limitation: no anchor gives its button an expanded state (C14's probe), so no `aria-expanded`; the browser's Back pops the screen with the popover open ([FL-481](../flutter-limitations.md#fl-481)) |

Flutter has no popover widget (section 7). The two good examples are
built on Flutter's anchors, `MenuAnchor` (Material) and `RawMenuAnchor`
(widgets). Through their own documented parameters the anchors place the
popover, close it on Escape and on a tap outside, put keyboard focus back
on the button (R4), and, with `autofocus` on a control in a `FocusScope`
as `RawMenuAnchor`'s documentation shows, move keyboard focus into it,
which TalkBack and the browser's screen reader follow (R3 on Android and
the web). What they leave unmet, on every platform, is added by hand, so
both good examples are custom solutions (section 5), and a hand-built
fill does not make a platform apply. Each platform is a limitation:

- R2, on every platform: no anchor gives its button an expanded state
  (C14's probe: `MenuAnchor` and `RawMenuAnchor` give the button no
  expanded state on Android, iOS, or the web, where there is no
  `aria-expanded`). The examples add `Semantics(expanded:)`. On Android it
  reaches TalkBack on Android 16 (API 36) and later only; on Android 15
  and earlier the button has no state (FL-261). On iOS `expanded` has no
  effect (FL-260), and the examples put "collapsed" or "expanded" in the
  button's value, the project's own fill, which no Flutter documentation
  gives for a state. On the web the added state is `aria-expanded`.
- R5, on every platform: no anchor closes the popover on Back. Android's
  Back and TalkBack's Back gesture, and the browser's Back on the web, pop
  the screen with the popover open (FL-481; `bad-back-leaves`, measured on
  each). The examples add a `PopScope`. On Android and iOS a screen
  reader's dismiss command (TalkBack's dismiss action, VoiceOver's escape
  gesture) closes nothing without the `Semantics(onDismiss:)` the
  examples add; on the web there is no dismiss action, and Escape is the
  anchors' own.
- R3, on iOS: VoiceOver does not follow keyboard focus into the popover
  (FL-184); the examples send it with a `FocusSemanticEvent`. On the web
  the focus event is not needed: DOM focus moves with keyboard focus, and
  the browser's screen reader with it.

Keyboard: a hardware keyboard on Android and iOS, the browser's on the
web. Screen readers: TalkBack, VoiceOver on iOS, VoiceOver on macOS in
Chromium.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | The button's state, shown or not shown, is information a screen reader user needs and that sighted users get from the screen |
| [2.4.3 Focus Order](https://www.w3.org/TR/WCAG22/#focus-order) | A popover that keyboard focus cannot reach, while it is shown next to the button that opened it, is out of order with the screen |

4.1.2: the state of a user interface component that the user can set must
be available to assistive technology. `bad-no-state` fails it: Difficulty
says "Difficulty, button" whether the popover is shown or not.

2.4.3: focusable components receive focus in an order that preserves
meaning and operability. In `bad-tab-skips` on Android and iOS, Tab from
Difficulty goes on to the rest of the screen and comes back round, and
never reaches the popover's Close button: the popover can be seen but not
reached in the focus order, and a keyboard user can close it but not use
it. On the web the browser's Tab goes into it, by the order of the page
(section 7), so the failure is Android's and iOS's only.

Not claimed:

- **1.4.13 Content on Hover or Focus**, named on the issue. A popover is
  shown when its button is activated, not on hover or when the button
  receives focus; 1.4.13 is about content that receiving and removing
  pointer hover or keyboard focus shows and hides
  ([Understanding 1.4.13](https://www.w3.org/WAI/WCAG22/Understanding/content-on-hover-or-focus.html)),
  so it does not apply. Content shown on hover or focus is C12's.
- **1.3.1 Info and Relationships**, which the iOS reference lists for the
  popover's heading. The popover's title is a heading in every example
  (`headingLevel: 3`); headings are S05's, and no example here lacks one.
- `bad-back-leaves` claims no criterion: Back taking the user off the
  screen is a failure of R5, the platform's close request (section 4), as
  in I08's `bad-back-leaves`.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The popover's title is a heading; its content scrolls when large text makes it taller than its room | [iOS: Popovers](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Popovers.md) (title coded as a heading; content in a `ScrollView` for Dynamic Type) |
| R2 | The button exposes whether the popover is shown | [MDN: Using the Popover API](https://developer.mozilla.org/en-US/docs/Web/API/Popover_API/Using) (an implicit `aria-expanded` relationship between invoker and popover) |
| R3 | When the popover opens, the screen reader's focus moves to it, and the keyboard reaches it next | iOS: Popovers (VoiceOver focus moves to the popover when it is displayed); MDN: Using the Popover API (the popover is next in the keyboard focus navigation order) |
| R4 | When it closes, focus goes back to the button | iOS: Popovers (focus back to the trigger button when the popover is closed); MDN: Using the Popover API (closed with Esc, focus goes back to the invoker) |
| R5 | Escape, a click outside it, and the platform's close requests (Android's back button or gesture, VoiceOver's escape gesture) close it | MDN: Using the Popover API (light dismiss, Esc); [HTML: the popover attribute](https://html.spec.whatwg.org/multipage/popover.html) and [HTML: close requests](https://html.spec.whatwg.org/multipage/interaction.html#close-requests) |

The reference repositories have one document for this entry, the iOS
one; it lists 1.3.1 and 2.4.3. Its popover is SwiftUI's `.popover()`,
which moves VoiceOver into the popover, and it notes that the native
popover does not move focus back to its trigger by itself, which the
reference adds with `AccessibilityFocusState`. The Android View and
Compose references have none. There is no APG pattern for a popover; the
HTML `popover` attribute with `popovertarget` is the web's own.

R3 is met by moving keyboard focus into the popover, as the iOS reference
does for VoiceOver, rather than by making it next in the order as HTML
does: on Android and iOS Flutter's focus order is by place on the screen
([FL-760](../flutter-limitations.md#fl-760)), so a popover shown over its
button would come before it, and moving focus in puts the keyboard and
TalkBack in the same place.

Flutter references for the mechanisms used:

- [`RawMenuAnchor`](https://api.flutter.dev/flutter/widgets/RawMenuAnchor-class.html) and [`MenuAnchor`](https://api.flutter.dev/flutter/material/MenuAnchor-class.html), with [`MenuController`](https://api.flutter.dev/flutter/widgets/MenuController-class.html); [`TapRegion`](https://api.flutter.dev/flutter/widgets/TapRegion-class.html) and [`FocusScope`](https://api.flutter.dev/flutter/widgets/FocusScope-class.html), as `RawMenuAnchor`'s documentation and sample use them
- [`SemanticsProperties.expanded`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/expanded.html), and on iOS [`SemanticsProperties.value`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/value.html), as C05 does
- [`PopScope`](https://api.flutter.dev/flutter/widgets/PopScope-class.html), [`SemanticsProperties.onDismiss`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/onDismiss.html), as I08's `good-widgets`
- [`FocusSemanticEvent`](https://api.flutter.dev/flutter/semantics/FocusSemanticEvent-class.html), as I03 does on iOS
- [`SemanticsProperties.headingLevel`](https://api.flutter.dev/flutter/semantics/SemanticsProperties/headingLevel.html)

## 5. Examples

Every example is the same trail card: the trail's name, Ridge loop, and
its length; a count of the times the popover has closed ("Closed: 0"), so
that a test can see that a key, a tap, or a command closed it; a button,
Directions; and a button, Difficulty, that shows the popover. The popover
holds a heading, Moderate, a line, "300 m of climbing.", and a Close
button. It is placed under Difficulty, or over it when there is more room
there.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | A popover in a `MenuAnchor`, with focus moved into it | `MenuAnchor` with the content as its one menu child and Difficulty's focus node as `childFocusNode`; `autofocus` on Close; `Semantics(expanded:)`, with the state in the value on iOS; a `PopScope`; `Semantics(onDismiss:)` on the popover; on iOS a `FocusSemanticEvent` to the heading when it opens and to Difficulty when it closes | R1 to R5 |
| `good-widgets` | Widgets layer | A popover in a `RawMenuAnchor`, with focus moved into it | `RawMenuAnchor`, the popover placed by its overlay builder in a `TapRegion` of the anchor's group and a `FocusScope`, as its documentation and sample show, in a `SingleChildScrollView`; the rest as `good-material` | R1 to R5 |

### Custom solutions

**Custom solution: not vetted by a real-world example.** `good-material`
and `good-widgets` are custom solutions. They are tested here in
isolation, with screen-reader transcripts, but have not been built into a
real app and tested in a user journey. Do not treat them as vetted
techniques.

The table is this technique's part of the register of custom solutions,
[custom-solutions.md](../custom-solutions.md).

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | On a `MenuAnchor`: the button's expanded state (and on iOS its value), a `PopScope` for Back, `Semantics(onDismiss:)` on the popover, and on iOS a `FocusSemanticEvent` into the popover and back | None: Flutter has no popover; `MenuAnchor` is a menu's anchor | No anchor exposes the button's state (C14's probe), closes on Back ([FL-481](../flutter-limitations.md#fl-481)), has the dismiss action, or moves VoiceOver ([FL-184](../flutter-limitations.md#fl-184)) | R1, R2, R3, R4, R5: iOS: Popovers, MDN: Using the Popover API, HTML: the popover attribute, HTML: close requests | custom |
| `good-widgets` | On a `RawMenuAnchor`: the placing, in its overlay builder; the rest as `good-material` | None: Flutter has no popover; `RawMenuAnchor` is the widgets layer's anchor for menus and other overlays | As `good-material` | R1, R2, R3, R4, R5: iOS: Popovers, MDN: Using the Popover API, HTML: the popover attribute, HTML: close requests | custom |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-no-state` | `good-widgets` without the expanded state: Difficulty is "Difficulty, button" open and closed | R2 | 4.1.2 |
| `bad-tab-skips` | `good-material` without `autofocus` on Close. Keyboard focus stays on Difficulty when the popover opens; on Android and iOS Tab goes on to the rest of the screen and never into the popover, as `MenuAnchor`'s panel is a focus scope of its own. On the web the browser's Tab goes into it, by the page's order | R3 | 2.4.3 on Android and iOS |
| `bad-back-leaves` | `good-widgets` without its `PopScope`. Android's Back, TalkBack's Back gesture, the browser's Back, and VoiceOver's escape gesture made outside the popover take the user off the screen, with the popover open, instead of closing it | R5 | — |

Not built:

- **A Cupertino popover.** Cupertino has no popover; its anchor,
  `CupertinoMenuAnchor`, is a menu's, and C14's. In the probe it moved
  keyboard focus into the content, and neither TalkBack nor VoiceOver
  followed (section 7).
- **A popover as a route** (`PopupMenuButton`, `showDialog`). A route
  gets Back, the dismiss action, and the screen reader's move by itself
  (probe p07 and p08), but `PopupMenuButton` is a menu, read as one, and a
  dialog is modal, with a barrier over the screen; they are C14's and
  C08's.
- **A tooltip with the content** (`Tooltip(triggerMode: tap,
  richMessage:)`). Its content is merged into the button's name, and no
  control can be in it (probe p06).
- **`RawMenuAnchor` as its own sample**, with `Semantics(scopesRoute:
  true)` round the panel. The sample calls it a dialog; it merged the
  heading and the line into one item for TalkBack and VoiceOver, and on
  the web there was no dialog role (probe p10, p11).
- **A popover shown on hover.** That is C12's.

## 6. Assertions by layer

Where focus is, is read stop by stop: by the node whose semantics say it
has focus (widget tests, Android), by `document.activeElement` (web), or
by what Space does there (iOS, where XCUITest cannot see focus). Each test
that says a key does nothing reads the popover and the stop again a
second later. The popover is identified by its own node and its Close
button, the example's screen by the count, the technique's own screen by
its title.

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good: guidelines in light and dark, closed and open; 200% text at 320 by 640 with the popover open, Close on the screen and reachable. Every example: the card's nodes in order, Difficulty a button, and when open the heading (level 3), the line, and Close read together next to Difficulty, the side pinned by where the test puts Difficulty: after it on a tall screen, before it on a small one with Difficulty scrolled to the bottom, each also worked out from Difficulty's place by FL-760's rule. The state: `expanded` false and true on Difficulty's own node, with "collapsed" and "expanded" as its value on iOS only; `bad-no-state` has neither, and the same reading finds them on `good-widgets`. The keyboard, as Android and as iOS: Enter shows the popover and puts focus on Close, Tab and Shift+Tab stay there, and Enter on Close closes it with focus back on Difficulty; in `bad-tab-skips` focus stays on Difficulty, ten Tabs never reach Close, Escape from Directions does nothing and from Difficulty closes it; Escape closes every popover, focus back on Difficulty. The pointer: a tap in the popover keeps it, a tap outside closes it, a second tap on Difficulty closes it. `popRoute`: closes the popover on the example's screen in every example but `bad-back-leaves`, and a second one then leaves; in `bad-back-leaves` it leaves the screen with the popover open. The dismiss action: on the popover's own node, and it closes it; VoiceOver's escape gesture inside the popover is taken by its node, not by Difficulty's. VoiceOver on iOS: a `FocusSemanticEvent` to the heading when the popover opens and to Difficulty when Close closes it, and none more after a tap outside; on Android none. The SDK on its own: an `OverlayPortal` anchored at the top left is read after its child and at the bottom right before it (FL-760) |
| L3 web | Every example: Difficulty a button with `aria-expanded` false and true (none in `bad-no-state`), the heading `h3`, the popover's elements straight after Difficulty in the page; Enter shows it with DOM focus on Close in the examples that move it; Tab from Close goes out of the page for the browser's stops and back to Close, Shift+Tab from Close goes to Difficulty; Enter on Close closes it; in `bad-tab-skips` focus stays on Difficulty and Tab goes into the popover, and Escape from there closes it but leaves DOM focus on nothing of the example; Escape from Difficulty closes it with focus on Difficulty; a click on the popover's text keeps it and a click outside closes it; the browser's Back, as its history event, closes it with the screen kept, and in `bad-back-leaves` brings back the technique's screen |
| L3 Android | Difficulty and Close by class (`Button`) and name, the heading by `isHeading`, the expanded state by `getExpandedState()` on Android 16 and later; every reading stop of the window, none left out, with the count, Directions, Difficulty, and the popover's heading, line, and Close in a row with nothing between, the popover right after Difficulty or right before it, the side pinned by FL-760's rule where Difficulty is clear of the line where the order turns (a judge, `orderProblems`, tested on made-up orders that it must refuse); Enter, Tab, Shift+Tab, and Escape by `isFocused`, as the widget tests; `bad-tab-skips` with ten Tabs; the Back key and the global Back action close the popover on the example's screen with focus on Difficulty, and in `bad-back-leaves` leave for the technique's screen, after Escape has closed it once in the same launch; `ACTION_DISMISS` on the popover's node closes it; a tap on the popover's text keeps it and a tap beside Difficulty closes it |
| L3 iOS | Difficulty a button with the value "collapsed" and "expanded" (none in `bad-no-state`); the heading, the line, and Close; Tab to Difficulty and Enter, then Tab and Space: Close closes the popover; in `bad-tab-skips` Tab goes past it; Escape (Command+period, iOS 27 and later) closes it; a tap outside closes it |
| L4 TalkBack | Each row is a whole utterance (`== A / B` in `tool/talkback.py`), and the walk is judged whole (`STRICT`): Difficulty closed ("collapsed.", its name, "Button"), activated (TalkBack announces "fully expanded", none in `bad-no-state`, and goes to Close with keyboard focus, where its focus is read; in `bad-tab-skips` it stays on Difficulty and says only "fully expanded"), each part of the popover, Difficulty open ("fully expanded."), Close again, a row of its own, and the Back gesture from Close: the popover closes, TalkBack announces "collapsed" and reads Difficulty again, the example stays with its count at 1, and TalkBack's focus is on Difficulty for the last two seconds. In `bad-tab-skips` TalkBack's focus is on the app bar's Back instead, a consequence of its defect: keyboard focus never left Difficulty, so nothing sends TalkBack back to it. In `bad-back-leaves` the example is gone and TalkBack is on the Back of the technique's screen |
| L4 VoiceOver iOS | Difficulty with its state, a double tap: VoiceOver reads the heading by itself, then the line and Close forward; a double tap on Close: VoiceOver reads Difficulty with its state |
| L4 VoiceOver web | Judged in `web_tests/vo/c11_vo_walks.js`, each phrase alone, VoiceOver's hints left out, the screen around the popover told apart by a list of its texts: on Difficulty, its name, role, and state ("collapsed"; none in `bad-no-state`); VoiceOver's own activation shows the popover, DOM focus is on Close (on Difficulty in `bad-tab-skips`), `aria-expanded` is true, and VoiceOver reads Close as a button (in `bad-tab-skips`, the change to expanded on Difficulty, and nothing of the popover), with nothing stale or of the screen; two moves, each judged alone, read one part each, in order: back from Close the line, then the heading as level 3, or on from Difficulty in `bad-tab-skips` the heading, then the line, with nothing stuck, reversed, or merged; every phrase but VoiceOver's hints is checked for a state word, and the opposite state (any state in `bad-no-state`) is wrong in every check; Escape pressed through the system closes it with focus on Difficulty, and VoiceOver announces the return to Difficulty, collapsed. One log record per transcript row, the verdict in it. The judges are tested on made-up phrases in the web spec. **Pending:** written, not yet recorded (section 7) |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/c11](../evidence/probes/c11/README.md), with the raw
output of each platform, and its table of what each widget gives.

- **Flutter has no popover.** A route (`PopupMenuButton`, `showDialog`)
  gets Back, the dismiss action, and a screen reader's move by itself,
  but is a menu or a modal dialog; a tooltip cannot hold a control. The
  anchors `MenuAnchor`, `RawMenuAnchor`, and `CupertinoMenuAnchor` are
  made for menus, and hold any widgets: they place the panel by the
  button, close it on Escape while keyboard focus is on the button or in
  the panel, close it on a tap outside, and put focus back on the button
  (`childFocusNode`). None gives the button an expanded state, closes on
  Back (FL-481), gives the panel the dismiss action, or moves VoiceOver;
  C14's probe found the same for their menus.
- **The popover is read next to its button** on every platform: an
  anchor's overlay is put in the semantics tree where the anchor is
  (FL-483), and on the web its elements after the other children of the
  button's parent, which is why the card puts Difficulty last. Whether
  before the button or after it depends on where the button is on the
  screen (FL-760). On the iOS simulator, VoiceOver's moves forward from
  the heading went to the line, Close, and then, in the two good
  examples, to Difficulty: the popover was read before its button; in
  the three bad ones VoiceOver stayed on Close, the last element, so the
  popover came after it (the VoiceOver transcript). The examples' screens
  differ only in the text above the card, which moves Difficulty up or
  down. The widget tests pin each side by putting Difficulty where they
  want it; the Android tree test keeps every reading stop and pins the
  side from Difficulty's place on the emulator, by FL-760's rule.
- **Keyboard order is by place on the screen.** A `RawMenuAnchor`
  popover with no focus scope of its own, shown over Difficulty, came
  before it in the Tab order: Tab from Difficulty went to the app bar's
  Back (seen in development, before the good example was given its
  `FocusScope`; FL-760). `MenuAnchor`'s panel is a focus scope of its
  own, which Tab does not enter (`bad-tab-skips`). Both good examples
  move focus into the popover with `autofocus` in a focus scope.
- **VoiceOver on iOS stays on the button** when an anchored popover
  opens, even with keyboard focus in it (probe, every fixture that is
  not a route; FL-184). The examples send a `FocusSemanticEvent` to the
  heading one frame after the popover opens, and to Difficulty one frame
  after it closes, unless a tap outside closed it (then VoiceOver is
  where the user touched). TalkBack follows keyboard focus (probe p02),
  so nothing is sent on Android; the web's screen readers follow DOM
  focus.
- **Headings**: `Semantics(header: true)` was no heading for TalkBack or
  VoiceOver in the probe (FL-003, FL-005); the examples use
  `headingLevel`.
- **The web differs on Tab.** The browser's Tab follows the page's
  order, in which the popover's elements come after Difficulty: in
  `bad-tab-skips` Tab from Difficulty goes to Close, where Flutter's own
  traversal does not, and Escape from there closes the popover but leaves
  DOM focus on nothing of the example. In the good examples Tab from
  Close goes out of the page and back to Close, and Shift+Tab from Close
  goes to Difficulty, as from an HTML popover.

**Not done yet.** VoiceOver on macOS in Chromium, pending (the web spec
and its judges are written, not yet recorded); VoiceOver's escape gesture on a device (read in the
source and checked in the widget tests, as in I08); TalkBack's own
Dismiss action; Android before 16, where the expanded state does not
reach TalkBack (FL-261); a real Android keyboard; Switch Access and
Switch Control; VoiceOver in WebKit; right-to-left placement.

## 8. What is handed on

- **C14 Menu and menu button**: the anchors' gaps measured here for
  popovers are the menus' too; C11 cites C14's probe for the menus and
  does not log them again.
- **C08 Modal dialog**: `RawMenuAnchor`'s sample's `scopesRoute` panel,
  which its documentation calls a dialog, had no dialog role on the web
  (probe p10, p11).
- **S11 Reading and traversal order**: FL-760, a node in an overlay
  ordered by its place on the screen.
- **V14 Focus indicators**: not checked here.
