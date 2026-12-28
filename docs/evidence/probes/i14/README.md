# I14 probe: scrolling regions

Run on 2026-12-24, Flutter 3.47.5, before the I14 examples were settled.
The fixture is `probe.dart.txt`, a second entry point and not part of the
app. A line above the whole app, outside every scroll view, shows the
route, what has Flutter's focus (`f=`), the nearest scroll view round it
(`up=` V, H or none), how many views are on the route's primary controller
(`prim=`), the last key that reached Flutter and how many have (`key=`),
and the offset and extent of every scroll view (`V0` the outermost
vertical one, `V1` one inside it, `H1` a sideways one). It can run any
route of the real app under the same line, which is how V06's
`good-scrolling-table` was looked at as merged.

| Fixture | What it is |
| --- | --- |
| `a1`, `a2`, `a3` | A screen of text alone: the default; `primary: true`; a controller of its own |
| `a4`, `a6` | The same in Cupertino: `primary: true`; a controller of its own |
| `a7`, `a8`, `a9` | With a button under the text: own controller; `primary: true`; Cupertino, `primary: true` |
| `b1`, `l1` | A box of text on a page that scrolls, between two buttons; the same as a `ListView` |
| `b9` | The same box as the last thing on the page |
| `b2`, `b2g` | The box with a button after each part; in a `FocusTraversalGroup` |
| `b3` | Buttons in a sideways row |
| `b4` | The box of text in a `SelectionArea` |
| `b5`, `b5n` | A lazy list whose next button is item 20; the same, all of it built |
| `b6` | V06's table |
| `b7` | The same parts in a column, not in a box |
| `b4g` | `b4` in a `FocusTraversalGroup` |
| `b8` | The box of text in a `Focus` with a ring drawn by hand |
| `f1`, `f1c`, `f2` | `SelectableText` of six lines: with a `focusNode`; the same with `showCursor`; with no `focusNode` |
| `f3`, `f4` | A read-only `TextField` and a read-only `CupertinoTextField` of six lines |
| `d1`, `d2` | A sideways row of cards; the same in a right-to-left layout |
| `t1` to `t4` | A sideways row in a `RawScrollbar` with everything on; a `Scrollbar` always shown; a `Scrollbar` with `interactive` and a track; a `CupertinoScrollbar` |
| `t5` | Cards that are `ListTile`s, in a `RawScrollbar` |

