# Spec: F15 Combobox and autocomplete

Status: Draft 1 (2026-12-19), written with the build. Wave 6, remaining
forms. Flutter pin: 3.47.5.

A combo box is a text field with a list of suggestions that changes as
the user types, from which one can be chosen. Left to others:

| Left out | Owner |
| --- | --- |
| Choosing one value from a fixed list, with no typing: a select, a picker, a listbox (`DropdownButton`, `DropdownMenu(selectOnly: true)`, `CupertinoPicker`) | F13 Select, picker, and listbox |
| Choosing several values | F14 Multi-selection list |
| The platform's own autofill of a field (`autofillHints`) | F04 |
| A text field's label in general | F01 Text fields and labels |
| What closes something shown over the screen, in general | [I08 Dismiss and escape](I08-dismiss-and-escape.md) |
| A full-screen search with its own results page | Not built (section 5) |

## 1. Rule

A combo box's field has a name, says that it is a combo box with a list
of suggestions, and says whether the list is showing. When suggestions
appear, or change, the user is told, with how many there are. The arrow
keys move through the suggestions while keyboard focus stays in the
field, and the suggestion reached is said; Enter chooses it, the field
shows it, and focus stays in the field; Escape closes the list. A
suggestion can also be chosen by touch, and with a screen reader's own
activation.

## 2. Platforms

