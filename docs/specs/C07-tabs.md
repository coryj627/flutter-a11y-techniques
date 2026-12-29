# Spec: C07 Tabs

Status: Draft 2 (2026-12-24), after the first review. Wave 8, navigation
and complex components. Flutter pin: 3.47.5.

Tabs are a row of labels, one of them open, each of which shows a panel of
its own in the same place on the screen. Left to others:

| Left out | Owner |
| --- | --- |
| A row of segments that only sets a value | [F17 Segmented control](F17-segmented-control.md) |
| An app's main destinations: `NavigationBar`, `NavigationRail`, a drawer. `NavigationBar`'s roles and keyboard were measured here beside `TabBar`'s, since they share the limitations FL-850 and FL-852; no example here uses it | [I15 Navigation structure](I15-navigation-structure.md) |
| Sections that open and close in place | [C05 Accordion](C05-accordion.md), [C06 Disclosure](C06-disclosure.md) |
| A row of actions | [C16 Toolbar](C16-toolbar.md) |
| Pages turned one at a time, and `TabPageSelector`'s dots | C17 |
| Icon-only controls with no name | [F17 Segmented control](F17-segmented-control.md) (`bad-icons-unnamed`) |

`CupertinoTabBar` is here, as a bad example, although an app often uses it
for its destinations.

## 1. Rule

