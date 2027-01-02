# Flutter framework limitations log

Every accessibility issue or surprising behaviour found in the Flutter
framework while building this project, in one place. Technique docs link here
instead of repeating the detail. This log is the source for the limitation
pages in the final documentation.

Rules for this file:

- One entry per behaviour, with a stable id (`FL-nnn`). Ids are never reused.
- Record what was observed and how, not a guess at the cause, unless the SDK
  source was read; say which.
- Record the Flutter version. Re-check every open entry when the pin changes
  (currently 3.47.5, see `.fvmrc`).
- Test-tool problems (Guidepup, XCUITest, Espresso, TalkBack logging) are not
  framework issues. They are in [plan.md](plan.md).

Ids are taken from ranges, so that work going on at the same time never
picks the same id:

| Ids | For |
| --- | --- |
| FL-001 to FL-047 | Entries from before the ranges |
| FL-048 to FL-069 | Work outside the waves |
| FL-070 to FL-099 | Wave 10, the limitation entries |
| FL-N00 to FL-N99 | Wave N, for N from 1 to 9: FL-100 to FL-199 for wave 1, FL-200 to FL-299 for wave 2, and so on |

The waves are: 1 forms, 2 links and simple components, 3 structure and
order, 4 focus and keyboard, 5 visual preferences, 6 remaining forms, 7
dialogs and overlays, 8 navigation and complex components, 9 the batch 10
techniques, 10 the limitation entries. Ids stay three digits and are never
reused. Use the next free id in your range.

The index and the entries are both in id order, and each range has a place
of its own in each: in the index, the rows after the range's bold row; in
the entries, the entries after the range's comment line. Add a new entry
at the end of its range in both, so that two changes in different ranges
never touch the same lines. `test/docs/flutter_limitations_test.dart`
checks the ids, the ranges, and that the index matches the entries.

Status values: **Confirmed** (reproduced by an automated test in this repo, or
read in the SDK source), **Observed** (seen in a spike, no test in the repo
yet), **Fixed in x.y** (verified on that version).

| Id | Summary | Platforms | Status |
| --- | --- | --- | --- |
| [FL-001](#fl-001) | Disabled `CupertinoButton` reports no disabled state | All | Confirmed |
| [FL-002](#fl-002) | Enter does not activate a `CupertinoButton` on web | Web | Confirmed |
| [FL-003](#fl-003) | `Semantics(header: true)` alone is not a heading for VoiceOver on iOS | iOS | Confirmed |
| [FL-004](#fl-004) | `header: true` on web is always `<h2>` | Web | Confirmed |
| [FL-005](#fl-005) | `header: true` alone is not a heading on Android, except directly in a list | Android | Confirmed |
| [FL-006](#fl-006) | Any tappable node is `role="button"` on web | Web | Confirmed |
| [FL-007](#fl-007) | `Semantics(identifier:)` inside a button strips the button's name | Android, iOS | Confirmed |
| [FL-008](#fl-008) | `IconButton` tooltip is read as a second item by VoiceOver in Chromium | Web (Chromium) | Observed |
| [FL-009](#fl-009) | `textContrastGuideline` checks disabled text | Test framework | Confirmed |
| [FL-010](#fl-010) | Live region text is announced when the screen opens | Android, iOS, Web | Observed |
| [FL-011](#fl-011) | Lazy lists expose only content near the viewport | All (measured on the web, Android, and iOS in S08) | Confirmed |
| [FL-012](#fl-012) | A web live region announcement can be erased by an earlier one's clear timer | Web | Confirmed (source read) |
| [FL-013](#fl-013) | A web link with `linkUrl` is followed by the browser as well as by `onTap` | Web | Confirmed |
| [FL-014](#fl-014) | `CupertinoListSection` does not expose its header as a heading | All | Confirmed |
| [FL-015](#fl-015) | On Android, TalkBack stops speaking a text field's label once it has a value | Android | Confirmed |
| [FL-016](#fl-016) | Cupertino text fields have no label | All | Confirmed |
| [FL-017](#fl-017) | The status and alert roles are announced on web only | Android, iOS | Confirmed |
| [FL-018](#fl-018) | Announcements sent from code are reported as unsupported on Android, and assertiveness is web only | Android, iOS | Confirmed |
| [FL-019](#fl-019) | Landmark roles have an effect on web only | Android, iOS | Confirmed (navigation); Observed (the others) |
| [FL-020](#fl-020) | Spell-out and language attributes do not reach the web, and `localeForSubtree` writes an invalid `lang` | Web | Confirmed (language); Observed (spell-out) |
| [FL-021](#fl-021) | No semantics for inline or block text structure | All | Observed |
| [FL-022](#fl-022) | Custom semantics actions are not exposed on web | Web | Observed |
| [FL-023](#fl-023) | Material menu widgets do not use the menu roles, and their items have no button role on Android and iOS | All | Confirmed |
| [FL-024](#fl-024) | Tables have structure on web only, and a plain `Table` marks no headers by itself | Android, iOS, Web | Observed |
| [FL-025](#fl-025) | iOS accessibility APIs and settings with no Flutter counterpart | iOS | Confirmed |
| [FL-026](#fl-026) | No semantics roles for grid, tree, treegrid, feed, separator, meter, or math | All | Confirmed |
| [FL-027](#fl-027) | A progress indicator whose value has a percent sign reports an empty range on Android | Android | Confirmed (source read) |
| [FL-028](#fl-028) | A slider has no accessible name on web | Web | Confirmed; fixed in 3.50 by its source, not verified |
| [FL-029](#fl-029) | A Material `Slider` or `RangeSlider` adds an empty full-screen element that takes pointer events on web | Web | Confirmed |
| [FL-030](#fl-030) | A label on an `Image` inside a button does not name the button | Android, iOS | Confirmed (source read) |
| [FL-031](#fl-031) | An `Image` left in a button's semantics makes the button an image as well | Android, iOS | Confirmed |
| [FL-032](#fl-032) | `Semantics(link: true)` without `linkUrl` is a link on iOS only | Android, Web | Confirmed |
| [FL-033](#fl-033) | A switch or checkbox with no `enabled` flag is read as dimmed by VoiceOver on iOS | iOS | Confirmed (source read) |
| [FL-034](#fl-034) | `Semantics(keyboardKey: true)` has no effect on any platform | All | Observed (source read) |
| [FL-035](#fl-035) | A checkbox is a switch for VoiceOver on iOS | iOS | Confirmed (source read) |
| [FL-036](#fl-036) | No way to reword the state of a switch or checkbox; `value` on one is handled three different ways | All | Confirmed |
| [FL-037](#fl-037) | On web a `value` is appended to the accessible name | Web | Confirmed |
| [FL-038](#fl-038) | On Android an adjustable node shows `increasedValue` as its value straight after the action, and it is what TalkBack says | Android | Confirmed |
| [FL-039](#fl-039) | On Android a hint is the end of the content description, not a hint | Android | Confirmed (source read) |
| [FL-040](#fl-040) | `Semantics(hint:)` around a Material button stays on a node of its own | All | Confirmed |
| [FL-041](#fl-041) | On web a hint on a node with no label is not rendered, unless the node is a text field | Web | Confirmed (source read) |
| [FL-042](#fl-042) | On iOS an obscured text field is a secure text field only while it is being edited | iOS | Confirmed |
| [FL-043](#fl-043) | `Semantics(identifier:)` around a Material button stays on a node of its own, in a different place on iOS | All | Confirmed |
| [FL-044](#fl-044) | A mixed checkbox is exposed as not checked on the web, on iOS, and on Android before 16, and TalkBack says no state for it | All | Confirmed |
| [FL-045](#fl-045) | TalkBack says no state for a checkbox or radio button that is not checked | Android | Confirmed; cause not found |
| [FL-046](#fl-046) | `RadioGroup` has no label parameter: it is named by text inside it, and a label around it misses | All | Confirmed |
| [FL-047](#fl-047) | A radio button is a button for VoiceOver on iOS, and a hand-built one has no state there | iOS | Confirmed (source read) |
| **FL-048 to FL-069** | Work outside the waves | | |
| [FL-048](#fl-048) | An open overlay (a menu, a list of suggestions) disappears for a screen reader when the widget it hangs from leaves the semantics tree for a frame and comes back | iOS (Android not tested) | Confirmed |
| [FL-049](#fl-049) | On iOS, an update that names a child the engine does not have can empty the whole app's accessibility tree, which then does not come back by itself | iOS | Confirmed |
| **FL-070 to FL-099** | Wave 10, the limitation entries | | |
| [FL-070](#fl-070) | Tab does not reach HTML embedded with `HtmlElementView` in order: it stops on an empty element instead, and Enter and Space go to the Flutter control that had focus last | Web | Confirmed |
| [FL-071](#fl-071) | HTML embedded with `HtmlElementView` stays in the accessibility tree and in Shift+Tab's reach behind a modal dialog | Web | Confirmed |
| [FL-072](#fl-072) | With the semantics tree off, a click on a Flutter control over HTML embedded with `HtmlElementView` presses both | Web | Observed |
| **FL-100 to FL-199** | Wave 1, forms | | |
| [FL-100](#fl-100) | TalkBack says "checked" as well as "on" for a switch that is on | Android | Confirmed; cause not found |
| [FL-120](#fl-120) | A `CupertinoSlider` takes no keyboard focus | All | Confirmed |
| [FL-121](#fl-121) | A `CupertinoSlider` moves only when its thumb is dragged | All | Confirmed |
| [FL-122](#fl-122) | A Material `Slider` has no Home or End keys, and on the web those keys move it one step | All | Confirmed |
| [FL-123](#fl-123) | `Slider.label`, the text shown above the thumb, is added to the slider's name | All | Confirmed |
| [FL-124](#fl-124) | A disabled slider is not a slider | All | Confirmed (source read) |
| [FL-125](#fl-125) | On the web a slider's minimum, maximum, and current value are stand-ins | Web | Confirmed |
| [FL-126](#fl-126) | A `RangeSlider` merged with its text is one slider with the start thumb's value only | All | Confirmed |
| [FL-127](#fl-127) | On the web a slider is disabled for half a second after any pointer event, and VoiceOver calls it "dimmed" | Web | Confirmed |
| [FL-140](#fl-140) | Material helper text is not tied to its field; inside `MergeSemantics` it joins the field's name | All | Confirmed |
| [FL-141](#fl-141) | Material helper text is cut to one line by default | All | Confirmed |
| [FL-142](#fl-142) | A Material placeholder beside a label is exposed only while the field is focused and empty, and then as part of its name | All | Confirmed |
| [FL-160](#fl-160) | On Android, turning suggestions off on an email field replaces the email keyboard with one that has no "@" | Android | Confirmed |
| [FL-161](#fl-161) | On the web autofill hints do not reach `autocomplete`, except on an obscured field once it is focused | Web | Confirmed |
| [FL-162](#fl-162) | On the web the number and decimal keyboard types leave nothing in the page, so a phone's browser shows its general keyboard | Web | Confirmed |
| [FL-163](#fl-163) | On iOS the number, decimal, and phone pads have no return key, and a tap outside the field does not end editing | iOS | Confirmed |
| [FL-180](#fl-180) | A text field in error has no error state on Android: TalkBack does not say "error", and reads a filled field without its error | Android | Confirmed |
| [FL-181](#fl-181) | On iOS and the web an error is announced only when a `Form` validates on send or as the user types; `onUnfocus`, a field validated on its own, and a hand-set `errorText` are silent there | iOS, Web | Confirmed |
| [FL-182](#fl-182) | `CupertinoTextFormFieldRow`'s error is not a live region, so on Android nothing announces it | Android | Confirmed |
| [FL-183](#fl-183) | `MergeSemantics` around a field takes in its error: the error joins the field's name as well as its hint, and on Android the field becomes a live region | All | Confirmed |
| [FL-184](#fl-184) | Keyboard focus moved to a field does not move VoiceOver's cursor on iOS | iOS | Observed |
| **FL-200 to FL-299** | Wave 2, links and simple components | | |
| [FL-200](#fl-200) | Flutter has no pressed state: a toggle button can only be a switch, a checkbox, or a button that is selected | All | Confirmed |
| [FL-201](#fl-201) | `IconButton(isSelected:)` and a multi-select `SegmentedButton` say nothing while they are off, and on the web their state is `aria-current` | All (a 4.1.2 failure on the web only) | Confirmed |
| [FL-202](#fl-202) | A `CupertinoButton` resolves its `color` for light and dark mode, and not its `foregroundColor`, so dynamic text colour stays light in dark mode | All (widget tests only) | Confirmed |
| [FL-220](#fl-220) | On Android TalkBack says no role for a Flutter link | Android | Confirmed |
| [FL-221](#fl-221) | Material and Cupertino have no link widget, and a link put round one of their buttons is a button as well | Android, iOS (`CupertinoButton`); All (`TextButton`, probe only) | Confirmed for `CupertinoButton` |
| [FL-240](#fl-240) | A link in a `TextSpan` takes no keyboard focus, and cannot be given an address | All | Confirmed |
| [FL-241](#fl-241) | Text inside a `WidgetSpan` is scaled twice by the text size setting | Android, iOS, test framework (web not measured) | Confirmed |
| [FL-242](#fl-242) | `CupertinoColors.link` and `CupertinoColors.systemBlue` are 4.02:1 on white, under the 4.5:1 that text needs | All (widget test only) | Confirmed |
| [FL-243](#fl-243) | `MergeSemantics` round a sentence with links makes one link, with the first link's address and action | All | Confirmed |
| [FL-244](#fl-244) | A link in a `WidgetSpan` cannot break across lines with the text round it | Android, iOS, test framework (web not measured) | Confirmed |
| [FL-245](#fl-245) | On the web `SelectableText` is an empty, disabled text field: its text and its links are not in the page | Web (Chromium) | Observed |
| [FL-246](#fl-246) | A run of a paragraph's text that wraps has one node over the whole of its lines, which can lie over a link on the first line: on iOS a VoiceOver touch on the link finds the words | iOS (Android and web not measured) | Confirmed |
| [FL-247](#fl-247) | A tooltip with a plain message, and every `IconButton.tooltip`, takes no pointer events, so the pointer cannot move onto it | Web, Android (with a mouse), widget tests; iOS not measured | Confirmed |
| [FL-248](#fl-248) | No Flutter tooltip shows on keyboard focus, so showing one fails 2.1.1 wherever a keyboard is used | All | Confirmed |
| [FL-249](#fl-249) | While a tooltip is shown, its text is a node of its own inside its control | All | Confirmed |
| [FL-250](#fl-250) | A tooltip whose box lies over its control's edge does not stay hidden after Escape while the pointer is on that strip: a `RawTooltip` by default, and a Material `Tooltip` on a control taller than 48 | Widget tests only | Confirmed (widget test only) |
| [FL-251](#fl-251) | A tooltip is part of its control's name on iOS and the web, before the control's own text on the web; only Android treats it as separate text | iOS, Web | Confirmed |
| [FL-252](#fl-252) | On iOS VoiceOver does not stop on a node whose only text is a tooltip | iOS | Confirmed |
| [FL-253](#fl-253) | A `FilledButton`'s text is under 4.5:1 in light mode while it has keyboard focus and a hover | All (widget test only) | Confirmed (widget test only) |
| [FL-254](#fl-254) | A change of a progress indicator's value is not announced, even with the screen reader on the indicator | All | Confirmed |
| [FL-255](#fl-255) | Cupertino's activity indicators give no semantics, and have no parameter for a name or a value | All | Confirmed |
| [FL-256](#fl-256) | A spinner has no role on any platform, and on iOS no progress indicator has one | All (spinner); iOS (every indicator) | Confirmed |
| [FL-257](#fl-257) | `CircularProgressIndicator.adaptive` drops its label, and all its semantics, where the theme's platform is iOS or macOS, which includes a browser on a Mac | iOS, Web (on a Mac) | Confirmed |
| [FL-258](#fl-258) | A progress indicator's `semanticsValue` that is not a number or a percentage fails the framework's own check, and in a debug build no semantics are sent for the screen | Android, iOS, test framework (debug); Web (release: no `aria-valuenow`) | Confirmed |
| [FL-259](#fl-259) | On the web a node whose role changes loses its test identifier | Web | Observed (source read) |
| [FL-260](#fl-260) | On iOS `expanded` has no effect: VoiceOver says no expanded or collapsed state | iOS | Confirmed |
| [FL-261](#fl-261) | On Android the expanded state reaches only Android 16 and later | Android (before 16) | Confirmed (source read); measured on Android 17 only |
| [FL-262](#fl-262) | On the web a heading is never a button: a node with a heading level and a button flag is a heading only, with no `aria-expanded` and no button role; a node given a `SemanticsRole`, such as a list item, is that role only | Web | Confirmed |
| [FL-263](#fl-263) | A panel hidden with `Offstage` is out of the semantics tree, but its controls keep keyboard focus; `Expansible` and `CupertinoExpansionTile` hide closed panels that way by default, and `ExpansionTile` does with `maintainState: true` | All | Confirmed |
| [FL-264](#fl-264) | `ExpansionTile`'s header has no expanded state, and on Android and iOS no button role unless `internalAddSemanticForOnTap`, "a temporary flag", is set; the state is a hint | All | Confirmed |
| [FL-265](#fl-265) | `CupertinoExpansionTile`'s header takes no keyboard focus, is no button, and has no expanded state; once open, the panel's text joins its name | All (no focus); Android, iOS (no role) | Confirmed |
| [FL-266](#fl-266) | On the web `controlsNodes` becomes `aria-controls` only if the controlled node is there when `controlsNodes` is set | Web | Confirmed |
| [FL-267](#fl-267) | `ExpansionPanelList`'s expand buttons are named "Expand" or "Collapse" whatever their panel, and have no expanded state; an `ExpandIcon` on its own has no state in any words | All | Observed (`ExpansionPanelList`); Confirmed (`ExpandIcon` on its own, C06) |
| [FL-269](#fl-269) | A `Card` left at its default joins all its text into one node, and a heading in it makes all of that one heading | All | Confirmed |
| [FL-280](#fl-280) | On Android an `ExpandIcon` merged with its label keeps the click label "Expand" once it is open | Android | Confirmed; cause not found |
| [FL-290](#fl-290) | A SnackBar's time limit is the app's alone: a screen reader, Android's accessibility timeout, a pointer resting on it, and keyboard focus on its action do not change it | All | Confirmed |
| [FL-291](#fl-291) | Escape closes no SnackBar or MaterialBanner; Back pops the screen under it, and the message stays on the screen before | All (Escape: Android and the web, and widget tests; not sent on iOS) | Confirmed |
| [FL-292](#fl-292) | When a SnackBar times out with keyboard focus on its action, focus goes back to the button that showed it on Android and the web, but to no control in widget tests, and once to the page for a floating one on the web | Android, Web, widget tests (iOS not measured) | Confirmed |
| [FL-293](#fl-293) | A message shown while one that stays is up waits, unseen and unannounced, until that one is closed | Widget tests only | Confirmed (widget tests only) |
| [FL-294](#fl-294) | A SnackBar's Close button shows keyboard focus only by a faint tint, and `closeIconColor` cannot change that | Widget tests only | Confirmed (widget tests only) |
| [FL-295](#fl-295) | A `MaterialBanner` is a live region only when the `ScaffoldMessenger` shows it | All | Confirmed |
| [FL-296](#fl-296) | A SnackBar shown from a `SnackBarAction`'s `onPressed`, after `clearSnackBars` or `hideCurrentSnackBar` there, never appears when `accessibleNavigation` is on: the action hides it | Web; widget tests (Android and iOS not run) | Confirmed |
| [FL-297](#fl-297) | On the web, whether VoiceOver in Chromium said what a SnackBar or banner action did, when Enter on that action removed the control, varied between recordings, and the live-region line that now says it was not heard in its one recording | Web (Chromium, VoiceOver, Enter) | Observed |
| **FL-300 to FL-399** | Wave 3, structure and order | | |
| [FL-300](#fl-300) | `Title` sets the document title only when it is built or its title changes: after Back the browser keeps the title of the screen that closed | Web (Chromium) | Confirmed |
| [FL-301](#fl-301) | `CupertinoNavigationBar`'s title names no route: on Android the pane title is a space, and TalkBack is not told the screen's name | Android, Web (Chromium on macOS, `navigator.platform` as a Mac and as Linux) | Confirmed |
| [FL-302](#fl-302) | On iOS VoiceOver is not told a screen's title when it opens: its cursor goes to the screen's first control | iOS | Confirmed |
| [FL-303](#fl-303) | `CupertinoNavigationBarBackButton` is two buttons: the one that takes the tap has no name | All | Confirmed |
| [FL-304](#fl-304) | On the web a route is a generic element with no role, described by its title only where a node names the route, which `AppBar` does not when `navigator.platform` reports a Mac | Web (Chromium) | Confirmed |
| [FL-305](#fl-305) | On Android a screen that changes inside one route, such as a `NavigationBar`'s destinations, keeps the pane title of the first | Android | Confirmed |
| [FL-310](#fl-310) | On iOS a list made with the list roles is a container of no particular kind, where a native list is a table or a collection view of cells; nothing gives it a list's type, and VoiceOver says nothing about it | iOS | Confirmed |
| [FL-311](#fl-311) | On Android a list made with `SemanticsRole.list` says "In list" and "Out of list", but not how many items it has or where an item is | Android | Confirmed |
| [FL-312](#fl-312) | On the web a scrolling list (`ListView`, `SliverList`) is not a list, and the list role cannot be put round one | Web | Confirmed |
| [FL-313](#fl-313) | On Android a list that scrolls says nothing about a list, and once scrolled its items report the wrong place | Android | Confirmed |
| [FL-314](#fl-314) | A list item whose parent node is not a list fails the framework's own check, and in a debug build no semantics are sent for the screen | Android, iOS, test framework (debug); Web (release: list items) | Confirmed |
| [FL-315](#fl-315) | On the web a list item whose text is merged into it has the text only as its `aria-label`, and VoiceOver read it as "empty group" | Web (VoiceOver in Chromium and WebKit) | Observed |
| [FL-320](#fl-320) | Off the web Flutter has no named group: a group's name is read as text of its own before its controls, and a control inside is read without it | Android, iOS | Confirmed |
| [FL-330](#fl-330) | A progress indicator merged into a group, by `MergeSemantics` or by a labelled `Semantics` that does not exclude it, puts its value, and its role where the platform has one, on the whole group | All | Confirmed |
| [FL-331](#fl-331) | A change of a node's identifier alone is not sent to the platform: the node keeps the identifier it had | All (source read); the web measured | Confirmed (source read) |
| [FL-340](#fl-340) | A node with no sort key keeps its place by position and splits the keyed nodes round it into runs that are sorted apart | All | Confirmed |
| [FL-341](#fl-341) | A sort key inside `MergeSemantics` does not order the merged node | All | Confirmed |
| [FL-350](#fl-350) | A control hidden from the semantics tree keeps keyboard focus, and Enter and Space run it, with no node focused: `ExcludeSemantics`, `Semantics(excludeSemantics: true)`, `Opacity` at 0, `BlockSemantics`, and the deprecated `ignoringSemantics`; on the web the page's focus stays on the element before it | All | Confirmed |
| [FL-351](#fl-351) | `Semantics(hidden: true)` hides a node and everything under it on Android, only the node itself from VoiceOver's moving forward on iOS, and nothing on the web | All | Observed |
| [FL-360](#fl-360) | `Localizations.override` sets the whole app's language to its own, and nothing sets it back when its screen closes | All (after the screen closes: Android, Web; iOS not measured) | Confirmed |
| [FL-361](#fl-361) | A language set with `localeForSubtree` inside a node that merges its children, such as a `ListTile`'s title, is lost | All | Confirmed |
| [FL-370](#fl-370) | A `Directionality` that is not the locale's mirrors the layout and turns Tab right to left, but a screen reader is still given the parts left to right: the order is sorted in the locale's direction | All | Confirmed |
| [FL-371](#fl-371) | Flutter's text direction reaches no platform's accessibility API: on the web no `dir`, and nothing on Android or iOS | All (web measured; Android and iOS source read, but for Android's scroll actions, measured) | Confirmed on the web; Observed on Android and iOS (source read, but for Android's scroll actions) |
| **FL-400 to FL-499** | Wave 4, focus and keyboard | | |
| [FL-400](#fl-400) | A `CupertinoListTile` with `onTap` takes no keyboard focus, and is not a button on Android and iOS | All (no focus); Android, iOS (no role) | Confirmed |
| [FL-401](#fl-401) | An `InkWell` with `onTap` is not a button on Android and iOS | Android, iOS | Confirmed |
| [FL-402](#fl-402) | A tap is given up by how far the pointer has moved, not by whether it has left the control | All (widget test only) | Confirmed |
| [FL-410](#fl-410) | A control's semantics node can be bigger than the area that takes taps, and the tap target guidelines read the node | Android, iOS, test framework | Confirmed |
| [FL-411](#fl-411) | On the web a click is taken by the element of the node under it, and by its label text where that runs out of the element | Web | Confirmed |
| [FL-412](#fl-412) | In a desktop browser the Material theme does not pad controls to 48 by 48, and is compact | Web (desktop browser) | Confirmed |
| [FL-413](#fl-413) | The text around a `WidgetSpan` is one node that leaves the widget out, and the widget's node comes after it | All | Confirmed; workaround verified |
| [FL-420](#fl-420) | Tab crosses side-by-side columns row by row by default, and the keyboard's order and the screen reader's are set by separate widgets | All | Confirmed |
| [FL-421](#fl-421) | On the web, Tab past Flutter's last control continues in the document's order, and can go round for ever | Web | Confirmed |
| [FL-422](#fl-422) | On a scrolled screen the default focus order puts the app bar's Back button among the content | All | Confirmed |
| [FL-430](#fl-430) | A Material control with nothing of its own to change shows keyboard focus only with a tint on the page under 3:1: a checked `Checkbox`, a `TextButton`, an `IconButton`, a `ListTile` | All | Confirmed for the checked `Checkbox`; the others in the probe |
| [FL-431](#fl-431) | Cupertino's default focus ring is under 3:1 on a light page, and a `CupertinoCheckbox`'s in dark mode as well | All (the dark-mode checkbox: widget tests only) | Confirmed for `CupertinoButton`; the others in the probe |
| [FL-432](#fl-432) | A control that takes keyboard focus is scrolled into its view without regard to anything drawn over the view, and can end up entirely hidden | All | Confirmed |
| [FL-433](#fl-433) | On Android, a key from the virtual keyboard device does not turn focus highlights on, and `input keyevent` and Instrumentation's keys all come from it | Android | Confirmed |
| [FL-434](#fl-434) | Material's default focus indicator on a control with a container, a border, or a thumb of its own is a faint tint or halo beside a change that does meet 3:1, or a tint of the container; not a 1.4.11 failure as written | All | Confirmed |
| [FL-435](#fl-435) | A `CupertinoTextField` shows keyboard focus only by its caret | iOS, Web (Android: no caret either; not looked into) | Observed |
| [FL-440](#fl-440) | A `CupertinoAlertDialog`'s actions take no keyboard focus | All | Confirmed |
| [FL-441](#fl-441) | A `CupertinoActionSheet`'s title and message fail text contrast in light mode | All (widget test only) | Confirmed (widget test only) |
| [FL-442](#fl-442) | When a route closes, the framework sends the screen reader back to where it was, after the app's own move, even when that control has been removed | Android | Confirmed in the source; its effect Observed |
| [FL-460](#fl-460) | A shortcut above a text field takes its key before the field can type it, on the web and on iOS; on Android not on the local emulator, and not shown on CI's, where the letter was lost | Web, iOS; Android not shown | Confirmed |
| [FL-461](#fl-461) | A text field's done, go, search, or send action takes keyboard focus away and gives it to no control | All | Confirmed |
| [FL-463](#fl-463) | A `PageView` takes no keyboard focus and has no keys | Android, iOS, Web | Confirmed |
| [FL-464](#fl-464) | A `Shortcuts`, `CallbackShortcuts`, or `Focus` around plain text makes that text the name of a node holding every control inside it | Web, iOS (Android not looked at) | Confirmed |
| [FL-480](#fl-480) | A route closes on Escape only when its barrier can be dismissed, and on Back and VoiceOver's escape gesture whether it can or not | All | Confirmed |
| [FL-481](#fl-481) | Nothing closes an overlay that is not a route, and Back pops the screen under it | All | Confirmed |
| [FL-482](#fl-482) | On the web, Escape does not hide a tooltip while the page has no keyboard focus | Web | Confirmed |
| [FL-483](#fl-483) | A `ModalBarrier` in an `OverlayPortal`'s overlay takes the whole screen out of the semantics tree, the overlay with it | All (widget test only) | Confirmed (widget test only) |
| [FL-484](#fl-484) | While a tooltip counts as open, `WidgetsApp` takes Escape for it before the app's default Escape shortcut reaches the focused layers; a tooltip still hiding when a screen is pushed over it took every Escape | Web (Chromium) | Observed |
| **FL-500 to FL-599** | Wave 5, visual preferences | | |
| [FL-500](#fl-500) | On the web `accessibleNavigation` says whether the app's semantics are on, not whether a screen reader is running: an app that turns them on at start, as Flutter's web guide says to, is told it is always on | Web | Confirmed |
| [FL-501](#fl-501) | On the web `highContrast` comes from `forced-colors: active` only: `prefers-contrast: more` sets nothing, and `boldText`, `invertColors`, and `onOffSwitchLabels` are never set | Web | Confirmed |
| [FL-502](#fl-502) | On iOS Reduce Motion sets only `AccessibilityFeatures.reduceMotion`, which `MediaQueryData` does not carry: `disableAnimations` is never set, so `MediaQuery.disableAnimationsOf` and framework animations ignore Reduce Motion | iOS | Confirmed |
| [FL-503](#fl-503) | On Android `accessibleNavigation` turns on when any accessibility service reads the app's nodes, not only TalkBack, and is off at a screen's first frame even with TalkBack running | Android | Confirmed |
| [FL-504](#fl-504) | On Android `highContrast` follows the contrast level of Android 14 and later, not "High contrast text"; a change of the contrast level reaches the running app and then the app starts again, and Bold text reaches it only when it starts again | Android | Confirmed ("High contrast text"); Observed (the restart) |
| [FL-510](#fl-510) | A `CupertinoTextField`'s default placeholder is under 4.5:1 on the field, light and dark | All | Confirmed |
| [FL-511](#fl-511) | A `CupertinoTextField`'s default edge is a hairline under 3:1 against the page and the field | All | Confirmed |
| [FL-512](#fl-512) | `GridTileBar` draws its title straight on the tile, with no background, unless `backgroundColor` is given | All | Confirmed |
| [FL-513](#fl-513) | A selected `ListTile` is told from the others by the colour of its text alone, and `ToggleButtons`' chosen button by colours alone | All | Confirmed (`ListTile`); Observed (`ToggleButtons`) |
| [FL-514](#fl-514) | A `CupertinoButton` fades to 0.4 opacity while pressed, and a filled one's text to under 4.5:1 | All (widget tests only) | Confirmed (widget tests only) |
| [FL-515](#fl-515) | On the web, a mouse button held on a Material button or list tile lowers its text under 4.5:1: the ink splash is drawn over the pressed highlight and the hover tint | Web (Chromium, WebKit) | Confirmed |
| [FL-516](#fl-516) | A `CupertinoSwitch` at its defaults is under 3:1 against the page in light mode, off and on | All | Observed |
| [FL-517](#fl-517) | `CupertinoColors.secondaryLabel` and `tertiaryLabel` are under 4.5:1 as text on a light page, and Cupertino widgets use them for text by default | All | Observed |
| [FL-518](#fl-518) | A Material `OutlinedButton` focused by Tab, hovered, and held by a mouse at once draws its three highlights together, and its text falls under 4.5:1 in light mode | Web; widget tests (any platform with a keyboard and a mouse) | Confirmed |
| [FL-520](#fl-520) | On Android the contrast level reaches the app only as on or off: the medium level is told as high contrast | Android | Observed |
| [FL-521](#fl-521) | On the web, forced colours change nothing Flutter draws, and `ThemeData(useSystemColors: true)`, the one way to the user's colours, reads them once | Web (Chromium, WebKit) | Observed |
| [FL-522](#fl-522) | A hovered `TextField` in error draws its label and its edge in `onErrorContainer` on the page; in a scheme from `ColorScheme.fromSeed(contrastLevel: 1.0)` that is about 1:1 | All with a pointer (measured in widget tests and Chromium) | Confirmed |
| [FL-523](#fl-523) | A `CupertinoCheckbox`'s default fill does not take `systemBlue`'s high-contrast colour when the platform asks for more contrast | All (widget test only) | Observed |
| [FL-524](#fl-524) | A Material 3 `OutlinedButton` focused from the keyboard, hovered and pressed draws its focus, hover and press highlights together: its default text is about 4.2:1 on the result, with no splash | All with a keyboard and a pointer (measured in widget tests and Chromium) | Confirmed |
| [FL-530](#fl-530) | A nested `Theme` gives its Cupertino widgets the Cupertino theme above it: in a section of another brightness, Cupertino text is drawn for the app's, and `cupertinoOverrideTheme` does not change that | All | Confirmed |
| [FL-531](#fl-531) | On the web, the template's page has no `color-scheme` and no background: in dark mode it is white until the app's first frame | Web | Observed |
| [FL-550](#fl-550) | Material's and Cupertino's bars cap their own text below 200% of the user's text size: an `AppBar` title at 134%, `NavigationBar` labels at 130%, `BottomNavigationBar` labels at 100%, a `MaterialBanner` at 150%, a `CupertinoNavigationBar` title at 124%. No parameter of the bars turns the cap off. Only a size taken from the page's own scaler gets past it, a custom solution: a `Text` with that scaler as a title, middle or content, and font sizes computed from it for the navigation bars' labels | All (a 1.4.4 failure on Android and iOS for a bar at its defaults; on the web 200% zoom enlarges them) | Confirmed |
| [FL-551](#fl-551) | A `CupertinoListTile` cuts its title and its subtitle to one line by default, and a `Text(maxLines: null)` in it keeps that limit | All | Confirmed |
| [FL-560](#fl-560) | The space after paragraphs that a user sets reaches `MediaQuery`, and no framework widget applies it: `Text` and the Material widgets draw no space after a paragraph | Web (the only platform that sets it) | Confirmed |
| [FL-561](#fl-561) | On the web a Material `Chip`, `RawChip` and the chips built on them are checkboxes, "not checked" when not selected, even with no action | Web | Confirmed (source read); Observed in Chromium's tree |
| [FL-562](#fl-562) | On the web a letter and word spacing in em reach the app as the pixels of a 16-pixel font and are applied as those pixels to every text: text larger than 16 pixels gets less than the user set, smaller text more | Web | Confirmed |
| [FL-563](#fl-563) | On Android and iOS a `NavigationRail`'s and a `NavigationDrawer`'s destinations have no button role, where a `NavigationBar`'s have one: TalkBack says no role for either, and VoiceOver none for a rail's | Android, iOS | Confirmed (source read; observed) |
| [FL-564](#fl-564) | On the web the engine writes a sideways scroll view's scroll offset to its element's `scrollTop`: where that element has vertical room, the elements of its parts are lifted by up to that room, away from what is drawn | Web | Confirmed (source read; reproduced in Chromium on macOS with 2 pixels of room added; observed on CI's Linux Chromium, 2 pixels) |
| [FL-590](#fl-590) | A repeating animation does not stop when the platform asks for less motion: `repeat()`, `RepeatingAnimationBuilder`, the progress indicators, and `CupertinoActivityIndicator` move on with `disableAnimations` set, and so do `AnimationBehavior.preserve` and `PageController.nextPage` | All | Confirmed |
| [FL-591](#fl-591) | With `disableAnimations` set, a loop built from `forward()` and `reverse()` in a status listener runs at twenty times its rate: each run takes 5% of its duration, so a slow pulse becomes a flash | Android, Web | Confirmed |
| **FL-600 to FL-699** | Wave 6, remaining forms | | |
| [FL-600](#fl-600) | On the web an `AutofillGroup` gives the page no form: with the semantics tree on, each field's `<input>` is in no `<form>`, and the group's other fields have no input of their own, so the browser sees each field alone | Web | Confirmed (source read; observed in Chromium and WebKit) |
| [FL-620](#fl-620) | A `RangeSlider`'s thumbs have no name, and no parameter gives them one | All | Confirmed |
| [FL-621](#fl-621) | A `RangeSlider`'s thumbs take keyboard focus and no key moves them | All | Confirmed |
| [FL-622](#fl-622) | In a right-to-left layout each `RangeSlider` thumb's semantics rectangle is the other thumb's | All (measured on iOS and in widget tests) | Confirmed (source read) |
| [FL-623](#fl-623) | A slider's limits reach no platform | Android, Web | Confirmed |
| [FL-630](#fl-630) | Flutter has no stepper or spin button widget, and its spin button role is not implemented: no widget sets a number by stepping it as one control | All | Confirmed |
| [FL-631](#fl-631) | A number field between two step buttons, the nearest thing Flutter's widgets give to a spin button, reports no minimum or maximum, cannot be stepped by a screen reader, and takes none of the keys that step a spin button | All | Confirmed |
| [FL-632](#fl-632) | On the web a text field's `<input>` has no value until the field is first focused, and keeps the value it had when it lost focus: a value set by the app is not in the page | Web | Confirmed |
| [FL-633](#fl-633) | When the button that has keyboard focus is disabled, Flutter moves keyboard focus to the control focused before it, so the next Enter or Space presses that control: at a stepper's limit, the other step button | All | Confirmed |
| [FL-634](#fl-634) | On iOS VoiceOver's cursor leaves an `IconButton` that is disabled while it is on it, for the screen's Back button | iOS | Observed |
| [FL-640](#fl-640) | No widget for choosing one value has the role of a select: a `DropdownButton` is a button whose name holds the value, a `DropdownMenu` a read-only text field, a `CupertinoPicker` an adjustable node with no role; `SemanticsRole.comboBox` cannot be used | All | Confirmed |
| [FL-641](#fl-641) | The open list of a `DropdownButton` or a `DropdownMenu` does not say which item is chosen | All | Confirmed |
| [FL-642](#fl-642) | On the web a `DropdownMenu` with `selectOnly` is a button with no name and no value, and the keyboard focus it takes is on no element | Web | Confirmed |
| [FL-643](#fl-643) | A `DropdownMenu` moves a highlight through its list, not keyboard focus, and nothing says which entry is highlighted; its first keyboard stop is the trailing icon, which has no node | All | Confirmed |
| [FL-644](#fl-644) | A `CupertinoPicker` takes no keyboard focus | All | Confirmed |
| [FL-645](#fl-645) | A letter key does nothing in a `DropdownButton`'s open menu: there is no type-ahead | All | Confirmed |
| [FL-646](#fl-646) | A disabled `DropdownMenuItem` is not marked disabled: it is a menu item and a button with no disabled state | All | Observed |
| [FL-647](#fl-647) | On the web, with VoiceOver on, a `CupertinoPicker`'s range input does not keep DOM focus: given focus, or reached by Tab, it leaves focus on no element, where a native range input keeps it | Web | Observed |
| [FL-650](#fl-650) | No widget or role makes a list from which several items can be chosen: there is no listbox, no option and no multiselectable state on the web, and Android's collection information never says several can be chosen | All (a listbox on the web; Android and iOS have no such role to give) | Confirmed (source read; Chromium's tree) |
| [FL-651](#fl-651) | A `Semantics` value that goes from text to null replaces the node it is on: TalkBack and VoiceOver on iOS leave the control for the app bar's Back | Android, iOS (the node is replaced on every platform) | Confirmed (widget test: a new node id); its effect Observed |
| [FL-660](#fl-660) | No widget for a text field with suggestions has the role of a combo box: `Autocomplete`'s and an editable `DropdownMenu`'s field is a plain text field that says it opens nothing | All | Confirmed |
| [FL-661](#fl-661) | `Autocomplete` says nothing about whether its list of suggestions is open: its field has no expanded state on any platform | All | Confirmed |
| [FL-662](#fl-662) | The suggestion the arrow keys reach is conveyed to no assistive technology: `Autocomplete` moves a highlight only the eye sees, and an editable `DropdownMenu` writes the entry's label into the field | All | Confirmed |
| [FL-663](#fl-663) | No widget says how many suggestions there are: `Autocomplete` announces only "Search results found" or "No results found", when its list goes from empty to not or back, and not on Android; `DropdownMenu` sends no announcement, and only TalkBack, as its list opens, says "fully expanded" and reads the suggestions | All | Confirmed |
| [FL-664](#fl-664) | On the web, Enter in a text field moves the browser's focus off the field even when Flutter keeps its keyboard focus there: typing then goes nowhere, and a screen reader is left on no element | Web | Observed |
| [FL-665](#fl-665) | On the web a text field never has an expanded state: a `DropdownMenu`'s field, open or closed, has no `aria-expanded` | Web | Confirmed |
| [FL-666](#fl-666) | On the web, `MergeSemantics` round a `DropdownMenu` adds a keyboard stop on no element before its field, and a second stop on the field | Web | Observed |
| [FL-667](#fl-667) | A `DropdownMenu` given a new list of entries when it rebuilds forgets the entry the arrow keys reached: Enter then chooses nothing | All | Confirmed |
| [FL-668](#fl-668) | After a suggestion is chosen with a screen reader, the suggestion leaves the tree and the screen reader's focus goes to the app bar's Back, not to the field that now holds the choice | Android, iOS | Observed |
| [FL-669](#fl-669) | Off the web, `MergeSemantics` round a widget whose list is an overlay, such as `Autocomplete`, hides the list's nodes from TalkBack and VoiceOver | Android, iOS | Confirmed |
| [FL-670](#fl-670) | Material's calendar is no grid: no grid, row or column header roles, and the weekday letters over its columns are out of the tree | All | Confirmed |
| [FL-671](#fl-671) | In Material's calendar only the arrow keys move between days: Home, End, Page Up, Page Down and Shift with Page Up or Page Down do nothing | All | Confirmed |
| [FL-672](#fl-672) | The time picker's dial is out of the tree and takes no keys: its hour and minute take keyboard focus, but no key changes them | All | Confirmed |
| [FL-673](#fl-673) | `CupertinoDatePicker`'s and `CupertinoTimerPicker`'s wheels take no keyboard focus, and have no names | All | Confirmed |
| [FL-674](#fl-674) | On the web a date picker opened from the keyboard puts the browser's focus on its first button while Flutter's focus stays on the dialog: Enter and Space there do nothing until a Tab | Web | Confirmed |
| [FL-675](#fl-675) | `showDateRangePicker`'s dialog has no name, its days are not buttons on Android and iOS, and Escape does not close it once focus is inside | All | Observed |
| [FL-676](#fl-676) | On the web the time picker gives the browser's focus to no element of it as it opens, nor while Flutter's focus is on its hour or minute: VoiceOver is not moved into it nor told its name | Web | Confirmed |
| [FL-677](#fl-677) | `CupertinoDatePicker`'s `selectableDayPredicate` does nothing in date mode: a day it refuses can be chosen | All | Confirmed |
| [FL-678](#fl-678) | Web VoiceOver's moves pass over the date picker's year button, which is in the tree | Web | Observed |
| [FL-680](#fl-680) | A segmented control for one choice is a row of buttons that are selected, not radio buttons: `SegmentedButton`, `CupertinoSegmentedControl` and `CupertinoSlidingSegmentedControl` have no checked state, nothing says only one can be chosen, and on the web the state is `aria-current` | All | Confirmed |
| [FL-681](#fl-681) | A one-choice `SegmentedButton` has no radio group's keyboard: each segment is a Tab stop, and the arrow keys move focus without choosing on Android and iOS and do nothing on the web | All | Confirmed |
| [FL-682](#fl-682) | A segment in `disabledChildren` of a Cupertino segmented control is not reported disabled: it has no enabled state, keeps its tap action, and is announced as an ordinary segment | All | Confirmed |
| [FL-690](#fl-690) | Flutter has no rating widget: a star rating that can be set is built from a `Slider` or a radio group, neither of which draws stars | All | Confirmed (source read) |
| [FL-691](#fl-691) | A `CupertinoSlider` has no parameter to word its value: by itself it is always a percentage of its range, "60%" for 3 of 5 stars | All | Confirmed; workaround |
| [FL-692](#fl-692) | On Android a Material `Slider` with keyboard focus is not reported as focused: the control focused before it, Back, still is | Android | Observed |
| **FL-700 to FL-799** | Wave 7, dialogs and overlays | | |
| [FL-700](#fl-700) | On the web a Material dialog has no accessible name: the name `AlertDialog` and `SimpleDialog` give their route, `semanticLabel` included, is on a node inside the dialog's, and a `Dialog` has none | Web | Confirmed |
| [FL-701](#fl-701) | A `Dialog`'s text, unless each piece is in a node of its own, is merged into the dialog's node; on the web that text is then lost | All | Confirmed |
| [FL-702](#fl-702) | On the web, a dialog's title inside a scroll view is not given focus when the dialog opens: DOM focus is on no element of the dialog | Web | Observed |
| [FL-703](#fl-703) | `showGeneralDialog` has no `traversalEdgeBehavior`: on the web Tab leaves its dialog for the browser | Web | Observed; Confirmed for `showModalBottomSheet` and `showCupertinoModalPopup` (C10) |
| [FL-720](#fl-720) | On the web an alert dialog cannot have both a name and a description: the message is its description only while the alert does not name itself | Web | Confirmed |
| [FL-721](#fl-721) | On the web `AlertDialog`'s `semanticLabel` names a node inside the alert, not the alert: Chromium has `alertdialog ""` with a named generic inside; VoiceOver on macOS names the alert from its content and then reads that node again as a group | Web | Confirmed |
| [FL-740](#fl-740) | A modal bottom sheet and a Cupertino modal popup are no dialog, and are not named by their title: no dialog role on any platform; the bottom sheet's route is named "Dialog" on Android, Fuchsia, Linux and Windows, and nothing on iOS and macOS; the popup scopes no route at all | All | Confirmed |
| [FL-741](#fl-741) | On the web, the browser's focus is not moved into a modal bottom sheet or a Cupertino modal popup when it opens: it stays on `flutter-view` | Web | Confirmed |
| [FL-742](#fl-742) | On Android, Back with a persistent bottom sheet open on the app's only route closed the app instead of the sheet | Android | Observed |
| [FL-743](#fl-743) | On the web, with VoiceOver in Chromium, a modal bottom sheet that does not take the browser's focus can trap VoiceOver on its scrim: VO-Right announces the sheet but never enters it | Web (VoiceOver, Chromium) | Observed |
| [FL-760](#fl-760) | A node in an overlay is ordered by its place on the screen: an anchor's popover is read before or after its button by where the button is from the screen's centre, and a popover with no focus scope of its own shown over its button comes before it in the Tab order | All (the web's Tab follows the page instead) | Confirmed (screen readers); Observed (Tab) |
| [FL-775](#fl-775) | No widget says that its button opens a menu: no `aria-haspopup` on the web, no `canOpenPopup` on Android, nothing on iOS | All | Confirmed |
| [FL-776](#fl-776) | `MenuAnchor` and `CupertinoMenuAnchor` give the button no expanded state, the menu no role, and the items no menu item role; off the web the items are not even buttons; on the web `PopupMenuButton`'s items have the wrong places | All | Confirmed |
| [FL-777](#fl-777) | `PopupMenuButton`'s button leaves the tree while its menu is open, so its expanded state is never true | Android, Web | Confirmed |
| [FL-778](#fl-778) | `MenuAnchor` opens its menu with keyboard focus on its button; off the web Tab never enters the menu, and the arrow keys reach an item only where the screen's geometry leads them there | All | Confirmed |
| [FL-779](#fl-779) | On the web the arrow keys do nothing in `PopupMenuButton`'s menu | Web | Confirmed |
| [FL-780](#fl-780) | `PopupMenuButton` opens its menu with keyboard focus on the menu, not its first item | All | Confirmed |
| [FL-781](#fl-781) | Tab stays inside an open menu: it moves between the items, and the menu stays open | All | Confirmed |
| [FL-782](#fl-782) | Home and End do nothing in `MenuAnchor`'s and `PopupMenuButton`'s menus | All | Confirmed |
| [FL-783](#fl-783) | A screen reader does not follow keyboard focus into an anchor's menu: TalkBack with `CupertinoMenuAnchor`, VoiceOver on iOS with `MenuAnchor` and `CupertinoMenuAnchor` | Android, iOS | Confirmed |
| [FL-784](#fl-784) | `CupertinoContextMenu` takes no keyboard focus on the web, and VoiceOver's double tap did not open it on the iOS simulator | Web, iOS | Observed |
| [FL-790](#fl-790) | No toolbar role: `SemanticsRole` has no `toolbar`, the `AppBar` is no container on the web, and a named `Semantics` container is a group | All (measured on the web) | Confirmed |
| [FL-791](#fl-791) | A toolbar is not one Tab stop: no parameter makes a group of controls one stop with the arrow keys between them, and on the web the arrow keys scroll unless the app maps them | Web | Confirmed |
| [FL-792](#fl-792) | An `AppBar`'s actions, and any group of controls with no focus scope of its own, let the arrow keys leave at their ends: `DirectionalFocusIntent` goes to the nearest control in the screen's scope, not only in the group | All | Confirmed |
| **FL-800 to FL-899** | Wave 8, navigation and complex components | | |
| [FL-800](#fl-800) | No parameter sets the adjust step of a slider without `divisions`: a screen reader's step and an arrow key are a fixed 5% or 10% of the range, whatever the values mean | All | Confirmed |
| [FL-810](#fl-810) | `ReorderableListView` and `ReorderableList` move an item by dragging it, or by actions that only assistive technology on Android and iOS is offered: no button, no key, nothing on the web, and nothing announced | All | Confirmed |
| [FL-811](#fl-811) | A reorderable list puts its Move actions on a node round each item: an item with a node of its own, such as a `RadioListTile` or a `Card`, leaves them on a node with no name | Android, iOS | Confirmed |
| [FL-812](#fl-812) | `Draggable`, `LongPressDraggable` and `DragTarget` give a screen reader and the keyboard nothing | All | Confirmed |
| [FL-813](#fl-813) | A `ReorderableList` builds the rows that change places again unless their keys are `GlobalKey`s: a button in them loses keyboard focus to the last control used outside them, often another row's button | All | Confirmed |
| [FL-814](#fl-814) | After one of a reorderable list's own Move actions the moved item's semantics node is a new one on Android and iOS; TalkBack's focus goes to the top of the screen, and where VoiceOver's cursor goes was not measured | Android, iOS | Confirmed |
| [FL-815](#fl-815) | On the web, asking again for keyboard focus on a control whose element lost the browser's focus changes nothing: Flutter's keys work, the browser's focus stays on the page | Web | Observed |
| [FL-816](#fl-816) | On a desktop, a browser included, `ReorderableListView`'s default drag handle is drawn over the end of each item, on top of a `ListTile`'s trailing button | Desktop and web | Confirmed (widget test) |
| [FL-817](#fl-817) | A `CupertinoRadio` that is not chosen is under 3:1 on a light page and on a dark one, and in dark mode its `inactiveColor` is painted at 14% to 29% | All | Confirmed |
| [FL-820](#fl-820) | No scroll view takes keyboard focus, and none has a parameter for it | Android, iOS, Web | Confirmed |
| [FL-821](#fl-821) | A scroll key goes only to the nearest scroll view round the focused control, whichever way that one scrolls, and is used up there even when it moves nothing | Android, iOS, Web | Confirmed |
| [FL-822](#fl-822) | On iOS a tap on the track of a `Scrollbar` or a `CupertinoScrollbar` moves nothing | iOS | Confirmed |
| [FL-823](#fl-823) | On iOS, VoiceOver's move forward through XCTest leaves out what is wholly out of view in a Flutter scroll view | iOS | Observed |
| [FL-824](#fl-824) | Apple's Full Keyboard Access has nothing to stop on in a Flutter scroll view that holds only text | iOS | Confirmed (source read); its effect not measured |
| [FL-825](#fl-825) | On the web a control cut by the edge of its scroll view has an element only as wide as the part in sight, so its text wraps in it, hangs out below, and takes the clicks meant for what is under it | Web | Observed |
| [FL-826](#fl-826) | Tab scrolls only towards the end and Shift+Tab only towards the start, so in a view that was scrolled away from focus they leave the next control with focus out of sight | Android, iOS, Web | Confirmed |
| [FL-827](#fl-827) | In Chromium, when VoiceOver reads the text of a scroll view that holds no control, keyboard focus goes to the page's body; with focus put there by script and VoiceOver off, no key scrolls until the next Tab | Web | Observed |
| [FL-830](#fl-830) | On the web a `NavigationBar` is a list of tabs with no tab panels | Web | Confirmed |
| [FL-831](#fl-831) | On the web a `NavigationBar`'s destinations are tabs, and a `BottomNavigationBar`'s, a `NavigationRail`'s and a `NavigationDrawer`'s are buttons, named "Home Tab 1 of 3" in no tab list: none of the four gives links | Web | Confirmed |
| [FL-840](#fl-840) | Flutter has no breadcrumb widget, and no widget sets the navigation role or the list roles | All | Confirmed |
| [FL-850](#fl-850) | On Android and iOS a `TabBar`'s tab has no role, and neither the bar nor a `TabBarView`'s panel has one; a `NavigationBar`'s destination is a button | Android, iOS | Confirmed |
| [FL-851](#fl-851) | On the web a `TabBar`'s and a `NavigationBar`'s tab list has no name, and no parameter gives it one | Web | Confirmed |
| [FL-852](#fl-852) | Each tab of a `TabBar` and each destination of a `NavigationBar` is a Tab stop of its own; on the web the arrow keys, Home and End do not move between them | All | Confirmed |
| [FL-853](#fl-853) | A `TabBarView`'s panel is not named by its tab and nothing ties the two; a page that does not scroll is merged into the panel's own node | All | Confirmed |
| [FL-854](#fl-854) | `CupertinoTabBar` takes no keyboard focus from Flutter's Tab key, and its tabs have no role | All | Confirmed |
| [FL-855](#fl-855) | In the iOS simulator VoiceOver stops with no speech on some scroll views that scroll: a scrollable `TabBar`, a `ListView`, a `SingleChildScrollView` and a `CarouselView`, but not a `PageView` | iOS | Observed |
| [FL-860](#fl-860) | Nothing can say "carousel" or "slide": no role description in the framework, and no such role | All (measured on the web) | Confirmed |
| [FL-861](#fl-861) | `PageView` and `CarouselView` do not say how many slides there are, nor which one is shown | All | Confirmed |
| [FL-862](#fl-862) | `CarouselView` lays an ink well over every slide by default: each slide is a Tab stop with a tap action that does nothing, and off the web it takes the taps meant for a button in the slide | All | Confirmed |
| [FL-863](#fl-863) | `TabPageSelector` says "Tab 2 of 5" whatever it stands for, and its dots say nothing | All | Confirmed |
| [FL-864](#fl-864) | `CarouselView.weighted(flexWeights: [1])` builds the next slide with no width: it is in no tree, and Tab stops on its button all the same | All | Confirmed |
| [FL-865](#fl-865) | `CarouselView.weighted(flexWeights: [1])` works out too small an end: `animateToItem` over several slides stops short with frames of 25 ms or more | Android; web and desktop on Android, Windows and Linux | Confirmed |
| [FL-866](#fl-866) | On the web the element of a sideways `CarouselView` scrolls up and down as well: End, pressed on a button in a slide, can move that element away from the picture, and not the page | Web | Confirmed |
| [FL-870](#fl-870) | Flutter has no chart widget: a chart is drawn, and gives assistive technology nothing until the app says what each point is | All | Confirmed (source read) |
| [FL-871](#fl-871) | A chart redrawn through `CustomPainter(repaint:)` can keep the old semantics: they follow only when something else in the frame has the chart's part of the tree built again | All | Confirmed |
| [FL-872](#fl-872) | A painted node drops `attributedLabel` and its like, and `customSemanticsActions`, without a word | All | Confirmed |
| [FL-873](#fl-873) | The nodes of one painter are a flat list: a `CustomPainterSemantics` has no children | All | Confirmed (source read) |
| [FL-890](#fl-890) | On the web a page that is the primary scroll view takes the scroll keys from a control that has the browser's focus and none of Flutter's: the arrow keys no longer step a `CupertinoSlider` or a picker | Web | Confirmed |
| **FL-900 to FL-999** | Wave 9, the batch 10 techniques | | |
| [FL-945](#fl-945) | A closed `MenuBar` takes no keyboard focus: Tab goes past it, and no key opens it unless the app registers one | All | Confirmed |
| [FL-946](#fl-946) | An arrow key that goes to an item directly in a `MenuBar` closes the bar and loses the place | All | Confirmed |
| [FL-947](#fl-947) | A tap on a menu in a menu closes it again at once while another item has keyboard focus | All | Confirmed |
| [FL-948](#fl-948) | Escape in a `MenuBar` closes every menu at once and leaves the bar | All | Confirmed |
| [FL-949](#fl-949) | A disabled menu item takes no keyboard focus | All | Confirmed |
| [FL-950](#fl-950) | Down on a submenu's button that is last in its menu goes into the submenu | All | Confirmed |
| [FL-951](#fl-951) | Enter on a `MenuBar` button closes its open menu instead of going into it | All | Confirmed |
| [FL-952](#fl-952) | `MenuAcceleratorLabel`'s letters do nothing on Android: with Alt held the letter has no character | Android | Confirmed |
| [FL-953](#fl-953) | `MenuAcceleratorLabel`'s letters open a menu bar that a dialog, another page or another tab covers | Linux, Windows, web there | Confirmed |

---

## FL-001

**Disabled `CupertinoButton` reports no disabled state.**

- Status: Confirmed. Flutter 3.47.5. Android, iOS, Web.
- Widgets: `CupertinoButton`, `CupertinoButton.filled`, `CupertinoButton.tinted`.
- WCAG: 4.1.2 Name, Role, Value.
- What happens: with `onPressed: null` the button looks disabled and ignores
  taps, but its semantics have the button flag only. There is no enabled
  state, and a tap action is still listed. Material buttons report
  `hasEnabledState` with `isEnabled: false` and no tap action.
- What users get: screen readers announce an ordinary button. VoiceOver on iOS
  says "Delete Button" where a Material button says "Submit dimmed Button";
  TalkBack says "Delete / Button" with "Double-tap to activate"; on web there
  is no `aria-disabled`.
- Cause (SDK source read): `packages/flutter/lib/src/cupertino/button.dart`
  wraps its child in `Semantics(button: true, …)` and never sets `enabled`.
- Reproduce: example `/t/C01/bad-cupertino-disabled`. Asserted in
  `test/techniques/c01_button_test.dart` (enabled state is `Tristate.none`),
  `web_tests/c01_button.spec.js`, `C01ButtonTest.kt`, and
  `C01ButtonUITests.swift`. Each test is written to fail when this is fixed.
- Workaround: `Semantics(enabled: false, child: CupertinoButton(onPressed: null, …))`.
  Verified on all three platforms in `/t/C01/good-cupertino` ("Delete dimmed
  Button", "Button. disabled", `aria-disabled="true"`). The stray tap action
  remains but does nothing.
- Also in F12 (2026-12-18): `good-cupertino`'s Increase, disabled at its maximum, is enabled with its tap action on Android and iOS and has no `aria-disabled` on the web; asserted by every F12 tree layer. Flutter's keyboard focus still leaves it (FL-633).
- Also in I13 (2026-12-24): `good-cupertino`'s Move up and Move down,
  disabled at the first and last place, are reported enabled; asserted by
  every I13 tree layer.
- Also in I07 (2026-12-24): `good-cupertino`'s Larger, disabled at Extra
  large, is enabled with its click action on Android, enabled on iOS, and
  has no `aria-disabled` on the web; asserted by the tests at Extra large
  (FL-633) in `test/techniques/i07_adjustable_test.dart`,
  `web_tests/i07_adjustable.spec.js`, `I07AdjustableTest`
  (`cupertino_tabGoesPastTheSliderToTheButtonsAndSpaceMovesTheSize`) and
  `I07AdjustableUITests` (`testGoodCupertinoAtTheEndFocusGoesToSmaller`),
  each written to fail when this is fixed.
- Upstream issue: none found in three searches of flutter/flutter on
  2026-11-12. To be filed.

## FL-002

**Enter does not activate a `CupertinoButton` on web.**

- Status: Confirmed. Flutter 3.47.5. Web only.
- WCAG: 2.1.1 Keyboard. APG Button says Enter and Space both activate.
- What happens: Tab reaches the button and Space activates it; Enter does
  nothing.
- Cause (SDK source read): on web `WidgetsApp` maps Enter to
  `ButtonActivateIntent` (`_defaultWebShortcuts` in
  `packages/flutter/lib/src/widgets/app.dart`). `CupertinoButton` registers an
  action for `ActivateIntent` only. Material's `InkWell` handles both.
- Reproduce: a plain `CupertinoButton` on web: Tab to it and press Enter.
  `test/techniques/c01_button_test.dart` asserts that the plain button has no
  action registered for `ButtonActivateIntent` (written to fail when this is
  fixed). On Android and iOS Enter is `ActivateIntent` and works.
- Workaround, applied in `/t/C01/good-cupertino`: wrap the button in
  `Actions(actions: {ButtonActivateIntent: CallbackAction(onInvoke: …)})` that
  calls the same callback. `web_tests/c01_button.spec.js` requires Enter and
  Space to each activate it once.
- Also seen in S13 (2026-11-15): Enter does not toggle a `CupertinoSwitch`
  on web; Space does. The APG Switch pattern makes Enter optional, so
  `/t/S13/good-cupertino` adds no action for it, and
  `web_tests/s13_roles_and_traits.spec.js` requires Space only. F09
  (2026-11-17) asserts it: `web_tests/f09_switch.spec.js` requires Enter to
  leave `/t/F09/good-cupertino` unchanged, written to fail when it is
  fixed, and Enter toggles the Material and custom switches there.
- Also seen in I03 (2026-11-18), the same mechanism: a
  `CupertinoActionSheetAction` registers an action for `ActivateIntent`
  only (`cupertino/dialog.dart`, read in the source). In the I03 probe on
  the web (`docs/evidence/probes/i03/web_round2.txt`, fixture `p6`) Enter
  on one left the sheet open and Space then closed it. The I03 widget test
  "FL-002" asserts that the plain action has no action for
  `ButtonActivateIntent`, written to fail when it has; `/t/I03/good-cupertino`
  wraps each action and its Remove buttons the same way as C01, and
  `web_tests/i03_focus_management.spec.js` presses Enter on them.
- Also in C14 (2026-12-09): `CupertinoMenuAnchor`'s button, a
  `CupertinoButton` as in Flutter's own sample, does not open the menu on
  Enter on the web; Space does, with focus on the first item. Asserted by
  `web_tests/c14_menu_button.spec.js` for `good-cupertino`, written to
  fail when Enter opens it, with Space as the positive control in the
  same test. C14 does not add C01's `Actions` wrapper: it would be a fill
  outside the widget's own parameters, and the web is a limitation for
  C14 in any case ([FL-775](#fl-775), [FL-776](#fl-776)).
- Also in F12 (2026-12-18): Enter does nothing on `good-cupertino`'s step buttons on the web, and Space presses them; asserted by F12's web spec.
- The same in F13 (2026-12-18): the button of `good-popup-picker`, a
  `CupertinoButton` that opens a `CupertinoPicker` in
  `showCupertinoModalPopup`, does not open on Enter on the web; Space
  does. Asserted by `web_tests/f13_select_picker_listbox.spec.js`, with
  Space as the positive control in the same test.
- Also in I13 (2026-12-24): Enter does nothing on `good-cupertino`'s move
  buttons on the web, and Space presses them; asserted by I13's web spec.
- Also in I07 (2026-12-24): Enter does nothing on Larger in
  `good-cupertino`, `bad-no-adjust` and `bad-next-value` on the web, and
  Space presses it. Asserted by `web_tests/i07_adjustable.spec.js`,
  written to fail when Enter presses it, with Space as the positive control
  in the same test. The buttons are those examples' only way for the
  keyboard ([FL-120](#fl-120)); the web is a limitation for I07 in any
  case ([FL-028](#fl-028)).
- The same in I14 (2026-12-24): Enter on Done, the `CupertinoButton.filled`
  that closes `good-cupertino`'s screen, does nothing on the web; Space
  closes it. Asserted by `web_tests/i14_scrolling_regions.spec.js`, with
  Space as the control in the same test and Enter on `good-material`'s
  Done, which closes the screen.
- Upstream issue: not found. To be filed.

## FL-003

**`Semantics(header: true)` alone is not a heading for VoiceOver on iOS.**

- Status: Confirmed, Flutter 3.47.5, iOS 27.0 simulator.
- WCAG: 1.3.1 Info and Relationships, 2.4.6 Headings and Labels.
- What happens: `Semantics(header: true, child: Text('Profile'))` is spoken as
  "Profile", with no "Heading". The same text with `headingLevel: 3` is spoken
  as "Profile Heading". A native heading in Apple's Settings app, read through
  the same test API, is spoken as "General Heading", so the API does report
  the trait. An `AppBar` title is affected the same way, because `AppBar`
  marks its title with `header: true` and no level.
- Cause: not investigated.
- Reproduce: `/t/S05/bad-header-only`. Asserted in
  `ios/RunnerUITests/S05HeadingsUITests.swift` (`testVoiceOverSpeech`), written
  to fail when this is fixed; transcript in
  `docs/evidence/S05/voiceover-ios.md`.
- Workaround: set `headingLevel`, with or without `header: true`
  (`/t/S05/good-levels`). For an `AppBar`, wrap the title:
  `AppBar(title: Semantics(headingLevel: 1, child: Text(title)))`. The shell
  does both (`lib/app/widgets.dart`).
- Upstream issue: not searched yet.

## FL-004

**`header: true` on web is always `<h2>`.**

- Status: Confirmed, Flutter 3.47.5, web.
- WCAG: 1.3.1 Info and Relationships.
- What happens: every `Semantics(header: true)` node becomes `<h2>`, whatever
  its place in the page outline, including an `AppBar` title. A page built
  this way has no `<h1>`, and every heading is announced as "heading level
  2". `Semantics(headingLevel: n)` produces the matching `<h1>`–`<h6>`.
- Reproduce: `/t/S05/bad-header-only`. Asserted in
  `web_tests/s05_headings.spec.js`, written to fail if the level changes;
  VoiceOver says "heading level 2 Profile"
  (`docs/evidence/S05/voiceover-web.md`).
- Workaround: always set `headingLevel`, and give the `AppBar` title level 1
  as in FL-003. `web_tests/s05_headings.spec.js` asserts that every screen of
  this app has exactly one `<h1>` and no skipped level.
- Upstream issue: not searched yet.

## FL-005

**`header: true` alone is not a heading on Android, except directly in a list.**

- Status: Confirmed, Flutter 3.47.5, Android 17 emulator. SDK source read.
- WCAG: 1.3.1 Info and Relationships.
- What happens: `Semantics(header: true, child: Text('Profile'))` reports
  `AccessibilityNodeInfo.isHeading == false`, TalkBack does not say
  "Heading", and heading navigation skips it. With `headingLevel` set it is a
  heading.
- Cause (SDK source read): the Android embedding sets the heading property
  from the level only, `result.setHeading(node.headingLevel > 0)` in
  `engine/src/flutter/shell/platform/android/io/flutter/view/BaseRoleConfigurator.java`.
  The header flag is used in one other place: when the node is a direct child
  of a scrollable list it is passed as the "is heading" value of the node's
  collection item info, and Android reports such an item as a heading. So the
  same widget is a heading as a direct `ListView` child and not a heading
  anywhere else, for example inside a `Column`.
- Correction: an earlier version of this entry, from the Phase 1 spike, blamed
  a test identifier on the same node. That was wrong. The spike's heading that
  worked was a direct `ListView` child and the ones that failed were not; the
  identifier was a coincidence.
- Reproduce: `/t/S05/bad-header-only`. Asserted in `S05HeadingsTest.kt`
  (`badHeaderOnlyIsNotAHeadingOnAndroid`), written to fail when this is fixed,
  and in the TalkBack transcript.
- Workaround: set `headingLevel` (`/t/S05/good-levels`). Android has one
  heading level, so any level from 1 to 6 gives the same result there.
- Upstream issue: not searched yet.

## FL-006

**Any tappable node is `role="button"` on web.**

- Status: Confirmed, Flutter 3.47.5, web.
- What happens: a `GestureDetector(onTap:)` around a `Container` with no
  `Semantics(button: true)` is exposed as `<flt-semantics role="button">` with
  no `tabindex`. VoiceOver says "Save button". On Android it is an
  `android.view.View` and on iOS static text, with no button role.
- Why it matters: on web a control can sound like a button to a screen reader
  user and still be unreachable from the keyboard (2.1.1). It also means a
  missing button role cannot be demonstrated on web.
- Reproduce: `/t/C01/bad-gesture-only`. Asserted in
  `web_tests/c01_button.spec.js` and `web_tests/vo/c01_button_vo.spec.js`.
- Workaround: not applicable; use a real button widget or
  `FocusableActionDetector` (`/t/C01/good-custom`).
- Upstream issue: not searched yet. This may be intended behaviour.

## FL-007

**`Semantics(identifier:)` inside a button strips the button's name.**

- Status: Confirmed, Flutter 3.47.5, Android 17 and iOS 27. First seen in
  spike K2. Asserted by the widget test "bad-inside",
  `S22SemanticsIdentifiersTest.badInsideLeavesTheButtonWithNoName`,
  `S22SemanticsIdentifiersUITests.testBadInsideLeavesTheButtonWithNoName`,
  and the TalkBack and iOS VoiceOver walks of S22.
- What happens: `FilledButton(child: Semantics(identifier: 'x', child: Text('Save draft')))`
  produces two nodes on Android and iOS: a `Button` with no name and a
  separate text node carrying the label and the identifier. TalkBack and
  VoiceOver announce just "Button". An identifier added for testing has made
  the control inaccessible (4.1.2). The S22 probe saw the same split inside
  `OutlinedButton.icon`, `CupertinoButton`, and `ListTile`
  (`docs/evidence/probes/s22`, fixtures 02, 12, 20, 22).
- On the web the tree splits the same way, and the identifier is on an
  element inside the button, but the button keeps its name: a button's
  accessible name is computed from its content
  (`web_tests/s22_semantics_identifiers.spec.js`, "bad-inside").
- The same inside a SnackBar's message (C13, 2026-11-22; widget test
  only, `docs/evidence/probes/c13/flutter_test_identifier.txt`, as
  Android): with `SnackBar(content: Semantics(identifier: 'message', child:
  Text('Message archived')))`, the SnackBar's own node keeps the live
  region and the dismiss action and has no label, and the words and the
  identifier are on a node of their own inside it, which is not a live
  region; with the text alone, the SnackBar's node is the live region with
  the words. What a screen reader announces for the split one was not
  measured. C13's examples put no identifier on a message, and the tests
  find it by its words.
- Cause: a `Semantics` with an identifier is a node boundary for the text
  under it, so the text can no longer merge up into the button. Not read in
  the SDK source; this is from the trees.
- Workaround: put the identifier outside the control and merge it:
  `MergeSemantics(child: Semantics(identifier: 'x', child: FilledButton(…)))`.
  This is the project's `TestId` widget (`lib/catalog/test_id.dart`) and gives
  one node with role, name, and identifier on all three platforms. A plain
  outer `Semantics(identifier:)` without `MergeSemantics` is
  [FL-043](#fl-043).
- The same in C07 (2026-12-24): an identifier inside a `Tab` is a node of
  its own and turns the tab's name round, "Tab 1 of 3" then "Overview"
  (widget test, `docs/evidence/probes/c07/more.txt`, r01, with r02 as the
  control; on the web, where the name has no place in it, it does not).
  C07's tabs have no identifier, and the tests find them by role and name.
- Upstream issue: not searched yet (D25).

## FL-008

**`IconButton` tooltip is read as a second item by VoiceOver in Chromium.**

- Status: Observed, Flutter 3.47.5, macOS 27.0.1, VoiceOver with Playwright's
  Chromium build. Consistent across four runs.
- What happens: for `IconButton(tooltip: 'Close')`, swiping forward reads
  "Close button", then a second item "Close", then an empty item, before the
  next element. Playwright's WebKit build, TalkBack, and VoiceOver on iOS read
  the button once. The DOM for the button is a single
  `<flt-semantics role="button">Close</flt-semantics>`.
- Cause: not investigated. Possibly the tooltip exposed as separate content.
  C12 (2026-11-21) recorded VoiceOver in Chromium and WebKit on seven
  Material tooltips, an `IconButton(tooltip:)` among them: each button was
  read once, no tooltip was shown, and nothing was read twice
  (`docs/evidence/probes/c12/voiceover-web-round1-fail.md.txt`). Why C01's
  reading differed was not found.
- Evidence: `docs/evidence/C01/voiceover-web.md`, `good-icon` and
  `bad-role-in-name` rows under chromium.
- Workaround: none known.
- Upstream issue: not searched yet.

## FL-009

**`textContrastGuideline` checks disabled text.**

- Status: Confirmed, Flutter 3.47.5 (`flutter_test`).
- What happens: `meetsGuideline(textContrastGuideline)` fails on the label of a
  disabled Material or Cupertino button (ratios 2.87 light and 2.26 dark for
  `FilledButton` on the default indigo theme). WCAG 1.4.3 exempts text that is
  part of an inactive user interface component.
- Effect here: the Button widget tests skip the contrast guideline for
  examples that contain a disabled button
  (`test/techniques/c01_button_test.dart`).
- Upstream issue: not searched yet.

## FL-010

**Live region text is announced when the screen opens.**

- Status: Observed, Flutter 3.47.5. TalkBack on Android 17; also seen in
  Flutter web's announcer element.
- What happens: a `Semantics(liveRegion: true)` node that is present when a
  route opens is announced immediately ("Activations: 0", "Cart is empty"),
  before the user has done anything. On Android the announcement can also
  interrupt or delay speech for the element that receives focus. On web the
  text is written to the polite announcer as the screen appears.
- Why it matters: 4.1.3 Status Messages is about changes; reading initial
  content is noise.
- Effect on the tests: the web suites wait for these opening announcements to
  clear before recording (`web_tests/i12_announcements.spec.js`), and the
  TalkBack walks wait for the screen's own speech to finish.
- Workaround: none applied. Not adding the live region until there is
  something to announce avoids it, at the cost of the first message.
- Also in F12 (2026-12-18): `good-live-value`'s "Tickets: 4" is written to `flt-announcement-polite` when the screen opens, before any step; asserted by F12's web spec.
- Also in I13 (2026-12-24): each example's "Nothing moved yet" is written to
  `flt-announcement-polite` when the screen opens; asserted by I13's web
  spec.
- Upstream issue: not searched yet.

## FL-011

**Lazy lists expose only content near the viewport.**

- Status: Confirmed on web, Flutter 3.47.5; measured on Android and iOS as
  well in S08 (below).
- WCAG: 1.3.1 Info and Relationships, 2.4.1 Bypass Blocks (heading navigation).
- What happens: `ListView` builds only the children near the viewport, and
  only those are in the accessibility tree. With the technique screen in a
  `ListView`, the browser's tree held four of the page's twelve headings on
  load; after scrolling to the end it held two, and the earlier ones were
  gone. A screen reader's heading list, link list, and find therefore show
  only part of the page, and which part depends on scroll position.
- Reproduce: was `PageScaffold` in `lib/app/widgets.dart` before it was
  changed. Counted with Playwright (`h1,h2,h3` in the DOM before and after
  scrolling).
- Workaround: for pages of modest length, `SingleChildScrollView` with a
  `Column`, which lays out everything. The shell does this now, and
  `web_tests/c01_button.spec.js` asserts that the last section's heading is in
  the tree without scrolling. Long or unbounded lists still need a lazy list;
  what to do there is a question for the list techniques (S12, C-group).
- Measured on every platform in S08 List semantics (2026-11-26, probe
  `docs/evidence/probes/s08/`, fixture p08: a `ListView.builder` of 30
  items in a box 200 high inside the page), and asserted by S08
  `bad-lazy-list` in the widget and web tests:
  - Widget tests: items 1 to 13 are nodes when it opens, 7 to 13 of them
    flagged hidden; scrolled to its end, 18 to 30 (`flutter_test.txt`).
  - Web (Chromium, Playwright): the page holds items 1 to 13 when it opens and 18 to 30 after the
    mouse wheel scrolls it to its end (`web.txt`).
  - Android: the visible items only, 1 to 6, in the tree when it opens;
    after each `ACTION_SCROLL_FORWARD` the items then in view
    (`android-tree.txt`).
  - iOS: items 1 to 13 are elements when it opens (`ios.txt`). VoiceOver,
    moving forward from the line above the list, stopped once with no
    speech, read items 1 to 6, the ones in view, and then went to the line
    after the list: items 7 to 30 were not reached by moving forward, and
    the list was not scrolled. VoiceOver's three-finger scroll was not
    tried.
    The same in FL-823, beside a UIKit view that was read to its end.
  - VoiceOver on the web, moving with `next()` through S08 `bad-lazy-list`:
    how far it goes varied between recordings in both browsers, and the
    cause was not found. Six recordings (2026-11-26 and 27, with no end
    witness) ended at item 13, the last in the page when it opens, in
    Chromium and WebKit. Four with an end witness (2026-11-28,
    `docs/evidence/probes/s08/voiceover-web-round7-fail.md.txt` to
    `voiceover-web-round10-fail.md.txt`) ended in Chromium at items 30, 22,
    30 and 20, and in WebKit at items 13, 13, 21 and 30, VoiceOver
    scrolling the list as it moved; the fifth
    (`docs/evidence/S08/voiceover-web.md`) ended at item 13 in both. S08's row
    therefore proves only that items 1 to 13 are read, with no list role,
    and that whatever is read beyond them is the next items in order.
  - What each platform says about the list itself is FL-312 (web) and
    FL-313 (Android); on iOS a list is a container of no particular kind (FL-310).
- Tab as well (I14 probe, 2026-12-24, fixtures `b5` and `b5n`, Chromium):
  in a `ListView.builder` of text whose next button is item 20, below what
  is built, Tab never reached that button and went on to the control after
  the list; with every item built it did.
  The same on Android and iOS (`android.txt`, `ios.txt`).
- Upstream issue: not searched yet. Lazy building is by design; the effect on
  assistive technology navigation is the limitation.

## FL-012

**A web live region announcement can be erased by an earlier one's clear timer.**

- Status: Confirmed by reading the engine source, Flutter 3.47.5, web. Seen
  as a test failure on CI. Whether a screen reader actually loses speech
  because of it has not been tested.
- WCAG: 4.1.3 Status Messages.
- What happens: Flutter web does not put `aria-live` on the live region's own
  node. It copies the text into a shared `<flt-announcement-polite>` element
  and empties that element 300 ms later (`liveMessageDuration`). Each
  announcement starts its own clear timer and nothing cancels the earlier
  ones, so when two announcements are less than 300 ms apart the first one's
  timer empties the element while it holds the second one's text. With a live
  region that is present when a screen opens (see FL-010), a change made
  within 300 ms of opening is affected.
- Cause (SDK source read):
  `engine/src/flutter/lib/web_ui/lib/src/engine/semantics/accessibility.dart`,
  `AccessibilityAnnouncements.announce`.
- How it showed up: `web_tests/c01_button.spec.js` read the element once after
  clicking Save and found it empty on a slower CI machine. The test now
  records every value the element is given.
- Workaround: none applied. To be examined in I12 Announcements with a real
  screen reader.
- Also in F12 (2026-12-18): F12's web spec asserts the timer for each step of `good-live-value`: the value written, then the element emptied 200 to 1000 ms later.
- Upstream issue: not searched yet.

## FL-013

**A web link with `linkUrl` is followed by the browser as well as by `onTap`.**

- Status: Confirmed, Flutter 3.47.5, web (Playwright Chromium).
- What happens: `Semantics(link: true, linkUrl: uri)` around a tappable widget
  becomes a real `<a href>`. A click runs the widget's `onTap` and the browser
  also follows the `href` in the current tab. If `onTap` opens the URL in a
  new tab (the usual `launchUrl`), one click opens the destination twice: the
  current tab is replaced and a new tab opens. A key press is different:
  Flutter handles Enter itself and the anchor is not followed, so `onTap` is
  the only thing that navigates.
- Why it matters: a link must have one predictable result (3.2.5 Change on
  Request is AAA, but an unexpected second tab and a lost page is a failure
  of the link either way).
- Reproduce: was `ExternalLink` in `lib/app/widgets.dart` before it was
  changed; clicking "WCAG 2.2" on the about screen navigated the tab and
  opened a second one.
- Workaround, applied: on web the tap does nothing and the browser follows
  the anchor, which also keeps Ctrl- and Command-click working as they do for
  any link. Enter is mapped with `Shortcuts` and `Actions` to open the URL in
  the same tab, since the key press never reaches the anchor.
  `web_tests/c01_button.spec.js` asserts: click and Enter each end on the
  destination in this tab with no second tab; Ctrl/Command-click opens
  exactly one new tab and leaves this one alone; Space does nothing.
- Measured again in C03 Stand-alone link (2026-11-20), with an address in
  the app (`linkUrl: Uri.parse('#/t/C03')`) and a widget whose `onTap`
  pushes the same route with `Navigator`, as an app does off the web
  (`/t/C03/bad-app-also-follows`), with `InkWell`'s Enter and Space given to
  the browser as in the workaround below. In Chromium, five runs out of five
  for each:
  - A mouse click, and Tab then Enter, navigate and end where they began:
    the address goes to `#/t/C03` and back, the example stays on screen,
    and the app's Back then goes to the technique's page and a second Back
    to the catalog, as from an example opened by its address
    (`docs/evidence/probes/c03/web_twice.txt`, `web_twice_enter.txt`).
  - A DOM click with no pointer events, the kind assistive technology can
    send, opens the technique's page twice, and the address bar keeps the
    example's address: one Back leaves the technique's page on screen
    (`web_twice_dispatch.txt`). What VoiceOver's own activation sends was
    not measured.
  - Why the two navigations end this way was not found. Asserted in
    `web_tests/c03_stand_alone_link.spec.js`.
  - So with the app following the link as well, Enter does not follow it.
    That breaks the usual keyboard activation, but WCAG 2.1.1 Keyboard is
    not shown to fail: the page the link goes to is the technique's own
    page, which the screen's Back button also opens from the keyboard.
    Space was not tried on that example.
- Which keys reach the anchor, measured in the C03 probe
  (`docs/evidence/probes/c03/web.txt`): Enter follows an `<a href>` only when
  no Flutter widget takes the key. An `InkWell` or a `TextButton` takes it
  (only `onTap` runs); a `Focus` with no actions, a `GestureDetector`, and a
  `CupertinoButton` ([FL-002](#fl-002)) do not, and the browser follows the
  link. Space never follows it, as for any link. An `<a href>` with no
  `Focus` widget at all is still reached by Tab: the browser makes the
  anchor focusable by itself, while Flutter's focus knows nothing of it.
- The workaround with no plugin, verified in C03's good examples on every
  layer: on the web the widget's `onTap` does nothing, and Enter and Space
  are bound to `DoNothingAndStopPropagationIntent` above the `InkWell`,
  which stops them in Flutter without handling them, so the browser gets
  them. The browser then follows the link once on a click, on a DOM click,
  and on Enter, and opens it in a new tab on Command- or Ctrl-click.
- `url_launcher`'s `Link` widget, which this entry asked about, is a plugin,
  which D30 rules out. Source read (`url_launcher` 6.3.3,
  `url_launcher_web` 2.4.3): on the web it puts
  `Semantics(link: true, linkUrl:)` round its builder's widget and a
  platform view with an `<a>` of its own over it, and decides between the
  browser and `launchUrl` per click; off the web it adds no semantics at
  all, so its builder's `TextButton` is a button on Android and iOS (C03
  probe fixture p12).
- Measured again in I16 (`docs/evidence/probes/i16/web.txt`), with a
  `TextButton` that pushes the same route, merged into a link with an address
  in the app (p12 with `isSemanticButton: null`, p15 with the default; both
  the same) or inside one, not merged (p14, the same again):
  - A mouse click ends where it began, on the fixture's own page.
  - A DOM click with no pointer events opens the page, and the address bar
    keeps the old address; one Back leaves the page on screen.
  - Enter and Space each open the page once, by the app; the browser does
    not follow the link.
  - With no address (p13) all four open the page once, by the app, from an
    `<a>` with no `href`. It is not a link to a browser: Chromium's tree
    does not give it an address, and there is nothing to open in a new tab.
  - The control is C03's `MaterialLink` (p16): a click, a DOM click and Enter
    are each followed once, by the browser, and Space does nothing.
- Measured in I16 for other widgets too, with an `onPressed` or `onTap` that
  opens nothing (`docs/evidence/probes/i16/web-links.txt`, q01 to q10). Round
  a `CupertinoButton` a click, a DOM click and Enter each follow the link
  once, and Space opens nothing. Round a `TextButton`, an `InkWell` or a
  `ListTile` a click follows it once and Enter does not follow it. The rest
  are in I16's spec, section 4.1. Not covered: any screen reader, how focus
  looks, Android and iOS, and the Widgetbook.
  In an app whose pages follow the address (`MaterialApp.router`) a link to a
  page already in the history opened no second copy of it.
- Upstream issue: not searched yet.

## FL-014

**`CupertinoListSection` does not expose its header as a heading.**

- Status: Confirmed, Flutter 3.47.5. Android, iOS, Web. SDK source read.
- WCAG: 1.3.1 Info and Relationships.
- What happens: the `header` of `CupertinoListSection` (and
  `CupertinoListSection.insetGrouped`) is drawn in the section-header style
  but is plain text to assistive technology. VoiceOver says "Notifications"
  with no "Heading", TalkBack the same, and on web it is not a heading
  element.
- Cause (SDK source read): `packages/flutter/lib/src/cupertino/list_section.dart`
  adds no `Semantics` to the header.
- Reproduce: `/t/S05/bad-cupertino-section-header`. Asserted at every layer:
  `test/techniques/s05_headings_test.dart`, `web_tests/s05_headings.spec.js`,
  `S05HeadingsTest.kt`, and the three transcripts in `docs/evidence/S05/`.
  The widget test is written to fail when this is fixed.
- Workaround: pass a header that is a heading,
  `header: Semantics(header: true, headingLevel: 3, child: Text('…'))`
  (`/t/S05/good-cupertino`).
- Upstream issue: not searched yet.

## FL-015

**On Android, TalkBack stops speaking a text field's label once it has a value.**

- Status: Confirmed, Flutter 3.47.5, Android 17 emulator, TalkBack 17.0. SDK
  source read for how the label is exposed; TalkBack's side is observed, not
  read.
- WCAG: 4.1.2 Name, Role, Value; 3.3.2 Labels or Instructions.
- What happens: a field with `InputDecoration(labelText: 'Email')` is read as
  "Email, Edit box" while empty. With "abc" typed it is read as "abc, Edit
  box", whether or not it is being edited. The label is still in the tree. A
  field named with `Semantics(label:)` behaves the same. On iOS VoiceOver
  says "Email abc Text field", and on web "abc … Email edit text".
- Cause: Flutter's Android embedding puts a text field's label and hint
  together into the node's hint text (`getTextFieldHint()` in
  `AccessibilityBridge.java`, applied with `setHintText` in
  `BaseRoleConfigurator.java`) and sets nothing else that names the field.
  TalkBack spoke that hint only for an empty field.
- Reproduce: `/t/F01/good-label`, type into Email, move TalkBack focus away
  and back. Captured by `python3 tool/talkback.py F01`
  (`f01-good-label-email-filled` in `docs/evidence/F01/talkback-android.md`).
  The expectation is written to fail when "Email" starts being spoken.
- Workaround: none found within the SDK. A separate visible label that is
  left in the tree is read as its own stop before the field, which helps a
  user exploring in order but does not name the field.
- Instructions go the same way (F02). A field's hint is in the same hint
  text, "Username, 4 to 10 characters, no spaces.", and is read only while
  the field is empty: with "abc" typed TalkBack read "Editing.", "abc",
  "Edit box" (`f02-good-helper-username-filled` in
  `docs/evidence/F02/talkback-android.md`, written to fail when the label
  or the instruction starts being spoken). VoiceOver on iOS and on the web
  still read the hint of a filled field. What F02 does about it: the
  visible instruction is kept as an element of its own (helper text, a
  form row's help text, or a `Text`). It is still an element of its own
  in the tree after the field has a value, and TalkBack reads the whole
  instruction when focus is put on it (`f02-good-helper-rule` and
  `f02-good-helper-rule-filled`). Whether a swipe from the filled field
  lands on it was not tested: swipes and Alt or Meta arrow-key commands
  did not move TalkBack focus on the emulator, in F02 as in S03. It does
  not put the instruction back on the field.
- The same goes for an error. `InputDecoration.errorText` is put in the
  field's semantics hint, which joins the label in the hint text ("Email,
  Enter an email address…"), so a field in error that has a value was
  read "Editing.", "abc", "Edit box", with neither its label nor its
  error. Found in F06 and asserted by `f06-good-form-email-filled` in
  `docs/evidence/F06/talkback-android.md`; see [FL-180](#fl-180) for why
  nothing else on the field carries the error.
- Also in F12 (2026-12-18): a number field labelled Quantity, filled with 4, is read by TalkBack as "4 / Edit box" with no name; the label is the `EditText`'s hint only. Asserted by F12's Android test and TalkBack walk.
- The same in F05, for a value the app filled in. A field given its text
  by `initialValue` or by its controller, never focused, is read the same
  way: "ORD-0042", "Edit box" (F05 probe,
  `docs/evidence/probes/f05/android.txt`). So the billing street address
  the "same as shipping" box copied, and the order number carried into a
  second step, are heard as values with no field name
  (`f05-good-same-as-shipping-bill-street`, `f05-good-cupertino-bill-street`
  and `f05-good-steps-confirm-order` in `docs/evidence/F05/talkback-android.md`,
  written to fail when the label starts being spoken; the empty field of
  `bad-asks-again` is read with its label). F05 is a limitation on Android
  for this.
- Upstream issue: not searched yet.

## FL-016

**Cupertino text fields have no label.**

- Status: Confirmed, Flutter 3.47.5. Android, iOS, Web.
- WCAG: 1.3.1 Info and Relationships; 3.3.2 Labels or Instructions; 4.1.2
  Name, Role, Value.
- What happens: `CupertinoTextField` has a `placeholder` and no label
  parameter. The placeholder names the field only while it is empty; once
  text is typed the field has no name (VoiceOver: "abc Text field"). A
  `CupertinoFormRow(prefix: Text('Email'), child: CupertinoTextField())` draws
  a label beside the field, but the prefix is separate text and the field is
  unnamed (VoiceOver: "Email", then "Text field").
- Reproduce: `/t/F01/bad-cupertino-placeholder` and
  `/t/F01/bad-cupertino-prefix`. Asserted at every layer:
  `test/techniques/f01_text_fields_test.dart`,
  `web_tests/f01_text_fields.spec.js`, `F01TextFieldsTest.kt`,
  `F01TextFieldsUITests.swift`, and the transcripts in `docs/evidence/F01/`.
- Workaround: name the field with `Semantics(label: 'Email', child: …)` and
  wrap the visible prefix in `ExcludeSemantics` so it is not read twice
  (`/t/F01/good-cupertino`).
- Instructions (F02): a Cupertino field has no hint either, and the
  `helper` of a `CupertinoFormRow` is plain text after the field, not tied
  to it ([F02 probe](evidence/probes/f02/README.md), fixture 08). The same
  workaround carries an instruction: `Semantics(label: 'Username', hint:
  rule, …)` on the field, with the form row's `helper` showing the rule.
  Verified on all three platforms in `/t/F02/good-cupertino`.
- Upstream issue: not searched yet.

## FL-017

**The status and alert roles are announced on web only.**

- Status: Confirmed, Flutter 3.47.5. Android 17 with TalkBack 17.0; web with
  VoiceOver in Chromium; iOS 27.0 with VoiceOver, where both roles are also
  silent (`docs/evidence/I12/voiceover-ios.md`).
- WCAG: 4.1.3 Status Messages.
- What happens: `Semantics(role: SemanticsRole.status, child: Text(…))` and
  `SemanticsRole.alert` become `role="status"` and `role="alert"` on web, and
  VoiceOver announces a change to them. On Android the same nodes are not
  live regions (`AccessibilityNodeInfo.liveRegion` is none) and TalkBack says
  nothing when their text changes. An error shown only this way is silent to
  a TalkBack user.
- The roles cannot be combined with `liveRegion: true` on one node: the
  framework asserts against it (`_noLiveRegion` in
  `packages/flutter/lib/src/semantics/semantics.dart`).
- Also seen on web: the message is carried as the node's `aria-label`, and
  VoiceOver in Chromium reads it twice ("1 item in cart 1 item in cart").
- Reproduce: `/t/I12/bad-status-role-only` and `/t/I12/bad-alert-role-only`.
  Asserted in `I12AnnouncementsTest.kt` (no live region) and in the TalkBack
  transcript (nothing spoken), both written to fail when this is fixed, and
  on web in `web_tests/i12_announcements.spec.js` and the VoiceOver transcript.
- Workaround: use `Semantics(liveRegion: true)` for a status message
  (`/t/I12/good-live-region`). It is announced on Android and web.
- Upstream issue: not searched yet.

## FL-018

**Announcements sent from code are reported as unsupported on Android, and assertiveness is web only.**

- Status: Confirmed, Flutter 3.47.5. SDK documentation and source read;
  behaviour checked on Android 17 with TalkBack 17.0.
- WCAG: 4.1.3 Status Messages.
- What happens:
  - `MediaQuery.supportsAnnounceOf(context)` is false on Android. The SDK
    documentation says Android has deprecated announcement events and to use
    `Semantics` instead. Code that follows the documentation and checks
    support therefore sends nothing on Android.
  - When `SemanticsService.sendAnnouncement` is called anyway on this Android
    version, TalkBack does speak it. The platform says not to rely on that.
  - The `assertiveness` argument "is only supported by the web engine and has
    no effect on other platforms" (SDK documentation). On Android Flutter
    exposes live regions as polite only, so there is no assertive option
    there.
- Effect: there is no single way to announce from code on every platform,
  and no way to make an urgent message assertive off the web.
- Reproduce and workaround: `/t/I12/good-announce` checks
  `supportsAnnounceOf` and, where it is false, makes its visible confirmation
  a live region instead. Asserted in
  `test/techniques/i12_announcements_test.dart` (both branches),
  `I12AnnouncementsTest.kt`, and the TalkBack transcript ("Link copied").
- The same in F15 (2026-12-19): `Autocomplete` (`RawAutocomplete`)
  announces "Search results found" and "No results found" only where
  `MediaQuery.supportsAnnounceOf` is true, so never on Android: F15's
  widget test sends them with `supportsAnnounce` true and not with it
  false, and F15's TalkBack walk hears only the letters typed in its
  `Autocomplete` examples (FL-663).
- Upstream issue: not searched yet.

## FL-019

**Landmark roles have an effect on web only.**

- Status: Observed, Flutter 3.47.5, batch 0 probe (`docs/evidence/probes/batch-0/`). Chromium;
  Android 17; iOS 27.0 with VoiceOver. The navigation landmark: Confirmed,
  measured again in I15 (`docs/evidence/probes/i15/`). Source read: Android's
  `RoleConfiguratorFactory.java` has no case for the role, and the iOS
  embedder does not read a node's role. With no label, that nothing is said
  of it is asserted by `I15NavigationStructureUITests.testVoiceOverSpeech`
  and by I15's TalkBack walk (whole utterances of `good-navigation-bar`).
  The web's role is asserted by I15's widget tests ("skipping the
  destinations") and `web_tests/i15_navigation_structure.spec.js` ("the
  navigation landmark (FL-019)"). The extra stop of a labelled one is
  Observed (I15's probe, p03, p07).
- WCAG: 1.3.1 Info and Relationships, 2.4.1 Bypass Blocks.
- What happens: `Semantics(role: SemanticsRole.main)` and the `navigation`,
  `complementary`, `contentInfo`, `region`, and `form` roles become
  `role="main"` and so on (a `<form>` element for `form`) on web. On Android
  the node is a plain `android.view.View` with no pane title or role. On iOS
  it is an element of type Other. Where the landmark has a label, the label
  becomes an extra stop on mobile that reads only the label ("Primary").
- Effect: landmark navigation exists only on web. On mobile a labelled
  landmark adds a stop that says nothing about what it is.
- The navigation landmark, measured in I15: `Semantics(container: true,
  explicitChildNodes: true, role: SemanticsRole.navigation)` round a
  `NavigationBar` (p02, p03), a `NavigationRail` (p06, p07) and a
  `BottomNavigationBar` (p14).
  - Web (Chromium): `role="navigation"` round the destinations, whose own
    roles do not change. A `label:` is its name ("Main"); without one it
    has none. It is no Tab stop, with a label or without. VoiceOver on
    macOS, in Chromium, stops on it and says "navigation": without a label,
    in 13 walks of 13 in I15's three recordings
    (`docs/evidence/I15/voiceover-web.md`, and two in
    `docs/evidence/probes/i15/`).
  - Android 17, TalkBack: nothing says it is a landmark. Without a label
    TalkBack's "next" makes the same stops as with no landmark (p01, p02).
    With one there is one more stop, which says only "Main" (p03, p07).
  - iOS 27.2, VoiceOver: the same as Android. Without a label the stops are
    those with no landmark (p01, p02); with one there is one more, which
    says only "Main" (p03, p07).
  - So on a screen with one navigation landmark the label is left out, as
    MDN allows when there is only one: the web needs none, and on a phone
    the label is an empty stop. On a phone a heading after the
    destinations, or a bar after the page, is what lets a user get past
    them.
- Workaround: none found yet. To be worked out in S07.
- The navigation landmark round a breadcrumb trail, measured in I16
  (`docs/evidence/probes/i16/`) and asserted by I16's widget tests ("the
  trail") and `web_tests/i16_breadcrumb.spec.js` ("the landmark"). On the
  web `Semantics(role: SemanticsRole.navigation, label: 'Breadcrumb')`
  round a list of buttons is `role="navigation"` with that name, and no Tab
  stop (p01). VoiceOver in Chromium says "Breadcrumb navigation" before the
  list and "end of Breadcrumb navigation" after it (2026-12-25,
  `docs/evidence/I16/voiceover-web.md`). The label with no role is a
  `role="group"` (p09), the role with no label a landmark with no name (p08).
  - A page can have this landmark and another, such as a main navigation
    bar's. Flutter's debug check then asks for a label on each: "navigation
    landmark role should have a unique label" (I16's widget tests, "a second
    navigation landmark on a screen"). A release build shows both, the one
    with no name included (p22).
  - Android 17, TalkBack (`docs/evidence/probes/i16/android-talkback.md`,
    `android-tree.txt`): nothing says that the trail is a landmark. The role
    adds nothing to the tree or to the speech: with it and no name (p08) the
    stops and the words are those of a trail with neither (p07), and with the
    name and no role (p09) those of the full trail (p01). The name is a stop
    of its own ([FL-320](#fl-320)).
  - iOS 27.2, VoiceOver (`docs/evidence/probes/i16/ios.txt`): the same.
    Nothing says that the trail is a landmark, p08 is read as p07, and p09 as
    p01.
  - iOS has a type for it: UIKit's `UIAccessibilityContainerType` has
    `landmark` and `list` (`UIAccessibilityConstants.h`, iOS 27.2 SDK, read).
    Flutter's engine sets no container type ([FL-310](#fl-310)). What
    VoiceOver says for a native one was not measured.
- Upstream issue: not searched yet.

## FL-020

**Spell-out and language attributes do not reach the web, and `localeForSubtree` writes an invalid `lang`.**

- Status: Confirmed for the language attributes and for `localeForSubtree`,
  Flutter 3.47.5: asserted by S16's web tree spec (`good-phrase`: no
  `lang` in the page; `bad-region-tag`: `lang="fr_FR"`, which matches no
  `:lang()`) and measured in the S16 probe
  (`docs/evidence/probes/s16/web.txt`), in Playwright's Chromium and
  WebKit on macOS. Web engine source read: `_updateLocale`
  (`lib/web_ui/lib/src/engine/semantics/semantics.dart`) writes
  `locale.toString()`, where the Android and iOS engines are given
  `locale.toLanguageTag()` (`dart:ui`'s `LocaleStringAttribute` and
  `SemanticsUpdateBuilder.updateNode`); the label's attributes are kept by
  the web engine (`labelAttributes`) and not used. Spell-out: Observed,
  batch 0 probe (`docs/evidence/probes/batch-0/`).
- WCAG: 3.1.2 Language of Parts, on the web; 3.1.6 Pronunciation (AAA).
- What happens:
  - On Android, `SpellOutStringAttribute` arrives as a `TtsSpan` and
    `LocaleStringAttribute` as a `LocaleSpan` over the same range, beside
    the app's language over the whole text. `TextSpan(locale:)` and
    `Text(locale:)` give the same attribute over their text (S16 probe
    p02, p08, p12, p17), and TalkBack speaks such a text as one fragment
    per part, each with the locale it logs (`android-talkback-log.txt`).
    `Semantics(localeForSubtree:)` arrives as a `LocaleSpan` on the text,
    with the language tag: `fr-FR`, `zh-Hant`.
  - On web, the two string attributes leave no trace in the DOM, in
    Chromium and WebKit: a phrase marked with `TextSpan(locale:)`, a whole
    text marked with `Text(locale:)` or `TextSpan(locale:)`, and a
    `LocaleStringAttribute` in an `attributedLabel` all give no `lang` on
    any element (S16 probe p02, p08, p10, p12, p17, p22).
    `localeForSubtree` with a language alone writes a valid `lang`
    (`Locale('fr')`: `lang="fr"`, which matches `:lang(fr)`). With a
    country or a script it writes `lang="fr_FR"`, `lang="zh_Hant"`. HTML
    requires `lang` to be a valid BCP 47 language tag or empty, and BCP 47
    separates subtags with hyphens only, so neither is valid; Selectors'
    `:lang()` matches subtags separated by hyphens, and Chromium and WebKit
    matched the element to none of the languages checked (`en`, `en-US`,
    `fr`, `fr-FR`, `ja`, `zh`, `zh-Hant`), as they match a plain HTML
    element with `lang="fr_FR"` to none, and one with `lang="fr-FR"` to
    `fr` and `fr-FR` (the probe's HTML control). VoiceOver in Chromium and
    WebKit read S16's `bad-region-tag` passage in the same words as
    `good-passage`'s (recorded 2026-11-27,
    `docs/evidence/probes/s16/voiceover-web-round1-pass.md.txt`); what voice
    it used was not measured.
  - On iOS, the engine sets an attributed label with the language over the
    part's range (source read: `SemanticsObject.mm`,
    `UIAccessibilitySpeechAttributeLanguage`). XCUITest cannot read speech
    attributes. VoiceOver's utterance for such a label has a second space
    before and after the part ("She said  bonjour  to me."; S16 probe p08,
    p10, p22), which an unmarked label (p09) does not: the part was taken
    apart. Whether VoiceOver changes its voice or pronunciation was not
    measured.
- Effect: on the web a phrase in another language inside a sentence cannot
  be marked, nor can a control's name in a part of its label, and a
  passage marked with a locale that has a country or a script has a
  `lang` that is not a valid language tag, which `:lang()` matches to no
  language checked.
- Workaround: for a whole node, `Semantics(localeForSubtree:)` with a
  locale of a language alone, `Locale('fr')` (S16's `good-passage`,
  `good-language-menu`); it gives the node's language and drops the
  country. For a phrase inside a sentence, none in the SDK on the web:
  splitting the sentence into texts of their own, the phrase among them in
  `localeForSubtree`, puts the phrase after the rest of the sentence on
  every platform (S16 probe p11), and is not a workaround. So the web is a
  limitation in S16 for a phrase (`PlatformStatus.limitation`).
- Upstream issue: not searched yet.

## FL-021

**No semantics for inline or block text structure.**

- Status: Observed, Flutter 3.47.5, batch 0 probe (`docs/evidence/probes/batch-0/`); the
  `SemanticsRole` and `SemanticsProperties` API was read.
- WCAG: 1.3.1 Info and Relationships.
- What happens: a `Text.rich` with a struck-through "20" and a bold "15" is
  the single string "Was 20 now 15 dollars" on web, Android, and iOS. Nothing
  says that one price is deleted. There is no SDK mechanism for emphasis,
  insertion and deletion, subscript and superscript, code, quotation,
  preformatted text, or a thematic break in the `Semantics` API; `Divider`
  exposes an empty node. Native HTML embedded with `HtmlElementView` was
  probed on 2027-01-02 (`docs/evidence/probes/html-view/`): `del`, `ins`,
  `em`, `blockquote` and `hr` are in Chromium's accessibility tree with their
  roles, in order with the Flutter buttons round them; no screen reader was
  run. It is not a good example (D31) and may be shown as a labelled web
  workaround once verified (D32).
- Effect: meaning carried only by text styling is lost to screen reader
  users.
- Workaround: put the meaning in words, for example
  `Text.rich(…, semanticsLabel: 'Was 20 dollars, now 15 dollars')`.
- Upstream issue: not searched yet.

## FL-022

**Custom semantics actions are not exposed on web.**

- Status: Observed, Flutter 3.47.5, batch 0 probe (`docs/evidence/probes/batch-0/`).
- WCAG: 2.1.1 Keyboard, 2.5.1 Pointer Gestures, 2.5.7 Dragging Movements.
- What happens: `Semantics(customSemanticsActions: …)` with "Archive" and
  "Delete" gives two labelled actions on the Android node, and VoiceOver on
  iOS reads "Message from Ana, Actions available". On web the node is a plain
  element holding the label; the actions are not in the DOM.
- Effect: an alternative to a swipe or drag that is offered only as a custom
  action does not exist on web.
- Workaround: also offer the actions as visible controls or a menu. To be
  worked out in I05.
- Seen again in the S10 probe (2026-11-26,
  `docs/evidence/probes/s10/`, fixture p14: a rating replaced with
  `Semantics(label:, excludeSemantics: true, customSemanticsActions:)`
  holding "Read reviews"). Android: the node has the action labelled "Read
  reviews", and performing it ran the handler (`android-tree.txt`,
  `android-tree-round2.txt`); TalkBack read the label and "Actions
  available, use Tap with 3 fingers to view" (`android-talkback.md`). Web:
  the replacement is a plain element holding the label, and the action is
  not in the DOM; Tab and Enter ran nothing (`web.txt`). iOS: VoiceOver
  read the label and then "Actions availab", cut at 64 characters
  (`ios.txt`, `VO p14`); no key and no tap ran the action (VoiceOver's own
  actions rotor was not tried). No S10 example uses a custom action.
- Built on in I13 (2026-12-24): a `ReorderableListView`'s own Move actions
  are not in the page (its web spec, "the list's own actions are not in the
  page"), so on the web the list moves by dragging alone (FL-810). Its good
  examples offer the same moves as visible buttons.
- Upstream issue: not searched yet.

## FL-023

**Material menu widgets do not use the menu roles, and their items have no button role on Android and iOS.**

- Status: Confirmed, Flutter 3.47.5, for a `MenuBar` on the web and on
  Android by C15's web spec, Android test and TalkBack walk; on iOS seen in
  the batch 0 probe (`docs/evidence/probes/batch-0/`), and C15's iOS test is
  written and has not run. `material/menu_anchor.dart` contains no
  `SemanticsRole`.
- WCAG: 4.1.2 Name, Role, Value.
- What happens: a `MenuBar` with a `SubmenuButton` and a `MenuItemButton` is
  `role="group"` holding two `role="button"` elements on web, with
  `aria-expanded` on the submenu button. Opened, the items are a button, a
  `checkbox`, and a `radio`; nothing has `menubar`, `menu`, or `menuitem`. On
  Android "File" and "Help" are clickable `android.view.View` nodes, and on
  iOS VoiceOver reads "File" and "Help" with no "Button".
- More from C15 (2027-01-02, `docs/evidence/probes/c15/`): the bar's own
  `group` on the web has no name. A `CheckboxMenuButton` and a
  `RadioMenuButton` do have their roles and states, on Android too
  (`CheckBox` and `RadioButton`; TalkBack "Grid / Check box", "checked. /
  Small / Radio button"). `SubmenuButton` has an expanded state on the web
  and on Android (TalkBack "collapsed. / File"), which an anchor's own
  button lacks ([FL-776](#fl-776)).
- The roles do exist: `SemanticsRole.menuBar`, `menu`, `menuItem`,
  `menuItemCheckbox`, and `menuItemRadio`. `PopupMenuButton` and
  `DropdownButton` use some of them; `menu_anchor.dart` does not.
- Effect: a menu bar is not announced as one, and on mobile its items are
  not announced as buttons.
- Workaround: none through the widgets' parameters. What was tried:
  - A name for the bar: `Semantics(container: true, explicitChildNodes:
    true, label:)` round it. Works, and is documented use: a named `group` in
    Chromium, and in TalkBack a stop of its own before the bar ("Plan
    menus"). It gives no role. C15's examples have it.
  - The roles by hand, `Semantics(role:)` round the bar, each menu and each
    item (probe b07). In Chromium's tree it works: a `menubar` with its name,
    `menuitem`s with `aria-haspopup=menu` and the expanded state, `menu`,
    `menuitemcheckbox` and `menuitemradio`. No screen reader was listened to
    on the web. On Android it makes things worse: the items' class becomes
    `android.view.MenuItem`, for which TalkBack says nothing more, the menu
    is a `Spinner`, and "Check box" and "Radio button" are no longer said. On
    iOS nothing can come of it: the iOS engine's source has nothing for these
    roles. It would be a mechanism of the app's own, so no example has it.
- Upstream issue: not searched yet.

## FL-024

**Tables have structure on web only, and a plain `Table` marks no headers by itself.**

- Status: Observed, Flutter 3.47.5, batch 0 probe (`docs/evidence/probes/batch-0/`).
- WCAG: 1.3.1 Info and Relationships.
- What happens: on web `DataTable` is `role="table"` with `row`,
  `columnheader`, and `cell`. The widgets-layer `Table` is `table`, `row`,
  and `cell` with no header cells when its children are plain `Text`: it does
  not infer a header row. `RenderTable` keeps a child that has
  `SemanticsRole.columnHeader`, which is how `DataTable` marks its headings,
  so wrapping a cell in `Semantics(role: SemanticsRole.columnHeader)` is the
  SDK mechanism; that was read in the source and not probed. On Android neither
  has `CollectionInfo` or `CollectionItemInfo`; the cells are plain views. On
  iOS the cells are static text in reading order.
- Effect: on mobile a screen reader user hears cell text with no row,
  column, or header.
- Workaround: none found yet. To be worked out in C19.
- Upstream issue: not searched yet.

## FL-025

**iOS accessibility APIs and settings with no Flutter counterpart.**

- Status: Confirmed, Flutter 3.47.5, by reading the SDK and searching the iOS
  engine source (`engine/src/flutter/shell/platform/darwin/ios`).
- What is missing:
  - Custom content (`accessibilityCustomContent`).
  - Custom rotors (`accessibilityCustomRotors`).
  - Magic Tap (`accessibilityPerformMagicTap`). Escape is implemented.
  - Voice Control input labels (`accessibilityUserInputLabels`).
  - The large content viewer.
  - `accessibilityIgnoresInvertColors`, with which a native view is kept out
    of Smart Invert. Flutter has its own way for images (source read on
    2027-01-01, not measured): `Image` reads `MediaQuery.invertColors`, which
    reports the setting, and inverts its own paint; `RawImage` and
    `DecorationImage` have an `invertColors` parameter and do not read the
    setting themselves. Until then this entry said that an image cannot be
    kept out of Smart Invert. To be measured in V04.
  - A representation (SwiftUI's `accessibilityRepresentation`): there is
    no way to give a drawn view the semantics of a framework control, so
    that it is exposed as that control. The nearest in Flutter is a
    `Semantics` with a role's flags, a value, and actions set by hand
    (F10 `good-custom`, S14 `good-rating`), which this project counts as
    a custom solution, or the framework control itself drawn another way
    (a `Slider` with `SliderThemeData` shapes; not built). Found while
    building S10, whose iOS reference is that API; the SDK's `Semantics`
    API was read (2026-11-26), nothing was measured.
  - The Reduce Transparency and Button Shapes settings.
    `AccessibilityFeatures` reports `accessibleNavigation`, `invertColors`,
    `disableAnimations`, `boldText`, `reduceMotion`, `highContrast`,
    `onOffSwitchLabels`, `supportsAnnounce`, `autoPlayAnimatedImages`,
    `autoPlayVideos`, and `deterministicCursor`, and nothing else.
  - The other settings the iOS reference's Accessibility Detection lists
    (V12, read 2026-11-28): Differentiate Without Color, Grayscale, Dim
    Flashing Lights, Prefer Cross-Fade Transitions, Closed Captions, Speak
    Screen, Guided Access, Assistive Touch, Zoom, and the large content
    viewer's setting. The engine listens for Speak Screen's notification
    (`AccessibilityFeatures.swift`) but sets no flag for it, and listens
    for none of the others (source read). Measured in V12's probe:
    Reduce Transparency and Differentiate Without Color, turned on in the
    simulator's Settings app while the app ran, changed nothing the app
    is told (`docs/evidence/probes/v12/ios-round1.txt`).
  - Dim Flashing Lights, read again for V09 (2026-12-04): no
    `AccessibilityFeatures` flag and no listener in the engine (source
    read, `AccessibilityFeatures.swift` at the pin), so an app cannot slow
    or dim its own flashing content when the user has asked iOS to. The
    iOS 27.2 simulator's Settings > Accessibility > Motion page has no Dim
    Flashing Lights switch (`docs/evidence/probes/v09/ios-motion-page-before.txt`),
    so nothing was measured; a real device was not tried. V09's iOS status
    is a limitation for this: the iOS reference's DimFlashingLights
    technique has no Flutter counterpart.
  - The large content viewer on a toolbar's buttons, read again for C16
    (2026-12-09): the iOS reference's Toolbars technique asks that a
    toolbar's image buttons show their label in the large content viewer
    (`Label`, or `.accessibilityShowsLargeContentViewer` with
    `.accessibilityLabel`), so that someone who uses a large text size can
    read a button that does not grow. No Flutter widget or `Semantics`
    parameter reaches `UILargeContentViewerInteraction` or
    `showsLargeContentViewer` (SDK and the iOS engine source searched at the
    pin: no match). The nearest is the `IconButton`'s own `Tooltip`, which
    a long press shows by its documentation, in Flutter's text and not
    iOS's viewer. C16's iOS
    status is a limitation for this. Nothing was measured: the simulator's
    large content viewer needs an accessibility text size and a long press
    that XCUITest's tests here do not make.
  - Audio graphs (`AXChart` and `accessibilityChartDescriptor`), with which
    VoiceOver plays a chart as sound and offers its data in a view of its
    own. No Flutter widget or `Semantics` parameter reaches them, and the
    iOS engine source has no match for either (searched at the pin for
    C27, 2026-12-24). The iOS reference's Charts technique does not ask for
    one, so C27's iOS status does not rest on it. Nothing was measured.
- Effect: the iOS techniques for these features cannot be reproduced in
  Flutter without writing platform code, which is outside this project's
  rule that good examples use SDK mechanisms.
- Workaround: none within the SDK.
- Upstream issue: not searched yet.

## FL-026

**No semantics roles for grid, tree, treegrid, feed, separator, meter, or math.**

- Status: Confirmed, Flutter 3.47.5, by reading `SemanticsRole`; `TreeSliver`
  observed in the batch 0 probe (`docs/evidence/probes/batch-0/`).
- WCAG: 4.1.2 Name, Role, Value; 1.3.1 Info and Relationships.
- What happens: `SemanticsRole` has `tab`, `tabBar`, `tabPanel`, `dialog`,
  `alertDialog`, `table`, `cell`, `row`, `columnHeader`, `dragHandle`,
  `spinButton`, `comboBox`, `menuBar`, `menu`, `menuItem`,
  `menuItemCheckbox`, `menuItemRadio`, `list`, `listItem`, `form`, `tooltip`,
  `loadingSpinner`, `progressBar`, `hotKey`, `radioGroup`, `status`, `alert`,
  `complementary`, `contentInfo`, `main`, `navigation`, and `region`. The
  ARIA roles `grid`, `tree`, `treeitem`, `treegrid`, `feed`, `article`,
  `separator`, `meter`, `math`, and `figure` (noted while building S02
  Informative images) have no counterpart. The SDK's own
  `TreeSliver` exposes each row as a button, with no level and no expanded
  or collapsed state, on all three platforms.
- Effect: the APG Grid, Tree View, Treegrid, Feed, Window Splitter, and Meter
  patterns cannot be expressed through Flutter's semantics tree. The nearest
  roles (a slider for a splitter, a progress bar for a meter) tell the user
  something different.
- Scope of this entry: the `Semantics` API only. On web the SDK can also
  embed native HTML with `HtmlElementView`, which could carry any ARIA role.
  It was probed on 2027-01-02 (`docs/evidence/probes/html-view/`): `math`,
  `meter`, a separator, a grid and a tree are in Chromium's accessibility
  tree with their roles, in order with the Flutter buttons round them. Those
  that are only read (`math`, `meter`) need no keyboard; the others are not
  reached by Tab in order, and their keys do nothing where it stops
  ([FL-070](#fl-070)). Decision D31 in
  [requirements.md](requirements.md) keeps good examples to widgets and the
  `Semantics` API, the mechanisms Flutter's web accessibility documentation
  names. Under D32 an entry may show embedded HTML as a labelled workaround
  on web, a lesser option, once it has been verified. None has been yet: no
  screen reader has been run on one.
- Workaround: none through `Semantics` that keeps the pattern. Each entry
  documents the closest achievable example.
- What a card gets in place of `article`, measured in C18 (2026-11-22,
  `docs/evidence/probes/c18/`): a Material `Card` with
  `semanticContainer: false` makes no node of its own, so its parts are
  siblings of everything round it on the web and Android (XCUITest gives no
  hierarchy, so iOS's was not read); with the default,
  true, it is one node that takes in its text ([FL-269](#fl-269)). Cards in
  a `ListView` (fixture p14) are each an item node: on Android the list's
  node has collection information, three rows by one column, and TalkBack
  read the first card's heading with "In list. 3 items"; on the web each
  item is a `flt-semantics` element with no role. `SemanticsRole.list` and
  `listItem` round the cards (fixture p15) are `role="list"` and
  `role="listitem"` on the web, and on Android an `android.widget.ListView`
  that TalkBack reads as "In list". On iOS neither changed what XCUITest
  or VoiceOver showed: each part was read on its own, with no word about a
  list (`ios.txt`, p14, p15). None of these says
  "article". C18 relies on each card's heading to mark where it starts, as
  MDN's `article` page says an article should be identified.
- Description lists, measured in S08 (2026-11-26,
  `docs/evidence/probes/s08/`): `SemanticsRole` has nothing for a
  description list or for HTML's `dt` and `dd`, which Chromium exposes as
  a `DescriptionList` holding `term` and `definition` (the plain HTML
  comparison in `web.txt`; the ARIA roles `term` and `definition`). Terms
  and descriptions as plain `Text` (fixture p16) are a text each on every
  platform, read one after the other with nothing that pairs them; each
  pair in a `MergeSemantics` row (p17) is one node named "p17 Weight\np17
  2 kg", read on Android, iOS, and the web as the two texts together. S08
  builds no description list example: nothing in the SDK marks a term or
  its description.
- Charts, noted in C27 (2026-12-24): nor is there anything for the
  graphics roles `graphics-document`, `graphics-object` and
  `graphics-symbol`, which WAI-ARIA's Graphics Module gives for a chart and
  its marks. C27's points are text with no role on every platform.
- How to read this entry: these are roles Flutter has not added yet. Treat
  it as unfinished work in the framework, and re-check it whenever the
  pinned version changes.
- Upstream issue: not searched yet.

## FL-027

**A progress indicator whose value has a percent sign reports an empty range on Android.**

- Status: Confirmed (source read), Flutter 3.47.5, batch 0 probe
  (`docs/evidence/probes/batch-0/`); `material/progress_indicator.dart`
  read; measured again, with TalkBack, in the C26 probe
  (`docs/evidence/probes/c26/`, p01 to p03), and the engine source read
  for C26.
- WCAG: 4.1.2 Name, Role, Value.
- What happens: `LinearProgressIndicator(value: 0.4, semanticsValue: '40%')`
  sets `minValue: '0'` and `maxValue: '100'`, and is an
  `android.widget.ProgressBar` whose `RangeInfo` is 0 to 0 with current 0.
  `Semantics(role: SemanticsRole.progressBar, value: '40', minValue: '0',
  maxValue: '100')` gives 0 to 100 with current 40. On web both give
  `aria-valuenow="40"`.
- Cause (engine source read for C26):
  `shell/platform/android/io/flutter/view/ProgressBarRoleConfigurator.java`
  parses the value with `Float.parseFloat`; "40%" fails, and from Android
  16 (API 36) the range is given the indeterminate type, 0 to 0 (the C26
  probe on Android 17 read `RANGE_TYPE_INDETERMINATE`, 3); before 16, a
  float range 0 to 0.
- The widget's default value (no `semanticsValue`), measured in C26: the
  percentage as a bare number, "40", which Android parses: a float range 0
  to 100 with current 40. TalkBack then reads the value twice, first from
  the range as a decimal and then from the description: "40.0.", "40,",
  the name, "Progress bar" (C26 probe, `android-talkback.md`, p01). With
  "40%" it reads "40%,", the name, "Progress bar", once, and the range is
  lost. So on Android the default gives a range and a doubled reading,
  and a percent sign gives one reading and no range. VoiceOver on iOS
  reads the default as "p01 Upload 40", the number with no unit, and
  "40%" as "40%" (C26 probe, `ios.txt`). VoiceOver on the web, in
  Chromium and in WebKit, reads the default twice as well: C26
  `good-linear`'s bar at 0 was "Report upload 0 0% progress indicator",
  the name, which holds the value on the web ([FL-037](#fl-037)), then the
  value as a percentage, and `bad-no-label`'s "0 0% progress indicator"
  (`docs/evidence/C26/voiceover-web.md`; the first recording read the same). The
  element has `aria-valuenow="0"`, min 0, max 100, and no
  `aria-valuetext`; where VoiceOver's "0%" comes from was not measured. A
  percent sign on the web was not recorded with VoiceOver. The documentation says the
  default is "10%" for 0.1 ([FL-258](#fl-258)).
- Effect: anything that reads the range gets nothing when the value has a
  percent sign; the node's description still holds it ("40%, Storage
  used").
- Workaround: none that serves both. C26's good bar keeps the default, by
  the principal's decision in review (C26's spec, section 8), for the
  range, with the doubled reading on Android and the web and the bare
  number on iOS as a qualification.
- Upstream issue: not searched yet.

## FL-028

**A slider has no accessible name on web.**

- Status: Confirmed, Flutter 3.47.5. Found in the S01 probe
  (`docs/evidence/probes/s01/`); asserted by
  `web_tests/s01_accessible_names.spec.js` (`bad-slider-name-web`) and, for
  every F10 example, by `web_tests/f10_slider.spec.js` ("every slider"),
  and heard in `docs/evidence/S01/voiceover-web.md` and
  `docs/evidence/F10/voiceover-web.md`. Engine source read:
  `lib/web_ui/lib/src/engine/semantics/incrementable.dart`.
- WCAG: 4.1.2 Name, Role, Value; 1.3.1 Info and Relationships.
- What happens: the framework gives the slider's node its label. On web the
  engine draws that node as a `flt-semantics` element with no role, puts
  `aria-label` on it, and appends an `<input type="range" role="slider">`
  inside it. The input is the element that takes focus and has the role and
  the value, and it gets no `aria-label` and no `aria-labelledby`. Chromium
  computes an empty accessible name for the slider. The same happens for
  `Semantics(label:)` around a `Slider`, for `MergeSemantics` around a
  `Slider` and its text, for `CupertinoSlider`, and (F10 probe) for a
  slider built from `Semantics(slider: true, label:, onIncrease:, ...)`
  with or without the slider flag: every node with an increase or
  decrease action.
- Not affected: Android (`SeekBar` with description "40%, Volume") and iOS
  (label "Volume", value "40%"). Checkbox, switch, and radio elements on web
  carry `aria-label` on the element that has the role.
- Effect: the slider has no name of its own, so a list of form controls or
  a move by Tab gives a slider and a value with no word on what it adjusts,
  and speech input cannot address it by name. Heard with VoiceOver on macOS
  in Chromium, moving with the VoiceOver cursor: "Volume group" as one stop,
  then "40% dimmed slider". What is spoken when Tab lands on the slider was
  not recorded.
- "Dimmed": see [FL-127](#fl-127). The input was found disabled after
  each walk that read a slider; whether it is disabled at the moment
  VoiceOver speaks was not established.
- With a label on the input, as in plain HTML, VoiceOver in Chromium
  reads "40% Volume slider" (F10 web VoiceOver control,
  `plain-labelled-input`).
- Fixed in Flutter 3.50.0, by its source, not verified: 3.50.0's
  `incrementable.dart` copies the wrapper's `aria-label` onto the input.
  The pin is 3.47.5 (D21); re-run the F10 and S01 web tests on the
  upgrade, which are written to fail when the name arrives.
- How to reproduce: `/t/S01/bad-slider-name-web` or any `/t/F10/` example,
  on web.
- Workaround: none found in the SDK. Tried in F10: none of the ways of
  giving the label changes where it lands. Not a workaround: putting the
  name in the value text with `semanticFormatterCallback`, which makes it
  part of `aria-valuetext` and not a name, and would change what Android
  and iOS say.
- Also in F16 (Flutter 3.47.5): the time picker's hour and minute are such
  sliders, `<input type="range">` with no name and `aria-valuetext`
  "Select hours 9" and "Select minutes 30", and each wheel of a
  `CupertinoDatePicker`, with `aria-valuetext` "January", "15", "2027"
  (`web_tests/f16_date_time_pickers.spec.js`, "FL-028" and the
  `bad-cupertino-wheel` tests; `docs/evidence/F16/voiceover-web.md`:
  "January slider"). The pickers have no parameter that names them.
- The same in F18 (2026-12-18): each of F18's four sliders, a
  `Slider` merged with the text "Rating" (but `bad-unlabelled`'s), has an
  `<input type="range">` with an empty accessible name in Chromium
  (`web_tests/f18_rating_control.spec.js`, "the sliders"). F18's web
  status rests on its radio group, `good-radio`, whose name arrives. So on
  the web F18's `bad-percent` and `bad-no-value` carry this gap beside
  their own defect, which the widget does not let them separate; their
  defect texts say so.
- The same in F13 (2026-12-18): a `CupertinoPicker` on the web is a
  `flt-semantics` element with the label and an unnamed `<input
  type="range">`, whether the label is merged into the picker's node or
  not (the F13 probe's p07 and p12). Asserted by
  `web_tests/f13_select_picker_listbox.spec.js` for `good-picker` and
  `good-popup-picker`; part of [FL-640](#fl-640).
- The same in I07 (2026-12-24): each of I07's four sliders, two Material
  and two Cupertino, has an `<input type="range">` with an empty
  accessible name, the label "Text size" on the element around it
  (`web_tests/i07_adjustable.spec.js`, "the sliders"). Every node with an
  increase or decrease action is such an input, so on the web no adjustable
  control has a name, and this entry is why I07 is a limitation there.
  Heard with VoiceOver in Chromium (`docs/evidence/I07/voiceover-web.md`):
  "Medium slider Text size group" when the slider is given focus, "Text size
  group" as a stop of its own, and at the slider only "Large slider".
- Upstream issue: not searched yet (D25).

## FL-029

**A Material `Slider` or `RangeSlider` adds an empty full-screen element that takes pointer events on web.**

- Status: Confirmed, Flutter 3.47.5, web. First seen while recording
  VoiceOver for `/t/S01/bad-slider-name-web`; asserted by
  `web_tests/f10_slider.spec.js` ("the empty element over the page").
  Framework source read: `material/slider.dart`, `widgets/overlay.dart`,
  and `semantics/semantics.dart`; engine source read:
  `lib/web_ui/lib/src/engine/semantics/semantics.dart`.
- Cause: every `Slider` keeps an `OverlayPortal` shown for its value
  indicator ("Always keep the ValueIndicator visible on the Overlay"). The
  portal's child is laid out in the `Overlay` at the size of the whole
  overlay by a `_DeferredLayout` render object, which marks its semantics
  with `traversalChildIdentifier` and so makes a node of its own, with
  nothing in it. Off the web the framework grafts such a node under its
  traversal parent; on the web it keeps the paint order, so the node stays
  in the overlay, last, the size of the view. The engine gives a leaf node
  with no role `pointer-events: auto`.
- What happens: one empty `flt-semantics` element per Material `Slider`
  on the screen (ten sliders, ten elements, in the F10 probe), with no
  role, label, or children, the size of the whole view, with
  `pointer-events: auto`, after the other nodes in document order. It is
  there with and without `divisions`, with
  `showValueIndicator: ShowValueIndicator.never`, inside `Overlay.wrap`,
  for a disabled `Slider`, and for `Slider.adaptive` where it draws a
  `CupertinoSlider`. A `CupertinoSlider` itself and a slider built on
  `Semantics` add none. Android and iOS have no such node (F10 probe).
- A `RangeSlider` adds one too (F11, 2026-12-18), which corrects what the
  F10 probe recorded here: one empty element the size of the view on every
  F11 probe fixture with a `RangeSlider`, the disabled one included, and
  none on the app's home page (`docs/evidence/probes/f11/web.txt`).
  Framework source read: `material/range_slider.dart` keeps an
  `OverlayPortalController` for its value indicators always shown
  (`..show()` in `initState`), as `Slider` does. Asserted by
  `web_tests/f11_range_slider.spec.js` ("the empty element over the
  page"): one on each F11 example, found by a hit test at the Back button,
  and none on the F11 technique page. On the iOS simulator XCUITest lists
  an element with no label the size of the screen among the elements of
  the F11 probe fixtures that have a `Semantics` container round the range
  slider (r02, r08, r09; `docs/evidence/probes/f11/ios.txt`); VoiceOver's
  moves do not stop on it. On the Android emulator UI Automator lists an
  `android.view.View` the size of the screen, not important for
  accessibility, among the nodes of every F11 probe fixture
  (`docs/evidence/probes/f11/android-tree.txt`); TalkBack does not stop on
  it. Whether these are the same node, and whether they affect touch
  exploration on iOS or Android, was not established.
- Effect, tested in F10: `document.elementFromPoint` anywhere on the page
  finds the empty element, not the control under the pointer, so
  anything that finds an element by position gets nothing: Playwright
  refuses to click any other semantics element ("intercepts pointer
  events"). Whether touch exploration by a screen reader in a phone's
  browser, which also finds elements by position, is affected was not
  tested. A real mouse click still works,
  because Flutter takes pointer events for the whole view and hit-tests
  them itself: the Back button beside a slider goes back. A click event
  sent to the button element, as a screen reader's activation is, works
  too, and so does VoiceOver's own press (F10 web VoiceOver test).
  Keyboard operation is not affected.
- Seen on the same screens, cause not proven: with Playwright's WebKit
  build, VoiceOver's cursor leaves the page content on a screen with a
  Material `Slider`, and walks screens without one normally. Moving on
  from the Back button, which it has just read, it reads at most the
  screen title and then only the page's web area, "<document title> web
  content", again and again with empty phrases between, and never the
  example. In F10 that held for all five Material
  screens on every walk recorded, and for none of the four others
  (`docs/evidence/F10/voiceover-web.md`); S01 and S14 saw the same. The
  F10 web VoiceOver spec requires VoiceOver to read Back before the walk,
  the web area at least twice and nothing else during it, and Back again
  when it is focused after it, so a walk that heard nothing fails instead
  of passing. It is
  written to fail when the cursor starts reaching the slider. The empty
  element is the only difference found between the two kinds of screen;
  the test cannot rule out the harness. The WebKit build is not Safari;
  Safari was not tried.
- Also seen in C05 (2026-11-21), for `CupertinoExpansionTile`: once any
  of its sections has been opened, one empty `flt-semantics` element the
  size of the view, with `pointer-events: auto`, lies over the page; before
  that there is none (`docs/evidence/probes/c05/click_probe.txt`, from
  `c05_probe_click.spec.js.txt`). Framework source read:
  `cupertino/expansion_tile.dart` shows an `OverlayPortal` for its fade on
  the first tap of a header (`_fadeController.show()`) and never hides it.
  That its node is made the way the `Slider`'s is (`_DeferredLayout`) was
  not traced. Asserted by `web_tests/c05_accordion.spec.js` ("the empty
  element over the page"), written to fail when it goes: none on the other
  C05 examples, closed or open; on `bad-cupertino-expansion-tile` none
  while closed and one once opened, a hit test at the "Example" heading
  finds it, Playwright's checked click on the heading is refused, and a
  real mouse click on the Returns header still opens it. In C05's second
  web VoiceOver recording the test of that example ran into its timeout
  after its closed walk, with no open walk logged
  (`docs/evidence/probes/c05/voiceover-web-round2-fail.md.txt`); the open
  walk begins with a checked click on the heading, which the probe shows
  is refused there.
- How it is handled here: `walkFromBack` in `web_tests/vo/vo_helpers.js`
  takes a `clickAtPoint` flag for these screens, which clicks with the
  mouse at a position and skips Playwright's check. C05's web VoiceOver
  spec has its own `walkToEndClickingAtPoint`, `walkToEnd` with that click,
  for the open Cupertino tile.
- Workaround: none in the SDK for a Material `Slider`. Tried in F10:
  `showValueIndicator: never` and `Overlay.wrap` around the slider. A
  `CupertinoSlider` or a custom slider has no such element.
- Upstream issue: not searched yet (D25).

## FL-030

**A label on an `Image` inside a button does not name the button.**

- Status: Confirmed, Flutter 3.47.5. Found in the S04 probe
  (`docs/evidence/probes/s04/`); asserted by the S04 widget, web, Android,
  and iOS tests (`bad-label-on-image`) and heard in
  `docs/evidence/S04/talkback-android.md` and
  `docs/evidence/S04/voiceover-ios.md`. Framework source read:
  `packages/flutter/lib/src/widgets/image.dart`.
- WCAG: 4.1.2 Name, Role, Value; 1.1.1 Non-text Content.
- What happens: `Image` wraps itself in
  `Semantics(container: semanticLabel != null, image: true, label: ...)`.
  With a label, `container` is true, so the image is always a semantics node
  of its own and its label is not merged into a control around it. For
  `IconButton(icon: Image(semanticLabel: 'Open trail guide'))` the tree is a
  button node with no label and, as its child, an image node with the label.
  - Android: a `Button` with no description that can be clicked, and inside
    it an `ImageView` "Open trail guide" that cannot. TalkBack, with focus
    moved to each: "Button", then "Open trail guide, Image".
  - iOS: a button with no label and an image "Open trail guide". VoiceOver
    stops twice: "Button", then "Open trail guide, Image".
  - Web: `role="button"` with no `aria-label` and a `role="img"` child with
    `aria-label`. Chromium computes the button's name from the child, and
    VoiceOver on macOS reads "Open trail guide, button" as one stop in
    Chromium and in Playwright's WebKit build. The web is not affected.
- The same split with other tappable parents: `InkWell` or `GestureDetector`
  around a labelled `Image` gives a tappable node with no name and no role,
  with the image inside it. VoiceOver on iOS stops on that node and says
  nothing, then reads the image. (`XCUIVoiceOverService` reports "No speech
  available"; the test takes it as a stop because one move back reads the
  element before it and the move forward again is silent too.) TalkBack,
  with focus moved to that node, said "Button" in two recordings and
  nothing in a third, and never the name (`bad-tap-gesture`).
- The same for a link (C03, 2026-11-20, `/t/C03/bad-label-on-image`,
  asserted in its widget, web, Android, and iOS tests): an `InkWell` in
  `Semantics(link: true, linkUrl:)` with `Image(semanticLabel:)` inside is
  a link node with no name and, as its child, an image with the name.
  Android: a clickable `View` with no name and, because the address rides
  on the name ([FL-220](#fl-220)), no `URLSpan` either, round an
  `ImageView`; TalkBack reads the picture "Read about stand-alone links /
  Image". iOS: a link with no label and an image; VoiceOver stops twice,
  "Link", then "Read about stand-alone links Image". Web: an `<a href>`
  holding a `role="img"`, which Chromium names the link from. The
  workaround is the same: `Semantics(label:)` on the link and
  `excludeFromSemantics: true` on the picture (C03 `good-image-link`).
- Not affected: `Icon(semanticLabel:)`. An `Icon`'s label is not a container
  and becomes the name of the button around it on all three platforms
  (`good-icon-label`).
- Why it matters: `Image.semanticLabel` is the documented text alternative
  for an image, and on the web and in native toolkits the alternative of an
  image inside a button is the button's name. Code written that way in
  Flutter gives Android and iOS users a button with no name.
- How to reproduce: `/t/S04/bad-label-on-image` in the app.
- Workaround, in the SDK: name the control, not the image, and exclude the
  image. `IconButton(tooltip: ..., icon: Image(excludeFromSemantics: true))`
  (`good-image-button`), or `Semantics(button: true, label: ...)` around a
  custom control (`good-custom`). Not tried: `MergeSemantics` around the
  button.
- Upstream issue: not searched yet (D25).

## FL-031

**An `Image` left in a button's semantics makes the button an image as well.**

- Status: Confirmed, Flutter 3.47.5. Found in the S04 probe
  (`docs/evidence/probes/s04/`); asserted by the S04 widget, Android, and
  iOS tests (`bad-image-not-excluded`, `bad-no-name`) and heard in
  `docs/evidence/S04/voiceover-ios.md`. Engine source not read.
- What happens: an `Image` with no `semanticLabel` and without
  `excludeFromSemantics: true` contributes `image: true` and no node of its
  own (`container` is false, see FL-030). Inside a button the flag is merged
  into the button's node, which is then a button and an image. Seen with
  `TextButton(child: Row(children: [Image(...), Text('Trail guide')]))` and
  with `IconButton(icon: Image(...))`.
  - iOS: VoiceOver reads "Trail guide, Button, Image". XCUITest still
    reports a button.
  - Android: the node's class is `android.widget.ImageView`, not
    `android.widget.Button`, though it can be clicked. TalkBack, with focus
    moved to it, still says "Trail guide, Button" and does not say "Image".
    A tool that goes by the class sees an image.
  - Web: `role="button"` only. Not affected.
- The same merging outside a button is in S03 (`bad-merged-image`): an
  unlabelled `Image` in a `MergeSemantics` row makes the row an image on all
  three platforms.
- Why it matters: the picture is decoration inside the button, and it is
  announced as part of the button's role on iOS. It is not a WCAG failure on
  its own, because the button role and name are still there.
- How to reproduce: `/t/S04/bad-image-not-excluded` in the app, with
  VoiceOver on iOS.
- Workaround, in the SDK: `excludeFromSemantics: true` on every `Image`
  inside a control (`good-image-with-text`).
- Upstream issue: not searched yet (D25).

## FL-032

**`Semantics(link: true)` without `linkUrl` is a link on iOS only.**

- Status: Confirmed, Flutter 3.47.5: first seen in the S13 probe
  (`docs/evidence/probes/s13/`, round 1, fixtures 02, 03, and 20; and
  fixtures 08 and 09 of `docs/evidence/probes/s04/`), asserted by C03
  `bad-no-address` (below). Engine source read:
  `shell/platform/android/io/flutter/view/AccessibilityBridge.java`
  (`shouldBeTreatedAsButton`).
- WCAG: 4.1.2 Name, Role, Value.
- What happens: `Semantics(link: true, onTap: ...)` with no `linkUrl`:
  - iOS: the link trait. VoiceOver reads "Link".
  - Android: the node's class is `android.widget.Button`. The engine's
    comment says "a link is treated as a button if and only if it does not
    have a URL". What TalkBack says was not recorded.
  - Web: an `<a>` element with no `href`. An anchor with no `href` has no
    link role; Playwright's ARIA snapshot shows it as text. A node with
    `button: true` and `link: true` becomes the same `<a>` and so loses the
    button role as well.
- With `linkUrl`: the web element is `<a href>`, a real link, and the
  Android node is a `View` (the engine attaches the URL as a `URLSpan`; what
  TalkBack says was not recorded). On the web the browser then follows the
  `href` as well as running `onTap` ([FL-013](#fl-013)).
- Why it matters: `link: true` reads as the way to give a custom control the
  link role, as `button: true` gives the button role. On two of three
  platforms it does not.
- Also seen in V13 (2026-11-19), `/t/V13/good-inline-link`:
  `Semantics(link: true)` around a `GestureDetector`, in a `WidgetSpan`,
  with no `linkUrl`. iOS: XCUITest's type is link, and VoiceOver reads
  "trail rules Link" (`docs/evidence/V13/voiceover-ios.md`). Android:
  TalkBack reads "trail rules / Button / Double-tap to activate"
  (`docs/evidence/V13/talkback-android.md`). Web: the `<a>` with no
  `href`; Chromium's own accessibility tree, read over the DevTools
  protocol, gives it the role link (asserted in
  `web_tests/v13_touch_target_size.spec.js`), where HTML-AAM maps an `a`
  with no `href` to generic and Playwright's role check finds no link.
  What VoiceOver says for it on the web is in
  `docs/evidence/V13/voiceover-web.md`.
- Confirmed in C03 (2026-11-20), `/t/C03/bad-no-address`, asserted in its
  widget, web, Android, and iOS tests: an `InkWell` in
  `Semantics(link: true)` with no `linkUrl` is a `Button` on Android, which
  TalkBack reads "Read about stand-alone links / Button / Double-tap to
  open link" (the last words are the example's `onTapHint`), a link for
  VoiceOver on iOS, and on the web an `<a>` with no `href` that
  Playwright's role check does not find as a link, while VoiceOver says
  "link Read about stand-alone links" in Chromium and WebKit
  (`docs/evidence/C03/voiceover-web.md`): the browsers' own trees call
  it a link, as V13 found for Chromium. With `linkUrl` (C03's probe p02 to
  p06 and its good examples), TalkBack says no role at all
  ([FL-220](#fl-220)).
- Also in C04 (2026-11-21), `/t/C04/bad-text-span`: a `TextSpan` with a
  `TapGestureRecognizer` gets the link flag and no address from the
  framework, so it is an `android.widget.Button` that TalkBack reads "… /
  Button / Double-tap to activate", and on the web an `<a>` with no `href`;
  there is no way to give it one ([FL-240](#fl-240)).
- Workaround, verified in C03's good examples on every layer: give
  `linkUrl` as well, and on the web leave the following to the browser
  ([FL-013](#fl-013)).
- Upstream issue: not searched yet (D25).

## FL-033

**A switch or checkbox with no `enabled` flag is read as dimmed by VoiceOver on iOS.**

- Status: Confirmed, Flutter 3.47.5. Found in the S13 probe
  (`docs/evidence/probes/s13/`); asserted by the S13 iOS tests
  (`bad-switch-not-enabled`: the tree, and VoiceOver's speech in
  `docs/evidence/S13/voiceover-ios.md`). Engine source read:
  `shell/platform/darwin/ios/framework/Source/SemanticsObject.mm`
  (`FlutterSwitchSemanticsObject`).
- WCAG: 4.1.2 Name, Role, Value (the state that is exposed is wrong).
- What happens: `Semantics(toggled: value)` or `Semantics(checked: value)`
  with no `enabled` argument has no enabled state at all: it is neither
  enabled nor disabled. On iOS the engine backs such a node with a native
  `UISwitch` and sets `nativeSwitch.enabled = (isEnabled == true)`, so an
  absent flag counts as disabled.
  - iOS: XCUITest reports the switch as not enabled, and VoiceOver reads
    "Dark mode, dimmed, Switch button, off". The switch still works.
  - Android: an ordinary enabled `Switch`. Not affected.
  - Web: `role="switch"` with no `aria-disabled`. Not affected.
- Not affected: a node with `button: true` and no `enabled` (for example a
  `CupertinoButton`, [FL-001](#fl-001)) is not read as dimmed. The SDK's
  `Switch`, `Checkbox`, their list tiles, and `CupertinoSwitch` all set
  `enabled`.
- Why it matters: "dimmed" tells a VoiceOver user the control cannot be
  used. The `Semantics` documentation does not say that `toggled` or
  `checked` needs `enabled`.
- How to reproduce: `/t/S13/bad-switch-not-enabled` in the app, with
  VoiceOver on iOS.
- Workaround, in the SDK: pass `enabled: true` with `toggled` or `checked`
  (`/t/S13/good-custom-switch`).
- Upstream issue: not searched yet (D25).

## FL-034

**`Semantics(keyboardKey: true)` has no effect on any platform.**

- Status: Observed, Flutter 3.47.5, in the S13 probe
  (`docs/evidence/probes/s13/`, round 1, fixtures 10 and 11). No example and
  no test in the repo. Engine source read for iOS, Android, and web.
- What happens: the flag is sent to the engine and nothing uses it.
  - iOS: `SemanticsObject.mm` sets no trait for it;
    `UIAccessibilityTraitKeyboardKey` does not appear in the iOS engine
    source. VoiceOver reads a node with only this flag as plain text.
  - Android: `AccessibilityBridge.java` defines `IS_KEYBOARD_KEY` and never
    reads it. The node is a `View`.
  - Web: no role handles it. The node is a button only if it has a tap
    action ([FL-006](#fl-006)).
- Why it matters: the iOS reference technique lists the keyboard key trait,
  which on iOS lets VoiceOver users type on a custom keypad in the way they
  have chosen for the system keyboard. A Flutter keypad cannot have it. Use
  `button: true` on each key, which is what the SDK's own widgets do.
- Also without a Flutter counterpart, from the same list of traits:
  plays sound, starts media session, allows direct interaction, causes page
  turn, summary element, search field, and tab bar as a trait (the tab roles
  are `SemanticsRole.tab` and `tabBar`, left to the tabs technique). Static
  text is given by the engine to a node with a label and no other trait,
  and "updates frequently" is set from `liveRegion: true` (I12).
- Workaround: none for the trait.
- How to read this entry: Flutter has not added these yet. Re-check when the
  pinned version changes.
- Upstream issue: not searched yet (D25).

## FL-035

**A checkbox is a switch for VoiceOver on iOS.**

- Status: Confirmed, Flutter 3.47.5. Asserted by the S13 iOS tests
  (`good-standard`: the tree, and VoiceOver's speech in
  `docs/evidence/S13/voiceover-ios.md`); first heard in the S01 probe.
  Engine source read:
  `shell/platform/darwin/ios/framework/Source/accessibility_bridge.mm`.
- What happens: the iOS engine backs every node that has a `toggled` or a
  `checked` state, and is not in a mutually exclusive group, with the same
  object, which borrows the traits and value of a native `UISwitch`. A
  `Checkbox`, a `CheckboxListTile`, and `Semantics(checked:)` are therefore
  switches to XCUITest, and VoiceOver reads "Remember me, Switch button,
  off. Double tap to toggle setting". Android (`CheckBox`) and the web
  (`role="checkbox"`) keep the two apart.
- Why it matters: UIKit has no checkbox control, so there is no native
  wording to match, and on/off is a fair reading of checked/unchecked. But a
  screen that shows a tick box and a switch reads both as switches, and
  support staff or documentation that says "tick the box" does not match
  what is heard. For a checkbox with two states this is not a WCAG failure:
  the role is a near equivalent and on/off follows checked/unchecked.
- A checkbox with three states is worse off (engine source read, not
  probed): `accessibilityValue` sets the native switch on only when the
  state is checked, so the mixed state of `Checkbox(tristate: true, value:
  null)` is read as "off". F07 probed and confirmed it; see
  [FL-044](#fl-044).
- Workaround: none within the SDK.
- The same in F14 (2026-12-19), in a list of `CheckboxListTile`s
  (`good-checkbox-list`): each topping is "Cheese Switch button on Double
  tap to toggle setting." or "Olives Switch button off …"
  (`docs/evidence/F14/voiceover-ios.md`, compared whole); the iOS tree
  test asserts switches with the value 1 or 0.
- Upstream issue: not searched yet (D25).

## FL-036

**No way to reword the state of a switch or checkbox; `value` on one is handled three different ways.**

- Status: Confirmed, Flutter 3.47.5. Found in the S14 probe
  (`docs/evidence/probes/s14/`, fixtures 06 to 08); asserted by the S14
  widget, web, Android, and iOS tests (`bad-value-on-switch`) and heard in
  the S14 transcripts. Engine source read for iOS
  (`FlutterSwitchSemanticsObject.accessibilityValue` in `SemanticsObject.mm`)
  and searched for Android (`AccessibilityBridge.java` never calls
  `setStateDescription`).
- What is missing: Android lets an app replace "checked" and "not checked",
  or "on" and "off", with words that fit the control
  (`View.setStateDescription`, `stateDescription` in Compose), which is the
  subject of the Android reference technique "Custom State Descriptions".
  `Semantics` has no such property, and the Android engine sets no state
  description.
- What happens if `value` is used for it, as in
  `Semantics(toggled: on, value: on ? 'Activated' : 'Deactivated')`:
  - Android: the value is written into the content description, "Deactivated,
    Home alarm", beside the checked state. TalkBack reads both wordings.
  - iOS: the value is dropped. The switch's value is its own 0 or 1, and
    VoiceOver reads "Home alarm, Switch button, off".
  - Web: the value is appended to the name: `role="switch"` named "Home
    alarm Deactivated", with `aria-checked`. The name changes every time the
    switch does ([FL-037](#fl-037)).
- Why it matters: the standard wording is not a failure, so nothing is lost
  by leaving it alone. The harm comes from trying: the state is said twice
  on Android, and on the web the control's name is no longer stable.
- Workaround: none within the SDK. Keep the standard wording, and put any
  extra meaning in the label ("Home alarm" on or off is clear enough).
- How to read this entry: Flutter has not added this yet. Re-check when the
  pinned version changes.
- Upstream issue: not searched yet (D25).

## FL-037

**On web a `value` is appended to the accessible name.**

- Status: Confirmed, Flutter 3.47.5, web. Found in the S14 probe; asserted
  by `web_tests/s14_values_and_state_descriptions.spec.js` (`good-step`,
  `good-button-value`, `bad-value-on-switch`). Engine source not read.
- What happens: for a node that is not adjustable, `Semantics(label: 'Repeat',
  value: 'All')` becomes one string, "Repeat All": the text of the element,
  or its `aria-label` when it has a role that takes one. A button is
  `role="button"` with the accessible name "Repeat All"; plain text reads
  "Progress Step 2 of 4". Only an adjustable node keeps the two apart, with
  the value in `aria-valuetext`.
- Why it matters: a screen reader user hears the same words in the same
  order as on iOS, so reading is not harmed. But the name is no longer the
  name: it changes with the state, a test or script that finds the control
  by its name has to know the state, and a speech-input user who says the
  visible label still matches only because the label comes first. HTML has
  no general "value" for a button, so there is no obvious better mapping;
  `aria-description` would be one candidate.
- Workaround: none needed for reading. In tests, find the control by its
  identifier and assert the whole name.
- Sliders (F10): an enabled slider is adjustable and keeps its value in
  `aria-valuetext`. A disabled one is not adjustable, so its value is
  appended to its name like any other node's: "Volume 40%" as plain text
  (F10 probe; [FL-124](#fl-124)).
- Progress bars (C26): a determinate indicator is a `progressbar` whose
  value is in its name as well as in `aria-valuenow`: "Report upload 0".
  VoiceOver, in Chromium and WebKit, then read the value twice: "Report
  upload 0 0% progress indicator", and with no label "0 0% progress
  indicator" (`docs/evidence/C26/voiceover-web.md`;
  [FL-027](#fl-027)). So for a progress bar, unlike the "Why it matters"
  above, the user hears the number twice; whether the name's copy of the
  value is the cause was not measured.
- Text that is not a control (C27): a chart's point given the label "Q1"
  and the value "20 orders, below target" is the text "Q1 20 orders, below
  target" in Chromium, painted or from a `Semantics` widget (C27 probe,
  fixtures p01 and p04).
- Upstream issue: not searched yet (D25).

## FL-038

**On Android an adjustable node shows `increasedValue` as its value straight after the action, and it is what TalkBack says.**

- Status: Confirmed, Flutter 3.47.5, Android. Asserted by
  `S14ValuesAndStateDescriptionsTest.badStaleValueKeepsItsFirstValue`.
  Engine source read: `AccessibilityBridge.java`, in the handling of
  `ACTION_SCROLL_FORWARD` and `ACTION_SCROLL_BACKWARD`
  (`semanticsNode.value = semanticsNode.increasedValue`).
- What happens: when TalkBack (or any service) sends the increase action,
  the Android bridge sends it to the app and at once replaces the node's
  value with its `increasedValue`, without waiting for the app's next
  semantics update. If the app then sends an update, that wins. If it does
  not, the guess stays.
- Why it matters: `increasedValue` and `decreasedValue` are not just hints.
  On Android they are what the user hears after adjusting, until the app
  says otherwise. A control with a wrong or missing `increasedValue`
  announces a wrong value, or none. In `bad-stale-value`, whose semantics
  never change, the node read "3 out of 5", then "4 out of 5" after one
  increase and still "4 out of 5" after a second, with five stars showing.
- Related, on the web (S14 probe and `bad-rating-no-value`): with no
  `increasedValue` and no `decreasedValue` the slider element has the same
  minimum and maximum. The arrow keys still reach the app. Whether a
  screen reader's adjust command can move such a slider was not tested.
- Workaround: always give `increasedValue` and `decreasedValue` with
  `onIncrease` and `onDecrease`, computed from the current value, as
  `good-rating` does.
- Sliders (F10): the SDK's `Slider` and `CupertinoSlider` compute both
  from the value, so the guess is right: straight after the action the
  node already reads the new value, "50%, Volume", before the app has
  acted. Only the value is guessed: for F10 `bad-indicator-label`, whose
  name holds the number too, one run read "50%, Volume\n4" at that
  moment, which is what shows the value arriving ahead of the app's own
  update; no test holds the app back to prove that order.
  `F10SliderTest.everySliderIsASeekBarWithItsValueAndName` asserts that
  the new value is in the description (it waits up to two seconds for the
  tree to show it, since one CI run still read the old one on the next
  line), and shows the other side: a test that waits for the description
  to change cannot tell that the app has acted, and has to wait for the
  app's own change count. At the last value `Slider` repeats the value as
  `increasedValue`, so an increase there shows the same value. The F10
  custom sliders do the same.
- I07 (2026-12-24), measured with a wrong `increasedValue`: a
  `CupertinoSlider` whose value is worded "Medium" by `Semantics(value:)`
  round it, with its own percentages left as the next values
  (`bad-next-value`). On Android the node read "67%, Text size" for about
  30 milliseconds after the increase action, then "Large, Text size", the
  app's update (`docs/evidence/probes/i07/android-tree.txt`, p03), and
  TalkBack said "67%", not "Large", in three of three increases, and "33%",
  not "Medium", in three of three decreases (`android-talkback.md` there;
  `docs/evidence/I07/talkback-android.md`). So the app's update wins in the
  tree and not in the speech.
- Not on iOS (I07 probe, 2026-12-24): with the same slider VoiceOver said
  "Large" and "Medium", the app's own values, in three of three steps each
  way, and with p06 below "1.00", the value it kept (`ios.txt` there;
  asserted by `I07AdjustableUITests.testVoiceOverSpeech`). The iOS engine's
  `accessibilityIncrement` does assign `increasedValue` to the node's value
  before it sends the action (source read, `SemanticsObject.mm`), but
  `node` is a property that returns the struct by value, so by our reading
  only a copy changes.
- Where the app does not act at all, the guess stays unless something else
  makes it send an update: with a `Slider` whose `onChanged` rounds the
  step away, TalkBack said the value the step would have given, "1.15",
  each time while the value stayed 1.00 (the I07 probe's p06). I07
  `bad-stuck-step` words that value too, so that the only defect is that
  nothing moves.
- And at the ends: in I07 `bad-next-value` a decrease at Small, which
  changes nothing, leaves the node reading "0%, Text size" while the screen
  says "Small", and an increase at Extra large "100%, Text size"
  (`I07AdjustableTest`,
  `eachAdjustActionMovesItOneSizeAndItStopsAtTheEnds`).
- Neither value reaches the web page: `aria-valuetext` is the current value
  (I07's web test of `bad-next-value`), and after a step VoiceOver in
  Chromium said "Large slider" (`docs/evidence/I07/voiceover-web.md`).
- Upstream issue: not searched yet (D25). This is probably intended.

## FL-039

**On Android a hint is the end of the content description, not a hint.**

- Status: Confirmed, Flutter 3.47.5, Android. Asserted by
  `S15HintsTest.buttonsHaveTheirNameAndHintInTheDescription`. Engine source
  read: `AccessibilityBridge.java`, `getValueLabelHint()`, which joins
  value, label, and hint with ", " and is used for `setContentDescription`.
- What happens: `Semantics(label: 'Favorite', hint: 'Adds this item to your
  favorites.')` on a button gives an Android node whose content description
  is "Favorite, Adds this item to your favorites.". Its hint text, tooltip
  text, and state description are empty. A text field is the exception:
  label and hint go into the node's hint text (`getTextFieldHint()`, see
  [FL-015](#fl-015)), joined the same way: "Username, 4 to 10 characters,
  no spaces." (asserted by
  `F02InputInstructionsTest.fieldsHaveTheirLabelAndInstructionInTheHintTextBeforeAndAfterTyping`).
- Why it matters: to TalkBack the hint is part of the name. It is read
  before the role ("Favorite, Adds this item to your favorites, Button"),
  not after it as on iOS, and it is read every time, at once. It is not
  in any field that a screen reader could treat as optional, which is what
  a hint is on iOS; whether a TalkBack setting shortens it was not tested.
  Anything that matches a control by
  its description (Voice Access, a UI test) has to match the hint as well.
  Android has no general hint for a view, so there is no exact place to put
  it; the cost is that a hint is a heavier thing on Android than on iOS, and
  should be short and used sparingly.
- A value goes before the label in the same string, and TalkBack says it
  first, as an utterance of its own. A chart's point with the label "Q1"
  and the value "20 orders, below target" was read "20 orders, below
  target", then "Q1", painted or from a `Semantics` widget (C27 probe,
  `docs/evidence/probes/c27/android-talkback.md`, p01 and p04). One point
  after another, "Q1" then comes just before the next quarter's number. As
  one label it was read "Q1, 20 orders, below target" (p02), which is what
  C27's points use.
- Workaround: none. Keep hints short, and use one only where the name does
  not say what the control does.
- Upstream issue: not searched yet (D25). This is probably intended.

## FL-040

**`Semantics(hint:)` around a Material button stays on a node of its own.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Asserted by the widget
  test "bad-hint-detached", `web_tests/s15_hints.spec.js`,
  `S15HintsTest.badHintDetachedHasTheHintOnANodeOfItsOwn`, and the iOS
  VoiceOver walk.
- What happens: Material buttons (`ButtonStyleButton`: `FilledButton`,
  `ElevatedButton`, `OutlinedButton`, `TextButton`) wrap themselves in
  `Semantics(container: true, button: true)`. A container starts a new
  semantics node, so a `Semantics(hint: ...)` above it has nothing to join
  and becomes a node with a hint and nothing else: no name, no role, no
  action. The button's node has no hint. The same wrapper around a
  `CupertinoButton`, a `ListTile`, or an `InkWell` does reach the control,
  because those are not containers.
- What the user gets: on Android and iOS the hint is an element of its own
  in front of the button, read with no name and no role, and the button is
  read without it. On the web the node has no name, so nothing is rendered
  for it ([FL-041](#fl-041)) and the hint is gone.
- Why it matters: the code looks right and analyses clean, and the same
  line works for other widgets. Nothing warns that the hint missed.
- Workaround: wrap both in `MergeSemantics`, as `good-result` does:
  `MergeSemantics(child: Semantics(hint: ..., child: FilledButton(...)))`.
  The project's `TestId` wrapper is a `MergeSemantics`, so a button inside
  one already gets the hint; `bad-hint-detached` has no `TestId` for that
  reason.
- Also seen in C02 (2026-11-20), the same mechanism for a state. Observed:
  seen in the probe only; no test asserts it.
  `Semantics(toggled:, enabled: true)` around an `IconButton` or an
  `OutlinedButton` does not reach the button (`docs/evidence/probes/c02`,
  fixtures t04 and t18). The
  button's node has no toggled state, and a second node with the state and
  no name is made. On the web it is a `role="switch"` around the button,
  named by the button's text inside it; on Android a `Switch` with no
  name with the same bounds as the `Button`, which has no state; on iOS
  a switch with no label at the button's place, which VoiceOver did not
  stop on (it read only "t04 Bold Button"). Inside `MergeSemantics` both
  join the button's node (fixtures t20 and t21); C02's
  `good-icon-button` and `bad-label-changes` put `MergeSemantics` round
  it. The same wrapper around a `CupertinoButton` reaches it without help
  (fixture t13).
- Also seen in C12 (2026-11-21), the same mechanism for a tooltip:
  `Tooltip(message:)` round an `IconButton` or a `FilledButton` puts the
  tooltip on a node of its own outside the button, and the button has no
  name of its own from it (`docs/evidence/probes/c12`, fixtures t02, t04,
  t08 to t10, t13, on every platform; C12 `bad-outside-button`). TalkBack
  read the outer node's tooltip and then "Button"; VoiceOver on iOS passed
  over the outer node ([FL-252](#fl-252)). Inside `MergeSemantics` the
  tooltip joins the button (t03, t05, t06; C12 `good-description`).
- Upstream issue: not searched yet (D25). The container is deliberate; a
  `hint` (or `semanticHint`) parameter on the buttons has not been added.

## FL-041

**On web a hint on a node with no label is not rendered, unless the node is a text field.**

- Status: Confirmed, Flutter 3.47.5, Web (Chromium and WebKit DOM). Seen in
  the [S15 probe](evidence/probes/s15/README.md) (fixtures 02, 14, and 17)
  and asserted through `bad-hint-detached` in `web_tests/s15_hints.spec.js`.
  Engine source read: `LabelAndValue.update()` in
  `lib/web_ui/lib/src/engine/semantics/label_and_value.dart`, which returns
  before `_updateHintDescription` when the computed label is null; and
  `text_field.dart`, which sets `aria-description` on the `<input>` on a
  path of its own.
- What happens: for a node that is not a text field, a hint becomes
  `aria-description` on the element, and that line is reached only when
  the node has a label, a value, or a tooltip. A button or plain node with
  a hint alone gets no description, and since it has no text either, the
  hint is nowhere in the page. A text field is different: its hint is set
  on the `<input>` whether or not the field has a label (fixture 17), and
  it stays there once the field has a value
  (`web_tests/f02_input_instructions.spec.js`). On
  Android and iOS the hint of an unnamed button is read as if it were its
  name.
- Why it matters: the three platforms disagree about a mistake. A button
  with a hint and no label is "Adds this item to your favorites, Button"
  on Android and iOS and an unnamed button on the web. Neither is right,
  but the web result hides that a hint was ever written.
- Related: on an adjustable node the description is on the element around
  the `<input type="range">`, not on the slider, like its name
  ([FL-028](#fl-028)).
- Workaround: none needed for a control that has a name. A hint is not a
  name: give the control a label ([S01](techniques/S01.md)).
- Upstream issue: not searched yet (D25).

## FL-042

**On iOS an obscured text field is a secure text field only while it is being edited.**

- Status: Confirmed, Flutter 3.47.5, iOS 27.0 simulator. First seen once
  in S15's first build; settled by the F03 probe
  (`docs/evidence/probes/f03`, fixtures 13 to 16) and asserted on
  `/t/F03/good-sign-in` by `F03KeyboardTypesUITests` (the tree, before,
  during, and after editing) and by its VoiceOver walk, each written to
  fail when the field is secure before it is edited. Engine source read:
  `TextInputSemanticsObject.mm`, which presents a text field's
  accessibility through the plugin's input view while the field is
  focused and through a plain stand-in (`FlutterInactiveTextInput`, which
  has no secure entry) otherwise; `FlutterTextInputPlugin.mm` sets
  `secureTextEntry` on the input view from `obscureText`.
- What happens: `TextField(obscureText: true)` that is not being edited is
  `XCUIElementType.textField`, and VoiceOver reads it "Password Text field
  Double tap to edit.", as it reads any field. Once it is tapped it is a
  `.secureTextField`, and VoiceOver reads "Password Secure text field Is
  editing •••" with "abc" typed. When editing moves to another field it
  is a `.textField` again, with "•••" as its value. Its text is never
  exposed: the value is bullets before, during, and after editing.
- On the other platforms (F03): Android gives the node its password flag
  at all times, and TalkBack reads "Password", "password. Edit box", and
  with "abc" typed "password. 3 characters"
  (`docs/evidence/F03/talkback-android.md`). The web has
  `<input type="password">` at all times, and VoiceOver on macOS reads
  "Password secure text field" before anything is typed; with "abc"
  typed, "3 characters contents selected Password secure text field" in
  Chromium and "•••" in WebKit (`docs/evidence/F03/voiceover-web.md`).
- Effect: a VoiceOver user moving through a form on iOS is not told that a
  field is a password field until they start to edit it. The label still
  says "Password", and what is typed is not read out. Not counted as a
  WCAG failure here: the field's role, a text field, is right, and the
  secure state is there whenever text is entered.
- Workaround: none needed for the text; none in the SDK for the state.
  `Semantics(obscured:)` sets the same flag `obscureText` does, and the
  iOS engine does not read that flag anywhere (read in the source, not
  tried).
- How to read this entry: Flutter has not yet exposed an obscured field
  as secure on iOS before it is edited. Re-check when the pinned version
  changes.
- Also seen in the F02 probe (2026-11-18,
  [F02 probe](evidence/probes/f02/README.md), fixture 10): an obscured
  field with a label and a hint was `XCUIElementType.textField` and read
  with no "secure" while not being edited, and `.secureTextField` with
  the value "•••" while being edited.
- Upstream issue: not searched yet (D25).

## FL-043

**`Semantics(identifier:)` around a Material button stays on a node of its own, in a different place on iOS.**

- Status: Confirmed, Flutter 3.47.5, all platforms. First seen in spike
  K2. Asserted by the widget test "bad-wrapper",
  `web_tests/s22_semantics_identifiers.spec.js`,
  `S22SemanticsIdentifiersTest.badWrapperHasTheIdentifierOnANodeAroundTheButton`,
  and
  `S22SemanticsIdentifiersUITests.testBadWrapperHasTheIdentifierOnAnElementThatIsNotTheButton`.
- What happens: Material buttons wrap themselves in
  `Semantics(container: true, button: true)` (the same cause as
  [FL-040](#fl-040)). A `Semantics(identifier: 'x')` above one has nothing
  to join and becomes a node with the identifier and nothing else: no
  role, no name, no action. The button's node has no identifier.
- Where the node is: on the web an `flt-semantics` element around the
  button, and on Android a `View` whose child is the `Button`. On iOS it
  is an `Other` element beside the button, with the same frame, and the
  button is not inside it. A test that finds the identifier and then looks
  for a button inside it works on web and Android and finds nothing on
  iOS. `Semantics(container: true, identifier:)` and
  `Semantics(explicitChildNodes: true, identifier:)` give the same trees
  (`docs/evidence/probes/s22`, fixtures 03, 11, 21).
- What the user gets: nothing different. The node has nothing to read and
  VoiceOver on iOS does not stop on it. The cost is to tests: the element
  they found is not the control, cannot be asked for its role or name, and
  is somewhere else on iOS.
- Not affected: the same wrapper around a `CupertinoButton`, a `ListTile`,
  a `TextField`, or a `Text` joins that widget's node (probe, fixtures 04,
  06, 08, 18).
- Workaround: `MergeSemantics(child: Semantics(identifier: 'x', child: FilledButton(…)))`,
  which is `TestId`. One node with role, name, and identifier everywhere.
- Upstream issue: not searched yet (D25). The buttons have not been given
  an `identifier` parameter.

## FL-044

**A mixed checkbox is exposed as not checked on the web, on iOS, and on Android before 16, and TalkBack says no state for it.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F07 probe
  (`docs/evidence/probes/f07`, fixtures 03, 04, 08, 10). Asserted by
  `web_tests/f07_checkbox.spec.js` ("the mixed state is exposed as not
  checked"), `F07CheckboxUITests.testGoodMixedIsExposedAsOff`, and heard
  in the F07 VoiceOver transcripts. Engine source read for both.
- What happens: `Checkbox(tristate: true, value: null)`,
  `CheckboxListTile` and `CupertinoCheckbox` with the same arguments, and
  `Semantics(mixed: true)` all produce a semantics node whose checked
  state is mixed (`CheckedState.mixed`; the F07 widget tests assert it).
  - Web: the element is `role="checkbox"` with `aria-checked="false"`.
    The role class that renders checkboxes, `SemanticCheckable` in
    `lib/web_ui/lib/src/engine/semantics/checkable.dart`, writes `"true"`
    when the state is checked and `"false"` for everything else. The same
    file has a `Checkable` behaviour that does write `"mixed"`, but
    `SemanticCheckable` does not use it.
  - iOS: the element is a switch ([FL-035](#fl-035)) with the value "0".
    `FlutterSwitchSemanticsObject.accessibilityValue` in
    `SemanticsObject.mm` turns the native switch on only when the state is
    checked. A `UISwitch` has no third state to use.
  - Android: the node is right and the speech is not. On Android 16 (API
    36) and later `BaseRoleConfigurator.setChecked` passes
    `AccessibilityNodeInfo.CHECKED_STATE_PARTIAL`, asserted by
    `F07CheckboxTest.goodMixedIsPartiallyCheckedWhereAndroidHasThatState`. TalkBack 17 reads the
    box as "Select all, Check box" with no state
    (`docs/evidence/F07/talkback-android.md`). It did not speak the
    partial state of a native `CheckBox` either: one whose node was set to
    `CHECKED_STATE_PARTIAL` through an accessibility delegate was read "not
    checked" (`docs/evidence/probes/f07`). Jetpack Compose gives a
    tri-state checkbox a state description for this, and Flutter sets no
    state description ([FL-036](#fl-036)); that part is from memory of the
    Compose source and was not checked here. Before API 36 the engine
    calls the two-state `setChecked(false)`: the same test expects not
    checked there, and CI runs it on API 35.
- What the user gets: a "Select all" box with some of its items chosen is
  read as not checked on the web and "off" on iOS, which is false, and
  with no state on Android (where before Android 16 the node is not
  checked as well). Sighted users see a dash in the box. On the
  web, iOS, and Android before 16 this fails 4.1.2: the state is not what assistive technology
  is told.
- Workaround: none within the SDK. Putting the state in the label or in a
  `value` changes the control's name as it changes
  ([FL-036](#fl-036), [FL-037](#fl-037)), and a hint can be switched off
  by the user. The items under the box still report their own states
  correctly, so the information is reachable one box at a time.
- How to read this entry: Flutter has not added this yet. Re-check when
  the pinned version changes.
- Upstream issue: not searched yet (D25).

## FL-045

**TalkBack says no state for a checkbox or radio button that is not checked.**

- Status: Confirmed, Flutter 3.47.5, Android 17, TalkBack 17.0. First seen
  in S01 and S13 and left to F07. Asserted by the F07 TalkBack transcript
  (`tool/talkback.py`: every unchecked box must be read without the word
  "checked"). Cause not found.
- What happens: with focus on a Flutter checkbox that is not checked,
  TalkBack says "Email me product updates, Check box, Double-tap to
  toggle". Once the box is checked it says "checked, Email me product
  updates, Check box". A Flutter switch that is off is read "off, Wi-Fi,
  Switch", so the gap is the checkbox only.
- Compared with a native control: a plain `android.widget.CheckBox` on
  the same device is read "not checked, n01 native unchecked, Check box"
  (`docs/evidence/probes/f07`, the native screen and its transcript in
  the README).
- What the node has: class `android.widget.CheckBox`, checkable, checked
  false (`CHECKED_STATE_FALSE` on API 36 and later), the name in the
  content description, no state description. UI Automator and the
  instrumented test see a correct unchecked checkbox. What differs from
  the native node that makes TalkBack skip the state was not found; the
  native box has its name in `text`, where Flutter uses the content
  description, and that is the only difference seen.
- What the user gets: silence where "not checked" should be. Someone who
  knows TalkBack can take the missing word to mean not checked, so the
  state can be worked out, but it is not said. This is not counted as a
  WCAG failure here: the state is exposed to assistive technology
  correctly.
- Radio buttons are the same (F08): an option that is not chosen is read
  "Standard, Radio button", and the chosen one "checked, Express, Radio
  button" (`docs/evidence/F08/talkback-android.md`). A native
  `RadioButton` was not compared; the native comparison above is for a
  checkbox only.
- Workaround: none within the SDK. There is no state description to set
  ([FL-036](#fl-036)).
- The same in F14 (2026-12-19), in a list of `CheckboxListTile`s
  (`good-checkbox-list`): an unchecked topping is read "Olives / Check box
  / Double-tap to toggle", a checked one "checked. / Cheese / Check box.
  In list Toppings, choose any / Double-tap to toggle"
  (`docs/evidence/F14/talkback-android.md`, asserted whole by F14's
  TalkBack rows).
- Also in I13 (2026-12-25): a trail that is not chosen is read "Mill path /
  Radio button" in `good-material` and `good-cupertino`, asserted whole by
  I13's TalkBack rows.
- Upstream issue: not searched yet (D25).

## FL-046

**`RadioGroup` has no label parameter: it is named by text inside it, and a label around it misses.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F08
  probes (`docs/evidence/probes/f08`, fixtures 01 to 05 and 12 to 15).
  Asserted by the F08 widget tests ("the question is the name of the
  radio group", "bad-group-unlabelled", "bad-unlabelled"),
  `web_tests/f08_radio_group.spec.js`, and
  `F08RadioGroupTest.goodExamplesHaveTheQuestionAsTheNameOfTheRadioGroup`.
  Framework source read: `widgets/radio_group.dart`.
- What happens: `RadioGroup` builds
  `Semantics(container: true, role: SemanticsRole.radioGroup, child: ...)`
  and has no parameter for a label. The APG pattern requires the radio
  group to have one. Nothing in the API or its documentation says how to
  give it one.
- How it does get a name: the group's node is a container that does not
  have `explicitChildNodes`, so any semantics inside it that belong to no
  node of their own are merged into it. A `Text` placed inside the
  `RadioGroup`, beside the radio buttons, becomes the group's label:
  `role="radiogroup"` with `aria-label` on the web, an
  `android.widget.RadioGroup` with that description on Android, and on
  iOS an element with that label read before the buttons. A
  `Semantics(label: ...)` inside the group does the same (probe, fixtures
  12 to 14).
- What misses: a label around the `RadioGroup`. The group's node is a
  container, so a `Semantics(label:)` above it lands on a node of its own
  around the group, as a hint or an identifier around a Material button
  does ([FL-040](#fl-040), [FL-043](#fl-043)). The result is a `group`
  named by the label around an unnamed `radiogroup` on the web, and a
  `View` around an unnamed `RadioGroup` on Android. Giving the wrapper
  `role: SemanticsRole.radioGroup` nests two radio groups (probe,
  fixtures 02 to 04).
- What also follows: the naming is by accident of position, so it goes
  wrong the same way. The question printed just above the `RadioGroup`,
  outside it, names nothing (F08 `bad-group-unlabelled`). Texts beside
  radio buttons that are not joined to them become the group's name:
  "Standard Express Next day" (F08 `bad-unlabelled`). A question marked as
  a heading inside the group (`Semantics(header: true)`) named the group
  on Android, and on the web became a `<header>` element inside an unnamed
  `radiogroup`, with the radio buttons inside the header (probe, fixture
  15).
- Workaround: put the visible question inside the `RadioGroup`, as plain
  text, as the F08 good examples do.
- An earlier draft of this entry said the group could not be named at
  all. A review pointed out that the probes had only tried labels outside
  the group; the second probe corrected it.
- The same in F18 (2026-12-18): `good-radio` puts the text "Rating"
  inside the `RadioGroup`, beside five `RadioListTile`s, and it names the
  group on the web and Android (`web_tests/f18_rating_control.spec.js`,
  `F18RatingControlTest`).
- The Cupertino segmented controls (F17): `CupertinoSegmentedControl` and
  `CupertinoSlidingSegmentedControl` build a `RadioGroup` inside, with no
  label parameter of their own, and the only text inside is the segments'.
  So their radio group can never be named: a label beside the control
  names nothing, and `Semantics(container: true)` round the label and the
  control gives a `group` (a `View` on Android) named by the label round
  the unnamed `radiogroup` (F17 probe, fixtures p09, p10, p12, p18; F17
  `good-cupertino`, asserted at every layer). A `SegmentedButton` has no
  group node at all; the same container gives it a named group.
- The same in C07 (2026-12-24) for a tab list: a label round a `TabBar`
  names a group, and the `tablist` inside has no name
  ([FL-851](#fl-851)).
- Upstream issue: not searched yet (D25).

## FL-047

**A radio button is a button for VoiceOver on iOS, and a hand-built one has no state there.**

- Status: Confirmed, Flutter 3.47.5, iOS 27. First seen in the S13 probe
  (fixture 09) and left to F08. Asserted by
  `F08RadioGroupUITests.testRadioButtonsAreButtonsWithOneSelected`,
  `testBadCheckedOnlyHasButtonsNoneSelected`, and the F08 VoiceOver
  transcript. Engine source read: `SemanticsObject.mm`; framework source
  read: `widgets/raw_radio.dart`.
- What happens, part one: UIKit has no radio button. A node with
  `inMutuallyExclusiveGroup` is an ordinary element with the button trait,
  and `accessibilityValue` returns nothing for it (the engine's comment:
  "iOS does not announce values of native radio buttons"), so its checked
  state is not exposed. VoiceOver never says "radio button".
- What Flutter's widgets do about it: `RawRadio`, which `Radio`,
  `RadioListTile`, and `CupertinoRadio` are built on, adds
  `selected: true` to the chosen button on iOS and macOS, and the hint
  "Not selected" (`WidgetsLocalizations.radioButtonUnselectedLabel`) to
  the others. VoiceOver reads "selected, Express, Button" and "Standard,
  Button, Not selected". The state is announced; the role is "Button".
- What happens, part two: a radio button built from
  `Semantics(checked: ..., inMutuallyExclusiveGroup: true)` has neither
  addition. It is right on Android (`RadioButton`, checked) and on the web
  (`role="radio"`, `aria-checked`), and on iOS it is "Express, Button"
  with no state at all: nothing says which option is chosen (4.1.2). The
  code looks complete and works on the two platforms most people test
  first.
- On the web, on Apple devices only: the same hint is written as
  `aria-description="Not selected"` on the buttons that are not chosen,
  because the framework chooses by `defaultTargetPlatform`, which is
  macOS or iOS in a browser there. A browser on another system gets no
  description.
- Why it matters: for the built-in widgets this is a naming difference,
  like a checkbox being a switch ([FL-035](#fl-035)). For a hand-built
  control it is a missing state.
- Workaround: build custom radio buttons on `RawRadio` inside a
  `RadioGroup`, as F08 `good-custom` does. To stay with `Semantics`, add
  `selected:` on iOS as `RawRadio` does. There is no way to make
  VoiceOver say "radio button".
- Upstream issue: not searched yet (D25).

<!-- FL-048 to FL-069: Work outside the waves. Entries in this range go below, in id order. -->

## FL-048

**An open overlay (a menu, a list of suggestions) disappears for a screen reader when the widget it hangs from leaves the semantics tree for a frame and comes back.**

- Status: Confirmed, Flutter 3.47.5, by reading the source and in probes on
  the iOS simulator (26.5 on CI, 27.2 locally). Android was not tested.
  Found while looking into F15's iOS tests, which failed now and then on CI
  ([probe](evidence/probes/ios-lost-input/README.md)).
- WCAG: 1.3.1 Info and Relationships; 4.1.2 Name, Role, Value.
- What happens: the overlay is still open and on the screen, but its
  items are no longer in the tree. On iOS 27.2, on a screen of Flutter's own
  widgets, VoiceOver read the page's four elements and "Item one" and "Item
  two" of an open `MenuAnchor`; after the page's body had been excluded from
  semantics for one frame, it read the four and neither item. With the menu
  closed, 50 such frames, in two runs, lost nothing.
- Cause, from the source: an `OverlayPortal`'s child is painted in the
  overlay but sent, off the web, as a child in traversal order of the widget
  it hangs from (`semantics/semantics.dart`). When that widget leaves the
  tree, the iOS engine, which keeps only what the root reaches in traversal
  order, drops all that hung from it, the overlay's nodes with it
  (`accessibility_bridge.mm`). When the widget
  comes back, the framework sends it again, but not the overlay's nodes:
  they never left the framework's own tree, so they are not marked as
  changed. The widget then names a child that the engine does not have.
- Seen with, in widget tests that kept the iOS engine's list of nodes beside
  what the framework sent: `MenuAnchor`, a plain `OverlayPortal`,
  `Autocomplete` and an editable `DropdownMenu`.
- What makes the widget leave: `ExcludeSemantics` or `Visibility` switched
  round it, or a page body with no height left. A dialog opened over the
  menu and closed again did not do it. In F15 it was the keyboard: as it
  went away or came back after a key, `Scaffold`'s body was gone from the
  semantics for one update. Why was not found; the keyboard's height in that
  frame was not recorded. In the widget test a keyboard 733 of the screen's
  874 points high, for one frame, did it, and one of 667 did not.
- How often: rare in F15. On CI 3 of 226 launches (1,783 keys) had such an
  update.
- Effect: a screen reader user has a menu or list open that they cannot
  reach, and is told nothing. On iOS the whole app can go too (FL-049).
- Reproduce: open a `MenuAnchor`'s menu, put the whole `MenuAnchor`, not
  only the button its builder makes, under `ExcludeSemantics(excluding:
  true)` for one frame, and read the screen with VoiceOver.
- It comes back when the menu is closed and opened again (widget test
  only).
- Workaround, in the SDK: none for all cases. `Scaffold(
  resizeToAvoidBottomInset: false)` kept the body in the tree in the widget
  test of the keyboard case; the keyboard can then cover the page. An app
  that hides the widget itself can close its overlay first (not tested).
- Android: not tested. Its engine keeps what the root reaches in traversal
  order or in hit-test order (`updateRecursively` in
  `AccessibilityBridge.java`), and the overlay stays in the second, so it
  may keep the overlay's nodes. The web, by the source, keeps the overlay
  where it is painted, not under the widget it hangs from; not tested
  either.
- Upstream issue: two web searches found none; the tracker is not searched
  yet (D25).

## FL-049

**On iOS, an update that names a child the engine does not have can empty the whole app's accessibility tree, which then does not come back by itself.**

- Status: Confirmed, Flutter 3.47.5, by reading the source and in probes on
  the iOS simulator (26.5 on CI, 27.2 locally). Not checked on an iPhone.
  Found with FL-048, the one case known in which the framework sends such
  an update.
- WCAG: 1.3.1 Info and Relationships; 4.1.2 Name, Role, Value.
- What happens: the app is drawn as before, but its accessibility tree
  is one element with no size and no children. Flutter's own semantics tree
  is whole: 21 nodes at one such moment. In F15 this followed a key in a
  field whose suggestions were open, in `good-autocomplete` and
  `bad-no-label`.
- Cause, from the source: `AccessibilityBridge::UpdateSemantics`
  (`accessibility_bridge.mm`) goes through the update's map of nodes. For a
  child it does not have, `GetOrCreateObject` looks the child up in that
  same map with `updates[uid]`, which adds an empty node when there is none.
  An empty node's id is 0, which is the root's. If the loop then reaches
  the added node, it gives the root no size and no children, and drops
  every other node. Whether it does depends on the order of the map, so on
  the ids; otherwise only the overlay is lost (FL-048).
- Measured: one update sent on purpose, naming a child that does not
  exist, emptied the tree in 4 of 4 launches. Of the 226 launches on CI,
  the tree was lost in the 3 in which the framework had sent such an update
  by itself, and in no other. Not every such update does it: of 24 on a
  screen of Flutter's own widgets on iOS 27.2, 16 of them on pages of
  different lengths, one did. Which will do it was not worked out.
- It did not come back in what was tried: 45 seconds, a key, a tap, Home
  and back, a layout-changed or screen-changed notification, and setting the
  view's `accessibilityElements` again. The next launch has it. On an iPhone
  turning VoiceOver off and on may bring it back: by the source, Flutter
  then drops its tree and builds it again. This was not tested, and cannot
  be on the simulator, where Flutter always keeps the tree on
  (`onAccessibilityStatusChanged` in `FlutterViewController.mm`).
- Effect: VoiceOver has no element of the page left to read. On the iOS 27.2
  simulator, on a screen of Flutter's own widgets with a menu open, the tree
  went about three seconds after VoiceOver was switched on. Each of the
  eighteen moves to the next element after that said only "Flutter A11Y
  Techniques Demo open", the app's name and the page's title; no line,
  button or menu item of the page was read.
- Reproduce: as FL-048, with different numbers of elements on the page until
  the tree goes; or send with `FlutterView.updateSemantics` an update in
  which a node names a child that was never sent.
- Workaround, in the SDK: none found once it has happened. Before it, those
  of FL-048.
- Upstream issue: two web searches found none; the tracker is not searched
  yet (D25).

<!-- FL-070 to FL-099: Wave 10, the limitation entries. Entries in this range go below, in id order. -->

## FL-070

**Tab does not reach HTML embedded with `HtmlElementView` in order: it stops on an empty element instead, and Enter and Space go to the Flutter control that had focus last.**

- Status: Confirmed, Flutter 3.47.5, by reading the source and in a probe in
  Chromium and WebKit (`docs/evidence/probes/html-view/`, 2027-01-02). No
  screen reader was run.
- WCAG: 2.1.1 Keyboard; 2.4.3 Focus Order; 4.1.2 Name, Role, Value.
- What happens: between two Flutter buttons, a button, field, link, focusable
  separator, grid and tree were never focused by Tab going forward from the
  first button. Flutter's own focus node for the view was, which is an
  element with no name and no role, and the HTML's keys did nothing there.
  Shift+Tab from the first button did land on the HTML, out of order (not on
  the link in WebKit). HTML with nothing to operate has the same empty stop,
  and Shift+Tab did not land on it.
- Keys while a Flutter button has Flutter's focus: with the HTML focused by a
  script or by a mouse click, Enter and Space pressed the Flutter button, not
  the HTML button, and a space typed in the field was lost. On a page that
  scrolls the arrow keys of the field, separator, grid and tree did nothing.
  Tab from HTML focused by a script went to the first Flutter button, not the
  next one.
- Keys after a mouse click with no Flutter control focused: Enter and Space on
  the button, text, Space and ArrowLeft in the field, and the arrows of the
  separator, grid and tree worked. Not so the button in WebKit, which a click
  does not focus, in plain HTML either. The link opens on the click.
- Cause, from the source: the engine listens for keys on the window and hands
  each to what has Flutter's focus (`keyboard_binding.dart`,
  `raw_keyboard.dart`); a key that Flutter handles never does its work in the
  page. The view's focus node moves no focus into the HTML, and nothing tells
  Flutter when the HTML has it (`widgets/_html_element_view_web.dart`, where
  `clearFocus` is a TODO for
  [flutter#39496](https://github.com/flutter/flutter/issues/39496)).
- Workaround, in the SDK: for HTML that is only read, `ExcludeFocus` round the
  view takes the empty stop away (an element with no name and `tabindex="0"`
  is still in the page; no Tab or Shift+Tab press landed on it). For HTML that
  is operated, none: `ExcludeFocus` leaves it to Shift+Tab alone, out of
  order. About 50 lines of hand-written focus code gave each element its stop
  and its keys in the probe, and left Shift+Tab going round between the first
  button and the HTML. Flutter does not document it, and no example may use
  it.
- Upstream issue: flutter#39496 is named in the source. Not searched further.

## FL-071

**HTML embedded with `HtmlElementView` stays in the accessibility tree and in Shift+Tab's reach behind a modal dialog.**

- Status: Confirmed, Flutter 3.47.5, by reading the source and in a probe in
  Chromium and WebKit (`docs/evidence/probes/html-view/`, 2027-01-02). No
  screen reader was run, and the tree was read in Chromium only.
- WCAG: 2.4.3 Focus Order; 1.3.2 Meaningful Sequence.
- What happens: with `showDialog` open, Flutter's controls behind the dialog
  are gone from the tree, and the embedded HTML, text included, is still in
  it, before the dialog. Shift+Tab from the dialog's button put focus on the
  HTML button behind it. The dialog has `aria-modal="true"`; whether a screen
  reader then keeps to the dialog was not measured. With another page over
  it, the HTML is not in the tree.
- Cause, from the source: the view's semantics node takes `aria-hidden` off
  the HTML when it is made, and puts it back only if it is marked hidden. When
  the dialog removes the node, nothing puts it back
  (`semantics/platform_view.dart`, `platform_views/content_manager.dart`).
- Workaround: none tried. Do not open a dialog over a page with embedded HTML.
  A labelled workaround (D32) whose HTML is only read may have this limit if
  its entry's doc names it and its page opens no dialog over the HTML.
- Upstream issue: not searched yet.

## FL-072

**With the semantics tree off, a click on a Flutter control over HTML embedded with `HtmlElementView` presses both.**

- Status: Observed, Flutter 3.47.5, in a probe in Chromium and WebKit
  (`docs/evidence/probes/html-view/`, 2027-01-02).
- WCAG: none by itself: a click does something the user did not ask for.
- What happens: a menu item, a dialog's button and a button in a `Stack`, each
  over an HTML button, were pressed by a click and so was the HTML button.
  With the semantics tree on, as in this project's app, only the Flutter
  control was: its element in the semantics tree is on top. Parts of an
  overlay with no such element were not tried.
- `HtmlElementView`'s documentation says that Flutter may miss events the HTML
  handles, and names the `pointer_interceptor` plugin and
  `pointer-events: none`. The plugin is out by D30.
- Workaround, in the SDK: an empty `HtmlElementView` between the two, tried
  under the button in the `Stack`: only Flutter's button was pressed.
- Upstream issue: not searched yet.

<!-- FL-100 to FL-199: Wave 1, forms. Entries in this range go below, in id order. -->

## FL-100

**TalkBack says "checked" as well as "on" for a switch that is on.**

- Status: Confirmed, Flutter 3.47.5, Android 17, TalkBack 17.0. Found in
  F09 and asserted by the F09 TalkBack transcript
  (`docs/evidence/F09/talkback-android.md`; `tool/techniques/f09_switch.py`
  requires "checked" as a sentence of its own for every switch that is on,
  written to fail when it is no longer said). Cause not found.
- What happens: with focus on a Flutter switch that is on, TalkBack says
  "checked. on. Bluetooth, Switch". A switch that is off is read "off.
  Bluetooth, Switch", with no "not checked". It is the same for
  `SwitchListTile`, a `CupertinoSwitch` merged with its list tile, and a
  switch built with `Semantics(toggled:)`. In the comparison run it was
  still said for the `SwitchListTile` when focus came back to it eight
  seconds after the change, so it is what TalkBack reads on arriving and
  not a change notice.
- Compared with a native control: a plain `android.widget.Switch` on the
  same device is read "ON. n02 native on. Switch" and "OFF. n01 native
  off. Switch", the same after a click (`docs/evidence/probes/f09`, the
  native screen and the walk in the README). The upper case is the
  switch's own state description, "ON" or "OFF".
- What the node has: class `android.widget.Switch`, checkable, checked,
  the name in the content description, no state description. The Android
  engine never sets a state description ([FL-036](#fl-036)); the native
  switch has one. That is the difference seen, and it fits: with no state
  description TalkBack speaks the checked state ("checked", and nothing
  for not checked, as for a checkbox in [FL-045](#fl-045)) and then its
  own word for a switch's state. Not proven.
- What the user gets: the state twice, in two vocabularies, when the
  switch is on. The state itself is right and is not missed, so this is
  not counted as a WCAG failure here. It does make an on switch sound like
  a checkbox that is also on, and "checked" is not a word the switch uses
  anywhere else.
- Workaround: none within the SDK. There is no state description to set
  ([FL-036](#fl-036)), and a `value` is added to the content description
  instead of replacing anything.
- How to read this entry: Flutter has not added this yet. Re-check when
  the pinned version changes.
- Upstream issue: not searched yet (D25).

## FL-120

**A `CupertinoSlider` takes no keyboard focus.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F10 probe
  (`docs/evidence/probes/f10`, fixtures 06 and 13 of the first probe):
  Tab went past it on the web. Asserted by the F10 widget test "FL-120".
  Framework source read: `cupertino/slider.dart`, which has no `Focus`,
  `FocusableActionDetector`, or shortcuts, where `material/slider.dart`
  has all three.
- What happens: the slider has the slider flag, a value, and the increase
  and decrease actions, so a screen reader can read and adjust it, but it
  is never in the focus order. Tab goes past it, and the arrow keys do
  nothing. `Slider.adaptive` is a `CupertinoSlider` on iOS and macOS, so
  it has the same gap there; in a browser on a Mac it is the Cupertino one
  (probe, fixture 13).
- On the web: the slider's `<input type="range">` can take focus. Flutter's
  focus order skips it, but when nothing Flutter can focus comes after it,
  the browser's own Tab order lands on it, and the browser's arrow keys
  then move it one step at a time (seen with F10 `bad-no-keyboard`, which
  has the same gap on a custom slider). Where the page is the primary scroll
  view, as by default in a phone's browser, Flutter takes the arrow keys
  first ([FL-890](#fl-890)).
- Effect: a keyboard user, or a switch user who moves by focus, cannot
  reach the slider (2.1.1).
- Workaround: wrap it in `FocusableActionDetector` with the APG keys
  mapped to steps, inside the same `MergeSemantics` as its text, as F10
  `good-cupertino` does. Verified in the widget tests and on the web: Tab
  reaches the slider, the arrow keys, Home, and End work, and focus is on
  the slider's `<input>`.
- How to read this entry: Flutter has not added keyboard support to the
  Cupertino slider yet. Re-check when the pinned version changes.
- The same in I07 (2026-12-24): Tab goes from Back past the slider to the
  step buttons in `good-cupertino`, `bad-no-adjust` and `bad-next-value`
  (I07's widget, web, Android and iOS tests). The buttons are the keyboard's
  way to change the setting; the slider itself still has none.
- Upstream issue: not searched yet (D25).

## FL-121

**A `CupertinoSlider` moves only when its thumb is dragged.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Asserted by the F10
  widget test "FL-121" and by the F10 web, Android, and iOS tests of
  `good-cupertino`, each written to fail when a tap on the track starts
  to work. Framework source read: `cupertino/slider.dart`, whose render
  object has only a `HorizontalDragGestureRecognizer` and hit-tests only
  within a thumb's radius of the thumb.
- What happens: a tap or click on the track away from the thumb does
  nothing. A Material `Slider` moves to the point tapped.
- Effect: a person who cannot drag, or who uses a pointer that cannot
  drag, cannot set the slider by pointer (2.5.7 Dragging Movements; the
  iOS reference asks for "single tap alternatives").
- Workaround: put buttons beside it that move it a step, as F10
  `good-cupertino` does ("Volume down", "Volume up").
- Upstream issue: not searched yet (D25).

## FL-122

**A Material `Slider` has no Home or End keys, and on the web those keys move it one step.**

- Status: Confirmed, Flutter 3.47.5. Asserted by the F10 widget test
  "FL-122" (no effect off the web) and by the F10 web tests of
  `bad-no-keyboard` (one step on the web). Seen in the F10 probe (fixture
  01: Home went from 80% to 70%, End from 70% to 80%). Framework source
  read: `material/slider.dart`, whose shortcuts are the four arrow keys
  only; engine source read: `incrementable.dart`.
- What happens: the APG slider pattern sets Home to the first value and
  End to the last. `Slider` maps only the arrow keys. Off the web, Home
  and End do nothing. On the web the focused element is an
  `<input type="range">` whose range is a stand-in one step either side
  of the value ([FL-125](#fl-125)), so the browser's own Home and End
  move the input to that stand-in's end, which the engine turns into one
  increase or decrease.
- Workaround: `CallbackShortcuts` around the `Slider` for Home and End, as
  the F10 Material examples do (`_HomeAndEnd`). The `Slider` leaves those
  keys unhandled, so they reach the shortcuts above it; on the web the
  framework then takes the key and the browser does not move the input as
  well. Verified in the widget tests and on the web. The same for a
  custom slider through `FocusableActionDetector` (F10 `good-custom`).
  Page Up and Page Down, which the APG makes optional, are not built.
- The same in F18 (2026-12-18): the four F18 sliders have no Home or
  End keys, and on the web End and Home move three of them one star (the
  F18 widget and web tests; `bad-no-value`'s stand-in range, in FL-125,
  lets them move nothing). F18's sources do not ask for those keys, and the
  `CallbackShortcuts` of F10 is not added, so that the examples stay the
  framework's own.
- Upstream issue: not searched yet (D25).

## FL-123

**`Slider.label`, the text shown above the thumb, is added to the slider's name.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Asserted by the F10
  widget, web, Android, and iOS tests of `bad-indicator-label`. Framework
  source read: `material/slider.dart`, `describeSemanticsConfiguration`,
  which sets `config.label` to the widget's `label`.
- What happens: `label` is documented as the text of the value indicator
  that appears while the slider is used. It is also put in the slider's
  semantics label. With the visible text "Volume" merged in, the name is
  "Volume" and the number, on two lines ("Volume\n4"); with nothing else,
  the name is the number alone. Usually that number is the value, so it
  is read twice in two forms ("40%, Volume 4" on Android), and the name
  changes at every step.
- Effect: the name carries a number that is not the label and changes
  at every step. TalkBack reads "40%", "Volume 4", "Slider", and after a
  step "50%", "Volume 5" (F10 transcript): the value twice, once inside
  the name. The name still contains the visible label, so this is a
  naming fault and not a failure of 2.5.3 Label in Name. Anything that finds
  the control by name has to know its value.
- Workaround: none that keeps the indicator text out of the name. Leave
  `label` unset, or accept the longer name; give the value its words with
  `semanticFormatterCallback`.
- Upstream issue: not searched yet (D25).

## FL-124

**A disabled slider is not a slider.**

- Status: Confirmed (source read), Flutter 3.47.5, all platforms. Seen in
  the F10 probe (first probe fixture 09, second probe fixtures 07 and
  08) on all three platforms; asserted by the F10 widget test "FL-124".
  Engine source read: the web's `isIncrementable` in `semantics.dart`
  (an element is a slider only if it has the increase or decrease
  action) and the iOS `accessibilityTraits` in `SemanticsObject.mm` (the
  adjustable trait only with those actions).
- What happens: a `Slider` or `CupertinoSlider` with `onChanged: null`
  keeps the slider flag and drops the increase and decrease actions, and
  each engine decides the role from the actions. On the web it is plain
  text, "Volume 40%", focusable (the value is appended to the name as in
  [FL-037](#fl-037)); on Android an `android.view.View`, not enabled,
  "40%, Volume"; on iOS an element read "Volume 40% dimmed" with no
  "adjustable". A disabled `CupertinoSlider` also has no value at all.
- Effect: a disabled slider is announced as text, and the user is not
  told that there is a control here that is off. A native disabled
  `<input type="range">` is still a slider, marked disabled.
- A disabled `RangeSlider` (F11 probe, fixture r06, 2026-12-18;
  `docs/evidence/probes/f11/`): its thumbs keep the slider flag and their
  values and lose the actions, as above. On the web there is then no
  element for either thumb at all, not even text: the page has the group
  of the label and nothing in it (`web.txt`, "tree r06"). On iOS each
  thumb is read "20% dimmed", with no "adjustable" (`ios.txt`). Observed
  in the probe only; F11 builds no disabled example.
- Workaround: none in the SDK.
- Upstream issue: not searched yet (D25).

## FL-125

**On the web a slider's minimum, maximum, and current value are stand-ins.**

- Status: Confirmed, Flutter 3.47.5, web. Asserted by
  `web_tests/f10_slider.spec.js` ("every slider"). Engine source read:
  `incrementable.dart`, `_updateInputValues`.
- What happens: whatever the slider's own range, the engine gives the
  `<input type="range">` `aria-valuemin="0"`, `aria-valuenow="1"`, and
  `aria-valuemax="2"`, moving the three up or down by one after each
  change, and the real value only in `aria-valuetext`. A slider at its
  last value still has a maximum one above it, because `Slider` repeats
  the last value as its `increasedValue`. Chromium's own tree (read over
  the DevTools protocol) gives the value text as "1", the stand-in; what
  VoiceOver reads is the `aria-valuetext` (F10 transcripts).
- Effect: assistive technology that reads the numbers, or shows the
  slider's position as a proportion, gets a slider always in the middle of
  a range of three. Screen readers that speak `aria-valuetext` are not
  affected.
- A `RangeSlider` (F11): each thumb's input has the same stand-ins, so
  neither thumb's limit, which APG's multi-thumb slider sets from the
  other thumb, reaches the page. Asserted by
  `web_tests/f11_range_slider.spec.js` ("two thumbs"). Android gives no
  limits at all ([FL-623](#fl-623)).
- Workaround: none. Give every slider value words that make sense alone
  (`semanticFormatterCallback`), since those are all that is real.
- Also in F16 (Flutter 3.47.5): the time picker's hour and minute and
  Cupertino's wheels have the same stand-in values on the web
  (`docs/evidence/probes/f16/web.txt`).
- The same in F18 (2026-12-18): each F18 slider's input has the
  stand-ins 0, 1 and 2, and its rating only in `aria-valuetext`, "3 of 5
  stars" (`web_tests/f18_rating_control.spec.js`). And with no value
  (2026-12-19): `bad-no-value`'s `semanticFormatterCallback` returns the
  empty string, so its increased and decreased values are empty too, and
  the engine makes the stand-in range 1 to 1; Chromium, given an empty
  `aria-valuetext`, reads the stand-in "1" as the value
  (`docs/evidence/probes/f18/r10-empty-formatter-web.txt`). The arrow keys
  still reach Flutter's `Slider` and move it; the browser's own End and
  Home move nothing.
- The same in F13 (2026-12-18): a `CupertinoPicker`'s range input on the
  web is a stand-in of the same kind; its value text is the chosen item.
- The same in I07 (2026-12-24): each slider's input has the stand-ins 0, 1
  and 2 for a value of 1 in a range of 0 to 3. At the last value a
  step up moves the input and changes nothing. On the `CupertinoSlider`
  further steps up then send no event; on the Material `Slider` each one
  sends its event and moves the stand-in numbers up by one, with
  `aria-valuetext` unchanged. On both the next step down works
  (`docs/evidence/probes/i07/web.txt`). A plain range input at its maximum
  sends no event either. A `CupertinoPicker` at its last item has no
  increase action, and its input's maximum is its value.
- Upstream issue: not searched yet (D25).

## FL-126

**A `RangeSlider` merged with its text is one slider with the start thumb's value only.**

- Status: Confirmed, Flutter 3.47.5, all platforms. First seen in the F10
  probe (first probe fixture 10, second probe fixture 02); measured in the
  F11 probe on all three platforms (fixture r03,
  `docs/evidence/probes/f11/`) and asserted by F11's `bad-merged` at every
  layer: `test/techniques/f11_range_slider_test.dart`,
  `web_tests/f11_range_slider.spec.js`, `F11RangeSliderTest.kt`,
  `F11RangeSliderUITests.swift`, and the screen-reader transcripts in
  `docs/evidence/F11/`.
- What happens: inside `MergeSemantics` with its text, as a one-thumb
  slider is joined to its label (F10), the two thumbs' nodes are merged
  into one with the text. A merged node keeps one value and one set of
  actions, and it keeps the start thumb's: the node is a slider named
  "Price" with the value "$200", and increase and decrease move the start
  thumb. The end thumb is in no node: no platform has its value, and a
  screen reader cannot reach or adjust it. VoiceOver on iOS reads "Price
  $200 adjustable" and the next element after it; on the web there is one
  `<input type="range">`. A tap on the track still moves the end thumb,
  and its new value is read nowhere.
- Unmerged, a `RangeSlider` is two sliders with no name
  ([FL-620](#fl-620)).
- Effect: half of the control is lost to a screen-reader user, with
  nothing to say so.
- Workaround: do not merge a `RangeSlider`. Put its label beside it in a
  `Semantics(container: true)` that does not merge (F11's
  `good-material`), which names the node round the thumbs and keeps the
  thumbs apart.
- Upstream issue: not searched yet (D25).

## FL-127

**On the web a slider is disabled for half a second after any pointer event, and VoiceOver calls it "dimmed".**

- Status: Confirmed, Flutter 3.47.5, web. Each statement below says
  whether it was measured or read in the source.
- Read in the engine source: `incrementable.dart` sets `disabled` on the
  slider's `<input type="range">` whenever the gesture mode is pointer
  events, and its `change` listener returns without acting while the input
  is disabled; `_temporarilyDisableBrowserGestureMode` in `semantics.dart`
  switches to that mode for 500 ms on any pointer, mouse, touch, or wheel
  event. The purpose given there is to keep the browser from handling a
  drag that Flutter handles.
- Measured, and asserted by `web_tests/f10_slider.spec.js` (Chromium, no
  screen reader): straight after the mouse moves, the input is disabled; a
  change through the input then, as a screen reader's adjust command makes
  it, does nothing; with no more pointer events the input is enabled again
  within three seconds and the same change moves the slider. The 500 ms
  itself was not measured.
- Measured, and asserted by `web_tests/vo/f10_slider_vo.spec.js` in both
  Playwright builds: during every VoiceOver walk of an F10 example the page
  received pointer events, and after every walk that read the slider its
  input was disabled when read straight after the walk. VoiceOver read
  every F10 slider it reached "dimmed slider". On the WebKit walks that leave the
  page ([FL-029](#fl-029)) the notes show the input disabled and enabled
  again many times, and at the end of the walk it was found either way, so
  nothing is asserted about it there. A plain HTML copy of Flutter's markup was read "40% slider"
  with the input enabled and "40% dimmed slider" with it disabled. The
  numbers from the run whose transcript is committed are in
  `docs/evidence/probes/f10/voiceover-web-notes.txt`, written by that
  spec: 20 to 24 pointer and mouse events per walk in Chromium, where the
  test itself clicks once, and 26 to 46 in WebKit, where it clicks twice;
  and every change of `disabled` in order. The counts are recorded, not
  asserted.
- Not established: whether the input is disabled at the very moment
  VoiceOver speaks the slider (it is read just after the walk, not at each
  move), and
  which part of the system sends the pointer events during a walk.
- Effect: a VoiceOver user is told that an enabled slider is unavailable.
  An adjustment that reaches the input in the half second after a pointer
  event is lost (measured as above). First noticed in S01
  ([FL-028](#fl-028)).
- Workaround: none in the SDK.
- The same in F18 (2026-12-19), with the keyboard: in F18's web
  VoiceOver walk (Chromium) each slider's input was given DOM focus, and
  after VoiceOver had read it and been quiet for two seconds focus had
  left the input every time: in each of the three sliders in the
  committed recording (`docs/evidence/F18/voiceover-web.md`, "focus had
  left the control"), and in all nine attempts of an earlier one. In the
  first recording, which pressed the Right arrow without giving focus
  again, the key changed nothing in any attempt. A
  disabled input cannot keep focus, which fits the input being disabled by
  pointer events, but the disabling itself was not read at that moment.
  The walk now gives focus again before the key. Without a screen reader
  (`web_tests/f18_rating_control.spec.js`) focus stays and the key works.
  The walk reads where focus is before the key, in one browser call, and
  says in the change's record when it had left the slider; it gives focus
  again only on a slider. On the radio group (`good-radio`) focus must
  not have moved, and the change is wrong if it has.
- The same in I07 (2026-12-25, Chromium): in the web VoiceOver walk DOM focus
  had left the slider before the key in all four slider walks, two Material
  and two Cupertino, and was given again
  (`docs/evidence/I07/voiceover-web.md`). VoiceOver called none of them
  "dimmed".
- Upstream issue: not searched yet (D25).

## FL-140

**Material helper text is not tied to its field; inside `MergeSemantics` it joins the field's name.**

- Status: Confirmed, Flutter 3.47.5, Android 17 emulator, iOS 27.0
  simulator, Chromium and WebKit. SDK source read:
  `_HelperErrorState._buildHelper()` in
  `packages/flutter/lib/src/material/input_decorator.dart` wraps the helper
  in `Semantics(container: true)`, and `InputDecorator.build` gives the
  field a semantics hint from `decoration.errorText` only (its comment:
  "Pass error text to semantics so screen readers announce it along with
  the input field"). Asserted by `bad-helper-only` and the FL-140 test in
  `test/techniques/f02_input_instructions_test.dart`,
  `web_tests/f02_input_instructions.spec.js`, `F02InputInstructionsTest.kt`,
  and the three transcripts in `docs/evidence/F02/`. Seen first in the
  [F02 probe](evidence/probes/f02/README.md), fixtures 01 and 02.
- What happens: `InputDecoration(helperText:)` (and `helper:`) is the
  documented place for an instruction under a Material field, and it is
  drawn there. In the semantics tree it is a node of its own, a child of
  the field's node, with the text as its label. The field gets no hint
  from it: on the web the `<input>` has no `aria-description` and no
  `aria-describedby`, and the helper is text beside the `<input>` inside
  the field's element; on Android the field's hint text is the label
  alone; on iOS the field has no hint and the helper is static text after
  it. An error text, in the same place on the screen, does become the
  field's hint (read in the source, not observed here; that is F04).
- Inside `MergeSemantics` (the project's `TestId` is one) the helper is
  merged into the field and becomes the end of its name: "Username\n4 to 10
  characters, no spaces." as the `aria-label` on the web and the label on
  iOS (probe, fixture 02), and in Android's hint text. It is then read as
  part of the name, before the role, and on Android only while the field
  is empty ([FL-015](#fl-015)).
- What the user gets: "Username, edit box" with focus on the field, and the
  instruction only if they move on past the field and recognise that the
  next text belongs to it. VoiceOver on iOS: "Username Text field Double
  tap to edit.", then "4 to 10 characters, no spaces."; on the web
  "Username edit text", then the instruction.
- Workaround: give the field the same words as its hint, and do not wrap
  the field in `MergeSemantics`:
  `Semantics(hint: rule, child: TextField(decoration: InputDecoration(helperText: rule, ...)))`
  (`/t/F02/good-helper`). The field is read with its instruction on all
  three platforms, and the helper stays an element of its own. On Android
  that is where the instruction is left once the field has a value
  (TalkBack reads it when focus is put on it; see [FL-015](#fl-015)). To give such a field a test identifier, put `identifier:` on that
  same `Semantics`; it joins the field's node
  ([FL-043](#fl-043) does not affect a `TextField`).
- How to read this entry: Flutter has not added this yet. The comment in
  `InputDecorator.build` names a follow-up with `aria-describedby` for
  error text; helper text is not mentioned.
- Upstream issue: not searched yet (D25).

## FL-141

**Material helper text is cut to one line by default.**

- Status: Confirmed, Flutter 3.47.5, all platforms (the widget layer; the
  device tests run at the default text size and cannot see it). Documented
  in the SDK: `InputDecoration.helperMaxLines` "Defaults to null, which
  means that soft line breaks in [helperText] are truncated with an
  ellipse". Asserted by `bad-helper-cut-off` in
  `test/techniques/f02_input_instructions_test.dart`, written to fail when
  helper text wraps by default.
- What happens: `helperText` is drawn with `overflow: TextOverflow.ellipsis`
  and `maxLines: helperMaxLines`. With `helperMaxLines` left null, a helper
  that is longer than the field is wide is shown as one line ending in
  "…". "Shown on your posts. 2 to 30 letters or numbers." fits on one line
  on an 800-wide screen at 100% text, and is cut at 200% (the widget test).
  The semantics keep the whole text, so a screen reader reads all of it.
- What the user gets: someone who uses large text, and does not use a
  screen reader, sees the start of the instruction and an ellipsis. That
  is a loss of content at 200% text (WCAG 1.4.4).
- Workaround: set `helperMaxLines` to enough lines for the largest text
  size, as `good-helper` does, or pass a `Text` as `helper:`, which wraps.
- How to read this entry: this is a default, not a missing feature, and it
  is in the documentation. It is here because the default loses an
  instruction at large text sizes without warning.
- Upstream issue: not searched yet (D25).

## FL-142

**A Material placeholder beside a label is exposed only while the field is focused and empty, and then as part of its name.**

- Status: Confirmed, Flutter 3.47.5, Android 17, iOS 27.0, Chromium and
  WebKit. SDK source read: in `InputDecorator.build`,
  `showHint = isEmpty && !_hasInlineLabel`, so with a `labelText` the hint
  text is drawn only while the field is focused (the label has floated)
  and empty; the hint `Text` is merged into the field's node, as the
  comment there says ("The hintText is already in the semantics tree via
  the hint Text widget that merges up"). Asserted by
  `bad-placeholder-format` in the widget tests,
  `web_tests/f02_input_instructions.spec.js`, `F02InputInstructionsTest.kt`,
  and `F02InputInstructionsUITests.swift`. Probe fixture 05.
- What happens: `InputDecoration(labelText: 'Date of birth', hintText:
  'DD/MM/YYYY')`. Not focused: the field's name is "Date of birth" and the
  format is nowhere in the tree. Focused and empty: the placeholder is
  drawn, and the name becomes "Date of birth\nDD/MM/YYYY" (the
  `aria-label` on the web, which also gains a `placeholder` attribute; the
  label on iOS; Android's hint text). After one character the name is
  "Date of birth" again.
- What the user gets: with TalkBack and VoiceOver on iOS, moving to the
  field reads "Date of birth", "Edit box" and "Date of birth Text field" with
  no format; the format is in the name only after editing has started and
  before anything is typed. VoiceOver on the web moves keyboard focus into
  a field it reaches, so there the placeholder appears and is read on
  arrival: "Date of birth DD/MM/YYYY edit text" in WebKit, "Date of birth
  DD/MM/YYYY" in Chromium. On every platform it is gone, from the screen
  and the name, at the first character typed (the F02 transcripts).
- WCAG: 3.3.2 Labels or Instructions, when the placeholder is the only
  instruction. The Understanding document allows an instruction shown only
  while the field has focus, and requires one that is provided to be
  "persistently available". This one is gone from the first character
  typed, with the field still focused, until the value is deleted
  (asserted in the widget test).
- Why it matters for instructions: this follows Material's design for a
  placeholder, which is an example of the value and not a place for an
  instruction. Combined with the label it changes the field's name while
  it is being edited.
- Workaround: put the format in helper text and in the field's hint, as
  [F02](techniques/F02.md) `good-helper` does ([FL-140](#fl-140)).
- Measured in V01 on the web (2026-11-28), and read twice by VoiceOver:
  - The element (`docs/evidence/probes/v01/fields_web.txt`, from
    `fields_web.spec.js.txt`; Playwright's Chromium and WebKit, the same in
    both; the accessibility tree in Chromium only, over the DevTools
    protocol, which WebKit does not offer). V01 `good-material`'s outlined
    field, with a label and a hint shown at rest
    (`floatingLabelBehavior: always`): at rest its input has
    `aria-label="Email"` and no `placeholder` attribute; given DOM focus,
    `aria-label="Email\nRequired"` and `placeholder="Required"`, and
    Chromium's name is "Email Required", from the label and the
    placeholder. A `CupertinoTextField` with a placeholder (V01
    `good-cupertino` and `bad-cupertino-placeholder`) has
    `aria-label="Email\nRequired"` at rest, the placeholder joined to the
    name, and gains `placeholder="Required"` with focus. A Material field
    with no hint (`bad-faint-edge`) does not change.
  - What VoiceOver said (V01's first web recording,
    `docs/evidence/probes/v01/voiceover-web-round1-fail.md.txt` and
    `.log.txt`), its cursor giving the field DOM focus: "Email Required
    Required edit text" for the Material field in Chromium and in WebKit,
    and for the Cupertino fields "Email Required Required edit text" or,
    read before the focus, "Email Required edit text", varying within one
    walk. In V01's second recording (`docs/evidence/V01/voiceover-web.md`,
    recorded 2026-11-28) the Material field read "Email edit text" in
    Chromium, before its focus, and "Email Required Required edit text" in
    WebKit; the Cupertino fields "Email Required Required edit text" in
    both, and once in Chromium "Email Required edit text" first, then the
    other form at the same position. TalkBack and VoiceOver on iOS did not
    speak the Material field's hint (V01's transcripts).
  - The earlier sighting: F02's web transcript reads a field's hint in its
    name ("Username 4 to 10 characters, no spaces. edit text").
  - Effect: a screen-reader user hears the hint as part of the field's
    name, twice, once the field has focus. Not judged as a failure here.
- Upstream issue: not searched yet (D25).

## FL-160

**On Android, turning suggestions off on an email field replaces the email keyboard with one that has no "@".**

- Status: Confirmed, Flutter 3.47.5, Android 17 emulator, Gboard. Found
  in the F03 probe (`docs/evidence/probes/f03`, fixture 09) and asserted
  by `F03KeyboardTypesTest.fieldsAskForTheirKeyboardAndPurpose` on
  `/t/F03/bad-email-no-suggestions`, written to fail when the email
  variation is kept. Engine source read:
  `inputTypeFromTextInputType` in `TextInputPlugin.java`.
- What happens: `TextField(keyboardType: TextInputType.emailAddress,
  enableSuggestions: false)` asks the input method for input type
  `0x800b1`. The engine starts from the email variation (`0x20`) and, for
  `enableSuggestions: false`, adds `TYPE_TEXT_FLAG_NO_SUGGESTIONS` and
  `TYPE_TEXT_VARIATION_VISIBLE_PASSWORD` (`0x90`) with a bitwise or. A
  variation is a number, not a set of flags: `0x20 | 0x90` is `0xb0`,
  `TYPE_TEXT_VARIATION_FILTER`. Gboard then shows its general keyboard,
  with "," where the email keyboard has "@" (the keys are read from the
  keyboard's window in the same test; the probe's screenshots, not kept,
  show the same). The same field with suggestions on asks for `0x21` and
  gets the "@" key.
- Read in the source, not measured: the same or applies to the other text
  variations. A URL field with suggestions off becomes a visible password
  field (`0x10 | 0x90` is `0x90`), and a name field gets `0xf0`, which is
  no defined variation. An obscured field is not affected, because the
  suggestions branch is not taken for it.
- iOS and the web keep the email keyboard: iOS shows "@" (the F03 iOS
  test), and the web's `inputmode="email"` is unchanged.
- Effect: a person typing an address has to switch to the symbols page
  for "@". That is extra work, and real work for someone who types slowly
  or with a switch; it fails no WCAG criterion as written. What else the
  filter variation changes in Gboard was not looked at.
- Workaround: leave `enableSuggestions` on for an email field and turn
  off only `autocorrect`, which on its own does not touch the variation
  (`good-contact`'s email field, input type `0x21`).
- How to read this entry: Flutter has not made `enableSuggestions` keep a
  field's keyboard variation yet. Re-check when the pinned version
  changes.
- Upstream issue: not searched yet (D25).

## FL-161

**On the web autofill hints do not reach `autocomplete`, except on an obscured field once it is focused.**

- Status: Confirmed, Flutter 3.47.5, web (Chromium and WebKit builds of
  Playwright, desktop, and with a phone's user agent and platform).
  Found in the F03 probe (`docs/evidence/probes/f03`, `web.txt` and
  `web2.txt`) and asserted on every F03 field by
  `web_tests/f03_keyboard_types.spec.js`, written to fail when a hint
  arrives. Engine source read: `semantics/text_field.dart` and
  `text_editing/text_editing.dart`.
- What happens: a field's `<input>` is created with `autocomplete="off"`.
  When editing starts, the text editing code writes the field's first
  autofill hint as `autocomplete`, `name`, and `id` (`AutofillInfo.
  applyToDomElement`). The semantics code then sets `autocomplete="off"`
  again on every update of the field's node (`_updateInputType`), which
  happens straight away and at every key. Measured: a field with
  `AutofillHints.name`, `telephoneNumber`, `username`, or `url` has
  `autocomplete="off"` before, while, and after it is edited, and
  `name="name"` (or `tel`, `username`, `url`) from the first edit on.
  Two exceptions, both from the same function:
  - a field with `keyboardType: TextInputType.emailAddress` has
    `autocomplete="email"` and `inputmode="email"` at all times, whatever
    its hints, set by the semantics code from the field's input type;
  - an obscured field is given `type="password"` and its `autocomplete`
    is left alone, so it has "off" until it is first focused and then its
    hint, such as `current-password` or `new-password`.
  A multi-line field gets "on" once focused.
- Effect: on the web the purpose of a name, a phone number, a username,
  or any other field that is not an email address or a password cannot be
  programmatically determined, so it fails 1.3.5 Identify Input Purpose
  however the app is written. A browser can still guess from the `name`
  attribute; a guess is not what 1.3.5 or H98 ask for. Before a password
  field has been focused, nothing says it is one either.
- Workaround: none in the SDK. For an email field, the email keyboard
  type is what gives it `autocomplete="email"`; an email field without it
  loses its purpose (`/t/F03/bad-default-keyboard`). A native `<input>`
  through `HtmlElementView` is no workaround: Tab does not reach it in
  order ([FL-070](#fl-070), probed with a plain text field).
- How to read this entry: Flutter has not yet kept a field's autofill
  hint on the web. Re-check when the pinned version changes.
- F04 (`docs/evidence/probes/f04/web.txt`, asserted on every F04 field by
  `web_tests/f04_autofill_input_purpose.spec.js`) measured the same for
  every other hint it tried, in Chromium and WebKit: `fullStreetAddress`,
  `postalCode`, `countryName`, `streetAddressLine1`,
  `streetAddressLine2`, `streetAddressLevel2`, `givenName`, `familyName`,
  `oneTimeCode`, `birthday`, and the HTML tokens
  `address-level1` and `address-level2` given as hints, each
  `autocomplete="off"` before, while, after typing, and after focus has
  left, with its token as `name` and `id` from the first edit on. Inside
  an `AutofillGroup` or outside one makes no difference (FL-600 for what
  the group does not give the page). A field with `autofillHints: null`
  or an empty list gets no `name` either. Since the token is also written
  as `id`, two fields with the same hint have the same `id` once both
  have been edited (`name` on two fields, `given-name` on a Material and a
  Cupertino field, `new-password` on two password fields). A hint the
  engine does not translate is written as it is: `addressCity`,
  `addressState`, and `newUsername`, documented as having no web value,
  give `name="addressCity"` and so on,
  which a browser does not take as a token (a plain `<input>` with
  `autocomplete="addressCity"` reads back ""). The `autofillHints`
  documentation's way round that, a different hint string per platform,
  works for `name` (F04's `good-address` gives the web `address-level2`),
  but does not reach `autocomplete` either.
- Upstream issue: not searched yet (D25).

## FL-162

**On the web the number and decimal keyboard types leave nothing in the page, so a phone's browser shows its general keyboard.**

- Status: Confirmed, Flutter 3.47.5, web, Playwright's Chromium with an
  Android phone's user agent and platform. Found in the F03 probe
  (`docs/evidence/probes/f03/web2.txt`) and asserted by
  `web_tests/f03_keyboard_types.spec.js` ("as on an Android phone"),
  written to fail when `inputmode="numeric"` or `"decimal"` arrives.
  Engine source read: `semantics/text_field.dart` and
  `text_editing/input_type.dart`.
- What happens: on a phone the text editing code can write `inputmode`
  for a number (`numeric`), decimal (`decimal`), or phone (`tel`) field,
  and `enterkeyhint` for its action; on a desktop browser it writes
  neither. But the semantics code removes `inputmode` on every update of
  the field's node and puts back only what it knows: `inputmode="email"`
  for an email field, `type="tel"` for a phone field, `type="url"` for a
  URL field, `type="search"` for a search field. Measured with a phone's
  user agent and platform: a number and a decimal field have no
  `inputmode` and `type="text"`; email, phone, and URL fields have their
  attributes; and every field has the `enterkeyhint` of its action
  (`next`, `done`, `enter` for a multi-line field), which the semantics
  code does not touch.
- Effect: in a phone's browser an amount or a count field gets the
  general keyboard, and the digits are on its second page. A name field
  that asks for the number keyboard (`bad-number-for-name`) is not
  harmed on the web, for the same reason.
- Not measured: a real phone. Playwright's emulation is what was run;
  Flutter decides that it is on a phone from `navigator.platform` and the
  user agent, and both were set as a phone's.
- Workaround: none in the SDK. A phone field keeps `type="tel"`, which
  MDN describes as bringing up a telephone keypad on its own; that was
  not seen on a phone here.
- How to read this entry: Flutter has not yet kept `inputmode` for the
  number keyboard types on the web. Re-check when the pinned version
  changes.
- Upstream issue: not searched yet (D25).

## FL-163

**On iOS the number, decimal, and phone pads have no return key, and a tap outside the field does not end editing.**

- Status: Confirmed, Flutter 3.47.5, iOS 27.0 simulator. Asserted by
  `F03KeyboardTypesUITests.testEveryFieldGetsItsKeyboard` (no return key
  on the pads of `good-contact`'s phone field, `good-amount`, and
  `bad-number-for-name`) and `testAPhonePadCannotBePutAwayFromTheScreen`
  (the keyboard is still up after a tap on the "Example" heading), both
  written to fail when that changes. Framework source read:
  `_EditableTextTapOutsideAction` in `widgets/editable_text.dart`, which
  ends editing on a touch outside the field only on the web, and
  `FlutterTextInputPlugin.mm`, which sets no input accessory view.
- What happens: iOS's number pad, decimal pad, and phone pad have no
  return key, so a field's `textInputAction` (`done`, `next`) has no key
  there. Native apps put a bar with "Done" above such a pad; Flutter's
  text input plugin adds none and has no API for one. A tap elsewhere on
  the screen leaves the field focused and the keyboard up.
- Effect: once a number or phone field has focus, the keyboard covers
  the lower half of the screen until something in the app takes focus
  away. A person cannot put it away to see or reach what it covers, and
  "next" never moves on from such a field. The Android pads have a Done
  or Next key (the F03 Android test).
- Workaround, not built here: end editing on a tap outside the field,
  `TextField(onTapOutside: (_) => FocusManager.instance.primaryFocus?.unfocus())`,
  or put a button that does so beside the field. Neither has been tested
  with VoiceOver.
- How to read this entry: Flutter has not added a way to give an iOS pad
  a Done key yet. Re-check when the pinned version changes.
- Upstream issue: not searched yet (D25).

## FL-180

**A text field in error has no error state on Android: TalkBack does not say "error", and reads a filled field without its error.**

- Status: Confirmed, Flutter 3.47.5, Android 17 emulator, TalkBack 17.0.
  Asserted by `F06ErrorIdentificationTest` (`node.error` empty and
  `isContentInvalid` false on every field in error) and by
  `f06-good-form-email-filled` in `docs/evidence/F06/talkback-android.md`
  ("Editing. / abc / Edit box", with no label and no error), written to
  fail when the error starts to be spoken. Engine source read:
  `AccessibilityBridge.java` calls neither `setError` nor
  `setContentInvalid` for a Flutter node; only `AccessibilityViewEmbedder`
  copies them, for platform views. No F06 transcript or probe has TalkBack
  saying "error" for a Flutter field.
- What happens: a `TextFormField` in error has its message in the field's
  semantics hint (`InputDecorator` puts `errorText` there), and Android
  joins it to the label in the hint text: "Email, Enter an email address
  …". While the field is empty TalkBack reads that
  (`f06-good-form-email`: "Email, / / Enter an email address … / Edit
  box"). Once the field has a value it reads the value alone, as it does
  for the label ([FL-015](#fl-015)). The error is also a node of its own
  after the field in the tree, and a live region (Android tree tests);
  TalkBack announced it when it appeared in every recorded case where it
  stayed a node of its own ([FL-181](#fl-181) lists them). Whether a swipe goes from
  the field straight to it was not tested: the emulator walk forces focus.
- Compared with a native control: an `android.widget.EditText` with
  `setError(…)` on the same emulator has its node's error set and is
  content-invalid. TalkBack announced "Error: Enter an email address." and
  "Error: Enter a phone number using digits only." when they were set, and
  read the filled field "Error: Enter a phone number using digits only..
  abc. Edit box" (probe, `android-talkback-native.md` and
  `android-tree-native.txt`).
- `SemanticsProperties.validationResult`, which `FormField` sets, is read
  only by the web engine, where it becomes `aria-invalid` (source read:
  `lib/web_ui`, `updateAriaInvalid`; nothing in the Android or iOS engine
  reads it). On iOS VoiceOver read the hint with the value in the probe
  ("p02 Phone abc Text field Enter a phone number using digits only.",
  `ios.txt`), so the reading on the field is not lost there; whether a
  native iOS field has an invalid state to compare with was not checked.
- Effect: a TalkBack user who comes back to a field they filled in wrongly
  hears their value and nothing else: not that the field is in error, nor
  what the error is, unless they move on to the message.
- Workaround: none in the SDK. Keep the error text as its own node right
  after the field, which `TextFormField` does unless it is merged
  ([FL-183](#fl-183)).
- How to read this entry: Flutter has not added an error state for
  Android yet. Re-check when the pinned version changes.
- Upstream issue: not searched yet (D25).

## FL-181

**On iOS and the web an error is announced only when a `Form` validates on send or as the user types; `onUnfocus`, a field validated on its own, and a hand-set `errorText` are silent there.**

- In short: `validate()`, `validateGranularly()`, and the `Form`'s
  `always`, `onUserInteraction`, and `onUserInteractionIfError` modes
  announce the first error; the `Form`'s `onUnfocus` mode,
  `FormFieldState.validate()`, a field's own `autovalidateMode`, and an
  `errorText` set by hand do not.

- Status: Confirmed, Flutter 3.47.5. Each statement below says whether it
  is asserted by a widget test, measured on a device, or read in the
  source only.
- Read in the framework source, `widgets/form.dart`:
  - `FormState._validate` validates every registered field and, where
    `MediaQuery.supportsAnnounceOf` is true, sends the first error with
    `SemanticsService.sendAnnouncement`, assertive, a second later on
    iOS. It is the only code in `form.dart` that announces.
  - It is called by `validate()` and `validateGranularly()`, and by
    `FormState.build` for the `Form`'s `always`, `onUserInteraction`
    (once a field has been changed), and `onUserInteractionIfError` (once
    a field has been changed and one has an error) modes. A field's change
    rebuilds the `Form` (`_fieldDidChange`, `_forceRebuild`).
  - `FormState.build` does nothing for `onUnfocus` or `disabled`. With the
    `Form`'s mode `onUnfocus` (or the field's own), each field wraps
    itself in a `Focus` whose loss calls the field's own `_validate()`,
    which sets the error and announces nothing. `FormFieldState.validate()`
    and a field's own `autovalidateMode` likewise validate that field only.
  - `material/input_decorator.dart`, `_buildError`, makes the error text
    `Semantics(liveRegion: !MediaQuery.supportsAnnounceOf(context))`.
- Asserted by the F06 widget tests (group "FL-181: who announces",
  announcements supported, each recording followed by the recorder's own
  liveness check). What each showed:
  - `onUserInteraction` on the `Form`: one announcement when typing made
    the field invalid, one more at the next change that left it invalid,
    none once it was right; on the Android path and on the iOS path,
    which waits a second.
  - `always` on the `Form`: the error was shown from the first frame and
    not announced then (the `Form` validates in its build, before its
    fields have registered); each change after that announced it.
  - `onUserInteractionIfError` on the `Form`: typing an invalid value
    showed and announced nothing, because no field had an error yet;
    `validate()` then announced it twice; the next change that kept it
    announced it once.
  - `validate()` on a `Form` whose mode is `always` or
    `onUserInteraction` announced the error twice: once from `validate()`
    and once from the rebuild it causes. With the mode `disabled` (F06
    `good-form`) it announced once.
  - `onUnfocus` on the `Form`: the error appeared when the field lost
    focus, and nothing was announced.
  - `validateGranularly()`: the first of two errors, once.
  - A `TextFormField` with its own `onUserInteraction` and no `Form`, the
    same field inside a `Form` whose mode is disabled, and
    `FormFieldState.validate()` on one field: the error shown, nothing
    announced.
  - `errorText` set with `setState` (`bad-not-announced`): nothing
    announced where announcements are supported; the error text a live
    region where they are not.
- Measured on devices, F06 probe (`docs/evidence/probes/f06`) and F06
  transcripts:
  - p03, `errorText` set with `setState`, no `Form`, the field wrapped in
    `TestId` (so merged, [FL-183](#fl-183)), field empty: silent with
    VoiceOver on iOS (`ios.txt`: nothing after the double tap) and on the
    web (`voiceover-web.md`: "(nothing)"). TalkBack announced the merged
    field with its error: "p03 Email Enter an email address …, / / Enter
    an email address …" (`android-talkback.md`, `f06-p03-after-submit`).
  - p12, a `TextFormField` with its own `onUserInteraction`, no `Form`,
    wrapped in `TestId`, made invalid by a button that adds "x": silent
    on iOS and on the web. TalkBack said "x / Edit box" when the error
    appeared and "x / Edit box …" when focus was put on the field
    (`f06-p12-after-submit`, `f06-p12-stop-0`): the error was not spoken
    on Android either. See below.
  - `bad-not-announced` (the same as p03 without the merge): silent on
    iOS and the web (`voiceover-ios.md`, `voiceover-web.md`); TalkBack
    announced "Enter an email address with an @, like name@example.com."
    (`talkback-android.md`, `f06-bad-not-announced-sent`).
  - `Form.validate()`, mode disabled: announced on all three (probe p04
    to p07 on all three, q01 to q03 on Android; the F06 transcripts for
    `good-form` and `good-cupertino`).
  - Not run on a device: the `Form`'s `always`, `onUserInteraction`,
    `onUserInteractionIfError`, and `onUnfocus` modes,
    `validateGranularly()`, and field-level autovalidation of a field that
    is not merged.
- On iOS a corrected error can still be announced after the form goes
  through. Read in the source: `_validate` takes the first error's text,
  then, on iOS only, waits `_kIOSAnnouncementDelayDuration` (one second)
  in an unawaited `Future` and sends that text without validating again or
  checking that the error is still there; nothing can cancel it. Asserted
  by the F06 widget tests on the iOS path: `validate()` failed, the field
  was put right and `validate()` passed 300 ms later, and the recorder
  had nothing when the form went through and then the old error, a second
  after the first send. With the second send 1.5 s after the first, the
  error came once, before it, and nothing after. On the other platforms'
  path the error is sent at once, so nothing comes after a quick success.
  What a user would hear in F06, where a form that goes through is
  announced by a live count: "Forms sent: 1", then "Enter an email address
  …" for a field that is no longer in error. It needs a send that fails
  and a send that goes through less than a second apart. Not measured on a
  device: the F06 walks put the fields right several seconds after the
  failed send. No workaround in the app: the queued announcement has no
  handle. It is recorded here and not as an entry of its own because it
  is the same code as the rest of this entry.
- What happens on Android: Flutter reports that announcements are not
  supported there ([FL-018](#fl-018)), so `Form` sends nothing. A
  Material field's error text is a live region (source; Android tree
  tests). TalkBack announced it in every configuration recorded where the
  error text was its own node: `Form.validate()` (q01 to q03,
  `good-form`, `good-cupertino`, with both errors read, in no fixed
  order) and `setState` (`bad-not-announced`). Where the field was
  merged, its error was part of the field: TalkBack announced it with an
  empty field (p03, p04, `bad-merged-error`), but in p12, where the field
  held "x", it said only the value. That fits [FL-183](#fl-183) (the
  merged field is the live region) and [FL-180](#fl-180) (a field with a
  value is read as its value); the cause was not established. With two
  merged fields in error at once (p05) TalkBack spoke only the second.
- Effect: the same code announces an error on one platform and not on the
  others. An error shown by `onUnfocus`, a field's own validation, or a
  hand-set `errorText`, while the user is elsewhere on the screen, is a
  status message that iOS and the web do not present (4.1.3). The
  `Form`'s `always`, `onUserInteraction`, and `onUserInteractionIfError`
  modes announce the first error again at every change that leaves it in
  error, which while typing is an announcement per keystroke, and
  `validate()` on such a `Form` announces it twice (widget tests). How
  screen readers handle either was not measured.
- Workaround: validate with the `Form` on send, with its mode left
  `disabled`: `validate()` or `validateGranularly()` (F06 `good-form`).
  Such a form already announces; do not add a second announcement to it.
  With `onUnfocus`, with a field's own validation, or for an error set by
  hand, nothing announces on iOS and the web: announce it with
  `SemanticsService.sendAnnouncement` where `supportsAnnounceOf` is true,
  as `Form` does (I12's `good-announce` shows the pattern). None of these
  workarounds was run on a device except `validate()`.
- Upstream issue: not searched yet (D25).

## FL-182

**`CupertinoTextFormFieldRow`'s error is not a live region, so on Android nothing announces it.**

- Status: Confirmed, Flutter 3.47.5. Asserted by the F06 widget test
  "FL-182" (no node is a live region after `validate()`). Framework source
  read: `cupertino/form_row.dart` shows `error` as plain text, and `Form`
  sends nothing on Android ([FL-181](#fl-181)). Seen once on a device, in
  the F06 probe on Android 17 with TalkBack 17.0: fixture p09, the row
  wrapped in `TestId`, nothing was said after `validate()`
  (`android-talkback.md`, `f06-p09-after-submit`). An unmerged row was
  not run on a device.
- What happens: on iOS and the web `Form.validate()` announced the first
  error (p09, `ios.txt` and `voiceover-web.md`); on Android nothing
  announces it. The row's field also has no label of its own
  ([FL-016](#fl-016)); merged with its row, it takes the prefix, the
  placeholder, and the error as its name (p09: hint text "p09 Email\n
  name@example.com\nEnter an email address …" on Android, name "p09 Email
  name@example.com Enter an email address …" on the web).
- Workaround: build the row from `FormField` and `CupertinoFormRow` and
  give each part what `InputDecorator` gives a Material field: the label
  and the error as the field's label and hint, its validation result, and
  the error text in a live region where `supportsAnnounceOf` is false. F06
  `good-cupertino` does this, and TalkBack announced its errors
  (`f06-good-cupertino-sent`).
- Upstream issue: not searched yet (D25).

## FL-183

**`MergeSemantics` around a field takes in its error: the error joins the field's name as well as its hint, and on Android the field becomes a live region.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Asserted by the F06
  widget, web, Android, and iOS tests of `bad-merged-error`.
- What happens: the error text under a Material field is a node of its
  own (`Semantics(container: true)`), but `MergeSemantics` merges
  containers too. The field's label becomes "Email" and the error on two
  lines (widget test, XCUITest, the web's accessible name), and the error
  is its hint as well. What was heard:
  - Web, VoiceOver in Chromium: the error twice, "Email Enter an email
    address … Enter an email address … invalid data edit text"
    (`voiceover-web.md`).
  - Android: the hint text holds it twice ("Email\nEnter …, Enter …",
    tree test), and after Send TalkBack read "Email Enter an email address
    …, / / Enter an email address …" (`f06-bad-merged-error-sent`). The
    field itself is a live region (tree test).
  - iOS: VoiceOver began "Email Enter an email address with an @, like
    name@example.com. T" (`voiceover-ios.md`); the test API's 64
    characters end there, so whether it read the error a second time, as
    the hint, was not seen.
- On Android a merged field with a value: in probe p12 (a field in
  `TestId` with its own `onUserInteraction`, holding "x") TalkBack said
  only "x / Edit box" when the error appeared, and the error was not
  spoken ([FL-181](#fl-181)). Merged, the error has no node of its own to
  announce, and the field's live region and hint text are read as for any
  field with a value ([FL-180](#fl-180)); that is a reading of the
  results, not an established cause.
- Why it matters here: the project's `TestId`
  (`lib/catalog/test_id.dart`) is a `MergeSemantics`. The F06 fields carry
  their identifier with `Semantics(identifier:)` instead, which joins the
  text field's node without merging anything ([FL-043](#fl-043): a
  `TextField` is not a container).
- Workaround: do not merge a field with its decoration. Put an identifier
  on it with `Semantics(identifier:)`.
- Upstream issue: not searched yet (D25). Merging is by design.

## FL-184

**Keyboard focus moved to a field does not move VoiceOver's cursor on iOS.**

- Status: Observed, Flutter 3.47.5, iOS 27.0 simulator, in the F06 probe
  (fixtures p06 and p07, `docs/evidence/probes/f06/ios.txt`). No test in
  the repository reproduces it: no example moves focus that way alone. The
  F06 VoiceOver test on iOS asserts that the workaround below works.
- What happens: after `FocusNode.requestFocus()` on the first field in
  error (p06), the keyboard was up, and VoiceOver's cursor was still on
  the button that sent the form: one move forward read a key ("I
  Button") and one back read "p06 Submit Button". On Android TalkBack's
  focus moved to the field (probe p06 node dump; asserted by the F06
  TalkBack walk). On the web the field's `<input>` got DOM focus, and
  VoiceOver read it ("Name Enter your name. invalid data edit text",
  `voiceover-web.md`).
- Workaround: send a `FocusSemanticEvent` to the field as well. On iOS it
  moved VoiceOver to the field (probe p07, a field in `TestId`: "p07 Name
  Enter your name. Text field Enter your name. Double tap"; the F06
  VoiceOver test: the cursor on "Name Text field …" after Send). It is
  documented for Android and iOS only, and on the web the engine ignores
  it (source read: `AccessibilityAnnouncements.handleMessage` acts only on
  a message with text; probe p07 on the web: DOM focus stayed on the
  button). F06 `good-form` and `good-cupertino` do both.
- C11 (2026-12-09) saw the same for popovers drawn in the overlay. In the
  C11 probe on the iOS 27.0 simulator (`docs/evidence/probes/c11/ios.txt`),
  VoiceOver stayed on the button after a double tap in every fixture that
  is not a route (`MenuAnchor`, `RawMenuAnchor`, `CupertinoMenuAnchor`,
  `OverlayPortal`), though keyboard focus was on the popover's button in
  all but two of them; a `PopupMenuButton` and `showDialog`, which are
  routes, moved it in. C14's probe found the same for menus. TalkBack
  followed keyboard focus in (C11 probe p02). The workaround above, sent
  one frame after the popover opens to its heading, and to the button one
  frame after it closes, is used by C11 `good-material` and
  `good-widgets` and asserted by C11's VoiceOver test on iOS.
- The same with a menu (C14, 2026-12-09): `autofocus` on the first item
  of a `MenuAnchor` or a `CupertinoMenuAnchor` moves keyboard focus into
  the menu, and VoiceOver stays on the button. Logged as
  [FL-783](#fl-783), with TalkBack's part, and Confirmed there by C14's
  VoiceOver test on iOS.
- Upstream issue: not searched yet (D25).

<!-- FL-200 to FL-299: Wave 2, links and simple components. Entries in this range go below, in id order. -->

## FL-200

**Flutter has no pressed state: a toggle button can only be a switch, a checkbox, or a button that is selected.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the C02
  probe (`docs/evidence/probes/c02`) and asserted by the C02 tests: the
  web spec requires that no good example has `aria-pressed`, and every
  layer asserts the switch or checkbox role of the good examples, each
  written to fail when that changes. Engine source read at the pinned
  revision: the web engine's `semantics/` folder, the Android
  `BaseRoleConfigurator.java`, and the iOS `SemanticsObject.mm` and
  `accessibility_bridge.mm`.
- What is missing: the toggle button's own state. HTML and APG have
  `aria-pressed` on a button; Android has `android.widget.ToggleButton`;
  iOS has had the toggle button trait since iOS 17
  (`UIAccessibilityTraitToggleButton`, "used when the element should be
  treated as a toggle", in UIKit's `UIAccessibilityConstants.h`).
  `SemanticsProperties` has no pressed state and `SemanticsRole` has no
  toggle button, and none of the engines writes one: `aria-pressed` does
  not appear in the web engine's semantics source, the Android engine's
  only checkable classes are `CheckBox`, `RadioButton`, and `Switch`, and
  the iOS engine sets no toggle button trait.
- What a toggle button can be given instead, and what each platform makes
  of it (probe, fixtures t01 to t21):
  - `selected` (`IconButton(isSelected:)`, a multi-select
    `SegmentedButton`, `Semantics(button: true, selected:)`): a button
    that is selected or not. On the web `role="button"` with
    `aria-current`; on Android a `Button` with `isSelected`; on iOS a
    button with the selected trait. Nothing is said for it while it is
    off ([FL-201](#fl-201)).
  - `checked` (`ToggleButtons`, `Semantics(checked:)`): a checkbox on
    the web (`aria-checked`) and Android (`CheckBox`), and a switch on iOS
    ([FL-035](#fl-035)). TalkBack says no state while it is off
    ([FL-045](#fl-045)).
  - `toggled` (`Semantics(toggled:)`): a switch on every platform,
    `role="switch"` with `aria-checked`, `android.widget.Switch`, and a
    switch on iOS. The state is said in both states: "off. Bold. Switch"
    and "checked. on. Bold. Switch" ([FL-100](#fl-100)) by TalkBack,
    "Bold Switch button off" by VoiceOver on iOS.
  A node with `button: true` and a toggled or checked state is the switch
  or the checkbox on Android and the web; the button flag is not shown
  (on iOS it adds the button trait, which a switch has anyway).
- Compared with native controls (the second native probe, files
  `…native2…` in `docs/evidence/probes/c02`; the first version of the
  fixtures removed the state on both platforms and its readings are not
  used, see the probe README):
  - Android: an `android.widget.ToggleButton` with Android's own
    `textOn` and `textOff` (the fixture sets only `contentDescription`,
    for the name, and `isChecked`) is a checkable `ToggleButton` whose
    state description is "OFF" or "ON" (`android_native2_nodes.txt`).
    TalkBack 17 reads it "OFF. n01 Bold. Switch", and "ON. n01 Bold.
    Switch" after a click (`talkback-native2.md.txt`). Flutter's `toggled`
    is read "off. Bold. Switch" and "checked. on. Bold. Switch": the same
    role and the same state words, with the extra "checked" of
    [FL-100](#fl-100). A `Button` with `isSelected` is read "selected.
    n03 Bold. Button", the same as Flutter's `selected`.
  - iOS: a UIKit button with the toggle button trait added to UIKit's own
    traits is a switch to XCUITest, and VoiceOver reads it "n01 Bold
    Switch button" while it is not selected and "selected n01 Bold Switch
    button" once a tap has selected it (`ios_native2.txt`). Flutter's
    `toggled` is read "Bold Switch button off" and "… on": the same role,
    with the state in other words ("off" and "on", where UIKit says
    nothing and "selected"). A plain button that is selected is read
    "selected n04 Bold Button", the same as Flutter's `selected`; UIKit's
    `changesSelectionAsPrimaryAction` button is read "n03 Bold Button",
    then "selected n03 Bold Button", with no toggle trait.
  - Web: VoiceOver on macOS reads a plain HTML `button` with
    `aria-pressed="false"` "Bold toggle button" and one with
    `aria-pressed="true"` "Italic selected toggle button", in Chromium and
    WebKit (`control-html` in `docs/evidence/C02/voiceover-web.md`). No
    Flutter node can be read that way.
  So the nearest native toggle buttons are read as switches by TalkBack
  and by VoiceOver on iOS, as Flutter's `toggled` is; on Android with the
  same state words, on iOS with different ones. Only the web has a
  toggle button role that Flutter cannot reach.
- What the user gets: the role heard is "switch" or "checkbox", not
  "toggle button". With `toggled` the state is said in both states on
  every platform, which is what 4.1.2 asks for. This is not counted as a
  WCAG failure here: 4.1.2 asks for a role that can be determined and for
  the state, and does not name the toggle button role.
- Workaround, in the SDK: give a toggle button `toggled` (with
  `enabled: true` on a node that has no enabled state of its own,
  [FL-033](#fl-033)), and on a Material button merge it with the
  button's node ([FL-040](#fl-040)). C02 `good-icon-button`,
  `good-cupertino`, and `good-custom`.
- How to read this entry: Flutter has not added a pressed state yet.
  Re-check when the pinned version changes.
- Upstream issue: not searched yet (D25).

## FL-201

**`IconButton(isSelected:)` and a multi-select `SegmentedButton` say nothing while they are off, and on the web their state is `aria-current`.**

- Status: Confirmed, Flutter 3.47.5, all platforms (a 4.1.2 failure on the
  web only). Found in the C02
  probe (fixtures t01 to t03, t06); asserted by the C02 widget, web,
  Android, and iOS tests (`bad-selected-only`) and heard in the C02
  transcripts. Source read: `IconButton` wraps its icon in
  `Semantics(selected: isSelected)` (`material/icon_button.dart`), and a
  `SegmentedButton` segment is `Semantics(selected:)`, in a mutually
  exclusive group only when one choice at a time is allowed
  (`material/segmented_button.dart`); the web engine writes `selected` on
  any role but row and tab as `aria-current` (`Selectable` in
  `semantics/checkable.dart`).
- What happens: these are the Material widgets for a button that stays
  pressed, and they expose the pressed state as `selected`. Selected is
  said only when it is true:
  - Android: a `Button`, `isSelected` true or false. TalkBack says
    "Bold. Button" while it is off and "selected. Bold. Button" while it
    is on.
  - iOS: a button with the selected trait or not. VoiceOver says "Bold
    Button" and "selected Bold Button".
  - Web: `role="button"` with `aria-current="false"` or `"true"`.
    VoiceOver says "Bold button" and "Bold current item button", in
    Chromium and WebKit, the same as for a plain HTML button with
    `aria-current="true"` ("Underline current item button", `control-html`
    in the same transcript), and not what it says for `aria-pressed`
    ("selected toggle button").
- What the user gets: while the button is off, the same as for a button
  that does nothing more than act, so nothing says that it is a toggle,
  that it can be pressed in, or that it is out. On the web "current item"
  is the wording for the current page or step in a set, not for a pressed
  button.
- WCAG 4.1.2, by platform:
  - Web: fails. The state is written as `aria-current`, a different state
    from pressed (and from selected), so the state the user sets is not
    exposed as itself.
  - Android and iOS: no failure as written. The selected state can be
    programmatically determined in both states: on Android the node is a
    `Button` with `selected="false"` or `"true"`
    (`docs/evidence/probes/c02/android_before.xml`, `android_after.xml`);
    on iOS XCUITest reports `isSelected` false or true (`ios.txt`), the
    engine setting the selected trait only while it is true, which is how
    UIKit represents a button that is not selected. A native button that
    is selected or not reads the same on both: "selected. n03 Bold.
    Button" and "n04 Bold. Button" by TalkBack, "selected n04 Bold
    Button" and "n03 Bold Button" by VoiceOver (`android_native2_nodes.txt`,
    `talkback-native2.md.txt`, `ios_native2.txt` in the C02 probe folder;
    these are plain buttons, which the first native fixtures did not set
    up differently, and read the same there). The weakness is the one
    above: while off, nothing says the control is a toggle. The nearest
    native toggle buttons do say it, by their role (FL-200).
- A one-choice `SegmentedButton` is the same, in a mutually exclusive
  group that changes nothing, and so are the Cupertino segmented controls:
  F17 records that as [FL-680](#fl-680), since there the model asked for is
  a radio group, not a toggle button.
- `ToggleButtons` is not affected: it sets `checked` (FL-200). A
  `FilterChip` sets `selected` on Android and iOS and `checked` on the
  web (`material/chip.dart`, whose comment gives the reason; probe,
  fixture t15); chips are not covered by C02.
- Workaround: give the button `toggled`, merged with its node, and leave
  `isSelected` out, drawing the pressed look with `style` (C02
  `good-icon-button`). With `isSelected` kept beside `toggled`, TalkBack
  said the state three ways when it was on, "selected. checked. on. Bold.
  Switch" (`talkback-first-run.md.txt` in the C02 probe folder).
- Also in F16 (Flutter 3.47.5): the chosen day of Material's calendar is
  `Semantics(selected: true)`, and on the web `aria-current="true"`, every
  other day `aria-current="false"`, with no `aria-selected`
  (`web_tests/f16_date_time_pickers.spec.js`); VoiceOver says "15, Friday,
  January 15, 2027 current item button" (`docs/evidence/F16/voiceover-web.md`).
  On Android TalkBack says "selected" and on iOS the day is selected.
- The same in F14 (2026-12-19), for `ListTile(selected:)`, the widget for
  an item chosen in a list (`bad-selected-tiles`): on the web each item is
  `role="button"` with `aria-current` true or false and no
  `aria-selected`, and VoiceOver says "Cheese current item button list
  Toppings, choose any 3 items" for a chosen item (F14's web test and
  `docs/evidence/F14/voiceover-web.md`). On Android and iOS it is selected
  or not ("selected. / Cheese / Button", "selected Cheese Button"), and an
  item that is not chosen says so only through a `Semantics` value, "Not
  selected", as the iOS source does for its own list (and see
  [FL-651](#fl-651) for clearing that value).
- On text, which I16 measured for the current page of a breadcrumb trail
  (`docs/evidence/probes/i16/web.txt`): `Semantics(selected: true)` round the
  text is `aria-current="true"` on the text (p03), on its list item when it
  is merged into that (p04), and on a button (p06). ARIA has the value
  `"page"` for this place, and no property of `Semantics` gives it: the
  engine writes only true and false. WCAG technique G65's first example and
  MDN's breadcrumb recipe set `aria-current="page"` on a current page that is
  plain text. The APG makes it optional there and G65's test does not ask for
  it, so I16's examples leave it out, and no requirement is unmet. TalkBack says "selected. / Watering cans" for the
  text (p03, p04), a word for a choice, not for a place
  (`docs/evidence/probes/i16/android-talkback.md`). VoiceOver on iOS says
  "selected Watering cans" (`ios.txt` there). What it says
  on the web was not recorded.
- Also in C07 (2026-12-24): the open tab of a `CupertinoTabBar`, which has
  no role, is `role="button"` with `aria-current`
  (`web_tests/c07_tabs.spec.js`). A `TabBar`'s tab has the tab role and
  `aria-selected`.
- Upstream issue: not searched yet (D25).

## FL-202

**A `CupertinoButton` resolves its `color` for light and dark mode, and not its `foregroundColor`, so dynamic text colour stays light in dark mode.**

- Status: Confirmed, Flutter 3.47.5; measured in widget tests only (the
  test harness, which reports the Android platform by default), not on a
  device. Found in C02.
- Read in the source (`cupertino/button.dart`, `build`): the background
  is `CupertinoDynamicColor.maybeResolve(widget.color, context)`; the
  foreground is `widget.foregroundColor` as given, used for the text
  style and copied into the icon theme
  (`IconTheme.of(context).copyWith(color: …)`). Whether the icon's colour
  is then resolved depends on the icon theme above the button:
  `IconTheme.of` calls the theme's `resolve`, which a
  `CupertinoIconThemeData` uses to resolve a dynamic colour and a plain
  `IconThemeData` does not (`cupertino/icon_theme_data.dart`,
  `widgets/icon_theme.dart`, `widgets/icon_theme_data.dart`).
- Measured (`docs/evidence/probes/c02/icon_foreground.txt`, from
  `icon_foreground_test.dart.txt`): a `CupertinoButton` with
  `color: CupertinoColors.label` and
  `foregroundColor: CupertinoColors.systemBackground`, both unresolved,
  with an icon and the text "Mute":
  - In dark mode, under a `MaterialApp`: fill white, text white (1.00:1),
    icon white (1.00:1); the icon theme at the icon is a plain
    `IconThemeData`.
  - In dark mode, under a `CupertinoApp`: fill white, text white (1.00:1),
    icon black (21:1); the icon theme is a `CupertinoIconThemeData`.
  - In light mode, under either: text and icon white on black, 21:1.
  So the text keeps the light colour in dark mode under both apps; the
  icon does under a `MaterialApp`, which C02's app is, and not under a
  `CupertinoApp`.
- Measured in C02 (`docs/evidence/probes/c02/contrast_on.txt`): the first
  fix of `good-cupertino`, with that unresolved `foregroundColor`, had
  "Mute" white on white in dark mode and failed the text contrast
  guideline.
- WCAG: 1.4.3 Contrast (Minimum) for the text, where a dynamic
  `foregroundColor` is passed unresolved: measured above. No verdict is
  given for the icon: whether 1.4.11 applies to it depends on whether it
  is needed to understand the control, which was not judged.
- Workaround: resolve the colour first,
  `foregroundColor: CupertinoDynamicColor.resolve(CupertinoColors.systemBackground, context)`
  (C02 `good-cupertino`: text and icon 21:1 on the fill, light and dark,
  in `icon_foreground.txt`; its L1 tests check text contrast with the
  button on, in light and dark).
- Upstream issue: not searched yet (D25).

## FL-220

**On Android TalkBack says no role for a Flutter link.**

- Status: Confirmed, Flutter 3.47.5: asserted by C03's TalkBack walk
  (`docs/evidence/C03/talkback-android.md`) and its Android tree test
  (class `android.view.View`, the address in a `URLSpan` on the content
  description). One native view was compared in the C03 probe only
  (`docs/evidence/probes/c03/`, fixtures p02 to p06 and p09, and the
  native screen `ProbeNativeActivity.kt.txt`). Engine source read:
  `shell/platform/android/io/flutter/view/AccessibilityBridge.java`
  (`shouldBeTreatedAsButton`; `getLabel` adds the URL as a `URLSpan` to the
  label, which becomes the content description).
- WCAG: 4.1.2 Name, Role, Value. Not settled by the criterion as written:
  Android's accessibility API has no link role for a node to declare,
  which the Android Compose reference repository also says, so there is no
  role here that a link could be missing.
- What happens: `Semantics(link: true, linkUrl:)` gives an
  `android.view.View` whose content description is the name with a
  `URLSpan` over it. TalkBack, with focus moved to it, says the name and
  "Double-tap to activate", and no role. Without `linkUrl` the node is an
  `android.widget.Button` and TalkBack says "Button" ([FL-032](#fl-032)).
  The address rides on the label: a link node with no label of its own has
  no `URLSpan` at all, whether a child has the name or nothing has (probe
  p07, p10, p11; C03 `bad-label-on-image` and `bad-image-no-name`, which
  TalkBack then reads as "Button").
- Native comparison (probe, Android 17 emulator, TalkBack's verbose log):
  a clickable native `View` whose content description has the `URLSpan`,
  Flutter's shape, is read the same, "n02 native link description /
  Double-tap to activate". The probe's two other native views are not
  compared: n01, a `TextView` with the link in its text and no click
  listener, was not read in the 6 seconds after focus moved to it, why
  was not found; n03 was laid out with no height below n02, which filled
  the screen (`android-tree-native.txt`), so what was read for it is not
  relied on. Whether TalkBack treats a link in a native view's text
  differently was not measured.
- Why it matters: a TalkBack user cannot tell a Flutter link from any other
  control with a name by its role.
- Workaround, in the SDK: say what the link does in the tap hint, as the
  Android Compose reference does with `onClickLabel`:
  `Semantics(onTapHint: 'open link')` makes TalkBack say "Double-tap to
  open link" in place of "Double-tap to activate" (C03's good examples).
  `onTapHint` is ignored on iOS (framework source: `SemanticsHintOverrides`)
  and not read by the web engine.
- Upstream issue: not searched yet (D25).

## FL-221

**Material and Cupertino have no link widget, and a link put round one of their buttons is a button as well.**

- Status: Confirmed, Flutter 3.47.5, for `CupertinoButton`: asserted by C03
  `bad-cupertino-button` in the widget, web, Android, and iOS tests and
  heard in its transcripts. Material's `TextButton` measured in the C03
  probe only (`docs/evidence/probes/c03/`, fixture p07; `CupertinoButton`
  is p08). Framework source read: `cupertino/button.dart` wraps its child
  in `Semantics(button: true)`, and no parameter turns that off.
- WCAG: 4.1.2 Name, Role, Value, by platform:
  - `CupertinoButton`: on iOS not settled, as VoiceOver says both "Button"
    and "Link" and the criterion does not say whether two roles identify
    the control; on Android not settled, as Android has no link role and
    a button is the stand-in the Android Compose reference uses; on the
    web none, a link only.
  - `TextButton` (probe only): on iOS a failure, as VoiceOver stops on the
    button alone, a role that does not identify a link, and the link round
    it has no name; on Android not settled, for the same reason as above;
    on the web not settled, as the link holds a button and what a screen
    reader says for it was not measured.
- What happens: Flutter has not added a link widget to Material or to
  Cupertino. The obvious way to make one, `Semantics(link: true, linkUrl:)`
  round a `TextButton` or a `CupertinoButton`, keeps the button:
  - `CupertinoButton` (p08, `bad-cupertino-button`): one node with the link
    and the button flags. iOS: XCUITest's type is button, and VoiceOver
    says "p08 cupertino Button Link". Android: class `Button`, with the
    address in a `URLSpan`; TalkBack says "Button". Web: one `<a href>`,
    whose role is link, so the web is not affected.
  - `TextButton` (p07): two nodes, a link with no name round a button.
    iOS: VoiceOver stops once, on the button, "p07 text Button". Android:
    a `View` with no name and no address round a `Button`; TalkBack says
    "Button". Web: an `<a href>` with a `role="button"` inside it; Tab
    reaches the button, and Enter runs the button and does not follow the
    `href`, while a click does both.
- Why it matters: the iOS reference repository's Links page says to remove
  the button trait from a link because VoiceOver otherwise says "Button,
  Link". In a `CupertinoButton` the trait cannot be removed. In a
  `TextButton` it can, by a documented parameter, which does not make it a
  link that works:
- `TextButton.isSemanticButton`, default true, read in
  `material/button_style_button.dart`: with null the node has no button
  flag. `CupertinoButton` has no such parameter. Measured in the I16 probe
  (`docs/evidence/probes/i16/`, p10 to p16) and on the SDK alone in I16's
  widget tests ("the SDK alone"). It is a measurement: no example is built
  so, since a role given to a button by hand is a custom solution.
  - Alone, on the web, it is `role="button"` all the same (p11): the engine
    gives that role to any node that can be tapped ([FL-006](#fl-006)).
  - With `MergeSemantics` and `Semantics(link: true, linkUrl:)` round it, it
    is one node, a link and no button in the framework's tree, and one
    `<a href>` on the web (p12). The web gives the same `<a href>` with the
    button flag kept (p15), so there the parameter changes nothing.
  - What opens then is wrong on the web, with the parameter or without
    ([FL-013](#fl-013)). So `isSemanticButton` does not replace C03's
    workaround below.
  - Android, TalkBack (`docs/evidence/probes/i16/android-talkback.md`): alone
    (p11), or merged with a link that has an address (p12), "Garden /
    Double-tap to activate", with no "Button": an `android.view.View`. With
    the button flag kept (p15), or a link with no address (p13,
    [FL-032](#fl-032)), "Garden / Button / Double-tap to activate".
  - iOS, VoiceOver (`docs/evidence/probes/i16/ios.txt`): alone (p11)
    "Garden", static text with no role; merged with a link (p12, p13) "Garden
    Link"; with the button flag kept (p15) "Garden Button Link". Not merged
    (p14) it is "Garden", and the link round it is not read.
- Workaround, in the SDK: build the link from a widget that is not a
  button: `InkWell` (C03 `good-material`), `CupertinoListTile` with
  keyboard focus added (`good-cupertino`), or a `GestureDetector` with
  `FocusableActionDetector` (`good-custom`), each inside
  `Semantics(link: true, linkUrl:)`.
- On the web alone a `CupertinoButton` can be the link (I16's probe,
  `docs/evidence/probes/i16/web-links.txt`, q01): inside `Semantics(link:
  true, linkUrl:)`, with an `onPressed` that does nothing there, it is one
  `<a href>`, and a click, a DOM click and Enter each follow it once,
  Command-click opens a tab and Space opens nothing. It needs none of C03's
  key bindings, because the button leaves Enter alone
  ([FL-002](#fl-002)): if that is fixed, Enter will stop following the link.
  With a `TextButton`, an `InkWell` or a `ListTile` (q03 to q05) Enter runs
  the empty handler and the link is not followed. Not covered: any screen
  reader, how focus looks, Android and iOS, and the Widgetbook.
- Also met by I16 Breadcrumb, whose crumbs should be links and are buttons:
  the reason for its limitation on the web. VoiceOver in Chromium says "Home
  button 1 of 3" (2026-12-25, `docs/evidence/I16/voiceover-web.md`).
- The navigation widgets have no link either: [FL-831](#fl-831).
- Upstream issue: not searched yet (D25).

## FL-240

**A link in a `TextSpan` takes no keyboard focus, and cannot be given an address.**

- Status: Confirmed, Flutter 3.47.5: asserted by C04 `bad-text-span` in
  the widget, web, Android, and iOS tests. Found in the C04 probe
  (`docs/evidence/probes/c04/`, fixtures r01, r07, r09). Framework source
  read: `rendering/paragraph.dart` (`assembleSemanticsNode`).
- What happens: a `TextSpan` with a `TapGestureRecognizer`, the SDK's own
  way of putting a link in text (and the example in `TextSpan.recognizer`'s
  documentation), gets a semantics node of its own with the link flag and
  the tap action, in its place in the sentence. That is all it gets: the
  source sets `isLink` and `onTap` and nothing else, so it has no focus
  node and no `linkUrl`, and no API on `TextSpan` adds either.
  - Keyboard: Tab never reaches it, in the widget tests, in Chromium, on
    the Android emulator (`input keyevent`), and on the iOS simulator (one
    to three Tabs, then Enter: the link's handler never ran, probe
    `ios.txt`). A tap, and the tap action (the widget tests'; Android's
    click action, what TalkBack's double tap performs), follow it.
  - With no address it is a link on iOS only ([FL-032](#fl-032)): an
    `android.widget.Button`, which TalkBack reads "… / Button / Double-tap
    to activate" (probe `android-talkback.md`), and on the web an `<a>` with
    no `href` and no `tabindex`, which Chromium's own tree calls a link and
    Playwright's role check does not. VoiceOver on the web reads it "link
    links in text" in Chromium and WebKit, in its place between "Read
    about" and "first." (`docs/evidence/C04/voiceover-web.md`), so on the
    web the missing address is not heard; the keyboard is the defect.
  - `SelectableText.rich` gives its spans the same nodes on Android and
    iOS (r07), with the same keyboard result; on the web see
    [FL-245](#fl-245).
  - A recognizer span that wraps onto a second line has one node whose box
    covers both lines whole, the words before and after it included
    (r09: on iOS its frame starts at the paragraph's left edge on the first
    line; on Android, `Rect(32, 554 - 1021, 851)` at 200%). XCUITest's tap
    at the centre of that box missed the link on iOS (r09 "second tap",
    `ios.txt`), and VoiceOver's cursor, put by a tap at either link, landed
    on the other link or on the words after it; the same kind of node for
    a run of words is [FL-246](#fl-246).
- WCAG: 2.1.1 Keyboard, where no other keyboard path reaches the link's
  destination (`bad-text-span` opens a page nothing else opens). By
  platform: all three.
- Why it matters: the recognizer span is the link that flows with the
  text and is read in its place; it is the one a developer reaches for,
  and the keyboard cannot use it. The iOS reference repository records the
  same gap for SwiftUI's own inline links.
- Workaround, in the SDK, verified in C04's good examples on every layer:
  make each link a `WidgetSpan` holding a focusable link (an `InkWell` or a
  `FocusableActionDetector` inside `Semantics(link: true, linkUrl:)`), with
  [FL-413](#fl-413)'s workaround to keep it in its place, the text inside
  it unscaled ([FL-241](#fl-241)), and the cost that it cannot break
  across lines ([FL-244](#fl-244)).
- How to read this entry: Flutter has not added keyboard focus or an
  address to a link in a `TextSpan` yet.
- Upstream issue: not searched yet (D25).

## FL-241

**Text inside a `WidgetSpan` is scaled twice by the text size setting.**

- Platforms: Android, iOS, and the test framework; the web was not
  measured.
- Status: Confirmed, Flutter 3.47.5: asserted on the SDK alone by the C04
  widget test "FL-241", written to fail when it is fixed, and measured on
  the Android emulator at a system font scale of 2.0 (probe
  `android-rects-200.txt`) and on the iOS simulator at the text size
  accessibility-large (probe `ios-rects.txt`). Framework source read:
  `widgets/widget_span.dart` (`WidgetSpan.extractFromInlineSpan`,
  `_AutoScaleInlineWidget`), which carries the comment "this shouldn't
  happen automatically, at least there should be a way to opt out" and
  points at flutter/flutter issue 126962 (read in the source, not opened).
- What happens: a `WidgetSpan` lays its widget out at the paragraph's
  width divided by the text scale and draws it scaled up by the text
  scale. A `Text` inside the widget reads the same text scale from
  `MediaQuery` and scales its own letters as well. At 200% the link's
  letters are drawn at 400%: in the widget test a `Text` in a `WidgetSpan`
  is twice the height of the words round it (`flutter_test.txt`, r03: the
  link's paragraph laid out at 384 by 80 with a 2.0 text scaler, shown at
  768 by 160). On the Android emulator at font scale 2.0, r03's links are
  180 pixels tall where the words' line is 102 (`android-rects-200.txt`).
- WCAG: none failed as written: no text is lost, and 1.4.4 asks for 200%
  without loss of content or function.
- Why it matters: a link in a sentence grows twice as fast as the words
  round it, so at large text sizes each link takes a line of its own and
  the sentence breaks up.
- Workaround, in the SDK, verified in C04's good examples (widget test
  "at 200% text the links are the size of the words round them") and on
  the emulator (probe r10: links 98 pixels tall in a 102 pixel line): put
  the text inside the `WidgetSpan` in `MediaQuery.withNoTextScaling`, so
  that only the `WidgetSpan` scales it.
- How to read this entry: Flutter has not added a way to opt a
  `WidgetSpan` out of its scaling yet.
- Upstream issue: not searched yet (D25); the framework source names
  issue 126962, which was not opened.

## FL-242

**`CupertinoColors.link` and `CupertinoColors.systemBlue` are 4.02:1 on white, under the 4.5:1 that text needs.**

- Status: Confirmed, Flutter 3.47.5: asserted by the C04 widget test
  "FL-242". Framework source read: `cupertino/colors.dart`.
- Platforms: all; it is a colour. Measured in the widget tests only.
- What happens: both colours are `#007AFF` in light mode, 4.02:1 on white
  and 3.82:1 on the Material page colour of this app's light theme
  (`flutter_test.txt`, "contrast"). `CupertinoColors.link` has no
  high-contrast variant (the same `#007AFF`); `systemBlue`'s is `#0040DD`,
  7.56:1 on white. In dark mode both are 5.76:1 on black.
- WCAG: 1.4.3 Contrast (Minimum) for link text at body size in light
  mode, wherever the colour is used as given.
- Why it matters: `CupertinoColors.link` is the colour named for links. The
  iOS reference repository says the same of the system's default link
  colour and asks for one with 4.5:1.
- Workaround, in the SDK, in C04 `good-cupertino`: use
  `CupertinoColors.systemBlue.highContrastColor` in light mode and its
  `darkHighContrastColor` in dark.
- How to read this entry: this is the platform's colour, copied; the SDK
  does not resolve to the high-contrast variant unless the device asks for
  more contrast.
- Also measured in V01's probe (fixtures c3s and c4s, the widget tests,
  Chromium, Android, and iOS, light mode): under a default
  `CupertinoThemeData`, whose primary colour is `systemBlue`, a
  `CupertinoButton`'s text is #007AFF, 3.82:1 on the Material page, and a
  `CupertinoButton.filled`'s white text is on #007AFF, 4.02:1; both are
  17 logical pixels, not large text. In dark mode `systemBlue` is #0A84FF,
  5.09:1 on the page (widget tests). In this app the Cupertino theme comes from the
  Material one, and its primary colour is the scheme's `primary`, 6.12:1.
- Upstream issue: not searched yet (D25).

## FL-243

**`MergeSemantics` round a sentence with links makes one link, with the first link's address and action.**

- Status: Confirmed, Flutter 3.47.5: asserted by C04 `bad-merged` in the
  widget, web, Android, and iOS tests. Found in the C04 probe (fixture
  r05).
- What happens: the sentence, its words and both links, becomes one node
  whose label is the whole sentence, with the link flag, and one
  `linkUrl` and one tap action, the first link's:
  - Android: one `View` named by the sentence, with one `URLSpan`, the
    first link's, over all of it; `ACTION_CLICK`, what TalkBack's double
    tap performs, follows the first link. TalkBack read the sentence and
    no role (probe `android-talkback.md`, r05).
  - iOS: one link named by the sentence (probe `ios.txt`); VoiceOver reads
    it as one stop. VoiceOver's own activation of it is not measured
    (C04 probe round 3).
  - Web: one `<a href>` with the first link's address. A click on the
    first link's words, on the second link's, and on the first words, and
    Enter after two Tabs and after three, follow the first link
    (`web_merged.txt`, and C04's web tree tests); Tab stops on the one element twice, as
    the two links' focus nodes are still there. VoiceOver reads one stop,
    "link Read about links in text and stand-alone links first.", in
    Chromium and WebKit (`docs/evidence/C04/voiceover-web.md`).
  - Touch, off the web, still reaches each link: Flutter's own hit test is
    not merged.
- WCAG: 4.1.2 Name, Role, Value: the second link is a control with no name
  and role of its own. By platform: all three. On the web 2.1.1 as well
  only if nothing else reaches its page; in `bad-merged` C03's page is
  reached through the app's own catalog, so 2.1.1 is not claimed.
- Why it matters: `TestId`, which this project puts round controls, is a
  `MergeSemantics`, and so is the usual way of making a row one stop. The
  Android Compose reference merges its text for TalkBack, which then
  offers the links in its links menu; a merged Flutter sentence has no
  such menu, so the links after the first are lost.
- Workaround: do not merge a sentence that has links. Put identifiers on
  each link's own container (C04's good examples).
- Measured again in S09 Content grouping (2026-11-26), with buttons:
  `MergeSemantics` round a question and two `OutlinedButton`s, "On" and
  "Off" (S09 `bad-merged-group`, probe fixture s12), is the same
  mechanism with buttons for links. The merged node is one button named
  "Kitchen light\nOn\nOff" with one tap action, On's: on Android one
  `Button` whose click action, what TalkBack's double tap performs, turns
  the light on, and TalkBack read "Kitchen light On Off / Button"; on iOS
  one button with that label and no element for either button; on the
  web one `role="button"` named "Kitchen light On Off" in Chromium, which
  a click from assistive technology turns on and a mouse click at its
  centre turns on (`web.txt`). The second button's focus node is still there, as the
  second link's is: on the web and Android Tab stops on the merged node
  twice, and Enter on the second stop turns the light off (probe s12; the
  S09 web and Android tree tests). Asserted by S09 `bad-merged-group` on
  every layer. WCAG 4.1.2, on all three: Off has no name and role of its
  own; 2.1.1 is not claimed, as the keyboard reaches it. The iOS
  reference warns of the same in SwiftUI (Combining Focus: a button
  combined into its parent keeps its label only if its button trait is
  removed); a Flutter merge keeps one button and drops the others.
- Upstream issue: not searched yet (D25).

## FL-244

**A link in a `WidgetSpan` cannot break across lines with the text round it.**

- Status: Confirmed, Flutter 3.47.5, in the C04 probe (fixtures r03, r06,
  r09, r10) on Android and iOS and in the widget tests; the C04 widget
  tests check that nothing is cut short or overflows at 200% on a 320
  pixel screen. Framework source read: `rendering/paragraph.dart` (a
  placeholder is one box in the line).
- What happens: the link is one box. If it does not fit what is left of
  the line, the whole link goes to the next line; if it is wider than the
  line, it wraps inside its own box, and the words after it start below
  it. r06's long link is a block of its own on Android (`Rect(42, 739 -
  1038, 1641)` at font scale 2.0) and on iOS (a 370 by 40 frame from the
  paragraph's left edge, `ios.txt`), where the same words as a `TextSpan`
  (r09) flow on from the end of the line.
- WCAG: none failed as written.
- Why it matters: the keyboard-reachable link ([FL-240](#fl-240)) does not
  look like a link in running text once it is long or the text is large:
  it leaves a gap at the end of the line before it.
- Workaround: none in the SDK. Keep link text short.
- How to read this entry: Flutter has not added a focusable span that
  flows with the text yet.
- Upstream issue: not searched yet (D25).

## FL-245

**On the web `SelectableText` is an empty, disabled text field: its text and its links are not in the page.**

- Status: Observed, Flutter 3.47.5, in the C04 probe (Chromium, fixture
  r07, `docs/evidence/probes/c04/web.txt`) and the I14 probe (Chromium and
  WebKit, below). On Android and iOS the
  same fixture's words and links are nodes as a `Text.rich`'s are
  ([FL-240](#fl-240)).
- What happens: `SelectableText.rich` with two link spans is a
  `<textarea disabled>` with an empty value in the semantics tree, which
  Playwright's ARIA snapshot reads as "textbox [disabled]". No element has
  its words or its links.
- WCAG: 1.3.1 and 4.1.2 for its links, as candidates; nothing is claimed,
  as no example was built and no screen reader was run on it.
- With keyboard focus, in the I14 probe (2026-12-24, fixtures `f1`, `f1c`
  and `f2`, `docs/evidence/probes/i14/web5.txt`): given a `focusNode` and
  `maxLines`, a plain `SelectableText` takes Flutter's focus and the page
  keys scroll it. Its `<textarea>` then gets the text as its value and
  stays `disabled`, and the browser's focus stays on the button before it.
  Focus changed 0 pixels on the screen, also with `showCursor: true`.
- Why it matters: selectable text with links in it is not exposed at all
  on the web.
- Workaround: none tried. C04's links are in a `Text.rich`, which is not
  selectable.
- Upstream issue: not searched yet (D25).

## FL-246

**A run of a paragraph's text that wraps has one node over the whole of its lines, which can lie over a link on the first line: on iOS a VoiceOver touch on the link finds the words.**

- Status: Confirmed, Flutter 3.47.5, iOS 27.0 simulator: asserted by the
  C04 iOS VoiceOver test (`touchOnALinkFindsTheLastWords`), written to fail
  when the cursor lands on the link; found in the C04 probe's second iOS
  round (`docs/evidence/probes/c04/ios_round2.txt`). Framework source read:
  `rendering/paragraph.dart` (`assembleSemanticsNode` makes a run's rect
  the union of all its text boxes, each grown by 4 pixels).
- Platforms: iOS. Android and the web were not measured.
- What happens: in C04 `good-material` on the iPhone 17 simulator the
  sentence takes two lines, and its last run, " first.", starts at the end
  of the first line and ends on the second. Its node's frame is
  (12, 256, 378 by 52), the whole width of both lines, so it lies over both
  links, whose frames are 24 points tall on the first line. With VoiceOver
  on, a tap at either link's centre puts the cursor on "first." and not on
  the link. Moving the cursor by swiping reaches each link and reads it as
  a link (the same test). VoiceOver's own activation of the focused link is
  not measured: XCUITest's taps act on what is under them, and its
  VoiceOver service has no activation (C04 probe round 3,
  `docs/evidence/probes/c04/ios_round3.txt`). A `TextSpan` link that wraps has the same kind
  of node over its lines ([FL-240](#fl-240), probe r09).
- WCAG: none claimed: swiping reaches every link and the keyboard reaches
  and follows it. A VoiceOver user who explores the screen by touch does
  not find the link under their finger.
- Workaround: none found in the SDK. Short sentences whose runs do not
  wrap avoid it.
- How to read this entry: Flutter has not given each line of a run a node
  of its own yet.
- Upstream issue: not searched yet (D25).

## FL-247

**A tooltip with a plain message, and every `IconButton.tooltip`, takes no pointer events, so the pointer cannot move onto it.**

- Status: Confirmed, Flutter 3.47.5. Widget tests, web (Chromium,
  Playwright), Android (Pixel emulator, Android 17, a mouse hover injected
  through UiAutomation). iOS not measured (XCUITest cannot hover). Found
  in the C12 probe (`docs/evidence/probes/c12/`: `flutter_test.txt`,
  "pointer moved onto the tooltip"; `web.txt`, "pointer on the tooltip";
  `android-tree.txt`, "mouse moved onto the tooltip"): fixtures t01 to t07
  and t11 to t13, all plain messages, went within 500 ms of the pointer
  reaching the tooltip; t08 (`ignorePointer: false`) and t09
  (`richMessage`) stayed. Asserted by the C12 widget tests "the SDK alone:
  ... the tooltip goes when the pointer moves onto it" and by
  `bad-not-hoverable` on the web (`web_tests/c12_tooltip.spec.js`) and on
  Android (`C12TooltipTest.badNotHoverableGoesWhenThePointerMovesOntoIt`).
  Source read: `material/tooltip.dart`, `ignorePointer: widget.ignorePointer
  ?? widget.message != null`; `widgets/raw_tooltip.dart` wraps the shown
  tooltip in `IgnorePointer`, so its own `MouseRegion` never sees the
  pointer, and the pointer leaving the control hides it 100 ms later.
- WCAG: 1.4.13 Content on Hover or Focus, the hoverable condition, which
  has no exception for a tooltip drawn by the app (F95).
- What happens: a `Tooltip(message:)` and the tooltip of `IconButton`,
  and of every widget that builds `Tooltip(message: tooltip)` itself
  (`ButtonStyleButton`, read in `material/button_style_button.dart`), goes
  when the pointer moves from its control onto it. A large pointer, or a
  screen magnifier that follows the pointer, cannot read it.
- Workaround, in the SDK, for a `Tooltip` of your own: `ignorePointer:
  false`, or a `richMessage`, whose default is false (C12's good
  examples). `IconButton` and the other widgets with a `tooltip` parameter
  have no way to pass it: Flutter has not added one yet. Leave their
  `tooltip` unset and put a `Tooltip` round them, with the name given
  another way (C12 `good-material`).
- Upstream issue: not searched yet (D25).

## FL-248

**No Flutter tooltip shows on keyboard focus, so showing one fails 2.1.1 wherever a keyboard is used.**

- Status: Confirmed, Flutter 3.47.5, all platforms. In the C12 probe Tab
  to each fixture's control showed none of the framework's tooltips: the
  widget test (`flutter_test.txt`, "Tab stops"), the web (`web.txt`, "Tab
  stops": the band under the control unchanged), Android (`android-tree.txt`,
  "Tab stops"), iOS (`ios.txt`, "after 1 Tab(s)", "after 2 Tab(s)": no
  tooltip text element). Asserted by the C12 widget tests "keyboard focus
  does not show the tooltip" (the SDK alone and each good example), by
  `web_tests/c12_tooltip.spec.js` ("Tab to the control does not show the
  tooltip"), `C12TooltipTest.keyboardFocusDoesNotShowTheTooltip`, and
  `C12TooltipUITests.testKeyboardFocusDoesNotShowTheTooltip`, each with a
  hover or a long press in the same launch as the positive control, and
  written to fail when focus does show it. Source read:
  `widgets/raw_tooltip.dart` shows a tooltip on a mouse entering, on a
  long press or a tap, and from `ensureTooltipVisible()`; nothing listens
  to focus.
- WCAG: 2.1.1 Keyboard fails wherever a keyboard is used, for every
  tooltip: showing it is functionality, a hover or a long press performs
  it, and no key does. That the control works from the keyboard, or has a
  name for assistive technology, does not give a sighted keyboard user a
  way to reveal the tooltip's words; 1.1.1 and 2.5.3 give no exemption.
  The Understanding document for 1.4.13 says content a hover can show
  "should also be able to be triggered by keyboard focus" and points to
  2.1.1; APG's tooltip pattern shows the tooltip on focus. In C12 this is
  every example, the three good ones included (their keyboard-focus tests
  on every layer, above). No failure of 1.4.13 is claimed from it: 1.4.13
  covers content that does appear on focus and does not require any to.
- What users get: a keyboard user never sees a tooltip. Where the tooltip
  is an icon button's name, its words reach a screen reader as the name,
  and a sighted keyboard user cannot reveal them.
- Workaround: none in the framework. Flutter has not added a way for a
  tooltip to show on focus. (`TooltipState.ensureTooltipVisible()` exists;
  calling it from a focus listener is code of the app's own, which C12
  does not build.)
- Upstream issue: not searched yet (D25).

## FL-249

**While a tooltip is shown, its text is a node of its own inside its control.**

- Status: Confirmed, Flutter 3.47.5. Widget tests: a shown tooltip's text
  is a semantics node whose traversal parent is its `OverlayPortal`, so in
  traversal order it is inside the control, though not its child in the
  tree (C12 widget tests "while shown, the tooltip's text is a node of its
  own inside the control", for the SDK alone and each good example). Web
  (Chromium): an element with the text, outside the control
  (`web_tests/c12_tooltip.spec.js`, every good example and
  `bad-repeats-name`); in the probe, where nothing came between a tooltip
  and its button, the button owned it (`aria-owns`) and Chromium added it
  to the button's name: "t01 Delete draft t01 Delete draft"
  (`web_round2.txt`). Android: a focusable `View` named by the text
  (`android-tree.txt`, "tooltip text nodes"). iOS: a static text element
  in the probe, where nothing merged it (`ios.txt`, t01 after a touch, t10
  after a Tab); in the C12 examples, each inside `TestId`'s
  `MergeSemantics`, a long press drew the tooltip and left XCUITest's tree
  as it was, no second element and no change to the control's label
  (`C12TooltipUITests`, the `C12IOS` lines of its log). Whether VoiceOver
  finds it there was not measured. Read in the source:
  `widgets/raw_tooltip.dart` builds the tooltip in an
  `OverlayPortal.overlayChildLayoutBuilder` and leaves its text in the
  semantics tree.
- What users get: while a tooltip is shown, the tree has the control and
  then its tooltip's words again, as a node a screen reader could stop on
  (on Android a focusable one). When the tooltip is hidden the node goes.
  Not measured with a screen reader while a
  tooltip was shown: in C12's web VoiceOver walks no tooltip was shown,
  and nothing was read twice in either browser
  (`docs/evidence/probes/c12/voiceover-web-round1-fail.md.txt`).
- C13 (2026-11-22) found the same on the close button that
  `SnackBar.showCloseIcon` adds, an `IconButton` whose tooltip is
  "Close", which the app cannot leave out: with the pointer on it, in
  Chromium and WebKit, the button owns the tooltip's element (`aria-owns`)
  and Chromium names it "Close Close", still a button; with keyboard focus
  alone no tooltip is shown and it is named "Close"
  (`docs/evidence/probes/c13/close_probe.txt`; asserted by
  `web_tests/c13_snackbar.spec.js`). In C13's first web VoiceOver
  recording Chromium read that button "Close Close", with no role, and
  WebKit "Close button"
  (`docs/evidence/probes/c13/voiceover-web-round1-fail.md.txt`). The
  second recording read the same, Chromium "Close Close" and WebKit "Close
  button", and after each walk Close's tooltip was shown, in both browsers
  (`voiceover-web-round2-fail.md.txt`, row
  `good-action-close-tooltip-after-walk`). Every C13 recording since read
  the same, seven in all: Chromium "Close Close", WebKit "Close button",
  the tooltip shown after each walk (`voiceover-web-round3-fail.md.txt`,
  `voiceover-web-round4-fail.md.txt`, `voiceover-web-round5.md.txt`, and
  the transcript, `docs/evidence/C13/voiceover-web.md`). So a walk that reaches Close
  leaves its tooltip shown, and Chromium's VoiceOver then reads the doubled
  name with no role word; WebKit's reads the name once with its role. The
  tree keeps the role, a button, while the tooltip is shown
  (`close_probe.txt`), so the role is programmatically determinable: not a
  4.1.2 failure as written. But a Chromium VoiceOver user does not hear
  "button" on Close. What shows the tooltip during the walk (the pointer
  following VoiceOver's cursor is the likeliest, and keyboard focus alone
  does not), and why Chromium's speech drops the role, were not measured
  beyond that correlation. `SnackBar` has no parameter for the close
  icon's tooltip (read in the source: `material/snack_bar.dart` builds the
  `IconButton` with `tooltip: MaterialLocalizations.of(context)
  .closeButtonTooltip`), so an app cannot leave it out for one SnackBar;
  only its words could be changed, app-wide, through `MaterialLocalizations`.
  This is recorded here and not as an entry of its own because the doubled
  name is this entry's mechanism, a shown tooltip's text owned by its
  control; the dropped role word is VoiceOver's reading of that name in
  Chromium.
- Workaround: `Tooltip.excludeFromSemantics` leaves out the tooltip's
  semantics on its control, not the shown text. None in the framework for
  the shown text; Flutter has not added one yet.
- Upstream issue: not searched yet (D25).

## FL-250

**A tooltip whose box lies over its control's edge does not stay hidden after Escape while the pointer is on that strip: a `RawTooltip` by default, and a Material `Tooltip` on a control taller than 48.**

- Status: Confirmed in the widget tests only, Flutter 3.47.5, in two
  cases. Not measured on a device.
  - `RawTooltip` with its defaults: found in the C12 probe (t14,
    `flutter_test.txt`, "Escape while hovered: shown=true", and
    `probe2_test.dart.txt`, "Escape frame by frame": hidden for one frame,
    then shown again). Asserted by the C12 widget test "RawTooltip by
    default: placed over the control's lower half, and Escape with the
    pointer there does not hold". Source read: `widgets/raw_tooltip.dart`,
    `_TooltipPositionDelegate`, which calls `positionDependentBox` with no
    vertical offset, so the box's top is the control's centre.
  - Material's `Tooltip` with its default `verticalOffset`, 24, round a
    `CupertinoButton`, 52.4 high (C12 `good-cupertino` as first built):
    the box lay 2.2 over the button's bottom edge, and flipped above at
    200% text on a 320 wide screen, 2.2 over its top edge. With the
    pointer in that strip, after Escape the tooltip faded out over five
    frames, was gone for three, and from the ninth was shown again and
    stayed
    (`docs/evidence/probes/c12/flutter_test_overlap.txt`, from
    `probe5_test.dart.txt`). Source read: Material's `Tooltip` places its
    box `verticalOffset` from the control's centre, so any control taller
    than twice that, 48 by default, is overlapped. On 48 high controls
    (`good-material`, `good-description`) the gap is 0.0 in both
    directions, and Escape held with the pointer on either side of the
    edge.
- WCAG: 1.4.13, dismissible, where the box covers content.
- What happens: with the pointer on the strip where the box lies over the
  control, the pointer is on the box. Escape hides it, the pointer is then
  on the control, and the hover shows it again.
- Workaround, in the SDK: place the box off the control. For Material's
  `Tooltip`, a `verticalOffset` of at least half the control's height
  (C12 `good-cupertino`: 28 on a 52.4 high button, a gap of 1.8 below and
  above, asserted by the C12 widget tests "the shown tooltip lies over
  other text on the screen", which require no overlap, and "with the
  pointer at the tooltip's edge nearest the other, Escape hides the
  tooltip and it stays hidden" and its counterpart at the control's edge,
  which failed with the default offset); for a `RawTooltip`, a
  `positionDelegate`.
- Upstream issue: not searched yet (D25).

## FL-251

**A tooltip is part of its control's name on iOS and the web, before the control's own text on the web; only Android treats it as separate text.**

- Status: Confirmed, Flutter 3.47.5. The C12 probe, fixture t05 (a
  `Tooltip` merged into a `FilledButton` with text): iOS label "t05
  Download\nt05 Saves a PDF copy", read "t05 Download t05 Saves a PDF copy
  Button" (`ios.txt`); web `aria-label` "t05 Saves a PDF copy\nt05
  Download", Chromium name "t05 Saves a PDF copy t05 Download" (`web.txt`);
  Android content description "t05 Download" and tooltip text "t05 Saves a
  PDF copy", read "t05 Download / Button. t05 Saves a PDF copy"
  (`android-talkback.md`). Asserted for `good-description` and
  `bad-repeats-name` by every tree layer. Engine source read:
  `SemanticsObject.mm` (iOS) appends the tooltip to the label after a line
  break; `computeDomSemanticsLabel` in the web engine's
  `label_and_value.dart` puts it first; `BaseRoleConfigurator.java`
  (Android, API 28 and later) sets it as the node's tooltip text.
- WCAG: none failed as written: the name holds the control's visible text
  (2.5.3) and is determinable (4.1.2). APG's tooltip is the control's
  description (`aria-describedby`), not its name.
- What users get: on iOS and the web a tooltip that describes a control
  is read as part of its name, and on the web before it. A tooltip that
  repeats the control's text is read twice there (C12
  `bad-repeats-name`); TalkBack reads it once.
- Workaround: none in the framework for a description. Flutter has not
  added a tooltip that is a description on iOS and the web.
- Upstream issue: not searched yet (D25).

## FL-252

**On iOS VoiceOver does not stop on a node whose only text is a tooltip.**

- Status: Confirmed, Flutter 3.47.5, iOS 27.0 simulator. The C12 probe's
  VoiceOver walks (`ios.txt`): t07 and t12, a `Tooltip` on an `Icon`, were
  passed over ("Before t07 / t07 line under the control"), and so were the
  nodes of t02, t04, t08 to t10, and t13, where the tooltip sat outside a
  Material button: only "Button" or the button's own text was read.
  XCUITest lists each of them with the tooltip as its label. Asserted by
  the iOS VoiceOver walks of C12 `bad-hover-only` and `bad-outside-button`
  (`C12TooltipUITests.testVoiceOverSpeech`). Engine source read:
  `SemanticsObject.mm`, `isFocusable`, which makes a node an accessibility
  element when it has a label, a value, a hint, or an action, and does not
  look at its tooltip.
- What users get: an information icon explained by a `Tooltip`, the
  framework's way to explain an icon, is silent to VoiceOver on iOS. TalkBack
  reads it, and so does the web's tree.
- Workaround: give the node a label as well, for example
  `Icon(semanticLabel:)` with `excludeFromSemantics: true` on the tooltip
  (C12 `good-material` names its button this way).
- Upstream issue: not searched yet (D25).

## FL-253

**A `FilledButton`'s text is under 4.5:1 in light mode while it has keyboard focus and a hover.**

- Status: Confirmed in the widget tests only, Flutter 3.47.5, the app's
  indigo seed. Found building C12 `good-description`, first a
  `FilledButton`: the text contrast guideline gave 4.28:1. The probe
  (`flutter_test_buttons.txt`, from `probe4_test.dart.txt`) ran the
  guideline on a `FilledButton`, an `OutlinedButton`, and a `TextButton`
  with focus, a hover, and both, in light and dark: only the
  `FilledButton` with both, in light mode, failed. Not measured on a
  device. Why was not looked into.
- Measured from pixels in V01's probe (fixtures m1 and m21, widget tests
  at a device pixel ratio of 3, `docs/evidence/probes/v01/flutter_test_round1.txt`):
  the `FilledButton`'s fill with focus and a hover is #6F78A5, on which
  its white text is 4.28:1 (the ratio computed from the two measured
  colours). A selected `ListTile` with focus and a hover is tinted
  #D3D1D7, on which its `primary` title is 4.25:1; with focus alone
  4.64:1. In Chromium the probe's hover after Tab did not show, so these
  were not measured on the web.
- WCAG: 1.4.3 Contrast (Minimum), in that state.
- Workaround: another button (C12 and V01 `good-material` use an
  `OutlinedButton`: 4.80:1 with focus and a hover in V01's widget tests),
  or a `style` whose overlay keeps the contrast. Not tried.
- Upstream issue: not searched yet (D25).

## FL-254

**A change of a progress indicator's value is not announced, even with the screen reader on the indicator.**

- Status: Confirmed, Flutter 3.47.5. Measured in the C26 probe
  (`docs/evidence/probes/c26/`): a `LinearProgressIndicator` going 0 to
  100 in five steps, with the screen reader's focus on it and on the
  button that started it. Android 17 with TalkBack
  (`android-talkback.md`, `p17-on-indicator-pressed` and
  `p17-on-start-pressed`): nothing was said for the steps, while the
  node's range changed every step (`android-tree.txt`, `p17 at …`). iOS
  27.0 with VoiceOver (`ios.txt`, `VO p17 on the indicator` and `on
  Start`): nothing was said from 10 s to 24 s after the screen opened,
  while the element's value went 0 to 100. Web, Chromium: nothing was
  written to Flutter's announcement elements (`web.txt`, `p17
  announcements []`), while `aria-valuenow` changed every step. What
  VoiceOver on the web says for it has not been recorded. Engine source
  read: Android's `AccessibilityBridge` sends a content change only for a
  live region whose label changed; iOS's `SemanticsObject.mm` gives a
  node the "updates frequently" trait only when it is a live region.
- WCAG: 4.1.3 Status Messages, for progress shown only by the indicator.
- What it means: the indicator's value can be read by moving to it, and
  is never told as it changes. That is also how ARIA's `progressbar`
  works on the web: it is not a live region, and ARIA25 gives progress to
  a screen reader through a separate live region. Whether a native
  Android `ProgressBar` or a UIKit progress view announces its changes
  was not measured.
- Workaround, used by C26's good example and its spinners: a line of text that says how
  the task is going and that it has ended, in `Semantics(liveRegion:
  true)`; it was announced on all three platforms (the probe's p18, p21,
  p22). A live region round the indicator itself (p21) is announced when
  its label changes, not its value. `SemanticsService.sendAnnouncement` at
  the end (p19) was spoken on iOS and the web, and by TalkBack too, though
  Android reports it as unsupported ([FL-018](#fl-018)).
- Asserted by C26 `bad-silent-end` on every layer: its tree tests (no live
  region); the web's recorder (nothing at all written to Flutter's
  announcement elements); the TalkBack transcript, two rows that must be
  silent, nothing at all said in the nine seconds after the press, with
  TalkBack focus on the button and then on the bar while its value goes
  0 to 100, each followed by a reading that shows the capture live; and
  the iOS VoiceOver transcript (nothing heard after the tap but the
  button's own utterance, then the status line read). The web VoiceOver
  test listens for the upload's status phrases only.
- Upstream issue: not searched yet (D25).

## FL-255

**Cupertino's activity indicators give no semantics, and have no parameter for a name or a value.**

- Status: Confirmed, Flutter 3.47.5. Source read:
  `cupertino/activity_indicator.dart`: `CupertinoActivityIndicator`,
  `CupertinoActivityIndicator.partiallyRevealed`, and
  `CupertinoLinearActivityIndicator` paint and add no `Semantics`, and
  take no label or value. Measured in the C26 probe (p11, p12, p13): the
  widget tests have no node of their own for them; Android 17 a `View`
  with no description that is not focusable, which TalkBack says nothing
  for; iOS 27.0 nothing but an identifier, which VoiceOver passed over;
  the web an element with no role, name, or text.
- WCAG: 4.1.2 Name, Role, Value, where the indicator is taken to be a
  user interface component (C26's spec, section 3).
- What users get: a spinner or a progress bar that a screen reader does
  not find, with its value lost for the bar.
- Workaround: for a spinner, `Semantics(label:)` round it (the probe's
  p14; C26 `bad-cupertino-no-role`) gives a name, read as plain text on every
  platform, which is all Material's spinner gives too
  ([FL-256](#fl-256)). For the bar, none that this project counts as not
  hand-built: a value with `Semantics(value:)` on a drawing was judged
  borderline in S14, and a progress bar role needs `SemanticsRole`, a role
  set by hand. C26 shows the bar as it comes (`bad-cupertino-bar`) and
  builds nothing.
- Upstream issue: not searched yet (D25).

## FL-256

**A spinner has no role on any platform, and on iOS no progress indicator has one.**

- Status: Confirmed, Flutter 3.47.5. Material's indeterminate indicators
  set `SemanticsRole.loadingSpinner` (source read:
  `material/progress_indicator.dart`). In the C26 probe (p05, p08):
  - Web, Chromium: an element with an `aria-label` and no role, which
    Chromium gives the role "generic" (`web.txt`). Engine source read:
    `semantics/progress_bar.dart`, `SemanticsLoadingSpinner` sets no ARIA
    role. HTML's `progress` with no value is an indeterminate
    `progressbar` (MDN), and ARIA's `progressbar` without
    `aria-valuenow` is one (WAI-ARIA 1.2); Flutter has neither for a
    spinner. Chromium's own node for Material's spinner is "generic", not
    ignored, with no children (`probes/c26/web-spinner-ax.txt`).
  - VoiceOver on the web, moving on with `next` from the button while the
    spinner loads (C26 `bad-no-role` and `bad-cupertino-no-role`; three
    recordings, all measured: at 7b9dc5c and 9f40ddc, `probes/c26/
    voiceover-web-round3-fail.md.txt` and `-round4-fail.md.txt`, and at
    4323aae, the transcript, `docs/evidence/C26/voiceover-web.md`, which
    passed):
    - WebKit (Playwright's build, not Safari itself): Material's spinner
      "Loading inbox empty group", in all three. The name, then
      "group", as VoiceOver says for [FL-028](#fl-028)'s slider wrapper, the other
      named element with no role in this project's transcripts ("Volume
      group", both browsers, `docs/evidence/F10/voiceover-web.md`): a
      measured comparison, not VoiceOver's documented reason. The spinner
      has no children; the slider wrapper has one and was read with no
      "empty". Neither word says it is a progress or busy indicator.
      Cupertino's spinner, plain text, "Loading inbox".
    - Chromium: Cupertino's spinner "Loading inbox", in all three.
      Material's spinner was not read in any of them. In the two that read
      the cursor's place (9f40ddc and 4323aae), `next` went from the button
      (top 343) to the status line below the spinner (top 439, "Loading
      started"), where Cupertino's spinner in the same browser was read at
      top 387, between them; the one at 7b9dc5c heard the same words and
      read no place. Not tried: VoiceOver's other ways of moving (the
      rotor, item by item within a group, the mouse), and real Safari or
      Chrome. No cause is claimed: the tree probe above, a node that is not
      ignored, is evidence of what Chromium exposes, not of why VoiceOver
      passes over it. A search of this log and of the web VoiceOver
      transcripts found no other named element with no role that
      VoiceOver in Chromium passed over: [FL-028](#fl-028)'s slider
      wrapper, which has a child, is a stop in Chromium. Two passings-over
      found are other shapes: [FL-262](#fl-262)'s button inside C18's
      `<h3>`, a button with a role inside a heading that has a label of its
      own; and F09 `bad-tile-not-merged`'s switch, which has a role and no
      name.
  - Android 17: an `android.view.View` with the name as its description
    (`android-tree.txt`); TalkBack read the name alone, with no role word
    (`android-talkback.md`). A determinate indicator is an
    `android.widget.ProgressBar`, which TalkBack calls "Progress bar".
  - iOS 27.0: a determinate indicator and a spinner are both a static
    text element (`ios.txt`: type 48), and VoiceOver read the name and
    the value with no role word ("p01 Upload 40", "p05 Loading"). Engine
    source read: `SemanticsObject.mm` gives no trait for either role.
    What VoiceOver says for a UIKit progress view or activity indicator
    was not measured.
- WCAG: 4.1.2 Name, Role, Value, where the indicator is taken to be a
  user interface component (C26's spec, section 3): the role is not
  programmatically determinable for a spinner on any platform, nor for a
  bar on iOS.
- A further consequence, on the web: with no role, Material's named
  spinner is a `generic` element with no children, and VoiceOver's next
  in Chromium passed over it (above), so a VoiceOver user moving through
  the screen in Chromium does not hear that something is loading at all,
  only the status line. It is the same failure, 4.1.2's role; no other
  criterion is claimed from it, and its cause is not known.
- Workaround: none in the SDK. `Semantics(role:
  SemanticsRole.progressBar)` without a numeric value fails the
  framework's own check ([FL-258](#fl-258)), so it cannot stand for a
  spinner. On the web, an HTML `progress` element embedded with
  `HtmlElementView` might carry the role (D31, D32); not tried.
- How to read this entry: a role Flutter has not added yet on these
  platforms. By the owner's decision of 2026-11-23, a platform where
  Flutter gives no role and no documented parameter adds one is a
  limitation, with no good example for it: C26 records iOS as
  `PlatformStatus.limitation` for its bar, and has no good spinner
  example on any platform. Its spinners, Material's and Cupertino's, are
  bad examples of this entry (`bad-no-role`, `bad-cupertino-no-role`),
  asserted on every layer and written to fail when Flutter adds the role:
  the tree tests (no role on the web, a plain `View` on Android, static
  text on iOS), the TalkBack transcript (the spinner read by its name with
  no role word), the iOS VoiceOver transcript ("Loading inbox" alone), and
  the web VoiceOver spec, which moves on from the button while each
  spinner loads and requires what was measured for that browser
  (`SPINNER_READINGS` in `web_tests/vo/c26_vo_walks.js`): the reading,
  exactly, with its name and no word that says it is an indicator, in
  WebKit for both spinners and in Chromium for Cupertino's; and in Chromium
  for Material's, a move that passes over the spinner to the status line,
  which fails if the spinner is ever read (C26's spec, section 7).
  The spinners' measurements in the C26 probe (p05, p08, p14, p20 to p22)
  are this entry's evidence as well.
- Upstream issue: not searched yet (D25).

## FL-257

**`CircularProgressIndicator.adaptive` drops its label, and all its semantics, where the theme's platform is iOS or macOS, which includes a browser on a Mac.**

- Status: Confirmed, Flutter 3.47.5. The documentation says its
  `semanticsLabel` and `semanticsValue` "will be ignored on iOS & macOS"
  (source read: `material/progress_indicator.dart`: it builds a
  `CupertinoActivityIndicator` there, which has no semantics,
  [FL-255](#fl-255)). Measured in the C26 probe (p09, p10): the widget
  tests as iOS and macOS, no label, role, or value; iOS 27.0, an element
  with nothing in it, passed over by VoiceOver; the web in Chromium on a
  Mac, an element with no name or role, because Flutter takes the
  platform from `navigator.platform` ("MacIntel" gives macOS). On Android
  it is Material's spinner, named, with no role, as every spinner
  ([FL-256](#fl-256)).
- WCAG: 4.1.2 Name, Role, Value, as C26's spec reads it, on iOS and in a
  browser on a Mac.
- What it means: a label that looks set in the code reaches no screen
  reader on an iPhone, and on the web only in browsers that are not on a
  Mac.
- Workaround: use `CircularProgressIndicator` (not adaptive), or name a
  `CupertinoActivityIndicator` with `Semantics(label:)` as C26
  `bad-cupertino-no-role` does, which gives a name but no role
  ([FL-256](#fl-256)). Asserted by C26 `bad-adaptive` on every layer,
  with a named spinner as the positive control in the same launch.
- Upstream issue: not searched yet (D25).

## FL-258

**A progress indicator's `semanticsValue` that is not a number or a percentage fails the framework's own check, and in a debug build no semantics are sent for the screen.**

- Status: Confirmed, Flutter 3.47.5. Source read:
  `semantics/semantics.dart`, `_semanticsProgressBar`: a node with the
  progress bar role must have a value, a minimum, and a maximum, and the
  value must parse as a number or a number with "%". Measured in the C26
  probe with `semanticsValue: '2 of 5 files'` (p04): the widget tests
  threw "Progress bar value, minValue, and maxValue must be valid
  numbers" in every frame (`flutter_test_p04.txt`); on Android 17 and on
  iOS 27.0 (debug builds) the screen's elements never reached the
  accessibility tree (`android-tree.txt`, `ios.txt`: p04 did not open).
  In the probe's first iOS round no fixture's elements were found at all
  (`ios-round1.txt`): a start by URL builds the probe's `/` route first,
  which then listed every fixture, p04 among them. With `/` listing none,
  the second round found them. That p04's check caused the first round's
  failure is inferred from that change alone. In the web's release
  build the bar had `aria-valuetext="2 of 5 files"` and no
  `aria-valuenow`. A release build on Android or iOS was not measured.
- What it means: the documentation says `semanticsValue` "may be used for
  determinate progress indicators to indicate how much progress has been
  made", and nothing says it must be a number; a value in words, such as
  "2 of 5 files", is not allowed. The documentation also says the
  default value is the percentage, "`0.1` will become '10%'"; the code
  gives "10", with no percent sign (C26's probe, every platform).
- Workaround: a number or a percentage as the value, and words, where
  needed, in a status line or the label.
- Upstream issue: not searched yet (D25).

## FL-259

**On the web a node whose role changes loses its test identifier.**

- Status: Observed, Flutter 3.47.5, web (Chromium); engine source read.
  In the C26 probe's first web round (`web-round1.txt`), a
  `Semantics(identifier:)` round an indicator that went from
  indeterminate (no role on the web) to determinate (`progressbar`), and
  then to text, had no `flt-semantics-identifier` from the first change
  on, while Chromium's tree had the element; the status lines, whose role
  never changed, kept theirs. In the second round, with the bar
  determinate from the start, the identifier stayed through every value
  (`web.txt`, p17 to p19) and went when the bar was replaced by text.
  Engine source read: `semantics/semantics.dart`, `SemanticRole.update`
  writes the identifier only when it has changed, and a role change makes
  a new element.
- What it means: a test, or anything else, that finds an element by its
  identifier loses it when its role changes, with the same identifier
  still on the node. Not an accessibility fault; a surprise for tests.
  Android and iOS were not checked for it.
- Workaround: keep a node's role fixed while it has an identifier; C26's
  bars are determinate from the start.
- Upstream issue: not searched yet (D25).

## FL-260

**On iOS `expanded` has no effect: VoiceOver says no expanded or collapsed state.**

- Status: Confirmed, Flutter 3.47.5, iOS 27.0 simulator. Found in the C05
  probe (`docs/evidence/probes/c05/`, fixtures p07 to p11 and p13 to p18
  have `Semantics(expanded:)`) and asserted by C05's VoiceOver walk on iOS
  (`bad-no-state` against the good examples; see below). Engine source read
  at the pinned revision: nothing under
  `engine/src/flutter/shell/platform/darwin/ios/framework/` reads the
  expanded flag, and the engine never sets UIKit's
  `accessibilityExpandedStatus` (iOS 18 and later, in
  `UIAccessibility.h` of the iOS 27.1 SDK).
- WCAG: 4.1.2 Name, Role, Value, on iOS: with `expanded` alone the state
  cannot be programmatically determined there.
- What happens: `Semantics(button: true, expanded: false)` and the same
  node expanded read alike: "p07 Shipping Button", closed and open (probe
  `ios.txt`, p07, p09 to p11, p13, p14, p16 to p18). XCUITest shows no value
  and no selected state for it. After XCUITest's double tap at the header
  opened it (a tap at its place with VoiceOver on, not VoiceOver's own
  activation, which XCUIVoiceOverService cannot make: C04 probe round 3),
  VoiceOver said nothing more in the three seconds read (nor for UIKit's own
  buttons, below), and moving on read the panel.
  So a VoiceOver user cannot tell whether a section is open.
- Native comparison (probe, `testNative`): a UIKit button with
  `accessibilityExpandedStatus` is read "n01 Shipping Button Collapsed
  Double-tap to expand", and once a tap has opened it "n01 Shipping Button
  Expanded Double-tap to collapse"; with the header trait added, "n02
  Shipping Button Heading Collapsed Double-tap to expand"; SwiftUI's
  `DisclosureGroup`, which the iOS reference uses, "n03 Shipping Button
  Collapsed Double-tap to expand" (`ios.txt`, `testNative`). So iOS has a
  state for this, which VoiceOver reads, and Flutter does not set it.
- Workaround, in the SDK, with no source (of this project's own design;
  not in APG, the reference repositories, or Flutter's documentation).
  Custom solution: not vetted by a real-world example (C05's spec, "Custom solutions"). On iOS only, put the state in the header's value
  as well: `value: open ? 'expanded' : 'collapsed'` when
  `defaultTargetPlatform == TargetPlatform.iOS` and not on the web
  (C05 `iosStateValue`). VoiceOver then says "p12 Shipping collapsed Button" (probe
  p12), the state between the name and the role, where UIKit's own status
  comes after the role and adds a hint; C05's good examples are read
  "Shipping collapsed Button Heading" (`docs/evidence/C05/voiceover-ios.md`). The value is not given elsewhere:
  on Android it is put before the name in the content description
  ("collapsed, p12 Shipping", probe p12), and on the web it is added to
  the name ("p12 Shipping collapsed", [FL-037](#fl-037)), each beside the
  expanded state the platform already reads.
- How to read this entry: Flutter has not passed the expanded state to
  iOS yet. Re-check when the pinned version changes.
- The same in C14 (2026-12-09): `PopupMenuButton`'s button, which has
  `expanded` false on Android ("collapsed") and the web
  (`aria-expanded=false`), is "Sort Button" to VoiceOver on iOS, with no
  state ([FL-777](#fl-777) for the open state). Asserted by C14's
  VoiceOver test on iOS.
- Upstream issue: not searched yet (D25).

## FL-261

**On Android the expanded state reaches only Android 16 and later.**

- Status: Confirmed (source read), Flutter 3.47.5. Measured on Android 17
  only: there it works (below). Below Android 16 it was not measured; the
  local emulator is Android 17, and the only Android 15 device is CI's
  emulator, where C05's Android tests take the other branch and assert
  that the node has no expand or collapse action. Engine source read:
  `BaseRoleConfigurator.java` (`configureExpanded`) sets the expanded state
  and adds `ACTION_EXPAND` and `ACTION_COLLAPSE` only when
  `Build.VERSION.SDK_INT >= API_LEVELS.API_36`, and
  `AccessibilityBridge.java` sends the expanded content change event under
  the same test.
- WCAG: 4.1.2 Name, Role, Value, on Android before 16 (source read, not
  measured): the state cannot be programmatically determined there.
- What happens on Android 17 (C05 probe and tests): a node with
  `Semantics(button: true, expanded:)` is a `Button` whose expanded state
  is "collapsed" or "full". TalkBack 17 says "collapsed." before the name
  ("collapsed. p07 Shipping / Button / Double-tap to activate"), and, when
  a click opens it with focus left on it, "fully expanded" (probe
  `android-talkback.md`, p07 to p18). `ACTION_EXPAND` and
  `ACTION_COLLAPSE` are on the node only when `onExpand` or `onCollapse`
  is set (p10: TalkBack then adds "Actions available"), and each opened
  and closed the section in the probe.
- Native comparison: the Android View reference marks a header with
  `ACTION_EXPAND` and `ACTION_COLLAPSE`, which exist on every version.
  In the C05 probe (`android-tree-native.txt`, `android-talkback-native.md`)
  a native `Button` with only those actions (n01) had no expanded state,
  and TalkBack 17 read it "Double-tap to activate. Actions available, use
  Tap with 3 fingers to view", with no state word (the name was not in the
  capture); one that also sets `setExpandedState` (n02, Android 16 and
  later) has the state "collapsed", then "full", as Flutter's node does.
  What TalkBack says for n02 was not captured: the walk could not move
  focus back to n01 after its click and stopped.
- What is left before Android 16: no state at all. The good examples set
  `onTapHint: open ? 'collapse' : 'expand'`, which makes TalkBack say
  "Double-tap to expand" or "to collapse" (heard on Android 17, probe p13),
  as the Android Compose reference does with `onClickLabel`. The engine
  gives the click action that label on every version
  (`BaseRoleConfigurator.java`, `configureTappable`, source read); what
  TalkBack says for it before Android 16 was not measured. That says what a
  double tap does, which implies the state; it is not the state, and no
  SDK way to give the state on those versions was found: `value` would be
  read on every version, so on Android 16 and later beside the state.
- How to read this entry: Flutter has not passed the expanded state to
  Android before 16 yet.
- Upstream issue: not searched yet (D25).

## FL-262

**On the web a heading is never a button: a node with a heading level and a button flag is a heading only, with no `aria-expanded` and no button role; a node given a `SemanticsRole`, such as a list item, is that role only.**

- Status: Confirmed, Flutter 3.47.5, Chromium. Found in the C05 probe
  (`docs/evidence/probes/c05/web.txt`, fixtures p03 and p08) and asserted
  by C05 `bad-heading-on-button` in `web_tests/c05_accordion.spec.js`,
  written to fail when the header is a button. Web engine source read:
  `semantics.dart` (`_getEngineSemanticsRole` returns the heading role
  before the button role is looked at) and `heading.dart` (the heading
  role is built with `SemanticRole.blank`, so it adds none of the
  behaviours a button has, and not the one that writes `aria-expanded`).
- What happens: `Semantics(headingLevel: 3, button: true, expanded: false)`
  on one node is `<h3 tabindex="0">Shipping</h3>`: Chromium's tree has a
  heading of level 3, focusable, and no button and no expanded state. Tab
  still reaches it, and Enter, Space, and a click still open the section
  (p08). An `ExpansionTile`
  with its title in `Semantics(headingLevel: 3)` is the same (p03), with
  its hint as `aria-description`.
- On Android and iOS the same node is a heading and a button at once:
  `Button` with `isHeading` true, and TalkBack says "Button. Heading"
  (p08). On iOS VoiceOver says "p08 Shipping Button Heading".
- WCAG: 4.1.2 Name, Role, Value, on the web: the header's role and state
  cannot be programmatically determined.
- Workaround, in the SDK: on the web, a heading node of its own that holds
  the button's node, as APG's markup is:
  `Semantics(headingLevel: 3, container: true, child: <the button>)` gives
  `<h3><flt-semantics role="button" aria-expanded="false">Shipping</flt-semantics></h3>`,
  which Chromium reads as the APG markup in plain HTML (probe p09, and the
  plain HTML comparison in `web.txt`). Off the web keep the heading on the
  button's node: on Android the outer node of p09 is a heading with no name
  and the button is not a heading (`android-tree.txt`), and on iOS
  VoiceOver says "p09 Shipping Button", with no "Heading" (`ios.txt`).
  C05's good examples do both, by `kIsWeb` (`HeaderSemantics`). Custom solution: not vetted by a real-world example (C05's spec, "Custom solutions").
- Also seen in C18 (2026-11-22), the same mechanism from a heading merged
  into a control, and for a link as well as a button. Asserted by C18
  `bad-heading-button` in `web_tests/c18_card.spec.js`; found in the C18
  probe (`docs/evidence/probes/c18/web.txt` and `web_round2.txt`, fixtures
  p03, p04, p06, p07, p09, p18, p19). The engine's order (source read) puts
  the heading role before a text field, a checkable node, and a link as
  well; a checkbox or a text field merged with a heading was not built, so
  for those it is read in the source only. `Semantics(headingLevel: 3)`
  round the title of a control that merges its children puts the level on
  the control's node, which becomes an `<h3 tabindex="0">` named by
  everything merged into it:
  - A `ListTile` with `onTap` (p06, `bad-heading-button`): Tab reaches it,
    and Enter, Space, and a mouse click (16 pixels in from its left edge in
    the probe) run its `onTap`; a DOM click with no pointer events, which
    is what assistive technology sends, runs nothing (`web_round2.txt`; the C18 web test, with a mouse click on the
    same element and a DOM click on Back in the same load as positive
    controls). VoiceOver read it as "heading level 3 Ridge trail A 6 km
    climb with a view.", with no "button", in Chromium and WebKit
    (`docs/evidence/C18/voiceover-web.md`). What VoiceOver's own
    activation sends was not measured.
  - A card that is one link, `Semantics(link: true, linkUrl:)` round an
    `InkWell` whose text has a heading (p09): an `<h3>` with no `href`, so
    the browser has no link to follow, and neither Enter nor Space after
    Tab ran anything there (C03's `BrowserKeys` gives both to the browser).
    A mouse click 16 pixels in from its left edge ran the card's handler,
    which on the web leaves following the link to the browser, so nothing
    opened. A DOM click ran nothing.
  - `Semantics(button: true)` round an `InkWell` card, [FL-401](#fl-401)'s
    own workaround (p19): an `<h3>`; Enter, Space, and the mouse click ran
    its handler, a DOM click nothing.
  - `MergeSemantics` round a card with one button (p18; the project's
    `TestId` is one): an `<h3>` named by the title, the text, and the
    button; Enter and Space ran the button's handler, the merged node's one
    action; the mouse click 16 pixels in from its left edge, at mid height,
    and a DOM click ran nothing (a click where the button is drawn was not
    tried).
  - Off the web the `ListTile` (p06), the `Semantics(button: true)` card
    (p19), the merged card (p18), and the link card (p09) keep both: on
    Android a `Button` (for p09 a `View` with the link's `URLSpan`) whose
    `isHeading` is true (`android-tree.txt`); on iOS a button (for p09 a
    link) to XCUITest (`ios.txt`). The `InkWell` cards with a heading (p03,
    p04) have no button role off the web ([FL-401](#fl-401)): on Android a
    clickable `View` that is a heading, on iOS an element of type other. For C18
    `bad-heading-button` VoiceOver reads "Ridge trail A 6 km climb with a
    view. Button Heading" (`docs/evidence/C18/voiceover-ios.md`) and
    TalkBack "… / Button. Heading" (`docs/evidence/C18/talkback-android.md`).
  - Plain HTML (`web.txt`, "html"): a `div` with `role="button"` round an
    `h3` and a `p`, and an `a href` round them, are a button and a link in
    Chromium's tree with the heading inside them.
  - C18's way round it: no heading inside a control. A card that is one
    control has no heading of its own (C18 `good-tappable`). The workaround
    above, a heading node holding the button's node, was not tried for a
    card. A related reading: VoiceOver's next did not stop on a button
    inside C18 `bad-default-container`'s `<h3>`, which has the card's text
    as its label ([FL-269](#fl-269)), where C05's good examples, whose
    `<h3>` has no label of its own, are read as one stop with the button
    ("heading level 3 Shipping collapsed button",
    `docs/evidence/C05/voiceover-web.md`). Why they differ was not measured.
- Also seen in S08 (2026-11-26), the same mechanism from a list item: the
  engine's order (source read, `_getEngineSemanticsRole`) looks at a
  node's `SemanticsRole` before any flag, so any role set with
  `Semantics(role:)` on a node that also has a button flag is that role
  only. Asserted by S08 `bad-tile-in-item` in
  `web_tests/s08_list_semantics.spec.js`, written to fail when the tile is
  a button; found in the S08 probe (`docs/evidence/probes/s08/web.txt`,
  p24). `Semantics(role: SemanticsRole.listItem)` round a `ListTile` with
  `onTap` merges the tile into the item's node, which is
  `<flt-semantics role="listitem" tabindex="0">` named by the tile's
  title, with no button role. Tab reaches it, and Enter, Space, and a
  click run its `onTap` (the S08 web test). On Android the same node is
  a `Button`, read by TalkBack as "p24 Milk / Button. In list"
  (`android-tree.txt`, `android-talkback.md`), and on iOS a button that
  VoiceOver reads as "p24 Milk Button" (`ios.txt`, `ios-round2.txt`). The
  way round it in the SDK: `explicitChildNodes: true` on the list item,
  which keeps the tile a node of its own: a button inside a list item on
  the web and Android, and a button on iOS, where the tests read no
  hierarchy (p28, S08 `good-material`). Other roles round a control were
  not built.
  VoiceOver on macOS, in Chromium's and WebKit's Playwright builds, read
  `bad-tile-in-item`'s merged tiles as "Milk group (1 of 3) 1 of 3", with
  no "button" (`docs/evidence/probes/s08/voiceover-web-round1-fail.md.txt`;
  see [FL-315](#fl-315) for the list items that hold only text). The
  tree measurements above are Chromium's.
- How to read this entry: Flutter has not given a heading node the
  behaviours of a button on the web yet.
- Upstream issue: not searched yet (D25).

## FL-263

**A panel hidden with `Offstage` is out of the semantics tree, but its controls keep keyboard focus; `Expansible` and `CupertinoExpansionTile` hide closed panels that way by default, and `ExpansionTile` does with `maintainState: true`.**

- Status: Confirmed, Flutter 3.47.5, in widget tests, on the web, on
  Android 17, and on iOS 27.0. Found in the C05 probe (fixtures p02,
  `ExpansionTile(maintainState: true)`, and p14, `Expansible`;
  `probe_test.txt`, `web.txt`, `android-keys.txt`) and asserted by C05
  `bad-hidden-panel` in the widget, web, Android, and iOS tests (on iOS,
  `testBadHiddenPanelTabGoesToAHiddenButton`: four Tabs and Enter press a
  hidden button). Framework source read:
  `widgets/basic.dart` documents that "Offstage children are still active:
  they can receive focus and have keyboard input"; `RenderOffstage` paints
  nothing and gives no semantics while offstage
  (`rendering/proxy_box.dart`); `Expansible` builds a closed body as
  `Offstage(offstage: true, child: TickerMode(...))` unless
  `maintainState` is false (`widgets/expansible.dart`), and its
  `maintainState` defaults to true; `ExpansionTile` passes its own
  `maintainState`, false by default; `CupertinoExpansionTile` builds an
  `Expansible` and does not set it (`cupertino/expansion_tile.dart`).
- What happens: Tab moves keyboard focus to the closed panel's buttons,
  which are not drawn and have no semantics node. Tab reaches them after
  both headers, not after their own (why was not looked into). In the
  widget tests no node has focus while it is there; on Android the tree
  goes on reporting the last header as focused (probe `android-keys.txt`,
  p02 and p14), and on the web the page's focus stays on that header. Enter there
  presses the hidden button (C05's count goes up while every section stays
  closed).
- WCAG, as written: 4.1.2 Name, Role, Value: a control that takes
  keyboard focus and is operated by Enter has no name or role a screen
  reader can read. 2.4.7 Focus Visible is not claimed: the tests show focus
  on a control with no node, not that no focus indicator is visible (that
  nothing is drawn is from the source, `RenderOffstage` paints nothing; no
  screenshot was taken). 2.4.3 Focus Order is not claimed: the order of the
  visible stops is kept.
- Workaround, in the SDK: pass `maintainState: false` to `Expansible`
  (its documented parameter; not measured), or build a closed panel not at
  all, as C05's good examples do (`if (open) panel`; a custom solution, not vetted by a real-world
  example: C05's spec, "Custom solutions"). Keeping a hidden panel's state while taking its controls
  out of the focus order, for example with `ExcludeFocus`, was not tried.
- Seen again in the S12 probe (2026-11-27, `docs/evidence/probes/s12/`):
  `Offstage(offstage: true)` round a `TextButton` (p05), and
  `Visibility(visible: false, maintainState: true, maintainFocusability:
  true)`, which hides its child with an `Offstage` and leaves out the
  `ExcludeFocus` it would otherwise add (p12; `widgets/indexed_stack.dart`,
  source read). On the web, Android 17, and iOS 27.0, and in the widget
  tests: no node; the second Tab put keyboard focus on the button, and
  Enter, and Space where sent (p05), ran it; on the web DOM focus stayed on
  Back and on Android the node reported as focused stayed Back
  (`web.txt`, `android-tree.txt`, `ios.txt`, `flutter_test.txt`). A tap where
  the button would be ran nothing: an `Offstage` child takes no space, and
  the next control moved up. The S12 probe also measured the workaround
  this entry did not try: `Visibility(visible: false, maintainState: true)`
  keeps the state and puts the child in an `ExcludeFocus`, and on every
  platform the keyboard did not reach the button (p07); `IndexedStack`
  does the same for its children not shown (p29). S12 `good-visibility`
  uses it. [FL-350](#fl-350) is the same for the other ways to hide.
- Upstream issue: not searched yet (D25).

## FL-264

**`ExpansionTile`'s header has no expanded state, and on Android and iOS no button role unless `internalAddSemanticForOnTap`, "a temporary flag", is set; the state is a hint.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the C05
  probe (fixture p01) and asserted by C05 `bad-expansion-tile` in the
  widget, web, Android, and iOS tests and heard in its transcripts.
  Framework source read: `material/expansion_tile.dart` builds its header
  as a `ListTile` with `internalAddSemanticForOnTap: false` (the
  parameter's default on `ExpansionTile`, documented as "a temporary
  flag"), so the header has no button flag; it sets no `expanded`; it
  puts "Collapsed" or "Expanded" (`MaterialLocalizations.expandedHint` and
  `collapsedHint`) in the header's hint, with "double tap to expand" or
  "to collapse" after it when `defaultTargetPlatform` is iOS or macOS
  (which it is in a browser on a Mac); on Android it wraps the header in a
  live region whose label is the same word, to announce the change; on
  iOS and the web it announces the change with `sendAnnouncement`.
- What each platform gets (probe and C05 tests):
  - Android: `android.view.View`, not a button, named "Shipping,
    Collapsed" (the hint at the end of the name, [FL-039](#fl-039)), click
    label "Expand for more details" or "Collapse". TalkBack: "Shipping, /
    Collapsed / Double-tap to Expand for more details", and "Expanded"
    when a click opens it.
  - iOS: static text to XCUITest. VoiceOver: "p01 Shipping Collapsed double tap to expand",
    the state as a hint with no role, and "Expanded" after XCUITest's
    double tap at the header opened it (the announcement; the gesture is a
    tap at its place, not VoiceOver's activation).
  - Web: `role="button"` ([FL-006](#fl-006)) with no `aria-expanded`;
    the state is its `aria-description`, which depends on the platform
    Flutter's engine finds from the browser's `navigator.platform`
    (`detectOperatingSystem`, ui_web's `browser_detection.dart`; source
    read). On macOS it is "Collapsed" and "double tap to expand"
    (accessible description "Collapsed double tap to expand", Chromium);
    on Linux and Windows "Collapsed" alone (C05's web tests, with
    `navigator.platform` set in the page; on a real Linux browser, CI's
    Chromium, the earlier test that the description starts "Collapsed"
    passed). VoiceOver on macOS reads it "Shipping Collapsed double tap to
    expand button", in Chromium and WebKit
    (`docs/evidence/probes/c05/voiceover-web-round1-fail.md.txt`): the
    state in words, phrased as a touch instruction on a desktop browser.
    In a browser on Android the source adds a live region; not
    measured.
- With `internalAddSemanticForOnTap: true`, and nothing else added (C06
  probe fixture d02, `docs/evidence/probes/c06/`, and C06 `good-material`
  in the widget, web, Android, and iOS tests and its transcripts): the
  header is a button on Android (`android.widget.Button`, "Details,
  Collapsed"; TalkBack adds "Button") and iOS (a button to XCUITest;
  VoiceOver "Details Button Collapsed double tap to expand", after
  "Button" where UIKit's own expanded status also comes, but as the tile's
  hint: XCUITest shows no value), and on the web as before. Nothing else
  that was measured changes: still no expanded state on Android 17, iOS
  27.0, or Chromium; the same hint; the same live region on Android; and
  the change still announced: "Expanded" from TalkBack on the click, and
  "Collapsed" on a second (Android 17, the live region); "Expanded" from
  VoiceOver on iOS after XCUITest's double tap opened it (iOS 27.0;
  closing was not listened for; the widget tests show the one-second
  timer); and "Expanded" and "Collapsed" written to Flutter's
  `flt-announcement-polite` element on a click, Enter, and Space (C06's
  web tests, Chromium). The parameter is documented as "a temporary flag
  to help changing the behavior of ListTile onTap semantics", with a note
  in the source to remove it once its default is flipped to true.
- WCAG: 4.1.2 Name, Role, Value. As it comes, on Android and iOS: no role
  that says it is a control. For the state, on every platform: no
  expanded state is exposed (no `aria-expanded` on the web, no expanded
  state on Android, none on iOS); the state is only text a screen reader
  reads, in the name on Android, the hint on iOS, and the accessible
  description on the web. The owner decided on 2026-11-23, for C06, that
  this text is not counted as meeting 4.1.2, so the state fails 4.1.2 on
  every platform, with or without `internalAddSemanticForOnTap`.
- Closest achievable example: none with `ExpansionTile`'s own parameters
  alone. C05 `good-material` builds the header from a `ListTile` inside
  `Semantics(button: true, expanded:)` and builds the panel only while it
  is open. Custom solution: not vetted by a real-world example (C05's spec, "Custom solutions"). `ExpansionTile(internalAddSemanticForOnTap:
  true)` with its title in `Semantics(expanded:)` gives a button with the
  state (probe p15), but keeps the hint and the live region, so the state
  is said twice ("Expanded / fully expanded" from TalkBack), and relies on
  a parameter the source calls temporary; it is not used. C06
  `good-material` is `ExpansionTile(internalAddSemanticForOnTap: true)`
  through its own parameters, with this entry's missing state recorded as
  a limitation on all three platforms; it is not a custom solution.
- How to read this entry: Flutter has not given `ExpansionTile` an
  expanded state, or a button role by default, yet.
- Upstream issue: not searched yet (D25).

## FL-265

**`CupertinoExpansionTile`'s header takes no keyboard focus, is no button, and has no expanded state; once open, the panel's text joins its name.**

- Status: Confirmed, Flutter 3.47.5. Found in the C05 probe (fixture p06)
  and asserted by C05 `bad-cupertino-expansion-tile` in the widget, web,
  Android, and iOS tests. Framework source read:
  `cupertino/expansion_tile.dart` builds the header as a
  `CupertinoListTile` with `onTap` inside `Semantics(hint:, onTapHint:)`,
  the hint only when `defaultTargetPlatform` is iOS or macOS (on the web,
  as Flutter's engine finds it from the browser's `navigator.platform`);
  a `CupertinoListTile` takes no focus and
  is no button ([FL-400](#fl-400), the same mechanism).
- What happens:
  - No keyboard focus, on every platform: Tab passes the headers (the
    widget tests, the web, Android, iOS), so a keyboard cannot open a
    section. WCAG 2.1.1 Keyboard: no other keyboard path opens it.
  - No button role on Android (`android.view.View`) and iOS (static text);
    a button on the web ([FL-006](#fl-006)), with no `tabindex`.
  - No expanded state. On Android nothing says the state. On iOS the hint
    is "Collapsed double tap to expand" (VoiceOver, probe p06). On the web,
    where Flutter's engine finds macOS, the same hint is the header's
    accessible description (C05's web tests), which VoiceOver on macOS
    reads "Shipping Collapsed double tap to expand button", in Chromium
    and WebKit (`docs/evidence/probes/c05/voiceover-web-round1-fail.md.txt`):
    the state in words, phrased as a touch instruction on a desktop
    browser. On Linux and Windows the header has no description and no
    `aria-description`, so nothing gives its state (C05's web tests, with
    `navigator.platform` set in the page; on a real Linux browser, CI's
    Chromium, the earlier test that expected a description received an
    empty one, `docs/evidence/probes/c05/web-platforms.txt`). Nothing
    announces the change.
  - Once a section is open, its panel's text is merged into the header's
    node: "Shipping\nOrders ship in two days." on Android; on the web a
    group named "Shipping p06 Shipping panel" in the probe (p06, whose
    panel has a button), and in C05's example, whose panel is text only, a
    button named "Shipping Orders ship in two days." (C05's web tests).
  - Once a section has been opened, an empty element the size of the view
    lies over the page on the web and takes pointer events
    ([FL-029](#fl-029), extended).
  - Its closed panel is `Offstage` and keeps keyboard focus
    ([FL-263](#fl-263)); C05's example has no button in it, so that this
    is not a second defect there.
- WCAG, for what is not C05's named defect (2.1.1, above): 4.1.2 Name,
  Role, Value. On Android and iOS no role that says it is a control. For
  the state: where nothing gives it (Android; the web on Linux and
  Windows), it fails as written; where it is only a hint (iOS; the web on
  macOS), it fails too, by the owner's ruling of 2026-11-23 (C06) that a
  state given only as text does not meet 4.1.2.
- Closest achievable example: none with `CupertinoExpansionTile`'s own
  parameters. C05 `good-cupertino` builds the header from a
  `CupertinoListTile` given focus by `FocusableActionDetector`, inside
  `Semantics(button: true, expanded:)`, with the panel built only while
  open. Custom solution: not vetted by a real-world example (C05's spec, "Custom solutions").
- How to read this entry: Flutter has not given `CupertinoExpansionTile`
  keyboard focus, a button role, or an expanded state yet.
- Upstream issue: not searched yet (D25).

## FL-266

**On the web `controlsNodes` becomes `aria-controls` only if the controlled node is there when `controlsNodes` is set.**

- Status: Confirmed, Flutter 3.47.5, Chromium, in the C05 probe
  (`web.txt`, fixtures p11, p17, p18); the workaround is asserted by
  C05's web tests. Web engine source read: `semantics.dart`
  (`_updateControls`), which looks the identifiers up once, after the
  update in which `controlsNodes` changed.
- What happens: a header with `controlsNodes: {'p11-Shipping-panel'}` set
  all along, whose panel is built only once it is opened, has no
  `aria-controls` before or after it opens (p11). With the panel open from
  the start, `aria-controls` names the panel's element, and is kept after
  the panel is gone (p17). Android and iOS do not read `controlsNodes`
  (engine source: neither embedding refers to it).
- WCAG: none failed as written. APG's accordion pattern requires
  `aria-controls`; 1.3.1 and 4.1.2 are met by the panel coming straight
  after its header.
- Workaround, in the SDK, with no source (of this project's own design).
  Custom solution: not vetted by a real-world example (C05's spec, "Custom solutions"). Set `controlsNodes` only while the panel is
  open, so it changes in the update that builds the panel:
  `controlsNodes: open ? {panelId} : null` (p18; C05 `controls`). Then
  `aria-controls` names the open panel and is gone while it is closed.
- Upstream issue: not searched yet (D25).

## FL-267

**`ExpansionPanelList`'s expand buttons are named "Expand" or "Collapse" whatever their panel, and have no expanded state; an `ExpandIcon` on its own has no state in any words.**

- Status, for `ExpansionPanelList`: Observed, Flutter 3.47.5, in the C05
  probe only (fixtures p04 and p05); no C05 example uses it. For
  `ExpandIcon` on its own: Confirmed, below. Framework source read:
  `material/expansion_panel.dart` and `material/expand_icon.dart`.
- What happens, with `canTapOnHeader` false (the default, p04): the header
  is text, and a separate `ExpandIcon`, an `IconButton`, opens it. That
  button is wrapped in `Semantics(label: 'Expand', container: true)`:
  on Android a node "Expand" holding a `Button` with no name; on the web
  a button with no name; on iOS "Expand" and then "Button", two stops after the
  header's text (VoiceOver, p04). Each panel's button reads
  the same, so nothing says which section it opens. No node has an
  expanded state. With `canTapOnHeader` true (p05) the header is one
  button, named by the header ("p05 Shipping", click label "Expand"), but
  the `ExpandIcon` inside it still takes keyboard focus: Tab stops twice on
  each header (widget tests, web).
- `ExpandIcon` on its own, beside a `Text` and merged with it in a
  `MergeSemantics`, as its documentation says ("it should be combined
  with a label using MergeSemantics"): Confirmed, Flutter 3.47.5, in the
  C06 probe (fixture d03) and asserted by C06 `bad-expand-icon` in the
  widget, web, Android, and iOS tests and heard in its transcripts. One
  button named by the label ("Details"), with no expanded state, no hint,
  and no value, closed or open, and no live region (widget tests, Android
  17); in the probe nothing was written to Chromium's announcement
  elements when it opened or closed. On the web
  a `role="button"` with no `aria-expanded` and no description (Chromium,
  with `navigator.platform` set to macOS, Linux, and Windows); on Android
  an `android.widget.Button` "Details" whose click label is "Expand"
  ([FL-280](#fl-280): it stays "Expand" once open); on iOS a button with
  no value, which VoiceOver reads "Details Button", closed and open. In
  the widget tests its tap hint is "Expand", then "Collapse". Only the
  icon takes pointer input: a tap on the label opens nothing (widget
  tests, and on iOS XCUITest's tap at the element's middle); in Chromium a
  mouse click at the element's middle opens it, as the node's element
  takes the click ([FL-411](#fl-411)). So nothing says whether its panel
  is open, in any words.
- WCAG: for `ExpansionPanelList`, not judged: no C05 example uses it, and
  the probe alone does not test a whole screen built with it. For
  `ExpandIcon` on its own: 4.1.2 Name, Role, Value, on every platform: no
  state.
- Workaround: as for [FL-264](#fl-264).
- Upstream issue: not searched yet (D25).

## FL-269

**A `Card` left at its default joins all its text into one node, and a heading in it makes all of that one heading.**

- Status: Confirmed, Flutter 3.47.5: asserted by C18
  `bad-default-container` in the widget, web, Android, and iOS tests and
  its transcripts. Found in the C18 probe (`docs/evidence/probes/c18/`,
  fixtures p01 and p02). Framework source read: `material/card.dart`
  wraps the card in `Semantics(container: semanticContainer)` and its
  child in `Semantics(explicitChildNodes: !semanticContainer)`;
  `semanticContainer` is true by default.
- WCAG: 1.3.1 Info and Relationships, on every platform: the card's body
  text is exposed as part of its heading, which is not what is shown.
- What happens: with `semanticContainer: true` every text in the card that
  has no node of its own (a `Text` has none) is merged into the card's
  node, and so are their flags: a `Semantics(headingLevel: 3)` title
  makes the whole node a level 3 heading named "title\ntext". Controls and
  labelled pictures keep nodes of their own, as children of it.
  - Web: an `<h3>` whose `aria-label` is the title and the text, holding
    the picture (`role="img"`) and the buttons (`web.txt`, p01).
    VoiceOver on macOS, moving with `voiceOver.next()` in Chromium and in
    WebKit, read C18 `bad-default-container`'s `<h3>` as "heading level 3
    Ridge trail A 6 km climb with a view." and then went to the next
    element after the card, "Saves: 0": the "Save Ridge trail" button
    inside the heading was not a stop
    (`docs/evidence/probes/c18/voiceover-web-round1-fail.md.txt`, the
    first recording, and the same in the second,
    `docs/evidence/C18/voiceover-web.md`). Only `next` was tried; Tab with VoiceOver on, the
    rotor, and activating the button with VoiceOver were not. Why it was
    passed over was not found. Without a screen reader, Tab reaches the
    button and Enter and Space activate it (C18's web tree test).
  - Android: an `android.view.View` with `isHeading` true, named by the
    title and the text, with the picture and the buttons as its children
    (`android-tree.txt`, p01).
  - iOS: one element of type other (XCUITest's type for a heading here)
    named by the title and the text, with the picture and the buttons as
    elements of their own (`ios.txt`, p01). VoiceOver read the title and
    the text and then "H", cut at 64 characters, in the probe; for C18
    `bad-default-container` it reads "Ridge trail A 6 km climb with a
    view. Heading" (`docs/evidence/C18/voiceover-ios.md`), and TalkBack
    "… / Heading" (`docs/evidence/C18/talkback-android.md`).
  - With `semanticContainer: false` each part is a node of its own, and
    the title alone is the heading (p02, C18 `good-material`).
- Why it matters: the default is what a `Card` gets unless its author has
  read this parameter's documentation, which says it "should be false if
  the card contains multiple different types of content". A screen reader
  user hears the card's whole text as a heading, and a list of headings
  holds every card's text.
- Workaround, in the SDK: `Card(semanticContainer: false)`, as its
  documentation says (C18 `good-material`).
- The same in C07 (2026-12-24) for a page put straight into a
  `TabBarView`: its heading and texts are one node ([FL-853](#fl-853)).
- Upstream issue: not searched yet (D25).

## FL-280

**On Android an `ExpandIcon` merged with its label keeps the click label "Expand" once it is open.**

- Status: Confirmed, Flutter 3.47.5, Android 17 (emulator); cause not
  found. Found in the C06 probe (fixture d03, `android-tree.txt` and
  `android-talkback.md`) and asserted by C06 `bad-expand-icon` in the
  Android tests (`badExpandIconHasNoStateInAnyWords`, which reads the
  label for two seconds after the click has opened it) and heard in its
  TalkBack transcript. Not measured below Android 17. Framework source
  read: `material/expand_icon.dart` sets `onTapHint` to "Expand" or
  "Collapse" (`collapsedIconTapHint`, `expandedIconTapHint`) from
  `isExpanded` on every build.
- What happens: `ExpandIcon` beside a `Text` in a `MergeSemantics`, as its
  documentation says: closed, the merged `Button` "Details" has the click
  label "Expand"; once its click has opened the panel, the click label is
  still "Expand", and TalkBack says "Details / Button / Double-tap to
  Expand" with the panel open. In the widget tests the same node's tap
  hint changes to "Collapse" and back (`probe_d03_test.txt`, and C06's
  widget test), so the framework's semantics change and Android's node
  does not show it; where it is lost was not found. `ExpansionTile`'s
  click label, also set with `onTapHint` but on a node that is not merged
  into a parent (source read), does change on the same device ("Expand for
  more details", then "Collapse").
- WCAG: not counted by itself: the example has no state at all
  ([FL-267](#fl-267)), which fails 4.1.2 whatever its click label says. A
  label that says what a double tap does, and says the wrong thing once
  open, adds to that.
- Workaround: none found with `ExpandIcon`'s own parameters. Not tried:
  leaving out the `MergeSemantics` (the button then has no name, as the
  documentation warns).
- How to read this entry: Flutter has not passed a changed tap hint on a
  merged node to Android yet, in this case.
- Upstream issue: not searched yet (D25).

## FL-290

**A SnackBar's time limit is the app's alone: a screen reader, Android's accessibility timeout, a pointer resting on it, and keyboard focus on its action do not change it.**

- Status: Confirmed, Flutter 3.47.5. Framework source read:
  `material/scaffold.dart`, `ScaffoldMessengerState.build`, starts a
  `Timer(snackBar.duration)` once the SnackBar has come in, and when it
  fires does nothing if `snackBar.persist` is true and hides the SnackBar
  otherwise; nothing else is read. `SnackBar`'s constructor sets `persist`
  to `action != null` when the app gives none. `accessibleNavigation` is
  read in `snack_bar.dart` and `scaffold.dart` only to leave out the
  animations and to hide at once (`docs/evidence/probes/c13/source_search.txt`).
  The Android embedding of the pinned engine has no call to
  `AccessibilityManager.getRecommendedTimeoutMillis`, which it does have
  for touch exploration, and `AccessibilityFeatures` has no timeout
  (the same file).
- What was measured, as the time from the show to the message's going
  (the probe's fixtures s01 to s08, `docs/evidence/probes/c13/`):
  - Widget tests, as Android, with `accessibleNavigation` off and on
    (`flutter_test.txt`): a SnackBar with no action went at 4.7 s and 4.4
    s (the entrance animation is left out when it is on); with an action
    and `persist: false`, the same; with an action and the default, still
    there at 15 s, off and on; `duration: 10 s` went at 10.7 s and 10.4 s;
    `accessibleNavigation` turned on while one was shown, and a mouse
    resting on it, changed nothing. Keyboard focus on the action did not
    keep it (4.6 s).
  - Web, Chromium (`web_round1.txt`, `web_round2.txt`): 4.26 s, 4.27 s
    with keyboard focus on its action, 10.26 s for 10 s.
  - iOS 27.0 simulator (`ios.txt`): 4.56 s with VoiceOver off, and with
    VoiceOver on 4.27 s, `accessibleNavigation` true; with an action and
    the default, still there 14 s later with VoiceOver on.
  - Android 17 emulator (`android-tree.txt`, `android-talkback-markers.txt`):
    4.29 s with no action and with an action and `persist: false`, 4.27 s
    and 4.28 s with TalkBack on; with an action and the default, still
    there 16 s later, and 14 s later with TalkBack on. With Android's two
    accessibility timeout settings ("Time to take action") at 60 s, set
    by the probe and put back after: 4.28 s, 4.29 s, 4.28 s, and 10.34 s for
    a `duration` of 10 s, unchanged. `accessibleNavigation` was true in
    every Android run, TalkBack off as well as on; why was not found.
- WCAG: 2.2.1 Timing Adjustable, where the message is the only means to
  some information or function (Understanding 2.2.1). Nothing in a
  SnackBar lets the user turn its time off, adjust it, or extend it, and
  nothing in the platform does either. A SnackBar with an action and the
  default `persist` sets no time limit on its action.
- The documentation says: "A SnackBar with an action will not time out
  when TalkBack or VoiceOver are enabled. This is controlled by
  AccessibilityFeatures.accessibleNavigation." As measured, a SnackBar
  with an action does not time out whether a screen reader is on or not,
  by `persist`'s default, and with `persist: false` it times out with
  VoiceOver on and with TalkBack on (above).
- What users get: a SnackBar whose action or news exists nowhere else
  goes after four seconds for everyone, screen reader users included,
  before a swipe at a time can reach it: on iOS, VoiceOver's cursor moved
  from the button that showed it reached the message of a SnackBar that
  stays after six moves, past the page's own lines (`ios.txt`, s02 and
  s05). The reference repositories' Android Compose entry says a native
  Snackbar follows Android's "Time to take action" setting; a Flutter one
  does not.
- Workaround, in the SDK: give a SnackBar with an action no
  `persist: false`, so that it stays (C13 `good-action`); put news that
  is needed on the page as well (C13 `good-message`); or use a
  `MaterialBanner`, which has no timer. A longer `duration` is a longer
  fixed time, not one the user sets.
- How to read this entry: a SnackBar is documented as brief; this is
  logged because its time is fixed by the app for every user, and the
  documentation's sentence about screen readers describes `persist`'s
  default, not a change made for them.
- Upstream issue: not searched yet (D25).

## FL-291

**Escape closes no SnackBar or MaterialBanner; Back pops the screen under it, and the message stays on the screen before.**

- Status: Confirmed, Flutter 3.47.5. First seen in the I08 probe (fixture
  `e12`): Escape did nothing to a SnackBar, and Back popped the screen.
  Measured in the C13 probe (`flutter_test.txt`, `web_round1.txt`,
  `web_round2.txt`) and asserted by the C13 widget, web, and Android
  tests "Escape with focus on Undo (or Go online) leaves the message;
  Enter there, in the same launch, acts". Framework source read: neither
  `SnackBar` nor `MaterialBanner` has an action for `DismissIntent`, and
  the `ScaffoldMessenger` sits above the `Navigator`, so a SnackBar is
  shown on whichever `Scaffold` is current (`scaffold.dart`, `_register`
  and `_updateScaffolds`).
- What happens:
  - Escape, with keyboard focus on the message's action, its Close
    button, or elsewhere, leaves the message, as Android (widget tests and
    the emulator) and on the web; Enter on the same action in the same
    launch acted. On iOS Escape was not sent (I08: it reaches Flutter
    only as Command+period, and not every time before iOS 27).
  - Back (`popRoute`, the widget tests) pops the screen, and the message
    moves to the screen under it. A SnackBar that stays, and a banner,
    stay there: still shown 15 s and 30 s later (the probe's s02, s05,
    s06; C13 `good-action` and `good-banner`, which also stay over the
    catalog after a second Back), and their action can still be used
    there, on a screen that is gone (in the probe it ran the app's
    callback; C13's examples make it change nothing and tell nothing
    then, as the example has gone). A timed one goes on its timer.
  - What does close one: its action, `showCloseIcon`'s Close button, a
    swipe down (a SnackBar only; `flutter_test.txt`), and the dismiss
    action that both put on their node (`Semantics(onDismiss:)`), which
    TalkBack's Dismiss action reaches. VoiceOver's escape gesture made
    inside the message reaches the same action (read in the source, FL-481);
    not measured.
- WCAG: none failed as written. A keyboard can leave the message (Tab)
  and reach a control that closes it, where the app gives one. A SnackBar
  that stays and has no Close button can be removed with a keyboard only
  by using its action; `good-action` has a Close button for this.
- Workaround, in the SDK: `showCloseIcon: true` on a SnackBar that stays;
  a `MaterialBanner`'s own action that hides it.
- Upstream issue: not searched yet (D25).

## FL-292

**When a SnackBar times out with keyboard focus on its action, focus goes back to the button that showed it on Android and the web, but to no control in widget tests, and once to the page for a floating one on the web.**

- Status: Confirmed, Flutter 3.47.5. Asserted, as measured on each, by
  the C13 tests of `bad-action-times-out` "with keyboard focus on Undo it
  still goes": the widget test (no node has focus, and the next Tab goes
  to Back), the web tree test (DOM focus on "Archive message"), and
  `C13SnackbarTest.badActionTimesOutGoesWithKeyboardFocusOnUndo` (the
  node with input focus is "Archive message"'s, on the local emulator at
  its own size and at CI's 320 by 640, `android_320x640.txt`). Measured
  in the probe on fixtures s03, s04, and s08.
- What happens, with keyboard focus on a SnackBar's action or its Close
  button when the SnackBar times out:
  - Android 17 emulator, C13's test: focus on the button that showed it.
  - Web, Chromium: DOM focus on that button, for a fixed SnackBar, in
    both probe rounds (`web_round1.txt`, `web_round2.txt`, s03 and s04)
    and in six runs of six of C13's tree test; the next Tab left
    Flutter's controls for the page's body. For a floating one (s08), on
    that button in round 1, and on the Flutter view in round 2, where the
    next Tab went to Back.
  - Widget tests, as Android (`flutter_test.txt`): no node has focus
    afterwards; the next Tab goes to Back, the first control of the
    screen. Why the widget tests differ from the emulator was not found.
  - iOS: not measured (the probe's key test matched the Back button's
    icon and never reached the action; XCUITest cannot read Flutter's
    focus).
  When the action is used, focus goes back to the button that showed the
  message (widget tests, web).
- WCAG: none failed as written. It is the time limit of
  [FL-290](#fl-290) seen from the keyboard: the control under focus goes.
- How to read this entry: logged because a test of a widget's keyboard
  behaviour in `flutter test` does not show what a device does here, and
  the web varied for a floating SnackBar.
- Workaround: none needed for the examples; a SnackBar that stays does
  not go from under focus (C13 `good-action`).
- Upstream issue: not searched yet (D25).

## FL-293

**A message shown while one that stays is up waits, unseen and unannounced, until that one is closed.**

- Status: Confirmed in the widget tests, Flutter 3.47.5: the C13 test
  "FL-293", and the probe (`flutter_test.txt`, "a second message while
  s02 (persists) is shown"). Framework source read:
  `ScaffoldMessengerState.showSnackBar` queues a SnackBar while one is
  shown, as its documentation says, and shows the next only when the
  first has gone.
- What happens: a SnackBar shown while one with an action is up (which
  stays, [FL-290](#fl-290)) is not on the screen and not in the tree 10 s
  later; when the first is closed it comes, and is announced then, as a
  live region.
- WCAG: none established. The waiting message is presented late, to
  everyone, and when it comes it is a live region, announced without
  focus: the measurement shows a delay in presentation, not a status
  message that cannot be programmatically determined, so it does not
  establish a 4.1.3 failure. It is logged as a queueing limitation: a
  message about a later action can wait behind one the user has not
  dealt with.
- The same queue with presses that come while a message is going out
  (C13 review, 2026-11-22; `docs/evidence/probes/c13/flutter_test_burst.txt`):
  with `hideCurrentSnackBar()` (or `hideCurrentMaterialBanner()`) before
  each show and the animations on, two or three presses inside the exit
  animation each hid the same message and queued a replacement; the
  first replacement stayed, and the next came when it was closed, or, for
  a banner, when Go online hid it, with the page saying online.
- The same queue with an outgoing message's action (C13 review,
  2026-11-23; `docs/evidence/probes/c13/flutter_test_outgoing_undo.txt`):
  with the animations on, a message going out still takes taps. Archive
  A, press again so that A goes out and B is queued, and press A's Undo
  during A's exit: A closes with the reason `action`, and B comes in. A
  confirmation shown then from A's `closed` future with `clearSnackBars()`
  took B, and its Undo, away, while the line still counted B's archive.
  C13 first counted the messages each example had shown; that missed
  the messages that outlive their example: across Back and a reopen, or
  across two examples, an old message's confirmation cleared a newer
  message (`flutter_test_outlive.txt`). C13 now counts the messages shown
  through each messenger (plain state beside it, an `Expando`), queues a
  confirmation behind any newer one instead of clearing, and tells it only
  for an action that changed its example while it was there. Those were
  the third and fourth fixes to one project-built mechanism (a fourth bug
  was an old banner's Go online, after Back and a reopen, clearing the new
  instance's banner); by the principal's decision in review (2026-11-23)
  it was taken out: no second SnackBar is shown, and what an action did
  is told by a live-region line of the page. What remains of this
  entry's orderings in C13: a new message replaces the one before
  (`clear…` before each show), and an action whose example has gone
  changes nothing and takes away its own message only.
- Workaround, in the SDK: `clearSnackBars()` before `showSnackBar()`, and
  `clearMaterialBanners()` before `showMaterialBanner()`: they clear the
  queue and take away the current one. Every C13 example does; the C13
  widget tests "a burst of presses" fail with `hideCurrent…` and pass
  with `clear…`.
- Upstream issue: not searched yet (D25).

## FL-294

**A SnackBar's Close button shows keyboard focus only by a faint tint, and `closeIconColor` cannot change that.**

- Status: Confirmed in the widget tests only, Flutter 3.47.5. Measured in
  the probe (`flutter_test_focus.txt`, from `probe4_test.dart.txt`) and
  asserted by the C13 widget test "keyboard focus draws a change of 3:1
  or more on each control but the SnackBar's Close", written to fail when
  Close draws one.
- What happens: `showCloseIcon` adds an `IconButton` that the app cannot
  style. Keyboard focus on it changes 1,130 pixels on and round it, the
  largest change 1.34:1 in light mode and 1.19:1 in dark (the tint of
  [FL-430](#fl-430)). `closeIconColor` is documented to be resolved
  against the button's states when it is a `WidgetStateColor`; one that
  is yellow when focused and white otherwise changed nothing on focus
  (fixture s09: largest change 1.38:1). Read in the source:
  `IconButton` passes its `color` to `styleFrom` as `foregroundColor`,
  and `ButtonStyleButton.defaultColor` maps it to every state as it is.
- WCAG: 1.4.11 Non-text Contrast, as [FL-430](#fl-430) reads it for an
  `IconButton`.
- Workaround: none through the SnackBar's parameters. A `SnackBarAction`
  can be given focus colours (its `textColor` and `backgroundColor` take
  a `WidgetStateColor`, and C13 `good-action` uses them). An
  `IconButtonTheme` above the `ScaffoldMessenger`, for the whole app, was
  not tried.
- Upstream issue: not searched yet (D25).

## FL-295

**A `MaterialBanner` is a live region only when the `ScaffoldMessenger` shows it.**

- Status: Confirmed, Flutter 3.47.5. Framework source read:
  `material/banner.dart`, `_MaterialBannerState.build`, returns the
  banner as it is when it has no `animation` ("a static banner for
  backwards compatibility"), and wraps it in `Semantics(container: true,
  liveRegion: true, onDismiss:)` only when it has one, which
  `showMaterialBanner` gives it. Asserted by every C13 layer's tests of
  `bad-inline-banner`, with `good-banner` as the positive control.
- What happens: a `MaterialBanner` put in the page, as any widget is put
  there, has no live region and no dismiss action: on the web nothing is
  written to Flutter's announcement elements (the tree spec), and
  VoiceOver on iOS and TalkBack say nothing when it appears (see the C13
  transcripts). The same banner shown by `showMaterialBanner` is
  announced on all three.
- WCAG: 4.1.3 Status Messages, where the banner is a status message.
- Workaround, in the SDK: show it with
  `ScaffoldMessenger.showMaterialBanner` (C13 `good-banner`).
- Upstream issue: not searched yet (D25).

## FL-296

**A SnackBar shown from a `SnackBarAction`'s `onPressed`, after `clearSnackBars` or `hideCurrentSnackBar` there, never appears when `accessibleNavigation` is on: the action hides it.**

- Status: Confirmed, Flutter 3.47.5. Framework source read:
  `material/snack_bar.dart`, `_SnackBarActionState._handlePressed`, calls
  the app's `onPressed` and then
  `ScaffoldMessenger.of(context).hideCurrentSnackBar(reason: action)`;
  `scaffold.dart`, `hideCurrentSnackBar`, with `accessibleNavigation` on,
  sets the animation to 0 at once, which takes the SnackBar out of the
  queue before the next line runs. Asserted by the C13 widget tests
  "FL-296" (the SDK alone, four cases): with a clear in `onPressed`, the
  second SnackBar was never on the screen with `accessibleNavigation` on,
  and came with it off; without the clear, it came either way. Seen on the
  web (Chromium) in C13's first build of `good-action`, whose Undo cleared
  and showed "Archive undone" in `onPressed`: it never entered the
  semantics tree, and nothing was announced, by Enter or by a click
  (`docs/evidence/probes/c13/web_undo.txt`, round 1). Whether the web
  engine reports `accessibleNavigation` on was not read; the old SnackBar
  went at once there, as it does with it on.
- What happens: with it on, clearing takes the current SnackBar away at
  once, the new one becomes the current one, and the action then hides
  that one. With it off the cleared one is still going out when the
  action hides, so the action hides it again and the new one comes.
- What users get: `accessibleNavigation` is on when TalkBack or VoiceOver
  is (and was in every Android run of C13, [FL-290](#fl-290)), so a
  confirmation of what an action did, shown this way, is lost for the
  users who most need it to be announced, and works in a widget test that
  leaves it off.
- Workaround: none built. C13 first showed the second SnackBar from the
  first one's `closed` future (`SnackBarClosedReason.action`), and
  "Archive undone" was then written on the web (`web_undo.txt`, round 2);
  its ordering needed a project-built policy ([FL-293](#fl-293)), and it
  was taken out (the principal's decision in review, 2026-11-23). What an
  action did is announced by a live-region line of the page instead
  (`Semantics(liveRegion: true)`; C13 `good-action`, `good-banner`):
  TalkBack and VoiceOver on iOS said it; VoiceOver in Chromium did not,
  in its one web recording ([FL-297](#fl-297)).
- Upstream issue: not searched yet (D25).

## FL-297

**On the web, whether VoiceOver in Chromium said what a SnackBar or banner action did, when Enter on that action removed the control, varied between recordings, and the live-region line that now says it was not heard in its one recording.**

- Status: Observed, Flutter 3.47.5, macOS 27.2.1, VoiceOver, Playwright's
  Chromium build. Seen in C13's web VoiceOver recordings, listed below.
  The C13 web VoiceOver spec now records every phrase heard after the
  press and asserts nothing about the message (the rows
  `<slug>-after-undo-recorded`, `<slug>-after-go-online-recorded`).
- Rounds 3 to 5 measured the first review build's second SnackBar,
  since removed; C13 now tells what the action did with a live-region
  line of the page, the result line (`Semantics(liveRegion: true)`,
  [FL-296](#fl-296)), and round 6 on measured that line. The rows stay
  record-only unless three recordings agree.
- What was pressed: Enter, with keyboard focus on the action, in three
  examples: `good-action`'s Undo (a `SnackBarAction`), `good-banner`'s Go
  online (a `TextButton` in a `MaterialBanner` the messenger shows), and
  `bad-inline-banner`'s Go online (a `TextButton` in a banner in the
  page). Each removes the control pressed and, in rounds 3 to 5, showed a
  SnackBar, "Archive undone" or "You are online."; from round 6, writes
  the result line instead, "Archive undone. Archived: 0" or "You are
  online.". What VoiceOver said in the six seconds after, by recording:
  - Round 3 (`docs/evidence/probes/c13/voiceover-web-round3-fail.md.txt`):
    none of the three messages. Undo: "Back and 1 more item and 2 more
    items group", "Back", the usage hint. `good-banner`'s Go online:
    "Back", the hint. `bad-inline-banner`'s: "Back and 1 more item and 2
    more items group", "Back".
  - Round 4 (`voiceover-web-round4-fail.md.txt`): two of the three. Undo:
    "Back and 1 more item and 2 more items group", "Archive undone", the
    hint. `good-banner`'s Go online: "Go offline button", "Back", the
    hint, and not the message. `bad-inline-banner`'s: "Back and 1 more item
    and 2 more items group", "You are online.".
  - Round 5 (`voiceover-web-round5.md.txt`, every test passing, the rows
    recording only; the committed transcript until round 6): one of the
    three. Undo:
    "Back", the hint, and not the message. `good-banner`'s Go online:
    "Back and 1 more item and 2 more items group", "Back", the hint, and
    not the message. `bad-inline-banner`'s: "Back and 1 more item and 2
    more items group", "You are online.".
  - Across rounds 3 to 5, the second SnackBar: "Archive undone" (`good-action`) was said in one, `good-banner`'s "You are online." in none, and `bad-inline-banner`'s "You are online." in two.
  - Round 6, the result line, the committed transcript
    (`docs/evidence/C13/voiceover-web.md`, recorded by the principal at
    943c51e, 10 passed, the rows recording only): none of the three.
    Undo: "Back and 1 more item and 1 more item group", "Back", the hint,
    and not "Archive undone. Archived: 0". `good-banner`'s Go online:
    "Back", the hint, and not "You are online.". `bad-inline-banner`'s:
    "Back", and not "You are online.".
  - Across all four: `good-action`'s was said in one, `good-banner`'s in
    none, `bad-inline-banner`'s in two, and the result line, in its one
    recording, in none. One recording of the result line is no reading
    of it to hold; its rows stay record-only.
- What Flutter did, the same presses without VoiceOver
  (`docs/evidence/probes/c13/web_done_focus.txt`, Chromium): it wrote
  "Archive undone" or "You are online." to `flt-announcement-polite` about
  50 ms after Enter and emptied it about 300 ms later ([FL-012](#fl-012)'s
  timer); the control pressed went, and DOM focus went to the page's
  button ("Archive message" after Undo, "Go offline" after Go online).
  The result line goes the same way
  (`docs/evidence/probes/c13/web_result.txt`, Chromium, no VoiceOver):
  "Archive undone. Archived: 0" or "You are online." written to
  `flt-announcement-polite` 25 to 50 ms after Enter and emptied about
  300 ms later, once per press, the line itself staying on the page.
- Not measured: why the result varies; what decides between the message
  and the move to Back; why VoiceOver's cursor went to Back; whether a
  message not heard was dropped or never received; a press by any other
  means than Enter (a click, VoiceOver's own activation); WebKit, where
  Playwright's build passes no live region changes to VoiceOver at all
  (I12), and real Safari; any other screen reader. No cause is given.
- WCAG: 4.1.3 as written is met in the tree (the second SnackBar, and
  now the result line, is a polite live region, and Flutter writes it to
  the page's live region). VoiceOver in Chromium said the SnackBar in
  some recordings and not in others, `good-banner`'s in none of three,
  and the result line in none of the three examples in its one
  recording, so on the web what the action did may not be presented: a
  qualification of the web for the examples with an action, not a
  failure of 4.1.3 as written.
- What users get, as measured: a VoiceOver user in Chromium who presses
  Undo or Go online may hear what it did, or may hear "Back" instead; with
  the result line, in its one recording, they heard "Back" each time. The
  page's line shows it, and the result line stays on the page, where
  moving to it reads it (not measured with VoiceOver); TalkBack and
  VoiceOver on iOS said it (the C13 transcripts).
- Workaround: none tried. The C13 examples are the framework's SnackBar
  and banner through their own parameters, and what an action did is a
  `Semantics(liveRegion: true)` line of the page; nothing is built round
  them (the principal's decisions in review, 2026-11-22 and 2026-11-23).
- Upstream issue: not searched yet (D25).

<!-- FL-300 to FL-399: Wave 3, structure and order. Entries in this range go below, in id order. -->

## FL-300

**`Title` sets the document title only when it is built or its title changes: after Back the browser keeps the title of the screen that closed.**

- Status: Confirmed, Flutter 3.47.5: asserted by every S06 example in the
  widget tests (Back sends no title) and the web tree tests (the document
  title after the app's Back, and after the browser's Back for
  `good-material`). Found in the S06 probe
  (`docs/evidence/probes/s06/`): on the web, in Chromium on macOS, for
  every fixture with a `Title` (p01, p03 to p10, p12, p13), after the
  app's Back (not taken for p13) and after the browser's back and
  forward (`web.txt`), in Playwright's Chromium on macOS; in
  the widget tests, as Android and as iOS, Back sent no title at all
  (`flutter_test.txt`). Framework source read: `widgets/title.dart` calls
  `SystemChrome.setApplicationSwitcherDescription` in `initState` and in
  `didUpdateWidget` when its title or colour changed, and at no other
  time; the screen under a pushed route keeps its state and its widget,
  so nothing calls it again when the route above it pops. The web engine
  writes the label to `document.title` (source read:
  `platform_dispatcher.dart`).
- WCAG: 2.4.2 Page Titled, on the web, under S06's reading of each
  screen as a page (its spec, section 3). As written, an app at one
  address can be one page; Understanding 2.4.2 says its title "should
  also be changed dynamically" with the view.
- What happens: a screen opened with a `Title` gives the document its
  title, and Chromium's root web area takes that name. When the screen
  closes, the document keeps it: the example screen under S06's
  `good-material`, titled "Material screen title - Flutter A11Y
  Techniques" when it opened, is shown under the title "Orders" after
  Back. The same holds for this app's own screens, which each have a
  `Title` (`lib/app/widgets.dart`, `PageScaffold`): the catalog, "Flutter
  A11Y Techniques", opened S06's technique screen, "Screen and page
  titles - Flutter A11Y Techniques", and after the app's Back the catalog
  kept that title (`docs/evidence/probes/s06/web_back.txt`, the release
  app build in Playwright's Chromium on macOS); the example screens under
  S06's screens as above. No other screen of the app was tried. On Android `Title` sets the app's task label in
  Recents (source read: `PlatformPlugin.java`); what that label is after
  Back was not measured. On iOS `Title` does
  nothing (source read: `FlutterPlatformPlugin.mm`).
- Why it matters: after Back, the document's title, which a browser
  shows in its tab, and the page's name in Chromium's accessibility tree
  name a screen that is not shown. What a screen reader said of the
  page's name after Back, and the titles in the browser's history, were
  not measured.
- Workaround: none in the SDK. No documented parameter of `Title`,
  `MaterialApp` (`title`, `onGenerateTitle`), or the routes sets the
  title again when a route pops. A `NavigatorObserver` or a `RouteAware`
  that calls `SystemChrome` on a pop would be a mechanism of the
  project's own, which the owner's rule does not allow; it is not built.
  So the web is a limitation in S06 (`PlatformStatus.limitation`).
- Upstream issue: not searched yet (D25).

## FL-301

**`CupertinoNavigationBar`'s title names no route: on Android the pane title is a space, and TalkBack is not told the screen's name.**

- Status: Confirmed, Flutter 3.47.5: asserted by S06
  `bad-cupertino-unnamed` in the widget tests (no node names the route),
  the Android tree test (the pane title a single space), the TalkBack
  transcript, and the web tree test (Playwright's Chromium on macOS, with
  `navigator.platform` left as "MacIntel" and set to "Linux x86_64"
  before load); `good-cupertino`, the same
  bar with `Semantics(namesRoute: true)` round its middle, is the
  positive control on each. Found in the S06 probe (p05, p06; p08 with
  `namesRoute`). Framework source read: `cupertino/nav_bar.dart` wraps
  the middle and the large title in `Semantics(header: true)` with no
  `namesRoute`, where `material/app_bar.dart` sets `namesRoute` on its
  title for Android, Fuchsia, Linux, and Windows.
- WCAG: none as written: the title is there, shown, and a header. It
  misses S06's R5, an announcement of the title, which the Android
  Compose reference repository gives through the screen's pane title.
- What happens: Android's engine sets the FlutterView's pane title to the
  route's name, the label of the first node with `namesRoute` in the last
  route, or to a single space where there is none (source read:
  `AccessibilityBridge.java`, `onWindowNameChange`). With the bar's
  middle (p05) or large title (p06) it is " ", and TalkBack, when the
  screen opened, spoke an empty utterance and then "Back", "Button"
  (`android-tree.txt`, `android-talkback.md`). With `namesRoute` (p08)
  the pane title is "p08 Orders". On the web, in Playwright's Chromium on
  macOS, no element describes the route, with `navigator.platform` left
  as "MacIntel" or set to "Linux x86_64"; with `namesRoute` it is
  described by the title ([FL-304](#fl-304)). A browser that really runs
  on Linux or Windows was not tried here; CI's web tests run on Linux. On iOS VoiceOver did not say the title when the
  screen opened with or without it ([FL-302](#fl-302)).
- Workaround, in the SDK: `Semantics(namesRoute: true)` round the
  middle's text, the documented property, as S06 `good-cupertino` does.
- Upstream issue: not searched yet (D25).

## FL-302

**On iOS VoiceOver is not told a screen's title when it opens: its cursor goes to the screen's first control.**

- Status: Confirmed, Flutter 3.47.5, iOS 27.0: asserted by S06's iOS
  VoiceOver test for every example. Found in the S06 probe (`ios.txt`,
  `ios-round1.txt`, p01 to p13). Framework source read:
  `material/app_bar.dart` leaves `namesRoute` unset on iOS and macOS;
  the iOS engine posts `UIAccessibilityScreenChangedNotification` with
  the route's name, nil where no node names it, then
  `UIAccessibilityLayoutChangedNotification` with the first focusable
  node (`accessibility_bridge.mm`).
- WCAG: none as written; 2.4.2 asks for a title, not for an
  announcement. S06's R5, the title said as a screen opens, comes from
  the Android Compose reference alone and is not a requirement on iOS
  (the principal's decision, S06's spec, section 8); iOS applies there.
- What happens: after a double tap at the button that opens the screen,
  `currentSpeech()`, read every 0.15 s for eight seconds in the probe and
  six in the test, gave the button's own utterance and then only "Back
  Button" for a Material screen, or "Button" for a Cupertino one
  ([FL-303](#fl-303)): the cursor on the first control. The title was
  never among the reads, also where `Semantics(namesRoute: true)` names
  the route (p07, p08). One move forward reads it, "Orders Heading" when
  it has `headingLevel` (p09), "Orders" when it has not (p01): the
  header alone is not a heading for VoiceOver ([FL-003](#fl-003)). An
  utterance shorter than one read's interval could be missed by these
  reads; nothing shorter was seen.
- Why it matters: a VoiceOver user learns the screen's name only by
  moving to it.
- Workaround: none in the SDK. `namesRoute` did not change what was heard.
- Upstream issue: not searched yet (D25).

## FL-303

**`CupertinoNavigationBarBackButton` is two buttons: the one that takes the tap has no name.**

- Status: Confirmed, Flutter 3.47.5: asserted by S06 `good-cupertino`
  and `bad-cupertino-unnamed` in the widget tests, the iOS tree and
  VoiceOver tests, and the web tree test (where the Back button is
  located as the first of two), with Material's Back as the positive
  control. Found in the S06 probe (p05, p06, p08). Framework source read:
  `cupertino/nav_bar.dart` builds a `CupertinoButton`, which has the tap,
  round a `Semantics(container: true, excludeSemantics: true, label:
  'Back', button: true)`, which has the name and no action.
- WCAG: 4.1.2 Name, Role, Value, as written ("the name and role can be
  programmatically determined"), by platform, as measured:
  - iOS: fails. The element that takes the tap is a button with no
    label, and VoiceOver stops on it and says only "Button"; that a
    second element is labelled "Back" does not name it.
  - Web (Chromium and WebKit, Playwright's builds): not failed. Both
    elements have the button role and are named "Back" in Chromium's
    tree (the outer one by its content), and VoiceOver read "Back
    button" in both browsers as the two Cupertino screens opened; in
    Chromium it added "group" and its help for a group, in both
    recordings (`docs/evidence/S06/voiceover-web.md` and
    `docs/evidence/probes/s06/voiceover-web-round1-fail.md.txt`, the
    Cupertino `-opening` rows, recorded and not judged).
  - Android: not shown to fail. The node TalkBack read, "Back", has its
    name and the `Button` class; it has no click action, which 4.1.2
    does not ask about. Whether TalkBack ever stops on the unnamed
    clickable node was not measured: in the walk it went to "Back".
  - Widget tests: a test-framework finding, not a platform's.
- What happens:
  - Widget tests: a node with the tap action and no label, which fails
    `labeledTapTargetGuideline`, and a button node named "Back" with no
    action.
  - iOS: two buttons, one labelled "Back" and one with no label. When the
    screen opened, VoiceOver's cursor went to the unnamed one and said
    "Button"; one move forward said "Back Button" (`ios.txt`, p05, p06,
    p08). A double tap at the labelled one's place went back.
  - Web: two elements with the button role, the outer one focusable and
    tappable, the inner one with the text "Back"; in Chromium both are
    named "Back", the outer by its content (`web.txt`, round 3's strict
    locator found two).
  - Android: one node named "Back", a `Button` with no click action,
    which TalkBack read as "Back", "Button" with no "Double-tap to
    activate", where it said that for Material's Back
    (`docs/evidence/S06/talkback-android.md`, the Cupertino `-opened`
    rows; the probe's p05, p06, p08); and a clickable node with no
    name, as S06's Android tree test asserts.
- Workaround: none tried. S06 `good-cupertino` keeps the bar's own
  button, so that good example has this framework defect on iOS, and its
  spec, doc, and code say so; its widget test skips the labelled tap
  target guideline on the opened screen and asserts this instead.
- Also in I14 (2026-12-24): `good-cupertino` has the same bar. On Android
  its unnamed outer button is the one that takes keyboard focus: I14's
  Android key test has to look inside it for the name.
- Upstream issue: not searched yet (D25).

## FL-304

**On the web a route is a generic element with no role, described by its title only where a node names the route, which `AppBar` does not when `navigator.platform` reports a Mac.**

- Status: Confirmed, Flutter 3.47.5, Playwright's Chromium on macOS:
  asserted by S06's web tree test, with `navigator.platform` set before
  load to "MacIntel" and to "Linux x86_64". Found in the S06 probe
  (`web.txt`: p01 to p13 with the platform as it is, "MacIntel"; p01,
  p05, p09, p13 with it set to "Linux x86_64"). A browser that really
  runs on Linux, as CI's does, or on Windows, was not tried here. Framework source read: the web engine gives a
  node with `scopesRoute` the `SemanticRoute` role, which sets no ARIA
  role, and points `aria-describedby` at a descendant with `namesRoute`
  (`semantics/route.dart`); Flutter takes the web's platform from
  `navigator.platform`, and `AppBar` sets `namesRoute` only on Android,
  Fuchsia, Linux, and Windows.
- WCAG: none on its own: the document's title is the web's screen title
  (R4), and this is about the route's element.
- What happens: with "MacIntel", no route element has
  `aria-describedby` with a Material `AppBar` (p01, p09), and one does
  with `namesRoute` set by hand (p07, p08). With "Linux x86_64",
  `AppBar`'s route is described by its title (p01, p09, p13). Where it is, Chromium's tree has a generic node with
  no name whose description is the title; no route is a `dialog`, a
  `region`, or any landmark. A screen is not a region a screen reader
  can move to. Named-route landmarks on the web are said to come with
  Flutter 3.50 (S06's issue); the pin is 3.47.5, and nothing of 3.50 was
  measured. VoiceOver on the web, opening `good-cupertino`'s screen,
  whose route is described with either `navigator.platform`, did not
  read the description in either recording, in Chromium or WebKit
  (`docs/evidence/S06/voiceover-web.md`, and the first, failed round,
  `docs/evidence/probes/s06/voiceover-web-round1-fail.md.txt`; the
  opening rows, recorded and not judged); nothing else was measured of
  it. Those recordings ran with `navigator.platform` as it is on the
  Mac, so `good-material`'s route was not described in them.
- Upstream issue: not searched yet (D25).

## FL-305

**On Android a screen that changes inside one route, such as a `NavigationBar`'s destinations, keeps the pane title of the first.**

- Status: Confirmed, Flutter 3.47.5, Android 17: the S06 probe (p10,
  `android-tree.txt`), and asserted by I15's Android test
  `eachScreenInTheTreesOrder`, which expects the pane title "Home" on every
  screen and fails when it follows the destination. Framework source read:
  Android's engine sets the pane title only when the routes on the
  screen change (`AccessibilityBridge.java`, the route check before
  `onWindowNameChange`), not when the name of the shown route changes.
- WCAG: none as written; it misses S06's R5 for each destination.
- What happens: p10's `AppBar` title and `Title` follow the selected
  destination. After "p10 Settings" was pressed, the pane title was still
  "p10 Inbox"; on the web the document's title became "p10 Settings"
  (`web.txt`). TalkBack, after the press, said only "selected"
  (`android-talkback.md`). On iOS, after a double tap at the destination,
  VoiceOver's reads gave nothing new in eight seconds, and one move
  forward read "p10 Settings", the new title (`ios.txt`).
- The same in I15 (`docs/evidence/probes/i15/`): with a `NavigationBar`
  and a `BottomNavigationBar` whose page changes in place (p01, p13), the
  pane title was still the first page's after the second was opened.
  TalkBack's focus stayed on the destination, and
  it said "Orders Tab 2 of 3 / selected". With each destination a route of
  its own, `Navigator.pushReplacement` (p19, p26), the pane title was
  "Orders" and TalkBack said it, and its focus went to the app bar's Back.
  So the two ways differ in what they lose: the title, or the user's place
  in the bar. VoiceOver on iOS did the same with its focus, and said no
  title either way.
- Workaround: none tried.
- Upstream issue: not searched yet (D25).

## FL-310

**On iOS a list made with the list roles is a container of no particular kind, where a native list is a table or a collection view of cells; nothing gives it a list's type, and VoiceOver says nothing about it.**

- Status: Confirmed, Flutter 3.47.5, iPhone 17 simulator, iOS 27.0, from
  the XCUITest element hierarchy (one snapshot of the app, read depth
  first, every element with its type; `docs/evidence/probes/s08/ios-tree.txt`,
  captured with `ProbeS08TreeUITests.swift.txt` by `ios_tree.sh.txt`) and
  VoiceOver's walks. iOS engine source read
  (`shell/platform/darwin/ios/framework/Source/SemanticsObject.mm`,
  `FlutterSemanticsScrollView.mm`): nothing reads a node's role, and no
  element is given an `accessibilityContainerType`. Asserted by S08's iOS
  VoiceOver walks, which expect no word about a list.
- What a native list exposes (`ios-tree.txt`, the native comparison app
  `NativeLists.swift.txt`, a separate app, never part of the Runner): a
  UIKit `UITableView` of three rows is an element of type table (XCUITest
  type 26) holding three cells (type 75), each holding the row's static
  text; a SwiftUI `List` of three `Text` rows is a collection view (type
  32) holding three cells, each holding the row's text. A `UIStackView` of
  three labels is the three static texts and no container of its own
  kind.
- What Flutter exposes:
  - The list roles round a `Column` (S08 `good-bulleted`; `good-numbered`
    and `good-cupertino` the same): an element of type other (type 1),
    with no label, holding four children: an element of type other at the
    list's frame, with no label (`good-cupertino`: labelled "Groceries" by
    its header), then the three items as static texts (type 48). The iOS
    engine gives every semantics node with children a container of this
    kind; the type says nothing of a list.
  - `good-material`: the same container, holding the list's own element,
    then for each list item a container of type other holding an element
    for the item and the tile's button (type 9).
  - The same lines with no list role (S08 `bad-no-list`): the three static
    texts as siblings of the "Example" heading, with no container round
    them.
  - VoiceOver, moving forward, read each item by its text alone in every
    case: "Milk", "Eggs", "Bread", no "list", no size, no place
    (`docs/evidence/S08/voiceover-ios.md`; the probe's `ios.txt`). The
    native `UITableView` and SwiftUI `List` were read the same way
    (`ios-native.txt`): VoiceOver's moving forward says nothing of a
    list for them either, so speech is not what tells them apart. Their
    tree does: a table or a collection view of cells, where Flutter's is
    a container of no kind.
- What VoiceOver can say for a list: in Safari on the same simulator, for
  a plain HTML `ul`, "List start 1 of 3", "2 of 3", "3 of 3 List end"; for
  a `dl`, "Term" and "Description" (`ios-round2.txt`; the service returned
  each item's text twice).
- Why it matters: on iOS the platform's own lists are a table or a
  collection view of cells, a relationship assistive technology can read
  from the tree. A Flutter list gives only a grouping that any node with
  children gets: the items are together, but nothing says that they are a
  list, its rows, or its size. 1.3.1 asks that the relationship be
  programmatically determinable or available in text; S08's bullets are
  drawn, so they give no text.
- WCAG: 1.3.1 Info and Relationships, on iOS: the list relationship that a
  native list exposes cannot be given. The same lines with no list role
  (`bad-no-list`) have no container at all.
- Workaround: none in the SDK. `SemanticsRole.list` and `listItem` have no
  effect on iOS, and no documented parameter gives an element a table or
  collection type.
- The same in F14 (2026-12-19), for a list named by its visible label
  (`Semantics(role: SemanticsRole.list, label:)`): an element of type
  other with the label, its frame round the items, then the items; F14's
  iOS tree test asserts no table and no collection view. VoiceOver read
  the label, then each item by its name and its own role, with no word of
  a list or of choosing several ([FL-650](#fl-650); the F14 probe's
  `ios.txt`).
- Upstream issue: not searched yet (D25).

## FL-311

**On Android a list made with `SemanticsRole.list` says "In list" and "Out of list", but not how many items it has or where an item is.**

- Status: Confirmed, Flutter 3.47.5, Android 17 emulator. Asserted by
  S08's Android tree test (`noItemHasCollectionItemInformation`) and its
  TalkBack walk, written to fail when the count or the place is said.
  Engine source read: `RoleConfiguratorFactory.java` gives the list role
  the class name `android.widget.ListView` and nothing else;
  `BaseRoleConfigurator.java` sets `CollectionInfo` only from a node's
  `scrollChildren` (a scroll view's child count), and `CollectionItemInfo`
  only on the child of a node with implicit scrolling
  (`AccessibilityBridge.shouldSetCollectionInfo`,
  `shouldSetCollectionItemInfo`).
- What happens: the list's node is an `android.widget.ListView` with no
  collection information, and its items are plain `View`s (`android-tree.txt`,
  p03). TalkBack, with focus moved to each item in turn, said "p03 Milk /
  In list", then "p03 Eggs", "p03 Bread", and "Out of list" with the line
  after it (`android-talkback.md`). A native `ListView` of three items
  said "n01 Milk. 1 of 3. In list. 3 items", then "2 of 3" and "3 of 3"
  (the native comparison, `ProbeNativeActivity.kt.txt`, n01). The Android
  View reference's own unnumbered list, a `LinearLayout` given
  `CollectionInfo` by an `AccessibilityDelegate` (n02), said "• n02 Milk.
  In list. 3 items", and its numbered list, with `CollectionItemInfo` on
  each item as well (n03), "1. n03 Milk. 1 of 3. In list. 3 items"
  (`android-talkback-round2.md`). Flutter's
  own `ListView` of the items, which the web does not expose as a list
  (FL-312), gives Android the size: "In list. 3 items" when it is laid out
  whole inside the page (p06, `shrinkWrap`), and the place as well, "1 of
  3. In list. 3 items", when it has a height of its own and does not need
  to scroll (p07).
- Why it matters: the Android reference repositories' list semantics give
  the number of items and, with `CollectionItemInfo`, each item's place
  ("1 of 3"); a Flutter list made with the role gives the start and the
  end only.
- WCAG: none claimed. That it is a list, and where it starts and ends, is
  programmatically determinable; the count and the place are what the
  platform adds.
- Workaround: none that keeps the web's list. A `ListView` gives the count
  on Android but no list on the web, and the two cannot be put together:
  a list item inside a `ListView` fails the framework's check (FL-312,
  FL-314).
- The same in F14 (2026-12-19), for a list named by its visible label
  (`Semantics(role: SemanticsRole.list, label:)`): the list is read
  "Toppings, choose any / List", the first item adds "In list Toppings,
  choose any", and the elements before and after it "Out of list Toppings,
  choose any"; no count and no place (`docs/evidence/F14/talkback-android.md`,
  asserted whole). The Android tree test asserts that the named list has
  no collection information. A `ListView` gives collection information,
  but its selection mode is always none, and an item's
  `CollectionItemInfo` is not selected even on a selected tile
  ([FL-650](#fl-650), F14 probe p09 and p11).
- Upstream issue: not searched yet (D25).

## FL-312

**On the web a scrolling list (`ListView`, `SliverList`) is not a list, and the list role cannot be put round one.**

- Status: Confirmed, Flutter 3.47.5, Chromium. Asserted by S08
  `bad-lazy-list` in `web_tests/s08_list_semantics.spec.js`, written to
  fail when a list role appears. Found in the S08 probe
  (`docs/evidence/probes/s08/web.txt`, `flutter_test.txt`). Framework
  source read: no widget of the SDK sets `SemanticsRole.list` or
  `listItem` (searched in `packages/flutter/lib`); `semantics.dart`,
  `_semanticsListItem`, requires a list item's parent node to have the
  list role.
- What happens: a `ListView`, built lazily (p08) or not (p06, p07), a
  `ListView.separated` (p20), and a `SliverList` (p19) are `flt-semantics`
  elements with no role, or `role="group"` where the list has a height of
  its own (p07, p08), and
  their items are plain text. `Semantics(role: SemanticsRole.list)` round
  one, with `listItem` round each item (p09, p10), is a list in the web's
  release build, but the items' parent node is the scroll view's own
  node, not the list, so the framework's check fails: "Semantics node 8
  has role SemanticsRole.listItem, but its parent node 11 doesn't have the
  role SemanticsRole.list" (widget tests, `flutter_test.txt`), and in a
  debug build on Android and iOS the screen's semantics never arrived
  (FL-314). The list role round a `ListView` with no list items (p27)
  passes the check, and is a list whose children are not list items.
- Why it matters: a list long enough to need a lazy `ListView`, the
  widget the Flutter documentation gives for long lists, cannot be a list
  on the web. With FL-011 the page also holds only the items near the
  view: 13 of 30 when p08 opened, 18 to 30 after it was scrolled to the
  end. VoiceOver on the web, moving with `next()` through S08
  `bad-lazy-list`, read no list role; how far it went varied between
  recordings in both browsers, Chromium 13, 30, 22, 30, 20, 13 and WebKit 13, 21, 30, 13,
  the cause not found ([FL-011](#fl-011)).
- WCAG: 1.3.1 Info and Relationships, on the web: a list shown as a list
  is not programmatically a list.
- Workaround: none in the SDK. For a list short enough to lay out whole,
  the list role round a `Column` (S08 `good-bulleted`).
- Upstream issue: not searched yet (D25).

## FL-313

**On Android a list that scrolls says nothing about a list, and once scrolled its items report the wrong place.**

- Status: Confirmed, Flutter 3.47.5, Android 17 emulator. Asserted by S08
  `bad-lazy-list` in `S08ListSemanticsTest.kt`
  (`badLazyListGivesTheWrongRowOnceScrolled`) and its TalkBack walk,
  written to fail when the list is announced or the rows are right. Engine
  source read: `BaseRoleConfigurator.configureCollectionItem` takes an
  item's row from its index among the scroll view's children that are
  there now (`childrenInTraversalOrder.indexOf`), not from its index in
  the list.
- What happens: a `ListView.builder` of 30 items in a box 200 high (p08)
  is an `android.widget.ScrollView` with `CollectionInfo` 30 by 1, its
  items `View`s with `CollectionItemInfo`. TalkBack, with focus moved to
  each visible item, said only the item's text: no "In list", no number
  of items, no place (`android-talkback.md`, p08). The same list with a
  height that holds all of it (p07, three items, not scrolling) said "1 of
  3. In list. 3 items". After the list was scrolled forward with
  `ACTION_SCROLL_FORWARD`, item 9 reported row 7, and item 26 row 7
  (`android-tree.txt`, p08, steps 2 and 6): the row is the item's place
  among the nodes the list holds at that moment. After three steps
  forward, TalkBack read items 14 to 19 by their text alone, as before
  (`android-talkback-round2.md`).
- The native comparison (n04, `ProbeNativeActivity.kt.txt`): a native
  `ListView` of 30 items in a box that scrolls is an
  `android.widget.ListView`, scrollable, with `CollectionInfo` 30 by 1
  (`android-tree-round2.txt`), and TalkBack said "n04 Item 1. 1 of 30. In
  list. 30 items", "2 of 30", and after three steps forward "n04 Item 10.
  10 of 30. In list. 30 items", "11 of 30": the right place, and the list
  announced. So a scrolling list is announced on Android, and Flutter's is
  not. Why TalkBack is silent for Flutter's was not found; its class,
  `ScrollView` where the native one is `ListView`, is one difference.
- WCAG: 1.3.1 Info and Relationships, on Android: TalkBack is given a
  collection with wrong rows, and says nothing of the list.
- Workaround: none in the SDK.
- Upstream issue: not searched yet (D25).

## FL-314

**A list item whose parent node is not a list fails the framework's own check, and in a debug build no semantics are sent for the screen.**

- Status: Confirmed, Flutter 3.47.5. Framework source read:
  `semantics/semantics.dart`, `_semanticsListItem`. Measured in the S08
  probe: a list item with no list round it (p05), and list items inside a
  `ListView` with the list role round it (p09, p10), threw the check in
  the widget tests (`flutter_test.txt`); on Android 17 and iOS 27.0, debug
  builds, those screens' elements never reached the accessibility tree
  (`android-tree.txt`, `ios.txt`: "did not open"). In the web's release
  build, where the check does not run, they were list items (`web.txt`).
  The same check, for the progress bar role, is
  [FL-258](#fl-258).
- What it means: the check is right that a list item belongs in a list,
  but the parent it looks at is the node directly above the item, which
  a scroll view, or any widget that makes a node of its own, can put in
  between. A list item cannot be put inside a `ListView` at all (FL-312).
- Workaround: put the list role directly round the widget that lays out
  the items, with nothing that makes a node between them (S08's good
  examples). S08's widget tests check that no good example throws.
- Upstream issue: not searched yet (D25).

## FL-315

**On the web a list item whose text is merged into it has the text only as its `aria-label`, and VoiceOver read it as "empty group".**

- Status: Observed, Flutter 3.47.5: one recording, VoiceOver on macOS
  27.2.1 in Playwright 1.65.0's Chromium and WebKit builds (WebKit is not
  Safari itself), 2026-11-26
  (`docs/evidence/probes/s08/voiceover-web-round1-fail.md.txt`). The
  element is asserted in `web_tests/s08_list_semantics.spec.js`, written
  to fail when the item holds its text.
- What happens: `Semantics(role: SemanticsRole.listItem)` round a `Text`
  (S08 `good-bulleted`, `good-numbered`, `good-cupertino`) is
  `<flt-semantics role="listitem" aria-label="Milk">` with no child
  element and no text inside it (the web tree test; the probe's
  `web.txt`, p03). Chromium's tree names the item "Milk" from the label.
  VoiceOver, moving with `voiceOver.next()`, read each such item as "Milk
  empty group (1 of 3) 1 of 3", in both browsers. A list item that is a
  merged `ListTile`, with `tabindex="0"` and the same `aria-label`
  (S08 `bad-tile-in-item`), was read as "Milk group (1 of 3) 1 of 3". A
  list item holding a tile's button element of its own (S08
  `good-material`) was not a stop: WebKit read the button, "Milk button 1
  of 3" (Chromium quit during that walk and gave no reading).
- Not measured: what VoiceOver says for a plain HTML `li` in the same
  browsers (the plain HTML lists were read only in Chromium's tree, where
  an `li` holds its text and a list marker, and in Safari on iOS, where
  VoiceOver read "• ul Milk … List start 1 of 3"). So whether "empty group"
  comes from the item having no content, or from something else, was not
  found; what was measured is the element and what was said.
- Why it matters: a user hears that an item with text is an empty group,
  and its place twice.
- WCAG: none claimed. The item's name, its role, and its place are
  conveyed; the extra words are noise, not a missing relationship.
- Workaround, recorded in Chromium only: `explicitChildNodes: true` on the
  list item, which I16 Breadcrumb uses for its current page, the last item of
  a list whose other two hold buttons. The text is then an element inside the
  `listitem`, which has no `aria-label` (`docs/evidence/probes/i16/web.txt`,
  p01; the merged one is p02), asserted by `web_tests/i16_breadcrumb.spec.js`
  ("the current page"). VoiceOver said "Watering cans 3 of 3", then "You are
  currently on a selectable list item.", and no "group", in the three examples
  that have the text (2026-12-25, `docs/evidence/I16/voiceover-web.md`). Not
  recorded: WebKit, a list of texts alone, and S08's examples made this way.
  The S08 probe's p26, a `MergeSemantics` row inside the item, is a list item
  holding a text element too (`web.txt`); what VoiceOver says of it was not
  recorded.
- Upstream issue: not searched yet (D25).

## FL-320

**Off the web Flutter has no named group: a group's name is read as text of its own before its controls, and a control inside is read without it.**

- Status: Confirmed, Flutter 3.47.5, Android 17 emulator and iOS 27.0
  simulator. Found in the S09 probe (`docs/evidence/probes/s09/`,
  fixtures s07 to s11, s14, and s19), and compared there with native
  groups on both platforms (round 3, fixtures n01 to n03 and n11 to n13),
  which screen readers do name. Asserted by the S09 Android tree test
  (`goodNamedGroupIsANodeNamedByTheQuestionHoldingTheButtons`, no container
  title), the S09 TalkBack walk (`s09-good-named-group-on` and
  `-on-direct`, which must not say the group's name), and the S09
  VoiceOver walk on iOS (`good-named-group`), all written to fail if the
  name starts to be given or heard. SDK read: `SemanticsRole` in
  `dart:ui` has no group role, and `SemanticsProperties` has no container
  title.
- WCAG: 1.3.1 Info and Relationships is the criterion; no failure is
  claimed (the native groups below show what is missing, not that the
  criterion requires it), because the question is exposed, in reading order, just before
  the buttons (and on Android as the node that holds them). What is
  missing is a group a screen reader names on the way in, which the iOS
  reference repository requires: "VoiceOver users need to hear the group
  label text spoken when they first focus on a control in a group of
  related controls" (Grouping Controls).
- What happens: the closest Flutter gets to a `fieldset` is a labelled
  node round the controls, `Semantics(container: true, explicitChildNodes:
  true, label:)` (S09 `good-named-group`, F07's and F09's `good-group`);
  `Semantics(container: true)` round the question and the controls gives
  the same tree, the question taking the node as its label (probe s08).
  - Web: a `role="group"` element with the question as its `aria-label`,
    holding the buttons, as a `fieldset` with a `legend` is in Chromium
    (probe `web.txt`, s07, s08, s19, and the "html" lines). The web
    engine gives the `group` role to any node with a label and children
    and no role of its own (source read, `GenericRole`). VoiceOver in
    Chromium and WebKit read F07's group as "Contact me by group" on the
    way in and "end of Contact me by group" on the way out
    (`docs/evidence/F07/voiceover-web.md`).
  - Android: an `android.view.View` named by the question, with the
    buttons as its children, no container title and no pane title
    (`android-tree.txt`). Android 14 added a container title "used to
    group together related controls, similar to HTML fieldset"
    (`AccessibilityNodeInfo.setContainerTitle`, platform documentation;
    what TalkBack does with it is measured below); no Flutter node in the
    probe had one, and the name is not in
    the compiled `AccessibilityBridge` class (its strings were read, not
    its source). TalkBack read the question as a stop of its own, "Kitchen
    light", and each button as "On / Button / Double-tap to activate",
    with no group name, whether focus came to it from the question or
    straight from the line before (`android-talkback.md`, s07 to s11,
    `-direct-on`, and round 2 for s13, s14, and s19); in the S09
    transcript the same with focus moved straight from the "Example"
    heading to "On" (`docs/evidence/S09/talkback-android.md`).
  - Android, native comparison (`ProbeS09NativeActivity.kt.txt`,
    `android-native-tree.txt`, `android-native-talkback.md`; Android 17,
    TalkBack 17.0; each text has the fixture's id before it, "n01 On"): a
    `LinearLayout` whose `AccessibilityDelegate` sets the container title
    "Kitchen light" (n01) is read by TalkBack, with
    focus moved onto "On", as "On. Button. In Kitchen light / Double-tap
    to activate", both from the line before and straight from it; "Off"
    as "Off. Button" with no group name; and the line after as "end. Out
    of Kitchen light". The same container named by its
    `contentDescription` only (n02), and buttons with no group (n03), are
    read "On. Button / Double-tap to activate", as Flutter's are. So
    TalkBack does speak a container title on the way into and out of a
    group, and Flutter sets none. Focus was moved by
    `ACTION_ACCESSIBILITY_FOCUS`; TalkBack's own navigation was not
    measured: neither Alt and Right from `input keycombination` (round 1,
    `android-native-talkback-round1.md`) nor a swipe from `input swipe`
    (round 2) moved TalkBack's focus.
  - iOS: an element of type other named by the question, and the two
    buttons as elements of their own (XCUITest gives no hierarchy, so
    whether they sit inside it was not seen). VoiceOver, moving forward,
    read "Kitchen light", then "On Button", then "Off Button": the
    question as a stop of its own and the buttons without it, the same as
    for plain text above the buttons (`ios.txt`, s07 to s10, s19; and
    `docs/evidence/S09/voiceover-ios.md`, `good-named-group`).
    With VoiceOver on, a tap on "On" (which puts VoiceOver's cursor on
    it) read "On Button" too (`ios-native.txt`, the "flutter
    good-named-group" lines).
  - iOS, native comparison (`NativeGroups.swift.txt`, `ios-native.txt`): a
    UIKit `UIStackView` with `accessibilityContainerType = .semanticGroup`
    and an `accessibilityLabel` (n11), and the iOS reference's SwiftUI
    `HStack` with `.accessibilityElement(children: .contain)` and
    `.accessibilityLabel` (n12), are each read by VoiceOver as "Kitchen
    light On Button" on the way in, moving forward from the line before
    and when the cursor is put straight on "On" by a tap; then "Off
    Button" and the line after, with no word on the way out. Native
    controls with plain text above them and no group (n13) read "On
    Button", as Flutter's do. So iOS has a named group that VoiceOver
    speaks on the way in, and Flutter does not reach it: no parameter of
    `Semantics` sets a container type.
  - A landmark's name is the same (I16, 2026-12-24,
    `docs/evidence/probes/i16/`): `Semantics(role: navigation, label:
    'Breadcrumb')` round a trail is one more stop on Android, on which
    TalkBack says "Breadcrumb" and nothing else (p01), and no stop without
    the name (p08). The same with no role (p09). VoiceOver on
    iOS does the same: "Breadcrumb" as a stop of its own (p01, p09), and no
    stop without the name (p08). I16 keeps the name: it is the only thing
    there that says what the crumbs are. This is the reason for I16's
    limitation on iOS.
- Effect: on Android and iOS a group's controls are read only by their own
  names, where a native group's first control is read with the group's
  name (TalkBack: "In Kitchen light"; VoiceOver: "Kitchen light On
  Button"). "On" and "Off" heard on their own, after focus lands on them by
  touch or from elsewhere, do not say what they turn on. The question is
  heard only by someone who passes over it.
- Workaround: none in the SDK. Naming each control by the question as
  well (`Semantics(label:)` on each, or the question in each button's
  text) would change their names, and is not a group; it is not built.
  On the web the labelled node is the workaround and is what
  `good-named-group` uses.
- How to read this entry: Flutter has not added a group role yet: no way
  to set Android's container title or iOS's semantic group container
  type, which TalkBack and VoiceOver were measured to speak (above).
- Also in I13 (2026-12-25): the radio group's name, "Trail to move", is not
  said with the chosen trail in any of the three good examples, asserted by
  the TalkBack and VoiceOver walks, which hold the whole reading of the trail.
- Round a chart's points (C27 probe, fixture p12): TalkBack, and VoiceOver
  on iOS, read the group's name, "Orders by quarter", as a stop of its own,
  then each point without it. C27 puts a visible title above the chart and
  no group round it.
- The same in C07 (2026-12-24): the name given to a `TabBarView`'s panel,
  "Overview", and the label round a `TabBar`, "Project Fern", are each an
  item of their own on Android and iOS, before what they name (C07's
  Android tree test and `docs/evidence/C07/voiceover-ios.md`).
- Upstream issue: not searched yet (D25).

## FL-330

**A progress indicator merged into a group, by `MergeSemantics` or by a labelled `Semantics` that does not exclude it, puts its value, and its role where the platform has one, on the whole group.**

- Status: Confirmed, Flutter 3.47.5: asserted by S10 `bad-merged` and
  `bad-not-excluded` in the widget, web, Android, and iOS tests and their
  transcripts. Found in the S10 probe (`docs/evidence/probes/s10/`,
  fixtures p01, p02, and p06 to p08), on a rating drawn, as the Android
  reference repositories draw it, with a `LinearProgressIndicator` beside
  the texts "Rating:", "3.4 / 5", and "Reviews: 856". The framework source
  was not read for this.
- WCAG: none claimed as written for the merge itself; see S10's spec,
  section 3, for each example.
- What happens: the indicator alone is a node with the progress bar role
  and the value 68 (3.4 of 5). Merged into the row, the row is one node
  named by its texts, joined with line breaks, with the bar's value 68,
  and with the bar's role on the platforms where Flutter gives one
  ([FL-256](#fl-256): none on iOS).
  - `MergeSemantics` round the row (p02, S10 `bad-merged`):
    - Web: one `role="progressbar"` element, `aria-valuenow` 68,
      `aria-label` "Rating:\n3.4 / 5\nReviews: 856 68": the value is
      appended to the name ([FL-037](#fl-037)), and Chromium names it
      "Rating: 3.4 / 5 Reviews: 856 68" (`web.txt`). VoiceOver read it
      "Rating: 3.4 / 5 Reviews: 856 68 68% progress indicator" in Chromium
      and WebKit, the value twice, and `bad-not-excluded` the same after
      the label (recorded 2026-11-27,
      `docs/evidence/probes/s10/voiceover-web-before-judge-update.md.txt`,
      and the same again on 2026-11-28, `docs/evidence/S10/voiceover-web.md`).
    - Android: one `android.widget.ProgressBar` with the range 0 to 100 at
      68, named "68, Rating:\n3.4 / 5\nReviews: 856" (`android-tree.txt`).
      TalkBack read "68.0.", "68,", and "Rating: 3.4 / 5 Reviews: 856", and
      no role word within its six-second dwell (`android-talkback.md`).
    - iOS: one static text element labelled with the texts, value "68";
      VoiceOver read "Rating: 3.4 / 5 Reviews: 856 68" (`ios.txt`).
  - `Semantics(label:)` round the row, without `excludeSemantics` (p06,
    S10 `bad-not-excluded`), and the same in a `MergeSemantics` (p07):
    the same node with the label first, then the texts, so the rating is
    read twice. A `Semantics` with a label merges the texts and the bar
    under it into its own node; it is not only a label above them.
  - The bar alone left out of `ExcludeSemantics` when every other piece
    is hidden (p08): the replacement node gets the bar's value and role:
    web a `progressbar` named "Rating: 3.4 out of 5 stars, based on 856
    reviews 68"; Android a `ProgressBar` named "68, Rating: …", read
    "68.0. 68, Rating: …"; iOS "Rating: 3.4 out of 5 stars, based on 856
    reviews 68".
- Why it matters: a group made of a bar and its text reads as a progress
  indicator, or with a number that says nothing, where the author meant one
  rating. The `MergeSemantics` documentation warns that merged nodes with
  conflicting semantics "may be nonsensical"; that the role and the value
  of one child become the whole group's is what it means here. The
  Android Compose reference says, of its own grouped row, that the
  indicator "is announced separately in TalkBack, despite the Row's merge
  semantics"; that was not measured here.
- Workaround, in the SDK: replace the group with
  `Semantics(label:, excludeSemantics: true)`, which drops every child's
  semantics (S10 `good-exclude-semantics`), or put every piece, the bar
  included, in `ExcludeSemantics` (S10 `good-hidden-pieces`).
- Upstream issue: not searched yet (D25).

## FL-331

**A change of a node's identifier alone is not sent to the platform: the node keeps the identifier it had.**

- Status: Confirmed by reading the framework source, Flutter 3.47.5;
  measured on the web only. Found while building S10's test witness
  (`docs/evidence/probes/s10/witness_probe.txt`, with
  `witness_probe.spec.js.txt`).
- What happens: `SemanticsNode._isDifferentFromCurrentSemanticAnnotation`
  (`semantics/semantics.dart`) compares a node's label, value, hint,
  flags, actions, role, and more, but not its `identifier`, so a node
  whose only change is its identifier is not marked dirty and no update
  for it is sent. The framework's own tree has the new identifier (S10's
  widget tests read it). On the web, a `Semantics(container: true,
  identifier:)` whose identifier went from `s10-bad-stale-shows-856` to
  `-857` after a tap kept `flt-semantics-identifier="…-856"` in the page,
  in both examples tried; in one of them the label of another node, the
  replacement, did change in the same frame. Android and iOS were not
  measured; by the source the same update is not sent to them either.
- Why it matters: nothing a user meets. A test that finds a node by an
  identifier that changes with the state finds the old one, and can pass
  or fail for the wrong reason. As with
  [FL-259](#fl-259), this is a test finding, kept in the log.
- Workaround: give the node a key that changes with the identifier, so
  that a new node is made (S10's witness: a `ValueKey` of the identifier);
  or change something the comparison does include in the same update.
- Upstream issue: not searched yet (D25).

## FL-340

**A node with no sort key keeps its place by position and splits the keyed nodes round it into runs that are sorted apart.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the S11
  probe (`docs/evidence/probes/s11/`, fixture r08). Asserted on the SDK
  alone by the S11 widget test "FL-340", and by every S11 layer's tests
  of `bad-key-missing`, written to fail when an unkeyed node no longer
  splits the runs. Framework source read: `semantics/semantics.dart`
  (`SemanticsNode._childrenInTraversalOrder`): the children are first put
  in the default order, by position; then each run of neighbours whose
  keys are of the same type and name is sorted, and "groups with null sort
  keys" are not sorted. A node with no key ends the run before it and
  starts a new one.
- WCAG: 1.3.2 Meaningful Sequence, where the order the keys were meant to
  give carries the meaning (S11 `bad-key-missing`, on every platform).
- What happens: in a two-column layout built row by row (r08, and S11
  `bad-key-missing`), every part is keyed in column order but one, the
  right column's title, which sits second by position. The parts before
  it and after it are sorted as two runs, and the title stays second:
  - Widget tests: r08 read A0, B0, A1, A2, A3, B1, B2 (`flutter_test.txt`),
    where every part keyed reads A0 to A3, then B0 to B2 (r06).
  - Web: the elements are in the document in that order
    (`web.txt`, r08 "dom order"), and so in Chromium's tree.
  - Android: the nodes are in the tree in that order, each one's
    traversal-after link to the one before (`android-tree.txt`), and
    TalkBack's own "next" moved in that order
    (`android-talkback-order.txt`, r08).
  - iOS: VoiceOver's own moves (`moveForward()`) went in that order
    (`ios.txt`, "VO r08").
  - S11 `bad-key-missing`: the "Bring" heading is read second, then the
    route's steps and its button, then the list's items with no heading
    before them, in the widget tests, the web tree, the Android tree,
    TalkBack's walk, the iOS tree, VoiceOver on iOS, and VoiceOver on the
    web in Chromium and WebKit (S11's tests and transcripts).
- Why it matters: the documentation of `sortKey` says it "determines the
  position of this node among its siblings", and of `SemanticsSortKey`
  that a node with no key is "ordered using a platform dependent default
  algorithm"; neither says that a node with no key also stops the keys
  either side of it from being compared. A key added to most of a screen's
  parts, as the iOS and Android Compose references do with sort priority
  and `traversalIndex` for the parts that need moving, silently does
  nothing for the parts on the other side of one that was missed.
- Workaround, in the SDK: give every sibling that has to be ordered a key
  (S11 `good-sort-keys`), or, better, a container per group, which needs
  no key (S11 `good-columns`).
- How to read this entry: Flutter has not documented this yet; it is how
  its sort is written.
- Upstream issue: not searched yet (D25).

## FL-341

**A sort key inside `MergeSemantics` does not order the merged node.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the S11
  probe (fixture r09), and noted before in passing in
  [FL-413](#fl-413)'s workaround ("Not inside `MergeSemantics`, which
  drops the sort key"). Asserted on the SDK alone by the S11 widget test
  "FL-341", written to fail when a key inside the merge starts to count.
  Why the key is lost was not read in the source.
- WCAG: 1.3.2 Meaningful Sequence, where the key carries the order meant.
- What happens: r09 is r06, every part keyed in column order, with each
  keyed part inside a `MergeSemantics`, as the project's `TestId` puts one
  round a control, and as a `ListTile` or a button merges its own content.
  The keys did nothing, and the parts were read by position, row by row:
  A0, B0, A1, B1, A2, B2, A3, in the widget tests (`flutter_test.txt`),
  in the document's order on the web (`web.txt`), in the Android tree and
  TalkBack's own moves (`android-tree.txt`, `android-talkback-order.txt`),
  and in VoiceOver's own moves on iOS (`ios.txt`, "VO r09"). The same key on a `Semantics(container: true)` round the
  `MergeSemantics` orders it (the SDK-alone widget test; S11
  `good-sort-keys`, whose buttons are keyed outside their `TestId`).
- Why it matters: a key put on a control's own content, such as a
  `ListTile`'s title, or inside a wrapper that merges, is silently lost.
- Workaround, in the SDK: put the key on a `Semantics(container: true)`
  outside the merging widget (S11 `good-sort-keys`).
- Upstream issue: not searched yet (D25).

## FL-350

**A control hidden from the semantics tree keeps keyboard focus, and Enter and Space run it, with no node focused: `ExcludeSemantics`, `Semantics(excludeSemantics: true)`, `Opacity` at 0, `BlockSemantics`, and the deprecated `ignoringSemantics`; on the web the page's focus stays on the element before it.**

- Status: Confirmed, Flutter 3.47.5, in widget tests, on the web
  (Chromium), on Android 17, and on iOS 27.0. Found in the S12 probe
  (`docs/evidence/probes/s12/`, fixtures p03, p04, p13, p15, p18, p23,
  p24; `flutter_test.txt`, `web.txt`, `web-round2.txt`, `android-tree.txt`,
  `ios.txt`); seen first in the S10 probe (p13, a replaced composite that
  took in a button; `docs/evidence/probes/s10/`), and asserted there by S10
  `bad-hides-control` (its spec, section 9, hands the finding to S12).
  Asserted by S12
  `bad-hidden-control` (`ExcludeSemantics`) and `bad-opacity` (`Opacity`)
  in the widget, web, Android, and iOS tests, written to fail if the
  hidden control leaves the keyboard's order or gets a node. Framework
  source read: `ExcludeSemantics`, `BlockSemantics`, and `RenderOpacity`
  (at alpha 0, unless `alwaysIncludeSemantics`) drop semantics and do
  nothing to focus; `ExcludeSemantics`'s documentation says nothing of
  focus. `Offstage` does the same, which is [FL-263](#fl-263).
- What happens, for a `TextButton` inside each (the probe's "Share"):
  - Widget tests: no semantics node for the button; Tab gives it keyboard
    focus, with no node focused, and Enter runs it; so does Space, which
    the probe sent for p03 and p13 (and every S12 test of the two
    examples sends).
  - Web: no element for it. The Tab that gives it Flutter's focus leaves
    the page's focus where it was, on Back: Chromium's tree has Back
    focused and no element for the button (`web-round2.txt`, p03 and
    p13), and Enter (or Space, p03 and p13) then runs the hidden button,
    not Back.
  - Android: no node for it; the node reported as focused stays Back, and
    Enter (or Space, p03 and p13) runs the hidden button.
  - iOS: no element for it; two Tabs (the first is on Back) and Return
    (or Space, p03 and p13) run it.
  - With TalkBack on (Android, the probe's round 2,
    `android-talkback-keys.md`; p03, p13, and p05 for `Offstage`): the Tab
    that gives the hidden button focus is not spoken at all, the Tab
    before it read Back and the Tab after it the next button, and input
    focus stays reported on Back. Probe only; not asserted by a test.
    What VoiceOver says then, on iOS or the web, was not measured.
  - A tap where it is laid out runs it on every platform, drawn or not
    (p03, p04, p13, p15, p23); p18, an `IgnorePointer`, took no tap in the
    widget tests, on the web, and on iOS (on Android the probe made none),
    and p24's tap was not made on the devices (its "Before" line, which the
    tap was placed by, was blocked too).
- In plain HTML, the same markup with `aria-hidden="true"` round a button
  is the same mistake (Using ARIA's fourth rule), but WAI-ARIA 1.2, 7.2,
  has the browser expose "Elements that are currently focused, even if
  the element or one of its ancestor elements has its aria-hidden
  attribute set to true": measured in Chromium, the button is in the tree,
  focused, with its role and name, while it has DOM focus
  (`web-round2.txt`, `html.html.txt`). Flutter has no node to expose.
- What does not do this: `Visibility(visible: false)`, with or without
  `maintainState`, `maintainAnimation`, `maintainSize`,
  `maintainSemantics`, or `maintainInteractivity`, puts its hidden child in
  an `ExcludeFocus` (its documentation, and the source); `ExcludeFocus`
  itself; `IndexedStack`'s children not shown. The keyboard did not reach
  the button in any of them: on all four for p07, p09, p10, p19, p20, and
  p29; in the widget tests and on the web for p06 and p08, where the
  probe sent no key on the devices.
- WCAG, as written: 4.1.2 Name, Role, Value fails: a control that the
  keyboard reaches and operates has no name or role that can be
  determined. 2.1.1 is not failed. For `Opacity` at 0, 2.4.7 Focus Visible
  fails as well: with focus on the hidden button nothing on the screen
  changes (S12's widget test compares the pixels; not measured on a
  device). S12's spec, section 3, gives each example's verdict.
- Workaround, in the SDK: hide no control. To hide something from
  everyone, use `Visibility(visible: false)`, which takes it out of the
  keyboard's order too (S12 `good-visibility`). To hide from the screen
  reader only, hide only what has no control in it (S12 `good-decoration`
  and `good-badge`); where a control must be kept out of both,
  `ExcludeSemantics` round `ExcludeFocus` does it (p20), and a pointer
  still reaches it, as HTML's `inert` would not allow; no example uses
  that.
- How to read this entry: Flutter has not added a way to tell a screen
  reader about a focused control it has hidden, as browsers do for
  `aria-hidden`, nor a widget that hides from the screen reader, the
  keyboard, and the pointer at once while still drawing, as HTML's
  `inert` does.
- Upstream issue: not searched yet (D25).

## FL-351

**`Semantics(hidden: true)` hides a node and everything under it on Android, only the node itself from VoiceOver's moving forward on iOS, and nothing on the web.**

- Status: Observed, Flutter 3.47.5, in the S12 probe only
  (`docs/evidence/probes/s12/`, fixtures p21, a note in
  `Semantics(hidden: true)`, and p22, a `TextButton` in it): widget tests
  (`flutter_test.txt`), the web in Chromium (`web.txt`), Android 17
  (`android-tree.txt`), and iOS 27.0 (`ios.txt`). No S12 example uses it,
  so no test in the repo asserts it. SDK read: `Semantics.hidden`'s
  documentation says hidden elements "cannot gain accessibility focus
  though regular touch. The only way they can be focused is by moving the
  focus to them via linear navigation. Platforms are free to completely
  ignore hidden elements ... Instead of marking an element as hidden it
  should usually be excluded from the semantics tree altogether. Hidden
  elements are only included in the semantics tree to work around platform
  limitations and they are mainly used to implement accessibility scrolling
  on iOS."
- What happens:
  - Widget tests: the node is in the tree with the hidden flag (p21's
    labelled "p21 Note"; p22's with no label, holding the button, which has
    no hidden flag of its own and keeps its tap action).
  - Web: nothing is hidden. p21's note is an element holding its text, in
    Chromium's tree; p22's button is a `role="button"` element in a plain
    element, Tab gives it DOM focus, and Enter and Space run it. No
    `aria-hidden` or `hidden` is written.
  - Android: the node and everything under it are left out of the tree:
    neither "p21 Note" nor "p22 Share" is a node. p22's button still
    takes keyboard focus, with the app's root view reported as focused,
    and Enter and Space run it, as in [FL-350](#fl-350).
  - iOS: both are in the XCUITest tree, the note as static text and the
    button as a button. VoiceOver, moving forward, passed over "p21 Note"
    and read "p22 Share Button": it skipped the flagged node itself, and
    not what is under it. Touch and the rotor were not tried.
- WCAG: none claimed; no example uses it, and the documentation does not
  offer it for hiding content.
- Workaround: none needed for hiding: `ExcludeSemantics` hides the same on
  every platform (S12 `good-decoration`, `good-badge`). The entry records
  that `hidden` is not a way to hide, though its name suggests one.
- Upstream issue: not searched yet (D25).

## FL-360

**`Localizations.override` sets the whole app's language to its own, and nothing sets it back when its screen closes.**

- Status: Confirmed, Flutter 3.47.5: asserted by S16's `bad-override` on
  the web (the tree spec: the page's `lang`, on the screen and after the
  app's Back) and on Android (the tree test: every node's `LocaleSpan`, on
  the screen and after Back). Found in the S16 probe
  (`docs/evidence/probes/s16/`): p03, p07, p14, and p25 on the web in
  Playwright's Chromium and WebKit on macOS (`web.txt`, and `web_nav.txt`
  for the browser's Back), and on the Android 17 emulator
  (`android-tree.txt`, the "nav" rows; `android-talkback-log.txt`). On iOS
  by VoiceOver's words, in S16's iOS VoiceOver test (iOS 27.0 simulator):
  on `bad-override`'s screen the English title and the "Example" heading
  were read with French role words, "Localizations.override En-tête" and
  "Example En-tête", where every other example's are read "… Heading"
  (asserted by the test, whose passing transcript shows only what follows
  the heading; the readings in full in its first run's transcript,
  `docs/evidence/probes/s16/voiceover-ios-round1-fail.md.txt`, which failed
  only because it expected a Back stop that no walk read); the probe's walks had met no role
  word. What the screen under it is on iOS after Back was not measured.
  Framework source read: `_LocalizationsState`'s `locale`
  setter (`widgets/localizations.dart`) calls
  `PlatformDispatcher.setApplicationLocale` every time the state loads a
  locale, for every `Localizations`, the ones `Localizations.override`
  makes as well as the app's own (`isApplicationLevel` changes only the
  `Semantics` it builds). Nothing calls it when one is disposed. The
  engines take the call as the app's language: the web writes it to the
  page's `lang` (`full_page_embedding_strategy.dart`), Android makes it
  the default locale of every node (`AccessibilityBridge.setLocale`), and
  iOS the language of every element with none of its own
  (`accessibility_bridge.h`, `GetDefaultLocale`).
- WCAG: 3.1.1 Language of Page, wherever the app is in a language other
  than the override's; 3.1.2 Language of Parts on the screen with the
  override.
- What happens: a screen that marks a French passage with
  `Localizations.override(locale: Locale('fr'))`, in an app whose
  language is en-US, sets the app's language to French. On the web the
  page's `lang` becomes `fr`, so the screen's English title, its English
  lines, and the passage all match `:lang(fr)`; on Android every node's
  content description has a `LocaleSpan` fr, and TalkBack logged
  `locale=fr` with the screen's English texts and its Back button; on iOS
  VoiceOver reads the screen's English headings with the French role word,
  "En-tête". When
  the screen closes, the language stays French: after Back the screen
  under it (the probe's p01, S16's technique page) is French on the web
  and on Android (iOS not measured). A new start of the app (a page load, a new Android
  activity) is English again. A screen with `localeForSubtree` (the
  probe's p05) changes nothing outside its node.
- Effect: one marked passage makes the rest of the app, English, read as
  French, for as long as the app runs.
- Workaround: `Semantics(localeForSubtree:)` round the passage, which
  marks its node and nothing else (S16's `good-passage`). It gives the
  node a language and does not localize the widgets inside it, which
  `Localizations.override` also does; a subtree that needs both has no
  documented way here that leaves the app's language alone.
- Seen again in S17 (Flutter 3.47.5, an Arabic override,
  `Localizations.override` with `GlobalMaterialLocalizations.delegates`;
  `docs/evidence/probes/s17/`, its `/lang` screen and every fixture), and
  measured on iOS after Back, which S16 did not measure. Asserted by S17's
  web tree spec ("opening good-locale makes the whole page lang="ar", and
  it stays after Back", with a control, `bad-directionality-only`, which
  has no override), by its Android tree test
  (`theOverrideGivesItsLocaleToTheWholeScreen`, with the same control),
  and by its iOS VoiceOver test, which requires the Arabic role words.
  Engine source read besides S16's: Android's
  `FlutterJNI.setApplicationLocale` and `getEffectiveLocale`, and iOS's
  `PlatformViewIOS::SetApplicationLocale`,
  `FlutterViewController.applicationLocale`, and
  `SemanticsObject.accessibilityLanguage`.
  - Web, Chromium (`web.txt`): `html lang="en"` on the English `/lang`
    screen; `lang="ar"` once `/o1`, with its override, had been opened;
    still `lang="ar"` after Back. Every probe page with an override had
    `html lang="ar"`; the two without (o2, o6), `en`.
  - Android 17 emulator (`android-tree.txt`): every node's content
    description has a `LocaleSpan`. On `/lang` "Language check" was `en`;
    on `/o1` the Arabic steps and the English "Before o1", outside the
    override, were `ar`; after Back "Language check" was `ar`. Which voice
    TalkBack chooses for a `LocaleSpan` was not measured; its log shows the
    text only.
  - iOS 27.0 simulator (`ios.txt`, "LANG"): VoiceOver read the English
    button of `/lang` "Open o1 Button" at first, and "Open o1 زر"
    ("button" in Arabic) after `/o1` had been opened and closed: the
    screen under the override is Arabic after Back on iOS too. Inside the
    override VoiceOver says a button's role in Arabic ("السابق زر",
    `ios-round1.txt`). On S17's example screens with the override it read
    the screen's own English title and "Example" heading with "عنوان",
    Arabic for heading, where the screen with no override has "Heading"
    (`docs/evidence/S17/voiceover-ios.md`), as S16's French override gave
    "En-tête". VoiceOver on the web (macOS, Chromium and WebKit,
    `docs/evidence/S17/voiceover-web.md`) said the role words in English
    on the same screens, although the page is `lang="ar"`; which voice it
    used was not measured.
  - In the catalog: opening S17's `good-locale`, `good-number`,
    `bad-fixed-direction`, or `bad-number-mixed` does this to the screens
    shown after it (measured for the screen under it after Back; nothing
    in the source sets it back before the app is restarted). Each of them
    says so on screen: "Once opened, the app is marked as Arabic until
    restarted."
- The same in C27's probe (iOS 27.2 simulator,
  `docs/evidence/probes/c27/ios-language.txt`): the override does not have
  to be on the screen that is shown. A `/` route with two Arabic overrides
  on it, lying under an English screen opened by its URL, made VoiceOver
  say that screen's button as "Switch زر"; with `/` empty it said "Switch
  Button". Later launches did not have it: in the two launches after one
  that had opened an Arabic fixture the button was "Switch Button". The
  launch with the fixture was not itself listened to, so that the override
  ended with that launch is inferred.
- Upstream issue: not searched yet (D25).

## FL-361

**A language set with `localeForSubtree` inside a node that merges its children, such as a `ListTile`'s title, is lost.**

- Status: Confirmed, Flutter 3.47.5: asserted by S16's
  `bad-title-in-tile` in the widget tests (no locale on the tile's node),
  on the web (no `lang`; the tile matches English), on Android (a
  `LocaleSpan` en-US, the app's, over the tile's name), and on iOS by
  VoiceOver's reading ("Français Button", "Español Button", "Deutsch
  Button", the role word in English, where `good-language-menu`'s tiles,
  inside `localeForSubtree`, are read "Français Bouton", "Español Botón",
  "Deutsch Taste"; `docs/evidence/S16/voiceover-ios.md`). Found in the
  S16 probe (`docs/evidence/probes/s16/`, p24: `localeForSubtree` inside
  `MergeSemantics`). Framework source read: a node's locale is the one it
  inherits (`localeForChildren` in `rendering/object.dart`), and
  `SemanticsConfiguration.absorb` takes nothing of a merged child's
  locale or `localeForSubtree`.
- WCAG: 3.1.2 Language of Parts.
- What happens: `ListTile(title: Semantics(localeForSubtree:
  Locale('fr'), child: Text('Français')))` is one node, the tile's, a
  button named "Français", in the app's language. The same holds inside
  `MergeSemantics`, and so inside this project's `TestId`.
- Effect: a control named in another language has the app's language,
  so nothing tells a screen reader to change its voice for it.
- Workaround: put `localeForSubtree` round the control, so that the
  merged node is inside it (S16's `good-language-menu`). On Android and
  iOS, `TextSpan(locale:)` in the title also works, since a part's
  language is kept in the merged label; not on the web
  ([FL-020](#fl-020)).
- Upstream issue: not searched yet (D25).

## FL-370

**A `Directionality` that is not the locale's mirrors the layout and turns Tab right to left, but a screen reader is still given the parts left to right: the order is sorted in the locale's direction.**

- Status: Confirmed, Flutter 3.47.5, all platforms: widget tests, the
  web (Chromium), the Android 17 emulator with TalkBack 17.0, and the iOS
  27.0 simulator with VoiceOver. Found in the S17 probe
  (`docs/evidence/probes/s17/`, fixtures o1, o2, and o6), and seen first
  in S11's probe (r14, r17, and its round 2), where a `Directionality`
  round two columns swapped them on the screen and they were still read
  left first. Asserted by S17's `bad-directionality-only` on every layer
  (the widget tests, also the sort direction of the steps' parent; the
  web tree spec; the Android tree test; the TalkBack walk; the iOS
  VoiceOver walk; VoiceOver on the web, recorded 2026-11-27, read it 3,
  2, 1, Next, Previous in Chromium and WebKit) and by the
  SDK-alone widget tests, each written to fail when the order starts to
  run right to left. Framework source read:
  `SemanticsNode._childrenInTraversalOrder` and `_childrenInDefaultOrder`
  (`semantics/semantics.dart`), `Semantics._getTextDirection`
  (`widgets/basic.dart`), `_LocalizationsState.build`
  (`widgets/localizations.dart`), `ReadingOrderTraversalPolicy`
  (`widgets/focus_traversal.dart`).
- WCAG: 1.3.2 Meaningful Sequence.
- What happens: the framework sorts a node's children by where they are
  on the screen, rows top to bottom and within a row in a text direction:
  the node's own `textDirection`, or that of the nearest node above it
  that has one; with none, in paint order (read in the source). A node
  gets a text direction where it has text of its own (a label, a value, a
  hint, a tooltip) or is given one with `Semantics(textDirection:)`.
  `Localizations` puts a `Semantics(textDirection:)` with the locale's
  direction round all it covers (the whole app, or the part a
  `Localizations.override` covers), so a node with no text of its own,
  such as a screen's or a row's, sorts its children in the locale's
  direction. `Directionality` sets the ambient direction for layout, text,
  and the keyboard's order, and nothing in the semantics tree: below it
  each text is right to left and its row is drawn mirrored, but the
  nodes that hold them sort them left to right.
  - Widget tests (`flutter_test.txt`): in o2 each step is a right-to-left
    node whose parent sorts left to right (the nearest node above with a
    direction is the app's `Localizations`, English); the order is 3, 2,
    1, Next, Previous, and Tab reaches Previous, then Next. With an Arabic
    locale (o1, and an app whose own locale is Arabic) the order is 1, 2,
    3, Previous, Next.
  - Web (`web.txt`): the document's order and Chromium's tree are the
    widget tests', at 412 and 320 pixels wide; Tab is Previous, Next.
  - Android (`android-tree.txt`, `android-talkback.md`): the tree's order
    and the stops of TalkBack's own "next" are the same, 3, 2, 1, Next,
    Previous; Tab is Previous, Next.
  - iOS (`ios-round1.txt`, `ios.txt`): VoiceOver's `moveForward()` went
    3, 2, 1, "التالي Button", "السابق Button"; two Tabs then Space pressed
    Previous, three pressed Next.
- Effect: an app made right to left with `Directionality`, for example in
  `MaterialApp.builder`, looks right to a sighted reader of Arabic and is
  read backwards by a screen reader: the last of a row of steps first,
  "Next" before "Previous". The keyboard and the screen reader go
  opposite ways. On the web Tab can then go round two controls for ever
  ([FL-421](#fl-421)).
- Workaround, in the SDK: give the app a right-to-left locale, which needs
  flutter_localizations: `MaterialApp(locale:, localizationsDelegates:
  GlobalMaterialLocalizations.delegates, supportedLocales:)`. For one part
  of an app, `Localizations.override` does the same for the order, as
  S17's `good-locale` does, but it gives its locale to the whole app for
  assistive technology, and keeps it (S16's FL-360, not yet on main). `Semantics(textDirection: TextDirection.rtl)` round
  the content also sorts it right to left (o6), but that parameter is
  documented as the reading direction of a node's label, value, and hint,
  not as an order, so S17 does not use it.
- How to read this entry: Flutter has not yet made the order a screen
  reader is given follow `Directionality`, only the locale.
- Upstream issue: not searched yet (D25).

## FL-371

**Flutter's text direction reaches no platform's accessibility API: on the web no `dir`, and nothing on Android or iOS.**

- Status: Confirmed on the web, Flutter 3.47.5, Chromium; Android and iOS
  read in the engine's source only, but for Android's scroll actions,
  measured in the I14 probe (below). Found in the S17 probe (`web.txt`,
  "elements with dir", every fixture, at both sizes); asserted by S17's
  web tree spec (no element with `dir` in any example, `html` included),
  written to fail when one appears. Engine source read: the web's
  `SemanticsObject` keeps `textDirection` and nothing reads it
  (`lib/web_ui/lib/src/engine/semantics/`); Android's `AccessibilityBridge`
  reads it into its node and uses it nowhere (two "TODO(ianh): bidi
  support using textDirection", for scrolling); iOS's `SemanticsObject.mm`
  has two "TODO(abarth): Support RTL using _node.textDirection", for
  scrolling.
- WCAG: none failed as measured: each screen reader was given and read
  each label in its logical order (S17's spec, section 7).
- What happens: every Flutter text has a direction in the semantics tree,
  and in a right-to-left locale every node of that part does. On the web
  no element gets `dir`, `html` neither, in an Arabic locale or any
  other. HTML's `dir`, which H56 uses, is how a page tells the browser and
  assistive technology the direction of a text.
- Scrolling on Android, measured in the I14 probe (2026-12-24, fixture
  `d2`, `docs/evidence/probes/i14/android.txt`), which is the engine's
  "TODO" at work: a sideways scroll view in a right-to-left layout, at its
  start, offers Android only "scroll backward". Forward is refused there,
  and backward brings the later cards into view. Left to right (`d1`) it
  offers forward. What TalkBack does with this was not measured.
- Effect: not measured beyond the tree. What a screen reader, or a braille
  display, would do differently with the direction was not measured.
- Workaround: none in the SDK.
- How to read this entry: Flutter has not yet passed text direction to the
  platforms.
- Upstream issue: not searched yet (D25).

<!-- FL-400 to FL-499: Wave 4, focus and keyboard. Entries in this range go below, in id order. -->

## FL-400

**A `CupertinoListTile` with `onTap` takes no keyboard focus, and is not a button on Android and iOS.**

- Status: Confirmed, Flutter 3.47.5. Two separate gaps, each stated below
  with where it was seen. Found in the I01 probe
  (`docs/evidence/probes/i01/`, fixture `k04`). Asserted by the I01 widget
  test "FL-400" (no focus state, no button flag, Tab goes past it),
  written to fail when the tile takes focus or gets the flag. Framework
  source read: `cupertino/list_tile.dart`, which wraps the tile in a
  `GestureDetector` when `onTap` is set and in nothing else: no `Focus`,
  no actions for the keys, no `Semantics(button: true)`. `ListTile` has
  all three, through `InkWell` and its own `Semantics`.
- No keyboard focus, on all three platforms. WCAG 2.1.1 Keyboard. Tab
  went past the tile on the web (Chromium, no `tabindex` on its element),
  on the Android emulator (`adb shell input keyevent`), and on the iOS
  simulator (XCUITest's hardware keys), and in the semantics tree the node
  has no focus state at all (`isFocused` is `Tristate.none`). The tile
  answers a tap, and the `GestureDetector` gives it a tap action, so a
  screen reader can still activate it.
- Not a button, on Android and iOS only. WCAG 4.1.2 Name, Role, Value, on
  those two. The framework sets no button flag on any platform; what each
  platform makes of that:
  - Android: `android.view.View`, clickable, "k04 CupertinoListTile".
  - iOS: static text to XCUITest; VoiceOver reads "k04 CupertinoListTile"
    with no "Button".
  - Web: a button. The engine gives any node with a tap action
    `role="button"` ([FL-006](#fl-006)), and Chromium's accessibility tree
    has a button named "k04 CupertinoListTile". The role is not missing
    there; only the focus is.
- Why it matters: `CupertinoListTile` is the Cupertino row for a list of
  choices or settings, and its `onTap` is documented for making the row act.
  A keyboard or switch user cannot reach a row built that way on any
  platform, and a screen reader user on Android or iOS is not told it is a
  control.
- Workaround, in the SDK: wrap the tile in `FocusableActionDetector` with
  actions for `ActivateIntent` and `ButtonActivateIntent`, and put
  `Semantics(button: true)` around it, as I01 `good-cupertino` does; draw
  a focus ring from `onShowFocusHighlight`, since the tile shows none.
  Verified in the I01 widget, web, Android, and iOS tests: Tab reaches it,
  Enter and Space activate it, and it is a button on all three platforms.
- How to read this entry: Flutter has not added keyboard support or a role
  to `CupertinoListTile` yet. Re-check when the pinned version changes.
- `CupertinoTabBar`'s tabs have the same gap ([FL-854](#fl-854)).
- Upstream issue: not searched yet (D25).

## FL-401

**An `InkWell` with `onTap` is not a button on Android and iOS.**

- Status: Confirmed, Flutter 3.47.5. Found in the I01 probe
  (`docs/evidence/probes/i01/`, fixture `k02`); asserted by the I01 widget,
  Android, and iOS tests of `bad-inkwell-no-role` and heard in its TalkBack
  and VoiceOver on iOS transcripts. Framework source read:
  `material/ink_well.dart`, whose `Semantics` sets `onTap` and nothing that
  gives a role.
- WCAG: 4.1.2 Name, Role, Value, on Android and iOS only.
- What happens: an `InkWell` takes keyboard focus, handles Enter and Space
  (both `ActivateIntent` and `ButtonActivateIntent`), and has a tap action,
  so everything but the role is right: Tab reached it and Enter and Space
  activated it on all three platforms (probe fixture `k02`, and the I01
  tests of `bad-inkwell-no-role`). The framework sets no button flag on
  any platform; what each platform makes of that:
  - Android: `android.view.View`, clickable. TalkBack reads the text and
    "Double-tap to activate", and never "Button".
  - iOS: static text to XCUITest. VoiceOver reads the text alone.
  - Web: a button. The engine gives any node with a tap action
    `role="button"` ([FL-006](#fl-006)); VoiceOver reads "Ridge trail
    button". Not affected.
- Why it matters: the tappable card in the `Card` API documentation is a
  `Card` around an `InkWell`, and the same is a common way to make a
  Material surface tappable. A screen reader user on iOS hears a card with
  nothing to say it does anything; on Android only TalkBack's usage hint,
  "Double-tap to activate", gives it away. Whether TalkBack says anything
  of the kind with its usage hints turned off was not tested.
- Workaround, in the SDK: `Semantics(button: true)` around the `InkWell`
  (probe fixture `k03`: a button on all three platforms), or a `ListTile`
  with `onTap`, which is a button by itself (I01 `good-material`).
- The same in C18 (2026-11-22), as the card of the `Card` documentation:
  `Card(child: InkWell(onTap:, child: …))` with a title and a text is one
  node with a tap action and no button flag. Asserted by C18
  `bad-ink-well` in the widget, Android, iOS, and web tests and its
  transcripts: on Android an `android.view.View`, clickable, that TalkBack
  reads as its text and "Double-tap to activate" (probe fixture p20,
  `docs/evidence/probes/c18/android-talkback.md`); on iOS static text to
  XCUITest, which VoiceOver read as its text alone (`ios.txt`, p20); on the
  web a button. Two things change the workaround for a card: if the
  card's title is a heading, `Semantics(button: true)` round the
  `InkWell` gives a node that is a heading and a button, which on the web
  is a heading only ([FL-262](#fl-262), probe fixture p19); and on the
  web a `ListTile` with `onTap` (C18 `good-tappable`) is a button only
  while its title is not a heading (C18 `bad-heading-button`). On Android
  and iOS it keeps the button role with a heading title: an
  `android.widget.Button` that is a heading (`android-tree.txt`, p06), a
  button to XCUITest (`ios.txt`, p06), read by VoiceOver as "… Button
  Heading" (`docs/evidence/C18/voiceover-ios.md`, `bad-heading-button`).
- The same in C14 (2026-12-09), inside a Material widget:
  `PopupMenuButton(child:)` builds `Semantics(expanded:)` round
  `Tooltip(message: tooltip ?? "Show menu", child: InkWell(...))`
  (`material/popup_menu.dart`, read in the source), so its button is not
  a button off the web: on Android an `android.view.View` that TalkBack
  reads "collapsed. / Sort / Show menu"; on iOS static text, "Sort Show
  menu" to VoiceOver; on the web a button named "Show menu Sort".
  `PopupMenuButton(icon:)` builds an `IconButton`, a button everywhere.
  Asserted by C14 `bad-popup-child` in the widget, Android, iOS and web
  tests and the TalkBack and VoiceOver walks, against `good-popup`.
- The same in C17: the ink well that `CarouselView` lays over every slide
  (FL-862) has a tap action and no button role in the widget tests.
- Upstream issue: not searched yet (D25). This may be intended: `InkWell`
  is an ink response and not a control of a given kind.

## FL-402

**A tap is given up by how far the pointer has moved, not by whether it has left the control.**

- Status: Confirmed in a widget test, Flutter 3.47.5. The gesture code is
  the framework's and is the same on every platform (read in the source:
  `gestures/tap.dart`, `gestures/recognizer.dart`
  (`PrimaryPointerGestureRecognizer`), and `gestures/constants.dart`,
  `kTouchSlop`); it was not measured on a device. Asserted by the I01
  widget tests "FL-402" for `good-material`, `good-cupertino`, and
  `good-custom`, written to fail when either half changes, and by one
  with the touch slop set in `MediaQuery`.
- WCAG: none failed. 2.5.2 Pointer Cancellation asks for a way to abort,
  and moving the pointer far enough is one.
- What happens: `onTap` runs when the pointer is released, unless the
  pointer has moved more than the touch slop from where it was pressed.
  Where the pointer is when it is released is not checked. The slop is
  the device's, which a `GestureDetector` takes from `MediaQuery`
  (`gestureSettings.touchSlop`, which the framework fills from the
  view's `physicalTouchSlop` when the engine reports one: read in the
  source, `gestures/gesture_settings.dart`), and 18 logical pixels
  (`kTouchSlop`) where none is given, as in a widget test. With the slop
  at 18:
  - Pressed 4 pixels inside the control's edge, moved 10 pixels out, and
    released 6 pixels outside it: the control acts.
  - Pressed at its centre, moved 40 pixels sideways, and released still
    over it: the control does not act.
- Effect: someone who presses the wrong control near its edge and slides
  just off it still activates it; to take a press back they have to move
  further than the touch slop, in any direction. What the slop is on each
  device was not measured.
- Workaround: none tried. A control could check the release position
  itself (`onTapUp` gives it) before acting.
- Upstream issue: not searched yet (D25).

## FL-410

**A control's semantics node can be bigger than the area that takes taps, and the tap target guidelines read the node.**

- Status: Confirmed, Flutter 3.47.5. Found in the V13 probe
  (`docs/evidence/probes/v13/`, fixtures `p14`, `p16`, and `p18`), and
  asserted by the V13 widget tests "FL-410", written to fail when the node
  and the area agree or the guideline starts to look at the area.
  Framework source read: `flutter_test/lib/src/accessibility.dart`
  (`MinimumTapTargetGuideline`, which measures `SemanticsNode.rect`
  through its transforms and skips links), `rendering/proxy_box.dart` and
  `widgets/gesture_detector.dart` (`HitTestBehavior`), and
  `rendering/paragraph.dart` (`assembleSemanticsNode`).
- Platforms: Android and iOS, where a tap is taken by Flutter's hit test;
  and `flutter_test`. On the web a click on the node's element is the
  node's ([FL-411](#fl-411)), so there the node is the target.
- WCAG: none failed by this alone. It makes a check of 2.5.8 Target Size
  (Minimum), which counts the area that takes the pointer, wrong in the
  direction that passes.
- What happens: the node's rect is the box of the widget that made it; the
  area that takes taps is wherever the hit test finds a render object that
  answers. They differ in three cases seen in the probe, with an 18 pixel
  icon:
  - `Semantics(button: true)` around `Padding(all: 15)` around a
    `GestureDetector` (padding outside the detector): the node is 48 by 48;
    a tap 2 pixels inside its edge does nothing on Android and iOS.
  - `Semantics(button: true)` around a `GestureDetector` with the default
    `HitTestBehavior.deferToChild` around a 48 by 48 `SizedBox` with the
    icon in a `Center`: the node is 48 by 48; only the icon takes taps,
    because an empty `SizedBox` and `Center` do not answer the hit test.
  - A `TextSpan` with a `TapGestureRecognizer`: its node is its text's box,
    floored and ceiled, plus 4 pixels on each side (56 by 26 on Android and
    the web, 57 by 26 on iOS, for a word whose line is 20 high); a tap 2 pixels inside the node's bottom edge,
    below the text, does nothing on Android and iOS.
  Android's bounds and XCUITest's frames are the node, so TalkBack's and
  VoiceOver's focus outline and any tool that reads the tree show the
  bigger area. `androidTapTargetGuideline` and `iOSTapTargetGuideline` read
  48 by 48 for the first two and pass them, and skip links altogether.
- Why it matters: the guidelines in `flutter_test` are the check most
  Flutter projects have for target size, and they pass a control that
  takes taps only on its 18 pixel icon. Laid out in a row of 48 by 48
  nodes, such controls still pass 2.5.8 by spacing; the harm is that the
  check cannot be trusted, and that a person aiming at the edge of what the
  screen reader outlines misses.
- Workaround, in the SDK: put the padding inside the `GestureDetector`, or
  give it `HitTestBehavior.opaque`, as V13 `good-custom` does; then the
  node and the area are the same box. To test the area, tap at points
  inside and outside the edges, as the V13 tests do on every layer.
- How to read this entry: Flutter has not added a check of where a control
  takes taps to its tap target guidelines yet.
- Upstream issue: not searched yet (D25).

## FL-411

**On the web a click is taken by the element of the node under it, and by its label text where that runs out of the element.**

- Status: Confirmed, Flutter 3.47.5, Chromium on macOS. Found in the V13
  probe (`docs/evidence/probes/v13/web.txt` and `web_round2.txt`) and
  asserted by `web_tests/v13_touch_target_size.spec.js` ("FL-411"),
  written to fail when the label stops taking clicks outside the element.
  Engine source read: `lib/web_ui/lib/src/engine/pointer_binding.dart`
  (`ClickDebouncer`) and `semantics/tappable.dart`.
- Platforms: web. On Android and iOS a tap goes to Flutter's hit test
  (V13 probe).
- WCAG: none failed by this alone.
- What happens: with semantics on, which this app turns on at start on the
  web (`lib/main.dart`), a `pointerdown` on an element marked
  `flt-tappable` is held back, and when the browser's `click` follows the
  engine sends `SemanticsAction.tap` to that element's node and drops the
  pointer events. So a click is the node's wherever the browser finds that
  element under the pointer, whatever Flutter's own hit test would find
  there:
  - a click anywhere in the node acts, also where Flutter's hit test would
    miss ([FL-410](#fl-410)'s first two cases act on a click 2 pixels
    inside their 48 pixel node on the web, and not on Android and iOS);
  - the element's label is its text content, and the element lets it run
    out (`overflow: visible`). The probe's 18 by 18 fixtures (`p04`,
    `p05`, `p11`, `p13`, `p17`, labelled with their ids) and the Next
    button of each V13 bad example, also 18 by 18, took a click 2 pixels
    to the right of their box, where `document.elementFromPoint` still
    finds the button's element; for `p04` and `p13`, 6 pixels to the right
    it no longer did. The link of V13 `good-inline-link`, an `<a>`, took a
    click 2 pixels below its box in the same way. A click 2 pixels below
    an 18 pixel button, and 2 pixels above the link, did not act.
- Why it matters: on the web the area that takes a click is the node's box
  and some of its label text, not what is drawn. The text is not drawn, so
  a click beside a small control can press it with nothing to show it
  would. Whether a label that runs over a neighbouring control takes that
  control's clicks was not tested. A check of target size on the web that
  reads element boxes misses the overflow.
- Workaround: none tried for the overflow. Controls at least 24 by 24 with
  labels that fit them are not affected in V13's good examples.
- How to read this entry: this is how the web engine handles clicks with
  semantics on; Flutter has not made the label text fit its element yet.
- Upstream issue: not searched yet (D25).

## FL-412

**In a desktop browser the Material theme does not pad controls to 48 by 48, and is compact.**

- Status: Confirmed, Flutter 3.47.5. Found in the V13 probe
  (`docs/evidence/probes/v13/web.txt`, `web_round3.txt`, and
  `flutter_test.txt`), and asserted by the V13 widget tests "FL-412" and
  the tests of `bad-zero-padding-web` on every layer. Framework source
  read: `material/theme_data.dart` (`materialTapTargetSize` and
  `VisualDensity.defaultDensityForPlatform`); engine source read:
  `lib/web_ui/lib/ui_web/src/ui_web/browser_detection.dart`.
- Platforms: the web in a desktop browser, measured in Chromium on macOS.
  By the same source the macOS, Linux, and Windows apps are the same; they
  are not built here.
- WCAG: 2.5.8 Target Size (Minimum), on the web in a desktop browser, for a
  control whose own size is under 24 by 24 and that relies on the padding:
  `bad-zero-padding-web`. Default controls stay over it: in the probe an
  `IconButton` was 40 by 40, a `TextButton` 56 by 32, a `Checkbox` 40 by 40.
- What happens: `ThemeData` sets `materialTapTargetSize` to `padded` and
  `visualDensity` to standard on Android, iOS, and Fuchsia, and to
  `shrinkWrap` and compact on macOS, Linux, and Windows. A web build takes
  its platform from the browser: the engine reads `navigator.platform`
  first ("MacIntel" is macOS, unless the device has more than two touch
  points, which is an iPad and so iOS), then the user agent for Android.
  So an `IconButton` with `padding: EdgeInsets.zero` and
  `constraints: BoxConstraints()` is 48 by 48 on a phone and the size of
  its icon, 18 by 18, in a desktop browser. In Chromium with
  `navigator.platform` "Linux armv8l" and an Android phone's user agent the
  platform was Android and the padding came back (48 by 48); with the
  user agent alone it stayed macOS.
- Why it matters: a layout checked on a phone, where the padding hides
  small controls, can be under the minimum in a desktop browser, which
  includes laptops with touch screens. Flutter's guidelines in a widget
  test run as Android unless told otherwise, so they do not see it.
- Workaround, in the SDK: give small controls a minimum size of their own
  (an `IconButton`'s `constraints` or `style.minimumSize`), or set
  `materialTapTargetSize: MaterialTapTargetSize.padded` in the app's
  `ThemeData`; the V13 widget test "FL-412: padded in ThemeData" shows the
  second gives 48 by 48 as macOS. Widget tests can run as a desktop
  platform with `debugDefaultTargetPlatformOverride`, as V13's do.
- How to read this entry: this is Flutter's chosen density for desktop
  platforms, not a fault; it is here because the web gets it from the
  browser's operating system.
- Upstream issue: not searched yet (D25).

## FL-413

**The text around a `WidgetSpan` is one node that leaves the widget out, and the widget's node comes after it.**

- Status: Confirmed, Flutter 3.47.5, with a workaround verified on all
  three platforms. Found in the first build of V13
  `/t/V13/good-inline-link`, a sentence "Read the trail rules before you
  set off." whose link is a `WidgetSpan`. Asserted on the SDK alone by the
  V13 widget test "FL-413", written to fail when it is fixed. Framework
  source read: `rendering/paragraph.dart`
  (`RenderParagraph.describeSemanticsConfiguration` and
  `assembleSemanticsNode`).
- What happens, in that first build (the transcripts are kept in
  `docs/evidence/probes/v13/`):
  - iOS: VoiceOver read "Read the before you set off." and then "trail
    rules Link" (`voiceover_ios_round1_widgetspan.md.txt`).
  - Web: the sentence was a `group` whose `aria-label` was "Read the
    before you set off.", with the link inside it; VoiceOver read "Read
    the before you set off. group", "link trail rules", "end of Read the
    before you set off. group" in Chromium and in Playwright's WebKit
    (`voiceover_web_round1_widgetspan.md.txt`).
  - Android: the paragraph's node was "Read the", a line break, and
    "before you set off.", and the link's node followed it
    (`android_link_dump.txt`, a `uiautomator` dump). What TalkBack reads
    when it moves on its own was not tested.
- Cause (source read): a paragraph gives each run of its text a node of
  its own only when some span has a recognizer or a
  `semanticsIdentifier`. Otherwise it puts all its text in one label and
  leaves each `WidgetSpan`'s nodes as children after it. When it does
  split the text, it gives the runs sort keys `OrdinalSortKey(0)`,
  `OrdinalSortKey(1)`, and so on, and gives the `WidgetSpan`'s node none,
  so the widget is still read first (round 2 probe, fixtures `q3` and
  `q4`, `docs/evidence/probes/v13/flutter_test_round2.txt`).
- WCAG: 1.3.2 Meaningful Sequence is the candidate where the words only
  make sense with the widget, as here; not claimed by V13. Left to C04
  Links inline with text.
- Why it matters: a `WidgetSpan` is how a focusable control goes in a line
  of text. A `TextSpan` with a recognizer keeps its place in the
  semantics tree (round 2 probe, fixture `q2`, in `flutter_test` only) but
  takes no keyboard focus, so with the SDK's
  plain parts a link in text is either read out of its sentence or out of
  the keyboard's reach.
- Workaround, in the SDK, verified in V13 `good-inline-link` on all three
  platforms: give one of the sentence's `TextSpan`s a
  `semanticsIdentifier`, so that the paragraph splits its text into runs;
  and put the `WidgetSpan`'s widget in `Semantics(container: true,
  sortKey: OrdinalSortKey(0.5))`, a key between those of the runs before
  and after it. Not inside `MergeSemantics`, which drops the sort key
  (round 2 probe, fixture `q6`). The link then keeps its keyboard focus,
  and is read in its place: VoiceOver on iOS reads "Read the", "trail
  rules Link", "before you set off."
  (`docs/evidence/V13/voiceover-ios.md`), and VoiceOver on the web reads
  "Read the", "link trail rules", "before you set off." in Chromium and in
  Playwright's WebKit (`docs/evidence/V13/voiceover-web.md`); on the web
  the sentence is three elements in that order
  (`docs/evidence/probes/v13/web_round4.txt`). Tab reaches the link and
  Enter and Space activate it in the widget tests, in Chromium, on the
  Android emulator, and on the iOS simulator (the V13 tests on each).
  The widget test "good-inline-link: the sentence is read in order" and
  the web tree test of the same name assert the order. The key has to
  match the run's position: by the source, a link after the second run of
  text would need a key between 1 and 2 (not tested).
- Measured again in C04 Links inline with text (2026-11-21), with two
  links in one sentence, "Read about [links in text] and [stand-alone
  links] first.", each a `WidgetSpan` with an address:
  - Two links with the keys 0.5 and 1.5 are read in place: the widget
    tests (the sentence's nodes in traversal order, on one line and
    wrapped, at 100% and 200% text), the web tree (the sentence's
    elements in the page's order), the Android tree (the sentence node's
    children in order), and the transcripts of C04's good examples. So the
    "between 1 and 2" above is now tested.
  - Without the keys the order rests on where the links land: in the
    probe's widget test (`docs/evidence/probes/c04/flutter_test.txt`,
    "order" lines) both links came first on one line and after the first
    run when wrapped, with and without a container round them, while C04's
    own sentence happened to come out right without them. The keys are
    what makes it hold, and C04's widget tests check each link has its key.
  - A span with the identifier is a run of its own, and the spans after it
    up to the next `WidgetSpan` make one run, whatever their style: with
    the identifier on "Read " and a bold "about " after it, a link after
    them needs 1.5, and 0.5 puts it between the two ("two spans" lines;
    framework source: `combineSemanticsInfo` in `painting/inline_span.dart`).
  - With no workaround (C04 `bad-out-of-order`, probe r02) the sentence
    node is "Read about \n and \n first." holding the links: on Android
    its `View` with the two links as children, on the web a `group` with
    that `aria-label` holding the two `<a href>`, on iOS an element with
    that label and the two links after it (`ios.txt`). VoiceOver on the
    web reads "Read about and first. group", "link links in text", "link
    stand-alone links", "end of Read about and first. group" in Chromium and
    WebKit, as in V13's first build (`docs/evidence/C04/voiceover-web.md`).
    WCAG 1.3.2 Meaningful Sequence, claimed for `bad-out-of-order` on all
    three.
  - The workaround's links are boxes in the line and cannot break across
    lines ([FL-244](#fl-244)), and their text is scaled twice unless told
    not to be ([FL-241](#fl-241)).
- How to read this entry: Flutter has not added a way to read a
  `WidgetSpan` in its place in the text without help yet.
- Upstream issue: not searched yet (D25).

## FL-420

**Tab crosses side-by-side columns row by row by default, and the keyboard's order and the screen reader's are set by separate widgets.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the I02 probe
  (`docs/evidence/probes/i02/`, fixtures `a` to `d`). Asserted by the I02
  widget tests "FL-420" (the SDK alone) and by every I02 layer's tests of
  `bad-columns-mixed`, written to fail when Tab starts to go down a column
  by itself. Framework source read: `widgets/focus_traversal.dart`
  (`ReadingOrderTraversalPolicy`, `FocusTraversalGroup`) and
  `semantics/semantics.dart` (`_childrenInDefaultOrder`).
- WCAG: 2.4.3 Focus Order; for screen readers, 1.3.2 Meaningful Sequence.
- What happens: `WidgetsApp` puts the whole app in one
  `FocusTraversalGroup` with `ReadingOrderTraversalPolicy`, which orders
  controls by position: the highest first, then any others whose
  rectangle overlaps its row, in reading direction, and so on. Two lists
  side by side whose rows are level are reached row by row, back and forth
  between the lists. Android Views and Compose go by the order of the
  layout tree, and HTML by the order of the document, so on those a
  column written as one block is reached as one: in Flutter it is not.
  - The keyboard's order changes only with focus widgets:
    `FocusTraversalGroup` around each column makes Tab go down one, then
    the other. It has no effect on the semantics tree
    (`includeSemantics: false`, read in the source).
  - The screen reader's order changes only with semantics:
    `Semantics(container: true)` around each column makes screen readers
    read one, then the other, and does nothing for Tab. Without it, the
    framework sorts the nodes by position too, in its own way: rows that
    touch or overlap form one band and are read down by column, rows apart
    from each other are read across (read in the source; in the probe both
    happened on different screen sizes). A layout's screen reader order
    can therefore change with the screen size.
- Effect: a keyboard user moves through two lists mixed together, as in
  the failing example of Understanding 2.4.3; and a fix made for one of
  keyboard or screen reader users leaves the other as it was.
- Workaround, in the SDK: a `FocusTraversalGroup` and a semantics
  container around each column (I02 `good-material` and
  `good-cupertino`). Where no widget holds a column, an
  `OrderedTraversalPolicy` with a `FocusTraversalOrder` on every control,
  and an `OrdinalSortKey` with the same numbers (I02 `good-ordered`).
  Verified at every I02 layer.
- Measured again in S11 Reading and traversal order (2026-11-26), from
  the screen reader's side, with each screen reader's own navigation
  (`docs/evidence/probes/s11/`): TalkBack's "next" (Search and Right on a
  keyboard registered with the shell's `uinput` tool), VoiceOver's
  `moveForward()` on iOS, and the document's order and Chromium's tree on
  the web, and VoiceOver's `next()` on the web for S11's examples
  (`docs/evidence/probes/s11/voiceover-web-before-judge-update.md.txt`, and
  the same again on 2026-11-28, `docs/evidence/S11/voiceover-web.md`;
  Chromium and WebKit):
  - The order is the framework's, the same on every platform, with one
    exception on the web. In nineteen of the twenty probe fixtures the
    widget tests' traversal order, the web document's order, the order of
    Chromium's accessibility tree, the Android tree's order, the stops
    TalkBack moved to, and the stops VoiceOver on iOS moved to were the
    same (`flutter_test.txt`, `web.txt`, `android-tree.txt`,
    `android-talkback-order.txt`, `ios.txt`). In r13 (below) the web
    document's order differs from Chromium's accessibility tree, which
    follows an `aria-owns`. XCUITest's own list of
    elements is not that order once an element has children: it gives an
    element's children after the elements beside it (`ios.txt`, "element
    order", r11 to r13 and r15 to r20).
  - It ignores how the widgets are written. Two columns written as a `Row`
    of two `Column`s (r01) and the same parts written row by row (r05)
    were read the same, row by row, on every platform. With the left
    parts taller, so that the rows overlap (r03), part of each column was
    read down it: A0, A1, B0, B1, B2, A2, A3. With no space between the
    parts (r04), row by row.
  - So one layout can be read in different orders on different screens.
    S11 `bad-columns-mixed` was read in six different orders in the widget
    tests (three screen sizes, 100% and 200% text, with the test font), and
    row by row throughout in Chromium at 1280 by 720 and at 320 by 640
    (S11's tests), on the local Android emulator (1080 by 2424 at 420 dpi)
    and at CI's size (320 by 640 at 160 dpi), in TalkBack's own moves, and
    in VoiceOver's on the iOS simulator and on the web, in Chromium and
    WebKit (S11's transcripts): with a real
    font each step fits on one line, so the rows are level.
  - A semantics container per column (r02) keeps each column together,
    and joins the column's texts into one node, read in one go, unless it
    has `explicitChildNodes: true` (r16), which keeps each part a stop: on
    every platform. S11 `good-columns` uses both.
  - A sort key changes the screen reader's order and not Tab's, on every
    platform: with the right column keyed first (r11), TalkBack and
    VoiceOver on iOS read it first, and the web document and Chromium's
    tree have it first, and Tab still reached the left column's button first,
    in the widget tests, in Chromium, on the Android emulator (a `uinput`
    keyboard), and on the iOS simulator (Tab then Space). An
    `OrderedTraversalPolicy` with a `FocusTraversalOrder` round each
    column's `FocusTraversalGroup` (r12, r19) brought Tab into the same
    order on every platform. Asserted on the SDK alone by S11's widget
    test "FL-420: a sort key changes the reading order and not Tab".
  - `Semantics(traversalParentIdentifier:)` and `traversalChildIdentifier:`
    (documented as "primarily used with `OverlayPortal`") put a text from
    below the columns into the left column's place in the order (r13) in
    the widget tests, the Android tree, TalkBack's moves, and VoiceOver's
    on iOS. On the web the document's order kept the text last, after the
    right column, and the left column's element had `aria-owns` naming its
    element, so Chromium's accessibility tree had it in the left column;
    what VoiceOver on the web reads there was not measured. Not used by any
    example.
- Measured again in V07 Device orientation (2026-12-04), where the
  layout that changes is a turn of the screen
  (`docs/specs/V07-device-orientation.md`, section 7):
  - A card laid out as a `Flex`: in portrait a picture above a column of
    a line, a count and a button; in landscape the column beside the
    picture, a 96-point icon taller than the column. With no semantics
    container, in landscape the framework read the picture, then the
    count and the button, then the line: the line's top is level with
    the picture's, the count and the button below it, and the sort read
    the column out of its order. In portrait, one part under another, the
    order was the column's. So the same widgets are read in different
    orders before and after a turn.
  - `Semantics(container: true, explicitChildNodes: true)` round the
    column read it in order in both orientations. V07 `good-follows-device`
    uses it. Asserted on the SDK alone by V07's widget test "FL-420: a
    column beside a taller picture", two-sided (out of order without the
    container, in order with it), and in landscape by V07's tests of the
    card's nodes and its screen-reader walks.
- Measured again in I15 (2026-12-24), a `NavigationRail` beside its page
  (p04 on the web, Android and iOS; p23 on the web;
  `docs/evidence/probes/i15/`): Tab went Home, Orders, the
  page's first button, Account. With a
  `FocusTraversalGroup` round the rail and one round the page (p24), Tab
  went through the rail and then the page, on the web and in the probe's
  widget tests.
- How to read this entry: this is how Flutter's default policy is
  documented to work, not a defect in it. It is logged because it differs
  from the platforms Flutter runs on, and because nothing ties the two
  orders together.
- Upstream issue: not searched yet (D25).

## FL-421

**On the web, Tab past Flutter's last control continues in the document's order, and can go round for ever.**

- Status: Confirmed, Flutter 3.47.5, web (Chromium, Playwright). Found in
  the I02 probe (fixture `i`); asserted by `web_tests/i02_focus_order.spec.js`
  ("Tab past First aid goes round"), written to fail when Tab leaves the
  page. Framework source read: `widgets/app.dart` (the root route's
  `routeTraversalEdgeBehavior` is `TraversalEdgeBehavior.leaveFlutterView`
  on the web) and `widgets/focus_traversal.dart`; engine source read:
  `lib/web_ui/lib/src/engine/semantics/focusable.dart`.
- WCAG: 2.4.3 Focus Order.
- What happens: on the web every focusable node is an element with
  `tabindex="0"`, in the document in the semantics order. Flutter handles
  Tab itself and moves focus in its own order. At the last control of
  that order it unfocuses and lets the browser have the key, so that Tab
  can leave the page. The browser then moves to the next element in the
  document. When Flutter's last control is not the document's last, that
  next element is one of Flutter's: the engine passes the element's focus
  to the framework, and Flutter's order carries on from there. In I02
  `bad-order-missing` Flutter's last stop is First aid, which comes before
  Weather in the document: Tab goes First aid, Weather, Closures, Save
  plan, First aid, and round again, and never leaves the page. Shift+Tab
  is not affected. Android and iOS go round to the first control, by
  design.
- Effect: on the web, a keyboard user can never Tab out of the page to
  the browser's own controls, and goes round a part of the screen.
- Workaround, in the SDK: keep the last control of the focus order last
  in the semantics order, which is the document's: give every control
  its place in both orders (FL-420), as I02 `good-ordered` does; there,
  Tab past Save plan leaves the page.
- A sort key can cause it (S11 probe, 2026-11-26, Chromium): in fixture
  r11 the right column is keyed to be read first, so its button is
  earlier in the document than the left column's, while Tab, by position,
  reaches the left column's button first. Flutter's last control is then
  not the document's last, and Tab went Back, left button, right button,
  left button, right button, and so on, never leaving the page; Shift+Tab
  got out (`docs/evidence/probes/s11/web.txt`, r11). With the keyboard
  given the same order as the screen reader (r12, r19), Tab left the
  page after the last button. All four S11 examples keep the two orders'
  last control the same, and Tab leaves the page in each (S11's web tree
  test).
- Seen again in S17 (`docs/evidence/probes/s17/web.txt`, o2; asserted by
  `web_tests/s17_text_direction_rtl.spec.js` for `bad-directionality-only`):
  with `Directionality` alone ([FL-370](#fl-370)) the document has "Next"
  before "Previous", and Tab, which goes Previous then Next, went Previous,
  Next, Previous, Next, and so on, and never left the page; Shift+Tab
  left it.
- The same in F18 (2026-12-18), inside a radio group
  (`web_tests/f18_rating_control.spec.js`, `good-radio`, written to fail
  when Tab leaves the group): the group is Flutter's last control on the
  screen. After the arrow keys left "4 stars" checked, Tab went to
  "5 stars", the next radio button in the document, not checked, where
  the APG radio group leaves the group. In the F18 probe (fixture r04) a
  button followed the group and Tab went to it: a control after the group
  keeps Tab out of the other radio buttons.
- Backwards too, in a page of a `Navigator` inside the app's own (C15 probe,
  2027-01-02, Chromium and WebKit,
  `docs/evidence/probes/c15/web-round5.txt`, `plain` and `nested`): Shift+Tab
  went round the page's controls and the one outside it, and no press was
  left to the browser. Tab did leave. The same page in the app's own
  `Navigator` let both out (`plaintop`). No way round was looked for.
- Upstream issue: not searched yet (D25).

## FL-422

**On a scrolled screen the default focus order puts the app bar's Back button among the content.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the I02 probe
  (`docs/evidence/probes/i02/`): on the web (round 2, forty buttons in a
  `SingleChildScrollView` under an `AppBar`), in a widget test of the same
  screen, and on the Android emulator and the iOS simulator, where Tab
  past the last control of the long probe screen went round to the first
  control of the content and not to Back. Asserted by the I02 widget test
  "FL-422", written to fail when Back stops coming between the buttons.
  Framework source read: `widgets/focus_traversal.dart`.
- WCAG: 2.4.3 Focus Order.
- What happens: `ReadingOrderTraversalPolicy`, the default, sorts the
  controls by their rectangles on the screen at the moment the key is
  pressed (`FocusNode.rect`, in the screen's coordinates), and controls
  scrolled out of view keep rectangles above or below the view. Once a
  list has scrolled, the controls scrolled away above are "higher" than
  the app bar, and the app bar's Back button sorts among the content:
  - Shift+Tab up the list stops on Back between two buttons, and the next
    Shift+Tab goes on from where it was. In the widget test: B10, B9, B8,
    B7, B6, Back, B5, Back, B4, Back, and so on. On the web: s20, Back,
    s19, Back. With each four buttons in a `FocusTraversalGroup`, Back
    came between groups.
  - Tab past the last control goes round to the control highest on the
    screen, which is the first of the list and not Back, and on down the
    list Back comes once in the middle.
  This app's `PageScaffold` now has the workaround below. On an 800 by
  120 screen, where the I02 examples scroll until their first control is
  above the top of the screen, I02 `bad-columns-mixed`, whose controls
  are in no group, went round from Save plan to Map and skipped Back
  without it; the good examples kept their order with and without it,
  because each of their tall groups reaches down into Back's row (read in
  the source: the bands of `ReadingOrderTraversalPolicy`).
- Effect: moving backwards through a long page, a keyboard user is sent
  to the top of the screen at every step or two.
- Workaround, in the SDK: a `FocusTraversalGroup` around the scrolling
  view (outside it, not inside). The group is sorted against Back by its
  own rectangle, the part of the screen the list shows, which is always
  below the app bar; inside it the controls keep their order. Verified in
  the I02 widget test "FL-422 workaround": Tab goes Back, B1 to B12, Back,
  and Shift+Tab the same backwards. Applied in the app's `PageScaffold`
  (`lib/app/widgets.dart`) and asserted by
  `test/app/page_scaffold_focus_test.dart` and by the I02 widget test
  "bad-columns-mixed: Tab past Save plan goes round to Back", which fails
  without it. The I02 web tests at 800 by 120 show the good examples'
  order on a scrolled screen in Chromium, but they pass without the group
  too, so they do not verify it there. Not verified on Android or iOS.
  Also
  tried in the probe, with the same result in a widget test: an
  `OrderedTraversalPolicy` over the screen with the app bar ordered first
  and the grouped body second.
- The same for a box that scrolls inside a page (I14 probe, 2026-12-24,
  fixture `b2`, Chromium): Tab went back and forth between the box's
  buttons and the button after the box, as the box scrolled. With the box
  in a `FocusTraversalGroup` (`b2g`, and I14 `good-controls-inside`) Tab
  goes through the box and then on.
  Android and iOS gave the same order without the group (`b2`,
  `android.txt`, `ios.txt`); the group was probed on the web only, and
  I14's device tests check it on `good-controls-inside`.
- The same with a bar under the page, measured in I15: a `NavigationBar`
  in `Scaffold.bottomNavigationBar` under a page that scrolls. In Chromium
  Tab went from the last destination to "Row 19" of the page (p21,
  `docs/evidence/probes/i15/`). With a `FocusTraversalGroup` round the
  page's scroll view it left the page there (p22). Asserted by I15's widget tests "the bar under a
  page that scrolls (FL-422)", with the group and without; I15's examples
  have it.
- Upstream issue: not searched yet (D25).

## FL-430

**A Material control with nothing of its own to change shows keyboard focus only with a tint on the page under 3:1: a checked `Checkbox`, a `TextButton`, an `IconButton`, a `ListTile`.**

- Status: Confirmed, Flutter 3.47.5, for the checked `Checkbox`: asserted
  by V14 `bad-checked-checkbox` in the widget tests (light and dark), on
  the web, on iOS, and on Android (with a `uinput` keyboard), written to
  fail when the halo reaches 1.5:1 or anything focus draws reaches 3:1.
  The other three measured in the V14 probe only, in widget tests at a
  device pixel ratio of 3 (`flutter_test_measure3.txt`, fixtures m4, m5,
  m12); the app's Back button, an `IconButton`, is measured as the
  positive control of V14 `bad-indicator-removed` on every layer, with the
  same result. Framework source read: `material/checkbox.dart`
  (`_CheckboxDefaultsM3`: `overlayColor` is `primary` at an opacity of 0.1
  when the box is checked and focused, and the checked box has no border
  to darken), and the M3 defaults of `text_button.dart` and
  `icon_button.dart` (an overlay of the foreground colour at 0.1).
- WCAG: 1.4.11 Non-text Contrast. Measured as V14 measures (the spec,
  section 6): every pixel focus changes, whatever it replaced, taken
  against what is next to it; a tint drawn where the page was is outside
  the control and must contrast with the page.
- What happens: with keyboard focus, each of these draws a tint of a
  tenth of the foreground colour where the page shows round it, and
  nothing else changes. Against the page, light then dark mode: checked
  `Checkbox` 1.15:1 (`#EAE8F4` on `#FBF8FF`) and 1.22:1; `TextButton`
  1.15:1 and 1.22:1; `IconButton` 1.23:1 for the app's Back button
  (1.14:1 and 1.12:1 in the probe's theme); `ListTile` 1.32:1 and 1.41:1.
- How sure the verdict is: for the checked checkbox it rests on nothing
  but the measure, as the box is plainly visible and the halo plainly
  outside it. For the other three it also rests on where the control's
  edge is: they have no visible container, so their tint is read as drawn
  outside them, on the page. If their invisible shape were taken as their
  boundary, the tint would be a change of background within the
  component, which Understanding 1.4.11 puts out of its scope; they would
  then fail nothing as written, and only 2.4.13 (AAA).
- Not the same: an unchecked `Checkbox` or a `Radio` also darkens its
  border or ring with focus, and a `Switch` its thumb, and those are 3:1
  or more against what is next to them, so they meet 1.4.11 as written
  ([FL-434](#fl-434)).
- Effect: someone using a keyboard can hardly see which of these controls
  they are on. Every screen of this app has an `IconButton` so: the app
  bar's Back button.
- Workaround, in the SDK: a ring of the text colour drawn outside the
  control while it has focus, from `ButtonStyle.side` for the focused
  state or from a `Focus` that hears the focus change, as V14
  `good-material` does for a `FilledButton` and a `CheckboxListTile`
  (16.30:1 against the page, 14.35:1 in dark). Verified at every V14
  layer.
- How to read this entry: Flutter has not given these controls a focus
  indicator of 3:1 yet. Re-check when the pinned version changes.
- The same in C15 (2027-01-02) for a `MenuBar`'s `SubmenuButton` and a
  `MenuItemButton`: in light mode a tint of 1.64:1 on File, whose menu is
  then open, and of 1.22:1 on an item, against the panel under it; with
  `useMaterial3: false` 1.88:1 and 1.26:1. Asserted by C15's widget test. A
  line from `ButtonStyle.side`, given to the bar and all its menus at once by
  a `MenuButtonTheme`, is 12:1 or more, light and dark, on every button and
  item, the checkbox and radio items included (C15's examples).
- Upstream issue: not searched yet (D25).

## FL-431

**Cupertino's default focus ring is under 3:1 on a light page, and a `CupertinoCheckbox`'s in dark mode as well.**

- Status: Confirmed, Flutter 3.47.5, for `CupertinoButton` in light mode:
  asserted by V14 `bad-cupertino-ring` in the widget tests (light under
  3:1, dark 3:1 or more), on the web, on iOS, and on Android. The switch
  and the checkbox measured in the V14 probe only (widget tests;
  `flutter_test_measure3.txt`, fixtures c3 and c4, and the earlier
  probe's `flutter_test.txt`, `web.txt`, and `ios.txt`). Framework source
  read: `cupertino/button.dart` (the ring is the control's colour at an
  opacity of 0.80, its HSL lightness set to 0.69 and saturation to 0.835:
  `kCupertinoFocusColorOpacity`, `kCupertinoFocusColorBrightness`, and
  `kCupertinoFocusColorSaturation` in `cupertino/constants.dart`), and the
  same rule in `switch.dart` and `checkbox.dart`.
- WCAG: 1.4.11 Non-text Contrast: each ring is drawn outside the control,
  on the page, and must contrast with the page. Control by control, as
  measured (against the page):

  | Control | Light mode | Dark mode |
  | --- | --- | --- |
  | `CupertinoButton`, default blue | `#8ABCF5`, 1.89:1, fails | `#5C8EC6`, 5.42:1, passes |
  | `CupertinoButton.filled` in this app (primary `#515B92`) | `#8A9AF5`, 2.49:1, fails | `#5C69C6`, 3.79:1, passes |
  | `CupertinoSwitch` | `#8AF3A5`, 1.29:1, fails | `#5CC577`, 8.58:1, passes |
  | `CupertinoCheckbox` | `#8ABCF5`, 1.89:1, fails | a ring of shades over the box's edge, `#424A5D` the commonest; 1.31:1 and 1.68:1 against the shades next to it, 1.44:1 the lowest at its edge (with the measure before the second review, 1.63:1 to 1.91:1 for its largest bands), fails |

  Nothing else changes with focus on any of them. The dark-mode checkbox
  was measured in the widget tests only, not on a device.
- Effect: on a light page someone using a keyboard can hardly see which
  Cupertino control they are on; on a dark page, which checkbox.
- Workaround, in the SDK: `focusColor` on the control, in a colour with
  3:1 against the page in both modes, such as
  `CupertinoColors.label.resolveFrom(context)`, as V14 `good-cupertino`
  does for a `CupertinoSwitch` and a `CupertinoButton.filled` (19.97:1 in
  light, 18.55:1 in dark). Verified in the V14 widget tests, on the web,
  on iOS, and on Android. Not tried on a `CupertinoCheckbox`.
- How to read this entry: Flutter has not made the Cupertino focus ring
  meet 3:1 yet. Re-check when the pinned version changes.
- Also in I13 (2026-12-25): a `CupertinoRadio`'s ring follows the same rule:
  `#8ABCF5`, 1.89:1 on the app's light page, and `#5C7CC6`, 4.55:1, on the dark
  one, since its default blue in dark mode is another one. A `focusColor` of `CupertinoColors.label` repairs it, on the radio
  buttons and the move buttons of `good-cupertino`; asserted by I13's widget
  tests on painted pixels.
- Upstream issue: not searched yet (D25).

## FL-432

**A control that takes keyboard focus is scrolled into its view without regard to anything drawn over the view, and can end up entirely hidden.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Measured in the V14
  probe (fixtures o1, o4, o5) in a widget test, on the web, on the
  Android emulator, and on the iOS simulator, with the same result on all.
  Asserted by V14 `bad-notice-over-list` at every layer, written to fail
  when a focused trail is no longer entirely under the notice. Framework
  source read: `widgets/focus_traversal.dart`
  (`defaultTraversalRequestFocusCallback` calls `Scrollable.ensureVisible`
  on the newly focused control) and `rendering/viewport.dart`
  (`getOffsetToReveal`, which allows for pinned slivers before the
  control, `maxScrollObstructionExtentBefore`, and for nothing outside
  the viewport).
- WCAG: 2.4.11 Focus Not Obscured (Minimum), where the content drawn over
  the view is the app's and the control is entirely hidden (F110).
- What happens: Tab scrolls the newly focused control just far enough to
  be inside the scrolling view's own rectangle, and does not move one
  that is inside it already. Anything drawn over that rectangle is not
  allowed for:
  - a banner `Positioned` over the bottom of the view in a `Stack` (o1,
    V14 `bad-notice-over-list`): every control that comes to rest under
    it is entirely hidden; in the V14 example, three of six trails;
  - a header over the top of the view in a `Stack` (o4): the first
    control is under it when the screen opens, and Shift+Tab up the list
    puts each control under it;
  - a `Scaffold` with `extendBody: true` and a bottom bar (o5): the body
    runs under the bar, and controls are scrolled to the body's edge,
    under the bar, although the `ListView` pads its end by the bar's
    height.
  Not affected: content laid out beside the view (o2, V14
  `good-notice-below`), and a pinned `SliverAppBar` or other pinned
  sliver in the same `CustomScrollView` (o3, and the V14 widget test).
- Effect: someone using a keyboard moves to a control they cannot see,
  and may activate it without knowing what it is.
- Workaround, in the SDK: lay what would be pinned over the view out
  beside it instead (a `Column` with the scrolling view `Expanded`), as
  V14 `good-notice-below` does; or, for a header, make it a pinned sliver
  of the same scrolling view. Verified at every V14 layer for the first.
  Flutter has no counterpart to CSS `scroll-padding`, the web's way to
  keep focused content clear of a sticky bar (technique C43); a custom
  `FocusTraversalPolicy.requestFocusCallback` that scrolls with an
  `alignment` could serve, and was not tried ([FL-826](#fl-826) uses the
  callback for something else).
- How to read this entry: Flutter has not added a way to tell scrolling
  what part of a view is covered yet.
- Upstream issue: not searched yet (D25).

## FL-433

**On Android, a key from the virtual keyboard device does not turn focus highlights on, and `input keyevent` and Instrumentation's keys all come from it.**

- Status: Confirmed, Flutter 3.47.5, Android 17 emulator. The framework's
  rule read in the source; its effect measured in the V14 probe
  (`docs/evidence/probes/v14/`, Android rounds 1 to 6) and asserted by
  the V14 Android test "keysFromTheVirtualKeyboardLeaveTheHighlightsOff".
  Framework source read: `widgets/focus_manager.dart`,
  `_HighlightModeManager.handleKeyMessage`, which does not change the
  highlight mode for a key that `_isKeyMessageFromAndroidIME` finds to
  come from an input method: one with the soft keyboard flag, or from
  device id -1, Android's virtual keyboard. The source says this is so
  that Backspace from an on-screen keyboard does not turn highlights on,
  and cites flutter/flutter issue 180746.
- WCAG: none failed as written. 2.4.7 asks for a mode in which the focus
  indicator is visible, and a keyboard of its own turns it on (below).
- What happens: Flutter shows most focus indicators (Material's tints and
  halos, Cupertino's rings, and anything drawn from
  `FocusableActionDetector.onShowFocusHighlight`) only in its traditional
  highlight mode, which a key turns on, unless the key is from device -1.
  - Every key a test sent through Android's injection arrived with device
    id -1, whatever id it was sent with: `adb shell input keyevent`,
    `Instrumentation.sendKeySync` and `UiAutomation.injectInputEvent` with
    device 0 (the emulator's own keyboard) and with 9999 (rounds 1 to 3).
    Focus moved, and the mode stayed touch: nothing that follows the mode
    was drawn. Keys through the emulator console did not reach the app
    (round 5), and no way of moving a mouse, which would also have turned
    the mode on, reached Flutter as a mouse (round 4).
  - A keyboard registered with the shell's `uinput` tool, which goes
    through the kernel as a real USB keyboard does, arrived with a device
    id of its own (24 to 27 in round 6), and its first key turned the
    mode traditional: every indicator was drawn, with the colours the
    widget tests, the web, and iOS give. A hardware keyboard's keys
    therefore turn highlights on, as the source says.
  - Indicators that Flutter draws from the focused state itself are not
    affected either way: a `TextField`'s border, an `OutlinedButton`'s
    outline, `ButtonStyle.side` for the focused state, a ring drawn from
    `Focus.onFocusChange`.
- Effect: for users, by the source, someone who moves focus with an
  on-screen keyboard's Tab or arrow keys sees no highlight that follows
  the mode (not measured with a real input method). For tests: a test
  that presses keys with `input keyevent` or Instrumentation does not see
  what a keyboard user sees. The V14 Android test registers a `uinput`
  keyboard instead (verified at the emulator's own size and at CI's 320
  by 640 at 160 dpi).
- Workaround: for users, draw the indicator from the focused state, with
  `ButtonStyle.side` or `Focus.onFocusChange`, as V14 `good-material`
  does; or set `FocusManager.instance.highlightStrategy` to
  `FocusHighlightStrategy.alwaysTraditional`, which shows every highlight
  after a touch as well (not tried). For tests, a `uinput` keyboard (the
  V14 Android test's `Keyboard`).
- How to read this entry: this is the framework's chosen behaviour; it is
  logged because it decides what a test's keys show and what an
  on-screen keyboard's keys show.
- Upstream issue: not searched yet (D25).

## FL-434

**Material's default focus indicator on a control with a container, a border, or a thumb of its own is a faint tint or halo beside a change that does meet 3:1, or a tint of the container; not a 1.4.11 failure as written.**

- Status: Confirmed, Flutter 3.47.5. Measured in the V14 probe in widget
  tests at a device pixel ratio of 3 (`flutter_test_measure3.txt`) and,
  for the same fixtures, in the earlier probe on the web and on iOS, with
  the same colours; on Android with a `uinput` keyboard for the
  `ElevatedButton` and the unchecked `Checkbox` (`android_round6.txt`).
  Asserted by the V14 widget test "a Checkbox that is not checked", which
  finds the darker border at 3:1 or more against the halo next to it, and
  by the `good-material` widget test, where the checkbox tile's own tint
  is the largest change, at 1.32:1. Framework source read: the M3
  defaults of `checkbox.dart` and `radio.dart` (`side` and `fillColor`
  turn from `onSurfaceVariant` to `onSurface` when focused), `switch.dart`
  (an unfocused thumb that is off is `outline`, a focused one
  `onSurfaceVariant`), and the buttons' and `InkWell`'s overlays (the
  foreground colour at an opacity of 0.1, or `ThemeData.focusColor`).
- WCAG: none failed as written. Understanding 1.4.11 does not compare the
  focused and unfocused states, and puts a change of background within
  the component out of its scope; 2.4.7 sets no contrast. None of these
  would meet 2.4.13 Focus Appearance (AAA), which asks for a change of 3:1
  between the states.
- What happens, measured against what is next to each part in the focused
  state, light then dark mode:
  - Unchecked `Checkbox`: a halo on the page, 1.23:1 and 1.26:1, and the
    box's 2 pixel border, which darkens from `#46464F` to `#1B1B21`: 13.25:1
    against the halo round it (dark 11.38:1). The darkening itself is a
    change of 1.82:1 between the two states, between two colours that are
    both 9:1 or more against the page.
  - `Radio`, not selected: the same halo and a ring darkened the same way,
    13.25:1 against the halo (dark 11.38:1).
  - `Switch`, off: a halo, 1.23:1 on the page, which also tints the
    track, and the thumb, which darkens to `#46464F`: 5.95:1 against the
    tinted track (dark: lightens to `#C7C5D0`, 5.50:1).
  - `FilledButton`: its fill tinted from `#515B92` to `#636C9D`, a change
    of 1.28:1, within its container.
  - `OutlinedButton`: a tint inside its outline, 1.15:1, and the outline
    turning `primary`, 5.32:1 against the tint and 6.12:1 against the page.
  - An `InkWell` card, a `FilterChip`: a tint of the card or chip, 1.31:1
    to 1.38:1 against the page, within the container.
  - `ElevatedButton`: a tint of 1.21:1 within a container that is itself
    1.05:1 against the page and shows its edge by its shadow; the probe's
    measure finds the tint where the page's colour was. This spec takes
    the container as its boundary; read otherwise, it belongs with
    [FL-430](#fl-430).
- Effect: the focused control is visible to someone who looks closely,
  and easy to lose for someone with low vision: what meets 3:1 is a part
  that was nearly as dark before focus. The reference repositories say
  the same of Android's own defaults ("generally low-contrast").
- Workaround, in the SDK: a ring from `ButtonStyle.side` for the focused
  state, drawn outside the shape, or one from `Focus.onFocusChange` (V14
  `good-material`, 16.30:1), verified at every V14 layer; or a stronger
  `overlayColor` for the focused state (probe fixture x4, 3.42:1 against
  the page).
- How to read this entry: this is the Material 3 specification's state
  layer as Flutter implements it, not a defect in it; it is logged because
  it is the default most Flutter apps show.
- Upstream issue: not searched yet (D25).

## FL-435

**A `CupertinoTextField` shows keyboard focus only by its caret.**

- Status: Observed, Flutter 3.47.5, in the V14 probe (fixture c5) in widget
  tests, on the web, and on the iOS simulator: when Tab put focus in the
  field, no pixel changed but the blinking caret's. On the Android
  emulator nothing changed at all, not even a caret (round 2); not looked
  into. No V14 example uses the field, and no test in the repository
  asserts this.
- WCAG: none failed as written: Understanding 1.4.11 accepts a text
  field's caret as its focus indicator, and asks for 3:1 only for a caret
  the author styled. The caret is the theme's primary colour.
- What happens: unlike a Material `TextField`, whose border turns
  `primary` and 2 pixels wide (6.12:1 against the page), a
  `CupertinoTextField` keeps its border when it takes focus.
- Effect: the field is found only by its caret, which blinks.
- Workaround, in the SDK: give the field a `decoration` with a stronger
  border while its `FocusNode` has focus. Not tried.
- Upstream issue: not searched yet (D25).

## FL-440

**A `CupertinoAlertDialog`'s actions take no keyboard focus.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the I03
  probe (`docs/evidence/probes/i03/`, fixture `p5`): in a widget test as
  Android and as iOS (`flutter_test.txt`), on the web in Chromium
  (`web.txt`), on the Android emulator (`android.txt`), and on the iOS
  simulator (`ios.txt`). Asserted by the I03 widget test "FL-440",
  written to fail when Tab reaches an action. Framework source read:
  `cupertino/dialog.dart`, where `CupertinoDialogAction` is a
  `GestureDetector` with `Semantics(button: true, onTap:)` and no `Focus`,
  `FocusableActionDetector`, or actions for the keys.
  `CupertinoActionSheetAction` in the same file has a
  `FocusableActionDetector`.
- WCAG: 2.1.1 Keyboard.
- What happens: `showCupertinoDialog` puts keyboard focus on the dialog
  route's own scope, as every dialog route does, and Tab then finds no
  control in it: focus stays on the scope on Android and iOS, and on the
  web Tab goes back and forth between leaving the page and the dialog's
  scope. Neither action can be reached or pressed from the keyboard. A
  screen reader is not affected: each action is a button with a tap
  action. Escape did not close the dialog either, in the widget test and
  on the web (not tried on Android or iOS); that is I08's subject.
- Added in I08 (2026-11-19): Escape does nothing because
  `showCupertinoDialog`'s barrier cannot be dismissed by default
  ([FL-480](#fl-480)); in the I08 probe (`docs/evidence/probes/i08/`,
  fixture `e3`) Escape left it open in a widget test and on the web. On
  the Android emulator Escape was not measured on it (no key sent to the
  app reached Flutter in the rounds that opened it); the Back key, the
  global Back action, and the keyboard's Meta+Escape and Meta+Left closed
  it (`android_round3.txt`, `android_round4.txt`). So a keyboard user who
  opens one is trapped on iOS (2.1.2), by the widget test and the source:
  Tab reaches nothing, and no key closes it. On Android the keyboard's
  Back gets them out, which nothing tells them; on the web Tab leaves the
  page for the browser's own controls (FL-440 above). With
  `barrierDismissible: true` (fixture `e4`) Escape closed it in the widget
  test and on the web, so the dialog can be left, though still not
  answered.
- Added in C08 (2026-12-09): measured on the iOS 27.2 simulator in the
  C08 probe (`docs/evidence/probes/c08/`, `ios.txt`, fixtures `d11`,
  `d12`, `d15`): with `showCupertinoDialog`'s defaults (`d11`), and with
  `showAdaptiveDialog` and `AlertDialog.adaptive` on iOS, which show a
  `CupertinoAlertDialog` (`d15`), six Tabs left keyboard focus on the
  dialog's route and Command+period, which arrives as Escape, did not
  close it. So the trap on iOS is now measured on the simulator, not only
  read in the source: no key reached an action and no key closed the
  dialog. With `barrierDismissible: true` (`d12`) Command+period closed
  it. In Chromium the same three behaved the same, Tab going back and
  forth between the page's body and `flutter-view` (`web.txt`). The
  dialog's node has the `alertDialog` role and is named "Alert" on every
  platform, never by its title ([FL-700](#fl-700)). Alert dialogs are
  C09's.
- Added in C09 (2026-12-09): C09 `bad-cupertino` is a
  `CupertinoAlertDialog` shown with `showCupertinoDialog`'s defaults, and
  its tests assert the trap at every layer, written to fail when a key
  reaches an action or closes it: in the widget test as Android and as
  iOS (keyboard focus on the route's scope after Enter, Tab, Shift+Tab,
  Enter, Space and Escape doing nothing, a second later), in Chromium
  (DOM focus on no element of the alert, Tab finding none), on the
  Android emulator and on the iOS simulator. The positive control in each
  is a tap on Cancel. The C09 probe (`docs/evidence/probes/c09/`, fixtures
  `a9` and, through `showAdaptiveDialog` on a Mac and on iOS, `a11`)
  measured the same. The workaround above, `CupertinoActionSheet`, is not
  an alert on the web: its node has the dialog role, named "Alert" by the
  sheet itself (`a10`), and `showCupertinoModalPopup` lets Tab leave it
  for the browser ([FL-703](#fl-703)); so C09 has no good Cupertino
  example (C09's spec, section 7).
- Effect: a keyboard or switch user who opens a Cupertino alert can
  neither answer it nor, unless the dialog can be dismissed some other
  way, get out of it.
- Workaround, in the SDK: for a confirmation, a `CupertinoActionSheet`
  shown with `showCupertinoModalPopup`, whose actions take focus, as I03
  `good-cupertino` does; verified at every I03 layer. On the web its
  actions, like `CupertinoButton`, answer Space and not Enter
  ([FL-002](#fl-002)), so the example adds Enter.
- How to read this entry: Flutter has not added keyboard support to
  `CupertinoDialogAction` yet. Re-check when the pinned version changes.
- Upstream issue: not searched yet (D25).

## FL-441

**A `CupertinoActionSheet`'s title and message fail text contrast in light mode.**

- Status: Confirmed in widget tests only, Flutter 3.47.5: Flutter's
  `textContrastGuideline` finds the title and message of a
  `CupertinoActionSheet` with its own colours under 4.5:1 in light mode
  (3.38:1 for the title when I03 `good-cupertino` was first written).
  Asserted by the I03 widget test "FL-441", written to fail when the
  sheet's text passes. Not checked on a device or by eye; the guideline
  reads the colours it can find in the layer tree, and the sheet's
  background is translucent and blurred, so the number is the
  guideline's, not a measurement of the screen. Framework source read:
  `cupertino/dialog.dart`, where the title and message take
  `_kActionSheetContentTextColor`, a grey with an alpha of 0x85 in light
  mode and 0x96 in dark mode. In dark mode the guideline passed.
- WCAG: 1.4.3 Contrast (Minimum).
- Effect: the question an action sheet asks may be too faint to read.
- Workaround, in the SDK: give the title and message a style with
  `CupertinoColors.label`, as I03 `good-cupertino` does; with it the
  widget tests' contrast check passes in light and dark mode.
- Measured from pixels in V01's probe (fixture c14, a sheet drawn in the
  page, not in a route): in light mode the title and the message are
  #888788 on the sheet's #FCFBFD, 3.47:1 (3.40:1 against the page),
  in the widget tests, Chromium, Android, and iOS; in dark mode #9C9C9D on
  #232325, 5.72:1, in the widget tests (both ratios computed from the
  measured colours). The sheet is translucent, so
  its colour depends on what is under it; in a route over a page the
  figures were not measured.
- Upstream issue: not searched yet (D25).

## FL-442

**When a route closes, the framework sends the screen reader back to where it was, after the app's own move, even when that control has been removed.**

- Status: the framework's request is Confirmed, Flutter 3.47.5 (source
  read: `widgets/navigator.dart`; the I03 widget test "after Remove, on
  iOS the last request is for Remove Summit path, after the framework's;
  on Android there is only the framework's" records it, on Android and
  iOS as the framework sees them). Its effect is Observed on Android only,
  in the I03 probe (`docs/evidence/probes/i03/`, round 2 row `r1`,
  `android_round2.txt`, and round 3 row `s1`, `android_round3.txt`), and
  was not reproduced in the I03 examples' own TalkBack walk
  (`docs/evidence/probes/i03/mutations/`, runs m1 to m3). What makes the
  difference was not found.
- What happens: the Navigator listens for the engine's `didGainFocus`
  messages and records, for the route on top, the semantics node the
  screen reader is on. When a route above it closes, it sends that node a
  `FocusSemanticEvent` once the closed route has gone (when
  `Route.dispose` runs): at once on iOS, and on Android after another
  300 ms (`_kAndroidRefocusingDelayDuration`). The web is left out; there
  the screen reader follows DOM focus. This is what brings the screen
  reader back to the button that opened a dialog. But the request is made
  whatever the app has done since the dialog returned its answer: if the
  app removed that button and moved focus to the next one, the request
  comes after the move, for a node that no longer exists. In the probe,
  TalkBack activated Remove in a confirmation dialog, the app removed the
  row and called `requestFocus` on the next row's button at once:
  keyboard focus was on the next row, and TalkBack ended on Back, the top
  of the screen (round 3, `s1`), or on the row above (round 2, `r1`);
  waiting, or a `FocusSemanticEvent` to the next row a second later, put
  it on the next row (`s2` to `s4`). In the I03 examples, the same
  `requestFocus` with no event of the app's took TalkBack to the next
  button, and so did an event sent 250 ms after the removal, before the
  framework's request (mutation runs m1 and m2).
- Effect, where it happens: a TalkBack user who confirms a removal is
  sent to the top of the screen, or to the wrong row, and has to find
  their place again.
- On iOS the case is a different one: VoiceOver does not follow
  `requestFocus` at all (probe rows `t`, `s1`, `s2`, `p11`, `p14`), so
  the app has to send a `FocusSemanticEvent` to move it after a removal,
  and it has to come after the framework's request, or the framework's
  is the one VoiceOver is left with. The widget test above shows the
  order: an event sent when `ModalRoute.completed` completes goes before
  the framework's (that future completes in the same `dispose` call,
  first), and one sent a frame later goes after it.
- Workaround, in the SDK: on Android, move keyboard focus with
  `requestFocus` and send nothing more; TalkBack follows it (the I03
  TalkBack walk: TalkBack reads the screen's title, then the next button,
  and stays there). On iOS, also note the question's route
  (`ModalRoute.of` in its builder), wait for its `completed` future and
  then for `WidgetsBinding.instance.endOfFrame`, and send the
  `FocusSemanticEvent` to the next button then, unless keyboard focus has
  left it. There is no fixed delay: until the route has gone the page
  under it is hidden from the screen reader by the route's barrier (read
  in the source: `ModalBarrier` builds a `BlockSemantics`; and seen in
  the I03 widget test "on iOS a request still to come is dropped", where
  the next button is out of the semantics tree while the question is
  closing), so the event is sent one frame after the page is back in the
  tree, before a user can have moved on to it; VoiceOver then takes time
  of its own to act on it (see what is not known, below). Verified in the
  I03 VoiceOver walk on iOS, in all four examples that ask on a press:
  VoiceOver reads the next button and is still on it three seconds
  later; and in `moved on`, VoiceOver's first speech after the double
  tap on Remove is the next button, 1.4 to 1.7 s after it, and a move
  of VoiceOver's own made at once (`moveBackward()`, as a swipe left) is
  still where it went three seconds later. On the web nothing is sent:
  the event does nothing there (read in the source: the web engine's
  handler for `flutter/accessibility` acts only on announcements), and
  VoiceOver follows DOM focus, which follows `requestFocus` (the I03
  VoiceOver walk on the web).
- What is not known: VoiceOver speaks the next button 1.4 to 1.7 s after
  the double tap (the question's closing animation, 150 to 335 ms, is
  part of it), and the walk cannot see when in that time the route has
  gone. A move of VoiceOver's own made about 0.9 s after the double tap,
  before VoiceOver had said anything, ended on the next button
  (`docs/evidence/probes/i03/mutations/`, run `v2`): either it was made while
  the question was still closing, and the event then did what it is
  for, or it was made on the page and undone. A user who moves on that
  fast, before hearing where they are, may be moved again. No slow
  device was measured.
- How to read this entry: Flutter has not added a way to tell the
  Navigator where the screen reader should go when a route closes, or to
  stop its request, yet.
- Upstream issue: not searched yet (D25).

## FL-460

**A shortcut above a text field takes its key before the field can type it, on the web and on iOS; on Android not on the local emulator, and not shown on CI's, where the letter was lost.**

- Status: Confirmed, Flutter 3.47.5. Documented: `EditableText`'s
  documentation, "Interactions Between Shortcuts and Text Input", says a
  `Shortcuts` widget above a field that maps a letter keeps the field from
  receiving it, because the framework is given each key as a key event
  before the platform's text input is. Found in the I04 probe
  (`docs/evidence/probes/i04/`, fixtures `q01`, `q02`, and `q04`).
  Asserted by the I04 web and iOS tests of `bad-page-shortcut` ("Leafy"
  typed in the note becomes "Leay", and a favourite is added), by the I04
  widget test (the key is handled in the note), and by the I04 Android
  tests, which accept either result there and log which (below).
- WCAG: 2.1.4 Character Key Shortcuts: the lost letter is what a shortcut
  that is always on does to someone typing. Not 2.1.1: other keys still
  enter the letter (below).
- What happens: key events reach the framework first, and go on to the
  platform's text input only if nothing handled them. A `CallbackShortcuts`
  or `Shortcuts` binding for F anywhere above the focused field, or a
  `ShortcutRegistry` entry for the whole app, handles the F key, so the
  shortcut runs and no "f" is typed. Measured:
  - Web (Chromium, Playwright's keys): the shortcut ran and the letter was
    lost, for a `CharacterActivator('f')`, a
    `SingleActivator(LogicalKeyboardKey.keyG)`, and a `ShortcutRegistry`
    entry for H. A plain HTML page whose document key handler calls
    `preventDefault` for F loses the letter the same way (the probe's HTML
    control); in Flutter every handled shortcut does that.
  - iOS (simulator, XCUITest's `typeKey`, one key at a time): the same, with
    VoiceOver off and with it on. `typeText` put the letters into the field
    without any key event, past the shortcut, as an on-screen keyboard
    would; an on-screen keyboard itself was not tried.
  - Android, the local emulator (Android 17, Gboard, `hw.keyboard=yes`):
    no letter typed into a field reached the framework as a key event,
    through `input text` in the probe or `Instrumentation.sendStringSync`
    in the I04 tests; the field got every letter and no shortcut ran.
    Read as the input method having the keys first while a field is being
    edited; not confirmed in the Android source. The I04 Android tests
    send the letters both ways, `sendStringSync` and `input keyevent`, each
    in its own launch: in every run on this emulator, at 320 by 640, the
    note got every letter and no favourite was added, and the same way of
    sending an f on the favourite button added one. The same with the
    on-screen keyboard shown beside the hardware one
    (`show_ime_with_hard_keyboard` set to 1 for that run and put back to
    0). Output: `docs/evidence/probes/i04/android_review_*.txt`. (In probe
    round 2, `input keyevent` letters reached neither the framework nor
    the field; not seen again.)
  - Android, CI's emulator (API 35, `google_apis` image, no hardware
    keyboard in its AVD): the I04 test typing "Leafy" with
    `sendStringSync` got "Leay": the f did not reach the note there (CI run
    44472632084, `docs/evidence/probes/i04/ci_android_44472632084.txt`,
    which has the assertion's text). That run did not record the
    favourites line, so that the shortcut took the f, as it does on the
    web and iOS, is inferred and was not seen.
    Which input method it had, and whether its on-screen keyboard was
    showing, was not recorded. Not reproduced on the local emulator, whose
    hardware keyboard setting in its AVD was not changed: it is shared.
  The same shortcut away from the field works on all three platforms.
- Other ways to the letter, under a shortcut for a lowercase f, measured
  with `bad-page-shortcut`: on the web Shift+F types a capital F (a
  `CharacterActivator('f')` does not match "F"), and an f pasted with
  Control or Command+V goes in through the browser's own paste (I04 web
  tests). On iOS Shift+F types a capital F, an f pasted with Command+V
  goes in once iOS's question whether the app may paste is answered, and
  `typeText`, which sends text the way an on-screen keyboard does, puts
  an f in (I04 iOS tests; outcomes in
  `docs/evidence/probes/i04/review_evidence_run.txt`). Each after a plain
  f had been lost in the same launch.
- Effect: someone typing a note on a hardware keyboard sets off the
  shortcut with every f, and the f does not appear; they have to type a
  capital or paste the letter in.
- Workaround, in the SDK and documented: a `Shortcuts` around the field
  that maps the same key to `DoNothingAndStopPropagationIntent`, so the
  shortcut stops there and the key is left for the field (I04
  `good-turn-off` and `good-remap`, `_TypeF`). Verified in the I04 widget,
  web, and iOS tests: "Leafy" is typed whole and the shortcut still works
  on every other control. Better still, put the shortcut on the control it
  acts on, so it is never above a field (I04 `good-on-focus`).
- How to read this entry: this is how Flutter is documented to work, not
  a defect in it. It is logged because a page-wide shortcut, the usual way
  to add one, breaks typing on the web and iOS. On Android it was not
  shown to: the local emulator (Android 17) typed the f, and CI's
  (Android 15) lost it in a run that did not record whether a favourite
  was added.
- Upstream issue: not searched yet (D25).

## FL-461

**A text field's done, go, search, or send action takes keyboard focus away and gives it to no control.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Framework source read:
  `widgets/editable_text.dart` (`_finalizeEditing`): unless the field has
  an `onEditingComplete`, these actions call `FocusNode.unfocus()`, which
  leaves focus on the screen's scope; `next` and `previous` move focus to
  the next or previous control instead. Found in the I04 probe (fixtures
  `q09`, `q12`, and `q13`, on the web, Android, and iOS), and asserted by
  the I04 tests of every example on every layer: after Enter saves the
  note, no control has focus, and the next Tab goes to Back.
- WCAG: none failed as written. A keyboard user loses their place.
- What happens: Enter on a hardware keyboard in a single-line field
  arrives as the field's action, so `onSubmitted` runs, on all three
  platforms (the probe; a multi-line field adds a line instead). The field
  then gives up focus to nothing. With an on-screen keyboard that is what
  hides the keyboard. With a hardware keyboard, focus is nowhere until the
  next Tab, which starts again from the top of the screen.
  - Android's own text field does not do this: for the done action it
    hides the on-screen keyboard and leaves focus on the field (read in
    the Android source: `TextView.onEditorAction`).
  - HTML: Enter in a form's text field submits the form, and the HTML
    standard's implicit submission says nothing of moving focus. In
    Chromium, a plain HTML form's input kept focus after Enter (the
    probe's HTML control).
- Effect: after each note, a hardware keyboard user has to Tab back down
  from the top of the screen to the field.
- Workaround, in the SDK: an `onEditingComplete` that does the work (or
  does nothing, leaving it to `onSubmitted`) keeps focus on the field; the
  on-screen keyboard then stays up as well, since Flutter hides it by
  taking focus away. Not applied in the I04 examples, which keep the
  default and its documented on-screen keyboard behaviour; where focus
  should go after an action is I03's subject.
- Also in F12 (2026-12-18): at a stepper's limit keyboard focus is handed to its field (FL-633), so a keyboard user's next Enter is this done action and takes focus off every control.
- The same in F15 (2026-12-19): an editable `DropdownMenu` chooses on
  Enter through its field's `onSubmitted`, and its field keeps the
  default `onEditingComplete`, for which `DropdownMenu` has no
  parameter: after Enter focus is on no control and the next Tab goes to
  Back (F15's widget test, Android test and web spec; on iOS a letter
  typed after Enter lands nowhere, F15's iOS test), in
  `good-dropdown-menu`. `Autocomplete` chooses on Enter through the
  field its `fieldViewBuilder` builds, so the workaround above applies:
  F15 `good-autocomplete` gives its `TextFormField`
  `onEditingComplete: () {}`, and focus stays in the field (the same
  tests, each with the `DropdownMenu` as its control). On the web the
  browser's focus still leaves the field (FL-664).
- Upstream issue: not searched yet (D25).

## FL-463

**A `PageView` takes no keyboard focus and has no keys.**

- Status: Confirmed, Flutter 3.47.5. Observed first in the I04 probe
  (fixture `q07`): in the Tab order recorded on the web, Android, and iOS,
  Tab never stopped on the page view. Asserted by C17's widget and web
  tests of `bad-swipe-only`, each written to fail when a key turns the
  page, with a swipe as the control.
- What happens: the pages change with a swipe, and with a screen reader's
  scroll action (C17's widget tests). Nothing in the page view takes focus.
  With focus on a button in a page, the arrow keys, Page Down, Home and
  End do not turn it: in Chromium the Right arrow moved a page
  whose content does not scroll a little, and it sprang back
  (`docs/evidence/probes/c17/web.txt`).
- Effect: a keyboard user cannot turn the pages (2.1.1), unless the app
  adds a control or keys for it.
- Workaround, in the SDK: buttons beside the page view that call the
  controller's `animateToPage` or `jumpToPage`, "Previous slide" and "Next
  slide" (C17 `good-widgets`). They are the single tap that 2.5.1 asks for
  as well. Not built: a `FocusableActionDetector` round the page view with
  Left and Right mapped to `previousPage` and `nextPage`, as the I04
  examples do for their strip of photos.
- The same for every scroll view, and what was tried: FL-820 (I14).
- Upstream issue: not searched yet (D25).

## FL-464

**A `Shortcuts`, `CallbackShortcuts`, or `Focus` around plain text makes that text the name of a node holding every control inside it.**

- Status: Confirmed, Flutter 3.47.5. Asserted by the I04 widget tests
  "the SDK on its own (FL-464)", written to fail when the wrapper stops
  adding a node. Framework source read: `widgets/focus_scope.dart`
  (`Focus` wraps its child in `Semantics(focusable: ...)` when
  `includeSemantics` is true, the default) and `widgets/shortcuts.dart`
  (`Shortcuts` and `CallbackShortcuts` are each a `Focus` that takes no
  focus; `Shortcuts` passes on its own `includeSemantics`, which is true by
  default, and `CallbackShortcuts` has no such parameter). Found in the
  I04 build.
- What happens: the wrapper's `Semantics` forms a node. Text inside it
  that has no node of its own is merged into that node as its name, and
  every control inside it becomes its child. In a widget test, a `Text`
  and a button inside any of the three give one node named by the text,
  with the button under it; without the wrapper, or with the text in a
  `Semantics(container: true)` of its own, they are side by side.
- Seen with VoiceOver, in the I04 examples before the workaround, where a
  `CallbackShortcuts` around the whole example held the line of keys as
  plain text (first transcripts, kept in `docs/evidence/probes/i04/`):
  - Web, Chromium and WebKit: VoiceOver read the line of keys followed by
    "group", then the controls, then "end of" the line and "group": the
    whole example became a group named by that line
    (`voiceover-web-first-run.md.txt`).
  - iOS: VoiceOver read the line before the strip it was written under,
    in those three examples only (`voiceover-ios-first-run.md.txt`).
  - Android: not looked at (the TalkBack walk moves TalkBack's focus to
    each control, not along the tree).
- WCAG: none failed in the I04 examples; on the web a group with a
  misleading name is 1.3.1 Info and Relationships territory.
- Effect: adding a shortcut around a screen can rename and regroup what
  a screen reader hears, with no change to how it looks.
- Workaround, in the SDK: give plain text inside a shortcut its own node,
  `Semantics(container: true)` (I04 `_KeysHint`). Verified in the I04
  widget tests and in the second web and iOS VoiceOver transcripts, where
  the line of keys is a stop of its own before the strip. Not tried:
  `includeSemantics: false` on `Shortcuts` or `Focus`.
- Upstream issue: not searched yet (D25).

## FL-480

**A route closes on Escape only when its barrier can be dismissed, and on Back and VoiceOver's escape gesture whether it can or not.**

- Status: Confirmed, Flutter 3.47.5. Framework source read:
  `widgets/routes.dart`, where every `ModalRoute` puts an action for
  `DismissIntent`, the intent `WidgetsApp` maps Escape to, around its
  content, and that action is enabled only when the route's
  `barrierDismissible` is true; Android's Back and the global Back action
  send `popRoute`, which pops the route on top through
  `Navigator.maybePop` without looking at the barrier (read in the source:
  `widgets/binding.dart`, `handlePopRoute`). On iOS VoiceOver's escape
  gesture, when no element on its way up has the dismiss action, reaches
  the engine's view controller, which sends the same `popRoute` (read in
  the engine source: `accessibilityPerformEscape` in
  `FlutterViewController.mm`; not measured, see I08's spec). Found in the
  I08 probe (`docs/evidence/probes/i08/`, fixtures `e1` to `e6`, `e16` to
  `e19`, and `e22`); where each was measured:
  - Escape: every one of those fixtures in a widget test as Android and as
    iOS, and on the web in Chromium (`flutter_test.txt`,
    `web_round2.txt`); on the Android emulator `e1`, `e2`, `e5`, `e6`,
    `e18`, and `e19` (`android.txt`; in rounds 3 and 4 no key sent to the
    app reached Flutter, so their Escape rows for `e3`, `e4`, `e16`, `e17`,
    and `e22` show nothing); on the iOS simulator `e1`, with Escape sent
    as Command+period (`ios_round3.txt`).
  - Back (the Back key and the global Back action): every one of them on
    the Android emulator (`android.txt`, `android_round3.txt`,
    `android_round4.txt`), and `popRoute` in the widget test. On the web
    the browser's Back, as its history event, closed I08's sheets,
    dismissible or not (`web_back.txt`; the web engine sends `popRoute`
    for it, read in the source: `SingleEntryBrowserHistory`).
  - A hardware keyboard's Back (Meta+Escape and Meta+Left): `e1`, `e2`,
    `e3`, `e6`, `e17`, and `e19` on the Android emulator
    (`android_round3.txt`, `android_round4.txt`).
  Asserted by the I08 widget tests "the SDK on its own", by every I08
  layer's tests of `bad-not-dismissible`, and by the I08 Android tests of
  Back, the global Back action, and the keyboard's Back.
- WCAG: 2.1.2 No Keyboard Trap, when the route has no control that
  closes it.
- What happens:
  - `showDialog`, `showModalBottomSheet`, `showGeneralDialog`,
    `showCupertinoModalPopup`, a popup menu, a dropdown, and the date
    picker close on Escape when their barrier can be dismissed; with
    `barrierDismissible: false` (or `isDismissible: false`), Escape does
    nothing. `showCupertinoDialog`, `showGeneralDialog`, and
    `showCupertinoSheet` cannot be dismissed by default, so Escape does
    nothing to them unless the app says so.
  - The Back key and the global Back action closed every one of them on
    the Android emulator, those that cannot be dismissed included, and so
    did Meta+Escape and Meta+Left on the fixtures they were tried on:
    Android's system shortcuts turn those chords into Back before the app
    sees them (AOSP `InputGestureManager` in `android16-release`; in
    `android15-release`, `PhoneWindowManager`, which also turns
    Meta+Backspace into Back; Meta+Backspace did nothing on the API 37
    emulator). Only a `PopScope` with `canPop: false` stopped them (fixture
    `e19`, which also kept Escape and the barrier's dismiss action from
    closing it).
  - A route whose barrier cannot be dismissed has no node with the dismiss
    action either: a screen reader's Dismiss action has nothing to act
    on (fixtures `e2`, `e6`, `e17`).
  - An Escape that nothing handled did not become Back on the Android
    emulator (the probe's `backControl`, and `e2` and `e6` in
    `android.txt`): the screen stayed. Escape alone is not Back there;
    Meta+Escape is.
  - On the iOS simulator the Escape key typed from XCUITest never reached
    Flutter, with VoiceOver on or off, while Tab in the same launch did
    (`ios.txt`, `ios_round2.txt`); Command+period, iOS's own key for
    cancel, arrived as Escape and closed `e1` and the probe's own overlay
    that handles Escape (`ios_round3.txt`), on iOS 27.0. On CI's iOS 26.5
    simulator it did not close the I08 layers every time, even with
    keyboard focus shown in them: in every place in one run, in one of
    three in the next (`ci_ios_26_5.txt`, `ci_ios_26_5_rerun.txt`; I08's
    spec, section 7), so I08's iOS Escape checks run on iOS 27 only.
    Whether this is XCUITest's or iOS's was not found. Whether a hardware
    keyboard's Escape key reaches the app was not tried.
- Added in C08 (2026-12-09): an `AlertDialog` shown with
  `barrierDismissible: false` (`docs/evidence/probes/c08/`, fixture
  `d16`): Escape did nothing in the widget test as Android and as iOS, in
  Chromium, and on the iOS 27.2 simulator (Command+period), and Tab went
  round its two buttons on all three, which close it; so the dialog can be
  left, by its buttons, though not by Escape. Every C08 example's dialog
  can be dismissed, and its tests assert Escape closing it where keyboard
  focus is in it.
- Added in C09 (2026-12-09): whether `barrierDismissible: false` is right
  for an alert that asks before something is lost. In the C09 probe
  (`docs/evidence/probes/c09/`, fixture `a12`, an `AlertDialog` with focus
  on Cancel) Escape did nothing, in the widget test as Android and as iOS
  and in Chromium, and Cancel, which focus was on, closed it. C09 leaves
  its alerts dismissible: Escape is the keyboard's way out of an alert
  dialog as of any modal dialog (APG: Alert and Message Dialogs, whose
  keyboard interaction is the modal dialog's), the alert's route treats
  Escape, Back and VoiceOver's escape gesture as Cancel, and Cancel loses
  nothing, so a stray tap on the barrier costs nothing either. Its tests
  assert that Escape, the Back key, the global Back action and the pop
  the engines send close the alert with "Cancelled" counted and nothing
  deleted.
- Added in C10 (2026-12-09): `showModalBottomSheet` with
  `isDismissible: false`, C10 `bad-not-dismissible`, asserted by its
  tests on every layer: Escape is not handled in the widget test as
  Android and as iOS, and does nothing in Chromium, on the Android 17
  emulator and on the iOS 27.2 simulator (Command+period); no node has
  the dismiss action, and a tap on the scrim does nothing. Its drag
  handle, a button named "Dismiss", still closes it by its tap action (a
  semantics action: a touch on the iOS simulator did not), and so do its two
  buttons, which Tab reaches; Back and the global Back action close it on
  Android. `showCupertinoSheet` with its defaults (`CupertinoSheetRoute`
  is not dismissible) did not close on Escape in the widget test or on the
  iOS simulator, and did on `popRoute` (C10 probe, fixture `s14`,
  `docs/evidence/probes/c10/`). A persistent sheet, `showBottomSheet`, is
  no route and has no barrier: Escape did nothing to it either (`s11`, and
  C10 `bad-persistent`), and Back closed it in C10 `bad-persistent`, a
  pushed route (in the probe, with `s11` on the app's only route, Back
  closed the app: FL-742).
- Effect: a sheet or dialog made not dismissible, so that a stray tap
  does not close it, is closed by Back and by a screen reader's gesture
  but not by Escape. If it has no button that closes it, a keyboard user
  on iOS cannot leave it: Tab goes round its controls (I08
  `bad-not-dismissible`; measured on the iOS 27.0 simulator, with Escape
  sent as Command+period; on earlier iOS Escape is not verified). On Android the keyboard's Back, Meta+Escape,
  still closes it, but nothing tells the user so, and Escape, the key the
  rest of the app answers, does nothing. On the web the browser's Back
  closes it the same way (measured as the history event, `page.goBack()`,
  in I08's web tests; the browser's keyboard shortcut itself was not
  sent), and Tab leaves the page for the browser's own controls, then
  comes back to it.
- Workaround, in the SDK: leave the barrier dismissible, as I08
  `good-material` and `good-cupertino` do; or, where it must not be, give
  the route a button that closes it, which Tab reaches.
- How to read this entry: this is how the SDK is written, and
  `barrierDismissible` is documented as being about a tap on the barrier;
  it is logged because one flag decides both a tap and the standard
  keyboard exit, and three of the SDK's dialog functions default to no
  keyboard exit at all.
- Upstream issue: not searched yet (D25).

## FL-481

**Nothing closes an overlay that is not a route, and Back pops the screen under it.**

- Status: Confirmed, Flutter 3.47.5. Found in the I08 probe
  (`docs/evidence/probes/i08/`, fixtures `e14`, an `OverlayEntry`, and
  `e15`, an `OverlayPortal`): in a widget test as Android and as iOS, on
  the web (Escape), on the Android emulator (`e14`: Escape, Back, the
  global Back action, Meta+Escape, and Meta+Left; `e15`: Back and the
  global Back action, `android_round3.txt` and `android_round4.txt`). Asserted by the
  I08 widget tests "an OverlayPortal: Escape is not handled, and popRoute
  pops the screen under it" and "an OverlayEntry stays on after popRoute
  pops its screen", and by every I08 layer's tests of `bad-no-escape` and
  `bad-back-leaves`.
- WCAG: 2.1.2 No Keyboard Trap, when the overlay keeps keyboard focus
  and has no control that closes it.
- What happens: an `OverlayEntry` or `OverlayPortal` has no route, so
  nothing in it answers `DismissIntent`: Escape is not handled. Back, and
  VoiceOver's escape gesture when nothing takes it on the way (read in
  the source, FL-480), pop the route on top, which is the screen the
  overlay was shown from. An `OverlayPortal` goes with its screen; an
  `OverlayEntry` inserted from a screen is not part of it and stays on,
  over the screen before (the probe's Home screen on Android, and the
  widget test). No node of the overlay has the dismiss action unless the
  app gives it one.
- Effect: a menu, popover, or panel drawn by hand ignores Escape; on
  Android, Back takes the user off the screen and can leave the panel
  floating over another one. On the web the browser's Back, as its
  history event, did the same in I08 `bad-back-leaves` (`web_back.txt`).
- Workaround, in the SDK, verified at every I08 layer in `good-widgets`:
  an `Actions` with an action for `DismissIntent` around the overlay,
  where keyboard focus is, for Escape; a `PopScope` on the screen, with
  `canPop` false while the overlay is shown and `onPopInvokedWithResult`
  closing it, for Back and the escape gesture at the root;
  `Semantics(onDismiss:)` on the overlay, for TalkBack's Dismiss action
  and for VoiceOver's escape gesture made inside it (read in the source:
  `accessibilityPerformEscape` in the iOS engine's `SemanticsObject.mm`).
  Or show it as a route (`showGeneralDialog`), which does the first two
  by itself (FL-480).
- How to read this entry: an overlay is documented as a stack of
  entries with no navigation of its own; it is logged because the usual
  way to draw a custom menu or popover gets none of what a route gets.
- C11 (2026-12-09) measured Flutter's anchors, which are drawn in the
  overlay (`docs/evidence/probes/c11/`): `MenuAnchor`, `RawMenuAnchor`,
  and `CupertinoMenuAnchor` do answer Escape, while keyboard focus is on
  their button or in the panel (`RawMenuAnchor` maps it to
  `DismissIntent` round both, read in the source), and close on a tap
  outside; Back, the global Back action, the browser's Back, and
  `popRoute` popped the screen under the first two on Android, the web,
  and in the widget test, and under `CupertinoMenuAnchor` on Android and
  in the widget test (on the web Enter did not open it, FL-002); no node
  of the panel had the dismiss action on Android.
  The workaround above (a `PopScope` and `Semantics(onDismiss:)`) is
  verified in `good-material` and `good-widgets` at every C11 layer (the
  widget tests; the tree and keyboard tests on Android, iOS, and the web;
  TalkBack; VoiceOver on iOS; VoiceOver on the web in Chromium), and
  its absence by C11 `bad-back-leaves`. C14's probe found the same for
  menus.
- The same in C14 (2026-12-09), for Flutter's own menus:
  `MenuAnchor`'s and `CupertinoMenuAnchor`'s menus are overlays, not
  routes. With the menu open, Android's Back key, TalkBack's Back gesture
  (the global Back action), the browser's Back and the widget test's
  `popRoute` take the user off the example's screen, menu and all, to the
  technique's screen; Escape closes the menu. Asserted by C14's widget
  test, Android test, web spec and TalkBack walk for `good-anchor`,
  `good-cupertino` and `bad-no-autofocus`, each with Escape as the
  positive control. `PopupMenuButton`'s menu is a route, and Back closes
  it. Neither anchor has a parameter for Back; the workaround above,
  `PopScope` and `onDismiss`, would be hand-built in a menu, so C14 does
  not apply it.
- The same in F13 (2026-12-18): a `DropdownMenu`'s list is a
  `MenuAnchor` overlay, and Back (the key and the global action) leaves
  the screen with the list open. Asserted by the F13 widget test and
  Android test for `bad-select-only-menu`, with Escape as the positive
  control in the same launch. A `DropdownButton`'s menu and a
  `showCupertinoModalPopup` are routes, and Back closes them.
- The same in F15 (2026-12-19), for a text field's suggestions:
  `Autocomplete`'s list and an editable `DropdownMenu`'s are overlays,
  not routes. With the list open, the Android Back key and TalkBack's
  Back gesture first hide the soft keyboard, with the list still open,
  and then leave the screen; the browser's Back and the widget test's
  `popRoute` leave it at once. Escape closes the list. Asserted by F15's
  widget test, Android test (both Backs, in every example) and web spec,
  with Escape as the positive control. Neither widget has a parameter
  for Back.
- The same in C15 (2027-01-02) for a `MenuBar`: with a menu open, Android's
  Back key and global Back action, the browser's Back and the widget test's
  `popRoute` leave the screen. Asserted for every C15 example by its widget
  test, Android test and web spec. A `PopScope` round the page that calls
  the bar's `controller.close()` while `isOpen` is true was probed (b12):
  the first Back closes the menus, with keyboard focus back on the control
  before, and the second leaves, in the widget test, in Chromium and on
  Android. Its cost: the app has to rebuild `canPop` as the menus open and
  close (`SubmenuButton.onOpen` and `onClose`). C15 does not apply it, as
  C14 does not.
- Upstream issue: not searched yet (D25).

## FL-482

**On the web, Escape does not hide a tooltip while the page has no keyboard focus.**

- Status: Confirmed, Flutter 3.47.5, web (Chromium, Playwright). Found
  in the I08 probe (`docs/evidence/probes/i08/web_round2.txt`, fixture
  `e10`): a `Tooltip` shown by hovering, with no element of the page
  focused, stayed after Escape, and stayed while the pointer stayed;
  with DOM focus on the tooltip's own button, Escape hid it. Framework
  source read: `widgets/app.dart`, where `WidgetsApp` hides tooltips on
  Escape from a `Focus` of its own, which a key reaches only on its way
  up from the focused node, and `widgets/view.dart`, where a view that
  loses focus parks focus on the root scope, above `WidgetsApp`, "so
  that no descendant node will be given focus, and there's no widget
  that can receive keyboard events". Asserted by the I08 widget test "a
  tooltip: Escape hides it while focus is in the app, and not while focus
  is above it", which sends the view's loss of focus.
- WCAG: 1.4.13 Content on Hover or Focus, for content shown on hover that
  must be dismissible without moving the pointer.
- Also seen, on the Android emulator: a tooltip shown by the long-click
  accessibility action, with focus on the screen, stayed after Escape
  (`docs/evidence/probes/i08/android.txt`, `tooltip`); the cause was not
  looked into. In the widget test, as Android, a tooltip shown by a
  long press was hidden by Escape. On the iOS simulator the probe's
  Escape did not reach Flutter at all (FL-480), so the tooltip stayed;
  Command+period was not tried on it.
- The plan (section 2.6) says Escape on tooltips on the web needs
  Flutter 3.50. On the pinned 3.47.5 Escape does hide a tooltip on the web
  when focus is in the page; what 3.50 changes was not checked.
- C12 (2026-11-21) measured it again. On the web, with no element of the
  page focused (`blur()`), Escape left every Material tooltip of the probe
  shown, and after a click on an empty part of the page, which gives
  Flutter focus, Escape hid it (`docs/evidence/probes/c12/web_round2.txt`);
  each C12 good example asserts both (`web_tests/c12_tooltip.spec.js`). On
  the Android emulator Escape hid a tooltip shown by a touch held 800 ms,
  300 ms after the touch ended (`android-tree.txt`, "Escape 300 ms after
  the touch was released"), unlike the long-click action of the I08
  probe; that was one reading per fixture, not asserted. On the load of a
  C12 example the Back button had DOM focus (`web.txt`), so the state
  needs the page to lose focus, for example by a click outside it.
- Where the tooltip covers content, this fails 1.4.13's dismissible
  condition on the web while no element of the page has focus. Every C12
  good example's tooltip does cover content (the widget tests "the shown
  tooltip lies over other text on the screen",
  `docs/evidence/probes/c12/flutter_test_geometry.txt`), so in that state
  they fail 1.4.13 on the web. Escape does work whenever an element of the
  page has focus: the Back button, which has it on a freshly loaded
  example, the Flutter view after any click in it, or the control. The
  tests reach the failing state only with `blur()`; how a real user
  reaches it was not measured.
- Workaround: none in the framework. Flutter has not added a way for
  Escape to reach its tooltips while the page has no focus. A key handler
  of the app's own (`HardwareKeyboard.addHandler` calling
  `Tooltip.dismissAllToolTips()`) did hide it in the probe (t13); it is
  app code, and C12 does not build it.
- Upstream issue: not searched yet (D25).

## FL-483

**A `ModalBarrier` in an `OverlayPortal`'s overlay takes the whole screen out of the semantics tree, the overlay with it.**

- Status: Confirmed in a widget test only, Flutter 3.47.5. Found while
  building I08 `good-widgets`, whose layers were first an `OverlayPortal`
  with a barrier behind them: the semantics tree held only its root.
  Asserted by the I08 widget tests "a ModalBarrier in an OverlayPortal
  empties the semantics tree" and its control "a ModalBarrier in an
  OverlayEntry keeps the panel in the semantics tree".
- What happens: an `OverlayPortal` paints its overlay child in the
  overlay, but in the semantics tree the child sits where the portal
  is, inside the screen (seen in the semantics dump). A `ModalBarrier`
  builds a `BlockSemantics` (read in the source:
  `widgets/modal_barrier.dart`), which is documented to drop the
  semantics of what was painted before it in the same semantics
  container; there, the panel painted after it went too. Why was not
  looked into. In an `OverlayEntry` the
  same barrier hides only the screen.
- Effect, if it holds on devices: a hand-made modal built this way is
  silent to a screen reader. Not checked on a device.
- Workaround, in the SDK: put the barrier and the panel in an
  `OverlayEntry`, as I08 `good-widgets` does.
- C11 (2026-12-09): with no barrier, the same placing is what puts an
  anchor's popover next to its button for screen readers, on Android,
  iOS, and the web (C11's tree tests on each); where in the order, before
  or after the button, is FL-760. On the web the overlay's elements come
  after the other children of the button's parent.
- Upstream issue: not searched yet (D25).

## FL-484

**While a tooltip counts as open, `WidgetsApp` takes Escape for it before the app's default Escape shortcut reaches the focused layers; a tooltip still hiding when a screen is pushed over it took every Escape.**

- Status: Observed, Flutter 3.47.5, web (Chromium, Playwright, on this
  Mac), in two states, both in probes; no test in the repository
  reproduces either. Found in I08 (`docs/evidence/probes/i08/README.md`,
  round 6; `web_flake.txt`, `web_flake_hover.txt`,
  `web_flake_hover2.txt`, `web_flake_hover3.txt`).
  - The first Escape, with a tooltip shown by hover, in all three good
    examples: on the technique screen the mouse rests on Back for a
    second, until its tooltip shows; then, with the mouse left there, the
    keyboard opens the example (Tab and Enter) and shows its layers (Tab
    and Enter on Map layers). Unthrottled, Flutter seeing Linux, Escape
    sent with no added wait once DOM focus was on Contour lines (for the
    sheet and the popup, after the one Tab from the route's scope, also
    sent at once), timed from Enter on Map layers to Escape
    (`web_flake_hover2.txt`): the first Escape left the layers shown in
    20 of 20 runs of `good-widgets` (152 to 218 ms) and 20 of 20 of
    `good-material` (116 to 199 ms); in `good-cupertino`, whose popup took
    longer to reach Contour lines (282 to 452 ms), in all 11 runs with
    Escape at 383 ms or less, and in none of the 9 at 398 ms or more. A
    second Escape, sent about six seconds after the first (after a 5 s
    wait for the layers to close and a further second), closed them in
    every run where it was sent. Sent 200, 500, or 1000 ms after the first
    (third version, release build, `web_flake_hover3.txt`; the layers
    still shown just before it in every run), it closed `good-widgets`'
    layers in 60 of 60 runs (20 at each gap; within 9 to 30 ms) and
    `good-material`'s sheet in 30 of 30 (10 at each gap; within 193 to
    244 ms). An earlier version of the probe (`web_flake_hover.txt`) saw the
    same in `good-widgets`, with Escape sent within a 50 ms poll of focus
    reaching Contour lines (time not recorded): 28 of 28 runs as Linux, 10
    of 10 as macOS; in its probe build (4 runs, as Linux, Escape after a
    walk of the widget tree) the example screen's own Back tooltip was in
    the tree at the first Escape, in its route under the layers' barrier,
    and gone after it; whether it could be seen there was not checked.
    With 400, 1000, or 3000 ms between focus reaching Contour lines and
    Escape, as Linux, the first Escape closed `good-widgets`' layers in 4
    of 4 runs at each. That version's route runs, as Linux, with about
    six seconds from Enter to Escape, closed in 10 of 10 each, and its
    probe build
    (`good-material`, 3 runs, as long) had no Back tooltip in the tree
    then. So no difference was seen between the overlay and the routes at
    comparable timing, and, going by the `good-cupertino` runs, the state
    lasts about 400 ms from the layers being opened here. With the CPU
    throttled (the same probe, as Linux, 10 runs each,
    `web_flake_hover2.txt`): at two times slower, the first Escape left
    the layers shown in 10 of 10 of `good-widgets` (154 to 220 ms) and of
    `good-material` (128 to 171 ms), and a second Escape, about six
    seconds after the first, closed them in all 20;
    at four times slower, in 10 of 10 of `good-widgets` (199 to 259 ms)
    and 6 of 10 of `good-material` (226 to 317 ms; the 4 that closed were
    at 262 ms or later), and a second Escape about six seconds after the
    first left them shown in 4 of the 10 `good-widgets` runs and 3 of the 6 `good-material`
    runs where it was sent. Made into a test of `good-widgets` in the I08
    web spec, it held unthrottled and at two times slower but not at four
    (`web_flake_test_attempt.txt`), so it is not a test.
  - Every Escape, with a tooltip left open under another screen: on CI
    (GitHub's ubuntu runner) the positive control of I08's "bad-no-escape:
    Escape does nothing" test failed now and then. Here it was reproduced
    only with the probe that does that test's steps
    (`probe_web_flake.spec.js.txt`), Flutter seeing Linux and Chromium's
    CPU throttled (CDP `Emulation.setCPUThrottlingRate`), two workers, in
    release and probe builds: Escape did not close `good-widgets`' layers
    within five seconds in about 15% of runs at four times (4 of 30, 1 of
    10, 3 of 30, 1 of 30, 6 of 40, 7 of 40, 5 of 30) and in 2 of 30 at two
    times. After a mouse click on Back and then on the example's title,
    the technique screen's Back tooltip was still in the tree, in that
    screen's route, now under the pushed example with its tickers off.
    Escape reached Flutter with focus on Contour lines, `WidgetsApp`'s
    tooltip `Focus` returned `handled`, and the layers' `DismissIntent`
    action did not run; a second Escape about six seconds after the first
    (after the 5 s wait and a further second) did the same.
    Controls, with the same steps: 0 of 30 with Flutter seeing macOS at
    four times; 0 of 20 unthrottled as Linux; 40 of 40 closed, as Linux
    at four times, when the mouse was moved off the app bar for a second
    before the title was clicked. In 30 runs as Linux at four times that
    listed tooltips, the Back tooltip was in the tree at the title click
    every time, and still there at the Escape in exactly the 5 that
    failed. The same steps on the `bad-not-dismissible` and
    `good-material` pair, as Linux at four times: 40 of 40 closed.
- What happens, read in the source (`widgets/app.dart`,
  `widgets/raw_tooltip.dart`): `WidgetsApp` wraps the app in a `Focus`
  whose key handler, on an Escape key down, calls
  `RawTooltip.dismissAllToolTips()` and returns `handled` when that
  returns true, which it does whenever any tooltip is in the list of open
  tooltips, wherever it is. That `Focus` is below the app's `Shortcuts`
  that turns Escape into `DismissIntent`, so a key on its way up from the
  focused node reaches it first, and the layers' action never sees that
  Escape (also measured: in the probe's trace of the focus chain, the
  tooltip `Focus` ran before that `Shortcuts`). That is the order for the
  app's default Escape mapping, which every route and the I08 examples
  rely on. A `Shortcuts` nearer the focused node, inside the layers, comes
  before that `Focus`: `FocusManager` sends a key from the focused node
  up through its ancestors and stops at the first that handles it (read
  in the source, `widgets/focus_manager.dart`; measured below, under
  Workaround). A tooltip leaves the list
  only when its hide animation ends
  (`RawTooltipState._handleStatusChanged`). Not measured: that the Back
  tooltip stayed in the list because its route's tickers were off before
  its hide animation ended. The source has a TODO above that `Focus`
  citing flutter/flutter#180319, to use actions and shortcuts for this
  instead; read in the source only, the issue not searched (D25).
- Effect: with the layers open, Escape, their standard way out, does
  nothing: in the first state on the first press, made within about
  400 ms of the layers being opened while the mouse rests on Back, whose
  tooltip is shown, in an overlay or a route; in the second, on every press until the user leaves
  the screen. In `good-widgets` Tab stays in the layers (`closedLoop`).
- WCAG: none as written. 2.1.2 No Keyboard Trap needs focus to be movable
  away with the keyboard: in the first state a second Escape did it,
  every time it was sent (about six seconds after the first in all three
  good examples, and 200, 500, or 1000 ms after it in `good-widgets` and
  `good-material`); in
  the second, whether the browser's Back still closed the layers was not
  measured, so no failure is claimed. 1.4.13 Content on Hover or Focus is
  about dismissing the hover content itself, and in the first state the
  tooltip was gone from the tree after the first Escape (4 runs of
  `good-widgets`); in the second it was under another screen. What a user meets is an Escape that seems to do nothing.
- Not measured: real hardware without throttling, other browsers,
  Android or iOS with a mouse or trackpad, and touch. A keyboard-only
  user: I08's web tests that open an example by its address and show the
  layers from the keyboard alone (Tab passes Back on the way, and each
  key is followed by 400 ms) found Escape closing them every time; in the probes a tooltip was in the tree only
  after the mouse had rested on Back; whether one shows on keyboard focus
  was not checked. Whether a keyboard-only or touch user can reach either
  state was not measured.
- Workaround: none built into the examples. Measured in a probe only: a
  local `Shortcuts` mapping Escape to `DismissIntent` round the layers
  (round `good-widgets`' layers, inside their `Actions`, and round
  `good-material`'s sheet content; `probe_web_local_shortcuts.diff.txt`).
  With the first state's steps and timing (unthrottled, Flutter seeing
  Linux, a profile-mode probe build), the first Escape closed the layers
  in 20 of 20 runs of `good-widgets` (85 to 205 ms from Enter on Map
  layers to Escape) and 20 of 20 of `good-material` (115 to 203 ms); in
  the same probe build without it, in 0 of 10 of each (111 to 233 ms and
  110 to 180 ms) (`web_flake_hover3.txt`). After the layers had closed,
  Back's tooltip was in the tree, with the mouse still resting on Back;
  whether that Escape left it open or it showed again on hover was not
  separated. Not measured with it: the every-Escape state, the other
  examples, throttled CPUs, other browsers and platforms. The examples do
  not use it: by the rule of the register of custom solutions
  ([custom-solutions.md](custom-solutions.md)), a `Shortcuts` or
  `Actions` built round a framework widget to work around a limitation is
  a custom solution (C12 `good-cupertino`'s `Actions` is the precedent),
  and adopting one is the owner's decision. Read in the source, not
  measured: `TooltipVisibility(visible: false)` stops Material tooltips
  from showing, at the cost of the tooltips themselves.
  I08's web tests move the mouse off the app bar and wait until no
  tooltip is shown before they open a good example in the positive
  controls, so that this does not decide them.
- C08 (2026-12-09): measured with a dialog, in a probe only
  (`docs/evidence/probes/c08/web_hover.txt`,
  `probe_web_hover.spec.js.txt`; release build, unthrottled, Flutter
  seeing Linux, 10 runs each). In `good-material` (`showDialog` with a
  `Dialog`), with the mouse resting on the example screen's Back for a
  second, then Tab to Share trip, Enter, and Escape as soon as the dialog
  was on the page (75 to 97 ms after Enter), the first Escape left the
  dialog open in 20 of 20 runs. The keyboard was not trapped: a second
  Escape, about two seconds after the first, closed it in 10 of 10, and
  Tab to Cancel and Enter closed it in 10 of 10. The control, the mouse at
  the bottom of the page instead, closed it on the first Escape in 10 of
  10 (98 to 135 ms). C08's web status is a limitation for it, as I08's
  is; its web tests move the mouse off the app bar before they open a
  dialog, so that this does not decide them.
- C09 (2026-12-09): measured with an alert, in a probe only
  (`docs/evidence/probes/c09/web_hover.txt`,
  `probe_web_hover.spec.js.txt`; C08's probe, on C09 `good-material`;
  release build, unthrottled, Flutter seeing Linux, 10 runs each). With
  the mouse resting on Back for a second, then Tab to Delete photos,
  Enter, and Escape as soon as the alert was on the page (75 to 97 ms
  after Enter), the first Escape left the alert open in 20 of 20 runs. A
  second Escape closed it in 10 of 10, and Enter, on Cancel where focus
  started, closed it as Cancel in 10 of 10. The control, the mouse at the
  bottom of the page, closed it on the first Escape in 10 of 10 (104 to
  118 ms). C09's web status is a limitation for it, as C08's is; its web
  tests move the mouse off the app bar before they open an alert.
- C10 (2026-12-09): not measured again. The modal bottom sheet and the
  Cupertino modal popup close on Escape through the same default Escape
  shortcut as C08's dialog (`DismissIntent` to the route's `ModalRoute`;
  I08), so this entry is one of the three that make C10's web status a
  limitation, with FL-740 and FL-741 (C10 is a limitation on Android and
  iOS too, for FL-740); its web tests move the mouse off the app bar
  before they open a sheet from the keyboard, as C08's do.
- See also [FL-482](#fl-482): the same handler, which a key reaches only
  on its way up from a focused node.
- Also in F16 (Flutter 3.47.5, web, Chromium): with the mouse resting for
  a second and a half on the date picker's Next month, whose tooltip then
  shows, the first Escape left the picker open in 5 of 5 runs and a second
  Escape closed it; with the mouse off the controls the first Escape
  closed it in 3 of 3 (`docs/evidence/probes/f16/web_fl484.txt`). Kept as
  the F16 web test "FL-484: with the mouse resting on Next month ...".
- Upstream issue: not searched yet (D25).

<!-- FL-500 to FL-599: Wave 5, visual preferences. Entries in this range go below, in id order. -->

## FL-500

**On the web `accessibleNavigation` says whether the app's semantics are on, not whether a screen reader is running: an app that turns them on at start, as Flutter's web guide says to, is told it is always on.**

- Status: Confirmed, Flutter 3.47.5, web (Chromium and WebKit, Playwright,
  no screen reader running), and the web engine's source read
  (`EngineSemantics.semanticsEnabled`, which sets `accessibleNavigation`
  to its own value, and `EngineSemanticsOwner.updateSemantics`, which calls
  `EngineSemantics.didReceiveSemanticsUpdate`, which turns semantics on at the
  framework's first semantics update). Found in V12.
- WCAG: none of its own; it serves the criteria a technique adapts for.
- What happens: the web engine reports `accessibleNavigation` as whether
  its semantics tree is on. The catalog app calls
  `SemanticsBinding.instance.ensureSemantics()` at start
  (`lib/main.dart`), as Flutter's web accessibility guide says to, so
  `MediaQuery.accessibleNavigationOf` is true with no screen reader
  running, in both browsers (`docs/evidence/probes/v12/web.txt`). Without
  that call (the probe's second build) it is false until something
  activates Flutter's "Enable accessibility" placeholder, which a plain
  click by Playwright did, and true after it
  (`web_noensure.txt`). The change comes at the framework's first
  semantics update, after the first frame: a screen built in that first
  frame reads it false. The engine has no other source for it; browsers
  do not tell a page whether a screen reader is running.
- Effect: on the web an app cannot tell from `accessibleNavigation`
  whether a screen reader is running, and an app that turns semantics on
  is told one always is: a timeout lengthened for screen reader users,
  for example, would be lengthened for everyone (no such app was built).
- Reproduce: `/t/V12/good-media-query` says "Accessible navigation: on"
  with no screen reader, and `/t/V12/bad-read-once`, which reads once in
  the first frame, says "off" (`web_tests/v12_accessibility_settings.spec.js`).
- Workaround: none. Flutter has not added a way to tell a screen reader
  from semantics being on.
- Upstream issue: not searched yet (D25).

## FL-501

**On the web `highContrast` comes from `forced-colors: active` only: `prefers-contrast: more` sets nothing, and `boldText`, `invertColors`, and `onOffSwitchLabels` are never set.**

- Status: Confirmed, Flutter 3.47.5, web (Chromium and WebKit, Playwright's
  `emulateMedia`), and the web engine's source read (`MediaQueryManager`
  listens to `prefers-color-scheme`, `prefers-reduced-motion`, and
  `forced-colors`, and to nothing else). Found in V12.
- WCAG: none of its own; it serves 1.4.3 and 1.4.6 where a technique raises
  contrast on request (V02).
- What happens (`docs/evidence/probes/v12/web.txt`):
  - `forced-colors: active` set `highContrast`, and `MaterialApp` drew its
    `highContrastTheme`, while the page was open.
  - `prefers-contrast: more`, which macOS's Increase contrast and other
    systems' contrast settings set, set nothing: `highContrast` stayed
    false while the page's own `matchMedia('(prefers-contrast: more)')`
    matched.
  - `boldText`, `invertColors`, and `onOffSwitchLabels` were false
    throughout, and the engine has no code that sets them (source read).
    `inverted-colors`, a media feature some browsers report, is not read;
    Playwright cannot set it, so it was not measured.
- Effect: an app that reads `highContrast` is not told of a user's
  request for more contrast made without forcing colours.
- Reproduce: `/t/V12/good-media-query` in
  `web_tests/v12_accessibility_settings.spec.js`, "prefers-contrast: more
  leaves High contrast: off".
- Workaround: none within the framework's settings. Flutter has not added
  `prefers-contrast` to them.
- Upstream issue: not searched yet (D25).

## FL-502

**On iOS Reduce Motion sets only `AccessibilityFeatures.reduceMotion`, which `MediaQueryData` does not carry: `disableAnimations` is never set, so `MediaQuery.disableAnimationsOf` and framework animations ignore Reduce Motion.**

- Status: Confirmed, Flutter 3.47.5, iOS 27.0 simulator: the iOS tree test
  (`testReduceMotionReachesGoodMotionAndNotBadAnimationsOnly`) and the
  probe; the engine's source read (`AccessibilityFeatures.swift`, which
  maps Reduce Motion to `reduceMotion` and has no setting it maps to
  `disableAnimations`). The framework documents it
  (`MediaQueryData.disableAnimations`: "On iOS, reduced motion is exposed
  separately"). Found in V12.
- WCAG: none of its own; it serves 2.3.3 and 2.2.2 where a technique stops
  motion on request (V09).
- What happens: Reduce Motion, turned on in the simulator's Settings app
  while the app ran, set `reduceMotion` and nothing else
  (`docs/evidence/probes/v12/ios.txt`). `MediaQueryData` has no field for
  it, and `MediaQuery` does not rebuild a widget for it: a widget that
  reads `View.of(context).platformDispatcher.accessibilityFeatures` must
  listen with `WidgetsBindingObserver.didChangeAccessibilityFeatures` to
  hear of the change (`good-motion`). On Android "Remove animations" sets
  `disableAnimations` and never `reduceMotion` ("NOT SUPPORTED" in the
  Android engine's `AccessibilityBridge`); on the web
  `prefers-reduced-motion` sets both. So no one flag means "reduce motion"
  on all three platforms.
- Effect: an app that follows the documented `MediaQuery` flag for
  animations is not told to reduce motion for an iOS user who asked for
  it (measured: `bad-animations-only`), and `AnimationController`'s own
  behaviour, which reads `disableAnimations`, does not change. Measured
  in V09's probe (iOS 27.2 simulator, `docs/evidence/probes/v09/`), from
  frames over time: with Reduce Motion on, before the app started and
  turned on while it ran, an `AnimatedSwitcher`, an `AnimatedOpacity`, a
  controller's `forward()`, a `MaterialPageRoute` push and pop, and an ink
  ripple each took as long as with it off (312 to 545 ms), where the same
  request on Android and the web cut them to a few frames; an animated
  GIF kept playing. V09's widget test "a forward animation runs at 5% with
  disableAnimations, and not with reduceMotion alone (FL-502)" holds the
  same. So on iOS an app stops or shortens its motion only where it reads
  `reduceMotion` itself (V09's good examples).
- Reproduce: `/t/V12/bad-animations-only` says "Reduce motion: off" on iOS
  with Reduce Motion on; `/t/V12/good-motion`, which reads both flags,
  says "on".
- Workaround: read both flags, as `good-motion` does and as the
  framework's own `CupertinoMenuAnchor` does (source read). Framework
  animations that read only `disableAnimations` cannot be changed this way.
- Upstream issue: not searched yet (D25).

## FL-503

**On Android `accessibleNavigation` turns on when any accessibility service reads the app's nodes, not only TalkBack, and is off at a screen's first frame even with TalkBack running.**

- Status: Confirmed, Flutter 3.47.5, Android 17 emulator: the probe, the
  Android tree test, and the TalkBack walk; the Android engine's source
  read (`AccessibilityBridge.createAccessibilityNodeInfo` calls
  `setAccessibleNavigation(true)`; it is set false only when touch
  exploration or accessibility is turned off). Found in V12.
- WCAG: none of its own; it serves 2.2.1 where a time limit is lengthened
  for a screen reader user (C13).
- What happens (`docs/evidence/probes/v12/android-summary.txt`):
  - A UI Automator dump, with no accessibility service on, turned
    `semanticsEnabled` and then `accessibleNavigation` on, and both off
    again about 150 ms later, as the dump ended. In the Android tree test,
    whose own connection (UiAutomation) reads the screen, `good-media-query`
    said "Accessible navigation: on" with no screen reader.
  - With TalkBack already on and the app started, the first frame was told
    `accessibleNavigation` false (01:37:48.481, `main` having run at
    48.259); it became true at 48.908, about 0.4 s after that first
    reading, as TalkBack read the screen. A screen built in that first
    frame and read once (`bad-read-once`) kept "off" while TalkBack spoke
    it (the TalkBack transcript).
  - TalkBack turned on and off while the app ran set it on and off within
    half a second.
- Effect: `accessibleNavigation` on Android means "an accessibility
  service has read the app's nodes", which a test tool, a password
  manager, or Switch Access does as well as a screen reader; and a value
  read as the app starts can be wrong for its first frame.
- Reproduce: `/t/V12/good-media-query` and `/t/V12/bad-read-once` in
  `V12AccessibilitySettingsTest.eachListSaysWhatTheAppWasToldWhenItOpens`.
- Workaround: none to tell TalkBack from other services; read the flag
  with `MediaQuery.accessibleNavigationOf`, which hears of the change, not
  once.
- Upstream issue: not searched yet (D25).

## FL-504

**On Android `highContrast` follows the contrast level of Android 14 and later, not "High contrast text"; a change of the contrast level reaches the running app and then the app starts again, and Bold text reaches it only when it starts again.**

- Status: Confirmed for "High contrast text" (the Android tree test);
  Observed for the contrast level and Bold text (the probe, in both of its
  runs; no test in the repository changes them). Flutter 3.47.5, Android
  17 emulator; the pinned Android engine's `AccessibilityBridge` read:
  `setHighContrastFlag` reads `UiModeManager.getContrast()`, once when the
  bridge is made and again from the `ContrastChangeListener` it registers
  then (`addContrastChangeListener`); `setBoldTextFlag` reads the
  configuration's `fontWeightAdjustment`, and is called only when the
  bridge is made. Found in V12.
- WCAG: none of its own; it serves 1.4.3 and 1.4.6 (V02) and 1.4.4 (V05).
- What happens (`docs/evidence/probes/v12/android-logcat.txt`, second
  run; the first run, `android-round1-logcat.txt`, gave the same order):
  - "High contrast text" (`high_text_contrast_enabled`) set nothing.
    `MediaQueryData.highContrast`'s documentation says it corresponds to
    "the 'High contrast text' or similar accessibility settings" on
    Android.
  - The contrast level set to 1.0 (about 01:36:06.5; the step's own
    marker was not logged): the running app was told `highContrast` true
    at 01:36:06.603, its first run of `main` still the one at 01:34:53
    and its feature-change count 7, and `MaterialApp` began its
    `highContrastTheme`. The system logged a configuration change
    ("Config changes") at 01:36:06.731, and `main` ran again at
    01:36:07.283, in the same process (pid 26944); the new first frame
    was told `highContrast` true. Set back to 0.0: the app, now that new
    run, was told `highContrast` false at 01:36:10.711 (its count 1), the
    system logged a configuration change at 01:36:10.728, and `main` ran
    again at 01:36:11.222.
  - Bold text (`font_weight_adjustment` 300, at 01:36:56.682): nothing
    reached the running app; the system logged a configuration change at
    01:36:56.720, `main` ran again at 01:36:57.152 in the same process (pid
    28684), and that run's first frame was told `boldText` true (its count
    0). Back to 0 (01:37:04.764): the same, `main` again at 01:37:05.250,
    `boldText` false.
  - The app's manifest (`android:configChanges`) lists neither
    `fontWeightAdjustment` nor the contrast, and Android starts an activity
    again on a configuration change it does not list (Android's
    documentation; the manifest read). Whether, with the manifest listing
    them, the app would keep running and what it would be told was not
    measured.
- Effect: when a user turns on Bold text or more contrast while using an
  app, the app's code starts again (`main` runs again), so whatever it
  held only in memory is gone; what that loses depends on the app and was
  not measured (the probe has one screen). A user who turns on "High
  contrast text" gets no high contrast theme (measured: the probe's theme
  stayed light).
- Reproduce: `docs/evidence/probes/v12/probe_android.py.txt`; "High
  contrast text" in
  `V12AccessibilitySettingsTest.highContrastTextLeavesHighContrastOff`.
- Workaround: none within the SDK.
- Upstream issue: not searched yet (D25).

## FL-510

**A `CupertinoTextField`'s default placeholder is under 4.5:1 on the field, light and dark.**

- Status: Confirmed, Flutter 3.47.5: asserted by V01 `bad-cupertino-placeholder`
  in the widget tests, on the web, on Android, and on iOS, in light and
  dark mode, written to fail when the placeholder reaches 4.5:1. Read in
  the source: `cupertino/text_field.dart`, `_kDefaultPlaceholderStyle`,
  `CupertinoColors.placeholderText`: #3C3C43 at an opacity of 0.30 in light
  mode, #EBEBF5 at 0.30 in dark.
- What happens: on the field's own background, white in light mode and
  black in dark, the placeholder is #C5C5C7, 1.72:1, and #464649, 2.23:1
  (V01's logs, every layer; the probe, fixture c5).
- WCAG: 1.4.3 Contrast (Minimum), which applies to placeholder text
  (Understanding 1.4.3).
- Workaround, in the SDK: `placeholderStyle` with a colour of 4.5:1 on the
  field in both modes. V01 `good-cupertino` uses `systemGrey`'s
  high-contrast colours, #6C6C70 and #AEAEB2, 5.23:1 and 9.50:1 on every
  layer. `CupertinoColors.secondaryLabel` is not enough in light mode
  ([FL-517](#fl-517)).
- How to read this entry: Flutter has not made Cupertino's placeholder
  meet 4.5:1 yet; the colour is the platform's, copied. Re-check when the
  pinned version changes.
- Upstream issue: not searched yet (D25).

## FL-511

**A `CupertinoTextField`'s default edge is a hairline under 3:1 against the page and the field.**

- Status: Confirmed, Flutter 3.47.5: asserted by the V01 widget test
  "FL-511", light and dark, written to fail when the edge reaches 3:1.
  Measured in the probe (fixture c5) in the widget tests and Chromium,
  light and dark, and on Android and iOS in light mode. Read in the
  source: `cupertino/text_field.dart`, `_kDefaultRoundedBorderSide`, black
  at an opacity of 0.2 (white in dark mode) and a width of 0, one physical
  pixel.
- What happens: in the catalog app's theme the field is white on the page
  #FBF8FF (1.05:1) in light mode and black on #121318 (1.13:1) in dark, so
  its edge is what shows where it is. The edge is #E2DFE6, 1.25:1 against
  the page and 1.32:1 against the field, in light mode (Android, at its
  density, #CCCCCC, 1.53:1), and #2A2B2F, 1.31:1 and 1.49:1, in dark.
- WCAG: 1.4.11 Non-text Contrast: the edge is "required to identify the
  presence of the input" (Understanding 1.4.11's failing example of a
  light grey input border). The user agent exception does not cover it
  (V01's spec, section 3).
- Workaround, in the SDK: `decoration` with a border of 3:1 against both.
  V01 `good-cupertino` draws a one logical pixel edge in #6C6C70 and
  #AEAEB2: 4.97:1 against the page and 5.23:1 against the field in light
  mode, 8.39:1 and 9.50:1 in dark, on every layer.
- How to read this entry: Flutter has not given Cupertino's field an edge
  of 3:1 yet. Re-check when the pinned version changes.
- Upstream issue: not searched yet (D25).

## FL-512

**`GridTileBar` draws its title straight on the tile, with no background, unless `backgroundColor` is given.**

- Status: Confirmed, Flutter 3.47.5: asserted by V01 `bad-caption` in the
  widget tests, on the web, on Android, and on iOS, light and dark, written
  to fail when the caption reaches 4.5:1. Read in the source:
  `material/grid_tile_bar.dart` (a decoration only when `backgroundColor`
  is set; the title in a dark theme's text colour, #E6E0E9 here).
- What happens: over the pale end of V01's picture (#C5CAE9 to #BDC2E4)
  the caption is 1.33:1 to 1.35:1 (1.39:1 on Android at 320 by 640). The
  same colour is 10:1 over the picture's dark end. Whether the default
  fails depends on the picture: the bar's title has no contrast of its
  own.
- WCAG: 1.4.3 Contrast (Minimum); failure
  [F83](https://www.w3.org/WAI/WCAG22/Techniques/failures/F83).
- Workaround, in the SDK: `backgroundColor`. V01 `good-caption` uses
  `Colors.black54`: 5.28:1 to 5.43:1 over the whole picture, every layer.
- How to read this entry: this is a default that leaves the contrast to
  the picture. Flutter has not given the bar a background by default.
- Upstream issue: not searched yet (D25).

## FL-513

**A selected `ListTile` is told from the others by the colour of its text alone, and `ToggleButtons`' chosen button by colours alone.**

- Status: Confirmed, Flutter 3.47.5, for `ListTile`: asserted by V01
  `bad-colour-only` in the widget tests, on the web, on Android, and on
  iOS, light and dark, written to fail when the colours reach 3:1 apart
  or anything else is drawn on a tile. `ToggleButtons` measured in the
  probe only (fixture m25): its fill and its two text colours in the
  widget tests, on Android, and on iOS, light and dark; in Chromium the
  fill only (the anti-aliased letters left no solid text colour).
  Read in the source: `material/list_tile.dart` (a selected tile's text
  and icon take `selectedColor`, by default `primary`; `selectedTileColor`
  is transparent by default).
- What happens:
  - `ListTile(selected: true)`: the title is `primary`, #515B92 in light
    mode and #BAC3FF in dark; the others' are `onSurface`, #1B1B21 and
    #E4E1E9. They are 2.66:1 apart in light mode and 1.32:1 in dark, and
    nothing else is drawn on any tile.
  - `ToggleButtons`: the chosen button is filled #E6E5F2, 1.19:1 against
    the page, and its text is `primary`, 1.81:1 from the others' #38383E,
    in light mode; in dark mode the fill #262834, 1.27:1, and the text
    #BAC3FF, 1.01:1 from the others' #C9C6CE (ratios computed from the
    measured colours).
  - The state reaches TalkBack ("selected.") and VoiceOver on iOS
    ("selected"); on the web a selected `ListTile` is a button with
    `aria-current="true"` and no selected state in Chromium's tree (V01's
    web tree spec).
- WCAG: 1.4.1 Use of Color: the chosen item differs by hue and by a
  lightness under 3:1 (Understanding 1.4.1), and by nothing else that is
  drawn.
- Workaround, in the SDK: a widget whose state has a shape of its own.
  V01 `good-selection` uses `RadioListTile`s in a `RadioGroup`, whose
  chosen radio button has a dot. A `SegmentedButton`, a `FilterChip`, and
  a `ChoiceChip` draw a check mark (probe m22 to m24). For a `ListTile`
  itself, a mark in `trailing` would be the author's; not tried.
- How to read this entry: Flutter has not drawn a selected `ListTile` or
  `ToggleButtons` button with more than colour yet. C02's
  `good-toggle-buttons` uses `ToggleButtons`.
- Upstream issue: not searched yet (D25).

## FL-514

**A `CupertinoButton` fades to 0.4 opacity while pressed, and a filled one's text to under 4.5:1.**

- Status: Confirmed, Flutter 3.47.5: asserted by the V01 widget test
  "FL-514", light and dark, written to fail when the pressed text reaches
  4.5:1. Not measured on a device with the default (V01's Android test
  measures `good-cupertino`, which changes it). Read in the source:
  `cupertino/button.dart`, `pressedOpacity` "defaults to 0.4", applied to
  the whole button, fill and text.
- What happens: a `CupertinoButton.filled` in the app's theme, held down
  300 ms: its white text 1.88:1 on its faded fill in light mode (6.44:1 at
  rest), 2.42:1 in dark (7.71:1 at rest).
- WCAG: 1.4.3 Contrast (Minimum), in the pressed state; the criterion has
  no exception for it, and the label is still text the user reads while
  pressing (the principal's decision, 2026-11-28).
- Workaround, in the SDK: `pressedOpacity`, at a value whose measured
  pressed ratio is 4.5:1 or more; there is no source for a value. V01
  `good-cupertino` sets 0.9: 5.14:1 and 6.66:1 while pressed in the widget
  tests, 5.13:1 and 6.65:1 on the web with a mouse button held (V01's web
  tree spec). 0.85 gives 4.54:1 in light mode,
  on the threshold (computed from the colours, not measured).
- Upstream issue: not searched yet (D25).

## FL-515

**On the web, a mouse button held on a Material button or list tile lowers its text under 4.5:1: the ink splash is drawn over the pressed highlight and the hover tint.**

- Status: Confirmed on the web, Flutter 3.47.5, in Chromium and in WebKit
  (Playwright's builds): measured in V01's probe round 3
  (`docs/evidence/probes/v01/probe3_web.txt`, from `probe3.dart.txt`), and
  in V01's first web tree runs (`web_tests_round1.txt`, `web_pressed.txt`),
  with the mouse over the control and its button held, light and dark,
  at 0.3 s, 2 s, and 4 s; the readings at 2 s and 4 s were the same. Not
  seen in the widget tests, which held a mouse 2 s on the same controls
  (4.80:1 and more), nor on Android, which held a finger 180 to 300 ms
  (4.86:1 and more; longer holds not measured with the default).
- What happens, at 2 s and 4 s, the same in both browsers:
  - `OutlinedButton` "Send", light mode: 4.19:1 (6.12:1 at rest, 5.50:1
    hovered). Dark mode 5.92:1.
  - `CheckboxListTile` and `RadioListTile` titles, dark mode: 4.25:1 over
    #68696C (14.35:1 at rest, 13.16:1 hovered). Light mode 11.26:1.
  - A `TextField`'s label and hint stay 6.12:1 or more.
- The cause, read in the source and confirmed by turning each layer off
  (probe round 3, fixtures b0 to b3, c0 to c5, r0 to r4):
  - Read in the source: a Material control's `InkWell` draws, while
    pressed with the mouse over it, its hover tint, its pressed highlight,
    and a splash (`material/ink_well.dart`). On the web the theme's
    `splashFactory` is `InkRipple`, on Android off the web `InkSparkle`
    (`material/theme_data.dart`). A button's tints and splash are its
    `overlayColor` (`primary` at 0.08 hovered, 0.1 pressed); a list tile's
    highlight and splash are the theme's `highlightColor` and
    `splashColor`, each #CCCCCC at an opacity of 0x40 in dark mode.
  - Measured: the button with no splash (`ButtonStyle(splashFactory:
    NoSplash.splashFactory)`) 4.79:1 in light mode and 7.45:1 in dark;
    with no pressed tint, so no highlight and no splash, 5.50:1, the hover
    alone. The tiles with no splash (`ThemeData.splashFactory`), or with
    no highlight, or with a transparent `splashColor`, 7.07:1 in dark mode;
    with neither splash nor highlight 13.16:1, the hover alone; with a
    transparent `hoverColor` still 4.25:1. So in the tiles the highlight
    and the splash together take the title under 4.5:1, and each alone
    does not; in the button the splash takes it under.
- WCAG: 1.4.3 Contrast (Minimum), in the pressed state. The label is still
  text the user reads while pressing (the principal's decision, 2026-11-28).
- Workaround, in the SDK: `ThemeData.splashFactory:
  NoSplash.splashFactory` round the controls. V01 `good-material` and
  `good-selection` are under such a theme (`WithoutSplash`); the press is
  still shown by the highlight. Their web tree spec measures every text
  with the mouse held, after 2 s and 4 s, at 4.5:1 or more. The
  `OutlinedButton`'s own `ButtonStyle.splashFactory` does the same for a
  button alone (probe round 3).
- How to read this entry: Flutter's default splash, over the highlight and
  the hover, has not been made to keep text at 4.5:1 yet. Re-check when the
  pinned version changes.
- Upstream issue: not searched yet (D25).

## FL-516

**A `CupertinoSwitch` at its defaults is under 3:1 against the page in light mode, off and on.**

- Status: Observed, Flutter 3.47.5: measured in the V01 probe (fixtures c7
  and c8) in the widget tests and Chromium, light and dark, and on Android
  and iOS in light mode; no test in the repo asserts it. Read in the
  source: `cupertino/switch.dart` (the track off is `secondarySystemFill`,
  on `systemGreen`; the thumb white).
- What happens, against the page (#FBF8FF light, #121318 dark):
  - Off: the track #E6E4EB, 1.20:1, and the thumb white, 1.05:1, shown
    only by its shadow, in light mode. In dark mode the track #323339,
    1.47:1, and the thumb 18.55:1.
  - On: the track `systemGreen` #34C759, 2.11:1, and the white thumb on
    it 2.2:1 (computed from the two measured colours), in light mode. In dark mode the track #30D158, 9.18:1.
- WCAG: 1.4.11 Non-text Contrast, in light mode: neither the track nor
  the thumb has 3:1 against what is next to it, off or on. In dark mode no
  verdict is given beyond the figures.
- Workaround: `activeTrackColor`, `inactiveTrackColor`, and `thumbColor`
  are documented; not tried.
- Upstream issue: not searched yet (D25).

## FL-517

**`CupertinoColors.secondaryLabel` and `tertiaryLabel` are under 4.5:1 as text on a light page, and Cupertino widgets use them for text by default.**

- Status: Observed, Flutter 3.47.5: measured in the V01 probe (fixtures k2
  to k5, c12, c17) in the widget tests and Chromium, light and dark, and
  k2 to k4, c12, and c17 on Android and iOS in light mode; no test in the
  repo asserts it.
  Read in the source: `cupertino/colors.dart`; `cupertino/list_tile.dart`
  (the subtitle and the additional information in `secondaryLabel`).
- What happens, on the app's page (#FBF8FF light, #121318 dark):
  `secondaryLabel` #88878E, 3.38:1 in light mode (#94959D, 6.22:1, in
  dark); its high-contrast colour 4.10:1 to 4.16:1 in light mode (widget
  tests and Chromium);
  `tertiaryLabel` and `placeholderText` #C2C0C7, 1.71:1 (#53535A, 2.43:1,
  in dark). A `CupertinoListTile`'s subtitle and additional information
  are drawn in `secondaryLabel`: 3.38:1 in light mode. A
  `CupertinoSearchTextField`'s placeholder #828188 on its fill #EBE9F0
  is 3.20:1 in light mode (computed from the two measured colours).
- WCAG: 1.4.3 Contrast (Minimum), in light mode, for text under 18 point
  (24 pixels) or 14 point bold.
- How to read this entry: these are the platform's colours, copied. The
  iOS reference repository says `.secondary` meets 4.5:1 "in most
  configurations"; on this page its counterpart does not.
- Workaround: a `style` with `CupertinoColors.label`, or another colour
  of 4.5:1; not tried on these widgets.
- Upstream issue: not searched yet (D25).

## FL-518

**A Material `OutlinedButton` focused by Tab, hovered, and held by a mouse at once draws its three highlights together, and its text falls under 4.5:1 in light mode.**

- Status: Confirmed, Flutter 3.47.5: asserted, written to fail when the
  text reaches 4.5:1, by the V01 widget tests ("good-material: each
  control's text ... when focused by Tab, hovered, and held 2 s by a
  mouse" and "FL-518: an OutlinedButton ... with the defaults") and by
  V01's web tree spec in Chromium (the state "focused by Tab, hovered, and
  pressed", at 2 s and 4 s held). Not measured on Android or iOS: neither
  layer drives a mouse. V02 found the same state on its own Send button
  ([FL-524](#fl-524), the same colours). Read in the source:
  `material/ink_well.dart` draws a separate highlight for focus, hover,
  and press, each in the `overlayColor` resolved for that state alone,
  and keeps all three while all three states hold; `FocusManager` keeps
  the focus highlight shown while the mouse is used
  (`FocusHighlightMode.traditional`; a touch switches to `touch` and hides
  it).
- What happens: V01 `good-material`'s `OutlinedButton` "Send", under the
  theme with no splash (FL-515), its default `overlayColor` (`primary` at
  0.1 focused, 0.08 hovered, 0.1 pressed) drawn three times over:
  - light mode: #515B92 over #D0D0E3, 4.24:1, in the widget tests; over
    #CECFE3, 4.19:1, in Chromium. In the widget tests: at rest 6.12:1,
    focused 5.32:1, hovered 5.51:1, focused and hovered with no button
    held 4.80:1, and held by a mouse without focus (the hover and the
    press) 4.80:1.
  - dark mode: 6.00:1 over #3D4053 on both layers.
  - The same state on V01's other good controls stays 4.5:1 or more: the
    checkbox tile and the radio tiles 10.32:1 or more light and 5.09:1
    dark, the fields 6.12:1 or more, the `CupertinoButton` 5.13:1 or more;
    the checkbox's outline 5.66:1 and 3.86:1 and the radio rings 3.87:1 or
    more against the tile's highlights (widget tests).
  - A finger pressed on the button after Tab draws the press alone (the
    touch hides the focus highlight): 5.32:1 light, 8.95:1 dark (widget
    tests).
- WCAG: 1.4.3 Contrast (Minimum), in a state a keyboard user with a mouse
  reaches by moving the pointer onto the focused button and pressing.
- Workaround, in the SDK, measured: `ButtonStyle.overlayColor`, which the
  button passes to its `InkWell` for each state. Set to half of each
  default (`primary` at 0.05 focused, 0.04 hovered, 0.05 pressed), every
  highlight still drawn (the focus, the hover, and the press each change
  the button's pixels in the test), the text is 5.07:1 over #E4E3F0 in
  light mode and 8.24:1 over #292B38 in dark, in the widget tests (V01
  "FL-518: ... with overlayColor at half"); not measured on the web. The
  overlay drawn at once must stay under about a fifth of `primary` for
  4.5:1 (computed from the colours). V01's example keeps Flutter's
  defaults, so its Send button is under 4.5:1 in this state.
- How to read this entry: any two of the highlights keep the text at
  4.5:1 (4.80:1); the three at once do not, and `InkWell` gives no way to draw fewer
  while all three states hold. Re-check when the pinned version changes.
- Upstream issue: not searched yet (D25).

## FL-520

**On Android the contrast level reaches the app only as on or off: the medium level is told as high contrast.**

- Status: Observed, Flutter 3.47.5, Android 17 emulator: V02's probe
  (`docs/evidence/probes/v02/android_probe.txt`), and the pinned Android
  engine's source read (`io/flutter/view/AccessibilityBridge.java`,
  `setHighContrastFlag`: "Any enhancement above standard is considered
  high contrast", `uiContrast > 0.0f`; its own comment says Android
  supports a range from -1.0 to 1.0, "not just a boolean state"). V02's
  tests (`V02HighContrastTest`, on the same emulator, 2026-12-03,
  `docs/evidence/probes/v02/android_tests_native.txt`) set the standard
  and high levels only: at 1.0 the good examples drew the same colours as
  the probe's medium level did (#2B2C34 and #1E275C, above). No test in
  the repository sets the medium level. Found in V02.
- WCAG: none of its own; it serves 1.4.3 and 1.4.6 where an app answers
  the request (V02).
- What happens: Android 14 and later offer standard, medium, and high
  contrast (the secure setting `contrast_level`, 0.0, 0.5, and 1.0).
  `MediaQueryData.highContrast` is a bool. In the probe
  (`android_probe.txt`), the level set to 0.5 before the app started:
  the app was told `highContrast` true, and the probe app's own
  `MaterialApp` drew its `highContrastTheme` (the scheme of
  `contrastLevel: 1.0`), the same colours as at 1.0 (#2B2C34, 13.20:1, and
  #1E275C, 13.32:1, against #FBF8FF; `devices_analysis.txt`).
- Effect: an app cannot give a user who asked for medium contrast
  anything but its one high-contrast presentation; `MaterialApp` has no
  theme for a medium level, and `ColorScheme.fromSeed(contrastLevel: 0.5)`
  has no flag to be chosen by.
- Reproduce: `docs/evidence/probes/v02/android_probe.sh.txt`, its medium
  level step.
- Workaround: none within the SDK. Flutter has not added the contrast
  level to `AccessibilityFeatures` or `MediaQueryData`.
- Upstream issue: not searched yet (D25).

## FL-521

**On the web, forced colours change nothing Flutter draws, and `ThemeData(useSystemColors: true)`, the one way to the user's colours, reads them once.**

- Status: Observed, Flutter 3.47.5, Playwright's Chromium and WebKit with
  forced colours emulated (`emulateMedia({ forcedColors: 'active' })`):
  V02's probe (`docs/evidence/probes/v02/web.txt`, from
  `probe_web.spec.js.txt`); the web engine's source read
  (`MediaQueryManager` sets `highContrast` from `(forced-colors: active)`;
  `SystemColorPaletteDetector` reads each CSS system colour from a
  probe element's computed style when a palette is first asked for;
  `SystemColor.light` and `dark` are static finals). No test in the
  repository asserts the system colours. Found in V02.
- WCAG: none of its own; it serves 1.4.3 and 1.4.6 where an app answers
  the request (V02). Forced colours are a user agent's presentation, which
  WCAG's documents do not ask an author to honour.
- What happens:
  - Forced colours set `highContrast`, in both browsers, while the page
    is open (V12's [FL-501](#fl-501)), and the app's own colours are drawn: the
    browser does not recolour Flutter's canvas. In the probe's theme set
    `a`, which has no high-contrast theme, every Material fixture analysed
    (m1, m2, m6, m14, m19, m21, and c2, a `CupertinoButton.filled` whose
    colour is the Material theme's) drew the same colours with forced
    colours as without them, in Chromium and WebKit
    (`web_summary.txt`); the Cupertino fixtures whose colours are
    `CupertinoDynamicColor`s took their high-contrast variants.
  - `ThemeData(useSystemColors: true)` overrides the colour scheme's
    `secondary`, `onSecondary`, `surface` and `onSurface`, the text theme's
    colours, and the buttons' with the system colours (source read,
    `material/theme_data.dart`, `_overrideWithSystemColors`). The values
    are read once, when a palette is first asked for. In Chromium, a page
    that had read them before forced colours were turned on kept the
    values from before (Canvas #FFFFFF, AccentColor #0075FF), while the
    page's own CSS then computed the forced palette (Canvas, ButtonFace and
    AccentColor #FFFFFF in light; #000000 in dark); a page that first read
    them with forced colours on had the forced palette.
  - In Chromium's emulated forced palette, AccentColor and AccentColorText
    were the same colour (#FFFFFF and #FFFFFF in light, #000000 and
    #000000 in dark), so `secondary` and `onSecondary` from them are 1:1
    (computed from the read values; no widget drawing them was measured).
  - In WebKit the CSS system colours did not change under emulated forced
    colours at all (the page's own computed styles, `web.txt`); whether
    real Safari with a system contrast setting behaves otherwise was not
    measured.
- Effect: a user with a forced-colours contrast theme gets the app's
  colours, not their own; an app that takes them with `useSystemColors`
  gets the palette that was in force when it first asked, which may be the
  one from before the user turned contrast on.
- Reproduce: `docs/evidence/probes/v02/probe_web.spec.js.txt`, the
  "system colours" test.
- Workaround: none within the SDK for a palette that changes while the app
  runs. Not measured: a real Windows contrast theme.
- Upstream issue: not searched yet (D25).

## FL-522

**A hovered `TextField` in error draws its label and its edge in `onErrorContainer` on the page; in a scheme from `ColorScheme.fromSeed(contrastLevel: 1.0)` that is about 1:1.**

- Status: Confirmed, Flutter 3.47.5: asserted by V02 `bad-hovered-error`
  in the widget tests and in Chromium (Playwright's build), light and
  dark, written to fail when the hovered label or edge reaches 1.5:1. Not
  measured on Android or iOS, where the tests have no pointer. Read in the
  source: `material/input_decorator.dart`, `_InputDecoratorDefaultsM3`
  (`labelStyle`, `floatingLabelStyle`, `outlineBorder`,
  `activeIndicatorBorder`, `suffixIconColor`: `onErrorContainer` when in
  error and hovered, not focused).
- What happens: an outlined `TextField` with `errorText`, hovered by a
  mouse, in the theme of `ColorScheme.fromSeed(seedColor: Colors.indigo,
  contrastLevel: 1.0)`: its floating label and its edge are #FFFFFF on the
  page #FBF8FF, 1.05:1, in light mode, and #220001 on #121318, 1.06:1, in
  dark. At rest they are `error`, 13.32:1 and 16.28:1. The same scheme at
  `contrastLevel: 0.5` gives `onErrorContainer` #FFFFFF (light) and
  #000000 (dark), 1.05:1 and 1.13:1 against its surface (the colours
  computed by `ColorScheme.fromSeed`, read in a widget test, not drawn;
  `docs/evidence/probes/v02/roles_by_level.txt`). At the standard level the
  hovered label is #93000A, 8.90:1, and #FFDAD6, 14.36:1 (V02's widget
  tests and Chromium).
- WCAG: 1.4.3 Contrast (Minimum), for the label, and 1.4.11 Non-text
  Contrast, for the edge that shows where the field is, while hovered,
  with the scheme of more contrast.
- Effect: an app that answers the request for more contrast with the
  documented `contrastLevel` loses a field's label and edge while a
  pointer is over a field in error.
- Workaround, in the SDK: not tried. `InputDecoration.labelStyle`,
  `floatingLabelStyle` and the borders take a `WidgetStateProperty`, so a
  hovered style can be given by hand; or the scheme's `onErrorContainer`
  replaced. Both are the author's own choice of colour for a framework
  default. V02's `good-material` shows no error.
- How to read this entry: Flutter's defaults draw a role meant for text on
  `errorContainer` straight on the page; Flutter has not given the hovered
  error state a colour for the page yet.
- Upstream issue: not searched yet (D25).

## FL-523

**A `CupertinoCheckbox`'s default fill does not take `systemBlue`'s high-contrast colour when the platform asks for more contrast.**

- Status: Observed, Flutter 3.47.5: V02's probe in the widget tests
  (fixture c9, `docs/evidence/probes/v02/flutter_summary.txt`), with the
  request set as a `MediaQuery` override; not measured on a device. Read
  in the source: `cupertino/checkbox.dart`, `_kDefaultFillColor`, a
  `CupertinoDynamicColor.withBrightness` whose light colour is
  `CupertinoColors.activeBlue`: the high-contrast colour of a
  `withBrightness` colour is its normal one, so `activeBlue`'s own
  high-contrast variant is never chosen.
- What happens: the analyser found the checked box's fill #007AFF on the
  light page with and without the request, 3.82:1, and #3264D7 on the dark
  page, 3.48:1, both times; `systemBlue`'s high-contrast colour, #0040DD,
  was not drawn. A `CupertinoSwitch`, a `CupertinoListTile` and the
  placeholder of a `CupertinoTextField`, measured in the same probe, do
  change.
- WCAG: none: the fill is 3:1 or more against the page either way
  (1.4.11). The entry records a widget that does not answer the request.
- Workaround, in the SDK: `CupertinoCheckbox.activeColor` (or
  `fillColor`) with `CupertinoColors.activeBlue`; not tried.
- Upstream issue: not searched yet (D25).

## FL-524

**A Material 3 `OutlinedButton` focused from the keyboard, hovered and pressed draws its focus, hover and press highlights together: its default text is about 4.2:1 on the result, with no splash.**

- Status: Confirmed, Flutter 3.47.5: asserted by V02 `good-material` in
  the widget tests and in Chromium (Playwright's build), written to fail
  when the held text reaches 4.5:1 or drops to 4.0:1. Found in V02's
  fourth review, when the held button's witness was made to start from
  the button focused and hovered. Not measured on Android or iOS, where
  the tests have no pointer. Read in the source:
  `material/ink_well.dart`, `_InkResponseState`, which keeps one
  highlight for each of pressed, hover and focus and paints every one
  that is active, each in `overlayColor` resolved for its own state;
  `_OutlinedButtonDefaultsM3.overlayColor`, primary at 0.1 pressed, 0.08
  hovered and 0.1 focused.
- What happens: `good-material`'s "Send", an `OutlinedButton` in the
  theme of `ColorScheme.fromSeed(seedColor: Colors.indigo)` at the
  standard level with the ink splash off (`NoSplash.splashFactory`, as
  V01's [FL-515](#fl-515) advises), light mode, text `primary` #515B92 on the page
  #FBF8FF:
  - focused by Tab, then hovered by a mouse: on #DDDDEC (Chromium) or
    #DEDDEC (widget tests), 4.79:1 and 4.80:1;
  - then a mouse button held 2 s: on #CECFE3 or #D0D0E3, 4.19:1 and
    4.24:1;
  - held with no Tab first (the press itself moving DOM focus to it), as
    V02 measured before this review: on #DDDDEC, 4.79:1, the same colour
    as focus and hover together, two highlights (whether a focus
    highlight was drawn then was not measured).
  In dark mode held, 6.00:1. With the request
  (`contrastLevel: 1.0`), 7.96:1 in light and 7.57:1 and 7.52:1 in dark.
- WCAG: 1.4.3 Contrast (Minimum), for the button's text while it is held
  after keyboard focus, without the request, in light mode.
- Effect: a keyboard user who focuses the button and then presses it
  with a mouse sees its text under 4.5:1 while the button is held. The
  state lasts as long as the press.
- Workaround, in the SDK: `ButtonStyle.overlayColor`, which takes a
  `WidgetStateProperty`, so the pressed, hovered and focused overlays
  can be given by hand, lighter, so that together they keep 4.5:1; that
  is the author's own choice of colour for a framework default. Measured
  by V01 on the same button in the same scheme ([FL-518](#fl-518): at
  half of each default, 5.07:1 light and 8.24:1 dark, in its widget
  tests); not measured on V02's button, which keeps the defaults.
- How to read this entry: each highlight alone keeps the text over
  4.5:1, and two of them (focus and hover) still do; Flutter paints all
  three together. This is the gap [FL-518](#fl-518) records on V01's
  `good-material` button, found again by V02 on its own; the colours and
  ratios agree (4.24:1 in the widget tests, 4.19:1 in Chromium, 4.80:1
  for any two, 6.00:1 dark). V01's [FL-515](#fl-515) is the splash drawn
  over the pressed highlight; this one is there with no splash at all.
- Upstream issue: not searched yet (D25).

## FL-530

**A nested `Theme` gives its Cupertino widgets the Cupertino theme above it: in a section of another brightness, Cupertino text is drawn for the app's, and `cupertinoOverrideTheme` does not change that.**

- Status: Confirmed, Flutter 3.47.5: asserted by V03 `bad-half-theme` in
  the widget tests, on the web, on Android, and on iOS (a light section
  theme in dark mode), and by the V03 widget tests "FL-530" (a dark
  section theme in light mode, with and without `cupertinoOverrideTheme`,
  and a light one in dark mode), each written to fail when the tile is
  drawn for the section's brightness. Read in the source:
  `material/theme.dart`, `Theme.build` and `_inheritedCupertinoThemeData`:
  a `Theme` puts a `CupertinoTheme` under itself whose data is the nearest
  `CupertinoTheme`'s above it when there is one, and is derived from its
  own `ThemeData` (`MaterialBasedCupertinoThemeData`, which takes the
  brightness and `cupertinoOverrideTheme` from it) only when there is
  none. `MaterialApp`'s own `Theme` always puts one there, so under any
  nested `Theme` the Cupertino theme is the app's. `CupertinoDynamicColor`
  resolves by `CupertinoTheme.maybeBrightnessOf` (`cupertino/colors.dart`).
  Flutter's `Theme` documentation describes this ("a CupertinoThemeData
  inherited from the nearest ancestor CupertinoTheme or if none exists,
  derived from the Material data").
- What happens: the probe's fixtures n1, n3, n4 and n7 (V03's
  `docs/evidence/probes/v03/`) read, at a `CupertinoListTile` in the
  section, the Material theme's brightness as the section's and the
  Cupertino theme's as the app's, on every platform measured
  (`flutter_log.txt`, `web_log.txt`, `android_log.txt`, `ios_log.txt`).
  - A light section theme, `ThemeData(colorSchemeSeed: Colors.teal)`,
    in dark mode (`bad-half-theme`, fixture n1): the section #F4FBF8 and
    its Material text #161D1C, 16.31:1; the Cupertino tile's title white,
    1.05:1 on the section (every layer's log of `bad-half-theme`).
  - A dark section theme in light mode (fixture n3), with
    `cupertinoOverrideTheme: CupertinoThemeData(brightness: dark)` too
    (n4): the section #121318, its Material text #E4E1E9, 14.35:1; the
    tile's title black, 1.13:1 on it (widget tests and Chromium:
    `flutter_analysis.txt`, `web_analysis.txt`; the V03 widget test
    "FL-530"; on Android and iOS the probe's line reads the tile's
    Cupertino brightness light, and the analyser's ten commonest colours
    do not reach the title's).
- WCAG: 1.4.3 Contrast (Minimum), wherever a section's theme has another
  brightness than the app's and holds a Cupertino widget that draws text
  in a dynamic colour.
- Workaround, in the SDK, as the `Theme` documentation says: wrap the
  section's Cupertino widgets in a `CupertinoTheme` of their own,
  `CupertinoTheme(data: MaterialBasedCupertinoThemeData(materialTheme:
  sectionThemeData))`. Measured in the probe (fixture n5: the tile's
  title #FFFFFF on the dark section in light mode, in the widget tests and
  Chromium; the tile's Cupertino brightness dark on every platform
  measured) and asserted by the V03 widget tests "FL-530 … (the
  workaround)". A section that keeps the app's brightness never meets
  this: V03 `good-section-theme` gives its `ThemeData` the brightness of
  `Theme.brightnessOf(context)`.
- How to read this entry: this is documented behaviour, and a trap: the
  documented parameter for a theme's Cupertino part,
  `ThemeData.cupertinoOverrideTheme`, is not used by a nested `Theme`.
  Flutter has not made a nested `Theme` give its own brightness to its
  Cupertino widgets yet. Re-check when the pinned version changes.
- Upstream issue: not searched yet (D25).

## FL-531

**On the web, the template's page has no `color-scheme` and no background: in dark mode it is white until the app's first frame.**

- Status: Observed, Flutter 3.47.5, on the web, in Playwright's Chromium
  and WebKit; measured in V03's probe only
  (`docs/evidence/probes/v03/web_log.txt`, "the page itself";
  `web_round3_log.txt`); no test in the repository asserts it. Read in
  this repository's `web/index.html`, which is Flutter's template's: no
  `color-scheme` meta tag or style, no background.
- What happens: with `prefers-color-scheme: dark` and the app's script
  withheld, the document's and the body's computed `color-scheme` is
  `normal` and their background transparent, and the whole screenshot is
  #FFFFFF, in both browsers (`webchromium-dark-nobootstrap`,
  `webwebkit-dark-nobootstrap` in `web_analysis.txt`). On a normal load
  from the local server, the page's middle stayed #FFFFFF until 174 to
  593 ms after the navigation's commit in Chromium and 202 to 513 ms in
  WebKit (three loads each), then turned #121318, the app's dark page.
  With the app running, the document's `color-scheme` is still `normal`.
- WCAG: none. No text or picture is shown while the page is white, so
  neither 1.4.3 nor 1.4.11 applies; the white page is what a person who
  set dark mode against bright light sees first, which the sources'
  reasons for supporting dark mode are about (iOS: Dark Mode; Android
  Compose: "Some users are light-sensitive and require Dark Theme at all
  times").
- Workaround: the page's own `<meta name="color-scheme" content="light
  dark">`, or a background for `prefers-color-scheme: dark` in its style,
  in `web/index.html`; not tried: the file is the app's, shared by every
  technique. The Android and iOS launch screens of this app's template are
  white as well (`launch_background.xml`, `LaunchScreen.storyboard`, read
  in the source); not measured.
- How to read this entry: this is the app template's page, not the engine;
  Flutter's template has not given its page a colour scheme yet.
- Upstream issue: not searched yet (D25).

## FL-550

**Material's and Cupertino's bars cap their own text below 200% of the user's text size: an `AppBar` title at 134%, `NavigationBar` labels at 130%, `BottomNavigationBar` labels at 100%, a `MaterialBanner` at 150%, a `CupertinoNavigationBar` title at 124%. No parameter of the bars turns the cap off. Only a size taken from the page's own scaler gets past it, a custom solution: a `Text` with that scaler as a title, middle or content, and font sizes computed from it for the navigation bars' labels.**

- Status: Confirmed, Flutter 3.47.5. Asserted on the SDK alone by the V05
  widget tests ("FL-550", written to fail when a cap changes, and "FL-550:
  what lifts a bar's cap at 200%, and what does not"), and measured in the
  V05 probe (`docs/evidence/probes/v05/`, fixtures m7, m8, m9, m12, c4, o1
  to o4, and every screen's own `AppBar` title) at the largest font size on
  the Android 17 emulator (font scale 2.0), on the iOS 27.2 simulator
  (iPhone 17) at every Larger Text size from extra-extra-extra-large (135%)
  to the largest accessibility size (312%), at a root font size of 32 px in
  Playwright's Chromium and WebKit, and in the widget tests at a linear 2.0
  and 3.12. Source read: `material/app_bar.dart`
  (`_kMaxTitleTextScaleFactor = 1.34`, "TODO(perc): Add link to Material
  spec when available"), `material/navigation_bar.dart`
  (`_kMaxLabelTextScaleFactor = 1.3`; `NavigationDestination.label` is a
  `String`), `material/bottom_navigation_bar.dart` (`maxScaleFactor: 1.0`,
  "Do not grow text in bottom navigation bar when we can show a tooltip
  instead"; `BottomNavigationBarItem.label` is a `String`),
  `material/banner.dart` (1.5), `cupertino/nav_bar.dart` (`_kMaxScaleFactor
  = 1.235`, and `MediaQuery.withNoTextScaling` round the bar during a page
  transition and round a search field's bar). Also set by the framework,
  source read and not measured: `Slider`'s value indicator (1.3), the date
  pickers (several caps, 1.3 to 3.0) and the time picker (parts with no
  scaling), `CircleAvatar` (no scaling), `CupertinoPageScaffold`'s and
  `CupertinoTabScaffold`'s bars (no scaling), `CupertinoDatePicker` and
  `CupertinoTimerPicker` (no scaling), and Cupertino's menus. Found in V05.
- What happens: each widget wraps its text in
  `MediaQuery.withClampedTextScaling` (or clamps its scaler), so when the
  user asks for 200% its text is drawn at the cap. Measured at 2.0: an
  `AppBar` title of 22 drawn at 29.48 (134%) on Android, in Chromium and
  WebKit and in the widget tests; `NavigationBar` labels of 12 at 15.6;
  `BottomNavigationBar` labels of 14 at 14; a `MaterialBanner`'s text of 14
  at 21; a `CupertinoNavigationBar` title of 17 at 21. On iOS the same caps
  at every size measured: at the largest accessibility size, where a `Text`
  of 14 is drawn at 43.65 (312%), the `AppBar` title of 22 is drawn at 29.48
  and a `CupertinoNavigationBar` title of 17 at 21. On Android the cap
  applies to the platform's own curve, which gives 22 point text 35 at 2.0:
  the title is drawn at 29.48 where an Android toolbar title of 22 sp would
  be 35 (Android's converter, read in the V05 Android tree test; no native
  toolbar was measured).
- What was tried to lift the cap, and what each measured (the probe's round
  4: `fl550_probe_test.dart.txt` and `fl550_widget_log.txt` in the widget
  tests at 402 by 874; fixtures o1 to o4, `fl550_device_log.txt` and
  `fl550_web_log.txt` on the devices and in the browsers). The page's
  scaler is read outside the bar (`MediaQuery.textScalerOf` of a context
  above it), where the bar's clamp does not reach:
  - **The title as `Text('Parcels', textScaler: <the page's scaler>)`**
    (`Text.textScaler`, documented): the cap is lifted. `AppBar` title (o1):
    drawn at 200% in the widget tests, 22 to 35 on Android at 2.0 (the
    platform's curve, as a `Text` outside the bar), 22 to 42.71 on iOS at
    accessibility-large (194%), 22 to 44 at a root font of 32 px in
    Chromium; whole, one line, inside the bar's 56 on each. At iOS's
    largest size (312%) it is drawn at 68.59, one line and whole, but its
    line, 87 high, reaches 15.5 above and below the bar's 56; in the widget
    tests' font at 3.12 it is cut. `CupertinoNavigationBar` middle (o3):
    200% in the widget tests, 17 to 29 on Android at 2.0, to 33 on iOS at
    accessibility-large, 34 in Chromium at 32 px, inside the bar's 44; at
    iOS's largest size, drawn at 53, it is clipped by the bar (44 high
    where it needs 63; the screenshot shows the letters cut at the bar's
    foot). `MaterialBanner` content (o4): 200% in the widget tests, 14 to
    26 on Android, to 27.18 on iOS at accessibility-large, 28 in Chromium;
    at iOS's largest size, 43.65, whole, the banner growing to 64.
  - **A `MediaQuery` with the page's data round the title** (o2): the same
    as o1 on every layer, to the pixel.
  - **The bars' own parameters, at sizes that do not follow the text
    size**: `AppBar(toolbarHeight: 112)` and `AppBar(titleTextStyle: 22)`
    keep the title at 134%; with the page's scaler inside, the taller bar
    holds the title at 200% and cuts it at 312% in the widget tests' font.
    `NavigationBar(labelTextStyle: 12)` keeps its labels at 130%,
    `BottomNavigationBar(selectedLabelStyle: 14)` at 100% (the widget
    tests).
  - **The navigation bars' labels**: `NavigationDestination.label` and
    `BottomNavigationBarItem.label` are `String`s, so no `Text` can be put
    in, and the clamp is inside the bar: neither of the first two routes
    exists. But the bars clamp the scale and not the font size, which is a
    parameter. V05 had passed only the default sizes; I15's review found
    that **sizes computed from the page's own scaler** lift both. Measured
    in the widget tests only, in Roboto, with "Home", "Orders" and
    "Account", at 320 and at 411 wide:
    - `BottomNavigationBar`, `selectedFontSize` and `unselectedFontSize`
      the page's scale of 14 and 12: drawn at 28 and 24 at 200%, whole, the
      bar growing from 58 to 92. At 312%, 43.7 and 37.4 in a bar of 130:
      "Account" is cut at 411 wide and all three at 320, unless the label
      styles also have `overflow: TextOverflow.visible`; then none is cut,
      the words that were break over two lines, and the bar is 192 high.
    - `NavigationBar`, `labelTextStyle` with the page's scale of 12 divided
      by the bar's own (up to 1.3): drawn at 24 at 200%, whole, in the
      default bar of 80. At 312%, 37.4: past that bar, and "Account" cut (at
      320 "Orders" too), unless `height` grows as well (80 and three times
      what the label gained: 156, and 116 at 200%); then none is cut, and
      the same words break over two lines.

    What the framework gives instead is a tooltip on a long press:
    `NavigationDestination`'s is its label by default, a
    `BottomNavigationBarItem`'s only when `tooltip` is given. Measured in
    the widget tests only: the tooltip is drawn at 200% at 2.0 and 312% at
    3.12, whole, while the label stays at 130% (or 100%). Not measured on
    the devices.
- WCAG: 1.4.4, as written, on Android and iOS, where the platform's text
  size is the user's means to enlarge text: a title or label left at its
  cap cannot reach 200%. With the page's scaler in the title, an `AppBar`,
  a `CupertinoNavigationBar` and a `MaterialBanner` reach 200% whole (the
  probe, above), and so do a `NavigationBar`'s and a `BottomNavigationBar`'s
  labels at font sizes computed from it (widget tests only). At the bars'
  defaults a label cannot reach 200% where it is drawn; whether its
  long-press tooltip at 200% meets 1.4.4 is a judgement not made here. On
  the web 200% browser zoom enlarges
  every bar with the page (V05 probe, zoom as the page sees it), and 1.4.4
  asks for one means.
- Effect in this app: every screen's title is an `AppBar` title
  (`PageScaffold`, `lib/app/widgets.dart`), drawn at 134% when the platform
  asks for 200% (the V05 widget test on an example screen, and the probe's
  own screens on Android, iOS and the web). V05 is a limitation on Android
  and iOS for the bars' titles and labels alike: each has only a custom way
  past the cap, below.
- Workaround: a custom solution only, not vetted by a real-world example and
  not built here. It reads the page's own scaler, from a context above the
  bar, past the bar's own clamp, which the framework put there on purpose.
  For an `AppBar` title, a `CupertinoNavigationBar` middle and a
  `MaterialBanner`'s content: a `Text` whose `textScaler` is the page's. At
  iOS's largest sizes the title outgrows its bar (cut in a
  `CupertinoNavigationBar`, past the bar's edges in an `AppBar`). For the
  navigation bars' labels: font sizes computed from it, `selectedFontSize`
  and `unselectedFontSize` on a `BottomNavigationBar`, `labelTextStyle` with
  `height:` on a `NavigationBar`; at 312% long words are cut or break
  (above), and no device has been measured. The long-press tooltip is the
  framework's own alternative.
  iOS offers its large content viewer for bars that do not grow; Flutter has
  no API for it ([FL-025](#fl-025)).
- One of the two reasons for I15's limitation on Android, whose source asks
  that a navigation bar's label has no limit on its height. A
  `BottomNavigationBar` would give the other, a list
  ([I15's spec](specs/I15-navigation-structure.md), section 4.1), and at its
  defaults its labels are the ones that do not grow at all. The way past
  the cap is a custom solution (above), and I15 does not build it.
- Upstream issue: not searched yet (D25).

## FL-551

**A `CupertinoListTile` cuts its title and its subtitle to one line by default, and a `Text(maxLines: null)` in it keeps that limit.**

- Status: Confirmed, Flutter 3.47.5: the V05 widget test "FL-551", written
  to fail when it changes, and the V05 examples' tests on every layer
  (`bad-tile`); source read: `cupertino/list_tile.dart` wraps the title and
  the subtitle in a `DefaultTextStyle(maxLines: 1, overflow:
  TextOverflow.ellipsis)`, and `Text` takes `maxLines ?? the default text
  style's maxLines`, so `null` keeps the tile's 1. Found in V05.
- What happens: at a large text size the subtitle "Left with the
  neighbour at number 12." is cut to one line ending in an ellipsis: in
  the widget tests at 200%, on the Android 17 emulator at font scale 2.0
  (the probe, c1; the Android tree test, `bad-tile`), on the iOS 27.2
  simulator from the Larger Text size accessibility-medium (165%) up, and
  the title too at the largest accessibility size (the probe, c1; the iOS
  tree test, `bad-tile`), and in Chromium and WebKit at a root font of 32 px
  (the probe; the web tree test). With `Text(maxLines: 4)` (the probe, c2)
  both lines were whole at every size on Android and iOS. The
  semantics keep the whole text, so a screen reader reads all of it.
- What the user gets: someone who uses large text, and not a screen reader,
  sees the start of the line and an ellipsis.
- WCAG: 1.4.4 on Android and iOS (loss of content at 200%, F69). On the web
  none as written: at 200% zoom the line fits (the probe, and the web tree
  test's zoom case).
- Workaround: give the title and the subtitle a `Text` with its own
  `maxLines`, enough lines for the largest text size, as `good-cupertino`
  does (10 and 20, raised from 6 and 10 when the widget tests' wide font
  put the title at 5 lines of 6 at 312% on a screen 320 wide; at most 2 and
  3 lines, by their ink, on the devices); a finite number may still cut at a size not
  measured.
  The same default, a text cut to one line, is `Chip`'s label (`maxLines:
  1`, faded) and `Tab`'s text (`softWrap: false`, faded): measured cut on
  iOS at the largest accessibility size and in the widget tests' wide font,
  not on Android at 2.0 or on the web at 32 px (the probe, m5 and m10); and
  Material's helper text ([FL-141](#fl-141)).
- How to read this entry: a default, documented in no parameter of the
  tile; it is here because it loses text at large sizes without warning.
- Upstream issue: not searched yet (D25).

## FL-560

**The space after paragraphs that a user sets reaches `MediaQuery`, and no framework widget applies it: `Text` and the Material widgets draw no space after a paragraph.**

- Status: Confirmed. Flutter 3.47.5. The web engine (read in the pinned
  web SDK, `platform_dispatcher.dart`, `_addTypographySettingsObserver`)
  reads the `margin-bottom` a style sheet gives its hidden measurement
  paragraph and reports it as `paragraphSpacingOverride`; `Text.build`
  (`widgets/text.dart`, read) applies the line height, letter and word
  spacing overrides and has, in place of the fourth, the comment "TODO
  ... Investigate ways the framework can automatically apply
  MediaQueryData.paragraphSpacingOverride to its own text components".
  Found in V06.
- WCAG: 1.4.12 Text Spacing, whose intent is that a user can override an
  author's text spacing; spacing after paragraphs is one of its four
  values.
- What happens: with `p { margin-bottom: 2em !important; }` in the page
  (the usual 1.4.12 style sheet's paragraph rule), Chromium computed 32
  pixels for the measurement paragraph and the app's `MediaQuery` had
  `paragraphSpacingOverride` 32, before the app ran and when the sheet
  was added while it ran (the V06 probe, `docs/evidence/probes/v06/`,
  Chromium and WebKit); the paragraph of `good-text-spacing` and the page
  round it were exactly as tall as with no sheet (the web tree spec,
  "FL-560"), and in the widget tests a paragraph laid out with the
  override at 32 and at none was the same height. Android and iOS never
  set the override (V12: null on both).
- Effect: a user whose tool adds space after paragraphs gets none in a
  Flutter web app; paragraphs stay as close as the app drew them. Nothing
  is lost, so no content fails 1.4.12 by it, but the spacing the
  criterion is there to let a user set is not shown.
- Reproduce: `web_tests/v06_reflow_adaptive_layout.spec.js`, "FL-560";
  `test/techniques/v06_reflow_adaptive_layout_test.dart`, "paragraph
  spacing reaches MediaQuery and no Text applies it".
- Workaround: none that the framework's widgets give. An app could read
  `MediaQuery.maybeParagraphSpacingOverrideOf` and add the space itself
  after each paragraph; that would be a mechanism of the app's own, and is
  not built or measured here.
- Upstream issue: not searched yet (D25).

## FL-561

**On the web a Material `Chip`, `RawChip` and the chips built on them are checkboxes, "not checked" when not selected, even with no action.**

- Status: Confirmed (source read); Observed in Chromium's accessibility
  tree. Flutter 3.47.5. `RawChip`'s build (`material/chip.dart`, read)
  wraps the chip in `Semantics(selected: kIsWeb ? null : widget.selected,
  checked: kIsWeb ? widget.selected : null)`, with the comment that
  `aria-checked` "makes more sense than aria-current for a selected chip"
  on the web; a `Chip`'s `selected` is false, so on the web it has a
  checked state of false. Found in V06, while building its tags.
- WCAG: 4.1.2 Name, Role, Value.
- What happens: five plain `Chip(label: Text(...))`s, with no
  `onPressed`, `onSelected` or `onDeleted` (the V06 probe's fixture w1),
  were each an element with `role="checkbox"` and `aria-checked="false"`
  named by its label, in Playwright's Chromium and WebKit at 320 by 640,
  and Chromium's accessibility tree had five checkboxes, not checked
  (`docs/evidence/probes/v06/chip_web_log.txt`, with its spec,
  `chip_web.spec.js.txt`). Android and iOS were not looked at: on them
  the chip has the selected flag instead (source read).
- Effect: a screen reader on the web reads a tag that is only text as a
  checkbox that is not checked, which a user may try to check.
- Reproduce: open a `Chip(label: Text('Vegan'))` in a web build and read
  its element's role.
- Workaround: for a tag that is only text, text in a box of its own
  (`good-wrap`'s tags), as V06 does; this does not fix a chip.
- Upstream issue: not searched yet (D25).

## FL-562

**On the web a letter and word spacing in em reach the app as the pixels of a 16-pixel font and are applied as those pixels to every text: text larger than 16 pixels gets less than the user set, smaller text more.**

- Status: Confirmed. Flutter 3.47.5, Chromium (Playwright 1.65.0). The web
  engine (read in the pinned web SDK, `platform_dispatcher.dart`) reads the
  `letter-spacing` and `word-spacing` the browser computes for its hidden
  measurement paragraph, whose font is the page's root size, 16 pixels, as
  pixels, and reports them as `letterSpacingOverride` and
  `wordSpacingOverride`; `Text` applies each as a number of logical
  pixels to every text it draws. Found in V06.
- WCAG: 1.4.12 Text Spacing (letter spacing at least 0.12 times the font
  size, word spacing at least 0.16 times).
- What happens: with `letter-spacing: 0.12em` and `word-spacing: 0.16em`
  for every element, the app was told 1.92 and 2.56 (the V06 probe and the
  web tree spec). The screen's title, a 22-pixel heading of 20 characters
  and two spaces, "Paragraph that grows", was 209.83 pixels wide with no
  sheet and 253.34 with it, 43.52 wider: exactly 20 times 1.92 and 2 times
  2.56, where 0.12 and 0.16 of 22 pixels would have made it 59.84 wider
  (the web tree spec, "FL-562", 1280 by 800). The body text, 14 pixels, is
  given 1.92 a letter where 0.12 em is 1.68. The line height, a number with
  no unit, is applied as a multiple of each text's own size.
- Effect: a user who sets letter and word spacing in em, as the criterion
  and its bookmarklets do, gets about 0.087 em on a 22-pixel title and
  0.137 em on 14-pixel body text; a heading's spacing is less than the
  user asked for.
- Reproduce: `web_tests/v06_reflow_adaptive_layout.spec.js`, "FL-562".
- Workaround: none within the SDK.
- Upstream issue: not searched yet (D25).

## FL-563

**On Android and iOS a `NavigationRail`'s and a `NavigationDrawer`'s destinations have no button role, where a `NavigationBar`'s have one: TalkBack says no role for either, and VoiceOver none for a rail's.**

- Status: Confirmed (source read; observed on Android and iOS). Flutter
  3.47.5. `NavigationRail` (`material/navigation_rail.dart`, read) wraps
  each destination in `Semantics(container: true, selected: ...)` around
  an `InkResponse` with an `onTap`: a tap action and no button flag.
  `NavigationBar` (`material/navigation_bar.dart`) wraps each of its
  destinations in `Semantics(enabled: ..., button: true)`. On the web the
  engine gives any element with a tap action the button role, so there
  the rail's destinations are buttons. Found in V06.
- WCAG: 4.1.2 Name, Role, Value.
- What happens: with three destinations, "Home", "Search" and "Profile":
  - Android 17 (the V06 probe, `docs/evidence/probes/v06/android_log.txt`):
    a rail's destinations are `android.view.View`, extended (n2) or with
    labels (n4); a bar's (n1, n3) `android.widget.Button`. TalkBack read
    `bad-extended-rail`'s "selected. / Home Tab 1 of 3 / Double-tap to
    activate", and the bar's in `good-navigation-by-width` "selected. /
    Home Tab 1 of 3 / Button / Double-tap to activate"
    (`docs/evidence/V06/talkback-android.md`).
  - iOS 27.2, iPhone 17 simulator: XCUITest gave the extended rail's
    selected destination as an "other" element and the two others as
    static text; the bar's three as buttons (V06's iOS tree test).
    VoiceOver read "selected Home Tab 1 of 3", where the bar's is
    "selected Home Tab 1 of 3 Button"
    (`docs/evidence/V06/voiceover-ios.md`).
  - Web (Chromium and WebKit): the rail's destinations are buttons named
    "Home Tab 1 of 3" (V06's web tree spec). VoiceOver read them "Home Tab
    1 of 3 current item button", "Search Tab 2 of 3 button" (V06's first
    web recording, 2026-12-04): a button role, the selected one's state
    as `aria-current` (FL-201's mechanism), which for a navigation
    destination says which is current. The bar's are tabs: "Home
    selected tab, 1 of 3". So the web has no gap here.
- Effect: a TalkBack or VoiceOver user hears a rail's destinations as
  text with a tab position and no role; only TalkBack's usage hint, or
  VoiceOver's lack of one, says each can be activated. A `NavigationBar`
  shows the same destinations as buttons. V06's `good-navigation-by-width`
  shows a rail from 600 wide, so on a tablet its destinations have this
  gap.
- Reproduce: a `NavigationRail` with destinations, on Android with
  TalkBack or on iOS with VoiceOver; or V06's `bad-extended-rail`.
- The same in a `NavigationDrawer` (I15's probe, p11): its destinations
  are `android.view.View` with a tap action and the selected state, and
  on iOS none is a button to XCUITest. TalkBack says no role for them:
  "Orders Tab 2 of 3 / 2 of 3 / Double-tap to activate" (q12,
  `docs/evidence/probes/i15/android-list-talkback.md`). VoiceOver was not
  run on it.
- Workaround: none within the framework's widget; the destinations are
  built inside the rail, out of the app's reach. Tried in I15's probe
  (p05, p08 to p10, p12): `Semantics(button: true)` round a destination's
  `label`. The flag lands on the destination's own node, and its name does
  not change: `android.widget.Button`, and TalkBack says "selected. / Home
  Tab 1 of 3 / Button" (p05). On iOS VoiceOver says "selected Home Tab 1 of
  3 Button" (p05), where p04 has no "Button". On the web nothing changes
  (p05, p08, p10, p12; p09 was not run there).
  No example does it: a role given to a control by hand is a custom
  solution ([custom-solutions.md](custom-solutions.md)), not a parameter of
  the rail, so it does not lift this limitation.
- Upstream issue: not searched yet (D25).

## FL-564

**On the web the engine writes a sideways scroll view's scroll offset to its element's `scrollTop`: where that element has vertical room, the elements of its parts are lifted by up to that room, away from what is drawn.**

- Status: Confirmed (source read; reproduced; observed). Flutter 3.47.5.
  The web engine's scrollable role (`engine/semantics/scrollable.dart`
  in the pinned web SDK, read), after each semantics update: when the
  framework's `scrollPosition` differs from the element's own scroll
  position (`scrollLeft` for a sideways view), it sets
  `element.scrollTop = scrollPosition`, for a sideways view as for a
  vertical one. For a sideways view it then takes no vertical
  adjustment (`verticalScrollAdjustment = 0`), so whatever `scrollTop`
  the browser keeps moves the view's children up. The browser clamps
  `scrollTop` to the element's vertical room (`scrollHeight` less
  `clientHeight`): none, nothing moves. Found in V06.
- WCAG: none failed: the parts are still reachable and named; their
  bounds are off by the room.
- What happens: V06's `bad-scroll-row`, its tags in a sideways
  `SingleChildScrollView`, scrolled with the mouse wheel:
  - Chromium on macOS (Playwright 1.65.0): the view's element has no
    vertical room (`scrollHeight` 32, `clientHeight` 32); its
    `scrollTop` stays 0 and its `scrollLeft` 0, and nothing is lifted.
    With an element 2 pixels taller than the view added inside it, the
    same scroll left `scrollLeft` at 0 and set `scrollTop` to 2, and
    every tag's element rose 2 pixels; the "Example" heading, outside
    the view, did not move (V06's web tree spec, "FL-564: given vertical
    room ...").
  - Chromium on CI's Linux runner (ubuntu-latest): after the same
    scroll, every tag's element was 2 pixels higher than before, at 320
    by 640 and at 320 by 256 at a pixel ratio of 4, and the heading had
    not moved (the spec's log lines). The view's element had 2 pixels of
    vertical room of its own before the scroll, with `scrollTop` 0, and
    `scrollTop` 2 after, `scrollLeft` 0 throughout (logged). What in the
    element's content is 2 pixels taller than it on Linux was not traced;
    the spec's FL-564 test adds room only where the view has less than 2.
- Effect: a screen reader's focus outline, and anything that reads the
  parts' bounds, sits up to the room above the drawn part. 2 pixels on
  CI's Linux Chromium.
- Reproduce: a sideways `SingleChildScrollView` whose semantics element
  has vertical room, in a web build, scrolled sideways; or V06's web
  tree spec.
- Workaround: none within the framework's widget; the engine writes
  the element's scroll position.
- Seen again in the I14 probe (2026-12-24, fixture `t5`, `web4.txt`), on
  macOS in Chromium and in WebKit, by 42 pixels: a card cut to a sliver by
  the row's edge had text 62 pixels taller than its own element (FL-825),
  which gave the row's element the room. After the next scroll, with no
  card cut so thin, the elements were back in place.
- Upstream issue: not searched yet (D25).

## FL-590

**A repeating animation does not stop when the platform asks for less motion: `repeat()`, `RepeatingAnimationBuilder`, the progress indicators, and `CupertinoActivityIndicator` move on with `disableAnimations` set, and so do `AnimationBehavior.preserve` and `PageController.nextPage`.**

- Status: Confirmed, Flutter 3.47.5: the widget test "FL-590: a repeating
  animation does not stop for disableAnimations; paused and TickerMode do
  stop it" (`test/techniques/v09_reduced_motion_test.dart`); V09's
  `bad-ignores-setting` measured moving under the request on the Android 17
  emulator (Remove animations, the three scales at 0) and in Chromium
  (`prefers-reduced-motion: reduce`), from screenshots over time; the
  probe, on the Android 17 emulator, the iOS 27.2 simulator, Chromium and
  WebKit (`docs/evidence/probes/v09/`). Source read:
  `AnimationController.repeat` and `_repeat` build their simulation
  without reading `SemanticsBinding.disableAnimations`, which only
  `_animateToInternal` reads, and only for `AnimationBehavior.normal`.
  Found in V09.
- WCAG: 2.2.2 Pause, Stop, Hide (the request for less motion is not a
  pause control, and 2.2.2 does not require that it be followed; it is
  what a user who asked for less motion expects), and 2.3.3 Animation from
  Interactions as context.
- What happens: with `disableAnimations` set, a one-shot animation of the
  default behaviour finishes in one to three frames (16 to 49 ms on
  Android, 22 to 112 ms on the web, from 300 to 500 ms; the probe's
  `timed` rows), but every repeating fixture of the probe moved in every
  sample, as at the baseline (23 or so changes in 24 samples over 3 s):
  `RepeatingAnimationBuilder`, `CircularProgressIndicator`,
  `LinearProgressIndicator`, `CupertinoActivityIndicator`. A forward
  animation with `AnimationBehavior.preserve` and `PageController.nextPage`
  (which drives its scroll position with its own simulation) took their
  full 300 ms. On iOS nothing changes, since Reduce Motion does not set
  `disableAnimations` (FL-502). An animated GIF did stop on Android and the
  web (the engine's image codec reads the flag; source not read), and did
  not on iOS.
- Effect: an app that leaves it to the framework to follow the platform's
  request for less motion still shows any loop, spinner, or carousel it
  has, on every platform.
- Reproduce: `/t/V09/bad-ignores-setting` with Remove animations on
  (Android) or `prefers-reduced-motion: reduce` (web): the van moves on.
- Workaround, in the SDK, measured: read the request
  (`MediaQuery.disableAnimationsOf(context)` and
  `AccessibilityFeatures.reduceMotion`, FL-502) and stop the animation
  through its own documented parameter: `RepeatingAnimationBuilder.paused`
  (V09's good examples), `CupertinoActivityIndicator.animating`, or
  `TickerMode(enabled: false)` around any ticker-driven widget; each was
  still (no change in any sample) in the probe on every platform. A
  determinate progress indicator (a `value`) does not loop. For a timed
  carousel, the app's own timer is the thing to stop.
- The same in C17: `good-widgets` reads the request itself and then calls
  `jumpToPage` in place of `animateToPage`; `bad-no-stop`'s own timer
  stops for it.
- Upstream issue: not searched yet (D25).

## FL-591

**With `disableAnimations` set, a loop built from `forward()` and `reverse()` in a status listener runs at twenty times its rate: each run takes 5% of its duration, so a slow pulse becomes a flash.**

- Status: Confirmed, Flutter 3.47.5: the widget test "FL-591: a loop built
  from forward and reverse runs at 5% of its duration with
  disableAnimations (never drawn)"; the probe's `loop` column, never drawn
  (3 ends in 2 s at the baseline, 59 with the request on Android and in
  Chromium, 71 in WebKit). Source read:
  `AnimationController._animateToInternal` scales the duration by 0.05
  when `SemanticsBinding.instance.disableAnimations` is true and the
  behaviour is `AnimationBehavior.normal`. Found in V09.
- WCAG: 2.3.1 Three Flashes or Below Threshold.
- What happens: an animation that pulses once a second, made the common
  way before `repeat()` (forward, then reverse at each end, from the status
  listener), turns at each end about 30 times a second once the platform
  asks for less motion; a request meant to calm the screen can make a
  large pulse flash far over three times a second. `repeat()` is not
  scaled (FL-590), and neither is a controller with
  `AnimationBehavior.preserve`.
- Effect: a hazard that exists only for the users who asked for less
  motion. V09 does not draw it: its example would flash over the threshold
  on screen.
- Reproduce: the widget test, or the probe's `loop` fixture (never drawn).
- Workaround, in the SDK: build a loop with `repeat()` or
  `RepeatingAnimationBuilder`, which keep their rate, and stop it on the
  request (FL-590); or give the controller
  `animationBehavior: AnimationBehavior.preserve`. Not built as an example.
- Upstream issue: not searched yet (D25).

<!-- FL-600 to FL-699: Wave 6, remaining forms. Entries in this range go below, in id order. -->

## FL-600

**On the web an `AutofillGroup` gives the page no form: with the semantics tree on, each field's `<input>` is in no `<form>`, and the group's other fields have no input of their own, so the browser sees each field alone.**

- Status: Confirmed, Flutter 3.47.5, web (Chromium and WebKit builds of
  Playwright, desktop). Found in the F04 probe
  (`docs/evidence/probes/f04`, `web.txt`) and asserted on
  `good-address`, `good-new-account`, and `bad-no-group` by
  `web_tests/f04_autofill_input_purpose.spec.js`, before and while each
  field is edited, written to fail when a form appears; the same count
  finds a plain HTML form and its inputs. Engine source read:
  `text_editing/text_editing.dart`.
- What happens: on the web the engine builds an autofill group as an
  `EngineAutofillForm`: a `<form>` holding a hidden `<input>` for each of
  the group's other fields, given their tokens, beside the one being
  edited. Only the text editing strategies used without the semantics
  tree place that form in the page. With the semantics tree on, which the
  catalog's app and every screen reader user has, the strategy is
  `SemanticsTextEditingStrategy`, whose `placeForm` does nothing: the
  field's `<input>` is the one in Flutter's semantics tree, in no form
  (`input.form` is null), and the page has no `<form>` and no input
  outside that tree, before or while a field is edited, in a group or
  not.
- Effect: the browser is told about one field at a time. MDN's notes on
  `autocomplete` say a browser may need a form, and its fields' names,
  to offer to fill or save fields together; an address or a new account
  in an `AutofillGroup` is no different on the web from the same fields
  with no group (`/t/F04/bad-no-group`). 1.3.5 asks for each field's
  purpose, not for a group, so this fails no criterion as written; the
  purpose itself is lost by FL-161.
- Workaround: none in the SDK.
- How to read this entry: Flutter's autofill groups do not reach the
  page while the semantics tree is on. Re-check when the pinned version
  changes.
- Upstream issue: not searched yet (D25).

## FL-620

**A `RangeSlider`'s thumbs have no name, and no parameter gives them one.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F11
  probe (`docs/evidence/probes/f11/`, every fixture on all three
  platforms); asserted for every F11 example with two thumbs by
  `test/techniques/f11_range_slider_test.dart` ("FL-620"),
  `web_tests/f11_range_slider.spec.js` ("two thumbs"),
  `F11RangeSliderTest.kt` and `F11RangeSliderUITests.swift`, and heard in
  `docs/evidence/F11/`. Framework source read: `material/range_slider.dart`,
  `assembleSemanticsNode`.
- WCAG: 4.1.2 Name, Role, Value; 1.3.1 Info and Relationships.
- What happens: `RangeSlider` makes one semantics node per thumb itself,
  in its render object, and sets on each the slider flag, the value
  (`semanticFormatterCallback`, or a percentage), the next and previous
  values, the increase and decrease actions, focus, and a 48 by 48
  rectangle round the thumb, and no label. It has no parameter for one:
  `labels` (`RangeLabels`) are painted above the thumbs while they move
  and are not put in the semantics, and `semanticFormatterCallback` is one
  function for both thumbs, given only the value, so it cannot say which
  thumb it formats. A `Semantics` widget round the slider can label only a
  node round both thumbs: a visible label in a `Semantics(container:
  true)` with it, as F11's good example has, names that node "Price", and
  the thumbs stay unnamed. `MergeSemantics` folds the two thumbs into one
  ([FL-126](#fl-126)).
- Heard: TalkBack, "Price" on the label's node, then on each thumb its
  value twice, "Slider" and the usage hint, and no name ("$200 / $200 /
  Slider", `docs/evidence/F11/talkback-android.md`); VoiceOver on iOS, "Price", then "$200 adjustable" and
  "$600 adjustable"; on the web each thumb is an
  `<input type="range" role="slider">` with an empty accessible name
  inside a group named "Price", and VoiceOver in Chromium reads "$200
  slider Price group" on the start thumb and "$600 slider" on the end
  thumb (`docs/evidence/F11/voiceover-web.md`). Plain HTML with an
  `aria-label` on each input ("Minimum price", "Maximum price", as APG's
  example) is read "$200 Minimum price slider Price group" and "$600
  Maximum price slider" (the F11 web VoiceOver control,
  `plain-labelled-thumbs`), and plain HTML in Flutter's shape, with no
  names, as Flutter's thumbs are, so the missing name is Flutter's and not
  the browser's.
- Effect: a screen-reader user hears two sliders that differ only by
  their values, and has to work out from the numbers which is the
  minimum and which the maximum, and speech input cannot address either
  by name. When the thumbs meet ($600 and $600) nothing tells them apart.
  The APG multi-thumb slider names each thumb ("Minimum price", "Maximum
  price"); the Compose source has no name per thumb either, and asks for
  a name on the whole control containing the visible label, which F11's
  good example gives (on the group, not on a thumb).
- Not the same as [FL-028](#fl-028): there a one-thumb slider's label is
  on the element round the input on the web only; here there is no label
  on either thumb on any platform. The 3.50 fix of FL-028, which copies
  the wrapper's label onto the input, would not name a thumb: a thumb's
  node has no label to copy.
- Workaround: none in the SDK. Not tried: a slider built by hand from two
  `Semantics(slider: true, label:, ...)` nodes, which would be a custom
  solution and not `RangeSlider` (the owner's rule: no invented
  mechanism).
- Upstream issue: not searched yet (D25).

## FL-621

**A `RangeSlider`'s thumbs take keyboard focus and no key moves them.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F11
  probe: widget tests as Android and as iOS, the iOS simulator with a
  hardware keyboard, the Android emulator with `input keyevent`, and
  Chromium (`docs/evidence/probes/f11/`). Asserted by
  `test/techniques/f11_range_slider_test.dart` ("FL-621"),
  `web_tests/f11_range_slider.spec.js` ("the keyboard"), and
  `F11RangeSliderUITests.swift` (`testTheKeysMoveNoThumb`). Framework
  source read: `material/range_slider.dart`.
- WCAG: 2.1.1 Keyboard.
- What happens: `RangeSlider` gives each thumb a `Focus` node of its own,
  a zero-size box in a `Row`, so Tab reaches the start thumb and then the
  end thumb, in that order in both directions of text, and Shift+Tab goes
  back. It has no `Shortcuts` and no `Actions`, unlike `Slider`, which
  maps the arrow keys to its value. So off the web a key pressed on a
  thumb goes on to the app's directional focus: Up moves focus to a
  control above the slider (Back in F11's examples), the other arrow keys
  to a control beside or below it, or nowhere, as the layout has them
  (in the widget tests Left from either thumb goes to Back; on the iOS
  simulator, Left and then Space on the end thumb did not press Back in
  F11's first run), and Home, End, Page Up and Page Down do nothing. On the web the thumb's
  `<input type="range">` has the focus: the arrow keys and Page Up and
  Page Down do nothing, and Home and End move the thumb one step down
  and up, because the browser sets the input to its stand-in minimum or
  maximum ([FL-125](#fl-125)) and the engine turns any change into one
  decrease or increase, as for a one-thumb slider with no keys
  ([FL-122](#fl-122)). A tap on the track gives the thumb it moves
  Flutter's focus (on the web, its input does not take the browser's
  focus).
- Effect: a keyboard user can reach each thumb and not set it, except on
  the web, one step at a time, with keys that should go to the ends.
  APG's multi-thumb slider moves a thumb a step with the arrow keys, to
  its limit with Home and End, and further with Page Up and Page Down.
  The Compose source records the same gap for Compose's `RangeSlider`
  ("not remediable").
- Workaround: none in the SDK. A `CallbackShortcuts` round the slider
  cannot tell which thumb has focus: the focus nodes are private to the
  slider's state, and the only public signal is the focus flag in each
  thumb's semantics node. Such a fill would be a custom solution.
- Upstream issue: not searched yet (D25).

## FL-622

**In a right-to-left layout each `RangeSlider` thumb's semantics rectangle is the other thumb's.**

- Status: Confirmed (source read), Flutter 3.47.5. Measured in the F11
  probe (fixture r11): in widget tests, the start thumb's node (20%) has
  the rectangle on the left where the end thumb is drawn, and the end
  thumb's (60%) the one on the right; on the iOS simulator XCUITest gives
  the same frames (`docs/evidence/probes/f11/ios.txt`). Asserted by
  `test/techniques/f11_range_slider_test.dart` ("FL-622"). Framework
  source read: `material/range_slider.dart`, `assembleSemanticsNode`,
  which builds a "left" rectangle round `_startThumbCenter` and a "right"
  one round `_endThumbCenter`, and in right-to-left text gives the start
  thumb the "right" one and the end thumb the "left" one;
  `_startThumbCenter` is already placed for the text direction, so the
  rectangles are swapped twice.
- What happens: in a right-to-left layout the start thumb is drawn on the
  right, and its node's rectangle is on the left, round the end thumb;
  the end thumb's node is round the start thumb.
- Effect, expected from the rectangles and not measured: touch
  exploration (TalkBack's explore by touch, VoiceOver's touch) on a thumb
  would find the other thumb's node, read it and adjust it, and the screen
  reader's focus outline would be drawn round the wrong thumb. Not heard
  in F11, whose examples are left to right; VoiceOver's swipe order on the iOS
  probe read the end thumb first in right-to-left.
- Workaround: none in the SDK.
- Upstream issue: not searched yet (D25).

## FL-623

**A slider's limits reach no platform.**

- Status: Confirmed, Flutter 3.47.5, Android and web. Asserted by
  `F11RangeSliderTest.kt` (each thumb's `rangeInfo` is null) and
  `web_tests/f11_range_slider.spec.js` (each thumb's stand-in limits).
  F10's Android test asserts the same for a one-thumb `Slider`. Framework
  source read: `material/range_slider.dart` sets no `minValue` or
  `maxValue` on a thumb's node; `SemanticsProperties` has them, and the
  framework uses them for progress bars.
- What happens: on Android a Flutter slider is a `SeekBar` with no
  `RangeInfo`, so it has no minimum, maximum, or current value as
  numbers, only the value text in its description. On the web the limits
  are the engine's stand-ins, 0 and 2 round a current value of 1
  ([FL-125](#fl-125)). For a `RangeSlider` this means a thumb's limit
  set by the other thumb is given nowhere: the start thumb can go up to
  the end thumb's value and stops there, and nothing tells assistive
  technology so.
- Effect: APG's multi-thumb slider gives each thumb `aria-valuemin` and
  `aria-valuemax`, the other thumb's value as one of them, so that a
  screen reader can say how far a thumb can go. A user of these thumbs
  finds a thumb's limit only by moving it until it stops. iOS has no
  limits for an adjustable element, so it is not affected.
- Workaround: none in the SDK.
- Upstream issue: not searched yet (D25).

## FL-630

**Flutter has no stepper or spin button widget, and its spin button role is not implemented: no widget sets a number by stepping it as one control.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F12
  probe (`docs/evidence/probes/f12/`, SDK source read and fixtures n01 to
  n07) and asserted by F12's widget test "FL-630:
  SemanticsRole.spinButton throws", and by every F12 layer that reads the
  tree: no node is a spin button, a slider, or adjustable, on any
  example. Each is written to fail when Flutter gives one.
- WCAG: 4.1.2 Name, Role, Value. The APG Spinbutton pattern is one
  control with the `spinbutton` role, its value, minimum and maximum
  (`aria-valuenow`, `aria-valuemin`, `aria-valuemax`), stepped with Up
  and Down; HTML's `<input type="number">` is a spin button in Chromium's
  tree; SwiftUI's `Stepper` takes its visible label as its name (the iOS
  Steppers source). On iOS and Android the platform's counterpart of the
  role is one adjustable control that VoiceOver's swipe up and down, or
  TalkBack's adjust actions, step.
- What Flutter ships (source read): no stepper or spin button in
  Material, Cupertino or the widgets layer. Material's `Stepper` is a
  multi-step wizard, not a number control. Cupertino has no counterpart
  of UIKit's `UIStepper` or SwiftUI's `Stepper`; `CupertinoPicker` is a
  wheel. The only framework controls with increase and decrease actions
  are the sliders, `CupertinoPicker`, and the time picker's private hour
  and minute controls.
- `SemanticsRole.spinButton` exists and is not implemented: the
  framework's role checks map it to `_unimplemented`, and in a debug build
  `SemanticsNode` throws "Missing checks for role
  SemanticsRole.spinButton" (`semantics/semantics.dart`, lines 196 and
  4092; F12's widget test). The web engine falls back to the node's flags
  ("TODO(chunhtai)", flutter/flutter#159741); Android's bridge gives its
  `SPIN_BUTTON` role the generic configurator; the iOS engine has no
  mention of it.
- Tried, and why it is not offered: a hand-built adjustable node,
  `Semantics(label:, value:, increasedValue:, decreasedValue:,
  onIncrease:, onDecrease:)` over a value between two buttons, with the
  row excluded (fixture n05). It is one node, and on iOS an adjustable
  element that VoiceOver steps ("n05 Tickets 2 adjustable Swipe up or
  down with one finger to adjust the value."). On Android it is a
  `SeekBar` (TalkBack "2, n05 Tickets, Slider"), and on the web an
  unnamed `<input type="range">` with a stand-in range of 0 to 2 (FL-028,
  FL-125): a slider, not a spin button, on two of three platforms, and
  hand-built, which the project does not offer as a good example. Its
  excluded buttons kept keyboard focus with no node (FL-350).
- Effect: a screen reader user gets two buttons and a field or a text,
  three stops, where the pattern is one control they can step without
  moving; what each example leaves unmet is FL-631.
- Reproduce: any F12 example; the probe's fixtures.
- Workaround: none through any widget's parameters. This is why F12 is a
  limitation on every platform.
- I07 (2026-12-24): the same is so of every node with an increase or a
  decrease action, whatever it is: a `SeekBar` that TalkBack calls
  "Slider" on Android and an `<input type="range" role="slider">` on the
  web, the `CupertinoPicker` too, whose node has no slider flag (the I07
  probe's p09). iOS calls each "adjustable".
- Upstream issue: not searched yet (D25).

## FL-631

**A number field between two step buttons, the nearest thing Flutter's widgets give to a spin button, reports no minimum or maximum, cannot be stepped by a screen reader, and takes none of the keys that step a spin button.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F12
  probe (fixtures n01 to n04, n06, n07) and asserted by F12's widget,
  web, Android and iOS tests on every example, each written to fail when
  Flutter changes it.
- WCAG: 4.1.2 Name, Role, Value; the APG Spinbutton pattern's keyboard
  (Up and Down step, Home and End go to the minimum and maximum, Page Up
  and Page Down step further, optional).
- What happens, for a `TextField` with `keyboardType:
  TextInputType.number` and `FilteringTextInputFormatter.digitsOnly`, or
  a `CupertinoTextField` with the same, between two `IconButton`s or
  `CupertinoButton`s, and for a value text between two buttons:
  - Range: no node has a minimum or a maximum. `SemanticsProperties` has
    `minValue` and `maxValue`, but only the progress bar role reads them
    (the web's `progress_bar.dart`, Android's
    `ProgressBarRoleConfigurator.java`; no iOS file reads them), and a
    text field or a button takes neither. On the web the field is a
    `textbox` with no `aria-valuemin` or `aria-valuemax`; on Android an
    `EditText` with no `RangeInfo`; on iOS a text field.
  - Role: a text field and two buttons, or a text and two buttons: no
    spin button role, no adjustable trait, no increase or decrease action
    (FL-630). TalkBack's volume keys and adjust gestures, and VoiceOver's
    swipe up and down, have nothing to act on.
  - Keys: in the field Up, Down, Home, End, Page Up and Page Down move
    the caret and never change the value (widget tests as Android and as
    iOS, Android `input keyevent`, Chromium, iOS simulator). On a step
    button Up and Down move keyboard focus to the nearest control up or
    down (widget, Android, iOS), as on any button, and on the web they do
    nothing.
  - Typing: what is typed sets the value, but nothing keeps it in range
    or marks it out of range: "4a9" becomes 49 with a maximum of 5, and
    the field reports no invalid state. A `TextInputFormatter` that
    clamps would change what the user typed with no announcement; none is
    built.
- The comparison bar: `<input type="number" min="1" max="5">` in
  Chromium is `spinbutton "Quantity" value=2 valuemin=1 valuemax=5`, and
  ArrowUp and ArrowDown step it; Home, End, Page Up and Page Down did
  nothing there either (`docs/evidence/probes/f12/web.txt`).
- Effect: a screen reader user hears a field and two buttons, not one
  control with a range; they cannot step it in place, and learn the
  limits only by meeting them. A keyboard user must Tab between three
  stops and press a button to step.
- Reproduce: any F12 example.
- Workaround: none through the widgets' parameters. A hand-built
  adjustable node is a slider on Android and the web (FL-630).
- Upstream issue: not searched yet (D25).

## FL-632

**On the web a text field's `<input>` has no value until the field is first focused, and keeps the value it had when it lost focus: a value set by the app is not in the page.**

- Status: Confirmed, Flutter 3.47.5, web (Chromium). Found in the F12
  probe (round 2 of `docs/evidence/probes/f12/web.txt`) and asserted by
  F12's web test "the field's value is not in the page until it is
  focused, and stale after", written to fail when the `<input>` follows
  the value. Engine source read: the semantics text field
  (`semantics/text_field.dart`) never writes the node's value into its
  `<input>`; the text editing strategy does, and only while the field is
  being edited.
- WCAG: 4.1.2 Name, Role, Value (the value is part of what must be
  programmatically determinable).
- What happens: F12 `good-material`'s field shows 4 when the screen
  opens; its `<input>` has `value=""` and Chromium's `textbox` has no
  value. After Increase is clicked the screen shows 5 and the `<input>`
  is still empty. Focused, it takes "5"; blurred, and stepped twice to 3,
  it keeps "5" while 3 is shown, and Chromium's tree says 5. Focused
  again it takes 3. The same in `good-cupertino` and
  `bad-unnamed-buttons`. Not seen in F01's fields, which the user fills
  by typing, focused.
- The control: a plain `<input type="number">` whose value a script sets
  is at once `spinbutton "Quantity" value=3` in Chromium's tree
  (`web.txt`, the comparison bar).
- Effect: a screen reader that reads the page without focusing the field
  (VoiceOver's cursor, a virtual buffer) reads it empty, or with an old
  value, wherever the app sets a field's text from code: a stepper's
  buttons, a reset, a value loaded later.
- Reproduce: F12 `good-material` on the web.
- Workaround: none found through the widget's parameters.
- The same with a read-only field, in the I14 probe (2026-12-24, fixtures
  `f3` and `f4`, `docs/evidence/probes/i14/web5.txt`, Chromium and WebKit):
  a `TextField` and a `CupertinoTextField` with `readOnly: true`, holding
  text to read, are a `<textarea>` that is empty and not `readonly` until
  first focused. Focused, it has the text and is `readonly`. What VoiceOver
  says of it was not measured.
- The same in F05 (Redundant entry): a value the app carries forward or
  copies is not in the page until the field is focused, so it is not
  offered as WCAG 3.3.7 asks to anything that reads the page without
  moving focus. Found in the F05 probe (`docs/evidence/probes/f05/web.txt`,
  fixtures p01 to p11, Chromium and WebKit, Playwright's builds, on macOS),
  asserted by `web_tests/f05_redundant_entry.spec.js` (written to fail
  when the value is in the page before focus).
  - Every field whose text the app set reads empty, as the `<input>`'s
    `value` and as the value in Chromium's accessibility tree: a
    `TextFormField` with `initialValue`, a field whose controller's text
    was set before the first frame, a `CupertinoTextField` with a
    controller, a field filled through its controller when a checkbox or
    a switch is ticked ("Billing address same as shipping address"), and
    a field on a pushed route given the earlier route's text as
    `initialValue`. A typed field has its value until its element is made
    again: after the route above it was popped, the field typed into on
    the first route read empty too. The control, a plain
    `<input value="ORD-0042">`, has its value in both browsers.
  - Focus, by the element's `focus()`, Tab or a click, writes the value at
    once in Chromium and about 50 ms later in WebKit, and it stays once
    focus has left.
  - What VoiceOver on macOS says (`web_tests/vo/f05_vo_walks.js`, rows
    `billing`, `order` and `again`; `docs/evidence/F05/voiceover-web.md`):
    its cursor gives the field focus, which writes the value, but in
    Chromium only after VoiceOver has read the field. On its first visit
    it says "Billing street address edit text" for the copied billing
    street address and "Order number edit text" for the carried order
    number, the same words as F05's bad example, whose field is empty. On
    a second visit (VO-Left, then VO-Right back onto the field), and in
    WebKit on the first visit, it reads the value: "12 Test Lane contents
    selected Billing street address edit text", "ORD-0042 contents
    selected Order number edit text".
  - Why it matters for 3.3.7: the filled field is how the earlier entry
    is offered, so a user who hears it empty is led to type again what the
    app already holds. F05's web status is a limitation for this reason.
- Upstream issue: not searched yet (D25).

## FL-633

**When the button that has keyboard focus is disabled, Flutter moves keyboard focus to the control focused before it, so the next Enter or Space presses that control: at a stepper's limit, the other step button.**

- Status: Confirmed, Flutter 3.47.5: widget tests as Android and as iOS,
  Android (`input keyevent`), and the web (Chromium); asserted by F12's
  widget, web, Android and iOS tests on every example, each written to
  fail when focus stays. Framework source read: a disabled button's
  `FocusNode` gets `canRequestFocus = false`, whose setter calls
  `unfocus(disposition: UnfocusDisposition.previouslyFocusedChild)`
  (`widgets/focus_manager.dart`, `FocusNode.canRequestFocus`).
- WCAG: 2.4.3 Focus Order is the nearest: nothing the user did asked
  for focus to move, and it moves to a control that acts.
- What happens: Enter on Increase steps the value to its maximum, where
  `onPressed: null` disables it. Keyboard focus goes to the control that
  had it before Increase: reached by Tab from Decrease, Decrease, and the
  next Enter presses Decrease and steps the value back down (F12
  `good-live-value`, `bad-silent-value`: 4, 5, then 4); reached by Tab
  from the field, the field (F12 `good-material`, `good-cupertino`,
  `bad-unnamed-buttons`), whose next Enter is its done action, which
  takes focus off every control (FL-461); reached by Shift+Tab from the
  control after it, that control. On the web DOM focus moves the same
  way, and VoiceOver's cursor follows it.
- Not one widget's: the same with `IconButton`, `TextButton`, and
  `CupertinoButton`, whose semantics report no disabled state (FL-001)
  but whose focus node is changed all the same
  (`docs/evidence/probes/f12/flutter_test_round2.txt`, fixtures n02, n03,
  n08; `web.txt`, n03 and n08).
- The control: a plain HTML `<button>` that sets `disabled` on itself
  while focused, in Chromium, loses focus to the page (`document.body`);
  the next Enter presses nothing, and the next Tab goes on to the control
  after it (`web.txt`, "plain HTML button"). Flutter differs in moving
  focus to a control, and back the way the user came. TalkBack's focus
  stays on the disabled button (F12's TalkBack walk); VoiceOver's cursor
  on iOS can go to the screen's Back (FL-634).
- Effect: a keyboard user who presses Enter or Space repeatedly to reach
  a limit steps the value the other way once they reach it, with no
  warning, or, from a field, leaves every control.
- Measured alternative: leaving the step buttons enabled at the limits,
  doing nothing there (probe fixture n06), keeps focus on Increase on
  every platform, but then nothing reports the limit: the button stays
  enabled in every tree.
- Reproduce: F12 `good-live-value`: Tab to Increase, Enter twice.
- Workaround: none through the buttons' parameters. Leaving a button
  enabled (n06) trades this for no disabled state at the limit.
- Also in I13 (2026-12-24), on every platform: in `good-material` and
  `good-cupertino` a move button is disabled where the trail is first or
  last. For a trail that was not first, plain Tab goes "Move Mill path up",
  then "Move Mill path down"; at the end focus goes to "Move Mill path up",
  and the next Enter or Space moves the trail back. The same at the start,
  after Shift+Tab from "Move Lake loop down" to "Move Lake loop up". Only for
  the trail that was first, whose Move up was disabled and skipped, does
  focus at the end go to its radio button, where the next press moves
  nothing.
  Asserted by I13's widget, web, Android and iOS tests.
- The same in I07 (2026-12-24), `good-cupertino`: Tab to Larger and Space
  twice takes the size to Extra large, where Larger is disabled; focus goes
  to Smaller, and the next Space takes the size back to Large. In the probe
  the other end did the same: Space on Smaller, reached by Tab, at Small
  sent focus to the control before Smaller. Asserted by I07's widget, web,
  Android and iOS tests, each written to fail when focus stays.
- Upstream issue: not searched yet (D25).

## FL-634

**On iOS VoiceOver's cursor leaves an `IconButton` that is disabled while it is on it, for the screen's Back button.**

- Status: Observed, Flutter 3.47.5, iOS 27 simulator. Found in the F12
  probe (`docs/evidence/probes/f12/ios.txt`, fixtures n01, n03, n04; the
  control check in `ios_round2.txt`), and heard in F12's VoiceOver
  recording on iOS in `good-live-value` and `bad-silent-value`, whose
  test lets "Back Button" pass as the last thing said after the step, so
  it does not fail when the cursor stays.
- WCAG: 2.4.3 Focus Order; 4.1.2 Name, Role, Value (the control's state
  change should be read where the user is).
- What happens: with VoiceOver's cursor on Increase, a bare `IconButton`
  in a `Semantics(identifier:)`, a double tap steps the value to its
  maximum, where `onPressed: null` disables the button. VoiceOver then
  says "Back Button": its cursor is on the screen's Back. Moving back from
  there stays on Back. With a live region beside it (n04) the value is
  spoken first ("Tickets: 5"), then "Back Button".
- With a `TextButton` (probe n08) or a `CupertinoButton` (probe n02) in
  its place, the cursor stays on Increase (`ios_round2.txt`). The disabled
  `IconButton`'s and `TextButton`'s semantics nodes are both replaced by
  new ones (their ids changed, `flutter_test_round2.txt`), so that alone
  does not explain it; the `IconButton`, unlike the `TextButton`, is in a
  `Tooltip`. No cause is given.
- In F12's examples, each button in `TestId`'s `MergeSemantics`, whose
  node keeps its id when the button is disabled (a widget test run for
  this), the cursor went to Back in the two with a value text between
  the buttons, `good-live-value` (after its live region said "Tickets:
  5", on both recordings that reached it) and `bad-silent-value`, and
  stayed on Increase in the three with a field, `good-material` (every
  recording), `good-cupertino` and `bad-unnamed-buttons`
  (`docs/evidence/F12/voiceover-ios.md`, and the failed recordings
  `docs/evidence/probes/f12/voiceover-ios-round1-fail.md.txt` and
  `voiceover-ios-round2-fail.md.txt`). In the probe a field example (n01)
  went to Back too. So it is not the node's replacement alone, nor the
  `Tooltip` alone; no cause is given.
- Not the same on Android: TalkBack's focus stays on the disabled
  button (F12's TalkBack walk). On the web VoiceOver follows DOM focus,
  which FL-633 moves.
- Effect: a VoiceOver user who reaches a limit is moved to the top of the
  screen and must find their place again.
- Reproduce: F12 `good-live-value` or `bad-silent-value`, or the probe's n03
  (`probe.dart.txt`), with VoiceOver on: put the cursor on Increase,
  double tap until the maximum.
- Workaround: none through the button's parameters. Leaving it enabled at
  the limit (probe n06) keeps the cursor but reports no limit.
- Upstream issue: not searched yet (D25).

## FL-640

**No widget for choosing one value has the role of a select: a `DropdownButton` is a button whose name holds the value, a `DropdownMenu` a read-only text field, a `CupertinoPicker` an adjustable node with no role; `SemanticsRole.comboBox` cannot be used.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F13
  probe (`docs/evidence/probes/f13/`, fixtures p01 to p13) and asserted
  by every F13 layer: the widget test (no role on any control; a
  `DropdownButton`'s label "Payment type\nCard" and an empty value), the
  web spec (`role=button` with `aria-expanded`, no `combobox`, `listbox`
  or `option` anywhere in Chromium's tree), the Android test (a
  `DropdownButton` an `android.widget.Button` that cannot open a popup, a
  picker an `android.widget.SeekBar`) and the iOS test (a button with no
  value), and the TalkBack, VoiceOver on iOS and web
  VoiceOver walks. Each is written to fail when Flutter gives a role.
  Framework source read at the pin: `material/dropdown.dart`, where
  `DropdownButton` wraps itself in `Semantics(button: true, expanded:)`
  and shows the chosen item as its child, so the item's text becomes part
  of the button's label; `material/dropdown_menu.dart`, where the field is
  `Semantics(button: true, expanded:)` round a read-only `TextField`;
  `cupertino/picker.dart`, where `_RenderCupertinoPickerSemantics` gives
  the picker's node a value, an increased and a decreased value and the
  increase and decrease actions, and nothing else. `SemanticsRole` has
  `comboBox`, but no framework widget uses it, its debug check is
  unimplemented (`semantics.dart`, `_DebugSemanticsRoleChecks`), and the
  probe's p13, a `DropdownButtonFormField` in `Semantics(role:
  SemanticsRole.comboBox)`, throws "Missing checks for role
  SemanticsRole.comboBox" in a debug build; the web engine ignores the
  role (`semantics.dart`, a TODO for flutter/flutter#159741). The Android
  embedding would make it an `android.widget.Spinner`.
- WCAG: 4.1.2 Name, Role, Value. A `select` is a combobox (MDN, the APG
  select-only combobox example); the Android reference has a drop-down
  announced as one ("Drop down list", a `Spinner` or an exposed drop-down
  menu); SwiftUI's menu-style `Picker` is a pop-up button that VoiceOver
  reads with its label and its value.
- What happens: for `good-form-field` TalkBack says "collapsed. /
  Payment type Card / Button", VoiceOver on iOS "Payment type Card
  Button", and VoiceOver in Chromium "Payment type Card collapsed
  button"; the merged `CupertinoPicker` of `good-picker` is "Card, /
  Payment type / Slider" to TalkBack and "Payment type Card adjustable"
  to VoiceOver on iOS. On the web a `DropdownButton` is
  `role=button aria-expanded=false` named "Payment type Card"; a
  `CupertinoPicker` is a `flt-semantics` element with the label and an
  unnamed `<input type="range" role="slider">` ([FL-028](#fl-028)).
  Because the value is part of a `DropdownButton`'s name, the name changes
  with every choice, and nothing is said in the value.
- Effect: a screen reader user hears a button, not a list to choose from,
  and cannot tell the control's name from its value: "Payment type Card".
  With no label, as in `DropdownButton`'s own sample, the value is the
  whole name.
- Reproduce: F13 `good-form-field`, `good-picker`.
- Workaround: none through the widgets' parameters. A role given by hand
  with `Semantics(role: SemanticsRole.comboBox)` fails the framework's own
  debug check.
- Upstream issue: not searched yet (D25).

## FL-641

**The open list of a `DropdownButton` or a `DropdownMenu` does not say which item is chosen.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F13
  probe (p01 to p06, p10, p11) and asserted by the widget test (no
  selected, checked or toggled state and no value on any item, as Android
  and as iOS), the web spec (no `aria-selected`, `aria-checked` or
  `aria-current` on any item), the Android test (no item checked or
  selected) and the iOS test (no item selected), and heard in the
  TalkBack, VoiceOver on iOS and web VoiceOver walks. Framework source
  read: `material/dropdown.dart`, where each item of the menu is
  `Semantics(role: SemanticsRole.menuItem)` round an `InkWell` with
  `autofocus` on the chosen one, and no state; `material/dropdown_menu.dart`,
  where each entry is a `MenuItemButton`.
- WCAG: 4.1.2 Name, Role, Value. The APG Listbox pattern and the
  select-only combobox example mark the chosen option `aria-selected`; a
  `Spinner`'s list on Android is checked; SwiftUI's menu shows a
  checkmark that VoiceOver reads as selected.
- What happens: a `DropdownButton`'s menu is a route with `role=menu`
  ("Popup menu") and items `menuitem`; the chosen item gets keyboard focus
  when the menu opens, and that is all that tells it apart. A
  `DropdownMenu`'s entries are plain buttons. TalkBack reads the
  chosen item "Card / 1 of 3. In list. 3 items", VoiceOver on iOS "Card
  Button", and VoiceOver in Chromium "Card menu item (2 of 4) menu Popup
  menu" (its places are wrong, [FL-776](#fl-776)); none says selected or
  checked.
- Effect: a screen reader user who opens the list cannot tell which value
  is chosen without closing it again.
- Reproduce: F13 `good-form-field`, `bad-select-only-menu`.
- Workaround: none through the widgets' parameters. `DropdownMenuItem`
  and `DropdownMenuEntry` take a child or a label, not a state.
- Upstream issue: not searched yet (D25).

## FL-642

**On the web a `DropdownMenu` with `selectOnly` is a button with no name and no value, and the keyboard focus it takes is on no element.**

- Status: Confirmed, Flutter 3.47.5, web. Found in the F13 probe (p05,
  p06) and asserted by the web spec and the web VoiceOver walk
  (`bad-select-only-menu`). Framework source read:
  `material/dropdown_menu.dart`, where the `TextField` that carries the
  label and the value is in `ExcludeSemantics(excluding: isButton &&
  kIsWeb)`, and the trailing `IconButton` that takes keyboard focus is in
  `ExcludeSemantics`.
- WCAG: 4.1.2 Name, Role, Value; 2.4.7 Focus Visible is not failed (the
  field draws its focus), but the browser's focus is not where Flutter's
  is.
- What happens: the field is `role=button aria-expanded=false`, with no
  `aria-label`, no text and no `tabindex`; neither "Payment type" nor
  "Card" is on the page. Tab moves Flutter's focus to the trailing icon,
  which has no element, so the browser's focus stays on the control
  before it; Enter, the arrow keys and Escape still act on the field. Its
  open list is three `role=button` elements. Off the web the field has
  its label and its value (FL-640 for its role).
- Effect: VoiceOver reads an unnamed button, and a keyboard user's
  screen reader stays on the control before it while the keys act on
  this one.
- Reproduce: F13 `bad-select-only-menu` on the web.
- Workaround: none through the widget's parameters: `selectOnly: false`
  makes it an editable combo box (F15).
- Upstream issue: not searched yet (D25).

## FL-643

**A `DropdownMenu` moves a highlight through its list, not keyboard focus, and nothing says which entry is highlighted; its first keyboard stop is the trailing icon, which has no node.**

- Status: Confirmed, Flutter 3.47.5, all platforms, with the widget's
  default focus settings. Found in the F13 probe (p04 to p06, and p14)
  and asserted by the F13 widget test as Android and as iOS ("limitations
  FL-643", a `DropdownMenu` with `selectOnly` and its defaults: Tab from
  Before puts focus on the `IconButton`, which no node reports; Down
  moves the highlight while no node has focus). Framework
  source read: `material/dropdown_menu.dart`, which keeps the highlighted
  entry in `currentHighlight` and paints it, and puts the trailing
  `IconButton` in `ExcludeSemantics`.
- WCAG: 4.1.2 Name, Role, Value. The APG select-only combobox says which
  option is current with `aria-activedescendant`; nothing in Flutter's
  semantics does it.
- What happens: as above.
- Effect: a screen reader user hears nothing while the arrow keys move
  through the list.
- Reproduce: a `DropdownMenu` with `selectOnly: true` and its default
  `requestFocusOnTap` and `showTrailingIcon` (the F13 widget test's
  limitations group; probe p14).
- Workaround, off the web, through the widget's parameters:
  `requestFocusOnTap: true` and `showTrailingIcon: false` make the field
  the keyboard stop, a node reported focused, whose value is the
  highlighted entry while the list is open (probe p14, all four
  combinations; asserted on F13 `bad-select-only-menu` by the widget test
  and the Android test). On the web it does not help: the field has no
  element the browser can focus ([FL-642](#fl-642), probe p15).
- Upstream issue: not searched yet (D25).

## FL-644

**A `CupertinoPicker` takes no keyboard focus.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F13
  probe (p07 to p09, p12) and asserted by the widget test (Tab goes from
  Back to Pay; no focus action on the picker's node; in a popup, Down and
  Tab leave the value as it was while Escape closes it, as Android and as
  iOS), the Android and iOS tests, and the web spec. Framework source
  read: neither `cupertino/picker.dart` nor
  `widgets/list_wheel_scroll_view.dart` has a `Focus`, a shortcut or an
  action.
- WCAG: 2.1.1 Keyboard.
- What happens: on a page, Tab goes past the picker on every platform.
  In a popup with nothing else in it, on Android and iOS no key reaches
  the picker. On the web Flutter leaves Tab to the browser there, and the
  browser's Tab reaches the slider's range input, where the arrow keys
  step it and the engine passes each step on; a screen reader's cursor,
  which moves the browser's focus, reaches the input on a page too. Where
  that page is the primary scroll view, as by default in a phone's browser,
  Flutter takes the arrow keys first ([FL-890](#fl-890)).
  TalkBack's and VoiceOver's own gestures adjust the picker everywhere.
- Effect: a keyboard user cannot choose a value with an inline picker,
  and off the web cannot with a picker in a popup.
- Reproduce: F13 `good-picker`, `good-popup-picker`.
- Workaround: none through the widget's parameters.
- Upstream issue: not searched yet (D25).

## FL-645

**A letter key does nothing in a `DropdownButton`'s open menu: there is no type-ahead.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F13
  probe and asserted by the widget test as Android and as iOS and the web
  spec (`good-form-field`, `bad-no-label`: "v" and "t" leave focus on Card,
  and Down then moves to Transfer).
- WCAG: none failed. The APG Listbox pattern recommends type-ahead, and
  the select-only combobox example has it; a native `select` has it.
- What happens: as above. Home and End do nothing either
  ([FL-782](#fl-782)).
- Effect: small in a short list; a long one has to be walked item by item.
- Reproduce: F13 `good-form-field`.
- Workaround: none through the widget's parameters.
- Upstream issue: not searched yet (D25).

## FL-646

**A disabled `DropdownMenuItem` is not marked disabled: it is a menu item and a button with no disabled state.**

- Status: Observed, Flutter 3.47.5, in a widget test as Android and as
  iOS and in Chromium (the F13 probe's p10, `flutter_test.txt` and
  `web.txt`); not asserted by an F13 example.
- WCAG: 4.1.2 Name, Role, Value.
- What happens: the item `DropdownMenuItem(enabled: false)` has the
  menu item role and the button flag, no enabled state and no tap or
  focus action; on the web it is a `menuitem` with no `aria-disabled` and
  no `tabindex`. The arrow keys skip it.
- Effect: a screen reader user finds an item that does nothing when
  activated, with nothing to say why.
- Reproduce: the probe's p10.
- Workaround: none through the widget's parameters.
- Upstream issue: not searched yet (D25).

## FL-647

**On the web, with VoiceOver on, a `CupertinoPicker`'s range input does not keep DOM focus: given focus, or reached by Tab, it leaves focus on no element, where a native range input keeps it.**

- Status: Observed, Flutter 3.47.5, web, Chromium with VoiceOver on
  macOS 27.2.1. Asserted by F13's web VoiceOver walk
  (`docs/evidence/F13/voiceover-web.md`), which reads DOM focus after
  each row and judges it: `good-picker` after its range input is given
  focus, and `good-popup-picker` after Tab in the open popup, read
  "outside" (no element), while `plain-range`, a native
  `<input type=range>` in a group named "Payment type" walked the same
  way, reads "slider" both times. Without VoiceOver the same moves leave
  focus on Flutter's range input (`web_tests/f13_select_picker_listbox.spec.js`).
  Why focus leaves it was not found.
- WCAG: 2.1.1 Keyboard, where keys are to reach the slider.
- What happens: VoiceOver reads the slider ("Card slider Payment type
  group"), but by the time the page is read DOM focus is on no element.
- Effect: keys passed to the page do not reach the picker: in F13's
  first web recording, Up passed to the page in the open popup did not
  step it, in all three attempts
  (`docs/evidence/probes/f13/web-voiceover-first-recording-popup.md`).
  VoiceOver's own slider commands were not tried.
- Reproduce: F13 `good-picker` and `good-popup-picker`, web, with
  VoiceOver (`python3 tool/voiceover_web.py F13`), against its
  `plain-range` control.
- Workaround: none known.
- Upstream issue: not searched yet (D25).

## FL-650

**No widget or role makes a list from which several items can be chosen: there is no listbox, no option and no multiselectable state on the web, and Android's collection information never says several can be chosen.**

- Status: Confirmed, Flutter 3.47.5. Found in F14.
  - SDK source read: `SemanticsRole` (`dart:ui`) has `list` and
    `listItem`, and roles for menus, tabs, a table and a radio group, but
    no listbox, option, grid or grid cell; no semantics property or flag
    says that several children can be selected. The web engine gives the
    list roles `role="list"` and `role="listitem"`, writes `selected` as
    `aria-selected` only for the row and tab roles and as `aria-current`
    for every other role (`Selectable` in `semantics/checkable.dart`;
    FL-201), and a checkable node `aria-checked`. The Android engine sets
    `CollectionInfo` only on a scrolling node, from its child count, with
    the three-argument constructor, so its selection mode is always none
    (`configureCollection` in `BaseRoleConfigurator.java`); a list made
    with the role gets none at all (FL-311). The iOS engine reads no role
    (FL-310).
  - Measured in the F14 probe (`docs/evidence/probes/f14/`): fifteen
    fixtures of Flutter widgets that can each be chosen (`probe.dart.txt`).
    In Chromium's tree (`web.txt`) none is a listbox or an option, and
    nothing is multiselectable: `CheckboxListTile`, `FilterChip` and
    `CheckboxMenuButton` items are checkboxes; `ListTile(selected:)` items
    are buttons with `aria-current`; the list roles give a list of list
    items. The plain HTML controls in the same run are: `select multiple`
    a listbox, multiselectable, with options selected or not (n01); APG's
    listbox markup the same, with `aria-selected` (n03) or `aria-checked`
    (n04); a `fieldset` of checkboxes a group (n02). On Android
    (`android-tree.txt`) the list roles give an `android.widget.ListView`
    with no collection information (p13 to p15).
  - Asserted by F14's tests: the widget test that `SemanticsRole` has no
    listbox, option, grid or grid cell; the web tree spec that no element
    is a listbox, an option, a grid or multiselectable, and that the list
    is a list of three list items (`web_tests/f14_multi_selection_list.spec.js`);
    the Android tree test that the list has no collection information and
    its items no collection item information.
- What the user gets: a list of items that can each be chosen is heard as
  a list (on the web and Android) of checkboxes or buttons. What the
  sources ask for, a listbox that says it allows several choices, with
  options that are selected or not (APG Listbox, MDN `select multiple`),
  is not given; nothing but the list's visible label ("Toppings, choose
  any" in F14) says several can be chosen. On iOS the platform has no
  such role to give, and its source's pattern (a list of buttons, each
  selected or "Not selected") can be built (F14 `bad-selected-tiles`),
  but its list is a container of no kind (FL-310).
- WCAG: 4.1.2 Name, Role, Value and 1.3.1 Info and Relationships, on the
  web: the listbox's role and its multiple selection cannot be exposed. A
  group of checkboxes, which F14 builds, is the HTML alternative MDN and
  APG name for the same choice, and each checkbox's name, role and state
  are right.
- Workaround: none with the widgets' own parameters. A listbox would take
  hand-written roles and its own key handling, which this project does not
  build (framework widget first). The nearest is F14 `good-checkbox-list`:
  `CheckboxListTile`s in a list made with the list roles, named by its
  label.
- Not measured: whether TalkBack would say anything for a collection whose
  selection mode is multiple; no native Android list was compared.
- Upstream issue: not searched yet (D25).

## FL-651

**A `Semantics` value that goes from text to null replaces the node it is on: TalkBack and VoiceOver on iOS leave the control for the app bar's Back.**

- Status: Confirmed, Flutter 3.47.5, that the node is replaced; its effect
  Observed on Android 17 and the iOS 27 simulator. Found in F14. Cause not
  read in the source.
- What happens: a `ListTile(selected:)` wrapped in
  `Semantics(value: chosen ? null : 'Not selected')`, the iOS source's
  "Not Selected" value for an item that is not chosen. The tile's node is
  one node, with the value merged into it, before and after.
  - In a widget test the tile's semantics node has a new id after a tap
    that chooses it, where the value went from "Not selected" to null; with
    the empty string in place of null, or with no value at all, the id
    stays (asserted by F14's widget test, "a value that goes from text to
    null replaces the node").
  - TalkBack, with its focus on the item and the click action made, as a
    double tap does, went to the app bar's Back and said "Back / Button"
    (`docs/evidence/probes/f14/android-talkback.md`, p04 and p14, rows
    `click-banana`). With `selected` alone (p03) it stayed on the item and
    said "p03 Banana / selected".
  - VoiceOver on iOS, its cursor on the item and a double tap, said the
    item, then "Back Button" (`ios.txt`, p04 and p14). With `selected`
    alone (p03) it stayed.
- What the user gets: after choosing an item the screen reader is at the
  top of the screen, and the user has to find their place in the list
  again for every choice.
- WCAG: none claimed (the choice is made and exposed); the focus loss is a
  usability failure, close to 2.4.3 Focus Order.
- Workaround, with the same parameter: give the empty string, not null,
  for "no value". F14 `bad-selected-tiles` does, and F14's widget test
  asserts that every item keeps its node across a choice.
- Upstream issue: not searched yet (D25).

## FL-660

**No widget for a text field with suggestions has the role of a combo box: `Autocomplete`'s and an editable `DropdownMenu`'s field is a plain text field that says it opens nothing.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F15
  probe (`docs/evidence/probes/f15/`, fixtures `p01` to `p07`) and
  asserted by every F15 layer, each written to fail when Flutter gives
  the role: the widget test (the field's node is a text field with
  `SemanticsRole.none`); the Android test (an `EditText` with
  `canOpenPopup()` false and no role description); the iOS test (a text
  field); the web spec (an `<input>` with no `role`, `aria-haspopup`,
  `aria-autocomplete` or `aria-controls`, and no element with the role
  `combobox`, `listbox` or `option` on the page); the TalkBack, VoiceOver
  on iOS and web VoiceOver walks, where the field is read as a text field
  ("Edit box", "Text field", "edit text"). Engine source read:
  `SemanticsRole.comboBox` exists, but the framework's role check throws
  for it in a debug build, as F13 found for a select (FL-640, recorded in
  F13); `SemanticsProperties` has nothing that writes `aria-autocomplete`
  or `aria-controls`.
- WCAG: 4.1.2 Name, Role, Value. The APG Combobox pattern gives the
  field `role=combobox`; a native `<input list>` with a `<datalist>`, the
  probe's control, is a `combobox` with `autocomplete=list` and
  `hasPopup=listbox` in Chromium's tree; Android's `AutoCompleteTextView`
  and Compose's exposed drop-down menu say they open a list; on iOS
  UIKit's search suggestions are a list of their own under the search
  field.
- What happens: the field is a text field and nothing more. Its role
  says nothing to tell the user that typing offers suggestions; only the
  `DropdownMenu`'s field hints at a list, by its state ("collapsed" from
  TalkBack, the hint "Collapsed" from VoiceOver on iOS, FL-661).
- Effect: a screen reader user learns of the suggestions only by finding
  them, from the announcement that some were found where it is sent, or,
  for a `DropdownMenu` with TalkBack, from the suggestions read as the
  list opens (FL-663).
- Reproduce: F15's examples.
- Workaround: none through the widgets' parameters. This is part of why
  F15 is a limitation on every platform.
- Upstream issue: not searched yet (D25).

## FL-661

**`Autocomplete` says nothing about whether its list of suggestions is open: its field has no expanded state on any platform.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Framework source
  read: `widgets/autocomplete.dart`, where `RawAutocomplete` builds its
  options in an `OverlayPortal` and gives its field no `Semantics` of its
  own. Asserted by the widget test (no expanded state, closed or open),
  the Android test (`getExpandedState()` undefined, closed and open, on
  Android 16), the web spec (no `aria-expanded`), and heard in the
  TalkBack and VoiceOver walks, where nothing like "expanded" is said as
  the list opens. The control in the same tests: an editable
  `DropdownMenu`'s field has the state off the web (expanded false, then
  true: TalkBack "collapsed", then "fully expanded"; VoiceOver on iOS
  "Collapsed"), and not on the web (FL-665).
- WCAG: 4.1.2 Name, Role, Value (the APG pattern's `aria-expanded`).
- What happens: the list opens and closes under the field with nothing
  in the field's semantics changing.
- Effect: a screen reader user is not told the list opened, beyond the
  announcement that suggestions were found where it is sent (FL-663),
  nor that Escape closed it.
- Workaround: none in the widget's parameters. A `Semantics(expanded:)`
  round the field, driven by the options' count, would be state the
  widget does not report, kept in step by hand; not built (D25, the
  owner's rule on invented mechanisms).
- Upstream issue: not searched yet (D25).

## FL-662

**The suggestion the arrow keys reach is conveyed to no assistive technology: `Autocomplete` moves a highlight only the eye sees, and an editable `DropdownMenu` writes the entry's label into the field.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Framework source
  read: `widgets/autocomplete.dart`, where Down and Up change
  `AutocompleteHighlightedOption`, which the options view reads to paint
  the highlight; keyboard focus stays on the field and no semantics
  change. Asserted, each with a positive control in the same test (Enter
  then chooses London, the suggestion Down reached), by the widget test
  (focus stays on the field, no suggestion focused or selected, a second
  later too), the Android test (the same, from the device's tree), the
  iOS test (the field still holds "l") and the web spec (focus stays on
  the `<input>`, which has no `aria-activedescendant`; no suggestion has
  `aria-selected`). For `DropdownMenu`, F13 recorded the highlight
  (FL-643, recorded in F13); in F15 Down puts "London" into the field
  (every layer), which a screen reader reads as the field's new text,
  not as a suggestion reached.
- WCAG: 4.1.2 Name, Role, Value; 2.1.1 Keyboard where a user must know
  what Enter will choose. The APG pattern moves `aria-activedescendant`
  to the option reached, which is `aria-selected`; the probe's APG
  control did so in Chromium.
- What happens: with Autocomplete, a screen reader user who presses Down
  hears nothing, and Enter then chooses a suggestion they were not told
  of.
- Effect: the keyboard path through the list is usable by sight only.
- Workaround: none in the widgets' parameters.
- Upstream issue: not searched yet (D25).

## FL-663

**No widget says how many suggestions there are: `Autocomplete` announces only "Search results found" or "No results found", when its list goes from empty to not or back, and not on Android; `DropdownMenu` sends no announcement, and only TalkBack, as its list opens, says "fully expanded" and reads the suggestions.**

- Status: Confirmed, Flutter 3.47.5. Framework source read:
  `widgets/autocomplete.dart`, `RawAutocomplete._announceSemantics`,
  which sends `WidgetsLocalizations.searchResultsFound` or
  `noResultsFound` only when the options go from none to some or back,
  and only where `MediaQuery.supportsAnnounceOf` is true, which it is not
  on Android (FL-018). Asserted by the widget test (the announcements
  sent, with `supportsAnnounce` true and false) and the web spec (what
  Flutter writes to its live region), and heard on iOS: VoiceOver says
  "Search results found" as the list appears and "No results found" as
  it empties, and nothing as it narrows from three suggestions to one.
  On Android TalkBack says only the letters typed in `Autocomplete`
  ("l", "o", "x", "x deleted", F15's TalkBack walk). On the web,
  VoiceOver in Chromium read none of them in F15's walks: not after "l"
  was typed (it said nothing at all), nor after "x" emptied the list (it
  read the text, "lox", in the first recording and nothing in the
  second) or Backspace brought it back (it read "x"), in all three
  attempts of each example, though the web spec, without VoiceOver,
  finds them written to the live region. Observed; the cause was not
  looked for. No announcement is sent for a `DropdownMenu` on any
  platform (the widget test). What is heard of its list differs: on
  Android, as "l" opens it, TalkBack says "fully expanded. Editing.",
  the letter, "Edit box." and the three suggestions, "Lisbon",
  "London", "Lyon", with focus still in the field (its expanded state
  changing and the new nodes read, not an announcement); as the list
  narrows to one, empties and comes back it says only the letters. On
  iOS VoiceOver says only the letters; on the web, the same as for
  `Autocomplete` (F15's TalkBack and VoiceOver walks).
- WCAG: 4.1.3 Status Messages. The APG combobox examples announce the
  number of results ("3 results available.", the probe's control);
  UIKit's search suggestions and Android's `AutoCompleteTextView` say
  the list appeared.
- What happens: the count is never said, and no change after the list
  first opens is said (narrowing to one, emptying, coming back) except
  `Autocomplete`'s two announcements on iOS. That suggestions exist is
  not said at all for `Autocomplete` on Android, for a `DropdownMenu` on
  iOS, or for either in the web walk; for a `DropdownMenu` on Android
  TalkBack reads them once, as the list opens.
- Effect: a screen reader user does not learn how many suggestions
  there are, or, where nothing is said, that there are any, without
  moving through them; a `DropdownMenu`'s list that narrows or empties
  is silent everywhere.
- Workaround: none in the widgets' parameters. A count line in a live
  region, which the probe measured (fixture `p09`), is a status message
  the widget does not give, written by hand; not built.
- Upstream issue: not searched yet (D25).

## FL-664

**On the web, Enter in a text field moves the browser's focus off the field even when Flutter keeps its keyboard focus there: typing then goes nowhere, and a screen reader is left on no element.**

- Status: Observed, Flutter 3.47.5, in Chromium, in the F15 probe
  (`docs/evidence/probes/f15/`, fixtures `p02` and `p10`,
  `web.txt` and `web_enter.txt`), and asserted by F15's web spec for
  `good-autocomplete`. `p10` is an `Autocomplete` whose field is a
  `TextFormField` with `onEditingComplete: () {}`, the workaround of
  FL-461; `p02` the same field without it.
- WCAG: 2.4.3 Focus Order. A keyboard user, and a screen reader user,
  loses their place.
- What happens: after Enter, `document.activeElement` is `flutter-view`,
  the element that holds the whole app, in both fixtures. In `p10`
  Flutter's focus stays on the field (the probe prints the same focus
  node before and after Enter), so the next Tab goes on to the control
  after the field; in `p02` it goes to the screen's scope (FL-461), and
  Tab starts again from the top. In both, a letter typed after Enter
  reaches no field: the browser's focus is not on its `<input>`.
- Effect: `onEditingComplete`, the workaround of FL-461, keeps the
  user's place for Tab on the web but not for typing or for a screen
  reader: VoiceOver's cursor is on no element of the page after a choice.
- Workaround: none found in the SDK.
- Upstream issue: not searched yet (D25).

## FL-665

**On the web a text field never has an expanded state: a `DropdownMenu`'s field, open or closed, has no `aria-expanded`.**

- Status: Confirmed, Flutter 3.47.5. Engine source read:
  `lib/web_ui/lib/src/engine/semantics/text_field.dart`, where
  `SemanticTextField` is made with `SemanticRole.blank`, which, unlike
  the other roles (`withBasics`), adds no `Expandable` behaviour, the one
  that writes `aria-expanded` (`semantics/expandable.dart`). Observed in
  the F15 probe (fixtures `p04` to `p06`, `web.txt`) and asserted by
  F15's web spec and web VoiceOver walk for `good-dropdown-menu`: the
  framework gives the field `expanded` false and true (F15's widget
  test), and the field's `<input>` has no `aria-expanded` either way.
- WCAG: 4.1.2 Name, Role, Value.
- What happens: an editable `DropdownMenu` says whether its list is open
  on Android and iOS (where its field has the expanded state), and not
  on the web.
- Effect: a screen reader user on the web is not told that the list
  opened or closed.
- Workaround: none in the SDK.
- Upstream issue: not searched yet (D25).

## FL-666

**On the web, `MergeSemantics` round a `DropdownMenu` adds a keyboard stop on no element before its field, and a second stop on the field.**

- Status: Observed, Flutter 3.47.5, in Chromium, in the F15 probe
  (fixtures `p11`, an editable `DropdownMenu` with
  `requestFocusOnTap: true` and `showTrailingIcon: false`, and `p12`,
  the same in `MergeSemantics(Semantics(identifier:))` as this project's
  `TestId` builds it; `web_tab.txt`). Found when F15's web spec tabbed
  through `good-dropdown-menu` with `TestId` round it.
- WCAG: 2.4.3 Focus Order.
- What happens: in `p11`, Tab goes from the button before the menu to
  its field, then to the button after it. In `p12`, the first Tab after
  the button before it gives Flutter's focus to the field (the probe's
  focus line) while the browser's focus is on `flutter-view`; the second
  Tab puts the browser's focus on the field's `<input>`, with Flutter's
  focus where it was; the third leaves the browser's focus on the
  `<input>` again; only the fourth goes on.
- Effect: a keyboard user on the web presses Tab three times on one
  field, and the first stop is on nothing a screen reader can read.
- Workaround, in the SDK: no `MergeSemantics` round a `DropdownMenu`.
  F15 `good-dropdown-menu` puts its test identifier on a semantics
  container round the menu instead, as F13 does for its `DropdownMenu`.
- Upstream issue: not searched yet (D25).

## FL-667

**A `DropdownMenu` given a new list of entries when it rebuilds forgets the entry the arrow keys reached: Enter then chooses nothing.**

- Status: Confirmed, Flutter 3.47.5. Framework source read:
  `material/dropdown_menu.dart`, `didUpdateWidget`, where entries that
  are not the same list as before set the highlighted entry to null; with
  none highlighted, Enter in an open menu calls `onSelected(null)`
  (`_handleSubmitted`). Observed in the F15 probe (fixtures `p04` and
  `p05`, whose entries are built in `build` and whose screen rebuilds
  on each change of the field's text): in the widget test and in
  Chromium, "l" then Down then Enter called `onSelected` with null, the
  field showing London (`flutter_test.txt`, `web_enter.txt`), and on
  the Android emulator with `input keyevent` (`android-keys.txt`). F15
  `good-dropdown-menu`, whose entries are one list made once, chose
  London with the same keys (F15's widget test and web spec).
- WCAG: 2.1.1 Keyboard, where nothing else chooses.
- What happens: Down puts the next entry's label in the field; a rebuild
  of the widget that builds the menu, with its entries made again in
  `build` (as the `DropdownMenu` sample makes them), drops the
  highlight; Enter then closes the menu and reports no choice, while the
  field shows the label.
- Effect: a keyboard user's choice is shown and not made.
- Workaround, in the SDK: give `dropdownMenuEntries` the same list on
  every build (a constant or a field), as F15 `good-dropdown-menu` does.
- Upstream issue: not searched yet (D25).

## FL-668

**After a suggestion is chosen with a screen reader, the suggestion leaves the tree and the screen reader's focus goes to the app bar's Back, not to the field that now holds the choice.**

- Status: Observed, Flutter 3.47.5, Android and iOS. Found in the F15
  probe (`docs/evidence/probes/f15/`, fixtures `p02` to `p05`,
  `android-talkback.md` and `ios.txt`) and asserted by F15's TalkBack
  walk (the Android test checks that TalkBack's focus is on Back after
  the choice) and VoiceOver walk on iOS, for every example. The cause
  was not looked for beyond what is seen: the list closes as the choice
  is made, so the node the screen reader was on is removed, and the
  screen reader starts again from the top of the screen.
- WCAG: 2.4.3 Focus Order.
- What happens: TalkBack, after the click action on London, as a double
  tap makes, says "London replaced l. London" (the field's new text),
  then "Back", "Button"; VoiceOver on iOS, after a double tap on London,
  reads the field's new text ("ondon") and then "Back Button". Keyboard
  focus stays in the field (F15's Android test, where the field reports
  it), but the screen reader's focus does not.
- Effect: a screen reader user must find the field again from the top
  of the screen to check the choice or go on to the next field.
- Reproduce: any F15 example: type "l", move to London, double tap.
- Workaround: none through the widgets' parameters. F13 saw the same
  after a choice in a `DropdownButton`'s menu, a route, recorded there
  under FL-777.
- Upstream issue: not searched yet (D25).

## FL-669

**Off the web, `MergeSemantics` round a widget whose list is an overlay, such as `Autocomplete`, hides the list's nodes from TalkBack and VoiceOver.**

- Status: Confirmed, Flutter 3.47.5. Framework source read:
  `widgets/overlay.dart` (`OverlayPortal` wraps its child in
  `Semantics(traversalParentIdentifier:)` and marks the overlay's root
  with the same object as `traversalChildIdentifier`) and
  `semantics/semantics.dart` (`SemanticsNode._addToUpdate`: off the web
  the overlay's nodes are sent as children, in traversal order, of the
  node that carries the traversal parent identifier, and a node that
  merges its descendants lists none of them as children, so a node merged
  into it is never sent). F15's widget test "the test identifier
  round the field (FL-669)" shows the node merged under
  `MergeSemantics` and not under a semantics container. Observed on the
  Android emulator and the iOS simulator in F15's second device run, with
  this project's `TestId` round an `Autocomplete`
  (`docs/evidence/probes/f15/device-testid.txt`): its suggestions were in
  neither tree, while its own "Search results found" said the list was
  open; the same `Autocomplete` with no `MergeSemantics` round it had its
  suggestions in both (the probe's `p02`). Found in F15.
- WCAG: 4.1.2 Name, Role, Value; 1.3.1 Info and Relationships.
- What happens: `MergeSemantics` folds the field and the node the
  overlay hangs from into one node. On the web the tree is built from the
  hit-test order, which still holds the overlay's nodes, and the
  suggestions are there; on Android and iOS they are not sent under any
  node, so TalkBack and VoiceOver cannot reach them.
- Effect: a screen reader user hears that suggestions were found and
  cannot move to one.
- Reproduce: `MergeSemantics(child: Autocomplete<String>(...))`, type a
  letter that has suggestions, read the tree with TalkBack or
  VoiceOver.
- Workaround, in the SDK: no `MergeSemantics` round a widget that shows
  an overlay. F15 puts the test identifier on a semantics container
  round each field (`Semantics(container: true, explicitChildNodes:
  true, identifier:)`) instead of `TestId`.
- The same in C15 (2027-01-02) for a `SubmenuButton` in a `MenuBar`: with
  `TestId` round it, File had keyboard focus and was expanded on the Android
  emulator, and no item of its menu was in the tree for TalkBack. The web spec
  and the other widget tests passed all the same. A `MergeSemantics` with no
  `Semantics` between it and the `SubmenuButton` did no harm in the widget
  test: the merged node is then the one the overlay hangs from. C15 puts the
  identifier on the label, inside the button, and its widget test ("no menu
  hangs from a node that is merged away") now looks for it.
- Upstream issue: not searched yet (D25).

## FL-670

**Material's calendar is no grid: no grid, row or column header roles, and the weekday letters over its columns are out of the tree.**

- Status: Confirmed, Flutter 3.47.5: the F16 widget test "FL-670: the
  weekday headers are not in the tree, and no node is a grid", the F16 web
  test "FL-670: no grid, row or column header, and no weekday letter in
  the tree" (Chromium), and the F16 Android and iOS tree tests (no node or
  element labelled with a weekday letter). Seen first in the F16 probe
  (`docs/evidence/probes/f16/`, fixtures `p1`, `p2`, `p13`). Framework
  source read: `material/calendar_date_picker.dart`, where the weekday
  header is wrapped in `ExcludeSemantics` and each day is a
  `Semantics(button: true, selected:, excludeSemantics: true)` in a
  `GridView` with no table semantics. Found in F16.
- WCAG: 1.3.1 Info and Relationships; the APG's date picker, F16 R4.
- What happens: the calendar's days are buttons in a plain group, one
  after another, on every platform: on the web `role="button"` elements
  in a `group` with no name, on Android `Button` nodes, on iOS buttons.
  Nothing says which row or column a day is in, no screen reader table
  command moves by week, and the letters S, M, T, W, T, F, S over the
  columns are drawn but have no node. Each day's name carries what the
  grid would: "15, Friday, January 15, 2027", "12, Tuesday, January 12,
  2027, Today".
- Effect: a screen reader user hears each date in full, so nothing is
  lost about a day; but they move through the month one day at a time, as
  a list of 28 to 31 buttons, and cannot move by week or read a column.
- Workaround: none with the picker's parameters. A calendar with table
  semantics would be hand-built, a custom solution; F16 builds none.
- Upstream issue: not searched yet (D25).

## FL-671

**In Material's calendar only the arrow keys move between days: Home, End, Page Up, Page Down and Shift with Page Up or Page Down do nothing.**

- Status: Confirmed, Flutter 3.47.5: the F16 widget test "FL-671: Home,
  End, Page Up, Page Down and Shift with Page Up or Page Down move
  nothing; an arrow key then does", the F16 web test of the same keys
  (Chromium), the Android tree test
  `homeEndAndPageKeysMoveNothingInTheCalendar`, and the iOS tree test
  `testHomeEndAndPageKeysMoveNothingInTheCalendar`, where a stop is named
  by what Space chooses. Seen first in the F16 probe (`p2`, widget tests,
  `web_portrait.txt`, `ios.txt`). Framework source read:
  `material/calendar_date_picker.dart`, whose day grid maps only the four
  arrow keys to moves (`DirectionalFocusIntent`). In the widget test
  Page Up and Page Down were reported handled, by something else (not
  looked into), and focus did not move. Found in F16.
- WCAG: 2.1.1 Keyboard (no failure: every day can still be reached);
  the APG's date picker, F16 R6.
- What happens: in a month, the arrow keys move focus a day and a week,
  skip a day that cannot be chosen, and cross into the next or the
  previous month, which the month and year button then names ("Select
  year February 2027"). Space or Enter on a day chooses it. Home and End
  (to the start and end of the week), Page Up and Page Down (a month),
  and Shift with Page Up and Page Down (a year) leave focus where it is.
- Effect: a keyboard user moves a month at a time only with Tab to Next
  month and Enter, or by pressing Down four or five times, and a year at
  a time only through the year button; the date picker's usual keys do
  nothing, with no sign of it.
- Workaround: none with the picker's parameters. The picker's typed
  mode (its pencil button) lets a date be typed instead, which F16's good
  example keeps.
- Upstream issue: not searched yet (D25).

## FL-672

**The time picker's dial is out of the tree and takes no keys: its hour and minute take keyboard focus, but no key changes them.**

- Status: Confirmed, Flutter 3.47.5: the F16 widget test "FL-672: on the
  hour, the arrow keys, digits, Page Up and Page Down change nothing;
  Space on PM does", the same in the F16 web test (Chromium), the Android
  tree test `noKeyChangesTheTimeInTheDialOnlyPicker`, and the iOS tree
  test `testNoKeyChangesTheTimeInTheDialOnlyPicker`. Seen first in the
  F16 probe (`p4`, `p6`). Framework source read:
  `material/time_picker.dart`, where the dial's `GestureDetector` has
  `excludeFromSemantics: true`, and the hour and the minute above it are
  `InkWell`s that take focus and act on a tap, with
  `Semantics(value:, increasedValue:, decreasedValue:, onIncrease:,
  onDecrease:)` and no key binding. Found in F16.
- WCAG: 2.1.1 Keyboard, where the dial is the only way to set the time;
  F16 R8.
- What happens: Tab goes to the hour, the minute, AM and PM (in 12-hour
  time), the keyboard button, Cancel and OK. On the hour and the minute
  the arrow keys move focus between them, and no key, an arrow, a digit,
  Page Up or Page Down, changes the time. A screen reader can change them:
  each is adjustable ("Select hours 9", increase to 10), and TalkBack's
  and VoiceOver's adjust gestures move them. On the web each is an
  `<input type="range">` with no name (FL-028) and stand-in values
  (FL-125), whose `aria-valuetext` is "Select hours 9".
- Effect: with `TimePickerEntryMode.dialOnly`, which hides the keyboard
  button, a keyboard user cannot set the time at all (F16
  `bad-dial-only`).
- Workaround, in the SDK: leave the keyboard button, the default
  `TimePickerEntryMode.dial`, or start in `TimePickerEntryMode.input`:
  the time is then typed in Hour and Minute fields. F16 `good-time` does.
- Upstream issue: not searched yet (D25).

## FL-673

**`CupertinoDatePicker`'s and `CupertinoTimerPicker`'s wheels take no keyboard focus, and have no names.**

- Status: Confirmed, Flutter 3.47.5, for `CupertinoDatePicker` in date
  mode: the F16 widget test "FL-673: Tab goes from Back to Book, past the
  wheels, and no key turns them", the same in the F16 web test, the
  Android tree test `theKeyboardPassesTheWheels` and the iOS tree test
  `testTheKeyboardPassesTheWheels`; and their tests of the wheels' names.
  Observed for the time and date-and-time modes and for
  `CupertinoTimerPicker` in the F16 probe (`p8`, `p9`, `p10`). Framework
  source read: `cupertino/date_picker.dart` and `cupertino/picker.dart`,
  where each column is a `CupertinoPicker` whose `ListWheelScrollView`
  has no `Focus` and whose `Semantics` gives a value and increase and
  decrease actions, and no label. Found in F16.
- WCAG: 2.1.1 Keyboard; 4.1.2 Name, Role, Value; F16 R9.
- What happens: Tab goes from the control before the picker to the
  control after it, and no key turns a wheel. A screen reader adjusts
  each wheel, which is read by its value only: "January", "15", "2027"
  in date mode; "9 o'clock", "30 minutes", "AM" in time mode; "Fri Jan
  15" in date-and-time mode; and "1hour", "30min.", "0sec." in the timer
  picker, after a text node "hour min. sec.". On the web each wheel is an
  `<input type="range">` with no name and stand-in values (FL-028,
  FL-125).
- Effect: a keyboard user cannot choose a date or a time with a Cupertino
  picker; a screen reader user hears values with nothing saying which
  part of the date each is.
- Workaround: none with the pickers' parameters. A Material picker, or a
  text field, is reachable from the keyboard.
- Upstream issue: not searched yet (D25).

## FL-674

**On the web a date picker opened from the keyboard puts the browser's focus on its first button while Flutter's focus stays on the dialog: Enter and Space there do nothing until a Tab.**

- Status: Confirmed, Flutter 3.47.5, in Chromium: the F16 web test
  "FL-674: as it opens, DOM focus is on Switch to input and Enter and
  Space there do nothing; Enter on it after Tab switches". Seen first in
  the F16 probe (`web_portrait.txt`, `p2`: after Enter on the button, DOM
  focus on Switch to input and Flutter's focus on the dialog's scope; the
  first Tab left DOM focus where it was and gave Flutter's focus to the
  same button). Engine source read, as for FL-702:
  `lib/_engine/engine/semantics/route.dart`, where a route that no node
  asks focus for gives the browser's focus to its first focusable node;
  the framework is not told, so its focus stays on the route. Found in
  F16.
- WCAG: 2.4.3 Focus Order; 2.1.1 Keyboard (no failure: a Tab reaches the
  button).
- What happens: the date picker opens from the keyboard with the
  browser's focus on its pencil button, Switch to input, which a screen
  reader reads; Flutter draws no focus on it, and its keyboard focus is
  on the dialog itself. Keys go to Flutter's focus, so Enter and Space do
  nothing. The first Tab moves Flutter's focus onto Switch to input, where
  the browser's focus already is, and Enter then switches to typing. A
  click, and VoiceOver's activation, which clicks, act on the button.
- Effect: a keyboard user who presses Enter or Space on what the browser
  says has focus gets nothing; the first Tab seems to do nothing.
- Workaround: none with the picker's parameters.
- Upstream issue: not searched yet (D25).

## FL-675

**`showDateRangePicker`'s dialog has no name, its days are not buttons on Android and iOS, and Escape does not close it once focus is inside.**

- Status: Observed, Flutter 3.47.5, in the F16 probe
  (`docs/evidence/probes/f16/`, fixture `p12`): widget tests as Android
  and as iOS (`flutter_test.txt`, `range_test.dart.txt`) and Chromium
  (`web.txt`). Found in F16; not built as an example (F16's spec,
  section 5).
- WCAG: 4.1.2 Name, Role, Value; 2.1.2 No Keyboard Trap is not failed
  (Tab reaches Close, which closes it).
- What happens:
  - The dialog's node is focusable with the dialog role and no name, and
    the route has none, as FL-700 says of other dialogs; on the web
    `dialog ""`.
  - Each day is a node with the tap action, selected or not, and no
    button flag ("Start date 15, Friday, January 15, 2027", "End date 18,
    Monday, January 18, 2027"): no button on Android or iOS.
  - Escape right after it opens closes it. After one to four Tabs (Close,
    Save, the pencil button, the start date), Escape was not handled and
    the picker stayed open, in the widget test and in Chromium. A
    `Dialog.fullscreen` with focus on a button, the control, closed on
    Escape.
- Effect: a screen reader user is not told what opened, nor that a day is
  a control; a keyboard user who has moved into the picker must Tab to
  Close.
- Workaround: none with the picker's parameters.
- Upstream issue: not searched yet (D25).

## FL-676

**On the web the time picker gives the browser's focus to no element of it as it opens, nor while Flutter's focus is on its hour or minute: VoiceOver is not moved into it nor told its name.**

- Status: Confirmed, Flutter 3.47.5, in Chromium: the F16 web test
  "FL-676: as the time picker opens, and on the hour and the minute, the
  browser's focus is on no element of it", where the date picker opened
  the same way in the same launch puts it on Switch to input; and the F16
  web VoiceOver transcript (`docs/evidence/F16/voiceover-web.md`,
  `good-time-opened`), in two recordings on 2026-12-18. Engine source
  read: `lib/web_ui/lib/src/engine/semantics/route.dart`, whose default
  focus stops at the first node in traversal order whose role says it took
  focus, and `incrementable.dart`, whose role says so for its
  `<input type="range">`; the hour, a slider, is the first such node in the
  time picker. Why the input then does not have the browser's focus was
  not looked into. Found in F16.
- WCAG: 2.4.3 Focus Order; 4.1.2 Name, Role, Value (the dialog is named,
  but its name is not given as it opens).
- What happens: after Enter on the button, or a click, or VoiceOver's
  activation, `document.activeElement` is the `flutter-view`, not an
  element of the picker, from 0.8 to 2.8 seconds later. The first two
  Tabs give Flutter's focus to the two stops before AM (the hour and the
  minute, whose focus the F16 widget test finds on no semantics node), and
  the browser's focus stays on the `flutter-view`; the third Tab reaches
  AM, whose element then has it. VoiceOver, after its
  activation of the button, went to the barrier, "Dismiss" (once "Dismiss
  group"), and said nothing of the dialog, whose element is named "Select
  departure time" in Chromium's tree. TalkBack and VoiceOver on iOS are
  moved into the picker and read its name.
- Effect: on the web a screen reader user is not told the time picker
  opened, and is left on its barrier; a keyboard user's first two Tabs
  show focus on the hour and the minute while the browser reports focus on
  nothing.
- Workaround: none with the picker's parameters.
- Upstream issue: not searched yet (D25).

## FL-677

**`CupertinoDatePicker`'s `selectableDayPredicate` does nothing in date mode: a day it refuses can be chosen.**

- Status: Confirmed, Flutter 3.47.5: the F16 widget test "the 20th can be
  chosen on the wheel (FL-677), and Book refuses it" and the F16 Android
  tree test `theWheelReachesTheTwentiethAndBookRefusesIt`, where
  `bad-cupertino-wheel`'s picker is given `selectableDayPredicate`
  refusing January 20, 2027. Seen first in a widget test probe
  (`docs/evidence/probes/f16/cupertino_predicate_test.dart.txt`): in date
  mode a screen reader's increase on the 19th set the date to the 20th and
  called `onDateTimeChanged` with it. (In date-and-time mode the day
  column, "Tue Jan 19", had no increased value, and the probe stopped there;
  not looked into.) Framework source read: `cupertino/date_picker.dart`, where only
  `_CupertinoDatePickerDateTimeState` calls `_isSelectableDate`; the date
  mode's day column (`_CupertinoDatePickerDateState`) checks only the
  month's length and `minimumDate` and `maximumDate`. The parameter's
  documentation, "full control over which [DateTime] can be selected",
  names no mode. Found in F16.
- WCAG: none directly (3.3.4 Error Prevention where the date matters).
- What happens: the refused day is drawn and read like any other, can be
  turned to with a finger or a screen reader's adjust, and is reported to
  the app as chosen.
- Effect: the app must check the date itself; `bad-cupertino-wheel`'s Book
  does, and says "Booked: no. No ferry sails on Wednesday, January 20,
  2027."
- Workaround: check the date where it is used. In date-and-time mode the
  source applies the parameter; not measured here.
- Upstream issue: not searched yet (D25).

## FL-678

**Web VoiceOver's moves pass over the date picker's year button, which is in the tree.**

- Status: Observed, Flutter 3.47.5, VoiceOver on macOS in Chromium. Found
  in F16: in `showDatePicker`'s calendar, VO-Right from Switch to input
  reads the header group's end, then Previous month; VO-Left from Previous
  month reads the header group's end, then Switch to input. The year
  button ("Select year January 2027") is never read, in either direction,
  in two recordings.
- Controls: the year button is in the DOM between the header group and
  Previous month, a `role="button"` named by its text, a direct child of
  the dialog; VoiceOver reads it when its cursor is put on it
  ("Select year January 2027 button"); the plain Tab order reaches it
  (Switch to input, the year, Previous month); iOS VoiceOver reaches it by
  swipes. Probe: `docs/evidence/probes/f16/web_year_button.txt`.
- WCAG: 4.1.2 Name, Role, Value and 2.1.1 Keyboard for a VoiceOver user
  who moves with VoiceOver's keys: the control that changes the year is
  not found that way. Tab and the rotor's form controls are other ways.
- Cause: not established. The year button's node is created after the
  dialog's other nodes (a far higher node id), which may matter; not
  followed.
- Effect here: F16's web VoiceOver rows `good-date-moves` and
  `good-date-back` require the year to be passed over and fail once it is
  read; `good-date-year` is the positive control in the same launch.
- Workaround: none applied.
- Upstream issue: not searched yet (D25).

## FL-680

**A segmented control for one choice is a row of buttons that are selected, not radio buttons: `SegmentedButton`, `CupertinoSegmentedControl` and `CupertinoSlidingSegmentedControl` have no checked state, nothing says only one can be chosen, and on the web the state is `aria-current`.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F17 probe
  (`docs/evidence/probes/f17`, fixtures p01, p09, p12; `flutter_test.txt`,
  `android-tree.txt`, `web.txt`, `ios.txt`). Asserted by the F17 widget
  tests ("each segment is a named button, selected or not, in an
  exclusive group, with no checked state"),
  `web_tests/f17_segmented_control.spec.js`,
  `F17SegmentedControlTest.eachSegmentIsAButtonSelectedOrNot` and
  `F17SegmentedControlUITests.testEachSegmentHasItsRoleNameAndState`, and
  heard in the F17 transcripts. Source read:
  `material/segmented_button.dart` (each segment is
  `MergeSemantics(Semantics(selected:, inMutuallyExclusiveGroup:))` round a
  `TextButton`), `cupertino/segmented_control.dart` and
  `cupertino/sliding_segmented_control.dart` (each segment is
  `Semantics(button: true, inMutuallyExclusiveGroup: true, selected:)`
  inside a `RadioGroup`), and the engines: Android makes a `RadioButton`
  only of a node with a checked state in a mutually exclusive group; the
  web makes `role="radio"` only of a checkable node, and writes `selected`
  as `aria-current` on any role but row and tab (`Selectable`).
- What happens: the chosen segment is selected and the others are not, and
  the mutually exclusive flag, which the engines read only beside a
  checked state, changes nothing:
  - Android: each segment is an `android.widget.Button`, `selected` true on
    the chosen one, not checkable.
  - Web: `role="button"` with `aria-current="true"` or `"false"`. VoiceOver
    reads `aria-current="true"` as "current item" (FL-201), the wording
    for the current page of a set.
  - iOS: a button with the selected trait on the chosen one, as for a
    radio button ([FL-047](#fl-047)). VoiceOver reads "Day Button",
    "selected Week Button". A native `UISegmentedControl` in the same app
    reads "Day Button 1 of 3", "selected Week Button 2 of 3": UIKit gives
    the position, and Flutter has nothing that does (probe, `ios.txt`).
- What the user gets: a row of buttons, one of them selected. Nothing says
  that the row is one choice, that choosing one clears the other, or where
  a segment is in the row: no radio role (the APG radio group's), no
  position ("2 of 4"), and the same speech as a multi-choice
  `SegmentedButton`, whose segments are selected buttons too
  ([FL-201](#fl-201)). The radio group of a Cupertino control has no name
  ([FL-046](#fl-046)) and holds buttons, not radio buttons.
- A change is not announced on the web: with VoiceOver's cursor on a
  segment that is not chosen, VO-Space chose it and VoiceOver said nothing
  more, in every `SegmentedButton` and Cupertino example (the state is
  `aria-current`, which VoiceOver does not announce when it changes); for
  `ToggleButtons`' checkbox in the same run it said "checked" (F17
  `voiceover-web.md`, the `-change` rows). The user has to move away and
  back to hear "current item".
- No parameter changes it: `SegmentedButton`, `ButtonSegment` and the
  Cupertino controls have nothing for the segment's role or state. A
  `Semantics(checked:)` put inside each segment's label merges into the
  segment and makes it a radio button on Android and the web (probe,
  fixture p19), but that is a hand-built state beside the widget's own,
  not a documented use of the widget, and it was not built.
- `ToggleButtons`, the older Material row, sets `checked` on each segment,
  in no exclusive group: a checkbox, the role of a choice of several
  ([FL-200](#fl-200); F17 `bad-toggle-buttons`).
- Workaround: none. F17's good examples use the widgets as they are and
  record this as a limitation on every platform.
- Upstream issue: not searched yet (D25).

## FL-681

**A one-choice `SegmentedButton` has no radio group's keyboard: each segment is a Tab stop, and the arrow keys move focus without choosing on Android and iOS and do nothing on the web.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F17 probe
  (fixtures p01, p17, p20). Asserted by the F17 widget tests ("Tab stops
  on each segment, and the arrow keys move without choosing", as Android
  and as iOS), `web_tests/f17_segmented_control.spec.js`,
  `F17SegmentedControlTest.segmentedButtonTabStopsAndArrowKeys` and
  `F17SegmentedControlUITests.testSegmentedButtonArrowKeysMoveWithoutChoosing`.
  Source read: `material/segmented_button.dart` builds each segment as a
  `TextButton`, with no `RadioGroup`, focus traversal group or shortcuts
  of its own.
- What happens: every enabled segment is a Tab stop. On Android and iOS
  the app's default shortcuts map the arrow keys to
  `DirectionalFocusIntent`, so they move focus from segment to segment,
  stopping at the ends, and choose nothing; on the web the default
  shortcuts map them to scrolling, and focus stays where it is (as in a
  toolbar, [FL-791](#fl-791)). Space and Enter choose the segment with
  focus.
- What the APG radio group asks: one Tab stop, on the checked option, and
  the arrow keys move the choice and go round at the ends. The Cupertino
  segmented controls do exactly this, through the `RadioGroup` they build
  on (F17 `good-cupertino`); `SegmentedButton` does it for neither single
  nor multiple choice, and for multiple choice (toggle buttons) a Tab stop
  per segment is what is asked.
- No parameter changes it. A `Shortcuts` and a roving focus written round
  the control would be a hand-built keyboard (framework widget first); not
  built.
- The same in C07 (2026-12-24) for the tabs of a `TabBar` and the
  destinations of a `NavigationBar` ([FL-852](#fl-852)).
- Upstream issue: not searched yet (D25).

## FL-682

**A segment in `disabledChildren` of a Cupertino segmented control is not reported disabled: it has no enabled state, keeps its tap action, and is announced as an ordinary segment.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F17 probe
  (fixtures p11, p13). Asserted by the F17 widget tests ("Year is not
  reported as disabled, and its tap does nothing"),
  `web_tests/f17_segmented_control.spec.js`,
  `F17SegmentedControlTest.aDisabledSegment` and
  `F17SegmentedControlUITests.testADisabledSegment`. Source read: both
  controls' segment `Semantics(button: true, inMutuallyExclusiveGroup:
  true, selected:)` has no `enabled:`; a segment in `disabledChildren` is
  only kept from focus (`canRequestFocus: false`) and its tap is ignored.
- What happens: the segment is drawn dimmed, takes no focus, and a tap on
  it does nothing, but nothing exposes that:
  - Android: the `Button` is `enabled`, `clickable` and `focusable`.
  - Web: `role="button"` with no `aria-disabled`, and no tabindex.
  - iOS: XCUITest reports it enabled, and VoiceOver reads "Month Button",
    as the other segments; a `SegmentedButton`'s disabled segment is
    "Month dimmed Button", and a native `UISegmentedControl`'s "Month
    dimmed Button 3 of 3" (probe, `ios.txt`).
  - The semantics node has no enabled state at all, and keeps the tap
    action, which does nothing.
- What the user gets: a screen reader user hears a segment like the others,
  activates it, and nothing happens, with nothing said why (4.1.2: the
  state is not exposed). A `SegmentedButton` segment with
  `ButtonSegment(enabled: false)` is reported disabled on every platform.
- No parameter changes it; F17 `good-cupertino` keeps a disabled segment to
  show it, and the limitation is recorded on every platform.
- Upstream issue: not searched yet (D25).

## FL-690

**Flutter has no rating widget: a star rating that can be set is built from a `Slider` or a radio group, neither of which draws stars.**

- Status: Confirmed (source read), Flutter 3.47.5, all platforms. Found in
  the F18 probe (`docs/evidence/probes/f18/`): no class in
  `packages/flutter/lib/src` is a rating control, in the Material,
  Cupertino or widgets library.
- WCAG: 4.1.2 Name, Role, Value.
- What happens: Android's source technique (Android View: RatingBar
  Controls) says to use the platform's `RatingBar`, a seek bar drawn as
  stars, with `numStars`, `stepSize` and `rating`, which TalkBack reads as
  a rating with its value. Flutter has nothing like it. A row of star
  icons is what many apps draw, and Flutter's buttons give it no value or
  state that says which star is the rating (F18 probe, fixture r07).
- Effect: a rating built the way it looks, from stars, has no rating
  semantics unless it is written by hand, which is a custom solution.
- Workaround, in the SDK: two framework widgets carry a rating with their
  own semantics. A Material `Slider` from 0 to the number of stars with
  `divisions` and `semanticFormatterCallback` ("3 of 5 stars"), merged
  with its text (F18 `good-slider`): Android and iOS read its name, role
  and value; on the web its name is lost ([FL-028](#fl-028)). A
  `RadioGroup` of `RadioListTile`s, one per number of stars, as the APG's
  rating radio group (F18 `good-radio`): its group name, roles and checked
  state reach all three platforms, with the radio caveats of
  [FL-045](#fl-045) and [FL-047](#fl-047). Neither draws stars; the visible
  value is text.
- Not tried, and not a workaround here: drawing stars with hand-written
  `Semantics` (S14 `good-rating` measured a rating that is only shown).
- Upstream issue: not searched yet (D25).

## FL-691

**A `CupertinoSlider` has no parameter to word its value: by itself it is always a percentage of its range, "60%" for 3 of 5 stars.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the F18 probe
  (`docs/evidence/probes/f18/`, fixture r03): the semantics value is "60%"
  for 3 on a range of 0 to 5 in the widget test, and `aria-valuetext` is
  "60%" on the web. Framework source read: `cupertino/slider.dart`, whose
  render object sets `config.value` to the percentage, with no parameter
  to change it; `Slider` has `semanticFormatterCallback` for this.
- WCAG: 4.1.2 Name, Role, Value.
- What happens: whatever the slider's range and divisions, its value is
  read as a percentage of the range. A rating, a count, or any value that
  is not a proportion is announced in the wrong unit.
- Effect: a screen reader user hears "60%" where the screen shows
  "3 of 5 stars".
- `Slider.adaptive` too: on iOS and macOS it is a `CupertinoSlider`, and
  `semanticFormatterCallback` is "Ignored if this slider is created with
  Slider.adaptive" (its documentation, `material/slider.dart`).
- Workaround (I07 `good-cupertino`, 2026-12-24; this entry first said there
  was none): `Semantics(value:, increasedValue:, decreasedValue:)` round the
  slider, inside the `MergeSemantics` that joins it to its text. In a merge
  the parent's words are read in place of the slider's percentages, and the
  slider keeps its own role and its own increase and decrease actions.
  The documentation of `increasedValue` and `decreasedValue` asks for
  `onIncrease` and `onDecrease` with them: here they are the slider's own,
  on the same node after the merge.
  Measured on every platform with the same slider without the words as the
  control (`docs/evidence/probes/i07/`, p01 and p02): TalkBack "Medium" and
  "Large" where the control said "33%" and "67%"; VoiceOver
  on iOS "Text size Medium adjustable" and "Large" where it said "33%" and
  "67%"; on the web
  `aria-valuetext` "Medium" and "Large". All three
  values are needed: with `value:` alone TalkBack says the percentages after
  each step (I07 `bad-next-value`, [FL-038](#fl-038)).
- F18 has no Cupertino example. This entry was one of its two reasons; the
  other, no keyboard focus ([FL-120](#fl-120)), still holds, and needs step
  buttons, as in I07.
- Upstream issue: not searched yet (D25).

## FL-692

**On Android a Material `Slider` with keyboard focus is not reported as focused: the control focused before it, Back, still is.**

- Status: Observed, Flutter 3.47.5, Android 17 emulator (TalkBack off).
  Found in F18 (`F18RatingControlTest`,
  `tabReachesEachSliderAndTheArrowKeysMoveItAStar`).
- WCAG: 2.4.7 Focus Visible (for an accessibility service that follows
  keyboard focus), 4.1.2 Name, Role, Value.
- What happens: keys sent with `input keyevent`. The first Tab puts
  keyboard focus on the app bar's Back button, which reports `isFocused`.
  The second Tab puts it on the slider: the Right arrow then moves the
  slider a star, which the count of changes shows, in each of F18's four
  sliders. But the slider's node (`android.widget.SeekBar`) does not
  report `isFocused`, and Back still does: after every one of seven more
  Tabs, Back was the one node that reported focus (first run, 2026-12-19).
  In the same suite a `RadioListTile` in a `RadioGroup` reports its focus
  (`tabReachesTheCheckedRadioButtonAndTheArrowKeysMoveTheRating`), so the
  gap is the slider's. In the widget tests the slider's semantics node
  has `isFocused` true with the same keys
  (`test/techniques/f18_rating_control_test.dart`).
- Effect: an accessibility service or a test that follows keyboard focus
  through the accessibility tree is told focus is on Back while the keys
  move the slider. The keys themselves work.
- Workaround: none in the SDK found. The test shows Tab's reach by the
  key path (Right after n Tabs changes the rating), as XCUITest must on
  iOS.
- Not looked into: whether TalkBack's own keyboard navigation is affected,
  and other focusable widgets on Android.
- The same in I07 (2026-12-24): with `good-material`'s slider focused and
  moved by the arrow keys, Back is the node that reports focus
  (`I07AdjustableTest`,
  `goodMaterial_tabReachesTheSliderAndEachArrowKeyIsOneSize`).
- Upstream issue: not searched yet (D25).

<!-- FL-700 to FL-799: Wave 7, dialogs and overlays. Entries in this range go below, in id order. -->

## FL-700

**On the web a Material dialog has no accessible name: the name `AlertDialog` and `SimpleDialog` give their route, `semanticLabel` included, is on a node inside the dialog's, and a `Dialog` has none.**

- Status: Confirmed for `Dialog`, Flutter 3.47.5: the C08 widget test
  "FL-700: AlertDialog names its route on a node inside the dialog's, and
  Dialog names none", and the C08 web tests of
  `bad-unnamed` (Chromium's tree has a `dialog` with an empty name and no
  description) and of `good-material` (named only once
  `Semantics(namesRoute: true, label:)` is on the dialog's own node).
  Observed for `AlertDialog` and `SimpleDialog`, in the C08 probe
  (`docs/evidence/probes/c08/`, `web.txt`, fixtures `d1`, `d2`, `d5`,
  `d6`, `d16`, `d18`, `d19`, `d22`), in Chromium with `navigator.platform`
  as a Mac and as Linux. Engine source read:
  `lib/_engine/engine/semantics/route.dart` in the web SDK, where a node
  with the dialog or alert dialog role sets `aria-label` from its own
  label only when it names a route itself; a node inside it that names
  the route without scoping one is pointed to with `aria-describedby`,
  not `aria-labelledby`; and a node inside it that both scopes and names
  a route, as `AlertDialog`'s and `SimpleDialog`'s does, is a route of
  its own, an element with no role, which takes the label. Found in C08.
- WCAG: 4.1.2 Name, Role, Value.
- What happens:
  - `Dialog` gives its node the dialog role (`semanticsRole`) and nothing
    names it: the element is `role="dialog"` with `aria-modal="true"` and
    no name, whatever its content (`d3`, `d4`, `d14`, `d17`).
  - `AlertDialog` and `SimpleDialog` put their name on a node of their own
    inside the dialog's, which names the route: "Alert" or "Dialog" on
    Android, Fuchsia, Linux and Windows, `semanticLabel` when it is given,
    nothing on iOS and macOS (the widget test as each). On the web that
    node is not the dialog's: Chromium had `alertdialog ""` or
    `dialog ""` for every one, with the title, where there was one, as
    the description (`d1`, `d2`, `d6`, `d16`, `d18`), and no description
    when `semanticLabel` was given (`d5`, `d19`, `d22`).
  - `CupertinoAlertDialog` is named "Alert" on every platform (`d11`,
    `d12`, `d15`): a name, but not its title.
  - On Android and iOS the route's name is what the screen reader gets
    (Android's pane title; see C08's spec, section 7, for what TalkBack
    and VoiceOver said).
- Added in C09 (2026-12-09): the same with `AlertDialog` in an alert that
  asks before deleting, at every layer. C09 `bad-unnamed`, `AlertDialog`
  with its defaults, is asserted at each, written to fail when Flutter
  names it by its title: in the widget test its node has the alert dialog
  role and no name, and the route is named "Alert" as Android and by
  nothing as iOS; in Chromium, `alertdialog ""` with the title as its
  description as a Mac and nothing as Linux; on the Android emulator the
  pane title is "Alert", and TalkBack opens on "Alert", then the title
  and "Heading" (`docs/evidence/C09/talkback-android.md`, where
  `bad-cupertino` reads the same). `CupertinoActionSheet`, which I03
  uses for a confirmation, is named "Alert" too, by its own `Semantics`,
  with the dialog role, not the alert dialog role (C09 probe,
  `docs/evidence/probes/c09/`, `a10`).
- Added in C09 (2026-12-09): named by its title with `semanticLabel`,
  `AlertDialog` keeps the name on its own node inside the alert on the
  web, with or without the workaround below, and VoiceOver on macOS reads
  that node as a group as well. With `semanticLabel` alone the alert
  element itself has no accessible name; the workaround below names it
  (`web_tree.txt`, form 1): [FL-721](#fl-721).
- Effect: a screen reader on the web says "dialog" when one opens and not
  which; the user has to read on to find out.
- Workaround, in the SDK: `Semantics(namesRoute: true, label: title)`
  straight round the `Dialog`, in the same `Semantics` as anything else
  given to the dialog (a second `Semantics` between them splits the name
  from the role; C08's spec, section 7). C08 `good-material` does; Chromium
  then has `dialog "Share Ridge loop"`, and so did `AlertDialog` and
  `SimpleDialog` wrapped the same way (`d21`, `d23`, `d24`). Its cost on
  iOS: a node with a label is an element there, so the dialog's node is
  one, and VoiceOver reads the title twice, as the dialog's element when
  the dialog opens ("Share Ridge loop") and as the heading one move later
  ("Share Ridge loop, Heading"); the same in the probe (`d20`, `d21`,
  `d23`, `d24`, `ios.txt`). Giving the title `namesRoute` instead names
  the route on Android and iOS, and VoiceOver reads the title once, but
  on the web the title becomes the dialog's description, not its name
  (`d25`).
- How to read this entry: `Dialog` has no parameter for a name, and
  `semanticLabel` is documented as the label "used by accessibility
  frameworks to announce screen transitions", which it is on Android; it
  is the web that does not use it for the dialog's name.
- Also in F16 (Flutter 3.47.5): `showDatePicker`, `showTimePicker` and
  `showDateRangePicker` name no route with their defaults; `helpText` is
  the title drawn, not a name. The pickers' documented `builder` takes the
  same fill, `Semantics(namesRoute: true, label:)` round the dialog: the
  F16 widget, web and Android tests (the pane title "Select departure
  date") and the transcripts. The range picker is not filled
  ([FL-675](#fl-675)).
- Upstream issue: not searched yet (D25).

## FL-701

**A `Dialog`'s text, unless each piece is in a node of its own, is merged into the dialog's node; on the web that text is then lost.**

- Status: Confirmed for the merge, Flutter 3.47.5: the C08 widget test
  "FL-701: a Dialog's plain text is merged into its node". Observed for
  the rest, in the C08 probe (`docs/evidence/probes/c08/`, fixtures `d3`,
  `d7`, `d8`): in the widget test as Android and as iOS
  (`flutter_test.txt`), in Chromium (`web.txt`), where the text was in no
  element, and on the iOS simulator (`ios.txt`), where it was one
  element. Framework source
  read: `Dialog` gives its `Semantics(role: dialog)` no `container`, and
  plain `Text` adds its label to the nearest node that keeps its own.
  Found in C08.
- WCAG: 1.3.1 Info and Relationships; 4.1.2 Name, Role, Value.
- What happens: in a `Dialog` whose title and message are plain `Text`,
  the dialog's own node gets the label "Title Message" and no node holds
  either (`d3`). On iOS that is one element, read as one. On the web the
  dialog element takes no label from its own node unless it names a route
  (FL-700), so the title and message are in no element and Chromium's
  tree has neither (`d3`). With `namesRoute` on the title alone, the
  whole text becomes the dialog's name, `dialog "Title Message"` (`d7`);
  with a name given round the dialog, the name and the text are one
  label, and the text is again in no element of its own (`d8`).
  `AlertDialog` and `SimpleDialog` keep their title and content in nodes
  of their own.
- Effect: on the web the dialog's text cannot be read at all, by a screen
  reader or by moving through the page; elsewhere it cannot be read piece
  by piece, and the title is no heading.
- Workaround, in the SDK: `Semantics(container: true)` round each piece of
  text, and `headingLevel` on the title's, as C08 `good-material` does.
- Upstream issue: not searched yet (D25).

## FL-702

**On the web, a dialog's title inside a scroll view is not given focus when the dialog opens: DOM focus is on no element of the dialog.**

- Status: Observed, Flutter 3.47.5, in Chromium, in the C08 build
  (`docs/evidence/probes/c08/web_default_focus.txt`, with the spec that
  measured it): the same dialog with its title and message both in a
  `SingleChildScrollView` left DOM focus on `flutter-view` after Enter on
  the button that opened it; with the title outside the scroll view, as
  `AlertDialog` lays it out, DOM focus went to the title. Engine source
  read: `lib/_engine/engine/semantics/route.dart`, where a route that no
  node asks focus for gives it to the first node in traversal order that
  can take it as a route's default (a heading, or text); a scroll view's
  node does not, and the nodes inside it are not looked at. Found in C08.
- WCAG: 2.4.3 Focus Order.
- What happens: the dialog opens, Flutter's keyboard focus is in it, and
  Tab reaches its buttons; but the browser's focus, which a screen reader
  follows, is not in the dialog until then.
- Effect: a screen reader on the web does not move into the dialog when
  it opens: it says what it says for the page, and the user has to find
  the dialog.
- Workaround, in the SDK: keep the title outside the scroll view and
  scroll only the content, as `AlertDialog` does; C08 `good-material`
  does.
- Upstream issue: not searched yet (D25).

## FL-703

**`showGeneralDialog` has no `traversalEdgeBehavior`: on the web Tab leaves its dialog for the browser.**

- Status: Observed, Flutter 3.47.5, in the C08 probe
  (`docs/evidence/probes/c08/`, `web.txt`, fixture `d9`), in Chromium with
  `navigator.platform` as a Mac and as Linux: Tab went Cancel, OK, the
  page's body, `flutter-view`, Cancel, OK. `RawDialogRoute` with
  `traversalEdgeBehavior: TraversalEdgeBehavior.closedLoop` (`d10`), the
  route `showGeneralDialog` builds, kept Tab in its two buttons. Framework
  source read: `showGeneralDialog` builds a `RawDialogRoute` and passes no
  `traversalEdgeBehavior`, so the route takes the `Navigator`'s, which on
  the web is `parentScope`; `showDialog` passes `closedLoop`. Found in C08,
  as I03 measured for the other routes that are not `showDialog`.
- WCAG: 2.4.3 Focus Order.
- What happens: past the last control of a dialog shown with
  `showGeneralDialog`, Tab goes to the browser's own controls and back
  into the dialog. On Android and iOS it went round the dialog's controls
  (the widget test as each, and the iOS simulator, `ios.txt`).
- Added in C09 (2026-12-09): `showCupertinoModalPopup` passes no
  `traversalEdgeBehavior` either. In the C09 probe
  (`docs/evidence/probes/c09/`, `web.txt`, fixture `a10`, a
  `CupertinoActionSheet` with Delete and Cancel) Tab went Delete, Cancel,
  the page's body, `flutter-view`, and round again, in Chromium as a Mac
  and as Linux; after Enter on the button that opened it, DOM focus was on
  `flutter-view`, on no element of the sheet. Framework source read:
  `showCupertinoModalPopup` builds a `CupertinoModalPopupRoute` and passes
  none. Workaround, in the SDK: none for the function; I03's
  `good-cupertino` keeps the sheet for a confirmation on Android and iOS.
- Effect: on the web a keyboard user leaves a modal dialog for the
  browser, which a modal dialog should not let happen (APG: Dialog
  (Modal)).
- Workaround, in the SDK: show it with `Navigator.push` and a
  `RawDialogRoute` that sets `traversalEdgeBehavior`, or with
  `showDialog`, which does.
- Measured again in C10 (2026-12-09), for `showModalBottomSheet` and
  `showCupertinoModalPopup`, Confirmed by C10's web tests ("focus goes to
  the title, Tab and Shift+Tab go round the sheet's buttons", in
  `good-material`, `good-cupertino` and `bad-not-dismissible`; and the
  `bad-unnamed` focus test): neither function, nor
  `ModalBottomSheetRoute` or `CupertinoModalPopupRoute`, has a
  `traversalEdgeBehavior` parameter (framework source read), and in
  Chromium Tab went By distance, By length, the page's body,
  `flutter-view`, By distance; Shift+Tab went By length, By distance, the
  body, By length. The screen behind the sheet was never reached: it is
  out of the page while the sheet is open. The same in the C10 probe for
  every modal sheet (`s1` to `s10`, `s12` to `s16`,
  `docs/evidence/probes/c10/web.txt`). A control, a plain HTML `dialog`
  opened with `showModal()` in the same Chromium, also let Tab out to the
  browser between rounds (OK, the body, Cancel), with no stop on an
  element of the page like `flutter-view` (`web.txt`, "CONTROL"): leaving
  for the browser is what Chromium does for a native modal dialog too;
  the extra stop on `flutter-view`, an element with no role and no name,
  is Flutter's. On Android and iOS Tab went round the sheet's two buttons
  (C10's tests on both). No workaround in the SDK for the two sheet
  functions: the routes they build take no `traversalEdgeBehavior`, and
  the `Navigator`'s `routeTraversalEdgeBehavior` is set by `WidgetsApp`
  for every route of the app.
- Upstream issue: not searched yet (D25).

## FL-720

**On the web an alert dialog cannot have both a name and a description: the message is its description only while the alert does not name itself.**

- Status: Confirmed, Flutter 3.47.5: the C09 web tests of
  `bad-dialog-role` (Chromium's tree has `dialog "Delete 3 photos?"` with
  an empty description, written to fail when the message becomes the
  description), of `good-material` and `bad-focus-on-delete`
  (`alertdialog ""` with an empty description; FL-721), and of `bad-unnamed`
  (with `navigator.platform` as a Mac, `alertdialog ""` with the title as
  its description). The C09 widget test "FL-720: the naming node keeps a
  hint, and a message can name the route too" shows the two ways tried are
  in the semantics tree. Observed in the C09 probe
  (`docs/evidence/probes/c09/`, `web.txt`, fixtures `a1` to `a7`, `a13`,
  `a14`), in Chromium with `navigator.platform` as a Mac and as Linux.
  Engine source read: `lib/_engine/engine/semantics/route.dart` in the web
  SDK, where the dialog or alert dialog element sets `aria-label` from its
  own node when that node names a route, and otherwise looks for a node
  inside it that names the route without scoping one, and points
  `aria-describedby` at it; the second is not done when the first is.
  Hints are not used by the route roles. Found in C09.
- WCAG: none as written. 4.1.2 Name, Role, Value asks for a name and a
  role, which the alert has; a description is what the ARIA pattern asks
  for (APG: Alert and Message Dialogs, "aria-describedby"; MDN: an alert
  dialog "must have an accessible description").
- What happens:
  - Named by its title, the alert has no description: with
    `Semantics(namesRoute: true, label: title)` round `AlertDialog`
    (`a2` to `a4`, `a12`, `a14`), and with only `semanticLabel` (`a13`,
    which has no name either, FL-700), Chromium had no description.
  - Given to the message, `namesRoute` (`a5`) and a `hint` on the node
    that names the alert (`a7`) gave no description either: the first is
    a second name for the route, which the alert's own name wins over;
    the hint is not used.
  - With nothing naming the alert, the first node inside it that names
    the route becomes the description: the title, as a Mac, in
    `AlertDialog`'s defaults (`a1`); the message, when it is the one that
    names the route (`a6`). The alert then has no name.
  - On Android and iOS there is no description to give: the route's name
    is what TalkBack reads as the alert opens (the pane title), and each
    platform reads the message as text in the alert (C09's spec, section
    7).
- Effect: a screen reader on the web can be told which alert opened
  ("Delete 3 photos?") and the control focus went to, but not the
  message, which says what will happen; the user has to read on to find
  it. Either the name or the message is lost on opening, never neither.
- Workaround: none in the SDK. Naming the alert by its title and its
  message together (`label: '$title $message'`) would put the message in
  the name, which is not what a name is for, and VoiceOver reads the
  title twice (FL-700). The owner decided on 2026-12-09 that the message
  is not announced as the description but can be reached in the alert, a
  text of its own between the title and Cancel, which a screen reader
  reaches by moving through it; and then ("1 a") that C09 `good-material`
  is `AlertDialog` with its own `semanticLabel`, the title, which names a
  node inside the alert on the web, not the alert ([FL-721](#fl-721)).
  C09's web status is a limitation under this entry, FL-721 and FL-484.
- Upstream issue: not searched yet (D25).

## FL-721

**On the web `AlertDialog`'s `semanticLabel` names a node inside the alert, not the alert: Chromium has `alertdialog ""` with a named generic inside; VoiceOver on macOS names the alert from its content and then reads that node again as a group.**

- Status: Confirmed for the tree, Flutter 3.47.5: the C09 web tests of
  `good-material` and `bad-focus-on-delete`, as a Mac and as Linux
  (`alertdialog ""` with an empty description, and one named element with
  no role, `generic "Delete 3 photos?"`, `NAMED_GROUPS` in
  `web_tests/c09_alert_dialog.spec.js`; written to fail when the alert
  takes the name), and the C09 widget tests "good-material: one node with
  the alert dialog role, and AlertDialog's own node inside it names the
  route by the title" and "FL-721: AlertDialog(semanticLabel:) adds a
  second node that names the route, inside the named alert". Observed for
  VoiceOver on macOS in the second and third C09 web VoiceOver recordings
  (2026-12-09; the third is `docs/evidence/C09/voiceover-web.md`, all five
  examples right, with no retry), with the alert built
  as C09 builds it, form 2 below; the web VoiceOver judge expects exactly
  that opening of `good-material` and `bad-focus-on-delete` and fails on
  any other. Chromium's computed name and its sources read with CDP
  (`docs/evidence/probes/c09/web_name.txt`). Observed for the tree in the
  C09 probe (`docs/evidence/probes/c09/`, `web.txt`, fixtures `a2` to
  `a5`, `a7`, `a12`, `a13`) and in the app (`web_tree.txt`). Engine
  source read: `route.dart` in the web SDK (as [FL-700](#fl-700)): a node
  inside the dialog that both scopes and names a route, as
  `AlertDialog`'s does, is a route of its own, an element with no role,
  which takes the label. Found in C09.
- Widgets: `AlertDialog` (`semanticLabel`), shown with `showDialog`;
  `AlertDialog.adaptive` as Material. `SimpleDialog` builds the same node
  ([FL-700](#fl-700)).
- WCAG: 4.1.2 Name, Role, Value: on the web the element with the alert
  dialog role has no accessible name, and the name is on an element with
  no role.
- What happens:
  - Form 2, `AlertDialog(semanticLabel: title)` alone, as C09 builds
    `good-material` and `bad-focus-on-delete`: the route is named by the
    title on Android (the pane title) and iOS, through a node of
    `AlertDialog`'s own inside the alert's, with no role, that scopes and
    names the route. On the web that node is an element of its own:
    Chromium had `alertdialog ""`, no name and no description, with
    `generic "Delete 3 photos?"` inside it round the title, the message
    and both buttons, as a Mac and as Linux (`web_tree.txt`, form 2;
    `a13`). A `Semantics` round it that only gives the test identifier
    adds no element: the identifier goes on the alert's.
  - Chromium's computed name for the alert element is empty: it has no
    `aria-labelledby`, no `aria-label` and no `title`, and the alert
    dialog role takes no name from its content. Its only child that is
    not ignored is the generic, named by its `aria-label`
    (`web_name.txt`).
  - VoiceOver on macOS, with keyboard focus put on Cancel, said "Delete 3
    photos? alert dialog Cancel button Delete 3 photos? group" as it
    opened, and the same with "Delete button" in `bad-focus-on-delete`;
    moving on through the alert it read the heading, the message and both
    buttons, then "end of Delete 3 photos? group". So VoiceOver announces
    the role and fills in a name the tree does not give, then reads the
    inner node again, as a group named by the same words.
  - Where VoiceOver's name comes from: its own summary of the alert's
    content, not Chromium's name. `bad-unnamed`, an `alertdialog ""` with
    four children, the first holding the title heading, was announced
    "Delete 3 photos? and 3 more items alert dialog": the first child's
    text and a count of the rest. In form 2 the alert has one child, the
    generic, so the count goes and "Delete 3 photos?" is that child's.
    The generic's label and the heading inside it are the same words, so
    the recording cannot tell which of the two VoiceOver took.
  - Form 1, with the documented `Semantics(namesRoute: true, label:
    title)` round it as well (C08's mechanism, FL-700's workaround for
    `Dialog`): the alert is named, `alertdialog "Delete 3 photos?"`, and
    the inner `generic "Delete 3 photos?"` stays (`web_tree.txt`, form 1;
    `a2` to `a5`, `a7`, `a12`). The first C09 web VoiceOver recording
    (2026-12-09, not kept: its walks failed) had this form: VoiceOver
    said "Cancel button Delete 3 photos? group" as it opened, with no
    alert dialog announced. Without `semanticLabel`, the outer name alone
    leaves Android's pane title "Alert" (C08 `d24`).
- Effect: a screen reader that announces the alert by its accessible
  name alone gets no name for it: the name Chromium exposes to the
  platform is empty. Not measured with such a reader. For VoiceOver on
  macOS the gap left is only the redundant group: the user hears that an
  alert dialog opened, named by its question, and where focus is, and
  then the question again as a group's name, and "end of" that group on
  the way out. The web status is still a limitation, because the alert's
  accessible name is missing.
- Reproduce: `docs/evidence/probes/c09/web_tree.txt` (forms 1 and 2, and
  every C09 example), from `probe_web_tree.spec.js.txt` with
  `p09d.config.js.txt` against `flutter build web`, and `web_name.txt`
  from `probe_web_name.spec.js.txt`; or open C09 `good-material` in
  Chromium, activate Delete photos, and read the accessibility tree.
- Workaround, Custom solution: not vetted by a real-world example.
  `Dialog(semanticsRole: SemanticsRole.alertDialog)`, which is what
  `AlertDialog` builds inside, with the title, the message and the two
  buttons laid out in it, and `Semantics(namesRoute: true, label: title)`
  straight round it. One node names the route: Chromium had one
  `alertdialog "Delete 3 photos?"` with no named element inside, as a Mac
  and as Linux (`web_tree.txt`, form 3; probe `a14`); the Android pane
  title was the title and TalkBack read the title and the message as it
  opened; VoiceOver on iOS went to the alert's element, "Delete 3
  photos?", and read the title as a heading one move on (`a14`; C09's
  device suites while `good-material` was built so, commit d8ddd60). Not
  built as a C09 example, by the owner's decision ("1 a", 2026-12-09):
  C09 uses `AlertDialog`'s own parameter. VoiceOver on macOS has not
  been recorded with it. The message is still not the description
  ([FL-720](#fl-720)).
- Upstream issue: not searched yet (D25).

## FL-740

**A modal bottom sheet and a Cupertino modal popup are no dialog, and are not named by their title: no dialog role on any platform; the bottom sheet's route is named "Dialog" on Android, Fuchsia, Linux and Windows, and nothing on iOS and macOS; the popup scopes no route at all.**

- Status: Confirmed, Flutter 3.47.5: the C10 widget tests "FL-740: a
  modal bottom sheet is named "Dialog" on Android and nothing on iOS, and
  has no dialog role" and "FL-740: a Cupertino modal popup scopes no route
  and has no dialog role" (as Android and as iOS), and the C10 tests of
  `bad-unnamed` on every layer: in Chromium no element has the dialog
  role, on the Android emulator the pane title is "Dialog", and on the
  iOS simulator no element is the sheet's. Observed in the C10 probe
  (`docs/evidence/probes/c10/`, fixtures `s1`, `s2`, `s4`, `s12`, `s13`,
  `s14`): in the widget test as Android and as iOS, in Chromium with
  `navigator.platform` as a Mac and as Linux, on the Android emulator with
  and without TalkBack, and on the iOS simulator with and without
  VoiceOver. Framework source read: `material/bottom_sheet.dart`, where
  `_ModalBottomSheet` wraps the sheet in `Semantics(scopesRoute: true,
  namesRoute: true, label: routeLabel, explicitChildNodes: true)`, with
  `routeLabel` the localized `dialogLabel`, "Dialog", on Android,
  Fuchsia, Linux and Windows and `''` on iOS and macOS, and no role; and
  `cupertino/route.dart`, where `CupertinoModalPopupRoute` adds no
  `Semantics` of its own. Found in C10.
- WCAG: 4.1.2 Name, Role, Value.
- What happens:
  - `showModalBottomSheet`: the sheet's node scopes and names its route,
    "Dialog" or nothing, and has no role. On Android that is the pane
    title TalkBack reads as the sheet opens, "Dialog", whatever the sheet
    holds. On iOS no element is the sheet's. On the web it is an element
    with no role, named "Dialog" when Flutter sees Linux and nothing when
    it sees a Mac (as FL-304 found for screens), and Chromium's tree has
    no dialog. The sheet's title, plain text or a heading, does not name
    it: the sheet's own node is the first that names the route.
  - `showCupertinoModalPopup` (with `CupertinoPopupSurface`): no node
    scopes or names a route. On Android the pane title stays the screen's
    behind it; on the web there is no route element, so nothing names the
    popup or marks it modal (the screen behind does leave the page: the
    barrier hides it). `showCupertinoSheet` is the same (fixture `s14`).
  - A `Semantics(role: SemanticsRole.dialog, namesRoute: true, label:)`
    round the content, without `scopesRoute`, has the dialog role and the
    name on the web, but on Android the sheet's own "Dialog" still names
    the route: it is the first node under the route that names one
    (fixtures `s3`, `s4`, `s15`).
- Effect: a screen reader is not told that a dialog opened, or which:
  TalkBack says "Dialog" for every bottom sheet, and on the web and iOS
  nothing says a dialog opened at all.
- Workaround: none with the sheets' own parameters. The project's own
  fill, a custom solution in C10 (both good examples), which does not
  make a platform apply: C10 is a limitation on Android, iOS and the web
  for this entry. One `Semantics` round the sheet's content with
  `role: SemanticsRole.dialog`, `scopesRoute: true`,
  `explicitChildNodes: true`, `namesRoute: true` and the title as its
  `label`, after the `Semantics` that `AlertDialog` puts round its own
  content (`material/dialog.dart`), with the role added. The content then
  scopes a route of its own inside the sheet's, which it names (fixtures
  `s6` and `s16`; C10 `good-material` and `good-cupertino`). Verified on
  these layers only:
  - widget tests, as Android and as iOS: one node with the dialog role,
    named by the title, scopes and names the route on top;
  - Android 17 emulator: the pane title is the title (C10's Android
    test), and TalkBack says it alone as the sheet opens (C10's TalkBack
    transcript);
  - Chromium, as a Mac and as Linux: the tree has `dialog "Sort trails"`,
    modal (C10's web tests);
  - iOS 27.2 simulator: XCUITest sees an element labelled by the title
    (C10's iOS test). VoiceOver on iOS did not read it: iOS has no dialog
    role, and VoiceOver goes to the sheet's first element as it opens,
    with or without the fill (C10's VoiceOver transcript).
  - VoiceOver on the web, in Chromium: as the sheet opens it says the
    dialog's name and role with the title's heading, "Sort trails dialog
    heading level 2" (C10's web VoiceOver transcript).
  Its cost on iOS, as for C08's dialog (FL-700): two elements have the
  title as their label, the content's and the heading's. On the web,
  where Flutter sees Linux, the sheet's own element named "Dialog" is
  still there round the dialog (C10's web tests).
  A second cost on the web: the fill's dialog, which is modal, holds the
  content only, and `showModalBottomSheet`'s drag handle (the button
  "Dismiss") is outside it, in the sheet's own element. VoiceOver on the
  web keeps to a modal dialog, so it never reaches the handle: in C10's
  web VoiceOver recording, two moves back from the title in
  `good-material` and `bad-not-dismissible` read the title again and
  stopped there, while in `bad-unnamed`, which has no dialog, the walk
  read "Dismiss button" first. In `good-material`, Escape pressed while
  VoiceOver runs still closes the sheet (C10's web VoiceOver spec);
  `bad-not-dismissible` stays open, its defect, and its choice buttons
  close it. Verified in Chromium's tree (C10's web tests: the
  button named "Dismiss" has no dialog above it, as a Mac and as Linux)
  and with VoiceOver on the web (C10's transcript). No way was found with
  the sheet's own parameters to put the handle inside the content's
  dialog: the handle is built by the sheet, outside its `builder`.
- Upstream issue: not searched yet (D25).

## FL-741

**On the web, the browser's focus is not moved into a modal bottom sheet or a Cupertino modal popup when it opens: it stays on `flutter-view`.**

- Status: Confirmed, Flutter 3.47.5, in Chromium: the C10 web test
  "bad-unnamed: the browser's focus is not moved into the sheet, and the
  first Tab reaches By distance", written to fail if the engine starts
  moving focus into the sheet, with `good-material` as its positive
  control (DOM focus on the title). Observed in the C10 probe
  (`docs/evidence/probes/c10/web.txt`, fixtures `s1`, `s2`, `s4`, `s8`,
  `s9`, `s12`, `s13`, `s14`, `s17`), with `navigator.platform` as a Mac
  and as Linux, after a click and after Enter, with and without the
  sheet's animation. Reported by I03, measured here. Engine source read:
  `lib/_engine/engine/semantics/route.dart`, where a route that no node
  asks focus for gives it to the first node in traversal order that can
  take it as a route's default; why the bottom sheet's route element does
  not, with a heading in it, was not found. The popup has no route
  element at all (FL-740). Found in C10.
- WCAG: 2.4.3 Focus Order.
- What happens: the sheet opens and Flutter's keyboard focus is on its
  route, so Tab reaches its buttons; but the browser's focus, which a
  screen reader follows, stays on `flutter-view`, the element that holds
  the app, which has no role and no name.
- Effect: a screen reader on the web is not moved into the sheet when it
  opens: the user has to find it.
- Workaround: none with the sheets' own parameters. The project's own
  fill of FL-740 round the content, a custom solution in C10 that does
  not make the web apply: a node with the dialog role is a route of its
  own on the web, whose default focus went to the sheet's title, a
  heading outside any scroll view (FL-702): fixtures `s3`, `s6`, `s7`,
  `s15` and `s16`, and C10 `good-material` and `good-cupertino`. A node
  that scopes a route and is named by the title, with no role, did the
  same (`s5`). Verified in Chromium only, with `navigator.platform` as a
  Mac and as Linux (C10's web tests: DOM focus on the title after Enter),
  and with VoiceOver on the web, in Chromium, whose cursor was on the
  title's heading as the sheet opened, inside the dialog (C10's web
  VoiceOver transcript).
- Upstream issue: not searched yet (D25).

## FL-742

**On Android, Back with a persistent bottom sheet open on the app's only route closed the app instead of the sheet.**

- Status: Observed, Flutter 3.47.5, on the Android 17 emulator, in the C10
  probe only (`docs/evidence/probes/c10/android-tree.txt` and
  `android-talkback.md`, fixture `s11`): the probe's screen was the app's
  only route, `showBottomSheet` showed a persistent sheet on it, and the
  Back key (`input keyevent KEYCODE_BACK`), and TalkBack's Back gesture,
  closed the app's activity (the system log shows the task closing and
  the launcher taking focus) where Back should have closed the sheet, a
  local history entry of that route. Not reproduced by a repo test: in
  the app every example screen is a pushed route, and there Back closed
  `bad-persistent`'s sheet and left the screen (C10's Android test
  `backClosesTheSheet` and `globalBackClosesTheSheet`). Why was not
  looked into: a guess is that adding a local history entry does not
  tell the engine that the framework now handles Back (predictive back,
  `SystemNavigator.setFrameworkHandlesBack`). Found in C10.
- WCAG: none directly; a user who presses Back to close the sheet loses
  the app.
- What happens: with a persistent sheet open on a screen that is the
  app's first route, Back leaves the app.
- Effect: Back does not do what the sheet's own Back handling promises,
  in an app whose sheet is on its home screen.
- Workaround: none tried. C10's examples are pushed routes, where it did
  not happen.
- Upstream issue: not searched yet (D25).

## FL-743

**On the web, with VoiceOver in Chromium, a modal bottom sheet that does not take the browser's focus can trap VoiceOver on its scrim: VO-Right announces the sheet but never enters it.**

- Status: Observed, Flutter 3.47.5, macOS 27.2.1, VoiceOver in
  Playwright's Chromium, in the C10 walk probe
  (`docs/evidence/probes/c10/voiceover-web-walk.md`) on C10's
  `bad-unnamed`, `showModalBottomSheet(showDragHandle: true)` as it
  comes: 25 of 35 walks were trapped. The attempts of `bad-unnamed` in
  C10's web VoiceOver recordings of 2026-12-11 that heard only "Scrim"
  and the sheet's summary, taken then for an interact that did not
  take, were this trap. Why VoiceOver gets into this state in some walks and not
  in others was not found: the page and the steps were the same. Found
  in C10.
- WCAG: 2.1.1 Keyboard, 2.4.3 Focus Order.
- What happens: as the sheet opens from VoiceOver's own activation, the
  browser's focus stays on `flutter-view` (FL-741) and VoiceOver's cursor
  goes to the scrim's group, "Scrim group". In some walks VoiceOver then
  offers to interact with that group; in each of those, every VO-Right
  says the sheet's summary, "Dismiss and 2 more items and 1 more item
  group", and the cursor stays on "Scrim group". Interacting
  (VO-Shift-Down), before or after the moves, changes nothing; stopping
  the interaction (VO-Shift-Up) takes the cursor out of the web content,
  and VO-Right then reads only the page's title. Taking away the sheet's
  route element's empty `aria-label` (FL-740, as a Mac) changed nothing.
  In the other walks VoiceOver offers no interact, and VO-Right goes
  through the sheet: the drag handle, the title, both buttons, the scrim.
- Effect: a VoiceOver user on the web may hear that something is there
  but cannot reach the sheet's controls with VoiceOver's moves; the
  keyboard's Tab still reaches them, and Escape still closes the sheet.
- Workaround: the one for FL-741. The project's own fill of FL-740 round
  the content, a custom solution in C10 (`good-material`,
  `good-cupertino`), which does not make the web apply: its dialog takes
  the browser's focus to the title as the sheet opens, so VoiceOver
  starts inside the sheet. Verified with VoiceOver in Chromium only: in
  C10's web VoiceOver recordings both good examples' walks began on the
  title, inside the dialog, and read every part of it; neither was ever
  on the scrim.
- Upstream issue: not searched yet (D25).

## FL-760

**A node in an overlay is ordered by its place on the screen: an anchor's popover is read before or after its button by where the button is from the screen's centre, and a popover with no focus scope of its own shown over its button comes before it in the Tab order.**

- Status: for screen readers Confirmed, Flutter 3.47.5, in widget tests
  as Android: the C11 widget tests "an OverlayPortal anchored at the top
  left of the screen is read after its child" and "… at the bottom right
  of the screen is read before its child", and in every C11 example's
  order tests, which put Difficulty above the screen's centre and below
  and right of it and pin the side each gives. On the Android emulator
  TalkBack's order was read in the C11 tree test, which pins the side
  from Difficulty's place by this rule (see below). For Tab, Observed, in
  a C11 widget test while the examples were built: a `RawMenuAnchor` popover with no `FocusScope` of its own, placed
  over Difficulty for lack of room under it, came before Difficulty, and
  Tab from Difficulty went to the app bar's Back. No test in the
  repository keeps that case, as no example is built that way.
- WCAG: none claimed. The popover is read together, next to its button,
  either way; and a popover that takes keyboard focus when it opens, as
  the C11 good examples do, is where the keyboard is.
- What happens: an `OverlayPortal`, which every anchor uses
  (`RawMenuAnchor`, `MenuAnchor`, `CupertinoMenuAnchor`), puts its
  overlay child in the semantics tree under the portal's own node
  (FL-483), as a node the size of the whole overlay, beside the node of
  the portal's child (seen in the semantics dump). The framework orders
  sibling nodes by their place on the screen, by the direction from one's
  centre to the other's (read in the source: `_childrenInDefaultOrder`
  and `sortedWithinKnot` in `semantics/semantics.dart`); with a node the
  size of the screen, whose centre is the screen's, that puts the overlay
  after a button above and left of the centre and before one below and
  right of it (in between, by the angle), wherever the popover itself is
  drawn. A `sortKey` on the popover does not change it:
  sort keys compare siblings, and the overlay's full-screen node, the
  popover's sibling-to-be, is made by the framework (tried in C11's
  build: an `OrdinalSortKey` on the button and on the popover left the
  order as it was). The keyboard's default order, `ReadingOrderTraversalPolicy`,
  is by place on the screen too: a popover with no focus scope of its own
  joins the screen's order where it is drawn. On the web the browser's
  Tab follows the order of the page, in which an anchor's overlay comes
  after the other children of the button's parent (C11's web spec).
- Effect: a TalkBack or VoiceOver user who swipes on from a button below
  the screen's centre does not reach the popover, which is behind it; a keyboard user's
  Tab can go anywhere on the screen from the button. HTML puts a popover
  next after its invoker in the keyboard order (MDN: Using the Popover
  API).
- Workaround, in the SDK, verified in `good-material` and `good-widgets`
  at every C11 layer (the widget tests; the tree and keyboard tests on
  Android, iOS, and the web; TalkBack; VoiceOver on iOS; VoiceOver on the
  web in Chromium): move keyboard focus into the popover when it opens,
  with `autofocus` on a control in a focus scope of its own (a
  `FocusScope`, as `RawMenuAnchor`'s documentation shows; `MenuAnchor`'s
  panel is one), and on iOS send VoiceOver there with a
  `FocusSemanticEvent` (FL-184). TalkBack follows keyboard focus. The
  reading order itself is not changed; the user starts in the popover.
- Upstream issue: not searched yet (D25).

## FL-775

**No widget says that its button opens a menu: no `aria-haspopup` on the web, no `canOpenPopup` on Android, nothing on iOS.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the C14
  probe (`docs/evidence/probes/c14/`, fixtures m01 to m12) and asserted
  by every C14 layer: the web spec requires that no button and no item
  has `aria-haspopup`; the Android test that no button `canOpenPopup()`;
  the TalkBack, VoiceOver on iOS, and web VoiceOver walks that Sort is
  read as a plain button. Each is written to fail when Flutter gives it.
  Engine source read at the pinned revision: the web engine's
  `semantics/menus.dart` writes `aria-haspopup=menu` only on a
  `role=menuitem` element whose node has an expanded state (a submenu's
  item); no semantics property puts it on a button. The Android
  embedding's `AccessibilityBridge` calls `setCanOpenPopup(true)` on the
  node with `SemanticsRole.menu`, the menu itself, not its button. The
  iOS engine has nothing for it.
- WCAG: 4.1.2 Name, Role, Value. The APG Menu Button pattern has the
  button say that it opens a menu (`aria-haspopup`); the Android
  reference's dropdown menu button is announced as one that opens a menu;
  on iOS SwiftUI's `Menu` is a button that VoiceOver reads with its own
  hint.
- What happens: `MenuAnchor`'s, `CupertinoMenuAnchor`'s and
  `PopupMenuButton`'s buttons are buttons and nothing more: on the web
  `role=button` with no `aria-haspopup` (a PopupMenuButton's with
  `aria-expanded=false`); TalkBack "Sort / Button", VoiceOver on iOS
  "Sort Button", VoiceOver in Chromium "Sort button" for an anchor's and
  "Sort collapsed button" for a PopupMenuButton's, which it follows with
  the button's text read again, "Sort", as a phrase of its own (C14's web
  recording; in `bad-popup-child` "Show menu Sort collapsed button", then
  "Show menu", FL-401).
  `SemanticsProperties` has no property for it, and `SemanticsRole` has no
  menu button.
- Effect: a screen reader user does not know that the button opens a
  menu until they activate it, and on iOS, where VoiceOver stays on the
  button of an anchor's menu (FL-783), not even then.
- Reproduce: any of the three widgets; C14's examples.
- Workaround: none through the widgets' parameters. This is why C14 is a
  limitation on every platform.
- The same in C15 (2027-01-02) for a `MenuBar`'s `SubmenuButton`s, in the
  bar and in a menu: no `aria-haspopup`, no `canOpenPopup`. They do have an
  expanded state. Asserted by C15's web spec and Android test.
- Upstream issue: not searched yet (D25).

## FL-776

**`MenuAnchor` and `CupertinoMenuAnchor` give the button no expanded state, the menu no role, and the items no menu item role; off the web the items are not even buttons; on the web `PopupMenuButton`'s items have the wrong places.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the C14
  probe (fixtures m01, m05, m11, m12) and asserted by every C14 layer for
  `good-anchor`, `good-cupertino` and `bad-no-autofocus`: the widget test
  (no expanded state on the button, open or closed; no role and no button
  flag on the items), the web spec (no `aria-expanded`; no `role=menu` or
  `menuitem`; the items `role=button`), the Android test (the items
  `android.view.View`; no `Spinner`), the iOS test (the items static
  text), and the TalkBack, VoiceOver on iOS, and web VoiceOver walks. Framework source read:
  `material/menu_anchor.dart`, where `MenuItemButton` builds a
  `TextButton(isSemanticButton: kIsWeb ? true : null)` and the panel sets
  no `SemanticsRole.menu`; `cupertino/menu_anchor.dart`, where the panel
  is `Semantics(scopesRoute: true, explicitChildNodes: true)` with no role
  and each `CupertinoMenuItem` a `MergeSemantics` with `onDismiss` and no
  button flag. Neither anchor sets `expanded` on its button.
- WCAG: 4.1.2 Name, Role, Value.
- What happens: the button says the same open and closed. The menu is
  not a node of its own on Android and the web. Each item is, per
  platform:
  - Web: `role=button` (the engine gives any tappable node that role,
    [FL-006](#fl-006)). VoiceOver: "Date button" (C14's web recording).
  - Android: `android.view.View`, clickable. TalkBack: "Date", and its
    usage hint; for a `CupertinoMenuItem` also "Actions available", for
    its dismiss action.
  - iOS: static text to XCUITest. VoiceOver: "Date".
- Also, on the web, `PopupMenuButton`'s menu, which has the roles: its
  items' places are wrong. The web engine's menu role
  (`semantics/menus.dart`, `_updateMenuItemId`) sets `aria-owns` on the
  menu after each update of the menu's own node, in a post-update
  callback, to the menu items in the tree then. `PopupMenuButton` fades
  its items in one after another (`material/popup_menu.dart`, a
  `FadeTransition` for each, which leaves an item out of the tree while
  it is transparent), and the menu's node is not updated again once all
  three are shown, so `aria-owns` names the items shown by its last
  update, which depends on the frames. On the Mac the recordings are
  made on that was Name alone; on CI's Linux runner it was none (run
  48424084391, both attempts); on the Mac with Chromium's CPU throttled
  it was Name and Date (4 times slower) or all three (20 times). Chromium
  moves an owned element to be the
  owner's child, so Name leaves the items' group: the menu's children
  are the group and Name, and the group's Date and Size. Name is then "2
  of 2", Date "1 of 2" and Size "2 of 2", not 1, 2 and 3 of 3. VoiceOver
  said "Name menu item (2 of 2) menu" on the first Tab into
  `good-popup`'s menu in C14's second web recording; in
  `bad-popup-child`, whose tree is the same, it said no place. With
  Name and Date owned, the group keeps Size alone, so the places are
  wrong too; with all three owned, the menu's children are an empty
  group and then the three in order; so the defect comes and goes with
  the frames. Recorded frame by frame on the Mac (a `MutationObserver`
  from before Enter, both examples, the CPU at 1x twice and throttled
  4, 10, 20 and 40 times), the engine wrote `aria-owns` only in frames
  in which it also rewrote the menu element's style, that is, updated
  the menu's own node: at 1x, 4x and 10x the items then appeared over
  the next frames with no further write; at 20x and 40x all three
  appeared in the menu's first frame, with its one write.
  Confirmed by C14's web spec for both examples, which reads `aria-owns`
  twice, a second apart, requires the first items in order and
  unchanged, requires Chromium's tree to match it, requires `aria-owns`
  to be written, naming the items there by then, in every frame in which
  the menu's own element was created or its style written (so a menu
  that never set it would fail), and requires it to change in no other
  frame; and by the web VoiceOver judge, which accepts only the places
  Chromium's tree gives in the walk it judges: the walk reads that tree
  before and after its moves, since how many items the menu owns varies
  with frame timing, and records the places and `aria-owns`. The frame
  check above detects a fix only when
  the fix makes `aria-owns` grow in a frame with no menu element created
  and no style written to it, as a refresh made apart from the menu's
  own update would, with the items over several frames as in the 1x,
  4x and 10x runs (the spec's unit tests run it on such records). It
  has two blind spots, in which a fix passes every check (unit tests of
  both): when all three items appear in the menu's first frame, as in
  the 20x and 40x runs, the engine's records and a fix's are the same;
  and a fix that refreshes `aria-owns` by updating the menu's own node
  as each item appears grows it only in frames with a style write, as
  the engine does now. In either case the web test cannot detect a fix,
  and only the recordings and runs that show the wrong places show the
  defect.
  Chromium's tree with none owned (CI's case) and what VoiceOver says
  with other items owned are not measured.
- Effect: nothing tells a screen reader user that a menu opened or that
  what they are on is one of its items; on Android and iOS nothing even
  says an item can be activated, but TalkBack's usage hint. In a
  `PopupMenuButton`'s menu on the web, a VoiceOver user is told a wrong
  count and place, here a menu of two items whose first is second.
- Reproduce: C14 `good-anchor`, `good-cupertino`.
- Workaround: none through the widgets' parameters. `Semantics(expanded:)`
  round the button, the probe's m10, puts the state on a node of its
  own, which TalkBack read as "Button / fully expanded" with no name; a
  hand-built fill would be a custom solution, and would not give the menu
  roles on iOS, whose engine maps neither role. `PopupMenuButton` has the
  roles (FL-777 for what it lacks).
- The same in F13 (2026-12-18): a `DropdownButton`'s menu, on the web
  `role=menu` with `menuitem` items, owned all three items in every F13
  probe and recording on the Mac (`aria-owns` naming the three, probe
  `web.txt`), so the menu's children are an empty group and then the
  three: VoiceOver in Chromium read Card "menu item (2 of 4)" and Transfer
  "(3 of 4)", not 1 and 2 of 3, in every attempt of F13's web recording
  (`good-form-field`, `bad-no-label`). Its items do not fade in one by
  one as `PopupMenuButton`'s do, but the places are wrong all the same.
  Heard, not asserted by the F13 web spec; the web VoiceOver judge
  accepts only the measured phrase, so a fix fails it.
- The same in F15 (2026-12-19): an editable `DropdownMenu`'s entries are
  `MenuItemButton`s with no role: on Android plain `View`s with the click
  action, not buttons; on iOS static text; on the web buttons (F15's
  Android, iOS and web tests). `Autocomplete`'s are buttons everywhere.
- C15 (2027-01-02): a `MenuBar`'s `SubmenuButton` does give an expanded
  state, on the web and on Android (TalkBack "collapsed. / File", and "fully
  expanded" once activated). Its menus and its items are as here
  ([FL-023](#fl-023)).
- Upstream issue: not searched yet (D25).

## FL-777

**`PopupMenuButton`'s button leaves the tree while its menu is open, so its expanded state is never true.**

- Status: Confirmed, Flutter 3.47.5, Android and web (iOS has no expanded
  state at all, [FL-260](#fl-260)). Found in the C14 probe (m03, m04) and
  asserted by C14's widget test (`aria-expanded`'s source, the expanded
  flag, is false on the button, and the button has no node once the menu
  is open), web spec (`aria-expanded="false"`, and no element for the
  button while the menu is open) and Android test (the expanded state
  "collapsed" on Android 16 and later; the button's node gone while the
  menu is open). Framework source read: `material/popup_menu.dart`,
  where the button is `Semantics(expanded: _isMenuExpanded)` and the
  menu is a route (`showMenu`), which takes the page under it out of the
  semantics tree.
- WCAG: 4.1.2 Name, Role, Value.
- What happens: closed, the button is "collapsed" (TalkBack "collapsed.
  Sort. Button"; Chromium `aria-expanded=false`). Open, the menu is a
  route over the page, which leaves the tree, the button with it: no
  screen reader can reach the button to hear "expanded". When TalkBack's
  Back gesture closes the menu, TalkBack says "collapsed" again and the
  screen's title (C14's TalkBack walk). Where its focus went next
  varied: in `good-popup` it went to the app bar's Back ("Back /
  Button", after a stray "Name") in one walk and back to Sort
  ("collapsed. Sort. Button") in another; in `bad-popup-child` it went
  back to Sort in both. Observed; the cause was not looked for. The
  walk's row for Back is judged whole (`STRICT`): in `good-popup` it
  accepts exactly those two measured readings ("Name / collapsed /
  PopupMenuButton with an icon / Back / Button", or "collapsed /
  PopupMenuButton with an icon / collapsed. Sort. Button / collapsed.
  Sort. Button"), as alternatives of the row (`||` in
  `tool/talkback.py`), and in `bad-popup-child` the one; and the
  Android test checks separately where TalkBack's focus settled (on
  Sort or Back in `good-popup`, on Sort in `bad-popup-child`) and that
  it was on no item.
- Effect: small, as the menu itself has `SemanticsRole.menu` (Android
  `Spinner` that can open a popup, TalkBack "Popup menu"; web
  `role=menu`) and its items `SemanticsRole.menuItem`; but the state the
  APG pattern asks of the button is never true.
- Reproduce: C14 `good-popup`.
- Workaround: none; this is how a route works.
- The same in F13 (2026-12-18): a `DropdownButton`'s menu is a route
  too, and its button leaves the tree under it (F13's widget test,
  Android test and web spec). After a choice made with TalkBack (the
  click action on Transfer, as a double tap does), TalkBack said
  "Dismiss / Out of list / collapsed", the screen's title, and "Back":
  its focus went to the app bar's Back, not to the control, in
  `good-form-field` and `bad-no-label`. Judged whole in F13's TalkBack
  walk.
- Upstream issue: not searched yet (D25).

## FL-778

**`MenuAnchor` opens its menu with keyboard focus on its button; off the web Tab never enters the menu, and the arrow keys reach an item only where the screen's geometry leads them there.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the C14
  probe (m01, m02, m06, m10) and asserted for `bad-no-autofocus`, each
  with a positive control in the same test, as follows. Enter and Space
  open the menu and leave focus on Sort: every C14 layer (on iOS, which
  cannot read focus, Space after Enter closes the menu again, and after
  Up, Space chooses nothing and the menu stays). Ten Tabs go round the
  screen without reaching an item: the widget test and the Android test
  (on the web Tab reaches the items, the web spec). Up goes to Share,
  above Sort: the widget test and the Android test. Escape on Share
  leaves the menu open, while Escape on Sort closes it: the Android test
  in one test, after Up; the widget test and the web spec reach Share by
  Shift+Tab for the first, and their Escape tests show the second. The
  iOS test makes none of these checks. Framework source read: `RawMenuAnchor.open`
  focuses `childFocusNode`, not an item; the menu's panel is a focus
  scope of its own, which Tab does not enter, and its arrow-key
  shortcuts are inside the panel, so they act only once an item has
  focus. Flutter's own test "MenuAnchor tab traversal works" says
  directional traversal "doesn't work until a menu item is focused".
- WCAG: 2.1.1 Keyboard, on Android and iOS, wherever another control is
  nearer below the button than the menu: the items cannot then be
  reached with a keyboard at all (the probe's m01, whose Down went to
  the button "After m01"). Where the menu is what is nearest below the
  button, as in C14's example, Down reaches the first item by the
  screen's geometry (asserted by the widget and Android tests, which read
  the items' places). On the web the browser's Tab reaches the items, by
  the order of the page, and Escape from an item reached by Tab closes
  the menu with DOM focus on nothing of the page (C14's web spec). After
  VoiceOver's own moves (VO-Right) onto the items, Escape closed the menu
  with DOM focus back on Sort, which VoiceOver read (C14's web
  recording).
- What happens: as above. A screen reader is not told that anything
  happened: TalkBack said nothing after the click action (probe m01), and
  VoiceOver stays on the button.
- Effect: as built from `MenuAnchor`'s own sample, without `autofocus`,
  a keyboard user opens the menu and stays on its button; whether a key
  then reaches the menu depends on where it was drawn.
- Reproduce: C14 `bad-no-autofocus`; the probe's m01.
- Workaround, in the SDK, through a documented parameter, for this
  limitation only (focus into the menu): `autofocus: true` on the first
  `MenuItemButton` (C14 `good-anchor`). Enter and Space then open the
  menu with focus on its first item, Down and Up move, and Enter, Space
  and Escape work as the APG pattern says, on Android, iOS and the web;
  Home and End still do nothing ([FL-782](#fl-782)), and Tab stays in
  the menu ([FL-781](#fl-781)). `autofocus: true` on the first
  `CupertinoMenuItem` (`good-cupertino`) does the same on Android and
  iOS, and there Home and End work too; on the web Enter does not open
  the menu, only Space ([FL-002](#fl-002)). Without it
  `CupertinoMenuAnchor` puts focus on its "Menu Scope", and Down reaches
  the first item from there (probe m05). `PopupMenuButton` has no such
  parameter ([FL-780](#fl-780)).
- Upstream issue: not searched yet (D25).

## FL-779

**On the web the arrow keys do nothing in `PopupMenuButton`'s menu.**

- Status: Confirmed, Flutter 3.47.5, web only. Found in the C14 probe
  (m03, m04, `web_round1.txt`) and asserted by C14's web spec for
  `good-popup` and `bad-popup-child`: with the menu open, Down and Up
  leave DOM focus where it is, and in the same test Tab reaches the
  items. Framework source read: `widgets/app.dart`'s
  `_defaultWebShortcuts` make the four arrow keys `ScrollIntent`, not
  `DirectionalFocusIntent`, on the web; `MenuAnchor`'s and
  `CupertinoMenuAnchor`'s panels put their own arrow-key shortcuts round
  their items, but `PopupMenuButton`'s menu (`material/popup_menu.dart`)
  has no `Shortcuts`.
- WCAG: 2.1.1 Keyboard is met through Tab; the APG pattern's Down and Up
  are not.
- What happens: Down, Up, Home and End do nothing; Tab and Shift+Tab move
  between the items and stay in the menu (FL-781). On Android and iOS
  Down and Up move between them.
- Effect: a keyboard user who expects a menu to work with the arrow keys
  has to find out that only Tab moves.
- Reproduce: C14 `good-popup` in Chromium.
- Workaround: none through the widget's parameters.
- Upstream issue: not searched yet (D25).

## FL-780

**`PopupMenuButton` opens its menu with keyboard focus on the menu, not its first item.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the C14
  probe (m03, m04) and asserted by C14's widget test (no node has focus
  after Enter; Down then goes to Name, Date and Size), Android test (the
  same), web spec (DOM focus on no element of the page after Enter; Tab
  then reaches Name) and iOS test (two Downs and Enter choose Date).
  Framework source read: the menu's route focuses its own scope, and no
  `PopupMenuItem` is given `autofocus`; `PopupMenuButton` has no parameter
  for it.
- WCAG: none failed on its own: one Down (Tab on the web) reaches the
  first item. The APG pattern puts focus on the first item.
- What happens: as above. TalkBack and VoiceOver on iOS do move into the
  menu ("Popup menu / Name"; "Name Button"). VoiceOver in Chromium does
  not: with DOM focus on no element of the page, it lands on the menu's
  modal barrier, "Dismiss menu" (once read with its role, "Dismiss menu
  group"), and reads nothing of the menu until the first Tab, which reads
  "Name menu item menu", the item and then the menu it entered. On the
  way out, after Escape, it reads the barrier again before Sort. Measured
  in C14's web recording for `good-popup` and `bad-popup-child`, and
  asserted by the web VoiceOver judge, which fails if VoiceOver ever
  reads the menu or Name as it opens.
- Effect: a keyboard user hears nothing of the menu until they press
  Down; a VoiceOver user on the web hears "Dismiss menu", the barrier,
  as if that were what opened, until they press Tab.
- Reproduce: C14 `good-popup`.
- Workaround: none through the widget's parameters. A `PopupMenuItem`
  child with its own `autofocus` would be hand-built.
- Upstream issue: not searched yet (D25).

## FL-781

**Tab stays inside an open menu: it moves between the items, and the menu stays open.**

- Status: Confirmed, Flutter 3.47.5, all platforms, for `MenuAnchor`,
  `CupertinoMenuAnchor` and `PopupMenuButton`. Found in the C14 probe and
  asserted by C14's widget test, Android test, web spec (each: two Tabs
  from Name go to Date and Size, the menu still open) and iOS test (two
  Tabs and Space choose Size).
- WCAG: none failed: Escape leaves the menu. The APG pattern has Tab
  leave the menu and close it.
- What happens: as above.
- Effect: a keyboard user used to the web's menus is held in the menu
  until they press Escape or choose an item.
- Reproduce: C14 `good-anchor`.
- Workaround: none through the widgets' parameters.
- The same in F13 (2026-12-18): in a `DropdownButton`'s menu (a route,
  like `PopupMenuButton`'s) Tab moves to the next item and the menu stays
  open. Asserted by the F13 widget test, Android test and web spec for
  `good-form-field` and `bad-no-label`.
- The same in C15 (2027-01-02) in an open `MenuBar`: Tab and Shift+Tab go
  round the bar's buttons, and in a menu round its items, and the menus stay
  open; APG has Tab leave the bar. Asserted by C15's widget test, Android
  test and web spec.
- Upstream issue: not searched yet (D25).

## FL-782

**Home and End do nothing in `MenuAnchor`'s and `PopupMenuButton`'s menus.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the C14
  probe and asserted by C14's widget test and Android test (`good-anchor`,
  `good-popup`) and web spec (`good-anchor`; on the web the arrow keys do
  nothing either in `good-popup`, FL-779): with focus on Date, End and
  Home leave it there, and Down then moves to Size. Not
  `CupertinoMenuAnchor`'s: its panel moves to the last item on End and
  the first on Home, asserted by C14's widget test on Android and iOS and
  its web spec (`good-cupertino`; the probe's m12 measured End).
- WCAG: none failed. The APG pattern has Home and End go to the first and
  last item.
- Effect: small in a three-item menu; a long menu has to be walked item
  by item.
- Reproduce: C14 `good-anchor`.
- Workaround: none through the widgets' parameters.
- The same in F13 (2026-12-18): Home and End do nothing in a
  `DropdownButton`'s menu either. Asserted by the F13 widget test, Android
  test and web spec, with Down as the positive control in the same test;
  no type-ahead either ([FL-645](#fl-645)).
- The same in C15 (2027-01-02) in a `MenuBar`, in its menus; no letter goes
  to an item either (probed on the web and in widget tests), where APG makes
  the letters optional. Right and Left do go round the bar's ends; Down and
  Up stop at a menu's. Asserted by C15's widget test, Android test and web
  spec.
- Upstream issue: not searched yet (D25).

## FL-783

**A screen reader does not follow keyboard focus into an anchor's menu: TalkBack with `CupertinoMenuAnchor`, VoiceOver on iOS with `MenuAnchor` and `CupertinoMenuAnchor`.**

- Status: Confirmed, Flutter 3.47.5, Android and iOS. Found in the C14
  probe (`android-talkback.md`, m12; `ios.txt`, m11 and m12) and asserted
  by C14's TalkBack walk (after the click action on `good-cupertino`'s
  Sort TalkBack's focus stays on it, and it says only a pane title of
  one space; on `good-anchor` it goes to Name) and VoiceOver test on iOS
  (after a double tap VoiceOver is still on Sort in `good-anchor` and
  `good-cupertino`, and moves forward find the items; on `good-popup` it
  is on "Name Button"). The same on iOS as [FL-184](#fl-184): keyboard
  focus moved does not move VoiceOver's cursor.
- WCAG: 4.1.2 Name, Role, Value, in part: nothing tells the user that a
  menu opened (FL-776 adds that nothing says it is one).
- What happens: keyboard focus is on the first item, as `autofocus`
  asks; the screen reader's focus stays on the button. A
  `PopupMenuButton`'s menu is a route, which both screen readers move
  into.
- Effect: a VoiceOver user on iOS who activates Sort hears nothing, and
  has to find the menu by moving on; it is next after Sort.
- Reproduce: C14 `good-anchor` with VoiceOver on iOS; `good-cupertino`
  with TalkBack.
- Workaround: none through the widgets' parameters. A
  `FocusSemanticEvent` sent to the first item, as C11 does for its
  popover, would be a hand-built fill (a custom solution).
- Upstream issue: not searched yet (D25).

## FL-784

**`CupertinoContextMenu` takes no keyboard focus on the web, and VoiceOver's double tap did not open it on the iOS simulator.**

- Status: Observed, Flutter 3.47.5, in the C14 probe only (fixture m07;
  `web_round1.txt`, `ios.txt`). No test in the repository reproduces it:
  C14 does not build a context menu. What was measured, and nothing
  more:
  - Web (Chromium): the widget has no element that takes focus; Tab
    from the control before it went to the control after it ("After
    m07"), and Enter there did nothing to the widget.
  - iOS simulator: VoiceOver read the widget as "m07 Photo" (static
    text, no button); its double tap there did nothing, and its moves
    forward went on to "After m07".
  - Not measured: a keyboard on Android and iOS; TalkBack; any other way
    VoiceOver could activate it, such as a double tap held as a long
    press, or the actions rotor.
- WCAG: 2.1.1 Keyboard, on the web.
- What happens: the widget opens on a long press. As above, a keyboard
  in Chromium cannot reach it, and VoiceOver's double tap on the iOS
  simulator did not open it.
- Effect: on the web the actions in a `CupertinoContextMenu` are out of
  reach of a keyboard user unless the app offers them elsewhere; whether
  a VoiceOver user can open it another way is not known.
- Reproduce: the probe's m07 (`docs/evidence/probes/c14/probe.dart.txt`).
- Workaround: offer the same actions another way, such as a menu button.
  Not built as an example.
- Upstream issue: not searched yet (D25).

## FL-790

**No toolbar role: `SemanticsRole` has no `toolbar`, the `AppBar` is no container on the web, and a named `Semantics` container is a group.**

- Status: Confirmed, Flutter 3.47.5. SDK source read: the `SemanticsRole`
  enum (`dart:ui`, `semantics.dart`) has no toolbar value, and no widget
  of the framework sets a role for a toolbar: `AppBar` gives its bar
  `Semantics(container: true)` and nothing more (`material/app_bar.dart`),
  and `NavigationToolbar` sets no semantics. Reproduced by C16's web tests
  (`web_tests/c16_toolbar.spec.js`, "no element has the toolbar role" for
  each example, and "the toolbar's name"), in Chromium. Found in C16.
- WCAG: 4.1.2 Name, Role, Value.
- What happens:
  - On the web, an `AppBar` whose `actions` are three `IconButton`s
    (C16 `good-material`) is no element of its own: Chromium's tree has
    its title as text and its buttons as buttons, with no container
    between them and no name for the group.
  - A `Semantics(container: true, explicitChildNodes: true, label:)` round
    the buttons (C16 `good-widgets`) is `role="group"`, named by the
    label, with the buttons in it. No parameter of `Semantics` makes it a
    toolbar; `role:` takes only the values of `SemanticsRole`.
  - No element of any C16 example has `role="toolbar"`, so a screen
    reader on the web never says "toolbar", and its commands that list
    or move between toolbars find none. VoiceOver on macOS in Chromium
    said "Note actions group" for `good-widgets`' named group, and
    nothing of a toolbar in any example
    (`docs/evidence/C16/voiceover-web.md`).
  - Android and iOS have no toolbar role for an app to set either (an
    Android View's `Toolbar` is a class name TalkBack does not speak, and
    iOS has no toolbar trait), and the C16 TalkBack and VoiceOver
    transcripts say no role for the group. The gap is the web's.
- Effect: a screen reader user on the web is not told that the controls
  form a toolbar, nor how to move in it; with the group, they are told
  only that the controls are a group, and its name.
- Workaround: none within the SDK for the role. The closest is
  `good-widgets`' named group. An `HtmlElementView` with a native toolbar
  (D32) cannot hold Flutter's own buttons.
- Flutter has not added a toolbar role yet.
- Upstream issue: not searched yet (D25).

## FL-791

**A toolbar is not one Tab stop: no parameter makes a group of controls one stop with the arrow keys between them, and on the web the arrow keys scroll unless the app maps them.**

- Status: Confirmed, Flutter 3.47.5, by C16's web tests
  (`web_tests/c16_toolbar.spec.js`: "Tab stops on Back, each button, then
  Save" for `good-material`, `good-widgets` and `bad-unnamed`; "the arrow
  keys do not move focus" for `good-material` and `bad-unnamed`; "the
  arrow keys move between the buttons" for `good-widgets`), in Chromium.
  SDK source read: `WidgetsApp`'s default shortcuts on the web map the
  four arrow keys to `ScrollIntent` (`widgets/app.dart`,
  `_defaultWebShortcuts`), and on Android and iOS to
  `DirectionalFocusIntent`; `FocusTraversalGroup` orders the stops in a
  group and does not merge them. Found in C16.
- WCAG: 2.1.1 Keyboard (the toolbar is reachable; the single stop is APG's
  and MDN's pattern, not a WCAG requirement).
- What happens:
  - Tab stops on every button of a toolbar, in an `AppBar`'s `actions`
    and in a `FocusTraversalGroup` alike: Back, Copy, Share, Print, then
    Save after the toolbar. APG's toolbar is one Tab stop, the arrow keys
    moving among its controls; MDN's toolbar role page says the same.
  - On the web the arrow keys do nothing to focus in an `AppBar`'s
    actions: focus stayed on Share for Right and Left. With a
    `Shortcuts` that maps Left and Right to `DirectionalFocusIntent`
    round the group (`good-widgets`), they move between the buttons, as
    they do by default on Android and iOS.
- Effect: a keyboard user on the web has to Tab through every control of
  a toolbar to get past it, and arrow keys, which the toolbar pattern
  tells them to use, do nothing unless the app maps them.
- Workaround: for the arrow keys, the documented `Shortcuts` to
  `DirectionalFocusIntent` (C16 `good-widgets`, a custom solution). For
  the single stop, none within the SDK: it would take a hand-built roving
  focus, switching `canRequestFocus` or `skipTraversal` on each button,
  which this project does not build (framework widget first).
- Flutter has not added a roving focus for a group of controls yet.
- The same in F14 (2026-12-19), for a list from which several items can be
  chosen, where APG's listbox is one Tab stop with Up and Down between its
  options: each item, a `CheckboxListTile` or a `ListTile`, is a Tab stop
  of its own, and on the web the arrow keys do nothing (F14's web test:
  Tab stops on each item then Order; ArrowDown, ArrowUp, Home and End move
  nothing and choose nothing, Tab and Space being the control). Off the
  web Up and Down move between the items, as F14's widget tests and the
  Android and iOS key tests drive them. A roving focus for the list would
  be hand-built, which F14 does not build.
- The same in C07 (2026-12-24) for a tab list, which APG also makes one
  Tab stop ([FL-852](#fl-852)).
- Upstream issue: not searched yet (D25).

## FL-792

**An `AppBar`'s actions, and any group of controls with no focus scope of its own, let the arrow keys leave at their ends: `DirectionalFocusIntent` goes to the nearest control in the screen's scope, not only in the group.**

- Status: Confirmed, Flutter 3.47.5, by C16's widget test "good-material:
  Left from the first button goes out of the toolbar" (as Android and as
  iOS) and its Android test `leftFromTheFirstButtonLeavesTheAppBarsToolbar`.
  The workaround is confirmed by C16's widget test "good-widgets: the arrow
  keys stop at both ends, and Tab and Shift+Tab leave the toolbar" (as
  Android and as iOS), its web test "good-widgets: the arrow keys move
  between the buttons and stop at both ends, and Tab and Shift+Tab leave",
  its Android test `theArrowKeysStopAtTheEndsOfTheGroupAndTabLeavesIt`, and
  its iOS test of the same name. SDK source read: `DirectionalFocusAction`
  asks the traversal policy for the nearest focusable node in the
  direction within the nearest focus scope, and at the scope's edge
  follows the scope node's `directionalTraversalEdgeBehavior`
  (`focus_traversal.dart`, `_onEdgeForDirection`); a `FocusTraversalGroup`
  is not a scope, and `AppBar` puts none round its actions. Found in C16,
  narrowed after Codex's round 1 review, which pointed to
  `directionalTraversalEdgeBehavior`.
- WCAG: 2.1.1 Keyboard; APG's toolbar keeps the arrow keys in the toolbar
  (wrapping at the ends is optional).
- What happens: Left on Copy, the first of an `AppBar`'s actions
  (`good-material`), went out of the toolbar: to Save, below it, in the
  widget test and on the Android emulator (Pixel 10a, Android 17), at its
  own size and at CI's 320 by 640, density 160. Before the scope was added,
  `good-widgets`, a `FocusTraversalGroup` alone, did the same in the
  widget test and on the web, to the screen's Back; on the emulator it
  stayed on Copy, as nothing there was wholly to its left. Where the keys
  land depends on what else is on the screen and where.
- Effect: a keyboard user who presses an arrow key once too often leaves
  the toolbar for a control elsewhere on the screen.
- Workaround, in the SDK: a `FocusScope` round the group, with a node
  made with `FocusScopeNode(traversalEdgeBehavior:
  TraversalEdgeBehavior.parentScope, directionalTraversalEdgeBehavior:
  TraversalEdgeBehavior.stop)`. In C16 `good-widgets` the arrow keys then
  stop on Copy and on Print, and Tab and Shift+Tab still leave the group,
  to Save and to Back, on Android, iOS and the web. `stop` is the node's
  default for the arrow keys; `parentScope` is not the default for Tab,
  which is `closedLoop` and would trap Tab in the group. `AppBar` has no
  parameter for this: its actions would need the same scope put round
  them by the app.
- The same in C07 (2026-12-24): on Android and iOS Right on the button in
  an open panel goes to a tab of the `TabBar` above it (C07's probe,
  fixtures p02 and p08). Left on the first tab goes to the screen's Back
  button in a window 800 wide, where the example is centred and Back's
  middle is left of the tab; at a phone's width it stays on the tab (C07's
  widget tests, "Left on the first tab goes to ...").
- Upstream issue: not searched yet (D25).

<!-- FL-800 to FL-899: Wave 8, navigation and complex components. Entries in this range go below, in id order. -->

## FL-800

**No parameter sets the adjust step of a slider without `divisions`: a screen reader's step and an arrow key are a fixed 5% or 10% of the range, whatever the values mean.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Asserted by I07's widget
  test "FL-800" as Android and as iOS, written to fail when the step
  changes, and heard in the I07 probe (`docs/evidence/probes/i07/`, p11).
  Framework source read: `material/slider.dart` (`_semanticActionUnit`,
  `_adjustmentUnit`) and `cupertino/slider.dart`.
- WCAG: 4.1.2 Name, Role, Value (a value the user can set can be set by
  assistive technology) and 2.1.1 Keyboard.
- What happens: `Slider` moves by one division, or, with no `divisions`, by
  5% of its range, 10% on iOS and macOS, for the increase and decrease
  actions and for the arrow keys; `CupertinoSlider` by one division or 10%.
  `divisions` is the only parameter that sets the step, and it also makes a
  drag snap to the same steps. There is none for a slider that is dragged
  freely and stepped by a suitable amount.
- Measured on a slider with the numbers and the wording of Flutter's sample
  for `semanticFormatterCallback`, from 20 to 330 read in whole dollars
  with no `divisions`, whose `onChanged` keeps the exact value (p11): from
  20 one step goes to 35.50 as Android and to 51 as iOS. TalkBack says "36
  dollars" for 35.50, and VoiceOver on iOS "51 dollars". The sample itself
  rounds in its `onChanged`, so there it is 36.
- Effect: a screen reader or keyboard user cannot reach most of the values a
  drag can. Where the app rounds to a coarse value the step can round back
  to where it was, and then these users cannot change it at all (I07
  `bad-stuck-step`).
- Workaround: always give `divisions`, chosen so that one step is one
  meaningful unit (with `divisions: 310` the same slider goes to 21, then
  22). The drag then snaps to those units too. None through the
  widget's parameters for a slider that has to be dragged freely; adjust
  actions written by hand round it were not tried.
- Reproduce: `/t/I07/bad-stuck-step`; `Slider(min: 20, max: 330, ...)` and
  one swipe up.
- Upstream issue: not searched yet (D25).

## FL-810

**`ReorderableListView` and `ReorderableList` move an item by dragging it, or by actions that only assistive technology on Android and iOS is offered: no button, no key, nothing on the web, and nothing announced.**

- Status: Confirmed, Flutter 3.47.5, on every platform: I13's
  `bad-actions-only`, a `ReorderableListView` as it comes, in the widget,
  web, Android and iOS tests. Source read: `widgets/reorderable_list.dart`,
  `_wrapWithSemantics`, gives each item `customSemanticsActions` (Move to
  the start, Move up, Move down, Move to the end), and nothing in either
  list's file makes a button, a shortcut or an announcement.
- WCAG: 2.5.7 Dragging Movements; 2.1.1 Keyboard; 4.1.3 Status Messages.
- What happens: an item moves by a long press and drag (Android, iOS), by a
  handle (a desktop, or a browser on one), or by a drag listener the app
  adds. Assistive technology on Android and iOS is offered the four actions,
  only those that apply to the item: heard with TalkBack and VoiceOver.
  Switch Control, Full Keyboard Access, Voice Control and Switch Access were
  not measured. They are not in a web page (FL-022). Nothing
  on the screen moves an item with single taps, Tab reaches no item, and no
  key moves one. After a move the list says nothing of the new place.
- Effect: someone who cannot drag, and uses no assistive technology that
  offers the actions, cannot reorder the list at all, nor can anyone with a
  keyboard alone; on the web nobody can without dragging.
- Workaround, in the SDK: the app adds its own buttons, which call the same
  code as `onReorderItem`, and a live region with the new place: I13's
  `good-material` and `good-cupertino`. Buttons inside the rows lose keyboard
  focus as the row moves (FL-813, and on the web whatever the key), so these
  are below the list.
- Upstream issue: not searched yet (D25).

## FL-811

**A reorderable list puts its Move actions on a node round each item: an item with a node of its own, such as a `RadioListTile` or a `Card`, leaves them on a node with no name.**

- Status: Confirmed, Flutter 3.47.5: the I13 widget tests "FL-811", as
  Android and as iOS, and on an Android 17 emulator and the iOS 27 simulator
  in the I13 probe (d19, `docs/evidence/probes/i13/`). Source read: `widgets/reorderable_list.dart`
  wraps each item in `Semantics(container: true, customSemanticsActions:)`,
  which has no label: the item's text joins it only if the item makes no
  node of its own.
- WCAG: 4.1.2 Name, Role, Value.
- What happens: with a `ListTile` or a `Row` as the item, the row is one node
  with its text and the actions. With a `RadioListTile` (which merges itself),
  a `ListTile` in a `Card`, or any `MergeSemantics`, the row is two nodes: one
  with the name and no action, and one round it with the four actions and no
  name.
- The nearest tiles with a radio button in them go wrong the other way:
  `ListTile(leading: Radio())`, and a `CupertinoListTile` with an `onTap`
  and a `CupertinoRadio`, keep the actions beside the name, but the radio
  button is a node of its own with no name.
- Effect: measured with TalkBack (`android-talkback.md`, d19): it reads the
  `RadioListTile`'s trail without "Actions available", which it says on a
  trail that is one node (e01), and says nothing at all when its focus is
  put on the outer node (whether a swipe stops there was not measured).
  VoiceOver on iOS does stop there (`ios.txt`, "VO d19 walk"): each trail is
  two stops, "Actions available" with no name, then "Mill path, Button, Not
  selected" with no actions.
- Workaround, in the SDK: an item that makes no node of its own. I13's
  `good-material` is a `Row` of a `Radio`, a `Text` and a handle, and
  `good-cupertino` a `CupertinoListTile` with no `onTap`; the tap on the
  name is a `GestureDetector` with `excludeFromSemantics: true`. Each row is
  then one node: name, radio button, state and actions.
- Upstream issue: not searched yet (D25).

## FL-812

**`Draggable`, `LongPressDraggable` and `DragTarget` give a screen reader and the keyboard nothing.**

- Status: Confirmed, Flutter 3.47.5: I13's `bad-drag-only` in the widget,
  web, Android and iOS tests (`Draggable` and `DragTarget`).
  `LongPressDraggable` by source only: `widgets/drag_target.dart` uses
  semantics in one place, to leave the dragged copy out of the tree, for all
  three.
- WCAG: 2.5.7 Dragging Movements; 2.1.1 Keyboard; 4.1.2 Name, Role, Value.
- What happens: a `Draggable` is whatever its child is, with no action, no
  role and no focus; nothing says it can be dragged, or where to. A
  `DragTarget` is not in the tree either. `SemanticsRole.dragHandle` exists
  and is not implemented (`semantics/semantics.dart` maps it to
  `_unimplemented`, read in the source, not tried).
- Effect: only a pointer that drags can move anything.
- Workaround, in the SDK: a control that does the same move and says what it
  moves and where to, as I13's `good-widgets` ("Move Lake loop to
  Saturday").
- Upstream issue: not searched yet (D25).

## FL-813

**A `ReorderableList` builds the rows that change places again unless their keys are `GlobalKey`s: a button in them loses keyboard focus to the last control used outside them, often another row's button.**

- Status: Confirmed, Flutter 3.47.5, on every platform: I13's
  `bad-focus-lost` in the widget, web, Android and iOS tests, each written to
  fail when focus stays. Source read: `widgets/reorderable_list.dart` keys
  each row with the item's key and its index (`_ReorderableItemGlobalKey`),
  so a row at a new index is a new element, and everything in it is built
  again, its focus nodes too.
- WCAG: 2.4.3 Focus Order.
- What happens: with a `ValueKey` on the row, a local key as in
  `ReorderableListView`'s own samples, Enter on "Move Fern walk up" moves
  Fern walk. Both rows that changed places are built again, with their
  buttons, and Flutter gives focus to the last control that had it outside
  them, "Move Lake loop down". The next Enter moves Lake loop.
- What does not fail: a `ReorderableListView` with the same rows keeps focus
  in the button off the web, as it wraps each item in a `GlobalKey` of its
  own; so does a `ReorderableList` whose rows have a `GlobalKey`
  (`docs/evidence/probes/i13/flutter_test.txt`, d01 and d04).
- On the web a `GlobalKey` is not enough, and that part is the browser's:
  an element that is moved in the page loses focus, in plain HTML as well
  (`web_focus_round1.txt`, the lines "html": a list item moved with
  `insertBefore` leaves focus on `body`).
- A screen reader loses its place too: after the button's click action
  TalkBack's focus, and after a double tap VoiceOver's cursor on iOS, go to
  the first control on the screen, Back (I13's `talkBackWalk` and `testVoiceOverSpeech`).
- On the web VoiceOver can lose its place as well. Before the engine takes the
  pressed button's element out of the page it gives DOM focus to
  `flutter-view`, the element round the whole page (`semantics.dart`,
  `SemanticsObject.dispose`, calls `safeRemoveSync`; source read), and then to
  the next control, about 6 ms later in headless Chromium (order asserted by
  I13's web test). In I13's four recordings (macOS 27, Chromium)
  VoiceOver was heard at the top of the page, on Back, in six of nine
  attempts, and in four of those the status line's new text was not heard;
  in two attempts it said "group" first (`docs/evidence/I13/voiceover-web.md`,
  the fourth; `docs/evidence/probes/i13/web-voiceover-first-recording.md`,
  `web-voiceover-second-recording.md` and `web-voiceover-third-recording.md`).
- Effect: a keyboard user who presses twice moves two things, and a screen
  reader user has to find the item again.
- Workaround, in the SDK: buttons outside the rows, which never move (I13's
  good examples), and a `GlobalKey` on each row of a `ReorderableList`, so
  that a control left in the row, such as `good-cupertino`'s radio button,
  keeps its place in Flutter's focus history.
- Upstream issue: not searched yet (D25).

## FL-814

**After one of a reorderable list's own Move actions the moved item's semantics node is a new one on Android and iOS; TalkBack's focus goes to the top of the screen, and where VoiceOver's cursor goes was not measured.**

- Status: Confirmed, Flutter 3.47.5. The new node, on Android and iOS: the
  I13 widget tests "FL-814", run as each, where the moved trail's node has a
  new id and a trail that did not move keeps its own. TalkBack's focus: on an
  Android 17 emulator, I13's `talkBackWalk` and the probe
  (`docs/evidence/probes/i13/android-talkback-markers.txt`).
- Cause, source read (`widgets/reorderable_list.dart`): the node with the
  actions is one the list puts round the item, in an element whose key
  includes the item's index (`_ReorderableItemGlobalKey`), so it is new after
  a move whatever key the item has. A `GlobalKey` on the row
  ([FL-813](#fl-813)) keeps the row's own widgets, not this node.
- WCAG: 2.4.3 Focus Order.
- What happens: TalkBack's focus is on a trail, and its action Move down is
  performed. TalkBack says the new place, from the app's live region, and
  then reads the first control on the screen, where its focus has gone: the
  app bar's Back. The control, the same node's click action, leaves its focus
  on the trail. Measured in a `ReorderableListView` as it comes, in one with
  radio buttons, and in a `ReorderableList`.
- Effect: to move the same item one place more, a TalkBack user has to find
  it again from the top of the screen.
- Not measured: where VoiceOver's cursor goes on iOS, since its actions
  cannot be performed from a UI test (`XCUIVoiceOverService` has no call for
  it).
- Workaround: none found with the list's parameters. I13's buttons below the
  list do not move, and the status line says the new place.
- Upstream issue: not searched yet (D25).

## FL-815

**On the web, asking again for keyboard focus on a control whose element lost the browser's focus changes nothing: Flutter's keys work, the browser's focus stays on the page.**

- Status: Observed, Flutter 3.47.5, in Chromium, in the I13 probe
  (`docs/evidence/probes/i13/web_focus_round2.txt`, fixtures d17 and d18).
  Engine source read: `lib/_engine/engine/semantics/focusable.dart`,
  `changeFocus` returns at once when the value it is given is the last one it
  set, and the browser's own blur does not change that value.
- WCAG: 2.4.3 Focus Order.
- What happens: a button in a row of a reorderable list is pressed, the row
  moves, and the browser takes focus off its element, as it does in plain
  HTML (FL-813; that part is not Flutter's). Where the app then calls
  `requestFocus()` on the button's node after the frame (d17), Flutter's
  focus is on the button and its keys work: a second Enter moves the row
  again. But `document.activeElement` stays `body`. In plain HTML `focus()`
  after the move does bring focus back (`web_focus_round1.txt`). Called at
  once, before the frame (d18), it changed nothing.
- Not the same as [FL-664](#fl-664), [FL-674](#fl-674) and
  [FL-676](#fl-676), where Flutter's focus and the browser's part for other
  reasons.
- Effect: a repair that looks right with a keyboard leaves a screen reader
  with no place in the page.
- Workaround, in the SDK: do not move the control that has focus (I13's good
  examples). Not tried: taking focus off the node and giving it back in a
  later frame.
- Upstream issue: not searched yet (D25).

## FL-816

**On a desktop, a browser included, `ReorderableListView`'s default drag handle is drawn over the end of each item, on top of a `ListTile`'s trailing button.**

- Status: Confirmed, Flutter 3.47.5: the I13 widget test "FL-816", on the
  three desktop platforms. Source read: `material/reorderable_list.dart` puts
  the item and the handle in a `Stack`, the handle 8 px from the end, where
  the theme's platform is Linux, macOS or Windows, which a browser on a
  desktop reports. No room is made for it.
- WCAG: 2.5.8 Target Size (Minimum) is the nearest.
- What happens: a `ListTile` with an `IconButton` as its `trailing` has the
  handle over the button. What a click there does was not measured.
- Workaround, in the SDK: `buildDefaultDragHandles: false` and a
  `ReorderableDragStartListener` in the row, as I13's `good-material`.
- Upstream issue: not searched yet (D25).

## FL-817

**A `CupertinoRadio` that is not chosen is under 3:1 on a light page and on a dark one, and in dark mode its `inactiveColor` is painted at 14% to 29%.**

- Status: Confirmed, Flutter 3.47.5: the I13 widget tests "FL-817", by the
  pixels painted on the app's own pages. Source read: `cupertino/radio.dart`.
- WCAG: 1.4.11 Non-text Contrast.
- What happens: by default it is a white disc with a 0.3 px line round it
  (`Color.fromARGB(255, 209, 209, 214)`, 1.5:1 on white by calculation), so on
  a light page only the chosen radio button can be seen. In dark mode the disc
  is painted at 14% (top) to 29% (bottom) of its colour, and nothing in it
  reaches 3:1 there either. `inactiveColor` alone repairs the light page. On
  the dark one it is painted at 14% to 29% as well: 1.25:1 to 1.52:1 with this
  app's `outline` colour, which is 5.87:1 when opaque.
- Workaround, in the SDK: `inactiveColor`, a colour that is 3:1 on the page,
  and a `CupertinoTheme` with `Brightness.light` round the radio button alone:
  the painter then draws the colour opaque in both modes. The chosen radio
  button changes with it: its blue is the light mode's, 4.62:1 on the dark
  page, and a little weaker while it is pressed, 3.52:1. I13's `good-cupertino`, with widget tests of the painted pixels in
  light and dark, at rest, with focus, chosen and pressed; the radio button's node is
  as without it. `/t/F08/good-cupertino` uses the default and is not changed
  here.
- Upstream issue: not searched yet (D25).

## FL-820

**No scroll view takes keyboard focus, and none has a parameter for it.**

- Status: Confirmed, Flutter 3.47.5. Asserted by I14's widget tests
  "FL-820: no scroll view takes keyboard focus", for a
  `SingleChildScrollView`, a `ListView`, a `GridView`, a
  `CustomScrollView`, a `PageView`, a `ListView` in a `Scrollbar`, a
  `NestedScrollView`, a `DraggableScrollableSheet`, a `ListWheelScrollView`
  and an `InteractiveViewer`, each written to fail when Tab stops on one;
  and with real keys on I14 `bad-text-box` by its web, Android and iOS
  tests. Framework source read: `widgets/scroll_view.dart`, `widgets/scrollable.dart`,
  `widgets/page_view.dart`. Found in the I14 probe
  (`docs/evidence/probes/i14/`, fixture `b1`).
- WCAG: 2.1.1 Keyboard, for a part that scrolls and holds no control
  (ACT rule 0ssw9k). 2.4.3 and 2.4.7 are what Android's Compose reference
  cites for making every scrolling part a stop.
- What happens: Tab goes from the control before the box to the control
  after it. The scroll keys go to the scroll view round the control that
  has focus, which is the page, never the box (FL-821). Compose has
  `Modifier.focusable()` for this and HTML `tabindex="0"`; and Chromium
  makes any scroller with nothing focusable in it a stop by itself.
- Measured the same on Android (Android 17 emulator, hardware keys through
  `uinput`, `android.txt`) and iOS (iOS 27.2 simulator, `ios.txt`): Tab
  passed the box, and no scroll key moved it from any stop. On the same
  emulator a native `ScrollView` holding only text was a Tab stop, and
  Page Down, Down and End scrolled it.
- V06 `good-scrolling-table` without buttons, as merged in wave 5, at 320
  by 640 on Android: 58 of its pixels were out of view, and no key moved
  it, with focus nowhere or on Back, the only stop on that screen.
- On Android the box's node says `isFocusable` all the same, as every
  scroll view's did in the probe, though Tab never stops on it.
- In Chromium the engine's element for the box is such a scroller (an
  unnamed `role="group"` with `overflow: scroll`), and the browser does
  stop on it, but only when Flutter has no stop left after it: Flutter
  moves focus itself on Tab and lets the browser have the key only at its
  last control. Measured: the box of text as the last thing on a page
  (fixture `b9`) took the browser's focus on the Tab after the last
  control, with nothing drawn to show it, and then scrolled with the
  browser's own keys. With a button after it (`b1`, `bad-text-box`) it
  was never reached. WebKit did not stop on `b9`'s box. V06's
  `good-scrolling-table` without buttons, as merged in wave 5, ended its
  page and was reached this way in Chromium at 360 pixels wide, and
  scrolled with the Right arrow. Not a workaround: it depends on what
  follows, on the browser, and shows nothing.
- Effect: someone who uses a keyboard reads the first lines of a box that
  holds only text in a scroll view, and no more.
- Workaround: none as a parameter of a scroll view. What I14 uses:
  - The text as the screen's primary scroll view, on a screen of its own
    (I14 `good-material`, `good-cupertino`).
  - Controls that belong in the box, near enough to each other that the
    keys reach all of the text between them (I14 `good-controls-inside`).
  - The box made as tall as its text, so that the page scrolls.
- What V06 uses, for a table: buttons outside the part that scrolls, which
  move its `ScrollController` (`good-scrolling-table`).
- Not scroll views, but widgets of the SDK that take focus and move a box
  of text. Each was put between two buttons, with the same text in a plain
  scroll view (`b1`) as the control: Tab passed that one, and no key moved
  it. What the app's author can use, for a box of plain text alone:
  - On Android and iOS a read-only `TextField` with `maxLines`: every line
    with the keys, focus that can be seen, and all of the text read. Its
    costs: the text is one stop and one utterance, with nothing inside it
    to stop at, and it holds plain text only, no headings and no controls.
    Tab leaves the caret at the end of the text unless the field's
    controller has a selection, and then the first arrow key goes to the
    end. With a `TextEditingController` whose `selection` is at the start,
    the arrow keys and Page Down go through the text from its first line
    (widget tests on both key maps, `field_caret.txt`; the phones were run
    without it).
  - On the web none of them: each lacks something, below. An app that also
    runs on the web needs controls in the box or a screen of its own for
    the text.
- On the web, in Chromium and WebKit with the same results (fixtures
  and `web5.txt`, `web6.txt` in `docs/evidence/probes/i14/`; what VoiceOver
  on the web says was not measured for any of them):
  - `SelectionArea` inside the box's scroll view (`b4`). With focus on it
    Page Down and Page Up moved the box to its end and back, 126 of its 158
    pixels at a time, so every line was shown; the arrow keys, Home and End
    did not move it. All of its text is in the page. Focus shows nothing on
    the screen, and the page is not told of it: the browser's focus stayed
    on the control before (Chromium, `web1.txt`), as `SelectableRegion`
    gives its focus with `includeSemantics: false`
    (`widgets/selectable_region.dart`, lines 1983 to 1985), and the region has no role or name.
    Taking focus threw the box to its end, 674 of 674 pixels, so a reader
    starts at the last line. It is two stops of Tab. They came after the
    button that follows the box, and between the two buttons when the box
    was in a `FocusTraversalGroup` (`b4g`).
  - A read-only `TextField` with `maxLines` (`f3`). One stop, which shows
    that it has focus, and Page Down and Page Up brought every line into
    view, 115 of 144 pixels at a time. Its text is not in the page until it
    is first focused ([FL-632](#fl-632)). A read-only `CupertinoTextField`
    (`f4`) does the same; focus changed no pixel of it.
  - `SelectableText` with `maxLines` and a `focusNode` of the app's (`f1`;
    without the `focusNode`, `f2`, Tab passes it). One stop, and Page Down
    and Page Up brought every line into view, 96 of 120 pixels at a time.
    Focus changed no pixel, with `showCursor: true` neither, and its
    element is an empty, disabled text field ([FL-245](#fl-245)).
  - None is an I14 example. A border drawn by the app while the
    `SelectionArea`'s `focusNode` has focus is possible, is hand-built, was
    not tried, and would not repair the missing browser focus.
- On the phones (Android 17 emulator and iOS 27.2 simulator, hardware keys,
  the same fixtures and control; `android5.txt`, `android-talkback5.md`,
  `ios5.txt`, `focus_pixels5.txt`):
  - A read-only `TextField` (`f3`). One stop of Tab, with its outline and
    label changed by focus. The arrow keys brought every line into view and
    back. TalkBack and VoiceOver read its label and all eight parts of the
    text as one utterance, in one stop, and said no role: the engine gives a
    read-only field neither Android's `EditText` class
    (`io/flutter/view/BaseRoleConfigurator.java`, lines 159 to 165) nor
    iOS's text input object (`accessibility_bridge.mm`, line 269). Asserted
    by I14's widget test "FL-820: a read-only TextField".
  - `SelectableText` with a `focusNode` (`f1`) and a read-only
    `CupertinoTextField` (`f4`): the same keys and the same reading. Focus
    changed no pixel of the box, and they have no name.
  - On Android the page keys move these fields' caret, and Tab leaves the
    caret at the end of the text: the first Page Down went to the end, and
    in `SelectableText` Page Up passed over a line (140 in a box of 120).
    On iOS's key map the page keys move the text by 80% of the box (widget
    tests, `text_keys.txt`; XCUITest cannot send them).
  - `SelectionArea` in the scroll view (`b4g`). One stop; taking focus threw
    the box to its end, and changed no pixel of it. On Android Page Up and
    Control with an arrow moved it. On iOS no key XCUITest can send did,
    Command with an arrow included; on iOS's key map Page Up and Page Down
    move it (widget tests, `selection_area.txt`). Screen readers said the
    same as without it, in the same stops: TalkBack all eight parts,
    VoiceOver's moves the two in view (FL-823).
- `Focus` round the text, with a ring drawn by hand (`b8`), took focus and
  the keys moved the box, with the same order and the same jump to the end.
  It is a hand-built control, which would also need a role and a name on
  the web, and is not used.
- C17 Carousel meets the same with `PageView` (FL-463) and `CarouselView`.
- Upstream issue: not searched yet (D25).

## FL-821

**A scroll key goes only to the nearest scroll view round the focused control, whichever way that one scrolls, and is used up there even when it moves nothing.**

- Status: Confirmed, Flutter 3.47.5. Asserted by I14's widget tests
  "FL-821: a scroll key goes to the nearest scroll view only" and by its
  web tests (`good-sideways-cards`: Page Down does not move the page;
  `good-controls-inside`: at the end of the box Page Down does not go on
  to the page), each written to fail when the key goes on. Framework
  source read: `widgets/scrollable_helpers.dart`. `ScrollAction` takes
  `Scrollable.maybeOf` for the focused control, and only when there is
  none the route's `PrimaryScrollController`; a key for the other axis
  gives an increment of 0 (`ScrollAction.getDirectionalIncrement`), and the
  action counts as done either way. Found in the I14 probe (fixtures `b2`,
  `b3`).
- WCAG: none failed by itself: the page can be scrolled with focus on a
  control outside the inner view. With no such control it is 2.1.1.
- What happens:
  - With focus on a button in a sideways row, Page Down, Page Up, Up and
    Down (the last two on the web) do nothing, to the row or to the page.
  - With focus in a box that is at its end, Page Down does nothing. An
    HTML scroller at its end lets the key go on to the page (measured in
    Chromium with a plain page).
  - In Chromium Home and End are not among Flutter's keys. The browser
    handles them and moves the nearest view round the focused control that
    scrolls up and down: from a sideways row they moved the page to its end
    and back, and in a box the box. With focus outside the scroll view, as
    on Back in I14 `good-material`, they moved nothing (`web1.txt`).
  - The same on Android (`android.txt`): with focus in a sideways row Page
    Down moved nothing, and in a native `HorizontalScrollView` it scrolled
    the page.
  - With focus on a control in no scroll view, such as an app bar's Back
    button, the key goes to the primary scroll view. A vertical scroll
    view is that by default on Android and iOS, and not in a desktop
    browser or on a desktop platform (`ScrollView.primary`,
    `PrimaryScrollController`): there the keys do nothing until focus is
    inside the view, or `primary: true` is set.
- Effect: a keyboard user finds that Page Down has stopped working, and
  has to Tab out of the inner view to get it back.
- Workaround: `primary: true` on the scroll view that fills a screen (I14
  `good-material`, `good-cupertino`; measured with focus nowhere, on Back
  and on Done). For the inner view: none as a parameter. An app can map
  the keys itself with `Shortcuts` and `Actions`; not built.
- Upstream issue: not searched yet (D25).

## FL-822

**On iOS a tap on the track of a `Scrollbar` or a `CupertinoScrollbar` moves nothing.**

- Status: Confirmed, Flutter 3.47.5: asserted by I14's widget test "FL-822:
  Material's and Cupertino's scrollbars on iOS", with `RawScrollbar` as the
  control, written to fail when the framework changes; seen on the iOS
  27.2 simulator in the I14 probe (`docs/evidence/probes/i14/`, fixtures
  `t1` to `t4`, `ios2.txt`); and read in the framework source.
- WCAG: 2.5.7 Dragging Movements, where the bar is the only way to scroll
  that is not a drag.
- What happens: a sideways row under a `Scrollbar` that is always shown, a
  `Scrollbar` with `interactive: true` and `trackVisibility: true`, and a
  `CupertinoScrollbar`. Taps at eleven heights from 1 to 41 points above
  the control under the row left each at its start. In the same test run
  the same taps on a `RawScrollbar` paged the row, by 322 and then 321
  points.
- Cause: on iOS `Scrollbar` builds a `CupertinoScrollbar`, which does not
  take `interactive` or `trackVisibility` from it, and
  `CupertinoScrollbar` answers a tap on the track on every platform but
  iOS, on purpose ("On iOS, tapping the track does not page towards the
  position of the tap")
  (`packages/flutter/lib/src/material/scrollbar.dart`,
  `packages/flutter/lib/src/cupertino/scrollbar.dart`).
- On Android (`android.txt`) the track paged on `RawScrollbar`,
  `CupertinoScrollbar` and `Scrollbar(interactive: true)`, and not on a
  `Scrollbar` with only `thumbVisibility`: `interactive` is off there
  unless it is set.
- Effect: someone who can tap and not drag has no way to move the row by
  its bar.
- Workaround: `RawScrollbar` with `thumbVisibility`, `trackVisibility` and
  `interactive` true, whose track pages on every platform. I14
  `good-sideways-cards` uses it; its iOS, Android and web tests tap the
  track.
- Upstream issue: not searched yet (D25).

## FL-823

**On iOS, VoiceOver's move forward through XCTest leaves out what is wholly out of view in a Flutter scroll view.**

- Status: Observed: moving forward through `XCUIVoiceOverService` in the
  iOS 27.2 simulator, Flutter 3.47.5. A person's own swipe on a device was
  not checked, and neither was VoiceOver's three-finger scroll, which has
  no call in XCTest. The engine source is written to scroll to a hidden
  element (below), so this may be the test service and not what a person
  meets.
- WCAG: none claimed. If a person's swipe did the same, 1.3.2 Meaningful
  Sequence and 2.1.1 Keyboard would need looking at.
- What happens (I14 probe, `docs/evidence/probes/i14/ios2.txt`): eight
  parts of text in a box 160 high.
  - In a `SingleChildScrollView` and in a `ListView`, moving forward read
    parts 1 and 2 and went on to the button after the box. Moving back
    from that button entered the box at part 2, the last in view, not at
    part 8.
  - A drag left part 3 whole in view and the edges of parts 2 and 4.
    Moving forward read parts 2 and 3 and not 4: the box had scrolled to
    show part 2 whole, which took part 4 out of view. Moving back read
    parts 3 and 2.
  - The parts left out were in XCUITest's tree, with an empty frame
    (0 by 0). In the `ListView`, parts further down were not in the tree
    at all, not being built yet (FL-011).
  - A UIKit scroll view with the same text, through the same calls in the
    same test run, was read to its end, all eight parts, and scrolled as
    it went. Its parts out of view had their real frames.
  - A screen of text does the same: I14 `good-material` was read down to
    the last part in view, then Done.
- What the engine source says: a node marked hidden stays an element
  (`SemanticsObject.mm`, `isFocusable`), it is scrolled to when it takes
  VoiceOver's focus (`accessibilityElementDidBecomeFocused`), and
  `accessibilityScrollToVisible` is answered. Its `accessibilityFrame` is
  the superclass's, not its place on the page, which fits the empty frame
  seen. Whether the empty frame is why the move leaves it out was not
  tested.
- The boundary: what is partly in view when the move is made is read, and
  the view scrolls to show it whole (part 2 above). C07
  `good-scrollable-icons`, a `TabBar(isScrollable: true)` wider than the
  screen, had its fifth and last tab read (C07's VoiceOver recording on
  iOS). Laid out in a widget test at the size of that simulator's screen, 18 of the tab's 88 points are inside
  the bar at the start, and its node is not marked hidden
  (`docs/evidence/probes/i14/c07_tab.txt`). I14's own walks
  read cards and parts that the edge cuts.
- Not the same as FL-855 (C07): there VoiceOver makes one stop with no
  speech on the scroll view itself, and nothing is left out. Both are met
  in one walk: in every I14 example VoiceOver stops with no speech before
  the first part, reads the parts in view, and leaves out the rest.
- Seen before: S08 `bad-lazy-list` (FL-011) and V14 `good-notice-below`
  and `bad-notice-over-list`, whose iOS transcripts end at the last item
  in view: the trails left out are the ones marked hidden in `hidden.txt`. No committed iOS VoiceOver transcript was found that reads an
  element which began out of view: the examples laid out at 402 by 874
  with something hidden are in `hidden.txt`, and I04 scrolls to the end
  before its walk.
- Not so on Android: TalkBack's "next" command, sent with its keyboard
  shortcut, read all eight parts of the same box and scrolled it, as in a
  native `ScrollView` (`android-talkback-markers.txt`).
- Effect: a VoiceOver transcript made this way proves what is in view and
  says nothing about the rest.
- Workaround: none looked for in the app, since a person's swipe was not
  shown to need one. Not tried: `cacheExtent`, or keeping the frames of
  hidden nodes. I14's VoiceOver test asserts the parts in view, and that
  the walk stops short, so that a change is noticed.
- Upstream issue: not searched yet (D25).

## FL-824

**Apple's Full Keyboard Access has nothing to stop on in a Flutter scroll view that holds only text.**

- Status: Confirmed (source read), Flutter 3.47.5; its effect not measured.
  Read, not run: the engine's
  `SemanticsObject+UIFocusSystem.mm` gives iOS an item that can take focus
  for a node that has a tap action and is not hidden (`canBecomeFocused`),
  and none for a scroll view (`FlutterSemanticsScrollView` answers no); and
  the iOS reference says that
  with Full Keyboard Access a scroll view cannot be scrolled unless a
  control that takes focus is in it or after it
  ([Scroll Views](https://github.com/cvs-health/ios-swiftui-accessibility-techniques/blob/main/iOSswiftUIa11yTechniques/Documentation/ScrollViews.md)).
  The I14 probe did not turn it on: the simulator's setting was left as it
  was, and I01 found that with it on no key XCUITest types reaches the app.
- WCAG: 2.1.1 Keyboard.
- What is known: I14's good examples scroll with a hardware keyboard while
  Full Keyboard Access is off, which is iOS's default; its iOS tests drive
  that. With it on, iOS takes Tab and the arrow keys for itself before
  the app.
- Effect: not measured. I14 `good-material` and `good-cupertino` have a
  control after the text, which is the arrangement the reference asks for;
  whether iOS then scrolls a Flutter view was not run.
- Workaround: none tried, as nothing was run with it on.
- Upstream issue: not searched yet (D25).

## FL-825

**On the web a control cut by the edge of its scroll view has an element only as wide as the part in sight, so its text wraps in it, hangs out below, and takes the clicks meant for what is under it.**

- Status: Observed, Flutter 3.47.5, Chromium and WebKit (Playwright), in
  the I14 probe (fixture `t5`, `web4.txt`). No example has it: I14's web
  tests assert that no card of `good-sideways-cards` has text hanging out
  of its element or is lifted, at 320, 390 and 768 pixels.
- WCAG: none by itself; a click that does something other than what is
  drawn under the pointer is a failure of whatever was meant.
- What happens: six cards, each a `ListTile` with two lines of text, in a
  sideways `RawScrollbar`. With 10 pixels of the sixth card in sight, its
  element was 10 by 64 and its text, wrapped to that width, 126 high, with
  `overflow: visible` and `pointer-events: all`. A click on the
  scrollbar's track 18 pixels under that sliver went to the card: it took
  focus and the row did not move. The same click 15 pixels to the left
  moved the row.
- The text also gives the row's element vertical room, so FL-564 follows:
  every card's element was lifted 42 pixels away from the card drawn.
- Effect: a scrollbar, or a button, just under a sideways row works or
  not depending on where the row has been scrolled to.
- Workaround, in the SDK: text that cannot wrap in a sliver, such as a
  one-word name, and room under the row (I14 `good-sideways-cards`).
- Upstream issue: not searched yet (D25).

## FL-826

**Tab scrolls only towards the end and Shift+Tab only towards the start, so in a view that was scrolled away from focus they leave the next control with focus out of sight.**

- Status: Confirmed, Flutter 3.47.5. Asserted by I14's widget tests, on
  the Android and iOS key maps, with the names "FL-826: with the callback
  on neither group" and "on the box" (written to fail when Flutter changes
  it). Measured in Chromium and WebKit
  (`docs/evidence/probes/i14/web7.txt`), on the Android emulator and in the
  iOS simulator with the default put back in I14's examples
  (`docs/evidence/probes/i14/default_policy_phones.txt`), and on this app's
  own page layout, before it had the callback, in a widget test as macOS
  (`docs/evidence/probes/i14/page_tab_after_scroll.txt`). Found by I14's
  Android test at 320 by 640, which did not find focus on the next button.
  Framework source read: `widgets/focus_traversal.dart`,
  `widgets/scroll_position.dart`.
- WCAG: 2.4.7 Focus Visible. The control has focus and an indicator, and
  neither is on the screen.
- What happens: someone scrolls with the mouse's wheel, the everyday way,
  or with Page Down, and then presses Tab. Focus goes to the control after
  the one that had it, which has been scrolled away, and the view does not
  move. In I14 `good-controls-inside` without the workaround, 320 by 640:
  with the box scrolled to its end, the next three presses of Tab each
  gave focus to a button above the view; with it back at its start, four
  presses of Shift+Tab each gave it to one below. The keys and the wheel
  gave the same. In the sideways row, scrolled with the wheel, the next
  three cards were wholly out of view and the fourth cut to 80 of its 200
  pixels, both ways.
- Why (source read): the default `requestFocusCallback` calls
  `Scrollable.ensureVisible` with `keepVisibleAtEnd` for Tab and
  `keepVisibleAtStart` for Shift+Tab. The first scrolls only when the
  control ends below the view's end, the second only when it starts above
  its start. A control on the other side is left where it is.
- Where: any `Scrollable`, up and down or sideways, and a whole page as
  well as a box on it.
- Effect: a keyboard user does not see where they are, and Enter presses
  something they cannot see.
- Workaround, in the SDK: `requestFocusCallback`, a documented parameter of
  `ReadingOrderTraversalPolicy`, on a `FocusTraversalGroup`. The callback
  gives focus and calls `Scrollable.ensureVisible` with both policies, the
  end first and the start second, so that a control taller than the view
  shows its start (`focusInView` in I14's examples; asserted by I14's
  widget, web, Android and iOS tests, both directions). It brings in what
  has focus. For a Material button on a phone that is the drawn button, 40
  high, and up to 4 of the empty room above or below it that makes its
  touch target 48 can stay out of view.
- **It calls the pair twice.** Each call goes once through every scroll
  view round the control, from the inside out, under one policy. With the
  pair called once, the start policy moved the box and so pushed the
  control down past the end of the page's view, which nothing checked
  again: Tab from Save Booking at 320 by 568 with 200% text, with the box
  at its end and the page at its start, showed 0 of Save Boarding's 80
  pixels. I14's widget test of that state, both directions, compares focus
  with the box's view and the page's. Twice is enough for a box on a page;
  a third scroll view round them was not measured.
- **It must be on the group round the page and on every group inside it.**
  A press of Tab uses the policy of the group that focus is in: the
  callback on the box's group alone does not help focus come into a
  scrolled box from outside, and on the page's group alone it does not
  help between two controls in the box (I14's widget tests "FL-826").
- In this app: I14's two examples have it on their own groups, where it
  also scrolls the page round the box. The app has one like it (`focusInView`
  in `lib/app/widgets.dart`) on the group in the body of `PageScaffold`, the
  page round every example, and on a group round its `Navigator`, for focus
  that comes from the app bar or goes round. It keeps Flutter's default in
  three cases: between controls in a group that an example has of its own;
  on the dialogs and screens that examples open, which are not on a
  `PageScaffold`; and while a view inside the page is moving, because the
  pair pulled back a tab's panel or a slide on its way. Asserted by
  `test/app/page_scaffold_tab_test.dart`. Tab about 20 ms after a Page Down,
  while the page itself is moving, still ends out of sight.
- Not run: other browsers; a wheel on the phones, where the box was
  scrolled with the keys and the row with taps on its track; the arrow
  keys, which move focus by direction and use the same callback.
- Upstream issue: not searched yet (D25).

## FL-827

**In Chromium, when VoiceOver reads the text of a scroll view that holds no control, keyboard focus goes to the page's body; with focus put there by script and VoiceOver off, no key scrolls until the next Tab.**

- Status: Observed, Flutter 3.47.5, in the Chromium of Playwright 1.65.0 on
  macOS 27.2.1, in two halves that were measured apart. Where focus goes
  was recorded with VoiceOver on (`docs/evidence/I14/voiceover-web.md`, and
  `docs/evidence/probes/i14/web-voiceover-first-recording.md`, which found
  it). What the keys do from there was measured with VoiceOver off and
  focus put there by script, and is asserted by I14's web tests "FL-827" on
  `good-material` and `good-cupertino`, each written to fail when a key
  scrolls from there: that would be good news. The two together, the scroll
  keys pressed with VoiceOver on, were not measured.
- WCAG: 2.1.1 Keyboard, if the scroll keys do nothing with VoiceOver on
  either, which is expected and was not measured. The text is not lost to
  someone who listens: VoiceOver reads it.
- What happens, with VoiceOver: focus is on Back, and VoiceOver's cursor
  goes on from the heading to the text. When it has read the first part,
  and still when it has read the second, focus is on the page's body, on
  each of I14's `good-material`, `good-cupertino`, `bad-text-box` and
  `bad-own-controller`. Focus had left Back in all 16 attempts of the two
  recordings, four on each example. The four of the second name the body on
  both parts. The 12 of the first say only that focus was on no control;
  the page snapshots in Playwright's error files show the body on the
  second part.
- Not in WebKit, where focus stayed on Back in the same examples, and not
  in I14 `good-controls-inside`, whose box has buttons: there focus stayed
  on the button VoiceOver came from, in both browsers.
- What the keys do from that state, put there by script and without
  VoiceOver (`docs/evidence/probes/i14/focus_off_back.txt`), on
  `good-material` and `good-cupertino`:

  | Focus on | Down, Page Down, Space | End |
  | --- | --- | --- |
  | Back | scroll the text | nothing |
  | the scroll view's own element | scroll the text | goes to the end |
  | `flutter-view`, the element round the page | scroll the text | nothing |
  | the page's body | nothing | nothing |

  One press of Tab or Shift+Tab brings the keys back. Where it lands
  depends on how focus was lost: from Back, on the scroll view's element
  or on `flutter-view`; from the scroll view's element, on Done or on
  Back.
- Cause: not known. One way that gives the same end was reproduced without
  VoiceOver, and is not shown to be the cause: with focus on the scroll
  view's element, one move of the pointer makes the engine set the
  element's overflow to hidden for half a second
  (`_temporarilyDisableBrowserGestureMode` in `semantics/semantics.dart`,
  `_updateCssOverflow` in `semantics/scrollable.dart`). It can then have no
  focus, Chromium moves focus to the body, and it does not come back.
- Effect, expected and not measured: someone who listens with VoiceOver and
  then presses Page Down finds that nothing happens until they press Tab.
  Someone who uses only a keyboard is not
  touched while they read: they come to the body only by pressing Tab past
  the last control on the page.
- Workaround: none for a scroll view that holds only text. Focus stayed
  where the view had a control in it (I14 `good-controls-inside`). With
  VoiceOver off one press of Tab brings the keys back; with it on that is
  expected and was not measured.
- Not covered: the scroll keys and Tab with VoiceOver on; other screen
  readers; Chrome itself.
- Related: [FL-820](#fl-820), no scroll view takes focus;
  [FL-821](#fl-821), where a scroll key goes.
- Upstream issue: not searched yet (D25).

## FL-830

**On the web a `NavigationBar` is a list of tabs with no tab panels.**

- Status: Confirmed, Flutter 3.47.5, Chromium. Found in the I15 probe
  (`docs/evidence/probes/i15/`, p01 to p03). Asserted by
  `web_tests/i15_navigation_structure.spec.js` ("a NavigationBar's roles")
  and I15's widget tests of the same name, written to fail when the roles
  change. Framework source read: `material/navigation_bar.dart` builds
  `Semantics(role: SemanticsRole.tabBar)` round `Semantics(role:
  SemanticsRole.tab)` for each destination itself.
- WCAG: 1.3.1 Info and Relationships.
- What happens: `role="tablist"` with a `role="tab"` for each destination,
  `aria-selected` true on the current one and false on the others. Nothing
  has `role="tabpanel"`, no tab has `aria-controls`, and none has
  `aria-current`.
- What is asked: APG's tabs pattern gives each tab a `tabpanel` it
  controls. WCAG technique ARIA26 marks the current item of a navigation bar
  with `aria-current`; on a tab `aria-selected` is the right attribute
  (MDN), so that part follows from the tab role and is no gap of its own.
- Effect: a screen reader user is told of tabs, and there is no panel to
  go to. Name, place and state are right.
- `NavigationBar` has no parameter for a role: the roles are inside the
  widget. An app could put `SemanticsRole.tabPanel` round its page; that
  would call every screen of the app a tab panel, and was not tried.
- `BottomNavigationBar` does not have this gap (p13, p14): its destinations
  are in no tab list, and the current one has `aria-current="true"`. It has
  gaps of its own ([FL-831](#fl-831), [FL-550](#fl-550)).
- Upstream issue: not searched yet (D25).

## FL-831

**On the web a `NavigationBar`'s destinations are tabs, and a `BottomNavigationBar`'s, a `NavigationRail`'s and a `NavigationDrawer`'s are buttons, named "Home Tab 1 of 3" in no tab list: none of the four gives links.**

- Status: Confirmed, Flutter 3.47.5, Chromium. Found in the I15 probe
  (`docs/evidence/probes/i15/`, p01, p04, p11, p13, p14). For
  `NavigationBar` asserted by `web_tests/i15_navigation_structure.spec.js`
  ("a NavigationBar's roles"). For all four asserted on the SDK alone by
  I15's widget tests ("none of four navigation widgets gives links
  (FL-831)"), written to fail when one does. Framework source read:
  `material/navigation_bar.dart`, `bottom_navigation_bar.dart`
  (`Semantics(button: true)`), `navigation_rail.dart` and
  `navigation_drawer.dart`; none sets `link` or takes an address.
- WCAG: none claimed. A button that opens a screen has a name and a role.
- What is asked: MDN's `nav` is "a section of a page whose purpose is to
  provide navigation links", and Flutter's own documentation of
  `SemanticsRole.navigation` says "A region of a web page that contains
  navigation links". WCAG
  technique ARIA11 is less strict: "navigational elements (usually links)".
  A plain HTML `nav` of links was run beside the probe
  (`nav_control.html`).
- What happens: inside the navigation landmark there are three tabs, or
  three buttons, and no link. None has an address.
- The words "Tab 1 of 3" are part of the button's name in a
  `BottomNavigationBar`, a `NavigationRail` and a `NavigationDrawer`, on
  the web as on Android. The web has no tab list there, so the name speaks
  of a tab that no role backs. In a `NavigationBar` the web leaves the words
  out: the tab is named "Home".
- Workaround: none. No parameter of these widgets gives a link.
- A link flag given by hand (I15's probe, Chromium, `probe_link.dart.txt`,
  `web_link.txt`): `Semantics(link: true, linkUrl:)` round a
  `NavigationRailDestination`'s label (l01), a
  `NavigationDrawerDestination`'s label (l02) or a
  `BottomNavigationBarItem`'s icon (l03) lands on the destination's own
  node.
  - The destination becomes an `a` with the `href`, and a link in Chromium's
    tree. Its name ("Orders Tab 2 of 3") and `aria-current` stay.
  - It is a Tab stop, and Enter and Space open the destination in the app,
    which stays at its address.
  - A mouse click, or the `click()` a screen reader makes, leaves the app:
    the browser loads the link's address as a new document. Without the flag
    (l05 to l07) both open the destination in the app.
  - In a `NavigationBar`, the same round a destination's icon changes
    nothing: it stays a tab (l04).
  - No example does it: a role given to a control by hand is a custom
    solution ([custom-solutions.md](custom-solutions.md)), so it does not
    lift this limitation.
- An app that builds its destinations itself can make each a link as C03
  does; that is a custom solution ([FL-221](#fl-221)), and was not built. A
  native `nav` of links in an `HtmlElementView` was not tried; it would be a
  web-only workaround (D32), never a good example.
- A breadcrumb trail has the same gap: its crumbs should be links, and
  Flutter's widgets give buttons ([FL-221](#fl-221), I16).
- Upstream issue: not searched yet (D25).

## FL-840

**Flutter has no breadcrumb widget, and no widget sets the navigation role or the list roles.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Framework source read
  (`packages/flutter/lib`): the word "breadcrumb" is nowhere in it, and
  `SemanticsRole.navigation`, `list` and `listItem` are named only in the
  semantics layer that defines and checks them
  (`src/semantics/semantics.dart`), in no widget. What an app has to add is
  asserted by I16's widget tests ("the trail") and
  `web_tests/i16_breadcrumb.spec.js`.
- WCAG: none by itself. An app that lays out crumbs in a `Row` or a `Wrap`
  and adds nothing gives a screen reader buttons and a text, and nothing that
  says they are a trail: 1.3.1 Info and Relationships (I16
  `bad-no-landmark`).
- What is asked: the APG's Breadcrumb pattern and WCAG technique G65 have a
  navigation landmark with a label, a list in it, and links.
- What happens: Material and Cupertino have parts and no whole. The buttons,
  the separators and the line wrapping are widgets; the landmark, its name,
  the list and its items are `Semantics` that each app has to know of.
- Workaround, in the SDK, for all but the links: `Semantics(role:
  SemanticsRole.navigation, label: 'Breadcrumb', container: true,
  explicitChildNodes: true)` round `Semantics(role: SemanticsRole.list)`
  round a `Wrap` whose children are each `Semantics(role:
  SemanticsRole.listItem, explicitChildNodes: true)` (I16 `good-material` and
  `good-cupertino`). These are documented properties, used as their
  documentation says. On Android and iOS the roles do less
  ([FL-019](#fl-019), [FL-310](#fl-310), [FL-311](#fl-311)). For the links
  see [FL-221](#fl-221).
- Upstream issue: not searched yet (D25).

## FL-850

**On Android and iOS a `TabBar`'s tab has no role, and neither the bar nor a `TabBarView`'s panel has one; a `NavigationBar`'s destination is a button.**

- Status: Confirmed, Flutter 3.47.5, Android 17 emulator and iOS 27
  simulator. Found in the C07 probe (`docs/evidence/probes/c07/`: `TabBar`
  p01, p02, p08; `NavigationBar` p10). For `TabBar` asserted by
  `C07TabsTest.eachTabHasItsNameAndStateButNoRole` and
  `C07TabsUITests.testEachTabHasItsNameAndStateButNoRole`, written to fail
  when a role is given. For `NavigationBar` asserted by I15's widget tests
  ("what a screen reader comes to, in order"),
  `I15NavigationStructureTest.eachScreenInTheTreesOrder`,
  `I15NavigationStructureUITests.testEachScreensDestinationsInTheirOrder`
  and I15's TalkBack and VoiceOver walks, whole utterances.
  Framework source read: `material/tabs.dart` gives `SemanticsRole.tabBar`,
  `tab` and `tabPanel`; `material/navigation_bar.dart` gives `tabBar` and
  `tab`, and also `button: true`.
- What happens, `TabBar`: Android has a plain `android.view.View` named
  "Overview", "Tab 1 of 3", with the selected state, no role description,
  and no collection on it or round it. iOS has the same label and the
  selected trait; XCUITest reads the tab as neither a button nor a tab, and
  finds no tab bar. The name, place and state are right; the role is
  missing.
- What happens, `NavigationBar`: the same, but each destination is an
  `android.widget.Button` on Android and a button on iOS.
- What the screen readers say: VoiceOver on iOS, "selected Overview Tab 1 of
  3" for a `TabBar`, with "Button" after it for a `NavigationBar`; a native
  `UITabBar` in the same app, "Tab Bar selected Overview Tab 1 of 3". So on
  iOS what is not heard is "Tab Bar", and the place is. TalkBack says
  "selected. / Overview Tab 1 of 3" for a `TabBar`, with "Button" after it
  for a `NavigationBar`. Native views given a tab's role description and
  collection info by hand (probe n02) are "selected. Overview. Tab. 1 of 3.
  In list. 3 items": the role and the list are what is missing. (A
  `TabHost`'s tab, an old native widget, has no role either: "selected.
  OVERVIEW", n01.)
- The panel: no role on either platform. A name given to it
  ([FL-853](#fl-853)) is a node of its own, before the content
  ([FL-320](#fl-320)).
- Not a fix: `Semantics(button: true)` inside a tab's child makes the tab a
  button on both platforms (widget tests, p05: the button flag;
  `android.widget.Button`; VoiceOver on iOS "selected Overview Tab 1 of 3
  Button"). A button is not a tab, so no example does it. `SemanticsRole` is
  the documented way to give a role, and Flutter gives it already.
- Tried for the group, in one shape: `role: SemanticsRole.list` on the
  `Semantics(container: true)` round the visible label and the bar (C07's
  probe, second round, `android-list-talkback.md`, q01 to q06). On Android
  the container becomes an `android.widget.ListView`, and TalkBack says
  "Project Fern / List" on it, but on the tabs only what it says without the
  role, "selected. / Overview Tab 1 of 3", with no "In list" before or after,
  in a fixed bar, a scrolling one that fits and one wider than the screen.
  A container with the same role round three text buttons (q05, q06) is
  heard: "Overview / Button. In list Project Fern", then "Out of list Project
  Fern". In q01 to q03 the container has one child, the bar, because the
  label is merged into it; in q05 and q06 it has three. TalkBack's published
  source (`CollectionState.java`, `shouldEnter`, read at commit 229212f; the
  emulator has 17.0.0.889642762, not checked to be the same code) does not enter a list that has
  no collection information ([FL-311](#fl-311)) and one child or fewer,
  which would explain all six. A container with a second child
  (`explicitChildNodes: true`, the label a node of its own, so that the list
  has no name) was not tried, and is not proposed: its items would be the
  label and the bar, a list of two, and not the tabs. On iOS XCUITest's
  elements and VoiceOver's speech are the same with the role and without
  (`ios-list.txt`).
- WCAG: 4.1.2 (role).
- On the web the roles are given: `tablist`, `tab` with `aria-selected`,
  `tabpanel`. VoiceOver on macOS, in Chromium
  (`docs/evidence/C07/voiceover-web.md`), says "Overview selected tab, 1 of
  3", "Activity tab, 2 of 3" and "Files tab panel", and "selected" when a
  tab is opened. It announces no tab list ([FL-851](#fl-851)).
- The same in I15, whose `good-navigation-bar` is a limitation on Android
  for it and for [FL-550](#fl-550): the Compose reference asks that a
  navigation bar's items announce list semantics, and a `NavigationBar`'s
  are in no list. I15's probe tried the list role in more shapes
  (`docs/evidence/probes/i15/android-list-talkback.md`, whose ids are its
  own). `role: SemanticsRole.list` on a container was heard only where the
  list's node has more than one child in the tree, be they the controls
  (q06, q07, q11) or list items that hold them (q05). Round a bar that is a
  node of its own, as the tab bar role makes a `NavigationBar`, the list has
  one child, that node, and TalkBack does not say "In list": so with a
  `NavigationBar`, inside a navigation landmark, outside one, and with a
  name (q01, q02, q04), and with a `NavigationRail` (q09), whose node has no
  role, as with the `TabBar` above. Round a `BottomNavigationBar`, whose
  destinations are the list's own children, it does (q07, q11): "Orders Tab
  2 of 3", "Button. In list".
- Upstream issue: not searched yet (D25).

## FL-851

**On the web a `TabBar`'s and a `NavigationBar`'s tab list has no name, and no parameter gives it one.**

- Status: Confirmed, Flutter 3.47.5, Chromium. Found in the C07 probe
  (`docs/evidence/probes/c07/`, fixtures p01, p06, p07, p10, p18). Asserted
  by `web_tests/c07_tabs.spec.js` ("an unnamed tab list, in a group named
  "Project Fern", holds a tab for each section") and C07's widget tests,
  written to fail when the list gets a name. For `NavigationBar` asserted by
  `web_tests/i15_navigation_structure.spec.js` ("a NavigationBar's roles").
  Framework source read:
  `material/tabs.dart` and `material/navigation_bar.dart` each build
  `Semantics(role: SemanticsRole.tabBar, explicitChildNodes: true)`
  themselves, with no label.
- What happens: `role="tablist"` with no `aria-label` and no
  `aria-labelledby`. A `Semantics(label:)` put round the bar, with or
  without `container: true`, does not land on it: it is a `role="group"` of
  its own, named, with the unnamed list inside (p06, p07).
- What is asked: APG's tabs pattern gives the `tablist` a name, by
  `aria-labelledby` where a label is visible, else `aria-label`.
- What C07 does: the visible label and the bar are in one
  `Semantics(container: true)`, which the label's text names, so the list is
  in a named group (p18). The list itself stays unnamed, and is a
  limitation. The same shape as `RadioGroup`'s, [FL-046](#fl-046).
- What VoiceOver says on macOS, in Chromium
  (`docs/evidence/C07/voiceover-web.md`): "Overview selected tab, 1 of 3
  Project Fern group" when the open tab takes focus, and "Project Fern
  group" on the move back from it. The name comes from the group round the
  list; no tab list is announced.
- Off the web there is no tab list to name ([FL-850](#fl-850)).
- The same in I15, where the list is in a navigation landmark, also with no
  name: there is only one.
- Upstream issue: not searched yet (D25).

## FL-852

**Each tab of a `TabBar` and each destination of a `NavigationBar` is a Tab stop of its own; on the web the arrow keys, Home and End do not move between them.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the C07 probe
  (`TabBar`: p01, p08; `NavigationBar`: p10). For `TabBar` asserted by C07's
  widget tests ("Tab stops on each tab, then in the panel; the arrow keys
  move without opening; Home and End do nothing", as Android and as iOS),
  `web_tests/c07_tabs.spec.js`, the four Android tests
  `C07TabsTest.tabStopsAndArrowKeysIn...` and
  `C07TabsUITests.testTabStopsAndArrowKeys`. For `NavigationBar` asserted by
  I15's widget tests ("keyboard", as Android and as iOS),
  `web_tests/i15_navigation_structure.spec.js` ("keyboard"),
  `I15NavigationStructureTest` and `I15NavigationStructureUITests`; Left on
  its first destination was measured in the C07 probe's widget tests alone
  (`more.txt`).
- What happens, the same in both widgets: Tab stops on every tab in turn,
  whichever is open, then goes on past the bar. On Android and iOS Left and
  Right move focus from tab to tab and open nothing, and Home and End do
  nothing. Right on the last tab and Left on the first stay there where no
  control lies further that way: at a phone's width, driven for C07's
  `TabBar`s in the widget tests, on the emulator and in the simulator. Where
  one does, focus leaves the bar ([FL-792](#fl-792)): in a window 800 wide
  Left on the first tab goes to the screen's Back button (widget tests).
  They never go round, as APG's do. On the web the arrow keys, Home and End do
  nothing: focus stays on the tab. Space and Enter open the tab with focus
  on every platform, and focus stays on it.
- What is asked: APG's tabs pattern makes the tabs one Tab stop, on the open
  tab, with the arrow keys moving between them and going round at the ends;
  Home and End are optional. A plain HTML version of the pattern, run beside
  the probe in the same browser, does all of it (`tabs_control.html.txt`).
- Effect: every tab is still reached and opened from the keyboard, so 2.1.1
  is met. A keyboard user presses Tab once for each tab to get past the bar,
  and a user who knows the pattern finds that the arrow keys do nothing.
- No parameter changes it. A roving focus and `Shortcuts` written round the
  widget would be a hand-built keyboard (framework widget first); not built.
- The same cause as in a `SegmentedButton` ([FL-681](#fl-681)) and a toolbar
  ([FL-791](#fl-791)): each control is a stop, and on the web the app's
  default shortcuts give the arrow keys to scrolling. On Android and iOS an
  arrow key can also leave the panel for the bar ([FL-792](#fl-792)): in the
  widget tests Right or Left on the panel's button went to a tab (p02,
  p14).
- The same in I15, for the destinations of a `NavigationBar`.
- Upstream issue: not searched yet (D25).

## FL-853

**A `TabBarView`'s panel is not named by its tab and nothing ties the two; a page that does not scroll is merged into the panel's own node.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the C07 probe
  (p01 to p04, p14 to p16). Asserted by C07's widget, web, Android and iOS
  tests (`bad-panel-merged`; "good-material: the panel is named by
  aria-label, not aria-labelledby, and has no tabindex"; "no tab has
  aria-controls"). Framework source read: `material/tabs.dart` wraps each
  page in `Semantics(role: SemanticsRole.tabPanel, child: child)`, with no
  label, `explicitChildNodes`, or link to its tab.
- What happens with a page put straight in: its heading and texts become the
  panel node's label, and the heading's level the node's. On Android and iOS
  that is one long heading; on the web a `tabpanel` named by all the text,
  with no heading in it, since the element's role is `tabpanel`, which
  VoiceOver reads as one stop, "Shared files Garden plan, 2 pages. Seed
  list, 1 page. tab panel" (`docs/evidence/C07/voiceover-web.md`). Buttons
  stay apart. The same merge as in a `Card` ([FL-269](#fl-269)).
- A page in a scroll view (`SingleChildScrollView`) is not merged, but its
  panel has no name (p01).
- Workaround, in the SDK: `Semantics(label: <the tab's name>,
  explicitChildNodes: true)` round each page. The label lands on the panel's
  node, and the parts stay apart, whether the page scrolls or not (C07's
  good examples; p02, p14). VoiceOver on the web then says "Files tab
  panel", "heading level 3 Shared files" and "Garden plan, 2 pages." in
  turn.
- Not met, on the web: the panel has `aria-label`, not an `aria-labelledby`
  pointing at its tab; no tab has `aria-controls` (neither `TabBar` nor
  `TabBarView` has a parameter for it); and the panel is no Tab stop, which APG
  asks for when its content does not begin with something focusable.
- Not tried: `Semantics(controlsNodes:)` inside a tab, which might give
  `aria-controls` if it is set in the update that builds the panel
  ([FL-266](#fl-266)). Nothing gives `aria-labelledby`.
- WCAG: 1.3.1 (the merge).
- Upstream issue: not searched yet (D25).

## FL-854

**`CupertinoTabBar` takes no keyboard focus from Flutter's Tab key, and its tabs have no role.**

- Status: Confirmed, Flutter 3.47.5, all platforms. Found in the C07 probe
  (p11). Asserted by C07's `bad-cupertino-tab-bar`: the widget and web tests
  "Tab never reaches a tab",
  `C07TabsTest.badCupertinoTabBarIsNeverReachedByTab` and
  `C07TabsUITests.testBadCupertinoTabBarIsNeverReachedByTab`, each with the
  panel's button, which Tab does reach, as the positive control. Framework
  source read: `cupertino/bottom_tab_bar.dart` builds each tab as a
  `GestureDetector` in `Semantics(selected:, hint:)`, with no focus node and
  no role.
- Effect: Flutter's Tab key cannot reach another tab, so 2.1.1 fails on
  Android and the web, and on iOS unless Full Keyboard Access reaches the
  tabs (not verified, below).
- A screen reader's focus is lost when a tab is opened: the bar wraps only
  the open item in an `IconTheme` and a `DefaultTextStyle`
  (`_wrapActiveItem`), so the item is built anew and its semantics node is
  replaced (C07's widget test "the node of a tab that is opened is
  replaced", with `TabBar`, whose node is kept, as the control). In the
  probe TalkBack's focus and VoiceOver's on iOS both went to the screen's
  Back button, which each read; with a `TabBar` they stayed on the tab. On
  the web the opened tab's element is replaced too: VoiceOver on macOS, in
  Chromium (`docs/evidence/C07/voiceover-web.md`), said "no action
  available button" at the press, though the tab opened, and one move back
  read the page's title, not the tab before; with a `TabBar` it said
  "selected", and the move back read the tab before.
- iOS's Full Keyboard Access is not verified: it is a setting of the
  system's, off by default, with a focus of its own. In the simulator, with
  it on, no key from XCUITest reached the app (I01's probe,
  `docs/evidence/probes/i01/README.md`), so it was not tried again for this
  bar. The engine's source, read there, says that it moves over every node
  that has a tap action, which these tabs have.
- The tree: a name, the selected state, and the hint "Tab 1 of 3"; no focus
  action. On Android a plain `android.view.View` named "Overview, Tab 1 of
  3", which TalkBack says as "selected. / Overview, / Tab 1 of 3"; on iOS
  the label "Overview", and VoiceOver says "selected Overview Tab 1 of 3".
  On the web each is `role="button"` with `aria-current` ([FL-006](#fl-006),
  [FL-201](#fl-201)), no `tabindex`, and no tab list round them; VoiceOver
  says "Overview Tab 1 of 3 current item button".
- No parameter changes it. The same gap as `CupertinoListTile`'s
  ([FL-400](#fl-400)).
- Upstream issue: not searched yet (D25).

## FL-855

**In the iOS simulator VoiceOver stops with no speech on some scroll views that scroll: a scrollable `TabBar`, a `ListView`, a `SingleChildScrollView` and a `CarouselView`, but not a `PageView`.**

- Status: Observed, Flutter 3.47.5, iOS 27.2 simulator, with
  `XCUIVoiceOverService`. Not measured with VoiceOver's own gestures or on
  a device. Asserted by `C07TabsUITests.testVoiceOverSpeech`
  (`good-scrollable-icons`), and by the VoiceOver walks of V14
  (`good-notice-below`, `bad-notice-over-list`), S08 (`bad-lazy-list`),
  V06 (`bad-scroll-row`), I14 (all six examples) and C17 (`good-material`,
  `bad-tappable-slides`).
- What happens: a `TabBar(isScrollable: true)` with more tabs than fit has
  one stop with no speech between the group's name and the first tab
  (`docs/evidence/C07/voiceover-ios.md`). With tabs that fit
  (`good-material`) there is none. The same stop is before a `ListView`
  that scrolls (S08), a sideways `SingleChildScrollView` (V06) and an
  upright one taller than its box (V14). C17's probe heard it before a plain
  sideways `SingleChildScrollView` and before a `CarouselView`, finite and
  endless, and heard none before a `PageView`, in a plain fixture and in
  C17's `good-widgets`.
- What the engine's source says (`FlutterSemanticsScrollView.mm`,
  `isAccessibilityElement`): while VoiceOver runs, a scroll view is an
  element only if it has a label; otherwise it is one when its content is
  larger than its frame. The second rule fits the stops, but by it a
  `PageView`, whose content is larger than its frame too, should have one,
  and it has none. So the cause is not settled.
- Effect: one swipe more, on a stop that says nothing. The names after it
  are read as usual.
- No example works round it: a label on the scroll view would be a stop
  that speaks, not the absence of one.
- Upstream issue: not searched yet (D25).

## FL-860

**Nothing can say "carousel" or "slide": no role description in the framework, and no such role.**

- Status: Confirmed, Flutter 3.47.5. Asserted by C17's web test "neither
  group has a role description; plain HTML's have (FL-860)", written to
  fail when one is there. Sources read: `SemanticsProperties` in
  `semantics/semantics.dart`, whose texts are a label, a value, an
  increased and a decreased value, a hint, a tooltip, the hints of the tap
  actions and an identifier; and the web engine's sources, in which the
  word `roledescription` is not found. Found in the C17 probe
  (`docs/evidence/probes/c17/`, `web.txt`).
- WCAG: none by itself. A carousel is a group and not a control, so 4.1.2
  does not ask for its role; APG's carousel pattern does.
- What happens: APG gives the carousel's container `role="region"` or
  `role="group"` with `aria-roledescription="carousel"`, and each slide
  `role="group"` with `aria-roledescription="slide"`. In C17's good
  examples both are `role="group"` with a name and nothing more. In
  Chromium's accessibility tree the same structure in plain HTML has the
  role descriptions "carousel" and "slide", and the app's groups have none.
- Looked for, one by one: `SemanticsRole` has `none`, `tab`, `tabBar`,
  `tabPanel`, `dialog`, `alertDialog`, `table`, `cell`, `row`,
  `columnHeader`, `dragHandle`, `spinButton`, `comboBox`, `menuBar`,
  `menu`, `menuItem`, `menuItemCheckbox`, `menuItemRadio`, `list`,
  `listItem`, `form`, `tooltip`, `loadingSpinner`, `progressBar`,
  `hotKey`, `radioGroup`, `status`, `alert`, `complementary`,
  `contentInfo`, `main`, `navigation` and `region`. `region` is APG's other
  container, without the word "carousel", and it makes a landmark of it.
  Neither `PageView` nor `CarouselView` sets a role.
- Android and iOS: Android's `AccessibilityNodeInfoCompat` has a role
  description, which Flutter has no way to set. iOS has no trait for a
  carousel, and the iOS reference's document asks for none.
- Effect: a screen reader user on the web hears a named group, and not that
  it holds slides to go through. VoiceOver in Chromium says "Next slide button
  Recipes of the week group", and on the slide "Herb omelette group"
  (`docs/evidence/C17/voiceover-web.md`).
- Workaround: none as a parameter. The word "carousel" in the name would be
  heard, but it is a name and not a role, and APG asks that the label leave
  the word out where the role description says it. Not used in C17: its
  buttons, "Previous slide" and "Next slide", and "Slide 2 of 5" say the
  word.
- Upstream issue: not searched yet (D25).

## FL-861

**`PageView` and `CarouselView` do not say how many slides there are, nor which one is shown.**

- Status: Confirmed, Flutter 3.47.5, in widget tests ("FL-861: neither
  view says how many slides it has", written to fail when a count is
  there) and in Chromium's page. Found in the C17 probe
  (`docs/evidence/probes/c17/`).
- WCAG: none by itself, if a text says it.
- What happens: the semantics node of a `PageView`, a `CarouselView` and a
  `CarouselView.weighted` has scroll actions and no `scrollChildCount`. Its
  `scrollIndex` follows the slide in Flutter's own semantics, but no
  platform is told: Android's `AccessibilityBridge.java` passes the index on
  only when there is a count, and the web and iOS engines do not use it. In
  the page nothing in a good example has
  `aria-setsize` or `aria-posinset`.
- What does have a count, tried: a `ListView` with `itemExtent`, and a
  `CustomScrollView(semanticChildCount: 5)` round a `SliverFillViewport`,
  both with `PageScrollPhysics`: after one swipe the count is 5 and the
  index 1. They are not used in C17: such a list keeps the slides beside
  the shown one built, and Tab went to the button of all five (probe
  fixture `c23`).
- Android (Pixel_10a emulator, Android 17): the list of `c23` has a
  collection of 1 by 5; `PageView` and `CarouselView` have none
  (`android-tree.txt`).
- Effect: which slide this is, and of how many, is told only if the app
  says so.
- Workaround, in the SDK: a visible text, "Slide 2 of 5", with
  `Semantics(liveRegion: true)` (C17 `good-widgets`, `good-material`).
  VoiceOver in Chromium says it when the slide changes
  (`docs/evidence/C17/voiceover-web.md`).
- Upstream issue: not searched yet (D25).

## FL-862

**`CarouselView` lays an ink well over every slide by default: each slide is a Tab stop with a tap action that does nothing, and off the web it takes the taps meant for a button in the slide.**

- Status: Confirmed, Flutter 3.47.5, in widget tests as Android and as iOS
  and in Chromium; asserted by C17's widget test "FL-862: by default a
  slide is a stop that does nothing, and its ink well takes the taps meant
  for a button in it, and the drags meant for its scroll view" and by its
  tests of `bad-tappable-slides`. Framework source read:
  `material/carousel.dart`, where `enableSplash` is true by default and
  stacks a `Material` with an `InkWell` over the slide, whose `onTap` calls
  `widget.onTap?.call(index)`: a tap action also when `onTap` is null.
  Found in the C17 probe (fixtures `c01`, `c02`).
- WCAG: 4.1.2 Name, Role, Value, and 2.4.3 Focus Order as context: a thing
  that is no control is offered as one.
- What happens, with slides of text: each has a tap action and takes
  keyboard focus, and Enter, Space and a tap do nothing. In the page it is
  `role="button"` (FL-006); off the web it has no button role (FL-401).
- With a button in the slide: off the web a tap on the button goes to the
  ink well, and the button does nothing; Tab and Enter reach it. In
  Chromium a mouse click on it did press it, and the slide was a
  `role="group"` with a Tab stop.
- With a scroll view in the slide: a finger's drag meant for it goes to the
  ink well too, and does not scroll it (widget tests).
- Effect: a screen reader or keyboard user is offered a control that does
  nothing, on every slide; on iOS a keyboard user only, since VoiceOver
  reads the slide as plain text. In Chromium VoiceOver says "button" after
  the slide's text (C17 `bad-tappable-slides`). And off the web a button in a
  slide cannot be tapped.
- Workaround, in the SDK: `enableSplash: false` (C17 `good-material`), or
  an `onTap` that does something, for a carousel whose slides are controls.
- Upstream issue: not searched yet (D25).

## FL-863

**`TabPageSelector` says "Tab 2 of 5" whatever it stands for, and its dots say nothing.**

- Status: Confirmed, Flutter 3.47.5, in widget tests ("FL-863:
  TabPageSelector says ...", written to fail when it says something else)
  and in Chromium's page. Framework source read: `material/tabs.dart`,
  where the row of dots has a `Semantics(label:)` with
  `MaterialLocalizations.tabLabel`, which `flutter_localizations`
  translates; the widget has no parameter for it. Found in the C17 probe
  (fixture `c09`).
- WCAG: 1.1.1 for the dots alone.
- What happens: the row is one text node, with no role, no action and no
  live region. A `TabPageSelectorIndicator`, one dot, has no semantics: a
  row of them says nothing (C17 `bad-dots-only`).
- Effect: under a carousel, a screen reader user hears of a tab where there
  is none, and is not told when it changes. On Android 17 and iOS 27.2 the
  row is a plain text, "Tab 2 of 5", as well (`android-tree.txt`,
  `ios.txt`).
- Workaround, in the SDK: a visible text, "Slide 2 of 5" (C17's good
  examples). `ExcludeSemantics` round the dots, with that text beside
  them, was not tried.
- Upstream issue: not searched yet (D25).

## FL-864

**`CarouselView.weighted(flexWeights: [1])` builds the next slide with no width: it is in no tree, and Tab stops on its button all the same.**

- Status: Confirmed, Flutter 3.47.5, for `CarouselView.weighted(flexWeights:
  [1])`, the form its documentation gives for one whole slide at a time;
  asserted by C17's widget test "FL-864: ...", with a `PageView` as the
  control in the same test, written to fail when the stop is gone; and
  measured in Chromium (`docs/evidence/probes/c17/`, `web_enter.txt`,
  fixture `c03`). Framework source read: `material/carousel.dart`, whose
  weighted sliver lays out children until the view is full and goes on to
  one more, whose extent is then 0.
- WCAG: 2.4.3 Focus Order, 2.4.7 Focus Visible.
- What happens: with a button in each slide, Tab goes from slide 1's button
  to slide 2's, which is drawn 0 pixels wide at the view's far edge and has
  no semantics node. Enter there presses it: slide 2 is saved while slide 1
  is shown. In Chromium the browser's focus stays on slide 1's button
  meanwhile. On Android 17 Flutter's focus is on slide 2's button too, and
  no node of slide 2 is in the tree (`android-tree.txt`).
- The other forms (`flutter_forms.txt`; view 368 and 379.4 wide): the same
  with `infinite: true` and without `itemSnapping`. With more than one
  weight (`[1, 1]`, `[7, 1]`, `[1, 7, 1]`, `[3, 2, 1]`) and with
  `itemExtent: 200` the next slide's button is a stop too, and is in view.
  With `itemExtent: double.infinity`, and in a `PageView`, there is no such
  stop.
- Effect: a keyboard user's focus is on nothing they can see, and the next
  key acts on a slide that is not shown.
- Workaround, in the SDK: `ExcludeFocus(excluding:)` round each slide that
  is not shown (C17 `good-material`), or a `PageView` (`good-widgets`).
- Upstream issue: not searched yet (D25).

## FL-865

**`CarouselView.weighted(flexWeights: [1])` works out too small an end: `animateToItem` over several slides stops short with frames of 25 ms or more.**

- Status: Confirmed, Flutter 3.47.5, for
  `CarouselView.weighted(flexWeights: [1])`, in widget tests; asserted by
  C17's "FL-865: ...", run as every platform, with a `PageView` as the
  control in the same test, written to fail when slide 5 is reached. Not
  tried on a phone. Framework source read: `material/carousel.dart`, whose
  sliver asks for `estimateMaxScrollOffset`, and `widgets/sliver.dart`
  (`_extrapolateMaxScrollOffset`), which takes the average extent of the
  children that are built; the next slide, built with no width (FL-864),
  halves it. Found in the C17 probe (`docs/evidence/probes/c17/`,
  `flutter_frames.txt`).
- Platforms: Android, and the web and the desktop on Android, Windows and
  Linux. On iOS and macOS the end is as small, but their bouncing physics
  lets the animation pass it, so slide 5 is reached, which the same test
  asserts. In Chromium slide 5 was reached at five widths (`web_end.txt`),
  but on a Mac, so that run could not show the fault.
- WCAG: none by itself; an app whose text says "Slide 5 of 5" while slide 4
  is shown gives wrong information.
- What happens: five slides end four widths away, and on slide 1 the view
  says one and a half. The end grows as the view moves, so how far it moves
  in one frame decides whether it runs into the end.
  `animateToItem(4)` from slide 1, at every one of 12 widths: with steady
  frames of 8, 16 and 20 ms it reaches slide 5; with 25, 33 and 50 ms it
  stops at slide 4, so a screen drawn 30 times a second has the fault every
  time; with 100 ms it stops at slide 3 or 2. Among frames of 16 ms one late
  one can do it: of four points in the animation, a frame of 50 ms at one of
  them, or of 100 ms at three, made it stop short.
- What is right: `animateToItem` to the next slide, with frames of up to
  50 ms; `jumpTo` over four widths, with frames of up to 100 ms; swipes, at
  505 widths in widget tests, with a finger that moves and frames of 16 ms
  (`flutter_slow_swipe.txt`), and on Android 17 (`android-swipes.txt`).
  `PageView` is right in all of them.
- The other forms, asked for slide 5 in one go: `[1, 1]`, `[1, 7, 1]` and
  `itemExtent: 200` get there at both frame lengths; `[3, 2, 1]` with frames
  of 16 ms and not of 100 ms; `[7, 1]` with neither (`flutter_forms.txt`,
  `flutter_forms_16ms.txt`). `itemExtent: double.infinity` gets there. At 43
  of 566 widths, 379.43 among them, slide 3 is still in the
  semantics tree while the view stands exactly on slide 4
  (`flutter_extent.txt`, frames of 16 ms).
- Effect: on a device that draws 30 frames a second or fewer, a button that
  goes from the first slide to the last ends on another.
- Workaround, in the SDK: `jumpTo`, one width a slide (C17
  `good-material`), or a `PageView` (`good-widgets`).
- Upstream issue: not searched yet (D25).

## FL-866

**On the web the element of a sideways `CarouselView` scrolls up and down as well: End, pressed on a button in a slide, can move that element away from the picture, and not the page.**

- Status: Confirmed, Flutter 3.47.5, for `CarouselView.weighted(flexWeights:
  [1])` in Chromium; asserted by C17's web test "at 200% text End from Save
  ... (FL-866)", with a `PageView` as the control, written to fail when the
  element no longer scrolls up and down. Engine source read:
  `engine/semantics/scrollable.dart`, which gives the element of a sideways
  scroll view `overflow-x: scroll` and leaves `overflow-y` unset, and a
  browser makes that `auto`. By the source it is so for any sideways scroll
  view that has a scroll element; only `CarouselView` was measured. A
  `PageView` has no such element.
- WCAG: none by itself; 2.1.1 as context.
- What happens, in a window of 320 by 640 with text at 200%: the slide is cut
  off by the window's edge, and what is in the element is higher than the
  element. With focus on the slide's button, End moves the element's content
  up (more than 20 pixels in the web test), while the picture and the page
  stay. A second End scrolls the page. It depends on where the slide is cut
  off: in the probe's page (`web_keys.txt`, `e01`) the first End moved the
  page.
- Effect: End seems to do nothing the first time, and until the page is
  scrolled the elements a screen reader and a pointer use are not where the
  picture shows them.
- Workaround: none as a parameter. A `PageView` (C17 `good-widgets`). C17's
  `good-material` keeps the fault, which was seen only with large text in a
  small window.
- Upstream issue: not searched yet (D25).

## FL-870

**Flutter has no chart widget: a chart is drawn, and gives assistive technology nothing until the app says what each point is.**

- Status: Confirmed (source read), Flutter 3.47.5, all platforms: no class
  in `packages/flutter/lib/src` is a chart. That a drawing alone gives
  nothing is asserted by C27's `bad-nothing-exposed` in the widget tests,
  in the web, Android and iOS trees, and in VoiceOver's walks on iOS and on
  the web.
- WCAG: 1.1.1 Non-text Content.
- What happens: the iOS reference repository's Charts technique starts from
  Swift Charts, which gives each mark an accessibility element of its own,
  and asks for a label and a value on it. In Flutter a chart is a
  `CustomPaint`, or a package built on one (none was tried: this project
  uses the SDK alone). Its painter has no semantics by default
  (`semanticsBuilder` is null), so the chart is not in the semantics tree.
- Effect: a chart drawn and left at that is silent. VoiceOver went from the
  text above it to the text below it, on iOS and on the web in Chromium and
  WebKit (`docs/evidence/C27/voiceover-ios.md` and `voiceover-web.md`,
  `bad-nothing-exposed`).
- Workaround, in the SDK: `CustomPainter.semanticsBuilder`, with one
  `CustomPainterSemantics` for each data point, whose label says its name
  and its value (C27 `good-data-points`, `good-series-shapes`), or one
  label for the whole drawing and its data in text beside it (S02
  `good-chart`).
- Upstream issue: not searched yet (D25).

## FL-871

**A chart redrawn through `CustomPainter(repaint:)` can keep the old semantics: they follow only when something else in the frame has the chart's part of the tree built again.**

- Status: Confirmed, Flutter 3.47.5. Found in the C27 probe
  (`docs/evidence/probes/c27/`, fixtures p05 to p08, p23 and p24).
  Asserted by C27's SDK-alone widget tests ("a repaint: listenable …") and
  by `bad-stale-points` in the widget tests, in the web, Android and iOS
  trees, and with TalkBack and VoiceOver on iOS and on the web. SDK source
  read:
  `RenderCustomPaint` adds `markNeedsPaint` as the painter's listener and
  nothing that marks its semantics (`rendering/custom_paint.dart`).
- WCAG: 1.1.1 Non-text Content (F20, an alternative that is not updated).
- What happens: the `CustomPainter` documentation gives a `repaint`
  listenable as one of "the most efficient" ways to repaint. When it
  notifies, the chart is painted again, `semanticsBuilder` is not called,
  and the points still say the old numbers. `shouldRebuildSemantics` is not
  asked either: it is called only when the `CustomPaint` is given a new
  painter.
- It is not always seen, which makes it easy to miss. When something under
  the same semantics node changes its layout in the same frame, such as a
  text beside the chart whose words change, that node is built again and
  the points with it, and they are right. In the probe a chart with a
  changing text beside it healed itself in the widget test, in Chromium,
  on Android and on iOS; the same chart in a `Semantics(container: true)`
  of its own stayed at the old numbers, as did one whose neighbour changed
  inside a box of fixed size (the last in the widget test alone).
- Effect: what a screen reader says of a chart can be out of date while
  the drawing is right, and whether it is depends on the widgets round it.
- Workaround, in the SDK: give the `CustomPaint` a new painter with the new
  data, through `setState` or a builder, and compare the data in
  `shouldRepaint`, which `shouldRebuildSemantics` asks by default (C27
  `good-data-points`). Keep `repaint:` for changes that do not alter what
  the points say.
- Upstream issue: not searched yet (D25).

## FL-872

**A painted node drops `attributedLabel` and its like, and `customSemanticsActions`, without a word.**

- Status: Confirmed, Flutter 3.47.5. Found in the C27 probe
  (`docs/evidence/probes/c27/`, fixtures p16, p17 and p22, with p18 as the
  control). Asserted by C27's widget test "a painted node drops
  attributedLabel, attributedValue, attributedHint and
  customSemanticsActions, which Semantics keeps". SDK source read: the
  function that turns a `CustomPainterSemantics` into a node
  (`rendering/custom_paint.dart`) reads none of `attributedLabel`,
  `attributedValue`, `attributedIncreasedValue`,
  `attributedDecreasedValue`, `attributedHint` and
  `customSemanticsActions`; the class's documentation does not say so.
- WCAG: none shown to fail. A point whose only name is an
  `attributedLabel` has no name, which would fail 1.1.1.
- What happens: `CustomPainterSemantics.properties` is the same
  `SemanticsProperties` class the `Semantics` widget takes. A point given
  `attributedLabel: AttributedString('Q1')` has an empty label, in the
  widget test and on all three platforms, with no assertion and no
  warning. The same properties on a `Semantics` widget reach the node.
- Effect: a point's label cannot carry a language or be spelled out
  (`LocaleStringAttribute`, `SpellOutStringAttribute`), and a point can
  have no custom action.
- Workaround, in the SDK: `label`, `value` and `hint`, which are kept. For
  the rest, a `Semantics` widget, which keeps them (the widget test above;
  fixture p18 for `attributedLabel`). Laying one of each point's size over
  the drawing was not tried.
- Upstream issue: not searched yet (D25).

## FL-873

**The nodes of one painter are a flat list: a `CustomPainterSemantics` has no children.**

- Status: Confirmed (source read), Flutter 3.47.5: `semanticsBuilder`
  returns a `List<CustomPainterSemantics>`, a `CustomPainterSemantics` has
  no parameter for children, and `RenderCustomPaint` makes every one a
  child of its own node (`rendering/custom_paint.dart`).
- WCAG: 1.3.1 Info and Relationships is the criterion; no failure is
  claimed.
- What happens: `CustomPainterSemantics` has no parameter for points inside
  a point, so a chart's points come as one list, whatever series they
  belong to. A `Semantics(container: true, label:)` round a whole
  `CustomPaint` is a named group on the web (C27 probe, fixture p12). Off
  the web there is no named group: the name is a stop of its own before the
  points ([FL-320](#fl-320); p12).
- Not tried: a `CustomPaint` for each series, each in a labelled container
  of its own; and `traversalParentIdentifier` and
  `traversalChildIdentifier` on the points, which a painted node keeps
  (source read). In S11's probe the same two identifiers put one widget's
  node under another's ([FL-420](#fl-420), fixture r13). What a screen
  reader makes of a series built either way was not measured.
- Effect: as C27 builds it, the reader of a point has to hear its series
  from the point.
- Workaround, in the SDK: name the series in every point's label. C27
  `good-series-shapes` has one point for each quarter that says both
  ("Q1, this year 20, last year 45 orders").
- Upstream issue: not searched yet (D25).

## FL-890

**On the web a page that is the primary scroll view takes the scroll keys from a control that has the browser's focus and none of Flutter's: the arrow keys no longer step a `CupertinoSlider` or a picker.**

- Status: Confirmed, Flutter 3.47.5, in Chromium and WebKit on a Mac, by
  the source and by a probe
  (`docs/evidence/probes/page-scroll-keys/README.md`), which ran the same
  examples on a build whose example screen left `primary` null and on one
  that set it to true. No test in the repo holds it: the app's example
  screen keeps Flutter's default. Found while making Page Down work as a
  page opens.
- WCAG: 2.1.1 Keyboard.
- What happens: some controls have an element the browser can focus and no
  Flutter focus node, or have the browser's focus while Flutter's is
  elsewhere, as when a screen reader has put it there. A `CupertinoSlider`
  ([FL-120](#fl-120)), a `CupertinoPicker` ([FL-644](#fl-644)) and a
  `CupertinoDatePicker`'s wheels ([FL-673](#fl-673)) are
  `<input type="range">` elements, which the browser's own arrow keys step.
  When the page they are on is the route's primary scroll view, the arrow
  keys do not reach the input. Up and Down scroll the page if it has room;
  Left and Right do nothing.
  - Measured with the browser's focus put on the input: F10
    `bad-no-keyboard` (40%), F13 `good-picker` (Card), F16
    `bad-cupertino-wheel` (January), a thumb of F11 `good-material` ($200),
    and a `CupertinoSlider` with worded values (Medium). Each stepped with
    the arrow keys on the first build and stayed where it was on the
    second, in both browsers.
  - Home and End still step the input, because Flutter's defaults for the
    web bind them to nothing. So does a change made on the input itself, as
    F10's web test makes a screen reader's adjust command. VoiceOver itself
    was not run.
  - The control in the same runs, a Material `Slider`, which has a Flutter
    focus node and its own keys, worked the same on both builds.
  - A scroll view inside the page loses its keys too. Chromium puts the
    element of one with nothing focusable in it in the Tab order, and there
    scrolls it with the arrow keys, Page Down and Space. On the second build
    V06's `good-scrolling-table` (before it had its two buttons, with which
    Chromium no longer stops on the table) and `bad-scroll-row`, 320 wide,
    and S08's `bad-lazy-list` did not move. Tab did not stop on them in
    WebKit.
- Why (source read): on the web the arrow keys, Page Up, Page Down and Space
  are bound to a `ScrollIntent` (`WidgetsApp.defaultShortcuts`). With focus
  in no scroll view, `ScrollAction.isEnabled` is true as soon as the route's
  `PrimaryScrollController` has a client, whatever the direction of the key
  and whether or not the page has room. `ShortcutManager.handleKeypress`
  then reports the key handled, and the web engine calls `preventDefault`
  and `stopPropagation` on it (`raw_keyboard.dart`). With no primary scroll
  view the action is not enabled, and the browser keeps the key.
- Where: wherever the page's scroll view is primary. `ScrollView.primary`
  makes a vertical one so by default when the platform is Android or iOS,
  which is what Flutter takes a phone's browser for, and not on a desktop
  platform. With an Android user agent in Chromium the arrow keys were lost
  on the first build too, with nothing set. A phone's own browser was not
  measured.
- Effect: a person whose screen reader has put the browser's focus on such
  a control cannot step it with the arrow keys, the keys a native slider
  has. The page may scroll instead.
- In this app: the catalog, technique, about and not-found screens set
  `primary: true`, so that Page Down works as they open; none of them has
  such a control. The example screen leaves it null (`PageScaffold.primary`),
  so in a desktop browser the examples do as Flutter does by default.
- Workaround: leave `primary` unset or false on a page with such a control;
  in a desktop browser the scroll keys then do nothing with focus on Back or
  on nothing. Or give the control a Flutter focus and keys of its own, as
  FL-120's workaround does: F10's web test of `good-cupertino` passed on
  both builds.
- Upstream issue: not searched yet (D25).

<!-- FL-900 to FL-999: Wave 9, the batch 10 techniques. Entries in this range go below, in id order. -->

## FL-945

**A closed `MenuBar` takes no keyboard focus: Tab goes past it, and no key opens it unless the app registers one.**

- Status: Confirmed, Flutter 3.47.5: on the web and on Android by C15's web
  spec (Chromium, reporting a Mac and reporting Linux) and Android test; as
  iOS, macOS, Android and Linux by its widget tests. On an iOS simulator it
  has not been measured: C15's iOS test is written and has not run. The probe
  saw the same in WebKit. SDK source read: `_MenuBarAnchorState.build`
  (`material/menu_anchor.dart`) puts the bar in `ExcludeFocus(excluding:
  !isOpen)` and a `FocusScope` with `canRequestFocus: isOpen`. The widget
  tests of `MenuBar` by itself ran with Material 3 and with `useMaterial3:
  false`, with the same result.
- WCAG: 2.1.1 Keyboard (A). A bar used as it comes fails it where its commands
  are nowhere else on the screen.
- What happens: Tab and Shift+Tab go from the control before the bar to the
  one after it. On the web the bar's buttons have `tabindex="0"`, but the Tab
  key never lands on one, and with DOM focus put on File by a script Enter and
  Space do nothing. A tap, a click, and a screen reader's activation open a
  menu, and then the keys work. `MenuBar`'s API text says the same: "The menus
  can be opened with a click or tap."
- Effect: someone who uses only a keyboard cannot open a menu, and nothing
  tells them that the bar can be used at all.
- Reproduce: C15 `bad-no-shortcut`.
- Workarounds, each measured:
  - **`CallbackShortcuts` round the whole page, with a key that calls
    `SubmenuButton.controller.open()`** (C15 `good-shortcut`, with F10).
    Keyboard focus lands on the menu's button. Measured in Chromium, on
    Android, and in the widget tests as all four platforms; the same key in
    the registry (below) in WebKit too. It hears the key only while focus is
    inside it, so:
    - It has to be round the `Scaffold`, the app bar's Back included, and focus
      has to be put in the page as it opens. Without that the page's route has
      focus until the first Tab, and F10 does nothing. C15 uses a `FocusScope`
      with `autofocus` for it. That scope has to do at its edge what the
      route's does: with the default, or with `parentScope`, Tab never left the
      page for the browser (measured in Chromium; the default in WebKit too),
      which fails 2.1.2. The route sets `traversalEdgeBehavior` and
      `directionalTraversalEdgeBehavior` on its scope's node, plain fields that
      tell nobody of a change, so C15's node has getters that read both from
      the scope round it. In 120 walks with Tab and the arrow keys
      (`docs/evidence/probes/c15/widget-test-round6.txt`) it did what the page
      without a scope did in 114. In the other six the route says `parentScope`
      for the arrow keys, which Flutter does only for an app that asks for it:
      Down then stays on the page's last control, since the scope itself is
      what it finds below.
    - A `Focus(autofocus: true, skipTraversal: true)` is shorter and did the
      same as no scope in all 120. But after focus was given up (`unfocus()`,
      as a click outside a text field does) F10 did nothing until the next Tab.
    - Measured in widget tests: a dialog, a dialog of the app's own
      `Navigator` over a page in one inside it, a dialog opened from a menu
      item, a second page with the same key (push, Back, `pushReplacement`)
      and two pages kept in an `IndexedStack`. The covered or hidden bar never
      opened, and nothing was registered twice.
    - Not served: with focus outside the page, on a navigation bar beside a
      `Navigator` inside the app, the key does nothing; and after a change of
      tab in an `IndexedStack` of such pages it does nothing until a Tab.
      Put round the page that holds the tabs, with the callback opening the
      bar of the tab that is shown, it worked at once (probe, round 5).
    - With two bars on a page it opens the one whose controller it is given.
  - **The same key in the app's `ShortcutRegistry`**: works too, also before
    anything has focus. C15 had it first and gave it up. The registry is the
    whole app's: the key opened the bar behind a dialog and took focus there,
    and two pages that had it, one over the other or in two tabs, failed a
    debug check. Letting go of it by the route's state (`ModalRoute
    .isCurrentOf`) did not see a dialog of an outer `Navigator`, nor tabs.
  - Costs of any such key: it is the app's choice, and has to be told to the
    user. Tab still goes past the bar. On many laptops F10 is typed with Fn.
    `includeRepeats: false` is needed, or a key that is held opens and closes
    the menus in turn. **The browser does not get the key**: F10 and Alt+F
    are Chrome's own on Windows and Linux (F10 goes to its toolbar, Alt+F
    opens its menu: [Google's list of Chrome shortcuts](https://support.google.com/chrome/answer/157179)),
    and Flutter takes a key that it handles (`defaultPrevented`, measured).
    To leave them to the browser, use another key and no accelerators: F2,
    which is not on that list, opened and closed a bar in Chromium and WebKit,
    with F10 and Alt+F left alone (probe, round 5). No real browser on Windows
    or Linux was tried. On Android the key does nothing while the window is in
    touch mode and the app's view has no input focus: it does not reach
    Flutter until a Tab has left touch mode. Measured with TalkBack off and on
    (round 4). Out of touch mode F10 worked at once, in all 24 presses.
  - **`MenuAcceleratorLabel`**: Alt and the letter opens a menu. Works in
    Chromium reporting Linux and in the widget tests as Linux; Windows was not
    measured. Not on iOS or macOS, nor in a browser reporting a Mac, where
    Flutter turns accelerators off, and not on Android ([FL-952](#fl-952)). So
    it is not enough alone (C15 `bad-accelerators-only`). A letter that
    arrives in the same frame as Alt is lost. The letters reach bars that are
    covered ([FL-953](#fl-953)).
  - Opens nothing: `MenuBar.controller.open()` (the group's `open` does
    nothing, in the source too; its `close()` and `isOpen` work), and
    `requestFocus()` on a `SubmenuButton`'s `focusNode`.
- Upstream issue: not searched yet (D25).

## FL-946

**An arrow key that goes to an item directly in a `MenuBar` closes the bar and loses the place.**

- Status: Confirmed, Flutter 3.47.5, by C15's widget tests ("an arrow key that
  goes to an item in the bar itself closes the bar") as Android, iOS, macOS
  and Linux, and seen in the C15 probe in Chromium, in WebKit and on Android.
  Not run on iOS. The widget tests of `MenuBar` by itself ran with Material 3
  and with `useMaterial3: false`, with the same result.
- WCAG: none claimed: a command in the bar itself can be put in a menu.
- What happens: in a bar of File, View and a `MenuItemButton` Help, with a
  menu open, Right from View goes to Help. That closes View's menu, and with
  no menu open the bar takes no focus ([FL-945](#fl-945)), so focus drops back
  to the control used before the bar.
- Effect: Help cannot be reached with the arrow keys, and the user is out of
  the bar without having asked for it.
- Reproduce: C15's widget test.
- Workaround: put menus only in the bar, as C15's examples do. A command that
  stood alone in the bar then takes one step more.
- Upstream issue: not searched yet (D25).

## FL-947

**A tap on a menu in a menu closes it again at once while another item has keyboard focus.**

- Status: Confirmed, Flutter 3.47.5, by C15's widget test ("a tap on a menu in
  a menu closes it again while another item has focus") as Android, iOS, macOS
  and Linux, and seen in the C15 probe in Chromium and on Android, by touch
  and through TalkBack's activation. Not run on iOS. SDK source read:
  `MenuItemButton._handleFocusChange` closes the other open menus when the
  item loses focus. The widget tests of `MenuBar` by itself ran with Material
  3 and with `useMaterial3: false`, with the same result.
- WCAG: none claimed: a second tap opens it.
- What happens: with keyboard focus on New, a tap on Export opens PDF and
  Plain text; focus then moves from New to Export, and New closes what was
  just opened. A second tap opens it, now that focus is on Export.
- Effect: where the first item has `autofocus`, as C14 recommends for a menu,
  the first tap on every menu in that menu seems to do nothing; TalkBack says
  "fully expanded" and then "collapsed. / Export".
- Reproduce: C15's widget test; probe b14.
- Workaround: no `autofocus` on the items of a menu that has a menu in it (C15
  does this): with focus still on the bar's button the first tap opens it,
  which C15's widget test has as its control. Someone who has moved into the
  menu with the keys and then taps still meets this. Its cost: a screen reader
  then stays on the bar's button when the menu opens, and the user moves on to
  find the items.
- Upstream issue: not searched yet (D25).

## FL-948

**Escape in a `MenuBar` closes every menu at once and leaves the bar.**

- Status: Confirmed, Flutter 3.47.5, by C15's widget test, web spec and
  Android test. Not run on iOS. SDK source read: `_MenuBarAnchorState` maps
  `DismissIntent` to a `DismissMenuAction` of the whole bar.
- WCAG: none failed. APG has Escape close the menu that has focus and go back
  to the item it was opened from.
- What happens: with File and Export open and focus on PDF, one Escape closes
  both, and focus goes to the control used before the bar, not to Export or
  File. The Left arrow does go back one level, from PDF to Export.
- Effect: a user who wants to go up one level has to open the bar again.
- Reproduce: C15 `good-shortcut`.
- Workaround: none through the widgets' parameters; the Left arrow goes back
  from a menu in a menu.
- Upstream issue: not searched yet (D25).

## FL-949

**A disabled menu item takes no keyboard focus.**

- Status: Confirmed, Flutter 3.47.5, by C15's widget test, web spec and
  Android test, for a `MenuItemButton` with `onPressed: null`. Not run on iOS.
- WCAG: none failed. APG and MDN have disabled items take focus, so that a
  user can find out that they are there.
- What happens: Down stops on Print, the item before the disabled Close, and
  Up from File goes to the last item that is enabled.
- Effect: someone who uses the keyboard with a screen reader does not come to
  the item. It is in the tree, as disabled: TalkBack's own focus reaches it,
  "Close / disabled".
- Reproduce: C15 `good-shortcut`, Close.
- Workaround: none through the widgets' parameters. An enabled item whose
  `onPressed` says why it cannot be used would take focus, but would not be
  announced as disabled; not tried.
- Upstream issue: not searched yet (D25).

## FL-950

**Down on a submenu's button that is last in its menu goes into the submenu.**

- Status: Confirmed, Flutter 3.47.5, by C15's widget test ("Down from Export,
  the last item, goes into its open menu") as Android, iOS, macOS and Linux,
  and seen in the C15 probe. Not run on iOS. The widget tests of `MenuBar` by
  itself ran with Material 3 and with `useMaterial3: false`, with the same
  result.
- WCAG: none failed. APG has the Right arrow go into a menu in a menu, and
  Down go to the next item or round to the first.
- What happens: focus on Export opens its menu beside it. With no item under
  Export, Down goes by the screen's geometry to an item of that menu, Plain
  text, past PDF.
- Effect: a user going down a menu ends up in another one, on its second item.
- Reproduce: C15's widget test.
- Workaround: put an enabled item after it in the menu (C15 has Print there).
  The cost is that the menu's order has to allow it.
- Upstream issue: not searched yet (D25).

## FL-951

**Enter on a `MenuBar` button closes its open menu instead of going into it.**

- Status: Confirmed, Flutter 3.47.5, by C15's widget test ("Enter on File,
  which is open, closes it") as Android, iOS, macOS and Linux, and seen in the
  C15 probe. Not run on iOS.
- WCAG: none failed. APG has Enter open the menu and put focus on its first
  item.
- What happens: a bar button that takes focus opens its menu, so a user on
  File always finds it open, and Enter closes it, and with it the bar. Down
  goes to the first item and Up to the last that is enabled.
- Effect: a user who presses Enter to go into the menu is back where they were
  before the bar.
- Reproduce: C15 `good-shortcut`: F10, then Enter.
- Workaround: none through the widgets' parameters; Down goes into the menu.
- Upstream issue: not searched yet (D25).

## FL-952

**`MenuAcceleratorLabel`'s letters do nothing on Android: with Alt held the letter has no character.**

- Status: Confirmed, Flutter 3.47.5, on the Android 17 emulator, by C15's
  Android test ("altAndALetterOpenNothing") and its probe (fixture b02,
  `docs/evidence/probes/c15/android-tree-round3.txt`). SDK and engine source
  read: the label registers a `CharacterActivator(letter, alt: true)`, which
  compares `KeyEvent.character`; the engine's `KeyEmbedderResponder` takes
  that from Android's `KeyEvent.getUnicodeChar()`, which counts Alt in.
- WCAG: 2.1.1 Keyboard, where the accelerators are the only way into a menu
  bar ([FL-945](#fl-945)).
- What happens: with Alt held, F reaches Flutter as Key F with no character,
  and the accelerator for "f" does not match. Android's key maps give no
  character for Alt and F on any of the emulator's input devices, its
  keyboard "qwerty2" included. A `SingleActivator(LogicalKeyboardKey.keyF,
  alt: true)` does accept the same event. `MenuAcceleratorLabel` is switched
  on for Android all the same, so its letters are registered and cannot work.
  A physical keyboard with a key map of its own was not tried.
- A widget test does not show this: `sendKeyEvent` gives the event the
  character "f" by itself. C15's widget test sends none as Android.
- Reproduce: C15 `bad-accelerators-only`, Alt and F.
- Workaround: register a key by its `LogicalKeyboardKey` with a
  `SingleActivator`, as C15's F10 is. F10 was measured; for Alt and F only
  that the activator accepts the event.
- Upstream issue: not searched yet (D25).

<!-- End of the entries. -->

## FL-953

**`MenuAcceleratorLabel`'s letters open a menu bar that a dialog, another page or another tab covers.**

- Status: Confirmed, Flutter 3.47.5, by C15's widget tests as Linux
  ("MenuAcceleratorLabels by themselves"); not measured on a Linux or Windows
  machine, nor in a browser. SDK source read: `_MenuAcceleratorLabelState` in
  `material/menu_anchor.dart` listens to every key, and while Alt is down gives
  its letter to the nearest `ShortcutRegistrar`. `WidgetsApp` has one round
  every page. Nothing looks at the route.
- WCAG: 2.4.3 Focus Order, where it happens: focus goes behind what is on
  top.
- What happens: with a dialog open, Alt and F opens File of the bar behind it,
  and keyboard focus leaves the dialog. With a second page on top that has an
  F too, the covered page's menu opens and the one on top does not: the letter
  registered first has it. No debug check says so, unlike for other shortcuts,
  because two `CharacterActivator`s are never equal. In the same way two bars
  on one page with the same letter open only the first, and with two tabs kept
  in an `IndexedStack` the hidden one's.
- Effect: a keyboard user in a dialog is sent to a menu that they may not see,
  and on the second page cannot open its menu with the letter that is
  underlined.
- Reproduce: C15's widget test.
- Workaround: a `ShortcutRegistrar` of the page's own, round its `Scaffold`
  (C15 `good-accelerators`). The labels take the nearest one, and it hears keys
  only while focus is inside it. Measured for a dialog, a dialog of an outer
  `Navigator`, a second page by push, Back and `pushReplacement`, and a page
  opened while Alt was held. The cost is the same as for a key of the page's
  own ([FL-945](#fl-945)): focus has to be put in the page as it opens. With
  tabs each tab needs a registrar, and its letters work once focus is in the
  tab. It does not help two bars on one page: give them different letters.
- Upstream issue: not searched yet (D25).
