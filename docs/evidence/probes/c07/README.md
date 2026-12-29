# C07 Tabs: probe

Flutter 3.47.5, 2026-12-24. What Flutter's tab widgets give to the
accessibility tree, the keyboard and the screen readers, before the
examples were settled. The throwaway app was `lib/probe.dart` (kept here as
`probe.dart.txt`), one route per fixture: a "Before" button, the fixture,
an "After" button, and lines that say which panel is open and what has
keyboard focus. Each panel has a heading, two texts and a button.

| Fixture | What |
| --- | --- |
| p01 | `TabBar` and `TabBarView` as they are, each page in a `SingleChildScrollView` |
| p02 | p01, each page in `Semantics(label:, explicitChildNodes: true)` |
| p03, p04 | p01 and p02 with the heading made by `header: true` |
| p05 | p02 with `Semantics(button: true)` in each `Tab.child` |
| p06, p07 | p02 with `Semantics(label: 'Project')` round the bar, without and with `container: true` |
| p08 | Scrollable icon tabs, a badge's count in the name ("Messages, 3 new") |
| p09 | p08 with the count as `Semantics(value: '3 new')` |
| p10 | `NavigationBar` |
| p11 | `CupertinoTabBar` |
| p12 | `TextButton`s used as tabs |
| p13 | The panel alone, outside a `TabBarView` |
| p14 | p02, pages that do not scroll |
| p15 | `Semantics(explicitChildNodes: true)` round each page, no name |
| p16 | p01, pages that do not scroll |
| p17 | p02, the second text tab with the count as `value` |
| p18 | p02, a visible label and the bar in `Semantics(container: true)` |

Native controls: `html` (`tabs_control.html.txt`, APG's manual tabs in
plain HTML), `native` on iOS (a `UITabBar`, `SceneDelegate.swift.txt`), and
n01 and n02 on Android (`ProbeNativeActivity.kt.txt`: a `TabHost`, and
views given a tab's role description and collection info by hand).

| File | What it holds |
| --- | --- |
| `probe.dart.txt` | The probe app |
| `probe_test.dart.txt`, `flutter_test.txt` | Widget tests: every fixture's semantics tree and keys, as Android and as iOS |
| `c07_probe.spec.js.txt`, `c07probe.config.js.txt`, `web.txt` | Chromium: every fixture's tree (as Playwright's ARIA snapshot), attributes and keys |
| `ProbeC07Test.kt.txt`, `ProbeNativeActivity.kt.txt`, `AndroidManifest.debug.xml.txt`, `probe_android.py.txt` | The Android probe |
| `android-tree.txt`, `android-talkback.md`, `android-talkback-markers.txt` | Its output: tree and keys, TalkBack's speech, the log of the walk |
| `ProbeC07UITests.swift.txt`, `SceneDelegate.swift.txt`, `ios_probe.sh.txt` | The iOS probe |
| `ios.txt` | Its output: tree and keys, then VoiceOver's speech. The first speech run ended after the native bar, because the argument that opens the native screen was still set when the next fixture was opened; the second run put that right and moved the native bar to the end |
| `android_320x640.sh.txt`, `android_320x640.txt` | Not the probe: `C07TabsTest` at CI's emulator size, 320 by 640 at 160 dpi |