| Android | iOS | Web |
| --- | --- | --- |
| Limitation: the field is a plain text field ([FL-660](../flutter-limitations.md#fl-660)); `Autocomplete` has no expanded state ([FL-661](../flutter-limitations.md#fl-661)); the suggestion the arrow keys reach is not conveyed ([FL-662](../flutter-limitations.md#fl-662)); nothing says how many suggestions there are, and for `Autocomplete` nothing says that any appeared, while TalkBack reads a `DropdownMenu`'s once as its list opens ([FL-663](../flutter-limitations.md#fl-663), [FL-018](../flutter-limitations.md#fl-018)); after a choice TalkBack goes to Back ([FL-668](../flutter-limitations.md#fl-668)); Back leaves the screen with the list open ([FL-481](../flutter-limitations.md#fl-481)) | Limitation: FL-660; FL-661 (the `DropdownMenu` says "Collapsed" as a hint, [FL-260](../flutter-limitations.md#fl-260)); FL-662; `Autocomplete` announces "Search results found", never a count, and the `DropdownMenu` nothing (FL-663); FL-668 | Limitation: FL-660; no `aria-expanded` for either widget (FL-661, [FL-665](../flutter-limitations.md#fl-665)); FL-662; `Autocomplete` writes its two announcements to a live region, which VoiceOver in Chromium did not read in the walk (FL-663); after Enter the browser's focus leaves the field ([FL-664](../flutter-limitations.md#fl-664)); FL-481 |

The two good examples are Flutter's own widgets through their own
documented parameters. What each meets, per widget and platform; "yes"
is asserted by the widget test, and by the Android test, the iOS test or
the web spec on its platform, and heard in the screen reader walks:

| Requirement | `Autocomplete` (`good-autocomplete`) | Editable `DropdownMenu` (`good-dropdown-menu`) |
| --- | --- | --- |
| R1: a name | Yes, on all three: `labelText` ("Destination") | Yes, on all three: `label` |
| R2: says it is a combo box with suggestions | No, on all three: a text field (FL-660) | No, on all three (FL-660) |
| R3: says whether the list is showing | No, on all three (FL-661) | Android: yes, collapsed and fully expanded. iOS: as a hint, "Collapsed" (FL-260). Web: no (FL-665) |
| R4: suggestions announced, with how many | iOS: "Search results found" and "No results found", only as the list appears and empties, never a count. Web: the same written to Flutter's live region, which VoiceOver in Chromium did not read in the walk. Android: nothing; TalkBack says only the letters typed (FL-663, FL-018) | No count, on all three (FL-663). Android: TalkBack says "fully expanded" and reads the three suggestions as the list opens, and only the letters as it narrows, empties and comes back. iOS and web: nothing but the letters |
| R5: arrow keys move, focus stays, the suggestion reached is said | Move and focus: yes, on all three. Said: no, a highlight only (FL-662) | Move and focus: yes; Down writes the entry into the field, which is all a screen reader is given (FL-662) |
| R6: Enter chooses, focus stays in the field | Android and iOS: yes, with `onEditingComplete` given ([FL-461](../flutter-limitations.md#fl-461)). Web: Flutter keeps focus, but the browser's leaves the field and a letter typed next is lost (FL-664) | Chooses: yes. Focus: no, on all three: it goes to no control, and `DropdownMenu` has no parameter for it (FL-461) |
| R7: Escape closes the list, nothing chosen | Yes, on all three; on Android the soft keyboard may take the first Escape (below) | Yes, on all three; the same |
| R8: touch and screen reader activation choose | Yes, on all three; after a screen reader's choice its focus goes to Back (FL-668) | The same |

No platform applies: R2 is met by no widget anywhere, and no documented
parameter gives a combo box role (`SemanticsRole.comboBox` fails the
framework's debug check, FL-640, recorded in F13); R4's count is said by
none. No example adds a hand-built fill.

Back with the list open is not a requirement of the sources here, but
it is measured: the list is an overlay, not a route, so Back leaves the
screen with it open (FL-481), in both good examples and the bad one;
Escape closes it.

## 3. WCAG 2.2 success criteria

| Criterion | Why it applies |
| --- | --- |
| [4.1.2 Name, Role, Value](https://www.w3.org/TR/WCAG22/#name-role-value) | The field's name, its role as a combo box, and its state (whether the list is showing); the suggestion reached by the arrow keys |
| [4.1.3 Status Messages](https://www.w3.org/TR/WCAG22/#status-messages) | That suggestions appeared, and how many, is a status message: it must reach the user without moving focus |

## 4. Source requirements

| # | Requirement | Source |
| --- | --- | --- |
| R1 | The field has a name, its visible label | [Android View: Autocomplete input controls](https://github.com/cvs-health/android-view-accessibility-techniques/blob/main/doc/componenttypes/AutocompleteInputControls.md) (`labelFor`, or `TextInputLayout`'s hint); [Android Compose: Exposed dropdown menus](https://github.com/cvs-health/android-compose-accessibility-techniques/blob/main/doc/components/ExposedDropdownMenus.md) (name, role, value); [APG: Combobox](https://www.w3.org/WAI/ARIA/apg/patterns/combobox/) (an accessible name); [MDN: `<datalist>`](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/datalist) (a labelled `<input list>`) |
| R2 | The field says it is a combo box, with a list of suggestions | APG: Combobox (`role=combobox`, `aria-controls`, `aria-autocomplete`); Android Compose: Exposed dropdown menus (role "Drop down list"); MDN: `<datalist>` (an `<input list>` is a combo box with a list box) |
| R3 | The field says whether its list is showing | APG: Combobox (`aria-expanded`); Android Compose: Exposed dropdown menus (expanded and collapsed) |
| R4 | When suggestions appear or change, the user is told, with how many, without focus moving | [iOS: Search Suggestions](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/SearchSuggestions.md) (an announcement with the number of suggestions); WCAG 4.1.3; MDN: `<datalist>` (some screen readers do not say the list appeared) |
| R5 | Down and Up move through the suggestions while keyboard focus stays in the field, and the suggestion reached is said | APG: Combobox (DOM focus on the combo box, `aria-activedescendant`, `aria-selected` on the option); Android Compose: Exposed dropdown menus (keyboard) |
| R6 | Enter chooses the suggestion reached; the field shows it, and focus stays in the field | APG: Combobox |
| R7 | Escape closes the list and leaves the field as it was; nothing traps the keyboard | APG: Combobox; Android Compose: Exposed dropdown menus (Escape closes; no keyboard trap) |
| R8 | A suggestion can be chosen by touch and by a screen reader's activation | Android View: Autocomplete input controls (`AutoCompleteTextView`); iOS: Search Suggestions |

Flutter references for the mechanisms used:

- [`Autocomplete`](https://api.flutter.dev/flutter/material/Autocomplete-class.html), with [`fieldViewBuilder`](https://api.flutter.dev/flutter/material/Autocomplete/fieldViewBuilder.html)
- [`TextFormField`](https://api.flutter.dev/flutter/material/TextFormField-class.html), with [`InputDecoration.labelText`](https://api.flutter.dev/flutter/material/InputDecoration/labelText.html) and [`onEditingComplete`](https://api.flutter.dev/flutter/material/TextField/onEditingComplete.html)
- [`DropdownMenu`](https://api.flutter.dev/flutter/material/DropdownMenu-class.html), with `requestFocusOnTap`, `enableFilter` and `showTrailingIcon`

Radix comparison bar: Radix has no combo box; the bar is the native
`<input list>` with a `<datalist>`, and the APG's example combo box with
list autocomplete, both measured in the probe as controls.

## 5. Examples

Every example is the same small form: a title, Book a trip; a status
line, "Going to: not chosen", so that a test can see a choice land; the
field, Destination; room for its list; and a button, Search. The
suggestions are eight cities, those that contain the typed text: "l"
gives Lisbon, London and Lyon, "lo" London alone, "lox" none. No example
is a custom solution: each good example is a Flutter widget through its
own documented parameters, and the register,
[custom-solutions.md](../custom-solutions.md#f15-combobox-and-autocomplete),
lists each as not custom.

### Good

| Slug | Variant | What it shows | Mechanism | Reqs met |
| --- | --- | --- | --- | --- |
| `good-autocomplete` | Material | `Autocomplete` with a labelled field | `Autocomplete(fieldViewBuilder:)` building a `TextFormField` with `InputDecoration(labelText: 'Destination')` and `onEditingComplete: () {}` | R1, R7, R8; R4 in part (iOS, web: no count); R5 in part (no suggestion said); R6 off the web |
| `good-dropdown-menu` | Material | An editable `DropdownMenu` that filters as the user types | `DropdownMenu(label:, requestFocusOnTap: true, enableFilter: true, showTrailingIcon: false)`, its entries one list made once | R1, R7, R8; R3 off the web; R5 in part (Down writes the entry into the field) |

### Bad

| Slug | Defect | Violates | Fails |
| --- | --- | --- | --- |
| `bad-no-label` | `good-autocomplete` with no `labelText`, "Destination" written as plain text above the field, as `Autocomplete`'s own sample has no label: the field has no name, and the text is read on its own | R1 | 4.1.2 |

There is no Cupertino example: Cupertino has no widget for a field with
suggestions (`CupertinoSearchTextField`'s documentation and samples show
none), and a list put under it by hand (probe fixture `p08`) would be a
hand-built combo box.

Not built:

- **`SearchAnchor`.** Material's search opens a view of its own, a
  route, over the screen (probe `p07`): a search page, not a combo box.
  Its field keeps no name once text is typed on the web, the arrow keys
  do nothing in it, Enter chooses nothing, and nothing is announced.
- **`RawAutocomplete`.** The widgets-layer form of `Autocomplete`, which
  is built on it. Its sample's options are list tiles with no button
  flag (probe `p03`); everything else is as `Autocomplete`, which is
  shown.
- **A count of the suggestions in a live region** (probe `p09`). A
  status line the app adds to say how many suggestions there are would
  be a mechanism of the project's own, a custom solution; the platforms
  would stay limitations.
- **Hand-built fills** for R2, R3 or R5: a combo box role, an expanded
  state or an active option added by hand. `SemanticsRole.comboBox`
  cannot be used (FL-640, recorded in F13); the rest would be custom
  solutions, and the platforms would stay limitations.

## 6. Assertions by layer

Where focus is, is read stop by stop: by the node whose semantics say it
has focus (widget tests, Android), by `document.activeElement` (web), or
by where a letter typed next lands (iOS). Each check that a key does
nothing reads again a second later, and the same test shows that keys
arrive: Down is shown to have arrived by what Enter then chooses. The
list is identified by its suggestions (the nodes named by a place, other
than the field), the example's screen by its status line ("Going to:
…"), the technique's own screen by its title. "Chosen" means the status
line says the new place.

| Layer | What is asserted |
| --- | --- |
| L1 widget tests | Good: guidelines in light and dark, closed and with the list open; 200% text at 320 by 640, closed and open. As Android and as iOS: every field a text field with `SemanticsRole.none` and no popup, named "Destination" (`bad-no-label`: no name, "Destination" a node of its own). `Autocomplete`: no expanded state closed or open (FL-661); its suggestions buttons with no selected state; "Search results found" announced for "l", nothing for "lo", "No results found" for "lx", and nothing at all where `supportsAnnounce` is false (FL-663, FL-018); Down leaves focus on the field and no suggestion focused or selected, a second later too, and Enter then chooses London with focus on the field (FL-662, FL-461's workaround); Escape closes the list with nothing chosen and focus on the field; `popRoute` with the list open leaves the screen (FL-481); a `TextFormField` with its default `onEditingComplete` gives focus up after Enter (the reason for the workaround). `DropdownMenu`: expanded false, then true; its entries no role, no button flag, no state; nothing announced; Down writes London into the field, Enter chooses it, collapses the list and leaves focus on nothing (FL-461); Escape closes the list with focus on the field; `popRoute` leaves the screen |
| L3 web | Every field an `<input>` named "Destination" by `aria-label` (`bad-no-label`: no name, "Destination" text of its own), with no `role`, `aria-expanded`, `aria-haspopup`, `aria-controls`, `aria-activedescendant` or `aria-autocomplete`, and no `combobox`, `listbox` or `option` in Chromium's tree (FL-660, FL-661, FL-665). Tab goes from Back to the `DropdownMenu`'s field to Search, with no unnamed stop (FL-666). `Autocomplete`: suggestions `role=button` with no `aria-selected`; Flutter's live region gets "Search results found", nothing more for "o", "No results found" for "x"; Down leaves DOM focus on the field with no active descendant and Enter then chooses London; after Enter DOM focus is on no element and stays so a second later, a letter typed then is lost, and Tab goes on to Search (FL-664); Escape closes the list and the field still takes typing; a click on London chooses it; the browser's Back leaves the screen (FL-481). `DropdownMenu`: entries `role=button`, nothing announced; Down puts London in the field, Enter chooses it, DOM focus goes to no element and Tab to Back (FL-461); Escape; Back |
| L3 Android | Every field an `EditText` with no content description, the label as its hint (`bad-no-label`: none, "Destination" a node of its own), `canOpenPopup` false (FL-660); expanded state undefined for `Autocomplete` (FL-661), collapsed then full for the `DropdownMenu`, on Android 16 and later; no live region on the screen (FL-663); the suggestions `Button`s (`Autocomplete`) or `View`s (`DropdownMenu`, FL-776), clickable, none checkable, selected or with a state description (FL-662); the click action on London chooses it and closes the list, focus on the field. Keys by `isFocused`, with `input keyevent`: in `Autocomplete` Down leaves focus and the text, no suggestion focused or selected, and Enter chooses London, after which Tab goes on to Search; in the `DropdownMenu` Down writes London into the field and Enter chooses it, after which Tab goes to Back (FL-461), with `good-autocomplete` as the control in the same test; Escape closes the list in every example (where the first Escape hides the soft keyboard, checked per device as in section 7, the second), with the text, nothing chosen and focus on the field, and a letter typed next lands; the Back key and the global Back each hide the keyboard with the list still open, and leave the screen within two presses, the list never closed while the screen stayed (FL-481) |
| L3 iOS | Every field a text field labelled "Destination" (`bad-no-label`: no label, "Destination" static text); `Autocomplete`'s suggestions buttons, the `DropdownMenu`'s static text, none selected or with a value; a tap on London chooses it. Keys, typing checked against the field's value first: Down leaves "l" in `Autocomplete`'s field and writes "London" into the `DropdownMenu`'s; Enter chooses London; then a letter (`typeKey`) lands in `Autocomplete`'s field ("Londonx") and nowhere in the `DropdownMenu`'s (FL-461), each the other's control; Escape (Command+period, judged only once the app's key log has counted it, up to three launches, I08) closes the list with the text and nothing chosen, and a letter typed next lands |
| L4 TalkBack | Whole utterances (`== A / B`), each row exactly, in each example: TalkBack's focus on the field (`field`), the click action on it (`editing`), "l", "o", "x" typed and the x deleted (`typed`, `narrowed`, `emptied`, `refilled`), focus on London (`option`) and the click action on it (`chosen`); then the Android test checks that TalkBack's focus is on Back, not the field (FL-668). In `Autocomplete`'s rows (`good-autocomplete`, `bad-no-label`) only the letters typed, nothing about the list (FL-663); in the `DropdownMenu`'s `typed` row, as the list first opens, "fully expanded. Editing.", the letter, "Edit box." and "Lisbon", "London", "Lyon", and in its `narrowed`, `emptied` and `refilled` rows only the letters (FL-663) |
| L4 VoiceOver iOS | The same steps (`tap()` to move the cursor, `doubleTap()` to activate, `typeText` to type); each row every distinct utterance heard for five seconds, compared whole: "Search results found" and "No results found" in `Autocomplete`'s rows and nothing of the kind in the `DropdownMenu`'s (FL-663); after the choice the field's new text and then "Back Button" (FL-668) |
| L4 VoiceOver web | Judged in `web_tests/vo/f15_vo_walks.js`, each row's phrases as a whole list, in order, VoiceOver's hints taken out: DOM focus given to the field (`field`); "l", "o", "x" typed with VoiceOver's keyboard and Backspace (`typed`, `narrowed`, `emptied`, `refilled`); Down and Enter passed to the page (`moved`, `chosen`; not in `bad-no-label`, whose defect is in its first rows). After the speech the page is read, one reading at a time, and judged with it: the status line, the suggestions shown, the field's value, its `aria-expanded` and what has DOM focus (`STATE`), so a row is right only when its speech and every reading are. Each row's verdict so far is held on every new phrase and after every reading, so a wrong phrase or reading fails the run even if a later step throws and a retry passes; speech that comes after a row's capture, before the next action, is judged with that row (`tool/test_voiceover_web_f15.py`). The required and allowed speech of each row is in the table below |

Web VoiceOver, required and allowed speech per row, Chromium, from the
recording of 2026-12-19 (`docs/evidence/F15/voiceover-web.md`). Each row
must be exactly the list given, VoiceOver's hints taken out ("You are
currently on a text field, inside of web content.", "To enter text in
this field, type.", "To exit this web area, press …"); a hint is the only
speech allowed besides the list, in every row of every example, and it
never stands in for required speech. A silent row ("nothing") is right
only when no page speech at all is heard. No other form is allowed.

| Row | `good-autocomplete` | `good-dropdown-menu` | `bad-no-label` |
| --- | --- | --- | --- |
| `field` | "Destination edit text" | "Destination edit text" | "edit text blank" (the defect) |
| `typed` | nothing (no letter, no "Search results found", FL-663) | nothing | nothing |
| `narrowed` | "lo" | "lo" | not walked |
| `emptied` | "lox" or nothing (no "No results found", FL-663): the first recording heard the field's text, the second nothing (`voiceover-web-first.md` in the probe folder) | "lox" or nothing, the same | not walked |
| `refilled` | "x" (no "Search results found") | "x" | not walked |
| `moved` | nothing (FL-662) | "London", the field's new text | not walked |
| `chosen` | nothing (hint only), DOM focus on no element (FL-664) | nothing (hint only), DOM focus on no element (FL-461) | not walked |

## 7. What the build found (Flutter 3.47.5)

The probe that came first is in
[evidence/probes/f15](../evidence/probes/f15/README.md), with the raw
output of each platform, a table per requirement, two controls on the
web (a native `<input list>` with a `<datalist>`, and the APG's combo
box), and the SDK source read for each cause.

- **No combo box role** (FL-660): `Autocomplete`'s field and an editable
  `DropdownMenu`'s are text fields. The native control is a `combobox`
  with `autocomplete=list` and `hasPopup=listbox` in Chromium; the APG
  control has the role, `aria-controls` and `aria-expanded`.
- **Whether the list is open**: `Autocomplete` says nothing, anywhere
  (FL-661). The `DropdownMenu`'s field has an expanded state that
  follows its list; TalkBack says "collapsed" and "fully expanded"; on
  iOS the widget writes "Collapsed" or "Expanded" as a hint, since iOS
  gets no state (FL-260); on the web a text field never has
  `aria-expanded` (FL-665).
- **Announcements** (FL-663): `RawAutocomplete` sends "Search results
  found" and "No results found" only as its options go from none to some
  and back, never with a count, and only where announcements are
  supported, so not on Android (FL-018). On the web Flutter writes them
  to its live region, and VoiceOver in Chromium read neither in the walk,
  where it read the typed text instead (Observed). `DropdownMenu` sends
  no announcement; on Android TalkBack says "fully expanded" and reads
  its three suggestions as the list opens (its expanded state and new
  nodes, with focus still in the field), and only the letters after
  that; VoiceOver, on iOS and the web, says only the letters. The APG
  control says "3 results available.".
- **The arrow keys** (FL-662): `Autocomplete` moves a highlight that only
  the eye sees; the `DropdownMenu` writes the entry's label into the
  field. Neither moves focus or sets an active descendant.
- **Enter**: `Autocomplete` chooses the highlighted option (the first
  if none is highlighted). A `TextFormField` then gives focus up, as a
  text field's done action does (FL-461); `onEditingComplete: () {}`
  keeps it, and `good-autocomplete` uses it. On the web the browser's
  focus still goes to `flutter-view`, so the next letter is lost
  (FL-664). The `DropdownMenu` has no parameter for it: focus goes to no
  control. If its entries are a new list on each build, as its sample
  makes them, a rebuild between Down and Enter makes Enter choose
  nothing (FL-667); `good-dropdown-menu` makes them once.
- **Escape** closes both lists, leaving the text and focus. On Android
  with the soft keyboard up the keyboard may take the first Escape, as it
  takes the first Back: on the local Android 17 emulator one Escape
  closes the list, while on CI's Android 15 emulator (320 by 640) the
  list was still open after it, with the keyboard down. The Android test
  reads whether the first Escape hid the keyboard, which the device's
  keyboard decides, and requires that it either did that or closed the
  list; where it hid the keyboard, the list must still be open and a
  second Escape must close it. **Back** leaves the screen with the
  list open: both are overlays (FL-481). On Android the first Back hides
  the soft keyboard, the list still open.
- **A screen reader's choice**: the click action, as a double tap does,
  chooses; the list closes, and TalkBack and VoiceOver on iOS go to the
  app bar's Back (FL-668).
- **`MergeSemantics` round a `DropdownMenu`**, as the project's `TestId`
  builds it, adds keyboard stops on the web, one on no element (FL-666,
  probe `p12`).
- **`MergeSemantics` round an `Autocomplete`**, as `TestId` builds it,
  hides its suggestions from TalkBack and VoiceOver on Android and iOS:
  the node `OverlayPortal` hangs the list from is merged and never sent
  (FL-669; the second device run, `device-testid.txt` in the probe
  folder, and a widget test). Every example puts its identifier on a
  semantics container round the field instead.
- **Default focus settings of a `DropdownMenu`**: with its defaults the
  field takes no focus off the web and the first stop is the trailing
  icon, which has no node (FL-643, recorded in F13; probe `p06`, where
  the Android probe found no editable node);
  `requestFocusOnTap: true` and `showTrailingIcon: false` fix both.
- **Labels**: `Autocomplete`'s default field has no label (`p01`, and
  `bad-no-label`); `fieldViewBuilder` with `InputDecoration(labelText:)`
  names it (`p02`).
- **`SearchAnchor`** opens a view of its own with no announcement and no
  key that chooses (`p07`); **`RawAutocomplete`**'s sample options are not
  buttons (`p03`); neither is shown.

**Not done yet.** Android before 16; a real Android keyboard (the keys
here are `input keyevent`); Switch Access, Switch Control and Voice
Control; VoiceOver in WebKit; right-to-left; a screen reader's own way
of moving through the suggestions with the list open (the walks move
to London directly).

## 8. What is handed on

- **F16 Date and time**: a date field with a picker is likely a text
  field with an overlay; expect FL-481 (Back) and FL-461 (Enter) there.
- **F04 Autofill**: the platform's own suggestions are not a Flutter
  overlay, and none of the above is measured for them.
- **Any widget that shows an overlay** (a field with a list, a menu
  anchor, a tooltip): put a test identifier on a semantics container,
  not `TestId`'s `MergeSemantics`, round it. Off the web the overlay's
  nodes are lost under `MergeSemantics` (FL-669), and on the web a
  `DropdownMenu` gains keyboard stops (FL-666). Give `DropdownMenu` one
  list of entries (FL-667).
