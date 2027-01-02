# Batch 10: the plan, brought up to date

Written on 2027-01-01, on `main` at aff4c016, Flutter 3.47.5. It updates
batch 10 as laid out on 2026-11-13 in
[slice-review.md](slice-review.md#5-batches-for-the-remaining-98-entries),
the [batch 0 probes](coverage-inventory.md#5-batch-0-probes-of-the-27-unknown-entries)
and epic 47. Where they differ, this page is the newer one.

What is built: 75 of the 102 entries, batches 1 to 9. What is left is this
batch: 7 techniques and 18 limitation entries. I11 and I17 get no entry.

"Expected" below is a forecast from the evidence named beside it. Each
entry is still probed before anything is asserted, and a measurement wins.

## 1. Gaps between the finished work and the old plan

| # | The old plan says | The finished work shows | Change |
| --- | --- | --- | --- |
| G1 | The workaround kind comes first; if the probe fails, no kind is needed (issue 48) | Both cannot be first. The kind touches the catalog model, the app, the Widgetbook, `tool/doc_code.dart`, the register and three doc tests | Probe first, then the kind, and only if the probe succeeds |
| G2 | Batch 0 found embedded HTML "not reachable from the page DOM" (issue 48) | The probe recorded only the wrapper ([FL-026](flutter-limitations.md#fl-026)). The web engine points at the content with `aria-owns`, and its source says Safari does not support that (`semantics/platform_view.dart`) | The question is open. The probe reads the embedded element, in Chromium and WebKit, by tree, keyboard and VoiceOver |
| G3 | S07 applies on the web | I15 and I16 measured the navigation landmark on all platforms ([FL-019](flutter-limitations.md#fl-019)). `SemanticsRole` has no search, one of the APG's eight landmarks. It has no banner either, but on the web a container with `header: true` is one ([FL-900](flutter-limitations.md#fl-900), measured in S07; this line first said that there was none) | Expected on the web: limitation, for the search alone. Reuse I15's and I16's findings; probe the other roles |
| G4 | V04: iOS only, and no image can be kept out of inversion | V12 measured `invertColors` following colour inversion on Android while the app ran, though its documentation says iOS only. `Image` reads the flag and inverts its own paint to match; `RawImage` and `DecorationImage` have an `invertColors` parameter for it and do not read the flag themselves (source read: `widgets/image.dart`, `widgets/basic.dart`, `painting/decoration_image.dart`). On the web the flag is never set ([FL-501](flutter-limitations.md#fl-501)) | Android and iOS: to measure, on the screen's pixels: an `Image`, and a `DecorationImage` with the parameter and without. V12's iOS Settings harness is reused. [FL-025](flutter-limitations.md#fl-025) is corrected |
| G5 | C15's menu roles "were not probed" | C14 measured them: no widget says that its button opens a menu ([FL-775](flutter-limitations.md#fl-775)), `MenuAnchor` gives no menu roles ([FL-776](flutter-limitations.md#fl-776)), Back pops the screen ([FL-481](flutter-limitations.md#fl-481)), and nothing makes a group one Tab stop ([FL-791](flutter-limitations.md#fl-791)) | Expected: limitation on all three. Flutter's `MenuBar` only; roles are not added by hand |
| G6 | C19 applies on the web | No row header role in `SemanticsRole`. `DataTable` draws its sort arrow and passes nothing about the sort to semantics (`material/data_table.dart`, source read) | Probe both. Expected on the web: limitation if either is required by a source |
| G7 | I05 is custom actions | I13 handed `Dismissible` to I05. It gives no named action, such as "Delete". Its `GestureDetector` does give the semantic scroll actions of its axis, and one of those is a drag of 80% of its size, past the default threshold of 40% (source read: `widgets/dismissible.dart`, `widgets/gesture_detector.dart`, `rendering/proxy_box.dart`). I13 also measured the list's own actions missing on the web ([FL-810](flutter-limitations.md#fl-810)) | `Dismissible` is in I05's scope. Probe on each platform whether its scroll actions are exposed, what the screen reader says of them, and whether one dismisses the item, before any limitation is written. Good examples also offer a visible control |
| G8 | I06 is to be probed | C03 to C06 already use `onTapHint` and have TalkBack's words for it. C06 found a label that stays stale after a merge | Start from those transcripts; probe the long press and the stale label |
| G9 | S18: iOS to verify | S16 measured that VoiceOver takes a marked part out of its sentence, not whether it sounds different ([FL-020](flutter-limitations.md#fl-020)). 3.1.6 is AAA | Say what was heard in words only. If the sound cannot be captured, iOS is "not verified" |
| G10 | C24's nearest control is slider semantics; C25's is a progress role | The rule since 2026-11-21 is Flutter's own widget first. C26 measured the default progress value ([FL-027](flutter-limitations.md#fl-027)) | C24 uses `Slider`, C25 `LinearProgressIndicator` |
| G11 | A limitation entry is "a short doc" | Limitation on all three platforms is common by now (C14, F12 to F17), and each of those has good and bad examples and the full evidence. TEC-4 and the checklist make no exception | The doc may be short. The checklist applies in full |
| G12 | No limits on CI | The iPhone shards took 83 to 117 minutes of 140 on 2026-12-31, the slowest Android shard 50 of 85, with 75 classes | Seven more classes should fit. Add a shard to each before the 18 entries: at 100 classes the iPhone ones would pass 140 |
| G13 | Nothing on the merge rule | Codoki's "Safe to merge" is needed again from 2027-01-01 | `parallel-work.md` corrected |
| G14 | Nothing on test tools | Wave 8 left shared web VoiceOver listeners, a rule against one-read focus checks on Android, and a `defer` for VoiceOver on iOS | New tests use those, and are not copied from techniques older than wave 8 |

Found in the review and outside this batch: the issues of F04, F05 and F11
to F18 are still open although all ten merged by 2026-12-21.

## 2. Rules for every entry

1. Flutter's own widget, through its documented parameters. A gap is a
   limitation entry, not something to build.
2. A requirement that a platform cannot meet makes that platform a
   limitation. The owner confirms each such status before the merge.
3. A workaround (D32) is web only, labelled, needs no plugin, and is shown
   only after passing the same tests as an example.
4. Limitation ids: wave 9 takes FL-900 to FL-999, wave 10 FL-070 to FL-099.
   The blocks are below. Most of wave 10 extends an entry that exists
   (FL-021, FL-025, FL-026) and needs no new id.
5. One entry is one pull request, through every gate in the
   [checklist](technique-checklist.md).

## 3. Order of work

### Stage A: before the limitation entries that may show a workaround

Issue 48: the `HtmlElementView` probe, then the third example kind if the
probe succeeds. Ids FL-070 to FL-074. It can run beside stage B.

### Stage B, wave 9: seven techniques

Two at a time, in this order: entries with the most evidence first, and no
two at once that change the same limitation entry.

| Entry | Ids | Android | iOS | Web | Start from |
| --- | --- | --- | --- | --- | --- |
| S07 Landmarks and regions | FL-900 to 909 | limitation | limitation | limitation expected (G3) | I15, I16, FL-019, FL-310 |
| I06 Action labels | FL-910 to 919 | applies | limitation | limitation | C03 to C06, S15 |
| I05 Custom accessibility actions | FL-920 to 929 | applies | applies | limitation | I13, S10's p14, FL-022 |
| C19 Data table | FL-930 to 944 | limitation | limitation | to measure (G6) | V06's table, C27, FL-024 |
| C15 Menubar | FL-945 to 959 | limitation expected | limitation expected | limitation expected | C14, C16, FL-023 |
| V04 Inverted colours | FL-960 to 969 | to measure (G4) | to measure (G4) | limitation | V12, V02, FL-025 |
| S18 Pronunciation | FL-970 to 979 | applies | to measure (G9) | limitation | S16, FL-020 |

### Stage C, wave 10: eighteen limitation entries

Grouped so that each group shares a probe. "Closest" is the closest
achievable example, from Flutter's own widgets.

| Group | Entry | Closest | Workaround to try |
| --- | --- | --- | --- |
| 1. Text | S19 Inline text semantics | The meaning in words, `Text.rich(semanticsLabel:)` | `del`, `ins`, `em` |
| | S20 Block text structure | Headings, and a quotation introduced in words | `blockquote`, `pre`, `hr` |
| | C31 Math content | The formula in words (S02) | `math` |
| 2. Structures | C20 Interactive grid | `DataTable` with buttons in its cells (C19) | `role="grid"` |
| | C22 Treegrid | `DataTable` with an indented, worded level | `role="treegrid"` |
| | C21 Tree view | Nested `ExpansionTile`s (C06) | `role="tree"` |
| | C23 Feed | Cards, each with a heading (C18) | `role="feed"` |
| 3. Values | C24 Window splitter | `Slider` (F10, I07) | `role="separator"` |
| | C25 Meter | `LinearProgressIndicator` and its value as text (C26) | `meter` |
| 4. iOS features | I09 Magic Tap | A visible Play and Pause button | none |
| | I10 Rotor | Headings with levels (S05) | none |
| | S21 Custom content | The detail on the screen, or in a disclosure (C06) | none |
| | V08 Large content viewer | Text that scales; a tooltip on a long press (C16) | none |
| | V10 Reduced transparency | Opaque surfaces for everyone | none |
| | V11 Button shapes and borders | `OutlinedButton` in place of a bare `TextButton` | none |
| 5. Embeds | C28 Maps | The places as a list | none (D30) |
| | C29 Video and audio | A transcript; `autoPlayVideos` read (V12) | none (D30) |
| | C30 Embedded web and platform views | `HtmlElementView` for content, web only (D31) | not one: it is the subject |

Group 2 waits for C19. Groups 1 to 3 wait for stage A. Groups 4 and 5 wait
for neither. Ids FL-075 to FL-099 are given out one at a time on request.

### Stage D: closing the batch

The notes of both waves, the inventory's columns brought to the measured
statuses, the full device and transcript run on `main`, and the epic.

## 4. What only the owner can settle

- Each "limitation" platform status of the seven techniques, before its
  merge (rule 2). The eighteen entries were settled by D7 and D30 to D32.
- One more shard for iPhone and for Android before stage C (G12). GitHub
  runs at most five macOS jobs at once here, so with five iPhone shards
  only one pull request at a time gets its iPhone tests. Moving CI to
  Namespace (issue 194) is the other way out.