| File | What |
| --- | --- |
| `probe.dart.txt` | The fixtures |
| `i14_probe.spec.js.txt`, `i14probe.config.js.txt` | The web probe (Playwright, Chromium; rounds 3 to 6 also WebKit) |
| `web1.txt` | Web, round 1: the keys at each stop, V06's table, the order of Tab, a key at the end of a box, and a plain HTML scroller |
| `web2.txt` | Web, round 2: `a7` to `a9`, `b9`, `b2g`, the app's own technique page, clicks on the track, and the wheel followed by `scrollIntoView` |
| `web3.txt` | Web, round 3, Chromium and WebKit: does the browser stop on the scroller itself |
| `web4.txt` | Web, round 4, Chromium and WebKit: a card cut by the edge of its view (FL-825, FL-564) |
| `web5.txt` | Web, round 5, Chromium and WebKit: the text widgets `f1` to `f4`, with `b1` as the control: their element, the order of Tab, and how far each key moves them |
| `web6.txt` | Web, round 6, Chromium and WebKit: the keys with focus on the `SelectionArea` (`b4`, `b4g`) and the hand-built `Focus` (`b8`), and which parts' text is in the page |
| `tab_after_scroll.spec.js.txt`, `web7.txt` | Web, round 7, Chromium and WebKit, on the app's own examples at 320 by 640: what Tab and Shift+Tab give focus to after the scroll keys and the wheel, and whether it is in view (FL-826), with Flutter's default policy and as committed |
| `page_tab_after_scroll_test.dart.txt`, `page_tab_after_scroll.txt` | The same on `PageScaffold`, in a widget test as macOS, by the keys and by the wheel: the default, and the callback on a group outside it only |
| `default_policy_phones.sh.txt`, `default_policy_phones.txt` | The same on both phones: the four FL-826 tests of each, run once on an app with Flutter's default policy in the examples. All eight failed |
| `text_keys_test.dart.txt`, `text_keys.txt` | The text widgets on the framework's Android and iOS key maps |
| `field_caret_test.dart.txt`, `field_caret.txt` | A read-only `TextField` on the same maps: where its caret is after Tab, and what the first keys do, with and without a selection in its controller |
| `selection_area_test.dart.txt`, `selection_area.txt` | A `SelectionArea` in a scroll view on the same maps, with and without a `FocusTraversalGroup` |
| `ProbeI14Test.kt.txt`, `android_probe.sh.txt`, `ProbeNativeActivity.kt.txt` | The Android probe, and a native screen to compare with |
| `android.txt` | Android: the keys (a hardware keyboard made with `uinput`), the order of Tab, native views, scroll actions, taps on the track, and V06's table at 320 by 640 |
| `android_talkback.py.txt`, `android-talkback.md`, `android-talkback-markers.txt` | TalkBack's "next" command, sent with its keyboard shortcut, through `b7`, `b1`, `d1` and the native screen: what was said, and where each view had scrolled to |
| `I14ProbeUITests.swift.txt`, `ios_probe.sh.txt`, `Native.swift.txt`, `build_native_ios.sh.txt` | The iOS probe, and a native app to compare with |
| `android_probe5.sh.txt`, `android5.txt`, `android-talkback5.md`, `android-talkback-markers5.txt` | Android, round 5: the text widgets, `b4g` and `b1` with hardware keys, then with TalkBack |
| `ios_probe5.sh.txt`, `ios5.txt` | iOS, round 5: the same with hardware keys and with VoiceOver's moves |
| `focus_pixels5.txt` | Round 5 on both phones: how many pixels of each box focus changes |
| `web-voiceover-first-recording.md` | The first recording of I14's web VoiceOver walk, which failed; below |
| `focus_off_back.spec.js.txt`, `focus_off_back.txt` | Web, Chromium, without VoiceOver, on the app's own examples: focus put by script on Back, the scroll view's element, `flutter-view` and the page's body; the keys and Tab from each; what a move of the pointer does; and what Playwright's snapshots mark as having focus (FL-827) |
| `ios.txt` | iOS: the keys, the order of Tab, taps on the track, and VoiceOver's moves through Flutter's and UIKit's boxes |
| `ios2.txt`, `ios_probe2.sh.txt` | iOS, second run: taps down the whole height of the track (`testTrackScan`), and the parts a VoiceOver move leaves out, with their frames, before and after a drag, in a `SingleChildScrollView`, a `ListView` (`l1`) and a UIKit scroll view (`testSkippedParts`) |
| `hidden_test.dart.txt`, `hidden.txt` | Every example laid out at 402 by 874 with Roboto as the font: the named elements hidden when it opens. Used to look for a committed iOS VoiceOver transcript that reads one (FL-823) |
| `c07_tab_test.dart.txt`, `c07_tab.txt` | How much of the last tab of C07 `good-scrollable-icons` is in view on an iPhone 17: 18 of 88 points, not hidden. That tab was read (FL-823's boundary) |

`ios.txt` has taps on the track that moved nothing in any of the four
bars. They missed: the bar is only the last few points above the next
button, and `ios2.txt` has the taps that hit it.

`web-voiceover-first-recording.md` was made on 2026-12-25 and gave Result
FAIL. No words were lost in it. Two rows failed in each of four examples in
Chromium, in all three attempts: on `booking` and `boarding` focus was no
longer on Back (FL-827). The walk of that time wrote "outside" for the
page's body and for `flutter-view` alike; it now names each. Playwright's
error files, which are not kept here, hold a snapshot of the page at the end
of each attempt, on `boarding`. None of those 12 marks an active element,
which is so when focus is on the body and in no other of the states tried
(`focus_off_back.txt`). In WebKit one opening of `good-material`, "group",
"Back button", was judged wrong, since only Chromium was allowed to name the
groups round Back, and one attempt at `good-sideways-cards` stopped before
its first row on a fault in how the walk waited.

Judged again by the walk as it is now, with "outside" read as the body, all
of its rows are right, and these verdicts change from wrong to right:
Chromium, `booking` and `boarding` of `good-material`, `good-cupertino`,
`bad-text-box` and `bad-own-controller`, all three attempts of each; WebKit,
`good-material-opened`, attempt 1. This recording shows that "outside" was
the body on `boarding` only. Read as `flutter-view`, those 24 would stay
wrong. The second recording, made the same day by the walk as it is now,
read the body on both rows of each of the four examples, and passed with no
attempt repeated (`docs/evidence/I14/voiceover-web.md`). WebKit said
"group" before "Back button" in all three of its openings there.

`focus_off_back.txt` is put together from several runs of the parts of
`focus_off_back.spec.js.txt`. One combination of part 2 is missing from it:
`bad-text-box`, the pointer over the text and then the scroll view's
element, where that run failed.

What was seen is in the spec, section 7, and in the limitations log
(FL-820 to FL-827).