What it settled: FL-850 to FL-854 in the
[limitations log](../../../flutter-limitations.md), and where a badge's
count goes (C07's spec, section 7).

The first Android run gave the tree and the keys; its TalkBack part stopped
on n01, because the probe looked for a native tab's name on the tab and not
on the text inside it. The second run is TalkBack only, with the native
screens last. On p09 and p17, where the count is the tab's value, the
second tab was not heard; the probe looked for the wrong name ("Messages",
where Android has "3 new, Messages"). TalkBack on the value form was not heard.

The swipes sent with `input swipe` (rows `-swipe-1` to `-swipe-9`) did not
move TalkBack's focus on any screen, so TalkBack was not heard on the
panels here; C07's own walk puts its focus on them. After a click on the
second tab TalkBack's focus stayed on the tab, but in p11
(`CupertinoTabBar`) it went to the screen's Back button; on iOS VoiceOver
read "Back Button" there too.

## Second round (2026-12-24, after the first review)

Two questions the first round had not asked.

**Does the documented list role make the tabs a list off the web?**
(`probe_list.dart.txt`.) C07's visible label and bar in one
`Semantics(container: true)`, with `role: SemanticsRole.list` on it:

| Fixture | What |
| --- | --- |
| q01 | The role, round three fixed tabs |
| q02 | The role, round three tabs with `isScrollable: true`, which fit |
| q03 | The role, round five icon tabs with `isScrollable: true`, wider than the screen |
| q04 | No role, three fixed tabs (control) |
| q05 | The role, round three text buttons, each in a `SemanticsRole.listItem` (control: the shape S08 and F14 use) |
| q06 | The role, round three text buttons, with no list items |

Not in this shape. On Android the container is an `android.widget.ListView`
in q01, q02 and q03, and TalkBack says "Project Fern / List" on it (q04:
"Project Fern"). On the tabs it says the same in q01 to q04, "selected. /
Overview Tab 1 of 3", never "In list", whether its focus comes from the
group or from "Before", and nothing on the way out. In q05 and q06 the first
button is "Overview / Button. In list Project Fern" and "After" is "After /
Out of list Project Fern", so the role, the name and the capture work. On
iOS VoiceOver reads all six as it does without the role; q03 has the stop
with no speech of FL-855. So C07 does not use the role (FL-850).

q05 and q06 differ from the others in more than what is in them: in q01 to
q03 the container has one child, the bar, because the label is merged into
it, and in q05 and q06 three (`android-list-tree.txt`). TalkBack's published
source (`CollectionState.java`, `shouldEnter`) does not enter a list with no
collection information and one child or fewer, which would explain all six.
A container with a second child, the label a node of its own, was not tried.

**What rests on a run of its own** (`probe_more.dart.txt`, output in
`more.txt`):

- r01 and r02: an identifier inside a `Tab` turns its name round on Android
  and iOS, "Tab 1 of 3" then "Overview", and one round a page's content
  parts the content from the panel. Without them neither happens.
- r03, r04 and r06, at 320 by 640 in Chromium, which has the real font: at
  200% text a fixed bar gives "Overview" 64 of the 114 pixels it needs and
  "Activity" 64 of 92; `isScrollable: true` gives each its whole width, and
  so does a fixed bar at 100%.
- r02 and r05: at a phone's width and at 800, Right on the last tab and Left
  on the first stay there, in a `TabBar` and a `NavigationBar` alike, with
  the page margin of 16 and nothing further left. (C07's own widget tests
  drive a window where Back is further left, and focus goes to it.)

| File | What it holds |
| --- | --- |
| `probe_list.dart.txt`, `probe_list_test.dart.txt`, `flutter_list_test.txt` | The app, and each fixture's semantics tree in a widget test |
| `ProbeC07ListTest.kt.txt`, `probe_list_android.py.txt` | The Android probe: tree, and TalkBack's focus put on each item in turn |
| `android-list-tree.txt`, `android-list-talkback.md`, `android-list-markers.txt` | Its output |
| `ProbeC07ListUITests.swift.txt`, `ios_list_probe.sh.txt`, `ios-list.txt` | The iOS probe: the elements and a VoiceOver walk |
| `probe_more.dart.txt`, `probe_more_test.dart.txt`, `c07_probe_more.spec.js.txt`, `c07probe_more.config.js.txt`, `more.txt` | The app, its widget tests and web spec, and what they printed |

## A panel that opened by itself on CI

Run on 2026-12-28 on the local emulator (Android 17, `wm size 320x640`,
`wm density 160`, which is CI's screen). In run 52393602126, shard 2,
`tabStopsAndArrowKeysInGoodMaterial` found "Showing: Activity" before any key
that opens a tab had been sent. No recording was made, so what follows is the
likely cause, not one seen on CI.

- `openExample` waits a second for the example's last line. If it is not there,
  it scrolls the first view that scrolls, to bring the line into view.
- `good-material` fits this screen, so its page does not scroll. The first and
  only view that scrolls is the `TabBarView`, and one scroll opens Activity. In
  `good-scrollable-icons` the first is the tab bar, and in `bad-panel-merged`
  the page itself: there the panel stays. In CI's run those two passed.
- So a screen that comes up between the end of the wait and the look for a view
  is scrolled to its second panel. With the wait taken as ended and three
  seconds before the look, that happened in 6 of 6 openings. When the helper
  looked for the line once more before it scrolled, it happened in 0 of 6. By
  itself it did not happen here, in 29 openings with first waits of 100 to
  1,500 ms. Most of those say little: from the second on, the screen before
  was the same example, and UiAutomator waits for the app to be idle before
  each look, which makes a short wait longer.

`TechniqueTest.kt` now looks once more. The probe and its output:
`android_open_scrolls.kt.txt`, `android_open_scrolls.txt`.

The tab bar of `good-scrollable-icons` came next. In run 52455605909, shard 2,
on 2026-12-29 and without this change, `theGroupIsNamedByTheVisibleLabel` did
not find the Overview tab in the group. CI made no recording of this one
either. On the local emulator the same day, at the same size:

- When the helper scrolled the tab bar as above, Overview left the
  accessibility tree and People came into it, in 6 of 6 openings.
- When it looked for the line once more first, all was as without a scroll,
  in 6 of 6: Overview was in the group.

So the same change mends this one, if it was the cause. The probe and its
output: `android_open_tab_bar.kt.txt`, `android_open_tab_bar.txt`.
