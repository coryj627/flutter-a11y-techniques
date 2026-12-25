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

- **Android.** The Compose reference asks for list semantics and for items
  announced as "Tab" (R3). A `NavigationBar`'s destination is a button, and
  its place is words in its name: "Orders Tab 2 of 3", "Button" (FL-850).
  V06's transcript has the same for its bar: "selected. / Home Tab 1 of 3 /
  Button / Double-tap to activate"
  ([talkback-android.md](../evidence/V06/talkback-android.md)).
  TalkBack says the same of a `BottomNavigationBar`, and of a
  `NavigationRail` without "Button". A `NavigationDrawer`'s destinations
  are in a list and have no role (section 4.1 has each widget tried).
  The good example also meets three smaller limitations: the pane title
  stays the first screen's ([FL-305](../flutter-limitations.md#fl-305)), the
  landmark does nothing ([FL-019](../flutter-limitations.md#fl-019)), and
  the labels stop growing at 130% of the text size
  ([FL-550](../flutter-limitations.md#fl-550)).
- **iOS.** VoiceOver says each destination's name, its place, whether it is
  selected, and "Button". The bar comes after the page, and the screen's
  title is a heading. Every requirement stated for iOS is met. The good
  example meets two smaller limitations: the landmark does nothing
  ([FL-019](../flutter-limitations.md#fl-019)), which no source asks for on
  iOS, and the labels stop growing at 130% of the text size
  ([FL-550](../flutter-limitations.md#fl-550)).
- **Web.** The main destinations have to be links in a `nav` (R4). A
  `NavigationBar` gives tabs, and a `BottomNavigationBar`, a
  `NavigationRail` and a `NavigationDrawer` give buttons
  ([FL-831](../flutter-limitations.md#fl-831)). This is the one requirement that
  both bars fail, and the status rests on it. The good example also meets
  the limitations of `NavigationBar`'s tabs: no tab panels
  ([FL-830](../flutter-limitations.md#fl-830)), a tab list with no name
  (FL-851), no arrow keys (FL-852), and labels that stop growing at 130% of
  the text size ([FL-550](../flutter-limitations.md#fl-550)). The table
  shows the rest.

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
| R3 | Android: the framework's own bar; its items have list semantics and TalkBack announces them as "Tab"; each has a name and says whether it is selected; its label is always shown, with no limit on its lines or height; the icon is filled when it is selected | [Compose: NavigationBar Layouts](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/NavigationBarLayouts.md) |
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
| R3 list and "Tab" | **no** (FL-850) | not asked | not asked |
| R3 label and icon | yes, but the label stops growing at 130% (FL-550) | not asked | not asked |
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

| Widget | R3: a list, and "Tab", on Android | R4: a link on the web |
| --- | --- | --- |
| `NavigationBar` | Tried (p01, TalkBack): "Orders Tab 2 of 3", "Button", in no list | Tried (p01): a tab |
| `BottomNavigationBar` | Tried (p13, TalkBack): the same | Tried (p13): a button |
| `NavigationRail` | Tried (p04, TalkBack): the same without "Button" | Tried (p04): a button |
| `NavigationDrawer` | Tried in the tree only (p11): **in a list** of three, as it holds a `ListView`, but `android.view.View` with no role. Not walked with TalkBack | Tried (p11): a button |
| `TabBar` | Tried in C07 (FL-850): no role, and no list | C07: a tab |
| `CupertinoTabBar` | Tried in C07 (FL-854): takes no keyboard focus, so it fails R7 first | The same |
| `Drawer`, or a page, with a `ListView` of `ListTile`s | Not tried. Source: the list is the `ListView`'s; a `ListTile` with `onTap` is a button | Not tried. Source: a button |
| `BottomAppBar`, `Row` and the like, with buttons | Tried with `TextButton` (p15, TalkBack): "Orders", "Button", in no list, and no selected state | Tried (p15): a button |
| `SegmentedButton`, `ToggleButtons`, `CupertinoSegmentedControl`, `CupertinoSlidingSegmentedControl`, `MenuBar` | Not tried here. They choose a value or a command. Source: none has a tab's role | Not tried here. Source: none sets the link flag |
| `Text.rich` with a `TapGestureRecognizer` | Not a tab | Tried in C04 ([FL-240](../flutter-limitations.md#fl-240)): a link with no address that Tab does not reach, so it fails R7 |
| `SelectableText.rich` with the same | Not a tab | Tried in C04 ([FL-245](../flutter-limitations.md#fl-245)): its text and links are not in the page |
| `Semantics(link: true, linkUrl:)` round an `InkWell` | Not a tab | Tried in C03: a link. It is a control built by hand, a custom solution ([FL-221](../flutter-limitations.md#fl-221)), and was not built here |

What the source adds:

- **"Tab" on Android.** The engine has the tab role and does nothing with
  it: `RoleConfiguratorFactory.java` has no case for it, and nothing in the
  engine's Android code sets a role description. So
  `Semantics(role: SemanticsRole.tab)`, which `NavigationBar` and `TabBar`
  set already, does not make TalkBack say a tab's role.
- **A list on Android.** A scroll view with more than one child gives it
  (`AccessibilityBridge.java`, `shouldSetCollectionInfo`), and so does
  `SemanticsRole.list` ([FL-311](../flutter-limitations.md#fl-311)). So the
  list half of R3 can be met; the tab half was not met by anything tried.
  C07 tried the list role round a `TabBar`, and TalkBack did not say "In
  list" on its tabs (FL-850). It was not tried round a `NavigationBar`.
- **A link.** Only `Semantics`' own `link`, and a `TextSpan`'s or
  `CustomPainter`'s, set the link flag in the framework. No widget in
  `material/` or `cupertino/` sets it.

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
| `bad-no-current` | Plain buttons: only a filled icon says which destination is the current one | R7, R5 | 1.3.1, on all three |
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
its own under 1.3.1 (S05); it cannot be separated from "no heading". The
example is the shape of the first failed example of the ACT rule
[Document has heading for non-repeated content](https://www.w3.org/WAI/standards-guidelines/act/rules/047fe0/).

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
  change the status. On Android it is said as a `NavigationBar` is.
  Flutter's documentation prefers `NavigationBar` for new applications, and
  this bar's labels do not grow with the text size
  ([FL-550](../flutter-limitations.md#fl-550)). The doc shows a reader what
  each bar gives on the web. The principal's decision of 2026-12-24.
- **A widgets-layer example.** The widgets layer has no navigation control.

## 6. Assertions by layer

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Guidelines in light and dark on the example and all three screens; no overflow at 200% text at 320 by 640. What a screen reader comes to on each screen, whole and in order, as Android and as iOS. One unnamed landmark and one heading, but neither in `bad-no-bypass`; the control with each alone. The bar's roles, and no tab panel. That none of the four navigation widgets gives a link. Tab, Enter, Space, Left, Right, Home and End. The bar under a page that scrolls, with the `FocusTraversalGroup` and without. |
| L3 web | Each screen in the order of Chromium's accessibility tree: landmark, heading, tab list, tabs, buttons, texts, `aria-selected`, `aria-current`; the document's title. No tab panel, `aria-controls` or `aria-current` on a `NavigationBar`. The landmark is no Tab stop. Tab, Shift+Tab, Enter, Space, and that the arrow keys, Home and End do nothing. A plain HTML `nav` read by the same helper. |
| L3 Android | Each screen's nodes in the order of the tree, with class, name, selected and heading. Tab through the whole screen and round to Back; Enter and Space, where focus is after each; Left and Right. |
| L3 iOS | Each screen's destinations from left to right, with name and selected; the bar's place. Tab to each destination and to the page's button, Enter and Space, Left and Right, each shown by what opens. |
| L4 TalkBack | On Home the title and each destination; Orders opened, and all that is said; the new title. Whole utterances (STRICT). TalkBack's focus after Orders is opened. |
| L4 VoiceOver iOS | The whole Home screen; Orders opened, every read judged; one move on from Orders' place and one back, which show where the cursor is, since the last utterance is given however old it is; the Orders screen walked twice, the first walk in one of two forms, the whole screen or the screen with its new title passed over (section 7), and the row says which; the second always the whole screen. |
| L4 VoiceOver web | Section 6.1. Not recorded yet. |

### 6.1 Web VoiceOver rows: required and allowed

**Not recorded yet.** Web VoiceOver is run when the principal says so. The
required speech below is written from phrases VoiceOver said of the same
roles in V06's and S06's recordings. The rows marked "expected" have no such
recording. The first recording decides them all, and no claim in this
technique rests on this table.

Chromium only. Each row's speech is compared whole with `EXPECTED`
(`web_tests/vo/i15_vo_walks.js`), after VoiceOver's hints are taken out, and
each reading of the page after it with `stateOf`: the page shown, the
document's title and, from `focused` on, the element with DOM focus. Orders
on the page and in the title shows that VoiceOver's activation arrived.

VoiceOver is listened to from the first command until after the last reading
of the page, whatever the walk is awaiting (`web_tests/vo/listener.js`). A
row is what is said from its command on; it closes three seconds after the
command has ended, or five on `focused` and `opened`, and then the page is
read. What is said after that, until the next row's command, is shown as
"[late]" and judged with the row: it can make the row worse and never
supplies what the row missed. A row that heard only a hint or a
notification is incomplete, and is recorded again; one that heard nothing is
wrong. Words said again with nothing read between look like no speech. So
nothing new after Orders is opened is right only where VoiceOver's hint was
the last thing heard before. VoiceOver's hints come in two forms, with and
without ", inside of web content" (both are in S06's and V06's recordings);
both are known, as hints only.

| Example | Row | Required (whole) | Allowed besides |
| --- | --- | --- | --- |
| all but `bad-no-bypass` | `title` | "heading level 1 Home" | Hints with a Control-Option command |
| `bad-no-bypass` | `title` | "Home" | the same |
| all | `text`, `action`, `count` | "Two parcels are on their way.", "Track parcels button", "Activations: 0" | the same |
| all but `bad-no-current` | `home`, `orders`, `account` | "Home selected tab, 1 of 3", "Orders tab, 2 of 3", "Account tab, 3 of 3" | the same |
| `bad-no-current` | `home`, `orders`, `account` | "Home button", "Orders button", "Account button" | the same |
| all but `bad-no-current` | `focused` (Orders given DOM focus) | "Orders tab, 2 of 3" (expected) | the same |
| `bad-no-current` | `focused` | "Orders button" (expected) | the same |
| `good-navigation-bar`, `bad-no-bypass` | `opened` | "Orders selected tab, 2 of 3" (expected) | the same |
| `bad-order-changes` | `opened` | "Home tab, 2 of 3" (expected) | the same |
| `bad-no-current` | `opened` | nothing (expected); `after` shows that the capture was live | the same, and "Orders button" said again, which does not say that Orders is the current one either |
| all but `bad-no-current` | `after` | "Account tab, 3 of 3" | the same |
| `bad-no-current` | `after` | "Account button" | the same |

Whether VoiceOver says "navigation" as it enters the landmark is not known.
If it does, it will be added to the row where it is heard, and only there.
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
  The new screen's title is not said, and Android's pane title stays the
  first screen's ([FL-305](../flutter-limitations.md#fl-305)). With each
  destination a route of its own the title is said on Android, and focus
  goes to Back instead, on all three.
- **The new title on iOS, on the first way back.** With Orders opened from
  the bar by VoiceOver's moves, going back from the bar stops at the page's
  last text, "Activations: 0", and goes no further. Forward from there
  starts after the title. In `bad-no-bypass` the title met first is still
  "Home". So it was in twenty openings of twenty on the speech test's
  own path (`voiceover-ios_first_run.md`, `ios_back_swipe.txt`, and the
  committed transcript, `docs/evidence/I15/voiceover-ios.md`, which two
  runs gave alike). The next way
  back, after a walk forward, reaches the title and Back. The speech test
  accepts the whole page or this form on the first walk, and nothing else;
  on the second only the whole page.

  It is no Flutter limitation, because plain UIKit does the same
  (`ios_change.txt`). Where a UIKit page's views are replaced, the way back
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
  measured on a real device. In another probe Orders was touched
  before it was opened, and the title was reached in seven openings of
  seven (`ios_back_tap.txt`); that the touch is the reason is not shown.
- **Tab and a page that scrolls.** Without a `FocusTraversalGroup` round
  the page, Tab goes to the bar before the page's last controls once the
  page has scrolled ([FL-422](../flutter-limitations.md#fl-422)). The
  examples have the group.
- **The arrow keys** move between the destinations on Android and iOS and
  do nothing on the web (FL-852).

**Not done yet.** Web VoiceOver (section 6.1). A `NavigationBar` with a
badge or a disabled destination. Right-to-left. How well keyboard focus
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
- The rail is not a good example, by the technique checklist.
- No role is given to a control by hand. The measurement of it is in FL-563.
- Text ready for C07's entries, to be put in once C07 is on `main`:

  - FL-850, in its status: "For `NavigationBar` asserted by I15's widget
    tests ("what a screen reader comes to, in order"),
    `I15NavigationStructureTest.eachScreenInTheTreesOrder` and I15's
    TalkBack and VoiceOver walks, whole utterances." At its end: "The same
    in I15, whose `good-navigation-bar` is a limitation on Android for it:
    the Compose reference asks for list semantics and "Tab". A
    `BottomNavigationBar` is said the same (I15's probe, p13). A
    `NavigationDrawer`'s destinations are in a list (p11, the tree only),
    and have no role."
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
