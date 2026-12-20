# F15 probe: what Flutter's widgets for a text field with suggestions give assistive technology, and what the keyboard does with them

Run on 2026-12-19, Flutter 3.47.5, before any F15 test was written. The
fixture is `probe.dart.txt`, a second entry point and not part of the
app. Each fixture is a `Scaffold` with a button "Before pNN", the field
(named "pNN Destination" where it has a name of its own), room for its
list, a button "After pNN", then lines the tests read: "pNN chosen: …"
(from the widget's `onSelected`), "pNN text: …" (the field's text, from
its own `onChanged` or controller), "pNN open: …" (from the widget's own
callbacks, where it has them) and "pNN focus: …" (what has Flutter's
keyboard focus, printed with `debugPrint` on every change). The
suggestions are eight cities, those that contain the typed text: "l"
gives Lisbon, London and Lyon, "lo" London alone, "lx" none.

| # | Fixture |
| --- | --- |
| p01 | `Autocomplete`, as its sample (its default field, no label) |
| p02 | `Autocomplete`, `fieldViewBuilder` building a `TextFormField` with `InputDecoration(labelText:)` |
| p03 | `RawAutocomplete`, as its sample (options as `ListTile`s in a `GestureDetector`), with p02's labelled field |
| p04 | `DropdownMenu`, `label:`, `enableFilter: true`, `requestFocusOnTap: true` |
| p05 | `DropdownMenu`, `label:`, `requestFocusOnTap: true` (`enableSearch`, its default) |
| p06 | `DropdownMenu`, `label:`, its defaults |
| p07 | `SearchAnchor.bar` with a `suggestionsBuilder` of `ListTile`s |
| p08 | `CupertinoSearchTextField` with a filtered list of `CupertinoListTile`s under it (hand-built; measured, not a candidate) |
| p09 | p02 with a count line, "pNN 3 suggestions", in `Semantics(container: true, liveRegion: true)` (hand-built; measured, not a candidate) |
| p10 | p02 with `TextFormField(onEditingComplete: () {})` |
| p11 | p04 with `showTrailingIcon: false` |
| p12 | p11 in `MergeSemantics(Semantics(identifier:))`, as the project's `TestId` builds it |

How each platform was looked at, and the raw output:

- Widget tests, as Android and as iOS, each with
  `MediaQuery.supportsAnnounce` true (as iOS and the web report it) and
  false (as Android reports it, FL-018): `probe_test.dart.txt`
  (`flutter_test.txt`, lines `F15FT`): the semantics nodes closed, after
  "l" typed and after each key; the announcements sent
  (`takeAnnouncements`); what has keyboard focus, what is chosen, and how
  many suggestion nodes are in the tree after each key; `popRoute` with
  the list open.
- Web: Chromium, Playwright, `probe_f15.spec.js.txt` with
  `probe_f15.config.js.txt`, against `flutter build web -t lib/probe.dart
  -o build/web_probe` (`web.txt`, lines `F15WEB`): every attribute of the
  field's and the list's elements, and Chromium's accessibility tree for
  them; the Tab order; everything Flutter wrote to its announcement
  elements (a `MutationObserver`); DOM focus and the app's lines after
  each key; a click on London; the browser's Back. The two controls,
  measured the same way in the same spec: `datalist`, a labelled
  `<input list>` with a `<datalist>`, and `apg`, the APG's combo box with
  list autocomplete (role, `aria-expanded`, `aria-controls`,
  `aria-activedescendant`, options, and a polite status "3 results
  available."). `web.txt` was written before p11 and p12 were added;
  `web_enter.txt` (Enter, then Tab, Shift+Tab or a letter, on p02, p04
  and p10) and `web_tab.txt` (`probe_f15_tab.spec.js.txt`: Flutter's
  focus, as the probe prints it, and DOM focus after each Tab, on p04,
  p11 and p12) are from the build that has them.
- Android: the Android 17 emulator, `ProbeF15Test.kt.txt` run with
  `probe_android.py.txt` against a debug build of `probe.dart`, under the
  device lock: `tree` (every node of the field and its suggestions in
  every window, closed, after a click on the field and "l" typed, and
  after the click action on London: `android-tree.txt`), `keys` ("l",
  then each key sequence with `input keyevent`, and the app's lines
  after each; the Back key with the list open: `android-keys.txt`) and
  `talkBack` (TalkBack on; its focus on the field, "l", "o", Delete, "x",
  Delete typed, its focus on each suggestion, the click action on
  London, the global Back with the list open: `android-talkback.md`,
  what TalkBack said between the markers, and
  `android-talkback-markers.txt`). The run was made with the build of
  `p01` to `p10` (`p11` and `p12` came after it), and each test stopped
  at `p06`, a `DropdownMenu` with its defaults, which has no editable
  node off the web (as F13 found, FL-643, recorded in F13):
  `android-run.txt`. So Android has `p01` to `p05`; the F15 Android test
  measures `p11`'s form, `good-dropdown-menu`, itself.
- iOS: the iOS 27 simulator, `ProbeF15UITests.swift.txt` run with
  `ios_probe.sh.txt`, with the same build of `p01` to `p10`: `testTree`
  (the elements before and after a tap on the field and "l" typed, then
  a tap on London), `testKeys` (each key sequence with `typeKey`, Escape
  as Command+period) and `testVoiceOver` (VoiceOver on: a tap on the
  field, a double tap, "l", "o", Delete, "x", Delete typed, with every
  utterance heard for five seconds after each; the moves forward from
  the field; a tap and a double tap on London), all in `ios.txt`.
  `testVoiceOver` stopped after `p07` (`p06` has no field to tap; `p08`'s
  London was not hittable after the moves).

## What each widget gives

By requirement of the spec (`docs/specs/F15-combobox-autocomplete.md`,
section 4). "Ac" is `Autocomplete` with a labelled field (`p02`, `p10`),
"DM" an editable `DropdownMenu` (`p04`, `p11`).

| Req | Android | iOS | Web |
| --- | --- | --- | --- |
| R1 name | Ac, DM: the label is the `EditText`'s hint, "p02 Destination", read by TalkBack | Ac, DM: the text field's label | Ac, DM: the `<input>`'s `aria-label` |
| R2 combo box role | none: an `EditText`, `canOpenPopup` false (FL-660) | none: a text field (FL-660) | none: an `<input>` with no role, `aria-haspopup` or `aria-autocomplete` (FL-660); the `datalist` control is a `combobox` |
| R3 list showing | Ac: no expanded state (FL-661). DM: collapsed, then full; TalkBack "collapsed", then "fully expanded" | Ac: nothing (FL-661). DM: a hint, "Collapsed", that the widget writes for iOS (FL-260: no state) | Ac: nothing (FL-661). DM: nothing (FL-665); the APG control has `aria-expanded` |
| R4 suggestions announced, with a count | no announcement, for either (FL-663, FL-018); TalkBack read DM's suggestions after the field's "fully expanded" (`android-talkback.md`, `p04`, `p05`) | Ac: "Search results found", "No results found" as the list appears and empties, nothing as it narrows; DM: nothing (FL-663) | Ac: the same two, written to Flutter's polite live region (VoiceOver in Chromium read neither in F15's later walk, FL-663); DM: nothing (FL-663); the APG control says "3 results available." |
| R5 arrow keys, suggestion reached said | Ac: Down moves a highlight only; focus stays in the field, no suggestion focused or selected (FL-662). DM: Down writes the entry into the field | the same as Android | Ac: the same, no `aria-activedescendant` (FL-662). DM: the same as Android |
| R6 Enter chooses, focus stays | Ac: Enter chooses the highlighted suggestion, or the first with none; with `onEditingComplete` given (`p10`) focus stays in the field, without it it goes to no control (FL-461). DM: Enter chooses, focus goes to no control (FL-461); with its entries made in `build`, Enter chooses nothing (FL-667) | the same as Android | the same, but with `onEditingComplete` given the browser's focus still leaves the `<input>` for `flutter-view`, so a letter typed next is lost (FL-664) |
| R7 Escape | Ac, DM: closes the list, the text and focus as they were | the same | the same |
| R8 touch and screen reader activation | Ac, DM: the click action on London chooses it; TalkBack's focus then goes to Back (FL-668) | a tap and VoiceOver's double tap choose; VoiceOver then reads the field's new text and goes to Back (FL-668) | a click chooses |
| Back | the first Back hides the soft keyboard, the list still open; the second leaves the screen (FL-481) | no Back key | the browser's Back leaves the screen with the list open (FL-481) |