Each tab has a name, a role that says it is a tab, and its open state. The
tabs are one named group. The open panel is named by its tab, its heading
and texts keep their structure, and the panels that are not open are out of
reach. The keyboard reaches the tabs, moves between them, and goes on into
the panel.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation ([FL-850](../flutter-limitations.md#fl-850)) | Limitation ([FL-850](../flutter-limitations.md#fl-850), [FL-320](../flutter-limitations.md#fl-320)) | Limitation ([FL-851](../flutter-limitations.md#fl-851), [FL-852](../flutter-limitations.md#fl-852), [FL-853](../flutter-limitations.md#fl-853)) |

The statuses follow the owner's standing rule: a requirement that no
documented parameter meets makes the platform a limitation. The owner
confirmed all three on 2026-12-24.

The reasons:

- **Android and iOS**: a `TabBar`'s tab has no role, the bar is no list or
  tab bar, and the panel has no role (R1, R4, R6;
  [FL-850](../flutter-limitations.md#fl-850)). The names, the open state
  and the panel's structure are given.
- **iOS** also: the name of the group round the tabs is read as an item of
  its own, not with the tabs (R5, which the SwiftUI document asks for;
  [FL-320](../flutter-limitations.md#fl-320), for which
  [S09](S09-content-grouping.md) is a limitation too). On Android R5 is not
  counted: its sources are web and iOS documents.
- **Web**: the roles are given (`tablist`, `tab`, `tabpanel`,
  `aria-selected`), but the tab list has no name (R5;
  [FL-851](../flutter-limitations.md#fl-851)), every tab is a Tab stop and
  the arrow keys, Home and End do nothing (R8;
  [FL-852](../flutter-limitations.md#fl-852)), and nothing ties the panel
  to its tab: no `aria-controls` and no `aria-labelledby` (R6;
  [FL-853](../flutter-limitations.md#fl-853)).

Not the reasons, but the good examples meet these limitations too, and the
app's status names them after the reasons:

- **Android and iOS**: each tab is a Tab stop of its own
  ([FL-852](../flutter-limitations.md#fl-852)); APG's keyboard model is a
  web document, so R8 is not counted there. A panel takes its tab's name
  only when the app gives it, as the good examples do
  ([FL-853](../flutter-limitations.md#fl-853)).
- **Android**: a group's name and a panel's are items of their own
  ([FL-320](../flutter-limitations.md#fl-320)).
- **iOS**: one stop with no speech where the bar scrolls, in the simulator
  ([FL-855](../flutter-limitations.md#fl-855)).

[FL-854](../flutter-limitations.md#fl-854) is in no status: only
`bad-cupertino-tab-bar` uses that widget, and Tab reaches a `TabBar`.

The list role was tried for R4 in one shape, and is not used. With
`role: SemanticsRole.list` on the container round the label and the bar,
Android gives it the class of a list, and TalkBack says "Project Fern /
List" on the container itself, but on the tabs what it says without the
role: "selected. / Overview Tab 1 of 3", no "In list", in a fixed bar, a
scrolling one that fits and one wider than the screen. A container with the
same role and three children, text buttons, is heard: "Overview / Button. In
list Project Fern". The one round the bar has a single child, since the
label is merged into it, and TalkBack's published source does not enter a
list with no collection information and one child or fewer (FL-850). So R4 is
not met in this shape. A container with a second child, the label as a node
of its own, was not tried, and is not proposed: its items would be the label
and the bar, a list of two, and not the tabs. The statuses do not rest on
it. On iOS nothing changes (probe, second round:
`docs/evidence/probes/c07/android-list-talkback.md`, `ios-list.txt`).

Keyboard: a hardware keyboard on Android and iOS, the browser's on the
web. Screen readers: TalkBack, VoiceOver on iOS, VoiceOver on macOS in
Chromium.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | Each tab is a user interface component: its name, role and open state can be programmatically determined. In `bad-no-selected-state` nothing gives the state |
| [1.3.1 Info and Relationships](https://www.w3.org/TR/WCAG22/#info-and-relationships) | The panel's heading and texts are shown as separate things, and must be so in the tree. `bad-panel-merged` makes one item of them |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) | Opening a panel must be possible from the keyboard. In `bad-cupertino-tab-bar` Flutter's Tab key never reaches the tabs |

The inventory maps 4.1.2 and 1.3.1; 2.1.1 was added for
`bad-cupertino-tab-bar`.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | Each tab has the tab role | [Android Compose: Tab Rows](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/TabRows.md) (every tab announces the "Tab" role), [APG Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) and [MDN tab role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/tab_role) (`role="tab"`) |
| R2 | The open tab is exposed as selected, the others as not | [iOS SwiftUI: Tabs](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Tabs.md) (VoiceOver users must hear the selected state), APG Tabs (`aria-selected`) |
| R3 | Every tab has a name; a badge's count is read with its tab, in words | iOS SwiftUI: Tabs (the count as the accessibility value), Compose Tab Rows, 4.1.2 |
| R4 | The tabs are one group | Compose Tab Rows (list semantics), APG Tabs and [MDN tablist role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/tablist_role) (`role="tablist"`), iOS SwiftUI: Tabs (`isTabBar`) |
| R5 | The group has a name | APG Tabs (`aria-labelledby` where a label is visible, else `aria-label`), iOS SwiftUI: Tabs (a unique `accessibilityLabel`) |
| R6 | The panel has the tab panel role, is named by its tab, and is tied to it | APG Tabs and [MDN tabpanel role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/tabpanel_role) (`aria-labelledby`, `aria-controls`), Compose Tab Rows (the relationship to the tab pane) |
| R7 | Only the open panel can be reached; opening one leaves focus on its tab | APG Tabs |
| R8 | One Tab stop, on the open tab; the arrow keys move between the tabs and go round; Home and End are optional; Space and Enter open; Tab goes on to the panel | APG Tabs (keyboard interaction) |
| R9 | The panel's headings and texts keep their own structure | 1.3.1 |

Flutter references for the mechanisms used:

- [`TabBar`](https://api.flutter.dev/flutter/material/TabBar-class.html) (`isScrollable`, `tabAlignment`, `labelPadding`), [`Tab`](https://api.flutter.dev/flutter/material/Tab-class.html) (`text`, `icon`), [`TabBarView`](https://api.flutter.dev/flutter/material/TabBarView-class.html), [`TabController`](https://api.flutter.dev/flutter/material/TabController-class.html)
- [`Semantics.explicitChildNodes`](https://api.flutter.dev/flutter/widgets/Semantics/explicitChildNodes.html) with `label`, for the panel's name; [`Semantics.container`](https://api.flutter.dev/flutter/widgets/Semantics/container.html), for the group named by its visible label
- [`Icon.semanticLabel`](https://api.flutter.dev/flutter/widgets/Icon/semanticLabel.html), for an icon tab's name
- [`CupertinoTabBar`](https://api.flutter.dev/flutter/cupertino/CupertinoTabBar-class.html)

Radix comparison bar: Radix's Tabs (`tablist`, `tab` with `aria-controls`,
`tabpanel` with `aria-labelledby`, roving focus with the arrow keys, Home
and End).

## 5. Examples

Every example is a made-up garden project, "Fern". Tabs show a panel each
of a heading, two texts and a button. A line under them says which panel is
open ("Showing: Overview") and another counts the button's presses, so that
people and tests can see what a tap or a key did.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-material` | Material | Three text tabs, each panel named by its tab and keeping its structure | `TabBar(isScrollable: true)` and `TabBarView`; each page in `Semantics(label:, explicitChildNodes: true)`; the visible label and the bar in `Semantics(container: true)` | R2, R3, R7, R9; the panel's name of R6; R1 and R4 on the web (else limitation: FL-850 to FL-853) |
| `good-scrollable-icons` | Material | Five icon tabs in a bar wider than a phone, one with a badge | As above, each `Tab(icon:)` named by `Icon(semanticLabel:)`; the badge's drawn count left out and given in words in the name, "Messages, 3 new" | As `good-material`, and R3 for icons and a count |

No example is a custom solution: each is Flutter's widget through its
documented parameters
([custom-solutions.md](../custom-solutions.md#c07-tabs)).

`isScrollable: true` in `good-material` is for large text: a fixed
`TabBar` gives each tab a third of the width, and at 200% text on a 320 by
640 screen that cuts the longer names off (probe `more.txt`, r03: the web
build gives "Overview" 64 of the 114 pixels it needs).

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-no-selected-state` | `TextButton`s used as tabs: nothing says which panel is open; the line under the open one is only drawn. On the web a text button has no tab role either, which cannot be separated here; off the web a `TabBar`'s tab has none too | R2 | 4.1.2 |
| `bad-panel-merged` | A page put straight into `TabBarView`: the panel's heading and texts are one item, one long heading on Android and iOS, the panel's own name with no heading on the web. Nothing gives the panel its tab's name either; both come from putting the page straight into the `TabBarView` | R9; the panel's name of R6 | 1.3.1 |
| `bad-cupertino-tab-bar` | `CupertinoTabBar`: Flutter's Tab key never reaches the tabs ([FL-854](../flutter-limitations.md#fl-854)). The widget also loses a screen reader's place when a tab is opened, on every platform. On the web its tabs are also buttons with `aria-current`, in no tab list, and the panel is no tab panel. Neither can be separated here: Cupertino has no tab panel, and a `TabBarView` would put Material's into a Cupertino example | R8; R1, R4 and R6 on the web | 2.1.1 |

Not built, and why:

- **Icon tabs with no name.** `bad-icons-unnamed` of
  [F17](F17-segmented-control.md) shows an unnamed icon.
- **`Semantics(button: true)` in a tab.** It makes the tab a button on
  Android and iOS, not a tab: the wrong role, by hand. Measured once
  (FL-850), not built.
- **A tab list, role or arrow keys put together by hand.** Framework widget
  first: the gaps are recorded as limitations.
- **`aria-controls`.** Neither `TabBar` nor `TabBarView` sets it, and
  neither has a parameter for it (FL-853). An app could put
  `Semantics(controlsNodes:)` inside a tab, but it works only when set in
  the update that builds the panel ([FL-266](../flutter-limitations.md#fl-266)),
  a workaround C05 classes as a custom solution. Not built and not
  measured on a tab.

## 6. Assertions by layer

A `Semantics(identifier:)` inside a `Tab` or round a panel's content is a
node of its own: inside a tab it turns the name round ("Tab 1 of 3", then
"Overview"), and round a page's content it parts the content from the
panel (probe `more.txt`, r01 with r02 as the control; FL-007 is the same
thing in a button). So no tab of a `TabBar` or `CupertinoTabBar` and no
panel has an identifier: every layer finds them by role or name. The text
buttons, the panel's button and the two lines have one.

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Guidelines in light and dark, and 200% text at 320 by 640, for the good examples, with no tab's text cut; a tap and the semantics tap open each panel, one panel at a time; each tab's label ("Overview", "Tab 1 of 3"), tab role, selected state, no button flag (FL-850), no controlled node; the unnamed tab bar in the group named "Project Fern" (FL-851); the panel's role, name, and its heading, texts and button apart; the defects of the three bad examples; the keyboard: a Tab stop per tab, arrow keys that move and open nothing, Right on the last tab staying there, Left on the first staying there at a phone's width and going to Back in a window 800 wide (FL-792), Home and End doing nothing (FL-852), Space and Enter opening with focus left on the tab, Tab going on to the panel; `bad-cupertino-tab-bar` with no tab a stop (FL-854). Run as Android and as iOS |
| L3 web | The unnamed `tablist` in `group "Project Fern"`, one unnamed group between the two, and its tabs; `aria-selected` true and false, no `aria-controls`; `bad-no-selected-state`'s buttons with no state and no tab role; `bad-cupertino-tab-bar`'s buttons with `aria-current`, their place as `aria-description`, and no tab, tab list or tab panel; the opened item's element replaced there and kept in a `TabBar` (FL-854); one `tabpanel`, named, with its parts apart, no `aria-labelledby` and no `tabindex`; `bad-panel-merged`'s panel named by all its text, with no heading; clicks; the keyboard as in L1, the arrow keys doing nothing; and the VoiceOver judge, on made-up phrases and on the recording |
| L3 Android | Each tab's name, place and selected state, no role description and the class of a node with no role, no list round it, and no role on the bar or its scroll view (FL-850, FL-854); `bad-no-selected-state`'s `Button`s, none selected; the group; the panel named, with no role, its parts apart and its heading a heading; `bad-panel-merged`'s one heading; clicks; the keyboard as in L1, both ends of the bar at a phone's width; the whole round of Tab in `bad-cupertino-tab-bar` |
| L3 iOS | Each tab's label and selected state, neither a button nor a tab to XCUITest, no tab bar (FL-850, FL-854); `bad-no-selected-state`'s buttons, none selected; the label and the panel's parts, each once; `bad-panel-merged`'s one element; taps; the keyboard, both ends of the bar included, each stop named by what Space opens there |
| L4 TalkBack | The group, the first three tabs, the panel, its heading and first text, and the second tab opened with TalkBack's focus on it, then the line "Showing:", which must name it, whole utterances, and where that focus then is: on the tab, or on Back in `bad-cupertino-tab-bar` (FL-854) |
| L4 VoiceOver iOS | The open tab, the move back, each tab and the panel's parts, each utterance whole; then the second tab opened by XCUITest's double tap: that nothing new is said, the "Showing:" line, and one move forward and one back, which show the cursor is still on the tab, then the moves on into the panel just opened, and from the last tab straight into its panel; in `bad-cupertino-tab-bar` "Back Button" and nothing else (FL-854) |
| L4 VoiceOver web | The open tab given focus, the move back to the group, each tab in turn, the last tab opened with VO-Space after VoiceOver's hint on it (with the "Showing:" line and a judged move back as proof that the capture was live), then the open tab, the panel and its parts, each phrase judged whole (`web_tests/vo/c07_vo_walks.js`; the walk run with stand-ins, and the recording judged again, in `tool/test_voiceover_web_c07.py`); in `bad-cupertino-tab-bar`, whose tabs take no focus, the panel's button before them, then the tabs and the change |

What the web VoiceOver judge requires: what the recording heard, and
nothing else. The group's name is always required. No requirement asks that
a change be announced; what a change says is judged as recorded.

| Row | Required |
| --- | --- |
| start | `TabBar`: "Overview selected tab, 1 of 3 Project Fern group"; `bad-no-selected-state`: "Overview button Project Fern group"; `bad-cupertino-tab-bar`: "Follow Fern button Overview group" |
| back | "Project Fern group" (the list has no name, FL-851, and is no stop) |
| tabs | Each tab, whole, in order: "Activity tab, 2 of 3", the open one "selected"; buttons in `bad-no-selected-state`, with no state; in `bad-cupertino-tab-bar` first "end of Overview group", then "Overview Tab 1 of 3 current item button" |
| change | `TabBar`: "selected"; `bad-no-selected-state`: nothing, which counts only after VoiceOver's hint or an empty read; `bad-cupertino-tab-bar`: "no action available button". Then the line "Showing: Files", and on the move after the tab before, not open; in `bad-cupertino-tab-bar` the page's title, "heading level 1 CupertinoTabBar and the keyboard" |
| panel | The last tab, open; "end of Project Fern group"; "Files tab panel"; "heading level 3 Shared files"; "Garden plan, 2 pages." In `bad-panel-merged`, after the group's end, one panel named by all three texts |

VoiceOver's own hints may come in any row. Each is taken out whole,
whatever role it names, and one that names a role the example has no stop
of ("You are currently on a selectable list item.") is wrong; before the
first words of the walk it may be of where VoiceOver was, and is not judged.

Wrong, and final, whatever else is heard or missed: a phrase that is none
of a row's forms, said in its capture or after it, up to the next action; a
hint that names another role; a move at which nothing was said, except the
move after the change; a change at which nothing was said where something
must be, once the tab has opened and the move after it was heard; the line
naming a tab the walk was not on; "selected" with nothing opened. Nothing
said after a capture has ended weakens a wrong verdict on it, a
notification included. Incomplete, to be recorded again: a row that heard
only VoiceOver's hint, but for the silent change; a move after the change
that says nothing, since it is there to show that the capture was live;
nothing said and nothing opened; and a silent change with neither
VoiceOver's hint nor an empty read before it, since the tab's words said
again could not be told from silence. In `bad-no-selected-state` a change
at which only VoiceOver's hint is heard counts as silent, on the same
conditions, so words said only at the change, and lost before the hint,
would not be noticed. VoiceOver is listened to all through the walk
(`web_tests/vo/listener.js`), a row for two or three seconds from its
command's end.

## 7. What the build found (Flutter 3.47.5)

### The probe

Before the examples were settled, a probe (`docs/evidence/probes/c07/`, its
README lists the eighteen fixtures) put `TabBar`, `NavigationBar`,
`CupertinoTabBar` and text buttons on pages of their own and read them in
widget tests (as Android and as iOS), in Chromium, on the Android emulator
and in the iOS simulator, with native tabs or a plain HTML version of
APG's pattern beside them. It found FL-850 to FL-854 below. A good example
exists on every platform, and on each at least one requirement is not met,
so all three platforms are limitations, as the owner confirmed on
2026-12-24.

### The tabs, the list and the panel

The name and the open state of a `TabBar`'s tab are right on every
platform, and on Android and iOS its place, "Tab 1 of 3", is in the name;
on the web the name has no place in it. The role is there on the web only: on Android and iOS the
tab is neither a tab nor a button, and nothing is a tab bar (FL-850), where
a `NavigationBar`'s destination is a button. On the web the tab list has no
name, whatever is put round the bar (FL-851), so the examples name the
group that holds it, which is what VoiceOver says there: "Project Fern
group". A panel has no name of its own, and a page that does
not scroll is merged into the panel's node (FL-853);
`Semantics(label:, explicitChildNodes: true)` round the page mends both, on
every platform. Off the web that name is an item of its own, read before
the panel's content (FL-320).

A fixed `TabBar` cuts its tabs' longer names off at 200% text on a 320 by
640 screen: in the web build "Overview" has 64 of the 114 pixels it needs
and "Activity" 64 of 92, and with `isScrollable: true` each has its whole
width (probe `more.txt`, r03 and r04). So `good-material` is
`isScrollable: true`.

### The badge's count: in the name, not the value

R3 asks that the count is read with the tab. The iOS document's sample
does that with the accessibility value; `good-scrollable-icons` does it
through the name, which is not the sample's way. The probe measured both
(p08 the name, p09 and p17 the value):

| | In the name, "Messages, 3 new" | As `Semantics(value: '3 new')` |
| --- | --- | --- |
| iOS, VoiceOver | "Messages, 3 new Tab 2 of 3" | "Messages Tab 2 of 3 3 new": read in full, after the place |
| Android, tree | "Messages, 3 new", then "Tab 2 of 3" | "3 new, Messages", then "Tab 2 of 3": Flutter puts the value before the name |
| Android, TalkBack | "Messages, 3 new Tab 2 of 3" | Not heard; the probe looked for the wrong name |
| Web, tree (Chromium) | `aria-label="Messages, 3 new"` | `aria-label="Messages 3 new"`: joined to the end of the name, and no value of its own |

The value form is not wrong, and on iOS nothing of it is lost. The name is
used because it is one form that reads in a natural order on every
platform.

### The keyboard

As the probe found, at every layer run: each tab is a Tab stop; on Android
and iOS the arrow keys move focus and open nothing, on the web they do
nothing; Home and End do nothing anywhere; Space and Enter
open the tab with focus, and focus stays on it (FL-852). The same holds for
a `NavigationBar`. Flutter's Tab key never reaches a `CupertinoTabBar`'s
tab (FL-854).

At the ends of the bar the arrow keys do not go round. On a phone Right on
the last tab and Left on the first stay there, driven in the widget tests,
on the emulator and in the simulator. What Left does depends on what lies
further left ([FL-792](../flutter-limitations.md#fl-792)): in a window 800
wide the example is centred, and Left on the first tab goes to the screen's
Back button (widget tests). For a `NavigationBar`, Right on the last
destination was also driven on the emulator and in the simulator (p10,
`android-tree.txt` and `ios.txt`), and Left on the first in widget tests
alone (probe `more.txt`); both stay.

### The screen readers

VoiceOver on iOS (`docs/evidence/C07/voiceover-ios.md`): "selected
Overview Tab 1 of 3", "Activity Tab 2 of 3", with no role; a native
`UITabBar` in the same app says "Tab Bar" before the first tab reached and
nothing else more (probe `ios.txt`). The move back reads "Project Fern"; in
`good-scrollable-icons`, whose bar is wider than the screen, there is a stop
with no speech between the two, the bar's scroll view (FL-855).
Then the panel: "Overview", "About Fern Heading", its texts and its button;
in `bad-panel-merged` one item, "About Fern A shared garden diary. Next
meeting: 14 May. Heading". `bad-no-selected-state` says "Overview Button"
for the open tab and for the others alike. After XCUITest's double tap
VoiceOver said nothing new, for the native bar too; that tap is not
VoiceOver's own gesture, so it is no evidence of what a user's double tap
says. Where the cursor then is, one move forward and one back show: on the
tab, but in `bad-cupertino-tab-bar` on Back. From the tab the moves go on
forward into the panel just opened, and straight into it when the last tab is
the one opened: in the four examples with their tabs above the panel, each
time, VoiceOver read the new panel's own words, whole and in order, and
nothing of the old one ("Activity", "This week Heading"). That is one run,
moving forward only, and each tab was touched with `tap()` before it was
opened. Not driven: moving back into a panel that has just changed, and
opening a tab that the cursor had come to by VoiceOver's own moves.

TalkBack (`docs/evidence/C07/talkback-android.md`): "selected. / Overview
Tab 1 of 3", "Activity Tab 2 of 3", with no role; native views given a
tab's role description and collection info by hand are "selected. Overview.
Tab. 1 of 3. In list. 3 items" (probe `android-talkback.md`, n02). A tab
opened with TalkBack's focus on it says its name and "selected". In
`bad-no-selected-state` TalkBack says nothing when a tab is opened. A click
that did nothing would sound the same, so the walk waits for the screen's
line to name the opened tab, and the next row reads it, "Showing: Activity",
which also shows that speech was still captured.

In `bad-cupertino-tab-bar` the screen reader's focus is lost when a tab is
opened: the widget builds the open item anew, so its semantics node is
replaced (FL-854), and TalkBack and VoiceOver on iOS go to the screen's
Back button. On the web the opened tab's element is replaced too, and
VoiceOver's cursor is no longer on the bar: one move back reads the page's
title. It comes with the widget, so the example cannot have the
keyboard defect without it.

VoiceOver on the web (`docs/evidence/C07/voiceover-web.md`, Chromium on
macOS 27.2.1, one run). The open tab, given focus, is "Overview selected
tab, 1 of 3 Project Fern group", and a move back reads "Project Fern
group": the name is the group's, and no tab list is announced (FL-851). The
others are "Activity tab, 2 of 3" and, with a badge, "Messages, 3 new tab,
2 of 5". When the last tab is opened VoiceOver says only "selected", with
neither the tab's name nor the panel's. From the tab the moves then read
"end of Project Fern group", "Files tab panel", "heading level 3 Shared
files" and "Garden plan, 2 pages." In `bad-panel-merged` the panel is one
stop, "Shared files Garden plan, 2 pages. Seed list, 1 page. tab panel",
with no heading. `bad-no-selected-state` says "Overview button" for the open
tab as for the others, and nothing when one is opened.
`bad-cupertino-tab-bar` says "Overview Tab 1 of 3 current item button" and,
when the last tab is opened, "no action available button", although the
line then names the tab.

### Not yet covered

Switch Access (the Compose document warns that a tab
row that scrolls gets early focus) and Switch Control. iOS's Full Keyboard
Access, which takes no key from XCUITest in the simulator (I01's probe).
VoiceOver's own double tap on iOS. TalkBack on a count given as the value.
TalkBack's own swipes, and so whether one past a panel's end opens the next
tab: the probe's swipes did not move its focus. VoiceOver on the web in
WebKit or Safari: heard in Chromium only. Right-to-left.
