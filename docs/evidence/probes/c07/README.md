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