`SearchAnchor` (`p07`) opens a view of its own, with nothing announced
and no key choosing; `CupertinoSearchTextField` (`p08`) has no list of
its own, the one under it being hand-built; `RawAutocomplete` (`p03`)
is `Autocomplete` with options that are not buttons.

## Controls

- `<input list>` with a `<datalist>`, in Chromium: a `combobox` named
  "Destination", `autocomplete="list"`, `hasPopup="listbox"`; no
  expanded state; nothing is written to a live region as the browser's
  own list of suggestions appears (`web.txt`, "datalist").
- The APG combo box: `combobox` with `expanded` false, then true with
  `controls` pointing at a `listbox` of three `option`s; Down puts
  `aria-activedescendant` on the option reached, which is
  `selected=true`; a polite status says "3 results available."
  (`web.txt`, "apg").

## SDK source read for each cause

- `widgets/autocomplete.dart`: `RawAutocomplete._announceSemantics`
  sends `searchResultsFound` or `noResultsFound`
  (`WidgetsLocalizations`) only when the options go from none to some or
  back, and only where `MediaQuery.supportsAnnounceOf` is true; the
  highlighted option is `AutocompleteHighlightedOption`, an inherited
  value the options view draws, with no semantics; `DismissIntent`
  (Escape) hides the options.
- `material/autocomplete.dart`: the default options are `InkWell`s in
  `Semantics(button: true)`.
- `material/dropdown_menu.dart`: the field is in `Semantics(button:
  isButton, expanded: open, onExpand:, onCollapse:)`, with on iOS a hint,
  "Collapsed" or "Expanded"; `canRequestFocus()` is false on Android and
  iOS unless `requestFocusOnTap` is true; Down and Up move
  `currentHighlight` and write the entry's label into the field, focus
  staying in the field; Enter goes through the field's `onSubmitted`, so
  `TextField`'s default `onEditingComplete` then takes focus away
  (FL-461), and `DropdownMenu` has no parameter for it; `didUpdateWidget`
  drops the highlight when the entries are a new list (FL-667).
- `widgets/editable_text.dart`, `_finalizeEditing`: FL-461.
- Engine, web, `semantics/text_field.dart`: a text field's role is made
  `blank`, with no `Expandable` behaviour, so it never has
  `aria-expanded` (FL-665).

## After the probe: `TestId` round `Autocomplete` on Android and iOS

The examples first had `TestId` round their `Autocomplete`. In F15's
second device run its suggestions were in neither the Android nor the
iOS tree, while its own announcement said the list was open; the
`DropdownMenu`, in a semantics container, had its suggestions in both.
The failures, the cause in the framework source, and the widget test that
pins it are in `device-testid.txt` (FL-669). The examples now put the
identifier on a semantics container round every field.
