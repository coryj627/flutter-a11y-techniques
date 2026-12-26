# I16 probe: a breadcrumb trail from Flutter's own parts

Run on 2026-12-24, Flutter 3.47.5, before the I16 examples were final. The
fixture is `probe.dart.txt`, a second entry point and not part of the app:
twenty-two fixtures, `p01` to `p22`, one per route. Each screen has a title,
"Before", one trail or one control, "After", and "Pressed", which counts what
the app was told to do. `/dest` is where the links go; it shows how often the
app itself opened it.

A trail is Home and Garden as `TextButton`s and Watering cans as text, in a
list in a navigation landmark labelled "Breadcrumb", with a chevron after each
button. The table says what is different.

| # | The trail or control |
| --- | --- |
| p01 | The current page as text, a node of its own in its list item |
| p02 | p01 with the text merged into its list item |
| p03, p04 | p01 with `selected: true` on the text; p02 with it on the item |
| p05, p06 | The current page as a `TextButton`; the same with `selected: true` |
| p07, p08, p09 | p01 with no landmark and no name; the landmark with no name; the name with no landmark |
| p10, p11 | A `TextButton` alone; the same with `isSemanticButton: null` |
| p12, p13 | `Semantics(link: true)` merged with p11, with an address; with none |
| p14 | The link round p11, not merged, with an address |
| p15 | The link merged with p10, with an address |
| p16 | C03's `MaterialLink` |
| p17, p18 | p01 with "/" as text between the crumbs; with nothing between them |
| p19 | p01 in 200 pixels, where it wraps |
| p20 | p01 with `CupertinoButton` and `CupertinoIcons.forward` |
| p21 | p01 with no list |
| p22 | A second navigation landmark, with no name, before p01 |

`crumbs_control.html` is plain HTML read beside it: a `nav` of an `ol` of
links, with the current page as text, and with `aria-current` as `page` and
as `true` on a `span`, a link and the item.

How each platform was looked at, and the raw output:

- **Web**: Chromium on macOS, the probe's release build, with a throwaway
  Playwright spec (`i16_probe.spec.js.txt`, `i16probe.config.js.txt`): the
  elements with their roles and `aria-` attributes, Chromium's accessibility
  tree, and where Tab goes; for p10 to p16 also what a mouse click, a DOM
  click, Enter and Space open, with the address, the history's length, what
  the page shows, and the same after Back. Output: `web.txt`. A key's or a
  click's line reads "before -> after -> back".
- **Web, round 2** (`probe_links.dart.txt`, `i16_links.spec.js.txt`, output
  `web-links.txt`): what else in the SDK could make a crumb a link. q01 to
  q12, one control each, and a trail of links in an app whose pages follow
  the address. The spec's section 4.1 has the results in a table.
  Not covered: any screen reader, how focus looks, Android and iOS, and the
  Widgetbook.
- **The Widgetbook**: `i16_widgetbook.spec.js.txt`, run once on the finished
  examples (4 passed). In each example the shop opens, Garden and Home go up,
  and Back leaves the shop, with the Widgetbook's page and address as before.
- **Android** (Android 17 emulator): `ProbeI16Test.kt.txt`, run by
  `probe_android.py.txt`. The tree of p01 to p21 (`android-tree.txt`), and
  what TalkBack says at each stop (`android-talkback.md`; the stops are listed
  in `android-talkback-markers.txt`). p16 and p19 were not walked.
- **iOS** (iPhone 17 simulator, iOS 27.2): `ProbeI16UITests.swift.txt`, run by
  `ios_probe.sh.txt`. The tree of p01 to p21 and, in the "VO" lines, what
  VoiceOver says from the title to the end (`ios.txt`). p16 and p19 were not
  walked.
- `android_320x640.sh.txt` runs I16's committed Android tests at 320 by 640:
  5 tests, none failed, `talkBackWalk` skipped there
  (`android_320x640.txt`).

- `web-voiceover-first-recording.md` is not of the probe app: it is the first
  recording of I16's own web VoiceOver walk (2026-12-25), which failed. The
  hint "You are currently on a selectable list item." was not yet allowed, and
  three attempts stopped on the tooltip of Back before their first row. The
  next one, of the same day, passed: `docs/evidence/I16/voiceover-web.md`.

What was not measured of the probe app: VoiceOver on the web.

The results are in FL-013, FL-019, FL-201, FL-221, FL-315, FL-320 and FL-840 of the
[limitations log](../../../flutter-limitations.md), and in the
[spec](../../../specs/I16-breadcrumb.md), sections 2 and 7.
