# Spec: C16 Toolbar

Status: Draft 1 (2026-12-09), written with the build. Wave 7, dialogs and
overlays. Flutter pin: 3.47.5.

A toolbar is a row of a few controls that act on something nearby, such as
a note's Copy, Share and Print. Left to others:

| Left out | Owner |
| --- | --- |
| A screen's own app bar, its title and Back | [S06 Screen titles](S06-screen-titles.md), I05 |
| A menu bar and its menus | C14 Menu and menu button |
| Toggle buttons and a group of them in a toolbar | [C02 Toggle button](C02-toggle-button.md) |
| Names of icon buttons in general | [S01 Accessible names](S01-accessible-names.md), [S04 Functional images](S04-functional-images.md) |
| Keyboard reach and activation in general | [I01 Focusable controls](I01-focusable-controls.md), [I04 Keyboard actions](I04-keyboard-actions.md) |
| How large text affects bars | [V05 Text scaling](V05-text-scaling.md) |

## 1. Rule

Each control of a toolbar has a name and a role, and can be reached and
pressed from the keyboard and by a screen reader. On the web the toolbar
is one container with the toolbar role and a name, one Tab stop, and the
arrow keys move between its controls. On iOS a toolbar's image buttons
show their label in the large content viewer.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Applies | Limitation ([FL-025](../flutter-limitations.md#fl-025)) | Limitation ([FL-790](../flutter-limitations.md#fl-790), [FL-791](../flutter-limitations.md#fl-791)) |

The owner decided the statuses on 2026-12-09, after the probe (section 7):
"Yes, build c16 with web and iOS as limitations".

- **Android** has no toolbar role and no reference document for one: what
  is asked of a toolbar there is what is asked of its controls, a name, a
  role, and the keyboard, which an `AppBar`'s `actions` of `IconButton`s
  named by their `tooltip` give. The app's default shortcuts on Android
  map the arrow keys to `DirectionalFocusIntent`, so they move between the
  buttons too. TalkBack showed no gap (section 7).
- **iOS**: the reference (R5) asks for the large content viewer on a
  toolbar's image buttons, and Flutter has none
  ([FL-025](../flutter-limitations.md#fl-025)), with no workaround. Names,
  roles and the keyboard are met.
- **Web**: Flutter has no toolbar role
  ([FL-790](../flutter-limitations.md#fl-790)), and no parameter makes a
  toolbar one Tab stop ([FL-791](../flutter-limitations.md#fl-791)); there
  is no workaround for either. In an `AppBar` the arrow keys do nothing,
  since the web's default shortcuts map them to scrolling; `good-widgets`
  maps them to `DirectionalFocusIntent` with `Shortcuts`, a custom
  solution. At the ends of an `AppBar`'s actions they leave the toolbar
  ([FL-792](../flutter-limitations.md#fl-792)); `good-widgets` keeps them
  in its group with a `FocusScope`'s documented edge behaviours.

Keyboard: a hardware keyboard on Android and iOS, the browser's on the
web. Screen readers: TalkBack, VoiceOver on iOS, VoiceOver on macOS in
Chromium ([transcript](../evidence/C16/voiceover-web.md)).

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | Each control is a button with a name; on the web the toolbar is a container with a role and a name. `bad-unnamed`'s Print has no name |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) | Every control can be reached and pressed from the keyboard. `bad-no-keyboard`'s cannot |

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The toolbar is a container with the toolbar role, of three or more controls | [APG: Toolbar](https://www.w3.org/WAI/ARIA/apg/patterns/toolbar/) (role `toolbar`), [MDN: toolbar role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/toolbar_role) ("to group 3 or more controls") |
| R2 | The toolbar has a name: `aria-labelledby` a visible label, or `aria-label`; needed when there is more than one | APG: Toolbar (roles, states and properties), MDN: toolbar role |
| R3 | Each control has a name and a role; a toolbar's image buttons have a meaningful label | [iOS SwiftUI: Toolbars](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Toolbars.md) (`Label` or `.accessibilityLabel`), APG: Toolbar example (each control's name and role) |
| R4 | The toolbar is one Tab stop; Left and Right move between its controls (wrapping optional), Home and End optional; Tab leaves it | APG: Toolbar (keyboard interaction), MDN: toolbar role (roving tabindex) |
| R5 | A toolbar's image buttons show their label in the large content viewer | iOS SwiftUI: Toolbars (`Label`, or `.accessibilityShowsLargeContentViewer` with `.accessibilityLabel`) |

Neither Android reference repository has a toolbar document (checked on
2026-12-09: the Compose and View repositories' `doc` folders have no
toolbar or app bar page).

Flutter references for the mechanisms used:

- [`AppBar`](https://api.flutter.dev/flutter/material/AppBar-class.html) (`actions`, `primary`, `automaticallyImplyLeading`, `excludeHeaderSemantics`), [`IconButton.tooltip`](https://api.flutter.dev/flutter/material/IconButton/tooltip.html)
- [`DirectionalFocusIntent`](https://api.flutter.dev/flutter/widgets/DirectionalFocusIntent-class.html) with [`Shortcuts`](https://api.flutter.dev/flutter/widgets/Shortcuts-class.html), [`FocusTraversalGroup`](https://api.flutter.dev/flutter/widgets/FocusTraversalGroup-class.html), `Semantics(container:, explicitChildNodes:, label:)`
- [`SemanticsRole`](https://api.flutter.dev/flutter/dart-ui/SemanticsRole.html), which has no toolbar value (FL-790)

Radix comparison bar: Radix's Toolbar primitive (`role="toolbar"`, roving
focus, `aria-orientation`).

## 5. Examples

Every example is the same note, "Shopping list": a toolbar of three icon
buttons, Copy, Share and Print; the note's text ("Eggs, bread, apples.");
a line that lists the buttons pressed ("Pressed: none"), so that a test
can tell which button a key or a tap reached; and a button, Save, that
stands for the rest of the screen after the toolbar. The examples differ
in how the toolbar is built.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | An `AppBar` whose actions are named icon buttons | `AppBar(primary: false, automaticallyImplyLeading: false, excludeHeaderSemantics: true, title: Text('Note actions'), actions:)` with three `IconButton`s named by `tooltip`. The title is the toolbar's visible label, kept from being a heading and from naming the screen | R3 (R1, R2, R4 web: limitation; R5: limitation) |
| `good-widgets` | Widgets layer | A named group of icon buttons, with the arrow keys | `Semantics(container: true, explicitChildNodes: true, label: 'Note actions')` round a `Shortcuts` that maps Left and Right to `DirectionalFocusIntent`, round a `FocusScope` whose node has `directionalTraversalEdgeBehavior: stop` and `traversalEdgeBehavior: parentScope`, round a `FocusTraversalGroup` of the same three `IconButton`s | R2 (as a group), R3, R4 (arrow keys, kept in the group) |

### Custom solutions

**Custom solution: not vetted by a real-world example.** `good-widgets` is
a custom solution. It is tested here in isolation, with screen-reader
transcripts, but has not been built into a real app and tested in a user
journey. Do not treat it as a vetted technique.

The table is this technique's part of the register of custom solutions,
[custom-solutions.md](../custom-solutions.md).

| Example | What is hand-built | Flutter widget for the pattern | Gap it fills | Source in the spec | Verdict |
| --- | --- | --- | --- | --- | --- |
| `good-material` | Nothing: an `AppBar` with `primary: false`, `automaticallyImplyLeading: false` and `excludeHeaderSemantics: true`, its title the toolbar's visible label and its `actions` three `IconButton`s named by their `tooltip` | `AppBar` | none filled: the toolbar role ([FL-790](../flutter-limitations.md#fl-790)), one Tab stop and the arrow keys on the web ([FL-791](../flutter-limitations.md#fl-791)), and the large content viewer on iOS ([FL-025](../flutter-limitations.md#fl-025)) are left as limitations | R1, R2, R3, R5: iOS: Toolbars, APG Toolbar, MDN toolbar role, Flutter's AppBar and IconButton documentation, 4.1.2, 2.1.1 | not custom |
| `good-widgets` | A group of three `IconButton`s put together by hand: `Semantics(container: true, explicitChildNodes: true, label:)` for the group and its name, a `FocusScope` whose node stops the arrow keys at the ends and lets Tab leave (`directionalTraversalEdgeBehavior: stop`, `traversalEdgeBehavior: parentScope`), a `FocusTraversalGroup`, and `Shortcuts` that map the Left and Right arrow keys to `DirectionalFocusIntent` | None: Flutter has no toolbar widget for the body of a screen; `AppBar` is a screen's bar | The toolbar's name on the web, as a group ([FL-790](../flutter-limitations.md#fl-790)); the arrow keys on the web, which scroll by default ([FL-791](../flutter-limitations.md#fl-791)), and the arrow keys leaving at the ends ([FL-792](../flutter-limitations.md#fl-792)); the role and one Tab stop are not filled | R1, R2, R3, R4: APG Toolbar, MDN toolbar role, Flutter's DirectionalFocusIntent and FocusTraversalGroup documentation, 4.1.2, 2.1.1 | custom |

Why `good-material` is not custom: `AppBar` is Flutter's toolbar widget
(its `toolbarHeight`, `NavigationToolbar`), and every part is one of its
documented parameters; nothing is added to it. Why `good-widgets` is: the
group, its name and its keys are assembled from `Semantics`,
`FocusTraversalGroup` and `Shortcuts`, the machinery the register counts
as hand-built, even though each is used as documented.

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-unnamed` | `good-material` with no `tooltip` on Print. Print has no name: a screen reader says only "button" | R3 | 4.1.2 |
| `bad-no-keyboard` | The three icons drawn with `GestureDetector`, each given `Semantics(button: true, label:)`. A screen reader finds them, and a tap presses them, but nothing takes keyboard focus: Tab goes from Back to Save, past the toolbar, and no key presses a button | R4 | 2.1.1 |

Not built, and why:

- **A Cupertino toolbar.** Cupertino has no toolbar widget for the body of
  a screen; its bars are `CupertinoNavigationBar`, a screen's navigation
  bar (S06), and `CupertinoTabBar`, tabs. An icon `CupertinoButton` has
  no name parameter, so a Cupertino toolbar would be names added by hand
  to a hand-built row: `good-widgets` with other buttons, and nothing new
  to measure.
- **A bad example without the arrow keys.** On Android and iOS the arrow
  keys move by default, so a toolbar without them has no defect there; on
  the web `good-material` already has none, a limitation, not a defect of
  the example (FL-791).
- **A bad example with no toolbar name.** `bad-no-keyboard` has none, and
  on Android and iOS no reference asks for one; on the web the name is a
  group's, and the toolbar's own name cannot be given (FL-790). Not built
  as a defect of its own.
- **A single Tab stop.** It would be a roving focus switched by hand on
  each button, a mechanism Flutter does not have (FL-791); not built
  (framework widget first).

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Guidelines in light and dark and 200% text at 320 by 640 for the good examples; each button a button, pressed by a tap and by the semantics tap; the good examples' buttons named by their tooltip; `good-material`'s title plain text, no heading, naming no route; `good-widgets`' group one node named "Note actions", no role, with the three buttons as its own children; `bad-unnamed`'s Print a button with no label, tooltip, value or hint; Tab reaches Copy, Share, Print, Save; the arrow keys move between the buttons and Enter and Space press them; Left from Copy leaves `good-material`'s toolbar (FL-792), and in `good-widgets` the arrow keys stop at both ends while Tab and Shift+Tab leave; `bad-no-keyboard` never takes focus. Run as Android and as iOS |
| L3 web | Each button's role and name (`bad-unnamed`'s Print with none) and a click on each; no element with the toolbar role in any example (FL-790); `good-widgets`' group named "Note actions" holding the three buttons; `good-material`'s title a text before the buttons, naming nothing; Tab stops on each button (FL-791); Enter and Space; the arrow keys in `good-widgets`, stopping at both ends, with Tab and Shift+Tab leaving it (FL-792); no arrow keys in the `AppBar` examples (FL-791); `bad-no-keyboard`'s Tab past the toolbar, no tabindex on its buttons; and the VoiceOver judge on made-up phrases |
| L3 Android | Each button's class, name and click; the toolbar's name a node before Copy, no button and no heading; Tab through the buttons; the arrow keys and Enter and Space; Left from Copy leaving `good-material`'s toolbar; in `good-widgets` the arrow keys stopping at both ends, and Tab and Shift+Tab leaving; `bad-no-keyboard` never taking focus, with a click as the positive control |
| L3 iOS | Each button's type and label (`bad-unnamed`'s Print empty) and a tap; the toolbar's name an element in the named examples; Tab and the arrow keys, and in `good-widgets` the arrow keys stopping at both ends and Tab and Shift+Tab leaving, each stop named by what Space presses; `bad-no-keyboard`'s Tab past the toolbar, with a tap as the positive control |
| L4 TalkBack | The toolbar's name alone, each named `IconButton` as "<name>. Button" and each of `bad-no-keyboard`'s as "<name> / Button", whole utterances; `bad-unnamed`'s Print as "Button" alone |
| L4 VoiceOver iOS | On Copy, three moves forward (Share, Print, then the note's text) and one back from Copy (the toolbar's name, or the note's title in `bad-no-keyboard`); no utterance says "toolbar" |
| L4 VoiceOver web | Where the walk starts (Copy, or Save in `bad-no-keyboard`), the moves through the buttons and past them, and the move back from Copy, each move judged alone (`web_tests/vo/c16_vo_walks.js`) |

The large content viewer (R5) is not asserted: Flutter has nothing to
reach it (FL-025), and XCUITest's tests here make no long press at an
accessibility text size.

## 7. What the build found (Flutter 3.47.5)

### The probe

Before building, a probe (`docs/evidence/probes/c16/`) looked at three
fixtures in Chromium: an `AppBar` with three `IconButton` actions; a
`Semantics(container: true, label:)` round a `FocusTraversalGroup` of the
same buttons; and the same with `Shortcuts` mapping Left and Right to
`DirectionalFocusIntent`. The `AppBar` had no container element and no
name for its actions; the labelled container was `role="group"` with its
name; Tab stopped on every button in all three; the arrow keys did
nothing to focus in the first two, and moved between the buttons in the
third. With the SDK read (`SemanticsRole` has no toolbar value;
`WidgetsApp`'s web shortcuts map the arrows to `ScrollIntent`), the web
was a limitation with no workaround for the role and the single stop, and
iOS one for the large content viewer (FL-025). The work stopped there and
the owner decided the statuses (section 2).

### The role and the name

Web, Chromium (`web_tests/c16_toolbar.spec.js`): no element of any
example has the toolbar role (FL-790). `good-widgets` is
`group "Note actions"` holding Copy, Share and Print. In `good-material`
and `bad-unnamed` the `AppBar`'s title is a text before the buttons and
names nothing, and no named group holds them. Each button is
`button "<name>"`, its tooltip as its text; `bad-unnamed`'s Print is
`button ""`.

Android (`C16ToolbarTest`): each button is a `Button` named by its
tooltip, and a click presses it; the toolbar's name, where there is one,
is a node before Copy that is no button and no heading.

iOS (`C16ToolbarUITests`): each button is a button with its label, and
`bad-unnamed`'s Print has an empty one; the toolbar's name is an element
in the three examples that have one.

### The keyboard

Tab stopped on every button on every platform, then on Save: a toolbar
is never one stop (FL-791). The arrow keys moved between the buttons on
Android and iOS by default, in every example with focusable buttons, and
Enter and Space pressed them. On the web they did nothing to focus in the
`AppBar` examples, and moved in `good-widgets`, through its `Shortcuts`.

At the ends of an `AppBar`'s actions the keys go to the nearest control
in the screen's focus scope (FL-792): Left from Copy in `good-material`
went to Save in the widget test and on the Android emulator, at its own
size and at CI's 320 by 640, density 160.

`good-widgets` was first built with a `FocusTraversalGroup` alone, and
Left from Copy left it for Back in the widget test and on the web, and
stayed on Copy on the emulator. Codex's round 1 review pointed to
`FocusScopeNode`'s `directionalTraversalEdgeBehavior`, which the first
FL-792 had missed. With a `FocusScope` round the group, its node made
with `directionalTraversalEdgeBehavior: stop` and `traversalEdgeBehavior:
parentScope`, the arrow keys stop on Copy and on Print, and Tab from
Print goes to Save and Shift+Tab from Save goes Print, Share, Copy, Back,
in the widget tests (as Android and as iOS), on the web, on the Android
emulator and in the iOS simulator. FL-792 was narrowed to the `AppBar`
and to groups with no scope of their own.

`bad-no-keyboard`: no button took focus on any platform; Tab went from
Back to Save, and a tap or click still pressed the buttons.

### The screen readers

TalkBack (`docs/evidence/C16/talkback-android.md`, whole utterances):
the toolbar's name alone, "Note actions", with no role; an `IconButton`
named by its tooltip as one utterance, "Copy. Button"; `bad-unnamed`'s
Print as "Button" alone; `bad-no-keyboard`'s buttons, named by
`Semantics(label:)`, as two, "Copy", "Button". The expectations were
first written as "Copy / Button" for every button, and the first run
showed the tooltip's form; they were changed to what TalkBack said.
Android applies: TalkBack showed no gap.

VoiceOver on iOS (`docs/evidence/C16/voiceover-ios.md`): "Copy Button",
then "Share Button", "Print Button" ("Button" in `bad-unnamed`), then the
note's text; back from Copy, "Note actions", or the note's title,
"Shopping list", in `bad-no-keyboard`. No utterance said "toolbar".

VoiceOver on the web: `web_tests/vo/c16_toolbar_vo.spec.js`, its judge
unit-tested in the web spec; recorded in
`docs/evidence/C16/voiceover-web.md` (the second recording: the first
showed the judge's expected forms were not VoiceOver's, and the judge
was moved to the measured ones).

## 8. What is handed on

- The web VoiceOver recording, which the principal makes:
  `python3 tool/voiceover_web.py C16`.
- The single Tab stop and the toolbar role on the web wait for Flutter
  (FL-790, FL-791); the arrow keys leaving an `AppBar`'s actions at their
  ends for a parameter of `AppBar` that scopes them (FL-792).
- The large content viewer on iOS waits for Flutter (FL-025).
