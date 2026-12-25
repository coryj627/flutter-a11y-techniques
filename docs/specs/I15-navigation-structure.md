# Spec: I15 Navigation structure

Status: Draft 1 (2026-12-24), written with the build. Wave 8. Flutter
pin: 3.47.5.

An app's main destinations are shown on every screen. This technique is
about that group as a whole: the same order everywhere, a way past it, and
for each destination a name, a role and whether it is the current one. In
Flutter it is Material's `NavigationBar`, inside a navigation landmark for
the web.

Related techniques own the parts: a tab that switches a panel inside one
screen is C07; the screen's title, and what is said when a screen opens, is
[S06](S06-screen-titles.md); headings are [S05](S05-headings.md); choosing
a bar or a rail by the window's width is
[V06](V06-reflow-adaptive-layout.md); the other landmarks are S07; a
breadcrumb is I16.

C07 is built at the same time and is not on `main` yet. Its limitation
entries FL-850 to FL-854 are named here by number, without a link.

## 1. Rule

The app's main destinations are one group. They are in the same order on
every screen. Each has a name and a role, says whether it is the current
one, and works from the keyboard. A user can get past the group to the
page: it comes after the page, or a heading or a landmark lets them skip it.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation | Applies | Limitation |

- **Android.** No bar of the SDK gives everything that the Compose reference
  asks of a navigation bar (R3). It asks that the items announce list
  semantics, and that a label has no limit on its height.
  - A `NavigationBar`'s destinations are in no list, even with a list role
    round the bar (FL-850), and at its defaults its labels stop growing at
    130% of the text size ([FL-550](../flutter-limitations.md#fl-550)).
  - A `BottomNavigationBar`'s destinations are in a list once the bar has
    that role, and at its defaults its labels do not grow at all (FL-550).

  Font sizes computed from the page's own scaler do lift both:
  `selectedFontSize` and `unselectedFontSize` on a `BottomNavigationBar`,
  `labelTextStyle` with `height:` on a `NavigationBar` (200% whole, widget
  tests only). That reads the scaler past the bar's clamp, a custom solution,
  and is not built.

  Section 4.1 has what was tried. TalkBack says each destination of the good
  example as a button, its place as words in its name: "Orders Tab 2 of 3",
  "Button".
  V06's transcript has the same for its bar: "selected. / Home Tab 1 of 3 /
  Button / Double-tap to activate"
  ([talkback-android.md](../evidence/V06/talkback-android.md)).
  With no list role TalkBack says the same of a `BottomNavigationBar`, and
  of a `NavigationRail` without "Button". A `NavigationDrawer`'s
  destinations are in a list and have no role.
  The good example also meets smaller limitations: the pane title stays the
  first screen's ([FL-305](../flutter-limitations.md#fl-305)), the landmark
  does nothing ([FL-019](../flutter-limitations.md#fl-019)), and each
  destination is a Tab stop of its own (FL-852).
- **iOS.** VoiceOver says each destination's name, its place, whether it is
  selected, and "Button". The bar comes after the page, and the screen's
  title is a heading. Every requirement stated for iOS is met. On the
  simulator, the first way back from the bar after a destination is opened
  can pass over the new title; the next way through reads it (section 7).
  The good example also meets smaller limitations: a destination is a button
  and the bar is no tab bar (FL-850), each destination is a Tab stop of its
  own (FL-852), a new screen's title is not said when it opens
  ([FL-302](../flutter-limitations.md#fl-302)), the landmark does nothing
  ([FL-019](../flutter-limitations.md#fl-019)), which no source asks for on
  iOS, and the labels stop growing at 130% of the text size
  ([FL-550](../flutter-limitations.md#fl-550)). C07, which is about tabs as
  tabs, is a limitation on iOS for FL-850 and this technique is not: only
  R7's role is asked here, and a button is one.
- **Web.** The main destinations have to be links in a `nav` (R4). A
  `NavigationBar` gives tabs, and a `BottomNavigationBar`, a
  `NavigationRail` and a `NavigationDrawer` give buttons
  ([FL-831](../flutter-limitations.md#fl-831)). This is the one requirement that
  both bars fail, and the status rests on it. The good example also meets
  the limitations of `NavigationBar`'s tabs: no tab panels
  ([FL-830](../flutter-limitations.md#fl-830)), a tab list with no name
  (FL-851), no arrow keys (FL-852), and labels that stop growing at 130% of
  the text size ([FL-550](../flutter-limitations.md#fl-550)). After Back the
  browser keeps the closed screen's title
  ([FL-300](../flutter-limitations.md#fl-300)). The table shows the rest.

The two bars on the web, each inside the same landmark (the probe, p02 and
p14; text size from V05's probe, m7 and m8):

| Web requirement | `NavigationBar` | `BottomNavigationBar` |
| --- | --- | --- |
| R4 a navigation landmark | yes | yes |
| R4 the destinations are links | **no**: `tab`, in a tab list with no name | **no**: `button` |
| R5 the current one is marked | yes, as a tab: `aria-selected` | yes: `aria-current="true"` |
| R5 tabs have a tab panel | **no** ([FL-830](../flutter-limitations.md#fl-830)) | not asked: no tabs |
| R7 name | yes: "Home" | yes, with words too many: "Home Tab 1 of 3", in no tab list |
| R7 keyboard | yes: each is a Tab stop, Enter and Space open it | the same |
| APG's arrow keys between tabs | **no** (FL-852) | not asked: no tabs |
| Label at twice the browser's font size | 130% ([FL-550](../flutter-limitations.md#fl-550)) | 100% |

At 200% browser zoom both bars grow with the page, which 1.4.4 accepts.

By the owner's rule of 2026-11-23, a platform with a limitation has no good
example: `good-navigation-bar` is right on iOS, and on Android and the web
it meets every requirement but those marked "no" in section 4.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [3.2.3 Consistent Navigation](https://www.w3.org/TR/WCAG22/#consistent-navigation) | The same destinations, in the same relative order on every screen |
| [2.4.1 Bypass Blocks](https://www.w3.org/TR/WCAG22/#bypass-blocks) | A way past the destinations, which every screen repeats |
| [1.3.1 Info and Relationships](https://www.w3.org/TR/WCAG22/#info-and-relationships) | Which destination is the current one is shown by a filled icon, and must be in the tree too |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | Each destination's name, role and selected state |
| [2.1.1 Keyboard](https://www.w3.org/TR/WCAG22/#keyboard) | Each destination is reached and opened with the keyboard |

2.4.1 and 3.2.3 are about "Web pages" and "sets of Web pages".
[WCAG2ICT](https://www.w3.org/TR/wcag2ict-22/) reads them for software as
sets of software programs, and says that a program that is not in a set
meets 2.4.1 automatically. As written, then, one Flutter app meets both by
itself on Android and iOS, and a Flutter web app at one address can be one
page. This technique reads each screen of an app as a page, as
[S06](S06-screen-titles.md) does in its section 3 and as the reference
repositories do for native apps. Its 2.4.1 and 3.2.3 verdicts hold only
under that reading, on every platform. The table of bad examples in
section 5 says for which platforms each criterion is claimed.

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The destinations are in the same relative order on every screen | 3.2.3; [G61](https://www.w3.org/WAI/WCAG22/Techniques/general/G61); failure [F66](https://www.w3.org/WAI/WCAG22/Techniques/failures/F66) |
| R2 | A user can get past the destinations to the page: a heading where the page starts, or on the web a landmark; or the destinations come after the page | 2.4.1; [H69](https://www.w3.org/WAI/WCAG22/Techniques/html/H69); [ARIA11](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA11); [Understanding 2.4.1](https://www.w3.org/WAI/WCAG22/Understanding/bypass-blocks.html), which says that a skip link may be unnecessary for links at the bottom of a page |
| R3 | Android: the framework's own bar; its items announce list semantics (what is asked), and Compose's own are announced as "Tab" (what is said of them); each has a name and says whether it is selected; its label is always shown, with no limit on its lines or height; the icon is filled when it is selected | [Compose: NavigationBar Layouts](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/NavigationBarLayouts.md) |
| R4 | Web: the main destinations are links in a `nav`, "a section of a page whose purpose is to provide navigation links". It needs a label only when the page has more than one, and the label leaves out the word "navigation" | [MDN: nav](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/nav), [MDN: navigation role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/navigation_role) |
| R5 | Web: the current destination is marked: `aria-current`, or `aria-selected` on a tab; destinations given as tabs have a tab panel each | [ARIA26](https://www.w3.org/WAI/WCAG22/Techniques/aria/ARIA26), [MDN: aria-current](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Attributes/aria-current), [APG: Tabs](https://www.w3.org/WAI/ARIA/apg/patterns/tabs/) |
| R6 | iOS: the framework's own navigation; the app does not move VoiceOver's focus itself | [iOS SwiftUI: Navigation](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/Navigation.md) |
| R7 | Each destination has a name and a role, says whether it is selected, and is reached and opened with the keyboard | 4.1.2, 1.3.1, 2.1.1 |

On "links" in R4: Flutter's own documentation of `SemanticsRole.navigation`
says the same ("A region of a web page that contains navigation links").
WCAG technique ARIA11 is less strict: "navigational elements (usually
links)". So buttons in a landmark are no WCAG failure, and none is claimed;
they are not what MDN asks.

Met by `good-navigation-bar`, as the tests show:

| | Android | iOS | Web |
| --- | --- | --- | --- |
| R1 order | yes | yes | yes |
| R2 a way past | yes: after the page, and a heading | yes: the same | yes: the same, and a landmark |
| R3 list | **no** (FL-850) | not asked | not asked |
| R3 label and icon | always shown, no limit on its lines, icon filled when selected: yes. No limit on its height: **no**. The bar has a fixed height, 80 unless `height:` is given, that does not follow the text size, and the label stops growing at 130% (FL-550). The example's one-word labels fit | not asked | not asked |
| R4 links in a `nav` | not asked | not asked | the `nav` yes, links **no** (FL-831) |
| R5 the current one, tab panels | not asked | not asked | the current one yes, panels **no** (FL-830) |
| R6 focus left alone | not asked | yes | not asked |
| R7 name, role, state, keys | yes | yes | yes |

Flutter references for the mechanisms used:

- [`NavigationBar`](https://api.flutter.dev/flutter/material/NavigationBar-class.html) in [`Scaffold.bottomNavigationBar`](https://api.flutter.dev/flutter/material/Scaffold/bottomNavigationBar.html)
- [`SemanticsRole.navigation`](https://api.flutter.dev/flutter/dart-ui/SemanticsRole.html)
- [`FocusTraversalGroup`](https://api.flutter.dev/flutter/widgets/FocusTraversalGroup-class.html)
- [`Title`](https://api.flutter.dev/flutter/widgets/Title-class.html), for the document's title (S06)

Comparison bar: a plain HTML `nav` of links, run beside the probe and in
the web spec.

### 4.1 The SDK's widgets for R3 and R4

For the two requirements that make Android and the web a limitation: every
widget of the SDK found that could hold an app's main destinations, or give
the role asked for, and what was done with it. "Probe" is this technique's
([evidence/probes/i15](../evidence/probes/i15/README.md)); "source" is
Flutter 3.47.5's, read.

"Tab" is no reason for the status: the Compose page says that Compose's own
items are announced so, and does not ask for it. Nothing tried gives it.

| Widget | R3: a list, on Android | R4: a link on the web |
| --- | --- | --- |
| `NavigationBar` | Tried (p01, TalkBack): "Orders Tab 2 of 3", "Button", in no list. With a list role round it (q01, q02, q04): the same, no "In list" | Tried (p01): a tab. With a link flag round its icon (l04): still a tab |
| `BottomNavigationBar` | Tried (p13, TalkBack): the same. With a list role round it (q07, q11): the same, and **"In list"** and "Out of list". But at its defaults its labels stay at 100% whatever the text size, where a `NavigationBar`'s grow to 130% ([FL-550](../flutter-limitations.md#fl-550)). Font sizes computed from the page's own scaler do lift both: `selectedFontSize` and `unselectedFontSize` on a `BottomNavigationBar`, `labelTextStyle` with `height:` on a `NavigationBar` (200% whole, widget tests only). That reads the scaler past the bar's clamp, a custom solution, and is not built. | Tried (p13): a button. With a link flag round its icon (l03): a link, by hand (below) |
| `NavigationRail` | Tried (p04, TalkBack): the same without "Button". With a list role round it (q09): the same, no "In list" | Tried (p04): a button. With a link flag round its label (l01): a link, by hand (below) |
| `NavigationDrawer` | Tried (p11 in the tree, q12 with TalkBack): **in a list**, as it holds a `ListView`: "Orders Tab 2 of 3", "2 of 3", and "In list. 3 items" on the first, but no "Button" | Tried (p11): a button. With a link flag round its label (l02): a link, by hand (below) |
| `TabBar` | Tried in C07 (FL-850): no role, and no list | C07: a tab |
| `CupertinoTabBar` | Tried in C07 (FL-854): takes no keyboard focus, so it fails R7 first | The same |
| `Drawer`, or a page, with a `ListView` of `ListTile`s | Not tried. Source: the list is the `ListView`'s; a `ListTile` with `onTap` is a button | Not tried. Source: a button |
| `BottomAppBar`, `Row` and the like, with buttons | Tried with `TextButton` (p15, TalkBack): "Orders", "Button", in no list, and no selected state | Tried (p15): a button |
| `SegmentedButton`, `ToggleButtons`, `CupertinoSegmentedControl`, `CupertinoSlidingSegmentedControl`, `MenuBar` | Not tried here. They choose a value or a command. Source: none has a tab's role | Not tried here. Source: none sets the link flag |
| `Text.rich` with a `TapGestureRecognizer` | Not a tab | Tried in C04 ([FL-240](../flutter-limitations.md#fl-240)): a link with no address that Tab does not reach, so it fails R7 |
| `SelectableText.rich` with the same | Not a tab | Tried in C04 ([FL-245](../flutter-limitations.md#fl-245)): its text and links are not in the page |
| `Semantics(link: true, linkUrl:)` round an `InkWell` | Not a tab | Tried in C03: a link. It is a control built by hand, a custom solution ([FL-221](../flutter-limitations.md#fl-221)), and was not built here |
| `HtmlElementView` with a native `nav` | Web only | Not tried; a web-only workaround (D32), never a good example |

What the source adds:

- **"Tab" on Android.** The engine has the tab role and does nothing with
  it: `RoleConfiguratorFactory.java` has no case for it, and nothing in the
  engine's Android code sets a role description. So
  `Semantics(role: SemanticsRole.tab)`, which `NavigationBar` and `TabBar`
  set already, does not make TalkBack say a tab's role.
- **A list on Android.** A scroll view with more than one child gives it
  (`AccessibilityBridge.java`, `shouldSetCollectionInfo`), and so does
  `SemanticsRole.list` ([FL-311](../flutter-limitations.md#fl-311)).
  Round a bar, TalkBack says "In list" only where the destinations are the
  list's own children in the tree
  ([android-list-talkback.md](../evidence/probes/i15/android-list-talkback.md),
  q01 to q12). Round a `NavigationBar`, inside the landmark, outside it and
  with a name, and round a rail, it does not: the list has one child,
  the bar's own node (in a `NavigationBar` it has the tab bar role). Round a
  `BottomNavigationBar`, whose three destinations are the list's own
  children, it does: "Orders Tab 2 of 3", "Button. In list". Three plain
  buttons in the same role, the control, are heard the same way. A
  `NavigationDrawer` is a list with no role given.
- **The same list role on the web.** In Chromium the container is a
  `role="list"` with no list item in it: round a `NavigationBar` it holds
  the tab list, and round a `BottomNavigationBar` three buttons (q01, q07,
  [web_list.txt](../evidence/probes/i15/web_list.txt)). No status rests on
  it.
- **A link.** Only `Semantics`' own `link`, and a `TextSpan`'s or
  `CustomPainter`'s, set the link flag in the framework. No widget in
  `material/` or `cupertino/` sets it.
- **A link given by hand.** `Semantics(link: true, linkUrl:)` round a rail's
  or a drawer's label, or round a `BottomNavigationBarItem`'s icon, makes
  the destination a link with that address (l01 to l03,
  [web_link.txt](../evidence/probes/i15/web_link.txt)). Tab reaches it, and
  Enter and Space open the destination in the app. A click, a screen
  reader's included, leaves the app: the browser loads the address as a new
  document. It is a role given to a control by hand, a custom solution, so
  the limitation stays ([FL-831](../flutter-limitations.md#fl-831)).

## 5. Examples

Each example is a button that opens an app of three screens, Home, Orders
and Account, each with a title, a line of text, a button and a count.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs |
| --- | --- | --- | --- | --- |
| `good-navigation-bar` | Material | The same three destinations in the same order at the bottom of every screen | `NavigationBar` in `Scaffold.bottomNavigationBar`, in a `Semantics` container with the navigation role and no label; the title a level 1 heading | R1, R2, R6, R7; R3, R4 and R5 in part (section 4) |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-order-changes` | The current destination moves to the front, so the order is different on each screen | R1 | 3.2.3 (F66), on all three under section 3's reading |
| `bad-no-current` | Plain buttons: only a filled icon says which destination is the current one | R7, R5 | 1.3.1 and 4.1.2 (the selected state), on all three |
| `bad-no-bypass` | The destinations come before the page, with no landmark round them, and the page's title is not a heading | R2 | 2.4.1, on all three under section 3's reading |

**`bad-order-changes`.** Focus stays in its place in the bar when a page
opens, and that place now holds another destination. It is the same defect,
seen from the keyboard and from a screen reader. TalkBack does not tell the
user: when Orders is opened its focus is on the place that now holds Home,
and it says nothing
([talkback-android.md](../evidence/I15/talkback-android.md)). The
destinations move
because the user went to another screen, not because the user asked for
another order, so 3.2.3's exception ("unless a change is initiated by the
user") does not cover it.

**`bad-no-bypass` has one defect in two parts.** Nothing lets the user skip
the destinations. Either a landmark or a heading alone would let them, so
both have to be missing. The control is in the tests: the same screen with
only the heading, and with only the landmark (widget tests; probe p17 and
p18). On Android and iOS only the heading helps there, since a landmark does
nothing. A title that looks like a heading and is not one is also a fault of
its own under 1.3.1 (S05); it cannot be separated from "no heading".

### Not built

- **A Cupertino example.** The Cupertino widget is `CupertinoTabBar`. Tab
  never reaches its tabs, and opening one loses the screen reader's focus
  (FL-854). Mending that would mean building the bar's focus and keys by
  hand. It is C07's bad example.
- **A `NavigationRail`.** Its destinations have no role on Android and iOS
  ([FL-563](../flutter-limitations.md#fl-563)), and a good example has to
  work on every platform it can be checked on. A button role given by hand
  through the label was measured once and is recorded there; it is a custom
  solution, and supports no "applies".
- **A `NavigationDrawer`.** The same gap, measured in the probe.
- **A `BottomNavigationBar`.** It meets more on the web than a
  `NavigationBar` does (section 2) and still gives no links, so it would not
  change the status. On Android it is said as a `NavigationBar` is, and with
  a list role round it as a list too (section 4.1). That does not change the
  status there either, since at its defaults its labels do not grow with the
  text size at all, and the way past that is a custom solution
  ([FL-550](../flutter-limitations.md#fl-550)).
  Flutter's documentation prefers `NavigationBar` for new applications. The
  doc shows a reader what each bar gives. The principal's decisions of
  2026-12-24 and, after the list role was measured, of 2026-12-25.
- **A widgets-layer example.** The widgets layer has no navigation control.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Guidelines in light and dark on the example and all three screens; no overflow at 200% text at 320 by 640. What a screen reader comes to on each screen, whole and in order, as Android and as iOS; and what the nodes it passes over say, only the route, the scroll view, the landmark and the bar's role. One unnamed landmark and one heading, but neither in `bad-no-bypass`; the control with each alone. The bar's roles, and no tab panel. That none of the four navigation widgets gives a link. Tab, Enter, Space, Left, Right, Home and End. The bar under a page that scrolls, with the `FocusTraversalGroup` and without. |
| L3 web | Each screen in the order of Chromium's accessibility tree, whole: landmark, heading, tab list, tabs, buttons, texts, `aria-selected`, `aria-current`; the scroll view's group, which has no name; and the route's description, the screen's title, in `bad-no-bypass`, and in every example where the browser reports Linux ([FL-304](../flutter-limitations.md#fl-304)). The helper leaves out only what is known to say nothing, so any other role, name or description fails (a dialog, a group, a toolbar, a list and a description put round the bar). The document's title. No tab panel, `aria-controls` or `aria-current` on a `NavigationBar`. The landmark is no Tab stop. Tab, Shift+Tab, Enter, Space, and that the arrow keys, Home and End do nothing. A plain HTML `nav` read by the same helper. |
| L3 Android | Each screen's nodes in the order of the tree, whole: every one with a name, or with a class, state, title, action or text of its own. The only one with no name is Flutter's view, whose pane title stays Home (FL-305). The check itself, on made-up nodes. Tab through the whole screen and round to Back; Enter and Space, where focus is after each; Left and Right. |
| L3 iOS | Each screen's elements in the order of the tree, whole: every one with a type, label, value, title or state to tell; the only one with none but its type is the page's scroll view. The check itself, on made-up elements. Its destinations from left to right, with name and selected; the bar's place. Tab to each destination and to the page's button, Enter and Space, Left and Right, each shown by what opens. |
| L4 TalkBack | On Home the title and each destination; Orders opened, and all that is said; the new title. Whole utterances (STRICT). TalkBack's focus after Orders is opened. |
| L4 VoiceOver iOS | The whole Home screen; Orders opened, every read judged; one move on from Orders' place and one back, which show where the cursor is, since the last utterance is given however old it is; the Orders screen walked twice, the first walk in one of two forms, and the row says which: the whole screen, or the other form recorded (section 7), "the new title passed over" or in `bad-no-bypass` "the old title, then the whole page"; the second always the whole screen. |
| L4 VoiceOver web | Chromium only. Every stop of the Home screen, Orders opened, and one move on and back, each row whole, with what the page shows after it (section 6.1). |

### 6.1 Web VoiceOver rows: required and allowed

[The transcript](../evidence/I15/voiceover-web.md) (2026-12-25, Chromium only)
passed, each example at its first attempt. It is the third recording of that
day. The first two are kept with the probe. The
[first](../evidence/probes/i15/web-voiceover-first-recording.md) lost no words
and found every page as it should be, but failed on two things that the judge
did not know: a tab's hint, and "group" in Home's own words on `entered`
(below). The [second](../evidence/probes/i15/web-voiceover-second-recording.md)
passed, but the walk did not yet measure the time between its reads, on which
`bad-no-current-opened` rests.

The required speech was written before all three, from phrases VoiceOver said of
the same roles in V06's and S06's recordings; where those had none, with every
form that recordings of the nearest kind of stop support. After the second it
was cut to what was heard: one form for each row, the same in all three
recordings. Any other is wrong until a recording shows it. The first two, judged
again so, are right in every row but `bad-no-current-opened`.

What VoiceOver says in Chromium. Counted are the walks through an example in the
three recordings: five of each example with tabs, and three of `bad-no-current`.

- **A tab**: the name, "selected" where it is, "tab" and the place ("Orders
  tab, 2 of 3", "Home selected tab, 1 of 3"). Its hint calls it "tab, group":
  "You are currently on a tab, group, 2 of 3. To select this option, press
  Control-Option-Space.", and on the selected one "You are currently on a
  selected tab, group, 1 of 3.", with nothing on how to act. In
  `bad-no-bypass`, which has no landmark, ", inside of web content" follows the
  place. So on every tab moved to or given focus, in all fifteen walks.
- **The navigation landmark** is a stop of its own, "navigation", in 13 walks
  of 13.
- **Home after it** has "group" in the tab's own words too: "Home selected tab,
  group, 1 of 3", 10 of 10. No other row has. In `bad-no-current` it is "Home
  button".
- **Orders opened** says only "selected", 10 of 10. In `bad-order-changes`, where
  Home is then in its place, it says "Home", 5 of 5, and in `bad-no-current`
  nothing, 3 of 3. The new screen's title is not said.
- **A hint** came on every other stop but one, once: `bad-no-current-account`
  had none in the second recording, and had it in the other two.

Chromium only. Each row's speech is compared whole with `EXPECTED`
(`web_tests/vo/i15_vo_walks.js`), after VoiceOver's hints are taken out, and
each reading of the page after it with `stateOf`: the page shown, the
document's title and, on `focused` and `opened`, the element with DOM
focus. Orders on the page and in the title shows that VoiceOver's activation arrived.

VoiceOver is listened to from before the app is opened until after the last
reading of the page, whatever the walk is awaiting
(`web_tests/vo/listener.js`). Each command, the focus on Back and on Orders
too, waits for VoiceOver's hint on the stop before, or for a limit made from
the length of what it said there (`web_tests/vo/speech_end.js`); so does the
end of the walk, before the last row is settled. A row is what is said from its
command on; it closes three seconds after the command has ended, or five on
`focused` and `opened`, and then the page is read. What is said after that,
until the next row's command, is shown as "[late]" and judged with the row: it
can make the row worse and never supplies what the row missed. A row that heard
only hints or notifications, before it closed, after it or both, is incomplete,
and is recorded again. So is one that heard nothing after a hint that its own
stop would give too, since that hint can have come again, with the words lost
between two reads. Any other that heard nothing is wrong, but `opened` in
`bad-no-current`, where nothing is said. What the opened destination says of
itself is required whole in `back`. Words said again with nothing read between
look like no speech. So nothing new there is right only where the last read
before the command gave VoiceOver's hint, or nothing, since the same words after
either are new. After the hint there is one more condition. The button's hint is
the same before and after, so if the words and the hint were said again between
two reads, nothing would look new. The walk therefore measures how long at most
something could have been said unread, from the read before the command until the
row is settled. Silence is right only below 1.5 s, which is less than a stop's
words stand before its hint (1.7 s for the shortest known, about 2.1 s for
"Orders button"; `WORDS_STAND_MS`). Otherwise, or without a measured time,
the row is incomplete. A row that heard nothing in time says in its own words
what its verdict rests on: which kind of read came before the command (nothing,
a hint that this stop gives too, another hint or a notification, other words),
and the time. In the transcript it is "a hint that this stop gives too, with at
most 254 ms unread". A transcript is judged again from that and nothing else, by
the function the walk judges with (`verdictOf`), and must give the same verdict
and reason. The first two recordings can be judged again only in a mode of the
test asked for by name, which calls that row "not measured" and not right. A
hint can come late, or not at all (F18, F14, F05, and one row here), so after
`focused` the walk waits up to five seconds more for one, or for an empty read.
With neither, the row is incomplete.

What follows `home` is decided inside the next command, after that wait, when
its late speech has been judged too. If "navigation" was heard on its own and no
notification, `entered` is walked. If Home's own phrase was heard, with "group"
or without, `home` is wrong, but the cursor is on Home already, so the walk goes
on without `entered`, and no later row is one move off. Where only a notification or a
hint was heard, or a notification may have taken Home's place, the place of
VoiceOver's cursor is not known: the attempt stops, and is made again.

VoiceOver's hints come in two forms, with and without ", inside of web
content" (both are in S06's recording); both are known, as hints only. A hint
before a row's own speech may be the one of the row before, read late. One after it, or late,
is about the row's own stop, and makes the row wrong if it names a role the
stop does not have: "Orders tab, 2 of 3", then "You are currently on a
slider". A sentence on how to act names a role too: "To click this button,
press Control-Option-Space" after a text or a tab is wrong. "To exit this web
area", "To exit this group" and "To interact with items in this group" name
what is round the stop, and are right anywhere. A button's hint names "button"
alone, and the landmark's "navigation". A tab's hint must be one of the
two that were heard, whole, with the place of the row's own tab: "a selected
tab, group" only where the destination is the selected one, and "a tab, group"
and "To select this option" only where it is not. Any other form, state or
place is wrong.

A role of more than one word is taken whole, so that its second word is not
left as if it were the page's speech. I16's first recording failed on "You
are currently on a selectable list item.", which is VoiceOver's hint on a text
in a list item. No stop of I15 is one, so here that hint is known, and wrong at
every stop. The others that could come here and would have been cut in two are
"empty group" (recorded elsewhere), "list item", "clickable text", "clickable
group", "selectable button", "text element", "text area", "radio group"
and "navigation landmark" (none recorded).

Each example's walk has a limit of 360 s an attempt. The longest is 12 rows
(the three examples with a landmark, a stop of its own). With no
hint at all, so that every wait goes to its limit, that is 252 s at most: 30 for
the start, 35 for the click and the lookups, 40 of listening, 123 of waits and
24 for the moves and readings.

While Back's tooltip is open, Chromium names the button "Back Back". Three of
I16's attempts looked for a button named exactly "Back" then, and waited until
their time was up. This walk starts in the same way, so it moves the pointer
off Back first, finds Back with its tooltip open too, and gives up after ten
seconds. Orders is looked up while VoiceOver's cursor is in the bar: a tab
keeps its name while its tooltip is open, since it is an `aria-label`, and the
buttons of `bad-no-current` have no tooltip (both measured without VoiceOver).

| Example | Row | Required (whole) | Allowed besides |
| --- | --- | --- | --- |
| all but `bad-no-bypass` | `title` | "heading level 1 Home" | Hints with a Control-Option command |
| `bad-no-bypass` | `title` | "Home" | the same |
| all | `text`, `action`, `count` | "Two parcels are on their way.", "Track parcels button", "Activations: 0" | the same |
| all but `bad-no-bypass` | `home`, the move after `count` | "navigation" | the same |
| `good-navigation-bar`, `bad-order-changes` | `entered`, one move on | "Home selected tab, group, 1 of 3" | the same |
| `bad-no-current` | `entered` | "Home button" | the same |
| `bad-no-bypass` | `home`, the first stop after Back | "Home selected tab, 1 of 3" | the same |
| all but `bad-no-current` | `orders`, `account` | "Orders tab, 2 of 3", "Account tab, 3 of 3" | the same |
| `bad-no-current` | `orders`, `account` | "Orders button", "Account button" | the same |
| all but `bad-no-current` | `focused` (Orders given DOM focus) | "Orders tab, 2 of 3" | the same |
| `bad-no-current` | `focused` | "Orders button" | the same |
| `good-navigation-bar`, `bad-no-bypass` | `opened` | "selected" | the same |
| `bad-order-changes` | `opened` | "Home" | the same |
| `bad-no-current` | `opened` | nothing | nothing: a hint alone is incomplete |
| all but `bad-no-current` | `after` | "Account tab, 3 of 3"; it shows that the capture was live | Hints |
| `bad-no-current` | `after` | "Account button" | the same |
| `good-navigation-bar`, `bad-no-bypass` | `back` (one move back) | "Orders selected tab, 2 of 3" | the same |
| `bad-order-changes` | `back` | "Home tab, 2 of 3" | the same |
| `bad-no-current` | `back` | "Orders button" | the same |

The walk never
leaves the landmark, so it has no row for its end. In `bad-no-bypass`, which
has no landmark, "navigation" is wrong everywhere.
A notification read together with page speech makes a row incomplete.

## 7. What the build found (Flutter 3.47.5)

The probe is in
[evidence/probes/i15](../evidence/probes/i15/README.md).

- **The landmark** has a role on the web and none on Android and iOS.
  Without a label it adds no stop for TalkBack or VoiceOver there; with one
  it is an extra stop that says only the label
  ([FL-019](../flutter-limitations.md#fl-019)). So the example's landmark
  has no label.
- **Opening a destination leaves focus where it is** when the page changes
  inside one route: TalkBack's, VoiceOver's on iOS, and the browser's DOM
  focus. TalkBack says "selected" after the name; VoiceOver on iOS says
  nothing new, and "selected" when the user comes back to the destination.
  VoiceOver on the web says "selected" alone (Chromium, section 6.1).
  The new screen's title is not said
  ([FL-302](../flutter-limitations.md#fl-302) on iOS), and Android's pane
  title stays the first screen's
  ([FL-305](../flutter-limitations.md#fl-305)). With each
  destination a route of its own the title is said on Android, and focus
  goes to Back instead, on all three.
- **The new title on iOS, on the first way back.** With Orders opened from
  the bar by VoiceOver's moves, going back from the bar stops at the page's
  last text, "Activations: 0", and goes no further. Forward from there
  starts after the title. In `bad-no-bypass`, with the bar above the page,
  Back is reached, the title met first is still "Home", and then the whole
  new page is read. So it was in all sixteen openings recorded on the speech
  test's own path (`voiceover-ios_first_run.md`, `ios_back_swipe.txt`, and
  the committed transcript, `docs/evidence/I15/voiceover-ios.md`); in four
  of them the waiting, or the moves just after Orders was opened, were
  changed. The next way
  back, after a walk forward, reaches the title and Back. The speech test
  accepts the whole page or this form on the first walk, and nothing else;
  on the second only the whole page.

  It is not logged as a Flutter limitation: plain UIKit can do the same
  (`ios_change.txt`), with the bar below the page. UIKit was run only on a
  path where Flutter's pages were read whole, not on the speech test's, and
  not with the bar above the page, so whether the cause is the same is not
  known. Where a UIKit page's views are replaced, the way back
  stuck in five runs of six: in a `UITabBarController` with
  `XCUIVoiceOverService`'s moves and with swipes, both times on the old
  page's button; with new views and nothing posted, with both; with new
  views and a layout change posted, with the service and not with swipes.
  Where the views stay and get other texts it was right with both.

  In that same probe Flutter's pages were read whole in thirteen openings
  of thirteen, by the service and by swipes: the good example,
  `bad-no-bypass`, a page whose nodes are kept, an `IndexedStack`, and a
  route for each destination. Its path differs from the speech test's in
  more than one thing (how the app was opened, how often Home was walked,
  how the double tap was sent), and which one matters was not found. Swipes
  were not tried on the path where Flutter's page sticks, and nothing was
  measured on a real device. Where Orders was touched before it was opened,
  the title was reached in ten openings of ten (seven in `ios_back_tap.txt`,
  three in `ios_back_swipe.txt`); that the touch is the reason is not shown.
- **Tab and a page that scrolls.** Without a `FocusTraversalGroup` round
  the page, Tab goes to the bar before the page's last controls once the
  page has scrolled ([FL-422](../flutter-limitations.md#fl-422)). The
  examples have the group.
- **The arrow keys** move between the destinations on Android and iOS and
  do nothing on the web (FL-852).

**Not done yet.** Web VoiceOver in Safari: section 6.1 is Chromium only. A
`NavigationBar` with a badge or a disabled destination. Right-to-left. How well keyboard focus
shows on a destination (V14 has the measure). A page with two navigation
landmarks (I16). TalkBack's and VoiceOver's own heading navigation: three
key combinations tried for TalkBack in the probe did not move by heading, so
that a heading can be jumped to rests on the heading flag and on "Heading"
being said.

## 8. Decisions

- iOS is "applies": every requirement stated for iOS is met and has a
  committed test (the principal's condition).
- The web status rests on a requirement that both bars fail, links in a
  `nav`, and not on `NavigationBar`'s own gaps (the principal, 2026-12-24).
  I16 stands on the same ground.
- The Android status rests on two of R3's requests, list semantics and a
  label with no limit on its height, since no bar of the SDK meets both at
  its defaults (the principal, 2026-12-25). Font sizes computed from the
  page's own scaler do lift both: `selectedFontSize` and `unselectedFontSize`
  on a `BottomNavigationBar`, `labelTextStyle` with `height:` on a
  `NavigationBar` (200% whole, widget tests only). That reads the scaler past
  the bar's clamp, a custom solution, and is not built.
- The rail is not a good example, by the technique checklist.
- No role is given to a control by hand. The measurement of it is in FL-563.
- Text ready for C07's entries, to be put in once C07 is on `main`:

  - FL-850, in its status: "For `NavigationBar` asserted by I15's widget
    tests ("what a screen reader comes to, in order"),
    `I15NavigationStructureTest.eachScreenInTheTreesOrder` and I15's
    TalkBack and VoiceOver walks, whole utterances." At its end: "The same
    in I15, whose `good-navigation-bar` is a limitation on Android for it
    and for FL-550: the Compose reference asks that a navigation bar's items
    announce list semantics, and a `NavigationBar`'s are in no list. `role:
    SemanticsRole.list` on a container was heard only where the list's node
    has more than one child in the tree, be they the controls (q06, q07,
    q11) or list items that hold them (q05). Round a bar that is a node of
    its own, as the tab bar role makes a `NavigationBar`, the list has one
    child, that node, and TalkBack does not say "In list": so with a `NavigationBar`, inside a navigation
    landmark, outside one, and with a name (I15's probe,
    `android-list-talkback.md`, q01, q02, q04), and with a `NavigationRail`
    (q09), whose node has no role, as with C07's `TabBar`. Round a `BottomNavigationBar`, whose
    destinations are the list's own children, it does (q07, q11): "Orders
    Tab 2 of 3", "Button. In list"."
  - FL-851, in its status: "For `NavigationBar` asserted by
    `web_tests/i15_navigation_structure.spec.js` ("a NavigationBar's
    roles")." At its end: "The same in I15, where the list is in a
    navigation landmark, also with no name: there is only one."
  - FL-852, in its status: "For `NavigationBar` asserted by I15's widget
    tests ("keyboard"), `web_tests/i15_navigation_structure.spec.js`
    ("keyboard"), `I15NavigationStructureTest` and
    `I15NavigationStructureUITests`." At its end: "The same in I15."
  - The plain ids FL-850 to FL-854 in this spec and the technique doc become
    links at the same time.

## 9. Custom solutions

None. Every example is Flutter's own widgets through their documented
parameters ([custom-solutions.md](../custom-solutions.md#i15-navigation-structure)).
